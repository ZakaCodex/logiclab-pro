import "@xyflow/react/dist/style.css";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  addEdge,
  applyEdgeChanges,
  applyNodeChanges,
  Background,
  Controls,
  MiniMap,
  ReactFlow,
  type Connection,
  type EdgeChange,
  type NodeChange,
  type ReactFlowInstance,
} from "@xyflow/react";
import {
  Activity, Bot, Braces, Check, ChevronDown, CircuitBoard, Cpu, Clipboard, Copy, Download, FileDown, FileJson, FolderOpen, Gauge, Grid3X3, HelpCircle, Info, Keyboard, Languages, Lightbulb, Maximize, Menu, MoreHorizontal, MousePointer2, Move, Network, PanelLeft, Play, Plus, Power, Redo2, RotateCcw, Save, SaveAll, ScanLine, Settings2, Share2, Sparkles, Square, Table2, Trash2, Trophy, Undo2, Upload, WandSparkles, X, ZoomIn, ZoomOut,
} from "lucide-react";
import { toast } from "sonner";
import { jsPDF } from "jspdf";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { trpc } from "@/lib/trpc";
import { localizeDiagnostic, localizeRuntimeMessage } from "@/lib/logicI18n";
import { exportFilename, truthTableRenderModel } from "@/lib/exportUtils";
import { resolveAssistantResult } from "@/lib/aiErrorHandling";
import {
  LOCAL_CHALLENGES,
  challengeStatusCopy,
  evaluateChallengeOnCircuit,
  type ChallengeDifficulty,
  type ChallengeReview,
  type ChallengeScore,
  type ChallengeStats,
  type StudyChallenge,
} from "@/lib/challenges";
import LogicCircuitNode, { type LogicCircuitRenderData } from "./LogicCircuitNode";
import OrganizedSchematicView from "./OrganizedSchematicView";
import {
  advancedComponents, alignSelectedNodes, buildLocalFallbackSpec, buildPresetCircuit, buildSequentialPreset, cloneCircuit, extractCustomIc, deriveCircuitExpression, expressionToCircuit, gateInputCount, GATE_LIBRARY, gateMeta, kMapCells, makeId, parseBooleanExpression, persistDraggedNodePositions, simulateCircuit, toSymbolicExpression, trimEdgesForInputCount, truthTableCsv, truthTableForAst, truthTableForCircuit, variableInputGateTypes, verifyAiSpec,
  type Bit, type CircuitSnapshot, type CustomIcDef, type GateType, type LedColor, type LogicEdge, type LogicNode, type SequentialMemory, type Signal, type SimulationResult, type TruthRow,
} from "@/lib/logic";

type Locale = "en" | "ar";
type StudioMode = "dashboard" | "builder" | "schematic" | "expression" | "assistant" | "homework" | "challenges" | "checker";
const CREATOR_NAME = "زكريا العريقي";
const CREATOR_HANDLE = "ZakaCodeX";
const COPYRIGHT_NOTICE = "© 2026 زكريا العريقي · ZakaCodeX";
type InspectorTab = "inspect" | "truth" | "waveform" | "analysis";
type WaveformSample = { tick: number; signals: Record<string, Bit> };
type StoredProject = { id: string; name: string; updatedAt: number; snapshot: CircuitSnapshot };
type ClipboardState = { nodes: LogicNode[]; edges: LogicEdge[] } | null;

const translations = {
  en: {
    dashboard: "Dashboard", workspace: "Circuit Builder", expression: "Boolean Expression", assistant: "AI Solver", checker: "Check My Circuit", new: "New", open: "Open", save: "Save", saveAs: "Save as", run: "Run", stop: "Stop", reset: "Reset", step: "Step", undo: "Undo", redo: "Redo", delete: "Delete", copy: "Copy", paste: "Paste", fit: "Fit view", components: "Component library", inspector: "Inspector", truth: "Truth table", analysis: "Analysis", input: "Input / output", gates: "Logic gates", properties: "Properties", signal: "Signal", output: "Output", projects: "Projects", high: "HIGH", low: "LOW", createCircuit: "Create circuit", validate: "Validate", export: "Export", noSelection: "Select a component to edit its properties.", liveSimulation: "Live simulation", showGrid: "Grid", debug: "Debug", quickStart: "Quick start", recentProjects: "Recent local projects", examples: "Editable examples", question: "Describe a circuit in Arabic or English", ask: "Analyze & verify", localFirst: "Local-first simulation", verification: "Every AI proposal is independently tested before it reaches the canvas.", expressionPrompt: "Example: Y = (A OR NOT C) AND B", generate: "Generate circuit", expectedPrompt: "Expected expression, e.g. Y = AB + AC + BC", check: "Compare behavior", hints: "Progressive hints", createProject: "Create new project", import: "Import JSON", exportJson: "Export JSON", exportSvg: "Export SVG", exportPng: "Export PNG", exportCsv: "Truth table CSV", language: "Arabic", workspaceReady: "Workspace ready", invalidConnection: "Connect an output port to an available input port.", copied: "Copied", saved: "Project saved locally", outputRequired: "Add an Output or LED to run this analysis.", checksPassed: "Verification passed", mismatch: "Mismatch found", overview: "Circuit overview", componentsCount: "Components", wires: "Wires", depth: "Logic depth", tutorial: "How it works", autoSaved: "Auto-saved locally", saveName: "Project name", stats: "Statistics",
  },
  ar: {
    dashboard: "لوحة البداية", workspace: "مصمم الدوائر", expression: "المعادلة المنطقية", assistant: "مساعد الذكاء الاصطناعي", checker: "تحقق من دائرتي", new: "جديد", open: "فتح", save: "حفظ", saveAs: "حفظ باسم", run: "تشغيل", stop: "إيقاف", reset: "إعادة ضبط", step: "خطوة", undo: "تراجع", redo: "إعادة", delete: "حذف", copy: "نسخ", paste: "لصق", fit: "ملاءمة العرض", components: "مكتبة المكونات", inspector: "الفاحص", truth: "جدول الحقيقة", analysis: "تحليل", input: "إدخال / إخراج", gates: "البوابات المنطقية", properties: "الخصائص", signal: "الإشارة", output: "الخرج", projects: "المشاريع", high: "مرتفع", low: "منخفض", createCircuit: "إنشاء الدائرة", validate: "تحقق", export: "تصدير", noSelection: "اختر مكونًا لتعديل خصائصه.", liveSimulation: "محاكاة مباشرة", showGrid: "الشبكة", debug: "تصحيح", quickStart: "بدء سريع", recentProjects: "المشاريع المحلية الحديثة", examples: "أمثلة قابلة للتعديل", question: "صف دائرة بالعربية أو الإنجليزية", ask: "حلّل وتحقق", localFirst: "محاكاة محلية أولاً", verification: "يتم فحص كل اقتراح من الذكاء الاصطناعي محليًا قبل وضعه على مساحة الدائرة.", expressionPrompt: "مثال: Y = (A OR NOT C) AND B", generate: "أنشئ الدائرة", expectedPrompt: "المعادلة المتوقعة، مثل Y = AB + AC + BC", check: "قارن السلوك", hints: "تلميحات متدرجة", createProject: "إنشاء مشروع جديد", import: "استيراد JSON", exportJson: "تصدير JSON", exportSvg: "تصدير SVG", exportPng: "تصدير PNG", exportCsv: "CSV لجدول الحقيقة", language: "الإنجليزية", workspaceReady: "مساحة العمل جاهزة", invalidConnection: "صل منفذ خرج بمنفذ إدخال متاح.", copied: "تم النسخ", saved: "تم حفظ المشروع محليًا", outputRequired: "أضف مكون Output أو LED لتشغيل التحليل.", checksPassed: "تم التحقق بنجاح", mismatch: "تم العثور على اختلاف", overview: "نظرة عامة على الدائرة", componentsCount: "المكونات", wires: "الأسلاك", depth: "عمق المنطق", tutorial: "طريقة الاستخدام", autoSaved: "تم الحفظ التلقائي محليًا", saveName: "اسم المشروع", stats: "الإحصاءات",
  },
} as const;

const EXAMPLES: Array<{ name: string; expression: string; note: string; preset?: string }> = [
  { name: "Half Adder (Full)", expression: "SUM = A ⊕ B · CARRY = A ∧ B", note: "Complete two-output half adder circuit.", preset: "Half Adder (Full)" },
  { name: "Full Adder (Full)", expression: "SUM = A ⊕ B ⊕ Cin · Cout", note: "Complete full adder with carry-in and carry-out.", preset: "Full Adder (Full)" },
  { name: "2-to-1 Multiplexer", expression: "Y = (I0 AND NOT S) OR (I1 AND S)", note: "Selects I0 when S=0 and I1 when S=1.", preset: "2-to-1 Multiplexer" },
  { name: "Majority vote", expression: "Y = AB + AC + BC", note: "Output is 1 when at least two of A, B, C are 1." },
  { name: "Clocked D Flip-Flop", expression: "CLK ↑ → Q = D", note: "Real-time sequential memory with clock pulse & dual LEDs.", preset: "Clocked D Flip-Flop" },
  { name: "4-Bit Hex Display", expression: "B3..B0 → 7-Seg (0–F)", note: "Live 4-bit binary to hexadecimal 7-segment display.", preset: "4-Bit Hex Display" },
];

const INITIAL_CIRCUIT = expressionToCircuit("Y = (A AND B) OR NOT C");

function readLocalDraft(): { projectName: string; snapshot: CircuitSnapshot } | null {
  try {
    const draft = JSON.parse(localStorage.getItem("logiclab-draft") ?? "null") as { projectName?: string; snapshot?: CircuitSnapshot } | null;
    if (!draft?.snapshot || !Array.isArray(draft.snapshot.nodes) || !Array.isArray(draft.snapshot.edges)) return null;
    return { projectName: draft.projectName ?? "Recovered logic circuit", snapshot: cloneCircuit(draft.snapshot) };
  } catch {
    return null;
  }
}

function readSharedCircuit(): { projectName: string; snapshot: CircuitSnapshot } | null {
  try {
    const encoded = new URLSearchParams(window.location.hash.slice(1)).get("circuit");
    if (!encoded) return null;
    const parsed = JSON.parse(decodeURIComponent(escape(atob(encoded)))) as { projectName?: string; nodes?: LogicNode[]; edges?: LogicEdge[] };
    if (!Array.isArray(parsed.nodes) || !Array.isArray(parsed.edges)) return null;
    return { projectName: parsed.projectName ?? "Shared logic circuit", snapshot: { nodes: parsed.nodes, edges: parsed.edges } };
  } catch {
    return null;
  }
}

function download(name: string, contents: BlobPart, mime: string) {
  const url = URL.createObjectURL(new Blob([contents], { type: mime }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  URL.revokeObjectURL(url);
}

function localizedGateName(type: GateType, locale: Locale) {
  const arabic: Partial<Record<GateType, string>> = { INPUT: "مدخل", SWITCH: "مفتاح", CLOCK: "مولّد ساعة", OUTPUT: "خرج", LED: "مؤشر LED", HEX_DISPLAY: "شاشة 7-Seg", AND: "و (AND)", OR: "أو (OR)", NOT: "نفي (NOT)", NAND: "NAND", NOR: "NOR", XOR: "XOR", XNOR: "XNOR", D_FF: "قلّاب D", T_FF: "قلّاب T", JK_FF: "قلّاب JK", MUX2: "مبدّل 2:1", HALF_ADDER: "جامع نصفي", CUSTOM_IC: "شريحة مخصصة" };
  return locale === "ar" ? arabic[type] ?? type : gateMeta(type).title;
}

function localizedGateDescription(type: GateType, locale: Locale) {
  if (locale !== "ar") return gateMeta(type).description;
  const descriptions: Record<GateType, string> = {
    INPUT: "مصدر ثنائي مسمّى", SWITCH: "مصدر ثنائي قابل للتبديل", CLOCK: "مولّد نبضات ترددية (Hz)", OUTPUT: "خرج الدائرة المسمّى", LED: "مؤشر ضوئي قابل للتلوين", HEX_DISPLAY: "عرض سداسي عشري (0–F)", AND: "1 عندما تكون كل المداخل 1", OR: "1 عندما يكون أحد المداخل 1", NOT: "يعكس قيمة المدخل", NAND: "عكس بوابة AND", NOR: "عكس بوابة OR", XOR: "1 عند عدد فردي من 1", XNOR: "1 عندما تتطابق المداخل", D_FF: "ذاكرة بت بحافة الساعة", T_FF: "قلّاب تبديل بحافة الساعة", JK_FF: "قلّاب JK متعدد الأوضاع", MUX2: "اختيار I0 أو I1 عبر S", HALF_ADDER: "جمع بتّين → SUM و CARRY", CUSTOM_IC: "دائرة فرعية محفوظة",
  };
  return descriptions[type];
}

function signalText(value: Signal, locale: Locale) {
  if (value === null) return "—";
  if (locale === "ar") return value ? "1 · مرتفع" : "0 · منخفض";
  return value ? "1 · HIGH" : "0 · LOW";
}

function localizedLogicError(error: unknown, locale: Locale) {
  return localizeRuntimeMessage(error, locale);
}

function localizedDiagnosticMessage(diagnostic: { code: string; message: string }, locale: Locale) {
  return localizeDiagnostic(diagnostic, locale);
}

function flowNode(node: LogicNode, state: ReturnType<typeof simulateCircuit>, debug: boolean, locale: Locale, onToggle: (id: string) => void) {
  const nodeState = state.nodeStates[node.id];
  return {
    ...node,
    type: "logic",
    data: {
      ...node.data,
      inputs: nodeState?.inputs ?? [],
      output: nodeState?.outputs[0] ?? null,
      debug,
      locale,
      descriptionText: localizedGateDescription(node.data.gateType, locale),
      onToggle,
    } satisfies LogicCircuitRenderData,
  };
}

function circuitSvg(nodes: LogicNode[], edges: LogicEdge[]) {
  const width = Math.max(1100, ...nodes.map((node) => node.position.x + 220));
  const height = Math.max(650, ...nodes.map((node) => node.position.y + 140));
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const wireMarkup = edges.map((edge) => {
    const source = byId.get(edge.source); const target = byId.get(edge.target);
    if (!source || !target) return "";
    const sx = source.position.x + 184; const sy = source.position.y + 53; const tx = target.position.x; const ty = target.position.y + 53;
    return `<path d="M ${sx} ${sy} C ${sx + 60} ${sy}, ${tx - 60} ${ty}, ${tx} ${ty}" fill="none" stroke="#50e3c2" stroke-width="3"/>`;
  }).join("");
  const nodeMarkup = nodes.map((node) => `<g transform="translate(${node.position.x},${node.position.y})"><rect width="184" height="106" rx="14" fill="#111b29" stroke="#2c465d"/><text x="16" y="30" fill="#7dd3fc" font-family="Arial" font-size="11">${node.data.gateType}</text><text x="16" y="66" fill="#f4fbff" font-family="Arial" font-size="20" font-weight="700">${node.data.label}</text><text x="16" y="88" fill="#7b93a8" font-family="Arial" font-size="11">${gateMeta(node.data.gateType).description}</text></g>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" fill="#071018"/>${wireMarkup}${nodeMarkup}</svg>`;
}

function createCircuitCanvas(nodes: LogicNode[], edges: LogicEdge[], projectName = "LogicLab Pro", symbolicExpr = "", simulation?: SimulationResult) {
  const width = 1280; const height = 780; const header = 104;
  const canvas = document.createElement("canvas"); canvas.width = width; canvas.height = height;
  const context = canvas.getContext("2d"); if (!context) return null;
  context.fillStyle = "#071018"; context.fillRect(0, 0, width, height); context.strokeStyle = "#112335";
  for (let x = 0; x < width; x += 30) { context.beginPath(); context.moveTo(x, header); context.lineTo(x, height); context.stroke(); }
  for (let y = header; y < height; y += 30) { context.beginPath(); context.moveTo(0, y); context.lineTo(width, y); context.stroke(); }
  context.fillStyle = "#0b1a27"; context.fillRect(0, 0, width, header);
  context.strokeStyle = "#1f3e52"; context.lineWidth = 1; context.strokeRect(0.5, 0.5, width - 1, header - 1);
  context.fillStyle = "#eff9ff"; context.font = "bold 20px Arial"; context.fillText(projectName, 28, 34);
  context.fillStyle = "#f2bb69"; context.font = "bold 12px Arial"; context.textAlign = "right"; context.fillText(`${CREATOR_HANDLE} · ${CREATOR_NAME}`, width - 28, 34);
  context.textAlign = "left"; context.fillStyle = "#75d9f7"; context.font = "bold 15px monospace"; context.fillText(symbolicExpr || "LogicLab Pro — Combinational Workbench", 28, 66);
  context.fillStyle = "#6d8b9e"; context.font = "11px monospace"; context.fillText("∧ AND   ∨ OR   ¬ NOT   ⊕ XOR   ↑ NAND   ↓ NOR   ↔ XNOR", 28, 90);
  const byId = new Map(nodes.map((node) => [node.id, node]));
  edges.forEach((edge) => {
    const source = byId.get(edge.source); const target = byId.get(edge.target); if (!source || !target) return;
    const isHigh = simulation?.edgeSignals[edge.id] === 1;
    context.strokeStyle = isHigh ? "#48d8b0" : "#3a5a70"; context.lineWidth = isHigh ? 3.5 : 2;
    context.beginPath(); context.moveTo(source.position.x + 184, source.position.y + 53 + header); context.bezierCurveTo(source.position.x + 250, source.position.y + 53 + header, target.position.x - 50, target.position.y + 53 + header, target.position.x, target.position.y + 53 + header); context.stroke();
  });
  nodes.forEach((node) => {
    const outVal = simulation?.nodeStates[node.id]?.outputs[0] ?? simulation?.nodeStates[node.id]?.inputs[0] ?? null;
    const isHigh = outVal === 1;
    context.fillStyle = isHigh ? "#132c35" : "#111b29"; context.strokeStyle = isHigh ? "#48d8b0" : "#2c465d"; context.lineWidth = isHigh ? 2.5 : 2;
    context.beginPath(); context.roundRect(node.position.x, node.position.y + header, 184, 106, 14); context.fill(); context.stroke();
    context.fillStyle = "#7dd3fc"; context.font = "11px Arial"; context.fillText(node.data.gateType, node.position.x + 16, node.position.y + 30 + header);
    context.fillStyle = isHigh ? "#48d8b0" : "#8da6b5"; context.font = "bold 12px monospace"; context.fillText(outVal === null ? "—" : String(outVal), node.position.x + 156, node.position.y + 30 + header);
    context.fillStyle = "#f4fbff"; context.font = "bold 20px Arial"; context.fillText(node.data.label, node.position.x + 16, node.position.y + 66 + header);
  });
  context.fillStyle = "#688395"; context.font = "11px monospace"; context.fillText(COPYRIGHT_NOTICE, 28, height - 16);
  return canvas;
}

function renderPng(nodes: LogicNode[], edges: LogicEdge[], projectName = "LogicLab Pro", symbolicExpr = "", simulation?: SimulationResult) {
  const canvas = createCircuitCanvas(nodes, edges, projectName, symbolicExpr, simulation);
  canvas?.toBlob((blob) => { if (blob) download(exportFilename(projectName, "circuit", "png"), blob, "image/png"); }, "image/png");
}

function createTruthTableCanvas(rows: TruthRow[], outputName: string, locale: Locale) {
  const { headings, values } = truthTableRenderModel(rows, outputName);
  const cellWidth = 82; const cellHeight = 27; const pad = 30; const width = Math.max(420, headings.length * cellWidth + pad * 2); const height = Math.max(150, (rows.length + 2) * cellHeight + pad * 2);
  const canvas = document.createElement("canvas"); canvas.width = width; canvas.height = height;
  const context = canvas.getContext("2d"); if (!context) return null;
  context.fillStyle = "#071018"; context.fillRect(0, 0, width, height);
  context.fillStyle = "#e6f7fb"; context.font = "bold 17px Arial"; context.fillText(locale === "ar" ? "جدول الحقيقة — LogicLab AI" : "Truth table — LogicLab AI", pad, pad - 8);
  headings.forEach((heading, index) => { context.fillStyle = index === headings.length - 1 ? "#184a44" : "#163346"; context.fillRect(pad + index * cellWidth, pad + cellHeight, cellWidth - 1, cellHeight - 1); context.fillStyle = "#dff7fc"; context.font = "bold 12px Arial"; context.textAlign = "center"; context.fillText(heading, pad + index * cellWidth + cellWidth / 2, pad + cellHeight + 18); });
  values.forEach((row, rowIndex) => {
    row.forEach((value, columnIndex) => { const y = pad + (rowIndex + 2) * cellHeight; context.fillStyle = columnIndex === row.length - 1 && value === 1 ? "#164e43" : "#102331"; context.fillRect(pad + columnIndex * cellWidth, y, cellWidth - 1, cellHeight - 1); context.fillStyle = value === 1 ? "#59efc0" : "#a8c2ce"; context.font = "12px Arial"; context.textAlign = "center"; context.fillText(String(value), pad + columnIndex * cellWidth + cellWidth / 2, y + 18); });
  });
  return canvas;
}

export default function LogicLabStudio() {
  const [locale, setLocale] = useState<Locale>(() => new URLSearchParams(window.location.search).get("lang") === "ar" || localStorage.getItem("logiclab-locale") === "ar" ? "ar" : "en");
  const [mode, setMode] = useState<StudioMode>("builder");
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>("inspect");
  const savedDraft = useMemo(() => readSharedCircuit() ?? readLocalDraft(), []);
  const [nodes, setNodes] = useState<LogicNode[]>(() => cloneCircuit(savedDraft?.snapshot ?? INITIAL_CIRCUIT).nodes);
  const [edges, setEdges] = useState<LogicEdge[]>(() => cloneCircuit(savedDraft?.snapshot ?? INITIAL_CIRCUIT).edges);
  const [projectName, setProjectName] = useState(savedDraft?.projectName ?? (locale === "ar" ? "دائرة منطقية بلا عنوان" : "Untitled logic circuit"));
  const [history, setHistory] = useState<CircuitSnapshot[]>(() => [cloneCircuit(savedDraft?.snapshot ?? INITIAL_CIRCUIT)]);
  const [historyIndex, setHistoryIndex] = useState(0);
  const [clipboard, setClipboard] = useState<ClipboardState>(null);
  const [showGrid, setShowGrid] = useState(true);
  const [debug, setDebug] = useState(false);
  const [isRunning, setIsRunning] = useState(true);
  const [stepCount, setStepCount] = useState(0);
  const [seqMemory, setSeqMemory] = useState<SequentialMemory>({});
  const [waveform, setWaveform] = useState<WaveformSample[]>([]);
  const [customIcs, setCustomIcs] = useState<CustomIcDef[]>(() => {
    try { return JSON.parse(localStorage.getItem("logiclab-custom-ics") || "[]") as CustomIcDef[]; } catch { return []; }
  });
  const [pausedSimulation, setPausedSimulation] = useState<SimulationResult>(() => simulateCircuit(nodes, edges));
  const [expression, setExpression] = useState("Y = (A OR NOT C) AND B");
  const [expressionError, setExpressionError] = useState("");
  const [simplification, setSimplification] = useState<string[]>([]);
  const [expectedExpression, setExpectedExpression] = useState("Y = AB + AC + BC");
  const [verification, setVerification] = useState<{ equal: boolean; mismatch?: TruthRow; message: string } | null>(null);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiResult, setAiResult] = useState<{ inputs: string[]; output: string; expression: string; condition: string; summary: string; explanation: string[] } | null>(null);
  const [challengeDifficulty, setChallengeDifficulty] = useState<ChallengeDifficulty>("core");
  const [activeChallenge, setActiveChallenge] = useState<StudyChallenge | null>(null);
  const [challengeResult, setChallengeResult] = useState<ChallengeScore | null>(null);
  const [challengeReview, setChallengeReview] = useState<ChallengeReview | null>(null);
  const [challengeStats, setChallengeStats] = useState<ChallengeStats>(() => {
    try { return JSON.parse(localStorage.getItem("logiclab-challenge-stats") || "null") ?? { attempts: 0, solved: 0, best: 0 }; } catch { return { attempts: 0, solved: 0, best: 0 }; }
  });
  const [projects, setProjects] = useState<StoredProject[]>(() => { try { return JSON.parse(localStorage.getItem("logiclab-projects") ?? "[]") as StoredProject[]; } catch { return []; } });
  const [showProjectPanel, setShowProjectPanel] = useState(false);
  const [mobilePanel, setMobilePanel] = useState<"components" | "inspector" | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showTutorial, setShowTutorial] = useState(() => new URLSearchParams(window.location.search).get("tutorial") !== "0" && localStorage.getItem("logiclab-tutorial-seen") !== "1");
  const [flowApi, setFlowApi] = useState<ReactFlowInstance<LogicNode, LogicEdge> | null>(null);
  const importRef = useRef<HTMLInputElement>(null);
  const t = translations[locale];
  const isRtl = locale === "ar";
  const ui = locale === "ar" ? {
    zoomIn: "تكبير", zoomOut: "تصغير", share: "مشاركة", settings: "الإعدادات", on: "مفعّل", off: "متوقف", coreLogic: "المنطق الأساسي", expandable: "قابل للتوسعة", shortcuts: "الاختصارات", shortcutTip: "تراجع: Ctrl/⌘ Z · إعادة: Ctrl/⌘ Shift Z · نسخ: Ctrl/⌘ C · لصق: Ctrl/⌘ V · حذف: Delete · تشغيل: R", livePaused: "المحاكاة متوقفة", validGraph: "دائرة صحيحة", issues: "مشكلة", dragHint: "اسحب المكونات إلى الشبكة · صِل", outputPort: "خرجًا", inputPort: "بمدخل", toggleHint: "انقر مرتين على المصادر لتبديل القيمة", core: "الأساسي", inputPorts: "منافذ الإدخال", outputPorts: "منافذ الإخراج", label: "التسمية", shiftTip: "نصيحة: استخدم Shift لتحديد عدة مكونات.", combinations: "حالات إدخال", applyRow: "انقر على صف لتطبيق قيم الإدخال.", inputs: "المدخلات", outputs: "المخرجات", derivedExpression: "المعادلة المستنتجة", designChecks: "فحوصات التصميم", noErrors: "لم يتم اكتشاف أخطاء في الدائرة.", mobileWorkspace: "مساحة عمل الهاتف", booleanWorkspace: "مساحة المعادلات المنطقية", expressionHeading: "من المعادلة إلى دائرة حية.", expressionDescription: "حلّل معاملات إنجليزية أو رمزية، وتحقق من شجرة التعبير، وأنشئ البوابات وافحص جميع حالات جدول الحقيقة.", copyTruth: "نسخ جدول الحقيقة", supportedOperators: "المعاملات المدعومة", basicSimplification: "تبسيط أساسي", simplificationEmpty: "أنشئ دائرة لعرض خطوات الجبر المنطقي المناسبة.", expressionError: "خطأ في المعادلة", assistantLabel: "مساعد المنطق بالذكاء الاصطناعي", homeworkLabel: "حلّ الواجب", homeworkHeading: "افهم الشرط قبل بناء الدائرة.", assistantHeading: "صِف السلوك. ثم تحقّق من الدائرة.", homeworkDescription: "الصق مسألة واجب في المنطق الرقمي بالعربية أو الإنجليزية. يحولها LogicLab إلى شرط منظم ويتحقق من المعادلة المنطقية ويعرض دائرة يمكنك فحصها وإعادة بنائها.", assistantDescription: "يعيد المساعد مواصفة منطقية منظمة. يحللها LogicLab محليًا وينشئ الرسم البياني ويقارن جداول الحقيقة قبل تحديث مساحة الدائرة.", guidedMode: "وضع الحل الموجّه", guidedDescription: "استخدم المعادلة الناتجة كنقطة تحقق، ثم افحص جدول الحقيقة أو أعد بناء الدائرة بنفسك.", homeworkPrompt: "نص مسألة الواجب", understandVerify: "افهم وتحقق", inputsLabel: "المدخلات", outputLabel: "الخرج", booleanExpression: "المعادلة المنطقية", viewCircuit: "عرض الدائرة الناتجة", startRequirement: "ابدأ من الشرط المطلوب", solverDescription: "يحدد المحلل المدخلات وشرط الخرج والمعادلة ودائرة موثقة. تبقى أنت المتحكم فيما يصل إلى مساحة الدائرة.", verificationGuard: "حاجز التحقق مفعّل", structuredSpec: "مواصفة JSON منظمة", parserAst: "محلل بولياني وشجرة AST", circuitCheck: "فحص الدائرة وجدول الحقيقة", behavioralVerification: "تحقق سلوكي", checkerHeading: "تحقق من السلوك لا من الشكل.", checkerDescription: "يقارن LogicLab كل حالات الإدخال في دائرتك مع الدالة المنطقية المتوقعة ويحدد أول اختلاف.", expectedExpression: "المعادلة المنطقية المتوقعة", hintOne: "تحقق من كل صف يجب أن تكون فيه Y = 1.", hintTwo: "تأكد أن لكل مدخل مصدرًا واحدًا وأن كل خرج متصل.", hintThree: "ابنِ حدود الحالات باستخدام AND ثم اجمعها باستخدام OR.", correctCircuit: "الدائرة صحيحة منطقيًا", reviseCircuit: "الدائرة تحتاج إلى مراجعة", readyCompare: "جاهز للمقارنة", readyCompareDescription: "أدخل المعادلة المطلوبة ثم قارنها بالدائرة المفتوحة حاليًا على مساحة الرسم.", duplicate: "تكرار المشروع الحالي", noProjects: "لا توجد مشاريع محفوظة بعد.", autosaveBrowser: "يُحفظ عملك تلقائيًا في هذا المتصفح.", statusActive: "المحاكاة نشطة", statusPaused: "المحاكاة متوقفة", components: "مكونات", wires: "أسلاك", autosave: "الحفظ التلقائي مفعّل", dashboardHeading: "تعلّم المنطق الرقمي", dashboardAccent: "عبر بنائه بنفسك.", dashboardDescription: "صمّم دوائر على مستوى البوابات، وراقب الإشارات الحية، واستخدم مساعدًا يتبع التحقق المنطقي في مساحة هندسية واحدة.", localSimulation: "محاكاة محلية حقيقية", bilingual: "العربية والإنجليزية", truthVerification: "تحقق بجدول الحقيقة", verifiedPattern: "ابدأ بنمط موثّق", openWorkspace: "فتح مساحة العمل", openExample: "فتح المثال", learningFoundation: "أساس التعلّم", confidenceHeading: "ابنِ الثقة، إشارة بعد إشارة.", confidenceDescription: "تتبّع التحديات والتقدم أثناء استكشاف البوابات والمعادلات المنطقية والدوائر التطبيقية.", beginCore: "٠٪ · ابدأ بالبوابات الأساسية", verificationAssistant: "مساعد يتحقق أولًا", verificationHeading: "لا تتجاوز اقتراحات الذكاء الاصطناعي محرك المنطق.", renameProject: "إعادة تسمية المشروع", projectRenamed: "تمت إعادة تسمية المشروع محليًا", projectDuplicated: "تم تكرار المشروع محليًا", projectRemoved: "تمت إزالة المشروع المحفوظ", shareCopied: "تم نسخ رابط مشاركة الدائرة", shareError: "تعذر نسخ رابط الدائرة.", openedProject: "تم فتح المشروع", imported: "تم استيراد الدائرة", invalidImport: "ملف الدائرة غير صالح.", generatedVerified: "تم إنشاء الدائرة والتحقق منها محليًا", aiVerified: "تم التحقق من مواصفة الذكاء الاصطناعي محليًا.", aiValidationFailed: "فشل التحقق من نتيجة الذكاء الاصطناعي.", aiError: "تعذر على المساعد تحليل هذا الطلب.", describeFirst: "صِف السلوك المنطقي المطلوب أولًا.", rowApplied: "تم تطبيق قيم الإدخال على الدائرة.", added: "تمت إضافة", selectFirst: "حدّد مكونًا واحدًا أو أكثر أولًا.", simulationTitle: "عناصر تحكم الدائرة", changeLanguage: "تبديل اللغة", collapsePanel: "طي اللوحة", viewShortcuts: "عرض اختصارات لوحة المفاتيح",
  } : {
    zoomIn: "Zoom in", zoomOut: "Zoom out", share: "Share", settings: "Settings", on: "On", off: "Off", coreLogic: "Core logic", expandable: "Expandable", shortcuts: "Shortcuts", shortcutTip: "Undo: Ctrl/⌘ Z · Redo: Ctrl/⌘ Shift Z · Copy: Ctrl/⌘ C · Paste: Ctrl/⌘ V · Delete: Delete · Run: R", livePaused: "Simulation paused", validGraph: "Valid graph", issues: "issue(s)", dragHint: "Drag components onto the grid · Connect", outputPort: "output", inputPort: "to input", toggleHint: "Double-click sources to toggle", core: "Core", inputPorts: "Input ports", outputPorts: "Output ports", label: "Label", shiftTip: "Tip: use Shift to select multiple components.", combinations: "combinations", applyRow: "Click a row to apply input values.", inputs: "Inputs", outputs: "Outputs", derivedExpression: "Derived expression", designChecks: "Design checks", noErrors: "No graph errors detected.", mobileWorkspace: "Mobile workspace", booleanWorkspace: "Boolean workspace", expressionHeading: "From expression to a live circuit.", expressionDescription: "Parse English or symbolic operators, validate the AST, generate gates, and inspect every truth-table combination.", copyTruth: "Copy truth table", supportedOperators: "Supported operators", basicSimplification: "Basic simplification", simplificationEmpty: "Generate a circuit to see applicable algebraic steps.", expressionError: "Expression error", assistantLabel: "AI Logic Assistant", homeworkLabel: "Homework Solver", homeworkHeading: "Understand the condition before building.", assistantHeading: "Describe the behavior. Verify the circuit.", homeworkDescription: "Paste a digital-logic homework prompt in Arabic or English. LogicLab turns it into a structured condition, validates the Boolean expression, and shows a verified circuit you can inspect and rebuild.", assistantDescription: "The assistant returns a structured logic specification. LogicLab independently parses it, generates the graph, and compares truth tables before it can update your canvas.", guidedMode: "Guided solution mode", guidedDescription: "Use the generated expression as a checkpoint, then inspect the truth table or rebuild the circuit yourself.", homeworkPrompt: "Homework prompt", understandVerify: "Understand & verify", inputsLabel: "Inputs", outputLabel: "Output", booleanExpression: "Boolean expression", viewCircuit: "View generated circuit", startRequirement: "Start with the requirement", solverDescription: "The solver identifies inputs, output conditions, an expression, and a verified gate-level circuit. You remain in control of what reaches the canvas.", verificationGuard: "Verification guard active", structuredSpec: "Structured JSON specification", parserAst: "Boolean parser & AST", circuitCheck: "Circuit + truth-table check", behavioralVerification: "Behavioral verification", checkerHeading: "Check behavior, not appearance.", checkerDescription: "LogicLab compares every input combination of your circuit with the expected Boolean function and identifies the first mismatch.", expectedExpression: "Expected Boolean expression", hintOne: "Verify every row where Y should be 1.", hintTwo: "Confirm each input has one driver and each output is connected.", hintThree: "Build minterms with AND, then combine them with OR.", correctCircuit: "Circuit is logically correct", reviseCircuit: "Circuit needs revision", readyCompare: "Ready to compare", readyCompareDescription: "Enter the desired expression, then compare it against the circuit currently open on the canvas.", duplicate: "Duplicate active project", noProjects: "No saved projects yet.", autosaveBrowser: "Your workspace auto-saves in this browser.", statusActive: "Simulation active", statusPaused: "Simulation paused", components: "components", wires: "wires", autosave: "Autosave enabled", dashboardHeading: "Learn digital logic", dashboardAccent: "by building it.", dashboardDescription: "Design gate-level circuits, inspect live signals, and use a verification-first assistant for Boolean logic in one focused engineering workspace.", localSimulation: "Real local simulation", bilingual: "Arabic + English", truthVerification: "Truth-table verification", verifiedPattern: "Start with a verified pattern", openWorkspace: "Open workspace", openExample: "Open example", learningFoundation: "Learning foundation", confidenceHeading: "Build confidence, one signal at a time.", confidenceDescription: "Track challenges and progress as you explore gates, Boolean expressions, and applied circuits.", beginCore: "0% · Begin with core gates", verificationAssistant: "Verification-first assistant", verificationHeading: "AI suggestions never bypass the logic engine.", renameProject: "Rename project", projectRenamed: "Project renamed locally", projectDuplicated: "Project duplicated locally", projectRemoved: "Saved project removed", shareCopied: "Shareable circuit link copied", shareError: "Unable to copy the circuit link.", openedProject: "Opened", imported: "Circuit imported", invalidImport: "Invalid circuit JSON.", generatedVerified: "Circuit generated and locally verified", aiVerified: "AI specification was independently verified.", aiValidationFailed: "AI validation failed.", aiError: "The assistant could not analyze this prompt.", describeFirst: "Describe the required logic behavior first.", rowApplied: "Input values were applied to the circuit.", added: "added", selectFirst: "Select one or more components first.", simulationTitle: "Circuit controls", changeLanguage: "Change language", collapsePanel: "Collapse panel", viewShortcuts: "View keyboard shortcuts",
  };

  const calculatedSimulation = useMemo(() => simulateCircuit(nodes, edges, seqMemory), [nodes, edges, seqMemory, stepCount]);
  const simulation = isRunning ? calculatedSimulation : pausedSimulation;
  const renderNodes = useMemo(() => nodes.map((node) => flowNode(node, simulation, debug, locale, (id) => toggleInput(id))), [nodes, simulation, debug, locale]);
  const selectedNodes = nodes.filter((node) => node.selected);
  const selectedEdges = edges.filter((edge) => edge.selected);
  const selected = selectedNodes[0];
  const truthRows = useMemo(() => { try { return truthTableForCircuit(nodes, edges); } catch { return []; } }, [nodes, edges]);

  const commit = useCallback((nextNodes: LogicNode[], nextEdges: LogicEdge[]) => {
    const snapshot = cloneCircuit({ nodes: nextNodes, edges: nextEdges });
    setNodes(snapshot.nodes); setEdges(snapshot.edges);
    setHistory((previous) => [...previous.slice(0, historyIndex + 1), snapshot]);
    setHistoryIndex((index) => index + 1);
  }, [historyIndex]);

  const toggleInput = useCallback((id: string) => {
    const nextNodes = nodes.map((node) => node.id === id ? { ...node, data: { ...node.data, value: (node.data.value === 1 ? 0 : 1) as Bit } } : node);
    commit(nextNodes, edges);
  }, [nodes, edges, commit]);

  useEffect(() => {
    localStorage.setItem("logiclab-locale", locale);
    document.documentElement.lang = locale; document.documentElement.dir = isRtl ? "rtl" : "ltr";
  }, [locale, isRtl]);

  useEffect(() => {
    if (isRunning) setPausedSimulation(calculatedSimulation);
  }, [isRunning, calculatedSimulation]);

  useEffect(() => {
    const prevStr = JSON.stringify(seqMemory);
    const nextStr = JSON.stringify(calculatedSimulation.nextMemory);
    if (prevStr !== nextStr) {
      setSeqMemory(calculatedSimulation.nextMemory);
    }
    const signals: Record<string, Bit> = {};
    nodes.forEach((n) => {
      if (["INPUT", "SWITCH", "CLOCK", "OUTPUT", "LED"].includes(n.data.gateType)) {
        const val = calculatedSimulation.nodeStates[n.id]?.outputs[0] ?? calculatedSimulation.nodeStates[n.id]?.inputs[0];
        if (val === 0 || val === 1) signals[n.data.label] = val;
      }
    });
    if (Object.keys(signals).length) {
      setWaveform((prev) => {
        const nextTick = (prev.at(-1)?.tick ?? 0) + 1;
        return [...prev.slice(-23), { tick: nextTick, signals }];
      });
    }
  }, [calculatedSimulation, nodes]);

  useEffect(() => {
    if (!isRunning) return;
    const clocks = nodes.filter((n) => n.data.gateType === "CLOCK");
    if (!clocks.length) return;
    const minFreq = Math.max(0.5, Math.min(5, clocks[0]?.data.freqHz ?? 1));
    const intervalMs = Math.round(500 / minFreq);
    const timer = window.setInterval(() => {
      setNodes((current) =>
        current.map((n) =>
          n.data.gateType === "CLOCK"
            ? { ...n, data: { ...n.data, value: (n.data.value === 1 ? 0 : 1) as Bit } }
            : n,
        ),
      );
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [isRunning, nodes.filter((n) => n.data.gateType === "CLOCK").map((n) => `${n.id}:${n.data.freqHz ?? 1}`).join("|")]);

  useEffect(() => {
    const draft = JSON.stringify({ projectName, snapshot: { nodes, edges }, updatedAt: Date.now() });
    localStorage.setItem("logiclab-draft", draft);
  }, [projectName, nodes, edges]);

  useEffect(() => {
    localStorage.setItem("logiclab-challenge-stats", JSON.stringify(challengeStats));
  }, [challengeStats]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (["INPUT", "TEXTAREA"].includes(target.tagName)) return;
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z") { event.preventDefault(); event.shiftKey ? redo() : undo(); }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "c") { event.preventDefault(); copySelection(); }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "v") { event.preventDefault(); pasteSelection(); }
      if (event.key === "Delete" || event.key === "Backspace") { event.preventDefault(); deleteSelection(); }
      if (event.key.toLowerCase() === "r") { event.preventDefault(); setIsRunning(true); setStepCount((count) => count + 1); }
      if (event.key === "Escape") { setMode("builder"); }
    };
    window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey);
  });

  function addGate(type: GateType, position?: { x: number; y: number }) {
    const count = nodes.filter((node) => node.data.gateType === type).length + 1;
    const meta = gateMeta(type);
    const node: LogicNode = { id: makeId(type.toLowerCase()), type: "logic", position: position ?? { x: 360 + (count % 3) * 68, y: 170 + (count % 5) * 74 }, data: { gateType: type, label: ["INPUT", "SWITCH"].includes(type) ? String.fromCharCode(64 + Math.min(count, 26)) : type === "CLOCK" ? `CLK ${count}` : type === "HEX_DISPLAY" ? `HEX ${count}` : ["OUTPUT", "LED"].includes(type) ? (type === "LED" ? `LED ${count}` : "Y") : `${meta.title} ${count}`, value: ["INPUT", "SWITCH", "CLOCK"].includes(type) ? 0 : undefined, freqHz: type === "CLOCK" ? 1 : undefined, ledColor: type === "LED" ? "amber" : undefined, description: meta.description } };
    commit([...nodes, node], edges); setMode("builder"); toast.success(`${localizedGateName(type, locale)} ${ui.added}`);
  }

  function saveCurrentAsCustomIc() {
    const name = window.prompt(locale === "ar" ? "اسم الشريحة المخصصة (Subcircuit IC):" : "Custom IC name:", projectName);
    if (!name?.trim()) return;
    try {
      const def = extractCustomIc(name, nodes, edges);
      const next = [def, ...customIcs.filter((ic) => ic.name !== def.name)].slice(0, 12);
      setCustomIcs(next);
      localStorage.setItem("logiclab-custom-ics", JSON.stringify(next));
      toast.success(locale === "ar" ? `تم حفظ الشريحة المخصصة "${def.name}" في المكتبة!` : `Saved Custom IC "${def.name}" to library!`);
    } catch (error) {
      toast.error(localizedLogicError(error, locale));
    }
  }

  function addCustomIcNode(ic: CustomIcDef) {
    const node: LogicNode = {
      id: makeId("ic"),
      type: "logic",
      position: { x: 380, y: 200 },
      data: {
        gateType: "CUSTOM_IC",
        label: ic.name,
        description: `${ic.inputNames.join(",")} → ${ic.outputName}`,
        customIc: ic,
      },
    };
    commit([...nodes, node], edges);
    setMode("builder");
    toast.success(`${ic.name} ${ui.added}`);
  }

  function onNodesChange(changes: NodeChange[]) { setNodes((current) => applyNodeChanges(changes, current) as LogicNode[]); }
  function onEdgesChange(changes: EdgeChange[]) {
    if (changes.some((change) => change.type === "remove")) {
      const nextEdges = applyEdgeChanges(changes, edges) as LogicEdge[]; commit(nodes, nextEdges); return;
    }
    setEdges((current) => applyEdgeChanges(changes, current) as LogicEdge[]);
  }
  function onNodeDragStop(_: unknown, node: LogicNode, draggedNodes?: LogicNode[]) { commit(persistDraggedNodePositions(nodes, draggedNodes?.length ? draggedNodes : [node]), edges); }
  function validConnection(connection: Connection | LogicEdge) {
    const sourceHandle = connection.sourceHandle;
    const targetHandle = connection.targetHandle;
    if (!connection.source || !connection.target || connection.source === connection.target || !sourceHandle?.startsWith("out-") || !targetHandle?.startsWith("in-")) return false;
    return !edges.some((edge) => edge.target === connection.target && edge.targetHandle === targetHandle);
  }
  function onConnect(connection: Connection) {
    if (!validConnection(connection)) { toast.error(t.invalidConnection); return; }
    const edge = { ...connection, id: makeId("wire"), type: "smoothstep", animated: isRunning, style: { stroke: "#4fd1c5", strokeWidth: 2.5 } } as LogicEdge;
    commit(nodes, addEdge(edge, edges) as LogicEdge[]);
  }
  function onDrop(event: React.DragEvent) {
    event.preventDefault(); const type = event.dataTransfer.getData("application/logiclab-gate") as GateType;
    if (!type || !flowApi) return; addGate(type, flowApi.screenToFlowPosition({ x: event.clientX, y: event.clientY }));
  }

  function undo() { if (historyIndex <= 0) return; const snapshot = history[historyIndex - 1]!; setNodes(cloneCircuit(snapshot).nodes); setEdges(cloneCircuit(snapshot).edges); setHistoryIndex((index) => index - 1); }
  function redo() { if (historyIndex >= history.length - 1) return; const snapshot = history[historyIndex + 1]!; setNodes(cloneCircuit(snapshot).nodes); setEdges(cloneCircuit(snapshot).edges); setHistoryIndex((index) => index + 1); }
  function deleteSelection() { if (!selectedNodes.length && !selectedEdges.length) return; const removedIds = new Set(selectedNodes.map((node) => node.id)); commit(nodes.filter((node) => !removedIds.has(node.id)), edges.filter((edge) => !removedIds.has(edge.source) && !removedIds.has(edge.target) && !edge.selected)); }
  function copySelection() { if (!selectedNodes.length) { toast.info(ui.selectFirst); return; } const ids = new Set(selectedNodes.map((node) => node.id)); setClipboard({ nodes: selectedNodes.map((node) => ({ ...node, data: { ...node.data }, selected: false })), edges: edges.filter((edge) => ids.has(edge.source) && ids.has(edge.target)).map((edge) => ({ ...edge, selected: false })) }); toast.success(t.copied); }
  function pasteSelection() { if (!clipboard) return; const map = new Map<string, string>(); const pastedNodes = clipboard.nodes.map((node) => { const id = makeId("node"); map.set(node.id, id); return { ...node, id, position: { x: node.position.x + 44, y: node.position.y + 44 }, selected: true, data: { ...node.data } }; }); const pastedEdges = clipboard.edges.map((edge) => ({ ...edge, id: makeId("wire"), source: map.get(edge.source)!, target: map.get(edge.target)!, selected: false })); commit([...nodes.map((node) => ({ ...node, selected: false })), ...pastedNodes], [...edges, ...pastedEdges]); }
  function reset() { commit(nodes.map((node) => ["INPUT", "SWITCH"].includes(node.data.gateType) ? { ...node, data: { ...node.data, value: 0 } } : node), edges); setIsRunning(true); setStepCount(0); }
  function updateSelected(data: Partial<LogicNode["data"]>) { if (!selected) return; commit(nodes.map((node) => node.id === selected.id ? { ...node, data: { ...node.data, ...data } } : node), edges); }
  function updateSelectedInputCount(inputCount: number) { if (!selected) return; const nextCount = Math.max(2, Math.min(6, inputCount)); const nextNodes = nodes.map((node) => node.id === selected.id ? { ...node, data: { ...node.data, inputCount: nextCount } } : node); commit(nextNodes, trimEdgesForInputCount(edges, selected.id, nextCount)); }
  function alignSelection(direction: "horizontal" | "vertical") { if (selectedNodes.length < 2) return toast.info(locale === "ar" ? "حدّد بوابتين أو أكثر للمحاذاة." : "Select two or more gates to align."); commit(alignSelectedNodes(nodes, selectedNodes.map((node) => node.id), direction), edges); }
  function panCanvas(x: number, y: number) { const viewport = flowApi?.getViewport(); if (!viewport || !flowApi) return; flowApi.setViewport({ x: viewport.x + x, y: viewport.y + y, zoom: viewport.zoom }, { duration: 160 }); }
  function newProject() { const next = cloneCircuit(INITIAL_CIRCUIT); setProjectName(locale === "ar" ? "دائرة منطقية بلا عنوان" : "Untitled logic circuit"); setNodes(next.nodes); setEdges(next.edges); setHistory([next]); setHistoryIndex(0); setMode("builder"); toast.success(t.workspaceReady); }
  function persistProject(saveAs = false) { const name = saveAs ? window.prompt(t.saveName, projectName) : projectName; if (!name) return; setProjectName(name); const record: StoredProject = { id: `${name.toLowerCase().replace(/\W+/g, "-")}-${Date.now()}`, name, updatedAt: Date.now(), snapshot: cloneCircuit({ nodes, edges }) }; const matching = projects.findIndex((project) => project.name === name); const next = matching >= 0 ? projects.map((project, index) => index === matching ? record : project) : [record, ...projects].slice(0, 18); setProjects(next); localStorage.setItem("logiclab-projects", JSON.stringify(next)); toast.success(t.saved); }
  function loadProject(project: StoredProject) { const snapshot = cloneCircuit(project.snapshot); setProjectName(project.name); setNodes(snapshot.nodes); setEdges(snapshot.edges); setHistory([snapshot]); setHistoryIndex(0); setShowProjectPanel(false); setMode("builder"); toast.success(`${ui.openedProject} ${project.name}`); }
  function duplicateActiveProject() { const duplicateName = `${projectName}${locale === "ar" ? " — نسخة" : " copy"}`; const record: StoredProject = { id: `${duplicateName.toLowerCase().replace(/\W+/g, "-")}-${Date.now()}`, name: duplicateName, updatedAt: Date.now(), snapshot: cloneCircuit({ nodes, edges }) }; const next = [record, ...projects].slice(0, 18); setProjectName(duplicateName); setProjects(next); localStorage.setItem("logiclab-projects", JSON.stringify(next)); toast.success(ui.projectDuplicated); }
  function removeProject(projectId: string) { const next = projects.filter((project) => project.id !== projectId); setProjects(next); localStorage.setItem("logiclab-projects", JSON.stringify(next)); toast.success(ui.projectRemoved); }
  function renameProject(project: StoredProject) { const name = window.prompt(ui.renameProject, project.name)?.trim(); if (!name || name === project.name) return; const next = projects.map((item) => item.id === project.id ? { ...item, name, updatedAt: Date.now() } : item); setProjects(next); localStorage.setItem("logiclab-projects", JSON.stringify(next)); if (project.name === projectName) setProjectName(name); toast.success(ui.projectRenamed); }
  function exportJson() { download(`${projectName.replace(/\s+/g, "-").toLowerCase()}.logiclab.json`, JSON.stringify({ version: 1, projectName, nodes, edges }, null, 2), "application/json"); }
  function exportCircuitPdf() { let expr = ""; try { expr = toSymbolicExpression(deriveCircuitExpression(nodes, edges)); } catch { expr = ""; } const canvas = createCircuitCanvas(nodes, edges, projectName, expr, simulation); if (!canvas) return; const doc = new jsPDF({ orientation: "landscape", unit: "px", format: [canvas.width, canvas.height] }); doc.addImage(canvas.toDataURL("image/png"), "PNG", 0, 0, canvas.width, canvas.height); doc.save(exportFilename(projectName, "circuit", "pdf")); }
  function exportTruthPng() { const canvas = createTruthTableCanvas(truthRows, "Y", locale); canvas?.toBlob((blob) => { if (blob) download(exportFilename(projectName, "truth-table", "png"), blob, "image/png"); }, "image/png"); }
  function exportTruthPdf() { const canvas = createTruthTableCanvas(truthRows, "Y", locale); if (!canvas) return; const doc = new jsPDF({ orientation: canvas.width > canvas.height ? "landscape" : "portrait", unit: "px", format: [canvas.width, canvas.height] }); doc.addImage(canvas.toDataURL("image/png"), "PNG", 0, 0, canvas.width, canvas.height); doc.save(exportFilename(projectName, "truth-table", "pdf")); }
  function shareCircuit() { const payload = btoa(unescape(encodeURIComponent(JSON.stringify({ projectName, nodes, edges })))); const url = `${window.location.origin}${window.location.pathname}#circuit=${encodeURIComponent(payload)}`; navigator.clipboard.writeText(url).then(() => toast.success(ui.shareCopied)).catch(() => toast.error(ui.shareError)); }
  function importJson(event: React.ChangeEvent<HTMLInputElement>) { const file = event.target.files?.[0]; if (!file) return; const reader = new FileReader(); reader.onload = () => { try { const parsed = JSON.parse(String(reader.result)) as { projectName?: string; nodes?: LogicNode[]; edges?: LogicEdge[] }; if (!Array.isArray(parsed.nodes) || !Array.isArray(parsed.edges)) throw new Error(ui.invalidImport); commit(parsed.nodes, parsed.edges); setProjectName(parsed.projectName ?? file.name.replace(/\.json$/, "")); toast.success(ui.imported); } catch (error) { toast.error(error instanceof Error ? error.message : ui.invalidImport); } }; reader.readAsText(file); }
  function generateFromExpression() { try { const generated = expressionToCircuit(expression); commit(generated.nodes, generated.edges); setSimplification(generated.steps); setExpressionError(""); setMode("builder"); toast.success(ui.generatedVerified); } catch (error) { setExpressionError(localizedLogicError(error, locale)); } }
  function checkCircuit() { try { const expected = parseBooleanExpression(expectedExpression); const expectedRows = truthTableForAst(expected.ast); const actualRows = truthTableForCircuit(nodes, edges); const mismatch = expectedRows.find((row, index) => row.output !== actualRows[index]?.output); setVerification(mismatch ? { equal: false, mismatch, message: locale === "ar" ? `المتوقع ${mismatch.output} عند ${Object.entries(mismatch.inputs).map(([key, value]) => `${key}=${value}`).join("، ")}، لكن الدائرة تعطي نتيجة مختلفة.` : `Expected ${mismatch.output} for ${Object.entries(mismatch.inputs).map(([key, value]) => `${key}=${value}`).join(", ")}, but the circuit differs.` } : { equal: true, message: locale === "ar" ? "دائرتك تطابق السلوك المتوقع لكل حالات الإدخال." : "Your circuit matches the expected behavior for every input combination." }); } catch (error) { setVerification({ equal: false, message: localizedLogicError(error, locale) }); } }

  const aiMutation = trpc.logicAi.solve.useMutation();
  const generateChallengeMutation = trpc.logicAi.generateChallenge.useMutation();
  const reviewChallengeMutation = trpc.logicAi.reviewChallenge.useMutation();

  async function requestAi() {
    if (aiPrompt.trim().length < 3) return toast.info(ui.describeFirst);
    try {
      const resolved = await resolveAssistantResult(
        () => aiMutation.mutateAsync({ prompt: aiPrompt, locale }),
        () => buildLocalFallbackSpec(aiPrompt, locale),
      );
      const circuit = verifyAiSpec(resolved.value);
      setAiResult(resolved.value);
      commit(circuit.nodes, circuit.edges);
      setMode(resolved.value.inputs.length <= 4 ? "schematic" : "builder");
      toast[resolved.usedFallback ? "info" : "success"](
        resolved.usedFallback
          ? (locale === "ar" ? "تم استخدام المحلل المحلي بنجاح والتحقق من الدائرة." : "Used local fallback analyzer and verified the circuit.")
          : ui.aiVerified,
      );
    } catch (error) {
      toast.error(localizedLogicError(error, locale) || ui.aiError);
    }
  }

  async function createNewChallenge() {
    setChallengeResult(null);
    setChallengeReview(null);
    try {
      const remote = await generateChallengeMutation.mutateAsync({ locale, difficulty: challengeDifficulty, topic: "combinational" });
      setActiveChallenge({ ...remote, gates: remote.gates as StudyChallenge["gates"] });
      toast.success(locale === "ar" ? "تم توليد تحدٍ جديد عبر Gemini!" : "Fresh challenge generated via Gemini!");
    } catch {
      setActiveChallenge(LOCAL_CHALLENGES[locale][challengeDifficulty]);
      toast.info(locale === "ar" ? "تم تجهيز تحدٍ محلي جاهز للبناء." : "Local practice challenge ready.");
    }
  }

  function startChallengeCanvas() {
    if (!activeChallenge) return;
    commit([], []);
    setProjectName(activeChallenge.title);
    setChallengeResult(null);
    setChallengeReview(null);
    setMode("builder");
    toast.info(locale === "ar" ? "مساحة العمل جاهزة — ابنِ الدائرة بنفسك ثم اضغط تحقق!" : "Canvas cleared — build the circuit yourself, then click Check!");
  }

  async function gradeActiveChallenge() {
    if (!activeChallenge) return;
    const evaluation = evaluateChallengeOnCircuit(activeChallenge, nodes, edges);
    setChallengeResult(evaluation);
    setChallengeStats((prev) => ({
      attempts: prev.attempts + 1,
      solved: prev.solved + (evaluation.feedback === "correct" ? 1 : 0),
      best: Math.max(prev.best, evaluation.score),
    }));
    if (evaluation.feedback === "correct") {
      setChallengeReview(null);
      toast.success(locale === "ar" ? `إجابة صحيحة! درجتك ${evaluation.score}/100` : `Correct! Your score is ${evaluation.score}/100`);
      return;
    }
    toast.error(locale === "ar" ? `تحتاج الدائرة لمراجعة — الدرجة ${evaluation.score}/100` : `Needs revision — score ${evaluation.score}/100`);
    let studentExpr = "";
    try { studentExpr = deriveCircuitExpression(nodes, edges); } catch { studentExpr = ""; }
    try {
      const review = await reviewChallengeMutation.mutateAsync({
        locale,
        challenge: {
          title: activeChallenge.title,
          statement: activeChallenge.statement,
          expression: activeChallenge.expression,
          inputs: activeChallenge.inputs,
          output: activeChallenge.output,
        },
        attempt: {
          expression: studentExpr,
          mismatch: evaluation.mismatch || null,
          passedRows: evaluation.passedRows,
          totalRows: evaluation.totalRows,
          gateCount: evaluation.gateCount,
          hasFloatingInputs: evaluation.hasFloatingInputs,
        },
      });
      setChallengeReview(review);
    } catch {
      setChallengeReview({
        summary: locale === "ar" ? "هناك اختلاف في بعض حالات جدول الحقيقة." : "Some truth-table cases do not match.",
        explanation: [
          locale === "ar"
            ? `أول اختلاف ظهر عند: ${evaluation.mismatch || "غياب الخرج أو المداخل"}. راجع توصيلات البوابات.`
            : `First mismatch at: ${evaluation.mismatch || "missing inputs/output"}. Check your gate wiring.`,
        ],
        hint: activeChallenge.hint,
      });
    }
  }
  function applyTruthRow(row: TruthRow) { const next = nodes.map((node) => { const value = row.inputs[node.data.label]; return value === undefined ? node : { ...node, data: { ...node.data, value: value as Bit } }; }); commit(next, edges); setMode("builder"); toast.success(ui.rowApplied); }

  const stats = useMemo(() => ({ components: nodes.length, wires: edges.length, inputs: nodes.filter((node) => ["INPUT", "SWITCH"].includes(node.data.gateType)).length, outputs: nodes.filter((node) => ["OUTPUT", "LED"].includes(node.data.gateType)).length, depth: Math.max(0, ...nodes.map((node) => Math.round(node.position.x / 205))) }), [nodes, edges]);

  const toolbarButton = (label: string, icon: React.ReactNode, action: () => void, disabled = false, active = false) => <Tooltip><TooltipTrigger asChild><button type="button" className={`toolbar-button ${active ? "is-active" : ""}`} onClick={action} disabled={disabled} aria-label={label}>{icon}<span>{label}</span></button></TooltipTrigger><TooltipContent side="bottom">{label}</TooltipContent></Tooltip>;
  const isHomework = mode === "homework";
  const closeTutorial = () => { localStorage.setItem("logiclab-tutorial-seen", "1"); setShowTutorial(false); };

  return (
    <main className={`logiclab-shell ${isRtl ? "logiclab-shell--rtl" : ""}`} dir={isRtl ? "rtl" : "ltr"}>
      <header className="topbar">
        <div className="brand-block" role="button" tabIndex={0} onClick={() => setMode("dashboard")} onKeyDown={(event) => event.key === "Enter" && setMode("dashboard")}>
          <div className="brand-mark"><CircuitBoard size={22} /></div>
          <div><strong>LogicLab <i>Pro</i></strong><span>{locale === "ar" ? "مختبر المنطق الرقمي · Gemini" : "Digital Logic Workbench · Gemini"}</span></div>
        </div>
        <nav className="mode-tabs" aria-label="Application modes">
          {([ ["dashboard", Gauge, t.dashboard], ["builder", CircuitBoard, t.workspace], ["schematic", Network, locale === "ar" ? "العرض المنظم (SOP/POS)" : "Organized (SOP/POS)"], ["expression", Braces, t.expression], ["assistant", Bot, t.assistant], ["homework", HelpCircle, locale === "ar" ? "حلّ الواجب" : "Homework Solver"], ["challenges", Trophy, locale === "ar" ? "التحديات" : "Challenges"], ["checker", ScanLine, t.checker] ] as const).map(([key, Icon, label]) => <button key={key} onClick={() => setMode(key)} className={mode === key ? "is-active" : ""}><Icon size={15} />{label}</button>)}
        </nav>
        <div className="topbar-actions">
          <button type="button" className="language-button" onClick={() => setLocale((current) => current === "en" ? "ar" : "en")} title={ui.changeLanguage}><Languages size={16} />{t.language}</button>
          <button type="button" className="icon-button" onClick={() => setShowProjectPanel((value) => !value)} aria-label={t.projects} title={t.projects}><FolderOpen size={18} /></button>
          <span className="creator-pill" title={`${CREATOR_NAME} · ${CREATOR_HANDLE}`}>{CREATOR_NAME} <small>{CREATOR_HANDLE}</small></span>
        </div>
      </header>

      {mode === "dashboard" ? (
        <section className="dashboard-page">
          <div className="dashboard-hero">
            <div className="eyebrow"><Sparkles size={15} /> {t.localFirst}</div>
            <h1>{ui.dashboardHeading}<br /><em>{ui.dashboardAccent}</em></h1>
            <p>{ui.dashboardDescription}</p>
            <div className="hero-actions"><button className="primary-button" onClick={() => setMode("builder")}><CircuitBoard size={17} />{t.workspace}</button><button className="secondary-button" onClick={() => setMode("assistant")}><WandSparkles size={17} />{t.assistant}</button></div>
            <div className="hero-specs"><span><Check size={14} />{ui.localSimulation}</span><span><Check size={14} />{ui.bilingual}</span><span><Check size={14} />{ui.truthVerification}</span></div>
          </div>
          <div className="dashboard-circuit-preview"><div className="preview-grid" /><div className="preview-chip preview-chip--a">A <b>1</b></div><div className="preview-chip preview-chip--b">B <b>0</b></div><div className="preview-gate">AND</div><div className="preview-output"><Lightbulb size={30} />Y<br /><span>HIGH</span></div><svg viewBox="0 0 600 390" aria-hidden="true"><path d="M130 120 C 220 120, 210 180, 285 180"/><path d="M130 270 C 220 270, 210 210, 285 210"/><path d="M380 195 C 430 195, 430 195, 480 195"/></svg></div>
          <section className="dashboard-section"><div className="section-title"><div><span className="section-kicker">{t.quickStart}</span><h2>{ui.verifiedPattern}</h2></div><button className="text-button" onClick={() => setMode("builder")}>{ui.openWorkspace} <ChevronDown size={15} /></button></div><div className="example-grid">{EXAMPLES.map((example) => <button key={example.name} className="example-card" onClick={() => { const preset = example.preset ? (buildPresetCircuit(example.preset) ?? buildSequentialPreset(example.preset)) : null; const generated = preset ?? expressionToCircuit(example.expression); commit(generated.nodes, generated.edges); setProjectName(example.name); setMode("builder"); }}><span className="example-icon"><Network size={18} /></span><strong>{locale === "ar" ? ({ "Half Adder (Full)": "جامع نصفي كامل", "Full Adder (Full)": "جامع كامل مع الحمل", "2-to-1 Multiplexer": "مبدّل بيانات 2-to-1 MUX", "Majority vote": "تصويت الأغلبية", "NAND inversion": "عاكس NAND" }[example.name] ?? example.name) : example.name}</strong><code>{example.expression}</code><p>{locale === "ar" ? "مثال عملي قابل للفتح والتعديل داخل مساحة الدوائر." : example.note}</p><span>{ui.openExample} <span>→</span></span></button>)}</div></section>
          <section className="dashboard-lower"><div className="progress-card"><div className="section-kicker">{ui.learningFoundation}</div><h3>{ui.confidenceHeading}</h3><p>{ui.confidenceDescription}</p><div className="progress-track"><span style={{ width: `${Math.max(8, Math.min(100, challengeStats.best))}%` }} /></div><small>{locale === "ar" ? `تحديات محلولة: ${challengeStats.solved} · أفضل درجة: ${challengeStats.best}/100` : `Solved challenges: ${challengeStats.solved} · Best score: ${challengeStats.best}/100`}</small></div><div className="verification-card"><div className="shield"><Check size={21} /></div><div><span className="section-kicker">{ui.verificationAssistant}</span><h3>{ui.verificationHeading}</h3><p>{t.verification}</p></div></div></section>
        </section>
      ) : (
        <section className="studio-page">
          <div className="toolbar" aria-label={ui.simulationTitle}>
            <div className="toolbar-group">{toolbarButton(t.new, <Plus size={16} />, newProject)}{toolbarButton(t.open, <FolderOpen size={16} />, () => setShowProjectPanel(true))}{toolbarButton(t.save, <Save size={16} />, () => persistProject())}{toolbarButton(t.saveAs, <SaveAll size={16} />, () => persistProject(true))}</div>
            <span className="toolbar-divider" />
            <div className="toolbar-group">{toolbarButton(t.undo, <Undo2 size={16} />, undo, historyIndex <= 0)}{toolbarButton(t.redo, <Redo2 size={16} />, redo, historyIndex >= history.length - 1)}{toolbarButton(t.copy, <Copy size={16} />, copySelection)}{toolbarButton(t.paste, <Clipboard size={16} />, pasteSelection)}{toolbarButton(t.delete, <Trash2 size={16} />, deleteSelection)}{toolbarButton(locale === "ar" ? "محاذاة أفقية" : "Align horizontally", <span className="tool-glyph">↔</span>, () => alignSelection("horizontal"), selectedNodes.length < 2)}{toolbarButton(locale === "ar" ? "محاذاة عمودية" : "Align vertically", <span className="tool-glyph">↕</span>, () => alignSelection("vertical"), selectedNodes.length < 2)}{toolbarButton(ui.zoomIn, <ZoomIn size={16} />, () => flowApi?.zoomIn())}{toolbarButton(ui.zoomOut, <ZoomOut size={16} />, () => flowApi?.zoomOut())}{toolbarButton(t.fit, <Maximize size={16} />, () => flowApi?.fitView({ padding: .2 }))}</div>
            <span className="toolbar-divider" />
            <div className="toolbar-group">{toolbarButton(t.run, <Play size={16} fill="currentColor" />, () => { setIsRunning(true); setStepCount((count) => count + 1); }, false, isRunning)}{toolbarButton(t.stop, <Square size={15} fill="currentColor" />, () => { setPausedSimulation(calculatedSimulation); setIsRunning(false); }, false, !isRunning)}{toolbarButton(t.step, <Move size={16} />, () => { setPausedSimulation(calculatedSimulation); setStepCount((count) => count + 1); setIsRunning(false); })}{toolbarButton(t.reset, <RotateCcw size={16} />, reset)}</div>
            <span className="toolbar-divider toolbar-divider--spacer" /><div className="toolbar-group toolbar-group--end">{toolbarButton(t.showGrid, <Grid3X3 size={16} />, () => setShowGrid((value) => !value), false, showGrid)}{toolbarButton(t.debug, <Info size={16} />, () => setDebug((value) => !value), false, debug)}{toolbarButton(ui.share, <Share2 size={16} />, shareCircuit)}{toolbarButton(ui.settings, <Settings2 size={16} />, () => setShowSettings((value) => !value), false, showSettings)}<div className="export-menu"><button className="toolbar-button" title={t.export}><Download size={16} /><span>{t.export}</span></button><div className="export-popover"><button onClick={exportJson}><FileJson size={15} />{t.exportJson}</button><button onClick={() => download("logiclab-circuit.svg", circuitSvg(nodes, edges), "image/svg+xml")}><FileDown size={15} />{t.exportSvg}</button><button onClick={() => { let expr = ""; try { expr = toSymbolicExpression(deriveCircuitExpression(nodes, edges)); } catch { expr = ""; } renderPng(nodes, edges, projectName, expr, simulation); }}><FileDown size={15} />{locale === "ar" ? "صورة الدائرة PNG" : "Circuit PNG"}</button><button onClick={exportCircuitPdf}><FileDown size={15} />{locale === "ar" ? "PDF الدائرة" : "Circuit PDF"}</button><button onClick={exportTruthPng}><Table2 size={15} />{locale === "ar" ? "صورة جدول الحقيقة" : "Truth table PNG"}</button><button onClick={exportTruthPdf}><FileDown size={15} />{locale === "ar" ? "PDF جدول الحقيقة" : "Truth table PDF"}</button><button onClick={() => download("logiclab-truth-table.csv", truthTableCsv(truthRows), "text/csv")}><Table2 size={15} />{t.exportCsv}</button></div></div></div>
          </div>
          {showSettings && <div className="settings-popover"><span className="section-kicker">{ui.settings}</span><button onClick={() => setShowGrid((value) => !value)}><Grid3X3 size={15} /><span>{t.showGrid}</span><b>{showGrid ? ui.on : ui.off}</b></button><button onClick={() => setDebug((value) => !value)}><Info size={15} /><span>{t.debug}</span><b>{debug ? ui.on : ui.off}</b></button><button onClick={() => setLocale((current) => current === "en" ? "ar" : "en")}><Languages size={15} /><span>{t.language}</span><b>→</b></button></div>}
          <div className="studio-layout">
            <aside className="component-sidebar">
              <div className="side-heading"><div><span>{t.components}</span><strong>{ui.coreLogic}</strong></div><button className="icon-button small" title={ui.collapsePanel}><PanelLeft size={16} /></button></div>
              <div className="library-section"><span>{t.input}</span>{GATE_LIBRARY.filter((gate) => gate.category === "io").map((gate) => <button key={gate.type} draggable onDragStart={(event) => event.dataTransfer.setData("application/logiclab-gate", gate.type)} onClick={() => addGate(gate.type)} className="library-item"><span className="library-symbol">{gate.type === "LED" ? <Lightbulb size={14} /> : gate.type.slice(0, 2)}</span><span><strong>{localizedGateName(gate.type, locale)}</strong><small>{localizedGateDescription(gate.type, locale)}</small></span><Plus size={14} /></button>)}</div>
              <div className="library-section"><span>{t.gates}</span>{GATE_LIBRARY.filter((gate) => gate.category === "gates").map((gate) => <button key={gate.type} draggable onDragStart={(event) => event.dataTransfer.setData("application/logiclab-gate", gate.type)} onClick={() => addGate(gate.type)} className="library-item"><span className="library-symbol">{gate.type === "NOT" ? "1" : gate.type === "AND" ? "&" : gate.type === "OR" ? "≥1" : gate.type}</span><span><strong>{localizedGateName(gate.type, locale)}</strong><small>{localizedGateDescription(gate.type, locale)}</small></span><Plus size={14} /></button>)}</div>
              <div className="library-section"><span>{locale === "ar" ? "القلابات والشرائح (ICs)" : "SEQUENTIAL & ICs"}</span>{advancedComponents.map((type) => <button key={type} draggable onDragStart={(event) => event.dataTransfer.setData("application/logiclab-gate", type)} onClick={() => addGate(type)} className="library-item"><span className="library-symbol"><Cpu size={13} /></span><span><strong>{localizedGateName(type, locale)}</strong><small>{localizedGateDescription(type, locale)}</small></span><Plus size={14} /></button>)}</div>
              <div className="advanced-library"><span>{locale === "ar" ? "شرائحك المخصصة (Subcircuits)" : "CUSTOM SUBCIRCUITS (ICs)"}</span><button className="custom-ic-save-btn" onClick={saveCurrentAsCustomIc}><Plus size={13} /><span>{locale === "ar" ? "حفظ الدائرة كشريحة IC" : "Save circuit as IC"}</span></button>{customIcs.map((ic) => <button key={ic.id} onClick={() => addCustomIcNode(ic)} className="library-item"><span className="library-symbol">IC</span><span><strong>{ic.name}</strong><small>{ic.inputNames.join(",")} → {ic.outputName}</small></span><Plus size={14} /></button>)}</div>
              <Tooltip><TooltipTrigger asChild><button type="button" className="keyboard-tip" aria-label={ui.viewShortcuts}><Keyboard size={15} /><span><b>{ui.shortcuts}</b>⌘/Ctrl Z · C · V · Delete · R</span></button></TooltipTrigger><TooltipContent side="right">{ui.shortcutTip}</TooltipContent></Tooltip>
            </aside>

            <div className="canvas-panel" onDrop={onDrop} onDragOver={(event) => event.preventDefault()} onWheelCapture={(event) => event.stopPropagation()}>
              <div className="canvas-meta"><div><span className={`live-dot ${isRunning ? "is-on" : ""}`} /><strong>{isRunning ? t.liveSimulation : ui.livePaused}</strong><span className="canvas-project-name">{projectName}</span></div><div>{simulation.valid ? <span className="status-good"><Check size={14} /> {ui.validGraph}</span> : <span className="status-warning"><Info size={14} /> {simulation.diagnostics.filter((item) => item.severity === "error").length} {ui.issues}</span>}</div></div>
              {activeChallenge && (
                <div className="active-challenge-bar">
                  <strong><Trophy size={13} style={{ display: "inline", marginInlineEnd: 5 }} />{activeChallenge.title}</strong>
                  <span>{activeChallenge.statement}</span>
                  <button type="button" className="primary-button" style={{ padding: "6px 10px" }} onClick={async () => { await gradeActiveChallenge(); setMode("challenges"); }}>{locale === "ar" ? "تحقق من دائرتي" : "Check circuit"}</button>
                </div>
              )}
              <ReactFlow<LogicNode, LogicEdge> nodes={renderNodes} edges={edges.map((edge) => ({ ...edge, animated: isRunning, className: isRunning && simulation.edgeSignals[edge.id] === 1 ? "logic-edge--signal" : "logic-edge--idle", style: { ...edge.style, stroke: simulation.edgeSignals[edge.id] === 1 ? "#45e5b5" : "#37556a" } }))} nodeTypes={{ logic: LogicCircuitNode }} onNodesChange={onNodesChange} onEdgesChange={onEdgesChange} onNodeDragStop={onNodeDragStop} onConnect={onConnect} isValidConnection={validConnection} onInit={(instance) => setFlowApi(instance)} fitView snapToGrid snapGrid={[24, 24]} minZoom={0.2} maxZoom={2.2} deleteKeyCode={null} multiSelectionKeyCode="Shift" selectionKeyCode="Shift" selectionOnDrag nodesDraggable zoomOnScroll={false} zoomOnPinch={false} panOnScroll={false} panActivationKeyCode="Space" panOnDrag={[1, 2]} defaultEdgeOptions={{ type: "smoothstep" }}>
                {showGrid && <Background gap={24} size={1} color="#1a3142" />}<MiniMap pannable zoomable nodeColor="#17334a" maskColor="rgba(5, 11, 17, .72)" />
              </ReactFlow>
              <div className="canvas-navigation" aria-label={locale === "ar" ? "أدوات التنقل في مساحة المحاكاة" : "Simulation canvas navigation"}>
                <button type="button" onClick={() => panCanvas(0, 72)} title={locale === "ar" ? "تحريك لأعلى" : "Pan up"}>↑</button>
                <div><button type="button" onClick={() => panCanvas(72, 0)} title={locale === "ar" ? "تحريك لليمين" : "Pan right"}>←</button><button type="button" onClick={() => flowApi?.fitView({ padding: .2 })} title={t.fit}>⌾</button><button type="button" onClick={() => panCanvas(-72, 0)} title={locale === "ar" ? "تحريك لليسار" : "Pan left"}>→</button></div>
                <button type="button" onClick={() => panCanvas(0, -72)} title={locale === "ar" ? "تحريك لأسفل" : "Pan down"}>↓</button>
                <span className="canvas-navigation__divider" /><div><button type="button" onClick={() => flowApi?.zoomOut()} title={ui.zoomOut}>−</button><button type="button" onClick={() => flowApi?.zoomIn()} title={ui.zoomIn}>+</button></div>
              </div>
              <div className="canvas-instructions"><MousePointer2 size={15} /><span>{ui.dragHint} <b>{ui.outputPort}</b> → <b>{ui.inputPort}</b> · {ui.toggleHint} · {locale === "ar" ? "حدّد عدة عناصر بـ Shift ثم اسحبها كمجموعة · حرّك اللوحة بزر الفأرة الأيمن أو Space + سحب" : "Shift-select nodes to drag them as a group · Pan with right-click or Space + drag"}</span></div>
              {simulation.diagnostics.length > 0 && <div className="diagnostic-stack">{simulation.diagnostics.slice(0, 3).map((diagnostic, index) => <div className={diagnostic.severity === "error" ? "diagnostic error" : "diagnostic"} key={`${diagnostic.code}-${index}`}><Info size={14} />{localizedDiagnosticMessage(diagnostic, locale)}</div>)}</div>}
            </div>

            <aside className="inspector-panel">
              <div className="inspector-tabs inspector-tabs--4">{([ ["inspect", Settings2, t.inspector], ["truth", Table2, t.truth], ["waveform", Activity, locale === "ar" ? "الموجة" : "Wave"], ["analysis", ScanLine, t.analysis] ] as const).map(([key, Icon, label]) => <button key={key} className={inspectorTab === key ? "is-active" : ""} onClick={() => setInspectorTab(key)} title={label}><Icon size={15} /><span>{label}</span></button>)}</div>
              {inspectorTab === "inspect" && <div className="inspector-content">{selected ? <><div className="selected-title"><span className="selected-glyph">{selected.data.gateType === "LED" ? <Lightbulb size={18} /> : selected.data.gateType}</span><div><strong>{selected.data.label}</strong><small>{selected.data.gateType} · {localizedGateDescription(selected.data.gateType, locale)}</small></div></div><label className="form-label">{ui.label}<input value={selected.data.label} onChange={(event) => updateSelected({ label: event.target.value })} /></label><div className="properties-grid"><div><span>{ui.inputPorts}</span><b>{gateInputCount(selected)}</b></div><div><span>{ui.outputPorts}</span><b>{gateMeta(selected.data.gateType).outputs}</b></div></div>{variableInputGateTypes.includes(selected.data.gateType) && <label className="form-label gate-input-count">{locale === "ar" ? "عدد مداخل البوابة (٢–٦)" : "Gate input count (2–6)"}<input type="number" min={2} max={6} value={gateInputCount(selected)} onChange={(event) => updateSelectedInputCount(Number(event.target.value))} /><small>{locale === "ar" ? "تُحذف الأسلاك المتصلة بالمداخل التي تتجاوز العدد الجديد." : "Wires on removed ports are discarded when lowering the count."}</small></label>}{selected.data.gateType === "CLOCK" && (
                <label className="form-label gate-input-count">
                  {locale === "ar" ? "تردد الساعة (Hz)" : "Clock frequency (Hz)"}
                  <input type="number" min={0.5} max={5} step={0.5} value={selected.data.freqHz ?? 1} onChange={(e) => updateSelected({ freqHz: Math.max(0.5, Math.min(5, Number(e.target.value) || 1)) })} />
                </label>
              )}
              {selected.data.gateType === "LED" && (
                <div className="led-color-picker">
                  <span>{locale === "ar" ? "لون مؤشر LED" : "LED color"}</span>
                  <div>
                    {(["teal", "amber", "red", "cyan", "purple"] as LedColor[]).map((c) => (
                      <button key={c} type="button" className={`led-swatch led-swatch--${c} ${(selected.data.ledColor ?? "amber") === c ? "is-active" : ""}`} onClick={() => updateSelected({ ledColor: c })} aria-label={c} />
                    ))}
                  </div>
                </div>
              )}
              {["INPUT", "SWITCH"].includes(selected.data.gateType) && <div className="signal-toggle"><span>{t.signal}</span><button onClick={() => updateSelected({ value: selected.data.value === 1 ? 0 : 1 })} className={selected.data.value === 1 ? "is-high" : ""}><span>{selected.data.value ?? 0}</span>{signalText(selected.data.value ?? 0, locale)}</button></div>}<div className="signal-readout"><span>{selected.data.gateType === "OUTPUT" || selected.data.gateType === "LED" ? t.output : t.signal}</span><b className={(simulation.nodeStates[selected.id]?.outputs[0] ?? simulation.nodeStates[selected.id]?.inputs[0]) === 1 ? "signal-high-text" : "signal-low-text"}>{signalText(simulation.nodeStates[selected.id]?.outputs[0] ?? simulation.nodeStates[selected.id]?.inputs[0] ?? null, locale)}</b></div><button className="danger-button" onClick={deleteSelection}><Trash2 size={15} />{t.delete}</button></> : <div className="empty-inspector"><MousePointer2 size={25} /><p>{t.noSelection}</p><span>{ui.shiftTip}</span></div>}</div>}
              {inspectorTab === "truth" && <div className="truth-panel">{truthRows.length ? <><div className="truth-header"><div><strong>{truthRows.length} {ui.combinations}</strong><small>{ui.applyRow}</small></div><button className="icon-button small" onClick={() => { navigator.clipboard.writeText(truthTableCsv(truthRows)); toast.success(t.copied); }} title={t.copy}><Copy size={15} /></button></div><div className="truth-table-wrap"><table><thead><tr>{Object.keys(truthRows[0]!.inputs).map((name) => <th key={name}>{name}</th>)}{Object.keys(truthRows[0]!.intermediates).map((name) => <th key={name}>{name}</th>)}<th>Y</th></tr></thead><tbody>{truthRows.map((row, index) => <tr key={index} onClick={() => applyTruthRow(row)}>{Object.values(row.inputs).map((value, cell) => <td key={cell}>{value}</td>)}{Object.values(row.intermediates).map((value, cell) => <td key={`i-${cell}`}>{value ?? "?"}</td>)}<td className={row.output === 1 ? "high-cell" : "low-cell"}>{row.output ?? "?"}</td></tr>)}</tbody></table></div></> : <div className="empty-inspector"><Table2 size={25} /><p>{t.outputRequired}</p></div>}</div>}
              {inspectorTab === "waveform" && (
                <div className="waveform-panel">
                  <div className="truth-header">
                    <div>
                      <strong>{locale === "ar" ? "راسم الإشارة الزمني" : "Timing Diagram"}</strong>
                      <small>{locale === "ar" ? "يسجل تغيرات الإشارات والنبضات لحظياً" : "Live digital waveform history"}</small>
                    </div>
                    <button className="icon-button small" onClick={() => setWaveform([])} title={locale === "ar" ? "مسح" : "Clear"}><RotateCcw size={14} /></button>
                  </div>
                  {waveform.length > 0 ? (() => {
                    const channelNames = Array.from(new Set(waveform.flatMap((s) => Object.keys(s.signals))));
                    const stepW = 14;
                    const svgW = Math.max(210, waveform.length * stepW + 16);
                    return (
                      <div className="waveform-channels">
                        {channelNames.map((ch) => {
                          let d = "";
                          waveform.forEach((sample, idx) => {
                            const val = sample.signals[ch] ?? 0;
                            const x = idx * stepW;
                            const y = val === 1 ? 6 : 26;
                            if (idx === 0) d += `M ${x} ${y} H ${x + stepW}`;
                            else d += ` V ${y} H ${x + stepW}`;
                          });
                          const lastVal = waveform.at(-1)?.signals[ch] ?? 0;
                          return (
                            <div key={ch} className="waveform-row">
                              <div className="waveform-label">
                                <span>{ch}</span>
                                <b className={lastVal === 1 ? "signal-high-text" : "signal-low-text"}>{lastVal}</b>
                              </div>
                              <svg viewBox={`0 0 ${svgW} 32`} width="100%" height="32" preserveAspectRatio="none">
                                <line x1="0" y1="26" x2={svgW} y2="26" stroke="#183244" strokeWidth="1" />
                                <path d={d} fill="none" stroke={lastVal === 1 ? "#48d8b0" : "#75d9f7"} strokeWidth="2.2" />
                              </svg>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })() : (
                    <div className="empty-inspector"><Activity size={25} /><p>{locale === "ar" ? "بدّل المدخلات أو شغّل الساعة لمشاهدة الموجة." : "Toggle inputs or run a clock to view live waveforms."}</p></div>
                  )}
                </div>
              )}
              {inspectorTab === "analysis" && <div className="analysis-panel"><div className="stats-grid"><div><span>{t.componentsCount}</span><b>{stats.components}</b></div><div><span>{t.wires}</span><b>{stats.wires}</b></div><div><span>{ui.inputs}</span><b>{stats.inputs}</b></div><div><span>{ui.outputs}</span><b>{stats.outputs}</b></div></div><div className="analysis-expression"><span>{ui.derivedExpression}</span><code>{(() => { try { return deriveCircuitExpression(nodes, edges); } catch (error) { return locale === "ar" ? localizedLogicError(error, locale) : "Connect a valid circuit to derive its expression."; } })()}</code>{(() => { try { const sym = toSymbolicExpression(deriveCircuitExpression(nodes, edges)); return <div className="symbolic-box"><span>{locale === "ar" ? "التمثيل الرمزي" : "SYMBOLIC FORM"}</span><strong>{sym}</strong></div>; } catch { return null; } })()}</div>{truthRows.length > 0 && Object.keys(truthRows[0]!.inputs).length >= 2 && Object.keys(truthRows[0]!.inputs).length <= 4 && (() => { const vars = Object.keys(truthRows[0]!.inputs); const cells = kMapCells(vars, truthRows); return (<div className="kmap-card"><div className="kmap-header"><span>{locale === "ar" ? "خريطة كارنو" : "KARNAUGH MAP"}</span><small>{vars.length} VAR ({vars.join(",")})</small></div><div className={`kmap-grid kmap-${vars.length}`}>{cells.map((cell, idx) => (<div key={idx} className={`kmap-cell ${cell.isOne ? "is-one" : ""} ${cell.groupClass}`}><span>m{cell.minterm}</span><strong>{cell.isOne ? "1" : "0"}</strong></div>))}</div><div className="kmap-legend"><span><i className="group-a" />{locale === "ar" ? "مجموعة أفقية" : "Horizontal group"}</span><span><i className="group-b" />{locale === "ar" ? "مجموعة عمودية" : "Vertical group"}</span></div></div>); })()}<div className="diagnostics-list"><span>{ui.designChecks}</span>{simulation.diagnostics.length ? simulation.diagnostics.map((diagnostic, index) => <p key={index} className={diagnostic.severity}><Info size={14} />{localizedDiagnosticMessage(diagnostic, locale)}</p>) : <p className="success"><Check size={14} />{ui.noErrors}</p>}</div></div>}
            </aside>
          </div>
          <div className="mobile-studio-actions">
            <button onClick={() => setMobilePanel((current) => current === "components" ? null : "components")}><Plus size={16} />{t.components}</button>
            <button onClick={() => setMobilePanel((current) => current === "inspector" ? null : "inspector")}><Settings2 size={16} />{t.inspector}</button>
          </div>
          {mobilePanel && <div className="mobile-drawer" role="dialog" aria-label={mobilePanel === "components" ? t.components : t.inspector}>
            <div className="mobile-drawer__header"><div><span className="section-kicker">{ui.mobileWorkspace}</span><strong>{mobilePanel === "components" ? t.components : t.properties}</strong></div><button className="icon-button small" onClick={() => setMobilePanel(null)}><X size={16} /></button></div>
            {mobilePanel === "components" ? <div className="mobile-gate-grid">{GATE_LIBRARY.map((gate) => <button key={gate.type} onClick={() => { addGate(gate.type); setMobilePanel(null); }}><span>{gate.type === "LED" ? <Lightbulb size={15} /> : gate.type === "AND" ? "&" : gate.type === "OR" ? "≥1" : gate.type.slice(0, 3)}</span><strong>{localizedGateName(gate.type, locale)}</strong></button>)}</div> : <div className="mobile-inspector">{selected ? <><div className="selected-title"><span className="selected-glyph">{selected.data.gateType}</span><div><strong>{selected.data.label}</strong><small>{localizedGateDescription(selected.data.gateType, locale)}</small></div></div>{["INPUT", "SWITCH"].includes(selected.data.gateType) && <button className={`mobile-signal-toggle ${selected.data.value === 1 ? "is-high" : ""}`} onClick={() => updateSelected({ value: selected.data.value === 1 ? 0 : 1 })}><Power size={16} />{signalText(selected.data.value ?? 0, locale)}</button>}<div className="signal-readout"><span>{t.signal}</span><b className={(simulation.nodeStates[selected.id]?.outputs[0] ?? simulation.nodeStates[selected.id]?.inputs[0]) === 1 ? "signal-high-text" : "signal-low-text"}>{signalText(simulation.nodeStates[selected.id]?.outputs[0] ?? simulation.nodeStates[selected.id]?.inputs[0] ?? null, locale)}</b></div></> : <div className="empty-inspector"><MousePointer2 size={23} /><p>{t.noSelection}</p></div>}</div>}
          </div>}
        </section>
      )}

      {mode === "schematic" && (
        <section className="workspace-modal">
          <div className="workspace-modal__header" style={{ width: "min(1220px, 100%)", marginBottom: 18 }}>
            <div>
              <span className="eyebrow"><Network size={15} />{locale === "ar" ? "محاكي الدائرة المنطقية المنظم — SOP / POS" : "ORGANIZED LOGIC SCHEMATIC — SOP / POS"}</span>
              <h2>{locale === "ar" ? "مخطط هندسي بدون تشابك مع الشرح الحي" : "Zero-Crossing Schematic & Live Explanation"}</h2>
              <p>{locale === "ar" ? "يعرض دائرتك الحالية أو نتيجة الذكاء الاصطناعي بقضبان عمودية منظمة، مع تعويض رقمي حي، عرض تلقائي، وجدول حقيقة تفاعلي." : "Displays your active circuit or AI solution using clean vertical bus rails, live numeric substitution, auto-play, and an interactive truth table."}</p>
            </div>
            <div style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
              <button className="secondary-button" onClick={() => setMode("builder")}><CircuitBoard size={15} />{t.workspace}</button>
              <button className="icon-button" onClick={() => setMode("builder")}><X size={19} /></button>
            </div>
          </div>
          <OrganizedSchematicView
            truthRows={truthRows}
            outputName={nodes.find((n) => ["OUTPUT", "LED"].includes(n.data.gateType))?.data.label ?? "Y"}
            projectName={projectName}
            locale={locale}
            onApplyRow={applyTruthRow}
          />
        </section>
      )}

      {mode === "expression" && <section className="workspace-modal"><div className="workspace-modal__header"><div><span className="eyebrow"><Braces size={15} />{ui.booleanWorkspace}</span><h2>{ui.expressionHeading}</h2><p>{ui.expressionDescription}</p></div><button className="icon-button" onClick={() => setMode("builder")}><X size={19} /></button></div><div className="expression-grid"><div><label className="form-label">{t.expression}<textarea value={expression} onChange={(event) => { setExpression(event.target.value); setExpressionError(""); }} placeholder={t.expressionPrompt} /></label>{expressionError && <p className="inline-error"><Info size={15} />{expressionError}</p>}<div className="expression-actions"><button className="primary-button" onClick={generateFromExpression}><WandSparkles size={16} />{t.generate}</button><button className="secondary-button" onClick={() => { try { const parsed = parseBooleanExpression(expression); const rows = truthTableForAst(parsed.ast); navigator.clipboard.writeText(truthTableCsv(rows, parsed.outputName)); toast.success(t.copied); } catch (error) { setExpressionError(error instanceof Error ? error.message : ui.expressionError); } }}><Copy size={16} />{ui.copyTruth}</button></div></div><div className="expression-guide"><span className="section-kicker">{ui.supportedOperators}</span><div><code>AND · ∧ · *</code><code>OR · ∨ · +</code><code>NOT · ¬ · '</code><code>NAND · NOR · XOR · XNOR</code></div><div className="simplification-box"><span>{ui.basicSimplification}</span>{simplification.length ? simplification.map((step, index) => <p key={index}><Check size={14} />{step}</p>) : <p>{ui.simplificationEmpty}</p>}</div></div></div></section>}

      {(mode === "assistant" || mode === "homework") && <section className="workspace-modal assistant-modal"><div className="workspace-modal__header"><div><span className="eyebrow"><Bot size={15} />{isHomework ? ui.homeworkLabel : ui.assistantLabel}</span><h2>{isHomework ? ui.homeworkHeading : ui.assistantHeading}</h2><p>{isHomework ? ui.homeworkDescription : ui.assistantDescription}</p></div><button className="icon-button" onClick={() => setMode("builder")}><X size={19} /></button></div><div className="assistant-layout"><div className="assistant-input-card">{isHomework && <div className="homework-principle"><HelpCircle size={18} /><div><strong>{ui.guidedMode}</strong><span>{ui.guidedDescription}</span></div></div>}<label className="form-label">{isHomework ? ui.homeworkPrompt : t.question}<textarea value={aiPrompt} onChange={(event) => setAiPrompt(event.target.value)} placeholder={isHomework ? (locale === "ar" ? "صمم دائرة لها ثلاثة مدخلات ويكون Y=1 عندما يكون اثنان أو أكثر من المدخلات يساوي 1." : "Design a circuit with inputs A, B, C where Y is 1 when at least two inputs are 1.") : (locale === "ar" ? "صمم دائرة بثلاثة مدخلات؛ يكون الخرج 1 إذا كانت اثنتان أو أكثر من الإشارات 1." : "Design a circuit with three inputs. Output 1 when at least two inputs are 1.")} /></label><div className="prompt-suggestions"><button onClick={() => setAiPrompt(locale === "ar" ? "صمم دائرة يكون الخرج Y فيها 1 إذا كانت اثنتان على الأقل من A وB وC تساوي 1." : "Design a logic circuit where output Y is 1 when at least two of A, B, and C are 1.")}>{locale === "ar" ? "مصوّت الأغلبية" : "Majority voter"}</button><button onClick={() => setAiPrompt("صمم دائرة يكون خرجها 1 عندما يكون مدخلا A وB مختلفين.")}>XOR · عربي</button></div><button className="primary-button wide" onClick={requestAi} disabled={aiMutation.isPending}>{aiMutation.isPending ? <Sparkles className="spin" size={16} /> : <WandSparkles size={16} />}{isHomework ? ui.understandVerify : t.ask}</button></div><div className="assistant-result-card">{aiResult ? <><div className="ai-result-status"><Check size={16} /> {t.checksPassed}</div><h3>{aiResult.summary}</h3><div className="spec-row"><span>{ui.inputsLabel}</span><strong>{aiResult.inputs.join(", ")}</strong></div><div className="spec-row"><span>{ui.outputLabel}</span><strong>{aiResult.output}</strong></div><div className="spec-expression"><span>{ui.booleanExpression}</span><code>{aiResult.expression}</code></div><p>{aiResult.condition}</p><ol>{aiResult.explanation.map((step, index) => <li key={index}>{step}</li>)}</ol><div className="hero-actions" style={{ marginTop: 12 }}><button className="primary-button" onClick={() => setMode("schematic")}><Network size={16} />{locale === "ar" ? "العرض المنظم والشرح الحي (SOP/POS)" : "Organized Schematic & Live Guide"}</button><button className="secondary-button" onClick={() => setMode("builder")}><CircuitBoard size={16} />{ui.viewCircuit}</button></div></> : <div className="assistant-empty"><Bot size={34} /><h3>{isHomework ? ui.startRequirement : ui.verificationGuard}</h3><p>{isHomework ? ui.solverDescription : t.verification}</p><div><span>1</span> {ui.structuredSpec} <span>2</span> {ui.parserAst} <span>3</span> {ui.circuitCheck}</div></div>}</div></div></section>}

      {mode === "challenges" && (
        <section className="workspace-modal">
          <div className="workspace-modal__header">
            <div>
              <span className="eyebrow"><Trophy size={15} />{locale === "ar" ? "تحديات المنطق الرقمي · Gemini" : "DIGITAL LOGIC CHALLENGES · GEMINI"}</span>
              <h2>{locale === "ar" ? "اختبر مهاراتك وابنِ الدائرة بنفسك." : "Test your skills and build it yourself."}</h2>
              <p>{locale === "ar" ? "يولّد المساعد تحدياً عملياً حسب المستوى، ثم يقيّم دائرتك آلياً من 100 (80% دقة جدول الحقيقة + 20% كفاءة البوابات) ويشرح لك أول خطأ." : "Generate a practical challenge by difficulty, build it on the canvas, and get an automatic score out of 100 (80% truth-table accuracy + 20% gate efficiency) with guided tutor feedback."}</p>
            </div>
            <button className="icon-button" onClick={() => setMode("builder")}><X size={19} /></button>
          </div>
          <div className="challenges-grid">
            <div className="challenge-panel">
              <span className="section-kicker">{locale === "ar" ? "مستوى الصعوبة" : "DIFFICULTY LEVEL"}</span>
              <div className="difficulty-pills">
                {(["starter", "core", "advanced"] as const).map((level) => (
                  <button key={level} type="button" className={challengeDifficulty === level ? "is-active" : ""} onClick={() => setChallengeDifficulty(level)}>
                    {locale === "ar" ? ({ starter: "مبتدئ", core: "أساسي", advanced: "متقدم" }[level]) : ({ starter: "Starter", core: "Core", advanced: "Advanced" }[level])}
                  </button>
                ))}
              </div>
              <button type="button" className="primary-button wide" onClick={createNewChallenge} disabled={generateChallengeMutation.isPending}>
                {generateChallengeMutation.isPending ? <Sparkles className="spin" size={16} /> : <Sparkles size={16} />}
                {locale === "ar" ? "توليد تحدٍ جديد" : "Generate new challenge"}
              </button>
              <div className="challenge-stats-row">
                <div><span>{locale === "ar" ? "المحاولات" : "Attempts"}</span><strong>{challengeStats.attempts}</strong></div>
                <div><span>{locale === "ar" ? "المحلولة" : "Solved"}</span><strong>{challengeStats.solved}</strong></div>
                <div><span>{locale === "ar" ? "أفضل درجة" : "Best"}</span><strong>{challengeStats.best}</strong></div>
              </div>
            </div>
            <div className="challenge-result">
              {activeChallenge ? (
                <>
                  <div className="ai-result-status"><Trophy size={14} /> {activeChallenge.difficulty.toUpperCase()}</div>
                  <h3>{activeChallenge.title}</h3>
                  <p style={{ color: "#bcd4e2", fontSize: 12, lineHeight: 1.75 }}>{activeChallenge.statement}</p>
                  <div className="spec-row"><span>{locale === "ar" ? "المدخلات المطلوبة" : "Required inputs"}</span><strong>{activeChallenge.inputs.join(", ")}</strong></div>
                  <div className="spec-row"><span>{locale === "ar" ? "الخرج المطلوب" : "Target output"}</span><strong>{activeChallenge.output}</strong></div>
                  <div className="spec-row"><span>{locale === "ar" ? "الهدف التعليمي" : "Learning goal"}</span><strong>{activeChallenge.goal}</strong></div>
                  <div className="hero-actions" style={{ marginTop: 16 }}>
                    <button type="button" className="primary-button" onClick={startChallengeCanvas}><CircuitBoard size={16} />{locale === "ar" ? "ابدأ البناء على اللوحة" : "Start building on canvas"}</button>
                    <button type="button" className="secondary-button" onClick={gradeActiveChallenge} disabled={reviewChallengeMutation.isPending}><Check size={16} />{locale === "ar" ? "تقييم دائرتي الحالية" : "Grade current circuit"}</button>
                  </div>
                  {challengeResult && (
                    <div className={`score-banner ${challengeResult.feedback === "incorrect" ? "is-error" : ""}`}>
                      <div>
                        <span className="section-kicker">{challengeStatusCopy(challengeResult.feedback, locale)}</span>
                        <p style={{ margin: "4px 0 0", fontSize: 10, color: "#a5c0cf" }}>
                          {locale === "ar" ? `تطابق ${challengeResult.passedRows} من ${challengeResult.totalRows} حالة · الدقة ${challengeResult.accuracyScore}/80 · الكفاءة ${challengeResult.efficiencyScore}/20` : `Matched ${challengeResult.passedRows}/${challengeResult.totalRows} rows · Accuracy ${challengeResult.accuracyScore}/80 · Efficiency ${challengeResult.efficiencyScore}/20`}
                        </p>
                      </div>
                      <strong>{challengeResult.score}/100</strong>
                    </div>
                  )}
                  {challengeReview && (
                    <div className="tutor-review-box">
                      <h4><Lightbulb size={13} style={{ display: "inline", marginInlineEnd: 5 }} />{challengeReview.summary}</h4>
                      {challengeReview.explanation.map((line, i) => <p key={i}>• {line}</p>)}
                      <p style={{ color: "#78f0c5", marginTop: 8 }}><strong>{locale === "ar" ? "تلميح: " : "Hint: "}</strong>{challengeReview.hint}</p>
                    </div>
                  )}
                </>
              ) : (
                <div className="assistant-empty">
                  <Trophy size={34} />
                  <h3>{locale === "ar" ? "اختر المستوى وابدأ أول تحدٍ" : "Choose a difficulty and start a challenge"}</h3>
                  <p>{locale === "ar" ? "سيتم توليد مسألة منطقية جديدة عبر Google Gemini API مع تقييم محلي دقيق لجدول الحقيقة." : "Generate a fresh logic problem via Google Gemini API with deterministic local truth-table grading."}</p>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {mode === "checker" && <section className="workspace-modal checker-modal"><div className="workspace-modal__header"><div><span className="eyebrow"><ScanLine size={15} />{ui.behavioralVerification}</span><h2>{ui.checkerHeading}</h2><p>{ui.checkerDescription}</p></div><button className="icon-button" onClick={() => setMode("builder")}><X size={19} /></button></div><div className="checker-grid"><div className="checker-input"><label className="form-label">{ui.expectedExpression}<input value={expectedExpression} onChange={(event) => { setExpectedExpression(event.target.value); setVerification(null); }} placeholder={t.expectedPrompt} /></label><button className="primary-button wide" onClick={checkCircuit}><ScanLine size={16} />{t.check}</button><div className="hint-card"><Lightbulb size={18} /><div><strong>{t.hints}</strong><p>1. {ui.hintOne}</p><p>2. {ui.hintTwo}</p><p>3. {ui.hintThree}</p></div></div></div><div className={`verification-result ${verification?.equal ? "is-success" : verification ? "is-error" : ""}`}>{verification ? <><div className="result-icon">{verification.equal ? <Check size={28} /> : <Info size={28} />}</div><h3>{verification.equal ? ui.correctCircuit : ui.reviseCircuit}</h3><p>{verification.message}</p>{verification.mismatch && <div className="mismatch-row">{Object.entries(verification.mismatch.inputs).map(([key, value]) => <span key={key}>{key} = <b>{value}</b></span>)}<span>{locale === "ar" ? "المتوقع Y =" : "Expected Y ="} <b>{verification.mismatch.output}</b></span></div>}</> : <><ScanLine size={33} /><h3>{ui.readyCompare}</h3><p>{ui.readyCompareDescription}</p></>}</div></div></section>}

      {showProjectPanel && <aside className="projects-popover"><div className="projects-popover__header"><div><span className="section-kicker">{t.projects}</span><strong>{t.recentProjects}</strong></div><button className="icon-button small" onClick={() => setShowProjectPanel(false)}><X size={16} /></button></div><button className="project-action" onClick={newProject}><Plus size={16} />{t.createProject}</button><button className="project-action" onClick={duplicateActiveProject}><Copy size={16} />{ui.duplicate}</button><button className="project-action" onClick={() => importRef.current?.click()}><Upload size={16} />{t.import}</button><input ref={importRef} type="file" accept="application/json,.json" hidden onChange={importJson} />{projects.length ? <div className="project-list">{projects.map((project) => <div key={project.id} className="project-list__item"><button onClick={() => loadProject(project)}><span><CircuitBoard size={16} /></span><div><strong>{project.name}</strong><small>{new Date(project.updatedAt).toLocaleDateString(locale === "ar" ? "ar" : "en")}</small></div><ChevronDown size={15} /></button><button className="project-rename" aria-label={`${ui.renameProject} ${project.name}`} onClick={() => renameProject(project)}><SaveAll size={13} /></button><button className="project-remove" aria-label={`${t.delete} ${project.name}`} onClick={() => removeProject(project.id)}><Trash2 size={13} /></button></div>)}</div> : <div className="no-projects"><FolderOpen size={23} /><p>{ui.noProjects}</p><small>{ui.autosaveBrowser}</small></div>}</aside>}
      {showTutorial && <div className="tutorial-overlay" role="dialog" aria-modal="true" aria-label="LogicLab tutorial"><section className="tutorial-card"><span className="eyebrow"><Sparkles size={15} />{locale === "ar" ? "دليل البداية" : "FIRST-RUN GUIDE"}</span><h2>{locale === "ar" ? "ابنِ دائرةً صغيرة خلال دقيقة." : "Build your first live circuit in one minute."}</h2><p>{locale === "ar" ? "المحاكاة محلية؛ لذلك ستتغير الإشارات ونتائجها فورًا عند تبديل المدخلات." : "Simulation runs in your browser, so changing an input immediately updates every valid signal."}</p><div className="tutorial-steps"><div><span>1</span><p><b>{locale === "ar" ? "أضف مكونًا" : "Add a component"}</b>{locale === "ar" ? "اختر بوابة من المكتبة أو اسحبها إلى الشبكة." : "Choose a gate from the library or drag it onto the grid."}</p></div><div><span>2</span><p><b>{locale === "ar" ? "صل المنافذ" : "Connect ports"}</b>{locale === "ar" ? "اسحب سلكًا من خرج أخضر إلى مدخل متاح." : "Draw a wire from a green output to an available input."}</p></div><div><span>3</span><p><b>{locale === "ar" ? "اختبر السلوك" : "Test behavior"}</b>{locale === "ar" ? "انقر مرتين على مدخل أو مفتاح، ثم راقب حالتي مرتفع ومنخفض (HIGH / LOW)." : "Double-click an Input or Switch, then inspect HIGH and LOW."}</p></div></div><div className="tutorial-actions"><button className="secondary-button" onClick={closeTutorial}>{locale === "ar" ? "تخطي" : "Skip"}</button><button className="primary-button" onClick={() => { closeTutorial(); setMode("builder"); }}><CircuitBoard size={16} />{locale === "ar" ? "ابدأ البناء" : "Start building"}</button></div></section></div>}
      <div className="statusbar"><span><span className="status-dot" />{isRunning ? ui.statusActive : ui.statusPaused}</span><span>{stats.components} {ui.components} · {stats.wires} {ui.wires} · {stats.inputs} {ui.inputs}</span><span>{COPYRIGHT_NOTICE} · {ui.autosave} <Check size={13} /></span></div>
    </main>
  );
}
