const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });
const time = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" });

export const fmtDateTime = (iso: string) => dateTime.format(new Date(iso));
export const fmtTime = (iso: string) => time.format(new Date(iso));
const dayShort = new Intl.DateTimeFormat(undefined, { weekday: "short", day: "numeric", month: "short" });
const hourOnly = new Intl.DateTimeFormat(undefined, { hour: "numeric" });
const dateOnly = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });
export const fmtDay = (iso: string) => dayShort.format(new Date(iso));
export const fmtHour = (iso: string) => hourOnly.format(new Date(iso));
export const fmtDate = (iso: string) => dateOnly.format(new Date(iso));
/** True when two instants fall on different local calendar days. */
export const differentDays = (a: string, b: string) => new Date(a).toDateString() !== new Date(b).toDateString();
export const fmtRange = (start: string, end: string) => `${fmtDateTime(start)} → ${fmtDateTime(end)}`;

/** Value for <input type="datetime-local"> → ISO string the API accepts. */
export const localInputToIso = (value: string) => new Date(value).toISOString();

export const humanize = (s: string) => s.charAt(0) + s.slice(1).toLowerCase().replace(/_/g, " ");

/** ISO string → value for <input type="datetime-local"> in local time. */
export const isoToLocalInput = (iso: string) => {
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};
