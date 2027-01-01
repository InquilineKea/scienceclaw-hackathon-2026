/* Charts for the follow-up sections of graph-spectrum-3d.html. Plain SVG, no libraries, drawn from failure-followup.json and graph-loose-nodes.json. */
(() => {
  const $ = id => document.getElementById(id), G = '#0a8068', O = '#c2571a', B = '#3b74d1', GREY = '#7c857f', INK = '#202e2c', MUTE = '#52645e', GRID = '#dfe6dc', BG = '#fffefa';
  const f2 = v => (v < 0 ? '−' : '') + Math.abs(v).toFixed(2), f3 = v => (v < 0 ? '−' : '') + Math.abs(v).toFixed(3), ci = a => a ? f2(a[0]) + ' to ' + f2(a[1]) : '', num = v => Number(v).toLocaleString('en-US'), on = name => document.querySelector('input[name="' + name + '"]:checked').value;
  const tip = document.createElement('div'); tip.className = 'fu-tip'; tip.hidden = true; document.body.append(tip);
  function showTip(html, e) { tip.innerHTML = html; tip.hidden = false; const r = tip.getBoundingClientRect(), x = Math.min(e.clientX + 14, innerWidth - r.width - 8), y = e.clientY + r.height + 20 > innerHeight ? e.clientY - r.height - 12 : e.clientY + 16; tip.style.left = Math.max(8, x) + 'px'; tip.style.top = Math.max(8, y) + 'px'; }
  addEventListener('scroll', () => { tip.hidden = true; }, { passive: true });

  /* One drawing surface per chart, sized to its real width so text stays readable on a phone. */
  function surface(id, height, m) {
    const host = $(id), w = Math.max(270, Math.floor(host.clientWidth)), h = typeof height === 'function' ? height(w) : height, s = [], marks = [];
    const g = { w, h, L: m.l, R: w - m.r, T: m.t, B: h - m.b, narrow: w < 560,
      scale: (a, b, p, q) => v => p + (v - a) / (b - a) * (q - p),
      line: (x1, y1, x2, y2, c = GRID, o = '') => s.push('<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="' + c + '" ' + o + '/>'),
      text: (x, y, t, o = '') => s.push('<text x="' + x + '" y="' + y + '" ' + (o.includes('fill') ? '' : 'fill="' + MUTE + '" ') + (o.includes('font-size') ? '' : 'font-size="12" ') + o + '>' + t + '</text>'),
      path: (d, c, o = '') => s.push('<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="2" stroke-linejoin="round" ' + o + '/>'),
      mark(shape, x, y, c, r, html, o = '') { const hollow = o.includes('hollow'), a = 'fill="' + (hollow ? BG : c) + '" stroke="' + (hollow ? c : BG) + '" stroke-width="2" ' + o.replace('hollow', '');
        s.push(shape === 'diamond' ? '<path d="M' + x + ' ' + (y - r - 1.5) + 'L' + (x + r + 1.5) + ' ' + y + 'L' + x + ' ' + (y + r + 1.5) + 'L' + (x - r - 1.5) + ' ' + y + 'Z" ' + a + '/>' : shape === 'square' ? '<rect x="' + (x - r) + '" y="' + (y - r) + '" width="' + 2 * r + '" height="' + 2 * r + '" ' + a + '/>' : shape === 'dash' ? '<line x1="' + (x - 9) + '" x2="' + (x + 9) + '" y1="' + y + '" y2="' + y + '" stroke="' + c + '" stroke-width="4"/>' : shape === 'tick' ? '<line x1="' + x + '" x2="' + x + '" y1="' + (y - r) + '" y2="' + (y + r) + '" stroke="' + c + '" stroke-width="3"/>' : '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" ' + a + '/>');
        if (html) marks.push({ x, y, html, click: g.click }); },
      done(label) { host.innerHTML = '<svg width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="' + label + '">' + s.join('') + '<circle class="fu-ring" r="9" fill="none" stroke="' + INK + '" stroke-width="1.5" visibility="hidden"/></svg>'; const svg = host.firstChild, ring = svg.querySelector('.fu-ring');
        const near = e => { const b = svg.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; let best = null, d = 26 * 26; for (const k of marks) { const q = (k.x - x) ** 2 + (k.y - y) ** 2; if (q < d) { d = q; best = k; } } return best; };
        const move = e => { const k = near(e); if (!k) { tip.hidden = true; ring.setAttribute('visibility', 'hidden'); svg.style.cursor = ''; return; } ring.setAttribute('cx', k.x); ring.setAttribute('cy', k.y); ring.setAttribute('visibility', 'visible'); svg.style.cursor = k.click ? 'pointer' : ''; showTip(k.html, e); };
        svg.onpointermove = move; svg.onpointerdown = move; svg.onpointerleave = () => { tip.hidden = true; ring.setAttribute('visibility', 'hidden'); }; svg.onclick = e => { const k = near(e); if (k && k.click) k.click(k); }; } };
    return g;
  }
  const key = (id, items) => { $(id).innerHTML = items.map(([shape, c, t, hollow]) => '<span><svg width="16" height="14" aria-hidden="true">' + ({ diamond: '<path d="M8 1L14 7L8 13L2 7Z"', square: '<rect x="3" y="2" width="10" height="10"', circle: '<circle cx="8" cy="7" r="5"', tick: '<rect x="6" y="1" width="3" height="12"', dash: '<rect x="0" y="5" width="16" height="4"' })[shape] + ' fill="' + (hollow ? BG : c) + '" stroke="' + c + '" stroke-width="' + (hollow ? 2 : 0) + '"/></svg>' + t + '</span>').join(''); };
  const table = (id, head, rows) => { $(id).innerHTML = '<div class="table-wrap"><table><thead><tr>' + head.map(h => '<th>' + h + '</th>').join('') + '</tr></thead><tbody>' + rows.map(r => '<tr>' + r.map(c => '<td>' + c + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>'; };
  let D, M, law = 'base';

  /* 1. Score by network size */
  const SER = [['orient', 'dash', GREY, 'Fibre angles only'], ['rearr', 'circle', G, 'Fibre angles + rearrangement'], ['stiff', 'diamond', O, 'Fibre angles + stiffness']];
  function sizes() {
    const set = on('sizeset'), rows = set === 'new' ? D.arch.map(r => ({ nodes: r.nodes, q: r })) : D.sizes.map(r => ({ nodes: r.nodes, q: set === 'seven' ? r.all : r.without_aligned })), floor = set === 'new' ? -.2 : -.5;
    const g = surface('sizeChart', 350, { l: 46, r: 14, t: 16, b: 48 }), y = g.scale(floor, 1, g.B, g.T), x = i => g.L + (i + .5) * (g.R - g.L) / rows.length;
    for (const v of [-.5, 0, .25, .5, .75, 1]) if (v >= floor) { g.line(g.L, y(v), g.R, y(v), v === 0 ? '#8d9a92' : GRID); g.text(g.L - 8, y(v) + 4, f2(v).replace('.00', ''), 'text-anchor="end"'); }
    g.text(g.R, y(0) + 15, 'no better than guessing the average', 'text-anchor="end" font-size="11"');
    SER.forEach(([k, shape, c, name], s) => { const off = (s - 1) * (g.narrow ? 20 : 44); rows.forEach((r, i) => { const v = r.q[k], a = r.q['ci_' + k], X = x(i) + off, low = v < floor; g.line(X, y(Math.max(floor, a[0])), X, y(Math.max(floor, a[1])), c, 'stroke-width="2" opacity=".45"');
      g.mark(shape, X, y(Math.max(floor, v)), c, 5.5, '<b>' + name + '</b><br>' + num(r.nodes) + ' nodes, ' + r.q.networks + ' networks<br>Score ' + f2(v) + ' (95% range ' + ci(a) + ')'); if (low) g.text(X, y(floor) - (g.narrow && s === 2 ? 28 : 12), '↓ ' + f2(v), 'text-anchor="middle" font-size="11"'); else if (!g.narrow || k === 'rearr') g.text(X, y(Math.min(1, a[1])) - 7, f2(v), 'text-anchor="middle" font-weight="700" fill="' + INK + '"'); }); });
    rows.forEach((r, i) => g.text(x(i), g.B + 19, num(r.nodes), 'text-anchor="middle"')); g.text((g.L + g.R) / 2, g.h - 6, 'Nodes in each network', 'text-anchor="middle"'); g.done('Prediction score by network size, for layouts left out of the fit');
    $('sizeNote').textContent = { new: 'Sixty random layouts, each predicted by a fit that never saw it. 300 networks at 100 and 196 nodes, 180 at 400. Added partway, after the seven families turned out to be too few; the test was written down before these were scored.', seven: 'The site’s own seven families, 280 fresh networks per size. This was the main test, fixed in advance. The angles-only score collapses at 196 and 400 nodes because a line drawn through six similar families is stretched far outside them to reach the aligned one. So the big gap there is not a big win.', no: 'The same networks with the aligned family taken out. At 400 nodes the range for rearrangement runs from ' + f2(D.sizes[3].without_aligned.ci_rearr[0]) + ' to ' + f2(D.sizes[3].without_aligned.ci_rearr[1]) + ', so seven families alone do not settle it at that size.' }[set];
    table('sizeTable', ['Nodes', 'Networks', 'Pulls counted', 'Angles only', '+ rearrangement', '+ stiffness', 'Error cut by adding rearrangement', 'Layouts or families that improve'], rows.map(r => [num(r.nodes), r.q.networks, num(r.q.rows), f2(r.q.orient) + ' (' + ci(r.q.ci_orient) + ')', f2(r.q.rearr) + ' (' + ci(r.q.ci_rearr) + ')', f2(r.q.stiff) + ' (' + ci(r.q.ci_stiff) + ')', Math.round(100 * r.q.cut) + '% (' + r.q.ci_cut.map(v => Math.round(100 * v)).join(' to ') + '%)', r.q.better.join(' of ')]));
  }

  /* 2. Forecast against simulation, one dot per layout */
  function forecast() {
    const a = D.arch.find(r => r.nodes === +$('fcSize').value), k = $('fcWith').value, j = { orient: 2, rearr: 3, stiff: 4 }[k], [, , c, name] = SER.find(s => s[0] === k), mean = a.points.reduce((s, p) => s + p[1], 0) / 60;
    const g = surface('fcChart', w => Math.min(430, w * .82 + 30), { l: 50, r: 12, t: 14, b: 48 }), lo = Math.log(.25), hi = Math.log(3.2), x = g.scale(lo, hi, g.L, g.R), y = g.scale(lo, hi, g.B, g.T), cl = v => Math.max(lo, Math.min(hi, v));
    for (const t of [.25, .5, 1, 2, 3]) { const v = Math.log(t); g.line(x(v), g.T, x(v), g.B); g.line(g.L, y(v), g.R, y(v)); g.text(x(v), g.B + 18, t + '×', 'text-anchor="middle"'); g.text(g.L - 7, y(v) + 4, t + '×', 'text-anchor="end"'); }
    g.line(x(lo), y(lo), x(hi), y(hi), MUTE, 'stroke-width="1.5" stroke-dasharray="6 4"'); g.text(x(Math.log(.33)) + 8, y(Math.log(.33)) + 16, 'perfect forecast', 'font-size="11"');
    for (const p of a.points) g.mark('circle', x(cl(p[j] - mean)), y(cl(p[1] - mean)), c, 4.5, '<b>Layout ' + p[0] + '</b><br>Forecast ' + Math.exp(p[j] - mean).toFixed(2) + '× the average work<br>Simulated ' + Math.exp(p[1] - mean).toFixed(2) + '×');
    g.text((g.L + g.R) / 2, g.h - 6, 'Forecast work to break, against the average layout', 'text-anchor="middle"'); g.text(0, 0, 'Simulated', 'transform="translate(13 ' + (g.T + g.B) / 2 + ') rotate(-90)" text-anchor="middle"'); g.done('Forecast against simulated work to break for sixty layouts');
    $('fcNote').textContent = name + ', ' + num(a.nodes) + ' nodes. Each dot is one layout, averaged over its networks and pulling directions. The fit that placed a dot never saw that layout. Score over the single pulls: ' + f2(a[k]) + '.';
  }

  /* 3. Eighteen fibre laws */
  const ORDER = ['base', 'late', 'wlc', 'plastic', 'weld', 'bend01', 'early', 'ropes', 'oneatatime', 'linear', 'broad', 'threephase', 'nobuckle', 'energy', 'bend10', 'burla', 'hooke', 'bundle', 'real', 'mix_S'];
  const LS = [['orient', 'tick', GREY, 'Fibre angles only'], ['rearr', 'circle', G, 'Angles + rearrangement'], ['stiff', 'diamond', O, 'Angles + stiffness'], ['K', 'diamond', O, 'Stiffness alone', true]];
  function laws() {
    const y_ = on('lawy'), n = +$('lawSize').value, rows = ORDER.map(l => D.law.find(r => r.law === l && r.nodes === n)).filter(Boolean).sort((a, b) => (a.law === 'base' ? -1 : b.law === 'base' ? 1 : a.law === 'mix_S' ? 1 : b.law === 'mix_S' ? -1 : b[y_].rearr - a[y_].rearr)), mark = y_ === 'work' ? .3 : .6, step = 29;
    const narrow = $('lawChart').clientWidth < 560, g = surface('lawChart', rows.length * (narrow ? 40 : step) + 62, { l: narrow ? 12 : 205, r: narrow ? 14 : 66, t: 22, b: 40 }), st = narrow ? 40 : step, x = g.scale(-.1, 1, g.L, g.R);
    for (const v of [0, .25, .5, .75, 1]) { g.line(x(v), g.T, x(v), g.B, v ? GRID : '#8d9a92'); g.text(x(v), g.B + 17, v, 'text-anchor="middle"'); }
    g.line(x(mark), g.T, x(mark), g.B, MUTE, 'stroke-width="1.5" stroke-dasharray="6 4"'); g.text(x(mark), g.T - 8, 'pass mark ' + mark.toFixed(2), 'text-anchor="middle" font-size="11"');
    rows.forEach((r, i) => { const Y = g.T + (i + .5) * st + (narrow ? 8 : 0), q = r[y_], nm = D.names[r.law].name, pass = y_ === 'work' ? r.pass_work : r.pass_peak; g.click = () => { law = r.law; $('lawPick').value = law; laws(); why(); };
      if (r.law === law) s_bg(g, 0, Y - st / 2 + (narrow ? -8 : 0), g.w, st); g.text(narrow ? g.L : g.L - 12, narrow ? Y - 15 : Y + 4, nm, (narrow ? '' : 'text-anchor="end" ') + 'fill="' + INK + '"' + (r.law === law ? ' font-weight="700"' : ''));
      g.line(x(Math.max(-.1, q.ci[0])), Y, x(q.ci[1]), Y, G, 'stroke-width="2" opacity=".4"');
      for (const [k, shape, c, name, hollow] of [LS[0], LS[2], LS[3], LS[1]]) g.mark(shape, x(Math.max(-.1, q[k])), Y, c, shape === 'tick' ? 6 : k === 'rearr' ? 5.5 : 4.5, '<b>' + nm + '</b><br>' + D.names[r.law].what + '<br>' + name + ': ' + f2(q[k]) + (k === 'rearr' ? ' (95% range ' + ci(q.ci) + ')' : ''), hollow ? 'hollow' : '');
      const t = r.law === 'base' ? 'reference' : pass ? 'passes' : '✕ fails'; g.text(narrow ? g.R : g.R + 10, narrow ? Y - 15 : Y + 4, t, (narrow ? 'text-anchor="end" ' : '') + 'font-size="11.5"' + (pass ? '' : ' font-weight="700" fill="#9a3412"')); });
    g.click = null; g.text((g.L + g.R) / 2, g.h - 5, 'Score for layouts never seen (1 is perfect, 0 is guessing)', 'text-anchor="middle"'); g.done('Prediction score under each fibre law');
    table('lawTable', ['Fibre law', 'What changes', 'Angles only', '+ rearrangement (95% range)', 'Fit from the original law, plus one constant', '+ stiffness', 'Stiffness alone', 'Verdict'], rows.map(r => { const q = r[y_]; return ['<b>' + D.names[r.law].name + '</b>', D.names[r.law].what, f2(q.orient), f2(q.rearr) + ' (' + ci(q.ci) + ')', f2(q.old), f2(q.stiff), f2(q.K), r.law === 'base' ? 'reference' : r.law === 'mix_S' ? 'added afterwards; would fail' : (y_ === 'work' ? r.pass_work : r.pass_peak) ? 'passes' : 'fails']; }));
  }
  const s_bg = (g, x, y, w, h) => g.path('M' + x + ' ' + (y + h / 2) + 'H' + (x + w), '#e5eee2', 'style="stroke-width:' + h + 'px"');

  /* 4. Weaker but stretchier */
  function why() {
    const r = D.law.find(q => q.law === law && q.nodes === 196), P = r.points, W = [['peak', 2, 'Peak load', G], ['stretch', 3, 'How far it stretches', B], ['work', 4, 'Work to break', O]], pct = s => { const v = Math.round(100 * (Math.exp(.1 * s) - 1)); return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v) + '%'; };
    W.forEach(([k, j, name, c]) => { const m = P.reduce((s, p) => s + p[j], 0) / P.length, g = surface('why-' + k, 250, { l: 40, r: 8, t: 12, b: 42 }), x = g.scale(.02, .96, g.L, g.R), lo = Math.log(.3), hi = Math.log(3), y = g.scale(lo, hi, g.B, g.T), cl = v => Math.max(lo, Math.min(hi, v));
      for (const t of [.5, 1, 2]) { g.line(g.L, y(Math.log(t)), g.R, y(Math.log(t)), t === 1 ? '#8d9a92' : GRID); g.text(g.L - 6, y(Math.log(t)) + 4, t + '×', 'text-anchor="end"'); } for (const t of [.2, .4, .6, .8]) g.text(x(t), g.B + 17, t, 'text-anchor="middle"');
      for (const p of P) g.mark('circle', x(p[1]), y(cl(p[j] - m)), c, 4, '<b>Layout ' + p[0] + '</b><br>Rearrangement ' + p[1].toFixed(2) + '<br>' + name + ' ' + Math.exp(p[j] - m).toFixed(2) + '× the average', 'opacity=".8"');
      const mx = P.reduce((s, p) => s + p[1], 0) / P.length, xs = P.map(p => p[1]), a = Math.min(...xs), b = Math.max(...xs); g.path('M' + x(a) + ' ' + y(cl(r[k].slope * (a - mx))) + 'L' + x(b) + ' ' + y(cl(r[k].slope * (b - mx))), INK, 'stroke-dasharray="none"');
      g.text((g.L + g.R) / 2, g.h - 5, 'Rearrangement at rest', 'text-anchor="middle"'); g.done(name + ' against rearrangement for sixty layouts'); $('whyt-' + k).innerHTML = '<b>' + pct(r[k].slope) + '</b> for each 0.1 more rearrangement<br><span>Score for unseen layouts: ' + f2(r[k].rearr) + '</span>'; });
    $('whyNote').textContent = D.names[law].name + ' at 196 nodes. For each 0.1 more rearrangement, peak load changes by ' + pct(r.peak.slope) + ' and stretch by ' + pct(r.stretch.slope) + ', which leaves work changing by ' + pct(r.work.slope) + '.';
  }

  /* 5. When the fibres themselves differ */
  const CASES = [['same', 'Every network has the same fibres'], ['rest', 'Fibres differ only in their first 4% of stretch'], ['whole', 'Whole fibre stiffer and stronger together'], ['both', 'Both at once']], FS = [['rearr', 'circle', G, 'Rearrangement'], ['stiff', 'diamond', O, 'Stiffness as measured'], ['stiff_per_fibre', 'square', B, 'Stiffness divided by the fibre’s own']];
  function fibres() {
    const d = D.fibres.find(r => r.nodes === 196), y_ = on('fiby'), fit = on('fibfit'), narrow = $('fibChart').clientWidth < 620, g = surface('fibChart', narrow ? 360 : 290, { l: narrow ? 12 : 290, r: 46, t: 12, b: 40 }), x = g.scale(-.6, 1, g.L, g.R), st = (g.B - g.T) / 4;
    for (const v of [-.5, 0, .5, 1]) { g.line(x(v), g.T, x(v), g.B, v ? GRID : '#8d9a92'); g.text(x(v), g.B + 17, f2(v).replace('.00', '').replace('.50', '.5'), 'text-anchor="middle"'); }
    const rows = CASES.map(([k, name], i) => { const q = d[k + '_' + y_], Y0 = g.T + i * st; if (i) g.line(0, Y0, g.w, Y0); g.text(narrow ? g.L : g.L - 14, narrow ? Y0 + 17 : Y0 + st / 2 + 4, name, (narrow ? '' : 'text-anchor="end" ') + 'fill="' + INK + '"');
      FS.forEach(([s, shape, c, nm], j) => { const id = s + '_' + fit, v = q.r2[id], a = (q.ci || q.draws)[id], Y = Y0 + (narrow ? 30 : 15) + j * ((st - (narrow ? 42 : 30)) / 2); g.line(x(Math.max(-.6, a[0])), Y, x(Math.max(-.6, a[1])), Y, c, 'stroke-width="2" opacity=".45"'); g.mark(shape, x(Math.max(-.6, v)), Y, c, 5, '<b>' + name + '</b><br>' + nm + ': ' + f2(v) + '<br>' + (q.ci ? '95% range ' : 'over 20 random draws ') + ci(a)); g.text(x(Math.max(v, a[1])) + 9, Y + 4, f2(v), 'font-size="11.5" fill="' + INK + '"'); });
      return ['<b>' + name + '</b>', ...FS.flatMap(([s]) => [f2(q.r2[s + '_old']) + ' / ' + f2(q.r2[s + '_refit'])]), f2(q.r2.rearr_and_stiff_refit)]; });
    g.text((g.L + g.R) / 2, g.h - 5, 'Score for layouts never seen', 'text-anchor="middle"'); g.done('Prediction score when fibres differ between networks'); table('fibTable', ['What differs between networks', 'Rearrangement', 'Stiffness as measured', 'Stiffness ÷ fibre’s own', 'Rearrangement and stiffness together (refitted)'], rows);
  }

  /* 6. Connectivity reverses */
  const typeName = r => (r.id.includes('cluster1') ? 'Clustered' : 'Uniform') + ', ' + (r.id.includes('align1') ? 'aligned' : 'unaligned') + ', ' + (r.id.startsWith('n1024') ? '1,024' : '512') + ' nodes';
  function reversal() {
    const R = M.graphs, mode = on('revmode'), g = surface('revChart', w => w < 560 ? 340 : 400, { l: 56, r: 14, t: 14, b: 46 }), xs = R.map(r => r.lambda2), ys = R.map(r => r.stiffness), ax = Math.max(...xs), ay = Math.max(...ys);
    const X = g.scale(Math.min(...xs) * .93, ax * 1.03, g.L, g.R), Y = g.scale(Math.min(...ys) * .96, ay * 1.02, g.B, g.T); for (const v of [.01, .015, .02, .025, .03, .035]) if (v > Math.min(...xs) * .93 && v < ax * 1.03) { g.line(X(v), g.T, X(v), g.B); g.text(X(v), g.B + 17, v, 'text-anchor="middle"'); } for (let v = .05; v < .2; v += .01) if (v > Math.min(...ys) * .96 && v < ay * 1.02) { g.line(g.L, Y(v), g.R, Y(v)); g.text(g.L - 7, Y(v) + 4, v.toFixed(2), 'text-anchor="end"'); }
    const trend = (q, c, o) => { const n = q.length, mx = q.reduce((s, r) => s + r.lambda2, 0) / n, my = q.reduce((s, r) => s + r.stiffness, 0) / n, b = q.reduce((s, r) => s + (r.lambda2 - mx) * (r.stiffness - my), 0) / q.reduce((s, r) => s + (r.lambda2 - mx) ** 2, 0), u = Math.min(...q.map(r => r.lambda2)), v = Math.max(...q.map(r => r.lambda2)); g.path('M' + X(u) + ' ' + Y(my + b * (u - mx)) + 'L' + X(v) + ' ' + Y(my + b * (v - mx)), c, o); };
    g.click = null; for (const r of R) { const c = r.id.includes('cluster1') ? O : G; g.click = () => pick(r.id); g.mark(r.id.includes('align1') ? 'diamond' : 'circle', X(r.lambda2), Y(r.stiffness), c, r.id.startsWith('n1024') ? 5.5 : 3.8, '<b>' + typeName(r) + '</b><br>Seed ' + r.id.split('_')[1].slice(1) + '<br>Connectivity λ₂ ' + r.lambda2.toFixed(4) + '<br>Relaxed stiffness ' + r.stiffness.toFixed(4) + '<br><i>Click to open it in the 3D viewer</i>', 'opacity=".85"'); }
    if (mode === 'within') { const t = {}; for (const r of R) (t[typeName(r)] ||= []).push(r); for (const k in t) trend(t[k], k.startsWith('Clustered') ? '#8a3c10' : '#075a49', 'style="stroke-width:3px"'); } else trend(R, INK, 'style="stroke-width:3px"');
    g.text((g.L + g.R) / 2, g.h - 5, 'Graph connectivity (λ₂), higher is better connected', 'text-anchor="middle"'); g.text(0, 0, 'Relaxed stiffness', 'transform="translate(13 ' + (g.T + g.B) / 2 + ') rotate(-90)" text-anchor="middle"'); g.done('Stiffness against graph connectivity for 64 networks');
    const s = M.summary; $('revNote').textContent = mode === 'within' ? 'Inside one type and size, better connected goes with stiffer: rank correlation +' + s.within.toFixed(2) + ' (95% range ' + ci(s.withinCI) + '; shuffle test p < 0.001). Seven of the eight types slope up.' : 'Across all 64, better connected goes with softer: rank correlation ' + f2(s.pooled) + ' (95% range ' + ci(s.pooledCI) + '). Clustering raises λ₂ and lowers stiffness at the same time.';
  }
  function pick(id) { const c = $('case'); c.value = id; c.dispatchEvent(new Event('change')); $('inspector').scrollIntoView({ behavior: 'smooth' }); }

  /* 7. Learned filter */
  function filters() {
    const K = +$('filtK').value, rows = D.filters.rows.filter(r => r.coefficients === K), narrow = $('filtChart').clientWidth < 600, g = surface('filtChart', narrow ? 300 : 230, { l: narrow ? 12 : 225, r: 18, t: 10, b: 40 }), x = g.scale(.6, 1, g.L, g.R), st = (g.B - g.T) / rows.length;
    for (const v of [.6, .7, .8, .9, 1]) { g.line(x(v), g.T, x(v), g.B); g.text(x(v), g.B + 17, Math.round(100 * v) + '%', 'text-anchor="middle"'); }
    rows.forEach((r, i) => { const Y = g.T + (i + .5) * st + (narrow ? 8 : 0); g.text(narrow ? g.L : g.L - 12, narrow ? Y - 14 : Y + 4, r.target, (narrow ? '' : 'text-anchor="end" ') + 'fill="' + INK + '"'); const p = v => (100 * v).toFixed(1) + '%';
      g.mark('square', x(r.graph), Y, GREY, 4.5, '<b>' + r.target + '</b><br>Graph connections only, learned: ' + p(r.graph) + '<br>Even refitted on the target: ' + p(r.graphRefit)); g.mark('diamond', x(r.textbook), Y, O, 6, '', 'hollow'); g.mark('circle', x(r.learned), Y, G, 4, '<b>' + r.target + '</b><br>Learned filter: ' + p(r.learned) + '<br>Textbook solver: ' + p(r.textbook)); });
    g.text((g.L + g.R) / 2, g.h - 5, 'Share of the relaxation recovered', 'text-anchor="middle"'); g.done('Share of relaxation recovered by each filter'); table('filtTable', ['Numbers in the filter', 'Scored on', 'Learned filter', 'Textbook solver', 'Graph connections only', 'Graph only, refitted on the target'], D.filters.rows.map(r => [r.coefficients, r.target, ...['learned', 'textbook', 'graph', 'graphRefit'].map(k => (100 * r[k]).toFixed(1) + '%')]));
  }

  const all = [sizes, forecast, laws, why, fibres, filters], draw = () => { all.forEach(f => f()); if (M) reversal(); };
  const get = u => fetch(u).then(r => { if (!r.ok) throw Error(u + ' ' + r.status); return r.json(); });
  Promise.all([get('data/failure-followup.json'), get('data/graph-loose-nodes.json')]).then(([d, m]) => {
    D = d; M = m; $('lawPick').replaceChildren(...ORDER.map(l => new Option(D.names[l].name, l)));
    key('sizeKey', SER.map(s => [s[1], s[2], s[3]])); key('lawKey', LS.map(s => [s[1], s[2], s[3], s[4]])); key('fibKey', FS.map(s => [s[1], s[2], s[3]])); key('revKey', [['circle', G, 'Uniform'], ['circle', O, 'Clustered'], ['circle', GREY, 'Unaligned'], ['diamond', GREY, 'Aligned']]); key('filtKey', [['circle', G, 'Learned filter on the stiffness matrix'], ['diamond', O, 'Textbook solver, nothing learned', true], ['square', GREY, 'Learned filter on graph connections only']]);
    const bind = (q, f) => document.querySelectorAll(q).forEach(e => e.addEventListener('change', f)); bind('input[name=sizeset]', sizes); bind('#fcSize,#fcWith', forecast); bind('input[name=lawy],#lawSize', laws); bind('#lawPick', () => { law = $('lawPick').value; laws(); why(); }); bind('input[name=fiby],input[name=fibfit]', fibres); bind('input[name=revmode]', reversal); bind('#filtK', filters);
    $('showLoose').addEventListener('click', () => { $('color').value = 'motion'; $('color').dispatchEvent(new Event('change')); $('inspector').scrollIntoView({ behavior: 'smooth' }); });
    draw(); if (location.hash.length > 1) document.getElementById(location.hash.slice(1))?.scrollIntoView();
    let w = innerWidth, t; addEventListener('resize', () => { if (innerWidth === w) return; w = innerWidth; clearTimeout(t); t = setTimeout(draw, 120); });
  }).catch(e => document.querySelectorAll('.fu-chart').forEach(n => { n.textContent = 'This chart could not load its data (' + e.message + ').'; }));
})();
