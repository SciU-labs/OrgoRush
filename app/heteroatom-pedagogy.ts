import type { GeneratedMolecule } from "./name-to-molecule.ts";
import { acylOxygenRole } from "./acyl-oxygen.ts";

export type HeteroatomRole = "hydroxyl" | "phenolic-hydroxyl" | "carboxyl" | "ester" | "amide"
  | "carbonyl" | "ether" | "amine" | "ring-nitrogen" | "ring-oxygen" | "nitro" | "halogen";
export type HeteroatomEvidence = {
  role: HeteroatomRole; center: number; atomIds: number[]; bondIds: [number,number][];
  attachment?: { parent: number; joining: number };
};

/** Classify connected chemical roles before considering naming scope. Composite
 * groups consume their heteroatoms so that an acid OH is never an alcohol. */
export function heteroatomEvidence(graph: GeneratedMolecule, parentIds: readonly number[] = []): HeteroatomEvidence[] {
  const atoms=new Map(graph.atoms.map(a=>[a.id,a]));
  const element=(id:number)=>atoms.get(id)?.element??"C";
  const charge=(id:number)=>atoms.get(id)?.charge??0;
  const neighbors=(id:number)=>graph.bonds.flatMap(([a,b,o=1])=>a===id?[{id:b,order:o}]:b===id?[{id:a,order:o}]:[]);
  const ring=(id:number)=>graph.rings?.some(r=>r.atomIds.includes(id))??false;
  const aromatic=(id:number)=>graph.rings?.some(r=>r.kind==="aromatic"&&r.atomIds.includes(id))??false;
  const parent=new Set(parentIds), used=new Set<number>(), result:HeteroatomEvidence[]=[];
  function add(role:HeteroatomRole,center:number,ids:number[],edges:[number,number][],joining?:number) {
    const unique=[...new Set(ids)];
    for(const id of unique) if(element(id)!=="C")used.add(id);
    const boundary=joining===undefined||parent.has(joining)?undefined:neighbors(joining).filter(n=>parent.has(n.id)&&n.order===1);
    result.push({role,center,atomIds:unique,bondIds:edges,...(boundary?.length===1?{attachment:{parent:boundary[0]!.id,joining:joining!}}:{})});
  }
  for(const atom of graph.atoms.filter(a=>element(a.id)==="N"&&charge(a.id)===1)){
    const ns=neighbors(atom.id),os=ns.filter(n=>element(n.id)==="O"&&neighbors(n.id).length===1);
    if(ns.length===3&&os.length===2&&os.some(n=>n.order===2&&charge(n.id)===0)
      &&os.some(n=>n.order===1&&charge(n.id)===-1)&&ns.some(n=>element(n.id)==="C"&&n.order===1)){
      const carbon=ns.find(n=>element(n.id)==="C")!.id;
      add("nitro",atom.id,[atom.id,...os.map(n=>n.id)],[...os.map(n=>[atom.id,n.id] as [number,number]),[carbon,atom.id]],atom.id);
    }
  }
  for(const atom of graph.atoms.filter(a=>element(a.id)==="C"&&charge(a.id)===0)){
    const ns=neighbors(atom.id),oxo=ns.filter(n=>element(n.id)==="O"&&n.order===2&&!charge(n.id)&&neighbors(n.id).length===1);
    if(oxo.length!==1)continue;
    const o=oxo[0]!.id;
    const oxygens=ns.filter(n=>n.order===1&&element(n.id)==="O");
    for(const oxygen of oxygens) used.add(oxygen.id);
    const single=oxygens[0] ?? ns.find(n=>n.order===1&&!charge(n.id)&&element(n.id)==="N");
    if(single&&element(single.id)==="O"){
      const role=acylOxygenRole(graph,atom.id,single.id);
      if(role){
        const other=neighbors(single.id).find(n=>n.id!==atom.id);
        add(role,atom.id,[atom.id,o,single.id],
          [[atom.id,o],[atom.id,single.id],...other?[[single.id,other.id] as [number,number]]:[]],other?single.id:undefined);
        continue;
      }
    }
    if(single&&element(single.id)==="N"){
      add("amide",single.id,[atom.id,o,single.id],[[atom.id,o],[atom.id,single.id]],single.id);continue;
    }
    add("carbonyl",o,[atom.id,o],[[atom.id,o]]);
  }
  for(const atom of graph.atoms){
    const id=atom.id,e=element(id),ns=neighbors(id);
    if(used.has(id)||charge(id))continue;
    if(ring(id)&&(e==="N"||e==="O")){
      add(e==="N"?"ring-nitrogen":"ring-oxygen",id,[id],ns.filter(n=>ring(n.id)).map(n=>[id,n.id] as [number,number]));continue;
    }
    if(e==="O"&&ns.every(n=>n.order===1&&element(n.id)==="C")){
      if(ns.length===1)add(aromatic(ns[0]!.id)?"phenolic-hydroxyl":"hydroxyl",id,[id,ns[0]!.id],[[id,ns[0]!.id]]);
      else if(ns.length===2)add("ether",id,[id,...ns.map(n=>n.id)],ns.map(n=>[id,n.id] as [number,number]),id);
    } else if(e==="N"&&ns.length>0&&ns.length<=3&&ns.every(n=>n.order===1&&element(n.id)==="C"
      && !neighbors(n.id).some(edge=>edge.order===2&&element(edge.id)==="O"))){
      add("amine",id,[id,...ns.map(n=>n.id)],ns.map(n=>[id,n.id] as [number,number]),id);
    } else if(["F","Cl","Br","I"].includes(e)&&ns.length===1&&ns[0]!.order===1&&element(ns[0]!.id)==="C"){
      add("halogen",id,[id,ns[0]!.id],[[id,ns[0]!.id]],id);
    }
  }
  return result;
}

export function heteroatomRoleExplanation(e:HeteroatomEvidence,language:"en"|"es") {
  const messages:Record<HeteroatomRole,[string,string]>={
    hydroxyl:["The oxygen belongs to a hydroxyl group bonded to carbon.","El oxígeno pertenece a un grupo hidroxilo unido a carbono."],
    "phenolic-hydroxyl":["The hydroxyl oxygen is bonded directly to an aromatic ring carbon: this is a phenolic hydroxyl.","El oxígeno del hidroxilo está unido directamente a un carbono aromático y forma un hidroxilo fenólico."],
    carboxyl:["The carbonyl oxygen and hydroxyl oxygen belong to the same carboxyl group, –C(=O)OH.","El oxígeno carbonílico y el del hidroxilo pertenecen al mismo grupo carboxilo, –C(=O)OH."],
    ester:["The carbonyl oxygen is double-bonded to carbon. The other oxygen links the acyl carbon to the organic portion of the ester.","El oxígeno carbonílico está unido por doble enlace al carbono. El otro oxígeno conecta el carbono acílico con la porción orgánica del éster."],
    amide:["The nitrogen is bonded directly to the carbonyl carbon, forming the amide group –C(=O)N.","El nitrógeno está unido directamente al carbono carbonílico y forma el grupo amida –C(=O)N."],
    carbonyl:["The oxygen is double-bonded to carbon in a carbonyl group.","El oxígeno está unido por doble enlace al carbono del grupo carbonilo."],
    ether:["The oxygen connects two carbon groups through C–O–C.","El oxígeno conecta dos grupos carbonados mediante C–O–C."],
    amine:["The nitrogen is bonded to carbon in an amine group.","El nitrógeno está unido a carbono en un grupo amínico."],
    "ring-nitrogen":["The nitrogen is part of the ring skeleton.","El nitrógeno forma parte del esqueleto del anillo."],
    "ring-oxygen":["The oxygen is part of the ring skeleton.","El oxígeno forma parte del esqueleto del anillo."],
    nitro:["The nitro group is attached through nitrogen; its two oxygens belong to the same resonance-delocalized group.","El grupo nitro se une mediante nitrógeno. Sus dos oxígenos pertenecen al mismo grupo con deslocalización por resonancia."],
    halogen:["The halogen is bonded directly to carbon.","El halógeno está unido directamente a carbono."]
  };
  return messages[e.role][language==="en"?0:1];
}
