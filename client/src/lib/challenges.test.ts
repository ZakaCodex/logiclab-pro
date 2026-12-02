import { describe, expect, it } from "vitest";
import {
  buildLocalFallbackSpec,
  buildPresetCircuit,
  expressionToCircuit,
  kMapCells,
  parseBooleanExpression,
  toSymbolicExpression,
  truthTableForAst,
} from "./logic";
import {
  LOCAL_CHALLENGES,
  evaluateChallengeOnCircuit,
  scoreChallengeAttempt,
} from "./challenges";

describe("Karnaugh map & symbolic formatting", () => {
  it("converts textual Boolean operators to mathematical symbols", () => {
    expect(toSymbolicExpression("Y = (A AND B) OR NOT C")).toBe("Y = (A ∧ B) ∨ ¬ C");
    expect(toSymbolicExpression("A XOR B NAND C")).toBe("A ⊕ B ↑ C");
  });

  it("builds a 4-cell Gray-coded Karnaugh map for 2 variables", () => {
    const parsed = parseBooleanExpression("Y = A XOR B");
    const rows = truthTableForAst(parsed.ast);
    const cells = kMapCells(["A", "B"], rows);
    expect(cells).toHaveLength(4);
    expect(cells.filter((c) => c.isOne)).toHaveLength(2);
  });
});

describe("Interactive challenges & local fallback", () => {
  it("awards 100/100 when the student circuit matches the challenge truth table and gate budget", () => {
    const challenge = LOCAL_CHALLENGES.en.starter;
    const circuit = expressionToCircuit(challenge.expression);
    const result = evaluateChallengeOnCircuit(challenge, circuit.nodes, circuit.edges);
    expect(result.feedback).toBe("correct");
    expect(result.score).toBe(100);
    expect(result.passedRows).toBe(4);
  });

  it("computes partial accuracy scores deterministically", () => {
    const score = scoreChallengeAttempt({
      expected: [0, 1, 1, 0],
      actual: [0, 1, 0, 0],
      gateCount: 1,
      targetGateCount: 1,
    });
    expect(score.feedback).toBe("incorrect");
    expect(score.passedRows).toBe(3);
    expect(score.accuracyScore).toBe(60);
    expect(score.score).toBe(80);
  });

  it("produces a valid local fallback spec for Arabic majority prompts", () => {
    const spec = buildLocalFallbackSpec("صمم دائرة أغلبية لثلاثة مدخلات A و B و C", "ar");
    expect(spec.inputs).toEqual(["A", "B", "C"]);
    expect(spec.expression).toContain("AND");
    expect(spec.expression).toContain("OR");
  });

  it("builds multi-output practical presets cleanly", () => {
    const halfAdder = buildPresetCircuit("Half Adder (Full)");
    const mux = buildPresetCircuit("2-to-1 Multiplexer");
    expect(halfAdder?.nodes.length).toBe(6);
    expect(mux?.nodes.length).toBe(8);
  });
});

import {
  buildSequentialPreset,
  extractCustomIc,
  simulateCircuit,
} from "./logic";

describe("Sequential logic, ICs & Custom Subcircuits (v2.0)", () => {
  it("latches D into Q on a rising clock edge for D_FF", () => {
    const preset = buildSequentialPreset("Clocked D Flip-Flop")!;
    // Tick 1: CLK=0, D=1 -> Q stays 0
    const s1 = simulateCircuit(preset.nodes, preset.edges, {});
    const dff = preset.nodes.find((n) => n.data.gateType === "D_FF")!;
    expect(s1.nodeStates[dff.id]?.outputs[0]).toBe(0);

    // Tick 2: CLK rises 0 -> 1 with D=1 -> Q becomes 1, Q_bar becomes 0
    const risingNodes = preset.nodes.map((n) =>
      n.data.gateType === "CLOCK" ? { ...n, data: { ...n.data, value: 1 as const } } : n,
    );
    const s2 = simulateCircuit(risingNodes, preset.edges, s1.nextMemory);
    expect(s2.nodeStates[dff.id]?.outputs[0]).toBe(1);
    expect(s2.nodeStates[dff.id]?.outputs[1]).toBe(0);
  });

  it("extracts a reusable Custom IC truth table from a circuit", () => {
    const xorCircuit = expressionToCircuit("Y = A XOR B");
    const ic = extractCustomIc("MyXOR", xorCircuit.nodes, xorCircuit.edges);
    expect(ic.inputNames).toEqual(["A", "B"]);
    expect(ic.table).toEqual([0, 1, 1, 0]);
  });
});
