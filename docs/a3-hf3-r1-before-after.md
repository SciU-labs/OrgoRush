# A3-HF3-R1 — Comparación pendiente de aceptación

Los resultados siguientes se reconstruyeron con la cafeína `1,3,7-trimethylpurine-2,6-dione`, respuesta nominal simulada y la interfaz española compilada. La base de esta comparación es el código anterior a la PR #39, `12d4fe4041e1f66210f937a63a89b12e8285885e`. El candidato se ejecutó desde el árbol local de R1, todavía sin SHA definitivo.

| Intervalo anterior | Propietario anterior | Resultado actual | Estado |
| --- | --- | --- | --- |
| `1`, `3`, `7` | Numeración de purina, N1, N3 y N7 | Enlaces individuales `1`, `3`, `7` | Restaurados y comprobados con sus átomos |
| `-trimethyl` | Sustituyentes metilo | `-trimethyl` | Conservado |
| `purine` | Padre fusionado | `purine` | Conservado |
| `2`, `6` | Numeración de purina, C2 y C6 | Enlaces individuales `2`, `6` | Restaurados y comprobados con sus átomos |
| `one` | Carbonilos | `one` | Conservado |

La clasificación secundaria de posiciones fusionadas marca las referencias sin intervalo como estructurales en `renderCommonPedagogy`. La generación de navegación FULL omite referencias estructurales. Esta interacción explica la desaparición de los enlaces individuales. La restitución exige que el intervalo escrito del componente y el mapa reconciliado del padre coincidan con el control estructural. Una prueba de interfaz comprobó los cinco resaltados y la apertura de los controles secundarios.

En 4-(2-hidroxietil)fenol desaparecieron las decisiones `numbering.structural.assignment.graph:aromatic substituent fragment:1,2,3,4,5,9,10` y `substituent-composition:graph:aromatic substituent fragment:1,2,3,4,5,9,10`. Su consolidación como motivo estructural requiere revisión de la explicación y de su objetivo.

La comparación completa de las ocho estructuras, incluyendo capturas vinculadas al SHA definitivo y objetivos seleccionados, sigue pendiente.
