// NeuroUnknown 3D viewer, version 4.0: tests of the heart and the nervous system shown on the body (electrodes, stethoscope points,
// ultrasound windows, catheter routes, lumbar puncture). The positions come from assets/data/clinic3d.json (src/neurounknown/clinic3d.py).
import * as THREE from 'three';

const V3 = a => new THREE.Vector3(a[0], a[2], -a[1]);
// what is on show in each test: regions, and the opacity of single structures and of whole systems
export const SCENES = {
  ecg: { reg: 'ta', only: { ids: { heart: 1, great_vessels: 1 }, sys: { bones: 1 } }, box: [[-150, -410, -110], [150, -175, 90]] },
  limb: { reg: 'htal', only: { ids: { heart: 1, great_vessels: 1 }, sys: { bones: 1 } } },
  aus: { reg: 't', only: { ids: { heart: 1, great_vessels: 1, scapula: 0, vagal_trunks: 0 }, sys: { bones: 1 } }, box: [[-135, -400, -110], [135, -190, 90]] },
  art: { reg: 'htal', only: { ids: { heart: 0.5, great_vessels: 0.14 }, sys: { bones: 0.13, arteries: 0.34 } } },
  vein: { reg: 'htal', only: { ids: { heart: 0.2, great_vessels: 0.3, inferior_vena_cava: 0.36, iliac_veins: 0.36, deep_leg_veins: 0.3, internal_jugular_vein: 0.36, brachiocephalic_vein: 0.36, subclavian_vein: 0.36, superior_vena_cava: 0 }, sys: { bones: 0.13 } } },
  lp: { reg: 't', only: { ids: { spinal_cord: 1, dural_sac: 0.3 }, sys: { bones: 1, nerves: 1 } }, box: [[-60, -690, -30], [60, -440, 110]] }
};
export const LEAD_DEG = { I: 0, II: 60, III: 120, aVR: -150, aVL: -30, aVF: 90 };

export function installClinic(Brain, H) {
  const P = Brain.prototype, reduce = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const badge = (txt, col, fg, big) => { const c = document.createElement('canvas'), n = 128; c.width = c.height = n; const x = c.getContext('2d'); x.beginPath(); x.arc(64, 64, 56, 0, 7); x.fillStyle = col; x.fill(); x.lineWidth = big ? 12 : 7; x.strokeStyle = big ? '#ffffff' : 'rgba(255,255,255,.92)'; x.stroke(); if (big) { x.beginPath(); x.arc(64, 64, 62, 0, 7); x.lineWidth = 4; x.strokeStyle = '#111827'; x.stroke(); }
    x.fillStyle = fg; x.font = `800 ${txt.length > 2 ? 40 : txt.length > 1 ? 52 : 62}px system-ui,Segoe UI,Arial,sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, 64, 68); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const free = o => o.traverse(q => { if (q.geometry) q.geometry.dispose(); if (q.material) { if (q.material.map) q.material.map.dispose(); q.material.dispose(); } });

  // list: [{id, p: [x, y, z], t: text on the badge, c: colour, fg}]; sel: id of the chosen one
  P.setMarks = function (list, sel, size) {
    if (this.marks4) { this.group.remove(this.marks4); free(this.marks4); this.marks4 = null; } this.dirty = true; if (!list || !list.length) return;
    const G = this.marks4 = new THREE.Group();
    for (const q of list) { const on = q.id === sel, s = new THREE.Sprite(new THREE.SpriteMaterial({ map: badge(q.t, q.c, q.fg || '#fff', on), transparent: true, depthWrite: false, toneMapped: false })), r = (size || 17) * (on ? 1.35 : 1); s.scale.set(r, r, 1); s.position.copy(V3(q.p)); s.renderOrder = 8; s.userData.mark = q.id; G.add(s); }
    this.group.add(G);
  };
  // an arrow through the heart: the direction a lead of the ECG looks along
  P.setAxis = function (from, to, col) {
    if (this.axis4) { this.group.remove(this.axis4); free(this.axis4); this.axis4 = null; } this.dirty = true; if (!from) return;
    const a = V3(from), b = V3(to), d = b.clone().sub(a), L = d.length(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), M = new THREE.MeshBasicMaterial({ color: col || '#111827', transparent: true, opacity: 0.92, depthTest: false }), G = this.axis4 = new THREE.Group();
    const s = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, L - 14, 12), M), h = new THREE.Mesh(new THREE.ConeGeometry(6, 16, 20), M); s.position.copy(a).addScaledVector(d, (L - 14) / 2); h.position.copy(a).addScaledVector(d, L - 8); for (const o of [s, h]) { o.quaternion.copy(q); o.renderOrder = 7; G.add(o); } this.group.add(G);
  };

  P.setLeadAxis = function (n) { const c = this.clin.pts.lv, a = LEAD_DEG[n] * Math.PI / 180, d = [-Math.cos(a), 0, -Math.sin(a)], q = k => c.map((x, i) => x + d[i] * k); this.setAxis(q(-120), q(150), '#d98a00'); this.closeUp(true); };
  // limb leads: from the whole body to the chest and back
  P.closeUp = function (on) { this.wantClose = !!on; if (!!this.close4 === !!on || !this.bm4) return; this.close4 = !!on; if (on) { const B = SCENES.ecg.box; this.flyBox(new THREE.Box3(new THREE.Vector3(...B[0]), new THREE.Vector3(...B[1])), [-0.05, 0.02, -1], 900); } else this.frameBody(900); };

  P.setClinic = function (kind, opt) {
    opt = opt || {}; const key = kind ? kind + JSON.stringify(opt) : null; this.clinKey = key; this.endClinic();
    if (!kind) { this.setDive(null); return this.setBody(null); }
    return this.ensureClinic().then(() => { if (this.disposed || this.clinKey !== key || !this.clin) return;
      if (kind === 'cond') return this.setBody({ reg: 't', sys: { organs: 2 } }, true).then(() => this.setDive('heart', 'conduction'));
      if (kind === 'echo') return this.setBody({ reg: 't', sys: { organs: 2 } }, true).then(() => this.setDive('heart', 'echo_' + (opt.win || 'plax')));
      const S = SCENES[kind === 'cath' ? (opt.vein ? 'vein' : 'art') : kind === 'ecg' && opt.limb ? 'limb' : kind], sys = S.only.sys, had = this.dive4; if (had) { this.endDive(); this.dive4 = null; }
      const same = this.clinScene === S && this.bm4; this.clinScene = S;
      return this.setBody({ reg: S.reg, sys: { bones: 2, organs: 2, arteries: kind === 'cath' && !opt.vein ? 2 : 0, veins: kind === 'cath' && opt.vein ? 2 : 0, nerves: sys.nerves ? 2 : 0 }, only: S.only }, true).then(() => { if (this.clinKey !== key) return;
        if (!same || opt.fly) { if (S.box) this.flyBox(new THREE.Box3(new THREE.Vector3(...S.box[0]), new THREE.Vector3(...S.box[1])), kind === 'lp' ? [-1, 0.12, 0.35] : kind === 'aus' ? [-0.12, 0.06, -1] : [-0.42, 0.06, -1]); else if (kind !== 'cath') { this.close4 = false; if (this.wantClose) this.closeUp(true); else this.frameBody(); } }
        if (kind === 'cath') this.startCath(opt.route); if (kind === 'lp') this.startNeedle(); });
    });
  };
  P.endClinic = function () { this.close4 = this.wantClose = false; this.setMarks(null); this.setAxis(null); this.stopCath(); if (this.fan4) { this.group.remove(this.fan4); free(this.fan4); this.fan4 = null; } };

  // ---------------------------------------------------------------- ultrasound: the fan of the probe in its window
  P.fan = function (win) {
    const E = this.clin.echo[win]; if (!E) return null; const p = V3(E.p), d = V3(E.d).normalize(), l = V3(E.l).normalize(), n = d.clone().cross(l).normalize(); return { p, d, l, n };
  };
  P.showFan = function (F) {
    const g = new THREE.BufferGeometry(), N = 36, A = 0.72, R = 168, pos = [F.p.x, F.p.y, F.p.z], uv = [0, 0], ix = [], G = this.fan4 = new THREE.Group();
    for (let i = 0; i <= N; i++) { const t = -A + 2 * A * i / N, q = F.p.clone().addScaledVector(F.d, Math.cos(t) * R).addScaledVector(F.l, Math.sin(t) * R); pos.push(q.x, q.y, q.z); uv.push(i / N, 1); if (i) ix.push(0, i, i + 1); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix);
    const e = new THREE.LineLoop(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)), new THREE.LineBasicMaterial({ color: '#0ea5e9', transparent: true, opacity: 0.9 }));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false })); m.renderOrder = 6; G.add(m, e);
    const pr = new THREE.Mesh(new THREE.CapsuleGeometry(9, 34, 8, 20), new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.45 })); pr.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), F.d); pr.position.copy(F.p).addScaledVector(F.d, -26); G.add(pr);
    this.group.add(G); this.dirty = true;
  };

  // ---------------------------------------------------------------- catheter: a wire that advances step by step along the real vessels
  P.startCath = function (route) {
    this.stopCath(); this.cathR = this.cathR || { value: 1.4 }; const R = this.clin.cath[route]; if (!R) return; const pts = [], end = []; for (const s of R) { for (const p of s) { const v = V3(p); if (!pts.length || pts[pts.length - 1].distanceTo(v) > 1.2) pts.push(v); } end.push(pts.length - 1); }
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal'); let L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + pts[i].distanceTo(pts[i - 1])); const T = L[L.length - 1], n = Math.min(900, Math.round(T / 2.5)), g = new THREE.TubeGeometry(curve, n, 1, 8, false), M = new THREE.MeshBasicMaterial({ color: '#0b1220', depthTest: false, transparent: true, toneMapped: false });
    // thickness: the wire stays visible from far away (set in the shader from the size of a pixel)
    M.onBeforeCompile = sh => { sh.uniforms.uR = this.cathR; sh.vertexShader = 'uniform float uR;\n' + sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * (uR - 1.0);'); };
    const w = new THREE.Mesh(g, M), halo = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#ffffff', depthTest: false, transparent: true, opacity: 0.85, toneMapped: false, side: THREE.BackSide })); halo.material.onBeforeCompile = sh => { sh.uniforms.uR = this.cathR; sh.vertexShader = 'uniform float uR;\n' + sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * (uR * 1.75 - 1.0);'); };
    halo.renderOrder = 9; w.renderOrder = 10; const tip = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: '#f59e0b', depthTest: false, transparent: true, toneMapped: false })); tip.renderOrder = 11; const G = new THREE.Group(); G.add(halo, w, tip); this.group.add(G);
    this.cath4 = { G, g, tip, curve, n, T, ends: end.map(i => L[i]), L, pts, s: 0, step: -1, last: 0, hold: 0, route, play: true }; const b = this.cath4.all = new THREE.Box3().setFromPoints(pts); b.expandByScalar(20); this.flyBox(b, [-0.16, 0.05, -1], 900); if (reduce()) this.cathStep(R.length - 1);
  };
  P.stopCath = function () { if (this.cath4) { this.group.remove(this.cath4.G); free(this.cath4.G); this.cath4 = null; this.inject4 = null; this.dirty = true; } };
  P.cathPlay = function (on) { if (!this.cath4) return; if (on && this.cath4.s >= this.cath4.T) { this.cath4.s = 0; this.cath4.step = -1; } this.cath4.play = on; this.cath4.last = 0; this.dirty = true; };
  P.cathStep = function (i) { const c = this.cath4; if (!c) return; c.s = c.ends[i]; c.step = i; c.play = false; this.cathNear(i); if (this.opts.onCath) this.opts.onCath(i, i === c.ends.length - 1); this.placeCath(); };
  // the last two steps to the heart are shown from close by
  P.cathNear = function (i) { const c = this.cath4, near = c.route !== 'cerebral' && i >= c.ends.length - 2; if (near === !!c.near) return; c.near = near; if (near) { const b = this.boxOf(m => m.userData.id === 'heart').expandByScalar(26); this.flyBox(b, [-0.2, 0.1, -1], 1100); } else this.flyBox(c.all, [-0.16, 0.05, -1], 900); };
  P.placeCath = function () { const c = this.cath4, i = Math.max(1, c.L.findIndex(q => q >= c.s) < 0 ? c.L.length - 1 : c.L.findIndex(q => q >= c.s)), f = (c.s - c.L[i - 1]) / Math.max(0.01, c.L[i] - c.L[i - 1]), p = c.pts[i - 1].clone().lerp(c.pts[i], Math.max(0, Math.min(1, f)));
    c.g.setDrawRange(0, Math.max(1, Math.round(c.s / c.T * c.n)) * 48); c.tip.position.copy(p); this.dirty = true; };
  P.tickCath = function (now) {
    const c = this.cath4; const px = 2 * this.camera.position.distanceTo(c.tip.position) * Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2) / Math.max(1, this.el.clientHeight); if (this.cathR) this.cathR.value = Math.max(0.9, 1.35 * px); c.tip.scale.setScalar(Math.max(2.4, 4 * px));
    if (c.play && c.s < c.T) { const dt = c.last ? Math.min(0.08, (now - c.last) / 1000) : 0; c.last = now; if (c.hold > 0) c.hold -= dt; else { const k = Math.max(0, c.step), lim = c.ends[Math.min(c.ends.length - 1, c.step < 0 ? 0 : c.step)], len = lim - (k ? c.ends[k - 1] : 0); if (c.step < 0) { c.step = 0; if (this.opts.onCath) this.opts.onCath(0, false); }
          c.s = Math.min(lim, c.s + dt * Math.max(26, len / 2.6)); if (c.s >= lim && c.step < c.ends.length - 1) { c.step++; c.hold = 0.75; this.cathNear(c.step); if (this.opts.onCath) this.opts.onCath(c.step, false); } else if (c.s >= c.T - 0.01) { c.s = c.T; c.play = false; if (this.opts.onCath) this.opts.onCath(c.ends.length - 1, true); } }
      this.placeCath(); }
    this.dirty = this.dirty || c.play;
  };
  // the needle of the lumbar puncture
  P.startNeedle = function () { this.stopCath(); const N = this.clin.lp; if (!N) return; const a = V3(N[0]), b = V3(N[1]), d = b.clone().sub(a), out = a.clone().addScaledVector(d.clone().normalize(), -46), G = new THREE.Group(), L = out.distanceTo(b), M = new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.6, roughness: 0.3 }), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, L, 12), M), hub = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 2.4, 13, 16), new THREE.MeshStandardMaterial({ color: '#0ea5e9', roughness: 0.5 })), t = new THREE.Mesh(new THREE.SphereGeometry(1.7, 14, 10), new THREE.MeshBasicMaterial({ color: '#f59e0b', depthTest: false, transparent: true })); s.position.copy(out).lerp(b, 0.5); hub.position.copy(out); t.position.copy(b); t.renderOrder = 11; s.quaternion.copy(q); hub.quaternion.copy(q); G.add(s, hub, t); this.group.add(G); this.fan4 = G; this.dirty = true; };
}
