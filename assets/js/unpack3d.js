// v2.21 unpacks the 3D files written by tools/pack3d.py back to exactly the original bytes.
// meshes: the manifest's mesh list (block offsets), src: the gunzipped packed stream, total: original file size.
const KEYS = ['vo', 'fo', 'xo', 'wo', 'ao', 'no', 'so', 'sdo', 'sko', 'sto'];
// v4.3 brain, spine, body and skull files come in two parts: "a" (brain surface; cord, nerves, eyes) is loaded first, "b" (the deep
// structures; bones, discs, arteries, muscles) when it is needed. Same rule as part_a() in tools/pack3d.py.
const NERVE_KINDS = /^(cord|grey|nerve|dura|root_ventral|root_dorsal|root_nerve|ramus|plexus|sclera|cornea|iris|pupil)$/;
export const partA = me => me.kind ? NERVE_KINDS.test(me.kind) : me.xo !== undefined || me.no !== undefined || /^(medulla|pons|midbrain)$/.test(me.id);
const lenOf = (k, me) => ({ vo: me.nv * 6, fo: me.nf * 3 * me.ix, xo: me.nv * 4, wo: me.nv, ao: me.nv, no: me.nv * 2 + ((me.nv * 2) % 4 ? 2 : 0) + me.nv * 4 }[k] || 0);
export function unpack3d(meshes, src, total, part, into) {
  const bl = [];
  for (const me of meshes) for (const k of KEYS) if (me[k] !== undefined) bl.push([me[k], k, me]);
  bl.sort((a, b) => a[0] - b[0]);
  const out = into ? new Uint8Array(into) : new Uint8Array(total), s = new Uint8Array(src);
  let p = 0, end = 0;
  if (part) for (const [o, k, me] of bl) end = Math.max(end, o + lenOf(k, me));
  for (let i = 0; i < bl.length; i++) {
    const [off, k, me] = bl[i]; let ln = (i + 1 < bl.length ? bl[i + 1][0] : total) - off;
    if (part) { if (partA(me) !== (part === 'a')) continue; ln = Math.min(ln, end - off); }
    let used = 0;
    if (k === 'vo') {              // positions: per axis, deltas modulo 2^16, low-byte plane then high-byte plane
      const nv = me.nv, n = nv * 3;
      for (let a = 0; a < 3; a++) {
        let acc = 0;
        for (let j = 0; j < nv; j++) {
          const q = a * nv + j;
          acc = (acc + (s[p + q] | (s[p + n + q] << 8))) & 0xffff;
          const o = off + (j * 3 + a) * 2; out[o] = acc & 255; out[o + 1] = acc >> 8;
        }
      }
      used = n * 2;
    } else if (k === 'fo') {       // triangle indices: zigzag deltas in byte planes
      const n = me.nf * 3, ix = me.ix;
      let acc = 0;
      for (let j = 0; j < n; j++) {
        let z = 0;
        for (let b = 0; b < ix; b++) z += s[p + b * n + j] * (1 << (8 * b));   // no sign trouble for 4 bytes
        const d = (z >>> 1) ^ -(z & 1);                                          // zigzag back to signed
        acc = ix === 2 ? (acc + d) & 0xffff : (acc + d) >>> 0;
        const o = off + j * ix;
        for (let b = 0; b < ix; b++) out[o + b] = (acc >>> (8 * b)) & 255;
      }
      used = n * ix;
    } else if (k === 'xo') {       // shipped normals + shading: 4 byte planes
      const nv = me.nv;
      for (let c = 0; c < 4; c++) for (let j = 0; j < nv; j++) out[off + j * 4 + c] = s[p + c * nv + j];
      used = nv * 4;
    }
    p += used;
    out.set(s.subarray(p, p + ln - used), off + used); p += ln - used;
  }
  if (part === 'b') { out.set(s.subarray(p, p + total - end), end); p += total - end; }
  if (p !== s.length) throw new Error('unpack3d: size mismatch');
  return out.buffer;
}

// Fetch a packed file (gzip bytes as served), gunzip it in the browser; returns an ArrayBuffer of the stream.
export async function gunzipFetch(url) {
  if (typeof DecompressionStream === 'undefined') throw new Error('no DecompressionStream');
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status);
  const ab = await r.arrayBuffer(), u = new Uint8Array(ab, 0, 2);
  if (!(u[0] === 0x1f && u[1] === 0x8b)) return ab;            // already decoded by the server (Content-Encoding)
  return new Response(new Blob([ab]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

// v4.4 light copies for the distant view (tools/far3d.mjs): far.json holds only the number of points and triangles of every mesh; the
// blocks follow each other in a fixed order, each filled up to 4 bytes. Returns the mesh list for one file (or one part of it) with offsets.
const FAR_KEYS = ['xo', 'wo', 'ao', 'no', 'so', 'sdo', 'sko', 'sto', 'mo'], up4 = n => (n + 3) & ~3;
export const farAO = me => (me.kind === 'bone' || me.kind === 'tooth') && /^(skull|mandible|teeth)$/.test(me.id);
export function farLayout(sec, meshes, n, part) {
  const out = []; let o = 0; const add = l => { const a = o; o += up4(l); return a; };
  meshes.forEach((me, i) => {
    const nv = n[2 * i], nf = n[2 * i + 1]; if (!nf || (part && partA(me) !== (part === 'a'))) return;
    const ix = nv < 65536 ? 2 : 4, q = Object.assign({}, me, { nv, nf, ix, lod: { sec, i } }); q.vo = add(nv * 6); q.fo = add(nf * 3 * ix);
    const L = { xo: nv * 4, wo: nv, ao: nv, no: up4(nv * 2) + nv * 4, so: nv * 2, sdo: nv * 2, sko: nv, sto: me.sdo !== undefined ? nv * 2 : nv, mo: nv * 4 };
    for (const k of FAR_KEYS) if (me[k] !== undefined) q[k] = add(L[k]);
    if (sec === 'skull' && farAO(me)) q.ao = add(nv);      // the baked shading of the skull travels with it
    out.push(q);
  });
  return { meshes: out, bytes: o };
}
