// CSV export of the registrations (Excel-friendly: CRLF, quoted fields, arrays joined with "; ").
export const CSV_COLUMNS = [
  "reference", "fullName", "email", "phone", "status", "organisation", "level", "role",
  "interests", "sessions", "lunch", "source", "notes", "registeredAt", "checkedInAt",
];

// A cell starting with = + - @ would run as a formula in Excel or Sheets; an apostrophe in
// front makes it plain text. Numbers and phone numbers (+216 ...) are left alone.
export const spreadsheetSafe = (s) => (/^[=+\-@\t\r]/.test(s) && !/^[+-]?[\d\s.]+$/.test(s) ? `'${s}` : s);

const cell = (v) => {
  const s = spreadsheetSafe(Array.isArray(v) ? v.join("; ") : v == null ? "" : String(v));
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export const toCsv = (records) =>
  [CSV_COLUMNS.join(","), ...records.map((r) => CSV_COLUMNS.map((c) => cell(r[c])).join(","))].join("\r\n");
