# CIP diagnostic

Engine `47d84364cedf8f496b1fa5bf27a367b855935176`. Corpus `OrgoRush fixtures v1`.

25 structures, 25 observations. Invariance failures: 0.

| Outcome | Count |
|---|---:|
| correct-sufficient | 22 |
| correct-incomplete | 1 |
| incorrect-configuration | 0 |
| unresolved | 1 |
| out-of-scope | 0 |
| import-error | 1 |
| unverifiable | 0 |

| Case | Unit | Expected | Observed | Proof depth | Outcome | Limitations |
|---|---|---|---|---:|---|---|
| halogens | 2 | R | R | 1 | correct-sufficient |  |
| alcohol | 2 | R | R | 2 | correct-sufficient |  |
| reverse | 3 | R | R | 2 | correct-sufficient |  |
| explicit-h | 2 | R | R | 2 | correct-sufficient |  |
| enantiomer | 2 | S | S | 2 | correct-sufficient |  |
| th-third | 3 | R | R | 3 | correct-sufficient |  |
| th-fourth | 4 | R | R | 4 | correct-sufficient |  |
| hierarchy | 2 | S | S | 3 | correct-sufficient |  |
| breadth | 2 | R | R | 2 | correct-sufficient |  |
| vinyl | 3 | S | S | 2 | correct-sufficient |  |
| carbonyl | 3 | S | S | 2 | correct-sufficient |  |
| cycle | 2 | S | S | — | correct-incomplete | No complete pedagogical comparison |
| aryl | 2 | S | S | 2 | correct-sufficient |  |
| kekule | 2 | S | S | 2 | correct-sufficient |  |
| ez-one | 2–3 | E | E | 1 | correct-sufficient |  |
| ez-opposite | 2–3 | Z | Z | 1 | correct-sufficient |  |
| ez-deep | 3–7 | Z | Z | 3 | correct-sufficient |  |
| ez-reverse | 2–3 | Z | Z | 3 | correct-sufficient |  |
| ez-fourth | 4–9 | Z | Z | 4 | correct-sufficient |  |
| equivalent | 2–3 | nonstereogenic | nonstereogenic | — | correct-sufficient |  |
| isotope | 1 | R | — | — | import-error | La estructura contiene isótopos explícitos que el editor todavía no admite. No se importó para evitar alterar su identidad química. |
| ez-long-tie | 12–25 | Z | — | — | unresolved | No complete pedagogical comparison / No resolved ligand order |
| ez-both-deep | 3–7 | Z | Z | 3 | correct-sufficient |  |
| ez-fifth | 5–11 | Z | Z | 5 | correct-sufficient |  |
| th-distal-carbonyl | 2 | S | S | 3 | correct-sufficient |  |
