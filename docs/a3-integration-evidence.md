# A3 · Integración y evidencia de validación

La corrección de prioridades CIP para alquenos carbocíclicos exocíclicos se integró mediante [PR #30](https://github.com/SciU-labs/OrgoRush/pull/30). El candidato es `95265a5909e3f89f2de238c8d7fdf3a91b585746` y su merge en main es `ebc9a1616a1d43f0965e53a1a3b28fec965b847a`.

Para VS101, las pruebas verifican Z en 2–3 y E en 5–8, con la primera diferencia en la esfera III. La suite de GitHub aprobó sus cuatro grupos, el build de producción, Pages, VALIDATION-014 y la E2E determinista. También se aprobaron typecheck, pruebas focalizadas y E2E bilingües en el candidato. La nueva ejecución local secuencial sigue en curso y no constituye todavía una certificación completa.

La comparación profunda documentada utiliza la subregla 1a dentro de límites explícitos. Los isótopos explícitos, la pseudoasimetría y las reglas que dependen de otras unidades requieren tratamiento adicional. Véanse [el banco CIP](../reports/cip-advanced/README.md) y [el informe acíclico](../reports/cip-advanced/deep-acyclic.md). El informe acíclico conserva una incidencia histórica de VS101 anterior a PR #30. No se ejecutó nuevamente RDKit durante esta integración.

Los criterios originales completos de cierre A3 y la fase siguiente no aparecen identificados en el roadmap versionado consultado. Su ubicación debe confirmarse para completar el registro formal de fase y preparar el siguiente incremento.
