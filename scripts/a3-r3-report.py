import argparse
import json
from pathlib import Path
from collections import Counter

parser=argparse.ArgumentParser(description='Compare captured A3-R3 DOM evidence')
parser.add_argument('--evidence-dir',type=Path,default=Path('outputs/a3-r3-visual-evidence'))
parser.add_argument('--output',type=Path,default=Path('docs/a3-r3-before-after.md'))
args=parser.parse_args()
root=args.evidence_dir
names=['hexane','propan-2-ol','dimethylpentane','ethylmethylhexane','butene-e','butanol-r','hydroxybutanoic-acid','aspirin','ibuprofen','metoprolol','fluoxetine','tnt','testosterone','holdout-n-locant','holdout-nested','holdout-multiplicity','holdout-fused']
lines=['# A3-R3: métricas comparativas por etapa','',
 'Indicadores DOM, no una medición empírica de carga cognitiva. Se cuentan botones de fragmentos en la etapa; no incluyen botones de etapa ni fundamentaciones. La visibilidad se midió con expansiones cerradas. La columna de duplicación visible cuenta controles con texto idéntico en una misma etapa y no prueba redundancia semántica. Los ámbitos solo se cuentan cuando están etiquetados explícitamente. Los JSON del artefacto conservan identificadores, etiquetas accesibles y decisiones disponibles para revisión.','',
 '| Estructura | Idioma | Etapa | Visibles antes → después | Disponibles ocultos antes → después | Texto visible duplicado antes → después | Ámbitos etiquetados antes → después |','| --- | --- | --- | ---: | ---: | ---: | ---: |']
def measure(step):
 c=step['controls']; visible=[x for x in c if x['visible']]; counts=Counter(x['text'] for x in visible)
 return len(visible),len(c)-len(visible),sum(n-1 for n in counts.values() if n>1),len({x['scope'] for x in c if x['scope']})
for name in names:
 for lang in ('es','en'):
  before=json.loads((root/f'before-{name}-{lang}-metrics.json').read_text(encoding='utf-8'))
  after=json.loads((root/f'after-{name}-{lang}-metrics.json').read_text(encoding='utf-8'))
  if len(before)!=len(after):
   lines.append(f'| {name} | {lang} | Etapas no comparables automáticamente: {len(before)} → {len(after)} | — | — | — | — |');continue
  for a,b in zip(before,after):
   if not (a['controls'] or b['controls']):continue
   x,y=measure(a),measure(b);title=(b['title'] or '').replace('|','\\|')
   lines.append(f'| {name} | {lang} | {title} | {x[0]} → {y[0]} | {x[1]} → {y[1]} | {x[2]} → {y[2]} | {x[3]} → {y[3]} |')
lines+=['','La comparación de decisiones y objetivos moleculares en las proyecciones de ibuprofeno, metoprolol, TNT y testosterona conservó las mismas decisiones, identificadores de controles, átomos y enlaces, así como el estado de cobertura. Las pruebas estructurales comprueban la existencia de objetivos para la matriz y cuatro casos de reserva. Una expansión requiere una interacción adicional; sus controles permanecen accesibles y la navegación semántica puede abrirla. La redundancia semántica y la aceptabilidad pedagógica requieren revisión manual cuando no existe evidencia suficiente para inferirlas.','']
args.output.write_text('\n'.join(lines),encoding='utf-8')
