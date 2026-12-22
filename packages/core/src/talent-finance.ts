// Talent (artists and bookings) and Finance (ledger and budgets).
// Money is in minor units; fields hidden from your role arrive as null.

export type BookingStatus = "ENQUIRY" | "OFFERED" | "CONFIRMED" | "CANCELLED";
export type ContractStatus = "NONE" | "SENT" | "SIGNED";

export interface Artist {
  id: string;
  workspaceId: string;
  name: string;
  genre: string | null;
  agent: string | null;
  email: string | null;
  phone: string | null;
  homeCity: string | null;
  defaultFeeMinor: number | null;
  techRider: string | null;
  hospitalityRider: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

/** As listed: the artist's live (not cancelled) bookings, for counting. */
export interface ArtistSummary extends Artist {
  bookings: { id: string; status: BookingStatus; event: { startAt: string } }[];
}

export interface ArtistDetail extends Artist {
  bookings: Booking[];
}

export type ArtistInput = Partial<Omit<Artist, "id" | "workspaceId" | "createdAt" | "updatedAt">> & { name: string };

/** A contract document on a booking. Files are private: ask for a link to open one. */
export interface ContractFile {
  id: string;
  name: string;
  size: number;
  contentType: string;
  uploadedAt: string;
}

/** Where to send a new contract file, straight to storage. */
export interface ContractUpload {
  id: string;
  url: string;
  headers: Record<string, string>;
}

export const CONTRACT_FILE_ACCEPT = ".pdf,.doc,.docx,.png,.jpg,.jpeg,.heic";
export const CONTRACT_FILE_MAX_BYTES = 20 * 1024 * 1024;

export interface Booking {
  id: string;
  workspaceId: string;
  artistId: string;
  eventId: string;
  stageId: string | null;
  status: BookingStatus;
  setStart: string | null;
  setEnd: string | null;
  feeMinor: number | null;
  contract: ContractStatus;
  notes: string | null;
  artist: { id: string; name: string; agent: string | null };
  event: { id: string; name: string; startAt: string; endAt: string };
  stage: { id: string; name: string } | null;
  /** The run-of-show slot this booking made, once confirmed with set times. */
  scheduleItem: { id: string } | null;
  /** The fee in Finance, once confirmed. */
  financeEntry: { id: string; paid: boolean } | null;
  /** Contract documents; null below Manager. */
  contractFiles: ContractFile[] | null;
  createdAt: string;
  updatedAt: string;
}

export interface BookingInput {
  artistId: string;
  eventId: string;
  stageId?: string | null;
  status?: BookingStatus;
  setStart?: string | null;
  setEnd?: string | null;
  feeMinor?: number;
  contract?: ContractStatus;
  notes?: string | null;
}

export type EntryKind = "INCOME" | "EXPENSE";
export type FinanceCategory =
  | "TALENT"
  | "PRODUCTION"
  | "STAFFING"
  | "VENUE"
  | "MARKETING"
  | "EQUIPMENT"
  | "TICKETS"
  | "SPONSORSHIP"
  | "BAR"
  | "OTHER";

export const EXPENSE_CATEGORIES: FinanceCategory[] = [
  "TALENT",
  "PRODUCTION",
  "STAFFING",
  "VENUE",
  "MARKETING",
  "EQUIPMENT",
  "OTHER",
];
export const INCOME_CATEGORIES: FinanceCategory[] = ["TICKETS", "BAR", "SPONSORSHIP", "OTHER"];

export interface FinanceEntry {
  id: string;
  workspaceId: string;
  eventId: string | null;
  kind: EntryKind;
  category: FinanceCategory;
  description: string;
  counterparty: string | null;
  amountMinor: number;
  date: string;
  paid: boolean;
  paidAt: string | null;
  /** Set for an artist fee, which follows its booking in Talent. */
  bookingId: string | null;
  event: { id: string; name: string } | null;
  createdAt: string;
  updatedAt: string;
}

export interface FinanceEntryInput {
  kind: EntryKind;
  category: FinanceCategory;
  description: string;
  counterparty?: string | null;
  amountMinor: number;
  date: string;
  eventId?: string | null;
  paid?: boolean;
}

export interface BudgetLine {
  kind: EntryKind;
  category: FinanceCategory;
  amountMinor: number;
}

export interface FinanceTotals {
  incomeMinor: number;
  expenseMinor: number;
  netMinor: number;
  /** Costs not yet paid. */
  owedMinor: number;
  /** Income not yet received. */
  dueMinor: number;
}

export interface EventFinance {
  currency: string;
  event: { id: string; name: string; startAt: string; endAt: string };
  totals: FinanceTotals;
  budget: { incomeMinor: number; expenseMinor: number; netMinor: number };
  lines: (BudgetLine & { budgetMinor: number; actualMinor: number })[];
  /** The Traders till's takings while the event ran; null without Traders. */
  traders: { salesMinor: number; orders: number } | null;
}

export interface FinanceOverview {
  currency: string;
  totals: FinanceTotals;
  categories: { kind: EntryKind; category: FinanceCategory; actualMinor: number }[];
  events: {
    id: string;
    name: string;
    startAt: string;
    endAt: string;
    totals: FinanceTotals;
    budgetExpenseMinor: number;
    budgetIncomeMinor: number;
  }[];
}

const BOOKING_FLOW: BookingStatus[] = ["ENQUIRY", "OFFERED", "CONFIRMED"];

/** The next step for a booking that is still being agreed, or null. */
export function nextBookingStatus(status: BookingStatus): BookingStatus | null {
  const i = BOOKING_FLOW.indexOf(status);
  return i >= 0 && i < BOOKING_FLOW.length - 1 ? BOOKING_FLOW[i + 1]! : null;
}

/** Spent against budget as a share (0–1+), or null when nothing was budgeted. */
export function budgetUse(actualMinor: number, budgetMinor: number): number | null {
  return budgetMinor > 0 ? actualMinor / budgetMinor : null;
}

/** Decimal places a currency uses (JPY 0, GBP 2, …). */
export function currencyDigits(currency: string): number {
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;
  } catch {
    return 2;
  }
}

/** Quotes a CSV cell when it needs it. */
function csvCell(v: string | null | undefined): string {
  if (v === null || v === undefined) return "";
  return /[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

/** Typed-in text: stops spreadsheets running it if it starts like a formula. */
const text = (v: string | null | undefined) => (v && /^[=+\-@\t\r]/.test(v) ? `'${v}` : v);

/**
 * The ledger as CSV for a spreadsheet or an accountant. Costs are negative in
 * the Net column so it sums to the balance. Dates are YYYY-MM-DD.
 */
export function entriesToCsv(entries: FinanceEntry[], currency: string): string {
  const digits = currencyDigits(currency);
  const amount = (minor: number) => (minor / 10 ** digits).toFixed(digits);
  const header = ["Date", "Type", "Category", "Description", "Counterparty", "Event", `Amount (${currency})`, `Net (${currency})`, "Paid", "Paid on"];
  const rows = entries.map((e) => [
    e.date.slice(0, 10),
    e.kind === "INCOME" ? "Income" : "Cost",
    e.category,
    text(e.description),
    text(e.counterparty),
    text(e.event?.name ?? null),
    amount(e.amountMinor),
    amount(e.kind === "INCOME" ? e.amountMinor : -e.amountMinor),
    e.paid ? "Yes" : "No",
    e.paidAt ? e.paidAt.slice(0, 10) : null,
  ]);
  return [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
