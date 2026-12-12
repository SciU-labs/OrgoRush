// Inspect physical sides without changing the drawing or asking the pedagogy to assign a label.
import {readFileSync} from "node:fs";
import {Molecule,SmilesParser} from "openchemlib";
import {moleculeFromSmiles} from "../../app/openchemlib-adapter.ts";
import {inspectDoubleBondStereochemistry} from "../../app/double-bond-stereochemistry.ts";
import {matchesTopology} from "./diagnostic.mjs";

const [source,id,...units]=process.argv.slice(2);
if(!units.length) throw new Error("Usage: node inspect-geometry.mjs PINNED_EXPORT ID a,b,leftRef,rightRef ... (source indices)");
const record=JSON.parse(readFileSync(source,"utf8")).records.find(r=>r.id===id);
const parsed=moleculeFromSmiles(record.smiles);
if(!parsed.ok || !matchesTopology(parsed.molecule,record.graph)) throw new Error("Unverified graph correspondence");
const g=parsed.molecule, parser=new SmilesParser();
parser.setRandomSeed(20260814);
const ocl=parser.parseMolecule(record.smiles);
ocl.ensureHelperArrays(Molecule.cHelperCIP);
for(const unit of units){
  const [a,b,x,y]=unit.split(",").map(i=>record.graph.indices[i]);
  const atom=i=>g.atoms.find(n=>n.id===i);
  const side=i=>(atom(b).x-atom(a).x)*(atom(i).y-atom(a).y)-(atom(b).y-atom(a).y)*(atom(i).x-atom(a).x);
  const bond=ocl.getBond(a-1,b-1);
  if(ocl.getBondOrder(bond)!==2 || !g.bonds.some(([p,q])=>p===a&&q===x || p===x&&q===a) ||
     !g.bonds.some(([p,q])=>p===b&&q===y || p===y&&q===b)) throw new Error("Invalid reference atom or bond");
  const parity=ocl.getBondCIPParity(bond);
  console.log(JSON.stringify({id,unit:[a,b],reference:[x,y],signedAreas:[side(x),side(y)],
    ocl:parity===Molecule.cBondCIPParityZorM?"Z":parity===Molecule.cBondCIPParityEorP?"E":null,
    inspection:inspectDoubleBondStereochemistry(g,a,b)}));
}
