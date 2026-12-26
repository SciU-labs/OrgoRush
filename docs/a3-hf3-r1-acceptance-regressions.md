# A3-HF3-R1 — Regresiones de aceptación

Línea base `6a46d5a583cc28071c3adb8e30dd312ad86d09f3`, merge de la PR #39. La aceptación humana notificó contaminación entre moléculas, pérdida de navegación nominal y ausencia de controles de éster.

## Investigación reproducida

Con una compilación de producción, se retrasó una respuesta OPSIN de `N-ethyl-N-methylpropan-1-amine`, se importó `Oc1ccc(CCO)cc1` y se liberó la respuesta. La aplicación reemplazó el fenol con la amina. Esto confirma que la resolución anterior podía comprometer una molécula posterior. No demuestra que esa carrera explique por sí sola el bloque contaminado observado en aceptación humana.

La protección asocia cada construcción de nombre a una generación. Una modificación del grafo invalida las construcciones pendientes y un resultado obsoleto no se aplica. La regresión se comprueba en `tests/e2e/a3-hf3-r1-async.e2e.mjs`.

La ruta de nombre con localizadores N construía un paso 04 sin rol y podía insertar después otro 04. Se identifica el primero como sustituyente. La prueba dirigida comprueba la unicidad en ese caso. Esto no demuestra la causa del 03 duplicado observado por el evaluador.

El adaptador estructural recibía evidencia con nombre vacío. Ahora recibe el contexto de nombre mostrado. Para éster y ácido carboxílico en la ruta estructural, la proyección adicional se limita a regiones estructurales del tipo correspondiente y evidencia funcional obtenida del grafo. La validez de todas las rutas continúa pendiente de comprobación exhaustiva.

## Limitaciones de la validación anterior

La matriz anterior abría una página por estructura y únicamente simulaba respuestas nominales para dos casos. No comparaba sesiones persistentes ni respuestas tardías. La nueva prueba de sesión persistente compara cada derivación con una carga independiente usando respuestas externas vacías. La disponibilidad real de servicios externos y la aceptación táctil física requieren comprobaciones propias.

## Estado de aceptación

El candidato sigue en investigación. No se han cerrado MAR-001 a MAR-008. Persisten la auditoría de intervalos nominales, la validación de rutas y perfiles, la revisión química de todos los controles y la evidencia de servicios reales. La aceptación humana aún no está solicitada.

## Evidencia adicional y alcance

La secuencia directa, inversa, mezclada y de alternancia entre la amina y moléculas sin nitrógeno pasó frente a cargas independientes cuando las respuestas externas se simulan vacías. Esas pruebas comprueban anclas únicas y rechazan los controles nitrogenados improcedentes de los casos indicados. No representan todos los posibles órdenes de servicio ni garantizan por sí solas la validez química de cada control.

Una prueba E2E retrasó una resolución OPSIN, importó otra molécula y liberó la respuesta. Otra dejó llegar una resolución más reciente antes de liberar la anterior. Ambas pasaron con la protección de generación.

Con servicios reales, OPSIN y PubChem respondieron con éxito para acetato de etilo. La ruta local presentó los cuatro controles del grupo éster tras la corrección. La prueba determinista con el nombre retenido comprueba las regiones seleccionadas y el carbono C1. No se infiere a partir de esta muestra la disponibilidad futura de los servicios.

En cafeína se reconstruyeron cinco intervalos nominales perdidos. Los enlaces 1, 3, 7, 2 y 6 vuelven a dirigir a la numeración del padre reconciliado, abren los controles secundarios y resaltan el átomo correspondiente. La evidencia comparativa figura en `docs/a3-hf3-r1-before-after.md`.

Los cambios de perfil e idioma con solicitudes pendientes, la validación completa de procedencia química y los casos generales no cubiertos por estas pruebas siguen sujetos a revisión. No se afirma que la carrera reproducida sea la causa única de la contaminación reportada.

En la ruta local de la amina se evitó sustituir una explicación local verificable por el resumen genérico cuando el nombre mostrado coincide con el análisis del grafo. El control del nitrógeno funcional dispone de un objetivo explícito. La prueba de interfaz comprueba el átomo de nitrógeno y las regiones etilo y metilo de forma independiente. La sustitución del mecanismo general de identidad de pasos sigue pendiente de una auditoría transversal.

## Triaje de CI de la PR #40

Los tests históricos que extraen acciones del componente ejecutan esas funciones fuera de React. Sus contextos ahora proporcionan la referencia de generación y el setter utilizados por `commit`, `undo` y `redo`. El mecanismo de invalidación de producción permanece activo.

La expectativa LANG-011 de ácido acético se actualizó. En una función carboxílica terminal el carbono carboxílico es C1, el origen de la numeración. La comparación C1 frente a C2 se conserva para la amina móvil y la prueba bilingüe de múltiples localizadores permanece.

El E2E de aspirina cambia el idioma de español a inglés. La limpieza del efecto de contexto cancela la consulta española obsoleta. La prueba reconoce exclusivamente `ERR_ABORTED` de una solicitud española de Wikipedia que ya estuviera pendiente al activar ese cambio. Otros errores y cancelaciones siguen registrándose.

El test histórico de hover espera ahora a que se estabilice el contexto del idioma activo. Las respuestas asíncronas pueden sustituir los enlaces del nombre mientras el puntero ya está encima. La prueba conserva la comprobación de hover y sigue fallando si no se activa el paso; el diagnóstico incluye la vista, el idioma y el estado del destino. Esta hipótesis se comprobó localmente en N-metilacetamida, acetato de etilo y ácido acético y requiere confirmación remota.
