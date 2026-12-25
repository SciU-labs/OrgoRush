import type { AppLanguage } from "./i18n.ts";
import { uiText } from "./i18n.ts";
import { translateSpanishIupacForDisplay } from "./iupac-name-normalization.ts";
import { functionalNameEvidence, matchFunctionalParentSuffix, type FunctionalContribution, type FunctionalReasoningAnalysis } from "./reasoning-functional-groups.ts";
import { inspectDoubleBondCipPriorities, type ReadonlyStereoMolecule, type StereoDescriptor } from "./double-bond-stereochemistry.ts";
import type { MainChainTetrahedralDescriptor } from "./tetrahedral-stereochemistry.ts";
import { englishIupacRoot, IUPAC_ROOTS } from "./iupac-prefixes.ts";

export type ReasoningNameEvidence = {
  text: string;
  label: string;
  kind: "function" | "parent" | "numbering" | "substituent" | "unsaturation" | "stereo";
  start?: number;
  language?: AppLanguage;
  numberingScope?: string;
  /** Presentation is derived from mapped evidence, never from the visible label. */
  controlPresentation?: {
    category: "written-locant" | "numbering-reference" | "structural-numbering" | "multiplicity" | "equivalent-occurrence"
      | "complete-substituent" | "internal-component";
    level: "primary" | "secondary" | "complementary";
    scopeId: string;
    scopeLabel: string;
    positionLabel: string;
  };
  atomIds?: readonly number[];
  semanticId?: string;
  /** Optional presentation label that does not participate in structural identity. */
  displayText?: string;
  bondType?: "double" | "triple";
  locant?: number;
  bondIds?: readonly (readonly [number, number])[];
  /** Graph-verified target with its own numbering scope, when supplied by a structural proof. */
  explicitTarget?: { atomIds: readonly number[]; bondIds: readonly (readonly [number, number])[];
    locants: readonly (readonly [number, number | string])[] };
  structuralContext?: { functionKind: string; numberingScope: "parent" | "substituent";
    attachment: readonly [number, number]; locant?: number };
  /** Graph-derived structural reference that is not a literal span in the name. */
  structuralReference?: "detected-nitro-groups" | "cip-priority-branch" | "stereogenic-center" | "functional-nitrogen" | "local-structural-role";
  explanation?: string;
  contributions?: FunctionalContribution[];
};

export type UnsaturationNameContribution = Required<Pick<ReasoningNameEvidence,
  "semanticId" | "bondType" | "locant" | "atomIds" | "bondIds" | "text" | "start" | "label" | "kind" | "explanation">>;

export type ReasoningNameFragment = ReasoningNameEvidence & {
  additionalFragments?: ReasoningNameEvidence[];
};

type FragmentAnalysis = FunctionalReasoningAnalysis & {
  mainChain: number[];
  primaryFunctionalLabel?: string;
  doubleBondLocants: number[];
  tripleBondLocants: number[];
};

type FragmentInput = {
  analysis: FragmentAnalysis;
  molecule?: ReadonlyStereoMolecule;
  displayedName: string;
  /** Available local profile outputs supplied by the existing naming pipeline. */
  generatedNames?: readonly string[];
  language: AppLanguage;
  steps: readonly { number: string; nameRole?: ReasoningNameFragment["kind"]; stereoDescriptors?: readonly StereoDescriptor[];
    tetrahedralDescriptors?: readonly MainChainTetrahedralDescriptor[] }[];
  canHighlight: boolean;
  convention?: string;
  verifiedUnlocantedAlkene?: boolean;
};

/** Stereo is established by the graph and the effective parent map. The
 * visible name is used only to verify the written intervals. */
function verifiedStereoPrefix(input: FragmentInput) {
  const stage=input.steps.find(step=>step.nameRole==="stereo");
  const descriptors = stage?.stereoDescriptors ?? [];
  const tetrahedralDescriptors = stage?.tetrahedralDescriptors ?? [];
  const legacy=input.convention==="iupac-1979-es" || input.convention==="iupac-1979-legacy-en" || input.convention==="legacy";
  if (!descriptors.length && (!tetrahedralDescriptors.length || legacy)) return;
  if(tetrahedralDescriptors.some(center=>input.analysis.mainChain[center.locant-1]!==center.atomId
    ||input.molecule?.atoms.find(atom=>atom.id===center.atomId)?.tetrahedralParity!==center.configuration))return;
  const name = input.displayedName.trim();
  if (descriptors.some(descriptor => descriptor.atomIds.length !== 2
    || !input.analysis.doubleBondLocants.includes(descriptor.locant)
    || descriptor.atomIds.some((id, index) => input.analysis.mainChain[descriptor.locant - 1 + index] !== id)
    || !["E", "Z"].includes(descriptor.configuration))
    || name !== input.analysis.name && !input.generatedNames?.includes(name)) return;
  const prefixStart = name.startsWith("ácido ") ? "ácido ".length : name.startsWith("acid ") ? "acid ".length : 0;
  const unlocanted = !legacy && input.verifiedUnlocantedAlkene && descriptors.length === 1 && !tetrahedralDescriptors.length
    ? /^\(([EZ])\)-/.exec(name.slice(prefixStart)) : null;
  const match = unlocanted ?? /^\(((?:\d+[EZRS])(?:,\d+[EZRS])*)\)-/.exec(name.slice(prefixStart));
  if (!match) return;
  const tokens = match[1].split(",").sort();
  const expected = [...descriptors.map(descriptor => unlocanted ? descriptor.configuration : `${descriptor.locant}${descriptor.configuration}`),
    ...tetrahedralDescriptors.map(descriptor => `${descriptor.locant}${descriptor.configuration}`)].sort();
  if (expected.length !== tokens.length || expected.some((token,i) => token!==tokens[i])) return;
  const text = name.slice(prefixStart, prefixStart + match[0].length - 1);
  return { descriptors, tetrahedralDescriptors:legacy?[]:tetrahedralDescriptors, text, prefixStart, unlocanted: Boolean(unlocanted) };
}

function cipElement(number: number, language: AppLanguage) {
  const symbols: Record<number, string> = { 0: "—", 1: "H", 6: "C", 7: "N", 8: "O", 9: "F", 16: "S", 17: "Cl", 35: "Br", 53: "I" };
  return symbols[number] ?? (language === "en" ? `atomic number ${number}` : `número atómico ${number}`);
}

function unsaturationMorpheme(token: string, bondType: "double" | "triple") {
  const normalized = token.toLocaleLowerCase("en");
  const marker = bondType === "double" ? /^(?:di|tri|tetra|penta|hexa|hepta|octa)?en(?:o|e)?/ : /^(?:di|tri|tetra|penta|hexa|hepta|octa)?(?:in|yn)(?:o|e)?/;
  return marker.exec(normalized)?.[0] ?? "";
}

function unsaturationBondExplanation(bondType: "double" | "triple", locant: number, next: number, language: AppLanguage) {
  const bond = `C${locant}${bondType === "double" ? "=" : "≡"}C${next}`;
  return language === "en"
    ? `${bondType === "double" ? "Double" : "Triple"} bond ${bond}.`
    : `Enlace ${bondType === "double" ? "doble" : "triple"} ${bond}.`;
}

/** Map analyzed parent-chain bonds onto the exact visible unsaturation morpheme. */
export function deriveUnsaturationNameContributions(
  analysis: FragmentAnalysis,
  displayedName: string,
  language: AppLanguage,
  generatedNames?: readonly string[],
  convention?: string,
): UnsaturationNameContribution[] {
  const name = displayedName.trim();
  const parent = localizedName(analysis.chainName, language).replace(/^(?:ácido|acid) /, "");
  const root = /^[a-záéíóúüñ]+/i.exec(parent)?.[0] ?? "";
  if (!root) return [];
  const isLegacy = convention === "iupac-1979-es" || convention === "iupac-1979-legacy-en";
  if (isLegacy && (!generatedNames || generatedNames.includes(name))) {
    const unsaturation: { bondType: "double" | "triple"; locant: number }[] = [
      ...analysis.doubleBondLocants.map((locant) => ({ bondType: "double" as const, locant })),
      ...analysis.tripleBondLocants.map((locant) => ({ bondType: "triple" as const, locant })),
    ].sort((a, b) => a.locant - b.locant);
    const rootByLength = IUPAC_ROOTS[analysis.mainChain.length] ?? "";
    const fromIndex = (text: string, start: number, bondType: "double" | "triple", locant: number): UnsaturationNameContribution => {
      const atoms = [analysis.mainChain[locant - 1], analysis.mainChain[locant % analysis.mainChain.length]];
      const label = language === "en"
        ? `${bondType === "double" ? "Double" : "Triple"} bond at position ${locant}`
        : `Enlace ${bondType === "double" ? "doble" : "triple"} en la posición ${locant}`;
      const next = analysis.family === "cycloalkane" ? locant % analysis.mainChain.length + 1 : locant + 1;
      const explanation = unsaturationBondExplanation(bondType, locant, next, language);
      return { semanticId: `unsaturation:${bondType}:${locant}`, bondType, locant, atomIds: atoms,
        bondIds: [[Math.min(...atoms), Math.max(...atoms)]], text, start, kind: "unsaturation", label, explanation };
    };
    const splitParentSpan = (text: string, start: number, marker: string, bondType: "double" | "triple", locant: number) => [
      fromIndex(String(locant), start, bondType, locant),
      fromIndex(marker, start + text.lastIndexOf(marker), bondType, locant),
    ];
    // A-3.1: historical acyclic polyenes put the complete locant list before
    // root + a + multiplier + ene/eno. Each locant owns its actual C=C bond;
    // the shared morpheme below owns the union of those bonds.
    if (rootByLength && analysis.family === "acyclic" && !analysis.primaryFunctionalGroup
      && analysis.doubleBondLocants.length >= 2 && !analysis.tripleBondLocants.length) {
      const multiplier = ["", "", "di", "tri", "tetra", "penta", "hexa", "hepta", "octa"][analysis.doubleBondLocants.length];
      const tail = `${analysis.doubleBondLocants.join(",")}-${rootByLength}a${multiplier}en${language === "en" ? "e" : "o"}`;
      const start = name.length - tail.length;
      if (multiplier && name.endsWith(tail) && (start === 0 || name[start - 1] === "-")) {
        let offset = start;
        return analysis.doubleBondLocants.map(locant => {
          const item = fromIndex(String(locant), offset, "double", locant);
          offset += String(locant).length + 1;
          return item;
        });
      }
    }
    if (rootByLength && analysis.family === "cycloalkane" && analysis.primaryFunctionalGroup === "ketone"
      && analysis.doubleBondLocants.length >= 2 && !analysis.tripleBondLocants.length) {
      const locants = analysis.doubleBondLocants.join(",");
      const multiplier = ["", "", "di", "tri", "tetra", "penta", "hexa", "hepta", "octa"][analysis.doubleBondLocants.length];
      const tail = `${locants}-${language === "en" ? "cyclo" : "ciclo"}${rootByLength}a${multiplier}en${language === "en" ? "one" : "ona"}`;
      if (multiplier && name.endsWith(tail) && (name.length === tail.length || name[name.length - tail.length - 1] === "-")) {
        let offset = name.length - tail.length;
        return analysis.doubleBondLocants.map((locant) => {
          const item = fromIndex(String(locant), offset, "double", locant);
          offset += String(locant).length + 1;
          return item;
        });
      }
    }
    if (rootByLength && analysis.family === "acyclic"
      && unsaturation.length === 1 && ["alcohol", "ketone"].includes(analysis.primaryFunctionalGroup ?? "")) {
      const { bondType, locant } = unsaturation[0];
      const marker = bondType === "double" ? "en" : language === "en" ? "yn" : "in";
      const suffix = analysis.primaryFunctionalGroup === "alcohol" ? "ol" : language === "en" ? "one" : "ona";
      const match = new RegExp(`(?:^|-)(${locant}-${rootByLength}${marker})-(\\d+)-${suffix}$`, "i").exec(name);
      if (match && Number(match[2]) === analysis.functionalGroups
        .filter((group) => group.kind === analysis.primaryFunctionalGroup)
        .map((group) => analysis.numberedAtoms.get(group.carbonId))
        .find((value) => value !== undefined)) {
        const start = match.index + match[0].indexOf(match[1]);
        return splitParentSpan(match[1], start, marker, bondType, locant);
      }
    }
    if (rootByLength && analysis.family === "cycloalkane" && unsaturation.length === 1) {
      const { bondType, locant } = unsaturation[0];
      const marker = bondType === "double" ? "en" : language === "en" ? "yn" : "in";
      const ringPrefix = language === "en" ? "cyclo" : "ciclo";
      const match = new RegExp(`(?:^|-)(${locant}-${ringPrefix}${rootByLength}${marker})`, "i").exec(name);
      if (match) {
        const start = match.index + match[0].indexOf(match[1]);
        return splitParentSpan(match[1], start, marker, bondType, locant);
      }
    }
    if (rootByLength && analysis.family === "acyclic" && !analysis.primaryFunctionalGroup && unsaturation.length === 1) {
      const { bondType, locant } = unsaturation[0];
      const marker = bondType === "double" ? language === "en" ? "ene" : "eno" : language === "en" ? "yne" : "ino";
      const written = `${locant}-${rootByLength}${marker}`;
      const start = name.length - written.length;
      if (name.endsWith(written) && (start === 0 || name[start - 1] === "-")) {
        return splitParentSpan(written, start, marker, bondType, locant);
      }
    }
    if (language === "es" && rootByLength && analysis.family === "acyclic"
      && unsaturation.length === 2 && unsaturation[0].bondType === "double" && unsaturation[1].bondType === "triple") {
      const [doubleBond, tripleBond] = unsaturation;
      const match = new RegExp(`(?:^|-)(${doubleBond.locant}-${rootByLength}en)-(${tripleBond.locant}-ino)$`, "i").exec(name);
      if (match) {
        const firstStart = match.index + match[0].indexOf(match[1]);
        const secondStart = firstStart + match[1].length + 1;
        return [...splitParentSpan(match[1], firstStart, "en", "double", doubleBond.locant),
          fromIndex(match[2], secondStart, "triple", tripleBond.locant)];
      }
    }
  }
  // D4-REASON-001: the verified legacy EN enyne output moves the double
  // locant before the root. Preserve each analyzed bond's semantic identity;
  // this presentation adapter copies spans and never constructs a name.
  if (language === "en" && generatedNames?.includes(name)
    && analysis.doubleBondLocants.length === 1 && analysis.tripleBondLocants.length === 1) {
    const double = analysis.doubleBondLocants[0], triple = analysis.tripleBondLocants[0];
    const systematic = analysis.chainName.replace(/^ácido /, "");
    const stem = /^[a-záéíóúüñ]+/i.exec(systematic)?.[0] ?? "";
    const written = `${double}-${stem}en-${triple}-yn`;
    const start = name.lastIndexOf(written);
    if (stem && systematic.startsWith(`${stem}-${double}-en-${triple}-in`)
      && start >= 0 && (start === 0 || /[ -]/.test(name[start - 1]))) {
      const spans = [{ type: "double" as const, locant: double, text: String(double), start },
        { type: "double" as const, locant: double, text: "en", start: start + String(double).length + 1 + stem.length },
        { type: "triple" as const, locant: triple, text: `${triple}-yn`,
          start: start + String(double).length + 1 + stem.length + 3 }];
      return spans.map(span => {
        const atoms = analysis.mainChain.slice(span.locant - 1, span.locant + 1);
        return { semanticId: `unsaturation:${span.type}:${span.locant}`, bondType: span.type, locant: span.locant,
          atomIds: atoms, bondIds: [[Math.min(...atoms), Math.max(...atoms)]] as [number, number][],
          text: span.text, start: span.start, kind: "unsaturation" as const,
          label: `${span.type === "double" ? "Double" : "Triple"} bond at position ${span.locant}`,
          explanation: unsaturationBondExplanation(span.type, span.locant, span.locant + 1, language) };
      });
    }
  }
  // The available EN legacy profile puts the single multiple-bond locant before
  // the parent root (3-hexen-2-ol). Copy its two disjoint written spans only when
  // the naming pipeline supplied that exact name; never guess a new variant.
  if (!name.endsWith(parent) && language === "en" && generatedNames?.includes(name)
    && analysis.doubleBondLocants.length + analysis.tripleBondLocants.length === 1) {
    const bondType = analysis.doubleBondLocants.length ? "double" as const : "triple" as const;
    const locant = (bondType === "double" ? analysis.doubleBondLocants : analysis.tripleBondLocants)[0];
    const marker = bondType === "double" ? "en" : "yn";
    const prefix = `${root}-${locant}-${marker}`;
    const tail = parent.slice(prefix.length), tails = [tail];
    // A corrected modern plural retains e (ene/yne-diol/dione), while the
    // supplied Legacy name can use en/yn. Recognize that literal boundary;
    // keep the functional suffix, its locants and every graph target intact.
    const primary = analysis.primaryFunctionalGroup;
    const functionalLocants = analysis.functionalGroups.filter(group => group.kind === primary)
      .map(group => analysis.numberedAtoms.get(group.carbonId)).filter((value): value is number => value !== undefined)
      .sort((left, right) => left - right);
    const suffix = matchFunctionalParentSuffix(parent, primary, language);
    if (analysis.family === "acyclic" && (primary === "alcohol" || primary === "ketone") && functionalLocants.length > 1
      && suffix?.[1] === functionalLocants.join(",") && tail === `e-${suffix[0]}`) tails.push(tail.slice(1));
    const legacyParent = tails.map(ending => `${locant}-${root}${marker}${ending}`).find(candidate => name.endsWith(candidate));
    if (parent.startsWith(prefix) && legacyParent) {
      const atoms = analysis.mainChain.slice(locant - 1, locant + 1);
      if (atoms.length !== 2) return [];
      const start = name.length - legacyParent.length;
      const common = { semanticId: `unsaturation:${bondType}:${locant}`, bondType, locant, atomIds: atoms,
        bondIds: [[Math.min(...atoms), Math.max(...atoms)]] as [number, number][],
        label: `${bondType === "double" ? "Double" : "Triple"} bond at position ${locant}`,
        kind: "unsaturation" as const,
        explanation: unsaturationBondExplanation(bondType, locant, locant + 1, language) };
      return [{ ...common, text: String(locant), start },
        { ...common, text: marker, start: start + String(locant).length + 1 + root.length }];
    }
  }
  if (!name.endsWith(parent)) return [];
  const parentStart = name.length - parent.length;
  const parentTail = parent.slice(root.length);
  const tokens: { value: string; start: number; end: number }[] = [];
  let cursor = 0;
  for (const part of parentTail.split("-")) {
    tokens.push({ value: part, start: parentStart + root.length + cursor, end: parentStart + root.length + cursor + part.length });
    cursor += part.length + 1;
  }

  const output: UnsaturationNameContribution[] = [];
  const functionBoundary = functionalNameEvidence(analysis, name, language)
    .find((item) => item.contributions.some((origin) => origin.role === "suffix"))?.start ?? name.length;
  const groups: { bondType: "double" | "triple"; locant: number }[] = [
    ...analysis.doubleBondLocants.map((locant) => ({ bondType: "double" as const, locant })),
    ...analysis.tripleBondLocants.map((locant) => ({ bondType: "triple" as const, locant })),
  ].sort((left, right) => left.locant - right.locant || left.bondType.localeCompare(right.bondType));

  for (const item of groups) {
    const firstAtom = analysis.mainChain[item.locant - 1];
    const secondAtom = analysis.mainChain[analysis.family === "cycloalkane" ? item.locant % analysis.mainChain.length : item.locant];
    if (firstAtom === undefined || secondAtom === undefined) continue;
    const tokenIndex = tokens.findIndex(({ value }) => /^\d+(?:,\d+)*$/.test(value) && value.split(",").includes(String(item.locant)));
    if (tokenIndex < 0 || tokenIndex + 1 >= tokens.length) continue;
    const locantToken = tokens[tokenIndex];
    const markerToken = tokens[tokenIndex + 1];
    // The recognized functional suffix owns its characters (oic/oico,
    // oate/oato, etc.). An optional alkene ending cannot consume that span.
    const morpheme = unsaturationMorpheme(markerToken.value.slice(0, Math.max(0, functionBoundary - markerToken.start)), item.bondType);
    if (!morpheme) continue;
    const locantsInToken = locantToken.value.split(",");
    const isGrouped = locantsInToken.length > 1;
    const itemOffset = locantsInToken.slice(0, locantsInToken.indexOf(String(item.locant))).reduce((sum, value) => sum + value.length + 1, 0);
    const start = isGrouped ? locantToken.start + itemOffset : locantToken.start;
    const end = isGrouped ? start + String(item.locant).length : markerToken.start + morpheme.length;
    const text = name.slice(start, end);
    const bondLabel = language === "en" ? item.bondType === "double" ? "Double bond" : "Triple bond"
      : item.bondType === "double" ? "Enlace doble" : "Enlace triple";
    const nextLocant = analysis.family === "cycloalkane" ? item.locant % analysis.mainChain.length + 1 : item.locant + 1;
    output.push({
      semanticId: `unsaturation:${item.bondType}:${item.locant}`,
      bondType: item.bondType,
      locant: item.locant,
      atomIds: [firstAtom, secondAtom],
      bondIds: [[Math.min(firstAtom, secondAtom), Math.max(firstAtom, secondAtom)]],
      text,
      start,
      label: language === "en" ? `${bondLabel} at position ${item.locant}` : `${bondLabel} en la posición ${item.locant}`,
      kind: "unsaturation",
      explanation: unsaturationBondExplanation(item.bondType, item.locant, nextLocant, language),
    });
  }
  return output;
}

/** One shared written morpheme, alongside the separate graph targets of its locants.
 * Also used for the verified Legacy acyclic polyene spelling (A-3.1). */
export function deriveCyclicKetoneMultiplicityEvidence(
  analysis: FragmentAnalysis, name: string, language: AppLanguage,
  generatedNames?: readonly string[], convention?: string,
): ReasoningNameEvidence | undefined {
  const count = analysis.doubleBondLocants.length;
  const legacyPolyene = (convention === "iupac-1979-es" || convention === "iupac-1979-legacy-en")
    && analysis.family === "acyclic" && !analysis.primaryFunctionalGroup;
  if ((!legacyPolyene && (analysis.family !== "cycloalkane" || analysis.primaryFunctionalGroup !== "ketone"))
    || count < 2 || analysis.tripleBondLocants.length) return;
  const multiplier = ["", "", "di", "tri", "tetra", "penta", "hexa", "hepta", "octa"][count];
  if (!multiplier) return;
  const bonds = deriveUnsaturationNameContributions(analysis, name, language, generatedNames, convention);
  if (bonds.length !== count || !analysis.doubleBondLocants.every((locant) => bonds.some((bond) => bond.locant === locant))) return;
  const marker = `${multiplier}en`;
  const start = name.lastIndexOf(marker);
  if (start < 0) return;
  const locants = analysis.doubleBondLocants.join(",");
  const countWord = language === "en"
    ? ["", "", "two", "three", "four", "five", "six", "seven", "eight"][count]
    : ["", "", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho"][count];
  return { text: marker, start, kind: "unsaturation", semanticId: `unsaturation:double:group:${locants}`,
    bondType: "double", atomIds: [...new Set(bonds.flatMap((bond) => [...bond.atomIds]))],
    bondIds: bonds.flatMap((bond) => [...bond.bondIds]),
    label: language === "en" ? `${multiplier} + en · ${count} double bonds` : `${multiplier} + en · ${count} enlaces dobles`,
    explanation: language === "en"
      ? `“${multiplier}” means ${countWord}; “en” identifies C=C double bonds.`
      : `«${multiplier}» significa ${countWord}; «en» identifica enlaces dobles C=C.` };
}

function localizedName(name: string, language: AppLanguage) {
  return language === "en" ? translateSpanishIupacForDisplay(name) : name;
}

function hasWrittenCyclicKetoneLinkingVowel(
  analysis: FragmentAnalysis, name: string, rootText: string, rootStart: number,
) {
  const count = analysis.doubleBondLocants.length;
  const marker = count === 2 ? "dien" : count === 3 ? "trien" : undefined;
  if (analysis.family !== "cycloalkane" || analysis.primaryFunctionalGroup !== "ketone"
    || !marker || analysis.tripleBondLocants.length) return false;
  const locants = analysis.doubleBondLocants.join(",");
  return new RegExp(`^a(?:-${locants}-)?${marker}`, "i").test(name.slice(rootStart + rootText.length));
}

/** Full parent spans are reserved for analyzed, saturated acyclic alkane parents. */
function isSaturatedAcyclicAlkaneParent(analysis: FragmentAnalysis, parent: string) {
  return analysis.family === "acyclic" && !analysis.primaryFunctionalGroup
    && analysis.functionalGroups.length === 0
    && analysis.doubleBondLocants.length === 0 && analysis.tripleBondLocants.length === 0
    && analysis.mainChain.length > 0 && /(?:ano|ane)$/i.test(parent);
}

/** Presentation only: every emitted text is copied from the currently displayed name. */
function deriveExistingReasoningNameFragments({
  analysis,
  displayedName,
  language,
  steps,
  canHighlight,
}: FragmentInput): Record<string, ReasoningNameFragment> {
  const fragments: Record<string, ReasoningNameFragment> = {};
  const name = displayedName.trim();
  if (!canHighlight || !/^[a-záéíóúüñ0-9, -]+$/i.test(name)) return fragments;
  const stepNumbers = new Set(steps.map((step) => step.number));
  const add = (number: string, text: string, label: string, kind: ReasoningNameFragment["kind"], start?: number) => {
    const literalMatches = start === undefined
      ? name.includes(text)
      : name.slice(start, start + text.length) === text;
    if (stepNumbers.has(number) && text && literalMatches) {
      fragments[number] = { text, label, kind, ...(start === undefined ? {} : { start }) };
    }
  };

  // These standard steps declare their roles; specialized ring-system steps
  // with the same numbers do not automatically acquire unrelated evidence.
  if (analysis.family === "cycloalkane"
    || (analysis.family === "aromatic" && analysis.primaryFunctionalGroup)) {
    const addRole = (role: ReasoningNameFragment["kind"], text: string, label: string,
      kind = role, start?: number) => {
      const step = steps.find((item) => item.nameRole === role);
      if (step) add(step.number, text, label, kind, start);
    };
    const localizedParent = localizedName(analysis.chainName, language);
    let parent = localizedParent.replace(/^ácido /, "");
    let parentStart = name.indexOf(parent);
    // Contextual translation can spell a substituted parent differently from
    // the isolated parent. In that case copy the literal cyclic parent only
    // when the whole displayed name agrees with the analyzed result.
    if (parentStart < 0 && analysis.family === "cycloalkane" && analysis.name
      && name === localizedName(analysis.name, language)) {
      const cyclicStart = /(?:ciclo|cyclo)[a-z]/i.exec(name)?.index;
      if (cyclicStart !== undefined) {
        parentStart = cyclicStart;
        parent = name.slice(cyclicStart);
      }
    }
    if (!parent || parentStart < 0 || name.lastIndexOf(parent) !== parentStart) return fragments;
    const ringLabel = language === "en"
      ? `${analysis.family === "aromatic" ? "Aromatic parent ring" : "Parent ring"} · ${analysis.mainChain.length} carbons`
      : `${analysis.family === "aromatic" ? "Anillo principal aromático" : "Anillo principal"} · ${analysis.mainChain.length} carbonos`;
    const groupLabel = analysis.primaryFunctionalLabel
      ? uiText(language, analysis.primaryFunctionalLabel)
      : uiText(language, "Grupo funcional principal");
    const primary = analysis.primaryFunctionalGroup;
    // Split only a supported systematic suffix from an explicit ring scaffold.
    // An indivisible functional parent is kept whole, without guessing morphemes.
    const suffixMatch = matchFunctionalParentSuffix(parent, primary, language);
    const scaffoldEnd = suffixMatch?.index ?? parent.length;
    let scaffold = parent.slice(0, scaffoldEnd).replace(/-$/, "").replace(/^ácido /, "");
    if (analysis.family === "cycloalkane" && analysis.doubleBondLocants.length + analysis.tripleBondLocants.length) {
      scaffold = /^[a-záéíóúüñ]+/i.exec(scaffold)?.[0] ?? scaffold;
    }
    const explicitRing = analysis.family === "aromatic"
      ? scaffold === localizedName("benceno", language)
      : /^(?:ciclo|cyclo)[a-z]+(?:-\d+(?:,\d+)*-[a-z]+)*$/i.test(scaffold);

    if (primary && (!suffixMatch || !explicitRing)) {
      if (/^[a-záéíóúüñ]+$/i.test(localizedParent)) {
        const phenolic=primary==="alcohol"&&analysis.family==="aromatic"
          &&analysis.functionalGroups.some(group=>group.kind==="alcohol"&&analysis.mainChain.includes(group.carbonId));
        addRole("function", parent, language === "en"
          ? phenolic?"Phenolic parent name":`Parent name with ${groupLabel.toLowerCase()}`
          : phenolic?"Nombre del padre fenólico":`Nombre del padre con ${groupLabel.toLowerCase()}`, "function", parentStart);
        addRole("parent", parent, ringLabel, "parent", parentStart);
      }
    } else if (primary && suffixMatch) {
      const writtenLocants = suffixMatch[1];
      const primaryLocants = analysis.functionalGroups
        .filter((group) => group.kind === primary)
        .map((group) => analysis.numberedAtoms.get(group.carbonId))
        .filter((locant): locant is number => locant !== undefined)
        .sort((left, right) => left - right).join(",");
      // Never borrow locants from a displayed name that disagrees with analysis.
      if (writtenLocants && primaryLocants && writtenLocants !== primaryLocants) return fragments;
      const scaffoldStart = parentStart + parent.indexOf(scaffold);
      addRole("parent", scaffold, ringLabel, "parent", scaffoldStart);
      const functionLabel = writtenLocants
        ? language === "en" ? `${groupLabel} locants, multiplicity and suffix`
          : `${groupLabel}: localizadores, multiplicidad y sufijo`
        : language === "en" ? `${groupLabel} suffix` : `Sufijo: ${groupLabel.toLowerCase()}`;
      addRole("function", suffixMatch[0], functionLabel, "function", parentStart + suffixMatch.index);
      if (writtenLocants) addRole("numbering", writtenLocants, language === "en"
        ? `${groupLabel} locants` : `Localizadores: ${groupLabel.toLowerCase()}`, "numbering", parentStart + suffixMatch.index);
    } else {
      const root = /^[a-z]+/i.exec(parent)?.[0];
      if (root && analysis.doubleBondLocants.length + analysis.tripleBondLocants.length) {
        addRole("parent", root, ringLabel, "parent", parentStart);
        addRole("numbering", parent.slice(root.length + 1), analysis.doubleBondLocants.length + analysis.tripleBondLocants.length === 1
          ? language === "en" ? "Multiple-bond locant" : "Localizador del enlace múltiple"
          : uiText(language, "Enlaces múltiples, localizadores y multiplicidad"), "unsaturation", parentStart + root.length + 1);
      } else if (explicitRing) {
        addRole("parent", parent, ringLabel, "parent", parentStart);
      }
    }

    const prefixStart = name.startsWith("ácido ") ? "ácido ".length : 0;
    const prefix = name.slice(prefixStart, parentStart);
    const accountedFor = analysis.substituents.length > 0
      && analysis.substituents.every((item) => {
        const named = localizedName(item.name, language);
        return !item.complex && named && prefix.includes(named)
          && (prefix === named || new RegExp(`(^|[^0-9])${item.locant}([^0-9]|$)`).test(prefix));
      });
    if (accountedFor) {
      addRole("substituent", prefix, uiText(language, "Sustituyentes y localizadores"), "substituent", prefixStart);
      if (!fragments[steps.find((step) => step.nameRole === "numbering")?.number ?? ""]) {
        const locants = /^\d+(?:,\d+)*/.exec(prefix)?.[0];
        if (locants) addRole("numbering", locants, language === "en"
          ? "Substituent locants" : "Localizadores de los sustituyentes", "numbering", prefixStart);
      }
    }
    return fragments;
  }

  if (analysis.family === "aromatic"
    && analysis.chainName === "benceno"
    && analysis.mainChain.length === 6
    && !analysis.primaryFunctionalGroup) {
    const parent = localizedName(analysis.chainName, language);
    if (!parent || !name.endsWith(parent)) return fragments;
    const prefix = name.slice(0, -parent.length);
    add("02", name.slice(-parent.length), language === "en" ? "Parent benzene ring" : "Anillo principal de benceno", "parent");
    if (!prefix || !analysis.substituents.length || analysis.substituents.some((item) => item.complex)) return fragments;

    if (analysis.substituents.length === 1) {
      const substituent = analysis.substituents[0];
      const named = localizedName(substituent.name, language);
      if (prefix !== named && prefix !== `${substituent.locant}-${named}`) return fragments;
      add("04", prefix, language === "en" ? "Substituent in the name" : "Sustituyente en el nombre", "substituent");
      if (prefix !== named) {
        add("03", prefix.slice(0, String(substituent.locant).length), language === "en" ? "Substituent locant" : "Localizador del sustituyente", "numbering");
      }
      return fragments;
    }

    const allGroupsAccountedFor = analysis.substituents.every((item) => {
      const named = localizedName(item.name, language);
      return named && prefix.includes(named)
        && new RegExp(`(^|[^0-9])${item.locant}([^0-9]|$)`).test(prefix);
    });
    if (allGroupsAccountedFor && prefix.length <= 48) {
      add("04", prefix, language === "en" ? "Prefixes and locants" : "Prefijos y localizadores", "substituent");
    }
    return fragments;
  }

  if (analysis.family !== "acyclic") return fragments;
  const parent = localizedName(analysis.chainName, language);
  const parentSuffix = matchFunctionalParentSuffix(parent, analysis.primaryFunctionalGroup, language);
  const stem = ["ketone", "alcohol", "aldehyde"].includes(analysis.primaryFunctionalGroup ?? "")
    ? parentSuffix ? parent.slice(0, parentSuffix.index).replace(/-$/, "") : undefined
    : /^[a-z]+/i.exec(parent)?.[0];
  const parentCarbonCount = analysis.mainChain.length;
  const chainLabel = language === "en"
    ? `Parent chain · ${parentCarbonCount} ${parentCarbonCount === 1 ? "carbon" : "carbons"}`
    : `Cadena principal · ${parentCarbonCount} ${parentCarbonCount === 1 ? "carbono" : "carbonos"}`;

  const multipleBondCount = analysis.doubleBondLocants.length + analysis.tripleBondLocants.length;
  if (multipleBondCount >= 2 && name.endsWith(parent)) {
    const root = /^[a-z]+/i.exec(parent)?.[0];
    const unsaturation = root ? parent.slice(root.length + 1) : "";
    const parentStart = name.length - parent.length;
    if (!root || !unsaturation) return fragments;

    add("02", root, chainLabel, "parent", parentStart);
    add("03", unsaturation, analysis.doubleBondLocants.length + analysis.tripleBondLocants.length === 1
      ? language === "en" ? "Multiple-bond locant" : "Localizador del enlace múltiple"
      : uiText(language, "Enlaces múltiples, localizadores y multiplicidad"), "unsaturation", parentStart + root.length + 1);

    const stereoPrefix = /^\((?:\d+[EZRS](?:,\d+[EZRS])*)\)-/.exec(name)?.[0] ?? "";
    const substituentStart = stereoPrefix.length;
    const substituentText = name.slice(substituentStart, parentStart);
    const containsEverySubstituent = analysis.substituents.length > 0
      && analysis.substituents.every((item) => {
        const substituentName = localizedName(item.name, language);
        const hasName = substituentName
          && new RegExp(`(?:^|[^a-z])${substituentName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?:$|[^a-z])`, "i").test(substituentText);
        const hasLocant = new RegExp(`(?:^|\\D)${item.locant}(?:\\D|$)`).test(substituentText);
        return Boolean(hasName && hasLocant);
      });
    if (containsEverySubstituent) {
      add("04", substituentText, uiText(language, "Sustituyentes y localizadores"), "substituent", substituentStart);
    }
    return fragments;
  }

  if (!stem) return fragments;

  if (["ketone", "alcohol", "aldehyde"].includes(analysis.primaryFunctionalGroup ?? "")
    && analysis.functionalGroups.length === 1
    && analysis.functionalGroups[0].kind === analysis.primaryFunctionalGroup
    && !analysis.substituents.length
    && !analysis.doubleBondLocants.length
    && !analysis.tripleBondLocants.length) {
    const locant = analysis.numberedAtoms.get(analysis.functionalGroups[0].carbonId);
    const suffix = parentSuffix?.[2];
    if (!suffix) return fragments;
    if (!locant || (analysis.primaryFunctionalGroup === "aldehyde" && locant !== 1)) return fragments;
    const tail = name.slice(stem.length);
    const functionLabel = analysis.primaryFunctionalGroup === "ketone"
      ? language === "en" ? "Ketone" : "cetona"
      : analysis.primaryFunctionalGroup === "alcohol"
        ? language === "en" ? "Alcohol" : "alcohol"
        : language === "en" ? "Aldehyde" : "aldehído";
    const spanishGroupPhrase = analysis.primaryFunctionalGroup === "ketone" ? "de la cetona" : `del ${functionLabel}`;
    const numberingLabel = language === "en" ? `${functionLabel} locant`
      : analysis.primaryFunctionalGroup === "ketone" ? "Localizador del carbonilo" : `Localizador del ${functionLabel}`;
    if (analysis.primaryFunctionalGroup !== "aldehyde" && tail === `-${locant}-${suffix}`) {
      add("01", name.slice(stem.length + 1), language === "en" ? `${functionLabel} locant and suffix` : `Posición y sufijo ${spanishGroupPhrase}`, "function");
      add("02", name.slice(0, stem.length), chainLabel, "parent");
      add("03", String(locant), numberingLabel, "numbering");
    } else if (tail === suffix) {
      add("01", name.slice(-suffix.length), language === "en" ? `${functionLabel} suffix` : `Sufijo ${spanishGroupPhrase}`, "function");
      add("02", name.slice(0, stem.length), chainLabel, "parent");
    } else if (analysis.primaryFunctionalGroup !== "aldehyde" && name === `${locant}-${stem}${suffix}`) {
      add("01", suffix, language === "en" ? `${functionLabel} suffix` : `Sufijo ${spanishGroupPhrase}`, "function");
      add("02", stem, chainLabel, "parent");
      add("03", String(locant), numberingLabel, "numbering");
    }
    return fragments;
  }

  if (!analysis.primaryFunctionalGroup
    && !analysis.functionalGroups.length
    && !analysis.substituents.length
    && analysis.doubleBondLocants.length + analysis.tripleBondLocants.length === 1
    && name.startsWith(stem)) {
    const isTriple = analysis.tripleBondLocants.length === 1;
    const locant = isTriple ? analysis.tripleBondLocants[0] : analysis.doubleBondLocants[0];
    const suffix = isTriple ? language === "en" ? "yne" : "ino" : language === "en" ? "ene" : "eno";
    if (name.slice(stem.length) === `-${locant}-${suffix}`) {
      add("02", name.slice(0, stem.length), chainLabel, "parent");
      add("03", name.slice(stem.length + 1), language === "en"
        ? `${isTriple ? "Triple" : "Double"} bond locant`
        : `Localizador del enlace ${isTriple ? "triple" : "doble"}`, "unsaturation");
    } else if (name === `${stem}${suffix}` && analysis.mainChain.length === 3 && locant === 1) {
      add("02", stem, chainLabel, "parent");
      add("03", suffix, language === "en"
        ? `${isTriple ? "Triple" : "Double"} bond`
        : `Enlace ${isTriple ? "triple" : "doble"}`, "unsaturation");
    }
    return fragments;
  }

  if (analysis.primaryFunctionalGroup || analysis.functionalGroups.length
    || analysis.doubleBondLocants.length || analysis.tripleBondLocants.length
    || !name.endsWith(parent)) return fragments;
  const prefix = name.slice(0, -parent.length);
  if (!prefix && !analysis.substituents.length) {
    add("02", name, chainLabel, "parent");
  } else if (analysis.substituents.length >= 1 && analysis.substituents.length <= 4
    && analysis.substituents.every((item) => !item.complex && item.name === analysis.substituents[0].name)) {
    const named = localizedName(analysis.substituents[0].name, language);
    const locants = analysis.substituents.map((item) => item.locant).sort((left, right) => left - right);
    const multiplier = ["", "", "di", "tri", "tetra"][locants.length];
    if (prefix === `${locants.join(",")}-${multiplier}${named}`) {
      add("02", name.slice(-parent.length), chainLabel, "parent");
      add("03", locants.join(","), language === "en"
        ? analysis.substituents.length > 1 ? "Substituent locants" : "Substituent locant"
        : analysis.substituents.length > 1 ? "Localizadores de los sustituyentes" : "Localizador del sustituyente", "numbering");
      add("04", prefix, language === "en" ? "Substituent and locants" : "Sustituyente y localizadores", "substituent");
    }
  }
  return fragments;
}

/** Recover the parent contribution beside the existing functional evidence. */
function parentNameEvidence(
  analysis: FragmentAnalysis, name: string, language: AppLanguage,
  evidence: ReturnType<typeof functionalNameEvidence>,
  legacy = false,
): ReasoningNameEvidence | undefined {
  if (!analysis.mainChain.length) return;
  if (analysis.family === "aromatic" && ["fenol", "anilina"].includes(analysis.chainName)) return;
  let parent = localizedName(analysis.chainName, language).replace(/^ácido /, "").replace(/ acid$/, "");
  if (analysis.primaryFunctionalGroup === "ester") {
    const acidPortion = /^(.*) de (.+)$/.exec(analysis.chainName)?.[1];
    if (!acidPortion) return;
    parent = localizedName(acidPortion, language);
  }
  const suffix = evidence.find((item) => item.kind === "function"
    && item.contributions.some((origin) => origin.role === "suffix"));
  let text: string;
  let start: number;
  if (suffix) {
    const parentSuffix = matchFunctionalParentSuffix(parent, analysis.primaryFunctionalGroup, language);
    if (!parentSuffix) return; // Indivisible retained parents keep their existing evidence.
    const root = /^[a-záéíóúüñ]+/i.exec(parent.slice(0, parentSuffix.index))?.[0];
    if (!root) return;
    start = name.lastIndexOf(root, suffix.start - root.length);
    if (start < 0) return;
    // A locanted unsaturation may intervene between the root and final function.
    const intervening = name.slice(start + root.length, suffix.start);
    const linkingVowel = hasWrittenCyclicKetoneLinkingVowel(analysis, name, root, start);
    const saturatedLinkingVowel = legacy && analysis.family === "acyclic" && root.endsWith("an")
      && !analysis.doubleBondLocants.length && !analysis.tripleBondLocants.length
      && intervening === (language === "en" ? "e" : "o");
    // Legacy can move the multiple-bond locant before the stem: 3-buten-2-one.
    // Keep its written "en" separate from both "but" and the functional suffix.
    const legacyUnsaturation = legacy && analysis.family === "acyclic" && [
      analysis.doubleBondLocants.length ? unsaturationMorpheme(intervening, "double") : "",
      analysis.tripleBondLocants.length ? unsaturationMorpheme(intervening, "triple") : "",
    ].some(marker => marker && /^-?(?:\d+(?:,\d+)*-)?$/.test(intervening.slice(marker.length)));
    if (!/^(?:-(?:\d+(?:,\d+)*-)?[a-z]+)*-?$/i.test(intervening)
      && !linkingVowel && !saturatedLinkingVowel && !legacyUnsaturation) return;
    text = name.slice(start, start + root.length + Number(linkingVowel || saturatedLinkingVowel));
  } else if (!analysis.primaryFunctionalGroup
    && (analysis.family === "acyclic" || analysis.family === "aromatic" && analysis.chainName === "benceno")
    && name.endsWith(parent)) {
    text = isSaturatedAcyclicAlkaneParent(analysis, parent)
      ? parent : /^[a-z]+/i.exec(parent)?.[0] ?? "";
    start = name.length - parent.length;
  } else if (!analysis.primaryFunctionalGroup && analysis.family === "acyclic" && analysis.name?.endsWith(analysis.chainName)
    && name === localizedName(analysis.name, language)) {
    // Contextual localization can spell a root differently from its isolated
    // parent. Copy the residual only after every analyzed prefix is accounted for.
    const prefixes = evidence.filter((item) => item.kind === "substituent").sort((a, b) => a.start - b.start);
    if (!prefixes.length || prefixes.length !== new Set(analysis.substituents.map((item) => item.name)).size) return;
    let cursor = 0;
    for (const prefix of prefixes) {
      if (!/^-?$/.test(name.slice(cursor, prefix.start))) return;
      cursor = prefix.start + prefix.text.length;
    }
    start = cursor;
    text = name.slice(start);
    if (!/^[a-z]+$/i.test(text)) return;
  } else return;
  if (!text) return;
  if (!text.endsWith("a") && hasWrittenCyclicKetoneLinkingVowel(analysis, name, text, start)) text += "a";
  const ring = analysis.family !== "acyclic";
  const label = language === "en"
    ? `${analysis.family === "aromatic" ? "Aromatic parent ring" : ring ? "Parent ring" : "Parent chain"} · ${analysis.mainChain.length} carbons`
    : `${analysis.family === "aromatic" ? "Anillo principal aromático" : ring ? "Anillo principal" : "Cadena principal"} · ${analysis.mainChain.length} carbonos`;
  return { text, start, label, kind: "parent", atomIds: analysis.mainChain };
}

/** Presentation evidence, never a naming rule: distinguish the numerical root
 * from written chain morphology and the complete functional component. */
export function deriveLegacyParentNamePresentation(analysis: FragmentAnalysis, name: string, language: AppLanguage) {
  // Retained aromatic parents do not derive their names from alkane roots.
  if (analysis.family === "aromatic") return;
  const root = IUPAC_ROOTS[analysis.mainChain.length];
  if (!root) return;
  const numericalRoot = language === "en" ? englishIupacRoot(root) : root;
  const evidence = functionalNameEvidence(analysis, name, language);
  const parent = parentNameEvidence(analysis, name, language, evidence, true);
  const saturatedFragment = !analysis.doubleBondLocants.length && !analysis.tripleBondLocants.length
    && parent?.text.startsWith(`${numericalRoot}an`) ? `${numericalRoot}an` : undefined;
  const suffix = evidence.find(item => item.contributions.some(origin => origin.role === "suffix"));
  // Include written parent locants, but leave ester O-alkyls and substituents out.
  const precedingLocants = parent?.start === undefined ? undefined
    : /(?:^|-)(\d+(?:,\d+)*-)$/.exec(name.slice(0, parent.start))?.[1];
  const acidMarker = evidence.find(item => item.contributions.some(origin => origin.role === "acid-marker"));
  const componentStart = parent?.start === undefined ? undefined
    : language === "es" && acidMarker ? acidMarker.start : parent.start - (precedingLocants?.length ?? 0);
  const functionalComponent = suffix && componentStart !== undefined && parent?.start !== undefined && suffix.start >= parent.start
    ? name.slice(componentStart, language === "en" && acidMarker
      ? acidMarker.start + acidMarker.text.length : suffix.start + suffix.text.length) : undefined;
  return { numericalRoot, saturatedFragment, parent, functionalComponent };
}

/** Legacy display adapters locate literal spans only after the selected profile's
 * analyzed graph and generated name agree. Chemistry and locants still come from Analysis. */
function deriveLegacyConventionFragments(input: FragmentInput): Record<string, ReasoningNameFragment> {
  const { analysis, displayedName, language, steps } = input;
  const name = displayedName.trim();
  const legacyProfile = input.convention === "iupac-1979-es" || input.convention === "iupac-1979-legacy-en";
  if (!input.canHighlight || !legacyProfile || !["acyclic", "cycloalkane"].includes(analysis.family)
    || !input.generatedNames?.includes(name)) return {};
  const fragments: Record<string, ReasoningNameFragment> = {};
  const stepFor = (role: ReasoningNameFragment["kind"]) => steps.find((step) => step.nameRole === role);
  const add = (role: ReasoningNameFragment["kind"], text: string, label: string, start: number, kind = role) => {
    const step = stepFor(role);
    if (step && text && start >= 0 && name.slice(start, start + text.length) === text) {
      const fragment: ReasoningNameEvidence = { text, start, label, kind,
        ...(role === "parent" ? { atomIds: analysis.mainChain } : {}) };
      const previous = fragments[step.number];
      if (previous) {
        if (![previous, ...(previous.additionalFragments ?? [])].some((item) => item.text === text && item.start === start)) {
          previous.additionalFragments ??= [];
          previous.additionalFragments.push(fragment);
        }
      } else fragments[step.number] = fragment;
    }
  };
  const presentation = deriveLegacyParentNamePresentation(analysis, name, language);
  const root = presentation?.numericalRoot ?? "";
  if (!root) return fragments;
  const ring = analysis.family === "cycloalkane";
  const rootText = ring
    ? `${language === "en" ? "cyclo" : "ciclo"}${root}`
    : root;
  const functionalEvidence = functionalNameEvidence(analysis, name, language);
  const parentEvidence = presentation?.parent;
  const functionalSuffixStart = functionalEvidence.find((item) => item.contributions.some((origin) => origin.role === "suffix"))?.start;
  // Prefer the morphologically verified parent position. In a legacy nonanone,
  // the last "non" crosses into "one" and cannot identify the parent root.
  const radicalStart = parentEvidence && name.startsWith(rootText, parentEvidence.start)
    ? parentEvidence.start!
    : name.lastIndexOf(rootText, functionalSuffixStart === undefined ? name.length : functionalSuffixStart - rootText.length);
  const writtenRootText = !ring && parentEvidence?.start === radicalStart
    ? parentEvidence.text
    : radicalStart >= 0 && hasWrittenCyclicKetoneLinkingVowel(analysis, name, rootText, radicalStart)
    ? `${rootText}a` : rootText;
  const rootStart = radicalStart;
  if (rootStart < 0) return fragments; // Retained parents keep their existing indivisible evidence.
  const prefixEnd = rootStart;
  if (rootStart >= 0) {
    add("parent", writtenRootText,
      language === "en" ? `${ring ? "Parent ring" : "Parent chain"} · ${analysis.mainChain.length} carbons`
        : `${ring ? "Anillo principal" : "Cadena principal"} · ${analysis.mainChain.length} carbonos`, rootStart);
  }

  const unsaturationStep = stepFor("unsaturation");
  if (unsaturationStep) {
    const contributions = deriveUnsaturationNameContributions(analysis, name, language, input.generatedNames, input.convention);
    const [first, ...rest] = contributions;
    const multiplicity = deriveCyclicKetoneMultiplicityEvidence(analysis, name, language, input.generatedNames, input.convention);
    if (first) fragments[unsaturationStep.number] = { ...first, additionalFragments: [...rest, ...(multiplicity ? [multiplicity] : [])] };
  }

  const suffixes: Record<string, string> = {
    alcohol: "ol", ketone: language === "en" ? "one" : "ona",
    aldehyde: ring ? language === "en" ? "carbaldehyde" : "carbaldehído" : "al",
    carboxylicAcid: language === "en" ? "carboxylic acid" : "carboxílico",
  };
  const suffix = analysis.primaryFunctionalGroup ? suffixes[analysis.primaryFunctionalGroup] : undefined;
  const suffixStart = suffix ? name.lastIndexOf(suffix) : -1;
  if (suffix && suffixStart >= 0) {
    const functionGroupName = language === "en"
      ? analysis.primaryFunctionalGroup === "alcohol" ? "Alcohol" : analysis.primaryFunctionalGroup === "ketone" ? "Ketone" : analysis.primaryFunctionalGroup === "aldehyde" ? "Aldehyde" : "Carboxylic acid"
      : analysis.primaryFunctionalGroup === "alcohol" ? "Alcohol" : analysis.primaryFunctionalGroup === "ketone" ? "Cetona" : analysis.primaryFunctionalGroup === "aldehyde" ? "Aldehído" : "Ácido carboxílico";
    add("function", suffix, language === "en" ? `${functionGroupName} suffix` : `Sufijo: ${functionGroupName.toLowerCase()}`, suffixStart);
    const locants = analysis.functionalGroups
      .filter((group) => group.kind === analysis.primaryFunctionalGroup)
      .map((group) => analysis.numberedAtoms.get(group.carbonId))
      .filter((locant): locant is number => locant !== undefined);
    if (locants.length) {
      const locantText = locants.sort((a, b) => a - b).join(",");
      const pattern = new RegExp(`(?:^|\\D)(${locantText})(?=\\D|$)`, "g");
      const matches = [...name.slice(0, suffixStart).matchAll(pattern)];
      const match = matches.at(-1);
      if (match?.index !== undefined) {
        const start = match.index + match[0].indexOf(match[1]);
        add("numbering", match[1], language === "en" ? `${functionGroupName} locant${locants.length > 1 ? "s" : ""}` : `Localizador${locants.length > 1 ? "es" : ""} de ${functionGroupName.toLowerCase()}`, start);
      }
    }
  }

  if (prefixEnd > 0 && analysis.substituents.length) {
    for (const item of analysis.substituents) {
      const substituent = localizedName(item.name, language);
      const written = `${item.locant}-${substituent}`;
      const start = name.indexOf(written);
      if (start < 0 || start >= prefixEnd || start + written.length > prefixEnd) continue;
      add("substituent", written, language === "en" ? "Substituent and locant" : "Sustituyente y localizador", start);
      add("numbering", String(item.locant), language === "en" ? "Substituent locant" : "Localizador del sustituyente", start);
    }
  }
  return fragments;
}

/** Extend the existing evidence/targets; one step can own several disjoint spans. */
export function deriveReasoningNameFragments(input: FragmentInput): Record<string, ReasoningNameFragment> {
  const fragments = { ...deriveExistingReasoningNameFragments(input), ...deriveLegacyConventionFragments(input) };
  const { analysis, displayedName, language, steps, canHighlight } = input;
  const name = displayedName.trim();
  const complexEther = analysis.substituents.some((item) => item.complex
    && analysis.functionalGroups.some((group) => group.kind === "ether" && group.atomIds?.length
      && item.atomIds?.length === group.atomIds.length
      && group.atomIds.every((id) => item.atomIds!.includes(id))));
  const complexAryl = analysis.substituents.some((item) => item.complex && item.aryl);
  const stereo = verifiedStereoPrefix(input);
  // Parentheses are accepted only when they wrap an analyzed substituent at
  // its assigned parent locant. This keeps the character gate from discarding
  // ordinary branched substituents while refusing unparsed parenthetical text.
  const nameWithVerifiedSubstituentParentheses = analysis.substituents.reduce((text, item) => {
    const substituent = localizedName(item.name, language);
    const written = `${item.locant}-(${substituent})`;
    return text.includes(written) ? text.replace(written, `${item.locant}-${substituent}`) : text;
  }, name);
  const verifiedParentheses = !/[()]/.test(nameWithVerifiedSubstituentParentheses)
    && /^[a-záéíóúüñ0-9, -]+$/i.test(nameWithVerifiedSubstituentParentheses);
  const supportedText = /^[a-záéíóúüñ0-9, -]+$/i.test(name)
    || verifiedParentheses
    || stereo && /^[a-záéíóúüñ0-9, -]+$/i.test(name.slice(stereo.prefixStart + stereo.text.length + 1))
    || (complexEther || complexAryl) && /^[a-záéíóúüñ0-9(), -]+$/i.test(name);
  if (!canHighlight || !supportedText
    || !["acyclic", "cycloalkane", "aromatic"].includes(analysis.family)) return fragments;
  // Consume the analyzed result or an available local profile output. The caller
  // supplies the existing selector's results; this layer never creates variants.
  if (name !== localizedName(analysis.name ?? analysis.chainName, language)
    && !input.generatedNames?.includes(name)
    && !Object.keys(fragments).length) return fragments;
  const evidence = functionalNameEvidence(analysis, name, language);
  const stereoStep = steps.find(step => step.nameRole === "stereo");
  if (stereo && stereoStep) {
    const fragmentsForStereo: ReasoningNameEvidence[] = stereo.tetrahedralDescriptors.map(center=>{
      const text=`${center.locant}${center.configuration}`;
      return {text,start:stereo.prefixStart+stereo.text.indexOf(text),kind:"stereo",semanticId:`stereo:rs:${center.atomId}`,
        label:language==="en"?`R/S descriptor at C${center.locant}`:`Descriptor R/S en C${center.locant}`,
        atomIds:[center.atomId],bondIds:[],locant:center.locant,
        explicitTarget:{atomIds:[center.atomId],bondIds:[],locants:[[center.atomId,center.locant]]}};
    });
    for (const descriptor of stereo.descriptors) {
      const alkeneEvidence = input.molecule
        ? inspectDoubleBondCipPriorities(input.molecule, descriptor.atomIds[0], descriptor.atomIds[1]) : null;
      if (alkeneEvidence && alkeneEvidence.configuration !== descriptor.configuration) continue;
      const locant = descriptor.locant;
      const [firstAtom, secondAtom] = descriptor.atomIds;
      const bondIds: [number, number][] = [[Math.min(firstAtom, secondAtom), Math.max(firstAtom, secondAtom)]];
      const descriptorText = stereo.unlocanted ? descriptor.configuration : `${locant}${descriptor.configuration}`;
      const descriptorFragment: ReasoningNameEvidence = { text: descriptorText,
        start: stereo.prefixStart + stereo.text.indexOf(descriptorText),
        kind: "stereo", semanticId: `stereo:ez:${locant}`,
        label: language === "en" ? `E/Z descriptor at position ${locant}` : `Descriptor E/Z en la posición ${locant}`,
        bondType: "double", locant, atomIds: descriptor.atomIds, bondIds,
        explicitTarget: { atomIds: descriptor.atomIds, bondIds,
          locants: [[descriptor.atomIds[0], locant]] },
        explanation: language === "en"
          ? `The double bond C${locant}=C${locant + 1} is stereogenic. At each end the two ligands have different CIP priorities; the higher-priority ligands are ${descriptor.configuration === "E" ? "on opposite sides" : "on the same side"}, so the descriptor is ${descriptor.configuration}. The locant is C${locant} in the parent chain.`
          : `El enlace doble C${locant}=C${locant + 1} es estereogénico. En cada extremo, los ligandos tienen prioridades CIP distintas; los de mayor prioridad quedan ${descriptor.configuration === "E" ? "en lados opuestos" : "del mismo lado"}, por lo que el descriptor es ${descriptor.configuration}. El localizador C${locant} pertenece a la cadena principal.` };
      fragmentsForStereo.push(descriptorFragment);
      const locantText = String(locant);
      if (!stereo.unlocanted) fragmentsForStereo.push({ text: locantText, start: stereo.prefixStart + stereo.text.indexOf(locantText),
        kind: "numbering", semanticId: `stereo:ez:${locant}:locant`, locant, atomIds: [descriptor.atomIds[0]], bondIds: [],
        explicitTarget: { atomIds: [descriptor.atomIds[0]], bondIds: [], locants: [[descriptor.atomIds[0], locant]] },
        label: language === "en" ? `Parent-chain locant C${locant}` : `Localizador de la cadena principal C${locant}`,
        explanation: language === "en" ? `This locant identifies the C${locant}=C${locant + 1} stereogenic bond in the parent chain.`
          : `Este localizador identifica el enlace estereogénico C${locant}=C${locant + 1} de la cadena principal.` });
      for (const [sideIndex, pair] of (alkeneEvidence?.sides ?? []).entries()) {
        const endpointLocant = locant + sideIndex;
        for (const priority of pair) {
          const rank = priority.rank, isHigh = rank === 1;
          const difference = priority.firstDifference;
          const comparison = difference
            ? language === "en"
              ? `At the first point where these branches differ, ${cipElement(difference.higherAtomicNumber, language)} outranks ${cipElement(difference.lowerAtomicNumber, language)}.`
              : `En el primer punto donde difieren estas ramas, ${cipElement(difference.higherAtomicNumber, language)} tiene prioridad sobre ${cipElement(difference.lowerAtomicNumber, language)}.`
            : "";
          if (priority.atomId === null) continue;
          const element = input.analysis.mainChain.includes(priority.atomId)
            ? language === "en" ? "parent-chain carbon" : "carbono de la cadena principal"
            : language === "en" ? "substituent" : "sustituyente";
          const branchFragment: ReasoningNameEvidence = { text: language === "en"
            ? `C${endpointLocant} · ${isHigh ? "higher" : "lower"}-priority ligand`
            : `C${endpointLocant} · ligando de prioridad ${isHigh ? "mayor" : "menor"}`,
            structuralReference: "cip-priority-branch",
            kind: "stereo", semanticId: `stereo:ez:${locant}:C${endpointLocant}:priority${rank}`,
        label: language === "en" ? `Select the ${isHigh ? "higher" : "lower"}-priority ligand at C${endpointLocant}`
              : `Seleccionar el ligando de prioridad ${isHigh ? "mayor" : "menor"} en C${endpointLocant}`,
            atomIds: priority.branchAtomIds, bondIds: priority.branchBondIds,
            explanation: language === "en" ? `This is the ${element} attached to C${endpointLocant}. ${comparison}`
              : `Este es el ${element} unido a C${endpointLocant}. ${comparison}` };
          fragmentsForStereo.push(branchFragment);
        }
      }
    }
    const [first, ...rest] = fragmentsForStereo;
    if (first) fragments[stereoStep.number] = { ...first, additionalFragments: rest };
  }
  const unsaturationStep = steps.find((step) => step.nameRole === "unsaturation");
  if (unsaturationStep) {
    const contributions = deriveUnsaturationNameContributions(analysis, name, language, input.generatedNames, input.convention);
    const [first, ...rest] = contributions;
    // An unsaturated substituent is already represented under step 04. Step 07
    // explains the bond's location and naming consequence in prose; duplicating
    // that same name span here would create a second card for the same entity.
    const multiplicity = deriveCyclicKetoneMultiplicityEvidence(analysis, name, language, input.generatedNames, input.convention);
    if (first) fragments[unsaturationStep.number] = { ...first, additionalFragments: [...rest, ...(multiplicity ? [multiplicity] : [])] };
  }
  const parentStep = steps.find((step) => step.nameRole === "parent");
  // A supplied Legacy EN name can accompany the current analysis in Practice.
  // Its verified bond spans establish the moved locant; keep the parent root
  // separate, without replacing an existing selected-profile parent fragment.
  const legacyParentMissing = Boolean(parentStep && !fragments[parentStep.number] && language === "en"
    && input.generatedNames?.includes(name) && name !== localizedName(analysis.name ?? analysis.chainName, language)
    && unsaturationStep && fragments[unsaturationStep.number]?.semanticId);
  const parent = parentNameEvidence(analysis, name, language, evidence, legacyParentMissing);
  if (parent && parentStep) {
    const previous = fragments[parentStep.number];
    if (!previous || previous.text === parent.text
      || evidence.some((item) => item.kind === "function" && item.start >= (previous.start ?? name.indexOf(previous.text))
        && item.start + item.text.length <= (previous.start ?? name.indexOf(previous.text)) + previous.text.length)) {
      fragments[parentStep.number] = { ...parent, ...(previous?.text === parent.text ? { label: previous.label } : {}) };
    }
  }
  for (const item of evidence) {
    const step = steps.find((candidate) => candidate.nameRole === item.kind);
    if (!step) continue;
    const previous = fragments[step.number];
    if (!previous) {
      fragments[step.number] = item;
      continue;
    }
    const previousStart = previous.start ?? name.indexOf(previous.text);
    // A recognizable suffix must not inherit a broad retained-parent claim.
    if (item.kind === "function" && item.contributions[0]?.role === "suffix" && parent
      && previousStart < parent.start! + parent.text.length
      && previousStart + previous.text.length > parent.start!) {
      fragments[step.number] = item;
      continue;
    }
    if (previous.text === item.text && previousStart === item.start
      || previous.kind === "function" && item.contributions[0]?.role === "suffix"
        && item.start >= previousStart && item.start + item.text.length <= previousStart + previous.text.length) {
      previous.contributions = item.contributions;
      if (item.atomIds) previous.atomIds = item.atomIds;
    } else {
      previous.additionalFragments ??= [];
      previous.additionalFragments.push(item);
    }
  }
  const numberingStep = steps.find((step) => step.nameRole === "numbering");
  if (numberingStep) {
    for (const item of evidence) {
      const locants = /^\d+(?:,\d+)*/.exec(item.text)?.[0];
      if (!locants) continue;
      const written: ReasoningNameEvidence = { text: locants, start: item.start,
        label: uiText(language, "Numeración razonada"), kind: "numbering" };
      const previous = fragments[numberingStep.number];
      if (!previous) fragments[numberingStep.number] = written;
      else if (![previous, ...(previous.additionalFragments ?? [])].some((fragment) =>
        fragment.text === locants && (fragment.start ?? name.indexOf(fragment.text)) === item.start)) {
        previous.additionalFragments ??= [];
        previous.additionalFragments.push(written);
      }
    }
  }
  // Historical prefixes put the attachment locant before the substituent.
  // Keep both concepts directly reachable: "3" -> numbering, "propil" ->
  // substituent. Only split spans already supported by the analyzed prefixes.
  if (numberingStep && (input.convention === "iupac-1979-es" || input.convention === "iupac-1979-legacy-en")) {
    for (const fragment of Object.values(fragments).flatMap((item) => [item, ...(item.additionalFragments ?? [])])) {
      if (fragment.kind !== "substituent") continue;
      const match = /^(\d+(?:,\d+)*)-/.exec(fragment.text);
      if (!match || !match[1].split(",").every((value) => analysis.substituents.some((item) => item.locant === Number(value)))) continue;
      const start = fragment.start ?? name.indexOf(fragment.text);
      const numbered: ReasoningNameEvidence = { text: match[1], start,
        label: uiText(language, "Numeración razonada"), kind: "numbering" };
      const previous = fragments[numberingStep.number];
      if (!previous) fragments[numberingStep.number] = numbered;
      else if (![previous, ...(previous.additionalFragments ?? [])].some((item) =>
        item.kind === "numbering" && item.text === numbered.text
          && (item.start ?? name.indexOf(item.text)) === start)) {
        previous.additionalFragments ??= [];
        previous.additionalFragments.push(numbered);
      }
      fragment.start = start + match[0].length;
      fragment.text = fragment.text.slice(match[0].length);
    }
  }
  // Retained functional parents (phenol/aniline) are intentionally indivisible.
  const functionStep = steps.find((step) => step.nameRole === "function");
  const retained = functionStep ? fragments[functionStep.number] : undefined;
  if (retained && !retained.contributions && analysis.primaryFunctionalGroup) {
    retained.contributions = analysis.functionalGroups
      .filter((group) => group.kind === analysis.primaryFunctionalGroup)
      .map((group) => ({ group: group.kind, role: "suffix", atomIds: group.atomIds ?? [group.carbonId] }));
  }
  for (const fragment of Object.values(fragments)) {
    const candidates = [fragment, ...(fragment.additionalFragments ?? [])];
    const unique: ReasoningNameEvidence[] = [];
    for (const candidate of candidates) {
      const start = candidate.start ?? name.indexOf(candidate.text);
      const duplicate = start >= 0 && start + candidate.text.length <= name.length
        ? unique.find((item) => item.kind === candidate.kind
        && (item.start ?? name.indexOf(item.text)) === start
        && item.text === candidate.text && item.semanticId === candidate.semanticId)
        : undefined;
      if (!duplicate) {
        unique.push(candidate);
        continue;
      }
      if (candidate.contributions?.length) {
        duplicate.contributions = [...(duplicate.contributions ?? []), ...candidate.contributions]
          .filter((item, index, all) => all.findIndex((other) => other.group === item.group
            && other.role === item.role && other.atomIds.join(",") === item.atomIds.join(",")) === index);
      }
      if (candidate.atomIds?.length) duplicate.atomIds = [...new Set([...(duplicate.atomIds ?? []), ...candidate.atomIds])];
      if (candidate.bondIds?.length) duplicate.bondIds = [...(duplicate.bondIds ?? []), ...candidate.bondIds]
        .filter((item, index, all) => all.findIndex((other) => other.join(",") === item.join(",")) === index);
    }
    fragment.additionalFragments = unique.slice(1);
    if (unique[0]) {
      fragment.text = unique[0].text;
      fragment.start = unique[0].start;
      fragment.kind = unique[0].kind;
      fragment.semanticId = unique[0].semanticId;
      fragment.contributions = unique[0].contributions;
      fragment.atomIds = unique[0].atomIds;
      fragment.bondIds = unique[0].bondIds;
    }
    if (!fragment.additionalFragments.length) delete fragment.additionalFragments;
  }
  // Detection is kept separate from name role: nitro can be a detected
  // functional group while being cited only as a prefix (or alongside a
  // different suffix function). The graph projector validates each motif.
  const nitroGroups = analysis.functionalGroups.filter(group => group.kind === "nitro" && group.atomIds?.length);
  const nitroStep = steps.find(step => step.number === "01");
  if (canHighlight && nitroStep && nitroGroups.length) {
    const item: ReasoningNameEvidence = {
      text: language === "en" ? `Nitro groups (×${nitroGroups.length})` : `Grupos nitro (×${nitroGroups.length})`,
      label: language === "en" ? "Detected functional groups; cited as prefixes" : "Grupos funcionales detectados; se citan como prefijos",
      kind: "function", semanticId: "detected:nitro-groups", structuralReference: "detected-nitro-groups",
      atomIds: [...new Set(nitroGroups.flatMap(group => group.atomIds ?? []))],
    };
    const previous = fragments[nitroStep.number];
    if (!previous) fragments[nitroStep.number] = item;
    else if (![previous, ...(previous.additionalFragments ?? [])].some(part => part.semanticId === item.semanticId)) {
      previous.additionalFragments ??= [];
      previous.additionalFragments.push(item);
    }
  }
  return fragments;
}
