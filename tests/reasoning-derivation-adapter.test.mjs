import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import react from "@vitejs/plugin-react";
import { createServer } from "vite";
import { renderToStaticMarkup } from "react-dom/server";
import { moleculeFromSmiles } from "../app/openchemlib-adapter.ts";
import { deriveStructuralComponents } from "../app/structural-derivation.ts";
import { buildStructuralPriorityReasoning, buildValidatedPriorityReasoning, shouldShowStructuralPriorityReasoning } from "../app/reasoning-derivation-adapter.ts";
import { presentValidatedSystematicName, reconcileSystematicName, validatedNameTargets } from "../app/validated-name-derivation.ts";
import { buildReasoningVisualReferences, reasoningFragmentId } from "../app/reasoning-visual-targets.ts";
import { functionalNameEvidence } from "../app/reasoning-functional-groups.ts";
import { buildValidatedVisualNumbering } from "../app/visual-numbering.ts";
import { buildPedagogicalNameInventory } from "../app/pedagogical-name-inventory.ts";
import { presentedComponentDecisions, nSubstitutionTerminology } from "../app/component-pedagogy-evidence.ts";
import { verifyChemicalNameEvidence } from "../app/pedagogical-name-inventory.ts";
import { missingGlobalDerivationEvidence, resolveDerivationConsistency } from "../app/derivation-consistency.ts";
import { parentStructureSelectionEvidence } from "../app/reasoning-parent-selection.ts";
import { translateSpanishIupacForDisplay } from "../app/iupac-name-normalization.ts";
import { inspectDoubleBondStereochemistry } from "../app/double-bond-stereochemistry.ts";
import { getTetrahedralStereoCenters } from "../app/tetrahedral-stereochemistry.ts";
import { buildOpenChemLibStereoGraph, tetrahedralConfigurationFromOpenChemLib } from "../app/tetrahedral-stereochemistry.ts";

test("N-substitution terminology follows the validated principal group", () => {
  const graph = imported("CC(=O)Nc1ccc(O)cc1");
  const amide = reconcileSystematicName(graph, "N-(4-hydroxyphenyl)acetamide");
  assert.ok(amide);
  // Test the isolated terminology formatter without asserting a false
  // chemical identity for the verified amide.
  for (const [group, expected, forbidden, enExpected, enForbidden] of [
    ["amine", /nitrógeno de la amina/, /nitrógeno de la amida/, /amine nitrogen/, /amide nitrogen/],
    ["amide", /nitrógeno de la amida/, /nitrógeno de la amina/, /amide nitrogen/, /amine nitrogen/]]) {
    const terminology=nSubstitutionTerminology(group);
    assert.match(terminology.es,expected);
    assert.doesNotMatch(terminology.es,forbidden);
    assert.match(terminology.en,enExpected);
    assert.doesNotMatch(terminology.en,enForbidden);
  }
  const corrupted=structuredClone(amide);
  corrupted.principalGroup="amine";
  assert.ok(verifyChemicalNameEvidence(corrupted,graph).length);
  const rejected=buildValidatedPriorityReasoning({derivation:corrupted,graph,language:"es"});
  assert.deepEqual(rejected.steps,[]);
  assert.equal(rejected.coverage.coverage,"unverified");
  const accepted=buildValidatedPriorityReasoning({derivation:amide,graph,language:"es"});
  assert.ok(accepted.steps.some(step=>/nitrógeno de la amida/.test(step.explanation)));
});

test("partial parent evidence reports missing admissibility and unexamined regions", () => {
  const selection = {level:"rule-supported",reconciliation:"unverified",explanation:"",candidates:[
    {id:"chain",label:"chain",status:"selected-by-rule",atomIds:[1,2,3],bondIds:[],nomenclaturalAdmissibility:"candidate-unverified"},
    {id:"ring",label:"ring",status:"not-compared",atomIds:[4,5,6],bondIds:[]},
  ]};
  assert.deepEqual(missingGlobalDerivationEvidence(selection),
    {parentAdmissibility:true,unexaminedParents:true});
  assert.deepEqual(missingGlobalDerivationEvidence({...selection,reconciliation:"verified",candidates:[]}),
    {parentAdmissibility:false,unexaminedParents:false});
});

const imported = smiles => {
  const result = moleculeFromSmiles(smiles);
  assert.equal(result.ok, true, result.error);
  return result.molecule;
};
let server, page;
before(async () => {
  server = await createServer({ configFile: false, logLevel: "error", appType: "custom",
    plugins: [react()], server: { middlewareMode: true, hmr: false, ws: false } });
  page = await server.ssrLoadModule("/app/page.tsx");
});
after(async () => { await server?.close(); });

const fullCases = [
  { name: "N-(4-hydroxyphenyl)acetamide", smiles: "CC(=O)Nc1ccc(O)cc1", ids: ["suffix", "parent", "aryl", "aryl-prefix"] },
  { name: "2-[4-(2-methylpropyl)phenyl]propanoic acid", smiles: "CC(C)Cc1ccc(cc1)C(C)C(=O)O", ids: ["suffix", "parent", "aryl", "aryl-prefix"] },
  { name: "2-(acetyloxy)benzoic acid", smiles: "CC(=O)Oc1ccccc1C(=O)O", ids: ["suffix", "parent", "acyloxy"] },
  { name: "N-(3-hydroxy-4-methylphenyl)acetamide", smiles: "CC(=O)Nc1cc(O)c(C)cc1", ids: ["suffix", "parent", "aryl", "aryl-prefix-3", "aryl-prefix-4"] },
  { name: "2-(diethylamino)-N-(2,6-dimethylphenyl)acetamide", smiles: "CCN(CC)CC(=O)Nc1c(C)cccc1C",
    ids: ["suffix", "parent", "branch-0", "branch-17", "branch-0-amino-alkyl", "branch-17-ring-alkyl"] },
];
const sortedIds = ids => [...ids].sort((a, b) => a - b);
const edgeKey = ([a, b]) => sortedIds([a, b]).join(":");
const sortedEdges = edges => edges.map(edgeKey).sort();
const fragmentsOf = step => step.fragments ? [step.fragments, ...(step.fragments.additionalFragments ?? [])] : [];

test("FULL derivations become concise priority steps with independently selectable graph regions", () => {
  for (const fixture of fullCases) {
    const graph = imported(fixture.smiles), derivation = reconcileSystematicName(graph, fixture.name);
    assert.equal(derivation?.status, "FULL", fixture.name);
    const model = buildValidatedPriorityReasoning({ derivation, graph, language: "es" });
    assert.deepEqual(model.steps.map(step => step.number), model.steps.map((_, index) => String(index + 1).padStart(2, "0")));
    assert.equal(model.steps[0].title, "Grupo funcional principal");
    assert.ok(model.steps.some(step => step.title === "Estructura principal"));
    assert.ok(model.steps.some(step => step.title === "Numeración"));
    assert.ok(model.steps.some(step => step.title === "Sustituyentes y localizadores"));
    assert.ok(model.steps.every(step => step.explanation.length < 260), `${fixture.name}: concise step text ${JSON.stringify(model.steps.map(({title,explanation})=>({title,explanation,length:explanation.length})))}`);
    const controls = model.steps.flatMap(step => [step.fragments, ...(step.fragments?.additionalFragments ?? [])])
      .filter(fragment => fragment?.semanticId);
    for (const id of fixture.ids) {
      const component = derivation.components.find(item => item.id === id);
      assert.ok(component, `${fixture.name}: ${id} exists`);
      const control = controls.find(fragment => fragment.semanticId === id);
      assert.ok(control, `${fixture.name}: ${id} has one selectable component control`);
      const step = model.steps.find(item => [item.fragments, ...(item.fragments?.additionalFragments ?? [])]
        .some(fragment => fragment?.semanticId === id));
      const target = step.fragmentTargets[reasoningFragmentId(step.number, control)];
      const targets = validatedNameTargets(derivation);
      const includesSuffix = id === "parent" && (derivation.principalGroup === "amide" || fixture.ids.includes("acyloxy"));
      const atomIds = includesSuffix ? [...new Set([...targets.parent.atomIds, ...targets.suffix.atomIds])] : targets[id].atomIds;
      const bondIds = includesSuffix ? [...new Set([...sortedEdges(targets.parent.bondIds), ...sortedEdges(targets.suffix.bondIds)])].sort()
        : sortedEdges(targets[id].bondIds);
      assert.deepEqual(sortedIds(target.atomIds), sortedIds(atomIds));
      assert.deepEqual(sortedEdges(target.bondIds), bondIds);
    }
    const numbering = model.steps.find(step => step.title === "Numeración");
    const localizerButtons = [numbering.fragments, ...(numbering.fragments?.additionalFragments ?? [])];
    assert.ok(localizerButtons.some(fragment => fragment?.kind === "numbering"), `${fixture.name}: locant controls exist`);
  }
});

test("lidocaine explains amide priority and keeps its two nitrogen regions chemically distinct", () => {
  const graph=imported("CCN(CC)CC(=O)Nc1c(C)cccc1C");
  const derivation=reconcileSystematicName(graph,"2-(diethylamino)-N-(2,6-dimethylphenyl)acetamide");
  assert.equal(derivation?.status,"FULL");
  for(const language of ["es","en"]) {
    const model=buildValidatedPriorityReasoning({derivation,graph,language});
    const functionStep=model.steps.find(step=>step.title===(language==="es"?"Grupo funcional principal":"Principal functional group"));
    const substituentSteps=model.steps.filter(step=>[language==="es"?"Sustituyentes y localizadores":"Substituents and locants",
      language==="es"?"Detalle de los sustituyentes":"Further substituent details"].includes(step.title));
    assert.match(functionStep.explanation,language==="es"?/amida.*prioridad sobre la amina/:/Amide.*priority over the amine/);
    assert.doesNotMatch(functionStep.explanation,/átomos seleccionados|selected atoms/i);
    const functionFragments=[functionStep.fragments,...functionStep.fragments.additionalFragments??[]];
    assert.ok(functionFragments.every(fragment=>!fragment?.explanation),"the principal-function step does not repeat the suffix explanation under its control");
    const numbering=model.steps.find(step=>step.title===(language==="es"?"Numeración":"Numbering"));
    assert.match(numbering.explanation,language==="es"?/C1 a C2.*C2.*localizador N.*nitrógeno amídico/:/C1–C2.*C2.*N locant.*amide nitrogen/);
    const numberingFragments=[numbering.fragments,...numbering.fragments.additionalFragments??[]];
    const amideN=numberingFragments.find(fragment=>fragment?.semanticId?.startsWith("amide-n-locant:"));
    assert.ok(amideN,"the substituted amide nitrogen is selectable in numbering");
    assert.deepEqual(amideN.atomIds,[9]);
    assert.match(substituentSteps.map(step=>step.explanation).join(" "),language==="es"?/amina terciaria.*dos grupos etilo.*nitrógeno amídico.*metilos/:/tertiary amine.*two ethyl groups.*amide N.*methyl groups/);
    assert.doesNotMatch(model.steps.map(step=>step.explanation).join(" "),/cadena\(s\)|unión\(es\)|verified parent|progenitor verificado|validated suffix|sufijo validado/i);
    assert.equal(model.steps.filter(step=>/Further substituent|Detalle de los sustituyentes|Composition of substituents|Composición de sustituyentes/.test(step.title)).length,0);
    const alpha=model.steps.find(step=>step.title===(language==="es"?"Orden alfabético":"Alphabetical order"));
    if(alpha) {
      assert.ok(alpha.componentIds.every(id=>["branch-0","branch-17"].includes(id)),"alphabetical recap contains only cited substituents");
      const alphabeticalText=alpha.alphabeticalOrder.paragraphs.join(" ")+" "+alpha.alphabeticalOrder.fragment;
      assert.match(alphabeticalText,language==="es"?/dietilamino.*2,6-dimetilfenil/:/diethylamino.*2,6-dimethylphenyl/);
      assert.match(alpha.explanation,language==="es"?/primera diferencia \(e antes que m\)/:/first difference \(e before m\)/);
      assert.doesNotMatch(alphabeticalText,/methyl groups|grupos metilo/i);
    }
  }
});

test("lidocaine justifies equivalent ethyl and ring-methyl branches inside the existing stages",()=>{
  const rows=[
    {smiles:"CCN(CC)C(C)C(=O)N",name:"2-(diethylamino)propanamide",spanish:"2-(dietilamino)propanamida",
      branches:[{id:"branch-0-amino-alkyl",atoms:[1,2,4,5],anchors:[3],bonds:[[1,2],[2,3],[3,4],[4,5]],locants:[],scope:"branch-0-amino"}],
      stages:{en:6,es:6}},
    {smiles:"CCN(CC)CC(=O)Nc1c(C)cccc1C",name:"2-(diethylamino)-N-(2,6-dimethylphenyl)acetamide",spanish:"2-(dietilamino)-N-(2,6-dimetilfenil)acetamida",
      branches:[
        {id:"branch-0-amino-alkyl",atoms:[1,2,4,5],anchors:[3],bonds:[[1,2],[2,3],[3,4],[4,5]],locants:[],scope:"branch-0-amino"},
        {id:"branch-17-ring-alkyl",idEs:"branch-16-ring-alkyl",atoms:[12,17],anchors:[11,16],bonds:[[11,12],[16,17]],locants:[2,6],scope:"branch-17-ring",scopeEs:"branch-16-ring"},
      ],ringSites:[11,16],ringPaths:[[10,11],[10,16]],stages:{en:6,es:6}},
    {smiles:"CCN(CC)CC(=O)Nc1cc(C)c(C)cc1",name:"2-(diethylamino)-N-(3,4-dimethylphenyl)acetamide",spanish:"2-(dietilamino)-N-(3,4-dimetilfenil)acetamida",
      branches:[{id:"branch-17-ring-alkyl",idEs:"branch-16-ring-alkyl",atoms:[13,15],anchors:[12,14],bonds:[[12,13],[14,15]],locants:[3,4],scope:"branch-17-ring",scopeEs:"branch-16-ring"}],
      ringSites:[12,14],ringPaths:[[10,11],[11,12],[12,14]],stages:{en:6,es:6}},
  ];
  for(const row of rows){
    const graph=imported(row.smiles),original=structuredClone(graph),derivation=reconcileSystematicName(graph,row.name);
    assert.equal(derivation?.status,"FULL",row.name);assert.equal(derivation.name,row.name);
    for(const language of ["en","es"]){
      const activeName=language==="es"?row.spanish:row.name;
      const activeDerivation=reconcileSystematicName(graph,activeName);
      assert.equal(activeDerivation?.status,"FULL",`${activeName}: supported profile remains FULL`);
      const proofBefore=structuredClone(activeDerivation),inventory=buildPedagogicalNameInventory(activeDerivation,graph,activeName);
      const model=buildValidatedPriorityReasoning({derivation:activeDerivation,graph,language,activeName});
      assert.equal(model.steps.length,row.stages[language],`${row.name}/${language}: no new stage`);
      const firstId=language==="es"?(row.branches[0].idEs??row.branches[0].id):row.branches[0].id;
      const target=model.steps.find(step=>step.componentIds.includes(firstId));
      assert.ok(target.advancedExplanation);
      assert.match(target.advancedExplanation,language==="en"?/equivalent (?:ethyl|methyl) branches/:/ramas equivalentes de (?:etilo|metilo)/);
      assert.deepEqual(graph,original);assert.deepEqual(activeDerivation,proofBefore);
      const freshSteps=model.steps.map(step=>({...step,decisionIds:[]}));
      const decisions=presentedComponentDecisions(activeDerivation,inventory,freshSteps,language,graph);
      const multiplicities=decisions.filter(item=>item.rule==="multiplier-counts-equivalent-rooted-alkyl-branches");
      for(const branch of row.branches){
        const branchId=language==="es"?(branch.idEs??branch.id):branch.id;
        const scope=language==="es"?(branch.scopeEs??branch.scope):branch.scope;
        const decision=multiplicities.find(item=>item.id===`component-multiplier.${branchId}`);
        assert.ok(decision,`${activeName}/${branchId}: structurally justified di-`);
        assert.deepEqual(decision.atomIds.sort((a,b)=>a-b),[...new Set([...branch.atoms,...branch.anchors])].sort((a,b)=>a-b));
        const decisionBonds=decision.bondIds.map(pair=>pair.slice().sort((a,b)=>a-b).join(":" ));
        assert.ok(branch.bonds.every(pair=>decisionBonds.includes(pair.slice().sort((a,b)=>a-b).join(":" ))));
        assert.deepEqual(decision.locants,branch.locants);assert.equal(decision.numberingScope,scope);
      }
      if(row.ringSites){
        const locants=decisions.find(item=>item.rule==="internal-locants-count-from-substituent-attachment");
        assert.ok(locants,`${row.name}/${language}: internal ring locants have an independent decision`);
        assert.deepEqual(locants.atomIds.sort((a,b)=>a-b),row.ringSites);
        assert.deepEqual(locants.bondIds.map(pair=>pair.slice().sort((a,b)=>a-b).join(":" )).sort(),
          row.ringPaths.map(pair=>pair.slice().sort((a,b)=>a-b).join(":" )).sort());
        assert.deepEqual(locants.locants,row.branches.at(-1).locants);
        assert.equal(locants.numberingScope,language==="es"?"branch-16-ring":"branch-17-ring");
      }
    }
  }
});

test("repeated-alkyl multiplicity transfers to another amide and rejects a broken or unequal branch",()=>{
  const transfer=imported("CCN(CC)CC(=O)Nc1c(C)cccc1C");
  const derivation=reconcileSystematicName(transfer,"2-(diethylamino)-N-(2,6-dimethylphenyl)acetamide");
  const inventory=buildPedagogicalNameInventory(derivation,transfer);
  const transferSteps=buildValidatedPriorityReasoning({derivation,graph:transfer,language:"en"}).steps;
  assert.ok(transferSteps.find(step=>step.componentIds.includes("branch-0-amino-alkyl"))?.advancedExplanation.includes("equivalent ethyl branches"));
  const broken={...transfer,bonds:transfer.bonds.filter(([a,b])=>[Math.min(a,b),Math.max(a,b)].join(":")!=="16:17")};
  const decisions=presentedComponentDecisions(derivation,inventory,transferSteps.map(step=>({...step,decisionIds:[]})),"en",broken);
  assert.ok(!decisions.some(item=>item.rule==="multiplier-counts-equivalent-rooted-alkyl-branches"&&item.id.includes("branch-17-ring-alkyl")),
    "missing methyl-to-ring bond cannot justify dimethyl");
  const unequalGraph=imported("CC(=O)Nc1c(O)cccc1C");
  const unequal=reconcileSystematicName(unequalGraph,"N-(2-hydroxy-6-methylphenyl)acetamide");
  assert.equal(unequal?.status,"FULL");
  const unequalInventory=buildPedagogicalNameInventory(unequal,unequalGraph);
  const unequalModel=buildValidatedPriorityReasoning({derivation:unequal,graph:unequalGraph,language:"en"});
  const unequalDecisions=presentedComponentDecisions(unequal,unequalInventory,unequalModel.steps.map(step=>({...step,decisionIds:[]})),"en",unequalGraph);
  assert.ok(!unequalDecisions.some(item=>item.rule==="multiplier-counts-equivalent-rooted-alkyl-branches"),
    "different functional groups do not receive an alkyl multiplier explanation");
});

test("N locants in amines identify the substituted nitrogen during numbering",()=>{
  const graph=imported("CNCCC(c1ccccc1)Oc1ccc(cc1)C(F)(F)F");
  const derivation=reconcileSystematicName(graph,"N-methyl-3-phenyl-3-[4-(trifluoromethyl)phenoxy]propan-1-amine");
  const model=buildValidatedPriorityReasoning({derivation,graph,language:"es"});
  const numbering=model.steps.find(step=>step.title==="Numeración");
  assert.match(numbering.explanation,/localizador N.*nitrógeno de la amina/);
  const fragments=[numbering.fragments,...numbering.fragments.additionalFragments??[]];
  const nLocant=fragments.find(fragment=>fragment?.semanticId?.startsWith("amide-n-locant:n-alkyl"));
  assert.ok(nLocant);
  assert.deepEqual(nLocant.atomIds,[2]);
  assert.equal(nLocant.label,"Localizador del nitrógeno de la amina");
});

test("a selected unsaturation control does not repeat its step explanation",()=>{
  const graph=imported("CC1=CCC(CC1=O)C(=C)C");
  const derivation=reconcileSystematicName(graph,"2-methyl-5-prop-1-en-2-ylcyclohex-2-en-1-one");
  assert.equal(derivation?.status,"FULL");
  for(const language of ["en","es"]){
    const model=buildValidatedPriorityReasoning({derivation,graph,language});
    const step=model.steps.find(item=>item.title===(language==="en"?"Unsaturation":"Insaturaciones"));
    assert.ok(step);
    for(const fragment of [step.fragments,...step.fragments?.additionalFragments??[]])
      if(fragment?.explanation)assert.equal(step.explanation.includes(fragment.explanation.trim()),false,
        `${language}: ${fragment.semanticId} has no duplicate text below its control`);
  }
});

test("P-44 hydroxyl comparison is not applied to an ester parent selected by another principal group",()=>{
  const graph=imported("COC(=O)c1ccccc1O");
  const derivation=reconcileSystematicName(graph,"methyl 2-hydroxybenzoate");
  assert.equal(derivation?.status,"FULL");
  const model=buildValidatedPriorityReasoning({derivation,graph,language:"en"});
  const parent=model.steps.find(step=>step.title==="Parent structure");
  assert.ok(parent);
  assert.doesNotMatch(parent.explanation,/P-44\.1\.1.*hydroxyl|phenol.*senior|phenolic.*priority/i);
});

test("both FULL acetyloxy names give exact localized controls for the two distinct carbonyls and every other region", () => {
  const englishNames = ["2-acetyloxybenzoic acid", "2-(acetyloxy)benzoic acid"];
  const spanishName = "ácido 2-(acetiloxi)benzoico";
  for (const smiles of [fullCases[2].smiles, "O=C(O)c1ccccc1OC(C)=O", "CC(=O)OC1=CC=CC=C1C(O)=O"]) {
    const graph = imported(smiles);
    const ring = graph.rings.find(item => item.kind === "aromatic").atomIds;
    const element = id => graph.atoms.find(atom => atom.id === id)?.element ?? "C";
    const adjacent = id => graph.bonds.flatMap(([a, b, order = 1]) => a === id ? [[b, order]] : b === id ? [[a, order]] : []);
    const [c1, c2] = ["C", "O"].map(symbol => ring.find(id => adjacent(id)
      .some(([other]) => !ring.includes(other) && element(other) === symbol)));
    const acid = adjacent(c1).find(([id]) => !ring.includes(id))[0];
    const acidOxygens = adjacent(acid).filter(([id]) => element(id) === "O").map(([id]) => id);
    const linker = adjacent(c2).find(([id]) => element(id) === "O")[0];
    const acyl = adjacent(linker).find(([id]) => id !== c2)[0];
    const oxo = adjacent(acyl).find(([, order]) => order === 2)[0];
    const methyl = adjacent(acyl).find(([id]) => element(id) === "C")[0];
    const internal = ids => graph.bonds.filter(([a, b]) => ids.includes(a) && ids.includes(b));
    const main = [...ring, acid, ...acidOxygens], carboxyl = [acid, ...acidOxygens];
    const expected = [
      ["Ácido benzoico", "Benzoic acid", main, internal(main)],
      ["Grupo carboxilo", "Carboxyl group", carboxyl, internal(carboxyl)],
      ["Anillo aromático", "Aromatic ring", ring, internal(ring)],
      ["1", "1", [c1], [], [[c1, 1]]],
      ["2", "2", [c2], [], [[c2, 2]]],
      ["Grupo acetiloxi", "acetyloxy group", [linker, acyl, oxo, methyl], [[c2, linker], [linker, acyl], [acyl, oxo], [acyl, methyl]]],
      ["Oxígeno de unión", "Linking oxygen", [linker], []],
      ["Fragmento acetilo", "Acetyl fragment", [acyl, oxo, methyl], [[acyl, oxo], [acyl, methyl]]],
      ["Carbonilo del acetilo", "Acetyl carbonyl", [acyl, oxo], [[acyl, oxo]]],
      ["Metilo del acetilo", "Acetyl methyl", [methyl], []],
    ];
    const remap = new Map(graph.atoms.map(({ id }, index) => [id, (graph.atoms.length - index) * 23 + 500]));
    const permuted = {
      atoms: [...graph.atoms].reverse().map(atom => ({ ...atom, id: remap.get(atom.id) })),
      bonds: [...graph.bonds].reverse().map(([a, b, order]) => [remap.get(b), remap.get(a), order]),
    };
    assert.equal(main.length, 9);
    assert.equal(internal(ring).length, 6);
    assert.ok(!carboxyl.includes(acyl) && !carboxyl.includes(oxo));

    for (const name of englishNames) for (const language of ["es", "en"]) {
      const derivation = reconcileSystematicName(graph, name);
      assert.equal(derivation?.status, "FULL");
      assert.equal(presentValidatedSystematicName(derivation, language).name, language === "es" ? spanishName : name);
      const consistency = resolveDerivationConsistency({ molecule: graph, activeProfile: "current", language,
        activeName: language === "es" ? spanishName : name, currentSourceName: name });
      assert.equal(consistency.derivation?.name, name, "display localization preserves the FULL source name");
      const numbering = buildValidatedVisualNumbering(graph, derivation);
      assert.equal(numbering.get(c1), 1);
      assert.equal(numbering.get(c2), 2);
      assert.equal(numbering.has(acid), false);

      for (const [molecule, mapId] of [[graph, id => id], [permuted, id => remap.get(id)]]) {
        const proof = reconcileSystematicName(molecule, name);
        assert.equal(proof?.status, "FULL");
        const { steps } = buildValidatedPriorityReasoning({ derivation: proof, graph: molecule, language });
        const controls = new Map();
        for (const step of steps) {
          const targets = [];
          if (step.target) targets.push(step.target);
          for (const fragment of fragmentsOf(step)) {
            const target = step.fragmentTargets[reasoningFragmentId(step.number, fragment)];
            assert.ok(target, fragment.text);
            assert.ok(!controls.has(fragment.text), fragment.text);
            targets.push(target);
            controls.set(fragment.text, target);
          }
          const signatures = targets.map(target => JSON.stringify([sortedIds(target.atomIds), sortedEdges(target.bondIds)]));
          assert.equal(new Set(signatures).size, signatures.length, `no duplicate regions in ${step.title}`);
        }
        assert.equal(controls.size, expected.length);
        for (const [es, en, atomIds, bondIds, locants = []] of expected) {
          const text = language === "es" ? es : en, target = controls.get(text);
          assert.ok(target, text);
          assert.deepEqual(sortedIds(target.atomIds), sortedIds(atomIds.map(mapId)), text);
          assert.deepEqual(sortedEdges(target.bondIds), sortedEdges(bondIds.map(edge => edge.map(mapId))), text);
          assert.deepEqual(target.locants, locants.map(([id, locant]) => [mapId(id), locant]), text);
        }
        assert.match(steps[3].explanation, language === "es" ? /C2.*éster.*ácido carboxílico/ : /C2.*ester.*carboxylic acid/);
      }
    }
  }
});

test("FULL acyloxy reasoning handles a longer acyl group and requires compatible graph evidence", () => {
  const name = "3-propanoyloxybenzoic acid";
  const graph = imported("CCC(=O)Oc1cccc(C(=O)O)c1");
  const derivation = reconcileSystematicName(graph, name);
  assert.equal(derivation?.status, "FULL");
  const model = buildValidatedPriorityReasoning({ derivation, graph, language: "es" });
  const acyl = model.steps.flatMap(fragmentsOf);
  assert.equal(acyl.find(fragment => fragment.text === "Grupo propanoiloxi").atomIds.length, 5);
  assert.equal(acyl.find(fragment => fragment.text === "Fragmento acilo").atomIds.length, 4);
  assert.equal(acyl.find(fragment => fragment.text === "Carbonilo del acilo").bondIds.length, 1);
  assert.ok(!acyl.some(fragment => fragment.semanticId === "name:acetyl-methyl"));
  assert.ok(model.steps[3].explanation.includes("C3"));

  const carbonyl = acyl.find(fragment => fragment.text === "Carbonilo del acilo").bondIds[0];
  const edited = { ...graph, bonds: graph.bonds.map(bond => edgeKey(bond) === edgeKey(carbonyl) ? [bond[0], bond[1], 1] : bond) };
  assert.equal(reconcileSystematicName(edited, name), null);
  const stale = buildValidatedPriorityReasoning({ derivation, graph: edited, language: "es" });
  assert.ok(!stale.steps.flatMap(fragmentsOf).some(fragment => fragment.semanticId === "name:acyl-carbonyl"));

  const aspirin = imported(fullCases[2].smiles), unverifiedName = "3-acetyloxybenzoic acid";
  assert.equal(reconcileSystematicName(aspirin, unverifiedName), null);
  const partial = deriveStructuralComponents(aspirin, unverifiedName);
  assert.equal(partial.status, "PARTIAL");
  const structural = buildStructuralPriorityReasoning({ derivation: partial, language: "es" });
  assert.ok(!structural.steps.flatMap(fragmentsOf).some(fragment =>
    fragment.semanticId === "acyloxy" || fragment.semanticId?.startsWith("name:")));
});

test("N-(4-hydroxyphenyl)acetamide name fragments highlight their exact FULL graph regions", () => {
  const smiles = "CC(=O)Nc1ccc(O)cc1", graph = imported(smiles), name = fullCases[0].name;
  const derivation = reconcileSystematicName(graph, name), model = buildValidatedPriorityReasoning({ derivation, graph, language: "es" });
  const controls = model.steps.flatMap(step => [step.fragments, ...(step.fragments?.additionalFragments ?? [])].map(fragment => ({ step, fragment })));
  const targetFor = semanticId => {
    const { step, fragment } = controls.find(item => item.fragment?.semanticId === semanticId) ?? {};
    assert.ok(step && fragment, `${semanticId} control exists`);
    return step.fragmentTargets[reasoningFragmentId(step.number, fragment)];
  };
  const componentTargets = validatedNameTargets(derivation), bonds = graph.bonds.map(([a,b]) => `${Math.min(a,b)}:${Math.max(a,b)}`);
  const acetamide = targetFor("parent");
  const acylAtoms = [...new Set([...componentTargets.parent.atomIds, ...componentTargets.suffix.atomIds])];
  assert.deepEqual([...acetamide.atomIds].sort((a,b)=>a-b), acylAtoms.sort((a,b)=>a-b));
  assert.ok(acetamide.atomIds.some(id => graph.atoms.find(atom=>atom.id===id)?.element === "N"));
  const n = acetamide.atomIds.find(id => graph.atoms.find(atom=>atom.id===id)?.element === "N");
  const nControl = targetFor("name:N");
  const ringC1 = derivation.components.find(item=>item.id==="aryl").numbering.find(([,value])=>value===1)[0];
  assert.deepEqual([...nControl.atomIds].sort((a,b)=>a-b), [n, ringC1].sort((a,b)=>a-b));
  assert.equal(nControl.bondIds.length, 1);
  const phenyl = targetFor("name:phenyl"), ring = derivation.components.find(item=>item.id==="aryl").atomIds
    .filter(id => (graph.atoms.find(atom=>atom.id===id)?.element ?? "C") === "C");
  assert.deepEqual([...phenyl.atomIds].sort((a,b)=>a-b), [...ring].sort((a,b)=>a-b));
  assert.equal(phenyl.bondIds.length, 6);
  const locant4 = targetFor("name:phenyl-locant-4");
  assert.deepEqual(locant4.atomIds, [derivation.components.find(item=>item.id==="aryl").numbering.find(([,value])=>value===4)[0]]);
  const hydroxy = targetFor("name:hydroxy");
  assert.equal(hydroxy.atomIds.length, 1);
  assert.equal(graph.atoms.find(atom=>atom.id===hydroxy.atomIds[0]).element, "O");
  assert.equal(hydroxy.bondIds.length, 1);
  const complete = targetFor("name:4-hydroxyphenyl");
  assert.ok(componentTargets.aryl.atomIds.every(id => complete.atomIds.includes(id)));
  assert.ok(complete.bondIds.some(([a,b])=>`${Math.min(a,b)}:${Math.max(a,b)}`===`${Math.min(n,complete.atomIds.find(id=>id!==n))}:${Math.max(n,complete.atomIds.find(id=>id!==n))}`));
  assert.ok(complete.bondIds.every(([a,b])=>bonds.includes(`${Math.min(a,b)}:${Math.max(a,b)}`)));

  const ids = new Map(graph.atoms.map(atom=>[atom.id,atom.id*23+900]));
  const permuted = { atoms: graph.atoms.map(atom=>({...atom,id:ids.get(atom.id)})).reverse(),
    bonds: graph.bonds.map(([a,b,o])=>[ids.get(b),ids.get(a),o]).reverse() };
  const remappedDerivation = reconcileSystematicName(permuted,name);
  const remapped = buildValidatedPriorityReasoning({ derivation: remappedDerivation, graph: permuted, language: "es" });
  for (const semanticId of ["parent","name:N","name:phenyl","name:phenyl-locant-4","name:hydroxy","name:4-hydroxyphenyl"]) {
    const original = targetFor(semanticId), nextControls = remapped.steps.flatMap(step=>[step.fragments,...(step.fragments?.additionalFragments??[])].map(fragment=>({step,fragment})));
    const found = nextControls.find(item=>item.fragment?.semanticId===semanticId);
    const next = found.step.fragmentTargets[reasoningFragmentId(found.step.number,found.fragment)];
    assert.deepEqual([...next.atomIds].sort((a,b)=>a-b), original.atomIds.map(id=>ids.get(id)).sort((a,b)=>a-b), semanticId);
  }
});

test("FULL phenyl acid fragments have independent parent, ring and rooted alkyl targets in ES/EN", () => {
  const name="2-[4-(2-methylpropyl)phenyl]propanoic acid", graph=imported("CC(C)Cc1ccc(cc1)C(C)C(=O)O");
  const derivation=reconcileSystematicName(graph,name); assert.equal(derivation?.status,"FULL");
  const aryl=derivation.components.find(c=>c.id==="aryl"), alkyl=derivation.components.find(c=>c.id==="aryl-prefix");
  const ringIds=aryl.atomIds.filter(id=>(graph.atoms.find(a=>a.id===id)?.element??"C")==="C"&&!alkyl.atomIds.includes(id));
  const ringEdges=graph.bonds.filter(([a,b])=>ringIds.includes(a)&&ringIds.includes(b)).map(([a,b])=>[a,b]);
  const parentC2=derivation.components.find(c=>c.id==="parent").numbering.find(([,n])=>n===2)[0];
  const ringC1=aryl.numbering.find(([,n])=>n===1)[0], ringC4=aryl.numbering.find(([,n])=>n===4)[0];
  const junction=graph.bonds.find(([a,b])=>alkyl.atomIds.includes(a)!==alkyl.atomIds.includes(b));
  const targetsByLanguage=[];
  for(const language of ["es","en"]){
    const model=buildValidatedPriorityReasoning({derivation,graph,language});
    const entries=model.steps.flatMap(step=>[step.fragments,...(step.fragments?.additionalFragments??[])].map(fragment=>({step,fragment})));
    const get=semanticId=>{const item=entries.find(entry=>entry.fragment?.semanticId===semanticId);assert.ok(item,semanticId);return item.step.fragmentTargets[reasoningFragmentId(item.step.number,item.fragment)];};
    const acid=get("name:parent-acid"); assert.deepEqual([...acid.atomIds].sort((a,b)=>a-b),[...new Set([...derivation.components.find(c=>c.id==="parent").atomIds,...derivation.components.find(c=>c.id==="suffix").atomIds])].sort((a,b)=>a-b));
    assert.equal(acid.atomIds.length,5); assert.equal(acid.bondIds.length,4);
    const parentLocant=get("name:parent-locant-2"); assert.deepEqual([...parentLocant.atomIds].sort((a,b)=>a-b),[parentC2,ringC1].sort((a,b)=>a-b));
    assert.equal(parentLocant.bondIds.length,1);
    const phenyl=get("name:phenyl"); assert.deepEqual([...phenyl.atomIds].sort((a,b)=>a-b),[...ringIds].sort((a,b)=>a-b)); assert.deepEqual([...phenyl.bondIds].map(([a,b])=>[Math.min(a,b),Math.max(a,b)]).sort(),ringEdges.map(([a,b])=>[Math.min(a,b),Math.max(a,b)]).sort());
    const ring4=get("name:phenyl-locant-4"); assert.deepEqual(ring4.atomIds,[ringC4]); assert.ok(ring4.bondIds.some(([a,b])=>a===junction[0]&&b===junction[1]||a===junction[1]&&b===junction[0]));
    const alkylTarget=get("name:2-methylpropyl"); assert.deepEqual([...alkylTarget.atomIds].sort((a,b)=>a-b),[...alkyl.atomIds].sort((a,b)=>a-b));
    assert.equal(alkylTarget.atomIds.length,4); assert.equal(alkylTarget.bondIds.length,4); assert.ok(alkylTarget.locants.some(([id,locant])=>locant===2&&alkyl.atomIds.includes(id)));
    targetsByLanguage.push([acid,parentLocant,phenyl,ring4,alkylTarget]);
  }
  assert.deepEqual(targetsByLanguage[0].map(t=>[...t.atomIds].sort((a,b)=>a-b)),targetsByLanguage[1].map(t=>[...t.atomIds].sort((a,b)=>a-b)));
  const idMap=new Map(graph.atoms.map(a=>[a.id,a.id*41+1000]));
  const permuted={atoms:graph.atoms.map(a=>({...a,id:idMap.get(a.id)})).reverse(),bonds:graph.bonds.map(([a,b,o])=>[idMap.get(b),idMap.get(a),o]).reverse()};
  const remappedDerivation=reconcileSystematicName(permuted,name), remapped=buildValidatedPriorityReasoning({derivation:remappedDerivation,graph:permuted,language:"es"});
  const entries=remapped.steps.flatMap(step=>[step.fragments,...(step.fragments?.additionalFragments??[])].map(fragment=>({step,fragment})));
  for(const [index,key] of ["name:parent-acid","name:parent-locant-2","name:phenyl","name:phenyl-locant-4","name:2-methylpropyl"].entries()){
    const original=targetsByLanguage[0][index], item=entries.find(entry=>entry.fragment?.semanticId===key), next=item.step.fragmentTargets[reasoningFragmentId(item.step.number,item.fragment)];
    assert.deepEqual([...next.atomIds].sort((a,b)=>a-b),original.atomIds.map(id=>idMap.get(id)).sort((a,b)=>a-b),key);
  }
});

test("all ibuprofen and paracetamol controls name and target the region they describe", () => {
  const cases = [
    { name: "2-[4-(2-methylpropyl)phenyl]propanoic acid", smiles: "CC(C)Cc1ccc(cc1)C(C)C(=O)O",
      expectedLabels: { aryl: "4-(2-metilpropil)fenilo", "name:phenyl": "fenilo", "name:2-methylpropyl": "2-metilpropilo" } },
    { name: "N-(4-hydroxyphenyl)acetamide", smiles: "CC(=O)Nc1ccc(O)cc1",
      expectedLabels: { aryl: "4-hidroxifenilo", "name:phenyl": "fenilo", "name:hydroxy": "hidroxi", "name:4-hydroxyphenyl": "4-hidroxifenilo" } },
  ];
  for (const fixture of cases) {
    const graph = imported(fixture.smiles), derivation = reconcileSystematicName(graph, fixture.name);
    const model = buildValidatedPriorityReasoning({ derivation, graph, language: "es" });
    const entries = model.steps.flatMap(step => [step.fragments, ...(step.fragments?.additionalFragments ?? [])]
      .filter(Boolean).map(fragment => ({ step, fragment })));
    const bySemanticId = new Map(entries.map(entry => [entry.fragment.semanticId, entry]));
    for (const [semanticId, label] of Object.entries(fixture.expectedLabels)) {
      const matchingEntries = entries.filter(entry => entry.fragment.semanticId === semanticId);
      assert.ok(matchingEntries.length, `${fixture.name}: ${semanticId} is visible`);
      for (const entry of matchingEntries) {
        assert.equal(entry.fragment.text, label, `${fixture.name}: ${semanticId} label`);
        const target = entry.step.fragmentTargets[reasoningFragmentId(entry.step.number, entry.fragment)];
        assert.deepEqual([...target.atomIds].sort((a,b) => a-b), [...entry.fragment.atomIds].sort((a,b) => a-b),
          `${fixture.name}: ${semanticId} atom destination`);
        assert.deepEqual(target.bondIds.map(([a,b]) => [Math.min(a,b),Math.max(a,b)]).sort(),
          entry.fragment.bondIds.map(([a,b]) => [Math.min(a,b),Math.max(a,b)]).sort(),
          `${fixture.name}: ${semanticId} bond destination`);
      }
    }
    for (const { step, fragment } of entries) {
      const target = step.fragmentTargets[reasoningFragmentId(step.number, fragment)];
      assert.ok(target, `${fixture.name}: visible ${fragment.semanticId} has a target`);
      assert.ok(target.atomIds.every(id => graph.atoms.some(atom => atom.id === id)), `${fixture.name}: ${fragment.semanticId} atoms exist`);
      assert.ok(target.bondIds.every(([a,b]) => graph.bonds.some(([x,y]) => Math.min(a,b) === Math.min(x,y) && Math.max(a,b) === Math.max(x,y))),
        `${fixture.name}: ${fragment.semanticId} bonds exist`);
    }
    const arylTarget = bySemanticId.get("aryl").step.fragmentTargets[reasoningFragmentId(bySemanticId.get("aryl").step.number, bySemanticId.get("aryl").fragment)];
    assert.deepEqual(arylTarget.atomIds, validatedNameTargets(derivation).aryl.atomIds, `${fixture.name}: complete aryl target`);
    if (fixture.name.startsWith("2-")) {
      const alkyl = bySemanticId.get("name:2-methylpropyl");
      const target = alkyl.step.fragmentTargets[reasoningFragmentId(alkyl.step.number, alkyl.fragment)];
      assert.equal(target.atomIds.length, 4, "ibuprofen alkyl control selects its four carbons");
      assert.match(alkyl.fragment.text, /2-metilpropilo/, "the internal substituent locant survives localization");
      assert.doesNotMatch(entries.map(entry => entry.fragment.text).join(" "), /methyl|phenyl|hydroxy|propyl/i,
        "Spanish Ibuprofen controls contain no untranslated chemical terms");
      const numbering = model.steps.find(step => step.title === "Numeración");
      const locators = [numbering.fragments, ...(numbering.fragments?.additionalFragments ?? [])].filter(Boolean);
      assert.ok(locators.every(fragment => fragment.kind === "numbering"), "numbering shows locants, not whole structures");
      for (const [system, expected] of [["Cadena del ácido propanoico", [1,2,3]], ["Anillo fenilo", [1,4]], ["Sustituyente 2-metilpropilo", [1,2,3]]]) {
        const values = locators.filter(fragment => fragment.label.startsWith(system)).map(fragment => Number(fragment.text));
        assert.deepEqual(values, expected, `${system} keeps its own numbering system without duplicate controls`);
      }
      assert.ok(!model.steps.some(step => step.title === "Orden alfabético"), "nested alkyl is not counted as a peer substituent");
    } else {
      const ring = bySemanticId.get("name:phenyl"), target = ring.step.fragmentTargets[reasoningFragmentId(ring.step.number, ring.fragment)];
      assert.equal(target.atomIds.length, 6, "paracetamol phenyl control selects only the ring");
      assert.equal(target.bondIds.length, 6, "paracetamol phenyl control selects only internal ring bonds");
    }
    const english = buildValidatedPriorityReasoning({ derivation, graph, language: "en" });
    const englishControls = english.steps.flatMap(step => [step.fragments, ...(step.fragments?.additionalFragments ?? [])]).filter(Boolean);
    assert.ok(englishControls.some(fragment => fragment.semanticId === "aryl"
      && fragment.text === (fixture.name.startsWith("2-") ? "4-(2-methylpropyl)phenyl" : "4-hydroxyphenyl")),
    `${fixture.name}: the English complete-aryl label is preserved`);
    if (fixture.name.startsWith("2-")) {
      const englishNumbering = english.steps.find(step => step.title === "Numbering");
      const englishLocators = [englishNumbering.fragments, ...(englishNumbering.fragments?.additionalFragments ?? [])].filter(Boolean);
      assert.ok(englishLocators.some(fragment => fragment.label === "Propanoic acid chain C2"));
      assert.ok(englishLocators.some(fragment => fragment.label === "Phenyl ring C4"));
      assert.ok(englishLocators.some(fragment => fragment.label === "2-methylpropyl substituent C2"));
      assert.equal(presentValidatedSystematicName(derivation, "es").name, "ácido 2-[4-(2-metilpropil)fenil]propanoico");
      assert.equal(presentValidatedSystematicName(derivation, "en").name, fixture.name);
    } else {
      assert.match(model.steps.find(step => step.title === "Grupo funcional principal").explanation,
        /amida tiene prioridad.*hidroxilo.*hidroxi-.*prefijo.*sufijo/);
      assert.match(english.steps.find(step => step.title === "Principal functional group").explanation,
        /amide has priority over the hydroxyl group.*hydroxy-.*prefix.*suffix/);
      const spanishSubstituentSteps = model.steps.filter(step => step.semanticRole === "substituent-composition");
      const englishSubstituentSteps = english.steps.filter(step => step.semanticRole === "substituent-composition");
      assert.ok(spanishSubstituentSteps.length && englishSubstituentSteps.length);
      const spanishSubstituentText = spanishSubstituentSteps.map(step => step.explanation).join(" ");
      const englishSubstituentText = englishSubstituentSteps.map(step => step.explanation).join(" ");
      assert.doesNotMatch(spanishSubstituentText, /El grupo seleccionado|región progenitora verificada|hydroxy/i);
      assert.match(spanishSubstituentText, /fenilo se une al nitrógeno de la amida/);
      assert.match(spanishSubstituentText, /C1.*C4/);
      assert.match(spanishSubstituentText, /prefijo «hidroxi».*–OH.*C4/);
      assert.doesNotMatch(englishSubstituentText, /The selected group|verified parent region/i);
      assert.match(englishSubstituentText, /phenyl substituent attaches through the amide nitrogen/);
      assert.match(englishSubstituentText, /hydroxy specifies the –OH group at ring position 4/i);
      assert.ok(spanishSubstituentSteps.flatMap(step => [step.fragments, ...(step.fragments?.additionalFragments ?? [])])
        .filter(Boolean).every(fragment => !fragment.explanation),
      "the step contains the shared component explanations once instead of repeating them below every control");
    }
  }
});

test("an unmapped recap does not claim a nested alphabetical comparison", () => {
  const graph = imported("CC(=O)Nc1cc(O)c(C)cc1");
  const derivation = reconcileSystematicName(graph, "N-(3-hydroxy-4-methylphenyl)acetamide");
  const model = buildValidatedPriorityReasoning({ derivation, graph, language: "es",
    alphabeticalOrder: { paragraphs: ["Hidroxi y metilo se ordenan alfabéticamente."], fragment: "hidroxi → metilo", groups: [] } });
  assert.ok(!model.steps.some(step => step.title === "Orden alfabético"));
});

test("FULL evidence suppresses PARTIAL even when an external source keeps reasoning unsupported", () => {
  assert.equal(shouldShowStructuralPriorityReasoning({ hasValidatedDerivation: true, reasoningUnsupported: true, structuralStatus: "PARTIAL" }), false);
  assert.equal(shouldShowStructuralPriorityReasoning({ hasValidatedDerivation: false, reasoningUnsupported: true, structuralStatus: "PARTIAL" }), true);
  assert.equal(shouldShowStructuralPriorityReasoning({ hasValidatedDerivation: false, reasoningUnsupported: false, structuralStatus: "PARTIAL" }), false);
});

test("Spanish fragment controls expose component IDs and preserve their verified target", () => {
  const fragment = { text: "Fenilo", label: "Seleccionar fenilo", kind: "substituent", semanticId: "aryl" };
  const id = reasoningFragmentId("04", fragment);
  const target = { stepNumber: "04", fragmentId: id, atomIds: [1, 2, 3], bondIds: [[1, 2]], locants: [[1, 1]] };
  const markup = renderToStaticMarkup(page.ReasoningNameFragmentView({ fragment, stepNumber: "04", language: "es",
    visualTargets: { [id]: target }, onActivateTarget() {} }));
  assert.match(markup, /data-name-fragment="aryl"/);
  assert.match(markup, /aria-label="Fenilo: Seleccionar fenilo\. Resaltar en la molécula durante dos segundos"/);
});

test("non-FULL structures retain a unique candidate carbon path and clickable attached fragments without name locants", () => {
  const graph = imported("CCCCCCCC(=O)Nc1ccc(O)cc1"), sourceName = "external-source-label";
  assert.equal(reconcileSystematicName(graph, sourceName), null);
  const structural = deriveStructuralComponents(graph, sourceName);
  assert.equal(structural.status, "PARTIAL");
  const backbone = structural.components.find(component => component.kind === "candidate carbon skeleton");
  const attached = structural.components.find(component => component.kind === "fragment connection");
  assert.equal(backbone.atomIds.length, 8);
  assert.ok(attached?.bondIds.length);
  assert.ok(attached.atomIds.some(id => backbone.atomIds.includes(id)) && attached.atomIds.some(id => !backbone.atomIds.includes(id)));
  assert.deepEqual(backbone.numbering, undefined, "a structural candidate receives no IUPAC locants");
  assert.match(backbone.evidenceEs, /Sigue siendo candidato/);
  const priorities = buildStructuralPriorityReasoning({ derivation: structural, language: "es" });
  assert.ok(priorities.steps.findIndex(step => step.componentKind === "candidate carbon skeleton")
    > priorities.steps.findIndex(step => step.componentKind === "amide"));
  for (const step of priorities.steps) {
    assert.ok(step.target?.atomIds.length);
    assert.ok(step.fragments);
    assert.ok(!step.target.locants.length || step.componentKind === "carbohydrate backbone");
  }

  const idMap = new Map(graph.atoms.map(atom => [atom.id, atom.id * 31 + 400]));
  const permuted = { atoms: graph.atoms.map(atom => ({ ...atom, id: idMap.get(atom.id) })).reverse(),
    bonds: graph.bonds.map(([a, b, order, stereo]) => [idMap.get(b), idMap.get(a), order, stereo]).reverse() };
  const remapped = deriveStructuralComponents(permuted, sourceName);
  const remappedBackbone = remapped.components.find(component => component.kind === "candidate carbon skeleton");
  assert.equal(remappedBackbone.atomIds.length, backbone.atomIds.length);
  assert.deepEqual([...remappedBackbone.atomIds].sort((a, b) => a - b), [...backbone.atomIds].map(id => idMap.get(id)).sort((a, b) => a - b));
});

test("PARTIAL fluoxetine keeps graph-backed chemistry without exposing internal parent diagnostics", () => {
  const molecule = imported("CNCCC(c1ccccc1)Oc1ccc(cc1)C(F)(F)F");
  const analysis = page.analyzeMolecule(molecule);
  const parentSelection = parentStructureSelectionEvidence(molecule, analysis, "es");
  const derivation = deriveStructuralComponents(molecule, analysis.name, analysis.mainChain, "blue-book-2013", parentSelection);
  assert.equal(derivation.status, "PARTIAL");
  const phenoxy = derivation.components.find(component => component.kind === "phenoxy fragment");
  const substitutedPhenoxy = derivation.components.find(component => component.kind === "substituted phenoxy fragment");
  const trifluoromethyl = derivation.components.find(component => component.kind === "trifluoromethyl group");
  const substitutedRing = derivation.components.find(component => component.kind === "ringSystem"
    && component.atomIds.every(id => phenoxy.atomIds.includes(id)));
  assert.ok(phenoxy && substitutedPhenoxy && trifluoromethyl && substitutedRing);
  assert.equal(phenoxy.parentComponentId, substitutedPhenoxy.id);
  assert.equal(trifluoromethyl.parentComponentId, substitutedPhenoxy.id);
  assert.equal(substitutedRing.parentComponentId, phenoxy.id);
  assert.ok(trifluoromethyl.atomIds.length === 4 && trifluoromethyl.atomIds.every(id => substitutedPhenoxy.atomIds.includes(id)));
  const reasoning = buildStructuralPriorityReasoning({ derivation, language: "es", parentSelection, graph: molecule });
  const englishStructural = buildStructuralPriorityReasoning({ derivation, language: "en", parentSelection, graph: molecule });
  const spanishCf3 = reasoning.steps.find(step => step.componentKind === "trifluoromethyl group");
  const englishCf3 = englishStructural.steps.find(step => step.componentKind === "trifluoromethyl group");
  assert.match(spanishCf3.explanation, /tres átomos de flúor/);
  assert.match(englishCf3.explanation, /three fluorine atoms/i);
  assert.doesNotMatch(spanishCf3.explanation, /nombre o localizador verificado|grafo|candidato/i);
  assert.doesNotMatch(englishCf3.explanation, /verified name or locant|graph|candidate/i);
  const parentStep = reasoning.steps.find(step => step.parentSelectionEvidence);
  assert.ok(parentStep);
  assert.equal(parentStep.parentSelectionEvidence.level, "rule-supported");
  assert.equal(parentStep.parentSelectionEvidence.reconciliation, "unverified");
  const selectedParent = parentStep.parentSelectionEvidence.candidates.find(candidate => candidate.evidenceKind === "parent"
    && candidate.status === "selected-by-rule");
  assert.ok(selectedParent);
  assert.equal(selectedParent.atomIds.length, 3, "the selected amine-bound parent candidate is the three-carbon path");
  assert.equal(substitutedPhenoxy.nomenclature.parentAttachmentLocant, 3);
  assert.match(reasoning.steps.find(step => step.componentKind === "substituted phenoxy fragment").explanation,
    /se une a la cadena de carbonos identificada en C3/i);
  assert.match(englishStructural.steps.find(step => step.componentKind === "substituted phenoxy fragment").explanation,
    /joins the identified carbon chain at C3/);
  assert.ok(selectedParent.atomIds.every(id => molecule.atoms.some(atom => atom.id === id)));
  assert.ok(selectedParent.bondIds.every(([a,b]) => molecule.bonds.some(([x,y]) => x === a && y === b || x === b && y === a)));
  assert.equal(analysis.name, reasoning.name, "parent evidence does not replace or rewrite the local name");
  const composition = reasoning.steps.find(step => step.title === "Construcción del nombre");
  const compositionEn = englishStructural.steps.find(step => step.title === "Constructing the name");
  assert.ok(composition && compositionEn);
  assert.equal(derivation.status, "PARTIAL", "composing supported evidence does not promote the whole derivation");
  assert.match(composition.explanation, /tres carbonos.*amina.*C3.*fenil, N-metil, 4-\(trifluorometil\)fenoxi/s);
  assert.match(composition.explanation, /C4.*paréntesis.*corchetes/i);
  assert.match(compositionEn.explanation, /complete names: N-methyl, phenyl, 4-\(trifluoromethyl\)phenoxy/);
  assert.doesNotMatch(composition.explanation, /P-\d|candidato|concili|PIN|candidato/i);
  assert.doesNotMatch(compositionEn.explanation, /P-\d|candidate|reconcil|PIN/i);
  assert.match(compositionEn.explanation, /C3.*C4.*Parentheses.*square brackets/);
  assert.doesNotMatch(compositionEn.explanation, /Braces are not needed|active name|reconcil|PIN|P-\d/);
  assert.ok(!compositionEn.explanation.includes("N-methyl-3-phenyl-3-"), "the active name is not copied into the explanation");
  assert.deepEqual(compositionEn.alphabeticalOrder.groups.map(group => group.citedPrefix),
    ["N-methyl", "phenyl", "4-(trifluoromethyl)phenoxy"]);
  for (const step of [composition, compositionEn]) {
    const controls = [step.fragments, ...(step.fragments?.additionalFragments ?? [])].filter(Boolean);
    assert.ok(!controls.some(fragment => /^[()[\]{}]$/.test(fragment.text)), "punctuation does not get independent controls");
    for (const fragment of controls) {
      const target = step.fragmentTargets[reasoningFragmentId(step.number, fragment)];
      assert.ok(target, fragment.semanticId);
      assert.deepEqual(target.atomIds, fragment.atomIds, fragment.semanticId);
      assert.ok(target.atomIds.every(id => molecule.atoms.some(atom => atom.id === id)), fragment.semanticId);
      assert.ok(target.bondIds.every(([a,b]) => molecule.bonds.some(([x,y]) => x === a && y === b || x === b && y === a)), fragment.semanticId);
    }
  }
});

test("structural explanations expose student-facing chemistry without algorithm traces across supported families", () => {
  const cases = [
    "CNCCC(c1ccccc1)Oc1ccc(cc1)C(F)(F)F", "CCN(CC)CC(=O)Nc1c(C)cccc1C",
    "CN(C)CCOC(c1ccccc1)c1ccccc1", "CC(=O)Nc1ccc(O)cc1", "CC(C)Cc1ccc(cc1)C(C)C(=O)O",
    "CNC[C@H](O)c1ccc(O)c(O)c1", "CC(C)(C)NCC(C1=CC(=C(C=C1)CO)O)O",
    "CN(C)CC(C1=CC=C(C=C1)OC)C2(CCCCC2)O", "COCCc1ccc(OCC(O)CNC(C)C)cc1",
    "NCCc1ccc(O)c(O)c1", "CC1=CC(=O)CC(C1)C(=C)C",
    "Cc1cc([N+](=O)[O-])cc([N+](=O)[O-])c1[N+](=O)[O-]",
    "C(C(=O)O)(CC(=O)O)(O)CC(=O)O", "O=C(O)[C@@H](O)[C@@H](O)C(=O)O",
    "C/C=C/C=C/C(=O)O",
  ];
  const forbidden = /skeletal atom count|enumerated carbon paths|evaluated; not selected|evaluado; no seleccionado|not compared|sin comparar|candidate regions|regiones candidatas|parent candidates|candidatos a padre|principal-group suffix count|isomorphism|comparador|P-\d+|no se ha conciliado|not been reconciled/i;
  for (const smiles of cases) {
    const molecule = imported(smiles), analysis = page.analyzeMolecule(molecule);
    const selection = parentStructureSelectionEvidence(molecule, analysis, "es", analysis.chainName);
    for (const language of ["es", "en"]) {
      const model = buildStructuralPriorityReasoning({ derivation: deriveStructuralComponents(molecule,
        analysis.name, analysis.mainChain, "blue-book-2013", selection), language, parentSelection: selection, graph: molecule });
      assert.ok(!model.steps.some(step => /Parent candidates|Candidatos a padre/i.test(step.title)), smiles);
      for (const step of model.steps) {
        assert.doesNotMatch(`${step.title} ${step.explanation}`, forbidden, `${language}: ${smiles}`);
        assert.notEqual(step.componentKind, "fragment connection", `${language}: generic connection step removed`);
        const controls = step.fragments ? [step.fragments, ...(step.fragments.additionalFragments ?? [])] : [];
        const exact = controls.map(fragment => JSON.stringify([
          fragment.text, [...fragment.atomIds].sort((a,b)=>a-b), fragment.bondIds.map(([a,b])=>`${Math.min(a,b)}:${Math.max(a,b)}`).sort(),
        ]));
        assert.equal(new Set(exact).size, exact.length, `${language}: duplicate controls with the same region and purpose removed for ${smiles}`);
        for (const fragment of controls) {
          const target = step.fragmentTargets[reasoningFragmentId(step.number, fragment)];
          assert.ok(target, fragment.text);
          assert.deepEqual([...target.atomIds].sort((a,b)=>a-b), [...fragment.atomIds].sort((a,b)=>a-b));
          assert.ok(target.atomIds.every(id => molecule.atoms.some(atom => atom.id === id)), fragment.text);
          assert.ok(target.bondIds.every(([a,b]) => molecule.bonds.some(([x,y]) => x === a && y === b || x === b && y === a)), fragment.text);
        }
      }
    }
  }
});

test("TNT reconciles fully as a prefix-only polysubstituted benzene", () => {
  const graph = imported("CC1=C(C=C(C=C1[N+](=O)[O-])[N+](=O)[O-])[N+](=O)[O-]"), analysis = page.analyzeMolecule(graph);
  const proof=reconcileSystematicName(graph, analysis.name);
  assert.equal(proof?.status,"FULL");
  assert.equal(proof?.evidence?.construction,"polysubstituted-benzene-prefixes");
  assert.equal(proof?.preferred,false);
  assert.equal(analysis.name, "2-metil-1,3,5-trinitrobenceno");
});

test("TNT preserves the seven validated decisions and independent nitro regions in both languages", () => {
  // Atom IDs follow this fixed input SMILES. The targets and locants were
  // recorded from the published e69fdeb base, not reconstructed from proof.
  const graph=imported("Cc1c([N+](=O)[O-])cc([N+](=O)[O-])cc1[N+](=O)[O-]");
  const original=structuredClone(graph);
  const expected=[
    ["prefix-1-occurrence-0",[14,15,16],[[14,15],[14,16],[13,14]],[[13,1]]],
    ["prefix-1-occurrence-1",[4,5,6],[[4,5],[4,6],[3,4]],[[3,3]]],
    ["prefix-1-occurrence-2",[9,10,11],[[9,10],[9,11],[8,9]],[[8,5]]],
  ];
  for(const [language,name] of [["es","2-metil-1,3,5-trinitrobenceno"],["en","2-methyl-1,3,5-trinitrobenzene"]]){
    const proof=reconcileSystematicName(graph,name);
    assert.equal(proof?.status,"FULL");
    assert.equal(proof.name,name);
    const before=structuredClone(proof);
    const model=buildValidatedPriorityReasoning({derivation:proof,graph,language,activeName:name});
    assert.equal(model.steps.length,7,language);
    assert.deepEqual(model.steps.map(step=>step.componentIds),[
      ["prefix-1"],["parent"],["parent"],["prefix-0-occurrence-0","prefix-0"],
      ["prefix-1-occurrence-0","prefix-1-occurrence-1","prefix-1-occurrence-2","prefix-1"],
      ["prefix-0","prefix-1"],[],
    ],language);
    const parent=proof.components.find(component=>component.id==="parent");
    assert.deepEqual(parent.numbering,[[13,1],[2,2],[3,3],[7,4],[8,5],[12,6]]);
    assert.deepEqual(parent.writtenLocants.map(({atomId,locant})=>[atomId,locant]),[[2,2],[13,1],[3,3],[8,5]]);
    for(const [id,atoms,bonds,numbering] of expected){
      const component=proof.components.find(item=>item.id===id);
      assert.deepEqual(sortedIds(component.atomIds),sortedIds(atoms),id);
      assert.deepEqual(sortedEdges(component.bondIds),sortedEdges(bonds),id);
      assert.deepEqual(component.numbering,numbering,id);
      const step=model.steps.find(item=>fragmentsOf(item).some(fragment=>fragment?.semanticId===id));
      const fragment=fragmentsOf(step).find(item=>item?.semanticId===id);
      const target=step.fragmentTargets[reasoningFragmentId(step.number,fragment)];
      assert.deepEqual(sortedIds(target.atomIds),sortedIds(atoms),id);
      assert.deepEqual(sortedEdges(target.bondIds),sortedEdges(bonds),id);
    }
    assert.deepEqual(proof,before,"pedagogy preserves chemical evidence");
    assert.deepEqual(graph,original,"pedagogy preserves molecular graph");
  }
});


test("TNT nitro name controls keep valid graph targets without claiming phenyl", () => {
  const graph = imported("CC1=C(C=C(C=C1[N+](=O)[O-])[N+](=O)[O-])[N+](=O)[O-]");
  const analysis = page.analyzeMolecule(graph);
  const evidence = functionalNameEvidence(analysis, analysis.name, "es").filter(item => item.kind === "substituent");
  assert.ok(evidence.some(item => /trinitro/i.test(item.text)), "TNT retains nitro name evidence");
  const step = { number: "04", nameRole: "substituent" };
  const fragments = { "04": { ...evidence[0], additionalFragments: evidence.slice(1) } };
  const refs = buildReasoningVisualReferences({ molecule: graph, analysis, steps: [step], fragments,
    displayedName: analysis.name, enabled: true });
  for (const item of evidence) {
    assert.doesNotMatch(item.label, /^(?:grupo\s+)?fenil|^phenyl(?:\s|$)/i);
    if (item.atomIds?.length) {
      const target = refs.fragments[reasoningFragmentId(step.number, item)];
      assert.ok(target, `fragment ${item.text} has a visual target`);
      assert.ok(target.atomIds.every(id => graph.atoms.some(atom => atom.id === id)));
      assert.ok(target.bondIds.every(edge => graph.bonds.some(bond => edgeKey(bond) === edgeKey(edge))));
    }
  }
});


test('structural ring labels follow graph aromaticity rather than label text',()=>{
  for (const [smiles,aromatic] of [['c1ccccc1',true],['C1CCCCC1',false],['C1CCCC1',false],['c1ccncc1',true]]) {
    const converted=moleculeFromSmiles(smiles); assert.ok(converted.ok);
    const graph=converted.molecule, derivation=deriveStructuralComponents(graph,'');
    for(const language of ['es','en']) {
      const model=buildStructuralPriorityReasoning({derivation,language});
      const rings=model.steps.filter(step=>step.componentKind==='ringSystem');
      assert.ok(rings.length,smiles);
      const text=rings.map(step=>step.title+' '+step.explanation).join(' ');
      if(aromatic) assert.match(text,/aromatic|aromático/i,smiles);
      else assert.doesNotMatch(text,/aromatic|aromático/i,smiles);
    }
  }
});

test("linear multiple-bond attachment evidence supports verified local names", () => {
  for (const [smiles, prefix, count] of [
    ["CCC/C(CCCCC)=C/C", "etilideno", 2],
    ["CCCC/C(CCCCCC)=C/CC", "propilideno", 3],
  ]) {
    const molecule = imported(smiles);
    const analysis = page.analyzeMolecule(molecule);
    const substituent = analysis.substituents.find(item => item.name === prefix);
    assert.ok(substituent, smiles);
    assert.equal(substituent.atomIds.length, count);
    assert.equal(substituent.attachment.order, 2);
    assert.ok(analysis.mainChain.includes(substituent.attachment.parentAtomId));
    assert.ok(substituent.atomIds.includes(substituent.attachment.rootAtomId));
    assert.ok(molecule.bonds.some(([a, b, order]) => order === 2 &&
      ((a === substituent.attachment.parentAtomId && b === substituent.attachment.rootAtomId) ||
       (b === substituent.attachment.parentAtomId && a === substituent.attachment.rootAtomId))));
    const attachmentAlkene = [substituent.attachment.parentAtomId, substituent.attachment.rootAtomId];
    const stereo = inspectDoubleBondStereochemistry(molecule, attachmentAlkene[0], attachmentAlkene[1]);
    assert.equal(stereo.stereogenic, true, `${smiles}: attachment alkene is stereogenic`);
    assert.ok(stereo.configuration === "E" || stereo.configuration === "Z",
      `${smiles}: specified E/Z configuration survives reconstruction`);
    assert.equal(substituent.unsupported, true);
    const expectedStereo = [{ atomIds: attachmentAlkene, configuration: stereo.configuration }];
    assert.equal(page.verifyLinearMultipleBondSubstituentModel(molecule, analysis, expectedStereo), true, smiles);
    assert.equal(page.verifyLinearMultipleBondSubstituentModel(molecule, analysis), false,
      `${smiles}: configured stereo requires independent evidence`);
    assert.equal(page.verifyLinearMultipleBondSubstituentModel(molecule, analysis,
      [{ atomIds: attachmentAlkene, configuration: stereo.configuration === "Z" ? "E" : "Z" }]), false,
      `${smiles}: the opposite E/Z descriptor is rejected`);
    assert.equal(page.localNamerCannotSafelyName(molecule, analysis), false);
    assert.match(analysis.name, new RegExp(`${prefix}`));
    if (count === 2) {
      assert.equal(analysis.name, "(4Z)-4-etilidenononano");
      assert.equal(translateSpanishIupacForDisplay(analysis.name), "(4Z)-4-ethylidenenonane");
    }
    for (const language of ["es", "en"]) {
      const displayedName = language === "es" ? analysis.name : translateSpanishIupacForDisplay(analysis.name);
      const reasoning = page.buildActiveIupacReasoning({ molecule, analyses: { current: analysis, legacy: analysis },
        convention: "current", language, displayedName, generatedNames: [displayedName], canHighlight: true });
      const step = reasoning.steps.find(item => item.nameRole === "substituent");
      assert.ok(step?.explanation.includes("C=C"), `${smiles} ${language}: attachment explanation`);
      const fragment = reasoning.fragments[step.number];
      const choices = [fragment, ...(fragment?.additionalFragments ?? [])].filter(Boolean);
      const selected = choices.find(item => item.semanticId?.startsWith("substituent:multiple-attachment:"));
      assert.ok(selected, `${smiles} ${language}: substituent control`);
      assert.deepEqual(new Set(selected.atomIds), new Set([...substituent.atomIds, substituent.attachment.parentAtomId]));
      assert.ok(selected.bondIds.some(([a, b]) => [a, b].includes(substituent.attachment.parentAtomId)
        && [a, b].includes(substituent.attachment.rootAtomId)));
    }

    const incorrect = structuredClone(analysis);
    incorrect.substituents.find(item => item.name === prefix).attachment.order = 1;
    assert.equal(page.verifyLinearMultipleBondSubstituentModel(molecule, incorrect, expectedStereo), false,
      `${smiles}: a reconstruction with the wrong boundary bond order is rejected`);
  }
  const branched = imported("CCCCCC(=CC(C)C)CCCC");
  const branchedAnalysis = page.analyzeMolecule(branched);
  const branchedGroup = branchedAnalysis.substituents.find(item => item.attachment);
  assert.ok(branchedGroup, `a terminally attached branched alkylidene is recognized from its graph: ${JSON.stringify({name:branchedAnalysis.name,substituents:branchedAnalysis.substituents})}`);
  assert.equal(branchedGroup.name, "2-metilpropilideno");
  assert.equal(branchedAnalysis.name, "5-(2-metilpropilideno)decano", JSON.stringify({name:branchedAnalysis.name,chain:branchedAnalysis.chainName,main:branchedAnalysis.mainChain,sub:branchedGroup}));
  assert.equal(page.linearMultipleAttachmentName(branched,branchedAnalysis),branchedAnalysis.name);
  assert.equal(page.verifyLinearMultipleBondSubstituentModel(branched, branchedAnalysis), true);
  assert.equal(page.localNamerCannotSafelyName(branched, branchedAnalysis), false);
  assert.equal(translateSpanishIupacForDisplay(branchedAnalysis.name), "5-(2-methylpropylidene)decane");
  assert.equal(translateSpanishIupacForDisplay(branchedGroup.name),"2-methylpropylidene");
  for (const language of ["es", "en"]) {
    const displayedName=language==="en"?translateSpanishIupacForDisplay(branchedAnalysis.name):branchedAnalysis.name;
    const reasoning=page.buildActiveIupacReasoning({molecule:branched,analyses:{current:branchedAnalysis,legacy:branchedAnalysis},
      convention:"current",language,displayedName,generatedNames:[displayedName],canHighlight:true});
    const step=reasoning.steps.find(item=>item.nameRole==="substituent");
    assert.ok(step?.advancedExplanation?.includes("P-29.3.2.1"),`${language}: branched alkylidene rule ${JSON.stringify(step)}`);
    assert.ok(step.advancedExplanation.includes("P-29.4.1"),`${language}: compound substituent construction ${JSON.stringify(step)}`);
    assert.match(step.advancedExplanation, language === "en" ? /internal substituent locant 2/ : /localizador interno 2/);
    assert.match(step.advancedExplanation, language === "en" ? /2-methylpropylidene/ : /2-metilpropilideno/);
    assert.match(step.advancedExplanation, language === "en" ? /prop \+ “-ylidene”/ : /prop \+ «-ilideno»/);
    const parentStep=reasoning.steps.find(item=>item.nameRole==="parent");
    assert.ok(parentStep?.advancedExplanation?.includes("P-44.3.2"),`${language}: evidenced principal-chain selection`);
    assert.ok(parentStep.advancedExplanation.includes("P-21.2.1"),`${language}: parent-hydride root and ending`);
    assert.match(parentStep.advancedExplanation, language === "en" ? /decane.*“dec-”.*“-ane”/ : /decano.*«dec-».*«-ano»/);
    const numberingStep=reasoning.steps.find(item=>item.nameRole==="numbering");
    assert.ok(numberingStep?.numberingCriterionComparisons?.some(item=>item.criterion==="substituent-groups"
      &&item.selectedLocants.includes(branchedGroup.locant)&&item.comparison<0),`${language}: evaluated numbering evidence`);
    assert.match(numberingStep.advancedExplanation??"",/P-14\.4/);
    const controls=[reasoning.fragments[step.number],...(reasoning.fragments[step.number]?.additionalFragments??[])].filter(Boolean);
    const control=controls.find(item=>item.semanticId?.startsWith("substituent:multiple-attachment:"));
    assert.ok(control,`${language}: branch fragment control`);
    assert.equal(displayedName.slice(control.start,control.start+control.text.length),control.text,
      JSON.stringify({displayedName,start:control.start,text:control.text,semanticId:control.semanticId}));
    assert.deepEqual(new Set(control.atomIds),new Set([...branchedGroup.atomIds,branchedGroup.attachment.parentAtomId]));
    assert.ok(control.bondIds.some(([a,b])=>[a,b].includes(branchedGroup.attachment.rootAtomId)
      &&[a,b].includes(branchedGroup.attachment.parentAtomId)));
  }
  const wrongBranchLocant=structuredClone(branchedAnalysis);
  wrongBranchLocant.substituents.find(item=>item.attachment).attachmentBranches[0].locant=3;
  assert.equal(page.verifyLinearMultipleBondSubstituentModel(branched,wrongBranchLocant),false,
    "the name is not accepted when the reconstructed internal branch locant disagrees with its atom map");
  const rSBranch=imported("CCCCCC(=C[C@H](C)CC)CCCCCC");
  const rSAnalysis=page.analyzeMolecule(rSBranch);
  assert.ok(rSBranch.atoms.some(atom=>atom.tetrahedralParity),"the transfer graph carries specified R/S evidence");
  assert.equal(page.verifyLinearMultipleBondSubstituentModel(rSBranch,rSAnalysis),false,
    "constitutional reconstruction alone does not verify an R/S-bearing substituent");
  const rSCenter=getTetrahedralStereoCenters(rSBranch)[0];
  assert.ok(rSCenter);
  assert.equal(page.verifyLinearMultipleBondSubstituentModel(rSBranch,rSAnalysis,[],
    [{atomId:rSCenter.atomId,configuration:rSCenter.configuration}]),true,
    "mapped R/S evidence verifies the compatible transfer graph");
  assert.equal(page.verifyLinearMultipleBondSubstituentModel(rSBranch,rSAnalysis,[],
    [{atomId:rSCenter.atomId,configuration:rSCenter.configuration==="R"?"S":"R"}]),false,
    "the transfer graph rejects the opposite R/S descriptor");
  assert.equal(page.localNamerCannotSafelyName(rSBranch,rSAnalysis),false,
    "the mapped local path is safe after the R/S descriptor verifies");
  assert.match(page.linearMultipleAttachmentStereochemicalName(rSBranch,rSAnalysis),/\(\d+[RS]\)-/,
    "the verified R/S transfer appears in the name");
  const configuredAlkylidene=imported("CCCCCC/C(CCCCCCC)=C/[C@H](C)CC");
  const configuredAnalysis=page.analyzeMolecule(configuredAlkylidene);
  const configuredSubstituent=configuredAnalysis.substituents.find(item=>item.attachment);
  assert.ok(configuredSubstituent,JSON.stringify({name:configuredAnalysis.name,mainChain:configuredAnalysis.mainChain,
    substituents:configuredAnalysis.substituents}));
  assert.equal(configuredSubstituent.name,"2-metilbutilideno");
  const configuredCenters=getTetrahedralStereoCenters(configuredAlkylidene);
  assert.equal(configuredCenters.length,1);
  const configuredCenter=configuredCenters[0];
  assert.ok(configuredSubstituent.attachmentPathAtomIds.includes(configuredCenter.atomId));
  const expectedTetrahedral=[{atomId:configuredCenter.atomId,configuration:configuredCenter.configuration}];
  const sourceStereo=buildOpenChemLibStereoGraph(configuredAlkylidene);
  assert.equal(tetrahedralConfigurationFromOpenChemLib(sourceStereo.molecule,
    sourceStereo.atomIdToIndex.get(configuredCenter.atomId)),configuredCenter.configuration,
    JSON.stringify({configuredCenter,sourceParity:configuredAlkylidene.atoms.find(atom=>atom.id===configuredCenter.atomId)?.tetrahedralParity}));
  const configuredBond=configuredAlkylidene.bonds.find(([a,b,order])=>order===2
    &&((a===configuredSubstituent.attachment.parentAtomId&&b===configuredSubstituent.attachment.rootAtomId)
      ||(b===configuredSubstituent.attachment.parentAtomId&&a===configuredSubstituent.attachment.rootAtomId)));
  assert.ok(configuredBond?.[3]);
  const configuredEZ=inspectDoubleBondStereochemistry(configuredAlkylidene,
    configuredSubstituent.attachment.parentAtomId,configuredSubstituent.attachment.rootAtomId);
  assert.ok(configuredEZ.configuration==="E"||configuredEZ.configuration==="Z");
  const expectedEZ=[{atomIds:[configuredSubstituent.attachment.parentAtomId,configuredSubstituent.attachment.rootAtomId],
    configuration:configuredEZ.configuration}];
  const constitutionalGraph=structuredClone(configuredAlkylidene);
  for(const atom of constitutionalGraph.atoms){delete atom.tetrahedralParity;delete atom.tetrahedralBondTo;}
  assert.equal(page.verifyLinearMultipleBondSubstituentModel(constitutionalGraph,configuredAnalysis,expectedEZ),true,
    JSON.stringify({name:configuredAnalysis.name,substituent:configuredSubstituent,centers:configuredCenters,configuredEZ}));
  assert.equal(page.verifyLinearMultipleBondSubstituentModel(configuredAlkylidene,configuredAnalysis,expectedEZ,expectedTetrahedral),true,
    "reconstruction preserves the independently mapped R/S and E/Z configurations");
  assert.equal(page.verifyLinearMultipleBondSubstituentModel(configuredAlkylidene,configuredAnalysis,expectedEZ),false,
    "configured R/S cannot be accepted without its explicit mapped descriptor evidence");
  assert.equal(page.verifyLinearMultipleBondSubstituentModel(configuredAlkylidene,configuredAnalysis,expectedEZ,
    [{atomId:configuredCenter.atomId,configuration:configuredCenter.configuration==="R"?"S":"R"}]),false,
    "an opposite R/S descriptor is rejected");
  assert.equal(page.linearMultipleAttachmentName(configuredAlkylidene,configuredAnalysis),configuredAnalysis.name);
  const configuredName=page.linearMultipleAttachmentStereochemicalName(configuredAlkylidene,configuredAnalysis);
  assert.match(configuredName,/\(7[EZ]\)-7-\[\(2[RS]\)-2-metilbutilideno\]tetradecano/);
  assert.equal(page.localNamerCannotSafelyName(configuredAlkylidene,configuredAnalysis),false,
    "a graph-backed R/S center within the reconstructed alkylidene is safe to emit");
  const reverseTraversal=imported("CC[C@@H](C)\\C=C(CCCCCCC)\\CCCCCC");
  const reverseAnalysis=page.analyzeMolecule(reverseTraversal);
  const reverseCenter=getTetrahedralStereoCenters(reverseTraversal)[0];
  const reverseSubstituent=reverseAnalysis.substituents.find(item=>item.attachment);
  assert.equal(reverseCenter.configuration,configuredCenter.configuration,
    "reversing the SMILES traversal preserves the same absolute R/S configuration");
  assert.equal(inspectDoubleBondStereochemistry(reverseTraversal,reverseSubstituent.attachment.parentAtomId,
    reverseSubstituent.attachment.rootAtomId).configuration,configuredEZ.configuration,
    "reversing the SMILES traversal preserves the same E/Z configuration");
  assert.equal(page.linearMultipleAttachmentStereochemicalName(reverseTraversal,reverseAnalysis),configuredName,
    "reversed atom traversal preserves the localized name and both descriptors");
  const inverted=imported("CCCCCC/C(CCCCCCC)=C/[C@@H](C)CC");
  const invertedAnalysis=page.analyzeMolecule(inverted);
  const invertedCenter=getTetrahedralStereoCenters(inverted)[0];
  assert.equal(invertedCenter.configuration,configuredCenter.configuration==="R"?"S":"R");
  const invertedSubstituent=invertedAnalysis.substituents.find(item=>item.attachment);
  const invertedEZ=inspectDoubleBondStereochemistry(inverted,invertedSubstituent.attachment.parentAtomId,
    invertedSubstituent.attachment.rootAtomId);
  assert.equal(page.verifyLinearMultipleBondSubstituentModel(inverted,invertedAnalysis,
    [{atomIds:[invertedSubstituent.attachment.parentAtomId,invertedSubstituent.attachment.rootAtomId],
      configuration:invertedEZ.configuration}],
    [{atomId:invertedCenter.atomId,configuration:configuredCenter.configuration}]),false,
    "the first enantiomer's descriptor is rejected for its inverted configuration");
  for(const language of ["es","en"]){
    const shown=language==="en"?translateSpanishIupacForDisplay(configuredName):configuredName;
    assert.match(shown,language==="en"?/\(7[EZ]\)-7-\[\(2[RS]\)-2-methylbutylidene\]tetradecane/
      :/\(7[EZ]\)-7-\[\(2[RS]\)-2-metilbutilideno\]tetradecano/);
    const reasoning=page.buildActiveIupacReasoning({molecule:configuredAlkylidene,
      analyses:{current:configuredAnalysis,legacy:configuredAnalysis},convention:"current",language,displayedName:shown,
      generatedNames:[shown],canHighlight:true});
    const substituentStep=reasoning.steps.find(item=>item.nameRole==="substituent");
    assert.match(substituentStep?.advancedExplanation??"",/P-91\.2/);
    assert.match(substituentStep?.advancedExplanation??"",/P-91\.3/);
    const parts=[reasoning.fragments[substituentStep.number],...(reasoning.fragments[substituentStep.number]?.additionalFragments??[])].filter(Boolean);
    const fragment=parts.find(item=>item.semanticId==="substituent:multiple-attachment:"+configuredSubstituent.locant);
    assert.ok(fragment,""+language+": name fragment maps to the alkylidene evidence");
    assert.equal(shown.slice(fragment.start,fragment.start+fragment.text.length),fragment.text);
    assert.ok(fragment.text.includes("(2"+configuredCenter.configuration+")"),
      ""+language+": the mapped substituent fragment includes its R/S descriptor");
    assert.deepEqual(new Set(fragment.atomIds),new Set([...configuredSubstituent.atomIds,configuredSubstituent.attachment.parentAtomId]));
  }
  // P-29.3.2.1 requires the free valence of a simple acyclic alkylidyne to be
  // at the end of its longest chain. In a neutral carbon chain an internal
  // parent carbon already has two chain bonds; a third-order attachment would
  // require bond-order sum 5. A terminal triple bond instead extends the
  // acyclic candidate path, so it is not an attachment substituent here.
  assert.ok(1+1+3>4,"an internal carbon triple attachment exceeds carbon valence");
  for(const smiles of ["C#CCC","CC#CCC"]){
    const terminalTriple=imported(smiles);
    const terminalAnalysis=page.analyzeMolecule(terminalTriple);
    assert.equal(terminalAnalysis.mainChain.length,terminalTriple.atoms.filter(atom=>atom.element==="C").length,smiles);
    assert.equal(terminalAnalysis.substituents.some(item=>item.attachment?.order===3),false,smiles);
  }
});
