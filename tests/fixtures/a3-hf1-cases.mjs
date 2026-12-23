import {TESTOSTERONE_REFERENCE_SMILES} from '../../app/testosterone-stereo-structure.ts';
import {TESTOSTERONE_NAMES} from '../../app/testosterone-stereo-grammar.ts';

// Reference inputs only. Production never imports this fixture.
export const cases = [
  ['reference-R','Oc1c(O)cc([C@@H](O)CNCCC)cc1','4-[(1R)-1-hydroxy-2-(propylamino)ethyl]benzene-1,2-diol'],
  ['reference-S','Oc1c(O)cc([C@H](O)CNCCC)cc1','4-[(1S)-1-hydroxy-2-(propylamino)ethyl]benzene-1,2-diol'],
  ['reference-unspecified','Oc1c(O)cc(C(O)CNCCC)cc1','4-[1-hydroxy-2-(propylamino)ethyl]benzene-1,2-diol'],
  ['phenol','Oc1ccccc1','phenol'],
  ['benzene-1,2-diol','Oc1ccccc1O','benzene-1,2-diol'],
  ['benzene-1,3-diol','Oc1cccc(O)c1','benzene-1,3-diol'],
  ['benzene-1,2,3-triol','Oc1c(O)c(O)ccc1','benzene-1,2,3-triol'],
  ['phenylethanol','OCCc1ccccc1','2-phenylethan-1-ol'],
  ['mixed-hydroxy','Oc1ccc(CCO)cc1','4-(2-hydroxyethyl)phenol'],
  ['adrenaline','CN C[C@H](O)c1ccc(O)c(O)c1'.replaceAll(' ',''),'4-[(1R)-1-hydroxy-2-(methylamino)ethyl]benzene-1,2-diol'],
  ['noradrenaline','NC[C@H](O)c1ccc(O)c(O)c1','4-[(1R)-2-amino-1-hydroxyethyl]benzene-1,2-diol'],
  ['naphthol','Oc1ccc2ccccc2c1','naphthalen-2-ol'],
  ['metoprolol','COCCc1ccc(OCC(O)CNC(C)C)cc1','1-[4-(2-methoxyethyl)phenoxy]-3-(propan-2-ylamino)propan-2-ol'],
  ['fluoxetine','CNCCC(c1ccccc1)Oc1ccc(cc1)C(F)(F)F','N-methyl-3-phenyl-3-[4-(trifluoromethyl)phenoxy]propan-1-amine'],
  ['ibuprofen','CC(C)Cc1ccc(cc1)C(C)C(=O)O','2-[4-(2-methylpropyl)phenyl]propanoic acid'],
  ['butanol-R','C[C@@H](O)CC','(2R)-butan-2-ol'],
  ['testosterone',TESTOSTERONE_REFERENCE_SMILES,TESTOSTERONE_NAMES.en],
  ['reserve-1','Oc1ccc(CO)cc1','4-(hydroxymethyl)phenol'],
  ['reserve-2','CC(O)c1ccccc1','1-phenylethan-1-ol'],
  ['reserve-3','Oc1cc(O)cc(O)c1','benzene-1,3,5-triol'],
  ['reserve-4','CC(O)CO','propane-1,2-diol'],
].map(([id,smiles,name])=>({id,smiles,name}));
