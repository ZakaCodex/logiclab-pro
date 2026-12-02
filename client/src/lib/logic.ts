export type Bit = 0 | 1;
export type Signal = Bit | null;

export type GateType =
  | "INPUT"
  | "SWITCH"
  | "CLOCK"
  | "OUTPUT"
  | "LED"
  | "HEX_DISPLAY"
  | "AND"
  | "OR"
  | "NOT"
  | "NAND"
  | "NOR"
  | "XOR"
  | "XNOR"
  | "D_FF"
  | "T_FF"
  | "JK_FF"
  | "MUX2"
  | "HALF_ADDER"
  | "CUSTOM_IC";

export type LedColor = "teal" | "red" | "amber" | "cyan" | "purple";

export type CustomIcDef = {
  id: string;
  name: string;
  inputNames: string[];
  outputName: string;
  /** Truth table outputs indexed by binary value of inputNames (MSB first). */
  table: Bit[];
};

export type SequentialMemory = Record<string, { q: Bit; prevClk: Bit }>;

export type CircuitNodeData = {
  gateType: GateType;
  label: string;
  value?: Bit;
  /** Adjustable only for supported combinational gates; constrained to 2–6. */
  inputCount?: number;
  description?: string;
  /** Clock frequency in Hz for CLOCK nodes (default 1 Hz). */
  freqHz?: number;
  /** Configurable LED color for LED nodes. */
  ledColor?: LedColor;
  /** Stored definition when gateType === "CUSTOM_IC". */
  customIc?: CustomIcDef;
};

export type LogicNode = {
  id: string;
  type?: string;
  position: { x: number; y: number };
  data: CircuitNodeData;
  selected?: boolean;
};

export type LogicEdge = {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string | null;
  targetHandle?: string | null;
  selected?: boolean;
  type?: string;
  animated?: boolean;
  className?: string;
  style?: { stroke?: string; strokeWidth?: number };
};

export type CircuitSnapshot = { nodes: LogicNode[]; edges: LogicEdge[] };

export type GateMeta = {
  type: GateType;
  title: string;
  description: string;
  inputs: number;
  outputs: number;
  category: "io" | "gates" | "advanced";
  inputLabels?: string[];
  outputLabels?: string[];
};

export const GATE_LIBRARY: GateMeta[] = [
  { type: "INPUT", title: "Input", description: "Named binary source", inputs: 0, outputs: 1, category: "io" },
  { type: "SWITCH", title: "Switch", description: "Clickable binary source", inputs: 0, outputs: 1, category: "io" },
  { type: "CLOCK", title: "Clock", description: "Periodic pulse generator", inputs: 0, outputs: 1, category: "io" },
  { type: "OUTPUT", title: "Output", description: "Named circuit output", inputs: 1, outputs: 0, category: "io" },
  { type: "LED", title: "LED", description: "Configurable color LED", inputs: 1, outputs: 0, category: "io" },
  { type: "HEX_DISPLAY", title: "7-Seg Hex", description: "4-bit Hex digit display (0–F)", inputs: 4, outputs: 0, category: "io", inputLabels: ["B3", "B2", "B1", "B0"] },
  { type: "AND", title: "AND", description: "1 when all inputs are 1", inputs: 2, outputs: 1, category: "gates" },
  { type: "OR", title: "OR", description: "1 when any input is 1", inputs: 2, outputs: 1, category: "gates" },
  { type: "NOT", title: "NOT", description: "Inverts its input", inputs: 1, outputs: 1, category: "gates" },
  { type: "NAND", title: "NAND", description: "Inverse AND", inputs: 2, outputs: 1, category: "gates" },
  { type: "NOR", title: "NOR", description: "Inverse OR", inputs: 2, outputs: 1, category: "gates" },
  { type: "XOR", title: "XOR", description: "1 when odd inputs are 1", inputs: 2, outputs: 1, category: "gates" },
  { type: "XNOR", title: "XNOR", description: "1 when inputs match", inputs: 2, outputs: 1, category: "gates" },
  { type: "D_FF", title: "D Flip-Flop", description: "Rising-edge D memory latch", inputs: 2, outputs: 2, category: "advanced", inputLabels: ["D", "CLK"], outputLabels: ["Q", "Q̄"] },
  { type: "T_FF", title: "T Flip-Flop", description: "Rising-edge toggle flip-flop", inputs: 2, outputs: 2, category: "advanced", inputLabels: ["T", "CLK"], outputLabels: ["Q", "Q̄"] },
  { type: "JK_FF", title: "JK Flip-Flop", description: "Rising-edge JK flip-flop", inputs: 3, outputs: 2, category: "advanced", inputLabels: ["J", "K", "CLK"], outputLabels: ["Q", "Q̄"] },
  { type: "MUX2", title: "2:1 MUX", description: "Selects I0 (S=0) or I1 (S=1)", inputs: 3, outputs: 1, category: "advanced", inputLabels: ["I0", "I1", "S"], outputLabels: ["Y"] },
  { type: "HALF_ADDER", title: "Half Adder", description: "Adds A + B → SUM & CARRY", inputs: 2, outputs: 2, category: "advanced", inputLabels: ["A", "B"], outputLabels: ["S", "C"] },
  { type: "CUSTOM_IC", title: "Custom IC", description: "Reusable saved subcircuit", inputs: 2, outputs: 1, category: "advanced" },
];

export const advancedComponents: GateType[] = ["D_FF", "T_FF", "JK_FF", "MUX2", "HALF_ADDER"];

export function gateMeta(type: GateType) {
  return GATE_LIBRARY.find((gate) => gate.type === type)!;
}

export const variableInputGateTypes: GateType[] = ["AND", "OR", "NAND", "NOR", "XOR", "XNOR"];

export function gateInputCount(node: Pick<LogicNode, "data">) {
  if (node.data.gateType === "CUSTOM_IC" && node.data.customIc) {
    return Math.max(1, node.data.customIc.inputNames.length);
  }
  const baseline = gateMeta(node.data.gateType).inputs;
  if (!variableInputGateTypes.includes(node.data.gateType)) return baseline;
  return Math.max(2, Math.min(6, node.data.inputCount ?? baseline));
}

export function trimEdgesForInputCount(edges: LogicEdge[], nodeId: string, inputCount: number) {
  return edges.filter((edge) => edge.target !== nodeId || Number(edge.targetHandle?.replace("in-", "")) < inputCount);
}

/** Applies the final positions reported by a single-node or multi-node drag. */
export function persistDraggedNodePositions(nodes: LogicNode[], draggedNodes: Array<Pick<LogicNode, "id" | "position">>) {
  const positions = new Map(draggedNodes.map((node) => [node.id, node.position]));
  return nodes.map((node) => positions.has(node.id) ? { ...node, position: positions.get(node.id)! } : node);
}

export function alignSelectedNodes(nodes: LogicNode[], selectedIds: string[], direction: "horizontal" | "vertical") {
  const selected = nodes.filter((node) => selectedIds.includes(node.id));
  if (selected.length < 2) return nodes;
  const target = selected.reduce((total, node) => total + (direction === "horizontal" ? node.position.y : node.position.x), 0) / selected.length;
  return nodes.map((node) => !selectedIds.includes(node.id) ? node : {
    ...node,
    position: direction === "horizontal" ? { ...node.position, y: Math.round(target) } : { ...node.position, x: Math.round(target) },
  });
}

export function makeId(prefix = "node") {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

export function cloneCircuit(snapshot: CircuitSnapshot): CircuitSnapshot {
  return JSON.parse(JSON.stringify(snapshot)) as CircuitSnapshot;
}

export type Diagnostic = {
  severity: "error" | "warning";
  code: string;
  message: string;
  nodeId?: string;
  edgeId?: string;
};

export type NodeSignalState = { inputs: Signal[]; outputs: Signal[] };

export type SimulationResult = {
  valid: boolean;
  diagnostics: Diagnostic[];
  nodeStates: Record<string, NodeSignalState>;
  edgeSignals: Record<string, Signal>;
  outputs: Record<string, Signal>;
  nextMemory: SequentialMemory;
};

const sourceKinds: GateType[] = ["INPUT", "SWITCH", "CLOCK", "AND", "OR", "NOT", "NAND", "NOR", "XOR", "XNOR", "D_FF", "T_FF", "JK_FF", "MUX2", "HALF_ADDER", "CUSTOM_IC"];
const sinkKinds: GateType[] = ["OUTPUT", "LED", "HEX_DISPLAY", "AND", "OR", "NOT", "NAND", "NOR", "XOR", "XNOR", "D_FF", "T_FF", "JK_FF", "MUX2", "HALF_ADDER", "CUSTOM_IC"];

function gateOperation(type: GateType, inputs: Signal[]): Signal {
  if (inputs.some((signal) => signal === null)) return null;
  const values = inputs as Bit[];
  switch (type) {
    case "AND": return values.every((value) => value === 1) ? 1 : 0;
    case "OR": return values.some((value) => value === 1) ? 1 : 0;
    case "NOT": return values[0] === 1 ? 0 : 1;
    case "NAND": return values.every((value) => value === 1) ? 0 : 1;
    case "NOR": return values.some((value) => value === 1) ? 0 : 1;
    case "XOR": return (values.filter((value) => value === 1).length % 2) as Bit;
    case "XNOR": return values.filter((value) => value === 1).length % 2 === 1 ? 0 : 1;
    default: return null;
  }
}

/** Evaluates combinational & sequential circuits (including clocks, flip-flops, hex displays, and custom ICs). */
export function simulateCircuit(nodes: LogicNode[], edges: LogicEdge[], prevMemory: SequentialMemory = {}): SimulationResult {
  const diagnostics: Diagnostic[] = [];
  const nodeMap = new Map(nodes.map((node) => [node.id, node]));
  const incoming = new Map<string, LogicEdge>();
  const outgoing = new Map<string, LogicEdge[]>();
  const nodeStates: Record<string, NodeSignalState> = {};
  const edgeSignals: Record<string, Signal> = {};
  const outputs: Record<string, Signal> = {};
  const nextMemory: SequentialMemory = { ...prevMemory };

  if (!nodes.some((node) => ["OUTPUT", "LED", "HEX_DISPLAY"].includes(node.data.gateType))) {
    diagnostics.push({ severity: "error", code: "MISSING_OUTPUT", message: "Add an Output, LED, or 7-Seg Hex display to complete the circuit." });
  }

  for (const node of nodes) {
    const meta = gateMeta(node.data.gateType);
    nodeStates[node.id] = { inputs: Array(gateInputCount(node)).fill(null), outputs: Array(meta.outputs).fill(null) };
  }

  for (const edge of edges) {
    const source = nodeMap.get(edge.source);
    const target = nodeMap.get(edge.target);
    const sourceIndex = Number(edge.sourceHandle?.replace("out-", ""));
    const targetIndex = Number(edge.targetHandle?.replace("in-", ""));
    if (!source || !target) {
      diagnostics.push({ severity: "error", code: "MISSING_NODE", message: "A wire references a component that no longer exists.", edgeId: edge.id });
      continue;
    }
    if (!sourceKinds.includes(source.data.gateType) || !edge.sourceHandle?.startsWith("out-") || Number.isNaN(sourceIndex)) {
      diagnostics.push({ severity: "error", code: "INVALID_SOURCE", message: `Wire from ${source.data.label} must start at an output port.`, edgeId: edge.id, nodeId: source.id });
      continue;
    }
    if (!sinkKinds.includes(target.data.gateType) || !edge.targetHandle?.startsWith("in-") || Number.isNaN(targetIndex)) {
      diagnostics.push({ severity: "error", code: "INVALID_TARGET", message: `Wire to ${target.data.label} must end at an input port.`, edgeId: edge.id, nodeId: target.id });
      continue;
    }
    const sourceMeta = gateMeta(source.data.gateType);
    const targetInputs = gateInputCount(target);
    if (sourceIndex >= sourceMeta.outputs || targetIndex >= targetInputs) {
      diagnostics.push({ severity: "error", code: "INVALID_PORT", message: "A wire uses a port that does not exist.", edgeId: edge.id });
      continue;
    }
    const key = `${target.id}:${targetIndex}`;
    if (incoming.has(key)) {
      diagnostics.push({ severity: "error", code: "MULTIPLE_DRIVERS", message: `${target.data.label} input ${targetIndex + 1} has more than one source.`, edgeId: edge.id, nodeId: target.id });
      continue;
    }
    incoming.set(key, edge);
    const fromKey = `${source.id}:${sourceIndex}`;
    outgoing.set(fromKey, [...(outgoing.get(fromKey) ?? []), edge]);
  }

  const status = new Map<string, "visiting" | "done">();
  const evaluate = (id: string): NodeSignalState => {
    const node = nodeMap.get(id);
    if (!node) return { inputs: [], outputs: [] };
    if (status.get(id) === "done") return nodeStates[id];
    if (status.get(id) === "visiting") {
      diagnostics.push({ severity: "error", code: "CIRCULAR_DEPENDENCY", message: `Circular dependency detected around ${node.data.label}.`, nodeId: id });
      return nodeStates[id];
    }
    status.set(id, "visiting");
    const meta = gateMeta(node.data.gateType);
    const state = nodeStates[id];
    if (node.data.gateType === "INPUT" || node.data.gateType === "SWITCH" || node.data.gateType === "CLOCK") {
      state.outputs[0] = node.data.value ?? 0;
    } else if (["D_FF", "T_FF", "JK_FF"].includes(node.data.gateType)) {
      const mem = prevMemory[id] ?? { q: 0 as Bit, prevClk: 0 as Bit };
      // Pre-populate outputs with stored Q so feedback loops into flip-flops work cleanly
      state.outputs[0] = mem.q;
      state.outputs[1] = (mem.q === 1 ? 0 : 1) as Bit;
      for (let inputIndex = 0; inputIndex < gateInputCount(node); inputIndex += 1) {
        const edge = incoming.get(`${id}:${inputIndex}`);
        if (!edge) {
          state.inputs[inputIndex] = 0;
          continue;
        }
        const sourceState = evaluate(edge.source);
        const sourceIndex = Number(edge.sourceHandle?.replace("out-", ""));
        const signal = sourceState.outputs[sourceIndex] ?? 0;
        state.inputs[inputIndex] = signal;
        edgeSignals[edge.id] = signal;
      }
      let nextQ: Bit = mem.q;
      const clkIndex = node.data.gateType === "JK_FF" ? 2 : 1;
      const clk = (state.inputs[clkIndex] ?? 0) as Bit;
      const risingEdge = mem.prevClk === 0 && clk === 1;
      if (risingEdge) {
        if (node.data.gateType === "D_FF") {
          nextQ = (state.inputs[0] ?? 0) as Bit;
        } else if (node.data.gateType === "T_FF") {
          nextQ = (state.inputs[0] === 1 ? (mem.q === 1 ? 0 : 1) : mem.q) as Bit;
        } else if (node.data.gateType === "JK_FF") {
          const j = (state.inputs[0] ?? 0) as Bit;
          const k = (state.inputs[1] ?? 0) as Bit;
          if (j === 1 && k === 0) nextQ = 1;
          else if (j === 0 && k === 1) nextQ = 0;
          else if (j === 1 && k === 1) nextQ = (mem.q === 1 ? 0 : 1) as Bit;
        }
      }
      nextMemory[id] = { q: nextQ, prevClk: clk };
      state.outputs[0] = nextQ;
      state.outputs[1] = (nextQ === 1 ? 0 : 1) as Bit;
    } else {
      for (let inputIndex = 0; inputIndex < gateInputCount(node); inputIndex += 1) {
        const edge = incoming.get(`${id}:${inputIndex}`);
        if (!edge) {
          if (node.data.gateType !== "HEX_DISPLAY") {
            diagnostics.push({ severity: "warning", code: "FLOATING_INPUT", message: `${node.data.label} input ${inputIndex + 1} is not connected.`, nodeId: id });
          }
          state.inputs[inputIndex] = node.data.gateType === "HEX_DISPLAY" ? 0 : null;
          continue;
        }
        const sourceState = evaluate(edge.source);
        const sourceIndex = Number(edge.sourceHandle?.replace("out-", ""));
        const signal = sourceState.outputs[sourceIndex] ?? null;
        state.inputs[inputIndex] = signal;
        edgeSignals[edge.id] = signal;
      }
      if (node.data.gateType === "OUTPUT" || node.data.gateType === "LED") {
        outputs[node.data.label] = state.inputs[0] ?? null;
      } else if (node.data.gateType === "HEX_DISPLAY") {
        const b3 = state.inputs[0] === 1 ? 8 : 0;
        const b2 = state.inputs[1] === 1 ? 4 : 0;
        const b1 = state.inputs[2] === 1 ? 2 : 0;
        const b0 = state.inputs[3] === 1 ? 1 : 0;
        outputs[node.data.label] = ((b3 + b2 + b1 + b0) > 0 ? 1 : 0) as Bit;
      } else if (node.data.gateType === "MUX2") {
        if (state.inputs.some((s) => s === null)) state.outputs[0] = null;
        else state.outputs[0] = state.inputs[2] === 1 ? state.inputs[1]! : state.inputs[0]!;
      } else if (node.data.gateType === "HALF_ADDER") {
        if (state.inputs.some((s) => s === null)) { state.outputs[0] = null; state.outputs[1] = null; }
        else {
          const a = state.inputs[0] as Bit;
          const b = state.inputs[1] as Bit;
          state.outputs[0] = (a ^ b) as Bit;
          state.outputs[1] = (a & b) as Bit;
        }
      } else if (node.data.gateType === "CUSTOM_IC" && node.data.customIc) {
        if (state.inputs.some((s) => s === null)) state.outputs[0] = null;
        else {
          const idx = state.inputs.reduce<number>((acc, bit) => (acc << 1) | (bit === 1 ? 1 : 0), 0);
          state.outputs[0] = node.data.customIc.table[idx] ?? 0;
        }
      } else {
        state.outputs[0] = gateOperation(node.data.gateType, state.inputs);
      }
    }
    for (let outputIndex = 0; outputIndex < meta.outputs; outputIndex += 1) {
      const signal = state.outputs[outputIndex] ?? null;
      for (const edge of outgoing.get(`${id}:${outputIndex}`) ?? []) edgeSignals[edge.id] = signal;
    }
    status.set(id, "done");
    return state;
  };

  nodes.forEach((node) => evaluate(node.id));
  for (const node of nodes.filter((candidate) => candidate.data.gateType === "OUTPUT" || candidate.data.gateType === "LED")) {
    outputs[node.data.label] = nodeStates[node.id].inputs[0] ?? null;
  }
  return { valid: !diagnostics.some((item) => item.severity === "error"), diagnostics, nodeStates, edgeSignals, outputs, nextMemory };
}

export type AstNode =
  | { kind: "variable"; name: string }
  | { kind: "not"; value: AstNode }
  | { kind: "binary"; op: "AND" | "OR" | "NAND" | "NOR" | "XOR" | "XNOR"; left: AstNode; right: AstNode };

type Token = { type: "IDENT" | "OP" | "LPAREN" | "RPAREN" | "POSTFIX"; value: string; index: number };

function tokenize(input: string): Token[] {
  let source = input.trim().replace(/^[A-Za-z][A-Za-z0-9_]*\s*=\s*/, "");
  source = source.replaceAll("∧", " AND ").replaceAll("∨", " OR ").replaceAll("¬", " NOT ").replaceAll("×", " * ");
  const raw: Token[] = [];
  let index = 0;
  while (index < source.length) {
    const char = source[index]!;
    if (/\s/.test(char)) { index += 1; continue; }
    if (char === "(") { raw.push({ type: "LPAREN", value: char, index }); index += 1; continue; }
    if (char === ")") { raw.push({ type: "RPAREN", value: char, index }); index += 1; continue; }
    if (char === "'") { raw.push({ type: "POSTFIX", value: "NOT", index }); index += 1; continue; }
    if (char === "+") { raw.push({ type: "OP", value: "OR", index }); index += 1; continue; }
    if (char === "*") { raw.push({ type: "OP", value: "AND", index }); index += 1; continue; }
    const ident = source.slice(index).match(/^[A-Za-z][A-Za-z0-9_]*/);
    if (!ident) throw new Error(`Unsupported character “${char}” at position ${index + 1}.`);
    const word = ident[0]!;
    const upper = word.toUpperCase();
    if (["AND", "OR", "NOT", "NAND", "NOR", "XOR", "XNOR"].includes(upper)) raw.push({ type: "OP", value: upper, index });
    else if (/^[A-Z]{2,8}$/.test(word)) {
      word.split("").forEach((letter, offset) => raw.push({ type: "IDENT", value: letter, index: index + offset }));
    } else raw.push({ type: "IDENT", value: word, index });
    index += word.length;
  }
  const tokens: Token[] = [];
  const endsTerm = (token?: Token) => token && (token.type === "IDENT" || token.type === "RPAREN" || token.type === "POSTFIX");
  const startsTerm = (token?: Token) => token && (token.type === "IDENT" || token.type === "LPAREN" || (token.type === "OP" && token.value === "NOT"));
  for (const token of raw) {
    if (endsTerm(tokens.at(-1)) && startsTerm(token)) tokens.push({ type: "OP", value: "AND", index: token.index });
    tokens.push(token);
  }
  return tokens;
}

export type ParsedExpression = { outputName: string; ast: AstNode; variables: string[] };

/** Parses English and symbolic Boolean expressions with conventional precedence. */
export function parseBooleanExpression(input: string): ParsedExpression {
  const assignment = input.match(/^\s*([A-Za-z][A-Za-z0-9_]*)\s*=/);
  const outputName = assignment?.[1] ?? "Y";
  const tokens = tokenize(input);
  if (!tokens.length) throw new Error("Enter a Boolean expression first.");
  let cursor = 0;
  const peek = () => tokens[cursor];
  const consume = () => tokens[cursor++];
  const parsePrimary = (): AstNode => {
    const token = consume();
    if (!token) throw new Error("Expression ended unexpectedly.");
    if (token.type === "IDENT") return { kind: "variable", name: token.value };
    if (token.type === "LPAREN") {
      const expression = parseOr();
      const closing = consume();
      if (!closing || closing.type !== "RPAREN") throw new Error("A closing parenthesis is missing.");
      return expression;
    }
    throw new Error(`Expected a variable or “(” at position ${token.index + 1}.`);
  };
  const parseUnary = (): AstNode => {
    if (peek()?.type === "OP" && peek()?.value === "NOT") {
      consume();
      return { kind: "not", value: parseUnary() };
    }
    let result = parsePrimary();
    while (peek()?.type === "POSTFIX") { consume(); result = { kind: "not", value: result }; }
    return result;
  };
  const parseAnd = (): AstNode => {
    let result = parseUnary();
    while (peek()?.type === "OP" && ["AND", "NAND"].includes(peek()!.value)) {
      const operator = consume()!.value as "AND" | "NAND";
      result = { kind: "binary", op: operator, left: result, right: parseUnary() };
    }
    return result;
  };
  const parseXor = (): AstNode => {
    let result = parseAnd();
    while (peek()?.type === "OP" && ["XOR", "XNOR"].includes(peek()!.value)) {
      const operator = consume()!.value as "XOR" | "XNOR";
      result = { kind: "binary", op: operator, left: result, right: parseAnd() };
    }
    return result;
  };
  const parseOr = (): AstNode => {
    let result = parseXor();
    while (peek()?.type === "OP" && ["OR", "NOR"].includes(peek()!.value)) {
      const operator = consume()!.value as "OR" | "NOR";
      result = { kind: "binary", op: operator, left: result, right: parseXor() };
    }
    return result;
  };
  const ast = parseOr();
  if (peek()) throw new Error(`Unexpected token “${peek()!.value}” at position ${peek()!.index + 1}.`);
  const variables = Array.from(new Set(listVariables(ast))).sort();
  return { outputName, ast, variables };
}

export function listVariables(ast: AstNode): string[] {
  if (ast.kind === "variable") return [ast.name];
  if (ast.kind === "not") return listVariables(ast.value);
  return [...listVariables(ast.left), ...listVariables(ast.right)];
}

export function evaluateAst(ast: AstNode, values: Record<string, Bit>): Bit {
  if (ast.kind === "variable") return values[ast.name] ?? 0;
  if (ast.kind === "not") return evaluateAst(ast.value, values) === 1 ? 0 : 1;
  const left = evaluateAst(ast.left, values);
  const right = evaluateAst(ast.right, values);
  switch (ast.op) {
    case "AND": return (left & right) as Bit;
    case "OR": return (left | right) as Bit;
    case "NAND": return (left & right) === 1 ? 0 : 1;
    case "NOR": return (left | right) === 1 ? 0 : 1;
    case "XOR": return left === right ? 0 : 1;
    case "XNOR": return left === right ? 1 : 0;
  }
}

export function astToText(ast: AstNode, symbolic = false): string {
  if (ast.kind === "variable") return ast.name;
  if (ast.kind === "not") return symbolic ? `¬${astToText(ast.value, symbolic)}` : `NOT ${astToText(ast.value, symbolic)}`;
  const symbols: Record<string, string> = { AND: "∧", OR: "∨", NAND: "⊼", NOR: "⊽", XOR: "⊕", XNOR: "⊙" };
  return `(${astToText(ast.left, symbolic)} ${symbolic ? symbols[ast.op] : ast.op} ${astToText(ast.right, symbolic)})`;
}

function astEqual(a: AstNode, b: AstNode): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function complementary(a: AstNode, b: AstNode): boolean {
  return (a.kind === "not" && astEqual(a.value, b)) || (b.kind === "not" && astEqual(b.value, a));
}

/** Applies a small, explainable set of algebraic reductions rather than obscuring the original answer. */
export function simplifyAst(ast: AstNode): { ast: AstNode; steps: string[] } {
  if (ast.kind === "variable") return { ast, steps: [] };
  if (ast.kind === "not") {
    const inner = simplifyAst(ast.value);
    if (inner.ast.kind === "not") return { ast: inner.ast.value, steps: [...inner.steps, "Double negation law: NOT (NOT A) = A"] };
    return { ast: { kind: "not", value: inner.ast }, steps: inner.steps };
  }
  const left = simplifyAst(ast.left);
  const right = simplifyAst(ast.right);
  const rebuilt: AstNode = { kind: "binary", op: ast.op, left: left.ast, right: right.ast };
  if (ast.op === "OR" && left.ast.kind === "binary" && right.ast.kind === "binary" && left.ast.op === "AND" && right.ast.op === "AND") {
    const pairs: Array<[AstNode, AstNode]> = [[left.ast.left, right.ast.left], [left.ast.left, right.ast.right], [left.ast.right, right.ast.left], [left.ast.right, right.ast.right]];
    for (const [candidate, other] of pairs) {
      const remainingLeft = astEqual(candidate, left.ast.left) ? left.ast.right : left.ast.left;
      const remainingRight = astEqual(candidate, right.ast.left) ? right.ast.right : right.ast.left;
      if (astEqual(remainingLeft, other) || astEqual(remainingRight, other)) continue;
      if (astEqual(candidate, left.ast.left) || astEqual(candidate, left.ast.right)) {
        const lOther = astEqual(candidate, left.ast.left) ? left.ast.right : left.ast.left;
        const rOther = astEqual(candidate, right.ast.left) ? right.ast.right : right.ast.left;
        if (complementary(lOther, rOther)) {
          return { ast: candidate, steps: [...left.steps, ...right.steps, "Distributive law, then Complement law: A·B + A·NOT B = A(B + NOT B) = A"] };
        }
      }
    }
  }
  return { ast: rebuilt, steps: [...left.steps, ...right.steps] };
}

export type TruthRow = { inputs: Record<string, Bit>; output: Bit; intermediates: Record<string, Signal> };

export function truthTableForAst(ast: AstNode): TruthRow[] {
  const variables = Array.from(new Set(listVariables(ast))).sort();
  const rows: TruthRow[] = [];
  for (let value = 0; value < 2 ** variables.length; value += 1) {
    const inputs = Object.fromEntries(variables.map((variable, index) => [variable, ((value >> (variables.length - index - 1)) & 1) as Bit]));
    rows.push({ inputs, output: evaluateAst(ast, inputs), intermediates: {} });
  }
  return rows;
}

export function truthTableForCircuit(nodes: LogicNode[], edges: LogicEdge[]): TruthRow[] {
  const inputNodes = nodes.filter((node) => node.data.gateType === "INPUT" || node.data.gateType === "SWITCH");
  if (inputNodes.length > 8) throw new Error("Truth tables are limited to eight inputs in this workspace.");
  const outputNode = nodes.find((node) => node.data.gateType === "OUTPUT" || node.data.gateType === "LED");
  if (!outputNode) throw new Error("Add an Output or LED component before generating a truth table.");
  const rows: TruthRow[] = [];
  for (let value = 0; value < 2 ** inputNodes.length; value += 1) {
    const inputValues = Object.fromEntries(inputNodes.map((node, index) => [node.id, ((value >> (inputNodes.length - index - 1)) & 1) as Bit]));
    const testNodes = nodes.map((node) => ({ ...node, data: { ...node.data, value: inputValues[node.id] ?? node.data.value } }));
    const result = simulateCircuit(testNodes, edges);
    const inputs = Object.fromEntries(inputNodes.map((node) => [node.data.label, inputValues[node.id] ?? 0]));
    const intermediates = Object.fromEntries(testNodes.filter((node) => gateMeta(node.data.gateType).outputs > 0 && !["INPUT", "SWITCH"].includes(node.data.gateType)).map((node) => [node.data.label, result.nodeStates[node.id]?.outputs[0] ?? null]));
    rows.push({ inputs, output: result.nodeStates[outputNode.id]?.inputs[0] ?? null as unknown as Bit, intermediates });
  }
  return rows;
}

export function truthTableCsv(rows: TruthRow[], outputName = "Y") {
  if (!rows.length) return "";
  const variables = Object.keys(rows[0]!.inputs);
  const intermediateNames = Object.keys(rows[0]!.intermediates);
  const heading = [...variables, ...intermediateNames, outputName];
  const lines = rows.map((row) => [...variables.map((name) => row.inputs[name]), ...intermediateNames.map((name) => row.intermediates[name] ?? "?"), row.output].join(","));
  return [heading.join(","), ...lines].join("\n");
}

export function expressionToCircuit(input: string): { nodes: LogicNode[]; edges: LogicEdge[]; parsed: ParsedExpression; steps: string[] } {
  const parsed = parseBooleanExpression(input);
  const simplified = simplifyAst(parsed.ast);
  const nodes: LogicNode[] = [];
  const edges: LogicEdge[] = [];
  const inputIds = new Map<string, string>();
  const addInput = (name: string) => {
    const existing = inputIds.get(name);
    if (existing) return existing;
    const id = makeId("input");
    const row = inputIds.size;
    inputIds.set(name, id);
    nodes.push({ id, type: "logic", position: { x: 70, y: 120 + row * 112 }, data: { gateType: "INPUT", label: name, value: 0, description: "Expression variable" } });
    return id;
  };
  const build = (ast: AstNode, depth = 0): { id: string; y: number } => {
    if (ast.kind === "variable") {
      const id = addInput(ast.name);
      return { id, y: nodes.find((node) => node.id === id)!.position.y };
    }
    if (ast.kind === "not") {
      const child = build(ast.value, depth + 1);
      const id = makeId("not");
      nodes.push({ id, type: "logic", position: { x: 330 + depth * 200, y: child.y }, data: { gateType: "NOT", label: `NOT ${astToText(ast.value)}`, description: "Generated inverter" } });
      edges.push({ id: makeId("wire"), source: child.id, sourceHandle: "out-0", target: id, targetHandle: "in-0" });
      return { id, y: child.y };
    }
    const left = build(ast.left, depth + 1);
    const right = build(ast.right, depth + 1);
    const id = makeId("gate");
    const y = (left.y + right.y) / 2;
    nodes.push({ id, type: "logic", position: { x: 350 + depth * 205, y }, data: { gateType: ast.op, label: ast.op, description: "Generated from Boolean expression" } });
    edges.push(
      { id: makeId("wire"), source: left.id, sourceHandle: "out-0", target: id, targetHandle: "in-0" },
      { id: makeId("wire"), source: right.id, sourceHandle: "out-0", target: id, targetHandle: "in-1" },
    );
    return { id, y };
  };
  const final = build(simplified.ast);
  const outputId = makeId("output");
  nodes.push({ id: outputId, type: "logic", position: { x: 930, y: final.y }, data: { gateType: "OUTPUT", label: parsed.outputName, description: "Expression output" } });
  edges.push({ id: makeId("wire"), source: final.id, sourceHandle: "out-0", target: outputId, targetHandle: "in-0" });
  return { nodes, edges, parsed: { ...parsed, ast: simplified.ast }, steps: simplified.steps };
}

export function deriveCircuitExpression(nodes: LogicNode[], edges: LogicEdge[]): string {
  const nodeMap = new Map(nodes.map((node) => [node.id, node]));
  const visited = new Set<string>();
  const incoming = new Map<string, LogicEdge>();
  for (const edge of edges) {
    const inputIndex = Number(edge.targetHandle?.replace("in-", ""));
    if (!Number.isNaN(inputIndex)) incoming.set(`${edge.target}:${inputIndex}`, edge);
  }
  const derive = (id: string): string => {
    const node = nodeMap.get(id);
    if (!node) throw new Error("Circuit contains a missing component.");
    if (visited.has(id)) throw new Error("A circular dependency cannot be converted to an expression.");
    if (node.data.gateType === "INPUT" || node.data.gateType === "SWITCH") return node.data.label;
    visited.add(id);
    const parts = Array.from({ length: gateInputCount(node) }, (_, index) => {
      const edge = incoming.get(`${id}:${index}`);
      if (!edge) throw new Error(`${node.data.label} has a floating input.`);
      return derive(edge.source);
    });
    visited.delete(id);
    if (node.data.gateType === "OUTPUT" || node.data.gateType === "LED") return parts[0]!;
    if (node.data.gateType === "NOT") return `NOT (${parts[0]})`;
    return `(${parts.join(` ${node.data.gateType} `)})`;
  };
  const output = nodes.find((node) => node.data.gateType === "OUTPUT" || node.data.gateType === "LED");
  if (!output) throw new Error("Add an Output component before deriving an expression.");
  return `${output.data.label} = ${derive(output.id)}`;
}

export function verifyAiSpec(spec: { inputs: string[]; output: string; expression: string }) {
  const parsed = parseBooleanExpression(spec.expression);
  const expected = Array.from(new Set(spec.inputs)).sort();
  const actual = parsed.variables.sort();
  if (!expected.length || expected.length > 8) throw new Error("The AI specification must contain between 1 and 8 inputs.");
  if (expected.join("|") !== actual.join("|")) throw new Error(`AI inputs (${expected.join(", ")}) do not match expression variables (${actual.join(", ")}).`);
  if (parsed.outputName !== "Y" && parsed.outputName !== spec.output) throw new Error("The AI output label does not match its Boolean expression.");
  const generated = expressionToCircuit(`${spec.output} = ${spec.expression.replace(/^\s*[A-Za-z][A-Za-z0-9_]*\s*=\s*/, "")}`);
  const rowsFromAst = truthTableForAst(parsed.ast);
  const rowsFromCircuit = truthTableForCircuit(generated.nodes, generated.edges);
  if (rowsFromAst.some((row, index) => row.output !== rowsFromCircuit[index]?.output)) throw new Error("Independent truth-table validation rejected the AI circuit.");
  return generated;
}

/** Converts textual Boolean operators to mathematical logic symbols. */
export function toSymbolicExpression(expression: string): string {
  return expression
    .replace(/\bXNOR\b/gi, "↔")
    .replace(/\bNAND\b/gi, "↑")
    .replace(/\bNOR\b/gi, "↓")
    .replace(/\bXOR\b/gi, "⊕")
    .replace(/\bAND\b/gi, "∧")
    .replace(/\bOR\b/gi, "∨")
    .replace(/\bNOT\b/gi, "¬")
    .replace(/\s+/g, " ")
    .trim();
}

export type KMapCell = {
  bits: number[];
  minterm: number;
  isOne: boolean;
  groupClass: "" | "group-a" | "group-b" | "group-single";
};

function grayCode(value: number) {
  return value ^ (value >> 1);
}

/** Generates Gray-coded Karnaugh Map cells for 2 to 4 variables from a truth table. */
export function kMapCells(variables: string[], rows: TruthRow[]): KMapCell[] {
  if (variables.length < 2 || variables.length > 4 || !rows.length) return [];
  const rowBits = variables.length <= 3 ? 1 : 2;
  const colBits = variables.length - rowBits;
  const rowCount = 2 ** rowBits;
  const colCount = 2 ** colBits;

  const baseCells = Array.from({ length: rowCount }, (_, r) => grayCode(r)).flatMap((grayRow) =>
    Array.from({ length: colCount }, (_, c) => grayCode(c)).map((grayCol) => {
      const bitStr = `${grayRow.toString(2).padStart(rowBits, "0")}${grayCol.toString(2).padStart(colBits, "0")}`;
      const bits = bitStr.split("").map(Number);
      const minterm = parseInt(bitStr, 2);
      const match = rows.find((row) => variables.every((name, idx) => row.inputs[name] === bits[idx]));
      return { bits, minterm, isOne: match?.output === 1 };
    }),
  );

  return baseCells.map((cell, index) => {
    if (!cell.isOne) return { ...cell, groupClass: "" as const };
    const row = Math.floor(index / colCount);
    const col = index % colCount;
    const neighbors = [
      row * colCount + ((col + 1) % colCount),
      row * colCount + ((col - 1 + colCount) % colCount),
      ((row + 1) % rowCount) * colCount + col,
      ((row - 1 + rowCount) % rowCount) * colCount + col,
    ];
    const horizontal = neighbors.slice(0, 2).some((n) => baseCells[n]?.isOne);
    const vertical = neighbors.slice(2).some((n) => baseCells[n]?.isOne);
    const groupClass = horizontal ? "group-a" : vertical ? "group-b" : "group-single";
    return { ...cell, groupClass };
  });
}

/** Deterministic local fallback analyzer used when Gemini API is offline or unconfigured. */
export function buildLocalFallbackSpec(prompt: string, locale: "ar" | "en") {
  const outputHint = prompt.match(/(?:output|خرج)\s*(?:is|=|هو)?\s*([A-Za-z])\b/i)?.[1]?.toUpperCase();
  const rawVars = Array.from(new Set((prompt.match(/\b[A-Za-z]\b/g) ?? []).map((item) => item.toUpperCase())))
    .filter((v) => v !== outputHint);
  const lower = prompt.toLowerCase();
  const isMajority = /(at least two|majority|صوتين|ثلاثة أصوات|أغلبي|اغلبي|اثنين|عضوين)/i.test(lower);
  const isTwoSwitch = /(مفتاحين|مفتاحان|two switches|two-switch|مختلفين|differ|xor|exclusive|حصري)/i.test(lower);
  const isMux = /(multiplexer|mux|محدد|مبدّل|selector|تختار)/i.test(lower);

  let inputs: string[] = rawVars.length >= 2 ? rawVars.slice(0, 4) : isTwoSwitch ? ["A", "B"] : ["A", "B", "C"];
  let output = outputHint || (isTwoSwitch ? "L" : "Y");
  let expressionBody = "";

  if (prompt.includes("=") || /\b(and|or|not|xor|nand|nor|xnor)\b/i.test(prompt)) {
    const eqPart = prompt.match(/=\s*(.+)$/)?.[1] ?? prompt;
    output = prompt.match(/^\s*([A-Za-z][A-Za-z0-9_]*)\s*=/)?.[1]?.toUpperCase() ?? output;
    expressionBody = eqPart.trim();
    try {
      const parsed = parseBooleanExpression(`${output} = ${expressionBody}`);
      inputs = parsed.variables.length ? parsed.variables : inputs;
    } catch {
      expressionBody = `${inputs[0] ?? "A"} AND ${inputs[1] ?? "B"}`;
    }
  } else if (isMux) {
    inputs = ["I0", "I1", "S"];
    expressionBody = "(I0 AND NOT S) OR (I1 AND S)";
  } else if (isTwoSwitch && inputs.length >= 2) {
    inputs = inputs.slice(0, 2);
    expressionBody = `${inputs[0]} XOR ${inputs[1]}`;
  } else if (isMajority && inputs.length >= 3) {
    inputs = inputs.slice(0, 3);
    expressionBody = `(${inputs[0]} AND ${inputs[1]}) OR (${inputs[0]} AND ${inputs[2]}) OR (${inputs[1]} AND ${inputs[2]})`;
  } else if (/(r\s*(=|is|equals|يساوي)\s*0)/i.test(lower) && inputs.length >= 3) {
    inputs = inputs.slice(0, 3);
    expressionBody = `(${inputs[0]} OR ${inputs[1]}) AND NOT ${inputs[2]}`;
  } else {
    inputs = inputs.slice(0, 3);
    expressionBody = inputs.join(" AND ");
  }

  const expression = `${output} = ${expressionBody}`;
  return {
    inputs,
    output,
    expression,
    condition:
      locale === "ar"
        ? `تم تحليل المسألة محلياً واستنتاج المعادلة المنطقية ${expression}.`
        : `Locally analyzed into Boolean condition ${expression}.`,
    summary:
      locale === "ar"
        ? `حل محلي مُتحقق منه (${inputs.join("، ")} → ${output})`
        : `Locally verified solution (${inputs.join(", ")} → ${output})`,
    explanation:
      locale === "ar"
        ? [
            `تم تحديد المدخلات: ${inputs.join("، ")} والخرج: ${output}.`,
            `المعادلة المنطقية الناتجة: ${expression}.`,
            "تم التحقق من جدول الحقيقة محلياً قبل عرض الدائرة على مساحة العمل.",
          ]
        : [
            `Identified inputs: ${inputs.join(", ")} and output: ${output}.`,
            `Derived Boolean expression: ${expression}.`,
            "Truth table was independently verified locally before updating the canvas.",
          ],
  };
}

/** Multi-gate practical circuit presets ported from Digital Logic Lab into React Flow format. */
export function buildPresetCircuit(presetName: string): CircuitSnapshot | null {
  if (presetName === "Half Adder (Full)") {
    const a: LogicNode = { id: makeId("in"), type: "logic", position: { x: 60, y: 120 }, data: { gateType: "INPUT", label: "A", value: 1, description: "Input bit A" } };
    const b: LogicNode = { id: makeId("in"), type: "logic", position: { x: 60, y: 280 }, data: { gateType: "INPUT", label: "B", value: 0, description: "Input bit B" } };
    const xor: LogicNode = { id: makeId("xor"), type: "logic", position: { x: 340, y: 120 }, data: { gateType: "XOR", label: "SUM", description: "A XOR B" } };
    const and: LogicNode = { id: makeId("and"), type: "logic", position: { x: 340, y: 280 }, data: { gateType: "AND", label: "CARRY", description: "A AND B" } };
    const sumOut: LogicNode = { id: makeId("out"), type: "logic", position: { x: 640, y: 120 }, data: { gateType: "OUTPUT", label: "SUM", description: "Sum output" } };
    const carryLed: LogicNode = { id: makeId("led"), type: "logic", position: { x: 640, y: 280 }, data: { gateType: "LED", label: "CARRY", description: "Carry LED" } };
    return {
      nodes: [a, b, xor, and, sumOut, carryLed],
      edges: [
        { id: makeId("w"), source: a.id, sourceHandle: "out-0", target: xor.id, targetHandle: "in-0", type: "smoothstep" },
        { id: makeId("w"), source: b.id, sourceHandle: "out-0", target: xor.id, targetHandle: "in-1", type: "smoothstep" },
        { id: makeId("w"), source: a.id, sourceHandle: "out-0", target: and.id, targetHandle: "in-0", type: "smoothstep" },
        { id: makeId("w"), source: b.id, sourceHandle: "out-0", target: and.id, targetHandle: "in-1", type: "smoothstep" },
        { id: makeId("w"), source: xor.id, sourceHandle: "out-0", target: sumOut.id, targetHandle: "in-0", type: "smoothstep" },
        { id: makeId("w"), source: and.id, sourceHandle: "out-0", target: carryLed.id, targetHandle: "in-0", type: "smoothstep" },
      ],
    };
  }
  if (presetName === "Full Adder (Full)") {
    const a: LogicNode = { id: makeId("in"), type: "logic", position: { x: 50, y: 80 }, data: { gateType: "INPUT", label: "A", value: 1 } };
    const b: LogicNode = { id: makeId("in"), type: "logic", position: { x: 50, y: 220 }, data: { gateType: "INPUT", label: "B", value: 0 } };
    const cin: LogicNode = { id: makeId("in"), type: "logic", position: { x: 50, y: 360 }, data: { gateType: "INPUT", label: "Cin", value: 1 } };
    const xor1: LogicNode = { id: makeId("xor"), type: "logic", position: { x: 300, y: 120 }, data: { gateType: "XOR", label: "X1" } };
    const xor2: LogicNode = { id: makeId("xor"), type: "logic", position: { x: 560, y: 120 }, data: { gateType: "XOR", label: "SUM" } };
    const and1: LogicNode = { id: makeId("and"), type: "logic", position: { x: 300, y: 280 }, data: { gateType: "AND", label: "C1" } };
    const and2: LogicNode = { id: makeId("and"), type: "logic", position: { x: 560, y: 320 }, data: { gateType: "AND", label: "C2" } };
    const or1: LogicNode = { id: makeId("or"), type: "logic", position: { x: 810, y: 300 }, data: { gateType: "OR", label: "Cout" } };
    const sumOut: LogicNode = { id: makeId("out"), type: "logic", position: { x: 840, y: 120 }, data: { gateType: "OUTPUT", label: "SUM" } };
    const coutLed: LogicNode = { id: makeId("led"), type: "logic", position: { x: 1050, y: 300 }, data: { gateType: "LED", label: "Cout" } };
    return {
      nodes: [a, b, cin, xor1, xor2, and1, and2, or1, sumOut, coutLed],
      edges: [
        { id: makeId("w"), source: a.id, sourceHandle: "out-0", target: xor1.id, targetHandle: "in-0", type: "smoothstep" },
        { id: makeId("w"), source: b.id, sourceHandle: "out-0", target: xor1.id, targetHandle: "in-1", type: "smoothstep" },
        { id: makeId("w"), source: xor1.id, sourceHandle: "out-0", target: xor2.id, targetHandle: "in-0", type: "smoothstep" },
        { id: makeId("w"), source: cin.id, sourceHandle: "out-0", target: xor2.id, targetHandle: "in-1", type: "smoothstep" },
        { id: makeId("w"), source: a.id, sourceHandle: "out-0", target: and1.id, targetHandle: "in-0", type: "smoothstep" },
        { id: makeId("w"), source: b.id, sourceHandle: "out-0", target: and1.id, targetHandle: "in-1", type: "smoothstep" },
        { id: makeId("w"), source: xor1.id, sourceHandle: "out-0", target: and2.id, targetHandle: "in-0", type: "smoothstep" },
        { id: makeId("w"), source: cin.id, sourceHandle: "out-0", target: and2.id, targetHandle: "in-1", type: "smoothstep" },
        { id: makeId("w"), source: and1.id, sourceHandle: "out-0", target: or1.id, targetHandle: "in-0", type: "smoothstep" },
        { id: makeId("w"), source: and2.id, sourceHandle: "out-0", target: or1.id, targetHandle: "in-1", type: "smoothstep" },
        { id: makeId("w"), source: xor2.id, sourceHandle: "out-0", target: sumOut.id, targetHandle: "in-0", type: "smoothstep" },
        { id: makeId("w"), source: or1.id, sourceHandle: "out-0", target: coutLed.id, targetHandle: "in-0", type: "smoothstep" },
      ],
    };
  }
  if (presetName === "2-to-1 Multiplexer") {
    const i0: LogicNode = { id: makeId("in"), type: "logic", position: { x: 60, y: 80 }, data: { gateType: "INPUT", label: "I0", value: 0 } };
    const i1: LogicNode = { id: makeId("in"), type: "logic", position: { x: 60, y: 230 }, data: { gateType: "INPUT", label: "I1", value: 1 } };
    const s: LogicNode = { id: makeId("sw"), type: "logic", position: { x: 60, y: 380 }, data: { gateType: "SWITCH", label: "S", value: 1 } };
    const notS: LogicNode = { id: makeId("not"), type: "logic", position: { x: 300, y: 380 }, data: { gateType: "NOT", label: "NOT S" } };
    const and0: LogicNode = { id: makeId("and"), type: "logic", position: { x: 540, y: 120 }, data: { gateType: "AND", label: "I0·¬S" } };
    const and1: LogicNode = { id: makeId("and"), type: "logic", position: { x: 540, y: 280 }, data: { gateType: "AND", label: "I1·S" } };
    const orOut: LogicNode = { id: makeId("or"), type: "logic", position: { x: 790, y: 200 }, data: { gateType: "OR", label: "MUX" } };
    const out: LogicNode = { id: makeId("out"), type: "logic", position: { x: 1030, y: 200 }, data: { gateType: "OUTPUT", label: "Y" } };
    return {
      nodes: [i0, i1, s, notS, and0, and1, orOut, out],
      edges: [
        { id: makeId("w"), source: s.id, sourceHandle: "out-0", target: notS.id, targetHandle: "in-0", type: "smoothstep" },
        { id: makeId("w"), source: i0.id, sourceHandle: "out-0", target: and0.id, targetHandle: "in-0", type: "smoothstep" },
        { id: makeId("w"), source: notS.id, sourceHandle: "out-0", target: and0.id, targetHandle: "in-1", type: "smoothstep" },
        { id: makeId("w"), source: i1.id, sourceHandle: "out-0", target: and1.id, targetHandle: "in-0", type: "smoothstep" },
        { id: makeId("w"), source: s.id, sourceHandle: "out-0", target: and1.id, targetHandle: "in-1", type: "smoothstep" },
        { id: makeId("w"), source: and0.id, sourceHandle: "out-0", target: orOut.id, targetHandle: "in-0", type: "smoothstep" },
        { id: makeId("w"), source: and1.id, sourceHandle: "out-0", target: orOut.id, targetHandle: "in-1", type: "smoothstep" },
        { id: makeId("w"), source: orOut.id, sourceHandle: "out-0", target: out.id, targetHandle: "in-0", type: "smoothstep" },
      ],
    };
  }
  return null;
}

/** Packages the current combinational circuit (1–6 inputs) into a reusable Custom IC chip. */
export function extractCustomIc(name: string, nodes: LogicNode[], edges: LogicEdge[]): CustomIcDef {
  const inputNodes = nodes.filter((n) => ["INPUT", "SWITCH"].includes(n.data.gateType));
  if (inputNodes.length < 1 || inputNodes.length > 6) {
    throw new Error("Custom ICs require between 1 and 6 input components.");
  }
  const outputNode = nodes.find((n) => ["OUTPUT", "LED"].includes(n.data.gateType));
  if (!outputNode) {
    throw new Error("Add an Output or LED component before creating a Custom IC.");
  }
  const rows = truthTableForCircuit(nodes, edges);
  const inputNames = inputNodes.map((n) => n.data.label);
  const table: Bit[] = rows.map((row) => (row.output === 1 ? 1 : 0));
  return {
    id: makeId("ic"),
    name: name.trim() || "Custom IC",
    inputNames,
    outputName: outputNode.data.label || "Y",
    table,
  };
}

/** Sequential & IC showcase presets (Clock + Flip-Flop, 4-Bit Hex Display). */
export function buildSequentialPreset(name: string): CircuitSnapshot | null {
  if (name === "Clocked D Flip-Flop") {
    const d: LogicNode = { id: makeId("sw"), type: "logic", position: { x: 60, y: 120 }, data: { gateType: "SWITCH", label: "D", value: 1 } };
    const clk: LogicNode = { id: makeId("clk"), type: "logic", position: { x: 60, y: 270 }, data: { gateType: "CLOCK", label: "CLK", value: 0, freqHz: 1 } };
    const dff: LogicNode = { id: makeId("dff"), type: "logic", position: { x: 360, y: 180 }, data: { gateType: "D_FF", label: "D-FF" } };
    const qLed: LogicNode = { id: makeId("led"), type: "logic", position: { x: 660, y: 120 }, data: { gateType: "LED", label: "Q", ledColor: "teal" } };
    const qbLed: LogicNode = { id: makeId("led"), type: "logic", position: { x: 660, y: 260 }, data: { gateType: "LED", label: "Q̄", ledColor: "amber" } };
    return {
      nodes: [d, clk, dff, qLed, qbLed],
      edges: [
        { id: makeId("w"), source: d.id, sourceHandle: "out-0", target: dff.id, targetHandle: "in-0", type: "smoothstep" },
        { id: makeId("w"), source: clk.id, sourceHandle: "out-0", target: dff.id, targetHandle: "in-1", type: "smoothstep" },
        { id: makeId("w"), source: dff.id, sourceHandle: "out-0", target: qLed.id, targetHandle: "in-0", type: "smoothstep" },
        { id: makeId("w"), source: dff.id, sourceHandle: "out-1", target: qbLed.id, targetHandle: "in-0", type: "smoothstep" },
      ],
    };
  }
  if (name === "4-Bit Hex Display") {
    const b3: LogicNode = { id: makeId("sw"), type: "logic", position: { x: 60, y: 60 }, data: { gateType: "SWITCH", label: "B3 (8)", value: 1 } };
    const b2: LogicNode = { id: makeId("sw"), type: "logic", position: { x: 60, y: 190 }, data: { gateType: "SWITCH", label: "B2 (4)", value: 0 } };
    const b1: LogicNode = { id: makeId("sw"), type: "logic", position: { x: 60, y: 320 }, data: { gateType: "SWITCH", label: "B1 (2)", value: 1 } };
    const b0: LogicNode = { id: makeId("sw"), type: "logic", position: { x: 60, y: 450 }, data: { gateType: "SWITCH", label: "B0 (1)", value: 0 } };
    const hex: LogicNode = { id: makeId("hex"), type: "logic", position: { x: 420, y: 230 }, data: { gateType: "HEX_DISPLAY", label: "HEX" } };
    return {
      nodes: [b3, b2, b1, b0, hex],
      edges: [
        { id: makeId("w"), source: b3.id, sourceHandle: "out-0", target: hex.id, targetHandle: "in-0", type: "smoothstep" },
        { id: makeId("w"), source: b2.id, sourceHandle: "out-0", target: hex.id, targetHandle: "in-1", type: "smoothstep" },
        { id: makeId("w"), source: b1.id, sourceHandle: "out-0", target: hex.id, targetHandle: "in-2", type: "smoothstep" },
        { id: makeId("w"), source: b0.id, sourceHandle: "out-0", target: hex.id, targetHandle: "in-3", type: "smoothstep" },
      ],
    };
  }
  return null;
}
