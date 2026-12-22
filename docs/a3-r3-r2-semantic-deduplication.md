# A3-R3-R2 · Deduplicación semántica

Base de comparación: PR [#35](https://github.com/SciU-labs/OrgoRush/pull/35), fusión `768a40fd85f36e4d1b945b13aa66a84f89b22a64`. Su árbol coincide con el candidato validado `887a0e958cade0fc5e3eefecb03e59ccc480c730`.

## Decisiones

| Incidencia | Resultado y evidencia |
|---|---|
| SCD-001 | El comparador exige identidad semántica, tipo de decisión, ámbito, finalidad de presentación, explicación y conjuntos exactos de átomos, enlaces y localizadores. Sin evidencia conserva ambos controles. Los alias conservan sus objetivos originales. |
| SCD-002 | Se mantienen los tres sustituyentes principales de fluoxetina. N-metil selecciona el carbono del grupo, el control estructural N-metilo incluye el N y el enlace N–C. El localizador 4 selecciona un átomo, mientras que el control estructural del localizador incluye CF₃ y sus enlaces. El fenoxi completo incluye la unión a la cadena, el anillo estructural no. El enlace éter, el núcleo aromático y el grupo trifluorometilo aportan selecciones diferentes. Se conservan. |
| SCD-003 | Los desplegables solo aparecen si existen controles secundarios. Los objetivos originales siguen disponibles y la selección de un alias revela su control canónico. |
| SCD-004 | Cuando una etapa anterior explica una rama interna y se verifican las uniones al padre, la etapa de sustituyentes resume esas uniones. Se conservan las decisiones previas, las referencias y los controles. |
| SCD-005 | Una cadena interna de un carbono sin ramificaciones recibe una explicación breve de su unión. Las cadenas con decisiones internas conservan la explicación de numeración. |
| SCD-006 | Se sustituyen referencias técnicas visibles por explicaciones de grupos, enlaces y límites de la evidencia. Se conservan las incertidumbres. |
| SCD-007 | La conclusión, condicionada a la cobertura completa, reúne los componentes pertinentes y presenta el nombre una vez. La cobertura química no cambia. |

El comparador se prueba con alias equivalentes y con diferencias de ámbito, finalidad, localizadores y selección. La matriz y las pruebas de navegación están en `tests/a3-r3-r2-semantic-deduplication.test.mjs` y `tests/e2e/a3-r3-r2-navigation.e2e.mjs`.

## Comparación

La tabla recoge los recuentos del modelo ES frente a #35. «Secundarios» incluye controles complementarios. Las selecciones conservadas son referencias con objetivo en el modelo, no una medición de uso por estudiantes.

La [comparación completa ES/EN](a3-r3-r2-evidence/comparison.md) incluye las dieciséis estructuras.

| Caso | Principales | Secundarios | Desplegables | Consolidaciones | Objetivos |
|---|---:|---:|---:|---:|---:|
| Fluoxetina | 5 → 5 | 9 → 9 | 2 → 2 | 0 → 0 | 23 → 23 |
| Metoprolol | 5 → 5 | 4 → 4 | 1 → 1 | 0 → 0 | 26 → 26 |
| Amida N-sustituida | 3 → 3 | 4 → 4 | 1 → 1 | 0 → 0 | 12 → 12 |
| Naftalen-2-ol | 2 → 2 | 13 → 13 | 2 → 2 | 0 → 0 | 19 → 19 |

El indicador de términos técnicos buscados en ES pasa de 1 a 0 en fluoxetina y de 2 a 0 en naftalen-2-ol. La repetición literal medida por el script es 0 → 0 en los cuatro casos.

No se encontraron alias eliminables en estos cuatro casos con el criterio estricto. La prueba positiva de consolidación usa controles equivalentes explícitos. La coincidencia visual de etiquetas o regiones no basta para retirar controles.

El flujo `A3-R3-R2 semantic acceptance` publica el artefacto `a3-r3-r2-visual-evidence` con capturas antes y después, datos por idioma y caso, y `comparison.md`. Las capturas muestran las regiones de controles con desplegables cerrados y abiertos, en ambas vistas y tamaños. La matriz incluye doce estructuras y cuatro reservas. El viewport móvil es emulado, sin prueba táctil en dispositivo físico.

Muestras de escritorio, vista semidesarrollada, desplegables abiertos

| Caso | ES | EN |
|---|---|---|
| Fluoxetina | [Antes](a3-r3-r2-evidence/before-fluoxetine-es-semi-desktop-expanded.png) · [Después](a3-r3-r2-evidence/after-fluoxetine-es-semi-desktop-expanded.png) | [Before](a3-r3-r2-evidence/before-fluoxetine-en-semi-desktop-expanded.png) · [After](a3-r3-r2-evidence/after-fluoxetine-en-semi-desktop-expanded.png) |
| Metoprolol | [Antes](a3-r3-r2-evidence/before-metoprolol-es-semi-desktop-expanded.png) · [Después](a3-r3-r2-evidence/after-metoprolol-es-semi-desktop-expanded.png) | [Before](a3-r3-r2-evidence/before-metoprolol-en-semi-desktop-expanded.png) · [After](a3-r3-r2-evidence/after-metoprolol-en-semi-desktop-expanded.png) |
| Amida N-sustituida | [Antes](a3-r3-r2-evidence/before-amide-es-semi-desktop-expanded.png) · [Después](a3-r3-r2-evidence/after-amide-es-semi-desktop-expanded.png) | [Before](a3-r3-r2-evidence/before-amide-en-semi-desktop-expanded.png) · [After](a3-r3-r2-evidence/after-amide-en-semi-desktop-expanded.png) |
| Naftalen-2-ol | [Antes](a3-r3-r2-evidence/before-naphthol-es-semi-desktop-expanded.png) · [Después](a3-r3-r2-evidence/after-naphthol-es-semi-desktop-expanded.png) | [Before](a3-r3-r2-evidence/before-naphthol-en-semi-desktop-expanded.png) · [After](a3-r3-r2-evidence/after-naphthol-en-semi-desktop-expanded.png) |

## Límites

Los recuentos de texto repetido y términos técnicos son indicadores literales. No se ha realizado un estudio de carga cognitiva con usuarios. La consolidación requiere un identificador semántico compartido y evidencia completa. Las selecciones estructurales diferentes se mantienen disponibles. Se respetan los límites de soporte existentes y los perfiles normativos.

La recomendación sobre el cierre definitivo depende de los checks y de la aceptación manual del candidato. El PR permanece en borrador.
