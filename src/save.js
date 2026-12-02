// 保存：設定・進み具合・見つけた珍事（このブラウザの中だけ）
const KEY = 'shosa.v1';
const DEF = { settings: { subSize: 'm', sens: 1, assist: '0', quality: 'high', vol: 0.8, controls: 'easy', style: 'toon', guide: 'off', lang: 'ja' }, progress: {}, finds: {}, best: {}, book: {}, partyBest: 0 };
export function load() {
  try { const d = JSON.parse(localStorage.getItem(KEY) || 'null'); if (d) {
    const o = { ...DEF, ...d, settings: { ...DEF.settings, ...d.settings } };
    // はじめの言葉は日本語（2026-12-02）。自分で選んでいない人は、前の英語の決まりから日本語へ移す
    if (!o.settings.langChosen) o.settings.lang = 'ja';
    return o;
  } } catch (e) { /* 使えない環境 */ }
  return structuredClone(DEF);
}
export function save(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* 保存できなくても遊べる */ } }
