// Build the networks for the push-one-node rerun with this repo's own generator.
// Usage: node networks.cjs sizes > sizes.jsonl    (3 families, 4 sizes, seeds 2001 to 2200)
//        node networks.cjs links > links.jsonl    (aligned 14 x 14 with links added between rows)
//        node networks.cjs first > first.jsonl    (the exploratory seeds 1 to 20)
const fs = require('fs'), path = require('path');
const root = {};
Function('globalThis', 'module', fs.readFileSync(path.join(__dirname, '..', 'model.js'), 'utf8'))(root, undefined);
const M = root.CollagenAtlas;
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const build = (family, seed, n) => M.build(family, seed, { n, edges: Math.round(82 / 36 * n * n) });
const print = (g, tag) => fs.writeSync(1, JSON.stringify({ ...tag, N: g.N, X: g.X,
  edges: g.edges.map(({ i, j, L, A }) => ({ i, j, L, A })),
  hinges: g.hinges.map(({ i, j, k, K }) => ({ i, j, k, K })) }) + '\n');

// Add the m shortest missing links steeper than 45 degrees; every fibre thins so the total stays fixed.
// Existing hinges keep their nodes and are rescaled for the thinner fibre. New links carry no hinge.
function addLinks(g, m) {
  const have = new Set(g.edges.map(e => e.i * g.N + e.j)), miss = [];
  for (let i = 0; i < g.N; i++) for (let j = i + 1; j < g.N; j++) {
    const dx = g.X[2 * j] - g.X[2 * i], dy = g.X[2 * j + 1] - g.X[2 * i + 1];
    if (Math.abs(dy) > Math.abs(dx) && !have.has(i * g.N + j)) miss.push({ i, j, L: Math.hypot(dx, dy) });
  }
  miss.sort((a, b) => a.L - b.L || a.i - b.i || a.j - b.j);
  const add = miss.slice(0, m), before = g.edges.reduce((s, e) => s + e.L, 0);
  const thin = before / (before + add.reduce((s, e) => s + e.L, 0)), A = g.edges[0].A * thin;
  return { ...g, edges: [...g.edges, ...add].map(e => ({ ...e, A })), hinges: g.hinges.map(h => ({ ...h, K: h.K * thin })) };
}

const set = process.argv[2], families = ['aligned', 'modular', 'isotropic'], sizes = [6, 8, 10, 14];
if (set === 'sizes' || set === 'first') {
  for (const family of families) for (const n of sizes) for (const seed of set === 'sizes' ? range(2001, 2200) : range(1, 20))
    print(build(family, seed, n), { family, seed, n, links: 0 });
} else if (set === 'links') {
  for (const seed of range(2001, 2200)) {
    const g = build('aligned', seed, 14);
    for (const m of [0, 2, 4, 8, 16, 32, 64]) print(addLinks(g, m), { family: 'aligned', seed, n: 14, links: m });
  }
} else throw Error('Say which set: sizes, links or first');
