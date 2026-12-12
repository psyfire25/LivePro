const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });
const time = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" });

export const fmtDateTime = (iso: string) => dateTime.format(new Date(iso));
export const fmtTime = (iso: string) => time.format(new Date(iso));
export const fmtRange = (start: string, end: string) => `${fmtDateTime(start)} → ${fmtDateTime(end)}`;

/** Value for <input type="datetime-local"> → ISO string the API accepts. */
export const localInputToIso = (value: string) => new Date(value).toISOString();

export const humanize = (s: string) => s.charAt(0) + s.slice(1).toLowerCase().replace(/_/g, " ");
