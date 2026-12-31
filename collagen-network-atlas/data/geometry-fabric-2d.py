"""Recompute 2D fabric from saved docs/spectral-mode-transfer.html.
python geometry-fabric-2d.py spectral-mode-transfer.html
"""
import json,re,numpy as np,sys
from pathlib import Path
d=json.loads(re.search(r'<script type="application/json" id="dataset">(.*?)</script>',Path(sys.argv[1]).read_text(),re.S).group(1))
rows=[]
for g in d["graphs"]:
    X=np.array(g["X"]).reshape(-1,2); e=np.asarray(g["edges"])[:,:2]; dv=X[e[:,1]]-X[e[:,0]]; L=np.linalg.norm(dv,axis=1);a=dv/L[:,None]
    ev=np.linalg.eigvalsh(a.T@a/len(a));evw=np.linalg.eigvalsh((a*L[:,None]).T@a/L.sum())
    rows.append(dict(f=g["f"],seed=g["seed"],E=len(e),unweighted=float(ev[1]-ev[0]),weighted=float(evw[1]-evw[0]),ratio=float(evw[1]/evw[0]),cuts=g["cuts"],xcuts=g["xcuts"]))
print(json.dumps(rows,indent=2))
