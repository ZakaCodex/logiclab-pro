import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import { Activity, Cpu, Lightbulb, Power, Radio } from "lucide-react";
import type { CircuitNodeData, GateType, LedColor, Signal } from "@/lib/logic";
import { gateInputCount, gateMeta } from "@/lib/logic";

export type LogicCircuitRenderData = CircuitNodeData & {
  inputs?: Signal[];
  outputs?: Signal[];
  output?: Signal;
  debug?: boolean;
  locale?: "en" | "ar";
  descriptionText?: string;
  onToggle?: (id: string) => void;
};

type RenderNode = Node<LogicCircuitRenderData, "logic">;

const LED_COLORS: Record<LedColor, { hex: string; glow: string }> = {
  teal: { hex: "#48d8b0", glow: "rgba(72, 216, 176, 0.9)" },
  red: { hex: "#ff5c72", glow: "rgba(255, 92, 114, 0.9)" },
  amber: { hex: "#ffd46d", glow: "rgba(255, 212, 109, 0.95)" },
  cyan: { hex: "#63dff0", glow: "rgba(99, 223, 240, 0.9)" },
  purple: { hex: "#c084fc", glow: "rgba(192, 132, 252, 0.9)" },
};

// 7-segment bitmask: [a, b, c, d, e, f, g]
const SEVEN_SEG_MAP: Record<number, [number, number, number, number, number, number, number]> = {
  0: [1, 1, 1, 1, 1, 1, 0],
  1: [0, 1, 1, 0, 0, 0, 0],
  2: [1, 1, 0, 1, 1, 0, 1],
  3: [1, 1, 1, 1, 0, 0, 1],
  4: [0, 1, 1, 0, 0, 1, 1],
  5: [1, 0, 1, 1, 0, 1, 1],
  6: [1, 0, 1, 1, 1, 1, 1],
  7: [1, 1, 1, 0, 0, 0, 0],
  8: [1, 1, 1, 1, 1, 1, 1],
  9: [1, 1, 1, 1, 0, 1, 1],
  10: [1, 1, 1, 0, 1, 1, 1], // A
  11: [0, 0, 1, 1, 1, 1, 1], // b
  12: [1, 0, 0, 1, 1, 1, 0], // C
  13: [0, 1, 1, 1, 1, 0, 1], // d
  14: [1, 0, 0, 1, 1, 1, 1], // E
  15: [1, 0, 0, 0, 1, 1, 1], // F
};

function GateSvgSymbol({ type, active }: { type: GateType; active: boolean }) {
  const stroke = active ? "#48d8b0" : "#75d9f7";
  if (type === "AND" || type === "NAND") {
    return (
      <svg viewBox="0 0 64 42" width="34" height="24" aria-hidden="true">
        <path d="M8 6h18c12 0 20 6.5 20 15s-8 15-20 15H8z" fill="none" stroke={stroke} strokeWidth="2.8" />
        {type === "NAND" && <circle cx="51" cy="21" r="4" fill="none" stroke={stroke} strokeWidth="2.6" />}
      </svg>
    );
  }
  if (type === "OR" || type === "NOR" || type === "XOR" || type === "XNOR") {
    return (
      <svg viewBox="0 0 68 42" width="34" height="24" aria-hidden="true">
        {(type === "XOR" || type === "XNOR") && (
          <path d="M5 7c7 8 7 20 0 28" fill="none" stroke={stroke} strokeWidth="2.6" />
        )}
        <path d="M11 6c12 1 23 6 35 15-12 9-23 14-35 15 7-9 7-21 0-30z" fill="none" stroke={stroke} strokeWidth="2.8" />
        {(type === "NOR" || type === "XNOR") && <circle cx="51" cy="21" r="4" fill="none" stroke={stroke} strokeWidth="2.6" />}
      </svg>
    );
  }
  if (type === "NOT") {
    return (
      <svg viewBox="0 0 64 42" width="34" height="24" aria-hidden="true">
        <path d="M10 6 L45 21 L10 36 Z" fill="none" stroke={stroke} strokeWidth="2.8" />
        <circle cx="51" cy="21" r="4" fill="none" stroke={stroke} strokeWidth="2.6" />
      </svg>
    );
  }
  return <Cpu size={20} strokeWidth={1.8} />;
}

function SevenSegmentDisplay({ value }: { value: number }) {
  const segs = SEVEN_SEG_MAP[value & 15] ?? SEVEN_SEG_MAP[0]!;
  const on = "#48d8b0";
  const off = "#142c3b";
  return (
    <svg viewBox="0 0 44 64" width="34" height="50" aria-label={`Hex ${value.toString(16).toUpperCase()}`}>
      <rect x="8" y="4" width="28" height="5" rx="2.5" fill={segs[0] ? on : off} />
      <rect x="35" y="9" width="5" height="20" rx="2.5" fill={segs[1] ? on : off} />
      <rect x="35" y="34" width="5" height="20" rx="2.5" fill={segs[2] ? on : off} />
      <rect x="8" y="54" width="28" height="5" rx="2.5" fill={segs[3] ? on : off} />
      <rect x="4" y="34" width="5" height="20" rx="2.5" fill={segs[4] ? on : off} />
      <rect x="4" y="9" width="5" height="20" rx="2.5" fill={segs[5] ? on : off} />
      <rect x="8" y="29" width="28" height="5" rx="2.5" fill={segs[6] ? on : off} />
    </svg>
  );
}

export default function LogicCircuitNode({ id, data, selected }: NodeProps<RenderNode>) {
  const meta = gateMeta(data.gateType);
  const isInteractiveInput = data.gateType === "INPUT" || data.gateType === "SWITCH";
  const isClock = data.gateType === "CLOCK";
  const isLed = data.gateType === "LED";
  const isHex = data.gateType === "HEX_DISPLAY";
  const isAdvanced = meta.category === "advanced";

  const inputCount = gateInputCount({ data });
  const outputCount = meta.outputs;
  const inputLabels = data.gateType === "CUSTOM_IC" && data.customIc ? data.customIc.inputNames : meta.inputLabels;
  const outputLabels = data.gateType === "CUSTOM_IC" && data.customIc ? [data.customIc.outputName] : meta.outputLabels;

  const primaryVal = data.output ?? data.inputs?.[0] ?? null;
  const high = primaryVal === 1;
  const ledPalette = LED_COLORS[data.ledColor ?? "amber"];

  const hexValue = isHex
    ? ((data.inputs?.[0] === 1 ? 8 : 0) +
        (data.inputs?.[1] === 1 ? 4 : 0) +
        (data.inputs?.[2] === 1 ? 2 : 0) +
        (data.inputs?.[3] === 1 ? 1 : 0))
    : 0;

  const signal = (value: Signal) =>
    value === null
      ? "—"
      : value === 1
        ? data.locale === "ar"
          ? "1 · مرتفع"
          : "1 · HIGH"
        : data.locale === "ar"
          ? "0 · منخفض"
          : "0 · LOW";

  return (
    <article
      className={`logic-node ${selected ? "logic-node--selected" : ""} ${high ? "logic-node--high" : "logic-node--low"} ${isInteractiveInput ? "logic-node--switch" : ""} ${isAdvanced ? "logic-node--ic" : ""}`}
      style={{ minHeight: Math.max(104, Math.max(inputCount, outputCount) * 30 + 36) }}
      onDoubleClick={() => isInteractiveInput && data.onToggle?.(id)}
      aria-label={`${data.label}, ${data.gateType}, ${signal(primaryVal)}`}
    >
      {Array.from({ length: inputCount }).map((_, index) => {
        const topPct = ((index + 1) / (inputCount + 1)) * 100;
        return (
          <div key={`in-wrap-${index}`}>
            <Handle
              id={`in-${index}`}
              type="target"
              position={Position.Left}
              style={{ top: `${topPct}%` }}
              className="logic-handle logic-handle--input"
            />
            {inputLabels?.[index] && (
              <span className="port-tag port-tag--left" style={{ top: `${topPct}%` }}>
                {inputLabels[index]}
              </span>
            )}
          </div>
        );
      })}

      <div className="logic-node__topline">
        <span className="logic-node__kind">
          {isClock ? `CLK · ${data.freqHz ?? 1}Hz` : data.gateType.replace("_", " ")}
        </span>
        <span className={`logic-node__signal ${high ? "is-high" : "is-low"}`}>
          {isHex ? `0x${hexValue.toString(16).toUpperCase()}` : signal(primaryVal)}
        </span>
      </div>

      <div className="logic-node__content">
        {isHex ? (
          <div className="hex-display-box">
            <SevenSegmentDisplay value={hexValue} />
          </div>
        ) : (
          <div className={`logic-node__glyph logic-node__glyph--${data.gateType.toLowerCase()}`}>
            {isLed ? (
              <Lightbulb
                size={26}
                strokeWidth={1.9}
                style={high ? { color: ledPalette.hex, filter: `drop-shadow(0 0 8px ${ledPalette.glow})` } : undefined}
              />
            ) : isInteractiveInput ? (
              <Power size={24} strokeWidth={1.8} />
            ) : isClock ? (
              <Activity size={23} strokeWidth={1.9} />
            ) : (
              <GateSvgSymbol type={data.gateType} active={high} />
            )}
          </div>
        )}
        <div className="logic-node__labelgroup">
          <strong>{data.label}</strong>
          <span>
            {isInteractiveInput
              ? data.locale === "ar"
                ? "انقر مرتين للتبديل"
                : "Double click to toggle"
              : isClock
                ? data.locale === "ar"
                  ? "مولّد نبضات حي"
                  : "Live clock pulse"
                : (data.descriptionText ?? meta.description)}
          </span>
        </div>
      </div>

      {data.debug && !isInteractiveInput && (
        <div className="logic-node__debug">
          {inputCount ? data.inputs?.map((value, index) => <span key={index}>I{index + 1}:{value ?? "?"}</span>) : null}
          {outputCount ? <span>O:{data.output ?? "?"}</span> : null}
        </div>
      )}

      {isLed && (
        <Radio
          className={`logic-node__led ${high ? "is-lit" : ""}`}
          style={high ? { color: ledPalette.hex, filter: `drop-shadow(0 0 7px ${ledPalette.glow})` } : undefined}
          size={14}
          aria-hidden="true"
        />
      )}

      {Array.from({ length: outputCount }).map((_, index) => {
        const topPct = ((index + 1) / (outputCount + 1)) * 100;
        return (
          <div key={`out-wrap-${index}`}>
            <Handle
              id={`out-${index}`}
              type="source"
              position={Position.Right}
              style={{ top: `${topPct}%` }}
              className="logic-handle logic-handle--output"
            />
            {outputLabels?.[index] && (
              <span className="port-tag port-tag--right" style={{ top: `${topPct}%` }}>
                {outputLabels[index]}
              </span>
            )}
          </div>
        );
      })}
    </article>
  );
}
