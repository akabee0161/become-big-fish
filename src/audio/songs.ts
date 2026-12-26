/**
 * 曲と効果音の楽譜（MML）。文法は mml-fm-audio の docs/mml.md。
 * 1 行が 1 パートの 4 小節分。同じ名前の行は、上から順につながる
 */
export type SongId = 'title' | 'swim' | 'chase' | 'finale' | 'sea' | 'jump' | 'deep' | 'awake';
export type EffectId =
  | 'eat'
  | 'seen'
  | 'lost'
  | 'bite'
  | 'open'
  | 'dragon'
  | 'bump'
  | 'splash'
  | 'roar';

/** 題と選ぶ画面。ヘ長調、ゆっくり、16 小節 */
const title = `
; メロディ（フルート）
A t88 L @73 v15 p68 q7 o5 l8
A a4.g8f4c4 d4.f8a2 b-4.a8g4f4 g2.r4
A a4.g8f4>c4< >c4.e8<a2 b-4a4g4e4 f2.r4
A >d4.c8<b-4a4 g4.a8b-4g4 >c4.<b-8a4e4 f2&f8r8d4
A g4.a8b-4>d4< >c4.<b-8g4e4 f2.&f8r8 r2c4e4
; 伴奏（ナイロンギター）の分散和音
B @24 v12 p50 o3 l8
B f>cfa>c<afc< da>dfafd<a <b->fb->dfd<b-f cg>cegec<g
B f>cfa>c<afc< <a>ea>cec<ae <b->fb->d<cg>ce< f>cfa>c<afc<
B <b->fb->dfd<b-f cg>cegec<g <a>ea>cec<ae da>dfafd<a
B <g>dgb->d<b-gd cg>cegec<g f>cfa>c<afc< cg>cegec<g
; ベース
C @34 v13 p64 q7 o2 l2
C fc da <b->f cg
C fc ae <b->c f1
C <b->f cg ae da
C g>d< cg fc c1
; 遠くの水の音（ビブラフォン）
D @11 v14 p92 o6 l8
D r1 r1 r1 r4ecgr4.
D r1 r1 r1 r4fcar4.
D r1 r1 r1 r4>d<afr4.
D r1 r1 r4fa>c<r4. r1
`;

/** 場面 1 と 3。ト長調、はずむ感じ、24 小節 */
const swim = `
; メロディ（矩形波）
A t126 L @80 v13 p70 q6 o5 l8
A d.d16g4b4a8g8 a4d4f+4.d8 e.e16g4b4a8g8 e4c4e2
A d.d16g4b4>c8d8< a4.b8a4f+4 g4e4f+4a4 g2.r4
A >e4.d8c4<g4 >d4.c8<b4a4 b4.a8f+4d4 g4b4e2
A >c4.<b8g4e4 a4.g8f+4a4 g4e4c4e4 d2&d8f+8a8>c8<
A d.d16g4b4a8g8 a4d4f+4.d8 e.e16g4b4a8g8 e4c4e2
A d.d16g4b4>c8d8< a4.b8a4f+4 g4e4f+4a4 g4.d8g4r4
; メロディを支える高い音（ビブラフォン）
B @11 v14 p90 o5 l8
B r1 r2r4a>d< r1 r2.gb
B r1 r2r4a>d< r1 r4b>d<g4r4
B >e4r4c4r4< >d4r4<b4r4> <b4r4f+4r4 g4r4b4r4
B >c4r4<g4r4 a4r4f+4r4 g4r4e4r4 r1
B r1 r2r4a>d< r1 r2.gb
B r1 r2r4a>d< r1 r4b>d<g4r4
; 和音（エレクトリックピアノ）を裏拍に
C1 @4 v12 p46 q4 o4 l8
C1 [rg]4 [rf+]4 [rg]4 [rg]4 [rg]4 [rf+]4 [rg]2[rf+]2 [rg]4
C1 [rg]4 [rf+]4 [rf+]4 [rg]4 [rg]4 [rf+]4 [re]4 [rf+]4
C1 [rg]4 [rf+]4 [rg]4 [rg]4 [rg]4 [rf+]4 [rg]2[rf+]2 [rg]4
C2 @4 v12 p46 q4 o4 l8
C2 [rd]4 [rd]4 [re]4 [re]4 [rd]4 [rd]4 [re]2[rd]2 [rd]4
C2 [re]4 [rd]4 [rd]4 [re]4 [re]4 [rd]4 [rc]4 [rd]4
C2 [rd]4 [rd]4 [re]4 [re]4 [rd]4 [rd]4 [re]2[rd]2 [rd]4
C3 @4 v12 p46 q4 o3 l8
C3 [rb]4 [ra]4 [rb]4 [r>c<]4 [rb]4 [ra]4 [r>c<]2[ra]2 [rb]4
C3 [r>c<]4 [ra]4 [rb]4 [rb]4 [r>c<]4 [ra]4 [ra]4 [ra]4
C3 [rb]4 [ra]4 [rb]4 [r>c<]4 [rb]4 [ra]4 [r>c<]2[ra]2 [rb]4
; ベース
D @34 v14 p60 q6 o2 l8
D g4gg>d4<g4 d4dda4d4 e4eeb4e4 c4ccg4c4
D g4gg>d4<g4 d4dda4d4 c4ccd4dd g4gg>d4<g4
D c4ccg4c4 d4dda4d4 <b4bb>f+4<b4> e4eeb4e4
D c4ccg4c4 d4dda4d4 <a4aa>e4<a4> d4dda4dd
D g4gg>d4<g4 d4dda4d4 e4eeb4e4 c4ccg4c4
D g4gg>d4<g4 d4dda4d4 c4ccd4dd g4gg>d4<g4
R v15 p64 l8
R [bd ch sd ch bd ch sd ch]7 bd ch sd ch bd sd lt lt
R [bd ch sd ch bd bd sd ch]7 bd ch sd ch lt lt ht sd
R [bd ch sd ch bd ch sd ch]7 bd ch sd ch bd sd lt lt
`;

/** 場面 2。イ短調、速く、せき立てる感じ、16 小節 */
const chase = `
; メロディ（のこぎり波）
A t152 L @81 v15 p70 q6 o4 l8
A ara>c<brg+r a4e4r2 ara>c<brar g+4e4r2
A ara>c<br>cr< >e4c4<a2 >d4c4<b4a4 g+2.r4
A >c4.<a8f4a4 b4.g8d4g4 >c4<b4a4e4 a2.r4
A >d4.<a8f4a4 >d4e4f4d4< >e4.d8<b4g+4 e2g+4b4
; 休まず動く 16 分音符（ハープシコード）
B @6 v10 p92 q5 o4 l16
B [a>cec<]4 [a>cec<]4 [fa>c<a]4 [eg+bg+]4
B [a>cec<]4 [a>cec<]4 [dfaf]4 [eg+bg+]4
B [fa>c<a]4 [gb>d<b]4 [a>cec<]4 [a>cec<]4
B [dfaf]4 [dfaf]4 [eg+bg+]4 [eg+bg+]4
; ベース
C @34 v14 p60 q5 o2 l8
C [aa>a<aaa>a<a]2 ff>f<fff>f<f ee>e<eee>e<e
C [aa>a<aaa>a<a]2 dd>d<ddd>d<d ee>e<eee>e<e
C ff>f<fff>f<f gg>g<ggg>g<g [aa>a<aaa>a<a]2
C [dd>d<ddd>d<d]2 [ee>e<eee>e<e]2
R v14 p64 l8
R [bd ch sd ch bd bd sd ch]7 bd ch sd ch sd sd lt lt
R [bd ch sd ch bd bd sd ch]7 bd sd bd sd lt lt ht sd
`;

/**
 * 滝のぼり。ニ長調、8 小節、約 16 秒。ループしない。
 * 1〜4 小節で順に高く強くなり、5 小節目の頭（竜に変わる時刻）が山
 */
const finale = `
; メロディ。前半はフルート、山からは矩形波
A t119.2 @73 p64 o5 l8
A v11d4f+4a2 v12e4g4b2 v13f+4a4>c+2< v14g4b4>e4r4<
A @80 v14 d4.<a8>d4f+4 f4.d8g4.e8 a2.f+8a8 >d2<r2
; 山から、メロディの 1 オクターブ上を重ねる
A1 @73 v13 p76 o6 l8 r1 r1 r1 r1 d4.<a8>d4f+4 f4.d8g4.e8 a2.f+8a8 >d2<r2
; のぼっていく分散和音（ビブラフォン）
B @11 p88 o4 l16
B v9[df+a>d<]4 v10[egb>e<]4 v11[f+a>c+f+<]4 v12[gb>dg<]2[a>c+ea<]2
B v12[a>df+a<]4 [b->dfb-<]2>[ceg>c<]2< [a>df+a<]4 r1
; 和音。前半は薄いパッド、山からはオルガン
C1 @88 v10 p44 o4 l1 d e f+ g2a2 @19 v11 d <b-2>c2 d d2r2
C2 @88 v10 p64 o4 l1 f+ g a b2>c+2< @19 v11 f+ d2e2 f+ f+2r2
C3 @88 v10 p84 o4 l1 a b >c+< >d2e2< @19 v11 a f2g2 a a2r2
; ベース
D @34 p60 q7 o2 l8
D v12[d]8 v13[e]8 v14[f+]8 v15[g]4[a]4
D v15d4.d8d4d4 <b-4.b-8>c4.c8 d4.d8d4d4 d2r2
R p64 l8
R r1 v10r2.bdbd v11bd4bd4[bd]4 l16v10[lt]4v11[lt]4v12[sd]4v13[sd]4
R l8v15cy4.bdbd4sd4 v13bd4.bdsd4.bd bd4.bdsdsdl16sdsdsdsd l8v15cy2r2
R1 v15 p64 r1 r1 r1 r1 bd1 r1 r1 bd1
`;

/** 沖の場面 1 と 3。ニ長調、swim より速く、長い音符で大きく跳ぶメロディ、24 小節 */
const sea = `
; メロディ（ハーモニカ）
A t138 L @22 v15 p64 q7 o5 l8
A <a4.>da2 gf+e2. <b4.>f+b2 agd2.
A <a4.>da2 >c+4.<ba2 b4.ga4e4 d2.r4
A b2.>d4< >c+2<a2 a2.>c+4< b2f+2
A g4.b>d2< >e4.dc+2< >d2<b-4f4 >e2.<r4
A <a4.>da2 gf+e2. <b4.>f+b2 agd2.
A <a4.>da2 >c+4.<ba2 b4.>dc+4<a4 >d2.<r4
; 真ん中と終わりだけ、メロディの 1 オクターブ上を重ねる（フルート）
A1 @73 v12 p80 q7 o6 l8
A1 [r1]8
A1 b2.>d4< >c+2<a2 a2.>c+4< b2f+2
A1 g4.b>d2< >e4.dc+2< >d2<b-4f4 >e2.<r4
A1 [r1]4
A1 <a4.>da2 >c+4.<ba2 b4.>dc+4<a4 >d2.<r4
; 細かく刻む分散和音（ナイロンギター）
B @24 v11 p92 o4 l16
B [df+a>d<]4 [c+ea>c+<]4 [df+b>d<]4 [dgb>d<]4
B [df+a>d<]4 [c+ea>c+<]4 [dgb>d<]2[c+ea>c+<]2 [df+a>d<]4
B [dgb>d<]4 [c+ea>c+<]4 [c+f+a>c+<]4 [df+b>d<]4
B [dgb>d<]4 [c+ea>c+<]4 [dfb->d<]4 [eg>ce<]4
B [df+a>d<]4 [c+ea>c+<]4 [df+b>d<]4 [dgb>d<]4
B [df+a>d<]4 [c+ea>c+<]4 [dgb>d<]2[c+ea>c+<]2 [df+a>d<]4
; 広がる和音（パッド）
C1 @88 v10 p40 o4 l1
C1 d c+ d d d c+ d2c+2 d d c+ c+ d d c+ d e d c+ d d d c+ d2c+2 d
C2 @88 v10 p64 o4 l1
C2 f+ e f+ g f+ e g2e2 f+ g e f+ f+ g e f g f+ e f+ g f+ e g2e2 f+
C3 @88 v10 p88 o4 l1
C3 a a b b a a b2a2 a b a a b b a b- >c< a a b b a a b2a2 a
; ベース
D @34 v14 p60 q6 o2 l8
D >d4.d<a4>d4< a4.a>e4<a4 b4.b>f+4<b4 g4.g>d4<g4
D >d4.d<a4>d4< a4.a>e4<a4 g4.ga4a4 >d4.d<a4>d4<
D g4.g>d4<g4 a4.a>e4<a4 f+4.f+>c+4<f+4 b4.b>f+4<b4
D g4.g>d4<g4 a4.a>e4<a4 b-4.b->f4<b-4 >c4.cg4c4<
D >d4.d<a4>d4< a4.a>e4<a4 b4.b>f+4<b4 g4.g>d4<g4
D >d4.d<a4>d4< a4.a>e4<a4 g4.ga4a4 >d4.d<a4>d4<
R v14 p64 l8
R [bd ch sd ch bd bd sd ch]7 bd ch sd ch bd sd lt lt
R cy ch sd ch bd bd sd ch [bd ch sd ch bd bd sd ch]6 bd sd bd sd lt lt ht sd
R cy ch sd ch bd bd sd ch [bd ch sd ch bd bd sd ch]6 bd ch sd ch bd sd lt lt
`;

/**
 * 夕日へのジャンプ。ニ長調、8 小節、約 13 秒。ループしない。
 * 1〜3 小節で上がっていき、4 小節目の頭（金色に変わる時刻）が山
 */
const jump = `
; メロディ。前半はフルート、山からはのこぎり波
A t148.5 @73 p64 o5 l8
A v12d4g4b2 v13e4a4>c+2< v14f4b-4>c4e4<
A @81 v14 f+2.de g4.f+e4g4 a2>c+4<a4 >d1&d2r2
; 山から、メロディの 1 オクターブ上を重ねる
A1 @73 v13 p76 o6 l8 r1 r1 r1 f+2.de g4.f+e4g4 a2>c+4<a4 >d1&d2r2
; のぼっていく分散和音（ピアノ）
B @1 p88 o4 l16
B v11[gb>dg<]4 v12[a>c+ea<]4 v13[b->dfb-<]2[>ceg>c<<]2
B v14[>df+a>d<<]4 [gb>dg<]4 [a>c+ea<]4 [>df+a>d<<]4 >>d2r2
; 和音。前半は薄いパッド、山からはオルガン
C1 @88 v10 p40 o4 l1 d e f2g2 @19 v11 f+ g e f+&f+2r2
C2 @88 v10 p64 o4 l1 g a b-2>c2< @19 v11 a b a a&a2r2
C3 @88 v10 p88 o4 l1 b >c+ d2e2 @19 v11 d d c+ d&d2r2
; ベース
D @34 p60 q7 o2 l8
D v12[g]8 v13[a]8 v14[b-]4>[c]4<
D v15>d4.dd4d4< g4.gg4g4 a4.aa4a4 >d4.d<a4>d4 d2r2
R p64 l8
R r1 v11bd4bd4[bd]4 l16v11[lt]4v12[lt]4v13[sd]4v14[sd]4
R l8v15cy4.bdbd4sd4 v13bd4.bdsd4.bd bd4.bdsdsdl16sdsdsdsd l8v15cy2r2 r1
R1 v15 p64 r1 r1 r1 bd1 r1 r1 bd1 r1
`;

/** 深い海の場面 1 と 3。レのドリア（シが半音下がらない短調）、ゆっくり、低い音域、20 小節 */
const deep = `
; 間の広いメロディ（低いフルート）
A t100 L @73 v15 p60 q7 o4 l8
A d2a4g4 f2.r4 g2b4a4 d2.r4
A f4.g8a4b-4 g2.r4 e4.f8g4e4 d2.r4
A a2>c4<a4 g2.r4 b-2a4g4 e2.r4
A d4f4b-4a4 g2>c4<g4 a2.r4 a4g4e4c+4
A d2a4g4 f2.r4 b2a4g4 d2.r4
; ゆっくり揺れる分散和音（ナイロンギター）
B @24 v12 p84 q8 o3 l8
B [da>dfd<a>d<a]2 <g>dgbgdgd da>dfd<a>d<a
B <b->fb->d<b-fb-f cg>cec<g>c<g <a>ea>c<aeae da>dfd<a>d<a
B <f>cfafcfc cg>cec<g>c<g <g>dgb-gdgd <a>ea>c<aeae
B <b->fb->d<b-fb-f cg>cec<g>c<g da>dfd<a>d<a <a>ea>c+<aeae
B [da>dfd<a>d<a]2 <g>dgbgdgd da>dfd<a>d<a
; 広がる和音（パッド）
C1 @88 v10 p40 o4 l1
C1 d d d d d c c d c c d c d c d c+ d d d d
C2 @88 v10 p64 o4 l1
C2 f f g f f e e f f e g e f e f e f f g f
C3 @88 v10 p88 o3 l1
C3 a a b a b- g a a a g b- a b- g a a a a b a
; ベース
D @34 v14 p64 q7 o2 l8
D d4.d8r4<a4> d4.d8r2 <g4.g8r4>d4 d4.d8r2
D <b-4.b-8r4>f4 c4.c8r4g4 <a4.a8r4>e4 d4.d8r2
D f4.f8r4c4 c4.c8r4g4 <g4.g8r4>d4 <a4.a8r4>e4
D <b-4.b-8r4>f4 c4.c8r4g4 d4.d8r4a4 <a4.a8r4a4>
D d4.d8r4<a4> d4.d8r2 <g4.g8r4>d4 d4.d8r4<a4>
; メロディの切れ目で光る音（ビブラフォン）
E @11 v13 p100 o5 l8
E r1 r2r8a>d<a r1 r2r8f>d<a
E r1 r2r8g>c<g r1 r2r8a>d<a
E r1 r2r8g>e<c r1 r2r8a>c<e
E r1 r1 r2r8a>f<d r1
E r1 r2r8a>d<a r1 r2r8f>d<a
R v11 p64 l8
R [bd4r8ch8lt4ch4]20
`;

/**
 * メガロドンになる場面。6 小節、約 14 秒。ループしない。
 * 1〜2 小節で低い所から上がっていき、3 小節目の頭（メガロドンに変わる時刻）が山。
 * ニ短調で始め、山からは、同時に鳴る効果音 dragon の和音に合わせてニ長調にする
 */
const awake = `
; メロディ（のこぎり波）
A t105.5 @81 p64 o3 l8
A v11d4.e8f4g4 v13a4b-4>c+4e4<
A v15>>d2<a4>d4 f4.d8e4g4 f+1&f+2r2
; 山から、メロディの 1 オクターブ上を重ねる（フルート）
A1 @73 v13 p76 o6 l8 r1 r1 d2<a4>d4 f4.d8e4g4 f+1&f+2r2
; のぼっていく分散和音（ピアノ）
B @1 p88 o3 l16
B v10[da>d<a]4 v12[b->dfd<]2v13[a>c+ec+<]2
B v14>[da>d<a]4 [b->dfd<]2[>ceg>c<<]2 [df+a>d<]4 d2r2
; 和音。前半は薄いパッド、山からはオルガン
C1 @88 v11 p40 o4 l1 d d2c+2 @19 v11 d d2e2 d&d2r2
C2 @88 v11 p64 o4 l1 f f2e2 @19 v11 f+ f2g2 f+&f+2r2
C3 @88 v11 p88 o3 l1 a b-2a2 @19 v11 a b-2>c2< a&a2r2
; ベース
D @34 p60 q7 o2 l8
D v13d4.d8r4d4 v14<[b-]4[a]4>
D v15d4.dd4a4 <b-4.b->c4.c d4.dd4d4 d2r2
R p64 l8
R v11lt4r4lt4r4 v12lt4lt4l16v13[lt]4v14[sd]4
R l8v15cy4.bdsd4bd4 v13bd4.bdsd4l16sdsdsdsd l8v15cy4r2. r1
R1 v15 p64 r1 r1 bd1 r1 bd1 r1
`;

export const SONGS: Record<SongId, string> = { title, swim, chase, finale, sea, jump, deep, awake };

/** 効果音は、全部で同時に 4 音まで */
export const EFFECTS: Record<EffectId, string> = {
  /** 食べた。短く上がる 2 音 */
  eat: 'A t200 @11 v15 p64 o6 l32 e b8',
  /** 気づかれた。鋭い 2 音 */
  seen: 'A t180 @81 v15 p64 o5 l16 a >e8.\nA1 t180 @81 v13 p64 o5 l16 e b-8.',
  /** 見失った。「あれ？」と語尾が上がる */
  lost: 'A t150 @73 v15 p64 o5 l16 d r g&B+50g&B+120g&B+200g',
  /** かまれた。鈍い打撃と、下がる低い音 */
  bite: 'R t180 v15 p64 l16 sd bd lt\nA @81 v14 p64 o3 l16 a e c8',
  /** 門が開いた。のぼる分散和音 */
  open: 'A t160 @112 v15 p64 o5 l16 c e g >c e g >c4\nA1 @11 v14 p64 o4 l4 g >c e',
  /** 竜になった。シンバルとオルガンの和音 */
  dragon:
    'R t120 v15 p64 cy1\nA @19 v14 p50 o4 d1\nA1 @19 v14 p78 o4 a1\nA2 @112 v15 p64 o5 l16 d f+ a >d f+ a >d4',
  /** 体当たり。低い「ドン」 */
  bump: 'R t180 v15 p64 l16 bd lt8\nR1 v15 p64 l16 sd\nA @81 v15 p64 o2 l16 a&B-200a&B-500a\nA1 @81 v14 p64 o3 l16 a&B-200a&B-500a',
  /** 水がはねた。ざばっと広がり、しずくが残る */
  splash:
    'R t160 v15 p50 l16 sd oh8 v13 oh8 v10 ch\nR1 v15 p78 l16 oh cp r16 v13 oh8 v11 ch\nA @11 v15 p70 o6 l32 r8 c g e >c< r a\nA1 @73 v13 p58 o5 l32 a > d g > c <<',
  /** メガロドンの声。低くうなり、少し上がってから、ゆっくり下がる */
  roar: `A t126 @81 v15 p58 o2 l16 d&B+150d&B+300d8&B+200d8&B+0d8&B-250d8&B-500d8&B-1200d4
A1 @81 v14 p70 o2 l16 d+&B+150d+&B+300d+8&B+200d+8&B+0d+8&B-250d+8&B-500d+8&B-1200d+4
A2 @19 v13 p64 o1 l16 a&B+150a&B+300a8&B+200a8&B+0a8&B-250a8&B-500a8&B-1200a4
R v10 p64 l32 [lt]16 v7[lt]12`,
};
