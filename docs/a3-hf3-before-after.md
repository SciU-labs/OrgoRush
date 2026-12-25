# A3-HF3 — Comparación de interfaz

## Método

La comparación usa las aplicaciones de producción compiladas de main y del candidato. Las capturas incluyen los dos idiomas y las representaciones semidesarrollada y esquelética. La matriz registra también emulación móvil. Cafeína y paracetamol usan respuestas de nombres simuladas en la matriz principal. Las demás consultas externas reciben respuestas vacías. La disponibilidad local de los dos casos se comprueba por separado.

El artefacto de GitHub Actions contiene capturas, objetivos seleccionados, textos renderizados y resultados por caso. El nombre del artefacto incluye el SHA del candidato. Los resultados son propiedades de la herramienta y carecen de mediciones de aprendizaje.

## Lectura de métricas

Se cuentan etapas, decisiones anotadas, controles según su clasificación visual, referencias estructurales, enlaces nominales y frases literalmente repetidas. La detección de roles, síntesis e identificadores en texto es orientativa. La corrección química de las etiquetas se revisa mediante pruebas dirigidas y revisión humana.

La cobertura nomenclatural depende de la reconciliación. La cobertura pedagógica describe las decisiones visibles, la interactiva los objetivos seleccionables y la de localización la presentación en ambos idiomas. Una ruta local sin reconciliación no recibe categoría FULL por disponer de controles.

## Base compilada

En español, representación semidesarrollada y escritorio, los 16 casos de la base suman 58 etapas y 39 decisiones anotadas. Se registran 75 controles primarios, 2 secundarios, 46 referencias estructurales y 34 enlaces nominales. Hay 11 frases literalmente repetidas y un indicador de ID interno. Se detectan 7 síntesis mediante el indicador textual.

La base expone 3 casos FULL, 3 PARTIAL y 10 sin categoría explícita en el atributo anterior. La categoría local anterior no permite distinguir retrospectivamente todos los estados de cobertura.

## Candidato

En las mismas 16 estructuras, la compilación candidata produce los siguientes valores.

| Propiedad | Base | Candidato |
| --- | ---: | ---: |
| Etapas | 58 | 58 |
| Decisiones anotadas | 39 | 37 |
| Controles primarios | 75 | 83 |
| Controles secundarios | 2 | 12 |
| Controles complementarios | 0 | 0 |
| Controles sin clasificación visual | 0 | 0 |
| Referencias estructurales | 46 | 64 |
| Enlaces nominales | 34 | 29 |
| Frases repetidas literalmente | 11 | 1 |
| Indicadores de ID interno | 1 | 0 |
| Indicadores textuales de síntesis | 7 | 12 |

Las métricas definitivas se regeneran en `a3-hf3-metrics.json` dentro de los artefactos de Actions mediante `node scripts/audit-a3-hf3-rendered.mjs outputs/a3-hf3-evidence`.

## Rutas principales

La distribución se refiere a cobertura pedagógica de la interfaz. La categoría PARTIAL de una ruta local indica ausencia de reconciliación completa. Las rutas pueden cambiar con el idioma.

| Caso | Español | Inglés |
| --- | --- | --- |
| methoxyethane | local / PARTIAL | local / PARTIAL |
| N-ethyl-N-methylpropan-1-amine | local / PARTIAL | local / PARTIAL |
| N-methylacetamide | reconciled / FULL | reconciled / FULL |
| ethyl acetate | local / PARTIAL | local / PARTIAL |
| acetic acid | local / PARTIAL | reconciled / FULL |
| 1-ethyl-3-methylpiperidine | local / PARTIAL | local / PARTIAL |
| pyridine | local / PARTIAL | local / PARTIAL |
| morpholine | local / PARTIAL | local / PARTIAL |
| piperidine | local / PARTIAL | local / PARTIAL |
| tetrahydrofuran | local / PARTIAL | local / PARTIAL |
| piperazine | structural / PARTIAL | structural / PARTIAL |
| caffeine | reconciled / FULL | reconciled / FULL |
| 4-(2-hydroxyethyl)phenol | structural / PARTIAL | structural / PARTIAL |
| unspecified A3-HF1 | structural / PARTIAL | structural / PARTIAL |
| paracetamol | reconciled / FULL | reconciled / FULL |
| 4-nitrophenol | local / PARTIAL | local / PARTIAL |

En español de escritorio, la matriz adicional registra 5 rutas locales PARTIAL, 2 estructurales PARTIAL y 1 reconciliada FULL en generalización. Reserva registra 3 locales PARTIAL y 1 reconciliada FULL. Regresión registra 3 locales PARTIAL, 7 estructurales PARTIAL y 3 reconciliadas FULL. La matriz E2E completa conserva los resultados por idioma y representación.

## Revisión visual

Los archivos `before-3` y `after-3` permiten comparar el acetato de etilo. Los archivos con `role-0` y `role-1` muestran la selección individual de oxígenos. Los casos 4, 5, 7, 11, 12 y 13 corresponden al ácido, la piperidina sustituida, la morfolina, la cafeína, el motivo aromático y el centro sin configuración. Las capturas `expanded` muestran la numeración completa de cafeína.

La emulación móvil comprueba el diseño y la navegación programática. La aceptación táctil física y la aceptación manual quedan pendientes.
