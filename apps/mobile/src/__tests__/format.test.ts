import { fmtSlot, humanize } from "../format";

describe("format", () => {
  it("humanizes enum values", () => {
    expect(humanize("IN_PROGRESS")).toBe("In progress");
  });

  it("formats a shift slot with day and times", () => {
    const slot = fmtSlot("2026-06-01T18:00:00Z", "2026-06-01T23:30:00Z");
    expect(slot).toContain("·");
    expect(slot).toMatch(/–/);
  });
});
