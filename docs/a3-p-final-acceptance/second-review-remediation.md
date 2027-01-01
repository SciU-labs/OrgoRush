# Second independent review remediation

## Shared corrections

- Internal alkanyl locants are reconstructed from the named carbon chain, the graph boundary and the free-valence position. The supplied numbering and every equivalent numbering must agree with the reconstructed paths. Missing evidence, wrong bonds, wrong atoms and stale written intervals leave coverage incomplete.
- Retained alkyl names are checked against the rooted graph. tert-Butyl is a simple retained prefix under P-29.6.1. An amino group substituted by that unit is compound under P-29.1.2 and P-29.4.1. Its containing hydroxyethyl construction can be complex. Isopropyl is retained for general nomenclature under P-29.6.2.2.
- The nitrogen locant selects the nitrogen atom. The adjacent substituent selects the nitrogen and its attached group, including the actual attachment bond. Regression assertions cover both and exclude unrelated parent atoms.
- Derivation consistency exposes canonical structural identity separately from the active reconciled spelling. Presentation uses verified localized intervals. An unverified alternative cannot establish whole-name assembly.
- Verified nested alkanyl locants have individual name links. The enclosing group remains independently selectable through its surrounding text. Parent hydroxyl locants retain their own scope.

## Evidence

The [generated scoped audit](scoped-alkanyl-remediation.json) records the bilingual metoprolol and retained-prefix decisions, graph regions and corruption outcomes. The [lesson inventory](lessons.json) and [coverage inventory](coverage-evidence.json) are regenerated from the application. The [browser tests](../../tests/e2e/a3-p-presentation.e2e.mjs) check the nested C2, parent C2 and full amino region in desktop and mobile layouts through ES → EN → ES.

Regenerate the scoped audit with `ORGORUSH_REMEDIATION_EVIDENCE` set to the desired output path and run `node --experimental-strip-types scripts/audit-scoped-alkanyl-remediation.mjs`.

The frozen historical manifest remains unchanged. Historical replay verifies 150 structures and 600 observations. The strict capture-source check still fails first on `.github/workflows/deploy-pages.yml` because the current tree differs from the frozen capture.

## Verification

TypeScript, production build, Pages build and Pages validation passed. Pages validation ran 4 tests. The combined Edge presentation and progressive suites passed 64 tests with no failures or skips. The additional targeted regression run passed 101 tests. See the final review report for the expanded regression totals.

The expanded 109-file nomenclature, pedagogy, stereochemistry, Legacy and historical regression selection passed 1,416 tests with zero failures or skips. A subsequent focused run of the scoped remediation file passed 5 tests, including the localized acid-parent summary check. The complete all-project test run was stopped after identifying intermediate-state failures; the expanded selection was rerun successfully after their correction.

The nomenclature references were checked against the [IUPAC Blue Book P-29](https://iupac.qmul.ac.uk/BlueBook/P2.html). Browser acceptance checks target the represented graph and do not establish support for names outside the existing reconciler.
