// Build the networks for the 200-seed rerun with this repo's own generator and corrugation formula.
// Usage: node networks.cjs check > check.jsonl    (the original seeds 17, 29, 43)
//        node networks.cjs fresh > fresh.jsonl    (seeds 1001 to 1200)
const fs = require('fs'), path = require('path');
const atlas = path.join(__dirname, '..');
const root = {};
Function('globalThis', 'module', fs.readFileSync(path.join(atlas, 'model.js'), 'utf8'))(root, undefined);
const M = root.CollagenAtlas;
// geometryVariant is lifted from geometry-controls.mjs, which runs its full study when imported.
const src = fs.readFileSync(path.join(atlas, 'geometry-controls.mjs'), 'utf8');
const s = src.indexOf('function geometryVariant'), e = src.indexOf('function affine(');
if (s < 0 || e < s) throw Error('geometryVariant not found in geometry-controls.mjs');
const geometryVariant = Function(src.slice(s, e) + ';return geometryVariant')();
const slim = (g, tag) => JSON.stringify({ ...tag, N: g.N, X: g.X,
  edges: g.edges.map(({ i, j, L, A }) => ({ i, j, L, A })),
  hinges: g.hinges.map(({ i, j, k, K }) => ({ i, j, k, K })) });
const fresh = Array.from({ length: 200 }, (_, i) => 1001 + i);
const sets = { check: [['aligned', 'modular'], [17, 29, 43]], fresh: [['aligned', 'modular', 'isotropic'], fresh] };
const set = sets[process.argv[2]];
if (!set) throw Error('Say which set: check or fresh');
const out = [];
for (const family of set[0]) for (const seed of set[1]) {
  const base = M.build(family, seed);
  for (const amp of [0, .065, .13]) out.push(slim(amp ? geometryVariant(base, amp) : base, { family, seed, amp }));
}
process.stdout.write(out.join('\n'));
