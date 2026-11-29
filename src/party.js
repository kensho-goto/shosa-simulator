// 所作パーティー（外国の人向け・英語が最初）
//  日本の家を訪ねる「ひとつ数秒のミニゲーム」を、つぎつぎに遊ぶ。
//  1問ごとに「日本では…」の一行と、使える日本語ひとつを出す。見た作法は「作法ノート」に残る。
//  1周目は訪問の順番どおり。2周目からは順番がまざり、速くなる。お父さんのがまん（4つ）がなくなると終わり。
//  作法は「よく言われる一例」。家や地域で違う。家族の台詞はゲームのための作り話。
import * as THREE from 'three';
import { GENKAN, ROOM } from './env.js';
import { STEPS } from './sceneA.js';
import { makeGift, makeTeapot } from './props.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const PI = Math.PI, G = GENKAN.y, TY = 0.33, CY = 0.07;
const SEAT = { player: [-0.36, 2.86], partner: [0.42, 2.86], father: [-0.36, 4.62], mother: [0.42, 4.62], playerFront: [-0.36, 2.42], partnerFront: [0.42, 2.42] };
const rnd = (a, b) => a + Math.random() * (b - a);
const shuffle = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

let L = 'en';
export const T = o => o == null ? '' : typeof o === 'string' ? o : (o[L] ?? o.en);
export function setLang(l) { L = l === 'ja' ? 'ja' : 'en'; }
const NAME = { father: { en: 'Dad', ja: 'お父さん' }, mother: { en: 'Mom', ja: 'お母さん' }, partner: { en: 'Misaki', ja: '美咲' }, player: { en: 'You', ja: 'あなた' } };
const UI = {
  nice: { en: 'NICE!', ja: 'よし！' }, oops: { en: 'OOPS!', ja: 'しまった！' }, late: { en: 'TOO SLOW!', ja: 'おそい！' },
  inJapan: { en: 'IN JAPAN', ja: '日本では' }, patience: { en: "DAD'S PATIENCE", ja: 'お父さんのがまん' }, manners: { en: 'manners', ja: '作法' },
  round: n => ({ en: `ROUND ${n} — FASTER!`, ja: `${n}周目　はやくなる！` }),
  visit: { en: 'THE VISIT', ja: 'ごあいさつ' }, tap: { en: 'TAP', ja: '押す' }, hold: { en: 'HOLD', ja: '押したまま' },
};

// ================= 作法（ミニゲーム）の一覧 =================
//  cue＝大きな合図 / q＝何をするか / fact＝日本ではこうする理由 / word＝使える日本語
export const GAMES = [
  { id: 'bow', cue: { en: 'BOW!', ja: 'お辞儀！' }, q: { en: 'Hold to bow. Let go at the right depth.', ja: '押している間さがる。ちょうどの深さで、はなす' },
    fact: { en: 'A greeting bow is about 30°. A tiny nod is too casual; a very deep bow means “I am deeply sorry.”', ja: 'あいさつのお辞儀は30度くらい。浅いと軽く見え、深すぎると「おわび」になる。' },
    word: { jp: 'お邪魔します', ro: 'ojama shimasu', en: '“Sorry to intrude” — say it as you enter a home.' } },
  { id: 'shoes', cue: { en: 'SHOES!', ja: '靴！' }, q: { en: 'Which pair is placed the right way?', ja: '正しく置いた靴はどっち？' },
    fact: { en: 'After stepping up, turn your shoes so the toes face the door — tidy, and ready to leave.', ja: '上がったら、靴のつま先を戸のほうへ向けてそろえる。帰るときもすっと出られる。' } },
  { id: 'slippers', cue: { en: 'SLIPPERS!', ja: 'スリッパ！' }, q: { en: 'The tatami room is next. What do you do?', ja: 'この先は畳の部屋。どうする？' },
    fact: { en: 'Slippers come off before tatami. Tatami is for socks or bare feet — look, Misaki left hers outside.', ja: '畳の部屋の前でスリッパをぬぐ。畳は靴下かはだしで。美咲さんのスリッパも外にある。' } },
  { id: 'threshold', cue: { en: "DON'T STEP!", ja: 'ふまない！' }, q: { en: 'Tap to step OVER the threshold line.', ja: '敷居（しきい）をまたぐ。ふむ手前で押す' },
    fact: { en: 'Never step on the threshold (shikii) or tatami edges. They were seen as the family’s border — and stepping wears them out.', ja: '敷居や畳のへりはふまない。家の境と考えられてきたし、ふむと傷む。' } },
  { id: 'cushion', cue: { en: 'SIT?', ja: '座る？' }, q: { en: 'Dad hasn’t said “dōzo” yet. You…', ja: 'お父さんはまだ「どうぞ」と言っていない。あなたは…' },
    fact: { en: 'Wait on the tatami beside the cushion (zabuton) until the host says “dōzo”. And never step on it.', ja: '「どうぞ」と言われるまで、座布団の横の畳で待つ。座布団はふまない。' },
    word: { jp: 'どうぞ', ro: 'dōzo', en: '“Please, go ahead.”' } },
  { id: 'gift', cue: { en: 'GIFT!', ja: '手土産！' }, q: { en: 'Which way do you hand it over?', ja: 'どちら向きで渡す？' },
    fact: { en: 'Turn a gift so the receiver can read it. Hand it over with both hands, and stay humble about it.', ja: '手土産は、相手が字を読める向きにして両手で渡す。ひかえめなひとことを添える。' },
    word: { jp: 'つまらないものですが', ro: 'tsumaranai mono desu ga', en: '“It’s just a little something…” (a humble way to give)' } },
  { id: 'pour', cue: { en: 'POUR!', ja: '注ぐ！' }, q: { en: 'Both cups are empty. Whose do you fill?', ja: '湯のみが2つとも空。どっちに注ぐ？' },
    fact: { en: 'At the table you pour for others, not yourself. Don’t worry — someone will fill yours.', ja: '飲み物は自分ではなく相手に注ぐ。自分のぶんは、だれかが注いでくれる。' } },
  { id: 'kanpai', cue: { en: 'KANPAI!', ja: '乾杯！' }, q: { en: 'Tap to clink when your cup is LOWER than Dad’s.', ja: '自分の杯がお父さんより低いときに押す' },
    fact: { en: 'Clink with your glass a little lower than an elder’s — a small, quiet show of respect.', ja: '目上の人とは、杯を少し低くして合わせる。小さな敬意のしるし。' },
    word: { jp: '乾杯', ro: 'kanpai', en: '“Cheers!”' } },
  { id: 'chopsticks', cue: { en: 'CHOPSTICKS!', ja: 'お箸！' }, q: { en: 'Where should your chopsticks go?', ja: 'お箸はどこに置く？' },
    fact: { en: 'Chopsticks standing in rice look like the rice offered to the dead at funerals. Lay them side by side on the rest (hashioki).', ja: 'ご飯に箸を立てるのは、お葬式のお供えの形。箸置きにそろえて置く。' },
    word: { jp: 'いただきます', ro: 'itadakimasu', en: 'Said before eating — “I gratefully receive.”' } },
  { id: 'slurp', cue: { en: 'SLURP!', ja: 'すする！' }, q: { en: 'Tap fast! Slurp the soba before it gets cold.', ja: '連打！冷めないうちにそばをすする' },
    fact: { en: 'Slurping noodles is totally fine in Japan. It cools them down and shows you’re enjoying them.', ja: '日本ではそばをすすってよい。冷ましながら食べられて、おいしいの合図にもなる。' },
    word: { jp: 'ずるずる', ro: 'zuru-zuru', en: 'the happy sound of slurping' } },
  { id: 'nod', cue: { en: 'LISTEN!', ja: 'あいづち！' }, q: { en: 'Dad is talking. Tap “Hai!” only when he finishes.', ja: 'お父さんの話。話し終わったときだけ「はい」と押す' },
    fact: { en: 'Japanese listeners nod and say “hai” a lot (aizuchi) to show they’re listening — but wait for the pause. Don’t cut in.', ja: '聞いている合図に、うなずいて「はい」と返す（あいづち）。ただし話の途中で割りこまない。' },
    word: { jp: 'はい', ro: 'hai', en: '“Yes / I’m listening.”' } },
  { id: 'toilet', cue: { en: 'TOILET SLIPPERS!', ja: 'トイレのスリッパ！' }, q: { en: 'Back from the restroom. Now what?', ja: 'トイレから出た。どうする？' },
    fact: { en: 'Toilet slippers stay at the toilet door. Walking back into the house in them is a classic slip-up!', ja: 'トイレのスリッパはトイレの前でぬぐ。そのまま部屋へ戻るのは、よくある失敗。' },
    word: { jp: 'お手洗い', ro: 'otearai', en: 'a polite word for “restroom”' } },
];

export const RANKS = [
  [0, { en: 'Lost Tourist', ja: '迷子の観光客' }], [4, { en: 'Polite Stranger', ja: '礼儀正しい他人' }], [8, { en: 'Promising Guest', ja: '見どころのある客' }],
  [12, { en: 'Future Family', ja: '未来の家族' }], [18, { en: "Dad's Favorite", ja: 'お父さんのお気に入り' }], [24, { en: 'Honorary Grandma', ja: '名誉おばあちゃん' }],
];
export const rankOf = n => RANKS.filter(r => n >= r[0]).pop()[1];
export const VERDICT = n => n < 6 ? { en: '“…We’ll think about it.”', ja: '「……考えておく。」' } : n < 12 ? { en: '“Hmm. Come again sometime.”', ja: '「ふむ。また来なさい。」' } : n < 18 ? { en: '“Welcome… to the family.”', ja: '「……よろしく頼む。」' } : { en: '“Stay for dinner. Every night.”', ja: '「毎晩、夕飯を食べていきなさい。」' };

// ================= 画面の部品 =================
function partyHud() {
  const root = document.getElementById('party');
  const q = s => root.querySelector(s);
  const P = {
    root,
    show(on) { root.hidden = !on; document.body.classList.toggle('partying', on); },
    lives(n, max = 4) { q('.pt-lives').innerHTML = `<small>${T(UI.patience)}</small>` + Array.from({ length: max }, (_, i) => `<i class="${i < n ? '' : 'lost'}"></i>`).join(''); },
    score(n) { q('.pt-score').innerHTML = `<b>${n}</b><small>${T(UI.manners)}</small>`; },
    cue(big, sub) {
      const c = q('.pt-cue'); c.className = 'pt-cue'; void c.offsetWidth;
      c.innerHTML = big ? `<b>${esc(big)}</b><p>${esc(sub || '')}</p>` : ''; if (big) c.classList.add('show');
    },
    cueMini() { q('.pt-cue').classList.add('mini'); },
    fuse(frac) { const f = q('.pt-fuse'); if (frac == null) { f.hidden = true; return; } f.hidden = false; f.style.setProperty('--f', Math.max(0, Math.min(1, frac)).toFixed(3)); },
    fact(g) {
      const f = q('.pt-fact');
      if (!g) { f.className = 'pt-fact'; return; }
      const w = g.word ? `<em><span lang="ja">${esc(g.word.jp)}</span> ${esc(g.word.ro)} — ${esc(L === 'ja' ? (g.word.ja || g.word.en) : g.word.en)}</em>` : '';
      f.innerHTML = `<small>${T(UI.inJapan)}</small><p>${esc(T(g.fact))}</p>${w}`; f.className = 'pt-fact show';
    },
    banner(text, sec = 1.4) { const b = q('.pt-banner'); b.innerHTML = text ? `<b>${esc(text)}</b>` : ''; b.className = 'pt-banner'; void b.offsetWidth; if (text) b.className = 'pt-banner show'; },
    deg(text, at, ctx) { const d = q('.pt-deg'); if (!text) { d.hidden = true; return; } d.hidden = false; d.textContent = text; if (at) { const p = proj(ctx, at); d.style.left = p.x + 'px'; d.style.top = p.y + 'px'; } },
    // 選ぶ札（3D の物の上に出す）
    picks(list) {
      const box = q('.pt-picks'); box.innerHTML = '';
      P.tapIdx = 0;
      if (!list) return [];
      return list.map((t, i) => {
        const b = document.createElement('button'); b.className = 'pk'; b.innerHTML = `<kbd>${i + 1}</kbd>${esc(t)}`;
        b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); P.tapIdx = i + 1; });
        box.appendChild(b); return b;
      });
    },
  };
  return P;
}
function proj(ctx, v) { const p = v.clone().project(ctx.R.camera); return { x: (p.x + 1) / 2 * innerWidth, y: (1 - p.y) / 2 * innerHeight, z: p.z }; }

// ================= この遊びだけの小道具 =================
let K = null;
function toonMat(color, rough = 0.6) { return new THREE.MeshStandardMaterial({ color, roughness: rough }); }
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
function makeSlipper(color) {
  const g = new THREE.Group();
  const m = toonMat(color, 0.8);
  const sole = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.02, 0.25), m); sole.position.y = 0.01; g.add(sole);
  // 甲（つま先側の半分を覆う）。少し濃い色で、向きがわかるように
  const top = toonMat(new THREE.Color(color).multiplyScalar(0.72), 0.8);
  const up = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.045, 0.12), top); up.position.set(0, 0.04, 0.055); g.add(up);
  const toe = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.045, 16, 1, false, -PI / 2, PI), top); toe.position.set(0, 0.04, 0.115); g.add(toe);
  return g;
}
function makePair(color) {
  const g = new THREE.Group();
  for (const x of [-0.06, 0.06]) { const s = makeSlipper(color); s.position.x = x; g.add(s); }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}
function makeBowl(color, r = 0.055, h = 0.05) {
  const pts = [[0, 0], [r * 0.55, 0], [r * 0.6, h * 0.12], [r, h], [r * 0.93, h], [r * 0.5, h * 0.2], [0, h * 0.2]].map(p => new THREE.Vector2(...p));
  return new THREE.Mesh(new THREE.LatheGeometry(pts, 28), new THREE.MeshStandardMaterial({ color, roughness: 0.35, side: THREE.DoubleSide }));
}
function makeChop() {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.004, 0.22, 8), toonMat('#7a1f1a', 0.4));
  return m;
}
function makeRice(kind) {
  const g = new THREE.Group();
  const bowl = makeBowl('#f3efe6'); g.add(bowl);
  const rice = new THREE.Mesh(new THREE.SphereGeometry(0.05, 20, 10, 0, PI * 2, 0, PI / 2), toonMat('#ffffff', 0.9)); rice.scale.y = 0.55; rice.position.y = 0.042; g.add(rice);
  const a = makeChop(), b = makeChop();
  if (kind === 'rest') {
    const rest = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.012, 0.016), toonMat('#3d5a7a', 0.3)); rest.position.set(-0.075, 0.006, -0.075); g.add(rest);
    for (const [c, dz] of [[a, -0.006], [b, 0.006]]) { c.rotation.z = PI / 2; c.position.set(0.02, 0.015, -0.075 + dz); g.add(c); }
  } else if (kind === 'stand') {
    for (const [c, dx] of [[a, -0.01], [b, 0.01]]) { c.position.set(dx, 0.14, 0.004); c.rotation.z = dx * 3; g.add(c); }
  } else {
    for (const [c, r] of [[a, 0.6], [b, -0.6]]) { const p = new THREE.Group(); c.rotation.z = PI / 2; p.add(c); p.rotation.y = r; p.position.set(0, 0.006, -0.09); g.add(p); }
  }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}
export function ensureProps(ctx) {
  if (K) return K;
  const scene = ctx.R.scene;
  const add = o => { scene.add(o); o.visible = false; ctx.toon(o); return o; };
  K = {};
  K.slipA = add(makePair('#8a6a4a'));      // 自分のスリッパ
  K.slipB = add(makePair('#c9a27a'));      // 美咲さんのスリッパ／廊下のスリッパ
  K.slipWC = add(makePair('#f08aa8'));     // トイレのスリッパ（ピンク）
  // トイレの戸（廊下の右の壁）
  const door = new THREE.Group();
  door.add(new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.85, 0.72), toonMat('#7a5a3c', 0.7)));
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.14), new THREE.MeshBasicMaterial({ map: canvasTex(256, 160, (c, w, h) => { c.fillStyle = '#fff7ea'; c.fillRect(0, 0, w, h); c.fillStyle = '#2a1608'; c.textAlign = 'center'; c.font = '800 64px sans-serif'; c.fillText('WC', w / 2, 72); c.font = '700 40px "Hiragino Sans",sans-serif'; c.fillText('トイレ', w / 2, 132); }) }));
  sign.rotation.y = -PI / 2; sign.position.set(-0.02, 0.18, 0); door.add(sign);
  door.position.set(0.875, 0.925, 0.55); K.door = add(door);
  // 敷居の光る線
  K.line = add(new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.05), new THREE.MeshBasicMaterial({ color: '#ffd23a', transparent: true, opacity: 0.6, depthWrite: false })));
  K.line.rotation.x = -PI / 2; K.line.position.set(-0.1, 0.012, ROOM.z0);
  // 手土産 2つ
  K.giftA = add(makeGift()); K.giftB = add(makeGift());
  // 急須
  K.pot = add(makeTeapot());
  // ご飯 3つ（箸の置き方ちがい）
  K.rice = { rest: add(makeRice('rest')), stand: add(makeRice('stand')), cross: add(makeRice('cross')) };
  // そば
  const soba = new THREE.Group();
  const sb = makeBowl('#2a1a14', 0.075, 0.06); soba.add(sb);
  const broth = new THREE.Mesh(new THREE.CircleGeometry(0.068, 24), toonMat('#6b4a22', 0.2)); broth.rotation.x = -PI / 2; broth.position.y = 0.05; soba.add(broth);
  K.soba = add(soba);
  const nood = new THREE.Group();
  for (let i = 0; i < 7; i++) { const n = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, 1, 5), toonMat('#b89a6a', 0.7)); n.geometry.translate(0, 0.5, 0); n.position.set((i - 3) * 0.004, 0, (i % 2) * 0.004); nood.add(n); }
  K.noodles = add(nood);
  // 煙（線香のような）
  K.smoke = [];
  for (let i = 0; i < 8; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.5, depthWrite: false })); scene.add(s); s.visible = false; K.smoke.push(s); }
  return K;
}
export function hideAll(ctx) {
  const k = ensureProps(ctx);
  for (const o of [k.slipA, k.slipB, k.slipWC, k.door, k.line, k.giftA, k.giftB, k.pot, k.soba, k.noodles, ...Object.values(k.rice), ...k.smoke]) o.visible = false;
  for (const p of ['shoeL', 'shoeR', 'pshoeL', 'pshoeR', 'gift', 'bag', 'cloth']) if (ctx.props[p]) ctx.props[p].obj.visible = false;
  ctx.hideCups(true);
}
// 土間に立っている人は靴のまま、家に上がった人は靴下
export function socks(ctx, on = {}) { for (const [k, A] of Object.entries(ctx.actors)) if (A.sockOn) A.sockOn.value = on[k] === false ? 0 : 1; }
export function resetActors(ctx) {
  socks(ctx);
  for (const A of Object.values(ctx.actors)) { A.s.bow = 0; A.s.worry = 0; A.s.smile = 0; A.s.wobble = 0; A.s.lean = 0; A.s.speed = 0; A.reach('L', null); A.reach('R', null); A.lookAt(null, 0); A.s.gesture = null; }
}
// 部屋の場面（家族が座卓をかこむ）
function room(ctx, { player = 'seat', cups = false } = {}) {
  STEPS.A6.setup(ctx);
  hideAll(ctx);
  const { player: P, partner } = ctx.actors;
  if (player === 'front') { ctx.place(P, SEAT.playerFront[0], 0, SEAT.playerFront[1], 0, 1); ctx.place(partner, SEAT.partnerFront[0], 0, SEAT.partnerFront[1], 0, 1); }
  if (cups) ctx.hideCups(false);
}

// ================= ミニゲームの中身 =================
//  S: { sp（速さ）, time(基準秒) , J(ok, kind), say(who, en, ja, sec), face(who), pick(opts) }
const STAGE = {
  // ---- 玄関でお辞儀（ためる）----
  async bow(ctx, S) {
    STEPS.A1.setup(ctx); hideAll(ctx);
    const { player, mother, partner } = ctx.actors;
    ctx.place(player, -0.1, G, -0.32, 0, 0); ctx.place(mother, -0.1, 0, 0.62, PI, 0); ctx.place(partner, 0.38, G, -0.62, 0.3, 0);
    ctx.shot([0.74, 1.32, 1.5], [-0.15, 0.52, -0.3], { fov: 50, cut: true });
    mother.lookAt(player); player.lookAt(mother);
    socks(ctx, { player: false, partner: false });
    await S.ready();
    // お母さんが先に30度
    let mb = 0;
    const stopM = ctx.every(dt => { mb = Math.min(30, mb + dt * 55); mother.s.bow = mb; });
    let t = 0, b = 0, started = false, res = null;
    ctx.hud.keys([['act', '@' + T(UI.hold)]]);
    await ctx.until(dt => {
      t += dt;
      const held = ctx.input.act;
      if (held) { started = true; b += dt * 52 * S.sp; }
      player.s.bow = b;
      window.__shosa.cue = { at: performance.now(), kind: 'hold', v: b, good: [22, 42], held };
      ctx.R && S.P.deg(started ? `${Math.round(b)}°` : '', player.headPos().add(V3(0, 0.32, 0)), ctx);
      if (started && !held) { res = b; return true; }
      if (b >= 85) { res = b; return true; }
      S.P.fuse(1 - t / S.time(4.2));
      return t >= S.time(4.2) && !started ? (res = -1, true) : false;
    });
    ctx.hud.keys([]); S.P.fuse(null);
    await ctx.wait(0.35); S.P.deg('');
    const ok = res >= 22 && res <= 42;
    S.J(ok, res < 0 ? 'late' : null);
    if (ok) { await S.say('player', 'Ojama shimasu! (お邪魔します)', 'お邪魔します！', 1.4); mother.s.smile = 0.8; await S.say('mother', 'Irasshai! Come in, come in.', 'いらっしゃい。どうぞ、あがって。', 1.4); }
    else if (res < 0) { mother.s.worry = 0.6; await S.say('mother', '…(Still waiting for a bow.)', '……（お辞儀を待っている）', 1.6); }
    else if (res < 22) { mother.s.worry = 0.5; mother.gesture('tilt'); await S.say('mother', '…Was that a nod?', '……いまの、会釈？', 1.6); }
    else { ctx.sfx.play('bonk', 0.8); ctx.rig.shake = 0.03; partner.s.smile = 0.4; await S.say('partner', 'You’re not in trouble, you know!', 'あやまりに来たんじゃないんだから！', 1.7); }
    stopM(); player.s.bow = 0; mother.s.bow = 0;
    return ok;
  },

  // ---- 靴の向き（えらぶ）----
  async shoes(ctx, S) {
    STEPS.A1.setup(ctx); hideAll(ctx);
    const { player, mother, partner } = ctx.actors;
    ctx.place(player, -0.25, 0, 0.55, PI, 0); ctx.place(mother, 0.3, 0, 1.2, PI, 0); ctx.place(partner, 0.2, 0, 0.7, PI, 0);
    const { shoeL, shoeR, pshoeL, pshoeR } = ctx.props;
    const zA = Math.random() < 0.5 ? -0.3 : -0.95, zB = zA < -0.5 ? -0.3 : -0.95;
    // A＝正しい（つま先が戸＝-z、回転 PI）。B＝逆
    for (const [s, x, z, r] of [[shoeL, -0.27, zA, PI], [shoeR, -0.15, zA, PI], [pshoeL, -0.27, zB, 0], [pshoeR, -0.15, zB, 0]]) { s.obj.visible = true; s.free = false; s.pos.set(x, G, z); s.obj.rotation.set(0, r, 0); }
    ctx.shot([-0.86, 1.22, -0.62], [-0.18, G, -0.62], { fov: 54, cut: true });
    await S.ready();
    const r = await S.pick([
      { at: V3(-0.21, G + 0.14, zA), label: { en: 'Toes to the door', ja: 'つま先を戸へ' }, ok: true },
      { at: V3(-0.21, G + 0.14, zB), label: { en: 'Toes to the house', ja: 'つま先を家の中へ' }, ok: false },
    ]);
    S.J(r.ok, r.timeout && 'late');
    if (r.ok) { mother.s.smile = 0.8; await S.say('mother', 'My, how neat!', 'まあ、きちんとして。', 1.5); }
    else {
      mother.s.worry = 0.4; mother.gesture('sigh');
      await S.say('mother', '(Mom quietly turns your shoes around…)', '（お母さんが、だまって靴を直した……）', 1.4);
      ctx.sfx.play('set', 0.5); pshoeL.obj.rotation.y = pshoeR.obj.rotation.y = PI;
      await ctx.wait(0.3);
    }
    return r.ok;
  },

  // ---- 畳の前でスリッパ（えらぶ）----
  async slippers(ctx, S) {
    room(ctx); const k = K;
    const { player, partner, father } = ctx.actors;
    ctx.place(player, -0.12, 0, 1.6, 0, 0); ctx.place(partner, SEAT.partner[0], CY, SEAT.partner[1], -0.4, 1);
    k.slipA.visible = true; k.slipA.position.set(-0.12, 0, 1.62); k.slipA.rotation.set(0, 0, 0);
    k.slipB.visible = true; k.slipB.position.set(0.38, 0, 1.86); k.slipB.rotation.set(0, PI, 0);   // 美咲さんは、ぬいで向きをそろえてある
    ctx.shot([0.72, 1.05, 0.95], [-0.05, 0.25, 2.15], { fov: 56, cut: true });
    partner.lookAt(player);
    await S.ready();
    const r = await S.pick([
      { at: V3(-0.12, 0.62, 2.55), label: { en: 'Walk in with slippers', ja: 'はいたまま入る' }, ok: false },
      { at: V3(-0.32, 0.08, 1.62), label: { en: 'Slippers off here', ja: 'ここでぬぐ' }, ok: true },
    ]);
    S.J(r.ok, r.timeout && 'late');
    const z0 = player.pos.z;
    await ctx.tween(0.8, u => { player.pos.z = z0 + u * 0.9; player.s.speed = 0.6; if (!r.ok) k.slipA.position.z = player.pos.z + 0.02; });
    player.s.speed = 0;
    if (r.ok) { partner.gesture('nod'); partner.s.smile = 0.7; await S.say('partner', 'Perfect.', 'うん、ばっちり。', 1.1); }
    else { ctx.shot([-0.4, 1.0, 3.2], [-0.36, 0.85, 4.62], { fov: 38, speed: 5 }); father.s.worry = 0.8; father.gesture('flinch'); await S.say('father', '…Slippers. On my tatami.', '……スリッパで、畳に。', 1.6); }
    return r.ok;
  },

  // ---- 敷居をまたぐ（タイミング）----
  async threshold(ctx, S) {
    room(ctx); const k = K;
    const { player, partner } = ctx.actors;
    ctx.place(player, -0.1, 0, 1.05, 0, 0); ctx.place(partner, SEAT.partner[0], CY, SEAT.partner[1], -0.4, 1);
    k.line.visible = true;
    ctx.shot([-0.8, 1.35, 3.05], [-0.1, 0.3, 1.7], { fov: 55, cut: true });
    await S.ready();
    const v = 0.5 * S.sp; let res = null, hop = -1;
    const stopL = ctx.every(() => { k.line.material.opacity = 0.35 + 0.3 * Math.sin(performance.now() / 120); });
    ctx.hud.keys([['act', '@' + T(UI.tap)]]);
    await ctx.until(dt => {
      player.pos.z += v * dt; player.s.speed = v;
      const z = player.pos.z;
      window.__shosa.cue = { at: performance.now(), kind: 'timing', ok: z > 1.7 && z < 1.93 };
      S.P.fuse(Math.max(0, (1.97 - z) / 0.92));
      if (hop < 0 && ctx.input.actHit) { hop = z; res = z > 1.7 && z < 1.93 ? 'ok' : 'early'; return true; }
      if (z >= 1.97) { res = 'step'; return true; }
      return false;
    });
    ctx.hud.keys([]); S.P.fuse(null); stopL();
    if (res !== 'step') {
      // ぴょんとまたぐ（早すぎると、ちょうど敷居の上に着地）
      const z0 = player.pos.z, z1 = res === 'ok' ? 2.32 : 2.0;
      await ctx.tween(0.38, u => { player.pos.z = z0 + (z1 - z0) * u; player.pos.y = Math.sin(u * PI) * 0.09; });
      player.pos.y = 0;
    }
    player.s.speed = 0;
    const ok = res === 'ok';
    if (!ok) { ctx.sfx.play('creak', 1); }
    S.J(ok);
    if (ok) { partner.s.smile = 0.6; await S.say('partner', 'Smooth!', 'じょうず！', 1.0); }
    else { await S.say('partner', res === 'early' ? 'You landed right ON it!' : '(Creeeak…) You stepped on it!', res === 'early' ? 'ちょうど敷居の上に着地……' : '（ぎしっ）ふんじゃった……', 1.5); }
    return ok;
  },

  // ---- 座布団（えらぶ）----
  async cushion(ctx, S) {
    room(ctx, { player: 'front' });
    const { player, father, mother } = ctx.actors;
    ctx.shot([0.95, 1.2, 3.85], [-0.42, 0.3, 2.6], { fov: 48, cut: true });
    father.lookAt(player);
    await S.ready();
    const r = await S.pick([
      { at: V3(-0.36, 0.14, 2.92), label: { en: 'Sit on the cushion', ja: '座布団に座る' }, ok: false },
      { at: V3(-0.36, 0.98, 2.3), label: { en: 'Wait on the tatami', ja: '畳で待つ' }, ok: true },
    ]);
    S.J(r.ok, r.timeout && 'late');
    const go = () => ctx.tween(0.6, u => { player.pos.z = SEAT.playerFront[1] + (SEAT.player[1] - SEAT.playerFront[1]) * u; player.pos.y = CY * u + Math.sin(u * PI) * 0.03; });
    if (r.ok) { father.gesture('nod'); father.s.smile = 0.5; await S.say('father', 'Dōzo, dōzo. (Please, sit.)', 'どうぞ、どうぞ。', 1.4); await go(); }
    else { await go(); father.s.worry = 0.7; mother.gesture('tilt'); await S.say('father', '…I haven’t said “dōzo” yet.', '……まだ「どうぞ」と言っていないが。', 1.7); }
    return r.ok;
  },

  // ---- 手土産の向き（えらぶ）----
  async gift(ctx, S) {
    room(ctx); const k = K;
    const { player, father } = ctx.actors;
    const left = Math.random() < 0.5;
    const xs = left ? [-0.56, -0.16] : [-0.16, -0.56];
    k.giftA.visible = k.giftB.visible = true;
    k.giftA.position.set(xs[0], TY, 3.5); k.giftA.rotation.set(0, 0, 0);        // お父さんが読める向き
    k.giftB.position.set(xs[1], TY, 3.5); k.giftB.rotation.set(0, PI, 0);       // 自分が読める向き
    ctx.shot([0.2, 1.2, 3.0], [-0.36, 0.33, 3.55], { fov: 46, cut: true });
    await S.ready();
    const r = await S.pick([
      { at: V3(xs[0], TY + 0.2, 3.5), label: { en: 'Text faces Dad', ja: 'お父さんが読める向き' }, ok: true },
      { at: V3(xs[1], TY + 0.2, 3.5), label: { en: 'Text faces you', ja: '自分が読める向き' }, ok: false },
    ]);
    S.J(r.ok, r.timeout && 'late');
    const g = r.ok ? k.giftA : k.giftB, other = r.ok ? k.giftB : k.giftA;
    other.visible = false;
    const p0 = g.position.clone();
    player.reach('R', p0.clone().add(V3(0.08, 0.05, 0))); player.reach('L', p0.clone().add(V3(-0.08, 0.05, 0)));
    ctx.shot([-1.05, 1.0, 3.0], [-0.36, 0.55, 4.0], { fov: 44, speed: 4 });
    await ctx.tween(0.6, u => { g.position.set(p0.x + (-0.36 - p0.x) * u, TY, p0.z + 0.45 * u); });
    player.reach('R', null); player.reach('L', null);
    if (r.ok) { await S.say('player', 'Tsumaranai mono desu ga… (It’s just a little something.)', 'つまらないものですが……', 1.6); father.s.smile = 0.7; father.gesture('nod'); await S.say('father', 'Oh! Thank you.', 'おお、ありがとう。', 1.1); }
    else { father.gesture('sigh'); await S.say('father', '(Dad turns it around to read it…)', '（お父さんが、箱を回して読んだ……）', 1.4); ctx.sfx.play('set', 0.5); await ctx.tween(0.4, u => { g.rotation.y = PI * (1 - u); }); }
    return r.ok;
  },

  // ---- 注ぐ（えらぶ）----
  async pour(ctx, S) {
    room(ctx, { cups: true }); const k = K;
    const { player, father, mother } = ctx.actors;
    const cp = ctx.props.cup_player, cf = ctx.props.cup_father;
    for (const c of [cp, cf]) { c.level = 0.04; c.obj.userData.tea.visible = false; }
    k.pot.visible = true; k.pot.position.set(-0.62, TY, 3.45); k.pot.rotation.set(0, 0, 0);
    ctx.shot([-1.05, 1.3, 2.3], [-0.3, 0.45, 3.75], { fov: 46, cut: true });
    await S.ready();
    const r = await S.pick([
      { at: cp.pos.clone().add(V3(0, 0.17, 0)), label: { en: 'Fill your cup', ja: '自分の湯のみ' }, ok: false },
      { at: cf.pos.clone().add(V3(0, 0.17, 0)), label: { en: "Fill Dad's cup", ja: 'お父さんの湯のみ' }, ok: true },
    ]);
    S.J(r.ok, r.timeout && 'late');
    const pourInto = async (cup, who) => {
      const p0 = k.pot.position.clone(), to = cup.pos.clone().add(V3(-0.1, 0.13, 0));
      who.reach('R', p0.clone().add(V3(0, 0.08, 0)));
      await ctx.tween(0.45, u => { k.pot.position.lerpVectors(p0, to, u); who.reach('R', k.pot.position.clone().add(V3(0, 0.08, 0))); });
      ctx.sfx.play('spill', 0.35);
      const tea = cup.obj.userData.tea; tea.visible = true;
      await ctx.tween(0.6, u => { k.pot.rotation.z = -0.7 * Math.sin(Math.min(1, u * 1.4) * PI / 2); tea.position.y = 0.014 + 0.06 * u; });
      k.pot.rotation.z = 0; who.reach('R', null);
    };
    if (r.ok) {
      await pourInto(cf, player);
      father.s.smile = 0.7; await S.say('father', 'Oh, thanks. Here — let me get yours.', 'おお、すまんね。ほら、きみのも。', 1.6);
      k.pot.position.set(-0.36, TY, 3.88); await pourInto(cp, father);
    } else {
      await pourInto(cp, player);
      father.s.worry = 0.6; father.gesture('sigh'); mother.s.worry = 0.5;
      await S.say('mother', 'Ara… (Mom pours for Dad instead.)', 'あら……（お母さんがお父さんに注いだ）', 1.6);
    }
    return r.ok;
  },

  // ---- 乾杯（タイミング）----
  async kanpai(ctx, S) {
    room(ctx, { cups: true });
    const { player, father, mother, partner } = ctx.actors;
    const cp = ctx.props.cup_player, cf = ctx.props.cup_father;
    ctx.props.saucer_player.obj.visible = ctx.props.saucer_father.obj.visible = false;
    const fy = 0.66, F = V3(-0.31, fy, 3.82);
    cf.pos.copy(F); father.reach('R', F.clone().add(V3(0, 0.03, 0.04)));
    ctx.shot([-1.6, 0.95, 3.74], [-0.36, 0.72, 3.74], { fov: 50, cut: true });
    await S.ready();
    let t = 0, res = null; const w = 3.0 * S.sp, ph = rnd(0, PI * 2);
    ctx.hud.keys([['act', '@' + T(UI.tap)]]);
    await ctx.until(dt => {
      t += dt;
      const y = fy - 0.005 + 0.075 * Math.sin(t * w + ph);
      cp.pos.set(-0.41, y, 3.66); player.reach('R', cp.pos.clone().add(V3(0, 0.03, -0.04)));
      const low = y < fy - 0.025;
      window.__shosa.cue = { at: performance.now(), kind: 'timing', ok: low };
      S.P.fuse(1 - t / S.time(3.6));
      if (ctx.input.actHit && t > 0.2) { res = low ? 'ok' : 'high'; return true; }
      if (t >= S.time(3.6)) { res = 'late'; return true; }
      return false;
    });
    ctx.hud.keys([]); S.P.fuse(null);
    const ok = res === 'ok';
    if (res !== 'late') { const p0 = cp.pos.clone(); await ctx.tween(0.15, u => { cp.pos.z = p0.z + 0.1 * u; }); ctx.sfx.play('clink', 1); }
    S.J(ok, res === 'late' && 'late');
    if (ok) { for (const A of [father, mother, partner]) A.s.smile = 0.8; await S.say('father', 'Kanpai!', '乾杯！', 1.1); }
    else if (res === 'high') { father.s.worry = 0.5; await S.say('partner', '(Dad lowers his cup below yours… now it’s a limbo contest.)', '（お父さんが、さらに低くした……下げ合戦）', 1.8); }
    else { father.s.worry = 0.5; await S.say('father', '…Kanpai? Anyone?', '……乾杯、しないのか？', 1.4); }
    father.reach('R', null); player.reach('R', null);
    return ok;
  },

  // ---- お箸（3つからえらぶ）----
  async chopsticks(ctx, S) {
    room(ctx); const k = K;
    const { player, father, mother, partner } = ctx.actors;
    const order = shuffle(['rest', 'stand', 'cross']); const xs = [-0.64, -0.36, -0.08];
    order.forEach((kind, i) => { const g = k.rice[kind]; g.visible = true; g.position.set(xs[i], TY, 3.5); g.rotation.set(0, 0, 0); });
    ctx.shot([-0.36, 0.92, 2.92], [-0.36, 0.36, 3.58], { fov: 50, cut: true });
    await S.ready();
    const LBL = { rest: { en: 'On the rest', ja: '箸置きに置く' }, stand: { en: 'Standing in the rice', ja: 'ご飯に立てる' }, cross: { en: 'Crossed in an X', ja: 'バツに置く' } };
    const r = await S.pick(order.map((kind, i) => ({ at: V3(xs[i], TY + (kind === 'stand' ? 0.32 : 0.17), 3.5), label: LBL[kind], ok: kind === 'rest', kind })));
    S.J(r.ok, r.timeout && 'late');
    const kind = r.timeout ? null : order[r.i];
    for (const kd of order) if (kd !== kind) k.rice[kd].visible = false;
    if (r.ok) { await S.say('player', 'Itadakimasu!', 'いただきます！', 1.2); for (const A of [father, mother, partner]) A.s.smile = 0.7; await S.say('mother', 'Please, eat lots!', 'たくさん食べてね。', 1.2); }
    else if (kind === 'stand') {
      ctx.sfx.play('rin', 1);
      const base = k.rice.stand.position.clone().add(V3(0, 0.25, 0));
      const stop = ctx.every(dt => { const tt = performance.now() / 1000; k.smoke.forEach((s, i) => { s.visible = true; const u = (tt * 0.35 + i / k.smoke.length) % 1; s.position.set(base.x + Math.sin(u * 9 + i) * 0.02, base.y + u * 0.35, base.z); s.material.opacity = 0.45 * (1 - u); s.scale.setScalar(0.6 + u * 1.6); }); });
      ctx.onAbort(stop);
      for (const A of [father, mother, partner]) { A.gesture('lookdown', 2.2); A.s.worry = 0.4; }
      ctx.shot([-0.4, 1.0, 3.25], [-0.36, 0.85, 4.62], { fov: 40, speed: 4 });
      await S.say('father', '…Who died?', '……だれか亡くなったのか？', 1.6);
      stop(); k.smoke.forEach(s => s.visible = false);
    } else { father.s.worry = 0.6; father.gesture('shake'); await S.say('father', kind === 'cross' ? 'Crossed chopsticks… not a good look.' : '…Did you fall asleep?', kind === 'cross' ? 'バツの箸は、ちょっとな……' : '……寝てたのか？', 1.5); }
    return r.ok;
  },

  // ---- そばをすする（連打）----
  async slurp(ctx, S) {
    room(ctx); const k = K;
    const { player, father } = ctx.actors;
    k.soba.visible = true; k.soba.position.set(-0.36, TY, 3.42);
    k.noodles.visible = true;
    player.s.bow = 14;
    ctx.shot([-0.75, 0.84, 3.88], [-0.36, 0.62, 3.1], { fov: 46, cut: true });
    await S.ready();
    let t = 0, v = 0, res = null;
    const mouth = () => player.headPos().addScaledVector(player.forward(), 0.08).add(V3(0, -0.07, 0));
    const bowlTop = V3(-0.36, TY + 0.05, 3.42);
    ctx.hud.keys([['act', '@' + T(UI.tap)]]);
    await ctx.until(dt => {
      t += dt;
      if (ctx.input.actHit) { v += 0.105; ctx.sfx.play('slurp', 0.9); father.s.smile = Math.min(0.8, v); }
      v = Math.max(0, v - 0.16 * dt);
      // 麺：どんぶりから口へのびる
      const m = mouth(), d = m.clone().sub(bowlTop), len = d.length();
      k.noodles.position.copy(bowlTop); k.noodles.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize());
      k.noodles.scale.set(1, Math.max(0.02, len * (0.25 + 0.75 * Math.min(1, v))), 1);
      window.__shosa.cue = { at: performance.now(), kind: 'mash', v };
      S.P.fuse(1 - t / S.time(3.6));
      if (v >= 1) { res = 'ok'; return true; }
      if (t >= S.time(3.6)) { res = 'slow'; return true; }
      return false;
    });
    ctx.hud.keys([]); S.P.fuse(null);
    const ok = res === 'ok';
    if (ok) { k.noodles.visible = false; ctx.sfx.play('slurp', 1.2); }
    S.J(ok);
    if (ok) { father.s.smile = 0.9; father.gesture('nod'); await S.say('father', 'Good, right?! (ZURURU!)', 'うまいだろう！', 1.3); }
    else { father.s.worry = 0.7; father.s.smile = 0; await S.say('father', '…You don’t like soba?', '……そば、きらいかね？', 1.5); }
    player.s.bow = 0;
    return ok;
  },

  // ---- あいづち（タイミング・だましあり）----
  async nod(ctx, S) {
    room(ctx, { cups: true });
    const { player, father } = ctx.actors;
    ctx.shot([-0.62, 0.98, 3.18], [-0.36, 0.86, 4.62], { fov: 38, cut: true });
    father.lookAt(player);
    await S.ready();
    const SCRIPTS = [
      [{ en: 'When I first met my wife’s father…', ja: 'わたしが妻の父に会ったときはな……' }, { en: '…I was SO nervous…', ja: '……それはもう、緊張して……' }, { en: '…I sat on the wrong cushion.', ja: '……ちがう座布団に座ってしまった。' }],
      [{ en: 'Misaki was a very stubborn child.', ja: '美咲は、がんこな子でな。' }, { en: 'Once, she…', ja: 'あるとき……' }, { en: '…refused to eat anything but rice for a week.', ja: '……一週間、ご飯しか食べなかった。' }],
      [{ en: 'This house is fifty years old.', ja: 'この家は、建てて50年でな。' }, { en: 'And that threshold…', ja: 'その敷居は……' }, { en: '…has never been stepped on. Ever.', ja: '……一度もふまれたことがない。' }],
    ];
    const sc = SCRIPTS[Math.floor(Math.random() * SCRIPTS.length)];
    const k = 1 / S.sp;
    const plan = [[0, 0], [1.7 * k, 1], [3.2 * k, -1], [4.3 * k, 2], [6.2 * k, 9]];   // -1＝言いかけて止まる（だまし）、9＝話し終わり
    let t = 0, res = null, step = 0, open = -1;
    ctx.hud.keys([['act', '@Hai!']]);
    ctx.talking = 'father';
    await ctx.until(dt => {
      t += dt;
      while (step < plan.length && t >= plan[step][0]) {
        const what = plan[step][1];
        if (what >= 0 && what < 9) { ctx.talking = 'father'; ctx.hud.say(T(NAME.father), T(sc[what]), 3); }
        if (what === -1) { ctx.talking = null; father.lookAt(player); }   // だまし：黙ってこちらを見る
        if (what === 9) { ctx.talking = null; father.gesture('nod', 0.8); ctx.hud.say(T(NAME.father), L === 'ja' ? 'うん。' : '…Un. (Mm-hm.)', 2); ctx.sfx.play('tick', 0.6); open = t; }
        step++;
      }
      const win = open >= 0 && t - open < 1.6 / Math.sqrt(S.sp);
      window.__shosa.cue = { at: performance.now(), kind: 'timing', ok: win };
      if (ctx.input.actHit) { res = win ? 'ok' : 'cut'; return true; }
      if (open >= 0 && !win) { res = 'silent'; return true; }
      return false;
    });
    ctx.talking = null; ctx.hud.keys([]);
    const ok = res === 'ok';
    S.J(ok, res === 'silent' && 'late');
    if (ok) { player.gesture('nod', 0.8); await S.say('player', 'Hai!', 'はい！', 0.9); father.s.smile = 0.6; await S.say('father', 'You’re a good listener.', 'きみは聞き上手だな。', 1.2); }
    else if (res === 'cut') { father.s.worry = 0.7; father.gesture('flinch'); await S.say('father', '…I wasn’t finished.', '……まだ話の途中だ。', 1.4); }
    else { father.s.worry = 0.6; await S.say('father', '…Are you listening?', '……聞いてるかね？', 1.4); }
    return ok;
  },

  // ---- トイレのスリッパ（えらぶ）----
  async toilet(ctx, S) {
    room(ctx); const k = K;
    const { player, father, mother, partner } = ctx.actors;
    k.door.visible = true;
    ctx.place(player, 0.52, 0, 1.0, -PI / 2, 0);
    k.slipWC.visible = true; k.slipWC.position.set(0.52, 0, 1.0); k.slipWC.rotation.set(0, -PI / 2, 0);
    k.slipA.visible = true; k.slipA.position.set(0.26, 0, 1.34); k.slipA.rotation.set(0, -PI / 2, 0);
    ctx.shot([-0.6, 1.25, 0.15], [0.45, 0.72, 0.9], { fov: 58, cut: true });
    await S.ready();
    const r = await S.pick([
      { at: V3(0.54, 0.18, 0.82), label: { en: 'Keep these on', ja: 'このまま行く' }, ok: false },
      { at: V3(0.22, 0.16, 1.46), label: { en: 'Switch to the hall slippers', ja: '廊下のスリッパにはきかえる' }, ok: true },
    ]);
    S.J(r.ok, r.timeout && 'late');
    if (r.ok) {
      ctx.sfx.play('step', 0.6);
      await ctx.tween(0.5, u => { player.pos.x = 0.52 - 0.26 * u; player.pos.z = 1.0 + 0.34 * u; player.s.speed = 0.5; });
      player.s.speed = 0; k.slipA.position.set(player.pos.x, 0, player.pos.z);
      partner.s.smile = 0.6; await S.say('partner', 'Nice. You’ve done this before!', 'わかってるね！', 1.2);
    } else {
      // ピンクのスリッパのまま、お茶の間へ
      ctx.place(player, SEAT.player[0], CY, SEAT.player[1], 0, 1);
      k.slipWC.position.set(-0.36, 0.08, 2.58); k.slipWC.rotation.set(0, PI, 0);
      ctx.shot([0.1, 1.05, 3.5], [-0.36, 0.25, 2.7], { fov: 46, cut: true });
      for (const A of [father, mother, partner]) { A.lookAt(k.slipWC.position); A.s.worry = 0.5; }
      await ctx.wait(0.5);
      await S.say('father', '…Nice slippers.', '……いいスリッパだな。', 1.6);
    }
    return r.ok;
  },
};

// ================= 本体 =================
export async function runParty(ctx, api) {
  setLang(api.lang);
  ensureProps(ctx);
  const P = partyHud(); P.show(true);
  const state = window.__shosa.party = { score: 0, lives: 4, lap: 0, game: null, phase: 'intro', results: [] };
  P.lives(4); P.score(0); P.cue(null); P.fact(null); P.fuse(null); P.picks(null); P.deg('');
  ctx.onAbort(() => { P.show(false); P.picks(null); });

  const say = async (who, en, ja, sec) => { ctx.talking = who; ctx.hud.say(T(NAME[who]), L === 'ja' ? ja : en, sec + 0.4); await ctx.wait(sec); ctx.talking = null; };
  // 入り：玄関の前で、美咲さんのひとこと
  STEPS.A1.setup(ctx); hideAll(ctx); resetActors(ctx); socks(ctx, { player: false, partner: false });
  ctx.shot([0.75, 1.5, -1.2], [0.1, 1.15, -0.75], { fov: 46, cut: true });
  ctx.actors.partner.lookAt(ctx.actors.player); ctx.actors.partner.s.smile = 0.7;
  P.banner(T(UI.visit));
  await say('partner', 'My parents are a little old-fashioned. Just… follow the manners, okay?', 'うちの親、ちょっと古風なの。作法だけ、よろしくね。', 2.4);
  P.banner(null);

  let lives = 4, score = 0, lap = 0;
  while (lives > 0) {
    const order = lap === 0 ? GAMES : shuffle(GAMES);
    for (const g of order) {
      if (lives <= 0) break;
      state.game = g.id; state.phase = 'cue';
      const sp = 1 + lap * 0.28;
      let judged = null;
      const S = {
        P, sp,
        time: base => Math.max(base * 0.5, base / (1 + lap * 0.3)),
        say,
        ready: async () => {
          P.cue(T(g.cue), T(g.q)); ctx.sfx.play('whoosh', 0.8);
          await ctx.wait(lap === 0 ? 1.5 : 1.0);
          P.cueMini(); state.phase = 'play';
        },
        J: (ok, kind) => {
          if (judged !== null) return; judged = ok;
          if (ok) { score++; ctx.hud.stamp(T(UI.nice), 'best'); ctx.sfx.play('best', 0.9); }
          else { lives--; ctx.hud.stamp(T(kind === 'late' ? UI.late : UI.oops), 'bad'); ctx.sfx.play('boing', 0.9); ctx.rig.shake = 0.03; }
          P.lives(lives); P.score(score); state.score = score; state.lives = lives;
        },
        pick: opts => pick(ctx, P, opts, S.time(lap === 0 ? 5 : 4)),
      };
      resetActors(ctx);
      let ok = false;
      ok = await STAGE[g.id](ctx, S);
      if (judged === null) S.J(!!ok);
      P.cue(null); P.picks(null); P.fuse(null); P.deg('');
      state.results.push({ id: g.id, ok: judged });
      api.mark(g.id, judged);
      // 日本ではこうする（学び）。失敗のときは長めに
      state.phase = 'fact';
      P.fact(g);
      await waitOrTap(ctx, judged ? (lap === 0 ? 2.2 : 1.3) : 4.0, 0.7);
      P.fact(null);
    }
    if (lives <= 0) break;
    lap++; state.lap = lap;
    P.banner(T(UI.round(lap + 1))); ctx.sfx.play('chime', 0.8);
    await ctx.wait(1.6); P.banner(null);
  }
  state.phase = 'end';
  // 終わり：お父さんの判定
  room(ctx, { cups: true }); resetActors(ctx);
  ctx.shot([-0.5, 1.0, 3.2], [-0.36, 0.86, 4.62], { fov: 40, cut: true });
  ctx.actors.father.lookAt(ctx.actors.player);
  ctx.actors.father.s.smile = score >= 12 ? 0.8 : 0; ctx.actors.father.s.worry = score < 6 ? 0.6 : 0;
  await ctx.wait(0.6);
  P.show(false);
  return { score, lap, results: state.results };
}

// 選ぶ：3D の物の上に札を出す。札・物を押す、または 1〜3 キー
async function pick(ctx, P, opts, time) {
  // 画面で左から順に 1,2,3
  const sorted = opts.map((o, i) => ({ ...o, i, sx: proj(ctx, o.at).x })).sort((a, b) => a.sx - b.sx);
  const btns = P.picks(sorted.map(o => T(o.label)));
  let t = 0, res = null;
  const okKey = sorted.findIndex(o => o.ok) + 1;
  await ctx.until(dt => {
    t += dt;
    sorted.forEach((o, j) => {
      // 画面の外に出ないように（スマホの横長でも押せる）
      const p = proj(ctx, o.at), b = btns[j], hw = (b.offsetWidth || 160) / 2, h = b.offsetHeight || 40;
      b.style.left = Math.max(hw + 8, Math.min(innerWidth - hw - 8, p.x)) + 'px';
      b.style.top = Math.max(h + 64, Math.min(innerHeight - 34, p.y)) + 'px';
    });
    window.__shosa.cue = { at: performance.now(), kind: 'pick', ok: okKey, n: sorted.length };
    P.fuse(1 - t / time);
    let k = ctx.input.choice() || P.tapIdx;
    if (!k && ctx.input.mouse.leftPressed) {
      // 物そのものを押した：いちばん近い札
      let best = 0, bd = 150;
      sorted.forEach((o, j) => { const p = proj(ctx, o.at); const d = Math.hypot(p.x - ctx.input.mouse.x, p.y - ctx.input.mouse.y); if (d < bd) { bd = d; best = j + 1; } });
      k = best;
    }
    if (k >= 1 && k <= sorted.length && t > 0.15) { const o = sorted[k - 1]; res = { i: o.i, ok: !!o.ok, j: k - 1 }; return true; }
    if (t >= time) { res = { i: -1, ok: false, timeout: true }; return true; }
    return false;
  });
  btns.forEach((b, j) => b.classList.add(j === res.j ? (res.ok ? 'ok' : 'ng') : 'off'));
  P.fuse(null);
  await ctx.wait(0.35);
  P.picks(null);
  return res;
}
async function waitOrTap(ctx, sec, minSec) {
  let t = 0;
  await ctx.until(dt => { t += dt; return t >= sec || (t > minSec && (ctx.input.actHit || ctx.input.hit('enter'))); });
}
