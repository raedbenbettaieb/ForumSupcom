import { describe, expect, it } from "vitest";
import { cleanRegistration, validateRegistration } from "../../shared/registrationRules.js";

const good = {
  fullName: "Amel Ben Salah", email: "amel@example.com", phone: "+216 22 345 678",
  status: "Student", organisation: "SUP'COM", level: "Master", sessions: ["Workshops"], consent: true,
};

describe("registration rules", () => {
  it("accepts a complete web registration", () => {
    expect(validateRegistration(good)).toEqual({});
  });
  it("requires an email on the web", () => {
    expect(validateRegistration({ ...good, email: "" }).email).toBeTruthy();
  });
  it("lets the desk skip the email", () => {
    expect(validateRegistration({ ...good, email: "" }, { desk: true })).toEqual({});
  });
  it("still rejects a malformed desk email", () => {
    expect(validateRegistration({ ...good, email: "nope" }, { desk: true }).email).toBeTruthy();
  });
  it("cleans an empty email to null and lower-cases a real one", () => {
    expect(cleanRegistration({ ...good, email: " " }).email).toBeNull();
    expect(cleanRegistration({ ...good, email: "Amel@Example.com" }).email).toBe("amel@example.com");
  });
});
