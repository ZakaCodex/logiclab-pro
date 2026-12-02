import {
  type GateType,
  type LogicEdge,
  type LogicNode,
  type TruthRow,
  parseBooleanExpression,
  truthTableForAst,
  truthTableForCircuit,
} from "./logic";

export type ChallengeDifficulty = "starter" | "core" | "advanced";
export type ChallengeFeedback = "correct" | "incorrect";

export interface StudyChallenge {
  id: string;
  title: string;
  statement: string;
  difficulty: ChallengeDifficulty;
  inputs: string[];
  output: string;
  expression: string;
  goal: string;
  hint: string;
  gates: { kind: GateType; count: number }[];
}

export interface ChallengeReview {
  summary: string;
  explanation: string[];
  hint: string;
}

export interface ChallengeStats {
  attempts: number;
  solved: number;
  best: number;
}

export interface ChallengeScore {
  passedRows: number;
  totalRows: number;
  mismatch: string;
  accuracyScore: number;
  efficiencyScore: number;
  score: number;
  feedback: ChallengeFeedback;
}

export const LOCAL_CHALLENGES: Record<"ar" | "en", Record<ChallengeDifficulty, StudyChallenge>> = {
  ar: {
    starter: {
      id: "local-xor",
      title: "مفتاحان ولمبة",
      statement: "صمّم دائرة تجعل اللمبة تضيء عندما يكون أحد المفتاحين فقط في وضع التشغيل، وتنطفئ عندما يتساويان.",
      difficulty: "starter",
      inputs: ["A", "B"],
      output: "L",
      expression: "L = A XOR B",
      goal: "تدريب على بوابة XOR وجدول الحقيقة.",
      hint: "فكّر في البوابة التي يكون خرجها 1 عندما تختلف المدخلات.",
      gates: [{ kind: "XOR", count: 1 }],
    },
    core: {
      id: "local-majority",
      title: "قرار الأغلبية",
      statement: "لدى لجنة ثلاثة أعضاء (A و B و C). يكون القرار مقبولًا (Y=1) إذا صوّت عضوان أو ثلاثة بالموافقة.",
      difficulty: "core",
      inputs: ["A", "B", "C"],
      output: "Y",
      expression: "Y = (A AND B) OR (A AND C) OR (B AND C)",
      goal: "بناء دائرة أغلبية باستخدام بوابات AND و OR.",
      hint: "كوّن حالات كل زوج موافق ببوابات AND، ثم اجمعها ببوابات OR.",
      gates: [
        { kind: "AND", count: 3 },
        { kind: "OR", count: 2 },
      ],
    },
    advanced: {
      id: "local-mux",
      title: "محدد البيانات (2-to-1 MUX)",
      statement: "صمّم دائرة تختار المدخل I0 عندما يكون المفتاح S=0 وتختار I1 عندما يكون S=1.",
      difficulty: "advanced",
      inputs: ["I0", "I1", "S"],
      output: "Y",
      expression: "Y = (I0 AND NOT S) OR (I1 AND S)",
      goal: "تطبيق NOT و AND و OR لبناء Multiplexer.",
      hint: "اعكس S ببوابة NOT، ثم مرّر كل مدخل مع شرطه عبر AND واجمع النتيجتين بـ OR.",
      gates: [
        { kind: "NOT", count: 1 },
        { kind: "AND", count: 2 },
        { kind: "OR", count: 1 },
      ],
    },
  },
  en: {
    starter: {
      id: "local-xor",
      title: "Two switches and a lamp",
      statement: "Design a circuit where the lamp turns on when exactly one of the two switches is on, and off when they match.",
      difficulty: "starter",
      inputs: ["A", "B"],
      output: "L",
      expression: "L = A XOR B",
      goal: "Practice the XOR gate and its truth table.",
      hint: "Think of the gate that outputs 1 when its inputs differ.",
      gates: [{ kind: "XOR", count: 1 }],
    },
    core: {
      id: "local-majority",
      title: "Majority decision",
      statement: "A committee has three members (A, B, C). The decision passes (Y=1) when two or three members vote yes.",
      difficulty: "core",
      inputs: ["A", "B", "C"],
      output: "Y",
      expression: "Y = (A AND B) OR (A AND C) OR (B AND C)",
      goal: "Build a majority circuit with AND and OR gates.",
      hint: "Create the three accepted pairs with AND gates, then combine them with OR gates.",
      gates: [
        { kind: "AND", count: 3 },
        { kind: "OR", count: 2 },
      ],
    },
    advanced: {
      id: "local-mux",
      title: "Data selector (2-to-1 MUX)",
      statement: "Design a circuit that selects I0 when S=0 and selects I1 when S=1.",
      difficulty: "advanced",
      inputs: ["I0", "I1", "S"],
      output: "Y",
      expression: "Y = (I0 AND NOT S) OR (I1 AND S)",
      goal: "Use NOT, AND, and OR to build a 2-to-1 multiplexer.",
      hint: "Invert S, gate each input path with AND, then merge both paths with OR.",
      gates: [
        { kind: "NOT", count: 1 },
        { kind: "AND", count: 2 },
        { kind: "OR", count: 1 },
      ],
    },
  },
};

export function scoreChallengeAttempt({
  expected,
  actual,
  gateCount,
  targetGateCount,
  mismatchLabel,
}: {
  expected: Array<0 | 1>;
  actual: Array<0 | 1 | null>;
  gateCount: number;
  targetGateCount: number;
  mismatchLabel?: string;
}): ChallengeScore {
  const totalRows = expected.length;
  const passedRows = expected.reduce<number>(
    (count, value, index) => count + (value === actual[index] ? 1 : 0),
    0,
  );
  const mismatchIndex = expected.findIndex((value, index) => value !== actual[index]);
  const accuracyScore = totalRows ? Math.round((passedRows / totalRows) * 80) : 0;
  const efficiencyScore =
    targetGateCount > 0
      ? Math.round(20 * Math.min(1, targetGateCount / Math.max(gateCount, targetGateCount)))
      : 20;
  const score = Math.min(100, accuracyScore + efficiencyScore);
  const mismatch =
    mismatchIndex >= 0 ? mismatchLabel || `row ${mismatchIndex + 1}` : "";
  return {
    passedRows,
    totalRows,
    mismatch,
    accuracyScore,
    efficiencyScore,
    score,
    feedback: mismatch ? "incorrect" : "correct",
  };
}

export function evaluateChallengeOnCircuit(
  challenge: StudyChallenge,
  nodes: LogicNode[],
  edges: LogicEdge[],
): ChallengeScore & { hasFloatingInputs: boolean; gateCount: number } {
  const parsed = parseBooleanExpression(challenge.expression);
  const expectedRows = truthTableForAst(parsed.ast);
  let actualRows: TruthRow[] = [];
  try {
    actualRows = truthTableForCircuit(nodes, edges);
  } catch {
    actualRows = [];
  }

  const expectedBits = expectedRows.map((row) => row.output);
  const actualBits = expectedRows.map((expectedRow) => {
    const match = actualRows.find((actualRow) =>
      Object.entries(expectedRow.inputs).every(
        ([key, val]) => actualRow.inputs[key] === val,
      ),
    );
    return match ? match.output : null;
  });

  const mismatchIdx = expectedBits.findIndex((bit, idx) => bit !== actualBits[idx]);
  let mismatchLabel = "";
  if (mismatchIdx >= 0) {
    const row = expectedRows[mismatchIdx]!;
    const pairs = Object.entries(row.inputs)
      .map(([k, v]) => `${k}=${v}`)
      .join(", ");
    mismatchLabel = `${pairs} (expected ${challenge.output}=${row.output})`;
  }

  const gateCount = nodes.filter(
    (node) => !["INPUT", "SWITCH", "OUTPUT", "LED"].includes(node.data.gateType),
  ).length;
  const targetGateCount = challenge.gates.reduce((sum, gate) => sum + gate.count, 0);

  const sourceNodes = nodes.filter((node) =>
    ["INPUT", "SWITCH"].includes(node.data.gateType),
  );
  const sourceLabels = sourceNodes.map((n) => n.data.label);
  const connectedLabels = sourceNodes
    .filter((n) => edges.some((e) => e.source === n.id))
    .map((n) => n.data.label);
  const hasFloatingInputs = challenge.inputs.some(
    (label) => !sourceLabels.includes(label) || !connectedLabels.includes(label),
  );

  const scoring = scoreChallengeAttempt({
    expected: expectedBits,
    actual: actualBits,
    gateCount,
    targetGateCount,
    mismatchLabel,
  });

  return { ...scoring, hasFloatingInputs, gateCount };
}

export function challengeStatusCopy(feedback: ChallengeFeedback, locale: "ar" | "en"): string {
  if (feedback === "correct") {
    return locale === "ar" ? "نجاح — أحسنت!" : "Success — well done!";
  }
  return locale === "ar" ? "تحتاج إلى تحسين" : "Needs improvement";
}
