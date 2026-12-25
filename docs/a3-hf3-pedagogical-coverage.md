# A3-HF3 — Cobertura pedagógica

## Alcance y línea base

La base es el merge de #38, `12d4fe4041e1f66210f937a63a89b12e8285885e`, que contiene el candidato HF2 `0e1747d3ebead5a4671471a04b81ec0d99c55615`. Se conserva la cobertura nomenclatural existente. La aceptación manual y la prueba táctil física siguen pendientes.

## Auditoría del recorrido

El grafo importado por OpenChemLib alimenta el análisis funcional y el análisis de estructura. En `app/page.tsx`, el nombre activo, su perfil y la disponibilidad de evidencia determinan la elección entre el modelo reconciliado (`buildValidatedPriorityReasoning`), el estructural parcial (`buildStructuralPriorityReasoning`) y los pasos locales. Los adaptadores específicos, entre ellos el de purina, alimentan el modelo reconciliado. Los fragmentos y sus mapas de objetivos llegan a `ReasoningNameFragmentView`, `ReasoningHierarchyView` y al resaltado de ambas representaciones.

La inspección de la aplicación compilada en main y del candidato mostró que los resultados internos por sí solos no garantizaban controles visibles. En particular, el E2E de HF2 suministraba nombres mediante respuestas simuladas para cafeína y paracetamol y comprobaba principalmente existencia de pasos y enlaces. El idioma podía cambiar el nombre activo y la ruta. El nuevo E2E registra esa ruta en cada combinación y comprueba los objetivos de selección.

## Incidencias

| Incidencia | Causa confirmada y cambio | Estado |
| --- | --- | --- |
| PCI-001 | La clasificación distinguía los oxígenos, pero el modelo local carecía de objetivos separados y la ruta reconciliada podía omitirlos. Se proyectan roles y regiones desde la conectividad en ambas rutas. Se evita separar una porción cuando un ciclo impide hacerlo. | Verificación de interfaz mediante E2E |
| PCI-002 | La ruta local conservaba la numeración sin controles de heteroátomos. Se añaden referencias estructurales del anillo y de sus posiciones verificadas, con elemento real y objetivo individual. | Verificación de interfaz mediante E2E |
| PCI-003 | El formateador local `formatHeterocycleNitrogenPrefixes` emite N para sustitución sobre nitrógeno. La numeración estructural identifica N1. No se ha demostrado que la construcción literal del nombre local sea equivalente a la referencia numérica en todos los perfiles. Se conserva la explicación de unión a N1. | Parcialmente corregida |
| PCI-004 | El mapa reconciliado podía presentar posiciones individuales junto a grupos ya explicados. Se agrupan los heteroátomos y las fusiones y se conservan las posiciones individuales en divulgación secundaria. | Verificación de interfaz mediante E2E, ruta reconciliada simulada |
| PCI-005 | Algunas decisiones de purina reutilizan las mismas frases en el texto y en la justificación. Se conserva la evidencia accesible y se evita repetir la explicación de los controles individuales de numeración fusionada. Persisten posibles repeticiones en otros pasos. | Parcialmente corregida |
| PCI-006 | El respaldo de la etiqueta estereoquímica interpolaba el ID del grafo. Ahora utiliza una referencia visual comprensible cuando falta un localizador verificado. Los IDs técnicos se conservan. | Verificación de interfaz mediante E2E |
| PCI-007 | Los pasos locales podían terminar sin relacionar el nombre visible con las decisiones anteriores. Se incorpora una conclusión integrada, con términos nitrogenados cuando están disponibles. La síntesis completa continúa dependiendo de la evidencia reconciliada. | Parcialmente corregida |
| PCI-008 | El modelo estructural presentaba nombres de motivos aromáticos como sustituyentes. Se identifican como referencias estructurales y se conservan sus selecciones. La ausencia de reconciliación impide afirmar una composición nominal completa. | Verificación de interfaz mediante E2E |
| PCI-009 | Las rutas utilizaban diferentes proyecciones de la evidencia. La función compartida proyecta roles funcionales sobre los pasos activos y mantiene separados los objetivos estructurales y los intervalos nominales. | Parcialmente corregida, limitada a la evidencia disponible |

## Evidencia normativa

El [Blue Book P-2](https://iupac.qmul.ac.uk/BlueBook/P2.html), P-22.2.1 y sus tablas, recoge morfolina, piperidina y piperazina como nombres preferidos. P-25.3.3 distingue la numeración fusionada convencional y sus excepciones. [P-1](https://iupac.qmul.ac.uk/BlueBook/P1.html), P-14.3 y P-14.4, define los tipos y la comparación de localizadores. [P-10](https://iupac.qmul.ac.uk/BlueBook/P10.html) y [P-6](https://iupac.qmul.ac.uk/BlueBook/P6.html) describen los localizadores de heteroátomos y la sustitución en funciones amina y amida.

La posición 1 de la piperidina pertenece al nitrógeno. En una amina acíclica o una amida, N puede identificar el nitrógeno funcional. La referencia numérica 1-etil-3-metilpiperidina y la salida local N-etil-3-metilpiperidina describen la misma conectividad pretendida, pero no se certifica aquí la condición de nombre preferido de la segunda forma. La discrepancia normativa permanece abierta. No se ha cambiado el generador ni el perfil por esa incertidumbre.

Se contrastaron 40 pares de nombre y estructura con respuestas independientes de OPSIN, conservadas en `tests/fixtures/a3-hf3-opsin.json`. La comparación canónica incluye la estereoquímica. Para testosterona se usaron las dos estructuras de referencia auditadas de la aplicación. OPSIN no certifica la condición de nombre preferido.

## Validación y límites

La matriz contiene 16 casos principales, 8 de generalización, 4 de reserva y 13 de regresión. Se ejecuta en español e inglés, con ambas representaciones, escritorio y emulación móvil. Los nombres externos de cafeína y paracetamol se suministran mediante fixtures identificados. Se comprueba también la disponibilidad local de ambos. El resto utiliza respuestas externas vacías. No se ha validado la disponibilidad de servicios externos reales ni la interacción táctil física.

El workflow `A3-HF3 pedagogical coverage` publica capturas y resultados por SHA. La comparación compila la base de la solicitud de cambios. Las métricas de propiedades renderizadas se generan mediante `scripts/audit-a3-hf3-rendered.mjs`. Los indicadores textuales requieren revisión humana y no miden aprendizaje o carga cognitiva.

La aceptación manual debe revisar especialmente las etiquetas de piperidina, la síntesis de nombres locales y la justificación de cafeína. A3 puede cerrarse tras esa aceptación y la revisión del candidato. La transición propuesta es A4.1 después de la aprobación humana.
