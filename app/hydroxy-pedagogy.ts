import type { GeneratedMolecule } from "./name-to-molecule.ts";
import type { NameComponent } from "./compositional-name-model.ts";
import type { AppLanguage } from "./i18n.ts";
import { heteroatomEvidence } from "./heteroatom-pedagogy.ts";

/** Locate an OH by its bonded carbon and its verified naming scope. */
export function hydroxylPresentation(atomIds: readonly number[], graph: GeneratedMolecule,
  components: readonly NameComponent[], language: AppLanguage) {
  const hydroxyls=heteroatomEvidence(graph).filter(e=>e.role==="hydroxyl"||e.role==="phenolic-hydroxyl");
  const oxygen=graph.atoms.find(a=>a.element==="O" && atomIds.includes(a.id)
    && hydroxyls.some(e=>e.center===a.id)
    && graph.bonds.filter(([x,y])=>x===a.id||y===a.id).length===1);
  if(!oxygen)return;
  const edge=graph.bonds.find(([x,y,o])=>o===1&&(x===oxygen.id||y===oxygen.id));
  if(!edge)return;
  const carbon=edge[0]===oxygen.id?edge[1]:edge[0];
  if(graph.atoms.find(a=>a.id===carbon)?.element!=="C")return;
  const aromatic=(graph.rings??[]).some(r=>r.kind==="aromatic"&&r.atomIds.includes(carbon));
  const parent=components.find(c=>c.id==="parent");
  const parentLocant=parent?.numbering.find(([id])=>id===carbon)?.[1];
  const root=components.find(c=>c.role==="substituent"&&c.parentId==="parent"&&c.atomIds.includes(carbon));
  const internal=root?components.filter(c=>c.id===root.id||c.parentId===root.id)
    .flatMap(c=>c.internalNumbering??c.numbering).find(([id])=>id===carbon)?.[1]:undefined;
  const rootLocant=root?.numbering.find(([id])=>parent?.atomIds.includes(id))?.[1];
  const en=language==="en";
  const kind=aromatic?(en?"Phenolic hydroxyl":"Hidroxilo fenólico"):(en?"Aliphatic hydroxyl":"Hidroxilo alifático");
  const scope=parentLocant!==undefined?(en?`C${parentLocant} of the parent`:`C${parentLocant} de la estructura principal`)
    :internal!==undefined&&rootLocant!==undefined?(en?`C${internal} of the substituent at parent C${rootLocant}`:`C${internal} del sustituyente en C${rootLocant} de la estructura principal`)
    :undefined;
  return {label:scope?`${kind} · ${scope}`:kind,oxygen:oxygen.id,carbon,aromatic,parentLocant,internal,rootLocant};
}

/** Describe the boundary bond of a mapped substituent, including its actual attachment atom. */
export function substituentAttachmentExplanation(root: NameComponent, parent: NameComponent,
  components: readonly NameComponent[], graph: GeneratedMolecule, language: AppLanguage) {
  if(root.role!=="substituent"||root.parentId!==parent.id)return;
  const boundary=graph.bonds.filter(([a,b,o])=>o===1 &&
    (root.atomIds.includes(a)&&parent.atomIds.includes(b)||root.atomIds.includes(b)&&parent.atomIds.includes(a)));
  if(boundary.length!==1)return;
  const [a,b]=boundary[0]!, anchor=parent.atomIds.includes(a)?a:b, attached=anchor===a?b:a;
  const element=graph.atoms.find(atom=>atom.id===attached)?.element;
  const outer=parent.numbering.find(([id])=>id===anchor)?.[1];
  const core=components.find(c=>c.parentId===root.id&&c.atomIds.includes(attached)
    &&c.atomIds.every(id=>graph.atoms.find(atom=>atom.id===id)?.element==="C"));
  // This explanation supplements the mixed-hydroxyl carbon-chain grammar.
  // Other attachment grammars retain their own nitrogen/oxygen explanations.
  if(element!=="C"||!core||!hydroxylPresentation(root.atomIds,graph,components,language))return;
  const inner=core?.numbering.find(([id])=>id===attached)?.[1];
  if(outer===undefined||!element)return;
  const en=language==="en";
  if(inner===undefined)return;
  return en?`The substituent connects parent C${outer} to its C${inner}.`
    :`El enlace de unión conecta C${outer} de la estructura principal con C${inner} del sustituyente.`;
}

/** Explain nested descriptor scopes only when all relevant intervals have graph mappings. */
export function nestedAssemblyExplanation(name:string, parent:NameComponent, components:readonly NameComponent[],
  graph:GeneratedMolecule, language:AppLanguage) {
  const descriptors=components.filter(c=>c.id.startsWith("stereo-") && /^\d+[RS]$/.test(c.text)
    &&name.slice(c.start,c.end)===c.text && c.atomIds.length===1
    &&graph.atoms.some(a=>a.id===c.atomIds[0]&&a.tetrahedralParity===c.text.slice(-1)));
  const nested=descriptors.flatMap(d=>{
    const root=components.find(c=>c.role==="substituent"&&c.parentId===parent.id&&c.atomIds.includes(d.atomIds[0]));
    if(!root)return [];
    const core=components.find(c=>c.parentId===root.id&&c.atomIds.includes(d.atomIds[0])
      &&c.numbering.some(([id])=>id===d.atomIds[0]));
    const outer=root.numbering.find(([id])=>parent.atomIds.includes(id))?.[1];
    const inner=core?.numbering.find(([id])=>id===d.atomIds[0])?.[1];
    if(outer===undefined||inner===undefined)return [];
    const positions=[...new Set(components.filter(c=>c.parentId===root.id&&c.id!==core?.id)
      .flatMap(c=>c.numbering.filter(([id])=>core?.atomIds.includes(id)).map(([,n])=>n)))];
    return [{outer,inner,positions,descriptor:d.text}];
  });
  if(!nested.length||nested.length!==descriptors.length)return;
  const en=language==="en";
  const details=nested.map(n=>en
    ? `The substituent at parent C${n.outer} uses its own locants ${[...new Set([n.inner,...n.positions])].join(", ")}; (${n.descriptor}) specifies the configuration at its C${n.inner}.`
    : `El sustituyente de C${n.outer} tiene sus propios localizadores ${[...new Set([n.inner,...n.positions])].join(", ")}. (${n.descriptor}) indica la configuración de su C${n.inner}.`).join(" ");
  const grouping=/[\[\]{}()]/.test(name);
  return en?`Start with the parent ${parent.text}. ${details}${grouping?" The grouping marks delimit the nested substituent.":""} The resulting name is ${name}.`
    :`La estructura principal es ${parent.text}. ${details}${grouping?" Los signos de agrupación delimitan el sustituyente anidado.":""} El nombre resultante es ${name}.`;
}
