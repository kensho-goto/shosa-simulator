// 玄関（試作 v2）：答えを見せない。家族の反応から、自分で作法に気づく。
//  ・目的だけははっきり見せる（お父さんの待つ和室まで、いい印象で上がる）。線・数字・正解の言葉は出さない。
//  ・ボタンは「できること」だけ（お辞儀・話す・上がる・向きを変える・持ち物・渡す・しゃがむ・歩く・一歩・スリッパ）。
//    ボタンの名前から答えが読めないようにする（ふざけた選択肢・答えの書いてある選択肢を置かない）。
//  ・訪問 1〜5：同じ玄関でも、日ごとに条件がちがう（手本なし・手土産・はだし・総しあげ）。合格するまで同じ訪問をくり返す。
//    くり返すたびに、お母さんの間・美咲さんの靴の位置・言葉の並びが少し変わる（覚えた順番だけでは通らない）。
//  ・「がまん」が4つ切れると、お父さんに追い返される（その日はそこで終わり）。
//  ・まちがえると、その人が大げさに叫ぶ（反応）。反応は図鑑に集まる。見ていない反応は「？」のまま。
//    同じ反応は言い回しが変わり、2回目からは短い。押すと飛ばせる。
//  ・作法は「よく言われる一例」。家や地域で違う。家族の台詞はゲームのための作り話。
import * as THREE from 'three';
import { ROOM, GENKAN } from './env.js';
import { STEPS } from './sceneA.js';
import { T, setLang, ensureProps, hideAll, socks, resetActors } from './party.js';
import { makeBag } from './props.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const PI = Math.PI, G = GENKAN.y, CY = 0.07;
const yawErr = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const J = (en, ja) => ({ en, ja });
const rnd = (a, b) => a + Math.random() * (b - a);
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const GAMAN = 4;          // がまん（4つ切れたら追い返される）

// ================= 気づける作法 =================
export const RULES = [
  { id: 'bowDepth', name: J('Bow depth', 'お辞儀の深さ'),
    why: J('For a first visit, bow about 30°. A small nod (15°) feels casual; deeper than 45° is the shape of an apology.', 'はじめての家のあいさつは30度くらい。15度は軽い会釈、45度より深いと「おわび」の形になる。') },
  { id: 'bowLift', name: J('When to come up', '頭を上げるタイミング'),
    why: J('Bow together and come up about when they do. If you stay down, they can’t lift their head either.', '相手と一緒に下げ、同じくらいで上げる。下げたままだと、相手も頭を上げられない。') },
  { id: 'shortHello', name: J('Short hello, with your name', '玄関では短く、名前を言う'),
    why: J('At the door, just “Nice to meet you, I’m ___.” Say your name. The proper greeting comes later, seated in the room.', '玄関では「はじめまして、〇〇と申します」と短く、名前を言う。ちゃんとしたあいさつは、部屋に通されて座ってから。') },
  { id: 'waitDozo', name: J('Wait for “dōzo”', '「どうぞ」を待って上がる'),
    why: J('Step up only after they say “Dōzo, agatte” (please come in). Say “Ojama shimasu” as you do.', '家の人に「どうぞ、上がって」と言われてから上がる。そのとき「お邪魔します」。') },
  { id: 'faceFront', name: J('Step up facing forward', '前を向いて上がる'),
    why: J('Stepping up backwards puts your back (and bottom) to the person welcoming you. Face forward, then kneel and turn your shoes.', 'うしろ向きで上がると、出迎えた人にお尻を向けてしまう。前を向いて上がり、あとでひざをついて靴を直す。') },
  { id: 'shoes', name: J('Shoes: toes out, to the side', '靴は、つま先を外へ・はしに'),
    why: J('Kneel, turn your shoes so the toes face the door, and move them to the side. The middle is where people walk.', 'ひざをついて、靴のつま先を戸へ向け、はしに寄せる。真ん中は人が通る道。') },
  { id: 'shikii', name: J('Don’t step on the threshold', '敷居をふまない'),
    why: J('Step over the wooden threshold (shikii) into the room. It was seen as the family’s border, and stepping wears it. Same for tatami edges.', '部屋の入口の木（敷居）は、ふまずにまたぐ。家の境とされ、ふむと傷む。畳のふちも同じ。') },
  { id: 'slippers', name: J('Slippers off before tatami', 'スリッパは畳の前でぬぐ'),
    why: J('Slippers are for the hallway. Take them off and enter the tatami room in socks.', 'スリッパは廊下まで。畳の部屋には、ぬいで靴下で入る。') },
  { id: 'gift', name: J('When to hand over a gift', '手土産をわたす時'),
    why: J('Usually you hand a gift over in the room, after the proper greeting. Cold or fresh things (like ice cream) are the exception: hand them over at the door — “It’s cold, so…” — so they can go in the freezer.', 'ふつうは部屋に通され、ちゃんとあいさつしてから渡す。アイスや生ものなど冷やすものだけは、玄関で「冷たいものなので」と先に渡す。') },
  { id: 'socks', name: J('No bare feet indoors', 'はだしで上がらない'),
    why: J('Going barefoot into someone’s home is seen as unclean. On a sandal day, bring socks and put them on at the door before you step up.', 'よその家に、はだしで上がるのは失礼とされる。サンダルの日は靴下を持って行き、上がる前に玄関ではく。') },
];
const BASE = ['bowDepth', 'bowLift', 'shortHello', 'waitDozo', 'faceFront', 'shoes', 'shikii', 'slippers'];

// ================= 訪問（日ごとの条件） =================
export const VISITS = [
  { n: 1, name: J('First visit', 'はじめての訪問'), note: J('Misaki is with you. Watch her.', '美咲さんと一緒。美咲さんをよく見て。'), demo: true },
  { n: 2, name: J('Nobody to copy', '美咲さんは先に中へ'), note: J('Misaki went in ahead. This time, you’re on your own.', '美咲さんは先に家の中。今日はひとりで。'), demo: false },
  { n: 3, name: J('A gift in hand', '手土産を持って'), note: null, demo: true, gift: true },
  { n: 4, name: J('Summer sandals', '夏・はだしにサンダル'), note: J('A hot day. You came barefoot in sandals.', '暑い日。はだしにサンダルで来た。'), demo: true, bare: true },
  { n: 5, name: J('All at once', '総しあげ'), note: null, demo: false, gift: true, bare: true },
];
export const VISIT_FREE = { n: 6, name: J('Any day', 'おまかせの日'), note: null, free: true };
export const visitRules = v => [...BASE, ...(v.gift ? ['gift'] : []), ...(v.bare ? ['socks'] : [])];

// 失敗したときの大きな叫び（同じ反応は、くり返すたびに言い回しが変わる）
export const SHOUT = {
  shallow: { who: 'mother', rule: 'bowDepth', v: [J('THAT’S IT?!', 'かるっ！！'), J('JUST A NOD?!', '会釈ーっ！？')] },
  deep: { who: 'mother', rule: 'bowDepth', v: [J('WHAT DID YOU DO?!', '謝りに来たの！？'), J('TOO DEEP!!', '深すぎーっ！！')] },
  bonk: { who: 'mother', rule: 'bowDepth', v: [J('OWWW!!', 'いったーい！！'), J('BONK!!', 'ごっつーん！！')] },
  noBow: { who: 'mother', rule: 'bowDepth', v: [J('NO BOW?!', 'お辞儀はーっ！？'), J('JUST WALKED IN?!', 'すっと入ったーっ！！')] },
  stuck: { who: 'mother', rule: 'bowLift', v: [J('LIFT YOUR HEAD!', '顔を上げなさーい！'), J('HOW LONG?!', 'いつまでーっ！？')] },
  pingpong: { who: 'mother', rule: 'bowLift', v: [J('IT NEVER ENDS!', '終わらなーい！'), J('AGAIN?!', 'まだ下げるのーっ！？')] },
  long: { who: 'mother', rule: 'shortHello', v: [J('TOO LONG! IT’S COLD!', '長ーい！ 寒ーい！'), J('SAVE IT FOR THE ROOM!', 'それ部屋でーっ！！')] },
  noName: { who: 'mother', rule: 'shortHello', v: [J('SAY YOUR NAME!', '名乗りなさーい！'), J('WHO ARE YOU?!', 'だれーっ！？')] },
  noDozo: { who: 'mother', rule: 'waitDozo', v: [J('I DIDN’T SAY DŌZO!', '「どうぞ」って言ってなーい！'), J('NOT YET!!', 'まだーっ！！')] },
  back: { who: 'mother', rule: 'faceFront', v: [J('YOUR BUTT!!', 'お尻ーーっ！！'), J('YOUR BACK!!', '背中ーーっ！！')] },
  shoesLeft: { who: 'mother', rule: 'shoes', v: [J('YOUR SHOES!!', '靴ーーっ！！'), J('JUST LEFT THEM?!', 'ぬぎっぱなしーっ！！')] },
  shoesIn: { who: 'mother', rule: 'shoes', v: [J('BACKWARDS!!', '逆ーーっ！！'), J('POINTING INSIDE?!', '家に向いてるーっ！！')] },
  shoesMid: { who: 'mother', rule: 'shoes', v: [J('NOT THE MIDDLE!', '真ん中ーっ！'), J('I CAN’T GET BY!', '通れなーい！！')] },
  shoesSide: { who: 'mother', rule: 'shoes', v: [J('SIDEWAYS?!', '横ーっ！？'), J('WHAT ANGLE IS THAT?!', 'なにその向きーっ！？')] },
  shikii: { who: 'father', rule: 'shikii', v: [J('DON’T STEP ON THE SHIKII!!', '敷居をふむなーっ！！'), J('CREEEAK!!', 'ぎしっ！！')] },
  slippers: { who: 'father', rule: 'slippers', v: [J('SLIPPERS!!!', 'スリッパーーーっ！！'), J('MY TATAMI!!', '畳ーーっ！！')] },
  giftEarly: { who: 'mother', rule: 'gift', v: [J('TOO EARLY!!', 'まだ早ーい！！'), J('AT THE DOOR?!', '玄関でーっ！？')] },
  melt: { who: 'mother', rule: 'gift', v: [J('IT’S MELTING!!', 'とけるーーっ！！'), J('THE ICE CREAM!!', 'アイスーーっ！！')] },
  bare: { who: 'mother', rule: 'socks', v: [J('BARE FEET?!', 'はだしーーっ！！'), J('YOUR FEET!!', '足ーーっ！！')] },
  phone: { who: 'mother', rule: null, v: [J('YOUR PHONE?!', 'スマホーーっ！！'), J('RIGHT NOW?!', 'いま見るーっ！？')],
    why: J('Looking at your phone while someone is greeting you feels like you’re ignoring them.', 'あいさつされている時にスマホを見ると、相手を無視しているように見える。') },
  kaere: { who: 'father', rule: null, v: [J('GO HOME!!', '帰りなさーーい！！'), J('THAT’S ENOUGH!!', 'もういい、帰りなさーい！！')],
    why: J('When all four “patience” marks are gone, you get sent home.', '「がまん」が4つ切れると、追い返される。') },
  joy: { who: 'father', rule: null, joy: true, v: [J('…NOT BAD AT ALL!', '……やるじゃないか！'), J('…WELL DONE!', '……見事だ！')],
    why: J('Only when you get every manner of the day right.', 'その日の作法を全部できた時だけ。') },
};
export const SHOUT_KEYS = Object.keys(SHOUT);
const NAME = { father: J('Dad', 'お父さん'), mother: J('Mom', 'お母さん'), partner: J('Misaki', '美咲'), player: J('You', 'あなた') };
const UI = {
  goal: J('GOAL: Get to the room where Dad is waiting — and make a good impression.', '目的：お父さんの待つ和室まで、いい印象で上がる'),
  visit: v => J(`VISIT ${v.n}`, `訪問${v.n}`),
  day: (v, n) => J(`${v.free ? 'Any day' : 'Visit ' + v.n} · Day ${n}`, `${v.free ? 'おまかせ' : '訪問' + v.n}・${n}日目`),
  dayOnly: n => J(`Day ${n}`, `${n}日目`),
  loop: J('(…Somehow, it’s this morning again. Same door.)', '（……なぜか、またこの日の玄関に立っている）'),
  giftNote: t => t === 'ice' ? J('Today’s gift: ice cream.', '今日の手土産：アイスクリーム') : J('Today’s gift: yōkan (sweet bean jelly).', '今日の手土産：ようかん'),
  start: J('START', 'スタート'), startHint: J('click or press Space', 'クリック／スペースキー'),
  bow: J('Bow', 'お辞儀'), talk: J('Talk', '話す'), up: J('Step up', '上がる'), turn: J('Turn around', '向きを変える'),
  items: J('Your things', '持ち物'), give: J('Hand over', '渡す'), back: J('Never mind', 'やめる'),
  gName: J('“Nice to meet you. I’m Takahashi.”', '「はじめまして。高橋と申します」'),
  gDomo: J('“Oh, hi — nice to meet you.”', '「どうも、はじめまして」'),
  gLong: J('“Thank you for inviting me today. My name is…” (the full greeting)', '「本日はお招きいただき……」（ていねいなあいさつ）'),
  gOjama: J('“Ojama shimasu.” (Sorry to intrude.)', '「おじゃまします」'),
  iSocks: J('Socks', '靴下'), iHanky: J('Handkerchief', 'ハンカチ'), iPhone: J('Phone', 'スマホ'),
  kneel: J('Kneel down', 'しゃがむ'), goIn: J('Go inside', '奥へ進む'),
  rotL: J('Turn', '回す'), rotR: J('Turn', '回す'), movL: J('Move', '動かす'), movR: J('Move', '動かす'), put: J('Put down', '置く'),
  walk: J('Walk', '歩く'), step1: J('One step', '一歩'), slip: J('Slippers', 'スリッパ'),
  newShout: J('NEW! Added to the reaction book', 'NEW！ 反応図鑑に追加'),
};

// ================= 手土産の袋（名前が両面に書いてある） =================
let BAGS = null;
function makeBags(ctx) {
  if (BAGS) return BAGS;
  const mk = (type) => {
    const g = makeBag();
    if (type === 'ice') g.traverse(o => { if (o.isMesh && o.material && o.material.color && o.geometry.type === 'PlaneGeometry') { o.material = o.material.clone(); o.material.color.set('#4d9be0'); } });
    const cv = document.createElement('canvas'); cv.width = 320; cv.height = 256; const c = cv.getContext('2d');
    c.fillStyle = type === 'ice' ? '#eaf6ff' : '#f6ecd8'; c.fillRect(0, 0, 320, 256);
    c.fillStyle = type === 'ice' ? '#1f6fb8' : '#6b3a1a'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '900 86px "Hiragino Maru Gothic ProN","M PLUS Rounded 1c",sans-serif';
    c.fillText(type === 'ice' ? 'アイス' : 'ようかん', 160, 100);
    c.font = '800 54px sans-serif'; c.fillText(type === 'ice' ? '❄ ICE ❄' : '羊羹', 160, 190);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    for (const s of [1, -1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.19), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); m.position.set(0, 0.15, s * 0.0615); if (s < 0) m.rotation.y = PI; g.add(m); }
    ctx.R.scene.add(g); g.visible = false; return g;
  };
  BAGS = { ice: mk('ice'), sweets: mk('sweets') };
  return BAGS;
}

// ================= 画面（目的・日・がまん・頭の上の記号・できること） =================
function gkHud(ctx) {
  const root = document.getElementById('gk');
  const q = s => root.querySelector(s);
  const H = {
    held: new Set(), tapped: null, list: [],
    show(on) { root.hidden = !on; document.body.classList.toggle('genkan', on); },
    goal(text) { q('.gk-goal').textContent = text || ''; },
    day(text) { q('.gk-day').textContent = text || ''; },
    gaman(left, hit) {
      const el = q('.gk-gaman'); if (!el) return;
      el.innerHTML = `<small>${esc(T(J('patience', 'がまん')))}</small>` + Array.from({ length: GAMAN }, (_, i) => `<i class="${i < left ? '' : 'x'}${hit && i === left ? ' hit' : ''}">♨</i>`).join('');
    },
    // はじめの画面：訪問・日・目的・今日の条件・スタート。押すまで始まらない
    async start(ctx, big, sub, goal, note, label, hint) {
      const el = q('.gk-start');
      el.innerHTML = `<p class="d">${esc(big)}</p><p class="sub">${esc(sub)}</p><p class="g">${esc(goal)}</p>${note ? `<p class="n">${esc(note)}</p>` : ''}<p class="s"><b>${esc(label)}</b></p><p class="h">${esc(hint)}</p>`;
      el.hidden = false; document.body.classList.add('gk-wait');
      let go = false;
      const fire = e => { if (e.type === 'keydown' && (![' ', 'Enter'].includes(e.key) || e.repeat)) return; if (e.type === 'keydown') e.preventDefault(); go = true; };
      el.addEventListener('pointerdown', fire); addEventListener('keydown', fire);
      const off = () => { el.removeEventListener('pointerdown', fire); removeEventListener('keydown', fire); el.hidden = true; document.body.classList.remove('gk-wait'); };
      ctx.onAbort(off);
      window.__shosa.gk.waitStart = true;
      try { await ctx.until(() => go); } finally { off(); window.__shosa.gk.waitStart = false; }
      ctx.input.down.delete(' '); ctx.input.pressed.delete(' ');
      ctx.sfx.play('kira', 0.6);
    },
    // できること（ボタン）。hold は押している間。key はキーボード
    verbs(list) {
      const box = q('.gk-verbs'); box.innerHTML = ''; H.held.clear(); H.tapped = null; H.list = list || [];
      window.__shosa.gk && (window.__shosa.gk.verbs = H.list.map(v => v.id));
      for (const v of H.list) {
        const b = document.createElement('button'); b.className = 'vb' + (v.hold ? ' hold' : '');
        const kn = v.key === ' ' ? 'Space' : v.key.toUpperCase();
        b.innerHTML = `<kbd>${kn}</kbd>${v.icon ? `<i>${v.icon}</i>` : ''}${esc(T(v.label))}`;
        b.dataset.id = v.id;
        b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); try { b.setPointerCapture(e.pointerId); } catch (_) { /* */ } b.classList.add('on'); if (v.hold) H.held.add(v.id); else H.tapped = v.id; });
        const up = () => { b.classList.remove('on'); H.held.delete(v.id); };
        b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('contextmenu', e => e.preventDefault());
        box.appendChild(b);
      }
    },
    isHeld(id) { const v = H.list.find(x => x.id === id); return !!v && (H.held.has(id) || ctx.input.key(v.key)); },
    takeTap() {
      let id = H.tapped; H.tapped = null;
      if (document.body.classList.contains('gk-react')) return null;
      if (!id) for (const v of H.list) if (!v.hold && ctx.input.hit(v.key)) { id = v.id; break; }
      return id;
    },
    // 頭の上の記号（マンガの記号）：! ? … ♪ 💦
    mark(actor, sym, sec = 1.8) {
      const el = document.createElement('span'); el.className = 'gk-mk'; el.textContent = sym;
      q('.gk-marks').appendChild(el);
      let t = 0;
      const stop = ctx.every(dt => {
        t += dt;
        const p = actor.headPos().add(V3(0, 0.3, 0)).project(ctx.R.camera);
        el.style.left = ((p.x + 1) / 2 * innerWidth) + 'px'; el.style.top = ((1 - p.y) / 2 * innerHeight) + 'px';
        el.style.opacity = p.z < 1 ? Math.min(1, (sec - t) * 3) : 0;
        if (t >= sec) { stop(); el.remove(); }
      });
      ctx.onAbort(() => el.remove());
    },
  };
  return H;
}

class SentOff extends Error {}

// ================= 本体（1日ぶん） =================
//  api: { lang, day, visit, seen: {反応: 回数} }
export async function runGenkan(ctx, api) {
  setLang(api.lang); const L = api.lang === 'ja' ? 'ja' : 'en';
  const K = ensureProps(ctx);
  const H = gkHud(ctx); H.show(true);
  const day = api.day || 1;
  // 今日の条件（おまかせの日は、毎回くじ）
  let V = api.visit && api.visit.n ? api.visit : VISITS[0];
  if (V.free) V = { ...VISIT_FREE, demo: Math.random() < 0.5, gift: Math.random() < 0.6, bare: Math.random() < 0.5 };
  const RIDS = visitRules(V);
  const vary = day > 1 || V.n > 1;                                    // 2回目からは、細かいところが毎回ちがう
  const giftType = V.gift ? (Math.random() < 0.5 ? 'ice' : 'sweets') : null;
  const pSide = vary && Math.random() < 0.5 ? -1 : 1;                 // 美咲さんが靴を寄せる側（+1＝靴箱の側）
  const seen = { ...(api.seen || {}) }, newSeen = [];
  const st = window.__shosa.gk = { day, visit: V.n, phase: 'intro', verbs: [], rec: {}, gift: giftType, bare: !!V.bare, demo: !!V.demo, pSide, gaman: GAMAN };
  ctx.onAbort(() => { H.show(false); H.verbs(null); });
  const A = ctx.actors, { player, partner, mother, father } = A;
  const { shoeL, shoeR, pshoeL, pshoeR } = ctx.props;
  const rec = {}, bonus = [];
  let gaman = GAMAN, sentOff = false;
  H.gaman(gaman);
  const record = (id, ok, who, en, ja, shout) => {
    if (rec[id] || sentOff || !RIDS.includes(id)) return; rec[id] = { ok, who, voice: J(en, ja) }; st.rec = rec;
    if (!ok) { if (shout) react(who, shout); loseGaman(); }
    if (ok && !queued) { const a = A[who]; a.s.smile = Math.max(a.s.smile, 0.7); a.gesture('nod', 0.9); H.mark(a, '♪', 1.3); ctx.sfx.play('good', 0.7); }
  };
  const loseGaman = () => {
    if (sentOff) return;
    gaman = Math.max(0, gaman - 1); st.gaman = gaman; H.gaman(gaman, true);
    if (gaman === 0) { sentOff = true; st.sentOff = true; react('father', 'kaere', false, true); }
  };
  const chk = () => { if (sentOff) throw new SentOff(); };
  const U = f => ctx.until(dt => sentOff || f(dt));

  // ---- 大きな反応：その人の顔のアップ → まっ赤 → 頭がふくらむ → 集中線と叫び → 湯気 ----
  let reactQ = Promise.resolve(), reacting = false, skip = false;
  const shoutEl = document.querySelector('#gk .gk-shout'), newEl = document.querySelector('#gk .gk-new');
  const onSkip = e => { if (!reacting) return; if (e.type === 'keydown' && (e.repeat || ![' ', 'Enter'].includes(e.key))) return; if (e.target && e.target.closest && e.target.closest('#pauseBtn')) return; skip = true; };
  addEventListener('pointerdown', onSkip, true); addEventListener('keydown', onSkip, true);
  ctx.onAbort(() => { removeEventListener('pointerdown', onSkip, true); removeEventListener('keydown', onSkip, true); });
  // カメラの向きを選ぶ：壁・戸・靴箱・人でさえぎられない向きを、斜めの順にためす
  const ray = new THREE.Raycaster(), roots = new Set(Object.values(A).map(a => a.root));
  const blocker = o => { if (!o.isMesh || o.isSkinnedMesh || o.isSprite || !o.visible) return false; for (let q = o; q; q = q.parent) { if (roots.has(q)) return false; if (!q.visible) return false; } return true; };
  const clear = (from, to) => { const d = to.clone().sub(from), Ln = d.length(); ray.set(from, d.normalize()); ray.far = Ln + 0.05; return !ray.intersectObjects(ctx.R.scene.children, true).some(h => blocker(h.object) && h.distance > 0.12); };
  const others = actor => Object.values(A).filter(a => a !== actor && a.root.visible);
  const camDir = (actor, head, f0, right, sg) => {
    const tries = sg ? [0.55, 0.3, 0.8, 0, -0.3, -0.55] : [0.55, -0.55, 0.3, -0.3, 0, 0.8, -0.8];
    for (const a of tries) {
      const f = f0.clone().multiplyScalar(Math.cos(a)).addScaledVector(right, -(sg || 1) * Math.sin(a));
      const near = head.clone().addScaledVector(f, 1.25).add(V3(0, 0.12, 0)), far = head.clone().addScaledVector(f, 1.7).add(V3(0, 0.16, 0));
      const hid = others(actor).some(o => { const hp = o.headPos(), d = near.clone().sub(head), t = Math.max(0, Math.min(1, hp.clone().sub(head).dot(d) / d.lengthSq())); return head.clone().addScaledVector(d, t).distanceTo(hp) < 0.22 && t > 0.08; });
      if (!hid && clear(head, near) && clear(head, far)) return f;
    }
    return f0.clone();
  };
  const bigReact = async (actor, key) => {
    const S = SHOUT[key]; if (!actor || !actor.cartoon || !S) return;
    const joy = !!S.joy, n = seen[key] || 0, first = !n, again = (st.shown = st.shown || {})[key];
    seen[key] = n + 1; st.shown[key] = (st.shown[key] || 0) + 1; if (first) newSeen.push(key);
    const text = S.v[n % S.v.length];
    const short = !!again && key !== 'kaere';                       // 同じ日に2回目なら短く
    const DUR = short ? 1.0 : 1.75, DEC = DUR - 0.3, PEAK = short ? 1.45 : 1.75;
    reacting = true; skip = false; st.reacting = true; document.body.classList.add('gk-react');
    const rig = ctx.rig, prev = { pos: rig.goalPos.clone(), look: rig.goalLook.clone(), fov: rig.goalFov, follow: rig.follow, speed: rig.speed };
    const head = actor.headPos(), f0 = V3(Math.sin(actor.yaw), 0, Math.cos(actor.yaw));
    const right = V3(f0.z, 0, -f0.x), toP = player.pos.clone().sub(actor.pos), sg = actor === player ? 0 : Math.sign(toP.dot(right)) || 1;
    const f = camDir(actor, head, f0, right, sg);
    const look0 = actor.s.look, lookW0 = actor.s.lookW; actor.lookAt(V3(head.x + f.x, head.y, head.z + f.z), 1);
    const lk = head.clone().add(V3(0, 0.06, 0));
    ctx.shot(head.clone().addScaledVector(f, 1.7).add(V3(0, 0.16, 0)).toArray(), lk.toArray(), { fov: 40, cut: true });
    rig.shot(head.clone().addScaledVector(f, 1.25).add(V3(0, 0.12, 0)).toArray(), lk.toArray(), { fov: 38, speed: 9 });
    const Gh = actor.cartoon.G, s0 = Gh.scale.clone(), skin = Gh.children[0].material, c0 = skin.color.clone(), red = new THREE.Color(joy ? '#ffb7a4' : '#ff3a26');
    ctx.sfx.play(joy ? 'kira' : 'ban', 1); if (!joy) setTimeout(() => ctx.sfx.play('boing', 0.7), 120);
    actor.gesture(joy ? 'nod' : 'shake', 1.3); actor.s.worry = 0; actor.s.anger = joy ? 0 : 1; actor.s.smile = joy ? 1 : 0; const tk0 = ctx.talking; ctx.talking = actor.name;
    shoutEl.className = 'gk-shout' + (joy ? ' joy' : ''); void shoutEl.offsetWidth;
    shoutEl.innerHTML = `<b>${esc(T(text))}</b>`; shoutEl.className = 'gk-shout show' + (joy ? ' joy' : '') + (key === 'kaere' ? ' big' : '');
    if (first && newEl) { newEl.textContent = T(UI.newShout); newEl.className = 'gk-new'; void newEl.offsetWidth; newEl.className = 'gk-new show'; }
    const puffs = joy ? [] : K.smoke.slice(0, 6);
    puffs.forEach((p, i) => { p.visible = true; p.userData.t = -i * 0.12; p.material.opacity = 0; p.material.toneMapped = false; });
    let t = 0;
    await ctx.until(dt => {
      t += dt; if (skip && t > 0.35 && t < DEC) t = DEC;
      const u = Math.min(1, t / 0.18), pop = u < 1 ? 1 + (PEAK - 1) * Math.sin(u * PI / 2) : PEAK + Math.sin(t * 22) * 0.05 * Math.max(0, 1 - t);
      Gh.scale.copy(s0).multiplyScalar(t < DEC ? pop : 1 + (PEAK - 1) * Math.max(0, 1 - (t - DEC) / 0.25));
      skin.color.copy(c0).lerp(red, Math.min(1, t / 0.25) * (t < DEC ? 1 : Math.max(0, 1 - (t - DEC) / 0.25)));
      if (!joy) rig.shake = Math.max(rig.shake, t < 0.5 ? 0.045 : 0.01);
      const hp = actor.headPos();
      puffs.forEach((p, i) => { p.userData.t += dt; const qq = p.userData.t; if (qq < 0) return; p.position.set(hp.x + (i % 2 ? 0.1 : -0.1) + Math.sin(qq * 5 + i) * 0.03, hp.y + 0.16 + qq * 0.5, hp.z); p.scale.setScalar(2.6 + qq * 4.5); p.material.opacity = Math.max(0, 0.75 - qq * 0.6); });
      return t >= DUR;
    });
    Gh.scale.copy(s0); skin.color.copy(c0); puffs.forEach(p => { p.visible = false; });
    shoutEl.className = 'gk-shout'; shoutEl.innerHTML = ''; if (newEl) newEl.className = 'gk-new';
    actor.lookAt(look0, lookW0); actor.s.anger = 0; actor.s.worry = joy ? 0 : 0.4; actor.s.smile = joy ? 0.6 : 0; if (ctx.talking === actor.name) ctx.talking = tk0 || null;
    if (prev.follow) { rig.follow = prev.follow; rig.speed = prev.speed; rig.goalFov = prev.fov; }
    else rig.shot(prev.pos.toArray(), prev.look.toArray(), { fov: prev.fov, cut: true });
    document.body.classList.remove('gk-react'); reacting = false; skip = false; st.reacting = false;
  };
  let queued = 0;
  const react = (who, key, _j, force) => { if (sentOff && !force) return reactQ; queued++; reactQ = reactQ.then(() => bigReact(A[who], key)).finally(() => { queued--; }); return reactQ; };
  ctx.onAbort(() => { document.body.classList.remove('gk-react'); if (shoutEl) shoutEl.innerHTML = ''; });
  const say = (who, en, ja, sec = 2.2) => { ctx.hud.say(T(NAME[who]), L === 'ja' ? ja : en, sec + 0.3); ctx.talking = who; };
  const talk = async (who, en, ja, sec = 2.2) => { say(who, en, ja, sec); await ctx.wait(sec); if (ctx.talking === who) ctx.talking = null; };
  const aside = (en, ja, sec = 2.2) => ctx.hud.aside(L === 'ja' ? ja : en, sec);
  const result = (extra = {}) => {
    const ok = RIDS.filter(id => rec[id] && rec[id].ok).length;
    const miss = RIDS.length - ok;
    return { day, visit: V, rules: RIDS, rec, bonus, ok, total: RIDS.length, miss, sentOff, pass: !sentOff && miss <= 1, seen, newSeen, giftType, ...extra };
  };

  // ---------- 舞台：玄関 ----------
  STEPS.A1.setup(ctx); hideAll(ctx); resetActors(ctx);
  const bags = makeBags(ctx); bags.ice.visible = bags.sweets.visible = false;
  socks(ctx, { player: false, partner: false });
  ctx.place(player, 0.04, G, -0.42, 0, 0);
  ctx.place(partner, 0.4, G, -0.66, 0, 0);
  partner.root.visible = !!V.demo;
  ctx.onAbort(() => { partner.root.visible = true; });
  ctx.place(mother, -0.28, 0, 0.45, PI, 0);
  ctx.place(father, -0.36, CY, 4.62, PI, 1);
  ctx.shot([-0.8, 1.62, -1.45], [-0.18, 1.08, 0.4], { fov: 50, cut: true });
  // 手土産：右手にさげる
  const bag = giftType ? bags[giftType] : null;
  let bagHeld = !!bag;
  const stopBag = ctx.every(() => { if (!bag || !bagHeld) return; const h = player.handPos('R'); bag.position.set(h.x, h.y - 0.3, h.z); bag.rotation.set(0, player.yaw + PI / 2, 0); bag.visible = true; });
  ctx.onAbort(() => { if (bag) bag.visible = false; });
  H.goal(T(UI.goal) + (giftType ? '　' + T(J(giftType === 'ice' ? '(You’re carrying: ice cream)' : '(You’re carrying: yōkan)', giftType === 'ice' ? '（持ち物：アイスの手土産）' : '（持ち物：ようかんの手土産）')) : '')); H.day(T(UI.day(V, day)));
  const notes = [V.note && T(V.note), giftType && T(UI.giftNote(giftType)), V.free && V.bare && T(VISITS[3].note), V.free && !V.demo && T(VISITS[1].note), V.n === 5 && T(VISITS[3].note), V.n === 5 && T(VISITS[1].note)].filter(Boolean);
  await H.start(ctx, T(V.free ? VISIT_FREE.name : UI.visit(V)), `${V.free ? '' : T(V.name) + '　'}${T(UI.dayOnly(day))}`, T(UI.goal), notes.join(' ／ '), T(UI.start), T(UI.startHint));
  await ctx.wait(0.3);
  if (day > 1) { aside(UI.loop.en, UI.loop.ja, 2.4); await ctx.wait(2.2); }
  mother.lookAt(player); player.lookAt(mother); if (V.demo) partner.lookAt(mother);
  ctx.sfx.play('door');
  await ctx.wait(0.5);
  say('mother', 'Welcome! You came all this way.', 'いらっしゃい。遠いところ、よく来てくれたわね。', 2.4);

  let res = null;
  try {
    // ---------- 場面1：土間（お辞儀・話す・上がる・向きを変える・持ち物・渡す） ----------
    st.phase = 'doma';
    let Tm = 0, dozo = false, greeted = null, named = false, stepped = false, bowAllowed = true, facingBack = false, sockOn = !V.bare, gave = false, phoned = false, busy = false;
    const momStart = vary ? rnd(1.4, 2.6) : 1.9, dozoWait = vary ? rnd(2.2, 3.6) : 2.8;
    const mb = { st: 'wait', depth: vary ? rnd(26, 34) : 30, t: 0, upAt: null, doneAt: null, again: false };
    st.momStart = momStart;
    let ep = null, epDone = false, bonked = false;
    const evalBow = () => {
      if (epDone || !ep) return; epDone = true;
      const d = ep.max;
      if (ep.away) record('bowDepth', false, 'mother', '…He bowed to the door? Not to me?', '……戸のほうに、お辞儀？', 'back');
      else if (bonked) record('bowDepth', false, 'mother', 'Ouch… You didn’t have to go THAT deep.', 'あいたっ……そんなに深く下げなくても。');
      else if (d < 14) record('bowDepth', false, 'mother', '…Was that a nod? A bit casual.', '……今の、会釈？ ずいぶん軽いのね。', 'shallow');
      else if (d > 46) record('bowDepth', false, 'mother', 'So deep… Did he come to apologize for something?', 'そんなに深く……何か謝りに来たのかしら。', 'deep');
      else { record('bowDepth', true, 'mother', 'Oh, a proper bow. Well raised.', 'あら、きちんとしたお辞儀。'); mother.s.smile = 0.5; }
      if (ep.stuck) record('bowLift', false, 'mother', 'If you don’t come up, I can’t come up either…', '頭を上げてくれないと、こっちも上げられないわ……。');
      else if (ep.late) record('bowLift', false, 'mother', 'He bowed late, so I bowed again… and again.', '遅れて下げるから、つられてもう一回下げちゃった。');
      else record('bowLift', true, 'mother', 'Down together, up together. Nice timing.', '一緒に下げて、一緒に上げて。いい間ね。');
    };
    const stopHook = ctx.every(dt => {
      if (reacting || sentOff) return;
      Tm += dt; st.dozo = dozo; st.momBow = mother.s.bow; st.myBow = player.s.bow; st.mb = mb.st; st.Tm = Tm;
      if (mb.st === 'wait' && Tm >= momStart) mb.st = 'down';
      if (mb.st === 'down') { mother.s.bow = Math.min(mb.depth, mother.s.bow + 45 * dt); if (mother.s.bow >= mb.depth) { mb.st = 'hold'; mb.t = 0; } }
      if (mb.st === 'hold') { mb.t += dt; if (mb.t > 1.0 && !(ep && !ep.t1 && ep.max > 12 && mb.t < 1.6)) mb.st = 'up'; }
      if (mb.st === 'up') { mother.s.bow = Math.max(0, mother.s.bow - 40 * dt); if (mother.s.bow <= 0.5) { mother.s.bow = 0; mb.st = 'done'; mb.upAt = mb.upAt ?? Tm; mb.doneAt = Tm; } }
      const held = bowAllowed && !busy && H.isHeld('bow');
      if (held) player.s.bow = Math.min(80, player.s.bow + 52 * dt); else player.s.bow = Math.max(0, player.s.bow - 60 * dt);
      if (!epDone) {
        if (!ep && player.s.bow > 4) ep = { t0: Tm, max: 0, late: mb.st === 'done' && Tm - mb.doneAt > 0.3, away: facingBack };
        if (ep) {
          ep.max = Math.max(ep.max, player.s.bow);
          if (!bonked && !ep.away && player.s.bow > 52 && mother.s.bow > 12) { bonked = true; ctx.sfx.play('bonk'); ctx.rig.shake = 0.03; mother.gesture('flinch', 0.8); player.gesture('flinch', 0.8); bonus.push('bonk'); react('mother', 'bonk'); }
          if (ep.late && !mb.again && player.s.bow > 14) { mb.again = true; mb.st = 'down'; mb.depth = 22; react('mother', 'pingpong'); }
          if (!ep.stuck && mb.st === 'done' && player.s.bow > 12 && Tm - mb.doneAt > 2.2) { ep.stuck = true; react('mother', 'stuck'); }
          if (player.s.bow < 2 && ep.max > 5) evalBow();
        }
      }
      if (!dozo && !stepped && mb.st === 'done' && !ctx.talking && !busy && player.s.bow < 8 && (greeted ? Tm - greeted > 0.6 : Tm - mb.doneAt > dozoWait)) {
        dozo = true; mother.s.smile = Math.max(mother.s.smile, 0.4); say('mother', 'Now, dōzo — please, come on up.', 'さあ、どうぞ上がって。', 2.2);
      }
    });
    const domaVerbs = () => H.verbs([
      { id: 'bow', label: UI.bow, key: ' ', hold: true }, { id: 'talk', label: UI.talk, key: '1' }, { id: 'up', label: UI.up, key: '2' },
      { id: 'turn', label: UI.turn, key: '3' }, { id: 'items', label: UI.items, key: '4' },
      ...(bag && bagHeld ? [{ id: 'give', label: UI.give, key: '5' }] : []),
    ]);
    domaVerbs();
    let nudge = 0;
    const greetOpts = shuffle(['gName', 'gDomo', 'gLong', 'gOjama']);
    st.greetOpts = greetOpts;
    while (!stepped) {
      let tap = null;
      await U(dt => { tap = H.takeTap(); if (dozo && !stepped) nudge += dt; return !!tap || (nudge > 9 && !ctx.talking); });
      chk();
      if (!tap) { nudge = -20; if (V.demo) say('partner', '(…She said come up.)', '（……上がって、だって）', 1.8); else say('mother', '(…Please, come in?)', '（……どうぞ、上がって？）', 1.8); continue; }
      if (tap === 'talk') {
        busy = true;
        H.verbs([...greetOpts.map((id, i) => ({ id, label: UI[id], key: String(i + 1) })), { id: 'back', label: UI.back, key: '5' }]);
        let c = null; await U(() => (c = H.takeTap())); chk();
        H.verbs([]);
        if (c === 'gName') {
          await talk('player', 'Nice to meet you. I’m Takahashi.', 'はじめまして。高橋と申します。', 1.8);
          if (!named) { named = true; greeted = greeted || Tm; mother.gesture('nod'); record('shortHello', true, 'mother', 'Short, clear, and he said his name. I like him.', 'はきはきして、名前もちゃんと。感じがいいわ。'); }
        } else if (c === 'gDomo') {
          await talk('player', 'Oh, hi — nice to meet you.', 'どうも、はじめまして。', 1.4);
          greeted = greeted || Tm; H.mark(mother, '？', 1.4);
          await talk('mother', '…And you are?', '……ええと、お名前は？', 1.4);
          record('shortHello', false, 'mother', 'He never said his name. “Oh, hi”…?', '「どうも」だけで、名前を言わなかったわね。', 'noName');
        } else if (c === 'gLong') {
          say('player', 'Today, on this most auspicious day, I humbly thank you for inviting me. My name is Takahashi, and Misaki and I have been—', '本日はお日柄もよく、お招きいただきまして誠にありがとうございます。わたくし高橋と申しまして、美咲さんとは——', 3.4);
          await ctx.wait(2.6); H.mark(mother, '…', 1.8);
          await talk('mother', 'Ah— um… please, come up first?', 'あ、あの……まずは、上がって？', 1.8);
          dozo = true; greeted = greeted || Tm; named = true;
          record('shortHello', false, 'mother', 'A whole speech in the doorway… and it’s cold out here.', '玄関で長々と……寒いのに。', 'long');
        } else if (c === 'gOjama') {
          await talk('player', 'Ojama shimasu.', 'おじゃまします。', 1.2);
          greeted = greeted || Tm; H.mark(mother, '！', 1.2);
          if (!dozo) { dozo = true; await talk('mother', 'Oh— yes, dōzo, come up.', 'あ、ええ、どうぞ上がって。', 1.6); }
        }
        busy = false; domaVerbs(); continue;
      }
      if (tap === 'turn') {
        busy = true; H.verbs([]);
        const y0 = player.yaw, y1 = facingBack ? 0 : PI; facingBack = !facingBack; st.facingBack = facingBack;
        ctx.sfx.play('rustle', 0.4);
        await ctx.tween(0.45, u => { player.yaw = y0 + (y1 - y0) * u; });
        if (facingBack) { player.lookAt(null, 0); H.mark(mother, '？', 1.2); } else player.lookAt(mother);
        busy = false; domaVerbs(); continue;
      }
      if (tap === 'items') {
        busy = true;
        const its = shuffle(['iSocks', 'iHanky', 'iPhone']);
        H.verbs([...its.map((id, i) => ({ id, label: UI[id], key: String(i + 1) })), { id: 'back', label: UI.back, key: '4' }]);
        let c = null; await U(() => (c = H.takeTap())); chk();
        H.verbs([]);
        if (c === 'iSocks') {
          if (sockOn) { aside('(You’re already wearing socks.)', '（靴下は、もうはいている）', 1.6); await ctx.wait(1.0); }
          else {
            ctx.sfx.play('rustle', 0.6); player.lookAt(null, 0);
            await ctx.tween(0.4, u => { player.s.bow = 40 * u; }); await ctx.wait(0.6);
            sockOn = true; socks(ctx, { partner: false, player: true }); ctx.sfx.play('rustle', 0.5);
            await ctx.tween(0.4, u => { player.s.bow = 40 * (1 - u); }); player.lookAt(mother);
            if (V.bare) { mother.s.smile = Math.max(mother.s.smile, 0.4); H.mark(mother, '…♪', 1.2); }
          }
        } else if (c === 'iHanky') {
          ctx.sfx.play('rustle', 0.4); player.gesture('lookdown', 0.9); await ctx.wait(0.9);
          if (V.bare) await talk('mother', 'Hot out, isn’t it?', '暑かったでしょう。', 1.4);
          else aside('(You dabbed your forehead.)', '（ひたいをふいた）', 1.4);
        } else if (c === 'iPhone') {
          player.lookAt(null, 0); player.gesture('lookdown', 1.6); ctx.sfx.play('tick', 0.5);
          await ctx.wait(0.7);
          if (!phoned) { phoned = true; bonus.push('phone'); H.mark(mother, '💢', 1.2); react('mother', 'phone'); loseGaman(); await reactQ; chk(); }
          player.lookAt(mother);
        }
        busy = false; domaVerbs(); continue;
      }
      if (tap === 'give' && bag && bagHeld) {
        busy = true; H.verbs([]);
        if (facingBack) { const y0 = player.yaw; await ctx.tween(0.4, u => { player.yaw = y0 * (1 - u); }); facingBack = false; }
        player.reach('R', mother.headPos().add(V3(0, -0.5, -0.25)));
        if (giftType === 'ice') await talk('player', 'It’s ice cream — it’s cold, so here, before it melts.', '冷たいものなので、先にお渡しします。', 1.8);
        else await talk('player', 'This is just a little something…', 'つまらないものですが……', 1.6);
        bagHeld = false; gave = true; st.gave = true; player.reach('R', null);
        const p0 = bag.position.clone(), p1 = mother.handPos('R').add(V3(0, -0.28, 0));
        mother.reach('R', p0.clone().add(V3(0, 0.3, 0)));
        await ctx.tween(0.45, u => { bag.position.lerpVectors(p0, p1, u); });
        mother.reach('R', null);
        if (giftType === 'ice') { record('gift', true, 'mother', 'Ice cream, handed over at the door so it won’t melt. Thoughtful!', 'アイスを玄関で先に渡してくれた。気がきくわね。'); await talk('mother', 'Oh, how kind! Into the freezer it goes.', 'まあ、助かるわ。冷凍庫に入れとくわね。', 1.6); }
        else { H.mark(mother, '！？', 1.2); record('gift', false, 'mother', 'A gift… right here at the door, before we even sat down?', '玄関で、座る前に手土産……？', 'giftEarly'); await reactQ; await talk('mother', 'Oh… thank you. (Already?)', 'あら……ありがとう（もう？）', 1.6); }
        bag.visible = false;
        busy = false; domaVerbs(); continue;
      }
      if (tap === 'up') {
        H.verbs([]);
        stepped = true; bowAllowed = false;
        await U(() => player.s.bow < 2); chk(); evalBow();
        if (!ep) record('bowDepth', false, 'mother', 'No bow at all… straight in.', 'お辞儀もなしに、すっと……。', 'noBow');
        if (!named) record('shortHello', false, 'mother', 'He came in without even saying his name.', '名前も言わずに上がってきたわ。', 'noName');
        if (!dozo) { record('waitDozo', false, 'mother', 'I hadn’t even said “dōzo” yet…', 'まだ「どうぞ」って言ってないのに……。', 'noDozo'); await reactQ; chk(); say('mother', 'Oh— d-dōzo…', 'あ……ど、どうぞ。', 1.4); }
        else record('waitDozo', true, 'mother', 'He waited until I said “dōzo”.', '「どうぞ」を待ってくれたわね。');
        if (V.bare) {
          if (!sockOn) record('socks', false, 'mother', 'Bare feet… straight onto our floor.', 'はだしのまま、うちの床に……。', 'bare');
          else record('socks', true, 'mother', 'He brought socks and put them on. Well done.', '靴下を持ってきて、はいたのね。えらいわ。');
        }
        if (bag) {
          if (giftType === 'ice' && !gave) { H.mark(mother, '！', 1.0); record('gift', false, 'mother', 'Is that… ice cream in the bag? It’ll melt!', 'その袋……アイス？ とけちゃう！', 'melt'); }
          else if (giftType === 'sweets' && !gave) record('gift', true, 'mother', 'He kept the gift until we were in the room. Proper.', '手土産は、部屋に通ってから。きちんとしてる。');
        }
        dozo = true;
        await reactQ; chk();
        await ctx.wait(0.3);
        say('player', 'Ojama shimasu.', 'お邪魔します。', 1.4);
        const z0 = player.pos.z;
        if (facingBack) {
          await ctx.tween(0.7, u => { player.pos.z = z0 + (0.25 - z0) * u; player.pos.y = G + (0 - G) * Math.min(1, u * 1.4) + Math.sin(u * PI) * 0.05; });
          socks(ctx, { partner: false, player: sockOn });
          for (const [s, x] of [[shoeL, -0.18], [shoeR, -0.06]]) { s.obj.visible = true; s.free = false; s.pos.set(x, G, -0.12); s.obj.rotation.set(0, PI, 0); }
          H.mark(mother, '…', 2); mother.s.worry = 0.4;
          aside('(Right in front of Mom: your backside.)', '（お母さんの目の前に、あなたのお尻……）', 2.2);
          record('faceFront', false, 'mother', 'Oh. He came up showing me his backside…', 'あら、お尻を向けて上がるのね……。', 'back');
          await ctx.wait(1.0); await reactQ; chk();
          await ctx.tween(0.45, u => { player.yaw = PI * (1 - u); }); facingBack = false;
        } else {
          await ctx.tween(0.7, u => { player.pos.z = z0 + (0.25 - z0) * u; player.pos.y = G + (0 - G) * Math.min(1, u * 1.4) + Math.sin(u * PI) * 0.05; player.s.speed = 0.5; });
          player.s.speed = 0;
          socks(ctx, { partner: false, player: sockOn });
          shoeL.obj.visible = shoeR.obj.visible = true; shoeL.free = shoeR.free = false;
          shoeL.pos.set(-0.2, G, -0.18); shoeL.obj.rotation.set(0, 0.25, 0);
          shoeR.pos.set(-0.05, G, -0.24); shoeR.obj.rotation.set(0, -0.2, 0);
          record('faceFront', true, 'mother', 'He came up facing me. Nice and natural.', '前を向いて、すっと上がったわね。');
        }
      }
    }
    await reactQ; chk();
    stopHook(); mother.s.bow = 0;

    // ---------- 場面2：上がり口（靴をどうする？） ----------
    st.phase = 'shoes';
    ctx.shot([0.12, 1.25, -1.32], [-0.02, 0.2, 0.05], { fov: 56, speed: 3 });
    player.lookAt(null, 0); player.turnTo(-0.12, -0.3); player.yaw = PI * 0.92;
    // 美咲さんは、前を向いて上がり、ひざをついて靴を直し、はしに寄せる（見ていれば手本になる）
    const px = pSide > 0 ? [0.36, 0.48] : [-0.6, -0.48];
    const pdemo = V.demo ? (async () => {
      await ctx.wait(1.2);
      partner.lookAt(null, 0);
      await ctx.tween(0.7, u => { partner.pos.z = -0.62 + (0.32 + 0.62) * u; partner.pos.x = 0.32 + 0.08 * u; partner.pos.y = G + (0 - G) * Math.min(1, u * 1.4); partner.s.speed = 0.5; });
      partner.s.speed = 0; socks(ctx, { player: sockOn });
      for (const [s, x] of [[pshoeL, 0.33], [pshoeR, 0.46]]) { s.obj.visible = true; s.free = false; s.pos.set(x, G, -0.2); s.obj.rotation.set(0, 0, 0); }
      partner.yaw = PI - 0.5; partner.s.seatedTarget = 1;
      await ctx.wait(0.8);
      ctx.sfx.play('set', 0.5);
      for (const [s, x] of [[pshoeL, px[0]], [pshoeR, px[1]]]) { s.pos.set(x, G, -0.24); s.obj.rotation.set(0, PI, 0); }
      await ctx.wait(0.5); partner.s.seatedTarget = 0;
      await ctx.wait(0.6); partner.yaw = 0.3;
    })() : Promise.resolve();
    if (!V.demo) for (const [s, x] of [[pshoeL, px[0]], [pshoeR, px[1]]]) { s.obj.visible = true; s.free = false; s.pos.set(x, G, -0.24); s.obj.rotation.set(0, PI, 0); }
    await ctx.wait(0.6);
    say('mother', 'Here, slippers.', 'スリッパ、どうぞ。', 1.6);
    K.slipA.visible = true; K.slipA.position.set(-0.12, 0, 0.62); K.slipA.rotation.set(0, 0, 0);
    if (V.demo) { K.slipB.visible = true; K.slipB.position.set(0.44, 0, 0.62); K.slipB.rotation.set(0, 0, 0); }
    ctx.sfx.play('set', 0.4);
    H.verbs([{ id: 'kneel', label: UI.kneel, key: '1' }, { id: 'go', label: UI.goIn, key: '2' }]);
    let sc = null;
    await U(() => (sc = H.takeTap())); chk();
    H.verbs([]);
    const judgeShoes = (yaw, x) => {
      const out = yawErr(yaw, PI) < 0.6, inward = yawErr(yaw, 0) < 0.8, side = Math.abs(x + 0.1) > 0.24;
      if (out && side) { record('shoes', true, 'mother', 'Toes out, tucked to the side. Raised well, this one.', 'まあ、はしにきちんと。いいお家で育ったのね。'); mother.s.smile = 0.6; return true; }
      if (out) record('shoes', false, 'mother', 'Right direction… but the middle is where people walk.', '向きはいいけど、真ん中は通り道なのよね。', 'shoesMid');
      else if (inward) record('shoes', false, 'mother', '…He knelt down and left them pointing INTO the house?', '……しゃがんだのに、家のほうを向いたまま？', 'shoesIn');
      else record('shoes', false, 'mother', 'Sideways… interesting.', '横向き……？', 'shoesSide');
      return false;
    };
    let shoesOk = false;
    if (sc === 'kneel') {
      // ひざをついて、靴を回して、左右に動かして、置く（向き・場所の目安は出さない）
      st.phase = 'fixShoes';
      player.yaw = PI; player.s.seatedTarget = 1;
      ctx.shot([-0.05, 0.95, -1.12], [-0.12, G + 0.05, -0.2], { fov: 54, speed: 3 });
      const c = V3((shoeL.pos.x + shoeR.pos.x) / 2, G, -0.22);
      let yaw = (shoeL.obj.rotation.y + shoeR.obj.rotation.y) / 2;
      const setPair = () => { for (const [s, dx] of [[shoeL, -0.06], [shoeR, 0.06]]) { s.pos.set(c.x + Math.cos(yaw) * dx, G, c.z - Math.sin(yaw) * dx); s.obj.rotation.set(0, yaw, 0); } };
      setPair(); ctx.sfx.play('rustle', 0.5);
      // カメラは戸の側から家の中を見ている：画面の左＝+x（靴箱の側）、右＝-x
      H.verbs([{ id: 'rotL', label: UI.rotL, key: 'q', hold: true, icon: '⟲' }, { id: 'rotR', label: UI.rotR, key: 'e', hold: true, icon: '⟳' },
        { id: 'movL', label: UI.movL, key: 'a', hold: true, icon: '◀' }, { id: 'movR', label: UI.movR, key: 'd', hold: true, icon: '▶' },
        { id: 'put', label: UI.put, key: '1' }]);
      const XMIN = -0.66, XMAX = 0.42;
      await U(dt => {
        const r = (H.isHeld('rotL') ? 1 : 0) - (H.isHeld('rotR') ? 1 : 0);
        if (r) { yaw += r * 2.0 * dt; setPair(); }
        const m = (H.isHeld('movL') ? 1 : 0) - (H.isHeld('movR') ? 1 : 0);
        if (m) { c.x = Math.max(XMIN, Math.min(XMAX, c.x + m * 0.5 * dt)); setPair(); }
        window.__shosa.gk.shoeYaw = yaw; window.__shosa.gk.shoeX = c.x;
        return H.takeTap() === 'put';
      });
      chk();
      H.verbs([]);
      ctx.sfx.play('set', 0.6);
      shoesOk = judgeShoes(yaw, c.x);
      await ctx.wait(0.4); player.s.seatedTarget = 0; await ctx.wait(0.6);
    } else {
      const yaw = shoeL.obj.rotation.y, x = (shoeL.pos.x + shoeR.pos.x) / 2;
      if (yawErr(yaw, PI) < 0.6) judgeShoes(yaw, x);
      else { record('shoes', false, 'mother', 'Left them as they fell… I’ll fix them later.', '靴はそのまま……あとで直しておきましょ。', 'shoesLeft'); }
      await reactQ; chk(); mother.lookAt(shoeL.obj);
      aside('(Mom glanced at your shoes.)', '（お母さんが、ちらっと靴を見た）', 2.0);
      await ctx.wait(1.6); mother.lookAt(player);
    }
    await reactQ; chk(); await pdemo;

    // ---------- 場面3：廊下 → 和室（歩く・一歩・スリッパ） ----------
    st.phase = 'hall';
    if (!shoesOk && !(rec.shoes && rec.shoes.ok)) {
      const ex = pSide > 0 ? [-0.6, -0.48] : [0.24, 0.36];
      for (const [s, x] of [[shoeL, ex[0]], [shoeR, ex[1]]]) { s.pos.set(x, G, -0.24); s.obj.rotation.set(0, PI, 0); }
    }
    player.yaw = 0; player.s.seatedTarget = 0; player.pos.set(-0.12, 0, 0.62);
    if (V.demo) ctx.place(partner, 0.42, 0, 0.62, 0, 0);
    let slipOn = true; K.slipA.position.set(-0.12, 0, 0.62);
    K.slipB.visible = false;
    ctx.place(mother, -0.55, 0, 1.0, 0, 0);
    ctx.rig.followActor(player, [0.16, 1.95, -1.05], [0, 0.1, 1.15], { fov: 50 });
    say('mother', 'This way. My husband is waiting.', 'こちらへどうぞ。主人が待ってるわ。', 2.0);
    const mwalk = ctx.walkTo(mother, -0.62, 1.6, 0.6, 0.2).then(() => { mother.turnTo(-0.1, 1.9); mother.lookAt(player); });
    const pgo = V.demo ? (async () => {
      await ctx.wait(0.8);
      await ctx.walkTo(partner, 0.42, 1.8, 0.5);
      partner.yaw = 0; await ctx.wait(0.3);
      K.slipB.visible = true; K.slipB.position.set(0.42, 0, 1.8); K.slipB.rotation.set(0, 0, 0); ctx.sfx.play('set', 0.4);
      await ctx.wait(0.4);
      const z0 = partner.pos.z; await ctx.tween(0.42, u => { partner.pos.z = z0 + 0.5 * u; partner.pos.y = Math.sin(u * PI) * 0.08; });
      partner.pos.y = 0; ctx.sfx.play('step', 0.5);
      await ctx.walkTo(partner, 0.42, 2.42, 0.45);
      partner.turnTo(-0.36, 4.62);
    })() : Promise.resolve();
    father.lookAt(player);
    H.verbs([{ id: 'walk', label: UI.walk, key: ' ', hold: true }, { id: 'step1', label: UI.step1, key: '1' }, { id: 'slip', label: UI.slip, key: '2' }]);
    let hop = 0, hopFrom = 0, hopTo = 0, stepAcc = 0, idleT = 0, nudged = 0, steppedOn = false, crossed = false;
    const Z0 = ROOM.z0, ZEND = 2.46;
    await U(dt => {
      if (reacting) { player.s.speed = 0; return false; }
      const tap = H.takeTap();
      if (tap === 'slip' && hop === 0) {
        slipOn = !slipOn; ctx.sfx.play('set', 0.5);
        if (!slipOn) { K.slipA.position.set(player.pos.x, 0, player.pos.z - 0.05); K.slipA.rotation.set(0, 0, 0); }
      }
      if (tap === 'step1' && hop === 0) { hop = 1; hopFrom = player.pos.z; hopTo = Math.min(ZEND, hopFrom + 0.48); ctx.sfx.play('whoosh', 0.4); }
      const zPrev = player.pos.z;
      if (hop > 0) {
        hop = Math.max(0, hop - dt / 0.42); const u = 1 - hop;
        player.pos.z = hopFrom + (hopTo - hopFrom) * u; player.pos.y = Math.sin(u * PI) * 0.08; player.s.speed = 0.4;
        if (hop === 0) { player.pos.y = 0; ctx.sfx.play('step', 0.7); if (Math.abs(player.pos.z - Z0) < 0.05) steppedOn = true; }
        idleT = 0;
      } else if (H.isHeld('walk')) {
        const v = 0.55; player.pos.z = Math.min(ZEND, player.pos.z + v * dt); player.s.speed = v; idleT = 0;
        stepAcc += v * dt; if (stepAcc > 0.34) { stepAcc = 0; ctx.sfx.play('step', 0.45); }
        if (zPrev < Z0 - 0.02 && player.pos.z >= Z0 - 0.02) steppedOn = true;
      } else { player.s.speed = 0; idleT += dt; }
      if (slipOn) { K.slipA.position.set(player.pos.x, player.pos.y, player.pos.z); K.slipA.rotation.set(0, player.yaw, 0); }
      if (steppedOn && !rec.shikii) {
        ctx.sfx.play('creak'); mother.gesture('flinch', 0.6);
        aside('(Creeeak.)', '（ぎしっ）', 1.2);
        record('shikii', false, 'father', '…Right on the threshold. Creak.', '……敷居を、ぎしっと。', 'shikii');
      }
      if (!crossed && player.pos.z > Z0 + 0.04 && hop === 0) {
        crossed = true;
        if (!rec.shikii) record('shikii', true, 'father', 'He stepped over the threshold. Hmm, not bad.', '敷居をまたいだな。ふむ。');
        if (slipOn) record('slippers', false, 'father', 'Slippers on the tatami. On MY tatami.', 'スリッパのまま、畳に上がってきおった。', 'slippers');
        else record('slippers', true, 'father', 'Socks on the tatami. He knows.', 'ちゃんとスリッパをぬいできたな。');
      }
      if (idleT > 8 && nudged < 1) { nudged++; if (V.demo) say('partner', '(Come on in.)', '（おいでよ）', 1.6); else say('mother', '(Please, go on in.)', '（どうぞ、奥へ）', 1.6); }
      window.__shosa.gk.z = player.pos.z; window.__shosa.gk.slipOn = slipOn;
      return player.pos.z >= ZEND - 0.03 && hop === 0;
    });
    await reactQ; chk();
    H.verbs([]); player.s.speed = 0;
    if (slipOn) { slipOn = false; K.slipA.position.set(player.pos.x, 0, player.pos.z); }
    await ctx.walkTo(player, -0.36, 2.42, 0.45);
    player.turnTo(-0.36, 4.62); player.s.seatedTarget = 1;
    await Promise.race([pgo, ctx.wait(2.5)]); await mwalk;
    // ---------- おしまい：お父さん ----------
    st.phase = 'end';
    ctx.shot([-0.62, 1.05, 3.1], [-0.36, 0.86, 4.62], { fov: 40, speed: 3 });
    if (bag && bagHeld) { bagHeld = false; bag.visible = false; aside('(In the room, you handed over the gift.)', '（和室で、手土産を渡した）', 1.8); }
    const r0 = result();
    father.s.smile = r0.miss <= 1 ? 0.6 : 0; father.s.worry = r0.ok <= r0.total / 2 ? 0.6 : 0;
    await ctx.wait(0.8);
    if (r0.miss === 0) { await bigReact(father, 'joy'); await talk('father', 'Mm. Have a seat.', 'うむ。まあ、座りなさい。', 2.0); }
    else if (r0.miss <= 1) await talk('father', 'Mm. Have a seat.', 'うむ。まあ、座りなさい。', 2.0);
    else if (r0.ok > r0.total / 2) await talk('father', '…Have a seat.', '……まあ、座りなさい。', 2.0);
    else await talk('father', '……Sit.', '…………座りなさい。', 2.0);
    await ctx.wait(0.4);
    res = result();
  } catch (e) {
    if (!(e instanceof SentOff)) throw e;
    // 追い返された：お父さんの「帰りなさい」が終わるまで待つ
    await reactQ;
    st.phase = 'sentOff';
    H.verbs([]);
    aside('(…You were sent home.)', '（……追い返されてしまった）', 2.0);
    await ctx.wait(1.6);
    res = result();
  }
  stopBag(); if (bag) bag.visible = false; partner.root.visible = true;
  removeEventListener('pointerdown', onSkip, true); removeEventListener('keydown', onSkip, true);
  H.verbs(null); H.show(false);
  return res;
}
