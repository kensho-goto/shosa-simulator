// 玄関（試作）：答えを見せない。家族の反応から、自分で作法に気づく。
//  目的だけははっきり見せる（お父さんの待つ和室まで、いい印象で上がる）。
//  線・角度の数字・正解の言葉は出さない。できること（お辞儀・あいさつ・上がる・靴を直す・歩く・またぐ・スリッパをぬぐ）を
//  いつ・どうやるかは、遊ぶ人が決める。家族の顔・頭の上の記号・ひとことが、答えの手がかり。
//  1日が終わると「みんなの心の声」で、各場面の本音と理由がわかる。もう一度やると「2日目」。
//  作法は「よく言われる一例」。家や地域で違う。家族の台詞はゲームのための作り話。
import * as THREE from 'three';
import { ROOM, GENKAN } from './env.js';
import { STEPS } from './sceneA.js';
import { T, setLang, ensureProps, hideAll, socks, resetActors } from './party.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const PI = Math.PI, G = GENKAN.y, CY = 0.07;
const yawErr = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const J = (en, ja) => ({ en, ja });

// ================= 気づける作法（8つ） =================
export const RULES = [
  { id: 'bowDepth', name: J('Bow depth', 'お辞儀の深さ'),
    why: J('For a first visit, bow about 30°. A small nod (15°) feels casual; deeper than 45° is the shape of an apology.', 'はじめての家のあいさつは30度くらい。15度は軽い会釈、45度より深いと「おわび」の形になる。') },
  { id: 'bowLift', name: J('When to come up', '頭を上げるタイミング'),
    why: J('Bow together and come up about when they do. If you stay down, they can’t lift their head either.', '相手と一緒に下げ、同じくらいで上げる。下げたままだと、相手も頭を上げられない。') },
  { id: 'shortHello', name: J('Keep it short at the door', '玄関のあいさつは短く'),
    why: J('At the door, just “Nice to meet you, I’m ___.” The proper greeting comes later, seated in the room.', '玄関では「はじめまして、〇〇です」と短く。ちゃんとしたあいさつは、部屋に通されて座ってから。') },
  { id: 'waitDozo', name: J('Wait for “dōzo”', '「どうぞ」を待って上がる'),
    why: J('Step up only after they say “Dōzo, agatte” (please come in). Say “Ojama shimasu” as you do.', '家の人に「どうぞ、上がって」と言われてから上がる。そのとき「お邪魔します」。') },
  { id: 'faceFront', name: J('Step up facing forward', '前を向いて上がる'),
    why: J('Stepping up backwards puts your back (and bottom) to the person welcoming you. Face forward, then kneel and turn your shoes.', 'うしろ向きで上がると、出迎えた人にお尻を向けてしまう。前を向いて上がり、あとでひざをついて靴を直す。') },
  { id: 'shoes', name: J('Shoes: toes out, to the side', '靴は、つま先を外へ・はしに'),
    why: J('Turn your shoes so the toes face the door, and move them to the side. The middle is where people walk.', '上がったら靴のつま先を戸へ向け、はしに寄せる。真ん中は人が通る道。') },
  { id: 'shikii', name: J('Don’t step on the threshold', '敷居をふまない'),
    why: J('Step over the wooden threshold (shikii) into the room. It was seen as the family’s border, and stepping wears it. Same for tatami edges.', '部屋の入口の木（敷居）は、ふまずにまたぐ。家の境とされ、ふむと傷む。畳のふちも同じ。') },
  { id: 'slippers', name: J('Slippers off before tatami', 'スリッパは畳の前でぬぐ'),
    why: J('Slippers are for the hallway. Take them off and enter the tatami room in socks.', 'スリッパは廊下まで。畳の部屋には、ぬいで靴下で入る。') },
];
export const BONUS = {
  bonk: J('Head-bonk greeting', 'ごつん'),
  tadaima: J('“I’m home!”', '「ただいま！」'),
};
// 失敗したときの大きな叫び（顔のアップ・まっ赤・頭がふくらむ・集中線）
const SHOUT = {
  shallow: J('THAT’S IT?!', 'かるっ！！'), deep: J('WHAT DID YOU DO?!', '謝りに来たの！？'), bonk: J('OWWW!!', 'いったーい！！'),
  stuck: J('LIFT YOUR HEAD!', '顔を上げなさーい！'), pingpong: J('IT NEVER ENDS!', '終わらなーい！'),
  long: J('TOO LONG! IT’S COLD!', '長ーい！ 寒ーい！'), home: J('NOT FAMILY YET!', 'まだ家族じゃなーい！'),
  noDozo: J('I DIDN’T SAY DŌZO!', '「どうぞ」って言ってなーい！'), noName: J('SAY YOUR NAME!', '名乗りなさーい！'), noBow: J('NO BOW?!', 'お辞儀はーっ！？'),
  back: J('YOUR BUTT!!', 'お尻ーーっ！！'), shoesLeft: J('YOUR SHOES!!', '靴ーーっ！！'), shoesIn: J('BACKWARDS!!', '逆ーーっ！！'),
  shoesMid: J('NOT THE MIDDLE!', '真ん中ーっ！'), shoesSide: J('SIDEWAYS?!', '横ーっ！？'),
  shikii: J('DON’T STEP ON THE SHIKII!!', '敷居をふむなーっ！！'), slippers: J('SLIPPERS!!!', 'スリッパーーーっ！！'),
  joy: J('…NOT BAD AT ALL!', '……やるじゃないか！'),
};
const NAME = { father: J('Dad', 'お父さん'), mother: J('Mom', 'お母さん'), partner: J('Misaki', '美咲'), player: J('You', 'あなた') };
const UI = {
  goal: J('GOAL: Get to the room where Dad is waiting — and make a good impression.', '目的：お父さんの待つ和室まで、いい印象で上がる'),
  day: n => J(`DAY ${n}`, `${n}日目`),
  loop: J('(…Somehow, it’s this morning again. Same door.)', '（……なぜか、またこの日の玄関に立っている）'),
  bow: J('Bow', 'お辞儀'), greet: J('Say hello', 'あいさつ'), up: J('Step up', '上がる'),
  gShort: J('“Nice to meet you. I’m Takahashi.”', '「はじめまして。高橋です」'),
  gLong: J('The full formal greeting', 'ちゃんとした長いあいさつ'),
  gHome: J('“I’m home!”', '「ただいま！」'),
  back: J('Never mind', 'やめる'),
  upFront: J('Step up facing forward', '前を向いて上がる'),
  upBack: J('Step up backwards (shoes end up neat)', 'うしろ向きで上がる（靴がそろう）'),
  fixShoes: J('Fix your shoes', '靴を直す'), goIn: J('Go inside', '奥へ進む'),
  rotL: J('Turn', '回す'), rotR: J('Turn', '回す'),
  putL: J('Next to Misaki’s', '美咲さんの靴のとなりに置く'), putC: J('Put in the middle', '真ん中に置く'), putR: J('Put on the right edge', '右はしに置く'),
  start: J('START', 'スタート'), startHint: J('click or press Space', 'クリック／スペースキー'),
  walk: J('Walk', '歩く'), stride: J('Big step', '大またで一歩'), slipOff: J('Take off slippers', 'スリッパをぬぐ'),
};

// ================= 画面（目的・日・頭の上の記号・できること） =================
function gkHud(ctx) {
  const root = document.getElementById('gk');
  const q = s => root.querySelector(s);
  const H = {
    held: new Set(), tapped: null, list: [],
    show(on) { root.hidden = !on; document.body.classList.toggle('genkan', on); },
    goal(text) { q('.gk-goal').textContent = text || ''; },
    day(text) { q('.gk-day').textContent = text || ''; },
    // はじめの画面：日・目的・スタート。押すまで始まらない
    async start(ctx, day, goal, label, hint) {
      const el = q('.gk-start');
      el.innerHTML = `<p class="d">${esc(day)}</p><p class="g">${esc(goal)}</p><p class="s"><b>${esc(label)}</b></p><p class="h">${esc(hint)}</p>`;
      el.hidden = false; document.body.classList.add('gk-wait');
      let go = false;
      const fire = e => { if (e.type === 'keydown' && ![' ', 'Enter'].includes(e.key)) return; if (e.type === 'keydown') e.preventDefault(); go = true; };
      el.addEventListener('pointerdown', fire); addEventListener('keydown', fire);
      const off = () => { el.removeEventListener('pointerdown', fire); removeEventListener('keydown', fire); el.hidden = true; document.body.classList.remove('gk-wait'); };
      ctx.onAbort(off);
      window.__shosa.gk.waitStart = true;
      try { await ctx.until(() => go); } finally { off(); window.__shosa.gk.waitStart = false; }
      ctx.sfx.play('kira', 0.6);
    },
    banner(text) { const b = q('.gk-banner'); b.innerHTML = text ? `<b>${esc(text)}</b>` : ''; b.className = 'gk-banner'; void b.offsetWidth; if (text) b.className = 'gk-banner show'; },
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
    // 頭の上の記号（マンガの記号）：! ? … ♪ 💢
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

// ================= 本体（1日ぶん） =================
export async function runGenkan(ctx, api) {
  setLang(api.lang); const L = api.lang === 'ja' ? 'ja' : 'en';
  const K = ensureProps(ctx);
  const H = gkHud(ctx); H.show(true);
  const day = api.day || 1;
  const st = window.__shosa.gk = { day, phase: 'intro', verbs: [], rec: {} };
  ctx.onAbort(() => { H.show(false); H.verbs(null); });
  const A = ctx.actors, { player, partner, mother, father } = A;
  const { shoeL, shoeR, pshoeL, pshoeR } = ctx.props;
  const rec = {}, bonus = [];
  const record = (id, ok, who, en, ja, shout) => {
    if (rec[id]) return; rec[id] = { ok, who, voice: J(en, ja) }; st.rec = rec;
    if (!ok && shout) react(who, shout);
    if (ok && !queued) { const a = A[who]; a.s.smile = Math.max(a.s.smile, 0.7); a.gesture('nod', 0.9); H.mark(a, '♪', 1.3); ctx.sfx.play('good', 0.7); }
  };
  // ---- 大きな反応：その人の顔のアップ → まっ赤 → 頭がふくらむ → 集中線と叫び → 湯気 ----
  let reactQ = Promise.resolve(), reacting = false;
  const shoutEl = document.querySelector('#gk .gk-shout');
  // カメラの向きを選ぶ：壁・戸・靴箱・人でさえぎられない向きを、斜めの順にためす
  const ray = new THREE.Raycaster(), roots = new Set(Object.values(A).map(a => a.root));
  const blocker = o => { if (!o.isMesh || o.isSkinnedMesh || o.isSprite || !o.visible) return false; for (let q = o; q; q = q.parent) { if (roots.has(q)) return false; if (!q.visible) return false; } return true; };
  const clear = (from, to) => { const d = to.clone().sub(from), L = d.length(); ray.set(from, d.normalize()); ray.far = L + 0.05; return !ray.intersectObjects(ctx.R.scene.children, true).some(h => blocker(h.object) && h.distance > 0.12); };
  const others = actor => Object.values(A).filter(a => a !== actor && a.root.visible);
  const camDir = (actor, head, f0, right, sg) => {
    const tries = sg ? [0.55, 0.3, 0.8, 0, -0.3, -0.55] : [0.55, -0.55, 0.3, -0.3, 0, 0.8, -0.8];
    for (const a of tries) {
      const f = f0.clone().multiplyScalar(Math.cos(a)).addScaledVector(right, -(sg || 1) * Math.sin(a));
      const near = head.clone().addScaledVector(f, 1.25).add(V3(0, 0.12, 0)), far = head.clone().addScaledVector(f, 1.7).add(V3(0, 0.16, 0));
      // ほかの人の頭が顔の前にこないか（カメラと顔を結ぶ線から 0.22m 以内）
      const hid = others(actor).some(o => { const hp = o.headPos(), d = near.clone().sub(head), t = Math.max(0, Math.min(1, hp.clone().sub(head).dot(d) / d.lengthSq())); return head.clone().addScaledVector(d, t).distanceTo(hp) < 0.22 && t > 0.08; });
      if (!hid && clear(head, near) && clear(head, far)) return f;
    }
    return f0.clone();
  };
  const bigReact = async (actor, text, joy = false) => {
    if (!actor || !actor.cartoon) return;
    reacting = true; st.reacting = true; document.body.classList.add('gk-react');
    const rig = ctx.rig, prev = { pos: rig.goalPos.clone(), look: rig.goalLook.clone(), fov: rig.goalFov, follow: rig.follow, speed: rig.speed };
    const head = actor.headPos(), f0 = V3(Math.sin(actor.yaw), 0, Math.cos(actor.yaw));
    // あなたが前に立っていて顔がかくれないよう、カメラは斜め前から
    const right = V3(f0.z, 0, -f0.x), toP = player.pos.clone().sub(actor.pos), sg = actor === player ? 0 : Math.sign(toP.dot(right)) || 1;
    const f = camDir(actor, head, f0, right, sg);
    const look0 = actor.s.look, lookW0 = actor.s.lookW; actor.lookAt(ctx.R.camera.position.clone().set(head.x + f.x, head.y, head.z + f.z), 1);
    const lk = head.clone().add(V3(0, 0.06, 0));
    ctx.shot(head.clone().addScaledVector(f, 1.7).add(V3(0, 0.16, 0)).toArray(), lk.toArray(), { fov: 40, cut: true });
    rig.shot(head.clone().addScaledVector(f, 1.25).add(V3(0, 0.12, 0)).toArray(), lk.toArray(), { fov: 38, speed: 9 });
    const G = actor.cartoon.G, s0 = G.scale.clone(), skin = G.children[0].material, c0 = skin.color.clone(), red = new THREE.Color(joy ? '#ffb7a4' : '#ff3a26');
    ctx.sfx.play(joy ? 'kira' : 'ban', 1); if (!joy) setTimeout(() => ctx.sfx.play('boing', 0.7), 120);
    actor.gesture(joy ? 'nod' : 'shake', 1.3); actor.s.worry = 0; actor.s.anger = joy ? 0 : 1; actor.s.smile = joy ? 1 : 0; const tk0 = ctx.talking; ctx.talking = actor.name;
    shoutEl.className = 'gk-shout' + (joy ? ' joy' : ''); void shoutEl.offsetWidth;
    shoutEl.innerHTML = `<b>${esc(T(text))}</b>`; shoutEl.className = 'gk-shout show' + (joy ? ' joy' : '');
    // 湯気（頭から）
    const puffs = joy ? [] : K.smoke.slice(0, 6);
    puffs.forEach((p, i) => { p.visible = true; p.userData.t = -i * 0.12; p.material.opacity = 0; p.material.toneMapped = false; });
    let t = 0;
    await ctx.until(dt => {
      t += dt;
      const u = Math.min(1, t / 0.18), pop = u < 1 ? 1 + 0.9 * Math.sin(u * PI / 2) : 1.75 + Math.sin(t * 22) * 0.05 * Math.max(0, 1 - t);
      G.scale.copy(s0).multiplyScalar(t < 1.45 ? pop : 1 + 0.75 * Math.max(0, 1 - (t - 1.45) / 0.25));
      skin.color.copy(c0).lerp(red, Math.min(1, t / 0.25) * (t < 1.45 ? 1 : Math.max(0, 1 - (t - 1.45) / 0.25)));
      if (!joy) rig.shake = Math.max(rig.shake, t < 0.5 ? 0.045 : 0.01);
      const hp = actor.headPos();
      puffs.forEach((p, i) => { p.userData.t += dt; const q = p.userData.t; if (q < 0) return; p.position.set(hp.x + (i % 2 ? 0.1 : -0.1) + Math.sin(q * 5 + i) * 0.03, hp.y + 0.16 + q * 0.5, hp.z); p.scale.setScalar(2.6 + q * 4.5); p.material.opacity = Math.max(0, 0.75 - q * 0.6); });
      return t >= 1.75;
    });
    G.scale.copy(s0); skin.color.copy(c0); puffs.forEach(p => { p.visible = false; });
    shoutEl.className = 'gk-shout'; shoutEl.innerHTML = '';
    actor.lookAt(look0, lookW0); actor.s.anger = 0; actor.s.worry = joy ? 0 : 0.4; actor.s.smile = joy ? 0.6 : 0; if (ctx.talking === actor.name) ctx.talking = tk0 || null;
    if (prev.follow) { rig.follow = prev.follow; rig.speed = prev.speed; rig.goalFov = prev.fov; }
    else rig.shot(prev.pos.toArray(), prev.look.toArray(), { fov: prev.fov, cut: true });
    document.body.classList.remove('gk-react'); reacting = false; st.reacting = false;
  };
  let queued = 0;
  const react = (who, key, joy) => { queued++; reactQ = reactQ.then(() => bigReact(A[who], SHOUT[key], joy)).finally(() => { queued--; }); return reactQ; };
  ctx.onAbort(() => { document.body.classList.remove('gk-react'); if (shoutEl) shoutEl.innerHTML = ''; });
  const say = (who, en, ja, sec = 2.2) => { ctx.hud.say(T(NAME[who]), L === 'ja' ? ja : en, sec + 0.3); ctx.talking = who; };
  const talk = async (who, en, ja, sec = 2.2) => { say(who, en, ja, sec); await ctx.wait(sec); if (ctx.talking === who) ctx.talking = null; };
  const aside = (en, ja, sec = 2.2) => ctx.hud.aside(L === 'ja' ? ja : en, sec);

  // ---------- 舞台：玄関 ----------
  STEPS.A1.setup(ctx); hideAll(ctx); resetActors(ctx);
  socks(ctx, { player: false, partner: false });
  ctx.place(player, 0.04, G, -0.42, 0, 0);
  ctx.place(partner, 0.4, G, -0.66, 0, 0);
  ctx.place(mother, -0.28, 0, 0.45, PI, 0);
  ctx.place(father, -0.36, CY, 4.62, PI, 1);
  ctx.shot([-0.8, 1.62, -1.45], [-0.18, 1.08, 0.4], { fov: 50, cut: true });
  H.goal(T(UI.goal)); H.day(T(UI.day(day)));
  await H.start(ctx, T(UI.day(day)), T(UI.goal), T(UI.start), T(UI.startHint));
  await ctx.wait(0.3);
  if (day > 1) { aside(UI.loop.en, UI.loop.ja, 2.4); await ctx.wait(2.2); }
  mother.lookAt(player); player.lookAt(mother); partner.lookAt(mother);
  ctx.sfx.play('door');
  await ctx.wait(0.5);
  say('mother', 'Welcome! You came all this way.', 'いらっしゃい。遠いところ、よく来てくれたわね。', 2.4);

  // ---------- 場面1：土間（お辞儀・あいさつ・上がる） ----------
  st.phase = 'doma';
  let Tm = 0, dozo = false, greeted = null, stepped = false, bowAllowed = true;
  const mb = { st: 'wait', depth: 30, t: 0, upAt: null, doneAt: null, again: false };
  let ep = null, epDone = false, bonked = false;
  const evalBow = () => {
    if (epDone || !ep) return; epDone = true;
    const d = ep.max;
    if (bonked) record('bowDepth', false, 'mother', 'Ouch… You didn’t have to go THAT deep.', 'あいたっ……そんなに深く下げなくても。');
    else if (d < 14) record('bowDepth', false, 'mother', '…Was that a nod? A bit casual.', '……今の、会釈？ ずいぶん軽いのね。', 'shallow');
    else if (d > 46) record('bowDepth', false, 'mother', 'So deep… Did he come to apologize for something?', 'そんなに深く……何か謝りに来たのかしら。', 'deep');
    else { record('bowDepth', true, 'mother', 'Oh, a proper bow. Well raised.', 'あら、きちんとしたお辞儀。'); mother.s.smile = 0.5; }
    if (ep.stuck) record('bowLift', false, 'mother', 'If you don’t come up, I can’t come up either…', '頭を上げてくれないと、こっちも上げられないわ……。');
    else if (ep.late) record('bowLift', false, 'mother', 'He bowed late, so I bowed again… and again.', '遅れて下げるから、つられてもう一回下げちゃった。');
    else record('bowLift', true, 'mother', 'Down together, up together. Nice timing.', '一緒に下げて、一緒に上げて。いい間ね。');
  };
  const stopHook = ctx.every(dt => {
    if (reacting) return;
    Tm += dt; st.dozo = dozo; st.momBow = mother.s.bow; st.myBow = player.s.bow;
    // お母さんのお辞儀（いらっしゃい、のあとで）
    if (mb.st === 'wait' && Tm >= 1.9) mb.st = 'down';
    if (mb.st === 'down') { mother.s.bow = Math.min(mb.depth, mother.s.bow + 45 * dt); if (mother.s.bow >= mb.depth) { mb.st = 'hold'; mb.t = 0; } }
    if (mb.st === 'hold') { mb.t += dt; if (mb.t > 1.0 && !(ep && !ep.t1 && ep.max > 12 && mb.t < 1.6)) mb.st = 'up'; }
    if (mb.st === 'up') { mother.s.bow = Math.max(0, mother.s.bow - 40 * dt); if (mother.s.bow <= 0.5) { mother.s.bow = 0; mb.st = 'done'; mb.upAt = mb.upAt ?? Tm; mb.doneAt = Tm; } }
    // あなたのお辞儀（押している間さがる。目安は出さない）
    const held = bowAllowed && H.isHeld('bow');
    if (held) player.s.bow = Math.min(80, player.s.bow + 52 * dt); else player.s.bow = Math.max(0, player.s.bow - 60 * dt);
    if (!epDone) {
      if (!ep && player.s.bow > 4) ep = { t0: Tm, max: 0, late: mb.st === 'done' && Tm - mb.doneAt > 0.3 };
      if (ep) {
        ep.max = Math.max(ep.max, player.s.bow);
        // 近くで深く下げすぎると、ごつん
        if (!bonked && player.s.bow > 52 && mother.s.bow > 12) { bonked = true; ctx.sfx.play('bonk'); ctx.rig.shake = 0.03; mother.gesture('flinch', 0.8); player.gesture('flinch', 0.8); bonus.push('bonk'); react('mother', 'bonk'); }
        // 遅れて下げたら、お母さんがもう一度（お辞儀の応酬）
        if (ep.late && !mb.again && player.s.bow > 14) { mb.again = true; mb.st = 'down'; mb.depth = 22; react('mother', 'pingpong'); }
        // 下げたまま上がらない
        if (!ep.stuck && mb.st === 'done' && player.s.bow > 12 && Tm - mb.doneAt > 2.2) { ep.stuck = true; react('mother', 'stuck'); }
        if (player.s.bow < 2 && ep.max > 5) evalBow();
      }
    }
    // 「どうぞ、上がって」：お母さんがお辞儀を終えて、名乗ったら（または少し待ったら）
    if (!dozo && !stepped && mb.st === 'done' && !ctx.talking && player.s.bow < 8 && (greeted || Tm - mb.doneAt > 2.8)) {
      dozo = true; mother.s.smile = Math.max(mother.s.smile, 0.4); say('mother', 'Now, dōzo — please, come on up.', 'さあ、どうぞ上がって。', 2.2);
    }
  });
  const domaVerbs = () => H.verbs([{ id: 'bow', label: UI.bow, key: ' ', hold: true }, { id: 'greet', label: UI.greet, key: '1' }, { id: 'up', label: UI.up, key: '2' }]);
  domaVerbs();
  let nudge = 0;
  while (!stepped) {
    let tap = null; let idle = 0;
    await ctx.until(dt => { idle += dt; tap = H.takeTap(); if (dozo && !stepped) nudge += dt; return !!tap || (nudge > 9 && !ctx.talking); });
    if (!tap) { nudge = -20; say('partner', '(…She said come up.)', '（……上がって、だって）', 1.8); continue; }
    if (tap === 'greet') {
      H.verbs([{ id: 'gShort', label: UI.gShort, key: '1' }, { id: 'gLong', label: UI.gLong, key: '2' }, { id: 'gHome', label: UI.gHome, key: '3' }, { id: 'back', label: UI.back, key: '4' }]);
      let c = null; await ctx.until(() => (c = H.takeTap()));
      H.verbs([]);
      if (c === 'gShort') {
        await talk('player', 'Nice to meet you. I’m Takahashi.', 'はじめまして。高橋です。', 1.8);
        if (!greeted) { greeted = 'short'; mother.gesture('nod'); mother.s.smile = Math.max(mother.s.smile, 0.5); record('shortHello', true, 'mother', 'Short and clear. I like him.', 'はきはきして、感じがいいわ。'); }
      } else if (c === 'gLong') {
        say('player', 'Today, on this most auspicious day, I humbly thank you for inviting me. My name is Takahashi, and Misaki and I have been—', '本日はお日柄もよく、お招きいただきまして誠にありがとうございます。わたくし高橋と申しまして、美咲さんとは——', 3.4);
        await ctx.wait(2.6); H.mark(mother, '…', 1.8); H.mark(partner, '💦', 1.8);
        await talk('mother', 'Ah— um… please, come up first?', 'あ、あの……まずは、上がって？', 1.8);
        dozo = true;
        if (!greeted) { greeted = 'long'; record('shortHello', false, 'mother', 'A whole speech in the doorway… and it’s cold out here.', '玄関で長々と……寒いのに。', 'long'); }
        await talk('partner', '(That’s the one for the ROOM!)', '（それ、部屋でやるやつ！）', 1.8);
      } else if (c === 'gHome') {
        await talk('player', 'I’m home!', 'ただいま！', 1.2);
        H.mark(mother, '!?', 1.6); await talk('mother', '…W-welcome back?', '……お、おかえり？', 1.6);
        await talk('partner', 'Too soon!', '気が早い！', 1.2);
        if (!greeted) { greeted = 'home'; bonus.push('tadaima'); record('shortHello', false, 'mother', '“I’m home”? Already one of the family, is he?', '「ただいま」って……もう家族のつもり？', 'home'); }
      }
      domaVerbs(); continue;
    }
    if (tap === 'up') {
      H.verbs([{ id: 'upFront', label: UI.upFront, key: '1' }, { id: 'upBack', label: UI.upBack, key: '2' }, { id: 'back', label: UI.back, key: '3' }]);
      let c = null; await ctx.until(() => (c = H.takeTap()));
      if (c === 'back') { domaVerbs(); continue; }
      H.verbs([]);
      stepped = true; bowAllowed = false;
      // 下げたままなら上げる
      await ctx.until(() => player.s.bow < 2); evalBow();
      if (!ep) record('bowDepth', false, 'mother', 'No bow at all… straight in.', 'お辞儀もなしに、すっと……。', 'noBow');
      if (!greeted) record('shortHello', false, 'mother', 'He came in without even saying his name.', '名前も言わずに上がってきたわ。', 'noName');
      if (!dozo) { record('waitDozo', false, 'mother', 'I hadn’t even said “dōzo” yet…', 'まだ「どうぞ」って言ってないのに……。', 'noDozo'); await reactQ; say('mother', 'Oh— d-dōzo…', 'あ……ど、どうぞ。', 1.4); }
      else record('waitDozo', true, 'mother', 'He waited until I said “dōzo”.', '「どうぞ」を待ってくれたわね。');
      dozo = true;
      await ctx.wait(0.3);
      say('player', 'Ojama shimasu.', 'お邪魔します。', 1.4);
      const z0 = player.pos.z;
      if (c === 'upBack') {
        await ctx.tween(0.45, u => { player.yaw = PI * u; });
        await ctx.tween(0.7, u => { player.pos.z = z0 + (0.25 - z0) * u; player.pos.y = G + (0 - G) * Math.min(1, u * 1.4) + Math.sin(u * PI) * 0.05; });
        socks(ctx, { partner: false });
        for (const [s, x] of [[shoeL, -0.18], [shoeR, -0.06]]) { s.obj.visible = true; s.free = false; s.pos.set(x, G, -0.12); s.obj.rotation.set(0, PI, 0); }
        H.mark(mother, '…', 2); mother.s.worry = 0.4;
        aside('(Right in front of Mom: your backside.)', '（お母さんの目の前に、あなたのお尻……）', 2.2);
        record('faceFront', false, 'mother', 'Oh. He came up showing me his backside…', 'あら、お尻を向けて上がるのね……。', 'back');
        await ctx.wait(1.4);
        await ctx.tween(0.45, u => { player.yaw = PI * (1 - u); });
      } else {
        await ctx.tween(0.7, u => { player.pos.z = z0 + (0.25 - z0) * u; player.pos.y = G + (0 - G) * Math.min(1, u * 1.4) + Math.sin(u * PI) * 0.05; player.s.speed = 0.5; });
        player.s.speed = 0;
        socks(ctx, { partner: false });
        // 脱いだ靴は、つま先が家の中を向いたまま
        shoeL.obj.visible = shoeR.obj.visible = true; shoeL.free = shoeR.free = false;
        shoeL.pos.set(-0.2, G, -0.18); shoeL.obj.rotation.set(0, 0.25, 0);
        shoeR.pos.set(-0.05, G, -0.24); shoeR.obj.rotation.set(0, -0.2, 0);
        record('faceFront', true, 'mother', 'He came up facing me. Nice and natural.', '前を向いて、すっと上がったわね。');
      }
    }
  }
  await reactQ;
  stopHook(); mother.s.bow = 0;

  // ---------- 場面2：上がり口（靴をどうする？） ----------
  st.phase = 'shoes';
  ctx.shot([0.12, 1.25, -1.32], [-0.02, 0.2, 0.05], { fov: 56, speed: 3 });
  player.lookAt(null, 0); player.turnTo(-0.12, -0.3); player.yaw = PI * 0.92;
  // 美咲さんは、前を向いて上がり、ひざをついて靴を直し、右はしに寄せる（見ていれば手本になる）
  const pdemo = (async () => {
    await ctx.wait(1.2);
    partner.lookAt(null, 0);
    await ctx.tween(0.7, u => { partner.pos.z = -0.62 + (0.32 + 0.62) * u; partner.pos.x = 0.32 + 0.08 * u; partner.pos.y = G + (0 - G) * Math.min(1, u * 1.4); partner.s.speed = 0.5; });
    partner.s.speed = 0; socks(ctx, {});
    for (const [s, x] of [[pshoeL, 0.33], [pshoeR, 0.46]]) { s.obj.visible = true; s.free = false; s.pos.set(x, G, -0.2); s.obj.rotation.set(0, 0, 0); }
    partner.yaw = PI - 0.5; partner.s.seatedTarget = 1;
    await ctx.wait(0.8);
    ctx.sfx.play('set', 0.5);
    for (const [s, x] of [[pshoeL, 0.36], [pshoeR, 0.48]]) { s.pos.set(x, G, -0.24); s.obj.rotation.set(0, PI, 0); }
    await ctx.wait(0.5); partner.s.seatedTarget = 0;
    await ctx.wait(0.6); partner.yaw = 0.3;
  })();
  await ctx.wait(0.6);
  // お母さんがスリッパを出す
  say('mother', 'Here, slippers.', 'スリッパ、どうぞ。', 1.6);
  K.slipA.visible = true; K.slipA.position.set(-0.12, 0, 0.62); K.slipA.rotation.set(0, 0, 0);
  K.slipB.visible = true; K.slipB.position.set(0.44, 0, 0.62); K.slipB.rotation.set(0, 0, 0);
  ctx.sfx.play('set', 0.4);
  H.verbs([{ id: 'fix', label: UI.fixShoes, key: '1' }, { id: 'go', label: UI.goIn, key: '2' }]);
  let sc = null;
  await ctx.until(() => (sc = H.takeTap()));
  H.verbs([]);
  const judgeShoes = (yaw, x) => {
    const out = yawErr(yaw, PI) < 0.6, inward = yawErr(yaw, 0) < 0.8, side = Math.abs(x + 0.12) > 0.2;
    if (out && side) { record('shoes', true, 'mother', 'Toes out, tucked to the side. Raised well, this one.', 'まあ、はしにきちんと。いいお家で育ったのね。'); mother.s.smile = 0.6; return true; }
    if (out) record('shoes', false, 'mother', 'Right direction… but the middle is where people walk.', '向きはいいけど、真ん中は通り道なのよね。', 'shoesMid');
    else if (inward) record('shoes', false, 'mother', '…He turned them to point INTO the house?', '……わざわざ、家のほうに向けて置き直した？', 'shoesIn');
    else record('shoes', false, 'mother', 'Sideways… interesting.', '横向き……？', 'shoesSide');
    return false;
  };
  let shoesOk = false;
  if (sc === 'fix') {
    // ひざをついて、靴を回して、置く場所を選ぶ（向きの目安は出さない）
    st.phase = 'fixShoes';
    player.yaw = PI; player.s.seatedTarget = 1;
    ctx.shot([-0.05, 0.95, -1.12], [-0.12, G + 0.05, -0.2], { fov: 52, speed: 3 });
    const c = V3((shoeL.pos.x + shoeR.pos.x) / 2, G, -0.22);
    let yaw = (shoeL.obj.rotation.y + shoeR.obj.rotation.y) / 2;
    const setPair = () => { for (const [s, dx] of [[shoeL, -0.06], [shoeR, 0.06]]) { s.pos.set(c.x + Math.cos(yaw) * dx, G, c.z - Math.sin(yaw) * dx); s.obj.rotation.set(0, yaw, 0); } };
    setPair(); ctx.sfx.play('rustle', 0.5);
    H.verbs([{ id: 'rotL', label: UI.rotL, key: 'q', hold: true, icon: '⟲' }, { id: 'rotR', label: UI.rotR, key: 'e', hold: true, icon: '⟳' },
      { id: 'putL', label: UI.putL, key: '1' }, { id: 'putC', label: UI.putC, key: '2' }, { id: 'putR', label: UI.putR, key: '3' }]);
    let put = null;
    await ctx.until(dt => {
      const r = (H.isHeld('rotL') ? 1 : 0) - (H.isHeld('rotR') ? 1 : 0);
      if (r) { yaw += r * 2.0 * dt; setPair(); }
      window.__shosa.gk.shoeYaw = yaw;
      put = H.takeTap(); return put && put.startsWith('put');
    });
    H.verbs([]);
    // カメラは戸の側から家の中を見ている：画面の左＝美咲さんの靴のほう（+x）、右＝はし（-x）
    const x = put === 'putL' ? 0.13 : put === 'putC' ? -0.12 : -0.55;
    const c0 = c.clone(); await ctx.tween(0.35, u => { c.x = c0.x + (x - c0.x) * u; setPair(); });
    ctx.sfx.play('set', 0.6);
    shoesOk = judgeShoes(yaw, x);
    await ctx.wait(0.4); player.s.seatedTarget = 0; await ctx.wait(0.6);
  } else {
    const yaw = shoeL.obj.rotation.y, x = (shoeL.pos.x + shoeR.pos.x) / 2;
    if (yawErr(yaw, PI) < 0.6) judgeShoes(yaw, x);
    else { record('shoes', false, 'mother', 'Left them as they fell… I’ll fix them later.', '靴はそのまま……あとで直しておきましょ。', 'shoesLeft'); }
    await reactQ; mother.lookAt(shoeL.obj);
    aside('(Mom glanced at your shoes.)', '（お母さんが、ちらっと靴を見た）', 2.0);
    await ctx.wait(1.6); mother.lookAt(player);
  }
  await reactQ; await pdemo;

  // ---------- 場面3：廊下 → 和室（歩く・またぐ・スリッパ） ----------
  st.phase = 'hall';
  if (!shoesOk && !(rec.shoes && rec.shoes.ok)) {
    // お母さんが、だまって直す（あなたが廊下に出たあとで）
    for (const [s, x] of [[shoeL, -0.6], [shoeR, -0.48]]) { s.pos.set(x, G, -0.24); s.obj.rotation.set(0, PI, 0); }
  }
  player.yaw = 0; player.s.seatedTarget = 0; player.pos.set(-0.12, 0, 0.62);
  ctx.place(partner, 0.42, 0, 0.62, 0, 0);
  let slipOn = true; K.slipA.position.set(-0.12, 0, 0.62);
  K.slipB.visible = false;
  ctx.place(mother, -0.55, 0, 1.0, 0, 0);
  ctx.rig.followActor(player, [0.16, 1.95, -1.05], [0, 0.1, 1.15], { fov: 50 });
  say('mother', 'This way. My husband is waiting.', 'こちらへどうぞ。主人が待ってるわ。', 2.0);
  const mwalk = ctx.walkTo(mother, -0.62, 1.6, 0.6, 0.2).then(() => { mother.turnTo(-0.1, 1.9); mother.lookAt(player); });
  // 美咲さんが先に行く：畳の前でスリッパをぬぎ、敷居をまたいで入る
  let pSlip = { x: 0.42, z: 0.62, on: true };
  const pgo = (async () => {
    await ctx.wait(0.8);
    await ctx.walkTo(partner, 0.42, 1.8, 0.5);
    partner.yaw = 0; await ctx.wait(0.3);
    pSlip.on = false; K.slipB.visible = true; K.slipB.position.set(0.42, 0, 1.8); K.slipB.rotation.set(0, 0, 0); ctx.sfx.play('set', 0.4);
    await ctx.wait(0.4);
    const z0 = partner.pos.z; await ctx.tween(0.42, u => { partner.pos.z = z0 + 0.5 * u; partner.pos.y = Math.sin(u * PI) * 0.08; });
    partner.pos.y = 0; ctx.sfx.play('step', 0.5);
    await ctx.walkTo(partner, 0.42, 2.42, 0.45);
    partner.turnTo(-0.36, 4.62);
  })();
  father.lookAt(player);
  H.verbs([{ id: 'walk', label: UI.walk, key: ' ', hold: true }, { id: 'stride', label: UI.stride, key: '1' }, { id: 'slip', label: UI.slipOff, key: '2' }]);
  let hop = 0, hopFrom = 0, hopTo = 0, stepAcc = 0, idleT = 0, nudged = 0, steppedOn = false, crossed = false;
  const Z0 = ROOM.z0, ZEND = 2.46;
  await ctx.until(dt => {
    if (reacting) { player.s.speed = 0; return false; }
    const tap = H.takeTap();
    if (tap === 'slip' && slipOn && hop === 0) {
      slipOn = false; ctx.sfx.play('set', 0.5);
      K.slipA.position.set(player.pos.x, 0, player.pos.z - 0.05); K.slipA.rotation.set(0, 0, 0);
      H.verbs([{ id: 'walk', label: UI.walk, key: ' ', hold: true }, { id: 'stride', label: UI.stride, key: '1' }]);
    }
    if (tap === 'stride' && hop === 0) { hop = 1; hopFrom = player.pos.z; hopTo = Math.min(ZEND, hopFrom + 0.48); ctx.sfx.play('whoosh', 0.4); }
    const zPrev = player.pos.z;
    if (hop > 0) {
      hop = Math.max(0, hop - dt / 0.42); const u = 1 - hop;
      player.pos.z = hopFrom + (hopTo - hopFrom) * u; player.pos.y = Math.sin(u * PI) * 0.08; player.s.speed = 0.4;
      if (hop === 0) { player.pos.y = 0; ctx.sfx.play('step', 0.7); if (Math.abs(player.pos.z - Z0) < 0.05) steppedOn = true; }
      idleT = 0;
    } else if (H.isHeld('walk')) {
      const v = 0.55; player.pos.z = Math.min(ZEND, player.pos.z + v * dt); player.s.speed = v; idleT = 0;
      stepAcc += v * dt; if (stepAcc > 0.34) { stepAcc = 0; ctx.sfx.play('step', 0.45); }
      if (zPrev < Z0 - 0.02 && player.pos.z >= Z0 - 0.02) steppedOn = true;   // 歩いて敷居をこえた＝ふんだ
    } else { player.s.speed = 0; idleT += dt; }
    if (slipOn) { K.slipA.position.set(player.pos.x, player.pos.y, player.pos.z); K.slipA.rotation.set(0, player.yaw, 0); }
    // 敷居
    if (steppedOn && !rec.shikii) {
      ctx.sfx.play('creak'); mother.gesture('flinch', 0.6);
      aside('(Creeeak.)', '（ぎしっ）', 1.2);
      record('shikii', false, 'father', '…Right on the threshold. Creak.', '……敷居を、ぎしっと。', 'shikii');
    }
    // 畳の部屋に入った
    if (!crossed && player.pos.z > Z0 + 0.04 && hop === 0) {
      crossed = true;
      if (!rec.shikii) record('shikii', true, 'father', 'He stepped over the threshold. Hmm, not bad.', '敷居をまたいだな。ふむ。');
      if (slipOn) { record('slippers', false, 'father', 'Slippers on the tatami. On MY tatami.', 'スリッパのまま、畳に上がってきおった。', 'slippers'); }
      else record('slippers', true, 'father', 'Socks on the tatami. He knows.', 'ちゃんとスリッパをぬいできたな。');
    }
    if (idleT > 8 && nudged < 1) { nudged++; say('partner', '(Come on in.)', '（おいでよ）', 1.6); }
    window.__shosa.gk.z = player.pos.z; window.__shosa.gk.slipOn = slipOn;
    return player.pos.z >= ZEND - 0.03 && hop === 0;
  });
  await reactQ;
  H.verbs([]); player.s.speed = 0;
  if (slipOn) { slipOn = false; K.slipA.position.set(player.pos.x, 0, player.pos.z); }
  await ctx.walkTo(player, -0.36, 2.42, 0.45);
  player.turnTo(-0.36, 4.62); player.s.seatedTarget = 1;
  await Promise.race([pgo, ctx.wait(2.5)]); await mwalk;
  // ---------- おしまい：お父さん ----------
  st.phase = 'end';
  ctx.shot([-0.62, 1.05, 3.1], [-0.36, 0.86, 4.62], { fov: 40, speed: 3 });
  const ok = Object.values(rec).filter(r => r.ok).length;
  father.s.smile = ok >= 7 ? 0.6 : 0; father.s.worry = ok <= 3 ? 0.6 : 0;
  await ctx.wait(0.8);
  if (ok === RULES.length) { await bigReact(father, SHOUT.joy, true); await talk('father', 'Mm. Have a seat.', 'うむ。まあ、座りなさい。', 2.0); }
  else if (ok >= 7) await talk('father', 'Mm. Have a seat.', 'うむ。まあ、座りなさい。', 2.0);
  else if (ok >= 4) await talk('father', '…Have a seat.', '……まあ、座りなさい。', 2.0);
  else await talk('father', '……Sit.', '…………座りなさい。', 2.0);
  await ctx.wait(0.4);
  H.verbs(null); H.show(false);
  return { day, rec, bonus, ok };
}
