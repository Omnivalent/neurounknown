// NeuroUnknown whole-body MRI viewer, version 4.3: axial, coronal and sagittal slices of one real MRI of a whole body (the Visible
// Human Project, National Library of Medicine), with structures that can be named, searched and found. Loaded only when it is opened.
// Data: assets/mri/body.json (built by the scripts in src/neurounknown/mribody/) and one picture per part of the body and per kind of data.
// Position is in mm: x to the left of the body, y to the back, z to the head.
(function () {
  'use strict';
  var M = null, V = null, el = null, O = {}, S = { reg: 'all', pl: 'co', zoom: 1, seq: 't1', names: true, sel: 0, pos: { x: -2, y: 12, z: -200 }, quiz: null }, PL = ['co', 'sa', 'ax'];
  var NAME = { co: 'Coronal', sa: 'Sagittal', ax: 'Axial' }, HINT = { co: 'seen from the front', sa: 'seen from the side', ax: 'seen from the feet' };
  var T = function (s) { return O.tr ? O.tr(s) : s; }, esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  // "Kidney" + side; as text for the picture and as html for the card, whose words the page translates one by one
  function nm(s) { return T(s.n) + (s.s ? ' (' + T(s.s === 'L' ? 'left' : 'right') + ')' : ''); }
  function nh(s) { return '<span>' + esc(s.n) + '</span>' + (s.s ? ' <em>' + (s.s === 'L' ? 'left' : 'right') + '</em>' : ''); }
  function $(q) { return el.querySelector(q); }
  function $$(q) { return [].slice.call(el.querySelectorAll(q)); }
  function img(src) { return new Promise(function (ok, no) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = no; i.src = src; }); }
  // one sheet of slices -> bytes. Slices lie side by side, "cols" in a row, the head at the top of each
  function unpack(im, w, h, n, cols, put) {
    var c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; var g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0);
    var d = g.getImageData(0, 0, c.width, c.height).data; for (var k = 0; k < n; k++) { var X = (k % cols) * w, Y = Math.floor(k / cols) * h; for (var r = 0; r < h; r++) { var o = ((Y + r) * c.width + X) * 4; for (var q = 0; q < w; q++) put(k, r, q, d[o + q * 4]); } }
    c.width = c.height = 1;
  }
  function vol(g) { return new Uint8Array(g.n[0] * g.n[1] * g.n[2]); }
  function loadKind(kind) {      // kind: t1 | t2 | lab
    var g = kind === 'lab' ? M.lab : M.img, A = V[kind] = V[kind] || vol(g), nx = g.n[0], ny = g.n[1], H = M.head;
    var jobs = g.bands.map(function (b, i) { return img('assets/mri/' + kind + '_' + i + '.webp?' + M.v).then(function (im) { var h = b[1] - b[0];
      unpack(im, nx, h, ny, g.cols, function (k, r, q, v) { A[q + nx * (k + ny * (b[1] - 1 - r))] = v; }); draw(); }); });
    if (kind !== 'lab') { var B = V['h' + kind] = V['h' + kind] || vol(H); jobs.push(img('assets/mri/' + kind + '_h.webp?' + M.v).then(function (im) { unpack(im, H.n[0], H.n[1], H.n[2], H.cols, function (k, r, q, v) { B[q + H.n[0] * (r + H.n[1] * k)] = v; }); draw(); })); }
    return Promise.all(jobs).then(function () { V[kind + 'ok'] = true; status(); draw(); }, function () { fail(); });
  }
  function fail() { var m = $('.bm-st'); if (m) { m.textContent = 'The MRI could not be loaded. Please check the connection and open it again.'; m.hidden = false; } }
  function status() { var m = $('.bm-st'); if (m) m.hidden = !!(V.t1ok && V.labok && (S.seq === 't1' || V.t2ok)); }

  // ---------------------------------------------------------------- sampling
  function lab(x, y, z) { var g = M.lab, a = Math.round((x - g.o[0]) / g.s[0]), b = Math.round((y - g.o[1]) / g.s[1]), c = Math.round((z - g.o[2]) / g.s[2]); return !V.lab || a < 0 || b < 0 || c < 0 || a >= g.n[0] || b >= g.n[1] || c >= g.n[2] ? 0 : V.lab[a + g.n[0] * (b + g.n[1] * c)]; }
  function tri(A, g, x, y, z) {
    var a = (x - g.o[0]) / g.s[0], b = (y - g.o[1]) / g.s[1], c = (z - g.o[2]) / g.s[2], nx = g.n[0], ny = g.n[1]; if (a < 0 || b < 0 || c < 0 || a > nx - 1 || b > ny - 1 || c > g.n[2] - 1) return 0;
    var i = Math.min(a | 0, nx - 2), j = Math.min(b | 0, ny - 2), k = Math.min(c | 0, g.n[2] - 2), u = a - i, v = b - j, w = c - k, o = i + nx * (j + ny * k), p = nx * ny;
    function f(q) { var s = A[q] + (A[q + 1] - A[q]) * u, t = A[q + nx] + (A[q + nx + 1] - A[q + nx]) * u; return s + (t - s) * v; } var r = f(o); return w < 1e-6 ? r : r + (f(o + p) - r) * w;
  }
  function val(x, y, z) { var s = V[S.seq] ? S.seq : 't1', A = V[s], B = V['h' + s], h = M.head.join; if (z > h[1] && B) return tri(B, M.head, x, y, z); var v = tri(A, M.img, x, y, z); if (z > h[0] && B) { var t = (z - h[0]) / (h[1] - h[0]); v = v * (1 - t) + tri(B, M.head, x, y, z) * t; } return v; }

  // ---------------------------------------------------------------- the window of each plane, in mm: [horizontal from, to, vertical top, bottom]
  function reg() { return M.regions.filter(function (r) { return r.k === S.reg; })[0]; }
  function win(p, W, H) {
    var R = reg(), x = R.x, y = R.y || M.yr, z = R.z, a = p === 'sa' ? y : x, b = p === 'ax' ? [y[1], y[0]] : z, w = a[1] - a[0], h = Math.abs(b[1] - b[0]), k = Math.min(W / w, H / h) * S.zoom, ww = W / k, hh = H / k, ca = (a[0] + a[1]) / 2, cb = (b[0] + b[1]) / 2;
    if (S.zoom > 1) { ca = p === 'sa' ? S.pos.y : S.pos.x; cb = p === 'ax' ? S.pos.y : S.pos.z; var la = Math.max(0, (w - ww) / 2), lb = Math.max(0, (h - hh) / 2), ma = (a[0] + a[1]) / 2, mb = (b[0] + b[1]) / 2; ca = Math.max(ma - la, Math.min(ma + la, ca)); cb = Math.max(mb - lb, Math.min(mb + lb, cb)); }
    return { k: k, a0: ca - ww / 2, a1: ca + ww / 2, top: p === 'ax' ? cb - hh / 2 : cb + hh / 2, dir: p === 'ax' ? 1 : -1 };   // axial: front at the top
  }
  function mm(p, w, X, Y) { var a = w.a0 + X / w.k, b = w.top + w.dir * Y / w.k; return p === 'co' ? { x: a, y: S.pos.y, z: b } : p === 'sa' ? { x: S.pos.x, y: a, z: b } : { x: a, y: b, z: S.pos.z }; }
  function px(p, w, q) { var a = p === 'sa' ? q.y : q.x, b = p === 'ax' ? q.y : q.z; return [(a - w.a0) * w.k, (b - w.top) * w.dir * w.k]; }

  function paint(cv, p, W, H, opt) {
    var dpr = Math.min(2, window.devicePixelRatio || 1), w = win(p, W, H), step = 1 / Math.min(w.k * dpr, 0.9), nw = Math.max(1, Math.round((w.a1 - w.a0) / step)), nh = Math.max(1, Math.round(H / w.k / step));
    var g = cv.getContext('2d'), Wd = Math.round(W * dpr), Hd = Math.round(H * dpr); if (cv.width !== Wd) cv.width = Wd; if (cv.height !== Hd) cv.height = Hd;
    var t = cv._t || (cv._t = document.createElement('canvas')); t.width = nw; t.height = nh; var tg = t.getContext('2d'), im = tg.createImageData(nw, nh), D = im.data, L = new Uint8Array(nw * nh), i = 0;
    var gam = M.gamma || 1, names = S.names && !S.quiz, col = M._col;
    for (var r = 0; r < nh; r++) for (var c = 0; c < nw; c++, i++) {
      var a = w.a0 + (c + 0.5) * step, b = w.top + w.dir * (r + 0.5) * step, x = p === 'sa' ? S.pos.x : a, y = p === 'co' ? S.pos.y : p === 'sa' ? a : b, z = p === 'ax' ? S.pos.z : b;
      var v = val(x, y, z), l = L[i] = lab(x, y, z), o = i * 4; if (gam !== 1) v = 255 * Math.pow(v / 255, gam); D[o] = D[o + 1] = D[o + 2] = v; D[o + 3] = 255;
      if (l) { var f = l === S.sel ? 0.42 : names ? 0.16 : 0; if (f) { var C = l === S.sel ? [255, 176, 32] : col[l]; D[o] += (C[0] - v) * f; D[o + 1] += (C[1] - v) * f; D[o + 2] += (C[2] - v) * f; } }
    }
    tg.putImageData(im, 0, 0); g.setTransform(1, 0, 0, 1, 0, 0); /* the canvas keeps the scale of the last picture */ g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(t, 0, 0, Wd, Hd); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    // crosshair
    if (!opt.small) { var q = px(p, w, S.pos); g.strokeStyle = 'rgba(95,190,255,.55)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, q[1]); g.lineTo(q[0] - 9, q[1]); g.moveTo(q[0] + 9, q[1]); g.lineTo(W, q[1]); g.moveTo(q[0], 0); g.lineTo(q[0], q[1] - 9); g.moveTo(q[0], q[1] + 9); g.lineTo(q[0], H); g.stroke(); }   // the small picture is kept, its line is drawn in over()
    // letters for the directions
    g.font = '600 11px system-ui,sans-serif'; g.fillStyle = 'rgba(255,255,255,.72)'; g.textBaseline = 'middle'; var E = p === 'sa' ? ['A', 'P', 'S', 'I'] : p === 'co' ? ['R', 'L', 'S', 'I'] : ['R', 'L', 'A', 'P'];
    g.textAlign = 'left'; g.fillText(E[0], 7, H / 2); g.textAlign = 'right'; g.fillText(E[1], W - 7, H / 2); g.textAlign = 'center'; g.fillText(E[3], W / 2, H - 9);
    if (!opt.small) tags(g, p, w, W, H, L, nw, nh, names);
    cv._w = w;
  }
  function short(s) { return T(s.n).replace(/ \(.*\)$/, ''); }      // the picture itself shows the side
  // names on the picture: each at the widest place of its structure, the largest first, never one over another
  function tags(g, p, w, W, H, L, nw, nh, names) {
    var B = {}, i = 0, sx = W / nw, sy = H / nh, box = [[0, 0, 132, 38]], pl = [];
    for (var r = 0; r < nh; r++) { var run = 0; for (var c = 0; c <= nw; c++) { var l = c < nw ? L[i + c] : 0, pv = c ? L[i + c - 1] : 0; if (l && l === pv) run++; else { if (pv) { var o = B[pv] || (B[pv] = { n: 0, best: 0, x: 0, y: 0 }); o.n += run; if (run > o.best) { o.best = run; o.x = c - run / 2; o.y = r + 0.5; } } run = l ? 1 : 0; } } i += nw; }
    g.font = '600 ' + (W < 420 ? 11 : 12) + 'px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    var put = function (tx, x, y, on, dot) { var tw = g.measureText(tx).width, X = Math.max(tw / 2 + 4, Math.min(W - tw / 2 - 4, x)), b = [X - tw / 2 - 3, y - 8, X + tw / 2 + 3, y + 8]; if (y < 9 || y > H - 9) return; if (!on && box.some(function (q) { return b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1]; })) return; box.push(b); pl.push([tx, X, y, on]); if (dot) { g.beginPath(); g.arc(dot[0], dot[1], 3.4, 0, 7); g.fillStyle = on ? '#ffb020' : '#7fd0ff'; g.fill(); g.strokeStyle = 'rgba(0,0,0,.65)'; g.lineWidth = 1; g.stroke(); } };
    if (S.sel && B[S.sel] && !S.quiz) put(nm(M._by[S.sel]), B[S.sel].x * sx, B[S.sel].y * sy, true);
    if (names) Object.keys(B).map(Number).filter(function (l) { return l !== S.sel && B[l].n * sx * sy > (W < 420 ? 170 : 110); }).sort(function (a, b) { return B[b].n - B[a].n; }).forEach(function (l) { put(short(M._by[l]), B[l].x * sx, B[l].y * sy); });
    if (names || S.sel) pins(p, w, W, H).forEach(function (q) { if (names || q.l === S.sel) put(q.l === S.sel ? nm(M._by[q.l]) : short(M._by[q.l]), q.X, q.Y - 11, q.l === S.sel, [q.X, q.Y]); });
    pl.forEach(function (t) { g.lineWidth = 3.2; g.strokeStyle = 'rgba(0,0,0,.78)'; g.strokeText(t[0], t[1], t[2]); g.fillStyle = t[3] ? '#ffc24d' : '#ffffff'; g.fillText(t[0], t[1], t[2]); });
  }
  function pins(p, w, W, H) { var A = { co: 'y', sa: 'x', ax: 'z' }[p], lim = { co: 4, sa: 5, ax: 4 }[p], seen = {}; return M.pins.map(function (q) { return { l: q[0], x: q[1], y: q[2], z: q[3] }; }).filter(function (q) { if (Math.abs(q[A] - S.pos[A]) > lim) return false; var c = px(p, w, q); q.X = c[0]; q.Y = c[1]; return q.X > 0 && q.Y > 0 && q.X < W && q.Y < H; }).sort(function (a, b) { return Math.abs(a[A] - S.pos[A]) - Math.abs(b[A] - S.pos[A]); }).filter(function (q) { if (seen[q.l]) return false; return (seen[q.l] = true); }); }

  var raf = 0;
  function draw() { if (!raf) raf = requestAnimationFrame(function () { raf = 0; if (el && !el.hidden && V && V.t1) render(); }); }
  function render() {
    $$('.bm-pane').forEach(function (d) { if (!d.offsetWidth) return; var p = d.dataset.bp, cv = d.querySelector('canvas'), W = d.clientWidth, H = d.clientHeight; paint(cv, p, W, H, {}); cv.style.width = W + 'px'; cv.style.height = H + 'px'; });
    var k = { co: 'y', sa: 'x', ax: 'z' }; PL.forEach(function (p) { var r = $('[data-bs=' + p + ']'), q = range(p); r.min = q[0]; r.max = q[1]; r.step = q[2]; r.value = S.pos[k[p]] * (p === 'co' ? -1 : 1); });
    over();
  }
  function range(p) { var R = reg(); return p === 'co' ? [-M.yr[1], -M.yr[0], 2] : p === 'sa' ? [R.x[0], R.x[1], 2] : [R.z[0], R.z[1], 2]; }
  // small picture of the whole body with a frame around the part on show
  function over() { var c = $('.bm-over canvas'); if (!c.offsetWidth) return; var W = c.clientWidth, H = c.clientHeight, r = S.reg, z = S.zoom, n = S.names, s = S.sel, y = S.pos.y; if (c._k !== S.seq + !!V.t1ok + !!V.t2ok + W) { S.reg = 'all'; S.zoom = 1; S.names = false; S.sel = 0; S.pos.y = 12; c._b = c._b || document.createElement('canvas'); paint(c._b, 'co', W, H, { small: 1 }); c._w = c._b._w; S.reg = r; S.zoom = z; S.names = n; S.sel = s; S.pos.y = y; c._k = S.seq + !!V.t1ok + !!V.t2ok + W; }
    c.width = c._b.width; c.height = c._b.height; var g = c.getContext('2d'), d = c.width / W, w = c._w, R = reg(), b = [(R.x[0] - w.a0) * w.k, (w.top - R.z[1]) * w.k, (R.x[1] - R.x[0]) * w.k, (R.z[1] - R.z[0]) * w.k]; g.drawImage(c._b, 0, 0); g.setTransform(d, 0, 0, d, 0, 0); if (S.reg !== 'all') { g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(0, 0, W, b[1]); g.fillRect(0, b[1] + b[3], W, H); g.strokeStyle = '#ffb020'; g.lineWidth = 1.6; g.strokeRect(1, b[1], W - 2, b[3]); }
    g.strokeStyle = 'rgba(95,190,255,.9)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, (w.top - S.pos.z) * w.k); g.lineTo(W, (w.top - S.pos.z) * w.k); g.stroke(); }

  // ---------------------------------------------------------------- what lies under a point: its label, else a marked point close by
  function at(p, w, W, H, X, Y) { var q = mm(p, w, X, Y), l = 0, best = 15; pins(p, w, W, H).forEach(function (t) { var d = Math.hypot(t.X - X, t.Y - Y); if (d < best) { best = d; l = t.l; } }); return { q: q, l: l || lab(q.x, q.y, q.z) }; }
  function clampPos() { S.pos.x = Math.max(M.xr[0], Math.min(M.xr[1], S.pos.x)); S.pos.y = Math.max(M.yr[0], Math.min(M.yr[1], S.pos.y)); S.pos.z = Math.max(M.zr[0], Math.min(M.zr[1], S.pos.z)); }
  function tap(d, e) { var cv = d.querySelector('canvas'), b = cv.getBoundingClientRect(), h = at(d.dataset.bp, cv._w, b.width, b.height, e.clientX - b.left, e.clientY - b.top); S.pos = h.q; clampPos(); if (S.quiz) { answer(lab(h.q.x, h.q.y, h.q.z)); draw(); return; } S.sel = h.l; card(); draw(); }
  function go(l, keep) {      // jump to a structure (its number, or its name in the 3D atlas)
    if (typeof l === 'string') l = (M.structs.filter(function (x) { return x.a === l; })[0] || {}).i; var s = M._by[l]; if (!s) return; S.sel = l; S.pos = { x: s.c[0], y: s.c[1], z: s.c[2] }; if (!keep && S.reg !== 'all') { var R = reg(); if (!inReg(R)) setReg(best(S.pos), true); } else if (!keep) setReg(best(S.pos), true); card(); draw(); }
  function inReg(r, q) { q = q || S.pos; return q.x >= r.x[0] && q.x <= r.x[1] && q.z >= r.z[0] && q.z <= r.z[1]; }
  function best(q) { var b = null, m = 1e9; M.regions.forEach(function (r) { if (r.k === 'all') return; var d = Math.abs((r.z[0] + r.z[1]) / 2 - q.z) + (r.k === 'ar' ? 1e3 : 0); if (inReg(r, q) && d < m) { m = d; b = r.k; } }); return b || 'all'; }
  function setReg(k, q) { S.reg = k; S.zoom = 1; $$('[data-br]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.br === k); }); var R = reg(); if (!q) { if (S.pos.z < R.z[0] || S.pos.z > R.z[1]) S.pos.z = R.at ? R.at[2] : (R.z[0] + R.z[1]) / 2; if (R.at) { S.pos = { x: R.at[0], y: R.at[1], z: R.at[2] }; } } zoomBtn(); el.classList.toggle('whole', k === 'all'); draw(); }
  function zoomBtn() { $('[data-bz="-"]').disabled = S.zoom <= 1; $('[data-bz="+"]').disabled = S.zoom >= 4; }

  // ---------------------------------------------------------------- the card and the list
  function groups() { var G = []; M.groups.forEach(function (g) { var L = M.structs.filter(function (s) { return s.g === g; }); if (L.length) G.push([g, L]); }); return G; }
  function list() { return '<label class="bm-find"><span class="vh">Search a structure</span><input type="search" placeholder="Search a structure" autocomplete="off"></label><div class="bm-list">' + groups().map(function (G, i) { return '<details' + (i < 1 ? ' open' : '') + '><summary>' + esc(G[0]) + ' <span>(' + G[1].length + ')</span></summary><div class="slist">' + G[1].map(function (s) { return '<button type="button" class="chip' + (s.i === S.sel ? ' on' : '') + '" data-bl="' + s.i + '">' + nh(s) + '</button>'; }).join('') + '</div></details>'; }).join('') + '</div>'; }
  function card() {
    if (S.quiz) return; var s = M._by[S.sel], h;
    if (s) h = '<div class="mono">' + esc(s.g) + '</div><h3 class="bm-h">' + nh(s) + '</h3>' + (s.d ? '<p>' + esc(s.d) + '</p>' : '') + (s.a ? '<p><button type="button" class="chip" data-ba="' + esc(s.a) + '">Show it in the 3D atlas</button></p>' : '') + '<div class="sec"><span class="mono">All structures</span></div>' + list();
    else h = '<div class="mono">Whole-body MRI</div><h3>Tap any part of the picture</h3><p>' + (S.touched ? 'No name is stored for this point. Tap a coloured area or a blue dot, or choose from the list.' : 'The name appears, and the other two slices move to the same point. Or choose a structure from the list.') + '</p>' + list();
    S.touched = true; O.info(h);
  }
  // clicks in the card, which belongs to the page
  function cardClick(e) { var b = e.target.closest('[data-bl],[data-ba],[data-bq]'); if (!b || !el || el.hidden) return; if (b.dataset.bl) { go(+b.dataset.bl); if (O.phone()) $('.bm-panes').scrollIntoView({ block: 'center', behavior: 'smooth' }); } else if (b.dataset.ba) O.atlas(b.dataset.ba); else quiz(b.dataset.bq); }
  function cardFind(e) { var i = e.target; if (!i.closest || !i.closest('.bm-find')) return; var q = i.value.trim().toLowerCase(), L = i.closest('.bm-find').nextElementSibling; [].forEach.call(L.querySelectorAll('[data-bl]'), function (b) { var s = M._by[+b.dataset.bl]; b.hidden = !!q && (nm(s) + ' ' + s.n).toLowerCase().indexOf(q) < 0; }); [].forEach.call(L.querySelectorAll('details'), function (d, k) { var n = [].some.call(d.querySelectorAll('[data-bl]'), function (b) { return !b.hidden; }); d.hidden = !n; d.open = q ? n : k < 1; }); }

  // ---------------------------------------------------------------- find it: a structure is named, the visitor taps it
  function quiz(cmd) {
    if (cmd === 'end') { S.quiz = null; $('[data-bt=quiz]').setAttribute('aria-pressed', false); S.sel = 0; card(); draw(); return; }
    if (cmd === 'show') { var q = S.quiz; q.done = true; q.miss = true; S.sel = q.l; S.pos = { x: M._by[q.l].c[0], y: M._by[q.l].c[1], z: M._by[q.l].c[2] }; ask(); draw(); return; }
    var Q = S.quiz = S.quiz || { n: 0, ok: 0, used: [] }, L = M.structs.filter(function (s) { return s.q && Q.used.indexOf(s.i) < 0; }); if (!L.length) { Q.used = []; L = M.structs.filter(function (s) { return s.q; }); }
    var s = L[Math.floor(Math.random() * L.length)]; Q.l = s.i; Q.used.push(s.i); Q.done = false; Q.miss = false; Q.said = 0; S.sel = 0; $('[data-bt=quiz]').setAttribute('aria-pressed', true);
    S.pos = { x: s.c[0] > 0 ? -30 : 30, y: s.c[1], z: s.c[2] }; setReg(best({ x: s.c[0], z: s.c[2] }), true); if (O.phone()) setPlane('co'); ask(); draw();
  }
  function ask() { var Q = S.quiz, s = M._by[Q.l], w = Q.said && M._by[Q.said]; O.info('<div class="mono">Find it</div><h3>' + (Q.done ? '' : '<span class="bm-q">Tap:</span> ') + nh(s) + '</h3>' + (Q.done ? '<p class="bm-r ' + (Q.miss ? 'no' : 'ok') + '">' + (Q.miss ? 'Here it is, in colour.' : 'Correct.') + '</p>' + (s.d ? '<p>' + esc(s.d) + '</p>' : '') : Q.said === 0 ? '<p>It is on the coronal slice shown now. R is the right side of the body.</p>' : '<p class="bm-r no">' + (w ? 'Not quite. You tapped:' : 'Not quite. No name is stored there.') + (w ? ' <b>' + nh(w) + '</b>' : '') + '</p>') + '<p class="bm-qb">' + (Q.done ? '<button type="button" class="chip on" data-bq="next">Next</button>' : '<button type="button" class="chip" data-bq="show">Show me</button>') + '<button type="button" class="chip" data-bq="end">End</button></p><p class="mono">' + Q.ok + ' / ' + Q.n + '</p>'); var m = $('.bm-ask'); m.innerHTML = Q.done ? '' : '<span>Tap:</span> <b>' + nh(s) + '</b>'; m.hidden = Q.done; }
  function answer(l) { var Q = S.quiz; if (!Q || Q.done) return; if (!Q.tried) Q.tried = {}; if (l === Q.l) { Q.done = true; Q.n++; if (!Q.said) Q.ok++; S.sel = l; } else { Q.said = l || -1; } ask(); }

  function setPlane(p) { S.pl = p; el.dataset.pl = p; $$('[data-bv]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.bv === p); }); draw(); }
  function build() {
    el.innerHTML = '<div class="bm-bar"><button type="button" class="dvback" data-bt="back">&lsaquo; 3D atlas</button><b>Whole-body MRI</b><button type="button" class="chip" data-bt="brain">Brain in detail</button></div>' +
      '<div class="rgbar" role="group" aria-label="Part of the body">' + M.regions.map(function (r) { return '<button type="button" data-br="' + r.k + '" aria-pressed="false">' + esc(r.n) + '</button>'; }).join('') + '</div>' +
      '<div class="bm-tools"><span class="bm-pl" role="group" aria-label="Slice direction">' + PL.map(function (p) { return '<button type="button" data-bv="' + p + '" aria-pressed="false">' + NAME[p] + '</button>'; }).join('') + '</span>' +
      '<span role="group" aria-label="Kind of picture"><button type="button" data-bk="t1" aria-pressed="true" title="Fat is bright, water is dark">T1</button><button type="button" data-bk="t2" aria-pressed="false" title="Water is bright">T2</button></span>' +
      '<button type="button" data-bt="names" aria-pressed="true">Names</button><button type="button" data-bt="quiz" aria-pressed="false">Find it</button><span role="group" aria-label="Zoom"><button type="button" data-bz="-" aria-label="Zoom out">&minus;</button><button type="button" data-bz="+" aria-label="Zoom in">+</button></span></div>' +
      '<div class="bm-main"><div class="bm-over"><canvas aria-hidden="true"></canvas></div><div class="bm-panes">' + PL.map(function (p) { return '<div class="bm-box" data-bx="' + p + '"><div class="bm-pane" data-bp="' + p + '"><canvas role="img" aria-label="MRI slice"></canvas><span class="bm-n"><b>' + NAME[p] + '</b> <em>' + HINT[p] + '</em></span></div><label class="bm-sl"><span class="vh">Move through the ' + NAME[p].toLowerCase() + ' slices</span><input type="range" data-bs="' + p + '"></label></div>'; }).join('') + '<div class="bm-ask" role="status" hidden></div><div class="bm-st" role="status">Loading the MRI&hellip;</div></div></div>' +
      '<p class="bm-note">One man, scanned after death: blood does not flow, and most arteries are empty and narrow. Slices are 4 mm apart. For learning, not for diagnosis.</p>';
    el.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; var d = b.dataset;
      if (d.br) setReg(d.br); else if (d.bv) setPlane(d.bv); else if (d.bz) { S.zoom = Math.max(1, Math.min(4, S.zoom * (d.bz === '+' ? 1.5 : 1 / 1.5))); if (S.zoom < 1.1) S.zoom = 1; zoomBtn(); draw(); }
      else if (d.bk) { S.seq = d.bk; $$('[data-bk]').forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); if (S.seq === 't2' && !V.t2) loadKind('t2'); status(); draw(); }
      else if (d.bt === 'names') { S.names = !S.names; b.setAttribute('aria-pressed', S.names); draw(); } else if (d.bt === 'quiz') { if (S.quiz) { $('.bm-ask').hidden = true; quiz('end'); } else quiz('next'); }
      else if (d.bt === 'back') O.back(); else if (d.bt === 'brain') O.brain(); });
    $$('.bm-pane').forEach(function (d) { d.addEventListener('click', function (e) { tap(d, e); }); var tip = O.tip;
      d.addEventListener('mousemove', function (e) { if (S.quiz || !V.lab || !d.firstChild._w) return; var b = d.getBoundingClientRect(), h = at(d.dataset.bp, d.firstChild._w, b.width, b.height, e.clientX - b.left, e.clientY - b.top), t = $('.bm-tip'); if (!h.l) { t.style.opacity = 0; return; } var r = $('.bm-panes').getBoundingClientRect(); t.textContent = nm(M._by[h.l]); t.style.left = (e.clientX - r.left) + 'px'; t.style.top = (e.clientY - r.top) + 'px'; t.style.opacity = 1; });
      d.addEventListener('mouseleave', function () { $('.bm-tip').style.opacity = 0; });
      d.addEventListener('wheel', function (e) { e.preventDefault(); step(d.dataset.bp, e.deltaY > 0 ? 1 : -1); }, { passive: false }); });
    var tp = document.createElement('div'); tp.className = 'bm-tip b3tip'; $('.bm-panes').appendChild(tp);
    $$('[data-bs]').forEach(function (r) { r.addEventListener('input', function () { var p = r.dataset.bs; if (p === 'co') S.pos.y = -r.value; else if (p === 'sa') S.pos.x = +r.value; else S.pos.z = +r.value; draw(); }); });
    $('.bm-over').addEventListener('click', function (e) { var c = $('.bm-over canvas'), b = c.getBoundingClientRect(), z = c._w.top - (e.clientY - b.top) / c._w.k; setReg(best({ x: 0, z: z }), true); S.pos.z = z; clampPos(); draw(); });
    if (window.ResizeObserver) new ResizeObserver(draw).observe($('.bm-panes'));
  }
  function step(p, n) { var k = { co: 'y', sa: 'x', ax: 'z' }[p]; S.pos[k] += n * (p === 'ax' ? -3 : p === 'co' ? 4 : 3); clampPos(); draw(); }

  window.NUBodyMRI = {
    open: function (host, opts, id) {
      el = host; O = opts; var first = !M; el.hidden = false;
      if (first) { el.innerHTML = '<p class="bm-st">Loading the MRI&hellip;</p>'; document.addEventListener('click', cardClick); document.addEventListener('input', cardFind); }
      return (first ? fetch('assets/mri/body.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (j) { M = j; M._by = {}; M._col = {}; j.structs.forEach(function (s) { M._by[s.i] = s; M._col[s.i] = s.col; }); V = {}; build(); setPlane('co'); setReg('all'); loadKind('t1').then(function () { return loadKind('lab'); }); }) : Promise.resolve()).then(function () { S.touched = false; if (id) go(id); else { if (!first) S.sel = 0; card(); } status(); draw(); }).catch(function () { M = null; el.innerHTML = '<p class="bm-st">The MRI could not be loaded. Please check the connection and open it again.</p>'; });
    },
    close: function () { if (el) el.hidden = true; if (S.quiz) S.quiz = null; }, state: S, meta: function () { return M; }, label: lab, go: go, draw: draw
  };
})();
