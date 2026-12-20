# A3 · Integración y evidencia de validación

La corrección de prioridades CIP para alquenos carbocíclicos exocíclicos se integró mediante [PR #30](https://github.com/SciU-labs/OrgoRush/pull/30). El candidato es `95265a5909e3f89f2de238c8d7fdf3a91b585746` y su merge en main es `ebc9a1616a1d43f0965e53a1a3b28fec965b847a`.

Para VS101, las pruebas verifican Z en 2–3 y E en 5–8, con la primera diferencia en la esfera III. La suite de GitHub aprobó sus cuatro grupos, el build de producción, Pages, VALIDATION-014 y la E2E determinista. También se aprobaron typecheck, pruebas focalizadas y E2E bilingües en el candidato. La nueva ejecución local secuencial sigue en curso y no constituye todavía una certificación completa.

La comparación profunda documentada utiliza la subregla 1a dentro de límites explícitos. Los isótopos explícitos, la pseudoasimetría y las reglas que dependen de otras unidades requieren tratamiento adicional. Véanse [el banco CIP](../reports/cip-advanced/README.md) y [el informe acíclico](../reports/cip-advanced/deep-acyclic.md). El informe acíclico conserva una incidencia histórica de VS101 anterior a PR #30. No se ejecutó nuevamente RDKit durante esta integración.

El roadmap recuperado de la planificación establece ocho apartados: A3.1 contrato normativo, A3.2 selección parental, A3.3 numeración y localizadores, A3.4 sustituyentes y composición recursiva, A3.5 multiplicidad y citación, A3.6 estereoquímica, A3.7 construcción del nombre y A3.8 ordenamiento y agrupación automática de etapas. A3 permanece abierta mientras se validan A3.7 y A3.8. La fase posterior no consta en el material recuperado.

## A3.7 y A3.8 · Estado de la implementación

A3.7 dispone de un inventario de intervalos del nombre y de decisiones de ensamblaje condicionadas por componentes conciliados, dependencias y evidencia visible. Los perfiles y familias soportados continúan sujetos a sus propias gramáticas y a la reconciliación con el grafo. Cuando faltan componentes o evidencia, la decisión de ensamblaje completo se omite.

A3.8 cuenta con un organizador para las rutas que usan el plan pedagógico común. Ordena las etapas según las dependencias registradas y conserva las agrupaciones y objetivos declarados. Las decisiones con prerrequisitos ausentes o cíclicos no se presentan como verificadas. La ruta FULL general también ordena las etapas de composición con las dependencias verificadas y conserva los identificadores de resaltado al renumerarlas. En casos con ciclos o referencias visuales imposibles de trasladar, suprime las etapas y registra la limitación. No todas las rutas aportan sus decisiones al organizador común. La validación integral de A3.7 y A3.8 y el cierre formal de A3 permanecen pendientes.
