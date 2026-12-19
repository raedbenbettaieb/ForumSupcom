// Finding a person at the door: accents and case don't matter, every word of the query
// must appear somewhere (name, email, organisation, reference), digits match the phone.
export const normalise = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
export const phoneDigits = (s) => String(s ?? "").replace(/\D/g, "");

export function matches(record, query) {
  const q = normalise(query);
  if (!q) return true;
  const compact = q.replace(/[\s.-]/g, "");
  if (/^\+?\d{4,}$/.test(compact) && phoneDigits(record.phone).includes(compact.replace("+", ""))) return true;
  const ref = String(record.reference || "");
  const hay = normalise([record.fullName, record.email, record.organisation, ref, ref.replace("-", "")].join(" "));
  return q.split(/\s+/).every((w) => hay.includes(w.replace("-", "")) || hay.includes(w));
}
