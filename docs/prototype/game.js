// 3つの場面の規則（描画とは別の、数字だけの計算）
import { step, start, wrap, POND, LOW, HIGH } from './move.js';
export const GATE = { x: 16, z: 0 }, HP = 3, HIDE = 1.9, SAFE = 3;
export const SCENES = [
  { need: 8, food: 15, foes: 0, from: .5, to: .75, goal: 'エサを たべよう' },
  { need: 10, food: 20, foes: 2, from: .8, to: 1.05, goal: 'にげながら たべよう' },
  { need: 3, food: 0, foes: 3, from: 1.7, to: 1.9, goal: 'あかい さかなを たべよう！' },
];
const { WARN, CHASE, REST, SLOW, LEAD } = globalThis.TUNE ?? { WARN: .7, CHASE: 5, REST: 2, SLOW: 1.05, LEAD: .8 }, FLEE = .8; // 気づいてから追うまで・追う秒数・休む秒数・自分に対する速さ
const HOMES = [[8, 2, -10], [-9, 2, 9], [9, 2, 11]];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const gap = (a, b, up) => Math.hypot(a.x - b.x, (a.y - b.y) * up, a.z - b.z);

export function newScene(no, rocks, bushes, rnd = Math.random) {
  const c = SCENES[no], s = { no, c, me: start(), got: 0, hp: HP, t: 0, hits: 0, safe: 0, hidden: false, open: false, over: '', food: [], foes: [], rocks, bushes, rnd };
  for (let i = 0; i < c.food; i++) s.food.push(place(s, {}));
  for (let i = 0; i < c.foes; i++) s.foes.push({ x: HOMES[i][0], y: 2, z: HOMES[i][2], h: i * 2, p: 0, rate: 0, home: HOMES[i], to: null, mode: 'walk', left: 1, gone: false });
  return s;
}
export const sizeOf = s => s.c.from + (s.c.to - s.c.from) * Math.min(1, s.got / s.c.need);
export const mySpeed = s => 2.7 + .75 * sizeOf(s);
function place(s, f) {
  for (let k = 0; k < 60; k++) {
    const a = s.rnd() * 6.283, d = 3.5 + Math.sqrt(s.rnd()) * 13;
    Object.assign(f, { x: Math.cos(a) * d, y: LOW + .3 + s.rnd() * 2, z: Math.sin(a) * d, wait: 0 });
    if (flat(f, s.me) > (s.t ? 6 : 3) && flat(f, GATE) > 3.5 && s.rocks.every(([x, y, z, r]) => Math.hypot(f.x - x, f.y - y, f.z - z) > r + .5)) break;
  }
  return f;
}
const mouthOf = (f, len) => ({ x: f.x + Math.cos(f.h) * Math.cos(f.p) * len, y: f.y + Math.sin(f.p) * len, z: f.z - Math.sin(f.h) * Math.cos(f.p) * len });
const eat = (s, ev, name) => { s.got++; ev.push(name); if (!s.open && s.got >= s.c.need) { s.open = true; ev.push('open'); } };

export function tick(s, want, dt) { // 起きたことの名前を返す。over は 'next'（門をくぐった）か 'lose'
  const ev = []; if (s.over) return ev;
  s.t += dt; s.safe = Math.max(0, s.safe - dt);
  const size = sizeOf(s), me = s.me; step(me, want, s.rocks, dt, mySpeed(s), .45 * size);
  s.hidden = s.no === 1 && s.bushes.some(([x, z]) => Math.hypot(me.x - x, me.z - z) < HIDE);
  if (s.open && Math.abs(me.x - GATE.x) < .9 && Math.abs(me.z - GATE.z) < 2.9) { s.over = 'next'; ev.push('next'); return ev; }
  const m = mouthOf(me, size * .95);
  for (const f of s.food) {
    if (f.wait > 0) { if ((f.wait -= dt) <= 0) place(s, f); continue; }
    const d = gap(f, m, .55); // 高さのずれは甘く見る
    if (d < 1.15 + .5 * size) { const k = Math.min(1, dt * 8 / Math.max(.2, d)); f.x += (m.x - f.x) * k; f.y += (m.y - f.y) * k; f.z += (m.z - f.z) * k; }
    if (gap(f, m, 1) < .18 + .2 * size) { f.wait = 5; eat(s, ev, 'eat'); }
  }
  for (const e of s.foes) {
    if (e.gone) continue; e.left -= dt;
    const d = gap(e, me, 1), to = wrap(Math.atan2(-(me.z - e.z), me.x - e.x) - e.h); let goal, v, turn = .9;
    if (s.no === 2) { // 立場が逆: 近づくと逃げる
      e.mode = d < 6.5 ? 'flee' : 'walk';
      if (d < 1.1 + .35 * size && gap(e, m, 1) < 1.5) { e.gone = true; eat(s, ev, 'eatfoe'); continue; }
    } else {
      if (e.mode === 'walk' && e.left <= 0 && !s.safe && !s.hidden && d < 7.5 && Math.abs(to) < 1.3) { e.mode = 'warn'; e.left = WARN; ev.push('seen'); }
      else if (e.mode === 'warn' && e.left <= 0) { e.mode = 'chase'; e.left = CHASE; }
      if ((e.mode === 'chase' || e.mode === 'warn') && (s.hidden || s.safe || d > 10 || (e.mode === 'chase' && e.left <= 0))) { if (s.hidden) { e.lost = 1.5; ev.push('lost'); } e.mode = 'walk'; e.left = REST; e.to = null; }
    }
    e.lost = Math.max(0, (e.lost || 0) - dt);
    if (e.mode === 'flee') { const a = Math.atan2(e.z - me.z, e.x - me.x), r = Math.hypot(e.x, e.z), k = clamp((r - 13) / 6, 0, 1) * 1.6; goal = [e.x + (Math.cos(a) - e.x / r * k) * 5, 2, e.z + (Math.sin(a) - e.z / r * k) * 5]; v = mySpeed(s) * FLEE; turn = 1.5; }
    else if (e.mode === 'chase' || e.mode === 'warn') { const ld = Math.min(LEAD, d / 6); goal = [me.x + Math.cos(me.h) * mySpeed(s) * ld, me.y, me.z - Math.sin(me.h) * mySpeed(s) * ld]; v = e.mode === 'warn' ? .3 : mySpeed(s) * SLOW; turn = 1.4; }
    else { if (!e.to || Math.hypot(e.to[0] - e.x, e.to[2] - e.z) < 2) { const a = s.rnd() * 6.283, r = s.no === 1 ? 3 + s.rnd() * 11 : 2 + s.rnd() * 5, h = s.no === 1 ? [0, 0, 0] : e.home; e.to = [h[0] + Math.cos(a) * r, 1.4 + s.rnd() * 1.4, h[2] + Math.sin(a) * r]; } goal = e.to; v = 2; }
    const dx = goal[0] - e.x, dz = goal[2] - e.z, rate = clamp(wrap(Math.atan2(-dz, dx) - e.h) * 2, -turn, turn), pitch = clamp(Math.atan2(goal[1] - e.y, Math.max(1, Math.hypot(dx, dz))), -.45, .45), k = 1 - Math.exp(-dt * 4);
    e.rate += (rate - e.rate) * k; e.p += (pitch - e.p) * k * .7; e.h = wrap(e.h + e.rate * dt);
    e.x += Math.cos(e.h) * Math.cos(e.p) * v * dt; e.z -= Math.sin(e.h) * Math.cos(e.p) * v * dt; e.y = clamp(e.y + Math.sin(e.p) * v * dt, 1.1, HIGH);
    for (const [x, y, z, r] of s.rocks) { const ax = e.x - x, az = e.z - z, q = Math.hypot(ax, e.y - y, az), need = r + .8; if (q < need) { const w = Math.hypot(ax, az) || 1; e.x += ax / w * (need - q); e.z += az / w * (need - q); } }
    const q = Math.hypot(e.x, e.z); if (q > POND - 4) { e.x *= (POND - 4) / q; e.z *= (POND - 4) / q; }
    if (e.mode === 'chase' && !s.safe && gap(mouthOf(e, 1.8), me, 1.2) < .55 + .3 * size) { s.hp--; s.hits++; s.safe = SAFE; e.mode = 'walk'; e.left = REST; e.to = null; ev.push('bite'); if (s.hp <= 0) { s.over = 'lose'; ev.push('lose'); return ev; } }
  }
  return ev;
}
