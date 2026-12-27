// NeuroUnknown practice page, version 4.17: the catheter game, find the point, and steps in order. English texts are the keys of the
// page dictionary (i18n/ui.json). The 3D model is the one of Tests & Procedures (moved here while the page is open).
(function () {
  'use strict';
  var N = window.NUPL, A = N.A, DX = N.DX, esc = N.esc, $ = function (i) { return document.getElementById(i); }, KEY = 'nu-play1';
  var best = {}; try { best = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) {}
  function save() { try { localStorage.setItem(KEY, JSON.stringify(best)); } catch (e) {} }

  // ---- vessels a wire can end up in: [name, what it is, card in the atlas]
  var W = {
    iia: ['Internal iliac artery', 'It supplies the organs of the pelvis and the buttock.', 'internal_iliac_artery'],
    cia_l: ['Left common iliac artery', 'You crossed the fork of the aorta and are on the way down into the other leg.', 'common_iliac_artery'],
    ren_r: ['Right renal artery', 'It supplies the right kidney.', 'renal_artery'], ren_l: ['Left renal artery', 'It supplies the left kidney.', 'renal_artery'],
    sma: ['Superior mesenteric artery', 'It supplies the small bowel and the first half of the large bowel.', 'superior_mesenteric_artery'],
    coel: ['Coeliac trunk', 'It supplies the stomach, the liver and the spleen.', 'coeliac_trunk'],
    lsa: ['Left subclavian artery', 'It runs to the left arm and also gives the left vertebral artery to the brain.', 'subclavian_artery'],
    lcc: ['Left common carotid artery', 'It supplies the left side of the head and the brain. Every wire near the brain vessels carries a risk of stroke.', 'common_carotid'],
    bct: ['Brachiocephalic trunk', 'It leads to the right arm and the right side of the head.', 'brachiocephalic_trunk'],
    rca: ['Right coronary artery', 'It runs in the groove between the right atrium and the right ventricle.', 'heart'],
    lca: ['Left coronary artery', 'It supplies most of the left ventricle. The valve lies just below its opening.', 'heart'],
    cx: ['Circumflex branch', 'It turns to the back of the heart, in the groove between the left atrium and the left ventricle.', 'heart'],
    lv: ['Left ventricle', 'You passed the aortic valve. The coronary arteries leave just above it.', 'heart'],
    deepb: ['Deep brachial artery', 'It winds round the back of the humerus, together with the radial nerve.', 'axillary_branches'],
    ita: ['Internal thoracic artery', 'It runs down behind the ribs beside the breastbone. The left one is often used for a bypass.', 'chest_wall_arteries'],
    rcc: ['Right common carotid artery', 'It supplies the right side of the head and the brain. Every wire near the brain vessels carries a risk of stroke.', 'common_carotid'],
    dao: ['Descending aorta', 'It leads down to the belly and the legs. The heart lies in the other direction.', 'thoracic_aorta'],
    asc: ['Ascending aorta', 'It leads down to the heart. The way to the brain starts at the top of the arch.', 'aortic_arch'],
    rsa: ['Right subclavian artery', 'It leads to the right arm.', 'subclavian_artery'],
    eca: ['External carotid artery', 'It supplies the face and the scalp, not the brain.', 'eca'],
    oph: ['Ophthalmic artery', 'It supplies the eye.', 'ophthalmic'],
    aca: ['Anterior cerebral artery', 'It supplies the inner side of the frontal lobe, with the leg area.', 'aca_a1'],
    mca: ['Middle cerebral artery', 'It supplies the outer side of the brain. The aneurysm lies in the midline.', 'mca_m1'],
    scv: ['Right subclavian vein', 'It comes from the right arm.', 'subclavian_vein'],
    bcv_l: ['Left brachiocephalic vein', 'It crosses behind the breastbone and comes from the left side of the head and the left arm.', 'brachiocephalic_vein'],
    bcv_r: ['Right brachiocephalic vein', 'It comes from the right side of the head and the right arm.', 'brachiocephalic_vein'],
    ijv_l: ['Left internal jugular vein', 'It comes down from the head. The lead would run up the neck.', 'internal_jugular_vein'],
    azy: ['Azygos vein', 'It collects blood from the chest wall and joins the superior vena cava from behind.', 'azygos_veins'],
    svc: ['Superior vena cava', 'You passed through the right atrium and are on the way up to the neck.', 'great_vessels'],
    ivc: ['Inferior vena cava', 'You passed through the right atrium and are on the way down to the belly.', 'inferior_vena_cava'],
    cs: ['Coronary sinus', 'The large vein of the heart itself. Leads for the left ventricle are placed through it.', 'heart'],
    rva: ['Tip of the right ventricle', 'A dead end for this route. The way out leads up to the pulmonary valve.', 'heart'],
    rvo: ['Pulmonary trunk', 'You left the right ventricle through the pulmonary valve.', 'great_vessels'],
    lpa: ['Left pulmonary artery', 'It leads to the left lung. The balloon often floats to the right, and this route ends there.', 'pulmonary_vessels'],
    iiv: ['Internal iliac vein', 'It collects blood from the pelvis.', 'iliac_veins'],
    civ_l: ['Left common iliac vein', 'You crossed to the other side and are on the way down into the left leg.', 'iliac_veins'],
    rv_r: ['Right renal vein', 'It comes from the right kidney.', 'inferior_vena_cava'], rv_l: ['Left renal vein', 'It comes from the left kidney and crosses in front of the aorta.', 'inferior_vena_cava'],
    hv: ['Right hepatic vein', 'It comes from the liver and joins just below the diaphragm.', 'hepatic_veins'],
    tv: ['Right ventricle', 'You passed the tricuspid valve. The left atrium lies behind the wall between the atria.', 'heart'],
    mv: ['Left ventricle', 'You passed the mitral valve. The pulmonary veins open at the back of the left atrium.', 'heart'],
    fv: ['Femoral vein', 'It leads to the right side of the heart. In the groin it lies on the inner side of the artery.', 'deep_leg_veins'],
    fa: ['Femoral artery', 'It leads to the aorta. In the groin it lies between the vein (inner side) and the nerve (outer side).', 'femoral_artery'],
    fn: ['Femoral nerve', 'It lies on the outer side of the artery and must not be hit.', 'femoral_nerve'],
    ra: ['Radial artery', '', 'radial_artery'], ua: ['Ulnar artery', 'It lies on the little finger side, next to the ulnar nerve.', 'ulnar_artery'],
    ijv: ['Internal jugular vein', '', 'internal_jugular_vein'], cca: ['Common carotid artery', 'It lies deeper and closer to the midline than the vein. A hole here can bleed badly.', 'common_carotid']
  };
  var G1 = ['Common iliac artery', 'Abdominal aorta', 'Abdominal aorta, straight on', 'Thoracic aorta'], V1 = ['Common iliac vein', 'Inferior vena cava', 'Inferior vena cava, straight on'];
  var FEM = ['Femoral and external iliac artery', 'Common iliac artery', 'Abdominal aorta', 'Thoracic aorta'], FEV = ['Femoral and external iliac vein', 'Common iliac vein', 'Inferior vena cava'];
  // missions: route, first question, names of the right way at each fork, parts of the route, procedure page
  var M = [
    { id: 'coronary-wrist', way: 'cor_rad', n: 'Heart attack: through the wrist', to: 'Left anterior descending artery', d: 'A coronary artery is blocked. Bring the wire from the right wrist into the left anterior descending artery.', acc: 'wrist', want: 'ra', on: ['Axillary artery', 'Brachiocephalic trunk', 'Ascending aorta', 'Left coronary artery', 'Left anterior descending artery'], st: ['Radial artery', 'Brachial, axillary and subclavian artery', 'Brachiocephalic trunk', 'Ascending aorta', 'Left coronary artery', 'Left anterior descending artery'], pg: 'pci', lv: 1 },
    { id: 'coronary-groin', way: 'cor_fem', n: 'Heart attack: through the groin', to: 'Left anterior descending artery', d: 'The same goal by the longer way: from the right groin, up the aorta and round the arch.', acc: 'groin', want: 'fa', on: G1.concat(['Ascending aorta', 'Left coronary artery', 'Left anterior descending artery']), st: FEM.concat(['Aortic arch and ascending aorta', 'Left coronary artery', 'Left anterior descending artery']), pg: 'pci', lv: 2 },
    { id: 'right-heart-neck', way: 'rh_jug', n: 'Right heart catheter: through the neck', to: 'Right pulmonary artery', d: 'Measure the pressures in the right side of the heart. Watch how the curve changes from chamber to chamber.', acc: 'neck', want: 'ijv', vein: 1, pr: 1, on: ['Right brachiocephalic vein', 'Superior vena cava', 'Right ventricle, through the tricuspid valve', 'Pulmonary trunk, through the pulmonary valve', 'Right pulmonary artery'], st: ['Internal jugular vein', 'Brachiocephalic vein', 'Superior vena cava', 'Right atrium', 'Right ventricle', 'Pulmonary artery'], pg: 'rhc', lv: 1 },
    { id: 'right-heart-groin', way: 'rh_fem', n: 'Right heart catheter: through the groin', to: 'Right pulmonary artery', d: 'The same measurement, but from the right groin through the inferior vena cava.', acc: 'groin', want: 'fv', vein: 1, pr: 1, on: V1.concat(['Right atrium', 'Right ventricle, through the tricuspid valve', 'Pulmonary trunk, through the pulmonary valve', 'Right pulmonary artery']), st: FEV.concat(['Right atrium', 'Right ventricle', 'Pulmonary artery']), pg: 'rhc', lv: 2 },
    { id: 'stroke', way: 'stroke', n: 'Stroke: remove the clot', to: 'Right middle cerebral artery', d: 'A clot blocks the right middle cerebral artery. Every minute counts: find the shortest way from the groin to the brain.', acc: 'groin', want: 'fa', head: 1, on: G1.concat(['Brachiocephalic trunk', 'Right common carotid artery', 'Internal carotid artery', 'Middle cerebral artery']), st: FEM.concat(['Aortic arch', 'Brachiocephalic trunk', 'Common carotid artery', 'Internal carotid artery', 'Inside the skull', 'Middle cerebral artery']), pg: 'thromb', lv: 3 },
    { id: 'aneurysm', way: 'aneu', n: 'Aneurysm: place the coils', to: 'Anterior communicating artery', d: 'A small bulge of the anterior communicating artery has bled. Steer the catheter to it from the right side.', acc: 'groin', want: 'fa', head: 1, on: G1.concat(['Brachiocephalic trunk', 'Right common carotid artery', 'Internal carotid artery', 'Anterior cerebral artery']), st: FEM.concat(['Aortic arch', 'Brachiocephalic trunk', 'Common carotid artery', 'Internal carotid artery', 'Inside the skull', 'Anterior communicating artery']), pg: 'aneu', lv: 3 },
    { id: 'aortic-valve', way: 'tavi', n: 'New aortic valve (TAVI)', to: 'Aortic valve', d: 'The aortic valve is narrowed. Bring the new valve to it without surgery on the open chest.', acc: 'groin', want: 'fa', on: G1.concat(['Ascending aorta', 'Aortic valve']), st: FEM.concat(['Aortic arch and ascending aorta', 'Aortic valve']), pg: 'tavi', lv: 2 },
    { id: 'atrial-fibrillation', way: 'abl', n: 'Atrial fibrillation: reach the left atrium', to: 'Left pulmonary vein', d: 'Come from the vein, cross the thin wall between the atria and reach a pulmonary vein.', acc: 'groin', want: 'fv', vein: 1, on: V1.concat(['Right atrium', 'Right atrium, towards the wall between the atria', 'Left atrium, through the wall', 'Left pulmonary vein']), st: FEV.concat(['Right atrium', 'Left atrium', 'Pulmonary veins']), pg: 'ablation', lv: 3 },
    { id: 'pacemaker', way: 'pace', n: 'Pacemaker: place the lead', to: 'Tip of the right ventricle', d: 'Guide the lead from the vein below the left collarbone to the tip of the right ventricle.', vein: 1, on: ['Left brachiocephalic vein', 'Superior vena cava', 'Superior vena cava, straight on', 'Right atrium, towards the tricuspid valve', 'Right ventricle, through the tricuspid valve', 'Tip of the right ventricle'], st: ['Pocket and subclavian vein', 'Left brachiocephalic vein', 'Superior vena cava', 'Right atrium', 'Right ventricle'], pg: 'pacer', lv: 2 }
  ];
  var LV = ['', 'Easy', 'Medium', 'Hard'];
  // find the point: tests whose marks have clear places
  var PT = [['ecg', 'chest'], ['aus', 'all'], ['ecg', 'limb'], ['lp', 'points'], ['trach', 'points'], ['cvc', 'cvcp'], ['drain', 'tri'], ['pericard', 'pericard'], ['appy', 'appy'], ['ablation', 'pv'], ['savr', 'valves'], ['aneu', 'sites'], ['bron', 'ebus'], ['chole', 'ports'], ['hernia', 'hern'], ['pet', 'pet']].filter(function (q) { var t = test(q[0]); return t && t.items && t.items[q[1]] && t.items[q[1]].length > 2; });
  function test(id) { return (A.dx.clin || []).filter(function (t) { return t.id === id; })[0]; }
  var S = { tab: 'cath', xr: false, m: null }, b3 = function () { return DX.v && DX.v.b; };
  function stars(n) { return '<span class="plst" role="img" aria-label="' + n + ' of 3 stars">' + [1, 2, 3].map(function (i) { return '<i class="' + (i <= n ? 'on' : '') + '">★</i>'; }).join('') + '</span>'; }
  function side(h) { $('plSide').innerHTML = h; }
  function ctl(h) { $('plCtl').innerHTML = h; }
  function clock(s) { return Math.floor(s / 60) + ':' + ('0' + Math.floor(s % 60)).slice(-2); }

  // ---------------------------------------------------------------- start screens
  function tabs() { [].forEach.call(document.querySelectorAll('[data-plt]'), function (x) { if (x.dataset.plt === S.tab) x.setAttribute('aria-current', 'page'); else x.removeAttribute('aria-current'); }); $('plHint').hidden = S.tab !== 'cath'; }
  function home() {
    full(false);
    document.querySelector('[data-view=play]').classList.remove('playing'); stop(); tabs(); ctl(''); $('plList').hidden = false; $('plStage').classList.add('idle'); var h = '';
    if (S.tab === 'cath') { h = '<div class="plopt" role="group" aria-label="How to play"><button type="button" class="chip" data-xr="0" aria-pressed="' + !S.xr + '">Vessels in view</button><button type="button" class="chip" data-xr="1" aria-pressed="' + S.xr + '">X-ray view: harder</button></div><div class="plgrid">' + M.map(function (m) { var k = best[m.id] || 0, x = best[m.id + '+x'] || 0; return '<a class="plcard" href="#/play/' + m.id + '"><b>' + m.n + '</b><small>' + m.d + '</small><span class="plft"><span class="mono">' + LV[m.lv] + '</span>' + stars(k) + (x ? '<span class="plx">X-ray</span>' + stars(x) : '') + '</span></a>'; }).join('') + '</div>'; }
    if (S.tab === 'points') h = '<div class="plgrid">' + PT.map(function (q) { var t = test(q[0]), v = (t.vars || []).filter(function (x) { return x.id === q[1]; })[0]; return '<a class="plcard" href="#/play/points/' + q[0] + '-' + q[1] + '"><b>' + esc(t.n) + '</b><small>' + (t.vars && t.vars.length > 1 && v ? esc(v.n) : '') + '</small><span class="plft">' + stars(best['p-' + q[0] + '-' + q[1]] || 0) + '</span></a>'; }).join('') + '</div>';
    if (S.tab === 'steps') h = '<div class="plgrid">' + ST.map(function (t) { return '<a class="plcard" href="#/play/steps/' + t.id + '"><b>' + esc(t.n) + '</b><span class="plft">' + stars(best['s-' + t.id] || 0) + '</span></a>'; }).join('') + '</div>';
    $('plList').innerHTML = h; [].forEach.call(document.querySelectorAll('[data-xr]'), function (x) { x.addEventListener('click', function () { S.xr = x.dataset.xr === '1'; home(); }); });
  }
  function stage(three) { document.querySelector('[data-view=play]').classList.add('playing'); $('plList').hidden = true; $('plStage').classList.remove('idle'); $('plStage').classList.toggle('flat', !three); }
  function stop() { hold(0); clearInterval(S.tick); cancelAnimationFrame(S.raf); S.m = null; S.pq = null; var b = b3(); if (b) { b.gameEnd(); b.setMarks(null); if (b.gameXray) b.gameXray(false); } $('plHud').innerHTML = $('plLook').innerHTML = ''; $('plStage').classList.remove('xray'); }

  // ---------------------------------------------------------------- the catheter game
  function start(m) {
    stop(); stage(true); S.m = m; S.way = []; S.wrong = []; S.t = 0; S.dye = 0; S.fb = null; S.L = null; S.end = false; S.step = -1; S.k = -1; S.at = -1; S.xrm = S.xr;
    side('<div class="plhd"><a class="chip" href="#/play">All missions</a></div><h3>' + m.n + '</h3><p>' + m.d + '</p><p class="b3msg2">Loading the vessels…</p>'); ctl('');
    ready(function (b) { b.setEEG(null); b.playArc(null); b.setFocus({}); if (b.cut) b.setCut(false); DX.clOn = true; DX.clKey = null; b.opts.onGame = ev;
      b.gameStart(m.way, { vein: m.vein, head: m.head, acc: m.acc }).then(function (E) { if (!E || S.m !== m) return; if (m.acc) { S.L = b.gameAccess().map(function (q) { return { id: q.id }; }); S.ask = 'acc'; } else { S.ask = null; b.gameGo(); if (S.xrm) { b.gameXray(true); $('plStage').classList.add('xray'); } } S.t0 = performance.now(); S.tick = setInterval(hud, 1000); look(); draw(); buttons(); hud(); if (m.pr) press(); }); });
  }
  function ready(f) { var n = 0; (function w() { var b = b3(); if (b && b.meshes && b.meshes.length && b.gameStart) return f(b); if (n++ < 400) setTimeout(w, 150); })(); }
  function hud() { var m = S.m; if (!m) return; if (!S.end && S.ask !== 'acc') S.t += 1; $('plHud').innerHTML = '<span><small>Time</small><b class="notranslate">' + clock(S.t) + '</b></span><span><small>Wrong turns</small><b>' + S.wrong.length + '</b></span>' + (S.xrm ? '<span><small>Dye given</small><b>' + S.dye + '</b></span>' : ''); }
  function look() {   // buttons on the picture: turn, zoom, back to the wire, layers, full screen
    var B = function (k, t, l, p) { return '<button type="button" data-lk="' + k + '"' + (l ? ' aria-label="' + l + '" title="' + l + '"' : '') + (p == null ? '' : ' aria-pressed="' + p + '"') + '>' + t + '</button>'; }, b = b3(), E = b && b.game4; if (!E) return;
    $('plLook').innerHTML = '<div role="group" aria-label="Turn the model">' + B('front', 'Front') + B('right', 'Right') + B('back', 'Behind') + B('left', 'Left') + '</div><div role="group" aria-label="Zoom">' + B('in', '<span aria-hidden="true">+</span>', 'Zoom in') + B('out', '<span aria-hidden="true">−</span>', 'Zoom out') + B('tip', 'To the wire') + '</div><div role="group" aria-label="Show">' + B('bones', 'Bones', '', E.lay.bones) + B('organs', 'Organs', '', E.lay.organs) + B('full', S.full ? 'Close' : 'Full screen', '', !!S.full) + '</div>';
    [].forEach.call(document.querySelectorAll('[data-lk]'), function (x) { x.addEventListener('click', function () { var k = x.dataset.lk, b = b3(); if (!b || !b.game4) return; if (k === 'in' || k === 'out') b.gameLook(0, 0, k === 'in' ? .75 : 1.33); else if (k === 'tip') b.gameCentre(); else if (k === 'bones' || k === 'organs') x.setAttribute('aria-pressed', b.gameLayer(k)); else if (k === 'full') { full(!S.full); var y = document.querySelector('[data-lk=full]'); if (y) y.focus({ preventScroll: true }); } else b.gameView(k); }); });
  }
  // full screen: model, controls and questions together (moved out of the page so that nothing lies above them)
  function full(on) {
    var e = $('plStage'); on = !!on; if (on === !!S.full) return; if (on) { S.full = [e.parentNode, e.nextSibling, scrollY]; document.body.appendChild(e); } else { S.full[0].insertBefore(e, S.full[1]); var y = S.full[2]; S.full = null; setTimeout(function () { window.scrollTo(0, y); }, 0); }
    e.classList.toggle('plfull', on); document.body.classList.toggle('nu-fs', on); try { var d = document.documentElement; if (on && d.requestFullscreen && !document.fullscreenElement) d.requestFullscreen({ navigationUI: 'hide' }).catch(function () {}); else if (!on && document.fullscreenElement) document.exitFullscreen().catch(function () {}); } catch (_) {}
    look(); setTimeout(function () { var b = b3(); if (b) { b.resize(); if (S.m && !S.end) b.gameCentre(); } }, 90);
  }
  function buttons() {
    var acc = S.ask === 'acc'; ctl('<div class="plpad" role="group" aria-label="Move the catheter"><button type="button" data-tn="-1" aria-label="Turn the tip to the previous way"><span aria-hidden="true">↺</span><small>Turn</small></button><button type="button" data-mv="-1"' + (acc ? ' hidden' : '') + '><span aria-hidden="true">▼</span><small>Pull back</small></button><button type="button" class="go" data-mv="1"><span aria-hidden="true">▲</span><small>' + (acc ? 'Puncture here' : 'Push (hold)') + '</small></button><button type="button" data-tn="1" aria-label="Turn the tip to the next way"><span aria-hidden="true">↻</span><small>Turn</small></button>' + (S.xrm && !acc ? '<button type="button" class="dye" id="plDye"><span aria-hidden="true">●</span><small>Give dye</small></button>' : '') + '</div><p class="plkeys">Keyboard: left and right arrow turn the tip, up pushes, down pulls back. With Shift, the arrow keys turn the model; + and − zoom.</p><p class="plkeys pltouch"' + (acc ? '' : ' data-run') + '>Drag the model to turn it, pinch or scroll to zoom, move it with two fingers or the right mouse button.</p>');
    [].forEach.call(document.querySelectorAll('[data-tn]'), function (x) { x.addEventListener('click', function () { turn(+x.dataset.tn); }); });
    [].forEach.call(document.querySelectorAll('[data-mv]'), function (x) { var d = +x.dataset.mv; x.addEventListener('pointerdown', function (e) { e.preventDefault(); if (x.setPointerCapture) try { x.setPointerCapture(e.pointerId); } catch (_) {} press1(d); }); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) { x.addEventListener(n, function () { hold(0); }); }); x.addEventListener('contextmenu', function (e) { e.preventDefault(); }); x.addEventListener('click', function (e) { if (e.detail === 0) nudge(d); }); });
    var y = $('plDye'); if (y) y.addEventListener('click', dye);
  }
  function dye() { var b = b3(); if (!b || !S.m || S.end || S.ask === 'acc') return; S.dye++; b.gameDye(); hud(); }
  function press1(d) { if (S.ask === 'acc') { if (d > 0) answer(); return; } hold(d); }
  function nudge(d) { var a = S.ask === 'acc'; press1(d); clearTimeout(S.nt); if (!a) S.nt = setTimeout(function () { hold(0); }, 900); }   // a key press or a screen reader click: a short push
  function hold(d) { var b = b3(); if (b && b.game4) b.gameMove(d); }
  function turn(d) { var b = b3(); if (b && b.game4 && b.game4.opt) { b.gameTurn(d); mark(); } }
  function mark() { var b = b3(), i = b && b.game4 ? b.game4.sel : -1; [].forEach.call(document.querySelectorAll('[data-op]'), function (x) { x.setAttribute('aria-pressed', +x.dataset.op === i); }); }
  function answer() { var b = b3(), E = b.game4, q = S.L[E.sel]; if (q.id === S.m.want) { S.ask = null; S.fb = null; S.L = null; b.gameGo(); if (S.xrm) { b.gameXray(true); $('plStage').classList.add('xray'); } buttons(); draw(); }
    else { S.wrong.push(q.id); q.tried = true; E.opt[E.sel].tried = true; b.gameOpts(E.opt); S.fb = [0, q.id]; draw(); hud(); } }
  function ev(e) {
    var m = S.m; if (!m) return; if (e.t === 'step') { S.step = e.i; if (S.way.indexOf(e.i) < 0) S.way.push(e.i); draw(); }
    if (e.t === 'fork') { S.L = e.L; S.k = e.k; if (S.fb && S.fb[0] === 0) S.fb = null; draw(); }
    if (e.t === 'right') { S.L = null; S.at = e.k; S.fb = [1, m.on[e.k]]; draw(); }
    if (e.t === 'wrong') { S.L = null; S.wrong.push(e.id); S.fb = [0, e.id]; draw(); hud(); }
    if (e.t === 'goal') { S.end = true; S.L = null; clearInterval(S.tick); var n = S.wrong.length, k = n === 0 ? 3 : n <= 2 ? 2 : 1, id = m.id + (S.xrm ? '+x' : ''); S.k3 = k; if (!(best[id] >= k)) { best[id] = k; save(); } if (b3()) { b3().gameXray(false); $('plStage').classList.remove('xray'); } draw(); ctl(''); }
  }
  function nm(id) { return id === 'on' ? S.m.on[S.k] : W[id][0]; }
  function draw() {
    var m = S.m, h = '<div class="plhd"><a class="chip" href="#/play">All missions</a><button type="button" class="chip" id="plRe">Start again</button></div><h3>' + m.n + '</h3><p class="plgo"><small>Goal</small> <b>' + m.to + '</b></p>';
    if (S.end) { var i = M.indexOf(m), nx = M[(i + 1) % M.length], u = S.wrong.filter(function (x, j) { return S.wrong.indexOf(x) === j; });
      h += '<div class="plwin">' + stars(S.k3) + '<b>You reached the goal.</b><p>' + (S.wrong.length ? 'Look again at the vessels you took by mistake:' : 'No wrong turn on the whole way.') + '</p>' + (u.length ? '<div class="slist">' + u.map(function (x) { return '<a class="chip" href="#/atlas/' + W[x][2] + '">' + W[x][0] + '</a>'; }).join('') + '</div>' : '') + '<p><a class="chip on" href="#/play/' + nx.id + '">Next mission</a> <a class="chip" href="#/diagnostics/' + m.pg + '">About this procedure</a></p></div>'; }
    else if (S.L) { var acc = S.ask === 'acc'; h += '<p class="plq"><b>' + (acc ? 'Where do you go in?' : 'Which way now?') + '</b> <span>' + (S.xrm && !acc ? 'Give dye to see the vessels, then choose a letter.' : 'Choose a vessel, then push.') + '</span></p><div class="plops">' + S.L.map(function (q, j) { return '<button type="button" data-op="' + j + '" class="' + (q.tried ? 'no' : '') + '"><i style="background:' + (q.tried ? '#94a3b8' : ['#0ea5e9', '#f59e0b', '#a855f7', '#22c55e', '#ef4444'][j]) + '">' + 'ABCDE'[j] + '</i><span>' + (S.xrm && !acc && !q.tried ? 'Way ' + 'ABCDE'[j] : nm(q.id)) + '</span></button>'; }).join('') + '</div>'; }
    else if (!S.fb || S.fb[0]) h += '<p class="plq">Hold “Push” to move the wire forward.</p>';
    if (S.fb && !S.end) h += S.fb[0] ? '<div class="plfb ok"><b>Right.</b> <span>' + S.fb[1] + '</span></div>' : '<div class="plfb bad"><b>Wrong vessel:</b> <b>' + W[S.fb[1]][0] + '</b><p>' + W[S.fb[1]][1] + '</p>' + (S.ask === 'acc' ? '' : '<p><b>Pull back to the fork and turn the tip.</b></p>') + '</div>';
    if (m.pr && S.ask !== 'acc') h += '<div class="plpr"><small>Pressure at the tip (simulated curve)</small><canvas id="plPr" role="img" aria-label="Pressure at the tip (simulated curve)"></canvas><p id="plPt"></p></div>';
    h += '<ol class="plway">' + m.st.map(function (x, i) { return '<li class="' + (S.end || i < S.step ? 'done' : i === S.step ? 'now' : '') + '"' + (i === S.step && !S.end ? ' aria-current="step"' : '') + '>' + (S.end || i <= S.step || !S.xrm ? x : '…') + '</li>'; }).join('') + '</ol>';
    side(h); var r = $('plRe'); if (r) r.addEventListener('click', function () { start(m); }); [].forEach.call(document.querySelectorAll('[data-op]'), function (x) { x.addEventListener('click', function () { var b = b3(); if (b && b.game4) { b.gameSel(+x.dataset.op); mark(); } }); }); mark();
  }
  // pressure at the tip of the catheter: typical shapes in mmHg
  function press() {
    var g = function (a, c, w) { var q = (a - c) / w; return Math.exp(-q * q); }, t0 = performance.now(), wave = { ra: function (t) { return 4 + 2.4 * g(t, .1, .06) + 1.8 * g(t, .5, .08) - 1.2 * g(t, .32, .06); }, rv: function (t) { return 4 + 21 * Math.pow(Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (t - .16) / .38)))), .6) + 1.5 * g(t, .1, .05); }, pa: function (t) { return 9 + 15 * Math.pow(Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (t - .2) / .42)))), .8) + 3.2 * g(t, .64, .06) + 3 * (t < .2 ? 0 : Math.exp(-(t - .2) * 3)); }, we: function (t) { return 8 + 2 * g(t, .26, .07) + 2.6 * g(t, .68, .09) - 1 * g(t, .46, .07); } };
    var TX = { ra: 'Low and flat with two small waves: the pressure of a large vein and the right atrium.', rv: 'A steep peak, and between the beats the pressure falls back almost to zero: right ventricle.', pa: 'The peak stays the same, but the lowest pressure is higher, because the pulmonary valve has closed.', we: 'Wedge position: the catheter blocks a small branch and shows the pressure of the left atrium.' };
    (function f() { if (!S.m || !S.m.pr) return; S.raf = requestAnimationFrame(f); var c = $('plPr'); if (!c) return; var W1 = c.clientWidth, H = 110, r = Math.min(2, window.devicePixelRatio || 1); if (!W1) return; if (c.width !== Math.round(W1 * r)) { c.width = Math.round(W1 * r); c.height = H * r; } var x = c.getContext('2d'), cs = getComputedStyle(document.documentElement), y = function (p) { return H - 14 - p / 32 * (H - 22); }; x.setTransform(r, 0, 0, r, 0, 0); x.clearRect(0, 0, W1, H); x.font = '600 11px system-ui,sans-serif';
      [0, 10, 20, 30].forEach(function (q) { x.strokeStyle = cs.getPropertyValue('--line'); x.beginPath(); x.moveTo(26, y(q)); x.lineTo(W1, y(q)); x.stroke(); x.fillStyle = cs.getPropertyValue('--muted'); x.fillText(q, 4, y(q) + 4); }); x.fillText('mmHg', W1 - 34, 11);
      var bad = !S.L && S.fb && S.fb[0] === 0 && S.fb[1], o = S.at >= 0 ? S.m.on.slice(0, S.at + 1).join() : '', k = S.end ? 'we' : bad === 'rva' ? 'rv' : /Pulmonary trunk/.test(o) ? 'pa' : /Right ventricle/.test(o) ? 'rv' : 'ra', s = N.RM ? 0 : (performance.now() - t0) / 1000; x.strokeStyle = '#d98a00'; x.lineWidth = 2; x.beginPath(); for (var i = 0; i <= W1 - 26; i++) { var t = ((s + i / 95) / .85) % 1, v = y(wave[k](t)); if (i) x.lineTo(26 + i, v); else x.moveTo(26, v); } x.stroke(); var p = $('plPt'); if (p.dataset.k !== k) { p.dataset.k = k; p.textContent = TX[k]; } })();
  }

  // ---------------------------------------------------------------- find the point
  function points(tid, vid) {
    var t = test(tid), v = (t.vars || []).filter(function (x) { return x.id === vid; })[0] || { id: 'all', opt: {} }, I = t.items[vid]; stop(); stage(true); side('<p class="b3msg2">Loading…</p>');
    var Q = S.pq = { t: t, v: v, I: I, id: tid + '-' + vid, q: I.slice().sort(function () { return Math.random() - .5; }).slice(0, 6), i: 0, bad: 0, got: {}, miss: {} }; ctl('');
    ready(function (b) { b.setEEG(null); b.playArc(null); b.setFocus({}); if (b.cut) b.setCut(false); DX.clOn = true; DX.clKey = null; b.setClinic(t.kind, v.opt).then(function () { if (S.pq !== Q) return; Q.ok = true; pmarks(); pdraw(); }); });
  }
  function pmarks() { var Q = S.pq, b = b3(), t = Q.t, P = t.mk ? b.clin.mk[Q.v.opt.mk || t.mk] : t.id === 'ecg' ? b.clin.ecg : b.clin.aus; b.setMarks(Q.I.map(function (x) { var g = Q.got[x.id]; return { id: x.id, p: P[x.id], t: g ? x.t : '?', c: g ? '#15803d' : Q.miss[x.id] ? '#94a3b8' : '#1d4ed8', fg: '#fff' }; }), null, { cvcp: 34, pet: 36 }[Q.v.id] || t.ms || (Q.v.id === 'limb' ? 66 : 17), !!t.mk); }
  function pdraw(fb) {
    var Q = S.pq, done = Q.i >= Q.q.length, h = '<div class="plhd"><a class="chip" href="#/play/points">All rounds</a></div><h3>' + esc(Q.t.n) + '</h3>';
    if (done) { var k = Q.bad === 0 ? 3 : Q.bad <= 2 ? 2 : 1, id = 'p-' + Q.id; if (!(best[id] >= k)) { best[id] = k; save(); } h += '<div class="plwin">' + stars(k) + '<b>Round finished.</b><p><a class="chip on" href="#/play/points">Next round</a> <a class="chip" href="#/diagnostics/' + Q.t.id + '">About this procedure</a></p></div>'; Q.I.forEach(function (x) { Q.got[x.id] = 1; }); pmarks(); }
    else h += '<p class="plgo"><small>' + (Q.i + 1) + ' / ' + Q.q.length + '</small></p><p class="plask"><small>Tap on the model:</small><b>' + esc(Q.q[Q.i].n) + '</b></p>';
    side(h + (fb || ''));
  }
  function ppick(id) { var Q = S.pq; if (!Q || !Q.ok || Q.i >= Q.q.length || Q.got[id]) return; var q = Q.q[Q.i], x = Q.I.filter(function (y) { return y.id === id; })[0]; if (!x) return; if (id === q.id) { Q.got[id] = 1; Q.miss = {}; Q.i++; pmarks(); pdraw('<div class="plfb ok"><b>Right.</b> <span>' + esc(q.n) + '</span><p>' + esc(q.d || '') + '</p></div>'); } else { Q.bad++; Q.miss[id] = 1; pmarks(); pdraw('<div class="plfb bad"><b>Not here. This is:</b> <span>' + esc(x.n) + '</span></div>'); } }

  // ---------------------------------------------------------------- steps in order
  var ST = (A.dx.clin || []).filter(function (t) { return t.do && t.do.length > 3; });
  function order(id) {
    var t = test(id); stop(); stage(false); ctl(''); var L = t.do.map(function (x, i) { return i; }), D = [], bad = 0, mix = L.slice(); do { mix.sort(function () { return Math.random() - .5; }); } while (mix.join() === L.join());
    (function dr(fb) { var fin = D.length === L.length, h = '<div class="plhd"><a class="chip" href="#/play/steps">All procedures</a></div><h3>' + esc(t.n) + '</h3>'; if (fin) { var k = bad === 0 ? 3 : bad <= 2 ? 2 : 1; if (!(best['s-' + id] >= k)) { best['s-' + id] = k; save(); } h += '<div class="plwin">' + stars(k) + '<b>All steps are in order.</b><p><a class="chip on" href="#/play/steps">Next procedure</a> <a class="chip" href="#/diagnostics/' + id + '">About this procedure</a></p></div>'; } else h += '<p class="plq"><b>What comes next?</b> <span>Tap the steps in the right order.</span></p>';
      h += (fb || '') + '<ol class="plord">' + D.map(function (i) { return '<li><b>' + esc(t.do[i][0]) + '</b><small>' + N.dxC(t.do[i][1]).replace(/<a [^>]*data-cite[^]*?<\/a>/g, '') + '</small></li>'; }).join('') + '</ol>' + (fin ? '' : '<div class="plops">' + mix.filter(function (i) { return D.indexOf(i) < 0; }).map(function (i) { return '<button type="button" data-so="' + i + '"><span>' + esc(t.do[i][0]) + '</span></button>'; }).join('') + '</div>');
      side(h); [].forEach.call(document.querySelectorAll('[data-so]'), function (x) { x.addEventListener('click', function () { var i = +x.dataset.so; if (i === D.length) { D.push(i); dr(); } else { bad++; dr('<div class="plfb bad"><b>Not yet.</b> <span>Another step comes first.</span></div>'); } }); }); })();
  }

  // ---------------------------------------------------------------- page
  function go(h) { S.tab = h[1] === 'points' ? 'points' : h[1] === 'steps' ? 'steps' : 'cath'; tabs(); var m = M.filter(function (x) { return x.id === h[1]; })[0]; if (m) return start(m); if (h[1] === 'points' && h[2] && PT.some(function (q) { return q.join('-') === h[2]; })) return points.apply(null, h[2].split('-')); if (h[1] === 'steps' && h[2] && ST.some(function (t) { return t.id === h[2]; })) return order(h[2]); home(); }
  window.NUplay = { go: go, leave: function () { full(false); stop(); }, full: full, pick: ppick, M: M, W: W, S: S };
  var host = $('dxBrain'), dn = null; host.addEventListener('pointerdown', function (e) { dn = [e.clientX, e.clientY]; }); host.addEventListener('pointerup', function (e) { if (!dn || !DX.play || !S.m || S.end) return; if (Math.abs(e.clientX - dn[0]) + Math.abs(e.clientY - dn[1]) > 8) return; var r = host.getBoundingClientRect(), b = b3(), i = b && b.game4 ? b.gameHit(e.clientX - r.left, e.clientY - r.top) : -1; if (i >= 0) { b.gameSel(i); mark(); } });
  var K = { ArrowLeft: 0, ArrowRight: 0, ArrowUp: 1, ArrowDown: -1 };
  document.addEventListener('keydown', function (e) { if (!DX.play || !S.m || S.end || e.altKey || e.ctrlKey || e.metaKey || /^(INPUT|SELECT|TEXTAREA)$/.test((e.target || {}).tagName)) return; if (e.key === 'Escape' && S.full) return full(false); var b = b3(), z = e.key === '+' || e.key === '=' ? .85 : e.key === '-' || e.key === '_' ? 1.18 : 0; if (b && b.game4 && (z || e.shiftKey && e.key in K)) { e.preventDefault(); if (z) b.gameLook(0, 0, z); else b.gameLook(e.key === 'ArrowLeft' ? -.14 : e.key === 'ArrowRight' ? .14 : 0, e.key === 'ArrowUp' ? -.12 : e.key === 'ArrowDown' ? .12 : 0); return; } if (!(e.key in K)) return; e.preventDefault(); if (e.key === 'ArrowLeft') turn(-1); else if (e.key === 'ArrowRight') turn(1); else if (!e.repeat) press1(K[e.key]); });
  document.addEventListener('keyup', function (e) { if (DX.play && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) hold(0); });
  window.addEventListener('blur', function () { hold(0); });
  document.addEventListener('fullscreenchange', function () { if (!document.fullscreenElement && S.full) full(false); });
})();
