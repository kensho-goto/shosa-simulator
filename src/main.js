// 本体：読み込み → タイトル → 場面を進める → 結果。やり直し・保存・設定。
import * as THREE from 'three';
import { createRenderer, loadEnvironment, CameraRig } from './render.js';
import { toonify, CartoonHead, LOOKS, outlineRenderer, sockify, flattenBody } from './toon.js';
import { buildHouse, GENKAN, setLite } from './env.js';
import { loadModels, Actor } from './actor.js';
import { Prop, floorHeight, makeShoe, makeGift, makeBag, makeCup, makeSaucer, makeCloth, makeStain } from './props.js';
import { Input } from './input.js';
import { Hud } from './hud.js';
import { Touch, isTouch } from './touch.js';
import { Sound, Music } from './audio.js';
import { Clip } from './clip.js';
import { Runner, Story, Abort, grade } from './story.js';
import * as SAVE from './save.js';
import { SCENE, STEPS, FINDS } from './sceneA.js';
import { runParty, GAMES, T as PT, setLang, rankOf, VERDICT } from './party.js';
import { runGenkan, RULES as GK_RULES, VISITS as GK_VISITS, VISIT_FREE as GK_FREE, SHOUT as GK_SHOUT, SHOUT_KEYS as GK_KEYS, roadHTML as gkRoad, roadAt, VISIT_DAILY as GK_DAILY, todayKey } from './genkan.js';

const $ = id => document.getElementById(id);
const data = SAVE.load();
// スマホは、はじめは軽い画質にする（設定で変えられる）
if (isTouch() && !data.settings.qualityChosen) data.settings.quality = 'low';
const R = createRenderer($('view'), data.settings.quality);
const rig = new CameraRig(R.camera);
const input = new Input($('view'));
const hud = new Hud();
hud.input = input;
const touch = new Touch(input, { onPause: () => { if (mode === 'play') togglePause(); } });
hud.touch = touch;
const sfx = new Sound();
sfx.music = new Music(sfx);
const runner = new Runner();
const story = new Story(FINDS);
const NAMES = { father: '父', mother: '母', partner: '美咲', player: 'あなた' };

let house, actors, props = {}, stains = [];
let mode = 'loading', paused = false, curIndex = 0, curToken = null, pending = null;
let hooks = [];
let partyOn = false;   // 所作パーティーを遊んでいる

// ---------------- 読み込み ----------------
async function boot() {
  const toonStyle = data.settings.style !== 'real'; setLite(toonStyle);
  await Promise.all([loadModels(null, { hi: data.settings.quality === 'high', toon: toonStyle }), loadEnvironment(R)]);
  house = buildHouse(R.scene, R.renderer);
  R.setQuality(data.settings.quality);
  actors = {
    player: new Actor(R.scene, { person: 'Business_Male_02', height: 1.72, name: 'player' }),
    partner: new Actor(R.scene, { person: 'Female_Adult_11', height: 1.6, name: 'partner' }),
    father: new Actor(R.scene, { person: 'Male_Adult_03', height: 1.7, name: 'father' }),
    mother: new Actor(R.scene, { person: 'Business_Female_03', height: 1.56, name: 'mother' }),
  };
  const mk = (k, obj, opt = {}) => { R.scene.add(obj); props[k] = new Prop(obj, { name: k, floor: floorAt, ...opt }); return props[k]; };
  mk('shoeL', makeShoe('#3a2418', 1), { height: 0.09 }); mk('shoeR', makeShoe('#3a2418', -1), { height: 0.09 });
  mk('pshoeL', makeShoe('#7a2f2a', 1)); mk('pshoeR', makeShoe('#7a2f2a', -1));
  props.pshoeL.obj.scale.setScalar(0.86); props.pshoeR.obj.scale.setScalar(0.86);
  mk('gift', makeGift()); mk('bag', makeBag()); mk('cloth', makeCloth());
  for (const k of ['player', 'partner', 'father', 'mother']) { mk('saucer_' + k, makeSaucer()); mk('cup_' + k, makeCup(k === 'father' ? '#5a4a3a' : '#4f6b5a')); props['cup_' + k].level = 0.8; }
  if (data.settings.style !== 'real') applyToon();
  applySettings();
  $('loading').classList.add('hide');
  setupMenus();
  showTitle();
  requestAnimationFrame(loop);
}
// アニメ風：段のある陰影・ふち線・大きな目・明るい光（見本：明るい昼の色、はっきりした表情）
let toonCache = null;
function applyToon() {
  const r = R.renderer;
  r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.12;
  // アニメ風の材質は、部屋の面光源や環境光を使わないので、空と床の光・日の光を足す
  const hemi = new THREE.HemisphereLight('#ffffff', '#e8dcc8', 2.0); R.scene.add(hemi);
  R.scene.traverse(o => { if (o.isPointLight) o.intensity *= 0.35; });
  const sun = new THREE.DirectionalLight('#fffaf0', 1.9); sun.position.set(-2.5, 4.5, 1.2); sun.target.position.set(0, 0.4, 2.6);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 4, bottom: -3, near: 0.5, far: 12 }); sun.shadow.radius = 2;
  R.scene.add(sun, sun.target);
  for (const [k, a] of Object.entries(actors)) a.cartoon = new CartoonHead(a, LOOKS[k]);
  toonCache = toonify(R.scene);
  // 家の中なので、みんな靴下（美咲さんはブーツなので、すねの下まで）
  for (const [k, a] of Object.entries(actors)) sockify(a, { calf: k === 'partner' ? 0.22 : 0 });
  if (data.settings.flatBody !== '0') for (const [k, a] of Object.entries(actors)) { try { flattenBody(a, LOOKS[k]); } catch (e) { console.warn('flattenBody', e); } }
  for (const p of Object.values(props)) if (p.mats) p.mats = p.mats.map(m => toonCache.get(m) || m);
  const fx = outlineRenderer(r);
  R.ao.enabled = false;
  // 小窓（横から見た自分など）：R.pip = { cam, x, y, w, h } があれば、本画面のあとに重ねて描く
  R.render = () => {
    fx.render(R.scene, R.camera);
    const P = R.pip; if (!P) return;
    const sz = r.getSize(new THREE.Vector2());
    r.setScissorTest(true); r.setScissor(P.x, P.y, P.w, P.h); r.setViewport(P.x, P.y, P.w, P.h);
    fx.render(R.scene, P.cam);
    r.setScissorTest(false); r.setViewport(0, 0, sz.x, sz.y);
  };
  R.toon = true;
  document.body.classList.add('toon');
}
// あとから作られる物（こぼれたしみなど）もアニメ風に
export function toonLater(obj) { if (R.toon) toonify(obj, toonCache); }
function floorAt(x, z) {
  if (Math.abs(x) < 0.75 && z > 3.31 && z < 4.21) return 0.33;
  return floorHeight(x, z);
}

// ---------------- 毎フレーム ----------------
let last = performance.now();
let timeScale = 1, slowUntil = 0;   // 大事件のときのスローモーション
function loop(now) {
  const real = Math.min(0.05, (now - last) / 1000); last = now;
  if (now > slowUntil) timeScale = 1;
  const dt = real * timeScale;
  if (!paused) {
    runner.tick(dt);
    for (const h of hooks.slice()) h.fn(dt);
    if (actors) { const tk = window.__shosa.ctx && window.__shosa.ctx.talking; const sp = tk && actors[tk]; for (const [k, a] of Object.entries(actors)) { a.s.talking = tk === k; a.s.idleLook = sp ? (sp === a ? (k === 'player' ? actors.partner : actors.player) : sp) : null; a.update(dt); } }
    if (mode === 'title') titleCam(dt);
  }
  rig.update(paused ? 0 : real);
  hud.update(real);
  if (input.hit('escape') && mode === 'play') togglePause();
  if (input.hit('r') && mode === 'play' && !paused && !partyOn) retryStep();
  input.endFrame();
  R.render();
  window.__shosa.fps = 0.95 * (window.__shosa.fps || 60) + 0.05 / Math.max(real, 1e-3);
  requestAnimationFrame(loop);
}
let tt = 0;
function titleCam(dt) {
  tt += dt;
  if (R.toon) { rig.goalPos.set(1.5, 1.08 + Math.sin(tt * 0.1) * 0.02, 3.9 + Math.sin(tt * 0.08) * 0.08); rig.goalLook.set(-0.39, 0.82, 3.25); rig.speed = 0.6; return; }
  rig.goalPos.set(1.42 + Math.sin(tt * 0.08) * 0.12, 1.12, 2.12); rig.goalLook.set(-0.35, 0.62, 4.1); rig.speed = 0.6;
}

// ---------------- ステップの道具箱（ctx） ----------------
function makeCtx(token, step) {
  const local = [];
  const ctx = {
    token, step, R, rig, hud, input, sfx, story, actors, props, house,
    get assist() { return data.settings.assist === '1'; },
    get easy() { return data.settings.controls !== 'pro'; },
    get guide() { return data.settings.guide === 'on'; },
    until: cond => runner.until(token, cond),
    wait: sec => { let t = 0; return runner.until(token, dt => (t += dt) >= sec); },
    every(fn) { const h = { fn }; hooks.push(h); local.push(h); return () => { hooks = hooks.filter(x => x !== h); }; },
    onAbort(fn) { ctx._abortFns = (ctx._abortFns || []); ctx._abortFns.push(fn); },
    place(a, x, y, z, yaw, seated) { a.pos.set(x, y, z); a.yaw = yaw; a.s.seated = a.s.seatedTarget = seated; a.s.bow = 0; a.s.lean = 0; a.s.speed = 0; a.s.wobble = 0; a.reach('L', null); a.reach('R', null); a.s.reachW.L = a.s.reachW.R = 0; a.lookAt(null, 0); },
    shot: (pos, look, opt) => rig.shot(pos, look, opt),
    say(who, text, sec = 2.4) { hud.say(NAMES[who] || who, text, sec + 0.3); talkLook(who); },
    aside(text, sec = 2.2) { hud.aside(text, sec); },
    _talkGen: 0,
    async talk(who, text, sec = 2.4) {
      const g = ++ctx._talkGen; ctx.talking = who;
      ctx.say(who, text, sec);
      let t = 0;
      await runner.until(token, dt => (t += dt) >= sec || ctx._talkGen !== g);
      if (ctx._talkGen === g) ctx.talking = null;
    },
    cutTalk() { ctx._talkGen++; ctx.talking = null; hud.clearSay(); },
    objective: html => hud.objective(html),
    tween(sec, fn) { let t = 0; return runner.until(token, dt => { t += dt; fn(Math.min(1, t / sec)); return t >= sec; }); },
    fade(sec) { const el = fadeEl(); el.style.transition = `opacity ${Math.abs(sec)}s`; el.style.opacity = sec > 0 ? 1 : 0; return ctx.wait(Math.abs(sec)); },
    marker(x, z) {
      const m = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.19, 40), new THREE.MeshBasicMaterial({ color: '#ffe0a0', transparent: true, opacity: 0.35, depthWrite: false }));
      m.rotation.x = -Math.PI / 2; m.position.set(x, 0.004, z); R.scene.add(m);
      const stop = ctx.every(dt => { m.material.opacity = 0.22 + 0.12 * Math.sin(performance.now() / 300); });
      return { remove() { stop(); R.scene.remove(m); } };
    },
    walkTo(a, x, z, speed = 0.7, delay = 0) {
      let t = 0;
      return runner.until(token, dt => {
        t += dt; if (t < delay) return false;
        const d = new THREE.Vector3(x - a.pos.x, 0, z - a.pos.z); const L = d.length();
        if (L < 0.03) { a.s.speed = 0; a.yaw = 0; return true; }
        d.normalize(); a.yaw = Math.atan2(d.x, d.z);
        const s = Math.min(L, speed * dt); a.pos.addScaledVector(d, s); a.s.speed = speed; return false;
      });
    },
    find(id) {
      const f = story.find(id);
      if (f) {
        hud.toast(data.finds[id] ? '珍事' : '珍事を発見', f.name); data.finds[id] = (data.finds[id] || 0) + 1; SAVE.save(data);
        if (ctx.easy) { hud.stamp(f.name, 'funny'); sfx.play('boing', 0.8); rig.shake = Math.max(rig.shake || 0, 0.015); } else sfx.play('awk', 0.5);
      }
    },
    addStain(x, y, z) { const m = makeStain(); m.position.set(x, y, z); R.scene.add(m); stains.push(m); return m; },
    removeStain(m) { if (!m) return; R.scene.remove(m); stains = stains.filter(s => s !== m); },
    clearStains() { for (const s of stains) R.scene.remove(s); stains = []; },
    toon: obj => toonLater(obj),
    slowmo(scale, sec) { timeScale = scale; slowUntil = performance.now() + sec * 1000; },
    hideCups(h) { for (const k of ['player', 'partner', 'father', 'mother']) { props['cup_' + k].obj.visible = !h; props['saucer_' + k].obj.visible = !h; } },
  };
  ctx.cleanup = () => { for (const h of local) hooks = hooks.filter(x => x !== h); (ctx._abortFns || []).forEach(f => { try { f(new Abort()); } catch (e) { /* */ } }); };
  return ctx;
}
function talkLook(who) {
  const a = actors[who]; if (!a) return;
  for (const [k, b] of Object.entries(actors)) if (k !== who && k !== 'player' && b.s.lookW > 0) b.lookAt(a);
}
function fadeEl() {
  let el = $('fade');
  if (!el) { el = document.createElement('div'); el.id = 'fade'; Object.assign(el.style, { position: 'fixed', inset: 0, background: '#000', opacity: 0, pointerEvents: 'none', zIndex: 5 }); document.body.appendChild(el); }
  return el;
}

// ---------------- 進行 ----------------
let only = false;   // その場面だけ遊ぶ（タイトルの「お茶の間60秒」）
async function playFrom(index, opt = {}) {
  mode = 'play'; paused = false; showScreen(null); hud.show(true);
  fadeEl().style.opacity = 0;
  only = !!opt.only;
  if (index === 0 || only) story.reset();
  sfx.ensure();
  let i = index;
  while (i < SCENE.steps.length) {
    const st = SCENE.steps[i]; curIndex = i;
    data.progress[SCENE.id] = Math.max(data.progress[SCENE.id] || 0, i); SAVE.save(data);
    resetStep(st.id);
    const token = { alive: true }; curToken = token;
    const ctx = makeCtx(token, st.id); window.__shosa.ctx = ctx;
    hud.chapter(`${SCENE.chapter}　${SCENE.title}`, st.title);
    hud.objective(''); hud.keys([]); hud.choices(null); hud.meter(false); hud.gauge(false); hud.clearSay(); for (const A of Object.values(actors)) { A.s.worry = 0; A.s.smile = 0; }
    try {
      // 土間（玄関）にいる間は靴のまま、上がったら靴下
      for (const [k, A] of Object.entries(actors)) if (A.sockOn) A.sockOn.value = st.id === 'A1' && (k === 'player' || k === 'partner') ? 0 : 1;
      STEPS[st.id].setup(ctx);
      await STEPS[st.id].run(ctx);
      story.done[st.id] = true;
      i++;
      if (only) break;
    } catch (e) {
      if (!(e instanceof Abort)) { console.error(e); hud.aside('（うまく動かなかったので、このところをやり直します）', 3); i = curIndex; await new Promise(r => setTimeout(r, 1200)); }
      else if (pending === 'quit') { pending = null; ctx.cleanup(); return; }
      else if (pending === 'retry') { pending = null; }
    } finally { token.alive = false; ctx.cleanup(); }
    hud.mood(story.mood);
  }
  if (only) { showResult(); return; }
  data.progress[SCENE.id] = SCENE.steps.length; SAVE.save(data);
  showResult();
}
// ---------------- 所作パーティー ----------------
async function playParty() {
  if (curToken) { pending = 'quit'; curToken.alive = false; runner.tick(0); }
  await new Promise(r => setTimeout(r, 30));
  pending = null;
  mode = 'play'; paused = false; showScreen(null); hud.show(true); partyOn = true; document.body.classList.add('in-party');
  fadeEl().style.opacity = 0; sfx.ensure();
  hud.objective(''); hud.keys([]); hud.choices(null); hud.meter(false); hud.gauge(false); hud.clearSay();
  const token = { alive: true }; curToken = token;
  const ctx = makeCtx(token, 'party'); window.__shosa.ctx = ctx;
  let res = null;
  try {
    res = await runParty(ctx, { lang: data.settings.lang, mark: (id, ok) => { const b = data.book[id] || (data.book[id] = { seen: 0, ok: 0 }); b.seen++; if (ok) b.ok++; SAVE.save(data); } });
  } catch (e) {
    if (!(e instanceof Abort)) console.error(e);
  } finally { token.alive = false; ctx.cleanup(); partyOn = false; document.body.classList.remove('in-party'); $('party').hidden = true; document.body.classList.remove('partying'); }
  if (pending === 'quit') { pending = null; return; }
  if (res) showPartyEnd(res);
}
// ---------------- 玄関（試作）：答えを見せず、反応から気づく ----------------
//  訪問1〜7 → おまかせの日。合格するまで同じ訪問をくり返す（日がふえる）。反応は図鑑に集まる。
let gkDay = 0, gkLast = null, gkClip = null;
// 図鑑の写真（小さな jpeg）。セーブとは別の場所に、この端末だけ
const GK_THUMB = 'shosa.gkthumb';
const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const gkThumbs = () => { try { return JSON.parse(localStorage.getItem(GK_THUMB) || '{}'); } catch (_) { return {}; } };
const gkSnap = (k, img) => { try { const t = gkThumbs(); if (!t[k]) { t[k] = img; localStorage.setItem(GK_THUMB, JSON.stringify(t)); } } catch (_) { /* いっぱいなら、あきらめる */ } };
const GK_LAST = GK_VISITS.length + 1;     // おまかせの日の番号
const gkData = () => {
  const g = data.genkan || (data.genkan = {}); g.days = g.days || 0; g.got = g.got || {}; g.seen = g.seen || {}; g.visit = g.visit || 1; g.cleared = g.cleared || 0;
  // 古い番号（訪問1〜5・おまかせ6）を、新しい番号（1〜7・おまかせ8）へ読みかえる
  if ((g.ver || 0) < 3) { const M = { 1: 1, 2: 4, 3: 5, 4: 6, 5: 7, 6: GK_LAST }; g.visit = M[g.visit] || 1; g.cleared = g.cleared ? (M[g.cleared] || 0) : 0; g.ver = 3; }
  return g;
};
const gkVisit = n => n >= GK_LAST ? GK_FREE : GK_VISITS[Math.max(1, n) - 1];
async function playGenkan(how) {
  if (curToken) { pending = 'quit'; curToken.alive = false; runner.tick(0); }
  await new Promise(r => setTimeout(r, 30));
  pending = null;
  const g = gkData();
  const urlV = +new URLSearchParams(location.search).get('visit') || 0;
  let visit = null;
  const daily = how === 'daily' || (how === 'next' && gkLast && gkLast.visit.daily);
  if (daily) { const d = g.daily && g.daily.key === todayKey() ? g.daily : (g.daily = { key: todayKey(), best: null, max: 0, tries: 0 }); gkDay = d.tries + 1; visit = GK_DAILY; }
  else if (how === 'next') {
    if (gkLast && gkLast.pass) { g.visit = Math.min(GK_LAST, (gkLast.visit.free ? GK_LAST : gkLast.visit.n + 1)); gkDay = 1; }
    else gkDay += 1;
  } else { if (urlV) g.visit = Math.min(GK_LAST, urlV); gkDay = 1; }
  SAVE.save(data);
  mode = 'play'; paused = false; showScreen(null); hud.show(true); partyOn = true; document.body.classList.add('in-party');
  fadeEl().style.opacity = 0; sfx.ensure();
  hud.objective(''); hud.keys([]); hud.choices(null); hud.meter(false); hud.gauge(false); hud.clearSay();
  const token = { alive: true }; curToken = token;
  const ctx = makeCtx(token, 'genkan'); window.__shosa.ctx = ctx;
  let res = null;
  if (!gkClip) { gkClip = new Clip(R.renderer.domElement, sfx); window.__shosa.gkClip = gkClip; } gkClip.reset();
  try { res = await runGenkan(ctx, { clip: gkClip, onSnap: gkSnap, lang: data.settings.lang, day: gkDay, visit: visit || gkVisit(g.visit), seen: g.seen, cleared: g.cleared }); }
  catch (e) { if (!(e instanceof Abort)) console.error(e); }
  finally { token.alive = false; ctx.cleanup(); partyOn = false; document.body.classList.remove('in-party', 'genkan', 'gk-react', 'gk-wait'); $('gk').hidden = true; }
  if (pending === 'quit') { pending = null; return; }
  if (res) showGenkanEnd(res);
}
function showGenkanEnd(res) {
  mode = 'result'; hud.show(false); gkLast = res;
  const en = data.settings.lang !== 'ja';
  const g = gkData(), V = res.visit;
  g.days += 1;
  for (const [id, r] of Object.entries(res.rec)) if (r.ok) g.got[id] = true;
  g.seen = { ...g.seen, ...res.seen };
  if (res.pass && !V.free) g.cleared = Math.max(g.cleared, V.n);
  let dailyNew = false;
  if (V.daily && g.daily) { g.daily.tries += 1; g.daily.max = res.maxScore; if (!res.sentOff && (g.daily.best == null || res.score > g.daily.best)) { g.daily.best = res.score; dailyNew = true; } }
  SAVE.save(data);
  const WHO = { mother: en ? 'Mom' : 'お母さん', father: en ? 'Dad' : 'お父さん' };
  const vName = V.daily ? `${PT(GK_DAILY.name)} ${todayKey()}` : V.free ? PT(GK_FREE.name) : (en ? `Visit ${V.n} “${PT(V.name)}”` : `訪問${V.n}「${PT(V.name)}」`);
  const dayWord = V.daily ? (en ? `Try ${res.day}` : `${res.day}回目`) : (en ? `Day ${res.day}` : `${res.day}日目`);
  $('geTitle').innerHTML = en ? `${esc(vName)} · ${esc(dayWord)} <small>What they were really thinking</small>` : `${esc(vName)}　${esc(dayWord)}　<small>みんなの心の声</small>`;
  const stamp = res.sentOff ? (en ? 'SENT HOME…' : '追い返された……') : res.pass ? (en ? 'PASSED!' : '合格！') : (en ? 'TRY AGAIN' : 'もう一度');
  $('geStamp').textContent = stamp; $('geStamp').className = res.sentOff ? 'off' : res.pass ? 'pass' : 'fail';
  $('geScore').innerHTML = `<b>${res.ok}</b><span>/ ${res.total}</span><small>${en ? 'manners you got right (pass: miss 1 at most)' : 'できた作法（合格は、まちがい1つまで）'}</small><em>${en ? 'Grace' : '所作点'} <b>${res.score}</b> / ${res.maxScore}${res.best ? `　${en ? 'Beautiful' : '見事'} ×${res.best}` : ''}</em>`;
  const rows = res.rules.map(id => GK_RULES.find(R => R.id === id)).map(R => ({ R, r: res.rec[R.id] })).sort((a, b) => (a.r ? (a.r.ok ? 1 : 0) : 2) - (b.r ? (b.r.ok ? 1 : 0) : 2));
  $('geList').innerHTML = rows.map(({ R, r }) => {
    if (!r) return `<div class="q"><i>？</i><p class="v">${en ? 'Not discovered yet.' : 'まだ気づいていない作法'}</p></div>`;
    const stars = r.ok ? `<s>${'★'.repeat(r.g || 2)}${'☆'.repeat(3 - (r.g || 2))}</s>` : '';
    return `<div class="${r.ok ? 'ok' : 'ng'}${r.g === 3 ? ' best' : ''}"><i>${r.ok ? '◎' : '✕'}</i><p class="v">${stars}<span>${WHO[r.who] || ''}</span>「${PT(r.voice)}」</p><p class="w"><b>${PT(R.name)}</b>${PT(R.why)}${gkSrc(R, en)}</p></div>`;
  }).join('');
  const have = GK_KEYS.filter(k => g.seen[k]).length;
  $('geBonus').innerHTML = `${en ? 'Reactions collected' : 'あつめた反応'} <b>${have}</b> / ${GK_KEYS.length}` + (res.newSeen.length ? `<em>${en ? `NEW +${res.newSeen.length}` : `新しい反応 +${res.newSeen.length}`}</em>` : '');
  let next;
  if (V.daily) next = (dailyNew ? (en ? 'New best for today! ' : '今日の自己ベスト更新！ ') : '') + (en ? `Today’s best: ${g.daily.best ?? '—'} / ${g.daily.max} (saved on this device only). A new challenge tomorrow.` : `今日の自己ベスト ${g.daily.best ?? '—'} / ${g.daily.max}（記録は、この端末だけ）。明日は、また別のお題。`);
  else if (res.pass && V.free) next = en ? 'On to another random day.' : '次の「おまかせの日」へ。';
  else if (res.pass && V.n >= GK_VISITS.length) next = en ? 'Every visit passed! From now on: random days — the conditions are drawn at random each time.' : '全部の訪問に合格！ ここからは「おまかせの日」（毎回くじで条件が変わる）。';
  else if (res.pass) next = en ? `Next: Visit ${V.n + 1} “${PT(GK_VISITS[V.n].name)}”` : `次は 訪問${V.n + 1}「${PT(GK_VISITS[V.n].name)}」`;
  else if (res.sentOff) next = en ? `Out of patience. Same visit, day ${res.day + 1}.` : `がまんが切れた。同じ訪問の ${res.day + 1}日目へ。`;
  else next = en ? `Same visit, day ${res.day + 1}: try again with what you know now.` : `同じ訪問の ${res.day + 1}日目：わかったことで、もう一度。`;
  $('geNext').innerHTML = (V.free || V.daily ? '' : gkRoad(roadAt(V), g.cleared >= 8 ? 2 : g.cleared >= 7 ? 1 : 0, en)) + `<span>${next}</span>`;
  const nb = document.querySelector('#genkanEnd [data-act=genkanNext] b');
  nb.textContent = V.daily ? (en ? 'TRY AGAIN' : 'もう一度') : res.pass ? (en ? 'NEXT VISIT' : '次の訪問へ') : (en ? 'TRY AGAIN' : 'もう一度');
  const cb = document.querySelector('#genkanEnd [data-act=gkClip]');
  if (cb) { cb.hidden = !(gkClip && gkClip.supported); cb.classList.toggle('off', !(gkClip && gkClip.best)); }
  setTimeout(() => { if (cb && gkClip && gkClip.best) cb.classList.remove('off'); }, 900);   // 最後の反応の動画が仕上がるのを待つ
  window.__shosa.result = { genkan: true, day: res.day, visit: V.n, ok: res.ok, total: res.total, score: res.score, maxScore: res.maxScore, best: res.best, pass: res.pass, sentOff: res.sentOff, rec: res.rec, newSeen: res.newSeen };
  showScreen('genkanEnd');
}
// 出典と注意書き（作法は一例。説が分かれるものはそう書く）
function gkSrc(R, en) {
  if (!R) return '';
  const note = R.note ? `<small class="nt">※${PT(R.note)}</small>` : '';
  const src = R.src ? `<small class="sr">${en ? 'Sources' : '出典'}：${R.src.map(([n, u]) => `<a href="${u}" target="_blank" rel="noopener">${n}</a>`).join(' ／ ')}</small>` : '';
  return note + src;
}
// 反応図鑑：見た反応は、叫びと理由。見ていない反応は「？」
function renderGkBook() {
  const en = data.settings.lang !== 'ja';
  const g = gkData();
  const WHO = { mother: en ? 'Mom' : 'お母さん', father: en ? 'Dad' : 'お父さん' };
  const have = GK_KEYS.filter(k => g.seen[k]).length;
  $('gkBookCount').innerHTML = `<b>${have}</b> / ${GK_KEYS.length}`;
  const th = gkThumbs();
  $('gkBookList').innerHTML = GK_KEYS.map(k => {
    const S = GK_SHOUT[k], n = g.seen[k] || 0;
    if (!n) return `<div class="q"><i class="ph">？</i><span>${WHO[S.who]}</span><b>？？？</b><p>${en ? 'Not seen yet.' : 'まだ見ていない反応'}</p></div>`;
    const R = S.rule && GK_RULES.find(x => x.id === S.rule);
    const img = th[k] ? `<img src="${th[k]}" alt="" loading="lazy">` : `<i class="ph">${S.joy ? '♪' : '！'}</i>`;   // 写真がまだない時も、同じ大きさの枠
    return `<div class="${S.joy ? 'joy' : ''}">${img}<span>${WHO[S.who]}<small>×${n}</small></span><b>${PT(S.v[0])}</b><p>${R ? `<em>${PT(R.name)}</em>${PT(R.why)}${gkSrc(R, en)}` : PT(S.why)}</p></div>`;
  }).join('');
}
function showPartyEnd(res) {
  mode = 'result'; hud.show(false);
  const best = data.partyBest || 0, isBest = res.score > best;
  data.partyBest = Math.max(best, res.score); SAVE.save(data);
  $('peVerdict').textContent = PT(VERDICT(res.score));
  $('peScore').textContent = res.score;
  $('peRank').textContent = PT(rankOf(res.score));
  const en = data.settings.lang !== 'ja';
  $('peBest').textContent = isBest ? (en ? 'New best!' : '自己ベスト！') : (en ? `Best: ${best}` : `自己ベスト：${best}`);
  // 今回で覚えた作法（まちがえたものを先に）
  const seen = {}; for (const r of res.results) { seen[r.id] = seen[r.id] || { ok: 0, ng: 0 }; seen[r.id][r.ok ? 'ok' : 'ng']++; }
  const ids = Object.keys(seen).sort((a, b) => seen[b].ng - seen[a].ng);
  $('peLearned').innerHTML = `<small>${en ? 'What you learned' : '今回わかったこと'}</small>` + ids.slice(0, 4).map(id => { const g = GAMES.find(x => x.id === id); return `<p class="${seen[id].ng ? 'ng' : 'ok'}"><b>${PT(g.cue)}</b>${PT(g.fact)}</p>`; }).join('');
  window.__shosa.result = { party: true, ...res };
  showScreen('partyEnd');
}
function renderBook() {
  const en = data.settings.lang !== 'ja';
  $('bookList').innerHTML = GAMES.map((g, i) => {
    const b = data.book[g.id];
    if (!b) return `<div class="lock"><b>${String(i + 1).padStart(2, '0')}　？？？</b><p>${en ? 'Not met yet. Play to unlock.' : 'まだ出会っていない作法'}</p></div>`;
    const w = g.word ? `<em><span lang="ja">${g.word.jp}</span> ${g.word.ro} — ${en ? g.word.en : (g.word.ja || g.word.en)}</em>` : '';
    return `<div class="${b.ok ? 'got' : ''}"><b>${String(i + 1).padStart(2, '0')}　${PT(g.cue)}${b.ok ? '<i>✓</i>' : ''}</b><p>${PT(g.fact)}</p>${w}</div>`;
  }).join('');
}
function applyLang() {
  const l = data.settings.lang === 'ja' ? 'ja' : 'en';
  setLang(l); document.documentElement.lang = l;
  for (const el of document.querySelectorAll('[data-en]')) el.textContent = el.dataset[l] ?? el.dataset.en;
  const n = GAMES.filter(g => data.book[g.id]).length;
  const bc = $('bookCount'); if (bc) bc.textContent = l === 'en' ? `${n} / ${GAMES.length} manners collected` : `作法 ${n} / ${GAMES.length}`;
  // 今日のお題：訪問3（和室まで）に合格すると遊べる。今日の自己ベストは、この端末だけの記録
  const g = gkData(), dl = $('gkDailyInfo'), db = document.querySelector('[data-act=gkDaily]');
  if (dl && db) {
    const open = g.cleared >= 3, d = g.daily && g.daily.key === todayKey() ? g.daily : null;
    db.classList.toggle('locked', !open);
    dl.textContent = !open ? (l === 'en' ? 'Unlocks after you pass Visit 3' : '訪問3に合格すると遊べる')
      : d && d.best != null ? (l === 'en' ? `Today’s best ${d.best} / ${d.max} · this device only` : `今日の自己ベスト ${d.best} / ${d.max}（この端末だけ）`)
      : (l === 'en' ? 'Same for everyone today · new one daily' : '今日はみんな同じ条件・毎日かわる');
  }
}
function resetStep(id) { delete story.tech[id]; delete story.care[id]; delete story.done[id]; }
function retryStep() { if (!curToken) return; pending = 'retry'; paused = false; showScreen(null); curToken.alive = false; runner.tick(0); }
function quitToTitle() { if (curToken) { pending = 'quit'; curToken.alive = false; runner.tick(0); } showTitle(); }
function togglePause() { paused = !paused; showScreen(paused ? 'pause' : null); }

// ---------------- 結果 ----------------
function showResult() {
  mode = 'result'; hud.show(false);
  { const f = fadeEl(); f.style.transition = 'opacity 1.2s'; f.style.opacity = 0; }
  const ids = only ? ['A6'] : SCENE.steps.map(s => s.id);
  const s = story.summary(ids);
  const rush = story.rush;
  const yen = n => '¥' + Math.round(n).toLocaleString('ja-JP');
  if (s.tech >= 90 && s.care >= 75 && s.complete) { const f = story.find('perfect'); if (f) { data.finds.perfect = (data.finds.perfect || 0) + 1; } }
  const total = Object.keys(FINDS).length;
  const have = Object.keys(data.finds).length;
  const weak = ids.filter(i => story.tech[i] != null && story.tech[i] < 0.6).map(i => SCENE.steps.find(x => x.id === i).title);
  $('resTitle').textContent = only ? 'お茶の間、終了。' : s.complete ? 'ご挨拶、成立。' : 'ご挨拶は、まだ途中。';
  const rushRows = rush ? [
    ['気配り', `${rush.handled}<small style="font-size:18px;display:inline;margin-left:6px">／ ${rush.handled + rush.missed}</small>`, rush.missed ? `取りこぼし ${rush.missed}` : 'ひとつも取りこぼさなかった。'],
    ['被害総額', `${yen(rush.damage)}${rush.priceless ? '<small style="font-size:26px;display:inline;margin-left:4px">＋？</small>' : ''}`, [rush.chained ? `大事件 ${rush.chained}回` : rush.damage ? '小さな事件で済んだ。' : '何も壊さなかった。', rush.priceless ? 'お父さんの秘密（プライスレス）' : ''].filter(Boolean).join('・'), only ? 'w2' : 'w4'],
  ] : [];
  $('resGrid').innerHTML = (only ? [
    rushRows[0], rushRows[1],
    ['珍事', `${s.finds.length}`, `ずかん ${Object.keys(data.finds).length} / ${total}`],
  ] : [
    ['用事の成立', s.complete ? '成立' : '未成立', s.complete ? '最後まで、場を成り立たせた。' : ''],
    ['所作', `${grade(s.tech)}<small style="font-size:18px;display:inline;margin-left:8px">${s.tech}</small>`, weak.length ? `練習したいところ：${weak.join('・')}` : 'どの所作も、よくできた。'],
    ['配慮と立て直し', `${grade(s.care)}<small style="font-size:18px;display:inline;margin-left:8px">${s.care}</small>`, story.log.filter(l => l.d > 0).length ? '失敗のあとも、きちんと対応した。' : '失敗に、どう向き合うかも見られている。'],
    ['珍事', `${s.finds.length}`, `ずかん ${have} / ${total}`],
    ...rushRows.slice(1),
  ]).map(([a, b, c, cls]) => `<div class="${cls || ''}"><small>${a}</small><b>${b}</b><p>${c}</p></div>`).join('');
  $('resFinds').innerHTML = s.finds.length ? '今回の珍事：' + s.finds.map(id => `<b>${FINDS[id].name}</b>`).join('　') : '今回は、珍事なし。';
  data.best[SCENE.id] = { tech: Math.max(s.tech, data.best[SCENE.id]?.tech || 0), care: Math.max(s.care, data.best[SCENE.id]?.care || 0) };
  SAVE.save(data);
  window.__shosa.result = s;
  showScreen('result');
}

// ---------------- 画面 ----------------
function showScreen(id) { for (const el of document.querySelectorAll('.screen')) el.hidden = el.id !== id; }
let backTo = 'title';
function showTitle() {
  applyLang();
  mode = 'title'; paused = false; hud.show(false); showScreen('title'); fadeEl().style.opacity = 0;
  if (actors) {
    STEPS.A6.setup(makeCtx({ alive: false }, 'title'));
    for (const k of ['cup_player']) props[k].obj.visible = true;
    if (R.toon) {
      // アニメ風：緊張する主人公と、にこにこの相手を、親の側から見る（題字は左、二人は右）
      rig.shot([1.5, 1.08, 3.9], [-0.39, 0.82, 3.25], { fov: 44, cut: true });
      actors.player.s.worry = 0.9; actors.partner.s.smile = 0.7;
      // 二人をこちら（カメラ）へ向ける。目線もこちら
      for (const k of ['player', 'partner']) { const A = actors[k]; A.yaw = Math.atan2(1.5 - A.pos.x, 3.9 - A.pos.z) * 0.75; A.lookAt(rig.cam.position); }
    } else rig.shot([1.42, 1.12, 2.12], [-0.35, 0.62, 4.1], { cut: true });
  }
}
function setupMenus() {
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    sfx.ensure();
    const a = b.dataset.act;
    if (a === 'party') { goFull(); playParty(); }
    if (a === 'genkan') { goFull(); playGenkan('continue'); }
    if (a === 'genkanNext') { goFull(); playGenkan('next'); }
    if (a === 'gkClip' && gkClip && gkClip.best) { gkClip.save(gkClip.best, `shosa-${gkClip.best.key}`); }
    if (a === 'gkDaily') { if (gkData().cleared >= 3) { goFull(); playGenkan('daily'); } }
    if (a === 'gkBook') { backTo = mode === 'result' ? 'genkanEnd' : 'title'; renderGkBook(); showScreen('gkBook'); }
    if (a === 'book') { backTo = mode === 'result' ? 'partyEnd' : 'title'; renderBook(); showScreen('book'); }
    if (a === 'lang') { data.settings.lang = data.settings.lang === 'ja' ? 'en' : 'ja'; data.settings.langChosen = true; SAVE.save(data); for (const el of document.querySelectorAll('[data-set="lang"]')) el.value = data.settings.lang; applyLang(); }
    if (a === 'story') { goFull(); playFrom(0); }
    if (a === 'rush') { goFull(); playFrom(SCENE.steps.findIndex(x => x.id === 'A6'), { only: true }); }
    if (a === 'select') { backTo = mode === 'result' ? 'result' : 'title'; renderSelect(); showScreen('select'); }
    if (a === 'zukan') { backTo = 'title'; renderZukan(); showScreen('zukan'); }
    if (a === 'settings') { backTo = paused ? 'pause' : 'title'; showScreen('settings'); }
    if (a === 'back') showScreen(backTo);
    if (a === 'resume') togglePause();
    if (a === 'retryStep') retryStep();
    if (a === 'quit') quitToTitle();
    if (a === 'back' && backTo === 'title') applyLang();
    if (a === 'again') { if (only) playFrom(SCENE.steps.findIndex(x => x.id === 'A6'), { only: true }); else playFrom(0); }
  });
  for (const el of document.querySelectorAll('[data-set]')) {
    const k = el.dataset.set; el.value = data.settings[k];
    el.addEventListener('input', () => { data.settings[k] = el.type === 'range' ? +el.value : el.value; if (k === 'quality') data.settings.qualityChosen = true; if (k === 'lang') data.settings.langChosen = true; SAVE.save(data); if (k === 'style') { location.reload(); return; } applySettings(); if (k === 'lang') applyLang(); });
  }
}
// スマホ：全画面と横向き（できる機種だけ）
function goFull() {
  if (!touch.on) return;
  const el = document.documentElement;
  try { const r = el.requestFullscreen && el.requestFullscreen({ navigationUI: 'hide' }); if (r && r.then) r.then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {})).catch(() => {}); } catch (_) { /* できない機種 */ }
}
function applySettings() {
  const s = data.settings;
  document.body.classList.remove('sub-s', 'sub-m', 'sub-l'); document.body.classList.add('sub-' + s.subSize);
  input.sens = s.sens; sfx.setVol(s.vol); input.easy = s.controls !== 'pro'; hud.guide = s.guide === 'on';
  if (R.quality !== s.quality) R.setQuality(s.quality);
}
function renderSelect() {
  const reached = data.progress[SCENE.id] || 0;
  let h = `<h3>${SCENE.chapter}　${SCENE.title}</h3>`;
  SCENE.steps.forEach((s, i) => { h += `<button data-step="${i}" ${i > reached ? 'disabled' : ''}>${i + 1}. ${s.title}${i > reached ? '　（まだ）' : ''}</button>`; });
  h += `<h3>第二章　名刺交換から着席まで</h3><button disabled>準備中</button><h3>第三章　神社参拝</h3><button disabled>準備中</button>`;
  $('selectList').innerHTML = h;
  for (const b of $('selectList').querySelectorAll('[data-step]')) b.onclick = () => { if (curToken) { pending = 'quit'; curToken.alive = false; runner.tick(0); } setTimeout(() => playFrom(+b.dataset.step), 30); };
}
function renderZukan() {
  $('zukanList').innerHTML = Object.entries(FINDS).map(([id, f]) => data.finds[id] ? `<div>${f.name}<small>${f.desc}</small></div>` : `<div class="lock">？？？<small>まだ見つけていない</small></div>`).join('');
}

window.__shosa = { cue: {}, project(x, y, z) { const v = new THREE.Vector3(x, y, z).project(R.camera); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight }; }, story, get actors() { return actors; }, get props() { return props; }, get stains() { return stains; }, rig, R, data, playFrom, retryStep, get mode() { return mode; }, get step() { return SCENE.steps[curIndex]?.id; }, STEPS, SCENE };
boot().catch(e => { console.error(e); $('loading').textContent = '読み込みに失敗しました。ページを読み込み直してください。'; });
