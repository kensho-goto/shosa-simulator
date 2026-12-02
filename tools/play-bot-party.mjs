// 所作パーティーを自動で遊ぶ確認用の台本（人が遊んだ結果ではない）。
// node tools/play-bot-party.mjs [出力フォルダー] [good|random|idle] [en|ja] [url]
//   good   … ゲームの中の「正解」（__shosa.cue）を読んで押す。作法を全部知っている人のまね
//   random … 選ぶ問題は当てずっぽう、タイミングは適当。はじめて遊ぶ人のまね
//   idle   … 何もしない
//   PHONE=1 で 844×390 の指の操作
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(process.env.HOME + '/.dev-browser/node_modules/');
const { chromium } = require('playwright');
const out = process.argv[2] || 'playtest-shots/party'; fs.mkdirSync(out, { recursive: true });
const skill = process.argv[3] || 'good';
const lang = process.argv[4] || 'en';
const url = process.argv[5] || 'http://127.0.0.1:8150/';
const phone = process.env.PHONE === '1';
const MAXLAP = +(process.env.MAXLAP || 2);
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage(phone ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 720 } });
const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
const W = ms => p.waitForTimeout(ms);
const ev = (f, a) => p.evaluate(f, a);
const shot = n => p.screenshot({ path: `${out}/${n}.jpg`, quality: 82 });
await p.addInitScript(l => { const k = 'shosa.v1'; const d = JSON.parse(localStorage.getItem(k) || '{}'); d.settings = { ...(d.settings || {}), lang: l, langChosen: true }; localStorage.setItem(k, JSON.stringify(d)); }, lang);
await p.goto(url + (phone ? '?touch=1' : ''));
await p.waitForFunction(() => document.getElementById('loading').classList.contains('hide'), null, { timeout: 60000 });
await W(1500); await shot('00-title');
await p.click('[data-act=party]');
const shotDone = new Set();
const press = async () => { if (phone) await p.mouse.click(phone ? 700 : 640, 300); else { await p.keyboard.down(' '); await W(50); await p.keyboard.up(' '); } };
const t0 = Date.now();
let lastLog = '';
while (Date.now() - t0 < 600000) {
  const st = await ev(() => { const s = window.__shosa.party; const c = window.__shosa.cue || {}; return { mode: window.__shosa.mode, phase: s && s.phase, game: s && s.game, score: s && s.score, lives: s && s.lives, lap: s && s.lap, cue: { kind: c.kind, ok: c.ok, v: c.v, n: c.n, live: c.at && performance.now() - c.at < 200 } }; });
  if (st.mode === 'result') break;
  if (st.lap >= MAXLAP && skill === 'good') { // 上手な人は終わらないので、2周で打ち切り
    console.log('stop after laps', st.lap); break;
  }
  const tag = `${st.game}:${st.phase}`;
  if (tag !== lastLog && process.env.LOG) { console.log(tag, st.score, st.lives); lastLog = tag; }
  if (st.phase === 'fact' && !shotDone.has('f-' + st.game)) { shotDone.add('f-' + st.game); await W(500); await shot(`${String(shotDone.size).padStart(2, '0')}-${st.game}-fact`); continue; }
  if (st.phase !== 'play' || !st.cue.live || skill === 'idle') { await W(60); continue; }
  if (!shotDone.has(st.game)) { shotDone.add(st.game); await W(250); await shot(`${String(shotDone.size).padStart(2, '0')}-${st.game}`); }
  const c = st.cue;
  if (c.kind === 'pick') {
    const n = skill === 'good' ? c.ok : 1 + Math.floor(Math.random() * c.n);
    await W(skill === 'good' ? 300 : 700 + Math.random() * 1200);
    if (phone) { const bx = await p.$$('#party .pk'); if (bx[n - 1]) await bx[n - 1].tap(); }
    else await p.keyboard.press(String(n));
    await W(400);
  } else if (c.kind === 'hold') {
    if (phone) { await p.mouse.move(700, 300); await p.mouse.down(); } else await p.keyboard.down(' ');
    const target = skill === 'good' ? 31 : 10 + Math.random() * 50;
    await p.waitForFunction(t => (window.__shosa.cue.v || 0) >= t, target, { polling: 'raf', timeout: 8000 }).catch(() => {});
    if (phone) await p.mouse.up(); else await p.keyboard.up(' ');
    await W(400);
  } else if (c.kind === 'timing') {
    if (skill === 'good') {
      await p.waitForFunction(() => window.__shosa.cue.ok === true, null, { polling: 'raf', timeout: 9000 }).catch(() => {});
      await W(40); await press();
    } else { await W(400 + Math.random() * 2500); await press(); }
    await W(400);
  } else if (c.kind === 'mash') {
    const n = skill === 'good' ? 16 : 6;
    for (let i = 0; i < n; i++) { await press(); await W(skill === 'good' ? 110 : 260); }
    await W(300);
  } else await W(60);
}
await W(1800);
await shot('99-end');
const res = await ev(() => ({ mode: window.__shosa.mode, result: window.__shosa.result, party: window.__shosa.party && { score: window.__shosa.party.score, lives: window.__shosa.party.lives, lap: window.__shosa.party.lap }, book: window.__shosa.data.book, fps: Math.round(window.__shosa.fps) }));
console.log(JSON.stringify({ skill, lang, phone, ...res, results: res.result?.results?.map(r => r.id + (r.ok ? '○' : '×')).join(' ') }, null, 1));
console.log('errors:', errs.filter(e => !/PropertyBinding/.test(e)).slice(0, 10));
await b.close();
