# A3-R1 · Correcciones de aceptación manual

A3 permanece cerrada. Esta rama corrige las incidencias de aceptación MT-001–MT-007 y queda pendiente de revisión manual antes de cualquier fusión.

| Incidencia | Causa y corrección |
| --- | --- |
| MT-001 | La numeración usaba un componente carbonado interno como nombre del sustituyente externo. Se presenta la unidad completa reconciliada, conservando su punto de unión. |
| MT-002 | Se enumeraban prioridades sin mostrar su comparación. Cuando la evidencia contiene ambas alternativas y acredita el empate anterior, se comparan los localizadores en orden de cita y se identifica la primera diferencia. Para el perfil 2013 se aplica [P-14.4(g)](https://iupac.qmul.ac.uk/BlueBook/P1.html). |
| MT-003 | Una topología estructural Ar–CH₂ se rotulaba como grupo bencilo, aunque no se había establecido un sustituyente de ese nombre. Se identifica como motivo bencílico y se conserva su selección. |
| MT-004 | El límite de longitud separaba un átomo de enlace de sus componentes hermanos. El organizador agrupa ese enlace con el ámbito común, conservando texto, controles, dependencias y fundamentación. |
| MT-005 | Los títulos repetían una denominación genérica. Se derivan de las regiones y elementos verificados del ámbito, con una descripción general si no existe un ámbito común. |
| MT-006 | Los fragmentos literales se confundían con etiquetas químicas y algunos identificadores dependían del desplazamiento del texto. Se distinguen texto y etiqueta, se corrige la gramática y se compara la localización mediante una correspondencia uno a uno de átomos, enlaces y ámbitos. La justificación inicial utiliza la explicación de la decisión respaldada. |
| MT-007 | El nombre se vinculaba antes de elegir las etapas FULL y la localización podía desactivar la ruta local. Los intervalos literales reconciliados se vinculan a las etapas finales realmente mostradas; se conservan el cursor, el teclado, el número visible y los objetivos estructurales. Los intervalos ausentes, ambiguos o sin coincidencia exacta no se inventan. Los fragmentos traducidos se aceptan solo cuando su correspondencia con el inventario fuente es única y termina en un límite léxico. |

## Matriz y pruebas

`tests/a3-r1-matrix.test.mjs` comprueba en ambos idiomas hexano, propan-2-ol, 2,3-dimetilpentano, 3-etil-2-metilhexano, (E)-but-2-eno y (2R)-butan-2-ol mediante la ruta local; y aspirina, ibuprofeno, fluoxetina, metoprolol, TNT y testosterona mediante la ruta FULL reconciliada. Verifica el nombre local cuando procede, el descriptor R del ejemplo, integridad de enlaces entre nombre y etapa y pertenencia de objetivos al grafo. No atribuye soporte FULL a la ruta local.

`tests/a3-r1-acceptance.test.mjs` cubre comparación de numeración, títulos, etiquetas, ámbito, localización y blancos visuales para metoprolol y una molécula adicional. `tests/a3-r1-navigation-links.test.mjs` verifica intervalos repetidos y rechazo de intervalos ambiguos u obsoletos. `tests/e2e/a3-r1-name-navigation.e2e.mjs` interactúa con los nombres de metoprolol, ibuprofeno y aspirina, y con los localizadores de TNT; cubre ES/EN en metoprolol y TNT, y comprueba criterios, cursor, teclado y átomos resaltados. La regresión visual existente prueba metoprolol, fluoxetina y TNT en las vistas esquelética y semidesarrollada.

La ruta exclusivamente estructural PARTIAL no se convierte en una prueba nomenclatural FULL ni produce enlaces desde el nombre sin intervalos reconciliados. La revisión manual debe confirmar el comportamiento en los dispositivos táctiles admitidos; la automatización aquí ejercita cursor y teclado.

