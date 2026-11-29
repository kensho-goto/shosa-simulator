// かんたん操作（押すだけ）で第一章を最後まで遊ぶ確認用の台本。
// 使う入力は Space キー（押す・押しっぱなし・はなす）と、言葉をクリックすることだけ。
// node tools/play-bot-easy.mjs [出力フォルダー] [上手さ good|clumsy] [url] [目安 off|on]
//   目安 off（いまの最初の設定）はゲージが出ないので、ゲームが中で決めている「良い時」（__shosa.cue）を読んで押す。
//   = 人や物をよく見て押せる人のまね。
//   good   … ゲージの金色で押す人（成功の道）
//   clumsy … 早すぎ・押しすぎ・迷う人（失敗と珍事の道）
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(process.env.HOME + '/.dev-browser/node_modules/');
const { chromium } = require('playwright');
const out = process.argv[2] || 'playtest-shots/easy'; fs.mkdirSync(out, { recursive: true });
const skill = process.argv[3] || 'good';
const url = process.argv[4] || 'http://127.0.0.1:8150/';
const guide = process.argv[5] || 'off';
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
const W = ms => p.waitForTimeout(ms);
const ev = (f, a) => p.evaluate(f, a);
const until = async (f, a, ms = 40000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await ev(f, a)) return true; await W(80); } throw new Error('timeout: ' + f.toString().slice(0, 90)); };
const shot = n => p.screenshot({ path: `${out}/${n}.jpg`, quality: 85 });
const step = () => ev(() => __shosa.step);
// ゲージを読む（針・金色・薄い金色・赤 の位置。0〜1）
const G = () => ev(() => {
  const g = document.getElementById('gauge'); if (!g || g.hidden) return null;
  const pct = el => el.style.display === 'none' ? null : [parseFloat(el.style.left) / 100, (parseFloat(el.style.left) + parseFloat(el.style.width)) / 100];
  return { v: parseFloat(g.querySelector('.needle').style.left) / 100, good: pct(g.querySelector('.good')), best: pct(g.querySelector('.best')), cap: g.querySelector('.cap').textContent };
});
// ゲージが出ていなくても、押す場面が始まったら（cue が新しくなったら）進む
const gaugeOn = (ms) => until(() => { const c = __shosa.cue; return (c && c.at && performance.now() - c.at < 150 && (['tap', 'charge', 'bow', 'silence'].includes(c.kind) || (c.kind === 'enter' && c.v > 0))) || !document.getElementById('gauge').hidden; }, null, ms);
// 針が「ねらい」の位置にきたら押す（ブラウザの中で毎コマ見張る）
async function waitNeedle(test, ms = 15000) {
  await p.waitForFunction(test, null, { polling: 'raf', timeout: ms });
}
const live = `(c => c && c.at && performance.now() - c.at < 150)`;
const inBest = `(() => { const c = __shosa.cue; if (!${live}(c)) return false; if (c.kind === 'silence') return c.ok; if (!c.best) return false; const w = c.best[1] - c.best[0]; return c.v >= c.best[0] + w * 0.2 && c.v <= c.best[0] + w * 0.8; })()`;
const pastBestMid = `(() => { const c = __shosa.cue; if (!${live}(c) || !c.best) return true; const w = c.best[1] - c.best[0]; return c.v >= c.best[0] + w * 0.45; })()`;
const needleAt = x => `(() => { const c = __shosa.cue; if (!${live}(c)) return true; return c.v >= ${x}; })()`;
const press = async () => { await p.keyboard.down(' '); await W(60); await p.keyboard.up(' '); };
// 目押し
async function tapGood(name) { await gaugeOn(); await W(300); await waitNeedle(inBest); await press(); if (name) { await W(250); await shot(name); } }
// ためる（押しっぱなし → はなす）
async function holdTo(test, name, shotAt) {
  await gaugeOn(); await W(200);
  await p.keyboard.down(' ');
  await waitNeedle(test, 20000);
  await p.keyboard.up(' ');
  if (name) { await W(150); await shot(name); }   // 押している間に撮ると、はなすのが遅れる
}
async function clickChoice(i = 1) { await until(() => document.querySelectorAll('#choices [data-i]').length > 0); await W(400); await p.click(`#choices [data-i="${i}"]`); }
const sloppy = skill === 'clumsy';
const log = [];

await p.addInitScript(g => { const k = 'shosa.v1'; const d = JSON.parse(localStorage.getItem(k) || '{}'); d.settings = { ...(d.settings || {}), controls: 'easy', guide: g }; localStorage.setItem(k, JSON.stringify(d)); }, guide);
await p.goto(url);

await until(() => document.getElementById('loading').classList.contains('hide'));
await W(1200);
await p.click('[data-act=story]');

// A1 玄関でお辞儀（ためる）
await until(() => __shosa.step === 'A1'); await gaugeOn(); await W(1300);
if (sloppy) await holdTo(needleAt(0.98), '01-genkan-bow', 0.6);           // 深すぎ → ごつん
else await holdTo(pastBestMid, '01-genkan-bow', 0.4);
log.push(['A1', await step()]);
if (sloppy) { await clickChoice(1); }

// A2 靴（目押し 2回）
await until(() => __shosa.step === 'A2', null, 30000);
await gaugeOn(); await W(500); await shot('02-shoes-spin');
if (sloppy) { await W(400); await press(); await W(900); await gaugeOn(); await W(7600); }   // 1足目は外す・2足目は迷って落とす
else { await tapGood(); await W(800); await tapGood('02-shoes-set'); }
if (sloppy) { await clickChoice(1); }
log.push(['A2']);

// A3 敷居・ふち（またぐ）
await until(() => __shosa.step === 'A3', null, 40000);
for (let i = 0; i < 6; i++) {
  try { await gaugeOn(9000); } catch { break; }
  if (i === 0) await shot('03-enter-gauge');
  if (sloppy && i === 0) { await W(200); await press(); await W(1500); continue; }       // 早すぎ → きしむ
  await waitNeedle(inBest, 8000).catch(() => {}); await press(); await W(700);
  if (await step() !== 'A3') break;
}

// A4 正座（自動）→ 名乗る（言葉を押す）→ 座礼（ためる）
await until(() => __shosa.step === 'A4', null, 40000);
await until(() => document.querySelectorAll('#choices [data-i]').length > 0);
await W(sloppy ? 300 : 5600); await shot('04-intro-choices'); await clickChoice(1);
await gaugeOn(20000); await W(300); await holdTo(pastBestMid, '04-zarei', 0.35);

// A5 座布団（ためる）→ 手土産（目押し → 言葉 → ためる）
await until(() => __shosa.step === 'A5', null, 40000);
await gaugeOn(20000); await W(300);
if (sloppy) await holdTo(needleAt(0.99), '05-cushion', 0.5); else await holdTo(pastBestMid, '05-cushion', 0.4);
await gaugeOn(20000); await W(400); await shot('05-gift-spin');
if (sloppy) { await W(900); await press(); } else await tapGood();
await clickChoice(1);
await gaugeOn(10000); await W(300);
if (sloppy) await holdTo(needleAt(0.99), '05-gift-handing', 0.5); else await holdTo(pastBestMid, '05-gift-handing', 0.5);

// A6 お茶の間ラッシュ（出てきた輪を押す。clumsy は何も押さない）
await until(() => __shosa.step === 'A6' && __shosa.story.rush, null, 40000);
let shotTea = false;
while (await step() === 'A6') {
  const s = await ev(() => { const S = __shosa.story.rush; if (!S) return null; return { over: S.over, t: S.t, numb: S.numb, tasks: S.tasks.map(T => { const r = T.el.querySelector('svg').getBoundingClientRect(); return { kind: T.kind, left: T.left, fill: T.fill, x: r.x + r.width / 2, y: r.y + r.height / 2 }; }) }; });
  if (!s) break;
  if (!shotTea && s.t > 20) { shotTea = true; await shot('06-tea-rush'); }
  if (s.over) { if (await ev(() => !!document.querySelector('#rush .sum'))) { await W(1500); await shot('06-tea-sum'); await p.mouse.click(640, 360); await W(800); } else await W(300); continue; }
  if (sloppy) { await W(250); continue; }
  // あいづち：「うん」を見てうなずく。足は、お父さんがよそ見の間だけ
  const cu = await ev(() => __shosa.cue || {});
  if (cu.win) { await W(300); await p.keyboard.press('1'); await W(150); continue; }
  if (cu.gaze !== 'away') s.tasks = s.tasks.filter(T => T.kind !== 'numb');
  const t = s.tasks.sort((a, b) => (a.kind === 'numb' ? (s.numb > 0.6 ? -1 : 99) : a.left) - (b.kind === 'numb' ? (s.numb > 0.6 ? -1 : 99) : b.left))[0];
  if (!t) { await W(100); continue; }
  if (t.kind === 'pour') { await p.mouse.move(t.x, t.y); await p.mouse.down(); for (let i = 0; i < 60; i++) { const f = await ev(() => __shosa.story.rush.tasks.find(T => T.kind === 'pour')?.fill ?? 9); if (f >= 0.82) break; await W(30); } await p.mouse.up(); }
  else if (t.kind === 'sip') { for (let i = 0; i < 3; i++) { await p.mouse.click(t.x, t.y); await W(380); } }
  else if (t.kind === 'numb') { for (let i = 0; i < 6; i++) { if ((await ev(() => __shosa.cue?.gaze)) !== 'away') break; await p.mouse.click(t.x, t.y); await W(70); } }
  else await p.mouse.click(t.x, t.y);
  await W(250);
}

// A7 結婚の意思（話の切れ目で言葉を押す）→ 二人でお辞儀
await until(() => __shosa.step === 'A7', null, 40000);
await gaugeOn(20000);
if (sloppy) { await W(4000); await shot('07-silence'); await clickChoice(3); }
else { await waitNeedle(inBest, 30000); await shot('07-silence'); await clickChoice(1); }
await gaugeOn(20000); await W(300); await holdTo(pastBestMid, '07-bow', 0.45);

// A8 立つ（連打）→ 待つ → お辞儀 → 戸の外 → 会釈
await until(() => __shosa.step === 'A8', null, 40000);
await gaugeOn(20000); await W(200);
if (sloppy) { for (let i = 0; i < 4; i++) { await press(); await W(80); } await W(1500); }
for (let i = 0; i < 250 && await ev(() => !document.getElementById('gauge').hidden && document.getElementById('gauge').querySelector('.cap').textContent === '立ち上がる'); i++) { await press(); await W(60); if (i === 6) await shot('08-stand'); }
await W(sloppy ? 300 : 3200);
if (sloppy) await press();
await until(() => document.getElementById('gauge').querySelector('.cap').textContent.includes('お辞儀') && !document.getElementById('gauge').hidden, null, 20000);
await W(300); await holdTo(pastBestMid, '08-farewell-bow', 0.4);
await until(() => document.getElementById('objective').textContent.includes('戸の外'), null, 20000);
await W(sloppy ? 100 : 2600); await press();   // clumsy は、相手がまだ頭を下げているうちに出る
await gaugeOn(20000); await W(500); await press();
try { await until(() => __shosa.mode === 'result', null, 30000); } catch (e) { await shot('09-stuck'); console.log('stuck', await ev(() => [__shosa.step, __shosa.mode, document.getElementById('objective').textContent, document.getElementById('gauge').hidden, document.getElementById('choices').textContent])); throw e; } await W(1000); await shot('09-result');

const res = await ev(() => ({ result: __shosa.result, tech: __shosa.story.tech, care: __shosa.story.care, mood: __shosa.story.mood, fps: Math.round(__shosa.fps) }));
console.log(JSON.stringify(res, null, 1));
console.log('errors:', errs.filter(e => !/PropertyBinding/.test(e)).slice(0, 10));
await b.close();
