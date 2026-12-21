# A3-R2: calidad pedagógica

Base: `98afa1e2d7e62e1898a204cf41e15db1a8797072` (A3-R1). Esta intervención conserva el motor y los perfiles: las mejoras se basan en decisiones y componentes existentes, y no implican aceptación educativa por parte del propietario. Las [proyecciones completas antes y después](a3-r2-before-after.md) incluyen las etapas y fundamentaciones disponibles en ES y EN para los cuatro ejemplos.

## Contrato y diagnóstico

El contrato reutiliza `PedagogicalDecision`: el origen de evidencia y el grafo respaldan la observación, `kind` y `result` expresan la decisión, `explanation` y `why` explican su aplicación, los fragmentos y vínculos señalan su aportación al nombre, y `dependsOn` conserva las dependencias. No se exige una plantilla visible ni se afirma que exista cobertura completa donde falta evidencia.

| Dimensión | Diagnóstico y cambio |
| --- | --- |
| PQ-001 Claridad | La unión aromática se expresaba mediante una ruta compacta sin presentar claramente sus ámbitos. Se explica la unión con la estructura principal, el C1 del anillo y el localizador interno; el camino se conserva en la fundamentación como evidencia del mapa. |
| PQ-002 Progresión | Se presenta la relación entre el sustituyente externo y la estructura principal cuando el grafo y el inventario la verifican. Se conservan las dependencias existentes. |
| PQ-003 Concisión | La agrupación anterior dependía de la longitud del texto, con resultados distintos en ES y EN. Ahora usa relaciones y ámbitos moleculares, manteniendo separados sustituyentes independientes en posiciones distintas y conservando sus decisiones. |
| PQ-004 Norma | Se evita repetir el encabezado de referencias cuando el texto ya lo contiene. Las referencias originales siguen asociadas a su decisión; no se trasladan reglas de 2013 al perfil de 1979. Se contrastaron las definiciones de sustituyentes en [IUPAC P-29](https://iupac.qmul.ac.uk/BlueBook/P2.html) y las reglas de numeración en [IUPAC P-14](https://iupac.qmul.ac.uk/BlueBook/P1.html). |
| PQ-005 Fundamentación | La fundamentación alcoxi existe en el modelo de metoprolol y se observó visible al abrir el control en la prueba de navegador; no se reprodujo que estuviera vacía tras abrirlo. Un control cerrado oculta su contenido por diseño. Ahora se omite también el control si el texto es solo espacio en blanco. No se atribuye el informe manual a una causa no comprobada. |
| PQ-006 Idioma | El nombre inglés de reconciliación se interpolaba directamente en algunas explicaciones españolas. Se usan componentes traducidos y reconciliados con el nombre mostrado; cuando no hay correspondencia verificable se utiliza una descripción neutral, sin fabricar intervalos. |
| PQ-007 Síntesis | Para un único sustituyente externo se describe su conexión con la estructura principal solo si hay correspondencia entre inventario, nombre, átomos y enlace. La ruta local de alcoholes simples integra raíz, localizador y sufijo cuando el nombre coincide exactamente con la evidencia. Ninguna de estas explicaciones declara completo un inventario parcial. |
| PQ-008 Terminología | Se distingue el anillo de la cadena parental, su numeración interna y la unión; se sustituyen referencias ambiguas a «padre» y «rama» en los textos corregidos. Se corrige el singular de un carbono en la descripción de ramificación. |
| PQ-009 Adaptación | Las agrupaciones dependen de la relación entre componentes y de sus localizadores, no de una cantidad prefijada de etapas ni de la longitud de la traducción. La síntesis local de alcoholes se integra en la numeración existente. |

## Evaluación comparativa

Escala 0–4 solicitada: 0 incorrecto o ausente; 1 insuficiente; 2 parcial; 3 correcto y comprensible; 4 riguroso, claro y sólido. Son juicios internos comparativos sobre las proyecciones enlazadas, no una certificación educativa independiente. Las cifras **antes→después** se basan en la evidencia indicada para cada dimensión; la aceptación definitiva es manual.

| Ejemplo | Exactitud | Claridad | Progresión | Norma | Concisión | Terminología | Idioma | Síntesis |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Metoprolol | 3→3 | 2→3 | 2→3 | 2→3 | 2→3 | 2→3 | 3→3 | 2→3 |
| Ibuprofeno | 3→3 | 1→3 | 2→3 | 2→2 | 2→3 | 2→3 | 1→3 | 1→2 |
| TNT | 3→3 | 2→3 | 2→3 | 2→2 | 1→3 | 2→3 | 3→3 | 2→3 |
| Propan-2-ol | 3→3 | 3→3 | 2→3 | 2→2 | 3→3 | 3→3 | 2→3 | 1→3 |

Justificación por caso y dimensión, en el orden de la tabla:

- **Metoprolol:** las conexiones verificadas y la configuración no especificada se conservan; se distinguen los ámbitos de unión; se agrupan componentes relacionados; se reduce duplicación del encabezado normativo; se evita fragmentación dependiente del idioma; los títulos identifican la naturaleza del enlace; ambas lenguas conservan decisiones; el ensamblaje sigue limitado por componentes pendientes y se explica su alcance.
- **Ibuprofeno:** la función y los enlaces de la derivación FULL se conservan; se explica la relación entre C2 parental y C1/C4 del anillo; la conexión enlaza pasos; la fundamentación existente no equivale a prueba normativa independiente; se evitan textos de origen inglés repetidos; se nombran estructura y sustituyente; se usan componentes españoles reconciliados o texto neutral; se explica la unión verificada, pero la cobertura del inventario español sigue sin verificar y no se declara ensamblaje completo.
- **TNT:** se conservan posiciones y grupos; se distingue el recuento de los localizadores; la agrupación vincula multiplicidad y sustituyentes; se conservan las referencias disponibles; se evita repetir el recuento; se identifica el multiplicador; se mantiene paridad entre idiomas; la composición sigue apoyada en los componentes disponibles, no en una certificación completa adicional.
- **Propan-2-ol:** se conservan alcohol, tres carbonos y C2; la explicación sigue siendo breve; se conecta la numeración con la combinación final; la fundamentación normativa no se amplía sin nueva evidencia; no se añade una etapa; se distinguen raíz, localizador y sufijo; la síntesis incorpora la raíz también en inglés; la combinación aparece solo cuando concuerda con el nombre activo y el análisis local.

## Matriz y generalización

La matriz automatizada comprueba únicamente las propiedades indicadas: nombre local esperado, conservación de vínculos hacia etapas y átomos/enlaces existentes, o reconciliación FULL y objetivos estructurales. La calidad de las explicaciones de todas las familias, las selecciones en ambas vistas y la navegación no quedan demostradas exhaustivamente por esa matriz.

| Familias y estructuras | Evidencia automatizada |
| --- | --- |
| Hexano; propan-2-ol; 2,3-dimetilpentano; 3-etil-2-metilhexano; (E)-but-2-eno; (2R)-butan-2-ol | `tests/a3-r1-matrix.test.mjs`: análisis local, nombre esperado, vínculos que apuntan a etapas existentes en ES/EN; configuración R comprobada en el último caso. |
| Ácido 3-hidroxibutanoico | `tests/a3-r2-local-synthesis.test.mjs`: nombres locales completos ES/EN y ausencia de síntesis de alcohol simple inaplicable. |
| Aspirina, ibuprofeno, fluoxetina, metoprolol, TNT, testosterona | `tests/a3-r1-matrix.test.mjs`: reconciliación FULL de la fuente y objetivos asociados a átomos y enlaces del grafo en ES/EN; la cobertura del inventario localizado puede ser inferior a FULL. |
| Amina, amida, aromático polisustituido y éster adicionales | `tests/a3-r2-pedagogical-quality.test.mjs`: además de los ejemplos usados durante el desarrollo, reserva 3-fenilpropan-1-amina, N-(3,4-dimetilfenil)acetamida, 1-bromo-2-cloro-4-metilbenceno y 2-hidroxibenzoato de etilo, seleccionados tras implementar las correcciones. Comprueba derivación FULL de fuente, modelos ES/EN y regiones presentes en el grafo; no son una muestra estadística. |
| Navegación y selección | `tests/e2e/a3-r1-name-navigation.e2e.mjs` comprueba interacción, números de etapas y fragmentos repetidos/localizados; `tests/e2e/nested-attachment-pedagogy.e2e.mjs` comprueba teclado y selección exacta de átomos y enlaces en ambas representaciones para amida y fluoxetina. |
| Fundamentaciones y localización | `tests/e2e/a3-r2-pedagogical-quality.e2e.mjs` abre controles en metoprolol e ibuprofeno y examina el contenido ES/EN; verifica que no se confunda el estado cerrado con una fundamentación ausente. |

Las pruebas negativas del resumen parcial retiran un enlace o sustituyen el nombre activo; otras pruebas preservadas rechazan componentes ausentes o mal vinculados en el ensamblaje. Se prueban también perfiles y nombres que no cumplen las condiciones de la síntesis local. No se reduce el requisito de evidencia para FULL o PARTIAL.

En el candidato local, la matriz y síntesis local completaron 17 pruebas sin fallos; las pruebas de calidad y del adaptador completaron 40 sin fallos; `npm run typecheck` terminó correctamente. Las regresiones de navegador de A3-R1 verificaron navegación desde fragmentos traducidos y localizadores repetidos. La ejecución de CI del PR es la evidencia integral para el SHA publicado; debe consultarse su resultado en GitHub antes de considerar el candidato preparado.

## Alcance y limitaciones

- Las capturas y pruebas de navegador son evidencia de escritorio. La aceptación táctil sigue pendiente de comprobación manual en dispositivo compatible.
- Para ibuprofeno en español, el inventario independiente no reconcilia todos los intervalos; se mantiene `unverified` y no se generan enlaces ni un ensamblaje integral artificiales. Las coberturas parciales y sus causas se registran en las proyecciones.
- Se detectó que una ruta especializada describía como acetamida otras amidas N-aromáticas. Se restringió a su estructura comprobada y se generalizó la descripción del enlace; no se cambió el reconocimiento químico. Algunas amidas aún carecen de presentación española verificada y conservan el nombre fuente, por lo que no se afirma paridad completa para esas rutas.
- Una fundamentación presente pero colapsada no es una fundamentación inexistente. La causa del informe manual de contenido vacío no quedó reproducida y debe revisarse con el propietario si reaparece.
- La generalización automática comprueba propiedades verificables del modelo; no sustituye la revisión cualitativa independiente de las derivaciones ni prueba exhaustivamente todas las familias o perfiles.
- La rama y el PR son para una nueva revisión manual. No se inicia A4 ni se fusiona sin autorización posterior del propietario.
