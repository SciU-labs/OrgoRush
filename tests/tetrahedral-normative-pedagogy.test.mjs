import test from "node:test";
import assert from "node:assert/strict";
import { moleculeFromSmiles } from "../app/openchemlib-adapter.ts";
import { deriveStructuralComponents } from "../app/structural-derivation.ts";
import { addTetrahedralStereoEvidence, buildStructuralPriorityReasoning, buildValidatedPriorityReasoning } from "../app/reasoning-derivation-adapter.ts";
import { presentValidatedSystematicName, reconcileSystematicName } from "../app/validated-name-derivation.ts";
import { reasoningFragmentId } from "../app/reasoning-visual-targets.ts";

const profile = "blue-book-2013";
function graph(smiles) {
  const parsed = moleculeFromSmiles(smiles);
  assert.ok(parsed.ok,smiles);
  return parsed.molecule;
}
function stereoStep(steps) {
  const matches = steps.filter(step => step.semanticRole === "stereo");
  assert.equal(matches.length,1);
  return matches[0];
}
function checkTargets(step, structure, center, rankedRoots) {
  const fragments = [step.fragments,...step.fragments.additionalFragments];
  for (const [rank,root] of rankedRoots.entries()) {
    const fragment = fragments.find(part => part.semanticId === `stereo-ligand:${center}:${rank+1}`);
    const target = step.fragmentTargets[reasoningFragmentId(step.number,fragment)];
    assert.deepEqual(target.atomIds,fragment.atomIds);
    assert.deepEqual(target.bondIds,fragment.bondIds);
    assert.ok(target.atomIds.includes(root));
    assert.ok(target.bondIds.some(([a,b]) => a===root&&b===center || a===center&&b===root));
    assert.ok(target.bondIds.every(([a,b]) => structure.bonds.some(([x,y]) => a===x&&b===y || a===y&&b===x)));
  }
  assert.ok(!fragments.some(part => part.semanticId === `stereo-ligand:${center}:4`),"implicit H has no visual target");
}

for (const [smiles,configuration] of [["CCC(C)O","unspecified"],["CC[C@H](C)O","S"],["CC[C@@H](C)O","R"]]) {
  test(`local tetrahedral explanation checks both CIP spheres for ${configuration}`, () => {
    const structure = graph(smiles);
    for (const language of ["es","en"]) {
      const steps = [{ number:"06", title:"Existing", semanticRole:"stereo", explanation:"old", source:"local", componentIds:[],fragmentTargets:{} }];
      addTetrahedralStereoEvidence({ steps, graph: structure, numberedAtoms: new Map([[3,2]]), language, profile, source:"local" });
      const step = stereoStep(steps), [decision] = step.tetrahedralDecisions;
      assert.equal(step.number,"06");
      assert.deepEqual(decision.locants,[2]);
      assert.equal(decision.result,configuration);
      assert.match(decision.explanation[language],/C2.*1 .* > 2 .* > 3 .* > 4 /);
      assert.match(decision.why[language],/\[C, H, H\].*\[H, H, H\]/);
      assert.match(decision.rule,configuration==="unspecified"?/P-91\.2\.1\.2\.1/:/P-92\.1\.2\.1\.1/);
      assert.match(step.explanation,configuration==="R"? /\b(?:clockwise|horario)\b/:
        configuration==="S"? /(?:counterclockwise|antihorario)/ : /(?:unspecified|sin especificar)/);
      assert.equal((step.advancedExplanation.match(/P-92\.2\.1\b/g)??[]).length,1);
      checkTargets(step,structure,3,[5,2,4]);
    }
  });
}

test("FULL and PARTIAL fluoxetine use second-sphere carbon evidence before the more distant nitrogen", () => {
  const g = graph("CNCCC(c1ccccc1)Oc1ccc(cc1)C(F)(F)F");
  const proof = reconcileSystematicName(g,"N-methyl-3-phenyl-3-[4-(trifluoromethyl)phenoxy]propan-1-amine");
  assert.equal(proof.status,"FULL");
  const structural = deriveStructuralComponents(g,"unverified");
  assert.equal(structural.status,"PARTIAL");
  for (const language of ["es","en"]) {
    for (const model of [
      buildValidatedPriorityReasoning({ derivation: proof, graph:g, language, activeName:presentValidatedSystematicName(proof,language).name, profile }),
      buildStructuralPriorityReasoning({ derivation:structural, graph:g, language, profile }),
    ]) {
      const step = stereoStep(model.steps),[decision] = step.tetrahedralDecisions;
      assert.equal(decision.result,"unspecified");
      assert.match(decision.why[language],/\[C, C, C\].*\[C, H, H\]/);
      checkTargets(step,g,5,[12,6,4]);
    }
  }
  assert.equal(structural.status,"PARTIAL");
});

test("second-sphere oxygen breaks the tie in butane-1,2-diol", () => {
  const g=graph("CC[C@H](CO)O"), steps=[];
  addTetrahedralStereoEvidence({steps, graph:g, language:"en", profile, source:"local"});
  const step=stereoStep(steps),[decision]=step.tetrahedralDecisions;
  assert.equal(decision.result,"R");
  assert.match(decision.why.en,/\[O, H, H\].*\[C, H, H\].*oxygen outranks carbon/);
  checkTargets(step,g,3,[6,4,2]);
});

test("priority 4 need not be hydrogen", () => {
  const g=graph("C[C@](F)(Cl)Br"), steps=[];
  addTetrahedralStereoEvidence({steps, graph:g, language:"en", profile, source:"local"});
  const step=stereoStep(steps),[decision]=step.tetrahedralDecisions;
  assert.equal(decision.result,"S");
  assert.match(decision.explanation.en,/4 –CH₃.*priority 4 pointing away/);
});

test("identical groups and the legacy profile do not receive a 2013 decision", () => {
  for (const [smiles,activeProfile] of [["CCC(CC)O",profile],["CCC(C)O","iupac-1979-legacy"]]){
    const steps=[];
    addTetrahedralStereoEvidence({steps,graph:graph(smiles),language:"en",profile:activeProfile,source:"local"});
    assert.deepEqual(steps,[]);
  }
});

test("a stereogenic center with an unresolved comparison has no normative CIP ranking",()=>{
  const resolvedSteps=[];
  addTetrahedralStereoEvidence({steps:resolvedSteps,graph:graph("CCC(O)CCCl"),language:"en",profile,source:"local"});
  const resolved=stereoStep(resolvedSteps);
  assert.equal(resolved.tetrahedralDecisions[0].result,"unspecified");
  assert.match(resolved.tetrahedralDecisions[0].why.en,/sphere 3.*Cl outranks H/);
  checkTargets(resolved,graph("CCC(O)CCCl"),3,[4,5,2]);

  const structure=graph("OC(C1CC1)C(C)C"),steps=[];
  addTetrahedralStereoEvidence({steps,graph:structure,language:"en",profile,source:"local"});
  const step=stereoStep(steps);
  assert.match(step.explanation,/stereogenic.*unspecified.*does not establish a complete CIP priority explanation/);
  assert.equal(step.tetrahedralDecisions,undefined);
  assert.equal(step.advancedExplanation,undefined);
  assert.equal(step.fragments.structuralReference,"stereogenic-center");
  assert.deepEqual(step.fragments.additionalFragments,[]);
});
