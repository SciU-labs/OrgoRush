# A3-R3: jerarquía de controles pedagógicos

La revisión manual posterior se recoge en [A3-R3-R1](a3-r3-r1-manual-acceptance.md). Añade ámbitos para heteroátomos y anillos, agrupación de componentes internos y detalles de sistemas fusionados.

Base: `8150b0666fca01dca779095c77e8bee0054a6b52`. Este documento describe el incremento implementado y sus límites; la aceptación pedagógica definitiva corresponde al propietario tras revisión manual.

## Diagnóstico

`ReasoningNameFragment` describe fragmentos y ámbitos; `PriorityReasoningStep.fragmentTargets` conserva las selecciones de átomos, enlaces y localizadores. `ReasoningNameFragmentView` mostraba simultáneamente todos los controles. Los enlaces desde el nombre se construyen por separado con el inventario reconciliado y conducen a etapas; el organizador conserva decisiones y cobertura independientemente de la visibilidad.

La presentación especializada de ácido arilo generaba ocho referencias de tres ámbitos y no las distinguía visualmente. El organizador de grupos repetidos ya disponía de evidencia de ocurrencias independientes, pero sus controles individuales y colectivo se mostraban al mismo nivel.

La primera ejecución de navegación A3-R1 agotó la espera del resaltado del sufijo. La repetición aislada agotó el plazo de carga inicial de Vite, al igual que la misma prueba sobre la base A3-R2. Se observó que ambos árboles compartían la caché de Vite mediante el enlace de `node_modules`; al alternarlos se reoptimizaban dependencias. La caché se ha situado dentro del árbol de trabajo. En una ejecución posterior aislada aprobaron las cuatro pruebas originales de navegación, sin cambiar sus aserciones. La contención explica el fallo reproducido de arranque; no demuestra por sí sola la causa exacta del primer timeout del resaltado.

Una ejecución integral posterior descubrió otra regresión independiente: una prueba invoca directamente la función de presentación de fragmentos y la introducción de hooks en ella violaba su contrato de función pura. Se separó el contenedor de jerarquía con estado de la presentación original; la prueba existente y las pruebas de modelo afectadas volvieron a pasar sin alterar sus aserciones.

## Incremento

- Se ha añadido información de presentación opcional a la evidencia existente: ámbito, categoría, relevancia y etiqueta, sin alterar identificadores, enlaces ni objetivos. Los controles sin clasificación comprobada permanecen visibles.
- Las posiciones de la ruta arilo se presentan por ámbito. Tres posiciones relevantes son primarias; cinco referencias y posiciones estructurales están disponibles en una expansión. La posición interna se clasifica como referencia, no se declara escrita sin correspondencia suficiente.
- Los grupos equivalentes se agrupan únicamente si tienen localizadores y enlaces independientes, su unión coincide con el objetivo colectivo y una comparación de subgrafos enraizados verifica la equivalencia. Fragmentos con estereoquímica que no pueda compararse de forma independiente permanecen sin agrupar. Las ocurrencias individuales siguen disponibles.
- La expansión conserva su estado cuando termina el resaltado temporal y puede abrirse al seleccionar un control secundario. No se han cambiado los cálculos químicos ni la cobertura.

## Verificación local

`tests/a3-r3-control-hierarchy.test.mjs` comprueba ámbitos, identidades repetidas, conservación de objetivos, clasificación por defecto y unión exacta de grupos. Rechaza regiones de distinta composición aunque compartan una etiqueta y no agrupa un enlace con estereoquímica especificada. Las cuatro reservas elegidas después de implementar el incremento son N-(3-hidroxi-4-metilfenil)acetamida, 2-metoxi-4-fenilbutan-1-amina, 1,3,5-tricloro-2-etil-4-metoxibenceno y naftalen-2-ol: abarcan localizadores N, sustituyentes anidados, multiplicidad y numeración de un sistema fusionado. Se comprueban los objetivos del modelo ES/EN, sin afirmar que se haya validado cada control visual individual de estas reservas.

La matriz y las pruebas focalizadas de A3-R2 pasaron (27 pruebas). La prueba de navegador de ibuprofeno pasó en ES/EN, ambas vistas y viewport móvil emulado; la prueba específica de grupos repetidos y la regresión existente de selecciones exactas de TNT también pasaron. La prueba de referencia semántica secundaria utiliza un componente de prueba aislado: confirma apertura, teclado y conservación exacta del objetivo, pero no pretende demostrar que exista una correspondencia escrita cuando el inventario no la verifica. Las cuatro pruebas E2E A3-R1 comprueban aparte la navegación real desde el nombre.

Las capturas automatizadas y los indicadores DOM por etapa se recogen en un artefacto de Actions; [la comparación tabulada](a3-r3-before-after.md) no debe confundirse con una medición empírica de carga cognitiva. La aceptación táctil física sigue pendiente. Deben verificarse los checks sobre el SHA publicado antes de considerar el candidato preparado; las pruebas y capturas no sustituyen la revisión pedagógica manual.

La compilación de producción y la validación del artefacto han terminado correctamente, al igual que TypeScript. La auditoría histórica local ha aprobado 14 pruebas y ha verificado 150 estructuras y 600 observaciones (`historyIntegrity: true`; `sourceTreeChecked: false`). La suite integral se ejecutó por grupos secuenciales: 858 aprobadas en el primero, 963 en el segundo, 1.328 aprobadas y 5 omitidas en el tercero, y 1.199 en el cuarto. El primero registró un fallo de archivo causado por la conversión CRLF de Windows; restaurados los bytes congelados, los dos casos de ese archivo aprobaron por separado. No se cambiaron sus aserciones. La ejecución remota debe revisarse en el PR.

La matriz de navegador del candidato completó 17 casos: las 13 estructuras solicitadas y cuatro reservas, con ambos idiomas y vistas. La prueba visual compara estados FULL cuando existe reconciliación verificada y registra los demás sin promover su cobertura. Las capturas antes/después para las cinco estructuras solicitadas incluyen escritorio, móvil emulado y paneles abiertos cuando corresponde; la automatización no equivale a aceptación táctil física.

## Alcance por requisito

| Requisito | Evidencia y límite |
| --- | --- |
| PCR-001 y PCR-002 | Los tipos y categorías existentes se proyectan con nivel primario por defecto; los mapas probados pueden declarar referencias, posiciones estructurales, multiplicidad y ocurrencias individuales como secundarios o complementarios. No se fuerza una clasificación más específica sin evidencia. |
| PCR-003 y PCR-004 | Los ámbitos tienen identificadores independientes y se muestran con etiquetas cuando existen varios. Se priorizan localizadores respaldados por el mapa; la referencia interna de ibuprofeno no se declara como intervalo escrito verificado. Los locantes N existentes permanecen asociados a nitrógeno. |
| PCR-005 y PCR-006 | Las ocurrencias solo pasan a una expansión cuando tienen enlaces independientes, localizadores distintos, unión exacta y subgrafos enraizados equivalentes. Se conservan todos sus identificadores y objetivos; se rechaza evidencia estereoquímica incompleta. |
| PCR-007 y PCR-008 | Las etiquetas visibles distinguen posición y ámbito; la expansión es un `details` nativo, conserva su estado y puede abrirse mediante una referencia semántica. El test de apertura es un componente de prueba aislado; los enlaces reales se verifican mediante las regresiones A3-R1. |
| PCR-009 y PCR-010 | Sin evidencia clasificable no se añade expansión, y los controles estereoquímicos conservan su prioridad y selección. Los inventarios, referencias y cobertura no dependen de la visibilidad. Testosterona mantiene su ruta de numeración convencional existente. |

La proyección conservadora no reduce controles en todas las familias: se prioriza no ocultar una referencia indispensable cuando el modelo carece de evidencia suficiente para clasificarla. La aceptación de la jerarquía y su utilidad docente corresponde a la revisión manual del propietario.
