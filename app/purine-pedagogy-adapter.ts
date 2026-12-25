import type { GeneratedMolecule } from "./name-to-molecule.ts";
import type { NameComponent, ValidatedNameDerivation } from "./validated-name-derivation.ts";
import { renderPedagogicalDecisionPlan, type PedagogicalDecision, type PedagogicalStepPlan } from "./pedagogical-decision-model.ts";
import { numberedAttachmentDecisions } from "./numbered-attachment-decisions.ts";
import { buildPedagogicalNameInventory, nameComponentBinding } from "./pedagogical-name-inventory.ts";
import { completeNameAssemblyDecision, parentStemDecision } from "./name-construction-pedagogy.ts";
import { recognizePurineParent } from "./purine-derivation.ts";

type Region = Pick<PedagogicalDecision, "atomIds" | "bondIds" | "locants">;
const positions = (region: Region) => region.locants.join(", ");
const labelList = (labels: string[]) => labels.join(", ");

export function adaptPurineEvidence(graph: GeneratedMolecule, derivation: ValidatedNameDerivation) {
  if (derivation.status !== "FULL" || derivation.parentSystem !== "purine") return null;
  const byId = new Map(derivation.components.map(component => [component.id, component]));
  const parent = byId.get("parent"), nitrogens = byId.get("purine-nitrogens"), fusion = byId.get("purine-fusion");
  const structure = recognizePurineParent(graph);
  if (!parent || !nitrogens || !fusion || !structure
    || parent.numbering.length !== structure.numbering.length
    || structure.numbering.some(([atom, n]) => !parent.numbering.some(([id, p]) => atom === id && n === p))) return null;
  const numberedParent = parent;

  const decisions: PedagogicalDecision[] = [];
  const plan: PedagogicalStepPlan[] = [];
  const inventory = buildPedagogicalNameInventory(derivation, graph);
  const atoms = new Map(graph.atoms.map(atom => [atom.id, atom]));
  const hydrogens = new Map(structure.hydrogens);
  const parentAtoms = new Set(structure.atomIds);
  const element = (id: number) => atoms.get(id)?.element ?? "C";
  const incident = (id: number) => graph.bonds.filter(([a, b]) => a === id || b === id);
  const regionOf = (numbering: NameComponent["numbering"]): Region => {
    const ids = new Set(numbering.map(([id]) => id));
    const bondIds = graph.bonds.filter(([a,b]) => ids.has(a) || ids.has(b)).map(([a,b]) => [a,b] as [number,number]);
    return {atomIds:[...new Set(bondIds.flat())],bondIds,locants:numbering.map(([,n]) => n)};
  };
  const label = (atom: number, position: number | string) => element(atom) + position;

  function decide(id: string, kind: PedagogicalDecision["kind"], rule: string, region: Region, unitIds: string[],
    explanation: PedagogicalDecision["explanation"], dependsOn: string[], why?: PedagogicalDecision["why"]) {
    const units = inventory.components.filter(unit => unitIds.includes(unit.id) && unit.evidence === "available");
    const fragments = units.map(unit => unit.text);
    decisions.push({id,kind,family:"purine",rule,evidenceSource:"reconciled purine numbering, graph and exact name intervals",
      ...region,numberingScope:"parent",result:fragments.join(" "),nameFragments:fragments,
      componentBindings:units.map(nameComponentBinding),explanation,why,dependsOn,verification:"verified"});
    return id;
  }
  function step(id: string, title: PedagogicalStepPlan["title"], componentIds: string[],
    decisionIds = [id], detailDecisionIds: string[] = []) {
    plan.push({id,title,componentIds,decisionIds,detailDecisionIds});
  }

  const parentRegion = {atomIds:structure.atomIds,bondIds:structure.bondIds,locants:structure.numbering.map(([,n]) => n)};
  const parentId = decide("purine.parent","parent-selection","retained-fused-purine-parent",parentRegion,["parent"],
    {en:"A six-membered ring and a five-membered ring share C4–C5. Their nine distinct atoms and the arrangement of four ring nitrogens identify the retained purine parent.",
      es:"Un anillo de seis miembros y otro de cinco comparten C4–C5. Sus nueve átomos distintos y la disposición de los cuatro nitrógenos identifican el padre retenido purina."}, []);
  step(parentId,{en:"Choose the fused parent",es:"Elegir el padre fusionado"},[parent.id,fusion.id]);
  const numberingId = decide("purine.numbering","conventional-numbering","retained-purine-atom-map",parentRegion,[],
    {en:"The conventional purine map places nitrogen at N1, N3, N7 and N9 and the shared carbons at C4 and C5. The written locants refer to this map.",
      es:"El mapa convencional de la purina sitúa los nitrógenos en N1, N3, N7 y N9 y los carbonos compartidos en C4 y C5. Los localizadores escritos remiten a este mapa."},[parentId],
    {en:"The six-membered path is N1–C2–N3–C4–C5–C6; the other path runs C5–N7–C8–N9–C4.",
      es:"El recorrido de seis miembros es N1–C2–N3–C4–C5–C6; el otro sigue C5–N7–C8–N9–C4."});
  step(numberingId,{en:"Numbering",es:"Numeración"},[parent.id,nitrogens.id]);

  function attachments(component: NameComponent, externalElement: "C" | "O", order: 1 | 2) {
    const sites = numberedAttachmentDecisions({graph,derivation,parent:numberedParent,components:[component],
      family:"purine",numberingDecisionId:numberingId}).filter(({bondIds:[[site, external]]}) => {
      const bond = incident(external);
      return element(external) === externalElement && !atoms.get(external)?.charge && bond.length === 1
        && (bond[0]![2] ?? 1) === order && (order === 1 ? hydrogens.get(site) === 0 : element(site) === "C");
    });
    if (sites.length !== component.numbering.length || new Set(sites.map(site => site.locants[0])).size !== sites.length
      || new Set(sites.map(site => site.atomIds[1])).size !== sites.length) return null;
    const bondIds = sites.map(site => site.bondIds[0]!);
    return {sites,region:{atomIds:[...new Set(bondIds.flat())],bondIds,locants:sites.map(site => site.locants[0]!)}};
  }

  function multiplier(component: NameComponent, region: Region, dependsOn: string[], counted: {en: string; es: string}) {
    const unit = inventory.components.find(c => c.id === component.id + ".multiplier");
    if (!unit) return [];
    const count = region.locants.length;
    return [decide("purine." + component.id.slice("purine-".length) + ".multiplier",
      "functional-multiplicity","multiplier-counts-mapped-sites",region,[unit.id],
      {en:`“${unit.text}” counts ${count} distinct ${counted.en}.`,
        es:`«${unit.text}» cuenta ${count} ${counted.es} distintos.`},dependsOn)];
  }

  const methyl = byId.get("purine-methyl");
  const methylGroups = methyl && attachments(methyl,"C",1);
  if (methyl && methylGroups) {
    const {sites,region} = methylGroups;
    const locantsId = decide("purine.methyl.locants","attachment-locants","methyl-locants-from-parent-ends",region,
      [methyl.id + ".locants"],{en:`The locants ${positions(region)} identify the parent ends of the methyl bonds.`,
        es:`Los localizadores ${positions(region)} identifican los extremos parentales de los enlaces a los metilos.`},
      sites.map(site => site.id));
    const id = decide("purine.methyl","substituent-recognition","parent-h-replaced-by-methyl",region,[methyl.id],
      {en:`Each attached terminal carbon is a –CH₃ group. A methyl bond replaces a parent H at each of these sites: ${labelList(region.bondIds.map(([site], i) => label(site,region.locants[i]!)))}.`,
        es:`Cada carbono terminal enlazado es un grupo –CH₃. Un enlace a metilo sustituye al H parental en cada uno de estos sitios: ${labelList(region.bondIds.map(([site], i) => label(site,region.locants[i]!)))}.`},
      [locantsId],region.locants.length === 1 ? {en:"A single methyl needs only the prefix methyl.",es:"Un solo metilo se expresa con el prefijo methyl."} : undefined);
    const multiplicity = multiplier(methyl,region,[id],{en:"methyl groups",es:"grupos metilo"});
    decisions.push(...sites);
    step(id,{en:"Place the methyl groups",es:"Situar los metilos"},[methyl.id],[id,locantsId,...multiplicity],sites.map(site => site.id));
  }

  const methylated = new Set(methylGroups?.region.bondIds.map(([atom]) => atom));
  const writtenHydrogens = new Set<number>();
  for (const kind of ["hydro","indicated"] as const) {
    const component = byId.get("purine-" + kind);
    if (!component) continue;
    const ids = component.numbering.map(([atom]) => atom);
    ids.forEach(id => writtenHydrogens.add(id));
    if (ids.some(id => element(id) !== "N" || hydrogens.get(id) !== (methylated.has(id) ? 0 : 1)
      || incident(id).filter(([a,b,order]) => parentAtoms.has(a) && parentAtoms.has(b) && (order ?? 1) === 1).length !== 2)) continue;
    const region = regionOf(component.numbering);
    const marked = component.numbering.map(([id,n]) => label(id,n));
    const replaced = component.numbering.filter(([id]) => methylated.has(id)).map(([id,n]) => label(id,n));
    const retained = component.numbering.filter(([id]) => !methylated.has(id)).map(([id,n]) => label(id,n));
    const outcome = {
      en:[retained.length ? `The reconciled structure retains N–H at ${labelList(retained)}.` : "",
        replaced.length ? `Methyl replaces the parent H at ${labelList(replaced)}, leaving zero H on those nitrogens.` : ""].filter(Boolean).join(" "),
      es:[retained.length ? `La estructura reconciliada conserva N–H en ${labelList(retained)}.` : "",
        replaced.length ? `El metilo sustituye al H parental en ${labelList(replaced)} y deja esos nitrógenos con cero H.` : ""].filter(Boolean).join(" "),
    };
    const scope = kind === "hydro" ? [component.id + ".locants",component.id]
      : inventory.components.filter(c => c.id.startsWith(component.id + ".")).map(c => c.id);
    const id = decide("purine." + kind,"parent-hydrogenation",
      kind === "hydro" ? "hydro-modifies-parent-unsaturation" : "indicated-h-identifies-parent-hydrogen-site",region,scope,
      kind === "hydro" ? {
        en:`The prefix “hydro” expresses formal addition of hydrogen to the parent at ${labelList(marked)}. Each marked nitrogen has two single ring bonds.`,
        es:`El prefijo «hydro» expresa la adición formal de hidrógeno al padre en ${labelList(marked)}. Cada nitrógeno marcado tiene dos enlaces simples en el anillo.`,
      } : {
        en:`The symbol H after a locant specifies the parent hydrogen site at ${labelList(marked)} and fixes the corresponding arrangement of ring double bonds.`,
        es:`El símbolo H tras un localizador identifica el sitio de hidrógeno del padre en ${labelList(marked)} y fija la disposición correspondiente de los dobles enlaces del anillo.`,
      },[numberingId,...replaced.length ? ["purine.methyl"] : []],outcome);
    const multiplicity = multiplier(component,region,[id],{en:"sites of formal hydrogen addition",es:"sitios de adición formal de hidrógeno"});
    step(id,kind === "hydro" ? {en:"Account for parent hydrogenation",es:"Justificar la hidrogenación del padre"}
      : {en:"Locate indicated hydrogen",es:"Situar el hidrógeno indicado"},[component.id],[id,...multiplicity]);
  }

  const implicit = structure.numbering.filter(([id]) => structure.nitrogenIds.includes(id) && hydrogens.get(id) === 1 && !writtenHydrogens.has(id));
  if (implicit.length) {
    const sites = labelList(implicit.map(([id,n]) => label(id,n)));
    const omittedIndicatedH = derivation.name === parent.text && implicit.length === 1 && implicit[0]![1] === 7;
    const id = decide("purine.implicit-h","parent-hydrogenation",
      omittedIndicatedH ? "retained-parent-permits-omission-of-7H" : "unwritten-parent-h-from-neutral-nitrogen-valence",regionOf(implicit),[],
      omittedIndicatedH ? {
        en:"The unsubstituted retained name purine permits omission of 7H. The reconciled parent has N–H at N7.",
        es:"El nombre retenido purine sin sustituir permite omitir 7H. El padre reconciliado tiene N–H en N7.",
      } : {en:`At ${sites}, two single ring bonds and neutral nitrogen valence three leave one implicit H per site. These sites have no written H locant.`,
        es:`En ${sites}, dos enlaces simples del anillo y la valencia tres del nitrógeno neutro dejan un H implícito por sitio. Estos sitios carecen de un localizador de H escrito.`},[numberingId]);
    (plan.findLast(s => s.id === "purine.hydro" || s.id === "purine.indicated") ?? plan[1])!.detailDecisionIds!.push(id);
  }

  const oxo = byId.get("purine-oxo");
  const carbonyls = oxo && attachments(oxo,"O",2);
  if (oxo && carbonyls) {
    const {sites,region} = carbonyls;
    const locantsId = decide("purine.oxo.locants","attachment-locants","carbonyl-locants-from-ring-carbons",region,[oxo.id + ".locants"],
      {en:`The suffix locants ${positions(region)} identify the ring carbons of the C=O bonds.`,
        es:`Los localizadores ${positions(region)} del sufijo identifican los carbonos del anillo que forman los enlaces C=O.`},sites.map(site => site.id));
    const parentLabels = new Map(numberedParent.numbering.map(([atom,locant])=>[atom,label(atom,locant)]));
    const adjacency = region.bondIds.map(([site])=>({site:parentLabels.get(site),
      neighbors:graph.bonds.flatMap(([a,b])=>a===site&&parentLabels.has(b)?[parentLabels.get(b)!]:b===site&&parentLabels.has(a)?[parentLabels.get(a)!]:[])}));
    const id = decide("purine.oxo","functional-multiplicity","purine-oxo-suffix",region,[oxo.id],
      {en:`The ending “one” expresses C=O at a carbon of the parent. Each carbonyl carbon remains in the fused ring system.`,
        es:`La terminación «one» expresa C=O en un carbono del padre. Cada carbono carbonílico sigue formando parte del sistema fusionado.`},
      [locantsId],{en:adjacency.map(({site,neighbors})=>`The neighbors of ${site}=O in the ring are ${new Intl.ListFormat("en").format(neighbors)}.`).join(" "),
        es:adjacency.map(({site,neighbors})=>`Los vecinos de ${site}=O en el anillo son ${new Intl.ListFormat("es").format(neighbors)}.`).join(" ")});
    const multiplicity = multiplier(oxo,region,[id],{en:"ring carbonyls",es:"carbonilos del anillo"});
    decisions.push(...sites);
    const stem = parentStemDecision(inventory,parentId);
    if (stem) {
      decisions.push({...stem,explanation:{
        en:"For this validated monosuffix, purine loses its final e before -one. The carbonyl locant goes between purin and one.",
        es:"En esta forma validada con un solo carbonilo, purine pierde la e final ante -one. El localizador del carbonilo se coloca entre purin y one.",
      },dependsOn:[parentId,id]});
    }
    step(id,{en:"Locate the carbonyl groups",es:"Localizar los carbonilos"},[oxo.id],[id,locantsId,...multiplicity],
      [...sites.map(site => site.id),...stem ? [stem.id] : []]);
  }

  const clauses = [
    ...(methyl ? [{en:`cite the substitution as “${methyl.text}”`,es:`cita la sustitución como «${methyl.text}»`}] : []),
    ...(["hydro","indicated"] as const).flatMap(kind => {
      const component = byId.get("purine-" + kind);
      return component ? [kind === "hydro"
        ? {en:`state the parent hydrogenation with “${component.text}”`,es:`expresa la hidrogenación parental con «${component.text}»`}
        : {en:`specify the indicated H with “${component.text}”`,es:`especifica el H indicado con «${component.text}»`}] : [];
    }),
    {en:`write the fused parent as “${parent.text}”`,es:`escribe el padre fusionado como «${parent.text}»`},
    ...(oxo ? [{en:`append “${oxo.text}” for the ring carbonyls`,es:`añade «${oxo.text}» para los carbonilos del anillo`}] : []),
  ];
  const attachmentsUsed = [...(methylGroups?.region.bondIds ?? []),...(carbonyls?.region.bondIds ?? [])];
  const mappedAtoms = new Set([...structure.atomIds,...attachmentsUsed.flat()]);
  const wholeGraphCovered = graph.atoms.every(atom => mappedAtoms.has(atom.id))
    && graph.bonds.length === structure.bondIds.length + attachmentsUsed.length;
  const assembly = wholeGraphCovered && completeNameAssemblyDecision(derivation,inventory,graph,decisions,
    renderPedagogicalDecisionPlan(decisions,plan,"en"),{id:"purine.assembly",family:"purine",explanation:{
      en:`In the validated name, ${new Intl.ListFormat("en").format(clauses.map(c => c.en))}. This gives “${inventory.name}”.`,
      es:`En el nombre validado, ${new Intl.ListFormat("es").format(clauses.map(c => c.es))}. Se obtiene «${inventory.name}».`,
    }});
  if (assembly) {
    decisions.push(assembly);
    step(assembly.id,{en:"Assemble the name",es:"Construir el nombre"},[]);
  }
  return {decisions,plan};
}
