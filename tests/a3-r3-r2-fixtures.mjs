import {TESTOSTERONE_REFERENCE_SMILES} from '../app/testosterone-stereo-structure.ts';
import {TESTOSTERONE_NAMES} from '../app/testosterone-stereo-grammar.ts';
export const cases=[
  {
    "id": "amide",
    "smiles": "CC(=O)Nc1cc(O)c(C)cc1",
    "name": "N-(3-hydroxy-4-methylphenyl)acetamide",
    "formula": "C9H11NO2",
    "metricsOnly": false,
    "requireFull": true
  },
  {
    "id": "naphthol",
    "smiles": "Oc1ccc2ccccc2c1",
    "name": "naphthalen-2-ol",
    "formula": "C10H8O",
    "metricsOnly": false,
    "requireFull": true
  },
  {
    "id": "fluoxetine",
    "smiles": "CNCCC(c1ccccc1)Oc1ccc(cc1)C(F)(F)F",
    "name": "N-methyl-3-phenyl-3-[4-(trifluoromethyl)phenoxy]propan-1-amine",
    "formula": "C17H18F3NO",
    "metricsOnly": false,
    "requireFull": true
  },
  {
    "id": "aspirin",
    "smiles": "CC(=O)Oc1ccccc1C(=O)O",
    "name": "2-acetyloxybenzoic acid",
    "formula": "C9H8O4",
    "metricsOnly": false,
    "requireFull": true
  },
  {
    "id": "tnt",
    "smiles": "Cc1c([N+](=O)[O-])cc([N+](=O)[O-])cc1[N+](=O)[O-]",
    "name": "2-methyl-1,3,5-trinitrobenzene",
    "formula": "C7H5N3O6",
    "metricsOnly": false,
    "requireFull": true
  },
  {
    "id": "ibuprofen",
    "smiles": "CC(C)Cc1ccc(C(C)C(=O)O)cc1",
    "name": "2-[4-(2-methylpropyl)phenyl]propanoic acid",
    "formula": "C13H18O2",
    "metricsOnly": false,
    "requireFull": true
  },
  {
    "id": "metoprolol",
    "smiles": "COCCc1ccc(OCC(O)CNC(C)C)cc1",
    "name": "1-[4-(2-methoxyethyl)phenoxy]-3-(propan-2-ylamino)propan-2-ol",
    "formula": "C15H25NO3",
    "metricsOnly": true,
    "requireFull": true
  },
  {
    "id": "chlorinated",
    "smiles": "Clc1c(CC)c(Cl)c(OC)c(Cl)c1",
    "name": "1,3,5-trichloro-2-ethyl-4-methoxybenzene",
    "formula": "C9H9Cl3O",
    "metricsOnly": true,
    "requireFull": true
  },
  {
    "id": "propanol",
    "smiles": "CC(O)C",
    "name": "propan-2-ol",
    "formula": "C3H8O",
    "metricsOnly": true,
    "requireFull": false
  },
  {
    "id": "butanol",
    "smiles": "C[C@@H](O)CC",
    "name": "(2R)-butan-2-ol",
    "formula": "C4H10O",
    "metricsOnly": true,
    "requireFull": false
  },
  {
    "id": "paracetamol",
    "smiles": "CC(=O)Nc1ccc(O)cc1",
    "name": "N-(4-hydroxyphenyl)acetamide",
    "formula": "C8H9NO2",
    "requireFull": true
  },
  {
    "id": "reserve1",
    "smiles": "CCCO",
    "name": "propan-1-ol",
    "formula": "C3H8O"
  },
  {
    "id": "reserve2",
    "smiles": "CC(C)CO",
    "name": "2-methylpropan-1-ol",
    "formula": "C4H10O"
  },
  {
    "id": "reserve3",
    "smiles": "Cc1cccc(C(=O)O)c1",
    "name": "3-methylbenzoic acid",
    "formula": "C8H8O2"
  },
  {
    "id": "reserve4",
    "smiles": "CC(=O)NCC",
    "name": "N-ethylacetamide",
    "formula": "C4H9NO"
  },
  {
    "id": "testosterone",
    "smiles": TESTOSTERONE_REFERENCE_SMILES,
    "name": TESTOSTERONE_NAMES.en,
    "formula": "C19H28O2",
    "requireFull": true
  }
];
