#!/usr/bin/env bash
# Rebuild networks and rerun the simulations, in a scratch folder outside the repository.
# usage: bash rerun.sh SCRATCH_FOLDER quick|full
# quick: one size, a few networks, under a minute. full: everything in PROTOCOL.md, several hours on 4 cores.
# Needs Node, g++, and Python 3 with NumPy (pandas too, for the original scoring scripts).
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd); OUT=${1:?scratch folder}; MODE=${2:-quick}; export OPENBLAS_NUM_THREADS=1
mkdir -p "$OUT/run" "$OUT/repo"; OUT=$(cd "$OUT" && pwd); ln -sfn "$HERE/.." "$OUT/repo/collagen-network-atlas"   # the scripts expect ../repo
for d in bigger-networks fibre-laws; do for f in "$HERE"/$d/*.{js,py,cpp}; do cp "$f" "$OUT/run/"; done; done; cd "$OUT/run"   # analysis.py and feats.py are the same file in both folders
g++ -O3 -march=native -o solve solve.cpp -lpthread; g++ -O3 -march=native -o solve_law solve_law.cpp -lpthread; g++ -O3 -march=native -o solve_mix solve_mix.cpp -lpthread
T=$(nproc); A12=0,15,30,45,60,75,90,105,120,135,150,165; A6=0,30,60,90,120,150
if [ "$MODE" = quick ]; then
  node gen.js main_n6.txt 6 local 1001 1002; python3 feats.py main_n6.txt main_n6.feat.csv; ./solve main_n6.txt main_n6.csv "$T" 240 1 $A12
  node arch.js a14.txt 14 1 2 1; python3 featlaw.py a14.txt feat_base_n14.csv .08 1; for l in base real; do ./solve_law $l a14.txt ${l}_n14.csv "$T" 240 1 $A6; done
  echo "Compare main_n6.csv, base_n14.csv and real_n14.csv here with the same rows in failure-followup-runs.zip."; exit
fi
for n in 6 10 14 20; do node gen.js main_n$n.txt $n local 1001 1040; python3 feats.py main_n$n.txt main_n$n.feat.csv; ./solve main_n$n.txt main_n$n.csv "$T" 240 1 $A12; done
for p in "10 5" "14 5" "20 3"; do set -- $p; node arch.js arch_n$1.txt $1 1 60 $2; python3 feats.py arch_n$1.txt arch_n$1.feat.csv; ./solve arch_n$1.txt arch_n$1.csv "$T" 240 1 $A12; done
awk '/^NET/{split($2,a,"_");k=(a[4]<3)} k' arch_n14.txt > a14.txt; cp arch_n10.txt a10.txt; cp arch_n20.txt a20.txt; node arch.js new14.txt 14 61 120 3
for n in 10 14 20; do python3 weld.py a$n.txt w$n.txt; for x in "base .08 1" "hooke 1 1" "bend10 .08 10" "bend01 .08 .1" "burla 1 1.25"; do set -- $x; python3 featlaw.py a$n.txt feat_$1_n$n.csv $2 $3; done; python3 featlaw.py w$n.txt feat_weld_n$n.csv .08 1; done
python3 featlaw.py new14.txt newfeat_base.csv .08 1; python3 featlaw.py new14.txt newfeat_burla.csv 1 1.25
for l in base real burla hooke bundle early broad plastic threephase ropes weld bend10 bend01 wlc linear late energy nobuckle toevar oneatatime; do for n in 10 14; do a=$A6; [ $n = 10 ] && a=$A12; f=a$n.txt; [ $l = weld ] && f=w$n.txt; ./solve_law $l $f ${l}_n$n.csv "$T" 240 1 $a; done; done
for l in base real burla; do ./solve_law $l a20.txt ${l}_n20.csv "$T" 240 1 $A6; done
for l in base real burla bundle; do ./solve_law $l new14.txt new_$l.csv "$T" 240 1 $A6; done
for l in mix_bps mix_3ps mix_3bs mix_3bp mix_bs mix_bp mix_S mix_B; do ./solve_mix $l a10.txt ${l}_n10.csv "$T" 240 1 $A6; done; ./solve_mix mix_S a14.txt mix_S_n14.csv "$T" 240 1 $A6; ./solve_mix mix_S new14.txt new_mix_S.csv "$T" 240 1 $A6
