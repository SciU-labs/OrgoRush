# Evidence review

The [generated inventory](coverage-evidence.json) records exact scopes, atom and bond IDs, written spans and decision dependencies. IDs refer to the graphs in [the audit script](../../scripts/audit-cross-family-coverage.mjs). Run it with `ORGORUSH_COVERAGE_SUMMARY` set to the desired output path and Node's `--experimental-strip-types` flag.

## Classification

| Lesson | Before | After |
| --- | --- | --- |
| Ibuprofen, English | unverified | complete |
| Ibuprofen, Spanish | unverified | unverified |
| Metoprolol, English and Spanish | partial | complete |

These are pedagogical coverage classifications for reconciled names, not new chemical validation or a claim of preferred-name status.

## Decision review

| Decision or unit | Purpose and rule | Available and required evidence | Resolution |
| --- | --- | --- | --- |
| `aryl.locants` / `aryl-prefix.locants` | Distinguish attachment from internal numbering, P-14.3, P-29.5.1 | The reconciled graph had the ring attachment and rooted alkyl graph. The initial digits were incorrectly interpreted in the containing scope. | Provenance defect. The attachment to the acid chain, the ring position and the rooted chain position now have separate spans and atom mappings. |
| `numbering.written:aryl.written.0` / `numbering.written:aryl-prefix.written.0` | Explain internal locants, P-14.3, P-46.1.2 | The ring numbering and the rooted alkyl backbone establish the respective positions. An exact written interval and a verified composition decision are required. | Linked to the corresponding graph-backed composition stages. Equivalent rooted paths are not asserted to be a unique choice. |
| `group-6.locants` / `group-3.locants` | Locate methoxy within ethyl and ethyl within the ring, P-14.3, P-63.2.2.2, P-29.5.1 | Verified composition decisions and exact graph bindings existed, but were integrated after the stage audit. | Auditor ordering defect. Reaudit the final presented decisions and their scopes. Methoxy is a retained simple prefix under P-63.2.2.2. |
| `name.assembly` | Assemble the written name, P-59.1.7 | Requires all constituent units to be explained, including distinct scopes. | The whole-name decision is produced only after the final composition evidence is linked. |
| Spanish aryl-acid inventory | Bind the localized spelling to graph evidence | The existing generated Spanish presentation is available. A reconciled localized component tree with exact offsets is missing for this construction. | Provenance limitation remains unverified. No translated offsets are inferred. |

## Chemical review

For the acid example, the carboxyl carbon is C1 of the three-carbon chain and the aryl group attaches at C2. The phenyl attachment defines ring C1 and its para substituent is at C4. The rooted four-carbon alkyl group has a three-carbon backbone and a methyl branch at C2. The two equivalent terminal methyl paths do not establish a unique backbone. The graph has a stereogenic acid-chain C2 without a specified configuration.

For the alcohol example, the hydroxyl-bearing three-carbon parent has OH at C2 in either direction. The complete prefixes distinguish the orientations. The phenoxy group attaches through O; its ring has the ethyl substituent at C4 and methoxy at ethyl C2. The other parent attachment is through N, bearing propan-2-yl. Alphabetical citation compares the complete prefixes, with phenoxy before propan-2-ylamino. The alcohol stereocenter has no specified configuration. No R/S assignment is inferred.

The acid chain is selected because it contains the principal characteristic group; the ring does not. The alcohol chain contains the principal OH. Candidate chain length must be assessed within the relevant parent or rooted substituent scope. The rooted alkyl paths and the alcohol's orientation comparison are separate decisions.

## Normative references

- [Blue Book P-1](https://iupac.qmul.ac.uk/BlueBook/P1.html), P-14.3 and P-14.4 cover placement and numbering of locants. Lowest sets are compared at the first difference, not by summing.
- [Blue Book P-2](https://iupac.qmul.ac.uk/BlueBook/P2.html), P-29.1 and P-29.5 distinguish simple, compound and complex substituents and describe substitution within them.
- [Blue Book P-4](https://iupac.qmul.ac.uk/BlueBook/P4.html), P-44.3.2 and P-46.1.2 place chain length ahead of unsaturation in their respective applicable comparisons. The criteria apply in order and a tie does not decide a comparison.
- [Blue Book P-5](https://iupac.qmul.ac.uk/BlueBook/P5.html), P-59.1.4–P-59.1.8 cover the parent, prefix citation, assembly and stereodescriptors. P-59.2.1.8 describes subsidiary substituents. P-59.2.1.6 addresses competition when the principal group occurs in both chain and ring and is not evidence of such competition here.
- [Blue Book P-6](https://iupac.qmul.ac.uk/BlueBook/P6.html), P-63.2.2.2 retains methoxy as a simple prefix.

The generated evidence supports the mapped decisions. It does not independently establish every possible parent comparison or a complete preferred-name proof. Existing chemistry validation and Legacy behavior remain separate.

## Generalization and limitations

The new tests exercise a longer acid chain, a different ring substitution position, both language presentations of the alcohol, incorrect written locants and missing graph evidence. Existing tests retain equivalent orientations, ambiguous or unsupported evidence, the ten exact-interaction fixtures and the 15 registered heterocyclic parents. Complete coverage of one lesson does not imply completeness for other naming routes.

## Local verification

| Check | Result |
| --- | --- |
| TypeScript and production build | Passed |
| Pages build and validation | Passed, 4 validation tests |
| Selected cross-family, A3-P, Legacy and historical regressions | 97 passed, 0 failed, 0 skipped |
| Edge presentation and progressive suites | 63 passed, 0 failed, 0 skipped |
| Historical integrity | 150 structures, 600 observations, integrity passed, `sourceTreeChecked:false` |
| Frozen capture source comparison | Failed on `.github/workflows/deploy-pages.yml`, which differs from the original capture |

The first browser run overlapped builds and had HTTP navigation failures. A subsequent run used an older Pages build and exposed an extra aryl-acid link. The final run used rebuilt Pages output and passed all 63 tests. No test assertions were relaxed.

## Review readiness

The changes are ready for independent review of the scoped evidence and its normative interpretation. Spanish aryl-acid coverage remains unverified until exact localized component offsets can be established. Full preferred-name proof and independent review of every supported family remain outside the demonstrated coverage.
