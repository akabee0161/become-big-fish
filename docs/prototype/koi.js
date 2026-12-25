// 捨てる前提の見本。コイの形・色・泳ぎをコードで作る。
import * as T from 'three';
export const NOSE = 1, BASE = -0.68, END = -1.2; // 鼻先・尾の付け根・尾びれの先（x）
const COL = { back: '#434b3a', base: '#777b66', mesh: '#4c4a40', belly: '#b3b7a3', fin: '#5c604e' };

// 輪切りの表: [鼻先からの割合, 背までの高さ, 腹までの深さ, 横幅の半分]
const RINGS = [
  [0, .012, .018, .018], [.02, .045, .05, .055], [.06, .088, .085, .092], [.13, .148, .135, .132],
  [.21, .205, .178, .163], [.3, .258, .212, .184], [.4, .283, .226, .188], [.5, .27, .216, .177],
  [.62, .225, .182, .147], [.75, .168, .138, .102], [.87, .128, .108, .062], [1, .118, .104, .034], [1.05, .1, .088, .014], [1.08, .06, .05, .003],
];
function at(s, k) { // 表のあいだをなめらかにつなぐ
  let i = 0; while (i < RINGS.length - 2 && s > RINGS[i + 1][0]) i++;
  const p = j => RINGS[Math.max(0, Math.min(RINGS.length - 1, j))];
  const a = p(i), b = p(i + 1), h = b[0] - a[0], t = (s - a[0]) / h;
  const m = (q, r) => q === r ? 0 : (r[k] - q[k]) / (r[0] - q[0]);
  const m0 = i ? (m(p(i - 1), a) + m(a, b)) / 2 : m(a, b), m1 = (m(a, b) + m(b, p(i + 2))) / 2;
  const t2 = t * t, t3 = t2 * t;
  return (2*t3-3*t2+1)*a[k] + (t3-2*t2+t)*h*m0 + (-2*t3+3*t2)*b[k] + (t3-t2)*h*m1;
}
const X = s => NOSE + (BASE - NOSE) * s;
const midY = s => -.055 * Math.max(0, 1 - s / .3) ** 2; // 口は少し下

// 泳ぎ: 頭は小さく、尾ほど大きく横へ振れる波。uTurn は曲がる向きへの体の反り
const uniforms = () => ({ uT: { value: 0 }, uAmp: { value: .19 }, uTurn: { value: 0 } });
const gl = many => `uniform float uT,uAmp,uTurn;${many ? 'attribute float iPh;' : ''}
float bendAt(float x){float d=(1.-x)/2.2;return uAmp*(.16-.5*d+1.3*d*d)*sin(6.2832*(d*.95-uT${many ? '-iPh' : ''}))+uTurn*d*d;}
`;
const ANG = 'float ang=atan((bendAt(position.x+.01)-bendAt(position.x-.01))/.02),cb=cos(ang),sb=sin(ang);';
const MOVE = 'vec3 transformed=vec3(position.x-position.z*sb,position.y,bendAt(position.x)+position.z*cb);';
function bendable(m, u, many = false) {
  const depth = m.isMeshDepthMaterial;
  m.customProgramCacheKey = () => 'bend' + many + depth; // 中身の違うシェーダーを混ぜない
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = gl(many) + s.vertexShader.replace('#include <begin_vertex>', (depth ? ANG : '') + MOVE);
    if (!depth) s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + ANG +
      'objectNormal=vec3(objectNormal.x*cb-objectNormal.z*sb,objectNormal.y,objectNormal.x*sb+objectNormal.z*cb);');
  };
  return m;
}
const mix = (a, b, t) => '#' + new T.Color(a).lerp(new T.Color(b), Math.max(0, Math.min(1, t))).getHexString();
function tex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}
const tone = v => v < .42 ? mix(COL.back, COL.base, (v - .1) / .3) : mix(COL.base, '#cfd2bd', (v - .42) / .22);
const skin = () => tex(1024, 512, (g, w, h) => { // 横=鼻先→尾、縦=背→腹
  for (let y = 0; y < h; y += 2) { g.fillStyle = tone(y / h); g.fillRect(0, y, w, 2); }
  const rows = 12, dx = w * .0285, dy = h * .8 / rows;
  for (let c = 27; c >= 0; c--) for (let r = 0; r <= rows; r++) { // 前のうろこが後ろに重なる
    const x = w * .225 + c * dx, y = (r + (c % 2) / 2) * dy, v = y / h;
    if (x < w * (.235 + .03 * Math.sin(v * 3.14))) continue;
    g.beginPath(); g.ellipse(x, y, dx * 1.12, dy * .56, 0, 0, 7);
    g.fillStyle = tone(v); g.fill();
    g.globalAlpha = Math.max(0, 1 - Math.max(0, v - .4) * 2.3); g.strokeStyle = v < .25 ? mix(COL.back, '#1a1228', .45) : COL.mesh; g.lineWidth = 3; g.stroke(); g.globalAlpha = 1;
  }
  g.strokeStyle = mix(COL.mesh, '#1a1228', .35); g.lineWidth = 6; g.beginPath(); // えらぶた
  g.moveTo(w * .185, h * .2); g.bezierCurveTo(w * .25, h * .33, w * .255, h * .6, w * .17, h * .86); g.stroke();
  g.fillStyle = '#2a2a22'; g.beginPath(); g.ellipse(w * .048, h * .3, 5, 9, 0, 0, 7); g.fill(); // 鼻の穴
});
const finTex = (a, b) => tex(256, 128, (g, w, h) => { // 横=すじの並び、縦=付け根→先
  for (let x = 0; x < w; x++) { g.fillStyle = mix(a, b, x / w); g.fillRect(x, 0, 1, h); }
  g.strokeStyle = 'rgba(26,18,40,.38)'; g.lineWidth = 3;
  for (let x = 6; x < w; x += 15) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
});
function grid(nu, nv, f) { // f(u,v) → [x,y,z]
  const p = [], uv = [], ix = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { p.push(...f(i / nu, j / nv)); uv.push(i / nu, 1 - j / nv); }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
function bodyGeo(N = 52, M = 32) {
  const p = [], uv = [], ix = [];
  for (let i = 0; i <= N; i++) { const s = 1.08 * (i / N) ** 1.25; for (let j = 0; j < M; j++) {
    const a = j / M * 2 * Math.PI, c = Math.cos(a), q = Math.sin(a);
    p.push(X(s), midY(s) + c * (c > 0 ? at(s, 1) : at(s, 2)), Math.sign(q) * Math.abs(q) ** .9 * at(s, 3));
    uv.push(s, 1 - (a <= Math.PI ? a / Math.PI : 2 - a / Math.PI));
  } }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * M + j, b = i * M + (j + 1) % M; ix.push(a, a + M, b, b, a + M, b + M); }
  for (let j = 1; j < M - 1; j++) ix.push(0, j, j + 1);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
const lerp = (a, b, t) => a + (b - a) * t;
const dorsal = (a, b) => grid(a, b, (u, v) => { const s = lerp(.36, .8, u), h = .165 * Math.sin(Math.min(1, .25 + u * 6) * 1.5708) * (1 - .5 * u);
  return [X(s) - v * (.15 - .02 * u), midY(s) + at(s, 1) - .015 + v * h, 0]; });
const anal = (a, b) => grid(a, b, (u, v) => { const s = lerp(.76, .87, u), h = lerp(.19, .07, u); return [X(s) - v * .11, -at(s, 2) + .015 - v * h, 0]; });
const tail = (a, b) => grid(a, b, (u, v) => { const t = 1 - 2 * u, k = Math.abs(t), len = .2 + .36 * k ** 1.25 - .1 * k ** 9;
  return [BASE + .03 - v * len, t * (.1 + .28 * v ** .85) + .005, 0]; });
const fan = (len, wid, a = 10, b = 4) => grid(a, b, (u, v) => { const q = lerp(-.3, .95, u), l = len * (1 - .5 * u ** 2) * (1 - .25 * (1 - u) ** 6);
  return [lerp(.03 - .06 * u, -Math.sin(q) * l, v), -.02 * v * v, lerp(0, Math.cos(q) * l * wid, v)]; });
const PAIRS = [[.235, .34, -.12, .125, 'pec', .5], [.52, .2, -.175, .075, 'pel', .85]];
let cache; const texs = () => cache ??= { skin: skin(), back: finTex(COL.back, COL.back), fin: finTex(COL.fin, COL.fin), tail: finTex(COL.back, COL.fin) };
const std = map => new T.MeshStandardMaterial({ map, roughness: .5, side: T.DoubleSide });

export function makeKoi() {
  const fish = new T.Group(), parts = [], u = uniforms(), t = texs();
  const bendAt = x => { const d = (1 - x) / 2.2; return u.uAmp.value * (.16 - .5*d + 1.3*d*d) * Math.sin(6.2832 * (d*.95 - u.uT.value)) + u.uTurn.value * d * d; };
  const depth = bendable(new T.MeshDepthMaterial({ side: T.DoubleSide }), u);
  for (const [g, map] of [[bodyGeo(), t.skin], [dorsal(22, 4), t.back], [anal(8, 4), t.fin], [tail(28, 8), t.tail]]) {
    const o = new T.Mesh(g, bendable(std(map), u)); o.frustumCulled = false; o.castShadow = true; o.customDepthMaterial = depth; fish.add(o);
  }
  const pivot = x => { const g = new T.Group(); g.userData.x = x; parts.push(g); fish.add(g); return g; };
  const fins = [], finM = std(t.fin);
  for (const [s, len, y, z, kind] of PAIRS) for (const side of [1, -1]) {
    const g = pivot(X(s)), h = new T.Group(); h.position.set(0, y, z * side); h.scale.z = side; const o = new T.Mesh(fan(len, .85), finM); o.castShadow = true; h.add(o); g.add(h); fins.push({ o, kind });
  }
  const plain = c => new T.MeshStandardMaterial({ color: c, roughness: .25 });
  const eyeW = plain('#d8cfa6'), eyeP = plain('#1a1228'), lipM = plain('#85856d'), ball = new T.SphereGeometry(1, 20, 14);
  const head = pivot(X(.1)), ox = X(.1);
  for (const side of [1, -1]) {
    const e = new T.Group(); e.position.set(X(.105) - ox, .035, side * .108); e.rotation.y = side * .28; head.add(e);
    const w = new T.Mesh(ball, eyeW); w.scale.set(.032, .032, .018); const p = new T.Mesh(ball, eyeP); p.scale.set(.022, .022, .012); p.position.z = side * .0125; e.add(w, p);
    for (const [dx, dy, l] of [[-.045, -.015, .1], [-.02, .012, .055]]) { // ひげ
      const c = new T.CatmullRomCurve3([[0, 0, 0], [-.01, -l * .5, side * l * .3], [-l * .45, -l, side * l * .4]].map(a => new T.Vector3(...a)));
      const b = new T.Mesh(new T.TubeGeometry(c, 8, .006, 6), lipM); b.position.set(NOSE + dx - ox, -.07 + dy, side * (.052 + dx * -.3 - .008)); head.add(b);
    }
  }
  const lip = new T.Mesh(new T.TorusGeometry(.021, .011, 10, 20), lipM); lip.rotation.y = Math.PI / 2; lip.position.set(NOSE - .006 - ox, -.06, 0); head.add(lip);
  const hole = new T.Mesh(ball, eyeP); hole.scale.set(.006, .016, .017); hole.position.copy(lip.position); head.add(hole);
  return { fish, u, update(sec) {
    for (const g of parts) { const x = g.userData.x; g.position.set(x, 0, bendAt(x)); g.rotation.y = -Math.atan((bendAt(x + .01) - bendAt(x - .01)) / .02); }
    for (const f of fins) f.o.rotation.x = f.kind === 'pec' ? .5 + .22 * Math.sin(sec * 2.1) : .85 + .08 * Math.sin(sec * 2.1 + 1);
    const m = 1 + .22 * Math.max(0, Math.sin(sec * 1.7)); lip.scale.set(1, m, 1); hole.scale.y = .016 * m;
  } };
}
function merge(list) { // 部品を 1 つにまとめて、描く回数を減らす
  const p = [], n = [], uv = [], ix = [];
  for (const g of list) { const o = p.length / 3; p.push(...g.attributes.position.array); n.push(...g.attributes.normal.array); uv.push(...g.attributes.uv.array); for (const i of g.index.array) ix.push(i + o); }
  const g = new T.BufferGeometry(); for (const [k, a, c] of [['position', p, 3], ['normal', n, 3], ['uv', uv, 2]]) g.setAttribute(k, new T.Float32BufferAttribute(a, c)); g.setIndex(ix); return g;
}
export function makeSchool(count) { // 群れ: 面を減らしたコイを、まとめて描く
  const u = uniforms(), t = texs(), group = new T.Group(), ph = Float32Array.from({ length: count }, (_, i) => (i * .618) % 1);
  const put = (g, x, y, z, rx, sx, sy, sz) => g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, 0, 0)), new T.Vector3(sx, sy, sz)));
  const pairs = PAIRS.flatMap(([s, len, y, z, , rx]) => [1, -1].map(d => put(fan(len, .85, 5, 2), X(s), y, z * d, rx * d, 1, 1, d)));
  const eye = (r, d, z) => [1, -1].map(q => put(new T.SphereGeometry(1, 8, 6), X(.105), .035, q * z, 0, r, r, d));
  const depth = bendable(new T.MeshDepthMaterial({ side: T.DoubleSide }), u, true);
  const list = [[bodyGeo(26, 16), std(t.skin)], [dorsal(8, 1), std(t.back)], [merge([anal(3, 1), tail(12, 3), ...pairs]), std(t.fin)],
    [merge(eye(.032, .018, .108)), new T.MeshStandardMaterial({ color: '#d8cfa6' })], [merge(eye(.022, .014, .119)), new T.MeshStandardMaterial({ color: '#1a1228' })]]
    .map(([g, m], i) => { g.setAttribute('iPh', new T.InstancedBufferAttribute(ph, 1)); const o = new T.InstancedMesh(g, bendable(m, u, true), count); o.frustumCulled = false; o.castShadow = i < 3; o.customDepthMaterial = depth; group.add(o); return o; });
  return { group, u, place(i, m) { for (const o of list) o.setMatrixAt(i, m); }, done() { for (const o of list) o.instanceMatrix.needsUpdate = true; } };
}
