import assert from "node:assert/strict";
import test from "node:test";
import { attachedCarbonTopology } from "../app/attached-carbon-topology.ts";
import { heteroatomEvidence } from "../app/heteroatom-pedagogy.ts";
import { deriveStructuralComponents } from "../app/structural-derivation.ts";
import { projectNameConstruction } from "../app/name-centered-reasoning.ts";
import { moleculeFromSmiles } from "../app/openchemlib-adapter.ts";
import { translateSpanishIupacForDisplay } from "../app/iupac-name-normalization.ts";
import { reconcileSystematicName } from "../app/validated-name-derivation.ts";

function parse(smiles) {
  const result = moleculeFromSmiles(smiles);
  assert.ok(result.ok, smiles);
  return result.molecule;
}

function reorder(graph) {
  const id = n => 1000 - n;
  return {
    atoms: graph.atoms.map(a => ({ ...a, id:id(a.id) })).reverse(),
    bonds: graph.bonds.map(([a,b,...rest]) => [id(b),id(a),...rest]).reverse(),
    rings: graph.rings?.map(r => ({ ...r, atomIds:r.atomIds.map(id) })),
  };
}

test("terminal attachment, bond order and cycles constrain a carbon-count stem", () => {
  for (const linker of ["O","N"]) {
    const chains = Array.from({length:7}, (_,i) => ["C".repeat(i+1),true,false,true]);
    for (const [tail,linear,phenyl,singleBoundary] of [...chains,
      ["C(C)C",false,false,true], ["CC(C)C",false,false,true], ["C=C",false,false,true],
      ["CC#C",false,false,true], ["C1CCCCC1",false,false,true], ["C1CCCC1",false,false,true],
      ["c1ccccc1",false,true,true], ["C1=CC=CC=C1",false,true,true], ["Cc1ccccc1",false,false,true],
      ["CCO",true,false,false], ["C1CCOCC1",false,false,false], ["c1ccccc1F",false,true,false],
    ]) {
      const graph = parse(linker+tail);
      const atom = graph.atoms.find(a => a.element === linker);
      const edge = graph.bonds.find(([a,b]) => a === atom.id || b === atom.id);
      const root = edge[0] === atom.id ? edge[1] : edge[0];
      const branch = attachedCarbonTopology(graph, root);
      assert.deepEqual([branch.linearAlkyl,branch.phenyl,branch.attachedOnlyTo(atom.id)],
        [linear,phenyl,singleBoundary], linker+tail);
      if (linear && singleBoundary) assert.equal(branch.ids.size,tail.length);
    }
  }
});

test("composite groups consume only their own heteroatoms under graph permutation", () => {
  for (const [smiles,expected] of [
    ["CC(=O)O","carboxyl"], ["CC(=O)OCCO","ester hydroxyl"], ["CC(=O)NCCN","amide amine"],
    ["COc1ccc(O)cc1","ether phenolic-hydroxyl"], ["OCCOc1ccccc1","ether hydroxyl"],
    ["OCCc1ccc(O)cc1","hydroxyl phenolic-hydroxyl"], ["OCC(O)CO","hydroxyl hydroxyl hydroxyl"],
    ["O=CCC(=O)C","carbonyl carbonyl"], ["NCC(=O)O","amine carboxyl"],
    ["CC(=O)OC(=O)C","carbonyl carbonyl"], ["CC(=O)OO","carbonyl"],
    ["CCN=C",""], ["CNC(=O)OC","carbonyl"], ["CC(=O)Cl","carbonyl halogen"],
  ]) {
    const original = parse(smiles);
    for (const graph of [original,reorder(original)]) {
      const roles = heteroatomEvidence(graph);
      assert.equal(roles.map(r=>r.role).sort().join(" "),expected,smiles);
      const edges = graph.bonds.map(([a,b])=>[a,b].sort().join(":"));
      for (const role of roles) {
        assert.ok(role.atomIds.every(id=>graph.atoms.some(a=>a.id===id)));
        assert.ok(role.bondIds.every(edge=>edges.includes([...edge].sort().join(":"))));
      }
      const components = deriveStructuralComponents(graph,"unverified").components;
      for (const [kind,role] of [["ester","ester"],["ether linkage","ether"],["amine fragment","amine"],
        ["carboxylicAcid","carboxyl"]]) {
        const expectedGroups = roles.filter(r=>r.role===role);
        const actual = components.filter(c=>c.kind===kind);
        assert.equal(actual.length,expectedGroups.length,smiles+" "+kind);
        for (const item of actual) assert.ok(expectedGroups.some(r=>r.atomIds.length===item.atomIds.length
          && r.atomIds.every(id=>item.atomIds.includes(id))),smiles+" "+kind);
      }
    }
  }
});

test("English organyl morphemes work in isolation and across different acid portions", () => {
  for (const [es,en] of [["fenilo","phenyl"],["bencilo","benzyl"],["hexilo","hexyl"]]) {
    assert.equal(translateSpanishIupacForDisplay(es),en);
    for (const [acid,translated] of [["benzoato","benzoate"],["propanoato","propanoate"]])
      assert.equal(translateSpanishIupacForDisplay(acid+" de "+es),en+" "+translated);
  }
});

test("validated components reject changes of attachment, parent, and saturation", () => {
  for (const [name,smiles,conflicts] of [
    ["ethyl benzoate",["CCOC(=O)c1ccccc1","O=C(OCC)C1=CC=CC=C1"],["C=COC(=O)c1ccccc1","CC(=O)Oc1ccccc1"]],
    ["phenol",["Oc1ccccc1","C1=CC=C(C=C1)O"],["COc1ccccc1","OC1CCCCC1","OCc1ccccc1"]],
  ]) {
    for (const source of smiles) {
      const graph = parse(source);
      const proof = reconcileSystematicName(graph,name);
      assert.equal(proof?.status,"FULL",source);
      for (const component of proof.components) {
        assert.ok(component.atomIds.every(id=>graph.atoms.some(a=>a.id===id)));
        for (const [a,b] of component.bondIds) assert.ok(graph.bonds.some(([x,y])=>a===x&&b===y||a===y&&b===x));
      }
    }
    for (const source of conflicts) assert.equal(reconcileSystematicName(parse(source),name),null,source);
  }
});

test("numbering follows semantic dependencies independently of titles, language and producer IDs", () => {
  for (const language of ["es","en"]) for (const [smiles,name] of [["CCCC","butane"],["CCO","ethanol"],["CCC#C","but-1-yne"]]) {
    const step = {number:"arbitrary",semanticRole:"numbering",decisionIds:["orientation"],
      title:"Details",source:"local",explanation:"",fragmentTargets:{},componentIds:[]};
    const project = (decisions,extra={})=>projectNameConstruction({graph:parse(smiles),name,language,
      steps:[{...step,...extra}],links:[],decisions,allowEster:false}).steps[0].purpose;
    assert.equal(project([]),"chemical-evidence");
    assert.equal(project([],{explainsOmittedLocant:true}),"naming-decision");
    assert.equal(project([{kind:"absolute-stereochemistry",nameFragments:[],dependsOn:["orientation"]}]),"naming-decision");
    assert.equal(project([{kind:"unsaturation",nameFragments:["1-yne"],dependsOn:["orientation"]}]),"naming-decision");
  }
});
