# Agrupación pedagógica de sustituyentes independientes

La rama `feature/complex-name-explanations` parte de `7f0c7e6`. La restricción inicialmente interpretada como bloqueo fue modificada: se autoriza mejorar otros casos siempre que no se degraden sus capacidades. La propuesta agrupa ocurrencias del mismo prefijo únicamente cuando el modelo y el grafo muestran regiones disjuntas, localizadores distintos y una unión directa de cada una al mismo padre. No usa la identidad de TNT ni modifica nomenclatura, reconocimiento funcional o criterios FULL/PARTIAL.

## Evidencia funcional

- **TNT:** antes nueve etapas, después siete. Los tres nitros aparecen como sustituyentes independientes en una etapa, con localizadores 1, 3, 5 y multiplicador tri; permanecen los controles individuales y el agregado. Padre, numeración, orden alfabético y construcción se conservan. El nombre y FULL se mantienen en español e inglés. Evidencia: `evidence/after-final-browser.json`; antes: `C:/Dev/Hydrocarbon-Lab/outputs/recovery-testosterone/reports/recovery-testosterone/evidence/historical-browser.json`.
- **1,3,5-tricloro-2-etil-4-metoxibenceno:** tres cloros independientes en posiciones 1, 3, 5, contados por tri; los controles individuales resaltan cada cloro y su enlace al anillo en ES y EN. La agrupación comunica su relación con el mismo padre en una etapa en lugar de tres, preservando los localizadores y la selección individual. `FULL` en ambos idiomas.
- **1-cloro-2,4-dimetil-5-nitrobenceno:** los dos metilos se agrupan en las posiciones 2 y 4, contados por di; sus controles individuales resaltan cada carbono y enlace de unión en ES y EN. `FULL` en ambos idiomas. Las capturas y el DOM de ambos casos están en `evidence/repeat-groups-final-*`.
- **Ibuprofeno:** texto completo, nombre, estado, fragmentos y primera selección capturada coinciden con la base en ambos idiomas; se conserva la distinción entre C2 del padre, C4 del fenilo y numeración interna del 2-metilpropilo.
- **Testosterona:** texto, nombre, fragmentos y primera selección coinciden con la base en ES/EN; `FULL` y seis etapas.
- **Etanol, 2-metilpropan-1-ol, fenol y paracetamol:** nombre, función principal, texto completo, estado, fragmentos y primera selección capturada coinciden con la base en ES/EN. No se afirma una inspección manual de cada control de esas moléculas.

Los ejemplos de tricloro y dimetilo conservan algunas etapas individuales anteriores para otros sustituyentes con el título «Composición de los sustituyentes anidados», aunque están unidos al padre; esta limitación preexistente queda fuera de la agrupación de ocurrencias equivalentes. En los grupos repetidos la explicación de tri/di también puede aparecer en un detalle de control además del texto de la etapa.

## Validación

- 40/40 pruebas focalizadas: reconciliación de bencenos, razonamiento y testosterona. Incluyen comprobación de átomos y enlaces de cada ocurrencia y existencia del control agregado, en ES/EN. `evidence/final-tests.log`.
- TypeScript y `git diff --check`: aprobados.
- Comparación visual ES/EN y selecciones reales: `evidence/repeat-groups-final-browser.json`. La ejecución previa `repeat-groups-browser.json` falló por servidor detenido y no cuenta como validación.
- Las 38 pruebas anteriores se reutilizaron como referencia y se ejecutaron de nuevo junto a las dos nuevas sobre el código final.

La evidencia histórica adicional para TNT se encuentra en los worktrees `compare-f3346a7`, `compare-28c1992`, `compare-d1eff41` y `recovery-testosterone`, en sus directorios `reports/recovery-testosterone/evidence/`. No se hicieron push, merge ni despliegue.
