"use client";

import {
  Fragment,
  type ChangeEvent,
  type CSSProperties,
  type DragEvent as ReactDragEvent,
  type FormEvent,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useReducer,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { attachedCarbonTopology } from "./attached-carbon-topology.ts";
import { acylOxygenRole } from "./acyl-oxygen.ts";
import { playSound, readSoundEnabled, setSoundEnabled, writeSoundEnabled } from "./sound";
import { PracticePanel } from "./practice-panel";
import { DocxExportPanel } from "./docx-export-panel";
import type { BuildEditorProps } from "./practice-build-editor";
import { createStructuralAnswerEvaluator, createBuildSubmissionValidator } from "./practice-structural-answer";
import { createPracticeQuestionGenerator } from "./practice-question";
import { createDeterministicDistractorEngine } from "./practice-distractor-engine";
import { createPracticeReviewer, reviewBondId } from "./practice-review";
import type { ReviewHighlights } from "./practice-review";
import { calculatePracticeMolecule2DLayout } from "./practice-molecule-layout";
import { buildSemiDevelopedRenderModel } from "./semi-developed-renderer";
import { SemiDevelopedAtomSvg, SemiDevelopedStereoBadgeSvg } from "./semi-developed-svg-renderer";
import {
  DEFAULT_SEMI_DEVELOPED_STEREO_DISPLAY,
  getSemiDevelopedStereoCenters,
  normalizeSemiDevelopedStereoDisplay,
  readSemiDevelopedStereoDisplay,
  writeSemiDevelopedStereoDisplay,
  type SemiDevelopedStereoDisplay,
} from "./semi-developed-stereo";
import { getSemiDevelopedBounds } from "./semi-developed-layout";
import { createRestrictedChemicalGenerator } from "./exercise-chemical-generator";
import { createExerciseChemistryOracles } from "./exercise-chemistry-oracles";
import { buildHydrocarbonFromIupacName } from "./name-to-molecule";
import { findExactDecalinFusion, type FusedRingJunctionStereo } from "./fused-junction-stereochemistry.ts";
import type { FusedTricyclicStereochemistry } from "./fused-tricyclic-stereochemistry.ts";
import type { FusedPolycyclicStereochemistry } from "./fused-polycyclic-stereochemistry.ts";
import { inspectHydroxyalkyl, inspectAminoalkyl, inspectOxoalkyl, type HydroxyalkylEvidence, type AminoalkylEvidence, type OxoalkylEvidence } from "./hydroxyalkyl-substituent";
import { deriveStructuralComponents, hasStereochemicalCorrespondence } from "./structural-derivation";
import { presentValidatedSystematicName, reconcileGeometricNameAlternative, reconcileSystematicName, selectEquivalentAssignment, selectVerifiedLocalizedPresentation } from "./validated-name-derivation";
import { localizeCompositionalExternalName } from "./compositional-external-localization";
import { classifyValidatedStructureColors, structuralBondKey } from "./structural-color-classification";
import { resolveDerivationConsistency } from "./derivation-consistency";
import { addDoubleBondEvidence, addTetrahedralStereoEvidence, buildStructuralPriorityReasoning, buildValidatedPriorityReasoning, shouldShowStructuralPriorityReasoning, type PriorityReasoningStep } from "./reasoning-derivation-adapter";
import { applyLocalDerivedMultiplicity } from "./component-pedagogy-evidence";
import { selectLocalInitialDecision, renderPedagogicalDecisionPlan, initialDecisionRationale, hasPedagogicalRationale, type PedagogicalDecision } from "./pedagogical-decision-model";
import { displayedRationale } from "./semantic-control-deduplication";
import { compareGeometricNumbering, compareTetrahedralNumbering, geometricNumberingDecision, numberingDecision, numberingDecisionRationale, numberingDecisionSummary,
  prefixCitationExplanation, tetrahedralNumberingDecision, type GeometricNumberingEvidence, type TetrahedralNumberingEvidence } from "./numbering-pedagogy";
import { buildBranchCountingGuides, buildValidatedVisualNumbering } from "./visual-numbering";
import { selectedAromaticCarboxylCarbonContext } from "./selected-atom-context";
import { englishIupacRoot, IUPAC_ROOTS } from "./iupac-prefixes";
import {
  localizeChemicalNameForDisplay,
  translateSpanishIupacForDisplay,
  translateSpanishIupacToOpsin,
} from "./iupac-name-normalization";
import { resolveIupacNameState } from "./iupac-name-state";
import {
  getSubstituentAlias,
  localizeCommonSubstituentAlias,
} from "./substituent-aliases";
import {
  type AppLanguage,
  detectInitialLanguage,
  dynamicUiText,
  englishReasoningTitle,
  LANGUAGE_STORAGE_KEY,
  languagePath,
  pageMetadata,
  translateCommonName,
  uiText,
} from "./i18n";
import {
  type NameStructureResolution,
  resolveChemicalName,
} from "./name-structure-resolver";
import {
  formatStereochemicalName,
  getMainChainStereoDescriptors,
  inspectDoubleBondCipPriorities,
  isDoubleBondEZToggleAvailable,
  inspectDoubleBondStereochemistry,
  toggleDoubleBondGeometry,
} from "./double-bond-stereochemistry";
import {
  canToggleBondStereochemistry,
  getBondInteractionHintActions,
  getVisibleBondInteractionHintActions,
} from "./bond-interaction-hints";
import {
  applyNomenclatureConvention,
  isSpanish1979SaturatedFusedParentName,
  getCuratedCommonName,
  migrateNomenclatureConvention,
  nomenclatureConventionLabel,
  selectableNomenclatureConventions,
  type NomenclatureConvention,
  stripStereochemicalDescriptors,
} from "./nomenclature-conventions";
import {
  type MoleculeStructure,
  type TraditionalGroupType,
} from "./traditional-nomenclature";
import { nameRetainedFused1979, type RetainedFusedResult } from "./iupac1979-retained-fused.ts";
import { nameLegacyFusedIndole } from "./iupac1979-fused-indole.ts";
import { nameLegacyPiperidineComposition, type LegacyPiperidineComposition } from "./iupac1979-piperidine-compositions.ts";
import { nameLegacyMonocyclicNitrogenHeterocycle } from "./iupac1979-monocyclic-heterocycles.ts";
import { perceiveNamingRings } from "./naming-ring-perception.ts";
import { nameBareCyclicParent1979, cyclicParentProof, isCyclicParent1979Spelling, type CyclicParent1979 } from "./iupac1979-cyclic-parents.ts";
import { nameSaturatedFused1979, isSpanish1979SaturatedPolycyclicSpelling,
  type SaturatedFused1979Result } from "./iupac1979-saturated-fused.ts";
import {
  findCommonNameSuggestion,
  type CommonNameSuggestion,
} from "./name-suggestions";
import {
  clipSkeletalParallelBondSegments,
  clipSkeletalRingDoubleBondSegments,
  clipSkeletalTripleBondSegments,
  DEFAULT_NUMBERING_SCALE,
  getSkeletalNumberBadgeGeometry,
  getSkeletalNumberBadgeOffsetWithClearance,
  getParallelBondSegments,
  getSkeletalRingNumberBadgeOffset,
  getSkeletalRingDoubleBondSegments,
  MAX_NUMBERING_SCALE,
  MIN_NUMBERING_SCALE,
  normalizeNumberingScale,
  NUMBERING_SCALE_STEP,
} from "./skeletal-bond-geometry";
import { clipSemiDevelopedBondSegments } from "./semi-developed-bond-geometry";
import {
  DEFAULT_SEMI_DEVELOPED_LABEL_SCALE,
  getSemiDevelopedLabelExtent,
  normalizeSemiDevelopedLabelScale,
  SEMI_DEVELOPED_LABEL_SCALE_OPTIONS,
  SEMI_DEVELOPED_LABEL_SCALE_STEP,
} from "./semi-developed-label-geometry";
import { calculateMolecule2DLayout, preserveIncrementalLayout, preserveDirectionalCarbonAddition, preserveIncrementalAttachment, reflectIncrementalLayout, type IncrementalLayout } from "./molecule-2d-layout";
import {
  decodeViewModeV1,
  decodeViewModeV2,
  encodeViewModeV2,
  type PersistedViewModeV1,
  type PersistedViewModeV2,
  type ViewMode,
} from "./view-mode";
import { buildCondensedRenderModel, getCondensedUnavailableReason } from "./condensed-layout";
import { CondensedMoleculeSvg } from "./condensed-renderer";
import {
  clearTetrahedralConfiguration,
  getMainChainTetrahedralDescriptors,
  getTetrahedralAssignmentSummary,
  getTetrahedralCandidatesForBond,
  getPotentialTetrahedralStereoCenterIds,
  layoutTetrahedralBadgePositions,
  getTetrahedralStereoBonds,
  getTetrahedralStereoCenters,
  buildOpenChemLibStereoGraph,
  tetrahedralConfigurationFromOpenChemLib,
  preserveTetrahedralArrangementOnAddition,
  sanitizeTetrahedralStereochemistry,
  setTetrahedralConfiguration,
  TETRAHEDRAL_BADGE_HIT_RADIUS,
  TETRAHEDRAL_BADGE_RADIUS,
  toggleTetrahedralConfiguration,
} from "./tetrahedral-stereochemistry";
import { layoutSteroidRingLabels } from "./steroid-ring-label-layout";
import {
  getMoleculeExportDimensions,
  getMoleculeExportFrame,
  getMoleculeVisualBounds,
  type MoleculeVisualExtent,
} from "./molecule-visual-bounds";
import { findOrderedSimpleMonocycle } from "./simple-cycle";
import { getAutoPlacedCarbonPosition, getRegularRingRadial, placeAttachmentTemplate } from "./manual-layout";
import {
  canonicalManualDisplayDirection,
  hasManualDisplayDirection,
  manualDisplayDirectionFromVector,
  retainValidManualDisplayPlacements,
  type ManualDisplayPlacement,
} from "./manual-display-direction";
import {
  fuseRingOnBond,
  hasSharedRingAtoms,
  removeFusedRingAtom,
  ringFusionError,
  ringHasBond,
} from "./fused-ring";
import {
  getFusedBicyclicSystem,
  getFusedTetracyclicSystem,
  getFusedTricyclicSystem,
  getSteroidLike6565System,
  type FusedBicyclicSystem,
  type FusedTetracyclicSystem,
  type FusedTricyclicSystem,
  type SteroidLikeRingSystem,
} from "./fused-ring-nomenclature";
import { flipCoordinates } from "./coordinate-flip";
import { readSmilesFileRecord } from "./smiles-file";
import { moleculeFromSmiles, moleculeToSmiles } from "./openchemlib-adapter";
import {
  readChemistryDocument as validateChemistryDocument,
  type ChemistryDocument,
  type ChemistryDocumentV1,
  type ChemistryDocumentV2,
  type SerializedPortableStructureV1,
  type PortableStructure,
  toSerializedPortableStructureV1,
  toSerializedPortableStructureV2,
} from "./chemistry-document-validation";
import { HETEROCYCLE_DEFINITIONS } from "./heterocycle-registry";
import { verifiedPubChemAlternativeSynonyms, verifiedPubChemCommonName, verifiedPubChemRecordTitleEquivalent, verifiedPubChemSystematicDisplayName } from "./verified-common-name-equivalences";
import { curatedCommonNameForSmiles } from "./curated-common-name-display";
import { legacyProfileDisplayName, selectedNomenclatureExportName } from "./legacy-profile-display";
import { resolveLegacySpanish, translateLegacyEnglishToSpanish, verifyLegacyAcyclicPolyeneModel } from "./iupac1979-english-to-spanish.ts";
import { legacySymmetricAliphaticAmineNames } from "./iupac1979-aliphatic-amines.ts";
import { historicalPrefixKey, numberLegacyBenzene } from "./legacy-name-numbering.ts";
import { legacyFragmentAtomOrder, legacyGraphsIdentical, legacyPrefixTerm } from "./iupac1979-name-structure.ts";
import { deriveLegacyParentNamePresentation, deriveReasoningNameFragments, deriveUnsaturationNameContributions, deriveCyclicKetoneMultiplicityEvidence, type ReasoningNameFragment, type UnsaturationNameContribution } from "./reasoning-name-fragments";
import { functionalContributionReasoning, retainedFunctionalParentReasoning } from "./reasoning-functional-groups";
import { heteroatomEvidence, heteroatomRoleExplanation } from "./heteroatom-pedagogy";
import { integrateLocalCoverage } from "./local-coverage-pedagogy";
import { aromaticFunctionalChainReasoning } from "./reasoning-aromatic-substituents";
import { parentStructureSelectionEvidence, parentStructureSelectionReasoning, parentSelectionPedagogy, meaningfulParentAlternatives, type ParentSelectionEvidence } from "./reasoning-parent-selection";
import { describeMonomethylPhenyl, monomethylPhenylNameEs, type MonomethylPhenyl } from "./monomethyl-phenyl";
import { verifiedScopedAlkanylLocant } from "./named-alkanyl-evidence";
import { buildReasoningNameLinkParts, translatedInventoryFragments } from "./reasoning-name-links";
import { buildPedagogicalNameInventory } from "./pedagogical-name-inventory";
import { isRetainedMonocyclicParent, projectNameConstruction } from "./name-centered-reasoning";
import { describeAlphabeticalOrder, type AlphabeticalOrderPresentation } from "./reasoning-alphabetical-order";
import { applyCitationOrder, localCitationPeers } from "./citation-order-pedagogy";
import { activateReasoningReference, cancelReasoningHover, scheduleReasoningHover, scrollToReasoningStep } from "./reasoning-name-navigation";
import { buildReasoningVisualReferences, reasoningFragmentId, type ReasoningVisualTarget } from "./reasoning-visual-targets";
import { functionalizedBranchFragments } from "./reasoning-functionalized-substituents";
import { ReasoningStepNumber, ReasoningVisualOverlay, useReasoningVisualInteraction } from "./reasoning-visual-interaction";
import { classifyPedagogicalControl } from "./pedagogical-control-hierarchy";
import {
  GUIDED_TOUR_STEP_COUNT,
  INITIAL_GUIDED_TOUR_STATE,
  guidedTourCopy,
  guidedTourControls,
  guidedTourIsSuspendedByOverlay,
  guidedTourScrollDelta,
  guidedTourReducer,
  guidedTourTargetForStep,
  isTourCarbonPair,
  placeGuidedTourCard,
  readGuidedTourDecision,
  writeGuidedTourDecision,
} from "./guided-tour-state";
import {
  compoundIdentityKey,
  createCompoundContextResolver,
  type CompoundContext,
} from "./compound-context";
import { chemicalNameRecord, isVerifiedRetainedName, pubChemAlternativeSynonymRecords } from "./chemical-name-records";
import { externalInfoUnavailableReason, preferredExternalInfoSource, shouldShowExternalInfo } from "./external-info-state";
import {
  type FormulaIsomer,
  type FormulaIsomerGeneration,
  generateFormulaIsomers,
  normalizeMolecularFormulaCapitalization,
} from "./formula-isomers";
import {
  createFormulaCandidateResolver,
  type FormulaCandidate,
  type FormulaCandidateSearchResult,
} from "./formula-candidate-resolver";
import {
  compareParentCandidates,
  compareNumberings,
  FUNCTIONAL_GROUP_FORMS,
  generateLegacyEnglishName,
  englishStructuralSubstituentName,
  nameSubstituents,
  IUPAC_1979_LEGACY_ENGLISH_PROFILE,
  numberParent,
  type LegacyEnglishNameModel,
  type NumberingCriteria,
  type ParentCandidateCriteria,
} from "./legacy-english-nomenclature";

type CarbonAtom = {
  id: number;
  x: number;
  y: number;
  element?: ChemicalElement;
  charge?: number;
  tetrahedralParity?: "R" | "S";
  tetrahedralBondTo?: number;
};

type ChemicalElement = "C" | "O" | "N" | "S" | "F" | "Cl" | "Br" | "I";

type BondOrder = 1 | 2 | 3;

type PngExportScale = 1 | 2 | 4;

type PngBackgroundMode = "canvas" | "transparent";

type PngColorMode = "color" | "grayscale" | "monochrome";

type ImageExportFormat = "png" | "svg";

type ExportColorPalette = {
  main: string;
  functional: string;
  substituent: string;
};

const DEFAULT_STRUCTURE_COLORS = {
  main: "#3563ff",
  branch: "#d5a254",
  functional: "#8a6ca0",
} as const;

const MIN_EXPORT_PIXELS = 200;
const MAX_EXPORT_PIXELS = 8000;
const compoundContextResolver = createCompoundContextResolver();

function mergeCompoundContext(previous: CompoundContext | null, incoming: CompoundContext): CompoundContext {
  if (!previous
    || previous.identityKey !== incoming.identityKey
    || previous.language !== incoming.language) return incoming;
  const previousPubchem = previous.pubchem;
  const incomingPubchem = incoming.pubchem;
  if (!previousPubchem || !incomingPubchem || previousPubchem.cid !== incomingPubchem.cid) {
    return { ...previous, ...incoming };
  }
  return {
    ...previous,
    ...incoming,
    pubchem: {
      ...previousPubchem,
      ...incomingPubchem,
      ...(previousPubchem.synonyms?.length && !incomingPubchem.synonyms?.length
        ? { synonyms: previousPubchem.synonyms }
        : {}),
    },
  };
}
const PANEL_STORAGE_KEY = "hydrocarbonLab.panelPositions.v1";
const PANEL_DRAG_ENABLED_STORAGE_KEY = "hydrocarbonLab.panelDragEnabled.v2";
const SKELETAL_HINT_DISMISSED_STORAGE_KEY = "hydrocarbonLab.skeletalHintDismissed.v1";
const BOND_HINT_DISMISSED_STORAGE_KEY = "hydrocarbonLab.bondHintDismissed.v1";
const NUMBERING_SCALE_STORAGE_KEY = "hydrocarbonLab.numberingScale.v1";
const FUNCTIONAL_GROUP_SCALE_STORAGE_KEY = "hydrocarbonLab.functionalGroupScale.v1";
const SEMI_DEVELOPED_LABEL_SCALE_STORAGE_KEY = "hydrocarbonLab.semiDevelopedLabelScale.v1";
const DEFAULT_FUNCTIONAL_GROUP_SCALE = 1;
const MIN_FUNCTIONAL_GROUP_SCALE = 0.6;
const MAX_FUNCTIONAL_GROUP_SCALE = 2;
const FUNCTIONAL_GROUP_SCALE_STEP = 0.1;
const TETRAHEDRAL_BADGE_SCALE_STORAGE_KEY = "hydrocarbonLab.tetrahedralBadgeScale.v1";
const DEFAULT_TETRAHEDRAL_BADGE_SCALE = 1;
const MIN_TETRAHEDRAL_BADGE_SCALE = 0.75;
const MAX_TETRAHEDRAL_BADGE_SCALE = 2;
const TETRAHEDRAL_BADGE_SCALE_STEP = 0.05;

function normalizeFunctionalGroupScale(value: unknown) {
  const numericValue = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(numericValue)) return DEFAULT_FUNCTIONAL_GROUP_SCALE;
  const stepped = Math.round(numericValue / FUNCTIONAL_GROUP_SCALE_STEP) * FUNCTIONAL_GROUP_SCALE_STEP;
  if (stepped < MIN_FUNCTIONAL_GROUP_SCALE || stepped > MAX_FUNCTIONAL_GROUP_SCALE) {
    return DEFAULT_FUNCTIONAL_GROUP_SCALE;
  }
  return Math.round(stepped * 10) / 10;
}

function normalizeTetrahedralBadgeScale(value: unknown) {
  const numericValue = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(numericValue)) return DEFAULT_TETRAHEDRAL_BADGE_SCALE;
  const stepped = Math.round(numericValue / TETRAHEDRAL_BADGE_SCALE_STEP) * TETRAHEDRAL_BADGE_SCALE_STEP;
  if (stepped < MIN_TETRAHEDRAL_BADGE_SCALE || stepped > MAX_TETRAHEDRAL_BADGE_SCALE) {
    return DEFAULT_TETRAHEDRAL_BADGE_SCALE;
  }
  return Math.round(stepped * 100) / 100;
}

type MovablePanelId = "structure-panel" | "analysis-panel";
type PanelPosition = { x: number; y: number };
type PanelPositions = Record<MovablePanelId, PanelPosition>;

/**
 * The workspace normally belongs to the structure card, but an expanded
 * workspace must escape that card's positioning and stacking contexts. Keep
 * the same live React subtree while mounting it at the document root only for
 * the expanded presentation.
 */
function OverlayPortal({ active, children }: { active: boolean; children: React.ReactNode }) {
  if (active && typeof document !== "undefined") return createPortal(children, document.body);
  return <>{children}</>;
}

function ViewportPortal({ active, children }: { active: boolean; children: React.ReactNode }) {
  return <OverlayPortal active={active}>{children}</OverlayPortal>;
}

function ToolPanelPortal({ target, expanded, children }: {
  target: HTMLDivElement | null;
  expanded: boolean;
  children: React.ReactNode;
}) {
  return !expanded && target ? createPortal(children, target) : <>{children}</>;
}

type ActivePanelDrag = {
  panelId: MovablePanelId;
  pointerId: number;
  startPointerX: number;
  startPointerY: number;
  startPosition: PanelPosition;
};

const DEFAULT_PANEL_POSITIONS: PanelPositions = {
  "structure-panel": { x: 0, y: 0 },
  "analysis-panel": { x: 0, y: 0 },
};

function readPanelPositions(): PanelPositions {
  if (typeof window === "undefined") return DEFAULT_PANEL_POSITIONS;
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(PANEL_STORAGE_KEY) ?? "{}");
    const stored = parsed && typeof parsed === "object" ? parsed as Partial<PanelPositions> : {};
    return (Object.keys(DEFAULT_PANEL_POSITIONS) as MovablePanelId[]).reduce((positions, panelId) => {
      const candidate = stored[panelId];
      const x = Number(candidate?.x);
      const y = Number(candidate?.y);
      positions[panelId] = {
        x: Number.isFinite(x) ? x : 0,
        y: Number.isFinite(y) ? y : 0,
      };
      return positions;
    }, {} as PanelPositions);
  } catch {
    return DEFAULT_PANEL_POSITIONS;
  }
}

function persistPanelPositions(positions: PanelPositions) {
  try {
    window.localStorage.setItem(PANEL_STORAGE_KEY, JSON.stringify(positions));
  } catch {
    // Layout personalization is optional and never blocks the editor.
  }
}

async function copyVisibleName(value: string) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // Some embedded browsers require the selection-based clipboard path.
  }
  const input = document.createElement("textarea");
  input.value = value;
  input.style.position = "fixed";
  input.style.opacity = "0";
  document.body.appendChild(input);
  try {
    input.select();
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    input.remove();
  }
}

type Bond = [number, number, BondOrder?] & { 3?: boolean };

type RingKind = "cycloalkane" | "aromatic";

type RingInfo = {
  id: number;
  kind: RingKind;
  atomIds: number[];
};

type Molecule = {
  atoms: CarbonAtom[];
  bonds: Bond[];
  rings?: RingInfo[];
  fusedRingJunctionStereo?: FusedRingJunctionStereo;
  fusedRingSystemStereo?: FusedTricyclicStereochemistry;
  fusedPolycyclicStereo?: FusedPolycyclicStereochemistry;
  /** Editor-only direction constraints for Semi-developed display bonds. */
  manualDisplayDirections?: ManualDisplayPlacement[];
  /** UI-only orientation for display-only skeletal coordinates. */
  isMirrored?: boolean;
  stableSkeletalOrientation?: boolean;
  incrementalLayout?: IncrementalLayout;
};

type PubChemStructureIdentity = {
  cid?: number;
  inchiKey?: string;
  molecularFormula?: string;
  iupacName?: string;
  /** Exact isomeric SMILES emitted by the editor's adapter. */
  smiles: string;
};

type HistoryEntry = {
  id: string;
  name: string;
  formula: string;
  family: string;
  molecule: Molecule;
  viewMode: ViewMode;
  atomCount: number;
  createdAt: string;
  updatedAt: string;
};

type PersistedHistoryEntry = Omit<HistoryEntry, "viewMode"> & {
  viewMode: PersistedViewModeV1 | PersistedViewModeV2;
  viewModeVersion?: 1 | 2;
};

type HistoryTransferNotice = {
  kind: "success" | "error";
  message: string;
};

type LocalizedFeedbackMessage =
  | { id: "source"; source: string }
  | { id: "smiles.empty" }
  | { id: "smiles.isotope-unsupported" }
  | { id: "smiles.exported" }
  | { id: "smiles.imported"; suggestedName: string | null; importedRecords: number | null }
  | { id: "formula.empty" }
  | { id: "formula.no-catalog" }
  | { id: "formula.isomers"; formula: string; count: number; complete: boolean }
  | { id: "formula.pubchem-rejected"; cid: number }
  | { id: "formula.pubchem-identity"; cid: number; iupacName: string | null; formula: string; nameUnavailable: boolean }
  | { id: "formula.isomer-loaded"; nameEn: string; nameEs: string };

type SmilesFeedback = {
  kind: "success" | "error";
  message: LocalizedFeedbackMessage;
};

type NameBuilderFeedback = {
  kind: "success" | "error";
  message: string;
};

type FormulaBuilderFeedback = {
  kind: "success" | "error" | "info";
  message: LocalizedFeedbackMessage;
};

type HistoryScope = "account" | "device";
type HistorySyncState = "loading" | "saved" | "saving" | "error";
type LibrarySection = "history" | "saved";

type ThemePreference = "auto" | "light" | "dark";
type RingInsertMode = "replace" | "attach";
type RingLibraryContext = RingInsertMode | "fuse";

type FunctionalGroupKind =
  | "halogen"
  | "alcohol"
  | "ether"
  | "aldehyde"
  | "ketone"
  | "carboxylicAcid"
  | "ester"
  | "amine"
  | "amide"
  | "nitrile"
  | "nitro";

type FunctionalGroup = {
  id: string;
  kind: FunctionalGroupKind;
  label: string;
  atomIds: number[];
  carbonIds: number[];
  carbonId: number;
  heteroAtomId: number;
  alkylCarbonId?: number;
};

type FunctionalGroupTemplate = {
  id: string;
  label: string;
  shortFormula: string;
  category: "oxygen" | "nitrogen" | "halogen";
  detail: string;
  kind: FunctionalGroupKind;
  atoms: { element: ChemicalElement; x: number; y: number; charge?: number }[];
  bonds: [number, number, BondOrder][];
  requirement: "open" | "terminal-carbon" | "internal-carbon";
};

type AlkylTemplate = {
  id: string;
  label: string;
  systematic: string;
  formula: string;
  atoms: { x: number; y: number }[];
  connections: [number, number][];
};

type RingTemplate = {
  id: string;
  label: string;
  labelEn?: string;
  formula: string;
  detail: string;
  detailEn?: string;
  size: number;
  kind: RingKind;
  molecule: Molecule;
};

type RingFusionDropTarget = {
  a: number;
  b: number;
  error: string | null;
  preview: Molecule | null;
};

type NamedSubstituent = {
  unsupported?: boolean;
  locant: number;
  name: string;
  sortName: string;
  complex: boolean;
  atomIds: number[];
  hydroxyAlkyl?: HydroxyalkylEvidence;
  aminoAlkyl?: AminoalkylEvidence;
  oxoAlkyl?: OxoalkylEvidence;
  aryl?: MonomethylPhenyl;
  unsaturatedBonds?: { locant: number; order: BondOrder; atomIds: [number, number] }[];
  attachment?: { parentAtomId: number; rootAtomId: number; order: BondOrder };
  attachmentPathAtomIds?: number[];
  attachmentBranches?: { locant: number; branch: Omit<NamedSubstituent, "locant"> }[];
};

type Analysis = {
  name: string;
  commonName?: string;
  formula: string;
  family: "acyclic" | RingKind | "polycyclic";
  mainChain: number[];
  chainName: string;
  substituents: NamedSubstituent[];
  numberedAtoms: Map<number, number>;
  tetrahedralNumbering?: TetrahedralNumberingEvidence;
  geometricNumbering?: GeometricNumberingEvidence;
  doubleBondLocants: number[];
  tripleBondLocants: number[];
  functionalGroups: FunctionalGroup[];
  primaryFunctionalGroup?: FunctionalGroupKind;
  primaryFunctionalLabel?: string;
  parentSelectionTrace?: {
    profile: "blue-book-2013" | "iupac-1979-legacy";
    evaluatedCandidateCount: number;
    candidates: { atomIds: number[]; bondIds: [number, number][]; selected: boolean;
      decisiveCriterion?: string; ruleReference?: string }[];
  };
  fusedBicyclic?: FusedBicyclicSystem;
  spanish1979SaturatedFusedParent?: string;
  retainedFused?: RetainedFusedResult;
  cyclicParent1979?: CyclicParent1979;
  cyclicUnsupported?: string;
  saturatedFused1979?: SaturatedFused1979Result;
  fusedTricyclic?: FusedTricyclicSystem;
  fusedTetracyclic?: FusedTetracyclicSystem;
  steroidSystem?: SteroidLikeRingSystem;
  ringSystem?: string;
  legacyPiperidine1979?: LegacyPiperidineComposition;
};

export type IupacReasoningStep = {
  number: "01" | "02" | "03" | "04" | "05" | "06" | "07";
  title: string;
  explanation: string;
  advancedExplanation?: string;
  alphabeticalOrder?: AlphabeticalOrderPresentation;
  nameRole?: ReasoningNameFragment["kind"];
  explainsOmittedLocant?: boolean;
  numberingComparison?: {
    criterion: "principal-function";
    selectedLocants: number[];
    reverseLocants: number[];
    comparison: -1 | 0 | 1;
  };
  numberingCriterionComparisons?: {
    criterion: "principal-function" | "multiple-bonds" | "substituent-groups" | "prefix-citation";
    citedPrefix?: {es:string; en:string};
    selectedLocants: number[];
    alternativeLocants: number[];
    comparison: -1 | 0 | 1;
    attachmentBonds?: [number, number, number][];
  }[];
  orientationTie?: "equivalent" | "unresolved";
  tetrahedralNumberingDecision?: PedagogicalDecision;
  geometricNumberingDecision?: PedagogicalDecision;
  unsaturationContributions?: UnsaturationNameContribution[];
  stereoDescriptors?: ReturnType<typeof getMainChainStereoDescriptors>;
  tetrahedralStage?: boolean;
  parentSelectionEvidence?: ParentSelectionEvidence;
};

type ReasoningNomenclatureProfile = "blue-book-2013" | "iupac-1979-legacy";
type ReasoningPresentation = { profile?: ReasoningNomenclatureProfile; displayedName?: string; generatedNames?: readonly string[] };

export function splitChemicalNameForWrapping(value: string) {
  const descriptorMatch = /(?:bi|tri|tetra|penta|hexa|hepta|octa)(?:cyclo|ciclo)\[[^\]]*\]|(?:spiro|espiro)\[[^\]]*\]/i.exec(value);
  if (descriptorMatch?.index !== undefined) {
    const prefix = value.slice(0, descriptorMatch.index);
    const suffix = value.slice(descriptorMatch.index + descriptorMatch[0].length);
    // Keep each locant–prefix unit and the von Baeyer descriptor intact.
    // The parent remains one unit until a narrow card genuinely needs wrapping.
    return [
      ...prefix.split(/(?<=-)(?=\d)/).filter(Boolean),
      descriptorMatch[0],
      suffix,
    ].filter(Boolean);
  }
  const boundaries = new Set<number>([0, value.length]);
  for (let index = 0; index < value.length; index += 1) {
    if (value[index] === "-" || value[index] === " " || value[index] === "]") {
      boundaries.add(index + 1);
    }
  }
  for (const match of value.matchAll(/(?:(?:bi|tri|tetra|penta|hexa|hepta|octa)(?:cyclo|ciclo)|spiro|espiro)\[/gi)) {
    const index = match.index ?? 0;
    if (index > 0) boundaries.add(index);
  }
  const ordered = [...boundaries].sort((left, right) => left - right);
  return ordered.slice(0, -1).map((start, index) => value.slice(start, ordered[index + 1]));
}

export type ChemicalNotationPart = { text: string; superscript: boolean };

/** Parses only von Baeyer bridge-locant markup; every other character remains text. */
export function parseChemicalNotation(value: string): ChemicalNotationPart[] {
  const parts: ChemicalNotationPart[] = [];
  const descriptorPattern = /(?:bi|tri|tetra|penta|hexa|hepta|octa)(?:cyclo|ciclo)\[[^\]]*\]|(?:spiro|espiro)\[[^\]]*\]/gi;
  let cursor = 0;
  for (const descriptorMatch of value.matchAll(descriptorPattern)) {
    const descriptorStart = descriptorMatch.index ?? 0;
    const descriptor = descriptorMatch[0];
    if (descriptorStart > cursor) parts.push({ text: value.slice(cursor, descriptorStart), superscript: false });
    const superscriptPattern = /\^\{(\d+(?:,\d+)+)\}/g;
    let descriptorCursor = 0;
    for (const superscriptMatch of descriptor.matchAll(superscriptPattern)) {
      const superscriptStart = superscriptMatch.index ?? 0;
      if (superscriptStart > descriptorCursor) {
        parts.push({ text: descriptor.slice(descriptorCursor, superscriptStart), superscript: false });
      }
      parts.push({ text: superscriptMatch[1], superscript: true });
      descriptorCursor = superscriptStart + superscriptMatch[0].length;
    }
    if (descriptorCursor < descriptor.length) {
      parts.push({ text: descriptor.slice(descriptorCursor), superscript: false });
    }
    cursor = descriptorStart + descriptor.length;
  }
  if (cursor < value.length) parts.push({ text: value.slice(cursor), superscript: false });
  return parts.length ? parts : [{ text: value, superscript: false }];
}

function ChemicalNotationText({ value }: { value: string }) {
  return parseChemicalNotation(value).map((part, index) => (
    part.superscript
      ? <sup className="chemical-name-superscript" key={`${index}-${part.text}`}>{part.text}</sup>
      : <span key={`${index}-${part.text}`}>{part.text}</span>
  ));
}

export function ChemicalNameText({ name = "" }: { name?: string }) {
  return (
    <span className="chemical-name-text">
      {splitChemicalNameForWrapping(name).map((segment, index) => (
        <span
          className={/(?:bi|tri|tetra|penta|hexa|hepta|octa)(?:cyclo|ciclo)\[|(?:spiro|espiro)\[/i.test(segment)
            ? "chemical-name-descriptor"
            : "chemical-name-segment"}
          key={`${index}-${segment}`}
        >
          {index > 0 && <wbr />}
          <ChemicalNotationText value={segment} />
        </span>
      ))}
    </span>
  );
}

/** Shares prominent fragment typography without claiming a Canvas target. */
export function ReasoningAlphabeticalContent({ presentation }: { presentation: AlphabeticalOrderPresentation }) {
  return <>
    {presentation.paragraphs.map((paragraph, index) => <p className="reasoning-alphabetical-paragraph" key={index}>{paragraph}</p>)}
    <div className="reasoning-name-fragment reasoning-name-fragment--alphabetical">
      <span className="reasoning-name-fragment-text">{presentation.fragment}</span>
      <small className="reasoning-name-fragment-label">{presentation.label}</small>
    </div>
  </>;
}

type ReasoningNameFragmentViewProps = {
  fragment: ReasoningNameFragment;
  onSelectContribution?: (contribution: ReasoningNameFragment) => void;
  selectedSemanticId?: string | null;
  stepNumber?: string;
  visualTargets?: Readonly<Record<string, ReasoningVisualTarget>>;
  selectedFragmentId?: string | null;
  onActivateTarget?: (target: ReasoningVisualTarget) => void;
  language?: AppLanguage;
  activeName?: string;
  showLabel?: boolean;
  organize?: boolean;
};

export function ReasoningNameFragmentView({
  fragment,
  onSelectContribution,
  selectedSemanticId,
  stepNumber,
  visualTargets,
  selectedFragmentId,
  onActivateTarget,
  language = "es",
  activeName,
  showLabel = true,
  organize = true,
}: ReasoningNameFragmentViewProps) {
  const parts = [fragment, ...(fragment.additionalFragments ?? [])];
  const classified = parts.filter(part => part.controlPresentation);
  if (organize && classified.length) return <ReasoningHierarchyView fragment={fragment}
    onSelectContribution={onSelectContribution} selectedSemanticId={selectedSemanticId} stepNumber={stepNumber}
    visualTargets={visualTargets} selectedFragmentId={selectedFragmentId} onActivateTarget={onActivateTarget}
    language={language} activeName={activeName} showLabel={showLabel} />;
  return (
    <>
      {[fragment, ...(fragment.additionalFragments ?? [])].map((part, index) => {
        const fragmentId = stepNumber ? reasoningFragmentId(stepNumber, part) : undefined;
        const target = fragmentId ? visualTargets?.[fragmentId] : undefined;
        const visibleText = part.displayText ?? part.text;
        const literal = activeName === undefined || Boolean(part.text) && (part.start !== undefined
          ? activeName.slice(part.start,part.start+part.text.length) === part.text
          : part.kind !== "numbering" && activeName.indexOf(part.text) >= 0
            && activeName.indexOf(part.text) === activeName.lastIndexOf(part.text));
        const selectable = visualTargets ? target && onActivateTarget : part.semanticId && onSelectContribution;
        const selected = visualTargets ? fragmentId === selectedFragmentId : Boolean(part.semanticId && part.semanticId === selectedSemanticId);
        const displayLabel = target && part.kind === "unsaturation" && target.locants.length && !target.bondIds.length
          ? language === "en" ? "Multiple-bond locants" : "Localizadores de enlaces múltiples"
          : part.label;
        return (
          <div key={part.semanticId ? `${part.semanticId}:${part.start ?? index}:${part.text}` : index} className={`reasoning-name-fragment reasoning-name-fragment--${part.kind}`}
            data-control-category={classifyPedagogicalControl(part).category} data-control-level={classifyPedagogicalControl(part).level}>
            {selectable
              ? <button type="button" className={`reasoning-name-fragment-control ${selected ? "is-selected" : ""}`}
                  data-name-fragment={part.semanticId}
                  data-reasoning-fragment-id={fragmentId}
                  data-reasoning-region={literal ? undefined : "structural-reference"}
                  aria-label={visualTargets
                    ? language === "en" ? `${literal ? `${visibleText}: ${displayLabel}. ` : `${visibleText}. `}Highlight in the molecule for two seconds`
                      : `${literal ? `${visibleText}: ${displayLabel}. ` : `${visibleText}. `}Resaltar en la molécula durante dos segundos`
                    : displayLabel} aria-pressed={selected}
                  onClick={(event) => {
                    event?.stopPropagation();
                    if (target && onActivateTarget) onActivateTarget(target);
                    else onSelectContribution?.(part);
                  }}>
                  <span className="reasoning-name-fragment-text">{visibleText}</span>
                </button>
              : <span className="reasoning-name-fragment-text">{visibleText}</span>}
            {literal && showLabel && <small className="reasoning-name-fragment-label">{displayLabel}</small>}
            {part.explanation && <p className="reasoning-name-fragment-explanation"><ChemicalNotationText value={part.explanation} /></p>}
          </div>
        );
      })}
    </>
  );
}

function ReasoningHierarchyView({fragment,onSelectContribution,selectedSemanticId,stepNumber,visualTargets,
  selectedFragmentId,onActivateTarget,language="es",activeName,showLabel=true}:ReasoningNameFragmentViewProps) {
  const parts = [fragment, ...(fragment.additionalFragments ?? [])];
  const classified = parts.filter(part => part.controlPresentation);
  const [supportOpen,setSupportOpen] = useState(false);
  const reveal = classified.some(part => part.controlPresentation!.level !== "primary"
    && (Boolean(part.semanticId && part.semanticId === selectedSemanticId)
      || Boolean(stepNumber && reasoningFragmentId(stepNumber,part) === selectedFragmentId)));
  useEffect(()=>{if(reveal)setSupportOpen(true);},[reveal,selectedSemanticId,selectedFragmentId]);
  {
    const scopes = [...new Set(classified.map(part => part.controlPresentation!.scopeId))];
    const other = parts.filter(part => !part.controlPresentation);
    const primary = classified.filter(part => part.controlPresentation!.level === "primary");
    const supporting = classified.filter(part => part.controlPresentation!.level !== "primary");
    const renderPart = (part: ReasoningNameFragment) => <ReasoningNameFragmentView
      key={reasoningFragmentId(stepNumber ?? "", part)} fragment={{...part,additionalFragments:undefined,
        displayText:part.controlPresentation!.category==="complete-substituent"?part.controlPresentation!.positionLabel:
          `${part.controlPresentation!.positionLabel} · ${part.controlPresentation!.scopeLabel}`}}
      onSelectContribution={onSelectContribution} selectedSemanticId={selectedSemanticId} stepNumber={stepNumber}
      visualTargets={visualTargets} selectedFragmentId={selectedFragmentId} onActivateTarget={onActivateTarget}
      language={language} activeName={activeName} showLabel={false} organize={false} />;
    const multiplicity=classified.some(part=>part.controlPresentation!.category==="multiplicity");
    const substituents=classified.some(part=>part.controlPresentation!.category==="complete-substituent");
    const fused=classified.some(part=>part.controlPresentation!.scopeId==="fused-system");
    return <div data-control-hierarchy={multiplicity?"multiplicity":substituents?"substituents":fused?"fused":"numbering"}>
      {other.map(part=><ReasoningNameFragmentView key={reasoningFragmentId(stepNumber ?? "", part)}
        fragment={{...part,additionalFragments:undefined}} onSelectContribution={onSelectContribution}
        selectedSemanticId={selectedSemanticId} stepNumber={stepNumber} visualTargets={visualTargets}
        selectedFragmentId={selectedFragmentId} onActivateTarget={onActivateTarget} language={language}
        activeName={activeName} showLabel={showLabel} organize={false}/>)}
      {scopes.map(scope => {
        const scoped=primary.filter(part=>part.controlPresentation!.scopeId===scope);
        return scoped.length ? <div key={scope} data-numbering-scope={scope}>
          {scopes.length>1 && <strong>{scoped[0].controlPresentation!.scopeLabel}</strong>}
          {scoped.map(renderPart)}
        </div> : null;
      })}
      {supporting.length>0 && <details data-numbering-support open={supportOpen}
        onToggle={event=>setSupportOpen(event.currentTarget.open)}>
        <summary>{substituents ? language==="en"?"Show internal components":"Ver componentes internos"
          : fused ? language==="en"?"Show ring and fusion details":"Ver detalles de anillos y fusión"
          : multiplicity ? language === "en" ? "Show individual groups" : "Ver grupos individuales"
          : language === "en" ? "Show reference and structural numbering" : "Ver posiciones de referencia y numeración completa"}</summary>
        {scopes.map(scope => {
          const scoped=supporting.filter(part=>part.controlPresentation!.scopeId===scope);
          return scoped.length ? <div key={scope} data-numbering-scope={scope}>
            {scopes.length>1 && <strong>{scoped[0].controlPresentation!.scopeLabel}</strong>}
            {scoped.map(renderPart)}
          </div> : null;
        })}
      </details>}
    </div>;
  }
}

function TestosteroneReasoningControls({step,language,visualTarget,selectedFragmentId,onActivateTarget,activeName}: {
  step:PriorityReasoningStep; language:AppLanguage; visualTarget?:Readonly<Record<string,ReasoningVisualTarget>>;
  selectedFragmentId?:string|null; onActivateTarget:(target:ReasoningVisualTarget)=>void; activeName:string;
}) {
  const fragments=step.fragments?[step.fragments,...(step.fragments.additionalFragments??[])]:[];
  const controls=(ids:readonly string[])=>ids.map(id=>fragments.find(fragment=>fragment.semanticId===id))
    .filter((fragment):fragment is ReasoningNameFragment=>Boolean(fragment)).map(fragment=>(
      <ReasoningNameFragmentView key={fragment.semanticId} fragment={{...fragment,displayText:fragment.text||fragment.label,additionalFragments:undefined,explanation:undefined}}
        stepNumber={step.number} visualTargets={visualTarget} selectedFragmentId={selectedFragmentId}
        onActivateTarget={onActivateTarget} language={language} activeName={activeName} showLabel={false}/>
    ));
  const en=language==="en";
  if(step.number==="1")return <div className="testosterone-control-stack" data-testosterone-layout="skeleton">
    {controls(["testosterone-parent"])}
    <details className="testosterone-advanced-controls" data-testosterone-skeleton-rationale>
      <summary>{en?"Why androstane?":"¿Por qué androstano?"}</summary>
      <div className="testosterone-rationale-content">
        <p>{en?"Compare the same steroid core by its angular methyls: gonane has 17 skeletal carbons and neither C10 nor C13 methyl; estrane adds C18 at C13 (18 carbons); androstane has C18 at C13 and C19 at C10 (19 carbons). This is a structural and nomenclatural comparison, not a reaction sequence."
          :"Compara el mismo núcleo esteroideo según sus metilos angulares: el gonano tiene 17 carbonos esqueléticos y no lleva metilos en C10 ni C13; el estrano añade C18 en C13 (18 carbonos); el androstano presenta C18 en C13 y C19 en C10 (19 carbonos). Es una comparación estructural y nomenclatural, no una secuencia de reacciones."}</p>
        <div className="testosterone-control-grid">{controls(["testosterone-androstane-core","testosterone-c18","testosterone-c19"])}</div>
      </div>
    </details>
    <details className="testosterone-advanced-controls" data-testosterone-ring-details>
      <summary>{en?"Explore rings and fused junctions":"Explorar anillos y uniones"}</summary>
      <div className="testosterone-control-grid">{controls(["testosterone-ring-A","testosterone-ring-B","testosterone-ring-C","testosterone-ring-D",
        "testosterone-fusion-ab","testosterone-fusion-bc","testosterone-fusion-cd"])}</div>
    </details>
  </div>;
  if(step.number==="2")return <div className="testosterone-control-stack" data-testosterone-layout="numbering">
    <details className="testosterone-advanced-controls testosterone-locant-explorer" data-testosterone-locant-explorer>
      <summary>{en?"Explore all 19 carbon locants":"Explorar los 19 localizadores de carbono"}</summary>
      <div className="testosterone-locant-grid">{controls(Array.from({length:19},(_,index)=>`testosterone-locant-${index+1}`))}</div>
    </details>
    <details className="testosterone-advanced-controls" data-testosterone-c17-locant-rationale>
      <summary>{en?"Why is the hydroxyl at C17?":"¿Por qué el hidroxilo está en C17?"}</summary>
      <div className="testosterone-rationale-content"><p>{en?"The fixed steroid map identifies one graph atom as C17. The hydroxyl oxygen is bonded to that atom, so its locant is 17; the functional group does not choose or shift the numbering."
        :"El mapa esteroideo fijo identifica un átomo del grafo como C17. El oxígeno del hidroxilo está enlazado a ese átomo, por eso su localizador es 17; el grupo funcional no elige ni desplaza la numeración."}</p></div>
    </details>
  </div>;
  if(step.number==="3")return <div className="testosterone-control-stack" data-testosterone-layout="unsaturation">
    <div className="testosterone-control-grid">{controls(["testosterone-unsaturation-4"])}</div>
    <details className="testosterone-advanced-controls" data-testosterone-unsaturation-rationale>
      <summary>{en?"Why is it written 4-en?":"¿Por qué se escribe 4-en?"}</summary>
      <div className="testosterone-rationale-content"><p>{en?"The double-bond locant names the bond by its lower-numbered endpoint, C4. The suffix-like unsaturation element -en- is placed between the steroid stem and the principal functional-group suffix."
        :"El localizador del doble enlace usa su extremo de menor número, C4. El elemento de insaturación -en- se intercala entre el tema esteroideo y el sufijo del grupo funcional principal."}</p></div>
    </details>
  </div>;
  if(step.number==="4")return <div className="testosterone-control-stack" data-testosterone-layout="functional-groups">
    <div className="testosterone-control-grid">{controls(["testosterone-carbonyl-3","testosterone-hydroxy-17"])}</div>
    <details className="testosterone-advanced-controls" data-testosterone-functional-priority-rationale>
      <summary>{en?"Why hydroxy- rather than -ol?":"¿Por qué hidroxi- y no -ol?"}</summary>
      <div className="testosterone-rationale-content"><p>{en?"An alcohol named as the principal characteristic group can use the suffix -ol. Testosterone also has a ketone; for this steroid combination IUPAC steroid recommendations use -one for the ketone and hydroxy- for the alcohol. The alkene is named separately and does not replace that suffix. This does not claim ketones outrank every possible functional group."
        :"Si el alcohol se nombra como grupo característico principal puede usar el sufijo -ol. La testosterona también contiene una cetona; para esta combinación esteroidea, las recomendaciones IUPAC usan -ona para la cetona e hidroxi- para el alcohol. El alqueno se nombra aparte y no reemplaza ese sufijo. Esto no afirma que las cetonas tengan prioridad sobre cualquier grupo funcional posible."}</p>
        {step.advancedExplanation && <p>{step.advancedExplanation}</p>}</div>
    </details>
  </div>;
  if(step.number==="5")return <div className="testosterone-control-stack" data-testosterone-layout="stereochemistry">
    {controls(["testosterone-17beta"])}
    <details className="testosterone-advanced-controls" data-testosterone-beta-rationale>
      <summary>{en?"Why β rather than α?":"¿Por qué β y no α?"}</summary>
      <div className="testosterone-rationale-content">
        <p>{en?"In the conventionally oriented steroid projection, β is above the reference plane and α is below it. The stereochemical graph at C17 is checked against the independently audited testosterone structure; that reference assigns the C17–OH bond to β, on the same face as angular methyl C18. The assignment is not inferred from arbitrary 2D coordinates. α/β are steroid descriptors and are not universally equivalent to R/S. Inverting C17 alone gives the 17α epimer, epitestosterone."
          :"En la proyección esteroidea con orientación convencional, β queda sobre el plano de referencia y α debajo. El grafo estereoquímico de C17 se contrasta con la estructura de testosterona auditada de forma independiente; esa referencia asigna el enlace C17–OH a β, en la misma cara que el metilo angular C18. La asignación no se deduce de coordenadas 2D arbitrarias. α/β son descriptores esteroideos y no equivalen universalmente a R/S. Al invertir solo C17 se obtiene el epímero 17α, epitestosterona."}</p>
        <div className="testosterone-control-grid">{controls(["testosterone-17beta-bond"])}</div>
      </div>
    </details>
    <details className="testosterone-advanced-controls" data-testosterone-stereo-details>
      <summary>{en?"Inspect all six specified stereocentres":"Consultar los seis centros estereogénicos especificados"}</summary>
      <div className="testosterone-control-grid">{controls(["testosterone-global-stereo"])}</div>
    </details>
  </div>;
  return <div className="testosterone-name-construction" data-testosterone-layout="name">
    <div className="testosterone-name-parts" aria-label={en?"Name components":"Componentes del nombre"}>
      {(en?[
        ["17β-hydroxy","Subordinate alcohol prefix, locant 17 and β orientation."],
        ["androst-","19-carbon androstane parent selected from C18 at C13 and C19 at C10."],
        ["4-en-","Double bond between C4 and C5."],
        ["3-one","Principal ketone suffix at C3."],
      ]:[
        ["17β-hidroxi","Prefijo de alcohol subordinado, localizador 17 y orientación β."],
        ["androst-","Estructura principal androstano de 19 carbonos: C18 en C13 y C19 en C10."],
        ["4-en-","Doble enlace entre C4 y C5."],
        ["3-ona","Sufijo de cetona principal en C3."],
      ]).map(([part,description],index)=><Fragment key={part}>
        {index>0&&<span aria-hidden="true">+</span>}<span className="testosterone-name-part"><code>{part}</code><small>{description}</small></span>
      </Fragment>)}
    </div>
    <p className="testosterone-name-result" data-testosterone-name-result><strong>{en?"17β-hydroxyandrost-4-en-3-one":"17β-hidroxiandrost-4-en-3-ona"}</strong></p>
    <small>{en?"Common name: testosterone":"Nombre común: testosterona"}</small>
  </div>;
}

function PedagogicalRationale({step,language,steroid}:{step:PriorityReasoningStep;language:AppLanguage;steroid:boolean}) {
  const rationale=displayedRationale(step.explanation,step.advancedExplanation);
  if(!hasPedagogicalRationale(rationale))return null;
  return <details className="steroid-advanced-rationale" data-reasoning-rationale={step.number} data-steroid-rationale={steroid ? step.number : undefined}>
    <summary>{language==="en"?"Why?":"¿Por qué?"}</summary>
    <div><p>{rationale}</p></div>
  </details>;
}

function ReasoningParentAlternatives({number,language,alternatives,onActivate,activeId}: {
  number:string; language:AppLanguage; alternatives:ReturnType<typeof meaningfulParentAlternatives>;
  onActivate:(target:ReasoningVisualTarget)=>void; activeId?:string;
}) {
  return alternatives.map(candidate => {
        const n = candidate.atomIds.length, groups = candidate.principalGroupCount;
        const kind = candidate.regionKind === "acyclic-chain" || !candidate.regionKind
          ? (language === "en" ? `Candidate carbon chain (${n} ${n === 1 ? "carbon" : "carbons"})` : `Cadena candidata de ${n} ${n === 1 ? "carbono" : "carbonos"}`)
          : (language === "en" ? `Candidate ring (${n} ${n === 1 ? "skeletal atom" : "skeletal atoms"})` : `Anillo candidato de ${n} ${n === 1 ? "átomo esquelético" : "átomos esqueléticos"}`);
        const count = groups === undefined ? "" : language === "en"
          ? `, ${groups} principal ${groups === 1 ? "group" : "groups"}` : `, ${groups} ${groups === 1 ? "grupo principal" : "grupos principales"}`;
        const uncertain = candidate.nomenclaturalAdmissibility === "candidate-unverified"
          ? (language === "en" ? "; admissibility unverified" : "; admisibilidad no verificada") : "";
        return <button type="button" key={candidate.id} data-parent-alternative={candidate.id}
          aria-pressed={activeId === candidate.id} onClick={() => onActivate({stepNumber:number,fragmentId:candidate.id,
            atomIds:candidate.atomIds,bondIds:candidate.bondIds,locants:[]})}>{kind}{count}{uncertain}</button>;
  });
}

function ChemicalJustification({language,children}: {language:AppLanguage; children:React.ReactNode}) {
  return <details className="reasoning-chemical-justification" data-chemical-justification>
    <summary>{language === "en" ? "Chemical justification" : "Justificación química"}</summary>
    {children}
  </details>;
}

const alkaneRoots = IUPAC_ROOTS;
const alkylNames = IUPAC_ROOTS.map((root) => root ? `${root}il` : "");

const simplePrefixes = ["", "", "di", "tri", "tetra", "penta", "hexa", "hepta", "octa"];
const complexPrefixes = ["", "", "bis", "tris", "tetrakis", "pentakis", "hexakis"];

const subscriptDigits: Record<string, string> = {
  "0": "₀",
  "1": "₁",
  "2": "₂",
  "3": "₃",
  "4": "₄",
  "5": "₅",
  "6": "₆",
  "7": "₇",
  "8": "₈",
  "9": "₉",
};

const toSubscript = (value: number) =>
  String(value)
    .split("")
    .map((digit) => subscriptDigits[digit])
    .join("");

const formatPubChemFormula = (value: string | undefined) =>
  value?.replace(/\d/g, (digit) => subscriptDigits[digit] ?? digit) ?? "";

const subscriptToAsciiDigits: Record<string, string> = Object.fromEntries(
  Object.entries(subscriptDigits).map(([digit, subscript]) => [subscript, digit]),
);

/** Keeps the formula model keyboard- and parser-friendly, including pasted subscripts. */
export const normalizeFormulaBuilderInput = (value: string) =>
  normalizeMolecularFormulaCapitalization(
    value.replace(/[₀₁₂₃₄₅₆₇₈₉]/g, (digit) => subscriptToAsciiDigits[digit] ?? digit),
  );

export type FormulaDisplayToken = { text: string; subscript: boolean };

/**
 * Marks atom/group quantities for display without putting Unicode subscripts in
 * the editable formula value. A leading numeric run is a stoichiometric coefficient.
 */
export function getFormulaDisplayTokens(value: string): FormulaDisplayToken[] {
  const formula = normalizeFormulaBuilderInput(value);
  const tokens: FormulaDisplayToken[] = [];
  let cursor = 0;

  for (const match of formula.matchAll(/\d+/g)) {
    const index = match.index ?? 0;
    if (index > cursor) tokens.push({ text: formula.slice(cursor, index), subscript: false });
    tokens.push({ text: match[0], subscript: index !== 0 });
    cursor = index + match[0].length;
  }
  if (cursor < formula.length) tokens.push({ text: formula.slice(cursor), subscript: false });
  return tokens;
}

const getBondOrder = (bond: Bond): BondOrder => bond[2] ?? 1;

const getBondOrderLabel = (order: BondOrder) =>
  order === 1 ? "simple" : order === 2 ? "doble" : "triple";

const bondKey = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`);

const getElement = (atom: CarbonAtom): ChemicalElement => atom.element ?? "C";

const elementValences: Record<ChemicalElement, number> = {
  C: 4,
  O: 2,
  N: 3,
  S: 2,
  F: 1,
  Cl: 1,
  Br: 1,
  I: 1,
};

const elementNames: Record<ChemicalElement, string> = {
  C: "carbono",
  O: "oxígeno",
  N: "nitrógeno",
  S: "azufre",
  F: "flúor",
  Cl: "cloro",
  Br: "bromo",
  I: "yodo",
};

const getAtom = (atomId: number, molecule: Molecule) =>
  molecule.atoms.find((atom) => atom.id === atomId);

const getValenceLimit = (atomId: number, molecule: Molecule) => {
  const atom = getAtom(atomId, molecule);
  if (!atom) return 0;
  const element = getElement(atom);
  const charge = atom.charge ?? 0;
  if (element === "N" && charge === 1) return 4;
  if (element === "O" && charge === -1) return 1;
  return elementValences[element];
};

const getValenceUsed = (atomId: number, molecule: Molecule) =>
  molecule.bonds.reduce(
    (total, bond) => total + (bond[0] === atomId || bond[1] === atomId ? getBondOrder(bond) : 0),
    0,
  );

export type ValenceViolation = {
  atomId: number;
  element: ChemicalElement;
  current: number;
  attempted: number;
  limit: number;
};

export function getAtomValenceViolation(
  molecule: Molecule,
  atomId: number,
  addedValence: number,
): ValenceViolation | null {
  const atom = getAtom(atomId, molecule);
  if (!atom) return null;
  const element = getElement(atom);
  const current = getValenceUsed(atomId, molecule);
  const limit = getValenceLimit(atomId, molecule);
  const attempted = current + addedValence;
  return attempted > limit
    ? { atomId, element, current, attempted, limit }
    : null;
}

export function findBondValenceViolation(
  molecule: Molecule,
  a: number,
  b: number,
  nextOrder: BondOrder,
  currentOrder: BondOrder | 0 = 0,
): ValenceViolation | null {
  const addedValence = nextOrder - currentOrder;
  if (addedValence <= 0) return null;
  return getAtomValenceViolation(molecule, a, addedValence)
    ?? getAtomValenceViolation(molecule, b, addedValence);
}

/** Returns the first valence-valid order while walking 1 → 2 → 3 → 1 once. */
export function findNextValidBondOrder(
  molecule: Molecule,
  a: number,
  b: number,
  currentOrder: BondOrder,
  firstCandidate: BondOrder = (currentOrder === 3 ? 1 : currentOrder + 1) as BondOrder,
): BondOrder {
  const cycle: BondOrder[] = [1, 2, 3];
  const start = cycle.indexOf(firstCandidate);
  for (let offset = 0; offset < cycle.length; offset += 1) {
    const candidate = cycle[(start + offset) % cycle.length];
    if (!findBondValenceViolation(molecule, a, b, candidate, currentOrder)) return candidate;
  }
  // The current order is necessarily safe in a validated molecule. This fallback
  // also makes the helper total for malformed imported structures.
  return currentOrder;
}

export function findMoleculeValenceViolation(molecule: Molecule): ValenceViolation | null {
  for (const atom of molecule.atoms) {
    const current = getValenceUsed(atom.id, molecule);
    const element = getElement(atom);
    const limit = getValenceLimit(atom.id, molecule);
    if (current > limit) {
      return { atomId: atom.id, element, current, attempted: current, limit };
    }
  }
  return null;
}

/** Editing one explicit Kekulé edge removes aromatic metadata without rewriting any bond. */
export function getRingsAfterBondOrderEdit(molecule: Molecule, a: number, b: number) {
  return molecule.rings?.map((ring) =>
    ring.kind === "aromatic" && ringHasBond(ring, a, b)
      ? { ...ring, kind: "cycloalkane" as const }
      : ring
  );
}

const titleCaseElement = (element: ChemicalElement) => {
  const label = elementNames[element];
  return `${label[0].toUpperCase()}${label.slice(1)}`;
};

export function formatBondValenceError(
  order: BondOrder,
  violation: ValenceViolation,
) {
  const atomLabel = `${titleCaseElement(violation.element)} ${violation.atomId}`;
  if (violation.current >= violation.limit) {
    return `No se puede añadir un enlace ${getBondOrderLabel(order)} en el ${atomLabel} porque ya tiene ${violation.current} enlaces.`;
  }
  return `No se puede añadir un enlace ${getBondOrderLabel(order)} en el ${atomLabel} porque alcanzaría ${violation.attempted} enlaces y su máximo es ${violation.limit}.`;
}

export function findDirectionalNeighborId(
  molecule: Molecule,
  atomId: number,
  dx: number,
  dy: number,
) {
  const atom = getAtom(atomId, molecule);
  if (!atom) return null;
  const length = Math.hypot(dx, dy) || 1;
  const direction = { x: dx / length, y: dy / length };
  const candidates = atomNeighbors(atomId, molecule).flatMap((neighbor) => {
    const candidate = getAtom(neighbor.atomId, molecule);
    if (!candidate) return [];
    const deltaX = candidate.x - atom.x;
    const deltaY = candidate.y - atom.y;
    const distance = Math.hypot(deltaX, deltaY) || 1;
    const projection = deltaX * direction.x + deltaY * direction.y;
    if (projection <= 0.05) return [];
    return [{
      id: candidate.id,
      alignment: projection / distance,
      distance,
    }];
  });
  candidates.sort((left, right) =>
    right.alignment - left.alignment || left.distance - right.distance,
  );
  return candidates[0]?.id ?? null;
}

const getImplicitHydrogens = (atomId: number, molecule: Molecule) =>
  Math.max(0, getValenceLimit(atomId, molecule) - getValenceUsed(atomId, molecule));

export function selectedAtomValenceSummary(atomId: number, molecule: Molecule) {
  const explicit = getValenceUsed(atomId, molecule);
  const hydrogens = getImplicitHydrogens(atomId, molecule);
  return { explicit, hydrogens, completed: explicit + hydrogens, limit: getValenceLimit(atomId, molecule) };
}

export function SelectedAtomValenceText({ summary, language }: { summary: ReturnType<typeof selectedAtomValenceSummary>; language: AppLanguage }) {
  return <strong>{language === "en" ? "Explicit bond order sum" : "Suma de órdenes de enlace explícitos"}: {summary.explicit} · {summary.hydrogens} {uiText(language, summary.hydrogens === 1 ? "H implícito" : "H implícitos")} · {language === "en" ? "Completed valence" : "Valencia completada"}: {summary.completed}/{summary.limit}</strong>;
}

const isCarbonAtom = (atom: CarbonAtom) => getElement(atom) === "C";

const makeChain = (length: number): Molecule => ({
  atoms: Array.from({ length }, (_, index) => ({ id: index + 1, x: index, y: 0 })),
  bonds: Array.from({ length: Math.max(0, length - 1) }, (_, index) => [index + 1, index + 2]),
});

function makeRing(size: number, kind: RingKind): Molecule {
  const atomIds = Array.from({ length: size }, (_, index) => index + 1);
  const atoms = atomIds.map((id, index) => {
    const angle = -Math.PI / 2 + (index * Math.PI * 2) / size;
    return {
      id,
      x: Math.cos(angle) * 1.35,
      y: Math.sin(angle) * 1.65,
    };
  });
  const bonds = atomIds.map((atomId, index) => {
    const nextId = atomIds[(index + 1) % size];
    const order: BondOrder = kind === "aromatic" && index % 2 === 0 ? 2 : 1;
    return [atomId, nextId, order] as Bond;
  });
  return { atoms, bonds, rings: [{ id: 1, kind, atomIds }] };
}

function makeSubstitutedRing(
  kind: RingKind,
  substitutions: { ringIndex: number; length: number }[],
): Molecule {
  const molecule = makeRing(6, kind);
  let nextId = 7;

  substitutions.forEach(({ ringIndex, length }) => {
    const ringAtom = molecule.atoms[ringIndex];
    let previousId = ringAtom.id;
    for (let index = 0; index < length; index += 1) {
      const scale = 1 + 0.65 * (index + 1);
      const atom = { id: nextId, x: ringAtom.x * scale, y: ringAtom.y * scale };
      molecule.atoms.push(atom);
      molecule.bonds.push([previousId, nextId, 1]);
      previousId = nextId;
      nextId += 1;
    }
  });

  return molecule;
}

function ringContainingAtom(molecule: Molecule, atomId: number) {
  return molecule.rings?.find((ring) => ring.atomIds.includes(atomId));
}

function attachRingToMolecule(
  molecule: Molecule,
  selectedId: number,
  template: RingTemplate,
): { molecule: Molecule; attachmentId: number } | null {
  const selectedAtom = molecule.atoms.find((atom) => atom.id === selectedId);
  if (!selectedAtom || getAtomValenceViolation(molecule, selectedId, 1)) return null;
  const templateRing = template.molecule.rings?.[0];
  if (!templateRing || templateRing.atomIds.length !== template.size) return null;

  const selectedScreen = { x: selectedAtom.x * 130, y: selectedAtom.y * 106 };
  const sourceRing = ringContainingAtom(molecule, selectedId);
  const referenceAtoms = sourceRing
    ? molecule.atoms.filter((atom) => sourceRing.atomIds.includes(atom.id))
    : molecule.atoms;
  const referenceCenter = referenceAtoms.reduce(
    (total, atom) => ({
      x: total.x + (atom.x * 130) / referenceAtoms.length,
      y: total.y + (atom.y * 106) / referenceAtoms.length,
    }),
    { x: 0, y: 0 },
  );
  const outwardLength = Math.hypot(
    selectedScreen.x - referenceCenter.x,
    selectedScreen.y - referenceCenter.y,
  ) || 1;
  const outward = {
    x: (selectedScreen.x - referenceCenter.x) / outwardLength,
    y: (selectedScreen.y - referenceCenter.y) / outwardLength,
  };
  const directions = [
    { x: 1, y: 0 },
    { x: Math.SQRT1_2, y: Math.SQRT1_2 },
    { x: 0, y: 1 },
    { x: -Math.SQRT1_2, y: Math.SQRT1_2 },
    { x: -1, y: 0 },
    { x: -Math.SQRT1_2, y: -Math.SQRT1_2 },
    { x: 0, y: -1 },
    { x: Math.SQRT1_2, y: -Math.SQRT1_2 },
  ].sort(
    (left, right) => right.x * outward.x + right.y * outward.y - (left.x * outward.x + left.y * outward.y),
  );

  const occupied = molecule.atoms.map((atom) => ({ x: atom.x * 130, y: atom.y * 106 }));
  const radius = 175;
  const centerDistance = 285;
  let placement: { x: number; y: number }[] | null = null;

  for (const direction of directions) {
    const center = {
      x: selectedScreen.x + direction.x * centerDistance,
      y: selectedScreen.y + direction.y * centerDistance,
    };
    const facingAngle = Math.atan2(-direction.y, -direction.x);
    const candidate = Array.from({ length: templateRing.atomIds.length }, (_, index) => {
      const angle = facingAngle + (index * Math.PI * 2) / templateRing.atomIds.length;
      return {
        x: center.x + Math.cos(angle) * radius,
        y: center.y + Math.sin(angle) * radius,
      };
    });
    const clear = candidate.every((point) =>
      occupied.every((other) => Math.hypot(point.x - other.x, point.y - other.y) >= 78),
    );
    if (clear) {
      placement = candidate;
      break;
    }
  }

  if (!placement) return null;

  const firstId = Math.max(...molecule.atoms.map((atom) => atom.id)) + 1;
  const sourceAtoms = templateRing.atomIds.map((id) => getAtom(id, template.molecule));
  if (sourceAtoms.some((atom) => !atom)) return null;
  const atomIds = placement.map((_, index) => firstId + index);
  const idMap = new Map(templateRing.atomIds.map((sourceId, index) => [sourceId, atomIds[index]]));
  const atoms = placement.map((point, index) => {
    const source = sourceAtoms[index]!;
    return {
      id: atomIds[index],
      x: point.x / 130,
      y: point.y / 106,
      ...(source.element ? { element: source.element } : {}),
      ...(source.charge ? { charge: source.charge } : {}),
    };
  });
  const sourceRingAtomIds = new Set(templateRing.atomIds);
  const ringBonds = template.molecule.bonds.flatMap(([left, right, order = 1]) => {
    if (!sourceRingAtomIds.has(left) || !sourceRingAtomIds.has(right)) return [];
    const mappedLeft = idMap.get(left);
    const mappedRight = idMap.get(right);
    return mappedLeft && mappedRight ? [[mappedLeft, mappedRight, order] as Bond] : [];
  });
  const ringId = Math.max(0, ...(molecule.rings ?? []).map((ring) => ring.id)) + 1;
  const next: Molecule = {
    ...molecule,
    atoms: [...molecule.atoms, ...atoms],
    bonds: [...molecule.bonds, ...ringBonds, [selectedId, atomIds[0], 1]],
    rings: [...(molecule.rings ?? []), { id: ringId, kind: template.kind, atomIds }],
  };
  return { molecule: next, attachmentId: atomIds[0] };
}

function makeLinkedRings(firstKind: RingKind, secondKind: RingKind) {
  const first = makeRing(6, firstKind);
  const rightmost = [...first.atoms].sort((left, right) => right.x - left.x)[0];
  const second: RingTemplate = {
    id: "linked-ring",
    label: "Anillo",
    formula: "",
    detail: "",
    size: 6,
    kind: secondKind,
    molecule: makeRing(6, secondKind),
  };
  return attachRingToMolecule(first, rightmost.id, second)?.molecule ?? first;
}

function makeIsopropylOctane(): Molecule {
  const molecule = makeChain(8);
  molecule.atoms.push(
    { id: 9, x: 3, y: -1 },
    { id: 10, x: 2, y: -2 },
    { id: 11, x: 4, y: -2 },
  );
  molecule.bonds.push([4, 9], [9, 10], [9, 11]);
  return molecule;
}

const CYCLE_TEMPLATES: RingTemplate[] = [3, 4, 5, 6, 7, 8].map((size) => ({
  id: `cyclo-${size}`,
  label: `Ciclo${alkaneRoots[size]}ano`,
  formula: `C${toSubscript(size)}H${toSubscript(size * 2)}`,
  detail: `anillo de ${size} carbonos`,
  size,
  kind: "cycloalkane",
  molecule: makeRing(size, "cycloalkane"),
}));

const AROMATIC_TEMPLATES: RingTemplate[] = [
  {
    id: "benzene",
    label: "Benceno",
    formula: "C₆H₆",
    detail: "anillo aromático",
    size: 6,
    kind: "aromatic",
    molecule: makeRing(6, "aromatic"),
  },
  {
    id: "toluene",
    label: "Tolueno",
    formula: "C₇H₈",
    detail: "metilbenceno",
    size: 6,
    kind: "aromatic",
    molecule: makeSubstitutedRing("aromatic", [{ ringIndex: 0, length: 1 }]),
  },
  {
    id: "ethylbenzene",
    label: "Etilbenceno",
    formula: "C₈H₁₀",
    detail: "un sustituyente etil",
    size: 6,
    kind: "aromatic",
    molecule: makeSubstitutedRing("aromatic", [{ ringIndex: 0, length: 2 }]),
  },
  {
    id: "ortho-xylene",
    label: "o-Xileno",
    formula: "C₈H₁₀",
    detail: "1,2-dimetilbenceno",
    size: 6,
    kind: "aromatic",
    molecule: makeSubstitutedRing("aromatic", [
      { ringIndex: 0, length: 1 },
      { ringIndex: 1, length: 1 },
    ]),
  },
  {
    id: "meta-xylene",
    label: "m-Xileno",
    formula: "C₈H₁₀",
    detail: "1,3-dimetilbenceno",
    size: 6,
    kind: "aromatic",
    molecule: makeSubstitutedRing("aromatic", [
      { ringIndex: 0, length: 1 },
      { ringIndex: 2, length: 1 },
    ]),
  },
  {
    id: "para-xylene",
    label: "p-Xileno",
    formula: "C₈H₁₀",
    detail: "1,4-dimetilbenceno",
    size: 6,
    kind: "aromatic",
    molecule: makeSubstitutedRing("aromatic", [
      { ringIndex: 0, length: 1 },
      { ringIndex: 3, length: 1 },
    ]),
  },
];

/**
 * The palette never draws a separate heterocycle graph. It materializes the
 * same registry SMILES that the name resolver returns through OpenChemLib,
 * preserving atom elements, bond orders, aromaticity and RingInfo metadata.
 */
const HETEROCYCLE_RING_TEMPLATES: RingTemplate[] = HETEROCYCLE_DEFINITIONS.map((definition) => {
  const converted = moleculeFromSmiles(definition.smiles);
  if (!converted.ok) {
    throw new Error(`La plantilla de ${definition.name.es} no pudo convertirse en una estructura editable.`);
  }
  return {
    id: definition.id,
    label: definition.name.es,
    labelEn: definition.name.en,
    formula: definition.formula,
    detail: definition.detail.es,
    detailEn: definition.detail.en,
    size: definition.size,
    kind: definition.kind,
    molecule: converted.molecule,
  };
});

const functionalGroupLabels: Record<FunctionalGroupKind, string> = {
  halogen: "Halogenuro",
  alcohol: "Alcohol",
  ether: "Éter",
  aldehyde: "Aldehído",
  ketone: "Cetona",
  carboxylicAcid: "Ácido carboxílico",
  ester: "Éster",
  amine: "Amina",
  amide: "Amida",
  nitrile: "Nitrilo",
  nitro: "Nitro",
};

const FUNCTIONAL_GROUP_TEMPLATES: FunctionalGroupTemplate[] = [
  {
    id: "hydroxyl",
    label: "Alcohol",
    shortFormula: "–OH",
    category: "oxygen",
    detail: "grupo hidroxilo",
    kind: "alcohol",
    atoms: [{ element: "O", x: 1, y: 0 }],
    bonds: [[0, 1, 1]],
    requirement: "open",
  },
  {
    id: "ether-methyl",
    label: "Éter",
    shortFormula: "–O–CH₃",
    category: "oxygen",
    detail: "grupo metoxi",
    kind: "ether",
    atoms: [
      { element: "O", x: 1, y: 0 },
      { element: "C", x: 2, y: 0 },
    ],
    bonds: [[0, 1, 1], [1, 2, 1]],
    requirement: "open",
  },
  {
    id: "aldehyde",
    label: "Aldehído",
    shortFormula: "–CHO",
    category: "oxygen",
    detail: "carbonilo terminal",
    kind: "aldehyde",
    atoms: [{ element: "O", x: 1, y: 0 }],
    bonds: [[0, 1, 2]],
    requirement: "terminal-carbon",
  },
  {
    id: "ketone",
    label: "Cetona",
    shortFormula: ">C=O",
    category: "oxygen",
    detail: "carbonilo interno",
    kind: "ketone",
    atoms: [{ element: "O", x: 0, y: -1 }],
    bonds: [[0, 1, 2]],
    requirement: "internal-carbon",
  },
  {
    id: "carboxylic-acid",
    label: "Ácido carboxílico",
    shortFormula: "–COOH",
    category: "oxygen",
    detail: "carboxilo terminal",
    kind: "carboxylicAcid",
    atoms: [
      { element: "O", x: 0, y: -1 },
      { element: "O", x: 1, y: 0 },
    ],
    bonds: [[0, 1, 2], [0, 2, 1]],
    requirement: "terminal-carbon",
  },
  {
    id: "methyl-ester",
    label: "Éster metílico",
    shortFormula: "–COOCH₃",
    category: "oxygen",
    detail: "éster con metilo",
    kind: "ester",
    atoms: [
      { element: "O", x: 0, y: -1 },
      { element: "O", x: 1, y: 0 },
      { element: "C", x: 2, y: 0 },
    ],
    bonds: [[0, 1, 2], [0, 2, 1], [2, 3, 1]],
    requirement: "terminal-carbon",
  },
  {
    id: "amine",
    label: "Amina",
    shortFormula: "–NH₂",
    category: "nitrogen",
    detail: "amina primaria",
    kind: "amine",
    atoms: [{ element: "N", x: 1, y: 0 }],
    bonds: [[0, 1, 1]],
    requirement: "open",
  },
  {
    id: "amide",
    label: "Amida",
    shortFormula: "–CONH₂",
    category: "nitrogen",
    detail: "carbonilo con amino",
    kind: "amide",
    atoms: [
      { element: "O", x: 0, y: -1 },
      { element: "N", x: 1, y: 0 },
    ],
    bonds: [[0, 1, 2], [0, 2, 1]],
    requirement: "terminal-carbon",
  },
  {
    id: "nitrile",
    label: "Nitrilo",
    shortFormula: "–C≡N",
    category: "nitrogen",
    detail: "grupo ciano terminal",
    kind: "nitrile",
    atoms: [{ element: "N", x: 1, y: 0 }],
    bonds: [[0, 1, 3]],
    requirement: "terminal-carbon",
  },
  {
    id: "nitro",
    label: "Nitro",
    shortFormula: "–NO₂",
    category: "nitrogen",
    detail: "grupo nitro",
    kind: "nitro",
    atoms: [
      { element: "N", x: 1, y: 0, charge: 1 },
      { element: "O", x: 2, y: -0.75 },
      { element: "O", x: 2, y: 0.75, charge: -1 },
    ],
    bonds: [[0, 1, 1], [1, 2, 2], [1, 3, 1]],
    requirement: "open",
  },
  ...(["F", "Cl", "Br", "I"] as ChemicalElement[]).map((element) => ({
    id: `halo-${element.toLowerCase()}`,
    label: element === "F" ? "Fluoro" : element === "Cl" ? "Cloro" : element === "Br" ? "Bromo" : "Yodo",
    shortFormula: `–${element}`,
    category: "halogen" as const,
    detail: "sustituyente halógeno",
    kind: "halogen" as const,
    atoms: [{ element, x: 1, y: 0 }],
    bonds: [[0, 1, 1] as [number, number, BondOrder]],
    requirement: "open" as const,
  })),
];

const PRESETS: { label: string; molecule: Molecule }[] = [
  { label: "Butano", molecule: makeChain(4) },
  {
    label: "Eteno",
    molecule: {
      atoms: [
        { id: 1, x: 0, y: 0 },
        { id: 2, x: 1, y: 0 },
      ],
      bonds: [[1, 2, 2]],
    },
  },
  {
    label: "2-metilpropeno",
    molecule: {
      atoms: [
        { id: 1, x: 0, y: 0 },
        { id: 2, x: 1, y: 0 },
        { id: 3, x: 2, y: 0 },
        { id: 4, x: 1, y: -1 },
      ],
      bonds: [[1, 2, 2], [2, 3], [2, 4]],
    },
  },
  {
    label: "Etino",
    molecule: {
      atoms: [
        { id: 1, x: 0, y: 0 },
        { id: 2, x: 1, y: 0 },
      ],
      bonds: [[1, 2, 3]],
    },
  },
  {
    label: "2-metilpropano",
    molecule: {
      atoms: [
        { id: 1, x: 0, y: 0 },
        { id: 2, x: 1, y: 0 },
        { id: 3, x: 2, y: 0 },
        { id: 4, x: 1, y: -1 },
      ],
      bonds: [[1, 2], [2, 3], [2, 4]],
    },
  },
  {
    label: "2,3-dimetilbutano",
    molecule: {
      atoms: [
        { id: 1, x: 0, y: 0 },
        { id: 2, x: 1, y: 0 },
        { id: 3, x: 2, y: 0 },
        { id: 4, x: 3, y: 0 },
        { id: 5, x: 1, y: -1 },
        { id: 6, x: 2, y: 1 },
      ],
      bonds: [[1, 2], [2, 3], [3, 4], [2, 5], [3, 6]],
    },
  },
  {
    label: "3-etil-2-metilhexano",
    molecule: {
      atoms: [
        { id: 1, x: 0, y: 0 },
        { id: 2, x: 1, y: 0 },
        { id: 3, x: 2, y: 0 },
        { id: 4, x: 3, y: 0 },
        { id: 5, x: 4, y: 0 },
        { id: 6, x: 5, y: 0 },
        { id: 7, x: 1, y: -1 },
        { id: 8, x: 2, y: 1 },
        { id: 9, x: 2, y: 2 },
      ],
      bonds: [[1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [2, 7], [3, 8], [8, 9]],
    },
  },
  {
    label: "2,2,4-trimetilpentano",
    molecule: {
      atoms: [
        { id: 1, x: 0, y: 0 },
        { id: 2, x: 1, y: 0 },
        { id: 3, x: 2, y: 0 },
        { id: 4, x: 3, y: 0 },
        { id: 5, x: 4, y: 0 },
        { id: 6, x: 1, y: -1 },
        { id: 7, x: 1, y: 1 },
        { id: 8, x: 3, y: -1 },
      ],
      bonds: [[1, 2], [2, 3], [3, 4], [4, 5], [2, 6], [2, 7], [4, 8]],
    },
  },
  { label: "4-isopropiloctano", molecule: makeIsopropylOctane() },
  { label: "Ciclohexano", molecule: makeRing(6, "cycloalkane") },
  {
    label: "Metilciclohexano",
    molecule: makeSubstitutedRing("cycloalkane", [{ ringIndex: 0, length: 1 }]),
  },
  { label: "Benceno", molecule: makeRing(6, "aromatic") },
  {
    label: "Tolueno",
    molecule: makeSubstitutedRing("aromatic", [{ ringIndex: 0, length: 1 }]),
  },
  {
    label: "p-Xileno",
    molecule: makeSubstitutedRing("aromatic", [
      { ringIndex: 0, length: 1 },
      { ringIndex: 3, length: 1 },
    ]),
  },
  { label: "Bifenilo", molecule: makeLinkedRings("aromatic", "aromatic") },
  { label: "Ciclohexilciclohexano", molecule: makeLinkedRings("cycloalkane", "cycloalkane") },
  {
    label: "Etanol",
    molecule: {
      atoms: [
        { id: 1, x: 0, y: 0 },
        { id: 2, x: 1, y: 0 },
        { id: 3, x: 2, y: 0, element: "O" },
      ],
      bonds: [[1, 2], [2, 3]],
    },
  },
  {
    label: "Metoxietano",
    molecule: {
      atoms: [
        { id: 1, x: 0, y: 0 },
        { id: 2, x: 1, y: 0 },
        { id: 3, x: 2, y: 0, element: "O" },
        { id: 4, x: 3, y: 0 },
      ],
      bonds: [[1, 2], [2, 3], [3, 4]],
    },
  },
  {
    label: "Etanal",
    molecule: {
      atoms: [
        { id: 1, x: 0, y: 0 },
        { id: 2, x: 1, y: 0 },
        { id: 3, x: 1, y: -1, element: "O" },
      ],
      bonds: [[1, 2], [2, 3, 2]],
    },
  },
  {
    label: "Propan-2-ona",
    molecule: {
      atoms: [
        { id: 1, x: 0, y: 0 },
        { id: 2, x: 1, y: 0 },
        { id: 3, x: 2, y: 0 },
        { id: 4, x: 1, y: -1, element: "O" },
      ],
      bonds: [[1, 2], [2, 3], [2, 4, 2]],
    },
  },
  {
    label: "Ácido etanoico",
    molecule: {
      atoms: [
        { id: 1, x: 0, y: 0 },
        { id: 2, x: 1, y: 0 },
        { id: 3, x: 1, y: -1, element: "O" },
        { id: 4, x: 2, y: 0, element: "O" },
      ],
      bonds: [[1, 2], [2, 3, 2], [2, 4]],
    },
  },
  {
    label: "Etanoato de metilo",
    molecule: {
      atoms: [
        { id: 1, x: 0, y: 0 },
        { id: 2, x: 1, y: 0 },
        { id: 3, x: 1, y: -1, element: "O" },
        { id: 4, x: 2, y: 0, element: "O" },
        { id: 5, x: 3, y: 0 },
      ],
      bonds: [[1, 2], [2, 3, 2], [2, 4], [4, 5]],
    },
  },
  {
    label: "Etanamina",
    molecule: {
      atoms: [
        { id: 1, x: 0, y: 0 },
        { id: 2, x: 1, y: 0 },
        { id: 3, x: 2, y: 0, element: "N" },
      ],
      bonds: [[1, 2], [2, 3]],
    },
  },
  {
    label: "Etanamida",
    molecule: {
      atoms: [
        { id: 1, x: 0, y: 0 },
        { id: 2, x: 1, y: 0 },
        { id: 3, x: 1, y: -1, element: "O" },
        { id: 4, x: 2, y: 0, element: "N" },
      ],
      bonds: [[1, 2], [2, 3, 2], [2, 4]],
    },
  },
  {
    label: "Cloroetano",
    molecule: {
      atoms: [
        { id: 1, x: 0, y: 0 },
        { id: 2, x: 1, y: 0 },
        { id: 3, x: 2, y: 0, element: "Cl" },
      ],
      bonds: [[1, 2], [2, 3]],
    },
  },
];

function cloneMolecule(molecule: Molecule): Molecule {
  return {
    atoms: molecule.atoms.map((atom) => ({ ...atom })),
    bonds: molecule.bonds.map((bond) => [...bond] as Bond),
    rings: molecule.rings
      ? molecule.rings.map((ring) => ({ id: ring.id, kind: ring.kind, atomIds: [...ring.atomIds] }))
      : undefined,
    ...(molecule.fusedRingJunctionStereo?{fusedRingJunctionStereo:{...molecule.fusedRingJunctionStereo,
      fusionAtomIds:[...molecule.fusedRingJunctionStereo.fusionAtomIds] as [number,number],
      fusionBond:[...molecule.fusedRingJunctionStereo.fusionBond] as [number,number]} }:{}),
    ...(molecule.fusedRingSystemStereo?{fusedRingSystemStereo:{...molecule.fusedRingSystemStereo,
      junctions:molecule.fusedRingSystemStereo.junctions.map(junction=>({...junction,
        fusionAtomIds:[...junction.fusionAtomIds] as [number,number],
        fusionBond:[...junction.fusionBond] as [number,number],
        ringIds:[...junction.ringIds] as [number,number]})) as FusedTricyclicStereochemistry["junctions"]}}:{}),
    ...(molecule.fusedPolycyclicStereo?{fusedPolycyclicStereo:{...molecule.fusedPolycyclicStereo,
      ringSizes:[...molecule.fusedPolycyclicStereo.ringSizes],ringIds:[...molecule.fusedPolycyclicStereo.ringIds],
      junctions:molecule.fusedPolycyclicStereo.junctions.map(junction=>({...junction,
        fusionAtomIds:[...junction.fusionAtomIds] as [number,number],fusionBond:[...junction.fusionBond] as [number,number],
        ringIds:[...junction.ringIds] as [number,number]})),
      atomStereo:molecule.fusedPolycyclicStereo.atomStereo.map(center=>({...center})),
      ...(molecule.fusedPolycyclicStereo.locantAtomIds?{locantAtomIds:{...molecule.fusedPolycyclicStereo.locantAtomIds}}:{})}}:{}),
    ...(molecule.manualDisplayDirections?.length
      ? { manualDisplayDirections: molecule.manualDisplayDirections.map((placement) => ({ ...placement })) }
      : {}),
    ...(molecule.isMirrored ? { isMirrored: true } : {}),
    ...(molecule.stableSkeletalOrientation ? { stableSkeletalOrientation: true } : {}),
    ...(molecule.incrementalLayout ? { incrementalLayout: {
      signature: molecule.incrementalLayout.signature,
      skeletal: molecule.incrementalLayout.skeletal.map((point) => ({...point})),
      semiDeveloped: molecule.incrementalLayout.semiDeveloped.map((point) => ({...point})),
      adjustments: molecule.incrementalLayout.adjustments.map((adjustment) => ({...adjustment})),
    }} : {}),
  };
}

function buildAdjacency(molecule: Molecule) {
  const adjacency = new Map<number, number[]>();
  molecule.atoms.forEach((atom) => adjacency.set(atom.id, []));
  molecule.bonds.forEach(([a, b]) => {
    adjacency.get(a)?.push(b);
    adjacency.get(b)?.push(a);
  });
  return adjacency;
}

function pathBetween(start: number, end: number, adjacency: Map<number, number[]>) {
  const queue = [start];
  const previous = new Map<number, number | null>([[start, null]]);

  while (queue.length) {
    const current = queue.shift()!;
    if (current === end) break;
    for (const neighbor of adjacency.get(current) ?? []) {
      if (!previous.has(neighbor)) {
        previous.set(neighbor, current);
        queue.push(neighbor);
      }
    }
  }

  if (!previous.has(end)) return [];

  const path: number[] = [];
  let cursor: number | null | undefined = end;
  while (cursor != null) {
    path.unshift(cursor);
    cursor = previous.get(cursor);
  }
  return path;
}

function compareNumberLists(a: number[], b: number[]) {
  const length = Math.max(a.length, b.length);
  for (let index = 0; index < length; index += 1) {
    const left = a[index] ?? Number.POSITIVE_INFINITY;
    const right = b[index] ?? Number.POSITIVE_INFINITY;
    if (left !== right) return left - right;
  }
  return 0;
}

type AuditableChainCandidate = {
  path: number[];
  substituents: NamedSubstituent[];
  doubleBondLocants: number[];
  tripleBondLocants: number[];
  primaryLocants?: number[];
  prefixCount?: number;
};

type ParentSelectionConvention = "blue-book-2013" | "iupac-1979-legacy";

function candidateAlphabeticalTieBreak(candidate: AuditableChainCandidate) {
  return [...candidate.substituents]
    .sort((left, right) => compareAlphabeticalNames(left.sortName, right.sortName))
    .map((substituent) => `${stripForAlphabetizing(substituent.sortName)}:${substituent.locant}`)
    .join("|");
}

function numberingCriteria(candidate: AuditableChainCandidate): NumberingCriteria {
  return {
    principalGroupLocants: [...(candidate.primaryLocants ?? [])].sort((a, b) => a - b),
    multipleBondLocants: [...candidate.doubleBondLocants, ...candidate.tripleBondLocants].sort((a, b) => a - b),
    doubleBondLocants: [...candidate.doubleBondLocants].sort((a, b) => a - b),
    prefixLocants: candidate.substituents.map((item) => item.locant).sort((a, b) => a - b),
    alphabeticalTieBreak: candidateAlphabeticalTieBreak(candidate),
  };
}

function parentCriteria(candidate: AuditableChainCandidate): ParentCandidateCriteria {
  const numbering = numberingCriteria(candidate);
  return {
    principalGroupCount: candidate.primaryLocants?.length ?? 0,
    multipleBondCount: candidate.doubleBondLocants.length + candidate.tripleBondLocants.length,
    carbonCount: candidate.path.length,
    doubleBondCount: candidate.doubleBondLocants.length,
    principalGroupLocants: numbering.principalGroupLocants,
    multipleBondLocants: numbering.multipleBondLocants,
    doubleBondLocants: numbering.doubleBondLocants,
    prefixCount: candidate.prefixCount ?? candidate.substituents.length,
    prefixLocants: numbering.prefixLocants,
    alphabeticalTieBreak: numbering.alphabeticalTieBreak,
  };
}

function firstParentComparisonCriterion(left: ParentCandidateCriteria, right: ParentCandidateCriteria,
  convention: ParentSelectionConvention) {
  const descending = (a: number, b: number) => b - a;
  const comparisons: [string, number, string?][] = convention === "iupac-1979-legacy" ? [
    ["principal characteristic groups", descending(left.principalGroupCount, right.principalGroupCount)],
    ["multiple bonds", descending(left.multipleBondCount, right.multipleBondCount)],
    ["skeletal atom count", descending(left.carbonCount, right.carbonCount)],
    ["double-bond count", descending(left.doubleBondCount, right.doubleBondCount)],
    ["principal-group locants", compareNumberLists(left.principalGroupLocants, right.principalGroupLocants)],
    ["multiple-bond locants", compareNumberLists(left.multipleBondLocants, right.multipleBondLocants)],
    ["double-bond locants", compareNumberLists(left.doubleBondLocants, right.doubleBondLocants)],
    ["prefix count", descending(left.prefixCount, right.prefixCount)],
    ["prefix locants", compareNumberLists(left.prefixLocants, right.prefixLocants)],
    ["alphabetical tie-break", left.alphabeticalTieBreak.localeCompare(right.alphabeticalTieBreak, "en", { sensitivity: "base" })],
  ] : [
    ["principal characteristic groups", descending(left.principalGroupCount, right.principalGroupCount)],
    ["skeletal atom count", descending(left.carbonCount, right.carbonCount), "P-44.3.2"],
    ["multiple bonds", descending(left.multipleBondCount, right.multipleBondCount), "P-44.3.2"],
    ["double-bond count", descending(left.doubleBondCount, right.doubleBondCount), "P-44.3.2"],
    ["principal-group locants", compareNumberLists(left.principalGroupLocants, right.principalGroupLocants), "P-44.4"],
    ["multiple-bond locants", compareNumberLists(left.multipleBondLocants, right.multipleBondLocants), "P-44.4"],
    ["double-bond locants", compareNumberLists(left.doubleBondLocants, right.doubleBondLocants), "P-44.4"],
    ["prefix count", descending(left.prefixCount, right.prefixCount), "P-45"],
    ["prefix locants", compareNumberLists(left.prefixLocants, right.prefixLocants), "P-45"],
    ["alphabetical tie-break", left.alphabeticalTieBreak.localeCompare(right.alphabeticalTieBreak, "en", { sensitivity: "base" }), "P-45"],
  ];
  const decisive = comparisons.find(([, result]) => result !== 0);
  return decisive ? { criterion: decisive[0], comparison: decisive[1] as -1 | 1, ruleReference: decisive[2] } : undefined;
}

function compareParentCandidateFrameworks(left: AuditableChainCandidate, right: AuditableChainCandidate,
  convention: ParentSelectionConvention) {
  const a = parentCriteria(left), b = parentCriteria(right);
  return firstParentComparisonCriterion(a, b, convention)?.comparison ?? 0;
}

/** Selects numbering for each framework first, then compares parent frameworks. */
function selectParentCandidateWithTrace<T extends AuditableChainCandidate>(
  candidates: T[],
  convention: ParentSelectionConvention,
  molecule: Molecule,
): { chosen: T; tetrahedralNumbering?: TetrahedralNumberingEvidence; geometricNumbering?: GeometricNumberingEvidence;
  trace: { profile: "blue-book-2013" | "iupac-1979-legacy"; evaluatedCandidateCount: number;
  candidates: { atomIds: number[]; bondIds: [number, number][]; selected: boolean;
    decisiveCriterion?: string; ruleReference?: string }[] } } {
  const frameworks = new Map<string, T[]>();
  candidates.forEach((candidate) => {
    const forward = candidate.path.join(",");
    const reverse = [...candidate.path].reverse().join(",");
    const key = forward < reverse ? forward : reverse;
    const variants = frameworks.get(key) ?? [];
    variants.push(candidate);
    frameworks.set(key, variants);
  });
  const centers=convention==="blue-book-2013" && !molecule.rings?.length
    && !molecule.bonds.some(bond=>bond[3]) && !molecule.atoms.some(atom=>atom.charge)
    && molecule.atoms.filter(atom=>atom.tetrahedralParity).length>=2
    ? getTetrahedralStereoCenters(molecule) : [];
  const completeStereo=centers.length>1 && centers.length===getPotentialTetrahedralStereoCenterIds(molecule).length;
  const stereoNumbering=new Map<T,TetrahedralNumberingEvidence>();
  const geometricNumbering = new Map<T,GeometricNumberingEvidence>();
  const completeGeometricScope = convention === "blue-book-2013" && !molecule.rings?.length
    && !molecule.atoms.some(atom=>atom.charge || atom.tetrahedralParity)
    && molecule.bonds.filter(bond=>bond[3]).length>=2 && !getPotentialTetrahedralStereoCenterIds(molecule).length;
  const numbered = [...frameworks.values()].map(variants=>{
    const first=numberParent(variants,numberingCriteria);
    if((!completeStereo && !completeGeometricScope)||variants.length!==2)return first;
    const other=variants.find(candidate=>candidate!==first)!;
    if(compareNumberings(numberingCriteria(first),numberingCriteria(other))!==0)return first;
    if (completeGeometricScope) {
      const geometric = compareGeometricNumbering(molecule,first.path,other.path);
      if (!geometric) return first;
      const selected = geometric.comparison < 0 ? first : other;
      geometricNumbering.set(selected,geometric.evidence);
      return selected;
    }
    const stereo=compareTetrahedralNumbering(first.path,other.path,centers);
    if(!stereo)return first;
    const selected=stereo.comparison<0?first:other;
    stereoNumbering.set(selected,stereo.evidence);
    return selected;
  });
  const ranked = [...numbered].sort((left, right) => compareParentCandidateFrameworks(left, right, convention));
  const chosen = ranked[0];
  const traceCandidates = ranked.slice(0, 4).map((candidate, index) => {
    const comparison = index === 0 ? undefined : firstParentComparisonCriterion(parentCriteria(chosen), parentCriteria(candidate), convention);
    const bondIds = candidate.path.slice(0, -1).flatMap((a, index) => {
      const b = candidate.path[index + 1];
      return [[a, b] as [number, number]];
    });
    return { atomIds: [...candidate.path], bondIds, selected: index === 0,
      ...(comparison ? { decisiveCriterion: comparison.criterion, ...(comparison.ruleReference ? { ruleReference: comparison.ruleReference } : {}) } : {}) };
  });
  return { chosen, tetrahedralNumbering: stereoNumbering.get(chosen), geometricNumbering:geometricNumbering.get(chosen),
    trace: { profile: convention, evaluatedCandidateCount: numbered.length, candidates: traceCandidates } };
}

function stripForAlphabetizing(name: string) {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("es")
    .trim()
    .replace(/^(?:(?:\d+(?:,\d+)*|n(?:,n)*)-)+/, "")
    .replace(/[0-9,()\-]/g, "")
    .replace(/^(?:di|tri|tetra|penta|hexa|hepta|octa|bis|tris|tetrakis|pentakis|hexakis)/, "")
    .replace(/^(?:sec|terc|tert)/, "");
}

function compareAlphabeticalNames(left: string, right: string) {
  const keyComparison = stripForAlphabetizing(left).localeCompare(
    stripForAlphabetizing(right),
    "es",
    { sensitivity: "base" },
  );
  return keyComparison || left.localeCompare(right, "es", { sensitivity: "base" });
}

function resolveSubstituentNaming(
  substituent: NamedSubstituent,
  enabledAliases: ReadonlySet<string>,
) {
  const alias = getSubstituentAlias(substituent.name);
  if (alias && (enabledAliases.has(alias.systematic)
    || enabledAliases.has(getSubstituentAliasSelectionKey(substituent)))) {
    return {
      name: alias.common,
      sortName: stripForAlphabetizing(alias.common),
      complex: false,
    };
  }
  return {
    name: substituent.name,
    sortName: stripForAlphabetizing(substituent.name),
    complex: substituent.complex,
  };
}

function compareSubstituentAlphabeticalLocants(
  left: NamedSubstituent[],
  right: NamedSubstituent[],
  enabledAliases: readonly string[] = [],
) {
  // An occurrence-specific alias changes rendering only. It must not change
  // which equivalent parent path is selected, otherwise the selected branch
  // can become part of the parent chain before its alias is formatted.
  const enabled = new Set(enabledAliases.filter((selection) => !selection.includes(":")));
  const orderedLocants = (items: NamedSubstituent[]) => [...items]
    .sort((a, b) => {
      const leftName = resolveSubstituentNaming(a, enabled);
      const rightName = resolveSubstituentNaming(b, enabled);
      return compareAlphabeticalNames(leftName.sortName, rightName.sortName)
        || a.locant - b.locant;
    })
    .map((item) => item.locant);
  return compareNumberLists(orderedLocants(left), orderedLocants(right));
}

function sortFormattedPrefixParts(prefixParts: string[]) {
  return [...prefixParts].sort(compareAlphabeticalNames);
}

function formatSubstituentGroups(
  substituents: NamedSubstituent[],
  enabledAliases: readonly string[] = [],
  language: AppLanguage = "es",
) {
  const enabled = new Set(enabledAliases);
  const groups = new Map<string, { items: NamedSubstituent[]; name: string; complex: boolean; sortName: string }>();
  substituents.forEach((substituent) => {
    const rendered = resolveSubstituentNaming(substituent, enabled);
    const key = `${rendered.complex ? "complex" : "simple"}:${rendered.name}`;
    const current = groups.get(key) ?? {
      items: [],
      name: rendered.name,
      complex: rendered.complex,
      sortName: rendered.sortName,
    };
    current.items.push(substituent);
    groups.set(key, current);
  });

  return [...groups.values()]
    .sort((left, right) => {
      return language === "en"
        ? stripForAlphabetizing(translateSpanishIupacForDisplay(left.sortName)).localeCompare(
          stripForAlphabetizing(translateSpanishIupacForDisplay(right.sortName)), "en", { sensitivity: "base" })
        : compareAlphabeticalNames(left.sortName, right.sortName);
    })
    .map((group) => {
      const locants = group.items.map((item) => item.locant).sort((a, b) => a - b).join(",");
      if (group.items.length === 1) {
        return group.complex ? `${locants}-(${group.name})` : `${locants}-${group.name}`;
      }
      if (group.complex) {
        const prefix = complexPrefixes[group.items.length] ?? `${group.items.length}×`;
        return `${locants}-${prefix}(${group.name})`;
      }
      const prefix = simplePrefixes[group.items.length] ?? `${group.items.length}×`;
      return `${locants}-${prefix}${group.name}`;
    });
}

function collectSubtree(root: number, blocked: Set<number>, adjacency: Map<number, number[]>) {
  const result: number[] = [];
  const stack = [root];
  const seen = new Set(blocked);
  while (stack.length) {
    const current = stack.pop()!;
    if (seen.has(current)) continue;
    seen.add(current);
    result.push(current);
    for (const neighbor of adjacency.get(current) ?? []) stack.push(neighbor);
  }
  return result;
}

function nameSubstituent(
  root: number,
  parent: number | null,
  adjacency: Map<number, number[]>,
  bondOrders?: ReadonlyMap<string, BondOrder>,
  preferSystematicUnsaturatedPrefix = false,
  attachmentOrder: BondOrder = 1,
): Omit<NamedSubstituent, "locant"> {
  const component = collectSubtree(root, new Set(parent === null ? [] : [parent]), adjacency);
  // P-29.2/P-56.4: a terminal carbon attached by = is methylidene, not methyl.
  // Carbon parents supply the actual attachment order; ring attachments must
  // not silently turn an exocyclic =CH2 group into methyl either.
  if (attachmentOrder === 2 && component.length === 1) {
    return { name: "metilideno", sortName: "metilideno", complex: false, atomIds: component };
  }
  const componentSet = new Set(component);
  // Record the boundary independently from multiple bonds within the group.
  // Until name reconstruction supports this class, keep it explicitly unsupported.
  if (parent !== null && attachmentOrder > 1 && bondOrders && component.length > 1) {
    const internalBonds = component.flatMap(id => (adjacency.get(id) ?? [])
      .filter(other => componentSet.has(other) && id < other)
      .map(other => bondOrders.get(bondKey(id, other)) ?? 1));
    const linear = internalBonds.length === component.length - 1
      && component.every(id => (adjacency.get(id) ?? []).filter(other => componentSet.has(other)).length <= 2)
      && (adjacency.get(root) ?? []).filter(id => componentSet.has(id)).length === 1;
    const prefix = alkaneRoots[component.length];
    if (linear && prefix && internalBonds.every(order => order === 1)) {
      const name = `${prefix}${attachmentOrder === 2 ? "ilideno" : "ilidino"}`;
      return { name, sortName: name, complex: false, atomIds: component,
        attachment: { parentAtomId: parent, rootAtomId: root, order: attachmentOrder },
        unsaturatedBonds: [], unsupported: true };
    }
  }
  const internalEdges = component.reduce((count, id) => count
    + (adjacency.get(id) ?? []).filter(other => componentSet.has(other)).length, 0) / 2;
  // This routine names rooted trees. A ring needs a separate parent grammar;
  // excluding only the previous vertex otherwise recurses around it forever.
  if (internalEdges >= component.length) return {
    name: "sustituyente cíclico no compatible", sortName: "", complex: true,
    atomIds: component, unsupported: true,
  };
  // P-32.1.1: for the three-carbon acyclic alkenyl whose point of
  // attachment lies inside the chain, use the chain through that point.
  // Match connectivity and bond orders, never a previously rendered name.
  if (parent !== null && attachmentOrder === 1 && bondOrders && component.length === 3) {
    const ends = (adjacency.get(root) ?? []).filter(id => componentSet.has(id));
    const terminal = ends.length === 2 && ends.every(id => (adjacency.get(id) ?? []).filter(n => componentSet.has(n)).length === 1);
    const doubleEnd = ends.find(id => bondOrders.get(bondKey(root, id)) === 2);
    const singleEnd = ends.find(id => (bondOrders.get(bondKey(root, id)) ?? 1) === 1);
    if (terminal && doubleEnd !== undefined && singleEnd !== undefined) {
      return { name: "prop-1-en-2-il", sortName: stripForAlphabetizing("prop-1-en-2-il"), complex: true,
        atomIds: component, unsaturatedBonds: [{locant: 1, order: 2, atomIds: [doubleEnd, root]}] };
    }
  }
  const rootPaths: number[][] = [];

  const walk = (current: number, previous: number | null, path: number[]) => {
    const children = (adjacency.get(current) ?? []).filter(
      (neighbor) => neighbor !== previous && componentSet.has(neighbor),
    );
    if (!children.length) {
      rootPaths.push(path);
      return;
    }
    children.forEach((child) => walk(child, current, [...path, child]));
  };
  walk(root, null, [root]);

  const maxLength = Math.max(...rootPaths.map((path) => path.length));
  const candidates = rootPaths
    .filter((path) => path.length === maxLength)
    .map((path) => {
      const pathSet = new Set(path);
      const branches: NamedSubstituent[] = [];
      path.forEach((atomId, index) => {
        for (const neighbor of adjacency.get(atomId) ?? []) {
          if (!componentSet.has(neighbor) || pathSet.has(neighbor)) continue;
          const named = nameSubstituent(neighbor, atomId, adjacency, bondOrders, preferSystematicUnsaturatedPrefix);
          branches.push({ ...named, locant: index + 1 });
        }
      });
      return { path, branches };
    })
    .sort((left, right) => {
      const pathUnsaturation = (path: readonly number[]) => path.slice(0, -1).flatMap((atomId, index) => {
        const order = bondOrders?.get(bondKey(atomId, path[index + 1])) ?? 1;
        return order > 1 ? [{ locant: index + 1, order }] : [];
      });
      const leftUnsaturation = pathUnsaturation(left.path), rightUnsaturation = pathUnsaturation(right.path);
      if (leftUnsaturation.length !== rightUnsaturation.length) return rightUnsaturation.length - leftUnsaturation.length;
      const unsaturationLocants = compareNumberLists(
        leftUnsaturation.map(({ locant }) => locant), rightUnsaturation.map(({ locant }) => locant));
      if (unsaturationLocants) return unsaturationLocants;
      const unsaturationOrder = compareNumberLists(
        leftUnsaturation.map(({ order }) => order), rightUnsaturation.map(({ order }) => order));
      if (unsaturationOrder) return unsaturationOrder;
      if (left.branches.length !== right.branches.length) return right.branches.length - left.branches.length;
      const leftLocants = left.branches.map((branch) => branch.locant).sort((a, b) => a - b);
      const rightLocants = right.branches.map((branch) => branch.locant).sort((a, b) => a - b);
      const locantComparison = compareNumberLists(leftLocants, rightLocants);
      return locantComparison || compareSubstituentAlphabeticalLocants(left.branches, right.branches);
    });

  const chosen = candidates[0];
  const doubleBondLocants: number[] = [];
  const tripleBondLocants: number[] = [];
  chosen.path.slice(0, -1).forEach((atomId, index) => {
    const order = bondOrders?.get(bondKey(atomId, chosen.path[index + 1])) ?? 1;
    if (order === 2) doubleBondLocants.push(index + 1);
    if (order === 3) tripleBondLocants.push(index + 1);
  });
  const internalBondOrder = chosen.path.length === 2
    ? bondOrders?.get(bondKey(chosen.path[0], chosen.path[1]))
    : undefined;
  const unsaturatedPrefixName = preferSystematicUnsaturatedPrefix || chosen.path.length > 2
    ? makeUnsaturatedSubstituentName(chosen.path.length, doubleBondLocants, tripleBondLocants)
    : undefined;
  const parentName = chosen.path.length === 2 && internalBondOrder === 2
    ? preferSystematicUnsaturatedPrefix ? "etenil" : "vinil"
    : chosen.path.length === 2 && internalBondOrder === 3 && preferSystematicUnsaturatedPrefix
      ? "etinil"
      : unsaturatedPrefixName ?? alkylNames[chosen.path.length] ?? `alquilo de ${chosen.path.length} carbonos`;
  const branchParts = formatSubstituentGroups(chosen.branches);
  const name = branchParts.length ? `${branchParts.join("-")}${parentName}` : parentName;
  // A multiple bond omitted by the rooted path must be represented by a
  // recursively named branch. Never silently turn an unsaturated group into
  // a saturated one when that branch representation cannot express it.
  const pathSet = new Set(chosen.path);
  const omittedMultipleBond = chosen.path.some(id => (adjacency.get(id) ?? []).some(other =>
    componentSet.has(other) && !pathSet.has(other) && (bondOrders?.get(bondKey(id, other)) ?? 1) > 1));
  const attachmentTreeEdges = component.reduce((count,id)=>count+(adjacency.get(id)??[]).filter(other=>componentSet.has(other)).length,0)/2;
  const terminalAttachmentRoot = parent !== null && attachmentOrder > 1 && bondOrders
    && chosen.path[0] === root
    && (adjacency.get(root) ?? []).filter(id => componentSet.has(id)).length === 1
    && attachmentTreeEdges === component.length - 1
    && component.every(id => (adjacency.get(id) ?? []).filter(other => componentSet.has(other))
      .every(other => (bondOrders.get(bondKey(id,other)) ?? 1) === 1));
  const supportedAttachmentBranches = chosen.branches.every(branch => branch.name === "metil"
    && branch.atomIds.length === 1 && !branch.unsupported && !branch.unsaturatedBonds?.length);
  const attachmentSuffix = attachmentOrder === 2 ? "ilideno" : attachmentOrder === 3 ? "ilidino" : undefined;
  const attachmentStem = parentName.endsWith("il") ? parentName.slice(0, -2) + attachmentSuffix : undefined;
  const multipleAttachmentName = terminalAttachmentRoot && attachmentSuffix && attachmentStem
    && chosen.path.length >= 2 && !omittedMultipleBond && supportedAttachmentBranches
    ? `${branchParts.length ? `${branchParts.join("-")}` : ""}${attachmentStem}` : undefined;

  return {
    name: multipleAttachmentName ?? name,
    ...(multipleAttachmentName || omittedMultipleBond || chosen.branches.some(branch => branch.unsupported) ? { unsupported: true } : {}),
    sortName: stripForAlphabetizing(multipleAttachmentName ?? name),
    complex: branchParts.length > 0 || Boolean(unsaturatedPrefixName),
    atomIds: component,
    ...(multipleAttachmentName ? { attachment: { parentAtomId: parent!, rootAtomId: root, order: attachmentOrder },
      attachmentPathAtomIds: [...chosen.path], attachmentBranches: chosen.branches.map(({locant,...branch})=>({locant,branch})) } : {}),
    unsaturatedBonds: chosen.path.slice(0, -1).flatMap((atomId, index) => {
      const next = chosen.path[index + 1];
      const order = bondOrders?.get(bondKey(atomId, next)) ?? 1;
      return order > 1 ? [{ locant: index + 1, order, atomIds: [atomId, next] as [number, number] }] : [];
    }),
  };
}

function makeUnsaturatedSubstituentName(
  carbonCount: number,
  doubleLocants: readonly number[],
  tripleLocants: readonly number[],
) {
  if (!doubleLocants.length && !tripleLocants.length) return undefined;
  if (carbonCount === 2 && doubleLocants.length === 1 && doubleLocants[0] === 1) return undefined;
  if (carbonCount === 2 && tripleLocants.length === 1 && tripleLocants[0] === 1) return undefined;
  const root = alkaneRoots[carbonCount];
  if (!root) return undefined;
  const multiplicity = (count: number) => count > 1 ? simplePrefixes[count] ?? `${count}` : "";
  const doublePart = doubleLocants.length
    ? `${doubleLocants.join(",")}-${multiplicity(doubleLocants.length)}en`
    : "";
  const triplePart = tripleLocants.length
    ? `${tripleLocants.join(",")}-${multiplicity(tripleLocants.length)}in`
    : "";
  const rootVowel = doubleLocants.length > 1 || tripleLocants.length > 1 ? "a" : "";
  return `${root}${rootVowel}-${doublePart}${doublePart && triplePart ? "-" : ""}${triplePart}-1-il`;
}

function makeChainName(length: number, doubleLocants: number[], tripleLocants: number[]) {
  const root = alkaneRoots[length];
  if (!root) return `hidrocarburo de ${length} carbonos`;
  if (!doubleLocants.length && !tripleLocants.length) return `${root}ano`;

  const unsaturationPrefix = (count: number) => simplePrefixes[count] ?? `${count}`;
  if (doubleLocants.length && !tripleLocants.length) {
    if (doubleLocants.length === 1) {
      return length <= 2 ? `${root}eno` : `${root}-${doubleLocants[0]}-eno`;
    }
    return `${root}a-${doubleLocants.join(",")}-${unsaturationPrefix(doubleLocants.length)}eno`;
  }
  if (tripleLocants.length && !doubleLocants.length) {
    if (tripleLocants.length === 1) {
      return length <= 2 ? `${root}ino` : `${root}-${tripleLocants[0]}-ino`;
    }
    return `${root}a-${tripleLocants.join(",")}-${unsaturationPrefix(tripleLocants.length)}ino`;
  }

  const alkenePart = doubleLocants.length === 1
    ? `${doubleLocants[0]}-en`
    : `${doubleLocants.join(",")}-${unsaturationPrefix(doubleLocants.length)}en`;
  const alkynePart = tripleLocants.length === 1
    ? `${tripleLocants[0]}-ino`
    : `${tripleLocants.join(",")}-${unsaturationPrefix(tripleLocants.length)}ino`;
  const compoundRoot = doubleLocants.length > 1 || tripleLocants.length > 1
    ? `${root}a`
    : root;
  return `${compoundRoot}-${alkenePart}-${alkynePart}`;
}

function molecularFormula(molecule: Molecule) {
  const counts = new Map<ChemicalElement, number>();
  molecule.atoms.forEach((atom) => {
    const element = getElement(atom);
    counts.set(element, (counts.get(element) ?? 0) + 1);
  });
  const hydrogenCount = molecule.atoms.reduce(
    (total, atom) => total + getImplicitHydrogens(atom.id, molecule),
    0,
  );

  const formatCount = (element: ChemicalElement, alwaysShowCount = false) => {
    const count = counts.get(element) ?? 0;
    if (!count) return "";
    return `${element}${count > 1 || alwaysShowCount ? toSubscript(count) : ""}`;
  };

  return [
    formatCount("C", true),
    hydrogenCount ? `H${toSubscript(hydrogenCount)}` : "",
    formatCount("Br"),
    formatCount("Cl"),
    formatCount("F"),
    formatCount("I"),
    formatCount("N"),
    formatCount("O"),
    formatCount("S"),
  ].filter(Boolean).join("");
}

function aromaticCommonName(substituents: NamedSubstituent[]) {
  if (substituents.length === 1 && substituents[0].name === "metil") return "tolueno";
  if (substituents.length !== 2 || substituents.some((item) => item.name !== "metil")) return undefined;

  const locants = substituents.map((item) => item.locant).sort((a, b) => a - b).join(",");
  if (locants === "1,2") return "o-xileno";
  if (locants === "1,3") return "m-xileno";
  if (locants === "1,4") return "p-xileno";
  return undefined;
}

function ringBaseName(ring: RingInfo) {
  const root = alkaneRoots[ring.atomIds.length];
  if (ring.kind === "aromatic") return ring.atomIds.length === 6 ? "benceno" : "aromático";
  return root ? `ciclo${root}ano` : `cicloalcano de ${ring.atomIds.length} carbonos`;
}

function unsaturatedRingBaseName(
  ring: RingInfo,
  doubleBondLocants: number[],
  tripleBondLocants: number[],
) {
  if (ring.kind === "aromatic" || (!doubleBondLocants.length && !tripleBondLocants.length)) {
    return ringBaseName(ring);
  }
  return `ciclo${makeChainName(
    ring.atomIds.length,
    doubleBondLocants,
    tripleBondLocants,
  )}`;
}

function ringSubstituentName(ring: RingInfo) {
  if (ring.kind === "aromatic") return ring.atomIds.length === 6 ? "fenil" : "aril";
  const root = alkaneRoots[ring.atomIds.length];
  return root ? `ciclo${root}il` : `cicloalquilo de ${ring.atomIds.length} carbonos`;
}

function orientedRingPaths(ring: RingInfo) {
  const paths: number[][] = [];
  ring.atomIds.forEach((_, startIndex) => {
    ([1, -1] as const).forEach((direction) => {
      paths.push(
        Array.from({ length: ring.atomIds.length }, (__, offset) => {
          const index = (startIndex + direction * offset + ring.atomIds.length) % ring.atomIds.length;
          return ring.atomIds[index];
        }),
      );
    });
  });
  return paths;
}

/** Propose a localized numbering for a single aromatic parent with no suffix. */
export function proposeLocalizedAromaticNumbering(molecule: Molecule, analysis: Analysis, language: AppLanguage) {
  if (analysis.family !== "aromatic" || analysis.chainName !== "benceno" || analysis.primaryFunctionalGroup
    || analysis.doubleBondLocants.length || analysis.tripleBondLocants.length
    || molecule.rings?.length !== 1 || analysis.substituents.some(item => item.complex)) return null;
  const ring = molecule.rings[0], pathSet = new Set(analysis.mainChain);
  if (ring.kind !== "aromatic" || ring.atomIds.length !== 6 || ring.atomIds.some(id => {
    const atom=molecule.atoms.find(item => item.id===id);
    return !atom || (atom.element ?? "C") !== "C";
  }) || ring.atomIds.length !== analysis.mainChain.length
    || pathSet.size !== ring.atomIds.length || ring.atomIds.some(id => !pathSet.has(id))
    || ring.atomIds.some((id,index) => !molecule.bonds.some(([a,b]) =>
      a === id && b === ring.atomIds[(index+1)%ring.atomIds.length]
      || b === id && a === ring.atomIds[(index+1)%ring.atomIds.length]))) return null;
  const anchored = analysis.substituents.map(item => ({item,anchor:analysis.mainChain[item.locant-1]}));
  if (anchored.some(({anchor}) => anchor === undefined || !pathSet.has(anchor))) return null;
  const candidates = orientedRingPaths(ring).map(path => ({path,
    substituents:anchored.map(({item,anchor}) => ({...item,locant:path.indexOf(anchor)+1})),
    doubleBondLocants:[] as number[], tripleBondLocants:[] as number[]}));
  const chosen = numberParent(candidates, candidate => numberingCriteria({...candidate,
    substituents:candidate.substituents.map(item => ({...item,sortName:language === "en"
      ? translateSpanishIupacForDisplay(item.sortName) : item.sortName}))}));
  return {mainChain:chosen.path, numberedAtoms:new Map(chosen.path.map((id,index) => [id,index+1])),
    substituents:chosen.substituents};
}

/** Keep name, reasoning and canvas on one graph-derived localized analysis. */
export function resolveLocalizedCurrentAnalysis(molecule: Molecule, analysis: Analysis, language: AppLanguage,
  enabledAliases: readonly string[] = []): Analysis {
  if (language !== "en" || enabledAliases.length || molecule.atoms.some(atom => atom.tetrahedralParity || atom.tetrahedralBondTo)
    || molecule.bonds.some(bond => bond[3])) return analysis;
  const nitrogenParts=analysis.primaryFunctionalGroup==="amide" || analysis.primaryFunctionalGroup==="amine"
    ? nitrogenSubstituentPrefixes(analysis.functionalGroups.find(g=>g.kind===analysis.primaryFunctionalGroup),analysis.mainChain,molecule,carbonSkeleton(molecule)):[];
  if(analysis.substituents.length+nitrogenParts.length<2)return analysis;
  // A single terminal suffix fixes the acyclic origin independently of prefix
  // citation. Reorder the complete flat prefix list using the target language,
  // only when the generic rendering accounts for the whole source name.
  const terminalGroups=analysis.functionalGroups.filter(group=>group.kind===analysis.primaryFunctionalGroup);
  if(analysis.family==="acyclic" && ["carboxylicAcid","amide","aldehyde","nitrile"].includes(analysis.primaryFunctionalGroup??"")
    && terminalGroups.length===1 && locantForGroup(terminalGroups[0],analysis.mainChain)===1
    && combinePrefixAndParent(formatSubstituentGroups(analysis.substituents,[],"es"),analysis.chainName)===analysis.name) {
    const name=combinePrefixAndParent(formatSubstituentGroups(analysis.substituents,[],language),analysis.chainName);
    return name===analysis.name?analysis:{...analysis,name};
  }
  // A retained functional benzene fixes C1 at the suffix-bearing atom. The
  // two remaining ring directions must still be compared with localized
  // alphabetic keys: Spanish yodo and English iodo can reverse a tie.
  const functionalAromatic = analysis.family === "aromatic"
    && ["benzaldehído", "benzonitrilo", "benzamida"].includes(analysis.chainName)
    && ["aldehyde", "nitrile", "amide"].includes(analysis.primaryFunctionalGroup ?? "")
    && terminalGroups.length === 1 && (molecule.rings?.length === 1 || Boolean(amideBenzylEvidence(molecule,terminalGroups[0])))
    && analysis.mainChain.length === 6 && !analysis.substituents.some(item => item.complex)
    && combinePrefixAndParent(sortFormattedPrefixParts([...nitrogenParts,...formatSubstituentGroups(analysis.substituents, [], "es")]), analysis.chainName) === analysis.name;
  if (functionalAromatic) {
    const parent = analysis.mainChain, ring = molecule.rings!.find(candidate=>candidate.atomIds.length===parent.length && candidate.atomIds.every(id=>parent.includes(id)));
    if(!ring)return analysis;
    const validRing = ring.kind === "aromatic" && ring.atomIds.length === 6
      && new Set(parent).size === 6 && parent.every(id => {
        const atom = molecule.atoms.find(item => item.id === id);
        return ring.atomIds.includes(id) && !!atom && (atom.element ?? "C") === "C";
      })
      && parent.every((id,index) => molecule.bonds.some(([a,b]) =>
        a === id && b === parent[(index+1)%6] || b === id && a === parent[(index+1)%6]));
    const anchored=analysis.substituents.map(item => ({item, anchor:parent[item.locant-1]}));
    if (validRing && anchorLocantForGroup(terminalGroups[0], parent, carbonSkeleton(molecule)) === 1
      && anchored.every(({anchor}) => anchor !== undefined)) {
      const paths=[parent,[parent[0],...parent.slice(1).reverse()]];
      const candidates=paths.map(path=>({path,primaryLocants:[1],doubleBondLocants:[] as number[],tripleBondLocants:[] as number[],
        substituents:anchored.map(({item,anchor})=>({...item,locant:path.indexOf(anchor)+1}))}));
      const chosen=numberParent(candidates,candidate=>numberingCriteria({...candidate,
        substituents:candidate.substituents.map(item=>({...item,sortName:translateSpanishIupacForDisplay(item.sortName)}))}));
      const parts=[...nitrogenParts,...formatSubstituentGroups(chosen.substituents, [], language)]
        .sort((a,b)=>compareAlphabeticalNames(translateSpanishIupacForDisplay(a),translateSpanishIupacForDisplay(b)));
      const name=combinePrefixAndParent(parts, analysis.chainName);
      return {...analysis,name,mainChain:chosen.path,numberedAtoms:new Map(chosen.path.map((id,i)=>[id,i+1])),substituents:chosen.substituents};
    }
  }
  const proposal = proposeLocalizedAromaticNumbering(molecule, analysis, language);
  if (!proposal) return analysis;
  const name = `${formatSubstituentGroups(proposal.substituents, [], language).join("-")}${analysis.chainName}`;
  return {...analysis, ...proposal, name};
}

function ringCandidates(
  molecule: Molecule,
  ring: RingInfo,
  _enabledAliases: readonly string[] = [],
) {
  const adjacency = buildAdjacency(molecule);
  const bondOrders = new Map(
    molecule.bonds.map((bond) => [bondKey(bond[0], bond[1]), getBondOrder(bond)]),
  );
  const ringSet = new Set(ring.atomIds);
  const candidates = orientedRingPaths(ring).map((path) => {
    const substituents: NamedSubstituent[] = [];
    const doubleBondLocants: number[] = [];
    const tripleBondLocants: number[] = [];

    if (ring.kind === "cycloalkane") {
      path.forEach((atomId, index) => {
        const nextAtomId = path[(index + 1) % path.length];
        const order = bondOrders.get(bondKey(atomId, nextAtomId)) ?? 1;
        if (order === 2) doubleBondLocants.push(index + 1);
        if (order === 3) tripleBondLocants.push(index + 1);
      });
    }

    path.forEach((atomId, index) => {
      for (const neighbor of adjacency.get(atomId) ?? []) {
        if (ringSet.has(neighbor)) continue;
        const neighboringRing = molecule.rings?.find(
          (candidateRing) => candidateRing.id !== ring.id && candidateRing.atomIds.includes(neighbor),
        );
        if (neighboringRing) {
          const name = ringSubstituentName(neighboringRing);
          substituents.push({
            locant: index + 1,
            name,
            sortName: name,
            complex: false,
            atomIds: neighboringRing.atomIds,
          });
          continue;
        }

        const component = collectSubtree(neighbor, new Set([atomId]), adjacency);
        const reachesAnotherRing = molecule.rings?.some(
          (candidateRing) => candidateRing.id !== ring.id
            && candidateRing.atomIds.some((ringAtomId) => component.includes(ringAtomId)),
        );
        const named = reachesAnotherRing
          ? {
              name: "grupo policíclico",
              sortName: "grupo policíclico",
              complex: true,
              atomIds: component,
            }
          : nameSubstituent(neighbor, atomId, adjacency, bondOrders, false,
            bondOrders.get(bondKey(atomId,neighbor))??1);
        substituents.push({ ...named, locant: index + 1 });
      }
    });
    return { path, substituents, doubleBondLocants, tripleBondLocants };
  });

  return candidates;
}

function buildRingAnalysis(
  molecule: Molecule,
  ring: RingInfo,
  family: RingKind | "polycyclic",
  enabledAliases: readonly string[] = [],
): Analysis {
  const chosen = numberParent(ringCandidates(molecule, ring, enabledAliases), numberingCriteria);
  const chainName = unsaturatedRingBaseName(
    ring,
    chosen.doubleBondLocants,
    chosen.tripleBondLocants,
  );
  const substituentParts = formatSubstituentGroups(chosen.substituents, enabledAliases);
  // A multiple bond can distinguish substituent positions, so retain the locant.
  const singleSubstituent = chosen.substituents.length === 1
    && chosen.doubleBondLocants.length === 0
    && chosen.tripleBondLocants.length === 0
    ? resolveSubstituentNaming(chosen.substituents[0], new Set(enabledAliases))
    : undefined;
  let name = singleSubstituent
    ? `${singleSubstituent.complex ? `(${singleSubstituent.name})` : singleSubstituent.name}${chainName}`
    : substituentParts.length
      ? `${substituentParts.join("-")}${chainName}`
      : chainName;

  const rings = molecule.rings ?? [];
  const allAtomsBelongToRings = molecule.atoms.every((atom) =>
    rings.some((candidateRing) => candidateRing.atomIds.includes(atom.id)),
  );
  if (
    rings.length === 2
    && rings.every((candidateRing) => candidateRing.kind === "aromatic" && candidateRing.atomIds.length === 6)
    && allAtomsBelongToRings
  ) {
    name = "bifenilo";
  }

  return {
    name,
    commonName: rings.length === 1 && ring.kind === "aromatic"
      ? aromaticCommonName(chosen.substituents)
      : undefined,
    formula: molecularFormula(molecule),
    family,
    mainChain: chosen.path,
    chainName,
    substituents: chosen.substituents,
    numberedAtoms: new Map(chosen.path.map((atomId, index) => [atomId, index + 1])),
    doubleBondLocants: chosen.doubleBondLocants,
    tripleBondLocants: chosen.tripleBondLocants,
    functionalGroups: [],
  };
}

function analyzeRingMolecule(molecule: Molecule, enabledAliases: readonly string[] = []): Analysis {
  const ring = molecule.rings![0];
  return buildRingAnalysis(molecule, ring, ring.kind, enabledAliases);
}

function analyzeMultiRingMolecule(molecule: Molecule, enabledAliases: readonly string[] = []): Analysis {
  const rings = molecule.rings!;
  const adjacency = buildAdjacency(molecule);
  const ranked = [...rings].sort((left, right) => {
    const linkedRingCount = (ring: RingInfo) => {
      const linked = new Set<number>();
      ring.atomIds.forEach((atomId) => {
        for (const neighbor of adjacency.get(atomId) ?? []) {
          const other = rings.find(
            (candidateRing) => candidateRing.id !== ring.id && candidateRing.atomIds.includes(neighbor),
          );
          if (other) linked.add(other.id);
        }
      });
      return linked.size;
    };
    const linkDifference = linkedRingCount(right) - linkedRingCount(left);
    if (linkDifference !== 0) return linkDifference;
    if (left.kind !== right.kind) return left.kind === "aromatic" ? -1 : 1;
    return right.atomIds.length - left.atomIds.length;
  });
  return buildRingAnalysis(molecule, ranked[0], "polycyclic", enabledAliases);
}

function analyzeHydrocarbonMolecule(
  molecule: Molecule,
  enabledAliases: readonly string[] = [],
  externalSubstituents: readonly { anchorId: number; substituent: Omit<NamedSubstituent, "locant"> }[] = [],
  convention: ParentSelectionConvention = "blue-book-2013",
  methylideneAttachments = false,
): Analysis {
  if ((molecule.rings?.length ?? 0) > 1) return analyzeMultiRingMolecule(molecule, enabledAliases);
  if (molecule.rings?.length === 1) return analyzeRingMolecule(molecule, enabledAliases);

  const adjacency = buildAdjacency(molecule);
  const bondOrders = new Map(
    molecule.bonds.map((bond) => [bondKey(bond[0], bond[1]), getBondOrder(bond)]),
  );
  const atomIds = molecule.atoms.map((atom) => atom.id);
  const orientedPaths: number[][] = atomIds.length === 1 ? [[atomIds[0]]] : [];

  atomIds.forEach((start, startIndex) => {
    atomIds.slice(startIndex + 1).forEach((end) => {
      const path = pathBetween(start, end, adjacency);
      orientedPaths.push(path, [...path].reverse());
    });
  });

  const candidates = orientedPaths.map((path) => {
    const pathSet = new Set(path);
    const substituents: NamedSubstituent[] = [];
    const doubleBondLocants: number[] = [];
    const tripleBondLocants: number[] = [];

    path.slice(0, -1).forEach((atomId, index) => {
      const order = bondOrders.get(bondKey(atomId, path[index + 1])) ?? 1;
      if (order === 2) doubleBondLocants.push(index + 1);
      if (order === 3) tripleBondLocants.push(index + 1);
    });

    path.forEach((atomId, index) => {
      for (const neighbor of adjacency.get(atomId) ?? []) {
        if (pathSet.has(neighbor)) continue;
        const named = nameSubstituent(neighbor, atomId, adjacency, bondOrders, true,
          methylideneAttachments ? bondOrders.get(bondKey(atomId, neighbor)) ?? 1 : 1);
        substituents.push({ ...named, locant: index + 1 });
      }
      externalSubstituents
        .filter((external) => external.anchorId === atomId)
        .forEach((external) => substituents.push({ ...external.substituent, locant: index + 1 }));
    });

    return {
      path,
      substituents,
      doubleBondLocants,
      tripleBondLocants,
      multipleBondCount: doubleBondLocants.length + tripleBondLocants.length,
    };
  });

  const {chosen,tetrahedralNumbering,geometricNumbering} = selectParentCandidateWithTrace(candidates, convention, molecule);
  const parentAtoms = new Set(chosen.path);
  const multipleAttachment = methylideneAttachments && molecule.bonds.some(([a, b, order = 1]) =>
    order > 1 && parentAtoms.has(a) !== parentAtoms.has(b));
  const incompleteAttachment = multipleAttachment && !verifyCurrentMethylideneModel(molecule, {
    ...chosen, mainChain: chosen.path,
  });
  const chainName = makeChainName(
    chosen.path.length,
    chosen.doubleBondLocants,
    chosen.tripleBondLocants,
  );
  const substituentParts = formatSubstituentGroups(chosen.substituents, enabledAliases);
  const name = substituentParts.length ? `${substituentParts.join("-")}${chainName}` : chainName;
  const numberedAtoms = new Map(chosen.path.map((atomId, index) => [atomId, index + 1]));
  const reconstructedName = incompleteAttachment ? linearMultipleAttachmentName(molecule, {
    mainChain: chosen.path, substituents: chosen.substituents,
    doubleBondLocants: chosen.doubleBondLocants, tripleBondLocants: chosen.tripleBondLocants,
  }) : undefined;

  return {
    name: incompleteAttachment ? reconstructedName ?? COMPLEX_NAME_UNAVAILABLE_MESSAGE : name,
    ...(incompleteAttachment && !reconstructedName ? { cyclicUnsupported: "current-multiple-attachment-not-completely-represented" } : {}),
    formula: molecularFormula(molecule),
    family: "acyclic",
    mainChain: chosen.path,
    chainName,
    substituents: chosen.substituents,
    numberedAtoms,
    tetrahedralNumbering,
    geometricNumbering,
    doubleBondLocants: chosen.doubleBondLocants,
    tripleBondLocants: chosen.tripleBondLocants,
    functionalGroups: [],
  };
}

/** Prove the bounded current model using the existing
 * graph identity utility. This does not choose or renumber a parent. */
export function verifyCurrentMethylideneModel(molecule: Molecule, analysis: Pick<Analysis,
  "mainChain" | "substituents" | "doubleBondLocants" | "tripleBondLocants">): boolean {
  try {
    const n = analysis.mainChain.length;
    const methylidenes = analysis.substituents.filter(substituent => substituent.name === "metilideno");
    const s = methylidenes[0];
    const skeleton = carbonSkeleton(molecule);
    if (n < 3 || n > 100 || new Set(analysis.mainChain).size !== n
      || methylidenes.length !== 1 || s.atomIds.length !== 1
      || !Number.isInteger(s.locant) || s.locant < 1 || s.locant > n || analysis.tripleBondLocants.length
      || analysis.mainChain.includes(s.atomIds[0]) || skeleton.atoms.length !== n + 1
      || skeleton.bonds.length !== skeleton.atoms.length - 1
      || skeleton.atoms.some(a => getElement(a) !== "C" || a.charge || getValenceUsed(a.id, molecule) > 4)
      || getImplicitHydrogens(s.atomIds[0], molecule) !== 2) return false;
    const locants = analysis.doubleBondLocants;
    if (locants.some((l, i) => !Number.isInteger(l) || l < 1 || l >= n || i > 0 && l <= locants[i - 1])) return false;
    const expected = {
      atoms: Array.from({ length: n }, (_, id) => ({ id, element: "C", charge: undefined as number | undefined })),
      bonds: Array.from({ length: n - 1 }, (_, i): [number, number, number] => [i, i + 1, locants.includes(i + 1) ? 2 : 1]),
    };
    const forced = new Map(analysis.mainChain.map((id, i) => [i, id]));
    expected.atoms.push({ id: n, element: "C", charge: undefined });
    expected.bonds.push([s.locant - 1, n, 2]);
    forced.set(n, s.atomIds[0]);
    return legacyGraphsIdentical(expected, skeleton, forced);
  } catch { return false; }
}

/** Reconstructs the bounded linear carbon skeleton from the parent and
 * substituent evidence, then verifies atom correspondence and every bond
 * order against the molecular graph. This proves constitutional identity;
 * stereochemical descriptors remain separately gated by the stereo inspector. */
export function verifyLinearMultipleBondSubstituentModel(molecule: Molecule, analysis: Pick<Analysis,
  "mainChain" | "substituents" | "doubleBondLocants" | "tripleBondLocants">,
  expectedStereo: readonly { atomIds: readonly [number, number]; configuration: "E" | "Z" }[] = [],
  expectedTetrahedralStereo: readonly { atomId: number; configuration: "R" | "S" }[] = []): boolean {
  try {
    const skeleton = carbonSkeleton(molecule);
    const candidates = analysis.substituents.filter(item => item.attachment && item.unsupported);
    if (candidates.length !== 1 || analysis.mainChain.length < 2) return false;
    const substituent = candidates[0]!;
    const attachment = substituent.attachment!;
    const parentIndex = analysis.mainChain.indexOf(attachment.parentAtomId);
    if (parentIndex < 0 || substituent.atomIds.length < 2
      || new Set(substituent.atomIds).size !== substituent.atomIds.length
      || substituent.atomIds.includes(attachment.parentAtomId)
      || !substituent.atomIds.includes(attachment.rootAtomId)
      || ![2, 3].includes(attachment.order)) return false;

    const group = new Set(substituent.atomIds);
    const internalBonds = skeleton.bonds.filter(([a,b])=>group.has(a)&&group.has(b));
    const internalEdges = new Map(substituent.atomIds.map(id=>[id,[] as number[]]));
    for(const [a,b,order=1] of internalBonds){
      if(order!==1)return false;
      internalEdges.get(a)!.push(b);internalEdges.get(b)!.push(a);
    }
    if(internalBonds.length!==substituent.atomIds.length-1
      || internalEdges.get(attachment.rootAtomId)!.length!==1)return false;
    const attachmentPath=substituent.attachmentPathAtomIds;
    let substituentPath:number[];
    if(attachmentPath){
      substituentPath=[...attachmentPath];
      if(substituentPath[0]!==attachment.rootAtomId||new Set(substituentPath).size!==substituentPath.length
        ||substituentPath.some(id=>!group.has(id))||substituentPath.length<2)return false;
    }else{
      if([...internalEdges.values()].some(neighbors=>neighbors.length>2))return false;
      substituentPath=[attachment.rootAtomId];
      let previous=-1,current=attachment.rootAtomId;
      while(substituentPath.length<substituent.atomIds.length){
        const next=internalEdges.get(current)!.find(id=>id!==previous);
        if(next===undefined||substituentPath.includes(next))return false;
        substituentPath.push(next);previous=current;current=next;
      }
    }
    const branches=substituent.attachmentBranches??[];
    if(branches.some(({locant,branch})=>!Number.isInteger(locant)||locant<2||locant>substituentPath.length
      ||branch.name!=="metil"||branch.atomIds.length!==1||branch.unsupported||branch.unsaturatedBonds?.length))return false;
    const branchIds=branches.flatMap(item=>item.branch.atomIds);
    if(new Set([...substituentPath,...branchIds]).size!==substituent.atomIds.length
      ||substituent.atomIds.some(id=>![...substituentPath,...branchIds].includes(id)))return false;
    const expectedSubstituentName=`${branches.length?formatSubstituentGroups(branches.map(({locant,branch})=>({...branch,locant})) .map(item=>item)):""}${alkaneRoots[substituentPath.length]}${attachment.order===2?"ilideno":"ilidino"}`;
    if(substituent.name!==expectedSubstituentName)return false;
    const expectedAtoms = [...analysis.mainChain, ...substituentPath, ...branchIds].map((id, index) => ({ id: index, element: "C" }));
    const expectedBonds: [number, number, number][] = [];
    analysis.mainChain.slice(1).forEach((id, index) => {
      const locant = index + 1;
      const order = analysis.doubleBondLocants.includes(locant) ? 2
        : analysis.tripleBondLocants.includes(locant) ? 3 : 1;
      expectedBonds.push([index, index + 1, order]);
    });
    substituentPath.slice(1).forEach((_id, index) =>
      expectedBonds.push([analysis.mainChain.length + index, analysis.mainChain.length + index + 1, 1]));
    branches.forEach(({locant,branch},index)=>expectedBonds.push([
      analysis.mainChain.length+locant-1, analysis.mainChain.length+substituentPath.length+index, 1]));
    expectedBonds.push([parentIndex, analysis.mainChain.length, attachment.order]);
    const forced = new Map<number, number>();
    analysis.mainChain.forEach((id, index) => forced.set(index, id));
    substituentPath.forEach((id, index) => forced.set(analysis.mainChain.length + index, id));
    branches.forEach(({branch},index)=>forced.set(analysis.mainChain.length+substituentPath.length+index,branch.atomIds[0]!));
    if (molecule.atoms.length !== skeleton.atoms.length || skeleton.atoms.length !== expectedAtoms.length
      || !legacyGraphsIdentical({ atoms: expectedAtoms, bonds: expectedBonds }, skeleton, forced)) return false;

    // Rebuild the verified correspondence while carrying absolute R/S and
    // directional E/Z metadata from each mapped source atom/bond. The
    // constitutional comparison above remains a separate proof from stereo.
    const sourceAtoms = new Map(molecule.atoms.map(atom => [atom.id, atom]));
    const reconstructedIds = [...analysis.mainChain, ...substituentPath, ...branchIds];
    const reconstructed = {
      atoms: reconstructedIds.map(id => ({ ...sourceAtoms.get(id)! })),
      bonds: expectedBonds.map(([a, b, order]) => {
        const sourceA = reconstructedIds[a]!, sourceB = reconstructedIds[b]!;
        const sourceBond = molecule.bonds.find(([x, y]) => x === sourceA && y === sourceB || x === sourceB && y === sourceA);
        if (!sourceBond || (sourceBond[2] ?? 1) !== order) throw new Error("Bond evidence mismatch");
        const bond = [sourceA, sourceB, order] as Bond;
        bond[3] = sourceBond[3];
        return bond;
      }),
    };
    const sourceParityAtoms=molecule.atoms.filter(atom=>atom.tetrahedralParity);
    const sourceCenters=getTetrahedralStereoCenters(molecule);
    const reconstructedCenters=getTetrahedralStereoCenters(reconstructed);
    if(sourceParityAtoms.length!==sourceCenters.length||expectedTetrahedralStereo.length!==sourceCenters.length
      ||reconstructedCenters.length!==sourceCenters.length)return false;
    const expectedCenters=new Map(expectedTetrahedralStereo.map(center=>[center.atomId,center.configuration]));
    if(expectedCenters.size!==expectedTetrahedralStereo.length)return false;
    const sourceStereoGraph=buildOpenChemLibStereoGraph(molecule);
    for(const center of sourceCenters){
      const mappedConfiguration=expectedCenters.get(center.atomId);
      const reconstructedConfiguration=reconstructedCenters.find(item=>item.atomId===center.atomId)?.configuration;
      const sourceIndex=sourceStereoGraph.atomIdToIndex.get(center.atomId);
      const sourceAtom=sourceAtoms.get(center.atomId);
      const reconstructedAtom=reconstructed.atoms.find(atom=>atom.id===center.atomId);
      if(mappedConfiguration!==center.configuration||reconstructedConfiguration!==center.configuration
        ||sourceIndex===undefined
        ||tetrahedralConfigurationFromOpenChemLib(sourceStereoGraph.molecule,sourceIndex)!==center.configuration
        ||sourceAtom?.tetrahedralParity!==reconstructedAtom?.tetrahedralParity
        ||sourceAtom?.tetrahedralBondTo!==reconstructedAtom?.tetrahedralBondTo)return false;
    }
    if(expectedTetrahedralStereo.some(center=>!sourceCenters.some(source=>source.atomId===center.atomId)))return false;
    for (const [a, b, order] of expectedBonds.filter(([, , bondOrder]) => bondOrder === 2)) {
      const left = reconstructedIds[a]!, right = reconstructedIds[b]!;
      const originalStereo = inspectDoubleBondStereochemistry(molecule, left, right);
      const reconstructedStereo = inspectDoubleBondStereochemistry(reconstructed, left, right);
      const sourceBond = molecule.bonds.find(([x, y]) => x === left && y === right || x === right && y === left);
      const expected = expectedStereo.filter(item => item.atomIds.includes(left) && item.atomIds.includes(right));
      if (expected.length > 1 || (sourceBond?.[3] && expected.length !== 1)
        || (expected.length === 1 && (!sourceBond?.[3] || expected[0]!.configuration !== originalStereo.configuration))) return false;
      if (originalStereo.stereogenic !== reconstructedStereo.stereogenic
        || originalStereo.configuration !== reconstructedStereo.configuration) return false;
    }
    if (expectedStereo.some(item => !expectedBonds.some(([a, b, order]) => order === 2
      && item.atomIds.includes(reconstructedIds[a]!) && item.atomIds.includes(reconstructedIds[b]!)))) return false;
    return true;
  } catch { return false; }
}

function linearAttachmentTetrahedralMapping(molecule:Molecule,analysis:Pick<Analysis,
  "mainChain"|"substituents">) {
  const assigned=getTetrahedralStereoCenters(molecule);
  if(molecule.atoms.filter(atom=>atom.tetrahedralParity).length!==assigned.length)return;
  const substituent=analysis.substituents.find(item=>item.attachment);
  if(!substituent?.attachment||!substituent.attachmentPathAtomIds)return assigned.length?undefined:[];
  const parentLocants=new Map(analysis.mainChain.map((atomId,index)=>[atomId,index+1]));
  const internalLocants=new Map(substituent.attachmentPathAtomIds.map((atomId,index)=>[atomId,index+1]));
  const mapped=assigned.map(center=>{
    const parentLocant=parentLocants.get(center.atomId);
    if(parentLocant!==undefined)return {...center,scope:"parent" as const,locant:parentLocant};
    const internalLocant=internalLocants.get(center.atomId);
    if(internalLocant!==undefined)return {...center,scope:"substituent" as const,locant:internalLocant};
    return undefined;
  });
  return mapped.every((center):center is NonNullable<typeof center>=>Boolean(center))?mapped:undefined;
}

/** Adds CIP-verified descriptors at the front of the parent name or its
 * corresponding substituent prefix (Blue Book 2013, P-91.3). */
export function linearMultipleAttachmentStereochemicalName(molecule:Molecule,analysis:Pick<Analysis,
  "mainChain"|"substituents"|"doubleBondLocants"|"tripleBondLocants">):string|undefined {
  let name=linearMultipleAttachmentName(molecule,analysis);
  const mapped=linearAttachmentTetrahedralMapping(molecule,analysis);
  const substituent=analysis.substituents.find(item=>item.attachment);
  if(!name||!mapped||!substituent)return;
  const parentRS=mapped.filter(item=>item.scope==="parent").map(item=>({locant:item.locant,configuration:item.configuration}));
  const parentPrefix=/^\(((?:\d+[EZ](?:,\d+[EZ])*))\)-/.exec(name);
  const parentDescriptors=[
    ...(parentPrefix?parentPrefix[1].split(",").map(item=>({locant:Number(item.slice(0,-1)),configuration:item.slice(-1)})):[]),
    ...parentRS,
  ].sort((a,b)=>a.locant-b.locant||a.configuration.localeCompare(b.configuration));
  if(parentPrefix||parentRS.length){
    const base=parentPrefix?name.slice(parentPrefix[0].length):name;
    name="("+parentDescriptors.map(item=>""+item.locant+item.configuration).join(",")+")-"+base;
  }
  const internalRS=mapped.filter(item=>item.scope==="substituent").sort((a,b)=>a.locant-b.locant);
  if(internalRS.length){
    const original=String(substituent.locant)+"-("+substituent.name+")";
    const start=name.indexOf(original);
    if(start<0)return;
    const descriptor="("+internalRS.map(item=>""+item.locant+item.configuration).join(",")+")-";
    name=name.slice(0,start)+String(substituent.locant)+"-["+descriptor+substituent.name+"]"+name.slice(start+original.length);
  }
  return name;
}

export function linearMultipleAttachmentName(molecule: Molecule, analysis: Pick<Analysis,
  "mainChain" | "substituents" | "doubleBondLocants" | "tripleBondLocants">): string | undefined {
  if (analysis.substituents.length !== 1 || analysis.doubleBondLocants.length || analysis.tripleBondLocants.length) return;
  const substituent = analysis.substituents[0]!;
  const attachment = substituent.attachment;
  if (!attachment || ![2,3].includes(attachment.order) || substituent.locant !== analysis.mainChain.indexOf(attachment.parentAtomId) + 1) return;
  const bond = molecule.bonds.find(([a, b]) => a === attachment.parentAtomId && b === attachment.rootAtomId
    || b === attachment.parentAtomId && a === attachment.rootAtomId);
  if (!bond) return;
  const stereo = attachment.order===2 ? inspectDoubleBondStereochemistry(molecule, attachment.parentAtomId, attachment.rootAtomId) : undefined;
  if (bond[3] && (!stereo?.stereogenic || !stereo.configuration)) return;
  if (attachment.order===3 && bond[3]) return;
  const evidence = bond[3] && stereo?.configuration
    ? [{ atomIds: [attachment.parentAtomId, attachment.rootAtomId] as [number, number], configuration: stereo.configuration }]
    : [];
  const tetrahedral=linearAttachmentTetrahedralMapping(molecule,analysis);
  if (!tetrahedral||!verifyLinearMultipleBondSubstituentModel(molecule, analysis, evidence,
    tetrahedral.map(({atomId,configuration})=>({atomId,configuration})))) return;
  const descriptor = bond[3] && stereo?.configuration ? `(${substituent.locant}${stereo.configuration})-` : "";
  const prefix = substituent.complex ? `${substituent.locant}-(${substituent.name})` : `${substituent.locant}-${substituent.name}`;
  return `${descriptor}${prefix}${makeChainName(analysis.mainChain.length, [], [])}`;
}

function acyclicCarbonDiameter(molecule:Molecule) {
  const skeleton=carbonSkeleton(molecule), count=skeleton.atoms.length;
  if(count<1 || skeleton.bonds.length!==count-1 || skeleton.rings?.length)return;
  const adjacency=buildAdjacency(skeleton);
  const distances=(start:number) => {
    const distance=new Map<number,number>([[start,0]]), queue=[start];
    for(let index=0;index<queue.length;index++){
      const atom=queue[index]!;
      for(const next of adjacency.get(atom)??[])if(!distance.has(next)){
        distance.set(next,distance.get(atom)!+1);queue.push(next);
      }
    }
    return distance;
  };
  const first=skeleton.atoms[0]!.id, fromFirst=distances(first);
  if(fromFirst.size!==count)return;
  const farthest=[...fromFirst].sort((a,b)=>b[1]-a[1])[0]?.[0];
  if(farthest===undefined)return;
  const fromFarthest=distances(farthest);
  return fromFarthest.size===count ? Math.max(...fromFarthest.values())+1 : undefined;
}

function verifiedLinearAttachmentScopes(molecule:Molecule,analysis:Analysis,activeName:string,language:AppLanguage,
  profile:ReasoningNomenclatureProfile) {
  if(profile!=="blue-book-2013")return [];
  const localName=linearMultipleAttachmentName(molecule,analysis);
  const localStereoName=linearMultipleAttachmentStereochemicalName(molecule,analysis);
  const displayedNames=[localName,localStereoName].filter((name):name is string=>Boolean(name))
    .flatMap(name=>[name,stripStereochemicalDescriptors(name)])
    .map(name=>language==="en"?translateSpanishIupacForDisplay(name):name);
  if(!localName||analysis.name!==localName||!displayedNames.includes(activeName))return [];
  return analysis.substituents.flatMap(substituent=>{
    const attachment=substituent.attachment;
    const bond=attachment&&molecule.bonds.find(([a,b])=>(a===attachment.parentAtomId&&b===attachment.rootAtomId)
      ||(a===attachment.rootAtomId&&b===attachment.parentAtomId));
    return attachment?.order===2&&bond&&(bond[2]??1)===2&&analysis.mainChain[substituent.locant-1]===attachment.parentAtomId
      ?[{parentAtomId:attachment.parentAtomId,rootAtomId:attachment.rootAtomId,locant:substituent.locant,
        internalNumbering:new Map(substituent.attachmentPathAtomIds?.map((id,index)=>[id,index+1])),
        substituentName:language==="en"?translateSpanishIupacForDisplay(substituent.name):substituent.name}]:[];
  });
}

function carbonSkeleton(molecule: Molecule): Molecule {
  const carbonIds = new Set(
    molecule.atoms.filter(isCarbonAtom).map((atom) => atom.id),
  );
  const skeleton: Molecule = {
    atoms: molecule.atoms.filter(isCarbonAtom).map((atom) => ({ ...atom, element: "C" as const })),
    bonds: molecule.bonds
      .filter(([a, b]) => carbonIds.has(a) && carbonIds.has(b))
      .map((bond) => [...bond] as Bond),
    rings: molecule.rings?.map((ring) => ({ ...ring, atomIds: [...ring.atomIds] })),
  };
  if (skeleton.rings?.length) return skeleton;

  // Imported monocyles sometimes omit `rings`. The same graph utility is also
  // consumed by the 2D layout, so naming and rendering agree on what a simple
  // ring is without maintaining two detectors.
  const orderedRing = findOrderedSimpleMonocycle(skeleton);
  if (!orderedRing) return skeleton;
  return { ...skeleton, rings: [{ id: 1, kind: "cycloalkane", atomIds: orderedRing }] };
}

/** A graph-stable selection identity lets identical aliases toggle independently. */
export function getSubstituentAliasSelectionKey(
  substituent: { name: string; atomIds: readonly number[] },
) {
  const alias = getSubstituentAlias(substituent.name);
  if (!alias) return "";
  return `${alias.systematic}:${[...substituent.atomIds].sort((a, b) => a - b).join(",")}`;
}

function heterocycleRing(molecule: Molecule) {
  return molecule.rings?.find((ring) => ring.atomIds.some((atomId) => {
    const atom = getAtom(atomId, molecule);
    return atom ? !isCarbonAtom(atom) : false;
  }));
}

function heterocycleRingTopologySignatures(molecule: Molecule, ring: RingInfo) {
  const bondOrders = new Map(
    molecule.bonds.map((bond) => [bondKey(bond[0], bond[1]), getBondOrder(bond)]),
  );
  return new Set(orientedRingPaths(ring).map((path) => JSON.stringify(path.map((atomId, index) => {
    const nextAtomId = path[(index + 1) % path.length];
    const atom = getAtom(atomId, molecule);
    const order = ring.kind === "aromatic" ? 1 : bondOrders.get(bondKey(atomId, nextAtomId)) ?? 1;
    return [atom ? getElement(atom) : "C", order];
  }))));
}

const REGISTERED_HETEROCYCLE_RING_SIGNATURES = HETEROCYCLE_DEFINITIONS.flatMap((definition) => {
  const converted = moleculeFromSmiles(definition.smiles);
  if (!converted.ok) return [];
  const ring = heterocycleRing(converted.molecule);
  return ring
    ? [{ definition, signatures: heterocycleRingTopologySignatures(converted.molecule, ring) }]
    : [];
});

/** Matches a registered parent by its cyclic atom and bond graph, independent of traversal. */
export function registeredHeterocycleParentForRing(molecule: Molecule, ring: RingInfo) {
  const signatures = heterocycleRingTopologySignatures(molecule, ring);
  return REGISTERED_HETEROCYCLE_RING_SIGNATURES.find(({ definition, signatures: registered }) =>
    definition.kind === ring.kind
      && definition.size === ring.atomIds.length
      && [...signatures].some((signature) => registered.has(signature)),
  )?.definition;
}

function heterocycleRingAtomCounts(molecule: Molecule, ring: RingInfo) {
  const counts = new Map<string, number>();
  ring.atomIds.forEach((atomId) => {
    const atom = getAtom(atomId, molecule);
    const element = atom ? getElement(atom) : "C";
    counts.set(element, (counts.get(element) ?? 0) + 1);
  });
  return counts;
}

const RING_ELEMENT_NAMES: Record<string, { es: [string, string]; en: [string, string] }> = {
  C: { es: ["carbono", "carbonos"], en: ["carbon", "carbons"] },
  O: { es: ["oxígeno", "oxígenos"], en: ["oxygen", "oxygens"] },
  N: { es: ["nitrógeno", "nitrógenos"], en: ["nitrogen", "nitrogens"] },
  S: { es: ["azufre", "azufres"], en: ["sulfur", "sulfurs"] },
};

function heterocycleRingCompositionText(molecule: Molecule, ring: RingInfo, language: AppLanguage) {
  const counts = heterocycleRingAtomCounts(molecule, ring);
  const composition = [...counts.entries()]
    .sort(([left], [right]) => ["C", "O", "N", "S"].indexOf(left) - ["C", "O", "N", "S"].indexOf(right))
    .map(([element, count]) => {
      const names = RING_ELEMENT_NAMES[element];
      return names
        ? `${count} ${names[language][count === 1 ? 0 : 1]}`
        : `${count} ${element}`;
    });
  const joined = language === "en"
    ? composition.length < 2
      ? composition[0] ?? ""
      : composition.length === 2
        ? `${composition[0]} and ${composition[1]}`
        : `${composition.slice(0, -1).join(", ")}, and ${composition.at(-1)}`
    : composition.length < 2
      ? composition[0] ?? ""
      : `${composition.slice(0, -1).join(", ")} y ${composition.at(-1)}`;
  return language === "en"
    ? `The parent ring contains ${ring.atomIds.length} atoms: ${joined}.`
    : `El anillo principal contiene ${ring.atomIds.length} átomos: ${joined}.`;
}

/** The analysis card mixes functional classes with a hydrocarbon fallback; keep its structural fallback truthful. */
export function principalGroupAnalysisLabel(molecule: Molecule, analysis: Analysis, validatedGroup?: FunctionalGroupKind) {
  molecule = perceiveNamingRings(molecule).molecule;
  if (validatedGroup) return functionalGroupLabels[validatedGroup];
  if (analysis.primaryFunctionalLabel) return analysis.primaryFunctionalLabel;
  if (analysis.family === "aromatic"
    && analysis.functionalGroups.length > 0
    && analysis.functionalGroups.every((group) => group.kind === "nitro")) {
    return "Sin grupo de sufijo";
  }
  if (analysis.functionalGroups[0]?.label) return analysis.functionalGroups[0].label;
  if (heterocycleRing(molecule)) return "Heterociclo";
  return molecule.atoms.every(isCarbonAtom) ? "Hidrocarburo" : null;
}

function moleculeContainsHeterocycle(molecule: Molecule) {
  return Boolean(heterocycleRing(molecule));
}

function heterocycleParentName(molecule: Molecule, ring: RingInfo) {
  const name = registeredHeterocycleParentForRing(molecule, ring)?.name.es;
  return name?.toLocaleLowerCase("es") ?? "heterociclo no reconocido";
}

function heterocycleNumberedPaths(molecule: Molecule, ring: RingInfo) {
  const priority: Record<ChemicalElement, number> = {
    O: 0,
    S: 1,
    N: 2,
    C: 3,
    F: 4,
    Cl: 4,
    Br: 4,
    I: 4,
  };
  const preferred = Math.min(...ring.atomIds.map((atomId) => {
    const atom = getAtom(atomId, molecule);
    return priority[atom ? getElement(atom) : "C"];
  }));
  return orientedRingPaths(ring).filter((path) => {
    const atom = getAtom(path[0], molecule);
    return priority[atom ? getElement(atom) : "C"] === preferred;
  });
}

function formatHeterocycleNitrogenPrefixes(
  substituents: NamedSubstituent[],
  enabledAliases: readonly string[],
) {
  const enabled = new Set(enabledAliases);
  const groups = new Map<string, { count: number; sortName: string }>();
  substituents.forEach((substituent) => {
    const rendered = resolveSubstituentNaming(substituent, enabled);
    const current = groups.get(rendered.name) ?? { count: 0, sortName: rendered.sortName };
    current.count += 1;
    groups.set(rendered.name, current);
  });
  return [...groups.entries()]
    .sort(([left], [right]) => compareAlphabeticalNames(left, right))
    .map(([name, group]) => {
      const nLocants = Array.from({ length: group.count }, () => "N").join(",");
      const multiplier = group.count > 1 ? simplePrefixes[group.count] ?? `${group.count}×` : "";
      return `${nLocants}-${multiplier}${name}`;
    });
}

/**
 * Recognize only neutral pyridine parents bearing one or two complete,
 * directly attached carboxylic-acid groups. This deliberately excludes
 * esters, amides, extra ring substituents, and more complex heterocycles.
 */
function simplePyridineCarboxylicAcidAnalysis(
  molecule: Molecule,
  ring: RingInfo,
): Analysis | undefined {
  const definition = registeredHeterocycleParentForRing(molecule, ring);
  if (definition?.id !== "pyridine" || ring.kind !== "aromatic" || ring.atomIds.length !== 6) return;
  if (molecule.atoms.some((atom) => (atom.charge ?? 0) !== 0)) return;

  const ringAtoms = new Set(ring.atomIds);
  const ringNitrogens = ring.atomIds.filter((id) => getElement(getAtom(id, molecule)!) === "N");
  const ringCarbons = ring.atomIds.filter((id) => getElement(getAtom(id, molecule)!) === "C");
  if (ringNitrogens.length !== 1 || ringCarbons.length !== 5) return;

  const acids = detectFunctionalGroups(molecule).filter((group) => group.kind === "carboxylicAcid");
  if (acids.length < 1 || acids.length > 2) return;
  const expectedAtomIds = new Set(ring.atomIds);
  const attachmentByAcid = new Map<string, number>();
  const seenGroupAtoms = new Set<number>();
  for (const acid of acids) {
    const carbonyl = getAtom(acid.carbonId, molecule);
    const neighbors = atomNeighbors(acid.carbonId, molecule);
    const ringAttachments = neighbors.filter(({ atomId }) => ringAtoms.has(atomId));
    const oxygens = neighbors.filter(({ atomId }) => getElement(getAtom(atomId, molecule)!) === "O");
    const doubleOxygens = oxygens.filter(({ order }) => order === 2);
    const singleOxygens = oxygens.filter(({ order }) => order === 1);
    if (!carbonyl || !isCarbonAtom(carbonyl)
      || ringAttachments.length !== 1 || ringAttachments[0].order !== 1
      || !ringCarbons.includes(ringAttachments[0].atomId)
      || oxygens.length !== 2 || doubleOxygens.length !== 1 || singleOxygens.length !== 1
      || neighbors.length !== 3 || acid.atomIds.length !== 3
      || new Set(acid.atomIds).size !== 3
      || acid.atomIds.some((id) => seenGroupAtoms.has(id))) return;

    const singleOxygenId = singleOxygens[0].atomId;
    if (atomNeighbors(singleOxygenId, molecule).length !== 1) return;
    acid.atomIds.forEach((id) => {
      seenGroupAtoms.add(id);
      expectedAtomIds.add(id);
    });
    attachmentByAcid.set(acid.id, ringAttachments[0].atomId);
  }
  if (expectedAtomIds.size !== molecule.atoms.length
    || molecule.atoms.some((atom) => !expectedAtomIds.has(atom.id))) return;

  const bondOrders = new Map(
    molecule.bonds.map((bond) => [bondKey(bond[0], bond[1]), getBondOrder(bond)]),
  );
  const candidates = heterocycleNumberedPaths(molecule, ring).map((path) => {
    const attachmentLocants = acids
      .map((acid) => path.indexOf(attachmentByAcid.get(acid.id)! ) + 1)
      .sort((left, right) => left - right);
    const doubleBondLocants = path.flatMap((atomId, index) =>
      bondOrders.get(bondKey(atomId, path[(index + 1) % path.length])) === 2 ? [index + 1] : []);
    const tripleBondLocants = path.flatMap((atomId, index) =>
      bondOrders.get(bondKey(atomId, path[(index + 1) % path.length])) === 3 ? [index + 1] : []);
    return { path, attachmentLocants, doubleBondLocants, tripleBondLocants };
  });
  candidates.sort((left, right) => compareNumberLists(left.attachmentLocants, right.attachmentLocants));
  const chosen = candidates[0];
  if (!chosen || chosen.attachmentLocants.some((locant) => locant < 1)) return;

  const locants = chosen.attachmentLocants.join(",");
  const multiplier = acids.length === 1 ? "" : "di";
  const suffix = `piridina-${locants}-${multiplier}carboxílico`;
  const chainName = `ácido ${suffix}`;
  return {
    name: chainName,
    formula: molecularFormula(molecule),
    family: ring.kind,
    mainChain: chosen.path,
    chainName,
    substituents: [],
    numberedAtoms: new Map(chosen.path.map((atomId, index) => [atomId, index + 1])),
    doubleBondLocants: chosen.doubleBondLocants,
    tripleBondLocants: chosen.tripleBondLocants,
    functionalGroups: acids,
    primaryFunctionalGroup: "carboxylicAcid",
    primaryFunctionalLabel: functionalGroupLabels.carboxylicAcid,
  };
}

function analyzeHeterocycleMolecule(
  molecule: Molecule,
  ring: RingInfo,
  enabledAliases: readonly string[] = [],
): Analysis {
  const acidAnalysis = simplePyridineCarboxylicAcidAnalysis(molecule, ring);
  if (acidAnalysis) return acidAnalysis;
  const adjacency = buildAdjacency(molecule);
  const ringSet = new Set(ring.atomIds);
  const bondOrders = new Map(
    molecule.bonds.map((bond) => [bondKey(bond[0], bond[1]), getBondOrder(bond)]),
  );
  const candidates = heterocycleNumberedPaths(molecule, ring).map((path) => {
    const carbonSubstituents: NamedSubstituent[] = [];
    const nitrogenSubstituents: NamedSubstituent[] = [];
    const doubleBondLocants: number[] = [];
    const tripleBondLocants: number[] = [];

    path.forEach((atomId, index) => {
      const nextAtomId = path[(index + 1) % path.length];
      const order = bondOrders.get(bondKey(atomId, nextAtomId)) ?? 1;
      if (order === 2) doubleBondLocants.push(index + 1);
      if (order === 3) tripleBondLocants.push(index + 1);

      const parentAtom = getAtom(atomId, molecule);
      for (const neighbor of adjacency.get(atomId) ?? []) {
        if (ringSet.has(neighbor)) continue;
        const neighborAtom = getAtom(neighbor, molecule);
        if (!neighborAtom || !isCarbonAtom(neighborAtom)) continue;
        const named = nameSubstituent(neighbor, atomId, adjacency);
        const substituent = { ...named, locant: index + 1 };
        if (parentAtom && getElement(parentAtom) === "N") nitrogenSubstituents.push(substituent);
        else carbonSubstituents.push(substituent);
      }
    });
    return { path, carbonSubstituents, nitrogenSubstituents, doubleBondLocants, tripleBondLocants };
  });
  candidates.sort((left, right) => {
    const locants = (candidate: typeof left) => candidate.carbonSubstituents
      .map((substituent) => substituent.locant)
      .sort((a, b) => a - b);
    const locantComparison = compareNumberLists(locants(left), locants(right));
    if (locantComparison !== 0) return locantComparison;
    return compareSubstituentAlphabeticalLocants(
      left.carbonSubstituents,
      right.carbonSubstituents,
      enabledAliases,
    );
  });
  const chosen = candidates[0];
  const chainName = heterocycleParentName(molecule, ring);
  const prefixParts = sortFormattedPrefixParts([
    ...formatHeterocycleNitrogenPrefixes(chosen.nitrogenSubstituents, enabledAliases),
    ...formatSubstituentGroups(chosen.carbonSubstituents, enabledAliases),
  ]);

  return {
    name: combinePrefixAndParent(prefixParts, chainName),
    formula: molecularFormula(molecule),
    family: ring.kind,
    mainChain: chosen.path,
    chainName,
    substituents: [...chosen.carbonSubstituents, ...chosen.nitrogenSubstituents],
    numberedAtoms: new Map(chosen.path.map((atomId, index) => [atomId, index + 1])),
    doubleBondLocants: chosen.doubleBondLocants,
    tripleBondLocants: chosen.tripleBondLocants,
    functionalGroups: [],
  };
}

/**
 * The heterocycle formatter currently names only the ring parent and carbon
 * substituents. An OH outside that parent is therefore not represented by
 * its name, even when the substituent atom list happens to contain it.
 */
export function heterocycleHasUnrepresentedHydroxylGroups(molecule: Molecule) {
  molecule = perceiveNamingRings(molecule).molecule;
  const ring = heterocycleRing(molecule);
  if (!ring) return false;
  const ringAtomIds = new Set(ring.atomIds);
  return detectFunctionalGroups(molecule).some((group) =>
    group.kind === "alcohol"
    && !ringAtomIds.has(group.heteroAtomId),
  );
}

/** Admit registered bare parents; substituted heterocycle grammar remains bounded. */
export function legacyEnglishProfileIsSupportedForMolecule(molecule: Molecule) {
  if (nameLegacyPiperidineComposition(molecule)) return true;
  if (nameLegacyMonocyclicNitrogenHeterocycle(molecule)) return true;
  if (nameLegacyFusedIndole(molecule)) return true;
  const perceived = perceiveNamingRings(molecule).molecule;
  const ring = heterocycleRing(perceived);
  return !ring || (ring.atomIds.length === molecule.atoms.length
    && molecule.atoms.every(a => !(a.charge ?? 0))
    && Boolean(registeredHeterocycleParentForRing(perceived, ring)));
}

function atomNeighbors(atomId: number, molecule: Molecule) {
  return molecule.bonds.flatMap((bond) => {
    if (bond[0] === atomId) return [{ atomId: bond[1], order: getBondOrder(bond) }];
    if (bond[1] === atomId) return [{ atomId: bond[0], order: getBondOrder(bond) }];
    return [];
  });
}

function exocyclicRingCarbonFunction(
  molecule: Molecule,
  analysis: Analysis,
): { kind: "aldehyde" | "carboxylicAcid"; attachmentLocant: number } | undefined {
  const kind = analysis.primaryFunctionalGroup;
  if (analysis.family !== "cycloalkane" || (kind !== "aldehyde" && kind !== "carboxylicAcid")) return;
  const group = analysis.functionalGroups.find((item) => item.kind === kind);
  if (!group || analysis.mainChain.includes(group.carbonId)) return;
  const ringAttachmentLocants = atomNeighbors(group.carbonId, molecule)
    .map(({ atomId }) => analysis.numberedAtoms.get(atomId))
    .filter((locant): locant is number => locant !== undefined);
  if (ringAttachmentLocants.length !== 1) return;
  return { kind, attachmentLocant: ringAttachmentLocants[0] };
}

export function detectFunctionalGroups(molecule: Molecule): FunctionalGroup[] {
  const groups: FunctionalGroup[] = [];
  const claimedHeteroAtoms = new Set<number>();
  const atomsById = new Map(molecule.atoms.map((atom) => [atom.id, atom]));
  const elementAt = (atomId: number) => {
    const atom = atomsById.get(atomId);
    return atom ? getElement(atom) : "C";
  };

  molecule.atoms.filter(isCarbonAtom).forEach((carbon) => {
    const neighbors = atomNeighbors(carbon.id, molecule);
    const doubleOxygen = neighbors.find(
      (neighbor) => elementAt(neighbor.atomId) === "O" && neighbor.order === 2,
    );
    if (!doubleOxygen) return;

    const singleOxygen = neighbors.find(
      (neighbor) => elementAt(neighbor.atomId) === "O" && neighbor.order === 1,
    );
    const singleNitrogen = neighbors.find(
      (neighbor) => elementAt(neighbor.atomId) === "N" && neighbor.order === 1,
    );

    if (singleOxygen) {
      for (const n of neighbors) {
        if (elementAt(n.atomId) === "O" || elementAt(n.atomId) === "N") claimedHeteroAtoms.add(n.atomId);
      }
      if (!acylOxygenRole(molecule, carbon.id, singleOxygen.atomId)) return;
      const oxygenCarbonNeighbors = atomNeighbors(singleOxygen.atomId, molecule)
        .filter((neighbor) => neighbor.atomId !== carbon.id && elementAt(neighbor.atomId) === "C");
      const alkylCarbonId = oxygenCarbonNeighbors[0]?.atomId;
      const kind: FunctionalGroupKind = alkylCarbonId ? "ester" : "carboxylicAcid";
      groups.push({
        id: `${kind}-${carbon.id}`,
        kind,
        label: functionalGroupLabels[kind],
        atomIds: [
          carbon.id,
          doubleOxygen.atomId,
          singleOxygen.atomId,
          ...(alkylCarbonId ? [alkylCarbonId] : []),
        ],
        carbonIds: [carbon.id],
        carbonId: carbon.id,
        heteroAtomId: doubleOxygen.atomId,
        alkylCarbonId,
      });
      claimedHeteroAtoms.add(doubleOxygen.atomId);
      claimedHeteroAtoms.add(singleOxygen.atomId);
      return;
    }

    if (singleNitrogen) {
      groups.push({
        id: `amide-${carbon.id}`,
        kind: "amide",
        label: functionalGroupLabels.amide,
        atomIds: [carbon.id, doubleOxygen.atomId, singleNitrogen.atomId],
        carbonIds: [carbon.id],
        carbonId: carbon.id,
        heteroAtomId: singleNitrogen.atomId,
      });
      claimedHeteroAtoms.add(doubleOxygen.atomId);
      claimedHeteroAtoms.add(singleNitrogen.atomId);
      return;
    }

    if (neighbors.some(n => n !== doubleOxygen && (elementAt(n.atomId) !== "C" || n.order !== 1))) return;
    const kind: FunctionalGroupKind = getImplicitHydrogens(carbon.id, molecule) > 0
      ? "aldehyde"
      : "ketone";
    groups.push({
      id: `${kind}-${carbon.id}`,
      kind,
      label: functionalGroupLabels[kind],
      atomIds: [carbon.id, doubleOxygen.atomId],
      carbonIds: [carbon.id],
      carbonId: carbon.id,
      heteroAtomId: doubleOxygen.atomId,
    });
    claimedHeteroAtoms.add(doubleOxygen.atomId);
  });

  molecule.atoms.forEach((atom) => {
    const element = getElement(atom);
    if (element !== "O" || atom.charge || claimedHeteroAtoms.has(atom.id)) return;
    const carbonNeighbors = atomNeighbors(atom.id, molecule)
      .filter((neighbor) => neighbor.order === 1 && elementAt(neighbor.atomId) === "C")
      .map((neighbor) => neighbor.atomId);
    if (carbonNeighbors.length === 1 && getValenceUsed(atom.id, molecule) === 1) {
      groups.push({
        id: `alcohol-${atom.id}`,
        kind: "alcohol",
        label: functionalGroupLabels.alcohol,
        atomIds: [carbonNeighbors[0], atom.id],
        carbonIds: [carbonNeighbors[0]],
        carbonId: carbonNeighbors[0],
        heteroAtomId: atom.id,
      });
      claimedHeteroAtoms.add(atom.id);
    } else if (carbonNeighbors.length === 2 && getValenceUsed(atom.id, molecule) === 2) {
      groups.push({
        id: `ether-${atom.id}`,
        kind: "ether",
        label: functionalGroupLabels.ether,
        atomIds: [atom.id, ...carbonNeighbors],
        carbonIds: carbonNeighbors,
        carbonId: carbonNeighbors[0],
        heteroAtomId: atom.id,
        alkylCarbonId: carbonNeighbors[1],
      });
      claimedHeteroAtoms.add(atom.id);
    }
  });

  molecule.atoms.forEach((atom) => {
    const element = getElement(atom);
    if (element !== "N" || claimedHeteroAtoms.has(atom.id)) return;
    const neighbors = atomNeighbors(atom.id, molecule);
    const nitrileCarbon = neighbors.find(
      (neighbor) => neighbor.order === 3 && elementAt(neighbor.atomId) === "C",
    );
    if (nitrileCarbon) {
      groups.push({
        id: `nitrile-${atom.id}`,
        kind: "nitrile",
        label: functionalGroupLabels.nitrile,
        atomIds: [nitrileCarbon.atomId, atom.id],
        carbonIds: [nitrileCarbon.atomId],
        carbonId: nitrileCarbon.atomId,
        heteroAtomId: atom.id,
      });
      claimedHeteroAtoms.add(atom.id);
      return;
    }

    const nitroCarbon = neighbors.find(
      (neighbor) => neighbor.order === 1 && elementAt(neighbor.atomId) === "C",
    );
    const nitroOxygens = neighbors.filter(
      (neighbor) => elementAt(neighbor.atomId) === "O" && (neighbor.order === 1 || neighbor.order === 2),
    );
    const hasNitroBondPattern = nitroOxygens.length === 2
      && nitroOxygens.some((neighbor) => neighbor.order === 2)
      && nitroOxygens.some((neighbor) => neighbor.order === 1);
    if (nitroCarbon && hasNitroBondPattern) {
      groups.push({
        id: `nitro-${atom.id}`,
        kind: "nitro",
        label: functionalGroupLabels.nitro,
        atomIds: [nitroCarbon.atomId, atom.id, ...nitroOxygens.map((neighbor) => neighbor.atomId)],
        carbonIds: [nitroCarbon.atomId],
        carbonId: nitroCarbon.atomId,
        heteroAtomId: atom.id,
      });
      claimedHeteroAtoms.add(atom.id);
      nitroOxygens.forEach((neighbor) => claimedHeteroAtoms.add(neighbor.atomId));
      return;
    }

    const carbonNeighbors = neighbors
      .filter((neighbor) => neighbor.order === 1 && elementAt(neighbor.atomId) === "C")
      .map((neighbor) => neighbor.atomId);
    if (atom.charge || !carbonNeighbors.length || carbonNeighbors.length > 3
      || carbonNeighbors.length !== neighbors.length) return;
    groups.push({
      id: `amine-${atom.id}`,
      kind: "amine",
      label: functionalGroupLabels.amine,
      atomIds: [atom.id, ...carbonNeighbors],
      carbonIds: carbonNeighbors,
      carbonId: carbonNeighbors[0],
      heteroAtomId: atom.id,
    });
    claimedHeteroAtoms.add(atom.id);
  });

  molecule.atoms.forEach((atom) => {
    const element = getElement(atom);
    if (!(element === "F" || element === "Cl" || element === "Br" || element === "I")) return;
    const carbonNeighbor = atomNeighbors(atom.id, molecule)
      .find((neighbor) => elementAt(neighbor.atomId) === "C");
    if (!carbonNeighbor) return;
    const label = element === "F" ? "Fluoro" : element === "Cl" ? "Cloro" : element === "Br" ? "Bromo" : "Yodo";
    groups.push({
      id: `halogen-${atom.id}`,
      kind: "halogen",
      label,
      atomIds: [carbonNeighbor.atomId, atom.id],
      carbonIds: [carbonNeighbor.atomId],
      carbonId: carbonNeighbor.atomId,
      heteroAtomId: atom.id,
    });
  });

  return groups;
}

const suffixFunctionalGroups = new Set<FunctionalGroupKind>([
  "carboxylicAcid",
  "ester",
  "amide",
  "nitrile",
  "aldehyde",
  "ketone",
  "alcohol",
  "amine",
]);

function selectPrimaryFunctionalGroup(groups: FunctionalGroup[]) {
  return [...groups]
    .filter((group) => suffixFunctionalGroups.has(group.kind))
    .sort((left, right) => FUNCTIONAL_GROUP_FORMS[right.kind].priority - FUNCTIONAL_GROUP_FORMS[left.kind].priority)[0]?.kind;
}

function carbonComponent(startId: number, skeleton: Molecule) {
  const adjacency = buildAdjacency(skeleton);
  const seen = new Set<number>();
  const stack = [startId];
  while (stack.length) {
    const current = stack.pop()!;
    if (seen.has(current)) continue;
    seen.add(current);
    (adjacency.get(current) ?? []).forEach((neighbor) => stack.push(neighbor));
  }
  return [...seen];
}

function simpleAlkylLength(startId: number, skeleton: Molecule) {
  const branch = attachedCarbonTopology(skeleton, startId);
  return branch?.linearAlkyl ? branch.ids.size : 0;
}

function alkoxyName(startId: number, skeleton: Molecule) {
  const length = simpleAlkylLength(startId, skeleton);
  return length && alkaneRoots[length] ? `${alkaneRoots[length]}oxi` : "alcoxi";
}

function etherAlkoxySubstituent(startId: number, oxygenId: number, skeleton: Molecule) {
  const component = new Set(carbonComponent(startId, skeleton));
  const bonds = skeleton.bonds.filter(([a, b]) => component.has(a) && component.has(b));
  // Reuse rooted tree analysis with actual bond orders for acyclic fragments.
  // The attachment to O is the substituent root, not an arbitrary chain end.
  if (bonds.length !== component.size - 1 || bonds.some((bond) => getBondOrder(bond) !== 1)) {
    return { name: alkoxyName(startId, skeleton), complex: false };
  }
  const alkyl = nameSubstituent(startId, oxygenId, buildAdjacency(skeleton));
  return {
    name: alkyl.name.endsWith("il") ? `${alkyl.name.slice(0, -2)}oxi` : "alcoxi",
    complex: alkyl.complex,
  };
}

function esterOrganylName(group: FunctionalGroup, molecule: Molecule) {
  const startId = group.alkylCarbonId;
  if (startId === undefined) return;
  const branch = attachedCarbonTopology(molecule, startId);
  const oxygen = group.atomIds.find(id => id !== group.heteroAtomId && getAtom(id,molecule)?.element === "O");
  if (!branch || oxygen === undefined || !branch.attachedOnlyTo(oxygen)) return;
  if (branch.phenyl) return "fenilo";
  if (branch.acyclic) {
    const skeleton = carbonSkeleton(molecule);
    // The O-linked carbon is the organyl root, even when it is an internal
    // carbon of an otherwise linear component. The carbon-only skeleton has
    // already separated it from the acid component, so no carbon parent is
    // blocked. Reuse rooted chain/branch naming, not a carbon-count lookup.
    const orders=new Map(skeleton.bonds.map(bond=>[bondKey(bond[0],bond[1]),getBondOrder(bond)]));
    const radical = nameSubstituent(startId, null, buildAdjacency(skeleton), orders, true);
    if (!radical.unsupported) return `${radical.name}o`;
  }
}

const traditionalGroupKinds: Record<FunctionalGroupKind, TraditionalGroupType> = {
  carboxylicAcid: "acid",
  ester: "ester",
  amide: "amide",
  nitrile: "nitrile",
  aldehyde: "aldehyde",
  ketone: "ketone",
  alcohol: "alcohol",
  amine: "amine",
  ether: "ether",
  halogen: "halide",
  nitro: "nitro",
};

function traditionalStereochemicalPrefix(name: string) {
  const direct = name.match(/^(\((?:\d+[EZ](?:,\d+[EZ])*)\)-)/i);
  if (direct) return direct[1];
  return name.match(/^ácido (\((?:\d+[EZ](?:,\d+[EZ])*)\)-)/i)?.[1];
}

/** The selected display requests stereo; the descriptors themselves come from CIP. */
function legacyEnglishStereochemicalPrefix(molecule: Molecule, analysis: Analysis, requested: boolean) {
  if (!requested) return;
  const descriptors = [
    ...getMainChainStereoDescriptors(molecule, analysis.mainChain, true),
    ...getMainChainTetrahedralDescriptors(molecule, analysis.mainChain),
  ].sort((a, b) => a.locant - b.locant || a.configuration.localeCompare(b.configuration));
  return descriptors.length ? `(${descriptors.map((item) => `${item.locant}${item.configuration}`).join(",")})-` : undefined;
}

/** Adapts the simulator's local graph analysis to the standalone engine DTO. */
export function buildTraditionalMoleculeStructure(
  molecule: Molecule,
  analysis: Analysis,
  displayedSourceName = analysis.name,
): MoleculeStructure {
  const skeleton = carbonSkeleton(molecule);
  const etherHeteroAtomIds = new Set(
    analysis.primaryFunctionalGroup
      ? []
      : analysis.functionalGroups
          .filter((group) => group.kind === "ether")
          .map((group) => group.heteroAtomId),
  );
  const substituents = analysis.substituents
    .filter((substituent) => !substituent.atomIds.some((atomId) => etherHeteroAtomIds.has(atomId)))
    .map((substituent) => ({
      pos: substituent.locant,
      name: substituent.name,
      complex: substituent.complex,
    }));

  const groups = analysis.functionalGroups.map((group) => {
    const pos = locantForGroup(group, analysis.mainChain)
      ?? anchorLocantForGroup(group, analysis.mainChain, skeleton)
      ?? 1;
    const attachedAlkylNames = group.kind === "ester"
      ? [esterOrganylName(group, molecule) ?? "alquilo"]
      : group.kind === "ether"
        ? group.carbonIds.map((carbonId) => {
            const length = simpleAlkylLength(carbonId, skeleton);
            return alkylNames[length] ?? "alquil";
          })
        : undefined;
    return {
      pos,
      type: traditionalGroupKinds[group.kind],
      name: group.kind === "halogen" ? group.label.toLocaleLowerCase("es") : undefined,
      alkylNames: attachedAlkylNames,
    };
  });

  const hasBranches = analysis.substituents.some((substituent) =>
    substituent.atomIds.length > 0
    && substituent.atomIds.every((atomId) => {
      const atom = getAtom(atomId, molecule);
      return Boolean(atom && isCarbonAtom(atom));
    }));
  const family = moleculeContainsHeterocycle(molecule) ? "heterocycle" : analysis.family;
  const parentCarbonCount = analysis.mainChain.length
    || molecule.atoms.filter(isCarbonAtom).length;
  const carbonCount = molecule.atoms.filter(isCarbonAtom).length;
  const primaryGroup = analysis.functionalGroups.find(
    (group) => group.kind === analysis.primaryFunctionalGroup,
  );

  return {
    carbonCount,
    parentCarbonCount,
    bondType: analysis.tripleBondLocants.length ? "triple" : analysis.doubleBondLocants.length ? "doble" : "simple",
    bondPositions: analysis.doubleBondLocants.length
      ? [...analysis.doubleBondLocants]
      : [...analysis.tripleBondLocants],
    doubleBondPositions: [...analysis.doubleBondLocants],
    tripleBondPositions: [...analysis.tripleBondLocants],
    groups,
    mainChain: analysis.chainName,
    substituents,
    family,
    sourceName: stripStereochemicalDescriptors(displayedSourceName),
    hasBranches,
    stereochemicalPrefix: traditionalStereochemicalPrefix(displayedSourceName),
    prefixes: nitrogenSubstituentPrefixes(primaryGroup, analysis.mainChain, molecule, skeleton),
  };
}

function carbonSubgraph(skeleton: Molecule, atomIds: readonly number[]): Molecule {
  const included = new Set(atomIds);
  return {
    atoms: skeleton.atoms.filter((atom) => included.has(atom.id)).map((atom) => ({ ...atom })),
    bonds: skeleton.bonds
      .filter(([a, b]) => included.has(a) && included.has(b))
      .map((bond) => [...bond] as Bond),
  };
}

function connectedCarbonComponents(skeleton: Molecule, atomIds: readonly number[]) {
  const included = new Set(atomIds);
  const adjacency = buildAdjacency(skeleton);
  const unseen = new Set(atomIds);
  const components: number[][] = [];
  while (unseen.size) {
    const start = unseen.values().next().value as number;
    const component: number[] = [];
    const stack = [start];
    while (stack.length) {
      const current = stack.pop()!;
      if (!unseen.delete(current)) continue;
      component.push(current);
      for (const neighbor of adjacency.get(current) ?? []) {
        if (included.has(neighbor) && unseen.has(neighbor)) stack.push(neighbor);
      }
    }
    components.push(component);
  }
  return components;
}

function longestPathLength(atomIds: readonly number[], skeleton: Molecule) {
  if (!atomIds.length) return 0;
  const adjacency = buildAdjacency(skeleton);
  let longest = 1;
  atomIds.forEach((start, index) => {
    atomIds.slice(index + 1).forEach((end) => {
      longest = Math.max(longest, pathBetween(start, end, adjacency).length);
    });
  });
  return longest;
}

/**
 * Legacy ring/chain tie-break used by the simulator: a principal-group chain
 * wins; without one, an acyclic chain wins only when
 * it is longer than the monocycle. Equal sizes retain the ring as parent.
 */
function selectChainAgainstMonocycle(
  skeleton: Molecule,
  groups: FunctionalGroup[],
  primaryKind: FunctionalGroupKind | undefined,
  molecule: Molecule,
) {
  const ring = skeleton.rings?.length === 1 ? skeleton.rings[0] : undefined;
  if (!ring) return undefined;
  const ringIds = new Set(ring.atomIds);
  const components = connectedCarbonComponents(
    skeleton,
    skeleton.atoms.map((atom) => atom.id).filter((atomId) => !ringIds.has(atomId)),
  );
  if (!components.length) return undefined;
  const ranked = components.map((atomIds) => {
    const subgraph = carbonSubgraph(skeleton, atomIds);
    const principalGroupCount = primaryKind
      ? groups.filter((group) => group.kind === primaryKind && group.carbonIds.some((id) => atomIds.includes(id))).length
      : 0;
    const multipleBondCount = subgraph.bonds.filter((bond) => getBondOrder(bond) > 1).length;
    const doubleBondCount = subgraph.bonds.filter((bond) => getBondOrder(bond) === 2).length;
    return {
      atomIds,
      subgraph,
      principalGroupCount,
      multipleBondCount,
      doubleBondCount,
      carbonCount: longestPathLength(atomIds, subgraph),
    };
  }).sort((left, right) => compareParentCandidates({
    principalGroupCount: left.principalGroupCount,
    multipleBondCount: left.multipleBondCount,
    carbonCount: left.carbonCount,
    doubleBondCount: left.doubleBondCount,
    principalGroupLocants: [], multipleBondLocants: [], doubleBondLocants: [],
    prefixCount: 0, prefixLocants: [], alphabeticalTieBreak: left.atomIds.join(","),
  }, {
    principalGroupCount: right.principalGroupCount,
    multipleBondCount: right.multipleBondCount,
    carbonCount: right.carbonCount,
    doubleBondCount: right.doubleBondCount,
    principalGroupLocants: [], multipleBondLocants: [], doubleBondLocants: [],
    prefixCount: 0, prefixLocants: [], alphabeticalTieBreak: right.atomIds.join(","),
  }));
  const chosen = ranked[0];
  const principalOnRing = Boolean(primaryKind && groups.some(
    (group) => group.kind === primaryKind && group.carbonIds.some((id) => ringIds.has(id)),
  ));
  // A one-carbon alcohol/amine parent attached to phenyl is already expressible
  // by the functional-chain grammar. The old length > 1 guard incorrectly
  // sent these structures to ring suffixes (bencenol / bencen-1-amina).
  // Keep ring carbonyl retained names and unrepresented ring substituents on
  // their existing paths; this does not add a substituted-aryl grammar.
  const oneCarbonArylFunctionalParent = ring.kind === "aromatic" && ring.atomIds.length === 6
    && chosen.carbonCount === 1 && components.length === 1
    && (primaryKind === "alcohol" || primaryKind === "amine")
    && groups.every((group) => group.carbonIds.some((id) => chosen.atomIds.includes(id)));
  const useChain = primaryKind
    ? !principalOnRing && chosen.principalGroupCount > 0 && (chosen.carbonCount > 1 || oneCarbonArylFunctionalParent)
    : chosen.carbonCount > ring.atomIds.length;
  if (!useChain) return undefined;

  const attachment = skeleton.bonds.find(([a, b]) =>
    (chosen.atomIds.includes(a) && ringIds.has(b)) || (chosen.atomIds.includes(b) && ringIds.has(a)),
  );
  const anchorId = attachment
    ? chosen.atomIds.includes(attachment[0]) ? attachment[0] : attachment[1]
    : undefined;
  const ringName = ringSubstituentName(ring);
  // AUD-NOM-008 admits only neutral monomethylphenyl/ethan-1-ol here.
  // Other side-chain lengths, functions and ring branches keep their safety gate.
  const aryl = primaryKind === "alcohol" && groups.length === 1
    && chosen.atomIds.length === 2 && chosen.subgraph.bonds.length === 1
    && getBondOrder(chosen.subgraph.bonds[0]) === 1
    && anchorId !== undefined && groups[0].carbonId !== anchorId
    && chosen.atomIds.includes(groups[0].carbonId)
    && molecule.atoms.length === 10 && molecule.atoms.every((atom) => !atom.charge)
    ? describeMonomethylPhenyl(molecule, ring, chosen.atomIds) : undefined;
  const externalSubstituents = anchorId === undefined ? [] : [{
    anchorId,
    substituent: {
      name: aryl ? monomethylPhenylNameEs(aryl) : ringName,
      sortName: stripForAlphabetizing(aryl ? monomethylPhenylNameEs(aryl) : ringName),
      complex: Boolean(aryl),
      atomIds: aryl ? [...aryl.atomIds] : [...ring.atomIds],
      ...(aryl ? { aryl } : {}),
    },
  }];
  return { skeleton: chosen.subgraph, externalSubstituents };
}

/** Name a six-carbon aryl radical from its attachment atom and complete side branches. */
function legacySubstitutedPhenylComponentName(molecule:Molecule,ring:NonNullable<Molecule["rings"]>[number],anchor:number):string|undefined {
  if(ring.kind!=="aromatic"||ring.atomIds.length!==6||!ring.atomIds.includes(anchor))return;
  const ringIds=new Set(ring.atomIds),skeleton=carbonSkeleton(molecule),adjacency=buildAdjacency(skeleton),fullAdjacency=buildAdjacency(molecule);
  const orders=new Map(molecule.bonds.map(bond=>[bondKey(bond[0],bond[1]),getBondOrder(bond)]));
  const paths=[1,-1].map(direction=>Array.from({length:6},(_,step)=>ring.atomIds[(ring.atomIds.indexOf(anchor)+direction*step+600)%6]));
  const candidates=paths.map(path=>{
    const pieces:{locant:number;name:string;complex:boolean}[]=[];
    for(const [index,ringAtom] of path.entries())for(const neighbor of atomNeighbors(ringAtom,molecule)){
      if(ringIds.has(neighbor.atomId)||ringAtom===anchor)continue;
      const element=getElement(getAtom(neighbor.atomId,molecule)!);
      if(["Cl","F","Br","I"].includes(element)){
        const name=element==="Cl"?"cloro":element==="F"?"fluoro":element==="Br"?"bromo":"yodo";
        pieces.push({locant:index+1,name,complex:false});continue;
      }
      if(element!=="C")return {valid:false as const,pieces:[]};
      const component=collectSubtree(neighbor.atomId,ringIds,fullAdjacency),set=new Set(component);
      const componentElements=component.map(id=>getElement(getAtom(id,molecule)!));
      if(componentElements.filter(element=>element==="C").length===1&&componentElements.filter(element=>element==="F").length===3
        &&component.length===4&&molecule.bonds.filter(([a,b])=>set.has(a)&&set.has(b)).length===3
        &&molecule.bonds.every(([a,b,order=1])=>!set.has(a)||!set.has(b)||order===1)){
        pieces.push({locant:index+1,name:"trifluorometil",complex:false});continue;
      }
      if(!component.length||component.some(id=>getElement(getAtom(id,molecule)!)!=="C")
        ||molecule.bonds.filter(([a,b])=>set.has(a)&&set.has(b)).length!==component.length-1
        ||molecule.bonds.some(([a,b,order=1])=>set.has(a)&&set.has(b)&&order!==1))return {valid:false as const,pieces:[]};
      const named=nameSubstituent(neighbor.atomId,ringAtom,adjacency,orders,true);
      if(named.unsupported)return {valid:false as const,pieces:[]};
      pieces.push({locant:index+1,name:named.name,complex:named.complex});
    }
    return {valid:true as const,pieces};
  });
  const valid=candidates.filter(candidate=>candidate.valid);if(!valid.length)return;
  const key=(pieces:typeof valid[number]["pieces"])=>pieces.map(piece=>piece.locant).sort((a,b)=>a-b).join(",");
  valid.sort((a,b)=>key(a.pieces).localeCompare(key(b.pieces),"en",{numeric:true}));
  const selected=valid[0]!.pieces;if(!selected.length)return "fenil";
  const grouped=new Map<string,{name:string;complex:boolean;locants:number[]}>();
  for(const piece of selected){const key=`${piece.complex}:${piece.name}`,group=grouped.get(key)??{name:piece.name,complex:piece.complex,locants:[]};group.locants.push(piece.locant);grouped.set(key,group);}
  const prefix=[...grouped.values()].sort((a,b)=>a.locants[0]!-b.locants[0]!).map(group=>{
    const locants=group.locants.sort((a,b)=>a-b),multipliers=["","","di","tri","tetra","penta","hexa"];
    return `${locants.join(",")}-${group.complex?`[${group.name}]`:locants.length===1?group.name:`${multipliers[locants.length]}${group.name}`}`;
  }).join("-");
  return `${prefix}fenil`;
}

/** C-402.1: for an unbranched carbon chain bearing three carboxyl groups,
 * choose the chain attached to all three groups and name their carbonyl
 * carbons outside the parent. The complete model is later graph-reconstructed. */
function legacyTricarboxylicAcidModel(molecule:Molecule,analysis:Analysis):LegacyEnglishNameModel|undefined {
  const acids=analysis.functionalGroups.filter(group=>group.kind==="carboxylicAcid");
  const alcohols=analysis.functionalGroups.filter(group=>group.kind==="alcohol");
  if(acids.length!==3||alcohols.length>1||analysis.functionalGroups.some(group=>
    group.kind!=="carboxylicAcid"&&group.kind!=="alcohol")
    ||molecule.rings?.length||molecule.atoms.some(atom=>(atom.charge??0)!==0
      ||(atom as typeof atom&{isotope?:number}).isotope!==undefined)
    ||molecule.bonds.some(bond=>bond[3]))return;
  const acidCarbonIds=new Set(acids.map(group=>group.carbonId));
  const parentIds=molecule.atoms.filter(atom=>isCarbonAtom(atom)&&!acidCarbonIds.has(atom.id)).map(atom=>atom.id);
  if(parentIds.length<2)return;
  const parentSet=new Set(parentIds),adjacency=buildAdjacency(carbonSkeleton(molecule));
  if(molecule.bonds.some(([a,b,order=1])=>parentSet.has(a)&&parentSet.has(b)&&order!==1))return;
  const edges=parentIds.flatMap(id=>(adjacency.get(id)??[]).filter(next=>parentSet.has(next)&&id<next).map(next=>[id,next] as const));
  if(edges.length!==parentIds.length-1||parentIds.some(id=>(adjacency.get(id)??[]).filter(next=>parentSet.has(next)).length>2))return;
  const ends=parentIds.filter(id=>(adjacency.get(id)??[]).filter(next=>parentSet.has(next)).length===1);
  if(ends.length!==2)return;
  const paths=ends.map(end=>{
    const path=[end];let previous=-1,current=end;
    while(true){const next=(adjacency.get(current)??[]).find(id=>parentSet.has(id)&&id!==previous);
      if(next===undefined)break;if(path.includes(next))return undefined;path.push(next);previous=current;current=next;}
    return path.length===parentIds.length?path:undefined;
  }).filter((path):path is number[]=>Boolean(path));
  if(paths.length!==2)return;
  const acidAnchors=acids.map(group=>{
    const carbonNeighbors=atomNeighbors(group.carbonId,molecule).filter(item=>getElement(getAtom(item.atomId,molecule)!)==="C");
    return carbonNeighbors.length===1&&parentSet.has(carbonNeighbors[0]!.atomId)?carbonNeighbors[0]!.atomId:undefined;
  });
  if(acidAnchors.some(id=>id===undefined)||new Set(acidAnchors).size!==3)return;
  const locantsFor=(path:number[])=>acidAnchors.map(id=>path.indexOf(id!)+1).sort((a,b)=>a-b);
  paths.sort((a,b)=>{
    const x=locantsFor(a),y=locantsFor(b);
    for(let i=0;i<x.length;i++)if(x[i]!==y[i])return x[i]-y[i];
    return a.join(",").localeCompare(b.join(","));
  });
  const path=paths[0]!,used=new Set<number>(path),functionalGroups:LegacyEnglishNameModel["functionalGroups"]=[];
  for(let i=0;i<acids.length;i++){
    const group=acids[i]!,locant=path.indexOf(acidAnchors[i]!)+1;
    if(locant<1||group.atomIds.some(id=>used.has(id)))return;
    group.atomIds.forEach(id=>used.add(id));
    functionalGroups.push({kind:"carboxylicAcid",locant,carbonIncludedInParent:false});
  }
  const substituents:LegacyEnglishNameModel["substituents"]=[];
  for(const group of alcohols){
    const locant=path.indexOf(group.carbonId)+1,oxygen=getAtom(group.heteroAtomId,molecule);
    if(locant<1||!oxygen||getElement(oxygen)!=="O"||used.has(group.heteroAtomId)
      ||atomNeighbors(group.heteroAtomId,molecule).length!==1
      ||!atomNeighbors(group.heteroAtomId,molecule).some(item=>item.atomId===group.carbonId&&item.order===1))return;
    used.add(group.heteroAtomId);
    functionalGroups.push({kind:"alcohol",locant,carbonIncludedInParent:true});
    substituents.push({locant,systematicName:"hidroxi",complex:false});
  }
  if(used.size!==molecule.atoms.length||molecule.atoms.some(atom=>!used.has(atom.id)))return;
  return {profile:IUPAC_1979_LEGACY_ENGLISH_PROFILE,requiresCompositionalTranslation:true,
    parent:{kind:"chain",carbonCount:path.length,atomIds:path},doubleBondLocants:[],tripleBondLocants:[],
    functionalGroups,substituents};
}

/** Select an aliphatic secondary-amine parent between two separate aromatic
 * rings using C-814.4 and the ordered acyclic-chain criteria in C-13.11:
 * principal-group attachments, unsaturation, then chain length and prefix
 * locants. Equal candidates fail closed when later seniority cannot be proven.
 * Each independent aryl/aryloxy ring is reconstructed as a substituent. */
function independentArylSecondaryAmineModel(molecule:Molecule):LegacyEnglishNameModel|undefined {
  const rings=molecule.rings??[];
  if(rings.length!==2||rings.some(ring=>ring.kind!=="aromatic"||ring.atomIds.length!==6)
    ||rings[0]!.atomIds.some(id=>rings[1]!.atomIds.includes(id))
    ||molecule.atoms.some(atom=>(atom.charge??0)!==0)
    ||getTetrahedralStereoCenters(molecule).length||molecule.bonds.some(bond=>bond[3]))return;
  const ringIds=new Set(rings.flatMap(ring=>ring.atomIds)),skeleton=carbonSkeleton(molecule),adjacency=buildAdjacency(skeleton);
  const nitrogens=molecule.atoms.filter(atom=>getElement(atom)==="N");if(nitrogens.length!==1)return;
  const nitrogen=nitrogens[0]!,nLinks=atomNeighbors(nitrogen.id,molecule);
  if(nLinks.length!==2||nLinks.some(link=>link.order!==1||getElement(getAtom(link.atomId,molecule)!)!=="C"))return;
  const components=(start:number)=>{
    const ids:number[]=[],pending=[start],seen=new Set<number>();
    while(pending.length){const id=pending.pop()!;if(seen.has(id)||ringIds.has(id))continue;seen.add(id);ids.push(id);
      pending.push(...(adjacency.get(id)??[]).filter(next=>!ringIds.has(next)));}
    return ids;
  };
  const rootedPaths=nLinks.map(link=>{
    const ids=components(link.atomId),set=new Set(ids),edges=molecule.bonds.filter(([a,b])=>set.has(a)&&set.has(b));
    if(!ids.length||edges.length!==ids.length-1||ids.some(id=>(adjacency.get(id)??[]).filter(next=>set.has(next)).length>2)
      ||(adjacency.get(link.atomId)??[]).filter(next=>set.has(next)).length>1)return;
    const path=[link.atomId];let previous=-1,current=link.atomId;
    while(true){const next=(adjacency.get(current)??[]).find(id=>set.has(id)&&id!==previous);if(next===undefined)break;
      if(path.includes(next))return;path.push(next);previous=current;current=next;}
    return path.length===ids.length?{link:link.atomId,ids,path}:undefined;
  });
  const candidates=rootedPaths.filter((value):value is NonNullable<typeof value>=>Boolean(value));
  if(candidates.length!==2)return;
  const amineRadicalCriteria=(candidate:NonNullable<typeof candidates[number]>):ParentCandidateCriteria=>{
    const pathSet=new Set(candidate.path),bondOrder=(a:number,b:number)=>molecule.bonds.find(([x,y])=>x===a&&y===b||x===b&&y===a)?.[2]??1;
    const multipleBonds=candidate.path.slice(0,-1).flatMap((id,index)=>bondOrder(id,candidate.path[index+1]!)>1?[index+1]:[]);
    const externalAttachments=[...new Set(candidate.path.flatMap(id=>atomNeighbors(id,molecule)
      .filter(link=>link.atomId!==nitrogen.id&&!pathSet.has(link.atomId)).map(link=>link.atomId)))];
    const prefixLocants=externalAttachments.map(id=>candidate.path.findIndex(parentId=>atomNeighbors(parentId,molecule).some(link=>link.atomId===id))+1)
      .filter(locant=>locant>0).sort((a,b)=>a-b);
    return {principalGroupCount:1,multipleBondCount:multipleBonds.length,carbonCount:candidate.path.length,
      doubleBondCount:multipleBonds.filter(locant=>bondOrder(candidate.path[locant-1]!,candidate.path[locant]!)===2).length,
      principalGroupLocants:[1],multipleBondLocants:multipleBonds,doubleBondLocants:[],prefixCount:prefixLocants.length,
      prefixLocants,alphabeticalTieBreak:""};
  };
  candidates.sort((a,b)=>compareParentCandidates(amineRadicalCriteria(a),amineRadicalCriteria(b)));
  if(compareParentCandidates(amineRadicalCriteria(candidates[0]!),amineRadicalCriteria(candidates[1]!))===0)return;
  const parent=candidates[0]!,nSub=candidates[1]!,nTerm=nameSubstituent(nSub.link,nitrogen.id,adjacency);
  const nFragment=legacyPrefixTerm(nTerm.name);
  if(nTerm.unsupported||!nFragment||nFragment.kind||nFragment.elements.some(element=>element!=="C")
    ||nFragment.elements.length!==nSub.ids.length||nSub.ids.some(id=>getElement(getAtom(id,molecule)!)!=="C"))return;
  const orderMap=new Map(molecule.bonds.map(([a,b,order=1])=>[bondKey(a,b),getBondOrder([a,b,order]) as BondOrder]));
  const substituents:LegacyEnglishNameModel["substituents"]=[];
  const accounted=new Set<number>([...parent.path,nitrogen.id,...nSub.ids]);
  const fullAdjacency=buildAdjacency(molecule);
  for(const ring of rings){
    const ringSet=new Set(ring.atomIds);
    const direct=molecule.bonds.filter(([a,b,order=1])=>order===1&&(parent.path.includes(a)&&ringSet.has(b)||parent.path.includes(b)&&ringSet.has(a)));
    let anchor:number|undefined,fragmentRoot:number|undefined,locant:number|undefined,termName:string|undefined,complex=false;
    if(direct.length===1){const [a,b]=direct[0]!;const chainAtom=parent.path.includes(a)?a:b;anchor=chainAtom===a?b:a;
      locant=parent.path.indexOf(chainAtom)+1;fragmentRoot=anchor;
      termName=legacySubstitutedPhenylComponentName(molecule,ring,anchor);}
    else{
      const ethers=molecule.atoms.filter(atom=>getElement(atom)==="O").flatMap(oxygen=>{
        const neighbors=atomNeighbors(oxygen.id,molecule),chain=neighbors.filter(item=>parent.path.includes(item.atomId)),aryl=neighbors.filter(item=>ringSet.has(item.atomId));
        return chain.length===1&&aryl.length===1&&neighbors.length===2&&chain[0]!.order===1&&aryl[0]!.order===1
          ?[{oxygen:oxygen.id,chain:chain[0]!.atomId,aryl:aryl[0]!.atomId}]:[];
      });
      if(ethers.length!==1)return;const ether=ethers[0]!;anchor=ether.aryl;fragmentRoot=ether.oxygen;locant=parent.path.indexOf(ether.chain)+1;
      const phenyl=legacySubstitutedPhenylComponentName(molecule,ring,anchor);if(!phenyl)return;
      if(phenyl==="fenil")termName="fenoxi";
      else{
        const trifluoro=phenyl.match(/^(\d+)-(?:trifluorometil|\[trifluorometil\])fenil$/);
        termName=trifluoro?`${trifluoro[1]}-(trifluorometil)fenoxi`:undefined;
      }
      complex=true;
    }
    if(anchor===undefined||fragmentRoot===undefined||locant===undefined||locant<1||!termName)return;
    const term=legacyPrefixTerm(termName);if(!term)return;
    const blocked=new Set([...parent.path,nitrogen.id,...nSub.ids]);
    const ids:number[]=[],pending=[fragmentRoot];
    while(pending.length){const id=pending.pop()!;if(blocked.has(id)||ids.includes(id))continue;ids.push(id);
      pending.push(...(fullAdjacency.get(id)??[]).filter(next=>!blocked.has(next)));}
    if(ids.some(id=>accounted.has(id)))return;
    const ordered=legacyFragmentAtomOrder(term,{atoms:molecule.atoms.filter(atom=>ids.includes(atom.id)),
      bonds:molecule.bonds.filter(([a,b])=>ids.includes(a)&&ids.includes(b))},fragmentRoot);
    if(!ordered||ordered.length!==term.elements.length)return;
    ordered.forEach(id=>accounted.add(id));
    substituents.push({locant,systematicName:term.es,complex,atomIds:ordered});
  }
  if(accounted.size!==molecule.atoms.length||molecule.atoms.some(atom=>!accounted.has(atom.id)))return;
  return {profile:IUPAC_1979_LEGACY_ENGLISH_PROFILE,requiresCompositionalTranslation:true,
    parent:{kind:"chain",carbonCount:parent.path.length,atomIds:parent.path},doubleBondLocants:[],tripleBondLocants:[],
    functionalGroups:[{kind:"amine",locant:1,carbonIncludedInParent:true}],substituents,
    nitrogenSubstituents:[{systematicName:nTerm.name,complex:false,atomIds:nSub.ids,nitrogenAtomId:nitrogen.id}]};
}

/** Adapts graph analysis to the profile-neutral semantic input of the English formatter. */
export function buildLegacyEnglishNameModel(
  molecule: Molecule,
  analysis: Analysis,
  displayedSourceName = analysis.name,
  options: { stereochemistry?: boolean } = {},
): LegacyEnglishNameModel {
  molecule = perceiveNamingRings(molecule).molecule;
  const piperidineComposition = nameLegacyPiperidineComposition(molecule);
  if (piperidineComposition) return {
    profile: IUPAC_1979_LEGACY_ENGLISH_PROFILE,
    parent: { kind: "polycyclic", carbonCount: piperidineComposition.parentAtomIds.filter(id => isCarbonAtom(getAtom(id, molecule)!)).length,
      atomIds: [...piperidineComposition.parentAtomIds], fallbackName: piperidineComposition.english,
      retained: { id: "piperidine-composition", locants: [...piperidineComposition.locants.values()] } },
    doubleBondLocants: [], tripleBondLocants: [], functionalGroups: [], substituents: [],
    requiresCompositionalTranslation: true,
  };
  const historicalHeterocycle = nameLegacyMonocyclicNitrogenHeterocycle(molecule);
  if (historicalHeterocycle) return {
    profile: IUPAC_1979_LEGACY_ENGLISH_PROFILE,
    parent: { kind: "heterocycle", carbonCount: molecule.atoms.filter(atom => historicalHeterocycle.atomLocants.has(atom.id) && isCarbonAtom(atom)).length,
      atomIds: [...historicalHeterocycle.atomLocants.keys()], fallbackName: historicalHeterocycle.english },
    doubleBondLocants: [], tripleBondLocants: [], functionalGroups: [], substituents: [],
    requiresCompositionalTranslation: true,
  };
  const tricarboxylicAcid=legacyTricarboxylicAcidModel(molecule,analysis);
  if(tricarboxylicAcid)return tricarboxylicAcid;
  const independentArylAmine=independentArylSecondaryAmineModel(molecule);
  if(independentArylAmine)return independentArylAmine;
  const diarylCarbonyl=analysis.functionalGroups.find(group=>group.kind==="ketone");
  if(diarylCarbonyl&&molecule.rings?.length===2&&molecule.rings.every(ring=>ring.kind==="aromatic"&&ring.atomIds.length===6)
    &&molecule.atoms.length===14&&getTetrahedralStereoCenters(molecule).length===0){
    const ringIds=new Set(molecule.rings.flatMap(ring=>ring.atomIds)),carbonylId=diarylCarbonyl.carbonId;
    const carbonylAtom=getAtom(carbonylId,molecule),oxygenId=diarylCarbonyl.heteroAtomId;
    const ringsAttached=molecule.rings.map(ring=>{
      const links=molecule.bonds.filter(([a,b])=>a===carbonylId&&ring.atomIds.includes(b)||b===carbonylId&&ring.atomIds.includes(a));
      return links.length===1&&links[0][2]===1?links[0][0]===carbonylId?links[0][1]:links[0][0]:undefined;
    });
    const accounted=new Set([...ringIds,carbonylId,oxygenId]);
    if(carbonylAtom&&isCarbonAtom(carbonylAtom)&&ringsAttached.every(id=>id!==undefined)
      &&accounted.size===molecule.atoms.length&&molecule.atoms.every(atom=>accounted.has(atom.id))
      &&atomNeighbors(carbonylId,molecule).filter(n=>n.atomId===oxygenId&&n.order===2).length===1){
      return {profile:IUPAC_1979_LEGACY_ENGLISH_PROFILE,
        parent:{kind:"chain",carbonCount:1,atomIds:[carbonylId]},doubleBondLocants:[],tripleBondLocants:[],
        functionalGroups:[{kind:"ketone",locant:1,carbonIncludedInParent:true}],
        substituents:ringsAttached.map(()=>({locant:1,systematicName:"fenil",complex:false}))};
    }
  }
  if (analysis.cyclicParent1979 || analysis.cyclicUnsupported) return {
    profile: IUPAC_1979_LEGACY_ENGLISH_PROFILE,
    parent: {kind: analysis.cyclicParent1979?.family === "heterocycle" ? "heterocycle" : "polycyclic",
      carbonCount: analysis.mainChain.filter(id => isCarbonAtom(getAtom(id, molecule)!)).length, atomIds: [...analysis.mainChain],
      fallbackName: analysis.cyclicParent1979?.nameEn},
    doubleBondLocants: [], tripleBondLocants: [], functionalGroups: [], substituents: [],
    unavailableReason: analysis.cyclicUnsupported,
  };
  if (analysis.saturatedFused1979?.status === "SUPPORTED") return {
    profile: IUPAC_1979_LEGACY_ENGLISH_PROFILE,
    parent: { kind: "polycyclic", carbonCount: molecule.atoms.length, atomIds: [...analysis.mainChain],
      fallbackName: analysis.saturatedFused1979.nameEn },
    doubleBondLocants: [], tripleBondLocants: [], functionalGroups: [], substituents: [],
  };
  if (analysis.retainedFused) {
    const retained = analysis.retainedFused;
    const englishLocants=retained.status==="SUPPORTED"?(retained.englishLocants??retained.locants):new Map<number,string>();
    return {
      profile: IUPAC_1979_LEGACY_ENGLISH_PROFILE,
      parent: { kind: "polycyclic", carbonCount: analysis.mainChain.length,
        atomIds: retained.status==="SUPPORTED"?[...englishLocants.keys()]:[...analysis.mainChain], fallbackName: retained.status === "SUPPORTED" ? retained.nameEn : undefined,
        retained:retained.status==="SUPPORTED"?{id:retained.parentId,locants:[...englishLocants.values()]}:undefined },
      doubleBondLocants: [], tripleBondLocants: [], functionalGroups: [], substituents: [],
      requiresCompositionalTranslation: retained.status === "SUPPORTED" && retained.parentId === "indole",
      unavailableReason: retained.status === "UNSUPPORTED" ? retained.reason : undefined,
    };
  }
  const skeleton = carbonSkeleton(molecule);
  const heterocycle = heterocycleRing(molecule);
  const rings = molecule.rings ?? [];
  const ringsAreSeparate = rings.length === 2
    && rings[0].atomIds.every((atomId) => !rings[1].atomIds.includes(atomId))
    && molecule.atoms.every((atom) => rings.some((ring) => ring.atomIds.includes(atom.id)))
    && molecule.bonds.filter(([left, right]) => (
      (rings[0].atomIds.includes(left) && rings[1].atomIds.includes(right))
      || (rings[1].atomIds.includes(left) && rings[0].atomIds.includes(right))
    )).length === 1;
  const linkedRingParent = ringsAreSeparate
    ? rings.find((ring) => ring.atomIds.every((atomId) => analysis.mainChain.includes(atomId)))
    : undefined;
  const parentAtomIds = heterocycle
    ? [...heterocycle.atomIds]
    : linkedRingParent
      ? [...linkedRingParent.atomIds]
      : [...analysis.mainChain];
  const parentKind: LegacyEnglishNameModel["parent"]["kind"] = heterocycle
    ? "heterocycle"
    : linkedRingParent
      ? linkedRingParent.kind === "aromatic" ? "aromatic" : "ring"
      : analysis.family === "acyclic"
        ? "chain"
        : analysis.family === "cycloalkane"
          ? "ring"
          : analysis.family;
  const unsupportedHeterocycleLocalName = Boolean(
    heterocycle && localNamerCannotSafelyName(molecule, analysis),
  );
  const parentFallbackName = heterocycle
    ? unsupportedHeterocycleLocalName
      ? "Local IUPAC name unavailable for this structure"
      : translateSpanishIupacToOpsin(stripStereochemicalDescriptors(analysis.chainName))
    : parentKind === "polycyclic"
      ? translateSpanishIupacToOpsin(stripStereochemicalDescriptors(analysis.chainName))
      : undefined;
  const stereochemistryRequested = options.stereochemistry
    ?? /^(?:ácido )?\((?:\d+[EZRS])(?:,\d+[EZRS])*\)-/.test(displayedSourceName);
  const unrepresentedTetrahedralCenter = stereochemistryRequested
    && getTetrahedralStereoCenters(molecule).some((center) => !analysis.mainChain.includes(center.atomId));
  const chainArylNames=new Map<number,string>();
  const chainAminoNames=new Map<number,string>();
  if(parentKind==="chain")for(const substituent of analysis.substituents){
    const ring=rings.find(candidate=>candidate.kind==="aromatic"&&candidate.atomIds.length===6
      &&candidate.atomIds.every(id=>substituent.atomIds.includes(id)));
    const anchor=parentAtomIds[substituent.locant-1],name=ring&&anchor!==undefined?legacySubstitutedPhenylComponentName(molecule,ring,ring.atomIds.find(id=>
      molecule.bonds.some(([a,b])=>a===anchor&&b===id||b===anchor&&a===id))??-1):undefined;
    if(name&&legacyPrefixTerm(name))chainArylNames.set(substituent.locant,name);
  }
  if(parentKind==="chain")for(const substituent of analysis.substituents.filter(item=>item.name==="amino")){
    const parentId=parentAtomIds[substituent.locant-1],group=analysis.functionalGroups.find(item=>item.kind==="amine"&&item.heteroAtomId===substituent.atomIds.find(id=>getElement(getAtom(id,molecule)!)==="N"));
    const nitrogen=group?.heteroAtomId;
    if(parentId===undefined||nitrogen===undefined||!atomNeighbors(nitrogen,molecule).some(item=>item.atomId===parentId))continue;
    const carbonRoots=atomNeighbors(nitrogen,molecule).filter(item=>item.atomId!==parentId&&getElement(getAtom(item.atomId,molecule)!)==="C");
    if(carbonRoots.length<1||carbonRoots.length>3)continue;
    const radicals=carbonRoots.map(root=>nameSubstituent(root.atomId,nitrogen,buildAdjacency(carbonSkeleton(molecule))));
    if(radicals.some(radical=>radical.unsupported)||new Set(radicals.map(radical=>radical.name)).size!==1)continue;
    const multiplier=radicals.length===1?"":radicals.length===2?"di":"tri";
    const component=`${multiplier}${radicals[0]!.name}amino`;
    if(legacyPrefixTerm(component)?.kind==="amine")chainAminoNames.set(substituent.locant,component);
  }
  const attachedArylRings=parentKind==="chain"?rings.filter(ring=>ring.kind==="aromatic"&&ring.atomIds.length===6
    &&ring.atomIds.some(id=>molecule.bonds.some(([a,b])=>a===id&&parentAtomIds.includes(b)||b===id&&parentAtomIds.includes(a)))):[];
  const hasUnrepresentedChainAryl=attachedArylRings.some(ring=>!analysis.substituents.some(sub=>
    ring.atomIds.every(id=>sub.atomIds.includes(id))&&Boolean(chainArylNames.get(sub.locant))));
  let unrepresentedAromaticRadical=false;
  const model: LegacyEnglishNameModel = {
    profile: IUPAC_1979_LEGACY_ENGLISH_PROFILE,
    requiresCompositionalTranslation:[...chainArylNames.values()].some(name=>name!=="fenil")||chainAminoNames.size>0,
    unavailableReason: nitrogenSubstituentsForParent(molecule, analysis).some((item) => !item.supported)
      || (hasUnrepresentedArylSubstitution(molecule, analysis)&&!attachedArylRings.length)
      // The 2013 methylphenyl spelling does not adjudicate a historical output.
      || hasUnrepresentedChainAryl
      || hasUnadjudicatedAlkylDecoratedArylSideChain(molecule,parentAtomIds,analysis.primaryFunctionalGroup)
      || unrepresentedTetrahedralCenter
      ? "The local naming grammar cannot represent the requested structure safely."
      : undefined,
    parent: {
      kind: parentKind,
      carbonCount: parentAtomIds.filter((atomId) => {
        const atom = getAtom(atomId, molecule);
        return atom ? isCarbonAtom(atom) : false;
      }).length,
      atomIds: parentAtomIds,
      fallbackName: parentFallbackName,
    },
    doubleBondLocants: [...analysis.doubleBondLocants],
    tripleBondLocants: [...analysis.tripleBondLocants],
    functionalGroups: (unsupportedHeterocycleLocalName ? [] : analysis.functionalGroups).map((group) => ({
      kind: group.kind,
      locant: locantForGroup(group, analysis.mainChain)
        ?? anchorLocantForGroup(group, analysis.mainChain, skeleton)
        ?? 1,
      carbonIncludedInParent: group.kind === "amine"
        ? group.carbonIds.some(id => analysis.mainChain.includes(id))
        : analysis.mainChain.includes(group.carbonId),
      attachedAlkylName: group.kind === "ester"
        ? esterOrganylName(group, molecule)?.replace(/o$/, "")
        : undefined,
    })),
    substituents: (unsupportedHeterocycleLocalName ? [] : analysis.substituents).map((substituent) => {
      if(parentKind!=="aromatic")return {locant:substituent.locant,systematicName:chainArylNames.get(substituent.locant)
        ??chainAminoNames.get(substituent.locant)??substituent.name,
        complex:chainArylNames.has(substituent.locant)&&chainArylNames.get(substituent.locant)!=="fenil"
          ||chainAminoNames.has(substituent.locant)||substituent.complex};
      // The legacy aromatic path used to drop internal unsaturation of a
      // three-carbon radical and emit propylbenzene for a propenyl graph.
      // Reuse the existing radical namer with the actual bond orders.
      const ids=new Set(substituent.atomIds), parent=parentAtomIds[substituent.locant-1];
      const link=molecule.bonds.find(([a,b])=>a===parent&&ids.has(b)||b===parent&&ids.has(a));
      const allCarbon=substituent.atomIds.every(id=>getElement(getAtom(id,molecule)!)==="C");
      const unsaturated=molecule.bonds.some(([a,b,o=1])=>ids.has(a)&&ids.has(b)&&o>1);
      const tree=molecule.bonds.filter(([a,b])=>ids.has(a)&&ids.has(b)).length===ids.size-1;
      const radical=allCarbon&&unsaturated&&tree&&link
        ? nameSubstituent(link[0]===parent?link[1]:link[0],parent,buildAdjacency(skeleton),
          new Map(molecule.bonds.map(b=>[bondKey(b[0],b[1]),getBondOrder(b)])),true):undefined;
      const verifiedRadical=radical?legacyPrefixTerm(radical.name):undefined;
      if(radical&&!verifiedRadical)unrepresentedAromaticRadical=true;
      return {locant:substituent.locant,systematicName:verifiedRadical?.es??substituent.name,complex:radical?.complex??substituent.complex};
    }),
    nitrogenSubstituents: unsupportedHeterocycleLocalName ? [] : nitrogenSubstituentsForParent(molecule, analysis),
    stereochemicalPrefix: unsupportedHeterocycleLocalName
      ? undefined
      : legacyEnglishStereochemicalPrefix(molecule, analysis, stereochemistryRequested),
  };
  if(unrepresentedAromaticRadical)model.unavailableReason??="Unsaturated aromatic side-chain grammar is not completely represented.";
  if(chainArylNames.size){
    const arylAtoms=new Set(rings.filter(ring=>ring.kind==="aromatic"&&ring.atomIds.length===6).flatMap(ring=>ring.atomIds));
    const aromaticHalogenGroups=new Set(analysis.functionalGroups.filter(group=>group.kind==="halogen"&&arylAtoms.has(group.carbonId)));
    model.functionalGroups=model.functionalGroups.filter((_,index)=>!aromaticHalogenGroups.has(analysis.functionalGroups[index]!));
  }
  // Amide N-aryl groups are a separate fragment. Its substituents and atom
  // coverage are recovered from the ring graph, not inferred from the analyzer's
  // parent-chain substituent list.
  if(model.parent.kind==="chain"&&model.functionalGroups.some(g=>g.kind==="amide")
    &&molecule.rings?.length===1&&molecule.rings[0].kind==="aromatic"&&molecule.rings[0].atomIds.length===6){
    const amide=analysis.functionalGroups.find(group=>group.kind==="amide"),ring=molecule.rings[0],ringIds=new Set(ring.atomIds);
    const alcohols=analysis.functionalGroups.filter(group=>group.kind==="alcohol"&&ringIds.has(group.carbonId));
    const nId=amide?.heteroAtomId,ringLinks=nId===undefined?[]:atomNeighbors(nId,molecule).filter(n=>ringIds.has(n.atomId)&&n.order===1);
    if(amide&&nId!==undefined&&alcohols.length<=1&&ringLinks.length===1&&model.parent.atomIds.includes(amide.carbonId)
      &&!analysis.substituents.some(item=>item.aryl)&&getTetrahedralStereoCenters(molecule).length===0){
      const anchor=ringLinks[0].atomId,systematicName=alcohols.length===1
        ?`${([1,-1].map(direction=>Array.from({length:6},(_,step)=>ring.atomIds[(ring.atomIds.indexOf(anchor)+direction*step+600)%6]))
          .filter(path=>path[0]===anchor).sort((a,b)=>a.indexOf(alcohols[0]!.carbonId)-b.indexOf(alcohols[0]!.carbonId))[0]??[]).indexOf(alcohols[0]!.carbonId)+1}-hidroxifenil`
        :legacySubstitutedPhenylComponentName(molecule,ring,anchor);
      const term=systematicName?legacyPrefixTerm(systematicName):undefined,fragmentIds=new Set<number>(),pending=[anchor];
      while(pending.length){const id=pending.pop()!;if(id===nId||fragmentIds.has(id))continue;fragmentIds.add(id);
        pending.push(...atomNeighbors(id,molecule).map(item=>item.atomId).filter(next=>next!==nId&&!fragmentIds.has(next)));}
      const expectedElements=term?.elements.slice().sort().join(","),actualElements=[...fragmentIds].map(id=>getElement(getAtom(id,molecule)!)).sort().join(",");
      const atomOrder=term?legacyFragmentAtomOrder(term,{atoms:molecule.atoms.filter(atom=>fragmentIds.has(atom.id)),
        bonds:molecule.bonds.filter(([a,b])=>fragmentIds.has(a)&&fragmentIds.has(b))},anchor):undefined;
      if(term&&systematicName&&fragmentIds.size===term.elements.length&&actualElements===expectedElements&&atomOrder){
        model.nitrogenSubstituents=[{systematicName:term.es,complex:true,atomIds:atomOrder,nitrogenAtomId:nId}];
        const arylFunctions=new Set(analysis.functionalGroups.filter(group=>ringIds.has(group.carbonId)
          &&(group.kind==="alcohol"||group.kind==="halogen")));
        model.functionalGroups=model.functionalGroups.filter((_,index)=>!arylFunctions.has(analysis.functionalGroups[index]!));
        model.requiresCompositionalTranslation=true;
        model.unavailableReason=undefined;
      }
    }
  }
  // Preserve a functionalized alkyl branch on an aromatic 1979 parent as one
  // compositional substituent (for example 2-aminoethyl). The current-profile
  // analyzer claims branch atoms consumed by a functional-group record and
  // therefore loses that side chain when the parent is the phenol ring.
  if(model.parent.kind==="aromatic"&&model.parent.atomIds.length===6&&molecule.rings?.length===1){
    const ringIds=new Set(model.parent.atomIds),skeleton=carbonSkeleton(molecule),adjacency=buildAdjacency(skeleton);
    const atomById=new Map(molecule.atoms.map(atom=>[atom.id,atom]));
    for(const ringAtom of model.parent.atomIds){
      for(const root of adjacency.get(ringAtom)??[]){
        if(ringIds.has(root))continue;
        const branch=collectSubtree(root,ringIds,adjacency),branchSet=new Set(branch);
        const branchEdges=skeleton.bonds.filter(([a,b])=>branchSet.has(a)&&branchSet.has(b));
        if(!branch.length||branchEdges.length!==branch.length-1)continue;
        if((adjacency.get(root)??[]).filter(id=>branchSet.has(id)).length!==1
          ||branch.some(id=>(adjacency.get(id)??[]).filter(other=>branchSet.has(other)).length>2))continue;
        const path=[root];let previous=-1,current=root;
        while(true){
          const next=(adjacency.get(current)??[]).find(id=>branchSet.has(id)&&id!==previous);
          if(next===undefined)break;
          if(path.includes(next)){path.length=0;break;}
          path.push(next);previous=current;current=next;
        }
        if(path.length!==branch.length)continue;
        const linkedGroups=analysis.functionalGroups.filter(group=>group.kind==="alcohol"
          ?branchSet.has(group.carbonId)
          :group.kind==="amine"&&path.some(id=>atomNeighbors(id,molecule).some(neighbor=>neighbor.atomId===group.heteroAtomId)));
        if(linkedGroups.length<1||linkedGroups.length>3||linkedGroups.some(group=>!(["amine","alcohol"] as string[]).includes(group.kind)))continue;
        if(molecule.bonds.some(([a,b,order=1])=>branchSet.has(a)&&branchSet.has(b)&&order!==1))continue;
        const components:{locant:number;prefix:string}[]=[];let componentValid=true;
        for(const group of linkedGroups){
          const sideCarbon=group.kind==="amine"
            ?path.find(id=>atomNeighbors(id,molecule).some(neighbor=>neighbor.atomId===group.heteroAtomId))
            :group.carbonId;
          const sideLocant=path.indexOf(sideCarbon!)+1;
          if(sideLocant<1||!atomById.has(group.heteroAtomId)
            ||atomNeighbors(group.carbonId,molecule).filter(n=>n.atomId===group.heteroAtomId&&n.order===1).length!==1){componentValid=false;break;}
          if(group.kind==="alcohol"){components.push({locant:sideLocant,prefix:"hidroxi"});continue;}
          const nitrogen=group.heteroAtomId,nitrogenNeighbors=atomNeighbors(nitrogen,molecule).filter(n=>n.atomId!==sideCarbon);
          if(nitrogenNeighbors.some(n=>getElement(getAtom(n.atomId,molecule)!)!=="C")||nitrogenNeighbors.length>1){componentValid=false;break;}
          if(!nitrogenNeighbors.length)components.push({locant:sideLocant,prefix:"amino"});
          else{
            const neighbor=nitrogenNeighbors[0]!,radical=nameSubstituent(neighbor.atomId,nitrogen,adjacency);
            if(radical.unsupported||!legacyPrefixTerm(radical.name+"amino")){componentValid=false;break;}
            components.push({locant:sideLocant,prefix:`(${radical.name}amino)`});
          }
        }
        if(!componentValid)continue;
        const rootName=IUPAC_ROOTS[path.length];if(!rootName)continue;
        const allCenters=getTetrahedralStereoCenters(molecule),branchCenters=allCenters.filter(center=>branchSet.has(center.atomId));
        if(allCenters.some(center=>!ringIds.has(center.atomId)&&!branchSet.has(center.atomId)))continue;
        const stereo=branchCenters.map(center=>({locant:path.indexOf(center.atomId)+1,configuration:center.configuration}));
        if(stereo.some(center=>center.locant<1))continue;
        const stereoPrefix=stereo.length?`(${stereo.sort((a,b)=>a.locant-b.locant).map(center=>`${center.locant}${center.configuration}`).join(",")})-`:"";
        const componentName=`${stereoPrefix}${components.sort((a,b)=>a.prefix.localeCompare(b.prefix,"es")||a.locant-b.locant)
          .map(item=>`${item.locant}-${item.prefix}`).join("-")}${rootName}il`;
        const term=legacyPrefixTerm(componentName);if(!term)continue;
        const fragmentIds=new Set<number>(),pending=[root];
        while(pending.length){const id=pending.pop()!;if(ringIds.has(id)||fragmentIds.has(id))continue;fragmentIds.add(id);
          pending.push(...atomNeighbors(id,molecule).map(item=>item.atomId).filter(next=>!ringIds.has(next)&&!fragmentIds.has(next)));}
        const expectedElements=term.elements.slice().sort().join(","),actualElements=[...fragmentIds].map(id=>getElement(getAtom(id,molecule)!)).sort().join(",");
        if(fragmentIds.size!==term.elements.length||actualElements!==expectedElements)continue;
        const ringLocant=model.parent.atomIds.indexOf(ringAtom)+1;
        const modelGroupIndices=new Set(linkedGroups.map(group=>analysis.functionalGroups.indexOf(group)));
        if(ringLocant<1||modelGroupIndices.has(-1))continue;
        model.functionalGroups=model.functionalGroups.filter((_,index)=>!modelGroupIndices.has(index));
        model.substituents.push({locant:ringLocant,systematicName:term.es,complex:true,atomIds:[...path,...[...fragmentIds].filter(id=>!branchSet.has(id))]});
        model.requiresCompositionalTranslation=true;model.unavailableReason=undefined;
      }
    }
  }
  // An aromatic carboxylic acid bearing an O-acetyl substituent is represented
  // as a benzoic-acid parent plus an acetoxy component. All positions and atoms
  // are derived from the active graph before the existing aromatic proof runs.
  if(model.parent.kind==="aromatic"&&model.parent.atomIds.length===6&&molecule.rings?.length===1){
    const ring=molecule.rings[0],ringIds=new Set(ring.atomIds),acid=analysis.functionalGroups.find(group=>group.kind==="carboxylicAcid");
    const acidLinks=acid?atomNeighbors(acid.carbonId,molecule).filter(item=>ringIds.has(item.atomId)&&item.order===1):[];
    const acetoxyCandidates=ring.atomIds.flatMap(ringAtom=>atomNeighbors(ringAtom,molecule).flatMap(oxygen=>{
      if(getElement(getAtom(oxygen.atomId,molecule)!)!=="O"||oxygen.order!==1)return [];
      const carbonylLinks=atomNeighbors(oxygen.atomId,molecule).filter(item=>item.atomId!==ringAtom&&isCarbonAtom(getAtom(item.atomId,molecule)!)&&item.order===1);
      return carbonylLinks.flatMap(carbonyl=>{
        const neighbors=atomNeighbors(carbonyl.atomId,molecule),doubleO=neighbors.filter(item=>getElement(getAtom(item.atomId,molecule)!)==="O"&&item.order===2);
        const methyl=neighbors.filter(item=>item.atomId!==oxygen.atomId&&item.order===1&&isCarbonAtom(getAtom(item.atomId,molecule)!)
          &&atomNeighbors(item.atomId,molecule).filter(next=>next.atomId!==carbonyl.atomId).length===0);
        return doubleO.length===1&&methyl.length===1?[[ringAtom,oxygen.atomId,carbonyl.atomId,doubleO[0].atomId,methyl[0].atomId]]:[];
      });
    }));
    const acetoxy=acetoxyCandidates[0],term=legacyPrefixTerm("acetoxi");
    if(acid&&acidLinks.length===1&&acetoxyCandidates.length===1&&term&&analysis.functionalGroups.every(group=>group.kind==="carboxylicAcid"||group.kind==="ester")
      &&!getTetrahedralStereoCenters(molecule).length){
      const acidLocant=model.parent.atomIds.indexOf(acidLinks[0].atomId)+1,subLocant=model.parent.atomIds.indexOf(acetoxy[0])+1;
      const accounted=new Set([...ring.atomIds,...acid.atomIds,...acetoxy.slice(1)]);
      if(acidLocant===1&&subLocant>1&&accounted.size===molecule.atoms.length&&molecule.atoms.every(atom=>accounted.has(atom.id))){
        model.functionalGroups=[{kind:"carboxylicAcid",locant:acidLocant,carbonIncludedInParent:false}];
        model.substituents=[{locant:subLocant,systematicName:term.es,complex:false}];
        model.requiresCompositionalTranslation=true;
        model.unavailableReason=undefined;
      }
    }
  }
  // Compose a halo-phenoxy sidechain from its graph instead of treating the
  // aryl ether as a methoxy group and dropping the ring substituents. This
  // applies to the general acyclic carboxylic-acid / phenoxy pattern.
  if(model.parent.kind==="chain"&&analysis.functionalGroups.some(group=>group.kind==="carboxylicAcid")
    &&molecule.rings?.filter(ring=>ring.kind==="aromatic"&&ring.atomIds.length===6).length===1){
    const ring=molecule.rings.find(item=>item.kind==="aromatic"&&item.atomIds.length===6)!,ringIds=new Set(ring.atomIds);
    const ether=analysis.functionalGroups.find(group=>group.kind==="ether"),hetero=ether?.heteroAtomId;
    const links=hetero===undefined?[]:atomNeighbors(hetero,molecule).filter(item=>item.order===1);
    const ringLink=links.filter(item=>ringIds.has(item.atomId)),parentLink=links.filter(item=>model.parent.atomIds.includes(item.atomId));
    const halogens=analysis.functionalGroups.filter(group=>group.kind==="halogen"&&ringIds.has(group.carbonId));
    const onlyExpectedGroups=analysis.functionalGroups.every(group=>["carboxylicAcid","ether","halogen"].includes(group.kind));
    if(ether&&hetero!==undefined&&links.length===2&&ringLink.length===1&&parentLink.length===1&&onlyExpectedGroups
      &&halogens.length>0&&halogens.length<=3){
      const anchor=ringLink[0].atomId,order=ring.atomIds;
      const haloNames:Record<string,string>={F:"fluoro",Cl:"cloro",Br:"bromo",I:"yodo"};
      const haloName=(id:number)=>haloNames[getAtom(id,molecule)?.element??""];
      const orientations=[1,-1].map(direction=>Array.from({length:6},(_,step)=>order[(order.indexOf(anchor)+direction*step+600)%6]));
      const locantsFor=(path:number[])=>halogens.map(group=>path.indexOf(group.carbonId)+1).sort((a,b)=>a-b);
      const paths=orientations.filter(path=>path[0]===anchor&&path.every((id,index)=>molecule.bonds.some(([a,b])=>a===id&&b===path[(index+1)%6]||b===id&&a===path[(index+1)%6])));
      paths.sort((a,b)=>{const x=locantsFor(a),y=locantsFor(b);for(let i=0;i<x.length;i++)if(x[i]!==y[i])return x[i]-y[i];
        for(const g of [...halogens].sort((u,v)=>(haloName(u.heteroAtomId)??"").localeCompare(haloName(v.heteroAtomId)??"","es"))){
          const difference=a.indexOf(g.carbonId)-b.indexOf(g.carbonId);if(difference)return difference;
        }return 0;});
      const selected=paths[0],byName=new Map<string,number[]>();
      if(selected)for(const g of halogens){const name=haloName(g.heteroAtomId);if(!name)continue;
        byName.set(name,[...(byName.get(name)??[]),selected.indexOf(g.carbonId)+1]);}
      const prefix=[...byName].sort(([a],[b])=>a.localeCompare(b,"es")).map(([name,positions])=>
        `${positions.sort((a,b)=>a-b).join(",")}-${positions.length===1?"":positions.length===2?"di":"tri"}${name}`).join("-");
      const termName=prefix&&[...byName.values()].flat().length===halogens.length?`${prefix}fenoxi`:undefined;
      const term=termName?legacyPrefixTerm(termName):undefined,anchorLocant=model.parent.atomIds.indexOf(parentLink[0].atomId)+1;
      const accounted=new Set([...model.parent.atomIds,...analysis.functionalGroups.find(group=>group.kind==="carboxylicAcid")!.atomIds,
        ...ring.atomIds,hetero,...halogens.map(group=>group.heteroAtomId)]);
      if(term&&anchorLocant>0&&accounted.size===molecule.atoms.length&&molecule.atoms.every(atom=>accounted.has(atom.id))){
        model.substituents=[{locant:anchorLocant,systematicName:term.es,complex:true}];
        model.functionalGroups=model.functionalGroups.filter(group=>group.kind==="carboxylicAcid");
        model.requiresCompositionalTranslation=true;
        model.unavailableReason=undefined;
      }
    }
  }
  // C-832.5: when a senior group (for example an ester) is the principal
  // group, terminal -CN is a cyano prefix. Its carbon must leave the parent
  // chain; otherwise the model counts that atom both in the chain and in cyano.
  if(model.parent.kind==="chain"&&model.parent.atomIds.length>=2){
    const nitrile=analysis.functionalGroups.find(group=>group.kind==="nitrile");
    const parentIds=model.parent.atomIds,terminal=parentIds.at(-1),previous=parentIds.at(-2);
    const principal=model.functionalGroups.map(group=>group.kind)
      .sort((a,b)=>(FUNCTIONAL_GROUP_FORMS[b]?.priority??0)-(FUNCTIONAL_GROUP_FORMS[a]?.priority??0))[0];
    const terminalNeighbors=molecule.bonds.flatMap(([a,b,order=1])=>a===terminal?[[b,order] as const]:b===terminal?[[a,order] as const]:[]);
    const terminalNitrile=Boolean(nitrile&&terminal===nitrile.carbonId&&previous!==undefined
      &&FUNCTIONAL_GROUP_FORMS[principal!]?.priority>FUNCTIONAL_GROUP_FORMS.nitrile.priority
      &&terminalNeighbors.length===2&&terminalNeighbors.some(([id,order])=>id===nitrile.heteroAtomId&&order===3)
      &&terminalNeighbors.some(([id,order])=>id===previous&&order===1));
    if(terminalNitrile){
      const oldLocant=parentIds.length;
      const duplicate=model.substituents.filter(item=>item.systematicName==="ciano"&&item.locant===oldLocant);
      if(duplicate.length===1){
        model.parent={...model.parent,carbonCount:model.parent.carbonCount-1,atomIds:parentIds.slice(0,-1)};
        model.functionalGroups=model.functionalGroups.map(group=>group.kind==="nitrile"
          ?{...group,locant:oldLocant-1,carbonIncludedInParent:false}:group);
        model.substituents=[...model.substituents.filter(item=>item!==duplicate[0]),
          {...duplicate[0],locant:oldLocant-1}];
      }else model.unavailableReason??="Terminal nitrile prefix cannot be mapped uniquely to its parent carbon.";
    }
  }
  return numberLegacyBenzene(model, englishStructuralSubstituentName);
}

function locantForGroup(group: FunctionalGroup, path: number[]) {
  const carbonId = group.carbonIds.find((candidate) => path.includes(candidate));
  return carbonId !== undefined ? path.indexOf(carbonId) + 1 : undefined;
}

function anchorLocantForGroup(group: FunctionalGroup, path: number[], skeleton: Molecule) {
  const direct = locantForGroup(group, path);
  if (direct) return direct;
  const adjacency = buildAdjacency(skeleton);
  for (const carbonId of group.carbonIds) {
    const anchor = path.find((parentAtomId) => (adjacency.get(parentAtomId) ?? []).includes(carbonId));
    if (anchor !== undefined) return path.indexOf(anchor) + 1;
  }
  return undefined;
}

function functionalPrefixSubstituents(
  groups: FunctionalGroup[],
  path: number[],
  primaryKind: FunctionalGroupKind | undefined,
  molecule: Molecule,
  skeleton: Molecule,
): NamedSubstituent[] {
  const prefixes: NamedSubstituent[] = [];
  groups.forEach((group) => {
    const directLocant = locantForGroup(group, path);
    const locant = directLocant ?? anchorLocantForGroup(group, path, skeleton);
    if (!locant) return;
    if (group.kind === primaryKind) return;

    const addPrefix = (name: string, complex = false) => {
      prefixes.push({
        locant,
        name,
        sortName: stripForAlphabetizing(name),
        complex,
        atomIds: group.atomIds,
      });
    };

    if (group.kind === "halogen") {
      const element = getElement(getAtom(group.heteroAtomId, molecule)!);
      addPrefix(element === "F" ? "fluoro" : element === "Cl" ? "cloro" : element === "Br" ? "bromo" : "yodo");
    } else if (group.kind === "ether") {
      const parentCarbonId = group.carbonIds.find((candidate) => path.includes(candidate));
      const otherCarbonId = group.carbonIds.find((candidate) => candidate !== parentCarbonId);
      if (otherCarbonId) {
        const alkoxy = etherAlkoxySubstituent(otherCarbonId, group.heteroAtomId, skeleton);
        addPrefix(alkoxy.name, alkoxy.complex);
      }
    } else if (group.kind === "alcohol") {
      addPrefix("hidroxi");
    } else if (group.kind === "ketone") {
      addPrefix((directLocant ? undefined : simpleAcylPrefixName(group, path, skeleton)) ?? "oxo");
    } else if (group.kind === "amine") {
      addPrefix("amino");
    } else if (group.kind === "nitrile") {
      addPrefix("ciano");
    } else if (group.kind === "nitro") {
      addPrefix("nitro");
    } else if (group.kind === "aldehyde") {
      addPrefix(directLocant ? "oxo" : "formil");
    } else if (group.kind === "carboxylicAcid") {
      addPrefix("carboxi");
    } else if (group.kind === "ester") {
      const alkoxy = group.alkylCarbonId
        ? alkoxyName(group.alkylCarbonId, skeleton)
        : "alcoxi";
      if (directLocant) {
        addPrefix(alkoxy);
        addPrefix("oxo");
      } else {
        addPrefix(`${alkoxy}carbonil`);
      }
    } else if (group.kind === "amide") {
      if (directLocant) {
        addPrefix("amino");
        addPrefix("oxo");
      } else {
        addPrefix("carbamoil");
      }
    }
  });
  return prefixes;
}

function suffixMultiplier(count: number, suffix: string) {
  const prefix = simplePrefixes[count] ?? `${count}`;
  if (suffix === "ol" && prefix.endsWith("a")) return prefix.slice(0, -1);
  return prefix;
}

function formatEsterAlkylNames(names: string[]) {
  if (!names.length) return "alquilo";
  const counts = new Map<string, number>();
  names.forEach((name) => counts.set(name, (counts.get(name) ?? 0) + 1));
  return [...counts.entries()]
    .sort(([left], [right]) => compareAlphabeticalNames(left, right))
    .map(([name, count]) => count === 1 ? name : `${simplePrefixes[count] ?? count}${name}`)
    .join(" y ");
}

function makeFunctionalParentName(
  length: number,
  doubleLocants: number[],
  tripleLocants: number[],
  kind: FunctionalGroupKind,
  locants: number[],
  esterAlkylNames: string[] = [],
  retainShortAmineLocant = false,
  convention: ParentSelectionConvention = "blue-book-2013",
) {
  const hydrocarbonName = makeChainName(length, doubleLocants, tripleLocants);
  const stem = hydrocarbonName.endsWith("o") ? hydrocarbonName.slice(0, -1) : hydrocarbonName;
  const sortedLocants = [...locants].sort((a, b) => a - b);
  const locantText = sortedLocants.join(",");
  const count = sortedLocants.length;

  if (kind === "carboxylicAcid") {
    return count > 1
      ? `ácido ${hydrocarbonName}${suffixMultiplier(count, "oico")}oico`
      : `ácido ${stem}oico`;
  }
  if (kind === "ester") {
    return count > 1
      ? `${hydrocarbonName}${suffixMultiplier(count, "oato")}oato de ${formatEsterAlkylNames(esterAlkylNames)}`
      : `${stem}oato de ${formatEsterAlkylNames(esterAlkylNames)}`;
  }
  if (kind === "amide") {
    return count > 1
      ? `${hydrocarbonName}${suffixMultiplier(count, "amida")}amida`
      : `${stem}amida`;
  }
  if (kind === "nitrile") {
    return count > 1
      ? `${hydrocarbonName}${suffixMultiplier(count, "nitrilo")}nitrilo`
      : `${hydrocarbonName}nitrilo`;
  }
  if (kind === "aldehyde") {
    return count > 1
      ? `${hydrocarbonName}${suffixMultiplier(count, "al")}al`
      : sortedLocants[0] === 1
        ? `${stem}al`
        : `${stem}-${locantText}-al`;
  }

  if (sortedLocants.length > 1) {
    // P-16.7: di-/tri-/tetr- begin with consonants, so Spanish retains the
    // parent's final o. Legacy keeps its existing formatter input contract.
    const multipliedParent = convention === "blue-book-2013" ? hydrocarbonName : stem;
    if (kind === "alcohol") return `${multipliedParent}-${locantText}-${suffixMultiplier(count, "ol")}ol`;
    if (kind === "ketone") return `${multipliedParent}-${locantText}-${suffixMultiplier(count, "ona")}ona`;
    if (kind === "amine") return `${multipliedParent}-${locantText}-${suffixMultiplier(count, "amina")}amina`;
  }

  const locant = sortedLocants[0] ?? 1;
  if (kind === "alcohol") {
    if (!doubleLocants.length && !tripleLocants.length && length === 1) return `${stem}ol`;
    return `${stem}-${locant}-ol`;
  }
  if (kind === "ketone") return `${stem}-${locant}-ona`;
  if (kind === "amine") {
    if (!doubleLocants.length && !tripleLocants.length
      && (length === 1 || length === 2 && !retainShortAmineLocant)) return `${stem}amina`;
    return `${stem}-${locant}-amina`;
  }
  return hydrocarbonName;
}

function combinePrefixAndParent(prefixParts: string[], parentName: string) {
  if (!prefixParts.length) return parentName;
  const prefix = prefixParts.join("-");
  return parentName.startsWith("ácido ")
    ? `ácido ${prefix}${parentName.slice("ácido ".length)}`
    : `${prefix}${parentName}`;
}

/** Build a narrow functionalized alkyl prefix from graph-validated branch evidence. */
function functionalizedAlkylName(proof: HydroxyalkylEvidence | AminoalkylEvidence | OxoalkylEvidence,
  role: "hydroxy" | "amino" | "oxo") {
  const rootName = alkylNames[proof.carbonPath.length];
  if (!rootName || proof.internalBranches.length > 2
    || proof.internalBranches.some(branch => branch.kind !== "methyl" || branch.atomIds.length !== 1)) return null;
  const functionLocant = role === "hydroxy" ? (proof as HydroxyalkylEvidence).hydroxy.locant
    : role === "amino" ? (proof as AminoalkylEvidence).amino.locant : (proof as OxoalkylEvidence).oxo.locant;
  const methylPrefix = proof.internalBranches.length
    ? `${proof.internalBranches.map(branch => branch.locant).sort((a,b)=>a-b).join(",")}-${simplePrefixes[proof.internalBranches.length] ?? `${proof.internalBranches.length}`}metil`
    : undefined;
  const pieces = [{ text: `${functionLocant}-${role === "hydroxy" ? "hidroxi" : role}`, order:role },
    ...(methylPrefix ? [{ text:methylPrefix, order:"methyl" }] : [])]
    .sort((a,b) => a.order.localeCompare(b.order));
  return `${pieces.map(piece=>piece.text).join("-")}${rootName}`;
}

/** A single unsubstituted phenylmethyl branch, proven from the amide nitrogen. */
function amideBenzylEvidence(molecule: Molecule, group: FunctionalGroup | undefined) {
  if (!group || group.kind !== "amide" || (molecule.rings?.length ?? 0) !== 2
    || findMoleculeValenceViolation(molecule)) return undefined;
  const nitrogen = getAtom(group.heteroAtomId, molecule);
  if (!nitrogen || (nitrogen.charge ?? 0) !== 0 || nitrogen.tetrahedralParity !== undefined) return undefined;
  const nNeighbors = atomNeighbors(group.heteroAtomId, molecule);
  if (![2,3].includes(nNeighbors.length) || nNeighbors.some(n => n.order !== 1 || !getAtom(n.atomId,molecule) || !isCarbonAtom(getAtom(n.atomId,molecule)!))
    || !nNeighbors.some(n => n.atomId === group.carbonId)) return undefined;
  const rings = molecule.rings!;
  if (rings.some(r => r.kind !== "aromatic" || r.atomIds.length !== 6
    || r.atomIds.some(id => !getAtom(id,molecule) || !isCarbonAtom(getAtom(id,molecule)!)))
    || rings[0].atomIds.some(id => rings[1].atomIds.includes(id))) return undefined;
  const matches=nNeighbors.filter(n=>n.atomId!==group.carbonId).flatMap(({atomId:methylene})=>{
    const carbon=getAtom(methylene,molecule), neighbors=atomNeighbors(methylene,molecule);
    if(!carbon || !isCarbonAtom(carbon) || (carbon.charge??0)!==0 || carbon.tetrahedralParity!==undefined
      || neighbors.length!==2 || neighbors.some(n=>n.order!==1))return [];
    const attached=neighbors.find(n=>n.atomId!==group.heteroAtomId)?.atomId;
    const benzylRing=rings.find(r=>attached!==undefined && r.atomIds.includes(attached));
    const parentRing=rings.find(r=>r!==benzylRing && r.atomIds.some(id=>
      atomNeighbors(id,molecule).some(n=>n.atomId===group.carbonId && n.order===1)));
    if(!benzylRing || !parentRing || benzylRing.atomIds.includes(methylene)
      || benzylRing.atomIds.some(id=>atomNeighbors(id,molecule).some(n=>
        !benzylRing.atomIds.includes(n.atomId) && !(id===attached && n.atomId===methylene))))return [];
    return [{methylene,benzylRing,parentRing,atomIds:[methylene,...benzylRing.atomIds]}];
  });
  return matches.length===1?matches[0]:undefined;
}

function nitrogenSubstituentPrefixes(
  group: FunctionalGroup | undefined,
  parentPath: number[],
  molecule: Molecule,
  skeleton: Molecule,
) {
  if (!group || !(group.kind === "amine" || group.kind === "amide")) return [];
  const extraCarbonIds = atomNeighbors(group.heteroAtomId, molecule)
    .map((neighbor) => neighbor.atomId)
    .filter((atomId) => {
      const atom = getAtom(atomId, molecule);
      if (!atom || !isCarbonAtom(atom)) return false;
      if (group.kind === "amide" && atomId === group.carbonId) return false;
      return !parentPath.includes(atomId);
    });
  const names = extraCarbonIds.map((atomId) => {
    if (amideBenzylEvidence(molecule, group)?.methylene === atomId) return "bencil";
    const length = simpleAlkylLength(atomId, skeleton);
    return alkylNames[length] ?? "alquil";
  });
  const counts = new Map<string, number>();
  names.forEach((name) => counts.set(name, (counts.get(name) ?? 0) + 1));
  return [...counts.entries()].map(([name, count]) => {
    if (count === 1) return `N-${name}`;
    const prefix = simplePrefixes[count] ?? `${count}`;
    return `${Array.from({ length: count }, () => "N").join(",")}-${prefix}${name}`;
  });
}

/** N-locants describe bonds to the functional nitrogen, never carbon numbering. */
function nitrogenSubstituentsForParent(molecule: Molecule, analysis: Analysis) {
  const group = analysis.functionalGroups.find((item) => item.kind === analysis.primaryFunctionalGroup);
  if (!group || (group.kind !== "amine" && group.kind !== "amide")) return [];
  const skeleton = carbonSkeleton(molecule);
  const adjacency = buildAdjacency(skeleton);
  return atomNeighbors(group.heteroAtomId, molecule)
    .filter(({ atomId }) => getAtom(atomId, molecule) && isCarbonAtom(getAtom(atomId, molecule)!)
      && !analysis.mainChain.includes(atomId) && (group.kind !== "amide" || atomId !== group.carbonId))
    .map(({ atomId }) => {
      const atomIds = carbonComponent(atomId, skeleton);
      const length = simpleAlkylLength(atomId, skeleton);
      // The existing N-prefix grammar admits unbranched alkyl groups attached
      // through an end atom. Other N branches require their own grammar.
      const benzyl=amideBenzylEvidence(molecule,group);
      const supported = benzyl?.methylene === atomId || length > 0 && Boolean(alkylNames[length])
        && (adjacency.get(atomId)?.length ?? 0) <= 1
        && !molecule.rings?.some((ring) => ring.atomIds.some((id) => atomIds.includes(id)))
        && skeleton.bonds.every(([a, b, order = 1]) => !atomIds.includes(a) || !atomIds.includes(b) || order === 1)
        && atomIds.every((id) => atomNeighbors(id, molecule).every(({ atomId: neighbor }) =>
          atomIds.includes(neighbor) || neighbor === group.heteroAtomId));
      return { systematicName: benzyl?.methylene === atomId ? "bencil" : alkylNames[length] ?? "alquil", complex: false,
        atomIds: benzyl?.methylene === atomId ? benzyl.atomIds : atomIds, nitrogenAtomId: group.heteroAtomId, supported };
    });
}

function analyzeFunctionalAcyclic(
  molecule: Molecule,
  skeleton: Molecule,
  groups: FunctionalGroup[],
  primaryKind: FunctionalGroupKind | undefined,
  enabledAliases: readonly string[] = [],
  externalSubstituents: readonly { anchorId: number; substituent: Omit<NamedSubstituent, "locant"> }[] = [],
  convention: ParentSelectionConvention = "blue-book-2013",
): Analysis {
  const adjacency = buildAdjacency(skeleton);
  const bondOrders = new Map(
    skeleton.bonds.map((bond) => [bondKey(bond[0], bond[1]), getBondOrder(bond)]),
  );
  const atomIds = skeleton.atoms.map((atom) => atom.id);
  const orientedPaths: number[][] = atomIds.map((atomId) => [atomId]);
  atomIds.forEach((start, startIndex) => {
    atomIds.slice(startIndex + 1).forEach((end) => {
      const path = pathBetween(start, end, adjacency);
      if (path.length > 1) orientedPaths.push(path, [...path].reverse());
    });
  });

  const candidates = orientedPaths.map((path) => {
    const pathSet = new Set(path);
    const carbonSubstituents: NamedSubstituent[] = [];
    const doubleBondLocants: number[] = [];
    const tripleBondLocants: number[] = [];
    path.slice(0, -1).forEach((atomId, index) => {
      const order = bondOrders.get(bondKey(atomId, path[index + 1])) ?? 1;
      if (order === 2) doubleBondLocants.push(index + 1);
      if (order === 3) tripleBondLocants.push(index + 1);
    });
    path.forEach((atomId, index) => {
      for (const neighbor of adjacency.get(atomId) ?? []) {
        if (pathSet.has(neighbor)) continue;
        const attachmentOrder = bondOrders.get(bondKey(atomId, neighbor)) ?? 1;
        const named = nameSubstituent(neighbor, atomId, adjacency, bondOrders, true, attachmentOrder);
        const hydroxyAlkyl = groups.some(group => group.kind === "alcohol" && named.atomIds.includes(group.carbonId))
          ? inspectHydroxyalkyl(molecule, path, atomId, neighbor, groups) : null;
        const amines = groups.filter(group => group.kind === "amine");
        const aminoAlkyl = amines.length === 1 && named.atomIds.includes(amines[0].carbonId)
          ? inspectAminoalkyl(molecule, path, atomId, neighbor, groups) : null;
        const secondaryCarbonyls = groups.filter(group => (group.kind === "ketone" || group.kind === "aldehyde") && group.kind !== primaryKind);
        const oxoAlkyl = primaryKind && groups.some(group => group.kind === primaryKind && locantForGroup(group, path))
          && secondaryCarbonyls.length === 1 && named.atomIds.includes(secondaryCarbonyls[0].carbonId)
          ? inspectOxoalkyl(molecule, path, atomId, neighbor, groups) : null;
        const proof = hydroxyAlkyl ?? aminoAlkyl ?? oxoAlkyl;
        const name = proof ? functionalizedAlkylName(proof, hydroxyAlkyl ? "hydroxy" : aminoAlkyl ? "amino" : "oxo") : null;
        if (proof && name) {
          carbonSubstituents.push({ name, sortName: stripForAlphabetizing(name), complex: true,
            atomIds: proof.atomIds, ...(hydroxyAlkyl ? { hydroxyAlkyl } : aminoAlkyl ? { aminoAlkyl } : { oxoAlkyl: oxoAlkyl! }), locant: index + 1 });
        } else carbonSubstituents.push({ ...named, locant: index + 1 });
      }
      externalSubstituents
        .filter((external) => external.anchorId === atomId)
        .forEach((external) => carbonSubstituents.push({ ...external.substituent, locant: index + 1 }));
    });
    const primaryLocants = primaryKind
      ? groups
          .filter((group) => group.kind === primaryKind)
          .map((group) => locantForGroup(group, path))
          .filter((locant): locant is number => Boolean(locant))
          .sort((a, b) => a - b)
      : [];
    const functionalPrefixes = functionalPrefixSubstituents(
      groups.filter(group => !carbonSubstituents.some(item =>
        group.kind === "alcohol" && item.hydroxyAlkyl?.hydroxy.oxygenId === group.heteroAtomId
        || group.kind === "amine" && item.aminoAlkyl?.amino.nitrogenId === group.heteroAtomId
        || (group.kind === "aldehyde" || group.kind === "ketone") && item.oxoAlkyl?.oxo.groupId === group.id)),
      path,
      primaryKind,
      molecule,
      skeleton,
    );
    return {
      path,
      carbonSubstituents,
      functionalPrefixes,
      substituents: [...carbonSubstituents, ...functionalPrefixes],
      doubleBondLocants,
      tripleBondLocants,
      multipleBondCount: doubleBondLocants.length + tripleBondLocants.length,
      primaryLocants,
      // At criterion 8, prefer the framework that expresses more detected
      // characteristic groups directly as prefixes rather than hiding them
      // inside a carbon branch.
      prefixCount: groups.filter((group) =>
        group.carbonIds.some((carbonId) => path.includes(carbonId)),
      ).length,
    };
  });

  const parentSelection = selectParentCandidateWithTrace(candidates, convention, molecule);
  const chosen = parentSelection.chosen;
  const baseHydrocarbonName = makeChainName(
    chosen.path.length,
    chosen.doubleBondLocants,
    chosen.tripleBondLocants,
  );
  const primaryGroups = primaryKind
    ? groups.filter((group) => group.kind === primaryKind && locantForGroup(group, chosen.path))
    : [];
  const primaryGroup = primaryGroups[0];
  // P-14.3.4.2(b) permits omission for a monosubstituted two-carbon parent.
  // Phenyl plus a principal function is disubstitution: C1/C2 is meaningful,
  // so preserve both the phenyl locant and the short amine's suffix locant.
  // Scope this correction to the existing aromatic-functional chain grammar.
  const twoCarbonPhenylFunction = chosen.path.length === 2 && Boolean(primaryKind)
    && chosen.carbonSubstituents.some((item) => item.name === "fenil" && item.atomIds?.length === 6 || item.aryl);
  const chainName = primaryKind
    ? makeFunctionalParentName(
        chosen.path.length,
        chosen.doubleBondLocants,
        chosen.tripleBondLocants,
        primaryKind,
        chosen.primaryLocants,
        primaryKind === "ester"
          ? primaryGroups.map(group => esterOrganylName(group, molecule) ?? "alquilo")
          : [],
        twoCarbonPhenylFunction,
        convention,
      )
    : baseHydrocarbonName;
  let substituentParts = formatSubstituentGroups(chosen.substituents, enabledAliases);
  if (chosen.path.length === 1) {
    // Metano only has C1, so repeated 1,1- locants on substituent prefixes
    // provide no information and are omitted in the suggested name.
    substituentParts = substituentParts.map((part) => part.replace(/^1(?:,1)*-/, ""));
  } else if (
    chosen.path.length === 2
    && chosen.substituents.length === 1
    && chosen.substituents[0].locant === 1
    && !twoCarbonPhenylFunction
  ) {
    substituentParts = substituentParts.map((part) => part.replace(/^1-/, ""));
  }
  substituentParts = sortFormattedPrefixParts([
    ...nitrogenSubstituentPrefixes(primaryGroup, chosen.path, molecule, skeleton),
    ...substituentParts,
  ]);
  const name = combinePrefixAndParent(substituentParts, chainName);

  return {
    name,
    commonName: name === "propan-2-ona" ? "acetona" : undefined,
    formula: molecularFormula(molecule),
    family: "acyclic",
    mainChain: chosen.path,
    chainName,
    substituents: chosen.substituents,
    numberedAtoms: new Map(chosen.path.map((atomId, index) => [atomId, index + 1])),
    doubleBondLocants: chosen.doubleBondLocants,
    tripleBondLocants: chosen.tripleBondLocants,
    functionalGroups: groups,
    primaryFunctionalGroup: primaryKind,
    primaryFunctionalLabel: primaryKind ? functionalGroupLabels[primaryKind] : undefined,
    parentSelectionTrace: parentSelection.trace,
    tetrahedralNumbering: parentSelection.tetrahedralNumbering,
    geometricNumbering: parentSelection.geometricNumbering,
  };
}

function makeRingFunctionalParentName(
  ring: RingInfo,
  primaryKind: FunctionalGroupKind,
  locants: number[],
  groups: FunctionalGroup[],
  molecule: Molecule,
  doubleBondLocants: number[],
  tripleBondLocants: number[],
) {
  const aromatic = ring.kind === "aromatic" && ring.atomIds.length === 6;
  const sortedLocants = [...locants].sort((a, b) => a - b);
  const locantText = sortedLocants.join(",");
  const count = sortedLocants.length;
  const locant = sortedLocants[0] ?? 1;
  const allGroupsOnRing = groups.length > 0 && groups.every((group) =>
    group.carbonIds.some((carbonId) => ring.atomIds.includes(carbonId)),
  );
  const esterAlkylNames = groups.map(group => esterOrganylName(group, molecule) ?? "alquilo");
  const esterAlkyl = formatEsterAlkylNames(esterAlkylNames);

  if (aromatic) {
    if (primaryKind === "alcohol" && allGroupsOnRing) {
      if (count === 1) return "fenol";
      if (count === ring.atomIds.length && sortedLocants.every((value, index) => value === index + 1)) {
        return `benceno${suffixMultiplier(count, "ol")}ol`;
      }
      return `benceno-${locantText}-${suffixMultiplier(count, "ol")}ol`;
    }
    if (primaryKind === "amine" && allGroupsOnRing) {
      // Anilina is a retained IUPAC parent name and gives clearer names for
      // substituted aromatic amines (for example 4-nitroanilina).
      return count === 1
        ? "anilina"
        : `benceno-${locantText}-${suffixMultiplier(count, "amina")}amina`;
    }
    if (primaryKind === "carboxylicAcid") {
      return count === 1
        ? "ácido benzoico"
        : `ácido benceno-${locantText}-${suffixMultiplier(count, "carboxílico")}carboxílico`;
    }
    if (primaryKind === "ester") {
      return count === 1
        ? `benzoato de ${esterAlkyl}`
        : `benceno-${locantText}-${suffixMultiplier(count, "carboxilato")}carboxilato de ${esterAlkyl}`;
    }
    if (primaryKind === "amide") {
      return count === 1
        ? "benzamida"
        : `benceno-${locantText}-${suffixMultiplier(count, "carboxamida")}carboxamida`;
    }
    if (primaryKind === "nitrile") {
      return count === 1
        ? "benzonitrilo"
        : `benceno-${locantText}-${suffixMultiplier(count, "carbonitrilo")}carbonitrilo`;
    }
    if (primaryKind === "aldehyde") {
      return count === 1
        ? "benzaldehído"
        : `benceno-${locantText}-${suffixMultiplier(count, "carbaldehído")}carbaldehído`;
    }
  }

  const base = unsaturatedRingBaseName(ring, doubleBondLocants, tripleBondLocants);
  const stem = base.endsWith("o") ? base.slice(0, -1) : base;
  if (!allGroupsOnRing) {
    if (primaryKind === "carboxylicAcid") {
      return count === 1
        ? `ácido ${stem}ocarboxílico`
        : `ácido ${base}-${locantText}-${suffixMultiplier(count, "carboxílico")}carboxílico`;
    }
    if (primaryKind === "ester") {
      return count === 1
        ? `${stem}ocarboxilato de ${esterAlkyl}`
        : `${base}-${locantText}-${suffixMultiplier(count, "carboxilato")}carboxilato de ${esterAlkyl}`;
    }
    if (primaryKind === "amide") {
      return count === 1
        ? `${stem}ocarboxamida`
        : `${base}-${locantText}-${suffixMultiplier(count, "carboxamida")}carboxamida`;
    }
    if (primaryKind === "nitrile") {
      return count === 1
        ? `${stem}ocarbonitrilo`
        : `${base}-${locantText}-${suffixMultiplier(count, "carbonitrilo")}carbonitrilo`;
    }
    if (primaryKind === "aldehyde") {
      return count === 1
        ? `${stem}ocarbaldehído`
        : `${base}-${locantText}-${suffixMultiplier(count, "carbaldehído")}carbaldehído`;
    }
  }
  if (count > 1) {
    if (primaryKind === "alcohol") return `${base}-${locantText}-${suffixMultiplier(count, "ol")}ol`;
    if (primaryKind === "ketone") return `${base}-${locantText}-${suffixMultiplier(count, "ona")}ona`;
    if (primaryKind === "amine") return `${base}-${locantText}-${suffixMultiplier(count, "amina")}amina`;
  }
  const hasUnsaturation = doubleBondLocants.length > 0 || tripleBondLocants.length > 0;
  if (primaryKind === "alcohol") return locant === 1 && !hasUnsaturation ? `${stem}ol` : `${stem}-${locant}-ol`;
  if (primaryKind === "ketone") return locant === 1 && !hasUnsaturation ? `${stem}ona` : `${stem}-${locant}-ona`;
  if (primaryKind === "amine") return `${stem}-${locant}-amina`;
  return base;
}

function aromaticFunctionalCommonName(chainName: string, substituents: NamedSubstituent[]) {
  if (substituents.length) return undefined;
  if (chainName === "bencenamina") return "anilina";
  if (chainName === "benceno-1,2-diol") return "catecol";
  if (chainName === "benceno-1,3-diol") return "resorcinol";
  if (chainName === "benceno-1,4-diol") return "hidroquinona";
  if (chainName === "benceno-1,3,5-triol") return "floroglucinol";
  return undefined;
}

function analyzeFunctionalRing(
  molecule: Molecule,
  skeleton: Molecule,
  groups: FunctionalGroup[],
  primaryKind: FunctionalGroupKind | undefined,
  baseAnalysis: Analysis,
  enabledAliases: readonly string[] = [],
): Analysis {
  const ring = skeleton.rings?.find(
    (candidate) => candidate.atomIds.some((atomId) => baseAnalysis.mainChain.includes(atomId)),
  );
  if (!ring) return { ...baseAnalysis, formula: molecularFormula(molecule), functionalGroups: groups };
  const candidates = ringCandidates(skeleton, ring, enabledAliases).map((candidate) => {
    const primaryLocants = primaryKind
      ? groups
          .filter((group) => group.kind === primaryKind)
          .map((group) => anchorLocantForGroup(group, candidate.path, skeleton))
          .filter((locant): locant is number => Boolean(locant))
          .sort((a, b) => a - b)
      : [];
    const claimedCarbonIds = new Set(groups.flatMap((group) => group.atomIds));
    const carbonSubstituents = candidate.substituents.filter(
      (substituent) => !substituent.atomIds.some((atomId) => claimedCarbonIds.has(atomId)),
    );
    const functionalPrefixes = functionalPrefixSubstituents(
      groups,
      candidate.path,
      primaryKind,
      molecule,
      skeleton,
    );
    return {
      ...candidate,
      primaryLocants,
      substituents: [...carbonSubstituents, ...functionalPrefixes],
    };
  });
  const chosen = numberParent(candidates, numberingCriteria);
  const primaryGroups = primaryKind
    ? groups.filter((group) => group.kind === primaryKind)
    : [];
  const hydrocarbonBase = unsaturatedRingBaseName(
    ring,
    chosen.doubleBondLocants,
    chosen.tripleBondLocants,
  );
  const chainName = primaryKind
    ? makeRingFunctionalParentName(
        ring,
        primaryKind,
        chosen.primaryLocants,
        primaryGroups,
        molecule,
        chosen.doubleBondLocants,
        chosen.tripleBondLocants,
      )
    : hydrocarbonBase;
  const singleSubstituent = chosen.substituents.length === 1
    ? resolveSubstituentNaming(chosen.substituents[0], new Set(enabledAliases))
    : undefined;
  const carbonAndFunctionalPrefixParts = !primaryKind && singleSubstituent
    ? [singleSubstituent.complex
        ? `(${singleSubstituent.name})`
        : singleSubstituent.name]
    : formatSubstituentGroups(chosen.substituents, enabledAliases);
  const ringPrefixParts = sortFormattedPrefixParts([
    ...nitrogenSubstituentPrefixes(primaryGroups[0], chosen.path, molecule, skeleton),
    ...carbonAndFunctionalPrefixParts,
  ]);
  const name = combinePrefixAndParent(ringPrefixParts, chainName);
  const commonName = ring.kind === "aromatic"
    ? aromaticFunctionalCommonName(chainName, chosen.substituents)
    : undefined;

  return {
    ...baseAnalysis,
    name,
    commonName,
    formula: molecularFormula(molecule),
    mainChain: chosen.path,
    chainName,
    substituents: chosen.substituents,
    numberedAtoms: new Map(chosen.path.map((atomId, index) => [atomId, index + 1])),
    doubleBondLocants: chosen.doubleBondLocants,
    tripleBondLocants: chosen.tripleBondLocants,
    functionalGroups: groups,
    primaryFunctionalGroup: primaryKind,
    primaryFunctionalLabel: primaryKind ? functionalGroupLabels[primaryKind] : undefined,
  };
}

/** A-31.1 admission only; numbering and the name still come from the existing recognizer. */
function validatedSpanish1979SaturatedFusedParent(molecule: Molecule, system: FusedBicyclicSystem) {
  const rings = molecule.rings ?? [];
  const atomIds = new Set(molecule.atoms.map((atom) => atom.id));
  const edgeKeys = new Set(molecule.bonds.map(([a, b]) => [a, b].sort((left, right) => left - right).join("-")));
  if (!isSpanish1979SaturatedFusedParentName(system.parentName)
    || system.systematicName !== system.parentName
    || system.substituents.length || system.functionalGroups.length
    || system.doubleBondLocants.length || system.tripleBondLocants.length
    || rings.length !== 2
    || rings.some((ring) => ring.kind !== "cycloalkane" || ![5, 6].includes(ring.atomIds.length)
      || new Set(ring.atomIds).size !== ring.atomIds.length || ring.atomIds.some((id) => !atomIds.has(id)))
    || atomIds.size !== molecule.atoms.length || system.atomIds.length !== atomIds.size
    || system.atomIds.some((id) => !atomIds.has(id))
    || molecule.atoms.some((atom) => !Number.isSafeInteger(atom.id) || !isCarbonAtom(atom)
      || (atom.charge ?? 0) !== 0 || atom.tetrahedralParity !== undefined || atom.tetrahedralBondTo !== undefined)
    || molecule.bonds.length !== atomIds.size + 1 || edgeKeys.size !== molecule.bonds.length
    || molecule.bonds.some((bond) => getBondOrder(bond) !== 1 || bond[3]
      || bond[0] === bond[1] || !atomIds.has(bond[0]) || !atomIds.has(bond[1]))
    || findMoleculeValenceViolation(molecule)) return undefined;
  // getFusedBicyclicSystem already proves two complete cycles sharing one edge.
  // Their full atom union above therefore also proves the graph is connected.
  return system.parentName;
}

function analyzeFusedBicyclicMolecule(
  molecule: Molecule,
  system: FusedBicyclicSystem,
  detectedGroups: FunctionalGroup[],
): Analysis {
  const substituents = system.substituents.map((substituent) => ({
    locant: substituent.locant,
    name: substituent.name,
    sortName: substituent.name,
    complex: false,
    atomIds: substituent.atomIds,
  }));
  const functionalHeteroAtomIds = new Set(
    system.functionalGroups.map((group) => group.heteroAtomId),
  );
  const functionalGroups = detectedGroups.filter((group) => (
    functionalHeteroAtomIds.has(group.heteroAtomId)
  ));
  return {
    name: system.systematicName,
    commonName: system.traditionalName,
    formula: molecularFormula(molecule),
    family: "polycyclic",
    mainChain: system.numbering,
    chainName: system.parentName,
    substituents,
    numberedAtoms: new Map(system.numbering.map((atomId, index) => [atomId, index + 1])),
    doubleBondLocants: system.doubleBondLocants,
    tripleBondLocants: system.tripleBondLocants,
    functionalGroups,
    primaryFunctionalGroup: system.primaryFunctionalGroup,
    primaryFunctionalLabel: system.primaryFunctionalGroup
      ? functionalGroupLabels[system.primaryFunctionalGroup]
      : undefined,
    fusedBicyclic: system,
    spanish1979SaturatedFusedParent: validatedSpanish1979SaturatedFusedParent(molecule, system),
    ringSystem: `Sistema bicíclico fusionado [${system.paths.join(".")}]`,
  };
}

export function fusedBicyclicTraditionalDisplayName(
  system: FusedBicyclicSystem,
  language: AppLanguage,
) {
  return system.traditionalName
    ? translateCommonName(language, system.traditionalName)
    : uiText(language, "Sin nombre tradicional reconocido");
}

/** Only names with an exact constitutional match are translated locally. */
export function localizeSupportedSteroidConstitutionName(
  name: string,
  language: AppLanguage,
): string | null {
  if (name !== "17-hidroxiandrost-4-en-3-ona") return null;
  return language === "en" ? "17-hydroxyandrost-4-en-3-one" : name;
}

export function steroidStereochemistryStatus(
  molecule: Molecule,
  language: AppLanguage,
) {
  const { detected, assigned, complete } = getTetrahedralAssignmentSummary(molecule);
  const gonane = molecule.atoms.length === 17 && molecule.fusedPolycyclicStereo?.ringSizes
    .slice().sort((a,b)=>a-b).join(",") === "5,6,6,6";
  const estrane = molecule.atoms.length === 18 && Boolean(molecule.fusedPolycyclicStereo?.locantAtomIds?.["18"]);
  const nucleus = language === "en" ? gonane ? "Gonane nucleus" : estrane ? "Estrane nucleus" : "Androstane nucleus"
    : gonane ? "Núcleo de gonano" : estrane ? "Núcleo de estrano" : "Núcleo de androstano";
  if (language === "en") {
    return complete
      ? `${nucleus} recognized · ${assigned} tetrahedral stereocenters assigned`
      : `${nucleus} recognized · ${assigned} of ${detected} tetrahedral stereocenters preserved`;
  }
  return complete
    ? `${nucleus} reconocido · ${assigned} centros estereogénicos tetraédricos asignados`
    : `${nucleus} reconocido · ${assigned} de ${detected} centros estereogénicos tetraédricos conservados`;
}

function withExplicitGeometricName(molecule: Molecule, analysis: Analysis): Analysis {
  // Any analyzed acyclic parent path may carry an explicit stereogenic C=C,
  // including polyfunctional parents such as alkenedioic acids. Aromatic and
  // cyclic C=C remain filtered by the shared E/Z classifier.
  if (analysis.mainChain.length < 2 || !analysis.doubleBondLocants.length) return analysis;
  const name = formatStereochemicalName(molecule, analysis.mainChain, analysis.name, {
    explicitDoubleBonds: true,
    includeTetrahedral: false,
  });
  return name === analysis.name ? analysis : { ...analysis, name };
}

export function analyzeMolecule(
  molecule: Molecule,
  enabledAliases: readonly string[] = [],
  convention: ParentSelectionConvention = "blue-book-2013",
): Analysis {
  const {molecule: perceived, topology} = perceiveNamingRings(molecule);
  const unavailable = (reason: string): Analysis => ({
    name: COMPLEX_NAME_UNAVAILABLE_MESSAGE, chainName: "", family: "polycyclic", formula: molecularFormula(molecule),
    mainChain: [], numberedAtoms: new Map(), substituents: [], functionalGroups: [],
    doubleBondLocants: [], tripleBondLocants: [], cyclicUnsupported: reason,
  });
  if (topology.kind === "invalid" || topology.reason) return {
    ...unavailable(topology.reason ?? "invalid-graph"),
    retainedFused: molecule.bonds.length >= molecule.atoms.length + 1 ? nameRetainedFused1979(molecule) : undefined,
  };
  if (perceived.rings?.some(ring => ring.atomIds.some(id => (getAtom(id, perceived)?.charge ?? 0) !== 0))) {
    return unavailable("charged-cyclic-parent-not-implemented");
  }
  if (convention === "iupac-1979-legacy") {
    const composition = nameLegacyPiperidineComposition(perceived);
    if (composition) {
      const numberedAtoms = new Map<number, number>(composition.parentAtomIds.map((id, index) => [id, index + 1]));
      for (const [id, locant] of composition.locants) {
        const value = Number(locant);
        if (Number.isInteger(value)) numberedAtoms.set(id, value);
      }
      const functionalGroups = detectFunctionalGroups(perceived);
      const primaryFunctionalGroup = selectPrimaryFunctionalGroup(functionalGroups);
      return {
        name: composition.spanish, chainName: composition.parentSpanish, family: "polycyclic", formula: molecularFormula(perceived),
        mainChain: [...composition.parentAtomIds], numberedAtoms,
        substituents: [], functionalGroups, primaryFunctionalGroup,
        primaryFunctionalLabel: primaryFunctionalGroup ? functionalGroupLabels[primaryFunctionalGroup] : undefined,
        doubleBondLocants: [], tripleBondLocants: [], legacyPiperidine1979: composition,
      };
    }
  }
  if (convention === "iupac-1979-legacy") {
    let proof = nameBareCyclicParent1979(perceived, topology, perceived.rings ?? []);
    // Preserve the established FUSED-001 graph proof and numeric contracts.
    if (proof?.family === "bicyclic" && isSpanish1979SaturatedFusedParentName(proof.nameEs)) proof = undefined;
    const hetero = heterocycleRing(perceived);
    const registered = hetero && topology.kind === "monocyclic" && hetero.atomIds.length === perceived.atoms.length
      && perceived.atoms.every(a => !(a.charge ?? 0)) ? registeredHeterocycleParentForRing(perceived, hetero) : undefined;
    if (registered && hetero) {
      const priority = (id:number) => ({O:0,S:1,N:2,C:3}[getElement(getAtom(id,perceived)!) as "O"|"S"|"N"|"C"] ?? 4);
      const score = (path:number[]) => [0,1,2].flatMap(p => path.flatMap((id,i)=>priority(id)===p?[i+1]:[]));
      const candidates = heterocycleNumberedPaths(perceived,hetero).sort((a,b)=>compareNumberLists(score(a),score(b)) || compareNumberLists(a,b));
      proof = cyclicParentProof(registered.name.es.toLocaleLowerCase("es"),registered.name.en.toLocaleLowerCase("en"),
        "B-1.1–1.53; B-2 (registered parent)",candidates[0],"heterocycle");
    }
    if (proof) return {
      name: proof.nameEs, chainName: proof.nameEs, family: proof.family === "heterocycle" ? hetero!.kind : "polycyclic", formula: molecularFormula(molecule),
      mainChain: [...proof.numbering], numberedAtoms: new Map([...proof.locants].filter(([,locant])=>/^\d+$/.test(locant)).map(([id,locant])=>[id,Number(locant)])),
      substituents: [], functionalGroups: [], doubleBondLocants: [], tripleBondLocants: [], cyclicParent1979: proof,
    };
  }
  // More complex assemblies need A-54 / component numbering. Do not recurse
  // into a cyclic substituent as though it were an acyclic branch.
  if (topology.kind === "linked" && (perceived.rings?.length ?? 0) > 2)
    return unavailable("ring-assembly-grammar-not-implemented");
  const analysis = analyzePerceivedMolecule(perceived, enabledAliases, convention);
  // A parent search can use a reduced skeleton. Check the original attachment
  // and complete component before publishing the resulting candidate.
  if (analysis.cyclicUnsupported || analysis.retainedFused?.status === "SUPPORTED") return analysis;
  const groups = analysis.functionalGroups;
  const unsupportedBranch = groups.some(group => {
    if (group.kind === "ester" && analysis.primaryFunctionalGroup === "ester") {
      return !esterOrganylName(group, perceived);
    }
    if (group.kind !== "ether") return false;
    const outside = group.carbonIds.filter(id => !analysis.mainChain.includes(id));
    if (outside.length !== 1) return false;
    const branch = attachedCarbonTopology(perceived, outside[0]);
    // The acid/phenoxy composer accounts for the aromatic ring and its
    // terminal halogens separately. An aryl ether is still an ether even
    // though its carbon component is neither acyclic nor saturated.
    if (branch?.phenyl && groups.some(g => g.kind === "carboxylicAcid")
      && group.carbonIds.some(id => analysis.mainChain.includes(id))) {
      const halogens = groups.filter(g => g.kind === "halogen" && branch.ids.has(g.carbonId));
      const boundary = perceived.bonds.filter(([a,b]) => branch.ids.has(a) !== branch.ids.has(b));
      const allowed = new Set([group.heteroAtomId, ...halogens.map(g => g.heteroAtomId)]);
      if (halogens.length >= 1 && halogens.length <= 3 && boundary.length === allowed.size
        && boundary.every(([a,b,order = 1]) => order === 1 && allowed.has(branch.ids.has(a) ? b : a))) return false;
    }
    return !branch?.acyclic || !branch.saturated || !branch.attachedOnlyTo(group.heteroAtomId);
  });
  if (unsupportedBranch) {
    return { ...unavailable("unrepresented-functional-connectivity"), functionalGroups: groups };
  }
  return analysis;
}

function analyzePerceivedMolecule(
  molecule: Molecule,
  enabledAliases: readonly string[] = [],
  convention: ParentSelectionConvention = "blue-book-2013",
): Analysis {
  const decalinFusion=convention!=="iupac-1979-legacy"
    &&molecule.fusedRingJunctionStereo?.configuration!==undefined
    &&molecule.fusedRingJunctionStereo.configuration!=="unspecified"
    ?findExactDecalinFusion(molecule):null;
  if(decalinFusion){
    const configuration=molecule.fusedRingJunctionStereo?.configuration??"unspecified";
    const stem=configuration==="unspecified"?"decalina":`${configuration}-decalina`;
    return {name:stem,chainName:"decalina",family:"polycyclic",formula:molecularFormula(molecule),
      mainChain:molecule.atoms.map(atom=>atom.id),substituents:[],numberedAtoms:new Map(),doubleBondLocants:[],
      tripleBondLocants:[],functionalGroups:[],ringSystem:"Decalina",};
  }
  // A connected graph needs E >= V + 1 to be polycyclic. Keep the new
  // recognizer out of the frequently repeated acyclic/monocyclic exercise path.
  const indole1979 = convention === "iupac-1979-legacy"
    && (molecule.bonds.length >= molecule.atoms.length + 1 || (molecule.rings?.length ?? 0) > 1)
    ? nameLegacyFusedIndole(molecule) : undefined;
  const retainedFused = indole1979 ?? (molecule.bonds.length >= molecule.atoms.length + 1
    || (molecule.rings?.length ?? 0) > 1 ? nameRetainedFused1979(molecule) : undefined);
  if (retainedFused && ((retainedFused.topology.kind === "invalid"
    && (hasSharedRingAtoms(molecule) || molecule.bonds.length >= molecule.atoms.length))
    || (retainedFused.status === "UNSUPPORTED" && retainedFused.requiresRetainedRoute))) {
    return {
      name: COMPLEX_NAME_UNAVAILABLE_MESSAGE, chainName: "", family: "polycyclic",
      formula: molecularFormula(molecule), mainChain: [], substituents: [], numberedAtoms: new Map(),
      doubleBondLocants: [], tripleBondLocants: [], functionalGroups: [], retainedFused,
    };
  }
  if (retainedFused?.status === "SUPPORTED") {
    const retainedGroups=molecule.atoms.some(atom=>getElement(atom)!=="C")?detectFunctionalGroups(molecule):[];
    const retainedPrincipal=selectPrimaryFunctionalGroup(retainedGroups);
    return {
      name: retainedFused.nameEs, chainName: retainedFused.parentEs,
      formula: molecularFormula(molecule), family: "polycyclic",
      mainChain: [...retainedFused.atomIds], substituents: [],
      // Keep the numeric contract for existing consumers. Junction locants
      // are stored separately and rendered verbatim by the existing badges.
      numberedAtoms: new Map([...retainedFused.locants].filter(([, locant]) => /^\d+$/.test(locant))
        .map(([id, locant]) => [id, Number(locant)])),
      doubleBondLocants: [], tripleBondLocants: [], functionalGroups: retainedGroups, retainedFused,
      primaryFunctionalGroup:retainedPrincipal,
      primaryFunctionalLabel:retainedPrincipal?functionalGroupLabels[retainedPrincipal]:undefined,
      ringSystem: retainedFused.topology.kind === "ortho-peri-fused" ? "Sistema orto/perifusionado" : "Sistema ortofusionado",
    };
  }
  const saturatedFused1979 = retainedFused && molecule.bonds.every((b) => getBondOrder(b) === 1)
    ? nameSaturatedFused1979(molecule) : undefined;
  if (saturatedFused1979?.status === "UNSUPPORTED" && saturatedFused1979.topology.reason === "disconnected") return {
    name: COMPLEX_NAME_UNAVAILABLE_MESSAGE, chainName: "", family: "polycyclic", formula: molecularFormula(molecule),
    mainChain: [], substituents: [], numberedAtoms: new Map(), doubleBondLocants: [], tripleBondLocants: [],
    functionalGroups: [], retainedFused, saturatedFused1979,
  };
  const perceivedMolecule = saturatedFused1979?.status === "SUPPORTED"
    ? { ...molecule, rings: saturatedFused1979.topology.cycles.map((atomIds, i) => ({ id: i + 1, kind: "cycloalkane" as const, atomIds })) }
    : retainedFused && ["ortho-fused", "ortho-peri-fused"].includes(retainedFused.topology.kind)
      ? { ...molecule, rings: molecule.rings?.map(ring => ({...ring, kind: "cycloalkane" as const})) }
      : molecule;
  const groups = detectFunctionalGroups(molecule);
  const fusedBicyclic = getFusedBicyclicSystem(perceivedMolecule, groups);
  if (fusedBicyclic) {
    return { ...analyzeFusedBicyclicMolecule(perceivedMolecule, fusedBicyclic, groups), saturatedFused1979 };
  }
  if (hasSharedRingAtoms(molecule) || (retainedFused && retainedFused.topology.cycleRank > 1
    && retainedFused.topology.kind !== "linked")) {
    const fusedTricyclic = getFusedTricyclicSystem(perceivedMolecule, groups);
    if (fusedTricyclic) {
      const primaryFunctionalGroup = fusedTricyclic.primaryFunctionalGroup
        ?? selectPrimaryFunctionalGroup(groups);
      const substituents = fusedTricyclic.substituents.map((substituent) => ({
        locant: substituent.locant,
        name: substituent.name,
        sortName: substituent.name,
        complex: false,
        atomIds: substituent.atomIds,
      }));
      const numberedAtoms = new Map(fusedTricyclic.numbering.map(
        (atomId, index) => [atomId, index + 1] as const,
      ));
      return {
        name: fusedTricyclic.systematicName ?? "Nombre no disponible para estructuras complejas",
        formula: molecularFormula(molecule),
        family: "polycyclic",
        mainChain: [...fusedTricyclic.numbering],
        chainName: fusedTricyclic.parentName,
        substituents,
        numberedAtoms,
        doubleBondLocants: fusedTricyclic.doubleBondLocants,
        tripleBondLocants: fusedTricyclic.tripleBondLocants,
        functionalGroups: groups,
        primaryFunctionalGroup,
        primaryFunctionalLabel: primaryFunctionalGroup
          ? functionalGroupLabels[primaryFunctionalGroup]
          : undefined,
        fusedTricyclic,
        saturatedFused1979,
        ringSystem: `Sistema tricíclico fusionado ${fusedTricyclic.ringSizes.join("-")} (${fusedTricyclic.topology === "linear" ? "lineal" : "angular"}), ${fusedTricyclic.vonBaeyerDescriptor}; ${fusedTricyclic.atomIds.length} átomos en el núcleo y ${fusedTricyclic.externalAtomIds.length} externos.`,
      };
    }
    const steroidLike = getSteroidLike6565System(perceivedMolecule);
    if (steroidLike?.constitutionNameEs && steroidLike.numbering && steroidLike.angularMethyls) {
      const numberedAtoms = new Map(steroidLike.numbering.map(
        (atomId, index) => [atomId, index + 1] as const,
      ));
      numberedAtoms.set(steroidLike.angularMethyls.C18, 18);
      numberedAtoms.set(steroidLike.angularMethyls.C19, 19);
      return {
        name: steroidLike.constitutionNameEs,
        formula: molecularFormula(molecule),
        family: "polycyclic",
        mainChain: [...steroidLike.numbering],
        chainName: "androst-4-en-3-ona",
        substituents: [], // C18 and C19 belong to the androstane parent.
        numberedAtoms,
        doubleBondLocants: [4],
        tripleBondLocants: [],
        functionalGroups: groups,
        primaryFunctionalGroup: "ketone",
        primaryFunctionalLabel: functionalGroupLabels.ketone,
        steroidSystem: steroidLike,
        ringSystem: steroidStereochemistryStatus(molecule, "es"),
      };
    }
    if (!steroidLike?.isGonaneTopology) {
      const fusedTetracyclic = getFusedTetracyclicSystem(perceivedMolecule, groups);
      if (fusedTetracyclic) {
        const primaryFunctionalGroup = fusedTetracyclic.primaryFunctionalGroup
          ?? selectPrimaryFunctionalGroup(groups);
        const hasSystematicName = Boolean(fusedTetracyclic.systematicName);
        const substituents = fusedTetracyclic.substituents.map((substituent) => ({
          locant: substituent.locant,
          name: substituent.name,
          sortName: substituent.name,
          complex: false,
          atomIds: substituent.atomIds,
        }));
        const topologyLabel = fusedTetracyclic.topology === "linear"
          ? "lineal"
          : fusedTetracyclic.topology === "angular"
            ? "angular"
            : "mixta";
        return {
          name: fusedTetracyclic.systematicName ?? COMPLEX_NAME_UNAVAILABLE_MESSAGE,
          formula: molecularFormula(molecule),
          family: "polycyclic",
          mainChain: hasSystematicName ? [...fusedTetracyclic.numbering] : [],
          chainName: fusedTetracyclic.parentName ?? "",
          substituents,
          numberedAtoms: hasSystematicName
            ? new Map(fusedTetracyclic.numbering.map((atomId, index) => [atomId, index + 1] as const))
            : new Map(),
          doubleBondLocants: fusedTetracyclic.doubleBondLocants,
          tripleBondLocants: fusedTetracyclic.tripleBondLocants,
          functionalGroups: groups,
          primaryFunctionalGroup,
          primaryFunctionalLabel: primaryFunctionalGroup
            ? functionalGroupLabels[primaryFunctionalGroup]
            : undefined,
          fusedTetracyclic,
          saturatedFused1979,
          ringSystem: `Sistema tetracíclico fusionado ${fusedTetracyclic.ringSizes.join("-")} (${topologyLabel}); ${fusedTetracyclic.independentCycleCount} ciclos independientes, ${fusedTetracyclic.atomIds.length} átomos en el núcleo, ${fusedTetracyclic.externalAtomIds.length} externos, ${fusedTetracyclic.substituents.length} sustituyentes alquilo, ${fusedTetracyclic.functionalGroups.length} grupos funcionales y ${fusedTetracyclic.coreMultipleBonds.length} insaturaciones del núcleo${fusedTetracyclic.vonBaeyerDescriptor ? `; descriptor ${fusedTetracyclic.vonBaeyerDescriptor}` : ""}.`,
        };
      }
    }
    if (saturatedFused1979?.status === "SUPPORTED") return {
      name: saturatedFused1979.nameEs, chainName: saturatedFused1979.nameEs,
      formula: molecularFormula(molecule), family: "polycyclic", mainChain: [...saturatedFused1979.numbering],
      numberedAtoms: new Map(saturatedFused1979.numbering.map((id, i) => [id, i + 1])),
      substituents: [], doubleBondLocants: [], tripleBondLocants: [], functionalGroups: [], saturatedFused1979,
      steroidSystem: steroidLike?.isGonaneTopology ? steroidLike : undefined,
    };
    return {
      name: "Nombre no disponible para estructuras complejas",
      formula: molecularFormula(molecule), family: "polycyclic",
      mainChain: [], chainName: "", substituents: [], numberedAtoms: new Map(),
      doubleBondLocants: [], tripleBondLocants: [], functionalGroups: groups,
      retainedFused,
      steroidSystem: steroidLike?.isGonaneTopology ? steroidLike : undefined,
      ringSystem: steroidLike?.isGonaneTopology
        ? steroidStereochemistryStatus(molecule, "es")
        : steroidLike
          ? "Sistema tetracíclico 6-6-6-5 reconocido; topología no identificada como gonano."
          : undefined,
    };
  }
  const heterocycle = heterocycleRing(molecule);
  if (heterocycle) return analyzeHeterocycleMolecule(molecule, heterocycle, enabledAliases);

  const skeleton = carbonSkeleton(molecule);
  const primaryKind = selectPrimaryFunctionalGroup(groups);
  const chainAgainstRing = selectChainAgainstMonocycle(skeleton, groups, primaryKind, molecule);
  if (chainAgainstRing) {
    if (groups.length) {
      return withExplicitGeometricName(molecule, analyzeFunctionalAcyclic(
        molecule,
        chainAgainstRing.skeleton,
        groups,
        primaryKind,
        enabledAliases,
        chainAgainstRing.externalSubstituents,
        convention,
      ));
    }
    const chainAnalysis = analyzeHydrocarbonMolecule(
      chainAgainstRing.skeleton,
      enabledAliases,
      chainAgainstRing.externalSubstituents,
      convention,
    );
    return withExplicitGeometricName(molecule, { ...chainAnalysis, formula: molecularFormula(molecule) });
  }

  const benzyl = primaryKind === "amide" && groups.filter(g => g.kind === "amide").length === 1
    ? amideBenzylEvidence(molecule, groups.find(g => g.kind === "amide")) : undefined;
  const benzylParent = benzyl && skeleton.rings?.find(r => r.atomIds.length === benzyl.parentRing.atomIds.length
    && r.atomIds.every(id => benzyl.parentRing.atomIds.includes(id)));
  // A disconnected carbon skeleton can contain equally ranked rings on
  // opposite sides of a heteroatom. Only the ring bearing the suffix can
  // supply its locants. Leave ties to the existing parent selector.
  const suffixGroups = primaryKind ? groups.filter(g => g.kind === primaryKind) : [];
  const anchoredRings = suffixGroups.length && (skeleton.rings?.length ?? 0) > 1
    ? skeleton.rings!.filter(ring => suffixGroups.every(g => anchorLocantForGroup(g, ring.atomIds, skeleton)))
    : [];
  const suffixRing = anchoredRings.length === 1 ? anchoredRings[0] : undefined;
  const baseAnalysis = benzylParent ? buildRingAnalysis(skeleton,benzylParent,"aromatic",enabledAliases)
    : suffixRing ? buildRingAnalysis(skeleton,suffixRing,"polycyclic",enabledAliases)
    : analyzeHydrocarbonMolecule(skeleton, enabledAliases, [], convention,
    convention === "blue-book-2013" && !groups.length && molecule.atoms.every(isCarbonAtom));
  if (!groups.length) {
    return withExplicitGeometricName(molecule, {
      ...baseAnalysis, formula: molecularFormula(molecule), functionalGroups: [],
    });
  }
  if (skeleton.rings?.length) {
    return analyzeFunctionalRing(
      molecule,
      skeleton,
      groups,
      primaryKind,
      baseAnalysis,
      enabledAliases,
    );
  }
  return withExplicitGeometricName(
    molecule, analyzeFunctionalAcyclic(molecule, skeleton, groups, primaryKind, enabledAliases, [], convention),
  );
}

/** Blue Book P-14.3.4.2(b,d): omit only structurally redundant locants in the Suggested display. */
export function suggestedIupacNameWithOmittedLocants(analysis: Analysis) {
  if (analysis.family !== "acyclic" || analysis.name !== analysis.chainName
    || analysis.substituents.length) return analysis.name;

  const oneUnsaturation = analysis.doubleBondLocants.length + analysis.tripleBondLocants.length === 1;
  if (analysis.mainChain.length === 3 && oneUnsaturation
    && !analysis.functionalGroups.length && !analysis.primaryFunctionalGroup) {
    if (analysis.formula === "C₃H₆" && analysis.doubleBondLocants[0] === 1
      && analysis.chainName.endsWith("-1-eno")) return analysis.chainName.replace(/-1-eno$/, "eno");
    if (analysis.formula === "C₃H₄" && analysis.tripleBondLocants[0] === 1
      && analysis.chainName.endsWith("-1-ino")) return analysis.chainName.replace(/-1-ino$/, "ino");
  }

  if (analysis.formula === "C₂H₆O" && analysis.mainChain.length === 2
    && analysis.primaryFunctionalGroup === "alcohol"
    && analysis.functionalGroups.length === 1
    && analysis.functionalGroups[0].kind === "alcohol"
    && analysis.numberedAtoms.get(analysis.functionalGroups[0].carbonId) === 1
    && !oneUnsaturation && analysis.chainName.endsWith("-1-ol")) {
    return analysis.chainName.replace(/-1-ol$/, "ol");
  }
  return analysis.name;
}

/** Keeps the graph-derived locant for the older Spanish formatter when Suggested omits it. */
export function legacySpanishFormatterInput(analysis: Analysis, selectedDisplayName: string) {
  if (analysis.cyclicParent1979) return selectedDisplayName === analysis.cyclicParent1979.nameEs
    && selectedDisplayName === analysis.name ? selectedDisplayName : "-";
  if (analysis.cyclicUnsupported) return "-";
  if (analysis.retainedFused) return analysis.retainedFused.status === "SUPPORTED"
    && selectedDisplayName === analysis.retainedFused.nameEs ? selectedDisplayName : "-";
  if (isSpanish1979SaturatedFusedParentName(stripStereochemicalDescriptors(selectedDisplayName))) {
    return analysis.fusedBicyclic && selectedDisplayName === analysis.spanish1979SaturatedFusedParent
      && selectedDisplayName === analysis.name ? selectedDisplayName : "-";
  }
  if (isSpanish1979SaturatedPolycyclicSpelling(stripStereochemicalDescriptors(selectedDisplayName))) {
    return analysis.saturatedFused1979?.status === "SUPPORTED"
      && selectedDisplayName === analysis.saturatedFused1979.nameEs && selectedDisplayName === analysis.name
      ? selectedDisplayName : "-";
  }
  if (isCyclicParent1979Spelling(selectedDisplayName)) return "-";
  // Keep the exact historical substituted-aryl wording unavailable until adjudicated.
  if (analysis.substituents.some((item) => Boolean(item.aryl))) return "-";
  if (suggestedIupacNameWithOmittedLocants(analysis) === analysis.name) return selectedDisplayName;
  const selectedBase = stripStereochemicalDescriptors(selectedDisplayName);
  const stereoPrefix = selectedDisplayName.slice(0, selectedDisplayName.length - selectedBase.length);
  return `${stereoPrefix}${analysis.name}`;
}

/** Alphanumeric junctions stay separate from the numeric legacy data contract. */
export function displayedAtomLocants(analysis: Analysis): ReadonlyMap<number, number | string> {
  if (analysis.cyclicParent1979) return analysis.cyclicParent1979.locants;
  return analysis.retainedFused?.status === "SUPPORTED"
    ? analysis.retainedFused.locants : analysis.numberedAtoms;
}

function retainedFusedReasoning(result: RetainedFusedResult, language: AppLanguage, groups:FunctionalGroup[]=[]): IupacReasoningStep[] {
  if (result.status !== "SUPPORTED") return [];
  const en = language === "en";
  const junctions = [...result.locants.values()].filter((locant) => /[a-z]/.test(locant));
  const hydrogenation = result.parentId === "indane"
    ? en ? "This is a five-membered saturated ring fused to a six-membered aromatic ring. Hydrogenation of indene's 2–3 bond gives saturated locants 1, 2, and 3; positions 4–7 and the fusion atoms retain the benzene region."
      : "Es un anillo saturado de cinco miembros fusionado con uno aromático de seis. La hidrogenación del enlace 2–3 del indeno produce los localizadores saturados 1, 2 y 3; las posiciones 4–7 y los átomos de fusión conservan la región bencénica."
    : result.parentId === "1,2,3,4-tetrahydronaphthalene"
      ? en ? "The parent is a partially hydrogenated naphthalene: locants 1–4 form the saturated ring, while the second six-membered ring remains aromatic. The tetrahydro prefix records four added hydrogen atoms."
        : "El padre es un naftaleno parcialmente hidrogenado: los localizadores 1–4 forman el anillo saturado y el segundo anillo de seis miembros permanece aromático. El prefijo tetrahidro registra cuatro átomos de hidrógeno añadidos."
      : result.parentId === "indene"
        ? en ? "Indene contains one benzene ring fused to a five-membered ring. Locant 1 is saturated; the localized 2–3 double bond distinguishes this graph from both indane and the fully aromatic systems."
          : "El indeno contiene un anillo de benceno fusionado con uno de cinco miembros. El localizador 1 está saturado; el doble enlace localizado 2–3 distingue este grafo del indano y de los sistemas completamente aromáticos."
        : undefined;
  const steps:IupacReasoningStep[] = [
    { number: "01", title: result.parentId === "indane" ? en ? "Hydrogenated indene parent" : "Padre indeno hidrogenado"
      : en ? "Fused parent structure" : "Estructura del padre fusionado", nameRole: "parent",
      explanation: result.parentId === "indane"
        ? en ? `The graph matches the PIN parent ${result.parentEn}, rather than using the retained common name indane. ${result.rule}.`
          : `El grafo corresponde al padre PIN ${result.parentEs}; no se usa el nombre común retenido indano. ${result.rule}.`
        : en ? `The complete constitutional graph matches ${result.parentEn}. ${result.rule}.`
          : `El grafo constitucional completo corresponde a ${result.parentEs}. ${result.rule}.` },
    { number: "02", title: en ? "Fused-ring numbering" : "Numeración del sistema fusionado",
      explanation: en ? `The verified 1979 numbering includes junction locants ${junctions.join(", ")}; canvas coordinates do not select the numbering.`
        : `La numeración verificada de 1979 incluye las uniones ${junctions.join(", ")}; las coordenadas del dibujo no determinan la numeración.` },
  ];
  if (hydrogenation) steps.push({number:"03",title:en?"Ring hydrogenation and unsaturation":"Hidrogenación e insaturación del sistema",explanation:hydrogenation});
  const hydroxyls=groups.filter(group=>group.kind==="alcohol");
  if(hydroxyls.length)steps.push({number:hydrogenation?"04":"03",title:en?"Hydroxy function":"Función hidroxilo",nameRole:"function",
    explanation:result.parentId === "indole"
      ? en ? `The OH group at indole position ${result.locants.get(hydroxyls[0].carbonId)} takes the suffix -ol: C-II ranks alcohols and phenols above amines, and C-201.1 gives the principal hydroxy group the suffix.`
        : `El grupo OH en la posición ${result.locants.get(hydroxyls[0].carbonId)} del indol lleva el sufijo -ol: C-II da prioridad a alcoholes y fenoles sobre aminas, y C-201.1 asigna el sufijo al grupo hidroxilo principal.`
      : en?`The OH group at C${result.locants.get(hydroxyls[0].carbonId)} gives the retained naphthol suffix under C-202.`
        :`El grupo OH en C${result.locants.get(hydroxyls[0].carbonId)} da el sufijo retenido naftol según C-202.`});
  const ketones=groups.filter(group=>group.kind==="ketone");
  if(ketones.length)steps.push({number:(steps.length+1).toString().padStart(2,"0") as IupacReasoningStep["number"],title:en?"Ring ketone suffix":"Sufijo de cetona cíclica",nameRole:"function",
    explanation:en?`The carbonyl at parent locant ${result.locants.get(ketones[0]!.carbonId)} is part of the fused ring and is expressed with the suffix -one.`
      :`El carbonilo del anillo fusionado en el localizador ${result.locants.get(ketones[0]!.carbonId)} se expresa con el sufijo -ona.`});
  steps.push({ number: (steps.length+1).toString().padStart(2,"0") as IupacReasoningStep["number"], title: en ? "Constitutional name" : "Nombre constitucional",
      explanation: en ? `The name is ${result.nameEn}. Coverage is limited to the verified retained-parent subset.`
        : `El nombre es ${result.nameEs}. La cobertura se limita al subconjunto verificado de padres retenidos.` });
  return steps;
}

function saturatedFused1979Reasoning(analysis: Analysis, language: AppLanguage): IupacReasoningStep[] | null {
  const system = analysis.saturatedFused1979;
  if (system?.status !== "SUPPORTED" || analysis.fusedBicyclic || analysis.fusedTricyclic || analysis.fusedTetracyclic) return null;
  const en = language === "en";
  return [
    { number: "01", title: en ? "Saturated fused parent" : "Padre fusionado saturado", nameRole: "parent",
      explanation: en ? `The graph contains ${system.topology.cycleRank} independent rings. ${system.rules.join("; ")} applies to this constitutional name.`
        : `El grafo contiene ${system.topology.cycleRank} anillos independientes. Se aplican ${system.rules.join("; ")} al nombre constitucional.` },
    { number: "02", title: en ? "Main ring and bridges" : "Anillo principal y puentes",
      explanation: en ? `The ${system.mainRing.length}-carbon Hamiltonian boundary is a largest possible main ring. Every omitted edge is a zero-length bridge.`
        : `La periferia hamiltoniana de ${system.mainRing.length} carbonos es un anillo principal de tamaño máximo. Cada arista omitida es un puente de longitud cero.` },
    { number: "03", title: en ? "Von Baeyer numbering" : "Numeración von Baeyer",
      explanation: en ? `Numbering starts at a bridgehead along the longest branch. The most symmetric division and lowest secondary-bridge locants give ${system.descriptor}; no stereochemistry is assigned.`
        : `La numeración comienza en una cabeza de puente por la rama más larga. La división más simétrica y los menores locantes de puentes secundarios dan ${system.descriptor}; no se asigna estereoquímica.` },
    { number: "04", title: en ? "Constitutional name" : "Nombre constitucional",
      explanation: en ? `The complete parent name is ${system.nameEn}.` : `El nombre completo del padre es ${system.nameEs}.` },
  ];
}

function cyclicParent1979Reasoning(analysis: Analysis, language: AppLanguage): IupacReasoningStep[] | null {
  const proof = analysis.cyclicParent1979;
  if (!proof) return null;
  const en = language === "en";
  const numbering = proof.family === "bicyclic"
    ? en ? "Start at a bridgehead, follow the longest bridge, return along the next longest and finish with the shortest bridge."
      : "Se inicia en una cabeza de puente, se recorre el puente más largo, se vuelve por el siguiente y se termina por el más corto."
    : proof.family === "spiro"
      ? en ? "Number the smaller ring first, then the spiro atom and the larger ring. The bracket counts exclude the spiro atom."
        : "Se numera primero el anillo menor, después el átomo espiro y el anillo mayor. Los recuentos entre corchetes excluyen el átomo espiro."
      : proof.family === "assembly"
        ? en ? "Component numbering starts at the attachment. Primes distinguish the second component; ring size precedes hydrogenation in parent selection."
          : "La numeración de cada componente comienza en la unión. Las primas distinguen el segundo componente; el tamaño del anillo precede a la hidrogenación al elegir el padre."
        : en ? "The registered cyclic atom and bond graph fixes the parent. Heteroatom priority and the lowest heteroatom locants select its numbering."
          : "El grafo cíclico de átomos y enlaces coincide con un padre registrado. La prioridad de heteroátomos y sus menores locantes determinan la numeración.";
  return [
    {number:"01",title:en?"Cyclic parent":"Padre cíclico",nameRole:"parent",
      explanation:en?`The complete bond graph is verified under ${proof.rule}.`:`El grafo completo de enlaces se verifica según ${proof.rule}.`},
    {number:"02",title:en?"Numbering":"Numeración",explanation:numbering},
    {number:"03",title:en?"Constitutional name":"Nombre constitucional",
      explanation:en?`The constitutional name is ${proof.nameEn}; no stereochemistry is inferred from the drawing.`:`El nombre constitucional es ${proof.nameEs}; no se infiere estereoquímica del dibujo.`},
  ];
}

/**
 * A single C1 double/triple-bond locant in an unsubstituted ring is optional
 * in the short IUPAC spelling (ciclohexeno/ciclohexino).  Keep this as a
 * presentation option: the analysis itself always retains the explicit
 * locant, which is needed by functional-ring naming and by the editor.
 */
export function getSingleRingUnsaturationNameOption(analysis: Analysis) {
  if (analysis.family !== "cycloalkane") return undefined;

  const hasSingleDoubleBond = analysis.doubleBondLocants.length === 1
    && analysis.doubleBondLocants[0] === 1
    && analysis.tripleBondLocants.length === 0;
  const hasSingleTripleBond = analysis.tripleBondLocants.length === 1
    && analysis.tripleBondLocants[0] === 1
    && analysis.doubleBondLocants.length === 0;

  if (hasSingleDoubleBond && /-1-eno$/.test(analysis.chainName)) {
    return {
      systematic: analysis.chainName,
      simplified: analysis.chainName.replace(/-1-eno$/, "eno"),
      bondKind: "doble" as const,
    };
  }
  if (hasSingleTripleBond && /-1-ino$/.test(analysis.chainName)) {
    return {
      systematic: analysis.chainName,
      simplified: analysis.chainName.replace(/-1-ino$/, "ino"),
      bondKind: "triple" as const,
    };
  }
  return undefined;
}

/**
 * Identifies a simple alkanoyl group attached through its carbonyl carbon.
 * The decision comes entirely from connectivity, so it also applies after a
 * user edits a ring built by the name parser.
 */
function simpleAcylPrefixName(group: FunctionalGroup, path: number[], skeleton: Molecule) {
  if (group.kind !== "ketone") return undefined;
  const adjacency = buildAdjacency(skeleton);
  const carbonylCarbon = group.carbonId;
  const parentAnchor = path.find((atomId) => (adjacency.get(atomId) ?? []).includes(carbonylCarbon));
  if (!parentAnchor) return undefined;
  const sideCarbons = (adjacency.get(carbonylCarbon) ?? []).filter((atomId) => atomId !== parentAnchor);
  if (sideCarbons.length !== 1) return undefined;
  const side = nameSubstituent(sideCarbons[0], carbonylCarbon, adjacency);
  if (side.complex) return undefined;

  const acylCarbonCount = side.atomIds.length + 1;
  const retained = new Map<number, string>([
    [2, "acetil"],
    [3, "propionil"],
    [4, "butiril"],
  ]);
  return retained.get(acylCarbonCount)
    ?? (alkaneRoots[acylCarbonCount] ? `${alkaneRoots[acylCarbonCount]}anoil` : undefined);
}

function joinSpanishList(items: string[]) {
  if (items.length <= 1) return items[0] ?? "";
  if (items.length === 2) return `${items[0]} y ${items[1]}`;
  return `${items.slice(0, -1).join(", ")} y ${items.at(-1)}`;
}

function locantPhrase(locants: number[]) {
  const unique = [...new Set(locants)].sort((left, right) => left - right);
  if (!unique.length) return "el localizador más bajo posible";
  return unique.length === 1
    ? `el localizador ${unique[0]}`
    : `los localizadores ${joinSpanishList(unique.map(String))}`;
}

function normalizeLocants(locants: number[]) {
  return [...new Set(locants)].sort((left, right) => left - right);
}

function aromaticPrefixLocantsText(substituents: NamedSubstituent[], language: AppLanguage) {
  const groups = new Map<string, number[]>();
  substituents.forEach((substituent) => {
    const locants = groups.get(substituent.name) ?? [];
    locants.push(substituent.locant);
    groups.set(substituent.name, locants);
  });
  return [...groups.entries()]
    .sort(([left], [right]) => compareAlphabeticalNames(left, right))
    .map(([name, locants]) => {
      const label = language === "en"
        ? translateSpanishIupacToOpsin(name) || name
        : name;
      const sorted = normalizeLocants(locants);
      const joinedLocants = language === "en"
        ? sorted.length < 2
          ? String(sorted[0] ?? "")
          : `${sorted.slice(0, -1).join(", ")}, and ${sorted.at(-1)}`
        : joinSpanishList(sorted.map(String));
      return language === "en"
        ? `${label} at C${joinedLocants}`
        : `${label} en C${joinedLocants}`;
    })
    .join(language === "en" ? "; " : "; ");
}

/** Preserve one boundary bond per nomenclatural occurrence, including groups
 * sharing a parent atom. Only the visual selection deduplicates atoms. */
function numberingPrefixAttachments(molecule: Molecule, parentMap: ReadonlyMap<number,number>, substituents: readonly NamedSubstituent[]) {
  return substituents.flatMap(substituent=>{
    const parent=[...parentMap].find(([,locant])=>locant===substituent.locant)?.[0];
    if(parent===undefined)return [];
    const members=new Set(substituent.atomIds);
    const roots=atomNeighbors(parent,molecule).filter(({atomId})=>members.has(atomId)&&!parentMap.has(atomId));
    return roots.length===1?[[parent,roots[0]!.atomId,substituent.locant] as [number,number,number]]:[];
  });
}

function reverseAtomLocants(locants: number[], chainLength: number) {
  return locants.map(locant => chainLength + 1 - locant).sort((a,b) => a-b);
}

function reverseBondLocants(locants: number[], chainLength: number) {
  return locants.map(locant => chainLength - locant).sort((a,b) => a-b);
}

function carbonLocantsText(locants: number[]) {
  const normalized = normalizeLocants(locants);
  if (!normalized.length) return "sin localizador";
  return normalized.map((locant) => `C${locant}`).join(", ");
}

function alkaneParentName(length: number) {
  return alkaneRoots[length] ? `${alkaneRoots[length]}ano` : `cadena de ${length} carbonos`;
}

function multipleBondLocantsText(doubleLocants: number[], tripleLocants: number[]) {
  const parts = [
    doubleLocants.length
      ? `C=C en ${carbonLocantsText(doubleLocants)}`
      : "",
    tripleLocants.length
      ? `C≡C en ${carbonLocantsText(tripleLocants)}`
      : "",
  ].filter(Boolean);
  return joinSpanishList(parts);
}

function multipleUnsaturationReasoningText(molecule: Molecule, analysis: Analysis, language: AppLanguage) {
  if (analysis.family === "aromatic") {
    const elementNames: Record<string, { es: string; en: string }> = {
      C: { es: "carbono", en: "carbon" }, N: { es: "nitrógeno", en: "nitrogen" },
      O: { es: "oxígeno", en: "oxygen" }, S: { es: "azufre", en: "sulfur" },
      P: { es: "fósforo", en: "phosphorus" },
    };
    const atoms = analysis.mainChain.map((id, index) => ({
      atom: molecule.atoms.find((item) => item.id === id),
      locant: analysis.numberedAtoms.get(id) ?? index + 1,
    })).filter((item): item is { atom: CarbonAtom; locant: number } => Boolean(item.atom));
    const composition = new Map<string, number>();
    for (const { atom } of atoms) {
      const element = atom.element ?? "C";
      composition.set(element, (composition.get(element) ?? 0) + 1);
    }
    const english = language === "en";
    const parts = [...composition].map(([element, count]) => {
      const label = elementNames[element]?.[language] ?? element;
      const positions = atoms.filter((item) => (item.atom.element ?? "C") === element);
      const position = element === "C" ? "" : english
        ? ` at ${positions.map((item) => `position ${item.locant}`).join(", ")}`
        : ` en ${positions.map((item) => `la posición ${item.locant}`).join(", ")}`;
      return english ? `${count} ${label}${element === "C" ? "" : " atom"}${count === 1 && element === "C" ? "" : count === 1 && element !== "C" ? "" : "s"}${position}`
        : `${count} ${label}${count === 1 ? "" : "s"}${position}`;
    });
    return english
      ? `The aromatic parent ring has ${atoms.length} positions: ${parts.join(" and ")}. Its π system is delocalized, so this explanation assigns no individual double-bond positions.`
      : `El anillo aromático progenitor tiene ${atoms.length} posiciones: ${joinSpanishList(parts)}. Su sistema π está deslocalizado, por lo que esta explicación no asigna localizadores a enlaces dobles individuales.`;
  }
  const groups = [
    {
      locants: analysis.doubleBondLocants,
      plural: "dobles enlaces",
      singular: "doble enlace",
      symbol: "=",
    },
    {
      locants: analysis.tripleBondLocants,
      plural: "enlaces triples",
      singular: "enlace triple",
      symbol: "≡",
    },
  ];
  return groups.filter(({ locants }) => locants.length > 0).map(({ locants, plural, singular, symbol }) => {
    const atomAtLocant = new Map(analysis.mainChain.map((id, index) => [analysis.numberedAtoms.get(id) ?? index + 1, id]));
    const cyclic = analysis.family === "cycloalkane";
    const order = symbol === "=" ? 2 : 3;
    const bonds = locants.map((locant) => {
      const nextLocant = cyclic ? locant % analysis.mainChain.length + 1 : locant + 1;
      const left = atomAtLocant.get(locant), right = atomAtLocant.get(nextLocant);
      const bond = left === undefined || right === undefined ? undefined
        : molecule.bonds.find(([a, b]) => a === left && b === right || a === right && b === left);
      if (!bond || (bond[2] ?? 1) !== order) return `${language === "en" ? "bond" : "enlace"} ${locant}`;
      const leftElement = molecule.atoms.find((atom) => atom.id === left)?.element ?? "C";
      const rightElement = molecule.atoms.find((atom) => atom.id === right)?.element ?? "C";
      return `${leftElement}${locant}${symbol}${rightElement}${nextLocant}`;
    });
    const bondList = language === "en" ? bonds.join(", ") : joinSpanishList(bonds);
    const bondType = uiText(language, locants.length === 1 ? singular : plural);
    if (locants.length === 1) {
      return uiText(language, "El progenitor tiene un {bondType} en {bondList}.")
        .replace("{bondType}", bondType)
        .replace("{bondList}", bondList);
    }
    const multiplier = simplePrefixes[locants.length] ?? String(locants.length);
    const count = uiText(language, spanishCardinal(locants.length));
    return uiText(language, "El multiplicador {multiplier}- significa {count} {bondType} en {bondList}.")
      .replace("{multiplier}", multiplier)
      .replace("{count}", count)
      .replace("{bondType}", bondType)
      .replace("{bondList}", bondList);
  }).join(" ");
}

function unsaturationOverviewText(analysis: Analysis, contributions: UnsaturationNameContribution[], language: AppLanguage, marker?: string) {
  const bonds = [...new Map(contributions.map((item) => [item.semanticId, item])).values()];
  if (!bonds.length) return "";
  const en = language === "en";
  const subject = analysis.family === "cycloalkane" ? en ? "The ring" : "El anillo" : en ? "The parent chain" : "La cadena principal";
  const groups = (["double", "triple"] as const).flatMap((type) => {
    const items = bonds.filter((item) => item.bondType === type);
    if (!items.length) return [];
    const symbol = type === "double" ? "=" : "≡";
    const positions = items.map(({ locant }) => `C${locant}${symbol}C${analysis.family === "cycloalkane" ? locant % analysis.mainChain.length + 1 : locant + 1}`);
    const count = items.length === 1 ? en ? "one" : "un" : uiText(language, spanishCardinal(items.length));
    const kind = en ? `${type} bond${items.length === 1 ? "" : "s"}`
      : `enlace${items.length === 1 ? "" : "s"} ${type === "double" ? items.length === 1 ? "doble" : "dobles" : items.length === 1 ? "triple" : "triples"}`;
    const list = en ? positions.join(" and ") : joinSpanishList(positions);
    return [`${subject} ${en ? "contains" : "contiene"} ${count} ${kind} ${en ? "at" : "en"} ${list}.`];
  });
  if (marker) {
    const locants = bonds.map(({ locant }) => locant).join(",");
    const count = uiText(language, spanishCardinal(bonds.length));
    groups.push(en
      ? `Locants ${locants} indicate their positions; “${marker}” expresses ${count} C=C bonds.`
      : `Los localizadores ${locants} indican sus posiciones; «${marker}» expresa ${count} enlaces C=C.`);
  }
  return groups.join(" ");
}

function fusedMultipleBondLocationsText(
  system: FusedTricyclicSystem,
  language: AppLanguage,
) {
  const describe = (
    location: FusedTricyclicSystem["doubleBondLocations"][number],
    symbol: "=" | "≡",
  ) => {
    const citedLocant = location.compound
      ? `${location.lower}(${location.higher})`
      : String(location.lower);
    const label = language === "en" ? "locant" : "localizador";
    return `C${location.lower}${symbol}C${location.higher} (${label} ${citedLocant})`;
  };
  const parts = [
    ...system.doubleBondLocations.map((location) => describe(location, "=")),
    ...system.tripleBondLocations.map((location) => describe(location, "≡")),
  ];
  return language === "en" ? parts.join(" and ") : joinSpanishList(parts);
}

const spanishCardinals = [
  "cero",
  "un",
  "dos",
  "tres",
  "cuatro",
  "cinco",
  "seis",
  "siete",
  "ocho",
];

function spanishCardinal(count: number) {
  return spanishCardinals[count] ?? String(count);
}

function spanishStandaloneCardinal(count: number) {
  return count === 1 ? "uno" : spanishCardinal(count);
}

function substituentNoun(name: string) {
  return name.endsWith("il") ? `${name}o` : name;
}

function multiplicativeSubstituentName(name: string, count: number) {
  const isComplex = /[0-9(),]/.test(name);
  const prefix = isComplex ? complexPrefixes[count] : simplePrefixes[count];
  if (!prefix) return `${count} × ${name}`;
  return isComplex ? `${prefix}(${name})` : `${prefix}${name}`;
}

function naturalLocalizedSubstituent(name: string, locants: number[]) {
  const sortedLocants = [...locants].sort((left, right) => left - right);
  const noun = substituentNoun(name);
  if (sortedLocants.length === 1) {
    return `un ${noun} en C${sortedLocants[0]}`;
  }

  const locationCounts = new Map<number, number>();
  sortedLocants.forEach((locant) => {
    locationCounts.set(locant, (locationCounts.get(locant) ?? 0) + 1);
  });
  const locations = [...locationCounts.entries()];
  const multiplicativeName = multiplicativeSubstituentName(name, sortedLocants.length);
  const lead = `${spanishCardinal(sortedLocants.length)} grupos ${noun}`;

  if (locations.length === 1) {
    return `${lead} en C${locations[0][0]} (${multiplicativeName})`;
  }
  if (locations.every(([, count]) => count === 1)) {
    return `${lead} en ${joinSpanishList(locations.map(([locant]) => `C${locant}`))} (${multiplicativeName})`;
  }

  const distribution = locations.map(([locant, count]) =>
    `${spanishStandaloneCardinal(count)} en C${locant}`);
  return `${lead}: ${joinSpanishList(distribution)} (${multiplicativeName})`;
}

function extractComplexAlkylSubstituents(sourceName?: string | null) {
  if (!sourceName) return [];
  return [...sourceName.toLocaleLowerCase("es").matchAll(/\(([^()]+)\)/g)]
    .map((match) => match[1].replace(/\s+/g, ""))
    .filter((name) =>
      /\d/.test(name)
      && /(?:metil|etil|propil|butil|pentil|hexil|heptil|octil)$/.test(name)
      && !/(?:oxo|hidroxi|amino|fluoro|cloro|bromo|yodo)/.test(name));
}

function buildLocalizedSubstituentGroups(
  analysis: Analysis,
  enabledAliasSet: ReadonlySet<string>,
) {
  const groups = new Map<string, { name: string; sortName: string; locants: number[]; complex: boolean }>();
  analysis.substituents.forEach((substituent) => {
    const resolved = resolveSubstituentNaming(substituent, enabledAliasSet);
    const key = `${resolved.sortName}:${resolved.name}`;
    const current = groups.get(key) ?? {
      name: resolved.name,
      sortName: resolved.sortName,
      complex: Boolean(resolved.complex),
      locants: [],
    };
    current.locants.push(substituent.locant);
    groups.set(key, current);
  });
  return groups;
}

/** The existing formatters supply both citation order and external multipliers.
 * Written spans take precedence when a selected profile uses another spelling.
 * This adapter neither alphabetizes names independently nor selects atom locants. */
function alphabeticalReasoningPresentation(
  sourceGroups: readonly { name: string; locants: readonly number[]; complex: boolean }[],
  language: AppLanguage,
  displayedName: string,
) {
  const occurrences = sourceGroups.flatMap(group => group.locants.map(locant => ({
    locant, name: group.name, systematicName: group.name, complex: group.complex,
    sortName: stripForAlphabetizing(group.name), atomIds: [] as number[],
  })));
  const format = (items: typeof occurrences) => language === "es"
    ? formatSubstituentGroups(items) : nameSubstituents(items);
  const orderedPrefixes = format(occurrences);
  const groups = sourceGroups.map(group => {
    const name = language === "es" ? group.name : englishStructuralSubstituentName(group.name);
    const written = format(occurrences.filter(item => item.name === group.name && item.complex === group.complex))[0];
    const citedPrefix = written.replace(/^\d+(?:,\d+)*-/, "");
    const embeddedName = group.complex ? `(${name})` : name;
    const multiplier = citedPrefix.endsWith(embeddedName) ? citedPrefix.slice(0, -embeddedName.length) : "";
    const escaped = citedPrefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const spans = [...displayedName.matchAll(new RegExp(`(?:^|-)(\\d+(?:,\\d+)*)-${escaped}`, "g"))]
      .filter(match => {
        // Read only this proven group's top-level prefix. Internal locants of
        // another complex substituent are not parent-chain positions.
        const depth = [...displayedName.slice(0, match.index)]
          .reduce((value, char) => value + (char === "(" ? 1 : char === ")" ? -1 : 0), 0);
        return depth === 0 && match[1].split(",").length === group.locants.length;
      });
    const span = spans.length === 1 ? spans[0] : undefined;
    const exact = span?.index ?? displayedName.indexOf(written);
    const unlocanted = displayedName.startsWith(citedPrefix) ? 0 : -1;
    return {
      sourceName: group.name, name, complex: group.complex,
      locants: span ? span[1].split(",").map(Number) : group.locants, citedPrefix, multiplier,
      comparisonName: historicalPrefixKey(name).normalize("NFD").replace(/[\u0300-\u036f]/g, ""),
      engineIndex: orderedPrefixes.indexOf(written), start: exact >= 0 ? exact : unlocanted,
    };
  });
  const allWritten = groups.every(group => group.start >= 0);
  groups.sort((left, right) => allWritten ? left.start - right.start : left.engineIndex - right.engineIndex);
  return describeAlphabeticalOrder(groups, language);
}

function hasImplicitAcyclicAldehydeLocant(analysis: Analysis) {
  return analysis.family === "acyclic"
    && analysis.primaryFunctionalGroup === "aldehyde"
    && analysis.functionalGroups.filter((group) => group.kind === "aldehyde").length === 1
    && /al$/i.test(analysis.chainName);
}

function unsaturatedSubstituentBonds(molecule: Molecule, analysis: Analysis) {
  const aromaticAtoms = new Set(molecule.rings?.filter((ring) => ring.kind === "aromatic")
    .flatMap((ring) => ring.atomIds) ?? []);
  return analysis.substituents.flatMap((item) => {
    const atomIds = new Set(item.atomIds);
    return molecule.bonds.flatMap(([a, b, order = 1]) => {
      if (order < 2 || !atomIds.has(a) || !atomIds.has(b)
        || aromaticAtoms.has(a) || aromaticAtoms.has(b)) return [];
      const atomA = molecule.atoms.find((atom) => atom.id === a);
      const atomB = molecule.atoms.find((atom) => atom.id === b);
      return atomA?.element === "C" && atomB?.element === "C" ? [{ item, order }] : [];
    });
  });
}

function unsaturatedSubstituentReasoning(molecule: Molecule, analysis: Analysis, language: AppLanguage) {
  const unsaturatedBonds = unsaturatedSubstituentBonds(molecule, analysis);
  if (!unsaturatedBonds.length) return "";
  const parentName = language === "en"
    ? translateSpanishIupacToOpsin(analysis.chainName) || analysis.chainName
    : analysis.chainName;
  const bondTypes = [...new Set(unsaturatedBonds.map(({ order }) => order === 3 ? "triple" : "double"))];
  const bondText = bondTypes.map((type) => {
    const count = unsaturatedBonds.filter(({ order }) => (order === 3 ? "triple" : "double") === type).length;
    if (language === "en") return type === "triple"
      ? count === 1 ? "the C≡C triple bond" : `the ${count} C≡C triple bonds`
      : count === 1 ? "the C=C double bond" : `the ${count} C=C double bonds`;
    return type === "triple"
      ? count === 1 ? "el enlace triple C≡C" : `los ${count} enlaces triples C≡C`
      : count === 1 ? "el enlace doble C=C" : `los ${count} enlaces dobles C=C`;
  }).join(language === "en" ? " and " : " y ");
  const groupText = bondTypes.length === 1
    ? language === "en"
      ? bondTypes[0] === "triple" ? "the ethynyl substituent" : "the ethenyl substituent"
      : bondTypes[0] === "triple" ? "sustituyente etinilo" : "sustituyente etenilo"
    : language === "en" ? "the unsaturated substituents" : "sustituyentes insaturados";
  const groupRelation = language === "en" ? `belongs to ${groupText}`
    : `pertenece ${bondTypes.length === 1 ? "al" : "a los"} ${groupText}`;
  const saturatedEnding = language === "en" ? /ane$/i : /ano$/i;
  if (!analysis.primaryFunctionalGroup && saturatedEnding.test(parentName)) {
    const parentEnding = language === "en" ? "-ane" : "-ano";
    const alternativeEnding = language === "en"
      ? bondTypes.includes("triple") ? "-yne" : "-ene"
      : bondTypes.includes("triple") ? "-ino" : "-eno";
    return language === "en"
      ? `${bondText} ${groupRelation}, which lies outside the selected parent chain. Therefore, ${parentName} retains ${parentEnding}, not ${alternativeEnding}.`
      : `${bondText} ${groupRelation}, que queda fuera de la cadena principal seleccionada. Por eso, ${parentName} conserva ${parentEnding}, no ${alternativeEnding}.`;
  }
  return language === "en"
    ? `${bondText} ${groupRelation} and lies outside the selected parent chain, so it does not contribute a parent-chain unsaturation suffix.`
    : `${bondText} ${groupRelation} y queda fuera de la cadena principal seleccionada, por lo que no aporta una terminación de insaturación al padre.`;
}

function unsaturatedSubstituentIdentityReasoning(molecule: Molecule, analysis: Analysis, language: AppLanguage) {
  const substituents = [...new Set(unsaturatedSubstituentBonds(molecule, analysis).map(({ item }) => item))];
  if (!substituents.length) return "";
  const parent = language === "en" ? translateSpanishIupacToOpsin(analysis.chainName) || analysis.chainName : analysis.chainName;
  const arylOrigin = aromaticFunctionalChainReasoning(molecule, analysis, language)?.substituent;
  const items = substituents.map((item) => {
    const name = language === "en" ? translateSpanishIupacToOpsin(item.name) || item.name : `${item.name}o`;
    return language === "en"
      ? `an ${name} group attached at C${item.locant} of ${parent}`
      : `un grupo ${name} unido al carbono ${item.locant} del ${parent}`;
  });
  return language === "en"
    ? [`With the parent chain selected, the name identifies ${items.join(" and ")}.`, arylOrigin].filter(Boolean).join(" ")
    : [`Con la cadena principal ya seleccionada, se identifica ${joinSpanishList(items)}.`, arylOrigin].filter(Boolean).join(" ");
}

function principalLocantOccurrences(analysis:Analysis) {
  return analysis.functionalGroups.filter(group=>group.kind===analysis.primaryFunctionalGroup)
    .flatMap(group=>{
      const locant=locantForGroup(group,analysis.mainChain);
      return locant===undefined?[]:[locant];
    }).sort((a,b)=>a-b);
}

/** Compare the two directions of the selected parent; never select a new parent. */
function selectedParentNumberingReasoning(analysis: Analysis, language: "es" | "en") {
  const en = language === "en";
  const size = analysis.mainChain.length;
  const primary=principalLocantOccurrences(analysis);
  const ring = analysis.family === "cycloalkane";
  // A single suffix-bearing ring atom fixes C1; reverse only the sense around it.
  if (analysis.family !== "acyclic" && !(ring && primary.length === 1 && primary[0] === 1)) return;
  const reverseAtom = (locant: number) => ring ? locant === 1 ? 1 : size + 2 - locant : size + 1 - locant;
  const reverseAtoms = (locants: number[]) => locants.map(reverseAtom).sort((a,b)=>a-b);
  const reverseBonds = (locants: number[]) => normalizeLocants(locants.map((locant) => {
    if (!ring) return size - locant;
    const ends = [reverseAtom(locant), reverseAtom(locant % size + 1)];
    return ends.includes(1) && ends.includes(size) ? size : Math.min(...ends);
  }));
  const lead = ring
    ? en ? "The suffix-bearing ring carbon is C1. Both directions around the ring retain that position; multiple bonds are compared next, before substituents."
      : "El carbono del anillo que porta la función de sufijo es C1. Ambos sentidos conservan esa posición; después se comparan los enlaces múltiples, antes que los sustituyentes."
    : en ? "The two ends of the selected chain are compared: first the principal suffix group, then multiple bonds, then substituents."
      : "Se comparan los extremos de la cadena seleccionada: primero la función principal de sufijo, después los enlaces múltiples y por último los sustituyentes.";
  const multiple = normalizeLocants([...analysis.doubleBondLocants, ...analysis.tripleBondLocants]);
  const reverseMultiple = normalizeLocants([...reverseBonds(analysis.doubleBondLocants), ...reverseBonds(analysis.tripleBondLocants)]);
  const substituents = analysis.substituents.map(item=>item.locant).sort((a,b)=>a-b);
  const criteria = [
    { label: en ? "principal group" : "función principal", selected: primary, reverse: reverseAtoms(primary) },
    { label: en ? "multiple bonds" : "enlaces múltiples", selected: multiple, reverse: reverseMultiple },
    { label: en ? "double bonds" : "dobles enlaces", selected: normalizeLocants(analysis.doubleBondLocants), reverse: reverseBonds(analysis.doubleBondLocants) },
    { label: en ? "substituents" : "sustituyentes", selected: substituents, reverse: reverseAtoms(substituents) },
  ];
  const decision = criteria.find((item) => item.selected.length && compareNumberLists(item.selected, item.reverse) !== 0);
  if (!decision) return `${lead} ${en ? "Both directions give the same locant sets." : "Ambos sentidos dan los mismos conjuntos de localizadores."}`;
  const selected = decision.selected.join(", "), reversed = decision.reverse.join(", ");
  const assignedSubstituents = analysis.substituents.map((item) =>
    `${en ? translateSpanishIupacToOpsin(item.name) || item.name : item.name} ${en ? "at" : "en"} C${item.locant}`);
  const substituentResult = assignedSubstituents.length
    ? en ? ` With this orientation, the substituents are ${assignedSubstituents.join(", ")}.${decision === criteria[3] ? "" : " Their locants do not override the higher-priority decision."}`
      : ` Con esta orientación, los sustituyentes son ${assignedSubstituents.join(", ")}.${decision === criteria[3] ? "" : " Sus localizadores no modifican la decisión de mayor prioridad."}`
    : "";
  return `${lead} ${en
    ? `The locants for the ${decision.label} resolve the orientation: ${selected} are lower than ${reversed} in the opposite direction. The first point of difference determines the chosen direction.`
    : `El criterio de ${decision.label} resuelve la orientación: los localizadores ${selected} son menores que ${reversed} en el sentido opuesto. El primer punto de diferencia determina el sentido elegido.`}${substituentResult}`;
}

function legacyCyclicKetoneLinkingVowelExplanation(analysis: Analysis, displayedName: string, language: "es" | "en") {
  const count = analysis.doubleBondLocants.length;
  const marker = count === 2 ? "dien" : count === 3 ? "trien" : undefined;
  const root = alkaneRoots[analysis.mainChain.length];
  if (analysis.family !== "cycloalkane" || analysis.primaryFunctionalGroup !== "ketone"
    || !marker || !root || analysis.tripleBondLocants.length) return;
  const radical = `${language === "en" ? "cyclo" : "ciclo"}${root}`;
  const locants = analysis.doubleBondLocants.join(",");
  const suffix = language === "en" ? "one" : "ona";
  const escaped = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (!new RegExp(`(?:^|-)${escaped(locants)}-${escaped(radical)}a${marker}${suffix}$`, "i").test(displayedName)) return;
  const writtenStem = `${radical}a`;
  return language === "en"
    ? `The parent ring contains ${analysis.mainChain.length} carbons. In this historical name, the stem “${radical}” appears as “${writtenStem}” with a connecting vowel before “${marker}”.`
    : `El anillo principal contiene ${analysis.mainChain.length} carbonos. En este nombre histórico, el radical «${radical}» aparece como «${writtenStem}» mediante una vocal de enlace antes de «${marker}».`;
}

function legacyStructuralReasoningText(
  molecule: Molecule,
  analysis: Analysis,
  displayedName: string,
  role: "parent" | "numbering" | "substituent" | "unsaturation",
  language: "es" | "en",
) {
  const isEnglish = language === "en";
  const ring = analysis.family === "cycloalkane";
  const bonds = [
    ...analysis.doubleBondLocants.map((locant) => `C${locant}=C${locant + 1}`),
    ...analysis.tripleBondLocants.map((locant) => `C${locant}≡C${locant + 1}`),
  ];
  const functionalLocants = analysis.primaryFunctionalGroup
    ? analysis.functionalGroups
      .filter((group) => group.kind === analysis.primaryFunctionalGroup)
      .flatMap((group) => group.carbonIds.map((atomId) => analysis.numberedAtoms.get(atomId)))
      .filter((locant): locant is number => locant !== undefined)
    : [];
  const englishFunctionalLabels: Record<FunctionalGroupKind, string> = {
    halogen: "halide", alcohol: "alcohol", ether: "ether", aldehyde: "aldehyde", ketone: "ketone",
    carboxylicAcid: "carboxylic acid", ester: "ester", amine: "amine", amide: "amide", nitrile: "nitrile", nitro: "nitro",
  };
  const groupDescription = analysis.primaryFunctionalGroup
    ? isEnglish ? englishFunctionalLabels[analysis.primaryFunctionalGroup]
      : functionalGroupLabels[analysis.primaryFunctionalGroup].toLocaleLowerCase("es")
    : isEnglish ? "principal functional group" : "grupo funcional principal";
  const parentKind = isEnglish ? ring ? "cyclic parent ring" : "parent chain" : ring ? "anillo cíclico progenitor" : "cadena principal";
  const locantText = (values: number[]) => values.length ? values.join(", ") : (isEnglish ? "none" : "ninguno");
  if (role === "parent") {
    if (analysis.family === "aromatic") {
      const parentName = isEnglish ? translateSpanishIupacForDisplay(analysis.chainName) : analysis.chainName;
      const retainedBenzene = analysis.chainName === "benceno";
      return isEnglish
        ? `In the 1979 Legacy profile, the aromatic ring of ${analysis.mainChain.length} carbons is the parent. Its ${retainedBenzene ? "retained " : ""}parent name is “${parentName}”, and the ring determines its numbering. The resulting name is ${displayedName}.`
        : `En el perfil Legacy de 1979, el anillo aromático de ${analysis.mainChain.length} carbonos es el padre. Su nombre${retainedBenzene ? " retenido" : ""} es «${parentName}» y el anillo determina su numeración. El nombre resultante es ${displayedName}.`;
    }
    const linkingVowelExplanation = legacyCyclicKetoneLinkingVowelExplanation(analysis, displayedName, language);
    if (linkingVowelExplanation) return linkingVowelExplanation;
    const ringKetoneLocants = ring ? analysis.functionalGroups
      .filter((group) => group.kind === "ketone" && group.carbonIds.some((id) => analysis.mainChain.includes(id)))
      .flatMap((group) => group.carbonIds.map((id) => analysis.numberedAtoms.get(id)))
      .filter((locant): locant is number => locant !== undefined) : [];
    const structure = `${analysis.mainChain.length} ${isEnglish ? "carbon" : "carbono"}${analysis.mainChain.length === 1 ? "" : "s"}`;
    const ringCarbonyl = ringKetoneLocants.length
      ? isEnglish ? ` The ring carbonyl is at C${locantText(ringKetoneLocants)}.` : ` El carbonilo forma parte del anillo y está en C${locantText(ringKetoneLocants)}.`
      : "";
    const unsaturation = bonds.length
      ? isEnglish ? ` Parent multiple bonds are ${bonds.join(" and ")}.` : ` Los enlaces múltiples del padre son ${bonds.join(" y ")}.`
      : "";
    const functionText = functionalLocants.length
      ? isEnglish ? ` The principal ${groupDescription} is at C${locantText(functionalLocants)}.` : ` La función principal (${groupDescription}) está en C${locantText(functionalLocants)}.`
      : "";
    const historicalSelection = !ring && bonds.length && !analysis.primaryFunctionalGroup
      ? isEnglish ? " In the 1979 profile, the chain with the greatest number of multiple bonds is preferred before chain length is considered."
        : " En el perfil de 1979, se prioriza la cadena con más enlaces múltiples y después se considera su longitud."
      : "";
    const presentation = deriveLegacyParentNamePresentation(analysis, displayedName, language);
    const root = alkaneRoots[analysis.mainChain.length] ?? "";
    const numericalRoot = presentation?.numericalRoot ?? (isEnglish ? englishIupacRoot(root) : root);
    const chainFragment = presentation?.saturatedFragment ?? presentation?.parent?.text;
    const morphology = isEnglish
      ? ` Its numerical root is “${numericalRoot}-”.${chainFragment ? ` The ${presentation?.saturatedFragment ? "saturated " : ""}chain fragment is “${chainFragment}-”.` : ""}${presentation?.functionalComponent ? ` The complete functional component is “${presentation.functionalComponent}”.` : ""}`
      : ` La raíz numérica es «${numericalRoot}-».${chainFragment ? ` El fragmento de cadena${presentation?.saturatedFragment ? " saturada" : ""} es «${chainFragment}-».` : ""}${presentation?.functionalComponent ? ` El componente funcional completo es «${presentation.functionalComponent}».` : ""}`;
    const polyeneMorphology = !ring && analysis.family === "acyclic" && !analysis.primaryFunctionalGroup
      && analysis.doubleBondLocants.length >= 2 && !analysis.tripleBondLocants.length
      && simplePrefixes[analysis.doubleBondLocants.length]
      ? isEnglish
        ? ` The reference alkane is ${numericalRoot}ane. A-3.1 replaces “ane” with “a${simplePrefixes[analysis.doubleBondLocants.length]}ene”; all double-bond locants precede the parent in the historical name.`
        : ` El alcano de referencia es ${numericalRoot}ano. A-3.1 sustituye «ano» por «a${simplePrefixes[analysis.doubleBondLocants.length]}eno»; todos los localizadores de dobles enlaces preceden al padre en el nombre histórico.`
      : "";
    return isEnglish
      ? `In the 1979 Legacy profile, the parent is a ${parentKind} of ${structure}.${morphology}${polyeneMorphology}${ringCarbonyl}${functionText}${unsaturation}${historicalSelection} The resulting name is ${displayedName}.`
      : `En el perfil Legacy de 1979, el padre es ${ring ? "el" : "la"} ${parentKind} de ${structure}.${morphology}${polyeneMorphology}${ringCarbonyl}${functionText}${unsaturation}${historicalSelection} El nombre resultante es ${displayedName}.`;
  }
  if (role === "numbering") {
    if (analysis.family === "aromatic") {
      const positions = analysis.substituents.map(item => `${isEnglish ? translateSpanishIupacForDisplay(item.name) : item.name} ${isEnglish ? "at" : "en"} C${item.locant}`);
      const principal = functionalLocants.length
        ? isEnglish ? ` The principal ${groupDescription} has locants ${locantText(functionalLocants)}.` : ` La función principal (${groupDescription}) tiene los localizadores ${locantText(functionalLocants)}.` : "";
      return isEnglish
        ? `The starting positions and both directions of the selected aromatic ring are compared: first the suffix group, then the lowest prefix locants, then the alphabetical order of the prefixes in this language (C-15.11).${principal}${positions.length ? ` The selected numbering places ${positions.join("; ")}.` : ""} The written name is ${displayedName}.`
        : `Se comparan las posiciones iniciales y ambos sentidos del anillo aromático seleccionado: primero la función de sufijo, después los menores localizadores de prefijos y, en caso de empate, el orden alfabético de los prefijos en este idioma (C-15.11).${principal}${positions.length ? ` La numeración seleccionada sitúa ${positions.join("; ")}.` : ""} El nombre escrito es ${displayedName}.`;
    }
    const comparison = selectedParentNumberingReasoning(analysis, language);
    if (comparison) return comparison;
    const functional = functionalLocants.length ? `${groupDescription} C${locantText(functionalLocants)}` : "";
    const multipleBonds = bonds.length ? bonds.join(", ") : "";
    const substituentLocants = analysis.substituents.map((item) => item.locant).sort((a, b) => a - b);
    const details = [functional, multipleBonds, substituentLocants.length ? `${isEnglish ? "substituents" : "sustituyentes"} C${locantText(substituentLocants)}` : ""].filter(Boolean).join(isEnglish ? "; " : "; ");
    return isEnglish
      ? `The 1979 Legacy name uses these locants: ${details || "no locanted groups"}. Its written form is ${displayedName}.`
      : `El nombre Legacy de 1979 usa estos localizadores: ${details || "no hay grupos con localizador"}. Su forma escrita es ${displayedName}.`;
  }
  if (role === "substituent") {
    const items = analysis.substituents.map((item) => `${isEnglish ? translateSpanishIupacToOpsin(item.name) || item.name : item.name} ${isEnglish ? "at" : "en"} C${item.locant}`);
    return items.length
      ? isEnglish ? `The parent has these substituents: ${items.join(", ")}.`
        : `El padre tiene estos sustituyentes: ${items.join(", ")}.`
      : isEnglish ? "No carbon substituents are added to the selected parent."
        : "No se añaden sustituyentes de carbono al padre seleccionado.";
  }
  const substituentUnsaturation = unsaturatedSubstituentReasoning(molecule, analysis, language);
  if (!bonds.length && substituentUnsaturation) return substituentUnsaturation;
  return bonds.length
    ? isEnglish ? `The selected parent's multiple bonds are ${bonds.join(" and ")}; their locants are carried into ${displayedName}.`
      : `Los enlaces múltiples del padre seleccionado son ${bonds.join(" y ")}; sus localizadores aparecen en ${displayedName}.`
    : isEnglish ? "No multiple bond lies in the selected parent."
      : "El padre seleccionado no contiene enlaces múltiples.";
}

const cipElementNames: Record<number, [string, string]> = { 1: ["hidrógeno", "hydrogen"], 6: ["carbono", "carbon"],
  7: ["nitrógeno", "nitrogen"], 8: ["oxígeno", "oxygen"], 9: ["flúor", "fluorine"],
  16: ["azufre", "sulfur"], 17: ["cloro", "chlorine"], 35: ["bromo", "bromine"], 53: ["yodo", "iodine"] };

export function buildIupacReasoningSteps(
  molecule: Molecule,
  analysis: Analysis,
  enabledAliases: readonly string[] = [],
  sourceName?: string | null,
  presentation: ReasoningPresentation = {},
): IupacReasoningStep[] {
  const cyclicSteps = cyclicParent1979Reasoning(analysis, "es");
  if (cyclicSteps) return cyclicSteps;
  const saturatedSteps = saturatedFused1979Reasoning(analysis, "es");
  if (saturatedSteps) return saturatedSteps;
  if (analysis.retainedFused) return retainedFusedReasoning(analysis.retainedFused, "es", analysis.functionalGroups);
  if (heterocycleRing(molecule) && localNamerCannotSafelyName(molecule, analysis)) return [];
  if (analysis.steroidSystem?.constitutionNameEs) {
    const tetrahedralDescriptors = getMainChainTetrahedralDescriptors(molecule, analysis.mainChain);
    const stereoExplanation = tetrahedralDescriptors.length
      ? `OpenChemLib conserva las configuraciones CIP ${tetrahedralDescriptors.map((descriptor) => `${descriptor.locant}${descriptor.configuration}`).join(", ")} recibidas en la estructura; no se deducen de la orientación 2D.`
      : "No se han asignado configuraciones α/β ni R/S, por lo que no se identifica inequívocamente un estereoisómero concreto.";
    return [
      {
        number: "01", title: "Núcleo esteroideo",
        explanation: "Cuatro anillos fusionados 6-6-6-5 forman el núcleo de gonano, con 17 carbonos y conectividad esteroidea comprobada.",
      },
      {
        number: "02", title: "Numeración esteroidea",
        explanation: "La numeración convencional C1–C17 identifica las uniones A/B (C5 y C10), B/C (C8 y C9) y C/D (C13 y C14), sin depender de los IDs del editor.",
      },
      {
        number: "03", title: "Metilos angulares",
        explanation: "Los metilos unidos a C13 y C10 corresponden a C18 y C19. El esqueleto hidrocarbonado se nombra como androstano.",
      },
      {
        number: "04", title: "Insaturación y funciones",
        explanation: "Se identifica C4=C5, una cetona en C3 como función principal y un hidroxilo en C17 como prefijo hidroxi-.",
      },
      {
        number: "05", title: tetrahedralDescriptors.length ? "Nombre y estereoquímica" : "Nombre constitucional",
        explanation: `El nombre constitucional es ${analysis.name}. ${stereoExplanation}`,
      },
    ];
  }
  if (analysis.fusedTetracyclic) {
    const system = analysis.fusedTetracyclic;
    const secondaryBridgeText = system.secondaryBridges
      .map((bridge) => `longitud 0 en ${bridge.attachmentLocants.join(",")}`)
      .join(" y ");
    const alkylText = [...system.substituents]
      .sort((left, right) => left.locant - right.locant || left.name.localeCompare(right.name, "es"))
      .map((substituent) => `${substituent.name} en C${substituent.locant}`)
      .join(", ");
    const doubleBondText = system.doubleBondLocations
      .map((location) => location.compound ? `${location.lower}(${location.higher})` : String(location.lower))
      .join(",");
    const tripleBondText = system.tripleBondLocations
      .map((location) => location.compound ? `${location.lower}(${location.higher})` : String(location.lower))
      .join(",");
    const unsaturationText = [
      doubleBondText ? `dobles enlaces en ${doubleBondText}` : "",
      tripleBondText ? `triples enlaces en ${tripleBondText}` : "",
    ].filter(Boolean).join(" y ");
    const primaryFunctionalLocants = system.functionalGroups
      .filter((group) => group.kind === system.primaryFunctionalGroup)
      .map((group) => group.locant)
      .sort((left, right) => left - right);
    const hydroxyLocants = system.functionalGroups
      .filter((group) => group.kind === "alcohol" && system.primaryFunctionalGroup === "ketone")
      .map((group) => group.locant)
      .sort((left, right) => left - right);
    const functionalText = system.primaryFunctionalGroup === "ketone"
      ? `cetona en ${carbonLocantsText(primaryFunctionalLocants)}${hydroxyLocants.length ? ` e hidroxi en ${carbonLocantsText(hydroxyLocants)}` : ""}`
      : system.primaryFunctionalGroup === "alcohol"
        ? `alcohol en ${carbonLocantsText(primaryFunctionalLocants)}`
        : "";
    return [
      {
        number: "01",
        title: "Sistema tetracíclico fusionado",
        explanation: `El grafo de fusiones forma la cadena A–B–C–D con anillos ${system.ringSizes.join("-")} y ${system.independentCycleCount} ciclos independientes.`,
      },
      {
        number: "02", title: "Anillo y puente principales",
        explanation: system.mainBridge
          ? `El anillo principal contiene ${system.mainRing.length} átomos. El puente principal de longitud cero lo divide en recorridos de ${system.mainRingBranches[0].length} y ${system.mainRingBranches[1].length} átomos, con la máxima simetría admisible.`
          : "La topología se reconoce, pero no se ha validado un anillo y puente principales para nombrarla.",
      },
      {
        number: "03", title: "Puentes secundarios y descriptor",
        explanation: system.vonBaeyerDescriptor
          ? `Los dos puentes secundarios independientes se ordenan por sus menores pares de localizadores (${secondaryBridgeText}); el descriptor se incorpora como tetraciclo${system.vonBaeyerDescriptor}.`
          : "No se emite un descriptor von Baeyer cuando la selección de puentes no es inequívoca.",
      },
      {
        number: "04", title: system.systematicName ? "Insaturaciones, sustituyentes y nombre" : "Alcance de esta etapa",
        explanation: system.systematicName
          ? `Las numeraciones von Baeyer equivalentes minimizan primero los localizadores de la función principal, después los de insaturación y finalmente los prefijos${functionalText ? `; se identifica ${functionalText}` : ""}${unsaturationText ? `; también ${unsaturationText}` : ""}${alkylText ? `; además, ${alkylText}` : ""}. Con ${system.atomIds.length} carbonos en el padre, el nombre resultante es ${system.systematicName}.`
          : "El núcleo y sus candidatos de numeración se conservan, pero no se nombra porque contiene grupos funcionales o una combinación fuera del alcance de esta etapa.",
      },
    ];
  }
  if (analysis.fusedTricyclic) {
    const system = analysis.fusedTricyclic;
    const primaryLocants = system.functionalGroups
      .filter((group) => group.kind === system.primaryFunctionalGroup)
      .map((group) => group.locant)
      .sort((left, right) => left - right);
    const hydroxyLocants = system.functionalGroups
      .filter((group) => group.kind === "alcohol" && system.primaryFunctionalGroup === "ketone")
      .map((group) => group.locant)
      .sort((left, right) => left - right);
    const functionalSummary = system.primaryFunctionalGroup === "ketone"
      ? `cetona en ${carbonLocantsText(primaryLocants)}${hydroxyLocants.length ? ` e hidroxi en ${carbonLocantsText(hydroxyLocants)}` : ""}`
      : system.primaryFunctionalGroup === "alcohol"
        ? `alcohol en ${carbonLocantsText(primaryLocants)}`
        : "";
    const alkylSummary = [...system.substituents]
      .sort((left, right) => left.locant - right.locant || left.name.localeCompare(right.name, "es"))
      .map((substituent) => `${substituent.name} en C${substituent.locant}`)
      .join(", ");
    return [
      {
        number: "01",
        title: "Sistema tricíclico fusionado",
        explanation: `El grafo contiene tres anillos ${system.ringSizes.join("-")} unidos por dos enlaces de fusión; la disposición respecto del anillo central es ${system.topology === "linear" ? "lineal" : "angular"}.`,
      },
      {
        number: "02", title: "Anillo y puente principales",
        explanation: `El anillo principal contiene ${system.mainRing.length} átomos. El puente principal de longitud ${system.mainBridge.length} lo divide en recorridos de ${system.mainRingBranches[0].length} y ${system.mainRingBranches[1].length} átomos.`,
      },
      {
        number: "03", title: "Puente secundario y descriptor",
        explanation: `El puente secundario de longitud ${system.secondaryBridges[0].length} se une en ${system.secondaryBridges[0].attachmentLocants.join(",")}; el descriptor resultante es ${system.vonBaeyerDescriptor}.`,
      },
      {
        number: "04", title: "Funciones e insaturaciones",
        explanation: [
          functionalSummary ? `Se reconoce ${functionalSummary}.` : "",
          alkylSummary ? `Los sustituyentes alquilo son ${alkylSummary}.` : "",
          system.doubleBondLocants.length || system.tripleBondLocants.length
            ? `Los enlaces múltiples reciben prioridad sobre los prefijos y se localizan como ${fusedMultipleBondLocationsText(system, "es")}.`
            : "El núcleo no contiene dobles ni triples enlaces.",
        ].filter(Boolean).join(" "),
      },
      {
        number: "05", title: "Selección de localizadores",
        explanation: system.primaryFunctionalGroup
          ? `La ${system.primaryFunctionalGroup === "ketone" ? "cetona" : "función alcohol"} principal recibe primero el menor conjunto de localizadores (${primaryLocants.join(",")}); después se comparan insaturaciones y finalmente los prefijos${hydroxyLocants.length ? ", incluidos los hidroxi-" : ""}.`
          : [...system.doubleBondLocations, ...system.tripleBondLocations]
          .some((location) => location.compound)
          ? "Entre las numeraciones admisibles se minimiza primero la cantidad de localizadores compuestos; después se comparan los localizadores citados sin contar temporalmente los números entre paréntesis. Los sustituyentes resuelven los empates restantes."
          : system.substituents.length
          ? `Entre las numeraciones equivalentes del progenitor se elige el menor conjunto de localizadores para los sustituyentes (${system.substituents.map((substituent) => substituent.locant).sort((left, right) => left - right).join(",")}); los empates se resuelven por orden alfabético.`
          : "Las orientaciones equivalentes del progenitor producen el mismo descriptor y no hay sustituyentes que rompan la simetría.",
      },
      {
        number: "06", title: "Nombre sistemático",
        explanation: system.systematicName
          ? `Los prefijos funcionales y alquilo se agrupan y se citan alfabéticamente delante del progenitor${alkylSummary ? ` (${alkylSummary})` : ""}: ${system.systematicName}.`
          : `La numeración del progenitor ${system.parentName} queda disponible, pero no se emite un nombre completo cuando existen grupos funcionales fuera de esta etapa.`,
      },
    ];
  }
  if (analysis.fusedBicyclic) {
    const [first, second, third] = analysis.fusedBicyclic.paths;
    const multipleBondText = [
      ...analysis.doubleBondLocants.map((locant) => `C${locant}=C${locant + 1}`),
      ...analysis.tripleBondLocants.map((locant) => `C${locant}≡C${locant + 1}`),
    ].join(", ");
    const primaryFunctionalLocants = analysis.fusedBicyclic.functionalGroups
      .filter((group) => group.kind === analysis.fusedBicyclic?.primaryFunctionalGroup)
      .map((group) => group.locant)
      .sort((left, right) => left - right);
    const functionalPriorityText = analysis.fusedBicyclic.primaryFunctionalGroup === "ketone"
      ? `La cetona es la función principal y recibe primero el conjunto más bajo de localizadores (${primaryFunctionalLocants.join(",")}); los alcoholes restantes se expresan como hidroxi-.`
      : analysis.fusedBicyclic.primaryFunctionalGroup === "alcohol"
        ? `El alcohol es la función principal y recibe primero el conjunto más bajo de localizadores (${primaryFunctionalLocants.join(",")}).`
        : "";
    const steps: IupacReasoningStep[] = [
      {
        number: "01",
        title: "Sistema de anillos fusionados",
        explanation: "Los dos ciclos comparten exactamente dos átomos y un enlace; por ello son fusionados y no dos anillos unidos por un enlace externo.",
      },
      {
        number: "02",
        title: "Cabezas de puente y caminos",
        explanation: `Entre las dos cabezas de puente existen tres rutas con ${first}, ${second} y ${third} átomos intermedios. Ordenadas de mayor a menor forman el descriptor biciclo[${first}.${second}.${third}].`,
      },
      {
        number: "03",
        title: "Numeración bicíclica",
        explanation: `La numeración comienza en una cabeza de puente y recorre primero el camino más largo. ${functionalPriorityText}${multipleBondText ? ` Después, los enlaces múltiples reciben el conjunto más bajo de localizadores (${multipleBondText}).` : ""} Finalmente se consideran los prefijos y sustituyentes.`.replace(/\s+/g, " ").trim(),
      },
      {
        number: "04",
        title: "Nombre sistemático",
        explanation: `Las rutas contienen ${analysis.fusedBicyclic.atomIds.length} carbonos en total; el nombre del padre con la función principal es ${analysis.fusedBicyclic.parentName}.`,
      },
    ];
    const prefixDetails = [
      ...analysis.fusedBicyclic.functionalGroups
        .filter((group) => group.kind !== analysis.fusedBicyclic?.primaryFunctionalGroup)
        .map((group) => `hidroxi en C${group.locant}`),
      ...[...analysis.substituents]
        .sort((left, right) => left.locant - right.locant)
        .map((substituent) => `${substituent.name} en C${substituent.locant}`),
    ];
    if (prefixDetails.length) {
      steps.push({
        number: "05",
        title: "Sustituyentes y localizadores",
        explanation: `Los grupos citados como prefijos son ${prefixDetails.join(", ")}. El nombre completo es ${analysis.name}.`,
      });
    }
    return steps;
  }
  const localNameMatchesDisplay = presentation.displayedName === analysis.name
    || presentation.displayedName === translateSpanishIupacForDisplay(analysis.name);
  if (sourceName && usesNitrogenLocants(sourceName)
    && !(localNameMatchesDisplay && !localNamerCannotSafelyName(molecule,analysis))) {
    const normalizedSource = sourceName
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLocaleLowerCase("es");
    const principalGroup = /(?:amida|amide)/.test(normalizedSource) ? "amida" : "amina";
    const nestedExplanation = sourceName.includes("(")
      ? " Los paréntesis mantienen unido el sustituyente complejo para que se interprete como una sola rama."
      : "";

    return [
      {
        number: "01",
        title: "Grupo funcional principal",
        explanation: `OPSIN identifica la ${principalGroup} y conserva el nitrógeno como centro funcional del nombre.`,
      },
      {
        number: "02",
        title: "Cadena principal o anillo",
        explanation: "El motor interpreta simultáneamente la cadena principal, los ciclos y las ramas, sin convertir automáticamente un grupo unido al nitrógeno en parte de la cadena principal.",
      },
      {
        number: "04",
        nameRole: "substituent",
        title: "Sustituyentes y localizadores",
        explanation: `El localizador N- indica que el sustituyente está enlazado directamente al nitrógeno y no a un carbono numerado.${nestedExplanation}`,
      },
    ];
  }

  const steps: IupacReasoningStep[] = [];
  const displayedName = presentation.displayedName ?? analysis.name;
  const isLegacyExplanation = presentation.profile === "iupac-1979-legacy";
  const isRingStructure = analysis.family !== "acyclic";
  const chainLength = analysis.mainChain.length;
  const hasMultipleBonds = analysis.doubleBondLocants.length > 0
    || analysis.tripleBondLocants.length > 0;
  const enabledAliasSet = new Set(enabledAliases);
  const substituentGroups = buildLocalizedSubstituentGroups(analysis, enabledAliasSet);
  const localizedSubstituents = [...substituentGroups.values()]
    .sort((left, right) => Math.min(...left.locants) - Math.min(...right.locants))
    .map((group) => naturalLocalizedSubstituent(group.name, group.locants));
  const complexAlkylSubstituents = extractComplexAlkylSubstituents(sourceName);
  const normalizedResultName = analysis.name.toLocaleLowerCase("es").replace(/\s+/g, "");
  const reclassifiedComplexSubstituents = complexAlkylSubstituents.filter(
    (name) => !normalizedResultName.includes(name),
  );
  const primaryKind = analysis.primaryFunctionalGroup;
  const retainedReasoning = retainedFunctionalParentReasoning(analysis, "es", displayedName);
  const structuralParentReasoning = parentStructureSelectionReasoning(molecule, analysis, "es", analysis.chainName,
    isLegacyExplanation ? "iupac-1979-legacy" : "blue-book-2013");
  const arylChainReasoning = aromaticFunctionalChainReasoning(molecule, analysis, "es");
  const detectedNitroGroups = analysis.functionalGroups.filter((group) => group.kind === "nitro");
  const exocyclicRingFunction = exocyclicRingCarbonFunction(molecule, analysis);
  const primaryGroups = primaryKind
    ? analysis.functionalGroups.filter((group) => group.kind === primaryKind)
    : [];
  const primaryLocants=principalLocantOccurrences(analysis);
  const terminalCarbonFunctions = new Set<FunctionalGroupKind>([
    "carboxylicAcid",
    "ester",
    "amide",
    "nitrile",
    "aldehyde",
  ]);

  if (primaryKind && analysis.primaryFunctionalLabel) {
    const detectedLabels = [...new Set(analysis.functionalGroups
      .filter((group) => suffixFunctionalGroups.has(group.kind))
      .map((group) => group.label.toLowerCase()))];
    const singleAlcoholFunction = primaryKind === "alcohol"
      && analysis.functionalGroups.filter((group) => group.kind === "alcohol").length === 1
      && detectedLabels.length === 1;
    const priorityLead = detectedLabels.length > 1
      ? `Entre ${joinSpanishList(detectedLabels)}, ${analysis.primaryFunctionalLabel.toLowerCase()} tiene la prioridad más alta.`
      : singleAlcoholFunction
      ? "El alcohol es el grupo funcional principal."
      : `Se identifica ${analysis.primaryFunctionalLabel.toLowerCase()} como el grupo de mayor prioridad.`;
    let positionRule: string;
    if (exocyclicRingFunction) {
      const functionName = primaryKind === "aldehyde" ? "el aldehído" : "el ácido carboxílico";
      positionRule = functionName + " se une al anillo por C" + exocyclicRingFunction.attachmentLocant
        + "; su carbono funcional queda fuera del padre cíclico.";
    } else if (analysis.family === "cycloalkane" && primaryKind === "ketone" && primaryLocants.length === 1 && primaryLocants[0] === 1) {
      positionRule = `El carbono del carbonilo pertenece al anillo y se toma como C1 para dar a la cetona el localizador menor.${isLegacyExplanation ? " En esta forma histórica de monocetona cíclica, el 1 del carbonilo queda implícito en el sufijo." : ""}`;
    } else if (terminalCarbonFunctions.has(primaryKind)) {
      positionRule = `El carbono propio de esta función forma parte del esqueleto principal y se fija como C1.`;
    } else if (primaryKind === "ketone" && primaryLocants.some((locant) => locant > 1)) {
      positionRule = `El carbonilo es interno: no puede convertirse mecánicamente en C1 sin cortar una de las continuaciones de la cadena. Debe recibir el menor localizador posible; aquí queda en ${carbonLocantsText(primaryLocants)}.`;
    } else {
      positionRule = `Esta función no obliga automáticamente a usar C1. El carbono que la porta debe recibir el menor localizador que permita la cadena principal; aquí recibe ${locantPhrase(primaryLocants)}.`;
    }
    const priorityExplanation = singleAlcoholFunction
      ? `${priorityLead}${detectedNitroGroups.length ? " Los grupos nitro se expresan con el prefijo nitro-." : ""}`
      : `${priorityLead} Aporta el sufijo del nombre. ${positionRule}${detectedNitroGroups.length ? " Los grupos nitro se expresan con el prefijo nitro- y no desplazan esta función de sufijo." : ""}`;
    steps.push({
      number: "01",
      title: "Grupo funcional principal",
      explanation: retainedReasoning?.function ?? `${priorityExplanation} ${functionalContributionReasoning(analysis, "function", "es", displayedName)} ${arylChainReasoning?.function ?? ""}`.trim(),
      nameRole: "function",
    });
  } else if (detectedNitroGroups.length) {
    steps.push({
      number: "01",
      title: "Grupo funcional principal",
      explanation: "Se detecta el grupo nitro, pero en esta estructura se expresa como prefijo nitro-. No aporta un sufijo y no se clasifica como grupo funcional principal.",
    });
  }

  let parentExplanation: string;
  const heterocycleParentRing = heterocycleRing(molecule);
  if (retainedReasoning) {
    parentExplanation = retainedReasoning.parent;
  } else if (structuralParentReasoning) {
    parentExplanation = structuralParentReasoning;
  } else if (arylChainReasoning) {
    parentExplanation = arylChainReasoning.parent;
  } else if (heterocycleParentRing) {
    parentExplanation = `${heterocycleRingCompositionText(molecule, heterocycleParentRing, "es")} El nombre del padre es ${analysis.chainName}; el nombre IUPAC completo es ${analysis.name}.`;
  } else if (analysis.family === "aromatic") {
    parentExplanation = `Se elige como progenitor el anillo aromático de ${chainLength} carbonos${primaryKind ? " que contiene la función de sufijo prioritaria" : ""}. La conectividad y las reglas de nomenclatura determinan la elección, independientemente de la orientación visual del dibujo; el nombre base es ${analysis.chainName}.`;
  } else if (analysis.family === "polycyclic") {
    parentExplanation = `El análisis estructural reconoce un sistema de anillos y selecciona ${analysis.chainName} como progenitor. La conectividad del sistema se conserva en ese nombre; la numeración y los grupos funcionales se justifican en sus pasos correspondientes.`;
  } else if (analysis.family === "cycloalkane" && exocyclicRingFunction) {
    const functionalGroup = exocyclicRingFunction.kind === "aldehyde" ? "–CHO" : "–COOH";
    const suffix = exocyclicRingFunction.kind === "aldehyde" ? "carbaldehído" : "carboxílico";
    parentExplanation = "Se elige como padre el anillo de " + chainLength
      + " carbonos, que aporta el nombre base " + analysis.chainName + ". El carbono del grupo "
      + functionalGroup + " queda fuera del anillo y se une por C"
      + exocyclicRingFunction.attachmentLocant + "; por eso se expresa con el sufijo "
      + suffix + ". El nombre completo es " + analysis.name + ".";
  } else if (analysis.family === "cycloalkane") {
    const scaffold = `ciclo${alkaneRoots[chainLength] ?? ""}`;
    parentExplanation = `Se elige el anillo de ${chainLength} carbonos${analysis.primaryFunctionalLabel ? ` que contiene el grupo ${analysis.primaryFunctionalLabel.toLowerCase()}` : ""}. El esqueleto cíclico aporta «${scaffold}»; los enlaces múltiples y el sufijo funcional se explican por separado.`;
  } else {
    const totalCarbons = molecule.atoms.filter(isCarbonAtom).length;
    const parentSkeleton = alkaneParentName(chainLength);
    const parentStem = parentSkeleton.replace(/ano$/, "-");
    const carbonCount = `${chainLength} ${chainLength === 1 ? "carbono" : "carbonos"}`;
    const priorityFunction = primaryKind ? " que contiene la función prioritaria" : "";
    const outsideParentCount = totalCarbons - chainLength;
    const hasComplexReclassification = reclassifiedComplexSubstituents.length > 0
      && localizedSubstituents.length > 0;
    const complexReclassificationReason = hasComplexReclassification
      ? ` Al considerar el sustituyente complejo ${joinSpanishList(reclassifiedComplexSubstituents)}, se selecciona una ruta parental distinta que reorganiza los carbonos restantes como ${joinSpanishList(localizedSubstituents)}.`
      : "";
    const branchExplanation = outsideParentCount > 0 && localizedSubstituents.length
      ? ` ${outsideParentCount === 1 ? "El carbono restante se cita" : `Los ${outsideParentCount} carbonos restantes se citan`} como ${localizedSubstituents.length === 1 ? "sustituyente" : "sustituyentes"}: ${joinSpanishList(localizedSubstituents)}.`
      : "";
    const namedStem=displayedName===analysis.name ? ` y aporta la raíz «${parentStem}»` : "";
    parentExplanation = `Se selecciona la ruta continua más larga${priorityFunction}: tiene ${carbonCount}${namedStem}.${complexReclassificationReason}${branchExplanation}`;
  }
  steps.push({
    number: "02",
    title: isRingStructure ? "Anillo principal" : "Cadena principal",
    explanation: isLegacyExplanation
      ? legacyStructuralReasoningText(molecule, analysis, displayedName, "parent", "es")
      : parentExplanation,
    nameRole: "parent",
  });

  let orientationTie: IupacReasoningStep["orientationTie"];
  let stereoOrientation: PedagogicalDecision | undefined;
  let geometricOrientation: PedagogicalDecision | undefined;
  let primaryNumberingComparison: IupacReasoningStep["numberingComparison"];
  const numberingCriterionComparisons: NonNullable<IupacReasoningStep["numberingCriterionComparisons"]> = [];
  if (primaryKind || hasMultipleBonds || analysis.substituents.length) {
    const explanationParts: string[] = [];
    if (analysis.family === "aromatic") {
      const assignedPrefixLocants = aromaticPrefixLocantsText(analysis.substituents, "es");
      explanationParts[0] = retainedReasoning?.numbering ?? (primaryKind
        ? `En el anillo aromático, la función de sufijo conserva la prioridad de numeración; después se consideran los localizadores de los prefijos.`
        : `En el anillo aromático se comparan las numeraciones admisibles según los localizadores de los grupos citados como prefijos.`);
      if (assignedPrefixLocants) {
        explanationParts.push(`La numeración asignada sitúa ${assignedPrefixLocants}.`);
      }
    } else if (isRingStructure) {
      const ringNumbering = selectedParentNumberingReasoning(analysis, "es");
      if (ringNumbering) explanationParts.splice(0, explanationParts.length, ringNumbering);
      else explanationParts.push(
        `En el anillo se eligen el punto de inicio y el sentido que respetan esa jerarquía${primaryLocants.length ? `; la función principal queda en ${carbonLocantsText(primaryLocants)}` : ""}.`,
      );
    } else {
      const reversedPrimaryLocants = reverseAtomLocants(primaryLocants, chainLength);
      const chosenDoubleLocants = normalizeLocants(analysis.doubleBondLocants);
      const chosenTripleLocants = normalizeLocants(analysis.tripleBondLocants);
      const reversedDoubleLocants = reverseBondLocants(chosenDoubleLocants, chainLength);
      const reversedTripleLocants = reverseBondLocants(chosenTripleLocants, chainLength);
      const chosenMultipleLocants = normalizeLocants([...chosenDoubleLocants, ...chosenTripleLocants]);
      const reversedMultipleLocants = normalizeLocants([...reversedDoubleLocants, ...reversedTripleLocants]);
      const chosenSubstituentLocants = [...analysis.substituents]
        .map((substituent) => substituent.locant)
        .sort((left, right) => left - right);
      const reversedSubstituentLocants = reverseAtomLocants(chosenSubstituentLocants, chainLength);
      let hierarchyResolved = false;

      if (chainLength === 1 && primaryKind && primaryLocants.length) {
        explanationParts.push(primaryKind === "alcohol"
          ? "La cadena tiene un solo carbono, así que no hay dos orientaciones que comparar. El grupo –OH está en C1: -ol es el sufijo que expresa la función alcohol y 1 sería su localizador, omitido porque la posición es inequívoca."
          : `La cadena tiene un solo carbono, así que no hay dos orientaciones que comparar. La función principal queda en ${carbonLocantsText(primaryLocants)}.`);
        hierarchyResolved = true;
      } else if (hasImplicitAcyclicAldehydeLocant(analysis)) {
        explanationParts.push("El carbono del grupo aldehído forma parte de la cadena principal y recibe el localizador C1. Su posición queda implícita en el sufijo -al, por lo que no es necesario escribir el número 1 en el nombre.");
        hierarchyResolved = true;
      } else if ((primaryKind === "ester" || primaryKind === "carboxylicAcid")
        && primaryLocants.length === 1 && primaryLocants[0] === 1) {
        explanationParts.push("El carbono del grupo carboxilo pertenece a la estructura principal y fija el origen de la numeración en C1.");
        hierarchyResolved = true;
      } else if (primaryKind && primaryLocants.length) {
        const primaryComparison = compareNumberLists(primaryLocants, reversedPrimaryLocants);
        primaryNumberingComparison = {
          criterion: "principal-function",
          selectedLocants: [...primaryLocants],
          reverseLocants: [...reversedPrimaryLocants],
          comparison: primaryComparison < 0 ? -1 : primaryComparison > 0 ? 1 : 0,
        };
        numberingCriterionComparisons.push({criterion:"principal-function",selectedLocants:[...primaryLocants],
          alternativeLocants:[...reversedPrimaryLocants],comparison:primaryComparison<0?-1:primaryComparison>0?1:0});
        const alcoholSuffixNote = primaryKind === "alcohol"
          ? `El sufijo -ol expresa la función alcohol; ${carbonLocantsText(primaryLocants)} indica el localizador del grupo –OH.`
          : "";
        const laterCriteria = [
          hasMultipleBonds ? "Los enlaces múltiples se consideran después y no cambian esta decisión." : "",
          chosenSubstituentLocants.length ? "Los sustituyentes se consideran después y no cambian esta decisión." : "",
        ].filter(Boolean).join(" ");
        if (primaryComparison < 0) {
          explanationParts.push(
            `La función principal resuelve la orientación: queda en ${carbonLocantsText(primaryLocants)}, frente a ${carbonLocantsText(reversedPrimaryLocants)} desde el otro extremo. Se conserva el conjunto menor.${alcoholSuffixNote ? ` ${alcoholSuffixNote}` : ""}${laterCriteria ? ` ${laterCriteria}` : ""}`,
          );
          hierarchyResolved = true;
        } else if (primaryComparison === 0) {
          explanationParts.push(
            `La función principal queda en ${carbonLocantsText(primaryLocants)} desde ambos extremos.${alcoholSuffixNote ? ` ${alcoholSuffixNote}` : ""}${hasMultipleBonds ? " Se comparan los enlaces múltiples." : chosenSubstituentLocants.length ? " Se comparan los sustituyentes." : ""}`,
          );
          if (!hasMultipleBonds && !chosenSubstituentLocants.length) hierarchyResolved = true;
        }
      }

      if (!hierarchyResolved && hasMultipleBonds) {
        const multipleComparison = compareNumberLists(chosenMultipleLocants, reversedMultipleLocants);
        const doubleComparison = multipleComparison === 0
          ? compareNumberLists(chosenDoubleLocants, reversedDoubleLocants)
          : 0;
        const comparedLocants=multipleComparison===0&&doubleComparison<0?chosenDoubleLocants:chosenMultipleLocants;
        const comparedAlternatives=multipleComparison===0&&doubleComparison<0?reversedDoubleLocants:reversedMultipleLocants;
        numberingCriterionComparisons.push({criterion:"multiple-bonds",selectedLocants:[...comparedLocants],
          alternativeLocants:[...comparedAlternatives],comparison:multipleComparison<0?-1
            :multipleComparison>0?1:doubleComparison<0?-1:doubleComparison>0?1:0});
        if (multipleComparison < 0 || doubleComparison < 0) {
          explanationParts.push(
            `Los enlaces múltiples rompen el empate: esta orientación da ${multipleBondLocantsText(chosenDoubleLocants, chosenTripleLocants)}, frente a ${multipleBondLocantsText(reversedDoubleLocants, reversedTripleLocants)} desde el otro extremo.${multipleComparison === 0 && doubleComparison < 0 ? " Al empatar el conjunto global, el doble enlace recibe el localizador menor." : ""}`,
          );
          hierarchyResolved = true;
        } else if (multipleComparison === 0 && doubleComparison === 0) {
          explanationParts.push(
            `Los enlaces múltiples también empatan: ${multipleBondLocantsText(chosenDoubleLocants, chosenTripleLocants)} desde cualquiera de los extremos.`,
          );
        }
      }

      if (!hierarchyResolved && chosenSubstituentLocants.length) {
        const substituentComparison = compareNumberLists(
          chosenSubstituentLocants,
          reversedSubstituentLocants,
        );
        const parentMap=new Map(analysis.mainChain.flatMap(id=>{const locant=analysis.numberedAtoms.get(id);return locant===undefined?[]:[[id,locant] as const]}));
        const attachmentBonds=numberingPrefixAttachments(molecule,parentMap,analysis.substituents);
        numberingCriterionComparisons.push({criterion:"substituent-groups",selectedLocants:[...chosenSubstituentLocants],
          alternativeLocants:[...reversedSubstituentLocants],comparison:substituentComparison<0?-1:substituentComparison>0?1:0,
          attachmentBonds});
        if (substituentComparison < 0) {
          const first=chosenSubstituentLocants.findIndex((locant,i)=>locant!==reversedSubstituentLocants[i]);
          explanationParts.push(
            `Los sustituyentes deciden la orientación: el conjunto de localizadores ${chosenSubstituentLocants.join(",")} es menor que ${reversedSubstituentLocants.join(",")} desde el otro extremo. En el primer punto de diferencia, ${chosenSubstituentLocants[first]} es menor que ${reversedSubstituentLocants[first]}.`,
          );
          hierarchyResolved = true;
        } else if (substituentComparison === 0) {
          explanationParts.push("Los sustituyentes conservan el mismo conjunto de localizadores desde ambos extremos.");
          if(!isLegacyExplanation && !enabledAliases.length){
            const groups = buildLocalizedSubstituentGroups(analysis, enabledAliasSet);
            const byFirstDifference = (language:AppLanguage) => [...groups.values()].sort((a,b) =>
              compareAlphabeticalNames(language==="en"?englishStructuralSubstituentName(a.name):a.sortName,
                language==="en"?englishStructuralSubstituentName(b.name):b.sortName))
              .find(group=>compareNumberLists([...group.locants].sort((a,b)=>a-b),reverseAtomLocants(group.locants,chainLength)));
            const group=byFirstDifference("es");
            if(group && group===byFirstDifference("en")){
              const selectedLocants=[...group.locants].sort((a,b)=>a-b), alternativeLocants=reverseAtomLocants(group.locants,chainLength);
              const bonds=numberingPrefixAttachments(molecule,parentMap,analysis.substituents.filter(item=>item.name===group.name));
              if(compareNumberLists(selectedLocants,alternativeLocants)<0 && bonds.length===selectedLocants.length){
                const comparison={criterion:"prefix-citation" as const,selectedLocants,alternativeLocants,comparison:-1 as const,
                  attachmentBonds:bonds,citedPrefix:{es:group.name,en:englishStructuralSubstituentName(group.name)}};
                const decision=numberingDecision({graph:molecule,profile:"blue-book-2013",evidence:{...comparison,
                  scope:"parent",numberingMap:[...parentMap],scopeAtomIds:analysis.mainChain,
                  locantAtoms:bonds.map(([id,,locant])=>[id,locant])}});
                if(decision){
                  numberingCriterionComparisons.push(comparison);
                  explanationParts.push(decision.explanation.es);
                }
              }
            }
          }
        }
      }

      if (!isLegacyExplanation && numberingCriterionComparisons.length
        && numberingCriterionComparisons.every(item=>item.comparison===0)) {
        if(analysis.tetrahedralNumbering) {
          stereoOrientation=tetrahedralNumberingDecision(analysis.tetrahedralNumbering);
          explanationParts.push(stereoOrientation.explanation.es);
        } else if (analysis.geometricNumbering) {
          geometricOrientation = geometricNumberingDecision(analysis.geometricNumbering);
          explanationParts.push(geometricOrientation.explanation.es);
        } else {
          const reverse = new Map(analysis.mainChain.map((id,i)=>[id,analysis.mainChain[analysis.mainChain.length-1-i]!]));
          orientationTie=hasStereochemicalCorrespondence(molecule,molecule,reverse) ? "equivalent" : "unresolved";
          explanationParts.push(orientationTie==="equivalent"
            ? "Las dos orientaciones son equivalentes: la inversión conserva enlaces y configuraciones especificadas."
            : "Los criterios comparados empatan. La evidencia disponible no establece la equivalencia de las orientaciones.");
        }
      }
    }
    const explainsOmittedLocant = suggestedIupacNameWithOmittedLocants(analysis) !== analysis.name
      && !(primaryKind === "alcohol" && chainLength !== 2);
    if (explainsOmittedLocant) {
      explanationParts.push(primaryKind === "alcohol"
        ? "El sufijo -ol expresa la función; el localizador 1 se omite del nombre IUPAC preferido porque su posición es inequívoca."
        : `El enlace ${analysis.tripleBondLocants.length ? "triple" : "doble"} une C1 y C2. En esta cadena no sustituida de tres carbonos, el localizador 1 se omite en el nombre IUPAC preferido porque la posición es inequívoca.`);
    }
    if (exocyclicRingFunction && analysis.family === "cycloalkane") {
      explanationParts.push(`El carbono del anillo unido al grupo ${exocyclicRingFunction.kind === "aldehyde" ? "–CHO" : "–COOH"} recibe el localizador C${exocyclicRingFunction.attachmentLocant}; el carbono funcional externo queda fuera de la numeración del anillo.`);
    }
    if (analysis.doubleBondLocants.length + analysis.tripleBondLocants.length >= 2) {
      explanationParts.push(multipleUnsaturationReasoningText(molecule, analysis, "es"));
    }
    steps.push({
      number: "03",
      title: "Numeración razonada",
      explanation: isLegacyExplanation
        ? legacyStructuralReasoningText(molecule, analysis, displayedName, "numbering", "es")
        : explanationParts.join(" "),
      nameRole: "numbering",
      explainsOmittedLocant: !isLegacyExplanation && explainsOmittedLocant,
      ...(primaryNumberingComparison ? { numberingComparison: primaryNumberingComparison } : {}),
      ...(numberingCriterionComparisons.length ? {numberingCriterionComparisons}:{}),
      ...(orientationTie ? { orientationTie } : {}),
      ...(stereoOrientation ? { tetrahedralNumberingDecision:stereoOrientation } : {}),
      ...(geometricOrientation ? { geometricNumberingDecision:geometricOrientation } : {}),
    });
  }

  if (localizedSubstituents.length) {
    const hierarchyReminder = analysis.family === "aromatic"
      ? retainedReasoning?.numbering
        ? "El padre retenido fija la posición 1; los prefijos se numeran a partir de ella."
        : primaryKind
        ? "La función con sufijo tiene prioridad; los grupos citados como prefijos se consideran después."
        : "Al no haber una función de sufijo, los grupos citados como prefijos guían la numeración del anillo."
      : numberingCriterionComparisons.find(item=>item.comparison!==0)?.criterion==="principal-function"
      ? "Se usan los localizadores de la orientación que decidió la función principal."
      : orientationTie === "equivalent"
      ? "Ambos sentidos de numeración son equivalentes y dan los mismos localizadores a estos grupos."
      : "Los prefijos se incorporan con los localizadores de la orientación seleccionada.";
    steps.push({
      number: "04",
      title: "Sustituyentes y localizadores",
      explanation: isLegacyExplanation
        ? legacyStructuralReasoningText(molecule, analysis, displayedName, "substituent", "es")
        : unsaturatedSubstituentIdentityReasoning(molecule, analysis, "es")
          || `Con la orientación ya evaluada, ${analysis.substituents.length === 1 ? "se ubica" : "se ubican"} ${joinSpanishList(localizedSubstituents)}. ${hierarchyReminder} ${functionalContributionReasoning(analysis, "substituent", "es")} ${arylChainReasoning?.substituent ?? ""}`.trim(),
      nameRole: "substituent",
    });
  }

  if (substituentGroups.size > 1) {
    const alphabeticalOrder = alphabeticalReasoningPresentation([...substituentGroups.values()], "es", displayedName)!;
    steps.push({
      number: "05",
      title: "Orden alfabético",
      explanation: alphabeticalOrder.paragraphs.join(" "),
      alphabeticalOrder,
    });
  }

  const stereoDescriptors = getMainChainStereoDescriptors(molecule, analysis.mainChain, true);
  const tetrahedralDescriptors = getMainChainTetrahedralDescriptors(molecule, analysis.mainChain);
  if (stereoDescriptors.length || tetrahedralDescriptors.length) {
    const descriptorDetails = stereoDescriptors.map((descriptor) => {
      const geometry = descriptor.configuration === "E"
        ? "lados opuestos"
        : "el mismo lado";
      const cip = inspectDoubleBondCipPriorities(molecule, descriptor.atomIds[0], descriptor.atomIds[1]);
      const differences = cip?.sides.flatMap((side, index) => {
        const comparison = side[0]?.firstDifference;
        return comparison ? [`en C${descriptor.locant + index}, ${cipElementNames[comparison.higherAtomicNumber]?.[0] ?? "un átomo"} tiene prioridad sobre ${cipElementNames[comparison.lowerAtomicNumber]?.[0] ?? "el otro"}`] : [];
      }) ?? [];
      return `C${descriptor.locant}=C${descriptor.locant + 1} permite isomería geométrica: se comparan los sustituyentes de cada extremo${differences.length ? `; ${differences.join(" y ")}` : ""}. El descriptor ${descriptor.locant}${descriptor.configuration} indica que los prioritarios quedan en ${geometry}`;
    });
    descriptorDetails.push(...tetrahedralDescriptors.map((descriptor) =>
      `C${descriptor.locant} tiene configuración ${descriptor.configuration}; las prioridades de sus cuatro sustituyentes determinan cómo se expresa en el nombre`,
    ));
    steps.push({
      number: "06",
      title: "Estereoquímica (E/Z o R/S)",
      tetrahedralStage: tetrahedralDescriptors.length>0,
      explanation: `Se aplican las reglas CIP. ${descriptorDetails.join("; ")}.`,
      ...(stereoDescriptors.length || !isLegacyExplanation && tetrahedralDescriptors.length
        ? { nameRole: "stereo" as const, stereoDescriptors, tetrahedralDescriptors } : {}),
    });
  }

  const hasParentUnsaturation = ["acyclic", "cycloalkane"].includes(analysis.family)
    && analysis.doubleBondLocants.length + analysis.tripleBondLocants.length > 0;
  const substituentUnsaturation = unsaturatedSubstituentReasoning(molecule, analysis, "es");
  if (hasParentUnsaturation || substituentUnsaturation) {
    const unsaturationContributions = deriveUnsaturationNameContributions(analysis, displayedName, "es", undefined, isLegacyExplanation ? "iupac-1979-es" : undefined);
    const multiplicity = deriveCyclicKetoneMultiplicityEvidence(analysis, displayedName, "es", undefined, isLegacyExplanation ? "iupac-1979-es" : undefined);
    const parentUnsaturationText = unsaturationOverviewText(analysis, unsaturationContributions, "es", multiplicity?.text);
    const baseUnsaturationText = parentUnsaturationText || (isLegacyExplanation
      ? legacyStructuralReasoningText(molecule, analysis, displayedName, "unsaturation", "es")
      : substituentUnsaturation || "Cada enlace múltiple de la cadena principal se representa con su localizador y su tipo de enlace en el nombre.");
    steps.push({
      number: "07",
      title: "Insaturaciones del nombre",
      explanation: [baseUnsaturationText, parentUnsaturationText && substituentUnsaturation ? substituentUnsaturation : ""]
        .filter(Boolean).join(" "),
      nameRole: "unsaturation",
      unsaturationContributions,
    });
  }

  return steps.map(step => step.number === "02"
    ? { ...step, parentSelectionEvidence: parentStructureSelectionEvidence(molecule, analysis, "es", analysis.chainName,
      isLegacyExplanation ? "iupac-1979-legacy" : "blue-book-2013") }
    : step);
}

export function buildEnglishReasoningSteps(
  steps: IupacReasoningStep[],
  molecule: Molecule,
  analysis: Analysis,
  presentation: ReasoningPresentation = {},
): IupacReasoningStep[] {
  const cyclicSteps = cyclicParent1979Reasoning(analysis, "en");
  if (cyclicSteps) return cyclicSteps;
  const saturatedSteps = saturatedFused1979Reasoning(analysis, "en");
  if (saturatedSteps) return saturatedSteps;
  if (analysis.retainedFused) return retainedFusedReasoning(analysis.retainedFused, "en", analysis.functionalGroups);
  const arylChainReasoning = aromaticFunctionalChainReasoning(molecule, analysis, "en");
  const exocyclicRingFunction = exocyclicRingCarbonFunction(molecule, analysis);
  const englishName = presentation.displayedName ?? (translateSpanishIupacForDisplay(analysis.name) || analysis.name);
  const retainedReasoning = retainedFunctionalParentReasoning(analysis, "en", englishName);
  const isLegacyExplanation = presentation.profile === "iupac-1979-legacy";
  const parentName = translateSpanishIupacToOpsin(analysis.chainName) || analysis.chainName;
  const structuralParentReasoning = parentStructureSelectionReasoning(molecule, analysis, "en", parentName,
    isLegacyExplanation ? "iupac-1979-legacy" : "blue-book-2013");
  if (analysis.steroidSystem?.constitutionNameEs) {
    const tetrahedralDescriptors = getMainChainTetrahedralDescriptors(molecule, analysis.mainChain);
    const stereoExplanation = tetrahedralDescriptors.length
      ? `OpenChemLib preserves the received CIP configurations ${tetrahedralDescriptors.map((descriptor) => `${descriptor.locant}${descriptor.configuration}`).join(", ")}; they are not inferred from the 2D orientation.`
      : "No α/β or R/S configurations have been assigned, so no specific stereoisomer is established.";
    return [
      {
        number: "01", title: "Steroid nucleus",
        explanation: "Four fused 6-6-6-5 rings form the gonane nucleus with 17 carbons and validated steroid connectivity.",
      },
      {
        number: "02", title: "Steroid numbering",
        explanation: "Conventional C1–C17 numbering locates the A/B (C5 and C10), B/C (C8 and C9), and C/D (C13 and C14) junctions independently of editor atom IDs.",
      },
      {
        number: "03", title: "Angular methyl groups",
        explanation: "The methyl groups at C13 and C10 are C18 and C19, respectively, defining the androstane parent framework.",
      },
      {
        number: "04", title: "Unsaturation and functional groups",
        explanation: "The nucleus contains C4=C5, a C3 ketone as the principal functional group, and a C17 hydroxyl group expressed as hydroxy-.",
      },
      {
        number: "05", title: tetrahedralDescriptors.length ? "Name and stereochemistry" : "Constitutional name",
        explanation: `The constitutional name is ${analysis.steroidSystem.constitutionNameEn}. ${stereoExplanation}`,
      },
    ];
  }
  if (analysis.fusedTetracyclic) {
    const system = analysis.fusedTetracyclic;
    const secondaryBridgeText = system.secondaryBridges
      .map((bridge) => `length 0 at ${bridge.attachmentLocants.join(",")}`)
      .join(" and ");
    const alkylText = [...system.substituents]
      .sort((left, right) => left.locant - right.locant || left.name.localeCompare(right.name, "en"))
      .map((substituent) => `${translateSpanishIupacToOpsin(substituent.name) || substituent.name} at C${substituent.locant}`)
      .join(", ");
    const doubleBondText = system.doubleBondLocations
      .map((location) => location.compound ? `${location.lower}(${location.higher})` : String(location.lower))
      .join(",");
    const tripleBondText = system.tripleBondLocations
      .map((location) => location.compound ? `${location.lower}(${location.higher})` : String(location.lower))
      .join(",");
    const unsaturationText = [
      doubleBondText ? `double bonds at ${doubleBondText}` : "",
      tripleBondText ? `triple bonds at ${tripleBondText}` : "",
    ].filter(Boolean).join(" and ");
    const primaryFunctionalLocants = system.functionalGroups
      .filter((group) => group.kind === system.primaryFunctionalGroup)
      .map((group) => group.locant)
      .sort((left, right) => left - right);
    const hydroxyLocants = system.functionalGroups
      .filter((group) => group.kind === "alcohol" && system.primaryFunctionalGroup === "ketone")
      .map((group) => group.locant)
      .sort((left, right) => left - right);
    const functionalText = system.primaryFunctionalGroup === "ketone"
      ? `ketone at ${carbonLocantsText(primaryFunctionalLocants)}${hydroxyLocants.length ? ` and hydroxy at ${carbonLocantsText(hydroxyLocants)}` : ""}`
      : system.primaryFunctionalGroup === "alcohol"
        ? `alcohol at ${carbonLocantsText(primaryFunctionalLocants)}`
        : "";
    return [
      {
        number: "01", title: "Fused tetracyclic system",
        explanation: `The fusion graph forms the A–B–C–D chain with ${system.ringSizes.join("-")} rings and ${system.independentCycleCount} independent cycles.`,
      },
      {
        number: "02", title: "Main ring and main bridge",
        explanation: system.mainBridge
          ? `The main ring contains ${system.mainRing.length} atoms. The zero-length main bridge divides it into paths of ${system.mainRingBranches[0].length} and ${system.mainRingBranches[1].length} atoms with the greatest permitted symmetry.`
          : "The topology is recognized, but no main ring and bridge have been validated for naming it.",
      },
      {
        number: "03", title: "Secondary bridges and descriptor",
        explanation: system.vonBaeyerDescriptor
          ? `The two independent secondary bridges are ordered by their lowest locant pairs (${secondaryBridgeText}), giving tetracyclo${system.vonBaeyerDescriptor}.`
          : "No von Baeyer descriptor is emitted when bridge selection is not unambiguous.",
      },
      {
        number: "04", title: system.systematicNameEn ? "Unsaturation, substituents and name" : "Current scope",
        explanation: system.systematicNameEn
          ? `Equivalent von Baeyer numberings first minimize principal-function locants, then multiple-bond locants, and finally prefix locants${functionalText ? `; the structure contains ${functionalText}` : ""}${unsaturationText ? `; it also contains ${unsaturationText}` : ""}${alkylText ? `; additionally, ${alkylText}` : ""}. With ${system.atomIds.length} parent carbons, the resulting name is ${system.systematicNameEn}.`
          : "The core and numbering candidates are retained, but no derivative name is emitted because it contains functional groups or a combination outside this phase.",
      },
    ];
  }
  if (analysis.fusedTricyclic) {
    const system = analysis.fusedTricyclic;
    const primaryLocants = system.functionalGroups
      .filter((group) => group.kind === system.primaryFunctionalGroup)
      .map((group) => group.locant)
      .sort((left, right) => left - right);
    const hydroxyLocants = system.functionalGroups
      .filter((group) => group.kind === "alcohol" && system.primaryFunctionalGroup === "ketone")
      .map((group) => group.locant)
      .sort((left, right) => left - right);
    const functionalSummary = system.primaryFunctionalGroup === "ketone"
      ? `ketone at ${carbonLocantsText(primaryLocants)}${hydroxyLocants.length ? ` and hydroxy at ${carbonLocantsText(hydroxyLocants)}` : ""}`
      : system.primaryFunctionalGroup === "alcohol"
        ? `alcohol at ${carbonLocantsText(primaryLocants)}`
        : "";
    const alkylSummary = [...system.substituents]
      .sort((left, right) => left.locant - right.locant || left.name.localeCompare(right.name, "en"))
      .map((substituent) => `${translateSpanishIupacToOpsin(substituent.name) || substituent.name} at C${substituent.locant}`)
      .join(", ");
    return [
      {
        number: "01", title: "Fused tricyclic system",
        explanation: `The graph contains three fused ${system.ringSizes.join("-")} rings joined by two fusion bonds; their arrangement around the central ring is ${system.topology}.`,
      },
      {
        number: "02", title: "Main ring and main bridge",
        explanation: `The main ring contains ${system.mainRing.length} atoms. The main bridge of length ${system.mainBridge.length} divides it into paths containing ${system.mainRingBranches[0].length} and ${system.mainRingBranches[1].length} atoms.`,
      },
      {
        number: "03", title: "Secondary bridge and descriptor",
        explanation: `The secondary bridge of length ${system.secondaryBridges[0].length} is attached at ${system.secondaryBridges[0].attachmentLocants.join(",")}, giving ${system.vonBaeyerDescriptor}.`,
      },
      {
        number: "04", title: "Functions and unsaturation",
        explanation: [
          functionalSummary ? `The core contains ${functionalSummary}.` : "",
          alkylSummary ? `The alkyl substituents are ${alkylSummary}.` : "",
          system.doubleBondLocants.length || system.tripleBondLocants.length
            ? `Multiple bonds take priority over prefix substituents and are located as ${fusedMultipleBondLocationsText(system, "en")}.`
            : "The core contains no double or triple bonds.",
        ].filter(Boolean).join(" "),
      },
      {
        number: "05", title: "Locant selection",
        explanation: system.primaryFunctionalGroup
          ? `The principal ${system.primaryFunctionalGroup === "ketone" ? "ketone" : "alcohol"} first receives the lowest locant set (${primaryLocants.join(",")}); unsaturation is compared next, followed by prefixes${hydroxyLocants.length ? ", including hydroxy-" : ""}.`
          : [...system.doubleBondLocations, ...system.tripleBondLocations]
          .some((location) => location.compound)
          ? "Among admissible numberings, the number of compound locants is minimized first; cited locants are then compared while temporarily ignoring parenthesized numbers. Substituents resolve any remaining ties."
          : system.substituents.length
          ? `Among equivalent parent numberings, the lowest set of substituent locants (${system.substituents.map((substituent) => substituent.locant).sort((left, right) => left - right).join(",")}) is selected; alphabetical order resolves remaining ties.`
          : "Equivalent parent orientations give the same descriptor, and no substituent breaks the symmetry.",
      },
      {
        number: "06", title: "Systematic name",
        explanation: system.systematicNameEn
          ? `Functional and alkyl prefixes are grouped and cited alphabetically before the parent${alkylSummary ? ` (${alkylSummary})` : ""}: ${system.systematicNameEn}.`
          : `The ${system.parentNameEn} parent numbering is available, but no complete name is emitted when functional groups outside this phase are required.`,
      },
    ];
  }
  if (analysis.fusedBicyclic) {
    const [first, second, third] = analysis.fusedBicyclic.paths;
    const multipleBondText = [
      ...analysis.doubleBondLocants.map((locant) => `C${locant}=C${locant + 1}`),
      ...analysis.tripleBondLocants.map((locant) => `C${locant}≡C${locant + 1}`),
    ].join(", ");
    const primaryFunctionalLocants = analysis.fusedBicyclic.functionalGroups
      .filter((group) => group.kind === analysis.fusedBicyclic?.primaryFunctionalGroup)
      .map((group) => group.locant)
      .sort((left, right) => left - right);
    const functionalPriorityText = analysis.fusedBicyclic.primaryFunctionalGroup === "ketone"
      ? `Ketone is the principal group and first receives the lowest locant set (${primaryFunctionalLocants.join(",")}); remaining alcohol groups are cited as hydroxy-.`
      : analysis.fusedBicyclic.primaryFunctionalGroup === "alcohol"
        ? `Alcohol is the principal group and first receives the lowest locant set (${primaryFunctionalLocants.join(",")}).`
        : "";
    const translatedPrefixDetails = [
      ...analysis.fusedBicyclic.functionalGroups
        .filter((group) => group.kind !== analysis.fusedBicyclic?.primaryFunctionalGroup)
        .map((group) => `hydroxy at C${group.locant}`),
      ...[...analysis.substituents]
        .sort((left, right) => left.locant - right.locant)
        .map((substituent) => `${translateSpanishIupacToOpsin(substituent.name) || substituent.name} at C${substituent.locant}`),
    ].join(", ");
    const fusedSteps: IupacReasoningStep[] = [
      {
        number: "01",
        title: "Fused ring system",
        explanation: "The two rings share exactly two adjacent carbon atoms and their common bond, so they form one fused bicyclic parent.",
      },
      {
        number: "02",
        title: "Bridgeheads and paths",
        explanation: `The shared atoms are the bridgeheads. The three paths between them contain ${first}, ${second}, and ${third} atoms, giving the descriptor [${first}.${second}.${third}].`,
      },
      {
        number: "03",
        title: "Bicyclic numbering",
        explanation: `Numbering starts at a bridgehead and follows the longest path first. ${functionalPriorityText}${multipleBondText ? ` Multiple bonds are considered next (${multipleBondText}).` : ""} Prefixes and substituents are considered last.`.replace(/\s+/g, " ").trim(),
      },
      {
        number: "04",
        title: "Systematic name",
        explanation: `The paths contain ${analysis.fusedBicyclic.atomIds.length} carbon atoms in total; the parent name with its principal group is ${parentName}.`,
      },
    ];
    if (translatedPrefixDetails) {
      fusedSteps.push({
        number: "05",
        title: "Prefixes and locants",
        explanation: `The groups cited as prefixes are ${translatedPrefixDetails}. The complete name is ${englishName}.`,
      });
    }
    return fusedSteps;
  }
  const primaryLabel = analysis.primaryFunctionalLabel
    ? uiText("en", analysis.primaryFunctionalLabel)
    : undefined;
  const primaryLocants=principalLocantOccurrences(analysis);
  const detectedNitroGroups = analysis.functionalGroups.filter((group) => group.kind === "nitro");
  const substituentList = analysis.substituents
    .map((item) => {
      const name = translateSpanishIupacToOpsin(item.name) || item.name;
      return `${item.locant}-${item.complex ? `(${name})` : name}`;
    })
    .join(", ");
  const multipleBonds = [
    ...analysis.doubleBondLocants.map((locant) => `C${locant}=C${locant + 1}`),
    ...analysis.tripleBondLocants.map((locant) => `C${locant}≡C${locant + 1}`),
  ];
  const substituentLocants = analysis.substituents.map((item) => item.locant).sort((left, right) => left - right);
  const substituentLocantsTie = analysis.family === "acyclic" && !primaryLabel
    && !multipleBonds.length && substituentLocants.length > 0
    && compareNumberLists(substituentLocants, reverseAtomLocants(substituentLocants, analysis.mainChain.length)) === 0;
  const equivalentNumbering = steps.some(step => step.nameRole === "numbering" && step.orientationTie === "equivalent");

  return steps.map((step) => {
    let explanation: string;
    let alphabeticalOrder = step.alphabeticalOrder;
    let unsaturationContributions = step.unsaturationContributions;
    if (step.nameRole === "unsaturation") {
      unsaturationContributions = deriveUnsaturationNameContributions(
        analysis, englishName, "en", presentation.generatedNames,
        isLegacyExplanation ? "iupac-1979-legacy-en" : undefined,
      );
      const multiplicity = deriveCyclicKetoneMultiplicityEvidence(analysis, englishName, "en", presentation.generatedNames,
        isLegacyExplanation ? "iupac-1979-legacy-en" : undefined);
      const parentUnsaturationText = unsaturationOverviewText(analysis, unsaturationContributions, "en", multiplicity?.text);
      const substituentUnsaturationText = unsaturatedSubstituentReasoning(molecule, analysis, "en");
      const baseUnsaturationText = parentUnsaturationText || (isLegacyExplanation
        ? legacyStructuralReasoningText(molecule, analysis, englishName, "unsaturation", "en")
        : substituentUnsaturationText || "Each multiple bond in the parent chain is represented in the name by its locant and bond type.");
      explanation = [baseUnsaturationText, parentUnsaturationText && substituentUnsaturationText ? substituentUnsaturationText : ""]
        .filter(Boolean).join(" ");
    } else if (step.number === "01") {
      explanation = retainedReasoning?.function ?? (primaryLabel
        ? exocyclicRingFunction
          ? primaryLabel + " has the highest naming priority and determines the suffix. Its functional carbon is outside the ring and is attached at C"
            + exocyclicRingFunction.attachmentLocant + "."
          : analysis.primaryFunctionalGroup === "alcohol"
            && analysis.functionalGroups.filter((group) => suffixFunctionalGroups.has(group.kind)).length === 1
            && analysis.functionalGroups.filter((group) => group.kind === "alcohol").length === 1
          ? "Alcohol is the principal functional group."
          : `${primaryLabel} has the highest naming priority among the suffix functional groups. It determines the suffix, and the parent skeleton is numbered to give this function the lowest permitted locant.${detectedNitroGroups.length ? " Nitro groups are cited with the nitro- prefix and do not displace this suffix function." : ""}`
        : detectedNitroGroups.length
          ? "The nitro group is detected, but here it is cited with the prefix nitro-. It does not provide a suffix and is not classified as the principal functional group."
          : "Functional-group priority is checked before the parent skeleton is numbered.");
      if (!retainedReasoning && analysis.family === "cycloalkane" && analysis.primaryFunctionalGroup === "ketone"
        && analysis.functionalGroups.filter((group) => group.kind === "ketone").length === 1
        && analysis.functionalGroups.some((group) => group.kind === "ketone"
          && group.carbonIds.some((id) => analysis.mainChain.includes(id) && analysis.numberedAtoms.get(id) === 1))) {
        explanation += ` The carbonyl carbon belongs to the ring and is C1.${isLegacyExplanation ? " In this historical monocyclic ketone form, carbonyl locant 1 is implicit in the suffix." : ""}`;
      }
    } else if (step.number === "02" && isLegacyExplanation) {
      explanation = legacyStructuralReasoningText(molecule, analysis, englishName, "parent", "en");
    } else if (step.number === "03" && isLegacyExplanation) {
      explanation = legacyStructuralReasoningText(molecule, analysis, englishName, "numbering", "en");
    } else if (step.number === "04" && isLegacyExplanation) {
      explanation = legacyStructuralReasoningText(molecule, analysis, englishName, "substituent", "en");
    } else if (step.number === "02") {
      const heterocycleParentRing = heterocycleRing(molecule);
      if (retainedReasoning) {
        explanation = retainedReasoning.parent;
      } else if (structuralParentReasoning) {
        explanation = structuralParentReasoning;
      } else if (arylChainReasoning) {
        explanation = arylChainReasoning.parent;
      } else if (exocyclicRingFunction) {
        const groupLabel = exocyclicRingFunction.kind === "aldehyde" ? "–CHO" : "–COOH";
        const suffix = exocyclicRingFunction.kind === "aldehyde" ? "carbaldehyde" : "carboxylic acid";
        explanation = "The " + analysis.mainChain.length + "-carbon ring is the parent " + parentName
          + ". The carbon of " + groupLabel + " remains outside the ring and is attached at C"
          + exocyclicRingFunction.attachmentLocant + "; the suffix is " + suffix
          + ". The complete name is " + englishName + ".";
      } else if (heterocycleParentRing) {
        explanation = `${heterocycleRingCompositionText(molecule, heterocycleParentRing, "en")} The parent name is ${parentName}; the complete IUPAC name is ${englishName}.`;
      } else if (analysis.family === "cycloalkane") {
        explanation = `The parent is a ring of ${analysis.mainChain.length} carbons. Its cyclic scaffold contributes “cyclo${alkaneRoots[analysis.mainChain.length] ?? ""}”; multiple bonds and the functional suffix are explained separately.`;
      } else {
        const family = analysis.family === "aromatic"
          ? "aromatic ring"
          : analysis.family === "polycyclic"
              ? "ring system"
              : "continuous carbon chain";
        const count = analysis.mainChain.length;
        const carbonCount = `${count} carbon${count === 1 ? "" : "s"}`;
        const outsideParentCount = molecule.atoms.filter(isCarbonAtom).length - count;
        const remainingSubstituents = substituentList && outsideParentCount > 0
          ? ` ${outsideParentCount === 1 ? "The remaining carbon is cited" : `The ${outsideParentCount} remaining carbons are cited`} as ${analysis.substituents.length === 1 ? "a substituent" : "substituents"}: ${substituentList}.`
          : "";
        explanation = `The selected ${family} has ${carbonCount}${primaryLabel ? " and contains the principal function" : ""}.${remainingSubstituents}`;
      }
    } else if (step.number === "03") {
      const unsaturation = multipleBonds.length
        && analysis.doubleBondLocants.length + analysis.tripleBondLocants.length === 1
        ? ` Multiple bonds are located at ${multipleBonds.join(", ")}.`
        : "";
      const laterNumberingCriteria = [
        multipleBonds.length ? "Multiple bonds are considered afterward and do not change this decision." : "",
        substituentLocants.length ? "Substituents are considered afterward and do not change this decision." : "",
      ].filter(Boolean).join(" ");
      explanation = analysis.family === "aromatic"
        ? `${retainedReasoning?.numbering ?? (primaryLabel ? `The suffix function (${primaryLabel}) keeps its numbering priority; prefix locants are considered afterward.` : "Admissible aromatic-ring numberings are compared using the locants of the groups cited as prefixes.")}${aromaticPrefixLocantsText(analysis.substituents, "en") ? ` The assigned numbering places ${aromaticPrefixLocantsText(analysis.substituents, "en")}.` : ""}`
        : hasImplicitAcyclicAldehydeLocant(analysis)
        ? "The aldehyde carbon is part of the parent chain and is assigned position C1. Its position is implicit in the suffix -al, so the locant 1 does not need to be written in the name."
        : (analysis.primaryFunctionalGroup === "ester" || analysis.primaryFunctionalGroup === "carboxylicAcid")
          && primaryLocants.length === 1 && primaryLocants[0] === 1
        ? "The carboxyl carbon belongs to the parent structure and fixes the start of numbering at C1."
        : analysis.family === "cycloalkane" && selectedParentNumberingReasoning(analysis, "en")
        ? selectedParentNumberingReasoning(analysis, "en")!
        : analysis.family === "acyclic" && analysis.mainChain.length === 1 && primaryLabel
        ? primaryLabel === "alcohol"
          ? "The parent chain has one carbon, so there are no alternative directions to compare. The –OH group is at C1: -ol is the functional suffix, while 1 would be its locant and is omitted because the position is unambiguous."
          : `The parent chain has one carbon, so there are no alternative directions to compare. The principal function is at ${carbonLocantsText(primaryLocants)}.`
        : primaryLabel && step.numberingComparison?.criterion === "principal-function"
          && step.numberingComparison.comparison !== 0
        ? `The principal group (${primaryLabel}) resolves the numbering direction: the selected locants are ${carbonLocantsText(step.numberingComparison.selectedLocants)}, whereas numbering from the opposite end would give ${carbonLocantsText(step.numberingComparison.reverseLocants)}. The lower locant set determines the orientation.${primaryLabel === "alcohol" ? ` The -ol suffix expresses the function; ${carbonLocantsText(primaryLocants)} is the locant for the –OH group.` : ""}${laterNumberingCriteria ? ` ${laterNumberingCriteria}` : ""}`
        : primaryLabel && step.numberingComparison?.comparison === 0
          ? `The principal group (${primaryLabel}) has the same locants from either end (${carbonLocantsText(primaryLocants)})${primaryLabel === "alcohol" ? `; the -ol suffix expresses the function and ${carbonLocantsText(primaryLocants)} locates the –OH group` : ""}.`
        : primaryLabel
        ? `Numbering gives the principal group (${primaryLabel}) the lowest permitted locant.${multipleBonds.length ? ` Multiple bonds are considered afterward.${unsaturation}` : ""}${substituentLocants.length ? " Substituents are considered afterward." : ""}`
        : substituentLocantsTie
        ? `Both numbering directions give the same substituent locants (${substituentLocants.join(",")}); neither direction wins this comparison.`
        : multipleBonds.length
        ? `Numbering is chosen from the end that gives the multiple bonds the lowest locants.${unsaturation}${substituentLocants.length ? " Substituents are considered afterward." : ""}`
        : `Numbering is chosen from the end that gives the substituents the lowest locants.`;
      const decisions=step.numberingCriterionComparisons??[];
      const decisive=decisions.find(item=>item.comparison<0);
      if(decisive?.criterion==="substituent-groups"){
        const first=decisive.selectedLocants.findIndex((n,i)=>n!==decisive.alternativeLocants[i]);
        explanation += ` The substituents decide the orientation: ${decisive.selectedLocants.join(",")} is lower than ${decisive.alternativeLocants.join(",")} from the opposite end. At the first point of difference, ${decisive.selectedLocants[first]} is lower than ${decisive.alternativeLocants[first]}.`;
      }else if(decisive?.criterion==="prefix-citation"){
        explanation += ` ${prefixCitationExplanation(decisive.citedPrefix!,decisive.selectedLocants,decisive.alternativeLocants).en}`;
      }else if(step.tetrahedralNumberingDecision){
        explanation += ` ${step.tetrahedralNumberingDecision.explanation.en}`;
      }else if(step.geometricNumberingDecision){
        explanation += ` ${step.geometricNumberingDecision.explanation.en}`;
      }else if(step.orientationTie){
        explanation += step.orientationTie==="equivalent"
          ? " The two orientations are equivalent: reversal preserves bonds and specified configurations."
          : " The compared criteria tie. The available evidence does not establish equivalence of the two orientations.";
      }
      if (analysis.doubleBondLocants.length + analysis.tripleBondLocants.length >= 2) {
        explanation += ` ${multipleUnsaturationReasoningText(molecule, analysis, "en")}`;
      }
      if (exocyclicRingFunction && analysis.family === "cycloalkane") {
        explanation += ` The ring carbon bonded to ${exocyclicRingFunction.kind === "aldehyde" ? "–CHO" : "–COOH"} is assigned locant C${exocyclicRingFunction.attachmentLocant}; the external functional carbon is not part of the ring numbering.`;
      }
      if (suggestedIupacNameWithOmittedLocants(analysis) !== analysis.name
        && !(analysis.primaryFunctionalGroup === "alcohol" && analysis.mainChain.length !== 2)) {
        explanation += analysis.primaryFunctionalGroup === "alcohol"
          ? " The -ol suffix expresses the function; locant 1 is omitted from the preferred IUPAC name because its position is unambiguous."
          : ` The ${analysis.tripleBondLocants.length ? "triple" : "double"} bond joins C1 and C2. In this unsubstituted three-carbon chain, locant 1 is omitted from the preferred IUPAC name because its position is unambiguous.`;
      }
    } else if (step.number === "04" && !isLegacyExplanation && unsaturatedSubstituentIdentityReasoning(molecule, analysis, "en")) {
      explanation = unsaturatedSubstituentIdentityReasoning(molecule, analysis, "en");
    } else if (step.number === "04") {
      explanation = substituentList
        ? `Substituent names and locants follow the selected parent numbering: ${substituentList}.${equivalentNumbering ? " Both directions are equivalent and give these groups the same locants." : ""} Multiplicative prefixes such as di-, tri-, and tetra- are used when the same substituent occurs more than once.`
        : "No carbon substituents need to be added to the parent name.";
    } else if (alphabeticalOrder) {
      alphabeticalOrder = alphabeticalReasoningPresentation(alphabeticalOrder.groups.map(group => ({
        name: group.sourceName, locants: group.locants, complex: group.complex,
      })), "en", englishName)!;
      explanation = alphabeticalOrder.paragraphs.join(" ");
    } else {
      const descriptors = getMainChainStereoDescriptors(molecule, analysis.mainChain, true);
      const tetrahedralDescriptors = getMainChainTetrahedralDescriptors(molecule, analysis.mainChain);
      explanation = descriptors.length || tetrahedralDescriptors.length
        ? `CIP priority rules are applied to every defined stereogenic element. ${[
            ...descriptors.map((descriptor) => {
              const cip = inspectDoubleBondCipPriorities(molecule, descriptor.atomIds[0], descriptor.atomIds[1]);
              const differences = cip?.sides.flatMap((side, index) => {
                const comparison = side[0]?.firstDifference;
              return comparison ? [`at C${descriptor.locant + index}, ${cipElementNames[comparison.higherAtomicNumber]?.[1] ?? "one atom"} outranks ${cipElementNames[comparison.lowerAtomicNumber]?.[1] ?? "the other"}`] : [];
              }) ?? [];
              return `C${descriptor.locant}=C${descriptor.locant + 1} allows geometric isomerism: substituents are compared at each end${differences.length ? `; ${differences.join(" and ")}` : ""}. Descriptor ${descriptor.locant}${descriptor.configuration} places the higher-priority substituents ${descriptor.configuration === "E" ? "on opposite sides" : "on the same side"}`;
            }),
            ...tetrahedralDescriptors.map((descriptor) => `C${descriptor.locant} has configuration ${descriptor.configuration}; the priorities of its four substituents determine the descriptor used in the name`),
          ].join("; ")}.`
        : "Stereochemical descriptors are assigned from molecular geometry using CIP priority rules when the structure requires them.";
    }

    if ((step.nameRole === "function" && !retainedReasoning) || step.nameRole === "substituent") {
      explanation = `${explanation} ${functionalContributionReasoning(analysis, step.nameRole, "en", englishName)}`.trim();
      if (arylChainReasoning) explanation = `${explanation} ${arylChainReasoning[step.nameRole]}`.trim();
    }
    return {
      ...step,
      title: englishReasoningTitle(step.title),
      explanation,
      ...(step.number === "02" ? { parentSelectionEvidence: parentStructureSelectionEvidence(molecule, analysis, "en", parentName,
        isLegacyExplanation ? "iupac-1979-legacy" : "blue-book-2013") } : {}),
      ...(alphabeticalOrder ? { alphabeticalOrder } : {}),
      ...(unsaturationContributions ? { unsaturationContributions } : {}),
    };
  });
}

/** Keep every pedagogical projection on the engine result selected by the UI.
 * Receives existing analyses; never selects or renumbers a chemical parent. */
export function buildActiveIupacReasoning(input: {
  molecule: Molecule;
  analyses: { current: Analysis; legacy: Analysis };
  convention: NomenclatureConvention;
  language: AppLanguage;
  displayedName: string;
  generatedNames: readonly string[];
  canHighlight: boolean;
  enabledAliases?: readonly string[];
  sourceName?: string | null;
  verifiedUnlocantedAlkene?: boolean;
}) {
  const { molecule, convention, language, displayedName, generatedNames, canHighlight } = input;
  const analysis = convention === "current" ? input.analyses.current : input.analyses.legacy;
  const profile: ReasoningNomenclatureProfile = convention === "current" ? "blue-book-2013" : "iupac-1979-legacy";
  const presentation = { profile, displayedName, generatedNames };
  const spanishSteps = buildIupacReasoningSteps(molecule, analysis, input.enabledAliases, input.sourceName, presentation);
  const steps = language === "en"
    ? buildEnglishReasoningSteps(spanishSteps, molecule, analysis, presentation)
    : spanishSteps;
  // A short synthesis belongs in the existing numbering step when the local
  // analysis proves every part of a simple, unbranched alcohol name. Do not
  // infer an assembly for external, partial or otherwise unmatched names.
  const alcoholGroups=analysis.functionalGroups.filter(group=>group.kind==="alcohol");
  const alcoholLocant=alcoholGroups.length===1 ? analysis.numberedAtoms.get(alcoholGroups[0].carbonId) : undefined;
  const root=alkaneRoots[analysis.mainChain.length];
  const displayedRoot=root && (language==="en"?englishIupacRoot(root):root);
  const simpleAlcohol=convention==="current" && analysis.family==="acyclic" && analysis.primaryFunctionalGroup==="alcohol"
    && analysis.functionalGroups.length===1 && analysis.substituents.length===0 && !analysis.doubleBondLocants.length
    && !analysis.tripleBondLocants.length && molecule.atoms.filter(atom=>(atom.element??"C")==="C").length===analysis.mainChain.length
    && displayedRoot && alcoholLocant!==undefined && displayedName===`${displayedRoot}an-${alcoholLocant}-ol`
    && !localNamerCannotSafelyName(molecule,analysis);
  if(simpleAlcohol){
    const parent=steps.find(step=>step.nameRole==="parent"),numbering=steps.find(step=>step.nameRole==="numbering");
    if(parent && !parent.explanation.includes(displayedRoot))parent.explanation+=language==="en"
      ? ` The ${analysis.mainChain.length}-carbon chain contributes the root “${displayedRoot}-”.`
      : ` La cadena de ${analysis.mainChain.length} carbonos aporta la raíz «${displayedRoot}-».`;
    if(numbering)numbering.explanation+=language==="en"
      ? ` Combining the root “${displayedRoot}-”, the saturated parent and locant ${alcoholLocant} with the alcohol suffix “-ol” gives ${displayedName}.`
      : ` Al combinar la raíz «${displayedRoot}-», la cadena saturada y el localizador ${alcoholLocant} con el sufijo de alcohol «-ol» se obtiene ${displayedName}.`;
  }
  const methylidene = convention === "current" && verifyCurrentMethylideneModel(molecule, analysis)
    && displayedName === (language === "en" ? translateSpanishIupacForDisplay(analysis.name) : analysis.name)
    ? analysis.substituents.find(substituent => substituent.name === "metilideno") : undefined;
  const methylideneText = methylidene ? language === "en"
    ? `The =CH₂ group is attached by a double bond at C${methylidene.locant}: methylidene, distinct from a methyl group (–CH₃) attached by a single bond. The double bond is represented in the prefix; double bonds in the parent chain keep their own locants.`
    : `El grupo =CH₂ se une mediante un enlace doble en C${methylidene.locant}: metilideno, distinto del metilo (–CH₃) unido por enlace sencillo. El doble enlace se representa en el prefijo; los dobles enlaces del padre conservan sus propios localizadores.` : "";
  if (methylidene) {
    const parent = steps.find(step => step.nameRole === "parent");
    if (parent) parent.explanation += language === "en"
      ? ` The parent is the ${analysis.mainChain.length}-carbon acyclic chain; the =CH₂ group remains a substituent outside it.`
      : ` El padre es la cadena acíclica de ${analysis.mainChain.length} carbonos; el grupo =CH₂ queda como sustituyente fuera de ella.`;
    const substituent = steps.find(step => step.nameRole === "substituent");
    if (substituent) substituent.explanation += ` ${methylideneText} ${language === "en" ? "The complete name is" : "El nombre completo es"} ${displayedName}.`;
  }
  const nitrogenSubstituents = nitrogenSubstituentsForParent(molecule, analysis).filter((item) => item.supported);
  const nitrogenExplanation = language === "en"
    ? "N locants identify alkyl groups bonded directly to the functional nitrogen, outside the numbered carbon parent."
    : "Los localizadores N identifican grupos alquilo enlazados directamente al nitrógeno funcional, fuera del padre carbonado numerado.";
  if (nitrogenSubstituents.length) {
    const substituentStep = steps.find((step) => step.nameRole === "substituent");
    if (substituentStep) substituentStep.explanation += ` ${nitrogenExplanation}`;
    else {
      const nextStep = steps.findIndex((step) => step.number > "04");
      steps.splice(nextStep < 0 ? steps.length : nextStep, 0, { number: "04", nameRole: "substituent",
        title: language === "en" ? "Substituents on nitrogen" : "Sustituyentes sobre nitrógeno",
        explanation: nitrogenExplanation });
    }
  }
  const fragments = deriveReasoningNameFragments({
    analysis, molecule, convention, language, displayedName, generatedNames, canHighlight, steps,
    verifiedUnlocantedAlkene: input.verifiedUnlocantedAlkene,
  });
  const linearName = convention === "current" ? linearMultipleAttachmentName(molecule, analysis) : undefined;
  const linearStereoName=convention==="current"?linearMultipleAttachmentStereochemicalName(molecule,analysis):undefined;
  const activeAttachmentNames=[linearName,linearStereoName].filter((item):item is string=>Boolean(item))
    .flatMap(item=>[item,stripStereochemicalDescriptors(item)])
    .map(item=>language==="en"?translateSpanishIupacForDisplay(item):item);
  const mappedTetrahedral=convention==="current"?linearAttachmentTetrahedralMapping(molecule,analysis)??[]:[];
  const internalTetrahedral=mappedTetrahedral.filter(item=>item.scope==="substituent").sort((a,b)=>a.locant-b.locant);
  const stereoTerm=internalTetrahedral.length
    ? "("+internalTetrahedral.map(item=>String(item.locant)+item.configuration).join(",")+")-"
      +(language==="en"?translateSpanishIupacForDisplay(analysis.substituents.find(item=>item.attachment)!.name)
        :analysis.substituents.find(item=>item.attachment)!.name)
    :undefined;
  if (linearName && analysis.name === linearName && activeAttachmentNames.includes(displayedName)) {
    const substituent = analysis.substituents[0]!;
    const attachment = substituent.attachment!;
    const step = steps.find(item => item.nameRole === "substituent");
    const term = language === "en" ? translateSpanishIupacForDisplay(substituent.name) : substituent.name;
    const bracketed=stereoTerm?String(substituent.locant)+"-["+stereoTerm+"]":undefined;
    const bracketedPosition=bracketed?displayedName.indexOf(bracketed):-1;
    const unparenthesized=String(substituent.locant)+"-"+term;
    const parenthesized=String(substituent.locant)+"-("+term+")";
    const parenthesizedPosition=displayedName.indexOf(parenthesized);
    const position=bracketedPosition>=0?bracketedPosition
      :parenthesizedPosition>=0?parenthesizedPosition:displayedName.indexOf(unparenthesized);
    const parentheticalPosition=bracketedPosition>=0?bracketedPosition:parenthesizedPosition;
    const termStart=position<0?-1:position+String(substituent.locant).length+(parentheticalPosition>=0?2:1);
    const explanation = language === "en"
      ? `The ${substituent.atomIds.length}-carbon ${term} group is attached to C${substituent.locant} by a C${attachment.order===2?"=":"≡"}C bond.`
      : `El grupo ${term} de ${substituent.atomIds.length} carbonos se une a C${substituent.locant} mediante un enlace C${attachment.order===2?"=":"≡"}C.`;
    if (step && position >= 0) {
      if(!methylidene&&!step.explanation.includes(explanation))step.explanation += ` ${explanation}`;
      const omittedAttachmentGeometry=/^\(((?:\d+[EZ])(?:,\d+[EZ])*)\)-/.exec(linearName);
      const displayedAttachmentName=linearName
        ?language==="en"?translateSpanishIupacForDisplay(stripStereochemicalDescriptors(linearName))
          :stripStereochemicalDescriptors(linearName)
        :undefined;
      if(omittedAttachmentGeometry&&analysis.name===linearName&&displayedName===displayedAttachmentName){
        const descriptors=omittedAttachmentGeometry[1];
        const omittedExplanation=language==="en"
          ? ` The attachment geometry is ${descriptors.split(",").map(item=>item.slice(-1)).join(",")}; the active name omits (${descriptors}) while stereochemistry display is off.`
          : ` La geometría del enlace de unión es ${descriptors.split(",").map(item=>item.slice(-1)).join(",")}; el nombre activo omite (${descriptors}) porque la visualización estereoquímica está desactivada.`;
        if(!step.explanation.includes("the active name omits")&&!step.explanation.includes("el nombre activo omite"))step.explanation+=omittedExplanation;
      }
      const diameter=acyclicCarbonDiameter(molecule);
      const parentStep=steps.find(item=>item.nameRole==="parent");
      const parentRoot=alkaneRoots[analysis.mainChain.length];
      const parentHydride=makeChainName(analysis.mainChain.length,[],[]);
      const parentStructureVerified=diameter===analysis.mainChain.length && Boolean(parentRoot)
        && analysis.chainName===parentHydride && analysis.mainChain.every(id=>molecule.atoms.some(atom=>atom.id===id));
      if(parentStep&&parentStructureVerified){
        const parentName=language==="en"?translateSpanishIupacForDisplay(parentHydride):parentHydride;
        parentStep.explanation += language==="en"
          ? ` The ${diameter}-atom parent hydride is ${parentName}: the numerical term “${parentRoot}-” plus the saturated ending “-ane” (P-21.2.1).`
          : ` El hidruro parental de ${diameter} ${diameter===1?"átomo":"átomos"} es ${parentName}: la raíz numérica «${parentRoot}-» más la terminación saturada «-ano» (P-21.2.1).`;
        const parentBasis=language==="en"
          ? `Blue Book 2013, P-44.3.2 selects an acyclic parent chain by its greater number of skeletal atoms before considering unsaturation. The carbon skeleton is a tree whose longest path has ${diameter} atoms; the selected parent maps to that path. P-21.2.1 forms ${parentName} from “${parentRoot}-” and “-ane”.`
          : `Blue Book 2013, P-44.3.2 selecciona la cadena principal acíclica por su mayor número de átomos esqueléticos antes de considerar la insaturación. El esqueleto carbonado es un árbol cuya ruta más larga tiene ${diameter} átomos y coincide con la cadena principal seleccionada. P-21.2.1 forma ${parentName} a partir de «${parentRoot}-» y «-ano».`;
        if(!parentStep.advancedExplanation?.includes("P-44.3.2"))
          parentStep.advancedExplanation=[parentStep.advancedExplanation,parentBasis].filter(Boolean).join(" ");
      }
      const numberingStep=steps.find(item=>item.nameRole==="numbering");
      const comparison=numberingStep?.numberingCriterionComparisons?.find(item=>item.criterion==="substituent-groups"
        &&item.selectedLocants.includes(substituent.locant)&&item.comparison<0);
      if(numberingStep&&comparison&&!numberingStep.advancedExplanation?.includes("P-14.4")){
        const selected=comparison.selectedLocants.join(","),alternative=comparison.alternativeLocants.join(",");
        numberingStep.advancedExplanation=[numberingStep.advancedExplanation,"IUPAC P-14.4(f); P-14.3.5.",language==="en"
          ? `Compare the locant sets ${selected} and ${alternative} in increasing order. The first point of difference selects C${substituent.locant} of the main chain.`
          : `Se comparan los conjuntos de localizadores ${selected} y ${alternative} en orden creciente. El primer punto de diferencia selecciona C${substituent.locant} de la cadena principal.`].filter(Boolean).join(" ");
      }
      const path = substituent.attachmentPathAtomIds;
      const chainLength = path?.length ?? substituent.atomIds.length;
      const suffix = attachment.order===2?"ilideno":"ilidino";
      const root = alkaneRoots[chainLength];
      const baseEs = `${root}${suffix}`;
      const base = language==="en"?translateSpanishIupacForDisplay(baseEs):baseEs;
      const branchLocants = (substituent.attachmentBranches??[]).map(({locant})=>locant).sort((a,b)=>a-b);
      if(!step.advancedExplanation?.includes("P-29.3.2.1"))
        step.advancedExplanation=[step.advancedExplanation,language==="en"
          ? `Under Blue Book 2013, P-29.3.2.1, the longest substituent chain has ${chainLength} carbons and gives the base prefix ${base} (${root} + “-${attachment.order===2?"ylidene":"ylidyne"}”). The terminal attachment has internal locant 1, which is omitted in that prefix.`
          : `Según el Blue Book 2013, P-29.3.2.1, la cadena más larga del sustituyente tiene ${chainLength} carbonos y da el prefijo base ${base} (${root} + «-${suffix}»). La unión terminal recibe el localizador interno 1, que se omite en ese prefijo.`].filter(Boolean).join(" ");
      if(internalTetrahedral.length&&!step.advancedExplanation.includes("P-91.3")){
        const descriptor=internalTetrahedral.map(item=>String(item.locant)+item.configuration).join(",");
        step.advancedExplanation += language==="en"
          ? " The source graph and CIP analysis verify stereodescriptor "+descriptor+ " under P-91.2; the atom map ties it to the substituent locant, and P-91.3 places R/S before that prefix."
          : " El grafo de origen y el análisis CIP verifican el descriptor estereoquímico "+descriptor+" conforme a P-91.2; el mapa atómico lo vincula al localizador interno, y P-91.3 sitúa R/S delante de ese prefijo.";
      }
      if(branchLocants.length&&!step.advancedExplanation.includes("P-29.4.1")){
        const locants=branchLocants.join(", ");
        step.advancedExplanation += language==="en"
          ? ` Add ${branchLocants.length===1?"the methyl group at internal substituent locant":"the methyl groups at internal substituent locants"} ${locants} to ${base} to form ${term} (P-29.4.1).`
          : ` Se añade a ${base} ${branchLocants.length===1?"el metilo del localizador interno":"los metilos de los localizadores internos"} ${locants} para formar ${term} (P-29.4.1).`;
      }
      if (canHighlight) {
        const group = new Set(substituent.atomIds);
        const bonds = molecule.bonds.filter(([a, b]) => group.has(a) && group.has(b)
          || a === attachment.parentAtomId && b === attachment.rootAtomId
          || b === attachment.parentAtomId && a === attachment.rootAtomId)
          .map(([a, b]) => [a, b] as [number, number]);
        const substituentStart = termStart + (bracketedPosition>=0 ? stereoTerm!.length-term.length : 0);
        const attachmentId = `multiple-attachment:${substituent.locant}`;
        const targetLocant = (atomId:number,locant:number) => ({
          atomIds:[atomId],bondIds:[],explicitTarget:{atomIds:[atomId],bondIds:[],locants:[[atomId,locant] as const]},
        });
        fragments[step.number] = {text:bracketedPosition>=0?stereoTerm!:term,start:termStart,kind:"substituent",
          label:language==="en"?"Substituent and attachment bond":"Sustituyente y enlace de unión",
          atomIds:[...substituent.atomIds,attachment.parentAtomId],bondIds:bonds,semanticId:`substituent:${attachmentId}`};
        if (numberingStep) fragments[numberingStep.number] = {text:String(substituent.locant),start:position,kind:"numbering",
          label:language==="en"?"Main-chain attachment locant":"Localizador de unión en la cadena principal",
          semanticId:`numbering:${attachmentId}`,...targetLocant(attachment.parentAtomId,substituent.locant)};
        const branchPrefix = term.slice(0,term.length-base.length);
        const writtenLocants = /^\d+(?:,\d+)*(?=-)/.exec(branchPrefix)?.[0];
        if (path && writtenLocants && writtenLocants===branchLocants.join(",")) {
          let start = substituentStart;
          fragments[step.number].additionalFragments = branchLocants.map(locant=>{
            const text = String(locant), fragment:ReasoningNameFragment = {text,start,kind:"numbering",
              label:language==="en"?`Locant C${locant} of the substituent`:`Localizador C${locant} del sustituyente`,
              semanticId:`numbering:${attachmentId}:internal:${locant}:${start-substituentStart}`,...targetLocant(path[locant-1]!,locant)};
            start += text.length+1;
            return fragment;
          });
        }
        const parentName = language==="en"?translateSpanishIupacForDisplay(parentHydride):parentHydride;
        if (parentStep && parentStructureVerified && displayedName.endsWith(parentName) && !fragments[parentStep.number]) {
          const parents = new Set(analysis.mainChain);
          fragments[parentStep.number] = {text:parentName,start:displayedName.length-parentName.length,kind:"parent",
            label:language==="en"?"Main chain":"Cadena principal",atomIds:analysis.mainChain,
            bondIds:molecule.bonds.filter(([a,b])=>parents.has(a)&&parents.has(b)).map(([a,b])=>[a,b])};
        }
        const stereoFragments:ReasoningNameFragment[] = [];
        const prefix = /^\(([\dRSEZ,]+)\)-/.exec(displayedName)?.[1];
        const ez = prefix?.split(",").find(token=>token === `${substituent.locant}E` || token === `${substituent.locant}Z`);
        if (ez && linearName.startsWith(`(${ez})-`)) {
          const [a,b] = [attachment.parentAtomId,attachment.rootAtomId].sort((a,b)=>a-b);
          stereoFragments.push({text:ez,start:1+prefix!.indexOf(ez),kind:"stereo",
            label:language==="en"?"E/Z descriptor of the attachment bond":"Descriptor E/Z del enlace de unión",
            semanticId:`stereo:ez:${a}:${b}:descriptor`,atomIds:[a,b],bondIds:[[a,b]]});
        }
        for (const {atomId,configuration,locant,scope} of mappedTetrahedral) {
          const text = `${locant}${configuration}`;
          const internal = scope==="substituent";
          const start = internal ? bracketedPosition>=0 ? termStart+stereoTerm!.indexOf(text) : -1
            : prefix?.split(",").includes(text) ? 1+prefix.indexOf(text) : -1;
          if (start<0) continue;
          stereoFragments.push({text,start,kind:"stereo",
            label:language==="en"?`R/S descriptor at C${locant}${internal?" of the substituent":""}`
              :`Descriptor R/S en C${locant}${internal?" del sustituyente":""}`,
            semanticId:`stereo:rs:${atomId}`,...targetLocant(atomId,locant)});
        }
        if (stereoFragments.length) {
          let stereoStep = steps.find(item=>item.nameRole==="stereo");
          if (!stereoStep) {
            stereoStep={number:"06",nameRole:"stereo",title:language==="en"?"Stereochemistry":"Estereoquímica",explanation:""};
            steps.push(stereoStep);
            steps.sort((a,b)=>a.number.localeCompare(b.number));
          }
          const prior = fragments[stereoStep.number];
          const all = [...stereoFragments,...(prior?[prior,...prior.additionalFragments??[]]:[])
            .filter(part=>!stereoFragments.some(fragment=>fragment.semanticId===part.semanticId))];
          fragments[stereoStep.number] = {...all[0]!,additionalFragments:all.slice(1)};
        }
      }
    }
  }
  if (canHighlight && convention === "current" && analysis.substituents.some(item => item.hydroxyAlkyl || item.aminoAlkyl || item.oxoAlkyl)
    && !localNamerCannotSafelyName(molecule, analysis)) {
    // The accepted branch proof must belong to the current whole-graph analysis,
    // not just to an unchanged side chain in a stale parent/name.
    const current = analyzeMolecule(molecule, input.enabledAliases);
    const projection = (value: Analysis) => JSON.stringify({ name:value.name, chainName:value.chainName, formula:value.formula,
      mainChain:value.mainChain, numbering:[...value.numberedAtoms], doubleBonds:value.doubleBondLocants,
      tripleBonds:value.tripleBondLocants, groups:value.functionalGroups, substituents:value.substituents });
    if (projection(current) === projection(analysis)) {
      const branchFragments = functionalizedBranchFragments({ molecule, analysis, name: displayedName, language, steps });
      if (branchFragments) Object.assign(fragments, branchFragments);
    }
  }
  if (canHighlight && methylidene) {
    const term = language === "en" ? "methylidene" : "metilideno";
    const start = displayedName.indexOf(`${methylidene.locant}-${term}`);
    const substituentStep = steps.find(step => step.nameRole === "substituent");
    const numberingStep = steps.find(step => step.nameRole === "numbering");
    const anchor = analysis.mainChain[methylidene.locant - 1], carbon = methylidene.atomIds[0];
    if (start >= 0 && substituentStep) fragments[substituentStep.number] = {
      text: term, start: start + String(methylidene.locant).length + 1, kind: "substituent",
      label: language === "en" ? "Methylidene =CH₂" : "Metilideno =CH₂", explanation: methylideneText,
      atomIds: [anchor, carbon], bondIds: [[anchor, carbon]], bondType: "double",
      semanticId: `substituent:methylidene:${methylidene.locant}`, locant: methylidene.locant,
    };
    if (start >= 0 && numberingStep) {
      const item: ReasoningNameFragment = { text: String(methylidene.locant), start, kind: "numbering",
        label: language === "en" ? "Methylidene attachment locant" : "Localizador de unión del metilideno", atomIds: [anchor] };
      const previous = fragments[numberingStep.number];
      const same = previous && [previous, ...(previous.additionalFragments ?? [])].find(fragment =>
        fragment.kind === item.kind && fragment.text === item.text && (fragment.start ?? displayedName.indexOf(fragment.text)) === start);
      if (same) Object.assign(same, item);
      else if (previous) (previous.additionalFragments ??= []).push(item);
      else fragments[numberingStep.number] = item;
    }
  }
  if (canHighlight) {
    const substituentStep = steps.find(step => step.nameRole === "substituent");
    if (substituentStep) {
      for (const substituent of analysis.substituents) {
        const translatedName = language === "en"
          ? translateSpanishIupacForDisplay(substituent.name) || substituent.name
          : substituent.name;
        const nameStart = displayedName.indexOf(translatedName);
        if (nameStart < 0 || !substituent.unsaturatedBonds?.length) continue;
        for (const order of [2, 3] as const) {
          const bonds = substituent.unsaturatedBonds.filter(bond => bond.order === order);
          if (!bonds.length) continue;
          const locants = [...new Set(bonds.map(bond => bond.locant))].sort((a, b) => a - b);
          const multiplier = locants.length > 1 ? simplePrefixes[locants.length] ?? `${locants.length}` : "";
          const suffix = language === "en" && order === 3 ? "yn" : order === 2 ? "en" : "in";
          const text = `${locants.join(",")}-${multiplier}${suffix}`;
          const start = displayedName.indexOf(text, nameStart);
          if (start < 0) continue;
          const fragment: ReasoningNameFragment = {
            text, start, kind: "unsaturation",
            label: language === "en" ? "Multiple bonds in the substituent" : "Enlaces múltiples del sustituyente",
            explanation: language === "en"
              ? `The ${bonds.length} ${order === 2 ? "C=C double" : "C≡C triple"} bond${bonds.length === 1 ? "" : "s"} in this substituent are represented by ${text}.`
              : `Los ${bonds.length} ${order === 2 ? "enlaces dobles C=C" : "enlaces triples C≡C"} de este sustituyente se representan con ${text}.`,
            atomIds: [...new Set(bonds.flatMap(bond => bond.atomIds))],
            bondIds: bonds.map(bond => bond.atomIds),
            bondType: order === 2 ? "double" : "triple",
            semanticId: `unsaturation:substituent:${substituent.locant}:${order}`,
          };
          const existing = fragments[substituentStep.number];
          if (existing) (existing.additionalFragments ??= []).push(fragment);
          else fragments[substituentStep.number] = fragment;
        }
      }
    }
  }
  if (canHighlight && nitrogenSubstituents.length
    && (displayedName === analysis.name || generatedNames.includes(displayedName))) {
    const step = steps.find((item) => item.nameRole === "substituent")!;
    const seenNitrogens=new Set<number>();
    for (const match of displayedName.matchAll(/\bN(?:,N)*(?=,|-)/g)) {
      const tail = displayedName.slice(match.index! + match[0].length);
      const linkedSubstituents = nitrogenSubstituents.filter((item) => {
        const name = language === "en" ? translateSpanishIupacToOpsin(item.systematicName) : item.systematicName;
        return new RegExp(`^(?:,\\d+)*-(?:di|tri|tetra)?${name}`).test(tail);
      });
      if (!linkedSubstituents.length) continue;
      const evidence: ReasoningNameFragment = {
        text: match[0], start: match.index, kind: "substituent",
        label: language === "en" ? "Substitution on nitrogen" : "Sustitución sobre nitrógeno",
        explanation:convention==="current"?undefined:nitrogenExplanation,
        atomIds: [...new Set(linkedSubstituents.map(item=>item.nitrogenAtomId))],
        bondIds: [],
        explicitTarget:{atomIds:[...new Set(linkedSubstituents.map(item=>item.nitrogenAtomId))],bondIds:[],locants:[]},
      };
      const term=language==="en"?translateSpanishIupacToOpsin(linkedSubstituents[0]!.systematicName):linkedSubstituents[0]!.systematicName;
      const written=new RegExp(`^-(?:di|tri|tetra)?${term}`).exec(tail)?.[0];
      const additions:ReasoningNameFragment[]=[];
      const nitrogen=linkedSubstituents[0]!.nitrogenAtomId;
      additions.push(evidence);
      if(!seenNitrogens.has(nitrogen)){
        additions.push({text:language==="en"?"Functional nitrogen":"Nitrógeno funcional",
          kind:"numbering",label:language==="en"?"Functional nitrogen":"Nitrógeno funcional",
          semanticId:`nitrogen-atom:${nitrogen}`,structuralReference:"functional-nitrogen",atomIds:[nitrogen],bondIds:[],
          explicitTarget:{atomIds:[nitrogen],bondIds:[],locants:[]}});
        seenNitrogens.add(nitrogen);
      }
      if(written){
        const ids=new Set(linkedSubstituents.flatMap(item=>[item.nitrogenAtomId,...item.atomIds]));
        additions.push({text:written.slice(1),displayText:match[0]+written,
          start:match.index!+match[0].length+1,kind:"substituent",
          label:language==="en"?"Group bonded to nitrogen":"Grupo unido al nitrógeno",
          semanticId:`nitrogen-substituent:${match.index}`,atomIds:[...ids],
          bondIds:molecule.bonds.filter(([a,b])=>ids.has(a)&&ids.has(b)).map(([a,b])=>[a,b])});
      }
      for(const addition of additions){
        const previous=fragments[step.number];
        if(previous)(previous.additionalFragments??=[]).push(addition);
        else fragments[step.number]=addition;
      }
    }
  }
  // The local naming route has its own presentation. Use graph roles only
  // when the displayed name belongs to this local analysis.
  const localSpelling=language==="en"?translateSpanishIupacForDisplay(analysis.name):analysis.name;
  if(convention==="current"&&displayedName===localSpelling){
    const roles=heteroatomEvidence(molecule,analysis.mainChain);
    const parentStep=steps.find(s=>s.nameRole==="parent");
    const functionStep=steps.find(s=>s.nameRole==="function");
    const numberingStep=steps.find(s=>s.nameRole==="numbering");
    const substituentStep=steps.find(s=>s.nameRole==="substituent");
    const en=language==="en";
    const element=(id:number)=>molecule.atoms.find(a=>a.id===id)?.element??"C";
    const append=(step:typeof parentStep,text:string)=>{
      if(step&&!step.explanation.includes(text))step.explanation=[step.explanation,text].filter(Boolean).join(" ");
    };
    const rationale=(step:typeof parentStep,rule:string,text:string)=>{
      if(step&&!step.advancedExplanation?.includes(rule))
        step.advancedExplanation=[step.advancedExplanation,`IUPAC ${rule}. ${text}`].filter(Boolean).join(" ");
    };
    for(const role of roles){
      if(role.role==="carboxyl"||role.role==="ester"||role.role==="amide"){
        if(functionStep)append(functionStep,heteroatomRoleExplanation(role,language));
        if(role.role==="carboxyl")rationale(functionStep,"P-65.1.2.1",en
          ?"An acyclic terminal carboxyl group supplies the acid suffix."
          :"Un carboxilo terminal acíclico aporta el sufijo del ácido.");
        if(role.role==="ester")rationale(functionStep,"P-65.6.3.3.1",en
          ?"A monoester combines the organyl portion with the acid-derived component."
          :"Un monoéster combina la porción orgánica con el componente derivado del ácido.");
        if((role.role==="carboxyl"||role.role==="ester")&&analysis.numberedAtoms.get(role.center)===1&&numberingStep){
          numberingStep.explanation=en
            ? "The carboxyl carbon is position 1 of this acyclic parent. Its position is fixed by the characteristic group."
            : "El carbono carboxílico ocupa la posición 1 de esta estructura acíclica. La función característica fija su posición.";
        }
        if(role.role==="ester"&&functionStep)append(functionStep,en
          ? `The acid-derived and oxygen-bound organic portions contribute to the displayed name “${displayedName}”.`
          : `La porción derivada del ácido y la porción orgánica unida al oxígeno contribuyen al nombre mostrado «${displayedName}».`);
      }
      if(role.role==="ether"&&role.attachment&&substituentStep
        &&(analysis.family!=="acyclic"||analysis.substituents.length!==1)){
        append(substituentStep,heteroatomRoleExplanation(role,language));
      }
      if(role.role==="ether"&&role.attachment&&parentStep&&substituentStep
        &&analysis.family==="acyclic"&&analysis.substituents.length===1){
        const {joining,parent}=role.attachment;
        const outer=analysis.numberedAtoms.get(parent);
        const other=role.atomIds.find(id=>element(id)==="C"&&!analysis.mainChain.includes(id));
        if(element(joining)==="O"&&outer!==undefined&&other!==undefined){
          rationale(substituentStep,"P-63.2.2",en
            ?"An alkoxy prefix includes the oxygen through which the group is attached."
            :"El prefijo alcoxi incluye el oxígeno mediante el que se une el grupo.");
          parentStep.explanation=parentStep.explanation.replace(/El carbono restante se cita como sustituyente:[^.]+\.|The remaining carbon is cited as a substituent:[^.]+\./g,"").trim();
          numberingStep&&(numberingStep.explanation=en
            ? `The ether oxygen is attached at parent position ${outer}. This structural position is omitted from “${displayedName}” when it is unambiguous.`
            : `El oxígeno éter se une a la posición ${outer} de la estructura principal. Esta posición estructural se omite en «${displayedName}» cuando no hay ambigüedad.`);
          substituentStep.explanation=en
            ? `The alkoxy group joins the parent through oxygen. The carbon bonded to that oxygen belongs to the substituent. The displayed name is ${displayedName}.`
            : `El grupo alcoxi se une a la estructura principal mediante oxígeno. El carbono unido a ese oxígeno pertenece al sustituyente. El nombre mostrado es ${displayedName}.`;
          if(numberingStep&&new RegExp("(?:^|[^0-9])"+outer+"-").test(displayedName)){
            numberingStep.explanation=en?`The ether oxygen is attached at parent position ${outer}.`
              :`El oxígeno éter se une a la posición ${outer} de la estructura principal.`;
          }
        }
      }
      if(role.role==="nitro"&&substituentStep){
        append(substituentStep,heteroatomRoleExplanation(role,language));
      }
      if(role.role==="phenolic-hydroxyl"&&functionStep){
        append(functionStep,heteroatomRoleExplanation(role,language));
      }
    }
    if(nitrogenSubstituents.length&&substituentStep){
      const nitrogenGroup=analysis.functionalGroups.find(group=>group.kind===analysis.primaryFunctionalGroup);
      const allNitrogenSubstituents=nitrogenSubstituentsForParent(molecule,analysis);
      const prefixes=allNitrogenSubstituents.every(item=>item.supported)
        ? nitrogenSubstituentPrefixes(nitrogenGroup,analysis.mainChain,molecule,carbonSkeleton(molecule))
        : nitrogenSubstituents.map(item=>`N-${item.systematicName}`);
      const labels=sortFormattedPrefixParts(prefixes
        .map(term=>en?translateSpanishIupacToOpsin(term):term));
      labels.sort((a,b)=>{
        const left=displayedName.indexOf(a),right=displayedName.indexOf(b);
        return left>=0 && right>=0 ? left-right : compareAlphabeticalNames(a,b);
      });
      const list=new Intl.ListFormat(language).format(labels);
      const simple=labels.filter(label=>/^N-[\p{L}]+$/u.test(label));
      const firstTerm=simple[0]?.slice(2);
      const capitalizedFirst=firstTerm ? firstTerm[0].toLocaleUpperCase(language)+firstTerm.slice(1) : "";
      const alphabetical=simple.length===labels.length && simple.length>1
        ? en ? ` ${capitalizedFirst} precedes ${simple[1].slice(2)} alphabetically.`
          : ` ${capitalizedFirst} precede a ${simple[1].slice(2)} por orden alfabético.` : "";
      substituentStep.explanation=en
        ? `N identifies the functional nitrogen. ${list} name the groups bonded directly to it, outside the numbered carbon chain; their prefixes precede the parent name.${alphabetical}`
        : `N identifica el nitrógeno funcional. ${list} nombran los grupos unidos directamente a él, fuera de la cadena carbonada numerada; sus prefijos preceden al nombre principal.${alphabetical}`;
      if(analysis.primaryFunctionalGroup==="amine")rationale(substituentStep,"P-62.2.2",en
        ?"Secondary and tertiary amines can cite groups attached to the functional nitrogen."
        :"Las aminas secundarias y terciarias pueden citar los grupos unidos al nitrógeno funcional.");
      if(analysis.primaryFunctionalGroup==="amide")rationale(substituentStep,"P-66.1.1",en
        ?"Substitution on the amide nitrogen is indicated with a letter locant."
        :"La sustitución sobre el nitrógeno amídico se indica mediante un localizador literal.");
    }
    const ring=(molecule.rings??[]).find(r=>r.atomIds.length===analysis.mainChain.length
      &&r.atomIds.every(id=>analysis.mainChain.includes(id))&&r.atomIds.some(id=>element(id)!=="C"));
    if(ring&&parentStep){
      rationale(parentStep,"P-22.2.1",en
        ?"The retained heteromonocyclic parent has its own ring numbering."
        :"El padre heteromonocíclico retenido tiene su propia numeración anular.");
      const hetero=ring.atomIds.flatMap(id=>{
        const n=analysis.numberedAtoms.get(id);
        return element(id)!=="C"&&n!==undefined?[element(id)+n]:[];
      }).sort((a,b)=>Number(a.slice(1))-Number(b.slice(1)));
      if(hetero.length&&numberingStep){
        append(numberingStep,en
          ?`The conventional ring numbering places ${hetero.join(" and ")} in the skeleton. These atoms belong to the ring.`
          :`La numeración convencional del anillo sitúa ${hetero.join(" y ")} en el esqueleto. Estos átomos forman parte del anillo.`);
      }
      if(hetero.length&&!numberingStep)append(parentStep,en
        ? `The retained ring numbering places ${hetero.join(" and ")} in the ring skeleton.`
        : `La numeración retenida sitúa ${hetero.join(" y ")} en el esqueleto del anillo.`);
      if(substituentStep&&analysis.substituents.length){
        const lines=analysis.substituents.flatMap(sub=>{
          const site=[...analysis.numberedAtoms].find(([,n])=>n===sub.locant)?.[0];
          if(site===undefined||!sub.atomIds?.some(id=>molecule.bonds.some(([a,b])=>a===site&&b===id||b===site&&a===id)))return [];
          const term=en?translateSpanishIupacToOpsin(sub.name):sub.name;
          const position=element(site)+sub.locant;
          return [en?`${term} attaches to ${position}.`:`El grupo ${term} se une a ${position}.`];
        });
        if(lines.length===analysis.substituents.length)substituentStep.explanation=lines.join(" ");
      }
      parentStep.explanation=parentStep.explanation.replace(/nombre IUPAC completo/g,"nombre mostrado").replace(/complete IUPAC name/g,"displayed name");
    }
  }
  return { analysis, profile, displayedName, steps, fragments,
    links: buildReasoningNameLinkParts(displayedName, fragments, steps) };
}

const directionOptions = [
  { label: "Arriba", dx: 0, dy: -1, className: "north" },
  { label: "Izquierda", dx: -1, dy: 0, className: "west" },
  { label: "Derecha", dx: 1, dy: 0, className: "east" },
  { label: "Abajo", dx: 0, dy: 1, className: "south" },
];

const ALKYL_TEMPLATES: AlkylTemplate[] = [
  {
    id: "methyl",
    label: "Metil",
    systematic: "metil",
    formula: "–CH₃",
    atoms: [{ x: 1, y: 0 }],
    connections: [[-1, 0]],
  },
  {
    id: "ethyl",
    label: "Etil",
    systematic: "etil",
    formula: "–CH₂CH₃",
    atoms: [{ x: 1, y: 0 }, { x: 2, y: 0 }],
    connections: [[-1, 0], [0, 1]],
  },
  {
    id: "propyl",
    label: "Propil",
    systematic: "propan-1-il",
    formula: "–(CH₂)₂CH₃",
    atoms: [{ x: 1, y: 0 }, { x: 2, y: 0 }, { x: 3, y: 0 }],
    connections: [[-1, 0], [0, 1], [1, 2]],
  },
  {
    id: "butyl",
    label: "Butil",
    systematic: "butan-1-il",
    formula: "–(CH₂)₃CH₃",
    atoms: [{ x: 1, y: 0 }, { x: 2, y: 0 }, { x: 3, y: 0 }, { x: 4, y: 0 }],
    connections: [[-1, 0], [0, 1], [1, 2], [2, 3]],
  },
  {
    id: "isopropyl",
    label: "Isopropil",
    systematic: "1-metiletil · propan-2-il",
    formula: "–CH(CH₃)₂",
    atoms: [{ x: 1, y: 0 }, { x: 2, y: -1 }, { x: 2, y: 1 }],
    connections: [[-1, 0], [0, 1], [0, 2]],
  },
  {
    id: "isobutyl",
    label: "Isobutil",
    systematic: "2-metilpropil",
    formula: "–CH₂CH(CH₃)₂",
    atoms: [{ x: 1, y: 0 }, { x: 2, y: 0 }, { x: 3, y: -1 }, { x: 3, y: 1 }],
    connections: [[-1, 0], [0, 1], [1, 2], [1, 3]],
  },
  {
    id: "sec-butyl",
    label: "Sec-butil",
    systematic: "butan-2-il",
    formula: "–CH(CH₃)CH₂CH₃",
    atoms: [{ x: 1, y: 0 }, { x: 2, y: -1 }, { x: 2, y: 1 }, { x: 3, y: 1 }],
    connections: [[-1, 0], [0, 1], [0, 2], [2, 3]],
  },
  {
    id: "tert-butyl",
    label: "Terc-butil",
    systematic: "1,1-dimetiletil",
    formula: "–C(CH₃)₃",
    atoms: [{ x: 1, y: 0 }, { x: 2, y: 0 }, { x: 1, y: -1 }, { x: 1, y: 1 }],
    connections: [[-1, 0], [0, 1], [0, 2], [0, 3]],
  },
];

export function canvasCoordinateScaleForCarbonCount(carbonCount: number) {
  if (carbonCount <= 10) return 1;
  if (carbonCount <= 20) return 0.78;
  if (carbonCount <= 50) return 0.5;
  return 0.36;
}

function ringIconPoints(size: number) {
  return Array.from({ length: size }, (_, index) => {
    const angle = -Math.PI / 2 + (index * Math.PI * 2) / size;
    return `${24 + Math.cos(angle) * 16},${24 + Math.sin(angle) * 16}`;
  }).join(" ");
}

function getHistoryVisitorId() {
  const storageKey = "organic-lab-visitor-id";
  const current = window.localStorage.getItem(storageKey);
  if (current && /^[a-zA-Z0-9_-]{20,90}$/.test(current)) return current;

  const generated = window.crypto?.randomUUID
    ? window.crypto.randomUUID()
    : `lab-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
  window.localStorage.setItem(storageKey, generated);
  return generated;
}

function formatHistoryDate(value: string, language: AppLanguage = "es") {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return language === "en" ? "Saved recently" : "Guardado recientemente";
  return new Intl.DateTimeFormat(language === "en" ? "en-US" : "es-CL", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function mergeHistoryEntry(items: HistoryEntry[], next: HistoryEntry, limit = 50) {
  return [next, ...items.filter((item) => item.id !== next.id)]
    .sort((left, right) => Date.parse(right.updatedAt) - Date.parse(left.updatedAt))
    .slice(0, limit);
}

type LocalLibraryState = {
  draft: HistoryEntry | null;
  history: HistoryEntry[];
  saved: HistoryEntry[];
};

export function decodeHistoryEntry(value: unknown): HistoryEntry | null {
  if (!value || typeof value !== "object") return null;
  const entry = value as HistoryEntry & { viewModeVersion?: unknown; viewMode?: unknown };
  if (!entry.molecule?.atoms?.length) return null;
  const persistedVersion = entry.viewModeVersion === 2 ? 2 : 1;
  const decoded = persistedVersion === 2
    ? decodeViewModeV2(entry.viewMode)
    : { ok: true as const, viewMode: decodeViewModeV1(entry.viewMode) ?? "semi-developed" };
  const requestedMode = decoded.ok ? decoded.viewMode : "semi-developed";
  const viewMode = requestedMode === "condensed" && getCondensedUnavailableReason(entry.molecule)
    ? "semi-developed"
    : requestedMode;
  return {
    ...entry,
    viewMode,
  };
}

type LocalLibraryWritePayload = {
  name: string;
  formula: string;
  family: string;
  molecule: Molecule;
  viewMode: ViewMode;
  updateDraft?: boolean;
};

const localLibraryStorageKey = "organic-lab-history-v1";
function usesLocalLibrary() {
  return document.documentElement.dataset.labDeployment === "static"
    || window.location.hostname.endsWith(".github.io")
    || window.location.protocol === "file:";
}

async function resolveNameStructure(name: string): Promise<NameStructureResolution> {
  if (!usesLocalLibrary() && !/^(cis|trans)\s*[-–—−]/i.test(name.trim())) {
    try {
      const response = await fetch("/api/name-to-structure", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const data = await response.json() as NameStructureResolution & { error?: string };
      if (response.ok && data.smiles) return data;
    } catch {
      // The direct public OPSIN request below also works if the Sites route is
      // temporarily unavailable.
    }
  }

  const directResult = await resolveChemicalName(name);
  if (directResult.ok) return directResult.value;
  throw new Error(`${directResult.error}${directResult.detail ? ` ${directResult.detail}` : ""}`);
}

const COMPLEX_NAME_LIMIT_MESSAGE = "El motor no puede interpretar esta estructura compleja en este momento.";
const COMPLEX_NAME_UNAVAILABLE_MESSAGE = "Nombre no disponible para estructuras complejas";
const STEREOCHEMISTRY_STORAGE_KEY = "hydrocarbon-lab-show-stereochemistry";

/** Every extra ring branch must belong to a complete graph-derived aryl proof. */
function hasUnrepresentedArylSubstitution(molecule: Molecule, analysis: Analysis) {
  if (analysis.family !== "acyclic") return false;
  for (const ring of molecule.rings ?? []) {
    if (ring.kind !== "aromatic" || ring.atomIds.some((id) => analysis.mainChain.includes(id))
      || !ring.atomIds.some((id) => atomNeighbors(id, molecule).some(({ atomId }) =>
        !ring.atomIds.includes(atomId) && !analysis.mainChain.includes(atomId)))) continue;
    const expected = describeMonomethylPhenyl(molecule, ring, analysis.mainChain);
    if (!expected) return true;
    const substituent = analysis.substituents.find((item) => item.aryl?.attachmentAtomId === expected.attachmentAtomId);
    if (!substituent?.aryl || !substituent.complex
          || substituent.name !== monomethylPhenylNameEs(expected)
          || JSON.stringify(substituent.aryl) !== JSON.stringify(expected)
          || substituent.atomIds.length !== expected.atomIds.length
          || expected.atomIds.some((id) => !substituent.atomIds.includes(id))
          || analysis.mainChain[substituent.locant - 1] !== expected.parentAttachmentAtomId
          || !analysis.name.includes(`${substituent.locant}-(${monomethylPhenylNameEs(expected)})`)) return true;
  }
  return false;
}

function hasUnadjudicatedAlkylDecoratedArylSideChain(
  molecule:Molecule,parentAtomIds:readonly number[],principalGroup:FunctionalGroupKind|undefined,
) {
  if(principalGroup!=="alcohol"&&principalGroup!=="amine")return false;
  const parentIds=new Set(parentAtomIds);
  return (molecule.rings??[]).some(ring=>ring.kind==="aromatic"&&ring.atomIds.length===6
    &&ring.atomIds.some(ringAtom=>atomNeighbors(ringAtom,molecule).some(({atomId})=>parentIds.has(atomId)))
    &&ring.atomIds.some(ringAtom=>atomNeighbors(ringAtom,molecule).some(({atomId})=>
      !ring.atomIds.includes(atomId)&&!parentIds.has(atomId)&&getElement(getAtom(atomId,molecule)!)==="C")));
}

export function localNamerCannotSafelyName(molecule: Molecule, analysis: Analysis) {
  if (analysis.family === "acyclic" && molecule.atoms.some(atom =>
    (atom.element === "O" || atom.element === "N")
    && !analysis.functionalGroups.some(group => group.atomIds.includes(atom.id)))) return true;
  const linearName = linearMultipleAttachmentName(molecule, analysis);
  if (linearName && analysis.name === linearName) return false;
  if (analysis.substituents.some(item => item.unsupported)) return true;
  if (analysis.cyclicUnsupported) return true;
  const numberedParent=new Set(analysis.mainChain);
  // Absolute tetrahedral parity outside the parent is not yet reconstructed
  // by the multiple-bond substituent proof. Keep those names out of local
  // presentation until the R/S atom map is independently verified.
  if (molecule.atoms.some(atom=>atom.tetrahedralParity)
    && molecule.bonds.some(([a,b,order=1])=>order>1&&numberedParent.has(a)!==numberedParent.has(b)
      &&getElement(getAtom(a,molecule)!)==="C"&&getElement(getAtom(b,molecule)!)==="C")) return true;
  // The local stereo formatter projects onto the numbered parent. A configured
  // double bond in another scope must not lose its descriptor on presentation.
  if(molecule.bonds.some(([a,b,order=1,stereo])=>order>1 && stereo!==undefined
    && getElement(getAtom(a,molecule)!)==="C" && getElement(getAtom(b,molecule)!)==="C"
    && !(numberedParent.has(a)&&numberedParent.has(b))))return true;
  if (analysis.cyclicParent1979) return false;
  molecule = perceiveNamingRings(molecule).molecule;
  if (analysis.saturatedFused1979?.status === "SUPPORTED") return false;
  if (analysis.retainedFused) return analysis.retainedFused.status !== "SUPPORTED";
  if(findExactDecalinFusion(molecule)&&analysis.mainChain.length===molecule.atoms.length
    &&analysis.mainChain.every(id=>molecule.atoms.some(atom=>atom.id===id)))return false;
  // A benzamide N directly bonded to a second aromatic ring requires an
  // N-aryl grammar. The generic multi-ring selector can otherwise choose
  // that ring as parent and silently omit it from the emitted local name.
  const amide=analysis.functionalGroups.find(group=>group.kind==="amide" && group.kind===analysis.primaryFunctionalGroup);
  if(amide && (molecule.rings?.length??0)===2 && molecule.rings!.some(ring=>ring.kind==="aromatic"
    && ring.atomIds.some(id=>atomNeighbors(id,molecule).some(n=>n.atomId===amide.carbonId)))
    && molecule.rings!.some(ring=>ring.kind==="aromatic" && ring.atomIds.some(id=>
      atomNeighbors(id,molecule).some(n=>n.atomId===amide.heteroAtomId))))return true;
  if (hasUnrepresentedArylSubstitution(molecule, analysis)) return true;
  if (nitrogenSubstituentsForParent(molecule, analysis).some((item) => !item.supported)) return true;
  if (heterocycleHasUnrepresentedHydroxylGroups(molecule)) return true;
  const heterocycle = heterocycleRing(molecule);
  if (heterocycle && !registeredHeterocycleParentForRing(molecule, heterocycle)) return true;
  // Recognised fused parents with a complete graph-based descriptor are safe;
  // other shared-ring topologies remain deliberately unsupported.
  if (hasSharedRingAtoms(molecule)) {
    return !analysis.fusedBicyclic
      && !analysis.fusedTricyclic?.systematicName
      && !analysis.fusedTetracyclic?.systematicName
      && !analysis.steroidSystem?.constitutionNameEs;
  }
  const parentAtoms = new Set(analysis.mainChain);
  if (!parentAtoms.size) return false;
  const skeleton = carbonSkeleton(molecule);

  // A multiplicative principal suffix and the same function inside a branch
  // need distinct interactive evidence for every suffix group and the branch.
  // The current reasoning grammar cannot establish that distinction yet.
  // Keep the generated structural analysis, but do not admit it as a name
  // with validated reasoning until those regions can be represented.
  const principal = analysis.primaryFunctionalGroup;
  const principalGroups = analysis.functionalGroups.filter(group => group.kind === principal);
  if (analysis.family === "acyclic" && principal
    && principalGroups.filter(group => group.carbonIds.some(id => parentAtoms.has(id))).length > 1
    && principalGroups.some(group => !group.carbonIds.some(id => parentAtoms.has(id)))) return true;

  // The local namer is reliable when a secondary functional group is directly
  // on the chosen parent skeleton. Once that group lives inside a carbon
  // substituent, it needs its own substituent numbering (e.g. 2-oxopropyl).
  // Returning an incomplete parent-only name is worse than explicitly saying
  // that this structure is outside the local naming grammar.
  return analysis.functionalGroups.some((group) => {
    if (!group.carbonIds.length) return false;
    const directlyOnParent = group.carbonIds.some((carbonId) => parentAtoms.has(carbonId));
    if (directlyOnParent) return false;

    // Ring carboxylic derivatives are deliberately named from an exocyclic
    // carbonyl carbon (benzoic acid, carboxamide, carbaldehyde, etc.), so that
    // case is supported even though the functional carbon is not a ring atom.
    const supportedExocyclicRingSuffix = analysis.family !== "acyclic"
      && group.kind === analysis.primaryFunctionalGroup
      && (group.kind === "carboxylicAcid"
        || group.kind === "ester"
        || group.kind === "amide"
        || group.kind === "nitrile"
        || group.kind === "aldehyde");
    if (supportedExocyclicRingSuffix) return false;

    if (analysis.family === "acyclic" && (group.kind === "aldehyde" || group.kind === "ketone")
      && group.kind !== analysis.primaryFunctionalGroup
      && analysis.functionalGroups.some(item => item.kind === analysis.primaryFunctionalGroup
        && item.carbonIds.some(id => parentAtoms.has(id)))
      && analysis.functionalGroups.filter(item => (item.kind === "aldehyde" || item.kind === "ketone")
        && item.kind !== analysis.primaryFunctionalGroup).length === 1) {
      const detected = detectFunctionalGroups(molecule);
      const groupsMatch = detected.length === analysis.functionalGroups.length && detected.every(actual =>
        analysis.functionalGroups.some(recorded => recorded.id === actual.id && recorded.kind === actual.kind
          && recorded.carbonId === actual.carbonId && recorded.heteroAtomId === actual.heteroAtomId
          && recorded.alkylCarbonId === actual.alkylCarbonId
          && recorded.atomIds.length === actual.atomIds.length && actual.atomIds.every(id => recorded.atomIds.includes(id))
          && recorded.carbonIds.length === actual.carbonIds.length && actual.carbonIds.every(id => recorded.carbonIds.includes(id))));
      const parentConnected = analysis.mainChain.slice(1).every((id,index) => {
        const bonds = molecule.bonds.filter(([a,b]) => a === id && b === analysis.mainChain[index]
          || b === id && a === analysis.mainChain[index]);
        const expectedOrder = analysis.doubleBondLocants.includes(index + 1) ? 2
          : analysis.tripleBondLocants.includes(index + 1) ? 3 : 1;
        return bonds.length === 1 && getBondOrder(bonds[0]) === expectedOrder;
      });
      const component = analysis.substituents.find(item => item.oxoAlkyl?.oxo.groupId === group.id);
      const proof = component?.oxoAlkyl;
      const current = proof && groupsMatch && parentConnected
        && inspectOxoalkyl(molecule, analysis.mainChain, proof.parentAtomId, proof.rootAtomId, detected);
      const expectedName = current ? functionalizedAlkylName(current, "oxo") : null;
      const fragment = component && expectedName ? formatSubstituentGroups([component])[0] : "";
      const index = fragment ? analysis.name.indexOf(fragment) : -1;
      if (component && proof && current && expectedName && JSON.stringify(proof) === JSON.stringify(current)
        && current.oxo.kind === group.kind && current.oxo.carbonId === group.carbonId
        && current.oxo.oxygenId === group.heteroAtomId
        && component.locant === analysis.mainChain.indexOf(current.parentAtomId) + 1
        && component.name === expectedName && component.complex
        && index >= 0 && (index === 0 || !/[0-9,]/.test(analysis.name[index - 1]))
        && component.atomIds.length === current.atomIds.length
        && current.atomIds.every(id => component.atomIds.includes(id))) return false;
    }

    // Accept a supported branch function only after rebuilding and checking its complete
    // graph evidence against the current molecule and the emitted component.
    if (analysis.family === "acyclic" && (group.kind === "alcohol" || group.kind === "amine")) {
      const hydroxy = group.kind === "alcohol";
      const component = analysis.substituents.find(item => hydroxy
        ? item.hydroxyAlkyl?.hydroxy.oxygenId === group.heteroAtomId
        : item.aminoAlkyl?.amino.nitrogenId === group.heteroAtomId);
      const proof = hydroxy ? component?.hydroxyAlkyl : component?.aminoAlkyl;
      const currentHydroxy = proof && hydroxy && inspectHydroxyalkyl(molecule, analysis.mainChain, proof.parentAtomId, proof.rootAtomId, analysis.functionalGroups);
      const currentAmino = proof && !hydroxy && analysis.functionalGroups.filter(item => item.kind === "amine").length === 1
        && inspectAminoalkyl(molecule, analysis.mainChain, proof.parentAtomId, proof.rootAtomId, analysis.functionalGroups);
      const current = currentHydroxy || currentAmino;
      const represented = currentHydroxy ? currentHydroxy.hydroxy : currentAmino ? currentAmino.amino : null;
      const expectedName = current ? functionalizedAlkylName(current, hydroxy ? "hydroxy" : "amino") : null;
      const peers = expectedName ? analysis.substituents.filter(item => (hydroxy ? item.hydroxyAlkyl : item.aminoAlkyl) && item.name === expectedName) : [];
      const fragment = peers.length ? formatSubstituentGroups(peers)[0] : "";
      const fragmentIndex = fragment ? analysis.name.indexOf(fragment) : -1;
      const hasBoundedFragment = fragmentIndex >= 0
        && (fragmentIndex === 0 || !/[0-9,]/.test(analysis.name[fragmentIndex - 1]));
      if (component && proof && current && represented && expectedName && JSON.stringify(proof) === JSON.stringify(current)
        && represented.carbonId === group.carbonId
        && component.locant === analysis.mainChain.indexOf(current.parentAtomId) + 1
        && component.name === expectedName && hasBoundedFragment
        && component.atomIds.length === current.atomIds.length
        && current.atomIds.every(id => component.atomIds.includes(id))) return false;
    }

    // A simple acyl group is a complete, supported substituent grammar
    // (acetil, propionil, butiril, ...), rather than an unnamed oxo branch.
    if (simpleAcylPrefixName(group, analysis.mainChain, skeleton)) return false;

    return true;
  });
}

/**
 * An unrepresented heteroatom makes the local name incomplete. This coverage
 * check also protects the dock while a verified external context is loading.
 */
export function externalCandidateNeedsNeutralLocalName(molecule: Molecule, analysis: Analysis) {
  // The retained matcher accounts for every atom, including its bounded
  // methyl/halogen prefixes, without using the chain formatter's group model.
  if (analysis.retainedFused?.status === "SUPPORTED") return false;
  if (localNamerCannotSafelyName(molecule, analysis)) return true;
  const representedAtomIds = new Set([
    ...analysis.mainChain,
    ...analysis.substituents.flatMap((substituent) => substituent.atomIds),
    ...analysis.functionalGroups.flatMap((group) => group.atomIds),
  ]);
  // Mixed ring/side-chain hydroxyl names can otherwise omit the carbon
  // skeleton of the side chain. Require complete carbon coverage before
  // presenting this local name; a reconciled external name remains available.
  const hydroxylCarbons=analysis.functionalGroups.filter(group=>group.kind==="alcohol").map(group=>group.carbonId);
  const aromaticCarbons=new Set((molecule.rings??[]).filter(ring=>ring.kind==="aromatic").flatMap(ring=>ring.atomIds));
  if(hydroxylCarbons.some(id=>aromaticCarbons.has(id)) && hydroxylCarbons.some(id=>!aromaticCarbons.has(id))
    && molecule.atoms.some(atom=>atom.element==="C"&&!representedAtomIds.has(atom.id)))return true;
  return molecule.atoms.some((atom) => atom.element && atom.element !== "C" && !representedAtomIds.has(atom.id));
}

/** Legacy availability must be evaluated with its own parent selection. */
export function legacyLocalNameIsUnavailable(molecule: Molecule, analysis: Analysis) {
  if(analysis.name===COMPLEX_NAME_UNAVAILABLE_MESSAGE)return true;
  const model=buildLegacyEnglishNameModel(molecule,analysis,analysis.name);
  if(model.unavailableReason)return true;
  if(!externalCandidateNeedsNeutralLocalName(molecule,analysis))return false;
  // The current-profile namer can reject a graph that the bounded 1979 path
  // names and proves. Only that complete graph-checked translation may lift
  // the local availability gate; an English-looking candidate is insufficient.
  const englishName=generateLegacyEnglishName(model).name;
  if(!model.unavailableReason&&englishName!=="-"){
    return translateLegacyEnglishToSpanish({graph:molecule,model,englishName}).status!=="TRANSLATED_FROM_LEGACY_EN";
  }
  return true;
}

/** One resolution feeds display, clipboard/export availability and pedagogy.
 * ES lexical availability, EN availability and chemical safety are distinct. */
export function resolveLegacyNomenclature(molecule: Molecule, analysis: Analysis,
  sourceName=analysis.name, options: {stereochemistry?:boolean}={}) {
  const historicalHeterocycle = nameLegacyMonocyclicNitrogenHeterocycle(molecule);
  const chemicallyAvailable=Boolean(historicalHeterocycle)||!legacyLocalNameIsUnavailable(molecule,analysis);
  const englishModel=buildLegacyEnglishNameModel(molecule,analysis,sourceName,options);
  const symmetricAmine=chemicallyAvailable?legacySymmetricAliphaticAmineNames(molecule,englishModel):undefined;
  const englishName=chemicallyAvailable&&legacyEnglishProfileIsSupportedForMolecule(molecule)
    ?symmetricAmine?.english??generateLegacyEnglishName(englishModel).name:"-";
  const sourceBase = stripStereochemicalDescriptors(sourceName);
  const nativePolyene = analysis.family === "acyclic" && !analysis.primaryFunctionalGroup
    && analysis.doubleBondLocants.length >= 2 && !analysis.tripleBondLocants.length
    // The new spelling itself also claims polyene coverage, even if a caller
    // supplies it alongside an unrelated analyzed family.
    || !/ciclo/i.test(sourceBase) && /a-\d+(?:,\d+)+-(?:di|tri|tetra|penta|hexa|hepta|octa)eno$/i.test(sourceBase);
  const nativeSpanishName=chemicallyAvailable && !englishModel.requiresCompositionalTranslation && (!nativePolyene
    || sourceBase === stripStereochemicalDescriptors(analysis.name)
      && sourceName.slice(0, sourceName.length - sourceBase.length) === (englishModel.stereochemicalPrefix ?? "")
      && verifyLegacyAcyclicPolyeneModel(molecule, englishModel))
    ?applyNomenclatureConvention(legacySpanishFormatterInput(analysis,sourceName),"iupac-1979-es","es"):"-";
  const spanishResolution=resolveLegacySpanish({graph:molecule,model:englishModel,englishName,nativeSpanishName,chemicallyAvailable});
  const project=(model:LegacyEnglishNameModel,name:string,translated=false):Analysis=>{
    if (translated && model.parent.kind === "heterocycle" && model.parent.atomIds.length === historicalHeterocycle?.atomLocants.size) {
      return { ...analysis, name, mainChain: [...model.parent.atomIds],
        numberedAtoms: new Map(model.parent.atomIds.map((id, i) => [id, i + 1])), substituents: [] };
    }
    if((model.parent.kind!=="aromatic"&&!(translated&&model.parent.kind==="chain"))||model.parent.atomIds.length!==analysis.mainChain.length)return analysis;
    return {...analysis,name,mainChain:[...model.parent.atomIds],numberedAtoms:new Map(model.parent.atomIds.map((id,i)=>[id,i+1])),
      substituents:analysis.substituents.map((s,i)=>({...s,locant:model.substituents[i]?.locant??s.locant,
        name:model.substituents[i]?.systematicName??s.name,complex:model.substituents[i]?.complex??s.complex}))};
  };
  const spanishAnalysis=spanishResolution.status==="TRANSLATED_FROM_LEGACY_EN"
    ?project(spanishResolution.model,spanishResolution.name,true):analysis;
  let englishAnalysis=project(englishModel,englishName);
  if(analysis.retainedFused?.status==="SUPPORTED"&&analysis.retainedFused.englishLocants) {
    const locants=analysis.retainedFused.englishLocants;
    englishAnalysis={...analysis,mainChain:[...locants.keys()],numberedAtoms:new Map([...locants].filter(([,l])=>/^\d+$/.test(l)).map(([id,l])=>[id,Number(l)])),
      retainedFused:{...analysis.retainedFused,locants}};
  }
  return {chemicallyAvailable,nativeSpanishName,englishName,englishModel,spanishResolution,spanishAnalysis,englishAnalysis};
}

/** A single explicitly configured parent alkene may omit its descriptor locant.
 * The remaining name must match the locally generated name exactly. */
export function compatibleUnlocantedAlkeneName(molecule: Molecule, analysis: Analysis, activeName: string, localName: string): boolean {
  const stereogenicBonds = molecule.bonds.filter(([a, b, order = 1]) =>
    order === 2 && isDoubleBondEZToggleAvailable(molecule, a, b));
  if (stereogenicBonds.length !== 1) return false;
  const descriptors = getMainChainStereoDescriptors(molecule, analysis.mainChain, true);
  if (descriptors.length !== 1) return false;
  const descriptor = descriptors[0]!;
  if (analysis.numberedAtoms.get(descriptor.atomIds[0]) !== descriptor.locant
    || analysis.numberedAtoms.get(descriptor.atomIds[1]) !== descriptor.locant + 1) return false;
  const prefix = /^(ácido )?\((\d+)([EZ])\)-/.exec(localName);
  if (!prefix || Number(prefix[2]) !== descriptor.locant || prefix[3] !== descriptor.configuration) return false;
  const unlocanted = `${prefix[1] ?? ""}(${descriptor.configuration})-${localName.slice(prefix[0].length)}`;
  return activeName === unlocanted;
}

export function externalCandidateLocalDisplayName(molecule: Molecule, analysis: Analysis, language: AppLanguage) {
  if (externalCandidateNeedsNeutralLocalName(molecule, analysis)) {
    return language === "en"
      ? "Local IUPAC name unavailable for this structure"
      : "Nombre IUPAC local no disponible para esta estructura";
  }
  return stripStereochemicalDescriptors(analysis.name);
}

/** The canvas context is already checked against the current graph by its resolver. */
export function pubChemIdentityForNomenclature(
  currentSmiles: string,
  selectedIdentity: PubChemStructureIdentity | null,
  context: CompoundContext | null,
): PubChemStructureIdentity | null {
  if (selectedIdentity?.smiles === currentSmiles) return selectedIdentity;
  if (context?.identityKey !== compoundIdentityKey({ canonicalSmiles: currentSmiles }) || !context.pubchem) return null;
  return {
    cid: context.pubchem.cid,
    ...(context.pubchem.inchiKey ? { inchiKey: context.pubchem.inchiKey } : {}),
    ...(context.pubchem.molecularFormula ? { molecularFormula: context.pubchem.molecularFormula } : {}),
    ...(context.pubchem.iupacName ? { iupacName: context.pubchem.iupacName } : {}),
    smiles: currentSmiles,
  };
}

function usesNitrogenLocants(value: string) {
  const normalized = value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, "")
    .toLocaleLowerCase("es");
  return /(?:amina|amine|amida|amide|anilina|aniline)/.test(normalized)
    && /(^|[-,(])n(?=[,-])/.test(normalized);
}

function usesSupportedParenthesizedSubstituent(value: string) {
  const normalized = value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, "")
    .toLocaleLowerCase("es");
  const groups = [...normalized.matchAll(/\(([^()]*)\)/g)].map((match) => match[1]);
  return groups.some((group) => /[a-z]/.test(group)
    && !/^\d*[ersz](?:,\d*[ersz])*$/.test(group));
}

function preservesSourceName(value: string) {
  return usesNitrogenLocants(value) || usesSupportedParenthesizedSubstituent(value);
}

function normalizeNomenclatureDisplayName(value: string) {
  return value.normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase("en");
}

function shouldTryAdvancedNameParserFirst(value: string) {
  const normalized = value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("es");
  let depth = 0;
  for (const character of normalized) {
    if (character === "(") depth += 1;
    if (character === ")") depth -= 1;
    if (depth < 0) return false;
  }
  if (depth !== 0) return false;
  return /\([^()]*[a-z][^()]*\)/.test(normalized)
    && /(?:oico|dioico|oato\s+de|ona|one|ol|al)$/.test(normalized.trim());
}

function readLocalLibrary(): LocalLibraryState {
  try {
    const stored = window.localStorage.getItem(localLibraryStorageKey);
    if (!stored) return { draft: null, history: [], saved: [] };
    const parsed = JSON.parse(stored) as Partial<{ draft: unknown; history: unknown[]; saved: unknown[] }>;
    return {
      draft: decodeHistoryEntry(parsed.draft),
      history: Array.isArray(parsed.history)
        ? parsed.history.map(decodeHistoryEntry).filter((entry): entry is HistoryEntry => entry !== null).slice(0, 50)
        : [],
      saved: Array.isArray(parsed.saved)
        ? parsed.saved.map(decodeHistoryEntry).filter((entry): entry is HistoryEntry => entry !== null).slice(0, 200)
        : [],
    };
  } catch {
    return { draft: null, history: [], saved: [] };
  }
}

function writeLocalLibrary(state: LocalLibraryState) {
  // Existing unversioned rows load as V1; subsequent edits write explicit V2.
  const serializeEntry = (entry: HistoryEntry | null) => entry
    ? { ...entry, viewModeVersion: 2, viewMode: encodeViewModeV2(entry.viewMode) }
    : null;
  window.localStorage.setItem(localLibraryStorageKey, JSON.stringify({
    draft: serializeEntry(state.draft),
    history: state.history.map((entry) => serializeEntry(entry)),
    saved: state.saved.map((entry) => serializeEntry(entry)),
  }));
}

function makeLocalEntry(payload: LocalLibraryWritePayload, existing?: HistoryEntry) {
  const now = new Date().toISOString();
  return {
    id: existing?.id ?? (window.crypto?.randomUUID
      ? window.crypto.randomUUID()
      : `local-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`),
    name: payload.name,
    formula: payload.formula,
    family: payload.family,
    molecule: cloneMolecule(payload.molecule),
    viewMode: payload.viewMode,
    atomCount: payload.molecule.atoms.length,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  } satisfies HistoryEntry;
}

function findMatchingLocalEntry(items: HistoryEntry[], payload: LocalLibraryWritePayload) {
  const signature = JSON.stringify({ molecule: payload.molecule, viewMode: payload.viewMode });
  return items.find((entry) => JSON.stringify({
    molecule: entry.molecule,
    viewMode: entry.viewMode,
  }) === signature);
}

function saveLocalHistoryEntry(payload: LocalLibraryWritePayload) {
  const state = readLocalLibrary();
  const entry = makeLocalEntry(payload, findMatchingLocalEntry(state.history, payload));
  writeLocalLibrary({
    ...state,
    history: mergeHistoryEntry(state.history, entry),
    draft: payload.updateDraft === false ? state.draft : entry,
  });
  return entry;
}

function saveLocalSavedEntry(payload: LocalLibraryWritePayload) {
  const state = readLocalLibrary();
  const entry = makeLocalEntry(payload, findMatchingLocalEntry(state.saved, payload));
  writeLocalLibrary({
    ...state,
    saved: mergeHistoryEntry(state.saved, entry, 200),
  });
  return entry;
}

function removeLocalLibraryEntry(id: string, section: LibrarySection) {
  const state = readLocalLibrary();
  writeLocalLibrary(section === "history"
    ? {
        ...state,
        draft: state.draft?.id === id ? null : state.draft,
        history: state.history.filter((entry) => entry.id !== id),
      }
    : {
        ...state,
        saved: state.saved.filter((entry) => entry.id !== id),
      });
}

function clearLocalHistoryEntries() {
  const state = readLocalLibrary();
  writeLocalLibrary({
    ...state,
    history: [],
  });
}

export function toPortableStructure(entry: HistoryEntry): SerializedPortableStructureV1 {
  return toSerializedPortableStructureV1({
    name: entry.name,
    formula: entry.formula,
    family: entry.family,
    molecule: cloneMolecule(entry.molecule),
    viewMode: entry.viewMode,
    atomCount: entry.atomCount,
    createdAt: entry.createdAt,
    updatedAt: entry.updatedAt,
  });
}

function toPortableStructureV2(entry: HistoryEntry) {
  return toSerializedPortableStructureV2({
    name: entry.name,
    formula: entry.formula,
    family: entry.family,
    molecule: cloneMolecule(entry.molecule),
    viewMode: entry.viewMode,
    atomCount: entry.atomCount,
    createdAt: entry.createdAt,
    updatedAt: entry.updatedAt,
  });
}

export function createChemistryDocument(
  kind: "structure" | "library",
  entries: readonly HistoryEntry[],
  exportedAt: string,
): ChemistryDocument {
  const useV2 = entries.some((entry) => entry.viewMode === "condensed");
  if (kind === "structure") {
    const entry = entries[0];
    if (!entry) throw new Error("No hay una estructura para exportar.");
    return useV2
      ? {
          format: "laboratorio-quimica-organica",
          version: 2,
          kind,
          exportedAt,
          structure: toPortableStructureV2(entry),
        } satisfies ChemistryDocumentV2
      : {
          format: "laboratorio-quimica-organica",
          version: 1,
          kind,
          exportedAt,
          structure: toPortableStructure(entry),
        } satisfies ChemistryDocumentV1;
  }
  return useV2
    ? {
        format: "laboratorio-quimica-organica",
        version: 2,
        kind,
        exportedAt,
        structures: entries.map(toPortableStructureV2),
      } satisfies ChemistryDocumentV2
    : {
        format: "laboratorio-quimica-organica",
        version: 1,
        kind,
        exportedAt,
        structures: entries.map(toPortableStructure),
      } satisfies ChemistryDocumentV1;
}

function safeChemistryFileName(value: string) {
  const normalized = value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70);
  return normalized || "estructura-organica";
}

function downloadChemistryDocument(document: ChemistryDocument, fileName: string) {
  const blob = new Blob([JSON.stringify(document, null, 2)], {
    type: "application/json;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const anchor = window.document.createElement("a");
  anchor.href = url;
  anchor.download = `${safeChemistryFileName(fileName)}.quimica`;
  anchor.style.display = "none";
  window.document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

function downloadSmilesFile(smiles: string, fileName: string) {
  const blob = new Blob([`${smiles.trim()}\n`], {
    type: "chemical/x-daylight-smiles;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const anchor = window.document.createElement("a");
  anchor.href = url;
  anchor.download = `${safeChemistryFileName(fileName)}.smi`;
  anchor.style.display = "none";
  window.document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

function downloadBlobFile(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const anchor = window.document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.style.display = "none";
  window.document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

const SVG_EXPORT_STYLE_PROPERTIES = [
  "display",
  "fill",
  "fill-opacity",
  "filter",
  "font-family",
  "font-size",
  "font-style",
  "font-weight",
  "letter-spacing",
  "opacity",
  "paint-order",
  "stroke",
  "stroke-dasharray",
  "stroke-linecap",
  "stroke-linejoin",
  "stroke-opacity",
  "stroke-width",
  "visibility",
] as const;

type SvgBounds = {
  x: number;
  y: number;
  width: number;
  height: number;
};

type SvgViewBoxPadding = number | {
  ratio?: number;
  units?: number;
};

const SVG_EXPORT_VIEWBOX_PADDING = 0.065;
const SVG_EXPORT_SELECTION_SELECTOR = [
  ".selection-ring",
  ".skeletal-selection-ring",
  ".skeletal-hetero-selection-ring",
  "[class*='selection-overlay']",
  "[class*='selectionOverlay']",
  "[class*='selection-ring']",
  "[class*='selectionRing']",
].join(", ");
const SVG_EXPORT_INTERFACE_SELECTOR = [
  ".bond-hit-target",
  ".skeletal-hit-target",
  ".skeletal-hetero-hit-target",
  ".skeletal-anchor",
  "[class~='handle']",
  "[class*='-handle']",
  "[class*='handle-']",
  "[class*='control-point']",
  "[class*='controlPoint']",
  "[class*='hit-target']",
  "[class*='hitTarget']",
  "[data-editor-only='true']",
  "[data-export='false']",
].join(", ");
const SVG_EXPORT_BOUNDS_IGNORED_SELECTOR = [
  ".canvas-background-layer",
  SVG_EXPORT_INTERFACE_SELECTOR,
].join(", ");

function unionSvgBounds(current: SvgBounds | null, next: SvgBounds): SvgBounds {
  if (!current) return next;
  const x = Math.min(current.x, next.x);
  const y = Math.min(current.y, next.y);
  const maxX = Math.max(current.x + current.width, next.x + next.width);
  const maxY = Math.max(current.y + current.height, next.y + next.height);
  return { x, y, width: maxX - x, height: maxY - y };
}

function hasVisibleSvgPaint(value: string, opacity: string) {
  if (!Number.isFinite(Number(opacity)) || Number(opacity) <= 0) return false;
  const normalized = value.trim().toLowerCase();
  return normalized !== "none"
    && normalized !== "transparent"
    && !/^rgba\([^)]*,\s*0(?:\.0+)?\s*\)$/.test(normalized)
    && !/^hsla\([^)]*,\s*0(?:\.0+)?\s*\)$/.test(normalized);
}

function isRenderedSvgElement(element: SVGElement, root: SVGSVGElement) {
  let current: Element | null = element;
  while (current instanceof SVGElement) {
    const style = window.getComputedStyle(current);
    if (
      style.display === "none"
      || style.visibility === "hidden"
      || style.visibility === "collapse"
      || Number(style.opacity) <= 0
    ) {
      return false;
    }
    if (current === root) break;
    current = current.parentElement;
  }
  return true;
}

function cssFilterOutsets(filterValue: string) {
  const outsets = { top: 0, right: 0, bottom: 0, left: 0 };
  const functions: Array<{ name: string; value: string }> = [];
  const functionPattern = /([a-z-]+)\(/gi;
  let match: RegExpExecArray | null;

  while ((match = functionPattern.exec(filterValue))) {
    let depth = 1;
    let cursor = functionPattern.lastIndex;
    while (cursor < filterValue.length && depth > 0) {
      if (filterValue[cursor] === "(") depth += 1;
      if (filterValue[cursor] === ")") depth -= 1;
      cursor += 1;
    }
    if (depth === 0) {
      functions.push({
        name: match[1].toLowerCase(),
        value: filterValue.slice(functionPattern.lastIndex, cursor - 1),
      });
      functionPattern.lastIndex = cursor;
    }
  }

  functions.forEach(({ name, value }) => {
    if (name === "blur") {
      const radius = Math.abs(Number.parseFloat(value)) || 0;
      const spread = radius * 3;
      outsets.top += spread;
      outsets.right += spread;
      outsets.bottom += spread;
      outsets.left += spread;
      return;
    }
    if (name !== "drop-shadow") return;
    const withoutColor = value
      .replace(/(?:rgb|hsl)a?\([^)]*\)/gi, " ")
      .replace(/#[\da-f]{3,8}\b/gi, " ")
      .replace(/\b(?:transparent|currentcolor|[a-z]+)\b/gi, " ");
    const lengths = withoutColor.match(/-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi)?.map(Number) ?? [];
    const [offsetX = 0, offsetY = 0, blurRadius = 0] = lengths;
    const spread = Math.abs(blurRadius) * 3;
    outsets.left += Math.max(0, spread - offsetX);
    outsets.right += Math.max(0, spread + offsetX);
    outsets.top += Math.max(0, spread - offsetY);
    outsets.bottom += Math.max(0, spread + offsetY);
  });

  return outsets;
}

function mapSvgBoxToRoot(
  box: SvgBounds,
  elementMatrix: DOMMatrix,
  rootMatrix: DOMMatrix,
): SvgBounds {
  const matrix = rootMatrix.inverse().multiply(elementMatrix);
  const corners = [
    new DOMPoint(box.x, box.y),
    new DOMPoint(box.x + box.width, box.y),
    new DOMPoint(box.x, box.y + box.height),
    new DOMPoint(box.x + box.width, box.y + box.height),
  ].map((point) => point.matrixTransform(matrix));
  const x = Math.min(...corners.map((point) => point.x));
  const y = Math.min(...corners.map((point) => point.y));
  const maxX = Math.max(...corners.map((point) => point.x));
  const maxY = Math.max(...corners.map((point) => point.y));
  return { x, y, width: maxX - x, height: maxY - y };
}

function fitViewBoxToContent(
  svgElement: SVGSVGElement,
  padding: SvgViewBoxPadding = SVG_EXPORT_VIEWBOX_PADDING,
) {
  const originalParent = svgElement.parentNode;
  const originalNextSibling = svgElement.nextSibling;
  const originalWidth = svgElement.getAttribute("width");
  const originalHeight = svgElement.getAttribute("height");
  let measurementHost: HTMLDivElement | null = null;

  if (!svgElement.isConnected) {
    const viewBox = svgElement.viewBox.baseVal;
    if (!originalWidth && viewBox.width > 0) svgElement.setAttribute("width", String(viewBox.width));
    if (!originalHeight && viewBox.height > 0) svgElement.setAttribute("height", String(viewBox.height));
    measurementHost = window.document.createElement("div");
    measurementHost.style.cssText = "position:fixed;left:0;top:0;width:0;height:0;overflow:visible;opacity:0;pointer-events:none;z-index:-1";
    window.document.body.appendChild(measurementHost);
    measurementHost.appendChild(svgElement);
  }

  try {
    const rootMatrix = svgElement.getScreenCTM();
    if (!rootMatrix) return null;
    let contentBounds: SvgBounds | null = null;
    const elements = svgElement.querySelectorAll<SVGElement>("*");

    for (const element of elements) {
      if (
        element.closest("defs, clipPath, mask, marker, pattern, symbol")
        || element.matches(SVG_EXPORT_BOUNDS_IGNORED_SELECTOR)
        || element.closest(SVG_EXPORT_BOUNDS_IGNORED_SELECTOR)
        || !isRenderedSvgElement(element, svgElement)
        || typeof (element as SVGGraphicsElement).getBBox !== "function"
      ) {
        continue;
      }

      const style = window.getComputedStyle(element);
      const fillVisible = hasVisibleSvgPaint(style.fill, style.fillOpacity);
      const strokeVisible = hasVisibleSvgPaint(style.stroke, style.strokeOpacity)
        && (Number.parseFloat(style.strokeWidth) || 0) > 0;
      const filterVisible = style.filter !== "none";
      const tagName = element.tagName.toLowerCase();
      const paintsWithoutFillOrStroke = ["image", "use", "foreignobject"].includes(tagName);
      const isContainer = ["a", "g", "svg"].includes(tagName);
      if (isContainer && !filterVisible) continue;
      const isFilteredContainer = isContainer && filterVisible;
      if (!fillVisible && !strokeVisible && !paintsWithoutFillOrStroke && !isFilteredContainer) continue;

      const graphicsElement = element as SVGGraphicsElement;
      const elementMatrix = graphicsElement.getScreenCTM();
      if (!elementMatrix) continue;

      try {
        const geometryBox = graphicsElement.getBBox();
        let paintedBox: SvgBounds = {
          x: geometryBox.x,
          y: geometryBox.y,
          width: geometryBox.width,
          height: geometryBox.height,
        };
        let browserIncludedStroke = false;

        if (strokeVisible) {
          try {
            const strokeBox = (graphicsElement.getBBox as unknown as (options: {
              fill: boolean;
              stroke: boolean;
              markers: boolean;
              clipped: boolean;
            }) => DOMRect)({ fill: fillVisible, stroke: true, markers: true, clipped: false });
            browserIncludedStroke = Math.abs(strokeBox.x - geometryBox.x) > 0.001
              || Math.abs(strokeBox.y - geometryBox.y) > 0.001
              || Math.abs(strokeBox.width - geometryBox.width) > 0.001
              || Math.abs(strokeBox.height - geometryBox.height) > 0.001;
            if (browserIncludedStroke) {
              paintedBox = {
                x: strokeBox.x,
                y: strokeBox.y,
                width: strokeBox.width,
                height: strokeBox.height,
              };
            }
          } catch {
            // Older SVG engines only expose the parameterless getBBox().
          }
        }

        if (strokeVisible && !browserIncludedStroke) {
          const halfStroke = (Number.parseFloat(style.strokeWidth) || 0) / 2;
          const miterScale = tagName === "path" && style.strokeLinejoin === "miter"
            ? Math.max(1, Number.parseFloat(style.strokeMiterlimit) || 1)
            : 1;
          const strokeOutset = halfStroke * miterScale;
          paintedBox = {
            x: paintedBox.x - strokeOutset,
            y: paintedBox.y - strokeOutset,
            width: paintedBox.width + strokeOutset * 2,
            height: paintedBox.height + strokeOutset * 2,
          };
        }

        const filterOutsets = cssFilterOutsets(style.filter);
        paintedBox = {
          x: paintedBox.x - filterOutsets.left,
          y: paintedBox.y - filterOutsets.top,
          width: paintedBox.width + filterOutsets.left + filterOutsets.right,
          height: paintedBox.height + filterOutsets.top + filterOutsets.bottom,
        };
        const rootBox = mapSvgBoxToRoot(paintedBox, elementMatrix, rootMatrix);
        if ([rootBox.x, rootBox.y, rootBox.width, rootBox.height].every(Number.isFinite)) {
          contentBounds = unionSvgBounds(contentBounds, rootBox);
        }
      } catch {
        // A non-rendered or unsupported SVG graphics node contributes no visible area.
      }
    }

    if (!contentBounds || (contentBounds.width <= 0 && contentBounds.height <= 0)) return null;
    const ratio = typeof padding === "number" ? Math.max(0, padding) : Math.max(0, padding.ratio ?? 0);
    const units = typeof padding === "number" ? 0 : Math.max(0, padding.units ?? 0);
    const horizontalPadding = contentBounds.width * ratio + units;
    const verticalPadding = contentBounds.height * ratio + units;
    const fittedBounds = {
      x: contentBounds.x - horizontalPadding,
      y: contentBounds.y - verticalPadding,
      width: contentBounds.width + horizontalPadding * 2,
      height: contentBounds.height + verticalPadding * 2,
      padding: Math.max(horizontalPadding, verticalPadding),
    };
    const formatNumber = (value: number) => String(Math.round(value * 1_000) / 1_000);
    svgElement.setAttribute("viewBox", [
      fittedBounds.x,
      fittedBounds.y,
      fittedBounds.width,
      fittedBounds.height,
    ].map(formatNumber).join(" "));
    return fittedBounds;
  } finally {
    if (measurementHost) {
      if (originalParent) originalParent.insertBefore(svgElement, originalNextSibling);
      else svgElement.remove();
      if (originalWidth === null) svgElement.removeAttribute("width");
      else svgElement.setAttribute("width", originalWidth);
      if (originalHeight === null) svgElement.removeAttribute("height");
      else svgElement.setAttribute("height", originalHeight);
      measurementHost.remove();
    }
  }
}

function inlineSvgStyles(source: SVGSVGElement, clone: SVGSVGElement) {
  const sourceElements = [source, ...source.querySelectorAll<SVGElement>("*")];
  const clonedElements = [clone, ...clone.querySelectorAll<SVGElement>("*")];

  sourceElements.forEach((sourceElement, index) => {
    const clonedElement = clonedElements[index];
    if (!clonedElement) return;
    const computedStyle = window.getComputedStyle(sourceElement);
    const inlineStyle = SVG_EXPORT_STYLE_PROPERTIES
      .map((property) => `${property}:${computedStyle.getPropertyValue(property)}`)
      .join(";");
    clonedElement.setAttribute("style", inlineStyle);
  });
}

function removeSelectionFromSvg(svg: SVGSVGElement) {
  svg.querySelectorAll(SVG_EXPORT_SELECTION_SELECTOR).forEach((element) => element.remove());
  svg.querySelectorAll<SVGElement>(".carbon-node.selected").forEach((element) => {
    element.classList.remove("selected");
    element.querySelectorAll<SVGElement>(".skeletal-anchor").forEach((anchor) => {
      anchor.style.opacity = "0";
    });
  });
}

function cleanSvgForExport(svgClone: SVGSVGElement) {
  svgClone.querySelectorAll(SVG_EXPORT_INTERFACE_SELECTOR).forEach((element) => element.remove());
  svgClone.querySelectorAll<SVGElement>(".carbon-node.selected").forEach((element) => {
    element.classList.remove("selected");
  });
}

function getSvgBaseDimensions(source: SVGSVGElement) {
  const bounds = source.getBoundingClientRect();
  const viewBox = source.viewBox.baseVal;
  return {
    width: Math.max(1, Math.round(bounds.width || viewBox.width || 600)),
    height: Math.max(1, Math.round(bounds.height || viewBox.height || 400)),
  };
}

function normalizeExportPixels(value: number, fallback: number) {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(MAX_EXPORT_PIXELS, Math.max(MIN_EXPORT_PIXELS, Math.round(value)));
}

function resolveCanvasBackgroundColor(source: SVGSVGElement) {
  const stage = source.closest<HTMLElement>(".molecule-stage");
  const stageStyle = stage ? window.getComputedStyle(stage) : null;
  const background = stageStyle?.backgroundColor
    || stageStyle?.getPropertyValue("--canvas").trim()
    || "#f7faf8";
  return background === "rgba(0, 0, 0, 0)" ? "#f7faf8" : background;
}

function applyExportColorPalette(svg: SVGSVGElement, palette: ExportColorPalette) {
  const paint = (selector: string, property: "fill" | "stroke", color: string) => {
    svg.querySelectorAll<SVGElement>(selector).forEach((element) => {
      element.style.setProperty(property, color);
    });
  };

  paint(".main-bond:not(.functional-bond):not(.unclassified-bond)", "stroke", palette.main);
  paint(".branch-bond:not(.functional-bond):not(.unclassified-bond)", "stroke", palette.substituent);
  paint(".functional-bond", "stroke", palette.functional);
  paint(".carbon-node.on-main-chain .atom-circle", "stroke", palette.main);
  paint(".carbon-node.on-branch:not(.hetero-node):not(.structural-unclassified) .atom-circle", "stroke", palette.substituent);
  paint(".skeletal-node.on-main-chain .skeletal-anchor", "fill", palette.main);
  paint(".skeletal-node.on-branch:not(.structural-unclassified) .skeletal-anchor", "fill", palette.substituent);
  paint(".hetero-node:not(.structural-unclassified) .atom-circle, .carbon-node:not(.structural-unclassified) .skeletal-hetero-badge", "stroke", palette.functional);
  paint(".hetero-node:not(.structural-unclassified) .atom-label", "fill", palette.functional);
  paint(".structural-functional .atom-circle, .structural-functional .skeletal-hetero-badge", "stroke", palette.functional);
  paint(".structural-functional .skeletal-anchor", "fill", palette.functional);
  paint(".structural-functional .semi-developed-label", "fill", palette.functional);
  paint(".structural-parent .semi-developed-label", "fill", palette.main);
  paint(".structural-substituent .semi-developed-label", "fill", palette.substituent);
  paint(".structural-substituent.hetero-node .atom-circle, .structural-substituent .skeletal-hetero-badge", "stroke", palette.substituent);
  paint(".structural-substituent.hetero-node .atom-label", "fill", palette.substituent);
  paint(".condensed-atom.structural-parent .condensed-atom-text, .condensed-atom.structural-parent .condensed-atom-text tspan, .condensed-bond.structural-parent > text", "fill", palette.main);
  paint(".condensed-atom.structural-functional .condensed-atom-text, .condensed-atom.structural-functional .condensed-atom-text tspan, .condensed-bond.structural-functional > text", "fill", palette.functional);
  paint(".condensed-atom.structural-substituent .condensed-atom-text, .condensed-atom.structural-substituent .condensed-atom-text tspan, .condensed-bond.structural-substituent > text", "fill", palette.substituent);
  paint(".methane-marker circle", "stroke", palette.main);
  paint(".number-circle", "fill", palette.main);
}

function addSvgCanvasBackground(svg: SVGSVGElement, color: string) {
  const viewBox = svg.viewBox.baseVal;
  const background = window.document.createElementNS("http://www.w3.org/2000/svg", "rect");
  background.setAttribute("x", String(viewBox.x));
  background.setAttribute("y", String(viewBox.y));
  background.setAttribute("width", String(viewBox.width));
  background.setAttribute("height", String(viewBox.height));
  background.setAttribute("fill", color);
  background.setAttribute("class", "export-solid-background");
  const firstDrawable = Array.from(svg.children).find((element) => element.tagName.toLowerCase() !== "defs");
  svg.insertBefore(background, firstDrawable ?? null);
}

function applySvgColorMode(svg: SVGSVGElement, colorMode: PngColorMode) {
  if (colorMode === "color") return;
  const namespace = "http://www.w3.org/2000/svg";
  let defs = svg.querySelector<SVGDefsElement>(":scope > defs");
  if (!defs) {
    defs = window.document.createElementNS(namespace, "defs");
    svg.insertBefore(defs, svg.firstChild);
  }
  const filter = window.document.createElementNS(namespace, "filter");
  filter.setAttribute("id", "export-color-filter");
  filter.setAttribute("color-interpolation-filters", "sRGB");
  const grayscale = window.document.createElementNS(namespace, "feColorMatrix");
  grayscale.setAttribute("type", "saturate");
  grayscale.setAttribute("values", "0");
  filter.appendChild(grayscale);

  if (colorMode === "monochrome") {
    const threshold = window.document.createElementNS(namespace, "feComponentTransfer");
    (["R", "G", "B"] as const).forEach((channel) => {
      const component = window.document.createElementNS(namespace, `feFunc${channel}`);
      component.setAttribute("type", "discrete");
      component.setAttribute("tableValues", "0 1");
      threshold.appendChild(component);
    });
    filter.appendChild(threshold);
  }
  defs.appendChild(filter);

  const filteredGroup = window.document.createElementNS(namespace, "g");
  filteredGroup.setAttribute("filter", "url(#export-color-filter)");
  Array.from(svg.children)
    .filter((element) => element !== defs)
    .forEach((element) => filteredGroup.appendChild(element));
  svg.appendChild(filteredGroup);
}

function safePngFileName(value: string) {
  const normalized = value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70);
  return normalized || "molecula";
}

function applyPngColorMode(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  colorMode: PngColorMode,
) {
  if (colorMode === "color") return;
  const imageData = context.getImageData(0, 0, width, height);
  const pixels = imageData.data;
  for (let index = 0; index < pixels.length; index += 4) {
    if (pixels[index + 3] === 0) continue;
    const luminance = Math.round(
      pixels[index] * 0.2126
      + pixels[index + 1] * 0.7152
      + pixels[index + 2] * 0.0722,
    );
    const output = colorMode === "monochrome"
      ? (luminance >= 150 ? 255 : 0)
      : luminance;
    pixels[index] = output;
    pixels[index + 1] = output;
    pixels[index + 2] = output;
  }
  context.putImageData(imageData, 0, 0);
}

export function readChemistryDocument(value: unknown): PortableStructure[] {
  return validateChemistryDocument(value, {
    calculateFormula: molecularFormula,
    isValenceValid: (molecule) => findMoleculeValenceViolation(molecule) === null,
    isSupportedElement: (element) => Object.hasOwn(elementValences, element),
  });
}

export function MoleculeHistoryPreview({
  molecule,
  width: previewWidth = 120,
  height: previewHeight = 64,
  ariaLabel,
  practiceView = false,
  reviewHighlights,
}: {
  molecule: Molecule;
  width?: number;
  height?: number;
  ariaLabel?: string;
  practiceView?: boolean;
  reviewHighlights?: ReviewHighlights;
}) {
  const positions = useMemo(() => {
    // This is the same display-coordinate source used by the main skeletal
    // canvas. It only produces a compact, non-interactive SVG projection.
    const displayPositions = (practiceView ? calculatePracticeMolecule2DLayout : calculateMolecule2DLayout)(
      molecule,
      analyzeMolecule(molecule).mainChain,
    );
    const points = molecule.atoms.map((atom) => displayPositions.get(atom.id) ?? atom);
    const minX = Math.min(...points.map((point) => point.x));
    const maxX = Math.max(...points.map((point) => point.x));
    const minY = Math.min(...points.map((point) => point.y));
    const maxY = Math.max(...points.map((point) => point.y));
    const width = Math.max(maxX - minX, 1);
    const height = Math.max(maxY - minY, 1);
    const scale = Math.min((previewWidth - (practiceView ? 64 : 26)) / width,
      (previewHeight - (practiceView ? 54 : 16)) / height, 25);
    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;
    return new Map(
      molecule.atoms.map((atom) => {
        const point = displayPositions.get(atom.id) ?? atom;
        return [
          atom.id,
          {
            x: previewWidth / 2 + (point.x - centerX) * scale,
            y: previewHeight / 2 + (point.y - centerY) * scale,
          },
        ];
      }),
    );
  }, [molecule, previewHeight, previewWidth, practiceView]);

  return (
    <svg
      className={`history-molecule-preview${practiceView ? " practice-molecule-preview" : ""}`}
      viewBox={`0 0 ${previewWidth} ${previewHeight}`}
      role={ariaLabel ? "img" : undefined}
      aria-label={ariaLabel}
      aria-hidden={ariaLabel ? undefined : true}
    >
      {practiceView && reviewHighlights && <g aria-hidden="true" pointerEvents="none">
        {molecule.bonds.filter(([a, b]) => reviewHighlights.highlightBondIds.includes(reviewBondId(a, b))).map(([a, b]) => {
          const start = positions.get(a), end = positions.get(b);
          return start && end ? <line key={`halo-${a}-${b}`} className="practice-review-bond-halo"
            x1={start.x} y1={start.y} x2={end.x} y2={end.y} /> : null;
        })}
      </g>}
      {molecule.bonds.flatMap((bond) => {
        const start = positions.get(bond[0]);
        const end = positions.get(bond[1]);
        if (!start || !end) return [];
        const order = getBondOrder(bond);
        const deltaX = end.x - start.x;
        const deltaY = end.y - start.y;
        const length = Math.hypot(deltaX, deltaY) || 1;
        const normalX = -deltaY / length;
        const normalY = deltaX / length;
        const offsets = order === 1 ? [0] : order === 2 ? [-2, 2] : [-3, 0, 3];
        return offsets.map((offset, index) => (
          <line
            key={`${bond[0]}-${bond[1]}-${index}`}
            data-bond-start={practiceView ? bond[0] : undefined}
            data-bond-end={practiceView ? bond[1] : undefined}
            data-bond-order={practiceView ? order : undefined}
            data-review-highlight={practiceView && reviewHighlights?.highlightBondIds.includes(reviewBondId(bond[0], bond[1])) ? "true" : undefined}
            x1={start.x + normalX * offset}
            y1={start.y + normalY * offset}
            x2={end.x + normalX * offset}
            y2={end.y + normalY * offset}
          />
        ));
      })}
      {molecule.atoms.map((atom) => {
        const position = positions.get(atom.id)!;
        const element = atom.element ?? "C";
        const chargeText = atom.charge === 1 ? "+" : atom.charge === -1 ? "−" : "";
        const isolatedCarbon = element === "C" && molecule.atoms.length === 1;
        const hydrogens = practiceView || isolatedCarbon ? getImplicitHydrogens(atom.id, molecule) : 0;
        const labeled = element !== "C" || isolatedCarbon;
        return (
          <g key={atom.id} data-atom-id={practiceView ? atom.id : undefined}
            data-review-highlight={practiceView && reviewHighlights?.highlightAtomIds.includes(atom.id) ? "true" : undefined}
            transform={`translate(${position.x} ${position.y})`}>
            {practiceView && reviewHighlights?.highlightAtomIds.includes(atom.id) &&
              <circle className="practice-review-atom-ring" r={labeled ? isolatedCarbon ? 28 : 20 : 10}
                aria-hidden="true" pointerEvents="none" />}
            {/* Implicit carbons are bond vertices; keep their semantic groups for review overlays. */}
            {labeled && <circle className="history-hetero"
              r={practiceView ? isolatedCarbon ? 24 : 16 : 7} />}
            {labeled && (
              <text textAnchor="middle" dominantBaseline="central">
                {element}{hydrogens > 0 ? "H" : ""}
                {hydrogens > 1 && <tspan baselineShift="sub" fontSize={practiceView ? 10 : 5}>{hydrogens}</tspan>}
                {chargeText && <tspan baselineShift={practiceView ? "super" : undefined} fontSize={practiceView ? 10 : undefined}>{chargeText}</tspan>}
              </text>
            )}
            {practiceView && reviewHighlights?.numbering?.some((entry) => entry.atomId === atom.id) && (
              <text className="practice-review-locant" textAnchor="middle" y={labeled ? -28 : -14}>
                {reviewHighlights.numbering.find((entry) => entry.atomId === atom.id)!.locant}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

const practiceChemistryOracles = createExerciseChemistryOracles({
  analyzeMolecule, findMoleculeValenceViolation, detectFunctionalGroups,
  buildLegacyEnglishNameModel, localNamerCannotSafelyName,
});
const generatePracticeMolecule = createPracticeQuestionGenerator(createRestrictedChemicalGenerator(practiceChemistryOracles),
  createDeterministicDistractorEngine({ analyzeMolecule, buildLegacyEnglishNameModel }, practiceChemistryOracles));
const evaluatePracticeStructure = createStructuralAnswerEvaluator(practiceChemistryOracles);
const validateStudentStructure = createBuildSubmissionValidator(practiceChemistryOracles);
const reviewPracticeAnswer = createPracticeReviewer({ analyzeMolecule, buildLegacyEnglishNameModel });

export default function Home({ initialLanguage = "es", buildEditor }: { initialLanguage?: AppLanguage; buildEditor?: BuildEditorProps }) {
  const isolatedBuild = Boolean(buildEditor);
  // Match the server's first render; restore the route/preference after hydration.
  const [labLanguage, setLanguage] = useState<AppLanguage>(initialLanguage);
  const [languageReady, setLanguageReady] = useState(isolatedBuild);
  const language = buildEditor?.language ?? labLanguage;
  const [practiceOpen, setPracticeOpen] = useState(false);
  const [docxExportOpen, setDocxExportOpen] = useState(false);
  const practiceTriggerRef = useRef<HTMLButtonElement>(null);
  const docxExportTriggerRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (isolatedBuild) return;
    const initialLanguage = detectInitialLanguage();
    const restore = window.setTimeout(() => {
      setLanguage(initialLanguage);
      setLanguageReady(true);
    }, 0);
    return () => window.clearTimeout(restore);
  }, [isolatedBuild]);
  const t = (spanish: string) => uiText(language, spanish);
  const localizedIupac = (name: string) => {
    if (name === COMPLEX_NAME_UNAVAILABLE_MESSAGE) return t(COMPLEX_NAME_UNAVAILABLE_MESSAGE);
    if (name === "Local IUPAC name unavailable for this structure") return name;
    const steroidName = localizeSupportedSteroidConstitutionName(name, language);
    if (steroidName) return steroidName;
    return language === "en"
      ? translateSpanishIupacForDisplay(name) || name
      : localizeChemicalNameForDisplay(name, "es");
  };
  const localizedCommonAlkylName = (name: string) => {
    const localized = localizeCommonSubstituentAlias(name, language);
    return language === "es" || localized !== name ? localized : localizedIupac(name);
  };
  const localizedAlkylShortcut = (templateId: string) => {
    const shortcut = ({ methyl: "M", ethyl: "E", propyl: "P" }[templateId] ?? "");
    return shortcut ? ` — ${t("Atajo")}: ${shortcut}` : "";
  };
  const localizedDynamicText = (value: string | null | undefined) => {
    const source = value ?? "";
    if (!source || language === "es") return source;

    const complexPolycycle = source.match(/^OpenChemLib reconoció un sistema policíclico complejo \((fusionado|puenteado|espiro|policíclico)\)\. El análisis y edición de estructuras fusionadas, puenteadas o espiro todavía tienen soporte limitado\.$/);
    if (complexPolycycle) {
      const topology = {
        fusionado: "fused",
        puenteado: "bridged",
        espiro: "spiro",
        policíclico: "polycyclic",
      }[complexPolycycle[1]];
      return `OpenChemLib recognized a complex ${topology} polycyclic system. Analysis and editing of fused, bridged, and spiro structures remain limited.`;
    }

    const fusedTricycle = source.match(/^Sistema tricíclico fusionado ([0-9-]+) \((lineal|angular)\); (\d+) átomos en el núcleo y (\d+) externos\.$/);
    if (fusedTricycle) {
      return `Fused ${fusedTricycle[1]} tricyclic system (${fusedTricycle[2] === "lineal" ? "linear" : "angular"}); ${fusedTricycle[3]} atoms in the core and ${fusedTricycle[4]} external atoms.`;
    }

    const fusedTetracycle = source.match(/^Sistema tetracíclico fusionado ([0-9-]+) \((lineal|angular|mixta)\); (\d+) ciclos independientes, (\d+) átomos en el núcleo, (\d+) externos, (\d+) sustituyentes alquilo, (\d+) grupos funcionales y (\d+) insaturaciones del núcleo(?:; descriptor (.+))?\.$/);
    if (fusedTetracycle) {
      const topology = fusedTetracycle[2] === "lineal"
        ? "linear"
        : fusedTetracycle[2] === "angular"
          ? "angular"
          : "mixed";
      return `Fused ${fusedTetracycle[1]} tetracyclic system (${topology}); ${fusedTetracycle[3]} independent cycles, ${fusedTetracycle[4]} atoms in the core, ${fusedTetracycle[5]} external atoms, ${fusedTetracycle[6]} alkyl substituents, ${fusedTetracycle[7]} functional groups, and ${fusedTetracycle[8]} core unsaturations${fusedTetracycle[9] ? `; descriptor ${fusedTetracycle[9]}` : ""}.`;
    }

    const continuing = source.match(/^Continuamos donde quedaste: (.+)\.$/);
    if (continuing) return `Continuing where you left off: ${localizedIupac(continuing[1])}.`;

    const updatedMolecule = source.match(/^Molécula actualizada: (.+)\.$/);
    if (updatedMolecule) return `Molecule updated: ${localizedIupac(updatedMolecule[1])}.`;

    const saved = source.match(/^(.+) quedó añadido a Guardados\.$/);
    if (saved) return `${localizedIupac(saved[1])} was added to Saved.`;

    const removedHistory = source.match(/^(.+) se eliminó del historial\.$/);
    if (removedHistory) return `${localizedIupac(removedHistory[1])} was removed from history.`;

    const removedSaved = source.match(/^(.+) se eliminó de Guardados\.$/);
    if (removedSaved) return `${localizedIupac(removedSaved[1])} was removed from Saved.`;

    const imported = source.match(/^(.+) se importó desde (.+) y está lista para editar\.$/);
    if (imported) return `${localizedIupac(imported[1])} was imported from ${imported[2]} and is ready to edit.`;

    const terminalRequirement = source.match(/^(.+) requiere un carbono terminal: selecciona un CH₃ del extremo de la cadena\.$/);
    if (terminalRequirement) return `${t(terminalRequirement[1])} requires a terminal carbon: select a CH₃ at the end of the chain.`;

    const internalRequirement = source.match(/^(.+) requiere un carbono interno unido por enlaces simples a otros dos carbonos\.$/);
    if (internalRequirement) return `${t(internalRequirement[1])} requires an internal carbon connected by single bonds to two other carbons.`;

    const selectedBond = source.match(/^Enlace (simple|doble|triple) seleccionado\. Añade un carbono o pulsa un enlace dibujado para cambiarlo\.$/);
    if (selectedBond) return `${t(selectedBond[1])[0].toUpperCase()}${t(selectedBond[1]).slice(1)} bond selected. Add a carbon or tap a drawn bond to change it.`;

    const selectedAtomNotice = source.match(/^(Carbono|Oxígeno|Nitrógeno|Flúor|Cloro|Bromo|Yodo) (.+) seleccionado\.$/);
    if (selectedAtomNotice) return `${t(selectedAtomNotice[1])} ${selectedAtomNotice[2]} selected.`;

    const restored = source.match(/^Estructura recuperada de (Guardados|tu historial): (.+)\.$/);
    if (restored) return `Structure restored from ${restored[1] === "Guardados" ? "Saved" : "your history"}: ${localizedIupac(restored[2])}.`;

    const example = source.match(/^Ejemplo cargado: (.+)\.$/);
    if (example) return `Example loaded: ${localizedIupac(example[1])}.`;

    const alkylAdded = source.match(/^(.+) añadido\. La cadena principal y el nombre se recalcularon\.$/);
    if (alkylAdded) return `${localizedIupac(alkylAdded[1])} added. The parent chain and name were recalculated.`;

    const functionalAdded = source.match(/^(.+) añadido \((.+)\)\. Fórmula, grupo principal y nombre recalculados\.$/);
    if (functionalAdded) return `${t(functionalAdded[1])} added (${functionalAdded[2]}). Formula, principal group, and name were recalculated.`;

    const attachedRing = source.match(/^(.+) unido mediante un enlace simple\. La estructura ahora contiene (\d+) anillos\.$/);
    if (attachedRing) return `${localizedIupac(attachedRing[1])} attached with a single bond. The structure now contains ${attachedRing[2]} ring${attachedRing[2] === "1" ? "" : "s"}.`;

    const ringLoaded = source.match(/^(.+) cargado\. Selecciona un carbono y vuelve a Anillos para unir otro\.$/);
    if (ringLoaded) return `${localizedIupac(ringLoaded[1])} loaded. Select a carbon and return to Rings to attach another.`;

    const carbonAdded = source.match(/^Carbono añadido al (.+) con enlace (simple|doble|triple)\. El nombre se recalculó automáticamente\.$/);
    if (carbonAdded) return `Carbon added to ${t(carbonAdded[1])} with a ${t(carbonAdded[2])} bond. The name was recalculated automatically.`;

    const bondUpdated = source.match(/^Enlace actualizado: (simple|doble|triple) → (simple|doble|triple)\. Fórmula y nombre recalculados\.$/);
    if (bondUpdated) return `Bond updated: ${t(bondUpdated[1])} → ${t(bondUpdated[2])}. Formula and name recalculated.`;

    const removedNodeReconnect = source.match(/^Nodo (\d+) eliminado; sus dos vecinos se reconectaron mediante un enlace simple\.$/);
    if (removedNodeReconnect) return `Node ${removedNodeReconnect[1]} removed; its two neighbors were reconnected with a single bond.`;

    const removedNode = source.match(/^Nodo (\d+) eliminado\.$/);
    if (removedNode) return `Node ${removedNode[1]} removed.`;

    const createdFrom = source.match(/^Estructura creada desde «(.+)»\. Puedes seguir editándola átomo por átomo\.$/);
    if (createdFrom) return `Structure created from “${localizedIupac(createdFrom[1])}”. You can keep editing it atom by atom.`;

    const configuration = source.match(/^Configuración cambiada a (.+): se rotó un lado del doble enlace y el nombre IUPAC se actualizó automáticamente\.$/);
    if (configuration) return `Configuration changed to ${configuration[1]}: one side of the double bond was rotated and the IUPAC name was updated automatically.`;

    const valenceExisting = source.match(/^No se puede añadir un enlace (simple|doble|triple) en el (Carbono|Oxígeno|Nitrógeno|Flúor|Cloro|Bromo|Yodo) (\d+) porque ya tiene (\d+) enlaces\.$/);
    if (valenceExisting) return `Cannot add a ${t(valenceExisting[1])} bond to ${t(valenceExisting[2]).toLowerCase()} ${valenceExisting[3]} because it already has ${valenceExisting[4]} bonds.`;

    const valenceAttempt = source.match(/^No se puede añadir un enlace (simple|doble|triple) en el (Carbono|Oxígeno|Nitrógeno|Flúor|Cloro|Bromo|Yodo) (\d+) porque alcanzaría (\d+) enlaces y su máximo es (\d+)\.$/);
    if (valenceAttempt) return `Cannot add a ${t(valenceAttempt[1])} bond to ${t(valenceAttempt[2]).toLowerCase()} ${valenceAttempt[3]} because it would reach ${valenceAttempt[4]} bonds and its maximum is ${valenceAttempt[5]}.`;

    const blockedValence = source.match(/^Acción bloqueada: el (Carbono|Oxígeno|Nitrógeno|Flúor|Cloro|Bromo|Yodo) (\d+) quedaría con (\d+) enlaces y su máximo es (\d+)\.$/);
    if (blockedValence) return `Action blocked: ${t(blockedValence[1])} ${blockedValence[2]} would have ${blockedValence[3]} bonds and its maximum is ${blockedValence[4]}.`;

    const functionalValence = source.match(/^No se puede añadir (.+) en el (Carbono|Oxígeno|Nitrógeno|Flúor|Cloro|Bromo|Yodo) (\d+): alcanzaría (\d+) enlaces y su máximo es (\d+)\.$/);
    if (functionalValence) return `Cannot add ${t(functionalValence[1])} to ${t(functionalValence[2]).toLowerCase()} ${functionalValence[3]}: it would reach ${functionalValence[4]} bonds and its maximum is ${functionalValence[5]}.`;

    const convertValence = source.match(/^No se puede convertir el nodo (\d+) en (.+): conservaría (\d+) enlaces y su máximo es (\d+)\.$/);
    if (convertValence) return `Node ${convertValence[1]} cannot be converted to ${t(convertValence[2])}: it would keep ${convertValence[3]} bonds and its maximum is ${convertValence[4]}.`;

    const aliasBack = source.match(/^(.+) volvió a mostrarse como \((.+)\) y se recalculó el orden alfabético\.$/);
    if (aliasBack) return `${localizedCommonAlkylName(aliasBack[1])} is now shown again as (${localizedIupac(aliasBack[2])}), and alphabetical order was recalculated.`;

    const aliasCommon = source.match(/^\((.+)\) ahora se muestra como (.+); el nombre completo se reordenó alfabéticamente\.$/);
    if (aliasCommon) return `(${localizedIupac(aliasCommon[1])}) is now shown as ${localizedCommonAlkylName(aliasCommon[2])}; the full name was reordered alphabetically.`;

    const ringNameBack = source.match(/^(.+) volvió a mostrarse como (.+)\.$/);
    if (ringNameBack) return `${localizedIupac(ringNameBack[1])} is now shown again as ${localizedIupac(ringNameBack[2])}.`;

    const ringNameSimple = source.match(/^(.+) ahora se muestra como (.+); en un ciclo con una sola insaturación, el localizador 1 puede omitirse\.$/);
    if (ringNameSimple) return `${localizedIupac(ringNameSimple[1])} is now shown as ${localizedIupac(ringNameSimple[2])}; in a ring with a single unsaturation, locant 1 may be omitted.`;

    const completeRingExample = source.match(/^(.+) es un ejemplo completo\. Para añadir otro núcleo aromático, elige Benceno\.$/);
    if (completeRingExample) return `${localizedIupac(completeRingExample[1])} is a complete example. To add another aromatic ring, choose Benzene.`;

    const autoNameBuilder = source.match(/^Lista con ([^:]+): (.+)\. Ya quedó añadida a tu historial automático\.$/);
    if (autoNameBuilder) {
      const engine = autoNameBuilder[1]
        .replace("OpenChemLib y el respaldo integrado", "OpenChemLib and the integrated fallback")
        .replace("constructor local de respaldo", "local fallback builder");
      let result = autoNameBuilder[2];
      const warningText = " OPSIN informó una posible ambigüedad del nombre.";
      const hasWarning = result.endsWith(warningText);
      if (hasWarning) result = result.slice(0, -warningText.length);
      const commonSeparator = "; también se conoce como ";
      const commonIndex = result.indexOf(commonSeparator);
      const systematic = commonIndex >= 0 ? result.slice(0, commonIndex) : result;
      const common = commonIndex >= 0 ? result.slice(commonIndex + commonSeparator.length) : "";
      const commonText = common ? `; also known as ${translateCommonName("en", common)}` : "";
      const warning = hasWarning ? " OPSIN reported a possible ambiguity in the name." : "";
      return `Ready with ${engine}: ${localizedIupac(systematic)}${commonText}.${warning} It has been added to your automatic history.`;
    }

    const themeManual = source.match(/^Tema (oscuro|claro) fijado manualmente\.$/);
    if (themeManual) return `${t(themeManual[1])[0].toUpperCase()}${t(themeManual[1]).slice(1)} theme set manually.`;

    return dynamicUiText(language, source);
  };
  const resolveLocalizedFeedbackMessage = (message: LocalizedFeedbackMessage) => {
    switch (message.id) {
      case "source":
        return localizedDynamicText(message.source);
      case "smiles.empty":
        return t("Escribe o pega un SMILES antes de cargarlo.");
      case "smiles.isotope-unsupported":
        return t("La estructura contiene isótopos explícitos que el editor todavía no admite. No se importó para evitar alterar su identidad química.");
      case "smiles.exported":
        return t("La molécula actual se exportó como archivo .smi compatible con SMILES.");
      case "smiles.imported": {
        const name = message.suggestedName
          ? language === "en" ? localizedIupac(message.suggestedName) : message.suggestedName
          : language === "en" ? "Local IUPAC name unavailable for this structure" : "Nombre IUPAC local no disponible para esta estructura";
        const extraRecords = message.importedRecords
          ? language === "en"
            ? ` The file contains ${message.importedRecords} records; SciU imported the first molecule.`
            : ` El archivo contiene ${message.importedRecords} registros; SciU importó la primera molécula.`
          : "";
        return language === "en"
          ? `SMILES imported with OpenChemLib. ${message.suggestedName ? "Suggested IUPAC name" : "Local IUPAC name unavailable for this structure"}${message.suggestedName ? `: ${name}` : ""}.${extraRecords}`
          : `SMILES importado con OpenChemLib. ${message.suggestedName ? `Nombre IUPAC sugerido: ${name}` : name}.${extraRecords}`;
      }
      case "formula.no-catalog":
        return language === "en"
          ? "Valid molecular formula, but no verified structures are available in the catalog yet."
          : "La fórmula molecular es válida, pero todavía no hay estructuras verificadas disponibles en el catálogo.";
      case "formula.empty":
        return t("Escribe una fórmula molecular. Ejemplo: C6H12O.");
      case "formula.isomers":
        return message.complete
          ? language === "en"
            ? `${message.count} constitutional isomers were found for ${message.formula}.`
            : `Se encontraron ${message.count} isómeros constitucionales para ${message.formula}.`
          : language === "en"
            ? `${message.count} representative structures were found for ${message.formula}. The list is not intended to be exhaustive.`
            : `Se encontraron ${message.count} estructuras representativas para ${message.formula}. La lista no pretende ser exhaustiva.`;
      case "formula.pubchem-rejected":
        return language === "en"
          ? `PubChem CID ${message.cid} could not pass the canvas valence checks; the current molecule was kept.`
          : `PubChem CID ${message.cid} no superó las comprobaciones de valencia del canvas; se conservó la molécula actual.`;
      case "formula.pubchem-identity": {
        const name = message.iupacName
          ? message.iupacName
          : language === "en" ? `PubChem compound ${message.cid}` : `Compuesto PubChem ${message.cid}`;
        return language === "en"
          ? `PubChem identity: ${name} · CID ${message.cid} · ${message.formula}. ${message.nameUnavailable ? "Local IUPAC name unavailable for this structure." : "OrgoRush's local name is calculated separately from the structure."}`
          : `Identidad PubChem: ${name} · CID ${message.cid} · ${message.formula}. ${message.nameUnavailable ? "Nombre IUPAC local no disponible para esta estructura." : "El nombre local de OrgoRush se calcula por separado desde la estructura."}`;
      }
      case "formula.isomer-loaded":
        return language === "en"
          ? `Molecule updated: ${message.nameEn}.`
          : `Molécula actualizada: ${message.nameEs}.`;
    }
  };
  const localizedDetail = (value: string) => {
    if (language === "es") return value;
    const ringMatch = value.match(/^anillo de (\d+) carbonos$/);
    if (ringMatch) return `ring of ${ringMatch[1]} carbons`;
    const substituentMatch = value.match(/^un sustituyente (.+)$/);
    if (substituentMatch) return `one ${localizedIupac(substituentMatch[1])} substituent`;
    return t(value) !== value ? t(value) : localizedIupac(value);
  };
  const localizedRingTemplateName = (template: RingTemplate) =>
    language === "en" && template.labelEn ? template.labelEn : localizedIupac(template.label);
  const localizedRingTemplateDetail = (template: RingTemplate) =>
    language === "en" && template.detailEn ? template.detailEn : localizedDetail(template.detail);
  const [molecule, setMolecule] = useState<Molecule>(() =>
    buildEditor?.initialMolecule ? cloneMolecule(buildEditor.initialMolecule) : makeChain(1),
  );
  const [isPristineInitialMolecule, setIsPristineInitialMolecule] = useState(true);
  const [undoPristineStates, setUndoPristineStates] = useState<boolean[]>([]);
  const [futurePristineStates, setFuturePristineStates] = useState<boolean[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(1);
  const [undoStack, setUndoStack] = useState<Molecule[]>([]);
  const [future, setFuture] = useState<Molecule[]>([]);
  const [historyEntries, setHistoryEntries] = useState<HistoryEntry[]>([]);
  const [savedEntries, setSavedEntries] = useState<HistoryEntry[]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [canvasExpanded, setCanvasExpanded] = useState(false);
  const [expandedViewFrame, setExpandedViewFrame] = useState<MoleculeVisualExtent | null>(null);
  const [expandedZoom, setExpandedZoom] = useState(1);
  const [pngExportOpen, setPngExportOpen] = useState(false);
  const [imageExportFormat, setImageExportFormat] = useState<ImageExportFormat>("png");
  const [pngExportScale, setPngExportScale] = useState<PngExportScale>(2);
  const [pngUsingCustomSize, setPngUsingCustomSize] = useState(false);
  const [pngExportWidth, setPngExportWidth] = useState("1200");
  const [pngExportHeight, setPngExportHeight] = useState("800");
  const [pngExportAspectRatio, setPngExportAspectRatio] = useState(1.5);
  const [pngLockAspectRatio, setPngLockAspectRatio] = useState(true);
  const [pngBackgroundMode, setPngBackgroundMode] = useState<PngBackgroundMode>("canvas");
  const [pngColorMode, setPngColorMode] = useState<PngColorMode>("color");
  const [pngIncludeSelection, setPngIncludeSelection] = useState(false);
  const [pngPreviewMarkup, setPngPreviewMarkup] = useState("");
  const [exportColors, setExportColors] = useState<ExportColorPalette>({
    main: DEFAULT_STRUCTURE_COLORS.main,
    functional: DEFAULT_STRUCTURE_COLORS.functional,
    substituent: DEFAULT_STRUCTURE_COLORS.branch,
  });
  const [librarySection, setLibrarySection] = useState<LibrarySection>("history");
  const [historyQuery, setHistoryQuery] = useState("");
  const [historyIdentity, setHistoryIdentity] = useState<string | null>(null);
  const [historyScope, setHistoryScope] = useState<HistoryScope>("device");
  const [historyReady, setHistoryReady] = useState(false);
  const [historySyncState, setHistorySyncState] = useState<HistorySyncState>("loading");
  const [historyMessage, setHistoryMessage] = useState("Preparando tu historial…");
  const [historyImporting, setHistoryImporting] = useState(false);
  const [historyClearing, setHistoryClearing] = useState(false);
  const [savedBusy, setSavedBusy] = useState(false);
  const [historyTransferNotice, setHistoryTransferNotice] = useState<HistoryTransferNotice | null>(null);
  const [soundEnabled, setSoundPreference] = useState(true);
  useEffect(() => {
    let enabled = true;
    try { enabled = readSoundEnabled(window.localStorage); } catch { /* Storage can be blocked. */ }
    setSoundEnabled(enabled);
    const frame = requestAnimationFrame(() => setSoundPreference(enabled));
    return () => cancelAnimationFrame(frame);
  }, []);
  const [showHydrogens, setShowHydrogens] = useState(true);
  const [showNumbering, setShowNumbering] = useState(!isolatedBuild);
  const [showSteroidRingLabels, setShowSteroidRingLabels] = useState(true);
  const [numberingScale, setNumberingScale] = useState(DEFAULT_NUMBERING_SCALE);
  const [numberingScalePreferenceReady, setNumberingScalePreferenceReady] = useState(false);
  const [functionalGroupScale, setFunctionalGroupScale] = useState(DEFAULT_FUNCTIONAL_GROUP_SCALE);
  const [functionalGroupScalePreferenceReady, setFunctionalGroupScalePreferenceReady] = useState(false);
  const [semiDevelopedLabelScale, setSemiDevelopedLabelScale] = useState(DEFAULT_SEMI_DEVELOPED_LABEL_SCALE);
  const [semiDevelopedLabelScalePreferenceReady, setSemiDevelopedLabelScalePreferenceReady] = useState(false);
  const [tetrahedralBadgeScale, setTetrahedralBadgeScale] = useState(DEFAULT_TETRAHEDRAL_BADGE_SCALE);
  const [tetrahedralBadgeScalePreferenceReady, setTetrahedralBadgeScalePreferenceReady] = useState(false);
  const [semiDevelopedStereoDisplay, setSemiDevelopedStereoDisplay] = useState<SemiDevelopedStereoDisplay>(DEFAULT_SEMI_DEVELOPED_STEREO_DISPLAY);
  const [semiDevelopedStereoPreferenceReady, setSemiDevelopedStereoPreferenceReady] = useState(false);
  const [highlightSubstituents, setHighlightSubstituents] = useState(true);
  const [viewMode, setViewMode] = useState<ViewMode>("semi-developed");
  const [newBondOrder, setNewBondOrder] = useState<BondOrder>(1);
  const [fusionSelection, setFusionSelection] = useState<{ molecule: Molecule; a: number; b: number } | null>(null);
  const selectedFusionBond = fusionSelection?.molecule === molecule ? fusionSelection : null;
  const [showIupacName, setShowIupacName] = useState(!isolatedBuild);
  const [panelPositions, setPanelPositions] = useState<PanelPositions>(DEFAULT_PANEL_POSITIONS);
  const [draggingPanelId, setDraggingPanelId] = useState<MovablePanelId | null>(null);
  const [raisedPanelId, setRaisedPanelId] = useState<MovablePanelId | null>(null);
  const [panelDraggingEnabled, setPanelDraggingEnabled] = useState(false);
  const [panelDragPreferenceReady, setPanelDragPreferenceReady] = useState(false);
  const panelPositionsRef = useRef<PanelPositions>(DEFAULT_PANEL_POSITIONS);
  const activePanelDragRef = useRef<ActivePanelDrag | null>(null);
  const [compoundContext, setCompoundContext] = useState<CompoundContext | null>(null);
  const [compoundContextLoadingKey, setCompoundContextLoadingKey] = useState("");
  const [compoundContextRetryToken, setCompoundContextRetryToken] = useState(0);
  const [externalInfoSource, setExternalInfoSource] = useState<"wikipedia" | "pubchem">("wikipedia");
  const externalSourceManuallySelectedRef = useRef(false);
  const [externalInfoCollapsed, setExternalInfoCollapsed] = useState(false);
  const [nomenclatureConvention, setNomenclatureConvention] = useState<NomenclatureConvention>("current");
  const [showStereochemistry, setShowStereochemistry] = useState(isolatedBuild);
  const [advancedScreenReaderEnabled, setAdvancedScreenReaderEnabled] = useState(false);
  const [highContrastEnabled, setHighContrastEnabled] = useState(false);
  const [largeTextEnabled, setLargeTextEnabled] = useState(false);
  const [doubleBondPatternEnabled, setDoubleBondPatternEnabled] = useState(false);
  const [largeTargetsEnabled, setLargeTargetsEnabled] = useState(false);
  const [dyslexiaTypefaceEnabled, setDyslexiaTypefaceEnabled] = useState(false);
  const [simplifiedModeEnabled, setSimplifiedModeEnabled] = useState(false);
  const [highlightInteractivesEnabled, setHighlightInteractivesEnabled] = useState(false);
  const [stereochemistryPreferenceReady, setStereochemistryPreferenceReady] = useState(false);
  const [guidedTourState, dispatchGuidedTour] = useReducer(guidedTourReducer, INITIAL_GUIDED_TOUR_STATE);
  const guidedTourTriggerRef = useRef<HTMLButtonElement | null>(null);
  const guidedTourPanelRef = useRef<HTMLElement | null>(null);
  const [guidedTourPosition, setGuidedTourPosition] = useState<{ top: number; left: number; side: string } | null>(null);
  const [showReasoningHelp, setShowReasoningHelp] = useState(true);
  const [reasoningPeekContext, setReasoningPeekContext] = useState<{ key: string; molecule: typeof molecule } | null>(null);
  const [activeReasoningReference, setActiveReasoningReference] = useState<{ key: string; molecule: typeof molecule; step: string } | null>(null);
  const [selectedUnsaturationReference, setSelectedUnsaturationReference] = useState<{ semanticId: string; key: string; molecule: typeof molecule } | null>(null);
  const reasoningHoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reasoningPointerNavigated = useRef(false);
  const reasoningScrollTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reasoningHighlightTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reasoningPeekTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [showSkeletalHint, setShowSkeletalHint] = useState(true);
  const [showBondInteractionHint, setShowBondInteractionHint] = useState(true);
  const [showAlkylPalette, setShowAlkylPalette] = useState(false);
  const [showRingPalette, setShowRingPalette] = useState(false);
  const [placementTool, setPlacementTool] = useState<
    { kind: "ring"; template: RingTemplate; mode: RingInsertMode }
    | { kind: "alkyl"; template: AlkylTemplate }
    | { kind: "functional"; template: FunctionalGroupTemplate }
    | null
  >(null);
  const [draggedRingTemplate, setDraggedRingTemplate] = useState<RingTemplate | null>(null);
  const [ringFusionDropTarget, setRingFusionDropTarget] = useState<RingFusionDropTarget | null>(null);
  const [toolPointer, setToolPointer] = useState<{ x: number; y: number } | null>(null);
  const [clickRipples, setClickRipples] = useState<{ id: number; x: number; y: number }[]>([]);
  const rippleSequence = useRef(0);
  const lastToolPointer = useRef<{ x: number; y: number } | null>(null);
  const focusRingPicker = useCallback((element: HTMLDivElement | null) => {
    // Opening the contextual library is a consequence of selecting an atom;
    // it must not move the document away from the canvas.
    element?.querySelector<HTMLButtonElement>(
      ".bond-stereochemistry-actions button:not(:disabled), .ring-option:not(:disabled)",
    )?.focus({ preventScroll: true });
  }, []);
  const [showFunctionalPalette, setShowFunctionalPalette] = useState(false);
  const [showExamplesPanel, setShowExamplesPanel] = useState(false);
  const [toolPanelTarget, setToolPanelTarget] = useState<HTMLDivElement | null>(null);
  const toolPanelSlotRef = useCallback((element: HTMLDivElement | null) => setToolPanelTarget(element), []);
  const [ringInsertMode, setRingInsertMode] = useState<RingInsertMode>("replace");
  const [commonAlkylNameSelections, setCommonAlkylNameSelections] = useState<string[]>([]);
  const [themePreference, setThemePreference] = useState<ThemePreference>("auto");
  const [automaticDark, setAutomaticDark] = useState(false);
  const [showCreatorCredit, setShowCreatorCredit] = useState(false);
  const [baseNotice, setNotice] = useState("Selecciona un carbono para añadir otro o toca un enlace para cambiar su orden.");
  const [valenceAlert, setValenceAlert] = useState<string | null>(null);
  const [nameBuilderOpen, setNameBuilderOpen] = useState(false);
  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const [iupacDockExpanded, setIupacDockExpanded] = useState(false);
  const [iupacInput, setIupacInput] = useState("");
  const [nameBuilderBusy, setNameBuilderBusy] = useState(false);
  const nameConstructionGeneration = useRef(0);
  const [nameBuilderFeedback, setNameBuilderFeedback] = useState<NameBuilderFeedback | null>(null);
  const [nameSuggestion, setNameSuggestion] = useState<CommonNameSuggestion | null>(null);
  const [nameSuggestionPreview, setNameSuggestionPreview] = useState<Molecule | null>(null);
  const [nameSuggestionPreviewLoading, setNameSuggestionPreviewLoading] = useState(false);
  const [smilesPanelOpen, setSmilesPanelOpen] = useState(false);
  const [smilesImporting, setSmilesImporting] = useState(false);
  const [smilesInput, setSmilesInput] = useState("");
  const [smilesFeedback, setSmilesFeedback] = useState<SmilesFeedback | null>(null);
  const [formulaPanelOpen, setFormulaPanelOpen] = useState(false);
  const [formulaInput, setFormulaInput] = useState("");
  const [formulaFeedback, setFormulaFeedback] = useState<FormulaBuilderFeedback | null>(null);
  const [formulaResult, setFormulaResult] = useState<FormulaIsomerGeneration | null>(null);
  const [selectedFormulaIsomer, setSelectedFormulaIsomer] = useState<string | null>(null);
  const [formulaCandidateResult, setFormulaCandidateResult] = useState<FormulaCandidateSearchResult | null>(null);
  const [formulaCandidateLoading, setFormulaCandidateLoading] = useState(false);
  const formulaSearchControllerRef = useRef<AbortController | null>(null);
  const formulaSearchGenerationRef = useRef(0);
  const formulaSearchFormulaRef = useRef<string | null>(null);
  const formulaInputRef = useRef(formulaInput);
  const formulaPanelOpenRef = useRef(false);
  const formulaCandidateResolverRef = useRef<ReturnType<typeof createFormulaCandidateResolver> | null>(null);
  if (formulaCandidateResolverRef.current === null) {
    formulaCandidateResolverRef.current = createFormulaCandidateResolver();
  }
  const cancelFormulaCandidateSearch = (showCancelled = false) => {
    formulaSearchGenerationRef.current += 1;
    const formula = formulaSearchFormulaRef.current;
    const hadActiveRequest = formulaSearchControllerRef.current !== null;
    formulaSearchControllerRef.current?.abort();
    formulaSearchControllerRef.current = null;
    formulaSearchFormulaRef.current = null;
    setFormulaCandidateLoading(false);
    if (showCancelled && hadActiveRequest && formula) {
      setFormulaCandidateResult({
        status: "cancelled",
        formula,
        receivedRecords: 0,
        acceptedCount: 0,
        rejectedCount: 0,
        candidates: [],
      });
    } else if (hadActiveRequest || !showCancelled) {
      setFormulaCandidateResult(null);
    }
  };
  const closeFormulaPanel = () => {
    formulaPanelOpenRef.current = false;
    cancelFormulaCandidateSearch();
    setFormulaPanelOpen(false);
  };
  const closeContextualPanels = () => {
    setShowAlkylPalette(false);
    setShowRingPalette(false);
    setShowFunctionalPalette(false);
    setNameBuilderOpen(false);
    setSmilesPanelOpen(false);
    closeFormulaPanel();
    setShowExamplesPanel(false);
  };
  const [reasoningSourceName, setReasoningSourceName] = useState<string | null>(null);
  const [sourceNameOverride, setSourceNameOverride] = useState<string | null>(null);
  const [loadedPubChemIdentity, setLoadedPubChemIdentity] = useState<PubChemStructureIdentity | null>(null);
  const lastPersistedSignature = useRef("");
  const previousSelectedId = useRef<number | null>(null);
  const valenceAlertTimer = useRef<number | null>(null);
  // After rejecting an order, the next activation continues from the next valid
  // state instead of repeatedly trying the same impossible transition.
  const skippedBondOrder = useRef(new Map<string, BondOrder>());
  const suppressBondClickAfterDrop = useRef(false);
  const suppressRingPickerClickAfterDrag = useRef(false);
  const moleculeSvgRef = useRef<SVGSVGElement | null>(null);
  const workspaceGridRef = useRef<HTMLDivElement | null>(null);
  const canvasExpandButtonRef = useRef<HTMLButtonElement | null>(null);
  const expandedCanvasCloseButtonRef = useRef<HTMLButtonElement | null>(null);
  const expandedWorkspaceRef = useRef<HTMLDivElement | null>(null);
  const historyCloseButtonRef = useRef<HTMLButtonElement | null>(null);
  const pngExportCloseButtonRef = useRef<HTMLButtonElement | null>(null);
  const settingsTriggerButtonRef = useRef<HTMLButtonElement | null>(null);
  const settingsCloseButtonRef = useRef<HTMLButtonElement | null>(null);
  const compoundLookupNamesRef = useRef<string[]>([]);

  useEffect(() => {
    if (isolatedBuild) return;
    const restoreDismissedHints = window.setTimeout(() => {
      try {
        setShowSkeletalHint(window.sessionStorage.getItem(SKELETAL_HINT_DISMISSED_STORAGE_KEY) !== "true");
        setShowBondInteractionHint(window.sessionStorage.getItem(BOND_HINT_DISMISSED_STORAGE_KEY) !== "true");
      } catch {
        // The hints remain visible by default when session storage is unavailable.
      }
    }, 0);
    return () => window.clearTimeout(restoreDismissedHints);
  }, [isolatedBuild]);

  useEffect(() => {
    if (isolatedBuild) return;
    let decision: ReturnType<typeof readGuidedTourDecision> = null;
    try {
      decision = readGuidedTourDecision(window.localStorage);
    } catch {
      // The first-visit guide remains available when browser storage is blocked.
    }
    dispatchGuidedTour({ type: "initialize", decision });
  }, [isolatedBuild]);

  const rememberGuidedTourDecision = useCallback((decision: "completed" | "skipped") => {
    try {
      writeGuidedTourDecision(window.localStorage, decision);
    } catch {
      // The guide remains dismissible for this page view when storage is blocked.
    }
  }, []);

  const openGuidedTour = () => dispatchGuidedTour({ type: "open" });
  const dismissGuidedTour = useCallback(() => {
    if (guidedTourState.completion === "pending") rememberGuidedTourDecision("skipped");
    dispatchGuidedTour({ type: "dismiss" });
    window.requestAnimationFrame(() => guidedTourTriggerRef.current?.focus({ preventScroll: true }));
  }, [guidedTourState.completion, rememberGuidedTourDecision]);
  const advanceGuidedTour = useCallback(() => {
    if (guidedTourState.step >= GUIDED_TOUR_STEP_COUNT - 1) {
      rememberGuidedTourDecision("completed");
      dispatchGuidedTour({ type: "next" });
      window.requestAnimationFrame(() => guidedTourTriggerRef.current?.focus({ preventScroll: true }));
      return;
    }
    dispatchGuidedTour({ type: "next" });
  }, [guidedTourState.step, rememberGuidedTourDecision]);
  const markGuidedTourToolsOpened = () => {
    // Opening an exploration mode does not replace the explicit finish action.
  };
  const closeSettings = () => {
    setSettingsOpen(false);
    dispatchGuidedTour({ type: "settings-closed" });
  };

  useEffect(() => () => {
    formulaSearchGenerationRef.current += 1;
    formulaSearchControllerRef.current?.abort();
    formulaSearchControllerRef.current = null;
  }, []);

  const dismissCanvasHint = (hint: "skeletal" | "bond") => {
    if (hint === "skeletal") {
      setShowSkeletalHint(false);
      try {
        window.sessionStorage.setItem(SKELETAL_HINT_DISMISSED_STORAGE_KEY, "true");
      } catch {
        // Dismissal still applies for the current render when storage is unavailable.
      }
      return;
    }
    setShowBondInteractionHint(false);
    try {
      window.sessionStorage.setItem(BOND_HINT_DISMISSED_STORAGE_KEY, "true");
    } catch {
      // Dismissal still applies for the current render when storage is unavailable.
    }
  };

  useEffect(() => {
    if (nameBuilderOpen) nameInputRef.current?.focus({ preventScroll: true });
  }, [nameBuilderOpen]);

  useEffect(() => {
    const grid = workspaceGridRef.current;
    if (!grid) return;
    const updateEditorHeight = () => {
      // Follow the masthead out of view without ever placing the editing row
      // beneath the fixed name dock. This only changes available CSS space.
      const top = Math.max(20, Math.ceil(grid.getBoundingClientRect().top));
      grid.style.setProperty("--editor-top-offset", `${top}px`);
    };
    updateEditorHeight();
    window.addEventListener("scroll", updateEditorHeight, { passive: true });
    window.addEventListener("resize", updateEditorHeight);
    return () => {
      window.removeEventListener("scroll", updateEditorHeight);
      window.removeEventListener("resize", updateEditorHeight);
    };
  }, []);

  const closeExpandedCanvas = useCallback(() => {
    setCanvasExpanded(false);
    window.requestAnimationFrame(() => canvasExpandButtonRef.current?.focus({ preventScroll: true }));
  }, []);

  const openExpandedCanvas = useCallback(() => {
    setCanvasExpanded(true);
    window.requestAnimationFrame(() => expandedCanvasCloseButtonRef.current?.focus({ preventScroll: true }));
  }, []);

  useEffect(() => {
    if (isolatedBuild) return;
    if (!canvasExpanded && !pngExportOpen && !historyOpen && !settingsOpen) return undefined;
    const body = window.document.body;
    const scrollY = window.scrollY;
    const previousOverflow = body.style.overflow;
    const previousPaddingRight = body.style.paddingRight;
    const previousPosition = body.style.position;
    const previousTop = body.style.top;
    const previousWidth = body.style.width;
    const scrollbarWidth = Math.max(0, window.innerWidth - window.document.documentElement.clientWidth);
    body.style.overflow = "hidden";
    if (settingsOpen) {
      body.style.position = "fixed";
      body.style.top = `-${scrollY}px`;
      body.style.width = "100%";
    }
    if (scrollbarWidth > 0) body.style.paddingRight = `${scrollbarWidth}px`;
    return () => {
      body.style.overflow = previousOverflow;
      body.style.paddingRight = previousPaddingRight;
      body.style.position = previousPosition;
      body.style.top = previousTop;
      body.style.width = previousWidth;
      if (settingsOpen) window.scrollTo(0, scrollY);
    };
  }, [isolatedBuild, canvasExpanded, pngExportOpen, historyOpen, settingsOpen]);

  useEffect(() => {
    if (!canvasExpanded || pngExportOpen) return undefined;
    const keepFocusInWorkspace = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      const workspace = expandedWorkspaceRef.current;
      if (!workspace) return;
      const focusable = Array.from(workspace.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )).filter((element) => element.offsetParent !== null);
      if (!focusable.length) return;
      const currentIndex = focusable.indexOf(window.document.activeElement as HTMLElement);
      const nextIndex = event.shiftKey
        ? currentIndex <= 0 ? focusable.length - 1 : currentIndex - 1
        : currentIndex === focusable.length - 1 ? 0 : currentIndex + 1;
      event.preventDefault();
      focusable[nextIndex].focus();
    };
    window.document.addEventListener("keydown", keepFocusInWorkspace);
    return () => window.document.removeEventListener("keydown", keepFocusInWorkspace);
  }, [canvasExpanded, pngExportOpen]);

  const adjacency = useMemo(() => buildAdjacency(molecule), [molecule]);
  const calculatedAnalysis = useMemo(
    () => analyzeMolecule(molecule, commonAlkylNameSelections),
    [molecule, commonAlkylNameSelections],
  );
  const legacyAnalysis = useMemo(
    () => analyzeMolecule(molecule, commonAlkylNameSelections, "iupac-1979-legacy"),
    [molecule, commonAlkylNameSelections],
  );
  const hasHeterocycle = useMemo(() => moleculeContainsHeterocycle(molecule), [molecule]);
  const structureColorStyle = useMemo(() => ({
    "--structure-main": "var(--orgorush-structure-main)",
    "--structure-branch": DEFAULT_STRUCTURE_COLORS.branch,
  }) as CSSProperties, []);
  const exportColorStyle = useMemo(() => ({
    "--structure-main": exportColors.main,
    "--structure-branch": exportColors.substituent,
    "--structure-functional": exportColors.functional,
  }) as CSSProperties, [exportColors]);
  const currentMoleculeSmiles = useMemo(() => moleculeToSmiles(molecule), [molecule]);
  const isMethaneStructure = currentMoleculeSmiles.ok && currentMoleculeSmiles.smiles === "C";
  const showPristineMethaneName = isPristineInitialMolecule && isMethaneStructure;
  const activePubChemIdentity = !isPristineInitialMolecule
    && loadedPubChemIdentity
    && currentMoleculeSmiles.ok
    && currentMoleculeSmiles.smiles === loadedPubChemIdentity.smiles
    ? loadedPubChemIdentity
    : null;
  const compoundIdentity = useMemo(() => {
    if (!currentMoleculeSmiles.ok) return null;
    return {
      canonicalSmiles: currentMoleculeSmiles.smiles,
      ...(activePubChemIdentity?.cid ? { cid: activePubChemIdentity.cid } : {}),
      ...(activePubChemIdentity?.inchiKey ? { inchiKey: activePubChemIdentity.inchiKey } : {}),
    };
  }, [activePubChemIdentity, currentMoleculeSmiles]);
  const compoundContextKey = compoundIdentity ? compoundIdentityKey(compoundIdentity) : "";
  const currentCompoundContext = compoundContext?.identityKey === compoundContextKey
    && compoundContext.language === language
    ? compoundContext
    : null;
  const compoundContextLoading = Boolean(compoundContextKey) && compoundContextLoadingKey === compoundContextKey;
  const externalUnavailableReason = externalInfoUnavailableReason(currentCompoundContext);
  const namingPubChemIdentity = useMemo(
    () => !isPristineInitialMolecule && currentMoleculeSmiles.ok
      ? pubChemIdentityForNomenclature(currentMoleculeSmiles.smiles, activePubChemIdentity, currentCompoundContext)
      : null,
    [activePubChemIdentity, currentCompoundContext, currentMoleculeSmiles, isPristineInitialMolecule],
  );
  const pubChemIupacName = namingPubChemIdentity?.iupacName;
  // PubChem identity confirmation is separate from translation: this local
  // grammar can localize only a name whose provider SMILES is bound to the
  // current graph. It does not establish that PubChem's name is the preferred PIN.
  const compositionalExternalSpanishName = pubChemIupacName
    ? localizeCompositionalExternalName(molecule, pubChemIupacName, {
      verifiedExternalSmiles: currentMoleculeSmiles.ok && namingPubChemIdentity?.smiles === currentMoleculeSmiles.smiles
        ? namingPubChemIdentity.smiles : undefined,
    }) : null;
  const externalCandidateNameUnavailable = Boolean(namingPubChemIdentity
    && externalCandidateNeedsNeutralLocalName(molecule, calculatedAnalysis));
  const externalNameIsPrimary = externalCandidateNameUnavailable && Boolean(pubChemIupacName);
  const heterocycleHydroxylNameUnavailable = heterocycleHasUnrepresentedHydroxylGroups(molecule);
  const localNameRequiresExternal = externalCandidateNeedsNeutralLocalName(molecule, calculatedAnalysis)
    || heterocycleHydroxylNameUnavailable;
  const sourceNameOverrideRequiresExternal = Boolean(sourceNameOverride && localNameRequiresExternal);
  const localSuggestedNameUnavailable = (sourceNameOverride === null
    && externalCandidateNeedsNeutralLocalName(molecule, calculatedAnalysis))
    || externalCandidateNameUnavailable
    || heterocycleHydroxylNameUnavailable;
  const analysis = useMemo(
    () => sourceNameOverrideRequiresExternal
      ? { ...calculatedAnalysis, name: sourceNameOverride! }
      : localSuggestedNameUnavailable || externalNameIsPrimary
        ? calculatedAnalysis
        : resolveLocalizedCurrentAnalysis(molecule, calculatedAnalysis, language, commonAlkylNameSelections),
    [calculatedAnalysis, sourceNameOverride, sourceNameOverrideRequiresExternal, localSuggestedNameUnavailable, externalNameIsPrimary,
      molecule, language, commonAlkylNameSelections],
  );
  const hasActiveSelection = selectedId !== null;
  const selectedAtom = molecule.atoms.find((atom) => atom.id === selectedId) ?? molecule.atoms[0];
  const pinName = useMemo(
    () => externalNameIsPrimary
      ? pubChemIupacName!
      : sourceNameOverrideRequiresExternal
        ? language === "es"
          ? localizeChemicalNameForDisplay(sourceNameOverride!, "es", { source: "external" })
          : localizedIupac(sourceNameOverride!)
      : localSuggestedNameUnavailable
        ? externalCandidateLocalDisplayName(molecule, calculatedAnalysis, language)
        : stripStereochemicalDescriptors(suggestedIupacNameWithOmittedLocants(analysis)),
    [analysis, calculatedAnalysis, externalCandidateNameUnavailable, externalNameIsPrimary, language, localSuggestedNameUnavailable, localizedIupac, molecule, pubChemIupacName, sourceNameOverride, sourceNameOverrideRequiresExternal],
  );
  const verifiedLinearAttachmentName = useMemo(() => {
    if (nomenclatureConvention !== "current" || localSuggestedNameUnavailable || externalNameIsPrimary) return undefined;
    const candidate = linearMultipleAttachmentName(molecule, analysis);
    return candidate && analysis.name === candidate ? candidate : undefined;
  }, [analysis, externalNameIsPrimary, localSuggestedNameUnavailable, molecule, nomenclatureConvention]);
  const verifiedLinearAttachmentStereoName = verifiedLinearAttachmentName
    && /^\(\d+[EZ]\)-/.test(verifiedLinearAttachmentName) ? verifiedLinearAttachmentName : undefined;
  const verifiedLinearAttachmentStereochemicalName = verifiedLinearAttachmentName
    ? linearMultipleAttachmentStereochemicalName(molecule,analysis) : undefined;
  const stereochemistryAvailable = useMemo(
    () => getMainChainStereoDescriptors(molecule, analysis.mainChain, true).length > 0
      || getTetrahedralStereoCenters(molecule).length > 0
      || Boolean(verifiedLinearAttachmentStereoName),
    [analysis.mainChain, molecule, verifiedLinearAttachmentStereoName],
  );
  // An unassigned but stereogenic double bond must be editable without
  // assigning E/Z merely by enabling the display switch.
  const stereochemistryControlsAvailable = stereochemistryAvailable || molecule.bonds.some(
    ([a,b,order = 1]) => order === 2 && isDoubleBondEZToggleAvailable(molecule, a, b),
  );
  const stereochemicalName = useMemo(
    () => !stereochemistryAvailable || localSuggestedNameUnavailable || externalNameIsPrimary
      ? pinName
      : verifiedLinearAttachmentName
        ? verifiedLinearAttachmentStereochemicalName
          ? localizedIupac(verifiedLinearAttachmentStereochemicalName)
          : pinName
        : formatStereochemicalName(molecule, analysis.mainChain, pinName, { explicitDoubleBonds: true }),
    [analysis.mainChain, externalNameIsPrimary, localSuggestedNameUnavailable, localizedIupac, molecule, pinName, stereochemistryAvailable,
      verifiedLinearAttachmentName, verifiedLinearAttachmentStereochemicalName],
  );
  const stereochemistryEnabled = showStereochemistry && !simplifiedModeEnabled;
  const nameWithSelectedStereochemistry = stereochemistryEnabled && stereochemistryAvailable
    ? stereochemicalName
    : pinName;
  const legacyNameWithSelectedStereochemistry = stereochemistryEnabled
    && (getMainChainStereoDescriptors(molecule, legacyAnalysis.mainChain, true).length > 0
      || getTetrahedralStereoCenters(molecule).length > 0)
    ? formatStereochemicalName(molecule, legacyAnalysis.mainChain, stripStereochemicalDescriptors(legacyAnalysis.name), { explicitDoubleBonds: true })
    : stripStereochemicalDescriptors(legacyAnalysis.name);
  const legacyNameUnavailable = legacyLocalNameIsUnavailable(molecule, legacyAnalysis);
  const legacyResolution = useMemo(
    () => resolveLegacyNomenclature(molecule,legacyAnalysis,legacyNameWithSelectedStereochemistry,
      {stereochemistry:stereochemistryEnabled}),
    [legacyAnalysis, legacyNameWithSelectedStereochemistry, legacyNameUnavailable, molecule, stereochemistryEnabled],
  );
  // Validation always uses the original source string. A localized display
  // name is produced only when the FULL grammar proves the complete construction.
  const directlyVerifiedName = (pubChemIupacName ? reconcileSystematicName(molecule,pubChemIupacName) : null)
    ?? (reasoningSourceName ? reconcileSystematicName(molecule,reasoningSourceName) : null);
  const verifiedExternalAlternative = !directlyVerifiedName && externalNameIsPrimary
    && currentCompoundContext?.pubchemStatus==="verified" && currentCompoundContext.pubchem?.cid===namingPubChemIdentity?.cid
    ? reconcileGeometricNameAlternative(molecule,currentCompoundContext.pubchem?.synonyms ?? []) : null;
  const verifiedSystematicModel = directlyVerifiedName ?? verifiedExternalAlternative
    ?? reconcileSystematicName(molecule, "17β-hydroxyandrost-4-en-3-one");
  let verifiedSystematicPresentation = verifiedSystematicModel
    ? presentValidatedSystematicName(verifiedSystematicModel, language) : null;
  if (verifiedSystematicModel && verifiedSystematicPresentation && !verifiedSystematicPresentation.localized
    && language === "es" && !localSuggestedNameUnavailable && !externalNameIsPrimary
    && !sourceNameOverrideRequiresExternal && !stereochemistryAvailable) {
    const localName = applyNomenclatureConvention(localizedIupac(stripStereochemicalDescriptors(
      suggestedIupacNameWithOmittedLocants(calculatedAnalysis))), "current", language);
    verifiedSystematicPresentation = selectVerifiedLocalizedPresentation(verifiedSystematicModel, molecule, language, localName);
  }
  // Purine reconciliation currently proves the English grammar. Keep that
  // verified literal while localizing its explanation.
  const suggestedName = verifiedSystematicModel?.parentSystem === "purine"
    ? verifiedSystematicModel.name
    : language === "en" && compositionalExternalSpanishName
    ? pubChemIupacName!
    : verifiedSystematicPresentation?.localized
    ? verifiedSystematicPresentation.name
    : compositionalExternalSpanishName
      ?? (externalNameIsPrimary
      ? verifiedSystematicPresentation?.name
        ?? verifiedPubChemSystematicDisplayName(namingPubChemIdentity!, language)
        ?? localizeChemicalNameForDisplay(pubChemIupacName!, language, { source: "external" })
      : verifiedSystematicPresentation?.name
        ?? applyNomenclatureConvention(localizedIupac(nameWithSelectedStereochemistry), "current", language));
  const externalNameSource = externalNameIsPrimary ? verifiedExternalAlternative?.name ?? pubChemIupacName
    : sourceNameOverrideRequiresExternal ? sourceNameOverride : undefined;
  const unlocalizedVerifiedSystematicName = language === "es" && verifiedSystematicPresentation
    && !verifiedSystematicPresentation.localized && !compositionalExternalSpanishName ? verifiedSystematicPresentation.name : undefined;
  const externalNameHasSpanishDisplay = language === "en" ? true
    : Boolean(compositionalExternalSpanishName || verifiedSystematicPresentation?.localized
      || (!verifiedSystematicPresentation && (!externalNameSource
        || Boolean(externalNameIsPrimary && verifiedPubChemSystematicDisplayName(namingPubChemIdentity!, language))
        || localizeChemicalNameForDisplay(externalNameSource, "es", { source: "external" }) !== externalNameSource
        || translateSpanishIupacToOpsin(externalNameSource) !== externalNameSource)));
  const externalNameLookupStatus = externalNameSource
    ? externalNameHasSpanishDisplay ? "success" as const : "unlocalized" as const
    : unlocalizedVerifiedSystematicName ? "unlocalized" as const
    : currentCompoundContext
    ? currentCompoundContext.pubchemStatus === "retrieval-error"
      ? "error" as const
      : currentCompoundContext.pubchem?.iupacName
        ? "success" as const
        : "unsupported" as const
    : !isolatedBuild && showIupacName && Boolean(compoundContextKey) && localSuggestedNameUnavailable
      ? "loading" as const
      : "idle" as const;
  const currentIupacNameState = resolveIupacNameState({
    localStatus: localSuggestedNameUnavailable || sourceNameOverrideRequiresExternal || unlocalizedVerifiedSystematicName
      ? "unsupported" : "success",
    localName: suggestedName,
    externalStatus: externalNameLookupStatus,
    externalName: externalNameSource || unlocalizedVerifiedSystematicName ? suggestedName : undefined,
  });
  const currentNameDisplay = currentIupacNameState.status === "loading"
    ? language === "en" ? "Calculating IUPAC name…" : "Calculando nombre IUPAC…"
    : currentIupacNameState.status === "error"
      ? language === "en" ? "Could not calculate IUPAC name" : "No se pudo calcular el nombre IUPAC"
      : currentIupacNameState.status === "external-error"
        ? language === "en" ? "Could not verify external naming; local support is unknown" : "No se pudo consultar PubChem; el soporte local sigue sin confirmarse"
      : currentIupacNameState.status === "external-unlocalized"
        ? language === "en" ? "A name was found, but no verified Spanish version is available" : "Se encontró un nombre, pero no hay una versión española verificada"
      : suggestedName;
  const legacyDisplay = legacyProfileDisplayName({
    language,
    suggestedName,
    spanish1979Name: legacyResolution.spanishResolution.name,
    english1979Name: legacyResolution.englishName,
  });
  const nomenclatureVariants = selectableNomenclatureConventions(language).map((convention) => ({
    convention,
    label: nomenclatureConventionLabel(convention, language),
    name: convention === "current" ? currentNameDisplay : legacyDisplay.name,
    available: convention === "current" || legacyDisplay.available,
  }));
  const activeNomenclatureConvention = !simplifiedModeEnabled
    ? migrateNomenclatureConvention(nomenclatureConvention, language)
    : "current";
  const activeLocalNameUnavailable = activeNomenclatureConvention === "current"
    ? currentIupacNameState.status === "unsupported" : legacyNameUnavailable;
  const displayedIupacName = nomenclatureVariants.find(
    (variant) => variant.convention === activeNomenclatureConvention,
  )?.name ?? localizedIupac(nameWithSelectedStereochemistry);
  const displayedCompositionalExternalName = activeNomenclatureConvention === "current"
    && Boolean(compositionalExternalSpanishName)
    && displayedIupacName === (language === "es" ? compositionalExternalSpanishName : pubChemIupacName);
  // The current-profile label can be a loading/unlocalized status message.
  // Reconcile chemistry against its underlying candidate name, never that UI text.
  const activeChemicalName = activeNomenclatureConvention === "current" ? suggestedName : displayedIupacName;
  const displayedNameCopyable = (activeNomenclatureConvention === "current"
      ? currentIupacNameState.status === "success" && externalNameHasSpanishDisplay : !legacyNameUnavailable)
    && Boolean(nomenclatureVariants.find((variant) => variant.convention === activeNomenclatureConvention)?.available)
    && displayedIupacName !== "-";
  const verifiedLocalCommonName = curatedCommonNameForSmiles(
    currentMoleculeSmiles.ok ? currentMoleculeSmiles.smiles : undefined,
    language,
  ) ?? (localSuggestedNameUnavailable
    ? null
    : calculatedAnalysis.commonName
      ? translateCommonName(language, calculatedAnalysis.commonName)
      : getCuratedCommonName(calculatedAnalysis.name, language));
  const verifiedExternalCommonName = namingPubChemIdentity
    ? verifiedPubChemCommonName(namingPubChemIdentity, language)
    : null;
  const commonNameToPresent = verifiedExternalCommonName ?? verifiedLocalCommonName;
  const commonNameRecord = commonNameToPresent ? chemicalNameRecord({
    name: commonNameToPresent,
    category: "common",
    language,
    profile: null,
    source: verifiedExternalCommonName ? "PubChem identity-pinned equivalence" : "OrgoRush graph-linked alias",
    verification: verifiedExternalCommonName ? "exact-identity" : "local-graph-generation",
    pinStatus: "not-applicable",
  }) : null;
  const currentSystematicNameRecord = chemicalNameRecord({
    name: externalNameSource ?? suggestedName,
    category: isVerifiedRetainedName(externalNameSource ?? suggestedName, language, "IUPAC 2013") ? "retained" : "systematic-iupac-2013",
    language: language === "es" && !externalNameHasSpanishDisplay && externalNameSource ? "en" : language,
    profile: "IUPAC 2013",
    source: isVerifiedRetainedName(externalNameSource ?? suggestedName, language, "IUPAC 2013")
      ? "IUPAC Blue Book retained-name example + OrgoRush graph"
      : displayedCompositionalExternalName
      ? "PubChem IUPACName + OrgoRush compositional localization"
      : verifiedExternalAlternative ? "PubChem synonym + OrgoRush verified derivation"
      : externalNameIsPrimary ? "PubChem IUPACName" : "OrgoRush local structure engine",
    verification: displayedCompositionalExternalName || verifiedExternalAlternative ? "structure-roundtrip"
      : externalNameIsPrimary ? "exact-identity" : "local-graph-generation",
    pinStatus: "not-verified",
  });
  const legacySystematicNameRecord = legacyDisplay.available ? chemicalNameRecord({
    name: legacyDisplay.name,
    category: isVerifiedRetainedName(legacyDisplay.name, language, "IUPAC 1979") ? "retained" : "systematic-iupac-1979",
    language,
    profile: "IUPAC 1979",
    source: isVerifiedRetainedName(legacyDisplay.name, language, "IUPAC 1979")
      ? legacyDisplay.name === (language === "en" ? "ethylene" : "etileno")
        ? "IUPAC 1979 Rule A-3.1 retained name"
        : "IUPAC 1979 Rule A-3.2 retained name"
      : "OrgoRush IUPAC 1979 legacy engine",
    verification: isVerifiedRetainedName(legacyDisplay.name, language, "IUPAC 1979") ? "structure-roundtrip" : "local-graph-generation",
    pinStatus: isVerifiedRetainedName(legacyDisplay.name, language, "IUPAC 1979") ? "not-applicable" : "not-verified",
  }) : null;
  const alternativeSynonymRecords = currentCompoundContext?.pubchem
    ? pubChemAlternativeSynonymRecords(verifiedPubChemAlternativeSynonyms(
      { cid: currentCompoundContext.pubchem.cid, inchiKey: currentCompoundContext.pubchem.inchiKey },
      currentCompoundContext.pubchem.synonyms ?? [],
    ), currentCompoundContext.pubchem.cid)
    : [];
  const visibleCommonName = commonNameToPresent
    && normalizeNomenclatureDisplayName(displayedIupacName) !== normalizeNomenclatureDisplayName(commonNameToPresent)
    ? commonNameToPresent
    : null;
  const commonNameLabel = commonNameRecord?.verification === "exact-identity"
    ? language === "en" ? "Common name · PubChem identity verified:" : "Nombre común · identidad verificada en PubChem:"
    : language === "en" ? "Common name · linked to the active graph:" : "Nombre común · asociado al grafo activo:";
  const pubChemRecordTitle = currentCompoundContext?.pubchem?.recordTitle;
  const titleIdentity = namingPubChemIdentity ?? (currentCompoundContext?.pubchem
    ? { cid: currentCompoundContext.pubchem.cid, inchiKey: currentCompoundContext.pubchem.inchiKey }
    : {});
  const recordTitleHasVerifiedAlias = verifiedPubChemRecordTitleEquivalent(
    titleIdentity,
    pubChemRecordTitle,
    commonNameToPresent,
  );
  const showPubChemRecordTitle = Boolean(pubChemRecordTitle && !recordTitleHasVerifiedAlias && ![
    ...nomenclatureVariants.map((variant) => variant.name),
    commonNameToPresent ?? "",
    namingPubChemIdentity?.iupacName ?? "",
  ].some((name) => name && normalizeNomenclatureDisplayName(name) === normalizeNomenclatureDisplayName(pubChemRecordTitle)));
  const availableSubstituentAliases = useMemo(() => {
    const found = new Map<string, { alias: NonNullable<ReturnType<typeof getSubstituentAlias>>; selectionKey: string }>();
    calculatedAnalysis.substituents.forEach((substituent) => {
      const alias = getSubstituentAlias(substituent.name);
      const selectionKey = getSubstituentAliasSelectionKey(substituent);
      if (alias && selectionKey) found.set(selectionKey, { alias, selectionKey });
    });
    return [...found.values()];
  }, [calculatedAnalysis.substituents]);
  const suggestionPreviewIupacName = useMemo(
    () => nameSuggestionPreview
      ? localizedIupac(stripStereochemicalDescriptors(analyzeMolecule(nameSuggestionPreview).name))
      : nameSuggestion?.name ?? "",
    [language, nameSuggestion, nameSuggestionPreview],
  );
  const canonicalIupacName = nameWithSelectedStereochemistry;
  const localizedCanonicalIupacName = localizedIupac(nameWithSelectedStereochemistry);
  const exportIupacName=selectedNomenclatureExportName({convention:activeNomenclatureConvention,
    displayedName:displayedIupacName,copyable:displayedNameCopyable,canonicalName:canonicalIupacName});
  const localizedExportIupacName=selectedNomenclatureExportName({convention:activeNomenclatureConvention,
    displayedName:displayedIupacName,copyable:displayedNameCopyable,canonicalName:localizedCanonicalIupacName});
  const formulaIsomerMolecules = useMemo(() => {
    const molecules = new Map<string, Molecule>();
    if (!formulaResult?.ok) return molecules;
    formulaResult.isomers.forEach((isomer) => {
      const converted = moleculeFromSmiles(isomer.smiles);
      if (converted.ok) molecules.set(isomer.id, converted.molecule);
    });
    return molecules;
  }, [formulaResult]);

  useEffect(() => {
    compoundLookupNamesRef.current = [canonicalIupacName];
  }, [canonicalIupacName]);

  useEffect(() => {
    if (isolatedBuild) return;
    const restore = window.setTimeout(() => {
      const restored = readPanelPositions();
      panelPositionsRef.current = restored;
      setPanelPositions(restored);
    }, 0);
    return () => window.clearTimeout(restore);
  }, [isolatedBuild]);

  useEffect(() => {
    if (isolatedBuild) return;
    let enabled = false;
    try {
      enabled = window.localStorage.getItem(PANEL_DRAG_ENABLED_STORAGE_KEY) === "on";
    } catch {
      // Keep dragging available for the current session when storage is unavailable.
    }
    const restore = window.setTimeout(() => {
      setPanelDraggingEnabled(enabled);
      setPanelDragPreferenceReady(true);
    }, 0);
    return () => window.clearTimeout(restore);
  }, [isolatedBuild]);

  useEffect(() => {
    if (isolatedBuild) return;
    if (!panelDragPreferenceReady) return;
    try {
      window.localStorage.setItem(PANEL_DRAG_ENABLED_STORAGE_KEY, panelDraggingEnabled ? "on" : "off");
    } catch {
      // The preference remains usable for the current session without storage.
    }
  }, [isolatedBuild, panelDragPreferenceReady, panelDraggingEnabled]);


  useEffect(() => {
    if (isolatedBuild) return;
    if (!showIupacName || !compoundContextKey || !compoundIdentity) return undefined;

    const controller = new AbortController();
    const debounceTimer = window.setTimeout(() => {
      setCompoundContextLoadingKey(compoundContextKey);
      void compoundContextResolver.resolve({
        ...compoundIdentity,
        names: compoundLookupNamesRef.current,
      }, language, controller.signal, (context) => {
        if (!controller.signal.aborted) {
          setCompoundContext((current) => mergeCompoundContext(current, context));
        }
      })
        .then((context) => {
          if (!controller.signal.aborted) {
            setCompoundContext((current) => mergeCompoundContext(current, context));
          }
        })
        .catch(() => {
          if (!controller.signal.aborted) {
            setCompoundContext((current) => current?.identityKey === compoundContextKey
              && current.language === language
              && (current.pubchem || current.wikipedia)
              ? current
              : { identityKey: compoundContextKey, language,
                  pubchemStatus: "retrieval-error", wikipediaStatus: "retrieval-error" });
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setCompoundContextLoadingKey((currentKey) => currentKey === compoundContextKey ? "" : currentKey);
          }
        });
    }, 550);

    return () => {
      window.clearTimeout(debounceTimer);
      controller.abort();
    };
  }, [isolatedBuild, compoundContextKey, compoundContextRetryToken, compoundIdentity, language, showIupacName]);

  useEffect(() => {
    externalSourceManuallySelectedRef.current = false;
    const reset = window.setTimeout(() => setExternalInfoSource("wikipedia"), 0);
    return () => window.clearTimeout(reset);
  }, [compoundContextKey]);

  useEffect(() => {
    // PubChem can arrive before Wikipedia. Show whichever verified source is
    // available, then prefer Wikipedia if its article arrives later.
    if (externalSourceManuallySelectedRef.current) return undefined;
    const preferredSource = preferredExternalInfoSource(currentCompoundContext);
    if (!preferredSource) return undefined;
    const preferAvailableSource = window.setTimeout(() => setExternalInfoSource(preferredSource), 0);
    return () => window.clearTimeout(preferAvailableSource);
  }, [currentCompoundContext]);

  const panelStyle = (panelId: MovablePanelId) => ({
    "--panel-x": `${panelPositions[panelId].x}px`,
    "--panel-y": `${panelPositions[panelId].y}px`,
  } as CSSProperties);

  const renderPanelPosition = (panelId: MovablePanelId, position: PanelPosition) => {
    const panel = document.getElementById(panelId);
    if (!panel) return;
    panel.style.setProperty("--panel-x", `${position.x}px`);
    panel.style.setProperty("--panel-y", `${position.y}px`);
  };

  const commitPanelPosition = (panelId: MovablePanelId, position: PanelPosition) => {
    const next = { ...panelPositionsRef.current, [panelId]: position };
    panelPositionsRef.current = next;
    setPanelPositions(next);
    persistPanelPositions(next);
  };

  const clampPanelToViewport = (
    panel: HTMLElement,
    current: PanelPosition,
    requested: PanelPosition,
  ): PanelPosition => {
    const rect = panel.getBoundingClientRect();
    const deltaX = requested.x - current.x;
    const deltaY = requested.y - current.y;
    const margin = 12;
    let nextX = requested.x;
    let nextY = requested.y;
    const left = rect.left + deltaX;
    const right = rect.right + deltaX;
    const top = rect.top + deltaY;
    const bottom = rect.bottom + deltaY;

    if (left < margin) nextX += margin - left;
    if (right > window.innerWidth - margin) nextX -= right - (window.innerWidth - margin);
    if (top < margin) nextY += margin - top;
    if (bottom > window.innerHeight - margin && rect.height < window.innerHeight - margin * 2) {
      nextY -= bottom - (window.innerHeight - margin);
    }
    return { x: nextX, y: nextY };
  };

  const isPanelInteractiveTarget = (target: EventTarget | null) =>
    target instanceof Element && Boolean(target.closest("button, a, input, select, textarea, label"));

  const beginPanelDrag = (panelId: MovablePanelId, event: ReactPointerEvent<HTMLDivElement>) => {
    if (!panelDraggingEnabled || event.button !== 0 || window.innerWidth <= 800 || isPanelInteractiveTarget(event.target)) return;
    const panel = document.getElementById(panelId);
    if (!panel) return;
    const position = panelPositionsRef.current[panelId];
    activePanelDragRef.current = {
      panelId,
      pointerId: event.pointerId,
      startPointerX: event.clientX,
      startPointerY: event.clientY,
      startPosition: position,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    setRaisedPanelId(panelId);
    setDraggingPanelId(panelId);
    event.preventDefault();
  };

  const movePanelDrag = (panelId: MovablePanelId, event: ReactPointerEvent<HTMLDivElement>) => {
    const active = activePanelDragRef.current;
    if (!active || active.panelId !== panelId || active.pointerId !== event.pointerId) return;
    const panel = document.getElementById(panelId);
    if (!panel) return;
    const requested = {
      x: active.startPosition.x + event.clientX - active.startPointerX,
      y: active.startPosition.y + event.clientY - active.startPointerY,
    };
    const next = clampPanelToViewport(panel, panelPositionsRef.current[panelId], requested);
    panelPositionsRef.current = { ...panelPositionsRef.current, [panelId]: next };
    renderPanelPosition(panelId, next);
  };

  const endPanelDrag = (panelId: MovablePanelId, event: ReactPointerEvent<HTMLDivElement>) => {
    const active = activePanelDragRef.current;
    if (!active || active.panelId !== panelId || active.pointerId !== event.pointerId) return;
    activePanelDragRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    setDraggingPanelId(null);
    commitPanelPosition(panelId, panelPositionsRef.current[panelId]);
  };

  const resetPanelPosition = (panelId: MovablePanelId, event: { target: EventTarget | null }) => {
    if (window.innerWidth <= 800 || isPanelInteractiveTarget(event.target)) return;
    const reset = { x: 0, y: 0 };
    renderPanelPosition(panelId, reset);
    commitPanelPosition(panelId, reset);
  };

  const resetAllPanelPositions = () => {
    const resetPositions: PanelPositions = {
      "structure-panel": { x: 0, y: 0 },
      "analysis-panel": { x: 0, y: 0 },
    };
    activePanelDragRef.current = null;
    setDraggingPanelId(null);
    setRaisedPanelId(null);
    panelPositionsRef.current = resetPositions;
    renderPanelPosition("structure-panel", resetPositions["structure-panel"]);
    renderPanelPosition("analysis-panel", resetPositions["analysis-panel"]);
    setPanelPositions(resetPositions);
    persistPanelPositions(resetPositions);
  };
  const effectiveLocalName = applyNomenclatureConvention(localizedIupac(nameWithSelectedStereochemistry), "current", language);
  const verifiedCompound = currentCompoundContext?.pubchemStatus === "verified" ? currentCompoundContext.pubchem : undefined;
  const verifiedUnlocantedAlkene = activeNomenclatureConvention === "current" && Boolean(verifiedCompound
    && verifiedCompound.cid === namingPubChemIdentity?.cid && verifiedCompound.iupacName === pubChemIupacName
    && compositionalExternalSpanishName && !localSuggestedNameUnavailable && !externalNameIsPrimary
    && !sourceNameOverrideRequiresExternal && activeChemicalName === displayedIupacName
    && compatibleUnlocantedAlkeneName(molecule, analysis, activeChemicalName, effectiveLocalName));
  const { analysis: activeAnalysis, steps: localizedReasoningSteps, fragments: reasoningNameFragments, links: localReasoningNameLinkParts } = buildActiveIupacReasoning({
    molecule,
    analyses: { current: analysis, legacy: language==="es"?legacyResolution.spanishAnalysis:legacyResolution.englishAnalysis },
    enabledAliases: commonAlkylNameSelections,
    sourceName: reasoningSourceName,
    displayedName: displayedIupacName,
    generatedNames: nomenclatureVariants.filter((variant) => variant.available).map((variant) => variant.name),
    verifiedUnlocantedAlkene,
    convention: activeNomenclatureConvention,
    language,
    canHighlight: showIupacName && displayedNameCopyable
      && (activeNomenclatureConvention !== "current" || !externalNameIsPrimary) && !sourceNameOverrideRequiresExternal
      && !verifiedSystematicPresentation?.localized
      && (!isPristineInitialMolecule || showPristineMethaneName),
  });
  const derivationConsistency = useMemo(() => resolveDerivationConsistency({
    molecule,
    activeName: activeChemicalName,
    activeProfile: activeNomenclatureConvention === "current" ? "current" : "legacy",
    language,
    currentSourceName: verifiedSystematicModel?.name,
  }),[molecule,activeChemicalName,activeNomenclatureConvention,language,verifiedSystematicModel?.name]);
  const reconciledDerivation = derivationConsistency.canonicalDerivation ?? derivationConsistency.derivation;
  const [symmetryChoice, setSymmetryChoice] = useState<{model: typeof reconciledDerivation; index:number}|null>(null);
  const symmetryChoiceIndex=symmetryChoice?.model===reconciledDerivation?symmetryChoice.index:0;
  const validatedDerivation=useMemo(() => reconciledDerivation
    ? selectEquivalentAssignment(reconciledDerivation,symmetryChoiceIndex) : null, [reconciledDerivation,symmetryChoiceIndex]);
  const automaticNumberingAvailable = !sourceNameOverrideRequiresExternal || derivationConsistency.status === "verified";
  const effectiveShowNumbering = showNumbering && automaticNumberingAvailable;
  const structuralColoring = useMemo(() => classifyValidatedStructureColors(molecule, validatedDerivation), [molecule, validatedDerivation]);
  const structuralProfile = activeNomenclatureConvention === "iupac-1979-es" || activeNomenclatureConvention === "iupac-1979-legacy-en"
    ? "iupac-1979-legacy" as const : "blue-book-2013" as const;
  const structuralParentSelection = useMemo(() => parentStructureSelectionEvidence(molecule, activeAnalysis, language,
    language === "en" ? translateSpanishIupacToOpsin(activeAnalysis.chainName) || activeAnalysis.chainName : activeAnalysis.chainName,
    structuralProfile), [molecule, activeAnalysis, language, structuralProfile]);
  const structuralEvidence = useMemo(() => deriveStructuralComponents(molecule, "", activeAnalysis.mainChain,
    structuralProfile, structuralParentSelection), [molecule, activeAnalysis.mainChain, structuralProfile, structuralParentSelection]);
  const contextualDerivationNumbering=!!validatedDerivation?.parentSystem || !!structuralEvidence.carbohydrate;
  const visualNumbering: ReadonlyMap<number, number | string> = contextualDerivationNumbering ? new Map() : validatedDerivation
    ? buildValidatedVisualNumbering(molecule, validatedDerivation)
    : activeAnalysis.retainedFused?.status === "SUPPORTED" ? activeAnalysis.retainedFused.locants : activeAnalysis.numberedAtoms;
  const branchCountingGuides = buildBranchCountingGuides(molecule, validatedDerivation);
  const selectedCarboxylContext = selectedAromaticCarboxylCarbonContext({
    molecule, derivation: validatedDerivation, selectedAtomId: selectedId, language, visualNumbering,
  });
  const notice = selectedCarboxylContext
    ? `${selectedCarboxylContext.heading} ${selectedCarboxylContext.explanation}`
    : baseNotice;
  const mainChainSet = new Set(validatedDerivation?.parentAtomIds ?? activeAnalysis.mainChain);
  const parentIsRing = validatedDerivation
    ? molecule.rings?.some(ring => ring.atomIds.every(id => mainChainSet.has(id)))
      || structuralEvidence.components.some(region => region.kind === "ringSystem"
        && region.atomIds.every(id => mainChainSet.has(id)))
    : analysis.family !== "acyclic";
  // An external name without a verified local presentation has no validated
  // correspondence to the local analysis. Do not present its parent colors as authoritative.
  const reasoningUnsupported = activeLocalNameUnavailable
    || (activeNomenclatureConvention === "current" && currentIupacNameState.status !== "success")
    || (activeNomenclatureConvention === "current" && !externalNameHasSpanishDisplay)
    || (activeNomenclatureConvention === "current" && externalNameIsPrimary)
    || sourceNameOverrideRequiresExternal
    || (!!structuralEvidence.carbohydrate && !validatedDerivation);
  // These conservative pyridine-acid names remain unreconciled (PARTIAL), but
  // their graph-backed ring and carboxyl evidence can still be shown without
  // presenting the name's parent locants as verified.
  const pyridineRingForPartialEvidence = useMemo(() => heterocycleRing(molecule), [molecule]);
  const unreconciledPyridineAcid = useMemo(() => !validatedDerivation
    && Boolean(pyridineRingForPartialEvidence
      && simplePyridineCarboxylicAcidAnalysis(molecule, pyridineRingForPartialEvidence)),
  [molecule, pyridineRingForPartialEvidence, validatedDerivation]);
  const functionalizedLocalReasoning = !reasoningUnsupported && !validatedDerivation
    && Object.values(reasoningNameFragments).some(fragment => fragment.semanticId === "functionalized:complete"
      || /^functionalized:branch-[1-2]:complete$/.test(fragment.semanticId ?? ""));
  const structuralDerivation = { ...structuralEvidence,
    name: { ...structuralEvidence.name, text: displayedIupacName } };
  const reasoningReferenceKey = `${language}|${activeNomenclatureConvention}|${displayedIupacName}|${currentMoleculeSmiles.ok ? currentMoleculeSmiles.smiles : ""}`;
  const selectedUnsaturationSemanticId = selectedUnsaturationReference?.key === reasoningReferenceKey && selectedUnsaturationReference.molecule === molecule
    ? selectedUnsaturationReference.semanticId
    : null;
  const reasoningPeekOpen = reasoningPeekContext?.key === reasoningReferenceKey && reasoningPeekContext.molecule === molecule;
  const activeReasoningStep = activeReasoningReference?.key === reasoningReferenceKey && activeReasoningReference.molecule === molecule ? activeReasoningReference.step : null;
  const setActiveReasoningStep = (step: string | null) => setActiveReasoningReference(step ? { key: reasoningReferenceKey, molecule, step } : null);
  const setReasoningPeekOpen = (open: boolean) => setReasoningPeekContext(open ? { key: reasoningReferenceKey, molecule } : null);
  const reasoningHelpVisible = showReasoningHelp || reasoningPeekOpen;
  const reasoningVisualsEnabled = !practiceOpen && !isolatedBuild && showIupacName
    && displayedNameCopyable && (activeNomenclatureConvention !== "current" || !externalNameIsPrimary)
    && !sourceNameOverrideRequiresExternal && (!isPristineInitialMolecule || showPristineMethaneName);
  const reasoningVisualReferences = buildReasoningVisualReferences({ molecule, analysis: activeAnalysis,
    steps: localizedReasoningSteps, fragments: reasoningNameFragments, displayedName: displayedIupacName, enabled: reasoningVisualsEnabled });
  const reasoningVisualTargets = reasoningVisualReferences.steps;
  const fullPriorityReasoning = useMemo(() => {
    if(!validatedDerivation)return null;
    // The canonical proof remains the structure/color identity. A separately
    // reconciled active spelling supplies its own component IDs and offsets.
    const presentation=displayedIupacName===validatedDerivation.name ? validatedDerivation
      : presentValidatedSystematicName(validatedDerivation,language).name===displayedIupacName
        ? reconcileSystematicName(molecule,displayedIupacName) : null;
    return buildValidatedPriorityReasoning({
      derivation:presentation??validatedDerivation, graph:molecule, language,
      activeName:presentation?.name??activeChemicalName, structuralEvidence, profile:structuralProfile,
      alphabeticalOrder:localizedReasoningSteps.find(step=>step.alphabeticalOrder)?.alphabeticalOrder,
    });
  }, [validatedDerivation,molecule,language,localizedReasoningSteps,activeChemicalName,displayedIupacName,structuralEvidence,structuralProfile]);
  const inventoryNameFragments=useMemo(()=>{
    if(!validatedDerivation)return [];
    const inventory=buildPedagogicalNameInventory(validatedDerivation,molecule,validatedDerivation.name);
    if(displayedIupacName===validatedDerivation.name) return inventory.components.flatMap(item=>{
      if(item.evidence!=="available" || item.aspect!=="identity" || !["parent","suffix","prefix","substituent","unsaturation"].includes(item.role))return [];
      const kind:ReasoningNameFragment["kind"]=item.role==="parent"?"parent":item.role==="suffix"?"function"
        :item.role==="unsaturation"?"unsaturation":"substituent";
      const semanticId=item.aspect==="identity"&&item.id.includes(".identity.")&&item.dependsOn.length===1
        ? item.dependsOn[0] : item.id;
      return [{text:item.text,start:item.start,kind,label:item.text,semanticId,atomIds:item.atomIds,bondIds:item.bondIds}];
    });
    if(language==="es" && presentValidatedSystematicName(validatedDerivation,"es").name===displayedIupacName)
      {
        const localized=reconcileSystematicName(molecule,displayedIupacName);
        return translatedInventoryFragments(inventory,displayedIupacName,localized
          ?buildPedagogicalNameInventory(localized,molecule,displayedIupacName):undefined);
      }
    return [];
  },[validatedDerivation,molecule,displayedIupacName,language]);
  const structuralPriorityReasoning = useMemo(() => shouldShowStructuralPriorityReasoning({
    hasValidatedDerivation: !!validatedDerivation,
    reasoningUnsupported: reasoningUnsupported || unreconciledPyridineAcid,
    structuralStatus: structuralDerivation.status,
  })
    ? buildStructuralPriorityReasoning({ derivation: structuralDerivation, language,
      parentSelection: structuralParentSelection, graph: molecule, profile:structuralProfile }) : null,
  [validatedDerivation, reasoningUnsupported, unreconciledPyridineAcid, structuralEvidence, displayedIupacName, language, structuralParentSelection, structuralProfile, molecule]);
  const localInitialDecision = !fullPriorityReasoning && !structuralPriorityReasoning
    ? selectLocalInitialDecision({graph:molecule,analysis:activeAnalysis,profile:structuralProfile}) : null;
  const localSteps: PriorityReasoningStep[] = localizedReasoningSteps.map(step => ({ ...step, target: reasoningVisualReferences.steps[step.number],
      fragments: reasoningNameFragments[step.number], fragmentTargets: reasoningVisualReferences.fragments,
      componentIds: [], componentKind: undefined, source: "local" as const,
      semanticRole:step.nameRole==="numbering"?"numbering":step.nameRole==="parent"?"parent"
        :step.tetrahedralStage||step.nameRole==="stereo"?"stereo":undefined }));
  if (!reasoningUnsupported && !fullPriorityReasoning && !structuralPriorityReasoning
    && activeNomenclatureConvention === "current" && !externalNameIsPrimary && !sourceNameOverrideRequiresExternal) {
    const principal = activeAnalysis.primaryFunctionalGroup;
    const functionStep = localSteps[localizedReasoningSteps.findIndex(step => step.nameRole === "function")];
    const characteristicGroups = activeAnalysis.functionalGroups.filter(group => suffixFunctionalGroups.has(group.kind));
    if (functionStep && characteristicGroups.length === 1 && principal && principal !== "ester"
      && !retainedFunctionalParentReasoning(activeAnalysis, language, displayedIupacName)) {
      const contribution = functionalContributionReasoning(activeAnalysis, "function", language, displayedIupacName);
      if (contribution) functionStep.nameExplanation = contribution;
      const numberingIndex = localizedReasoningSteps.findIndex(step => step.nameRole === "numbering");
      const source = localizedReasoningSteps[numberingIndex];
      const comparison = source?.numberingComparison;
      const positions = principalLocantOccurrences(activeAnalysis);
      const position = positions[0];
      if (source && activeAnalysis.family === "acyclic" && (principal === "alcohol" || principal === "ketone")
        && positions.length === 1 && functionStep.fragments?.text.startsWith(`${position}-`)
        && (source.orientationTie === "equivalent" || comparison?.criterion === "principal-function"
          && comparison.comparison === -1)) {
        const higher = comparison?.reverseLocants[0];
        localSteps[numberingIndex].nameExplanation = source.orientationTie === "equivalent"
          ? language === "en" ? `The functional group is at carbon ${position} from either end.`
            : `El grupo funcional queda en el carbono ${position} desde cualquiera de los extremos.`
          : language === "en" ? `Number from the end that gives the functional group locant ${position} instead of ${higher}.`
            : `Se numera desde el extremo que da al grupo funcional el localizador ${position}, en vez de ${higher}.`;
      }
    }
    const parentStep = localSteps.find(step => step.semanticRole === "parent");
    const ring = heterocycleRing(molecule);
    const namedRing = ring && registeredHeterocycleParentForRing(molecule, ring);
    if (parentStep && ring && namedRing) {
      const retainedName = namedRing.name[language].toLocaleLowerCase(language);
      if (displayedIupacName.includes(retainedName)) {
        const retained=isRetainedMonocyclicParent(namedRing.id);
        parentStep.nameExplanation = language === "en"
          ? `${heterocycleRingCompositionText(molecule, ring, language)} This ring uses the ${retained?"retained":"systematic Hantzsch–Widman"} parent name ${retainedName}.`
          : `${heterocycleRingCompositionText(molecule, ring, language)} Este anillo recibe el nombre ${retained?"retenido":"sistemático de Hantzsch–Widman"} ${retainedName}.`;
        // Only the already supported retained-parent route provides this
        // conventional numbering. A position must agree in every permitted
        // ring traversal before it can be stated for a particular atom.
        if(retained && activeAnalysis.mainChain.length===ring.atomIds.length
          && ring.atomIds.every(id=>activeAnalysis.mainChain.includes(id))){
          const paths=heterocycleNumberedPaths(molecule,ring);
          const hetero=ring.atomIds.filter(id=>(getAtom(id,molecule)?.element??"C")!=="C");
          const positions=hetero.flatMap(id=>{
            const position=activeAnalysis.numberedAtoms.get(id);
            return position!==undefined && paths.length>0 && paths.every(path=>path.indexOf(id)+1===position)
              ? [`${getElement(getAtom(id,molecule)!)}${position}`] : [];
          });
          if(positions.length===hetero.length && positions.length){
            parentStep.nameExplanation+=language==="en"
              ? ` In conventional ring numbering these atoms are ${positions.join(" and ")}; these positions need not be written in the parent name.`
              : ` En la numeración convencional del anillo estos átomos son ${positions.join(" y ")}; esas posiciones no tienen que escribirse en el nombre del padre.`;
          }
        }
      }
    }
    const size = activeAnalysis.mainChain.length;
    if(parentStep && principal==="alcohol" && activeAnalysis.family==="acyclic"
      && characteristicGroups.length===1 && !activeAnalysis.substituents.length
      && !activeAnalysis.doubleBondLocants.length && !activeAnalysis.tripleBondLocants.length
      && molecule.atoms.filter(atom=>(atom.element??"C")==="C").length===size
      && molecule.bonds.filter(([a,b])=>activeAnalysis.mainChain.includes(a)&&activeAnalysis.mainChain.includes(b))
        .every(([, ,order])=>(order??1)===1)){
      const saturated=language==="en"
        ? "The carbon–carbon bonds in this chain are single."
        : "Los enlaces carbono–carbono de esta cadena son simples.";
      parentStep.nameExplanation=[parentStep.nameExplanation??parentStep.explanation,saturated].filter(Boolean).join(" ");
    }
    const equivalentLocalNumbering=localizedReasoningSteps.find(step=>step.nameRole==="numbering")?.orientationTie==="equivalent";
    if(parentStep && equivalentLocalNumbering && activeAnalysis.family==="acyclic" && !principal
      && !activeAnalysis.substituents.length && size===molecule.atoms.length
      && molecule.atoms.every(atom=>(atom.element??"C")==="C")
      && molecule.bonds.length===size-1
      && (activeAnalysis.doubleBondLocants.length || activeAnalysis.tripleBondLocants.length)){
      const root=language==="en"?englishIupacRoot(alkaneRoots[size]):alkaneRoots[size];
      if(root) parentStep.nameExplanation=language==="en"
        ? `The parent chain contains ${size} carbons and contributes the root ${root}-.`
        : `La cadena principal contiene ${size} carbonos y aporta la raíz ${root}-.`;
      const numbering=localSteps.find(step=>step.semanticRole==="numbering");
      const locants=[...activeAnalysis.doubleBondLocants,...activeAnalysis.tripleBondLocants].sort((a,b)=>a-b).join(", ");
      if(numbering && locants) numbering.nameExplanation=language==="en"
        ? `Both directions give the same multiple-bond locants: ${locants}.`
        : `Ambos sentidos dan los mismos localizadores de enlaces múltiples: ${locants}.`;
    }
    if (parentStep && size >= 2 && size === molecule.atoms.length && activeAnalysis.family === "acyclic"
      && !principal && !activeAnalysis.substituents.length
      && molecule.atoms.every(atom => (atom.element ?? "C") === "C")
      && molecule.bonds.length === size - 1 && molecule.bonds.every(bond => (bond[2] ?? 1) === 1)) {
      const root = language === "en" ? englishIupacRoot(alkaneRoots[size]) : alkaneRoots[size];
      if (root) parentStep.nameExplanation = language === "en"
        ? `The chain has ${size} carbons, giving ${root}-. All its bonds are single, so it ends in -ane.`
        : `La cadena tiene ${size} carbonos y aporta ${root}-. Sus enlaces son simples, por lo que termina en -ano.`;
    }
  }
  if(!fullPriorityReasoning&&!structuralPriorityReasoning){
    if (!reasoningUnsupported) {
      const numberedAtoms = !externalNameIsPrimary && !sourceNameOverrideRequiresExternal
        && (activeChemicalName === effectiveLocalName || verifiedUnlocantedAlkene)
        ? activeAnalysis.numberedAtoms : undefined;
      const parentUnsaturation = numberedAtoms && verifiedUnlocantedAlkene
        ? deriveUnsaturationNameContributions(activeAnalysis, activeChemicalName, language) : undefined;
      const substituentAttachments=!externalNameIsPrimary&&!sourceNameOverrideRequiresExternal
        ?verifiedLinearAttachmentScopes(molecule,activeAnalysis,activeChemicalName,language,structuralProfile):[];
      addDoubleBondEvidence({steps:localSteps,graph:molecule,language,profile:structuralProfile,source:"local",
        numberedAtoms,activeName:activeChemicalName,parentUnsaturation,substituentAttachments});
      addTetrahedralStereoEvidence({steps:localSteps,graph:molecule,language,profile:structuralProfile,source:"local",
        numberedAtoms,substituentAttachments,
        preserveExplanation:localizedReasoningSteps.some(step=>step.nameRole==="stereo" && Boolean(step.stereoDescriptors?.length))});
    }
    const source=localizedReasoningSteps.find(step=>step.nameRole==="substituent");
    const target=localSteps.find(step=>step.number===source?.number);
    const multiplicity=target?applyLocalDerivedMultiplicity({derivation:structuralEvidence,graph:molecule,step:target,
      substituents:activeAnalysis.substituents,numberedAtoms:activeAnalysis.numberedAtoms,language,profile:structuralProfile}):[];
    const order=localSteps.find(step=>step.alphabeticalOrder);
    if(order?.alphabeticalOrder && structuralProfile==="blue-book-2013"){
      const peers=localCitationPeers(order.alphabeticalOrder.groups,molecule,activeAnalysis.numberedAtoms,activeAnalysis.substituents);
      applyCitationOrder(order,peers,{graph:molecule,name:activeChemicalName,scope:"parent",anchors:activeAnalysis.mainChain,
        profile:structuralProfile,multiplicity},language,localSteps);
    }
  }
  const localRole = localInitialDecision?.kind === "functional-priority" ? "function" : localInitialDecision?.family === "local-alkoxy-prefix" ? "prefix-function" : "parent";
  if (localInitialDecision) {
    const index=localRole==="prefix-function"?-1:localizedReasoningSteps.findIndex(step=>step.nameRole===localRole);
    const original=index>=0 ? localSteps[index] : undefined;
    const number=original?.number ?? "00";
    const title=original?.title ?? (localRole==="prefix-function" ? (language==="en"?"Function expressed as a prefix":"Función expresada como prefijo")
      :localRole==="function" ? (language==="en"?"Principal functional group":"Grupo funcional principal")
      : (language==="en"?"Parent structure":"Estructura principal"));
    const [rendered]=renderPedagogicalDecisionPlan([localInitialDecision],[{id:"initial.local",decisionIds:[localInitialDecision.id],componentIds:[],
      title:{en:title,es:title}}],language);
    if (rendered) {
      const target=original?.target;
      const step:PriorityReasoningStep={...original,number,title,explanation:original?.explanation ?? rendered.explanation,
        advancedExplanation:initialDecisionRationale(localInitialDecision,language,original?.advancedExplanation),
        source:"local",componentIds:original?.componentIds ?? [],fragmentTargets:original?.fragmentTargets ?? {},
        decisionIds:[...original?.decisionIds ?? [],...rendered.decisionIds],
        target:target ?? {stepNumber:number,atomIds:localInitialDecision.atomIds,
          bondIds:localInitialDecision.bondIds,locants:[]}};
      if(index>=0)localSteps.splice(index,1);
      localSteps.unshift(step);
    }
  }
  if(!fullPriorityReasoning&&!structuralPriorityReasoning&&activeNomenclatureConvention==="current"
    &&!reasoningUnsupported){
    integrateLocalCoverage(localSteps,molecule,activeAnalysis.mainChain,activeAnalysis.numberedAtoms,displayedIupacName,language,
      {reconciled:activeChemicalName!==effectiveLocalName});
  }
  const adaptedReasoning = fullPriorityReasoning ?? structuralPriorityReasoning;
  const baseReasoningSteps: PriorityReasoningStep[] = adaptedReasoning
    ? adaptedReasoning.steps.map(step => ({ ...step, fragmentTargets: { ...step.fragmentTargets },
      decisionIds: step.decisionIds && [...step.decisionIds] }))
    : localSteps;
  const reconciledParent=validatedDerivation?.components.find(component=>component.id==="parent");
  if(fullPriorityReasoning&&reconciledParent&&activeNomenclatureConvention==="current"){
    integrateLocalCoverage(baseReasoningSteps,molecule,reconciledParent.atomIds,
      new Map(reconciledParent.numbering.flatMap(([id,n])=>typeof n==="number"?[[id,n] as const]:[])),
      displayedIupacName,language,{reconciled:true});
  }
  if(structuralPriorityReasoning&&activeNomenclatureConvention==="current") {
    for(const step of baseReasoningSteps) {
      if(step.componentKind!=="ester"&&step.componentKind!=="carboxylicAcid")continue;
      const region=structuralEvidence.components.filter(component=>step.componentIds.includes(component.id)
        &&component.kind===step.componentKind).flatMap(component=>component.atomIds);
      if(region.length) integrateLocalCoverage([step],molecule,region,new Map(),displayedIupacName,language,{reconciled:true});
    }
  }
  const parentComparison = parentSelectionPedagogy({evidence:structuralParentSelection, molecule,
    parentAtomIds:activeAnalysis.mainChain, profile:structuralProfile});
  const fullParent = validatedDerivation?.components.find(component => component.id === "parent");
  const compatibleFullParent = !fullPriorityReasoning || Boolean(fullParent && fullParent.atomIds.length === activeAnalysis.mainChain.length
    && fullParent.atomIds.every(id => activeAnalysis.mainChain.includes(id)));
  const localParentNumber = localizedReasoningSteps.find(step => step.nameRole === "parent")?.number;
  const displayedReasoningSteps = baseReasoningSteps.map(step => {
    const isParent = fullPriorityReasoning
      ? step.semanticRole === "parent" || (!step.semanticRole && step.componentIds.includes("parent"))
      : step.number === localParentNumber;
    if (!isParent || !compatibleFullParent || !parentComparison) return step;
    const decision = parentComparison.decision;
    const alternatives = meaningfulParentAlternatives(parentComparison,molecule);
    const selectedIds = new Set(decision.atomIds);
    const hasCarbonBranch = decision.rule === "P-44.3.2" && molecule.bonds.some(([a,b]) => {
      const outside = selectedIds.has(a) && !selectedIds.has(b) ? b : selectedIds.has(b) && !selectedIds.has(a) ? a : undefined;
      return outside !== undefined && (molecule.atoms.find(atom => atom.id === outside)?.element ?? "C") === "C";
    });
    if (!alternatives.length && !hasCarbonBranch) return {...step,parentComparison};
    const detail = decision.why?.[language];
    const alreadyExplained = decision.rule === "P-44.3.2"
      ? /más larga|longest|mayor longitud/i.test(step.explanation)
      : /(?:más|mayor|most|more|greater).{0,45}(?:hidrox|grupos|hydrox|groups)/i.test(step.explanation)
        || /(?:cadena|chain)/i.test(step.explanation) && /(?:anillo|ring)/i.test(step.explanation)
          && /(?:grupo|group|hidrox|hydrox)/i.test(step.explanation) && /\d/.test(step.explanation);
    return {...step, parentComparison, decisionIds:[...step.decisionIds ?? [], decision.id],
      explanation:alreadyExplained ? step.explanation : [step.explanation,decision.explanation[language]].filter(Boolean).join(" "),
      advancedExplanation:[step.advancedExplanation, `IUPAC ${decision.rule}. ${detail ?? ""}`.trim()].filter(Boolean).join(" ")};
  });
  if (!structuralPriorityReasoning && activeNomenclatureConvention === "current") {
    const principalGroups=activeAnalysis.functionalGroups.filter(group=>group.kind===activeAnalysis.primaryFunctionalGroup);
    const principalPositions=principalGroups.flatMap(group=>{
      const atom=group.carbonIds.find(id=>activeAnalysis.mainChain.includes(id) && activeAnalysis.numberedAtoms.has(id));
      const position=atom===undefined?undefined:activeAnalysis.numberedAtoms.get(atom);
      return atom===undefined || position===undefined ? [] : [[atom,position] as const];
    });
    const positions=[...new Map(principalPositions.map(([atom,position])=>[atom,[atom,position] as const])).values()]
      .sort((a,b)=>a[1]-b[1]);
    const fullParent=validatedDerivation?.components.find(component=>component.id==="parent");
    const mapped=principalPositions.length===principalGroups.length && positions.every(([atom,position])=>
      !fullPriorityReasoning || fullParent?.numbering.some(([id,n])=>id===atom&&n===position));
    const step=displayedReasoningSteps.find(item=>item.semanticRole==="numbering");
    const existingParts=step?.fragments?[step.fragments,...step.fragments.additionalFragments??[]]:[];
    const hasScopedHierarchy=existingParts.some(part=>part.controlPresentation?.level==="primary");
    const singleCarboxyl=positions.length===1 && positions[0][1]===1
      && (activeAnalysis.primaryFunctionalGroup==="ester" || activeAnalysis.primaryFunctionalGroup==="carboxylicAcid");
    if(mapped && (positions.length>1 || singleCarboxyl) && step && (!fullPriorityReasoning || !hasScopedHierarchy)) {
      const locants=positions.map(([,position])=>`C${position}`).join(", ");
      const label=language==="en"?`Principal-function locants · ${locants}`:`Localizadores de la función principal · ${locants}`;
      const target:ReasoningVisualTarget={stepNumber:step.number,atomIds:positions.map(([atom])=>atom),bondIds:[],locants:positions};
      const fragment:ReasoningNameFragment={text:label,label,kind:"numbering",semanticId:"numbering:decision:principal-function",explicitTarget:target};
      const id=reasoningFragmentId(step.number,fragment);
      if(!step.fragmentTargets[id]) {
        step.fragmentTargets={...step.fragmentTargets,[id]:{...target,fragmentId:id}};
        const existing=step.fragments?[step.fragments,...step.fragments.additionalFragments??[]].filter(item=>
          item.kind!=="numbering"||item.semanticId||item.explicitTarget||item.atomIds?.length
          ||!/^\d+(?:,\d+)*$/.test(item.text)||item.text.split(",").every(value=>positions.some(([,position])=>Number(value)===position))):[];
        const [primary,...additionalFragments]=[...existing,fragment];
        step.fragments={...primary,additionalFragments};
      }
    }
  }
  if (!structuralPriorityReasoning) {
    const source = localizedReasoningSteps.find(step => step.nameRole === "numbering"
      && (step.numberingCriterionComparisons?.length || step.numberingComparison));
    const fullParent=validatedDerivation?.components.find(component=>component.id==="parent");
    const localNumberingMap=activeAnalysis.mainChain.flatMap(id=>{const n=activeAnalysis.numberedAtoms.get(id);return n===undefined?[]:[[id,n] as const]});
    const fullMapMatches=!fullPriorityReasoning||Boolean(fullParent&&fullParent.numbering.length===localNumberingMap.length
      &&fullParent.numbering.every(([id,n])=>localNumberingMap.some(([localId,localLocant])=>id===localId&&String(n)===String(localLocant))));
    const step = fullPriorityReasoning&&fullMapMatches
      ? displayedReasoningSteps.find(item => item.semanticRole==="numbering" && item.componentIds.includes(fullParent!.id)
        && item.target?.atomIds.some(id=>fullParent!.atomIds.includes(id)))
      : !fullPriorityReasoning ? displayedReasoningSteps.find(item => item.number === source?.number) : undefined;
    if (source && step) {
      const comparisons=source.numberingCriterionComparisons?.length ? source.numberingCriterionComparisons
        : source.numberingComparison ? [{criterion:source.numberingComparison.criterion,
          selectedLocants:source.numberingComparison.selectedLocants,alternativeLocants:source.numberingComparison.reverseLocants,
          comparison:source.numberingComparison.comparison}] : [];
      const numberingMap=activeAnalysis.mainChain.flatMap(id=>{const n=activeAnalysis.numberedAtoms.get(id);return n===undefined?[]:[[id,n] as const]});
      const evaluatedNumberingDecisions:{decision:PedagogicalDecision;alternativeLocants:readonly number[]}[]=[];
      for(const comparison of comparisons){
        const locantAtoms=comparison.selectedLocants.flatMap(locant=>{
          const atom=numberingMap.find(([,n])=>n===locant);return atom?[[atom[0],locant] as const]:[];
        });
        const locantBonds=comparison.criterion!=="multiple-bonds"?undefined:comparison.selectedLocants.flatMap(locant=>{
          const first=numberingMap.find(([,n])=>n===locant)?.[0],second=numberingMap.find(([,n])=>n===locant+1)?.[0];
          if(first===undefined||second===undefined)return [];
          const bond=molecule.bonds.find(([a,b,order])=>(a===first&&b===second||a===second&&b===first)&&(order??1)>1);
          return bond?[[first,second,locant] as const]:[];
        });
        const decision=numberingDecision({graph:molecule,profile:structuralProfile,evidence:{scope:"parent",
          criterion:comparison.criterion,selectedLocants:comparison.selectedLocants,alternativeLocants:comparison.alternativeLocants,
          comparison:comparison.comparison,locantAtoms,locantBonds,attachmentBonds:comparison.attachmentBonds,
          citedPrefix:"citedPrefix" in comparison?comparison.citedPrefix:undefined,
          scopeAtomIds:activeAnalysis.mainChain,numberingMap}});
        if (!decision) continue;
        evaluatedNumberingDecisions.push({decision,alternativeLocants:comparison.alternativeLocants});
        const target:ReasoningVisualTarget={stepNumber:step.number,atomIds:decision.atomIds,bondIds:decision.bondIds,
          locants:numberingMap.filter(([id,n])=>decision.atomIds.includes(id)&&decision.locants.includes(n))};
        const decisiveLocants=decision.result==="criterion-decisive"
          && (comparison.criterion==="principal-function" || comparison.criterion==="multiple-bonds");
        if (decisiveLocants) {
          const principal=comparison.criterion==="principal-function";
          const positions=decision.locants.map(n=>`C${n}`).join(", ");
          const label=language==="en" ? `${principal?"Principal-function locants":"Multiple-bond locants"} · ${positions}`
            : `${principal?"Localizadores de la función principal":"Localizadores de los enlaces múltiples"} · ${positions}`;
          const fragment:ReasoningNameFragment={text:label,label,kind:"numbering",
            semanticId:`numbering:decision:${comparison.criterion}`,explicitTarget:target};
          const fragmentId=reasoningFragmentId(step.number,fragment);
          step.fragmentTargets={...step.fragmentTargets,[fragmentId]:{...target,fragmentId}};
          // Preserve independent, mapped locants. Omit only generic written
          // numbers that do not refer to this decisive feature.
          const existing = step.fragments
            ? [step.fragments, ...step.fragments.additionalFragments ?? []].filter(item =>
                item.kind !== "numbering" || item.semanticId || item.explicitTarget || item.atomIds?.length
                || !/^\d+(?:,\d+)*$/.test(item.text)
                || item.text.split(",").every(value => decision.locants.includes(Number(value))))
            : [];
          const [primary, ...additionalFragments] = [...existing, fragment];
          step.fragments = { ...primary!, additionalFragments };
          if (!fullPriorityReasoning || !step.target) step.target=target;
        } else if (!step.target) step.target=target;
        (step.decisionIds??=[]).push(decision.id);
        if(decision.result!=="criterion-tie")break;
      }
      const evaluated=evaluatedNumberingDecisions.map(item=>item.decision);
      step.numberingComparisonComplete=comparisons.length>0 && evaluatedNumberingDecisions.length===comparisons.length;
      const stereo=source.tetrahedralNumberingDecision ?? source.geometricNumberingDecision;
      if(stereo && structuralProfile==="blue-book-2013" && !evaluated.some(item=>item.result==="criterion-decisive")){
        evaluated.push(stereo);
        (step.decisionIds??=[]).push(stereo.id);
        if(!step.explanation.includes(stereo.explanation[language]))step.explanation+=` ${stereo.explanation[language]}`;
      }
      if(evaluated.length){
        const summary=source.orientationTie || stereo ? "" : numberingDecisionSummary(evaluatedNumberingDecisions,language,step.explanation);
        if(summary&&!step.explanation.includes(summary))step.explanation=[step.explanation,summary].filter(Boolean).join(" ");
        step.numberingDecisions=[...step.numberingDecisions??[],...evaluated];
        step.advancedExplanation=numberingDecisionRationale(step.advancedExplanation,evaluated,language);
      }
    }
  }
  // FULL navigation must use the very same verified, possibly renumbered
  // stages displayed below. Only literal spans of the active name qualify.
  const verifiedNameFragments:Record<string,ReasoningNameFragment> = {};
  if(fullPriorityReasoning) for(const step of displayedReasoningSteps) {
    const literals=step.fragments ? [step.fragments,...step.fragments.additionalFragments??[]]
      .filter(fragment=>!fragment.structuralReference) : [];
    if(literals.length) verifiedNameFragments[step.number]={...literals[0],additionalFragments:literals.slice(1)};
  }
  // Written locants can also refer to secondary structural numbering controls.
  // Bind them only when the reconciled component, parent map and exact active
  // name interval independently agree on the same atom and position.
  if(fullPriorityReasoning && validatedDerivation && displayedIupacName===validatedDerivation.name) {
    const parent=validatedDerivation.components.find(component=>component.id==="parent");
    const step=displayedReasoningSteps.find(item=>item.semanticRole==="numbering"&&item.componentIds.includes("parent"));
    const parts=step?.fragments?[step.fragments,...step.fragments.additionalFragments??[]]:[];
    if(parent&&step) for(const component of validatedDerivation.components) {
      const prefix=/^(\d+(?:,\d+)*)-/.exec(component.text);
      if(!prefix || displayedIupacName.slice(component.start,component.start+component.text.length)!==component.text)continue;
      let offset=0;
      for(const token of prefix[1].split(",")) {
        const position=Number(token), sites=component.numbering.filter(([id,n])=>n===position
          && parent.numbering.some(([parentId,parentPosition])=>parentId===id&&parentPosition===position));
        if(sites.length===1) {
          const id=sites[0][0], part=parts.find(item=>item.semanticId===`locant:${parent.id}:${id}:${position}`);
          if(part && step.fragmentTargets[reasoningFragmentId(step.number,part)]) {
            const written={...part,text:token,start:component.start+offset,structuralReference:undefined,additionalFragments:undefined};
            const previous=verifiedNameFragments[step.number];
            if(previous)(previous.additionalFragments??=[]).push(written);else verifiedNameFragments[step.number]=written;
          }
        }
        offset+=token.length+1;
      }
    }
  }
  // Internal alkanyl locants have their own graph-backed scope. Bind only
  // decisions that survived the coverage audit in the active spelling.
  if(fullPriorityReasoning && validatedDerivation) {
    const active=displayedIupacName===validatedDerivation.name ? validatedDerivation
      : reconcileSystematicName(molecule,displayedIupacName);
    if(active) for(const component of active.components) {
      for(const written of component.scopedWrittenLocants??[]) {
        if(!/^[a-z]+an-\d+-(?:yl|il)$/.test(component.text)
          || !verifiedScopedAlkanylLocant(molecule,component,written,displayedIupacName))continue;
        const index=(component.writtenLocants?.length??0)+(component.scopedWrittenLocants??[]).indexOf(written);
        const id="numbering.written:"+component.id+".written."+index;
        if(!fullPriorityReasoning.coverageDecisions?.some(d=>d.id===id && d.verification==="verified"))continue;
        const owner=displayedReasoningSteps.find(step=>step.decisionIds?.includes(id));
        if(!owner)continue;
        const fragment:ReasoningNameFragment={text:displayedIupacName.slice(written.start,written.end),
          start:written.start,kind:"numbering",label:"C"+written.locant,
          semanticId:"scoped-locant:"+component.id+":"+written.locant,atomIds:[written.atomId],bondIds:[]};
        const prior=verifiedNameFragments[owner.number];
        if(prior)(prior.additionalFragments??=[]).push(fragment);else verifiedNameFragments[owner.number]=fragment;
      }
    }
  }
  if(fullPriorityReasoning) for(const fragment of inventoryNameFragments){
    const owners=displayedReasoningSteps.filter(step=>step.componentIds.includes(fragment.semanticId!));
    const preferred=owners.filter(step=>fragment.kind==="parent" ? step.semanticRole==="parent"
      :fragment.kind==="function" ? step.title===(language==="en"?"Principal functional group":"Grupo funcional principal")
      :step.semanticRole==="substituent-composition");
    const owner=preferred.length===1?preferred[0]:owners.length===1?owners[0]:undefined;
    if(!owner)continue;
    const prior=verifiedNameFragments[owner.number];
    if(prior)(prior.additionalFragments??=[]).push(fragment);else verifiedNameFragments[owner.number]=fragment;
  }
  let sourceNameLinkParts=fullPriorityReasoning
    ? buildReasoningNameLinkParts(displayedIupacName,verifiedNameFragments,displayedReasoningSteps,{prioritizeSpecific:true})
    : structuralPriorityReasoning ? buildReasoningNameLinkParts(displayedIupacName,{},[]) : localReasoningNameLinkParts;
  if(!fullPriorityReasoning && !structuralPriorityReasoning && !reasoningUnsupported
    && !sourceNameLinkParts.some(part=>part.stepNumber)) {
    const ring=heterocycleRing(molecule);
    const named=ring && registeredHeterocycleParentForRing(molecule,ring);
    const step=displayedReasoningSteps.find(item=>item.semanticRole==="parent");
    const targets=displayedReasoningSteps.flatMap(owner=>{
      const fragment=owner.fragments && [owner.fragments,...owner.fragments.additionalFragments??[]]
        .find(part=>part.semanticId==="coverage:ring");
      const target=fragment && owner.fragmentTargets[reasoningFragmentId(owner.number,fragment)];
      return target?[target]:[];
    });
    const ringBonds=ring ? molecule.bonds.filter(([a,b])=>ring.atomIds.includes(a)&&ring.atomIds.includes(b)) : [];
    const complete=(target:ReasoningVisualTarget)=>Boolean(ring && target.atomIds.length===ring.atomIds.length
      && ring.atomIds.every(id=>target.atomIds.includes(id)) && target.bondIds.length===ringBonds.length
      && ringBonds.every(([a,b])=>target.bondIds.some(([x,y])=>a===x&&b===y||a===y&&b===x)));
    const target=targets.find(complete);
    if(ring && named && ring.atomIds.length===molecule.atoms.length && step && target
      && displayedIupacName.toLocaleLowerCase(language)===named.name[language].toLocaleLowerCase(language)) {
      sourceNameLinkParts=[{text:displayedIupacName,stepNumber:step.number,atomIds:target.atomIds,bondIds:target.bondIds}];
    }
  }
  const reasoningPresentation = projectNameConstruction({ steps: displayedReasoningSteps, links: sourceNameLinkParts,
    name: displayedIupacName, graph: molecule, language, decisions: fullPriorityReasoning?.pedagogicalDecisions,
    foldEquivalentNumbering: activeNomenclatureConvention === "current",
    allowEster: activeNomenclatureConvention === "current" && !reasoningUnsupported });
  const reasoningNameLinkParts = reasoningPresentation.links;
  const primaryReasoningSteps = reasoningPresentation.steps.filter(step => step.purpose !== "chemical-evidence");
  const chemicalReasoningSteps = reasoningPresentation.steps.filter(step => step.purpose === "chemical-evidence");
  const orderedReasoningSteps = [...primaryReasoningSteps, ...chemicalReasoningSteps];
  const activeReasoningBondIds = reasoningNameLinkParts
    .find((part) => part.semanticId === selectedUnsaturationSemanticId)?.bondIds ?? [];
  const visibleReasoningNumber = (number: string) => {
    const index = primaryReasoningSteps.findIndex(step => step.number === number);
    return index < 0 ? language === "en" ? "supporting evidence" : "evidencia complementaria" : String(index + 1);
  };
  const reasoningVisualContextKey = `${reasoningReferenceKey}|${JSON.stringify(reasoningPresentation)}`;
  const reasoningInteractionAvailable = reasoningVisualsEnabled
    || Boolean((validatedDerivation || reasoningUnsupported && structuralDerivation.status === "PARTIAL")
      && showIupacName && !practiceOpen && !isolatedBuild);
  const reasoningInteractionEnabled = reasoningHelpVisible && reasoningInteractionAvailable;
  const { target: storedReasoningTarget, activate: activateReasoningVisual, clear: clearReasoningVisual } =
    useReasoningVisualInteraction(reasoningVisualContextKey, molecule, reasoningInteractionAvailable);
  const reasoningVisualTarget = reasoningHelpVisible ? storedReasoningTarget : null;
  const openReasoningHelpFromUserAction = () => {
    const shouldAdvanceTour = !showReasoningHelp && guidedTourState.open && guidedTourState.step === 3;
    setShowReasoningHelp(true);
    setReasoningPeekOpen(false);
    if (shouldAdvanceTour) dispatchGuidedTour({ type: "reasoning-opened" });
  };
  const clearReasoningTimer = (timer: { current: ReturnType<typeof setTimeout> | null }) => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  };
  const navigateToReasoningStep = (stepNumber: string, fromHover: boolean, semanticId?: string) => {
    clearReasoningVisual();
    setSelectedUnsaturationReference(semanticId ? { semanticId, key: reasoningReferenceKey, molecule } : null);
    reasoningPointerNavigated.current = true;
    cancelReasoningHover(reasoningHoverTimer);
    clearReasoningTimer(reasoningScrollTimer);
    clearReasoningTimer(reasoningHighlightTimer);
    clearReasoningTimer(reasoningPeekTimer);
    const wasCollapsed = !reasoningHelpVisible;
    if (fromHover) {
      if (!showReasoningHelp) setReasoningPeekOpen(true);
    } else {
      setReasoningPeekOpen(false);
      setShowReasoningHelp(true);
    }
    setActiveReasoningStep(stepNumber);
    reasoningScrollTimer.current = setTimeout(() => {
      reasoningScrollTimer.current = null;
      for (let element = document.getElementById(`iupac-reasoning-step-${stepNumber}`)?.parentElement;
        element && element.id !== "iupac-reasoning-content"; element = element.parentElement) {
        if (element instanceof HTMLDetailsElement) element.open = true;
      }
      scrollToReasoningStep(stepNumber);
    }, wasCollapsed ? 320 : 0);
    reasoningHighlightTimer.current = setTimeout(() => setActiveReasoningStep(null), 2600);
    if (fromHover && !showReasoningHelp) {
      reasoningPeekTimer.current = setTimeout(() => setReasoningPeekOpen(false), 3600);
    }
  };
  const selectNameContribution = (contribution: typeof reasoningNameLinkParts[number], stepNumber: string, fromHover: boolean) => {
    navigateToReasoningStep(stepNumber, fromHover, contribution.semanticId);
    const step = orderedReasoningSteps.find(item => item.number === stepNumber);
    if (!step) return;
    const fragments = [step.fragments, step.chemicalFragments].flatMap(part => part ? [part, ...part.additionalFragments ?? []] : []);
    const matches = fragments.filter(item => contribution.semanticId
      ? item.semanticId === contribution.semanticId : !item.structuralReference && item.text === contribution.text);
    const id = matches.length === 1 ? reasoningFragmentId(stepNumber, matches[0]) : undefined;
    const target = id ? step.fragmentTargets[id] : undefined;
    const selection = target ?? (contribution.atomIds?.length
      ? { stepNumber, atomIds: contribution.atomIds, bondIds: contribution.bondIds ?? [], locants: [] }
      : step.target);
    if (selection) activateReasoningVisual(selection);
    const controlId = id && (step.controlAliases?.[id] ?? id);
    if (controlId) {
      const container = document.getElementById(`iupac-reasoning-step-${stepNumber}`);
      const control = [...container?.querySelectorAll<HTMLElement>("[data-reasoning-fragment-id]") ?? []]
        .find(node => node.dataset.reasoningFragmentId === controlId);
      if (control?.closest<HTMLDetailsElement>("[data-chemical-justification]")) {
        control.closest<HTMLDetailsElement>("[data-chemical-justification]")!.open = true;
      }
    }
  };
  const activateReasoningCanvasReference = (target: ReasoningVisualTarget) => {
    cancelReasoningHover(reasoningHoverTimer);
    clearReasoningTimer(reasoningScrollTimer);
    clearReasoningTimer(reasoningHighlightTimer);
    setActiveReasoningStep(null);
    setSelectedUnsaturationReference(null);
    activateReasoningVisual(target);
  };
  useEffect(() => {
    return () => {
      for (const timer of [reasoningHoverTimer, reasoningScrollTimer, reasoningHighlightTimer, reasoningPeekTimer]) {
        if (timer.current !== null) clearTimeout(timer.current);
        timer.current = null;
      }
    };
  }, [reasoningVisualContextKey, molecule]);
  const isDarkTheme = themePreference === "dark" || (themePreference === "auto" && automaticDark);
  const historyFamilyLabel = hasHeterocycle
    ? "Heterociclo"
    : analysis.primaryFunctionalLabel
    ?? analysis.functionalGroups[0]?.label
    ?? (analysis.family === "aromatic"
      ? "Aromático"
      : analysis.family === "cycloalkane"
        ? "Cíclico"
        : analysis.family === "polycyclic"
          ? "Policíclico"
          : "Hidrocarburo");
  const fusedPrincipalGroup=validatedDerivation&&["fused-naphthalene","fused-tricyclic-arene"].includes(validatedDerivation.evidence?.construction??"")
    && Object.hasOwn(functionalGroupLabels,validatedDerivation.principalGroup)
    ? validatedDerivation.principalGroup as FunctionalGroupKind : undefined;
  const principalGroupLabel = principalGroupAnalysisLabel(molecule, analysis, fusedPrincipalGroup);
  const localizedHistoryFamilyLabel = t(historyFamilyLabel);
  const filteredHistoryEntries = useMemo(() => {
    const query = historyQuery.trim().toLocaleLowerCase(language);
    if (!query) return historyEntries;
    return historyEntries.filter((item) => {
      const englishName = translateSpanishIupacToOpsin(item.name);
      const englishFamily = uiText("en", item.family);
      return `${item.name} ${englishName} ${item.formula} ${item.family} ${englishFamily}`
        .toLocaleLowerCase(language)
        .includes(query);
    });
  }, [historyEntries, historyQuery, language]);
  const filteredSavedEntries = useMemo(() => {
    const query = historyQuery.trim().toLocaleLowerCase(language);
    if (!query) return savedEntries;
    return savedEntries.filter((item) => {
      const englishName = translateSpanishIupacToOpsin(item.name);
      const englishFamily = uiText("en", item.family);
      return `${item.name} ${englishName} ${item.formula} ${item.family} ${englishFamily}`
        .toLocaleLowerCase(language)
        .includes(query);
    });
  }, [historyQuery, language, savedEntries]);
  const filteredLibraryEntries = librarySection === "history"
    ? filteredHistoryEntries
    : filteredSavedEntries;

  useEffect(() => {
    if (isolatedBuild || !languageReady) return;
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
    } catch {
      // The selector still works when browser storage is unavailable.
    }
    document.documentElement.lang = language;
    const metadata = pageMetadata(language);
    document.title = metadata.title;
    const description = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (description) description.content = metadata.description;

    const nextPath = languagePath(window.location.pathname, language);
    if (nextPath !== window.location.pathname) {
      window.history.replaceState(window.history.state, "", `${nextPath}${window.location.search}${window.location.hash}`);
    }
  }, [isolatedBuild, language, languageReady]);

  useEffect(() => {
    if (isolatedBuild) return;
    const restorePreference = window.setTimeout(() => {
      try {
        setShowStereochemistry(window.localStorage.getItem(STEREOCHEMISTRY_STORAGE_KEY) === "on");
      } catch {
        // The default remains off when browser storage is unavailable.
      } finally {
        setStereochemistryPreferenceReady(true);
      }
    }, 0);
    return () => window.clearTimeout(restorePreference);
  }, [isolatedBuild]);

  useEffect(() => {
    if (isolatedBuild) return;
    if (!stereochemistryPreferenceReady) return;
    try {
      window.localStorage.setItem(
        STEREOCHEMISTRY_STORAGE_KEY,
        showStereochemistry ? "on" : "off",
      );
    } catch {
      // The control remains usable for the current session without storage.
    }
  }, [isolatedBuild, showStereochemistry, stereochemistryPreferenceReady]);

  useEffect(() => {
    if (isolatedBuild) return;
    const restorePreference = window.setTimeout(() => {
      try {
        const stored = window.localStorage.getItem(NUMBERING_SCALE_STORAGE_KEY);
        setNumberingScale(stored === null
          ? DEFAULT_NUMBERING_SCALE
          : normalizeNumberingScale(stored));
      } catch {
        setNumberingScale(DEFAULT_NUMBERING_SCALE);
      } finally {
        setNumberingScalePreferenceReady(true);
      }
    }, 0);
    return () => window.clearTimeout(restorePreference);
  }, [isolatedBuild]);

  useEffect(() => {
    if (isolatedBuild) return;
    if (!numberingScalePreferenceReady) return;
    try {
      window.localStorage.setItem(NUMBERING_SCALE_STORAGE_KEY, String(numberingScale));
    } catch {
      // The current session still keeps the chosen scale when storage is unavailable.
    }
  }, [isolatedBuild, numberingScale, numberingScalePreferenceReady]);

  useEffect(() => {
    if (isolatedBuild) return;
    const restorePreference = window.setTimeout(() => {
      try {
        const stored = window.localStorage.getItem(FUNCTIONAL_GROUP_SCALE_STORAGE_KEY);
        setFunctionalGroupScale(stored === null
          ? DEFAULT_FUNCTIONAL_GROUP_SCALE
          : normalizeFunctionalGroupScale(stored));
      } catch {
        setFunctionalGroupScale(DEFAULT_FUNCTIONAL_GROUP_SCALE);
      } finally {
        setFunctionalGroupScalePreferenceReady(true);
      }
    }, 0);
    return () => window.clearTimeout(restorePreference);
  }, [isolatedBuild]);

  useEffect(() => {
    if (isolatedBuild) return;
    if (!functionalGroupScalePreferenceReady) return;
    try {
      window.localStorage.setItem(FUNCTIONAL_GROUP_SCALE_STORAGE_KEY, String(functionalGroupScale));
    } catch {
      // The current session still keeps the chosen scale when storage is unavailable.
    }
  }, [isolatedBuild, functionalGroupScale, functionalGroupScalePreferenceReady]);

  useEffect(() => {
    if (isolatedBuild) return;
    const restorePreference = window.setTimeout(() => {
      try {
        const stored = window.localStorage.getItem(SEMI_DEVELOPED_LABEL_SCALE_STORAGE_KEY);
        setSemiDevelopedLabelScale(stored === null
          ? DEFAULT_SEMI_DEVELOPED_LABEL_SCALE
          : normalizeSemiDevelopedLabelScale(stored));
      } catch {
        setSemiDevelopedLabelScale(DEFAULT_SEMI_DEVELOPED_LABEL_SCALE);
      } finally {
        setSemiDevelopedLabelScalePreferenceReady(true);
      }
    }, 0);
    return () => window.clearTimeout(restorePreference);
  }, [isolatedBuild]);

  useEffect(() => {
    if (isolatedBuild) return;
    if (!semiDevelopedLabelScalePreferenceReady) return;
    try {
      window.localStorage.setItem(SEMI_DEVELOPED_LABEL_SCALE_STORAGE_KEY, String(semiDevelopedLabelScale));
    } catch {
      // The current session still keeps the chosen scale when storage is unavailable.
    }
  }, [isolatedBuild, semiDevelopedLabelScale, semiDevelopedLabelScalePreferenceReady]);

  useEffect(() => {
    if (isolatedBuild) return;
    const restorePreference = window.setTimeout(() => {
      try {
        const stored = window.localStorage.getItem(TETRAHEDRAL_BADGE_SCALE_STORAGE_KEY);
        setTetrahedralBadgeScale(stored === null
          ? DEFAULT_TETRAHEDRAL_BADGE_SCALE
          : normalizeTetrahedralBadgeScale(stored));
      } catch {
        setTetrahedralBadgeScale(DEFAULT_TETRAHEDRAL_BADGE_SCALE);
      } finally {
        setTetrahedralBadgeScalePreferenceReady(true);
      }
    }, 0);
    return () => window.clearTimeout(restorePreference);
  }, [isolatedBuild]);

  useEffect(() => {
    if (isolatedBuild) return;
    if (!tetrahedralBadgeScalePreferenceReady) return;
    try {
      window.localStorage.setItem(TETRAHEDRAL_BADGE_SCALE_STORAGE_KEY, String(tetrahedralBadgeScale));
    } catch {
      // The current session still keeps the chosen scale when storage is unavailable.
    }
  }, [isolatedBuild, tetrahedralBadgeScale, tetrahedralBadgeScalePreferenceReady]);


  useEffect(() => {
    if (isolatedBuild) return;
    const restorePreference = window.setTimeout(() => {
      try { setSemiDevelopedStereoDisplay(readSemiDevelopedStereoDisplay(window.localStorage)); }
      catch { setSemiDevelopedStereoDisplay(DEFAULT_SEMI_DEVELOPED_STEREO_DISPLAY); }
      finally { setSemiDevelopedStereoPreferenceReady(true); }
    }, 0);
    return () => window.clearTimeout(restorePreference);
  }, [isolatedBuild]);

  useEffect(() => {
    if (isolatedBuild || !semiDevelopedStereoPreferenceReady) return;
    try { writeSemiDevelopedStereoDisplay(semiDevelopedStereoDisplay, window.localStorage); }
    catch { /* Keep the session setting when access to localStorage is blocked. */ }
  }, [isolatedBuild, semiDevelopedStereoDisplay, semiDevelopedStereoPreferenceReady]);

  useEffect(() => {
    let cancelled = false;
    if (isolatedBuild) return;
    const visitorId = getHistoryVisitorId();

    if (usesLocalLibrary()) {
      const data = readLocalLibrary();
      const restoreLocalLibrary = window.setTimeout(() => {
        if (cancelled) return;
        setHistoryIdentity(visitorId);
        setHistoryScope("device");
        setHistoryEntries(data.history);
        setSavedEntries(data.saved);
        if (data.draft?.molecule?.atoms?.length) {
          const restored = cloneMolecule(data.draft.molecule);
          const restoredViewMode = data.draft.viewMode;
          lastPersistedSignature.current = JSON.stringify({
            molecule: restored,
            viewMode: restoredViewMode,
          });
          setSmilesFeedback(null);
          nameConstructionGeneration.current++;
          setNameBuilderBusy(false);
          setMolecule(restored);
          setIsPristineInitialMolecule(false);
          setSourceNameOverride(preservesSourceName(data.draft.name) ? data.draft.name : null);
          setReasoningSourceName(preservesSourceName(data.draft.name) ? data.draft.name : null);
          setSelectedId(restored.atoms[0].id);
          setViewMode(restoredViewMode);
          setNotice(`Continuamos donde quedaste: ${data.draft.name}.`);
        }
        setHistorySyncState("saved");
        setHistoryMessage("Guardado para este navegador");
        setHistoryReady(true);
      }, 0);
      return () => {
        cancelled = true;
        window.clearTimeout(restoreLocalLibrary);
      };
    }

    Promise.all([
      fetch("/api/history", {
        headers: { "x-lab-visitor-id": visitorId },
      }).then(async (response) => {
        const data = await response.json() as {
          scope?: HistoryScope;
          draft?: PersistedHistoryEntry | null;
          history?: PersistedHistoryEntry[];
          error?: string;
        };
        if (!response.ok) throw new Error(data.error || "No se pudo cargar el historial.");
        return data;
      }),
      fetch("/api/saved", {
        headers: { "x-lab-visitor-id": visitorId },
      }).then(async (response) => {
        const data = await response.json() as {
          scope?: HistoryScope;
          saved?: PersistedHistoryEntry[];
          error?: string;
        };
        if (!response.ok) throw new Error(data.error || "No se pudo cargar Guardados.");
        return data;
      }),
    ])
      .then(([data, savedData]) => {
        if (cancelled) return;
        setHistoryIdentity(visitorId);
        setHistoryScope(data.scope ?? savedData.scope ?? "device");
        setHistoryEntries((data.history ?? []).map(decodeHistoryEntry).filter((entry): entry is HistoryEntry => entry !== null));
        setSavedEntries((savedData.saved ?? []).map(decodeHistoryEntry).filter((entry): entry is HistoryEntry => entry !== null));
        if (data.draft?.molecule?.atoms?.length) {
          const restored = cloneMolecule(data.draft.molecule);
          const restoredViewMode = decodeHistoryEntry(data.draft)?.viewMode ?? "semi-developed";
          lastPersistedSignature.current = JSON.stringify({
            molecule: restored,
            viewMode: restoredViewMode,
          });
          setSmilesFeedback(null);
          nameConstructionGeneration.current++;
          setNameBuilderBusy(false);
          setMolecule(restored);
          setIsPristineInitialMolecule(false);
          setSourceNameOverride(preservesSourceName(data.draft.name) ? data.draft.name : null);
          setReasoningSourceName(preservesSourceName(data.draft.name) ? data.draft.name : null);
          setSelectedId(restored.atoms[0].id);
          setViewMode(restoredViewMode);
          setNotice(`Continuamos donde quedaste: ${data.draft.name}.`);
        }
        setHistorySyncState("saved");
        setHistoryMessage(
          data.scope === "account"
            ? "Sincronizado con tu cuenta"
            : "Guardado para este navegador",
        );
        setHistoryReady(true);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setHistoryIdentity(visitorId);
        setHistorySyncState("error");
        setHistoryMessage(error instanceof Error ? error.message : "Historial no disponible.");
        setHistoryReady(true);
      });

    return () => {
      cancelled = true;
    };
  }, [isolatedBuild]);

  useEffect(() => {
    if (isolatedBuild) return;
    const storedTheme = window.localStorage.getItem("hydrocarbon-theme");
    if (storedTheme === "auto" || storedTheme === "light" || storedTheme === "dark") {
      const restoreTheme = window.setTimeout(() => setThemePreference(storedTheme), 0);
      return () => window.clearTimeout(restoreTheme);
    }
  }, [isolatedBuild]);

  useEffect(() => {
    if (isolatedBuild) return;
    const systemPreference = window.matchMedia("(prefers-color-scheme: dark)");
    const updateAutomaticTheme = () => {
      const hour = new Date().getHours();
      setAutomaticDark(systemPreference.matches || hour >= 19 || hour < 7);
    };
    updateAutomaticTheme();
    systemPreference.addEventListener("change", updateAutomaticTheme);
    const clock = window.setInterval(updateAutomaticTheme, 60_000);
    return () => {
      systemPreference.removeEventListener("change", updateAutomaticTheme);
      window.clearInterval(clock);
    };
  }, [isolatedBuild]);

  useEffect(() => {
    if (isolatedBuild) return;
    document.documentElement.dataset.theme = isDarkTheme ? "dark" : "light";
    document.documentElement.style.colorScheme = isDarkTheme ? "dark" : "light";
  }, [isolatedBuild, isDarkTheme]);

  useEffect(() => {
    if (!historyOpen) return;
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const focusFrame = window.requestAnimationFrame(() => historyCloseButtonRef.current?.focus({ preventScroll: true }));
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setHistoryOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      window.cancelAnimationFrame(focusFrame);
      window.removeEventListener("keydown", closeOnEscape);
      window.requestAnimationFrame(() => {
        if (previouslyFocused?.isConnected) previouslyFocused.focus({ preventScroll: true });
      });
    };
  }, [historyOpen]);

  useEffect(() => {
    if (!pngExportOpen) return;
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const focusFrame = window.requestAnimationFrame(() => pngExportCloseButtonRef.current?.focus({ preventScroll: true }));
    return () => {
      window.cancelAnimationFrame(focusFrame);
      window.requestAnimationFrame(() => {
        if (previouslyFocused?.isConnected) previouslyFocused.focus({ preventScroll: true });
      });
    };
  }, [pngExportOpen]);

  useEffect(() => {
    if (!settingsOpen) return undefined;
    const settingsTriggerButton = settingsTriggerButtonRef.current;
    const focusFrame = window.requestAnimationFrame(() => settingsCloseButtonRef.current?.focus({ preventScroll: true }));
    return () => {
      window.cancelAnimationFrame(focusFrame);
      window.requestAnimationFrame(() => settingsTriggerButton?.focus({ preventScroll: true }));
    };
  }, [settingsOpen]);

  useEffect(() => {
    if (isolatedBuild || !historyReady || !historyIdentity || historyClearing) return;
    const signature = JSON.stringify({ molecule, viewMode });
    if (signature === lastPersistedSignature.current) return;

    const timer = window.setTimeout(() => {
      setHistorySyncState("saving");
      setHistoryMessage("Guardando esta estructura…");
      if (usesLocalLibrary()) {
        try {
          const entry = saveLocalHistoryEntry({
            name: canonicalIupacName,
            formula: analysis.formula,
            family: historyFamilyLabel,
            molecule,
            viewMode,
          });
          lastPersistedSignature.current = signature;
          setHistoryEntries((items) => mergeHistoryEntry(items, entry));
          setHistorySyncState("saved");
          setHistoryMessage("Guardado para este navegador");
        } catch {
          setHistorySyncState("error");
          setHistoryMessage("No se pudo guardar en este navegador.");
        }
        return;
      }
      fetch("/api/history", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-lab-visitor-id": historyIdentity,
        },
        body: JSON.stringify({
          name: canonicalIupacName,
          formula: analysis.formula,
          family: historyFamilyLabel,
          molecule,
          viewModeVersion: 2,
          viewMode: encodeViewModeV2(viewMode),
          archive: true,
        }),
      })
        .then(async (response) => {
          const data = await response.json() as {
            scope?: HistoryScope;
            item?: PersistedHistoryEntry | null;
            error?: string;
          };
          if (!response.ok) throw new Error(data.error || "No se pudo guardar.");
          return data;
        })
        .then((data) => {
          lastPersistedSignature.current = signature;
          const item = decodeHistoryEntry(data.item);
          if (item) {
            setHistoryEntries((items) => mergeHistoryEntry(items, item));
          }
          setHistoryScope(data.scope ?? historyScope);
          setHistorySyncState("saved");
          setHistoryMessage(
            (data.scope ?? historyScope) === "account"
              ? "Sincronizado con tu cuenta"
              : "Guardado para este navegador",
          );
        })
        .catch((error: unknown) => {
          setHistorySyncState("error");
          setHistoryMessage(error instanceof Error ? error.message : "No se pudo guardar.");
        });
    }, 1200);

    return () => window.clearTimeout(timer);
  }, [
    isolatedBuild,
    analysis.formula,
    canonicalIupacName,
    historyFamilyLabel,
    historyClearing,
    historyIdentity,
    historyReady,
    historyScope,
    molecule,
    viewMode,
  ]);

  const dismissValenceAlert = () => {
    if (valenceAlertTimer.current !== null) {
      window.clearTimeout(valenceAlertTimer.current);
      valenceAlertTimer.current = null;
    }
    setValenceAlert(null);
  };

  const showValenceError = (message: string, duration = 3600) => {
    playSound("invalid");
    if (valenceAlertTimer.current !== null) {
      window.clearTimeout(valenceAlertTimer.current);
    }
    setValenceAlert(message);
    valenceAlertTimer.current = window.setTimeout(() => {
      setValenceAlert(null);
      valenceAlertTimer.current = null;
    }, duration);
  };

  useEffect(() => () => {
    if (valenceAlertTimer.current !== null) {
      window.clearTimeout(valenceAlertTimer.current);
    }
  }, []);

  const commit = (next: Molecule, message: string, preserveName = false) => {
    // `typeof` keeps the source-extracted interaction harnesses usable while
    // the real application always has the imported sanitizer in scope.
    const sanitizedNext = typeof sanitizeTetrahedralStereochemistry === "function"
      ? sanitizeTetrahedralStereochemistry(next)
      : next;
    const violation = findMoleculeValenceViolation(sanitizedNext);
    if (violation) {
      showValenceError(
        `Acción bloqueada: el ${titleCaseElement(violation.element)} ${violation.atomId} quedaría con ${violation.attempted} enlaces y su máximo es ${violation.limit}.`,
      );
      return false;
    }
    const retainedManualDisplayDirections = retainValidManualDisplayPlacements(
      sanitizedNext.manualDisplayDirections,
      sanitizedNext,
    );
    if (retainedManualDisplayDirections?.length) {
      sanitizedNext.manualDisplayDirections = retainedManualDisplayDirections;
    } else {
      delete sanitizedNext.manualDisplayDirections;
    }
    setPlacementTool(null);
    setUndoStack((items) => [...items, cloneMolecule(molecule)]);
    setUndoPristineStates((items) => [...items, isPristineInitialMolecule]);
    setFuture([]);
    setFuturePristineStates([]);
    setSmilesFeedback(null);
    nameConstructionGeneration.current++;
    setNameBuilderBusy(false);
    setMolecule(sanitizedNext);
    setIsPristineInitialMolecule(false);
    if (!preserveName) {
      setReasoningSourceName(null);
      setSourceNameOverride(null);
    }
    if (viewMode === "condensed" && getCondensedUnavailableReason(sanitizedNext)) {
      setViewMode("semi-developed");
      setNotice(language === "en"
        ? "Condensed view supports acyclic structures only. Switched to Semi-developed."
        : "La vista condensada admite solo estructuras acíclicas. Se cambió a semidesarrollada.");
    } else {
      setNotice(message);
    }
    return true;
  };

  const constructFromName = async (requestedName: string, fromSuggestion = false) => {
    const submittedName = requestedName.trim();
    if (!submittedName) {
      setNameBuilderOpen(true);
      setNameBuilderFeedback({ kind: "error", message: "Escribe un nombre químico para crear la estructura." });
      return;
    }

    // Some legacy or near-correct names are accepted by the external parser.
    // Correct them before parsing so the user can explicitly accept the PIN
    // instead of silently retaining a malformed presentation.
    const localPreflight = buildHydrocarbonFromIupacName(submittedName);
    if (!localPreflight.ok && (localPreflight.inputFamily === "fused-von-baeyer"
      || localPreflight.inputFamily === "fused-naphthalene"
      || localPreflight.inputFamily === "fused-tricyclic-arene"
      || localPreflight.inputFamily === "fused-testosterone-stereo"
      || localPreflight.inputFamily === "fused-progesterone-stereo"
      || localPreflight.inputFamily === "fused-gonane-stereo"
      || localPreflight.inputFamily === "fused-steroid-family"
      || (localPreflight.inputFamily === "alkene-stereo" && !localPreflight.requiresAdvancedConnectivity))) {
      setNameBuilderOpen(true);
      setNameBuilderFeedback({ kind: "error", message: localPreflight.error });
      return;
    }
    const preserveSourceName = preservesSourceName(submittedName);

    let generation = ++nameConstructionGeneration.current;
    setNameBuilderBusy(true);
    setNameBuilderFeedback(null);
    setNameSuggestion(null);
    setNameSuggestionPreview(null);
    setNameSuggestionPreviewLoading(false);

    try {
      let next: Molecule;
      let enabledAliases: string[] = [];
      let normalizedInput = submittedName.toLocaleLowerCase("es").replace(/\s+/g, "");
      let engineLabel = "OPSIN + OpenChemLib";
      let serviceWarning = "";
      let advancedNameResolved = false;
      let resolvedPubChemIdentity: PubChemStructureIdentity | null = null;

      if (localPreflight.ok && (localPreflight.inputFamily === "fused-von-baeyer"
        || localPreflight.inputFamily === "fused-naphthalene"
        || localPreflight.inputFamily === "fused-tricyclic-arene"
        || localPreflight.inputFamily === "fused-testosterone-stereo"
        || localPreflight.inputFamily === "fused-progesterone-stereo"
        || localPreflight.inputFamily === "fused-gonane-stereo"
        || localPreflight.inputFamily === "fused-steroid-family"
        || localPreflight.inputFamily === "alkene-stereo")) {
        next = localPreflight.molecule;
        enabledAliases = localPreflight.enabledAliases;
        normalizedInput = localPreflight.normalizedInput;
        engineLabel = "constructor local de respaldo";
      } else {
        try {
          const data = await resolveNameStructure(submittedName);

          const { moleculeFromSmiles } = await import("./openchemlib-adapter");
          const converted = moleculeFromSmiles(data.smiles);
          if (!converted.ok) throw new Error(converted.error);
          next = converted.molecule;
          advancedNameResolved = true;
          if (data.source === "PubChem") {
            const editorSmiles = moleculeToSmiles(next);
            if (editorSmiles.ok) {
              resolvedPubChemIdentity = {
                ...(data.cid ? { cid: data.cid } : {}),
                ...(data.inchiKey ? { inchiKey: data.inchiKey } : {}),
                ...(data.molecularFormula ? { molecularFormula: data.molecularFormula } : {}),
                ...(data.iupacName ? { iupacName: data.iupacName } : {}),
                smiles: editorSmiles.smiles,
              };
            }
          }
          if (data.source === "integrated-fallback") {
            engineLabel = "OpenChemLib y el respaldo integrado";
          } else if (data.source === "PubChem") {
            engineLabel = "PubChem + OpenChemLib";
          }
          normalizedInput = data.interpretedName ?? submittedName;
          if (data.warnings?.length) {
            serviceWarning = ` ${data.warnings.map((warning) => t(warning)).join(" ")}`;
          }
        } catch (advancedError) {
          const localResult = buildHydrocarbonFromIupacName(submittedName);
          if (!localResult.ok) {
            throw advancedError instanceof Error
              ? advancedError
              : new Error(localResult.error);
          }
          next = localResult.molecule;
          enabledAliases = localResult.enabledAliases;
          normalizedInput = localResult.normalizedInput;
          engineLabel = "constructor local de respaldo";
        }
      }

      const generatedAnalysis = analyzeMolecule(next, enabledAliases);
      const selectedAliasOccurrences = generatedAnalysis.substituents.flatMap((substituent) => {
        const alias = getSubstituentAlias(substituent.name);
        return alias && enabledAliases.includes(alias.systematic)
          ? [getSubstituentAliasSelectionKey(substituent)]
          : [];
      });
      const hasGraphRenderableAlias = generatedAnalysis.substituents.some((substituent) =>
        Boolean(getSubstituentAlias(substituent.name)),
      );
      const preserveTrustedSourceName = (preserveSourceName || localPreflight.inputFamily === "fused-naphthalene"
        || localPreflight.inputFamily === "fused-tricyclic-arene"
        || moleculeContainsHeterocycle(next)
        || advancedNameResolved)
        && externalCandidateNeedsNeutralLocalName(next, generatedAnalysis);
      const preserveGraphSourceName = preserveTrustedSourceName && !hasGraphRenderableAlias
        && localPreflight.inputFamily !== "fused-progesterone-stereo";
      // Keep a PubChem common-name input as the recorded reasoning source,
      // while any preserved graph override must be a systematic name from the
      // verified record rather than the user's common-name spelling.
      const preferredSourceName = localPreflight.inputFamily === "alkene-stereo"
        ? normalizedInput
        : resolvedPubChemIdentity?.iupacName ?? submittedName;
      const resultName = preserveGraphSourceName ? preferredSourceName : generatedAnalysis.name;
      const commonName = generatedAnalysis.commonName
        ? `; también se conoce como ${generatedAnalysis.commonName}`
        : "";

      if (generation !== nameConstructionGeneration.current) return;
      const committed = commit(
        next,
        `Estructura creada desde «${submittedName}». Puedes seguir editándola átomo por átomo.`,
      );
      generation = nameConstructionGeneration.current;
      if (!committed) {
        setNameBuilderOpen(true);
        setNameBuilderFeedback({
          kind: "error",
          message: "La estructura fue interpretada, pero el canvas la bloqueó por una validación de valencia.",
        });
        return;
      }
      if (resolvedPubChemIdentity) setLoadedPubChemIdentity(resolvedPubChemIdentity);
      setReasoningSourceName(submittedName);
      // If OPSIN/OpenChemLib successfully parsed a structure whose nested
      // functional groups exceed the local naming grammar, keep the validated
      // source name rather than replacing it with an incomplete suggestion.
      setSourceNameOverride(preserveGraphSourceName && localPreflight.inputFamily !== "fused-testosterone-stereo"
        ? preferredSourceName : null);
      if (getTetrahedralStereoCenters(next).length || next.bonds.some(bond => bond[3] === true)) {
        setShowStereochemistry(true);
      }
      setSelectedId(next.atoms[0].id);
      setCommonAlkylNameSelections(selectedAliasOccurrences);
      setShowIupacName(true);
      setRingInsertMode("replace");
      setShowAlkylPalette(false);
      setShowRingPalette(false);
      setShowFunctionalPalette(false);
      setIupacInput(submittedName);
      setNameBuilderOpen(false);
      setNameBuilderFeedback({
        kind: "success",
        message: fromSuggestion
          ? `Molécula actualizada: ${resultName}.`
          : `Lista con ${engineLabel}: ${resultName}${commonName}.${serviceWarning} Ya quedó añadida a tu historial automático.`,
      });
    } catch (error) {
      if (generation !== nameConstructionGeneration.current) return;
      setNameBuilderOpen(true);
      // A common-name match is a recovery aid, not a gate: PubChem can
      // validate an exact synonym that the local suggestion table knows
      // about, including aliases outside that table.
      setNameSuggestion(fromSuggestion || localPreflight.ok || shouldTryAdvancedNameParserFirst(submittedName)
        ? null
        : findCommonNameSuggestion(submittedName, language));
      setNameBuilderFeedback({
        kind: "error",
        message: preserveSourceName
          ? COMPLEX_NAME_LIMIT_MESSAGE
          : error instanceof Error
            ? error.message
            : "No pude interpretar ese nombre químico.",
      });
    } finally {
      if (generation === nameConstructionGeneration.current) setNameBuilderBusy(false);
    }
  };

  const constructFromIupacName = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void constructFromName(iupacInput);
  };

  const generateIsomersFromFormula = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    cancelFormulaCandidateSearch();
    formulaInputRef.current = formulaInput;
    const result = generateFormulaIsomers(formulaInput);
    setSelectedFormulaIsomer(null);
    setFormulaCandidateResult(null);
    if (!result.ok) {
      setFormulaResult(null);
      setFormulaFeedback({
        kind: "error",
        message: result.error === "Escribe una fórmula molecular. Ejemplo: C6H12O."
          ? { id: "formula.empty" }
          : { id: "source", source: result.error },
      });
      return;
    }

    setFormulaResult(result);
    if (!result.isomers.length) {
      setFormulaFeedback({
        kind: "info",
        message: { id: "formula.no-catalog" },
      });
      return;
    }

    setFormulaFeedback({
      kind: "success",
      message: {
        id: "formula.isomers",
        formula: result.formula,
        count: result.isomers.length,
        complete: result.complete,
      },
    });
  };

  const searchPubChemFormulaCandidates = async () => {
    const localResult = generateFormulaIsomers(formulaInputRef.current);
    if (!formulaPanelOpenRef.current || !localResult.ok || localResult.isomers.length > 0) return;

    cancelFormulaCandidateSearch();
    const generation = ++formulaSearchGenerationRef.current;
    const controller = new AbortController();
    formulaSearchControllerRef.current = controller;
    formulaSearchFormulaRef.current = localResult.asciiFormula;
    setFormulaCandidateResult(null);
    setFormulaCandidateLoading(true);

    try {
      const result = await formulaCandidateResolverRef.current!.search(localResult.asciiFormula, controller.signal);
      const latestFormula = generateFormulaIsomers(formulaInputRef.current);
      if (generation !== formulaSearchGenerationRef.current
        || !formulaPanelOpenRef.current
        || !latestFormula.ok
        || latestFormula.asciiFormula !== localResult.asciiFormula) return;
      setFormulaCandidateResult(result);
    } catch {
      if (generation !== formulaSearchGenerationRef.current) return;
      setFormulaCandidateResult({
        status: "service-error",
        formula: localResult.asciiFormula,
        receivedRecords: 0,
        acceptedCount: 0,
        rejectedCount: 0,
        candidates: [],
        message: "PubChem could not complete the search.",
      });
    } finally {
      if (generation === formulaSearchGenerationRef.current) {
        formulaSearchControllerRef.current = null;
        formulaSearchFormulaRef.current = null;
        setFormulaCandidateLoading(false);
      }
    }
  };

  const selectPubChemFormulaCandidate = (candidate: FormulaCandidate) => {
    const latestFormula = generateFormulaIsomers(formulaInputRef.current);
    if (!formulaPanelOpenRef.current
      || formulaCandidateResult?.status !== "success"
      || formulaCandidateResult.formula !== candidate.molecularFormula
      || !latestFormula.ok
      || latestFormula.asciiFormula !== candidate.molecularFormula) return;

    const candidateNameUnavailable = externalCandidateNeedsNeutralLocalName(
      candidate.molecule,
      analyzeMolecule(candidate.molecule),
    );
    const committed = commit(
      candidate.molecule,
      candidateNameUnavailable
        ? language === "en"
          ? `PubChem CID ${candidate.cid} structure loaded. Local IUPAC naming is unavailable for this structure.`
          : `Estructura PubChem CID ${candidate.cid} cargada. No hay un nombre IUPAC local disponible para esta estructura.`
        : language === "en"
          ? `PubChem CID ${candidate.cid} loaded. OrgoRush's name is calculated from the structure.`
          : `Estructura PubChem CID ${candidate.cid} cargada. El nombre de OrgoRush se calcula desde la estructura.`,
    );
    if (!committed) {
      setFormulaFeedback({
        kind: "error",
        message: { id: "formula.pubchem-rejected", cid: candidate.cid },
      });
      return;
    }
    setSelectedId(candidate.molecule.atoms[0]?.id ?? null);
    setLoadedPubChemIdentity({
      cid: candidate.cid,
      ...(candidate.inchiKey ? { inchiKey: candidate.inchiKey } : {}),
      ...(candidate.iupacName ? { iupacName: candidate.iupacName } : {}),
      molecularFormula: candidate.molecularFormula,
      smiles: candidate.smiles,
    });
    setSourceNameOverride(null);
    setReasoningSourceName(null);
    setCommonAlkylNameSelections([]);
    setShowIupacName(true);
    setRingInsertMode("replace");
    setFormulaFeedback({
      kind: "success",
      message: {
        id: "formula.pubchem-identity",
        cid: candidate.cid,
        iupacName: candidate.iupacName ?? null,
        formula: candidate.molecularFormula,
        nameUnavailable: candidateNameUnavailable,
      },
    });
  };

  const selectFormulaIsomer = async (isomer: FormulaIsomer) => {
    const selectedName = language === "en" ? isomer.nameEn : isomer.nameEs;
    setFormulaFeedback(null);
    try {
      const { moleculeFromSmiles } = await import("./openchemlib-adapter");
      const converted = moleculeFromSmiles(isomer.smiles);
      if (!converted.ok) throw new Error(converted.error);
      const next = converted.molecule;
      const committed = commit(
        next,
        language === "en"
          ? `Isomer loaded from the molecular formula: ${selectedName}.`
          : `Isómero cargado desde la fórmula molecular: ${selectedName}.`,
      );
      if (!committed) throw new Error("La estructura no superó la validación de valencia del canvas.");

      setSelectedFormulaIsomer(isomer.id);
      setSelectedId(next.atoms[0]?.id ?? null);
      setIupacInput(selectedName);
      // The structure remains the source of truth for both nomenclature modes;
      // the catalog label is only the input that led to it.
      setSourceNameOverride(null);
      setReasoningSourceName(isomer.nameEs);
      setCommonAlkylNameSelections([]);
      setShowIupacName(true);
      setRingInsertMode("replace");
      setShowAlkylPalette(false);
      setShowRingPalette(false);
      setShowFunctionalPalette(false);
      setFormulaFeedback({
        kind: "success",
        message: { id: "formula.isomer-loaded", nameEn: isomer.nameEn, nameEs: isomer.nameEs },
      });
      window.requestAnimationFrame(() => {
        window.document.querySelector<HTMLElement>(".molecule-stage")?.scrollIntoView({
          behavior: "smooth",
          block: "center",
        });
      });
    } catch (error) {
      setFormulaFeedback({
        kind: "error",
        message: { id: "source", source: error instanceof Error ? error.message : "No se pudo dibujar este isómero." },
      });
    }
  };

  const loadNameSuggestionPreview = async () => {
    if (!nameSuggestion || nameSuggestionPreview || nameSuggestionPreviewLoading) return;
    setNameSuggestionPreviewLoading(true);
    try {
      const data = await resolveNameStructure(nameSuggestion.name);
      const { moleculeFromSmiles } = await import("./openchemlib-adapter");
      const converted = moleculeFromSmiles(data.smiles);
      if (converted.ok) setNameSuggestionPreview(converted.molecule);
    } catch {
      // The correction remains usable even when a preview cannot be generated.
    } finally {
      setNameSuggestionPreviewLoading(false);
    }
  };

  const applyNameSuggestion = () => {
    if (!nameSuggestion) return;
    setIupacInput(nameSuggestion.name);
    setNameSuggestion(null);
    setNameSuggestionPreview(null);
    setNameSuggestionPreviewLoading(false);
    void constructFromName(nameSuggestion.name, true);
  };

  const cycleTheme = () => {
    const nextPreference: ThemePreference = themePreference === "auto"
      ? "light"
      : themePreference === "light"
        ? "dark"
        : "auto";
    setThemePreference(nextPreference);
    window.localStorage.setItem("hydrocarbon-theme", nextPreference);
    setNotice(
      nextPreference === "auto"
        ? "Tema automático: sigue el dispositivo y activa la vista oscura entre las 19:00 y las 07:00."
        : `Tema ${nextPreference === "dark" ? "oscuro" : "claro"} fijado manualmente.`,
    );
  };

  const updateNumberingScale = (value: number) => {
    const clamped = Math.min(MAX_NUMBERING_SCALE, Math.max(MIN_NUMBERING_SCALE, value));
    setNumberingScale(normalizeNumberingScale(clamped));
  };

  const updateFunctionalGroupScale = (value: number) => {
    const clamped = Math.min(MAX_FUNCTIONAL_GROUP_SCALE, Math.max(MIN_FUNCTIONAL_GROUP_SCALE, value));
    setFunctionalGroupScale(normalizeFunctionalGroupScale(clamped));
  };

  const updateSemiDevelopedLabelScale = (value: number) => {
    setSemiDevelopedLabelScale(normalizeSemiDevelopedLabelScale(value));
  };

  const updateTetrahedralBadgeScale = (value: number) => {
    const clamped = Math.min(MAX_TETRAHEDRAL_BADGE_SCALE, Math.max(MIN_TETRAHEDRAL_BADGE_SCALE, value));
    setTetrahedralBadgeScale(normalizeTetrahedralBadgeScale(clamped));
  };

  const carbonAdditionRestriction = (): { notice: string } | { violation: ValenceViolation } | null => {
    if (!hasActiveSelection) {
      return { notice: "Selecciona un átomo antes de añadir un carbono." };
    }
    if (!isCarbonAtom(selectedAtom) && newBondOrder !== 1) {
      return { notice: "En esta etapa, los nuevos enlaces desde O o N se añaden como enlaces simples para conservar un grupo funcional reconocido." };
    }
    if (molecule.rings?.length && newBondOrder !== 1) {
      return { notice: "En los ciclos de esta etapa, los sustituyentes se conectan al anillo con enlaces simples." };
    }
    const violation = getAtomValenceViolation(molecule, selectedAtom.id, newBondOrder);
    return violation ? { violation } : null;
  };
  const addCarbon = (dx: number, dy: number) => {
    const restriction = carbonAdditionRestriction();
    if (restriction) {
      if ("violation" in restriction) showValenceError(formatBondValenceError(newBondOrder, restriction.violation));
      else setNotice(restriction.notice);
      return;
    }
    const target = getAutoPlacedCarbonPosition(molecule, selectedAtom.id, { x: dx, y: dy });
    let manualDirection = manualDisplayDirectionFromVector(dx, dy);
    const radial = typeof getRegularRingRadial === "function" ? getRegularRingRadial(molecule, selectedAtom.id) : null;
    const deltaX = target.x - selectedAtom.x, deltaY = target.y - selectedAtom.y;
    const deltaLength = Math.hypot(deltaX, deltaY);
    if (radial && deltaLength > 1e-8 && (deltaX * radial.x + deltaY * radial.y) / deltaLength > 0.999) {
      const horizontal = Math.abs(deltaX) > Math.abs(deltaY);
      manualDirection = manualDisplayDirectionFromVector(horizontal ? Math.sign(deltaX) : 0, horizontal ? 0 : Math.sign(deltaY));
    }
    if (viewMode === "semi-developed" && manualDirection
      && hasManualDisplayDirection(molecule, selectedAtom.id, manualDirection)) {
      setNotice("Ese espacio ya está ocupado. Prueba otra dirección.");
      return;
    }
    const targetX = target.x;
    const targetY = target.y;
    if (molecule.atoms.some((atom) => atom.x === targetX && atom.y === targetY)) {
      setNotice("Ese espacio ya está ocupado. Prueba otra dirección.");
      return;
    }
    const nextId = Math.max(...molecule.atoms.map((atom) => atom.id)) + 1;
    const next: Molecule = {
      ...molecule,
      stableSkeletalOrientation: true,
      atoms: [...molecule.atoms, { id: nextId, x: targetX, y: targetY, element: "C" }],
      bonds: [...molecule.bonds, [selectedAtom.id, nextId, newBondOrder] as Bond],
      ...(viewMode === "semi-developed" && manualDirection
        ? {
            manualDisplayDirections: [
              ...(molecule.manualDisplayDirections ?? []),
              {
                parentAtomId: selectedAtom.id,
                childAtomId: nextId,
                direction: canonicalManualDisplayDirection(manualDirection, molecule.isMirrored),
              },
            ],
          }
        : {}),
    };
    const completesTourAddition = isTourCarbonPair(next, 1)
      && molecule.atoms.length === 1 && isCarbonAtom(molecule.atoms[0]);
    const stereoPreserved = typeof preserveTetrahedralArrangementOnAddition === "function" ? preserveTetrahedralArrangementOnAddition(molecule, next) : next;
    const doubleBondEndpoint = molecule.bonds.some(([a,b,order = 1]) => order === 2 && (a === selectedAtom.id || b === selectedAtom.id));
    const rawAlternatives = doubleBondEndpoint && !molecule.rings?.length
      ? [{x:0,y:-1},{x:0,y:1},{x:-1,y:0},{x:1,y:0}]
        .map((vector) => getAutoPlacedCarbonPosition(molecule,selectedAtom.id,vector)) : [];
    const positioned = typeof preserveDirectionalCarbonAddition === "function" && typeof activeAnalysis !== "undefined"
      ? preserveDirectionalCarbonAddition(molecule, stereoPreserved, activeAnalysis.mainChain, selectedAtom.id, nextId, {x:dx,y:dy},rawAlternatives)
      : typeof preserveIncrementalLayout === "function" && typeof activeAnalysis !== "undefined"
      ? preserveIncrementalLayout(molecule, stereoPreserved, activeAnalysis.mainChain, selectedAtom.id, nextId, {x:dx,y:dy})
      : stereoPreserved;
    if (!positioned) {
      setNotice(language === "en"
        ? "No safe position is available in that direction. Choose another direction."
        : "No hay una posición segura en esa dirección. Elige otra dirección.");
      return;
    }
    const localAdjustment = positioned.incrementalLayout?.adjustments.some((item) => item.relocatedAtomId !== undefined);
    const committed = commit(
      positioned,
      `Carbono añadido al ${elementNames[getElement(selectedAtom)]} con enlace ${getBondOrderLabel(newBondOrder)}. El nombre se recalculó automáticamente.${localAdjustment ? " Se ajustó un átomo terminal en la vista semidesarrollada para evitar una colisión." : ""}`,
    );
    if (!committed) return;
    playSound("atom");
    previousSelectedId.current = selectedAtom.id;
    setSelectedId(nextId);
    if (completesTourAddition) {
      dispatchGuidedTour({ type: "carbon-added" });
    }
  };
  const addCarbonFromArrow = useEffectEvent(addCarbon);
  const carbonAdditionBlocked = carbonAdditionRestriction() !== null;

  const cycleBondOrder = (
    a: number,
    b: number,
    requestedOrder?: BondOrder,
    toggleStereochemistry = false,
  ): boolean => {
    const atomA = getAtom(a, molecule);
    const atomB = getAtom(b, molecule);
    if ((atomA && !isCarbonAtom(atomA)) || (atomB && !isCarbonAtom(atomB))) {
      setNotice("Los enlaces de O, N y halógenos quedan fijados para conservar el grupo funcional. Retira el átomo terminal y elige otro grupo si deseas cambiarlo.");
      return false;
    }
    const containingRings = molecule.rings?.filter((ring) => ringHasBond(ring, a, b)) ?? [];
    const containingRing = containingRings[0];
    const deAromatizesRing = containingRings.some((ring) => ring.kind === "aromatic");
    if (molecule.rings?.length && !containingRing) {
      setNotice(
        "Los enlaces que unen un anillo con un sustituyente u otro anillo se mantienen simples; toca un enlace interno del ciclo para cambiarlo.",
      );
      return false;
    }
    const bondIndex = molecule.bonds.findIndex(
      (bond) => (bond[0] === a && bond[1] === b) || (bond[0] === b && bond[1] === a),
    );
    if (bondIndex < 0) return false;

    const currentOrder = getBondOrder(molecule.bonds[bondIndex]);
    if (toggleStereochemistry && requestedOrder === undefined && currentOrder === 2 && !containingRing) {
      const ezToggleAvailable = isDoubleBondEZToggleAvailable(molecule, a, b);
      if (ezToggleAvailable && !canToggleBondStereochemistry(stereochemistryEnabled, ezToggleAvailable)) {
        setNotice("Activa Estereoquímica para alternar la configuración E/Z de este doble enlace.");
        return false;
      }
      const stereoToggle = toggleDoubleBondGeometry(molecule, a, b);
      if (stereoToggle.ok) {
        const locantIndex = activeAnalysis.mainChain.slice(0, -1).findIndex(
          (atomId, index) => {
            const nextAtomId = activeAnalysis.mainChain[index + 1];
            return (atomId === a && nextAtomId === b) || (atomId === b && nextAtomId === a);
          },
        );
        const descriptor = locantIndex >= 0
          ? `(${locantIndex + 1}${stereoToggle.configuration})`
          : stereoToggle.configuration;
        commit(
          stereoToggle.molecule,
          `Configuración cambiada a ${descriptor}: se rotó un lado del doble enlace y el nombre IUPAC se actualizó automáticamente.`,
        );
        setShowIupacName(true);
        return false;
      }
    }

    const key = bondKey(a, b);
    const nextOrder = requestedOrder
      ?? skippedBondOrder.current.get(key)
      ?? (currentOrder === 3 ? 1 : currentOrder + 1) as BondOrder;
    if (nextOrder === currentOrder) {
      skippedBondOrder.current.delete(key);
      return false;
    }
    const extraValence = nextOrder - currentOrder;
    const violation = extraValence > 0
      ? findBondValenceViolation(molecule, a, b, nextOrder, currentOrder)
      : null;
    if (violation) {
      const followingOrder = findNextValidBondOrder(molecule, a, b, currentOrder, (nextOrder === 3 ? 1 : nextOrder + 1) as BondOrder);
      skippedBondOrder.current.set(key, followingOrder);
      showValenceError(
        nextOrder === 3
          ? language === "en"
            ? "Triple bond not allowed: carbon tetravalence would be exceeded."
            : "Enlace triple no permitido: se excedería la tetravalencia del carbono."
          : formatBondValenceError(nextOrder, violation),
        2800,
      );
      return false;
    }

    skippedBondOrder.current.delete(key);

    const nextBonds = molecule.bonds.map((bond, index) =>
      index === bondIndex ? [bond[0], bond[1], nextOrder] as Bond : [...bond] as Bond,
    );
    return commit(
      {
        ...molecule,
        bonds: nextBonds,
        rings: deAromatizesRing
          ? getRingsAfterBondOrderEdit(molecule, a, b)
          : molecule.rings,
      },
      deAromatizesRing
        ? `Enlace actualizado: ${getBondOrderLabel(currentOrder)} → ${getBondOrderLabel(nextOrder)}. El anillo dejó de marcarse como aromático y se conservaron sus órdenes de enlace explícitos.`
        : `Enlace actualizado: ${getBondOrderLabel(currentOrder)} → ${getBondOrderLabel(nextOrder)}. Fórmula y nombre recalculados.`,
    );
  };
  const changeBondOrderFromInput = (
    a: number,
    b: number,
    requestedOrder?: BondOrder,
    toggleStereochemistry = false,
  ) => {
    const intendedOrder = requestedOrder ?? skippedBondOrder.current.get(bondKey(a, b)) ?? 2;
    const changed = cycleBondOrder(a, b, requestedOrder, toggleStereochemistry);
    if (changed) {
      playSound("modify");
      if (isTourCarbonPair(molecule, 1) && intendedOrder === 2) {
        dispatchGuidedTour({ type: "bond-order-changed" });
      }
    }
    return changed;
  };

  const toggleTetrahedralCenter = (atomId: number) => {
    if (!stereochemistryEnabled) {
      setNotice("Activa Estereoquímica para alternar la configuración R/S de este centro.");
      return;
    }
    const toggled = toggleTetrahedralConfiguration(molecule, atomId);
    if (!toggled.ok) {
      setNotice(toggled.error);
      return;
    }
    const locantIndex = activeAnalysis.mainChain.indexOf(atomId);
    const descriptor = `${locantIndex >= 0 ? locantIndex + 1 : ""}${toggled.configuration}`;
    if (commit(
      toggled.molecule,
      `Configuración cambiada a (${descriptor}); conectividad, fórmula y órdenes de enlace se conservaron.`,
    )) {
      setShowIupacName(true);
    }
  };

  const configureSelectedBondTetrahedralCenter = (
    atomId: number,
    configuration: "R" | "S" | null,
  ) => {
    if (!selectedFusionBond) return;
    const neighborAtomId = selectedFusionBond.a === atomId
      ? selectedFusionBond.b
      : selectedFusionBond.a;
    const result = configuration === null
      ? { ok: true as const, molecule: clearTetrahedralConfiguration(molecule, atomId) }
      : setTetrahedralConfiguration(molecule, atomId, configuration, neighborAtomId);
    if (!result.ok) {
      setNotice(result.error);
      return;
    }
    const action = configuration === null
      ? language === "en" ? "Tetrahedral configuration removed." : "Configuración tetraédrica eliminada."
      : language === "en"
        ? `Tetrahedral configuration assigned as ${configuration}.`
        : `Configuración tetraédrica asignada como ${configuration}.`;
    const committedMolecule = sanitizeTetrahedralStereochemistry(result.molecule);
    if (!commit(committedMolecule, action)) return;
    setFusionSelection({
      molecule: committedMolecule,
      a: selectedFusionBond.a,
      b: selectedFusionBond.b,
    });
    setShowStereochemistry(true);
    setShowIupacName(true);
  };

  const addAlkylGroup = (template: AlkylTemplate, anchorId = selectedId) => {
    const selectedAtom = molecule.atoms.find((atom) => atom.id === anchorId);
    const hasActiveSelection = Boolean(selectedAtom);
    if (!hasActiveSelection || !selectedAtom || !isCarbonAtom(selectedAtom)) {
      setNotice("Selecciona un carbono para añadir un grupo alquilo.");
      return;
    }
    const attachmentViolation = getAtomValenceViolation(molecule, selectedAtom.id, 1);
    if (attachmentViolation) {
      showValenceError(formatBondValenceError(1, attachmentViolation));
      return;
    }

    const placement = placeAttachmentTemplate(
      molecule,
      selectedAtom.id,
      template.atoms.map((atom) => ({ ...atom, element: "C" })),
      template.connections.map(([from, to]) => [from, to, 1]),
      { zigzagLinear: true },
    );

    if (!placement) {
      setNotice("No hay espacio libre para ese grupo. Selecciona otro carbono o retira una ramificación.");
      return;
    }

    const firstId = Math.max(...molecule.atoms.map((atom) => atom.id)) + 1;
    const idMap = placement.map((_, index) => firstId + index);
    const addedAtoms = placement.map((atom, index) => ({ ...atom, id: idMap[index] }));
    const addedBonds = template.connections.map(([from, to]) => [
      from === -1 ? selectedAtom.id : idMap[from],
      idMap[to],
    ] as Bond);
    const next: Molecule = {
      ...molecule,
      atoms: [...molecule.atoms, ...addedAtoms],
      bonds: [...molecule.bonds, ...addedBonds],
    };

    const stereoPreserved = typeof preserveTetrahedralArrangementOnAddition === "function" ? preserveTetrahedralArrangementOnAddition(molecule, next) : next;
    const positioned = typeof preserveIncrementalAttachment === "function" && typeof activeAnalysis !== "undefined"
      ? preserveIncrementalAttachment(molecule, stereoPreserved, activeAnalysis.mainChain) : stereoPreserved;
    if (!positioned) {
      setNotice(language === "en" ? "No safe position is available for this group." : "No hay una posición segura para ese grupo.");
      return;
    }
    if (!commit(positioned, `${template.label} añadido. La cadena principal y el nombre se recalcularon.`)) return;
    playSound("atom");
    setPlacementTool(null);
    previousSelectedId.current = selectedAtom.id;
    setSelectedId(idMap[0]);
  };

  const addFunctionalGroup = (template: FunctionalGroupTemplate, anchorId = selectedId) => {
    const targetAtom = molecule.atoms.find((atom) => atom.id === anchorId);
    if (!targetAtom || !isCarbonAtom(targetAtom)) {
      setNotice("Los grupos funcionales de la biblioteca se incorporan desde un carbono seleccionado.");
      return;
    }

    const carbonNeighbors = atomNeighbors(targetAtom.id, molecule)
      .filter((neighbor) => {
        const atom = getAtom(neighbor.atomId, molecule);
        return atom && isCarbonAtom(atom);
      });
    const heteroNeighbors = atomNeighbors(targetAtom.id, molecule)
      .filter((neighbor) => {
        const atom = getAtom(neighbor.atomId, molecule);
        return atom && !isCarbonAtom(atom);
      });
    const incomingValence = template.bonds
      .filter(([from]) => from === 0)
      .reduce((total, bond) => total + bond[2], 0);

    if (
      template.requirement === "terminal-carbon"
      && (carbonNeighbors.length > 1
        || carbonNeighbors.some((neighbor) => neighbor.order !== 1)
        || heteroNeighbors.length > 0)
    ) {
      setNotice(`${template.label} requiere un carbono terminal: selecciona un CH₃ del extremo de la cadena.`);
      return;
    }
    if (
      template.requirement === "internal-carbon"
      && (carbonNeighbors.length !== 2
        || carbonNeighbors.some((neighbor) => neighbor.order !== 1)
        || heteroNeighbors.length > 0)
    ) {
      setNotice(`${template.label} requiere un carbono interno unido por enlaces simples a otros dos carbonos.`);
      return;
    }
    const functionalGroupViolation = getAtomValenceViolation(
      molecule,
      targetAtom.id,
      incomingValence,
    );
    if (functionalGroupViolation) {
      showValenceError(
        `No se puede añadir ${template.label.toLowerCase()} en el ${titleCaseElement(functionalGroupViolation.element)} ${functionalGroupViolation.atomId}: alcanzaría ${functionalGroupViolation.attempted} enlaces y su máximo es ${functionalGroupViolation.limit}.`,
      );
      return;
    }

    const placement = placeAttachmentTemplate(
      molecule,
      targetAtom.id,
      template.atoms,
      template.bonds.map(([from, to, order]) => [
        from === 0 ? -1 : from - 1,
        to - 1,
        order,
      ]),
    );

    if (!placement) {
      setNotice("No hay espacio libre para dibujar ese grupo. Prueba otro carbono o retira una rama cercana.");
      return;
    }

    const firstId = Math.max(...molecule.atoms.map((atom) => atom.id)) + 1;
    const idMap = placement.map((_, index) => firstId + index);
    const addedAtoms = placement.map((position, index) => ({
      ...position,
      id: idMap[index],
      element: template.atoms[index].element,
      ...(template.atoms[index].charge ? { charge: template.atoms[index].charge } : {}),
    }));
    const addedBonds = template.bonds.map(([from, to, order]) => [
      from === 0 ? targetAtom.id : idMap[from - 1],
      idMap[to - 1],
      order,
    ] as Bond);
    const next: Molecule = {
      ...molecule,
      atoms: [...molecule.atoms, ...addedAtoms],
      bonds: [...molecule.bonds, ...addedBonds],
    };
    const stereoPreserved = typeof preserveTetrahedralArrangementOnAddition === "function" ? preserveTetrahedralArrangementOnAddition(molecule, next) : next;
    const positioned = typeof preserveIncrementalAttachment === "function" && typeof activeAnalysis !== "undefined"
      ? preserveIncrementalAttachment(molecule, stereoPreserved, activeAnalysis.mainChain) : stereoPreserved;
    if (!positioned) {
      setNotice(language === "en" ? "No safe position is available for this group." : "No hay una posición segura para ese grupo.");
      return;
    }
    if (!commit(
      positioned,
      `${template.label} añadido (${template.shortFormula}). Fórmula, grupo principal y nombre recalculados.`,
    )) return;
    playSound("atom");
    setPlacementTool(null);
    previousSelectedId.current = targetAtom.id;
    setSelectedId(idMap[0]);
    setShowFunctionalPalette(false);
  };

  const beginRingDrag = (event: ReactDragEvent<HTMLButtonElement>, template: RingTemplate) => {
    if (template.kind !== "cycloalkane" || (template.size !== 5 && template.size !== 6)) {
      event.preventDefault();
      setNotice("La fusión por arrastre admite ciclos alifáticos de 5 o 6 miembros.");
      return;
    }
    event.dataTransfer.effectAllowed = "copy";
    event.dataTransfer.setData("application/x-hydrocarbon-ring", String(template.size));
    suppressRingPickerClickAfterDrag.current = false;
    setPlacementTool(null);
    setDraggedRingTemplate(template);
    setRingFusionDropTarget(null);
    setNotice("Arrastra el anillo sobre un enlace periférico válido y suéltalo para fusionarlo.");
  };

  const previewDraggedRingOnBond = (
    event: ReactDragEvent<SVGGElement>,
    a: number,
    b: number,
  ) => {
    if (!draggedRingTemplate) return;
    event.preventDefault();
    event.stopPropagation();
    if (ringFusionDropTarget?.a === a && ringFusionDropTarget.b === b) {
      event.dataTransfer.dropEffect = ringFusionDropTarget.error ? "none" : "copy";
      return;
    }

    const size = draggedRingTemplate.size as 5 | 6;
    const error = ringFusionError(molecule, a, b);
    let preview: Molecule | null = null;
    if (!error) {
      try {
        preview = fuseRingOnBond(molecule, a, b, size);
      } catch {
        // ringFusionError and fuseRingOnBond share the same validation. Keep a
        // rejected target if an unexpected geometry guard still declines it.
      }
    }
    const effectiveError = error ?? (preview ? null : "No se pudo previsualizar la fusión en este enlace.");
    event.dataTransfer.dropEffect = effectiveError ? "none" : "copy";
    setRingFusionDropTarget({ a, b, error: effectiveError, preview });
  };

  const fuseDraggedRingOnBond = (template: RingTemplate, a: number, b: number) => {
    if (template.kind !== "cycloalkane" || (template.size !== 5 && template.size !== 6)) {
      setNotice("La fusión por arrastre admite ciclos alifáticos de 5 o 6 miembros.");
      return false;
    }
    const error = ringFusionError(molecule, a, b);
    if (error) {
      setNotice(error);
      return false;
    }
    try {
      const next = fuseRingOnBond(molecule, a, b, template.size);
      const committed = commit(
        next,
        language === "en"
          ? `${template.size}-membered fused ring added.`
          : `Anillo fusionado de ${template.size} miembros añadido.`,
      );
      if (!committed) return false;
      setFusionSelection(null);
      setShowRingPalette(false);
      return true;
    } catch (caught) {
      setNotice(caught instanceof Error ? caught.message : "No se pudo fusionar el anillo.");
      return false;
    }
  };

  const dropDraggedRingOnBond = (event: ReactDragEvent<SVGGElement>, a: number, b: number) => {
    if (!draggedRingTemplate) return;
    event.preventDefault();
    event.stopPropagation();
    suppressBondClickAfterDrop.current = true;
    fuseDraggedRingOnBond(draggedRingTemplate, a, b);
    setDraggedRingTemplate(null);
    setRingFusionDropTarget(null);
    window.setTimeout(() => {
      suppressBondClickAfterDrop.current = false;
    }, 0);
  };

  const endRingDrag = () => {
    setDraggedRingTemplate(null);
    setRingFusionDropTarget(null);
    suppressRingPickerClickAfterDrag.current = true;
    window.setTimeout(() => {
      suppressRingPickerClickAfterDrag.current = false;
    }, 0);
  };

  const fuseSelectedBond = (size: 5 | 6) => {
    if (!selectedFusionBond) return false;
    const validationError = ringFusionError(molecule, selectedFusionBond.a, selectedFusionBond.b);
    if (validationError) {
      setNotice(validationError);
      return false;
    }
    try {
      const next = fuseRingOnBond(molecule, selectedFusionBond.a, selectedFusionBond.b, size);
      const committed = commit(next, language === "en" ? "Fused ring added." : "Anillo fusionado añadido.");
      if (!committed) return false;
      setFusionSelection(null);
      setShowRingPalette(false);
      return true;
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "No se pudo fusionar el anillo.");
      return false;
    }
  };

  const removeSelectedFusedAtom = () => {
    const next = removeFusedRingAtom(molecule, selectedAtom.id);
    if (!next) return false;
    if (commit(next, language === "en" ? "Ring opened; atom removed." : "Anillo abierto; átomo eliminado.")) {
      playSound("remove");
      setSelectedId(next.atoms[0].id);
    }
    return true;
  };

  const removeSelected = () => {
    if (!hasActiveSelection) {
      setNotice("Selecciona un átomo antes de retirarlo.");
      return;
    }
    if (removeSelectedFusedAtom()) return;
    if (ringContainingAtom(molecule, selectedAtom.id)) {
      setNotice("El carbono seleccionado forma parte del anillo y no puede retirarse. Elige un sustituyente terminal.");
      return;
    }
    const degree = (adjacency.get(selectedAtom.id) ?? []).length;
    const carbonCount = molecule.atoms.filter(isCarbonAtom).length;
    if (isCarbonAtom(selectedAtom) && carbonCount === 1) {
      setNotice("La molécula debe conservar al menos un carbono.");
      return;
    }
    if (degree > 1) {
      setNotice("Solo puedes retirar un átomo terminal para no cortar la molécula en dos.");
      return;
    }
    const neighbor = adjacency.get(selectedAtom.id)?.[0];
    const next: Molecule = {
      ...molecule,
      atoms: molecule.atoms.filter((atom) => atom.id !== selectedAtom.id),
      bonds: molecule.bonds.filter(([a, b]) => a !== selectedAtom.id && b !== selectedAtom.id),
    };
    if (!commit(next, `${elementNames[getElement(selectedAtom)]} terminal retirado.`)) return;
    playSound("remove");
    setSelectedId(neighbor ?? next.atoms[0].id);
  };

  const removeSelectedWithKeyboard = () => {
    if (removeSelectedFusedAtom()) return;
    if (ringContainingAtom(molecule, selectedAtom.id)) {
      setNotice("No se puede borrar un vértice de un anillo, porque alteraría su cierre y su aromaticidad.");
      return;
    }
    const neighborIds = adjacency.get(selectedAtom.id) ?? [];
    const carbonCount = molecule.atoms.filter(isCarbonAtom).length;
    if (isCarbonAtom(selectedAtom) && carbonCount === 1) {
      setNotice("La molécula debe conservar al menos un carbono.");
      return;
    }
    if (neighborIds.length > 2) {
      setNotice("No se puede reconectar de forma inequívoca un nodo con tres o más vecinos. Elimina primero una rama terminal.");
      return;
    }

    const remainingAtoms = molecule.atoms.filter((atom) => atom.id !== selectedAtom.id);
    const remainingBonds = molecule.bonds
      .filter(([a, b]) => a !== selectedAtom.id && b !== selectedAtom.id)
      .map((bond) => [...bond] as Bond);
    const next: Molecule = { ...molecule, atoms: remainingAtoms, bonds: remainingBonds };

    if (neighborIds.length === 2) {
      const [a, b] = neighborIds;
      const alreadyConnected = remainingBonds.some(
        (bond) => (bond[0] === a && bond[1] === b) || (bond[0] === b && bond[1] === a),
      );
      if (!alreadyConnected) {
        const violation = findBondValenceViolation(next, a, b, 1, 0);
        if (violation) {
          showValenceError(formatBondValenceError(1, violation));
          return;
        }
        next.bonds = [...remainingBonds, [a, b, 1]];
      }
    }

    const committed = commit(
      next,
      neighborIds.length === 2
        ? `Nodo ${selectedAtom.id} eliminado; sus dos vecinos se reconectaron mediante un enlace simple.`
        : `Nodo ${selectedAtom.id} eliminado.`,
    );
    if (!committed) return;
    playSound("remove");
    previousSelectedId.current = null;
    setSelectedId(neighborIds[0] ?? remainingAtoms[0].id);
  };

  const undo = () => {
    setPlacementTool(null);
    const previous = undoStack.at(-1);
    if (!previous) return;
    setFuture((items) => [cloneMolecule(molecule), ...items]);
    setFuturePristineStates((items) => [isPristineInitialMolecule, ...items]);
    setUndoStack((items) => items.slice(0, -1));
    setUndoPristineStates((items) => items.slice(0, -1));
    setSmilesFeedback(null);
    nameConstructionGeneration.current++;
    setNameBuilderBusy(false);
    setMolecule(cloneMolecule(previous));
    setIsPristineInitialMolecule(undoPristineStates.at(-1) ?? false);
    setReasoningSourceName(null);
    setSourceNameOverride(null);
    setSelectedId(previous.atoms[0].id);
    setNotice("Último cambio deshecho.");
  };

  const redo = () => {
    setPlacementTool(null);
    const next = future[0];
    if (!next) return;
    setUndoStack((items) => [...items, cloneMolecule(molecule)]);
    setUndoPristineStates((items) => [...items, isPristineInitialMolecule]);
    setFuture((items) => items.slice(1));
    setFuturePristineStates((items) => items.slice(1));
    setSmilesFeedback(null);
    nameConstructionGeneration.current++;
    setNameBuilderBusy(false);
    setMolecule(cloneMolecule(next));
    setIsPristineInitialMolecule(futurePristineStates[0] ?? false);
    setReasoningSourceName(null);
    setSourceNameOverride(null);
    setSelectedId(next.atoms[0].id);
    setNotice("Cambio rehecho.");
  };

  const saveCurrentStructure = async () => {
    if (!historyIdentity) return;
    setSavedBusy(true);
    try {
      if (usesLocalLibrary()) {
        const item = saveLocalSavedEntry({
          name: exportIupacName,
          formula: analysis.formula,
          family: historyFamilyLabel,
          molecule,
          viewMode,
        });
        setSavedEntries((items) => mergeHistoryEntry(items, item, 200));
        setNotice(`${exportIupacName} quedó añadido a Guardados.`);
        setLibrarySection("saved");
        setHistoryOpen(true);
        return;
      }
      const response = await fetch("/api/saved", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-lab-visitor-id": historyIdentity,
        },
        body: JSON.stringify({
          name: exportIupacName,
          formula: analysis.formula,
          family: historyFamilyLabel,
          molecule,
      viewModeVersion: 2,
      viewMode: encodeViewModeV2(viewMode),
        }),
      });
      const data = await response.json() as {
        scope?: HistoryScope;
        item?: PersistedHistoryEntry | null;
        error?: string;
      };
      if (!response.ok) throw new Error(data.error || "No se pudo guardar.");
      const item = decodeHistoryEntry(data.item);
      if (item) {
        setSavedEntries((items) => mergeHistoryEntry(items, item, 200));
      }
      const scope = data.scope ?? historyScope;
      setHistoryScope(scope);
      setNotice(`${exportIupacName} quedó añadido a Guardados.`);
      setLibrarySection("saved");
      setHistoryOpen(true);
    } catch (error) {
      setHistoryTransferNotice({
        kind: "error",
        message: error instanceof Error ? error.message : "No se pudo guardar.",
      });
    } finally {
      setSavedBusy(false);
    }
  };

  const restoreLibraryEntry = (entry: HistoryEntry, source: LibrarySection) => {
    const restored = cloneMolecule(entry.molecule);
    commit(
      restored,
      `Estructura recuperada de ${source === "saved" ? "Guardados" : "tu historial"}: ${entry.name}.`,
    );
    if (preservesSourceName(entry.name)) {
      setSourceNameOverride(entry.name);
      setReasoningSourceName(entry.name);
    }
    setSelectedId(restored.atoms[0].id);
    setViewMode(entry.viewMode);
    setShowAlkylPalette(false);
    setShowRingPalette(false);
    setShowFunctionalPalette(false);
    setHistoryOpen(false);
  };

  const exportHistoryEntry = (entry: HistoryEntry) => {
    const document = createChemistryDocument("structure", [entry], new Date().toISOString());
    downloadChemistryDocument(document, entry.name);
    setHistoryTransferNotice({
      kind: "success",
      message: `${entry.name} se descargó como documento .quimica.`,
    });
  };

  const exportHistoryLibrary = () => {
    if (!historyEntries.length) return;
    const document = createChemistryDocument("library", historyEntries, new Date().toISOString());
    const date = new Date().toISOString().slice(0, 10);
    downloadChemistryDocument(document, `mi-historial-quimico-${date}`);
    setHistoryTransferNotice({
      kind: "success",
      message: `Historial exportado con ${historyEntries.length} estructura${historyEntries.length === 1 ? "" : "s"}.`,
    });
  };

  const exportSavedLibrary = () => {
    if (!savedEntries.length) return;
    const document = createChemistryDocument("library", savedEntries, new Date().toISOString());
    const date = new Date().toISOString().slice(0, 10);
    downloadChemistryDocument(document, `mis-estructuras-guardadas-${date}`);
    setHistoryTransferNotice({
      kind: "success",
      message: `Guardados exportado con ${savedEntries.length} estructura${savedEntries.length === 1 ? "" : "s"}.`,
    });
  };

  const exportCurrentSmiles = async () => {
    setSmilesFeedback(null);
    try {
      const { moleculeToSmiles } = await import("./openchemlib-adapter");
      const result = moleculeToSmiles(molecule);
      if (!result.ok) throw new Error(result.error);
      downloadSmilesFile(result.smiles, exportIupacName);
      setSmilesFeedback({
        kind: "success",
        message: { id: "smiles.exported" },
      });
    } catch (error) {
      setSmilesFeedback({
        kind: "error",
        message: { id: "source", source: error instanceof Error ? error.message : "No fue posible exportar esta estructura como SMILES." },
      });
    }
  };

  const prepareSvgForExport = (
    sourceSvg: SVGSVGElement,
    backgroundMode: PngBackgroundMode,
    colorMode: PngColorMode,
    includeSelection: boolean,
    palette = exportColors,
  ) => {
    const clonedSvg = sourceSvg.cloneNode(true) as SVGSVGElement;
    inlineSvgStyles(sourceSvg, clonedSvg);
    if (!includeSelection) removeSelectionFromSvg(clonedSvg);
    if (backgroundMode === "transparent") {
      clonedSvg.querySelectorAll(".canvas-background-layer").forEach((element) => element.remove());
    }
    if (colorMode === "color") applyExportColorPalette(clonedSvg, palette);
    clonedSvg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    clonedSvg.setAttribute("preserveAspectRatio", "xMidYMid meet");
    return clonedSvg;
  };

  // PNG, SVG and the dialog preview all start from this one fitted SVG and
  // export frame. Browser-measured bounds include every rendered stroke and
  // label, while the pure frame helper owns the viewBox and output ratio.
  const createFittedExportSvg = (
    sourceSvg: SVGSVGElement,
    backgroundMode: PngBackgroundMode,
    colorMode: PngColorMode,
    includeSelection: boolean,
    palette = exportColors,
  ) => {
    const clonedSvg = prepareSvgForExport(
      sourceSvg,
      backgroundMode,
      colorMode,
      includeSelection,
      palette,
    );
    cleanSvgForExport(clonedSvg);
    const fittedBounds = fitViewBoxToContent(clonedSvg, SVG_EXPORT_VIEWBOX_PADDING);
    const baseDimensions = getSvgBaseDimensions(sourceSvg);
    const sourceViewBox = sourceSvg.viewBox.baseVal;
    const bounds = fittedBounds ?? {
      x: sourceViewBox.x,
      y: sourceViewBox.y,
      width: Math.max(1, sourceViewBox.width),
      height: Math.max(1, sourceViewBox.height),
      padding: 0,
    };
    const frame = getMoleculeExportFrame(
      bounds,
      Math.max(baseDimensions.width, baseDimensions.height),
    );
    clonedSvg.setAttribute("viewBox", frame.viewBox);
    if (backgroundMode === "canvas") {
      addSvgCanvasBackground(clonedSvg, resolveCanvasBackgroundColor(sourceSvg));
    }
    return { clonedSvg, frame };
  };

  const exportCanvasAsPNG = () => {
    const sourceSvg = moleculeSvgRef.current;
    if (!sourceSvg) {
      setNotice("No fue posible exportar el canvas como imagen PNG.");
      return;
    }

    try {
      const { clonedSvg, frame } = createFittedExportSvg(
        sourceSvg,
        pngBackgroundMode,
        pngColorMode,
        pngIncludeSelection,
      );
      const width = normalizeExportPixels(Number(pngExportWidth), frame.width * pngExportScale);
      const height = normalizeExportPixels(Number(pngExportHeight), frame.height * pngExportScale);
      clonedSvg.setAttribute("width", String(width));
      clonedSvg.setAttribute("height", String(height));

      const serializedSvg = new XMLSerializer().serializeToString(clonedSvg);
      const svgUrl = URL.createObjectURL(new Blob([serializedSvg], {
        type: "image/svg+xml;charset=utf-8",
      }));
      const image = new Image();

      image.onload = () => {
        URL.revokeObjectURL(svgUrl);
        const canvas = window.document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext("2d");
        if (!context) {
          setNotice("No fue posible exportar el canvas como imagen PNG.");
          return;
        }

        if (pngBackgroundMode === "canvas") {
          context.fillStyle = resolveCanvasBackgroundColor(sourceSvg);
          context.fillRect(0, 0, width, height);
        }
        context.drawImage(image, 0, 0, width, height);
        applyPngColorMode(context, canvas.width, canvas.height, pngColorMode);

        canvas.toBlob((blob) => {
          if (!blob) {
            setNotice("No fue posible exportar el canvas como imagen PNG.");
            return;
          }
          const currentName = molecule.atoms.length ? localizedExportIupacName : "molecula";
          downloadBlobFile(blob, `${safePngFileName(currentName)}.png`);
          setPngExportOpen(false);
          setNotice("La imagen PNG de la molécula se descargó correctamente.");
        }, "image/png");
      };

      image.onerror = () => {
        URL.revokeObjectURL(svgUrl);
        setNotice("No fue posible exportar el canvas como imagen PNG.");
      };
      image.src = svgUrl;
    } catch {
      setNotice("No fue posible exportar el canvas como imagen PNG.");
    }
  };

  const exportCanvasAsSVG = () => {
    const sourceSvg = moleculeSvgRef.current;
    if (!sourceSvg) {
      setNotice("No fue posible exportar el canvas como imagen SVG.");
      return;
    }

    try {
      const { clonedSvg, frame } = createFittedExportSvg(
        sourceSvg,
        pngBackgroundMode,
        pngColorMode,
        pngIncludeSelection,
      );
      clonedSvg.setAttribute("width", String(frame.width));
      clonedSvg.setAttribute("height", String(frame.height));
      applySvgColorMode(clonedSvg, pngColorMode);
      const serializedSvg = new XMLSerializer().serializeToString(clonedSvg);
      const currentName = molecule.atoms.length ? localizedExportIupacName : "molecula";
      downloadBlobFile(
        new Blob([serializedSvg], { type: "image/svg+xml;charset=utf-8" }),
        `${safePngFileName(currentName)}.svg`,
      );
      setPngExportOpen(false);
      setNotice("La imagen SVG de la molécula se descargó correctamente.");
    } catch {
      setNotice("No fue posible exportar el canvas como imagen SVG.");
    }
  };

  const exportCanvasImage = () => {
    if (imageExportFormat === "svg") exportCanvasAsSVG();
    else exportCanvasAsPNG();
  };

  const updatePngPreview = (
    includeSelection = pngIncludeSelection,
    backgroundMode = pngBackgroundMode,
    colorMode = pngColorMode,
    palette = exportColors,
  ) => {
    const sourceSvg = moleculeSvgRef.current;
    if (!sourceSvg) return;
    try {
      const { clonedSvg, frame } = createFittedExportSvg(
        sourceSvg,
        backgroundMode,
        colorMode,
        includeSelection,
        palette,
      );
      if (colorMode !== "color") applySvgColorMode(clonedSvg, colorMode);
      clonedSvg.removeAttribute("width");
      clonedSvg.removeAttribute("height");
      clonedSvg.setAttribute("aria-hidden", "true");
      clonedSvg.setAttribute("focusable", "false");
      setPngPreviewMarkup(clonedSvg.outerHTML);
      setPngExportAspectRatio(frame.bounds.width / frame.bounds.height);
      if (!pngUsingCustomSize) {
        const dimensions = getSvgBaseDimensions(sourceSvg);
        const exportDimensions = getMoleculeExportDimensions(
          frame.bounds,
          Math.max(dimensions.width, dimensions.height) * pngExportScale,
        );
        setPngExportWidth(String(exportDimensions.width));
        setPngExportHeight(String(exportDimensions.height));
      }
    } catch {
      setPngPreviewMarkup("");
    }
  };

  const applyPngResolutionPreset = (scale: PngExportScale) => {
    const sourceSvg = moleculeSvgRef.current;
    if (!sourceSvg) return;
    const dimensions = getSvgBaseDimensions(sourceSvg);
    const { frame } = createFittedExportSvg(
      sourceSvg,
      pngBackgroundMode,
      pngColorMode,
      pngIncludeSelection,
    );
    const exportDimensions = getMoleculeExportDimensions(
      frame.bounds,
      Math.max(dimensions.width, dimensions.height) * scale,
    );
    setPngExportScale(scale);
    setPngUsingCustomSize(false);
    setPngExportAspectRatio(frame.bounds.width / frame.bounds.height);
    setPngExportWidth(String(exportDimensions.width));
    setPngExportHeight(String(exportDimensions.height));
  };

  const updateManualPngDimension = (axis: "width" | "height", value: string) => {
    const numericValue = Number(value);
    setPngUsingCustomSize(true);
    if (axis === "width") {
      setPngExportWidth(value);
      if (pngLockAspectRatio && Number.isFinite(numericValue) && numericValue > 0) {
        setPngExportHeight(String(Math.round(numericValue / pngExportAspectRatio)));
      }
    } else {
      setPngExportHeight(value);
      if (pngLockAspectRatio && Number.isFinite(numericValue) && numericValue > 0) {
        setPngExportWidth(String(Math.round(numericValue * pngExportAspectRatio)));
      }
    }
  };

  const commitManualPngDimension = (axis: "width" | "height") => {
    const sourceSvg = moleculeSvgRef.current;
    const baseDimensions = sourceSvg ? getSvgBaseDimensions(sourceSvg) : { width: 600, height: 400 };
    if (axis === "width") {
      const width = normalizeExportPixels(Number(pngExportWidth), baseDimensions.width * pngExportScale);
      setPngExportWidth(String(width));
      if (pngLockAspectRatio) {
        setPngExportHeight(String(normalizeExportPixels(width / pngExportAspectRatio, baseDimensions.height)));
      }
      return;
    }
    const height = normalizeExportPixels(Number(pngExportHeight), baseDimensions.height * pngExportScale);
    setPngExportHeight(String(height));
    if (pngLockAspectRatio) {
      setPngExportWidth(String(normalizeExportPixels(height * pngExportAspectRatio, baseDimensions.width)));
    }
  };

  const openPngExportDialog = () => {
    const sourceSvg = moleculeSvgRef.current;
    const includeSelection = selectedId !== null && pngIncludeSelection;
    setPngIncludeSelection(includeSelection);
    if (sourceSvg) {
      const dimensions = getSvgBaseDimensions(sourceSvg);
      const { frame } = createFittedExportSvg(
        sourceSvg,
        pngBackgroundMode,
        pngColorMode,
        includeSelection,
      );
      const exportDimensions = getMoleculeExportDimensions(
        frame.bounds,
        Math.max(dimensions.width, dimensions.height) * pngExportScale,
      );
      const aspectRatio = exportDimensions.width / exportDimensions.height;
      setPngUsingCustomSize(false);
      setPngExportAspectRatio(aspectRatio);
      setPngExportWidth(String(exportDimensions.width));
      setPngExportHeight(String(exportDimensions.height));
    }
    updatePngPreview(includeSelection, pngBackgroundMode, pngColorMode, exportColors);
    setPngExportOpen(true);
  };

  const importSmilesString = (
    source: string,
    origin: { kind: "file"; name: string; ignoredRecordCount: number } | { kind: "text" },
  ) => {
    setSmilesFeedback(null);
    try {
      const smiles = source.trim();
      if (!smiles) {
        setSmilesFeedback({ kind: "error", message: { id: "smiles.empty" } });
        return;
      }
      const converted = moleculeFromSmiles(smiles);
      if (!converted.ok) {
        if (converted.errorCode === "EXPLICIT_ISOTOPE_UNSUPPORTED") {
          setSmilesFeedback({ kind: "error", message: { id: "smiles.isotope-unsupported" } });
          return;
        }
        throw new Error(origin.kind === "text" && converted.error === "OpenChemLib no pudo convertir la estructura recibida."
          ? "SMILES no válido. Revisa la sintaxis e inténtalo de nuevo."
          : converted.error);
      }

      const next = converted.molecule;
      const importedAnalysis = analyzeMolecule(next);
      const suggestedName = externalCandidateNeedsNeutralLocalName(next, importedAnalysis)
        ? null
        : importedAnalysis.name;
      const committed = commit(
        next,
        origin.kind === "file"
          ? language === "en"
            ? `Structure imported from SMILES file ${origin.name}. You can keep editing it atom by atom.`
            : `Estructura importada desde el archivo SMILES ${origin.name}. Puedes seguir editándola átomo por átomo.`
          : language === "en"
            ? "Structure loaded from SMILES text. You can keep editing it atom by atom."
            : "Estructura cargada desde texto SMILES. Puedes seguir editándola átomo por átomo.",
      );
      if (!committed) {
        throw new Error("El SMILES fue interpretado, pero el canvas lo bloqueó por una validación de valencia.");
      }

      if (getTetrahedralStereoCenters(next).length
        || getMainChainStereoDescriptors(next, importedAnalysis.mainChain, true).length) setShowStereochemistry(true);
      setSelectedId(next.atoms[0].id);
      setCommonAlkylNameSelections([]);
      setShowIupacName(true);
      setRingInsertMode("replace");
      setShowAlkylPalette(false);
      setShowRingPalette(false);
      setShowFunctionalPalette(false);
      setNameBuilderFeedback(null);

      setSmilesFeedback({
        kind: "success",
        message: {
          id: "smiles.imported",
          suggestedName,
          importedRecords: origin.kind === "file" && origin.ignoredRecordCount > 0 ? origin.ignoredRecordCount + 1 : null,
        },
      });
    } catch (error) {
      setSmilesFeedback({
        kind: "error",
        message: { id: "source", source: error instanceof Error ? error.message : "No fue posible cargar este SMILES." },
      });
    }
  };

  const importSmilesDocument = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;

    setSmilesImporting(true);
    setSmilesFeedback(null);
    try {
      if (file.size > 1_000_000) {
        throw new Error("El archivo SMILES supera el límite de 1 MB.");
      }
      const record = readSmilesFileRecord(await file.text());
      importSmilesString(record.smiles, { kind: "file", name: file.name, ignoredRecordCount: record.ignoredRecordCount });
    } catch (error) {
      setSmilesFeedback({
        kind: "error",
        message: { id: "source", source: error instanceof Error ? error.message : "No fue posible importar este archivo SMILES." },
      });
    } finally {
      setSmilesImporting(false);
      input.value = "";
    }
  };

  const importChemistryDocument = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file || !historyIdentity) return;

    setHistoryImporting(true);
    setHistoryTransferNotice(null);
    try {
      if (file.size > 4_000_000) {
        throw new Error("El documento supera el límite de 4 MB.");
      }
      const parsed = JSON.parse(await file.text()) as unknown;
      const structures = readChemistryDocument(parsed);
      const importedEntries: HistoryEntry[] = [];

      for (const structure of structures) {
        if (usesLocalLibrary()) {
          importedEntries.push(saveLocalSavedEntry({
            name: structure.name,
            formula: structure.formula,
            family: structure.family,
            molecule: structure.molecule,
            viewMode: structure.viewMode,
            updateDraft: false,
          }));
          continue;
        }
        const response = await fetch("/api/saved", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-lab-visitor-id": historyIdentity,
          },
          body: JSON.stringify({
            name: structure.name,
            formula: structure.formula,
            family: structure.family,
            molecule: structure.molecule,
            viewModeVersion: 2,
            viewMode: encodeViewModeV2(structure.viewMode),
          }),
        });
        const data = await response.json() as {
          item?: PersistedHistoryEntry | null;
          error?: string;
        };
        if (!response.ok || !data.item) {
          throw new Error(data.error || `No fue posible importar ${structure.name}.`);
        }
        const item = decodeHistoryEntry(data.item);
        if (!item) throw new Error(`No fue posible importar ${structure.name}.`);
        importedEntries.push(item);
      }

      setSavedEntries((items) =>
        importedEntries.reduce(
          (current, entry) => mergeHistoryEntry(current, entry, 200),
          items,
        ),
      );

      if (importedEntries.length === 1) {
        const [entry] = importedEntries;
        restoreLibraryEntry(entry, "saved");
        setNotice(`${entry.name} se importó desde ${file.name} y está lista para editar.`);
      } else {
        setHistoryTransferNotice({
          kind: "success",
          message: `${importedEntries.length} estructuras importadas. Elige una para abrirla.`,
        });
      }
    } catch (error) {
      setHistoryTransferNotice({
        kind: "error",
        message: error instanceof Error
          ? error.message
          : "No fue posible leer este documento químico.",
      });
    } finally {
      setHistoryImporting(false);
      input.value = "";
    }
  };

  const deleteHistoryEntry = async (entry: HistoryEntry) => {
    if (!historyIdentity) return;
    if (!window.confirm(
      language === "en"
        ? `Remove “${localizedIupac(entry.name)}” from your history?`
        : `¿Eliminar “${entry.name}” de tu historial?`,
    )) return;
    try {
      if (usesLocalLibrary()) {
        removeLocalLibraryEntry(entry.id, "history");
        setHistoryEntries((items) => items.filter((item) => item.id !== entry.id));
        setNotice(`${entry.name} se eliminó del historial.`);
        return;
      }
      const response = await fetch(`/api/history?id=${encodeURIComponent(entry.id)}`, {
        method: "DELETE",
        headers: { "x-lab-visitor-id": historyIdentity },
      });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error || "No se pudo eliminar.");
      setHistoryEntries((items) => items.filter((item) => item.id !== entry.id));
      setNotice(`${entry.name} se eliminó del historial.`);
    } catch (error) {
      setHistorySyncState("error");
      setHistoryMessage(error instanceof Error ? error.message : "No se pudo eliminar.");
    }
  };

  const clearHistory = async () => {
    if (!historyIdentity || !historyEntries.length || historyClearing) return;
    const total = historyEntries.length;
    const confirmed = window.confirm(
      language === "en"
        ? `Clear ${total} ${total === 1 ? "structure" : "structures"} from history? Saved structures and the current structure will be preserved. This action cannot be undone.`
        : `¿Borrar las ${total} estructura${total === 1 ? "" : "s"} del historial? Guardados y la estructura actual se conservarán. Esta acción no se puede deshacer.`,
    );
    if (!confirmed) return;

    setHistoryClearing(true);
    setHistoryTransferNotice(null);
    try {
      if (usesLocalLibrary()) {
        clearLocalHistoryEntries();
      } else {
        const response = await fetch("/api/history?all=true", {
          method: "DELETE",
          headers: { "x-lab-visitor-id": historyIdentity },
        });
        const data = await response.json() as { error?: string };
        if (!response.ok) throw new Error(data.error || "No se pudo borrar el historial.");
      }

      lastPersistedSignature.current = JSON.stringify({ molecule, viewMode });
      setHistoryEntries([]);
      setHistoryQuery("");
      setHistoryTransferNotice({
        kind: "success",
        message: "Historial borrado. Tus estructuras de Guardados y la estructura actual se conservaron.",
      });
      setNotice("El historial se borró sin modificar Guardados ni la estructura actual.");
    } catch (error) {
      setHistoryTransferNotice({
        kind: "error",
        message: error instanceof Error ? error.message : "No se pudo borrar el historial.",
      });
    } finally {
      setHistoryClearing(false);
    }
  };

  const deleteSavedEntry = async (entry: HistoryEntry) => {
    if (!historyIdentity) return;
    if (!window.confirm(
      language === "en"
        ? `Remove “${localizedIupac(entry.name)}” from Saved?`
        : `¿Eliminar “${entry.name}” de Guardados?`,
    )) return;
    try {
      if (usesLocalLibrary()) {
        removeLocalLibraryEntry(entry.id, "saved");
        setSavedEntries((items) => items.filter((item) => item.id !== entry.id));
        setNotice(`${entry.name} se eliminó de Guardados.`);
        return;
      }
      const response = await fetch(`/api/saved?id=${encodeURIComponent(entry.id)}`, {
        method: "DELETE",
        headers: { "x-lab-visitor-id": historyIdentity },
      });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error || "No se pudo eliminar.");
      setSavedEntries((items) => items.filter((item) => item.id !== entry.id));
      setNotice(`${entry.name} se eliminó de Guardados.`);
    } catch (error) {
      setHistoryTransferNotice({
        kind: "error",
        message: error instanceof Error ? error.message : "No se pudo eliminar.",
      });
    }
  };

  const loadPreset = (preset: (typeof PRESETS)[number]) => {
    commit(cloneMolecule(preset.molecule), `Ejemplo cargado: ${preset.label}.`);
    setSelectedId(preset.molecule.atoms[0].id);
    setShowAlkylPalette(false);
    setShowRingPalette(false);
    setShowFunctionalPalette(false);
  };

  const loadRingTemplate = (template: RingTemplate, mode = ringInsertMode, anchorId = selectedId) => {
    if (isPristineInitialMolecule) mode = "replace";
    const selectedAtom = molecule.atoms.find((atom) => atom.id === anchorId);
    if (mode === "attach") {
      if (!selectedAtom || !isCarbonAtom(selectedAtom)) {
        setNotice("Selecciona un carbono antes de unir un anillo.");
        return;
      }
      if (template.molecule.atoms.length !== template.size) {
        setNotice(
          `${template.label} es un ejemplo completo. Para añadir otro núcleo aromático, elige Benceno.`,
        );
        return;
      }
      const attachmentViolation = getAtomValenceViolation(molecule, selectedAtom.id, 1);
      if (attachmentViolation) {
        showValenceError(formatBondValenceError(1, attachmentViolation));
        return;
      }
      const attached = attachRingToMolecule(
        molecule,
        selectedAtom.id,
        template,
      );
      if (!attached) {
        setNotice(
          getValenceUsed(selectedAtom.id, molecule) >= 4
            ? "Ese carbono ya tiene valencia 4. Selecciona otro carbono antes de unir el anillo."
            : "No hay espacio suficiente alrededor del carbono seleccionado para colocar ese anillo.",
        );
        return;
      }
      const ringCount = (attached.molecule.rings?.length ?? 0);
      const committed = commit(
        typeof preserveTetrahedralArrangementOnAddition === "function" ? preserveTetrahedralArrangementOnAddition(molecule, attached.molecule) : attached.molecule,
        `${template.label} unido mediante un enlace simple. La estructura ahora contiene ${ringCount} anillos.`,
      );
      if (!committed) return;
      playSound("bond");
      setPlacementTool(null);
      previousSelectedId.current = selectedAtom.id;
      setSelectedId(attached.attachmentId);
      setShowRingPalette(false);
      setShowAlkylPalette(false);
      setShowFunctionalPalette(false);
      return;
    }

    const committed = commit(
      cloneMolecule(template.molecule),
      `${template.label} cargado. Selecciona un carbono y vuelve a Anillos para unir otro.`,
    );
    if (!committed) return;
    playSound("atom");
    setPlacementTool(null);
    setSelectedId(template.molecule.rings?.[0].atomIds[0] ?? template.molecule.atoms[0].id);
    setRingInsertMode("attach");
    setShowRingPalette(false);
    setShowAlkylPalette(false);
    setShowFunctionalPalette(false);
  };

  const newMolecule = () => {
    const methane = makeChain(1);
    setUndoStack((items) => [...items, cloneMolecule(molecule)]);
    setUndoPristineStates((items) => [...items, isPristineInitialMolecule]);
    setFuture([]);
    setFuturePristineStates([]);
    nameConstructionGeneration.current++;
    setNameBuilderBusy(false);
    setMolecule(methane);
    setIsPristineInitialMolecule(true);
    setLoadedPubChemIdentity(null);
    closeContextualPanels();
    setReasoningSourceName(null);
    setSourceNameOverride(null);
    setNotice("Molécula nueva: comienza desde un átomo de carbono.");
    setSelectedId(1);
    setNomenclatureConvention("current");
    setShowStereochemistry(isolatedBuild);
    setRingInsertMode("replace");
    setShowRingPalette(false);
    setShowFunctionalPalette(false);
  };

  const changeViewMode = (mode: ViewMode) => {
    if (mode === "condensed" && getCondensedUnavailableReason(molecule)) {
      setNotice(language === "en"
        ? "Condensed view for cyclic structures is not available yet."
        : "La vista condensada para estructuras cíclicas aún no está disponible.");
      return;
    }
    setViewMode(mode);
    setNotice(
      mode === "skeletal"
        ? "Vista esquelética activada: cada extremo y cada vértice representa un carbono."
        : mode === "semi-developed"
          ? "Vista semidesarrollada activada: se muestran los carbonos y sus hidrógenos implícitos."
          : language === "en" ? "Condensed structural formula activated." : "Vista estructural condensada activada.",
    );
  };

  const redrawMolecule = () => {
    commit(
      typeof reflectIncrementalLayout === "function"
        ? reflectIncrementalLayout(molecule, flipCoordinates(molecule))
        : flipCoordinates(molecule),
      "Estructura redibujada en espejo sin cambiar su conectividad, nombre ni configuración E/Z.",
      true,
    );
  };

  useEffect(() => {
    const handleGlobalShortcut = (event: KeyboardEvent) => {
      if (practiceOpen) return;
      if (buildEditor?.disabled) return;
      const target = event.target as HTMLElement | null;
      const isEditable = Boolean(target?.closest("input, textarea, select, [contenteditable]:not([contenteditable='false']), [role='textbox'], [role='searchbox']") || target?.isContentEditable);
      if (event.defaultPrevented || event.isComposing || event.key === "Process" || event.repeat) return;

      if (event.key === "Escape") {
        if (placementTool || showRingPalette || showAlkylPalette || showFunctionalPalette || typeof nameBuilderOpen !== "undefined" && nameBuilderOpen || typeof smilesPanelOpen !== "undefined" && smilesPanelOpen || typeof formulaPanelOpen !== "undefined" && formulaPanelOpen || typeof showExamplesPanel !== "undefined" && showExamplesPanel) {
          event.preventDefault();
          setPlacementTool(null);
          setShowRingPalette(false);
          setShowAlkylPalette(false);
          setShowFunctionalPalette(false);
          if (typeof setNameBuilderOpen === "function") setNameBuilderOpen(false);
          if (typeof setSmilesPanelOpen === "function") setSmilesPanelOpen(false);
          if (typeof closeFormulaPanel === "function") closeFormulaPanel();
          if (typeof setShowExamplesPanel === "function") setShowExamplesPanel(false);
          setFusionSelection(null);
        } else if (pngExportOpen) {
          event.preventDefault();
          setPngExportOpen(false);
        } else if (canvasExpanded) {
          event.preventDefault();
          closeExpandedCanvas();
        } else if (settingsOpen) {
          event.preventDefault();
          closeSettings();
        } else if (guidedTourState.open) {
          event.preventDefault();
          dismissGuidedTour();
        } else if (!historyOpen && !isEditable && (selectedId !== null || selectedFusionBond)) {
          event.preventDefault();
          previousSelectedId.current = null;
          setFusionSelection(null);
          setSelectedId(null);
        }
        return;
      }

      if (isEditable || target?.closest(".guided-tour")) return;

      if (event.altKey || historyOpen || settingsOpen || pngExportOpen) return;
      const commandPressed = event.ctrlKey || event.metaKey;
      if (!commandPressed) {
        if (event.shiftKey) return;
        const key = event.key.toLowerCase();
        const arrowDirection = {
          arrowleft: { x: -1, y: 0 },
          arrowright: { x: 1, y: 0 },
          arrowup: { x: 0, y: -1 },
          arrowdown: { x: 0, y: 1 },
        }[key];
        if (arrowDirection) {
          event.preventDefault();
          addCarbonFromArrow(arrowDirection.x, arrowDirection.y);
        } else if (event.key === "Delete" || event.key === "Backspace") {
          event.preventDefault();
          if (selectedId !== null && !target?.closest("[data-bond-a]")) removeSelectedWithKeyboard();
        } else if (key === "r") {
          event.preventDefault();
          setPlacementTool(null);
          if (!showRingPalette) {
            setShowAlkylPalette(false);
            setShowFunctionalPalette(false);
            if (typeof setNameBuilderOpen === "function") setNameBuilderOpen(false);
            if (typeof setSmilesPanelOpen === "function") setSmilesPanelOpen(false);
            if (typeof closeFormulaPanel === "function") closeFormulaPanel();
            if (typeof setShowExamplesPanel === "function") setShowExamplesPanel(false);
          }
          setShowRingPalette(!showRingPalette);
          if (!selectedFusionBond) {
            setRingInsertMode(hasActiveSelection && isCarbonAtom(selectedAtom) ? "attach" : "replace");
          }
        } else if (key === "b") {
          event.preventDefault();
          setShowRingPalette(false);
          setShowAlkylPalette(false);
          setShowFunctionalPalette(false);
          if (typeof setNameBuilderOpen === "function") setNameBuilderOpen(false);
          if (typeof setSmilesPanelOpen === "function") setSmilesPanelOpen(false);
          if (typeof closeFormulaPanel === "function") closeFormulaPanel();
          if (typeof setShowExamplesPanel === "function") setShowExamplesPanel(false);
          setToolPointer(lastToolPointer.current);
          setPlacementTool({ kind: "ring", template: AROMATIC_TEMPLATES[0], mode: molecule.rings?.length ? "attach" : "replace" });
        } else if (showRingPalette && /^[3-8]$/.test(key)) {
          event.preventDefault();
          const template = CYCLE_TEMPLATES.find((item) => item.size === Number(key));
          if (template) loadRingTemplate(template);
        } else if (!placementTool && /^[1-3]$/.test(key) && target?.closest("[data-bond-a]")) {
          const bond = target.closest<SVGGElement>("[data-bond-a]");
          if (bond) {
            event.preventDefault();
            changeBondOrderFromInput(Number(bond.dataset.bondA), Number(bond.dataset.bondB), Number(key) as BondOrder);
          }
        } else if (key === "m" || key === "e" || key === "p") {
          event.preventDefault();
          setShowRingPalette(false);
          setShowAlkylPalette(false);
          setShowFunctionalPalette(false);
          if (typeof setNameBuilderOpen === "function") setNameBuilderOpen(false);
          if (typeof setSmilesPanelOpen === "function") setSmilesPanelOpen(false);
          if (typeof closeFormulaPanel === "function") closeFormulaPanel();
          if (typeof setShowExamplesPanel === "function") setShowExamplesPanel(false);
          const id = key === "m" ? "methyl" : key === "e" ? "ethyl" : "propyl";
          const template = ALKYL_TEMPLATES.find((item) => item.id === id);
          setShowRingPalette(false);
          setShowAlkylPalette(false);
          setShowFunctionalPalette(false);
          setPlacementTool(null);
          if (template) {
            if (selectedId !== null) addAlkylGroup(template);
            else {
              setToolPointer(lastToolPointer.current);
              setPlacementTool({ kind: "alkyl", template });
            }
          }
        }
        return;
      }

      const key = event.key.toLocaleLowerCase("es");
      if (isolatedBuild && ["s", "i", "1", "2"].includes(key)) return;
      if (key === "z" && !event.shiftKey) {
        event.preventDefault();
        undo();
      } else if (key === "y") {
        event.preventDefault();
        redo();
      } else if (key === "s") {
        event.preventDefault();
        if (event.shiftKey) void exportCurrentSmiles();
        else void saveCurrentStructure();
      } else if (key === "i") {
        event.preventDefault();
        closeContextualPanels();
        setNameBuilderOpen(false);
        closeFormulaPanel();
        setSmilesPanelOpen(true);
        setSmilesFeedback(null);
      } else if (key === "n") {
        event.preventDefault();
        newMolecule();
      } else if (key === "1") {
        event.preventDefault();
        closeContextualPanels();
        setNameBuilderOpen(true);
        setNameBuilderFeedback(null);
        if (!nameBuilderOpen) markGuidedTourToolsOpened();
      } else if (key === "2") {
        event.preventDefault();
        closeContextualPanels();
        setSmilesPanelOpen(true);
        setSmilesFeedback(null);
      } else if (key === "3") {
        event.preventDefault();
        changeViewMode("semi-developed");
      } else if (key === "4") {
        event.preventDefault();
        changeViewMode("skeletal");
      }
    };

    window.addEventListener("keydown", handleGlobalShortcut);
    return () => window.removeEventListener("keydown", handleGlobalShortcut);
  }, [
    historyOpen,
    closeContextualPanels,
    practiceOpen, isolatedBuild, buildEditor?.disabled,
    closeFormulaPanel,
    nameBuilderOpen,
    smilesPanelOpen,
    formulaPanelOpen,
    showExamplesPanel,
    removeSelectedWithKeyboard,
    undo,
    redo,
    placementTool, showRingPalette, showAlkylPalette, showFunctionalPalette,
    molecule, loadRingTemplate, addAlkylGroup, changeBondOrderFromInput, closeSettings,
    exportCurrentSmiles,
    saveCurrentStructure,
    newMolecule,
    changeViewMode,
    canvasExpanded,
    closeExpandedCanvas,
    pngExportOpen,
    settingsOpen,
    markGuidedTourToolsOpened,
    guidedTourState.open,
    dismissGuidedTour,
    selectedId,
    selectedFusionBond,
  ]);

  const carbonCount = molecule.atoms.filter(isCarbonAtom).length;
  // Derive geometry per representation without changing editor coordinates or
  // the molecular graph. Switching back restores the same skeletal projection.
  const rawDisplayPositions = calculateMolecule2DLayout(molecule, activeAnalysis.mainChain, viewMode);
  const coordinateScale = canvasCoordinateScaleForCarbonCount(carbonCount);
  const displayPositions = new Map(
    [...rawDisplayPositions].map(([atomId, point]) => [atomId, {
      x: point.x * coordinateScale,
      y: point.y * coordinateScale,
    }]),
  );
  const semiDevelopedRenderModel = viewMode === "semi-developed"
    ? buildSemiDevelopedRenderModel(molecule, displayPositions, (atomId) => getImplicitHydrogens(atomId, molecule))
    : null;
  const semiDevelopedAtomGlyphs = new Map(semiDevelopedRenderModel?.atoms.map((glyph) => [glyph.atomId, glyph]) ?? []);
  const semiDevelopedBondGlyphs = new Map(semiDevelopedRenderModel?.bonds.map((glyph) => [glyph.bondId, glyph]) ?? []);
  const condensedStereoBonds = stereochemistryEnabled
    ? molecule.bonds.flatMap((bond) => {
        if (getBondOrder(bond) !== 2 || bond[3] !== true) return [];
        const inspection = inspectDoubleBondStereochemistry(molecule, bond[0], bond[1]);
        return inspection.stereogenic && inspection.configuration
          ? [{ atomIds: [bond[0], bond[1]] as const, configuration: inspection.configuration }]
          : [];
      })
    : [];
  const condensedRenderModel = viewMode === "condensed"
    ? buildCondensedRenderModel(molecule, (atomId) => getImplicitHydrogens(atomId, molecule), {
        numbering: effectiveShowNumbering && !contextualDerivationNumbering ? visualNumbering : undefined,
        stereoBonds: condensedStereoBonds,
        includeTetrahedralParity: stereochemistryEnabled,
      })
    : null;
  const tetrahedralStereoBonds = viewMode === "skeletal" && stereochemistryEnabled
    ? getTetrahedralStereoBonds({
        ...molecule,
        atoms: molecule.atoms.map((atom) => ({
          ...atom,
          x: displayPositions.get(atom.id)?.x ?? atom.x,
          y: displayPositions.get(atom.id)?.y ?? atom.y,
        })),
      })
    : [];
  const tetrahedralStereoBondByKey = new Map(
    tetrahedralStereoBonds.map((descriptor) => [
      bondKey(descriptor.atomId, descriptor.neighborAtomId),
      descriptor,
    ]),
  );
  const semiDevelopedStereoCenters = getSemiDevelopedStereoCenters(
    molecule, viewMode, stereochemistryEnabled, semiDevelopedStereoDisplay,
  );
  const tetrahedralBadgeDescriptors = viewMode === "semi-developed"
    ? semiDevelopedStereoCenters : tetrahedralStereoBonds;
  const ringFusionPreviewMolecule = ringFusionDropTarget?.preview ?? null;
  const fusedRingAtomIds = new Set<number>();
  for (const ring of molecule.rings ?? []) {
    for (const atomId of ring.atomIds) {
      const membershipCount = molecule.rings?.filter((candidate) => candidate.atomIds.includes(atomId)).length ?? 0;
      if (membershipCount > 1) fusedRingAtomIds.add(atomId);
    }
  }
  const fusedTerminalSubstituentIds = new Set(
    molecule.atoms.flatMap((atom) => {
      if (!isCarbonAtom(atom)) return [];
      const neighbors = molecule.bonds.flatMap(([left, right]) => left === atom.id ? [right] : right === atom.id ? [left] : []);
      return neighbors.length === 1 && fusedRingAtomIds.has(neighbors[0]) ? [atom.id] : [];
    }),
  );
  const showSteroidNumberLeaders = Boolean(analysis.steroidSystem?.numbering);
  const existingAtomIds = new Set(molecule.atoms.map((atom) => atom.id));
  const ringFusionPreviewPositions = ringFusionPreviewMolecule
    ? new Map([...calculateMolecule2DLayout(ringFusionPreviewMolecule, []).entries()].map(
        ([atomId, point]) => [atomId, {
          x: point.x * coordinateScale,
          y: point.y * coordinateScale,
        }],
      ))
    : null;
  const getAtomLabelPresentation = (atom: CarbonAtom) => {
    const carbon = isCarbonAtom(atom);
    const element = getElement(atom);
    const hydrogenCount = getImplicitHydrogens(atom.id, molecule);
    const label = carbon
      ? showHydrogens
        ? (semiDevelopedAtomGlyphs.get(atom.id)?.carbonGroup?.startsWith("CH") ? "CH" : "C")
        : "C"
      : showHydrogens && hydrogenCount > 0 ? `${element}H` : element;
    return {
      label,
      hydrogenSubscript: showHydrogens && hydrogenCount > 1 ? hydrogenCount : undefined,
      charge: atom.charge === 1 ? "+" : atom.charge === -1 ? "−" : "",
      scale: viewMode === "semi-developed"
        ? semiDevelopedLabelScale
        : viewMode === "skeletal" && !carbon ? functionalGroupScale : 1,
    };
  };
  const numberingGeometry = getSkeletalNumberBadgeGeometry(numberingScale);
  const numberBadgePreferredOffsets = new Map(
    molecule.atoms.map((atom) => {
      const containingRing = molecule.rings?.find((ring) => ring.atomIds.includes(atom.id));
      const position = displayPositions.get(atom.id)!;
      const offset = viewMode === "skeletal" && containingRing
          ? getSkeletalRingNumberBadgeOffset(
              position,
              containingRing.atomIds.map((atomId) => displayPositions.get(atomId)!),
              numberingScale,
            )
          : viewMode === "semi-developed"
            ? {
                x: (molecule.isMirrored ? -25 : 25) * numberingScale,
                y: -27 * numberingScale,
              }
          : molecule.isMirrored
          ? { x: -numberingGeometry.offset.x, y: numberingGeometry.offset.y }
          : numberingGeometry.offset;
      return [atom.id, offset];
    }),
  );
  const paintedNumberBadgeRadius = numberingGeometry.radius + numberingGeometry.strokeWidth / 2;
  const skeletalNumberBadgeOffsets = new Map<number, { x: number; y: number }>();
  const numberBadgeNeedsLeader = new Set<number>();
  const numberedAtomsInOrder = [...visualNumbering.entries()]
    .sort(([, left], [, right]) => String(left).localeCompare(String(right), "en", { numeric: true }))
    .map(([atomId]) => molecule.atoms.find((atom) => atom.id === atomId))
    .filter((atom): atom is CarbonAtom => Boolean(atom));
  for (const atom of numberedAtomsInOrder) {
    const position = displayPositions.get(atom.id)!;
    const preferredOffset = numberBadgePreferredOffsets.get(atom.id) ?? numberingGeometry.offset;
    const labelObstacles = molecule.atoms.flatMap((otherAtom) => {
      if (otherAtom.id === atom.id || isCarbonAtom(otherAtom)) return [];
      const otherPosition = displayPositions.get(otherAtom.id)!;
      const labelRadius = viewMode === "semi-developed"
        ? (() => {
            const presentation = getAtomLabelPresentation(otherAtom);
            const extent = getSemiDevelopedLabelExtent(
              presentation.label,
              presentation.hydrogenSubscript,
              presentation.charge,
              presentation.scale,
            );
            return Math.max(18, Math.hypot(extent.halfWidth, extent.halfHeight));
          })()
        : Math.max(18, 22 * functionalGroupScale);
      return [{
        center: { x: otherPosition.x - position.x, y: otherPosition.y - position.y },
        radius: labelRadius,
      }];
    });
    const priorBadgeObstacles = [...skeletalNumberBadgeOffsets.entries()].map(([otherAtomId, offset]) => {
      const otherPosition = displayPositions.get(otherAtomId)!;
      return {
        center: {
          x: otherPosition.x + offset.x - position.x,
          y: otherPosition.y + offset.y - position.y,
        },
        radius: paintedNumberBadgeRadius + 4,
      };
    });
    const attachedBondStrokes = viewMode === "skeletal" && effectiveShowNumbering
      ? molecule.bonds.flatMap((bond) => {
          const otherId = bond[0] === atom.id ? bond[1] : bond[1] === atom.id ? bond[0] : null;
          if (otherId === null) return [];
          const otherPosition = displayPositions.get(otherId)!;
          const order = getBondOrder(bond);
          return [{
            start: { x: 0, y: 0 },
            end: { x: otherPosition.x - position.x, y: otherPosition.y - position.y },
            radius: (order === 3 ? 8 : order === 2 ? 5 : 0) + 5.5 / 2 + 2,
          }];
        })
      : [];
    const offset = getSkeletalNumberBadgeOffsetWithClearance(
      preferredOffset,
      paintedNumberBadgeRadius,
      [...labelObstacles, ...priorBadgeObstacles],
      attachedBondStrokes,
    );
    skeletalNumberBadgeOffsets.set(atom.id, offset);
    if (Math.hypot(offset.x - preferredOffset.x, offset.y - preferredOffset.y) > 1) {
      numberBadgeNeedsLeader.add(atom.id);
    }
  }
  const numberingBadgeExtents = effectiveShowNumbering
    ? molecule.atoms.flatMap((atom) => {
        if (!(activeAnalysis.retainedFused?.status === "SUPPORTED"
          ? activeAnalysis.retainedFused.locants : visualNumbering).has(atom.id) || carbonCount <= 1) return [];
        const position = displayPositions.get(atom.id)!;
        const offset = skeletalNumberBadgeOffsets.get(atom.id)!;
        const paintedRadius = paintedNumberBadgeRadius;
        return [{
          x: position.x + offset.x - paintedRadius,
          y: position.y + offset.y - paintedRadius,
          width: paintedRadius * 2,
          height: paintedRadius * 2,
        }];
      })
    : [];
  // Semi-developed fit/obstacle bounds use the same scaled label footprint as
  // bond clipping. Skeletal retains its existing hetero-label bounds exactly.
  const atomLabelExtents = molecule.atoms.flatMap((atom) => {
    const carbon = isCarbonAtom(atom);
    if (viewMode === "skeletal" && carbon) return [];
    const position = displayPositions.get(atom.id)!;
    if (viewMode === "semi-developed") {
      const presentation = getAtomLabelPresentation(atom);
      const extent = getSemiDevelopedLabelExtent(
        presentation.label,
        presentation.hydrogenSubscript,
        presentation.charge,
        presentation.scale,
      );
      return [{
        x: position.x - extent.halfWidth,
        y: position.y - extent.halfHeight,
        width: extent.halfWidth * 2,
        height: extent.halfHeight * 2,
      }];
    }
    const element = getElement(atom);
    const hydrogenCount = showHydrogens ? getImplicitHydrogens(atom.id, molecule) : 0;
    const visibleCharacterCount = element.length
      + (hydrogenCount > 0 ? 1 : 0)
      + (hydrogenCount > 1 ? String(hydrogenCount).length * 0.65 : 0)
      + (atom.charge ? 0.7 : 0);
    const width = Math.max(24, (visibleCharacterCount * 10 + 8) * functionalGroupScale);
    const height = Math.max(26, 24 * functionalGroupScale);
    return [{ x: position.x - width / 2, y: position.y - height / 2, width, height }];
  });
  const tetrahedralBadgeExtentsAtScale = (
    scale: number,
    positions: ReadonlyMap<number, { x: number; y: number }>,
  ) => [...positions.values()].map((badge) => ({
      x: badge.x - TETRAHEDRAL_BADGE_RADIUS * scale,
      y: badge.y - TETRAHEDRAL_BADGE_RADIUS * scale,
      width: TETRAHEDRAL_BADGE_RADIUS * 2 * scale,
      height: TETRAHEDRAL_BADGE_RADIUS * 2 * scale,
    }));
  // The same SVG occupies a fixed-height canvas while its viewBox grows for
  // large molecules. Counter-scale only the educational marker so its real
  // screen diameter remains perceptible on steroids as well as short chains.
  const baseTetrahedralBadgePositions = layoutTetrahedralBadgePositions(
    tetrahedralBadgeDescriptors,
    displayPositions,
    tetrahedralBadgeScale,
    [...numberingBadgeExtents, ...atomLabelExtents],
    viewMode === "semi-developed" ? { bonds: molecule.bonds } : undefined,
  );
  const baseTetrahedralBadgeExtents = tetrahedralBadgeExtentsAtScale(
    tetrahedralBadgeScale,
    baseTetrahedralBadgePositions,
  );
  const preliminarySteroidRingLabels = showSteroidRingLabels && analysis.steroidSystem?.ringsByLabel
    ? layoutSteroidRingLabels(
        analysis.steroidSystem.ringsByLabel,
        displayPositions,
        [...numberingBadgeExtents, ...atomLabelExtents, ...baseTetrahedralBadgeExtents],
      )
    : [];
  const preliminaryBounds = getMoleculeVisualBounds(displayPositions.values(), {
    additionalExtents: [
      ...numberingBadgeExtents,
      ...atomLabelExtents,
      ...baseTetrahedralBadgeExtents,
      ...preliminarySteroidRingLabels.map(({ x, y }) => ({ x: x - 16, y: y - 16, width: 32, height: 32 })),
    ],
  });
  const tetrahedralMarkerScale = Math.max(
    1,
    preliminaryBounds.width / 720,
    preliminaryBounds.height / 455,
  );
  const effectiveTetrahedralBadgeScale = tetrahedralMarkerScale * tetrahedralBadgeScale;
  const tetrahedralBadgePositions = layoutTetrahedralBadgePositions(
    tetrahedralBadgeDescriptors,
    displayPositions,
    effectiveTetrahedralBadgeScale,
    [
      ...numberingBadgeExtents,
      ...atomLabelExtents,
      ...preliminarySteroidRingLabels.map(({ x, y }) => ({ x: x - 16, y: y - 16, width: 32, height: 32 })),
    ],
    viewMode === "semi-developed" ? { bonds: molecule.bonds } : undefined,
  );
  const tetrahedralBadgeExtents = tetrahedralBadgeExtentsAtScale(
    effectiveTetrahedralBadgeScale,
    tetrahedralBadgePositions,
  );
  const steroidRingLabels = showSteroidRingLabels && analysis.steroidSystem?.ringsByLabel
    ? layoutSteroidRingLabels(
        analysis.steroidSystem.ringsByLabel,
        displayPositions,
        [...numberingBadgeExtents, ...atomLabelExtents, ...tetrahedralBadgeExtents],
      )
    : [];
  const steroidRingLabelExtents = steroidRingLabels.map(({ x, y }) => ({
    x: x - 16,
    y: y - 16,
    width: 32,
    height: 32,
  }));
  const visualExtents = [...numberingBadgeExtents, ...atomLabelExtents, ...tetrahedralBadgeExtents, ...steroidRingLabelExtents];
  const moleculeVisualBounds = viewMode === "semi-developed"
    ? { ...getSemiDevelopedBounds(displayPositions.values(), { labelRadius: 48, padding: 72, extents: visualExtents }), padding: 72 }
    : viewMode === "condensed" && condensedRenderModel?.available
      ? condensedRenderModel.bounds
      : getMoleculeVisualBounds(displayPositions.values(), { additionalExtents: visualExtents });
  // The normal canvas keeps a generous classroom workspace. The expanded
  // editor instead starts from the same content bounds used by export, with a
  // smaller presentation margin, so its SVG fills the modal without scaling
  // DOM pixels or changing the molecular coordinates.
  const expandedFitBounds = viewMode === "semi-developed"
    ? { ...getSemiDevelopedBounds(displayPositions.values(), { labelRadius: 58, padding: 36, extents: visualExtents }), padding: 36 }
    : viewMode === "condensed" && condensedRenderModel?.available
      ? { ...condensedRenderModel.bounds, x: condensedRenderModel.bounds.x - 12, y: condensedRenderModel.bounds.y - 12, width: condensedRenderModel.bounds.width + 24, height: condensedRenderModel.bounds.height + 24 }
      : getMoleculeVisualBounds(displayPositions.values(), {
          atomExtent: 58,
          padding: 36,
          additionalExtents: visualExtents,
        });
  const readExpandedFitBounds = useEffectEvent(() => expandedFitBounds);
  /* eslint-disable react-hooks/set-state-in-effect -- opening, molecular edits, and representation changes synchronize the fitted viewport */
  useEffect(() => {
    if (!canvasExpanded) return;
    setExpandedViewFrame({ ...readExpandedFitBounds() });
    setExpandedZoom(1);
  }, [canvasExpanded, molecule, viewMode]);
  /* eslint-enable react-hooks/set-state-in-effect */
  const activeViewBounds = canvasExpanded
    ? expandedViewFrame ?? expandedFitBounds
    : moleculeVisualBounds;
  const activeZoom = canvasExpanded ? expandedZoom : 1;
  const viewWidth = (canvasExpanded ? activeViewBounds.width : Math.max(720, activeViewBounds.width)) / activeZoom;
  const viewHeight = (canvasExpanded ? activeViewBounds.height : Math.max(390, activeViewBounds.height)) / activeZoom;
  const viewCenterX = activeViewBounds.x + activeViewBounds.width / 2;
  const viewCenterY = activeViewBounds.y + activeViewBounds.height / 2;
  const fitExpandedMolecule = () => {
    setExpandedViewFrame({ ...expandedFitBounds });
    setExpandedZoom(1);
  };
  const selectedSummary = selectedAtomValenceSummary(selectedAtom.id, molecule);
  const selectedElement = getElement(selectedAtom);
  const selectedBondRecord = selectedFusionBond
    ? molecule.bonds.find(([left, right]) =>
        (left === selectedFusionBond.a && right === selectedFusionBond.b)
        || (left === selectedFusionBond.b && right === selectedFusionBond.a),
      )
    : undefined;
  const selectedBondCanFuse = Boolean(selectedFusionBond && selectedBondRecord
    && (selectedBondRecord[2] ?? 1) === 1
    && molecule.rings?.some((ring) => ringHasBond(ring, selectedFusionBond.a, selectedFusionBond.b)));
  const selectedBondTetrahedralCandidates = selectedFusionBond
    ? getTetrahedralCandidatesForBond(molecule, selectedFusionBond.a, selectedFusionBond.b)
    : [];
  const ringLibraryContext: RingLibraryContext = selectedBondCanFuse
    ? "fuse"
    : ringInsertMode === "attach" || hasActiveSelection && isCarbonAtom(selectedAtom)
      ? "attach"
      : "replace";
  const ringFusionOptionError = (template: RingTemplate) => {
    if (!selectedFusionBond || !selectedBondCanFuse) return null;
    if (template.kind !== "cycloalkane" || (template.size !== 5 && template.size !== 6)) {
      return language === "en"
        ? "Only 5- and 6-membered aliphatic rings can be fused here."
        : "Aquí solo se pueden fusionar ciclos alifáticos de 5 o 6 miembros.";
    }
    return ringFusionError(molecule, selectedFusionBond.a, selectedFusionBond.b);
  };
  const localizedRingFusionOptionError = (template: RingTemplate) => {
    const error = ringFusionOptionError(template);
    return error ? localizedDynamicText(error) : null;
  };
  const chooseRingFromLibrary = (template: RingTemplate) => {
    if (selectedFusionBond && selectedBondCanFuse) {
      const error = ringFusionOptionError(template);
      if (error) {
        setNotice(error);
        return;
      }
      fuseSelectedBond(template.size as 5 | 6);
      return;
    }
    setPlacementTool({ kind: "ring", template, mode: !isPristineInitialMolecule && ringLibraryContext === "attach" ? "attach" : "replace" });
    setToolPointer(lastToolPointer.current);
    setShowRingPalette(false);
    setNotice(language === "en" ? `Click a carbon on the canvas to place ${localizedRingTemplateName(template)}.` : `Pulsa un carbono del canvas para colocar ${template.label}.`);
  };
  const canvasScaleClass = carbonCount <= 10
    ? "chain-short"
    : carbonCount <= 20
      ? "chain-medium"
      : carbonCount <= 50
        ? "chain-long"
        : "chain-extra-long";
  const hasMultipleBonds = analysis.doubleBondLocants.length > 0 || analysis.tripleBondLocants.length > 0;
  const bondInteractionHintActions = useMemo(
    () => getBondInteractionHintActions(molecule),
    [molecule],
  );
  const visibleBondInteractionHintActions = useMemo(
    () => getVisibleBondInteractionHintActions(bondInteractionHintActions, stereochemistryEnabled),
    [bondInteractionHintActions, stereochemistryEnabled],
  );
  const isRingStructure = analysis.family !== "acyclic";
  const carbonFamilyLabel = hasHeterocycle
    ? t("Heterociclo")
    : analysis.family === "aromatic"
    ? t("Aromático")
    : analysis.family === "polycyclic"
      ? `${molecule.rings?.length ?? 0} ${language === "en" ? "rings" : "anillos"}`
    : analysis.family === "cycloalkane"
      ? analysis.doubleBondLocants.length && analysis.tripleBondLocants.length
        ? t("Cicloalquenino")
        : analysis.doubleBondLocants.length
          ? t("Cicloalqueno")
          : analysis.tripleBondLocants.length
            ? t("Cicloalquino")
            : t("Cicloalcano")
      : hasMultipleBonds
        ? t("Insaturado")
        : t("Alcano");
  const structureFamilyLabel = analysis.primaryFunctionalLabel
    ? `${t(analysis.primaryFunctionalLabel)} · ${carbonFamilyLabel}`
    : analysis.functionalGroups.length
      ? `${t(analysis.functionalGroups[0].label)} · ${carbonFamilyLabel}`
      : carbonFamilyLabel;
  const themeModeLabel = themePreference === "auto"
    ? `Auto · ${isDarkTheme ? t("oscuro") : t("claro")}`
    : themePreference === "dark"
      ? t("Oscuro")
      : t("Claro");
  const toggleSubstituentAlias = (selectionKey: string, systematic: string) => {
    const alias = getSubstituentAlias(systematic);
    if (!alias) return;
    const active = commonAlkylNameSelections.includes(systematic)
      || commonAlkylNameSelections.includes(selectionKey);
    setCommonAlkylNameSelections((current) => active
      ? current.filter((item) => item !== systematic && item !== selectionKey)
      : [...current, selectionKey]);
    setNotice(active
      ? `${alias.common} volvió a mostrarse como (${alias.systematic}) y se recalculó el orden alfabético.`
      : `(${alias.systematic}) ahora se muestra como ${alias.common}; el nombre completo se reordenó alfabéticamente.`);
  };
  const guidedTourControlsText = guidedTourControls(language);
  const guidedTourHasInteractiveName = showIupacName && !isPristineInitialMolecule && !activeLocalNameUnavailable
    && reasoningNameLinkParts.some((part) => part.stepNumber);
  const guidedTourPhase = hasActiveSelection && isCarbonAtom(selectedAtom) ? "add" : "select";
  const guidedTourCanAddCarbon = guidedTourPhase === "add" && !getAtomValenceViolation(molecule, selectedAtom.id, newBondOrder)
    && (!molecule.rings?.length || newBondOrder === 1);
  const guidedTourTarget = guidedTourState.step === 0 && (guidedTourPhase === "select" || !guidedTourCanAddCarbon) ? "carbon"
    : guidedTourState.step === 3 && reasoningHelpVisible && guidedTourHasInteractiveName ? "name"
    : guidedTourTargetForStep(guidedTourState.step, "add");
  const guidedTourSuspended = guidedTourIsSuspendedByOverlay({
    historyOpen,
    settingsOpen,
    exportOpen: pngExportOpen,
    canvasExpanded,
  });
  const showGuidedTour = guidedTourState.open && !guidedTourSuspended;
  const guidedTourAcetonePreset = PRESETS.find((preset) => preset.label === "Propan-2-ona");
  const guidedTourCarbonAtomId = molecule.atoms.find((atom) => atom.id === selectedId && isCarbonAtom(atom))?.id
    ?? molecule.atoms.find(isCarbonAtom)?.id
    ?? null;
  const guidedTourEditableBond = molecule.bonds.find((bond) => {
    const [a, b] = bond;
    const atomA = getAtom(a, molecule);
    const atomB = getAtom(b, molecule);
    if (!atomA || !atomB || !isCarbonAtom(atomA) || !isCarbonAtom(atomB)) return false;
    const containingRing = molecule.rings?.some((ring) => ringHasBond(ring, a, b)) ?? false;
    if (molecule.rings?.length && !containingRing) return false;
    const currentOrder = getBondOrder(bond);
    const nextOrder = (currentOrder === 3 ? 1 : currentOrder + 1) as BondOrder;
    return findBondValenceViolation(molecule, a, b, nextOrder, currentOrder) === null;
  });
  const guidedTourEditableBondKey = guidedTourEditableBond
    ? `${guidedTourEditableBond[0]}-${guidedTourEditableBond[1]}`
    : null;
  const guidedTourCopyText = guidedTourCopy(language, guidedTourState.step, {
    hasInteractiveName: guidedTourHasInteractiveName,
    acetoneAlreadyLoaded: analysis.name === "propan-2-ona" && carbonCount === 3,
    needsExampleForReasoning: activeLocalNameUnavailable,
    isPristineInitialMolecule,
    carbonPhase: guidedTourPhase,
    isEthene: isTourCarbonPair(molecule, 2),
    reasoningOpen: reasoningHelpVisible,
    hasCarbon: molecule.atoms.some(isCarbonAtom),
    isEthane: isTourCarbonPair(molecule, 1),
    canAddCarbon: guidedTourCanAddCarbon,
    hasEditableBond: Boolean(guidedTourEditableBond),
  });

  useEffect(() => {
    if (isolatedBuild) return;
    if (!showGuidedTour) {
      return undefined;
    }

    let frame = 0;
    const dockHeight = Number.parseFloat(
      window.getComputedStyle(document.documentElement).getPropertyValue("--iupac-dock-height"),
    ) || 58;
    const findAnchor = () => document.querySelector<HTMLElement>(
      `[data-guided-tour-anchor="${guidedTourTarget}"]`,
    ) ?? (guidedTourTarget === "carbon" ? document.querySelector<HTMLElement>(".builder-card") : null)
      ?? (guidedTourTarget === "reasoning"
      ? document.querySelector<HTMLElement>(".analysis-card")
      : null);

    const scrollTargetIntoView = () => {
      const target = findAnchor();
      if (!target || target.closest(".iupac-dock")) return;

      const rect = target.getBoundingClientRect();
      const addCarbonControls = target.closest<HTMLElement>(".builder-card")?.querySelector<HTMLElement>(".direction-pad");
      const addCarbonControlsTop = addCarbonControls?.getBoundingClientRect().top;
      const carbonTargetTop = guidedTourTarget === "carbon" && window.innerWidth <= 760
        ? Math.min(
          Math.round(window.innerHeight * 0.5),
          window.innerHeight - dockHeight - 24 - Math.max(0, (addCarbonControlsTop ?? rect.bottom) - rect.top),
        )
        : undefined;
      const delta = guidedTourScrollDelta({
        anchor: { top: rect.top, bottom: rect.bottom },
        viewportHeight: window.innerHeight,
        dockHeight,
        targetTop: carbonTargetTop,
      });
      if (delta === 0) return;

      const scrollParent = (() => {
        let parent = target.parentElement;
        while (parent && parent !== document.body) {
          const overflowY = window.getComputedStyle(parent).overflowY;
          if ((overflowY === "auto" || overflowY === "scroll") && parent.scrollHeight > parent.clientHeight + 1) {
            return parent;
          }
          parent = parent.parentElement;
        }
        return null;
      })();
      const behavior: ScrollBehavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth";
      if (scrollParent) scrollParent.scrollBy({ top: delta, behavior });
      else window.scrollBy({ top: delta, behavior });
    };

    const reposition = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        const panel = guidedTourPanelRef.current;
        const anchor = findAnchor();
        if (!panel || !anchor) return;

        const anchorRect = anchor.getBoundingClientRect();
        const cardRect = panel.getBoundingClientRect();
        let placementAnchor = {
          top: anchorRect.top,
          right: anchorRect.right,
          bottom: anchorRect.bottom,
          left: anchorRect.left,
        };
        let preferHorizontal = false;
        if (window.innerWidth > 760) {
          const builderPanel = anchor.closest<HTMLElement>(".builder-card");
          const builderRect = builderPanel?.getBoundingClientRect();
          if (builderRect && builderRect.right + 22 + cardRect.width <= window.innerWidth) {
            placementAnchor = {
              ...placementAnchor,
              left: builderRect.right + 12,
              right: builderRect.right + 12,
            };
            preferHorizontal = true;
          } else if (guidedTourTarget === "name" && anchor.closest(".iupac-dock")) {
            placementAnchor = {
              ...placementAnchor,
              left: window.innerWidth - 12,
              right: window.innerWidth - 12,
            };
            preferHorizontal = true;
          }
        }
        const placement = placeGuidedTourCard({
          anchor: placementAnchor,
          card: { width: cardRect.width, height: cardRect.height },
          viewport: { width: window.innerWidth, height: window.innerHeight },
          dockHeight,
          preferHorizontal,
          preferAbove: guidedTourTarget === "bond-controls"
            || guidedTourTarget === "add-carbon"
            || (guidedTourTarget === "carbon" && window.innerWidth <= 760),
        });
        setGuidedTourPosition((current) => current
          && Math.abs(current.top - placement.top) < 1
          && Math.abs(current.left - placement.left) < 1
          && current.side === placement.side
          ? current
          : placement);
      });
    };

    scrollTargetIntoView();
    reposition();
    const handleResize = () => {
      scrollTargetIntoView();
      reposition();
    };
    window.addEventListener("resize", handleResize);
    document.addEventListener("scroll", reposition, true);
    const resizeObserver = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(reposition);
    const anchor = findAnchor();
    if (anchor) resizeObserver?.observe(anchor);
    if (guidedTourPanelRef.current) resizeObserver?.observe(guidedTourPanelRef.current);

    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", handleResize);
      document.removeEventListener("scroll", reposition, true);
      resizeObserver?.disconnect();
    };
  }, [isolatedBuild,
    analysis.name,
    guidedTourCopyText.action,
    guidedTourCopyText.description,
    guidedTourCopyText.exampleAction,
    guidedTourState.step,
    guidedTourState.carbonPhase,
    guidedTourTarget,
    language,
    selectedId,
    showGuidedTour,
  ]);

  const onBuildChange = buildEditor?.onChange;
  const onBuildReady = buildEditor?.onReady;
  useEffect(() => { onBuildChange?.(cloneMolecule(molecule)); }, [molecule, onBuildChange]);
  useEffect(() => { onBuildReady?.(); }, [onBuildReady]);
  const expandedAccessibilityClasses = canvasExpanded ? [
    highContrastEnabled && "a11y-high-contrast",
    largeTextEnabled && "a11y-large-text",
    doubleBondPatternEnabled && "a11y-double-bond-pattern",
    largeTargetsEnabled && "a11y-large-targets",
    dyslexiaTypefaceEnabled && "a11y-dyslexia-typeface",
    simplifiedModeEnabled && "a11y-simplified-mode",
    highlightInteractivesEnabled && "a11y-highlight-interactives",
  ].filter(Boolean).join(" ") : "";

  const editorView = (
        <section
          id="structure-panel"
          className={`builder-card movable-panel ${panelDraggingEnabled ? "" : "is-drag-disabled"} ${raisedPanelId === "structure-panel" ? "is-raised" : ""} ${draggingPanelId === "structure-panel" ? "is-dragging" : ""}`}
          style={panelStyle("structure-panel")}
        >
          <div className="construction-head">
          <div
            className="card-heading panel-drag-handle"
            onPointerDown={(event) => beginPanelDrag("structure-panel", event)}
            onPointerMove={(event) => movePanelDrag("structure-panel", event)}
            onPointerUp={(event) => endPanelDrag("structure-panel", event)}
            onPointerCancel={(event) => endPanelDrag("structure-panel", event)}
            onDoubleClick={(event) => resetPanelPosition("structure-panel", event)}
          >
            <div>
              <p className="eyebrow">{t("Estructura molecular")}</p>
              <h2>{t("Construye la estructura orgánica")}</h2>
            </div>
            <div className="panel-heading-end">
              <div
                className="heading-actions"
                data-guided-tour-anchor={showGuidedTour && guidedTourTarget === "tools" ? "tools" : undefined}
                data-guided-tour-target={showGuidedTour && guidedTourTarget === "tools" ? "active" : undefined}
              >
              {!isolatedBuild && <div className="rush-input-group">
              <button
                className={`name-builder-toggle ${nameBuilderOpen ? "active" : ""}`}
                onClick={() => {
                  if (nameBuilderOpen) {
                    nameInputRef.current?.focus({ preventScroll: true });
                    return;
                  }
                  closeContextualPanels();
                  setNameBuilderOpen(true);
                  setNameBuilderFeedback(null);
                  markGuidedTourToolsOpened();
                }}
                aria-expanded={nameBuilderOpen}
                aria-controls="iupac-name-builder"
              >
                <span aria-hidden="true">Aa</span>
                {t("Por nombre")}
              </button>
              <button
                className={`name-builder-toggle smiles-toggle ${smilesPanelOpen ? "active" : ""}`}
                onClick={() => {
                  const next = !smilesPanelOpen;
                  closeContextualPanels();
                  setSmilesPanelOpen(next);
                  setSmilesFeedback(null);
                }}
                aria-expanded={smilesPanelOpen}
                aria-controls="smiles-interop-panel"
                title={t("Importar o exportar la molécula mediante SMILES")}
              >
                <span aria-hidden="true">S</span>
                SMILES
              </button>
              <button
                className={`name-builder-toggle formula-toggle ${formulaPanelOpen ? "active" : ""}`}
                onClick={() => {
                  const next = !formulaPanelOpen;
                  closeContextualPanels();
                  formulaPanelOpenRef.current = next;
                  setFormulaPanelOpen(next);
                  setFormulaFeedback(null);
                }}
                aria-expanded={formulaPanelOpen}
                aria-controls="molecular-formula-builder"
                title={t("Generar isómeros desde una fórmula molecular")}
              >
                <span aria-hidden="true">Σ</span>
                {language === "en" ? "Formula" : "Fórmula"}
              </button>
              <button
                className={`name-builder-toggle examples-toggle ${showExamplesPanel ? "active" : ""}`}
                onClick={() => {
                  const next = !showExamplesPanel;
                  closeContextualPanels();
                  setShowExamplesPanel(next);
                  if (next) markGuidedTourToolsOpened();
                }}
                aria-expanded={showExamplesPanel}
                aria-controls="preset-examples"
              >
                {language === "en" ? "Examples" : "Ejemplos"}
              </button>
              </div>}
              <div className="view-mode-switch" role="group" aria-label={t("Tipo de representación molecular")}>
                <button
                  className={viewMode === "semi-developed" ? "active" : ""}
                  onClick={() => changeViewMode("semi-developed")}
                  aria-pressed={viewMode === "semi-developed"}
                  title={t("Vista semidesarrollada")}
                >
                  <span className="condensed-icon" aria-hidden="true">CH₃</span>
                  <span className="mode-label">{t("Semides.")}</span>
                </button>
                <button
                  className={viewMode === "condensed" ? "active" : ""}
                  onClick={() => changeViewMode("condensed")}
                  aria-pressed={viewMode === "condensed"}
                  aria-disabled={Boolean(getCondensedUnavailableReason(molecule))}
                  disabled={Boolean(getCondensedUnavailableReason(molecule))}
                  title={getCondensedUnavailableReason(molecule)
                    ? language === "en"
                      ? "Condensed view for cyclic structures is not available yet."
                      : "La vista condensada para estructuras cíclicas aún no está disponible."
                    : language === "en" ? "Condensed structural formula" : "Fórmula estructural condensada"}
                >
                  <span className="condensed-mode-icon" aria-hidden="true">CH₃CH₂</span>
                  <span className="mode-label">{language === "en" ? "Condensed" : "Condensada"}</span>
                </button>
                <button
                  className={viewMode === "skeletal" ? "active" : ""}
                  onClick={() => changeViewMode("skeletal")}
                  aria-pressed={viewMode === "skeletal"}
                  title={t("Vista esquelética o de líneas")}
                >
                  <span className="line-angle-icon" aria-hidden="true"><i /><i /></span>
                  <span className="mode-label">{t("Esquelética")}</span>
                </button>
              </div>
              {!canvasExpanded && <div className="history-controls" aria-label={t("Historial de cambios")}>
                <button
                  className="new-button redraw-button"
                  type="button"
                  onClick={redrawMolecule}
                  title={t("Redibujar la estructura en espejo")}
                  aria-label={t("Redibujar la estructura en espejo")}
                >
                  <span aria-hidden="true">↔</span> {t("Redibujar")}
                </button>
                <button onClick={undo} disabled={!undoStack.length} title={t("Deshacer")}>↶</button>
                <button onClick={redo} disabled={!future.length} title={t("Rehacer")}>↷</button>
                {!isolatedBuild && <button className="new-button" onClick={newMolecule}>{t("Nueva")}</button>}
              </div>}
              </div>
              <span className="drag-indicator" title={t("Arrastrar panel")} aria-hidden="true">⠿</span>
            </div>
          </div>

          {nameBuilderOpen && (
            <ToolPanelPortal target={toolPanelTarget} expanded={canvasExpanded}>
              <section className="construction-context-panel" aria-label={language === "en" ? "Build by name" : "Construir por nombre"}>
            <form
              id="iupac-name-builder"
              className="name-builder-panel"
              onSubmit={constructFromIupacName}
            >
              <div className="name-builder-intro">
                <span className="name-builder-mark" aria-hidden="true">Aa</span>
                <div>
                  <strong>{t("Construir por nombre químico")}</strong>
                  <small>{t("OPSIN interpreta nombres sistemáticos; PubChem resuelve sinónimos y OpenChemLib crea la estructura editable.")}</small>
                </div>
                <span className="name-builder-scope">{t("Motor químico avanzado")}</span>
              </div>

              <div className="name-builder-field-row">
                <label htmlFor="iupac-name-input">{t("Nombre del compuesto")}</label>
                <div className="name-builder-input-group">
                  <input
                    id="iupac-name-input"
                    ref={nameInputRef}
                    type="text"
                    value={iupacInput}
                    onChange={(event) => {
                      setIupacInput(event.target.value);
                      setNameBuilderFeedback(null);
                      setNameSuggestion(null);
                      setNameSuggestionPreview(null);
                      setNameSuggestionPreviewLoading(false);
                    }}
                    placeholder={language === "en" ? "E.g., 2-methylpropanoic acid" : "Ej.: ácido 2-metilpropanoico"}
                    autoComplete="off"
                    spellCheck={false}
                    disabled={nameBuilderBusy}
                    aria-describedby="name-builder-help"
                  />
                  <button type="submit" disabled={nameBuilderBusy} aria-busy={nameBuilderBusy}>
                    {nameBuilderBusy ? t("Interpretando…") : t("Crear estructura")}
                    <span className={nameBuilderBusy ? "name-builder-spinner" : ""} aria-hidden="true">
                      {nameBuilderBusy ? "" : "→"}
                    </span>
                  </button>
                </div>
              </div>

              <div className="name-builder-footer" id="name-builder-help">
                <div className="name-builder-examples" aria-label={t("Ejemplos de nombres compatibles")}>
                  <span>{t("Prueba:")}</span>
                  {[
                    "benceno-1,3,5-triol",
                    "butan-2-ona",
                    "ácido 2-metilpropanoico",
                    "3-(2-oxopropil)ciclohexanona",
                    "(2E)-2-etil-3-metilhex-2-enal",
                  ].map((example) => (
                    <button
                      type="button"
                      key={example}
                      disabled={nameBuilderBusy}
                      onClick={() => {
                        setIupacInput(language === "en" ? localizedIupac(example) : example);
                        setNameBuilderFeedback(null);
                        setNameSuggestion(null);
                        setNameSuggestionPreview(null);
                        setNameSuggestionPreviewLoading(false);
                      }}
                    >
                      {localizedIupac(example)}
                    </button>
                  ))}
                </div>
                <small>{t("Admite grupos funcionales, sustituyentes entre paréntesis y descriptores estereoquímicos E/Z y R/S.")}</small>
              </div>

              {nameBuilderFeedback && (
                <div
                  className={`name-builder-feedback ${nameBuilderFeedback.kind}`}
                  role={nameBuilderFeedback.kind === "error" ? "alert" : "status"}
                >
                  <span aria-hidden="true">{nameBuilderFeedback.kind === "success" ? "✓" : "!"}</span>
                  <p>{localizedDynamicText(nameBuilderFeedback.message)}</p>
                </div>
              )}
              {nameSuggestion && (
                <div className="name-suggestion" role="status">
                  <span aria-hidden="true">💡</span>
                  <p>
                    {t("Quizás quisiste decir:")}{" "}
                    <button
                      type="button"
                      className="name-suggestion-name"
                      disabled={nameBuilderBusy}
                      onPointerEnter={() => { void loadNameSuggestionPreview(); }}
                      onFocus={() => { void loadNameSuggestionPreview(); }}
                      onClick={applyNameSuggestion}
                    >
                      {nameSuggestion.name}
                      <span className="name-suggestion-tooltip" role="tooltip">
                        {nameSuggestionPreview ? (
                          <>
                            <MoleculeHistoryPreview molecule={nameSuggestionPreview} width={150} height={100} />
                            <small className="name-suggestion-iupac">{suggestionPreviewIupacName}</small>
                          </>
                        ) : nameSuggestionPreviewLoading ? (
                          <small>{t("Generando vista previa…")}</small>
                        ) : (
                          <small>{t("Pasa el cursor para ver la estructura")}</small>
                        )}
                      </span>
                    </button>{language === "en" ? "?" : ""}
                  </p>
                </div>
              )}
            </form>
              </section>
            </ToolPanelPortal>
          )}

          {formulaPanelOpen && (
            <ToolPanelPortal target={toolPanelTarget} expanded={canvasExpanded}>
              <section className="construction-context-panel" aria-label={language === "en" ? "Build by formula" : "Construir por fórmula"}>
            <section
              id="molecular-formula-builder"
              className="formula-builder-panel"
              aria-label={t("Constructor por fórmula molecular")}
            >
              <div className="formula-builder-intro">
                <span className="formula-builder-mark" aria-hidden="true">Σ</span>
                <div>
                  <strong>{t("Constructor por fórmula molecular")}</strong>
                  <small>{t("Calcula el IDH y muestra isómeros constitucionales verificables que puedes cargar en el canvas.")}</small>
                </div>
                <span className="formula-builder-scope">IDH + OpenChemLib</span>
              </div>

              <form className="formula-builder-form" onSubmit={generateIsomersFromFormula}>
                <label htmlFor="molecular-formula-input">{t("Fórmula molecular")}</label>
                <div className="formula-builder-field">
                  <div className="formula-builder-input-group">
                    <div className="formula-builder-visual-field">
                      <input
                        id="molecular-formula-input"
                        type="text"
                        className={formulaInput ? "has-visual-formula" : ""}
                        value={formulaInput}
                        onChange={(event) => {
                          const nextFormula = normalizeFormulaBuilderInput(event.target.value);
                          formulaInputRef.current = nextFormula;
                          cancelFormulaCandidateSearch();
                          setFormulaInput(nextFormula);
                          setFormulaFeedback(null);
                          setFormulaResult(null);
                          setSelectedFormulaIsomer(null);
                        }}
                        placeholder={t("Ej.: C6H12O o C₄H₁₀O")}
                        autoComplete="off"
                        spellCheck={false}
                      />
                      {formulaInput && (
                        <span className="formula-builder-input-visual" aria-hidden="true">
                          {getFormulaDisplayTokens(formulaInput).flatMap((token, tokenIndex) =>
                            [...token.text].map((character, characterIndex) => token.subscript
                              ? <span className="formula-builder-input-subscript" key={`${tokenIndex}-${characterIndex}`}><sub>{character}</sub></span>
                              : <span key={`${tokenIndex}-${characterIndex}`}>{character}</span>),
                          )}
                        </span>
                      )}
                    </div>
                    <button type="submit">
                      <span aria-hidden="true">⌬</span>
                      {t("Generar isómeros")}
                    </button>
                  </div>
                </div>
              </form>

              <div className="formula-builder-examples" aria-label={t("Ejemplos de fórmulas compatibles")}>
                <span>{t("Prueba:")}</span>
                {["C6H14", "C4H10O", "C3H6O", "C5H10", "C6H12O"].map((formula) => (
                  <button
                    type="button"
                    key={formula}
                    onClick={() => {
                      formulaInputRef.current = formula;
                      cancelFormulaCandidateSearch();
                      setFormulaInput(formula);
                      setFormulaFeedback(null);
                      setFormulaResult(null);
                      setSelectedFormulaIsomer(null);
                    }}
                  >
                    {formula}
                  </button>
                ))}
              </div>

              {formulaFeedback && (
                <div className={`formula-builder-feedback ${formulaFeedback.kind}`} role={formulaFeedback.kind === "error" ? "alert" : "status"}>
                  <span aria-hidden="true">{formulaFeedback.kind === "success" ? "✓" : formulaFeedback.kind === "info" ? "i" : "!"}</span>
                  <p>{resolveLocalizedFeedbackMessage(formulaFeedback.message)}</p>
                </div>
              )}

              {formulaResult?.ok && formulaResult.isomers.length > 0 && (
                <div className="formula-results">
                  <div className="formula-results-header">
                    <div>
                      <p className="eyebrow">{t("Isómeros encontrados")}</p>
                      <h3>{formulaResult.formula}</h3>
                    </div>
                    <div className="formula-result-metrics">
                      <span>IDH <strong>{formulaResult.idh}</strong></span>
                      <span>{t("Estructuras")} <strong>{formulaResult.isomers.length}</strong></span>
                    </div>
                  </div>
                  <div className={`formula-scope-note ${formulaResult.complete ? "complete" : "representative"}`}>
                    <span aria-hidden="true">{formulaResult.complete ? "✓" : "i"}</span>
                    <p>{formulaResult.complete
                      ? t("Enumeración completa de isómeros constitucionales para esta fórmula dentro del alcance orgánico indicado.")
                      : t("Catálogo representativo: esta fórmula admite más isómeros. No se presenta como una enumeración exhaustiva.")}</p>
                  </div>
                  <div className="isomers-grid">
                    {formulaResult.isomers.map((isomer) => {
                      const isSelected = selectedFormulaIsomer === isomer.id;
                      const isomerName = language === "en" ? isomer.nameEn : isomer.nameEs;
                      const previewMolecule = formulaIsomerMolecules.get(isomer.id);
                      return (
                        <button
                          type="button"
                          className={`isomer-card ${isSelected ? "selected" : ""}`}
                          key={isomer.id}
                          onClick={() => { void selectFormulaIsomer(isomer); }}
                          aria-pressed={isSelected}
                        >
                          <span className="isomer-card-topline">
                            <span className="isomer-type">{language === "en" ? isomer.familyEn : isomer.familyEs}</span>
                            {isSelected && <span className="isomer-selected-mark" aria-label={t("Seleccionado")}>✓</span>}
                          </span>
                          <strong>{isomerName}</strong>
                          {previewMolecule && (
                            <MoleculeHistoryPreview
                              molecule={previewMolecule}
                              width={170}
                              height={78}
                              ariaLabel={`${t("Estructura de")} ${isomerName}`}
                            />
                          )}
                          <small>{formulaResult.formula}</small>
                          <span className="isomer-load-label">{t("Cargar en el canvas")} →</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {formulaResult?.ok && formulaResult.isomers.length === 0 && (
                <div className="formula-pubchem-results" aria-label={language === "en" ? "PubChem formula search" : "Búsqueda de fórmula en PubChem"}>
                  {!formulaCandidateLoading && (!formulaCandidateResult
                    || formulaCandidateResult.status === "service-error"
                    || formulaCandidateResult.status === "invalid-response"
                    || formulaCandidateResult.status === "cancelled") && (
                    <button
                      type="button"
                      className="formula-pubchem-search"
                      disabled={formulaCandidateLoading}
                      onClick={() => { void searchPubChemFormulaCandidates(); }}
                    >
                      {formulaCandidateLoading
                        ? (language === "en" ? "Searching PubChem…" : "Buscando en PubChem…")
                        : (language === "en" ? "Search PubChem" : "Buscar en PubChem")}
                    </button>
                  )}

                  {formulaCandidateLoading && (
                    <div className="formula-pubchem-status" role="status" aria-live="polite">
                      <span>{language === "en" ? "Searching PubChem candidates…" : "Buscando candidatos en PubChem…"}</span>
                      <button type="button" onClick={() => cancelFormulaCandidateSearch(true)}>
                        {language === "en" ? "Cancel search" : "Cancelar búsqueda"}
                      </button>
                    </div>
                  )}

                  {formulaCandidateResult
                    && "formula" in formulaCandidateResult
                    && formulaCandidateResult.formula === formulaResult.asciiFormula && (
                    <>
                      <div
                        className={`formula-pubchem-status ${formulaCandidateResult.status === "service-error" || formulaCandidateResult.status === "invalid-response" ? "error" : ""}`}
                        role={formulaCandidateResult.status === "service-error" || formulaCandidateResult.status === "invalid-response" ? "alert" : "status"}
                        aria-live="polite"
                      >
                        {formulaCandidateResult.status === "success"
                          ? (language === "en"
                            ? `PubChem returned ${formulaCandidateResult.acceptedCount} verified candidate${formulaCandidateResult.acceptedCount === 1 ? "" : "s"} from at most five records. The results are not an exhaustive isomer list.`
                            : `PubChem devolvió ${formulaCandidateResult.acceptedCount} candidato${formulaCandidateResult.acceptedCount === 1 ? " verificado" : "s verificados"} de un máximo de cinco registros. No es una lista exhaustiva de isómeros.`)
                          : formulaCandidateResult.status === "no-records"
                            ? (language === "en" ? `PubChem returned no records for ${formulaCandidateResult.formula}. The formula is still valid.` : `PubChem no devolvió registros para ${formulaCandidateResult.formula}. La fórmula sigue siendo válida.`)
                            : formulaCandidateResult.status === "no-compatible-candidates"
                              ? (language === "en" ? `PubChem returned ${formulaCandidateResult.receivedRecords} record(s), but none passed the structure checks.` : `PubChem devolvió ${formulaCandidateResult.receivedRecords} registro(s), pero ninguno superó las comprobaciones estructurales.`)
                              : formulaCandidateResult.status === "service-error"
                                ? (language === "en" ? "PubChem could not be reached or returned a service error. The formula remains valid; try again later." : "No se pudo conectar con PubChem o el servicio devolvió un error. La fórmula sigue siendo válida; inténtalo más tarde.")
                                : formulaCandidateResult.status === "cancelled"
                                  ? (language === "en" ? "PubChem search cancelled." : "Búsqueda en PubChem cancelada.")
                                  : (language === "en" ? "PubChem returned an invalid response. No candidates were shown." : "PubChem devolvió una respuesta no válida. No se muestran candidatos.")}
                      </div>

                      {formulaCandidateResult.status === "success" && (
                        <div className="isomers-grid formula-external-isomers">
                          {formulaCandidateResult.candidates.map((candidate) => (
                            <button
                              type="button"
                              className="isomer-card external-formula-candidate"
                              key={`${candidate.cid}-${candidate.structureKey}`}
                              onClick={() => selectPubChemFormulaCandidate(candidate)}
                            >
                              <span className="isomer-card-topline">
                                <span className="isomer-type">PubChem · CID {candidate.cid}</span>
                              </span>
                              <strong>{candidate.iupacName ?? (language === "en" ? `PubChem compound ${candidate.cid}` : `Compuesto PubChem ${candidate.cid}`)}</strong>
                              <MoleculeHistoryPreview
                                molecule={candidate.molecule}
                                width={170}
                                height={78}
                                ariaLabel={`${language === "en" ? "PubChem structure" : "Estructura de PubChem"} CID ${candidate.cid}`}
                              />
                              <small>{candidate.molecularFormula}</small>
                              <span className="isomer-load-label">{t("Cargar en el canvas")} →</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </section>
              </section>
            </ToolPanelPortal>
          )}

          {smilesPanelOpen && (
            <ToolPanelPortal target={toolPanelTarget} expanded={canvasExpanded}>
              <section className="construction-context-panel" aria-label="SMILES">
            <section id="smiles-interop-panel" className="smiles-interop-panel" aria-label={t("Compatibilidad SMILES")}>
              <div className="smiles-interop-intro">
                <span className="smiles-interop-mark" aria-hidden="true">S</span>
                <div>
                  <strong>{t("Compatibilidad SMILES")}</strong>
                  <small>{t(".quimica sigue siendo el formato nativo de SciU; SMILES permite intercambiar la molécula con otras herramientas químicas.")}</small>
                </div>
                <span className="smiles-interop-scope">OpenChemLib</span>
              </div>

              <div className="smiles-interop-actions">
                <button type="button" onClick={exportCurrentSmiles}>
                  <span aria-hidden="true">↓</span>
                  {t("Exportar SMILES (.smi)")}
                </button>
                <label className={smilesImporting ? "disabled" : ""}>
                  <span aria-hidden="true">↑</span>
                  {smilesImporting ? t("Importando…") : t("Importar SMILES")}
                  <input
                    type="file"
                    accept=".smi,.smiles,.txt,text/plain,chemical/x-daylight-smiles"
                    onChange={importSmilesDocument}
                    disabled={smilesImporting}
                    aria-label={t("Importar archivo SMILES al canvas")}
                  />
                </label>
              </div>

              <form className="smiles-text-form" onSubmit={(event) => {
                event.preventDefault();
                if (!smilesImporting) importSmilesString(smilesInput, { kind: "text" });
              }}>
                <label htmlFor="smiles-text-input">{t("Pega o escribe un SMILES")}</label>
                <div className="smiles-text-controls">
                  <input
                    id="smiles-text-input"
                    type="text"
                    value={smilesInput}
                    onChange={(event) => {
                      setSmilesInput(event.target.value);
                      if (smilesFeedback?.kind === "error") setSmilesFeedback(null);
                    }}
                    placeholder={t("p. ej. CCC o c1ccccc1")}
                    autoComplete="off"
                    spellCheck={false}
                    aria-invalid={smilesFeedback?.kind === "error"}
                    aria-describedby={smilesFeedback?.kind === "error" ? "smiles-feedback" : undefined}
                  />
                  <button type="submit" disabled={smilesImporting}>{t("Cargar SMILES")}</button>
                </div>
              </form>

              <div className="smiles-format-note">
                <code>.smi</code>
                <span>{t("Se exporta una cadena SMILES isomérica en texto plano. También se aceptan archivos .smiles y .txt al importar.")}</span>
              </div>

              {smilesFeedback && (
                <div id="smiles-feedback" className={`smiles-feedback ${smilesFeedback.kind}`} role={smilesFeedback.kind === "error" ? "alert" : "status"}>
                  <span aria-hidden="true">{smilesFeedback.kind === "success" ? "✓" : "!"}</span>
                  <p>{resolveLocalizedFeedbackMessage(smilesFeedback.message)}</p>
                </div>
              )}
            </section>
              </section>
            </ToolPanelPortal>
          )}

          </div>
          <ViewportPortal active={canvasExpanded}>
            {canvasExpanded && (
              <button
                type="button"
                className="canvas-expand-scrim"
                aria-label={t("Cerrar vista ampliada")}
                onClick={closeExpandedCanvas}
              />
            )}

            <div
            ref={expandedWorkspaceRef}
            className={`molecule-workspace ${canvasExpanded ? "is-expanded" : ""} ${expandedAccessibilityClasses}`}
            role={canvasExpanded ? "dialog" : undefined}
            aria-modal={canvasExpanded || undefined}
            inert={pngExportOpen}
            aria-label={canvasExpanded ? t("Vista ampliada del constructor molecular") : undefined}
          >
            {canvasExpanded && (
              <div className="expanded-workspace-header">
                <strong>{t("Constructor molecular")}</strong>
                <div className="expanded-workspace-actions" aria-label={t("Historial de cambios")}>
                  <button type="button" onClick={undo} disabled={!undoStack.length} title={t("Deshacer")}>↶</button>
                  <button type="button" onClick={redo} disabled={!future.length} title={t("Rehacer")}>↷</button>
                  <button type="button" onClick={newMolecule}>{t("Nueva")}</button>
                </div>
                <div className="expanded-zoom-actions" role="group" aria-label={t("Zoom del constructor")}>
                  <button type="button" onClick={() => setExpandedZoom((zoom) => Math.max(0.6, Number((zoom - 0.15).toFixed(2))))} title={t("Alejar")}>−</button>
                  <button type="button" onClick={fitExpandedMolecule} title={t("Ajustar molécula a la vista")}>{t("Ajustar")}</button>
                  <button type="button" onClick={() => setExpandedZoom((zoom) => Math.min(2.4, Number((zoom + 0.15).toFixed(2))))} title={t("Acercar")}>+</button>
                </div>
                <button
                  ref={expandedCanvasCloseButtonRef}
                  type="button"
                  onClick={closeExpandedCanvas}
                  aria-label={t("Cerrar vista ampliada")}
                >
                  <span aria-hidden="true">×</span>
                  {t("Cerrar")}
                </button>
              </div>
            )}
          <div
            className={`molecule-stage ${placementTool ? "is-placing" : ""} ${draggedRingTemplate ? "is-dragging-ring" : ""} ${viewMode === "skeletal" ? "skeletal-view" : viewMode === "semi-developed" ? "semi-developed-view" : "condensed-view"} ${highlightSubstituents && (!reasoningUnsupported || validatedDerivation) ? "" : "uniform-colors"} ${canvasScaleClass}`}
            data-import-ring-count={molecule.rings?.length??0}
            data-graph-cycle-rank={molecule.bonds.length-molecule.atoms.length+1}
            style={structureColorStyle}
            tabIndex={advancedScreenReaderEnabled ? 0 : undefined}
            role={advancedScreenReaderEnabled ? "group" : undefined}
            aria-label={advancedScreenReaderEnabled ? t("Canvas molecular interactivo") : undefined}
            onPointerMove={(event) => {
              if (event.pointerType === "touch") return;
              const bounds = event.currentTarget.getBoundingClientRect();
              lastToolPointer.current = { x: Math.max(8, Math.min(event.clientX - bounds.left + 18, bounds.width - 155)), y: Math.max(8, Math.min(event.clientY - bounds.top + 20, bounds.height - 36)) };
              if (placementTool) setToolPointer(lastToolPointer.current);
            }}
            onPointerLeave={() => { lastToolPointer.current = null; setToolPointer(null); }}
            onPointerDownCapture={(event) => {
              if (event.button !== 0) return;
              const bounds = event.currentTarget.getBoundingClientRect();
              const id = ++rippleSequence.current;
              setClickRipples((items) => [...items.slice(-5), { id, x: event.clientX - bounds.left, y: event.clientY - bounds.top }]);
            }}
            onClick={(event) => {
              if (placementTool?.kind === "ring" && placementTool.mode === "replace" && !(event.target as Element).closest("button")) {
                loadRingTemplate(placementTool.template, "replace");
              }
            }}
            onPointerDown={(event) => event.currentTarget.focus({ preventScroll: true })}
          >
            {placementTool && toolPointer && <span className="construction-tool-badge" style={{ left: toolPointer.x, top: toolPointer.y }}>
              {placementTool.kind === "alkyl"
                ? ({ methyl: "Methyl", ethyl: "Ethyl", propyl: "Propyl" }[placementTool.template.id] ?? "Alkyl")
                : placementTool.kind === "functional"
                  ? t(placementTool.template.label)
                  : placementTool.template.id === "benzene" ? "Benzene" : `${placementTool.template.size}-membered ring`}
            </span>}
            {clickRipples.map((ripple) => <span key={ripple.id} className="builder-click-ripple" style={{ left: ripple.x, top: ripple.y }} onAnimationEnd={() => setClickRipples((items) => items.filter((item) => item.id !== ripple.id))} />)}
            <div className="canvas-toolbar-left" role="group" aria-label={t("Acciones del canvas")}>
              {!isolatedBuild && <>
              <button
                ref={canvasExpandButtonRef}
                type="button"
                className="canvas-expand-button"
                aria-expanded={canvasExpanded}
                aria-label={canvasExpanded ? t("Cerrar vista ampliada") : t("Ampliar canvas")}
                onPointerDown={(event) => event.stopPropagation()}
                onClick={canvasExpanded ? closeExpandedCanvas : openExpandedCanvas}
              >
                <span aria-hidden="true">{canvasExpanded ? "×" : "⌕"}</span>
                {canvasExpanded ? t("Cerrar") : t("Ampliar")}
              </button>
              <button
                type="button"
                className="canvas-export-button"
                aria-label={t("Exportar canvas como imagen PNG o SVG")}
                onPointerDown={(event) => event.stopPropagation()}
                onClick={openPngExportDialog}
              >
                <span aria-hidden="true">📷</span>
                {t("Exportar PNG/SVG")}
              </button>
              </>}
              <button
                type="button"
                className="canvas-deselect-button"
                disabled={selectedId === null && !placementTool && !selectedFusionBond}
                title={t("Cancelar herramienta / limpiar selección — Atajo: Esc")}
                aria-label={t("Quitar la selección del canvas")}
                onPointerDown={(event) => event.stopPropagation()}
                onClick={() => {
                  setPlacementTool(null);
                  previousSelectedId.current = selectedId;
                  setFusionSelection(null);
                  setSelectedId(null);
                  setNotice("Selección retirada. La molécula no cambió.");
                }}
              >
                <span aria-hidden="true">⊘</span>
                {t("Deseleccionar")}
              </button>
            </div>

            <svg
              ref={moleculeSvgRef}
              role={advancedScreenReaderEnabled ? "img" : undefined}
              aria-label={advancedScreenReaderEnabled ? language === "en"
                ? `${viewMode === "skeletal" ? "Skeletal representation" : viewMode === "semi-developed" ? "Semi-developed structural representation" : "Condensed structural representation"} ${showIupacName ? `of ${displayedIupacName}` : "of the constructed molecule"}`
                : `${viewMode === "skeletal" ? "Representación esquelética" : viewMode === "semi-developed" ? "Representación semidesarrollada" : "Representación condensada"} ${showIupacName ? `de ${displayedIupacName}` : "de la molécula construida"}` : undefined}
              viewBox={`${viewCenterX - viewWidth / 2} ${viewCenterY - viewHeight / 2} ${viewWidth} ${viewHeight}`}
            >
              <defs>
                <pattern id="dotGrid" width="26" height="26" patternUnits="userSpaceOnUse">
                  <circle cx="2" cy="2" r="1.4" fill="var(--grid-dot)" />
                </pattern>
              </defs>
              <rect
                className="canvas-background-layer"
                x={viewCenterX - viewWidth / 2}
                y={viewCenterY - viewHeight / 2}
                width={viewWidth}
                height={viewHeight}
                fill="url(#dotGrid)"
              />

              <g className="molecule-bonds-layer" display={viewMode === "condensed" ? "none" : undefined}>
              {molecule.bonds.map((bond) => {
                const [a, b] = bond;
                const semiBond = semiDevelopedBondGlyphs.get(`${Math.min(a, b)}:${Math.max(a, b)}`);
                const order = viewMode === "semi-developed" ? semiBond?.order ?? getBondOrder(bond) : getBondOrder(bond);
                const positionA = displayPositions.get(a)!;
                const positionB = displayPositions.get(b)!;
                const structuralBondCategory = structuralColoring?.bonds.get(structuralBondKey(a, b));
                const isMainBond = structuralBondCategory && structuralBondCategory !== "unclassified"
                  ? structuralBondCategory === "parent"
                  : mainChainSet.has(a) && mainChainSet.has(b);
                const atomA = getAtom(a, molecule)!;
                const atomB = getAtom(b, molecule)!;
                const isFunctionalBond = !isCarbonAtom(atomA) || !isCarbonAtom(atomB);
                const deltaX = positionB.x - positionA.x;
                const deltaY = positionB.y - positionA.y;
                const bondLength = Math.hypot(deltaX, deltaY) || 1;
                const normalX = -deltaY / bondLength;
                const normalY = deltaX / bondLength;
                const tetrahedralStereoBond = order === 1
                  ? tetrahedralStereoBondByKey.get(bondKey(a, b))
                  : undefined;
                const tetrahedralCenterPosition = tetrahedralStereoBond
                  ? displayPositions.get(tetrahedralStereoBond.atomId)!
                  : null;
                const tetrahedralNeighborPosition = tetrahedralStereoBond
                  ? displayPositions.get(tetrahedralStereoBond.neighborAtomId)!
                  : null;
                const tetrahedralDeltaX = tetrahedralCenterPosition && tetrahedralNeighborPosition
                  ? tetrahedralNeighborPosition.x - tetrahedralCenterPosition.x
                  : 0;
                const tetrahedralDeltaY = tetrahedralCenterPosition && tetrahedralNeighborPosition
                  ? tetrahedralNeighborPosition.y - tetrahedralCenterPosition.y
                  : 0;
                const tetrahedralLength = Math.hypot(tetrahedralDeltaX, tetrahedralDeltaY) || 1;
                const tetrahedralNormalX = -tetrahedralDeltaY / tetrahedralLength;
                const tetrahedralNormalY = tetrahedralDeltaX / tetrahedralLength;
                const tetrahedralMarkerPosition = tetrahedralStereoBond
                  ? tetrahedralBadgePositions.get(tetrahedralStereoBond.atomId) ?? null
                  : null;
                const containingRings = molecule.rings?.filter((ring) => ringHasBond(ring, a, b)) ?? [];
                const containingRing = containingRings[0];
                const ringDoubleBondSegments = viewMode === "skeletal"
                  && order === 2
                  && containingRing
                  ? getSkeletalRingDoubleBondSegments(
                      positionA,
                      positionB,
                      containingRings.map((ring) =>
                        ring.atomIds.map((atomId) => displayPositions.get(atomId)!),
                      ),
                      molecule.atoms
                        .filter((atom) => atom.id !== a && atom.id !== b)
                        .map((atom) => displayPositions.get(atom.id)!),
                    )
                  : null;
                const parallelBondSegments = getParallelBondSegments(positionA, positionB, order);
                const rawBondSegments = ringDoubleBondSegments ?? parallelBondSegments;
                const getEndpointLabelExtent = (atom: CarbonAtom) => {
                  const presentation = getAtomLabelPresentation(atom);
                  return getSemiDevelopedLabelExtent(
                    presentation.label,
                    presentation.hydrogenSubscript,
                    presentation.charge,
                    presentation.scale,
                  );
                };
                // Triple badges are placed clear of their painted circle, the
                // 5.5 px bond stroke and a 2 px gap. A scaled label buffer must
                // not invent a collision after that placement already cleared it.
                const numberObstacleClearance = order === 3
                  ? Math.min(numberingGeometry.clearance, paintedNumberBadgeRadius + 5.5 / 2 + 2)
                  : numberingGeometry.clearance;
                const startNumberObstacle = effectiveShowNumbering
                  && carbonCount > 1
                  && isCarbonAtom(atomA)
                  && visualNumbering.has(a)
                  ? {
                      center: {
                        x: positionA.x + skeletalNumberBadgeOffsets.get(a)!.x,
                        y: positionA.y + skeletalNumberBadgeOffsets.get(a)!.y,
                      },
                      radius: numberObstacleClearance,
                    }
                  : undefined;
                const endNumberObstacle = effectiveShowNumbering
                  && carbonCount > 1
                  && isCarbonAtom(atomB)
                  && visualNumbering.has(b)
                  ? {
                      center: {
                        x: positionB.x + skeletalNumberBadgeOffsets.get(b)!.x,
                        y: positionB.y + skeletalNumberBadgeOffsets.get(b)!.y,
                      },
                      radius: numberObstacleClearance,
                    }
                  : undefined;
                const startHeteroObstacle = viewMode === "skeletal" && !isCarbonAtom(atomA)
                  ? {
                      center: positionA,
                      radius: 22,
                    }
                  : undefined;
                const endHeteroObstacle = viewMode === "skeletal" && !isCarbonAtom(atomB)
                  ? {
                      center: positionB,
                      radius: 22,
                    }
                  : undefined;
                const bondClipOptions = {
                  startObstacle: startNumberObstacle ?? startHeteroObstacle,
                  endObstacle: endNumberObstacle ?? endHeteroObstacle,
                };
                const visibleBondSegments = viewMode === "skeletal"
                  ? order === 3
                    ? clipSkeletalTripleBondSegments(
                        parallelBondSegments,
                        positionA,
                        positionB,
                        bondClipOptions,
                      )
                    : order === 2
                      ? ringDoubleBondSegments
                        ? clipSkeletalRingDoubleBondSegments(
                            ringDoubleBondSegments,
                            positionA,
                            positionB,
                            bondClipOptions,
                          )
                        : clipSkeletalParallelBondSegments(
                            parallelBondSegments,
                            positionA,
                            positionB,
                            bondClipOptions,
                          )
                      : rawBondSegments
                  : clipSemiDevelopedBondSegments(
                      rawBondSegments,
                      positionA,
                      positionB,
                      getEndpointLabelExtent(atomA),
                      getEndpointLabelExtent(atomB),
                    );
                const lockedBond = isFunctionalBond
                  || Boolean(molecule.rings?.length && !containingRing);
                const reasoningHighlighted = activeReasoningBondIds.some(([left, right]) =>
                  left === Math.min(a, b) && right === Math.max(a, b));
                const stereoInspection = order === 2 && !lockedBond && !containingRing
                  ? inspectDoubleBondStereochemistry(molecule, a, b)
                  : null;
                const stereoConfiguration = stereoInspection?.stereogenic && bond[3] === true
                  ? stereoInspection.configuration
                  : null;
                const stereoToggleAvailable = Boolean(stereoInspection?.stereogenic);
                const stereoInteractionEnabled = stereochemistryEnabled && stereoToggleAvailable;
                const stereoLocantIndex = stereoToggleAvailable
                  ? activeAnalysis.mainChain.slice(0, -1).findIndex((atomId, index) => {
                      const nextAtomId = activeAnalysis.mainChain[index + 1];
                      return (atomId === a && nextAtomId === b)
                        || (atomId === b && nextAtomId === a);
                    })
                  : -1;
                const stereoLocant = stereoLocantIndex >= 0 ? stereoLocantIndex + 1 : null;
                const currentStereoLabel = stereoConfiguration
                  ? `${stereoLocant ?? ""}${stereoConfiguration}`
                  : "E/Z";
                const nextStereoLabel = stereoInspection?.configuration === "Z" ? "E" : "Z";
                const markerX = (positionA.x + positionB.x) / 2 + normalX * 25;
                const markerY = (positionA.y + positionB.y) / 2 + normalY * 25;
                return (
                  <g
                    key={`${a}-${b}`}
                    className={`bond-control bond-order-${order} ${lockedBond ? "locked-bond" : ""} ${stereoInteractionEnabled ? "stereo-bond-control" : ""} ${ringFusionDropTarget?.a === a && ringFusionDropTarget.b === b ? ringFusionDropTarget.error ? "fusion-drop-invalid" : "fusion-drop-valid" : ""}`}
                    data-bond-a={a}
                    data-bond-b={b}
                    data-structural-category={structuralBondCategory}
                    data-bond-order={order}
                    data-guided-tour-anchor={showGuidedTour && guidedTourTarget === "bond-controls" && guidedTourEditableBondKey === `${a}-${b}` ? "bond-controls" : undefined}
                    data-guided-tour-target={showGuidedTour && guidedTourTarget === "bond-controls" && guidedTourEditableBondKey === `${a}-${b}` ? "active" : undefined}
                    onClick={(event) => {
                      if (placementTool || suppressBondClickAfterDrop.current) return;
                      event.currentTarget.focus({ preventScroll: true });
                      if (event.shiftKey) {
                        setFusionSelection({ molecule, a, b });
                        setShowRingPalette(true);
                        setShowAlkylPalette(false);
                        setShowFunctionalPalette(false);
                        setNotice(containingRing && order === 1
                          ? language === "en" ? "Bond selected for ring fusion or stereochemistry." : "Enlace seleccionado para fusión o estereoquímica."
                          : language === "en" ? "Bond selected for stereochemistry context." : "Enlace seleccionado para el contexto estereoquímico.");
                        return;
                      }
                      setFusionSelection(null);
                      changeBondOrderFromInput(a, b, undefined, event.altKey);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        if (event.shiftKey) {
                          setFusionSelection({ molecule, a, b });
                          setShowRingPalette(true);
                          setShowAlkylPalette(false);
                          setShowFunctionalPalette(false);
                          setNotice(containingRing && order === 1
                            ? language === "en" ? "Bond selected for ring fusion or stereochemistry." : "Enlace seleccionado para fusión o estereoquímica."
                            : language === "en" ? "Bond selected for stereochemistry context." : "Enlace seleccionado para el contexto estereoquímico.");
                        } else {
                          setFusionSelection(null);
                          changeBondOrderFromInput(a, b, undefined, event.altKey);
                        }
                      }
                    }}
                    onDragOver={(event) => previewDraggedRingOnBond(event, a, b)}
                    onDragLeave={(event) => {
                      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                        setRingFusionDropTarget((target) =>
                          target?.a === a && target.b === b ? null : target
                        );
                      }
                    }}
                    onDrop={(event) => dropDraggedRingOnBond(event, a, b)}
                    role="button"
                    tabIndex={0}
                    aria-label={containingRing
                      ? (language === "en" ? `Ring bond ${a}–${b}. Activate to edit; Shift-activate opens fusion and stereochemistry options.` : `Enlace del anillo ${a}–${b}. Activa para editar; Mayús-activar abre las opciones de fusión y estereoquímica.`)
                      : (lockedBond
                      ? language === "en"
                        ? `${t(getBondOrderLabel(order))} bond locked to preserve ${isFunctionalBond ? "the functional group" : "the ring structure"}`
                        : `Enlace ${getBondOrderLabel(order)} fijado para conservar ${isFunctionalBond ? "el grupo funcional" : "la estructura cíclica"}`
                      : stereoInteractionEnabled
                        ? language === "en"
                          ? `Stereogenic double bond ${currentStereoLabel}. Activate to edit its order; Alt-activate to change to ${stereoLocant ?? ""}${nextStereoLabel}`
                          : `Doble enlace estereogénico ${currentStereoLabel}. Activa para editar su orden; Alt-activar cambia a ${stereoLocant ?? ""}${nextStereoLabel}`
                        : stereoToggleAvailable
                          ? language === "en"
                            ? "Double bond. Activate to edit its order; enable Stereochemistry and Alt-activate to switch E/Z."
                            : "Doble enlace. Activa para editar su orden; habilita Estereoquímica y usa Alt-activar para alternar E/Z."
                        : language === "en"
                          ? `${t(getBondOrderLabel(order))} bond. Activate to change its order; Shift-activate opens stereochemistry options.`
                          : `Enlace ${getBondOrderLabel(order)}. Activa para cambiar su orden; Mayús-activar abre opciones estereoquímicas.`)}
                  >
                    <title>{containingRing ? "Click to edit bond. Shift-click opens ring fusion and R/S options. Shortcuts: 1 single, 2 double, 3 triple while focused." : "Click to edit bond. Shift-click opens R/S options; Alt-click switches E/Z when available."}</title>
                    {selectedFusionBond?.a === a && selectedFusionBond.b === b && (
                      <line data-editor-only="true" x1={positionA.x} y1={positionA.y} x2={positionB.x} y2={positionB.y}
                        stroke="var(--accent, #d5a254)" strokeWidth={14} opacity={0.3} pointerEvents="none" />
                    )}
                    {reasoningHighlighted && (
                      <line className="reasoning-bond-halo" x1={positionA.x} y1={positionA.y}
                        x2={positionB.x} y2={positionB.y} aria-hidden="true" pointerEvents="none" />
                    )}
                    <line
                      className="bond-hit-target"
                      x1={positionA.x}
                      y1={positionA.y}
                      x2={positionB.x}
                      y2={positionB.y}
                    />
                    {!tetrahedralStereoBond && visibleBondSegments.map((segment, index) => (
                      <line
                        key={index}
                        className={`${isMainBond ? "bond main-bond" : "bond branch-bond"} ${structuralBondCategory === "functional" || isFunctionalBond && !structuralBondCategory ? "functional-bond" : ""} ${structuralBondCategory === "unclassified" ? "unclassified-bond" : ""} ${viewMode === "skeletal" ? "skeletal-bond" : ""} ${reasoningHighlighted ? "reasoning-bond-highlight" : ""} ${segment.role ? `skeletal-ring-double-bond ring-double-bond-${segment.role}` : ""} ${doubleBondPatternEnabled && order === 2 ? `double-bond-pattern-line double-bond-pattern-${index}` : ""}`}
                        data-reasoning-highlight={reasoningHighlighted ? "true" : undefined}
                        x1={segment.x}
                        y1={segment.y}
                        x2={segment.x2}
                        y2={segment.y2}
                      />
                    ))}
                    {tetrahedralStereoBond?.style === "wedge"
                      && tetrahedralCenterPosition && tetrahedralNeighborPosition && (
                      <polygon
                        className={`tetrahedral-wedge ${isMainBond ? "main-bond-fill" : "branch-bond-fill"}`}
                        points={`${tetrahedralCenterPosition.x},${tetrahedralCenterPosition.y} ${tetrahedralNeighborPosition.x + tetrahedralNormalX * 8},${tetrahedralNeighborPosition.y + tetrahedralNormalY * 8} ${tetrahedralNeighborPosition.x - tetrahedralNormalX * 8},${tetrahedralNeighborPosition.y - tetrahedralNormalY * 8}`}
                      />
                    )}
                    {tetrahedralStereoBond?.style === "hash"
                      && tetrahedralCenterPosition && tetrahedralNeighborPosition && (
                      <g className={`tetrahedral-hash ${isMainBond ? "main-bond-stroke" : "branch-bond-stroke"}`}>
                        {[0.18, 0.34, 0.5, 0.66, 0.82, 0.96].map((fraction) => {
                          const x = tetrahedralCenterPosition.x + tetrahedralDeltaX * fraction;
                          const y = tetrahedralCenterPosition.y + tetrahedralDeltaY * fraction;
                          const halfWidth = 1.5 + fraction * 6.5;
                          return (
                            <line
                              key={fraction}
                              x1={x - tetrahedralNormalX * halfWidth}
                              y1={y - tetrahedralNormalY * halfWidth}
                              x2={x + tetrahedralNormalX * halfWidth}
                              y2={y + tetrahedralNormalY * halfWidth}
                            />
                          );
                        })}
                      </g>
                    )}
                    {tetrahedralStereoBond && tetrahedralMarkerPosition && (semiDevelopedStereoDisplay === "labels" || semiDevelopedStereoDisplay === "rs") && (
                      <g
                        className="tetrahedral-center-marker"
                        transform={`translate(${tetrahedralMarkerPosition.x} ${tetrahedralMarkerPosition.y})`}
                        role="button"
                        tabIndex={0}
                        aria-label={language === "en"
                          ? `Switch tetrahedral configuration from ${tetrahedralStereoBond.configuration} to ${tetrahedralStereoBond.configuration === "R" ? "S" : "R"}`
                          : `Cambiar configuración tetraédrica de ${tetrahedralStereoBond.configuration} a ${tetrahedralStereoBond.configuration === "R" ? "S" : "R"}`}
                        onClick={(event) => {
                          event.stopPropagation();
                          toggleTetrahedralCenter(tetrahedralStereoBond.atomId);
                        }}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            event.stopPropagation();
                            toggleTetrahedralCenter(tetrahedralStereoBond.atomId);
                          }
                        }}
                      >
                        <g transform={`scale(${tetrahedralMarkerScale})`}>
                          <circle
                            className="tetrahedral-center-hit-target"
                            r={TETRAHEDRAL_BADGE_HIT_RADIUS * Math.max(1, tetrahedralBadgeScale)}
                          />
                          {(semiDevelopedStereoDisplay === "labels" || semiDevelopedStereoDisplay === "rs") && (
                            <g transform={`scale(${tetrahedralBadgeScale})`}>
                              <circle className="tetrahedral-center-badge" r={TETRAHEDRAL_BADGE_RADIUS} />
                              <text textAnchor="middle" dominantBaseline="central">
                                {tetrahedralStereoBond.configuration}
                              </text>
                            </g>
                          )}
                        </g>
                      </g>
                    )}
                    {stereoInteractionEnabled && (semiDevelopedStereoDisplay === "labels" || semiDevelopedStereoDisplay === "ez") && (
                      <g
                        className="stereo-bond-marker"
                        transform={`translate(${markerX} ${markerY})`}
                        role="button"
                        tabIndex={0}
                        aria-label={language === "en"
                          ? `Switch double-bond configuration to ${stereoLocant ?? ""}${nextStereoLabel}`
                          : `Cambiar la configuración del doble enlace a ${stereoLocant ?? ""}${nextStereoLabel}`}
                        onClick={(event) => {
                          event.stopPropagation();
                          changeBondOrderFromInput(a, b, undefined, true);
                        }}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            event.stopPropagation();
                            changeBondOrderFromInput(a, b, undefined, true);
                          }
                        }}
                      >
                        <rect x="-16" y="-10" width="32" height="20" rx="10" />
                        {(semiDevelopedStereoDisplay === "labels" || semiDevelopedStereoDisplay === "ez") && (
                          <text textAnchor="middle" dominantBaseline="central">
                            {stereoConfiguration ?? "E/Z"}
                          </text>
                        )}
                      </g>
                    )}
                  </g>
                );
              })}
              </g>

              {ringFusionPreviewMolecule && ringFusionPreviewPositions && (
                <g className="ring-fusion-preview" data-editor-only="true" aria-hidden="true">
                  {ringFusionPreviewMolecule.bonds.flatMap(([a, b], index) => {
                    if (existingAtomIds.has(a) && existingAtomIds.has(b)) return [];
                    const start = ringFusionPreviewPositions.get(a);
                    const end = ringFusionPreviewPositions.get(b);
                    return start && end ? [(
                      <line
                        key={`preview-bond-${index}`}
                        x1={start.x}
                        y1={start.y}
                        x2={end.x}
                        y2={end.y}
                      />
                    )] : [];
                  })}
                  {ringFusionPreviewMolecule.atoms.flatMap((atom) => {
                    if (existingAtomIds.has(atom.id)) return [];
                    const position = ringFusionPreviewPositions.get(atom.id);
                    return position ? [(
                      <circle key={`preview-atom-${atom.id}`} cx={position.x} cy={position.y} r="5" />
                    )] : [];
                  })}
                </g>
              )}

              {steroidRingLabels.length > 0 && (
                <g className="steroid-ring-labels" aria-label={t("Etiquetas educativas de anillos esteroideos")}>
                  {steroidRingLabels.map(({ label, x, y }) => (
                    <g className="steroid-ring-label" transform={`translate(${x} ${y})`} key={label}>
                      <circle r="15" />
                      <text textAnchor="middle" dominantBaseline="central">{label}</text>
                    </g>
                  ))}
                </g>
              )}

              {viewMode !== "condensed" && <ReasoningVisualOverlay target={reasoningVisualTarget}
                positions={displayPositions} showLocants
                semiDeveloped={viewMode === "semi-developed"} numberOffsets={skeletalNumberBadgeOffsets} visibleNumbering={visualNumbering} />}
              {molecule.fusedRingJunctionStereo && (() => {
                const [leftId,rightId]=molecule.fusedRingJunctionStereo.fusionBond;
                const left=displayPositions.get(leftId),right=displayPositions.get(rightId);
                if(!left||!right)return null;
                const configuration=molecule.fusedRingJunctionStereo.configuration;
                const label=language==="en"?`${configuration} ring fusion`:configuration==="unspecified"?"fusión sin especificar":`fusión ${configuration}`;
                return <g className="fused-junction-stereo-label" data-fused-junction-configuration={molecule.fusedRingJunctionStereo.configuration}
                  data-fused-junction-atom-ids={molecule.fusedRingJunctionStereo.fusionAtomIds.join(",")}
                  data-fused-junction-bond-ids={molecule.fusedRingJunctionStereo.fusionBond.join(",")} aria-label={label}
                  transform={`translate(${(left.x+right.x)/2} ${(left.y+right.y)/2-22})`}>
                  <rect x="-43" y="-10" width="86" height="20" rx="10"/><text textAnchor="middle" dominantBaseline="central">{label}</text>
                </g>;
              })()}
              {molecule.fusedRingSystemStereo?.junctions.map((junction,index)=>{
                const [leftId,rightId]=junction.fusionBond;
                const left=displayPositions.get(leftId),right=displayPositions.get(rightId);
                if(!left||!right)return null;
                const dx=right.x-left.x,dy=right.y-left.y,length=Math.hypot(dx,dy)||1;
                const side=index===0?-1:1,x=(left.x+right.x)/2+(dy/length)*19*side,y=(left.y+right.y)/2-(dx/length)*19*side;
                const label=language==="en"?`fusion ${index+1}`:`fusión ${index+1}`;
                return <g key={`fused-tricyclic-junction-${index+1}`} className="fused-tricyclic-junction-label"
                  data-fused-tricyclic-topology={molecule.fusedRingSystemStereo!.topology}
                  data-fused-tricyclic-junction-index={index+1}
                  data-fused-tricyclic-junction-relation={junction.relation}
                  data-fused-tricyclic-junction-atom-ids={junction.fusionAtomIds.join(",")}
                  data-fused-tricyclic-junction-bond-ids={junction.fusionBond.join(",")}
                  aria-label={label} transform={`translate(${x} ${y})`}>
                  <rect x="-37" y="-10" width="74" height="20" rx="10"/><text textAnchor="middle" dominantBaseline="central">{label}</text>
                </g>;
              })}
              {molecule.fusedPolycyclicStereo?.junctions.map((junction,index)=>{
                const [leftId,rightId]=junction.fusionBond;
                const left=displayPositions.get(leftId),right=displayPositions.get(rightId);
                if(!left||!right)return null;
                const dx=right.x-left.x,dy=right.y-left.y,length=Math.hypot(dx,dy)||1;
                const side=index%2===0?-1:1,x=(left.x+right.x)/2+(dy/length)*21*side,y=(left.y+right.y)/2-(dx/length)*21*side;
                const label=language==="en"?`ring fusion ${index+1}`:`unión de anillos ${index+1}`;
                return <g key={`fused-polycyclic-junction-${index+1}`} className="fused-polycyclic-junction-label"
                  data-fused-polycyclic-junction-index={index+1}
                  data-fused-polycyclic-junction-atom-ids={junction.fusionAtomIds.join(",")}
                  data-fused-polycyclic-junction-bond-ids={junction.fusionBond.join(",")}
                  aria-label={label} transform={`translate(${x} ${y})`}>
                  <rect x="-48" y="-10" width="96" height="20" rx="10"/><text textAnchor="middle" dominantBaseline="central">{label}</text>
                </g>;
              })}
              <g className="molecule-nodes-layer" display={viewMode === "condensed" ? "none" : undefined}>
              {molecule.atoms.map((atom) => {
                const element = getElement(atom);
                const carbonAtom = isCarbonAtom(atom);
                const isSelected = atom.id === selectedId;
                const chainNumber = visualNumbering.get(atom.id);
                const position = displayPositions.get(atom.id)!;
                const numberBadgeOffset = skeletalNumberBadgeOffsets.get(atom.id)
                  ?? numberingGeometry.offset;
                const numberBadgeDistance = Math.hypot(numberBadgeOffset.x, numberBadgeOffset.y) || 1;
                const numberLeaderStart = 5;
                const numberLeaderEnd = Math.max(
                  numberLeaderStart,
                  numberBadgeDistance - numberingGeometry.radius - numberingGeometry.strokeWidth / 2 - 2,
                );
                const labelPresentation = getAtomLabelPresentation(atom);
                const structuralAtomCategory = structuralColoring?.atoms.get(atom.id);
                const isStructuralParentAtom = structuralAtomCategory && structuralAtomCategory !== "unclassified"
                  ? structuralAtomCategory === "parent"
                  : mainChainSet.has(atom.id);
                const atomLabel = labelPresentation.label;
                const hydrogenSubscript = labelPresentation.hydrogenSubscript;
                const chargeText = labelPresentation.charge;
                const visibleLabelLength = atomLabel.length + (chargeText ? 1 : 0);
                const heteroBadgeWidth = visibleLabelLength >= 3 ? 40 : visibleLabelLength === 2 ? 31 : 24;
                return (
                  <g
                    key={atom.id}
                    data-atom-id={atom.id}
                    data-atom-element={element}
                    data-atom-configuration={atom.tetrahedralParity}
                    data-structural-category={structuralAtomCategory}
                    className={`carbon-node ${carbonAtom ? "carbon-element" : `hetero-node element-${element.toLowerCase()}`} ${viewMode === "skeletal" ? (carbonAtom ? "skeletal-node" : "skeletal-hetero-node") : viewMode === "semi-developed" ? "semi-developed-node" : "condensed-node-hidden"} ${isSelected ? "selected" : ""} ${isStructuralParentAtom ? "on-main-chain" : "on-branch"} ${structuralAtomCategory ? `structural-${structuralAtomCategory}` : ""}`}
                    transform={`translate(${position.x} ${position.y})`}
                    data-guided-tour-anchor={showGuidedTour && guidedTourTarget === "carbon" && atom.id === guidedTourCarbonAtomId ? "carbon" : undefined}
                    data-guided-tour-target={showGuidedTour && guidedTourTarget === "carbon" && atom.id === guidedTourCarbonAtomId ? "active" : undefined}
                    data-placement-valid={placementTool?.kind === "ring" && placementTool.mode === "replace" || carbonAtom && getValenceUsed(atom.id, molecule) < 4}
                    onClick={(event) => {
                      if (placementTool) {
                        event.stopPropagation();
                        if (placementTool.kind === "alkyl") addAlkylGroup(placementTool.template, atom.id);
                        else if (placementTool.kind === "functional") addFunctionalGroup(placementTool.template, atom.id);
                        else loadRingTemplate(placementTool.template, placementTool.mode, atom.id);
                        return;
                      }
                      previousSelectedId.current = selectedId;
                      setFusionSelection(null);
                      setSelectedId(atom.id);
                      if (carbonAtom) dispatchGuidedTour({ type: "carbon-selected" });
                      setNotice(`${elementNames[element][0].toUpperCase()}${elementNames[element].slice(1)} ${chainNumber ?? "del grupo funcional"} seleccionado.`);
                    }}
                    role={advancedScreenReaderEnabled ? "button" : undefined}
                    tabIndex={advancedScreenReaderEnabled ? 0 : undefined}
                    aria-label={advancedScreenReaderEnabled
                      ? language === "en"
                        ? `Select ${t(elementNames[element])} ${chainNumber ?? atom.id}`
                        : `Seleccionar ${elementNames[element]} ${chainNumber ?? atom.id}`
                      : undefined}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        previousSelectedId.current = selectedId;
                        setFusionSelection(null);
                        setSelectedId(atom.id);
                        if (carbonAtom) dispatchGuidedTour({ type: "carbon-selected" });
                      }
                    }}
                  >
                    {viewMode === "skeletal" ? (
                      carbonAtom ? (
                        <>
                          <circle className="skeletal-hit-target" r="31" />
                          {isSelected && <circle className="skeletal-selection-ring" r="22" />}
                          <circle className="skeletal-anchor" r="3.2" />
                          {fusedTerminalSubstituentIds.has(atom.id) && (
                            <circle className="skeletal-terminal-carbon" r="6.5" />
                          )}
                          {carbonCount === 1 && molecule.atoms.length === 1 && (
                            <g className="methane-marker">
                              <circle r="28" />
                              <text textAnchor="middle" dominantBaseline="central">
                                {showHydrogens ? (
                                  <>
                                    <tspan>CH</tspan>
                                    <tspan className="hydrogen-subscript" baselineShift="sub">4</tspan>
                                  </>
                                ) : (
                                  <tspan>C</tspan>
                                )}
                              </text>
                            </g>
                          )}
                          {effectiveShowNumbering && chainNumber && carbonCount > 1 && (
                            <>
                              {(showSteroidNumberLeaders || numberBadgeNeedsLeader.has(atom.id)) && (
                                <line
                                  className="skeletal-number-leader"
                                  x1={numberBadgeOffset.x / numberBadgeDistance * numberLeaderStart}
                                  y1={numberBadgeOffset.y / numberBadgeDistance * numberLeaderStart}
                                  x2={numberBadgeOffset.x / numberBadgeDistance * numberLeaderEnd}
                                  y2={numberBadgeOffset.y / numberBadgeDistance * numberLeaderEnd}
                                />
                              )}
                              <g
                                className="skeletal-number"
                                transform={`translate(${numberBadgeOffset.x} ${numberBadgeOffset.y})`}
                              >
                                <circle
                                  className="number-circle"
                                  r={numberingGeometry.radius}
                                  style={{ strokeWidth: numberingGeometry.strokeWidth }}
                                />
                                <text
                                  className="number-label"
                                  style={{ fontSize: numberingGeometry.fontSize }}
                                  textAnchor="middle"
                                  dominantBaseline="central"
                                >{chainNumber}</text>
                              </g>
                            </>
                          )}
                        </>
                      ) : (
                        <>
                          <g className="functional-group-label" transform={`scale(${functionalGroupScale})`}>
                            <rect
                              className="skeletal-hetero-hit-target"
                              x={-heteroBadgeWidth / 2 - 8}
                              y={-18}
                              width={heteroBadgeWidth + 16}
                              height={36}
                              rx={18}
                            />
                            {isSelected && (
                              <rect
                                className="skeletal-selection-ring skeletal-hetero-selection-ring"
                                x={-heteroBadgeWidth / 2 - 4}
                                y={-14}
                                width={heteroBadgeWidth + 8}
                                height={28}
                                rx={14}
                              />
                            )}
                            <rect
                              className="skeletal-hetero-badge"
                              x={-heteroBadgeWidth / 2}
                              y={-13}
                              width={heteroBadgeWidth}
                              height={26}
                              rx={13}
                            />
                            <text className="atom-label skeletal-hetero-label" textAnchor="middle" dominantBaseline="central">
                              <tspan>{atomLabel}</tspan>
                              {hydrogenSubscript && (
                                <tspan className="hydrogen-subscript" baselineShift="sub">
                                  {hydrogenSubscript}
                                </tspan>
                              )}
                              {chargeText && (
                                <tspan className="atom-charge" baselineShift="super">{chargeText}</tspan>
                              )}
                            </text>
                          </g>
                          {effectiveShowNumbering && chainNumber && (
                            <g
                              className="skeletal-number"
                              transform={`translate(${numberBadgeOffset.x} ${numberBadgeOffset.y})`}
                            >
                              <circle
                                className="number-circle"
                                r={numberingGeometry.radius}
                                style={{ strokeWidth: numberingGeometry.strokeWidth }}
                              />
                              <text
                                className="number-label"
                                style={{ fontSize: numberingGeometry.fontSize }}
                                textAnchor="middle"
                                dominantBaseline="central"
                              >{chainNumber}</text>
                            </g>
                          )}
                        </>
                      )
                    ) : viewMode === "semi-developed" ? (
                      <>
                        <SemiDevelopedAtomSvg
                          label={atomLabel}
                          hydrogenSubscript={hydrogenSubscript}
                          charge={chargeText}
                          selected={isSelected}
                          labelScale={semiDevelopedLabelScale}
                        />
                        {effectiveShowNumbering && chainNumber && (
                          <>
                            {numberBadgeNeedsLeader.has(atom.id) && (
                              <line
                                className="skeletal-number-leader"
                                x1={numberBadgeOffset.x / numberBadgeDistance * numberLeaderStart}
                                y1={numberBadgeOffset.y / numberBadgeDistance * numberLeaderStart}
                                x2={numberBadgeOffset.x / numberBadgeDistance * numberLeaderEnd}
                                y2={numberBadgeOffset.y / numberBadgeDistance * numberLeaderEnd}
                              />
                            )}
                            <g transform={`translate(${numberBadgeOffset.x} ${numberBadgeOffset.y})`}>
                            <circle
                              className="number-circle"
                              r={numberingGeometry.radius}
                              style={{ strokeWidth: numberingGeometry.strokeWidth }}
                            />
                            <text
                              className="number-label"
                              style={{ fontSize: numberingGeometry.fontSize }}
                              textAnchor="middle"
                              dominantBaseline="central"
                            >{chainNumber}</text>
                            </g>
                          </>
                        )}
                      </>
                    ) : null}
                  </g>
                );
              })}
              </g>
              {viewMode === "condensed" && condensedRenderModel?.available && (
                <CondensedMoleculeSvg
                  model={condensedRenderModel}
                  structuralColoring={structuralColoring}
                  reasoningTarget={reasoningVisualTarget}
                  selectedAtomId={selectedId}
                  showNumbering={effectiveShowNumbering && !contextualDerivationNumbering}
                  language={language}
                  advancedScreenReaderEnabled={advancedScreenReaderEnabled}
                  onSelectAtom={(atomId) => {
                    const atom = getAtom(atomId, molecule);
                    if (!atom) return;
                    if (placementTool) {
                      if (placementTool.kind === "alkyl") addAlkylGroup(placementTool.template, atomId);
                      else if (placementTool.kind === "functional") addFunctionalGroup(placementTool.template, atomId);
                      else loadRingTemplate(placementTool.template, placementTool.mode, atomId);
                      return;
                    }
                    previousSelectedId.current = selectedId;
                    setFusionSelection(null);
                    setSelectedId(atomId);
                    if (isCarbonAtom(atom)) dispatchGuidedTour({ type: "carbon-selected" });
                    const selectedElementName = elementNames[getElement(atom)] ?? "Átomo";
                    setNotice(`${selectedElementName} ${visualNumbering.get(atomId) ?? "del grupo funcional"} seleccionado.`);
                  }}
                  onActivateBond={(left, right, toggleStereo = false) => {
                    if (placementTool) return;
                    setFusionSelection(null);
                    changeBondOrderFromInput(left, right, undefined, toggleStereo);
                  }}
                  onToggleTetrahedral={toggleTetrahedralCenter}
                />
              )}
              {semiDevelopedStereoCenters.map((center) => {
                const position = tetrahedralBadgePositions.get(center.atomId);
                return position ? <SemiDevelopedStereoBadgeSvg key={center.atomId}
                  center={center} position={position} scale={effectiveTetrahedralBadgeScale}
                  language={language} locant={semiDevelopedAtomGlyphs.get(center.atomId)?.element === "C"
                    ? activeAnalysis.numberedAtoms.get(center.atomId) : undefined} /> : null;
              })}
            </svg>

            {!buildEditor?.hideCategory && <div className={`structure-family-badge family-${analysis.family} ${analysis.functionalGroups.length ? "has-functional-group" : ""}`}>
              {analysis.functionalGroups.length > 0 && <span aria-hidden="true">⚗</span>}
              {analysis.family === "aromatic" && <span aria-hidden="true">⌬</span>}
              {analysis.family === "cycloalkane" && <span aria-hidden="true">⬡</span>}
              {analysis.family === "polycyclic" && <span aria-hidden="true">⬡–⬡</span>}
              {structureFamilyLabel}
            </div>}

            {visibleBondInteractionHintActions.length > 0 && showBondInteractionHint && (
              <div className="bond-touch-hint">
                <span>↻</span>
                <div className="bond-touch-hint-actions">
                  {visibleBondInteractionHintActions.map((action) => (
                    <small key={action}>
                      {action === "change-order"
                        ? t("Toca un enlace · cambiar orden de enlace")
                        : language === "en"
                          ? "Tap the E/Z marker · switch configuration"
                          : "Toca el marcador E/Z · alternar configuración"}
                    </small>
                  ))}
                </div>
                <button
                  type="button"
                  className="canvas-hint-dismiss"
                  aria-label={language === "en" ? "Close bond editing hint" : "Cerrar ayuda de edición de enlace"}
                  title={language === "en" ? "Close hint" : "Cerrar ayuda"}
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={(event) => {
                    event.stopPropagation();
                    dismissCanvasHint("bond");
                  }}
                >×</button>
              </div>
            )}

            {viewMode === "skeletal" && showSkeletalHint && (
              <div className="skeletal-hint">
                <span aria-hidden="true"><i /><i /></span>
                {t("Cada extremo y vértice representa un C; los H están implícitos.")}
                <button
                  type="button"
                  className="canvas-hint-dismiss"
                  aria-label={language === "en" ? "Close skeletal view hint" : "Cerrar ayuda de vista esquelética"}
                  title={language === "en" ? "Close hint" : "Cerrar ayuda"}
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={(event) => {
                    event.stopPropagation();
                    dismissCanvasHint("skeletal");
                  }}
                >×</button>
              </div>
            )}

            <div className="stage-legend" aria-label={t("Leyenda")}>
              {highlightSubstituents && (!reasoningUnsupported || validatedDerivation) ? (
                <>
                  <span><i className="main-key" /> {validatedDerivation?.parentSystem==="purine" ? language==="en"?"Purine system":"Sistema purínico" : validatedDerivation?.parentSystem==="carbohydrate" ? language==="en"?"Carbohydrate skeleton":"Esqueleto del carbohidrato" : parentIsRing ? t("Anillo principal") : t("Cadena principal")}</span>
                  {structuralColoring && [...structuralColoring.atoms.values()].includes("functional") && <span><i className="functional-key" /> {language === "en" ? "Principal function (may share parent atoms)" : "Función principal (puede compartir átomos con el progenitor)"}</span>}
                  <span><i className="branch-key" /> {t("Sustituyente")}</span>
                  {structuralColoring && [...structuralColoring.atoms.values(), ...structuralColoring.bonds.values()].includes("unclassified") && <span><i className="unclassified-key" /> {language === "en" ? "Unclassified" : "Sin clasificar"}</span>}
                </>
              ) : (
                <span><i className="main-key" /> {t("Estructura uniforme")}</span>
              )}
            </div>
          </div>

          {valenceAlert && (
            <div className="valence-alert" role="alert" aria-live="assertive">
              <span aria-hidden="true">!</span>
              <p>{localizedDynamicText(valenceAlert)}</p>
            </div>
          )}

          <div className="builder-toolbar" onClickCapture={() => setPlacementTool(null)}>
            <div className="selection-summary">
              {hasActiveSelection ? (
                <>
                  <span className={`selection-icon selection-${selectedElement.toLowerCase()}`}>{selectedElement}</span>
                  <div>
                    <p>{language === "en" ? `${t(elementNames[selectedElement])} ${t("seleccionado")}` : `${elementNames[selectedElement][0].toUpperCase() + elementNames[selectedElement].slice(1)} seleccionado`}</p>
                    <SelectedAtomValenceText summary={selectedSummary} language={language} />
                  </div>
                </>
              ) : (
                <>
                  <span className="selection-icon selection-none">—</span>
                  <div>
                    <p>{t("Sin selección")}</p>
                    <strong>{t("Selecciona un átomo para editarlo")}</strong>
                  </div>
                </>
              )}
            </div>
            {selectedCarboxylContext && !advancedScreenReaderEnabled && (
              <span className="contextual-atom-announcement" role="status" aria-live="polite">{notice}</span>
            )}

            <div
              className="bond-order-picker"
              role="group"
              aria-label={t("Orden del próximo enlace")}
              data-guided-tour-anchor={showGuidedTour && guidedTourTarget === "bond-controls" && !guidedTourEditableBondKey ? "bond-controls" : undefined}
              data-guided-tour-target={showGuidedTour && guidedTourTarget === "bond-controls" && !guidedTourEditableBondKey ? "active" : undefined}
            >
              <span>{t("Próximo enlace")}</span>
              <div>
                {([1, 2, 3] as BondOrder[]).map((order) => (
                  <button
                    key={order}
                    className={newBondOrder === order ? "active" : ""}
                    onClick={() => {
                      setNewBondOrder(order);
                      setNotice(
                        `Enlace ${getBondOrderLabel(order)} seleccionado. Añade un carbono o pulsa un enlace dibujado para cambiarlo.`,
                      );
                    }}
                    aria-pressed={newBondOrder === order}
                    title={`${t("Crear enlace")} ${t(getBondOrderLabel(order))}`}
                  >
                    <span aria-hidden="true">{order === 1 ? "C–C" : order === 2 ? "C=C" : "C≡C"}</span>
                    <small>{t(getBondOrderLabel(order))}</small>
                  </button>
                ))}
              </div>
            </div>

            <div
              className="direction-pad"
              aria-label={t("Añadir carbono")}
            >
              <span className="pad-label">{t("Añadir C")}</span>
              {directionOptions.map((option) => (
                <button
                  key={option.label}
                  className={option.className}
                  data-guided-tour-anchor={showGuidedTour && guidedTourTarget === "add-carbon" && option.dx === 1 ? "add-carbon" : undefined}
                  data-guided-tour-target={showGuidedTour && guidedTourTarget === "add-carbon" && option.dx === 1 ? "active" : undefined}
                  onClick={() => addCarbon(option.dx, option.dy)}
                  disabled={carbonAdditionBlocked}
                  aria-label={language === "en" ? `Add carbon ${t(option.label).toLowerCase()}` : `Añadir carbono hacia ${option.label.toLowerCase()}`}
                  title={language === "en" ? `Add ${t(option.label).toLowerCase()}` : `Añadir hacia ${option.label.toLowerCase()}`}
                >
                  <svg className="direction-arrow" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                    <path d="M12 19V5m0 0-6 6m6-6 6 6" />
                  </svg>
                </button>
              ))}
              <span className="pad-center">+</span>
            </div>

            <div className="structure-actions">
              <button
                className={`alkyl-button ${showAlkylPalette ? "active" : ""}`}
                onClick={() => {
                  const next = !showAlkylPalette;
                  closeContextualPanels();
                  setShowAlkylPalette(next);
                }}
                aria-expanded={showAlkylPalette}
                aria-controls="alkyl-palette"
              >
                <span>+</span>
                {t("Grupos alquilo")}
              </button>
              <button
                className={`ring-button ${showRingPalette ? "active" : ""}`}
                onClick={() => {
                  const nextVisible = !showRingPalette;
                  closeContextualPanels();
                  setShowRingPalette(nextVisible);
                  if (nextVisible) {
                    if (!selectedFusionBond) {
                      setRingInsertMode(hasActiveSelection && isCarbonAtom(selectedAtom) ? "attach" : "replace");
                    }
                  } else if (selectedFusionBond) {
                    setFusionSelection(null);
                  }
                }}
                aria-expanded={showRingPalette}
                title={t("Añadir anillo — Atajo: R")}
                aria-controls="ring-palette"
              >
                <span aria-hidden="true">⬡</span>
                {t("Anillos")}
              </button>
              <button
                className={`functional-button ${showFunctionalPalette ? "active" : ""}`}
                onClick={() => {
                  const nextVisible = !showFunctionalPalette;
                  closeContextualPanels();
                  setShowFunctionalPalette(nextVisible);
                }}
                aria-expanded={showFunctionalPalette}
                aria-controls="functional-palette"
              >
                <span aria-hidden="true">OH</span>
                {t("Grupos funcionales")}
              </button>
              <button className="remove-button" onClick={removeSelected} disabled={!hasActiveSelection}>
                <span>−</span>
                {t("Retirar terminal")}
              </button>
            </div>
          </div>

          {(showAlkylPalette || showRingPalette || showFunctionalPalette || showExamplesPanel) && (
            <ToolPanelPortal target={toolPanelTarget} expanded={canvasExpanded}>
              <section className="construction-context-panel" aria-label={language === "en" ? "Molecular tools" : "Herramientas moleculares"}>
          {showAlkylPalette && (
            <div className="alkyl-palette" id="alkyl-palette" onClickCapture={() => setPlacementTool(null)}>
              <div className="alkyl-palette-heading">
                <div>
                  <strong>{language === "en" ? "Alkyl groups" : "Grupos alquilo"}</strong>
                  <p>{language === "en" ? "Choose a group, then click a carbon on the canvas." : "Elige un grupo y después pulsa un carbono del canvas."}</p>
                </div>
                <button onClick={() => setShowAlkylPalette(false)} aria-label={t("Cerrar grupos alquilo")}>×</button>
              </div>
              <div className="alkyl-grid">
                {ALKYL_TEMPLATES.map((template) => (
                  <button
                    key={template.id}
                    className="alkyl-option"
                    onClick={() => {
                      setPlacementTool({ kind: "alkyl", template });
                      setToolPointer(lastToolPointer.current);
                      setShowAlkylPalette(false);
                      setNotice(language === "en" ? `Click a carbon on the canvas to place ${localizedCommonAlkylName(template.label)}.` : `Pulsa un carbono del canvas para colocar ${template.label}.`);
                    }}
                    title={`${t("Añade")} ${localizedCommonAlkylName(template.label)}${localizedAlkylShortcut(template.id)}`}
                  >
                    <span className="alkyl-formula">{template.formula}</span>
                    <span className="alkyl-copy">
                      <strong>{localizedCommonAlkylName(template.label)}</strong>
                      <small>{localizedIupac(template.systematic)}</small>
                    </span>
                  </button>
                ))}
              </div>
              <p className="alkyl-note">{t("Al buscar la cadena más larga, parte del grupo añadido puede convertirse en cadena principal.")}</p>
            </div>
          )}

          {showRingPalette && (
            <div className="alkyl-palette ring-palette" id="ring-palette" ref={focusRingPicker}>
              <div className="alkyl-palette-heading">
                <div>
                  <strong>{ringLibraryContext === "fuse"
                    ? t("Fusionar con enlace seleccionado")
                    : selectedFusionBond
                      ? t("Opciones del enlace seleccionado")
                    : ringLibraryContext === "attach"
                      ? t("Unir al carbono seleccionado")
                      : t("Biblioteca de anillos")}</strong>
                  <p>
                    {ringLibraryContext === "fuse"
                      ? t("El anillo elegido compartirá los dos carbonos y el enlace resaltado.")
                      : selectedFusionBond
                        ? t("La configuración R/S pertenece al átomo; este enlace solo porta el wedge/hash.")
                      : ringLibraryContext === "attach"
                      ? t("El nuevo anillo se unirá mediante un enlace simple al carbono seleccionado.")
                      : t("El anillo elegido reemplazará la estructura actual y comenzará una molécula nueva.")}
                  </p>
                </div>
                <button onClick={() => {
                  setShowRingPalette(false);
                  if (selectedFusionBond) setFusionSelection(null);
                }} aria-label={t("Cerrar biblioteca de anillos")}>×</button>
              </div>

              {selectedFusionBond && selectedBondTetrahedralCandidates.length > 0 && (
                <section className="bond-stereochemistry-section" aria-labelledby="bond-stereochemistry-title">
                  <div className="ring-section-heading">
                    <strong id="bond-stereochemistry-title">{t("Estereoquímica R/S")}</strong>
                    <span>{t("Centro atómico · enlace portador")}</span>
                  </div>
                  <div className="bond-stereochemistry-centers">
                    {selectedBondTetrahedralCandidates.map((atomId) => {
                      const atom = molecule.atoms.find((candidate) => candidate.id === atomId)!;
                      const locant = activeAnalysis.numberedAtoms.get(atomId);
                      const atomLabel = `${getElement(atom)}${locant ?? atomId}`;
                      const current = atom.tetrahedralParity;
                      return (
                        <div className="bond-stereochemistry-center" key={atomId}>
                          <div>
                            <strong>{atomLabel}</strong>
                            <small>{current
                              ? `${t("Configuración actual")}: ${current}`
                              : t("Sin configuración asignada")}</small>
                          </div>
                          <div className="bond-stereochemistry-actions" role="group" aria-label={`${t("Configurar centro")} ${atomLabel}`}>
                            {(["R", "S"] as const).map((configuration) => (
                              <button
                                key={configuration}
                                className={current === configuration ? "active" : ""}
                                aria-pressed={current === configuration}
                                onClick={() => configureSelectedBondTetrahedralCenter(atomId, configuration)}
                              >
                                {configuration}
                              </button>
                            ))}
                            <button
                              disabled={!current}
                              onClick={() => configureSelectedBondTetrahedralCenter(atomId, current === "R" ? "S" : "R")}
                            >
                              {t("Invertir")}
                            </button>
                            <button
                              disabled={!current}
                              onClick={() => configureSelectedBondTetrahedralCenter(atomId, null)}
                            >
                              {t("Eliminar")}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              <div className="ring-mode-switch" role="group" aria-label={t("Forma de insertar el anillo")}>
                <button
                  className={ringLibraryContext === "replace" ? "active" : ""}
                  onClick={() => {
                    setFusionSelection(null);
                    setRingInsertMode("replace");
                  }}
                  aria-pressed={ringLibraryContext === "replace"}
                >
                  <span aria-hidden="true">↻</span>
                  {t("Nueva molécula")}
                </button>
                <button
                  className={ringLibraryContext === "attach" ? "active" : ""}
                  onClick={() => {
                    setFusionSelection(null);
                    setRingInsertMode("attach");
                  }}
                  aria-pressed={ringLibraryContext === "attach"}
                >
                  <span aria-hidden="true">＋</span>
                  {t("Unir al C seleccionado")}
                </button>
                {selectedBondCanFuse && (
                  <button className="active" aria-pressed="true" disabled>
                    <span aria-hidden="true">⧉</span>
                    {t("Fusionar enlace")}
                  </button>
                )}
                <small>
                  {ringLibraryContext === "fuse"
                    ? `${selectedFusionBond?.a}–${selectedFusionBond?.b} · ${t("solo cicloalcanos de 5 o 6 miembros")}`
                    : ringLibraryContext === "attach"
                    ? language === "en"
                      ? `${molecule.rings?.length ?? 0} ring${molecule.rings?.length === 1 ? "" : "s"} currently`
                      : `${molecule.rings?.length ?? 0} anillo${molecule.rings?.length === 1 ? "" : "s"} actualmente`
                    : t("Reinicia solo la estructura")}
                </small>
              </div>

              <div className="ring-section">
                <div className="ring-section-heading">
                  <strong>{t("Cicloalcanos")}</strong>
                  <span>{t("CₙH₂ₙ · enlaces simples")}</span>
                </div>
                <div className="ring-grid cycle-ring-grid">
                  {CYCLE_TEMPLATES.map((template) => (
                    <button
                      key={template.id}
                      className="ring-option"
                      draggable={ringLibraryContext !== "fuse" && (template.size === 5 || template.size === 6)}
                      onDragStart={(event) => beginRingDrag(event, template)}
                      onDragEnd={endRingDrag}
                      onClick={() => {
                        if (!suppressRingPickerClickAfterDrag.current) chooseRingFromLibrary(template);
                      }}
                      disabled={Boolean(ringFusionOptionError(template))}
                      title={localizedRingFusionOptionError(template) ?? `${ringLibraryContext === "attach" ? t("Unir") : t("Cargar")} ${localizedIupac(template.label).toLowerCase()}${template.size === 5 || template.size === 6 ? `. ${t("Arrastra sobre un enlace de anillo para fusionar.")}` : ""}`}
                    >
                      <span className="ring-preview" aria-hidden="true">
                        <svg viewBox="0 0 48 48">
                          <polygon points={ringIconPoints(template.size)} />
                        </svg>
                      </span>
                      <span className="ring-option-copy">
                        <strong>{localizedIupac(template.label)}</strong>
                        <small>{template.formula} · {localizedDetail(template.detail)}</small>
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="ring-section aromatic-section">
                <div className="ring-section-heading">
                  <strong>{t("Aromáticos monocíclicos")}</strong>
                  <span>{t("Benceno y derivados alquilados")}</span>
                </div>
                <div className="ring-grid aromatic-ring-grid">
                  {AROMATIC_TEMPLATES.map((template) => {
                    const unavailable = ringLibraryContext === "fuse" || (!isPristineInitialMolecule && ringLibraryContext === "attach"
                      && template.molecule.atoms.length !== template.size);
                    return (
                      <button
                        key={template.id}
                        className={`ring-option aromatic-option ${unavailable ? "unavailable" : ""}`}
                        onClick={() => chooseRingFromLibrary(template)}
                        title={unavailable
                          ? ringLibraryContext === "fuse" ? t("La fusión aromática aún no está disponible.") : t("Este derivado se carga como ejemplo completo; usa Benceno para unir otro anillo")
                          : `${!isPristineInitialMolecule && ringLibraryContext === "attach" ? t("Unir") : t("Cargar")} ${localizedIupac(template.label).toLowerCase()}`}
                        disabled={unavailable}
                      >
                        <span className="ring-preview aromatic-preview" aria-hidden="true">
                          <svg viewBox="0 0 48 48">
                            <polygon points={ringIconPoints(6)} />
                            <circle cx="24" cy="24" r="9" />
                          </svg>
                        </span>
                        <span className="ring-option-copy">
                          <strong>{localizedIupac(template.label)}</strong>
                          <small>{template.formula} · {localizedDetail(template.detail)}</small>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="ring-section heterocycle-section">
                <div className="ring-section-heading">
                  <strong>{t("Heterociclos aromáticos")}</strong>
                  <span>{t("Anillos con N, O o S")}</span>
                </div>
                <div className="ring-grid aromatic-ring-grid">
                  {HETEROCYCLE_RING_TEMPLATES.filter((template) => template.kind === "aromatic").map((template) => {
                    const heteroElements = [...new Set(template.molecule.atoms
                      .filter((atom) => !isCarbonAtom(atom))
                      .map((atom) => getElement(atom)))].join("/");
                    return (
                      <button
                        key={template.id}
                        className="ring-option aromatic-option"
                        onClick={() => chooseRingFromLibrary(template)}
                        disabled={ringLibraryContext === "fuse"}
                        title={ringLibraryContext === "fuse" ? t("La fusión de heterociclos aún no está disponible.") : `${ringLibraryContext === "attach" ? t("Unir") : t("Cargar")} ${localizedRingTemplateName(template).toLowerCase()}`}
                      >
                        <span className="ring-preview aromatic-preview heterocycle-preview" aria-hidden="true">
                          <svg viewBox="0 0 48 48">
                            <polygon points={ringIconPoints(template.size)} />
                            <text x="24" y="28" textAnchor="middle">{heteroElements}</text>
                          </svg>
                        </span>
                        <span className="ring-option-copy">
                          <strong>{localizedRingTemplateName(template)}</strong>
                          <small>{template.formula} · {localizedRingTemplateDetail(template)}</small>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="ring-section heterocycle-section">
                <div className="ring-section-heading">
                  <strong>{t("Heterociclos saturados")}</strong>
                  <span>{t("Anillos con N u O")}</span>
                </div>
                <div className="ring-grid cycle-ring-grid">
                  {HETEROCYCLE_RING_TEMPLATES.filter((template) => template.kind === "cycloalkane").map((template) => {
                    const heteroElements = [...new Set(template.molecule.atoms
                      .filter((atom) => !isCarbonAtom(atom))
                      .map((atom) => getElement(atom)))].join("/");
                    return (
                      <button
                        key={template.id}
                        className="ring-option"
                        onClick={() => chooseRingFromLibrary(template)}
                        disabled={ringLibraryContext === "fuse"}
                        title={ringLibraryContext === "fuse" ? t("La fusión de heterociclos aún no está disponible.") : `${ringLibraryContext === "attach" ? t("Unir") : t("Cargar")} ${localizedRingTemplateName(template).toLowerCase()}`}
                      >
                        <span className="ring-preview heterocycle-preview" aria-hidden="true">
                          <svg viewBox="0 0 48 48">
                            <polygon points={ringIconPoints(template.size)} />
                            <text x="24" y="28" textAnchor="middle">{heteroElements}</text>
                          </svg>
                        </span>
                        <span className="ring-option-copy">
                          <strong>{localizedRingTemplateName(template)}</strong>
                          <small>{template.formula} · {localizedRingTemplateDetail(template)}</small>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <p className="alkyl-note ring-note">{ringLibraryContext === "fuse"
                ? t("La fusión reutiliza el enlace resaltado: los dos anillos comparten exactamente dos átomos y un enlace.")
                : t("Puedes repetir “Unir al C seleccionado” para construir moléculas con varios anillos. Los anillos quedan conectados por enlaces simples; no se fusionan ni comparten carbonos.")}</p>
            </div>
          )}

          {showFunctionalPalette && (
            <div className="alkyl-palette functional-palette" id="functional-palette" onClickCapture={() => setPlacementTool(null)}>
              <div className="alkyl-palette-heading">
                <div>
                  <strong>{t("Biblioteca de grupos funcionales")}</strong>
                  <p>{language === "en" ? "Choose a group, then click its carbon on the canvas. Valence and name are checked." : "Elige un grupo y después pulsa su carbono en el canvas. Se validan valencia y nombre."}</p>
                </div>
                <button onClick={() => setShowFunctionalPalette(false)} aria-label={t("Cerrar grupos funcionales")}>×</button>
              </div>

              <div className="functional-priority-note">
                <span aria-hidden="true">⇧</span>
                <p><strong>{t("La prioridad importa:")}</strong> {t("Cuando hay una función de sufijo, esta define el sufijo y recibe prioridad en la numeración. Nitro se expresa como prefijo.")}</p>
              </div>

              {([
                { id: "oxygen", title: "Grupos con oxígeno", detail: "Alcoholes, carbonilos, ácidos y derivados" },
                { id: "nitrogen", title: "Grupos con nitrógeno", detail: "Aminas, amidas, nitrilos y nitrocompuestos" },
                { id: "halogen", title: "Derivados halogenados", detail: "F, Cl, Br e I se nombran como prefijos" },
              ] as const).map((category) => (
                <div className={`functional-section functional-${category.id}`} key={category.id}>
                  <div className="functional-section-heading">
                    <strong>{t(category.title)}</strong>
                    <span>{t(category.detail)}</span>
                  </div>
                  <div className="functional-grid">
                    {FUNCTIONAL_GROUP_TEMPLATES
                      .filter((template) => template.category === category.id)
                      .map((template) => (
                        <button
                          className="functional-option"
                          key={template.id}
                          onClick={() => {
                            setPlacementTool({ kind: "functional", template });
                            setToolPointer(lastToolPointer.current);
                            setShowFunctionalPalette(false);
                            setNotice(language === "en" ? `Click a carbon on the canvas to place ${t(template.label)}.` : `Pulsa un carbono del canvas para colocar ${template.label}.`);
                          }}
                          title={language === "en" ? `Add ${t(template.label).toLowerCase()}: ${t(template.detail)}` : `Añadir ${template.label.toLowerCase()}: ${template.detail}`}
                        >
                          <span className="functional-formula">{template.shortFormula}</span>
                          <span className="functional-copy">
                            <strong>{t(template.label)}</strong>
                            <small>{t(template.detail)}</small>
                          </span>
                          {template.requirement !== "open" && (
                            <em>{template.requirement === "terminal-carbon" ? t("C terminal") : t("C interno")}</em>
                          )}
                        </button>
                      ))}
                  </div>
                </div>
              ))}

              <p className="alkyl-note functional-note">{t("Para aldehídos, ácidos, ésteres y amidas usa un carbono terminal. Para una cetona, selecciona un carbono interno de la cadena.")}</p>
            </div>
          )}
          {showExamplesPanel && (
            <div className="alkyl-palette examples-context-panel" id="preset-examples">
              <div className="alkyl-palette-heading">
                <div><strong>{language === "en" ? "Examples" : "Ejemplos"}</strong></div>
                <button onClick={() => setShowExamplesPanel(false)} aria-label={language === "en" ? "Close examples" : "Cerrar ejemplos"}>×</button>
              </div>
              <div className="preset-list">
                {PRESETS.map((preset) => (
                  <button key={preset.label} onClick={() => {
                    loadPreset(preset);
                    closeContextualPanels();
                  }}>
                    <span className="preset-structure">{preset.molecule.atoms.filter(isCarbonAtom).length} C</span>
                    <span>{localizedIupac(preset.label)}</span>
                    <i>→</i>
                  </button>
                ))}
              </div>
            </div>
          )}
              </section>
            </ToolPanelPortal>
          )}

          <div
            className="notice"
            role={advancedScreenReaderEnabled ? "status" : undefined}
            aria-live={advancedScreenReaderEnabled ? "polite" : undefined}
          >
            <span>i</span>
            {localizedDynamicText(notice)}
          </div>

            </div>
          </ViewportPortal>
        </section>
  );
  if (buildEditor) return <div className="practice-build-editor" inert={buildEditor.disabled}>
    {editorView}
    <div className="construction-context-slot" ref={toolPanelSlotRef} />
  </div>;

  return (
    <main
      className={[
        "app-shell",
        highContrastEnabled && "a11y-high-contrast",
        largeTextEnabled && "a11y-large-text",
        doubleBondPatternEnabled && "a11y-double-bond-pattern",
        largeTargetsEnabled && "a11y-large-targets",
        dyslexiaTypefaceEnabled && "a11y-dyslexia-typeface",
        simplifiedModeEnabled && "a11y-simplified-mode",
        highlightInteractivesEnabled && "a11y-highlight-interactives",
      ].filter(Boolean).join(" ")}
      inert={historyOpen || settingsOpen || pngExportOpen || canvasExpanded}
      onPointerDownCapture={() => {
        dismissValenceAlert();
      }}
    >
      <header className="site-header">
        <div className="brand-lockup">
          <div className="brand-mark" aria-hidden="true">
            <img src="../sciu-eye.png" alt="" />
          </div>
          <div className="brand-copy">
            <h1>OrgoRush</h1>
          </div>
        </div>
        <div className="lab-entry-actions">
        <button
          type="button"
          className="guided-tour-launch"
          ref={guidedTourTriggerRef}
          disabled={practiceOpen}
          onClick={openGuidedTour}
          aria-expanded={showGuidedTour}
          aria-controls="guided-tour-panel"
        >
          <span aria-hidden="true">?</span>
          {guidedTourControlsText.open}
        </button>
        <button type="button" className="guided-tour-launch practice-launch" ref={practiceTriggerRef}
          aria-expanded={practiceOpen} aria-controls="practice-panel" onClick={() => {
            dismissGuidedTour();
            setPracticeOpen(true);
          }}>{t("Práctica / Examen")}</button>
        <button type="button" className="guided-tour-launch docx-export-launch" ref={docxExportTriggerRef}
          aria-haspopup="dialog" aria-expanded={docxExportOpen} onClick={() => {
            dismissGuidedTour();
            setDocxExportOpen(true);
          }}>{t("Crear guía")}</button>
        </div>
      </header>

      {docxExportOpen && <DocxExportPanel language={language} generate={generatePracticeMolecule} Preview={MoleculeHistoryPreview}
        onClose={() => {
          setDocxExportOpen(false);
          window.requestAnimationFrame(() => docxExportTriggerRef.current?.focus());
        }} />}

      {practiceOpen && <PracticePanel language={language} onLanguageChange={setLanguage}
        onBackToLab={() => {
          setPracticeOpen(false);
          window.requestAnimationFrame(() => practiceTriggerRef.current?.focus());
        }} generate={generatePracticeMolecule} review={reviewPracticeAnswer} evaluateStructure={evaluatePracticeStructure}
        validateStructure={validateStudentStructure}
        renderBuilder={(props) => <Home buildEditor={props} />}
        renderStructure={(molecule, label, width, height, highlights) => <MoleculeHistoryPreview molecule={molecule}
          ariaLabel={label} width={width} height={height} practiceView reviewHighlights={highlights} />} />}

      <div className="lab-workspace" hidden={practiceOpen} inert={practiceOpen}>
      {!practiceOpen && showGuidedTour && (
        <OverlayPortal active={showGuidedTour}>
          <aside
            className="guided-tour"
            id="guided-tour-panel"
            ref={guidedTourPanelRef}
            data-guided-tour-step={guidedTourState.step + 1}
            data-guided-tour-side={guidedTourPosition?.side}
            data-positioned={guidedTourPosition ? "true" : undefined}
            style={guidedTourPosition ? { top: guidedTourPosition.top, left: guidedTourPosition.left } : undefined}
            role="region"
            aria-labelledby="guided-tour-title"
            aria-describedby="guided-tour-description"
          >
            <div className="guided-tour-heading">
              <span className="guided-tour-progress" role="status" aria-live="polite">
                {guidedTourControlsText.progress(guidedTourState.step)}
              </span>
              <button
                type="button"
                className="guided-tour-close"
                onClick={dismissGuidedTour}
                aria-label={guidedTourControlsText.close}
                title={guidedTourControlsText.close}
              >
                ×
              </button>
            </div>
            <div className="guided-tour-progress-track" aria-hidden="true"><span style={{ width: `${((guidedTourState.step + 1) / GUIDED_TOUR_STEP_COUNT) * 100}%` }} /></div>
            <h2 id="guided-tour-title">{guidedTourCopyText.title}</h2>
            <p id="guided-tour-description">{guidedTourCopyText.description}</p>
            {guidedTourCopyText.followUp && <p className="guided-tour-follow-up">{guidedTourCopyText.followUp}</p>}
            {guidedTourCopyText.exampleAction && (
              <button
                type="button"
                className="guided-tour-inline-action"
                onClick={() => {
                  if (guidedTourAcetonePreset) loadPreset(guidedTourAcetonePreset);
                  if (guidedTourState.step === 3) {
                    openReasoningHelpFromUserAction();
                  }
                }}
              >
                {guidedTourCopyText.exampleAction}
              </button>
            )}
            {guidedTourCopyText.action && (
              <button
                type="button"
                className="guided-tour-inline-action"
                onClick={() => {
                  if (guidedTourState.step === 3) {
                    openReasoningHelpFromUserAction();
                  } else if (guidedTourAcetonePreset) {
                    loadPreset(guidedTourAcetonePreset);
                  }
                }}
              >
                {guidedTourCopyText.action}
              </button>
            )}
            {guidedTourCopyText.exampleNote && <small className="guided-tour-example-note">{guidedTourCopyText.exampleNote}</small>}
            <div className="guided-tour-actions">
              <button type="button" className="guided-tour-skip" onClick={dismissGuidedTour}>
                {guidedTourControlsText.skip}
              </button>
              <div>
                <button
                  type="button"
                  className="guided-tour-previous"
                  onClick={() => dispatchGuidedTour({ type: "previous" })}
                  disabled={guidedTourState.step === 0}
                >
                  {guidedTourControlsText.previous}
                </button>
                <button type="button" className="guided-tour-next" onClick={advanceGuidedTour}>
                  {guidedTourState.step === GUIDED_TOUR_STEP_COUNT - 1
                    ? guidedTourControlsText.finish
                    : guidedTourControlsText.next}
                </button>
              </div>
            </div>
          </aside>
        </OverlayPortal>
      )}

      {historyOpen && (
        <OverlayPortal active={historyOpen}>
        <div className="history-overlay">
          <button
            className="history-scrim"
            onClick={() => setHistoryOpen(false)}
            aria-label={t("Cerrar historial")}
          />
          <aside
            className="history-drawer"
            role="dialog"
            aria-modal="true"
            aria-labelledby="history-title"
          >
            <div className="history-drawer-heading">
              <div>
                <p className="eyebrow">{t("Biblioteca personal")}</p>
                <h2 id="history-title">{t("Mi laboratorio químico")}</h2>
              </div>
              <button
                className="history-close"
                ref={historyCloseButtonRef}
                onClick={() => setHistoryOpen(false)}
                aria-label={t("Cerrar historial")}
              >
                ×
              </button>
            </div>

            <div className="library-tabs" role="tablist" aria-label={t("Secciones de mi laboratorio")}>
              <button
                className={librarySection === "history" ? "active" : ""}
                onClick={() => {
                  setLibrarySection("history");
                  setHistoryQuery("");
                  setHistoryTransferNotice(null);
                }}
                role="tab"
                aria-selected={librarySection === "history"}
              >
                <span aria-hidden="true">↺</span>
                <span>{t("Historial")}<small>{t("Automático")}</small></span>
                <strong>{historyEntries.length}</strong>
              </button>
              <button
                className={librarySection === "saved" ? "active" : ""}
                onClick={() => {
                  setLibrarySection("saved");
                  setHistoryQuery("");
                  setHistoryTransferNotice(null);
                }}
                role="tab"
                aria-selected={librarySection === "saved"}
              >
                <span aria-hidden="true">★</span>
                <span>{t("Guardados")}<small>{t("Elegidos por ti")}</small></span>
                <strong>{savedEntries.length}</strong>
              </button>
            </div>

            {librarySection === "history" ? (
              <div className="history-transfer-toolbar" aria-label={t("Exportar o borrar el historial químico")}>
                <button
                  onClick={exportHistoryLibrary}
                  disabled={!historyEntries.length || historyClearing}
                  title={historyEntries.length
                    ? t("Descargar el historial en un único documento")
                    : t("El historial todavía no contiene estructuras")}
                >
                  <span aria-hidden="true">↓</span>
                  {t("Exportar historial")}
                </button>
                <button
                  className="history-clear-all"
                  onClick={clearHistory}
                  disabled={!historyEntries.length || historyClearing || historySyncState === "saving"}
                  title={historyEntries.length
                    ? t("Borrar únicamente el historial; Guardados se conservará")
                    : t("El historial ya está vacío")}
                  aria-label={t("Borrar todo mi historial sin eliminar Guardados")}
                >
                  <span aria-hidden="true">⌫</span>
                  {historyClearing ? t("Borrando…") : t("Borrar historial")}
                </button>
              </div>
            ) : (
              <div className="history-transfer-toolbar" aria-label={t("Importar y exportar estructuras guardadas")}>
                <label className={historyImporting || !historyIdentity ? "disabled" : ""}>
                  <span aria-hidden="true">↑</span>
                  {historyImporting ? t("Importando…") : t("Importar .quimica")}
                  <input
                    type="file"
                    accept=".quimica,.json,application/json"
                    onChange={importChemistryDocument}
                    disabled={historyImporting || !historyIdentity}
                    aria-label={t("Importar documento químico a Guardados")}
                  />
                </label>
                <button
                  onClick={exportSavedLibrary}
                  disabled={!savedEntries.length}
                  title={savedEntries.length
                    ? t("Descargar todas las estructuras guardadas en un único documento")
                    : t("Añade una estructura a Guardados antes de exportar")}
                >
                  <span aria-hidden="true">↓</span>
                  {t("Exportar guardados")}
                </button>
              </div>
            )}

            {historyTransferNotice && (
              <div className={`history-transfer-notice transfer-${historyTransferNotice.kind}`} role="status">
                <span aria-hidden="true">{historyTransferNotice.kind === "success" ? "✓" : "!"}</span>
                <p>{localizedDynamicText(historyTransferNotice.message)}</p>
                <button
                  onClick={() => setHistoryTransferNotice(null)}
                  aria-label={t("Cerrar aviso de archivo")}
                >
                  ×
                </button>
              </div>
            )}

            {librarySection === "saved" ? (
              <div className="history-current-card">
                <MoleculeHistoryPreview molecule={molecule} />
                <div>
                  <span>{t("Estructura actual")}</span>
                  <strong>{localizedExportIupacName}</strong>
                  <small>{analysis.formula} · {localizedHistoryFamilyLabel}</small>
                </div>
                <button onClick={saveCurrentStructure} disabled={!historyIdentity || savedBusy}>
                  {savedBusy ? t("Guardando…") : t("Añadir a Guardados")}
                </button>
              </div>
            ) : (
              <div className={`history-sync history-sync-${historySyncState}`} role="status">
                <span aria-hidden="true" />
                <div>
                  <strong>{localizedDynamicText(historyMessage)}</strong>
                  <small>
                    {historyScope === "account"
                      ? t("El historial se recupera cuando vuelves con la misma cuenta.")
                      : t("El historial se recupera cuando vuelves desde este navegador.")}
                  </small>
                </div>
              </div>
            )}

            <label className="history-search">
              <span aria-hidden="true">⌕</span>
              <input
                type="search"
                value={historyQuery}
                onChange={(event) => setHistoryQuery(event.target.value)}
                placeholder={language === "en" ? `Search ${librarySection === "history" ? "history" : "Saved"}` : `Buscar en ${librarySection === "history" ? "el historial" : "Guardados"}`}
                aria-label={language === "en" ? `Search ${librarySection === "history" ? "my history" : "Saved"}` : `Buscar en ${librarySection === "history" ? "mi historial" : "Guardados"}`}
              />
              {historyQuery && (
                <button onClick={() => setHistoryQuery("")} aria-label={t("Limpiar búsqueda")}>×</button>
              )}
            </label>

            <div className="history-list-heading">
              <div>
                <strong>{librarySection === "history" ? t("Versiones recientes") : t("Estructuras guardadas")}</strong>
                <small>
                  {librarySection === "history"
                    ? t("Se guarda una versión única después de cada pausa.")
                    : t("Esta sección solo contiene lo que decides conservar.")}
                </small>
              </div>
              <span>{filteredLibraryEntries.length}</span>
            </div>

            <div className="history-list">
              {historySyncState === "loading" ? (
                <div className="history-empty">
                  <span className="history-loader" aria-hidden="true" />
                  <strong>{t("Cargando tus estructuras…")}</strong>
                </div>
              ) : filteredLibraryEntries.length ? (
                filteredLibraryEntries.map((entry) => (
                  <article className="history-item" key={entry.id}>
                    <button
                      className="history-item-open"
                      onClick={() => restoreLibraryEntry(entry, librarySection)}
                      aria-label={language === "en" ? `Open ${localizedIupac(entry.name)}` : `Abrir ${entry.name}`}
                    >
                      <MoleculeHistoryPreview molecule={entry.molecule} />
                      <span className="history-item-copy">
                        <strong>{localizedIupac(entry.name)}</strong>
                        <span>{entry.formula} · {language === "en" ? t(entry.family) : entry.family}</span>
                        <small>{formatHistoryDate(entry.updatedAt, language)} · {entry.atomCount} {entry.atomCount === 1 ? t("átomo") : t("átomos")}</small>
                      </span>
                    </button>
                    <div className="history-item-actions">
                      <button
                        className="history-download"
                        onClick={() => exportHistoryEntry(entry)}
                        aria-label={language === "en" ? `Download ${localizedIupac(entry.name)} as a chemistry document` : `Descargar ${entry.name} como documento químico`}
                        title={language === "en" ? "Download .quimica file" : "Descargar archivo .quimica"}
                      >
                        ↓
                      </button>
                      <button
                        className="history-delete"
                        onClick={() => librarySection === "history"
                          ? deleteHistoryEntry(entry)
                          : deleteSavedEntry(entry)}
                        aria-label={language === "en" ? `Remove ${localizedIupac(entry.name)} from ${librarySection === "history" ? "my history" : "Saved"}` : `Eliminar ${entry.name} de ${librarySection === "history" ? "mi historial" : "Guardados"}`}
                        title={librarySection === "history" ? t("Eliminar del historial") : t("Eliminar de Guardados")}
                      >
                        ×
                      </button>
                    </div>
                  </article>
                ))
              ) : (
                <div className="history-empty">
                  <span aria-hidden="true">⌬</span>
                  <strong>
                    {historyQuery
                      ? (language === "en" ? "No matches found" : "No encontramos coincidencias")
                      : librarySection === "history"
                        ? t("Tu historial comienza aquí")
                        : t("Todavía no tienes estructuras guardadas")}
                  </strong>
                  <p>
                    {historyQuery
                      ? t("Prueba con el nombre IUPAC, la fórmula o la familia del compuesto.")
                      : librarySection === "history"
                        ? t("Construye una molécula y aparecerán aquí sus versiones recientes.")
                        : t("Añade la estructura actual o importa un archivo .quimica para conservarlo aparte del historial.")}
                  </p>
                </div>
              )}
            </div>

            <p className="history-privacy-note">
              <span aria-hidden="true">✓</span>
              {t("Historial y Guardados permanecen separados y cada visitante ve únicamente sus propias estructuras.")}
            </p>
          </aside>
        </div>
        </OverlayPortal>
      )}

      {settingsOpen && (
        <OverlayPortal active={settingsOpen}>
        <div className="settings-overlay">
          <button
            className="settings-scrim"
            type="button"
            onClick={closeSettings}
            aria-label={t("Cerrar configuración")}
          />
          <aside
            className="settings-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="settings-title"
          >
            <div className="settings-panel-heading">
              <div>
                <p className="eyebrow">⚙ {t("Configuración")}</p>
                <h2 id="settings-title">{t("Configuración")}</h2>
              </div>
              <button
                type="button"
                className="settings-close"
                ref={settingsCloseButtonRef}
                onClick={closeSettings}
                aria-label={t("Cerrar configuración")}
              >
                ×
              </button>
            </div>

            <section className="settings-section" aria-labelledby="settings-options-title">
              <h3 id="settings-options-title">{t("Preferencias")}</h3>
              <label className="settings-toggle">
                <span>{t("Mostrar hidrógenos implícitos")}</span>
                <input
                  type="checkbox"
                  checked={showHydrogens}
                  onChange={(event) => setShowHydrogens(event.target.checked)}
                />
                <i aria-hidden="true" />
              </label>
              <label className={`settings-toggle ${!automaticNumberingAvailable ? "is-disabled" : ""}`}>
                <span>{t("Numerar carbonos")}</span>
                <input
                  type="checkbox"
                  checked={effectiveShowNumbering}
                  disabled={!automaticNumberingAvailable}
                  onChange={(event) => setShowNumbering(event.target.checked)}
                />
                <i aria-hidden="true" />
              </label>
              <label className="settings-toggle">
                <span>{t("Resaltar sustituyentes")}</span>
                <input
                  type="checkbox"
                  checked={highlightSubstituents}
                  onChange={(event) => {
                    const enabled = event.target.checked;
                    setHighlightSubstituents(enabled);
                    setNotice(
                      enabled
                        ? "Sustituyentes resaltados en amarillo para diferenciarlos de la cadena principal."
                        : "Color uniforme activado: cadena principal y sustituyentes comparten el mismo color.",
                    );
                  }}
                />
                <i aria-hidden="true" />
              </label>
              {analysis.steroidSystem?.numbering && (
                <label className="settings-toggle">
                  <span>{t("Mostrar etiquetas de anillos esteroideos")}</span>
                  <input type="checkbox" checked={showSteroidRingLabels} onChange={(event) => setShowSteroidRingLabels(event.target.checked)} />
                  <i aria-hidden="true" />
                </label>
              )}
              <div className="settings-scale-control" role="group" aria-label={t("Tamaño de numeración")}>
                <strong>{t("Tamaño de numeración")}</strong>
                <div className="settings-scale-actions">
                  <input type="range" min={MIN_NUMBERING_SCALE} max={MAX_NUMBERING_SCALE} step={NUMBERING_SCALE_STEP} value={numberingScale} disabled={!automaticNumberingAvailable} onChange={(event) => updateNumberingScale(Number(event.target.value))} aria-label={t("Tamaño de numeración")} />
                  <output aria-live="polite">{Math.round(numberingScale * 100)} %</output>
                  <button type="button" disabled={numberingScale === DEFAULT_NUMBERING_SCALE} onClick={() => updateNumberingScale(DEFAULT_NUMBERING_SCALE)}>{t("Restablecer")}</button>
                </div>
              </div>
              {viewMode === "skeletal" && (
                <div className="settings-scale-control" role="group" aria-label={t("Tamaño de grupos funcionales")}>
                  <strong>{t("Tamaño de grupos funcionales")}</strong>
                  <div className="settings-scale-actions">
                    <input type="range" min={MIN_FUNCTIONAL_GROUP_SCALE} max={MAX_FUNCTIONAL_GROUP_SCALE} step={FUNCTIONAL_GROUP_SCALE_STEP} value={functionalGroupScale} onChange={(event) => updateFunctionalGroupScale(Number(event.target.value))} aria-label={t("Tamaño de grupos funcionales")} />
                    <output aria-live="polite">{Math.round(functionalGroupScale * 100)} %</output>
                    <button type="button" disabled={functionalGroupScale === DEFAULT_FUNCTIONAL_GROUP_SCALE} onClick={() => updateFunctionalGroupScale(DEFAULT_FUNCTIONAL_GROUP_SCALE)}>{t("Restablecer")}</button>
                  </div>
                </div>
              )}
              {viewMode === "semi-developed" && (
                <div className="settings-scale-control" role="group" aria-label={t("Tamaño semidesarrollado")}>
                  <strong>{t("Tamaño semidesarrollado")}</strong>
                  <div className="settings-scale-actions">
                    <input
                      type="range"
                      min={SEMI_DEVELOPED_LABEL_SCALE_OPTIONS[0]}
                      max={SEMI_DEVELOPED_LABEL_SCALE_OPTIONS.at(-1)}
                      step={SEMI_DEVELOPED_LABEL_SCALE_STEP}
                      value={semiDevelopedLabelScale}
                      onChange={(event) => updateSemiDevelopedLabelScale(Number(event.target.value))}
                      aria-label={t("Tamaño semidesarrollado")}
                    />
                    <output aria-live="polite">{Math.round(semiDevelopedLabelScale * 100)} %</output>
                    <button
                      type="button"
                      disabled={semiDevelopedLabelScale === DEFAULT_SEMI_DEVELOPED_LABEL_SCALE}
                      onClick={() => updateSemiDevelopedLabelScale(DEFAULT_SEMI_DEVELOPED_LABEL_SCALE)}
                    >{t("Restablecer")}</button>
                  </div>
                </div>
              )}
              <label className="settings-toggle">
                <span>{t("Recordar estereoquímica")}</span>
                <input
                  type="checkbox"
                  checked={showStereochemistry}
                  onChange={(event) => setShowStereochemistry(event.target.checked)}
                />
                <i aria-hidden="true" />
              </label>
              <label className="settings-toggle">
                <span>{t("Mover paneles libremente")}</span>
                <input
                  type="checkbox"
                  checked={panelDraggingEnabled}
                  onChange={(event) => setPanelDraggingEnabled(event.target.checked)}
                />
                <i aria-hidden="true" />
              </label>
              <div className="settings-scale-control semi-developed-stereo-settings">
                <label htmlFor="semi-developed-stereo-display">{t("Etiquetas de estereoquímica")}</label>
                <select id="semi-developed-stereo-display" value={semiDevelopedStereoDisplay}
                  aria-describedby="semi-developed-stereo-help"
                  onChange={(event) => setSemiDevelopedStereoDisplay(normalizeSemiDevelopedStereoDisplay(event.target.value))}>
                  <option value="hidden">{t("Ocultar R/S y E/Z")}</option>
                  <option value="labels">{t("Mostrar R/S y E/Z")}</option>
                  <option value="rs">{t("Mostrar solo R/S")}</option>
                  <option value="ez">{t("Mostrar solo E/Z")}</option>
                </select>
                <small id="semi-developed-stereo-help">{t("Las etiquetas R/S y E/Z se ocultan en las vistas esquelética y semidesarrollada. Los enlaces estereoquímicos permanecen visibles.")}</small>
                <button type="button" disabled={semiDevelopedStereoDisplay === DEFAULT_SEMI_DEVELOPED_STEREO_DISPLAY}
                  onClick={() => setSemiDevelopedStereoDisplay(DEFAULT_SEMI_DEVELOPED_STEREO_DISPLAY)}>{t("Restablecer")}</button>
              </div>
              <div className="settings-scale-control" role="group" aria-label={t("Tamaño de badges R/S")}>
                <div>
                  <strong>{t("Tamaño de badges R/S")}</strong>
                  <small>{t("Ajusta el círculo y la letra de los centros tetraédricos")}</small>
                </div>
                <div className="settings-scale-actions">
                  <input
                    type="range"
                    min={MIN_TETRAHEDRAL_BADGE_SCALE}
                    max={MAX_TETRAHEDRAL_BADGE_SCALE}
                    step={TETRAHEDRAL_BADGE_SCALE_STEP}
                    value={tetrahedralBadgeScale}
                    onChange={(event) => updateTetrahedralBadgeScale(Number(event.target.value))}
                    aria-label={t("Tamaño de badges R/S")}
                  />
                  <output aria-live="polite">{Math.round(tetrahedralBadgeScale * 100)} %</output>
                  <button
                    type="button"
                    disabled={tetrahedralBadgeScale === DEFAULT_TETRAHEDRAL_BADGE_SCALE}
                    onClick={() => updateTetrahedralBadgeScale(DEFAULT_TETRAHEDRAL_BADGE_SCALE)}
                  >{t("Restablecer")}</button>
                </div>
              </div>
              <button
                className="settings-panel-reset"
                type="button"
                onClick={resetAllPanelPositions}
              >
                {t("Restablecer posición de paneles")}
              </button>
            </section>

            <section className="settings-section settings-accessibility" aria-labelledby="settings-accessibility-title">
              <h3 id="settings-accessibility-title">{t("Accesibilidad opcional")}</h3>
              <label className="settings-toggle">
                <span>{t("Lectores de pantalla avanzados")}</span>
                <input
                  type="checkbox"
                  checked={advancedScreenReaderEnabled}
                  onChange={(event) => setAdvancedScreenReaderEnabled(event.target.checked)}
                />
                <i aria-hidden="true" />
              </label>
              <label className="settings-toggle">
                <span>{t("Contraste alto AA")}</span>
                <input
                  type="checkbox"
                  checked={highContrastEnabled}
                  onChange={(event) => setHighContrastEnabled(event.target.checked)}
                />
                <i aria-hidden="true" />
              </label>
              <label className="settings-toggle">
                <span>{t("Texto ampliado")}</span>
                <input
                  type="checkbox"
                  checked={largeTextEnabled}
                  onChange={(event) => setLargeTextEnabled(event.target.checked)}
                />
                <i aria-hidden="true" />
              </label>
              <label className="settings-toggle">
                <span>{t("Patrón en enlaces dobles")}</span>
                <input
                  type="checkbox"
                  checked={doubleBondPatternEnabled}
                  onChange={(event) => setDoubleBondPatternEnabled(event.target.checked)}
                />
                <i aria-hidden="true" />
              </label>
              <label className="settings-toggle">
                <span>{t("Botones ampliados")}</span>
                <input
                  type="checkbox"
                  checked={largeTargetsEnabled}
                  onChange={(event) => setLargeTargetsEnabled(event.target.checked)}
                />
                <i aria-hidden="true" />
              </label>
              <label className="settings-toggle">
                <span>{t("Tipografía para dislexia")}</span>
                <input
                  type="checkbox"
                  checked={dyslexiaTypefaceEnabled}
                  onChange={(event) => setDyslexiaTypefaceEnabled(event.target.checked)}
                />
                <i aria-hidden="true" />
              </label>
              <label className="settings-toggle">
                <span>{t("Modo simplificado")}</span>
                <input
                  type="checkbox"
                  checked={simplifiedModeEnabled}
                  onChange={(event) => setSimplifiedModeEnabled(event.target.checked)}
                />
                <i aria-hidden="true" />
              </label>
              <label className="settings-toggle">
                <span>{t("Destacar interactivos")}</span>
                <input
                  type="checkbox"
                  checked={highlightInteractivesEnabled}
                  onChange={(event) => setHighlightInteractivesEnabled(event.target.checked)}
                />
                <i aria-hidden="true" />
              </label>
            </section>

            <section className="settings-section settings-shortcuts" aria-labelledby="settings-shortcuts-title">
              <h3 id="settings-shortcuts-title">{t("Atajos de teclado")}</h3>
              {([
                [["Ctrl", "Z"], "Deshacer"],
                [["Ctrl", "Y"], "Rehacer"],
                [["B"], "Benzene"],
                [["R"], "Ring"],
                [["M / E / P"], "Methyl / Ethyl / Propyl"],
                [["Ctrl", "S"], "Guardar"],
                [["Ctrl", "Shift", "S"], "Exportar"],
                [["Ctrl", "I"], "Importar"],
                [["Ctrl", "N"], "Nueva molécula"],
                [["Delete / Supr"], "Borrar"],
                [["Esc"], "Deseleccionar"],
                [["Ctrl", "1"], "Por nombre"],
                [["Ctrl", "2"], "SMILES"],
                [["Ctrl", "3"], "Semides."],
                [["Ctrl", "4"], "Esquelética"],
              ] satisfies [string[], string][]).map(([keys, label]) => (
                <div className="settings-shortcut" key={`${keys.join("-")}-${label}`}>
                  <span className="shortcut-keys">
                    {keys.map((key, index) => (
                      <span key={key}>
                        {index > 0 && <b aria-hidden="true">+</b>}
                        <kbd>{key}</kbd>
                      </span>
                    ))}
                  </span>
                  <span>{t(label)}</span>
                </div>
              ))}
            </section>
          </aside>
        </div>
        </OverlayPortal>
      )}

      {pngExportOpen && (
        <OverlayPortal active={pngExportOpen}>
        <div className="png-export-overlay">
          <button
            className="png-export-scrim"
            type="button"
            onClick={() => setPngExportOpen(false)}
            aria-label={t("Cerrar opciones de exportación de imagen")}
          />
          <section
            className="png-export-dialog"
            style={structureColorStyle}
            role="dialog"
            aria-modal="true"
            aria-labelledby="png-export-title"
          >
            <div className="png-export-heading">
              <div>
                <p className="eyebrow">{imageExportFormat.toUpperCase()}</p>
                <h2 id="png-export-title">{t("Exportar imagen")}</h2>
                <p>{t("Elige el formato, el tamaño, el fondo y el modo de color antes de descargar.")}</p>
              </div>
              <button
                type="button"
                className="png-export-close"
                ref={pngExportCloseButtonRef}
                onClick={() => setPngExportOpen(false)}
                aria-label={t("Cerrar opciones de exportación de imagen")}
              >
                ×
              </button>
            </div>

            <div
              className={`png-live-preview background-${pngBackgroundMode} color-${pngColorMode}`}
              style={exportColorStyle}
              aria-label={t("Vista previa de exportación")}
            >
              <div dangerouslySetInnerHTML={{ __html: pngPreviewMarkup }} />
            </div>

            <fieldset className="png-export-options">
              <legend>{t("Formato")}</legend>
              <div className="png-format-grid">
                {(["png", "svg"] as const).map((format) => (
                  <label key={format} className={imageExportFormat === format ? "is-selected" : ""}>
                    <input
                      type="radio"
                      name="image-export-format"
                      checked={imageExportFormat === format}
                      onChange={() => setImageExportFormat(format)}
                    />
                    <strong>{format.toUpperCase()}</strong>
                    <span>{t(format === "png" ? "Imagen por píxeles" : "Vector escalable")}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset className="png-export-options png-selection-options">
              <legend>{t("Selección activa")}</legend>
              <label className={pngIncludeSelection ? "is-selected" : ""}>
                <input
                  type="checkbox"
                  checked={pngIncludeSelection}
                  disabled={selectedId === null}
                  onChange={(event) => {
                    const includeSelection = event.target.checked;
                    setPngIncludeSelection(includeSelection);
                    updatePngPreview(includeSelection, pngBackgroundMode, pngColorMode, exportColors);
                  }}
                />
                <span className="png-selection-check" aria-hidden="true">{pngIncludeSelection ? "✓" : ""}</span>
                <span>
                  <strong>{t("Exportar con el átomo o grupo seleccionado")}</strong>
                  <small>{selectedId === null
                    ? t("No hay una selección activa en el canvas.")
                    : t("Desmárcalo para ocultar el halo de selección en la imagen.")}</small>
                </span>
              </label>
            </fieldset>

            {imageExportFormat === "png" && (
              <fieldset className="png-export-options">
                <legend>{t("Tamaño PNG")}</legend>
                <div className="png-resolution-grid">
                  {([1, 2, 4] as const).map((scale) => (
                    <label key={scale} className={!pngUsingCustomSize && pngExportScale === scale ? "is-selected" : ""}>
                      <input
                        type="radio"
                        name="png-resolution"
                        checked={!pngUsingCustomSize && pngExportScale === scale}
                        onChange={() => applyPngResolutionPreset(scale)}
                      />
                      <strong>{scale}×</strong>
                      <span>{t(scale === 1 ? "Estándar" : scale === 2 ? "Alta" : "Máxima")}</span>
                    </label>
                  ))}
                </div>
                <div className="png-manual-size">
                  <div className="png-dimension-inputs">
                    <label>
                      <span>{t("Ancho")}</span>
                      <span className="png-pixel-input">
                        <input
                          id="png-export-width"
                          type="number"
                          min={MIN_EXPORT_PIXELS}
                          max={MAX_EXPORT_PIXELS}
                          step="1"
                          inputMode="numeric"
                          value={pngExportWidth}
                          onChange={(event) => updateManualPngDimension("width", event.target.value)}
                          onBlur={() => commitManualPngDimension("width")}
                          aria-label={t("Ancho del PNG en píxeles")}
                        />
                        <small>px</small>
                      </span>
                    </label>
                    <span aria-hidden="true">×</span>
                    <label>
                      <span>{t("Alto")}</span>
                      <span className="png-pixel-input">
                        <input
                          id="png-export-height"
                          type="number"
                          min={MIN_EXPORT_PIXELS}
                          max={MAX_EXPORT_PIXELS}
                          step="1"
                          inputMode="numeric"
                          value={pngExportHeight}
                          onChange={(event) => updateManualPngDimension("height", event.target.value)}
                          onBlur={() => commitManualPngDimension("height")}
                          aria-label={t("Alto del PNG en píxeles")}
                        />
                        <small>px</small>
                      </span>
                    </label>
                  </div>
                  <label className="png-aspect-lock">
                    <input
                      type="checkbox"
                      checked={pngLockAspectRatio}
                      onChange={(event) => setPngLockAspectRatio(event.target.checked)}
                    />
                    <span>{t("Mantener proporción")}</span>
                  </label>
                  <p>{t("Puedes escribir un tamaño exacto entre 200 y 8000 píxeles.")}</p>
                </div>
              </fieldset>
            )}

            <fieldset className="png-export-options">
              <legend>{t("Fondo")}</legend>
              <div className="png-background-grid">
                {([
                  ["canvas", "Con fondo", "Usa el color del canvas actual."],
                  ["transparent", "Sin fondo", "Conserva la transparencia del archivo."],
                ] as const).map(([mode, label, detail]) => (
                  <label key={mode} className={pngBackgroundMode === mode ? "is-selected" : ""}>
                    <input
                      type="radio"
                      name="png-background"
                      checked={pngBackgroundMode === mode}
                      onChange={() => {
                        setPngBackgroundMode(mode);
                        updatePngPreview(pngIncludeSelection, mode, pngColorMode, exportColors);
                      }}
                    />
                    <span className={`png-background-swatch ${mode}`} aria-hidden="true" />
                    <span><strong>{t(label)}</strong><small>{t(detail)}</small></span>
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset className="png-export-options">
              <legend>{t("Modo de color")}</legend>
              <div className="png-color-mode-grid">
                {([
                  ["color", "Color", "Permite elegir colores para la imagen exportada."],
                  ["grayscale", "Escala de grises", "Convierte la imagen a grises para imprimir."],
                  ["monochrome", "Blanco y negro", "Usa alto contraste para fotocopias e impresoras."],
                ] as const).map(([mode, label, detail]) => (
                  <label key={mode} className={pngColorMode === mode ? "is-selected" : ""}>
                    <input
                      type="radio"
                      name="png-color-mode"
                      checked={pngColorMode === mode}
                      onChange={() => {
                        setPngColorMode(mode);
                        updatePngPreview(pngIncludeSelection, pngBackgroundMode, mode, exportColors);
                      }}
                    />
                    <span className={`png-color-mode-swatch ${mode}`} aria-hidden="true" />
                    <span><strong>{t(label)}</strong><small>{t(detail)}</small></span>
                  </label>
                ))}
              </div>
            </fieldset>

            {pngColorMode === "color" && (
              <fieldset className="png-export-options png-export-color-controls" style={exportColorStyle}>
                <legend>{t("Colores de exportación")}</legend>
                <p>{t("Estos colores se aplican solo al archivo exportado.")}</p>
                <div className="structure-color-controls">
                  {([
                    ["main", "Cadena principal", "main-key"],
                    ["functional", "Grupo funcional", "functional-key"],
                    ["substituent", "Sustituyentes", "branch-key"],
                  ] as const).map(([key, label, swatchClass]) => (
                    <label key={key}>
                      <span><i className={swatchClass} aria-hidden="true" />{t(label)}</span>
                      <input
                        type="color"
                        value={exportColors[key]}
                        onChange={(event) => {
                          const palette = { ...exportColors, [key]: event.target.value };
                          setExportColors(palette);
                          updatePngPreview(pngIncludeSelection, pngBackgroundMode, pngColorMode, palette);
                        }}
                        aria-label={t(`Elegir color de ${label.toLowerCase()}`)}
                      />
                    </label>
                  ))}
                </div>
                <button
                  type="button"
                  className="reset-structure-colors"
                  onClick={() => {
                    const palette = {
                      main: DEFAULT_STRUCTURE_COLORS.main,
                      functional: DEFAULT_STRUCTURE_COLORS.functional,
                      substituent: DEFAULT_STRUCTURE_COLORS.branch,
                    };
                    setExportColors(palette);
                    updatePngPreview(pngIncludeSelection, pngBackgroundMode, pngColorMode, palette);
                  }}
                >
                  {t("Restaurar colores")}
                </button>
              </fieldset>
            )}

            <div className="png-export-actions">
              <button type="button" className="png-export-cancel" onClick={() => setPngExportOpen(false)}>
                {t("Cancelar")}
              </button>
              <button type="button" className="png-export-download" onClick={exportCanvasImage}>
                <span aria-hidden="true">↓</span>
                {t(imageExportFormat === "png" ? "Descargar PNG" : "Descargar SVG")}
              </button>
            </div>
          </section>
        </div>
        </OverlayPortal>
      )}

      <div className="workspace-grid" ref={workspaceGridRef}>
        {!practiceOpen && editorView}

        <div className="information-column">
        <section className="intro-strip" aria-label={t("Instrucciones breves")}>
          <div><span className="step-number">01</span><p><strong>{t("Selecciona")}</strong> {t("un carbono")}</p></div>
          <div><span className="step-number">02</span><p><strong>{t("Añade")}</strong> {t("C, enlaces y grupos funcionales")}</p></div>
          <div><span className="step-number">03</span><p><strong>{t("Analiza")}</strong> {t("el nombre IUPAC")}</p></div>
        </section>
        <div className="construction-context-slot" ref={toolPanelSlotRef} />
        <aside
          id="analysis-panel"
          className={`analysis-card movable-panel ${isPristineInitialMolecule ? "is-pristine" : ""} ${panelDraggingEnabled ? "" : "is-drag-disabled"} ${raisedPanelId === "analysis-panel" ? "is-raised" : ""} ${draggingPanelId === "analysis-panel" ? "is-dragging" : ""}`}
          data-guided-tour-anchor={showGuidedTour && guidedTourTarget === "reasoning" && activeLocalNameUnavailable ? "reasoning" : undefined}
          data-guided-tour-target={showGuidedTour && guidedTourTarget === "reasoning" && activeLocalNameUnavailable ? "active" : undefined}
          style={panelStyle("analysis-panel")}
        >
          <div className="analysis-utility-bar" aria-label={t("Preferencias")}>
            <button
              className="personal-history-control"
              onClick={() => {
                setLibrarySection("history");
                setHistoryQuery("");
                setHistoryOpen(true);
              }}
              aria-label={language === "en" ? `Open my history. ${historyEntries.length} recent versions` : `Abrir mi historial. ${historyEntries.length} versiones recientes`}
              aria-haspopup="dialog"
            >
              <span className="personal-history-icon" aria-hidden="true">↺</span>
              <span className="personal-history-copy">
                {t("Historial")}
                <small>{historySyncState === "saving" ? t("Guardando…") : t("Siempre disponible")}</small>
              </span>
              <strong>{historyEntries.length}</strong>
            </button>
            <button
              className="personal-history-control personal-saved-control"
              onClick={() => {
                setLibrarySection("saved");
                setHistoryQuery("");
                setHistoryOpen(true);
              }}
              aria-label={language === "en" ? `Open Saved. ${savedEntries.length} selected structures` : `Abrir Guardados. ${savedEntries.length} estructuras elegidas`}
              aria-haspopup="dialog"
            >
              <span className="personal-history-icon" aria-hidden="true">★</span>
              <span className="personal-history-copy">
                {t("Guardados")}
                <small>{t("Elegidos por ti")}</small>
              </span>
              <strong>{savedEntries.length}</strong>
            </button>
            <div className="language-switch" role="group" aria-label={language === "en" ? "Language" : "Idioma"}>
              <button type="button" className={language === "es" ? "active" : ""} aria-pressed={language === "es"} onClick={() => setLanguage("es")} aria-label="Español" title="Español">
                <svg className="language-flag" viewBox="0 0 24 16" aria-hidden="true" focusable="false">
                  <path fill="#aa151b" d="M0 0h24v16H0z" />
                  <path fill="#f1bf00" d="M0 4h24v8H0z" />
                  <path fill="#aa151b" d="M6 6h3v4H6z" />
                  <path fill="#fff" d="M6 6h1.5v2H6z" />
                  <path fill="#aa151b" d="M5.5 5h4v1h-4zM5 7h.5v3H5zM9.5 7h.5v3h-.5z" />
                </svg>
              </button>
              <button type="button" className={language === "en" ? "active" : ""} aria-pressed={language === "en"} onClick={() => setLanguage("en")} aria-label="English" title="English">
                <svg className="language-flag" viewBox="0 0 24 16" aria-hidden="true" focusable="false">
                  <path fill="#012169" d="M0 0h24v16H0z" />
                  <path stroke="#fff" strokeWidth="4" d="m0 0 24 16M24 0 0 16" />
                  <path stroke="#c8102e" strokeWidth="1.5" d="m0 0 12 8m0 0L24 0M0 16l12-8m0 0 12 8" />
                  <path stroke="#fff" strokeWidth="6" d="M12 0v16M0 8h24" />
                  <path stroke="#c8102e" strokeWidth="3" d="M12 0v16M0 8h24" />
                </svg>
              </button>
            </div>
            <button
              type="button"
              className="settings-control sound-control"
              aria-label={t("Efectos de sonido")}
              aria-pressed={soundEnabled}
              title={`${t("Efectos de sonido")} — ${t(soundEnabled ? "Activados" : "Desactivados")}`}
              onClick={() => {
                const enabled = !soundEnabled;
                setSoundEnabled(enabled);
                setSoundPreference(enabled);
                try { writeSoundEnabled(enabled, window.localStorage); } catch { /* Storage can be blocked. */ }
              }}
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
                <path d="M4 9v6h4l5 4V5L8 9H4z" />
                {soundEnabled ? <path d="M16 9a4 4 0 0 1 0 6m2.5-8.5a8 8 0 0 1 0 11" /> : <path d="m17 9 5 6m0-6-5 6" />}
              </svg>
            </button>
            <button
              className="theme-control"
              onClick={cycleTheme}
              aria-label={language === "en" ? `Theme ${themeModeLabel}. Change color mode` : `Tema ${themeModeLabel}. Cambiar modo de color`}
              title={t("Alternar entre automático, claro y oscuro")}
            >
              <span className="theme-icon" aria-hidden="true">{isDarkTheme ? "☾" : "☀"}</span>
              <span>{t("Tema")} <strong>{themeModeLabel}</strong></span>
            </button>
            <button
              type="button"
              className="settings-control"
              ref={settingsTriggerButtonRef}
              data-guided-tour-anchor={showGuidedTour && guidedTourTarget === "settings" ? "settings" : undefined}
              data-guided-tour-target={showGuidedTour && guidedTourTarget === "settings" ? "active" : undefined}
              onClick={() => {
                setHistoryOpen(false);
                dispatchGuidedTour({
                  type: "settings-opened",
                  fromGuidedStep: guidedTourState.open && guidedTourState.step === 5,
                });
                setSettingsOpen(true);
              }}
              aria-label={t("Abrir configuración")}
              aria-expanded={settingsOpen}
              aria-haspopup="dialog"
              title={t("Configuración")}
            >
              <span aria-hidden="true">⚙</span>
            </button>
            <div className="scope-pill">
              <span className="status-dot" />
              {t("Hidrocarburos · grupos funcionales")}
            </div>
          </div>
          {isPristineInitialMolecule && (
            <div className="pristine-work-prompt" role="status">
              {language === "en" ? "Start building a molecule" : "Empieza a construir una molécula"}
            </div>
          )}
          <div
            className="analysis-heading panel-drag-handle"
            onPointerDown={(event) => beginPanelDrag("analysis-panel", event)}
            onPointerMove={(event) => movePanelDrag("analysis-panel", event)}
            onPointerUp={(event) => endPanelDrag("analysis-panel", event)}
            onPointerCancel={(event) => endPanelDrag("analysis-panel", event)}
            onDoubleClick={(event) => resetPanelPosition("analysis-panel", event)}
          >
            <div>
              <p className="eyebrow">{t("Análisis en tiempo real")}</p>
              <h2>{language === "en" ? "Molecular analysis" : "Análisis molecular"}</h2>
            </div>
            <div className="panel-heading-end">
              <div className="analysis-status">
              <span className="valid-badge">{t("Estructura válida")}</span>
              {!simplifiedModeEnabled && (
                <button
                  className={`stereochemistry-toggle ${showStereochemistry && stereochemistryControlsAvailable ? "is-active" : ""}`}
                  type="button"
                  role="switch"
                  aria-checked={showStereochemistry && stereochemistryControlsAvailable}
                  disabled={!stereochemistryControlsAvailable}
                  title={stereochemistryControlsAvailable
                    ? t("Mostrar descriptores E/Z")
                    : t("No hay centros E/Z o R/S definidos en esta estructura")}
                  onClick={() => setShowStereochemistry((visible) => !visible)}
                >
                  <span aria-hidden="true" />
                  {t("Estereoquímica")}
                </button>
              )}
              </div>
              <span className="drag-indicator" title={t("Arrastrar panel")} aria-hidden="true">⠿</span>
            </div>
          </div>

          {analysis.functionalGroups.length > 0 && (
            <div className="functional-detection" aria-label={t("Grupos funcionales detectados")}>
              <span>{t("Detectados")}</span>
              <div>
                {[...new Map(analysis.functionalGroups.map((group) => [group.label, group])).values()]
                  .map((group) => (
                    <strong key={group.label}>{t(group.label)}</strong>
                  ))}
              </div>
            </div>
          )}

          {analysis.ringSystem && (
            <div className="functional-detection ring-system-detection" aria-label={t("Sistema de anillos detectado")}>
              <span>{t("Anillos")}</span>
              <div>
                <strong><ChemicalNotationText value={(analysis.steroidSystem?.constitutionNameEs
                  || analysis.ringSystem?.startsWith("Núcleo de gonano reconocido"))
                  ? steroidStereochemistryStatus(molecule, language === "en" ? "en" : "es")
                  : localizedDynamicText(analysis.ringSystem)} /></strong>
                {analysis.commonName && <strong>{t("Nombre tradicional")}: {analysis.commonName}</strong>}
              </div>
            </div>
          )}

          <div className="formula-row">
            <div className="analysis-formula">
              <span>{t("Fórmula molecular")}</span>
              <strong>{analysis.formula}</strong>
            </div>
            <div className="analysis-carbons">
              <span>{t("Carbonos totales")}</span>
              <strong>{carbonCount}</strong>
            </div>
            <div className="analysis-group">
              <span>{t("Grupo principal")}</span>
              <strong>{principalGroupLabel ? t(principalGroupLabel) : "—"}</strong>
            </div>
          </div>

          {shouldShowExternalInfo(showIupacName, compoundContextLoading, currentCompoundContext) && (
            <section
              id="external-info-card"
              className={`real-world-context external-info-card ${externalInfoCollapsed ? "is-collapsed" : ""}`}
              aria-live="polite"
            >
              <div className="external-info-header">
                <div>
                  <span className="info-eyebrow">
                    {externalInfoSource === "wikipedia"
                      ? currentCompoundContext?.wikipedia?.language === "en" && language === "es"
                        ? "🌍 Wikipedia — English"
                        : `🌍 ${t("En el mundo real")}`
                      : `⚗ ${t("Datos químicos")}`}
                  </span>
                  <h3>
                    {externalInfoSource === "wikipedia"
                      ? currentCompoundContext?.wikipedia?.title ?? localizedCanonicalIupacName
                      : currentCompoundContext?.pubchem?.title ?? localizedCanonicalIupacName}
                  </h3>
                </div>
                <div className="external-info-actions">
                  {(currentCompoundContext?.pubchem || currentCompoundContext?.wikipedia) && <button
                    className="source-toggle"
                    type="button"
                    onClick={() => {
                      externalSourceManuallySelectedRef.current = true;
                      setExternalInfoSource((source) => source === "wikipedia" ? "pubchem" : "wikipedia");
                    }}
                    title={t("Cambiar fuente")}
                    aria-label={t("Cambiar fuente")}
                  >
                    {externalInfoSource === "wikipedia" ? "Wikipedia ↔" : "PubChem ↔"}
                  </button>}
                  <button
                    className="info-visibility"
                    type="button"
                    onClick={() => setExternalInfoCollapsed((collapsed) => !collapsed)}
                    title={externalInfoCollapsed ? t("Mostrar información externa") : t("Ocultar información externa")}
                    aria-label={externalInfoCollapsed ? t("Mostrar información externa") : t("Ocultar información externa")}
                    aria-expanded={!externalInfoCollapsed}
                  >
                    {externalInfoCollapsed ? "+" : "−"}
                  </button>
                </div>
              </div>

              <div className="external-info-content">
                {!compoundContextLoading && externalUnavailableReason ? (
                  <>
                    <p className="external-info-empty">
                      {externalUnavailableReason === "temporary"
                        ? t("No se pudo recuperar información externa verificada en este momento.")
                        : t("No se encontró información externa verificada para esta estructura.")}
                    </p>
                    {externalUnavailableReason === "temporary" && (
                      <button className="source-toggle external-info-retry" type="button" onClick={() => {
                        setCompoundContextLoadingKey(compoundContextKey);
                        setCompoundContextRetryToken((token) => token + 1);
                      }}>
                        {t("Reintentar")}
                      </button>
                    )}
                  </>
                ) : externalInfoSource === "wikipedia" ? (
                  currentCompoundContext?.wikipedia ? (
                    <>
                      <p lang={currentCompoundContext.wikipedia.language === "en" ? "en" : undefined}>
                        {currentCompoundContext.wikipedia.summary}
                      </p>
                      {currentCompoundContext.wikipedia.summaryAdapted && (
                        <small className="external-info-adaptation-note">{t("Extracto adaptado con datos estructurales verificados.")}</small>
                      )}
                    </>
                  ) : compoundContextLoading ? (
                    <p className="real-world-loading">{t("Buscando contexto…")}</p>
                  ) : (
                    <p className="external-info-empty">{t("No hay información de Wikipedia aprobada para este compuesto.")}</p>
                  )
                ) : currentCompoundContext?.pubchem ? (
                  <>
                    {currentCompoundContext.pubchem.molecularFormula && (
                      <div className="pubchem-formula">
                        {formatPubChemFormula(currentCompoundContext.pubchem.molecularFormula)}
                      </div>
                    )}
                    <div className="pubchem-grid">
                      <span className="pubchem-label">CID</span>
                      <span className="pubchem-value">{currentCompoundContext.pubchem.cid}</span>
                      {currentCompoundContext.pubchem.molecularWeight !== undefined && (
                        <>
                          <span className="pubchem-label">{t("Masa molar")}</span>
                          <span className="pubchem-value">
                            {new Intl.NumberFormat(language === "es" ? "es-ES" : "en-US", { maximumFractionDigits: 3 }).format(currentCompoundContext.pubchem.molecularWeight)} g/mol
                          </span>
                        </>
                      )}
                      {currentCompoundContext.pubchem.title && (
                        <>
                          <span className="pubchem-label">{t("Nombre IUPAC")}</span>
                          <span className="pubchem-value">{currentCompoundContext.pubchem.title}</span>
                        </>
                      )}
                      {currentCompoundContext.pubchem.recordTitle
                        && normalizeNomenclatureDisplayName(currentCompoundContext.pubchem.recordTitle)
                          !== normalizeNomenclatureDisplayName(currentCompoundContext.pubchem.title) && (
                        <>
                          <span className="pubchem-label">{language === "en" ? "Original PubChem record title" : "Título original del registro PubChem"}</span>
                          <span className="pubchem-value">{currentCompoundContext.pubchem.recordTitle}</span>
                        </>
                      )}
                      {currentCompoundContext.pubchem.smiles && (
                        <>
                          <span className="pubchem-label">SMILES</span>
                          <span className="pubchem-value">{currentCompoundContext.pubchem.smiles}</span>
                        </>
                      )}
                      {currentCompoundContext.pubchem.inchiKey && (
                        <>
                          <span className="pubchem-label">InChIKey</span>
                          <span className="pubchem-value">{currentCompoundContext.pubchem.inchiKey}</span>
                        </>
                      )}
                      {currentCompoundContext.pubchem.xlogp !== undefined && (
                        <>
                          <span className="pubchem-label">XLogP</span>
                          <span className="pubchem-value">{currentCompoundContext.pubchem.xlogp}</span>
                        </>
                      )}
                      {currentCompoundContext.pubchem.hBondDonorCount !== undefined && (
                        <>
                          <span className="pubchem-label">{t("Donadores H")}</span>
                          <span className="pubchem-value">{currentCompoundContext.pubchem.hBondDonorCount}</span>
                        </>
                      )}
                      {currentCompoundContext.pubchem.hBondAcceptorCount !== undefined && (
                        <>
                          <span className="pubchem-label">{t("Aceptores H")}</span>
                          <span className="pubchem-value">{currentCompoundContext.pubchem.hBondAcceptorCount}</span>
                        </>
                      )}
                      {currentCompoundContext.pubchem.rotatableBondCount !== undefined && (
                        <>
                          <span className="pubchem-label">{t("Enlaces rotables")}</span>
                          <span className="pubchem-value">{currentCompoundContext.pubchem.rotatableBondCount}</span>
                        </>
                      )}
                    </div>
                  </>
                ) : compoundContextLoading ? (
                  <p className="real-world-loading">{t("Cargando datos de PubChem…")}</p>
                ) : (
                  <p className="external-info-empty">{t("No hay datos estructurados validados de PubChem para esta estructura.")}</p>
                )}
              </div>

              {!externalInfoCollapsed && externalInfoSource === "wikipedia" && currentCompoundContext?.wikipedia && (
                <a className="external-info-link" href={currentCompoundContext.wikipedia.url} target="_blank" rel="noopener noreferrer">
                  {t("Saber más")} <span aria-hidden="true">↗</span>
                </a>
              )}
              {!externalInfoCollapsed && externalInfoSource === "pubchem" && currentCompoundContext?.pubchem && (
                <a className="external-info-link" href={currentCompoundContext.pubchem.url} target="_blank" rel="noopener noreferrer">
                  {t("Ver ficha en PubChem")} <span aria-hidden="true">↗</span>
                </a>
              )}
            </section>
          )}

          <div
            className={`reasoning-section ${reasoningHelpVisible ? "expanded" : "collapsed"}`}
          >
            <div
              className="reasoning-heading"
              data-guided-tour-anchor={showGuidedTour && guidedTourTarget === "reasoning" ? "reasoning" : undefined}
              data-guided-tour-target={showGuidedTour && guidedTourTarget === "reasoning" ? "active" : undefined}
            >
              <div>
                <h3>{t("Cómo se obtiene")}</h3>
                <span>{reasoningHelpVisible ? t("Prioridades que aplican") : t("Modo examen")}</span>
              </div>
              <button
                type="button"
                className="reasoning-visibility-button"
                aria-label={reasoningHelpVisible ? t("Ocultar ayuda de nomenclatura") : t("Mostrar ayuda de nomenclatura")}
                aria-expanded={reasoningHelpVisible}
                aria-controls="iupac-reasoning-content"
                onClick={() => {
                  const opening = !reasoningHelpVisible;
                  if (!opening) clearReasoningVisual();
                  setShowReasoningHelp(!reasoningHelpVisible);
                  setReasoningPeekOpen(false);
                  if (opening && guidedTourState.open && guidedTourState.step === 3) {
                    dispatchGuidedTour({ type: "reasoning-opened" });
                  }
                  setNotice(
                    reasoningHelpVisible
                      ? "Ayuda de nomenclatura oculta: modo examen activado."
                      : "Ayuda de nomenclatura visible nuevamente.",
                  );
                }}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M2.7 12s3.4-5.2 9.3-5.2 9.3 5.2 9.3 5.2-3.4 5.2-9.3 5.2S2.7 12 2.7 12Z" />
                  <circle cx="12" cy="12" r="2.7" />
                  {!reasoningHelpVisible && <path className="eye-slash" d="m4 4 16 16" />}
                </svg>
                <span>{reasoningHelpVisible ? t("Ocultar ayuda") : t("Mostrar ayuda")}</span>
              </button>
            </div>

            <div className="reasoning-collapse" aria-hidden={!reasoningHelpVisible} inert={!reasoningHelpVisible}>
              <div id="iupac-reasoning-content" data-reasoning-visual-ready={reasoningInteractionEnabled}
                data-reasoning-context-ready={!compoundContextKey || Boolean(currentCompoundContext && !compoundContextLoading)}
                data-derivation-support={validatedDerivation ? "FULL" : structuralPriorityReasoning || functionalizedLocalReasoning ? "PARTIAL" : undefined}
                data-derivation-route={fullPriorityReasoning?"reconciled":structuralPriorityReasoning?"structural":"local"}
                data-pedagogical-support={fullPriorityReasoning?"FULL":reasoningUnsupported&&!structuralPriorityReasoning?"UNSUPPORTED":"PARTIAL"}
                data-pedagogical-coverage={fullPriorityReasoning?.coverage ? JSON.stringify({ ...fullPriorityReasoning.coverage,
                  activeConvention: activeNomenclatureConvention,
                  nameSource: activeNomenclatureConvention !== "current" ? "local-legacy-profile"
                    : verifiedSystematicPresentation?.localized ? "verified-localized-presentation"
                    : pubChemIupacName && activeChemicalName === pubChemIupacName ? "PubChem"
                    : verifiedSystematicPresentation?.name === activeChemicalName ? "verified-systematic-presentation"
                    : externalNameSource ? "external-name-presentation" : "local-nomenclature" }) : undefined}
                data-pedagogical-coverage-status={fullPriorityReasoning?.coverage?.coverage
                  ?? (!validatedDerivation && localizedReasoningSteps.length ? "unverified" : undefined)}>
                {validatedDerivation && <p className="reasoning-validated-name"><strong>{activeChemicalName}</strong></p>}
                {validatedDerivation?.evidence?.numbering.comparison === 0
                  && ["retained-aromatic", "aromatic-ester"].includes(validatedDerivation.evidence.construction)
                  && <p role="note">{language === "en"
                    ? "Equivalent ring orientations are possible; interchangeable positions are not assigned to individual atoms."
                    : "Hay orientaciones equivalentes del anillo; las posiciones intercambiables no se asignan a átomos individuales."}</p>}
                {language === "es" && activeNomenclatureConvention === "current"
                  && verifiedSystematicPresentation && !verifiedSystematicPresentation.localized
                  && displayedIupacName === verifiedSystematicPresentation.name
                  && <p role="note">Nombre sistemático verificado en inglés; no hay una localización española validada para esta construcción.</p>}
                {structuralPriorityReasoning?.steps.length === 0 && <p>{language === "en"
                  ? "No structural feature can be explained from this molecule yet."
                  : "Aún no se puede explicar ningún rasgo de esta molécula."}</p>}
                {(() => {
                  const renderStep = (step: typeof orderedReasoningSteps[number], stepIndex: number) => {
                    const stepActive = reasoningVisualTarget?.stepNumber === step.number && !reasoningVisualTarget.fragmentId;
                    const fragmentId = reasoningVisualTarget?.fragmentId;
                    const selectedFragmentId = fragmentId ? step.controlAliases?.[fragmentId] ?? fragmentId : undefined;
                    const alternatives = meaningfulParentAlternatives(step.parentComparison,molecule);
                    const renderFragments = (fragment: ReasoningNameFragment) => <ReasoningNameFragmentView
                      fragment={fragment} stepNumber={step.number} language={language} activeName={displayedIupacName}
                      visualTargets={step.fragmentTargets} selectedSemanticId={selectedUnsaturationSemanticId}
                      selectedFragmentId={selectedFragmentId} onActivateTarget={activateReasoningCanvasReference} />;
                    const chemical = <>
                      {step.chemicalExplanation && <p><ChemicalNotationText value={step.chemicalExplanation} /></p>}
                      {step.chemicalFragments && renderFragments(step.chemicalFragments)}
                      <ReasoningParentAlternatives number={step.number} language={language} alternatives={alternatives}
                        onActivate={activateReasoningCanvasReference} activeId={fragmentId} />
                    </>;
                    const hasChemical = Boolean(step.chemicalExplanation || step.chemicalFragments || alternatives.length);
                    return <li key={step.number} id={`iupac-reasoning-step-${step.number}`}
                      className={activeReasoningStep === step.number ? "reasoning-step-target" : undefined}
                      data-reasoning-purpose={step.purpose}
                      data-reasoning-role={step.semanticRole}
                      data-pedagogical-decisions={JSON.stringify(step.decisionIds ?? [])}
                      data-name-component={step.source === "FULL" && step.componentIds.length === 1 ? step.componentIds[0] : undefined}
                      data-structural-kind={step.componentKind}>
                      <ReasoningStepNumber number={step.number} visibleNumber={stepIndex+1}
                        evidence={step.purpose === "chemical-evidence"} title={step.title} language={language}
                        target={step.target} active={stepActive} onActivate={activateReasoningCanvasReference} />
                      <div>
                        <strong>{step.title}</strong>
                        {step.alphabeticalOrder
                          ? <ReasoningAlphabeticalContent presentation={step.alphabeticalOrder} />
                          : <p><ChemicalNotationText value={step.explanation} /></p>}
                        {validatedDerivation?.evidence?.construction==="fused-testosterone-stereo" && !step.decisionIds?.includes("steroid.common-identity")
                          ? <TestosteroneReasoningControls step={step} language={language} activeName={displayedIupacName}
                              visualTarget={step.fragmentTargets} selectedFragmentId={reasoningVisualTarget?.fragmentId}
                              onActivateTarget={activateReasoningCanvasReference} />
                          : <>
                              {step.fragments && renderFragments(step.fragments)}
                              {hasChemical && (step.purpose === "chemical-evidence" ? chemical
                                : <ChemicalJustification language={language}>{chemical}</ChemicalJustification>)}
                              <PedagogicalRationale step={step} language={language} steroid={Boolean(validatedDerivation?.evidence?.steroidPedagogy)} />
                            </>}
                        {step.source === "FULL" && branchCountingGuides.filter(guide => step.componentIds.includes(guide.componentId)
                          || Boolean(guide.equivalenceGroup && step.componentIds.includes(guide.equivalenceGroup))).map((guide, index) => {
                          const fragmentId = `branch-count:${guide.componentId}`;
                          return <button type="button" key={guide.componentId} data-branch-count={guide.componentId}
                            aria-pressed={reasoningVisualTarget?.fragmentId === fragmentId}
                            onClick={() => activateReasoningCanvasReference({stepNumber:step.number,fragmentId,
                              atomIds:guide.atomIds,bondIds:guide.bondIds,locants:guide.locants})}>
                            {language === "en" ? `Count carbons in branch ${index + 1}`
                              : `Contar los carbonos de la rama ${index + 1}`}
                          </button>;
                        })}
                        {validatedDerivation?.symmetry && step.source === "FULL" && step.componentIds.includes("parent")
                          && <div data-derivation-symmetry="equivalent">
                            <button type="button" data-symmetry-choice={symmetryChoiceIndex}
                              aria-label={language === "en" ? "Show an equivalent parent assignment" : "Mostrar una asignación equivalente del padre"}
                              onClick={() => setSymmetryChoice({ model: reconciledDerivation,
                                index: (symmetryChoiceIndex + 1) % validatedDerivation.symmetry!.assignments.length })}>
                              {language === "en" ? "Equivalent parent assignment" : "Asignación equivalente del padre"} ({symmetryChoiceIndex + 1}/{validatedDerivation.symmetry.assignments.length})
                            </button>
                          </div>}
                      </div>
                    </li>;
                  };
                  return <>
                    <ol data-name-construction
                      data-testosterone-steps={validatedDerivation?.evidence?.construction==="fused-testosterone-stereo" && orderedReasoningSteps.length === 6 ? "6" : undefined}>
                      {primaryReasoningSteps.map(renderStep)}
                    </ol>
                    {chemicalReasoningSteps.length > 0 && <ChemicalJustification language={language}>
                      <ul data-structural-evidence>
                        {chemicalReasoningSteps.map((step, index) => renderStep(step, index + primaryReasoningSteps.length))}
                      </ul>
                    </ChemicalJustification>}
                  </>;
                })()}
              </div>
            </div>
          </div>
        </aside>



      <footer>
        <p><strong>{t("Alcance actual:")}</strong> {t("hidrocarburos y nueve familias funcionales con O, N y halógenos.")}</p>
        <a
          className="footer-instagram"
          href="https://www.instagram.com/sciu.science/"
          target="_blank"
          rel="noopener noreferrer"
          aria-label={t("Síguenos en Instagram: @sciu.science")}
        >
          {t("Síguenos en Instagram: @sciu.science")}
        </a>
        <a
          className="footer-public-guide"
          href="https://github.com/SciU-labs/OrgoRush/blob/main/README.md#english-overview"
          target="_blank"
          rel="noopener noreferrer"
        >
          {t("Alcance, privacidad y reporte de errores")}
        </a>
        <div className="footer-license-links">
          <a
            className="footer-instagram"
            href="https://github.com/SciU-labs/OrgoRush"
            target="_blank"
            rel="noopener noreferrer"
          >
            Código fuente / Source code
          </a>
          <a
            className="footer-instagram"
            href="https://github.com/SciU-labs/OrgoRush/blob/main/LICENSE"
            target="_blank"
            rel="noopener noreferrer"
          >
            GNU AGPLv3 (AGPL-3.0-only)
          </a>
        </div>
        <p className="footer-copyright">Copyright © 2026 SCIU · GNU AGPLv3</p>
        <p className="footer-note">
          {t("Los hidrógenos se completan automáticamente respetando las valencias de C, O, N y halógenos.")}
          <button
            className="credit-trigger"
            onClick={() => setShowCreatorCredit((visible) => !visible)}
            aria-expanded={showCreatorCredit}
            aria-controls="creator-credit"
            aria-label={t("Descubrir crédito del autor")}
            title={t("Hay algo escondido aquí")}
          >
            ✦
          </button>
        </p>
        <div
          className={`creator-credit ${showCreatorCredit ? "revealed" : ""}`}
          id="creator-credit"
          aria-hidden={!showCreatorCredit}
        >
          <span>{t("Una experiencia creada por")}</span>
          <strong>SCIU</strong>
          <small>{t("Química que se construye.")}</small>
        </div>
      </footer>
        </div>
      </div>
      <div className={`iupac-dock ${iupacDockExpanded ? "is-expanded" : ""}`} role="region" aria-label={t("Nombre IUPAC")}>
        {iupacDockExpanded && !isPristineInitialMolecule && (
          <div className="iupac-dock-detail" id="iupac-dock-detail">
            <div className="iupac-dock-detail-heading">
              <span>{nomenclatureVariants.find((variant) => variant.convention === activeNomenclatureConvention)?.label}</span>
              <button type="button" onClick={() => setShowIupacName((visible) => !visible)}>
                {showIupacName ? t("Ocultar") : t("Mostrar")}
              </button>
            </div>
            <strong><ChemicalNameText name={showIupacName ? displayedIupacName : t("Respuesta oculta")} /></strong>
            {showIupacName && !simplifiedModeEnabled && (
              <div className="iupac-dock-variants" aria-label={t("Sistemas de nomenclatura disponibles")}>
                {nomenclatureVariants.filter((variant) => variant.convention !== activeNomenclatureConvention).map((variant) => (
                  <button
                    type="button"
                    key={variant.convention}
                    className={variant.convention === activeNomenclatureConvention ? "active" : ""}
                    aria-pressed={variant.convention === activeNomenclatureConvention}
                    onClick={() => setNomenclatureConvention(variant.convention)}
                  >
                    <span>{variant.label}</span>
                    <strong><ChemicalNameText name={variant.name} /></strong>
                  </button>
                ))}
                {namingPubChemIdentity && (namingPubChemIdentity.cid || namingPubChemIdentity.molecularFormula) && (
                  <p className="iupac-dock-origin">
                    <span>{language === "en" ? "PubChem identity" : "Identidad PubChem"}</span>
                    <strong>{[
                      namingPubChemIdentity.cid ? `CID ${namingPubChemIdentity.cid}` : "",
                      namingPubChemIdentity.molecularFormula ?? "",
                    ].filter(Boolean).join(" · ")}</strong>
                  </p>
                )}
                {activeNomenclatureConvention === "current" && currentSystematicNameRecord && (
                  <p className="iupac-dock-origin">
                    <span>{currentSystematicNameRecord.category === "retained"
                      ? language === "en" ? "Retained IUPAC name · Blue Book 2013+" : "Nombre retenido por IUPAC · Libro Azul 2013+"
                      : language === "en" ? "Systematic IUPAC name · Blue Book 2013+" : "Nombre IUPAC sistemático · Libro Azul 2013+"}</span>
                    <strong>{currentSystematicNameRecord.source} · {currentSystematicNameRecord.verification === "structure-roundtrip"
                      ? language === "en" ? "molecular graph round-trip verified" : "equivalencia del grafo molecular verificada"
                      : currentSystematicNameRecord.verification === "exact-identity"
                        ? language === "en" ? "PubChem structure identity confirmed" : "identidad estructural de PubChem confirmada"
                        : language === "en" ? "generated from the active molecular graph" : "generado desde el grafo molecular activo"}. {language === "en" ? "PIN status not verified." : "Condición de PIN no verificada."}</strong>
                  </p>
                )}
                {activeNomenclatureConvention !== "current" && legacySystematicNameRecord && (
                  <p className="iupac-dock-origin">
                    <span>{legacySystematicNameRecord.category === "retained"
                      ? language === "en" ? "Retained IUPAC name · 1979 Recommendations" : "Nombre retenido por IUPAC · Recomendaciones de 1979"
                      : language === "en" ? "Systematic IUPAC name · 1979 Recommendations" : "Nombre IUPAC sistemático · Recomendaciones de 1979"}</span>
                    <strong>{legacySystematicNameRecord.source} · {language === "en" ? "generated from the active molecular graph" : "generado desde el grafo molecular activo"}</strong>
                  </p>
                )}
                {namingPubChemIdentity?.iupacName && (!externalNameIsPrimary || activeNomenclatureConvention === "current") && namingPubChemIdentity.iupacName !== displayedIupacName && (
                  <p className="iupac-dock-origin"><span>{language === "en" ? "Systematic name · PubChem" : "Nombre sistemático · PubChem"}</span><strong><ChemicalNameText name={namingPubChemIdentity.iupacName} /></strong></p>
                )}
                {showPubChemRecordTitle && pubChemRecordTitle && (
                  <p className="iupac-dock-origin"><span>{language === "en" ? "PubChem record title" : "Título del registro PubChem"}</span><strong><ChemicalNameText name={pubChemRecordTitle} /></strong></p>
                )}
                {alternativeSynonymRecords.length > 0 && (
                  <p className="iupac-dock-origin iupac-dock-synonyms">
                    <span>{language === "en" ? "Alternative synonyms · PubChem (source language unclassified)" : "Sinónimos alternativos · PubChem (idioma de origen no clasificado)"}</span>
                    <strong>{alternativeSynonymRecords.map(record => record.name).join(" · ")}</strong>
                  </p>
                )}
                {activeLocalNameUnavailable && (activeNomenclatureConvention !== "current" || !externalNameIsPrimary) && (
                  <p>{language === "en" ? "Local IUPAC name unavailable for this structure." : "Nombre IUPAC local no disponible para esta estructura."}</p>
                )}
              </div>
            )}
            {showIupacName && !simplifiedModeEnabled && availableSubstituentAliases.length > 0 && (
              <div className="nomenclature-aliases" aria-label={t("Nombres alternativos de sustituyentes")}>
                {availableSubstituentAliases.map(({ alias, selectionKey }) => {
                  const active = commonAlkylNameSelections.includes(alias.systematic)
                    || commonAlkylNameSelections.includes(selectionKey);
                  return (
                    <button type="button" key={selectionKey} aria-pressed={active} onClick={() => toggleSubstituentAlias(selectionKey, alias.systematic)}>
                      {active ? localizedCommonAlkylName(alias.common) : localizedIupac(alias.systematic)}
                      <span aria-hidden="true"> ↔ </span>
                      {active ? localizedIupac(alias.systematic) : localizedCommonAlkylName(alias.common)}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
        <div className="iupac-dock-inner">
          <span className="iupac-dock-label">IUPAC</span>
          <select
            className="iupac-dock-profile"
            value={activeNomenclatureConvention}
            onChange={(event) => setNomenclatureConvention(event.target.value as NomenclatureConvention)}
            disabled={simplifiedModeEnabled || isPristineInitialMolecule}
            aria-label={language === "en" ? "Nomenclature profile" : "Perfil de nomenclatura"}
          >
            {nomenclatureVariants.map((variant) => (
              <option value={variant.convention} key={variant.convention}>{variant.label}</option>
            ))}
          </select>
          <div className="iupac-dock-name-stack">
            {showIupacName && !isPristineInitialMolecule && visibleCommonName && commonNameRecord && (
              <span className="iupac-dock-common-name iupac-dock-common-title" data-name-category={commonNameRecord.category}>
                <span>{commonNameLabel}</span> {commonNameRecord.name}
              </span>
            )}
            <span className="iupac-dock-systematic-label"
              data-name-category={activeNomenclatureConvention === "current" ? currentSystematicNameRecord?.category : legacySystematicNameRecord?.category}
              data-name-source={activeNomenclatureConvention === "current" ? currentSystematicNameRecord?.source : legacySystematicNameRecord?.source}
              data-name-verification={activeNomenclatureConvention === "current" ? currentSystematicNameRecord?.verification : legacySystematicNameRecord?.verification}>
              {activeNomenclatureConvention === "current"
                ? currentSystematicNameRecord?.category === "retained"
                  ? language === "en" ? "Retained IUPAC name · 2013+ profile" : "Nombre retenido por IUPAC · perfil 2013+"
                  : language === "en" ? "Systematic IUPAC name · 2013+ profile" : "Nombre IUPAC sistemático · perfil 2013+"
                : legacySystematicNameRecord?.category === "retained"
                  ? language === "en" ? "Retained IUPAC name · 1979 profile" : "Nombre retenido por IUPAC · perfil de 1979"
                  : language === "en" ? "Systematic IUPAC name · 1979 profile" : "Nombre IUPAC sistemático · perfil de 1979"}
            </span>
            <strong
              className="iupac-dock-name iupac-dock-systematic-name"
              data-guided-tour-anchor={showGuidedTour && guidedTourTarget === "name" ? "name" : undefined}
              data-guided-tour-target={showGuidedTour && guidedTourTarget === "name" ? "active" : undefined}
            >
              {showIupacName && !isPristineInitialMolecule && !activeLocalNameUnavailable && reasoningNameLinkParts.some((part) => part.stepNumber)
                ? <span className="chemical-name-text">{reasoningNameLinkParts.map((part, index) => part.stepNumber
                  ? <a
                      key={`${index}-${part.text}`}
                      className={`iupac-name-reference ${(part.semanticId ? part.semanticId === selectedUnsaturationSemanticId : activeReasoningStep === part.stepNumber) ? "is-active" : ""}`}
                      data-reasoning-semantic-id={part.semanticId}
                      href={`#iupac-reasoning-step-${part.stepNumber}`}
                      aria-label={`${part.text}: ${language === "en" ? "explain in step" : "explicar en el paso"} ${visibleReasoningNumber(part.stepNumber)}, ${orderedReasoningSteps.find((step) => step.number === part.stepNumber)?.title ?? ""}${part.explanation ? `. ${part.explanation}` : ""}${part.relatedStepNumbers?.length ? `; ${language === "en" ? "also related to step" : "también relacionado con el paso"} ${part.relatedStepNumbers.map(visibleReasoningNumber).join(", ")}` : ""}`}
                      title={`${language === "en" ? "Explain" : "Explicar"} ${part.text} · ${language === "en" ? "step" : "paso"} ${visibleReasoningNumber(part.stepNumber)}`}
                      onPointerEnter={(event) => {
                        if (event.pointerType !== "mouse") return;
                        reasoningPointerNavigated.current = false;
                        scheduleReasoningHover(reasoningHoverTimer, part.stepNumber!, setActiveReasoningStep, (stepNumber) => selectNameContribution(part, stepNumber, true));
                      }}
                      onPointerLeave={(event) => {
                        if (event.pointerType !== "mouse") return;
                        cancelReasoningHover(reasoningHoverTimer);
                        if (!reasoningPointerNavigated.current) setActiveReasoningStep(null);
                      }}
                      onClick={(event) => {
                        event.preventDefault();
                        if (window.getSelection()?.toString()) return;
                        activateReasoningReference(reasoningHoverTimer, part.stepNumber!, (stepNumber) => selectNameContribution(part, stepNumber, false));
                        dispatchGuidedTour({ type: "reasoning-fragment-activated" });
                      }}
                      onKeyDown={(event) => {
                        if (event.key === " ") {
                          event.preventDefault();
                          activateReasoningReference(reasoningHoverTimer, part.stepNumber!, (stepNumber) => selectNameContribution(part, stepNumber, false));
                          dispatchGuidedTour({ type: "reasoning-fragment-activated" });
                        }
                      }}
                    ><ChemicalNotationText value={part.text} /></a>
                  : <ChemicalNotationText key={`${index}-${part.text}`} value={part.text} />)}</span>
                : <ChemicalNameText name={isPristineInitialMolecule && !showPristineMethaneName ? "—" : showIupacName ? displayedIupacName : t("Respuesta oculta")} />}
            </strong>
          </div>
          <button type="button" className="iupac-dock-expand" disabled={isPristineInitialMolecule} onClick={() => setIupacDockExpanded((expanded) => !expanded)} aria-expanded={iupacDockExpanded} aria-controls="iupac-dock-detail" title={t("Mostrar nombre completo")}>
            {iupacDockExpanded ? "⌄" : "⌃"}
          </button>
          <button type="button" className="iupac-dock-copy" disabled={!showIupacName || (isPristineInitialMolecule && !showPristineMethaneName) || !displayedNameCopyable} onClick={() => {
            void copyVisibleName(displayedIupacName).then((copied) => {
              setNotice(copied
                ? "Nombre copiado al portapapeles."
                : "No fue posible copiar el nombre al portapapeles.");
            });
          }}>{t("Copiar")}</button>
        </div>
      </div>
      </div>
    </main>
  );
}

