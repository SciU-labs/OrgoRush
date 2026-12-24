# A3-HF2 — Papel estructural de los heteroátomos

## Alcance y arquitectura

La intervención mejora la presentación de decisiones que ya admite OrgoRush. Conserva el motor de nombres, CIP y los perfiles 2013+ y 1979. La evidencia del grafo describe funciones y conexiones; la reconciliación del nombre determina qué fragmentos escritos se pueden vincular al grafo. Una explicación estructural por sí sola no certifica un nombre.

Las rutas locales pasan por `buildActiveIupacReasoning` en `page.tsx`. La ruta de nombres reconciliados utiliza `validated-name-derivation` y `buildValidatedPriorityReasoning`. Cuando el nombre no se reconcilia completamente, `structural-derivation` y `buildStructuralPriorityReasoning` pueden ofrecer evidencia parcial. Las familias especiales, entre ellas los sistemas purínicos, tienen adaptadores propios. La presentación de controles y sus identidades se comparte mediante los mecanismos existentes de fragmentos y deduplicación.

La clasificación contextual nueva en `heteroatom-pedagogy.ts` consulta elementos, órdenes de enlace, cargas y pertenencia a anillos. Agrupa los heteroátomos de funciones compuestas antes de considerar roles individuales. La ruta local la aplica cuando el nombre activo coincide con su propio nombre. La ruta reconciliada conserva sus correspondencias verificadas. Se amplió la presentación de aceptaciones manuales y el adaptador estructural, sin introducir un segundo motor de nomenclatura.

## Incidencias y causas

| Incidencia | Causa y tratamiento | Estado |
| --- | --- | --- |
| HET-001 | La identidad elemental y las explicaciones genéricas ocultaban funciones distintas. Se incorporó evidencia de conectividad y carga para los roles admitidos. | Corregida en las rutas intervenidas |
| HET-002 | El tratamiento separado del OH podía confundir carboxilo y alcohol. Se reconoce el carboxilo y se distinguen los oxígenos del éster. La posición 1 del carbono carboxílico se explica como posición fija en el padre acíclico correspondiente. | Corregida en la presentación local |
| HET-003 | Los localizadores N repetían el texto general y compartían objetivos demasiado amplios. Se separan la referencia al nitrógeno y los grupos escritos con sus regiones. Se conservan grupos equivalentes colectivos cuando corresponde. | Corregida para los casos respaldados por el nombre; sin ampliar la gramática O/N |
| HET-004 | El texto atribuía la unión al carbono del alcoxi. Se comprueba la frontera entre padre y sustituyente y se identifica el oxígeno. Se distingue posición estructural de localizador escrito. | Corregida para las uniones locales reconocidas |
| HET-005 | La presentación anteponía C a posiciones anulares. Se usa el elemento del átomo numerado y se explica la numeración retenida. La piperidina local muestra N-etil; la referencia inglesa usa 1-ethyl. No se certifica su equivalencia. | Corregida la etiqueta estructural; discrepancia nominal pendiente |
| HET-006 | El prefijo nitro carecía de explicación de su unión y se describía fenol como alcohol. Se conserva el grupo cargado y se explica la deslocalización de sus oxígenos. | Corregida en la ruta local |
| HET-007 | Controles con propósitos diferentes podían parecer repetidos. Se ajustaron identidades y controles N sin fusionar por texto o elemento. Se preserva la agrupación de halógenos existente. | Corregida en los casos reproducidos; se conserva la navegación existente |
| HET-008 | La numeración completa del sistema fusionado dominaba la vista inicial. El adaptador purínico prioriza posiciones nominales y deja el recorrido completo como detalle. | Corregida la jerarquía; la localización depende de la reconciliación |
| HET-009 | Las referencias N necesitaban objetivos estructurales diferenciados. Se añadieron referencias respaldadas por el grafo y pruebas de navegación. | Verificada mediante pruebas automatizadas según el soporte disponible |
| HET-010 | Las explicaciones locales mezclaban roles, etiquetas y justificaciones generales. Se ajustaron textos ES/EN y referencias específicas cuando procede. | Corregida parcialmente dentro del alcance existente |

## Fundamento normativo

Las referencias corresponden al [Blue Book de IUPAC](https://iupac.qmul.ac.uk/BlueBook/). [P-14](https://iupac.qmul.ac.uk/BlueBook/P1.html) describe localizadores, multiplicadores y condiciones de omisión. La posición de unión puede existir en el grafo aunque no se escriba en el nombre.

[P-22.2.1 y las tablas de nombres retenidos](https://iupac.qmul.ac.uk/BlueBook/P2.html) sustentan los padres heteromonocíclicos retenidos. En morfolina la numeración convencional asigna O1 y N4. La numeración purínica pertenece al sistema fusionado y se trata en P-25.3.3.1. Las etiquetas numéricas se construyen a partir del elemento real.

[P-62.2.2, P-63.2.2, P-65.1.2.1, P-65.6.3.3.1 y P-66.1.1](https://iupac.qmul.ac.uk/BlueBook/P6.html) aportan contexto para aminas, éteres, ácidos, monoésteres y amidas. Las referencias específicas se muestran en la explicación avanzada cuando la función correspondiente está respaldada. La documentación del perfil 1979 permanece separada.

La referencia inglesa de [1-ethyl-3-methylpiperidine](https://pubchem.ncbi.nlm.nih.gov/compound/102760) permite comprobar la posición del etilo. Su grafía se conserva como evidencia externa y no autoriza por sí sola a validar la grafía local N-etil. Los nombres de referencia de la matriz se contrastan mediante reconciliación estructural; la categoría de nombre retenido, sistemático o preferido depende de su evidencia específica.

## Pruebas y límites

Las pruebas nuevas cubren funciones oxigenadas distintas, unión por oxígeno, aminas y heterociclos, cargas y resonancia del nitro, renumeración de átomos y rechazo de clasificaciones incorrectas. Se comprueban referencias de átomos y enlaces en nombres reconciliados. La prueba E2E recorre ES/EN, vistas semiestructural y esquelética, escritorio y móvil emulado, además de navegación por cursor, clic y teclado donde hay enlaces.

La clasificación no pretende reconocer todas las funciones químicas. Un nombre local puede ser incompleto o inexacto y mantiene su estado de cobertura. No se certifica una traducción española de cafeína sin evidencia. Tampoco se infieren hidrógenos parentales únicamente a partir de enlaces N–C. Las limitaciones de nombres heterocíclicos y del motor quedan fuera de esta intervención. Las métricas describen la presentación y no miden aprendizaje ni carga cognitiva en estudiantes.

La comparación y las instrucciones de evidencia están en [a3-hf2-before-after.md](a3-hf2-before-after.md).
