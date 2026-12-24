// =============================================================
// Yol Geçen Hanı - KART ÇEKİMİ: seçim kartlarındaki resimler ve dükkân kapağı, oyunun kendi 3B motorundan çekilir.
// Kullanım: 1) node araclar/kart-kaydet.js   2) oyunu http://localhost:8785/?grafik=ultra ile aç
//           3) konsolda: s=document.createElement('script');s.src='araclar/kart.js';document.head.append(s)
//           4) await Kart.hepsi()   (ya da Kart.yol('sagSpiral'), Kart.tuzak('pervane'), Kart.kapak())
// =============================================================
window.Kart = (() => {
  const PI = Math.PI, BOY = 440, HAM = 880, bekle = ms => new Promise(r => setTimeout(r, ms)), kopya = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  let hazir = false;
  function hazirla(ortam = 'vadi', saat = 'ogle') {
    if (!hazir) { hazir = true; Oyun.elle(true); Vitrin.dur(); document.querySelectorAll('section, #hud, #perde').forEach(e => { e.style.display = 'none'; }); Sahne.kam.yanKay = Sahne.kam.yanS = 0; }
    Sahne.parcalariTemizle(); [...Sahne.arabalar.values ? Sahne.arabalar.values() : Sahne.arabalar].forEach(A => Sahne.arabaSil(A)); if (Sahne.saat !== saat || hazirla.ortam !== ortam) { hazirla.ortam = ortam; Sahne.ortamKur(ortam, saat); }
  }
  const ciz = (n = 8, t = 1) => { for (let i = 0; i < n; i++) Sahne.ciz(1 / 60, t + i / 60); };
  // Noktalar karenin içine tam sığsın: yön ve açı verilir, uzaklık ve merkez hesaplanır. en: karenin genişlik / yükseklik oranı
  function cercevele(N, yaw, pitch, fov, dolu = 0.86, kay = [0, 0], en = 1) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), f = [cp * cy, -sp, cp * sy], r = [-sy, 0, cy], u = [cy * sp, cp, sy * sp], T = Math.tan(fov * PI / 360), nok = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    let o = [0, 1, 2].map(i => N.reduce((s, p) => s + p[i], 0) / N.length), U = 30;
    for (let k = 0; k < 24; k++) {
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of N) { const d = [0, 1, 2].map(i => p[i] - o[i] + f[i] * U), z = Math.max(0.5, nok(d, f)), x = nok(d, r) / (z * T * en), y = nok(d, u) / (z * T); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      const mx = ((x0 + x1) / 2 - kay[0]) * U * T * en, my = ((y0 + y1) / 2 - kay[1]) * U * T; o = o.map((v, i) => v + r[i] * mx + u[i] * my); U *= Math.max(x1 - x0, y1 - y0) / (2 * dolu);
    }
    Sahne.kameraUcan({ x: o[0] - f[0] * U, y: o[1] - f[1] * U, z: o[2] - f[2] * U }, yaw, pitch, fov); Sahne.kam.fov = fov; Sahne.kam.sars = 0; return { o, U };
  }
  function kare(w = HAM, h = w) { const c = document.getElementById('sahne'), o = kopya(w, h), k = Math.min(c.width / w, c.height / h); const g = o.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, (c.width - w * k) / 2, (c.height - h * k) / 2, w * k, h * k, 0, 0, w, h); return o; }
  // Verilen kümelerin beyaz gölgesi (arka planı bulandırıp modeli net bırakmak için)
  function maske(gruplar, w = HAM, h = w) {
    const ren = Gorsel.ren, s = Sahne.scene, geri = [], beyaz = new THREE.MeshBasicMaterial({ color: 0xffffff, side: 2, fog: false, toneMapped: false }), e = [s.background, s.environment, s.fog, s.overrideMaterial, ren.toneMapping];
    const gizle = o => { geri.push([o, o.visible]); o.visible = false; }; s.children.forEach(c => { if (!gruplar.includes(c)) gizle(c); }); gruplar.forEach(g => g.traverse(m => { if (m.isSprite || m.isPoints || m.isLine || m.isLight || m.userData.isin) gizle(m); }));
    s.background = new THREE.Color(0); s.environment = null; s.fog = null; s.overrideMaterial = beyaz; ren.toneMapping = 0; ren.setRenderTarget(null); ren.render(s, Sahne.camera); const k = kare(w, h);
    [s.background, s.environment, s.fog, s.overrideMaterial, ren.toneMapping] = e; geri.forEach(([o, v]) => { o.visible = v; }); beyaz.dispose(); const g = k.getContext('2d'), I = g.getImageData(0, 0, w, h), D = I.data; for (let i = 0; i < D.length; i += 4) { D[i + 3] = D[i]; D[i] = D[i + 1] = D[i + 2] = 255; } g.putImageData(I, 0, 0); return k;
  }
  function birlestir(net, arka, mas, o = {}) {
    const w = net.width, h = net.height, c = kopya(w, h), g = c.getContext('2d'); g.filter = `blur(${o.bul ?? 9}px) saturate(${o.doy ?? 0.95}) brightness(${o.isik ?? 0.95})`; g.drawImage(arka, -14, -14, w + 28, h + 28); g.filter = 'none';
    if (o.yakin) { const z = kopya(w, h), q = z.getContext('2d'); q.drawImage(net, 0, 0); q.globalCompositeOperation = 'destination-in'; const [x, y, r0, r1] = o.yakin, G = q.createRadialGradient(x * w, y * h, r0 * w, x * w, y * h, r1 * w); G.addColorStop(0, '#fff'); G.addColorStop(1, '#fff0'); q.fillStyle = G; q.fillRect(0, 0, w, h); g.drawImage(z, 0, 0); }
    if (mas) { const z = kopya(w, h), q = z.getContext('2d'); q.drawImage(net, 0, 0); q.globalCompositeOperation = 'destination-in'; q.drawImage(mas, 0, 0); if (o.golge) { g.shadowColor = '#000a'; g.shadowBlur = 30; g.shadowOffsetY = 12; } g.drawImage(z, 0, 0); g.shadowColor = '#0000'; }
    return c;
  }
  function canlandir(c, f = 'contrast(1.10) saturate(1.16) brightness(1.10)') { const o = kopya(c.width, c.height), g = o.getContext('2d'); g.filter = f; g.drawImage(c, 0, 0); return o; }
  async function kaydet(c, ad, boy = BOY, tip = 'image/webp', kal = 0.86, boyY = boy * c.height / c.width) {
    let k = c; while (k.width > boy * 2) { const y = kopya(k.width / 2, k.height / 2), q = y.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(k, 0, 0, y.width, y.height); k = y; }
    const o = kopya(boy, Math.round(boyY)), g = o.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(k, 0, 0, o.width, o.height); Kart.son = o; if (!ad) return o;
    const b = await new Promise(r => o.toBlob(r, tip, kal)); await fetch('http://localhost:8761/' + ad, { method: 'POST', body: b }); return b.size;
  }

  // Yolun yönünü gösteren, asfalta boyanmış gibi duran ok (boşlukta yay çizerek atlar)
  const OKSUZ = new Set(['delikli', 'kasis', 'tumsek']), ACI = { yokus: [-1.18, 0.26], kopru: [-1.18, 0.26], inis: [-1.18, 0.26], tepe: [-1.18, 0.24], deve: [-1.18, 0.24], dalga: [-1.12, 0.26], atlama: [-1.10, 0.30], tumsek: [-0.85, 0.42], kasis: [-0.62, 0.42], dar: [-0.62, 0.62] };
  function okYap(d, tur, K) {
    if (OKSUZ.has(tur)) return null; const C = d.cizgi.filter(p => p.si === K), son = d.cizgi.find(p => p.si === K + 1), P = [...C, son], s0 = P[0].s, L = son.s - s0, bul = s => { let i = 0; while (i < P.length - 2 && P[i + 1].s < s) i++; const a = P[i], b = P[i + 1], t = Math.min(1, Math.max(0, (s - a.s) / (b.s - a.s))), k = (x, y) => x + (y - x) * t; return [k(a.x, b.x), k(a.y, b.y), k(a.z, b.z), k(a.fx, b.fx), k(a.fz, b.fz)]; };
    const bos = C.filter(p => p.bosluk), b0 = bos.length ? bos[0].s - 1.2 : 0, b1 = bos.length ? bos[bos.length - 1].s + 2.7 : 0, kisa = L < 20, a = s0 + L * 0.08, e = s0 + L * 0.93, bas = Math.min(5.2, L * 0.30), V = [], I = [], n = 90;
    const nokta = (s, h) => { const [x, y, z, fx, fz] = bul(s), t = (s - b0) / (b1 - b0), yay = b1 && t > 0 && t < 1 ? 4 * t * (1 - t) * 2.2 : 0; for (const k of [-1, 1]) V.push(x - fz * h * k, y + 0.09 + yay, z + fx * h * k); };
    for (let i = 0; i <= n; i++) nokta(a + (e - bas - a) * i / n, kisa ? 0.72 : 0.80); for (let i = 0; i <= 24; i++) nokta(e - bas + bas * i / 24, 2.35 * (1 - i / 24) + 0.01); const top = V.length / 6; for (let i = 0; i < top - 1; i++) { if (i === n) continue; const q = i * 2; I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setIndex(I); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xffc414, emissive: 0xff9a00, emissiveIntensity: 0.32, roughness: 0.55, side: 2 })); m.receiveShadow = true; return m;
  }

  // ---------- Yollar: parça tek başına, giriş altta, çıkış yukarıda ----------
  async function yol(tur, kayit = true) {
    hazirla(); const on = /inis|alcalan/.test(tur) ? ['yokus', 'yokus'] : [], K = on.length + 1, d = Dunya.kur('vadi', [...on, tur], []), once = new Set(Sahne.scene.children); Sahne.yolGuncelle(d, [K]); for (let i = 0; i < 60; i++) Sahne.ciz(1 / 40, 1); Efekt.temizle(true);
    const yeni = Sahne.scene.children.filter(c => !once.has(c)); yeni[1].visible = false; yeni[1] = Yol3B.yap(d, si => si === K, { sade: true }); Sahne.scene.add(yeni[1]); const oku = okYap(d, tur, K); if (oku) yeni[1].add(oku);
    const P = d.cizgi.filter(p => p.si === K), N = []; P.forEach(p => { for (const s of [-1, 1]) for (const y of [0, 1.1]) N.push([p.x - p.fz * s * (p.w / 2 + 0.7), p.y + y, p.z + p.fx * s * (p.w / 2 + 0.7)]); });
    const uz = Math.max(...N.map(p => p[0])) - Math.min(...N.map(p => p[0])), en = Math.max(...N.map(p => p[2])) - Math.min(...N.map(p => p[2])), dy = Math.max(...P.map(p => p.y)) - Math.min(...P.map(p => p.y)), sarmal = /piral|armal/.test(tur), uzunMu = uz > en * 1.9;
    const [yaw, pitch] = ACI[tur] || (uzunMu ? [dy > 1.2 ? -0.95 : -0.62, dy > 1.2 ? 0.40 : 0.72] : [0.16, sarmal ? 0.62 : dy > 1.2 ? 0.46 : 0.72]); cercevele(N, yaw, pitch, 34, 0.90); yeni[1].traverse(m => { if (m.isMesh) (Array.isArray(m.material) ? m.material : [m.material]).forEach(x => { if (x.side !== 2) { x.side = 2; x.needsUpdate = true; } }); }); const gorunur = v => yeni.forEach((g, i) => { g.visible = v && i === 1; });
    gorunur(false); Gorsel.golgeYenile(); ciz(10); const arka = kare(); gorunur(true); Gorsel.golgeYenile(); ciz(10); const net = kare(), mas = maske([yeni[1]]);
    Sahne.scene.remove(yeni[1]);
    return kaydet(canlandir(birlestir(net, arka, mas, { golge: true, bul: 8, isik: 1.02 })), kayit && `kartlar/yol-${tur}.webp`);
  }

  // ---------- Tuzaklar: düz yolun üstünde, gelen sürücünün gözünden biraz yandan ----------
  const POZ = { mayin: { kutu: [-0.95, 0.95, 0, 0.5, -0.95, 0.95], pitch: 0.5 }, pervane: { t: 1.35 }, cekic: { t: 0.9, yaw: 0.42 }, pres: { t: 1.0 }, blok: { t: 0.6 }, yag: { pitch: 0.27, yaw: 0.30, dolu: 0.92 }, bal: { pitch: 0.36, yaw: 0.35, dolu: 0.92 }, buz: { pitch: 0.62 }, civi: { pitch: 0.42, yaw: 0.75, dolu: 0.95 }, turbo: { pitch: 0.62 }, ters: { pitch: 0.55 }, korkuluk: { yaw: 0.9 }, duvar: { r: PI / 2 }, kapan: { pitch: 0.42, dolu: 0.92 }, ufo: { pitch: 0.12 }, silgi: { pitch: 0.30 }, bomba: { pitch: 0.30 }, kalkan: { pitch: 0.2 }, nitro: { pitch: 0.2 }, roket: { pitch: 0.2 }, hayalet: { pitch: 0.24 } };
  async function tuzak(tur, kayit = true, ek = {}) {
    hazirla(); const o = { yaw: 0.52, pitch: 0.36, t: 1, dolu: 0.84, ...(POZ[tur] || {}), ...ek }, d0 = Dunya.kur('vadi', ['uzun', 'uzun', 'uzun'], []), P = d0.cizgi[Dunya.BAS_UZ + 24], yan = tur === 'korkuluk' ? P.w / 2 - 0.45 : 0, p = { id: 'k', tur, x: P.x, y: P.y, z: P.z + yan, r: o.r || 0 };
    const kisisel = Dunya.TURLER[tur].kisisel || tur === 'silgi' || tur === 'bomba', d = Dunya.kur('vadi', ['uzun', 'uzun', 'uzun'], kisisel ? [] : [p]); Sahne.yolGuncelle(d); let g, A = null;
    if (tur === 'hayalet') { A = Sahne.arabaYap(1, '', false); const s = Dunya.yeniAraba(P.x, P.y, P.z, PI); s.hayalet = 1; s.ufo = 0; for (let i = 0; i < 6; i++) Sahne.arabaGuncelle(A, s, 1 / 60); g = A.g; } else { Sahne.parcaEkle(p, false); g = Sahne.parcalar.get('k').g; }
    Sahne.kameraUcan({ x: P.x - 9, y: P.y + 4, z: P.z }, 0, 0.3); ciz(20, o.t); const K = new THREE.Box3(), v = new THREE.Vector3(), N = []; g.updateMatrixWorld(true); g.traverse(m => { if (!m.isMesh || !m.visible || !m.geometry || m.userData.isin) return; m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox; for (let i = 0; i < 8; i++) { v.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).applyMatrix4(m.matrixWorld); if (v.toArray().every(Number.isFinite)) { N.push(v.toArray()); K.expandByPoint(v); } } });
    if (o.kutu) { N.length = 0; const [a, b, c2, d2, e2, f2] = o.kutu; for (const x of [a, b]) for (const y of [c2, d2]) for (const z of [e2, f2]) N.push([P.x + x, P.y + y, P.z + z]); }
    cercevele(N, o.yaw, o.pitch, 36, o.dolu, o.kay || [0, 0]); Efekt.temizle(false); ciz(16, o.t - 16 / 60); const net = kare(), mas = maske([g]); const r = kaydet(canlandir(birlestir(net, net, mas, { bul: 8, yakin: [0.5, 0.66, 0.34, 0.62] })), kayit && `kartlar/tuzak-${tur}.webp`); if (A) Sahne.arabaSil(A); return r;
  }
  async function hepsi(kac) { const S = {}; for (const t of kac || Object.keys(Dunya.YOLLAR)) { S['yol-' + t] = await yol(t); await bekle(20); } for (const t of kac ? [] : Object.keys(Dunya.TURLER)) { S['tuzak-' + t] = await tuzak(t); await bekle(20); } return S; }
  // ---------- Dükkân kapağı: sıçrayan araba, arkasında gülle, patlama ve havada kıvrılan yol ----------
  const donus = (a, p = 0, r = 0) => { const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -a).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), p)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), r)); return [q.x, q.y, q.z, q.w]; };
  async function kapak(ek = {}) {
    // Yayındaki kapağın ayarı (kare simge). Geniş kapak: Kart.kapak({ fov: 41, bakYan: 0.42, bakY: 1.6, ileri: 6.1 }), 1280×800
    const o = { ortam: 'vadi', saat: 'ogle', dizi: ['yokus', 'yokus', 'yokus', 'yokus', 'alcalanSol', 'alcalanSol', 'uzun', 'uzun', 'sol'], si: 7, kac: 13, ileri: 5.9, yan: 2.5, yuk: 1.35, bakY: 1.8, bakYan: 0.62, fov: 43, sure: 0.34, araba: [
      { no: 0, i: 0, v: -0.15, y: 0.62, a: 0.20, p: 0.09, r: -0.13, vx: 20, don: -0.3, nitro: 1 }, { no: 1, i: -7, v: 0.25, y: 1.75, a: 0.75, p: 0.30, r: 0.6, vx: 9, hasar: 60 }, { no: 2, i: -15, v: 2.4, y: 0, a: -0.1, p: 0, r: 0, vx: 17 }],
      gulle: -7, gulleYan: 2.3, patla: [[-10, -3.0, 0.9, 1.7]], carp: [-7, 1.5, 2.2], ...ek };
    hazirla(o.ortam, o.saat); const d0 = Dunya.kur(o.ortam, o.dizi, []), C = d0.cizgi, b = C.findIndex(p => p.si === o.si) + o.kac, g = C[b + o.gulle], parca = o.gulle ? [{ id: 'kapak' + (o.tohum || 1), tur: 'cekic', x: g.x, y: g.y, z: g.z, r: g.a }] : [], d = Dunya.kur(o.ortam, o.dizi, parca);
    Sahne.yolGuncelle(d); parca.forEach(p => Sahne.parcaEkle(p, false)); const yer = (i, v, y = 0) => { const p = C[b + i]; return [p.x - p.fz * v, p.y + y, p.z + p.fx * v]; }, B = o.araba.map(k => { const p = C[b + k.i], s = Dunya.yeniAraba(...yer(k.i, k.v, k.y), p.a + k.a); s.q = donus(p.a + k.a, k.p, k.r); s.vx = p.fx * k.vx; s.vz = p.fz * k.vx; s.hizI = k.vx; s.havada = k.y > 0.1; s.yerdeki = k.y > 0.1 ? 0 : 4; s.direk = k.don ?? 0.25; s.nitroYaniyor = !!k.nitro; s.tek = k.y > 0.1 ? [-0.09, -0.09, -0.07, -0.07] : [0, 0, 0, 0]; if (k.hasar) s.hasar = k.hasar; return { A: Sahne.arabaYap(k.no, ['YGH', 'Vınvın', 'Takoz'][k.no % 3], false), s, k }; });
    // gülle mavi arabanın yanında olduğu ana gel
    const m = d.hareketli[0]; let t0 = 3; if (m) { let en = 1e9; const [x, , z] = yer(o.gulle, o.gulleYan ?? 3.6); for (let t = 1; t < 9; t += 0.02) { const u = Dunya.hareketliDurum(m, t), e = Math.hypot((u.x ?? u.cx) - x, (u.z ?? u.cz) - z); if (e < en) { en = e; t0 = t; } } }
    const p = C[b], kp = yer(0, o.yan, o.yuk), bk = yer(0, o.bakYan, o.bakY); kp[0] += p.fx * o.ileri; kp[2] += p.fz * o.ileri; const dx = bk[0] - kp[0], dy = bk[1] - kp[1], dz = bk[2] - kp[2]; Sahne.kameraUcan({ x: kp[0], y: kp[1], z: kp[2] }, Math.atan2(dz, dx), Math.atan2(-dy, Math.hypot(dx, dz)), o.fov); Sahne.kam.fov = o.fov;
    Efekt.temizle(true); Gorsel.golgeYenile(); ciz(12, t0 - o.sure - 0.3); const kare1 = (n, f) => { for (let i = 0; i < n; i++) { B.forEach(q => Sahne.arabaGuncelle(q.A, q.s, 1 / 60)); f?.(i); Sahne.ciz(1 / 60, t0 - o.sure + i / 60); } };
    o.patla.forEach(([i, v, y, g2]) => Efekt.patlama(...yer(Math.round(i / 1.5), v, y), g2)); if (o.carp) { const q = yer(...o.carp); Efekt.carpma({ x: q[0], y: q[1], z: q[2], guc: 17, ne: 'gulle', vx: -p.fz * 5, vz: p.fx * 5 }); } kare1(Math.round(o.sure * 60)); Sahne.kam.sars = 0;
    Kart.B = B; return { b, t0 };
  }

  // Birkaç kartı tek levhada göster (kontrol için)
  function levha(L, n = 6, b = 220) { const c = kopya(n * b, Math.ceil(L.length / n) * b), g = c.getContext('2d'); L.forEach((k, i) => g.drawImage(k, (i % n) * b, (i / n | 0) * b, b, b)); c.id = 'kartLevha'; c.style.cssText = 'position:fixed;left:0;top:0;z-index:999;max-width:100vw;max-height:100vh'; document.getElementById('kartLevha')?.remove(); document.body.append(c); return [c.width, c.height]; }
  return { yol, tuzak, hepsi, levha, kapak, hazirla, cercevele, ciz, kare, maske, birlestir, kaydet, kopya, bekle };
})();
