# A3.6c.1 · Prioridades profundas en ligandos acíclicos

La base de comparación es la infraestructura `c505ca52fbabe6583c1e2281f738fb0d8c22a510` sobre el motor `d155612acd74c30ba2f5ed13546ac63e7dbc5c4f`. El merge de A3.6b.2 en main, `5c0ef4c9d4c4467efa0fe0f210ee0f16e2296145`, tiene exactamente el árbol Git de ese motor. Las medidas de esta fase corresponden a `47d84364cedf8f496b1fa5bf27a367b855935176` (árbol de aplicación `415e7df9e3905a5a36c9aac1bfb0edae00e1a075`).

## Cómo se establece una prioridad

El comparador genera dos digrafos finitos de ocurrencias desde el mismo centro. Cada ocurrencia conserva su número atómico, tipo, átomo real de origen cuando existe y camino desde la raíz. Los enlaces múltiples generan copias terminales del átomo opuesto en ambas direcciones. El H implícito conserva el camino hasta su átomo portador. El valor cero rellena posiciones vacías para la comparación.

La firma de cada subárbol se construye de abajo arriba. Entre hermanos, una firma ordena bloques equivalentes hasta la primera diferencia. Entre ligandos, se recorre una esfera completa antes de pasar a la siguiente y se comparan por separado las listas de hijos de cada progenitor. El resultado de prioridad contiene las esferas hasta la decisiva, el índice del bloque y la posición enfrentada. Los controles siguen usando los átomos y enlaces reales de la rama. Las coordenadas solo intervienen después, en la lectura de la geometría especificada del doble enlace.

El fundamento es P-92.1.4 (digrafo), P-92.1.4.2 (enlaces múltiples), P-92.1.5 (precedencia de esferas y ramas), P-92.1.6 (primera diferencia al aplicar una regla) y P-92.2.1 (números atómicos). Las propuestas de Hanson et al. para 1b, 2 y 6 quedan identificadas en la auditoría de la base. El cálculo implementado aplica 1a. [IUPAC, capítulo P-9](https://iupac.qmul.ac.uk/BlueBook/P9.html) · [Hanson et al.](https://pubmed.ncbi.nlm.nih.gov/30059222/)

| Consumidor | Condición de uso y límite |
|---|---|
| R/S local, estructural y FULL, perfil 2013 | La prueba existente de esferas I y II conserva su precedencia. Ante un empate, la comparación profunda debe demostrar la prioridad de cada par adyacente en el orden del inspector. OpenChemLib aporta la configuración especificada. Una decisión sobre cuatro ligandos también puede explicar por qué se omite R/S en un centro sin configuración. |
| E/Z en las mismas rutas | Se evalúa cada extremo por separado. Una comparación profunda debe coincidir con el átomo de prioridad mayor empleado por el inspector geométrico. Solo con ambas prioridades verificadas y geometría especificada se explica el descriptor. El extremo ya demostrado conserva su evidencia si falta la del otro. |
| Numeración, nomenclatura y perfil de 1979 | El consumidor de desempates de numeración solicita explícitamente la inspección anterior. El comparador pedagógico de 2013 no participa en la generación del nombre ni sustituye la asignación de paridad. |
| Resultados parciales | La visita a un ciclo, una valencia no representable o un empate que exige distinguir estereounidades impiden una conclusión bajo esta prueba. La igualdad constitucional requiere agotar los dos árboles con la misma firma de constitución. Un presupuesto agotado y una entrada inconsistente tienen resultados propios. |

El presupuesto ordinario por par es de 48 esferas y 1.024 ocurrencias. La construcción es conservadora: se certifica la aciclicidad y se construyen las firmas antes de emitir la prueba profunda. Un ciclo o un límite distante puede impedir demostrar una diferencia más próxima por esta vía. Las comparaciones proximales ya verificadas siguen disponibles. El informe registra el número de ocurrencias de las comparaciones profundas aceptadas. Esta medida determinista excluye intentos descartados, importación y renderizado.

## Caso de aceptación y transferencia

Para `CC/C(CCC)=C/C`, los índices del grafo importado son 3 y 7 en el doble enlace. Desde 3, propilo empieza en 4 y etilo en 2. En I se compara C con C; en II ambos dan [C,H,H]. En III, por el camino 3–4–5–6 del propilo se obtiene [C,H,H], frente a [H,H,H] en el etilo. Desde 7 se compara metilo (átomo 8) con H. Los dos ligandos de prioridad mayor quedan al mismo lado y el descriptor es Z.

En español la justificación muestra «En la esfera 3, las ramas correspondientes dan [C, H, H] y [H, H, H]». En inglés muestra «In sphere 3, the corresponding branches give [C, H, H] and [H, H, H]». La selección de los ligandos conserva la región molecular de cada extremo. La inversión del SMILES, la reflexión del dibujo conservando la paridad y la renumeración con inversión del orden de inserción se verifican en el banco.

| Transferencia | Resultado del oráculo y de la decisión |
|---|---|
| `th-third`, `th-fourth` | R con testigos III y IV. |
| `hierarchy` | S en III. Los dos multiconjuntos globales de la esfera son iguales; decide el bloque dependiente de O. |
| `breadth` | R en II. O,N,H precede a O,C,H antes de bajar por la rama de O. |
| `ez-both-deep`, `ez-fifth` | Z, con III en ambos extremos del primero y V en el extremo decisivo del segundo. |
| `th-distal-carbonyl` | S en III. La segunda entrada O de [O,(O),H] tiene como origen el enlace carbonílico real. |
| `ez-long-tie` | El comparador aislado distingue C de H en XII. El inspector previo no asigna una configuración; la ruta pedagógica conserva el caso sin resolver. |
| `cycle`, `isotope` | La prueba profunda cíclica y la importación con D siguen pendientes. |

## Comparación experimental

| Resultado | Propio anterior (22) | Propio actual (25) | Externo anterior | Externo actual |
|---|---:|---:|---:|---:|
| Evidencia suficiente | 12 | 22 | 96 | 103 |
| Configuración correcta, evidencia incompleta | 8 | 1 | 353 | 346 |
| Configuración discordante | 0 | 0 | 2 | 2 |
| Sin resolver | 1 | 1 | 75 | 75 |
| Fuera de alcance | 0 | 0 | 182 | 182 |
| Error de importación | 1 | 1 | 447 | 447 |
| No verificable | 0 | 0 | 2 | 2 |

Hay siete promociones entre los 22 controles originales y tres controles adicionales. El corpus externo conserva las 300 estructuras y las 1.157 observaciones. Se promocionan VS026/2, VS033/2 y VS146/16 en II, VS053/10 y VS136/10 en III, y VS105/5 y VS115/5 en IV. Catorce unidades adicionales adquieren evidencia local en III y conservan su clasificación incompleta porque el conjunto de reglas publicado para su estructura incluye distinciones adicionales. Ninguna configuración observada cambia. El banco conserva las dos discordancias anteriores y las transformaciones no introducen fallos de invariancia.

En el corpus externo hay 69 observaciones con profundidad pedagógica I, 270 con II, 16 con III y 2 con IV. En 800 no existe profundidad completa registrada. Las comparaciones profundas aceptadas visitan en conjunto 1.015 ocurrencias, con un máximo de 93 por unidad. Para los fixtures propios las cifras son 198 y 34. [Datos propios por unidad](own-comparison.tsv) · [Datos externos por unidad](external-comparison.tsv) · [Observaciones propias](observations.json)

Para repetir la comparación, generar los informes en sendos checkouts siguiendo el procedimiento de la auditoría de A3.6c.0 y ejecutar `node scripts/cip-validation/compare.mjs DIRECTORIO_ANTERIOR DIRECTORIO_ACTUAL resultado.tsv`. El ejecutor comprueba las claves de unidad, los oráculos y el denominador externo.

## Incidencia independiente · VS101

La revisión del corpus es `6b9f9db46dadc6749da8234b05164e1e0fb413b9`. Los nueve átomos pesados conservan el índice de origen; los nueve enlaces, incluido el cierre 3–7, coinciden con la referencia. El SMILES tiene dos dobles enlaces exocíclicos configurados. Los autores, RDKit 2025.09.6 y OpenChemLib al importar coinciden en ambos descriptores. Los productos de signos se calcularon con las coordenadas del grafo editable después de la importación.

| Enlace | Referencias de RDKit | Áreas con signo | Autores / RDKit / OCL | Referencias del inspector OrgoRush | Resultado del inspector |
|---|---|---|---|---|---|
| 2–3 | 1 y 4 | +0,8660 y +0,8090 | Z | 1 y 7 | E |
| 5–8 | 4 y 9 | +0,8090 y −0,8660 | E | 6 y 9 | Z |

La causa de las dos inversiones es la elección del camino alrededor del anillo por el inspector geométrico anterior. En cada extremo del anillo, la rama por 4 alcanza antes el otro carbono con doble enlace. La lista C,C,C precede a C,H,H en la esfera III. Con las referencias verificadas, el dibujo importado ya da las relaciones correctas. La llamada acíclica no interviene en estas unidades. Una intervención separada deberá contrastar la prioridad de las dos rutas de anillo y proteger ambos enlaces contra inversiones. Reproducción tras generar el export externo:

```sh
node scripts/cip-validation/inspect-geometry.mjs ../cip-source.json VS101 2,3,1,4 5,8,4,9
```

Se comprobó también la exportación SMILES del grafo editable. Al releerla, RDKit avisa de direcciones incompatibles y pierde la especificación de uno de los enlaces. Este hallazgo de interoperabilidad requiere una prueba separada de ida y vuelta. La discrepancia de prioridades descrita en la tabla se reproduce directamente en memoria antes de exportar. [Corpus versionado](https://github.com/CIPValidationSuite/ValidationSuite/tree/6b9f9db46dadc6749da8234b05164e1e0fb413b9) · [Etiquetador independiente](https://www.rdkit.org/docs/source/rdkit.Chem.rdCIPLabeler.html)
