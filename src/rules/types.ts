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

/** 隠れ場所。円の中に入ると敵から見えない */
export interface Hide {
  x: number;
  z: number;
  r: number;
}

/** 場所ごとの、石・隠れ場所・門の位置 */
export interface Layout {
  rocks: Rock[];
  hides: Hide[];
  gate: { x: number; z: number };
}

export type PlaceId = 'pond' | 'river' | 'basin';

/** 敵の強さ。warn・chase・rest・lead は秒、speed は自分の速さを 1 とした倍率 */
export interface FoeTuning {
  /** 気づいてから追い始めるまで */
  warn: number;
  /** 追い続ける長さ */
  chase: number;
  /** あきらめてから、次に気づけるようになるまで */
  rest: number;
  speed: number;
  /** 何秒先の位置をねらうか */
  lead: number;
}

export interface SceneConfig {
  /** eat: 食べるだけ／hide: 逃げて隠れながら食べる／hunt: 敵を食べる */
  kind: 'eat' | 'hide' | 'hunt';
  place: PlaceId;
  /** 門が開くまでに食べる数 */
  need: number;
  food: number;
  foes: number;
  /** 始めと、need 個食べた後の体の大きさ */
  from: number;
  to: number;
  tuning: FoeTuning;
}

export type StageId = 'koi' | 'tuna';

export interface StageConfig {
  id: StageId;
  name: string;
  /** 遊びの進む速さ。コイを 1 とした倍率 */
  pace: number;
  scenes: readonly [SceneConfig, SceneConfig, SceneConfig];
}

export type FoeMode = 'walk' | 'warn' | 'chase' | 'flee';

export interface Foe extends Fish {
  mode: FoeMode;
  /** 今の mode の残り秒数 */
  left: number;
  /** 見失った印を出す残り秒数 */
  lost: number;
  gone: boolean;
  home: { x: number; z: number };
  to: { x: number; y: number; z: number } | null;
}

export interface Food {
  x: number;
  y: number;
  z: number;
  /** 食べられてから、また出るまでの残り秒数。0 なら水の中にある */
  wait: number;
}

export type GameEvent = 'eat' | 'eatfoe' | 'open' | 'seen' | 'lost' | 'bite' | 'lose' | 'next';

export interface SceneState {
  config: SceneConfig;
  layout: Layout;
  me: Fish;
  food: Food[];
  foes: Foe[];
  got: number;
  hp: number;
  /** かまれない残り秒数 */
  safe: number;
  hidden: boolean;
  open: boolean;
  over: '' | 'lose' | 'next';
  time: number;
}
