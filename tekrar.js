// =============================================================
// Yol Geçen Hanı - AĞIR ÇEKİM TEKRAR: yarış boyunca bütün arabaların hâli saklanır; tur bitince turun
// en büyük kazası, puan tablosunun yanında ağır çekimde ve sinema kamerasıyla yeniden oynatılır.
// =============================================================

const Tekrar = (() => {
  const { kis } = Dunya, ALAN = 17, SIKLIK = 1 / 30, B = { havada: 1, dus: 2, bitti: 4, turboT: 8, kalkan: 16, hayalet: 32, fren: 64, patlakT: 128, ufo: 256, nitroYaniyor: 512, bal: 1024, yag: 2048, buz: 4096 };
  let K = null, C = null;

  // ---------- Kayıt ----------
  function basla(nolar) { dur(); K = { nolar: nolar.slice(), kare: [], olay: [], patla: [], son: -9 }; }
  function kaydet(t, al) {
    if (!K || t < K.son + SIKLIK - 0.003) return; K.son = t; const F = new Float32Array(1 + K.nolar.length * ALAN); F[0] = t;
    K.nolar.forEach((no, i) => {
      const s = al(no), j = 1 + i * ALAN; if (!s) { F[j] = NaN; return; } let b = 0; for (const a in B) if (a === 'bal' || a === 'yag' || a === 'buz' ? s.yerde === a : a === 'ufo' ? s.ufo : +s[a] > 0 || s[a] === true) b |= B[a];
      F[j] = s.x; F[j + 1] = s.y; F[j + 2] = s.z; F[j + 3] = s.q[0]; F[j + 4] = s.q[1]; F[j + 5] = s.q[2]; F[j + 6] = s.q[3]; F[j + 7] = s.vx; F[j + 8] = s.vy; F[j + 9] = s.vz; F[j + 10] = s.direk || 0; F[j + 11] = s.hasar || 0; F[j + 12] = b; F[j + 13] = +s.kayiyor || 0; F[j + 14] = s.patinaj || 0; F[j + 15] = s.a; F[j + 16] = 0;
    });
    K.kare.push(F); if (K.kare.length > 9000) K.kare.shift();
  }
  function olay(t, no, o) { if (K && o.tip !== 'surtun' && o.tip !== 'nitro' && o.tip !== 'turbo') K.olay.push({ t, no, o }); }
  function patla(t, pid, kapan, x, y, z) { if (K) K.patla.push({ t, pid, kapan, x, y, z }); }
  function oku(F, i, t0) {
    const j = 1 + i * ALAN; if (!F || Number.isNaN(F[j])) return null; const b = F[j + 12] | 0, v = m => ((b & m) ? 1 : 0);
    return { t: t0 ?? F[0], x: F[j], y: F[j + 1], z: F[j + 2], q: [F[j + 3], F[j + 4], F[j + 5], F[j + 6]], vx: F[j + 7], vy: F[j + 8], vz: F[j + 9], direk: F[j + 10], hasar: F[j + 11], a: F[j + 15], kayiyor: F[j + 13], patinaj: F[j + 14], ci: 0, bayrak: b, korna: 0,
      havada: !!v(1), dus: v(2), bitti: !!v(4), turboT: v(8), kalkan: v(16), hayalet: v(32), fren: v(64), patlakT: v(128), ufo: v(256), nitroYaniyor: !!v(512), yerde: b & 1024 ? 'bal' : b & 2048 ? 'yag' : b & 4096 ? 'buz' : 'yol', ezik: 0 };
  }

  // ---------- En iyi anı seç ----------
  // Aynı arabanın 1.6 saniye içindeki darbeleri toplanır; patlama, arabaya çarpma ve aşağı düşme daha değerlidir
  function enIyi() {
    if (!K || K.kare.length < 40) return null; const t0 = K.kare[0][0] + 1.2, t1 = K.kare[K.kare.length - 1][0] - 0.4; let en = null;
    const deger = o => (Olay.DARBE.has(o.tip) ? o.guc * (o.tip === 'patladi' ? 1.7 : o.ne === 'araba' ? 1.15 : o.ne === 'gulle' || o.tip === 'ezildi' ? 1.35 : 1) : o.tip === 'cakildi' ? 9 + o.guc * 0.35 : 0);
    K.olay.forEach(e => { const v = deger(e.o); if (v < 5 || e.t < t0 || e.t > t1) return; let p = v; K.olay.forEach(f => { if (f !== e && f.t >= e.t && f.t < e.t + 1.6) p += deger(f.o) * (f.no === e.no ? 0.55 : 0.4); }); if (!en || p > en.p) en = { p, t: e.t, no: e.no, o: e.o }; });
    return en && en.p > 9 ? en : null;
  }

  // ---------- Oynat ----------
  // arabalar: Map no → { A, s }; d: pist. Dönüş: bulunan an ya da null
  function oynat(arabalar, d) {
    const an = enIyi(); if (!an) return null; const son = K.kare[K.kare.length - 1][0];
    C = { an, arabalar, d, t: Math.max(K.kare[0][0], an.t - 1.25), t1: Math.min(son, an.t + 3.4), i: 0, bas: 0, yer: 0 }; while (C.i < K.kare.length - 2 && K.kare[C.i + 1][0] < C.t) C.i++;
    // arabaları o ana kadarki hasarlarına getir
    arabalar.forEach((c, no) => { Sahne.onar(c.A, false); let d0 = -9; K.olay.forEach(e => { if (e.no === no && e.o.tip === 'dogdu' && e.t <= C.t) d0 = e.t; }); K.olay.forEach(e => { if (e.no === no && e.t > d0 && e.t <= C.t && Olay.DARBE.has(e.o.tip)) Sahne.darbe(c.A, e.o, false); }); });
    K.olay.forEach(e => { e.oldu = e.t <= C.t; }); K.patla.forEach(e => { e.oldu = e.t <= C.t; }); uygula(0); kamera1(); return an;
  }
  function kamera1() {      // yol kenarından, olayın hemen önünden
    const c = C.arabalar.get(C.an.no), i = K.nolar.indexOf(C.an.no); if (!c) return; let F = K.kare[C.i]; for (const f of K.kare) if (f[0] <= C.an.t) F = f; const s = oku(F, i) || c.s, a = Math.hypot(s.vx, s.vz) > 2 ? Math.atan2(s.vz, s.vx) : s.a, fx = Math.cos(a), fz = Math.sin(a), n = C.an.o, d = C.d; let y0 = s.y;
    let en = null; for (const [il, yn, yk] of [[1.5, 7, 1.5], [1.5, -7, 1.5], [4.5, 6, 1.9], [4.5, -6, 1.9], [-3, 7.5, 2.1], [-3, -7.5, 2.1], [6.5, 3.2, 2.4]]) {
      const x = s.x + fx * il - fz * yn, z = s.z + fz * il + fx * yn, zm = Dunya.zemin(d, x, z, y0 + 2.5, 0.2), y = Math.max(y0 + yk, zm ? zm.h + 0.9 : -99, Dunya.yerY(d, x, z) + 1.2); let p = zm ? 1 : 0.55; if (y > y0 + yk + 1.5) p -= 0.6;
      d.parcalar.forEach(q => { const u = Math.hypot(q.x - x, q.z - z), m = Math.hypot(q.x - (x + s.x) / 2, q.z - (z + s.z) / 2); if (Math.abs((q.y || 0) - y0) < 4) { if (u < 2.8) p -= 1; if (m < 2.2) p -= 0.5; } }); if (n.nx !== undefined && n.nx * (x - s.x) + n.nz * (z - s.z) > 0) p += 0.25; p += Math.random() * 0.12; if (!en || p > en.p) en = { p, x, y, z };
    }
    Sahne.kameraSinema({ tip: 'yan', poz: en, kadraj: 3.5, h: c.s, bul: 0.25 });
  }
  const hiz = t => { const u = t - C.an.t; return u < -0.5 ? 1 : u < -0.16 ? 0.55 : u < 0.42 ? 0.16 : u < 1.1 ? 0.32 : 0.62; };
  function uygula(dt) {
    while (C.i < K.kare.length - 2 && K.kare[C.i + 1][0] <= C.t) C.i++; const A = K.kare[C.i], B2 = K.kare[C.i + 1] || A;
    C.arabalar.forEach((c, no) => { const i = K.nolar.indexOf(no), a = oku(A, i), b = oku(B2, i); if (!a || !b) return; Olay.ara(a, b, C.t, c.s); c.s.tek = undefined; Sahne.arabaGuncelle(c.A, c.s, dt); });
  }
  // gercekDt: ekranda geçen süre. Bitince true döner.
  function guncelle(gercekDt) {
    if (!C) return true; C.yer += gercekDt; const h = hiz(C.t), dt = gercekDt * h; C.h = h; C.t += dt; Ses.yavas(h < 0.5 ? 0.62 : h < 0.9 ? 0.8 : 1); uygula(dt);
    K.patla.forEach(e => { if (!e.oldu && e.t <= C.t) { e.oldu = true; if (!e.kapan) Olay.patlama(e.x, e.y, e.z, false); } });
    K.olay.forEach(e => { if (e.oldu || e.t > C.t) return; e.oldu = true; const c = C.arabalar.get(e.no); if (c && e.o.tip !== 'mayin') Olay.goster(c, e.o, false); });
    if (!C.kesti && C.t > C.an.t + 1.15) { C.kesti = true; const c = C.arabalar.get(C.an.no); if (c) Sahne.kameraSinema({ h: c.s, A: c.A, R: 7.2, w0: Math.random() * 6.28, hiz: 0.5, yuk: 2.1, fov: 44, bul: 0.2 }); }
    if (C.t >= C.t1) { C.t = C.t1; return true; } return false;
  }
  // Tekrar sırasında mayın ve kapanın görünüp görünmeyeceği
  function kapaliMi(pid) { return !!K && !!C && K.patla.some(e => e.pid === pid && e.t <= C.t && C.t < e.t + 4); }
  function dur() { if (C) Ses.yavas(1); C = null; }

  return { basla, kaydet, olay, patla, oynat, guncelle, dur, enIyi, kapaliMi, get acik() { return !!C; }, get t() { return C ? C.t : 0; }, get dt() { return C ? C.h : 1; }, get kayit() { return K; } };
})();
