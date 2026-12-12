# Banco experimental de comparaciones CIP

El [informe de A3.6c.1](deep-acyclic.md) contiene la implementación vigente, las diferencias por unidad respecto a A3.6c.0, los resultados medidos y la incidencia de VS101. Los archivos JSON y TSV de este directorio corresponden a esa medición. La auditoría de partida que sigue documenta el comportamiento observado en A3.6c.0.

## A3.6c.0 · Base experimental

Base provisional de OrgoRush: `d155612acd74c30ba2f5ed13546ac63e7dbc5c4f`. Una integración posterior depende de la aprobación definitiva de A3.6b.2. Si su motor cambia, hay que volver a medir sobre la nueva base y conservar ambas mediciones. El directorio `app` y el lockfile del baseline se identifican mediante objetos Git. El ejecutor comprueba los cambios locales de esos archivos antes de registrar la base.

## Reproducción

Con las dependencias del lockfile y Node 22.13 o posterior, la comprobación ordinaria funciona sin red ni Python.

```sh
node --test tests/cip-validation-infrastructure.test.mjs
npm run report:cip -- --out reports/cip-advanced
```

[Informe propio](report.md) · [Observaciones por unidad](observations.json) · [Índice de cobertura](classification.json) · [Resultado externo agregado](external-summary.json) · [Clasificación del corpus externo por identificador](external-classification.json).

Para regenerar con independencia los descriptores de referencia, ejecutar en un entorno Python 3.12 de diagnóstico separado. RDKit permanece fuera de las dependencias de OrgoRush.

```sh
python -m pip install rdkit==2025.9.6
python scripts/cip-validation/oracle.py tests/fixtures/cip-advanced/oracle.json
git clone https://github.com/CIPValidationSuite/ValidationSuite.git ../cip-validation-suite
git -C ../cip-validation-suite checkout --detach 6b9f9db46dadc6749da8234b05164e1e0fb413b9
python scripts/cip-validation/oracle.py ../cip-source.json --external ../cip-validation-suite
npm run report:cip -- --external ../cip-source.json --out ../cip-external-report
```

El generador lee el blob del commit fijado aunque se haya editado el checkout. Los informes detallados externos se generan fuera del repositorio. En el banco propio, los localizadores de origen son índices de almacenamiento desde 1. Un 0 en las prioridades de autor representa H implícito. El oráculo proyecta los átomos pesados a los identificadores del grafo y conserva D como identidad isotópica distinta. La correspondencia requiere que coincidan todos los elementos y enlaces indexados, incluida la aromaticidad normalizada. Un átomo sin correspondencia o un enlace mal identificado impide validar la unidad.

## Fuentes y alcance normativo

| Referencia de 2013 | Consecuencia para la prueba |
|---|---|
| P-92.1.4 | Cada unidad requiere su propio digrafo enraizado. |
| P-92.1.4.2 | Un enlace múltiple crea ocurrencias duplicadas del átomo enlazado. Sus descendientes reales no se copian. |
| P-92.1.4.3 | El despliegue de un ciclo saturado conserva el origen de los duplicados en cada ruta de cierre. |
| P-92.1.5 | Se comparan primero las esferas próximas. En la siguiente esfera se conserva el rango de las ramas progenitoras. |
| P-92.1.6 | Se agota cada regla aplicable. La primera diferencia válida fija la precedencia. |
| P-92.2.1 | La subregla 1a compara números atómicos. |
| P-92.2.2 | En 1b importa la distancia a la raíz de la ocurrencia real correspondiente a un duplicado. |

Los anillos mancudos tienen un tratamiento adicional en P-92.1.4.4. Un par aromático/Kekulé concordante en el banco propio solo prueba ese control. [IUPAC, capítulo P-9](https://iupac.qmul.ac.uk/BlueBook/P9.html)

Hanson et al. propusieron revisar 1b y 2 y formular una regla 6. Sus etiquetas constituyen un consenso computacional publicado. Una discrepancia en esos casos requiere identificar la versión de las reglas antes de extraer conclusiones normativas. El etiquetador independiente de RDKit implementa el enfoque de Hanson/SiMolecule y admite un límite de comparaciones recursivas. Los dos oráculos comparten esa procedencia intelectual. [Hanson et al., 2018](https://pubmed.ncbi.nlm.nih.gov/30059222/) · [RDKit, rdCIPLabeler](https://www.rdkit.org/docs/source/rdkit.Chem.rdCIPLabeler.html)

## Corpus y oráculos

El árbol de la revisión externa contiene README, SMILES tabulado, SDF 2D y SDF 3D. Incluye ejemplos del Blue Book y estructuras adicionales del estudio. El README pide citar el artículo. En esa revisión no hay archivo LICENSE ni concesión explícita de redistribución en el README. Aquí se conservan resultados derivados e identificadores. El blob SMILES es `10e8ad6b58ade2bdfd735d2aa4cf7d0ea08b78c6`. [Árbol del corpus](https://github.com/CIPValidationSuite/ValidationSuite/tree/6b9f9db46dadc6749da8234b05164e1e0fb413b9)

Cada VS identifica una estructura. Los descriptores se refieren al orden explícito de los átomos en su formato, contando los hidrógenos escritos separadamente. Para CT se cotejan las etiquetas de ambos extremos con un enlace doble real. TH, CT, unidades extendidas, ejes, hélices y etiquetas en minúscula se distinguen antes de interpretar la asignación. El SMILES carece de la información necesaria para algunos ejes y hélices. Las reglas publicadas corresponden a la molécula completa. Si hay varias, se conservan todas sin atribuir una regla decisiva a cada centro. Los dos resultados externos comparados quedan en `expected` (autores) y `rdkit`. [Formato y convenciones del corpus](https://github.com/CIPValidationSuite/ValidationSuite/blob/6b9f9db46dadc6749da8234b05164e1e0fb413b9/README.md)

En los fixtures propios, RDKit asigna R/S o E/Z después de borrar etiquetas CIP previas. Comprueba la identidad isomérica canónica de cada par declarado equivalente. Para el alqueno con dos metilos comprueba la equivalencia por clases de simetría con los dos extremos fijados. Las prioridades y la profundidad proceden de la comparación química explícita en `cases.json`; RDKit aporta el descriptor independiente. La reflexión del dibujo mantiene los datos de configuración del grafo. El enantiómero y el cambio de una sola dirección del alqueno son controles que sí invierten el descriptor.

## Inventario de implementación en la base

| Responsabilidad | Punto inspeccionado | Evidencia o límite observable |
|---|---|---|
| Entrada y asignación tetraédrica | `openchemlib-adapter.ts`, `tetrahedral-stereochemistry.ts` | OpenChemLib conserva la paridad configurada y distingue centros potenciales/asignados. El grafo editable omite H ordinarios y rechaza isótopos explícitos. |
| Comparación compartida R/S y E/Z | `buildCipSignature`, `compareCipSignatures`, `firstCipDifference` en `double-bond-stereochemistry.ts` | Expansión recursiva acotada (profundidad inicial 9), valencia e H implícitos, duplicados terminales y corte por camino visitado. La firma pierde la procedencia de los duplicados. El recorrido por subárbol puede encontrar una diferencia profunda antes de comparar toda la esfera previa. |
| Asignación E/Z | `inspectDoubleBondStereochemistry`, `configurationFromGeometry`, importación de la marca explícita del enlace | Ordena las dos ramas de cada extremo y utiliza el lado geométrico. El diagnóstico solo acepta un descriptor configurado para el enlace marcado. |
| Prueba pedagógica E/Z | `inspectDoubleBondUnit`, `doubleBondDecision` | Examina dos esferas por extremo, duplicación próxima y consistencia con el inspector. Para ramas compatibles usa identidad constitucional enraizada antes de declarar equivalencia. Un extremo parcial puede conservar una comparación y carecer de decisión completa. |
| Prueba pedagógica R/S | `inspectTetrahedralCipPriorities`, `tetrahedralDecision` | La decisión reordena las cuatro ramas por las dos primeras esferas, verifica diferencias adyacentes y comprueba regiones reales. El diagnóstico registra tanto estas prioridades como las del inspector. |
| Objetivos y composición nominal | `branchRegion`, `reasoning-name-fragments.ts`, `reasoning-derivation-adapter.ts`, `numbering-pedagogy.ts`, `page.tsx` | Los fragmentos utilizan identificadores y enlaces reales. El mapa de numeración y la reconciliación del nombre aportan localizadores cuando procede. Un identificador de exploración CIP no acredita un localizador nominal. |

La duplicación que interesa eliminar en A3.6c.1 está en la interpretación pedagógica de las esferas y su cotejo con los órdenes del inspector. Ya existe una construcción compartida de firmas. El dominio de asignación, las decisiones ES/EN y la correspondencia nominal tienen consumidores distintos.

## Matriz de cobertura y limitaciones

| Fenómeno | Control medido | Uso para el siguiente incremento |
|---|---|---|
| 1a, esferas I y II | Halógenos, alcohol, alquenos, carbonilo y vinilo. Las variantes verifican raíces, configuración y ámbitos de ambos extremos. | Mantener las garantías obligatorias del banco. |
| Primera diferencia III | Etilo frente a propilo en TH y CT. Para `CC/C(CCC)=C/C`, los extremos son 3 y 7 en el grafo importado. El propilo comienza en 4, el etilo en 2 y el metilo opuesto en 8. | Recuperar testigo III y el extremo de metilo/H en I, conservando Z en ambas orientaciones. |
| IV y superiores | Butilo/propilo en TH y CT. El caso de XII tiene etiqueta independiente Z y queda sin resolver en el inspector. | Probar IV con un presupuesto explícito y distinguir agotamiento de equivalencia. |
| Jerarquía de ramas | `hierarchy` empata el multiconjunto de la tercera esfera. La rama procedente de O decide antes que la de C. En `breadth`, O,N,H vence a O,C,H en II antes de visitar los hijos de O. | Exigir acuerdo entre raíces ordenadas del inspector, decisión y oráculo de prioridades. |
| Enlaces múltiples | C=C y C=O generan duplicados relevantes en II. | Conservar identidad de origen, tipo de duplicado y enlace real que lo genera. |
| Ciclos y equivalencia | Ciclopropilo/isopropilo difieren en III. Dos metilos en el mismo extremo dan equivalencia demostrada. | Distinguir la prueba de igualdad de la falta de diferencias en una frontera truncada. |
| 1b, isótopos, reglas dependientes de otras unidades | El índice externo separa 1b, presencia de isótopos, reglas 3–5 y pseudoasimetría. El fixture D/H conserva su prioridad de referencia y documenta el rechazo de importación. | Mantener indeterminación explícita cuando falten representación, regla o contexto auxiliar. |
| Ejes, hélices y unidades extendidas | El índice conserva el tipo de origen y los resultados por fila. | Mantenerlos fuera del denominador de asignaciones TH/CT verificadas. |

Las categorías pueden solaparse. En el corpus externo, `contains-ring` y `contains-multiple-bond` describen la estructura y no prueban que un anillo o una duplicación resuelvan una comparación. Las esferas se asignan cuando existe un testigo revisado propio o una prueba completa de la base. `depth-unassigned` conserva las restantes. Una estructura con varias unidades puede figurar con más de una profundidad.

## Cómo interpretar el baseline

La unidad de cuenta es una observación dirigida a un centro o enlace. Las entradas sin unidad etiquetada conservan una fila de trazabilidad. Un rechazo de importación se propaga a las unidades afectadas. Hubo **127 estructuras externas rechazadas**. Las **dos discordancias de descriptor** corresponden a VS101, unidades de origen 2–3 y 5–8. Para ambas coinciden las referencias de los autores y de RDKit. El informe las conserva para investigación separada.

`correct-sufficient` exige coincidencia del descriptor y una decisión con órdenes concordantes, contrastada con las prioridades esperadas cuando están disponibles. La equivalencia constitucional demostrada tiene su comprobación propia. `correct-incomplete` incluye desacuerdos de orden aunque la etiqueta coincida. `unresolved` requiere una unidad identificada con oráculo pero sin resolución. `unverifiable` cubre la falta de oráculo o correspondencia. La invariancia mide estabilidad frente a las transformaciones, incluso si un resultado incorrecto se reproduce. Las 526 observaciones externas transformables se comprobaron con reflexión y cambio de orden/identificadores.

## Contrato propuesto para A3.6c.1

[Contrato tipado experimental](../../scripts/cip-validation/comparison-contract.ts). La raíz es un centro tetraédrico o un extremo orientado de un enlace. El comparador recibe dos ligandos, conserva cada ocurrencia y su progenitor, separa ocurrencias reales, H implícitos, duplicados y fantasmas, y devuelve un resultado discriminado. Los identificadores de ocurrencia son locales al digrafo. El destino visual de un duplicado utiliza únicamente átomos y enlaces existentes.

Explorar por fronteras de distancia. En cada frontera, comparar bloques de hijos en el orden de precedencia de sus progenitores y conservar los empates hasta que exista una diferencia demostrable. Agotar 1a antes de pasar a 1b. Conservar en el testigo las ramas, los valores enfrentados y los bloques previos empatados. Una ordenación global de la esfera pierde ese orden. Un recorrido en profundidad que decida antes de acabar una esfera puede invertir las ramas de `breadth`.

Para ciclos, registrar los antecesores por camino y terminar las repeticiones en duplicados con procedencia. Memoizar únicamente estados con raíz, camino/contexto relevante, versión de reglas y bloque de empate compatibles. Imponer presupuestos deterministas de profundidad, ocurrencias y comparaciones compartidos por consulta. Ante un límite devolver su tipo y el consumo. La igualdad exige un testigo de identidad apropiado al nivel de estereogenicidad o el agotamiento completo de las reglas pertinentes. Los cinco resultados son prioridad, igualdad probada, comparación abierta, límite alcanzado y regla sin implementar.

En «Cómo se obtiene», la explicación principal expresa el resultado en el ámbito ya identificado. Por ejemplo, **ES** «El propilo tiene prioridad sobre el etilo. Las dos primeras esferas empatan. En la tercera, C tiene prioridad sobre H». **EN** «Propyl outranks ethyl. The first two spheres tie. In the third, C outranks H». «¿Por qué?» muestra la rama decisiva y la regla. El control actúa sobre el enlace y los átomos reales que sustentan la diferencia; un duplicado se explica en texto. Esa propuesta aún no está conectada a la interfaz.

La aceptación de A3.6c.1 puede medirse con los dos contextos TH/CT de III y IV, el control de jerarquía, los dos recorridos del alqueno solicitado y la distinción entre igualdad y límite. Se deben mantener todos los controles consolidados y las correspondencias de prioridades bajo permutación. El informe externo sigue siendo diagnóstico. La suite ordinaria ejecuta los controles de regresión mediante `tests/*.test.mjs`.
