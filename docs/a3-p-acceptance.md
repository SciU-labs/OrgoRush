# A3-P acceptance

The baseline is the verified `main` integration of PR #40 at `d7bda3a47be6864e91424ae24f653f90279d3da4`. The A3-P workflow checks out the pull request head and records that SHA with the viewport screenshots, browser snapshots and TAP output.

## What to review

- The default lesson presents the name components and their assembly. Individual chemical roles, supporting positions and comparisons can be opened near the steps that use them. The existing **Why?** disclosure retains the normative rationale.
- The original derivation route and coverage remain authoritative. In particular, a local explanation can be useful while its coverage remains `PARTIAL`. Graph-only evidence is available under chemical justification with an explicit name-construction limitation.
- The simple ester lesson requires both graph-backed regions, compatible name components and matching connectivity. For more complex esters the existing validated decision model supplies the explanation.
- The projection isolates duplicate source step numbers. Unambiguous links use their source owner or the two explicitly mapped ester components. Selection remains scoped to the current molecule, language, profile and presentation.
- See the [contract](a3-p-pedagogical-contract.md) and [before-and-after matrix](a3-p-before-after.md) for the evidence and measurement definitions.

## Validation and visual evidence

The deterministic browser matrix distinguishes simulated name-service responses from empty responses. Its report records the displayed name, profile, evidence route and coverage as rendered. The screenshot pairs cover an ester, a fused purine and specified nested stereochemistry. The focused ester interaction test also captures expanded evidence on desktop and an emulated 390-pixel mobile viewport with touch input.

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
