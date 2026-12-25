// NeuroUnknown v4.9: how the 3D models are lit. Only light and shading; no shape is changed here.
//  studio():  a photo studio as light source (large soft panels and a warm floor) instead of a room with a square window,
//             so that moist surfaces show broad, soft highlights
//  Contact:   soft contact shadows where surfaces come close to each other (ambient occlusion after McGuire et al. 2011, "Alchemy"),
//             computed from the depth of the picture, blurred without crossing edges and laid over the finished picture
import * as THREE from 'three';

export function studio() {
  const s = new THREE.Scene(), geo = [], add = (g, c, k, side) => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: side || THREE.DoubleSide })); geo.push(m); s.add(m); return m; };
  // surroundings: light grey above, warm and darker towards the floor
  const g = new THREE.SphereGeometry(20, 32, 24), p = g.attributes.position, col = new Float32Array(p.count * 3), a = new THREE.Color('#5d5148'), b = new THREE.Color('#d9dde2'), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const t = THREE.MathUtils.smoothstep(p.getY(i) / 20, -0.75, 0.85); c.copy(a).lerp(b, t).multiplyScalar(0.95); col.set([c.r, c.g, c.b], 3 * i); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); const sky = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })); geo.push(sky); s.add(sky);
  const panel = (w, h, x, y, z, c, k) => { const m = add(new THREE.PlaneGeometry(w, h), c, k); m.position.set(x, y, z); m.lookAt(0, 0, 0); };
  panel(13, 9, 2, 14, 7, '#fff8ee', 6.5);        // main soft box above the viewer
  panel(5, 13, -14, 4, 5, '#eaf1ff', 3.6);       // cool side light
  panel(4, 12, 14, 3, -1, '#fff1e0', 3.2);       // warm side light
  panel(10, 5, 0, 7, -15, '#eef3ff', 4.0);       // rim light from behind
  s.userData.free = () => geo.forEach(m => { m.geometry.dispose(); m.material.dispose(); });
  return s;
}

const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const LINZ = 'uniform float uN, uF; float linZ(float d){ return uN * uF / (uF - d * (uF - uN)); }\n';     // depth of the picture -> mm in front of the camera
const AO_FS = LINZ + `
  varying vec2 vUv; uniform sampler2D tD; uniform vec2 uPx, uTan; uniform float uR, uK;
  vec3 at(vec2 u){ float z = linZ(texture2D(tD, u).x); return vec3((u * 2.0 - 1.0) * uTan * z, -z); }
  void main(){
    float d0 = texture2D(tD, vUv).x; if (d0 >= 1.0) { gl_FragColor = vec4(1.0, 1.0, 1.0, 1.0); return; }
    vec3 P = at(vUv), l = P - at(vUv - vec2(uPx.x, 0.0)), r = at(vUv + vec2(uPx.x, 0.0)) - P, b = P - at(vUv - vec2(0.0, uPx.y)), t = at(vUv + vec2(0.0, uPx.y)) - P;
    vec3 N = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(b.z) < abs(t.z) ? b : t));     // the nearer neighbour on each side: no false normals at edges
    float z = -P.z, ph = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853, s = 0.0;
    vec2 rad = uR / (uTan * z) * 0.5;
    for (int i = 0; i < 14; i++) { float a = (float(i) + 0.5) / 14.0, an = ph + float(i) * 2.39996323; vec2 u = vUv + vec2(cos(an), sin(an)) * rad * sqrt(a);
      if (u.x < 0.0 || u.y < 0.0 || u.x > 1.0 || u.y > 1.0) continue;
      vec3 v = at(u) - P; float vv = dot(v, v), vn = dot(v, N) - 0.012 * uR - 0.0006 * z, f = max(uR * uR - vv, 0.0) / (uR * uR);
      s += f * f * f * max(vn, 0.0) / (sqrt(vv) + 0.02 * uR); }
    gl_FragColor = vec4(clamp(1.0 - uK * s / 14.0, 0.0, 1.0), 0.0, 0.0, 1.0); }`;
const BL_FS = LINZ + `
  varying vec2 vUv; uniform sampler2D tD, tA; uniform vec2 uDir; uniform float uR;
  void main(){ float d0 = texture2D(tD, vUv).x; if (d0 >= 1.0) { gl_FragColor = vec4(1.0); return; }
    float z = linZ(d0), s = 0.0, w = 0.0;
    for (int i = -4; i <= 4; i++) { vec2 u = vUv + uDir * float(i); float q = linZ(texture2D(tD, u).x), k = exp(-float(i * i) / 9.0) * max(0.0, 1.0 - abs(q - z) / (0.35 * uR)); s += texture2D(tA, u).r * k; w += k; }
    gl_FragColor = vec4(w > 0.0 ? s / w : 1.0, 0.0, 0.0, 1.0); }`;
const CO_FS = `varying vec2 vUv; uniform sampler2D tD, tA; uniform float uOp;
  void main(){ if (texture2D(tD, vUv).x >= 1.0) discard; float a = texture2D(tA, vUv).r; gl_FragColor = vec4(0.10, 0.035, 0.03, (1.0 - a) * uOp); }`;

export class Contact {
  constructor(r, camera) {
    this.r = r; this.cam = camera; this.op = 0; this.key = ''; this.have = false; this.scale = 0.5; this.mats = new Map();
    const o = { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.D = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.D.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.A = new THREE.WebGLRenderTarget(4, 4, o); this.B = new THREE.WebGLRenderTarget(4, 4, o);
    const u = this.u = { tD: { value: this.D.depthTexture }, tA: { value: null }, uPx: { value: new THREE.Vector2() }, uTan: { value: new THREE.Vector2() }, uN: { value: 1 }, uF: { value: 10 }, uR: { value: 10 }, uK: { value: 5.2 }, uDir: { value: new THREE.Vector2() }, uOp: { value: 0 } };
    const M = (fs, x) => new THREE.ShaderMaterial(Object.assign({ uniforms: u, vertexShader: VS, fragmentShader: fs, depthTest: false, depthWrite: false, toneMapped: false }, x));
    this.mAO = M(AO_FS); this.mBL = M(BL_FS); this.mCO = M(CO_FS, { transparent: true });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mAO); this.quad.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(this.quad); this.qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  depthMat(m) {      // only the depth is needed; cut parts keep their cut
    const cp = m.clippingPlanes || [], k = cp.length ? cp.map(p => p.uuid4 || (p.uuid4 = THREE.MathUtils.generateUUID())).join() + m.clipIntersection : ''; let d = this.mats.get(k);
    if (!d) { d = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false }); d.clippingPlanes = cp.length ? cp : null; d.clipIntersection = m.clipIntersection; this.mats.set(k, d); if (this.mats.size > 24) { const f = this.mats.keys().next().value; this.mats.get(f).dispose(); this.mats.delete(f); } }
    return d;
  }
  pass(mat, to) { this.quad.material = mat; this.r.setRenderTarget(to); this.r.render(this.qs, this.qc); }
  size() { const c = this.r.domElement, w = Math.max(4, Math.round(c.width * this.scale)), h = Math.max(4, Math.round(c.height * this.scale)); if (this.D.width !== w || this.D.height !== h) { this.D.setSize(w, h); this.A.setSize(w, h); this.B.setSize(w, h); this.have = false; } return [w, h]; }
  compute(scene, dist) {
    const r = this.r, cam = this.cam, [w, h] = this.size(), u = this.u, back = [], sm = r.shadowMap.autoUpdate, su = r.shadowMap.needsUpdate, ac = r.autoClear;
    const visit = o => {      // solid surfaces only: glassy parts, labels, particles and lines cast no contact shadow
      if (!o.visible) return; const m = o.material;
      if (m) { if (!o.isMesh || Array.isArray(m) || m.isShaderMaterial || m.isMeshBasicMaterial || m.opacity < 0.9 || !m.depthWrite) { back.push([o, null]); o.visible = false; return; } back.push([o, m]); o.material = this.depthMat(m); }
      for (const c of o.children) visit(c); };
    for (const c of scene.children) visit(c);
    r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = false; r.autoClear = true; const bg = scene.background; scene.background = null;
    r.setRenderTarget(this.D); r.render(scene, cam);
    for (const [o, m] of back) if (m) o.material = m; else o.visible = true;
    scene.background = bg;
    const ty = Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2); u.uTan.value.set(ty * cam.aspect, ty); u.uN.value = cam.near; u.uF.value = cam.far; u.uPx.value.set(1 / w, 1 / h);
    u.uR.value = THREE.MathUtils.clamp(dist * ty * 0.13, 1.2, 40);      // reach of the shadow: about a fifteenth of the picture, in mm
    this.pass(this.mAO, this.A);
    u.tA.value = this.A.texture; u.uDir.value.set(1 / w, 0); this.pass(this.mBL, this.B); u.tA.value = this.B.texture; u.uDir.value.set(0, 1 / h); this.pass(this.mBL, this.A); u.tA.value = this.A.texture;
    r.setRenderTarget(null); r.shadowMap.autoUpdate = sm; r.shadowMap.needsUpdate = su; r.autoClear = ac; this.have = true;
  }
  draw(k) { if (!this.have || k < 0.01) return; const r = this.r, ac = r.autoClear; r.autoClear = false; this.u.uOp.value = k; this.u.tA.value = this.A.texture; this.pass(this.mCO, null); r.autoClear = ac; }
  dispose() { this.D.depthTexture.dispose(); this.D.dispose(); this.A.dispose(); this.B.dispose(); for (const m of this.mats.values()) m.dispose(); this.mAO.dispose(); this.mBL.dispose(); this.mCO.dispose(); this.quad.geometry.dispose(); }
}
