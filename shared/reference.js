// Ticket references: RDX- followed by 8 characters from an alphabet without look-alikes
// (no 0/O, 1/I). Made on the server for web registrations, and on a panel for walk-ins
// registered while offline (the server keeps it unless it is already taken).
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const REFERENCE_RE = /^RDX-[A-Z0-9]{6,10}$/;

export function newReference() {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return `RDX-${Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("")}`;
}
