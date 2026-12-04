// v2.24 microcirculation of the cortex: a schematic block of grey matter under the pia. Pial artery and pial vein on the surface,
// penetrating arterioles going straight down to different depths, ascending venules coming back up, and between them a net of
// capillaries where the arterial side turns into the venous side. Red cells move from the pial artery through the capillaries to the
// pial vein. The layout is generated (seeded, so it is the same every time); widths are enlarged so the vessels can be seen.
import * as THREE from 'three';
import { OrbitControls } from './three/OrbitControls.js';

const COL = { art: new THREE.Color('#c8262e'), ven: new THREE.Color('#3557b0'), cap: new THREE.Color('#9a4a8c') };
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

// block: x across (0..W), y depth below the pia (0 at the surface, negative down), z along the surface (0..D); units: 0.1 mm
const W = 16, D = 10, H = 25;

function tube(points, r, col) {
  const curve = new THREE.CatmullRomCurve3(points);
  const g = new THREE.TubeGeometry(curve, Math.max(8, points.length * 6), r, 10, false);
  const m = new THREE.MeshStandardMaterial({ color: col, roughness: 0.45, metalness: 0 });
  return new THREE.Mesh(g, m);
}

function build(R) {
  const g = new THREE.Group(), paths = [];
  // the net of capillaries: jittered lattice, each node joined to near neighbours
  const nodes = [], edges = [];
  for (let x = 0.8; x < W; x += 1.15) for (let z = 0.8; z < D; z += 1.15) for (let y = -1.2; y > -H + 0.5; y -= 1.15)
    nodes.push(new THREE.Vector3(x + (R() - 0.5) * 0.7, y + (R() - 0.5) * 0.7, z + (R() - 0.5) * 0.7));
  const adj = nodes.map(() => []);
  for (let i = 0; i < nodes.length; i++) {
    const near = [];
    for (let j = 0; j < nodes.length; j++) if (j !== i) { const d = nodes[i].distanceTo(nodes[j]); if (d < 1.9) near.push([d, j]); }
    near.sort((a, b) => a[0] - b[0]);
    for (const [, j] of near.slice(0, 3)) if (!adj[i].includes(j)) { adj[i].push(j); adj[j].push(i); edges.push([i, j]); }
  }
  // pial artery above the pial vein (arteries usually run on top of the veins)
  const artY = 0.9, venY = 0.45;
  const art = [], ven = [];
  for (let k = 0; k <= 8; k++) { const x = (k / 8) * W; art.push(new THREE.Vector3(x, artY + Math.sin(k * 0.9) * 0.15, 3.0 + Math.sin(k * 0.7) * 0.6)); ven.push(new THREE.Vector3(x, venY, 7.2 + Math.cos(k * 0.6) * 0.5)); }
  g.add(tube(art, 0.42, COL.art)); g.add(tube(ven, 0.55, COL.ven));
  // penetrating arterioles (to different depths) and ascending venules, alternating along the block
  const pen = [], asc = [];
  const depths = [0.25, 0.55, 0.9, 0.4, 0.75, 0.6];
  for (let k = 0; k < 6; k++) {
    const x = 1.3 + k * 2.6, dep = -H * depths[k];
    const top = new THREE.Vector3(x, artY, 3.0 + Math.sin(x / W * 8 * 0.7) * 0.6), mid = new THREE.Vector3(x + 0.3, -1, 3.4 + R() * 0.6);
    const P = [top, mid, new THREE.Vector3(x + 0.1, dep / 2, 3.6 + R() * 0.8), new THREE.Vector3(x - 0.2, dep, 3.8 + R() * 0.8)];
    g.add(tube(P, 0.22, COL.art)); pen.push(P);
    const xv = x + 1.3, depv = -H * (0.35 + 0.55 * R());
    const V = [new THREE.Vector3(xv + 0.2, depv, 6.4 + R() * 0.6), new THREE.Vector3(xv, depv / 2, 6.6 + R() * 0.4), new THREE.Vector3(xv - 0.1, -1, 7.0), new THREE.Vector3(xv, venY, 7.2)];
    g.add(tube(V, 0.28, COL.ven)); asc.push(V);
  }
  // capillary colour: from arterial (near an arteriole) to venous (near a venule)
  const pts = list => list.map(P => new THREE.CatmullRomCurve3(P).getPoints(20)).flat();
  const penP = pts(pen), ascP = pts(asc);
  const nearest = (p, Q) => { let best = 1e9; for (const q of Q) { const d = p.distanceToSquared(q); if (d < best) best = d; } return Math.sqrt(best); };
  const da = nodes.map(p => nearest(p, penP)), dv = nodes.map(p => nearest(p, ascP));
  const pos = [], col = [];
  for (const [i, j] of edges) {
    for (const k of [i, j]) { pos.push(nodes[k].x, nodes[k].y, nodes[k].z); const t = da[k] / (da[k] + dv[k]); const c = COL.art.clone().lerp(COL.ven, t); col.push(c.r, c.g, c.b); }
  }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); lg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85 })));
  // join arterioles and venules to the net (pre-capillary arterioles and post-capillary venules: short side branches)
  const sample = (P, n) => { const c = new THREE.CatmullRomCurve3(P); return Array.from({ length: n }, (_, i) => c.getPoint(0.25 + 0.75 * (i + 1) / n)); };
  const closest = p => { let b = 0, bd = 1e9; nodes.forEach((q, i) => { const d = p.distanceTo(q); if (d < bd) { bd = d; b = i; } }); return b; };
  const aOut = [], vIn = [];
  pen.forEach((P, k) => sample(P, 4).forEach(p => { const i = closest(p); aOut.push({ k, p, i }); g.add(tube([p, p.clone().lerp(nodes[i], 0.5), nodes[i]], 0.09, COL.art)); }));
  asc.forEach((V, k) => sample(V.slice().reverse(), 4).forEach(p => { const i = closest(p); vIn.push({ k, p, i }); g.add(tube([nodes[i], nodes[i].clone().lerp(p, 0.5), p], 0.1, COL.ven)); }));
  // red-cell paths: pial artery -> arteriole -> capillaries (shortest path in the net) -> venule -> pial vein
  const bfs = (a, goal) => { const prev = new Int32Array(nodes.length).fill(-1); prev[a] = a; const q = [a]; while (q.length) { const u = q.shift(); if (goal.has(u)) { const p = [u]; let w = u; while (w !== a) { w = prev[w]; p.push(w); } return p.reverse(); } for (const v of adj[u]) if (prev[v] < 0) { prev[v] = u; q.push(v); } } return null; };
  const goals = new Map(vIn.map(v => [v.i, v]));
  for (const ao of aOut) {
    const path = bfs(ao.i, new Set(goals.keys())); if (!path) continue;
    const vi = goals.get(path[path.length - 1]), P = pen[ao.k], V = asc[vi.k];
    const pa = new THREE.CatmullRomCurve3(P), tA = pa.getUtoTmapping ? 0 : 0;
    const pts = [art[0].clone().setX(Math.max(0, P[0].x - 3)), P[0], P[1]];
    // down the arteriole to the side branch
    const c = new THREE.CatmullRomCurve3(P); for (let t = 0.1; t < 1; t += 0.1) { const q = c.getPoint(t); if (q.y < ao.p.y) break; pts.push(q); }
    pts.push(ao.p); for (const i of path) pts.push(nodes[i]); pts.push(vi.p);
    const cv = new THREE.CatmullRomCurve3(V); let started = false;
    for (let t = 0; t <= 1; t += 0.1) { const q = cv.getPoint(t); if (!started && q.y < vi.p.y) continue; started = true; pts.push(q); }
    pts.push(V[V.length - 1], new THREE.Vector3(Math.min(W, V[V.length - 1].x + 3), venY, 7.2));
    paths.push({ pts, capFrom: 3, capN: path.length, tA });
  }
  // the pia and the grey matter (translucent), with faint bands for the cortical layers
  const box = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), new THREE.MeshStandardMaterial({ color: '#e9c9c4', transparent: true, opacity: 0.12, depthWrite: false }));
  box.position.set(W / 2, -H / 2, D / 2); g.add(box);
  const edgesBox = new THREE.LineSegments(new THREE.EdgesGeometry(box.geometry), new THREE.LineBasicMaterial({ color: '#b89a95', transparent: true, opacity: 0.6 }));
  edgesBox.position.copy(box.position); g.add(edgesBox);
  const pia = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ color: '#e39a94', transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false }));
  pia.rotation.x = -Math.PI / 2; pia.position.set(W / 2, 0.02, D / 2); g.add(pia);
  return { g, paths, art, ven, pen, asc };
}

class Cells {
  constructor(paths) {
    this.paths = paths.map(p => { const L = [0]; for (let i = 1; i < p.pts.length; i++) L.push(L[i - 1] + p.pts[i].distanceTo(p.pts[i - 1])); return Object.assign(p, { L, len: L[L.length - 1] }); });
    this.n = Math.min(260, this.paths.length * 4);
    this.st = Array.from({ length: this.n }, (_, i) => ({ p: i % this.paths.length, s: Math.random() * this.paths[i % this.paths.length].len }));
    const g = new THREE.BufferGeometry(); this.pos = new Float32Array(this.n * 3); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.obj = new THREE.Points(g, new THREE.PointsMaterial({ color: '#ff5a4a', size: 0.45, sizeAttenuation: true }));
  }
  tick(dt) {
    for (let i = 0; i < this.n; i++) {
      const c = this.st[i], P = this.paths[c.p];
      let k = 1; while (k < P.L.length - 1 && P.L[k] < c.s) k++;
      const inCap = k > P.capFrom && k < P.capFrom + P.capN + 1;   // red cells slow down in the capillaries
      c.s += dt * (inCap ? 1.2 : 4.5);
      if (c.s >= P.len) { c.s = 0; c.p = Math.floor(Math.random() * this.paths.length); continue; }
      const f = (c.s - P.L[k - 1]) / ((P.L[k] - P.L[k - 1]) || 1), a = P.pts[k - 1], b = P.pts[k];
      this.pos[3 * i] = a.x + (b.x - a.x) * f; this.pos[3 * i + 1] = a.y + (b.y - a.y) * f; this.pos[3 * i + 2] = a.z + (b.z - a.z) * f;
    }
    this.obj.geometry.attributes.position.needsUpdate = true;
  }
}

export function openMicro(el, labelsEl) {
  const W0 = el.clientWidth || 600, H0 = el.clientHeight || 420;
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true }); r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); r.setSize(W0, H0); el.appendChild(r.domElement);
  const s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(38, W0 / H0, 0.1, 500);
  cam.position.set(W / 2 + 22, 7, D / 2 + 27); s.add(new THREE.HemisphereLight('#ffffff', '#c8b8b0', 1.1)); const dl = new THREE.DirectionalLight('#ffffff', 1.2); dl.position.set(10, 30, 20); s.add(dl);
  const { g, paths, art, ven, pen, asc } = build(rng(11)); s.add(g);
  const cells = new Cells(paths); s.add(cells.obj);
  const ctl = new OrbitControls(cam, r.domElement); ctl.target.set(W / 2, -H / 2 + 1.5, D / 2); ctl.enableDamping = true; ctl.update();
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // labels (HTML, so the page translator handles them)
  const tags = [['Pial artery', art[6]], ['Pial vein', ven[2]], ['Penetrating arteriole', pen[2][2]], ['Ascending venule', asc[4][1]], ['Capillary bed', new THREE.Vector3(W / 2, -H * 0.62, D / 2)]].map(([t, p]) => {
    const d = document.createElement('div'); d.className = 'mtag'; d.textContent = t; labelsEl.appendChild(d); return { d, p }; });
  let raf = 0, prev = performance.now(), alive = true;
  const loop = () => {
    if (!alive) return; raf = requestAnimationFrame(loop);
    const now = performance.now(), dt = Math.min(0.1, (now - prev) / 1000); prev = now;
    if (!reduce) cells.tick(dt); ctl.update(); r.render(s, cam);
    const w = el.clientWidth, h = el.clientHeight;
    for (const t of tags) { const v = t.p.clone().project(cam); t.d.style.transform = `translate(${(v.x + 1) / 2 * w}px,${(1 - v.y) / 2 * h}px)`; t.d.style.opacity = v.z < 1 ? 1 : 0; }
  };
  loop();
  const onR = () => { const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; r.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); };
  window.addEventListener('resize', onR);
  return () => { alive = false; cancelAnimationFrame(raf); window.removeEventListener('resize', onR); ctl.dispose();
    s.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); r.dispose(); r.domElement.remove(); labelsEl.innerHTML = ''; };
}
