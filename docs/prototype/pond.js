import * as T from 'three';
import { makeKoi } from './koi.js';
import { wrap, POND } from './move.js';
import { newScene, tick, sizeOf, GATE, HP, HIDE } from './game.js';
import { makeFalls, END } from './falls.js';
{
  const $ = i => document.getElementById(i), canvas = $('c');
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  try {
    const r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true;
    const scene = new T.Scene(), WATER = '#4f8f7a'; scene.background = new T.Color(WATER); scene.fog = new T.Fog(WATER, 15, 46);
    const cam = new T.PerspectiveCamera(58, 1, .1, 60);
    scene.add(new T.HemisphereLight('#eaf6e4', '#7f8f6c', 2));
    const sun = new T.DirectionalLight('#fff4d6', 2.6); sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536);
    Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 26 }); sun.shadow.bias = -.002; sun.shadow.normalBias = .03; scene.add(sun, sun.target);

    // 水の光のもよう（つなぎ目なし）
    const light = (() => {
      const n = 192, c = document.createElement('canvas'); c.width = c.height = n;
      const g = c.getContext('2d'), im = g.createImageData(n, n), p = Array.from({ length: 22 }, () => [rnd() * n, rnd() * n]);
      const near = (a, b) => { const d = Math.abs(a - b); return Math.min(d, n - d); };
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        let a = 1e9, b = 1e9;
        for (const q of p) { const d = Math.hypot(near(x, q[0]), near(y, q[1])); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
        const v = 255 * Math.max(0, 1 - (b - a) / 11) ** 2, i = (y * n + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255;
      }
      g.putImageData(im, 0, 0); return c;
    })();
    const tinted = document.createElement('canvas'); tinted.width = tinted.height = 192; // 水面用: 水の色から明るい光まで
    { const g = tinted.getContext('2d'); g.fillStyle = '#9fd3b4'; g.fillRect(0, 0, 192, 192); g.globalCompositeOperation = 'multiply'; g.drawImage(light, 0, 0); g.globalCompositeOperation = 'lighter'; g.fillStyle = '#5c9f88'; g.fillRect(0, 0, 192, 192); }
    const ripple = (rep, src = light) => { const t = new T.CanvasTexture(src); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep, rep); return t; };
    const hill = (x, z) => .18 * Math.sin(x * .5) * Math.cos(z * .4) + .1 * Math.sin(x * 1.3 + z) + Math.max(0, Math.hypot(x, z) - POND + 1) ** 2 * .22;
    const fg = new T.PlaneGeometry(84, 84, 80, 80).rotateX(-Math.PI / 2), fp = fg.attributes.position, fc = [], c1 = new T.Color('#8c8560'), c2 = new T.Color('#6d7350'), cc = new T.Color();
    for (let i = 0; i < fp.count; i++) { fp.setY(i, Math.min(6, hill(fp.getX(i), fp.getZ(i)))); cc.copy(c1).lerp(c2, rnd() * .7 + .15 * Math.sin(fp.getX(i))); fc.push(cc.r, cc.g, cc.b); }
    fg.setAttribute('color', new T.Float32BufferAttribute(fc, 3)); fg.computeVertexNormals();
    const glow = ripple(21), floor = new T.Mesh(fg, new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, emissive: '#c9d9a0', emissiveMap: glow, emissiveIntensity: .17 })); floor.receiveShadow = true; scene.add(floor);
    const top = ripple(12, tinted), sky = new T.Mesh(new T.PlaneGeometry(90, 90).rotateX(Math.PI / 2), new T.MeshBasicMaterial({ map: top })); sky.position.y = 7; scene.add(sky);

    // 石・つぼ・石の門・水草
    const bushes = [[6, 6], [-5, 6], [-7, -4], [3, -7], [12, -8], [-13, 3], [1, 13], [-3, -14], [12, 11]], rocks = [], M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), V = new T.Vector3(), S = new T.Vector3();
    const rg = new T.IcosahedronGeometry(1, 3), rp = rg.attributes.position;
    for (let i = 0; i < rp.count; i++) { V.fromBufferAttribute(rp, i); const k = 1 + .09 * Math.sin(V.x * 4 + 1) + .08 * Math.sin(V.y * 5) + .07 * Math.sin(V.z * 4.5 + 2); rp.setXYZ(i, V.x * k, V.y * k * .8, V.z * k); rg.attributes.normal.setXYZ(i, V.x, V.y, V.z); }
    const stone = new T.InstancedMesh(rg, new T.MeshStandardMaterial({ roughness: .95 }), 34); stone.castShadow = stone.receiveShadow = true;
    for (let i = 0; i < 34; i++) {
      let x, z; const s = .35 + rnd() ** 2 * 1.3; do { const a = rnd() * 6.283, d = 5 + rnd() * 19; x = Math.cos(a) * d; z = Math.sin(a) * d; } while (Math.hypot(x - GATE.x, z - GATE.z) < 6 || (Math.abs(z) < 2 + s && x > 0) || bushes.some(([u, w]) => Math.hypot(x - u, z - w) < 2.2 + s)); const y = hill(x, z) + s * .25;
      M.compose(V.set(x, y, z), Q.setFromEuler(E.set(0, rnd() * 6, 0)), S.set(s, s, s)); stone.setMatrixAt(i, M); stone.setColorAt(i, cc.set(['#7d8478', '#6a7069', '#8f8a78'][i % 3])); rocks.push([x, y, z, s * .95]);
    }
    scene.add(stone);
    const solid = (g, c, x, y, z, ry = 0) => { const o = new T.Mesh(g, new T.MeshStandardMaterial({ color: c, roughness: .8, side: T.DoubleSide })); o.position.set(x, y, z); o.rotation.y = ry; o.castShadow = o.receiveShadow = true; scene.add(o); };
    if (0) solid(new T.LatheGeometry([[0, 0], [.5, 0], [.95, .6], [1, 1.1], [.7, 1.65], [.55, 1.8], [.72, 2], [.62, 2], [.45, 1.8], [.5, 1.6]].map(a => new T.Vector2(...a)), 28), '#b5673f', 9, 0, -5); 
    solid(new T.TorusGeometry(3.3, .45, 12, 32, Math.PI), '#a3a697', GATE.x, .1, GATE.z, Math.PI / 2);
    for (const d of [1, -1]) rocks.push([GATE.x, .8, GATE.z + d * 3.3, .5]);
    const bg = new T.PlaneGeometry(.16, 1, 1, 8).translate(0, .5, 0), bp = bg.attributes.position;
    for (let i = 0; i < bp.count; i++) { const y = bp.getY(i); bp.setX(i, bp.getX(i) * (1 - y * .75)); bp.setZ(i, .16 * y * y); }
    bg.computeVertexNormals();
    const wind = { value: 0 }, wm = new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: .8 });
    wm.onBeforeCompile = s => { s.uniforms.uW = wind; s.vertexShader = 'uniform float uW;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=position;transformed.x+=sin(uW+position.y*2.5+instanceMatrix[3].x)*.13*position.y*position.y;'); };
    const weed = new T.InstancedMesh(bg, wm, 360); let wx = 0, wz = 0;
    for (let i = 0; i < 360; i++) {
      if (i % 9 === 0) { const a = rnd() * 6.283, d = 4 + rnd() * 20; wx = Math.cos(a) * d; wz = Math.sin(a) * d; }
      const x = wx + rnd() * 1.1 - .5, z = wz + rnd() * 1.1 - .5, h = 1 + rnd() * 1.6;
      M.compose(V.set(x, hill(x, z) - .05, z), Q.setFromEuler(E.set(0, rnd() * 6, 0)), S.set(1, h, 1)); weed.setMatrixAt(i, M); weed.setColorAt(i, cc.set('#4c7a34').lerp(c2, rnd() * .5));
    }
    scene.add(weed);
    const cover = new T.InstancedMesh(bg, wm, bushes.length * 46); cover.castShadow = true; // 隠れられる茂み
    for (let i = 0; i < cover.count; i++) { const [u, w] = bushes[Math.floor(i / 46)], a = rnd() * 6.283, d = Math.sqrt(rnd()) * HIDE * .95, x = u + Math.cos(a) * d, z = w + Math.sin(a) * d;
      M.compose(V.set(x, hill(x, z) - .05, z), Q.setFromEuler(E.set(0, rnd() * 6, 0)), S.set(2.2, 2.6 + rnd() * 1.4, 1.6)); cover.setMatrixAt(i, M); cover.setColorAt(i, cc.set('#5f9a35').lerp(c2, rnd() * .35)); }
    scene.add(cover);
    const dust = new Float32Array(140 * 3).map((_, i) => i % 3 === 1 ? rnd() * 6 : rnd() * 20), dg = new T.BufferGeometry(); dg.setAttribute('position', new T.BufferAttribute(dust, 3));
    const motes = new T.Points(dg, new T.PointsMaterial({ color: '#eaf5cf', size: .032, transparent: true, opacity: .7 })); motes.frustumCulled = false; scene.add(motes);

    // ここから 3 つの場面の画面。規則は game.js
    const tint = (o, c) => o.traverse(m => { if (m.isMesh && m.material.map) m.material.color.setRGB(...c); });
    const koi = makeKoi(); koi.fish.rotation.order = 'YZX'; tint(koi.fish, [5.2, 5, 5]); scene.add(koi.fish);
    const foes = [0, 1, 2].map(() => { const k = makeKoi(); k.fish.rotation.order = 'YZX'; tint(k.fish, [3.6, .62, .5]); k.u.uAmp.value = .15; scene.add(k.fish); return k; });
    const MAX = 20, food = new T.InstancedMesh(new T.SphereGeometry(.17, 12, 8), new T.MeshStandardMaterial({ color: '#ffb43c', emissive: '#d0640f', emissiveIntensity: .6, roughness: .5 }), MAX); food.castShadow = true; food.frustumCulled = false; scene.add(food);
    const pop = new T.Mesh(new T.TorusGeometry(.3, .03, 8, 28), new T.MeshBasicMaterial({ color: '#fff0b8', transparent: true })); pop.visible = false; scene.add(pop);
    // 高さの目印: 物から水底までの縦線
    const lp = new Float32Array((MAX + 4) * 6), lg = new T.BufferGeometry(); lg.setAttribute('position', new T.BufferAttribute(lp, 3));
    const lines = new T.LineSegments(lg, new T.LineBasicMaterial({ color: '#fff6cf', transparent: true, opacity: .55 })); lines.frustumCulled = false; scene.add(lines);
    // 石の門の中の光
    const door = new T.Mesh(new T.CircleGeometry(3, 32, 0, Math.PI), new T.MeshBasicMaterial({ transparent: true, side: T.DoubleSide, depthWrite: false })); door.position.set(GATE.x, .1, GATE.z); door.rotation.y = Math.PI / 2; scene.add(door);
    const beam = new T.Mesh(new T.CylinderGeometry(2.6, 2.6, 12, 28, 1, true), new T.MeshBasicMaterial({ color: '#ffe38a', transparent: true, opacity: .22, side: T.DoubleSide, depthWrite: false })); beam.position.set(GATE.x, 6, GATE.z); scene.add(beam);
    // 行き先を指す矢印（コイのそばに出る）
    const guide = new T.Mesh(new T.ShapeGeometry(new T.Shape([[.7, 0], [0, .55], [0, .2], [-.6, .2], [-.6, -.2], [0, -.2], [0, -.55]].map(a => new T.Vector2(...a)))).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#ffd84a', fog: false, side: T.DoubleSide, depthTest: false, transparent: true })); scene.add(guide);
    const word = (t, c) => { const v = document.createElement('canvas'); v.width = v.height = 128; const g = v.getContext('2d'); g.font = 'bold 112px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 14; g.strokeStyle = '#fff'; g.strokeText(t, 64, 68); g.fillStyle = c; g.fillText(t, 64, 68); return new T.CanvasTexture(v); };
    const bang = word('！', '#e0321c'), what = word('？', '#2a6f8f'), marks = foes.map(() => { const m = new T.Sprite(new T.SpriteMaterial({ map: bang, depthTest: false, fog: false })); m.scale.setScalar(1.7); scene.add(m); return m; });

    const LOOK = [{ water: '#4f8f7a', name: 'ちいさな コイ' }, { water: '#3f7f92', name: 'ちゅうくらいの コイ' }, { water: '#8a8f63', name: 'おおきな コイ' }];
    const VIEW = { up: 3.8, back: 4.5, ahead: 2 }, falls = makeFalls(rg, koi.fish.children[0].material.map); let film = -1;
    let s, no = 0, playing = false, finger = null, pulse = 0, ch = 0, cy = 2, cs = .5, beat = 0, time = 0, total = 0, hits = 0, retry = 0, after = null;
    const keys = new Set(), stick = $('stick'), knob = stick.firstElementChild;
    const lim = v => Math.max(-1, Math.min(1, v)), soft = v => Math.sign(v) * Math.max(0, Math.abs(v) - .08) / .92;
    const drop = () => { finger = null; stick.style.display = 'none'; };
    canvas.onpointerdown = e => { if (finger || !playing) return; canvas.setPointerCapture(e.pointerId); finger = { id: e.pointerId, x: e.clientX, y: e.clientY, nx: e.clientX, ny: e.clientY }; stick.style.cssText = `display:block;left:${e.clientX}px;top:${e.clientY}px`; knob.style.translate = '0 0'; };
    canvas.onpointermove = e => { if (finger?.id === e.pointerId) { finger.nx = e.clientX; finger.ny = e.clientY; } };
    canvas.onpointerup = canvas.onpointercancel = e => { if (finger?.id === e.pointerId) drop(); };
    canvas.onkeydown = e => { if (e.key.startsWith('Arrow')) { e.preventDefault(); keys.add(e.key); } };
    canvas.onkeyup = e => keys.delete(e.key); canvas.onblur = () => keys.clear();
    function read() {
      const kx = keys.has('ArrowRight') - keys.has('ArrowLeft'), ky = keys.has('ArrowUp') - keys.has('ArrowDown');
      if (kx || ky) return { turn: kx, rise: ky }; if (!finger) return null;
      const x = lim((finger.nx - finger.x) / 64), y = lim((finger.ny - finger.y) / 64); knob.style.translate = `${x * 48}px ${y * 48}px`; return { turn: soft(x), rise: -soft(y) };
    }
    const clock = t => `${Math.floor(t / 60)}ふん ${String(Math.floor(t % 60)).padStart(2, '0')}びょう`;
    function card(head, body, button, run) { playing = false; drop(); $('head').textContent = head; $('body').textContent = body; $('go').textContent = button; after = run; $('card').hidden = false; }
    $('go').onclick = () => { $('card').hidden = true; after(); canvas.focus(); };
    $('skip').onclick = () => { film = END; };
    const watch = () => { playing = false; drop(); film = 0; falls.scene.add(koi.fish); $('top').hidden = true; $('skip').hidden = false; };
    function load(n) { film = -1; scene.add(koi.fish); koi.u.uAmp.value = .19; $('top').hidden = false; $('flash').style.opacity = 0; no = n; s = newScene(n, rocks, bushes); ch = 0; cy = 2; cs = sizeOf(s); const c = LOOK[n].water; scene.background.set(c); scene.fog.color.set(c); cover.visible = n > 0; hud(); }
    const TEXT = ['だいだいいろの エサを 8こ たべると\nもんが ひかるよ', 'あかい さかなに きを つけて！\nみずくさに はいると みつからない', 'こんどは きみの ほうが おおきい！\nあかい さかなを 3びき たべよう'];
    const intro = n => { load(n); card(LOOK[n].name, TEXT[n], 'はじめる', () => { playing = true; }); };
    function hud() {
      $('hp').textContent = '♥'.repeat(s.hp) + '♡'.repeat(HP - s.hp); $('goal').textContent = s.open ? (no === 2 ? 'たきへの もんが ひらいた！' : 'ひかる もんへ いこう！') : `${s.c.goal}　${s.got}/${s.c.need}`; $('goal').className = s.open ? 'open' : '';
    }
    const size = () => { r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.fov = cam.aspect < 1 ? 62 : 48; cam.updateProjectionMatrix(); };
    addEventListener('resize', size); size();
    document.addEventListener('visibilitychange', () => { keys.clear(); drop(); });
    const eye = new T.Vector3();
    function advance(dt, want = read()) {
      time += dt; pulse = Math.max(0, pulse - dt * 4); const f = s.me; beat += dt * (1.1 + Math.abs(f.rate) * .35);
      if (playing) {
        total += dt; const ev = tick(s, want, dt);
        for (const e of ev) {
          if (e === 'eat' || e === 'eatfoe') { pulse = 1; pop.position.set(f.x + Math.cos(f.h) * cs, f.y, f.z - Math.sin(f.h) * cs); }
          if (e === 'bite') { hits++; $('hit').classList.remove('on'); void $('hit').offsetWidth; $('hit').classList.add('on'); }
          if (e === 'lose') { retry++; const n = no; card('やられちゃった', 'この ばめんの はじめから', 'もういちど', () => { load(n); playing = true; }); }
          if (e === 'next') no < 2 ? intro(no + 1) : watch();
        }
        if (ev.length) hud();
      }
      const g = s.me; ch = wrap(ch + wrap(g.h - ch) * (1 - Math.exp(-dt * 2.4))); cy += (g.y - cy) * (1 - Math.exp(-dt * 3)); cs += (sizeOf(s) - cs) * (1 - Math.exp(-dt * 3));
    }
    function show(dt) { // 滝のぼりの場面
      if (film < END + 28) film += dt; else dt = 0; const q = falls.update(film, dt, koi, cam); $('flash').style.opacity = q.flash; r.render(falls.scene, cam);
      if (q.end && !$('skip').hidden) { $('skip').hidden = true; card('りゅうに なった！', `${clock(total)}\nかまれた ${hits}かい　やりなおし ${retry}かい`, 'さいしょから', () => { total = hits = retry = 0; load(0); playing = true; }); }
    }
    function draw(dt = 1 / 60) {
      if (film >= 0) { $('danger').style.opacity = 0; $('arrow').hidden = $('hide').hidden = true; return show(dt); }
      const f = s.me, big = cs * (1 + .1 * pulse); let n = 0;
      const line = (x, y, z) => { lp.set([x, y, z, x, hill(x, z), z], n); n += 6; };
      koi.fish.position.set(f.x, f.y, f.z); koi.fish.rotation.set(-f.rate * .16, f.h, f.p); koi.fish.scale.setScalar(big); koi.fish.visible = !s.safe || Math.floor(time * 9) % 2 === 0;
      koi.u.uT.value = beat; koi.u.uTurn.value = -f.rate * .13; koi.update(beat * 1.6); line(f.x, f.y, f.z);
      pop.visible = pulse > 0; pop.scale.setScalar((2 - pulse) * (.6 + cs * .7)); pop.material.opacity = pulse; pop.quaternion.copy(cam.quaternion);
      foes.forEach((k, i) => {
        const e = s.foes[i], on = !!e && !e.gone; k.fish.visible = on; marks[i].visible = on && (e.mode === 'warn' || e.mode === 'chase' || e.lost > 0); if (!on) return;
        const w = no === 2 ? 1.25 : 1.9; k.fish.scale.set(w * 1.15, w * .9, w * 1.15); k.fish.position.set(e.x, e.y, e.z); k.fish.rotation.set(-e.rate * .1, e.h, e.p); k.u.uT.value = time * (e.mode === 'walk' ? .6 : 1.5) + i * .3; k.u.uTurn.value = -e.rate * .15; k.update(time + i); line(e.x, e.y, e.z);
        marks[i].material.map = e.lost > 0 ? what : bang; marks[i].position.set(e.x, e.y + 1.7, e.z);
      });
      for (let i = 0; i < MAX; i++) { const q = s.food[i], on = q && !(q.wait > 0); if (on) { M.compose(V.set(q.x, q.y, q.z), Q.identity(), S.setScalar(1)); line(q.x, q.y, q.z); } else M.makeScale(0, 0, 0); food.setMatrixAt(i, M); }
      food.instanceMatrix.needsUpdate = true; lp.fill(0, n); lg.attributes.position.needsUpdate = true;
      door.material.color.set(s.open ? '#ffe38a' : '#24382f'); door.material.opacity = s.open ? .65 + .25 * Math.sin(time * 5) : .6; beam.visible = s.open;
      const zoom = .85 + .3 * cs, back = VIEW.back * zoom, a = ch;
      eye.set(f.x - Math.cos(a) * back, cy * .6 + .8 + VIEW.up * zoom, f.z + Math.sin(a) * back); eye.y = Math.max(eye.y, hill(eye.x, eye.z) + .8); cam.position.copy(eye);
      const ahead = VIEW.ahead; cam.lookAt(f.x + Math.cos(a) * ahead * zoom, cy * .6 + .8, f.z - Math.sin(a) * ahead * zoom); cam.updateMatrixWorld();
      // 行き先: 門が開いたら門、それまでは遠いエサか赤い魚（場面 3）
      const near = l => l.sort((p, q) => Math.hypot(p.x - f.x, p.z - f.z) - Math.hypot(q.x - f.x, q.z - f.z))[0];
      const aim = s.open ? GATE : no === 2 ? near(s.foes.filter(e => !e.gone)) : near(s.food.filter(q => !(q.wait > 0))), far = aim && Math.hypot(aim.x - f.x, aim.z - f.z);
      guide.visible = playing && !!aim && (s.open || far > 6.5); if (guide.visible) { const q = Math.atan2(-(aim.z - f.z), aim.x - f.x), d = 1.5 * cs + .8 + .15 * Math.sin(time * 6); guide.position.set(f.x + Math.cos(q) * d, f.y + .3, f.z - Math.sin(q) * d); guide.rotation.y = q; guide.scale.setScalar(.5 + .35 * cs); }
      const foe = no === 1 && near(s.foes.filter(e => e.mode === 'chase')), arrow = $('arrow');
      $('danger').style.opacity = foe && playing ? 1 : 0; arrow.hidden = true; $('hide').hidden = !(s.hidden && playing);
      if (foe && playing) { V.set(foe.x, foe.y, foe.z).applyMatrix4(cam.matrixWorldInverse); const seen = V.z < 0, w = V.clone().applyMatrix4(cam.projectionMatrix);
        if (!(seen && Math.abs(w.x) < .9 && Math.abs(w.y) < .85)) { const q = Math.atan2(-V.y, V.x), hw = innerWidth / 2 - 34, hh = innerHeight / 2 - 110, k = Math.min(hw / Math.abs(Math.cos(q) || 1e-6), hh / Math.abs(Math.sin(q) || 1e-6)); arrow.hidden = false; arrow.style.transform = `translate(${innerWidth / 2 + Math.cos(q) * k}px,${innerHeight / 2 + Math.sin(q) * k}px) translate(-50%,-50%) rotate(${q}rad)`; } }
      sun.target.position.set(f.x, 0, f.z); sun.position.set(f.x + .3, 15, f.z + .2); // 真上の光 → 影が真下に落ちる
      glow.offset.set(time * .012, time * .009); top.offset.set(-time * .01, time * .013); wind.value = time * 1.4;
      for (let i = 0; i < dust.length; i += 3) { dust[i] = f.x + ((dust[i] - f.x + 10) % 20 + 20) % 20 - 10; dust[i + 2] = f.z + ((dust[i + 2] - f.z + 10) % 20 + 20) % 20 - 10; }
      dg.attributes.position.needsUpdate = true; r.render(scene, cam);
    }
    intro(0); $('msg').remove();
    let last = 0, frames = 0, t0 = performance.now();
    r.setAnimationLoop(now => { const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; advance(dt); draw(dt); frames++; if (now - t0 > 1000) { $('fps').textContent = `${Math.round(frames * 1000 / (now - t0))} コマ/秒`; frames = 0; t0 = now; } });
    window.demo = { get s() { return s; }, rocks, bushes, intro, watch, advance, draw, stop: () => r.setAnimationLoop(null), info: r.info };
  } catch (e) { $('msg').textContent = 'この端末では3Dを表示できませんでした: ' + e.message; console.error(e); }
}
