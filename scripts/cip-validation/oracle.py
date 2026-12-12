"""Generate independent labels and certify the input-to-heavy-atom projection.
Run only in a separate diagnostic environment with rdkit==2025.9.6.
"""
import argparse
import json
from pathlib import Path

from rdkit import Chem, rdBase
from rdkit.Chem import rdCIPLabeler

VERSION = "2025.09.6"
PIN = "6b9f9db46dadc6749da8234b05164e1e0fb413b9"


def annotated(smiles):
    params = Chem.SmilesParserParams()
    params.removeHs = False
    mol = Chem.MolFromSmiles(smiles, params)
    if mol is None:
        return None
    indices = {}
    elements = []
    isotope_hydrogens = {}
    for a in mol.GetAtoms():
        if a.GetAtomicNum() != 1:
            elements.append(a.GetSymbol())
            indices[a.GetIdx() + 1] = len(elements)
        else:
            indices[a.GetIdx() + 1] = 0
            if a.GetIsotope():
                isotope_hydrogens[a.GetIdx()+1] = f"{a.GetIsotope()}H@{a.GetIdx()+1}"
    codes = {}
    bonds = []
    rings = set()
    for obj in [*mol.GetAtoms(), *mol.GetBonds()]:
        if obj.HasProp("_CIPCode"):
            obj.ClearProp("_CIPCode")
    rdCIPLabeler.AssignCIPLabels(mol, maxRecursiveIterations=1250000)
    for atom in mol.GetAtoms():
        if atom.HasProp("_CIPCode"):
            codes[str(atom.GetIdx()+1)] = atom.GetProp("_CIPCode")
    for bond in mol.GetBonds():
        a, b = sorted([bond.GetBeginAtomIdx()+1, bond.GetEndAtomIdx()+1])
        if bond.HasProp("_CIPCode"):
            codes[f"{a}-{b}"] = bond.GetProp("_CIPCode")
        if bond.IsInRing():
            rings.update([a,b])
        if indices[a] and indices[b]:
            bonds.append([indices[a], indices[b], "ar" if bond.GetIsAromatic() else int(bond.GetBondTypeAsDouble())])
    return dict(indices=indices, isotopeHydrogens=isotope_hydrogens, elements=elements, bonds=bonds, codes=codes, rings=sorted(rings))


def equivalent_end(smiles, unit):
    if len(unit) != 2:
        return False
    mol = Chem.AddHs(Chem.MolFromSmiles(smiles))
    a, b = (i-1 for i in unit)
    bond = mol.GetBondBetweenAtoms(a, b)
    if bond is None or bond.GetBondType() != Chem.BondType.DOUBLE:
        return False
    for marker, center in enumerate((a,b), 1):
        mol.GetAtomWithIdx(center).SetAtomMapNum(marker)
    classes = Chem.CanonicalRankAtoms(mol, breakTies=False, includeChirality=True, includeAtomMaps=True)
    for center, other in ((a,b),(b,a)):
        ligands = [n.GetIdx() for n in mol.GetAtomWithIdx(center).GetNeighbors() if n.GetIdx() != other]
        if len(ligands) == 2 and classes[ligands[0]] == classes[ligands[1]]:
            return True
    return False


def reviewed(case):
    graph = annotated(case["smiles"])
    unit = case["unit"]
    key = "-".join(map(str, unit))
    expected = graph["codes"].get(key)
    if expected is None and not equivalent_end(case["smiles"], unit):
        raise ValueError(f"No independent descriptor for {case['id']}")
    mapping = graph.pop("indices")
    def mapped(i):
        return mapping.get(i) or graph['isotopeHydrogens'].get(i) or None
    identity = Chem.MolToSmiles(Chem.MolFromSmiles(case["smiles"]), isomericSmiles=True)
    return dict(case, identity=identity, expected=expected or "nonstereogenic", oracle="RDKit " + VERSION,
                unit=[mapped(i) for i in unit], topology={k:graph[k] for k in ("elements","bonds")},
                priorities=[[mapped(i) for i in side] for side in case["priorities"]] if case["priorities"] else None)


def external(directory):
    import subprocess
    # Read the pinned blob, independent of checkout, line endings or local edits.
    source = subprocess.check_output(["git","-C",str(directory),"show",PIN+":compounds.smi"]).decode()
    rows = []
    for line in source.splitlines():
        smiles, ident, labels, ref, types, rules, *_ = (line.split("\t") + [""]*6)
        try:
            graph = annotated(smiles)
        except (ValueError, RuntimeError):
            graph = None
        rows.append(dict(id=ident, smiles=smiles, labels=labels.split(), reference=ref,
                         types=types.split(",") if types else [], rules=rules.split(",") if rules else [],
                         graph=graph))
    if len(rows) != 300 or len({r["id"] for r in rows}) != 300:
        raise ValueError("Unexpected corpus manifest")
    return dict(revision=PIN, rdkit=VERSION, records=rows)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("output", type=Path)
    parser.add_argument("--external", type=Path)
    args = parser.parse_args()
    if rdBase.rdkitVersion != VERSION:
        raise SystemExit(f"Expected {VERSION}, found {rdBase.rdkitVersion}")
    source = Path(__file__).resolve().parents[2] / "tests/fixtures/cip-advanced/cases.json"
    result = external(args.external) if args.external else [reviewed(c) for c in json.loads(source.read_text(encoding="utf-8"))]
    if not args.external:
        identities = {r["id"]: r["identity"] for r in result}
        for row in result:
            if "equivalentTo" in row and identities[row["equivalentTo"]] != row["identity"]:
                raise ValueError(f"Variant does not preserve stereo identity: {row['id']}")
    args.output.write_bytes((json.dumps(result, indent=2, ensure_ascii=False)+"\n").encode())
