"""Step 9: per-criterion scores and an equal-weight mean rank -> results/ranking.json

Lower is better for every criterion.  A pucker population is scored only if every force field sampled it (at least
analysis.MIN_TRANSITIONS pucker transitions in that system); otherwise a ring that never moved would be scored on its
starting structure.  With the current runs this removes both Hyp pucker criteria: the dipeptide because the CHARMM rings
never flip, the helix because ff19SB, C36m and C36mGP flip once or not at all.  Force fields with equal mean rank are
ordered by the first unscored pucker criterion that all of the tied ones did sample.  The first published version scored
all six criteria; its numbers are kept under "superseded_six_criteria".

The psi-scan error is reported but not ranked on: all five force fields sit
within 0.45 kcal/mol of each other there, which is inside the DFT method noise.
"""
import json
import os
import sys

import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from hypbench import analysis as an  # noqa: E402
from hypbench.ffreg import FORCEFIELDS, ROOT  # noqa: E402

R = os.path.join(ROOT, "results")
q = json.load(open(os.path.join(R, "qm_vs_mm.json")))
m = json.load(open(os.path.join(R, "md_summary.json")))
FFS = list(FORCEFIELDS)
ref = m["reference"]
crit = {}
crit["dft_pucker_scan_rmse_kcal"] = {ff: q["scans"]["pucker"]["rmse"][ff] for ff in FFS}
crit["dft_six_conformer_rmse_kcal"] = {ff: q["conformers"]["rmse_centered"][ff] for ff in FFS}
crit["hyp_endo_abs_err_dipeptide"] = {ff: abs(m["runs"][f"dipeptide_{ff}"]["residues"]["HYP"]["endo"] - ref["hyp_endo_exp"]) for ff in FFS}
crit["hyp_endo_abs_err_helix"] = {ff: abs(m["runs"][f"helix_{ff}"]["residues"]["HYP"]["endo"] - ref["hyp_endo_exp"]) for ff in FFS}
crit["pro_endo_abs_err_helix"] = {ff: abs(m["runs"][f"helix_{ff}"]["residues"]["PRO"]["endo"] - ref["pro_endo_exp"]) for ff in FFS}


def bb_dev(ff):
    d = []
    for rn, (phi, psi) in ref["crystal_phi_psi"].items():
        r = m["runs"][f"helix_{ff}"]["residues"][rn]
        d += [abs((r["phi_mean"] - phi + 180) % 360 - 180), abs((r["psi_mean"] - psi + 180) % 360 - 180)]
    return float(np.mean(d))


crit["backbone_phi_psi_mad_deg_helix"] = {ff: bb_dev(ff) for ff in FFS}
# pucker criteria -> the run and residue class whose sampling they depend on
PUCKER = {"hyp_endo_abs_err_dipeptide": ("dipeptide", "HYP"), "hyp_endo_abs_err_helix": ("helix", "HYP"),
          "pro_endo_abs_err_helix": ("helix", "PRO")}


def stats(c, ff):
    system, rn = PUCKER[c]
    return m["runs"][f"{system}_{ff}"]["residues"][rn]


transitions = {c: {ff: stats(c, ff)["n_transitions"] for ff in FFS} for c in PUCKER}
scored = [c for c in crit if c not in PUCKER or all(an.is_sampled(stats(c, ff)) for ff in FFS)]
unranked = {"dft_psi_scan_rmse_kcal": {ff: q["scans"]["psi_exo"]["rmse"][ff] for ff in FFS}}


def ranks(vals, tol):
    """Average ranks; values closer than `tol` are treated as tied."""
    order = sorted(FFS, key=lambda f: vals[f])
    groups, cur = [], [order[0]]
    for f in order[1:]:
        if vals[f] - vals[cur[0]] <= tol:
            cur.append(f)
        else:
            groups.append(cur)
            cur = [f]
    groups.append(cur)
    out, pos = {}, 1
    for g in groups:
        r = pos + (len(g) - 1) / 2
        for f in g:
            out[f] = r
        pos += len(g)
    return out


TOL = dict(dft_pucker_scan_rmse_kcal=0.1, dft_six_conformer_rmse_kcal=0.1, hyp_endo_abs_err_dipeptide=0.02,
           hyp_endo_abs_err_helix=0.02, pro_endo_abs_err_helix=0.02, backbone_phi_psi_mad_deg_helix=0.5)
rk = {c: ranks(v, TOL[c]) for c, v in crit.items()}


def mean_over(names):
    return {ff: float(np.mean([rk[c][ff] for c in names])) for ff in FFS}


mean_rank = mean_over(scored)
dft_rank = mean_over([c for c in scored if c.startswith("dft")])
exp_rank = mean_over([c for c in scored if not c.startswith("dft")])

order, tie_breaks = [], []
for value in sorted(set(mean_rank.values())):
    tied = [ff for ff in FFS if mean_rank[ff] == value]
    if len(tied) > 1:
        usable = [c for c in crit if c not in scored and all(an.is_sampled(stats(c, ff)) for ff in tied)]
        if usable:
            tied.sort(key=lambda f: crit[usable[0]][f])
            tie_breaks.append(dict(tied=tied, mean_rank=value, criterion=usable[0]))
    order += tied

out = dict(criteria=crit, scored_criteria=scored, unscored_criteria=[c for c in crit if c not in scored],
           min_transitions=an.MIN_TRANSITIONS, pucker_transitions=transitions, unranked=unranked, ranks=rk,
           mean_rank=mean_rank, mean_rank_dft_only=dft_rank, mean_rank_experiment_only=exp_rank, order=order,
           tie_breaks=tie_breaks, tie_tolerances=TOL,
           superseded_six_criteria=dict(note="first published version; scored unsampled Hyp pucker, do not use",
                                        mean_rank=mean_over(list(crit))))
json.dump(out, open(os.path.join(R, "ranking.json"), "w"), indent=1)
for c, v in {**crit, **unranked}.items():
    tag = "scored" if c in scored else "NOT scored"
    print(f"{c:34s} {tag:10s}", "  ".join(f"{ff} {v[ff]:.2f}" for ff in FFS))
for name, v in (("scored criteria", mean_rank), ("DFT only", dft_rank), ("experiment", exp_rank)):
    print(f"mean rank ({name})", {k: round(x, 2) for k, x in v.items()})
print("order:", order, "| tie breaks:", tie_breaks)
