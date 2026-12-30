/* v4.23 close-up of a thrombectomy: a drawn piece of artery, step by step, for the two ways to remove the clot.
   Texts: A.dx.clin[thromb].cu (clinic_proc.py). A simple drawing, not to scale. Loaded only when the page is opened. */
window.NUthromb = function (host, cu, o) {
  'use strict';
  var esc = o.esc, T = o.T, dxC = o.dxC, RM = o.RM, S = { way: 'net', i: 0, t: RM ? 1 : 0, play: false, last: 0, hold: 0, seen: false }, cv, x, raf = 0;
  var COL = { clot: '#5b1220', guide: '#2f6fb0', micro: '#e0a020', net: '#6f7a88', suck: '#2e8b6f', blood: '#d13b3b' };
  var LEG = { net: [['clot', 'Clot'], ['guide', 'Guide catheter with balloon'], ['micro', 'Microcatheter'], ['net', 'Metal net (stent retriever)'], ['blood', 'Blood']],
    suck: [['clot', 'Clot'], ['guide', 'Guide catheter with balloon'], ['suck', 'Suction catheter'], ['blood', 'Blood']] };
  var W = 720, H = 240, Y = 150, R = 50, TIP = 130;                       // drawing units
  function L() { return cu[S.way]; }
  function cl(v) { return Math.max(0, Math.min(1, v)); }
  function ez(a, b, t) { t = cl((t - a) / (b - a)); return t * t * (3 - 2 * t); }   // 0 to 1 between times a and b
  function mix(a, b, k) { return a + (b - a) * k; }
  /* what is where at step i, time t (0 to 1) */
  function state(i, t) {
    var q = { guide: TIP, bal: 0, wire: -50, micro: -50, net: null, suck: -50, clot: 470, r: 46, pull: 0, suction: 0, flow: 0, dye: 0, out: false }, n = L().st.length;
    if (i === 0) { q.guide = -50; return q; }
    if (i === 1) { q.guide = mix(-50, TIP, ez(0, 0.6, t)); q.bal = ez(0.65, 0.8, t) * (1 - ez(0.88, 1, t)); return q; }
    if (i === n - 2) { q.out = true; q.flow = 1; q.dye = 1; return q; }
    if (i === n - 1) { q.out = true; q.flow = 1; q.guide = mix(TIP, -50, ez(0.1, 0.8, t)); return q; }
    if (S.way === 'net') {
      if (i === 2) { q.wire = mix(TIP, 628, ez(0, 0.6, t)); q.micro = mix(TIP, 600, ez(0.3, 1, t)); }
      if (i === 3) { var c = ez(0.55, 1, t); q.wire = t < 0.25 ? mix(628, TIP, ez(0, 0.25, t)) : -50; q.micro = mix(600, 372, c); if (t > 0.25) { var f = mix(TIP + 10, 592, ez(0.25, 0.52, t)); q.net = [f - 205, f]; } }
      if (i >= 4) { q.micro = 372; q.net = [387, 592]; q.sink = i === 4 ? ez(0, 1, t) : 1; }
      if (i === 5) { q.bal = ez(0, 0.18, t); q.suction = t > 0.12 ? 1 : 0; var d = 520 * ez(0.22, 1, t); q.pull = d; q.micro -= d; q.net = [387 - d, 592 - d]; q.clot -= d; }
    } else {
      if (i === 2) q.suck = mix(TIP, 412, ez(0, 1, t));
      if (i === 3) { q.suck = 414; q.suction = 1; q.bite = ez(0, 0.8, t); }
      if (i === 4) { q.bite = 1; q.suction = 1; q.bal = ez(0, 0.18, t); d = 500 * ez(0.2, 1, t); q.suck = 414 - d; q.clot -= d; q.pull = d; }
    }
    return q;
  }
  function wall() {                                                       // outline of the lumen: a tube that divides into two branches
    x.beginPath(); x.moveTo(-10, Y - R); x.lineTo(560, Y - R); x.bezierCurveTo(610, Y - R, 640, 78, 730, 46); x.lineTo(730, 108); x.bezierCurveTo(690, 118, 668, 134, 660, Y);
    x.bezierCurveTo(668, 166, 690, 182, 730, 192); x.lineTo(730, 254); x.bezierCurveTo(640, 222, 610, Y + R, 560, Y + R); x.lineTo(-10, Y + R); x.closePath();
  }
  function tube(x1, r, c, inner) {                                         // catheter from the left edge to x1
    if (x1 < -20) return; x.fillStyle = c; x.beginPath(); x.moveTo(-10, Y - r); x.lineTo(x1, Y - r); x.lineTo(x1, Y - r + 4.5); x.lineTo(-10, Y - r + 4.5); x.closePath(); x.fill();
    x.beginPath(); x.moveTo(-10, Y + r); x.lineTo(x1, Y + r); x.lineTo(x1, Y + r - 4.5); x.lineTo(-10, Y + r - 4.5); x.closePath(); x.fill();
    x.globalAlpha = inner; x.fillRect(-10, Y - r, x1 + 10, 2 * r); x.globalAlpha = 1;
  }
  function dots(q, now, dye) {
    var stop = q.out ? 0 : q.clot - 62, n = 110, v = RM ? 0 : now / 1000, i, k, px, py, up, u;
    for (i = 0; i < n; i++) {
      k = ((i * 0.6180339) % 1); u = ((i * 0.7548777) % 1) * 2 - 1;
      if (q.out) { px = ((k * 760 + v * 150 * (1 - 0.35 * u * u)) % 760) - 20; } else { px = k * 480 - 20 + 5 * Math.sin(v * 2 + i); if (px > stop - 4) continue; }
      if (q.bal > 0.6 && px < 120 && px > 40) continue;
      up = i % 2 ? 1 : -1; py = Y + u * (R - 7);
      if (px > 560) { var g = (px - 560) / 170; py = mix(Y + u * (R - 7), Y + up * 73 + u * 22, g * g * (3 - 2 * g)); if (px > 610 && Math.abs(py - Y) < 14 + (px - 610) * 0.25) py = Y + up * (16 + (px - 610) * 0.3); }
      x.fillStyle = dye ? '#1d2a44' : COL.blood; x.beginPath(); x.arc(px, py, 3.4, 0, 7); x.fill();
    }
  }
  function clot(q) {
    if (q.out) return; var w = 62, i, a, rr, P = [], c = q.clot, s = q.sink || 0;
    for (i = 0; i < 40; i++) { a = i / 40 * Math.PI * 2; rr = 1 + 0.05 * Math.sin(5 * a + 1) + 0.04 * Math.sin(9 * a); P.push([c + Math.cos(a) * w * rr, Y + Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), 0.6) * (q.r - 4 * s) * rr]); }
    // near the mouth of a catheter the soft clot becomes narrow and slips in
    var m = S.way === 'suck' ? (q.bite ? q.suck : -99) : (q.pull ? TIP : -99), rad = S.way === 'suck' ? 21 : 26;
    x.beginPath(); P.forEach(function (p, j) { var px = p[0], py = p[1]; if (m > 0 && q.pull + (q.bite || 0) > 0) { var g = cl((m + 55 - px) / 55); if (S.way === 'suck' && q.bite) { px -= 12 * q.bite * g; } py = Y + (py - Y) * mix(1, rad / 50, g); if (S.way === 'suck' && px < TIP + 30) py = Y + (py - Y) * mix(1, 0.8, cl((TIP + 30 - px) / 30)); } if (j) x.lineTo(px, py); else x.moveTo(px, py); });
    x.closePath(); x.fillStyle = COL.clot; x.fill();
  }
  function net(q) {
    if (!q.net) return; var a = q.net[0], b = q.net[1], open = function (px) { var g = cl((px - q.micro) / 34), e = cl((b - px) / 16 + 0.25), k = q.pull ? cl((px - TIP) / 60) : 1; return mix(6, 42, Math.min(g, k) * Math.min(1, e)); };
    x.strokeStyle = COL.net; x.lineWidth = 3; x.beginPath(); x.moveTo(-10, Y); x.lineTo(a, Y); x.stroke(); x.lineWidth = 2.6;
    for (var s = 0; s < 6; s++) { x.beginPath(); for (var p = a; p <= b; p += 3) { var y = Y + open(p) * Math.sin((p - a) / 26 + s * Math.PI / 3); if (p > a) x.lineTo(p, y); else x.moveTo(p, y); } x.stroke(); }
  }
  function arrows(now, r) { x.strokeStyle = '#fff'; x.lineWidth = 3; for (var i = 0; i < 3; i++) { var p = 100 - ((RM ? 0 : now / 14) + i * 34) % 100; x.beginPath(); x.moveTo(p + 7, Y - 8); x.lineTo(p, Y); x.lineTo(p + 7, Y + 8); x.stroke(); } }
  function draw(now) {
    var cw = cv.clientWidth; if (!cw) return; var d = Math.min(2, window.devicePixelRatio || 1), h = Math.round(cw * H / W), dk = getComputedStyle(document.documentElement).getPropertyValue('--ink').trim(), k, q = state(S.i, S.t);
    if (cv.width !== Math.round(cw * d)) { cv.width = Math.round(cw * d); cv.height = Math.round(h * d); } k = cv.width / W; x.setTransform(k, 0, 0, k, 0, -30 * k); x.clearRect(0, 0, W, 300);
    wall(); x.strokeStyle = '#b8655f'; x.lineWidth = 14; x.lineJoin = 'round'; x.stroke(); x.fillStyle = '#fbe9e6'; x.fill(); x.save(); wall(); x.clip();
    if (!q.out) { x.fillStyle = 'rgba(60,70,110,.16)'; x.fillRect(q.clot, 0, W, 300); }    // no blood reaches this part
    dots(q, now, q.dye);
    if (q.bal > 0.02) { x.fillStyle = 'rgba(120,175,225,.9)'; x.strokeStyle = COL.guide; x.lineWidth = 2; x.beginPath(); x.ellipse(82, Y, 34, mix(26, 52, q.bal), 0, 0, 7); x.fill(); x.stroke(); }
    if (S.way === 'suck') { tube(q.suck, 25, COL.suck, 0.32); clot(q); } else { clot(q); tube(Math.min(q.micro, 999), 9, COL.micro, 0.45); net(q); }
    if (q.wire > 0) { x.strokeStyle = '#1f2937'; x.lineWidth = 2.6; x.beginPath(); x.moveTo(-10, Y); x.lineTo(q.wire - 12, Y); x.quadraticCurveTo(q.wire, Y, q.wire + 3, Y - 12); x.stroke(); }
    tube(q.guide, 32, COL.guide, 0.3); if (q.suction) arrows(now); x.restore();
  }
  function text() {
    var s = L().st[S.i], n = L().st.length; host.querySelector('.tcu-n').textContent = (S.i + 1) + ' / ' + n; host.querySelector('.tcu-h').textContent = T(s[0]); host.querySelector('.tcu-t').innerHTML = dxC(s[1]);
    cv.setAttribute('aria-label', T(s[0])); host.querySelector('[data-tc=back]').disabled = !S.i; host.querySelector('[data-tc=next]').disabled = S.i === n - 1;
    var b = host.querySelector('[data-tc=play]'); b.textContent = T(S.play ? 'Pause' : 'Play'); b.setAttribute('aria-pressed', S.play); if (cu.pics) real();
  }
  function go(i, play) { S.i = Math.max(0, Math.min(L().st.length - 1, i)); S.t = RM ? 1 : 0; S.hold = 0; S.play = !!play; text(); kick(); }
  function tick(now) {
    raf = 0; if (!cv.isConnected || !cv.offsetParent) return; var dt = S.last ? Math.min(60, now - S.last) : 16; S.last = now; var moving = S.t < 1; S.t = Math.min(1, S.t + dt / 3400);
    if (!moving && S.play) { S.hold += dt; if (S.hold > 2600) { if (S.i < L().st.length - 1) { go(S.i + 1, true); return; } S.play = false; text(); } }
    draw(now); if (!RM && S.vis !== false) raf = requestAnimationFrame(tick);
  }
  function kick() { if (RM) { S.t = 1; draw(0); return; } S.last = 0; if (!raf) raf = requestAnimationFrame(tick); }
  /* v4.24: the real CT and X-ray pictures; one of them also stands beside the matching step of the drawing */
  function src(p) { return 'assets/procfig/thx_' + p[0] + '.jpg'; }
  function pics() {
    return '<div class="dxth tcu-ph"><b>Real pictures: what CT and X-ray are used for</b></div><ol class="tcu-p">' + cu.pics.map(function (p, i) {
      return '<li id="tcp' + i + '"><div class="tcu-i"><img src="' + src(p) + '" alt="' + esc(p[1]) + '" loading="lazy" decoding="async"></div><h4 class="tcu-h"><span translate="no">' + (i + 1) + '. </span><span>' + esc(p[1]) + '</span></h4><p class="tcu-t">' + dxC(p[2]) + '</p>' +
        '<p class="dxsmall"><span>' + (p[0] === 'flu' ? 'Picture (cropped):' : 'Picture (cropped, letters covered):') + '</span> <a href="https://doi.org/' + esc(p[3][1]) + '" target="_blank" rel="noopener" translate="no">' + esc(p[3][0]) + '</a>, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="license noopener" translate="no">CC BY 4.0</a></p></li>'; }).join('') + '</ol><p class="dxsmall">' + dxC(cu.pnote) + '</p>';
  }
  function real() {
    var b = host.querySelector('.tcu-r'), k = (cu.real[S.way] || {})[S.i], p = cu.pics[k]; b.hidden = !p; if (!p) return;
    if (b.dataset.k !== String(k)) { b.dataset.k = k; b.querySelector('img').src = src(p); }
    b.onclick = function () { document.getElementById('tcp' + k).scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'center' }); };
  }
  if (cu.pics) { host.innerHTML = '<div></div>' + pics(); host = host.firstChild; }
  function build() {
    host.innerHTML = '<div class="dxth"><b>Close-up: how the clot is removed</b><span class="clsw">' + ['net', 'suck'].map(function (k) { return '<button type="button" class="chip" data-tcw="' + k + '" aria-pressed="' + (k === S.way) + '">' + esc(cu[k].n) + '</button>'; }).join('') + '</span></div>' +
      '<canvas class="tcu-cv" role="img"></canvas><div class="tcu-b"><div class="tcu-x" aria-live="polite"><span class="mono tcu-n" translate="no"></span><h4 class="tcu-h"></h4><p class="tcu-t"></p></div>' + (cu.pics ? '<button type="button" class="tcu-r" hidden><img alt=""><span>Real X-ray at this step</span></button>' : '') +
      '<div class="tcu-k"><button type="button" class="chip" data-tc="back">Back</button><button type="button" class="chip on" data-tc="play">Play</button><button type="button" class="chip" data-tc="next">Next</button></div></div>' +
      '<ul class="tcu-l">' + LEG[S.way].map(function (l) { return '<li><i style="background:' + COL[l[0]] + '"></i><span>' + l[1] + '</span></li>'; }).join('') + '</ul><p class="dxsmall">' + dxC(cu.note) + '</p>';
    cv = host.querySelector('canvas'); x = cv.getContext('2d');
    [].forEach.call(host.querySelectorAll('[data-tcw]'), function (b) { b.addEventListener('click', function () { S.way = b.dataset.tcw; build(); go(2, S.play); host.querySelector('[data-tcw=' + S.way + ']').focus(); }); });
    host.querySelector('[data-tc=back]').onclick = function () { go(S.i - 1); }; host.querySelector('[data-tc=next]').onclick = function () { go(S.i + 1); };
    host.querySelector('[data-tc=play]').onclick = function () { if (S.play) { S.play = false; text(); } else if (S.i === L().st.length - 1) go(0, true); else { S.play = true; S.hold = 2600; text(); kick(); } };
    text(); if (io) io.disconnect(); if (window.IntersectionObserver) { io = new IntersectionObserver(function (e) { S.vis = e[0].isIntersecting; if (S.vis) kick(); }); io.observe(cv); } kick();
  }
  var io = null; build(); window.addEventListener('resize', function () { if (cv.isConnected) draw(performance.now()); });
  return { go: go, S: S };
};
