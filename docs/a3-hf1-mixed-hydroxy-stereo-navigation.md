# A3-HF1 — Hidroxilos mixtos y navegación estereoquímica

## Alcance y reproducción

Base de main `3c8dd215cbef82a161e9cc0457b75af26f1a0e21`, posterior al PR #36. La corrección conserva el motor CIP, la jerarquía y la deduplicación de controles. El nombre de referencia se reconcilia a partir del grafo y se contrasta con OPSIN. Los recibos públicos están en [a3-hf1-opsin.json](../tests/fixtures/a3-hf1-opsin.json).

## Incidencias

| Incidencia | Causa observada y corrección |
| --- | --- |
| MHG-001 | La presentación llamaba alcohol a todos los OH. Se distingue su unión aromática o alifática y se cuentan por separado los OH del sufijo y los prefijos. La clasificación normativa sigue siendo común. |
| MHG-002 | La explicación mencionaba fenol como sufijo y aplicaba la senioridad del ciclo antes del recuento. Se utiliza el sufijo reconciliado y se explica primero el criterio decisivo. |
| MHG-003 | La explicación de numeración era genérica. Se muestran las orientaciones evaluadas y su primera diferencia, manteniendo los localizadores internos separados. |
| MHG-004 | La descripción del grupo enumeraba heteroátomos sin identificar el enlace externo. Se comprueba la frontera entre padre y sustituyente y se identifica el átomo unido. |
| MHG-005 | Los ordinales de controles OH se confundían con localizadores. Se conservan sus objetivos visuales y se rotulan por clase y ámbito cuando hay evidencia. |
| MHG-006 | El intervalo exterior absorbía `1R` y lo enlazaba con la etapa 04. El descriptor respaldado por el grafo conserva su intervalo, identidad y objetivo de la etapa 05. Las coincidencias textuales ambiguas siguen sin enlazarse. |
| MHG-007 | No se encontró un error en las prioridades CIP. Se verifican R, S y configuración no especificada; el algoritmo permanece intacto. |
| MHG-008 | La síntesis anterior repetía una fórmula genérica. Para descriptores anidados reconciliados se explica el ámbito interno, la configuración y la agrupación escrita. |

Los cambios de presentación se concentran en `hydroxy-pedagogy.ts`, `multifunctional-family.ts`, `reasoning-derivation-adapter.ts`, `substituent-composition-pedagogy.ts` y `reasoning-name-links.ts`. La puerta de presentación en `page.tsx` impide publicar nombres locales incompletos cuando faltan carbonos en casos de OH mixtos. La ruta local producía, por ejemplo, `benceno-1,2,4-triol` para el grafo de referencia. Se requiere un nombre externo reconciliado para esa ruta.

## Referencia normativa

- [Blue Book P-41](https://iupac.qmul.ac.uk/BlueBook/P4.html) incluye alcoholes y fenoles en la clase de compuestos hidroxilados.
- [P-44.1.1](https://iupac.qmul.ac.uk/BlueBook/P4.html) compara primero el número de grupos característicos expresables como sufijo. En la referencia son dos en el anillo y uno en la cadena lateral. P-44.1.2.2 se aplica a la comparación pertinente entre anillo y cadena cuando los criterios anteriores no resuelven la elección.
- [P-63.1.1 y P-63.1.2](https://iupac.qmul.ac.uk/BlueBook/P6.html) distinguen el nombre retenido fenol y el uso sistemático de ol, diol, triol e hidroxi. El nombre de referencia emplea benceno-1,2-diol.
- Los cambios de justificación corresponden al perfil 2013+. El perfil 1979 conserva su propia selección y no se reescribe.

## Referencia y navegación

Para `Oc1c(O)cc([C@@H](O)CNCCC)cc1`, OPSIN y OpenChemLib coinciden en la identidad isomérica del nombre R. La comparación de las capas CIP da O > C(N,H,H) > C(C,C,C) > H. El enantiómero S invierte la configuración y la variante sin especificación carece de descriptor R/S.

El anillo aporta OH en C1 y C2. El enlace externo une C4 con C1 de la cadena etil. Esta cadena lleva OH en C1 y se une al nitrógeno en C2; el propil se une al nitrógeno. Las orientaciones del anillo comparadas conservan 1,2 para el sufijo y se distinguen por 4 frente a 5 para el prefijo. Los localizadores internos pertenecen a otra numeración.

[Antes, panel](evidence/a3-hf1/before-panel.png) y [después, etapas](evidence/a3-hf1/after-step-1.png), [estructura](evidence/a3-hf1/after-step-2.png), [numeración](evidence/a3-hf1/after-step-3.png), [sustituyentes](evidence/a3-hf1/after-step-4.png), [estereoquímica](evidence/a3-hf1/after-step-5.png), [construcción](evidence/a3-hf1/after-step-6.png). [Selección molecular](evidence/a3-hf1/after-stereo-selection.png) y [nombre interactivo](evidence/a3-hf1/after-name-navigation.png).

Los recibos de navegación [antes](evidence/a3-hf1/before-navigation.json), [después ES](evidence/a3-hf1/after-navigation-es.json) y [después EN](evidence/a3-hf1/after-navigation-en.json) muestran el cambio de destino de `1R`. La prueba E2E verifica cursor, clic, teclado, etapa y átomo seleccionado en las dos vistas y anchos de escritorio y móvil. El ancho móvil es emulado; queda pendiente la aceptación táctil en un dispositivo físico.

## Matriz y límites

[Matriz completa](evidence/a3-hf1/matrix.json), con 21 estructuras y cuatro reservas. Los nombres y las estructuras de referencia se contrastaron con OPSIN mediante identidad isomérica de OpenChemLib. `FULL` indica reconciliación del nombre de referencia suministrado. `PARTIAL` indica que el nombre local existe y la reconciliación completa de ese nombre de referencia no está demostrada. `UNSUPPORTED` indica que la ruta local requiere evidencia externa y el nombre de referencia no se reconcilia. Los campos de nombre local son diagnósticos internos y pueden contener omisiones; no certifican su corrección. La matriz conserva por separado las salidas de 2013 y 1979.

La reconciliación de noradrenalina y algunas formas sencillas no cubre el nombre de referencia exacto. Los resultados parciales y no soportados conservan las protecciones existentes. Los nombres externos requieren evidencia y no se promueve cobertura parcial a FULL. La validación de referencias mediante OPSIN comprueba identidad, sin certificar preferencia normativa.

## Reproducción

```sh
node scripts/a3-hf1-reference-matrix.mjs --report
node --test --test-concurrency=1 tests/a3-hf1-mixed-hydroxy.test.mjs
node --test --test-concurrency=1 tests/e2e/a3-hf1-navigation.e2e.mjs
node scripts/validation-014-audit.mjs --verify
npm run typecheck
npm test
npm run build:pages
npm run validate:pages
```

La auditoría histórica verifica las 600 observaciones congeladas. Los E2E históricos se ejecutan secuencialmente en el flujo A3-HF1. El PR permanece en borrador para aceptación manual. La integración y el inicio de A4 requieren autorización explícita.
