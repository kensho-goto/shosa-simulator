// 叫ばれた瞬間を、短い動画にする（人に見せたくなる「切り抜き」）。
//  ・3D の画面に、叫びの字・集中線・ロゴを描き足して、1つの絵として録る（字は画面の上に別に出ているので、そのままだと映らない）。
//  ・音も入れる（効果音と声の出口を、録画にもつなぐ）。
//  ・録れない機械（古い Safari など）では、何もしない（遊びは止めない）。
//  ・動画は、この端末の中だけ。どこにも送らない。保存か共有は、遊んだ人が押した時だけ。
const pickType = () => {
  if (typeof MediaRecorder === 'undefined') return null;
  for (const t of ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']) if (MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) return t;
  return null;
};
export class Clip {
  constructor(gl, sfx) {
    this.gl = gl; this.sfx = sfx; this.type = pickType(); this.rec = null; this.best = null; this.list = [];
    this.ok = !!(this.type && gl && gl.captureStream !== undefined && HTMLCanvasElement.prototype.captureStream);
  }
  get supported() { return this.ok; }
  // key：反応の名前・text：叫び・joy：ほめられた時・rank：見せたい順（大きいほど）
  start(key, text, joy, rank = 1) {
    if (!this.ok || this.rec) return;
    try {
      const W = 720, H = Math.round(W * this.gl.height / this.gl.width) || 405;
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
      const stream = cv.captureStream(30);
      const S = this.sfx; let dest = null;
      if (S && S.ctx && S.master) { dest = S.ctx.createMediaStreamDestination(); S.master.connect(dest); dest.stream.getAudioTracks().forEach(t => stream.addTrack(t)); }
      const rec = new MediaRecorder(stream, { mimeType: this.type, videoBitsPerSecond: 2_500_000 });
      const chunks = []; rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
      const t0 = performance.now();
      let raf = 0;
      const draw = () => {
        const t = (performance.now() - t0) / 1000;
        c.drawImage(this.gl, 0, 0, W, H);
        // 集中線
        c.save(); c.translate(W / 2, H * 0.45);
        c.fillStyle = joy ? 'rgba(255,236,150,.55)' : 'rgba(20,8,4,.7)';
        for (let i = 0; i < 64; i++) { const a = i / 64 * Math.PI * 2 + (i % 3) * 0.01, r0 = H * (0.36 + (i % 4) * 0.03), r1 = W; c.beginPath(); c.moveTo(Math.cos(a - 0.012) * r0, Math.sin(a - 0.012) * r0); c.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); c.lineTo(Math.cos(a + 0.012) * r0, Math.sin(a + 0.012) * r0); c.fill(); }
        c.restore();
        // 叫び（ふち文字）
        if (t > 0.08) {
          const pop = Math.min(1, (t - 0.08) / 0.18), sc = pop < 1 ? 0.6 + 0.5 * Math.sin(pop * Math.PI / 2) : 1 + Math.sin(t * 20) * 0.02 * Math.max(0, 1.2 - t);
          c.save(); c.translate(W / 2 + (t < 0.5 ? Math.sin(t * 90) * 4 : 0), H * 0.8); c.rotate(-0.087); c.scale(sc, sc);
          let fs = Math.round(H * 0.15); c.font = `${fs}px "Dela Gothic One", sans-serif`;
          while (c.measureText(text).width > W * 0.9 && fs > 18) { fs -= 2; c.font = `${fs}px "Dela Gothic One", sans-serif`; }
          c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
          c.lineWidth = fs * 0.28; c.strokeStyle = '#2a1608'; c.strokeText(text, 0, fs * 0.08);
          c.fillStyle = joy ? '#ffd23a' : '#ff3b26'; c.strokeText(text, 0, 0); c.fillText(text, 0, 0);
          c.restore();
        }
        // ロゴ（右下・小さく）
        c.save(); c.font = `${Math.round(H * 0.05)}px "Dela Gothic One", sans-serif`; c.textAlign = 'right'; c.textBaseline = 'bottom'; c.lineJoin = 'round';
        c.lineWidth = 6; c.strokeStyle = '#2a1608'; c.fillStyle = '#ffd23a'; const lg = '所作! SHOSA'; c.strokeText(lg, W - 14, H - 10); c.fillText(lg, W - 14, H - 10); c.restore();
        raf = requestAnimationFrame(draw);
      };
      draw(); rec.start(200);
      this.rec = { rec, chunks, raf: () => cancelAnimationFrame(raf), dest, key, text, joy, rank };
    } catch (e) { this.rec = null; }
  }
  stop() {
    const R = this.rec; if (!R) return; this.rec = null;
    setTimeout(() => {
      R.rec.onstop = () => {
        R.raf(); if (R.dest && this.sfx && this.sfx.master) { try { this.sfx.master.disconnect(R.dest); } catch (_) { /* */ } }
        const blob = new Blob(R.chunks, { type: this.type.split(';')[0] });
        if (blob.size < 2000) return;
        const item = { key: R.key, text: R.text, joy: R.joy, rank: R.rank, blob };
        this.list.push(item);
        if (!this.best || item.rank >= this.best.rank) this.best = item;   // いちばん見せたいものを1つ残す
      };
      try { R.rec.stop(); } catch (_) { R.raf(); }
    }, 120);
  }
  // 図鑑用の小さな写真（字も入れる）。どの機械でも作れる
  snap(text, joy) {
    try {
      const W = 224, H = Math.round(W * this.gl.height / this.gl.width) || 126;
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
      c.drawImage(this.gl, 0, 0, W, H);
      let fs = 24; c.font = `${fs}px "Dela Gothic One", sans-serif`; while (c.measureText(text).width > W * 0.92 && fs > 10) { fs--; c.font = `${fs}px "Dela Gothic One", sans-serif`; }
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = fs * 0.3; c.strokeStyle = '#2a1608'; c.fillStyle = joy ? '#ffd23a' : '#ff3b26';
      c.save(); c.translate(W / 2, H * 0.8); c.rotate(-0.087); c.strokeText(text, 0, 0); c.fillText(text, 0, 0); c.restore();
      return cv.toDataURL('image/jpeg', 0.62);
    } catch (e) { return null; }
  }
  reset() { if (this.rec) { try { this.rec.rec.stop(); } catch (_) { /* */ } this.rec.raf(); this.rec = null; } this.best = null; this.list = []; }
  ext() { return this.type && this.type.startsWith('video/mp4') ? 'mp4' : 'webm'; }
  // 保存（スマホは共有のシート、パソコンは保存）
  async save(item, name) {
    item = item || this.best; if (!item) return false;
    const file = new File([item.blob], `${name}.${this.ext()}`, { type: item.blob.type });
    try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: '所作! SHOSA' }); return true; } } catch (e) { if (e && e.name === 'AbortError') return false; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000); return true;
  }
}
