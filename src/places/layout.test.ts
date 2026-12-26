import { HOMES } from '../rules/foe';
import { RESCUE_SECONDS, rescueAt } from '../rules/intro';
import { seeded } from '../rules/rnd';
import { WORLD, swim } from '../rules/swim';
import type { Hide, Rock } from '../rules/types';
import {
  ARCHES,
  LOG,
  SHIP,
  bowLift,
  bowWidth,
  makeLayout,
  rocksToDraw,
  shipToWorld,
  sternLift,
  sternWidth,
} from './layout';

describe.each(['pond', 'river', 'basin'] as const)('%s', (place) => {
  const layouts = Array.from({ length: 20 }, (_, i) => makeLayout(place, seeded(i + 1)));

  it('門までの直線に石がない', () => {
    for (const { rocks } of layouts) {
      for (const [x, , z, r] of rocks) expect(x + r <= 0 || Math.abs(z) - r >= 2).toBe(true);
    }
  });

  it('石と隠れ場所が重ならない', () => {
    for (const { rocks, hides } of layouts) {
      for (const [x, , z, r] of rocks) {
        for (const hide of hides) {
          expect(Math.hypot(x - hide.x, z - hide.z)).toBeGreaterThanOrEqual(r + hide.r);
        }
      }
    }
  });

  it('隠れ場所が 9 か所ある', () => {
    for (const { hides } of layouts) expect(hides).toHaveLength(9);
  });
});

describe.each(['morning-sea', 'day-sea', 'evening-sea'] as const)('%s', (place) => {
  const layouts = Array.from({ length: 20 }, (_, i) => makeLayout(place, seeded(i + 1)));

  it('門までの直線に石がない', () => {
    for (const { rocks } of layouts) {
      for (const [x, , z, r] of rocks) expect(x + r <= 0 || Math.abs(z) - r >= 2).toBe(true);
    }
  });

  it('門のまわり 6 に、石の中心がない（門の柱を除く）', () => {
    for (const layout of layouts) {
      const stones = rocksToDraw(layout);
      expect(stones).toHaveLength(34);
      for (const { x, z } of stones) expect(Math.hypot(x - 16, z)).toBeGreaterThanOrEqual(6);
    }
  });

  it('沖には動かない隠れ場所がない', () => {
    for (const { hides } of layouts) expect(hides).toEqual([]);
  });
});

it('滝つぼの大きな石は、岸の近くだけにある', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const { rocks } = makeLayout('basin', seeded(seed));
    const big = rocks.filter(([, , , r]) => r > 1.3);
    expect(big.length).toBeGreaterThan(3);
    for (const [x, , z] of big) expect(Math.hypot(x, z)).toBeGreaterThan(16);
  }
});

it('川の倒木は、当たりはあるが石としては描かない', () => {
  const layout = makeLayout('river', seeded(1));
  const middle = { x: (LOG.from.x + LOG.to.x) / 2, z: (LOG.from.z + LOG.to.z) / 2 };
  const near = ([x, , z]: readonly number[]) =>
    Math.hypot((x ?? 0) - middle.x, (z ?? 0) - middle.z) < 1;
  expect(layout.rocks.some(near)).toBe(true);
  expect(rocksToDraw(layout)).toHaveLength(rocksToDraw(makeLayout('pond', seeded(1))).length);
});

const DEEP_PLACES = ['valley', 'wreck', 'abyss'] as const;
describe.each(DEEP_PLACES)('%s', (place) => {
  const layouts = Array.from({ length: 20 }, (_, i) => makeLayout(place, seeded(i + 1)));

  it('門までの直線に石がない', () => {
    for (const { rocks } of layouts) {
      for (const [x, , z, r] of rocks) expect(x + r <= 0 || Math.abs(z) - r >= 2).toBe(true);
    }
  });

  it('門のまわり 6 に、石の中心がない（門の柱を除く）', () => {
    for (const layout of layouts) {
      const stones = rocksToDraw(layout);
      expect(stones).toHaveLength(34);
      for (const { x, z } of stones) expect(Math.hypot(x - 16, z)).toBeGreaterThanOrEqual(6);
    }
  });
});

it('谷と深海には、隠れ場所がない', () => {
  for (const place of ['valley', 'abyss'] as const) {
    const { rocks, hides } = makeLayout(place, seeded(1));
    expect(hides).toEqual([]);
    expect(rocks).toHaveLength(34 + 2);
  }
});

describe('沈没船', () => {
  const layouts = Array.from({ length: 20 }, (_, i) => makeLayout('wreck', seeded(i + 1)));

  it('岩の門 4 つと、船の前後 2 つの順に隠れ場所がある', () => {
    const spots = [...ARCHES, shipToWorld(SHIP.bow, 0), shipToWorld(SHIP.stern, 0)];
    for (const { hides } of layouts) {
      expect(hides.map(({ r }) => r)).toEqual([1.9, 1.9, 1.9, 1.9, 2.2, 2.2]);
      expect(hides.map(({ x, z }) => ({ x, z }))).toEqual(spots.map(({ x, z }) => ({ x, z })));
    }
  });

  it('岩の門の柱と船の横腹は、当たりはあるが石としては描かない', () => {
    for (const layout of layouts) {
      expect(layout.rocks).toHaveLength(34 + 2 + 8 + 28);
      for (const { x, z } of rocksToDraw(layout)) {
        for (const hide of layout.hides) {
          expect(Math.hypot(x - hide.x, z - hide.z)).toBeGreaterThan(hide.r);
        }
      }
    }
  });

  it('どの隠れ場所にも、横から入れる道がある', () => {
    /** 高さ 1.5 で、隠れ場所の真ん中から 3 進む線と、石との間 */
    const roomOf = ({ x, z }: Hide, angle: number, rocks: Rock[]) => {
      const steps = Array.from({ length: 31 }, (_, i) => i * 0.1);
      const gaps = rocks.flatMap(([rx, ry, rz, r]) =>
        steps.map(
          (far) =>
            Math.hypot(x + Math.cos(angle) * far - rx, 1.5 - ry, z + Math.sin(angle) * far - rz) -
            r,
        ),
      );
      return Math.min(...gaps);
    };
    for (const { rocks, hides } of layouts) {
      for (const hide of hides) {
        const rooms = Array.from({ length: 16 }, (_, i) => roomOf(hide, (i * Math.PI) / 8, rocks));
        expect(Math.max(...rooms)).toBeGreaterThanOrEqual(0.4);
      }
    }
  });

  describe('船の横腹', () => {
    const planks = makeLayout('wreck', seeded(1)).rocks.slice(34 + 2 + 8);
    /** 横腹の外から、中へ向かってまっすぐ泳ぐ魚 */
    const heading = (along: number, side: number, y: number) => {
      const from = shipToWorld(along, side * (SHIP.wide + 2));
      return { ...from, y, h: SHIP.turn + (side * Math.PI) / 2, p: 0, rate: 0 };
    };
    /** 船の中での位置。z は、真ん中の線からのずれ */
    const inShip = ({ x, z }: { x: number; z: number }) => {
      const [c, s] = [Math.cos(SHIP.turn), Math.sin(SHIP.turn)];
      const [dx, dz] = [x - SHIP.x, z - SHIP.z];
      return { x: dx * c - dz * s, z: dx * s + dz * c };
    };
    /** 割れ目の端と、とがったへさきの先は、丸みに沿って回り込むので除く */
    const ALONGS = Array.from({ length: 9 }, (_, i) => 3 + i * 0.4);
    const SPOTS = [...ALONGS, ...ALONGS.map((along) => -along)].flatMap((along) =>
      [1, -1].flatMap((side) =>
        [WORLD.low, 1, 1.25, 1.5, 2, 2.25].map((y) => ({ along, side, y })),
      ),
    );

    it('横からまっすぐ当たると、板をすり抜けず、ふちの近くまで上がってから中へ入る', () => {
      for (const { along, side, y } of SPOTS) {
        const fish = heading(along, side, y);
        let lowest = Number.POSITIVE_INFINITY;
        for (let i = 0; i < 60 * 4; i++) {
          swim(fish, null, planks, 1 / 60, 3.4, 0.45);
          const { x, z } = inShip(fish);
          const out = (Math.abs(x) - SHIP.bow + SHIP.half) / (SHIP.half * 2);
          const lift = x > 0 ? bowLift(out) : sternLift(out);
          const wall = x > 0 ? bowWidth(out) : sternWidth(out);
          if (z * side > 0 && z * side < wall) lowest = Math.min(lowest, fish.y - lift);
        }
        // ふちの高さは、2.05 に持ち上がりを足した所
        expect(lowest).toBeGreaterThan(1.9);
        expect(inShip(fish).z * side).toBeLessThan(1);
      }
    });

    it('割れ目からは、まっすぐ入って通り抜けられる', () => {
      for (const y of [WORLD.low, 1.5, 2]) {
        const fish = heading(0, 1, y);
        for (let i = 0; i < 60 * 3; i++) swim(fish, null, planks, 1 / 60, 3.4, 0.45);
        expect(inShip(fish).z).toBeLessThan(-SHIP.wide);
      }
    });

    it('ふちより上からは、中へ入れる', () => {
      const fish = heading(SHIP.bow, 1, 2.6);
      for (let i = 0; i < 60; i++) swim(fish, null, planks, 1 / 60, 3.4, 0.45);
      expect(Math.abs(inShip(fish).z)).toBeLessThan(1.4);
    });
  });

  it('始めの芝居で逃げ込む門は、ほかのシャチの家から離れている', () => {
    const [first] = ARCHES;
    for (const home of HOMES.slice(1)) {
      expect(Math.hypot(home.x - (first?.x ?? 0), home.z - (first?.z ?? 0))).toBeGreaterThan(8);
    }
  });

  it('助かる芝居の通り道が、石に当たらない', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const { rocks, hides } = makeLayout('wreck', seeded(seed));
      let room = Number.POSITIVE_INFINITY;
      for (let i = 0; i <= RESCUE_SECONDS / 0.05; i++) {
        const { prey, hunter } = rescueAt(i * 0.05, hides[0] as Hide);
        for (const [body, { x, y, z }] of [
          [0.25, prey],
          [0.6, hunter],
        ] as const) {
          for (const [rx, ry, rz, r] of rocks) {
            room = Math.min(room, Math.hypot(x - rx, y - ry, z - rz) - r - body);
          }
        }
      }
      expect(room).toBeGreaterThan(0);
    }
  });
});
