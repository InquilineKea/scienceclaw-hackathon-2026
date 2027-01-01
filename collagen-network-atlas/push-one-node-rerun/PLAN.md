# Plan for the push-one-node rerun

Written on December 31, 2026, before any of these networks were run.

## What was already seen

An exploratory run on seeds 1 to 20 (stable networks only, every perimeter node
held) gave these shares of all modes needed for 90% of the response to pushing one
interior node, at 14 x 14 nodes (288 modes): aligned 3%, modular 10%, isotropic
19%. A whole-sheet stretch needed about 30 to 40% at every size.

On those same 20 seeds I also counted how many networks are stable, to choose
sizes. Almost none are at 20 x 20 and none at 30 x 30, so the sizes stop at 14.

## Networks

Seeds 2001 to 2200, families aligned, modular and isotropic, 6, 8, 10 and 14 nodes
a side, 82/36 edges per node, from this repo's `model.js`. A network counts as
stable if its smallest eigenvalue is above 1e-9 of its largest, the rule used in
`static-restart-initialization.mjs`.

## Measure

For each network: the fewest modes that carry 90% of the response, for a push on
each interior node in four directions (0, 45, 90, 135 degrees). Take the median and
divide by the number of modes. The family value is the mean over stable networks,
with a 95% interval from resampling seeds (2,000 draws).

## Predictions, every perimeter node held

1. At 14 x 14, aligned is below modular and modular is below isotropic.
2. In every family at 14 x 14, a push needs a smaller share than a stretch.

## Checks

3. Random loads: 20 random force patterns on the same stiffness spectrum. If they
   need as few modes as a push, the small count comes from the spectrum and not
   from the push being local.
4. All 200 seeds: networks with loose parts are kept, and only the pushes that
   would move a loose part are left out. This tests whether dropping unstable
   networks creates the ordering.
5. Weighting nodes by their share of fibre instead of equally.

## Two faces held

Same networks and measure, holding both coordinates of the nodes on the left and
right faces, then on the bottom and top faces, as in
`static-restart-initialization.mjs`. The same interior nodes are pushed. No
prediction. The question is whether 1 and 2 still hold.

## Links between rows

Aligned networks at 14 x 14, adding 0, 2, 4, 8, 16, 32 and 64 of the shortest
missing links steeper than 45 degrees, with total fibre held fixed. A jump at the
first few links would point to rows joining up. A steady rise would point to a dial.
