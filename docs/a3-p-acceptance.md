# A3-P acceptance

## R3 cross-family audit

The remote R3 branch still pointed to `705d4ee4765f6dea940e9fa960d7ad59c85bfd2b` at audit start. The tree matched main after PR 43. The original change was inspected against the first parent of merge `bacba97`. The JSON matrix below records the earlier capture and remains a historical comparison.

OpenChemLib supplies the imported graph. Local parent selection sometimes uses a reduced carbon skeleton. The display gate needs the complete graph to check what crossed that boundary. Independent reconciliation reconstructs only the supported name grammars. A match can supply FULL components and atom maps. Local generation, a successful translation or a structural match alone cannot. The structural fallback keeps inspectable regions and an explicit limitation. The presentation consumes those results and cannot promote coverage.

Before this audit the phenyl check used a ring pattern and the English ester translator special-cased a single noun. Neither matched a SMILES. The remaining degree-only chain test accepted a saturated cycle. Both `C1CCCCC1OC(=O)c1ccccc1` and `O=C(OC1CCCCC1)c1ccccc1` produced hexyl benzoate. A reduced skeleton also produced methyl ethanoate for `CC(=O)OC1CCCCC1`. The local detector accepted `CCN=C` as an amine, `CC(=O)Cl` as a ketone and `CC(=O)OO` as a carboxylic acid. These are negative controls outside the simple naming grammar.

| Invariant | Families and variations exercised | Boundary |
| --- | --- | --- |
| Rooted topology | O and N attachments, C1–C7 paths, secondary attachment, branching, alkene, alkyne, carbocycles, aryl, benzyl, oxygen in a ring and additional substituents | Linear roots require a saturated path and terminal attachment. The existing branched and unsaturated namer still owns its grammar. An unsupported O-bound ring has no invented alkyl name. |
| Functional context | Acids, esters, ethers, alcohols, phenols, polyols, amines, amides, aldehyde and ketone carbonyls, mixed groups, reversed atom and bond arrays, reassigned IDs | Structural evidence can identify a carbonyl without proving a suffix. Competing acyl environments, peroxide bonds and charged groups do not acquire a new naming grammar. |
| Identity and localization | Equivalent aromatic and Kekulé inputs, contrasting unsaturation, attachment and parent, English organyl nouns across acid components | The reconciliation checks cover bounded grammars. They make no general claim about tautomers, arbitrary external names or unspecified stereochemistry. |
| Procedure and interaction | Chains, acids, esters, implicit and explicit positions, stereochemical prerequisites, retained rings, polyols and complex substitutions | The browser checks atom and bond selections and navigation. Student comprehension, physical touch input and live external responses need separate human verification. |

The new parameterized tests are deterministic. The original matrix, stereochemical assignments, numbering comparisons and profile-specific checks remain independent regression fixtures.

The local Pages rerun passed 68 browser tests and reproduced 124 observations across 31 cases. All 29 FULL observations retained their status. Active name, route, provenance and coverage matched the original matrix. Every previously recorded target was found in the new capture, with 303 linked regions and 268 visible control targets recorded across the observations. This comparison checks consistency with the prior evidence. The focused interaction tests independently check the expected regions against the input graph.

Nine local suites passed 100 tests. Three of them (56 tests) used the application page compiled with Vite SSR through a temporary local loader because Vite's development transport timed out before assertions. No loader override is part of the repository or CI. TypeScript, the production Worker build, Pages build and four Pages validation tests passed.

The reversed traversal `C1=CC=CC=C1OC(=O)c1ccccc1` exposed a second error after the original phenyl fix. The ring selector could prefer the oxygen-bound ring, leaving the suffix with no locant and generating `benceno--carboxilato de fenilo`. The parent selector now uses the unique ring carrying the principal group when competing rings are present. The browser independently identifies the ring bonded to the carbonyl carbon and checks its six atoms and six bonds for both traversals. This does not adjudicate ties between multiple eligible rings.

For butane and pentane, the chain alone supplies the beginner lesson. In ethanoic and propanoic acid, the optional C1 control selects only the carboxyl carbon. Reversing the input traversal changes its atom ID. Opening the evidence by keyboard and closing it by pointer must preserve the name and procedure anchors. Complex branches, stereochemistry and fused numbering retain the decisions needed to interpret their components.

## A3-P-R3 — Phenyl benzoate investigation

On baseline `6d003e0692884e37c5d12ee0622f2e3fa41fd161`, importing `O=C(Oc1ccccc1)c1ccccc1` into the production Pages build displayed **benzoato de hexilo**. Its parsed graph had 15 atoms, 16 bonds, two aromatic six-carbon rings and one ester; serialization gave `O=C(c1ccccc1)Oc1ccccc1`. Actual hexyl benzoate `CCCCCCOC(=O)c1ccccc1` had 15 atoms, 15 bonds, one aromatic ring and the same displayed name; its serialized form was `CCCCCCOC(c1ccccc1)=O`. The local ester naming fallback counted the oxygen-side ring's six carbons as though they formed a linear alkyl group. The local naming candidate was therefore wrong; an external response was not required to reproduce it. Both captures used empty external service responses in a persistent browser session. The correction checks ring topology before acyclic alkyl naming. The corrected local display is **benzoato de fenilo**, with PARTIAL pedagogical coverage. This investigation does not promote aromatic ester naming to FULL.

The structural fallback also labelled the linking ester oxygen as a phenoxy/aryl ether motif in phenyl acetate and phenyl benzoate. It now excludes oxygens already claimed by the ester group. Metoprolol has aliphatic hydroxyl and aryl ether evidence, with no free phenolic hydroxyl; the generic hydroxyl explanation no longer claims both classes when only one occurs. Phenol, anisole and 2-phenoxyethanol remain distinct structural checks. The R3 browser sequence imports phenyl benzoate, hexyl benzoate, phenyl acetate, ethyl acetate, metoprolol and phenyl benzoate again without reloading.

The beginner procedure retains its naming decisions and interactive links. The optional chain and numbering material is inside chemical justification without continued step numbers. For ethyl acetate the primary lesson remains function → acid portion → oxygen-bound group → name assembly; the former visual steps 5 and 6 are supporting evidence. See the [pedagogical contract](a3-p-pedagogical-contract.md) for the disclosure rules and limits.

The [expanded browser matrix](../reports/a3-p-r3/acceptance-matrix.json) covers 31 structures and 124 language/profile observations captured from application commit `157f4496f7d2c0888a1bca5e9397290be3a96039`. It preserves exact selected atom and bond sets for visible controls and nominal links, and records each displayed name, its source, verification, route and coverage. The browser and unit suites use controlled or empty external responses; physical touch devices and live naming services still require manual acceptance.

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

## Semantic identity, symmetry and localization remediation

The review baseline is `641abb9ecaf1fb18b1e11d351e1c59922b0e54c7`. Composition now uses the independently reconciled source tree. The localized display correspondence is checked against graph regions, attachment and numbering scopes before its IDs are used for presentation. Parser-owned IDs remain intact for chemical verification.

The evidence gate compares complete assignments under graph-wide stereochemical correspondences when exact comparison fails. Rooted substituted alkanyl paths can also select an equivalent terminal carbon after the written locant and graph path have been verified. Other component claims remain part of the comparison. Fused stereo metadata retains exact matching when a permutation cannot be established safely.

The N-substitution terminology test exercises the isolated bilingual formatter and separately checks rejection of a corrupted amide. A scoped assembly requires the active inventory and its binding. A localized name without independently verified offsets retains unverified coverage and receives no verified assembly decision.

The permanent `tests/semantic-identity-remediation.test.mjs` covers bilingual amides, aromatic substituents, ibuprofen and metoprolol, remapped atom IDs, equivalent termini, invalid numbering and stereo correspondence. The existing graph-evidence and interaction tests remain in place.

### Verification of the remediation working tree

| Check | Result |
| --- | --- |
| TypeScript | Passed |
| Production | `node node_modules/vinext/dist/cli.js build` passed; the Worker default fetch and hosting manifest were validated |
| Fresh Pages and validation | Build passed; 4/4 Pages checks passed |
| Broad relevant selection | 140 files, 2,020 passed, 0 failed, 5 existing non-gold reference cases skipped |
| Focused graph and composition regressions | 49/49 passed |
| Combined Edge | 64/64 passed against the fresh Pages build, including the ten-molecule interaction corpus and fifteen bilingual heterocycles |
| VALIDATION-014 | 150 structures and 600 observations; historical integrity passed |

The broad selection uses the filename filter from the independent review, plus the new semantic identity test, with the bundled test loader and sequential execution. The historical source-tree comparison remains a separate frozen-source mismatch at `.github/workflows/deploy-pages.yml`. No historical capture was changed. The passing Edge run does not establish the cause of the previously intermittent complex-alcohol timeout.

The Spanish paracetamol presentation still lacks independent localized reconciliation. Its educational content may be shown with unverified coverage, and neither scoped nor complete assembly is certified. The Spanish lidocaine construction reconciles and retains composition decisions. The tested source was the working tree on the review baseline.

### Active-language composition bindings

The independent review of `604c27d` found that composition used English inventory offsets even when Spanish reconciliation succeeded. The source decision IDs now remain stable while their bindings, numbering scopes and displayed fragments are projected from independently derived localized decisions. Projection checks the component correspondence, graph regions, locants, dependencies and literal intervals. It withholds decisions when those checks fail.

For lidocaine, `substituent-composition:branch-17` now binds `branch-16` at `[16,36)` and its N locant at `[16,17)`. The latter selects `N`. The remaining partial coverage includes other pedagogical components and is not a claim of complete name coverage. Spanish paracetamol remains unverified.

`tests/localized-composition-bindings.test.mjs` checks English and Spanish lidocaine and a second supported aromatic amine, including graph targets, dependencies, active intervals, invalid correspondence and corrupted offsets.

| Check | Result |
| --- | --- |
| New regression | 6/6 passed after reproducing the original failures |
| TypeScript, production and fresh Pages builds | Passed |
| Pages validation | 4/4 passed |
| Broad selection | 2,026 passed, 0 failed, 5 existing non-gold skips across 141 files |
| Legacy 1979 selection | 259 passed, 0 failed, 0 skipped across 18 files |
| Combined Edge | 62/64 under concurrent load, 59/64 on the first isolated rerun, 64/64 on the final isolated rerun |
| VALIDATION-014 | 150 structures and 600 observations verified |

The failed Edge runs timed out waiting for visual overlays or step targets. A focused aromatic-ester interaction probe succeeded three times. The final combined run passed without changing test assertions. The intermittent timing cause remains unresolved.
