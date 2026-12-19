// Registration rules shared by the form (browser) and the API (server), so both
// accept exactly the same answers.
export const STATUSES = ["Student", "Professional", "Startup founder", "Investor", "Other"];
export const LEVELS = ["1st year", "2nd year", "3rd year", "Master", "PhD"];
export const INTERESTS = ["Intelligence Artificielle", "Cybersécurité", "Cloud computing", "Data analytics", "Transformation digitale"];
export const SESSIONS = ["Keynotes & conferences", "Table ronde", "Workshops", "Meet the sponsors"];

export const EMAIL_RE = /^[A-Za-z0-9][^\s@]*@[^\s@]+\.[^\s@]{2,}$/;

// Text typed by people ends up in spreadsheets (CSV export, Google Sheet), where a cell
// starting with = + - @ can run as a formula. Free text is stored without such a start.
export const plainText = (value, max = 500) => String(value ?? "").replace(/^[\s=+\-@]+/, "").trim().slice(0, max);
export const PHONE_RE = /^(\+?216)?\s?[2-9]\d(\s?\d){6}$/;

// Errors for one step of the form (0-3), as { field: message }.
// `desk`: a registration typed by the team at the entrance, where the email is optional.
export function validateStep(step, f, { desk = false } = {}) {
  const e = {};
  if (step === 0) {
    if (plainText(f.fullName).length < 3) e.fullName = "Enter your first and last name.";
    const email = String(f.email || "").trim();
    if (email ? !EMAIL_RE.test(email) : !desk) e.email = "Enter a valid email address, like name@example.com.";
    if (!PHONE_RE.test(String(f.phone || "").trim())) e.phone = "Enter a Tunisian number: 8 digits, with or without +216.";
  }
  if (step === 1) {
    if (!STATUSES.includes(f.status)) e.status = "Choose what describes you best.";
    if (plainText(f.organisation).length < 2) e.organisation = f.status === "Student" ? "Enter your school." : "Enter your company or organisation.";
    if (f.status === "Student" && !LEVELS.includes(f.level)) e.level = "Choose your year of study.";
  }
  if (step === 2 && (!Array.isArray(f.sessions) || f.sessions.length === 0)) e.sessions = "Choose at least one part of the day.";
  if (step === 3 && f.consent !== true) e.consent = "Tick the box to confirm.";
  return e;
}

// All steps at once (used by the server).
export const validateRegistration = (f, opts) => ({ ...validateStep(0, f, opts), ...validateStep(1, f, opts), ...validateStep(2, f, opts), ...validateStep(3, f, opts) });

// Keep only known fields, trimmed and capped, before saving.
export function cleanRegistration(f) {
  const text = (v, max) => String(v ?? "").trim().slice(0, max);
  const pick = (list, allowed) => (Array.isArray(list) ? list.filter((v) => allowed.includes(v)) : []);
  return {
    fullName: plainText(f.fullName, 120),
    email: text(f.email, 160).toLowerCase() || null,
    phone: text(f.phone, 24),
    status: STATUSES.includes(f.status) ? f.status : "Other",
    organisation: plainText(f.organisation, 160),
    level: f.status === "Student" && LEVELS.includes(f.level) ? f.level : null,
    role: f.status === "Student" ? null : plainText(f.role, 120) || null,
    interests: pick(f.interests, INTERESTS),
    sessions: pick(f.sessions, SESSIONS),
    lunch: f.lunch !== "no",
    consent: f.consent === true,
  };
}
