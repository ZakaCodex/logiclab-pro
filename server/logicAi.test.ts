import { describe, expect, it } from "vitest";
import {
  challengeResponseSchema,
  normalizeLogicSpec,
  reviewResponseSchema,
} from "./routers";

describe("normalizeLogicSpec", () => {
  it("normalizes an Arabic natural-language output label to a safe circuit identifier", () => {
    const spec = normalizeLogicSpec({
      inputs: ["A", "B"],
      output: "الخرج",
      expression: "Y = A XOR B",
      condition: "الخرج يساوي 1 عند اختلاف المدخلين.",
      summary: "دائرة XOR",
      explanation: ["تحديد المدخلين A و B.", "تطبيق بوابة XOR."],
    });
    expect(spec.output).toBe("Y");
    expect(spec.inputs).toEqual(["A", "B"]);
    expect(spec.expression).toBe("Y = A XOR B");
  });

  it("preserves an explicitly valid uppercase output identifier", () => {
    const spec = normalizeLogicSpec({
      inputs: ["A", "B", "C"],
      output: "F",
      expression: "F = (A AND B) OR C",
      condition: "F is 1 when A and B are 1 or C is 1.",
      summary: "Combined AND/OR gate",
      explanation: ["Identify A, B, C.", "Combine with AND then OR."],
    });
    expect(spec.output).toBe("F");
    expect(spec.inputs).toEqual(["A", "B", "C"]);
  });
});

describe("Gemini challenge & review schemas", () => {
  it("validates a structured Arabic challenge payload", () => {
    const parsed = challengeResponseSchema.parse({
      id: "ch-1",
      title: "قرار الأغلبية",
      statement: "صمم دائرة لثلاثة مدخلات يكون الخرج 1 عندما يوافق اثنان على الأقل.",
      difficulty: "core",
      inputs: ["A", "B", "C"],
      output: "Y",
      expression: "(A AND B) OR (A AND C) OR (B AND C)",
      goal: "بناء دائرة أغلبية",
      hint: "اجمع الأزواج باستخدام AND ثم OR.",
      gates: [
        { kind: "AND", count: 3 },
        { kind: "OR", count: 2 },
      ],
    });
    expect(parsed.difficulty).toBe("core");
  });

  it("validates a concise tutor review payload", () => {
    const review = reviewResponseSchema.parse({
      summary: "أول اختلاف ظهر في الحالة A=1, B=1.",
      explanation: ["بوابة XOR تعطي 0 عندما يتساوى المدخلان."],
      hint: "تحقق من نوع البوابة الموصلة بالخرج.",
    });
    expect(review.explanation).toHaveLength(1);
  });
});
