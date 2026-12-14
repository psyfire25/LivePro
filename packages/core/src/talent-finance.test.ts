import { describe, expect, it } from "vitest";
import { budgetUse, nextBookingStatus } from "./talent-finance";

describe("talent and finance helpers", () => {
  it("moves a booking along until it is confirmed", () => {
    expect(nextBookingStatus("ENQUIRY")).toBe("OFFERED");
    expect(nextBookingStatus("OFFERED")).toBe("CONFIRMED");
    expect(nextBookingStatus("CONFIRMED")).toBeNull();
    expect(nextBookingStatus("CANCELLED")).toBeNull();
  });

  it("measures spend against budget", () => {
    expect(budgetUse(50, 100)).toBe(0.5);
    expect(budgetUse(150, 100)).toBe(1.5);
    expect(budgetUse(10, 0)).toBeNull();
  });
});
