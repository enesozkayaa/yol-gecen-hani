// =============================================================
// Yol Geçen Hanı - OLAYLAR: çarpma, patlama, düşme gibi fizik olaylarının görüntüsü ve sesi.
// Hem yarışta, hem ağır çekim tekrarda, hem menüdeki gösteri yarışında aynı işlev kullanılır.
// Ayrıca ağdan / kayıttan gelen araba hâllerinin arasını yumuşakça dolduran hesap burada.
// =============================================================

const Olay = (() => {
  const { kis } = Dunya;
  const DARBE = new Set(['carpti', 'vurdu', 'ezildi', 'patladi', 'isirildi']);

  // c: { A: araba modeli, s: arabanın şu anki hâli } · o: olay · kendi: ekranın önündeki araba mı (sarsıntı uzaklıktan etkilenmez)
  function goster(c, o, kendi = false) {
    const { A, s } = c, x = o.x ?? s.x, y = o.y ?? s.y, z = o.z ?? s.z, p = kendi ? null : [x, y, z], sars = g => (kendi ? Sahne.sarsinti(g) : Sahne.sarsinti(g, x, z));
    if (DARBE.has(o.tip)) {
      Sahne.darbe(A, o); Ses.carpma(o, p); sars(kis(o.guc / 24, 0.05, 0.8));
      if (kendi && o.guc > 9) Sahne.kizar(kis((o.guc - 8) / 16, 0.1, 0.8));
      return;
    }
    switch (o.tip) {
      case 'surtun': Efekt.surtunme(o, s.vx, s.vz, 1 / 60); c.surtG = Math.max(c.surtG || 0, kis(o.guc / 14, 0, 1)); break;
      case 'indi': Ses.indi(o.guc, p); if (o.guc > 3) { Efekt.toz(s.x, s.y + 0.1, s.z, Math.min(16, o.guc * 1.6), { guc: 1.1, a: 0.26 }); sars(kis(o.guc / 26, 0, 0.5)); } break;
      case 'dustu': if (kendi) Ses.dus(); break;
      case 'cakildi': Ses.cakildi(o, p); if (o.su) Efekt.suSicra(x, y, z, Math.min(1.5, o.guc / 16)); else Efekt.yereCakil(x, y, z, o.guc); sars(0.7); break;
      case 'dogdu': Sahne.onar(A); Ses.dogdu(p); break;
      case 'mayin': patlama(x, y, z, kendi); break;
      case 'kapan': Ses.kapan(p); Efekt.kivilcim(x, y + 0.3, z, 26, { hiz: 5 }); sars(0.45); break;
      case 'yay': Sahne.yayBas(x, z); Ses.yay(p); Efekt.halka(x, y + 0.05, z, 0.7); sars(0.35); break;
      case 'patlak': Efekt.lastikPat(s.x, s.y, s.z); Ses.lastik(p); sars(0.3); break;
      case 'ters': Efekt.elektrik(s.x, s.y, s.z); Ses.portal(p); break;
      case 'ufoKaldir': Ses.isin(p); break;
      case 'ufo': Ses.portal(p); Efekt.parilti(s.x, s.y + 0.6, s.z, 0x6affc8, 26, { yay: 1.8 }); break;
      case 'kalkan': Ses.kalkan(p); Efekt.parilti(s.x, s.y + 0.8, s.z, 0x5ac8ff, 34, { yay: 1.9, guc: 1.3 }); sars(0.25); break;
      case 'nitro': Ses.nitro(p); break;
      case 'elFreni': if (kendi) Ses.kolCek(); break;
      case 'elBirak': if (kendi) Ses.kolBirak(); break;
      case 'roket': Ses.nitro(p); sars(0.4); break;
      case 'turbo': if (kendi) Ses.turbo(); break;
      case 'ruzgar': if (kendi) Ses.turbo(); break;
    }
  }
  function patlama(x, y, z, kendi, g = 1) { Efekt.patlama(x, y, z, g); Ses.patla(kendi ? null : [x, y, z], g); if (kendi) Sahne.sarsinti(1); else Sahne.sarsinti(1, x, z); }

  // İki kare (A.t < t < B.t) arası: yerler hızlarla (Hermite), dönüş küre üstünde doldurulur
  function ara(A, B, t, s) {
    const h = Math.max(1e-4, B.t - A.t), k = kis((t - A.t) / h, 0, 1), dx = B.x - A.x, dy = B.y - A.y, dz = B.z - A.z;
    const enCok = (Math.max(Math.hypot(A.vx, A.vy, A.vz), Math.hypot(B.vx, B.vy, B.vz)) + 9) * h * 1.6 + 0.6, y = k < 0.5 ? A : B;
    for (const a of ['bayrak', 'havada', 'dus', 'bitti', 'turboT', 'kayiyor', 'kalkan', 'yerde', 'hayalet', 'fren', 'patlakT', 'ezik', 'ufo', 'patinaj', 'korna', 'nitroYaniyor', 'elCek', 'ci']) s[a] = y[a];
    s.hasar = B.hasar; s.direk = A.direk + (B.direk - A.direk) * k;
    if (dx * dx + dy * dy + dz * dz > enCok * enCok) { for (const a of ['x', 'y', 'z', 'a', 'vx', 'vy', 'vz']) s[a] = y[a]; s.q = y.q; return; }      // ışınlandı (yeniden doğdu, UFO bıraktı)
    const k2 = k * k, k3 = k2 * k, a = 2 * k3 - 3 * k2 + 1, b = k3 - 2 * k2 + k, c = 3 * k2 - 2 * k3, d = k3 - k2;
    s.x = a * A.x + b * h * A.vx + c * B.x + d * h * B.vx; s.y = a * A.y + b * h * A.vy + c * B.y + d * h * B.vy; s.z = a * A.z + b * h * A.vz + c * B.z + d * h * B.vz;
    s.vx = A.vx + (B.vx - A.vx) * k; s.vy = A.vy + (B.vy - A.vy) * k; s.vz = A.vz + (B.vz - A.vz) * k;
    let n = A.q[0] * B.q[0] + A.q[1] * B.q[1] + A.q[2] * B.q[2] + A.q[3] * B.q[3]; const g = n < 0 ? -1 : 1; n = Math.min(1, Math.abs(n)); let p = 1 - k, r = k; if (n < 0.9995) { const th = Math.acos(n), sn = Math.sin(th); p = Math.sin((1 - k) * th) / sn; r = Math.sin(k * th) / sn; }
    const q = A.q.map((v, i) => v * p + B.q[i] * r * g), l = Math.hypot(...q) || 1; s.q = q.map(v => v / l); s.a = Math.atan2(2 * (s.q[0] * s.q[2] - s.q[3] * s.q[1]), 1 - 2 * (s.q[1] * s.q[1] + s.q[2] * s.q[2]));
  }
  // Son kareden sonrası: kısa bir süre hızıyla ilerlet
  function sonra(A, t, s) { const g = kis(t - A.t, 0, 0.25); Object.assign(s, A); if (!A.dus && !A.ufo) { s.x = A.x + A.vx * g; s.z = A.z + A.vz * g; if (A.havada) s.y = A.y + A.vy * g - 0.5 * Dunya.G * g * g; else s.y = A.y + A.vy * g; } }

  return { goster, patlama, ara, sonra, DARBE };
})();
