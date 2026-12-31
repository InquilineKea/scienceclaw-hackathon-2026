"""Paired modal energy entropy/MI audit of fixed-Hessian directional data.
Usage: python modal_coherence_audit.py operator-dominance-audit.json > modal-coherence-pairs.json
The source file is public docs/data/operator-dominance-audit.json, git blob
25ac66690e47bf024fa9b33e7660997260dbcaaa. NumPy only.
The measures concern normalized energy shares, not stochastic trajectories or actual goal alignment.
"""
import sys,json,hashlib,numpy as np
from pathlib import Path
raw=Path(sys.argv[1]).read_bytes()
sha=hashlib.sha1(f"blob {len(raw)}\0".encode()+raw).hexdigest()
assert sha=="25ac66690e47bf024fa9b33e7660997260dbcaaa"
data=json.loads(raw)["cases"]
def H(p):
    p=np.asarray(p);return -(p*np.log2(np.maximum(p,1e-300))).sum(-1)
def S(c):
    p=np.array([r["weights"] for r in c["dirs"]]);h=float(H(p.mean(0)));co=float(H(p).mean())
    return np.array([h,co,h-co])
rows=[]
for c in data:
    if c["arm"]=="fixed graph geometry" and c["condition"]!="amp0":
        src=next(a for a in data if a["arm"]==c["arm"] and a["family"]==c["family"] and a["seed"]==c["seed"] and a["condition"]=="amp0")
    elif c["arm"]=="orientation-matched topology" and c["condition"]!="original":
        src=next(a for a in data if a["arm"]==c["arm"] and a["family"]==c["family"] and a["seed"]==c["seed"] and a["condition"]=="original")
    else:continue
    a,b=S(src),S(c)
    rows.append(dict(arm=c["arm"],family=c["family"],seed=c["seed"],condition=c["condition"],src=a.tolist(),target=b.tolist(),delta=(b-a).tolist()))
print(json.dumps(dict(inputGitBlob=sha,metrics=["H(G) bits","H(G|theta) bits","I(theta;G) bits"],taskWeights="uniform 180 reconstructed angles; no trial randomization",paired=rows),indent=2))
