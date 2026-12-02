import { useEffect, useMemo, useRef, useState } from "react";
import { Download, Pause, Play, Sparkles } from "lucide-react";
import { toast } from "sonner";
import type { Bit, TruthRow } from "@/lib/logic";

type CanonicalForm = "POS" | "SOP";

interface TermSpec {
  id: string;
  row: number;
  label: string;
  rails: string[];
}

interface OrganizedSchematicViewProps {
  truthRows: TruthRow[];
  outputName: string;
  projectName: string;
  locale: "ar" | "en";
  onApplyRow?: (row: TruthRow) => void;
}

export default function OrganizedSchematicView({
  truthRows,
  outputName,
  projectName,
  locale,
  onApplyRow,
}: OrganizedSchematicViewProps) {
  const isAr = locale === "ar";
  const [form, setForm] = useState<CanonicalForm>("POS");
  const [highlightedIdx, setHighlightedIdx] = useState<number | null>(null);
  const [autoPlay, setAutoPlay] = useState(false);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const variables = useMemo(() => {
    if (!truthRows.length) return [];
    return Object.keys(truthRows[0]!.inputs);
  }, [truthRows]);

  const [inputBits, setInputBits] = useState<Record<string, Bit>>({});

  // Keep inputBits synced with current circuit variables
  useEffect(() => {
    setInputBits((prev) => {
      const next: Record<string, Bit> = {};
      variables.forEach((v) => {
        next[v] = prev[v] ?? 0;
      });
      return next;
    });
    setHighlightedIdx(null);
    setAutoPlay(false);
  }, [variables.join("|")]);

  const totalRows = truthRows.length;
  const currentRowIndex = useMemo(() => {
    return variables.reduce((acc, v) => (acc << 1) | (inputBits[v] ?? 0), 0);
  }, [variables, inputBits]);

  // Auto-play timer stepping through all rows
  useEffect(() => {
    if (!autoPlay || !totalRows) return;
    const timer = window.setInterval(() => {
      setInputBits((prev) => {
        const cur = variables.reduce((acc, v) => (acc << 1) | (prev[v] ?? 0), 0);
        const nextRow = (cur + 1) % totalRows;
        const next: Record<string, Bit> = {};
        variables.forEach((v, idx) => {
          next[v] = ((nextRow >> (variables.length - 1 - idx)) & 1) as Bit;
        });
        return next;
      });
    }, 1200);
    return () => window.clearInterval(timer);
  }, [autoPlay, totalRows, variables]);

  // Compute canonical POS (Maxterms) and SOP (Minterms) from truthRows
  const canonical = useMemo(() => {
    const maxterms: TermSpec[] = [];
    const minterms: TermSpec[] = [];
    truthRows.forEach((row, r) => {
      const out = row.output === 1 ? 1 : 0;
      if (out === 0) {
        const rails = variables.map((v) => (row.inputs[v] === 1 ? `${v}_` : v));
        const label = variables.map((v) => (row.inputs[v] === 1 ? `${v}'` : v)).join(" + ");
        maxterms.push({ id: `M${r}`, row: r, label, rails });
      } else {
        const rails = variables.map((v) => (row.inputs[v] === 0 ? `${v}_` : v));
        const label = variables.map((v) => (row.inputs[v] === 0 ? `${v}'` : v)).join("·");
        minterms.push({ id: `m${r}`, row: r, label, rails });
      }
    });
    const posNotation = `${outputName} = Π(${maxterms.map((m) => m.row).join(", ")})`;
    const sopNotation = `${outputName} = Σ(${minterms.map((m) => m.row).join(", ")})`;
    const posEq = maxterms.length
      ? `${outputName} = ${maxterms.map((m) => `(${m.label.replace(/\s+/g, "")})`).join("")}`
      : `${outputName} = 1`;
    const sopEq = minterms.length
      ? `${outputName} = ${minterms.map((m) => `(${m.label})`).join(" + ")}`
      : `${outputName} = 0`;
    return { maxterms, minterms, posNotation, sopNotation, posEq, sopEq };
  }, [truthRows, variables, outputName]);

  const terms = form === "POS" ? canonical.maxterms : canonical.minterms;
  const notation = form === "POS" ? canonical.posNotation : canonical.sopNotation;
  const equationText = form === "POS" ? canonical.posEq : canonical.sopEq;

  // Evaluate rails and each gate for current inputBits
  const evaluation = useMemo(() => {
    const railVals: Record<string, Bit> = {};
    variables.forEach((v) => {
      const bit = inputBits[v] ?? 0;
      railVals[v] = bit;
      railVals[`${v}_`] = bit === 1 ? 0 : 1;
    });

    const gateResults = terms.map((term) => {
      const inVals = term.rails.map((rk) => railVals[rk] ?? 0);
      const out: Bit =
        form === "POS"
          ? inVals.some((b) => b === 1)
            ? 1
            : 0
          : inVals.every((b) => b === 1)
            ? 1
            : 0;
      return { ...term, inVals, out };
    });

    const finalOut: Bit =
      terms.length === 0
        ? form === "POS"
          ? 1
          : 0
        : form === "POS"
          ? gateResults.every((g) => g.out === 1)
            ? 1
            : 0
          : gateResults.some((g) => g.out === 1)
            ? 1
            : 0;

    return { railVals, gateResults, finalOut };
  }, [variables, inputBits, terms, form]);

  function toggleVar(v: string) {
    setAutoPlay(false);
    setInputBits((prev) => ({ ...prev, [v]: prev[v] === 1 ? 0 : 1 }));
  }

  function jumpToRow(r: number) {
    setAutoPlay(false);
    const next: Record<string, Bit> = {};
    variables.forEach((v, idx) => {
      next[v] = ((r >> (variables.length - 1 - idx)) & 1) as Bit;
    });
    setInputBits(next);
    if (onApplyRow && truthRows[r]) onApplyRow(truthRows[r]!);
  }

  // Geometry for SVG (adapts cleanly for 1..4 variables and up to 16 gates)
  const numVars = variables.length;
  const numGates = evaluation.gateResults.length;
  const railPairSpacing = numVars <= 3 ? 125 : 96;
  const railCompOffset = numVars <= 3 ? 55 : 44;
  const firstRailX = 86;
  const lastRailX = firstRailX + Math.max(0, numVars - 1) * railPairSpacing + railCompOffset;
  const orX = Math.max(490, lastRailX + 115);
  const channelBaseX = orX + 125;
  const channelSpread = Math.min(120, Math.max(48, numGates * 14));
  const andX = channelBaseX + channelSpread + 42;
  const ledX = andX + 200;
  const svgW = Math.max(1120, ledX + 120);

  const gateStepY = numGates <= 5 ? 92 : numGates <= 8 ? 72 : 58;
  const gateStartY = 232;
  const gateSpanH = Math.max(1, numGates) * gateStepY;
  const svgH = Math.max(660, gateStartY + gateSpanH + 90);
  const finalGateCenterY =
    numGates > 0 ? gateStartY + ((numGates - 1) * gateStepY) / 2 : 360;
  const railBottomY =
    numGates > 0 ? gateStartY + (numGates - 1) * gateStepY + 34 : 460;

  const railList = useMemo(() => {
    const list: Array<{ key: string; label: string; x: number; inverted: boolean }> = [];
    variables.forEach((v, idx) => {
      const xTrue = firstRailX + idx * railPairSpacing;
      list.push({ key: v, label: v, x: xTrue, inverted: false });
      list.push({ key: `${v}_`, label: `${v}'`, x: xTrue + railCompOffset, inverted: true });
    });
    return list;
  }, [variables, firstRailX, railPairSpacing, railCompOffset]);

  const railMap = useMemo(
    () => Object.fromEntries(railList.map((r) => [r.key, r])),
    [railList],
  );

  // Export clean SVG / 2x PNG
  function serializeSvg(): string | null {
    const el = svgRef.current;
    if (!el) return null;
    const clone = el.cloneNode(true) as SVGSVGElement;
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    clone.setAttribute("width", String(svgW));
    clone.setAttribute("height", String(svgH));
    return new XMLSerializer().serializeToString(clone);
  }

  function downloadSVG() {
    setHighlightedIdx(null);
    setTimeout(() => {
      const svgStr = serializeSvg();
      if (!svgStr) return;
      const blob = new Blob([svgStr], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${projectName.replace(/\s+/g, "_")}_${form}.svg`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(isAr ? "تم تحميل الرسم كملف SVG بنجاح" : "Downloaded schematic as SVG");
    }, 30);
  }

  function downloadPNG() {
    setHighlightedIdx(null);
    setTimeout(() => {
      const svgStr = serializeSvg();
      if (!svgStr) return;
      const svgUrl = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svgStr);
      const img = new Image();
      img.onload = () => {
        const scale = 2;
        const canvas = document.createElement("canvas");
        canvas.width = svgW * scale;
        canvas.height = svgH * scale;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.fillStyle = "#0b1120";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.scale(scale, scale);
        ctx.drawImage(img, 0, 0, svgW, svgH);
        const a = document.createElement("a");
        a.href = canvas.toDataURL("image/png");
        a.download = `${projectName.replace(/\s+/g, "_")}_${form}_2x.png`;
        a.click();
        toast.success(isAr ? "تم تحميل الصورة عالية الدقة (PNG 2x) بنجاح" : "Downloaded 2x PNG schematic");
      };
      img.src = svgUrl;
    }, 30);
  }

  if (!truthRows.length || variables.length === 0 || variables.length > 4) {
    return (
      <div className="org-empty-card">
        <Sparkles size={32} />
        <h3>
          {isAr
            ? "العرض التعليمي المنظم (SOP / POS)"
            : "Organized Schematic View (SOP / POS)"}
        </h3>
        <p>
          {isAr
            ? "يتطلب هذا العرض دائرة تحتوي على 1 إلى 4 مدخلات ومخرج واحد على الأقل (مثل الدوائر الناتجة من مساعد الذكاء الاصطناعي أو المعادلات المنطقية)."
            : "This view requires a circuit with 1 to 4 inputs and at least one output (e.g., from the AI Solver, Boolean Expression, or Canvas)."}
        </p>
      </div>
    );
  }

  const C_BG = "#0b1120";
  const C_HIGH = "#10b981";
  const C_HIGH_GLOW = "#34d399";
  const C_LOW = "#475569";
  const C_WARN = "#f43f5e";
  const C_GATE_FILL = "#1e293b";
  const C_GATE_STRK = "#64748b";
  const FONT_MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  const wireColor = (v: Bit) => (v === 1 ? C_HIGH_GLOW : C_LOW);

  const activeZeroGates = evaluation.gateResults.filter((g) => g.out === 0);
  const activeOneGates = evaluation.gateResults.filter((g) => g.out === 1);
  const binStr = variables.map((v) => inputBits[v] ?? 0).join("");
  const finalGateHalfH = Math.max(48, Math.min(86, numGates * 12 + 16));

  return (
    <div className="org-shell">
      {/* Top Action Strip */}
      <div className="org-toolbar">
        <div className="org-toggle-group">
          <button
            type="button"
            className={form === "POS" ? "is-active" : ""}
            onClick={() => {
              setForm("POS");
              setHighlightedIdx(null);
            }}
          >
            {isAr ? "صيغة POS" : "POS Form"} · {canonical.posNotation}
          </button>
          <button
            type="button"
            className={form === "SOP" ? "is-active" : ""}
            onClick={() => {
              setForm("SOP");
              setHighlightedIdx(null);
            }}
          >
            {isAr ? "صيغة SOP" : "SOP Form"} · {canonical.sopNotation}
          </button>
        </div>

        <div className="org-actions">
          <button
            type="button"
            className={`secondary-button ${autoPlay ? "org-autoplay-on" : ""}`}
            onClick={() => setAutoPlay((p) => !p)}
          >
            {autoPlay ? <Pause size={14} /> : <Play size={14} />}
            {autoPlay
              ? isAr
                ? "إيقاف العرض"
                : "Pause"
              : isAr
                ? "عرض تلقائي"
                : "Auto-play"}
          </button>
          <button type="button" className="primary-button" onClick={downloadPNG}>
            <Download size={14} />
            {isAr ? "تحميل PNG" : "Download PNG"}
          </button>
          <button type="button" className="secondary-button" onClick={downloadSVG}>
            <Download size={14} />
            {isAr ? "تحميل SVG" : "Download SVG"}
          </button>
        </div>
      </div>

      {/* Quick Interactive Control Bar */}
      <div className="org-control-bar">
        <div className="org-inputs-row">
          <span className="org-control-label">
            {isAr ? "تحكم سريع بالمدخلات:" : "Quick input controls:"}
          </span>
          {variables.map((v) => {
            const bit = inputBits[v] ?? 0;
            return (
              <button
                key={v}
                type="button"
                onClick={() => toggleVar(v)}
                className={`org-input-btn ${bit === 1 ? "is-high" : ""}`}
              >
                <span>{v}</span>
                <b>{bit}</b>
              </button>
            );
          })}
        </div>

        <div className="org-status-row">
          <span className="org-legend-dot">
            <i className="is-high" /> {isAr ? "سلك نشط (1)" : "Active (1)"}
          </span>
          <span className="org-legend-dot">
            <i /> {isAr ? "سلك خامل (0)" : "Idle (0)"}
          </span>
          <div className={`org-output-pill ${evaluation.finalOut === 1 ? "is-high" : "is-low"}`}>
            <span>{isAr ? `المخرج ${outputName}:` : `Output ${outputName}:`}</span>
            <strong>
              {evaluation.finalOut === 1
                ? isAr
                  ? "1 (مضيء - HIGH)"
                  : "1 (HIGH)"
                : isAr
                  ? "0 (مطفأ - LOW)"
                  : "0 (LOW)"}
            </strong>
          </div>
        </div>
      </div>

      {/* Crisp Zero-Crossing Vertical-Bus SVG Container */}
      <div className="org-svg-card">
        <div className="org-svg-header">
          <span>
            {isAr
              ? "الرسم الهندسي للدائرة (انقر على مفاتيح المدخلات لتغييرها، أو مرّر الماوس على أي بوابة لتتبع أسلاكها)"
              : "Engineering schematic (click input switches to toggle, or hover any gate to trace its wires)"}
          </span>
          <small>
            {isAr
              ? "توزيع القضبان العمودية يمنع تداخل الأسلاك تماماً"
              : "Vertical bus rails eliminate wire clutter"}
          </small>
        </div>

        <div className="org-svg-viewport">
          <svg
            ref={svgRef}
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="org-svg"
            direction="ltr"
          >
            <defs>
              <filter id="org-glow-green" x="-40%" y="-40%" width="180%" height="180%">
                <feGaussianBlur stdDeviation="4" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
              <filter id="org-glow-led" x="-60%" y="-60%" width="220%" height="220%">
                <feGaussianBlur stdDeviation="10" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
              <radialGradient id="org-led-on" cx="35%" cy="35%" r="65%">
                <stop offset="0%" stopColor="#a7f3d0" />
                <stop offset="50%" stopColor="#10b981" />
                <stop offset="100%" stopColor="#047857" />
              </radialGradient>
              <radialGradient id="org-led-off" cx="35%" cy="35%" r="65%">
                <stop offset="0%" stopColor="#334155" />
                <stop offset="100%" stopColor="#0f172a" />
              </radialGradient>
            </defs>

            <rect x="0" y="0" width={svgW} height={svgH} rx="16" fill={C_BG} />

            {/* Header Banner inside SVG */}
            <rect x="20" y="14" width={svgW - 40} height="44" rx="10" fill="#0f172a" stroke="#1e293b" strokeWidth="1.5" />
            <text x="38" y="42" fill={C_HIGH_GLOW} fontFamily={FONT_MONO} fontSize="15" fontWeight="700">
              {notation}
            </text>
            <text x="260" y="41" fill="#cbd5e1" fontFamily={FONT_MONO} fontSize="13">
              {equationText.length > 68 ? equationText.slice(0, 68) + "…" : equationText}
            </text>
            <text x={svgW - 38} y="41" textAnchor="end" fill="#94a3b8" fontFamily={FONT_MONO} fontSize="13" fontWeight="700">
              {variables.map((v) => `${v}=${inputBits[v] ?? 0}`).join("  ")}  →  {outputName}={evaluation.finalOut}
            </text>

            {/* Input Switches & Downward NOT Gates */}
            {variables.map((v, idx) => {
              const xTrue = firstRailX + idx * railPairSpacing;
              const xComp = xTrue + railCompOffset;
              const vTrue = evaluation.railVals[v] ?? 0;
              const vComp = evaluation.railVals[`${v}_`] ?? 1;
              const cTrue = wireColor(vTrue);
              const cComp = wireColor(vComp);
              const swX = xTrue - 28;
              const swY = 72;
              return (
                <g key={`sw-${v}`}>
                  <g style={{ cursor: "pointer" }} onClick={() => toggleVar(v)}>
                    <rect
                      x={swX}
                      y={swY}
                      width="56"
                      height="36"
                      rx="8"
                      fill={vTrue ? "#064e3b" : C_GATE_FILL}
                      stroke={vTrue ? C_HIGH_GLOW : "#475569"}
                      strokeWidth="2"
                    />
                    <text x={xTrue - 10} y={swY + 23} textAnchor="middle" fill="#f1f5f9" fontFamily={FONT_MONO} fontSize="14" fontWeight="700">
                      {v}
                    </text>
                    <rect x={xTrue + 4} y={swY + 6} width="20" height="24" rx="5" fill={vTrue ? C_HIGH : "#334155"} />
                    <text x={xTrue + 14} y={swY + 23} textAnchor="middle" fill={vTrue ? "#022c22" : "#cbd5e1"} fontFamily={FONT_MONO} fontSize="13" fontWeight="800">
                      {vTrue}
                    </text>
                  </g>
                  <line x1={xTrue} y1="108" x2={xTrue} y2="174" stroke={cTrue} strokeWidth="2.5" />
                  <circle cx={xTrue} cy="122" r="3.5" fill={cTrue} />
                  <polyline points={`${xTrue},122 ${xComp},122 ${xComp},132`} fill="none" stroke={cTrue} strokeWidth="2.2" />
                  <polygon
                    points={`${xComp - 11},132 ${xComp + 11},132 ${xComp},152`}
                    fill={C_GATE_FILL}
                    stroke={C_GATE_STRK}
                    strokeWidth="1.8"
                  />
                  <circle cx={xComp} cy="156" r="4" fill={C_BG} stroke={cComp} strokeWidth="2" />
                  <line x1={xComp} y1="160" x2={xComp} y2="174" stroke={cComp} strokeWidth="2.5" />
                </g>
              );
            })}

            {/* Vertical Bus Rails */}
            {railList.map((rail) => {
              const v = evaluation.railVals[rail.key] ?? 0;
              const col = wireColor(v);
              return (
                <g key={`rail-${rail.key}`}>
                  <line
                    x1={rail.x}
                    y1="196"
                    x2={rail.x}
                    y2={railBottomY}
                    stroke={col}
                    strokeWidth={v ? 2.6 : 2}
                    opacity={highlightedIdx !== null ? 0.45 : 1}
                  />
                  <rect
                    x={rail.x - 16}
                    y="174"
                    width="32"
                    height="22"
                    rx="6"
                    fill={v ? "#064e3b" : C_GATE_FILL}
                    stroke={v ? C_HIGH_GLOW : "#475569"}
                    strokeWidth="1.5"
                  />
                  <text
                    x={rail.x}
                    y="189"
                    textAnchor="middle"
                    fill={v ? "#a7f3d0" : "#cbd5e1"}
                    fontFamily={FONT_MONO}
                    fontSize="12"
                    fontWeight="700"
                  >
                    {rail.label}
                  </text>
                </g>
              );
            })}

            {/* First-Level Gates (OR for POS, AND for SOP) */}
            {evaluation.gateResults.map((g, idx) => {
              const gy = gateStartY + idx * gateStepY;
              const isHl = highlightedIdx === idx;
              const dimOpacity = highlightedIdx !== null && !isHl ? 0.25 : 1;
              const outCol =
                form === "POS"
                  ? g.out === 1
                    ? C_HIGH_GLOW
                    : C_WARN
                  : g.out === 1
                    ? C_HIGH_GLOW
                    : C_LOW;

              const mid = (numGates - 1) / 2;
              const distFromCenter = Math.abs(idx - mid);
              const maxDist = Math.max(1, mid);
              const chX = channelBaseX + Math.round((1 - distFromCenter / (maxDist + 0.5)) * channelSpread);
              const targetY =
                numGates === 1
                  ? finalGateCenterY
                  : finalGateCenterY - finalGateHalfH + 14 + (idx / (numGates - 1)) * (finalGateHalfH * 2 - 28);

              const spreadY = numVars <= 2 ? 22 : numVars === 3 ? 32 : 38;
              return (
                <g
                  key={g.id}
                  style={{ cursor: "pointer", transition: "opacity 0.2s ease" }}
                  opacity={dimOpacity}
                  onMouseEnter={() => setHighlightedIdx(idx)}
                  onMouseLeave={() => setHighlightedIdx(null)}
                  onClick={() => setHighlightedIdx((c) => (c === idx ? null : idx))}
                >
                  {/* Horizontal Input Wires from Vertical Rails */}
                  {g.rails.map((rk, i) => {
                    const rx = railMap[rk]?.x ?? firstRailX;
                    const ry =
                      numVars === 1
                        ? gy
                        : gy - spreadY / 2 + (i / (numVars - 1)) * spreadY;
                    const v = g.inVals[i] ?? 0;
                    const col = wireColor(v);
                    return (
                      <g key={`${g.id}-in-${i}`}>
                        <line
                          x1={rx}
                          y1={ry}
                          x2={orX + (form === "POS" ? 12 : 2)}
                          y2={ry}
                          stroke={col}
                          strokeWidth={isHl ? 3.5 : v ? 2.6 : 2}
                          filter={v && isHl ? "url(#org-glow-green)" : undefined}
                        />
                        <circle
                          cx={rx}
                          cy={ry}
                          r={isHl ? 5.5 : 4.2}
                          fill={v ? C_HIGH_GLOW : "#94a3b8"}
                          stroke={C_BG}
                          strokeWidth="1.5"
                        />
                      </g>
                    );
                  })}

                  {/* Orthogonal Output Wire to Final Gate */}
                  <polyline
                    points={`${orX + 82},${gy} ${chX},${gy} ${chX},${targetY} ${andX},${targetY}`}
                    fill="none"
                    stroke={outCol}
                    strokeWidth={isHl ? 3.4 : g.out ? 2.6 : 2}
                    strokeLinejoin="round"
                    filter={g.out && isHl ? "url(#org-glow-green)" : undefined}
                  />

                  {/* Gate Body: OR (POS) or AND (SOP) */}
                  {form === "POS" ? (
                    <path
                      d={`M ${orX},${gy - 25} Q ${orX + 16},${gy} ${orX},${gy + 25} L ${orX + 34},${gy + 25} Q ${orX + 66},${gy + 25} ${orX + 82},${gy} Q ${orX + 66},${gy - 25} ${orX + 34},${gy - 25} Z`}
                      fill={C_GATE_FILL}
                      stroke={outCol}
                      strokeWidth={isHl ? 3 : 2}
                    />
                  ) : (
                    <path
                      d={`M ${orX},${gy - 25} L ${orX + 44},${gy - 25} A 38,25 0 0,1 ${orX + 44},${gy + 25} L ${orX},${gy + 25} Z`}
                      fill={C_GATE_FILL}
                      stroke={outCol}
                      strokeWidth={isHl ? 3 : 2}
                    />
                  )}

                  <text x={orX + 36} y={gy - 2} textAnchor="middle" fill="#f1f5f9" fontFamily={FONT_MONO} fontSize="12" fontWeight="800">
                    {g.id}
                  </text>
                  <text x={orX + 36} y={gy + 12} textAnchor="middle" fill="#94a3b8" fontFamily={FONT_MONO} fontSize="9.5">
                    {form === "POS" ? "OR" : "AND"}
                  </text>
                  <text
                    x={orX + 41}
                    y={gy - 30}
                    textAnchor="middle"
                    fill={g.out === 0 && form === "POS" ? "#fda4af" : g.out === 1 && form === "SOP" ? "#6ee7b7" : "#94a3b8"}
                    fontFamily={FONT_MONO}
                    fontSize="10.5"
                    fontWeight="700"
                  >
                    ({g.label})
                  </text>

                  {/* Live Gate Output Badge */}
                  <rect
                    x={orX + 87}
                    y={gy - 20}
                    width="21"
                    height="17"
                    rx="4"
                    fill={g.out ? "#064e3b" : "#4c0519"}
                    stroke={outCol}
                    strokeWidth="1.2"
                  />
                  <text x={orX + 97.5} y={gy - 8} textAnchor="middle" fill={g.out ? "#a7f3d0" : "#fecdd3"} fontFamily={FONT_MONO} fontSize="10.5" fontWeight="800">
                    {g.out}
                  </text>
                </g>
              );
            })}

            {/* Final Collector Gate (AND for POS, OR for SOP) */}
            {numGates > 0 && (
              <g>
                {form === "POS" ? (
                  <path
                    d={`M ${andX},${finalGateCenterY - finalGateHalfH} L ${andX + 42},${finalGateCenterY - finalGateHalfH} A 54,${finalGateHalfH} 0 0,1 ${andX + 42},${finalGateCenterY + finalGateHalfH} L ${andX},${finalGateCenterY + finalGateHalfH} Z`}
                    fill={C_GATE_FILL}
                    stroke={evaluation.finalOut ? C_HIGH_GLOW : C_GATE_STRK}
                    strokeWidth="2.5"
                  />
                ) : (
                  <path
                    d={`M ${andX},${finalGateCenterY - finalGateHalfH} Q ${andX + 20},${finalGateCenterY} ${andX},${finalGateCenterY + finalGateHalfH} L ${andX + 38},${finalGateCenterY + finalGateHalfH} Q ${andX + 78},${finalGateCenterY + finalGateHalfH} ${andX + 96},${finalGateCenterY} Q ${andX + 78},${finalGateCenterY - finalGateHalfH} ${andX + 38},${finalGateCenterY - finalGateHalfH} Z`}
                    fill={C_GATE_FILL}
                    stroke={evaluation.finalOut ? C_HIGH_GLOW : C_GATE_STRK}
                    strokeWidth="2.5"
                  />
                )}
                <text x={andX + 44} y={finalGateCenterY - 4} textAnchor="middle" fill="#f1f5f9" fontFamily={FONT_MONO} fontSize="15" fontWeight="800">
                  {form === "POS" ? "AND" : "OR"}
                </text>
                <text x={andX + 44} y={finalGateCenterY + 14} textAnchor="middle" fill="#94a3b8" fontFamily={FONT_MONO} fontSize="11">
                  {numGates}-Input
                </text>
                <line
                  x1={andX + 96}
                  y1={finalGateCenterY}
                  x2={ledX - 38}
                  y2={finalGateCenterY}
                  stroke={wireColor(evaluation.finalOut)}
                  strokeWidth={evaluation.finalOut ? 3.5 : 2.5}
                  filter={evaluation.finalOut ? "url(#org-glow-green)" : undefined}
                />
              </g>
            )}

            {/* Output LED Indicator */}
            <g>
              <circle
                cx={ledX}
                cy={finalGateCenterY}
                r="38"
                fill="#0f172a"
                stroke={evaluation.finalOut ? C_HIGH_GLOW : "#334155"}
                strokeWidth="2.5"
              />
              <circle
                cx={ledX}
                cy={finalGateCenterY}
                r="26"
                fill={evaluation.finalOut ? "url(#org-led-on)" : "url(#org-led-off)"}
                filter={evaluation.finalOut ? "url(#org-glow-led)" : undefined}
              />
              <text
                x={ledX}
                y={finalGateCenterY + 7}
                textAnchor="middle"
                fill={evaluation.finalOut ? "#022c22" : "#64748b"}
                fontFamily={FONT_MONO}
                fontSize="22"
                fontWeight="900"
              >
                {evaluation.finalOut}
              </text>
              <text
                x={ledX}
                y={finalGateCenterY + 60}
                textAnchor="middle"
                fill={evaluation.finalOut ? C_HIGH_GLOW : "#fb7185"}
                fontFamily={FONT_MONO}
                fontSize="14"
                fontWeight="800"
              >
                {outputName} = {evaluation.finalOut} ({evaluation.finalOut ? "HIGH" : "LOW"})
              </text>
            </g>

            {/* Bottom Section Labels */}
            <text x={(firstRailX + lastRailX) / 2} y={svgH - 14} textAnchor="middle" fill="#64748b" fontSize="12" fontWeight="600">
              {isAr ? "قضبان المدخلات والمنفيات (Vertical Bus Rails)" : "Vertical Bus Rails"}
            </text>
            <text x={orX + 40} y={svgH - 14} textAnchor="middle" fill="#64748b" fontSize="12" fontWeight="600">
              {form === "POS"
                ? isAr
                  ? "بوابات الجمع (OR - Maxterms)"
                  : "OR Gates (Maxterms)"
                : isAr
                  ? "بوابات الضرب (AND - Minterms)"
                  : "AND Gates (Minterms)"}
            </text>
            <text x={andX + 46} y={svgH - 14} textAnchor="middle" fill="#64748b" fontSize="12" fontWeight="600">
              {form === "POS"
                ? isAr
                  ? "بوابة الضرب (AND)"
                  : "Final AND Gate"
                : isAr
                  ? "بوابة الجمع (OR)"
                  : "Final OR Gate"}
            </text>
            <text x={ledX} y={svgH - 14} textAnchor="middle" fill="#64748b" fontSize="12" fontWeight="600">
              {isAr ? `المخرج (${outputName})` : `Output (${outputName})`}
            </text>
          </svg>
        </div>
      </div>

      {/* Bottom Split: Live Explanation & Rules + Interactive Truth Table */}
      <div className="org-bottom-grid">
        <div className="org-left-col">
          {/* Live Equation Breakdown Card */}
          <div className="org-card">
            <div className="org-card-head">
              <h3>
                <span className="org-dot-cyan" />
                {isAr
                  ? "الشرح الحي للمعادلة والتعويض الرقمي"
                  : "Live Equation Substitution & Breakdown"}
              </h3>
              <span className="org-row-badge">
                {isAr ? `الصف ${currentRowIndex} (${binStr})` : `Row ${currentRowIndex} (${binStr})`}
              </span>
            </div>

            <div className="org-pills-wrap" dir="ltr">
              <span className="org-eq-prefix">{outputName} =</span>
              {evaluation.gateResults.map((g, idx) => {
                const isHighlightZero = form === "POS" && g.out === 0;
                const isHighlightOne = form === "SOP" && g.out === 1;
                const opSym = form === "POS" ? "+" : "·";
                return (
                  <div
                    key={g.id}
                    className={`org-term-pill ${isHighlightZero ? "is-rose" : isHighlightOne ? "is-emerald" : ""}`}
                    onMouseEnter={() => setHighlightedIdx(idx)}
                    onMouseLeave={() => setHighlightedIdx(null)}
                  >
                    <strong>
                      {g.id}: ({g.label})
                    </strong>
                    <span>
                      ({g.inVals.join(opSym)}) = <b>{g.out}</b>
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Dynamic Arabic / English Reason Box */}
            <div className={`org-reason-box ${evaluation.finalOut === 1 ? "is-on" : "is-off"}`}>
              <strong>
                {evaluation.finalOut === 1
                  ? isAr
                    ? `لماذا اللمبة (${outputName}) مضيئة (1) الآن؟`
                    : `Why is output (${outputName}) HIGH (1) right now?`
                  : isAr
                    ? `لماذا اللمبة (${outputName}) مطفأة (0) الآن؟`
                    : `Why is output (${outputName}) LOW (0) right now?`}
              </strong>
              <p>
                {form === "POS"
                  ? evaluation.finalOut === 0
                    ? isAr
                      ? `عند الحالة (${binStr}) أصبح ناتج القوس ${activeZeroGates.map((g) => `${g.id} (${g.label})`).join(" و ")} يساوي 0. وفي بوابة الضرب النهائية (AND)، يكفي وجود صفر واحد فقط على أي مدخل ليجعل المخرج النهائي يساوي 0.`
                      : `At state (${binStr}), maxterm ${activeZeroGates.map((g) => `${g.id} (${g.label})`).join(", ")} evaluates to 0. Because the final collector is an AND gate, a single 0 forces the final output to 0.`
                    : isAr
                      ? `عند الحالة (${binStr}) أعطت جميع بوابات OR الناتج 1 (كل قوس يحتوي على مدخل واحد على الأقل قيمته 1)، وبالتالي أخرجت بوابة AND النهائية القيمة 1.`
                      : `At state (${binStr}), every OR gate outputs 1, so the final AND gate outputs 1.`
                  : evaluation.finalOut === 1
                    ? isAr
                      ? `عند الحالة (${binStr}) تحقّق الحد ${activeOneGates.map((g) => `${g.id} (${g.label})`).join(" و ")} وأعطى الناتج 1. وفي بوابة الجمع النهائية (OR)، يكفي وجود 1 واحد فقط لإضاءة المخرج.`
                      : `At state (${binStr}), minterm ${activeOneGates.map((g) => `${g.id} (${g.label})`).join(", ")} evaluates to 1. Because the final collector is an OR gate, a single 1 turns the output HIGH.`
                    : isAr
                      ? `عند الحالة (${binStr}) أعطت جميع بوابات AND الناتج 0 (لم يتحقق أي حد Minterm)، وبالتالي أخرجت بوابة OR النهائية القيمة 0.`
                      : `At state (${binStr}), all AND gates output 0 (no minterm matches), so the final OR gate outputs 0.`}
              </p>
            </div>
          </div>

          {/* 3-Card Concise Rule Summary */}
          <div className="org-card">
            <h4 className="org-rules-title">
              {form === "POS"
                ? isAr
                  ? "ملخص سريع لقاعدة Product of Sums (POS)"
                  : "Quick Guide: Product of Sums (POS)"
                : isAr
                  ? "ملخص سريع لقاعدة Sum of Products (SOP)"
                  : "Quick Guide: Sum of Products (SOP)"}
            </h4>
            <div className="org-rules-grid">
              <div>
                <strong>
                  {form === "POS"
                    ? isAr
                      ? "1. نركز على الأصفار (0)"
                      : "1. Focus on Zeros (0)"
                    : isAr
                      ? "1. نركز على الآحاد (1)"
                      : "1. Focus on Ones (1)"}
                </strong>
                <p>
                  {form === "POS"
                    ? isAr
                      ? "نأخذ فقط الصفوف التي يكون ناتج الدالة فيها 0، ويُسمى كل صف Maxterm (M)."
                      : "Select every row where output is 0; each row forms a Maxterm (M)."
                    : isAr
                      ? "نأخذ فقط الصفوف التي يكون ناتج الدالة فيها 1، ويُسمى كل صف Minterm (m)."
                      : "Select every row where output is 1; each row forms a Minterm (m)."}
                </p>
              </div>
              <div>
                <strong>
                  {form === "POS"
                    ? isAr
                      ? "2. القاعدة العكسية للنفي"
                      : "2. Complement Rule"
                    : isAr
                      ? "2. قاعدة النفي المباشرة"
                      : "2. Direct Literal Rule"}
                </strong>
                <p>
                  {form === "POS"
                    ? isAr
                      ? "إذا كانت قيمة المتغير 0 يُكتب كما هو (X)، وإذا كانت 1 يُكتب منفياً (X')."
                      : "If variable is 0 write X; if variable is 1 write complemented X'."
                    : isAr
                      ? "إذا كانت قيمة المتغير 1 يُكتب كما هو (X)، وإذا كانت 0 يُكتب منفياً (X')."
                      : "If variable is 1 write X; if variable is 0 write complemented X'."}
                </p>
              </div>
              <div>
                <strong>
                  {form === "POS"
                    ? isAr
                      ? "3. بنية OR ثم AND"
                      : "3. OR-then-AND Structure"
                    : isAr
                      ? "3. بنية AND ثم OR"
                      : "3. AND-then-OR Structure"}
                </strong>
                <p>
                  {form === "POS"
                    ? isAr
                      ? "كل قوس يُمثل ببوابة OR ثم تُضرب الأقواس في بوابة AND واحدة؛ يكفي 0 واحد لإطفاء المخرج."
                      : "Each sum term uses an OR gate feeding one final AND gate."
                    : isAr
                      ? "كل حد يُمثل ببوابة AND ثم تُجمع الحدود في بوابة OR واحدة؛ يكفي 1 واحد لإضاءة المخرج."
                      : "Each product term uses an AND gate feeding one final OR gate."}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Interactive Truth Table */}
        <div className="org-card org-table-card">
          <div className="org-card-head">
            <h3>
              <span className="org-dot-emerald" />
              {isAr ? "جدول الحقيقة التفاعلي" : "Interactive Truth Table"}
            </h3>
            <small>{isAr ? "انقر على أي صف لتجربته" : "Click any row to test"}</small>
          </div>
          <div className="org-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{isAr ? "الصف" : "Row"}</th>
                  {variables.map((v) => (
                    <th key={v}>{v}</th>
                  ))}
                  <th className="org-out-col">{outputName}</th>
                  <th>{form === "POS" ? "Maxterm" : "Minterm"}</th>
                </tr>
              </thead>
              <tbody>
                {truthRows.map((row, r) => {
                  const fout = row.output === 1 ? 1 : 0;
                  const term = terms.find((t) => t.row === r);
                  const isActive = r === currentRowIndex;
                  return (
                    <tr
                      key={r}
                      onClick={() => jumpToRow(r)}
                      className={isActive ? "is-active" : ""}
                    >
                      <td>{r}</td>
                      {variables.map((v) => (
                        <td key={v} className={row.inputs[v] === 1 ? "is-one" : ""}>
                          {row.inputs[v]}
                        </td>
                      ))}
                      <td className={fout === 1 ? "org-val-1" : "org-val-0"}>{fout}</td>
                      <td dir="ltr">
                        {term ? (
                          <span className={`org-badge ${form === "POS" ? "is-rose" : "is-emerald"}`}>
                            {term.id}: ({term.label})
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
