#!/usr/bin/env python3
"""Retrospective hydroxylation-domain and replica-blocked structural transfer.
Download the public original archive into memory; no extracted files or paid compute.
A harmonic structural marginal is fitted, not a validated collagen mechanical law.
"""
import argparse, hashlib, io, itertools, json, math, urllib.request, zipfile
import numpy as np
from scipy.optimize import least_squares
from numpy.polynomial.legendre import leggauss

URL="https://snt5382-research-downloads.stochasticcockatoo.chatgpt.site/collagen_lammps_calibration.zip"
SHA="625f1ce665c9cdf1e041c1cdd264e7d6ca046baab8ff720d282beae8072cc2f5"
ROOT="collagen_lammps_calibration/"
CONDS=["HYP_none","HYP_partial_distributed","HYP_partial_clustered","HYP_native"]
COORDS=["bond1","bond2","bond3","angle1","angle2"]
KBT=0.00198720425864083*310
NODES,WEIGHTS=leggauss(640)

def read_input(local=None):
    raw=open(local,"rb").read() if local else urllib.request.urlopen(URL,timeout=60).read()
    assert hashlib.sha256(raw).hexdigest()==SHA, "Archive changed"
    z=zipfile.ZipFile(io.BytesIO(raw))
    manifest=z.read(ROOT+"SHA256SUMS.txt").decode()
    checks={}
    for line in manifest.splitlines():
        if not line.strip(): continue
        sha,name=line.split(None,1);name=name.strip().lstrip("*")
        checks[name]=hashlib.sha256(z.read(ROOT+name)).hexdigest()==sha
    assert all(checks.values())
    data={}
    for c in CONDS:
        for r in range(3):
            name=f"inputs/{c}_r{r}.npz"
            assert checks[name]
            a=np.load(io.BytesIO(z.read(ROOT+name)),allow_pickle=False)
            xyz=a["coordinates_A"];t=a["time_ps"]
            assert xyz.shape==(101,4,3) and np.isfinite(xyz).all()
            assert np.allclose(t,np.linspace(0,20,101))
            b=np.diff(xyz,axis=1); length=np.linalg.norm(b,axis=-1)
            assert np.min(length)>0
            th=np.arccos(np.clip(-np.sum(b[:,:-1]*b[:,1:],axis=-1)/(length[:,:-1]*length[:,1:]),-1,1))
            data[c,r]=np.concatenate([length,th],axis=-1)
    prov=json.loads(z.read(ROOT+"inputs/projection_manifest.json")); assert len(prov)==12
    return data,len(checks),prov

def mw(zs):
    # Each whole trajectory contributes equally (equal 101-frame windows).
    return np.mean([np.mean(z,axis=0) for z in zs],axis=0),np.mean([np.mean(z*z,axis=0) for z in zs],axis=0)

def fit(mu,second,kind):
    sd=float(np.sqrt(max(1e-14,second-mu*mu)))
    lo=max(0.,mu-max(2.,12.*sd)) if kind=="bond" else 0.
    hi=mu+max(2.,12.*sd) if kind=="bond" else np.pi
    q=(NODES+1)*(hi-lo)/2+lo
    jw=WEIGHTS*(hi-lo)/2*(q*q if kind=="bond" else np.sin(q))
    def moments(K,q0):
        a=-K*(q-q0)**2/KBT;w=jw*np.exp(a-a.max());w/=w.sum()
        m=np.sum(w*q);v=np.sum(w*(q-m)**2)
        return m,np.sqrt(v)
    def residual(v):
        m,s=moments(np.exp(v[0]),v[1]);return [(m-mu)/sd,np.log(s/sd)]
    opt=least_squares(residual,[np.log(KBT/(2*sd*sd)),mu],bounds=([-12.,0.],[22.,30. if kind=="bond" else np.pi]),xtol=1e-12,ftol=1e-12,gtol=1e-12,max_nfev=600)
    K=float(np.exp(opt.x[0]));q0=float(opt.x[1]);m,s=moments(K,q0)
    # Continuous equilibrium marginal quantiles with trapezoidal integration.
    grid=np.linspace(lo,hi,4097);a=-K*(grid-q0)**2/KBT
    p=(grid*grid if kind=="bond" else np.sin(grid))*np.exp(a-a.max())
    cdf=np.r_[0,np.cumsum((p[:-1]+p[1:])/2)];cdf/=cdf[-1]
    return {"K":K,"q0":q0,"mean":float(m),"sd":float(s),"fit_residual":float(np.linalg.norm(opt.fun)), "fit_pass":bool(opt.success and np.linalg.norm(opt.fun)<=.25), "boundary":bool(np.any(opt.active_mask)), "cdf":cdf,"grid":grid}

def score(pred,test,scale):
    # W1 approximation at empirical order statistics' midpoint probabilities.
    quant=(np.arange(len(test))+.5)/len(test)
    pq=np.column_stack([np.interp(quant,p["cdf"],p["grid"]) for p in pred])
    w1=np.mean(abs(pq-np.sort(test,axis=0)),axis=0)
    me=np.abs(np.array([p["mean"] for p in pred])-test.mean(0))
    se=np.abs(np.array([p["sd"] for p in pred])-test.std(0))
    return {"w1_raw":w1.tolist(),"w1_scaled":(w1/scale).tolist(),"w1_scaled_mean":float(np.mean(w1/scale)), "mean_abs_raw":me.tolist(),"mean_scaled_mean":float(np.mean(me/scale)), "width_abs_raw":se.tolist(),"width_scaled_mean":float(np.mean(se/scale)), "bond_w1_A":float(w1[:3].mean()),"angle_w1_rad":float(w1[3:].mean())}

def evaluate(data):
    rows=[]
    for c in CONDS:
        for test_r in range(3):
            # Hold out target condition AND matching replica index across source conditions.
            # This extra block is conservative; distinct trajectories still share a scaffold.
            sources=[data[s,r] for s in CONDS if s!=c for r in range(3) if r!=test_r]
            scale=np.sqrt(np.mean([np.var(z,axis=0) for z in sources],axis=0))
            assert min(scale)>0
            src_mu,src_second=mw(sources)
            rest=[r for r in range(3) if r!=test_r]
            test=data[c,test_r]
            for m in [0,1,2]:
                for adapted in itertools.combinations(rest,m):
                    opts={"source_only":(src_mu,src_second)}
                    if m:
                        t_mu,t_second=mw([data[c,r] for r in adapted])
                        opts["target_only"]=(t_mu,t_second)
                        # One fixed source pseudo-replica; no fitted/tuned weight.
                        opts["source_adapted"]=((src_mu+m*t_mu)/(m+1),(src_second+m*t_second)/(m+1))
                    for method,(mu,sec) in opts.items():
                        p=[fit(mu[j],sec[j],"bond" if j<3 else "angle") for j in range(5)]
                        row={"condition":c,"test_replica":test_r,"target_adapt_replicas":list(adapted),"m":m,"method":method,"source_groups":[f"{s}_r{r}" for s in CONDS if s!=c for r in range(3) if r!=test_r],"source_within_replica_sd":scale.tolist(),
                             "target_window_ps":20,"scores":score(p,test,scale),"test_first_half":score(p,test[:50],scale),"test_last_half":score(p,test[50:],scale),
                             "fit_receipts":[{k:v for k,v in q.items() if k not in ["cdf","grid"]} for q in p]}
                        rows.append(row)
    return rows

def summary(rows):
    # Different adaptation choices for one test replica are correlated. Average them first.
    # Then weight 12 held-out test replica windows equally, and summarize each domain.
    keys=["w1_scaled_mean","mean_scaled_mean","width_scaled_mean","bond_w1_A","angle_w1_rad"]
    out={}
    for m in [0,1,2]:
        out[str(m)]={}
        for method in ["source_only","target_only","source_adapted"]:
            subset=[r for r in rows if r["m"]==m and r["method"]==method]
            if not subset:continue
            group=[]
            for c in CONDS:
                for r in range(3):
                    rr=[u for u in subset if u["condition"]==c and u["test_replica"]==r]
                    group.append({"condition":c,"test_replica":r,**{k:float(np.mean([x["scores"][k] for x in rr])) for k in keys},
                                  "first_half_w1":float(np.mean([x["test_first_half"]["w1_scaled_mean"] for x in rr])),
                                  "last_half_w1":float(np.mean([x["test_last_half"]["w1_scaled_mean"] for x in rr]))})
            per_cond={c:{k:float(np.mean([x[k] for x in group if x["condition"]==c])) for k in keys} for c in CONDS}
            out[str(m)][method]={"n_evaluated_choice_rows":len(subset),"n_heldout_replica_windows":len(group),"mean":{k:float(np.mean([x[k] for x in group])) for k in keys+["first_half_w1","last_half_w1"]},"per_condition":per_cond,"per_heldout_replica":group,"fit_receipt_gate_failures":sum(not q["fit_pass"] for x in subset for q in x["fit_receipts"]),"fit_receipt_boundary_count":sum(q["boundary"] for x in subset for q in x["fit_receipts"])}
        if m:
            t=out[str(m)]["target_only"];a=out[str(m)]["source_adapted"];s=out[str(m)]["source_only"]
            deltas=[tr["w1_scaled_mean"]-ar["w1_scaled_mean"] for tr,ar in zip(t["per_heldout_replica"],a["per_heldout_replica"])]
            out[str(m)]["w1_transfer_gain"]={"absolute":t["mean"]["w1_scaled_mean"]-a["mean"]["w1_scaled_mean"],"relative_percent":100*(1-a["mean"]["w1_scaled_mean"]/t["mean"]["w1_scaled_mean"]),"improved_heldout_replicas":sum(v>0 for v in deltas),"worse_heldout_replicas":sum(v<0 for v in deltas),"per_condition":{c:t["per_condition"][c]["w1_scaled_mean"]-a["per_condition"][c]["w1_scaled_mean"] for c in CONDS}}
    return out
def compact_output(rows,checks):
    su=summary(rows)
    return {"archive_url":URL,"archive_sha256":SHA,"verified_manifest_members":checks,"n_conditions":4,"n_windows":12,"frames_per_window":101,
"summary":{m:{k:({j:v for j,v in x.items() if j!="per_heldout_replica"} if k!="w1_transfer_gain" else x) for k,x in y.items()} for m,y in su.items()},
"fold_columns":["condition","test_replica","m","target_adapt_replicas","method","w1_scaled_mean","mean_scaled_mean","width_scaled_mean","bond_w1_A","angle_w1_rad","first_half_w1","last_half_w1","fit_gate_failures","boundary_count"],"fold_rows":[[r["condition"],r["test_replica"],r["m"],",".join(map(str,r["target_adapt_replicas"])),r["method"],*[round(r["scores"][k],9) for k in ["w1_scaled_mean","mean_scaled_mean","width_scaled_mean","bond_w1_A","angle_w1_rad"]],round(r["test_first_half"]["w1_scaled_mean"],9),round(r["test_last_half"]["w1_scaled_mean"],9),sum(not q["fit_pass"] for q in r["fit_receipts"]),sum(q["boundary"] for q in r["fit_receipts"])] for r in rows]}
def main():
    ap=argparse.ArgumentParser();ap.add_argument("--archive");ap.add_argument("--summary-only",action="store_true");ap.add_argument("--compact",action="store_true");ap.add_argument("--csv",action="store_true");args=ap.parse_args()
    data,checks,prov=read_input(args.archive);rows=evaluate(data)
    if args.compact or args.csv:
        co=compact_output(rows,checks)
        if args.csv:
            import csv,sys
            w=csv.writer(sys.stdout);w.writerow(co["fold_columns"]);w.writerows(co["fold_rows"])
        else: print(json.dumps(co,indent=2,allow_nan=False))
        return
    out={"experiment":"hydroxylation-domain structural marginal transfer","archive_url":URL,"archive_sha256":SHA,"verified_manifest_members":checks,"input_condition_count":4,"reference_replica_windows":12,"frames_per_window":101,"physical_scope":"Retrospective fit of marginal equilibrium harmonic distributions to short atomistic projected windows; no newly measured mechanics, hydrated crosslink law, or blind experimental validation. Shared short peptide context, not independent conformer starts.","coordinates":COORDS,"coordinate_units":["angstrom","angstrom","angstrom","radian","radian"],"summary":summary(rows),"source_trajectory_manifest":prov}
    if not args.summary_only:out["rows"]=rows
    print(json.dumps(out,indent=2,allow_nan=False))
if __name__=="__main__":main()
