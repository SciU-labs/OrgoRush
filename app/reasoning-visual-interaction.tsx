import { useEffect, useMemo, useState } from "react";
import { createReasoningVisualController, type ReasoningVisualGraph, type ReasoningVisualTarget } from "./reasoning-visual-targets";

/** Context and graph-reference checks prevent even one render of a stale highlight. */
export function useReasoningVisualInteraction(contextKey: string, molecule: ReasoningVisualGraph, enabled: boolean) {
  const [reference, setReference] = useState<{ key: string; molecule: object; target: ReasoningVisualTarget } | null>(null);
  const controller = useMemo(() => createReasoningVisualController(target =>
    setReference(target ? { key: contextKey, molecule, target } : null)), [contextKey, molecule]);
  useEffect(() => {
    // The render guard rejects the previous graph/context immediately. Cleanup
    // also invalidates the stored selection when visibility changes, so it
    // cannot reappear if the same context is enabled again.
    return () => controller.clear();
  }, [controller, enabled]);
  return {
    target: enabled && reference?.key === contextKey && reference.molecule === molecule ? reference.target : null,
    activate: (target: ReasoningVisualTarget) => {
      if (!enabled) return;
      const atoms = new Set(molecule.atoms.map(atom => atom.id));
      const bonds = new Set(molecule.bonds.map(([a, b]) => `${Math.min(a, b)}:${Math.max(a, b)}`));
      if (target.atomIds.every(id => atoms.has(id)) && target.locants.every(([id]) => atoms.has(id))
        && target.bondIds.every(([a, b]) => bonds.has(`${Math.min(a, b)}:${Math.max(a, b)}`))) controller.activate(target);
    },
    clear: () => controller.clear(),
  };
}

export function ReasoningStepNumber({ number, visibleNumber, evidence = false, title, language, target, active, onActivate }: {
  number: string; visibleNumber?: number; evidence?: boolean; title: string; language: "es" | "en"; target?: ReasoningVisualTarget;
  active: boolean; onActivate: (target: ReasoningVisualTarget) => void;
}) {
  const displayNumber = evidence ? "•" : String(visibleNumber ?? Number(number));
  return target
    ? <button type="button" className="reasoning-step-number" aria-pressed={active}
        aria-label={evidence
          ? language === "en" ? `Structural evidence: ${title}. Highlight in the molecule for two seconds`
            : `Evidencia estructural: ${title}. Resaltar en la molécula durante dos segundos`
          : language === "en" ? `Step ${displayNumber}: ${title}. Highlight in the molecule for two seconds`
            : `Paso ${displayNumber}: ${title}. Resaltar en la molécula durante dos segundos`}
        onClick={() => onActivate(target)}>{displayNumber}</button>
    : <span>{displayNumber}</span>;
}

/** An editor-only SVG overlay; original atom/bond paint and editing selection stay intact. */
export function ReasoningVisualOverlay({ target, positions, showLocants, semiDeveloped = false, numberOffsets, visibleNumbering }: {
  target: ReasoningVisualTarget | null;
  positions: ReadonlyMap<number, { x: number; y: number }>;
  showLocants: boolean; semiDeveloped?: boolean;
  numberOffsets?: ReadonlyMap<number, { x: number; y: number }>;
  visibleNumbering?: ReadonlyMap<number, number | string>;
}) {
  if (!target) return null;
  return <g className="reasoning-visual-overlay" data-reasoning-step={target.stepNumber} data-reasoning-fragment={target.fragmentId} data-editor-only="true" aria-hidden="true" pointerEvents="none">
    {target.bondIds.map(([a, b]) => {
      const start = positions.get(a), end = positions.get(b);
      return start && end ? <line key={`${a}:${b}`} className="reasoning-bond-halo reasoning-visual-bond"
        data-reasoning-bond={`${a}:${b}`} x1={start.x} y1={start.y} x2={end.x} y2={end.y} /> : null;
    })}
    {target.atomIds.map(id => {
      const position = positions.get(id);
      return position ? <circle key={id} className="reasoning-visual-atom" data-reasoning-atom={id}
        cx={position.x} cy={position.y} r={semiDeveloped ? 32 : 19} /> : null;
    })}
    {showLocants && target.locants.filter(([id, locant]) => String(visibleNumbering?.get(id)) !== String(locant)).map(([id, locant]) => {
      const position = positions.get(id), offset = numberOffsets?.get(id) ?? { x: 16, y: -24 };
      return position ? <g className="reasoning-visual-locant" key={id} data-reasoning-locant={id}
        transform={`translate(${position.x + offset.x} ${position.y + offset.y})`}>
        <circle r="12" /><text textAnchor="middle" dominantBaseline="central">{locant}</text>
      </g> : null;
    })}
  </g>;
}
