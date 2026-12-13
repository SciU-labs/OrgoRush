import assert from "node:assert/strict";
import { test } from "node:test";
import { moleculeFromSmiles } from "../app/openchemlib-adapter.ts";
import { deriveStructuralComponents, mapStructuralRegions, remapStructuralDerivation, structuralVisualTargets } from "../app/structural-derivation.ts";
import { buildStructuralPriorityReasoning } from "../app/reasoning-derivation-adapter.ts";
import { reasoningFragmentId } from "../app/reasoning-visual-targets.ts";

const graph = smiles => { const built = moleculeFromSmiles(smiles); assert.equal(built.ok, true, built.error); return built.molecule; };
const sorted = xs => [...xs].sort((a, b) => a - b);
test("adenine retains PARTIAL graph evidence and exact bilingual visual regions", () => {
  // Fixed atom order and expectations from published base e69fdeb.
  const molecule=graph("Nc1ncnc2[nH]cnc12"),before=structuredClone(molecule);
  const expected=[
    ["graph:ringSystem:2,3,4,5,6,7,8,9,10",[2,3,4,5,6,7,8,9,10],[[2,3],[3,4],[4,5],[5,6],[6,7],[7,8],[8,9],[9,10],[2,10],[6,10]]],
    ["graph:amine fragment:1,2",[1,2],[[1,2]]],
    ["graph:amine fragment:6,7,8",[6,7,8],[[6,7],[7,8]]],
  ];
  const edge=([a,b])=>[a,b].sort((x,y)=>x-y).join(":");
  for(const [language,name] of [["es","adenina"],["en","adenine"]]){
    const derivation=deriveStructuralComponents(molecule,name),snapshot=structuredClone(derivation);
    assert.equal(derivation.status,"PARTIAL");
    const targets=structuralVisualTargets(derivation);
    const reasoning=buildStructuralPriorityReasoning({derivation,language});
    assert.deepEqual(reasoning.steps.map(step=>step.componentKind),["amine fragment","ringSystem"]);
    for(const [id,atoms,bonds] of expected){
      assert.deepEqual(sorted(targets[id].atomIds),atoms,id);
      assert.deepEqual(targets[id].bondIds.map(edge).sort(),bonds.map(edge).sort(),id);
      assert.deepEqual(targets[id].locants,[],`${id}: no unsupported parent numbering`);
      assert.ok(reasoning.steps.some(step=>step.componentIds.includes(id)),`${id}: represented in reasoning`);
    }
    assert.deepEqual(derivation,snapshot);
    assert.deepEqual(molecule,before);
  }
});
test("different connected nitrogen regions get distinguishable bilingual controls without merging targets", () => {
  for (const smiles of ["CCN(CC)CC(=O)Nc1c(C)cccc1C", "CCN(CC)CC(=O)NCC"]) {
    const molecule = graph(smiles), model = deriveStructuralComponents(molecule, "unverified");
    for (const language of ["es", "en"]) {
      const step = buildStructuralPriorityReasoning({ derivation: model, language }).steps.find(item => item.componentKind === "connected fragment");
      if (!step) continue;
      const fragments = [step.fragments, ...(step.fragments.additionalFragments ?? [])];
      assert.equal(new Set(fragments.map(item => item.text)).size, fragments.length, `${smiles} ${language}`);
      for (const fragment of fragments) {
        const target = step.fragmentTargets[reasoningFragmentId(step.number, fragment)];
        assert.deepEqual(sorted(target.atomIds), sorted(fragment.atomIds));
        assert.ok(target.atomIds.every(id => molecule.atoms.some(atom => atom.id === id)));
      }
    }
  }
});
// Reference connectivity: PubChem CID 3672, 1983, 2244; atom IDs are
// explicitly frozen for these SMILES, independently of component discovery.
const cases = [
  ["ibuprofen", "CC(C)Cc1ccc(cc1)C(C)C(=O)O", [["carboxylicAcid", [13,14,15]], ["ringSystem", [5,6,7,8,9,10]]]],
  ["paracetamol", "CC(=O)Nc1ccc(O)cc1", [["amide", [2,3,4]], ["hydroxyl", [8,9]], ["ringSystem", [5,6,7,8,10,11]]]],
  ["aspirin", "CC(=O)Oc1ccccc1C(=O)O", [["ester", [2,3,4]], ["carboxylicAcid", [11,12,13]], ["ringSystem", [5,6,7,8,9,10]]]],
];
for (const [name, smiles, expected] of cases) test(`${name}: exact structural regions, edges and permutation`, () => {
  const molecule = graph(smiles), before = structuredClone(molecule), model = deriveStructuralComponents(molecule, name);
  assert.equal(model.status, "PARTIAL");
  const originalKinds = new Set(expected.map(([kind]) => kind));
  const originalComponents = model.components.filter(component => originalKinds.has(component.kind));
  assert.deepEqual(originalComponents.map(c => [c.kind, sorted(c.atomIds)]), expected);
  assert.ok(model.components.some(component => component.kind === "candidate carbon skeleton"));
  assert.ok(model.components.some(component => component.kind === "connected fragment"));
  const ids = new Map(molecule.atoms.map(a => [a.id, a.id * 17 + 100]));
  const permuted = { atoms: molecule.atoms.map(a => ({ ...a, id: ids.get(a.id) })).reverse(),
    bonds: molecule.bonds.map(([a,b,o]) => [ids.get(b),ids.get(a),o]).reverse() };
  const mapping = mapStructuralRegions(molecule, permuted, originalComponents.map(c => c.atomIds));
  assert.ok(mapping);
  const remapped = remapStructuralDerivation(model, molecule, permuted);
  assert.ok(remapped);
  const highlights = structuralVisualTargets(remapped);
  for (const c of remapped.components) {
    assert.deepEqual(highlights[c.id].atomIds, c.atomIds);
    assert.deepEqual(highlights[c.id].bondIds, c.bondIds);
  }
  for (const c of originalComponents) {
    assert.deepEqual(sorted(c.atomIds.map(id => mapping.get(id))), sorted(c.atomIds.map(id => ids.get(id))));
    assert.deepEqual(c.bondIds.map(([a,b]) => sorted([a,b])).sort(), molecule.bonds
      .filter(([a,b]) => c.atomIds.includes(a) && c.atomIds.includes(b)).map(([a,b]) => sorted([a,b])).sort());
  }
  const other = deriveStructuralComponents(permuted, name);
  for (const c of originalComponents) assert.ok(other.components.some(d => d.kind === c.kind
    && JSON.stringify(sorted(d.atomIds)) === JSON.stringify(sorted(c.atomIds.map(id => ids.get(id))))));
  const addedKinds = new Set(["candidate carbon skeleton", "connected fragment"]);
  const signatures = derivation => derivation.components.filter(c => addedKinds.has(c.kind))
    .map(c => `${c.kind}:${sorted(c.atomIds).join(",")}`).sort();
  const expectedAdded = model.components.filter(c => addedKinds.has(c.kind))
    .map(c => `${c.kind}:${sorted(c.atomIds.map(id => mapping.get(id))).join(",")}`).sort();
  assert.deepEqual(signatures(other), expectedAdded, `${name}: new graph regions map under ID permutation`);
  assert.deepEqual(molecule, before, `${name}: structural analysis does not mutate the graph`);
});
test("open and cyclic carbohydrate forms differ without invented stereo", () => {
  const open = deriveStructuralComponents(graph("O=CC(O)C(O)C(O)C(O)CO"), "glucose, open connectivity; stereo unspecified");
  const cyclic = deriveStructuralComponents(graph("OCC1OC(O)C(O)C(O)C1O"), "cyclic hexose; anomer unspecified");
  assert.equal(open.components.filter(c => c.kind === "hydroxyl").length, 5);
  assert.equal(open.components.filter(c => c.kind === "carbonyl").length, 1);
  assert.equal(cyclic.components.filter(c => c.kind === "ringSystem").length, 1);
  assert.equal(cyclic.components.filter(c => c.kind === "carbonyl").length, 0);
  assert.equal([...open.components,...cyclic.components].filter(c => c.kind === "stereo").length, 0);
});
test("ambiguous fragment correspondence and stereo changes fail closed", () => {
  const ethane = graph("CC");
  assert.equal(mapStructuralRegions(ethane, ethane, [[1]]), null);
  assert.ok(mapStructuralRegions(ethane, ethane, [[1,2]]));
  assert.equal(mapStructuralRegions(graph("C[C@H](O)C(=O)O"), graph("C[C@@H](O)C(=O)O"), []), null);
  assert.equal(mapStructuralRegions(graph("CCO"), graph("COC"), []), null);
});
test("ethane yields an unverified two-carbon candidate, while insufficient and invalid graphs stay unsupported", () => {
  const ethane = graph("CC"), before = structuredClone(ethane);
  const partial = deriveStructuralComponents(ethane, "ibuprofen");
  assert.equal(partial.status, "PARTIAL");
  assert.equal(partial.name.text, "ibuprofen");
  assert.equal(partial.name.classification, "unverified");
  assert.notEqual(partial.status, "FULL", "an arbitrary external name cannot promote graph evidence to FULL");
  const candidate = partial.components.find(component => component.kind === "candidate carbon skeleton");
  assert.ok(candidate);
  assert.equal(candidate.atomIds.length, 2);
  assert.ok(candidate.atomIds.every(id => ethane.atoms.find(atom => atom.id === id)?.element === "C"));
  assert.deepEqual(candidate.numbering, undefined, "an unverified name receives no IUPAC localizers");
  assert.match(candidate.evidence, /candidate only|candidate carbon path/i);
  assert.deepEqual(ethane, before);
  assert.equal(deriveStructuralComponents(graph("C"), "unrecognized name").status, "UNSUPPORTED",
    "a valid graph with no supported region remains unsupported");
  assert.equal(deriveStructuralComponents({ atoms: [], bonds: [[1,2]] }, "aspirin").status, "UNSUPPORTED");
});

test("candidate carbon paths and connected fragments are graph-backed, acyclic, and not IUPAC selections", () => {
  const molecule = graph("CCCCCCCC(=O)Nc1ccc(O)cc1"), before = structuredClone(molecule);
  const model = deriveStructuralComponents(molecule, "external-source-label");
  assert.equal(model.status, "PARTIAL");
  assert.equal(model.name.classification, "unverified");
  const ringAtoms = new Set(model.components.filter(component => component.kind === "ringSystem").flatMap(component => component.atomIds));
  const candidate = model.components.find(component => component.kind === "candidate carbon skeleton");
  assert.ok(candidate);
  assert.ok(candidate.atomIds.every(id => molecule.atoms.some(atom => atom.id === id && (atom.element ?? "C") === "C")));
  assert.ok(candidate.atomIds.every(id => !ringAtoms.has(id)), "an acyclic candidate excludes ring atoms");
  assert.equal(candidate.bondIds.length, candidate.atomIds.length - 1, "candidate bonds form one path without a cycle");
  for (let index = 1; index < candidate.atomIds.length; index += 1) {
    const a = candidate.atomIds[index - 1], b = candidate.atomIds[index];
    assert.ok(candidate.bondIds.some(([x, y]) => x === a && y === b || x === b && y === a));
    assert.ok(molecule.bonds.some(([x, y]) => x === a && y === b || x === b && y === a));
  }
  assert.equal(candidate.numbering, undefined);
  assert.match(candidate.evidence, /candidate only|candidate path/i);
  assert.doesNotMatch(candidate.evidence, /selected IUPAC parent|is the IUPAC parent/i);

  const fragments = model.components.filter(component => component.kind === "connected fragment");
  assert.ok(fragments.length > 0);
  const atomIds = new Set(molecule.atoms.map(atom => atom.id));
  const elementCounts = new Map(molecule.atoms.map(atom => [atom.id, atom.element ?? "C"]));
  const candidateIds = new Set(candidate.atomIds);
  const retainedHeteroatoms = new Set(model.components.flatMap(component => component.atomIds)
    .filter(id => elementCounts.get(id) !== "C"));
  const expectedHeteroatoms = molecule.atoms.filter(atom => (atom.element ?? "C") !== "C").map(atom => atom.id);
  assert.deepEqual(sorted([...retainedHeteroatoms]), sorted(expectedHeteroatoms),
    "connected fragments preserve every heteroatom outside the carbon-only candidate path");
  for (const fragment of fragments) {
    assert.ok(fragment.atomIds.every(id => atomIds.has(id)));
    const region = new Set(fragment.atomIds), pending = [fragment.atomIds[0]], reached = new Set();
    while (pending.length) {
      const id = pending.pop();
      if (reached.has(id)) continue;
      reached.add(id);
      for (const [a, b] of molecule.bonds) if (a === id && region.has(b)) pending.push(b);
        else if (b === id && region.has(a)) pending.push(a);
    }
    assert.deepEqual(sorted(reached), sorted(fragment.atomIds), "fragment atoms form one connected region");
    assert.equal(fragment.numbering, undefined, "a structural fragment is not assigned IUPAC locants");
    assert.ok(fragment.bondIds.every(([a, b]) => molecule.bonds.some(([x, y]) => x === a && y === b || x === b && y === a)));
    const joins = fragment.bondIds.filter(([a, b]) => candidateIds.has(a) !== candidateIds.has(b));
    assert.ok(joins.length > 0 && joins.every(([a, b]) =>
      (candidateIds.has(a) && region.has(b) || candidateIds.has(b) && region.has(a))
      && molecule.bonds.some(([x, y]) => x === a && y === b || x === b && y === a)),
    "declared attachment edges join this fragment to the candidate path in the graph");
    assert.doesNotMatch(fragment.kind, /substituent/i, "structural fragments are not validated IUPAC substituents");
    assert.match(fragment.evidence, /name locant|localizador del nombre/i);
  }
  assert.deepEqual(molecule, before, "partial structural recognition is read-only");

  const ids = new Map(molecule.atoms.map(atom => [atom.id, atom.id * 29 + 500]));
  const permuted = { atoms: molecule.atoms.map(atom => ({ ...atom, id: ids.get(atom.id) })).reverse(),
    bonds: molecule.bonds.map(([a, b, order]) => [ids.get(b), ids.get(a), order]).reverse() };
  const remapped = remapStructuralDerivation(model, molecule, permuted);
  assert.ok(remapped, "candidate and fragment correspondences survive atom-ID permutation");
  const mappedRegions = components => components.filter(component => component.kind === "candidate carbon skeleton" || component.kind === "connected fragment")
    .map(component => `${component.kind}:${sorted(component.atomIds).join(",")}`).sort();
  assert.deepEqual(mappedRegions(remapped.components), model.components
    .filter(component => component.kind === "candidate carbon skeleton" || component.kind === "connected fragment")
    .map(component => `${component.kind}:${sorted(component.atomIds.map(id => ids.get(id))).join(",")}`).sort());
});
test("fused heterocycle import is separate from a partial caffeine derivation", () => {
  const molecule=graph("Cn1c(=O)c2c(ncn2C)n(C)c1=O");
  const model=deriveStructuralComponents(molecule,"caffeine");
  assert.equal(model.status,"PARTIAL");
  assert.equal(model.components.filter(c=>c.kind==='ringSystem').length,1);
  assert.equal(model.components.filter(c=>c.kind==='N-bound methyl').length,3);
});

test("ring reasoning distinguishes aromaticity, individual rings and external connections", () => {
  const examples = [
    ["benzene", "c1ccccc1", 1, /aromaticity/],
    ["toluene", "Cc1ccccc1", 1, /C–C/],
    ["phenol", "Oc1ccccc1", 1, /C–O/],
    ["anisole", "COc1ccccc1", 1, /aromaticity/],
    ["biphenyl", "c1ccccc1-c1ccccc1", 2, /C–C/],
    ["fluoxetine", "CNCCC(c1ccccc1)Oc1ccc(cc1)C(F)(F)F", 2, /O/],
    ["cyclohexane", "C1CCCCC1", 1, /does not classify this ring as aromatic/],
    ["pyridine", "c1ccncc1", 1, /C\/N/],
    ["naphthalene", "c1ccc2ccccc2c1", 1, /2 independent cycles/],
  ];
  for (const [label, smiles, count, evidence] of examples) {
    const molecule = graph(smiles), model = deriveStructuralComponents(molecule, `${label} name is not reconciled`);
    const rings = model.components.filter(component => component.kind === "ringSystem");
    assert.equal(rings.length, count, `${label}: ring systems are counted by ring-edge connectivity`);
    for (const ring of rings) {
      assert.ok(ring.atomIds.length > 0);
      assert.ok(ring.bondIds.every(([a,b]) => ring.atomIds.includes(a) && ring.atomIds.includes(b)));
      assert.match(ring.evidence, evidence, `${label}: chemistry is described from the graph`);
    }
    const priorities = ["es", "en"].map(language => buildStructuralPriorityReasoning({ derivation: model, language }));
    for (const reasoning of priorities) {
      const ringStep = reasoning.steps.find(step => step.componentKind === "ringSystem");
      assert.ok(ringStep);
      const controls = [ringStep.fragments, ...(ringStep.fragments?.additionalFragments ?? [])];
      assert.equal(controls.length, count, `${label}: each ring has an independent control`);
      assert.equal(new Set(controls.map(control => control.text)).size, count, `${label}: ring controls are distinguishable`);
      const expectedRingAtoms = new Set(rings.flatMap(ring => ring.atomIds));
      assert.deepEqual(new Set(ringStep.target.atomIds), expectedRingAtoms, `${label}: the step control selects all rings together`);
      assert.deepEqual(new Set(ringStep.target.bondIds.map(([a,b]) => [a,b].sort((x,y)=>x-y).join(":"))),
        new Set(rings.flatMap(ring => ring.bondIds).map(([a,b]) => [a,b].sort((x,y)=>x-y).join(":"))));
      for (const control of controls) {
        const target = ringStep.fragmentTargets[JSON.stringify([ringStep.number, control.kind, control.start ?? null, control.text, control.semanticId ?? null])];
        assert.ok(target);
        const component = model.components.find(item => item.id === control.semanticId);
        assert.deepEqual(new Set(target.atomIds), new Set(component.atomIds));
        assert.deepEqual(new Set(target.bondIds.map(([a,b]) => [a,b].sort((x,y)=>x-y).join(":"))),
          new Set(component.bondIds.map(([a,b]) => [a,b].sort((x,y)=>x-y).join(":"))));
      }
    }
  }
});

test("fluoxetine exposes independent ring, phenoxy and para-CF3 graph selections bilingually", () => {
  const molecule = graph("CNCCC(c1ccccc1)Oc1ccc(cc1)C(F)(F)F");
  const derivation = deriveStructuralComponents(molecule, "N-methyl-3-phenyl-3-[4-(trifluoromethyl)phenoxy]propan-1-amine");
  assert.equal(derivation.status, "PARTIAL");
  const rings = derivation.components.filter(component => component.kind === "ringSystem");
  const phenoxy = derivation.components.find(component => component.kind === "phenoxy fragment");
  const substituted = derivation.components.find(component => component.kind === "substituted phenoxy fragment");
  const trifluoromethyl = derivation.components.find(component => component.kind === "trifluoromethyl group");
  const amine = derivation.components.find(component => component.kind === "amine fragment");
  const candidate = derivation.components.find(component => component.kind === "candidate carbon skeleton");
  const connections = derivation.components.filter(component => component.kind === "fragment connection");
  assert.equal(rings.length, 2);
  assert.ok(phenoxy);
  assert.ok(substituted);
  assert.ok(trifluoromethyl);
  assert.ok(amine);
  assert.equal(candidate.atomIds.length, 3);
  assert.equal(connections.length, 3);
  assert.equal(derivation.components.filter(component => component.kind === "connected fragment").length, 0,
    "recognized rings, amine and CF3 motifs replace redundant generic regions");
  assert.equal(phenoxy.atomIds.length, 7);
  assert.equal(substituted.atomIds.length, 11);
  assert.equal(trifluoromethyl.atomIds.length, 4);
  assert.match(amine.displayLabel, /Secondary amine/);
  assert.match(candidate.evidence, /3-carbon alkane skeleton/);
  assert.match(phenoxy.evidence, /ether oxygen/);
  assert.match(substituted.evidence, /para relationship/);
  assert.ok(!derivation.name.preferred, "fragment labels do not verify or promote the complete name");
  const visual = structuralVisualTargets(derivation);
  for (const component of [...rings, phenoxy, substituted]) {
    assert.deepEqual(new Set(visual[component.id].atomIds), new Set(component.atomIds));
    assert.deepEqual(new Set(visual[component.id].bondIds.map(([a,b]) => [a,b].sort((x,y)=>x-y).join(":"))),
      new Set(component.bondIds.map(([a,b]) => [a,b].sort((x,y)=>x-y).join(":"))));
  }
  const expectedLabels = [
    ["Ring 1: Benzene ring · external bonds C–C", "Anillo 1: Anillo bencénico · enlaces externos C–C"],
    ["Ring 2: Benzene ring · external bonds C–C, C–O", "Anillo 2: Anillo bencénico · enlaces externos C–C, C–O"],
    ["Ring 2: Phenoxy group", "Anillo 2: Grupo fenoxi"],
    ["Ring 2: 4-(trifluoromethyl)phenoxy", "Anillo 2: 4-(trifluorometil)fenoxi"],
  ];
  for (const [language,index] of [["en",0],["es",1]]) {
    const reasoning = buildStructuralPriorityReasoning({ derivation, language });
    const ringStep = reasoning.steps.find(step => step.componentKind === "ringSystem");
    const ringControls = [ringStep.fragments, ...(ringStep.fragments.additionalFragments ?? [])];
    assert.deepEqual(ringControls.map(fragment => fragment.text).sort(), expectedLabels.slice(0,2).map(pair=>pair[index]).sort());
    const phenoxyStep = reasoning.steps.find(step => step.componentKind === "phenoxy fragment");
    const substitutedStep = reasoning.steps.find(step => step.componentKind === "substituted phenoxy fragment");
    assert.equal(phenoxyStep.fragments.text, expectedLabels[2][index]);
    assert.equal(substitutedStep.fragments.text, expectedLabels[3][index]);
    assert.match(ringStep.explanation, /C–C|C-C/);
    assert.match(ringStep.explanation, /O/);
  }
});

test("local aromatic substituent names and locants use exact graph regions without reconciling the whole name", () => {
  const fluoxetine = graph("CNCCC(c1ccccc1)Oc1ccc(cc1)C(F)(F)F");
  const model = deriveStructuralComponents(fluoxetine, "deliberately unrelated displayed label");
  assert.equal(model.status, "PARTIAL");
  const phenoxy = model.components.find(component => component.kind === "substituted phenoxy fragment");
  assert.equal(phenoxy.nomenclature.name, "4-(trifluoromethyl)phenoxy");
  assert.equal(phenoxy.nomenclature.nameEs, "4-(trifluorometil)fenoxi");
  assert.match(phenoxy.nomenclature.rule, /P-63\.2\.2\.2/);
  assert.equal(phenoxy.nomenclature.substituents.length, 1);
  const cf3 = model.components.find(component => component.kind === "trifluoromethyl group");
  assert.deepEqual(sorted(phenoxy.nomenclature.substituents[0].atomIds), sorted(cf3.atomIds));
  const locant = model.components.find(component => component.kind === "aromatic ring locant");
  assert.ok(locant);
  assert.equal(locant.numbering[0][1], 4);
  assert.equal(locant.atomIds.length, 5, "the locator selects ring carbon and CF3 atoms by graph identity");
  assert.deepEqual(new Set(locant.bondIds.map(([a,b]) => [a,b].sort((x,y)=>x-y).join(":"))),
    new Set([[locant.numbering[0][0], cf3.atomIds[0]], ...cf3.bondIds].map(([a,b])=>[a,b].sort((x,y)=>x-y).join(":"))));
  assert.ok(!phenoxy.atomIds.includes(model.components.find(component => component.kind === "candidate carbon skeleton").atomIds[0]));
  const idMap = new Map(fluoxetine.atoms.map(atom => [atom.id, atom.id * 41 + 700]));
  const permuted = { atoms: fluoxetine.atoms.map(atom => ({ ...atom, id: idMap.get(atom.id) })).reverse(),
    bonds: fluoxetine.bonds.map(([a,b,order]) => [idMap.get(b), idMap.get(a), order]).reverse() };
  const remapped = remapStructuralDerivation(model, fluoxetine, permuted);
  assert.ok(remapped);
  const remappedPhenoxy = remapped.components.find(component => component.kind === "substituted phenoxy fragment");
  assert.deepEqual(sorted(remappedPhenoxy.nomenclature.substituents[0].atomIds),
    sorted(phenoxy.nomenclature.substituents[0].atomIds.map(id => idMap.get(id))));

  for (const [smiles, expected] of [
    ["CCOc1c(C)cccc1", 2], ["CCOc1cc(C)ccc1", 3], ["CCOc1ccc(C)cc1", 4],
    ["CCCCOc1c(CC(C)C)cccc1", 2], ["CCCCOc1cc(CC(C)C)ccc1", 3],
  ]) {
    const graphModel = deriveStructuralComponents(graph(smiles), "unverified");
    const local = graphModel.components.find(component => component.nomenclature?.name.endsWith("phenoxy"));
    assert.ok(local, smiles);
    assert.equal(local.nomenclature.substituents[0].position, expected, smiles);
    const selected = graphModel.components.find(component => component.kind === "aromatic ring locant");
    assert.equal(selected.numbering[0][1], expected, smiles);
  }
  const branched = deriveStructuralComponents(graph("CCCCOc1c(CC(C(C)C)C)cccc1"), "unverified");
  const branchedName = branched.components.find(component => component.nomenclature?.name.endsWith("phenoxy"));
  assert.equal(branchedName.nomenclature.name, "2-(2,3-dimethylbutyl)phenoxy");
  const multiple = deriveStructuralComponents(graph("CCCCOc1c(C)cc(Br)cc1"), "unverified");
  const multipleName = multiple.components.find(component => component.nomenclature?.name.endsWith("phenoxy"));
  assert.equal(multipleName.nomenclature.name, "4-bromo-2-methylphenoxy");
  assert.deepEqual(multipleName.nomenclature.substituents.map(item => item.position).sort((a,b)=>a-b), [2,4]);
  const repeatedComplex = deriveStructuralComponents(graph("CCCCOc1c(CC(C)C)cc(CC(C)C)cc1"), "unverified");
  const repeatedComplexName = repeatedComplex.components.find(component => component.nomenclature?.name.endsWith("phenoxy"));
  assert.equal(repeatedComplexName.nomenclature.name, "2,4-bis(2-methylpropyl)phenoxy",
    "only graph-equivalent complex substituents at the same composition level use bis");
  assert.deepEqual(repeatedComplexName.nomenclature.substituents.map(item => item.position).sort((a,b)=>a-b), [2,4]);
  for (const [smiles, suffix, rule] of [
    ["CCCCc1cc(C)ccc1", "3-methylphenyl", /P-29\.6\.1/],
    ["CCCCNc1cc(C)ccc1", "3-methylanilino", /P-62\.2\.1\.1\.1/],
    ["NCCC(Cc1ccc(C)cc1)CC", "4-methylbenzyl", /P-29\.6\.2\.1/],
  ]) {
    const localModel = deriveStructuralComponents(graph(smiles), "unverified");
    const localComponent = localModel.components.find(component => component.nomenclature?.name === suffix);
    assert.ok(localComponent, smiles);
    assert.match(localComponent.nomenclature.rule, rule);
    assert.equal(localModel.status, "PARTIAL");
  }

  const english = buildStructuralPriorityReasoning({ derivation: model, language: "en" });
  const spanish = buildStructuralPriorityReasoning({ derivation: model, language: "es" });
  assert.match(english.steps.find(step => step.componentKind === "substituted phenoxy fragment").explanation, /lowest locant set/);
  assert.match(spanish.steps.find(step => step.componentKind === "substituted phenoxy fragment").explanation, /conjunto más bajo/);
  assert.match(english.steps.find(step => step.componentKind === "aromatic ring locant").fragments.text, /Ring locant 4/);
  assert.match(spanish.steps.find(step => step.componentKind === "aromatic ring locant").fragments.text, /Localizador 4/);
  const legacy = deriveStructuralComponents(fluoxetine, "unverified", undefined, "iupac-1979-legacy");
  assert.ok(legacy.components.every(component => !component.nomenclature),
    "Blue Book local rules are not attributed to the legacy profile");
});

test("nested carbon substituent derivations expose exact bilingual chain, branch, locant, and attachment selections", () => {
  const fixtures = [
    ["CCCCOc1c(CC(C)C)cccc1", "2-methylpropyl", "2-metilpropil", "alkyl-type"],
    ["CCCCOc1c(C(C)CC(C)CC)cccc1", "4-methylhexan-2-yl", "4-metilhexan-2-il", "alkanyl-type"],
    ["CCCCOc1c(CCCCCC(CCC(C)C)CCCCC)cccc1", "6-(3-methylbutyl)undecyl", "6-(3-metilbutil)undecil", "alkyl-type"],
  ];
  for (const [smiles, expected, expectedEs, mode] of fixtures) {
    const molecule = graph(smiles), model = deriveStructuralComponents(molecule, "unverified label");
    const aromatic = model.components.find(component => component.nomenclature?.substituents.some(item => item.derivation));
    assert.ok(aromatic, smiles);
    const local = aromatic.nomenclature.substituents.find(item => item.derivation);
    assert.equal(local.name, expected, smiles);
    assert.equal(local.nameEs, expectedEs, smiles);
    assert.equal(local.derivation.mode, mode, smiles);
    assert.match(local.rule, /P-29\.2/);
    assert.match(local.rule, /P-46\.1/);
    const controls = local.nestedSelections;
    assert.ok(controls?.length, smiles);
    const locantStep = buildStructuralPriorityReasoning({ derivation: model, language: "en" }).steps
      .find(step => step.componentKind === "aromatic ring locant");
    const spanishStep = buildStructuralPriorityReasoning({ derivation: model, language: "es" }).steps
      .find(step => step.componentKind === "aromatic ring locant");
    const fragments = [locantStep.fragments, ...(locantStep.fragments.additionalFragments ?? [])];
    const spanishFragments = [spanishStep.fragments, ...(spanishStep.fragments.additionalFragments ?? [])];
    for (const control of controls) {
      const semanticId = `${locantStep.componentIds[0]}:${control.id}`;
      const fragment = fragments.find(item => item.semanticId === semanticId);
      const spanish = spanishFragments.find(item => item.semanticId === semanticId);
      assert.ok(fragment, control.id);
      assert.ok(spanish, control.id);
      const target = locantStep.fragmentTargets[reasoningFragmentId(locantStep.number, fragment)];
      assert.ok(fragmentTargetsValid(target, molecule), control.id);
      assert.deepEqual(sorted(target.atomIds), sorted(fragment.atomIds), control.id);
      assert.deepEqual(target.bondIds.map(([a,b])=>[Math.min(a,b),Math.max(a,b)]).sort(),
        fragment.bondIds.map(([a,b])=>[Math.min(a,b),Math.max(a,b)]).sort(), control.id);
      for (const [a,b] of fragment.bondIds) assert.ok(molecule.bonds.some(([x,y]) => x === a && y === b || x === b && y === a));
    }
    const chainControl = controls.find(control => control.id.startsWith("chain:"));
    assert.deepEqual(sorted(chainControl.atomIds), sorted(local.derivation.chainAtomIds));
    const branchControl = controls.find(control => control.id.startsWith("branch:") && control.label.startsWith("Branch at"));
    if (local.derivation.branches.length) {
      const branch = local.derivation.branches[0].derivation;
      assert.deepEqual(sorted(branchControl.atomIds), sorted(branch.atomIds));
      const branchBondKeys = branchControl.bondIds.map(([a,b])=>`${Math.min(a,b)}:${Math.max(a,b)}`).sort();
      assert.ok(branchBondKeys.includes(local.derivation.branches[0].attachmentBondIds.map(([a,b])=>`${Math.min(a,b)}:${Math.max(a,b)}`)[0]));
    }
    const remapped = remapStructuralDerivation(model, molecule, { atoms: [...molecule.atoms].reverse().map(atom => ({...atom,id:atom.id*31+500})),
      bonds: [...molecule.bonds].reverse().map(([a,b,o]) => [b*31+500,a*31+500,o]) });
    assert.ok(remapped, smiles);
    const permutedGraph = { atoms: [...molecule.atoms].reverse().map(atom => ({...atom,id:atom.id*31+500})),
      bonds: [...molecule.bonds].reverse().map(([a,b,o]) => [b*31+500,a*31+500,o]) };
    const atomMap = mapStructuralRegions(molecule, permutedGraph, model.components.map(component => component.atomIds));
    assert.ok(atomMap, smiles);
    const mappedAromatic = remapped.components.find(component => component.nomenclature?.substituents.some(item => item.derivation));
    const mappedLocal = mappedAromatic.nomenclature.substituents.find(item => item.derivation);
    assert.deepEqual(sorted(mappedLocal.nestedSelections[0].atomIds), sorted(controls[0].atomIds.map(id => atomMap.get(id))));
  }
});

function fragmentTargetsValid(target, molecule) {
  return !!target && target.atomIds.every(id => molecule.atoms.some(atom => atom.id === id))
    && target.bondIds.every(([a,b]) => molecule.bonds.some(([x,y]) => x === a && y === b || x === b && y === a));
}

test("composable motif recognition generalizes across functional and aromatic families", () => {
  const examples = [
    ["ethanol", "CCO", { hydroxyl: 1, "ether linkage": 0 }],
    ["anisole", "COc1ccccc1", { ringSystem: 1, "methoxy fragment": 1, "ether linkage": 1 }],
    ["phenethylamine", "NCCc1ccccc1", { ringSystem: 1, "amine fragment": 1, "benzyl fragment": 1 }],
    ["biphenyl", "c1ccccc1-c1ccccc1", { ringSystem: 2 }],
    ["diphenyl ether", "c1ccc(Oc2ccccc2)cc1", { ringSystem: 2, "phenoxy fragment": 2, "ether linkage": 1 }],
    ["benzyl alcohol", "OCc1ccccc1", { ringSystem: 1, hydroxyl: 1, "benzyl fragment": 1 }],
    ["dopamine", "NCCc1ccc(O)c(O)c1", { ringSystem: 1, hydroxyl: 2, "amine fragment": 1 }],
    ["2-hydroxybutanedioic acid", "O=C(O)C(O)CC(=O)O", { carboxylicAcid: 2, hydroxyl: 1 }],
    ["carvone", "CC1=CC(=O)C(=CC1)C(C)C", { ringSystem: 1, carbonyl: 1 }],
    ["ibuprofen", "CC(C)Cc1ccc(cc1)C(C)C(=O)O", { ringSystem: 1, carboxylicAcid: 1 }],
    ["fluoxetine", "CNCCC(c1ccccc1)Oc1ccc(cc1)C(F)(F)F", { ringSystem: 2, "phenoxy fragment": 1,
      "substituted phenoxy fragment": 1, "trifluoromethyl group": 1, "amine fragment": 1, "ether linkage": 1,
      "fragment connection": 3, "candidate carbon skeleton": 1 }],
  ];
  for (const [label, smiles, expected] of examples) {
    const molecule = graph(smiles), model = deriveStructuralComponents(molecule, `${label}: unverified external name`);
    for (const [kind,count] of Object.entries(expected)) assert.equal(model.components.filter(c=>c.kind===kind).length,count,`${label}: ${kind}`);
    assert.equal(model.status, "PARTIAL", `${label}: structural motifs do not promote a complete name`);
    for (const component of model.components) {
      assert.ok(component.atomIds.every(id => molecule.atoms.some(atom => atom.id === id)), `${label}: atom provenance`);
      assert.ok(component.bondIds.every(([a,b]) => molecule.bonds.some(([x,y]) => x===a&&y===b || x===b&&y===a)), `${label}: bond provenance`);
    }
  }
  const negative = deriveStructuralComponents(graph("COC(F)(F)F"), "trifluoromethoxy test");
  assert.equal(negative.components.filter(c=>c.kind==="trifluoromethyl group").length,0,
    "a CF3 carbon attached through oxygen is not mislabeled as a carbon-bound trifluoromethyl group");
  const amide = deriveStructuralComponents(graph("CC(=O)N"), "acetamide test");
  assert.equal(amide.components.filter(c=>c.kind==="amine fragment").length,0,
    "an amide nitrogen is not classified as an amine");
});
test("steroid ring system stays intact, with explicit stereo and no artificial parent", () => {
  const molecule = graph("C[C@]12CC[C@H]3[C@@H]([C@@H]1CC[C@@H]2O)CCC4=CC(=O)CC[C@]34C");
  const model = deriveStructuralComponents(molecule, "testosterone");
  const rings = model.components.filter(c => c.kind === "ringSystem");
  assert.equal(rings.length, 1);
  assert.equal(rings[0].atomIds.length, 17);
  assert.match(rings[0].evidence, /4 independent/);
  assert.equal(model.components.filter(c => c.kind === "carbonyl").length, 1);
  assert.equal(model.components.filter(c => c.kind === "hydroxyl").length, 1);
  assert.equal(model.components.filter(c => c.kind === "stereo").length, molecule.atoms.filter(a => a.tetrahedralParity).length);
  assert.equal(model.status, "PARTIAL");
});

test("connected fragment descriptions use the graph boundary bond order bilingually", () => {
  for (const [smiles, expected] of [["CCCC(=C)CC", "C=C"], ["CCCCCC(=N)CCC", "N=C"], ["CCCCCC#N", "N≡C"]]) {
    const molecule = graph(smiles);
    const derivation = deriveStructuralComponents(molecule, "unverified");
    assert.equal(derivation.status, "PARTIAL");
    for (const language of ["es", "en"]) {
      const step = buildStructuralPriorityReasoning({ derivation, graph: molecule, language }).steps
        .find(item => item.componentKind === "connected fragment");
      assert.ok(step, `${smiles} ${language}`);
      assert.ok(step.explanation.includes(expected), `${smiles} ${language}: ${step.explanation}`);
      const target = step.fragmentTargets[reasoningFragmentId(step.number, step.fragments)];
      assert.deepEqual(sorted(target.atomIds), sorted(step.fragments.atomIds));
      assert.deepEqual(target.bondIds, step.fragments.bondIds);
    }
  }
});
