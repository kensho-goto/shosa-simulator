// アニメ風の見た目：段のある陰影・濃い色・黒いふち線・大きな目
// 写実の材質をあとから置きかえる（設定「見た目」で写実に戻せる）
import * as THREE from 'three';
import { OutlineEffect } from 'three/addons/effects/OutlineEffect.js';

// 3段の明暗（影・中間・明るい）
function gradient() {
  const d = new Uint8Array([90, 175, 255]);
  const t = new THREE.DataTexture(d, d.length, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true;
  return t;
}
const GRAD = gradient();

// 色を少し濃く・明るく
function pop(c, s = 1.3, l = 1.06) {
  const hsl = {}; c.getHSL(hsl);
  return new THREE.Color().setHSL(hsl.h, Math.min(1, hsl.s * s), Math.min(0.92, hsl.l * l));
}

export function toonMaterial(m) {
  if (!m || m.isMeshToonMaterial || m.isShaderMaterial || m.isMeshBasicMaterial || m.isLineBasicMaterial || m.isPointsMaterial) return m;
  const t = new THREE.MeshToonMaterial({
    name: m.name, color: m.color ? pop(m.color) : 0xffffff, map: m.map || null, gradientMap: GRAD,
    normalMap: m.normalMap || null, alphaMap: m.alphaMap || null, alphaTest: m.alphaTest || 0,
    transparent: m.transparent, opacity: m.opacity, side: m.side, depthWrite: m.depthWrite, depthTest: m.depthTest,
    emissive: m.emissive ? m.emissive.clone() : 0x000000, emissiveMap: m.emissiveMap || null, emissiveIntensity: m.emissiveIntensity ?? 1,
    vertexColors: m.vertexColors, visible: m.visible, polygonOffset: m.polygonOffset, polygonOffsetFactor: m.polygonOffsetFactor, polygonOffsetUnits: m.polygonOffsetUnits,
  });
  if (m.normalScale && t.normalScale) t.normalScale.copy(m.normalScale).multiplyScalar(0.35);   // 凹凸は弱く
  // 部屋の写真の質感：土壁・布・石は単色に、木と畳は模様だけ残して凹凸を消す
  const pb = m.userData.pbr;
  if (pb) {
    t.normalMap = null;
    if (/plaster|linen|slate/.test(pb)) { t.map = null; t.color = pop(m.color, 1.15, /plaster/.test(pb) ? 1.08 : 1.0); }
  }
  t.userData = { ...m.userData, from: m };
  // 半透明（髪のふち・しみ）や光る面には、ふち線を付けない
  if (m.transparent || (m.emissiveIntensity > 0.5 && m.emissive && m.emissive.getHex())) t.userData.outlineParameters = { visible: false };
  return t;
}

// 置きかえ：同じ材質は同じ置きかえ先にする（共有を保つ）
export function toonify(root, cache = new Map()) {
  const conv = m => { if (!cache.has(m)) cache.set(m, toonMaterial(m)); return cache.get(m); };
  root.traverse(o => {
    if (!o.isMesh || o.userData.noToon) return;
    o.material = Array.isArray(o.material) ? o.material.map(conv) : conv(o.material);
  });
  return cache;
}

// アニメ風の頭：写実の頭と髪を隠し、大きな頭（大きな目・眉・口・髪）を頭の骨に付ける。
// 体・手・骨の動きは写実のまま。目線・まばたき・口・表情は、元の顔の動きと同じ値で動かす。
export const LOOKS = {
  player: { skin: '#f6cba8', hair: '#221a15', style: 'short', brow: '#221a15' },
  partner: { skin: '#f9d6bd', hair: '#4a2a1a', style: 'pony', brow: '#3a2216', band: '#e8b84a', lash: true },
  father: { skin: '#eebd98', hair: '#a8a29a', style: 'side', brow: '#7d776f', glasses: true, wig: '#2b2420' },
  mother: { skin: '#f6d0b4', hair: '#5a3422', style: 'bob', brow: '#4a2a1a', lash: true },
};
const HIDE = new THREE.MeshBasicMaterial({ visible: false });
const toonM = (c, o = {}) => new THREE.MeshToonMaterial({ color: c, gradientMap: GRAD, ...o });
const basicM = (c) => { const m = new THREE.MeshBasicMaterial({ color: c }); m.userData.outlineParameters = { visible: false }; return m; };
const sph = (r, ws = 32, hs = 20, ...a) => new THREE.SphereGeometry(r, ws, hs, ...a);

export class CartoonHead {
  constructor(actor, look) {
    const B = actor.bones; this.look = look;
    actor.root.updateMatrixWorld(true);
    // 写実の頭・髪を隠す
    actor.model.traverse(o => {
      if (!o.isMesh) return;
      const h = m => (m && /head|opacity|hairEdge/.test(m.name)) ? HIDE : m;
      o.material = Array.isArray(o.material) ? o.material.map(h) : h(o.material);
    });
    const R = this.R = 0.122;
    const hw = new THREE.Vector3(); B.Head.getWorldPosition(hw);
    const G = this.G = new THREE.Group();
    G.position.copy(hw).add(new THREE.Vector3(0, 0.1, 0.012));
    actor.root.add(G); actor.root.updateMatrixWorld(true);
    const skin = toonM(look.skin), hair = toonM(look.hair), dark = basicM('#2a1712');
    const add = (geo, mat, x = 0, y = 0, z = 0, sc) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (sc) m.scale.set(...sc); m.castShadow = true; m.userData.noToon = true; m.frustumCulled = false; G.add(m); return m; };
    // 頭・耳・鼻・首
    add(sph(R, 40, 28), skin, 0, 0, 0, [1, 1.06, 0.97]);
    if (look.style !== 'bob') for (const x of [-1, 1]) add(sph(0.027, 16, 12), skin, x * R * 0.98, -0.012, -0.004, [0.6, 1, 0.9]);
    add(sph(0.017, 16, 12), skin, 0, -0.022, R * 0.97, [1, 0.9, 1]);
    add(new THREE.CylinderGeometry(0.046, 0.05, 0.13, 20), skin, 0, -R - 0.02, -0.012);
    // 目（白目・黒目・光）
    this.eyes = [];
    const white = toonM('#ffffff'); white.userData.outlineParameters = { thickness: 0.006, color: [0.08, 0.05, 0.04], alpha: 1 };
    const pupilM = basicM('#17110d'), shineM = basicM('#ffffff');
    for (const x of [-1, 1]) {
      const eg = new THREE.Group(); eg.position.set(x * 0.046, 0.016, R * 0.86); G.add(eg);
      const rE = 0.034;
      const w = new THREE.Mesh(sph(rE, 28, 20), white); w.userData.noToon = true; eg.add(w);
      const p = new THREE.Mesh(sph(0.0135, 20, 14), pupilM); p.scale.z = 0.4; p.userData.noToon = true; eg.add(p);
      const hl = new THREE.Mesh(sph(0.0042, 10, 8), shineM); hl.userData.noToon = true; eg.add(hl);
      if (look.lash) { const l = new THREE.Mesh(new THREE.TorusGeometry(rE * 1.02, 0.0028, 6, 20, Math.PI * 0.75), dark); l.rotation.z = Math.PI * 0.125; l.position.z = 0.004; eg.add(l); }
      this.eyes.push({ g: eg, p, hl, rE, x });
    }
    // 眉
    this.brows = [];
    for (const x of [-1, 1]) {
      const b = add(new THREE.CapsuleGeometry(0.0062, 0.026, 4, 10), basicM(look.brow), x * 0.047, 0.066, R * 0.93);
      b.rotation.z = Math.PI / 2; this.brows.push({ m: b, x });
    }
    // 口（暗い楕円＋舌）
    this.mouth = add(sph(0.025, 24, 14), basicM('#5a1e1a'), 0, -0.058, R * 0.88, [1, 0.2, 0.45]);
    // 髪
    const st = look.style;
    if (st === 'short' || st === 'pony') {
      add(sph(R * 1.07, 40, 24, 0, Math.PI * 2, 0, Math.PI * 0.5), hair, 0, 0.008, -0.008, [1, 1.08, 1]).rotation.x = -0.32;
      add(sph(R * 0.9, 28, 16), hair, 0, 0.088, 0.03, [1.05, 0.3, 0.8]);   // 前髪
      for (const x of [-1, 1]) add(sph(0.04, 16, 12), hair, x * R * 0.9, 0.035, -0.01, [0.45, 1, 1]);   // もみあげ
    }
    if (st === 'pony') {
      add(sph(0.06, 20, 14), hair, 0, 0.015, -R * 1.12, [0.8, 1.25, 0.8]).rotation.x = 0.5;
      add(new THREE.TorusGeometry(0.03, 0.009, 8, 16), toonM(look.band), 0, 0.05, -R * 0.98).rotation.x = 1.0;
    }
    if (st === 'bob') {
      add(sph(R * 1.12, 40, 28, Math.PI * 0.5 + 0.9, Math.PI * 2 - 1.8, 0, Math.PI * 0.72), hair, 0, 0.01, -0.006, [1, 1.08, 1]);
      add(sph(R * 1.09, 40, 24, 0, Math.PI * 2, 0, Math.PI * 0.42), hair, 0, 0.012, 0.0, [1, 1.08, 1]).rotation.x = -0.2;
      add(sph(R * 0.95, 28, 16), hair, -0.02, 0.09, 0.03, [1.0, 0.3, 0.8]).rotation.z = 0.25;
    }
    if (st === 'side') {
      add(sph(R * 1.05, 36, 20, Math.PI * 0.5 + 1.25, Math.PI * 2 - 2.5, Math.PI * 0.3, Math.PI * 0.15), hair, 0, 0.01, 0, [1, 1.06, 1]);
      add(sph(R * 1.02, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.16), hair, 0, 0.004, -0.03, [1, 1.06, 1]);
    }
    // お父さんの頭の上は、少し黒すぎる（実はカツラ。大事件で飛ぶ）
    if (look.wig) {
      const w = add(sph(R * 1.075, 36, 20, 0, Math.PI * 2, 0, Math.PI * 0.36), toonM(look.wig, { }), 0, 0.006, 0.004, [1, 1.08, 1]);
      w.rotation.x = -0.12; this.wig = w;
      this.wigHome = { pos: w.position.clone(), quat: w.quaternion.clone(), scale: w.scale.clone() };
    }
    if (look.glasses) {
      const fr = basicM('#3b2a1e');
      this.glasses = [];
      for (const x of [-1, 1]) { const r = add(new THREE.TorusGeometry(0.036, 0.0035, 8, 28), fr, x * 0.046, 0.016, R * 0.86 + 0.034); this.glasses.push(r); }
      const br = add(new THREE.CylinderGeometry(0.0028, 0.0028, 0.022, 6), fr, 0, 0.022, R * 0.86 + 0.036); br.rotation.z = Math.PI / 2; this.glasses.push(br);
      this.glassesY = this.glasses.map(m => m.position.y);
    }
    B.Head.attach(G);
    this.tmp = new THREE.Vector3();
  }
  update(actor, blink, F, lookDown) {
    const G = this.G;
    // 目線：見ている先（なければ少し下の前）を、頭の中の向きに直す
    let tgtL = null;
    if (actor._eyeTgt) tgtL = G.worldToLocal(this.tmp.copy(actor._eyeTgt));
    const sac = actor.gaze ? actor.gaze.sac : { x: 0, y: 0 };
    const squash = Math.max(0.08, 1 - Math.max(blink, lookDown * 0.6));
    for (const e of this.eyes) {
      const d = tgtL ? tgtL.clone().sub(e.g.position).normalize() : new THREE.Vector3(0, -0.08, 1).normalize();
      d.x += sac.x * 2; d.y += sac.y * 2;
      d.z = Math.max(d.z, 0.72); d.normalize();
      e.p.position.copy(d).multiplyScalar(e.rE * 0.9);
      e.p.lookAt(G.localToWorld(e.g.position.clone().add(d.clone().multiplyScalar(1))));
      e.hl.position.copy(e.p.position).add(new THREE.Vector3(0.005, 0.0055, 0.006));
      e.g.scale.y = squash;
    }
    const worry = F.worry, smile = F.smile;
    const anger = actor.s.anger || 0;   // 怒り：眉の内側を下げる
    for (const b of this.brows) { b.m.rotation.z = Math.PI / 2 - b.x * worry * 0.5 * (1 - anger) + b.x * smile * 0.1 + b.x * anger * 0.75; b.m.position.y = 0.066 + worry * 0.008 * (1 - anger) + smile * 0.004 - anger * 0.006; }
    const jaw = F.jaw;
    this.mouth.scale.set(1 + smile * 0.7 - jaw * 0.15 - worry * 0.35 * (1 - anger) + anger * 0.5, 0.16 + jaw * 1.4 + worry * 0.55 + smile * 0.3 + anger * 0.6, 0.45);
  }
}

// ふち線つきで描く
export function outlineRenderer(renderer) {
  return new OutlineEffect(renderer, { defaultThickness: 0.0035, defaultColor: [0.07, 0.05, 0.04], defaultAlpha: 1, defaultKeepAlive: true });
}

// 家の中なので、靴を靴下に見せる（足首から下の色を靴下の色にぬる）。
//  骨の重みで足（Foot・Toe）を見分ける。ブーツの人は、すねの下のほうも（ハイソックスに見える）。
const SOCK = new THREE.Color('#d9d4ca');
export function sockify(actor, { calf = 0 } = {}) {
  const mats = new Set();
  const U = actor.sockOn = { value: 1 };
  actor.model.traverse(o => {
    if (!o.isSkinnedMesh) return;
    const geo = o.geometry;
    if (!geo.getAttribute('sock')) {
      const bones = o.skeleton.bones.map(b => b.name);
      const isFoot = bones.map(n => /_(Foot|Toe0)$/.test(n));
      const isCalf = bones.map(n => /_Calf$/.test(n));
      const si = geo.getAttribute('skinIndex'), sw = geo.getAttribute('skinWeight'), pos = geo.getAttribute('position');
      geo.computeBoundingBox(); const y0 = geo.boundingBox.min.y, y1 = geo.boundingBox.max.y;
      const a = new Float32Array(pos.count);
      for (let i = 0; i < pos.count; i++) {
        let f = 0, c = 0;
        for (let k = 0; k < 4; k++) { const b = si.getComponent(i, k), w = sw.getComponent(i, k); if (isFoot[b]) f += w; if (isCalf[b]) c += w; }
        const h = (pos.getY(i) - y0) / (y1 - y0 || 1);
        a[i] = f > 0.5 || (calf && c > 0.6 && h < calf) ? 1 : 0;
      }
      geo.setAttribute('sock', new THREE.BufferAttribute(a, 1));
    }
    for (const m of [].concat(o.material)) if (m && m.isMeshToonMaterial) mats.add(m);
  });
  for (const m of mats) {
    if (m.userData.sock) continue; m.userData.sock = true;
    m.onBeforeCompile = sh => {
      sh.uniforms.sockColor = { value: SOCK }; sh.uniforms.sockOn = U;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float sock;\nvarying float vSock;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSock = sock;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vSock;\nuniform vec3 sockColor;\nuniform float sockOn;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, sockColor, step(0.5, vSock) * sockOn);');
    };
    m.customProgramCacheKey = () => 'sock';
    m.needsUpdate = true;
  }
}

// 体の絵柄を頭にそろえる：写真の布の模様・しわを平らな色にし、手や脚の肌を頭と同じ色にする。
//  ① 手の骨につながる頂点の UV から、もとの肌の色を拾う ② 肌に近い色は、頭の肌の色にぬりかえる
//  ③ それ以外は、ぼかしてから色の段を減らす（アニメのぬり分けのように）
export function flattenBody(actor, look, tries = 0) {
  const meshes = [];
  actor.model.traverse(o => { if (o.isSkinnedMesh && o.material && !Array.isArray(o.material) && o.material.map && o.material.visible !== false) meshes.push(o); });
  if (!meshes.length) return;
  const mat = meshes[0].material, img = mat.map && mat.map.image;
  if (mat.userData.flat) return;
  if (!img || !img.width || img.complete === false) { if (tries < 80) setTimeout(() => flattenBody(actor, look, tries + 1), 250); return; }   // 模様の画像の読み込みを待つ
  const S = 1024, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const c = cv.getContext('2d', { willReadFrequently: true });
  // ぼかして細かい模様を消す（小さくして戻す）
  const sm = document.createElement('canvas'); sm.width = sm.height = 192;
  sm.getContext('2d').drawImage(img, 0, 0, 192, 192);
  c.imageSmoothingEnabled = true; c.drawImage(sm, 0, 0, S, S);
  const blur = c.getImageData(0, 0, S, S);
  c.drawImage(img, 0, 0, S, S); const orig = c.getImageData(0, 0, S, S);
  // 手（と、出ていれば脚）の肌の色を拾う
  const samples = [], legS = [], cloth = [];
  for (const o of meshes) {
    const g = o.geometry, uv = g.getAttribute('uv'), si = g.getAttribute('skinIndex'), sw = g.getAttribute('skinWeight');
    if (!uv || !si) continue;
    const hand = o.skeleton.bones.map(b => /_(Hand|Finger\d*)$/.test(b.name)), calf = o.skeleton.bones.map(b => /_Calf$/.test(b.name));
    for (let i = 0; i < uv.count; i += 3) {
      let w = 0, wc = 0; for (let k = 0; k < 4; k++) { if (hand[si.getComponent(i, k)]) w += sw.getComponent(i, k); if (calf[si.getComponent(i, k)]) wc += sw.getComponent(i, k); }
      let u = uv.getX(i) % 1, v = uv.getY(i) % 1; if (u < 0) u += 1; if (v < 0) v += 1;
      const x = Math.min(S - 1, Math.floor(u * S)), y = Math.min(S - 1, Math.floor((mat.map.flipY ? 1 - v : v) * S));
      const j = (y * S + x) * 4, col = [blur.data[j], blur.data[j + 1], blur.data[j + 2]];
      if (w < 0.7 && wc < 0.8) { cloth.push(col); continue; }   // 服（体に実際に貼られている所の色）
      (w >= 0.7 ? samples : legS).push(col);
    }
  }
  const med = (L, k) => { const a = L.map(s => s[k]).sort((x, y) => x - y); return a.length ? a[a.length >> 1] : 0; };
  const ref = samples.length > 20 ? [med(samples, 0), med(samples, 1), med(samples, 2)] : null;
  let leg = legS.length > 20 ? [med(legS, 0), med(legS, 1), med(legS, 2)] : null;
  if (leg && (!ref || Math.abs(leg[0] - ref[0]) + Math.abs(leg[1] - ref[1]) + Math.abs(leg[2] - ref[2]) > 110 || !(leg[0] > leg[1]))) leg = null;   // ズボンの色は肌にしない
  const isSkin = (r, g, bl, R0, th) => R0 && Math.abs(r - R0[0]) + Math.abs(g - R0[1]) + Math.abs(bl - R0[2]) < th && r > g && g >= bl - 8;
  const sR = parseInt(look.skin.slice(1, 3), 16), sG = parseInt(look.skin.slice(3, 5), 16), sB = parseInt(look.skin.slice(5, 7), 16);
  const out = c.createImageData(S, S), d = out.data, b = blur.data, od = orig.data;
  // 似た色をまとめる（k-means で 7 色の絵の具にする）。ぼかした色で分けるので、境目がなめらか
  const pal = [], px = [];
  for (let j = 0; j < b.length; j += 4 * 61) px.push([b[j], b[j + 1], b[j + 2]]);
  for (let k = 0; k < 7; k++) pal.push(px[Math.floor((k + 0.5) / 7 * px.length)].slice());
  const near = (r, g, bb) => { let bi = 0, bd = 1e9; for (let k = 0; k < pal.length; k++) { const p = pal[k], dd = (p[0] - r) ** 2 + (p[1] - g) ** 2 + (p[2] - bb) ** 2; if (dd < bd) { bd = dd; bi = k; } } return bi; };
  for (let it = 0; it < 8; it++) {
    const sum = pal.map(() => [0, 0, 0, 0]);
    for (const p of px) { const k = near(p[0], p[1], p[2]); sum[k][0] += p[0]; sum[k][1] += p[1]; sum[k][2] += p[2]; sum[k][3]++; }
    sum.forEach((v, k) => { if (v[3]) pal[k] = [v[0] / v[3], v[1] / v[3], v[2] / v[3]]; });
  }
  // 近い色どうしは1色にまとめる（同じ服が2色に割れないように）
  for (let a = 0; a < pal.length; a++) for (let bq = a + 1; bq < pal.length; bq++) {
    const A = pal[a], B = pal[bq];
    if (A && B && Math.abs(A[0] - B[0]) + Math.abs(A[1] - B[1]) + Math.abs(A[2] - B[2]) < 80) { pal[a] = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2]; pal.splice(bq, 1); bq = a; }
  }
  // 服のいちばん多い色より暗い「しわの影」は、その色にまとめる（濃い色のスーツの背中に黒いしみが出ないように）。
  //  服そのものが黒い人（いちばん多い色が暗い）は、何もしない
  {
    const cnt = pal.map(() => 0);
    for (const q of cloth) if (!isSkin(q[0], q[1], q[2], ref, 85)) cnt[near(q[0], q[1], q[2])]++;
    const dom = cnt.indexOf(Math.max(...cnt)), D = pal[dom], lum = P => 0.3 * P[0] + 0.59 * P[1] + 0.11 * P[2];
    if (D && lum(D) > 38) for (let k = 0; k < pal.length; k++) {
      const P = pal[k]; if (k === dom || isSkin(P[0], P[1], P[2], ref, 85)) continue;
      const chroma = Math.max(...P) - Math.min(...P);
      if (lum(P) < lum(D) && chroma < 45 && Math.abs(P[0] - D[0]) + Math.abs(P[1] - D[1]) + Math.abs(P[2] - D[2]) < 190) pal[k] = D.slice();
    }
  }
  // 肌の印。まわりがほとんど服の所にある、小さな肌の点は服にもどす（茶色い服の胸に、だいだい色のしみが出ないように）
  const N = S * S, sk = new Uint8Array(N);
  for (let i = 0, j = 0; i < N; i++, j += 4) sk[i] = (isSkin(b[j], b[j + 1], b[j + 2], ref, 85) || isSkin(b[j], b[j + 1], b[j + 2], leg, 70)) ? 1 : 0;
  const I = new Uint32Array((S + 1) * (S + 1));   // 数え上げの表（四角の中の肌の数を、すぐ出す）
  for (let y = 0; y < S; y++) { let row = 0; for (let x = 0; x < S; x++) { row += sk[y * S + x]; I[(y + 1) * (S + 1) + x + 1] = I[y * (S + 1) + x + 1] + row; } }
  const RAD = 10, keepSkin = i => {
    const x = i % S, y = (i / S) | 0, x0 = Math.max(0, x - RAD), x1 = Math.min(S, x + RAD + 1), y0 = Math.max(0, y - RAD), y1 = Math.min(S, y + RAD + 1);
    const n = I[y1 * (S + 1) + x1] - I[y0 * (S + 1) + x1] - I[y1 * (S + 1) + x0] + I[y0 * (S + 1) + x0];
    return n / ((x1 - x0) * (y1 - y0)) > 0.12;
  };
  for (let j = 0; j < d.length; j += 4) {
    const r = b[j], g = b[j + 1], bl = b[j + 2];   // 肌もぼかした色で見分ける（まだらにしない）
    if (sk[j >> 2] && keepSkin(j >> 2)) { d[j] = sR; d[j + 1] = sG; d[j + 2] = sB; }
    else { const p = pal[near(b[j], b[j + 1], b[j + 2])]; d[j] = p[0]; d[j + 1] = p[1]; d[j + 2] = p[2]; }
    d[j + 3] = 255;
  }
  c.putImageData(out, 0, 0);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = mat.map.colorSpace; tex.flipY = mat.map.flipY; tex.wrapS = mat.map.wrapS; tex.wrapT = mat.map.wrapT; tex.anisotropy = 4;
  for (const o of meshes) { o.material.map = tex; o.material.color.set('#ffffff'); o.material.normalMap = null; o.material.userData.flat = true; o.material.needsUpdate = true; }
  actor.flat = { ref, leg, n: samples.length };
}
