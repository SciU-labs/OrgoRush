import assert from "node:assert/strict";
import {test} from "node:test";
import {moleculeFromSmiles} from "../app/openchemlib-adapter.ts";
import {integrateLocalCoverage} from "../app/local-coverage-pedagogy.ts";
import {reasoningFragmentId} from "../app/reasoning-visual-targets.ts";
import {renderPedagogicalDecisionPlan} from "../app/pedagogical-decision-model.ts";
import {displayedRationale} from "../app/semantic-control-deduplication.ts";

function graph(smiles){const result=moleculeFromSmiles(smiles);assert.ok(result.ok);return result.molecule;}
function project(molecule,parent,numbering,name){
  const steps=[{number:"01",title:"Grupo funcional principal",explanation:"",fragmentTargets:{}},
    {number:"02",title:"Numeración razonada",semanticRole:"numbering",explanation:"",fragmentTargets:{}}];
  integrateLocalCoverage(steps,molecule,parent,numbering,name,"es");
  return {steps,targets:steps.flatMap(step=>step.fragments?[step.fragments,...step.fragments.additionalFragments??[]]
    .map(part=>({part,target:step.fragmentTargets[reasoningFragmentId(step.number,part)]})):[])};
}
test("ester oxygen and acid-derived and oxygen-bound regions have distinct graph targets",()=>{
  const molecule=graph("CC(=O)OCC");
  const carbonyl=molecule.bonds.find(([a,b,n])=>n===2&&[a,b].some(id=>molecule.atoms.find(x=>x.id===id)?.element==="O"));
  const c=carbonyl.slice(0,2).find(id=>molecule.atoms.find(x=>x.id===id).element==="C");
  const methyl=molecule.bonds.flatMap(([a,b])=>a===c?[b]:b===c?[a]:[]).find(id=>molecule.atoms.find(x=>x.id===id).element==="C");
  const {targets,steps}=project(molecule,[c,methyl],new Map([[c,1],[methyl,2]]),"etanoato de etilo");
  const target=label=>targets.find(x=>x.part.text===label).target.atomIds;
  assert.equal(target("Oxígeno carbonílico").length,1);
  assert.notDeepEqual(target("Oxígeno carbonílico"),target("Oxígeno de enlace del éster"));
  const oxo=carbonyl.slice(0,2).find(id=>id!==c);
  assert.deepEqual(new Set(target("Porción derivada del ácido")),new Set([c,methyl,oxo]));
  assert.equal(target("Porción orgánica unida al oxígeno").length,2);
  assert.match(steps[0].explanation,/carbono acílico/);
});
test("carboxyl hydroxyl is not presented as an independent alcohol",()=>{
  const molecule=graph("CC(=O)O"),parent=molecule.atoms.filter(a=>a.element==="C").map(a=>a.id);
  const {steps,targets}=project(molecule,parent,new Map(parent.map((id,i)=>[id,i+1])),"ácido etanoico");
  assert.match(steps[0].explanation,/mismo grupo carboxilo/);
  assert.ok(targets.some(t=>t.part.text==="Oxígeno del hidroxilo carboxílico"));
  assert.doesNotMatch(steps[0].explanation,/grupo alcohol/);
});
test("ring heteroatom controls preserve element and conventional position",()=>{
  const molecule=graph("O1CCNCC1"),ring=molecule.rings[0].atomIds;
  const o=molecule.atoms.find(a=>a.element==="O").id,n=molecule.atoms.find(a=>a.element==="N").id;
  const numbering=new Map(ring.map((id,i)=>[id,i+1]));numbering.set(o,1);numbering.set(n,4);
  const {targets}=project(molecule,ring,numbering,"morfolina");
  assert.deepEqual(targets.find(t=>t.part.text==="O1").target.atomIds,[o]);
  assert.deepEqual(targets.find(t=>t.part.text==="N4").target.atomIds,[n]);
  assert.ok(targets.every(t=>t.part.start===undefined));
});
test("a promoted detail is not repeated in the rationale",()=>{
  const decision={id:"site",kind:"attachment-locants",explanation:{es:"N1 se une al metilo.",en:"N1 bonds to methyl."},
    why:{es:"El localizador indica el extremo parental.",en:"The locant identifies the parent end."},dependsOn:[]};
  const [step]=renderPedagogicalDecisionPlan([decision],[{id:"s",title:{es:"Sitio",en:"Site"},
    decisionIds:["site"],detailDecisionIds:["site"],componentIds:[]}],"es");
  assert.equal(step.explanation,"N1 se une al metilo.");
  assert.match(step.advancedExplanation,/N1 se une al metilo/);
  assert.equal(displayedRationale(step.explanation,step.advancedExplanation),"El localizador indica el extremo parental.");
});
