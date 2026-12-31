'use strict';
let DATA,
  playing = false,
  timer,
  inspector;
const $ = id => document.getElementById(id),
  colors = { clustered: '#7b3ab2', distributed: '#168273', baseline: '#566777' },
  fmt = (x, n = 3) => (Number.isFinite(x) ? x.toFixed(n) : 'not available');

const camera = SpatialCamera.create({
  yawInput: 'rotation',
  pitchInput: 'pitch',
  zoomInput: 'zoom',
  statusElement: 'cameraStatus',
  resetButton: 'resetCamera',
  canvases: ['clustered', 'distributed'],
  defaultYaw: 28,
  defaultPitch: 28,
  onChange: () => DATA && renderSpatial(),
  onManualInteract: function () {}
});

inspector = SpatialInspector.createController({
  mount: 'spatialInspector',
  canvases: ['clustered', 'distributed'],
  bounds: [
    [0, 1],
    [0, 1],
    [0, 1]
  ],
  unit: 'ref. cell',
  step: 0.02,
  digits: 2,
  axisLabelPrefix: 'Reference-cell slice (dimensionless [0, 1], not a microscope volume)',
  sampleLabel: 'Inspect seed-29 segment',
  emptyReadout:
    'Click any segment in either 3D periodic cell (or choose a segment above, or press [ / ] when a canvas is focused) to compare its saved dimensionless axial force surrogate, active/broken status, and locked-junction endpoints across clustered and distributed placements.',
  onChange: () => DATA && renderSpatial()
});

for (let b of document.querySelectorAll('[data-tab]'))
  b.onclick = () => {
    for (let x of document.querySelectorAll('[data-tab]')) x.setAttribute('aria-selected', String(x === b));
    for (let x of document.querySelectorAll('main>section')) x.hidden = x.id !== b.dataset.tab;
    if (DATA) render();
  };
const controls = ['plane', 'density', 'threshold', 'seed', 'tier', 'frame', 'rotation'];
controls.forEach(id => ($(id).oninput = () => DATA && render()));
$('play').onclick = () => {
  playing = !playing;
  $('play').textContent = playing ? 'Pause' : 'Play';
  if (playing)
    timer = setInterval(() => {
      $('frame').value = (Number($('frame').value) + 1) % 41;
      renderSpatial();
    }, 170);
  else clearInterval(timer);
};

function chart(canvas, series, { xlabel, ylabel, xmax = 0.5, ymax, zero = false }) {
  let ctx = canvas.getContext('2d'),
    W = canvas.width,
    H = canvas.height,
    L = 75,
    R = 22,
    T = 35,
    B = 60;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, W, H);
  let values = series.flatMap(s => s.points.map(p => p[1])).filter(Number.isFinite);
  ymax = ymax || Math.max(...values, 1e-6) * 1.1;
  let ymin = zero ? 0 : Math.min(0, ...values),
    xx = x => L + ((W - L - R) * x) / xmax,
    yy = y => H - B - ((H - T - B) * (y - ymin)) / (ymax - ymin);
  ctx.font = '15px system-ui';
  for (let k = 0; k <= 4; k++) {
    let v = ymin + ((ymax - ymin) * k) / 4;
    ctx.strokeStyle = '#dce4ed';
    ctx.beginPath();
    ctx.moveTo(L, yy(v));
    ctx.lineTo(W - R, yy(v));
    ctx.stroke();
    ctx.fillStyle = '#40536a';
    ctx.textAlign = 'right';
    ctx.fillText(v.toPrecision(3), L - 9, yy(v) + 5);
    let x = (xmax * k) / 4;
    ctx.textAlign = 'center';
    ctx.fillText(x.toFixed(xmax <= 0.5 ? 2 : 1), xx(x), H - B + 25);
  }
  for (let s of series) {
    ctx.strokeStyle = s.color;
    ctx.globalAlpha = s.alpha ?? 1;
    ctx.lineWidth = s.width || 2;
    ctx.setLineDash(s.dash || []);
    ctx.beginPath();
    let started = false;
    for (let [x, y] of s.points) {
      if (!Number.isFinite(y)) {
        started = false;
        continue;
      }
      if (!started) {
        ctx.moveTo(xx(x), yy(y));
        started = true;
      } else ctx.lineTo(xx(x), yy(y));
    }
    ctx.stroke();
    if (s.dots)
      for (let [x, y] of s.points) {
        ctx.beginPath();
        ctx.arc(xx(x), yy(y), 4, 0, 2 * Math.PI);
        ctx.fillStyle = s.color;
        ctx.fill();
      }
  }
  ctx.globalAlpha = 1;
  ctx.setLineDash([]);
  ctx.strokeStyle = '#73859b';
  ctx.strokeRect(L, T, W - L - R, H - T - B);
  ctx.fillStyle = '#172b42';
  ctx.textAlign = 'center';
  ctx.fillText(xlabel, W / 2, H - 14);
  ctx.save();
  ctx.translate(20, H / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText(ylabel, 0, 0);
  ctx.restore();
}

function selectedCurves() {
  let plane = Number($('plane').value),
    density = Number($('density').value),
    threshold = Number($('threshold').value),
    seed = $('seed').value;
  return DATA.curves.filter(
    c =>
      c.steps === DATA.fine_steps &&
      c.plane === plane &&
      c.threshold === threshold &&
      (c.pattern === 'baseline' || c.density === density) &&
      (seed === 'all' || c.seed === Number(seed))
  );
}

function renderCharts() {
  let curves = selectedCurves();
  for (let [id, key, ylabel, yscale] of [
    ['stressChart', 'stress', 'Model shear stress, bulk-baseline-scaled (Pa)', false],
    ['damageChart', 'damage', 'Broken original segments (fraction)', true]
  ]) {
    let series = curves.map(c => ({
      points: c.frames
        .filter(f => f.accepted)
        .flatMap(f =>
          key === 'stress'
            ? [
                [f.gamma, f.preStress * c.scale_Pa],
                [f.gamma, f.stress * c.scale_Pa]
              ]
            : [[f.gamma, f[key]]]
        ),
      color: colors[c.pattern],
      alpha: curves.length > 3 ? 0.55 : 1,
      width: 2,
      dash: c.qualified ? [] : [5, 4]
    }));
    chart($(id), series, { xlabel: 'Imposed simple shear γ', ylabel, ymax: yscale ? 1 : undefined, zero: yscale });
  }
  let plane = Number($('plane').value),
    seed = $('seed').value,
    series = [];
  for (let s of [29, 30, 31, 32]) {
    if (seed !== 'all' && s !== Number(seed)) continue;
    let base = DATA.stiffness.find(r => r.seed === s && r.plane === plane && r.pattern === 'baseline');
    for (let pat of ['clustered', 'distributed']) {
      let vals = [0, 0.15, 0.3].map(d => {
        let r = d === 0 ? base : DATA.stiffness.find(r => r.seed === s && r.plane === plane && r.pattern === pat && r.density === d);
        return [d, r?.accepted ? r.G_dim / base.G_dim : NaN];
      });
      series.push({ points: vals, color: colors[pat], alpha: seed === 'all' ? 0.6 : 1, dots: true });
    }
  }
  chart($('stiffnessChart'), series, {
    xlabel: 'Fraction of junctions locked (degree-matched)',
    ylabel: 'Small-strain stiffness / same-specimen baseline',
    xmax: 0.3,
    ymax: Math.max(3, ...series.flatMap(s => s.points.map(p => p[1])).filter(Number.isFinite)) * 1.05
  });
}

function clipped(a, b) {
  let lo = 0,
    hi = 1;
  for (let d = 0; d < 3; d++) {
    let delta = b[d] - a[d];
    if (Math.abs(delta) < 1e-14) {
      if (a[d] < 0 || a[d] > 1) return null;
    } else {
      let t0 = -a[d] / delta,
        t1 = (1 - a[d]) / delta;
      if (t0 > t1) [t0, t1] = [t1, t0];
      lo = Math.max(lo, t0);
      hi = Math.min(hi, t1);
      if (lo > hi) return null;
    }
  }
  return [a.map((v, i) => v + lo * (b[i] - v)), a.map((v, i) => v + hi * (b[i] - v))];
}

function spatialCurve(pattern) {
  let density = Number($('density').value),
    plane = Number($('plane').value),
    threshold = Number($('threshold').value);
  return (
    DATA.spatial.find(
      c =>
        c.seed === 29 &&
        c.pattern === pattern &&
        c.density === density &&
        c.plane === plane &&
        c.threshold === threshold &&
        c.steps === DATA.fine_steps
    ) ||
    DATA.spatial.find(
      c => c.seed === 29 && c.pattern === pattern && c.density === density && c.plane === plane && c.threshold === threshold
    )
  );
}

function edgeRefMidpoint(geom, k) {
  let [i, j, sx, sy, sz] = geom.edges[k],
    pi = geom.positions[i],
    pj = [geom.positions[j][0] + sx, geom.positions[j][1] + sy, geom.positions[j][2] + sz];
  return [0, 1, 2].map(d => (((0.5 * (pi[d] + pj[d])) % 1) + 1) % 1);
}

function renderSpatial() {
  let plane = Number($('plane').value),
    target = (0.5 * Number($('frame').value)) / 40,
    geom = DATA.geometry,
    forceScale = Math.max(0.1, Number($('threshold').value));

  let visibleEdges = [];
  for (let k = 0; k < geom.edges.length; k++) {
    if (!geom.active[k]) continue;
    let refMid = edgeRefMidpoint(geom, k);
    if (!inspector.inSlab(refMid)) continue;
    let [i, j] = geom.edges[k];
    visibleEdges.push({
      id: k,
      label: `Edge #${k} (nodes ${i}–${j}) · ref mid (${refMid[0].toFixed(2)}, ${refMid[1].toFixed(2)}, ${refMid[2].toFixed(2)})`
    });
  }
  inspector.setItems(visibleEdges, `None selected (${visibleEdges.length} active original segments in reference slab)`);

  let paneState = {};

  for (let pattern of ['clustered', 'distributed']) {
    let canvas = $(pattern),
      ctx = canvas.getContext('2d'),
      W = canvas.width,
      H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, W, H);
    let c = spatialCurve(pattern),
      frames = c?.frames.filter(f => f.accepted && f.u),
      f = frames?.reduce((best, v) => (Math.abs(v.gamma - target) < Math.abs(best.gamma - target) ? v : best), frames[0]);
    if (!f) {
      inspector.setPickTargets(pattern, []);
      ctx.fillStyle = '#52657a';
      ctx.font = '18px system-ui';
      ctx.fillText('Spatial trajectory unavailable for this setting', 35, H / 2);
      $(pattern + 'Info').textContent = 'No spatial frame was saved; see raw numerical coverage.';
      paneState[pattern] = { c, f: null };
      continue;
    }
    paneState[pattern] = { c, f };
    let g = f.gamma,
      center = [0.5 + g / 2, 0.5, 0.5],
      F = q => [q[0] + g * q[plane], q[1], q[2]],
      inv = q => [q[0] - g * q[plane], q[1], q[2]],
      project = q => camera.project(q, { center, width: W, height: H, scaleX: 240, scaleY: 215 });
    let node = i => F(geom.positions[i]).map((v, d) => v + f.u[3 * i + d]);
    ctx.strokeStyle = '#a7b6c6';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 5]);
    for (let i = 0; i < 8; i++)
      for (let d = 0; d < 3; d++)
        if (!(i >> d & 1)) {
          let a = project(F([i & 1, (i >> 1) & 1, (i >> 2) & 1])),
            j = i | (1 << d),
            b = project(F([j & 1, (j >> 1) & 1, (j >> 2) & 1]));
          ctx.beginPath();
          ctx.moveTo(...a);
          ctx.lineTo(...b);
          ctx.stroke();
        }

    let segmentsToDraw = [];
    geom.edges.forEach(([i, j, ...sh], k) => {
      if (!geom.active[k]) return;
      let a = inv(node(i)),
        b = inv(node(j)).map((v, d) => v + sh[d]),
        alive = f.active[k],
        force = f.forces[k];
      let stroke = alive
        ? force < 0
          ? '#397fbb'
          : `rgb(${Math.round(195 + 60 * Math.min(1, force / forceScale))},${Math.round(157 - 110 * Math.min(1, force / forceScale))},${Math.round(65 - 35 * Math.min(1, force / forceScale))})`
        : '#c5cbd3';
      for (let sx = -1; sx <= 1; sx++)
        for (let sy = -1; sy <= 1; sy++)
          for (let sz = -1; sz <= 1; sz++) {
            let ss = [sx, sy, sz],
              line = clipped(
                a.map((v, d) => v + ss[d]),
                b.map((v, d) => v + ss[d])
              );
            if (!line) continue;
            let refMid = [0, 1, 2].map(d => 0.5 * (line[0][d] + line[1][d]));
            if (!inspector.inSlab(refMid)) continue;
            let p3a = F(line[0]),
              p3b = F(line[1]),
              mid3 = [0, 1, 2].map(d => 0.5 * (p3a[d] + p3b[d])),
              aa = project(p3a),
              bb = project(p3b);
            segmentsToDraw.push({
              k,
              alive,
              stroke,
              aa,
              bb,
              depth: SpatialInspector.cameraDepth(camera, mid3, center)
            });
          }
    });

    segmentsToDraw.sort((s1, s2) => s2.depth - s1.depth);
    let pickTargets = [];
    let selectedSegs = [];

    for (let seg of segmentsToDraw) {
      ctx.lineWidth = seg.alive ? 1.5 : 1;
      ctx.setLineDash(seg.alive ? [] : [2, 4]);
      ctx.strokeStyle = seg.stroke;
      ctx.globalAlpha = seg.alive ? 0.85 : 0.38;
      ctx.beginPath();
      ctx.moveTo(...seg.aa);
      ctx.lineTo(...seg.bb);
      ctx.stroke();
      pickTargets.push({ id: seg.k, ax: seg.aa[0], ay: seg.aa[1], bx: seg.bb[0], by: seg.bb[1] });
      if (inspector.selectedId === seg.k) selectedSegs.push(seg);
    }

    ctx.globalAlpha = 1;
    ctx.setLineDash([]);
    for (let seg of selectedSegs) {
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(...seg.aa);
      ctx.lineTo(...seg.bb);
      ctx.stroke();
      SpatialInspector.drawSelectedMarker(ctx, seg.aa, seg.bb, '#0f172a');
    }
    inspector.setPickTargets(pattern, pickTargets);
    camera.drawAxes(ctx, W, H);
    ctx.fillStyle = '#7b3ab2';
    for (let i of c.locked || []) {
      let refWrapped = inv(node(i)).map(v => ((v % 1) + 1) % 1);
      if (!inspector.inSlab(refWrapped)) continue;
      let a = project(F(refWrapped));
      ctx.beginPath();
      ctx.arc(...a, 2.8, 0, 2 * Math.PI);
      ctx.fill();
    }
    ctx.font = '15px system-ui';
    ctx.fillStyle = '#173e62';
    ctx.fillText(`Seed 29 · γ = ${fmt(g)} · uₓ = γ${plane === 1 ? 'y' : 'z'}`, 15, 24);
    ctx.fillText('Periodic cell · axial force surrogate', 15, H - 16);
    let force = f.forces.filter((v, i) => f.active[i]).map(Math.abs),
      mean = force.reduce((s, x) => s + x, 0) / Math.max(1, force.length),
      cv = Math.sqrt(force.reduce((s, x) => s + (x - mean) ** 2, 0) / Math.max(1, force.length)) / Math.max(mean, 1e-15);
    $(pattern + 'Info').textContent = `Broken segments: ${(100 * f.damage).toFixed(1)}% · stress ${fmt(f.stress * c.scale_Pa)} Pa · |axial-force| CV ${fmt(cv, 2)} · ${c.qualification_label || 'see qualification limits'}`;
  }

  updateBovineReadout(paneState);
  $('frameStatus').textContent = `Requested shear ${fmt(target)}. Spatial example remains fixed to seed 29. Each view displays its nearest saved accepted frame. No interpolation across damage events. The box is a periodic representative cell; it is not a micrograph.`;
}

function updateBovineReadout(paneState) {
  let k = inspector.selectedId,
    geom = DATA.geometry;
  if (k === null || k < 0 || k >= geom.edges.length || !geom.active[k]) {
    inspector.setReadout(
      '<strong>No segment selected.</strong> Click a segment in either seed-29 periodic cell or select an edge above (keyboard: <code>[</code> / <code>]</code> on a focused canvas). Values show saved dimensionless axial extension/force surrogates (<code>f.forces</code>); angular constraint forces enter the solver and bulk stress but are not stored per edge.'
    );
    return;
  }
  let [i, j, sx, sy, sz] = geom.edges[k],
    pi = geom.positions[i],
    pj = geom.positions[j];

  function describePattern(pattern, label) {
    let st = paneState[pattern];
    if (!st || !st.f) {
      return `<div><strong>${label}:</strong> spatial frame unavailable for this setting.</div>`;
    }
    let f = st.f,
      c = st.c,
      lockedSet = new Set(c.locked || []),
      lockInfo =
        (lockedSet.has(i) ? `node ${i} locked` : `node ${i} unlocked`) +
        ', ' +
        (lockedSet.has(j) ? `node ${j} locked` : `node ${j} unlocked`),
      alive = Boolean(f.active[k]),
      axial = f.forces[k];
    return (
      `<div><strong>${label}</strong> (saved γ = <code>${fmt(f.gamma, 4)}</code>): ` +
      `state = <strong>${alive ? 'Active' : 'Broken'}</strong> · ` +
      `saved axial surrogate = <code>${fmt(axial, 6)}</code> (${axial < 0 ? 'compression' : 'tension'}) · ` +
      `endpoints: ${lockInfo}</div>`
    );
  }

  inspector.setReadout(
    `<strong>Selected seed-29 segment #${k}</strong> · endpoints: node <code>${i}</code> ${SpatialInspector.fmtVec(pi, 3)} → node <code>${j}</code> ${SpatialInspector.fmtVec(pj, 3)} · periodic shift <code>(${sx}, ${sy}, ${sz})</code>` +
      `<div class="spatial-readout-grid">` +
      describePattern('clustered', 'Clustered placement') +
      describePattern('distributed', 'Distributed placement') +
      `</div>`
  );
}

function renderPairs() {
  if (!DATA.summary) return;
  const names = {
    maximum_observed_stress_Pa: 'Maximum sampled model stress (Pa)',
    work_through_cap_J_m3: 'Work through cap (J/m³)',
    work_to_resolved_peak_J_m3: 'Work to resolved peak (J/m³)',
    resolved_peak_stress_Pa: 'Resolved peak stress (Pa)',
    damage_at_cap: 'Damage fraction at cap'
  };
  let rows = DATA.summary.placement_aggregates.filter(
    r =>
      r.threshold === Number($('threshold').value) &&
      r.density === Number($('density').value) &&
      r.qualification_tier === $('tier').value &&
      r.metric !== 'damage_at_cap'
  );
  $('pairedSummary').innerHTML =
    '<table><thead><tr><th>Clustered versus distributed</th><th>Seeds with both planes</th><th>Eligible directions</th><th>Mean C/D ratio</th><th>Mean C−D</th><th>Seed signs + / −</th></tr></thead><tbody>' +
    rows
      .map(
        r =>
          `<tr><td>${names[r.metric] || r.metric}</td><td>${r.seeds_with_both_angles}/4</td><td>${r.paired_angle_records}/8</td><td>${fmt(r.mean_of_seed_mean_ratios)}</td><td>${fmt(r.mean_of_seed_mean_differences)}</td><td>${r.seed_signs.positive} / ${r.seed_signs.negative}</td></tr>`
      )
      .join('') +
    '</tbody></table><p class="muted">Differences average the two planes within each eligible seed, then weight seeds equally. Entries below 4/4 are subset estimates, not complete four-seed comparisons. “Not available” means the endpoint or required paired coverage did not qualify. Descriptive results may include incomplete trajectories and cannot establish a robust fracture ranking. Damage precision is audited separately: coarse/fine broken-edge counts and contrast signs are in the source tables; passing work/stress gates does not establish precise damage fractions.</p>';
}

function render() {
  renderCharts();
  renderSpatial();
  renderPairs();
}

fetch('report-data.json')
  .then(r => {
    if (!r.ok) throw Error('Result data unavailable');
    return r.json();
  })
  .then(d => {
    DATA = d;
    $('play').disabled = false;
    $('dataStatus').textContent = `Recovered ${d.summary?.counts?.final_cases_loaded ?? '—'} of 160 scheduled cases. Numerical gates and missing coverage remain visible below.`;
    $('sourceLink').href = d.source_url || $('sourceLink').href;
    $('calibrationTable').innerHTML =
      '<table><thead><tr><th>Seed</th><th>Nodes</th><th>Energy-density factor (Pa)</th><th>1% amplitude check</th></tr></thead><tbody>' +
      d.calibration
        .map(
          c =>
            `<tr><td>${c.seed}</td><td>${d.stiffness.find(s => s.seed === c.seed)?.nodes || '~210'}</td><td>${fmt(c.scale_Pa, 2)}</td><td>${c.planes.every(p => p.accepted) ? 'Accepted' : 'Unresolved'}</td></tr>`
        )
        .join('') +
      '</tbody></table>';
    $('coverage').textContent = d.coverage_text || 'See source summary for complete qualification counts.';
    $('pairedSummary').textContent = d.comparison_text || 'Paired comparisons are reported only after numerical gates.';
    render();
  })
  .catch(e => {
    $('coverage').textContent = e.message;
    $('dataStatus').textContent = 'The simulation data could not be loaded. The calibration figure and source links remain available.';
    console.error(e);
  });

SpatialCamera.bindPauseOnHidden(() => {
  if (playing) {
    clearInterval(timer);
    playing = false;
    $('play').textContent = 'Play';
  }
});
