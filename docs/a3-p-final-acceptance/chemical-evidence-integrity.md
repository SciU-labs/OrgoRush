# Central chemical evidence integrity

## Contract and findings

The previous coverage audit could accept a stale derivation after independent
reconciliation returned null when optional construction metadata was absent.
It compared substituent regions but did not independently compare the parent,
suffix or parent numbering. A valid edge or internally consistent locant map
could therefore stand in for the required chemical evidence.

The current gate reconciles the active graph against the canonical name on a
separate graph copy. It requires a complete, coherent assignment matching an
independent reconstruction, including parent atoms, suffix, component hierarchy,
attachment and internal edges, scoped numbering and written spans. Complete
symmetry assignments are compared as a unit. Reconstructed graph and mapping
claims are checked separately. Retained common-name presentations are
independently reconciled as aliases. The source-language proof remains distinct
from the localized spelling.

When reconciliation fails, a diagnostic graph fingerprint distinguishes a
changed graph from an unavailable name construction. This snapshot never
authorizes coverage and its absence cannot bypass fresh reconciliation.

The independent cache is invalidated by changes to atoms, bonds, rings and
stereochemical metadata. The name is part of the cache key. Supplied component
claims are compared on every call. A failed prerequisite produces unverified
coverage and no verified lesson decisions. The coverage audit also requires
presented, verified dependencies and rejects dependency cycles.

## Reproduction and outcomes

The preceding independent review at `6407b14` observed complete coverage after
changing ibuprofen's carbonyl order from 2 to 1, deleting metoprolol's parent
bonds or substituting its alcohol suffix with an unrelated N–C edge, and
reversing its parent numbering with matching written records. Fresh
reconciliation rejected the edited ibuprofen graph.

`tests/chemical-evidence-integrity.test.mjs` preserves these cases in both
languages. It verifies rejection, absence of verified decisions, and successful
reconciliation after restoring the graph. It also covers N-aryl amides,
acyloxy acids, a substituted benzoate, amines and a purine, changed atom identity,
connectivity and stereo, corrupted reconstructed mappings, missing and cyclic
dependencies, and complete symmetry assignments. The existing remapping test
now preserves bond orders, ring membership and all mapped evidence when
constructing the remapped fixture.

The gate covers the reconciler's supported grammar. It does not establish
universal preferred IUPAC names. A verified source name can still have a
localized presentation without independently available component offsets.
Such presentations cannot receive complete coverage from unverified offsets.

## Verification

- TypeScript `npm run typecheck` passed.
- Production `node node_modules/vinext/dist/cli.js build` passed.
- Fresh `npm run build:pages` and `npm run validate:pages` passed.
  Three entries and six assets validated, with 4/4 SEO tests passing.
- The selected broad regression run passed 308/308 across 29 files, with no
  skips. It used `ORGORUSH_BUNDLED_TEST_LOADER=1` and
  `scripts/register-test-bundled-loader.mjs`. The selection includes the
  cross-family, graph-evidence, naming, stereo, purine and Legacy tests.
- The separate `legacy|1979` selection passed 38/38 across five files,
  using the same bundled test-server mode.
- Combined Edge acceptance passed 64/64 against the fresh Pages build.
  The run included the ten-molecule exact interaction corpus and the fifteen
  bilingual heterocycle entries. The complex-alcohol exact-region test passed
  in 10.8 seconds on the final revision and 24.2 seconds on the preceding
  revision. The previous intermittent overlay timeout remains
  unexplained and this run does not establish that it is fixed.
- `node scripts/validation-014-audit.mjs --verify` passed for 150 structures
  and 600 observations. The separate `--check-source` comparison still fails
  on the known frozen `.github/workflows/deploy-pages.yml` mismatch.

The browser command was

    node --experimental-strip-types --test --test-concurrency=1 tests/e2e/a3-p-presentation.e2e.mjs tests/e2e/a3-p-r3-progressive.e2e.mjs

Edge was selected with `ORGORUSH_CHROMIUM_EXECUTABLE`. Normal browser process
access was required in this environment.

During development, a broad run reported 307/308 because a newly added
mapping-corruption test selected a fixture without optional mapping metadata.
The test was corrected to use a fixture with that metadata, then the full
selection was rerun successfully. Earlier runs also exposed an incomplete
remapped test fixture and the retained common-name alias case. Neither
original chemical assertions nor frozen historical captures were weakened.
