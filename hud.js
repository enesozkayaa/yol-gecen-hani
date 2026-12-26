// =============================================================
// Yol Geçen Hanı - GÖSTERGELER: hız saati, hasar göstergesi (arabanın hangi yanı ezildi) ve harita
// =============================================================

const Hud = (() => {
  const $ = id => document.getElementById(id), { kis } = Dunya, PI = Math.PI;
  const YAZI = 'Overpass, sans-serif', EN_COK = 220, BAS = PI * 0.78, SON = PI * 2.22;
  function tuval(c) {
    const r = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight; if (!w || !h) return null;
    if (c.width !== Math.round(w * r) || c.height !== Math.round(h * r)) { c.width = Math.round(w * r); c.height = Math.round(h * r); c.kadran = null; }
    const g = c.getContext('2d'); g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, w, h); return { g, w, h, r };
  }
  const aci = v => BAS + (SON - BAS) * kis(v / EN_COK, 0, 1.03);

  // ---------- Hız saati ----------
  function kadranYap(w, r) {      // sabit kısım bir kez çizilir
    const c = document.createElement('canvas'); c.width = c.height = Math.round(w * r); const g = c.getContext('2d'), R = w / 2; g.scale(r, r); g.translate(R, R);
    const cam = g.createRadialGradient(0, -R * 0.3, R * 0.1, 0, 0, R); cam.addColorStop(0, 'rgba(38,43,49,.86)'); cam.addColorStop(1, 'rgba(9,11,14,.86)'); g.fillStyle = cam; g.beginPath(); g.arc(0, 0, R - 2, 0, 7); g.fill();
    const cer = g.createLinearGradient(0, -R, 0, R); cer.addColorStop(0, '#f2f5f6'); cer.addColorStop(0.45, '#7b848a'); cer.addColorStop(0.55, '#565e64'); cer.addColorStop(1, '#c4cbcf'); g.strokeStyle = cer; g.lineWidth = Math.max(2.5, R * 0.035); g.beginPath(); g.arc(0, 0, R - g.lineWidth, 0, 7); g.stroke();
    g.strokeStyle = '#e0301e'; g.lineWidth = R * 0.035; g.beginPath(); g.arc(0, 0, R * 0.845, aci(180), aci(220)); g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineCap = 'butt';
    for (let v = 0; v <= EN_COK; v += 10) { const a = aci(v), b = v % 20 === 0, x = Math.cos(a), y = Math.sin(a); g.strokeStyle = v >= 180 ? '#ff6a55' : '#f3f6f6'; g.lineWidth = b ? R * 0.026 : R * 0.013; g.beginPath(); g.moveTo(x * R * 0.875, y * R * 0.875); g.lineTo(x * R * (b ? 0.77 : 0.82), y * R * (b ? 0.77 : 0.82)); g.stroke(); if (v % 40 === 0) { g.fillStyle = '#f3f6f6'; g.font = `800 ${R * 0.145}px ${YAZI}`; g.fillText(v, x * R * 0.62, y * R * 0.62 + R * 0.015); } }
    return c;
  }
  let ibre = 0;
  // El freni ışığı: gerçek arabadaki gibi, kol çekiliyken kırmızı yanar
  function elIsigi(g, R, r, yanik) {
    const q = R * 0.092; g.save(); g.translate(-R * 0.335, R * 0.63); g.strokeStyle = g.fillStyle = yanik ? '#ff4430' : 'rgba(255,255,255,.15)'; if (yanik) { g.shadowColor = '#ff1a00'; g.shadowBlur = 10 * r; }
    g.lineWidth = q * 0.20; g.beginPath(); g.arc(0, 0, q, 0, 7); g.stroke(); for (const y of [0, PI]) { g.beginPath(); g.arc(0, 0, q * 1.42, y - 0.75, y + 0.75); g.stroke(); }
    g.font = `900 ${q * 1.45}px ${YAZI}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('P', q * 0.03, q * 0.13); g.restore();
  }
  // bolge: [ön, arka, sol, sağ] 0..1 ezilme · el: el freni çekili mi
  function hiz(kmh, bolge, dt = 0.016, yaniyor = false, el = false) {
    const c = $('hizSaati'), t = tuval(c); if (!t) return; const { g, w, r } = t, R = w / 2; c.kadran ||= kadranYap(w, r); g.drawImage(c.kadran, 0, 0, w, w); ibre += (kmh - ibre) * Math.min(1, dt * 11); g.save(); g.translate(R, R);
    elIsigi(g, R, r, el);
    const a = aci(ibre); g.strokeStyle = yaniyor ? '#ffb43a' : '#5cc4ff'; g.globalAlpha = 0.9; g.lineWidth = R * 0.035; g.beginPath(); g.arc(0, 0, R * 0.925, BAS, a); g.stroke(); g.globalAlpha = 1;
    // hasar: arabanın üstten görünüşü, ezilen yanı sararır, kızarır
    const s = R * 0.0105; g.save(); g.translate(0, R * 0.60); g.scale(s, s);
    const bz = v => (v < 0.03 ? 'rgba(255,255,255,.34)' : v < 0.35 ? '#ffd23a' : v < 0.7 ? '#ff8a1e' : '#ff3a26'), yol = (f, n) => { g.fillStyle = f; g.beginPath(); n.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
    yol(bz(bolge[0]), [[-9, -13], [-7, -21], [7, -21], [9, -13]]); yol(bz(bolge[1]), [[-9, 15], [9, 15], [7, 21], [-7, 21]]); yol(bz(bolge[2]), [[-10, -11], [-7, -11], [-6, 13], [-10, 13]]); yol(bz(bolge[3]), [[10, -11], [7, -11], [6, 13], [10, 13]]); yol('rgba(255,255,255,.5)', [[-5, -9], [5, -9], [4, 11], [-4, 11]]); g.restore();
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = `900 ${R * 0.40}px ${YAZI}`; g.fillText(Math.round(kmh), 0, R * 0.22); g.font = `700 ${R * 0.125}px ${YAZI}`; g.fillStyle = '#c9d1d4'; g.fillText('km/sa', 0, R * 0.36);
    g.rotate(a); g.fillStyle = '#ff3b26'; g.shadowColor = '#ff2a10'; g.shadowBlur = 7 * r; g.beginPath(); g.moveTo(R * 0.86, 0); g.lineTo(R * 0.44, -R * 0.022); g.lineTo(R * 0.44, R * 0.022); g.closePath(); g.fill(); g.restore();
  }

  // ---------- Harita: yönüm hep yukarı; altta bütün pist üstünde herkesin yeri ----------
  // l: [{ no, x, z, a, ci, renk, bitti }] · ben: { x, z, a, ci, y }
  function harita(d, l, ben, benNo) {
    const t = tuval($('harita')); if (!t || !d) return; const { g, w, h } = t, ser = Math.max(16, h * 0.12), hy = h - ser, K = w / 128, C = d.cizgi, cx = w / 2, cy = hy * 0.66;
    g.save(); g.beginPath(); g.rect(0, 0, w, hy); g.clip(); g.translate(cx, cy); g.rotate(-ben.a - PI / 2); g.scale(K, K); g.translate(-ben.x, -ben.z); g.lineJoin = 'round'; g.lineCap = 'butt';
    const yakin = i => Math.abs(C[i].x - ben.x) < 118 && Math.abs(C[i].z - ben.z) < 118, ciz = (f, en, renk) => { g.strokeStyle = renk; g.lineWidth = en; g.beginPath(); let a = false; for (let i = 0; i < C.length; i++) { if (C[i].bosluk || !yakin(i) || !f(i)) { a = false; continue; } if (a) g.lineTo(C[i].x, C[i].z); else g.moveTo(C[i].x, C[i].z); a = true; } g.stroke(); };
    const on = i => Math.abs(i - ben.ci) < 85; ciz(i => !on(i), 9.5, 'rgba(255,255,255,.20)'); ciz(on, 11.5, 'rgba(255,255,255,.92)'); ciz(on, 9, '#30363c');
    d.parcalar.forEach(p => { if (Math.abs(p.x - ben.x) > 110 || Math.abs(p.z - ben.z) > 110) return; g.fillStyle = Dunya.TURLER[p.tur].kat === 'fayda' ? '#4be08a' : '#ffc21a'; g.beginPath(); g.arc(p.x, p.z, 2, 0, 7); g.fill(); });
    { const b = C[d.bitisI]; if (b && yakin(d.bitisI)) { g.save(); g.translate(b.x, b.z); g.rotate(b.a); for (let i = 0; i < 2; i++) for (let k = 0; k < 5; k++) { g.fillStyle = (i + k) % 2 ? '#111' : '#fff'; g.fillRect(i * 2 - 2, k * 2 - 5, 2, 2); } g.restore(); } }
    l.forEach(o => { if (o.no === benNo) return; g.save(); g.translate(o.x, o.z); g.rotate(o.a); g.fillStyle = o.renk; g.strokeStyle = '#fff'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(4.6, 0); g.lineTo(-3.4, -3.1); g.lineTo(-2, 0); g.lineTo(-3.4, 3.1); g.closePath(); g.fill(); g.stroke(); g.restore(); }); g.restore();
    const kendi = l.find(o => o.no === benNo); g.save(); g.translate(cx, cy); g.fillStyle = kendi ? kendi.renk : '#fff'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -9); g.lineTo(6.5, 7); g.lineTo(0, 3.6); g.lineTo(-6.5, 7); g.closePath(); g.fill(); g.stroke(); g.restore();
    // bütün pist
    const y = hy + ser / 2, x0 = 11, x1 = w - 13; g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 2; g.setLineDash([7, 5]); g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); g.setLineDash([]); for (let i = 0; i < 4; i++) { g.fillStyle = i % 3 ? '#fff' : '#111'; g.fillRect(x1 + (i % 2) * 4 - 1, y - 4 + (i >> 1) * 4, 4, 4); }
    const S = l.slice().sort((a, b) => (a.no === benNo) - (b.no === benNo)); S.forEach(o => { const k = kis((o.bitti ? d.bitisI : o.ci) / Math.max(1, d.bitisI), 0, 1), x = x0 + (x1 - x0) * k; g.fillStyle = o.renk; g.strokeStyle = '#fff'; g.lineWidth = o.no === benNo ? 2 : 1; g.beginPath(); g.arc(x, y, o.no === benNo ? 5.5 : 4, 0, 7); g.fill(); g.stroke(); });
  }
  return { hiz, harita, sifirla() { ibre = 0; } };
})();
