// 玄関（試作）を自動で遊ぶ確認用の台本（人が遊んだ結果ではない）。
// node tools/play-bot-genkan.mjs [出力フォルダー] [good|naive] [en|ja] [url]
//   good  … 8つの作法を全部こなす（動きの確認用。答えを知っている人のまね）
//   naive … 作法を知らない人のまね（浅いお辞儀・待たずに上がる・靴そのまま・スリッパで畳へ）
//   PHONE=1 で 844×390 の指の操作（ボタンを指で押す）
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(process.env.HOME + '/.dev-browser/node_modules/');
const { chromium } = require('playwright');
const out = process.argv[2] || 'playtest-shots/genkan'; fs.mkdirSync(out, { recursive: true });
const skill = process.argv[3] || 'good';
const lang = process.argv[4] || 'ja';
const url = process.argv[5] || 'http://127.0.0.1:8150/';
const phone = process.env.PHONE === '1';
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage(phone ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 720 } });
const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
const W = ms => p.waitForTimeout(ms);
const ev = (f, a) => p.evaluate(f, a);
const until = async (f, a, ms = 30000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await ev(f, a)) return true; await W(60); } throw new Error('timeout: ' + f.toString().slice(0, 100)); };
let n = 0; const shot = name => p.screenshot({ path: `${out}/${String(++n).padStart(2, '0')}-${name}.jpg`, quality: 82 });
const verbs = () => ev(() => window.__shosa.gk?.verbs || []);
const hasVerb = id => until(i => (window.__shosa.gk?.verbs || []).includes(i), id);
// ボタンを押す（スマホは指、PCはキー）
const KEY = { bow: ' ', walk: ' ', rotL: 'q', rotR: 'e' };
async function tap(id) {
  await until(() => !window.__shosa.gk?.reacting, null, 20000);
  await hasVerb(id);
  if (phone) { await p.tap(`#gk .vb[data-id="${id}"]`); }
  else { const i = (await verbs()).indexOf(id); const keys = await ev(() => [...document.querySelectorAll('#gk .vb kbd')].map(k => k.textContent)); await p.keyboard.press(keys[i] === 'Space' ? ' ' : keys[i].toLowerCase()); }
  await W(120);
}
async function hold(id, cond, ms = 15000) {
  await until(() => !window.__shosa.gk?.reacting, null, 20000);
  await hasVerb(id);
  let box = null;
  if (phone) { box = await p.locator(`#gk .vb[data-id="${id}"]`).boundingBox(); await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await p.mouse.down(); }
  else await p.keyboard.down(KEY[id]);
  await p.waitForFunction(cond, null, { polling: 'raf', timeout: ms }).catch(() => {});
  if (phone) await p.mouse.up(); else await p.keyboard.up(KEY[id]);
}
await p.addInitScript(l => { const k = 'shosa.v1'; const d = JSON.parse(localStorage.getItem(k) || '{}'); d.settings = { ...(d.settings || {}), lang: l }; localStorage.setItem(k, JSON.stringify(d)); }, lang);
// 公開ページの合言葉の画面を通る（合言葉そのものではなく、ページに書かれている目印の値を入れる）
await p.addInitScript(() => { try { localStorage.setItem('shosa.member', 'c6ba94d4d25addaa53479c5f0b3044386e5ac9da7214fea34476dcbb27d9f3f5'); } catch (e) {} });
await p.goto(url + (phone ? '?touch=1' : ''));
await until(() => document.getElementById('loading').classList.contains('hide'), null, 60000);
await W(1200); await shot('title');
await p.click('[data-act=genkan]');
// はじめの画面で「スタート」を押す（押すまで始まらない）
const startTap = async name => { await until(() => window.__shosa.gk?.waitStart === true, null, 20000); await W(900); if (name) await shot(name); if (phone) await p.mouse.click(422, 260); else await p.keyboard.press(' '); };
await startTap('start');
// 叱られた瞬間を撮る（REACT=1）
if (process.env.REACT === '1') { let was = false, k = 0; const tick = async () => { try { const r = await ev(() => !!window.__shosa.gk?.reacting); if (r && !was) { await W(700); await p.screenshot({ path: `${out}/react-${++k}.jpg`, quality: 80 }); } was = r; } catch (_) { return; } setTimeout(tick, 120); }; tick(); }
await until(() => window.__shosa.gk?.phase === 'doma');
await hasVerb('bow'); await W(300); await shot('doma');
if (skill === 'good') {
  // お母さんが下げはじめたら一緒に下げ、30度くらいで止め、お母さんが上げたら上げる
  await until(() => window.__shosa.gk.momBow > 3);
  await hold('bow', () => window.__shosa.gk.myBow >= 28);
  // 押していないと上がってしまうので、相手が上がりはじめるまで小刻みに
  await shot('bow');
  await tap('greet'); await tap('gShort');
  await until(() => window.__shosa.gk.dozo, null, 15000); await W(1500);
  await tap('up'); await W(200); await shot('up-menu'); await tap('upFront');
  await until(() => window.__shosa.gk.phase === 'shoes'); await hasVerb('fix'); await W(1800); await shot('shoes-choice');
  await tap('fix');
  await hold('rotL', () => { const y = window.__shosa.gk.shoeYaw || 0; return Math.abs(Math.atan2(Math.sin(y - Math.PI), Math.cos(y - Math.PI))) < 0.15; }, 6000);
  await W(200); await shot('shoes-turned'); await tap('putR');
  await until(() => window.__shosa.gk.phase === 'hall', null, 15000); await hasVerb('walk'); await W(600); await shot('hall');
  await hold('walk', () => window.__shosa.gk.z >= 1.55);
  await tap('slip'); await W(300);
  await hold('walk', () => window.__shosa.gk.z >= 1.68);
  await shot('before-shikii');
  await tap('stride'); await W(700);
  await hold('walk', () => window.__shosa.gk.phase !== 'hall' || window.__shosa.gk.z >= 2.45);
} else if (skill === 'funny') {
  // 長いあいさつ・うしろ向き・靴は真ん中・スリッパはぬぐが敷居はふむ。終わったら2日目へ
  await until(() => window.__shosa.gk.momBow > 3);
  await hold('bow', () => window.__shosa.gk.myBow >= 60); await W(300); await shot('deep-bow'); await W(4000);
  await tap('greet'); await tap('gLong'); await W(1500); await shot('long-hello');
  await until(() => (window.__shosa.gk.verbs || []).includes('up'), null, 20000);
  await tap('up'); await tap('upBack'); await W(900); await shot('up-back');
  await until(() => window.__shosa.gk.phase === 'shoes', null, 15000); await tap('fix'); await W(400); await tap('putC');
  await until(() => window.__shosa.gk.phase === 'hall', null, 15000); await tap('slip');
  await hold('walk', () => window.__shosa.gk.phase !== 'hall' || window.__shosa.gk.z >= 2.45);
  await until(() => window.__shosa.mode === 'result', null, 30000); await W(800); await shot('day1-end');
  await p.click('[data-act=genkanNext]');
  await startTap('start-day2');
  await until(() => window.__shosa.gk?.day === 2 && window.__shosa.gk?.phase === 'doma', null, 20000); await W(2600); await shot('day2');
  await tap('greet'); await tap('gHome'); await W(1800); await shot('tadaima');
  await until(() => window.__shosa.gk.dozo, null, 20000); await W(1200);
  await tap('up'); await tap('upFront');
  await until(() => window.__shosa.gk.phase === 'shoes', null, 15000); await tap('go');
  await until(() => window.__shosa.gk.phase === 'hall', null, 15000);
  await hold('walk', () => window.__shosa.gk.phase !== 'hall' || window.__shosa.gk.z >= 2.45);
} else {
  await until(() => window.__shosa.gk.momBow > 3);
  await hold('bow', () => window.__shosa.gk.myBow >= 9); await W(800); await shot('bow');
  await tap('up'); await tap('upFront');
  await until(() => window.__shosa.gk.phase === 'shoes'); await hasVerb('go'); await W(1500); await shot('shoes-choice');
  await tap('go');
  await until(() => window.__shosa.gk.phase === 'hall', null, 15000); await hasVerb('walk'); await W(400);
  await hold('walk', () => window.__shosa.gk.z >= 2.1); await W(300); await shot('slipper-tatami');
  await hold('walk', () => window.__shosa.gk.phase !== 'hall' || window.__shosa.gk.z >= 2.45);
}
await until(() => window.__shosa.mode === 'result', null, 30000); await W(1200); await shot('end');
const res = await ev(() => ({ result: window.__shosa.result, fps: Math.round(window.__shosa.fps) }));
console.log(JSON.stringify({ skill, lang, phone, ok: res.result?.ok, rec: Object.fromEntries(Object.entries(res.result?.rec || {}).map(([k, v]) => [k, v.ok])), fps: res.fps }, null, 1));
console.log('errors:', errs.filter(e => !/PropertyBinding/.test(e)).slice(0, 10));
await b.close();
