// Atom IDs refer to the independently parsed fixture SMILES. Regions describe
// the named chemical unit. Bonds within it are induced from the input graph;
// extra bonds explicitly identify a connection to the containing unit.
const r=(en,es,step,atoms,extra=[])=>({en,es,step,atoms,extra});
const ring=[1,2,3,4,5,6];
export const interactionRegions={
  "branched alkane":[
    r("3-methyl","3-metil","04",[3,4]),
    r("hexane","hexano","02",[1,2,3,5,6,7])],
  alkene:[
    r("hex","hex","02",ring),r("2-ene","2-eno","07",[2,3])],
  alcohol:[
    r("propan","propan","02",[1,2,4]),r("2-ol","2-ol","01",[2,3])],
  diacid:[
    r(null,"ácido","01",[1,2,3,6,7,8]),
    r("butan","butan","02",[2,4,5,6]),r("dioic acid","dioico","01",[1,2,3,6,7,8])],
  "aromatic ester":[
    r("phenyl",null,"ester-organyl",[4,5,6,7,8,9]),
    r("benzoate","benzoato","ester-acid",[1,2,10,11,12,13,14,15]),
    r(null,"de fenilo","ester-organyl",[4,5,6,7,8,9])],
  "tertiary amine":[
    r("N","N","04",[4]),r("ethyl","etil","04",[4,6,7]),
    r("N","N","04",[4]),r("methyl","metil","04",[4,5]),
    r("propan","propan","02",[1,2,3]),r("1-amine","1-amina","01",[3,4,5,6])],
  heterocycle:[r("morpholine","morfolina","02",ring)],
  "specified alkene":[
    r("2E","2E","06",[2,3]),r("but","but","02",[1,2,3,4]),r("2-ene","2-eno","07",[2,3])],
  "aryl acid":[
    r(null,"ácido","01",[11,12,13]),
    r("4","4","03",[5],[[4,5]]),
    r("-(2-methylpropyl)phenyl","-(2-metilpropil)fenil","05",[1,2,3,4,5,6,7,8,14,15],[[8,9]]),
    r("propan",null,"02",[9,10,11,12,13]),
    r(null,"propan","02",[9,10,11]),
    r("oic acid","oico","01",[11,12,13])],
  "complex alcohol":[
    r("1","1","03",[10]),r("4","4","06",[5]),r("2","2","05",[3]),
    r("-methoxyethyl)phenoxy]","-metoxietil)fenoxi]","08",[1,2,3,4,5,6,7,8,9,18,19],[[10,9]]),
    r("3","3","03",[13]),r("-(propan-","-(propan-","08",[14,15,16,17],[[13,14]]),
    r("2","2","07",[15]),r("-ylamino)","-ilamino)","08",[14,15,16,17],[[13,14]]),
    r("propan-","propan-","02",[10,11,13]),r("2","2","03",[11]),r("ol","ol","01",[11,12])],
};
