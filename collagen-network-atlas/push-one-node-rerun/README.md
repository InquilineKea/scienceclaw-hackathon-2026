# Pushing one node: 200-seed rerun

How many modes does a network need to answer a push on one interior node, compared
with stretching the whole sheet? This follows up the "Push one node" view on
`operator-substrate.html`. The plan, with its predictions, is in `PLAN.md` and was
written before these networks were run.

## Run it

Needs Node and Python 3 with NumPy. From this folder:

    node networks.cjs sizes > sizes.jsonl
    node networks.cjs links > links.jsonl
    python3 push.py sizes.jsonl per-network-results.csv
    python3 push.py links.jsonl added-links-results.csv
    python3 summary.py per-network-results.csv added-links-results.csv

It took about half a minute on 4 CPU cores. The network files (about 170 MB) are
left out because `networks.cjs` rebuilds them.

## What came out

Percent of all modes needed for 90% of the response at 14 x 14 nodes, the mean over
stable networks (95% interval from resampling seeds):

| Held | Networks | Stable of 200 | Push one node | Random load | Stretch the sheet |
|---|---|---|---|---|---|
| Whole perimeter | Aligned | 169 | 2.5 (2.5 to 2.6) | 8.4 | 32.1 |
| Whole perimeter | Modular | 46 | 9.9 (9.4 to 10.4) | 22.6 | 30.9 |
| Whole perimeter | Isotropic | 78 | 19.6 (19.5 to 19.8) | 27.8 | 40.6 |
| Left and right faces | Aligned | 169 | 2.2 (2.2 to 2.3) | 7.6 | 30.3 |
| Left and right faces | Modular | 24 | 8.0 (7.5 to 8.5) | 14.6 | 30.3 |
| Left and right faces | Isotropic | 25 | 16.4 (16.1 to 16.7) | 21.4 | 32.6 |
| Bottom and top faces | Aligned | 0 | not measurable | | |
| Bottom and top faces | Modular | 22 | 7.4 (6.8 to 8.1) | 14.9 | 29.9 |
| Bottom and top faces | Isotropic | 26 | 16.8 (16.5 to 17.1) | 20.5 | 33.4 |

- Both predictions held with the whole perimeter fixed: aligned is below modular,
  modular is below isotropic, and a push needs a smaller share than a stretch.
- The same holds with two faces fixed wherever it can be measured. Aligned networks
  fixed only at the bottom and top have loose rows, so most of their nodes have
  nothing to push against. At 6 x 6, 61 of 200 are stable, and none are at larger sizes.
- Part of the small count comes from the stiffness spectrum: random loads need fewer
  modes than a stretch too. A push needs fewer again in every row above.
- Keeping all 200 networks and leaving out only the pushes that move a loose part
  gives the same whole-perimeter values: 2.5, 9.8 and 19.5.
- Weighting nodes by fibre instead of equally changes those three by less than 1 point
  (by up to about 1.1 with two faces fixed).

Adding links between the rows of aligned 14 x 14 networks, with total fibre fixed:

| Links added | 0 | 2 | 4 | 8 | 16 | 32 | 64 |
|---|---|---|---|---|---|---|---|
| Push one node, percent of modes | 2.5 | 2.7 | 2.9 | 3.4 | 4.2 | 5.4 | 7.3 |

The share climbs steadily, with no jump when the first links go in.

## Limits

- Small two-dimensional spring networks at rest: no mass, damping or time, and no
  measured material.
- The difference is small in small isotropic networks. At 6 x 6, the size used on the
  page, they need 39% for a push and 44% for a stretch with the perimeter fixed, and
  34% against 33% with only the left and right faces fixed.
- This generator makes almost no stable networks at 20 x 20, so 14 x 14 is the
  largest size here, and few modular and isotropic ones pass even there.
- The added links carry no bending stiffness of their own.
