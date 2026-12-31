'use strict';
const M = globalThis.CollagenAtlas,
  D = globalThis.ATLAS_DATA,
  R = globalThis.ATLAS_REPLAYS,
  $ = (id) => document.getElementById(id);
const names = {
  aligned: 'Aligned bundles',
  isotropic: 'Disordered',
  hierarchical: 'Hierarchical',
  modular: 'Modular',
  loops: 'Loop-rich geometry',
  bottleneck: 'Bottlenecked',
  heterogeneous: 'Degree heterogeneous',
};
const desc = {
  aligned: 'Parallel load paths',
  isotropic: 'Jittered, short-range links',
  hierarchical: 'Trunk + branch motifs',
  modular: 'Four spatial communities',
  loops: 'Diagonal reinforcement',
  bottleneck: 'One inter-half bridge',
  heterogeneous: 'Two high-degree hubs',
};
const colors = {
  aligned: '#b65a35',
  isotropic: '#427e6a',
  hierarchical: '#a58540',
  modular: '#7d699c',
  loops: '#4c83ac',
  bottleneck: '#8b685c',
  heterogeneous: '#c28391',
};
const protocol = {
  tension:
    'Displacement control: X = 0 and X = 1 grips; transverse motion is free, with one transverse pin. Quasistatic relaxation at every step. Strain cap 0.85.',
  tensionY:
    'Same graph and geometry, loaded along Y. Bottom and top normal displacement prescribed; lateral motion is free. Strain cap 0.85.',
  shear:
    'Bottom fixed in X/Y; top translated in X with height fixed. Side faces are free. Quasistatic shear strain cap 0.90.',
  compression:
    'X compression between frictionless grips; lateral sides free. Fiber compression softens after 2.5% local shortening. Global strain cap 0.30; no contact or fluid model.',
  confined:
    'X compression with lateral Y displacement locked on top and bottom. Solid-network reaction only; no drainage, permeability, or pore-pressure calculation.',
  biaxial:
    'All four sides move inward at equal normal strain. The conjugate reaction is −(Pxx + Pyy), not an imposed fluid pressure. This 2D confinement analogy is not 3D hydrostatic compression.',
  pulse:
    'Uniform body force m·a(t), left edge clamped, with a(t) = 0.018 sin(πt/8), 0 ≤ t ≤ 8. Density 1, unit square × unit thickness; observe to t = 16. Time unit = L₀√(ρ₀/E₀).',
  free: 'Same acceleration pulse, all nodes free. Uniform acceleration produces rigid translation. Kinetic energy is reported separately and does not count as absorbed material work.',
};
let pair = [],
  playing = false,
  lastTime = 0,
  progress = 0,
  qMax = 1,
  forceMax = 1,
  bounds = [0, 0, 1, 1],
  customized = false,
  runSerial = 0;
const compareProbe = globalThis.AtlasCanvasProbe?.createGroup({
  label: 'Specimen A and B network element inspector',
  mountAfter: document.querySelector('#compare .legend'),
  panels: [
    { id: 'leftCanvas', title: 'Specimen A (left)' },
    { id: 'rightCanvas', title: 'Specimen B (right)' },
  ],
  onSelect: () => render(),
});
const fmt = (x, d = 3) =>
  x === null || x === undefined
    ? '—'
    : Math.abs(x) < 1e-12
      ? '0'
      : Math.abs(x) < 0.001
        ? x.toExponential(2)
        : Number(x.toPrecision(d)).toString();
function canvas(el) {
  const rect = el.getBoundingClientRect(),
    dpr = Math.min(devicePixelRatio || 1, 2),
    w = Math.max(1, rect.width),
    h = Math.max(1, rect.height);
  if (el.width !== Math.round(w * dpr) || el.height !== Math.round(h * dpr)) {
    el.width = Math.round(w * dpr);
    el.height = Math.round(h * dpr);
  }
  const ctx = el.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  return { c: ctx, w, h };
}
function drawNet(el, net, frame, mini = false) {
  const { c, w, h } = canvas(el),
    B = mini ? [-0.08, -0.08, 1.08, 1.08] : bounds,
    pad = mini ? 8 : 30,
    sc = Math.min((w - 2 * pad) / (B[2] - B[0]), (h - 2 * pad) / (B[3] - B[1])),
    ox = (w - sc * (B[2] - B[0])) / 2,
    oy = (h - sc * (B[3] - B[1])) / 2,
    X = frame?.x || net.X;
  const pt = (x, y) => [ox + (x - B[0]) * sc, h - oy - (y - B[1]) * sc];
  if (!mini) {
    c.strokeStyle = '#25403b';
    c.lineWidth = 0.6;
    for (let a = 0; a <= 2; a += 0.2) {
      let z = pt(a, B[1]),
        t = pt(a, B[3]);
      c.beginPath();
      c.moveTo(...z);
      c.lineTo(...t);
      c.stroke();
      z = pt(B[0], a);
      t = pt(B[2], a);
      c.beginPath();
      c.moveTo(...z);
      c.lineTo(...t);
      c.stroke();
    }
  }
  const line = (a, b) => {
    c.beginPath();
    c.moveTo(...pt(a[0], a[1]));
    c.lineTo(...pt(b[0], b[1]));
    c.stroke();
  };
  if (!mini && $('ghost').checked) {
    c.strokeStyle = '#41615988';
    c.lineWidth = 0.7;
    for (const e of net.edges)
      line(
        net.X.slice(e.i * 2, e.i * 2 + 2),
        net.X.slice(e.j * 2, e.j * 2 + 2),
      );
  }
  net.edges.forEach((e, k) => {
    const alive = frame ? frame.alive[k] : true,
      f = frame?.forces[k] || 0,
      t = Math.min(1, Math.abs(f) / Math.max(forceMax, 1e-9));
    c.setLineDash(alive ? [] : [3, 4]);
    c.lineWidth = mini ? 1 : alive ? 1 + 3 * t : 1;
    c.strokeStyle = mini
      ? '#5b7c6c99'
      : !alive
        ? '#dc6a7699'
        : f < 0
          ? `rgba(105,173,226,${0.36 + 0.64 * Math.sqrt(t)})`
          : `rgba(239,176,110,${0.36 + 0.64 * Math.sqrt(t)})`;
    line(X.slice(e.i * 2, e.i * 2 + 2), X.slice(e.j * 2, e.j * 2 + 2));
  });
  c.setLineDash([]);
  const b = mini ? null : M.boundary(net, $('mode').value, frame?.q || 0);
  for (let i = 0; i < net.N; i++) {
    const p = pt(X[2 * i], X[2 * i + 1]);
    c.fillStyle = mini
      ? '#416251'
      : b.fixed.has(2 * i) || b.fixed.has(2 * i + 1)
        ? '#e2e6d4'
        : '#799d8e';
    c.beginPath();
    c.arc(
      ...p,
      mini ? 1.5 : b.fixed.has(2 * i) || b.fixed.has(2 * i + 1) ? 3 : 1.8,
      0,
      Math.PI * 2,
    );
    c.fill();
  }
  if (!mini && $('loads').checked)
    drawLoadMarkers(c, pt, X, net, $('mode').value);
  if (!mini) {
    c.font = '10px ui-monospace,monospace';
    c.fillStyle = '#8ca89b';
    c.fillText('X →', w - 48, h - 14);
    c.fillText('Y ↑', 15, 18);
    c.fillText('L₀ = 1', 16, h - 14);
    if (compareProbe && el.id) {
      compareProbe.updateScene(el.id, c, {
        title: el.id === 'leftCanvas' ? `A · ${names[net.family]}` : `B · ${names[net.family]}`,
        items: globalThis.AtlasCanvasProbe.buildMechanicalItems({
          net,
          frame,
          pt,
          fixedDofs: b.fixed,
        }),
        note: 'Dimensionless 2D unit cell; shared force scale',
      });
    }
  }
}
function drawLoadMarkers(c, pt, X, net, mode) {
  const arrow = (p, dx, dy) => {
    const a = Math.atan2(dy, dx),
      x = p[0] + dx,
      y = p[1] + dy;
    c.beginPath();
    c.moveTo(...p);
    c.lineTo(x, y);
    c.moveTo(x - 4 * Math.cos(a - 0.5), y - 4 * Math.sin(a - 0.5));
    c.lineTo(x, y);
    c.lineTo(x - 4 * Math.cos(a + 0.5), y - 4 * Math.sin(a + 0.5));
    c.stroke();
  };
  c.save();
  for (const m of AtlasLoadGuide.markers(net, mode)) {
    const p = pt(X[2 * m.node], X[2 * m.node + 1]);
    c.strokeStyle = '#8bd9df';
    c.lineWidth = 2;
    if (m.holdX) {
      c.beginPath();
      c.moveTo(p[0] - 5, p[1] - 6);
      c.lineTo(p[0] - 5, p[1] + 6);
      c.stroke();
    }
    if (m.holdY) {
      c.beginPath();
      c.moveTo(p[0] - 6, p[1] + 5);
      c.lineTo(p[0] + 6, p[1] + 5);
      c.stroke();
    }
    c.strokeStyle = '#b6dd8e';
    c.lineWidth = 1.4;
    if (m.driveX) arrow(p, 15 * m.driveX, 0);
    if (m.driveY) arrow(p, 0, -15 * m.driveY);
    if (m.bodyX) arrow(p, 11, 0);
  }
  c.restore();
}
function updateLoadGuide() {
  const mode = $('mode').value,
    g = AtlasLoadGuide.modes[mode];
  $('loadGuideHeading').textContent = g.title;
  $('loadBoundary').textContent = g.detail;
  $('loadDirection').textContent = g.direction;
  $('loadFormula').textContent = g.formula;
  $('loadDiagram').innerHTML = AtlasLoadGuide.diagram(pair[0].net, mode);
  for (const [i, side] of ['left', 'right'].entries()) {
    const a = AtlasLoadGuide.fabric(pair[i].net);
    $(side + 'Fabric').textContent =
      `Initial orientation: A₀ = ${a.anisotropy.toFixed(3)} · X alignment ${(100 * a.alignmentX).toFixed(1)}%`;
  }
}
for (const f of M.families) {
  for (const id of ['leftFamily', 'rightFamily']) {
    const o = document.createElement('option');
    o.value = f;
    o.textContent = names[f];
    $(id).append(o);
  }
  const b = document.createElement('button');
  b.dataset.family = f;
  b.setAttribute('aria-label', `Compare ${names[f]} in panel A`);
  b.innerHTML = `<canvas aria-hidden="true"></canvas><span class="name">${names[f]}</span><span class="desc">${desc[f]}</span>`;
  b.onclick = () => {
    $('leftFamily').value = f;
    loadPair();
  };
  $('gallery').append(b);
}
const shared = new URLSearchParams(location.search);
$('leftFamily').value = M.families.includes(shared.get('left'))
  ? shared.get('left')
  : 'loops';
$('rightFamily').value = M.families.includes(shared.get('right'))
  ? shared.get('right')
  : 'isotropic';
if (Object.hasOwn(protocol, shared.get('mode')))
  $('mode').value = shared.get('mode');
const controls = [
  ['phi', 'Nominal strut-material volume fraction', 0.02, 0.15, 0.01],
  ['diameter', 'Fibril diameter / L₀', 0.01, 0.06, 0.005],
  ['crimp', 'Crimp recruitment strain', 0, 0.12, 0.01],
  ['bend', 'Bending multiplier', 0, 80, 2],
  ['edges', 'Edge count (independent sweep)', 40, 110, 1],
  ['rupture', 'Mean rupture strain', 0.12, 0.5, 0.02],
  ['disorder', 'Rupture threshold disorder', 0, 0.5, 0.01],
  ['sacrificial', 'Sacrificial-link fraction', 0, 1, 0.1],
  ['elastin', 'Elastin-like parallel stiffness', 0, 0.25, 0.025],
  ['distribution', 'Material allocation heterogeneity', 0, 1.5, 0.1],
  ['lengthBias', 'Preference for short segments', 0.2, 2, 0.1],
  ['compression', 'Compression / tension stiffness', 0.02, 0.3, 0.02],
  ['density', 'Mass density / ρ₀', 0.5, 2, 0.1],
  ['pulse', 'Pulse duration / t₀', 2, 24, 2],
  ['acceleration', 'Pulse peak / (L₀/t₀²)', 0.005, 0.04, 0.001],
  ['damping', 'Phenomenological damping / t₀⁻¹', 0, 0.5, 0.02],
];
for (const [key, label, min, max, step] of controls) {
  const el = document.createElement('label');
  el.htmlFor = 'input-' + key;
  el.innerHTML = `${label}<output id="out-${key}">${M.defaults[key]}</output><input id="input-${key}" name="${key}" type="range" min="${min}" max="${max}" step="${step}" value="${M.defaults[key]}">`;
  $('controlFields').append(el);
  $('input-' + key).oninput = () => {
    $('out-' + key).textContent = $('input-' + key).value;
  };
}
function setPair(a, b) {
  pair = [a, b];
  progress = 0;
  $('timeline').value = 0;
  playing = false;
  $('play').textContent = '▶ Play';
  qMax = Math.max(...pair.map((r) => r.curve.at(-1).q));
  forceMax = Math.max(
    ...pair.map((r) =>
      Math.max(...r.frames.flatMap((f) => f.forces.map(Math.abs))),
    ),
  );
  bounds = [0, 0, 1, 1];
  for (const r of pair)
    for (const f of r.frames)
      for (let i = 0; i < f.x.length; i += 2) {
        bounds[0] = Math.min(bounds[0], f.x[i]);
        bounds[1] = Math.min(bounds[1], f.x[i + 1]);
        bounds[2] = Math.max(bounds[2], f.x[i]);
        bounds[3] = Math.max(bounds[3], f.x[i + 1]);
      }
  bounds = [bounds[0] - 0.1, bounds[1] - 0.1, bounds[2] + 0.1, bounds[3] + 0.1];
  for (const [i, side] of ['left', 'right'].entries()) {
    const r = pair[i],
      m = r.metrics;
    $(side + 'Status').textContent = !m.valid
      ? 'CHECK EQUILIBRIUM'
      : m.censored
        ? 'CRITERION NOT REACHED'
        : 'CRITERION REACHED';
    $(side + 'Metrics').innerHTML =
      `<div><b>${fmt(m.work * 1000)}</b><small>${r.mode === 'free' || r.mode === 'pulse' ? 'Internalized work' : 'Protocol work'} × 10⁻³ E₀</small></div><div><b>${fmt(m.strength * 1000)}</b><small>Peak reaction × 10⁻³</small></div><div><b>${m.failureStrain === null ? (m.failureTime ? fmt(m.failureTime) : '—') : (100 * m.failureStrain).toFixed(1) + '%'}</b><small>${m.failureTime ? 'Time to criterion' : 'Strain to criterion'}</small></div><div><b>${(100 * m.finalDamage).toFixed(1)}%</b><small>End original-strut damage</small></div>`;
  }
  $('protocolText').textContent =
    customized && ['pulse', 'free'].includes($('mode').value)
      ? `Custom ${$('mode').value === 'pulse' ? 'left-clamped' : 'fully free'} body-force pulse: peak acceleration ${pair[0].net.p.acceleration}, duration ${pair[0].net.p.pulse}, density ${pair[0].net.p.density}, damping ${pair[0].net.p.damping}. All quantities dimensionless. Observe to twice the pulse duration.`
      : protocol[$('mode').value] +
        (customized ? ' Custom constitutive assumptions active.' : '');
  $('sourceBadge').textContent = customized
    ? 'CUSTOM LOCAL COMPUTATION'
    : 'REPRODUCIBLE REPLAY · SEED 17';
  $('status').textContent = pair.some((r) => !r.metrics.valid)
    ? 'Some steps did not meet the force residual criterion. Treat this custom comparison as unresolved.'
    : pair.some((r) => r.metrics.collapseUsed)
      ? 'Compression regularization activated in at least one specimen. Inspect sensitivity checks before interpreting a ranking.'
      : 'Both numerical traces are available. Colors show signed fiber force; dashed red segments have ruptured.';
  document.querySelectorAll('#gallery button').forEach((b) => {
    b.classList.toggle(
      'selected',
      pair.some((r) => r.net.family === b.dataset.family),
    );
    b.setAttribute(
      'aria-pressed',
      String(pair.some((r) => r.net.family === b.dataset.family)),
    );
  });
  updateLoadGuide();
  render();
}
function loadPair() {
  ++runSerial;
  customized = false;
  setPair(
    R[$('leftFamily').value + ':' + $('mode').value],
    R[$('rightFamily').value + ':' + $('mode').value],
  );
}
function frameAt(r, q) {
  let chosen = r.frames[0];
  for (const f of r.frames) {
    if (f.q > q + 1e-6) break;
    chosen = f;
  }
  return chosen;
}
function axes(el, xMax, yMax, xLabel, yLabel) {
  const { c, w, h } = canvas(el),
    pad = { l: 57, r: 22, t: 23, b: 37 },
    pw = w - pad.l - pad.r,
    ph = h - pad.t - pad.b,
    x = (v) => pad.l + (v / xMax) * pw,
    y = (v) => h - pad.b - (v / yMax) * ph;
  c.font = '10px -apple-system,sans-serif';
  c.fillStyle = '#6d7d73';
  c.strokeStyle = '#dde3da';
  c.lineWidth = 1;
  for (let i = 0; i < 5; i++) {
    const z = y((yMax * i) / 4);
    c.beginPath();
    c.moveTo(pad.l, z);
    c.lineTo(w - pad.r, z);
    c.stroke();
    c.fillText(fmt((yMax * i) / 4, 2), 4, z + 3);
  }
  for (let i = 0; i <= 4; i++)
    c.fillText(fmt((xMax * i) / 4, 2), x((xMax * i) / 4) - 6, h - 18);
  c.fillText(xLabel, w / 2 - 20, h - 2);
  c.fillText(yLabel, pad.l, 11);
  return { c, w, h, x, y, pad, pw, ph };
}
function drawCurve() {
  const max = Math.max(
      1e-6,
      ...pair.flatMap((r) => r.curve.map((v) => Math.abs(v.force))),
    ),
    a = axes(
      $('curveCanvas'),
      qMax,
      max * 1.12,
      $('mode').value === 'pulse' || $('mode').value === 'free'
        ? 'Time / t₀'
        : 'Applied strain',
      '|Reaction| / E₀',
    );
  for (let i = 0; i < 2; i++) {
    const r = pair[i];
    a.c.strokeStyle = i ? '#4d83a2' : '#b7653f';
    a.c.lineWidth = 2;
    a.c.setLineDash([]);
    a.c.beginPath();
    r.curve.forEach((p, j) =>
      j
        ? a.c.lineTo(a.x(p.q), a.y(Math.abs(p.force)))
        : a.c.moveTo(a.x(p.q), a.y(Math.abs(p.force))),
    );
    a.c.stroke();
    a.c.setLineDash([4, 4]);
    a.c.lineWidth = 1;
    a.c.beginPath();
    r.curve.forEach((p, j) =>
      j
        ? a.c.lineTo(a.x(p.q), a.y(p.damage * max))
        : a.c.moveTo(a.x(p.q), a.y(p.damage * max)),
    );
    a.c.stroke();
  }
  a.c.setLineDash([]);
  a.c.fillStyle = '#64736e';
  a.c.fillText('Damage: 0–100% on full height', a.w - 194, 11);
  a.c.strokeStyle = '#6b8b6d';
  a.c.beginPath();
  a.c.moveTo(a.x(progress * qMax), a.pad.t);
  a.c.lineTo(a.x(progress * qMax), a.h - a.pad.b);
  a.c.stroke();
}
function render() {
  if (!pair.length) return;
  const q = progress * qMax;
  $('loadValue').textContent = q.toFixed(3);
  for (const [i, side] of ['left', 'right'].entries()) {
    const r = pair[i],
      f = frameAt(r, q),
      dynamic = r.mode === 'pulse' || r.mode === 'free';
    drawNet($(side + 'Canvas'), r.net, f);
    $(side + 'Caption').textContent =
      `${dynamic ? 't' : 'ε'} = ${f.q.toFixed(3)} · damage ${(100 * f.damage).toFixed(1)}% · spanning grip reach ${(100 * f.retained).toFixed(0)}%${dynamic ? ` · kinetic ${fmt(f.kinetic)}` : ''}${q > r.curve.at(-1).q + 0.001 ? ' · STOPPED' : ''}`;
  }
  drawCurve();
}
$('play').onclick = () => {
  playing = !playing;
  if (playing && progress >= 1) {
    progress = 0;
    $('timeline').value = 0;
  }
  $('play').textContent = playing ? 'Ⅱ Pause' : '▶ Play';
  lastTime = 0;
};
$('restart').onclick = () => {
  progress = 0;
  $('timeline').value = 0;
  render();
};
$('timeline').oninput = () => {
  playing = false;
  $('play').textContent = '▶ Play';
  progress = Number($('timeline').value) / 1000;
  render();
};
$('ghost').onchange = render;
$('loads').onchange = render;
function tick(t) {
  if (playing) {
    if (lastTime) progress = Math.min(1, progress + (t - lastTime) / 10000);
    $('timeline').value = Math.round(progress * 1000);
    render();
    if (progress >= 1) {
      playing = false;
      $('play').textContent = '▶ Play';
    }
  }
  lastTime = t;
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
for (const id of ['leftFamily', 'rightFamily', 'mode'])
  $(id).onchange = loadPair;
$('customToggle').onclick = () => {
  const open = $('custom').hidden;
  $('custom').hidden = !open;
  $('customToggle').setAttribute('aria-expanded', String(open));
};
$('controls').onsubmit = async (e) => {
  e.preventDefault();
  const serial = ++runSerial,
    params = {};
  for (const [key] of controls) params[key] = Number($('input-' + key).value);
  const seed = Number($('seed').value);
  $('status').textContent = 'Computing both networks locally…';
  const submit = e.target.querySelector('button[type=submit]');
  submit.disabled = true;
  playing = false;
  const compute = (family) =>
    new Promise((resolve, reject) => {
      if (location.protocol === 'file:') {
        setTimeout(() => {
          try {
            const net = M.build(family, seed, params);
            resolve({ net, ...M.simulate(net, $('mode').value) });
          } catch (err) {
            reject(err);
          }
        }, 20);
        return;
      }
      const w = new Worker('worker.js');
      w.onmessage = (ev) => {
        w.terminate();
        ev.data.error ? reject(Error(ev.data.error)) : resolve(ev.data);
      };
      w.onerror = (err) => {
        w.terminate();
        reject(err);
      };
      w.postMessage({ family, seed, params, mode: $('mode').value });
    });
  try {
    const results = await Promise.all([
      compute($('leftFamily').value),
      compute($('rightFamily').value),
    ]);
    if (serial === runSerial) {
      customized = true;
      setPair(...results);
    }
  } catch (err) {
    $('status').textContent =
      'Computation failed: ' + String(err.message || err);
  } finally {
    submit.disabled = false;
  }
};
$('reset').onclick = () => {
  for (const [key] of controls) {
    $('input-' + key).value = M.defaults[key];
    $('out-' + key).textContent = M.defaults[key];
  }
  $('seed').value = 17;
  loadPair();
};
const cx = D.rows.find(
    (r) =>
      r.group === 'topology' &&
      r.family === 'aligned' &&
      r.seed === 17 &&
      r.mode === 'tension',
  ),
  cy = D.rows.find(
    (r) =>
      r.group === 'topology' &&
      r.family === 'aligned' &&
      r.seed === 17 &&
      r.mode === 'tensionY',
  );
$('counterexample').innerHTML =
  `<div class="counter-values"><div><b>${fmt(cx.work * 1000)}</b><span>X work × 10⁻³ E₀ · criterion reached</span></div><div><b>${fmt(cy.work * 1000)}</b><span>Y work × 10⁻³ E₀ · capped</span></div></div><div class="counter-note">Aligned network, seed 17: λ₂ = ${fmt(cx.lambda2, 4)} in both directions. Y remains very soft; its tiny work depends on solver tolerance. This is not a comparison of two measured failure energies.</div>`;
$('runCount').textContent =
  `${D.rows.length} local runs · ${D.seeds.length} seeds per architecture`;
$('findingSummary').innerHTML =
  '<strong>No universal winner emerged.</strong> Diagonal reinforcement absorbed the most work in X tension; aligned bundles carried the largest peak load. The X-bottlenecked family performed well in shear because its weak cut lies in a different direction. Spectra helped within familiar families but failed to generalize to held-out architectures. All seven designs have the same mean degree and cycle rank.';
function table(headers, rows) {
  return (
    '<table><thead><tr>' +
    headers.map((h) => `<th>${h}</th>`).join('') +
    '</tr></thead><tbody>' +
    rows
      .map((r) => '<tr>' + r.map((v) => `<td>${v}</td>`).join('') + '</tr>')
      .join('') +
    '</tbody></table>'
  );
}
function updateResults() {
  const mode = $('resultMode').value,
    rr = D.summaries
      .filter((r) => r.mode === mode)
      .sort((a, b) => b.meanWork - a.meanWork),
    mx = Math.max(...rr.map((r) => r.meanWork));
  $('ranking').innerHTML =
    rr
      .map(
        (r) =>
          `<div class="rank-row"><span>${names[r.family]}${r.censored ? ' †' : ''}</span><progress class="bar-track ${r.censored ? 'capped' : ''}" value="${r.meanWork}" max="${mx}" aria-label="Mean work for ${names[r.family]}"></progress><span class="numbers">${fmt(r.meanWork * 1000)} ± ${fmt(r.sdWork * 1000)}</span></div>`,
      )
      .join('') +
    '<p class="counter-note">Work × 10⁻³ E₀. Pressure modes compare skeleton compression; pulse work excludes kinetic energy.</p>';
  const predictor = $('predictor').value,
    subset = D.rows.filter(
      (r) =>
        r.group === 'topology' && r.mode === mode && r.valid && !r.censored,
    ),
    corr = D.correlations.find(
      (r) => r.mode === mode && r.predictor === predictor,
    );
  if (subset.length < 3) {
    const { c, w, h } = canvas($('scatterCanvas'));
    c.fillStyle = '#64736e';
    c.font = '13px sans-serif';
    c.fillText('Too few uncensored failures for a toughness fit.', 20, h / 2);
    $('correlation').textContent =
      'Compression frequently reaches the cap without reaching the failure criterion. A toughness ranking is unresolved.';
  } else {
    const xmax = Math.max(...subset.map((r) => r[predictor])) * 1.12 || 1,
      ymax = Math.max(...subset.map((r) => r.work * 1000)) * 1.12 || 1,
      a = axes($('scatterCanvas'), xmax, ymax, predictor, 'Work × 10⁻³ E₀');
    for (const r of subset) {
      a.c.fillStyle = colors[r.family];
      a.c.beginPath();
      a.c.arc(
        a.x(Math.max(0, r[predictor])),
        a.y(r.work * 1000),
        4,
        0,
        Math.PI * 2,
      );
      a.c.fill();
    }
    $('correlation').textContent =
      `Spearman ρ = ${fmt(corr?.spearman)} · n = ${subset.length}. Colors distinguish architectures. Association is descriptive and does not establish causation or transfer to collagen.`;
  }
  const val = D.validation.filter((r) => r.mode === mode);
  $('validation').innerHTML =
    '<h3>Prediction of log work</h3>' +
    (val.length
      ? table(
          ['Features', 'Hold-out scheme', 'n', 'R²', 'RMSE'],
          val.map((r) => [
            r.features,
            r.split,
            r.n,
            fmt(r.logWorkR2),
            fmt(r.logWorkRMSE),
          ]),
        )
      : 'No regression for this mode. Censored and free-translation runs do not establish a toughness target.');
  const co = D.convergence.filter((r) => r.mode === mode);
  $('convergence').innerHTML =
    '<h3>Seed 17 numerical / model sensitivity</h3>' +
    (co.length
      ? table(
          ['Architecture', 'Change', 'Δ work', 'Converged'],
          co.map((r) => [
            names[r.family],
            r.label,
            (100 * r.relativeChange).toFixed(1) + '%',
            r.valid ? 'yes' : 'no',
          ]),
        )
      : 'No dedicated convergence panel for this loading mode. See the full data for residuals.') +
    '<p>Load-step and force-tolerance checks assess numerical sensitivity. Changing the collapse coefficient tests a modeling assumption. A larger network is a different realization, not proof of mesh convergence.</p>';
  const comp = D.rows.filter((r) => r.group === 'composition'),
    labels = [...new Set(comp.map((r) => r.label))];
  $('composition').innerHTML =
    '<h3>Independent composition hypotheses · X tension</h3>' +
    table(
      ['Control', 'Mean work × 10⁻³ E₀', 'Capped / 3'],
      labels.map((l) => {
        const x = comp.filter((r) => r.label === l);
        return [
          l,
          fmt((x.reduce((s, r) => s + r.work, 0) / x.length) * 1000),
          x.filter((r) => r.censored).length,
        ];
      }),
    );
}
$('resultMode').onchange = updateResults;
$('predictor').onchange = updateResults;
$('sharePair').onclick = async () => {
  const u = new URL(location.href);
  u.search = '';
  u.searchParams.set('mode', $('mode').value);
  u.searchParams.set('left', $('leftFamily').value);
  u.searchParams.set('right', $('rightFamily').value);
  u.hash = 'compare';
  try {
    await navigator.clipboard.writeText(u.href);
    $('status').textContent = customized
      ? 'Benchmark comparison link copied. Export the current pair to preserve custom parameters.'
      : 'Comparison link copied.';
  } catch {
    $('status').textContent = 'Comparison link: ' + u.href;
  }
};
$('exportPair').onclick = () => {
  const blob = new Blob(
      [
        JSON.stringify(
          {
            modelHash: D.modelHash,
            customized,
            assumptions: 'Hypothetical dimensionless model; see METHODS.md',
            pair,
          },
          null,
          2,
        ),
      ],
      { type: 'application/json' },
    ),
    a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'collagen-atlas-comparison.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
function redraw() {
  document
    .querySelectorAll('#gallery button')
    .forEach((b) =>
      drawNet(
        b.querySelector('canvas'),
        R[b.dataset.family + ':tension'].net,
        null,
        true,
      ),
    );
  render();
  updateResults();
}
loadPair();
requestAnimationFrame(redraw);
window.addEventListener('resize', redraw);
