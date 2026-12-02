import { describe, expect, it } from "vitest";
import { exportFilename, truthTableRenderModel } from "./exportUtils";

describe("export helpers", () => {
  it("creates stable filenames for PNG and PDF exports", () => {
    expect(exportFilename("My logic circuit", "truth-table", "pdf")).toBe("my-logic-circuit-truth-table.pdf");
    expect(exportFilename("دائرة منطقية", "circuit", "png")).toBe("دائرة-منطقية-circuit.png");
  });

  it("builds a render model containing table headers and all output values", () => {
    const model = truthTableRenderModel([{ inputs: { A: 0, B: 1 }, intermediates: { AND_1: 0 }, output: 0 }], "Y");
    expect(model.headings).toEqual(["A", "B", "AND_1", "Y"]);
    expect(model.values).toEqual([[0, 1, 0, 0]]);
  });
});
