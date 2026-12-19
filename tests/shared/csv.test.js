import { expect, it } from "vitest";
import { toCsv } from "../../shared/csv.js";

it("quotes fields and joins arrays", () => {
  const csv = toCsv([{
    reference: "RDX-A", fullName: 'Amel "A" Ben', email: null, phone: "22", status: "Student", organisation: "SUP'COM, Tunis",
    level: "Master", role: null, interests: ["IA"], sessions: ["Workshops", "Table ronde"], lunch: "yes", source: "web", notes: null,
    registeredAt: "2026-11-01T10:00:00Z", checkedInAt: null,
  }]);
  const [header, row] = csv.split("\r\n");
  expect(header.startsWith("reference,fullName,email")).toBe(true);
  expect(row).toContain('"Amel ""A"" Ben"');
  expect(row).toContain('"SUP\'COM, Tunis"');
  expect(row).toContain("Workshops; Table ronde");
  expect(row.split(",")[2]).toBe(""); // null email
});
