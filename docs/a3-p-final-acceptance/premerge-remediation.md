# Pre-merge remediation

## Findings and corrections

1. The N-aryl test looked up an obsolete aggregate locant ID. It now selects the written locant by scope and text, retaining the nitrogen, actual bond and corrupted-bond assertions. The nested amide and N-substituted amine checks remain in the inventory suite.
2. The reconciler did not number a named alkanyl chain from its parent hydride. The shared alkanyl evidence producer verifies the chain, free-valence position and single boundary bond, retaining all equivalent numbered paths. The coverage audit independently scans written numeric tokens and requires an explained locant in the correct scope. The new regression removes or corrupts the mapping, atom, bond and interval.
3. The specialized acid lesson and shared skeleton producer both supplied root and saturation. The lesson producer records ownership of the chain count and the shared producer supplies the remaining facts once.
4. A walk starting at the attachment atom confused a free-valence position with a side-chain substitution. The shared classifier considers chains through the attachment atom, and the named-construction evidence distinguishes a hydride-derived alkanyl group from a substituted alkanyl group. An amino-containing enclosing group is assessed separately.

## Classification references

The [Blue Book P-29](https://iupac.qmul.ac.uk/BlueBook/P2.html) defines simple, compound and complex groups in P-29.1.1–P-29.1.3. P-29.3.2.1 covers terminal alkyl prefixes and P-29.3.2.2 covers other simple acyclic prefixes, including propan-2-yl and butan-2-yl. P-29.4.1 covers substitution into a simple substituent, including the alternative 1-methylethyl construction. P-29.5.1 covers substitution of a compound group into a substituent. The graph alone does not determine which written construction was used.

## Bilingual evidence

Ibuprofen before, English

> Propane identifies the three-carbon parent chain; the carboxyl group supplies the principal acid suffix. Its root is prop-. Its carbon bonds are single. The selected chain contains 3 carbons. Its root is prop-. Its carbon bonds are single.

After, English

> Propane identifies the three-carbon parent chain; the carboxyl group supplies the principal acid suffix. Its root is prop-. Its carbon bonds are single.

Before, Spanish

> Propan- identifica la cadena principal de tres carbonos; el grupo carboxilo aporta el sufijo del ácido. Su raíz es prop-. Sus enlaces carbono-carbono son simples. La cadena seleccionada contiene 3 carbonos. Su raíz es prop-. Sus enlaces carbono-carbono son simples.

After, Spanish

> Propan- identifica la cadena principal de tres carbonos; el grupo carboxilo aporta el sufijo del ácido. Su raíz es prop-. Sus enlaces carbono-carbono son simples.

The acid carbon remains C1 and the aryl attachment remains C2. The lesson and graph targets are recorded in [lessons.json](lessons.json).

Metoprolol previously omitted the internal free-valence locant. The verified offsets below are zero-based in the active name.

| Language | Parent offsets | Ring and nested offsets | Alkanyl offset |
| --- | --- | --- | --- |
| English | 0, 30, 57 | 3, 6 | 40 |
| Spanish | 0, 27, 54 | 3, 6 | 37 |

The inner C2 is the carbon bonded to N and two terminal carbons. Both equivalent terminal orderings are retained. The parent C2 carries OH. Removing the inner mapping leaves coverage incomplete even when the parent mapping remains. The constitutional graph and unspecified stereochemistry are unchanged.

## Reproduction

Run `node --experimental-strip-types --import ./scripts/register-test-bundled-loader.mjs --test tests/premerge-remediation.test.mjs tests/pedagogical-name-inventory.test.mjs`.
Set `ORGORUSH_AUDIT_OUTPUT` to this directory and run `node --experimental-strip-types scripts/audit-cross-family-acceptance.mjs` to regenerate the lesson evidence.

The historical capture manifest remains unchanged. `--verify` checks historical integrity. The separate `--check-source` still reports the pre-existing frozen-source mismatch for `.github/workflows/deploy-pages.yml`.

## Verification

| Check | Result |
| --- | --- |
| Relevant regression selection, including Legacy | 318 passed, 0 failed, 0 skipped |
| Original amide regression | Passed with all original scientific assertions |
| Combined Edge acceptance | 63 passed, 0 failed, 0 skipped |
| TypeScript | Passed |
| Production build, direct vinext CLI | Passed with existing route-classification and compatibility warnings |
| Pages build and validation | Passed, 4 validation tests |
| VALIDATION-014 historical integrity | Passed, 150 structures and 600 observations |
| Strict historical source comparison | Failed at the pre-existing deploy-pages workflow mismatch |

The first sandboxed Edge launch failed before assertions. The elevated run passed. An initial regression run used Vite SSR and timed out. The successful run used the repository's bundled test loader with `ORGORUSH_BUNDLED_TEST_LOADER=1`. The final Edge run used both original test files together with concurrency set to one.
