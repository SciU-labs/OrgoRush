import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {test} from "node:test";
import {Molecule} from "openchemlib";
import {TESTOSTERONE_REFERENCE_SMILES,TESTOSTERONE_CHEBI_SMILES} from "../app/testosterone-stereo-structure.ts";
import {primaryCases,generalCases,reserveCases,regressionCases} from "./fixtures/a3-hf3-cases.mjs";
const receipts=JSON.parse(readFileSync(new URL("./fixtures/a3-hf3-opsin.json",import.meta.url),"utf8").replace(/^\uFEFF/,""));
const identity=smiles=>Molecule.fromSmiles(smiles).getIDCode();
for(const [id,smiles,name] of [...primaryCases,...generalCases,...reserveCases,...regressionCases]){
  test("independent identity "+id,()=>{
    if(id==="testosterone"){
      assert.equal(identity(smiles),identity(TESTOSTERONE_REFERENCE_SMILES));
      assert.equal(identity(smiles),identity(TESTOSTERONE_CHEBI_SMILES));
      return;
    }
    const receipt=receipts.find(r=>r.id===id&&r.name===name);
    assert.equal(receipt?.status,"SUCCESS",name);
    assert.equal(identity(smiles),identity(receipt.smiles),name);
  });
}
