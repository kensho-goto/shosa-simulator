// 玄関（試作 v2）を自動で遊ぶ確認用の台本（人が遊んだ結果ではない）。
// node tools/play-bot-genkan.mjs [出力フォルダー] [good|naive|funny] [en|ja] [url]
//   good  … その日の作法を全部こなす（動きの確認用。答えを知っている人のまね）。CHAIN=1 で訪問1→5→おまかせ まで続ける
//   naive … 作法を知らない人のまね（浅いお辞儀・待たずに上がる・靴そのまま）。がまんが切れて追い返される
//   funny … 珍事の道（深いお辞儀・長いあいさつ・スマホ・うしろ向き・靴は真ん中）
//   VISIT=n で訪問 n から始める（?visit=n）。PHONE=1 で 844×390 の指の操作。REACT=1 で叱られた瞬間を撮る
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(process.env.HOME + '/.dev-browser/node_modules/');
const { chromium } = require('playwright');
const out = process.argv[2] || 'playtest-shots/genkan'; fs.mkdirSync(out, { recursive: true });
const skill = process.argv[3] || 'good';
const lang = process.argv[4] || 'ja';
const url = process.argv[5] || 'http://127.0.0.1:8151/';
const phone = process.env.PHONE === '1';
const VISIT = +(process.env.VISIT || 0);
const CHAIN = process.env.CHAIN === '1';
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage(phone ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 720 } });
const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
const W = ms => p.waitForTimeout(ms);
const ev = (f, a) => p.evaluate(f, a);
const until = async (f, a, ms = 30000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await ev(f, a)) return true; await W(60); } throw new Error('timeout: ' + f.toString().slice(0, 100)); };
let n = 0; const shot = name => p.screenshot({ path: `${out}/${String(++n).padStart(2, '0')}-${name}.jpg`, quality: 82 });
const verbs = () => ev(() => window.__shosa.gk?.verbs || []);
const hasVerb = id => until(i => (window.__shosa.gk?.verbs || []).includes(i) || window.__shosa.gk?.sentOff, id);
const off = () => ev(() => !!window.__shosa.gk?.sentOff);
// ボタンを押す（スマホは指、PCはキー）
const KEY = { bow: ' ', walk: ' ', talk: '1', rotL: 'q', rotR: 'e', movL: 'a', movR: 'd' };
async function tap(id) {
  await until(() => !window.__shosa.gk?.reacting, null, 20000);
  await hasVerb(id); if (await off()) return;
  if (phone) { await p.tap(`#gk .vb[data-id="${id}"]`); }
  else { const i = (await verbs()).indexOf(id); const keys = await ev(() => [...document.querySelectorAll('#gk .vb kbd')].map(k => k.textContent)); await p.keyboard.press(keys[i] === 'Space' ? ' ' : keys[i].toLowerCase()); }
  await W(150);
}
async function hold(id, cond, ms = 15000) {
  await until(() => !window.__shosa.gk?.reacting, null, 20000);
  await hasVerb(id); if (await off()) return;
  let box = null;
  if (phone) { box = await p.locator(`#gk .vb[data-id="${id}"]`).boundingBox(); await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await p.mouse.down(); }
  else await p.keyboard.down(KEY[id]);
  await p.waitForFunction(cond, null, { polling: 'raf', timeout: ms }).catch(() => {});
  if (phone) await p.mouse.up(); else await p.keyboard.up(KEY[id]);
}
const gk = () => ev(() => { const g = window.__shosa.gk || {}; return { visit: g.visit, day: g.day, gift: g.gift, bare: g.bare, demo: g.demo, phase: g.phase, upto: g.upto }; });
await p.addInitScript(([l, daily]) => { const k = 'shosa.v1'; const d = JSON.parse(localStorage.getItem(k) || '{}'); d.settings = { ...(d.settings || {}), lang: l, langChosen: true }; if (daily && !d.genkan) d.genkan = { cleared: 3, visit: 4, ver: 3 }; localStorage.setItem(k, JSON.stringify(d)); }, [lang, process.env.DAILY === '1']);
// 公開ページの合言葉の画面を通る（合言葉そのものではなく、ページに書かれている目印の値を入れる）
await p.addInitScript(() => { try { localStorage.setItem('shosa.member', 'c6ba94d4d25addaa53479c5f0b3044386e5ac9da7214fea34476dcbb27d9f3f5'); } catch (e) {} });
if (process.env.HIDEHUD === '1') await p.addInitScript(() => { document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '#gk .gk-day,#gk .gk-gaman,#gk .gk-new,#gk .gk-goal,#gk .gk-verbs,#gk .gk-tip,#gk .gk-pip,#pauseBtn{visibility:hidden!important}'; document.head.appendChild(st); }); });
const qs = [phone && 'touch=1', VISIT && `visit=${VISIT}`].filter(Boolean).join('&');
await p.goto(url + (qs ? '?' + qs : ''));
await until(() => document.getElementById('loading').classList.contains('hide'), null, 60000);
await W(1200); await shot('title');
// 叱られた瞬間を撮る（REACT=1）
if (process.env.REACT === '1') { let tw = '', tk = 0; const tt = async () => { try { const r = await ev(() => window.__shosa.gk?.tip || ''); if (r && r !== tw) { await W(500); await p.screenshot({ path: `${out}/tip-${++tk}.jpg`, quality: 80 }); } tw = r; } catch (_) { return; } setTimeout(tt, 120); }; tt(); }
if (process.env.SNAP) { let k = 0; const sn = async () => { try { await p.screenshot({ path: `${out}/snap-${String(++k).padStart(3, '0')}.jpg`, quality: 60 }); } catch (_) { return; } setTimeout(sn, +process.env.SNAP); }; setTimeout(sn, 4000); }
if (process.env.REACT === '1') { let was = '', k = 0; const tick = async () => { try { const r = await ev(() => document.querySelector('#gk .gk-shout b')?.textContent || ''); if (r && r !== was) { await W(650); await p.screenshot({ path: `${out}/react-${++k}.jpg`, quality: 80 }); } was = r; } catch (_) { return; } setTimeout(tick, 110); }; tick(); }
const startTap = async name => { await until(() => window.__shosa.gk?.waitStart === true, null, 20000); await W(900); if (name) await shot(name); if (phone) await p.mouse.click(422, 260); else await p.keyboard.press(' '); };

async function playGood(tag) {
  const g = await gk();
  await until(() => window.__shosa.gk?.phase === 'doma'); await hasVerb('bow'); await W(300);
  // お母さんが下げはじめたら一緒に下げ、30度くらいで止め、お母さんが上げたら上げる
  await until(() => window.__shosa.gk.momBow > 3, null, 15000);
  await hold('bow', () => window.__shosa.gk.myBow >= 28);
  await W(200); await shot(`${tag}-bow`);
  if (g.bare && process.env.GIFTWRONG !== '1') { await tap('items'); await tap('iSocks'); await W(1600); }
  await hold('talk', () => (window.__shosa.gk.talkT || 0) >= window.__shosa.gk.nameEnd + 0.15);
  if (process.env.GIFTWRONG === '1' ? g.gift === 'sweets' : g.gift === 'ice') { await tap('give'); await W(2600); }
  if (process.env.GIFTWRONG === '1' && g.bare) { /* はだしのまま */ }
  await until(() => window.__shosa.gk.dozo, null, 15000); await W(1500);
  await tap('up');
  if (g.upto === 'up') return;
  await until(() => window.__shosa.gk.phase === 'shoes', null, 20000); await hasVerb('kneel'); await W(1800); await shot(`${tag}-shoes`);
  await tap('kneel');
  await hold('rotL', () => { const y = window.__shosa.gk.shoeYaw || 0; return Math.abs(Math.atan2(Math.sin(y - Math.PI), Math.cos(y - Math.PI))) < 0.12; }, 6000);
  const side = await ev(() => window.__shosa.gk.pSide);
  if (side > 0) await hold('movR', () => (window.__shosa.gk.shoeX ?? 0) <= -0.5, 6000);    // 美咲さんと反対のはしへ
  else await hold('movL', () => (window.__shosa.gk.shoeX ?? 0) >= 0.2, 6000);
  await W(200); await shot(`${tag}-shoes-set`); await tap('put');
  if (g.upto === 'shoes') return;
  await until(() => window.__shosa.gk.phase === 'hall', null, 20000); await hasVerb('walk'); await W(600);
  await hold('walk', () => window.__shosa.gk.z >= 1.55);
  await tap('slip'); await W(300);
  await hold('walk', () => window.__shosa.gk.z >= 1.68);
  await tap('step1'); await W(700);
  await hold('walk', () => window.__shosa.gk.phase !== 'hall' || window.__shosa.gk.z >= 2.45);
}
async function playRoom(tag, mode) {
  await until(() => window.__shosa.gk?.phase === 'room', null, 20000); await hasVerb('walk'); await W(800);
  if (mode === 'funny') {   // 座布団の上まで歩いて、そのまま座り、立ったまま話す…の逆：座布団に座って、袋ごと渡す
    await hold('talk', () => (window.__shosa.gk.talkT || 0) >= 1.0); await W(1500);
    await hold('walk', () => window.__shosa.gk.z >= 2.86); await W(600); await shot(`${tag}-oncushion`);
    await tap('sit'); await W(800);
    await hold('bow', () => window.__shosa.gk.myBow >= 30); await W(1500);
    await tap('gift'); await tap('offer'); await W(2500); await shot(`${tag}-bag`);
    await until(() => window.__shosa.gk.phase === 'end' || window.__shosa.gk.sentOff, null, 30000); return;
  }
  await hold('walk', () => window.__shosa.gk.z >= 2.4); await W(300);
  await tap('sit'); await W(900); await shot(`${tag}-seated`);
  await hold('talk', () => (window.__shosa.gk.talkT || 0) >= 4.05); await W(600);
  await hold('bow', () => window.__shosa.gk.myBow >= 35); await W(1200); await shot(`${tag}-zarei`);
  await tap('gift'); await tap('out'); await W(600); await tap('spin'); await W(400); await tap('spin'); await W(400); await shot(`${tag}-box`);
  await tap('offer'); await W(2600); await shot(`${tag}-given`);
  await until(() => window.__shosa.gk.invited, null, 15000); await W(2000);
  await tap('cushion');
}
async function playNaive(tag) {
  await until(() => window.__shosa.gk?.phase === 'doma'); await hasVerb('bow');
  await until(() => window.__shosa.gk.momBow > 3, null, 15000);
  await hold('bow', () => window.__shosa.gk.myBow >= 9); await W(800);
  await tap('up');
  const u = (await gk()).upto; if (u === 'up') return;   // 訪問1は上がったところで終わる
  if (!(await off())) { await until(() => window.__shosa.gk.phase === 'shoes' || window.__shosa.gk.sentOff, null, 20000); await tap('go'); }
  if (u === 'shoes') return;
  if (!(await off())) { await until(() => window.__shosa.gk.phase === 'hall' || window.__shosa.gk.sentOff, null, 20000); await hold('walk', () => window.__shosa.gk.phase !== 'hall' || window.__shosa.gk.z >= 2.45 || window.__shosa.gk.sentOff); }
}
async function playFunny(tag) {
  await until(() => window.__shosa.gk?.phase === 'doma'); await hasVerb('bow');
  await until(() => window.__shosa.gk.momBow > 3, null, 15000);
  await hold('bow', () => window.__shosa.gk.myBow >= 60); await W(300); await shot(`${tag}-deep`); await W(3500);
  await tap('items'); await tap('iPhone'); await W(600);
  await hold('talk', () => (window.__shosa.gk.talkT || 0) >= 2.8); await W(1500);
  await hold('rotL', () => Math.abs(Math.atan2(Math.sin(window.__shosa.gk.yaw || 0), Math.cos(window.__shosa.gk.yaw || 0))) > 2.6, 4000); await W(800); await shot(`${tag}-turned`);
  await tap('up');
  const u = (await gk()).upto; if (u === 'up') return;
  if (!(await off())) { await until(() => window.__shosa.gk.phase === 'shoes' || window.__shosa.gk.sentOff, null, 20000); await tap('kneel'); await W(400); await tap('put'); }
  if (u === 'shoes') return;
  if (!(await off())) { await until(() => window.__shosa.gk.phase === 'hall' || window.__shosa.gk.sentOff, null, 20000); await tap('slip'); await hold('walk', () => window.__shosa.gk.phase !== 'hall' || window.__shosa.gk.z >= 2.45 || window.__shosa.gk.sentOff); }
}

const log = [];
await p.click(process.env.DAILY === '1' ? '[data-act=gkDaily]' : '[data-act=genkan]');
for (let round = 0; round < (CHAIN ? 12 : 1); round++) {
  await startTap(`start-r${round}`);
  const g = await gk(); const tag = `v${g.visit}d${g.day}`;
  if (g.visit !== 8) { await until(() => window.__shosa.gk?.phase === 'doma'); await W(300); await shot(`${tag}-doma`); }
  await ev(() => { window.__idle = 0; window.__playT = 0; let last = performance.now(); const f = () => { const n = performance.now(), d = (n - last) / 1000; last = n; const g = window.__shosa.gk; if (g && window.__shosa.mode !== 'result') { window.__playT += d; if (!(g.verbs || []).length || document.body.classList.contains('gk-react')) window.__idle += d; } window.__idleRaf = requestAnimationFrame(f); }; f(); });
  try {
    if (g.phase === 'room' || (await ev(() => window.__shosa.gk?.phase)) === 'room' || g.visit === 8) await playRoom(tag, skill);
    else if (skill === 'good') await playGood(tag); else if (skill === 'funny') await playFunny(tag); else await playNaive(tag);
  } catch (e) { console.log('step error:', e.message.slice(0, 120), await gk(), errs.slice(0, 5)); }
  await until(() => window.__shosa.mode === 'result', null, 40000); await W(1200); await shot(`${tag}-end`);
  const r = await ev(() => window.__shosa.result); const idle = await ev(() => window.__idle), playT = await ev(() => window.__playT);
  log.push({ visit: r.visit, day: r.day, ok: `${r.ok}/${r.total}`, score: `${r.score}/${r.maxScore}`, best: r.best, idle: +idle.toFixed(1), playT: +playT.toFixed(1), pass: r.pass, sentOff: r.sentOff, gift: g.gift, bare: g.bare, demo: g.demo, miss: Object.entries(r.rec).filter(([, v]) => !v.ok).map(([k]) => k), newSeen: r.newSeen });
  if (!CHAIN || r.visit >= 8) break;
  await p.click('[data-act=genkanNext]');
}
// 反応図鑑を開いて撮る
await p.click('#genkanEnd [data-act=gkBook]'); await W(700); await shot('book');
const fps = await ev(() => Math.round(window.__shosa.fps));
await W(1200); const clipInfo = await ev(() => { const c = window.__shosa.gkClip; return c ? { supported: c.supported, type: c.type, n: c.list.length, best: c.best && c.best.key, kb: c.best && Math.round(c.best.blob.size / 1024) } : null; }); console.log('clip:', JSON.stringify(clipInfo));
if (clipInfo && clipInfo.best) { const b64 = await ev(async () => { const b = window.__shosa.gkClip.best.blob; const buf = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < buf.length; i += 32768) s += String.fromCharCode(...buf.subarray(i, i + 32768)); return btoa(s); }); fs.writeFileSync(`${out}/clip.${clipInfo.type.includes('mp4') ? 'mp4' : 'webm'}`, Buffer.from(b64, 'base64')); }
const thumbs = await ev(() => Object.keys(JSON.parse(localStorage.getItem('shosa.gkthumb') || '{}'))); console.log('thumbs:', thumbs.join(','));
console.log(JSON.stringify({ skill, lang, phone, fps, log }, null, 1));
console.log('errors:', errs.filter(e => !/PropertyBinding/.test(e)).slice(0, 10));
await b.close();
