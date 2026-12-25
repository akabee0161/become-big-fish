// 滝のぼりの場面（見るだけ）。コイが滝をのぼり、頂上で竜になって空へ昇る
import * as T from 'three';
export const LEAP = 1.3, CLIMB = 7, FLASH = 8.1, END = 14.5, TOP = 22;
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const canvasTex = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; };

function makeDragon(skin) {
  const g = new T.Group(), RN = 72, M = 14, W = [];
  // 通り道: 滝をまっすぐ上がり、頂上から輪を描いて昇る
  const pts = [[0, -14, 1], [0, -4, 1], [0, 6, 1], [0, 16, 1.2], [0, 23, 2.2], [.2, 27, 3.4]];
  for (let k = 1; k < 130; k++) { const a = k * .72; pts.push([3.1 * Math.sin(a), 28 + Math.min(k, 16) * .9 + .45 * Math.sin(k * 1.9), -.8 + 3.1 * Math.cos(a)]); }
  const curve = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))); curve.arcLengthDivisions = 2600;
  const LEN = curve.getLength(), SN = 1500, P = [], F = [], U = [], R = [], up = new T.Vector3(0, 0, 1);
  for (let k = 0; k <= SN; k++) P.push(curve.getPointAt(k / SN));
  for (let k = 0; k <= SN; k++) { // 体の向き: 前の点の向きを引き継ぎ、少しずつ背中を上へ戻す
    const t = P[Math.min(SN, k + 1)].clone().sub(P[Math.max(0, k - 1)]).normalize(); up.y += .05 * (1 - Math.abs(t.y)); up.addScaledVector(t, -up.dot(t)).normalize();
    F.push(t); U.push(up.clone()); R.push(new T.Vector3().crossVectors(t, up));
  }
  const s0 = 41, at = s => Math.max(0, Math.min(SN, s / LEN * SN)), mix = (l, k) => { const i = Math.min(SN - 1, Math.floor(k)); return l[i].clone().lerp(l[i + 1], k - i); };
  const rad = u => (.27 + .2 * smooth(0, .22, u)) * (1 - .93 * smooth(.38, 1, u));
  const body = new T.BufferGeometry(), bp = new Float32Array((RN + 1) * M * 3), bn = new Float32Array(bp.length), uv = [], ix = [];
  for (let i = 0; i <= RN; i++) for (let j = 0; j < M; j++) { const a = j / M * 2; uv.push(.32 + .5 * Math.abs((i / 9) % 2 - 1), 1 - (a <= 1 ? a : 2 - a)); }
  for (let i = 0; i < RN; i++) for (let j = 0; j < M; j++) { const a = i * M + j, b = i * M + (j + 1) % M; ix.push(a, a + M, b, b, a + M, b + M); }
  body.setAttribute('position', new T.BufferAttribute(bp, 3)); body.setAttribute('normal', new T.BufferAttribute(bn, 3)); body.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); body.setIndex(ix);
  const skinM = new T.MeshStandardMaterial({ map: skin, roughness: .4, side: T.DoubleSide }); skinM.color.setRGB(2.7, 2.1, 1);
  const ridge = new T.BufferGeometry(), rp = new Float32Array((RN + 1) * 6), rx = []; for (let i = 0; i < RN; i++) rx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  ridge.setAttribute('position', new T.BufferAttribute(rp, 3)); ridge.setIndex(rx);
  const std = (c, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: .5, ...o }), pale = std('#f4eed6'), gold = std('#d79a33'), fire = std('#f0782a', { side: T.DoubleSide, flatShading: true }), dark = std('#1a1228'), eyeM = std('#ffd84a', { emissive: '#a86a00' });
  for (const m of [new T.Mesh(body, skinM), new T.Mesh(ridge, fire)]) { m.frustumCulled = false; g.add(m); }
  const ball = new T.SphereGeometry(1, 20, 14), blob = (m, p, s, to) => { const o = new T.Mesh(ball, m); o.position.set(...p); o.scale.set(...s); to.add(o); return o; };
  const tube = (l, r, m, to) => { const o = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(l.map(p => new T.Vector3(...p))), 14, r, 7), m); to.add(o); return o; };
  const head = new T.Group(); g.add(head); // 頭: 前が +x、上が +y
  blob(pale, [.1, .08, 0], [.56, .4, .42], head); blob(pale, [.72, .02, 0], [.52, .2, .27], head); blob(pale, [1.08, .1, 0], [.18, .15, .24], head);
  const jaw = new T.Group(); jaw.position.set(.15, -.16, 0); blob(pale, [.45, -.04, 0], [.48, .1, .22], jaw); head.add(jaw);
  blob(std('#b8402e'), [.6, -.12, 0], [.42, .07, .18], head);
  const manes = [], whisk = [];
  for (const d of [1, -1]) {
    blob(gold, [.32, .34, d * .24], [.24, .08, .12], head); blob(eyeM, [.36, .23, d * .29], [.13, .11, .08], head); blob(dark, [.41, .23, d * .345], [.045, .085, .04], head); blob(dark, [1.2, .15, d * .13], [.04, .04, .04], head);
    tube([[-.05, .35, d * .2], [-.45, .72, d * .34], [-1, .95, d * .4]], .065, gold, head); tube([[-.45, .72, d * .34], [-.5, .98, d * .42], [-.72, 1.18, d * .46]], .045, gold, head);
    whisk.push(tube([[1.12, .02, d * .2], [1.35, -.1, d * .6], [.9, -.1, d * 1.05], [.1, .1, d * 1.35], [-.7, 0, d * 1.5]], .024, gold, head));
    for (let i = 0; i < 6; i++) { const c = new T.Mesh(new T.ConeGeometry(.15, .95, 5).translate(0, .42, 0), fire); c.position.set(-.12 - .05 * i, .3 - i * .13, d * (.26 + .03 * i)); c.rotation.set(d * (.25 + i * .28), 0, 1.75 + i * .06); head.add(c); manes.push(c); }
    for (const x of [.55, .72, .9]) { const c = new T.Mesh(new T.ConeGeometry(.035, .13, 6).rotateX(Math.PI), pale); c.position.set(x, -.17, d * .17); head.add(c); }
  }
  const legs = [[15, 1], [15, -1], [38, 1], [38, -1]].map(([ring, d]) => { const l = new T.Group(); tube([[0, -.15, d * .4], [.1, -.55, d * .85], [-.3, -1, d * .95]], .13, pale, l); for (const z of [-.16, 0, .16]) tube([[-.3, -1, d * .95], [-.05, -1.12, d * .95 + z * 1.4], [.08, -1.3, d * .95 + z * 1.7]], .045, gold, l); g.add(l); return { l, ring }; });
  const tuft = new T.Group(); for (let i = 0; i < 7; i++) { const c = new T.Mesh(new T.ConeGeometry(.13, 1.3 - Math.abs(i - 3) * .16, 5).translate(0, .55, 0), fire); c.rotation.z = Math.PI / 2 + (i - 3) * .2; tuft.add(c); } g.add(tuft);
  const m4 = new T.Matrix4(), put = (o, k, size = 1) => { const f = mix(F, k).normalize(), u = mix(U, k).normalize(), r = new T.Vector3().crossVectors(f, u); m4.makeBasis(f, u, r); o.quaternion.setFromRotationMatrix(m4); o.position.copy(mix(P, k)); o.scale.setScalar(size); };
  return { g, headAt: t => mix(P, at(s0 + t * 7)), update(t) {
    const s = s0 + t * 7;
    for (let i = 0; i <= RN; i++) {
      const k = at(s - .3 - i * .28), c = mix(P, k), f = mix(F, k), u = mix(U, k), r = mix(R, k), q = rad(i / RN), w = .16 * Math.sin(i * .42 - t * 7) * Math.min(1, i / 10); c.addScaledVector(r, w);
      for (let j = 0; j < M; j++) { const a = j / M * 6.2832, x = Math.cos(a), y = Math.sin(a), n = (i * M + j) * 3; for (const [h, ax] of [[0, 'x'], [1, 'y'], [2, 'z']]) { const v = u[ax] * x + r[ax] * y; bn[n + h] = v; bp[n + h] = c[ax] + v * q; } }
      const tip = q + (i < 3 || i === RN ? 0 : (i % 2 ? .36 : .14) * (.35 + q)); for (const [h, ax] of [[0, 'x'], [1, 'y'], [2, 'z']]) { rp[i * 6 + h] = c[ax] + u[ax] * q * .9; rp[i * 6 + 3 + h] = c[ax] + u[ax] * tip - f[ax] * .22; }
      if (i === RN) W[0] = c;
    }
    for (const a of [body.attributes.position, body.attributes.normal, ridge.attributes.position]) a.needsUpdate = true;
    put(head, at(s), 1.05); jaw.rotation.z = -.16 - .12 * Math.sin(t * 3); whisk.forEach((o, i) => { o.rotation.x = .12 * Math.sin(t * 4 + i); }); manes.forEach((o, i) => { o.scale.y = 1 + .15 * Math.sin(t * 9 + i); });
    for (const { l, ring } of legs) { put(l, at(s - .3 - ring * .28), .85); l.rotateZ(.25 * Math.sin(t * 3 + ring)); }
    put(tuft, at(s - .3 - RN * .28), .9); tuft.position.copy(W[0]);
  } };
}

export function makeFalls(rock, skin) {
  let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const scene = new T.Scene(), M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), V = new T.Vector3(), S = new T.Vector3(), C = new T.Color();
  scene.background = canvasTex(4, 256, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#3f86b8'); q.addColorStop(.55, '#a9d3dc'); q.addColorStop(1, '#fbe3b0'); g.fillStyle = q; g.fillRect(0, 0, w, h); });
  scene.add(new T.HemisphereLight('#eef6ff', '#8a8a68', 2.2)); const sun = new T.DirectionalLight('#ffe9b8', 2.8); sun.position.set(6, 9, 10); scene.add(sun);
  const std = (c, o) => new T.MeshStandardMaterial({ color: c, roughness: .95, ...o });
  // がけ
  const N = 210, wall = new T.InstancedMesh(rock, std('#fff'), N); wall.frustumCulled = false;
  for (let i = 0; i < N; i++) { const d = i % 2 ? 1 : -1, y = -1 + (i / N) * (TOP + 1), s = 1.1 + rnd() * 1.5, x = d * (3 + s * .7 + rnd() ** 1.4 * 9); M.compose(V.set(x, y, -.8 + rnd() * 1.4 + (Math.abs(x) - 3) * .16), Q.setFromEuler(E.set(rnd() * 6, rnd() * 6, rnd() * 6)), S.set(s, s, s)); wall.setMatrixAt(i, M); wall.setColorAt(i, C.set(['#7b7568', '#8d8672', '#6c7059', '#77805a'][i % 4])); }
  scene.add(wall); const back = new T.Mesh(new T.PlaneGeometry(40, TOP + 2), std('#5f5c4e')); back.position.set(0, TOP / 2 - 2.4, -1.6); scene.add(back);
  const land = new T.Mesh(new T.BoxGeometry(40, 1, 16), std('#6f8a45')); land.position.set(0, TOP - 1.6, -10); scene.add(land);
  const pine = new T.InstancedMesh(new T.ConeGeometry(1, 2.4, 7), std('#3f6b3a'), 66); for (let i = 0; i < 66; i++) { if (i % 3 === 0) V.set((i % 2 ? 1 : -1) * (4.2 + rnd() * 11), 0, -3.5 - rnd() * 7); const k = i % 3, x = V.x, z = V.z; M.compose(new T.Vector3(x, TOP + k * 1.05, z), Q.identity(), S.setScalar(1.35 - k * .32)); pine.setMatrixAt(i, M); } scene.add(pine);
  // 水: 2 枚の流れを違う速さで落とす
  const flow = (base, line, n, alpha) => { const t = canvasTex(256, 512, (g, w, h) => { if (base) { g.fillStyle = base; g.fillRect(0, 0, w, h); } g.lineCap = 'round'; for (let i = 0; i < n; i++) { const x = rnd() * w, y = rnd() * h, l = 50 + rnd() * 220; g.strokeStyle = line; g.globalAlpha = alpha * (.3 + rnd() * .7); g.lineWidth = 1 + rnd() * 5; for (const o of [0, -h]) { g.beginPath(); g.moveTo(x, y + o); g.lineTo(x, y + o + l); g.stroke(); } } }); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1, 2.2); return t; };
  const sheet = (w, z, map, clear) => { const g = new T.PlaneGeometry(w, TOP + 5, 10, 60), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i) + (TOP + 5) / 2 - 1, over = Math.max(0, y - TOP + 1); p.setXYZ(i, x * (1 + .12 * (1 - y / TOP)), y - over * .82, z + .35 * Math.cos(x * .8) - over * 1.6); } g.computeVertexNormals(); const m = new T.Mesh(g, new T.MeshBasicMaterial({ map, transparent: clear, depthWrite: !clear, side: T.DoubleSide })); m.frustumCulled = false; scene.add(m); return map; };
  const f1 = sheet(6.4, 0, flow('#7fc0d6', '#e9fbff', 170, .75), false), f2 = sheet(6, .22, flow('', '#ffffff', 90, .8), true);
  const pool = new T.Mesh(new T.CircleGeometry(20, 40).rotateX(-Math.PI / 2), std('#3f93a8', { roughness: .25 })); pool.position.y = -.6; scene.add(pool);
  // しぶき
  const dot = canvasTex(32, 32, g => { const q = g.createRadialGradient(16, 16, 1, 16, 16, 15); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 32, 32); });
  const puff = (n, size, op) => { const a = new Float32Array(n * 3), g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(a, 3)); const o = new T.Points(g, new T.PointsMaterial({ map: dot, size, transparent: true, opacity: op, depthWrite: false })); o.frustumCulled = false; scene.add(o); const seeds = Array.from({ length: n }, () => [rnd(), rnd(), rnd(), rnd()]); return { a, g, o, seeds }; };
  const foam = puff(150, 1.5, .7), spray = puff(46, .38, .95), stars = puff(90, .55, 1), clouds = Array.from({ length: 9 }, (_, i) => { const c = new T.Group(); for (let k = 0; k < 5; k++) { const s = new T.Sprite(new T.SpriteMaterial({ map: dot, opacity: .75, depthWrite: false })); s.position.set((k - 2) * 1.5, rnd() * .8, 0); s.scale.set(4.5, 2.6, 1); c.add(s); } c.position.set((rnd() - .5) * 26, 29 + i * 3.4, -11 - rnd() * 7); scene.add(c); return c; });
  const dragon = makeDragon(skin); scene.add(dragon.g);
  const look = new T.Vector3(), X = new T.Vector3(), Y = new T.Vector3(), Z = new T.Vector3(), pos = new T.Vector3(), prev = new T.Vector3();
  const where = (t, o) => { // コイの場所
    if (t < LEAP) { const k = t / LEAP; return o.set(.8 * (1 - k), -1.6 + 3.4 * Math.sin(k * 1.75), 6.5 - 5.5 * k); }
    const c = (t - LEAP) / (CLIMB - LEAP), y = 1.75 + (TOP - 1.75) * (c + .035 * Math.sin(c * 6.2832 * 3)); // ときどき流れに押される
    if (t < CLIMB) return o.set(1.3 * Math.sin(c * 9) * Math.min(1, c * 5) * Math.min(1, (1 - c) * 5), y, 1);
    const k = (t - CLIMB) / (FLASH - CLIMB); return o.set(0, TOP + 5 * Math.sin(k * 1.5), 1 + 2.4 * k);
  };
  return { scene, update(t, dt, koi, cam) {
    f1.offset.y += dt * .85; f2.offset.y += dt * 1.25; const isKoi = t < FLASH; koi.fish.visible = isKoi; dragon.g.visible = !isKoi;
    where(Math.min(t, FLASH), pos);
    if (isKoi) {
      where(Math.max(0, t - .04), prev); X.copy(pos).sub(prev); if (X.y < .01) X.y = .01; X.x *= .7; if (t > LEAP) X.z *= .3; X.normalize(); Y.set(0, .25 * (1 - smooth(LEAP * .6, LEAP * 1.2, t)), 1); Y.addScaledVector(X, -Y.dot(X)).normalize(); Z.crossVectors(X, Y);
      koi.fish.position.copy(pos); koi.fish.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z)); koi.fish.scale.setScalar(1.25); koi.u.uAmp.value = .25; koi.u.uT.value = t * 2.6; koi.u.uTurn.value = 0; koi.update(t * 2.5);
    } else dragon.update(t - FLASH);
    foam.seeds.forEach(([a, b, c, d], i) => { const k = (t * (.5 + d * .5) + a) % 1; foam.a.set([(b - .5) * 7.5 * (1 + k * .5), -.7 + Math.sin(k * 3.1) * (1 + c * 1.6), .4 + c * 1.6 + k * 1.6], i * 3); }); foam.g.attributes.position.needsUpdate = true;
    spray.o.visible = t > LEAP * .8 && t < CLIMB + .3; spray.seeds.forEach(([a, b, c, d], i) => { const k = (t * 1.9 + a) % 1; spray.a.set([pos.x + (b - .5) * (1 + k * 2.4), pos.y + 1.1 - k * 3.2 + c * .4, pos.z + .1 + d * k * 1.2], i * 3); }); spray.g.attributes.position.needsUpdate = true;
    const h = dragon.headAt(Math.max(0, t - FLASH)); stars.o.visible = !isKoi; stars.o.material.color.set('#ffe28a'); stars.seeds.forEach(([a, b, c, d], i) => { const k = (t * .6 + a) % 1, q = b * 6.283; stars.a.set([h.x + Math.cos(q) * (.6 + k * 3), h.y + (c - .5) * 3 - k * 1.5, h.z + Math.sin(q) * (.6 + k * 3)], i * 3); }); stars.g.attributes.position.needsUpdate = true;
    clouds.forEach((c, i) => { c.position.x += dt * .15 * (i % 2 ? 1 : -1); });
    // カメラ: 引き → 並んでのぼる → 頂上から空を見上げる
    const near = smooth(LEAP, LEAP + 1.4, t), out = smooth(CLIMB - .4, FLASH + .8, t), tall = cam.aspect < 1 ? 1 : .8, dist = (15 + (8.2 - 15) * near + (20 - 8.2) * out) * tall, ky = isKoi ? pos.y : h.y - 1.2 * smooth(FLASH, FLASH + 1, t);
    cam.position.set(1.2 * near * (1 - out), Math.max(1.4, ky + 1.6 - 3.4 * near + 3.6 * out), dist); look.set(0, 3.2 * (1 - near) + ky * near + 1.3 * near, 0); cam.lookAt(look); cam.updateMatrixWorld();
    return { flash: t < FLASH ? smooth(FLASH - .35, FLASH, t) : 1 - smooth(FLASH + .1, FLASH + 1, t), end: t >= END };
  } };
}
