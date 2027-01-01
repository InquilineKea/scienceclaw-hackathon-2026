(() => {
"use strict";
const $ = id => document.getElementById(id);
const BLUE = "#176b90", RUST = "#b65338", TEXT = "#294c42", RAD = Math.PI / 180;
let data, push, heatBox;

// Same quantities as operator-dominance-audit.mjs, for a unit push on one interior node.
function pushDirections(g, modes, k) {
  return Array.from({length: 180}, (_, deg) => {
    const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD);
    const e = g.lam.map((l, i) => (modes[2 * k][i] * c + modes[2 * k + 1][i] * s) ** 2 / l);
    const total = e.reduce((a, b) => a + b, 0), weights = g.groups.map(q => q.reduce((a, i) => a + e[i], 0) / total);
    const sorted = weights.map((p, i) => ({p, i})).sort((a, b) => b.p - a.p);
    let sum = 0, k90 = 0;
    for (const q of sorted) { sum += q.p; k90++; if (sum >= .9) break; }
    const entropy = -weights.reduce((a, p) => a + (p > 0 ? p * Math.log(p) : 0), 0);
    return {deg, weights, dominant: sorted[0].i, dominantShare: sorted[0].p, effectiveRank: Math.exp(entropy), k90};
  });
}

function drawHeat(g, dirs, a) {
  const canvas = $("heat"), w = canvas.getBoundingClientRect().width || 1000, h = Math.round(Math.max(300, w * .42)), dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); canvas.style.height = h + "px";
  const ctx = canvas.getContext("2d"), pad = {l: 34, r: 14, t: 28, b: 40}, pw = w - pad.l - pad.r, ph = h - pad.t - pad.b, ny = g.groups.length;
  heatBox = {left: pad.l, width: pw};
  ctx.scale(dpr, dpr); ctx.fillStyle = "#fffdf8"; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 180; i++) for (let j = 0; j < ny; j++) {
    const t = Math.sqrt(dirs[i].weights[j]);
    ctx.fillStyle = "rgb(" + Math.round(247 - 221 * t) + "," + Math.round(245 - 129 * t) + "," + Math.round(237 - 72 * t) + ")";
    ctx.fillRect(pad.l + i * pw / 180, pad.t + j * ph / ny, Math.ceil(pw / 180 + .1), Math.ceil(ph / ny + .1));
  }
  ctx.fillStyle = TEXT; ctx.font = "12px system-ui"; ctx.fillText("Group (ascending eigenvalue)", 6, 16);
  ctx.textAlign = "right"; for (let j = 0; j < ny; j += 4) ctx.fillText(String(j + 1), pad.l - 6, pad.t + (j + .5) * ph / ny + 4);
  ctx.textAlign = "center"; for (const v of angleTicks(w)) ctx.fillText(v + "°", pad.l + (v + .5) * pw / 180, h - pad.b + 16);
  ctx.fillText($("load").value === "push" ? "Push direction" : "Load angle", pad.l + pw / 2, h - 6);
  const x = pad.l + (a + .5) * pw / 180;
  ctx.strokeStyle = ctx.fillStyle = RUST; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x, pad.t); ctx.lineTo(x, h - pad.b); ctx.stroke();
  ctx.beginPath(); ctx.arc(x, pad.t + (dirs[a].dominant + .5) * ph / ny, 4, 0, Math.PI * 2); ctx.fill();
}

const angleTicks = w => w < 480 ? [0, 45, 90, 135, 179] : [0, 30, 60, 90, 120, 150, 179];

function drawRank(dirs, a, band) {
  const plot = $("rankPlot"), w = Math.max(280, plot.getBoundingClientRect().width || 650), h = 270, l = 34, r = 12, t = 30, b = 44;
  const top = 5 * Math.ceil(Math.max(band ? band[2] : 0, ...dirs.map(d => Math.max(d.effectiveRank, d.k90))) / 5);
  const X = i => l + i / 179 * (w - l - r), Y = v => h - b - v / top * (h - t - b);
  plot.setAttribute("viewBox", "0 0 " + w + " " + h);
  let s = '<g fill="#48675a" font-size="12"><text x="6" y="16">Active group count / effective rank</text>';
  if (band) s += '<rect x="' + X(0) + '" y="' + Y(band[2]) + '" width="' + (X(179) - X(0)) + '" height="' + (Y(band[0]) - Y(band[2])) + '" fill="#8a9a90" opacity=".25"/>';
  for (let v = 0; v <= top; v += 5) s += '<line x1="' + X(0) + '" x2="' + X(179) + '" y1="' + Y(v) + '" y2="' + Y(v) + '" stroke="#c2d0c3" stroke-width="' + (v ? .7 : 1.2) + '"/><text x="' + (l - 6) + '" y="' + (Y(v) + 4) + '" text-anchor="end">' + v + '</text>';
  for (const v of angleTicks(w)) s += '<text x="' + X(v) + '" y="' + (h - b + 17) + '" text-anchor="' + (v === 179 ? "end" : "middle") + '">' + v + '°</text>';
  s += '<text x="' + (l + (w - l - r) / 2) + '" y="' + (h - 8) + '" text-anchor="middle">Prescribed input direction, not time</text></g>';
  for (const [key, col] of [["effectiveRank", BLUE], ["k90", RUST]])
    s += '<path d="' + dirs.map((p, i) => (i ? "L" : "M") + X(i).toFixed(2) + "," + Y(p[key]).toFixed(2)).join(" ") + '" fill="none" stroke="' + col + '" stroke-width="2.7"/>';
  s += '<line x1="' + X(a) + '" x2="' + X(a) + '" y1="' + t + '" y2="' + (h - b) + '" stroke="#829586" stroke-dasharray="4 4"/><circle cx="' + X(a) + '" cy="' + Y(dirs[a].k90) + '" r="4" fill="' + RUST + '"/>';
  plot.innerHTML = s;
}

function drawNetwork(q, k, a) {
  const x = i => (6 + 88 * q.xy[2 * i]).toFixed(2), y = i => (94 - 88 * q.xy[2 * i + 1]).toFixed(2), n = q.nodes[k];
  let s = '<defs><marker id="tip" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="4" markerHeight="4" orient="auto"><path d="M0,0L8,4L0,8z" fill="' + RUST + '"/></marker></defs>';
  s += q.edges.map(([i, j]) => '<line x1="' + x(i) + '" y1="' + y(i) + '" x2="' + x(j) + '" y2="' + y(j) + '" stroke="#95afa0" stroke-width=".6"/>').join("");
  for (let i = 0; i < q.xy.length / 2; i++) if (!q.nodes.includes(i)) s += '<rect x="' + (x(i) - 1.3) + '" y="' + (y(i) - 1.3) + '" width="2.6" height="2.6" fill="#48675a"/>';
  s += q.nodes.map((i, m) => '<circle data-node="' + m + '" cx="' + x(i) + '" cy="' + y(i) + '" r="7" fill="transparent" style="cursor:pointer"><title>Push node ' + (m + 1) + '</title></circle><circle cx="' + x(i) + '" cy="' + y(i) + '" r="2.4" pointer-events="none" fill="' + (m === k ? RUST : BLUE) + '"/>').join("");
  s += '<line x1="' + x(n) + '" y1="' + y(n) + '" x2="' + (+x(n) + 14 * Math.cos(a * RAD)) + '" y2="' + (y(n) - 14 * Math.sin(a * RAD)) + '" stroke="' + RUST + '" stroke-width="1.6" marker-end="url(#tip)" pointer-events="none"/>';
  $("network").innerHTML = s;
}

function show() {
  const index = +$("case").value, g = data.cases[index], q = push && push.cases[index], a = +$("angle").value, pushing = !!q && $("load").value === "push";
  const k = +$("node").value, dirs = pushing ? pushDirections(g, q.modes, k) : g.dirs, r = dirs[a];
  $("pushPanel").hidden = !pushing;
  drawHeat(g, dirs, a); drawRank(dirs, a, q && q.randomK90);
  if (pushing) drawNetwork(q, k, a);
  $("angleValue").textContent = a + "°";
  $("shareHead").textContent = pushing ? "Share of response" : "Share of correction";
  $("current").textContent = (pushing ? "Pushing node " + (k + 1) + ": dominant" : "Dominant") + " group " + (r.dominant + 1) + " (" + (100 * r.dominantShare).toFixed(1) + "% of " + (pushing ? "response" : "correction") + ") • " + r.k90 + "/" + g.groups.length + " groups explain 90% • entropy-effective rank " + r.effectiveRank.toFixed(2) + ".";
  if (pushing) {
    const counts = dirs.map(d => d.k90);
    $("caseSummary").textContent = g.arm + "; pushing node " + (k + 1) + " gives " + new Set(dirs.map(d => d.dominant)).size + " different dominant groups, k90 range " + Math.min(...counts) + "–" + Math.max(...counts) + ". Stretching the whole sheet at " + a + "° takes " + g.dirs[a].k90 + " groups.";
  } else {
    const s = g.summary;
    $("caseSummary").textContent = g.arm + "; " + s.uniqueDominantGroups + " different dominant groups, " + s.circularSwitches + " sampled circular switches, k90 range " + s.minK90 + "–" + s.maxK90 + ". Max anchor error " + s.maxCheck.toExponential(2) + ".";
  }
  const sorted = r.weights.map((p, i) => ({p, i})).sort((x, y) => y.p - x.p).slice(0, 8);
  $("topModes").innerHTML = sorted.map(p => "<tr><td>Group " + (p.i + 1) + " (ranks " + g.groups[p.i].map(i => i + 1).join(", ") + ")</td><td>" + (p.p * 100).toFixed(2) + "%</td></tr>").join("");
}

const load = p => fetch(p).then(r => { if (!r.ok) throw Error("Data unavailable"); return r.json(); });
Promise.all([load("data/operator-dominance-audit.json"), load("data/operator-push-modes.json").catch(() => null)]).then(([d, p]) => {
  data = d; push = p;
  $("case").innerHTML = d.cases.map((c, i) => '<option value="' + i + '">' + c.arm + " / " + c.family + " / seed " + c.seed + " / " + c.condition + "</option>").join("");
  $("case").value = String(d.cases.findIndex(c => c.arm === "fixed graph geometry" && c.family === "modular" && c.seed === 17 && c.condition === "amp0.13"));
  $("node").innerHTML = Array.from({length: 16}, (_, i) => '<option value="' + i + '">Node ' + (i + 1) + " (row " + (1 + (i >> 2)) + " from the bottom, column " + (1 + i % 4) + ")</option>").join("");
  $("node").value = "5";
  if (!p) { $("load").value = "stretch"; $("load").querySelector('[value="push"]').disabled = true; }
  for (const id of ["case", "load", "node"]) $(id).addEventListener("change", show);
  $("angle").addEventListener("input", show);
  $("heat").addEventListener("click", e => { const x = e.clientX - e.target.getBoundingClientRect().left; $("angle").value = String(Math.max(0, Math.min(179, Math.floor((x - heatBox.left) * 180 / heatBox.width)))); show(); });
  $("network").addEventListener("click", e => { const m = e.target.dataset.node; if (m) { $("node").value = m; show(); } });
  let width = window.innerWidth;
  window.addEventListener("resize", () => { if (window.innerWidth !== width) { width = window.innerWidth; show(); } });
  show();
}).catch(e => { $("current").textContent = e.message; });
})();
