# CIP diagnostic

Engine `d155612acd74c30ba2f5ed13546ac63e7dbc5c4f`. Corpus `OrgoRush fixtures v1`.

22 structures, 22 observations. Invariance failures: 0.

| Outcome | Count |
|---|---:|
| correct-sufficient | 12 |
| correct-incomplete | 8 |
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
| th-third | 3 | R | R | — | correct-incomplete | No complete pedagogical comparison |
| th-fourth | 4 | R | R | — | correct-incomplete | No complete pedagogical comparison |
| hierarchy | 2 | S | S | — | correct-incomplete | No complete pedagogical comparison |
| breadth | 2 | R | R | 2 | correct-incomplete | Assignment inspector and pedagogical decision rank different ligand roots / Ranked roots disagree with reviewed order |
| vinyl | 3 | S | S | 2 | correct-sufficient |  |
| carbonyl | 3 | S | S | 2 | correct-sufficient |  |
| cycle | 2 | S | S | — | correct-incomplete | No complete pedagogical comparison |
| aryl | 2 | S | S | 2 | correct-sufficient |  |
| kekule | 2 | S | S | 2 | correct-sufficient |  |
| ez-one | 2–3 | E | E | 1 | correct-sufficient |  |
| ez-opposite | 2–3 | Z | Z | 1 | correct-sufficient |  |
| ez-deep | 3–7 | Z | Z | — | correct-incomplete | No complete pedagogical comparison |
| ez-reverse | 2–3 | Z | Z | — | correct-incomplete | No complete pedagogical comparison |
| ez-fourth | 4–9 | Z | Z | — | correct-incomplete | No complete pedagogical comparison |
| equivalent | 2–3 | nonstereogenic | nonstereogenic | — | correct-sufficient |  |
| isotope | 1 | R | — | — | import-error | La estructura contiene isótopos explícitos que el editor todavía no admite. No se importó para evitar alterar su identidad química. |
| ez-long-tie | 12–25 | Z | — | — | unresolved | No complete pedagogical comparison / No resolved ligand order |
