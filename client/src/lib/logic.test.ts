import { describe, expect, it } from "vitest";
import { alignSelectedNodes, expressionToCircuit, parseBooleanExpression, persistDraggedNodePositions, simulateCircuit, trimEdgesForInputCount, truthTableCsv, truthTableForAst, verifyAiSpec } from "./logic";

describe("Boolean parser", () => {
  it("accepts English, symbolic, and conventional implicit-AND notation", () => {
    const english = parseBooleanExpression("Y = (A AND B) OR NOT C");
    const symbolic = parseBooleanExpression("Y = (A ∧ B) ∨ ¬C");
    const compact = parseBooleanExpression("Y = AB + C'");
    expect(truthTableForAst(english.ast).map((row) => row.output)).toEqual(truthTableForAst(symbolic.ast).map((row) => row.output));
    expect(truthTableForAst(compact.ast)).toHaveLength(8);
  });

  it("reports unbalanced expressions", () => {
    expect(() => parseBooleanExpression("(A OR B")).toThrow("closing parenthesis");
  });

  it("enumerates Boolean truth tables and exports a readable CSV", () => {
    const parsed = parseBooleanExpression("Y = A XOR B");
    const rows = truthTableForAst(parsed.ast);
    expect(rows).toHaveLength(4);
    expect(rows.map((row) => row.output)).toEqual([0, 1, 1, 0]);
    expect(truthTableCsv(rows, parsed.outputName)).toBe("A,B,Y\n0,0,0\n0,1,1\n1,0,1\n1,1,0");
  });
});

describe("local simulation engine", () => {
  it("evaluates generated circuits with the same behavior as their AST", () => {
    const generated = expressionToCircuit("Y = (A AND B) OR (A AND C) OR (B AND C)");
    const result = simulateCircuit(generated.nodes.map((node) => ({ ...node, data: { ...node.data, value: node.data.label === "A" || node.data.label === "B" ? 1 : 0 } })), generated.edges);
    expect(result.valid).toBe(true);
    expect(result.outputs.Y).toBe(1);
  });

  it("independently validates a structured AI logic specification", () => {
    const circuit = verifyAiSpec({ inputs: ["A", "B", "C"], output: "Y", expression: "AB + AC + BC" });
    expect(circuit.nodes.filter((node) => node.data.gateType === "OUTPUT")).toHaveLength(1);
  });

  it("flags a circuit that has no observable output", () => {
    const result = simulateCircuit([
      { id: "a", position: { x: 0, y: 0 }, data: { gateType: "INPUT", label: "A", value: 1 } },
    ], []);
    expect(result.valid).toBe(false);
    expect(result.diagnostics.some((diagnostic) => diagnostic.code === "MISSING_OUTPUT")).toBe(true);
  });

  it("evaluates a configurable three-input gate and accepts its third input port", () => {
    const nodes = [
      { id: "a", position: { x: 0, y: 0 }, data: { gateType: "INPUT" as const, label: "A", value: 1 as const } },
      { id: "b", position: { x: 0, y: 80 }, data: { gateType: "INPUT" as const, label: "B", value: 1 as const } },
      { id: "c", position: { x: 0, y: 160 }, data: { gateType: "INPUT" as const, label: "C", value: 1 as const } },
      { id: "and", position: { x: 180, y: 80 }, data: { gateType: "AND" as const, label: "AND 3", inputCount: 3 } },
      { id: "y", position: { x: 360, y: 80 }, data: { gateType: "OUTPUT" as const, label: "Y" } },
    ];
    const edges = [
      { id: "a-and", source: "a", sourceHandle: "out-0", target: "and", targetHandle: "in-0" },
      { id: "b-and", source: "b", sourceHandle: "out-0", target: "and", targetHandle: "in-1" },
      { id: "c-and", source: "c", sourceHandle: "out-0", target: "and", targetHandle: "in-2" },
      { id: "and-y", source: "and", sourceHandle: "out-0", target: "y", targetHandle: "in-0" },
    ];
    const result = simulateCircuit(nodes, edges);
    expect(result.valid).toBe(true);
    expect(result.outputs.Y).toBe(1);
  });

  it("removes only wires attached to input ports above a reduced gate limit", () => {
    const edges = [
      { id: "keep", source: "a", target: "gate", targetHandle: "in-1" },
      { id: "trim", source: "b", target: "gate", targetHandle: "in-3" },
      { id: "other", source: "c", target: "other", targetHandle: "in-4" },
    ];
    expect(trimEdgesForInputCount(edges, "gate", 3).map((edge) => edge.id)).toEqual(["keep", "other"]);
  });

  it("persists final positions for every node in a dragged selection", () => {
    const nodes = [
      { id: "a", position: { x: 10, y: 20 }, data: { gateType: "INPUT" as const, label: "A" } },
      { id: "b", position: { x: 40, y: 60 }, data: { gateType: "INPUT" as const, label: "B" } },
      { id: "c", position: { x: 80, y: 100 }, data: { gateType: "OUTPUT" as const, label: "Y" } },
    ];
    const moved = persistDraggedNodePositions(nodes, [
      { id: "a", position: { x: 110, y: 120 } },
      { id: "b", position: { x: 140, y: 160 } },
    ]);
    expect(moved.map((node) => node.position)).toEqual([{ x: 110, y: 120 }, { x: 140, y: 160 }, { x: 80, y: 100 }]);
  });

  it("aligns only selected gates on their requested horizontal or vertical axis", () => {
    const nodes = [
      { id: "a", position: { x: 20, y: 50 }, data: { gateType: "INPUT" as const, label: "A" } },
      { id: "b", position: { x: 90, y: 110 }, data: { gateType: "INPUT" as const, label: "B" } },
      { id: "y", position: { x: 200, y: 170 }, data: { gateType: "OUTPUT" as const, label: "Y" } },
    ];
    const horizontal = alignSelectedNodes(nodes, ["a", "b"], "horizontal");
    expect(horizontal.map((node) => node.position)).toEqual([{ x: 20, y: 80 }, { x: 90, y: 80 }, { x: 200, y: 170 }]);
    const vertical = alignSelectedNodes(nodes, ["a", "b"], "vertical");
    expect(vertical.map((node) => node.position)).toEqual([{ x: 55, y: 50 }, { x: 55, y: 110 }, { x: 200, y: 170 }]);
  });
});
