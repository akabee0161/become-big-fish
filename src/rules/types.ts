/** 0 以上 1 未満の乱数。規則は Math.random を直接使わず、必ず引数で受け取る */
export type Rnd = () => number;

/** 操作。どちらも -1..1 で、右・上が正 */
export interface Want {
  turn: number;
  rise: number;
}

/** 泳ぐもの。h は向き（0 が +x、右へ曲がると減る）、p は上下の傾き、rate は曲がる速さ */
export interface Fish {
  x: number;
  y: number;
  z: number;
  h: number;
  p: number;
  rate: number;
}

/** 石。玉とみなす */
export type Rock = readonly [x: number, y: number, z: number, r: number];
