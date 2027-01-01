import type { AppLanguage } from "./i18n.ts";
import type { GeneratedMolecule } from "./name-to-molecule.ts";
import type { ValidatedNameDerivation } from "./validated-name-derivation.ts";
import { presentValidatedSystematicName, reconcileSystematicName } from "./validated-name-derivation.ts";
import type { ParentSelectionEvidence } from "./reasoning-parent-selection.ts";

/** Report missing proof without promoting local structural evidence to FULL. */
export function missingGlobalDerivationEvidence(parent: ParentSelectionEvidence | undefined): {
  parentAdmissibility: boolean; unexaminedParents: boolean;
} {
  return {
    parentAdmissibility: !parent || parent.reconciliation !== "verified"
      && parent.candidates.some(candidate => candidate.nomenclaturalAdmissibility === "candidate-unverified"),
    unexaminedParents: !!parent?.candidates.some(candidate => candidate.status === "not-compared"),
  };
}

export type DerivationConsistencyStatus = "verified" | "unverified" | "profile-mismatch";

/** Resolves which already available structural proof applies to the active
 * name/profile. A localized Current presentation may reuse its exact source
 * proof; other profile/name fallbacks must reconcile independently. */
export function resolveDerivationConsistency(input: {
  molecule: GeneratedMolecule;
  activeName: string;
  activeProfile: "current" | "legacy";
  language: AppLanguage;
  currentSourceName?: string | null;
}): {
  status: DerivationConsistencyStatus;
  derivation: ValidatedNameDerivation | null;
  otherEvidence: ValidatedNameDerivation | null;
  canonicalDerivation?: ValidatedNameDerivation | null;
} {
  // Preserve the canonical structural proof when its verified presentation
  // matches the active localized name. Consumers project localized spans separately.
  const source = input.currentSourceName ? reconcileSystematicName(input.molecule,input.currentSourceName) : null;
  const activeDerivation = reconcileSystematicName(input.molecule, input.activeName);
  if (activeDerivation?.evidence && (activeDerivation.evidence.profile==="current" || ["acyclic-aryl-amine","substituted-alkanamide","aminoalkyl-benzenediol"].includes(activeDerivation.evidence.construction)) && input.activeProfile !== "current")
    return { status: "profile-mismatch", derivation: null, otherEvidence: activeDerivation };
  if (activeDerivation) return { status: "verified", derivation: activeDerivation, otherEvidence: null,
    canonicalDerivation:input.activeProfile==="current" ? source??activeDerivation : null };

  const currentEvidence = input.currentSourceName
    ? reconcileSystematicName(input.molecule, input.currentSourceName) : null;
  if (currentEvidence && input.activeProfile === "current"
    && presentValidatedSystematicName(currentEvidence, input.language).name === input.activeName) {
    return { status: "verified", derivation: currentEvidence, otherEvidence: null, canonicalDerivation:currentEvidence };
  }
  if (currentEvidence) return { status: "profile-mismatch", derivation: null, otherEvidence: currentEvidence };
  return { status: "unverified", derivation: null, otherEvidence: null };
}
