import { moleculeFromSmiles } from "../../app/openchemlib-adapter.ts";
import { evaluate } from "./diagnostic.mjs";

export const revision = "6b9f9db46dadc6749da8234b05164e1e0fb413b9";

function categoryTags(record) {
  const tags = [];
  const rules = record.rules;
  if (rules.includes("1b")) tags.push("rule-1b");
  if (/\[\d+[A-Z]/.test(record.smiles)) tags.push("isotope");
  if (rules.some(r => /^[345]/.test(r))) tags.push("stereo-dependent");
  if (record.labels.some(l => /[rsmpze]$/.test(l))) tags.push("pseudoasymmetry");
  if (record.types.some(t => !["CT","TH"].includes(t))) tags.push("other-stereochemistry");
  if (record.graph?.rings.length) tags.push("contains-ring");
  if (record.graph?.bonds.some(b => [2,3].includes(b[2]))) tags.push("contains-multiple-bond");
  return tags;
}

export function externalRows(record) {
  const imported = moleculeFromSmiles(record.smiles);
  const source = record.graph;
  const tags = categoryTags(record);
  const byAtom = new Map(record.labels.map(label => {
    const match = /^(\d+)([A-Za-z]+)$/.exec(label);
    if (!match) throw new Error("Invalid source label: "+label);
    return [Number(match[1]),match[2]];
  }));
  const used = new Set();
  const rows = [];
  function add(key, unit, expected, unsupported) {
    // Required rules are compound-wide; only a singleton set can identify the rule here.
    const rule = record.rules.length === 1 ? record.rules[0] : null;
    const row = evaluate({id:record.id, smiles:record.smiles, unit, expected, unsupported,
      topology:source, rule, oracle:"Hanson et al. (2018)"}, imported);
    rows.push({...row, sourceUnit:key, sourceRules:record.rules, sourceTypes:record.types, tags,
      blueBook:record.reference || null, rdkit:source?.codes[key] ?? null});
  }
  for (const [index, descriptor] of byAtom) {
    if (used.has(index)) continue;
    const root = source?.indices[index];
    if (!source) {
      add(String(index),null,descriptor,null);
    } else if (/^[RS]$/.test(descriptor) && record.types.includes("TH")) {
      add(String(index),root ? [root] : null,descriptor,
        root && source.elements[root-1] !== "C" ? "Non-carbon tetrahedral center" : null);
    } else if (/^[EZ]$/.test(descriptor) && record.types.includes("CT") && source && root) {
      const neighbors = source.bonds.filter(([a,b,n]) => n === 2 && (a === root || b === root))
        .map(([a,b]) => a === root ? b : a);
      const mates = [...byAtom].filter(([other,code]) => other !== index && code === descriptor &&
        neighbors.includes(source.indices[other]) && !used.has(other));
      if (mates.length !== 1 || neighbors.length !== 1) {
        add(String(index),null,descriptor,"Ambiguous or extended double bond");
        continue;
      }
      const [mate] = mates[0];
      used.add(mate);
      const unit = [root,source.indices[mate]];
      const supported = unit.every(n => source.elements[n-1] === "C");
      add([index,mate].sort((a,b)=>a-b).join("-"),unit,descriptor,supported ? null : "Non-carbon double bond");
    } else {
      add(String(index),null,descriptor,"Descriptor or stereo unit outside tetrahedral carbon / isolated C=C");
    }
  }
  if (!rows.length) {
    add(null,null,null,record.types.some(t=>!["TH","CT"].includes(t)) ? "Unsupported stereo unit" : null);
    rows[0].limitations.push("Source provides no labeled unit; excluded from descriptor accuracy");
  }
  return rows;
}
