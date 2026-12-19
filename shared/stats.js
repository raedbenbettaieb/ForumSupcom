// Figures for the panel, computed the same way on the server (live) and on a phone
// (from its offline snapshot).
const bump = (map, key, checkedIn) => {
  const k = key || "—";
  map[k] ??= { total: 0, checkedIn: 0 };
  map[k].total++;
  if (checkedIn) map[k].checkedIn++;
};

export function computeStats(records) {
  const s = { registered: 0, checkedIn: 0, byStatus: {}, bySession: {}, byLunch: {}, byLevel: {}, arrivals: [] };
  const slots = {};
  for (const r of records) {
    const inside = Boolean(r.checkedInAt);
    s.registered++;
    if (inside) s.checkedIn++;
    bump(s.byStatus, r.status, inside);
    for (const sess of r.sessions || []) bump(s.bySession, sess, inside);
    bump(s.byLunch, r.lunch === "yes" ? "yes" : "no", inside);
    if (r.status === "Student") bump(s.byLevel, r.level, inside);
    if (inside) {
      const d = new Date(r.checkedInAt);
      d.setUTCMinutes(d.getUTCMinutes() < 30 ? 0 : 30, 0, 0);
      const k = d.toISOString();
      slots[k] = (slots[k] || 0) + 1;
    }
  }
  s.arrivals = Object.keys(slots).sort().map((slot) => ({ slot, count: slots[slot] }));
  return s;
}
