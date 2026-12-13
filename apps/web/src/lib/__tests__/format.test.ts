import { describe, expect, it } from "vitest";
import { humanize, localInputToIso } from "../format";

describe("format", () => {
  it("humanizes enum values", () => {
    expect(humanize("CLUB_NIGHT")).toBe("Club night");
    expect(humanize("TODO")).toBe("Todo");
  });

  it("turns datetime-local values into ISO strings", () => {
    const iso = localInputToIso("2026-06-01T18:30");
    expect(iso).toMatch(/^2026-06-01T\d\d:30:00\.000Z$/);
  });
});
