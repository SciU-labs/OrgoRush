import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { createServer } from "vite";

import { buildHydrocarbonFromIupacName } from "../app/name-to-molecule.ts";
import { moleculeFromSmiles } from "../app/openchemlib-adapter.ts";
import { deriveReasoningNameFragments } from "../app/reasoning-name-fragments.ts";
import { buildReasoningVisualReferences, reasoningFragmentId } from "../app/reasoning-visual-targets.ts";
import { buildReasoningNameLinkParts } from "../app/reasoning-name-links.ts";
import { translateSpanishIupacToOpsin } from "../app/iupac-name-normalization.ts";

const projectRoot = fileURLToPath(new URL("..", import.meta.url));
let server;
let analyzeMolecule;
let buildIupacReasoningSteps;
let buildEnglishReasoningSteps;
let principalGroupAnalysisLabel;

before(async () => {
  server = await createServer({
    root: projectRoot,
    configFile: false,
    logLevel: "error",
    appType: "custom",
    plugins: [react()],
    server: { middlewareMode: true, hmr: false },
  });
  ({ analyzeMolecule, buildIupacReasoningSteps, buildEnglishReasoningSteps, principalGroupAnalysisLabel } = await server.ssrLoadModule("/app/page.tsx"));
});

after(async () => {
  await server?.close();
});

function makeHex3EneE() {
  return {
    atoms: [
      { id: 1, x: -2.5, y: 1.4 },
      { id: 2, x: -1.3, y: 0.8 },
      { id: 3, x: 0, y: 0 },
      { id: 4, x: 1.4, y: 0 },
      { id: 5, x: 2.7, y: -0.8 },
      { id: 6, x: 3.9, y: -1.4 },
    ],
    bonds: [
      [1, 2, 1],
      [2, 3, 1],
      [3, 4, 2, true],
      [4, 5, 1],
      [5, 6, 1],
    ],
  };
}

test("an alkane only shows the parent-chain step", () => {
  const result = buildHydrocarbonFromIupacName("butano");
  assert.equal(result.ok, true, result.ok ? undefined : result.error);
  const analysis = analyzeMolecule(result.molecule);
  const steps = buildIupacReasoningSteps(result.molecule, analysis);
  assert.deepEqual(steps.map((step) => step.number), ["02"]);
  assert.equal(steps[0].title, "Cadena principal");
});

test("functional priority appears before the parent and substituent rules", () => {
  const result = moleculeFromSmiles("CC(C)C(=O)O");
  assert.equal(result.ok, true, result.ok ? undefined : result.error);
  const analysis = analyzeMolecule(result.molecule);
  const steps = buildIupacReasoningSteps(result.molecule, analysis);
  assert.deepEqual(steps.map((step) => step.number), ["01", "02", "03", "04"]);
  assert.match(steps[0].explanation, /ácido carboxílico/i);
  assert.match(steps[0].explanation, /se fija como C1/i);
});

test("acyclic aldehydes explain the implicit -al locant without changing cyclic carbaldehydes", () => {
  const butanalResult = moleculeFromSmiles("CCCC=O");
  assert.equal(butanalResult.ok, true, butanalResult.ok ? undefined : butanalResult.error);
  const butanal = analyzeMolecule(butanalResult.molecule);
  assert.equal(butanal.name, "butanal");
  const spanish = buildIupacReasoningSteps(butanalResult.molecule, butanal)
    .find((step) => step.number === "03");
  const english = buildEnglishReasoningSteps(
    buildIupacReasoningSteps(butanalResult.molecule, butanal),
    butanalResult.molecule,
    butanal,
  ).find((step) => step.number === "03");
  assert.match(spanish.explanation, /carbono del grupo aldehído forma parte de la cadena principal y recibe el localizador C1/i);
  assert.match(spanish.explanation, /posición queda implícita en el sufijo -al/i);
  assert.match(spanish.explanation, /no es necesario escribir el número 1/i);
  assert.match(english.explanation, /aldehyde carbon is part of the parent chain and is assigned position C1/i);
  assert.match(english.explanation, /implicit in the suffix -al/i);
  assert.match(english.explanation, /locant 1 does not need to be written/i);

  const cyclicResult = moleculeFromSmiles("O=CC1CCCCC1");
  assert.equal(cyclicResult.ok, true, cyclicResult.ok ? undefined : cyclicResult.error);
  const cyclic = analyzeMolecule(cyclicResult.molecule);
  assert.match(cyclic.name, /carbaldehído$/);
  const cyclicSpanish = buildIupacReasoningSteps(cyclicResult.molecule, cyclic).find((step) => step.number === "03");
  const cyclicEnglish = buildEnglishReasoningSteps(
    buildIupacReasoningSteps(cyclicResult.molecule, cyclic),
    cyclicResult.molecule,
    cyclic,
  ).find((step) => step.number === "03");
  assert.doesNotMatch(cyclicSpanish.explanation, /posición queda implícita en el sufijo -al/i);
  assert.doesNotMatch(cyclicEnglish.explanation, /implicit in the suffix -al/i);
});

test("aromatic nitro groups are explained as prefixes, not principal suffix groups", () => {
  const cases = [
    ["benzene", "c1ccccc1"],
    ["methylbenzene", "Cc1ccccc1"],
    ["nitrobenzene", "O=[N+]([O-])c1ccccc1"],
    ["TNT", "CC1=C(C=C(C=C1[N+](=O)[O-])[N+](=O)[O-])[N+](=O)[O-]"],
    ["aromatic multiple substituents", "Cc1cc([N+](=O)[O-])cc(C)c1"],
    ["nitro plus a suffix group", "O=C(O)c1ccc([N+](=O)[O-])cc1"],
  ];

  for (const [label, smiles] of cases) {
    const converted = moleculeFromSmiles(smiles);
    assert.equal(converted.ok, true, `${label}: ${converted.ok ? "" : converted.error}`);
    const analysis = analyzeMolecule(converted.molecule);
    const spanish = buildIupacReasoningSteps(converted.molecule, analysis);
    const english = buildEnglishReasoningSteps(spanish, converted.molecule, analysis);
    const spanishText = spanish.map((step) => step.explanation).join(" ");
    const englishText = english.map((step) => step.explanation).join(" ");
    assert.notEqual(analysis.primaryFunctionalGroup, "nitro", `${label}: nitro is never the principal suffix group`);

    if (analysis.functionalGroups.some((group) => group.kind === "nitro")) {
      assert.match(spanishText, /prefijo nitro-/i, label);
      assert.match(englishText, /(?:prefix nitro-|nitro- prefix)/i, label);
    }
    assert.match(spanishText, /anillo aromático/i, label);
    assert.match(englishText, /aromatic (?:parent )?ring/i, label);
    assert.doesNotMatch(spanishText, /no contiene dobles ni triples enlaces/i, label);
    assert.doesNotMatch(englishText, /contains no double or triple bonds/i, label);
  }

  const tnt = moleculeFromSmiles(cases.find(([label]) => label === "TNT")[1]);
  const tntAnalysis = analyzeMolecule(tnt.molecule);
  assert.equal(tntAnalysis.name, "2-metil-1,3,5-trinitrobenceno");
  assert.equal(tntAnalysis.primaryFunctionalGroup, undefined);
  assert.equal(principalGroupAnalysisLabel(tnt.molecule, tntAnalysis), "Sin grupo de sufijo");
  const tntSpanish = buildIupacReasoningSteps(tnt.molecule, tntAnalysis);
  const tntEnglish = buildEnglishReasoningSteps(tntSpanish, tnt.molecule, tntAnalysis);
  assert.match(tntSpanish.find((step) => step.number === "03").explanation, /nitro en C1, 3 y 5/i);
  assert.match(tntSpanish.find((step) => step.number === "03").explanation, /metil en C2/i);
  assert.match(tntEnglish.find((step) => step.number === "03").explanation, /nitro at C1, 3, and 5/i);
  assert.match(tntEnglish.find((step) => step.number === "03").explanation, /methyl at C2/i);
  assert.match(tntSpanish.find((step) => step.number === "05").alphabeticalOrder.fragment, /metil → nitro/i);
  assert.match(tntEnglish.find((step) => step.number === "05").alphabeticalOrder.fragment, /methyl → nitro/i);

  const nitroAcid = moleculeFromSmiles(cases.find(([label]) => label === "nitro plus a suffix group")[1]);
  const nitroAcidAnalysis = analyzeMolecule(nitroAcid.molecule);
  assert.equal(nitroAcidAnalysis.primaryFunctionalGroup, "carboxylicAcid");
  assert.match(buildIupacReasoningSteps(nitroAcid.molecule, nitroAcidAnalysis)[0].explanation, /grupos nitro se expresan con el prefijo nitro-/i);

  for (const [label, smiles, expectedName] of [
    ["alkene", "C=CC", "prop-1-eno"],
    ["acetone", "CC(=O)C", "propan-2-ona"],
  ]) {
    const converted = moleculeFromSmiles(smiles);
    assert.equal(converted.ok, true, `${label}: ${converted.ok ? "" : converted.error}`);
    const analysis = analyzeMolecule(converted.molecule);
    assert.equal(analysis.name, expectedName, label);
    const spanish = buildIupacReasoningSteps(converted.molecule, analysis).map((step) => step.explanation).join(" ");
    assert.doesNotMatch(spanish, /prefijo nitro-/i, label);
  }
});

test("explains ring-attached aldehydes and acids with the functional carbon outside the ring", () => {
  const cases = [
    ["O=CC1CCCCC1", /aldehído.*fuera del padre cíclico/i, /carbono del grupo aldehído.*queda fuera del anillo/i, /aldehyde carbon lies outside the ring/i],
    ["O=C(O)C1CCCCC1", /ácido carboxílico.*fuera del padre cíclico/i, /carbono del grupo carboxilo.*queda fuera del anillo/i, /carboxyl carbon lies outside the ring/i],
    ["O=CC1CCCC1", /aldehído.*fuera del padre cíclico/i, /carbono del grupo aldehído.*queda fuera del anillo/i, /aldehyde carbon lies outside the ring/i],
    ["O=C(O)C1CCCC1", /ácido carboxílico.*fuera del padre cíclico/i, /carbono del grupo carboxilo.*queda fuera del anillo/i, /carboxyl carbon lies outside the ring/i],
  ];

  for (const [smiles, spanishGroupPattern, spanishParentPattern, englishParentPattern] of cases) {
    const converted = moleculeFromSmiles(smiles);
    assert.equal(converted.ok, true, converted.ok ? undefined : converted.error);
    if (!converted.ok) continue;
    const analysis = analyzeMolecule(converted.molecule);
    const spanish = buildIupacReasoningSteps(converted.molecule, analysis);
    const english = buildEnglishReasoningSteps(spanish, converted.molecule, analysis);
    assert.match(spanish.find((step) => step.number === "01").explanation, spanishGroupPattern, smiles);
    assert.match(spanish.find((step) => step.number === "02").explanation, spanishParentPattern, smiles);
    assert.match(english.find((step) => step.number === "02").explanation, englishParentPattern, smiles);
    assert.doesNotMatch(spanish.find((step) => step.number === "02").explanation, /anillo.*contiene el grupo/i, smiles);
  }
});

test("keeps in-ring ketones and acyclic terminal groups on their existing reasoning paths", () => {
  const cases = [
    ["O=C1CCCCC1", /contiene el grupo cetona/i, /ketone/i],
    ["O=CCCC", /forma parte del esqueleto principal y se fija como C1/i, /carbon.*part of the main skeleton/i],
    ["CC(=O)O", /forma parte del esqueleto principal y se fija como C1/i, /carbon.*part of the main skeleton/i],
  ];
  for (const [smiles, spanishPattern] of cases) {
    const converted = moleculeFromSmiles(smiles);
    assert.equal(converted.ok, true, converted.ok ? undefined : converted.error);
    if (!converted.ok) continue;
    const analysis = analyzeMolecule(converted.molecule);
    const spanish = buildIupacReasoningSteps(converted.molecule, analysis);
    assert.match(spanish.find((step) => step.number === (smiles === "O=C1CCCCC1" ? "02" : "01")).explanation, spanishPattern, smiles);
  }
});

test("different substituents add locant and alphabetical-order steps", () => {
  const result = buildHydrocarbonFromIupacName("3-etil-2-metilhexano");
  assert.equal(result.ok, true, result.ok ? undefined : result.error);
  const analysis = analyzeMolecule(result.molecule);
  const steps = buildIupacReasoningSteps(result.molecule, analysis);
  assert.deepEqual(steps.map((step) => step.number), ["02", "03", "04", "05"]);
  assert.match(steps.find((step) => step.number === "05").alphabeticalOrder.fragment, /etil → metil/i);
});

test("repeated substituents on one carbon are explained as a natural group", () => {
  const result = buildHydrocarbonFromIupacName("1,1-dietil-3-metilciclohexano");
  assert.equal(result.ok, true, result.ok ? undefined : result.error);
  const analysis = analyzeMolecule(result.molecule);
  const steps = buildIupacReasoningSteps(result.molecule, analysis);
  const substituentStep = steps.find((step) => step.number === "04");
  assert.match(
    substituentStep.explanation,
    /se ubican dos grupos etilo en C1 \(dietil\) y un metilo en C3/i,
  );
  assert.doesNotMatch(substituentStep.explanation, /C1 y C1/i);
});

test("repeated substituents across carbons explain their distribution", () => {
  const result = buildHydrocarbonFromIupacName("2,2,4-trimetilpentano");
  assert.equal(result.ok, true, result.ok ? undefined : result.error);
  const analysis = analyzeMolecule(result.molecule);
  const steps = buildIupacReasoningSteps(result.molecule, analysis);
  const substituentStep = steps.find((step) => step.number === "04");
  assert.match(
    substituentStep.explanation,
    /tres grupos metilo: dos en C2 y uno en C4 \(trimetil\)/i,
  );
});

test("explains how a complex substituent is absorbed and reorganized", () => {
  const sourceName = "5-(1-metiletil)-2-metilheptano";
  const result = buildHydrocarbonFromIupacName(sourceName);
  assert.equal(result.ok, true, result.ok ? undefined : result.error);
  const analysis = analyzeMolecule(result.molecule);
  assert.equal(analysis.name, "3-etil-2,6-dimetilheptano");
  const steps = buildIupacReasoningSteps(
    result.molecule,
    analysis,
    result.enabledAliases,
    sourceName,
  );
  const chainStep = steps.find((step) => step.number === "02");
  assert.match(chainStep.explanation, /ruta continua más larga.*7 carbonos.*raíz «hept-»/i);
  assert.match(chainStep.explanation, /sustituyente complejo 1-metiletil.*ruta parental distinta/i);
  assert.match(chainStep.explanation, /4 carbonos restantes.*dos grupos metilo en C2 y C6.*un etilo en C3/i);
  assert.doesNotMatch(chainStep.explanation, /motor|nombre base resultante/i);
});

test("diols and triols distinguish suffix, multiplicity, locants and their complete interactive fragment", () => {
  const cases = [
    { smiles: "OCCO", suffix: "diol", multiplier: "di", locants: [1, 2], count: 2 },
    { smiles: "OCC(O)CO", suffix: "triol", multiplier: "tri", locants: [1, 2, 3], count: 3 },
  ];
  const edgeKey = ([a, b]) => [a, b].sort((x, y) => x - y).join(":");
  for (const { smiles, suffix, multiplier, locants, count } of cases) {
    const imported = moleculeFromSmiles(smiles);
    assert.equal(imported.ok, true, imported.ok ? undefined : imported.error);
    const molecule = imported.molecule;
    const analysis = analyzeMolecule(molecule);
    const groups = analysis.functionalGroups.filter(({ kind }) => kind === "alcohol");
    assert.equal(groups.length, count);
    assert.deepEqual(groups.map(group => analysis.numberedAtoms.get(group.carbonId)).sort((a,b) => a-b), locants);
    const spanish = buildIupacReasoningSteps(molecule, analysis);
    const english = buildEnglishReasoningSteps(spanish, molecule, analysis);
    for (const [language, steps, displayedName] of [
      ["es", spanish, analysis.name],
      ["en", english, translateSpanishIupacToOpsin(analysis.name)],
    ]) {
      const first = steps.find(step => step.number === "01");
      const numbering = steps.find(step => step.number === "03");
      assert.ok(first.explanation.includes(language === "es" ? "sufijo «" + suffix + "»" : "suffix “" + suffix + "”"));
      assert.doesNotMatch(first.explanation, /(?:sufijo|suffix) [«“]\d[^»”]*-(?:diol|triol)/i);
      assert.deepEqual(numbering.numberingComparison.selectedLocants, locants);
      for (const locant of locants) assert.match(numbering.explanation, new RegExp("C" + locant + "\\b"));
      const fragments = deriveReasoningNameFragments({ analysis, displayedName, language, steps, canHighlight: true });
      const fragment = fragments["01"];
      const fullFragment = locants.join(",") + "-" + suffix;
      assert.equal(fragment.text, fullFragment);
      const writtenSuffix = fragment.text.split("-").at(-1);
      const parts = /^(di|tri)(ol)$/.exec(writtenSuffix);
      assert.ok(parts);
      assert.equal(parts[1], multiplier);
      assert.equal(parts[2], "ol");
      assert.equal({di: 2, tri: 3}[parts[1]], groups.length);
      assert.equal(displayedName.slice(fragment.start, fragment.start + fullFragment.length), fullFragment);
      assert.equal(fragment.contributions.filter(item => item.group === "alcohol" && item.role === "suffix").length, count);
      const links = buildReasoningNameLinkParts(displayedName, fragments, steps);
      assert.equal(links.map(part => part.text).join(""), displayedName);
      let offset = 0;
      for (const part of links) {
        const partStart = offset;
        offset += part.text.length;
        if (partStart < fragment.start + fullFragment.length && offset > fragment.start)
          assert.ok(part.stepNumber === "01" || part.relatedStepNumbers?.includes("01"),
            "each part of the complete fragment links to its functional step");
      }
      const references = buildReasoningVisualReferences({ molecule, analysis, steps, fragments, displayedName, enabled: true });
      const target = references.fragments[reasoningFragmentId("01", fragment)];
      assert.ok(target, displayedName + ": the complete fragment is interactive");
      const expectedAtoms = new Set(groups.flatMap(group => group.atomIds));
      assert.deepEqual(new Set(target.atomIds), expectedAtoms);
      const expectedEdges = molecule.bonds.filter(([a,b]) => groups.some(group => group.atomIds.includes(a) && group.atomIds.includes(b)));
      assert.deepEqual(new Set(target.bondIds.map(edgeKey)), new Set(expectedEdges.map(edgeKey)));
    }
  }
});

test("an E alkene adds multiple-bond and CIP stereochemistry steps", () => {
  const molecule = makeHex3EneE();
  const analysis = analyzeMolecule(molecule);
  const steps = buildIupacReasoningSteps(molecule, analysis);
  assert.deepEqual(steps.map((step) => step.number), ["02", "03", "06", "07"]);
  assert.match(steps.find((step) => step.number === "07").explanation, /C3=C4/);
  assert.match(steps.find((step) => step.number === "03").explanation, /C=C en C3/i);
  assert.match(steps.find((step) => step.number === "06").explanation, /3E.*lados opuestos/i);
});

test("explains why an internal ketone is C4 in a hidden nine-carbon chain", () => {
  const result = moleculeFromSmiles("CCCC(=O)CC(C)CCC");
  assert.equal(result.ok, true, result.ok ? undefined : result.error);
  const analysis = analyzeMolecule(result.molecule);
  assert.equal(analysis.mainChain.length, 9);
  assert.equal(analysis.primaryFunctionalGroup, "ketone");
  const steps = buildIupacReasoningSteps(result.molecule, analysis);
  const groupStep = steps.find((step) => step.number === "01");
  const chainStep = steps.find((step) => step.number === "02");
  const numberingStep = steps.find((step) => step.number === "03");
  assert.match(groupStep.explanation, /carbonilo es interno/i);
  assert.match(groupStep.explanation, /C4/i);
  assert.match(chainStep.explanation, /ruta continua más larga que contiene la función prioritaria.*9 carbonos.*raíz «non-»/i);
  assert.match(chainStep.explanation, /carbono restante se cita como sustituyente.*metilo en C6/i);
  assert.match(numberingStep.explanation, /C4.*C6/i);
  assert.doesNotMatch(numberingStep.explanation, /enlaces múltiples|motor/i);
});

test("explains N-locants and nested substituents without inventing a carbon locant", () => {
  const converted = moleculeFromSmiles("C1(CCCCC1)CCNC(CC(C(CC)C)=O)=O");
  assert.equal(converted.ok, true, converted.ok ? undefined : converted.error);
  const analysis = analyzeMolecule(converted.molecule);
  const steps = buildIupacReasoningSteps(
    converted.molecule,
    analysis,
    [],
    "N-(2-ciclohexiletil)-4-metil-3-oxohexanamida",
  );

  assert.deepEqual(steps.map((step) => step.number), ["01", "02", "04"]);
  assert.match(steps[0].explanation, /amida/i);
  assert.match(steps[2].explanation, /directamente al nitrógeno/i);
  assert.match(steps[2].explanation, /paréntesis/i);
  assert.doesNotMatch(steps[2].explanation, /C\d/);
});
