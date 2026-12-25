// 泳ぎの規則（描画とは別の、数字だけの計算）。向き h=0 が +x、右へ曲がると h が減る。
export const POND = 26, LOW = .75, HIGH = 4, SPEED = 3.1;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export const start = () => ({ x: 0, y: 2, z: 0, h: 0, p: 0, rate: 0 });
// want: {turn:-1..1（右が正）, rise:-1..1} か {to:[x,y,z]} か null
export function step(f, want, rocks, dt, speed = SPEED, body = .45) {
  let rate = 0, pitch = 0, arrived = false;
  if (want?.to) {
    const dx = want.to[0] - f.x, dy = want.to[1] - f.y, dz = want.to[2] - f.z, flat = Math.hypot(dx, dz);
    if (Math.hypot(flat, dy) < 1.6) arrived = true;
    else { rate = clamp(wrap(Math.atan2(-dz, dx) - f.h) * 2.4, -1.7, 1.7); pitch = clamp(Math.atan2(dy, Math.max(flat, 1)), -.6, .6); }
  } else if (want) { rate = -1.7 * want.turn; pitch = .6 * want.rise; }
  const r = Math.hypot(f.x, f.z), out = r > POND - 5 ? Math.min(1, (r - POND + 5) / 4) : 0; // 岸の近くでは内側へ向きなおす
  if (out) { const e = wrap(Math.atan2(f.z, -f.x) - f.h); if (Math.abs(e) > 1) rate = rate * (1 - out) + Math.sign(e) * 2.4 * out; }
  if (f.y > HIGH - .5) pitch = Math.min(pitch, (HIGH - f.y) * .8);
  if (f.y < LOW + .5) pitch = Math.max(pitch, (LOW - f.y) * .8);
  const k = 1 - Math.exp(-dt * 6); f.rate += (rate - f.rate) * k; f.p += (pitch - f.p) * k * .7;
  f.h = wrap(f.h + f.rate * dt);
  f.x += Math.cos(f.h) * Math.cos(f.p) * speed * dt; f.z -= Math.sin(f.h) * Math.cos(f.p) * speed * dt; f.y = clamp(f.y + Math.sin(f.p) * speed * dt, LOW, HIGH);
  for (const [x, y, z, s] of rocks) { // 石は玉とみなし、めり込んだ分だけ押し出す
    const dx = f.x - x, dy = f.y - y, dz = f.z - z, d = Math.hypot(dx, dy, dz) || 1, need = s + body;
    if (d < need) { f.x += dx / d * (need - d); f.y = clamp(f.y + dy / d * (need - d), LOW, HIGH); f.z += dz / d * (need - d); }
  }
  const q = Math.hypot(f.x, f.z); if (q > POND) { f.x *= POND / q; f.z *= POND / q; }
  return arrived;
}
