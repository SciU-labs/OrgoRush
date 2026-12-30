import {integrateLocalCoverage} from "../app/local-coverage-pedagogy.ts";
import {projectNameConstruction} from "../app/name-centered-reasoning.ts";
import assert from "node:assert/strict";
import {test} from "node:test";
import {moleculeFromSmiles} from "../app/openchemlib-adapter.ts";
import {reconcileSystematicName,presentValidatedSystematicName} from "../app/validated-name-derivation.ts";
import {buildValidatedPriorityReasoning} from "../app/reasoning-derivation-adapter.ts";
import {parentSkeletonExplanation} from "../app/name-construction-pedagogy.ts";
import {cases as hydroxyCases} from "./fixtures/a3-hf1-cases.mjs";
import {primary,general,reserve,regression} from "./fixtures/a3-hf2-cases.mjs";
import {buildReasoningNameLinkParts} from "../app/reasoning-name-links.ts";
import {renderPedagogicalDecisionPlan} from "../app/pedagogical-decision-model.ts";

test("local skeleton evidence does not assert parent preference",()=>{
  const graph=moleculeFromSmiles("CC(C)CC").molecule;
  const ids=graph.atoms.filter(a=>a.element==="C").slice(0,2).map(a=>a.id);
  const fact=parentSkeletonExplanation(graph,ids);
  assert.ok(fact);
  assert.doesNotMatch(fact.en,/preferred|parent|root/);
  assert.equal(parentSkeletonExplanation(graph,[...ids,ids[0]]),undefined);
  const disconnected=graph.atoms.filter(a=>!ids.includes(a.id)).at(-1);
  assert.equal(parentSkeletonExplanation(graph,[ids[0],disconnected.id]),undefined);
});

test("criterion evidence with written components remains scoped without hiding a decisive comparison",()=>{
  const decision=(id,kind,result,scope)=>({id,kind,result,numberingScope:scope,family:"test",rule:"test",
    evidenceSource:"graph",atomIds:[],bondIds:[],locants:[],nameFragments:[],dependsOn:[],verification:"verified",
    explanation:{en:id,es:id}});
  const ds=[decision("parent","parent-recognition","selected","parent"),
    decision("tie","numbering-orientation","criterion-tie","parent"),
    decision("choice","numbering-orientation","criterion-decisive","parent"),
    decision("nested","numbering-orientation","criterion-decisive","branch")];
  const plan=ds.map(d=>({id:d.id,title:{en:d.id,es:d.id},decisionIds:[d.id],componentIds:[d.id]}));
  const result=renderPedagogicalDecisionPlan(ds,plan,"en");
  assert.equal(result.length,3);
  assert.ok(result[0].componentIds.includes("tie"));
  assert.ok(result[0].decisionIds.includes("tie"));
  assert.deepEqual(result.slice(1).map(s=>s.explanation),["choice","nested"]);
});

test("final lesson targets remain inside the graph across chemical families",t=>{
  const cases=[
    ["CCC(C)CCC","3-methylhexane","3-metilhexano"],
    ["CC=CCCC","hex-2-ene","hex-2-eno"],
    ["CC(O)C","propan-2-ol","propan-2-ol"],
    ["CC(O)CC(=O)O","3-hydroxybutanoic acid","ácido 3-hidroxibutanoico"],
    ["O=C(Oc1ccccc1)c1ccccc1","phenyl benzoate","benzoato de fenilo"],
    ["CCCN(C)CC","N-ethyl-N-methylpropan-1-amine","N-etil-N-metilpropan-1-amina"],
    ["O1CCNCC1","morpholine","morfolina"],
    ["O=C(O)CCC(=O)O","butanedioic acid","ácido butanodioico"],
    ["CC(=O)OCC","ethyl acetate","acetato de etilo"],
    ["CC(=O)CC","butan-2-one","butan-2-ona"],
    ["Oc1ccccc1","phenol","fenol"],
    ["O=C(O)COc1ccc(Cl)cc1Cl","2-(2,4-dichlorophenoxy)acetic acid","ácido 2-(2,4-diclorofenoxi)acético"],
    ["OCCOc1ccccc1","2-phenoxyethan-1-ol","2-fenoxietan-1-ol"],
    ["CC(C)Cc1ccc(C(C)C(=O)O)cc1","2-[4-(2-methylpropyl)phenyl]propanoic acid","ácido 2-[4-(2-metilpropil)fenil]propanoico"],
    ["COCCc1ccc(OCC(O)CNC(C)C)cc1","1-[4-(2-methoxyethyl)phenoxy]-3-(propan-2-ylamino)propan-2-ol","1-[4-(2-metoxietil)fenoxi]-3-(propan-2-ilamino)propan-2-ol"],
    ["C/C=C/C","(E)-but-2-ene","(E)-but-2-eno"],
    ["C/C=C\\C","(Z)-but-2-ene","(Z)-but-2-eno"],
    ["C[C@@H](O)CC","(R)-butan-2-ol","(R)-butan-2-ol"],
  ];
  let verified=0;
  for(const [smiles,en,es] of cases){
    const parsed=moleculeFromSmiles(smiles);
    assert.ok(parsed.ok,smiles);
    const graph=parsed.molecule;
    for(const name of [en,es]){
      const derivation=reconcileSystematicName(graph,name);
      if(!derivation)continue;
      verified++;
      for(const language of ["en","es"]) for(const profile of ["blue-book-2013","iupac-1979-legacy"]){
        const model=buildValidatedPriorityReasoning({graph,derivation,language,profile,activeName:name});
        assert.ok(model.steps.length,smiles);
        for(const step of model.steps){
          for(const target of [step.target,...Object.values(step.fragmentTargets??{})].filter(Boolean)){
            assert.ok(target.atomIds.every(id=>graph.atoms.some(a=>a.id===id)),smiles);
            assert.ok(target.bondIds.every(([a,b])=>graph.bonds.some(([x,y])=>a===x&&b===y||a===y&&b===x)),smiles);
          }
        }
      }
    }
  }
  t.diagnostic(`${verified} reconciled localized names; other fixtures require the full naming pipeline`);
  assert.ok(verified>=2,"The verified diacid must remain covered");
});

test("reconciled family lessons retain literal links and graph provenance",()=>{
  let lessons=0, linked=0;
  for(const [id,smiles,name] of [...hydroxyCases.map(({id,smiles,name})=>[id,smiles,name]),...primary,...general,...reserve,...regression]){
    const graph=moleculeFromSmiles(smiles).molecule;
    const proof=reconcileSystematicName(graph,name);
    if(!proof) continue;
    for(const language of ["en","es"]){
      const display=presentValidatedSystematicName(proof,language).name;
      const localized=reconcileSystematicName(graph,display)??proof;
      const model=buildValidatedPriorityReasoning({graph,derivation:localized,language,activeName:display,
        profile:"blue-book-2013"});
      const fragments=Object.fromEntries(model.steps.filter(s=>s.fragments).map(s=>[s.number,s.fragments]));
      const links=buildReasoningNameLinkParts(display,fragments,model.steps);
      assert.equal(links.map(l=>l.text).join(""),display,id);
      for(const link of links.filter(l=>l.stepNumber)){
        assert.ok(model.steps.some(s=>s.number===link.stepNumber),id);
        assert.ok((link.atomIds??[]).every(a=>graph.atoms.some(b=>a===b.id)),id);
        assert.ok((link.bondIds??[]).every(([a,b])=>graph.bonds.some(([x,y])=>a===x&&b===y||a===y&&b===x)),id);
        linked++;
      }
      if(model.coverage?.coverage==="complete")
        assert.deepEqual(model.coverage.primaryCompleteness?.missing??[],[],id);
      lessons++;
    }
  }
  assert.ok(lessons>=30);
  assert.ok(linked>=30);
});


test("secondary alkyl ester names require the oxygen-bound middle carbon",()=>{
  for(const [name,language] of [["propan-2-yl acetate","en"],["acetato de propan-2-ilo","es"]]){
    const graph=moleculeFromSmiles("CC(=O)OC(C)C").molecule;
    const steps=[{number:"01",title:"Function",explanation:"Function",fragmentTargets:{},source:"local",componentIds:[]},
      {number:"02",title:"Parent",semanticRole:"parent",explanation:"Parent",fragmentTargets:{},source:"local",componentIds:[]}];
    integrateLocalCoverage(steps,graph,graph.atoms.map(a=>a.id),new Map(),name,language);
    const result=projectNameConstruction({steps,links:[],name,graph,language,allowEster:true});
    assert.match(result.steps.find(s=>s.number==="ester-organyl")?.explanation??"",/middle carbon|carbono central/);
    assert.equal(result.links.map(l=>l.text).join(""),name);
  }
});
