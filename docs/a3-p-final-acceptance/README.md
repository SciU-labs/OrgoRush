# Cross-family acceptance evidence

The baseline is `0a37c3e7a8c058abd686bacaf473ef3fa2206b83`. The lesson inventories contain the reasoning model's primary and expanded explanations, component hierarchy, graph targets, decision dependencies and available rule references. They precede the final UI projection. The browser tests separately assert rendered text and interaction behavior.

## Review files

- [Central chemical evidence integrity](chemical-evidence-integrity.md) records the independent reconciliation gate and adversarial verification.

- [Pre-merge remediation](premerge-remediation.md) records the four review findings, bilingual before/after lessons, scoped locants and verification results.

- [Coverage review](coverage-review.md) and [generated evidence](coverage-evidence.json) record the scoped-locant corrections, final-stage audit and verified Spanish acid reconciliation.
- [Coverage audit script](../../scripts/audit-cross-family-coverage.mjs) regenerates the evidence. Set `ORGORUSH_COVERAGE_SUMMARY` to the output file path and run it with Node's `--experimental-strip-types` flag.

- [Before](lessons-before.json) and [after](lessons.json) contain the bilingual ibuprofen and metoprolol stage inventories. Atom IDs refer to the corresponding fixture SMILES in the audit script.
- [Registry](registry.json) records ring composition and naming class. [Browser observations](registry-browser.json) contain the displayed primary lessons for all 15 entries in both languages.
- [Interaction fixtures](../../tests/fixtures/cross-family-interactions.mjs) specify each visible link, its expected stage, atoms and any boundary bonds. The browser suite checks induced graph bonds and explicit boundary bonds at both viewport sizes, with ES → EN → ES transitions.

## Changes and scope

The English acid parent previously repeated its three-carbon count. The parent explanation now gives that count once and retains the root and saturation. Nested component explanations now own their internal locants, while enclosing components explain their parent attachment. The active name and stereo uncertainty remain available in the lesson.

The registered ring presentation distinguishes retained names from systematic Hantzsch–Widman names. Conventional positions are shown only when all admitted traversals agree. Registry entries without such a proof do not receive a claim about a specific atom position. The browser matrix verifies name, size, elemental composition and classification, with positional statements visible for review.

The nitrogen locant control now targets nitrogen alone. Its adjacent group control retains the group and attachment bond. The complex-alcohol mobile test checks access to the canvas and first explanation at 390 × 844. The dock can cover part of a viewport screenshot while the content remains reachable by scrolling. Desktop uses 1440 × 1000.

## Historical audit contract

`--verify` validates the frozen historical artifacts and their observations. It deliberately reports `sourceTreeChecked:false`. The separate `--check-source` command compares the original 764-file capture manifest with the current checkout. It fails first on `.github/workflows/deploy-pages.yml` because the current tree has evolved since capture. The integrity module explicitly reserves this strict check for capture and reproduction of the original baseline. Historical replay does not require the original production tree. No complete current source-tree validation is claimed.

## Reproduction

Run the following from the repository root with Node 22+.

    npm run typecheck
    node node_modules/vinext/dist/cli.js build
    npm run build:pages
    npm run validate:pages
    node scripts/validation-014-audit.mjs --verify
    node scripts/validation-014-audit.mjs --check-source

Set `ORGORUSH_AUDIT_OUTPUT` to a review directory and run `node --experimental-strip-types scripts/audit-cross-family-acceptance.mjs` to regenerate the after inventories. Set `ORGORUSH_AUDIT_ROOT` to an archived checkout of the baseline for the before inventory.

The browser suite requires a Playwright-compatible Chromium or Edge executable. Set `ORGORUSH_CHROMIUM_EXECUTABLE` to its path and run

    node --experimental-strip-types --test --test-concurrency=1 tests/e2e/a3-p-presentation.e2e.mjs tests/e2e/a3-p-r3-progressive.e2e.mjs

For the selected regression suite in PowerShell, run

    $env:ORGORUSH_BUNDLED_TEST_LOADER='1'
    $files=Get-ChildItem tests -Filter '*.test.mjs' | Where-Object {$_.Name -match 'cross-family|fragment-oracle|a3-p-|legacy|1979|orgorush-validation-014'} | ForEach-Object {$_.FullName}
    node --experimental-strip-types --import ./scripts/register-test-bundled-loader.mjs --test --test-concurrency=1 $files

The loader uses the existing bundled SSR helper for the selected tests on Windows. Set `ORGORUSH_REGISTRY_OBSERVATIONS` to a JSON output path when running the browser suite to capture rendered registry lessons.

## Local verification

| Check | Result |
| --- | --- |
| TypeScript | Passed |
| Production build | Passed, with Vite compatibility and chunk-size warnings |
| Pages build and validation | Passed, 4 tests |
| Selected cross-family, fragment, A3-P, localized, Legacy and historical regressions | 108 passed, 0 failed, 0 skipped |
| Edge presentation and progressive suites | 62 passed, 1 timeout, 0 skipped. The isolated complex-alcohol interaction rerun passed. |
| Historical verification | 150 structures, 600 observations, integrity passed |
| Historical capture-source check | Failed on the original manifest hash for `.github/workflows/deploy-pages.yml` |

The Edge suite includes the ten exact-region fixtures, the 15 bilingual registry entries, profile and language transitions, and the mobile reachability checks.

## Limitations

Full independent semantic review of all advanced rationales and all supported ring positional claims remains outstanding. The browser interaction matrix covers the ten specified baseline molecules and their visible name links. It does not establish general coverage for other molecules or unsupported naming routes. Legacy switching is exercised without introducing a 1979 justification system.

## Stage guide

The JSON inventories give exact atom and bond IDs, scope mappings, decision dependencies and primary/advanced wording for each language. The stages below describe the intended division of work.

| Lesson | Stage | Educational purpose |
| --- | --- | --- |
| Ibuprofen | 01 | Identify the carboxylic acid suffix. |
| Ibuprofen | 02 | Establish the three-carbon parent and its saturation. |
| Ibuprofen | 03 | Distinguish parent, ring and branch numbering. |
| Ibuprofen | 04 | Explain the rooted branched chain and its position on the ring. |
| Ibuprofen | 05 | Attach the complete aryl substituent to parent C2. |
| Ibuprofen | 06 | Identify the stereogenic center and the unspecified configuration. CIP comparisons are expanded evidence. |
| Metoprolol | 01–02 | Identify the alcohol and the hydroxyl-bearing parent chain. |
| Metoprolol | 03 | Compare parent orientations and establish the decisive citation-order difference. |
| Metoprolol | 04–05 | Build the methoxy group and its independently numbered ethyl chain. |
| Metoprolol | 06–07 | Establish the phenoxy and amino connections. |
| Metoprolol | 08 | Attach the complete substituents to the parent through O and N. |
| Metoprolol | 09 | Compare complete substituent names in citation order. |
| Metoprolol | 10–11 | Preserve stereochemical uncertainty and assemble the written name. |

## Second independent review

See [the second review remediation](second-review-remediation.md) and its [generated scoped evidence](scoped-alkanyl-remediation.json) for the latest corrections and verification.
