/**
 * Cloudflare Worker — MITS CMS & Faculty Server-Side Proxy
 *
 * Deploy steps:
 *   1. Go to https://dash.cloudflare.com → Workers & Pages → Create/Edit Worker
 *   2. Paste this entire file into the editor and click "Deploy" (or run `wrangler deploy`)
 *   3. Configure the Faculty API Key securely as a Cloudflare Secret (never hardcode in source):
 *      `wrangler secret put FACULTY_API_KEY`
 *   4. Note your worker URL, e.g. https://mits-cms-proxy.YOUR-SUBDOMAIN.workers.dev
 *
 * The worker:
 *   - CMS:     GET /public_api/<endpoint>?<params> → https://aicampus.mits.ac.in/mits-cms/backend/public_api/<endpoint>?<params>
 *   - Faculty: GET /faculty/<endpoint> → https://engageai.mits.ac.in/mitsfaculty/api/v1/faculty/<endpoint>
 *     (attaches x-api-key server-side from env.FACULTY_API_KEY so the key is never exposed to browsers)
 */

const CMS_ORIGIN = "https://aicampus.mits.ac.in";
const CMS_BASE   = "/mits-cms/backend/public_api";
const FACULTY_ORIGIN = "https://engageai.mits.ac.in";
const FACULTY_BASE   = "/mitsfaculty/api/v1/faculty";

const ALLOWED_ORIGINS = [
  "https://mitscloud.in",
  "https://www.mitscloud.in",
  "https://mits.ac.in",
  "https://www.mits.ac.in",
  "https://mits.edu",
  "https://www.mits.edu",
  "http://localhost:5173",
  "http://localhost:8080",
  "http://127.0.0.1:5173",
  "http://127.0.0.1:8080",
];

const ALLOWED_PUBLIC_ENDPOINTS = new Set([
  "/events.php",
  "/event_detail.php",
  "/mous.php",
  "/achievements.php",
  "/patents.php",
  "/publications.php",
  "/placements.php",
  "/projects.php",
  "/get_projects.php",
  "/subjects.php",
  "/get_subjects.php",
  "/staff.php",
  "/all_events.php",
  "/get_content_image.php",
]);

function getCorsOrigin(request) {
  const origin = request.headers.get("Origin") || "";
  if (ALLOWED_ORIGINS.includes(origin)) {
    return origin;
  }
  return ALLOWED_ORIGINS[0];
}

function isDeptMatch(itemDept, targetDept) {
  if (!itemDept || !targetDept) return false;
  const a = itemDept.toLowerCase().trim();
  const b = targetDept.toLowerCase().trim();
  if (a === b) return true;
  if (b === "cse") {
    if (a === "cst" || a.includes("technology") || a.includes("tech")) return false;
    if (a === "cse" || a.includes("computer science & eng") || a.includes("computer science and eng")) return true;
  }
  if (b === "cst") {
    if (a === "cse" || a.includes("engineering") || a.includes("eng")) return false;
    if (a === "cst" || a.includes("computer science and tech") || a.includes("computer science & tech")) return true;
  }
  if ((b === "ce" || b === "civil") && (a === "ce" || a === "civil" || a.includes("civil"))) return true;
  if ((b === "me" || b === "mech" || b === "mechanical") && (a === "me" || a === "mech" || a.includes("mech") || a.includes("mechanical"))) return true;
  if (b === "eee" && (a === "eee" || a.includes("electrical"))) return true;
  if (b === "ece" && (a === "ece" || a.includes("electronics"))) return true;
  if (b === "ai" && (a === "ai" || a === "cse-ai")) return true;
  if (b === "aiml" && (a === "aiml" || a.includes("aiml") || a.includes("machine learning"))) return true;
  if (b === "cseds" && (a === "cseds" || a === "ds" || a.includes("data science"))) return true;
  if (b === "csecs" && (a === "csecs" || a === "cs" || a.includes("cyber"))) return true;
  if ((b === "mca" || b === "ca" || b === "computer applications") && (a === "mca" || a === "ca" || a.includes("computer application") || a.includes("mca"))) return true;
  if (b === "mba" && (a === "mba" || a.includes("management"))) return true;
  if (b === "bsh" && (a === "bsh" || a.includes("basic science") || a.includes("humanities"))) return true;
  return a.includes(b) || b.includes(a);
}

// AES-128-CBC challenge solver (InfinityFree bot protection)
async function solveChallenge(html) {
  const get = (pat) => { const m = html.match(pat); return m ? m[1] : null; };
  const aHex = get(/\ba=toNumbers\("([0-9a-f]+)"\)/);
  const bHex = get(/\bb=toNumbers\("([0-9a-f]+)"\)/);
  const cHex = get(/\bc=toNumbers\("([0-9a-f]+)"\)/);
  if (!aHex || !bHex || !cHex) return null;
  const hex = (h) => new Uint8Array(h.match(/../g).map((b) => parseInt(b, 16)));
  const key = await crypto.subtle.importKey("raw", hex(aHex), { name: "AES-CBC" }, false, ["decrypt"]);
  const dec = await crypto.subtle.decrypt({ name: "AES-CBC", iv: hex(bHex) }, key, hex(cHex));
  return Array.from(new Uint8Array(dec)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function stripPhpWarnings(text) {
  const idx = text.search(/[{[]/);
  return idx > 0 ? text.slice(idx) : text;
}

async function fetchCMS(path, cookie) {
  const headers = {
    "User-Agent": "Mozilla/5.0 (compatible; MITSProxy/1.0)",
    "Accept": "application/json, */*",
  };
  if (cookie) headers["Cookie"] = "__test=" + cookie;
  return fetch(CMS_ORIGIN + path, { headers });
}

// Cached cookie (lives for the duration of the Worker isolate — typically minutes)
let cachedCookie = null;
let cacheExpiry  = 0;

async function cmsRequest(path) {
  // Try with cached cookie first
  if (cachedCookie && Date.now() < cacheExpiry) {
    const res  = await fetchCMS(path, cachedCookie);
    const text = stripPhpWarnings(await res.text());
    if (!text.trimStart().startsWith("<")) return text;
    cachedCookie = null;
  }

  // First attempt without cookie
  const res1  = await fetchCMS(path);
  const raw   = await res1.text();
  const body1 = stripPhpWarnings(raw);
  if (!body1.trimStart().startsWith("<")) return body1;

  // Solve AES challenge and retry
  const cookie = await solveChallenge(raw);
  if (!cookie) throw new Error("Could not solve CMS challenge");

  cachedCookie = cookie;
  cacheExpiry  = Date.now() + 5.5 * 60 * 60 * 1000;

  const res2  = await fetchCMS(path, cookie);
  const body2 = stripPhpWarnings(await res2.text());
  if (body2.trimStart().startsWith("<")) throw new Error("Challenge retry failed");
  return body2;
}

const ALL_DEPT_CODES = ["CSE", "CE", "ME", "BSH", "ECE", "EEE", "AI", "AIML", "CSECS", "MCA", "MBA", "CST"];
const STANDALONE_EVENT_IDS = [29, 31, 33, 46, 49, 60, 61, 80, 81, 84, 85, 86, 87];

let allEventsCacheBody = null;
let allEventsCacheExpiry = 0;
let allEventsInFlight = null;

const FACULTY_CACHE_TTL_MS = 60_000; // 60s isolate + edge cache for ~6.1MB public-profiles payload
let facultyCacheBody = null;
let facultyCacheExpiry = 0;
let facultyInFlight = null;

const INACTIVE_FACULTY_RE =
  /\b(resign(?:ed|ation)?|terminat(?:ed|ion)?|archiv(?:ed)?|in[\s_-]?active|reliev(?:ed)?|retir(?:ed|ement)?|departed|exited|left|separated|suspended|dismissed|deleted|disabled|blocked|non[\s_-]?working)\b/i;

const NON_TEACHING_FACULTY_PATTERNS = [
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

function isWorkingTeachingFacultyRecord(rec) {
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

  const statusFields = [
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
  ];
  for (const field of statusFields) {
    if (typeof field === "string" && field.trim() && INACTIVE_FACULTY_RE.test(field)) {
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
  return !NON_TEACHING_FACULTY_PATTERNS.some((pattern) => pattern.test(desig));
}

async function getFacultyProfilesBody(apiKey, cacheKeyUrl, bypassCache, ctx) {
  const now = Date.now();
  if (!bypassCache && facultyCacheBody && now < facultyCacheExpiry) {
    return {
      status: 200,
      body: facultyCacheBody,
      contentType: "application/json; charset=utf-8",
      cacheState: "ISOLATE-HIT",
    };
  }

  const edgeCache = typeof caches !== "undefined" ? caches.default : null;
  const edgeCacheKey = new Request(cacheKeyUrl, { method: "GET" });

  if (!bypassCache && edgeCache) {
    try {
      const cachedRes = await edgeCache.match(edgeCacheKey);
      if (cachedRes) {
        const cachedText = await cachedRes.text();
        facultyCacheBody = cachedText;
        facultyCacheExpiry = Date.now() + FACULTY_CACHE_TTL_MS;
        return {
          status: cachedRes.status,
          body: cachedText,
          contentType: cachedRes.headers.get("content-type") || "application/json; charset=utf-8",
          cacheState: "EDGE-HIT",
        };
      }
    } catch {
      // Ignore edge cache read failures and continue to upstream
    }
  }

  if (facultyInFlight) {
    return facultyInFlight;
  }

  facultyInFlight = (async () => {
    try {
      const upstreamRes = await fetch(FACULTY_ORIGIN + FACULTY_BASE + "/public-profiles", {
        method: "GET",
        headers: {
          "x-api-key": apiKey,
          "Accept": "application/json",
          "User-Agent": "MITS-Cloudflare-Proxy/1.0",
        },
      });
      const rawText = await upstreamRes.text();
      let body = rawText;
      const contentType = upstreamRes.headers.get("content-type") || "application/json; charset=utf-8";

      if (upstreamRes.ok) {
        try {
          const parsed = JSON.parse(rawText);
          if (parsed && Array.isArray(parsed.data)) {
            parsed.data = parsed.data
              .filter(isWorkingTeachingFacultyRecord)
              .map(({ tenth: _tenth, twelfth: _twelfth, ...rest }) => rest);
            parsed.count = parsed.data.length;
            body = JSON.stringify(parsed);
          }
        } catch {
          // Keep raw response if non-JSON
        }

        facultyCacheBody = body;
        facultyCacheExpiry = Date.now() + FACULTY_CACHE_TTL_MS;

        if (edgeCache) {
          const cacheRes = new Response(body, {
            status: 200,
            headers: {
              "Content-Type": contentType,
              "Cache-Control": "public, max-age=60, s-maxage=120",
            },
          });
          const putPromise = edgeCache.put(edgeCacheKey, cacheRes).catch(() => {});
          if (ctx && typeof ctx.waitUntil === "function") {
            ctx.waitUntil(putPromise);
          } else {
            await putPromise;
          }
        }
      }

      return { status: upstreamRes.status, body, contentType, cacheState: "MISS" };
    } finally {
      facultyInFlight = null;
    }
  })();

  return facultyInFlight;
}

async function handleAllEvents() {
  const now = Date.now();
  if (allEventsCacheBody && now < allEventsCacheExpiry) {
    return allEventsCacheBody;
  }
  if (allEventsInFlight) {
    return allEventsInFlight;
  }

  allEventsInFlight = (async () => {
    try {
      const eventMap = new Map();

      // Prime InfinityFree AES cookie once sequentially before parallel batch
      // to stay well under Cloudflare Workers' 50-subrequest per-invocation limit.
      const addEventsFromText = (text) => {
        try {
          const json = JSON.parse(text);
          const list = json.success ? (json.events || []) : [];
          for (const ev of list) {
            if (ev && typeof ev.id === "number") eventMap.set(ev.id, ev);
          }
        } catch {}
      };

      try {
        const firstText = await cmsRequest(`${CMS_BASE}/events.php?dept=${encodeURIComponent(ALL_DEPT_CODES[0])}`);
        addEventsFromText(firstText);
      } catch {}

      await Promise.all(
        ALL_DEPT_CODES.slice(1).map(async (d) => {
          try {
            const text = await cmsRequest(`${CMS_BASE}/events.php?dept=${encodeURIComponent(d)}`);
            addEventsFromText(text);
          } catch {}
        })
      );

      const probeIds = [];
      for (const id of STANDALONE_EVENT_IDS) {
        if (!eventMap.has(id)) probeIds.push(id);
      }
      const existingIds = Array.from(eventMap.keys());
      if (existingIds.length > 0) {
        const maxId = Math.max(...existingIds);
        for (let id = maxId + 1; id <= maxId + 5; id++) {
          if (!eventMap.has(id) && !probeIds.includes(id)) probeIds.push(id);
        }
      }

      // Cap detail probes so total Worker subrequests remain safely below 50
      await Promise.all(
        probeIds.slice(0, 18).map(async (id) => {
          try {
            const text = await cmsRequest(`${CMS_BASE}/event_detail.php?id=${id}`);
            const json = JSON.parse(text);
            if (json.success && json.event && json.event.id) {
              const e = json.event;
              eventMap.set(e.id, {
                id: e.id,
                title: e.title,
                date: e.date || e.from_date,
                from_date: e.from_date,
                to_date: e.to_date,
                type: e.type || e.event_type,
                event_type: e.event_type || e.type,
                venue: e.venue,
                department: e.department,
                description: e.description,
                poster: e.poster || null,
              });
            }
          } catch {}
        })
      );

      const events = Array.from(eventMap.values()).sort((a, b) => {
        const da = a.from_date || a.date || "";
        const db = b.from_date || b.date || "";
        if (da && db && da !== db) return db.localeCompare(da);
        return b.id - a.id;
      });

      const body = JSON.stringify({ success: true, count: events.length, events });
      allEventsCacheBody = body;
      allEventsCacheExpiry = Date.now() + 300_000; // 5 minute edge isolate cache
      return body;
    } finally {
      allEventsInFlight = null;
    }
  })();

  return allEventsInFlight;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const corsOrigin = getCorsOrigin(request);

    // CORS preflight
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": corsOrigin,
          "Vary": "Origin",
          "Access-Control-Allow-Methods": "GET, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type",
          "Access-Control-Max-Age": "86400",
        },
      });
    }

    if (request.method !== "GET") {
      return new Response("Method Not Allowed", { status: 405 });
    }

    // Route: /faculty/* (server-side proxy that injects FACULTY_API_KEY from Worker Secrets)
    if (url.pathname.startsWith("/faculty/")) {
      const apiKey = env?.FACULTY_API_KEY;
      if (!apiKey) {
        return new Response(
          JSON.stringify({ success: false, error: "Server proxy key not configured" }),
          {
            status: 503,
            headers: {
              "Content-Type": "application/json; charset=utf-8",
              "Access-Control-Allow-Origin": corsOrigin,
              "Vary": "Origin",
            },
          }
        );
      }

      const subPath = url.pathname.slice("/faculty".length);
      if (subPath !== "/public-profiles") {
        return new Response("Not Found", { status: 404 });
      }

      const bypassCache = url.searchParams.has("_t");
      try {
        const result = await getFacultyProfilesBody(
          apiKey,
          `${url.origin}/faculty/public-profiles`,
          bypassCache,
          ctx
        );
        return new Response(result.body, {
          status: result.status,
          headers: {
            "Content-Type": result.contentType,
            "Access-Control-Allow-Origin": corsOrigin,
            "Vary": "Origin",
            "Cache-Control": "public, max-age=60, s-maxage=120",
            "X-Proxy-Cache": result.cacheState,
          },
        });
      } catch (err) {
        console.error("[faculty-proxy] upstream error:", err);
        return new Response(JSON.stringify({ success: false, error: "Faculty API temporarily unavailable" }), {
          status: 502,
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Access-Control-Allow-Origin": corsOrigin,
            "Vary": "Origin",
          },
        });
      }
    }

    const ALLOWED_ORIGIN = corsOrigin;

    // Route: explicit allowlisted /public_api/* or root alias endpoints
    let endpoint = url.pathname;
    if (endpoint.startsWith("/public_api/")) {
      endpoint = endpoint.slice("/public_api".length);
    }
    if (!ALLOWED_PUBLIC_ENDPOINTS.has(endpoint)) {
      return new Response("Not Found", { status: 404 });
    }

    // Images routing to origin /mits-cms/backend/get_content_image.php
    if (endpoint === "/get_content_image.php") {
      try {
        const res = await fetchCMS("/mits-cms/backend/get_content_image.php" + url.search);
        return new Response(res.body, {
          status: res.status,
          headers: {
            "Content-Type": res.headers.get("content-type") || "image/jpeg",
            "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
            "Vary": "Origin",
            "Cache-Control": "public, max-age=86400",
          },
        });
      } catch (err) {
        console.error("[cms-proxy] image proxy error:", err);
        return new Response("Image temporarily unavailable", { status: 502 });
      }
    }

    // Subjects routing to origin /mits-cms/backend/get_subjects.php
    if (endpoint === "/get_subjects.php" || endpoint === "/subjects.php") {
      try {
        const body = await cmsRequest("/mits-cms/backend/get_subjects.php");
        const json = JSON.parse(body);
        let subjects = json.success ? (json.subjects || []) : [];
        const deptParam = url.searchParams.get("dept") || url.searchParams.get("department");
        if (deptParam && deptParam !== "all") {
          subjects = subjects.filter((s) => isDeptMatch(s.department, deptParam));
        }
        return new Response(JSON.stringify({ success: true, count: subjects.length, subjects }), {
          status: 200,
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
            "Vary": "Origin",
            "Cache-Control": "public, max-age=60",
          },
        });
      } catch (err) {
        console.error("[cms-proxy] subjects error:", err);
        return new Response(JSON.stringify({ success: false, error: "Upstream request failed", subjects: [] }), {
          status: 502,
          headers: {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
            "Vary": "Origin",
          },
        });
      }
    }

    // Student projects routing to origin /mits-cms/backend/get_projects.php
    if (endpoint === "/get_projects.php" || endpoint === "/projects.php") {
      try {
        const body = await cmsRequest("/mits-cms/backend/get_projects.php");
        const json = JSON.parse(body);
        let projects = json.success ? (json.projects || []) : [];
        const deptParam = url.searchParams.get("dept") || url.searchParams.get("department");
        if (deptParam && deptParam !== "all") {
          projects = projects.filter((p) => isDeptMatch(p.department, deptParam));
        }
        return new Response(JSON.stringify({ success: true, count: projects.length, projects }), {
          status: 200,
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
            "Vary": "Origin",
            "Cache-Control": "public, max-age=60",
          },
        });
      } catch (err) {
        console.error("[cms-proxy] projects error:", err);
        return new Response(JSON.stringify({ success: false, error: "Upstream request failed", projects: [] }), {
          status: 502,
          headers: {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
            "Vary": "Origin",
          },
        });
      }
    }

    // Aggregate all events (cached in isolate + Cloudflare Cache API)
    if (endpoint === "/all_events.php" || (endpoint === "/events.php" && (!url.searchParams.get("dept") || url.searchParams.get("dept") === "all"))) {
      try {
        const cache = typeof caches !== "undefined" ? caches.default : null;
        const cacheKey = new Request(url.origin + "/_cache/all_events_v1");
        if (cache) {
          try {
            const cachedResp = await cache.match(cacheKey);
            if (cachedResp) {
              return new Response(cachedResp.body, {
                status: 200,
                headers: {
                  "Content-Type": "application/json; charset=utf-8",
                  "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
                  "Vary": "Origin",
                  "Cache-Control": "public, max-age=300",
                },
              });
            }
          } catch {}
        }
        const body = await handleAllEvents();
        if (cache) {
          try {
            await cache.put(
              cacheKey,
              new Response(body, {
                headers: {
                  "Content-Type": "application/json; charset=utf-8",
                  "Cache-Control": "public, max-age=300",
                },
              })
            );
          } catch {}
        }
        return new Response(body, {
          status: 200,
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
            "Vary": "Origin",
            "Cache-Control": "public, max-age=300",
          },
        });
      } catch (err) {
        console.error("[cms-proxy] all-events error:", err);
        return new Response(JSON.stringify({ success: false, error: "Upstream request failed" }), {
          status: 502,
          headers: {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
            "Vary": "Origin",
          },
        });
      }
    }

    const cmsPath = CMS_BASE + endpoint + url.search;

    try {
      const body = await cmsRequest(cmsPath);
      return new Response(body, {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
          "Vary": "Origin",
          "Cache-Control": "public, max-age=60",
        },
      });
    } catch (err) {
      console.error("[cms-proxy] upstream request error:", err);
      return new Response(JSON.stringify({ success: false, error: "Upstream request failed" }), {
        status: 502,
        headers: {
          "Content-Type": "application/json",
          "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
          "Vary": "Origin",
        },
      });
    }
  },
};
