/**
 * Build-time Faculty Profiles Sync Script
 *
 * Fetches public faculty profiles from the EngageAI database using the server/CI-only
 * FACULTY_API_KEY environment variable (never bundled into client JS or committed to Git)
 * and writes them to public/data/faculty-profiles.json for static serving.
 *
 * If FACULTY_API_KEY is not set, skips gracefully without failing the build.
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");
const OUTPUT_FILE = path.join(ROOT_DIR, "public", "data", "faculty-profiles.json");
const FALLBACK_FILE = path.join(ROOT_DIR, "src", "data", "facultyApiFallback.json");
const FACULTY_API_URL = "https://engageai.mits.ac.in/mitsfaculty/api/v1/faculty/public-profiles";

const INACTIVE_EMPLOYMENT_RE =
  /\b(resign(?:ed|ation)?|terminat(?:ed|ion)?|archiv(?:ed)?|in[\s_-]?active|reliev(?:ed)?|retir(?:ed|ement)?|departed|exited|left|separated|suspended|dismissed|deleted|disabled|blocked|non[\s_-]?working)\b/i;

const NON_TEACHING_PATTERNS = [
  /\battender\b/i,
  /\bpeon\b/i,
  /\bsoftware developer\b/i,
  /\btechnology officer\b/i,
  /\bcto\b/i,
  /\badministration\b/i,
  /\badministrative officer\b/i,
  /\badmin\b/i,
  /\bhr\b/i,
  /\bhuman resources\b/i,
  /\bclerk\b/i,
  /\baccountant\b/i,
  /\boffice assistant\b/i,
  /\blab(?:oratory)?\s+assistants?\b/i,
  /\blab(?:oratory)?\s+(?:technicians?|attenders?|demonstrators?|instructors?|in[\s-]?charge)\b/i,
  /\btechnical\s+assistants?\b/i,
  /\bteaching\s+assistants?\b/i,
  /\btechnicians?\b/i,
  /\blibrarian\b/i,
  /\bdata\s+entry\b/i,
  /\bprogrammer\b/i,
  /\bsystem\s+admin(?:istrator)?\b/i,
  /\bassistant\s+physical\s+director\b/i,
  /\bdriver\b/i,
  /\bsecurity\b/i,
];

function isWorkingTeachingFaculty(rec) {
  if (!rec || typeof rec !== "object") return false;
  if (
    rec.isActive === false ||
    rec.active === false ||
    rec.isWorking === false ||
    rec.working === false ||
    rec.isArchived === true ||
    rec.archived === true ||
    rec.isDeleted === true ||
    rec.deleted === true ||
    rec.isResigned === true ||
    rec.resigned === true ||
    rec.isTerminated === true ||
    rec.terminated === true ||
    rec.isRelieved === true ||
    rec.relieved === true ||
    rec.isTeaching === false ||
    rec.isTeachingStaff === false
  ) {
    return false;
  }
  for (const d of [rec.relievingDate, rec.resignationDate, rec.terminatedDate, rec.archivedAt]) {
    if (typeof d === "string" && d.trim().length > 0) return false;
  }
  for (const field of [
    rec.status,
    rec.employmentStatus,
    rec.workingStatus,
    rec.accountStatus,
    rec.facultyStatus,
    rec.employeeStatus,
    rec.jobStatus,
    rec.state,
    rec.facultyType,
    rec.staffType,
    rec.type,
    rec.category,
    rec.cadre,
    rec.designation,
  ]) {
    if (typeof field === "string" && field.trim() && INACTIVE_EMPLOYMENT_RE.test(field)) {
      return false;
    }
  }
  const explicitType = String(
    rec.facultyType || rec.staffType || rec.type || rec.category || rec.cadre || ""
  )
    .trim()
    .toLowerCase();
  if (
    [
      "non-teaching",
      "non_teaching",
      "non teaching",
      "administrative",
      "admin",
      "support",
      "staff",
      "lab",
      "lab-staff",
      "lab_staff",
      "lab staff",
      "lab assistant",
      "technical",
    ].includes(explicitType)
  ) {
    return false;
  }
  const deptCode = String(rec.department?.code || "").toUpperCase().trim();
  const deptName = String(rec.department?.name || "").toLowerCase().trim();
  if (
    deptCode === "ADMIN" ||
    deptCode === "CTO" ||
    deptCode === "TNP" ||
    deptName.includes("central administration") ||
    deptName.includes("cto office") ||
    deptName.includes("administrative office") ||
    deptName.includes("training and placement")
  ) {
    return false;
  }
  const desig = String(rec.designation || "").trim().toLowerCase();
  if (!desig) return false;
  return !NON_TEACHING_PATTERNS.some((pattern) => pattern.test(desig));
}

function readEnvKeyFromFile() {
  for (const name of [".env.local", ".env"]) {
    const filePath = path.join(ROOT_DIR, name);
    if (!fs.existsSync(filePath)) continue;
    const match = fs.readFileSync(filePath, "utf8").match(/^\s*FACULTY_API_KEY\s*=\s*(.+?)\s*$/m);
    if (match?.[1]) return match[1].replace(/^["']|["']$/g, "");
  }
  return "";
}

async function syncFaculty() {
  const apiKey = process.env.FACULTY_API_KEY || readEnvKeyFromFile();
  if (!apiKey) {
    console.log("[sync-faculty] FACULTY_API_KEY not set in environment; skipping build-time faculty sync.");
    return;
  }

  try {
    const res = await fetch(FACULTY_API_URL, {
      method: "GET",
      headers: {
        "x-api-key": apiKey,
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(15000),
    });

    if (!res.ok) {
      console.warn(`[sync-faculty] Upstream API returned ${res.status}; keeping bundled fallback.`);
      return;
    }

    const json = await res.json();
    if (json?.success && Array.isArray(json.data) && json.data.length > 0) {
      const sanitizedData = json.data
        .filter(isWorkingTeachingFaculty)
        .map(({ tenth: _tenth, twelfth: _twelfth, ...rest }) => rest);
      const payload = JSON.stringify({ success: true, count: sanitizedData.length, data: sanitizedData });
      fs.mkdirSync(path.dirname(OUTPUT_FILE), { recursive: true });
      fs.writeFileSync(OUTPUT_FILE, payload, "utf8");
      fs.writeFileSync(FALLBACK_FILE, payload, "utf8");
      console.log(`[sync-faculty] Synced ${sanitizedData.length} working teaching faculty profiles (filtered from ${json.data.length}) to public/data/faculty-profiles.json and src/data/facultyApiFallback.json`);
    } else {
      console.warn("[sync-faculty] Unexpected API payload; skipping write.");
    }
  } catch (err) {
    console.warn("[sync-faculty] Sync failed cleanly without blocking build:", err?.message || err);
  }
}

syncFaculty();
