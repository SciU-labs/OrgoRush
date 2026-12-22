# A3-R3-R1 · Correcciones de aceptación manual

Base comparativa fija `68cfccb5da54156a3cdf7dec5981c6450eacd7d5`, candidato del PR #34. Se conserva el estado borrador hasta la revisión del propietario. No se inicia A4.

## Incidencias y decisiones

| Incidencia | Causa y corrección | Evidencia |
| --- | --- | --- |
| MAC-001 | La ruta genérica interpolaba una porción del nombre N-sustituido y clasificaba los localizadores sin distinguir el nitrógeno funcional. La presentación usa el enlace N–sustituyente y las numeraciones reconciliadas de cada ámbito. Los carbonos de referencia siguen disponibles. | Prueba de amida y selección exacta de N, C3 y C4. |
| MAC-002 | Los controles del sistema fusionado heredaban la explicación de una misma decisión. La explicación común permanece en la etapa y los anillos y enlaces conservan controles individuales en una expansión. | Prueba de sistema fusionado y objetivos. |
| MAC-003 | Los componentes internos compartían el nivel visual con sustituyentes completos. Se agrupan los controles cuya relación padre–componente y pertenencia atómica están verificadas. | Fluoxetina, navegación y objetivos secundarios. |
| MAC-004 | Algunas explicaciones interpolaban nombres ingleses y fórmulas genéricas de enlace. Se localizan los términos del componente y el grupo aciloxi se describe mediante su oxígeno de unión cuando el grafo lo confirma. Las referencias conservan su identificador. | Aspirina y aminas en ES/EN. |
| MAC-005 | Los controles numerados seguían el orden de creación de componentes. Se ordenan numéricamente solo las posiciones clasificadas del mismo ámbito. Los localizadores heteroatómicos y las decisiones químicas conservan su orden. | TNT y anillo triclorado. |
| MAC-006 | Dos resúmenes de ensamblaje repetían información sobre límites y orden. Se conserva la decisión completa en la cobertura y se presenta una sola explicación de ensamblaje cuando existe la explicación por ámbitos. Las conexiones anidadas nombran su anillo. | Metoprolol, fluoxetina y pruebas de derivación. |

La clasificación es opcional y depende de evidencia estructural. Las rutas sin evidencia suficiente conservan los controles existentes. No se modifican los algoritmos de nomenclatura, las prioridades CIP ni el inventario de nombres. Los identificadores y objetivos visuales siguen perteneciendo a las decisiones originales.

## Archivos y pruebas

La presentación se concentra en `app/manual-acceptance-presentation.ts`, integrada desde `app/reasoning-derivation-adapter.ts`. `app/page.tsx` y `app/reasoning-name-fragments.ts` conservan los controles accesibles y las expansiones. Las correcciones de texto se encuentran en `app/component-pedagogy-evidence.ts`, `app/substituent-composition-pedagogy.ts`, `app/numbered-attachment-decisions.ts`, `app/name-construction-pedagogy.ts` y `app/pedagogical-decision-model.ts`.

Las pruebas específicas están en `tests/a3-r3-r1-manual-acceptance.test.mjs` y `tests/e2e/a3-r3-r1-acceptance.e2e.mjs`. La matriz visual usa `tests/e2e/a3-r3-r1-visual.e2e.mjs`. Incluye diez casos de aceptación y cuatro reservas, ES/EN, ambas representaciones y escritorio/viewport móvil. La captura comparativa fija la base A3-R3 en el workflow `a3-r3-r1-acceptance.yml`. El artefacto incluye capturas y métricas JSON y Markdown generadas por `scripts/a3-r3-r1-compare.mjs`.

## Límites de la evidencia

Las métricas DOM describen controles visibles, ocultos, ámbitos explícitos, textos repetidos y enlaces renderizados. Una coincidencia textual no demuestra equivalencia semántica. Los objetivos se contrastan con el grafo mediante pruebas del modelo y de interacción. La emulación móvil cubre dimensiones de pantalla; la aceptación táctil en un dispositivo físico permanece pendiente. No se ha medido carga cognitiva en estudiantes.

## Comparación local con A3-R3

La tabla recoge las capturas en español con las expansiones cerradas. El artefacto del workflow contiene la matriz completa en ambos idiomas y las capturas con expansiones abiertas.

| Caso y etapa | Visibles antes → después | Secundarios después | Repeticiones de explicación antes → después |
| --- | ---: | ---: | ---: |
| Amida N-sustituida, numeración | 7 → 4 | 4 | 0 → 0 |
| Naftalen-2-ol, sistema fusionado | 5 → 1 | 4 | 4 → 0 |
| Fluoxetina, sustituyentes | 10 → 3 | 7 | 0 → 0 |
| Ibuprofeno, numeración | 3 → 3 | 5 | 0 → 0 |
| TNT, numeración | 4 → 4 | 0 | 0 → 0 |
| Aspirina, sustituyentes | 5 → 5 | 0 | 0 → 0 |

En la amida se identifican tres ámbitos explícitos después de la corrección. En fluoxetina permanecen cuatro enlaces nomenclaturales a la etapa de sustituyentes. Las pruebas de interacción verifican los objetivos individuales y la apertura de controles secundarios. El recuento de controles sin ámbito explícito sirve como indicador de revisión y no determina por sí solo la ambigüedad. La equivalencia semántica se revisa mediante las decisiones y los objetivos estructurales.

## Validación

Las ocho pruebas focalizadas, TypeScript, las compilaciones de producción y Pages, la validación de Pages, las regresiones E2E A3-R1/R2/R3 y el E2E general aprobaron localmente. La auditoría histórica verificó 150 estructuras y 600 observaciones. La matriz visual cubrió 14 estructuras en ES/EN, ambas representaciones y dos tamaños de pantalla.

La ejecución integral local por cuatro grupos registró 4.354 aprobadas, cinco omitidas y tres fallidas de 4.362. Dos fallos correspondían a las explicaciones de ensamblaje y se corrigieron con una conclusión breve que conserva el nombre activo y el orden localizado. Las pruebas afectadas se repiten de forma focalizada. La prueba de procesos independientes del generador registró `ETIMEDOUT` en su límite de 30 segundos, también en la repetición focalizada. La causa del tiempo excedido queda pendiente de confirmar. La suite remota verifica el SHA final tras las correcciones.

El PR #34 ya estaba fusionado al publicar esta intervención. Los resultados y artefactos del seguimiento están en los [checks del PR #35](https://github.com/SciU-labs/OrgoRush/pull/35/checks). La aceptación manual permanece pendiente.
