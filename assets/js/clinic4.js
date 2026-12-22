// NeuroUnknown 3D viewer, version 4.0: tests of the heart and the nervous system shown on the body (electrodes, stethoscope points,
// ultrasound windows, catheter routes, punctures, ways of endoscopes). The positions come from assets/data/clinic3d.json
// (src/neurounknown/clinic3d.py and clinic_more3d.py).
import * as THREE from 'three';

const V3 = a => new THREE.Vector3(a[0], a[2], -a[1]);
// what is on show in each test: regions, and the opacity of single structures and of whole systems
export const SCENES = {
  ecg: { reg: 'ta', only: { ids: { heart: 1, great_vessels: 1 }, sys: { bones: 1 } }, box: [[-150, -410, -110], [150, -175, 90]] },
  limb: { reg: 'htal', only: { ids: { heart: 1, great_vessels: 1 }, sys: { bones: 1 } } },
  aus: { reg: 't', only: { ids: { heart: 1, great_vessels: 1, scapula: 0, vagal_trunks: 0 }, sys: { bones: 1 } }, box: [[-135, -400, -110], [135, -190, 90]] },
  art: { reg: 'htal', only: { ids: { heart: 0.5, great_vessels: 0.14 }, sys: { bones: 0.13, arteries: 0.34 } } },
  vein: { reg: 'htal', only: { ids: { heart: 0.2, great_vessels: 0.3, inferior_vena_cava: 0.36, iliac_veins: 0.36, deep_leg_veins: 0.3, internal_jugular_vein: 0.36, brachiocephalic_vein: 0.36, subclavian_vein: 0.36, superior_vena_cava: 0 }, sys: { bones: 0.13 } } }
};
// v4.2 scenes of the other tests. box: [x from, x to, y from, y to, z from, z to] in the axes of the model; dir: where the viewer stands
const GI = { oesophagus: 1, stomach: 1, liver: 0.16, pancreas: 0.5, spleen: 0.3, small_bowel: 0.12, large_bowel: 0.14 };
const VEINS_L = { deep_leg_veins: 1, saphenous_veins: 0.4, iliac_veins: 0.8, femoral_artery: 0.6, popliteal_artery: 0.6 };
export const MAPS = {
  back: { reg: 't', ids: { hip_bone: 1, sacrum: 1, coccyx: 1 }, sys: { bones: 0 }, skin: 'lp_skin', clin: { lp_bone: 1, lp_disc: 1, lp_sac: 0.36, lp_cord: 1, lp_root: 1 }, box: [-125, 125, -140, 40, -675, -455], dir: [0, 0.02, 1] },
  neck: { reg: 'ht', ids: { common_carotid: 1, ica_cervical: 1, eca: 1, vertebral_artery_v1v3: 1, internal_jugular_vein: 0.22, brachiocephalic_trunk: 0.6, aortic_arch: 0.4, subclavian_artery: 0.4, larynx_cart: 0.5, hyoid: 0.5 }, sys: { bones: 0.22 }, load: { arteries: 2, veins: 2 }, box: [-45, 78, -70, 50, -208, -92], dir: [-0.35, 0.05, -1] },
  temple: { reg: 'h', ids: { ica: 1, ica_cervical: 1, mca_m1: 1, mca_m2: 1, aca_a1: 1, aca_a2: 1, acom: 1, pcom: 1, pca_p1: 1, pca_p2: 1, basilar: 1, vertebral: 1, skull: 0.2, mandible: 0.15 }, sys: { bones: 0.15 }, load: { arteries: 2 }, box: [-85, 100, -118, 95, -110, 95], dir: [0.8, 0.16, -0.5] },
  arm: { reg: 'a', ids: { median_nerve: 1, ulnar_nerve: 0.5, radial_nerve: 0.35, brachial_plexus: 1, muscles_hand: 0.45 }, sys: { bones: 0.3 }, load: { nerves: 2, muscles: 2 }, box: [90, 225, -60, 60, -830, -430], dir: [0.12, 0.02, -1] },
  belly: { reg: 't', ids: { liver: 1, kidney: 1, adrenal: 1, spleen: 1, pancreas: 1, stomach: 0.2, bladder: 1, large_bowel: 0.1, small_bowel: 0.1, abdominal_aorta: 1, inferior_vena_cava: 1 }, sys: { bones: 0.13 }, load: { arteries: 2, veins: 2 }, box: [-150, 150, -120, 150, -720, -325], dir: [-0.12, 0.05, -1] },
  legs: { reg: 'tl', ids: VEINS_L, sys: { bones: 0.2 }, load: { veins: 2, arteries: 2 }, box: [-130, 130, -60, 70, -1500, -560], dir: [0.3, 0.04, -1] },
  legart: { reg: 'tal', ids: { heart: 0.6 }, sys: { bones: 0.14, arteries: 0.9 }, load: { arteries: 2 }, box: [-200, 200, -60, 70, -1500, -200], dir: [-0.2, 0.03, -1] },
  lungs: { reg: 't', ids: { lung: 0.6, airways: 0.8, diaphragm: 0.4 }, sys: { bones: 0.35 }, box: [-150, 150, -110, 100, -410, -165], dir: [0.45, 0.04, -1] },
  gut: { reg: 'ht', ids: GI, sys: { bones: 0.1 }, box: [-110, 125, -90, 110, -565, -60], dir: [-0.35, 0.03, -1] },
  bile: { reg: 't', ids: Object.assign({}, GI, { bile_ducts: 1, pancreatic_duct: 1, stomach: 0.35, pancreas: 0.35 }), sys: { bones: 0.08 }, load: { inside: 1 }, box: [-90, 105, -60, 90, -540, -340], dir: [-0.1, 0.02, -1] },
  bowel: { reg: 't', ids: { large_bowel: 0.55, small_bowel: 0.1 }, sys: { bones: 0.16 }, box: [-125, 135, -85, 95, -765, -430], dir: [0.1, 0.02, -1] },
  gland: { reg: 'ht', ids: { common_carotid: 1, internal_jugular_vein: 0.5, airways: 0.9, larynx_cart: 1, hyoid: 1 }, sys: { bones: 0.14 }, load: { arteries: 2, veins: 2 }, clin: { thyroid: 1 }, box: [-60, 60, -60, 60, -215, -95], dir: [0.3, 0.06, -1] },
  adrenals: { reg: 't', ids: { adrenal: 1, kidney: 0.5, abdominal_aorta: 0.8, inferior_vena_cava: 0.6, renal_artery: 0.8 }, sys: { bones: 0.18 }, load: { arteries: 2, veins: 2 }, box: [-95, 95, -60, 40, -560, -395], dir: [0.15, 0.05, -1] },
  metab: { reg: 't', ids: { pancreas: 1, liver: 0.3, kidney: 0.6, stomach: 0.14, abdominal_aorta: 0.6 }, sys: { bones: 0.14 }, load: { arteries: 2 }, box: [-115, 115, -60, 90, -565, -345], dir: [-0.05, 0.05, -1] },
  petro: { reg: 'htl', ids: { inferior_petrosal_sinus: 1, superior_petrosal_sinus: 0.6, internal_jugular_vein: 0.5, superior_vena_cava: 0.5, heart: 0.2, great_vessels: 0.25, inferior_vena_cava: 0.4, iliac_veins: 0.4, deep_leg_veins: 0.35, brachiocephalic_vein: 0.5, kidney: 0.5, adrenal: 1 }, sys: { bones: 0.13 }, load: { veins: 2 } },
  frame: { reg: 'tl', ids: {}, sys: { bones: 1 }, box: [-150, 150, -110, 70, -760, -430], dir: [0.25, 0.04, -1] },
  urine: { reg: 't', ids: { kidney: 1, bladder: 1, abdominal_aorta: 0.8, common_iliac_artery: 0.8, external_iliac_artery: 0.8, inferior_vena_cava: 0.35, renal_artery: 0.8 }, sys: { bones: 0.16 }, load: { arteries: 2, veins: 2 }, clin: { ureter: 1, prostate: 0.9, urethra: 0.8 }, box: [-115, 115, -60, 100, -750, -420], dir: [0.12, 0.05, -1] },
  flank: { reg: 't', ids: { kidney: 1, spleen: 0.5, lung: 0.25, large_bowel: 0.12 }, sys: { bones: 1 }, clin: { ureter: 0.8 }, box: [-135, 135, -130, 40, -640, -370], dir: [-0.25, 0.05, 1] },
  pelvis: { reg: 't', ids: { bladder: 0.55, large_bowel: 0.3 }, sys: { bones: 0.22 }, clin: { prostate: 1, seminal_vesicle: 1, urethra: 1, ureter: 0.8 }, box: [-75, 75, -95, 95, -760, -610], dir: [1, 0.12, -0.35] },
  chest: { reg: 'ht', ids: { airways: 1, lung: 0.14, great_vessels: 0.35, aortic_arch: 0.5, oesophagus: 0.4, larynx_cart: 0.6 }, sys: { bones: 0.1 }, load: { arteries: 2 }, box: [-110, 110, -90, 110, -395, -45], dir: [0.15, 0.03, -1] },
  whole: { reg: 'htal', ids: { heart: 1, liver: 1, kidney: 1, bladder: 1, spleen: 0.6, lung: 0.2, large_bowel: 0.22, stomach: 0.4, pancreas: 0.8 }, sys: { bones: 0.2, brain: 1, cortex: 1 }, load: { brain: 2 }, box: [-190, 190, -110, 95, -760, 100], dir: [-0.15, 0.03, -1] },
  trunk: { reg: 'ht', ids: { lung: 0.8, large_bowel: 0.75, pancreas: 1, liver: 0.55, stomach: 0.18, bladder: 0.7, airways: 0.6 }, sys: { bones: 0.14 }, clin: { prostate: 1, thyroid: 1 }, box: [-150, 150, -100, 110, -745, -95], dir: [-0.12, 0.03, -1] },
  breast: { reg: 'ta', ids: { scapula: 0.3, subclavian_vein: 0.7, arm_veins: 0.6 }, sys: { bones: 0.4 }, load: { veins: 2 }, box: [-200, 60, -70, 110, -400, -180], dir: [0, 0.04, -1] }
};
const HEARTR = { radial: 1, femoral: 1, jugular: 1, femoral_vein: 1 };
export const LEAD_DEG = { I: 0, II: 60, III: 120, aVR: -150, aVL: -30, aVF: 90 };

export function installClinic(Brain, H) {
  const P = Brain.prototype, reduce = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const badge = (txt, col, fg, big) => { const c = document.createElement('canvas'), n = 128; c.width = c.height = n; const x = c.getContext('2d'); x.beginPath(); x.arc(64, 64, 56, 0, 7); x.fillStyle = col; x.fill(); x.lineWidth = big ? 12 : 7; x.strokeStyle = big ? '#ffffff' : 'rgba(255,255,255,.92)'; x.stroke(); if (big) { x.beginPath(); x.arc(64, 64, 62, 0, 7); x.lineWidth = 4; x.strokeStyle = '#111827'; x.stroke(); }
    x.fillStyle = fg; x.font = `800 ${txt.length > 2 ? 40 : txt.length > 1 ? 52 : 62}px system-ui,Segoe UI,Arial,sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, 64, 68); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const free = o => o.traverse(q => { if (q.geometry) q.geometry.dispose(); if (q.material) { if (q.material.map) q.material.map.dispose(); q.material.dispose(); } });

  // list: [{id, p: [x, y, z], t: text on the badge, c: colour, fg}]; sel: id of the chosen one
  P.setMarks = function (list, sel, size, through) {
    if (this.marks4) { this.group.remove(this.marks4); free(this.marks4); this.marks4 = null; } this.dirty = true; if (!list || !list.length) return;
    const G = this.marks4 = new THREE.Group();
    for (const q of list) { const on = q.id === sel, s = new THREE.Sprite(new THREE.SpriteMaterial({ map: badge(q.t, q.c, q.fg || '#fff', on), transparent: true, depthWrite: false, depthTest: !through, toneMapped: false })), r = (size || 17) * (on ? 1.35 : 1); s.scale.set(r, r, 1); s.position.copy(V3(q.p)); s.renderOrder = through ? 12 : 8; s.userData.mark = q.id; G.add(s); }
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
      if (kind === 'map') return this.startMap(opt, key);
      const S = SCENES[kind === 'cath' ? (opt.vein ? 'vein' : 'art') : kind === 'ecg' && opt.limb ? 'limb' : kind], sys = S.only.sys, had = this.dive4; if (had) { this.endDive(); this.dive4 = null; }
      const same = this.clinScene === S && this.bm4; this.clinScene = S;
      return this.setBody({ reg: S.reg, sys: { bones: 2, organs: 2, arteries: kind === 'cath' && !opt.vein ? 2 : 0, veins: kind === 'cath' && opt.vein ? 2 : 0, nerves: sys.nerves ? 2 : 0 }, only: S.only }, true).then(() => { if (this.clinKey !== key) return;
        if (!same || opt.fly) { if (S.box) this.flyBox(new THREE.Box3(new THREE.Vector3(...S.box[0]), new THREE.Vector3(...S.box[1])), kind === 'aus' ? [-0.12, 0.06, -1] : [-0.42, 0.06, -1]); else if (kind !== 'cath') { this.close4 = false; if (this.wantClose) this.closeUp(true); else this.frameBody(); } }
        if (kind === 'cath') this.startCath(opt.route); });
    });
  };
  P.endClinic = function () { this.need4 = null; this.scopeR = 0; this.setSkin(0); if (this.clin4) for (const m of this.clin4.children) m.visible = false; if (this.map4) { this.group.remove(this.map4); free(this.map4); this.map4 = null; } this.close4 = this.wantClose = false; this.setMarks(null); this.setAxis(null); this.stopCath(); if (this.fan4) { this.group.remove(this.fan4); free(this.fan4); this.fan4 = null; } };

  // ---------------------------------------------------------------- v4.2 the other tests: a scene, organs that only the tests need, skin, probe, needle, way of a scope
  // opt: {sc: scene, ids, clin: opacity overrides, box, dir, skin: 0..1, fan: [ids], needle: id, line: 1, route: id, scope: thickness in mm}
  const CMAT = { skin: ['#dba688', 0.62], thyroid: ['#9a4a3f', 0.42], organ: ['#c98b78', 0.5], lp_skin: ['#dba688', 0.62], lp_bone: ['#ddd0b8', 0.62], lp_disc: ['#c9dbe2', 0.5], lp_sac: ['#c9a96a', 0.4], lp_cord: ['#f0dfb4', 0.45], lp_root: ['#dc9a17', 0.45] };
  P.ensureClin4 = function () {
    if (this.clin4 || !this.mf.clinic) return Promise.resolve(); const S = this.mf.clinic;
    return this.clin4P || (this.clin4P = H.meshBin('clinic', S.file, S.meshes, S.bytes).then(buf => { if (this.disposed) return; const G = this.clin4 = new THREE.Group();
      for (const me of S.meshes) { const g = H.geometryFor(me, buf), q = CMAT[me.id] || CMAT[me.mat] || CMAT.organ, m = new THREE.Mesh(g, new H.Phys({ color: me.id === 'urethra' || me.id === 'ureter' ? '#d9a441' : me.id === 'prostate' ? '#b9705d' : q[0], roughness: q[1], metalness: 0, transparent: true, side: /skin/.test(me.id) ? THREE.FrontSide : THREE.DoubleSide })); m.userData.id = me.id; m.visible = false; G.add(m); }
      this.group.add(G); }).catch(() => { this.clin4P = null; }));
  };
  const show = (m, o) => { m.visible = o > 0; m.material.opacity = o; m.material.transparent = o < 1; m.material.depthWrite = o >= 0.99; m.renderOrder = o < 1 ? (/skin/.test(m.userData.id) ? 6 : 5) : 1; m.material.needsUpdate = true; };
  P.setSkin = function (o) { this.dirty = true; if (this.clin4) for (const m of this.clin4.children) if (/skin/.test(m.userData.id)) show(m, m.userData.id === (this.clinScene && this.clinScene.skin || 'skin') ? o : 0);
    /* under a solid skin the bones that reach beyond its cut edge are hidden */ const I = this.clinScene && this.clinScene.skin && this.bm4 && this.bm4.only && this.bm4.only.ids; if (I && this.apply) { for (const k of Object.keys(I)) I[k] = o >= 0.99 ? 0 : 1; if (this.clin4) for (const m of this.clin4.children) { const c = this.clinScene.clin[m.userData.id]; if (c && !/skin/.test(m.userData.id)) show(m, o >= 0.99 ? 0 : c); } this.apply(); } };
  P.startMap = function (opt, key) {
    const S = MAPS[opt.sc], had = this.dive4; if (had) { this.endDive(); this.dive4 = null; } const sys = Object.assign({ bones: 2, organs: 2, arteries: 0, veins: 0, nerves: S.sys.nerves ? 2 : 0 }, S.load), same = this.clinScene === S && this.bm4; this.clinScene = S;
    const jobs = [this.setBody({ reg: S.reg, sys, only: { ids: Object.assign({}, S.ids, opt.ids), sys: S.sys } }, true), this.ensureClin4()]; if (S.load && S.load.inside) jobs.push(this.ensureInside());
    return Promise.all(jobs).then(() => { if (this.clinKey !== key || this.disposed) return; const C = Object.assign({}, S.clin, opt.clin); if (this.clin4) for (const m of this.clin4.children) if (!/skin/.test(m.userData.id)) show(m, C[m.userData.id] || 0); this.setSkin(opt.skin || 0);
      const G = this.map4 = new THREE.Group(); this.group.add(G); for (const f of opt.fan || []) { const E = this.clin.fan[f], d = V3(E.d).normalize(), l = V3(E.l).normalize(); this.showFan({ p: V3(E.p), d, l, n: d.clone().cross(l) }, { a: E.a, r: E.r, k: Math.min(1, Math.max(0.42, E.r / 150)), G }); }
      if (opt.line) { const c = new THREE.CatmullRomCurve3(this.clin.lpline.map(q => V3([q[0], q[1] - 2.5, q[2]]))), m = new THREE.Mesh(new THREE.TubeGeometry(c, 80, 1.1, 8), new THREE.MeshBasicMaterial({ color: '#0f766e', toneMapped: false })); G.add(m); }
      if (opt.needle) this.addNeedle(this.clin.nd[opt.needle], G); const b = opt.box || S.box, fly = b && new THREE.Box3(new THREE.Vector3(b[0], b[4], -b[3]), new THREE.Vector3(b[1], b[5], -b[2]));
      if (opt.route) { this.scopeR = opt.scope || 0; this.startCath(opt.route, opt.dir || S.dir, fly); } else if (fly && (!same || opt.box || this.mapBox !== b || this.mapDir !== (opt.dir || S.dir))) this.flyBox(fly, opt.dir || S.dir); this.mapBox = b; this.mapDir = opt.dir || S.dir; this.dirty = true; });
  };
  // the needle slides in from outside until its tip is where it has to be
  P.addNeedle = function (N, G) {
    const a = V3(N[0]), b = V3(N[1]), d = b.clone().sub(a), dep = d.length(); d.normalize(); const L = dep + 42, Q = new THREE.Group(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d), M = new THREE.MeshStandardMaterial({ color: '#8fa0b3', metalness: 0.55, roughness: 0.3 });
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, L, 12), M), hub = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 2.4, 13, 16), new THREE.MeshStandardMaterial({ color: '#0ea5e9', roughness: 0.5 })), t = new THREE.Mesh(new THREE.SphereGeometry(1.7, 14, 10), new THREE.MeshBasicMaterial({ color: '#f59e0b', depthTest: false, transparent: true })), sh = s.clone(); sh.material = new THREE.MeshBasicMaterial({ color: '#334155', transparent: true, opacity: 0.55, depthTest: false });
    s.position.copy(d).multiplyScalar(-L / 2); sh.position.copy(s.position); hub.position.copy(d).multiplyScalar(-L); t.renderOrder = 11; sh.renderOrder = 9; for (const o of [s, hub, sh]) o.quaternion.copy(q); Q.add(s, sh, hub, t); G.add(Q); this.need4 = { Q, a, b, d, dep, t: reduce() ? 9 : 0, last: 0 }; this.tickNeedle(0);
  };
  P.tickNeedle = function (now) { const n = this.need4; if (!n || (n.t > 4 && n.done)) return; const dt = n.last ? Math.min(0.08, (now - n.last) / 1000) : 0; n.last = now; n.t += dt; const x = Math.max(0, Math.min(1, (n.t - 1.1) / 2.4)), e = x * x * (3 - 2 * x); n.Q.position.copy(n.a).addScaledVector(n.d, -34 * (1 - e) + n.dep * e); n.done = x >= 1; this.dirty = true; };

  // ---------------------------------------------------------------- ultrasound: the fan of the probe in its window
  P.fan = function (win) {
    const E = this.clin.echo[win]; if (!E) return null; const p = V3(E.p), d = V3(E.d).normalize(), l = V3(E.l).normalize(), n = d.clone().cross(l).normalize(); return { p, d, l, n };
  };
  P.showFan = function (F, o) {
    const own = o && o.G, k = own ? o.k : 1;
    const g = new THREE.BufferGeometry(), N = 36, A = own ? o.a : 0.72, R = own ? o.r : 168, pos = [F.p.x, F.p.y, F.p.z], uv = [0, 0], ix = [], G = own || (this.fan4 = new THREE.Group());
    for (let i = 0; i <= N; i++) { const t = -A + 2 * A * i / N, q = F.p.clone().addScaledVector(F.d, Math.cos(t) * R).addScaledVector(F.l, Math.sin(t) * R); pos.push(q.x, q.y, q.z); uv.push(i / N, 1); if (i) ix.push(0, i, i + 1); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix);
    const e = new THREE.LineLoop(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)), new THREE.LineBasicMaterial({ color: own ? '#0284c7' : '#0ea5e9', transparent: true, opacity: 0.9, depthTest: !own }));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: own ? 0.2 : 0.13, side: THREE.DoubleSide, depthWrite: false, depthTest: !own })); m.renderOrder = e.renderOrder = own ? 7 : 6; G.add(m, e);
    const pr = new THREE.Mesh(new THREE.CapsuleGeometry(9 * k, 34 * k, 8, 20), new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.45 })); pr.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), F.d); pr.position.copy(F.p).addScaledVector(F.d, -26 * k); G.add(pr);
    if (!own) this.group.add(G); this.dirty = true;
  };

  // ---------------------------------------------------------------- catheter: a wire that advances step by step along the real vessels
  P.startCath = function (route, dir, box) {
    this.stopCath(); this.cathR = this.cathR || { value: 1.4 }; this.cathDir = dir || [-0.16, 0.05, -1]; const R = this.clin.cath[route]; if (!R) return; const pts = [], end = []; for (const s of R) { for (const p of s) { const v = V3(p); if (!pts.length || pts[pts.length - 1].distanceTo(v) > 1.2) pts.push(v); } end.push(pts.length - 1); }
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal'); let L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + pts[i].distanceTo(pts[i - 1])); const T = L[L.length - 1], n = Math.min(900, Math.round(T / 2.5)), g = new THREE.TubeGeometry(curve, n, 1, 8, false), M = new THREE.MeshBasicMaterial({ color: '#0b1220', depthTest: false, transparent: true, toneMapped: false });
    // thickness: the wire stays visible from far away (set in the shader from the size of a pixel)
    M.onBeforeCompile = sh => { sh.uniforms.uR = this.cathR; sh.vertexShader = 'uniform float uR;\n' + sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * (uR - 1.0);'); };
    const w = new THREE.Mesh(g, M), halo = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#ffffff', depthTest: false, transparent: true, opacity: 0.85, toneMapped: false, side: THREE.BackSide })); halo.material.onBeforeCompile = sh => { sh.uniforms.uR = this.cathR; sh.vertexShader = 'uniform float uR;\n' + sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * (uR * 1.75 - 1.0);'); };
    halo.renderOrder = 9; w.renderOrder = 10; const tip = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: '#f59e0b', depthTest: false, transparent: true, toneMapped: false })); tip.renderOrder = 11; const G = new THREE.Group(); G.add(halo, w, tip); this.group.add(G);
    this.cath4 = { G, g, tip, curve, n, T, ends: end.map(i => L[i]), L, pts, s: 0, step: -1, last: 0, hold: 0, route, play: true }; const b = this.cath4.all = new THREE.Box3().setFromPoints(pts); b.expandByScalar(20); if (box) this.cath4.all = box; this.flyBox(this.cath4.all, this.cathDir, 900); if (reduce()) this.cathStep(R.length - 1);
  };
  P.stopCath = function () { if (this.cath4) { this.group.remove(this.cath4.G); free(this.cath4.G); this.cath4 = null; this.inject4 = null; this.dirty = true; } };
  P.cathPlay = function (on) { if (!this.cath4) return; if (on && this.cath4.s >= this.cath4.T) { this.cath4.s = 0; this.cath4.step = -1; } this.cath4.play = on; this.cath4.last = 0; this.dirty = true; };
  P.cathStep = function (i) { const c = this.cath4; if (!c) return; c.s = c.ends[i]; c.step = i; c.play = false; this.cathNear(i); if (this.opts.onCath) this.opts.onCath(i, i === c.ends.length - 1); this.placeCath(); };
  // the last two steps to the heart are shown from close by
  P.cathNear = function (i) { const c = this.cath4, near = !!HEARTR[c.route] && i >= c.ends.length - 2; if (near === !!c.near) return; c.near = near; if (near) { const b = this.boxOf(m => m.userData.id === 'heart').expandByScalar(26); this.flyBox(b, [-0.2, 0.1, -1], 1100); } else this.flyBox(c.all, this.cathDir, 900); };
  P.placeCath = function () { const c = this.cath4, i = Math.max(1, c.L.findIndex(q => q >= c.s) < 0 ? c.L.length - 1 : c.L.findIndex(q => q >= c.s)), f = (c.s - c.L[i - 1]) / Math.max(0.01, c.L[i] - c.L[i - 1]), p = c.pts[i - 1].clone().lerp(c.pts[i], Math.max(0, Math.min(1, f)));
    c.g.setDrawRange(0, Math.max(1, Math.round(c.s / c.T * c.n)) * 48); c.tip.position.copy(p); this.dirty = true; };
  P.tickCath = function (now) {
    const c = this.cath4; const px = 2 * this.camera.position.distanceTo(c.tip.position) * Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2) / Math.max(1, this.el.clientHeight); if (this.cathR) this.cathR.value = Math.max(this.scopeR || 0.9, 1.35 * px); c.tip.scale.setScalar(Math.max(2.4, (this.scopeR || 0) * 1.5, 4 * px));
    if (c.play && c.s < c.T) { const dt = c.last ? Math.min(0.08, (now - c.last) / 1000) : 0; c.last = now; if (c.hold > 0) c.hold -= dt; else { const k = Math.max(0, c.step), lim = c.ends[Math.min(c.ends.length - 1, c.step < 0 ? 0 : c.step)], len = lim - (k ? c.ends[k - 1] : 0); if (c.step < 0) { c.step = 0; if (this.opts.onCath) this.opts.onCath(0, false); }
          c.s = Math.min(lim, c.s + dt * Math.max(26, len / 2.6)); if (c.s >= lim && c.step < c.ends.length - 1) { c.step++; c.hold = 0.75; this.cathNear(c.step); if (this.opts.onCath) this.opts.onCath(c.step, false); } else if (c.s >= c.T - 0.01) { c.s = c.T; c.play = false; if (this.opts.onCath) this.opts.onCath(c.ends.length - 1, true); } }
      this.placeCath(); }
    this.dirty = this.dirty || c.play;
  };
}
