import {primary,general,reserve,regression} from "./a3-hf2-cases.mjs";
export const primaryCases=[...primary.slice(0,8),
  ["piperidine","N1CCCCC1","piperidine"],["tetrahydrofuran","O1CCCC1","oxolane"],
  ["piperazine","N1CCNCC1","piperazine"],primary[11],
  ["4-(2-hydroxyethyl)phenol","Oc1ccc(CCO)cc1","4-(2-hydroxyethyl)phenol"],
  ["unspecified A3-HF1","Oc1c(O)cc(C(O)CNCCC)cc1","4-[1-hydroxy-2-(propylamino)ethyl]benzene-1,2-diol"],
  primary[10],primary[9]];
export const generalCases=[general[3],["substituted acid","CC(C)C(=O)O","2-methylpropanoic acid"],
  ["anisole","COc1ccccc1","methoxybenzene"],["equivalent amine","CCN(C)C","N,N-dimethylethanamine"],
  general[2],general[6],general[5],primary[11]];
export const reserveCases=reserve;
export const regressionCases=[...regression.slice(0,6),primary[8],
  ["hydroxy methyl acetanilide","CC(=O)Nc1cc(O)c(C)cc1","N-(3-hydroxy-4-methylphenyl)acetamide"],
  ["propan-2-ol","CC(O)C","propan-2-ol"],["(2R)-butan-2-ol","C[C@@H](O)CC","(2R)-butan-2-ol"],
  ["testosterone","C[C@]12CC[C@H]3[C@H]([C@@H]1CC[C@@H]2O)CCC4=CC(=O)CC[C@]34C","testosterone"],...regression.slice(6,8)];
