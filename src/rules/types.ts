import type { EffectId, SongId } from '../audio/songs';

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

/** 場所ごとの、石・動かない隠れ場所・門の位置 */
export interface Layout {
  rocks: Rock[];
  hides: Hide[];
  gate: { x: number; z: number };
}

export type PlaceId =
  | 'pond'
  | 'river'
  | 'basin'
  | 'morning-sea'
  | 'day-sea'
  | 'evening-sea'
  | 'valley'
  | 'wreck'
  | 'abyss';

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
  /** 自分の魚 */
  me: FishId;
  /** 門が開くまでに食べる数 */
  need: number;
  food: number;
  foes: number;
  /** 泳ぎ回る小魚の群れの数。群れの中が隠れ場所になる */
  shoals: number;
  /** 始めと、need 個食べた後の体の大きさ */
  from: number;
  to: number;
  tuning: FoeTuning;
}

export type StageId = 'koi' | 'tuna' | 'shark';
/** shark は、マグロのステージの敵の灰色のサメ */
export type FishId =
  | 'white-koi'
  | 'red-koi'
  | 'tuna'
  | 'gold-tuna'
  | 'shark'
  | 'kid-shark'
  | 'big-shark'
  | 'orca'
  | 'megalodon';

export interface StageConfig {
  id: StageId;
  name: string;
  /** 遊びの進む速さ。コイを 1 とした倍率 */
  pace: number;
  foe: FishId;
  /** hunt で当てた敵の去り方。eaten: 食べられて消える／knocked: 飛ばされて逃げる */
  foeExit: 'eaten' | 'knocked';
  /** 最後の場面。falls: 滝のぼり／jump: 夕日へのジャンプ／awake: メガロドンになる */
  finale: 'falls' | 'jump' | 'awake';
  /** swim: 場面 1 と 3／chase: 場面 2／finale: 最後の場面 */
  songs: { swim: SongId; chase: SongId; finale: SongId };
  /** hunt で敵に当てたときの音 */
  foeSound: EffectId;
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
  /** 今の隠れ場所。動かない物と、泳ぎ回る群れの両方 */
  hides: Hide[];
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
