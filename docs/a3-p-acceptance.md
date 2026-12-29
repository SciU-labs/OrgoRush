# A3-P acceptance

## A3-P-R3 — Phenyl benzoate investigation

On baseline `6d003e0692884e37c5d12ee0622f2e3fa41fd161`, importing `O=C(Oc1ccccc1)c1ccccc1` into the production Pages build displayed **benzoato de hexilo**. Its parsed graph had 15 atoms, 16 bonds, two aromatic six-carbon rings and one ester; serialization gave `O=C(c1ccccc1)Oc1ccccc1`. Actual hexyl benzoate `CCCCCCOC(=O)c1ccccc1` had 15 atoms, 15 bonds, one aromatic ring and the same displayed name; its serialized form was `CCCCCCOC(c1ccccc1)=O`. The local ester naming fallback counted the oxygen-side ring's six carbons as though they formed a linear alkyl group. The local naming candidate was therefore wrong; an external response was not required to reproduce it. Both captures used empty external service responses in a persistent browser session. The correction checks ring topology before acyclic alkyl naming. The corrected local display is **benzoato de fenilo**, with PARTIAL pedagogical coverage. This investigation does not promote aromatic ester naming to FULL.

The structural fallback also labelled the linking ester oxygen as a phenoxy/aryl ether motif in phenyl acetate and phenyl benzoate. It now excludes oxygens already claimed by the ester group. Metoprolol has aliphatic hydroxyl and aryl ether evidence, with no free phenolic hydroxyl; the generic hydroxyl explanation no longer claims both classes when only one occurs. Phenol, anisole and 2-phenoxyethanol remain distinct structural checks. The R3 browser sequence imports phenyl benzoate, hexyl benzoate, phenyl acetate, ethyl acetate, metoprolol and phenyl benzoate again without reloading.

The beginner procedure retains its naming decisions and interactive links. The optional chain and numbering material is inside chemical justification without continued step numbers. For ethyl acetate the primary lesson remains function → acid portion → oxygen-bound group → name assembly; the former visual steps 5 and 6 are supporting evidence. See the [pedagogical contract](a3-p-pedagogical-contract.md) for the disclosure rules and limits.

The [expanded browser matrix](../reports/a3-p-r3/acceptance-matrix.json) covers 31 structures and 124 language/profile observations captured from application commit `9d7123f132c6d326a4f62a3520a9857dc6172109`. It preserves exact selected atom and bond sets for visible controls and nominal links, and records each displayed name, its source, verification, route and coverage. The browser and unit suites use controlled or empty external responses; physical touch devices and live naming services still require manual acceptance.

## A3-P-R2 — Semantic consistency

The R2 baseline is remote `main` at `f0c91439de2f73e7730e850e5f0083c26c5b8443`. Browser observations below use controlled name-service responses or empty responses, not live service verification. Exact names can differ with the selected profile and the available naming evidence.

| Case | Baseline finding | R2 correction or observed limit |
| --- | --- | --- |
| Ethyl acetate | The simple-ester projection made the acid and oxygen-bound name fragments into step titles. | Titles identify the two chemical operations; the written components remain graph-backed dock links. The assembly follows the displayed language and name, and retained and systematic alternatives remain distinct. |
| Glutamic acid | A special C1 fallback added a one-atom target even when the validated numbering mapped two principal carboxyl positions. | The control derives its label, positions and atoms from all mapped principal groups; `C1, C5` selects both reference carbons. Positions may be implicit in the written acid name. |
| N-ethyl-N-methylpropan-1-amine | Graph traversal order produced N-methyl before N-ethyl, followed by a second sentence in citation order. | The existing prefix formatter and the active displayed name determine citation order. The explanation states the order and assembly once, retaining the individual targets. |
| Morpholine | The local route had a validated registry match and complete ring control but no nominal link. The same omission was reproduced for pyrrolidine, tetrahydrofuran, pyridine and 1,4-dioxane. | An exact bare registered-parent name links to its existing complete mapped ring. The guard also covers piperidine and other registered bare parents only when their displayed name and whole-ring target agree. |
| Caffeine | The existing purine reconciler validates the English construction; the Spanish dock reports that a verified localization is unavailable. | The fallback remains explicit: the Spanish spelling does not pass the current purine reconciliation contract. No Spanish FULL claim or new chemical coverage is introduced. The English written methyl locants, purine parent, carbonyl locants and oxo fragment retain their individual links and graph targets. |
| Metoprolol | The reconciled route already supplies nested substituent operations and an assembly step; the structural-only route does not verify name construction. | Those route and coverage distinctions are retained. Controlled current-profile English and Spanish observations are FULL; the tested legacy presentation remains PARTIAL and explicitly unavailable. |

The existing A3-P workflow runs the R2 browser regression alongside its previous acceptance suite. The matrix records the rendered route, coverage, profile, headings, controls and nominal links for the requested cases, with mocked external names identified as such. The focused tests compare selected atoms and bonds with imported molecular graphs, including both ester regions, multiple principal positions and complete retained rings. A same-page sequence exercises language/profile changes, open disclosures and a delayed naming response. Existing asynchronous and stereochemical suites remain in place. Physical-device use, live name-service reliability and student comprehension remain human-verification tasks.

The [machine-readable matrix](../reports/a3-p-r2/acceptance-matrix.json) records all 24 cases and 96 language/profile observations captured from application commit `430ecbb2e16f4c9b9da4c8c96d221162f4a39c24`. It records each available name record's source and verification, and the selected atom and bond sets for every visible fragment control and nominal link; closed-disclosure controls are listed separately and are exercised by the focused interaction suites. Unavailable name records have no source or verification. The capture used mocked or empty service responses as identified per observation.

For the controlled English caffeine case, the existing written intervals remain `1`, `3`, `7`, `-trimethyl`, `purine`, `2`, `6` and `one`. The five locants still navigate to their individual mapped atoms, `purine` to the complete fused parent, `-trimethyl` to the three methyl groups, and `one` to the two carbonyl groups. No caffeine interval or destination was intentionally consolidated. The aromatic structural-only adapter also now uses an operation title where it previously used the detected fragment's name; the fragment label and selection remain available as evidence.

## A3-P-R1 — Historical Interaction Regression Recovery

The A3-P projection removed controls with equal visual targets even when they had different semantic identities. In the local stereochemical route, a descriptor and its stereocenter can select the same atom while answering different questions. The projection now deduplicates only within the same semantic identity. It does not change CIP calculations.

The three parent-ring tests expected a numbered button that A3-P replaced with a fragment control selecting the same ring. The revised tests activate the available control and check all ring atoms and bonds against the imported graph. Parent alternatives are in chemical justification, and the relevant rule can occur within a collapsed step. The test opens the containing disclosures and verifies the selected alternative against the current graph.

Two historical numbering tests likewise expected a numbered button. They now activate the available graph-backed control in the numbering step and verify its resulting molecular highlight. All three numbering scenarios passed locally.

The ethanol comparison explains why its unambiguous locant is omitted. That naming decision now remains visible in the primary lesson. The basic-name browser suite passed for all eight structures in Spanish and English, including its equivalent wording for propan-2-ol.

For the partially supported structural route, the independent citation-order rationale is inside the chemical justification disclosure. The historical test now opens that disclosure and continues to verify the bilingual citation criterion and the PARTIAL classification. Its three scenarios passed locally.

When the principal-function locants tie, a later criterion can determine the numbering. The concise local summary now applies only when the principal-function comparison is decisive. The numbering and stereochemistry suite passed 16 scenarios locally, including the tied alcohol, exact carbonyl and double-bond targets, and disclosed ligand evidence for both equivalent dienes.

For tartaric acid, the concise primary explanation gives both configurations. The full ligand comparisons remain in chemical justification, and the revised assertion checks them there. The stereochemistry tests open that section before selecting the ligand controls and retain their exact atom and bond comparisons in both languages and drawing modes.

Baseline failures were reproduced locally. Targeted verification and final CI results are recorded in the PR checks for the corrected candidate. Mobile emulation and deterministic services retain the limitations described below.

The baseline is the verified `main` integration of PR #40 at `d7bda3a47be6864e91424ae24f653f90279d3da4`. The A3-P workflow checks out the pull request head and records that SHA with the viewport screenshots, browser snapshots and TAP output.

## What to review

- The default lesson presents the name components and their assembly. Individual chemical roles, supporting positions and comparisons can be opened near the steps that use them. The existing **Why?** disclosure retains the normative rationale.
- The original derivation route and coverage remain authoritative. In particular, a local explanation can be useful while its coverage remains `PARTIAL`. Graph-only evidence is available under chemical justification with an explicit name-construction limitation.
- The simple ester lesson requires both graph-backed regions, compatible name components and matching connectivity. For more complex esters the existing validated decision model supplies the explanation.
- The projection isolates duplicate source step numbers. Unambiguous links use their source owner or the two explicitly mapped ester components. Selection remains scoped to the current molecule, language, profile and presentation.
- See the [contract](a3-p-pedagogical-contract.md) and [before-and-after matrix](a3-p-before-after.md) for the evidence and measurement definitions.

## Validation and visual evidence

The deterministic browser matrix distinguishes simulated name-service responses from empty responses. Its report records the displayed name, profile, evidence route and coverage as rendered. The screenshot pairs cover an ester, a fused purine and specified nested stereochemistry. The focused ester interaction test also captures expanded evidence on desktop and an emulated 390-pixel mobile viewport with touch input.

| Check | Recorded result |
| --- | --- |
| Bilingual name-construction and interaction matrix | 29 structures and the focused ester atom-and-bond selection scenario passed locally. The A3-P workflow passed on `d29f186723255cf06ca6514a9c3a996b66227961`. |
| Historical 41-structure matrix | All 41 cases passed in Chromium, including both drawing modes and both viewport classes. |
| A3-HF3-R1 | The run at `3d45990528e0526a948ec761df0e34809f2bd995` passed 47 of 47 historical matrix and ownership tests. It included persistent replacements, two delayed-response cases, the cited nitrogen, retained ester regions and written purine locants. |
| Historical navigation and legacy profile | 17 scenarios passed across A3-HF1, A3-HF2, A3-R3-R2 and IUPAC 1979 piperidine fixtures. |
| General and purine derivation | Four general and two purine scenarios passed at `3d45990528e0526a948ec761df0e34809f2bd995` with deterministic service fixtures. |
| Builds and type checking | The production Worker build and manifest validation, Pages build, four Pages checks and TypeScript passed. |
| VALIDATION-014 | Local and GitHub audits passed. The historical audit checked 150 structures and 600 observations. |

The [A3-P browser run](https://github.com/SciU-labs/OrgoRush/actions/runs/52077833897) contains exact-commit JSON, screenshots and test output for the measured candidate. The [VALIDATION-014 run](https://github.com/SciU-labs/OrgoRush/actions/runs/52077833690) records the matching integrity checks. Pull-request-only workflows require an open PR.

Two immutable-fixture checks in the Windows run passed after restoring the committed line endings in the isolated test checkout. The historical catalog fingerprint also passed after the retained-parent labels moved to the presentation layer.

Regression recovery also corrected the Spanish presentation of verified tetrahedral polycarboxylic acids: a valid English candidate is no longer marked as localized unless its reconciliation identifies Spanish. The glutamic-acid case retains its verified `(2S)` descriptor and exact molecular selections.

Run `npm test`, `npm run typecheck`, `npm run build:pages`, `npm run validate:pages` and `node scripts/validation-014-audit.mjs --verify`. Run `node --test --test-concurrency=1 tests/e2e/a3-p-presentation.e2e.mjs` against the Pages build. The historical A3 workflows retain the 41-structure matrix and the A3-HF3-R1 persistent-session and asynchronous ownership checks. The general E2E workflow exercises the application outside the acceptance matrix.

## Human acceptance

1. Use the Pages build for the candidate commit. Open the lesson for ethyl acetate in Spanish and English. Reconstruct the displayed name from the default explanation, then select the acid and alkyl components and compare their highlights with the drawing. Open chemical justification and identify the two different oxygens and the reference carbonyl position.
2. Compare propan-2-ol and butan-2-one. Explain why the suffix and locant appear. Compare methyl benzoate, methyl propanoate and a retained heterocycle. Identify where a retained component or parent is used.
3. Compare the specified and unspecified N-propylnoradrenaline forms. Explain parent positions 4, 1 and 2 and the internal side-chain positions 1 and 2. Open CIP detail for the specified structure and check that the ranking and descriptor refer to the internal center.
4. Use caffeine to select the written methyl and carbonyl locants and check the selected positions. Repeat with a different viewport and drawing representation. On a physical touch device, tap name links and disclosed controls.
5. Switch languages and available nomenclature profiles, then import a new molecule in the same session. Check that the active lesson and the drawing refer to that molecule. Repeat once while an external lookup is pending.

## Limits of the evidence

- The matrix is a presentation and interaction check. It cannot establish student comprehension or classroom outcomes.
- Chromium mobile viewport and touch emulation provide a reproducible UI check. Physical device behavior and live naming-service reliability require independent observations.
- The mocked caffeine case can have a reconciled English name and Spanish reasoning while the Spanish dock reports that a localized name is unavailable. The English dock case exercises written purine locants. Morpholine also has no literal dock link in the audited local route.
- The fallback for duplicate source numbers prevents an arbitrary owner from becoming interactive. A general stable semantic identity across all producers and exhaustive provenance validation remain outside the audited set.
- Complex families with source text that mixes chemical and normative explanations continue to expose the verified source rationale. A3-P adds no chemical coverage or CIP rules. A name accepted or returned by a lookup provider does not establish preferred IUPAC name status.
