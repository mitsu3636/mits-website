import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { sanitizeHtml, sanitizeUrl } from "../lib/safeHtml";

const ROOT = path.resolve(__dirname, "../..");

describe("safeHtml & sanitizeUrl", () => {
  it("strips script, iframe, svg, style, and inline event handlers", () => {
    const dirty = `
      <p>Annual Tech Fest</p>
      <script>alert('xss')</script>
      <img src="https://mitscloud.in/logo.png" onerror="alert(1)" />
      <svg onload="alert(2)"><circle /></svg>
      <iframe src="https://evil.example"></iframe>
      <div onclick="steal()">Details <strong>here</strong></div>
    `;
    const clean = sanitizeHtml(dirty);
    expect(clean).toContain("<p>Annual Tech Fest</p>");
    expect(clean).toContain("<strong>here</strong>");
    expect(clean).not.toContain("<script");
    expect(clean).not.toContain("alert(");
    expect(clean).not.toContain("onerror");
    expect(clean).not.toContain("onload");
    expect(clean).not.toContain("onclick");
    expect(clean).not.toContain("<svg");
    expect(clean).not.toContain("<iframe");
  });

  it("blocks javascript:, data:, and protocol-relative URLs while preserving safe links", () => {
    expect(sanitizeUrl("javascript:alert(1)")).toBeUndefined();
    expect(sanitizeUrl("JaVaScRiPt:alert(1)")).toBeUndefined();
    expect(sanitizeUrl("  java\tscript:alert(1)")).toBeUndefined();
    expect(sanitizeUrl("data:text/html,<script>alert(1)</script>")).toBeUndefined();
    expect(sanitizeUrl("vbscript:msgbox(1)")).toBeUndefined();
    expect(sanitizeUrl("//evil.example/phish")).toBeUndefined();
    expect(sanitizeUrl("/\\evil.example/phish")).toBeUndefined();

    expect(sanitizeUrl("https://mitscloud.in/events/1")).toBe("https://mitscloud.in/events/1");
    expect(sanitizeUrl("/assets/pdf/brochure.pdf")).toBe("/assets/pdf/brochure.pdf");
    expect(sanitizeUrl("mailto:admissions@mits.ac.in")).toBe("mailto:admissions@mits.ac.in");
    expect(sanitizeUrl("tel:+918571280255")).toBe("tel:+918571280255");
  });

  it("removes unsafe anchor hrefs and forces rel=noopener noreferrer on valid links", () => {
    const clean = sanitizeHtml(
      '<a href="javascript:alert(1)" target="_blank">Bad</a><a href="https://mitscloud.in" target="_blank">Good</a>'
    );
    expect(clean).not.toContain("javascript:");
    expect(clean).toContain('href="https://mitscloud.in"');
    expect(clean).toContain('rel="noopener noreferrer"');
  });
});

describe("Security configuration invariants", () => {
  it("does not expose tenth or twelfth school PII in bundled fallback faculty JSON", () => {
    const raw = fs.readFileSync(path.join(ROOT, "src/data/facultyApiFallback.json"), "utf8");
    const parsed = JSON.parse(raw) as { data: Array<Record<string, unknown>> };
    expect(Array.isArray(parsed.data)).toBe(true);
    expect(parsed.data.length).toBeGreaterThan(0);
    for (const member of parsed.data) {
      expect(member).not.toHaveProperty("tenth");
      expect(member).not.toHaveProperty("twelfth");
    }
  });

  it("does not disable TLS verification in vite.config.ts", () => {
    const viteCfg = fs.readFileSync(path.join(ROOT, "vite.config.ts"), "utf8");
    expect(viteCfg).not.toContain("rejectUnauthorized: false");
  });

  it("validates SPA redirect ?p= path in index.html", () => {
    const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
    expect(html).toContain('decoded.startsWith("/")');
    expect(html).toContain('!decoded.startsWith("//")');
  });

  it("enforces hardened CSP and 1-year HSTS in public/.htaccess and scripts/build-hostinger.mjs", () => {
    for (const rel of ["public/.htaccess", "scripts/build-hostinger.mjs"]) {
      const content = fs.readFileSync(path.join(ROOT, rel), "utf8");
      expect(content).not.toContain("'unsafe-eval'");
      expect(content).toContain("media-src 'self' data: blob: https:");
      expect(content).toContain("object-src 'none'");
      expect(content).toContain("max-age=31536000");
    }
  });

  it("pins GitHub Actions third-party actions to full commit SHAs", () => {
    for (const rel of [".github/workflows/build.yml", ".github/workflows/deploy-hostinger.yml"]) {
      const wf = fs.readFileSync(path.join(ROOT, rel), "utf8");
      expect(wf).not.toMatch(/uses:\s+[^\s]+@v\d+/);
    }
  });

  it("hardens autonomous PHP uploads and removes dead test archives", () => {
    expect(fs.existsSync(path.join(ROOT, "autonomous/public/uploads/.htaccess"))).toBe(true);
    expect(fs.existsSync(path.join(ROOT, "autonomous/_archive"))).toBe(false);
    expect(fs.existsSync(path.join(ROOT, "autonomous/public/packages/ckeditor_new/samples"))).toBe(false);
    expect(fs.existsSync(path.join(ROOT, "autonomous/public/packages/ckeditor_new1/samples"))).toBe(false);

    const formCtrl = fs.readFileSync(
      path.join(ROOT, "autonomous/app/Http/Controllers/FormController.php"),
      "utf8"
    );
    expect(formCtrl).not.toContain("serialize(");
    expect(formCtrl).toContain("json_encode(");

    const frontformCtrl = fs.readFileSync(
      path.join(ROOT, "autonomous/app/Admin/Controllers/FrontformController.php"),
      "utf8"
    );
    expect(frontformCtrl).toContain("allowed_classes");
  });
});
