import { describe, expect, it } from "vitest";
import { budgetUse, currencyDigits, entriesToCsv, nextBookingStatus, type FinanceEntry } from "./talent-finance";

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

  it("writes the ledger as CSV a spreadsheet can trust", () => {
    const base = {
      workspaceId: "w",
      eventId: null,
      counterparty: null,
      paidAt: null,
      bookingId: null,
      event: null,
      createdAt: "",
      updatedAt: "",
    };
    const entries: FinanceEntry[] = [
      { ...base, id: "1", kind: "INCOME", category: "TICKETS", description: "Door, night 1", amountMinor: 125050, date: "2026-12-24T00:00:00.000Z", paid: true, paidAt: "2026-12-26T10:00:00.000Z", event: { id: "e", name: 'The "Big" Night' } },
      { ...base, id: "2", kind: "EXPENSE", category: "TALENT", description: "=HYPERLINK(\"x\")", counterparty: "+44 DJ", amountMinor: 30000, date: "2026-12-20T00:00:00.000Z", paid: false },
    ];
    const lines = entriesToCsv(entries, "GBP").split("\r\n");
    expect(lines[0]).toBe("Date,Type,Category,Description,Counterparty,Event,Amount (GBP),Net (GBP),Paid,Paid on");
    expect(lines[1]).toBe('2026-12-24,Income,TICKETS,"Door, night 1",,"The ""Big"" Night",1250.50,1250.50,Yes,2026-12-26');
    expect(lines[2]).toBe(`2026-12-20,Cost,TALENT,"'=HYPERLINK(""x"")",'+44 DJ,,300.00,-300.00,No,`);
    expect(lines[3]).toBe("");
    expect(currencyDigits("JPY")).toBe(0);
    expect(entriesToCsv([{ ...entries[1]!, description: "Fee" }], "JPY")).toContain(",30000,-30000,");
  });
});
