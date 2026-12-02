import { describe, expect, it } from "vitest";
import { localizeDiagnostic, localizeRuntimeMessage } from "./logicI18n";

describe("Arabic logic runtime localization", () => {
  it("localizes parser, AI validation, import, and circuit-check errors", () => {
    expect(localizeRuntimeMessage(new Error("A closing parenthesis is missing."), "ar")).toContain("قوس");
    expect(localizeRuntimeMessage(new Error("AI inputs do not match expression variables."), "ar")).toContain("الذكاء الاصطناعي");
    expect(localizeRuntimeMessage(new Error("Invalid circuit JSON."), "ar")).toContain("ملف");
    expect(localizeRuntimeMessage(new Error("Unable to compare this circuit."), "ar")).toContain("مقارنة");
  });

  it("localizes circuit diagnostics by their stable diagnostic code", () => {
    expect(localizeDiagnostic({ code: "FLOATING_INPUT", message: "Floating input." }, "ar")).toContain("عائم");
    expect(localizeDiagnostic({ code: "MISSING_OUTPUT", message: "Missing output." }, "ar")).toContain("Output");
    expect(localizeDiagnostic({ code: "INVALID_PORT", message: "Invalid port." }, "en")).toBe("Invalid port.");
  });
});
