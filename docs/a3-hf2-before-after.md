# A3-HF2 — Comparación y aceptación

## Método

La base es `573378d8c31225e397d58d6224f2ad7784943758`, último `origin/main` consultado al iniciar. La matriz usa los SMILES y nombres ingleses de `tests/fixtures/a3-hf2-cases.mjs`. Los resultados completos ES/EN, textos y controles están en [before.json](evidence/a3-hf2/before.json) y [after.json](evidence/a3-hf2/after.json).

La auditoría ejecuta la presentación local y, cuando procede, la derivación estructural de respaldo. También intenta reconciliar por separado el nombre de referencia con el grafo. La columna de referencia indica el resultado de esa operación, sin convertir la ruta local en FULL. La reconciliación no demuestra por sí sola la categoría de nombre preferido IUPAC.

## Matriz principal

| Estructura | Ruta local antes → después | Nombre de referencia | Pasos / controles / repeticiones antes → después |
| --- | --- | --- | --- |
| Metoxietano | PARTIAL → PARTIAL | UNSUPPORTED | 3/2/0 → 3/2/0 |
| N-etil-N-metilpropan-1-amina | PARTIAL → PARTIAL | UNSUPPORTED | 4/5/2 → 4/6/0 |
| N-metilacetamida | FULL → FULL | FULL | 4/3/1 → 4/4/0 |
| Acetato de etilo | PARTIAL → PARTIAL | UNSUPPORTED | 3/3/0 → 3/3/0 |
| Ácido acético | PARTIAL → PARTIAL | UNSUPPORTED | 3/3/0 → 3/3/0 |
| 1-etil-3-metilpiperidina | PARTIAL → PARTIAL | UNSUPPORTED | 4/2/0 → 4/2/0 |
| Piridina | PARTIAL → PARTIAL | UNSUPPORTED | 2/0/0 → 2/0/0 |
| Morfolina | PARTIAL → PARTIAL | UNSUPPORTED | 1/0/0 → 1/0/0 |
| 1,3,5-triclorobenceno | FULL → FULL | FULL | 3/3/0 → 3/3/0 |
| 4-nitrofenol | PARTIAL → PARTIAL | UNSUPPORTED | 4/5/0 → 4/5/0 |
| Paracetamol | PARTIAL → PARTIAL | FULL | 3/2/0 → 3/2/0 |
| Cafeína | PARTIAL → PARTIAL | FULL | 4/7/0 → 3/6/0 |

Los nombres locales y los nombres suministrados pueden diferir. En particular, la ruta local de paracetamol produce «N-metiletanamida» y la de cafeína carece de nombre. La prueba visual de ambas utiliza el nombre inglés suministrado y reconciliado mediante el flujo de entrada de nombres. La corrección del generador local queda como incidencia independiente. Los datos de nombres locales están registrados en los JSON.

## Generalización y regresión

| Conjunto | Local antes y después | Referencia antes y después |
| --- | --- | --- |
| Principal, 12 | 2 FULL, 10 PARTIAL | 4 FULL, 8 UNSUPPORTED |
| Generalización, 8 | 1 FULL, 7 PARTIAL | 1 FULL, 7 UNSUPPORTED |
| Reserva, 4 | 1 FULL, 3 PARTIAL | 1 FULL, 3 UNSUPPORTED |
| Regresión, 10 | 1 FULL, 9 PARTIAL | 9 FULL, 1 UNSUPPORTED |

La reserva se mantiene separada de los casos de diseño. La regresión incluye metoprolol, fluoxetina, ibuprofeno, aspirina, naftalen-2-ol, TNT, R, S, configuración no especificada y 4-(2-hidroxietil)fenol. Las listas de estructuras y los resultados por idioma están en los archivos enlazados. Una referencia UNSUPPORTED indica que el reconciliador no certificó ese nombre concreto.

## Métricas de presentación

Suma de la matriz principal, por idioma. ES y EN produjeron los mismos recuentos.

| Métrica | Antes | Después |
| --- | ---: | ---: |
| Etapas | 38 | 37 |
| Controles primarios según el modelo | 35 | 36 |
| Secundarios clasificados | 0 | 0 |
| Sin clasificación explícita | 35 | 36 |
| Textos literalmente repetidos | 3 | 0 |
| Identidades semánticas duplicadas | 0 | 0 |
| Controles con intervalo nominal | 26 | 28 |
| Controles con átomos asociados | 22 | 23 |
| Referencias distintas a átomos, sumadas por estructura | 49 | 49 |
| Referencias distintas a enlaces, sumadas por estructura | 15 | 19 |
| Etapas con explicación | 38 | 37 |

El script cuenta como primarios los controles sin nivel explícito. Las categorías se solapan y los recuentos describen los modelos de presentación, incluidos los respaldos estructurales. Los intervalos y las regiones no representan necesariamente la totalidad de las referencias disponibles en la interfaz. La inspección de etiquetas y roles se complementa con pruebas negativas y capturas. Se corrigieron las etiquetas C aplicadas a heteroátomos en las rutas intervenidas y la repetición literal en la amina y la amida. No se ha medido aprendizaje ni carga cognitiva.

## Evidencia visual y reproducción

El workflow **A3-HF2 heteroatom pedagogy** publica el artefacto `a3-hf2-evidence` del PR. Los archivos `before-` y `after-` usan el índice de la matriz, idioma, vista y tamaño. Los PNG muestran el panel y la molécula. `targets/` contiene selecciones individuales del candidato con sus etiquetas y capturas de la etapa y de la molécula cuando existe un control visible. Los JSON registran texto y soporte. Móvil corresponde a emulación de tamaño de pantalla. Queda pendiente la aceptación táctil física.

La prueba E2E recorre las doce estructuras, ES/EN, dos representaciones y dos tamaños. Para las referencias de paracetamol y cafeína emplea respuestas simuladas del servicio de nombres. La simulación permite verificar la interfaz y la reconciliación sin depender de la red durante la prueba.

Para reproducir las métricas del candidato, ejecutar `node scripts/build-a3-audit-page.mjs` y `node scripts/audit-a3-hf2.mjs`. Para la base, establecer `A3_BASELINE=1` y `A3_BASELINE_ROOT` con la ruta al checkout base antes de ambos comandos. El workflow construye ambas versiones y publica sus resultados.

## Aceptación recomendada

Revisar visualmente las uniones del metoxi, los grupos N-etil y N-metil, el nitrógeno amídico, los dos oxígenos del éster, el carboxilo, N1 de los heterociclos, O1/N4 de morfolina, los cloros colectivos, el enlace C–N del nitro, la sustitución sobre N del paracetamol y la jerarquía purínica de cafeína. Cuando una ruta carece de control individual verificable, revisar la explicación y la selección colectiva disponible. Comprobar también la discrepancia nominal de piperidina y la advertencia de localización de cafeína.
