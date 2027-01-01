// Mode shapes for the "push one node" view and the random-load band on operator-substrate.html.
// Usage: node operator-push-modes.mjs > data/operator-push-modes.json
// Rebuilds the rest Hessian of the 26 saved networks (all perimeter nodes held) and checks its
// eigenvalues against data/operator-dominance-audit.json. No dependencies or network access.
import {readFileSync} from "node:fs";
const read = p => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const topo = read("./data/topology-moment-controls.json"), geo = read("./data/geometry-controls-results.json"), audit = read("./data/operator-dominance-audit.json");
const DRAWS = 4000;

function hessian(net) {
  const X = net.X, n = X.length, H = Array.from({length: n}, () => Array(n).fill(0));
  const add = (ix, v, k) => ix.forEach((a, i) => ix.forEach((b, j) => { H[a][b] += k * v[i] * v[j]; }));
  for (const {i, j, L, A} of net.edges) {
    const x = (X[2*j] - X[2*i]) / L, y = (X[2*j+1] - X[2*i+1]) / L;
    add([2*i, 2*i+1, 2*j, 2*j+1], [-x, -y, x, y], .08 * A / L);
  }
  for (const {i, j, k, K} of net.hinges) {
    const ux = X[2*i] - X[2*j], uy = X[2*i+1] - X[2*j+1], vx = X[2*k] - X[2*j], vy = X[2*k+1] - X[2*j+1];
    const u = ux*ux + uy*uy, v = vx*vx + vy*vy, a = uy/u, b = -ux/u, c = -vy/v, d = vx/v;
    add([2*i, 2*i+1, 2*j, 2*j+1, 2*k, 2*k+1], [a, b, -a-c, -b-d, c, d], K);
  }
  return H;
}

// Cyclic Jacobi: eigenvalues ascending, V[row][mode].
function eigen(A) {
  const n = A.length, B = A.map(r => r.slice()), Q = A.map((_, i) => A.map((_, j) => +(i === j)));
  for (let sweep = 0; sweep < 60; sweep++) {
    let off = 0;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
      off = Math.max(off, Math.abs(B[p][q]));
      if (Math.abs(B[p][q]) < 1e-18) continue;
      const t = .5 * Math.atan2(2 * B[p][q], B[q][q] - B[p][p]), c = Math.cos(t), s = Math.sin(t);
      for (let k = 0; k < n; k++) { const x = B[k][p], y = B[k][q]; B[k][p] = c*x - s*y; B[k][q] = s*x + c*y; }
      for (let k = 0; k < n; k++) { const x = B[p][k], y = B[q][k]; B[p][k] = c*x - s*y; B[q][k] = s*x + c*y; }
      for (let k = 0; k < n; k++) { const x = Q[k][p], y = Q[k][q]; Q[k][p] = c*x - s*y; Q[k][q] = s*x + c*y; }
    }
    if (off < 1e-16) break;
  }
  const order = B.map((r, i) => i).sort((a, b) => B[a][a] - B[b][b]);
  return {lam: order.map(i => B[i][i]), V: Q.map(r => order.map(i => r[i]))};
}

function rng(seed) { let a = seed >>> 0; return () => { a += 0x6D2B79F5; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// Groups needed for 90% of the response when every mode gets an independent Gaussian load.
function randomBand(lam, groups, seed) {
  const r = rng(seed), out = [];
  for (let d = 0; d < DRAWS; d++) {
    const e = lam.map(l => (-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r())**2 / l);
    const w = groups.map(g => g.reduce((s, i) => s + e[i], 0)).sort((a, b) => b - a), total = w.reduce((a, b) => a + b, 0);
    let sum = 0, k = 0; while (sum < .9 * total) sum += w[k++];
    out.push(k);
  }
  out.sort((a, b) => a - b);
  return [.05, .5, .95].map(q => out[Math.floor(q * DRAWS)]);
}

const cases = audit.cases.map((c, index) => {
  const net = c.arm === "fixed graph geometry"
    ? geo.graphs.find(g => g.family === c.family && g.seed === c.seed && g.condition === c.condition)
    : topo.graphs.find(g => g.family === c.family && g.seed === c.seed && g.condition === c.condition).net;
  const X = net.X, edge = v => v === 0 || v === 1;
  const nodes = Array.from({length: net.N}, (_, i) => i).filter(i => !edge(X[2*i]) && !edge(X[2*i+1]));
  const free = nodes.flatMap(i => [2*i, 2*i+1]), H = hessian(net), {lam, V} = eigen(free.map(a => free.map(b => H[a][b])));
  const miss = Math.max(...lam.map((l, i) => Math.abs(l / c.lam[i] - 1)));
  if (lam.length !== c.lam.length || miss > 1e-6) throw Error(`Eigenvalues of case ${index} differ from the audit file by ${miss}`);
  const round = v => +v.toPrecision(6);
  return {family: c.family, seed: c.seed, condition: c.condition, arm: c.arm, xy: X.map(round), edges: net.edges.map(e => [e.i, e.j]), nodes,
    modes: V.map(row => row.map(round)), randomK90: randomBand(c.lam, c.groups, 1 + index)};
});
console.log(JSON.stringify({schema: "push-one-node-modes-v1",
  note: "Rest Hessian, every perimeter node held. modes[2k] and modes[2k+1] are the x and y parts of each unit eigenvector at nodes[k], ordered as lam in operator-dominance-audit.json; the sign of a mode is arbitrary. A unit push at nodes[k] along angle t puts (x cos t + y sin t)^2 / lam in each mode. randomK90 is the 5th, 50th and 95th percentile of the number of groups needed for 90% of the response over " + DRAWS + " random loads on the same eigenvalues.", cases}));
