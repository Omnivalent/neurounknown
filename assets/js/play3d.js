// NeuroUnknown 3D viewer, version 4.19: the catheter game. A wire is pushed along the real vessels of the model; at every fork the
// player turns the tip and chooses the way. Routes and wrong turns: assets/data/cathgame.json (src/neurounknown/cathgame3d.py).
import * as THREE from 'three';

const V3 = a => new THREE.Vector3(a[0], a[2], -a[1]);
export const PCOL = ['#0ea5e9', '#f59e0b', '#a855f7', '#22c55e', '#ef4444'];
const DYE = /artery|arteries|aorta|carotid|coronary|trunk|branch|vein|vena|vessels/i;

export function installPlay(Brain) {
  const P = Brain.prototype, calm = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const free = o => o.traverse(q => { if (q.geometry) q.geometry.dispose(); if (q.material) { if (q.material.map) q.material.map.dispose(); q.material.dispose(); } });
  const badge = (t, col, on) => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.beginPath(); x.arc(64, 64, 54, 0, 7); x.fillStyle = col; x.fill(); x.lineWidth = on ? 14 : 7; x.strokeStyle = '#fff'; x.stroke(); if (on) { x.beginPath(); x.arc(64, 64, 61, 0, 7); x.lineWidth = 5; x.strokeStyle = '#0b1220'; x.stroke(); }
    x.fillStyle = '#0b1220'; x.font = '800 64px system-ui,Arial,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, 64, 69); const m = new THREE.CanvasTexture(c); m.colorSpace = THREE.SRGBColorSpace; return m; };
  const arc = pts => { const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + pts[i].distanceTo(pts[i - 1])); return L; };
  const at = (g, s) => { const L = g.L; let i = 1; while (i < L.length - 1 && L[i] < s) i++; return g.pts[i - 1].clone().lerp(g.pts[i], Math.max(0, Math.min(1, (s - L[i - 1]) / Math.max(0.01, L[i] - L[i - 1])))); };
  const cut = (g, a, b) => { const r = [at(g, a)]; g.pts.forEach((p, i) => { if (g.L[i] > a + 0.5 && g.L[i] < b - 0.5) r.push(p); }); r.push(at(g, b)); return r; };
  const wide = (M, U, f) => { M.onBeforeCompile = sh => { sh.uniforms.uR = U; sh.vertexShader = 'uniform float uR;\n' + sh.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normal * (uR * ${f} - 1.0);`); }; return M; };

  // v4.17 the view belongs to the player: it follows the tip only while the wire moves, and never changes an angle or a zoom that was chosen by hand
  P.gameHand = function () { const c = this.controls; if (!c || this.hand4) return; this.hand4 = true; let a = null; const pos = () => [...this.camera.position.toArray(), ...c.target.toArray()];
    c.addEventListener('start', () => { const E = this.game4; if (E) { a = pos(); E.hold = true; } }); c.addEventListener('end', () => { const E = this.game4; if (!E) return; E.hold = false; if (a && pos().some((x, i) => Math.abs(x - a[i]) > 0.5)) E.free = true; a = null; });
    this.renderer.domElement.addEventListener('wheel', () => { if (this.game4) this.game4.free = true; }, { passive: true }); };
  P.gameRoom = function () { const E = this.game4; if (E) this.setLimits(E.mid, E.room, 2600); };
  P.gameFly = function (b, dir, ms) { const E = this.game4, u = this.camera.position.clone().sub(this.controls.target).normalize(); this.flyBox(b, E.free ? u.toArray() : dir, ms); this.gameRoom(); };
  P.gameView = function (d) { const E = this.game4, c = this.controls; if (!E || !c) return; const q = this.camera.position.clone().sub(c.target), D = { front: [-0.1, 0.05, -1], right: [1, 0.05, -0.05], left: [-1, 0.05, -0.05], back: [0.1, 0.05, 1] }[d]; E.free = true; this.fly(c.target, q.length(), new THREE.Vector3(...D), calm() ? 1 : 800); this.flight.sph = true; };
  P.gameLook = function (a, b, z) { const E = this.game4, c = this.controls; if (!E || !c) return; const s = new THREE.Spherical().setFromVector3(this.camera.position.clone().sub(c.target)); s.theta += a; s.phi = THREE.MathUtils.clamp(s.phi + b, 0.12, Math.PI - 0.12); s.radius = THREE.MathUtils.clamp(s.radius * (z || 1), c.minDistance, c.maxDistance); this.flight = null; this.camera.position.copy(c.target).add(new THREE.Vector3().setFromSpherical(s)); this.camera.lookAt(c.target); E.free = true; this.dirty = true; };
  P.gameCentre = function () { const E = this.game4; if (!E) return; if (!E.stage && !E.box) E.box = [new THREE.Box3().setFromPoints(E.main.pts).expandByScalar(20), E.o.tube && at(E.main, E.main.T).y > -225 ? [1, 0.08, -0.45] : [-0.16, 0.05, -1]]; E.free = false; if (E.box) this.gameFly(E.box[0].clone(), E.box[1], calm() ? 1 : 700); else { E.follow = true; E.settle = true; this.flight = null; } this.dirty = true; };
  P.gameLayer = function (k) { const E = this.game4; if (!E) return false; const S = E.only.sys, on = !E.lay[k]; E.lay[k] = on; if (k === 'bones') S.bones = on ? 0.17 : 0; else for (const i of ['lung', 'airways', 'oesophagus', 'diaphragm', 'liver', 'stomach', 'spleen', 'pancreas', 'kidney', 'small_bowel', 'large_bowel', 'bladder']) if (on) { if (E.only.ids[i] == null) E.only.ids[i] = /lung|diaphragm|bowel/.test(i) ? 0.16 : 0.3; } else if (E.only.ids[i] === 0.16 || E.only.ids[i] === 0.3) delete E.only.ids[i]; this.apply(); this.dirty = true; return on; };

  P.ensureGame = function () { return this.gameP || (this.gameP = fetch('assets/data/cathgame.json?v=426').then(r => r.json()).then(d => (this.gameD = d)).catch(() => { this.gameP = null; })); };

  // way: id of the route; o: {vein, head, acc, want}
  P.gameStart = function (way, o) {
    this.gameEnd(); const key = this.gameKey = {}; this.clinKey = 'game'; if (this.endClinic) this.endClinic(); this.dive4 && this.setDive(null);
    const ids = { heart: 0.42, great_vessels: 0.2, vagal_trunks: 0, pulmonary_vessels: 0.16 };
    if (o.vein) Object.assign(ids, { inferior_vena_cava: 0.55, iliac_veins: 0.6, deep_leg_veins: 0.5, internal_jugular_vein: 0.6, brachiocephalic_vein: 0.6, subclavian_vein: 0.6, hepatic_veins: 0.5, azygos_veins: 0.6, superior_vena_cava: 0, great_vessels: 0.36, pulmonary_vessels: 0.2 });
    if (o.head) Object.assign(ids, { skull: 0.1, mandible: 0.08, teeth: 0.08, ica: 1, ica_cervical: 0.8, mca_m1: 1, mca_m2: 1, mca_m3: 0.7, aca_a1: 1, aca_a2: 1, acom: 1, pca_p1: 1, pca_p2: 1, basilar: 1 });
    const acc = { groin: ['femoral_artery', 'external_iliac_artery', 'deep_leg_veins', 'iliac_veins', 'femoral_nerve'], wrist: ['radial_artery', 'ulnar_artery'], neck: ['internal_jugular_vein', 'common_carotid'] }[o.acc] || [], keep = {}; for (const k of acc) { keep[k] = ids[k]; ids[k] = 1; }
    const only = { ids, sys: { bones: 0.17, arteries: o.vein || o.tube ? 0 : 0.5 } }, both = acc.length > 0, sc = o.sc && this.gameScene ? this.gameScene(o.sc) : {}, ld = sc.load || {};
    if (o.tube) { for (const k in ids) delete ids[k]; Object.assign(ids, sc.ids); if (sc.sys && sc.sys.bones) only.sys.bones = sc.sys.bones; } this.clinScene = null;
    return this.ensureGame().then(() => { const w = this.gameD && this.gameD.way[way]; if (w && w.show) for (const k in w.show) if (acc.includes(k)) keep[k] = w.show[k]; else ids[k] = w.show[k];
      return Promise.all([this.setBody({ reg: 'htal', sys: { bones: 2, organs: 2, arteries: !o.vein && !o.tube || both || ld.arteries ? 2 : 0, veins: o.vein || both ? 2 : 0, nerves: o.acc === 'groin' ? 2 : 0, glands: o.sc && ld.glands || (w && w.show && w.show.pituitary) ? 2 : 0 }, only }, true), ld.inside || w && w.show && w.show.kidney_inside ? this.ensureInside() : 0, this.gameClin && sc.clin ? this.gameClin(sc.clin) : 0]); }).then(() => {
      if (this.disposed || this.gameKey !== key || !this.gameD) return null; const W = this.gameD.way[way], pts = W.p.map(V3), g = { pts, L: arc(pts) }; g.T = g.L[g.L.length - 1];
      const F = []; for (const f of W.f) { const q = f.p.map(V3), b = { id: f.id, s: f.s, pts: q, L: arc(q) }; b.T = b.L[b.L.length - 1]; const l = F[F.length - 1]; if (l && f.s - l.s0 < (W.m || 16)) { l.b.push(b); l.s1 = f.s; } else F.push({ s0: f.s, s1: f.s, b: [b] }); }
      F.forEach((f, i) => { f.at = Math.max(i ? F[i - 1].s1 + 3 : 6, f.s0 - 5); f.done = false; f.tried = {}; });
      const G = new THREE.Group(); this.group.add(G); const U = { value: 1.4 };
      const tip = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 14), new THREE.MeshBasicMaterial({ color: '#f59e0b', depthTest: false, transparent: true, toneMapped: false })); tip.renderOrder = 14; G.add(tip);
      const E = this.game4 = { way, o, main: g, F, G, U, tip, ends: W.e, step: -1, s: 0, dir: 0, k: -1, sel: 0, side: null, tr: 1, dye: 0, xray: false, last: 0, opt: null, acc: null, follow: false, keep, only, won: false, free: false, lay: { bones: true, organs: false } };
      { const b = new THREE.Box3().setFromPoints(g.pts); E.mid = b.getCenter(new THREE.Vector3()); E.room = b.getSize(new THREE.Vector3()).length() * 0.6 + 260; } this.gameHand();
      this.gameWire(g); this.setAutoRotate && this.setAutoRotate(false); this.dirty = true;
      if (o.acc) { const A = this.gameD.acc[o.acc]; E.acc = Object.keys(A).map(id => ({ id, p: V3(A[id]) })); for (let i = 0; i < way.length % 3; i++) E.acc.push(E.acc.shift()); } return E; });
  };
  P.gameEnd = function () { const E = this.game4; this.gameKey = null; if (!E) return; this.gameOpts(null); this.group.remove(E.G); if (this.gameClin && this.clin4) this.gameClin({}); free(E.G); this.game4 = null; this.dirty = true; };

  P.gameWire = function (g) {
    const E = this.game4; if (E.w) { E.G.remove(E.w); free(E.w); } const n = Math.min(900, Math.max(40, Math.round(g.T / 2))), c = new THREE.CatmullRomCurve3(g.pts, false, 'centripetal'), t = new THREE.TubeGeometry(c, n, 1, 8, false), w = E.w = new THREE.Group();
    const halo = new THREE.Mesh(t, wide(new THREE.MeshBasicMaterial({ color: '#fff', depthTest: false, transparent: true, opacity: 0.85, toneMapped: false, side: THREE.BackSide }), E.U, '1.8')), m = new THREE.Mesh(t, wide(new THREE.MeshBasicMaterial({ color: '#0b1220', depthTest: false, transparent: true, toneMapped: false }), E.U, '1.0')); halo.renderOrder = 12; m.renderOrder = 13; halo.name = 'halo'; w.add(halo, m); E.G.add(w); E.cur = g; E.t = t; E.n = n; this.gamePlace();
  };
  P.gamePlace = function () { const E = this.game4; E.t.setDrawRange(0, Math.max(1, Math.round(E.s / E.cur.T * E.n)) * 48); E.tip.position.copy(at(E.cur, E.s)); this.dirty = true; };

  // the choices at a fork: short coloured tubes with a letter; list: [{n, p: points}]
  P.gameOpts = function (L) {
    const E = this.game4; if (!E) return; if (E.og) { E.G.remove(E.og); free(E.og); E.og = null; } E.opt = L; this.dirty = true; if (!L) return; const G = E.og = new THREE.Group();
    L.forEach((q, i) => { const g = new THREE.Group(), on = i === E.sel, col = q.tried ? '#94a3b8' : PCOL[i];
      if (q.p.length > 1) { const t = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(q.p, false, 'centripetal'), 40, 1, 10, false), m = new THREE.Mesh(t, wide(new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: on ? 0.95 : 0.55, depthTest: false, toneMapped: false }), E.U, on ? '2.6' : '1.5')); m.renderOrder = on ? 11 : 10; g.add(m); }
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: badge('ABCDE'[i], col, on), depthTest: false, transparent: true, toneMapped: false })); s.position.copy(q.p[q.p.length - 1]); s.renderOrder = 15; s.userData.big = on; g.add(s); G.add(g); q.at = s.position; }); E.G.add(G); };
  P.gameSel = function (i) { const E = this.game4; if (!E || !E.opt) return; E.sel = (i + E.opt.length) % E.opt.length; this.gameOpts(E.opt); };
  P.gameTurn = function (d) { const E = this.game4; if (!E || !E.opt) return; this.gameSel(E.sel + d); };

  // first question: which vessel is punctured
  P.gameAccess = function (show) { const E = this.game4, L = E.acc.map((a, i) => ({ id: a.id, p: [a.p] })); E.stage = 'acc'; E.sel = 0; if (!show) this.gameOpts(L); const b = new THREE.Box3().setFromPoints(E.acc.map(a => a.p)).expandByScalar(E.o.acc === 'wrist' ? 42 : 52), v = E.o.acc === 'neck' ? [-0.35, 0.02, -1] : [-0.1, 0.05, -1]; E.box = [b.clone(), v]; this.gameFly(b, v, calm() ? 1 : 900); return L; };
  P.gameGo = function () { const E = this.game4; E.stage = 'run'; E.box = null; this.gameOpts(null); for (const k in E.keep) { if (E.keep[k] == null) delete E.only.ids[k]; else E.only.ids[k] = E.keep[k]; } if (!E.o.vein) { for (const k of ['deep_leg_veins', 'iliac_veins', 'internal_jugular_vein', 'femoral_nerve']) E.only.ids[k] = 0; Object.assign(E.only.ids, { inferior_vena_cava: 0, brachiocephalic_vein: 0, subclavian_vein: 0 }); } else E.only.ids.common_carotid = 0; this.apply(); E.s = 1; this.gamePlace(); E.follow = true; if (!E.o.acc) { E.box = [new THREE.Box3().setFromPoints(E.main.pts).expandByScalar(20), E.o.tube && at(E.main, E.main.T).y > -225 ? [1, 0.08, -0.45] : [-0.16, 0.05, -1]]; this.gameFly(E.box[0].clone(), E.box[1], calm() ? 1 : 900); E.follow = false; } };
  P.gameMove = function (d) { const E = this.game4; if (!E || E.stage === 'acc' || E.won) return; E.dir = d; E.last = 0; if (d) { E.follow = true; E.box = null; if (this.flight) this.flight = null; } this.dirty = true; };
  P.gameXray = function (on) { const E = this.game4; if (E) { E.xray = !!on; this.dirty = true; } };
  P.gameDye = function () { const E = this.game4; if (E) { E.dye = performance.now() + 4500; this.dirty = true; } };

  // v4.19 the action at the goal, drawn in a simple form: stent, coils, clot in a retriever, filter. r: radius in mm; a, b: mm before the end of the way
  P.gameAct = function (kind, r, a, b) {
    const E = this.game4; if (!E || E.act) return false; if (kind === 'dye') return this.gameFill(); const g = E.main, G = new THREE.Group(), parts = [], mat = (c, o) => new THREE.MeshStandardMaterial({ color: c, metalness: 0.55, roughness: 0.35, emissive: c, emissiveIntensity: 0.28, transparent: o < 1, opacity: o }), M = mat('#dbe4ee', 1);
    const D = new THREE.MeshBasicMaterial({ color: '#1f3550', transparent: true, depthTest: false }); M.transparent = true; M.depthTest = false;
    const tube = (pts, w) => { const n = Math.min(420, pts.length * 3), c = new THREE.CatmullRomCurve3(pts, false, 'centripetal'); return [[D, 1.9, 11], [M, 1, 12]].map(([m, f, o]) => { const t = new THREE.Mesh(new THREE.TubeGeometry(c, n, w * f, 6, false), m); t.userData.n = n * 36; t.renderOrder = o; G.add(t); parts.push(t); return t; }); };
    const frame = s => { const p = at(g, s), t = at(g, Math.min(g.T, s + 2)).sub(at(g, Math.max(0, s - 2))).normalize(), u = new THREE.Vector3(0.3, 0.2, 1).cross(t).normalize(); return { p, t, u, v: t.clone().cross(u) }; };
    const ring = (f, q, k) => f.p.clone().addScaledVector(f.u, Math.cos(q) * k).addScaledVector(f.v, Math.sin(q) * k); let box = new THREE.Box3();
    if (kind === 'stent' || kind === 'valve') { const s0 = Math.max(0, g.T - a), s1 = g.T - b, H = r > 6 ? 9 : 6, n = 48, tw = (s1 - s0) / (r * 3.4) * Math.PI, F = []; const m = frame((s0 + s1) / 2); for (let i = 0; i <= n; i++) F.push(kind === 'valve' ? { p: m.p.clone().addScaledVector(m.t, (i / n - 0.5) * (s1 - s0)), u: m.u, v: m.v } : frame(s0 + (s1 - s0) * i / n)); for (let h = 0; h < H; h++) for (const d of [1, -1]) tube(F.map((f, i) => ring(f, h / H * 2 * Math.PI + d * tw * i / n, r)), Math.max(0.12, r * 0.055)); F.forEach(f => box.expandByPoint(f.p)); box.expandByScalar(r); }
    else if (kind === 'coil') for (const d of [a || 0, b].filter(x => x != null)) { const c = at(g, g.T - d), P0 = []; if (b == null) { c.add(new THREE.Vector3(0, 0.5, -0.86).multiplyScalar(r * 0.8)); const q = new THREE.Mesh(new THREE.SphereGeometry(r * 1.08, 28, 20), new THREE.MeshStandardMaterial({ color: '#d9303a', transparent: true, opacity: 0.38, depthWrite: false })); q.position.copy(c); q.renderOrder = 8; G.add(q); } for (let i = 0; i < 230; i++) { const q = i * 0.42, z = Math.sin(i * 0.071 + d), k = Math.sqrt(1 - z * z) * r * (0.55 + 0.45 * Math.abs(Math.sin(i * 0.133))); P0.push(new THREE.Vector3(c.x + Math.cos(q) * k, c.y + z * r * 0.9, c.z + Math.sin(q) * k)); } tube(P0, r * 0.075); box.expandByPoint(c); if (b != null) box.expandByScalar(0.1); }
    else if (kind === 'clot') { const f = frame(g.T), c = new THREE.Mesh(new THREE.CapsuleGeometry(r * 0.8, r * 3.2, 6, 14), mat('#5b0f1b', 1)); c.material.transparent = true; c.material.depthTest = false; c.renderOrder = 10; G.add(c); E.clot = c; const K = []; for (let h = 0; h < 5; h++) for (const d of [1, -1]) { const L = []; for (let i = 0; i <= 24; i++) { const q = h / 5 * 2 * Math.PI + d * i * 0.2; L.push(new THREE.Vector3(Math.cos(q) * r, (i / 24 - 0.5) * r * 6, Math.sin(q) * r)); } K.push(L); } for (const L of K) { for (const t of tube(L, r * 0.05)) { G.remove(t); c.add(t); } } c.position.copy(f.p); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), f.t); box.expandByPoint(f.p); box.expandByPoint(at(g, g.T - a)); }
    else if (kind === 'filter') { const f0 = frame(g.T - (a || 0)), f1 = frame(g.T - b); for (let h = 0; h < 8; h++) { const q = h / 8 * 2 * Math.PI, L = []; for (let i = 0; i <= 20; i++) { const x = i / 20, p = f1.p.clone().lerp(f0.p, x), k = r * Math.pow(x, 0.75); L.push(p.addScaledVector(f1.u, Math.cos(q) * k).addScaledVector(f1.v, Math.sin(q) * k)); } tube(L, 0.35); } box.expandByPoint(f0.p); box.expandByPoint(f1.p); }
    else return false;
    parts.forEach(t => { t.geometry.setDrawRange(0, calm() ? Infinity : 0); }); E.G.add(G); E.act = { kind, parts, t0: 0, back: a, done: calm() && kind !== 'clot' }; E.tip.visible = kind === 'clot';
    box.expandByScalar(kind === 'clot' ? 9 : kind === 'filter' ? 22 : Math.max(11, r * 1.6)); E.box = [box.clone(), E.o.head ? [-0.5, 0.1, -1] : [-0.16, 0.05, -1]]; E.follow = false; E.free = false; this.gameFly(box, E.box[1], calm() ? 1 : 900); this.dirty = true; return true;
  };
  // v4.26 cerebral angiography: the dye fills the branches of the right internal carotid artery, everything else steps back
  P.gameFill = function () { const E = this.game4, o = E.only, on = /^(ica|ica_cervical|mca_m[1-4]|aca_a[12]|callosomarginal)$/; for (const k of ['ica', 'ica_cervical', 'mca_m1', 'mca_m2', 'mca_m3', 'mca_m4', 'aca_a1', 'aca_a2', 'callosomarginal']) { o.ids[k] = 0.12; o.ids[k + '@R'] = 1; } for (const k of ['acom', 'pca_p1', 'pca_p2', 'basilar']) o.ids[k] = 0.12; o.sys.arteries = 0.12; E.act = { kind: 'dye', parts: [], done: true }; this.apply();
    const b = this.boxOf(m => on.test(m.userData.id) && m.userData.id !== 'ica_cervical' && m.userData.side === 'R').expandByScalar(16); E.box = [b.clone(), [-1, 0.12, -0.75]]; E.follow = false; E.free = false; this.gameFly(b, E.box[1], calm() ? 1 : 900); this.dirty = true; return true; };
  P.tickAct = function (now) {
    const E = this.game4, A = E.act; if (!A || A.done) return; if (!A.t0) A.t0 = now + 500; const x = calm() ? 1 : Math.max(0, Math.min(1, (now - A.t0) / 2200)), e = x * x * (3 - 2 * x); this.dirty = true;
    if (A.kind === 'clot') { const k = Math.min(1, e * 2.5), m = Math.max(0, (e - 0.4) / 0.6); A.parts.forEach(t => t.geometry.setDrawRange(0, Math.round(t.userData.n / 6 * k) * 6)); E.s = E.main.T - A.back * m; this.gamePlace(); const a = at(E.main, Math.max(0, E.s - 1.5)), b = at(E.main, Math.min(E.main.T, E.s + 1.5)); E.clot.position.copy(E.tip.position); E.clot.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize()); E.tip.visible = false; }
    else A.parts.forEach(t => t.geometry.setDrawRange(0, Math.round(t.userData.n / 6 * e) * 6));
    if (x >= 1) A.done = true;
  };

  const say = (T, e) => { if (T.opts.onGame) T.opts.onGame(e); };
  P.gameFork = function (k) { const E = this.game4, f = E.F[k], g = E.main; E.k = k; E.dir = 0; E.stage = 'fork'; const reach = Math.min(g.T, f.s1 + (g.pts[0] && f.s0 > g.T - 60 ? 16 : 30)), L = [{ id: 'on', p: cut(g, f.at, reach) }]; f.b.forEach(b => { const j = Math.max(3, b.L.findIndex(x => x > (f.s0 > g.T - 60 ? 16 : 30))); L.push({ id: b.id, br: b, tried: !!f.tried[b.id], p: [...cut(g, f.at, Math.max(f.at + 0.6, b.s)), ...b.pts.slice(1, (j < 0 ? b.pts.length : j) + 1)] }); });
    const h = k * 7 + E.way.length * 3; if (!f.ord) { f.ord = L.map((_, i) => i); for (let i = 0; i < h % L.length; i++) f.ord.push(f.ord.shift()); } const Q = f.ord.map(i => L[i]); E.sel = Math.max(0, Q.findIndex(q => !q.tried)); this.gameOpts(Q); const b = new THREE.Box3(); Q.forEach(q => q.p.forEach(p => b.expandByPoint(p))); b.expandByScalar(f.s0 > g.T - 60 || E.o.head && k >= E.F.length - 2 ? 14 : 30); E.box = [b.clone(), E.o.head && k >= E.F.length - 1 ? [-0.5, 0.1, -1] : E.o.tube && at(g, f.at).y > -200 ? [1, 0.08, -0.45] : [-0.16, 0.05, -1]]; this.gameFly(b, E.box[1], calm() ? 1 : 700); E.follow = false; say(this, { t: 'fork', k, L: Q.map(q => ({ id: q.id, tried: q.tried })) }); };
  // the chosen way: straight on, or into the wrong vessel
  P.gameTake = function () { const E = this.game4, q = E.opt[E.sel], f = E.F[E.k]; if (q.id === 'on') { f.done = true; this.gameOpts(null); E.stage = 'run'; say(this, { t: 'right', k: E.k }); return; }
    const b = q.br, pts = cut(E.main, 0, Math.max(1.5, b.s)).concat(b.pts.slice(1)), g = { pts, L: arc(pts) }; g.T = g.L[g.L.length - 1]; E.side = b; f.tried[b.id] = 1; this.gameOpts(null); E.stage = 'side'; E.told = false; this.gameWire(g); };

  P.tickGame = function (now) {
    const E = this.game4, cam = this.camera, px = 2 * cam.position.distanceTo(E.tip.position) * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2) / Math.max(1, this.el.clientHeight); E.U.value = Math.max(0.35, 1.3 * px); E.tip.scale.setScalar(Math.max(0.8, 4.6 * px)); if (E.og) E.og.traverse(s => { if (s.isSprite) { const r = (s.userData.big ? 40 : 31) * px; s.scale.set(r, r, 1); } }); if (E.opt) this.gameApart(); if (E.act) this.tickAct(now);
    if (E.xray && E.dye) { this.dirty = true; if (now > E.dye) { E.dye = 0; say(this, { t: 'dye0' }); } }
    if (E.dir) { const dt = (E.last ? Math.min(0.06, (now - E.last) / 1000) : 0.016) * (E.fast || 1); E.last = now; this.dirty = true;
      if (E.dir > 0 && E.stage === 'fork') this.gameTake();
      if (E.stage === 'run') { const f = E.F.find(q => !q.done), lim = f ? f.at : E.main.T, lo = E.k >= 0 ? E.F[E.k].at : 1, v = Math.max(26, Math.min(110, (lim - lo) / 2.1)); E.s = Math.max(lo, Math.min(lim, E.s + E.dir * v * dt)); this.gamePlace();
        const st = E.ends.findIndex(e => E.s < e - 1); const n = st < 0 ? E.ends.length - 1 : st; if (n !== E.step) { E.step = n; say(this, { t: 'step', i: n }); }
        if (E.s >= lim - 0.01 && E.dir > 0) { if (f) this.gameFork(E.F.indexOf(f)); else { E.dir = 0; E.won = true; E.s = E.main.T; say(this, { t: 'goal' }); } } }
      else if (E.stage === 'side') { const g = E.cur, f = E.F[E.k]; E.s = Math.max(f.at, Math.min(g.T, E.s + E.dir * 30 * dt)); this.gamePlace(); if (!E.told && E.s > E.side.s + Math.min(16, E.side.T * 0.6)) { E.told = true; say(this, { t: 'wrong', id: E.side.id, k: E.k }); }
        if (E.s >= g.T) E.dir = 0; if (E.dir < 0 && E.s <= f.at + 0.01) { E.side = null; E.told = false; this.gameWire(E.main); this.gameFork(E.k); } } }
    if (E.follow && E.free && !E.hold && !this.flight && this.controls && (E.dir || E.settle)) {   // only the place moves along, angle and zoom stay
      const c = this.controls.target, p = E.tip.position, v = p.clone().sub(c).multiplyScalar(calm() ? 1 : 0.09); if (v.length() > 0.02) { c.add(v); cam.position.add(v); this.dirty = true; } }
    if (E.follow && !E.free && !E.hold && !this.flight && this.controls) { const c = this.controls.target, p = E.tip.position, near = E.main.T - E.s, D = E.o.head && p.y > -140 ? 170 : p.y > -400 && p.y < -180 && near < 230 ? 250 : near < 60 ? 170 : 330, u = cam.position.clone().sub(c), d = u.length(), k = calm() ? 1 : 0.09, nd = d + (D - d) * k * 0.6, mv = p.distanceTo(c);
      if (mv > 0.4 || Math.abs(D - d) > 3) { c.lerp(p, k); cam.position.copy(c).addScaledVector(u.normalize(), nd); this.dirty = true; } }
  };
  // letters that would cover each other on the screen are moved apart
  P.gameSpots = function () { const W = this.el.clientWidth, H = this.el.clientHeight; return this.game4.opt.map(q => { const v = q.at.clone().applyMatrix4(this.group.matrixWorld).project(this.camera); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; }); };
  P.gameApart = function () { const E = this.game4, A0 = this.gameSpots(), B = A0.map(p => p.slice()); for (let n = 0; n < 6; n++) for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) { let dx = B[j][0] - B[i][0], dy = B[j][1] - B[i][1], d = Math.hypot(dx, dy); if (d >= 38) continue; if (d < 0.5) { dx = 1; dy = 0.3; d = 1.04; } const m = (38 - d) / 2 / d; B[i][0] -= dx * m; B[i][1] -= dy * m; B[j][0] += dx * m; B[j][1] += dy * m; }
    E.spot = B; E.og.children.forEach((g, i) => { const s = g.children[g.children.length - 1], r = s.userData.big ? 40 : 31; s.center.set(0.5 - (B[i][0] - A0[i][0]) / r, 0.5 + (B[i][1] - A0[i][1]) / r); }); };
  // a click on one of the letters
  P.gameHit = function (x, y) { const E = this.game4; if (!E || !E.opt) return -1; let b = -1, bd = 30; (E.spot || this.gameSpots()).forEach((p, i) => { const d = Math.hypot(p[0] - x, p[1] - y); if (d < bd) { bd = d; b = i; } }); return b; };

  // ---------------------------------------------------------------- X-ray view: every surface weakens the ray, more where it is seen edge on
  const XM = {}; const xmat = (n, k, dye) => XM[n] || (XM[n] = new THREE.ShaderMaterial({ uniforms: { uK: { value: k }, uC: { value: new THREE.Vector3() }, uA: { value: 1 } }, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, toneMapped: false,
    vertexShader: 'varying vec3 vN; varying vec3 vP; varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vec4 p = viewMatrix * w; vP = p.xyz; vN = normalMatrix * normal; gl_Position = projectionMatrix * p; }',
    fragmentShader: `uniform float uK, uA; uniform vec3 uC; varying vec3 vN; varying vec3 vP; varying vec3 vW; void main(){ float c = abs(dot(normalize(vN), normalize(vP))); float k = uK / max(c, 0.16); ${dye ? 'k *= uA * (1.0 - smoothstep(50.0, 110.0, distance(vW, uC)));' : ''} gl_FragColor = vec4(vec3(exp(-k)), 1.0); }` }));
  P.renderXray = function (r, s) {
    const E = this.game4, bone = xmat('bone', 0.085), soft = xmat('soft', 0.045), dye = xmat('dye', 0.17, true), on = E.dye > 0, back = [], bg = s.background, hid = []; dye.uniforms.uC.value.copy(E.tip.position); const left = (E.dye - performance.now()) / 1000; bone.uniforms.uK.value = on ? 0.03 : 0.085; soft.uniforms.uK.value = on ? 0.02 : 0.045; dye.uniforms.uA.value = on ? Math.max(0, Math.min(1, left * 0.9, (4.5 - left) * 3)) : 0;
    for (const m of this.meshes) { if (!m.visible) continue; const u = m.userData, ves = u.art || u.vein || u.spine === 'vein' || u.spine === 'artery' || /great_vessels|pulmonary_vessels/.test(u.id) || u.id === 'heart' && DYE.test(u.bn || ''), k = ves ? (on ? dye : null) : /^(heart|liver|diaphragm)$/.test(u.id) ? soft : u.skull === 'bone' || u.skull === 'tooth' || u.spine === 'bone' ? bone : null; if (!k) { m.visible = false; hid.push(m); } else { back.push([m, m.material]); m.material = k; } }
    const sh = this.shadow && this.shadow.visible; if (sh) this.shadow.visible = false; E.w.traverse(q => { if (q.name === 'halo') q.visible = false; }); s.background = new THREE.Color('#e9edf0'); r.render(s, this.camera); s.background = bg; E.w.traverse(q => { q.visible = true; }); if (sh) this.shadow.visible = true; for (const [m, a] of back) m.material = a; for (const m of hid) m.visible = true;
  };
}
