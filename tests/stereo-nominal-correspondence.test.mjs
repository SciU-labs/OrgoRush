import assert from "node:assert/strict";
import {after,before,test} from "node:test";
import {moleculeFromSmiles} from "../app/openchemlib-adapter.ts";
import {loadExerciseChemistry} from "./helpers/exercise-chemistry.mjs";

let chemistry;
before(async()=>{chemistry=await loadExerciseChemistry();});
after(async()=>{await chemistry?.close();});

test("unlocanted alkene descriptor requires one verified bond and the identical local name",()=>{
  const graph=moleculeFromSmiles("C/C=C(C)/C(=O)O").molecule;
  const analysis=chemistry.engine.analyzeMolecule(graph);
  const compatible=chemistry.engine.compatibleUnlocantedAlkeneName;
  const local="ácido (2E)-2-metilbut-2-enoico";
  assert.equal(compatible(graph,analysis,"ácido (E)-2-metilbut-2-enoico",local),true);
  assert.equal(compatible(graph,analysis,"(E)-2-methylbut-2-enoic acid","(2E)-2-methylbut-2-enoic acid"),true);
  assert.equal(compatible(graph,analysis,"ácido (Z)-2-metilbut-2-enoico",local),false);
  assert.equal(compatible(graph,analysis,"ácido (E)-3-metilbut-2-enoico",local),false);
  assert.equal(compatible(graph,analysis,"ácido (E)-2-metilbut-3-enoico",local),false);
  assert.equal(compatible(graph,analysis,"ácido (E)-2-metilbut-2-enoico","ácido (3E)-2-metilbut-2-enoico"),false);
  const wrongMap={...analysis,numberedAtoms:new Map([...analysis.numberedAtoms].map(([id,n])=>[id,10-n]))};
  assert.equal(compatible(graph,wrongMap,"ácido (E)-2-metilbut-2-enoico",local),false);
  const unspecified=moleculeFromSmiles("CC=C(C)C(=O)O").molecule;
  assert.equal(compatible(unspecified,chemistry.engine.analyzeMolecule(unspecified),"ácido (E)-2-metilbut-2-enoico",local),false);
  const diene=moleculeFromSmiles("C/C=C/CC=CC").molecule;
  assert.equal(compatible(diene,chemistry.engine.analyzeMolecule(diene),"(E)-hepta-2,5-dieno","(2E)-hepta-2,5-dieno"),false);
  const alkene=moleculeFromSmiles("C/C=C/C").molecule;
  assert.equal(compatible(alkene,chemistry.engine.analyzeMolecule(alkene),"(E)-but-2-eno","(2E)-but-2-eno"),true);
});
