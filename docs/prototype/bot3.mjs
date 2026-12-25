// 画面に見える範囲だけを知り、反応が遅れる自動の遊び手で、3 つの場面を測る
import { newScene, tick, GATE } from './game3/game.js';
import { wrap } from './game3/move.js';
let seed = 1; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, clamp = v => Math.max(-1, Math.min(1, v)), DT = 1 / 30;
const bushes = [[6, 6], [-5, 6], [-7, -4], [3, -7], [12, -8], [-13, 3], [1, 13], [-3, -14], [12, 11]];
const mk = () => Array.from({ length: 34 }, () => { let x, z; const s = .35 + rnd() ** 2 * 1.3; do { const a = rnd() * 6.283, d = 5 + rnd() * 19; x = Math.cos(a) * d; z = Math.sin(a) * d; } while (Math.hypot(x - GATE.x, z) < 6 || (Math.abs(z) < 2 + s && x > 0) || bushes.some(([u, w]) => Math.hypot(x - u, z - w) < 2.2 + s)); return [x, s * .25, z, s * .95]; }).concat([[GATE.x, .8, 3.3, .5], [GATE.x, .8, -3.3, .5]]);
function play(no, kind) {
  let tries = 1, time = 0, hits = 0, seen = 0, rocks = mk(), s = newScene(no, rocks, bushes, rnd), want = null, think = 0;
  while (time < 400) {
    if ((think -= DT) <= 0) {
      think = .5; const f = s.me, dir = o => wrap(Math.atan2(-(o.z - f.z), o.x - f.x) - f.h), dist = o => Math.hypot(o.x - f.x, o.z - f.z), near = l => l.sort((a, b) => dist(a) + Math.abs(dir(a)) * 2 - dist(b) - Math.abs(dir(b)) * 2)[0];
      const visible = e => dist(e) < (Math.abs(dir(e)) < 1.4 ? 9 : 4.5), foe = s.no === 1 && s.foes.find(e => (e.mode === 'chase' || e.mode === 'warn') && visible(e));
      const noise = (rnd() - .5) * .5;
      if (foe && kind === 'careful') { const a = dir(foe); want = { turn: Math.abs(a) > 2.4 ? 0 : a > 0 ? 1 : -1, rise: 0 }; }
      else { const o = s.open ? { x: GATE.x, y: 2, z: 0 } : s.no === 2 ? near(s.foes.filter(e => !e.gone)) : near(s.food.filter(q => !(q.wait > 0))); if (!o) want = null; else { const a = dir(o); want = Math.abs(a) > 1 && dist(o) < 2.4 ? { turn: 0, rise: 0 } : { turn: clamp(-a * 1.4 + noise), rise: clamp((o.y - f.y) / Math.max(1, dist(o)) * 2 + noise) }; } }
    }
    time += DT; for (const e of tick(s, want, DT)) { if (e === 'bite') hits++; if (e === 'seen') seen++; if (e === 'next') return { time, hits, seen, tries, ok: true }; if (e === 'lose') { tries++; s = newScene(no, rocks, bushes, rnd); } }
  }
  return { time, hits, seen, tries, ok: false };
}
for (const [no, kind] of globalThis.TUNE ? [[1, 'careful'], [1, 'careless']] : [[0, 'careful'], [1, 'careful'], [1, 'careless'], [2, 'careful']]) {
  const r = Array.from({ length: 40 }, () => play(no, kind)), mid = k => r.map(x => x[k]).sort((a, b) => a - b)[20];
  console.log('場面', no + 1, kind === 'careful' ? 'ふつう' : '無視', '着いた', r.filter(x => x.ok).length + '/40', '秒(中央)', Math.round(mid('time')), '最長', Math.round(Math.max(...r.map(x => x.time))), '見つかった', mid('seen'), 'かまれた(中央/最大)', mid('hits'), Math.max(...r.map(x => x.hits)), 'やりなおした回', r.filter(x => x.tries > 1).length);
}
