import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  researchOverview,
  projectsData,
  publicationsData,
  policiesData,
  seedGrantDocs,
  codeOfEthicsDocs,
  bookPublicationsData,
  sharpProgrammeData,
  eventsData,
  ipfcData,
  iprCellData,
} from "../data/researchData";

const ROOT = path.resolve(__dirname, "../..");

describe("Research data parity with mits.ac.in", () => {
  it("includes updated R&D leadership contacts (Dean Research & Research Assistant)", () => {
    const names = researchOverview.contacts.map((c) => c.name);
    expect(names).toContain("Dr. Ravindranath C Cherukuri");
    expect(names).toContain("Dr. V. Raju");
    expect(names).not.toContain("Dr. M. Bhargavi");
  });

  it("includes A.Y. 2026-27 sanctioned projects report", () => {
    expect(projectsData.sanctionedProjects.yearWise[0].year).toBe("2026-27");
    expect(projectsData.sanctionedProjects.yearWise[0].link).toContain("2026-27");
  });

  it("matches updated Scientific Reports impact factor in 2024-25 publications", () => {
    const yr2425 = publicationsData.topRated.find((y) => y.year === "2024-25");
    expect(yr2425).toBeDefined();
    const vineet = yr2425?.entries.find((e) => e.name.includes("Vineet"));
    const sandhya = yr2425?.entries.find((e) => e.name.includes("Sandhya"));
    expect(vineet?.ifPublisher).toBe("4.9 (Scientific Reports)");
    expect(sandhya?.ifPublisher).toBe("4.9 (Scientific Reports)");
  });

  it("includes full research policies, seed grant annexures, code of ethics, books, and SHARP docs", () => {
    expect(policiesData.length).toBeGreaterThanOrEqual(10);
    expect(policiesData.some((p) => p.title.includes("Research and Development Policy"))).toBe(true);
    expect(policiesData.some((p) => p.title.includes("Academic Integrity and Plagiarism Policy"))).toBe(true);
    expect(seedGrantDocs.length).toBe(6);
    expect(codeOfEthicsDocs.length).toBe(6);
    expect(bookPublicationsData.length).toBe(25);
    expect(sharpProgrammeData.links.length).toBe(3);
  });

  it("includes December 2026 Publication Incentive Award event", () => {
    expect(eventsData[0].title).toContain("2025-26");
    expect(eventsData[0].title).toContain("09th December 2026");
  });

  it("includes updated IPFC and IPR Cell coordinators", () => {
    expect(ipfcData.contacts.some((c) => c.name.includes("Arjun Chakravarthi Pogaku"))).toBe(true);
    expect(ipfcData.brochureLink).toContain("IPFC%20Brochure.pdf");
    expect(ipfcData.steeringCommittee.length).toBeGreaterThanOrEqual(10);
    expect(iprCellData.contacts.some((c) => c.name.includes("Arul Kumar"))).toBe(true);
  });

  it("has no dead # links or stale MDRF metrics in Research.tsx", () => {
    const src = fs.readFileSync(path.join(ROOT, "src/pages/Research.tsx"), "utf8");
    expect(src).not.toContain('href="#"');
    expect(src).not.toContain('url: "#"');
    expect(src).not.toContain("3,080+");
    expect(src).not.toContain("₹118.44 Cr");
    expect(src).toContain('{ id: "ipfc", label: "IPFC"');
  });
});
