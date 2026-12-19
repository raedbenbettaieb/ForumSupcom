// Times on the panel: Tunis wall-clock, short.
const TZ = "Africa/Tunis";
export const clock = (iso) => (iso ? new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: TZ }).format(new Date(iso)) : "");
export const dateTime = (iso) => (iso ? new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", day: "numeric", month: "short", timeZone: TZ }).format(new Date(iso)) : "");
export const firstName = (fullName) => String(fullName || "").trim().split(/\s+/)[0];
export const profileLine = (r) => [r.status, r.organisation, r.status === "Student" ? r.level : r.role].filter(Boolean).join(" · ");
