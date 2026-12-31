// NeuroUnknown 3D brain viewer, version 2. Meshes: website/assets/brain3d (built by src/neurounknown/build_brain3d.py from the
// several atlases in ICBM 2009 space; cranial nerve nuclei are schematic ellipsoids). Population-average anatomy.
import * as THREE from 'three';
import { OrbitControls } from './three/OrbitControls.js';
import { studio, Contact } from './look3d.js?v=49';
import { unpack3d, gunzipFetch, partA, farLayout, farAO } from './unpack3d.js?v=49';
import { install } from './body3d.js?v=500';   // v4.0 whole body, take-apart mode, inside the organs

// v2.21 detail level: 'light' (simplified meshes, every structure within 0.5 mm of the full model), unless the visitor chose
// otherwise (saved) or the page asks (?detail=light|full). v4.3: also on phones, tablets and computers with few cores or little
// memory; "weak" (slow connection, very little memory) also lowers the drawing resolution.
function detailChoice() {
  let pref = null;
  try { pref = localStorage.getItem('nu-3d-detail'); } catch (e) { /* storage blocked */ }
  try { const q = new URLSearchParams(location.search).get('detail'); if (q === 'light' || q === 'full') pref = q; } catch (e) { /* no URL */ }
  if (pref === 'light' || pref === 'full') return { lite: pref === 'light', weak: pref === 'light', auto: false };
  const c = navigator.connection || {}, slow = !!c.saveData || /(^|-)2g$|^3g$/.test(c.effectiveType || ''), mem = navigator.deviceMemory || 8, cores = navigator.hardwareConcurrency || 8;   // v2.21.1: no downlink estimate (it flaps near any threshold)
  const touch = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches), weak = slow || mem <= 2 || cores <= 2;
  return { lite: weak || touch || mem <= 4 || cores <= 4, weak, auto: true };
}
const DETAIL = detailChoice();
// v2.21 3D files come packed (tools/pack3d.py, about 2.5x smaller, unpacked to the exact same bytes); the original
// files are the fallback when the browser cannot unpack.
async function rawBin(file) { const r = await fetch('assets/brain3d/' + file); if (!r.ok) throw new Error(file + ' ' + r.status); return r.arrayBuffer(); }
async function meshBin(name, file, meshes, total, pk) {
  try { const s = await (pk || gunzipFetch('assets/brain3d/' + name + '.pk')); return unpack3d(meshes, s, total); } catch (e) { return rawBin(file); }
}
// v4.3 one of the two parts of a file ("a" first, "b" when needed); both are written into the same buffer
async function partBin(S, name, part) {
  try { return unpack3d(S.meshes, await gunzipFetch('assets/brain3d/' + name + '_' + part + '.pk'), S.bytes, part, S.buf); } catch (e) { return (S.raw = S.raw || rawBin(S.file)); }
}
const PARTS = {}, FULLF = {}, LODF = new THREE.Frustum(), LODM = new THREE.Matrix4();
function loadPart(m, sec, part) {
  if (!m[sec]) return Promise.resolve(null);
  const S = PARTS[sec] = PARTS[sec] || { file: m[sec].file, meshes: m[sec].meshes, bytes: m[sec].bytes }, k = 'p' + part;
  return S[k] || (S[k] = partBin(S, sec, part).then(buf => { S.buf = S.buf || buf; return { mf: m[sec], buf, meshes: S.meshes.filter(me => partA(me) === (part === 'a')) }; }).catch(e => { S[k] = null; throw e; }));
}
async function gzBin(file) { try { return await gunzipFetch('assets/brain3d/' + file + '.gz'); } catch (e) { return rawBin(file); } }
// v2.33 strength of the studio environment light. It has to be set on every material: scene.environmentIntensity does not exist
// in the bundled three.js r160 and was silently ignored, so everything was lit at full strength (chalky cortex, salmon arteries).
const ENV_I = 0.36;
class Phys extends THREE.MeshPhysicalMaterial { constructor(p) { super(p); this.envMapIntensity = ENV_I; } }
class Std extends THREE.MeshStandardMaterial { constructor(p) { super(p); this.envMapIntensity = ENV_I; } }
// v4.4 light copies (tools/far3d.mjs, within 0.4 mm of the original): shown while the whole body is in the window, where a millimetre is
// smaller than a pixel or two; the full files are fetched when somebody comes closer (tickLod)
let FARN = null; const FARP = {}, FARSEC = new Set(['brain', 'spine', 'arteries', 'veins', 'skull', 'soft', 'body', 'organs', 'muscles', 'vessels', 'glands']);
const farCounts = () => FARN || (FARN = fetch('assets/brain3d/far.json').then(r => { if (!r.ok) throw new Error('far ' + r.status); return r.json(); }).catch(e => { FARN = null; throw e; }));
function farSec(sec, meshes, part) {
  const k = sec + '_far' + (part ? '_' + part : '');
  return FARP[k] || (FARP[k] = Promise.all([farCounts(), gunzipFetch('assets/brain3d/' + k + '.pk'), meshes]).then(([n, s, ms]) => { const L = farLayout(sec, ms, n[sec], part); return { meshes: L.meshes, buf: unpack3d(L.meshes, s, L.bytes), far: true }; }).catch(e => { FARP[k] = null; throw e; }));
}
let DATA = null;
function loadData(far) {
  if (DATA) return DATA;
  const base = DETAIL.lite ? 'brain_lite' : 'brain', B = {}, part = q => B[q] || (B[q] = gunzipFetch('assets/brain3d/' + base + '_' + q + '.pk').then(async s => { const m = await man; return (B.buf = unpack3d(m.meshes, s, m.bytes, q, B.buf)); }).catch(() => rawBin(base + '.bin')).catch(e => { B[q] = null; throw e; }));
  if (!far) part('a').catch(() => {});
  const man = fetch('assets/brain3d/' + base + '.json').then(r => { if (!r.ok) throw new Error('manifest ' + r.status); return r.json(); });
  if (far) farSec('brain', man.then(m => m.meshes), 'a').catch(() => {});
  // v4.3 the brain surface, brainstem and cranial nerves come first; the deep structures and the fibres when they are needed
  let fb = null;
  DATA = man.then(m => ({ manifest: m, got: () => !!B.done, full: () => part('a').then(b => { B.done = true; return b; }), deep: () => part('b'),
    fib: () => fb || (fb = m.fibers && m.fibers.length ? gzBin('fibers.bin').catch(() => null) : Promise.resolve(null)) })).catch(e => { DATA = null; throw e; });
  return DATA;
}
// MNI (x right, y anterior, z superior) -> three (x, y up, z towards the viewer at the front)
function geometryFor(me, buf) {
  const q = new Int16Array(buf.slice(me.vo, me.vo + me.nv * 6)), pos = new Float32Array(me.nv * 3);
  for (let i = 0; i < me.nv; i++) { pos[3 * i] = q[3 * i] / 20; pos[3 * i + 1] = q[3 * i + 2] / 20; pos[3 * i + 2] = -q[3 * i + 1] / 20; }
  const n = me.nf * 3, raw = buf.slice(me.fo, me.fo + n * me.ix);
  const idx = me.ix === 2 ? new Uint16Array(raw) : new Uint32Array(raw);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  if (me.xo !== undefined) { // realistic cortex: shipped normals (no seams between structures) + baked sulcal shading
    const x = new Int8Array(buf, me.xo, me.nv * 4), u = new Uint8Array(buf, me.xo, me.nv * 4);
    const nrm = new Float32Array(me.nv * 3), ao = new Float32Array(me.nv), col = new Float32Array(me.nv * 3);
    for (let i = 0; i < me.nv; i++) {
      nrm[3 * i] = x[4 * i] / 127; nrm[3 * i + 1] = x[4 * i + 2] / 127; nrm[3 * i + 2] = -x[4 * i + 1] / 127;
      ao[i] = Math.pow(u[4 * i + 3] / 255, 1.45);   // v2.33 a little more depth in the sulci (same baked fold depth)
      col[3 * i] = col[3 * i + 1] = col[3 * i + 2] = ao[i];
    }
    g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.userData = { ao, net: new Uint8Array(buf.slice(me.wo, me.wo + me.nv)) };
  } else g.computeVertexNormals();
  if (me.sko !== undefined && (me.kind === 'organ' || (me.kind === 'muscle' && me.ao !== undefined))) { const u = new Uint8Array(buf, me.sko, me.nv), a = new Float32Array(me.nv); for (let i = 0; i < me.nv; i++) a[i] = u[i] / 255; g.setAttribute('aFat', new THREE.BufferAttribute(a, 1)); }
  if (me.sto !== undefined && me.kind === 'organ') { const u = new Uint8Array(buf, me.sto, me.nv), a = new Float32Array(me.nv); for (let i = 0; i < me.nv; i++) a[i] = u[i] / 255; g.setAttribute('aInner', new THREE.BufferAttribute(a, 1)); }   // v4.0 inner lining of the heart
  if (me.ao !== undefined && me.xo === undefined) { // v2.10 crease shading baked per vertex for deep structures and brainstem
    const u = new Uint8Array(buf, me.ao, me.nv), col = new Float32Array(me.nv * 3);
    for (let i = 0; i < me.nv; i++) col[3 * i] = col[3 * i + 1] = col[3 * i + 2] = u[i] / 255;
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  }
  if (me.no !== undefined) { // v2.9 nerve fibres: distance along the nerve, angle around it (cos, sin) and radius
    const sv = new Uint16Array(buf, me.no, me.nv), o2 = me.no + me.nv * 2 + ((me.nv * 2) % 4 ? 2 : 0);
    const x = new Int8Array(buf, o2, me.nv * 4), u = new Uint8Array(buf, o2, me.nv * 4);
    const aS = new Float32Array(me.nv), aCS = new Float32Array(me.nv * 2), aR = new Float32Array(me.nv);
    for (let i = 0; i < me.nv; i++) { aS[i] = sv[i] / 10 - 3; aCS[2 * i] = x[4 * i] / 127; aCS[2 * i + 1] = x[4 * i + 1] / 127; aR[i] = u[4 * i + 2] / 40; }
    g.setAttribute('aS', new THREE.BufferAttribute(aS, 1)); g.setAttribute('aCS', new THREE.BufferAttribute(aCS, 2)); g.setAttribute('aRad', new THREE.BufferAttribute(aR, 1));
  }
  return g;
}
// v2.9 nerves as bundles of fibres: fascicles that twist gently along the nerve, fine fibres inside each fascicle, and soft
// signals travelling along the fibres: away from the brainstem in motor nerves, towards it in sensory nerves, both ways in mixed.
const NV_U = { uTime: { value: 0 }, uFlow: { value: 1 }, uFar: { value: 0 }, uFat: { value: 0 } };   // uFar 0..1: seen from afar (whole body), longer and brighter signals
const NERVE_DIR = { nerve1: 1, nerve2: -1, optic_tract: 1, nerve3: 1, nerve4: 1, nerve5: 0, nerve6: 1, nerve7: 0, nerve8: -1, nerve9: 0, nerve10: 0, nerve11: 1, nerve12: 1 };
function nerveMaterial(id, dirOverride) {
  const mat = new Phys({ color: '#efe6cf', roughness: 0.5, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.4, sheen: 0.3, sheenRoughness: 0.5, sheenColor: new THREE.Color('#fff2d6'), transparent: true, opacity: 1 });
  const dir = dirOverride !== undefined ? dirOverride : NERVE_DIR[id] === undefined ? 1 : NERVE_DIR[id];
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = NV_U.uTime; sh.uniforms.uFlow = NV_U.uFlow; sh.uniforms.uFar = NV_U.uFar; sh.uniforms.uFat = NV_U.uFat; sh.uniforms.uDir = { value: dir };
    sh.vertexShader = 'uniform float uFat; attribute float aS; attribute vec2 aCS; attribute float aRad; varying float vS; varying vec2 vCS; varying float vRad;\n' +
      sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vS = aS; vCS = aCS; vRad = aRad;\n transformed += objectNormal * uFat * (1.0 - smoothstep(1.5, 5.0, aRad));');   // uFat: thin nerves stay about two pixels wide when the whole body is shown
    sh.fragmentShader = 'uniform float uTime; uniform float uFlow; uniform float uFar; uniform float uDir; varying float vS; varying vec2 vCS; varying float vRad;\n' +
      sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float uu = atan(vCS.y, vCS.x) / 6.2831853;
      float nf = max(5.0, floor(vRad * 9.0 + 0.5));            // fascicles around the nerve (more in thick nerves)
      float a = (uu + vS * 0.028) * nf;                          // gentle twist along the nerve
      float fi = floor(a), fr = fract(a);
      float wa = fwidth(a);                                      // fade the pattern where it gets finer than a pixel (no shimmer)
      float groove = mix(smoothstep(0.0, 0.2, fr) * smoothstep(1.0, 0.8, fr), 0.8, clamp((wa - 0.12) * 4.0, 0.0, 1.0));
      float fine = mix(0.5 + 0.5 * sin(6.2831853 * (a * 3.0 + 0.35 * sin(vS * 0.7 + fi * 1.9))), 0.5, clamp((wa * 3.0 - 0.15) * 3.0, 0.0, 1.0));
      float hh = fract(sin(fi * 127.1 + nf * 3.7) * 43758.5453);
      diffuseColor.rgb *= mix(0.93, 1.0, groove) * mix(0.99, 1.01, fine);
      float nvH = groove;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 p = -vViewPosition; vec3 sx = dFdx(p), sy = dFdy(p); float hx = dFdx(nvH), hy = dFdy(nvH);
        vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
        normal = normalize(abs(det) * normal - sign(det) * (hx * r1 + hy * r2) * 0.22); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float d = uDir == 0.0 ? (hh < 0.5 ? 1.0 : -1.0) : uDir;
      float ph = fract(d * (vS / 26.0) - uTime * (0.22 + 0.16 * hh) + hh);
      float sig = smoothstep(0.0, 0.06, ph) * (1.0 - smoothstep(0.06, 0.34, ph));
      totalEmissiveRadiance += diffuseColor.rgb * sig * 0.5 * uFlow * groove * fine;
      if (uFar > 0.0) { // whole body: one clear signal every 260 mm along the nerve
        float dd = uDir == 0.0 ? (uu > 0.0 ? 1.0 : -1.0) : uDir, pf = fract(dd * vS / 260.0 - uTime * 0.5);
        totalEmissiveRadiance += mix(diffuseColor.rgb, vec3(1.0, 0.86, 0.35), 0.75) * smoothstep(0.78, 0.97, pf) * (1.0 - smoothstep(0.985, 1.0, pf)) * 1.5 * uFar * uFlow; }`);
  };
  mat.userData.join = true; mat.customProgramCacheKey = () => 'nerve-v7-' + dir;
  return mat;
}
// Yeo 7 networks (Yeo et al. 2011; Schaefer et al. 2018 parcellation), conventional colours
const NODE_TEX = {};
function nodeTex(col) {
  if (NODE_TEX[col]) return NODE_TEX[col];
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const halo = g.createRadialGradient(32, 32, 10, 32, 32, 31); halo.addColorStop(0, col + '88'); halo.addColorStop(1, col + '00');
  g.fillStyle = halo; g.beginPath(); g.arc(32, 32, 31, 0, 7); g.fill();
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(32, 32, 17, 0, 7); g.fill();
  g.fillStyle = col; g.beginPath(); g.arc(32, 32, 13, 0, 7); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return (NODE_TEX[col] = t);
}
// v2.27 small text tags in 3D (electrode names, evoked potential waves); sized in screen pixels
function textSprite(txt, fg, bg, k) {
  const f = 30, cv = document.createElement('canvas'), x = cv.getContext('2d'); x.font = '700 ' + f + 'px system-ui, sans-serif';
  const w = Math.ceil(x.measureText(txt).width) + 22, h = f + 16; cv.width = w; cv.height = h;
  x.font = '700 ' + f + 'px system-ui, sans-serif'; x.fillStyle = bg; const r = h / 2;
  x.beginPath(); x.moveTo(r, 0); x.lineTo(w - r, 0); x.arc(w - r, r, r, -Math.PI / 2, Math.PI / 2); x.lineTo(r, h); x.arc(r, r, r, Math.PI / 2, 1.5 * Math.PI); x.fill();
  x.fillStyle = fg; x.textBaseline = 'middle'; x.textAlign = 'center'; x.fillText(txt, w / 2, h / 2 + 1);
  const tx = new THREE.CanvasTexture(cv); tx.anisotropy = 4;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, depthTest: false, transparent: true, sizeAttenuation: false }));
  const sc = 0.0009 * (k || 1); sp.scale.set(w * sc, h * sc, 1); sp.renderOrder = 13; return sp;
}
function glowTex(col) {
  const key = 'g' + col; if (NODE_TEX[key]) return NODE_TEX[key];
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 31); r.addColorStop(0, '#ffffff'); r.addColorStop(0.3, col + 'ee'); r.addColorStop(1, col + '00');
  g.fillStyle = r; g.beginPath(); g.arc(32, 32, 31, 0, 7); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return (NODE_TEX[key] = t);
}
// Fibre lines: smooth streamlines (tracts) or strands (nerves). Colour = focus colour, or the standard diffusion colour code
// (red left-right, green front-back, blue up-down) mixed in by uDec. A soft light travels along each fibre.
function fiberMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uOp: { value: 0 }, uCol: { value: new THREE.Color('#ffffff') }, uDec: { value: 1 }, uFlow: { value: 1 }, uDark: { value: 0 } },
    vertexShader: `attribute float aT; attribute float aR; attribute vec3 aDir; varying float vT; varying float vR; varying vec3 vDir;
      #include <clipping_planes_pars_vertex>
      void main(){ vT = aT; vR = aR; vDir = aDir; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
      #include <clipping_planes_vertex>
      }`,
    fragmentShader: `uniform float uTime; uniform float uOp; uniform vec3 uCol; uniform float uDec; uniform float uFlow; uniform float uDark; varying float vT; varying float vR; varying vec3 vDir;
      #include <clipping_planes_pars_fragment>
      void main(){
      #include <clipping_planes_fragment>
        vec3 dec = abs(vDir); dec = dec / max(max(dec.r, dec.g), max(dec.b, 0.001));
        dec = mix(dec * 0.82 + 0.06, dec * 0.95 + 0.05, uDark);
        vec3 c = mix(uCol, dec, uDec);
        float p = fract(vT * 2.2 - uTime * 0.18 + vR);
        float h = smoothstep(0.78, 0.97, p) * (1.0 - smoothstep(0.97, 1.0, p)) * uFlow;
        float edge = smoothstep(0.0, 0.06, vT) * smoothstep(0.0, 0.06, 1.0 - vT);
        gl_FragColor = vec4(mix(c, vec3(1.0), h * 0.65), uOp * (0.5 + 0.5 * h) * (0.35 + 0.65 * edge));
      }`,
    transparent: true, depthWrite: false, clipping: true
  });
}
function fiberObject(fe, buf) {
  const q = new Int16Array(buf, fe.po, fe.np * 3), ln = new Uint16Array(buf, fe.lo, fe.nf);
  const n = fe.np, pos = new Float32Array(n * 3), aT = new Float32Array(n), aR = new Float32Array(n), aDir = new Float32Array(n * 3), idx = [];
  for (let i = 0; i < n; i++) { pos[3 * i] = q[3 * i] / 20; pos[3 * i + 1] = q[3 * i + 2] / 20; pos[3 * i + 2] = -q[3 * i + 1] / 20; }
  let o = 0;
  for (let f = 0; f < fe.nf; f++) {
    const L = ln[f], r = Math.random();
    for (let j = 0; j < L; j++) {
      const i = o + j, a = Math.max(o, i - 1), b = Math.min(o + L - 1, i + 1);
      const dx = q[3 * b] - q[3 * a], dy = q[3 * b + 1] - q[3 * a + 1], dz = q[3 * b + 2] - q[3 * a + 2], d = Math.hypot(dx, dy, dz) || 1;
      aDir[3 * i] = dx / d; aDir[3 * i + 1] = dy / d; aDir[3 * i + 2] = dz / d; aT[i] = L > 1 ? j / (L - 1) : 0; aR[i] = r;
      if (j < L - 1) idx.push(i, i + 1);
    }
    o += L;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aT', new THREE.BufferAttribute(aT, 1));
  g.setAttribute('aR', new THREE.BufferAttribute(aR, 1)); g.setAttribute('aDir', new THREE.BufferAttribute(aDir, 3));
  g.setIndex(n > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
  const L = new THREE.LineSegments(g, fiberMaterial()); L.renderOrder = 6; L.frustumCulled = false; L.visible = false; L.userData.kind = fe.kind;
  return L;
}
// v2.9 arteries: separate file, loaded the first time they are shown. Flow coordinate per vertex (mm along the vessel from the
// internal carotid or vertebral artery) drives a soft travelling pulse, so the blood visibly flows from the heart outwards.
let ART = null;
async function loadArteries(m) {
  if (ART) return ART;
  if (!m.arteries) return null;
  ART = { mf: m.arteries, buf: await meshBin('arteries', m.arteries.file, m.arteries.meshes, m.arteries.bytes) }; return ART;
}
function arteryGeometry(me, buf) {
  const g = geometryFor(me, buf), q = new Uint16Array(buf, me.so, me.nv), f = new Float32Array(me.nv);
  for (let i = 0; i < me.nv; i++) f[i] = q[i] / 10;
  g.setAttribute('aFlow', new THREE.BufferAttribute(f, 1)); return g;
}
// v4.4 every mesh is built here, from the light or from the full file, with the values its material needs
function buildGeo(sec, me, buf) {
  let g = me.so !== undefined ? arteryGeometry(me, buf) : geometryFor(me, buf);
  if (sec === 'brain' && !me.lod && PATTERN_OF[me.id] && me.xo === undefined && me.nv < 12000) g = refineGeometry(g, 3);
  if (sec === 'skull' && me.sdo !== undefined) { const a = new Int16Array(buf, me.sdo, me.nv), b = new Uint16Array(buf, me.sto, me.nv), c = new Uint8Array(buf, me.sko, me.nv);
    const A = new Float32Array(me.nv), B = new Float32Array(me.nv), C = new Float32Array(me.nv); for (let i = 0; i < me.nv; i++) { A[i] = a[i] / 100; B[i] = b[i] / 10; C[i] = c[i]; }
    g.setAttribute('aSd', new THREE.BufferAttribute(A, 1)); g.setAttribute('aSt', new THREE.BufferAttribute(B, 1)); g.setAttribute('aSk', new THREE.BufferAttribute(C, 1)); }
  if (sec === 'soft' && me.mo !== undefined) g.setAttribute('aMus', new THREE.BufferAttribute(new Uint8Array(buf.slice(me.mo, me.mo + me.nv * 4)), 4, true));
  if (me.lod) g.lod = me.lod; return g;
}
function skullTint(a, buf) {      // v2.31 baked shading of the skull, jaw and teeth
  const u = new Uint8Array(buf, a.o, a.nv), col = new Float32Array(a.nv * 3), lo = a.id === 'teeth' ? 0.62 : 0.4;   // enamel stays light
  for (let i = 0; i < a.nv; i++) { const v = lo + (1 - lo) * u[i] / 255; col[3 * i] = col[3 * i + 1] = col[3 * i + 2] = v; }
  return new THREE.BufferAttribute(col, 3);
}
const ART_U = { uTime: { value: 0 }, uPulse: { value: 1 } };
function arteryMaterial() {
  const mat = new Phys({ color: '#b3262e', roughness: 0.34, metalness: 0, clearcoat: 0.55, clearcoatRoughness: 0.28, sheen: 0.25, sheenColor: new THREE.Color('#ff9a8a'), transparent: true, opacity: 1 });
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = ART_U.uTime; sh.uniforms.uPulse = ART_U.uPulse;
    sh.vertexShader = 'attribute float aFlow; varying float vFlow;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vFlow = aFlow;');
    sh.fragmentShader = 'uniform float uTime; uniform float uPulse; varying float vFlow;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      // a pulse wave every second, travelling outwards at about 90 mm/s, plus a faint steady glow
      float ph = fract(uTime * 1.0 - vFlow / 90.0);
      float wave = smoothstep(0.0, 0.08, ph) * (1.0 - smoothstep(0.08, 0.42, ph));
      totalEmissiveRadiance += diffuseColor.rgb * (0.10 + 0.55 * wave) * uPulse;`);
  };
  mat.userData.join = true; mat.customProgramCacheKey = () => 'artery-v1';
  return mat;
}
// v2.24 moving particles: blood cells along the arteries (pulsing, outwards) and veins (slow, steady, towards the jugular veins),
// CSF through the ventricles to the subarachnoid space. Paths are the vessel centrelines (with radius) or the CSF flow lines; each
// particle is drawn on the near wall of its vessel, so it reads as moving inside a glassy tube and stays hidden behind the brain.
const BONE_W = new THREE.Color('#fffaf0');
const PART = { bodyart: { c: '#ffd2c9', sp: 95, dens: 0.4, sz: 2.4 }, artery: { c: '#ffd2c9', sp: 34, dens: 0.55, sz: 0.55 }, vein: { c: '#dbe5ff', sp: 9, dens: 0.4, sz: 0.6 }, csf: { c: '#5cc8ff', sp: 5, dens: 0.5, sz: 0.7 },
  hblue: { c: '#3f74e0', sp: 60, dens: 0.6, sz: 2.5, w: 1 }, hred: { c: '#e2382c', sp: 60, dens: 0.6, sz: 2.5, w: 1 } };   // v4.0 blood through the heart: spread over the stream
function particleLines(entries, buf) {
  const lines = [];
  for (const e of entries) {
    const q = new Int16Array(buf, e.po, e.np * 3), ln = new Uint16Array(buf, e.lo, e.nf), rr = e.ro !== undefined ? new Uint8Array(buf, e.ro, e.np) : null;
    let o = 0;
    for (let f = 0; f < e.nf; f++) {
      const L = ln[f], P = new Float32Array(L * 3), R = new Float32Array(L), D = new Float32Array(L);
      for (let j = 0; j < L; j++) {
        const i = o + j; P[3 * j] = q[3 * i] / 20; P[3 * j + 1] = q[3 * i + 2] / 20; P[3 * j + 2] = -q[3 * i + 1] / 20; R[j] = rr ? rr[i] * 0.02 : 0;
        if (j) D[j] = D[j - 1] + Math.hypot(P[3 * j] - P[3 * j - 3], P[3 * j + 1] - P[3 * j - 2], P[3 * j + 2] - P[3 * j - 1]);
      }
      o += L; if (L > 1 && D[L - 1] > 0.8) lines.push({ P, R, D, len: D[L - 1] });
    }
  }
  return lines;
}
const PART_VS = `attribute float aSize; attribute float aA; uniform float uScale; varying float vA;
  void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = max(1.5, aSize * uScale / -mv.z); vA = aA; gl_Position = projectionMatrix * mv; }`;
const PART_FS = `uniform vec3 uCol; uniform float uOp; varying float vA;
  void main(){ vec2 d = gl_PointCoord - 0.5; float r = dot(d, d) * 4.0; if (r > 1.0) discard;
    float core = 1.0 - smoothstep(0.0, 1.0, r); gl_FragColor = vec4(mix(uCol, vec3(1.0), 0.35 * core * core), uOp * vA * (0.35 + 0.65 * core)); }`;
class Particles {
  constructor(lines, kind, cap) {
    const k = PART[kind]; this.kind = kind; this.lines = lines; this.k = k;
    let tot = 0; for (const l of lines) tot += l.len * (kind === 'csf' || k.w ? 1 : Math.min(1.6, 0.35 + l.R[0]));
    const dens = Math.min(k.dens, cap / Math.max(1, tot));
    const L = [], S = [], U = [], V = [], SP = [];
    lines.forEach((l, li) => {
      const w = kind === 'csf' || k.w ? 1 : Math.min(1.6, 0.35 + l.R[0]), n = Math.max(1, Math.round(l.len * w * dens));
      for (let i = 0; i < n; i++) { L.push(li); S.push(Math.random() * l.len); const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * 0.7; U.push(Math.cos(a) * r); V.push(Math.sin(a) * r); SP.push(0.75 + Math.random() * 0.5); }
    });
    this.n = L.length; this.L = Int32Array.from(L); this.S = Float32Array.from(S); this.U = Float32Array.from(U); this.V = Float32Array.from(V); this.SP = Float32Array.from(SP);
    const g = new THREE.BufferGeometry(); this.pos = new Float32Array(this.n * 3); this.size = new Float32Array(this.n); this.a = new Float32Array(this.n);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1)); g.setAttribute('aA', new THREE.BufferAttribute(this.a, 1));
    this.mat = new THREE.ShaderMaterial({ uniforms: { uCol: { value: new THREE.Color(k.c) }, uOp: { value: 0 }, uScale: { value: 400 } }, vertexShader: PART_VS, fragmentShader: PART_FS,
      transparent: true, depthWrite: false, depthTest: kind !== 'csf' && !k.w });
    this.obj = new THREE.Points(g, this.mat); this.obj.frustumCulled = false; this.obj.renderOrder = kind === 'csf' ? 9 : k.w ? 5 : 6; this.obj.visible = false; this.tgt = 0;
  }
  tick(dt, t, cam, scale) {
    const u = this.mat.uniforms; u.uScale.value = scale;
    u.uOp.value += (this.tgt - u.uOp.value) * Math.min(1, dt * 4); this.obj.visible = u.uOp.value > 0.01; if (!this.obj.visible) return;
    // arteries: faster in systole (one beat a second), slower in diastole; veins and CSF steady
    const pulse = this.k.w ? 0.45 + 1.3 * Math.pow(Math.max(0, Math.sin(t * Math.PI * 2 * 0.7)), 2) : this.kind === 'artery' || this.kind === 'bodyart' ? 0.55 + 0.9 * Math.pow(Math.max(0, Math.sin(t * Math.PI * 2)), 2) : 1;
    const cx = cam.x, cy = cam.y, cz = cam.z, k = this.k;
    for (let i = 0; i < this.n; i++) {
      const l = this.lines[this.L[i]], P = l.P, D = l.D;
      let s = this.S[i];
      // smaller vessels carry slower blood; CSF drifts
      const r0 = this.kind === 'csf' ? 1 : Math.max(0.25, l.R[Math.min(l.R.length - 1, Math.floor(s / l.len * (l.R.length - 1)))] || 0.3);
      s += dt * k.sp * this.SP[i] * pulse * (this.kind === 'csf' || k.w ? 1 : Math.min(1.4, 0.35 + 0.6 * r0));
      if (s >= l.len) s -= l.len; this.S[i] = s;
      let j = 1; const nn = D.length; { let lo = 1, hi = nn - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (D[m] < s) lo = m + 1; else hi = m; } j = lo; }
      const f = (s - D[j - 1]) / ((D[j] - D[j - 1]) || 1), a = 3 * (j - 1), b = 3 * j;
      let x = P[a] + (P[b] - P[a]) * f, y = P[a + 1] + (P[b + 1] - P[a + 1]) * f, z = P[a + 2] + (P[b + 2] - P[a + 2]) * f;
      const R = this.kind === 'csf' ? 0 : l.R[j - 1] + (l.R[j] - l.R[j - 1]) * f;
      if (R > 0) { // onto the near wall of the vessel, spread across it
        let tx = P[b] - P[a], ty = P[b + 1] - P[a + 1], tz = P[b + 2] - P[a + 2]; const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
        let vx = cx - x, vy = cy - y, vz = cz - z; const vd = vx * tx + vy * ty + vz * tz; vx -= vd * tx; vy -= vd * ty; vz -= vd * tz;
        const vl = Math.hypot(vx, vy, vz) || 1; vx /= vl; vy /= vl; vz /= vl;
        const sx = ty * vz - tz * vy, sy = tz * vx - tx * vz, sz = tx * vy - ty * vx, w = this.U[i] * R * 0.85, h = R * 1.04;
        x += vx * h + sx * w; y += vy * h + sy * w; z += vz * h + sz * w;
        this.size[i] = Math.min(k.sz, Math.max(0.12, R * 0.55));
      } else if (k.w) { const w = l.W[j - 1] + (l.W[j] - l.W[j - 1]) * f, q = this.SP[i] * 40; x += this.U[i] * w; y += this.V[i] * w; z += Math.sin(q) * w * 0.6; this.size[i] = k.sz;
      } else { x += this.U[i] * 0.8; y += this.V[i] * 0.8; this.size[i] = k.sz; }
      const e = s / l.len; this.a[i] = Math.min(1, e * 12, (1 - e) * 12);
      this.pos[3 * i] = x; this.pos[3 * i + 1] = y; this.pos[3 * i + 2] = z;
    }
    const g = this.obj.geometry; g.attributes.position.needsUpdate = true; g.attributes.aSize.needsUpdate = true; g.attributes.aA.needsUpdate = true;
  }
  dispose() { this.obj.geometry.dispose(); this.mat.dispose(); }
}
// v2.20 veins and dural sinuses: separate file; a slow, steady light drifts towards the jugular veins (venous flow does not pulse)
let VEN = null;
async function loadVeins(m) {
  if (VEN) return VEN;
  if (!m.veins) return null;
  VEN = { mf: m.veins, buf: await meshBin('veins', m.veins.file, m.veins.meshes, m.veins.bytes) }; return VEN;
}
const VEIN_COL = { sinus: '#2e4a86', vein_deep: '#3a5ea8', vein_sup: '#3f63b0', vein_neck: '#2e4a86' };
function veinMaterial(me) {
  const glass = me.id === 'cavernous_sinus';
  const mat = new Phys({ color: VEIN_COL[me.kind] || '#3a5ea8', roughness: 0.36, metalness: 0, clearcoat: 0.55, clearcoatRoughness: 0.3,
    sheen: 0.25, sheenColor: new THREE.Color('#9fb8ff'), transparent: true, opacity: glass ? 0.5 : 1, depthWrite: !glass, side: glass ? THREE.DoubleSide : THREE.FrontSide });
  if (glass) mat.userData.glass = 0.5;
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = ART_U.uTime; sh.uniforms.uPulse = ART_U.uPulse;
    sh.vertexShader = 'attribute float aFlow; varying float vFlow;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vFlow = aFlow;');
    sh.fragmentShader = 'uniform float uTime; uniform float uPulse; varying float vFlow;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      float ph = fract(vFlow / 60.0 - uTime * 0.12);
      float band = smoothstep(0.0, 0.5, ph) * (1.0 - smoothstep(0.5, 1.0, ph));
      totalEmissiveRadiance += diffuseColor.rgb * (0.06 + 0.22 * band) * uPulse;`);
  };
  mat.userData.join = !glass; mat.customProgramCacheKey = () => 'vein-v1';
  return mat;
}
// v2.20 peel mode: layers come off from the outside in (skull, dura with the sinuses, arachnoid, subarachnoid space, pia, cerebral
// hemispheres, deep structures and cerebellum), leaving the brainstem and cranial nerves
// v2.31 the muscles of the scalp, face and neck come off first, so the old steps move down by one (v2.34: no skin or fat layer)
const PEEL_B = { skull: k => k <= 0, dura: k => k <= 1, arachnoid: k => k <= 2, csf: k => k === 3, pia: k => k <= 4, vsup: k => k >= 2 && k <= 5,
  art: k => k >= 2 && k <= 6, cortex: k => k <= 5, deep: k => k <= 6, vdeep: k => k >= 5 && k <= 6, stem: () => true };
const PEEL_ON = { muscle: k => k <= 0, xart: () => true };
for (const c in PEEL_B) PEEL_ON[c] = k => PEEL_B[c](k - 1);
const HEAD_MUS = { m_masseter: 1, m_scm: 1, m_trapezius: 1, m_orbicularis_oculi: 1 };   // skull.bin muscles that join the Muscles layer
const PEEL_DEEP = { 'basal ganglia': 1, subcortical: 1, ventricles: 1, cerebellum: 1 };
// v2.17 long pathways (brain to cord): fibre lines coloured by the side they start on, so each crossing shows as a colour swap
let PTH = null;
async function loadPaths(m) {
  if (PTH) return PTH;
  if (!m.paths) return null;
  PTH = { mf: m.paths, buf: await gzBin(m.paths.file) }; return PTH;
}
export const PATHCOL = { L: '#2f7cf6', R: '#f08c12' };
// v2.31 head layers (galea, muscles of the scalp, face and neck): separate file, loaded with those layers;
// ambient occlusion of the skull baked per vertex (skull_ao.bin, 1 byte per vertex) darkens its hollows
let SFT = null, SAO = null;
async function loadSoft(m) {
  if (SFT) return SFT;
  if (!m.soft) return null;
  SFT = { mf: m.soft, buf: await meshBin('soft', m.soft.file, m.soft.meshes, m.soft.bytes) }; return SFT;
}
async function loadSkullAO(m) {
  if (SAO) return SAO;
  if (!m.soft || !m.soft.ao_file) return null;
  SAO = { list: m.soft.ao, buf: await rawBin(m.soft.ao_file) }; return SAO;
}
const SOFT_COL = { muscle: '#a8443a', fascia: '#e4dfd2', gland: '#dfae7c' };
function softMaterial(me) {
  const k = me.kind, P = o => new Phys(Object.assign({ metalness: 0, transparent: true, opacity: 1 }, o));
  if (k === 'gland') return tissueMaterial(P({ color: SOFT_COL.gland, roughness: 0.55, clearcoat: 0.3, sheen: 0.3, sheenColor: new THREE.Color('#ffd7c8') }), { relief: 0.35, scale: 2.4 });
  const fas = k === 'fascia';
  return tissueMaterial(P({ color: fas ? SOFT_COL.fascia : SOFT_COL.muscle, roughness: fas ? 0.3 : 0.46, clearcoat: fas ? 0.8 : 0.4, clearcoatRoughness: 0.3, sheen: 0.35, sheenColor: new THREE.Color(fas ? '#ffffff' : '#ffb4a4'), side: THREE.DoubleSide }),
    me.mo !== undefined ? { relief: 0.08, scale: 1.6, pattern: 'mus' } : { relief: 0.25, scale: 1.6, tone: '1.0, 0.92, 0.9' });
}
// v2.19: bone of a varnished teaching skull (warm, darker than ivory, not caramel)
const BONE_COL = '#A08765'; // v2.23.1: darker bronze so the ivory nerves stand out against bone
const SKULL_COL = { sclera: '#f3efe6', cornea: '#dfeef5', iris: '#5e4630', pupil: '#0d0d0f', tooth: '#e2d5b8', bone: BONE_COL };
// v2.19 meninges: dura, arachnoid and pia mater, falx and tentorium, arachnoid granulations, CSF flow lines, and the needles of a
// lumbar puncture and an epidural injection; separate file, loaded the first time the Meninges layer is shown
let MEN = null;
async function loadMeninges(m) {
  if (MEN) return MEN;
  if (!m.meninges) return null;
  MEN = { mf: m.meninges, buf: await meshBin('meninges', m.meninges.file, m.meninges.meshes, m.meninges.bytes) }; return MEN;
}
// colour, opacity and draw order of each layer: dura a tough, pearly grey-white sheet; arachnoid a thin, glassy veil; pia a
// delicate film with a pink vascular tint that follows the brain into its sulci
const PEEL_OP = { dura: 0.8, fold: 0.8, arachnoid: 0.62, csf: 0.5, pia: 0.55 }; // in peel mode each top layer reads as a sheet
const MEN_STYLE = { dura: { c: '#cfd3d6', o: 0.5, r: 6 }, fold: { c: '#c9cdd0', o: 0.55, r: 5 }, arachnoid: { c: '#eef3f6', o: 0.22, r: 5 },
  pia: { c: '#e39a94', o: 0.38, r: 4 }, csf: { c: '#6fbfe8', o: 0.32, r: 5 }, granulation: { c: '#efe8da', o: 1, r: 2 }, needle: { c: '#c9ced6', o: 1, r: 2 }, needlehub: { c: '#4a7fd0', o: 1, r: 2 } };
export const CSFCOL = '#38b6ff';
const MEN_MARK = { lumbar_puncture: 'Lumbar puncture: needle tip in the CSF (L3/L4)', epidural_injection: 'Epidural: needle tip outside the dura',
  conus_medullaris: 'Conus medullaris (end of the cord, L1/L2)', dural_sac_end: 'End of the dural sac (S2)', foramen_monro: 'Foramen of Monro',
  aqueduct: 'Cerebral aqueduct', foramen_magendie: 'Foramen of Magendie', foramen_luschka: 'Foramen of Luschka',
  cisterna_magna: 'Cisterna magna', prepontine_cistern: 'Prepontine cistern', interpeduncular_cistern: 'Interpeduncular cistern', chiasmatic_cistern: 'Chiasmatic cistern',
  quadrigeminal_cistern: 'Quadrigeminal cistern', ambient_cistern: 'Ambient cistern', cerebellopontine_angle_cistern: 'Cerebellopontine angle cistern', sylvian_cistern: 'Sylvian cistern' };
const MEN_CIST = new Set(['cisterna_magna', 'prepontine_cistern', 'interpeduncular_cistern', 'chiasmatic_cistern', 'quadrigeminal_cistern', 'ambient_cistern', 'cerebellopontine_angle_cistern', 'sylvian_cistern']);
const MEN_SPINAL = new Set(['lumbar_puncture', 'epidural_injection', 'conus_medullaris', 'dural_sac_end']);
function meningesMaterial(me) {
  const k = me.kind, st = MEN_STYLE[k] || MEN_STYLE.dura;
  if (k === 'needle') return new Phys({ color: st.c, roughness: 0.22, metalness: 1, clearcoat: 0.3, transparent: true, opacity: 1 });
  if (k === 'needlehub') return new Phys({ color: me.id === 'epidural_injection' ? '#e0a23a' : st.c, roughness: 0.3, metalness: 0, clearcoat: 0.8, transparent: true, opacity: 1 });
  const glass = st.o < 1, m = tissueMaterial(new Phys({ color: st.c, roughness: k === 'arachnoid' ? 0.2 : 0.38, metalness: 0,
    clearcoat: k === 'pia' ? 0.2 : 0.6, clearcoatRoughness: 0.25, sheen: 0.4, sheenColor: new THREE.Color(k === 'pia' ? '#ffd0c8' : '#ffffff'),
    transparent: true, opacity: st.o, depthWrite: !glass, side: k === 'fold' || k === 'arachnoid' || k === 'dura' ? THREE.DoubleSide : THREE.FrontSide }),
    { relief: k === 'dura' || k === 'fold' ? 0.12 : 0.05, scale: 0.9 });
  return m;
}
function skullMaterial(me, g) {
  const k = me.kind;
  if (k === 'nerve') return nerveMaterial(me.id, me.dir || 0);
  if (k === 'cornea') { const m = new Phys({ color: SKULL_COL.cornea, roughness: 0.05, metalness: 0, clearcoat: 1, transmission: 0, transparent: true, opacity: 0.28, depthWrite: false }); m.userData.glass = 0.28; return m; }
  if (k === 'iris' || k === 'pupil') return new Phys({ color: SKULL_COL[k], roughness: 0.6, metalness: 0, transparent: true, opacity: 1, side: THREE.DoubleSide });
  if (k === 'sclera') return tissueMaterial(new Phys({ color: SKULL_COL.sclera, roughness: 0.35, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.2, transparent: true, opacity: 1, side: THREE.DoubleSide }), { relief: 0.05, scale: 1.5 });
  // v2.25 organs and muscles shown with the cranial nerve branches
  if (k === 'muscle' && me.id === 'm_orbicularis_oculi') { const m = tissueMaterial(new Phys({ color: '#c0604f', roughness: 0.5, metalness: 0, clearcoat: 0.3, sheen: 0.3, sheenColor: new THREE.Color('#ffb4a4'), transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }), { relief: 0.3, scale: 1.6 }); m.userData.glass = 0.55; return m; }
  if (k === 'muscle') return tissueMaterial(new Phys({ color: '#b4554a', roughness: 0.5, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.35, sheen: 0.35, sheenColor: new THREE.Color('#ffb4a4'), transparent: true, opacity: 1 }), { relief: 0.12, scale: 1.6, tone: '1.0, 0.92, 0.9', pattern: 'limb', axis: longAxis(g) });
  if (k === 'gland') return tissueMaterial(new Phys({ color: '#e3a08a', roughness: 0.55, metalness: 0, clearcoat: 0.3, sheen: 0.3, sheenColor: new THREE.Color('#ffd7c8'), transparent: true, opacity: 1 }), { relief: 0.3, scale: 2.2 });
  if (k === 'organ') return tissueMaterial(new Phys({ color: '#efe1b8', roughness: 0.3, metalness: 0, clearcoat: 0.7, clearcoatRoughness: 0.2, sheen: 0.3, sheenColor: new THREE.Color('#fff6dc'), transparent: true, opacity: 1 }), { relief: 0.08, scale: 3.0 });
  if (k === 'cartilage') return tissueMaterial(new Phys({ color: '#bcd4dd', roughness: 0.32, metalness: 0, clearcoat: 0.5, clearcoatRoughness: 0.25, transparent: true, opacity: 1 }), { relief: 0.1, scale: 1.2 });
  if (k === 'tooth') return tissueMaterial(new Phys({ color: SKULL_COL.tooth, roughness: 0.25, metalness: 0, clearcoat: 0.8, clearcoatRoughness: 0.15, transparent: true, opacity: 1 }), { relief: 0.05, scale: 2.0 });
  return boneMaterial(me.sdo !== undefined);
}
// v3.1 organs with real shapes: heart, lungs, abdominal organs (their own file, loaded when first shown)
let ORG = null;
async function loadOrgans(m) {
  if (ORG) return ORG;
  if (!m.organs) return null;
  ORG = { mf: m.organs, buf: await meshBin('organs', m.organs.file, m.organs.meshes, m.organs.bytes) }; return ORG;
}
// colour, gloss (clear coat), relief and surface pattern of each tissue; pulmonary arteries carry blood poor in oxygen (blue in every atlas)
const ORGAN_MAT = {
  myo: ['#9c3f34', 0.75, 0.16, 'myo'], atrium: ['#ab5548', 0.7, 0.18, 'myo'], cor: ['#cf3a2c', 0.6, 0.08, ''], cvein: ['#3f5384', 0.6, 0.08, ''],
  pa: ['#6f86bd', 0.55, 0.12, 'wall'], pv: ['#c0493f', 0.55, 0.12, 'wall'], vc: ['#46639f', 0.55, 0.12, 'wall'],
  lung: ['#d99c94', 0.4, 0.16, 'lung'], airway: ['#e6d8c3', 0.45, 0.12, 'wall'], oeso: ['#c07f70', 0.6, 0.2, 'gut'], stomach: ['#d6957f', 0.75, 0.16, 'gut'],
  liver: ['#7c3123', 0.9, 0.1, 'liver'], gall: ['#5c7a3a', 0.85, 0.1, 'gut'], pancreas: ['#dba582', 0.5, 0.2, 'lob'], spleen: ['#68283a', 0.85, 0.12, 'liver'],
  adrenal: ['#d6a648', 0.4, 0.25, 'lob'], gland: ['#c98f78', 0.6, 0.1, 'lob'], thyroid: ['#a5433a', 0.7, 0.16, 'lob'], parath: ['#dba03c', 0.6, 0.05, ''], thymus: ['#d9a79b', 0.45, 0.22, 'lob'], testis: ['#dcc3b0', 0.75, 0.06, 'wall'], prost: ['#b9705d', 0.6, 0.12, 'lob'], saliv: ['#dda877', 0.45, 0.26, 'lob'], duct: ['#f0dcae', 0.6, 0.02, ''],
  kidney: ['#97443a', 0.9, 0.08, 'liver'], smallb: ['#dc9b8a', 0.8, 0.14, 'gut'], largeb: ['#cb9479', 0.7, 0.16, 'gut'],
  bladder: ['#d3a093', 0.7, 0.14, 'gut'], ureter: ['#e2b9a4', 0.6, 0.08, 'wall'], semves: ['#cf9a86', 0.6, 0.16, 'lob'], defer: ['#e6d3bd', 0.6, 0.06, 'wall'],
  lens: ['#f1e6c4', 1, 0, ''], vitreous: ['#cfe3ea', 1, 0, ''], retina: ['#d98a5e', 0.6, 0.03, ''], choroid: ['#7d2f25', 0.5, 0.06, ''], ciliary: ['#5a3427', 0.5, 0.06, ''], diaphragm: ['#a4483c', 0.45, 0.2, 'sheet'],
  valve: ['#e6cfae', 0.7, 0.06, 'wall'], papil: ['#a84a3e', 0.7, 0.14, 'myo'], cord: ['#efe4cf', 0.6, 0.02, ''], cond: ['#e8b21c', 0.5, 0.02, ''], bile: ['#4c8c3c', 0.8, 0.06, ''],
  uterus: ['#c98379', 0.7, 0.12, 'myo'], cervix: ['#dba79c', 0.75, 0.05, 'wall'], tube: ['#d99a90', 0.7, 0.08, 'wall'], ovary: ['#e8d3c4', 0.6, 0.05, ''], mamma: ['#e0ab80', 0.4, 0.1, 'lob'], nerve: ['#eed58a', 0.5, 0.04, 'wall'], fat: ['#ecc873', 0.45, 0.12, 'lob'], nipple: ['#c98a7c', 0.4, 0.1, ''], fbone: ['#d9c49c', 0.25, 0.1, ''],
  liga: ['#f4f0e8', 0.55, 0.05, 'wall'], menis: ['#f0e4d2', 0.6, 0.04, ''], hyal: ['#a9cfe0', 0.85, 0.02, ''],
  cortex: ['#a5564b', 0.6, 0.14, 'liver'], column: ['#b5705f', 0.6, 0.14, 'liver'], pyramid: ['#7d2f36', 0.6, 0.16, 'liver'], papilla: ['#d8a08c', 0.6, 0.1, ''], pelvis: ['#ead9ae', 0.6, 0.08, 'wall'] };
// v4.0 cut parts: the inside of a wall that is closed on both sides is drawn as a flat cut face
const CAP = { value: 0 }, CAPPED = { liga: '0.80, 0.74, 0.60', menis: '0.70, 0.69, 0.62', hyal: '0.56, 0.72, 0.80', fat: '0.86, 0.66, 0.30', uterus: '0.55, 0.24, 0.20', cervix: '0.68, 0.38, 0.33', bladder: '0.62, 0.33, 0.27', largeb: '0.58, 0.30, 0.22', fbone: '0.72, 0.60, 0.44', myo: '0.36, 0.085, 0.065', atrium: '0.42, 0.13, 0.10', papil: '0.36, 0.085, 0.065', cortex: '0.40, 0.12, 0.09', column: '0.46, 0.17, 0.13', pyramid: '0.22, 0.035, 0.045', papilla: '0.66, 0.34, 0.26', pancreas: '0.72, 0.42, 0.24', valve: '0.75, 0.55, 0.36', lens: '0.86, 0.78, 0.56', retina: '0.66, 0.30, 0.15', choroid: '0.22, 0.035, 0.025', ciliary: '0.13, 0.05, 0.03' };
const HEARTY = { heart: 1, heart_valves: 1, papillary_muscles: 1, conduction_system: 1 };
const COND_U = { uT: { value: -1 } };   // milliseconds since the sinus node fired, slowed down
const HEART_BEAT = { uBeat: { value: 0 } };
function organMaterial(me) {
  const q = ORGAN_MAT[me.mat] || ORGAN_MAT.liver;
  const mat = tissueMaterial(new Phys({ color: q[0], roughness: 0.46, metalness: 0, clearcoat: q[1], clearcoatRoughness: 0.28, sheen: 0.3, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ffc9b8'),
    transparent: true, opacity: 1, vertexColors: true, side: THREE.DoubleSide }), { relief: q[2], scale: 0.7, pattern: q[3], organ: true, beat: !!HEARTY[me.id], cap: me.id === 'kidney' || me.id === 'pancreas' ? null : CAPPED[me.mat], inner: me.sto !== undefined, cond: me.mat === 'cond', nofat: me.sko === undefined });
  mat.userData.col = q[0]; return mat;
}
function longAxis(g) {
  const P = g.attributes.position, n = P.count, c = [0, 0, 0], C = [0, 0, 0, 0, 0, 0]; for (let i = 0; i < n; i++) { c[0] += P.getX(i) / n; c[1] += P.getY(i) / n; c[2] += P.getZ(i) / n; }
  for (let i = 0; i < n; i += 3) { const x = P.getX(i) - c[0], y = P.getY(i) - c[1], z = P.getZ(i) - c[2]; C[0] += x * x; C[1] += x * y; C[2] += x * z; C[3] += y * y; C[4] += y * z; C[5] += z * z; }
  let a = [0.3, 1, 0.2]; for (let k = 0; k < 40; k++) { const b = [C[0] * a[0] + C[1] * a[1] + C[2] * a[2], C[1] * a[0] + C[3] * a[1] + C[4] * a[2], C[2] * a[0] + C[4] * a[1] + C[5] * a[2]], l = Math.hypot(...b) || 1; a = b.map(v => v / l); }
  return a;
}
// v4.0 muscles of the trunk and limbs: fibres run along the long axis of the muscle, white tendons at the ends
// every muscle a slightly different red, as in a real dissection, so that neighbours can be told apart
const muscleCol = n => { let h = 7; for (const c of n || '') h = (h * 31 + c.charCodeAt(0)) % 997; const a = h / 997, b = (h * 7 % 997) / 997; return '#' + new THREE.Color('#8e3029').offsetHSL((a - 0.75) * 0.012, (b - 0.6) * 0.1, (a * 0.4 + b * 0.6 - 0.5) * 0.08).getHexString(); };
function muscleMaterial(me, g) {
  const col = muscleCol(me.bn), mat = tissueMaterial(new Phys({ color: col, roughness: 0.5, metalness: 0, clearcoat: 0.4, clearcoatRoughness: 0.34, sheen: 0.35, sheenColor: new THREE.Color('#ffb4a4'), transparent: true, opacity: 1, vertexColors: true, side: THREE.DoubleSide }),
    { relief: 0.1, scale: 0.8, pattern: 'limb', organ: true, axis: longAxis(g) }); mat.userData.col = col; return mat;
}
function spineMaterial(me) {
  const k = me.kind;
  if (k === 'organ') return organMaterial(me);
  if (k === 'artery') return arteryMaterial();
  if (k.indexOf('root') === 0 || k === 'nerve' || k === 'plexus' || k === 'ramus') return nerveMaterial(me.id, me.dir || 0);
  if (k === 'cartilage') return tissueMaterial(new Phys({ color: '#bcd4dd', roughness: 0.32, metalness: 0, clearcoat: 0.5, clearcoatRoughness: 0.25, transparent: true, opacity: 1 }), { relief: 0.1, scale: 1.2 });
  if (k === 'muscle') { const m = tissueMaterial(new Phys({ color: '#b5584a', roughness: 0.5, metalness: 0, clearcoat: 0.3, sheen: 0.3, sheenColor: new THREE.Color('#ffb0a0'), transparent: true, opacity: 0.4, depthWrite: false }), { relief: 0.25, scale: 1.6, tone: '1.0, 0.92, 0.9' }); m.userData.glass = 0.4; return m; }
  if (k === 'bone') return boneMaterial(false);
  if (k === 'disc') return tissueMaterial(new Phys({ color: '#c9dbe2', roughness: 0.38, metalness: 0, clearcoat: 0.45, clearcoatRoughness: 0.3, sheen: 0.3, sheenColor: new THREE.Color('#f2fbff'), transparent: true, opacity: 1 }), { relief: 0.12, scale: 1.4 });
  if (k === 'dura') { const m = new Phys({ color: '#cbd8e2', roughness: 0.35, metalness: 0, clearcoat: 0.5, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }); m.userData.glass = 0.22; return m; }
  return tissueMaterial(new Phys({ color: '#e9dfd0', roughness: 0.55, metalness: 0, clearcoat: 0.25, clearcoatRoughness: 0.45, sheen: 0.25, sheenRoughness: 0.5, sheenColor: new THREE.Color('#fff4ea'), transparent: true, opacity: 1 }), { relief: 0.14, scale: 0.7, tone: '0.95, 0.92, 0.88' });
}
// v2.19 prepared bone: the warm grey-ivory of a cleaned, varnished study skull (satin clear coat), fine porosity and soft
// mottling; on the skull the sutures are drawn from baked per-vertex data (signed distance to the suture line and position along
// it), serrated like real sutures: deeply interdigitated (sagittal, lambdoid), moderately (coronal), nearly straight (squamous, face)
function boneMaterial(sut) {
  const mat = new Phys({ color: BONE_COL, roughness: 0.52, metalness: 0, clearcoat: 0.5, clearcoatRoughness: 0.32, sheen: 0.12, sheenColor: new THREE.Color('#fff4e0'), transparent: true, opacity: 1 });
  mat.userData.selAmp = { value: 0 }; mat.userData.bone = true;
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = TS_U.uTime; sh.uniforms.uSel = mat.userData.selAmp;
    sh.vertexShader = 'varying vec3 vPosO;' + (sut ? ' attribute float aSd; attribute float aSt; attribute float aSk; varying float vSd; varying float vSt; varying float vSk;' : '') + '\n' +
      sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vPosO = position;' + (sut ? ' vSd = aSd; vSt = aSt; vSk = aSk;' : ''));
    sh.fragmentShader = 'uniform float uTime; uniform float uSel; varying vec3 vPosO;' + (sut ? ' varying float vSd; varying float vSt; varying float vSk;' : '') + '\n' + sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + GLSL_NOISE)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float bm = nuVN(vPosO * 0.18) * 0.55 + nuVN(vPosO * 0.7) * 0.3 + nuVN(vPosO * 2.6) * 0.15;
      float pore = smoothstep(0.62, 0.9, nuVN(vPosO * 4.2)) * (1.0 - smoothstep(0.0, 1.5, fwidth(vPosO.x * 4.2)));
      diffuseColor.rgb *= (0.9 + 0.16 * bm) * (1.0 - 0.18 * pore);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.93, 0.9, 0.86), smoothstep(0.55, 0.85, nuVN(vPosO * 0.09)) * 0.6);
      float bH = 0.6 * bm - 0.4 * pore;` + (sut ? `
      // sutures: kinds 0 sagittal, 1 lambdoid, 2 coronal, 3 squamous, 4 face, 5 minor
      int k = int(vSk + 0.5);
      float amp = k == 0 ? 2.2 : k == 1 ? 2.6 : k == 2 ? 1.4 : k == 3 ? 0.35 : k == 4 ? 0.25 : 0.8;
      float lam = k == 3 ? 9.0 : k == 4 ? 6.0 : 3.6;
      float sr = sin(vSt * 6.2831853 / lam) * 0.62 + sin(vSt * 6.2831853 / (lam * 0.41) + 1.7) * 0.28 + (nuVN(vec3(vSt * 0.9, vSk, 0.0)) - 0.5) * 0.5;
      float dz = abs(vSd - amp * sr), fw = max(fwidth(vSd), 0.02);
      // no line where the nearest suture changes between vertices (kind not constant, or the signed distance jumps)
      float jump = fwidth(vSd) / max(length(fwidth(vPosO)), 1e-4);
      float ok = (1.0 - smoothstep(0.02, 0.08, abs(vSk - floor(vSk + 0.5)))) * (1.0 - smoothstep(1.8, 3.0, jump));
      float line = (1.0 - smoothstep(0.12, 0.12 + 1.6 * fw + 0.18, dz)) * step(abs(vSd), 6.5) * ok;
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.42, 0.36, 0.3), line * 0.9);
      bH -= line * 1.4;` : ''))
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      normal = nuBump(normal, bH, 0.35);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += diffuseColor.rgb * uSel * (0.14 + 0.1 * sin(uTime * 2.2));`);
  };
  mat.userData.join = true; mat.customProgramCacheKey = () => 'bone-v2-' + (sut ? 's' : 'p');
  return mat;
}
// v2.10 tissue look for every structure mesh (not arteries or nerves): a fine procedural micro-relief (bump from 3D noise in
// millimetres), a slight colour mottling, a soft rim light (tissue looks a little translucent at grazing angles), and a gentle
// breathing glow on the selected structure. Purely visual: it does not change any shape.
const TS_U = { uTime: { value: 0 } };
const GLSL_NOISE = `
float nuH3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float nuVN(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(nuH3(i), nuH3(i + vec3(1,0,0)), f.x), mix(nuH3(i + vec3(0,1,0)), nuH3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(nuH3(i + vec3(0,0,1)), nuH3(i + vec3(1,0,1)), f.x), mix(nuH3(i + vec3(0,1,1)), nuH3(i + vec3(1,1,1)), f.x), f.y), f.z); }
vec3 nuBump(vec3 n, float h, float k){ vec3 p = -vViewPosition; vec3 sx = dFdx(p), sy = dFdy(p); float hx = dFdx(h), hy = dFdy(h);
  vec3 r1 = cross(sy, n), r2 = cross(n, sx); float det = dot(sx, r1); vec3 g = sign(det) * (hx * r1 + hy * r2);
  return normalize(abs(det) * n - g * k); }`;
// v2.16 surface detail that the 0.5 mm template cannot resolve, drawn procedurally (purely visual, shapes unchanged; coordinates
// in mm, three.js axes: x right, y up, z = -anterior). pH is 1 on a ridge and 0 in a groove; lines fade out where they would
// be finer than a pixel.
//  folia: cerebellar folia, about 1.8 mm apart, running from side to side, as arcs around the fourth ventricle in the sagittal
//         plane, with deeper fissures between lobules every ~8 folia;
//  pons:  transverse pontine fibres across the basilar pons;
//  stria: longitudinal fibre bundles of the cerebral peduncles, pyramids and medulla.
const PATTERN = {
  folia: { k: '0.6', code: `
      // fissures radiate from the centre (arbor vitae): the angle around the fourth ventricle in the sagittal plane sets
      // the phase, so ridges run from side to side and bend gently forward on the hemispheres
      vec2 fq = vec2(vPosO.z - 46.0, vPosO.y + 30.0);
      float fa = atan(fq.y, fq.x) + 0.00045 * vPosO.x * vPosO.x;
      float fph = fa * 34.0 / 2.3 + 0.55 * nuVN(vPosO * 0.25) + 0.25 * nuVN(vPosO * 0.8), fw = fwidth(fph);
      float ff = fract(fph), crest = smoothstep(0.0, 0.3, ff) * smoothstep(1.0, 0.62, ff);
      float lob = fract(fph / 7.0 + 0.3 * nuVN(vPosO * 0.12)), fis = smoothstep(0.0, 0.06, lob) * smoothstep(1.0, 0.94, lob);
      float pH = mix(crest, 0.65, clamp((fw - 0.14) * 4.0, 0.0, 1.0)) * mix(0.45, 1.0, fis);
      diffuseColor.rgb *= mix(0.74, 1.0, pH);` },
  pons: { k: '0.22', code: `
      float pph = (vPosO.y + 1.4 * nuVN(vPosO * 0.3) + 0.5 * nuVN(vPosO * 1.1) + 0.25 * vPosO.x * vPosO.x / 40.0) / 1.7, pw = fwidth(pph);
      float pf = fract(pph);
      float pH = mix(smoothstep(0.0, 0.3, pf) * smoothstep(1.0, 0.6, pf), 0.6, clamp((pw - 0.2) * 3.0, 0.0, 1.0));
      diffuseColor.rgb *= mix(0.93, 1.01, pH);` },
  stria: { k: '0.32', code: `
      float sa = atan(vPosO.x, -vPosO.z - 38.0);
      float sph = sa * 26.0 / 3.14159 + 0.8 * nuVN(vPosO * vec3(0.4, 0.08, 0.4)), sw = fwidth(sph);
      float sf = fract(sph);
      float pH = mix(smoothstep(0.0, 0.35, sf) * smoothstep(1.0, 0.55, sf), 0.6, clamp((sw - 0.2) * 3.0, 0.0, 1.0));
      diffuseColor.rgb *= mix(0.9, 1.02, pH);` }
};
// v2.31 head layers: muscle fibre bundles running along the muscle
// (aMus: position along the fibres, across the muscle, attachment weight) that turn into white tendon at origin and insertion
PATTERN.mus = { k: '0.3', code: `
      float fg = vMus.y * 36.0 + 0.9 * nuVN(vPosO * vec3(0.5)) + 0.3 * nuVN(vPosO * 2.0), fgw = fwidth(fg);
      float fb = fract(fg), str = mix(smoothstep(0.0, 0.3, fb) * smoothstep(1.0, 0.65, fb), 0.6, clamp((fgw - 0.25) * 3.0, 0.0, 1.0));
      float ten = smoothstep(0.3, 0.85, vMus.z);
      diffuseColor.rgb *= mix(0.76, 1.05, str);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.87, 0.8) * (0.93 + 0.07 * str), ten * 0.92);
      float pH = str * (1.0 - 0.6 * ten);` };
// v3.1 organ surfaces. nuCell: distance to the nearest and second nearest cell centre (lobules); nuVes: fine branching surface vessels
const GLSL_ORGAN = `
vec2 nuCell(vec3 x){ vec3 i = floor(x), f = fract(x); float a = 9.0, b = 9.0;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int w = -1; w <= 1; w++) { vec3 g = vec3(float(w), float(y), float(z)), c = i + g;
    vec3 r = g + vec3(nuH3(c), nuH3(c + 17.3), nuH3(c + 41.7)) * 0.85 - f; float d = dot(r, r); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
  return sqrt(vec2(a, b)); }
float nuVes(vec3 p, float w){ vec3 q = p + 2.2 * vec3(nuVN(p * 0.35), nuVN(p * 0.35 + 9.0), nuVN(p * 0.35 + 23.0)); float r = abs(nuVN(q) - 0.5), fw = fwidth(r) + 1e-4;
  return 1.0 - smoothstep(w, w + 1.5 * fw + 0.02, r); }`;
PATTERN.myo = { k: '0.22', code: `
      // muscle bundles run obliquely round the ventricles; yellow fat lies along the coronary vessels in the grooves
      vec3 mq = vec3(dot(vPosO, vec3(0.62, 0.62, 0.48)), dot(vPosO, vec3(-0.70, 0.71, 0.0)), dot(vPosO, vec3(-0.34, -0.33, 0.88)));
      float mf = nuVN(mq * vec3(0.10, 1.7, 1.7)) * 0.6 + nuVN(mq * vec3(0.22, 3.6, 3.6)) * 0.4, mfw = smoothstep(1.6, 0.5, fwidth(mq.y) * 3.6);
      mf = mix(0.5, mf, mfw);
      float fn = nuVN(vPosO * 0.22) * 0.6 + nuVN(vPosO * 0.75) * 0.4, fat = smoothstep(0.30, 0.78, vFat * 0.86 + (fn - 0.5) * 0.55);
      float fb = nuVN(vPosO * 1.5) * 0.6 + nuVN(vPosO * 3.1) * 0.4;
      float ves = nuVes(vPosO * 0.17, 0.006) * (1.0 - fat) * 0.35;
      diffuseColor.rgb *= 0.80 + 0.36 * mf;
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.72, 0.42, 0.45), ves);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.78, 0.50, 0.19) * (0.80 + 0.30 * fb), fat * 0.86);
      float pH = mix(mf * 0.8, 1.2 + 0.9 * fb, fat);` };
PATTERN.limb = { k: '0.24', code: `
      float al = dot(vPosO, uAx); vec3 lq = vPosO - uAx * al, lw = vec3(nuVN(vPosO * 0.05), nuVN(vPosO * 0.05 + 7.0), nuVN(vPosO * 0.05 + 19.0)) * 5.0;
      vec3 fq = (lq + lw) * 1.15 + uAx * al * 0.045; float lfw = smoothstep(1.3, 0.35, length(fwidth(fq))), lf2 = smoothstep(1.3, 0.35, length(fwidth(fq)) * 0.24);
      // fine fibres close up, bundles of fibres from farther away
      float fbm = mix(mix(0.5, nuVN(fq * 0.24 + 31.0) * 0.7 + nuVN(fq * 0.5) * 0.3, lf2), nuVN(fq) * 0.6 + nuVN(fq * 2.3) * 0.4, lfw * 0.75), ten = smoothstep(0.35, 0.9, vFat);
      diffuseColor.rgb *= 0.76 + 0.46 * fbm;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80, 0.75, 0.66) * (0.90 + 0.16 * fbm), ten * 0.92);
      float pH = fbm * (1.0 - 0.5 * ten);` };
PATTERN.lung = { k: '0.16', code: `
      // lobules: small polygons outlined by thin dark septa
      vec2 lc = nuCell(vPosO * 0.15 + 0.9 * vec3(nuVN(vPosO * 0.11), nuVN(vPosO * 0.11 + 7.0), nuVN(vPosO * 0.11 + 19.0))); float ld = lc.y - lc.x, lw = fwidth(ld);
      float sept = (1.0 - smoothstep(0.03, 0.09 + lw, ld)) * smoothstep(0.55, 0.15, lw);
      float air = nuVN(vPosO * 1.7) * 0.5 + nuVN(vPosO * 3.4) * 0.5, blot = nuVN(vPosO * 0.06);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.60, 0.33, 0.33), smoothstep(0.40, 0.85, blot) * 0.55);
      diffuseColor.rgb *= 0.90 + 0.18 * air; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.55, 0.45, 0.50), sept * (0.10 + 0.38 * nuVN(vPosO * 0.13)));
      float pH = 0.35 * air - 0.45 * sept;` };
PATTERN.liver = { k: '0.10', code: `
      float lg = nuVN(vPosO * 1.6) * 0.5 + nuVN(vPosO * 3.4) * 0.5, lm = nuVN(vPosO * 0.09) * 0.6 + nuVN(vPosO * 0.24) * 0.4, lf = smoothstep(1.4, 0.5, fwidth(vPosO.x) * 3.0);
      diffuseColor.rgb *= (0.82 + 0.34 * lm) * mix(1.0, 0.90 + 0.20 * lg, lf);
      float pH = 0.5 * lg * lf;` };
PATTERN.lob = { k: '0.2', code: `
      vec2 pc = nuCell(vPosO * 0.42 + 0.8 * vec3(nuVN(vPosO * 0.3), nuVN(vPosO * 0.3 + 7.0), nuVN(vPosO * 0.3 + 19.0))); float pd = pc.y - pc.x, pw = smoothstep(0.7, 0.2, fwidth(pd));
      float pH = mix(0.6, smoothstep(0.0, 0.35, pd), pw);
      diffuseColor.rgb *= 0.88 + 0.11 * pH + 0.10 * nuVN(vPosO * 0.25);` };
PATTERN.gut = { k: '0.10', code: `
      // smooth, moist serosa with fine vessels under it
      float gv = max(nuVes(vPosO * 0.16, 0.012), 0.6 * nuVes(vPosO * 0.42 + 5.0, 0.012)) * smoothstep(1.2, 0.3, fwidth(vPosO.x)), gm = nuVN(vPosO * 0.12);
      diffuseColor.rgb *= 0.88 + 0.22 * gm;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.17, 0.14), gv * 0.42);
      float pH = 0.5 * gv + 0.4 * nuVN(vPosO * 1.4);` };
PATTERN.wall = { k: '0.08', code: `
      float wn = nuVN(vPosO * 0.35) * 0.6 + nuVN(vPosO * 1.3) * 0.4; diffuseColor.rgb *= 0.88 + 0.22 * wn; float pH = wn;` };
PATTERN.sheet = { k: '0.25', code: `
      // muscle fibres run from the rim to the central tendon
      float da = atan(vPosO.x, -vPosO.z + 5.0) * 60.0 + 1.2 * nuVN(vPosO * 0.3), dw = fwidth(da), dfb = fract(da);
      float pH = mix(smoothstep(0.0, 0.3, dfb) * smoothstep(1.0, 0.6, dfb), 0.6, clamp((dw - 0.25) * 3.0, 0.0, 1.0));
      float ten = smoothstep(58.0, 34.0, length(vec2(vPosO.x * 0.8, vPosO.z + 8.0))) * smoothstep(-372.0, -352.0, vPosO.y);
      diffuseColor.rgb *= mix(0.80, 1.06, pH); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.78, 0.70), ten * 0.8);` };
const PATTERN_OF = { cerebellum: 'folia', vermis: 'folia', pons: 'pons', midbrain: 'stria', medulla: 'stria' };
// v2.16 one midpoint subdivision + Taubin smoothing for the small brainstem meshes (removes the faceted silhouette)
function refineGeometry(g, iters) {
  const P = g.attributes.position.array, C = g.attributes.color ? g.attributes.color.array : null, I = g.index.array;
  const nv = P.length / 3, emap = new Map(), pos = Array.from(P), col = C ? Array.from(C) : null, F = [];
  const mid = (a, b) => { const k = a < b ? a * nv + b : b * nv + a; let m = emap.get(k); if (m !== undefined) return m;
    m = pos.length / 3; for (let j = 0; j < 3; j++) pos.push((pos[3 * a + j] + pos[3 * b + j]) / 2);
    if (col) for (let j = 0; j < 3; j++) col.push((col[3 * a + j] + col[3 * b + j]) / 2); emap.set(k, m); return m; };
  for (let i = 0; i < I.length; i += 3) { const a = I[i], b = I[i + 1], c = I[i + 2], ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
    F.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca); }
  const n = pos.length / 3, nb = Array.from({ length: n }, () => new Set());
  for (let i = 0; i < F.length; i += 3) { const a = F[i], b = F[i + 1], c = F[i + 2]; nb[a].add(b).add(c); nb[b].add(a).add(c); nb[c].add(a).add(b); }
  let v = Float32Array.from(pos);
  for (let it = 0; it < (iters || 4); it++) for (const lam of [0.5, -0.53]) {
    const w = new Float32Array(v.length);
    for (let i = 0; i < n; i++) { let sx = 0, sy = 0, sz = 0; for (const j of nb[i]) { sx += v[3 * j]; sy += v[3 * j + 1]; sz += v[3 * j + 2]; }
      const k = nb[i].size || 1; w[3 * i] = v[3 * i] + lam * (sx / k - v[3 * i]); w[3 * i + 1] = v[3 * i + 1] + lam * (sy / k - v[3 * i + 1]); w[3 * i + 2] = v[3 * i + 2] + lam * (sz / k - v[3 * i + 2]); }
    v = w; }
  const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.BufferAttribute(v, 3));
  if (col) h.setAttribute('color', new THREE.BufferAttribute(Float32Array.from(col), 3));
  h.setIndex(n > 65535 ? new THREE.Uint32BufferAttribute(F, 1) : new THREE.Uint16BufferAttribute(F, 1)); h.computeVertexNormals();
  return h;
}
function tissueMaterial(mat, opts) {
  const o = opts || {}, relief = o.relief == null ? 0.5 : o.relief, scale = o.scale || 1;
  mat.userData.selAmp = { value: 0 };
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = TS_U.uTime; sh.uniforms.uSel = mat.userData.selAmp;
    const mu = o.pattern === 'mus', org = !!o.organ, fat = org && (o.pattern === 'myo' || o.pattern === 'limb') && !o.nofat, inn = !!o.inner, cap = o.cap, lim = !!o.axis, cond = !!o.cond;
    if (cap) sh.uniforms.uCap = CAP; if (lim) sh.uniforms.uAx = { value: new THREE.Vector3(...o.axis) }; if (cond) sh.uniforms.uT = COND_U.uT;
    if (o.beat) sh.uniforms.uBeat = HEART_BEAT.uBeat;
    sh.vertexShader = (mu ? 'attribute vec4 aMus; varying vec3 vMus;\n' : '') + (fat ? 'attribute float aFat; varying float vFat;\n' : '') + (inn ? 'attribute float aInner; varying float vInner;\n' : '') + (cond ? 'attribute float aFlow; varying float vFlow;\n' : '') + (o.beat ? 'uniform float uBeat;\n' : '') + 'varying vec3 vPosO;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vPosO = position;' + (mu ? ' vMus = aMus.xyz;' : '') + (fat ? ' vFat = aFat;' : '') + (inn ? ' vInner = aInner;' : '') + (cond ? ' vFlow = aFlow;' : '')
      // heartbeat: the ventricles draw in towards their long axis, the base stays with the great vessels
      + (o.beat ? ' { vec3 hc = vec3(-18.0, -316.0, -16.0); vec3 ax = normalize(vec3(-0.66, -0.55, -0.51)); float hs = dot(position - hc, ax), hw = smoothstep(-22.0, 18.0, hs); vec3 hp = hc + ax * hs; transformed += ((hp - position) * 0.075 - ax * 2.2) * hw * uBeat; }' : ''));
    sh.fragmentShader = (mu ? 'varying vec3 vMus;\n' : '') + (fat ? 'varying float vFat;\n' : org && o.pattern === 'myo' || o.pattern === 'limb' ? 'const float vFat = 0.0;\n' : '') + (inn ? 'varying float vInner;\n' : '') + (cap ? 'uniform float uCap;\n' : '') + (lim ? 'uniform vec3 uAx;\n' : '') + (cond ? 'varying float vFlow; uniform float uT;\n' : '') + 'uniform float uTime; uniform float uSel; varying vec3 vPosO;\n' + sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + GLSL_NOISE + (org ? GLSL_ORGAN : ''))
      .replace('#include <color_fragment>', `${org ? 'float oao = clamp(vColor.r, 0.0, 1.0); diffuseColor.rgb *= mix(vec3(0.30, 0.17, 0.16), vec3(1.0), smoothstep(0.05, 0.80, oao));' : '#include <color_fragment>'}
      float tH = nuVN(vPosO * ${(0.55 * scale).toFixed(3)}) * 0.62 + nuVN(vPosO * ${(1.9 * scale).toFixed(3)}) * 0.38;
      diffuseColor.rgb *= (0.95 + 0.09 * tH) * vec3(${o.tone || '1.0, 1.0, 1.0'});${PATTERN[o.pattern] ? PATTERN[o.pattern].code : ''}${inn ? '\n      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.27, 0.22) * (0.84 + 0.30 * tH) * mix(vec3(0.45, 0.30, 0.30), vec3(1.0), smoothstep(0.1, 0.85, oao)), vInner * 0.82);' : ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      normal = nuBump(normal, tH, ${relief.toFixed(3)});${PATTERN[o.pattern] ? '\n      normal = nuBump(normal, pH, ' + PATTERN[o.pattern].k + ');' : ''}`)
      // v4.9 a film of moisture: the gloss follows the fine relief and is uneven, so tissue no longer looks like varnished plastic
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = clamp(roughnessFactor + 0.22 * (nuVN(vPosO * 0.8) - 0.45), 0.2, 1.0);')
      .replace('#include <clearcoat_normal_fragment_maps>', '#include <clearcoat_normal_fragment_maps>\n clearcoatNormal = normalize(mix(clearcoatNormal, normal, 0.7));')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n { float wt = nuVN(vPosO * 0.21) * 0.6 + nuVN(vPosO * 0.9) * 0.4; material.clearcoatRoughness = clamp(material.clearcoatRoughness + 0.24 * wt, 0.0, 1.0); material.clearcoat *= 0.55 + 0.6 * wt; }')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float rim = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 2.6);
      totalEmissiveRadiance += diffuseColor.rgb * rim * 0.16;
      totalEmissiveRadiance += diffuseColor.rgb * uSel * (0.16 + 0.12 * sin(uTime * 2.2));${cond ? `
      { float ag = uT - vFlow; float wv = uT < 0.0 ? 0.0 : smoothstep(-6.0, 0.0, ag) * exp(-max(ag, 0.0) / 38.0); totalEmissiveRadiance += mix(vec3(0.10, 0.06, 0.0), vec3(1.0, 0.92, 0.45) * 1.6, wv); }` : ''}`);
    if (cap) sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `if (uCap > 0.5 && !gl_FrontFacing) { float cn = nuVN(vPosO * 0.9) * 0.5 + nuVN(vPosO * vec3(2.6, 2.6, 2.6)) * 0.5; outgoingLight = vec3(${cap}) * (0.82 + 0.36 * cn); }
      #include <opaque_fragment>`);
  };
  mat.userData.join = !(o.organ || o.axis || o.inner || o.cap || o.cond || o.beat || o.pattern === 'mus');
  mat.customProgramCacheKey = () => (o.nofat ? 'nf' : '') + (o.inner ? 'in' : '') + (o.cap || '') + (o.axis ? 'ax' : '') + (o.cond ? 'cd' : '') + 'tissue-v6-' + relief + '-' + scale + '-' + (o.tone || '') + '-' + (o.pattern || '') + (o.organ ? '-o' : '') + (o.beat ? '-b' : '');
  return mat;
}
export const NETCOL = ['#000000', '#781180', '#4682b4', '#00760e', '#c43afa', '#b8cf6e', '#e69422', '#cd3e4e'];
function css(v) { return getComputedStyle(document.documentElement).getPropertyValue(v).trim() || '#888'; }
const CORTEX = { frontal: 1, parietal: 1, temporal: 1, occipital: 1, limbic: 1, insula: 1 };
const HIDDEN = { 'white matter': 1, ventricles: 1 }; // shown only when selected
// structures kept in the 'cranial nerves + brainstem' view
const ORG_ART = { heart: 1, great_vessels: 1, kidney: 1 };   // shown with the arteries
const SKULL_IDS = { skull: 1, mandible: 1, teeth: 1, eye: 1, nerve2: 1 };
const SPINE_LOBES = { 'spinal cord': 1, 'spinal nerves': 1, 'vertebral column': 1, 'spinal arteries': 1, plexuses: 1, 'long pathways': 1, skeleton: 1, 'body arteries': 1, organs: 1 };
const LAYER_OF = { frontal: 'cortex', parietal: 'cortex', temporal: 'cortex', occipital: 'cortex', limbic: 'cortex', insula: 'cortex', 'basal ganglia': 'deep', subcortical: 'deep', brainstem: 'brainstem', cerebellum: 'cerebellum', 'cranial nerves': 'nerves', arteries: 'arteries' };
const ISO = { midbrain: 1, pons: 1, medulla: 1, ventral_dc: 1, optic_chiasm: 1, lgn: 1 };

class Brain {
  constructor(el, opts) {
    this.el = el; this.opts = opts || {}; this.meshes = []; this.byId = {};
    this.focus = {}; this.sel = null; this.cut = false; this.cortexMode = 2; this.nerveMode = (opts && opts.nerves) || 'hide'; this.nOrig = true; this.nBr = false; this.face = false;
    this.info = this.opts.structures || {}; // id -> {lobe, tint}
  }
  async init() {
    // v4.4 every viewer starts with the light copy; the full surface follows in the background (or, for the whole body, when somebody comes closer)
    const D0 = this.D = await loadData(true), manifest = D0.manifest; this.mf = manifest;
    let first = null; if (!D0.got()) first = await farSec('brain', manifest.meshes, 'a').catch(() => null);
    if (!first) first = { meshes: manifest.meshes.filter(partA), buf: await D0.full() };
    const W = this.el.clientWidth, H = this.el.clientHeight;
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: !DETAIL.weak, alpha: true, powerPreference: 'high-performance' });
    r.debug.checkShaderErrors = false;   // v4.4 asking for the error log makes the page wait for the graphics card
    r.setPixelRatio(Math.min(DETAIL.weak ? 1.5 : 2, window.devicePixelRatio || 1)); r.setSize(W, H); r.localClippingEnabled = true;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.12; // v2.10: filmic response, no blown-out whites
    // v2.31 soft shadows from the key light on the skull and the head layers (full detail only): the orbits, the zygomatic arch
    // and the nose cast real shadows, and the light on the bone changes as layers come off
    // v2.31.1: the shadow map is drawn again only when the view, the light or the scene changes (not for frames that only
    // animate the blood flow or the nerve signals)
    if (!DETAIL.lite) { r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = true; }
    this.el.appendChild(r.domElement); r.domElement.style.touchAction = 'none';
    if (this.opts.labels) { const lb = this.lab = document.createElement('div'); lb.className = 'b3lab'; lb.innerHTML = '<i></i><b></b><span></span>'; this.el.appendChild(lb); }
    const s = this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(30, W / H, 1, 14000);
    // soft studio lighting: image-based light from a neutral room + a key light that follows the camera
    try { const pm = new THREE.PMREMGenerator(r); const st = studio(); s.environment = pm.fromScene(st, 0.03).texture; st.userData.free(); pm.dispose(); } catch (e) { /* older GPUs: lights only */ }
    s.add(new THREE.HemisphereLight(0xfffaf2, 0x6a5f58, 0.95));
    const key = this.key = new THREE.DirectionalLight(0xfff6ea, 1.95); s.add(key); s.add(key.target);
    if (r.shadowMap.enabled) { key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.7; key.shadow.radius = 3; }
    const d2 = new THREE.DirectionalLight(0xdfe9ff, 0.6); d2.position.set(300, -100, -300); s.add(d2);
    this.clip = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0);
    const group = this.group = new THREE.Group(); s.add(group);
    this.addBrain = (list, buf) => { for (const me of list) {
      const g = buildGeo('brain', me, buf);
      const real = me.xo !== undefined, nerve = (this.info[me.id] || {}).lobe === 'cranial nerves';
      const mat = me.no !== undefined ? nerveMaterial(me.id) : tissueMaterial(new Phys({ color: '#bbb', roughness: real ? 0.58 : 0.6, metalness: 0, clearcoat: real ? 0.3 : 0.22, clearcoatRoughness: real ? 0.42 : 0.5, sheen: real ? 0.15 : 0.2, sheenRoughness: 0.6, sheenColor: new THREE.Color('#fff4ea'), transparent: true, opacity: 1, vertexColors: real || me.ao !== undefined }), { relief: real ? 0.1 : 0.16, scale: real ? 0.55 : 0.6, tone: real ? null : '0.7, 0.66, 0.62', pattern: PATTERN_OF[me.id] });
      if (me.side === 'M') mat.side = THREE.DoubleSide;
      const m = new THREE.Mesh(g, mat); m.userData = { id: me.id, side: me.side, real };
      group.add(m); this.meshes.push(m); (this.byId[me.id] = this.byId[me.id] || []).push(m);
    } };
    this.bodyFirst = !!this.opts.body;   // v4.3 the atlas opens on the body: the inside of the brain is not needed yet
    this.addBrain(first.meshes, first.buf); if (!this.bodyFirst) { this.fullSec('brain', 'a'); this.ensureDeep(); }
    const box = new THREE.Box3().setFromObject(group); this.box0 = box.clone();
    this.center = box.getCenter(new THREE.Vector3()); this.radius = box.getSize(new THREE.Vector3()).length() / 2;
    // v2.11 soft contact shadow under the brain: grounds the model; fades out when the camera looks from below
    { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g2 = cv.getContext('2d');
      const gr = g2.createRadialGradient(64, 64, 4, 64, 64, 63); gr.addColorStop(0, 'rgba(40,30,20,0.55)'); gr.addColorStop(0.55, 'rgba(40,30,20,0.18)'); gr.addColorStop(1, 'rgba(40,30,20,0)');
      g2.fillStyle = gr; g2.fillRect(0, 0, 128, 128); const tx = new THREE.CanvasTexture(cv);
      const sz = box.getSize(new THREE.Vector3());
      const sh = this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(sz.x * 1.5, sz.z * 1.35), new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, opacity: 0.6, toneMapped: false }));
      sh.rotation.x = -Math.PI / 2; sh.position.set(this.center.x, box.min.y - this.radius * 0.06, this.center.z); sh.renderOrder = -1; s.add(sh); }
    const c = this.controls = new OrbitControls(this.camera, r.domElement);
    c.enableDamping = true; c.dampingFactor = 0.08; c.target.copy(this.center);
    // v2.19.1 navigation limits: never exactly above or below (at the pole a drag only spins the picture and the view feels
    // stuck), the pivot always stays inside the model (zooming towards empty space or panning could carry it away, after which
    // the brain swung out of the window), zoom in to 8 mm, zoom out far (v2.20.1: 15 times the brain's size) while the subject stays in the middle
    c.minPolarAngle = 0.12; c.maxPolarAngle = Math.PI - 0.12;
    this.setLimits(this.center, this.radius, this.radius * 15);
    c.rotateSpeed = 0.7; c.zoomSpeed = 0.9;
    // v2.19.1 touch screens: a small canvas made a short swipe turn the model ~100 degrees (straight to the top or bottom)
    if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) c.rotateSpeed = 0.45;
    // v2.17 zoom towards the point under the cursor (the pivot follows), right-drag or two fingers to pan: any part of a tall
    // subject (e.g. the brachial plexus with the spine shown) can be brought to the centre and examined closely
    c.zoomToCursor = true; c.screenSpacePanning = true;
    c.mouseButtons.MIDDLE = THREE.MOUSE.PAN; this.moveBar(r.domElement);   // v5.0 the mouse wheel zooms; pressing it and dragging moves the model
    // calm rotation while nobody touches the brain (off for reduced-motion users and where opts.autoRotate is false)
    const still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.idleOK = this.opts.autoRotate !== false && !still; NV_U.uFlow.value = still ? 0 : 1; c.autoRotateSpeed = 0.55; this.lastTouch = performance.now();
    const touch = () => { this.lastTouch = performance.now(); c.autoRotate = false; this.flight = null; };
    c.addEventListener('start', touch); c.addEventListener('end', touch);
    r.domElement.addEventListener('wheel', touch, { passive: true });
    this.view('left');
    this.ray = new THREE.Raycaster(); this.ptr = new THREE.Vector2();
    let down = null;
    r.domElement.addEventListener('pointerdown', e => { if (this.takeDown(e)) { e.stopImmediatePropagation(); return; } down = { x: e.clientX, y: e.clientY }; }, true);
    r.domElement.addEventListener('pointermove', e => { if (this.drag4) { this.takeMove(e); e.stopImmediatePropagation(); } }, true);
    const tkUp = e => { if (this.takeUp(e)) { e.stopImmediatePropagation(); this.hover(null); } }; r.domElement.addEventListener('pointerup', tkUp, true); r.domElement.addEventListener('pointercancel', tkUp, true);
    r.domElement.addEventListener('pointerup', e => { if (down && Math.abs(e.clientX - down.x) + Math.abs(e.clientY - down.y) < 6) { this.pick(e, true); this.hover(null); } down = null; });
    let pickAt = 0; r.domElement.addEventListener('pointermove', e => { if (down || e.pointerType !== 'mouse' || e.buttons) return; const t = performance.now(); if (t < pickAt) return; this.pick(e, false); const u = performance.now(); pickAt = u + Math.min(400, (u - t) * 8); });
    r.domElement.addEventListener('pointerleave', () => { this.hover(null); });
    // v2.11 double-click a structure: glide in close to it; double-click empty space: back to the whole brain
    let lastTap = null, tapDone = 0;
    const dbl = e => {
      if (this.take4) return;
      const bb = r.domElement.getBoundingClientRect(); this.ptr.set(((e.clientX - bb.left) / bb.width) * 2 - 1, -((e.clientY - bb.top) / bb.height) * 2 + 1);
      this.ray.setFromCamera(this.ptr, this.camera);
      const h = this.ray.intersectObjects(this.meshes.filter(m => m.visible && m.material.opacity > 0.05), false)[0];
      if (h && this.bm4) this.fly(h.point, Math.max(60, this.camera.position.distanceTo(c.target) * 0.45), null, 900);
      else if (h) this.fly(h.point, this.fitted ? Math.max(c.minDistance, 140) : Math.max(c.minDistance, this.radius * 0.75), null, 900);
      else this.reset();
    };
    r.domElement.addEventListener('dblclick', e => { if (performance.now() - tapDone > 600) dbl(e); });
    // phones: a double tap (two quick taps in the same place) does the same, so a lost view can always be brought back
    r.domElement.addEventListener('pointerup', e => { if (e.pointerType !== 'touch') return; const now = performance.now();
      if (lastTap && now - lastTap.t < 350 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 30) { lastTap = null; tapDone = now; const ev = { clientX: e.clientX, clientY: e.clientY }; setTimeout(() => dbl(ev), 0); } // after the controls' own end-of-touch handling, which would cancel the glide
      else lastTap = { t: now, x: e.clientX, y: e.clientY }; });
    // v2.11 keyboard: arrow keys turn the brain, + and - zoom, 0 returns to the start view (canvas must have focus)
    r.domElement.tabIndex = 0; r.domElement.setAttribute('role', 'img');
    r.domElement.setAttribute('aria-label', '3D brain. Drag or use the arrow keys to turn it, scroll or + and - to zoom, double-click a structure to zoom in, to move it drag with the right mouse button, with Shift held, or with two fingers, 0 to reset.');
    r.domElement.addEventListener('keydown', e => {
      const k = e.key, cam = this.camera, t = c.target; let used = true; if (this.game4) return;   // the practice page steers with these keys
      if (e.shiftKey && /^Arrow/.test(k)) this.shift3(k === 'ArrowLeft' ? -1 : k === 'ArrowRight' ? 1 : 0, k === 'ArrowUp' ? 1 : k === 'ArrowDown' ? -1 : 0);
      else if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'ArrowUp' || k === 'ArrowDown') {
        const off = cam.position.clone().sub(t), sp = new THREE.Spherical().setFromVector3(off), a = 0.12;
        if (k === 'ArrowLeft') sp.theta -= a; if (k === 'ArrowRight') sp.theta += a;
        if (k === 'ArrowUp') sp.phi = Math.max(0.12, sp.phi - a); if (k === 'ArrowDown') sp.phi = Math.min(Math.PI - 0.12, sp.phi + a);
        cam.position.copy(t).add(new THREE.Vector3().setFromSpherical(sp)); cam.lookAt(t);
      } else if (k === '+' || k === '=' || k === '-' || k === '_') {
        const off = cam.position.clone().sub(t), d = THREE.MathUtils.clamp(off.length() * (k === '+' || k === '=' ? 0.85 : 1.18), c.minDistance, c.maxDistance);
        cam.position.copy(t).add(off.setLength(d));
      } else if (k === '0') this.reset();
      else used = false;
      if (used) { e.preventDefault(); this.touch(); this.flight = k === '0' ? this.flight : null; }
    });
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(this.el); this.watchPanels();
    window.addEventListener('nu-theme', () => this.apply());
    this.apply(); this.ready = true;
    if (this.nerveMode !== 'hide' && this.opts.labels) setTimeout(() => { if (!this.bodyFirst) this.ensureSkull('a'); }, 1200); // eyes on the optic nerves
    if (this.opts.assemble && !still) this.assemble();
    // v2.21 smoother on slow machines: draw only when something changes (camera, controls, any animation or state change),
    // at most 30 frames a second when only the flowing signals in nerves and arteries move, nothing while the viewer is
    // off-screen or the tab is hidden; the drawing resolution adapts to how fast frames are actually drawn.
    let prev = performance.now(), lastDraw = 0, onScreen = true;
    this.dirty = true; c.addEventListener('change', () => { this.dirty = true; });
    if (window.IntersectionObserver) { this.io = new IntersectionObserver(es => { onScreen = es[es.length - 1].isIntersecting; if (onScreen) this.dirty = true; }); this.io.observe(this.el); }
    // v4.26 the picture stays sharp whenever it is still. While something moves, the drawing resolution follows the speed of the computer, also of
    // very slow ones (before, frames longer than 60 ms were not counted, so the slowest computers were never helped). On such a computer the small
    // endless movements (pulse, heartbeat, signals, slow turning) stop, so that a picture nobody touches costs nothing.
    const PR_MAX = Math.min(DETAIL.weak ? 1.5 : 2, window.devicePixelRatio || 1), PR_MIN = Math.min(PR_MAX, 0.6);
    let pr = PR_MAX, mq = PR_MAX, slowN = 0, fastN = 0, drew = false, lastBusy = 0; const setPR = v => { if (v !== pr) { pr = v; r.setPixelRatio(v); } };
    try { const g = r.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'), n = x ? String(g.getParameter(x.UNMASKED_RENDERER_WEBGL)) : ''; if (DETAIL.auto && /swiftshader|llvmpipe|software|basic render/i.test(n)) { mq = PR_MIN; this.noContact = true; } } catch (e) { /* name of the graphics card hidden */ }
    this.quality = () => ({ detail: DETAIL.lite ? 'light' : 'full', auto: DETAIL.auto, pixelRatio: pr, moving: mq, slow: mq < PR_MAX && mq < 1 });
    const loop = () => {
      this.raf = requestAnimationFrame(loop); if (this.paused || !onScreen || document.hidden) { prev = performance.now(); drew = false; return; }
      const now = performance.now(), dt = Math.min(0.1, (now - prev) / 1000), gap = now - prev, slow = this.slow = mq < PR_MAX && mq < 1; prev = now;
      if (drew) {
        if (gap > 34) { fastN = 0; slowN += gap > 90 ? 4 : gap > 50 ? 2 : 1; if (slowN >= 12) { slowN = 0; mq = Math.max(PR_MIN, mq * 0.8); } }
        else { slowN = Math.max(0, slowN - 1); if (gap < 14 && ++fastN > 240) { fastN = 0; mq = Math.min(PR_MAX, mq + 0.15); } }
      }
      drew = false;
      c.autoRotate = this.idleOK && !slow && !this.holdRotate && now - this.lastTouch > 5000 && !document.hidden;
      c.update(dt);
      const pOn = !!this.pfx && Object.values(this.pfx).some(P => P.tgt > 0 || P.obj.visible);
      this.cost = Math.max(this.cost || 0, gap);   // the longest wait since the last picture = what a picture costs here
      const show = this.arc || this.condOn, eeg = !!(this.eeg || this.nodeGroup || show) && (!slow || now - lastDraw > (show ? Math.max(50, Math.min(700, 2 * (this.cost || 0))) : Math.max(240, Math.min(1500, 5 * (this.cost || 0)))));   // pulsing electrodes and travelling signals on a slow computer: fewer pictures, each in full definition
      const busy = this.dirty || c.autoRotate || this.flows || this.tweening || this.assembling || this.flight || this.netTw || this.moving4, still = !busy && eeg;
      const vis = o => o && o.visible !== false, anyVis = a => !!a && a.some(x => x.visible);
      // the whole body seen from far away: pulse and flow are too small to see there, so an untouched picture is not redrawn
      const far = !!this.bm4 && !this.dive4 && !this.arc && !(this.focus && Object.keys(this.focus).length) && this.camera.position.distanceTo(c.target) > 800;
      const scene = !!(this.bm4 && this.bm4.only && !this.dive4);   // tests, procedures and practice: a still picture until something is done
      const signals = !far && !slow && (scene ? pOn || this.condOn : pOn || this.nerveMode !== 'hide' || anyVis(this.arts) || this.bm4 || this.condOn || anyVis(this.spn) || anyVis(this.vns) || anyVis(this.men) || anyVis(this.fibs) ||
        (vis(this.pathMarks) && anyVis(this.pathMarks.children)));
      if (busy) lastBusy = now;
      const sharpen = !busy && pr < PR_MAX && now - lastBusy > 220;
      if (!busy && !eeg && !sharpen && !(signals && now - lastDraw >= 33) && (slow || now - lastDraw < 1000)) return;
      if (busy && now - (this.busyAt || 0) < 400) setPR(mq); else if (sharpen || (still && now - lastBusy > 220)) setPR(PR_MAX);
      if (busy) this.busyAt = now; drew = busy || still && !slow; this.cost = 0;
      const wasDirty = this.dirty;
      this.dirty = false; lastDraw = now;
      // key light above and a little to the right of the camera, so surfaces facing the viewer are modelled, not flat
      const kd = this.camera.getWorldDirection(new THREE.Vector3()), kr = kd.cross(this.camera.up).normalize();
      this.key.position.copy(this.camera.position).add(this.camera.up.clone().multiplyScalar(this.radius * 1.2)).addScaledVector(kr, this.radius * 0.6); this.key.target.position.copy(c.target);
      if (this.key.castShadow) { const sc = this.key.shadow.camera, wide = !!(this.bm4 || this.dive4) && this.radius4, R = wide ? Math.max(this.radius4 * 1.15, 120) : this.radius * 1.8; this.key.shadow.normalBias = wide ? Math.max(0.7, R / 1024 * 1.6) : 0.7;
        sc.left = -R; sc.right = R; sc.top = R; sc.bottom = -R; { const D = this.key.position.distanceTo(c.target); sc.near = wide ? Math.max(1, D - R * 1.3) : 1; sc.far = D + R * (wide ? 1.3 : 2); } sc.updateProjectionMatrix(); }
      if (r.shadowMap.enabled) {
        const kp = this.key.position, kt = this.key.target.position;
        if (!this.shK) { this.shK = new THREE.Vector3(Infinity, 0, 0); this.shT = new THREE.Vector3(); }
        if (wasDirty || this.assembling || this.tweening || this.flight || this.netTw || this.shK.distanceToSquared(kp) > 1e-8 || this.shT.distanceToSquared(kt) > 1e-8) {
          if (this.hasCast !== false || this.hadCast) r.shadowMap.needsUpdate = true; this.hadCast = this.hasCast !== false; this.shK.copy(kp); this.shT.copy(kt);
        }
      }
      this.tickLod(now);
      if (this.flows) this.tickFlows(dt);
      if (this.arc) this.tickArc(now);
      { const px = 2 * this.camera.position.distanceTo(c.target) * Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2) / Math.max(1, this.el.clientHeight); NV_U.uFat.value = this.bodyOn ? Math.max(0, Math.min(2.4, 0.95 * px - 0.4)) : 0; }
      if (pOn) { const sc = r.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2));
        const cam = this.group.worldToLocal(this.camera.position.clone());
        const dp = Math.min(0.1, (now - (this.pLast || now)) / 1000); this.pLast = now;
        for (const P of Object.values(this.pfx)) P.tick(dp, now / 1000, cam, sc * (this.group.scale.x || 1)); } else this.pLast = null;
      if ((this.shiftTo || 0) !== (this.shift || 0)) { const a = this.shift || 0, b = this.shiftTo || 0; this.shift = Math.abs(b - a) < 0.6 ? b : a + (b - a) * Math.min(1, dt * 9); this.applyShift(); }
      if (this.tweening) this.tickTween(now);
      if (this.moving4) this.tickTake(dt);
      if (this.condOn) { const ms = this.condAt != null ? this.condAt : this.beatOK === false ? -1 : (now * 0.17) % 800; COND_U.uT.value = this.condNow = ms; if (this.onCond4) this.onCond4(ms); }   // milliseconds since the sinus node fired, six times slowed down
      if (this.game4) this.tickGame(now);
      if (this.cath4) this.tickCath(now); if (this.need4) this.tickNeedle(now);
      if (this.assembling) this.tickAssemble(now);
      if (this.flight) this.tickFly(now);
      if (this.nodeGroup) this.tickNodes(now);
      if (this.eeg) this.tickEEG(now);
      if (this.pathMarks) this.tickMarks(now);
      if (this.fibs) this.tickFibs(now, dt);
      if (this.arts || this.spn) ART_U.uTime.value = now / 1000;
      if (this.heart) { const hv = this.beatOK && !this.slow && !(this.bm4 && this.bm4.only && !(this.bm4.only.ids.heart > 0.55)) && !(this.tags4 && !this.heartFlow && !this.condOn) && this.heart.some(m => m.visible), t = this.condOn ? Math.max(0, Math.min(1, ((this.condNow || 0) - 195) / 420)) : (now / 1000 * (this.heartFlow ? 0.7 : 1.1)) % 1;   // 66 beats a minute: a quick squeeze, a slower filling
        HEART_BEAT.uBeat.value = hv ? (t < 0.3 ? Math.sin(t / 0.3 * Math.PI / 2) : t < 0.62 ? Math.cos((t - 0.3) / 0.32 * Math.PI / 2) : 0) : 0; if (hv && !far) this.dirty = true; }
      NV_U.uTime.value = now / 1000; TS_U.uTime.value = now / 1000;
      if (this.netTw) this.tickNet(now);
      if (this.lab) this.placeLabel();
      if (this.menTags) this.placeTags();
      if (this.tags4) this.tickTags();
      if (this.shadow) { const dy = this.camera.position.y - this.shadow.position.y, dd = this.camera.position.distanceTo(c.target) || 1;
        this.shadow.visible = dy > 0; this.shadow.material.opacity = 0.6 * THREE.MathUtils.clamp(dy / dd * 1.6, 0, 1) * (this.shadowOn === false ? 0 : 1); }
      const xr = !!(this.game4 && this.game4.xray), gh = xr ? null : this.tickGhost(now); if (gh) for (const m of gh.of) m.visible = false;
      const cold = this.warmUp(), J = this.tickJoin(now, cold.length); for (const m of cold) m.visible = false;
      if (J) { for (const m of J.of) m.visible = false; for (const m of J.on) m.visible = true; }
      if (xr) this.renderXray(r, s); else { r.render(s, this.camera); this.tickContact(now, cold.length); } for (const m of cold) m.visible = true;
      if (J) { for (const m of J.of) m.visible = true; for (const m of J.on) m.visible = false; }
      if (gh) { for (const m of gh.of) m.visible = true; if (gh.g) for (const m of gh.g.on) m.visible = false; }
    };
    loop(); if (!this.bodyFirst) await this.warmed();
    return this;
  }
  // v4.4 in the distant view, parts with the same kind of surface are drawn together: about 20 drawing orders for a picture, not 560. Only the
  // drawing changes: picking, colours and names still work on the single parts. Anything that changes a part ends it until the picture is calm again.
  tickJoin(now, busy) {
    let J = this.join4;
    const can = this.opts.body && this.bm4 && !this.nearNow && !busy && !this.tweening && !this.assembling && !this.moving4 && !this.take4 && !this.dive4 && !this.netTw && !this.eeg && !this.cath4 && !(this.off4 && this.off4.size) && !this.arc;
    if (!can) { this.joinAt = now; return null; }
    if (this.joinN !== this.lookN) { this.joinN = this.lookN; this.joinAt = now; if (J) { J.dead = true; } }
    if (J && !J.dead) return J.ok ? J : null;
    if (now - this.joinAt < 250) { this.dirty = true; return null; }
    this.endJoin(); const G = new Map();
    for (const m of this.meshes) {
      const a = m.material, g = m.geometry; if (!m.visible || !g.lod || !a.userData.join || a.transparent || a.opacity < 1 || !a.depthWrite || (a.clippingPlanes || []).length || (a.emissive.getHex() && a.emissiveIntensity) || (a.userData.selAmp && a.userData.selAmp.value)) continue;
      if (m.position.lengthSq() || m.scale.x !== 1 || m.rotation.x || m.rotation.y || m.rotation.z) continue;
      const k = [a.customProgramCacheKey(), a.roughness, a.clearcoat, a.clearcoatRoughness, a.sheen, a.sheenRoughness, a.sheenColor.getHex(), a.side, a.envMapIntensity, m.renderOrder, m.castShadow, m.receiveShadow, Object.keys(g.attributes).filter(x => x !== 'color').sort().join()].join('|');
      if (!G.has(k)) G.set(k, []); G.get(k).push(m);
    }
    J = this.join4 = { of: [], on: [], ok: false };
    for (const ms of G.values()) {
      if (ms.length < 3) continue; const m0 = ms[0], a0 = m0.material, g = new THREE.BufferGeometry(); let nv = 0, ni = 0; for (const m of ms) { nv += m.geometry.attributes.position.count; ni += m.geometry.index.count; }
      for (const n of Object.keys(m0.geometry.attributes)) { if (n === 'color') continue; const w = m0.geometry.attributes[n].itemSize, T = m0.geometry.attributes[n].array.constructor, z = new T(nv * w); let o = 0; for (const m of ms) { const q = m.geometry.attributes[n]; z.set(q.array, o); o += q.count * w; } g.setAttribute(n, new THREE.BufferAttribute(z, w, m0.geometry.attributes[n].normalized)); }
      const C = new Float32Array(nv * 3), I = new Uint32Array(ni); let o = 0, i = 0;
      for (const m of ms) { const c = m.material.color, q = m.material.vertexColors && m.geometry.attributes.color, n = m.geometry.attributes.position.count, x = m.geometry.index.array;
        for (let k = 0; k < n; k++) { C[3 * (o + k)] = c.r * (q ? q.getX(k) : 1); C[3 * (o + k) + 1] = c.g * (q ? q.getY(k) : 1); C[3 * (o + k) + 2] = c.b * (q ? q.getZ(k) : 1); } for (let k = 0; k < x.length; k++) I[i + k] = x[k] + o; o += n; i += x.length; }
      g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(new THREE.BufferAttribute(I, 1));
      const mat = this.joinMat(a0), M = new THREE.Mesh(g, mat); M.frustumCulled = false; M.renderOrder = m0.renderOrder; M.castShadow = m0.castShadow; M.receiveShadow = m0.receiveShadow; M.visible = false; this.group.add(M); J.on.push(M); J.of.push(...ms);
    }
    if (!J.on.length) { J.ok = true; return J; }
    const done = () => { J.ok = true; this.dirty = true; }; this.renderer.compileAsync({ traverse: f => J.on.forEach(f), traverseVisible() {} }, this.camera, this.scene).then(done, done); return null;
  }
  // v4.26 see-through surroundings (up to 370 parts at 5-30 % opacity) are drawn together with one simple surface instead of one by one with the
  // full tissue look, which nobody can see at that opacity. Picking, names and colours still work on the single parts.
  ghostly(m) {
    const a = m.material, t = m.userData.tw, o = t ? (t.to.v ? t.to.o : 0) : a.opacity; if (t && !(t.to.v && t.to.o > 0)) return t.from.o < 0.35 ? -1 : 0;
    return o > 0 && o < 0.35 && a.transparent && a.emissive && !(a.emissive.getHex() && a.emissiveIntensity) && !(a.clippingPlanes || []).length && !m.userData.as && m.geometry.index && !/-b$/.test(a.customProgramCacheKey())
      && !m.position.lengthSq() && m.scale.x === 1 && !m.rotation.x && !m.rotation.y && !m.rotation.z ? o : 0;
  }
  tickGhost(now) {
    let H = this.ghost4; const can = this.bm4 && !this.dive4 && !this.take4 && !this.moving4 && !this.assembling && !this.netTw && !this.eeg && !(this.off4 && this.off4.size) && !this.arc;
    if (!can) { if (H) { this.endGhost(); } return null; }
    if (!H) H = this.ghost4 = { of: [], g: null, n: -1, sig: '', at: now };
    if (H.n !== this.lookN) {
      H.n = this.lookN; H.of = []; H.src = []; let k = '';
      for (const m of this.meshes) { if (!m.visible) continue; const o = this.ghostly(m); if (!o) continue; H.of.push(m); if (o < 0) continue; const c = m.userData.tw ? m.userData.tw.to.c : m.material.color; H.src.push([m, o, c.clone()]); k += m.id + ':' + m.geometry.id + ':' + Math.round(o * 100) + ':' + c.getHex() + '|'; }
      if (k !== H.want) { H.want = k; H.at = now; }
    }
    if (H.want !== H.sig) { this.dirty = true; if (now - H.at > 90) { const old = H.g; H.g = H.src.length ? this.ghostMesh(H.src) : null; H.sig = H.want; H.in = old ? 1 : 0; if (old) for (const m of old.on) { this.group.remove(m); m.geometry.dispose(); } } }
    if (H.g) { if (H.in < 1) { H.in = Math.min(1, H.in + 0.12); this.dirty = true; } this.ghostU.value = H.in; for (const m of H.g.on) m.visible = true; }
    return H;
  }
  ghostMesh(L) {
    const G = new Map(), on = [];
    for (const q of L) { const [m, o] = q, g = m.geometry.attributes, ro = o < 0.3 ? 4 : 3, k = [ro, m.material.side, g.position.array.constructor.name, g.position.normalized, g.normal.array.constructor.name, g.normal.normalized].join(); if (!G.has(k)) G.set(k, Object.assign([], { ro, side: m.material.side })); G.get(k).push(q); }
    for (const ms of G.values()) {
      let nv = 0, ni = 0; for (const [m] of ms) { nv += m.geometry.attributes.position.count; ni += m.geometry.index.count; } const g = new THREE.BufferGeometry();
      for (const n of ['position', 'normal']) { const a0 = ms[0][0].geometry.attributes[n], w = a0.itemSize, z = new a0.array.constructor(nv * w); let o = 0; for (const [m] of ms) { const q = m.geometry.attributes[n]; z.set(q.array, o); o += q.count * w; } g.setAttribute(n, new THREE.BufferAttribute(z, w, a0.normalized)); }
      const C = new Uint8Array(nv * 4), I = new Uint32Array(ni); let o = 0, i = 0;
      for (const [m, op, col] of ms) { const at = m.geometry.attributes.color, q = m.material.vertexColors && at, n = m.geometry.attributes.position.count, x = m.geometry.index.array, A = Math.round(op * 255), org = m.material.userData.organ, R = Math.sqrt(col.r), Gn = Math.sqrt(col.g), Bl = Math.sqrt(col.b);   // square roots: enough steps for dark colours in 8 bits
        for (let k = 0; k < n; k++) { const f = q ? org ? 0.55 + 0.45 * Math.min(1, q.getX(k)) : 1 : 1, j = 4 * (o + k); C[j] = 255 * R * Math.sqrt(q && !org ? q.getX(k) : f); C[j + 1] = 255 * Gn * Math.sqrt(q && !org ? q.getY(k) : f); C[j + 2] = 255 * Bl * Math.sqrt(q && !org ? q.getZ(k) : f); C[j + 3] = A; }
        for (let k = 0; k < x.length; k++) I[i + k] = x[k] + o; o += n; i += x.length; }
      g.setAttribute('aGh', new THREE.BufferAttribute(C, 4, true)); g.setIndex(new THREE.BufferAttribute(I, 1));
      const M = new THREE.Mesh(g, this.ghostMat(ms.side)); M.frustumCulled = false; M.renderOrder = ms.ro; M.visible = false; this.group.add(M); on.push(M);
    }
    return { on };
  }
  ghostMat(side) {
    const H = this.ghostM = this.ghostM || {}, U = this.ghostU = this.ghostU || { value: 1 }; if (H[side]) return H[side];
    const m = H[side] = new Std({ color: '#ffffff', roughness: 0.55, metalness: 0, transparent: true, depthWrite: false, side }); m.forceSinglePass = true; m.customProgramCacheKey = () => 'ghost';
    m.onBeforeCompile = sh => { sh.uniforms.uIn = U; sh.vertexShader = 'attribute vec4 aGh; varying vec4 vGh;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vGh = vec4(aGh.rgb * aGh.rgb, aGh.a);');
      sh.fragmentShader = 'varying vec4 vGh; uniform float uIn;\n' + sh.fragmentShader.replace('#include <color_fragment>', 'diffuseColor *= vec4(vGh.rgb, vGh.a * uIn);').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 2.6) * 0.16;'); };
    return m;
  }
  endGhost() { const H = this.ghost4; if (H && H.g) for (const m of H.g.on) { this.group.remove(m); m.geometry.dispose(); } this.ghost4 = null; }
  joinMat(a) {
    const H = this.joinM = this.joinM || new Map(), k = [a.customProgramCacheKey(), a.roughness, a.clearcoat, a.clearcoatRoughness, a.sheen, a.sheenRoughness, a.sheenColor.getHex(), a.side].join('|'); if (H.has(k)) return H.get(k);
    const b = new Phys({ color: '#ffffff', roughness: a.roughness, metalness: a.metalness, clearcoat: a.clearcoat, clearcoatRoughness: a.clearcoatRoughness, sheen: a.sheen, sheenRoughness: a.sheenRoughness, sheenColor: a.sheenColor.clone(), side: a.side, vertexColors: true });
    b.envMapIntensity = a.envMapIntensity; b.onBeforeCompile = sh => { a.onBeforeCompile(sh); if (sh.uniforms.uSel) sh.uniforms.uSel = { value: 0 }; }; b.customProgramCacheKey = a.customProgramCacheKey; H.set(k, b); return b;
  }
  endJoin() { const J = this.join4; if (!J) return; for (const m of J.on) { this.group.remove(m); m.geometry.dispose(); } this.join4 = null; }
  // v4.4 the graphics card prepares the look of new surfaces in the background; a part is drawn as soon as its own is ready. Before, the
  // page stood still until all of them were done.
  warmUp() {
    const W = this.warmV = this.warmV || new WeakMap(), all = this.fibs ? this.meshes.concat(this.fibs) : this.meshes, cold = [], ask = [];
    for (const m of all) { if (!m.visible || !m.material) continue; const w = W.get(m.material); if (w && w.ok && w.v === m.material.version) continue;
      if (w && w.ok && w.seen) { w.v = m.material.version; continue; }      // a later change of a look already on show: keep the part in the picture
      cold.push(m); if (!w) { W.set(m.material, { v: m.material.version, ok: false }); ask.push(m); } }
    if (ask.length) {
      const L = { traverse: f => ask.forEach(f), traverseVisible() {} }, done = () => { for (const m of ask) { const w = W.get(m.material); w.ok = w.seen = true; } this.dirty = true; };
      const p = this.renderer.compileAsync(L, this.camera, this.scene).then(done, done), q = this.warmP = Promise.all([this.warmP, p]).then(() => { if (this.warmP === q) this.warmP = null; });
    }
    return cold;
  }
  async warmed() { this.warmUp(); const t = performance.now(); while (this.warmP && !this.disposed && performance.now() - t < 6000) { await this.warmP; } }
  // v4.9 contact shadows (look3d.js): computed again when the view or the parts change; on slower devices only once the picture is calm
  tickContact(now, busy) {
    if (DETAIL.weak || this.noContact) return;
    if (!this.contact) { try { this.contact = new Contact(this.renderer, this.camera); } catch (e) { this.noContact = true; return; } this.cMove = !DETAIL.lite; this.cSlow = 0; }
    const C = this.contact, cam = this.camera, e = cam.matrixWorld.elements, d = cam.position.distanceTo(this.controls.target), moving = !!(this.tweening || this.assembling || this.flight || this.moving4 || this.netTw || busy);
    let k = this.lookN + '|' + this.renderer.domElement.width + '|' + this.renderer.domElement.height + '|' + (cam.view ? cam.view.offsetX + ',' + cam.view.offsetY : ''); for (let i = 0; i < 16; i++) k += '|' + e[i].toFixed(i > 11 ? 2 : 4);
    const same = k === C.key && !moving; if (!same) { C.key = k; this.cAt = now; }
    if (this.cMove && !same) { const gap = now - (this.cLast || 0); if (gap < 200) { this.cSlow = gap > 28 ? this.cSlow + 1 : Math.max(0, this.cSlow - 1); if (this.cSlow > 12) this.cMove = false; } }
    this.cLast = now;
    if (this.cMove ? !same || !C.have || C.done !== k : same && C.done !== k && now - this.cAt > 160) { C.compute(this.scene, d); C.done = moving ? '' : k; }
    const want = this.cMove || (same && C.done === k) ? 1 : 0, st = want ? 0.16 : 1; C.op += THREE.MathUtils.clamp(want - C.op, -st, st);
    if (C.op < 1 && !(this.cMove === false && !same) || !same) this.dirty = true;
    C.draw(C.op * 0.85);
  }
  // v5.0 for computers: buttons on the model that say what a drag does (turn or move), plus zoom and the start view. Holding Shift or the space bar
  // moves for as long as it is held; the right and the middle mouse button always move.
  moveBar(cv) {
    if (!(window.matchMedia && window.matchMedia('(any-pointer: fine)').matches)) return;
    const c = this.controls, I = { turn: '<path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20.5 3v4.5H16"/>', move: '<path d="M12 3v18M3 12h18M9.5 5.5 12 3l2.5 2.5M9.5 18.5 12 21l2.5-2.5M5.5 9.5 3 12l2.5 2.5M18.5 9.5 21 12l-2.5 2.5"/>', in: '<path d="M12 5v14M5 12h14"/>', out: '<path d="M5 12h14"/>', home: '<path d="M4 11l8-7 8 7v9H4z"/>' };
    const B = this.bar3 = document.createElement('div'); B.className = 'm3bar'; B.setAttribute('role', 'group'); B.setAttribute('aria-label', 'Move the model with the mouse');
    B.innerHTML = [['turn', 'Turn', 'Drag turns the model'], ['move', 'Move', 'Drag moves the model up, down and sideways (or hold Shift)'], ['in', '', 'Zoom in'], ['out', '', 'Zoom out'], ['home', '', 'Start view']].map(x => '<button type="button" data-m3="' + x[0] + '" title="' + x[2] + '" aria-label="' + (x[1] || x[2]) + '"><svg viewBox="0 0 24 24" aria-hidden="true">' + I[x[0]] + '</svg>' + (x[1] ? '<span>' + x[1] + '</span>' : '') + '</button>').join('');
    this.el.appendChild(B);
    const set = on => { const m = on ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE; if (!c || c.mouseButtons.LEFT === m) return; c.mouseButtons.LEFT = m; this.mv3 = on; this.el.classList.toggle('moving3', on); this.marks3(); };
    this.setMove = on => { this.keep3 = on; set(on); };
    this.marks3 = () => { for (const b of B.querySelectorAll('[data-m3=turn],[data-m3=move]')) b.setAttribute('aria-pressed', String((b.dataset.m3 === 'move') === !!this.mv3)); };
    B.addEventListener('click', e => { const b = e.target.closest('[data-m3]'); if (!b) return; const k = b.dataset.m3; this.touch();
      if (k === 'turn' || k === 'move') this.setMove(k === 'move'); else if (k === 'home') { this.setMove(false); this.reset(); } else this.zoom3(k === 'in' ? 0.8 : 1.25); });
    for (const t of ['pointerdown', 'pointerup', 'dblclick', 'wheel']) B.addEventListener(t, e => e.stopPropagation(), { passive: true });
    // the space bar, while the mouse is over the model
    let over = false; cv.addEventListener('pointerenter', e => { over = e.pointerType === 'mouse'; }); cv.addEventListener('pointerleave', () => { over = false; });
    const typing = e => /^(INPUT|SELECT|TEXTAREA|BUTTON|A|SUMMARY)$/.test((e.target || {}).tagName || '');
    this.key3 = e => { if (e.code !== 'Space' || (e.type === 'keydown' && (!over || typing(e)))) return; if (e.type === 'keydown') { e.preventDefault(); set(true); } else set(!!this.keep3); };
    window.addEventListener('keydown', this.key3); window.addEventListener('keyup', this.key3); window.addEventListener('blur', () => set(!!this.keep3));
    this.marks3();
  }
  zoom3(f) { const c = this.controls, t = c.target, o = this.camera.position.clone().sub(t); this.camera.position.copy(t).add(o.setLength(THREE.MathUtils.clamp(o.length() * f, c.minDistance, c.maxDistance))); this.flight = null; this.dirty = true; }
  shift3(x, y) { const c = this.controls, d = this.camera.position.distanceTo(c.target) * 0.06, v = new THREE.Vector3().setFromMatrixColumn(this.camera.matrix, 0).multiplyScalar(-x * d).add(new THREE.Vector3().setFromMatrixColumn(this.camera.matrix, 1).multiplyScalar(-y * d)); c.target.add(v); this.camera.position.add(v); this.dirty = true; }

  resize() { this.dirty = true; const W = this.el.clientWidth, H = this.el.clientHeight; if (!W || !H) return; this.renderer.setSize(W, H); this.camera.aspect = W / H; this.camera.updateProjectionMatrix(); if (this.panelUpd) this.panelUpd(); this.applyShift(); }
  view(name) {
    if (name === 'reset') return this.reset();
    if (this.bm4 || this.dive4) return this.look(name);
    // v2.33 with muscles, skull or peel on, named views turn around the whole head, so the face is never cropped
    const H = this.headOn && this.headFlown && !this.fitted && !this.spineOn ? this.headFit() : null;
    const d = H ? H.d : this.radius * 2.6, c = H ? H.c : this.center;
    const v = { left: [-d, 0, 0], right: [d, 0, 0], top: [0, d * 0.99, d * 0.13], front: [0, 0, -d], back: [0, 0, d], below: [0, -d * 0.99, -d * 0.13], medial: [d, 0, 0] }[name] || [-d, 0, 0];
    const off = new THREE.Vector3(v[0], v[1] + (name === 'left' || name === 'right' || name === 'medial' ? d * 0.1 : 0), v[2]);
    this.camera.up.set(0, 1, 0);
    if (this.ready && this.controls) { this.fly(c, off.length(), off, 1000); this.framed = false; return; }
    this.camera.position.copy(c).add(off); this.camera.lookAt(c); if (this.controls) { this.controls.target.copy(c); this.controls.update(); }
    this.touch();
  }
  // turn to a named viewing direction while keeping the current (or planned) target and distance
  look(name) {
    const v = { left: [-1, 0.1, 0], right: [1, 0.1, 0], top: [0, 0.99, 0.13], front: [0, 0, -1], back: [0, 0, 1], below: [0, -0.99, -0.13] }[name]; if (!v || !this.controls) return;
    const t = this.flight ? this.flight.tt : this.controls.target.clone(), d = this.flight ? this.flight.dist : this.camera.position.distanceTo(this.controls.target);
    this.fly(t, d, new THREE.Vector3(v[0], v[1], v[2]).normalize(), 1100);
  }
  // stop the idle rotation for a while (e.g. after a programmatic view change)
  touch() { this.lastTouch = performance.now(); if (this.controls) this.controls.autoRotate = false; }
  // the pivot may move anywhere inside a sphere around the subject (radius r); camera distance between 8 mm and far
  setLimits(center, r, far) { const c = this.controls; if (!c) return; c.cursor.copy(center); c.maxTargetRadius = r * 0.9; c.minDistance = 8; c.maxDistance = far; }
  // back to the whole subject from wherever the camera is
  reset() { this.framed = false; this.flight = null; if (this.dive4 && this.dive4.box) { this.flyBox(this.fitC.b, this.fitC.dir); return; } if (this.bm4) { this.frameBody(); return; } if (this.spineOn) this.spineView(true); else this.view('left'); if (this.headOn && !this.spineOn) { this.headOn = false; this.headFrame(); } }
  setAutoRotate(on) { this.holdRotate = !on; this.touch(); }
  setCut(on) { this.cut = on; if (on) this.ensureDeep(); this.apply(); if (on) this.view('medial'); if (this.cutFace) this.cutFace.visible = !!on && !(this.clipPlanes || []).length; }
  // v2.19 cut face on the midline structures when the brain is cut in half (canvas drawn by the page from the 0.5 mm template)
  setCutFace(cv, ext, nv) { this.dirty = true;
    if (this.cutFace) { this.scene.remove(this.cutFace); for (const k of ['map', 'normalMap']) if (this.cutFace.material[k]) this.cutFace.material[k].dispose(); this.cutFace.material.dispose(); this.cutFace.geometry.dispose(); this.cutFace = null; }
    if (!cv) return;
    const W = ext.y1 - ext.y0, H = ext.z1 - ext.z0, g = new THREE.PlaneGeometry(W, H); g.rotateY(-Math.PI / 2);   // texture left = anterior
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    // v2.20.3 lit like the rest of the brain: a relief map from the MRI tissue contrast and a rounded cut edge, a wet satin finish, soft outline
    const nt = nv ? new THREE.CanvasTexture(nv) : null; if (nt) nt.anisotropy = 8;
    const mat = new Phys({ map: tex, normalMap: nt, normalScale: new THREE.Vector2(1, 1), transparent: true, alphaTest: 0.5, roughness: 0.42, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.28,
      sheen: 0.3, sheenRoughness: 0.5, sheenColor: new THREE.Color('#fff2ea'), side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    const o = this.cutFace = new THREE.Mesh(g, mat); o.position.set(0.02, (ext.z0 + ext.z1) / 2, -(ext.y0 + ext.y1) / 2); o.renderOrder = 2;
    o.visible = !!this.cut && !(this.clipPlanes || []).length; this.scene.add(o);
  }
  setCortex(mode) { this.cortexMode = mode; if (mode !== 2) this.ensureDeep(); this.apply(); }
  setGhost(v) { this.ghost = v == null ? null : Math.max(0, Math.min(1, v)); this.apply(); }
  // MRI planes inside the 3D scene. planes: [{ax:'ax'|'co'|'sa', mm, canvas, flip}], ext: {x0,x1,y0,y1,z0,z1} (MNI mm),
  // cut: remove the brain on one side of every plane (with several planes, the removed part is their intersection: a corner).
  setPlanes(planes, ext, cut) {
    this.planes = planes || []; this.planeCut = !!cut; this.planeObjs = this.planeObjs || {};
    const cx = (ext.x0 + ext.x1) / 2, cy = (ext.y0 + ext.y1) / 2, cz = (ext.z0 + ext.z1) / 2;
    for (const k of ['ax', 'co', 'sa']) {
      const p = this.planes.find(q => q.ax === k); let o = this.planeObjs[k];
      if (!p) { if (o) o.visible = false; continue; }
      if (!o) {
        // v2.13: the plane is cropped to the brain (plus a small margin) instead of the whole MRI volume
        const B = this.box0, m = 4, X0 = Math.max(ext.x0, B.min.x - m), X1 = Math.min(ext.x1, B.max.x + m), Y0 = Math.max(ext.y0, -B.max.z - m), Y1 = Math.min(ext.y1, -B.min.z + m),
          Z0 = Math.max(ext.z0, B.min.y - m), Z1 = Math.min(ext.z1, B.max.y + m), fx = v => (v - ext.x0) / (ext.x1 - ext.x0), fy = v => (v - ext.y0) / (ext.y1 - ext.y0), fz = v => (v - ext.z0) / (ext.z1 - ext.z0);
        const U = k === 'ax' ? [fx(X0), fx(X1), fy(Y0), fy(Y1)] : k === 'co' ? [fx(X0), fx(X1), fz(Z0), fz(Z1)] : [1 - fy(Y1), 1 - fy(Y0), fz(Z0), fz(Z1)];
        const FW = k === 'sa' ? ext.y1 - ext.y0 : ext.x1 - ext.x0, FH = k === 'ax' ? ext.y1 - ext.y0 : ext.z1 - ext.z0;
        const g = new THREE.PlaneGeometry(FW * (U[1] - U[0]), FH * (U[3] - U[2]));
        g.translate(FW * ((U[0] + U[1]) / 2 - 0.5), FH * ((U[2] + U[3]) / 2 - 0.5), 0);
        const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, U[0] + uv.getX(i) * (U[1] - U[0]), U[2] + uv.getY(i) * (U[3] - U[2]));
        if (k === 'ax') g.rotateX(-Math.PI / 2); else if (k === 'sa') g.rotateY(-Math.PI / 2);
        const tex = new THREE.CanvasTexture(p.canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
        const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }); // v2.13: full MRI plane, no alpha cut-outs
        o = this.planeObjs[k] = new THREE.Mesh(g, mat); o.renderOrder = 2; this.scene.add(o);
      } else if (o.material.map.image !== p.canvas || o.userData.w !== p.canvas.width || o.userData.h !== p.canvas.height) {
        // v2.13: a new texture whenever the canvas changes size (the 0.5 mm slices arrive later at twice the size; a WebGL texture
        // cannot change size in place, so updating the old one left the plane dark or stale)
        o.material.map.dispose(); o.material.map = new THREE.CanvasTexture(p.canvas); o.material.map.colorSpace = THREE.SRGBColorSpace; o.material.map.anisotropy = 4; o.material.needsUpdate = true;
      } else o.material.map.needsUpdate = true;
      o.userData.w = p.canvas.width; o.userData.h = p.canvas.height;
      if (k === 'ax') o.position.set(cx, p.mm, -cy); else if (k === 'co') o.position.set(cx, cz, -p.mm); else o.position.set(p.mm, cz, -cy);
      o.visible = true;
    }
    // v2.13: by default keep the larger part of the brain (so moving a slice to the edge never leaves a thin floating sliver);
    // "Flip" keeps the other part
    const C = this.box0.getCenter(new THREE.Vector3()), big = { ax: p => p.mm < C.y, co: p => p.mm < -C.z, sa: p => p.mm > C.x };
    this.clipPlanes = this.planeCut ? this.planes.map(p => {
      const f = (!!p.flip !== big[p.ax](p)) ? -1 : 1;
      if (p.ax === 'ax') return new THREE.Plane(new THREE.Vector3(0, -f, 0), f * p.mm);   // keep below (flip: above)
      if (p.ax === 'co') return new THREE.Plane(new THREE.Vector3(0, 0, f), f * p.mm);    // keep behind (flip: in front)
      return new THREE.Plane(new THREE.Vector3(f, 0, 0), -f * p.mm);                       // keep right of the plane (flip: left)
    }) : [];
    this.apply();
    // v2.33 when the slices start to cut the brain (or another slice joins), look into the opening: with the usual view from the left
    // the removed corner was on the far side and nothing seemed to have been cut
    const nCut = this.clipPlanes.length, before = this.nCut || 0; this.nCut = nCut;
    if (nCut > before && this.controls && this.ready && !this.framed && !this.fitted && !this.spineOn) {
      const v = new THREE.Vector3(); for (const q of this.clipPlanes) v.sub(q.normal);
      if (nCut === 1) v.add(new THREE.Vector3(v.x ? 0 : -0.55, v.y ? 0 : 0.3, v.z ? 0 : -0.35)); else v.y = v.y > 0 ? 0.75 : v.y < 0 ? -0.75 : 0.3;
      this.fly(this.center, this.radius * 2.6, v.normalize(), 1000);
    }
  }
  // cranial nerves: 'show' (with the brain), 'hide', 'iso' (nerves and their nuclei with a see-through brainstem only)
  setNerves(mode) { this.nerveMode = mode; if (mode !== 'hide' && this.opts.labels) this.ensureSkull('a'); this.apply(); if (mode === 'iso') this.fit('front'); else if (this.fitted) this.unfit(); }
  // layers: {cortex, deep, brainstem, cerebellum, nerves, tracts, ventricles} -> false hides that group (focused structures stay visible)
  setLayers(L) {
    // the page passes the same (mutated) layers object each time, so remember the spine state here
    const was = !!this.spineOn; this.layers = L || {}; this.spineOn = !!(this.layers.spine || this.layers.peripheral); if (this.layers.arteries) this.ensureArteries();
    if (this.layers.skull) this.ensureSkull();
    if (this.layers.muscles) this.ensureSoft();
    if (this.layers.muscles) this.ensureSkull();   // v2.31.1: the eyes show with the muscles
    if (this.layers.meninges) this.ensureMeninges();
    if (this.layers.veins) this.ensureVeins(); if (this.layers.ventricles && this.flowOn !== false) this.ensureMeninges();
    const wasB = !!this.bodyOn; this.bodyOn = !!this.layers.body; if (this.bodyOn && (this.layers.organs || this.layers.arteries)) this.ensureOrgans(); NV_U.uFar.value = this.bodyOn ? 1 : 0;
    if (this.bodyOn && !wasB) Promise.all([this.ensureBody(), this.ensureSpine(), this.layers.organs || this.layers.arteries ? this.ensureOrgans() : null, this.layers.arteries ? this.ensureArteries() : null, this.layers.skull ? this.ensureSkull() : null]).then(() => { if (this.bodyOn) { this.spineView(true); if (this.arc && this.arc.route) this.routeFrame(this.arc.box); else this.frameFocus(); } });
    else if (this.bodyOn && !!this.layers.trunk !== !!this.trunkOn) Promise.all([this.ensureBody(), this.ensureOrgans()]).then(() => { if (this.bodyOn && !Object.keys(this.focus).length && !this.arc) this.spineView(true); });
    else if (!this.bodyOn && wasB) { if (this.spineOn) this.spineView(true); else this.spineView(false); }
    else if (this.spineOn && !was) this.ensureSpine().then(() => { if (this.spineOn) { this.spineView(true); this.frameFocus(); } }); else if (!this.spineOn && was) this.spineView(false);
    this.trunkOn = this.bodyOn && !!this.layers.trunk;
    this.apply(); this.headFrame();
  }
  // v2.33 head layers on (muscles, skull, peel): step back so the whole head is in the frame, face included, keeping the
  // viewing direction; off again: back to the brain. Not while a structure is chosen, the spine is shown or the view is fitted.
  headFrame() {
    if (!this.opts.frame || !this.controls || this.bm4) return;
    const Lz = this.layers || {}, on = !!(Lz.muscles || Lz.skull || this.peel != null), was = !!this.headOn;
    if (on === was) return; this.headOn = on;
    const free = () => !this.disposed && !this.spineOn && !this.fitted && !this.framed && !Object.keys(this.focus).length;
    if (!on) { if (this.headFlown && free()) this.fly(this.center0 || this.center, (this.radius0 || this.radius) * 2.6, null, 1000); this.headFlown = false; return; }
    this.ensureSkull().then(() => {
      if (!this.headOn || !free() || !(this.sklLoad && this.sklLoad.bok)) return;
      const H = this.headFit(); if (!H) return;
      this.headFlown = true; this.fly(H.c, H.d, null, 1000);
    });
  }
  // centre and camera distance that show the whole skull
  headFit() {
    if (!this.headBox) { if (!(this.sklLoad && this.sklLoad.bok)) return null; const b = new THREE.Box3(); for (const m of this.skl) if (m.userData.skull === 'bone' || m.userData.skull === 'tooth') b.union(new THREE.Box3().setFromBufferAttribute(m.geometry.attributes.position)); if (b.isEmpty()) return null; this.headBox = b; }
    const sz = this.headBox.getSize(new THREE.Vector3()), t = Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2), w = Math.max(sz.x, sz.z);
    return { c: this.headBox.getCenter(new THREE.Vector3()), d: Math.max(sz.y / 2 / t, w / 2 / t / this.camera.aspect) * 1.1 + w / 2 };
  }
  // v2.33 an open control panel covers the left of a wide viewer: shift the picture (not the camera) so the model stays in view
  watchPanels() {
    const ps = [...this.el.querySelectorAll('.b3pnl')]; if (!ps.length || !window.MutationObserver) return;
    const upd = () => { const p = ps.find(x => !x.hidden && x.offsetWidth), W = this.el.clientWidth;
      const w = p ? p.offsetLeft + p.offsetWidth : 0, on = p && W >= 700 && p.offsetHeight > 160 && W - w > 260;
      this.shiftTo = on ? (p.offsetLeft < W / 2 ? 1 : -1) * w / 2 : 0; this.dirty = true;
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) { this.shift = this.shiftTo; this.applyShift(); } };
    this.panelMO = new MutationObserver(upd); ps.forEach(p => this.panelMO.observe(p, { attributes: true, attributeFilter: ['hidden'] })); this.panelUpd = upd;
  }
  applyShift() { const W = this.el.clientWidth, H = this.el.clientHeight, x = this.shift || 0; if (!W || !H) return;
    if (Math.abs(x) < 0.5) this.camera.clearViewOffset(); else {
      const k = 1 + (Math.min(1.65, W / (W - 2 * Math.abs(x))) - 1) * Math.min(1, Math.abs(x) / Math.max(1, Math.abs(this.shiftTo || x)));   // and step back a little, so it also fits the free part
      this.camera.setViewOffset(W, H, -x * k - (k - 1) * W / 2, -(k - 1) * H / 2, W * k, H * k); }
    this.dirty = true; }
  // v2.16 spine on: frame brain and spine together (no floor shadow, wider zoom range); off: back to the brain
  spineView(on) {
    if (this.fitted && this.center0) { this.center = this.center0; this.radius = this.radius0; }
    if (on) {
      this.shadowOn = false; this.fit('left');
      // a tall subject: fit its height to the vertical field of view (plus a margin), seen from the left and slightly in front
      const box = new THREE.Box3(), trunk = this.bodyOn && this.layers.trunk && this.org; if (trunk) { for (const m of this.org) box.union(new THREE.Box3().setFromBufferAttribute(m.geometry.attributes.position)); }
      else for (const m of this.meshes) if (m.userData.tw ? m.userData.tw.to.v : m.visible) box.union(new THREE.Box3().setFromBufferAttribute(m.geometry.attributes.position));
      const sz = box.getSize(new THREE.Vector3()), fov = THREE.MathUtils.degToRad(this.camera.fov) / 2;
      const dist = Math.max(sz.y / 2 / Math.tan(fov), (this.bodyOn ? sz.x : sz.z) / 2 / Math.tan(fov) / Math.max(0.5, this.camera.aspect)) * 1.12;
      this.setLimits(this.center, this.radius, Math.max(this.radius * 14, dist * 3));
      this.fly(box.getCenter(new THREE.Vector3()), dist, (this.bodyOn ? new THREE.Vector3(-0.34, 0.05, -1) : new THREE.Vector3(-1, 0.04, -0.28)).normalize(), 1100);
    }
    else { this.shadowOn = true; if (this.fitted) this.unfit(); }
  }
  // v4.3 the deep structures of the brain (nuclei, white matter, ventricles) and, on them, the fibres
  ensureDeep() {
    return this.deepP || (this.deepP = this.D.deep().then(buf => {
      if (this.disposed) return;
      this.addBrain(this.mf.meshes.filter(me => !partA(me)), buf); this.deepOn = true;
      if (this.ready) { this.apply(); if (Object.keys(this.focus).length) this.setFocus(this.focus, this.sel); }
      if (!this.bodyFirst && this.opts.fibres !== false) this.ensureFibres();
    }).catch(() => { this.deepP = null; }));
  }
  ensureFibres() {
    return this.fibP || (this.fibP = this.ensureDeep().then(() => this.D.fib()).then(fb => {
      if (!fb || this.disposed || this.fibsAdded) return; this.fibsAdded = true;
      for (const fe of this.mf.fibers) {
        const host = (this.byId[fe.id] || []).find(m => m.userData.side === fe.side); if (!host) continue;
        const L = fiberObject(fe, fb); host.add(L); host.userData.fib = L; this.fibs = this.fibs || []; this.fibs.push(L);
      }
      if (this.ready) this.apply();
    }));
  }
  // v4.3 a file in two parts: 'a' = nerves (and eyes), 'b' = bones, discs, muscles, arteries; without a name both
  both(k, fn, part) {
    const L = this[k + 'Load'] = this[k + 'Load'] || {}, one = q => L[q] || (L[q] = this.secLoad({ spn: 'spine', bod: 'body', skl: 'skull' }[k], q).then(S => { if (S && !this.disposed) { fn(S, this[k] = this[k] || [], q); L[q + 'ok'] = true; } }).catch(() => { L[q] = null; }));
    return part ? one(part) : Promise.all([one('a'), one('b')]);
  }
  // v4.4 one file (or one part of it): the light copy while the atlas shows the body, otherwise the full one
  secLoad(sec, part) {
    const m = this.mf[sec]; if (!m) return Promise.resolve(null); const full = () => this.fullFile(sec, part);
    if (!(this.opts.body && this.bm4 !== null && FARSEC.has(sec)) || (part ? PARTS[sec] && PARTS[sec]['p' + part] : FULLF[sec])) return full();
    return farSec(sec, m.meshes, part).then(F => ({ mf: Object.assign({}, m, { meshes: F.meshes, flow: [] }), buf: F.buf, meshes: F.meshes, far: true })).catch(full);
  }
  fullFile(sec, part) {
    if (part) return loadPart(this.mf, sec, part);
    const L = { arteries: loadArteries, veins: loadVeins, soft: loadSoft, organs: loadOrgans }[sec], S = this.mf[sec];
    return FULLF[sec] || (FULLF[sec] = (L ? L(this.mf) : meshBin(sec, S.file, S.meshes, S.bytes).then(buf => ({ mf: S, buf, meshes: S.meshes }))).catch(e => { FULLF[sec] = null; throw e; }));
  }
  // moving blood: its lines are part of the full files (from far away nobody could see it)
  flowFor(sec, S) {
    if (S.far || (this.flowOK = this.flowOK || {})[sec]) return; this.flowOK[sec] = true;
    if (sec === 'body') this.addParticles('art_body', particleLines(S.mf.flow || [], S.buf), 'bodyart', 1800);
    if (sec === 'veins') for (const e of S.mf.flow || []) this.addParticles('vein', particleLines([e], S.buf), 'vein', 2200);
    if (sec === 'arteries') for (const e of S.mf.flow || []) this.addParticles('art_' + e.grp, particleLines([e], S.buf), 'artery', e.grp === 'br' ? 5000 : 2600);
  }
  // full detail for everything of one file that is on show as a light copy; built in short steps, so that the page stays responsive
  fullSec(sec, part) {
    const k = sec + (part || ''), H = this.fullP = this.fullP || {}; if (H[k]) return H[k];
    return (H[k] = (async () => {
      const all = sec === 'brain' ? this.mf.meshes : this.mf[sec].meshes, S = sec === 'brain' ? { buf: await this.D.full(), mf: {} } : await this.fullFile(sec, part), A = k === 'skullb' ? await loadSkullAO(this.mf).catch(() => null) : null;
      let t = performance.now();
      for (const m of this.meshes.slice()) {
        const l = m.geometry.lod; if (!l || m.hi4 || l.sec !== sec || (part && partA(all[l.i]) !== (part === 'a'))) continue;
        const me = all[l.i], g = buildGeo(sec, me, S.buf);
        if (sec === 'skull' && farAO(me)) { const a = A && A.list.find(q => q.id === me.id && q.side === me.side && q.nv === me.nv); g.setAttribute('color', a ? skullTint(a, A.buf) : new THREE.BufferAttribute(new Float32Array(me.nv * 3).fill(1), 3)); }
        m.lo4 = m.geometry; m.hi4 = g;
        if (performance.now() - t > 8) { await new Promise(r => setTimeout(r, 0)); if (this.disposed) return; t = performance.now(); }
      }
      if (sec === 'skull' && part === 'b') this.aoDone = true;
      this.flowFor(sec, S); this.lodAt = 0; this.apply();
    })().catch(() => { setTimeout(() => { H[k] = null; }, 8000); }));
  }
  isNear() {
    if (!this.bm4 || this.dive4 || this.fillNow) return true;
    return this.renderer.domElement.height / (2 * this.camera.position.distanceTo(this.controls.target) * Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2)) > 1.5;   // picture points per millimetre
  }
  // which copy to draw: checked five times a second while the picture changes, never during a camera flight
  tickLod(now) {
    if (this.opts.body && (this.bm4 === undefined || this.lodHold)) return;
    // v4.26 a slow computer draws the light copies while the view moves; the full ones are back 0.2 s after it stands still
    const cp = this.camera.position, ct = this.controls ? this.controls.target : cp; if (!this.mvP) { this.mvP = cp.clone(); this.mvT = ct.clone(); } if (this.mvP.distanceToSquared(cp) > 1e-4 || this.mvT.distanceToSquared(ct) > 1e-4) { this.mvP.copy(cp); this.mvT.copy(ct); this.mvAt = now; }
    const coarse = !!(this.slow && (now - (this.mvAt || -1e9) < 200 || this.flight)), turned = coarse !== !!this.coarse; this.coarse = coarse; if (turned) this.lodAt = 0;
    if (this.flight) { this.dirty = true; if (!(coarse && turned)) { this.lodAt = 0; return; } }
    if (this.lodAt && now - this.lodAt < 200) return; this.lodAt = now; const close = this.nearNow = this.isNear(), near = close && !coarse, need = new Set();
    if (near) { this.camera.updateMatrixWorld(); LODF.setFromProjectionMatrix(LODM.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse)); }
    for (const m of this.meshes) {
      if (!near) { if (m.lo4 && m.geometry !== m.lo4 && !m.userData.ix4) { m.geometry = m.lo4; this.lookN++; if (m.userData.sys === 'cortex') this.paintNet(m); this.dirty = true; } continue; }
      if (!m.geometry.lod) continue;
      if (m.hi4) { m.geometry = m.hi4; this.lookN++; if (m.userData.sys === 'cortex') this.paintNet(m); this.dirty = true; continue; }
      if (!m.visible || m.material.opacity < 0.35 || !LODF.intersectsObject(m)) continue;
      const l = m.geometry.lod, F = l.sec === 'brain' ? this.mf : this.mf[l.sec]; need.add(l.sec + ({ brain: 1, spine: 1, body: 1, skull: 1 }[l.sec] ? partA(F.meshes[l.i]) ? '|a' : '|b' : '|'));
    }
    for (const q of need) { const [a, b] = q.split('|'); this.fullSec(a, b || undefined); }
  }
  ensureSpine(part) {
    return this.both('spn', S => {
      for (const me of S.meshes) {
        const g = buildGeo('spine', me, S.buf);
        const m = new THREE.Mesh(g, spineMaterial(me)); m.userData = { id: me.id, side: me.side, spine: me.kind, art: me.kind === 'artery' };
        if (me.kind === 'dura' || me.kind === 'muscle') m.renderOrder = 4;
        m.visible = false; this.group.add(m); this.meshes.push(m); this.spn.push(m); (this.byId[me.id] = this.byId[me.id] || []).push(m);
      }
      if (S.meshes.some(x => x.kind === 'artery')) { this.arts = this.arts || []; ART_U.uPulse.value = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1; }
      this.apply(); if (this.opts.onSpine) this.opts.onSpine();
    }, part);
  }
  ensureBody(part) {
    return this.both('bod', (S, _, q) => {
      for (const me of S.meshes) {
        const g = buildGeo('body', me, S.buf);
        const m = new THREE.Mesh(g, spineMaterial(me)); m.userData = { id: me.id, side: me.side, spine: me.kind, body: true, bn: me.bn, art: me.kind === 'artery' };
        m.visible = false; this.group.add(m); this.meshes.push(m); this.bod.push(m); (this.byId[me.id] = this.byId[me.id] || []).push(m);
      }
      if (q === 'b') this.flowFor('body', S);
      ART_U.uPulse.value = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1;
      this.apply(); if (this.opts.onBody) this.opts.onBody();
    }, part);
  }
  ensureOrgans() {
    if (this.org || !this.mf.organs) return Promise.resolve();
    if (this.orgLoading) return this.orgLoading;
    this.orgLoading = this.secLoad('organs').then(S => {
      if (!S || this.disposed) return;
      this.org = [];
      for (const me of S.mf.meshes) {
        const m = new THREE.Mesh(buildGeo('organs', me, S.buf), spineMaterial(me)); m.userData = { id: me.id, side: me.side, spine: 'organ', body: true, bn: me.bn, mat: me.mat };
        m.visible = false; this.group.add(m); this.meshes.push(m); this.org.push(m); (this.byId[me.id] = this.byId[me.id] || []).push(m);
      }
      this.heart = [...(this.byId.heart || []), ...(this.byId.heart_valves || []), ...(this.byId.conduction_system || [])]; this.beatOK = !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      this.apply(); if (this.opts.onBody) this.opts.onBody();
    }).catch(() => { this.orgLoading = null; });
    return this.orgLoading;
  }
  ensurePaths() {
    if (this.pths || !this.mf.paths) return Promise.resolve();
    if (this.pthLoading) return this.pthLoading;
    this.pthLoading = loadPaths(this.mf).then(P => {
      if (!P || this.disposed) return;
      this.pths = [];
      for (const fe of P.mf.entries) {
        const L = fiberObject(fe, P.buf), u = L.material.uniforms;
        u.uDec.value = 0; u.uCol.value.set(PATHCOL[fe.side] || '#ffffff');
        L.userData = { kind: 'path', id: fe.id, side: fe.side, tgt: 0 }; L.renderOrder = 7;
        this.group.add(L); this.pths.push(L); this.fibs = this.fibs || []; this.fibs.push(L);
      }
      const G = this.pathMarks = new THREE.Group(); this.group.add(G);
      for (const id in P.mf.marks) for (const p of P.mf.marks[id]) {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('#ffffff'), depthTest: false, transparent: true, sizeAttenuation: false, opacity: 0 }));
        sp.position.set(p[0], p[2], -p[1]); sp.scale.set(0.03, 0.03, 1); sp.renderOrder = 9; sp.userData = { id, ph: Math.random() * 6.28 }; sp.visible = false; G.add(sp);
      }
      if (this.opts.labels && !this.pleg) { const d = this.pleg = document.createElement('div'); d.className = 'b3pleg';
        d.innerHTML = '<span><i style="background:' + PATHCOL.L + '"></i>Starts on the left</span><span><i style="background:' + PATHCOL.R + '"></i>Starts on the right</span><span><i class="x"></i>Crossing</span>'; this.el.appendChild(d); }
      this.apply();
    }).catch(() => { this.pthLoading = null; });
    return this.pthLoading;
  }
  ensureSkull(part) {
    return this.both('skl', (S, _, q) => {
      for (const me of S.meshes) {
        const g = buildGeo('skull', me, S.buf);
        const m = new THREE.Mesh(g, skullMaterial(me, g)); m.userData = { id: me.id, side: me.side, skull: me.kind, grp: me.grp, bn: me.bn };
        if (me.lod && me.ao !== undefined) m.material.vertexColors = true;
        if (me.kind === 'cornea') m.renderOrder = 5;
        m.visible = false; this.group.add(m); this.meshes.push(m); this.skl.push(m); (this.byId[me.id] = this.byId[me.id] || []).push(m);
      }
      if (q === 'b' && !S.far) this.skullAO(); this.apply(); if (this.opts.onSkull) this.opts.onSkull();
    }, part);
  }
  ensureSoft() {
    if (this.sft || !this.mf.soft) return Promise.resolve();
    if (this.sftLoading) return this.sftLoading;
    this.sftLoading = this.secLoad('soft').then(S => {
      if (!S || this.disposed) return;
      this.sft = [];
      for (const me of S.mf.meshes) {
        const g = buildGeo('soft', me, S.buf);
        const m = new THREE.Mesh(g, softMaterial(me)); m.userData = { id: me.id, side: me.side, soft: me.kind };
        m.visible = false; this.group.add(m); this.meshes.push(m); this.sft.push(m); (this.byId[me.id] = this.byId[me.id] || []).push(m);
      }
      this.apply(); if (this.opts.onSoft) this.opts.onSoft();
    }).catch(() => { this.sftLoading = null; });
    return this.sftLoading;
  }
  // v2.31 baked ambient occlusion on the skull, jaw and teeth (vertex colours), matched by id, side and vertex count
  skullAO() {
    if (this.aoDone || !this.mf.soft) return;
    this.aoDone = true;
    loadSkullAO(this.mf).then(A => {
      if (!A || this.disposed) return;
      for (const a of A.list) for (const m of this.byId[a.id] || []) {
        if (m.userData.side !== a.side || !m.userData.skull || m.geometry.attributes.position.count !== a.nv) continue;
        m.geometry.setAttribute('color', skullTint(a, A.buf)); m.material.vertexColors = true; m.material.needsUpdate = true;
      }
      this.dirty = true;
    }).catch(() => { this.aoDone = false; });
  }
  setBones(mode) { this.boneMode = mode; this.apply(); }
  // v2.23 cranial nerves: show the origins (brainstem to the skull openings), the branches outside the skull, or both
  // v2.24 arteries in two parts (main arteries / smaller branches) and the moving particles (blood and CSF)
  setArteryParts(main, br) { this.aMain = main !== false; this.aBr = !!br; this.apply(); }
  setFlow(on) { this.flowOn = !!on; if (on && this.layers && this.layers.ventricles) this.ensureMeninges(); this.apply(); }
  addParticles(key, lines, kind, cap) {
    if (!lines.length) return; this.pfx = this.pfx || {};
    const P = new Particles(lines, kind, cap); this.pfx[key] = P; this.group.add(P.obj);
  }
  // v2.25 animated reflex arc: a light runs from the receptor through the afferent limb and the centre to the effector, and each
  // limb glows as the light passes. stages: [[structure ids], ...] in order; cols: one colour per stage. null stops it.
  playArc(stages, cols, labels) {
    this.routeTok = null;
    if (this.arcLine) { this.group.remove(this.arcLine); this.arcLine.geometry.dispose(); this.arcLine.material.dispose(); this.arcLine = null; }
    if (this.arcTail) { this.arcTail.forEach(s => { this.group.remove(s); s.material.dispose(); }); this.arcTail = null; }
    if (this.arcSpark) { this.group.remove(this.arcSpark); if (!this.arc || !this.arc.route) this.arcSpark.material.map.dispose(); this.arcSpark.material.dispose(); this.arcSpark = null; }
    if (this.arcTags) { this.arcTags.forEach(t => { this.group.remove(t); t.material.map.dispose(); t.material.dispose(); }); this.arcTags = null; }
    const had = !!this.arc; this.arc = null;
    if (!stages) { if (had) this.apply(); return; }
    const vis = m => m.userData.tw ? m.userData.tw.to.v : m.visible;
    // v2.27: 'id@L' / 'id@R' = one side; 'id~near' = the vertex of id closest to the centre of structure near (e.g. the cord at C6)
    const box = (id, side) => { const ms = (this.byId[id] || []).filter(m => (side ? m.userData.side === side || m.userData.side === 'M' : m.userData.side !== 'L') && vis(m)); if (!ms.length) return null;
      const b = new THREE.Box3(); ms.forEach(m => { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); b.union(m.geometry.boundingBox); }); return b; };
    const cen = key => { const [k1, near] = key.split('~'), [id, side] = k1.split('@');
      if (near) { const nb = box(near); if (!nb) return null; const t = nb.getCenter(new THREE.Vector3()); let best = null, bd = 1e9;
        for (const m of (this.byId[id] || []).filter(vis)) { const P = m.geometry.attributes.position; for (let i = 0; i < P.count; i += 3) { const d = (P.getX(i) - t.x) ** 2 + (P.getY(i) - t.y) ** 2 + (P.getZ(i) - t.z) ** 2; if (d < bd) { bd = d; best = new THREE.Vector3(P.getX(i), P.getY(i), P.getZ(i)); } } }
        return best; }
      const b = box(id, side); return b ? b.getCenter(new THREE.Vector3()) : null; };
    const meshesOf = key => { const [k1] = key.split('~'), [id, side] = k1.split('@'); return (this.byId[id] || []).filter(m => !side || m.userData.side === side || m.userData.side === 'M'); };
    const pts = [], brk = [0], first = [];
    stages.forEach(st => { let f0 = null; st.forEach(id => { const c = cen(id); if (c && !f0) f0 = c; if (c && (!pts.length || pts[pts.length - 1].distanceTo(c) > 2)) pts.push(c); }); first.push(f0); brk.push(pts.length); });
    if (pts.length < 2) return;
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5);
    // where each stage begins along the curve (fraction of its length), from the control points
    const L = curve.getLengths(400), tot = L[L.length - 1], ui = i => { const u = i / Math.max(1, pts.length - 1); return L[Math.round(u * 400)] / tot; };
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,240,200,0.9)'); gr.addColorStop(1, 'rgba(255,200,120,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    const sp = this.arcSpark = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), depthTest: false, transparent: true, blending: THREE.AdditiveBlending }));
    sp.scale.set(9, 9, 1); sp.renderOrder = 12; this.group.add(sp);
    if (labels) this.arcTags = labels.map((tx, i) => { if (!tx || !first[i]) return null; const t = textSprite(tx, '#ffffff', 'rgba(20,24,32,0.82)');
      t.position.copy(first[i]); t.userData.k = i; this.group.add(t); return t; }).filter(Boolean);
    this.arc = { curve, stages: stages.map(st => st.flatMap(meshesOf)), cols: cols.map(c => new THREE.Color(c)),
                 starts: brk.slice(0, -1).map(i => ui(Math.min(i, pts.length - 1))), t0: performance.now() };
    this.dirty = true;
  }
  // v3.0 animated route: pts = one list of points (MNI mm) per step, ids = its structures ('id' or 'id@L'), col = one colour.
  // Loads what it needs, frames the whole route, then a light with a tail runs along it; onStep(k) reports the step reached.
  playRoute(pts, ids, col, onStep) {
    const tok = this.routeTok = {}, need = new Set(ids.flat().map(k => k.split('@')[0])), lob = k => (this.info[k] || {}).lobe;
    const L = [...need].map(k => (this.info[k] || {}).organ ? this.ensureOrgans() : (this.info[k] || {}).body ? this.ensureBody() : lob(k) === 'arteries' ? this.ensureArteries() : lob(k) === 'long pathways' ? this.ensurePaths() : SPINE_LOBES[lob(k)] ? this.ensureSpine() : lob(k) === 'cranial nerves' ? this.ensureSkull() : null);
    Promise.all([...L, this.layers && this.layers.body ? this.ensureBody() : null]).then(() => {
      if (this.disposed || this.routeTok !== tok) return;
      const V = pts.map(p => p.map(q => new THREE.Vector3(q[0], q[2], -q[1]))), all = V.flat(), brk = []; let n = 0;
      V.forEach(v => { brk.push(n); n += v.length; });
      this.playArc(null); this.routeTok = tok;
      const D = [0]; for (let i = 1; i < all.length; i++) D.push(D[i - 1] + all[i].distanceTo(all[i - 1]));
      const tot = D[D.length - 1], box = new THREE.Box3().setFromPoints(all);
      const at = u => { const d = u * tot; let i = 1; while (i < D.length - 1 && D[i] < d) i++; const k = (d - D[i - 1]) / Math.max(1e-6, D[i] - D[i - 1]); return all[i - 1].clone().lerp(all[i], Math.min(1, Math.max(0, k))); };
      const meshesOf = k1 => { const [id, side] = k1.split('@'); return (this.byId[id] || []).filter(m => !side || m.userData.side === side || m.userData.side === 'M'); };
      const mk = () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(col), depthTest: false, transparent: true, blending: THREE.NormalBlending, sizeAttenuation: false })); s.renderOrder = 12; this.group.add(s); return s; };
      this.arcTail = Array.from({ length: 14 }, mk); this.arcSpark = mk();
      const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('#ffffff'), depthTest: false, transparent: true, sizeAttenuation: false })); core.renderOrder = 13; this.arcTail.push(core); this.group.add(core);
      // one unbroken guide line: from far away a nerve is thinner than a pixel and would look dashed
      this.arcLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(all), new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.75, depthTest: false, depthWrite: false }));
      this.arcLine.renderOrder = 11; this.arcLine.raycast = () => {}; this.group.add(this.arcLine);
      this.arc = { route: true, box, at, tot, stages: ids.map(st => st.flatMap(meshesOf)), cols: ids.map(() => new THREE.Color(col)), starts: brk.map(i => D[Math.min(i, D.length - 1)] / tot), t0: performance.now() + 900,
                   T: Math.min(11, 4 + tot / 260), onStep, last: -1, still: window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches };
      this.routeFrame(box); this.dirty = true;
    });
  }
  routeFrame(box) {
    const sz = box.getSize(new THREE.Vector3()), fov = THREE.MathUtils.degToRad(this.camera.fov) / 2;
    const d = Math.max((sz.y + 60) / 2 / Math.tan(fov), (Math.max(sz.x, 0.5 * sz.z) + 80) / 2 / Math.tan(fov) / this.camera.aspect) * 1.12 + sz.z / 2;
    this.setLimits(this.center, this.radius, Math.max(this.radius * 14, d * 3));
    this.fly(box.getCenter(new THREE.Vector3()), d, new THREE.Vector3(-0.42, 0.04, -1).normalize(), 1200);
  }
  tickRoute(now) {
    const A = this.arc, t = Math.max(0, (now - A.t0) / 1000), cyc = A.T + 1.6, ph = A.still ? A.T : t % cyc, u = Math.min(1, ph / A.T), e = Math.max(0, 1 - Math.max(0, ph - A.T - 0.6) / 0.8);
    const S = 0.02; this.arcSpark.position.copy(A.at(u)); this.arcSpark.scale.set(S, S, 1); this.arcSpark.material.opacity = A.still ? 0 : e;
    this.arcTail.forEach((s, i) => { if (i === this.arcTail.length - 1) { s.position.copy(this.arcSpark.position); s.scale.set(S * 0.42, S * 0.42, 1); s.material.opacity = A.still ? 0 : e; return; }
      const b = u - (i + 1) * 0.0085; s.position.copy(A.at(Math.max(0, b))); const q = S * (0.8 - 0.045 * i); s.scale.set(q, q, 1); s.material.opacity = A.still || b <= 0 ? 0 : e * 0.75 * (1 - i / 14); });
    let k = 0; A.starts.forEach((s0, i) => { if (u >= s0 - 1e-6) k = i; });
    if (k !== A.last) { A.last = k; if (A.onStep) A.onStep(A.still ? 99 : k); }
    A.stages.forEach((ms, i) => { const on = A.still ? 0.45 : i === k ? 0.9 : i < k ? 0.4 : 0.05;
      for (const m of ms) { const mt = m.material; if (!mt || !mt.emissive) continue; mt.emissive.copy(A.cols[i]); mt.emissiveIntensity = on; } });
  }
  tickArc(now) {
    if (this.arc.route) return this.tickRoute(now);
    const A = this.arc, T = 4.2, ph = ((now - A.t0) / 1000 % T) / T, u = Math.min(1, ph / 0.82);
    this.arcSpark.position.copy(A.curve.getPointAt(u)); this.arcSpark.material.opacity = ph < 0.86 ? 1 : Math.max(0, 1 - (ph - 0.86) / 0.1);
    let k = 0; A.starts.forEach((s0, i) => { if (u >= s0) k = i; });
    if (this.arcTags) this.arcTags.forEach(t => { t.material.opacity = t.userData.k <= k ? 1 : 0.25; });
    A.stages.forEach((ms, i) => { const on = i === k ? 0.85 : i < k ? 0.3 : 0.08;
      for (const m of ms) { const mt = m.material; if (!mt || !mt.emissive) continue; mt.emissive.copy(A.cols[i]); mt.emissiveIntensity = on; } });
  }
  // v2.25 cross-section of the cord in 3D at one segment: outline, grey matter and the tracts (each clickable: its pathway)
  // L: a level of cord_sections.json (p, eu, ev: where the section lies; outline, grey, tracts in mm), tmap: tract id -> {id, c, name}
  setCordSection(L, tmap) {
    if (this.cordSec) { this.cordSec.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); this.group.remove(this.cordSec); this.cordSec = null; }
    if (!L) { this.dirty = true; return; }
    const G = this.cordSec = new THREE.Group(); G.renderOrder = 8;
    const o = new THREE.Vector3(L.p[0], L.p[2], -L.p[1]), eu = new THREE.Vector3(L.eu[0], L.eu[2], -L.eu[1]), ev = new THREE.Vector3(L.ev[0], L.ev[2], -L.ev[1]);
    const nrm = new THREE.Vector3().crossVectors(eu, ev).normalize();
    const at = (x, y, d) => o.clone().addScaledVector(eu, x).addScaledVector(ev, y).addScaledVector(nrm, d || 0);
    let nOrd = 0;   // drawn in order: outline, grey matter, tracts, ring
    const flat = (pts, col, d, op, id, name) => {
      const sh = new THREE.Shape(pts.map(q => new THREE.Vector2(q[0], q[1])));
      const g = new THREE.ShapeGeometry(sh, 2), pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) { const w = at(pos.getX(i), pos.getY(i), d); pos.setXYZ(i, w.x, w.y, w.z); }
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, side: THREE.DoubleSide, depthTest: false, depthWrite: false }));
      m.renderOrder = 8 + (++nOrd); if (id) m.userData = { id, name }; G.add(m); return m;
    };
    const ell = (cx, cy, rx, ry) => { const P = []; for (let k = 0; k < 40; k++) { const a = k / 40 * Math.PI * 2; P.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]); } return P; };
    // drawn a little larger than life (x2.2) and lifted off the cord so it can be read and tapped
    const S = 2.2, sc = P => P.map(q => [q[0] * S, q[1] * S]);
    flat(sc(L.outline), '#efe7da', 0.0, 0.96);
    flat(sc(L.grey), '#bf927c', 0.02, 1);
    for (const tr of L.tracts) { const t = tmap[tr.id]; if (!t) continue;
      for (const sx of [-1, 1]) flat(sc(ell(sx * tr.cu, tr.cv, tr.ru, tr.rv)), t.c, 0.04, 0.9, t.id, t.name); }
    const ring = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(sc(L.outline).map(q => at(q[0], q[1], 0.05))), new THREE.LineBasicMaterial({ color: '#7d7264', depthTest: false }));
    ring.renderOrder = 9 + (++nOrd); G.add(ring);
    this.group.add(G); this.dirty = true; this.cordSecAt = o.clone();
    // v2.25 frame the section face-on from above and a little in front, close enough to read the tracts
    const up = nrm.y < 0 ? nrm.clone().negate() : nrm.clone(), dir = up.multiplyScalar(0.85).add(new THREE.Vector3(0, 0, -0.45)).normalize();
    this.group.updateMatrixWorld(); this.fly(this.group.localToWorld(o.clone()), 70, dir, 1100);
  }
  setNerveParts(orig, br) { this.nOrig = orig !== false; this.nBr = !!br; if (this.nBr) this.ensureSkull(); this.apply(); }
  // v2.26 eyes, inner ear, face and neck muscles and glands: their own switch, independent of the nerve branches
  setFace(on) { this.face = !!on; if (this.face) this.ensureSkull(); this.apply(); }
  ensureVeins() {
    if (this.vns || !this.mf.veins) return Promise.resolve();
    if (this.vnsLoading) return this.vnsLoading;
    this.vnsLoading = this.secLoad('veins').then(V => {
      if (!V || this.disposed) return;
      this.vns = [];
      for (const me of V.mf.meshes) {
        const m = new THREE.Mesh(buildGeo('veins', me, V.buf), veinMaterial(me)); m.userData = { id: me.id, side: me.side, vein: me.kind };
        if (me.id === 'cavernous_sinus') m.renderOrder = 5;
        m.visible = false; this.group.add(m); this.meshes.push(m); this.vns.push(m); (this.byId[me.id] = this.byId[me.id] || []).push(m);
      }
      this.flowFor('veins', V);
      ART_U.uPulse.value = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1; this.arts = this.arts || [];
      this.apply(); if (this.opts.onVeins) this.opts.onVeins();
    }).catch(() => { this.vnsLoading = null; });
    return this.vnsLoading;
  }
  // k = null: off; 0..8: how many layers are off (see PEEL_ON)
  setPeel(k) { this.peel = k; if (k != null) { this.ensureSoft(); this.ensureSkull(); this.ensureMeninges(); this.ensureVeins(); } this.apply(); this.headFrame(); }
  peelCat(m, inf) {
    const u = m.userData;
    if (u.soft) return 'muscle';
    if (u.skull === 'muscle' && HEAD_MUS[u.id]) return 'muscle';
    if (u.art && (inf.src === 'neckartery')) return 'xart';
    if (u.skull) return u.skull === 'bone' || u.skull === 'tooth' ? 'skull' : null;
    if (u.men) return u.men === 'dura' || u.men === 'fold' || u.men === 'granulation' ? 'dura' : u.men === 'arachnoid' ? 'arachnoid' : u.men === 'csf' ? 'csf' : u.men === 'pia' ? 'pia' : null;
    if (u.vein) return u.vein === 'sinus' ? 'dura' : u.vein === 'vein_sup' ? 'vsup' : u.vein === 'vein_deep' ? 'vdeep' : null;
    if (u.spine) return null;
    if (u.art) return 'art';
    const lb = inf.lobe;
    if (lb === 'brainstem' || lb === 'cranial nerves') return 'stem';
    if (PEEL_DEEP[lb]) return 'deep';
    if (CORTEX[lb] || lb === 'white matter') return 'cortex';
    return null;
  }
  ensureMeninges() {
    if (this.men || !this.mf.meninges) return Promise.resolve();
    if (this.menLoading) return this.menLoading;
    this.menLoading = loadMeninges(this.mf).then(S => {
      if (!S || this.disposed) return;
      this.men = []; this.csf = [];
      for (const me of S.mf.meshes) {
        const m = new THREE.Mesh(geometryFor(me, S.buf), meningesMaterial(me)); m.userData = { id: me.id, side: me.side, men: me.kind, win: !!me.win };
        m.renderOrder = (MEN_STYLE[me.kind] || {}).r || 4;
        m.visible = false; this.group.add(m); this.meshes.push(m); this.men.push(m); (this.byId[me.id] = this.byId[me.id] || []).push(m);
      }
      this.addParticles('csf', particleLines(S.mf.flow.filter(fe => fe.id !== 'csf_spinal'), S.buf), 'csf', 1400);
      this.addParticles('csf_spinal', particleLines(S.mf.flow.filter(fe => fe.id === 'csf_spinal'), S.buf), 'csf', 500);
      for (const fe of S.mf.flow) {
        const L = fiberObject(fe, S.buf), u = L.material.uniforms; u.uDec.value = 0; u.uCol.value.set(CSFCOL);
        L.userData = { kind: 'csf', id: fe.id, tgt: 0, spinal: fe.id === 'csf_spinal' }; L.renderOrder = 7;
        this.group.add(L); this.csf.push(L); this.fibs = this.fibs || []; this.fibs.push(L);
      }
      // labelled sites (HTML, so the page translator handles them): needle tips, conus, end of the dural sac, CSF openings
      if (this.opts.labels) {
        const box = this.menTagBox = document.createElement('div'); box.className = 'b3tags'; this.el.appendChild(box);
        this.menTags = [];
        for (const id in S.mf.marks) for (const p of S.mf.marks[id].slice(0, 1)) { // one label per site (left and right openings are mirror images)
          const t = document.createElement('span'); t.className = 'b3tag' + (id === 'lumbar_puncture' || id === 'foramen_magendie' ? ' lo' : id === 'epidural_injection' ? ' hi' : ''); t.textContent = MEN_MARK[id] || id; box.appendChild(t);
          this.menTags.push({ el: t, id, p: new THREE.Vector3(p[0], p[2], -p[1]), spinal: MEN_SPINAL.has(id) });
        }
      }
      this.apply(); if (this.opts.onMeninges) this.opts.onMeninges();
    }).catch(() => { this.menLoading = null; });
    return this.menLoading;
  }
  placeTags() {
    const W = this.el.clientWidth, H = this.el.clientHeight, v = new THREE.Vector3(), Lz = this.layers || {};
    for (const t of this.menTags) {
      // cistern names only while the subarachnoid space is the top layer of the peel; the other sites with the Meninges layer
      const show = MEN_CIST.has(t.id) ? this.peel === 4 : Lz.meninges && this.peel == null && (!t.spinal || this.spineOn);
      if (!show) { if (t.on) { t.el.style.opacity = 0; t.on = false; } continue; }
      v.copy(t.p).project(this.camera);
      if (v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) { t.el.style.opacity = 0; t.on = false; continue; }
      t.el.style.transform = 'translate(' + ((v.x + 1) / 2 * W).toFixed(1) + 'px,' + ((1 - v.y) / 2 * H).toFixed(1) + 'px)';
      t.el.style.opacity = 1; t.on = true;
    }
  }
  tickMarks(now) {
    for (const sp of this.pathMarks.children) { if (!sp.visible) continue; const k = sp.userData.on ? 1 : 0, o = sp.material.opacity + (k - sp.material.opacity) * 0.12;
      sp.material.opacity = o; const sc = 0.024 + 0.008 * Math.sin(now / 300 + sp.userData.ph); sp.scale.set(sc, sc, 1); if (!k && o < 0.02) sp.visible = false; }
  }
  // v2.9: load the artery meshes on first use (about 3 MB), then fade them in like any other structure
  ensureArteries() {
    if (this.artLoading || !this.mf.arteries) return this.artLoading || Promise.resolve();   // not this.arts: spine and veins create that list too
    this.artLoading = this.secLoad('arteries').then(A => {
      if (!A || this.disposed) return;
      this.arts = [];
      for (const me of A.mf.meshes) {
        const m = new THREE.Mesh(buildGeo('arteries', me, A.buf), arteryMaterial()); m.userData = { id: me.id, side: me.side, art: true, grp: me.grp || 'main' };
        m.visible = false; this.group.add(m); this.meshes.push(m); this.arts.push(m); (this.byId[me.id] = this.byId[me.id] || []).push(m);
      }
      this.flowFor('arteries', A);
      ART_U.uPulse.value = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1;
      this.apply(); if (this.opts.onArteries) this.opts.onArteries();
    }).catch(() => { this.artLoading = null; });
    return this.artLoading;
  }
  // frame the currently visible meshes (used for the nerves + brainstem view)
  fit(name) {
    const box = new THREE.Box3(); let n = 0;
    for (const m of this.meshes) { const vis = m.userData.tw ? m.userData.tw.to.v : m.visible; if (vis) { box.union(new THREE.Box3().setFromBufferAttribute(m.geometry.attributes.position)); n++; } }
    if (!n) return; this.fitted = true;
    const c = box.getCenter(new THREE.Vector3()), r = Math.max(20, box.getSize(new THREE.Vector3()).length() / 2);
    this.center0 = this.center0 || this.center.clone(); this.radius0 = this.radius0 || this.radius;
    this.center = c; this.radius = r; this.setLimits(c, r, r * 14); this.view(name || 'front');
  }
  unfit() { if (!this.center0) return; this.center = this.center0; this.radius = this.radius0; this.setLimits(this.center, this.radius, this.radius * 15); this.fitted = false; this.view('left'); }
  // centre of a structure (three coords); side 'L'/'R'/'M' or any
  centroid(id, side) {
    const box = new THREE.Box3(); let n = 0;
    // v2.26 resting centre: meshes rest at position (0,0,0); ignore the temporary offset of the assemble animation
    for (const m of this.byId[id] || []) if (!side || m.userData.side === side || m.userData.side === 'M') { const b = new THREE.Box3().setFromObject(m); b.translate(m.position.clone().negate()); box.union(b); n++; }
    return n ? box.getCenter(new THREE.Vector3()) : null;
  }
  // animated pathway lines. flows: [{a: {id, side} | {p:[x,y,z] MNI}, b: same, color}], markers: [{p:[x,y,z] MNI, color}]
  setFlows(flows, markers) {
    if (this.flowGroup) { this.flowGroup.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); this.scene.remove(this.flowGroup); }
    this.flows = null; this.flowGroup = null; this.parts = [];
    if (!flows || !flows.length) return;
    const G = this.flowGroup = new THREE.Group(); this.scene.add(G); this.flows = [];
    const pos = e => e.p ? new THREE.Vector3(e.p[0], e.p[2], -e.p[1]) : this.centroid(e.id, e.side);
    const mid0 = this.center0 || this.center;
    for (const f of flows) {
      const A = pos(f.a), B = pos(f.b); if (!A || !B) continue;
      const L = A.distanceTo(B); if (L < 2) continue;
      const M = A.clone().add(B).multiplyScalar(0.5), dir = M.clone().sub(mid0); if (dir.length() < 1) dir.set(0, 1, 0);
      M.add(dir.normalize().multiplyScalar(L * 0.16));
      const curve = new THREE.QuadraticBezierCurve3(A, M, B);
      const g = new THREE.TubeGeometry(curve, Math.max(24, Math.round(L * 1.5)), 0.8, 10, false);
      const mat = new THREE.ShaderMaterial({
        uniforms: { uT: { value: Math.random() }, uC: { value: new THREE.Color(f.color) }, uR: { value: Math.max(1, L / 14) }, uA: { value: 0 } },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'uniform float uT; uniform vec3 uC; uniform float uR; uniform float uA; varying vec2 vUv; void main(){ float k = fract(vUv.x * uR - uT); float h = smoothstep(0.35, 0.96, k) * (1.0 - smoothstep(0.96, 1.0, k)); gl_FragColor = vec4(mix(uC, vec3(1.0), h * 0.6), (0.6 + 0.4 * h) * uA); }',
        transparent: true, depthWrite: false, depthTest: false
      });
      const t = new THREE.Mesh(g, mat); t.renderOrder = 5; G.add(t); this.flows.push(mat);
      for (let k = 0; k < 2; k++) { // particles travelling from source to target
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(f.color), depthTest: false, transparent: true, sizeAttenuation: false }));
        sp.scale.set(0.022, 0.022, 1); sp.renderOrder = 8; sp.userData = { curve, ph: k / 2 + Math.random() * 0.2, sp: 0.16 + 6 / Math.max(20, L) }; G.add(sp); this.parts = this.parts || []; this.parts.push(sp);
      }
    }
    for (const mk of markers || []) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(1.4, 20, 14), new Std({ color: mk.color, emissive: mk.color, emissiveIntensity: 0.45, roughness: 0.4 }));
      s.position.set(mk.p[0], mk.p[2], -mk.p[1]); s.renderOrder = 4; G.add(s);
    }
  }
  tickFlows(dt) {
    for (const m of this.flows) { m.uniforms.uT.value += dt * 0.55; m.uniforms.uA.value = Math.min(1, m.uniforms.uA.value + dt * 1.8); }
    for (const p of this.parts || []) { const u = p.userData; u.ph = (u.ph + dt * u.sp) % 1; p.position.copy(u.curve.getPoint(u.ph)); p.material.opacity = Math.sin(Math.PI * u.ph) * (this.flows[0] ? this.flows[0].uniforms.uA.value : 1); }
  }
  // Yeo networks on the cortex: null = off, 'all' = every network in its colour, 1..7 = one network
  setNetwork(n) { this.net = n == null ? null : n; this.apply(); }
  paintNet(m) {
    const g = m.geometry, u = g.userData; if (!u || !u.ao) return; const key = this.net == null ? 'ao' : String(this.net);
    if (u.key === key) return; u.key = key;
    const col = g.attributes.color.array, cs = NETCOL.map(c => new THREE.Color(c)), neutral = new THREE.Color('#e9e3d8');
    const to = new Float32Array(col.length);
    for (let i = 0; i < u.ao.length; i++) {
      const a = u.ao[i]; let c = null;
      if (this.net != null) { const k = u.net[i]; c = k && (this.net === 'all' || this.net === k) ? cs[k] : neutral; }
      to[3 * i] = (c ? c.r : 1) * a; to[3 * i + 1] = (c ? c.g : 1) * a; to[3 * i + 2] = (c ? c.b : 1) * a;
    }
    if (!this.ready || this.noTween) { col.set(to); g.attributes.color.needsUpdate = true; return; }
    u.from = Float32Array.from(col); u.to = to; this.netTw = this.netTw || { t0: performance.now(), list: new Set() }; this.netTw.t0 = performance.now(); this.netTw.list.add(g);
  }
  tickNet(now) {
    const k = Math.min(1, (now - this.netTw.t0) / 600), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    for (const g of this.netTw.list) { const u = g.userData, col = g.attributes.color.array; for (let i = 0; i < col.length; i++) col[i] = u.from[i] + (u.to[i] - u.from[i]) * e; g.attributes.color.needsUpdate = true; }
    if (k >= 1) this.netTw = null;
  }
  // fibres: fade toward their target opacity, advance the travelling light
  tickFibs(now, dt) {
    const t = now / 1000, a = Math.min(1, dt * 5);
    for (const L of this.fibs) { const u = L.material.uniforms, tg = L.userData.tgt || 0; u.uTime.value = t; u.uOp.value += (tg - u.uOp.value) * a; L.visible = u.uOp.value > 0.01 || tg > 0; }
  }
  // label above the selected structure (tap or list); anchored to the tapped point or the structure centre
  placeLabel() {
    const lb = this.lab, A = this.labAt; if (!A) { lb.classList.remove('on'); return; }
    const p = A.p.clone(); if (A.m) p.add(A.m.position); p.project(this.camera);
    if (p.z > 1 || Math.abs(p.x) > 1.05 || Math.abs(p.y) > 1.05) { lb.classList.remove('on'); return; }
    const W = this.el.clientWidth, H = this.el.clientHeight;
    const x = Math.round((p.x + 1) / 2 * W), y = Math.round((1 - p.y) / 2 * H), pill = lb.querySelector('b'), bw = pill.offsetWidth;
    let shift = 0; if (x - bw / 2 < 8) shift = 8 - (x - bw / 2); else if (x + bw / 2 > W - 8) shift = (W - 8) - (x + bw / 2);
    pill.style.marginLeft = shift + 'px'; lb.classList.toggle('below', y < 70);
    lb.style.transform = 'translate(' + x + 'px,' + y + 'px)'; lb.classList.add('on');
  }
  setLabel(id, color) {
    if (!this.lab) return;
    if (this.take4 && this.tkSel && this.tkAt) { this.labAt = this.tkAt; this.lab.querySelector('b').textContent = this.opts.partName ? this.opts.partName(this.unitName(this.tkSel)) : this.tkSel; this.lab.querySelector('i').style.background = '#ff9a00'; return; }
    if (!id || this.dive4) { this.labAt = null; return; }
    const inf = this.info[id] || {}, name = (inf.n || id).replace(' (approximate)', '');
    let p = null, m = null;
    if (this.lastHit && this.lastHit.id === id && performance.now() - this.lastHit.t < 2000) p = this.lastHit.point.clone();
    else { const ms = (this.byId[id] || []).filter(x => x.visible); const pick = ms.find(x => x.userData.side === 'L') || ms[0]; if (pick) { const b = new THREE.Box3().setFromObject(pick); p = b.getCenter(new THREE.Vector3()).sub(pick.position); m = pick; } }
    if (!p) { this.labAt = null; return; }
    this.labAt = { p, m }; this.lab.querySelector('b').textContent = name; this.lab.querySelector('i').style.background = color || '#d98a00';
    this.lab.classList.remove('pop'); void this.lab.offsetWidth; this.lab.classList.add('pop');
  }
  // focus: {structureId: color}; empty = natural view
  setFocus(map, sel) { this.focus = map || {}; this.sel = sel || null;
    if (!this.fibsAdded && Object.keys(this.focus).some(k => { const s = this.info[k.split('@')[0]] || {}; return !s.body && !SPINE_LOBES[s.lobe] && s.lobe !== 'arteries'; })) this.ensureFibres();
    if (Object.keys(this.focus).some(k => (this.info[k.split('@')[0]] || {}).lobe === 'arteries')) this.ensureArteries();
    if (Object.keys(this.focus).some(k => (this.info[k.split('@')[0]] || {}).lobe === 'veins')) this.ensureVeins();
    if (Object.keys(this.focus).some(k => SPINE_LOBES[(this.info[k.split('@')[0]] || {}).lobe])) this.ensureSpine();
    if (Object.keys(this.focus).some(k => (this.info[k.split('@')[0]] || {}).body)) this.ensureBody();
    if (Object.keys(this.focus).some(k => (this.info[k.split('@')[0]] || {}).organ)) this.ensureOrgans();
    if (this.ensureGlands && Object.keys(this.focus).some(k => (this.info[k.split('@')[0]] || {}).lobe === 'glands')) this.ensureGlands();
    if (Object.keys(this.focus).some(k => (this.info[k.split('@')[0]] || {}).lobe === 'long pathways')) this.ensurePaths();
    if (Object.keys(this.focus).some(k => SKULL_IDS[k.split('@')[0]])) this.ensureSkull();
    this.apply();
    if (this.lab) this.setLabel(this.sel, this.sel ? (this.focus[this.sel] || this.focus[this.sel + '@L'] || this.focus[this.sel + '@R'] || this.focus[this.sel + '@M']) : null); }
  // apply() with a soft cross-fade: compute the new look, then animate colour and opacity from the old one
  apply() { this.dirty = true;
    if (!this.meshes.length || this.noTween || !this.ready) return this.applyNow();
    const before = this.meshes.map(m => ({ c: m.material.color.clone(), o: m.visible ? m.material.opacity : 0, v: m.visible }));
    this.applyNow();
    const now = performance.now(); let n = 0;
    this.meshes.forEach((m, i) => {
      const b = before[i], mat = m.material, to = { c: mat.color.clone(), o: m.visible ? mat.opacity : 0, v: m.visible, tr: mat.transparent, dw: mat.depthWrite };
      if (b.c.equals(to.c) && Math.abs(b.o - to.o) < 0.01 && b.v === to.v) { m.userData.tw = null; return; }
      m.userData.tw = { t0: now, from: b, to }; n++;
      mat.color.copy(b.c); mat.opacity = b.o; mat.transparent = true; m.visible = b.v || to.v; mat.needsUpdate = true;
    });
    this.tweening = n > 0;
    this.frameFocus();
  }
  tickTween(now) {
    let live = false;
    for (const m of this.meshes) {
      const tw = m.userData.tw; if (!tw) continue;
      const k = Math.min(1, (now - tw.t0) / 480), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2, mat = m.material;
      mat.color.copy(tw.from.c).lerp(tw.to.c, e); mat.opacity = tw.from.o + (tw.to.o - tw.from.o) * e;
      if (k >= 1) { mat.opacity = tw.to.o; mat.transparent = tw.to.tr; mat.depthWrite = tw.to.dw; m.visible = tw.to.v; mat.needsUpdate = true; m.userData.tw = null; }
      else live = true;
    }
    this.tweening = live;
  }
  // regions fly in from around the brain and settle into place (first load, and when returning to the whole brain)
  assemble() {
    if (!this.center) return; const now = performance.now(), c = this.center0 || this.center, R = this.radius0 || this.radius;
    this.meshes.forEach(m => {
      if (!m.visible) return;
      const box = new THREE.Box3().setFromObject(m), mc = box.getCenter(new THREE.Vector3()), d = mc.clone().sub(c);
      const dist = d.length(); if (dist < 1) d.set(0, 1, 0); d.normalize();
      m.userData.as = { t0: now + 40 + (dist / R) * 380 + Math.random() * 160, off: d.multiplyScalar(R * (0.45 + Math.random() * 0.25)) };
      m.position.copy(m.userData.as.off);
    });
    this.assembling = true;
  }
  tickAssemble(now) {
    let live = false;
    for (const m of this.meshes) {
      const a = m.userData.as; if (!a) continue;
      const k = Math.max(0, Math.min(1, (now - a.t0) / 950)), e = 1 - Math.pow(1 - k, 4);
      m.position.copy(a.off).multiplyScalar(1 - e);
      if (k >= 1) { m.position.set(0, 0, 0); m.userData.as = null; } else live = true;
    }
    this.assembling = live;
  }
  // v4.0 whole body: glide to a chosen structure unless it was tapped in the picture (then it is in view already)
  frame4() {
    if (this.dive4 || this.softFocus || this.frameHold || !this.controls) return; const keys = Object.keys(this.focus), b = new THREE.Box3(); let n = 0; const sig = keys.join();
    if (sig === this.fSig) return; const had = this.fSig; this.fSig = sig; if (!keys.length) { if (had) this.frameBody(); return; }
    for (const k of keys) { const [id, side] = k.split('@'); for (const m of this.byId[id] || []) if ((!side || m.userData.side === side || m.userData.side === 'M') && m.userData.x4 !== 'inside') { b.expandByObject(m); n++; } }
    if (!n) { this.fSig = null; return; } const g = b.getSize(new THREE.Vector3()).length() * 0.3 + 12; this.flyBox(b.expandByScalar(g), null, 1000);
  }
  // camera glide to a target point and distance (keeps the viewing direction unless one is given)
  fly(target, dist, dir, ms) {
    if (this.controls) dist = THREE.MathUtils.clamp(dist, this.controls.minDistance, this.controls.maxDistance);
    const c = this.controls, cam = this.camera, ft = c.target.clone(), d0 = cam.position.clone().sub(ft);
    this.flight = { t0: performance.now(), ms: ms || 900, ft, tt: target.clone(), dist, d0: d0.length(), u0: d0.clone().normalize(), u1: (dir ? dir.clone() : d0.clone()).normalize() };
    this.touch();
  }
  tickFly(now) {
    const f = this.flight, k = Math.min(1, (now - f.t0) / f.ms), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    const u = f.u0.clone().lerp(f.u1, e).normalize(); if (f.sph) { const a = new THREE.Spherical().setFromVector3(f.u0), b = new THREE.Spherical().setFromVector3(f.u1); let q = b.theta - a.theta; q -= Math.PI * 2 * Math.round(q / Math.PI / 2); u.setFromSpherical(new THREE.Spherical(1, a.phi + (b.phi - a.phi) * e, a.theta + q * e)); }   // round the body, never through it
    const t = f.ft.clone().lerp(f.tt, e), dist = f.d0 + (f.dist - f.d0) * e;
    this.controls.target.copy(t); this.camera.position.copy(t).add(u.multiplyScalar(dist)); this.camera.lookAt(t);
    if (k >= 1) this.flight = null;
    this.lastTouch = now;
  }
  // v4.21 picture question: come close enough to see one part, with the brain around it. Vessels load after the brain, so wait for them.
  showPart(id, name) {
    this.view(name); const n0 = this.showN = (this.showN || 0) + 1, t0 = performance.now();
    const go = () => { if (n0 !== this.showN || this.paused) return; const M = this.byId[id] || [];
      if (!M.length) { if (performance.now() - t0 < 12000) setTimeout(go, 120); return; }
      const box = new THREE.Box3(); M.forEach(m => box.expandByObject(m)); const c = box.getCenter(new THREE.Vector3()), z = box.getSize(new THREE.Vector3()), r = z.length() / 2;
      if (M.length === 1 && name === 'left' && z.x > z.y && z.x > z.z) name = 'below';   // a short crosswise part is end-on from the side
      const dir = { left: [-1, 0.1, 0], right: [1, 0.1, 0], top: [0, 0.99, 0.13], front: [0, 0, -1], below: [0, -0.99, -0.13] }[name] || [-1, 0.1, 0];
      this.fly(c.lerp(this.center, 0.15), Math.max(this.radius * 0.7, Math.min(this.radius * 2.6, r * 4)), new THREE.Vector3(...dir), 1000); };
    if (this.ready && this.controls) go();
  }
  // frame the focused structures (atlas only)
  frameFocus() {
    if (this.bm4 || this.dive4) return this.frame4();
    if (!this.opts.frame || !this.controls || this.frameHold) return;   // frameHold: an animated route frames itself
    const keys = Object.keys(this.focus), c0 = this.center0 || this.center, R = this.radius0 || this.radius;
    if (this.fitted) { // v2.16 spine view: glide to a chosen spine structure, back to the whole column when cleared
      if (!this.spineOn) return;
      if (this.frameWhole) { if (!this.framedSp) { this.framedSp = true; this.spineView(true); } return; } // v2.20.2 diagnosis with cord involvement: brain and cord together
      const box = new THREE.Box3(); let n = 0;
      for (const k of keys) { const [id, side] = k.split('@'); for (const m of this.byId[id] || []) if (m.userData.spine && (!side || m.userData.side === side)) { box.expandByObject(m); n++; } }
      if (!n) { if (this.framedSp) { this.framedSp = false; this.spineView(true); } return; }
      const c = box.getCenter(new THREE.Vector3()), r = box.getSize(new THREE.Vector3()).length() / 2;
      this.framedSp = true; this.fly(c, Math.max(110, Math.min(this.radius * 2.6, r * 3.2)), null, 1000); return;
    }
    if (!keys.length) { if (this.framed) { this.framed = false; this.fly(c0, R * 2.6); } return; }
    const box = new THREE.Box3(); let n = 0;
    for (const k of keys) { const [id, side] = k.split('@'); for (const m of this.byId[id] || []) if (!side || m.userData.side === side) { box.expandByObject(m); n++; } }
    if (!n) return;
    const c = box.getCenter(new THREE.Vector3()), r = box.getSize(new THREE.Vector3()).length() / 2;
    const dist = Math.max(R * ((this.planes || []).length ? 2.0 : 1.6), Math.min(R * 2.6, r * 3.4)), tgt = c.clone().lerp(c0, 0.35);
    if (tgt.distanceTo(this.controls.target) < 2 && Math.abs(dist - this.camera.position.distanceTo(this.controls.target)) < 4) return;
    this.framed = true; this.fly(tgt, dist);
  }
  // v2.27 EEG: electrodes on the template scalp (MNI mm), montage links along the scalp, the scalp itself as glass
  // cfg: {elec: {name: {s, nrm}}, show: [names], col: {name: css colour}, est: {name: true}, links: [[a, b]], hl: [a, b], scalp: bool}
  async ensureScalp() {
    if (this.scalp || this.scalpLoading) return; this.scalpLoading = true;
    try { const buf = await rawBin('scalp.bin'), nv = 14826, q = new Int16Array(buf, 0, nv * 3), pos = new Float32Array(nv * 3);
      for (let i = 0; i < nv; i++) { pos[3 * i] = q[3 * i] / 20; pos[3 * i + 1] = q[3 * i + 2] / 20; pos[3 * i + 2] = -q[3 * i + 1] / 20; }
      const idx = new Uint16Array(buf, nv * 6, (buf.byteLength - nv * 6) / 2), g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals();
      const mat = new Std({ color: '#e9d3c2', roughness: 0.55, metalness: 0, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.FrontSide });
      this.scalp = new THREE.Mesh(g, mat); this.scalp.renderOrder = 6; this.scalp.visible = !!(this.eeg && this.eeg.cfg.scalp); this.group.add(this.scalp); this.dirty = true;
    } catch (e) { /* the glass scalp is optional */ }
  }
  setEEG(cfg) {
    const old = this.eeg;
    if (old) { old.G.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } }); this.group.remove(old.G); }
    this.eeg = null; if (this.scalp) this.scalp.visible = false; this.dirty = true;
    if (!cfg) return;
    if (cfg.scalp) { this.ensureScalp(); if (this.scalp) this.scalp.visible = true; }
    const G = new THREE.Group(), disc = [], face = [], V = p => new THREE.Vector3(p[0], p[2], -p[1]);
    const C = new THREE.Vector3(0, 20, 18), up = new THREE.Vector3(0, 1, 0);
    const dg = new THREE.CylinderGeometry(3.3, 3.3, 1.4, 24), rg = new THREE.TorusGeometry(3.9, 0.45, 8, 28);
    for (const n of cfg.show) { const e = cfg.elec[n]; if (!e) continue;
      const col = (cfg.col || {})[n], on = !!col, p = V(e.s), nr = V(e.nrm).normalize();
      const m = new THREE.Mesh(dg, new Std({ color: on ? col : '#cfd6df', emissive: on ? col : '#000000', emissiveIntensity: on ? 0.35 : 0, roughness: 0.35, metalness: 0.2, transparent: true }));
      m.position.copy(p); m.quaternion.setFromUnitVectors(up, nr); m.userData = { n, base: on ? 1 : 0, col, nrm: nr, at: p }; m.renderOrder = 7; G.add(m); disc.push(m); face.push(m);
      if (e.est) { const r = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: '#8a94a6', transparent: true, opacity: 0.8 })); r.position.copy(p).add(nr.clone().multiplyScalar(0.8)); r.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), nr); r.userData = { nrm: nr, at: p, op: 0.8 }; G.add(r); face.push(r); }
      if (cfg.labels !== false) { const t = textSprite(n, on ? '#ffffff' : '#1d2430', on ? col : 'rgba(255,255,255,0.86)', 0.75); t.position.copy(p).add(nr.clone().multiplyScalar(6.5)); t.userData = { lab: n, nrm: nr, at: p }; G.add(t); face.push(t); }
    }
    const arc = (a, b) => { const A = V(cfg.elec[a].s), B = V(cfg.elec[b].s), ra = A.distanceTo(C), rb = B.distanceTo(C), pts = [];
      for (let i = 0; i <= 24; i++) { const t = i / 24, d = A.clone().lerp(B, t).sub(C).normalize(); pts.push(C.clone().add(d.multiplyScalar(ra + (rb - ra) * t + 1.6))); } return new THREE.CatmullRomCurve3(pts); };
    for (const [a, b] of cfg.links || []) { if (!cfg.elec[a] || !cfg.elec[b]) continue;
      const hl = cfg.hl && ((cfg.hl[0] === a && cfg.hl[1] === b) || (cfg.hl[0] === b && cfg.hl[1] === a));
      const cu = arc(a, b), mid = cu.getPoint(0.5), t = new THREE.Mesh(new THREE.TubeGeometry(cu, 24, hl ? 1.0 : 0.45, 6, false), new THREE.MeshBasicMaterial({ color: hl ? '#f5b400' : '#6f7d91', transparent: true, opacity: hl ? 1 : 0.75 }));
      t.userData = { nrm: mid.clone().sub(C).normalize(), at: mid, op: hl ? 1 : 0.75 }; t.renderOrder = 7; G.add(t); face.push(t); }
    this.group.add(G); this.eeg = { G, disc, face, cfg, lv: {} }; this.dirty = true;
  }
  // per-frame activity of each electrode (0..1, from the trace simulator) makes the active discs pulse
  eegLevels(lv) { if (this.eeg) this.eeg.lv = lv || {}; }
  tickEEG(now) {
    const E = this.eeg; for (const m of E.disc) { const v = Math.min(1, Math.abs(E.lv[m.userData.n] || 0)), s = 1 + 0.45 * v;
      m.scale.set(s, 1, s); if (m.userData.col) m.material.emissiveIntensity = 0.3 + 0.9 * v; }
    // electrodes, names and links on the far side of the head fade, so the near side reads clearly
    const cam = this.group.worldToLocal(this.camera.position.clone()), d = new THREE.Vector3();
    for (const o of E.face) { const u = o.userData; d.copy(cam).sub(u.at).normalize(); const f = u.nrm.dot(d), k = f > 0.12 ? 1 : f < -0.08 ? 0.1 : 0.1 + 0.9 * (f + 0.08) / 0.2;
      o.material.opacity = (u.op || 1) * k; o.visible = k > 0.02; }
  }
  // glowing circuit nodes at structure centres: [{id, side, color} | {p:[x,y,z] MNI, color}]
  setNodes(list) {
    if (this.nodeGroup) { this.nodeGroup.traverse(o => { if (o.material) o.material.dispose(); }); if (this.nodeGroup.parent) this.nodeGroup.parent.remove(this.nodeGroup); this.nodeGroup = null; }
    if (!list || !list.length) return;
    // v2.26 nodes live inside the brain group (model coordinates), so they sit on their structures and move with the brain
    const G = this.nodeGroup = new THREE.Group(); this.group.add(G); this.group.updateMatrixWorld(true);
    for (const nd of list) {
      let p = nd.p ? new THREE.Vector3(nd.p[0], nd.p[2], -nd.p[1]) : this.centroid(nd.id, nd.side); if (!p) continue;
      if (!nd.p) p = this.group.worldToLocal(p);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: nodeTex(nd.color), depthTest: false, transparent: true, sizeAttenuation: false }));
      sp.scale.set(0.036, 0.036, 1); sp.position.copy(p); sp.renderOrder = 9; sp.userData.ph = Math.random() * 6.28; G.add(sp);
    }
    G.userData.t0 = performance.now();
  }
  tickNodes(now) {
    const k = Math.min(1, (now - (this.nodeGroup.userData.t0 || 0)) / 500);
    for (const sp of this.nodeGroup.children) { const s = (0.03 + 0.004 * Math.sin(now / 420 + sp.userData.ph)) * (0.3 + 0.7 * (1 - Math.pow(1 - k, 3))); sp.scale.set(s, s, 1); sp.material.opacity = k; }
  }
  applyNow() { this.lookN = (this.lookN || 0) + 1;
    const any = Object.keys(this.focus).length > 0, grey = css('--line-strong');
    const approxOn = Object.keys(this.focus).some(k => (this.info[k.split('@')[0]] || {}).inner);
    const planes = this.cut ? [this.clip] : []; this.fillNow = this.fillOn(); this.setTrim();
    if (this.bm4 || this.dive4) { this.applyBody(); this.after4(); this.shadowPass(); return; }
    const cp = this.clipPlanes || [], planeView = (this.planes || []).length > 0;
    for (const m of this.meshes) {
      const id = m.userData.id, mat = m.material, inf = this.info[id] || {}, isCortex = CORTEX[inf.lobe];
      if (m.userData.x4 === 'fill' && this.fillNow && !this.isGone(m)) { m.visible = true; mat.clippingPlanes = []; mat.color.set('#ffffff'); mat.opacity = 1; mat.transparent = false; mat.depthWrite = true; m.renderOrder = 1; mat.emissive.set('#000000'); mat.needsUpdate = true; continue; }
      if (this.fillNow && id === 'cerebral_wm') { m.visible = false; continue; }
      if (m.userData.x4 || (HEARTY[id] && id !== 'heart')) { m.visible = false; continue; }
      if (this.isGone(m)) { m.visible = false; continue; }
      m.visible = !(this.cut && !cp.length && m.userData.side === 'R');
      mat.clippingPlanes = cp.length ? cp : (m.userData.side === 'M' ? planes : []); mat.clipIntersection = true;
      const Lz = this.layers || {}, showHidden = (Lz.tracts && inf.lobe === 'white matter' && id !== 'cerebral_wm' && id !== 'cerebellar_wm') || (Lz.ventricles && inf.lobe === 'ventricles') || (this.peel === 7 && inf.lobe === 'ventricles');
      if (this.peel != null && !(this.focus[id + '@' + m.userData.side] || this.focus[id])) {
        const pc = this.peelCat(m, inf); if (pc && !PEEL_ON[pc](this.peel)) { m.visible = false; continue; } }
      const so = m.userData.soft;
      if (so) { // v2.31 head layers: muscles (galea and gland with the muscles); in peel mode by step
        const fs = this.focus[id + '@' + m.userData.side] || this.focus[id], lay = Lz.muscles;
        if (!fs && !lay && this.peel == null) { m.visible = false; continue; }
        mat.color.set(fs || SOFT_COL[so] || SOFT_COL.muscle);
        const op = any && !fs ? 0.12 : 1;
        mat.opacity = op; mat.transparent = op < 1; mat.depthWrite = op >= 1; m.renderOrder = op < 1 ? 3 : 1;
        mat.emissive.set(id === this.sel && fs ? fs : '#000000'); mat.emissiveIntensity = 0.15;
        if (mat.userData.selAmp) mat.userData.selAmp.value = id === this.sel && fs && !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) ? 1 : 0;
        mat.needsUpdate = true; continue;
      }
      const vk = m.userData.vein;
      if (vk) { // v2.20 veins: with the Veins layer, in peel mode, or when chosen
        const fv = this.focus[id + '@' + m.userData.side] || this.focus[id], gl = id === 'cavernous_sinus';
        if (!fv && !Lz.veins && this.peel == null) { m.visible = false; continue; }
        mat.color.set(fv || VEIN_COL[vk] || '#3a5ea8'); mat.opacity = any && !fv ? 0.1 : gl ? 0.5 : 1;
        mat.transparent = mat.opacity < 1; mat.depthWrite = mat.opacity >= 1; m.renderOrder = gl ? 5 : 1;
        mat.emissive.set(id === this.sel && fv ? fv : '#000000'); mat.emissiveIntensity = 0.15; mat.needsUpdate = true; continue;
      }
      const mk = m.userData.men;
      if (mk) { // v2.19 meninges: with the Meninges layer (or when chosen); the needles only with the spine
        const fm = this.focus[id + '@' + m.userData.side] || this.focus[id], st = MEN_STYLE[mk] || MEN_STYLE.dura;
        if ((!fm && !Lz.meninges && this.peel == null) || ((mk === 'needle' || mk === 'needlehub') && !fm && !this.spineOn)) { m.visible = false; continue; }
        if (m.userData.win && this.peel == null) { m.visible = false; continue; }   // v2.21 the dissection window is open except when peeling
        if (fm) { mat.color.set(fm); mat.opacity = Math.max(st.o, 0.55); }
        else { if (mk !== 'needlehub') mat.color.set(st.c); mat.opacity = any ? Math.min(st.o, 0.1) : this.peel != null ? (PEEL_OP[mk] || st.o) : st.o; }
        mat.transparent = mat.opacity < 1; mat.depthWrite = mat.opacity >= 1; m.renderOrder = st.r;
        mat.emissive.set(id === this.sel && fm ? fm : '#000000'); mat.emissiveIntensity = 0.15; mat.needsUpdate = true; continue;
      }
      if (HIDDEN[inf.lobe] && !showHidden && !(this.focus[id] || this.focus[id + '@' + m.userData.side])) { m.visible = false; continue; }
      const f = this.focus[id + '@' + m.userData.side] || this.focus[id];
      const isNerve = inf.lobe === 'cranial nerves', nm = this.nerveMode, isArt = m.userData.art;
      if (isNerve && nm === 'hide' && !f) { m.visible = false; continue; }
      // v2.23 cranial nerves in two parts: origins (brainstem to and through the skull openings) and branches (outside the skull)
      if (isNerve && m.userData.skull === 'nerve') {
        const br = m.userData.grp === 'br';
        const whole = br && Lz.body && Lz.peripheral && (f || id === 'nerve10');   // v3.0 whole body: the vagus runs on through the neck
        if (br ? !this.nBr && !whole : !this.nOrig) { m.visible = false; continue; }
        if (br && nm === 'hide' && !this.nBr && !whole) { m.visible = false; continue; }
      } else if (isNerve && !this.nOrig && !f) { m.visible = false; continue; }
      if (isArt && !f && !Lz.arteries) { m.visible = false; continue; }
      if (isArt && !f && (m.userData.grp === 'br' ? !this.aBr : this.aMain === false)) { m.visible = false; continue; }
      const sk = m.userData.spine, bm = this.boneMode == null ? 2 : this.boneMode;
      if (sk && !f) { // v2.16 spine meshes: only with the Spine layer; bones and discs follow the bone mode; dura and grey matter only when chosen
        // v2.19: the Spine layer shows the cord, its roots and ganglia, the spinal nerve trunks and the column; the rami,
        // plexuses, limb nerves and psoas only with the Peripheral nerves layer; the spinal arteries only with Arteries
        const periph = sk === 'ramus' || sk === 'plexus' || sk === 'muscle';
        if (sk === 'muscle' && Lz.body) { m.visible = false; continue; }
        if ((!Lz.spine && !(periph && Lz.peripheral)) || nm === 'iso' || ((sk === 'bone' || sk === 'disc' || sk === 'cartilage') && bm === 0) || (sk === 'dura' && !Lz.meninges) || sk === 'grey'
            || (periph && !Lz.peripheral) || (sk === 'artery' && !Lz.arteries) || (sk === 'organ' && !(Lz.organs ? !(id === 'lung' && Lz.lungs === false) : Lz.arteries && ORG_ART[id])) || (m.userData.body && !Lz.body)) { m.visible = false; continue; }
      }
      const kk = m.userData.skull;
      if (kk && !f && kk !== 'nerve' && m.userData.grp === 'br') { // v2.26 inner ear, eyes, muscles and glands: with the Face switch
        const headEye = id === 'eye' && (Lz.muscles || (this.peel != null && this.peel === 0));   // v2.31.1
        if (!this.face && !headEye && !(HEAD_MUS[id] && (Lz.muscles || this.peel != null))) { m.visible = false; continue; }
      } else if (kk && !f) { // v2.18 skull and teeth with the Skull layer and the bone mode; eyes and orbital optic nerves with the nerves or the skull
        if (kk === 'bone' || kk === 'tooth') { if ((!Lz.skull && this.peel == null) || bm === 0) { m.visible = false; continue; } }
        else if (nm === 'hide' && !Lz.skull) { m.visible = false; continue; }
      }
      if (nm === 'iso' && !f && !(isNerve || ISO[id] || inf.nerveof || isArt)) { m.visible = false; continue; }
      const Ly = this.layers || {}, grp = LAYER_OF[inf.lobe];
      if (!f && nm !== 'iso' && grp && Ly[grp] === false) { m.visible = false; continue; }
      if (!f && !any && nm !== 'iso' && Ly.tracts && inf.lobe === 'white matter' && id !== 'cerebral_wm' && id !== 'cerebellar_wm') { m.visible = !(this.cut && m.userData.side === 'R'); mat.color.set(inf.tint || '#e6e0d2'); mat.opacity = 1; mat.transparent = false; mat.depthWrite = true; mat.emissive.set('#000000'); mat.clippingPlanes = cp.length ? cp : mat.clippingPlanes; mat.needsUpdate = true; continue; }
      if (!f && nm !== 'iso' && (Ly.ventricles || this.peel === 7) && inf.lobe === 'ventricles') { m.visible = !(this.cut && m.userData.side === 'R'); mat.color.set(inf.tint || '#8fb3c9'); mat.opacity = 1; mat.transparent = false; mat.depthWrite = true; mat.emissive.set('#000000'); mat.needsUpdate = true; continue; }
      if (nm === 'iso' && !any) { // nerve view: nerves and nuclei in matching colours, see-through brainstem
        m.visible = !(this.cut && m.userData.side === 'R') || isNerve;
        let c = isArt ? (inf.tint || '#b3262e') : inf.ncol || (id === 'optic_chiasm' || id === 'lgn' ? '#e9c46a' : null);
        // natural ivory nerves with a light tint of their key colour; nuclei keep the key colour (softened)
        if (c && !isArt) c = isNerve || id === 'optic_chiasm' ? new THREE.Color('#efe6cf').lerp(new THREE.Color(c), 0.38) : new THREE.Color(c).lerp(new THREE.Color('#ffffff'), 0.12);
        if (c) { mat.color.set(c); mat.opacity = 1; mat.transparent = false; mat.depthWrite = true; m.renderOrder = 1; }
        else { mat.color.set(inf.tint || '#bbb'); mat.opacity = 0.26; mat.transparent = true; mat.depthWrite = false; m.renderOrder = 3; }
        mat.emissive.set('#000000'); mat.needsUpdate = true; continue;
      }
      if (any && f) {
        mat.color.set(f); mat.opacity = 1; mat.transparent = false; mat.depthWrite = true;
        mat.emissive.set(id === this.sel ? f : '#000000'); mat.emissiveIntensity = id === this.sel ? 0.18 : 0;
        if (mat.userData.selAmp) mat.userData.selAmp.value = id === this.sel && !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) ? 1 : 0;
        m.renderOrder = 1;
      } else if (any) {
        if (approxOn && id === 'ventral_dc') m.visible = false;
        const keep = id === 'aortic_arch' && this.sel === 'heart';
        mat.color.set(isArt ? '#d8a7a7' : grey); mat.emissive.set('#000000'); mat.transparent = true; mat.depthWrite = false;
        mat.opacity = isCortex ? 0.07 : isArt ? 0.06 : 0.12; m.renderOrder = 3;
        if (this.ghost != null && !isArt) { // v2.14: how see-through the rest of the brain is (picture questions): 0 hidden .. 1 solid
          const gh = this.ghost; mat.opacity = isCortex ? gh : Math.max(0.12, gh * 0.7);
          if (gh >= 0.5) mat.color.set(inf.tint || '#bbb');
          if (mat.opacity >= 0.97) { mat.opacity = 1; mat.transparent = false; mat.depthWrite = true; m.renderOrder = 1; }
          if (isCortex && gh < 0.02) m.visible = false;
        } else if (isCortex && this.cortexMode === 0) m.visible = false;
        if (keep) { mat.color.set(inf.tint || '#b3262e'); mat.opacity = 1; mat.transparent = false; mat.depthWrite = true; m.renderOrder = 1; }
      } else {
        mat.color.set(inf.tint || '#bbb'); mat.emissive.set('#000000');
        const op = isCortex ? [0, 0.22, 1][this.cortexMode] : 1;
        mat.opacity = op; mat.transparent = op < 1; mat.depthWrite = op >= 1; m.renderOrder = op < 1 ? 3 : 1;
        if (isCortex && this.cortexMode === 0) m.visible = false;
      }
      if (planeView && !cp.length && !f) { mat.transparent = true; mat.depthWrite = false; mat.opacity = Math.min(mat.opacity, isCortex ? 0.12 : 0.25); m.renderOrder = 3; }
      if (m.visible && !f && ((kk && (kk === 'bone' || kk === 'tooth')) || (sk && (sk === 'bone' || sk === 'disc' || sk === 'cartilage'))) && (this.boneMode == null ? 2 : this.boneMode) === 1 && !any) {
        mat.opacity = 0.16; mat.transparent = true; mat.depthWrite = false; m.renderOrder = 4; }
      if (m.visible && kk && SKULL_COL[kk] && !f && !any) mat.color.set(SKULL_COL[kk]);
      if (m.visible && sk === 'bone' && !f && !any) mat.color.set(BONE_COL); // v2.19 vertebrae, ribs and clavicles in the same bone colour as the skull
      if (m.visible && Lz.body && !f && !any && (sk === 'bone' || kk === 'bone')) mat.color.lerp(BONE_W, 0.45);   // seen as a whole, a lighter bone
      if (m.visible && Lz.body && !f && !any && (inf.lobe === 'plexuses' || inf.lobe === 'spinal nerves' || isNerve)) mat.color.set(document.documentElement.getAttribute('data-theme') === 'dark' ? '#f0c04a' : '#dc9a17');   // whole body: clear nerve colour
      if (sk === 'organ' && m.visible) {   // organs keep their natural colour; the others step back when one is chosen
        const oc = mat.userData.col; if (f || !any) mat.color.set(oc);
        if (f && id !== this.sel) mat.color.lerp(new THREE.Color(f), 0.25); mat.emissive.set('#000000');
        if (!f && any) {   // an organ is chosen: the others make room; the heart keeps its great vessels
          if (this.sel === 'heart' && id === 'great_vessels') { mat.color.set(oc); mat.opacity = 1; mat.transparent = false; mat.depthWrite = true; m.renderOrder = 1; }
          else if ((this.info[this.sel] || {}).organ) m.visible = false;
          else mat.opacity = 0.05;
        }
        if (id === 'diaphragm' && !f) m.visible = false;   // it would cover the liver and the stomach; choose it to see it
      }
      if (mat.userData.glass && m.visible) { mat.opacity = Math.min(mat.opacity, f ? 0.42 : mat.userData.glass); mat.transparent = true; mat.depthWrite = false; m.renderOrder = 4; }
      if (m.userData.real) this.paintNet(m);
      if (this.net != null && m.userData.real && !any) { mat.color.set(isCortex ? '#ffffff' : (inf.tint || '#bbb')); mat.opacity = 1; mat.transparent = false; mat.depthWrite = true; m.renderOrder = 1; m.visible = isCortex || inf.lobe === 'cerebellum'; }
      mat.needsUpdate = true;
    }
    if (this.take4 && this.tkSel) for (const m of this.meshes) if (m.visible && m.material.emissive && this.keyOf(m) === this.tkSel) { m.material.emissive.set('#ff9a00'); m.material.emissiveIntensity = 0.3; }
    this.shadowPass();
    // fibre lines (tracts: streamlines inside the atlas mask; nerves: strands, shown in the nerve view) and their faint sheath
    const Lyr = this.layers || {}, nmode = this.nerveMode, dark = document.documentElement.getAttribute('data-theme') === 'dark';
    for (const m of this.meshes) {
      const L = m.userData.fib; if (!L) continue;
      const id = m.userData.id, inf = this.info[id] || {}, f = this.focus[id + '@' + m.userData.side] || this.focus[id], u = L.material.uniforms, mat = m.material;
      const isNerve = L.userData.kind === 'nerve';
      u.uDark.value = dark ? 1 : 0; L.material.clippingPlanes = mat.clippingPlanes; L.material.clipIntersection = true;
      let tgt = 0;
      if (m.visible) {
        if (isNerve) { if (nmode === 'iso' && !any) { tgt = 0.95; u.uDec.value = 0; u.uCol.value.set(inf.ncol || '#c9a227').lerp(new THREE.Color(dark ? '#ffffff' : '#000000'), dark ? 0.15 : 0.25); } }
        else if (f) { tgt = 0.92; u.uDec.value = 0; u.uCol.value.set(f).lerp(new THREE.Color(dark ? '#ffffff' : '#000000'), dark ? 0.05 : 0.1); }
        else if (Lyr.tracts && !any && nmode !== 'iso') { tgt = dark ? 0.85 : 0.9; u.uDec.value = 1; }
      }
      L.userData.tgt = tgt;
      if (tgt > 0) { mat.transparent = true; mat.depthWrite = false; m.renderOrder = 3; mat.opacity = isNerve ? 0.34 : (f ? 0.16 : 0.07); if (!f && !isNerve) mat.color.set(dark ? '#8a8f99' : '#cfc8b8'); mat.needsUpdate = true; }
    }
    // v2.17 long pathways: both sides of a chosen pathway, in the colour of the side each fibre starts on; crossing markers
    if (this.pths) {
      const on = id => !!(this.focus[id] || this.focus[id + '@L'] || this.focus[id + '@R'] || this.focus[id + '@M']);
      let n = 0;
      for (const L of this.pths) { const u = L.material.uniforms, v = on(L.userData.id);
        const sc = this.focus[L.userData.id + '@' + L.userData.side], one = !this.focus[L.userData.id] && (this.focus[L.userData.id + '@L'] || this.focus[L.userData.id + '@R']);   // v3.0 one side only (animated routes)
        L.userData.tgt = v && (!one || sc) ? (dark ? 0.95 : 0.9) : 0; u.uDark.value = dark ? 1 : 0; u.uCol.value.set(one && sc ? sc : PATHCOL[L.userData.side]); if (v && !one) n++;
        L.material.clippingPlanes = cp.length ? cp : []; L.material.clipIntersection = true; }
      for (const sp of this.pathMarks.children) { sp.userData.on = on(sp.userData.id); if (sp.userData.on) sp.visible = true; }
      if (this.pleg) this.pleg.classList.toggle('on', n > 0);
    }
    if (this.csf) { // v2.19 CSF circulation: from the choroid plexus through the ventricles to the subarachnoid space
      const on = !!((Lyr.meninges && (this.peel == null || this.peel >= 4)) || this.focus.csf_flow), anyF = Object.keys(this.focus).length > 0;
      for (const L of this.csf) { const u = L.material.uniforms; u.uDark.value = dark ? 1 : 0; u.uCol.value.set(CSFCOL);
        L.userData.tgt = on && (!L.userData.spinal || this.spineOn) ? (anyF && !this.focus.csf_flow ? 0.35 : 0.95) : 0;
        L.material.clippingPlanes = cp.length ? cp : planes; L.material.clipIntersection = true; }
      if (this.menTagBox) this.menTagBox.classList.toggle('on', !!Lyr.meninges || this.peel === 4);
    }
    this.updParticles();
  }
  shadowPass() {
    // v2.31 shadows: opaque bone and head layers cast; everything solid receives. Off when nothing casts (no cost for the brain alone)
    if (this.renderer.shadowMap.enabled) {
      let cast = false;
      for (const m of this.meshes) {
        const u = m.userData, solid = m.visible && !m.material.transparent && m.material.opacity >= 0.99;
        m.castShadow = solid && !!(u.soft || (this.bm4 && !this.dive4 && u.body && (u.sys === 'muscles' || u.sys === 'bones')) || u.skull === 'bone' || u.skull === 'tooth' || (u.skull === 'muscle' && HEAD_MUS[u.id]));
        // v2.31.1: only the layers of the head receive (they are the only surfaces the casters shade); the brain, vessels and
        // nerves skip the shadow lookup in every pixel
        m.receiveShadow = m.castShadow || (solid && (u.id === 'eye' || (this.bm4 && !this.dive4 && u.sys === 'organs'))); if (m.castShadow) cast = true;
      }
      this.hasCast = cast;
      if (!this.key.castShadow) { this.key.castShadow = true; for (const m of this.meshes) m.material.needsUpdate = true; }   // once: no recompiling on every switch
    }
  }
  updParticles() {
    if (!this.pfx || this.bm4 || this.dive4) return;
    const on = this.flowOn !== false && !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const Lyr = this.layers || {}, anyF = Object.keys(this.focus).length > 0;
    const vis = (arr, test) => !!arr && arr.some(m => (m.userData.tw ? m.userData.tw.to.v : m.visible) && (!test || test(m)));
    const set = (k, v) => { if (this.pfx[k]) this.pfx[k].tgt = on && v ? (anyF ? 0.75 : 1) : 0; };
    set('art_main', vis(this.arts, m => m.userData.grp !== 'br'));
    set('art_br', vis(this.arts, m => m.userData.grp === 'br'));
    set('art_body', vis(this.bod, m => m.userData.spine === 'artery'));
    set('vein', vis(this.vns));
    const csfOn = !!(Lyr.ventricles || this.peel === 7 || (Lyr.meninges && (this.peel == null || this.peel >= 4)) || this.focus.csf_flow);
    set('csf', csfOn); set('csf_spinal', csfOn && this.spineOn && (Lyr.meninges || this.focus.csf_flow));
    this.dirty = true;
  }
  pick(e, click) {
    const b = this.renderer.domElement.getBoundingClientRect();
    this.ptr.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1);
    this.ray.setFromCamera(this.ptr, this.camera);
    if (this.eeg && this.eeg.disc.length) {           // v2.27 EEG electrodes are clickable
      const eh = this.ray.intersectObjects(this.eeg.disc.filter(o => o.visible), false)[0];
      if (eh) { const id = 'eeg:' + eh.object.userData.n; this.hoverName = eh.object.userData.n;
        if (click) { if (this.opts.onPick) this.opts.onPick(id); } else this.hover(id, e); return; }
    }
    if (this.marks4) {                                 // v4.0 electrodes, stethoscope points
      const mh = this.ray.intersectObjects(this.marks4.children, false)[0];
      if (mh) { this.hoverName = null; if (click) { if (this.opts.onPick) this.opts.onPick('mark:' + mh.object.userData.mark); } else { this.renderer.domElement.style.cursor = 'pointer'; if (this.opts.onHover) this.opts.onHover(null); } return; }
    }
    if (this.cordSec && this.cordSec.visible) {        // v2.25 the 3D cord cross-section: tracts are clickable on their own
      const ch = this.ray.intersectObjects(this.cordSec.children.filter(o => o.userData.id), false)[0];
      if (ch) { const id = ch.object.userData.id; this.hoverName = ch.object.userData.name || null;
        if (click) { if (this.opts.onPick) this.opts.onPick(id); } else this.hover(id, e); return; }
    }
    let hits = this.ray.intersectObjects(this.meshes.filter(m => m.visible && m.material.opacity > 0.05), false);
    if (this.dive4 && this.dive4.plane && this.dive4.spec.cut) hits = hits.filter(h => !(h.object.material.clippingPlanes || []).some(pl => pl.distanceToPoint(h.point) < 0));
    if (this.cut && !(this.clipPlanes || []).length) hits = hits.filter(h => h.object.userData.side !== 'M' || h.point.x <= 0.5);
    if ((this.clipPlanes || []).length) hits = hits.filter(h => !this.clipPlanes.every(pl => pl.distanceToPoint(h.point) < 0));
    const foc = hits.find(h => this.focus[h.object.userData.id] || this.focus[h.object.userData.id + '@' + h.object.userData.side]);
    const h = foc || hits.find(h => h.object.material.opacity > 0.2) || hits[0];
    const id = h ? h.object.userData.id : null;
    this.hoverName = h ? h.object.userData.bn || null : null;   // v2.23: name of a cranial nerve branch under the pointer
    if (click) { if (id) this.lastHit = { id, point: h.point.clone(), t: performance.now() }; if (this.bm4 || this.dive4) { this.pick4 = h ? h.object.uuid : null; if (this.dive4) this.dive4.pick = this.pick4; }
      if (id && this.opts.onPick) this.opts.onPick(id, h.object.userData.bn || null, h.object.userData.side); }
    else this.hover(id, e);
  }
  hover(id, e) {
    this.renderer.domElement.style.cursor = id ? 'pointer' : 'grab';
    if (this.opts.onHover) this.opts.onHover(id, e, this.hoverName);
  }
  pause(p) { this.paused = p; }
  dispose() {
    this.endJoin(); if (this.joinM) for (const a of this.joinM.values()) a.dispose();
    cancelAnimationFrame(this.raf); if (this.ro) this.ro.disconnect();
    for (const m of this.meshes) { for (const g of [m.geometry, m.lo4, m.hi4]) if (g) g.dispose(); m.material.dispose(); }
    if (this.io) this.io.disconnect();
    if (this.contact) this.contact.dispose(); this.controls.dispose(); this.renderer.dispose(); try { this.renderer.forceContextLoss(); } catch (e) {}
    this.renderer.domElement.remove(); this.meshes = []; this.disposed = true;
  }
}
install(Brain, { Phys, meshBin, buildGeo, geometryFor, arteryGeometry, organMaterial, muscleMaterial, arteryMaterial, veinMaterial, textSprite, CAP, SKULL_COL, SOFT_COL, VEIN_COL, BONE_COL, BONE_W, glowTex });
// v2.21 any call that can change the picture (focus, layers, labels, hover, loading parts...) asks for a redraw;
// the per-frame helpers (tick*, place*) do not, so a still scene costs almost nothing.
for (const n of Object.getOwnPropertyNames(Brain.prototype)) {
  const f = Brain.prototype[n];
  if (typeof f !== 'function' || /^(constructor|init|tick|place|quality|classify|keyOf|isGone|on4|unit|boxOf|takeState|hit4|aim|isNear|fullFile|secLoad|warm|join|endJoin|ghost|endGhost|eegLevels)/.test(n)) continue;
  Brain.prototype[n] = function (...a) { this.dirty = true; return f.apply(this, a); };
}
window.NUBrain = {
  detail: DETAIL,
  setDetail(v) { try { if (v === 'auto') localStorage.removeItem('nu-3d-detail'); else localStorage.setItem('nu-3d-detail', v); } catch (e) { /* storage blocked */ } location.reload(); },
  create: async (el, opts) => {
    const t = document.createElement('canvas');
    if (!(t.getContext('webgl2') || t.getContext('webgl'))) throw new Error('webgl');
    const B = await new Brain(el, opts).init(); window.NUBrain.last = B; return B;
  }
};
window.dispatchEvent(new Event('nubrain-ready'));
