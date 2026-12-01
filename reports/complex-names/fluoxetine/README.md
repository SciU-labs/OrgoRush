# C01 — Explicación de la fluoxetina

La estructura importada fue `CNCCC(c1ccccc1)Oc1ccc(cc1)C(F)(F)F` (sin configuración especificada). El nombre bruto de `analyzeMolecule` fue `N--1-alcoxi-N-metilbencen-1-amina`; no se presenta como nombre activo validado. La UI mostró `3-fenil-N-metil-3-[4-(trifluorometil)fenoxi]propan-1-amina` en ES y `N-methyl-3-phenyl-3-[4-(trifluoromethyl)phenoxy]propan-1-amine` en EN, con identidad PubChem CID 3386. La UI indica el origen PubChem y localización composicional, así como identidad estructural verificada; PIN no verificado. Antes y después el soporte mostrado fue FULL; este cambio no modifica sus criterios.

## Antes y después

La explicación anterior contenía nueve etapas y ya justificaba la amina secundaria, el padre de tres carbonos, C1/C3, N-metilo, fenilo, oxígeno de unión, C1 interno del fenoxi, C4 del trifluorometilo y los tres F. Disponía de controles gráficos para esas regiones. Las partes del fenoxi y su sustituyente interno aparecían en dos etapas separadas y la relación de composición no se expresaba conjuntamente.

La presentación ahora reúne en una etapa los componentes descendientes que el modelo sitúa bajo una misma rama aromática unida por oxígeno al padre. Mantiene los controles y explica que forman un único sustituyente y que los localizadores de cadena y anillo tienen ámbitos distintos. El nombre activo y su secuencia final siguen visibles; la etapa final de construcción permanece genérica y la explicación completa tiene **ocho etapas**, por encima del objetivo ideal de cinco a siete. No se alteró la gramática química ni se introdujo una excepción por molécula.

El flujo final explica: amina secundaria y sufijo; cadena propan-1-amina; numeración C1 a C3; N-metilo; fenilo unido directamente a C3; fenoxi unido por oxígeno a C3; C1 interno en la unión y trifluorometilo en C4 con tres átomos de flúor unidos a un mismo carbono; diferencia entre ámbitos; orden y nombre final; y ausencia de configuración R/S especificada en C3. La frase de construcción final sigue siendo un resumen general y no una descomposición interactiva adicional de todos los términos.

## Evidencia y validación

- DOM y procedencia: `../../fluoxetine-c01/evidence/baseline-browser.json` y `../../fluoxetine-c01/evidence/final-browser.json`; capturas con prefijos `baseline-` y `final-` en el mismo directorio.
- Prueba de navegador existente para destinos exactos: `../../fluoxetine-c01/evidence/final-controls.log` y capturas `final-controls/`. Pasó en ES/EN y en ambas representaciones; comprueba átomos y enlaces de los controles de la familia soportada.
- 62/62 pruebas focalizadas de aminas complejas, sustituyentes repetidos, testosterona y adaptador; `../../fluoxetine-c01/evidence/regressions-final.log`.
- TypeScript y build Pages aprobados; `../../fluoxetine-c01/evidence/pages-build-final.log` registra el build. `git diff --check` aprobado.
- Comparación DOM anterior/posterior de testosterona, paracetamol, ibuprofeno, TNT, etanol, fenol, 2-metilpropan-1-ol, tricloro y dimetilo: nombres, grupos, texto, soporte y lista de fragmentos idénticos en ES/EN. La ejecución de regresiones precedió únicamente una ampliación textual restringida a la rama aromática de la familia afectada; las pruebas focalizadas y de controles se repitieron en el estado final.

## Límites

El nombre local bruto sigue siendo incompleto; no se modificó el motor. FULL es el estado de conciliación ya existente de la UI y no certifica PIN. La captura real no demuestra una evaluación educativa con estudiantes. El montaje final en una sola etapa estructurada con todos los componentes permanece como posible mejora futura; no se añadió una capa ni un adaptador específico.
