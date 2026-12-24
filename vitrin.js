// =============================================================
// Yol Geçen Hanı - VİTRİN: giriş ekranının ve bekleme odasının arkasında oynayan gerçek bot yarışı.
// Kameralar televizyon yayını gibi birkaç saniyede bir değişir.
// =============================================================

const Vitrin = (() => {
  const D = Dunya, { kis } = Dunya, rnd = (a, b) => a + Math.random() * (b - a);
  const PIST = {
    vadi: ['duz', 'solHafif', 'duz', 'sag', 'yokus', 'sViraj', 'uzun', 'sagSpiral', 'atlama', 'duz', 'sol', 'inis', 'uzun', 'sag', 'zikzak', 'duz'],
    kanyon: ['duz', 'sagHafif', 'uzun', 'sol', 'yokus', 'atlama', 'duz', 'solSpiral', 'uzun', 'sag', 'inis', 'sVirajTers', 'uzun', 'sol', 'zikzakTers', 'duz'],
  };
  const TUZAK = ['pervane', 'cekic', 'mayin', 'rampa', 'turbo', 'pres', 'yag', 'blok', 'duvar', 'mayin', 'civi', 'ruzgar', 'korkuluk', 'yay'];
  const ADLAR = ['Vınvın', 'Paldır', 'Fırfır', 'Zımba', 'Takoz', 'Cırcır'];
  let V = null;

  function kur(ortam, islak) {
    dur(); const dizi = []; for (const t of PIST[ortam] || PIST.vadi) dizi.push(...D.uygunYol(dizi, t).ekler);
    let d = D.kur(ortam, dizi, []); const P = [];
    TUZAK.forEach((tur, n) => {
      for (let k = 0; k < 40; k++) {
        const i = Math.floor(rnd(D.BAS_UZ + 8, d.bitisI - 8)), p = d.cizgi[i], orta = ['pervane', 'cekic', 'pres', 'rampa', 'civi', 'ruzgar', 'turbo'].includes(tur), yan = tur === 'korkuluk' ? (Math.random() < 0.5 ? -1 : 1) * (p.w / 2 - 0.45) : orta ? 0 : rnd(-2.6, 2.6);
        const x = p.x - p.fz * yan, z = p.z + p.fx * yan, r = Math.round(p.a / (Math.PI / 4)) * (Math.PI / 4) + (tur === 'duvar' || tur === 'blok' ? Math.PI / 2 : 0);
        if (D.yerlestirmeHatasi(d, tur, x, p.y, z, r)) continue; P.push({ id: 'v' + n, tur, x, y: p.y, z, r }); d = D.kur(ortam, dizi, P); break;
      }
    });
    d.islak = islak; V = { d, P, t: 0, B: [], kam: 0, kapali: new Map() }; return d;
  }
  function basla() {
    if (!V) return; V.P.forEach(p => Sahne.parcaEkle(p, false)); V.B = ADLAR.map((ad, no) => { const A = Sahne.arabaYap(no, ad, false), a = D.yeniAraba(); return { no, a, A, s: a, hata: 0.04 + 0.03 * no, ol: [] }; }); V.d.arabalar = V.B.map(b => b.a); dizil(); V.d.mayinKapali = new Map();
    for (let i = 0; i < 6 * 60; i++) adim(1 / 60, false);      // açılışta yarış çoktan başlamış olsun
    kes();
  }
  function dizil() { V.t = 0; V.B.forEach((b, i) => { const y = D.baslangicYeri(V.d, i); Object.assign(b.a, D.yeniAraba(y.x, y.y, y.z, y.a)); b.a.nitro = b.a.nitroAzami = 6; b.a.sinir = 0.9 + Math.random() * 0.1; for (const k in b) if (!['no', 'a', 'A', 's', 'hata', 'ol'].includes(k)) delete b[k]; Sahne.onar(b.A, false); }); }
  function adim(dt, goster = true) {
    V.t += dt; const G = V.B.map(b => D.botGirdi(b, V.d, V.t, dt));
    V.B.forEach((b, i) => { b.ol.length = 0; D.adim(b.a, G[i], V.d, V.t, dt, b.ol); for (const c of V.B) if (c !== b) D.arabaCarp(b.a, c.a, b.ol); b.a.fren = G[i].gaz < 0 && !b.a.havada ? 1 : 0; b.a.ufo = b.a.ufoKal ? 1 : 0; });
    for (const b of V.B) { if (goster) Sahne.arabaGuncelle(b.A, b.a, dt); for (const o of b.ol) { if (o.tip === 'mayin' || o.tip === 'kapan') { V.d.mayinKapali.set(o.pid, V.t + 4); if (goster) Sahne.mayinDurum(o.pid, true); V.kapali.set(o.pid, V.t + 4); } if (goster) Olay.goster(b, o, false); else if (Olay.DARBE.has(o.tip)) Sahne.darbe(b.A, o, false); else if (o.tip === 'dogdu') Sahne.onar(b.A, false); if (goster && Olay.DARBE.has(o.tip) && o.guc > 9 && Math.random() < 0.6) V.ilgi = { b, t: V.t }; } }
    V.kapali.forEach((t, id) => { if (V.t > t) { V.kapali.delete(id); Sahne.mayinDurum(id, false); } });
  }
  // ---------- Yayın kameraları ----------
  function kes(tip) {
    const B = V.B.filter(b => !b.a.bitti && !(b.a.dus > 0)); if (!B.length) return; const d = V.d, C = d.cizgi; let en = null;
    B.forEach(b => { let p = Math.random() * 1.6 + kis(Math.hypot(b.a.vx, b.a.vz) / 20, 0, 1); B.forEach(c => { if (c !== b && Math.hypot(b.a.x - c.a.x, b.a.z - c.a.z) < 22) p += 0.8; }); if (V.ilgi?.b === b && V.t - V.ilgi.t < 2) p += 3; if (V.son === b) p -= 0.7; if (!en || p > en.p) en = { p, b }; });
    const b = en.b, a = b.a, r = Math.random(); V.son = b; V.kam = rnd(4.2, 6.2); tip ||= r < 0.46 ? 'yan' : r < 0.62 ? 'teker' : r < 0.82 ? 'orbit' : 'takip'; if (V.sonTip === tip && tip !== 'yan') tip = 'yan'; V.sonTip = tip;
    if (tip === 'yan') {
      const i = Math.min(C.length - 3, a.ci + Math.round(kis(Math.hypot(a.vx, a.vz), 5, 24) * 1.15 / D.ADIM)), p = C[i], y = Math.random() < 0.5 ? -1 : 1, yn = y * (p.w / 2 + rnd(-0.6, 3.4)), x = p.x - p.fz * yn, z = p.z + p.fx * yn;
      Sahne.kameraSinema({ tip: 'yan', poz: { x, y: Math.max(p.y + rnd(0.75, 2.9), D.yerY(d, x, z) + 1.2), z }, kadraj: rnd(3.2, 5), h: a });
    } else if (tip === 'teker') Sahne.kameraSinema({ tip: 'teker', h: a, A: b.A, ...(Math.random() < 0.5 ? {} : { yer: [3.6, 0.8, -1.5], bak: [-5, 0.7, 0.4] }) });
    else if (tip === 'orbit') Sahne.kameraSinema({ h: a, A: b.A, R: rnd(8, 13), w0: a.a + rnd(-1, 1) + (Math.random() < 0.5 ? 0 : Math.PI), hiz: rnd(-0.35, 0.35), yuk: rnd(2, 5.5), fov: 48 });
    else Sahne.kameraTakip(a, true, b.A);
  }
  function kare(dt) {
    if (!V || !V.B.length) return; const n = Math.max(1, Math.round(dt * 60)); for (let i = 0; i < n; i++) adim(dt / n); V.kam -= dt;
    const bit = V.B.filter(b => b.a.bitti).length; if (V.t > 95 || bit === V.B.length || (bit && V.t > (V.bitT ||= V.t + 9))) { V.bitT = 0; V.d.mayinKapali.clear(); dizil(); Efekt.temizle(false); for (let i = 0; i < 90; i++) adim(1 / 60, false); kes(); return; }
    if (V.kam <= 0 || (V.son && (V.son.a.bitti || V.son.a.dus > 0) && V.kam < 3)) kes();
  }
  function dur() { if (!V) return; V.B.forEach(b => Sahne.arabaSil(b.A)); V.P.forEach(p => Sahne.parcaSil(p.id, false)); V = null; }
  return { kur, basla, kare, dur, kes, get t() { return V ? V.t : 0; }, get acik() { return !!V; }, get V() { return V; } };
})();
