// =============================================================
// Yol Geçen Hanı - dünya: pist zinciri (yol parçaları peş peşe), tuzaklar, araba fiziği, botların sürüşü.
// Sürüm 18: ölçüler gerçek metre. Araba artık gerçek bir katı cisim: dört tekerin ayrı ayrı süspansiyonu var,
// yatar, burun kaldırır, takla atar, duvara köşesinden çarpınca döner.
// Bu dosya hem tarayıcıda hem Node'da (test) çalışır. Three.js kullanmaz.
// Yön kuralı: açı a için ileri yön (cos a, sin a) [x, z]; sağ taraf (-sin a, cos a). a artınca araba sağa döner.
// Arabanın kendi ekseni: x ileri, y yukarı, z sağ. (x, y, z) = arabanın tam altındaki yol noktası.
// =============================================================

const Dunya = (() => {
  const PI = Math.PI;
  const G = 13.5;            // yerçekimi (oyun hissi için gerçeğinden biraz fazla)
  const AZAMI_HIZ = 23;      // m/sn
  const GENIS = 10.5;        // normal yol genişliği (m)
  const ADIM = 1.5;          // orta çizgi noktalarının arası (m)
  const ZEMIN_Y = -21;       // vadinin tabanı (ortalama)
  const SU_Y = -27.5;        // göl yüzeyi
  const BAS_UZ = 22, BIT_UZ = 20;   // başlangıç ve bitiş parçası (nokta sayısı)
  const BASLA_I = 15;   // BAŞLA kapısının ve çizgisinin noktası; arabalar bunun gerisine dizilir
  const TAVAN = 54;          // pistin çıkabileceği en yüksek yer
  const USTGECIT = 5.8;      // üst üste geçen iki yol arasındaki en az yükseklik

  // ---------- Aracın ölçüleri (m) ----------
  const ARAC = { boy: 4.06, en: 1.78, yuk: 1.45, dingil: 2.56, iz: 1.52, teker: 0.325, agY: 0.46, agX: 0.02 };
  const TEKER = [[1.30, 0.76], [1.30, -0.76], [-1.26, 0.76], [-1.26, -0.76]];   // ön sağ, ön sol, arka sağ, arka sol
  const HL = 2.02, HW = 0.88;             // çarpışma kutusunun yarı boyu / yarı eni
  const ARABA_R = 1.2;

  const ORTAMLAR = {
    vadi: { ad: 'Yeşil Vadi', emoji: '🌲' },
    kanyon: { ad: 'Kapadokya', emoji: '🎈' },
  };

  // ---------- Yol kartları ----------
  // seg: L (uzunluk), dh (yükselme), don (derece, + sağ), R (viraj yarıçapı), w (genişlik), rampa, bosluk
  const YOLLAR = {
    duz:      { ad: 'Düz Yol',          emoji: '⬆️', agirlik: 4, acik: 'Dümdüz yol.', seg: [{ L: 18 }] },
    uzun:     { ad: 'Uzun Düzlük',      emoji: '⏫', agirlik: 3, acik: 'Uzun düzlük: gaza bas!', seg: [{ L: 33 }] },
    sag:      { ad: 'Sağa Viraj',       emoji: '↪️', agirlik: 6, acik: 'Keskin sağa dönüş (90°).', seg: [{ don: 90, R: 16.5 }], ayna: 'sol' },
    sol:      { ad: 'Sola Viraj',       emoji: '↩️', agirlik: 6, acik: 'Keskin sola dönüş (90°).', seg: [{ don: -90, R: 16.5 }], ayna: 'sag' },
    sagHafif: { ad: 'Hafif Sağ',        emoji: '↗️', agirlik: 6, acik: 'Yumuşak sağa dönüş (45°).', seg: [{ don: 45, R: 22.5 }], ayna: 'solHafif' },
    solHafif: { ad: 'Hafif Sol',        emoji: '↖️', agirlik: 6, acik: 'Yumuşak sola dönüş (45°).', seg: [{ don: -45, R: 22.5 }], ayna: 'sagHafif' },
    sViraj:   { ad: 'S Viraj',          emoji: '〰️', agirlik: 5, acik: 'Önce sağa sonra sola kıvrılır.', seg: [{ don: 50, R: 15 }, { don: -50, R: 15 }], ayna: 'sVirajTers' },
    sVirajTers: { ad: 'Ters S Viraj',   emoji: '〰️', agirlik: 4, gizli: true, acik: 'Önce sola sonra sağa kıvrılır.', seg: [{ don: -50, R: 15 }, { don: 50, R: 15 }], ayna: 'sViraj' },
    kopru:    { ad: 'Yüksek Köprü',     emoji: '🌉', agirlik: 0, gizli: true, acik: 'Her şeyin üstünden aşar.', seg: [{ L: 27, dh: 6.75, asar: true }] },
    yokus:    { ad: 'Yokuş Yukarı',     emoji: '⛰️', agirlik: 6, acik: 'Yukarı tırmanır.', seg: [{ L: 27, dh: 6.75 }] },
    inis:     { ad: 'Yokuş Aşağı',      emoji: '🎢', agirlik: 5, acik: 'Aşağı iner. Hızlanırsın!', seg: [{ L: 27, dh: -6.75 }] },
    sagSpiral:{ ad: 'Yükselen Sağ',     emoji: '🌀', agirlik: 4, acik: 'Tırmanarak sağa döner.', seg: [{ don: 90, R: 18, dh: 5.4 }], ayna: 'solSpiral' },
    solSpiral:{ ad: 'Yükselen Sol',     emoji: '🌀', agirlik: 4, acik: 'Tırmanarak sola döner.', seg: [{ don: -90, R: 18, dh: 5.4 }], ayna: 'sagSpiral' },
    atlama:   { ad: 'Atlama Rampası',   emoji: '🛫', agirlik: 5, acik: 'Rampadan uç, boşluğun karşısına kon!', seg: [{ L: 9, dh: 2.0, rampa: true }, { L: 10.5, dh: -2.0, bosluk: true }, { L: 15 }] },
    tumsek:   { ad: 'Tümsekli Yol',     emoji: '〽️', agirlik: 3, acik: 'Küçük tümsekler: hızlıysan hoplarsın.', seg: [{ L: 24, dalga: { n: 3, A: 0.34 } }], engebe: true },
    dalga:    { ad: 'Dalgalı Yol',      emoji: '🌊', agirlik: 2, acik: 'Büyük dalgalar: tepede havalanırsın!', seg: [{ L: 36, dalga: { n: 2, A: 1.15 } }], engebe: true },
    kasis:    { ad: 'Kasis',            emoji: '🔺', agirlik: 2, acik: 'Ortada sert bir tümsek. Hızla geçersen zıplarsın.', seg: [{ L: 15, kasis: { A: 0.27, gen: 3.75 } }], engebe: true },
    delikli:  { ad: 'Delikli Yol',      emoji: '🕳️', agirlik: 3, acik: 'Ortasında kare bir delik var. Sağından ya da solundan geç!', seg: [{ L: 27, delik: 4.2, delikUz: 7.5 }], nadir: 2 },
    dar:      { ad: 'Dar Köprü',        emoji: '🌉', agirlik: 4, acik: 'Daracık köprü, korkuluk yok. Dikkat!', seg: [{ L: 21, w: 5.2 }] },
    // --- çok virajlı yollar ---
    zikzak:   { ad: 'Zikzak',           emoji: '🐍', agirlik: 5, acik: 'Sağ-sol-sağ-sol: art arda dört kıvrım.', seg: [{ don: 45, R: 12 }, { don: -90, R: 12 }, { don: 90, R: 12 }, { don: -45, R: 12 }], ayna: 'zikzakTers' },
    zikzakTers: { ad: 'Ters Zikzak',    emoji: '🐍', agirlik: 0, gizli: true, acik: 'Sol-sağ-sol-sağ: art arda dört kıvrım.', seg: [{ don: -45, R: 12 }, { don: 90, R: 12 }, { don: -90, R: 12 }, { don: 45, R: 12 }], ayna: 'zikzak' },
    firketeSag: { ad: 'Sağa Firkete',   emoji: '🔃', agirlik: 3, acik: 'Geri dönen U viraj (180°). Frene bas!', seg: [{ L: 6 }, { don: 180, R: 13.5 }], ayna: 'firketeSol' },
    firketeSol: { ad: 'Sola Firkete',   emoji: '🔄', agirlik: 3, acik: 'Geri dönen U viraj (180°). Frene bas!', seg: [{ L: 6 }, { don: -180, R: 13.5 }], ayna: 'firketeSag' },
    // --- yokuşlu virajlar ---
    yukselenS: { ad: 'Yükselen S',      emoji: '🏔️', agirlik: 4, acik: 'Tırmanırken önce sağa sonra sola kıvrılır.', seg: [{ don: 60, R: 15, dh: 3.6 }, { don: -60, R: 15, dh: 3.6 }], ayna: 'yukselenSTers' },
    yukselenSTers: { ad: 'Yükselen Ters S', emoji: '🏔️', agirlik: 0, gizli: true, acik: 'Tırmanırken önce sola sonra sağa kıvrılır.', seg: [{ don: -60, R: 15, dh: 3.6 }, { don: 60, R: 15, dh: 3.6 }], ayna: 'yukselenS' },
    alcalanSag: { ad: 'Alçalan Sağ',    emoji: '🛝', agirlik: 3, acik: 'İnerek sağa döner: hızlanırsın, savrulma!', seg: [{ don: 90, R: 18, dh: -5.4 }], ayna: 'alcalanSol' },
    alcalanSol: { ad: 'Alçalan Sol',    emoji: '🛝', agirlik: 3, acik: 'İnerek sola döner: hızlanırsın, savrulma!', seg: [{ don: -90, R: 18, dh: -5.4 }], ayna: 'alcalanSag' },
    dagYolu:  { ad: 'Dağ Yolu',         emoji: '🧗', agirlik: 3, acik: 'Kıvrıla kıvrıla tırmanan yılankavi yol.', seg: [{ don: 90, R: 12, dh: 3.3 }, { don: -180, R: 12, dh: 6 }, { don: 90, R: 12, dh: 3.3 }], ayna: 'dagYoluTers', egik: true },
    dagYoluTers: { ad: 'Ters Dağ Yolu', emoji: '🧗', agirlik: 0, gizli: true, acik: 'Kıvrıla kıvrıla tırmanan yılankavi yol.', seg: [{ don: -90, R: 12, dh: 3.3 }, { don: 180, R: 12, dh: 6 }, { don: -90, R: 12, dh: 3.3 }], ayna: 'dagYolu', egik: true },
    sarmal:   { ad: 'Yükselen Sarmal',  emoji: '🌪️', agirlik: 3, acik: 'Dönerek tırmanır, eski yolun üstünden köprüyle geçer.', seg: [{ don: 270, R: 16.5, dh: 10.5 }], ayna: 'sarmalSol', egik: true },
    sarmalSol: { ad: 'Yükselen Sol Sarmal', emoji: '🌪️', agirlik: 0, gizli: true, acik: 'Dönerek tırmanır, eski yolun üstünden köprüyle geçer.', seg: [{ don: -270, R: 16.5, dh: 10.5 }], ayna: 'sarmal', egik: true },
    // --- inişli çıkışlı / engebeli ---
    tepe:     { ad: 'Tepe',             emoji: '🔼', agirlik: 4, acik: 'Çık, tepede havalan, in!', seg: [{ L: 13.5, dh: 3.0, tepe: true }, { L: 13.5, dh: -3.0, tepe: true }], egik: true },
    deve:     { ad: 'Deve Hörgücü',     emoji: '🐫', agirlik: 3, acik: 'Art arda iki büyük tepe: iki kez uçarsın!', seg: [{ L: 12, dh: 3.2, tepe: true }, { L: 12, dh: -3.2, tepe: true }, { L: 12, dh: 3.2, tepe: true }, { L: 12, dh: -3.2, tepe: true }], egik: true },
    engebeliSag: { ad: 'Engebeli Sağ',  emoji: '〽️', agirlik: 2, acik: 'Tümsekli sağa viraj: hoplarken dön!', seg: [{ don: 90, R: 21, w: 13.5, dalga: { n: 3, A: 0.24 } }], ayna: 'engebeliSol', engebe: true },
    engebeliSol: { ad: 'Engebeli Sol',  emoji: '〽️', agirlik: 2, acik: 'Tümsekli sola viraj: hoplarken dön!', seg: [{ don: -90, R: 21, w: 13.5, dalga: { n: 3, A: 0.24 } }], ayna: 'engebeliSag', engebe: true },
  };
  const YOL_KARTLARI = Object.keys(YOLLAR).filter(k => !YOLLAR[k].gizli);

  // ---------- Tuzak kartları ----------
  const TURLER = {
    duvar:    { ad: 'Beton Bariyer',    emoji: '🧱', kat: 'engel',  agirlik: 8, acik: 'Yolun bir kısmını kapatan beton blok.' },
    pervane:  { ad: 'Dönen Kol',        emoji: '🌀', kat: 'engel',  agirlik: 7, acik: 'Durmadan döner. Çarpanı savurur.' },
    cekic:    { ad: 'Yıkım Güllesi',    emoji: '🔨', kat: 'engel',  agirlik: 6, acik: 'Sağa sola sallanır, çarptığını fırlatır.' },
    blok:     { ad: 'Kayan Blok',       emoji: '🟧', kat: 'engel',  agirlik: 6, acik: 'Yolun üstünde ileri geri kayar.' },
    yag:      { ad: 'Yağ Birikintisi',  emoji: '🛢️', kat: 'kaygan', agirlik: 7, acik: 'Kayarsın! Direksiyon tutmaz.' },
    bal:      { ad: 'Çamur',            emoji: '🟫', kat: 'kaygan', agirlik: 7, acik: 'Araba çamura saplanıp çok yavaşlar.' },
    mayin:    { ad: 'Mayın',            emoji: '💥', kat: 'patlar', agirlik: 8, acik: 'Üstüne basan havaya uçar. Sonra yeniden kurulur.' },
    yay:      { ad: 'Zıplatıcı',        emoji: '🦘', kat: 'patlar', agirlik: 6, acik: 'Arabayı yükseğe zıplatır.' },
    turbo:    { ad: 'Hız Şeridi',       emoji: '⏩', kat: 'fayda',  agirlik: 6, acik: 'Üstünden geçen bir anlığına çok hızlanır.' },
    korkuluk: { ad: 'Çelik Korkuluk',   emoji: '🚧', kat: 'fayda',  agirlik: 6, acik: 'Yol kenarına konur, düşmeni önler.' },
    silgi:    { ad: 'Söküm',            emoji: '🔧', kat: 'fayda',  agirlik: 6, acik: 'Konmuş bir tuzağı söker.' },
    bomba:    { ad: 'Bomba',            emoji: '💣', kat: 'fayda',  agirlik: 4, acik: 'Çevresindeki bütün tuzakları patlatır.' },
    kalkan:   { ad: 'Kalkan',           emoji: '🛡️', kat: 'fayda',  agirlik: 4, acik: 'Sonraki yarışta ilk tuzak sana işlemez.', kisisel: true },
    nitro:    { ad: 'Nitro',            emoji: '🔥', kat: 'fayda',  agirlik: 4, acik: 'Sonraki yarışta nitro deposu çok daha dolu.', kisisel: true },
    // --- v15 yeni eşyalar ---
    pres:     { ad: 'Ezici Pres',       emoji: '🗜️', kat: 'engel',  agirlik: 5, acik: 'Yolun üstünde inip kalkar. Altında kalanı ezer: zamanlayıp geç!' },
    ruzgar:   { ad: 'Rüzgâr Makinesi',  emoji: '🌬️', kat: 'engel',  agirlik: 5, acik: 'Dev pervane arabayı yolun kenarına doğru üfler.' },
    buz:      { ad: 'Buz Pisti',        emoji: '🧊', kat: 'kaygan', agirlik: 5, acik: 'Kocaman buz: fren de direksiyon da neredeyse hiç tutmaz.' },
    civi:     { ad: 'Çivi Şeridi',      emoji: '📍', kat: 'kaygan', agirlik: 5, acik: 'Lastik patlar: 4 saniye yavaş ve yalpalayarak gidersin.' },
    kapan:    { ad: 'Ayı Kapanı',       emoji: '🪤', kat: 'patlar', agirlik: 5, acik: 'Basan araba 1,5 saniye kıpırdayamaz. Sonra yeniden kurulur.' },
    ters:     { ad: 'Ters Direksiyon',  emoji: '🔀', kat: 'patlar', agirlik: 4, acik: 'Üstünden geçenin direksiyonu 3 saniye ters döner!' },
    ufo:      { ad: 'UFO Işını',        emoji: '🛸', kat: 'patlar', agirlik: 4, acik: 'Altından geçeni kapıp geride bir yere bırakır.' },
    rampa:    { ad: 'Mini Rampa',       emoji: '🛹', kat: 'fayda',  agirlik: 5, acik: 'Yola küçük bir rampa koyar: üstünden uçup tuzakları aşarsın.' },
    roket:    { ad: 'Roket Kalkış',     emoji: '🚀', kat: 'fayda',  agirlik: 4, acik: 'Sonraki yarışta başlar başlamaz 2,5 saniye roket gibi gidersin.', kisisel: true },
    hayalet:  { ad: 'Hayalet Araba',    emoji: '👻', kat: 'fayda',  agirlik: 4, acik: 'Sonraki yarışta öteki arabalar içinden geçer, kimse seni itemez.', kisisel: true },
  };
  const KATLAR = {
    yol: { ad: 'Yol', renk: '#3a6ad8' }, engel: { ad: 'Engel', renk: '#e0603a' },
    kaygan: { ad: 'Kaygan', renk: '#b8862a' }, patlar: { ad: 'Patlayan', renk: '#d03a8a' },
    fayda: { ad: 'Fayda', renk: '#2aa860' },
  };
  const SILGI_R = 3, BOMBA_R = 10.5;
  // Tuzakların ölçüleri (hem fizik hem 3D modeller buradan okur)
  const OLCU = {
    duvar: { hu: 3.0, hv: 0.36, ust: 0.95 }, korkuluk: { hu: 4.5, hv: 0.16, ust: 0.86 },
    pervane: { kol: 3.8, kalin: 0.24, direk: 0.5, y0: 0.32, y1: 1.02, hiz: 1.12 },
    cekic: { direk: 5.75, r: 1.2, ip: 6.2, genlik: 4.7, hiz: 1.5, alt: 0.28 },
    blok: { hu: 1.35, hv: 1.35, ust: 1.75, genlik: 3.3, hiz: 1.2 },
    yag: { yr: 3.4 }, bal: { yr: 3.4 }, mayin: { yr: 0.42 }, yay: { yr: 1.45 }, turbo: { hu: 3.0, hv: 2.2 },
    pres: { direk: 5.85, hu: 1.9, hv: 5.2, ust: 4.1, sure: 3.2 }, ruzgar: { hu: 3.75, hv: 5.4 }, buz: { yr: 4.6 },
    civi: { hu: 0.35, hv: 3.7 }, kapan: { yr: 0.95 }, ters: { yr: 1.9 }, ufo: { yr: 2.0, y: 9 }, rampa: { hu: 2.6, hv: 2.1, h: 0.95 },
  };
  const PRES_UST = OLCU.pres.ust;

  // ---------- Yardımcılar ----------
  const yerel = (cx, cz, r, x, z) => { const dx = x - cx, dz = z - cz, c = Math.cos(r), s = Math.sin(r); return [dx * c + dz * s, -dx * s + dz * c]; };
  const dunyaya = (cx, cz, r, u, v) => { const c = Math.cos(r), s = Math.sin(r); return [cx + u * c - v * s, cz + u * s + v * c]; };
  function karma(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; }
  const aciFark = (a, b) => { let f = (b - a) % (2 * PI); if (f > PI) f -= 2 * PI; if (f < -PI) f += 2 * PI; return f; };
  const kis = (x, a, b) => (x < a ? a : x > b ? b : x);
  const yumusak = (a, b, x) => { const k = kis((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };

  // ---------- Pist inşası ----------
  // Yol en alçak 0'a iner, en çok TAVAN'a çıkar (yalnız 'kopru' parçası sıkışınca biraz daha yukarı aşar)
  function egimKirp(y, s) { let dh = s.dh || 0; const ust = s.asar ? TAVAN + 18 : Math.max(TAVAN, y); if (y + dh < 0) dh = -y; if (y + dh > ust) dh = ust - y; return dh; }
  // dizi: yol kartı türleri (sırayla). Başlangıç ve bitiş kendiliğinden eklenir.
  function yolKur(dizi) {
    const c = { x: 0, y: 0, z: 0, a: 0 };
    const cizgi = [], segmentler = [], delikler = [];
    const nokta = (x, y, z, a, w, si, ek) => { cizgi.push({ x, y, z, a, w, si, yb: y, yt: 0, ...ek }); };
    function parca(tur, tanim) {
      const si = segmentler.length, rects = [];
      for (const s of tanim) {
        const w = s.w || GENIS;
        const dh = egimKirp(c.y, s);
        if (!s.don) {
          const L = s.L, ux = Math.cos(c.a), uz = Math.sin(c.a), ince = !!(s.delik || s.dalga || s.kasis), ad = ince ? ADIM / 2 : ADIM;
          const prof = t => s.dalga ? s.dalga.A * (1 - Math.cos(2 * PI * s.dalga.n * t / L)) / 2
            : s.kasis && Math.abs(t - L / 2) < s.kasis.gen / 2 ? s.kasis.A * (1 + Math.cos(2 * PI * (t - L / 2) / s.kasis.gen)) / 2 : 0;
          const U2 = (s.delikUz || 0) / 2, D2 = (s.delik || 0) / 2, u0 = L / 2 - U2, u1 = L / 2 + U2;
          if (s.delik) delikler.push({ cx: c.x + ux * L / 2, cz: c.z + uz * L / 2, y: c.y, r: c.a, hu: U2, hv: D2 });
          if (!s.bosluk) rects.push({ cx: c.x + ux * L / 2, cz: c.z + uz * L / 2, r: c.a, hu: L / 2 + 0.2, hv: w / 2, h0: c.y, h1: c.y + dh });
          for (let t = 0; t < L - 1e-6; t += ad) {
            const ek = {};
            if (s.bosluk) ek.bosluk = true;
            if (s.rampa) ek.rampa = true;
            if (s.dalga || s.kasis || s.tepe) ek.tumsek = true;
            if (s.delik) { if (t > u0 - 1e-6 && t < u1 - 1e-6) ek.delik = D2; if (t > u0 - 3 && t < u1 + 3) ek.delikYakin = true; }
            nokta(c.x + ux * t, c.y + dh * t / L, c.z + uz * t, c.a, w, si, ek);
            cizgi[cizgi.length - 1].yt = prof(t);
          }
          c.x += ux * L; c.z += uz * L; c.y += dh;
        } else {
          const th = s.don * PI / 180, R = s.R, sg = Math.sign(th), uzunluk = R * Math.abs(th);
          const a0 = c.a, x0 = c.x, z0 = c.z, y0 = c.y;
          const mx = x0 - Math.sin(a0) * R * sg, mz = z0 + Math.cos(a0) * R * sg;   // dönüş merkezi
          const n = Math.max(2, Math.ceil(Math.abs(th) / (PI / 14))), D = th / n;     // çakışma denetimi için kutular
          let px = x0, pz = z0, a = a0;
          for (let k = 0; k < n; k++) {
            const am = a + D / 2, kiris = 2 * R * Math.sin(Math.abs(D) / 2), nx = px + Math.cos(am) * kiris, nz = pz + Math.sin(am) * kiris;
            rects.push({ cx: (px + nx) / 2, cz: (pz + nz) / 2, r: am, hu: (R + w / 2) * Math.sin(Math.abs(D) / 2) + 0.15, hv: w / 2, h0: y0 + dh * k / n, h1: y0 + dh * (k + 1) / n });
            px = nx; pz = nz; a += D;
          }
          const m = Math.max(3, Math.round(uzunluk / (s.dalga ? ADIM / 2 : ADIM)));
          for (let j = 0; j < m; j++) {
            const f = a0 + th * j / m;
            nokta(mx + Math.sin(f) * R * sg, y0 + dh * j / m, mz - Math.cos(f) * R * sg, f, w, si, { viraj: true, egri: sg / R, ...(s.dalga ? { tumsek: true } : {}) });
            if (s.dalga) cizgi[cizgi.length - 1].yt = s.dalga.A * (1 - Math.cos(2 * PI * s.dalga.n * j / m)) / 2;
          }
          c.x = px; c.z = pz; c.a = a0 + th; c.y = y0 + dh;
        }
      }
      segmentler.push({ tur, si, rects });
    }
    parca('baslangic', [{ L: BAS_UZ * ADIM }]);
    dizi.forEach(t => parca(t, (YOLLAR[t] || YOLLAR.duz).seg));
    parca('bitis', [{ L: BIT_UZ * ADIM }]);
    nokta(c.x, c.y, c.z, c.a, GENIS, segmentler.length - 1, {});
    const N = cizgi.length;
    let bitisI = N - 1;
    while (bitisI > 0 && cizgi[bitisI].si === segmentler.length - 1) bitisI--;
    bitisI += 5;   // bitiş çizgisi
    // yol boyunca uzunluk
    cizgi[0].s = 0;
    for (let i = 1; i < N; i++) { const p = cizgi[i], q = cizgi[i - 1]; p.s = q.s + Math.hypot(p.x - q.x, p.z - q.z); }
    yumusat(cizgi);
    // Yol kenarı korkulukları: bazı yollarda boydan boya, bazılarında yer yer, bazılarında hiç yok.
    // ray[i]: i ile i+1 arasında 1 = solda, 2 = sağda, 3 = iki yanda
    const ray = new Uint8Array(N);
    segmentler.forEach((seg, si) => {
      let mod;
      if (seg.tur === 'baslangic' || seg.tur === 'bitis') mod = 'tam';
      else if (seg.tur === 'dar') mod = 'yok';
      else { const h = karma('k' + si + seg.tur); mod = h < 0.35 ? 'tam' : h < 0.72 ? 'parca' : 'yok'; }
      seg.korkuluk = mod;
      if (mod === 'yok') return;
      let i0 = -1;
      for (let i = 0; i < N - 1; i++) {
        const p = cizgi[i], n = cizgi[i + 1];
        if (p.si !== si) continue;
        if (i0 < 0) i0 = p.s;
        if (p.bosluk || p.rampa || n.bosluk) continue;
        for (const yan of [-1, 1]) {
          if (mod === 'parca' && karma(si + ':' + yan + ':' + Math.floor((p.s - i0) / 7.5)) > 0.4) continue;
          ray[i] |= yan < 0 ? 1 : 2;
        }
      }
    });
    // başlangıcın arkasında ve bitişin sonunda lastik duvarı
    const ilk = cizgi[0], son = cizgi[N - 1];
    const lastikler = [
      { cx: ilk.x + Math.cos(ilk.a) * 0.55, cz: ilk.z + Math.sin(ilk.a) * 0.55, r: ilk.a, hu: 0.5, hv: GENIS / 2, ust: 1.15, y0: ilk.y, ne: 'lastik', kenar: true },
      { cx: son.x - Math.cos(son.a) * 0.55, cz: son.z - Math.sin(son.a) * 0.55, r: son.a, hu: 0.5, hv: GENIS / 2, ust: 1.15, y0: son.y, ne: 'lastik', kenar: true },
    ];
    // yüzey araması için kareli harita
    const kova = new Map();
    for (let i = 0; i < N - 1; i++) {
      const p = cizgi[i], q = cizgi[i + 1];
      p.fx = Math.cos(p.a); p.fz = Math.sin(p.a);
      if (p.bosluk) continue;
      const rad = Math.max(p.w, q.w) / 2 + 2.2;
      const x0 = Math.floor((Math.min(p.x, q.x) - rad) / KOVA), x1 = Math.floor((Math.max(p.x, q.x) + rad) / KOVA), z0 = Math.floor((Math.min(p.z, q.z) - rad) / KOVA), z1 = Math.floor((Math.max(p.z, q.z) + rad) / KOVA);
      for (let gx = x0; gx <= x1; gx++) for (let gz = z0; gz <= z1; gz++) { const k = kovaAd(gx, gz); let l = kova.get(k); if (!l) kova.set(k, l = []); l.push(i); }
    }
    son.fx = Math.cos(son.a); son.fz = Math.sin(son.a);
    return { cizgi, segmentler, bitisI, ray, lastikler, kova, delikler, uzunluk: son.s, son: { ...c } };
  }
  const KOVA = 7, kovaAd = (gx, gz) => (gx + 4096) * 8192 + (gz + 4096);

  // Eğim değişimlerini yumuşat (gerçek yol gibi): yükseklik ve genişlik, çevresindeki ~9 m'nin ağırlıklı ortalaması
  function yumusat(C) {
    const N = C.length, sabit = [0];
    for (let i = 1; i < N; i++) if (!!C[i].bosluk !== !!C[i - 1].bosluk) sabit.push(C[i].s);
    sabit.push(C[N - 1].s);
    const bul = (s, k, ipucu) => { let i = ipucu; while (i > 0 && C[i].s > s) i--; while (i < N - 2 && C[i + 1].s < s) i++; const t = kis((s - C[i].s) / (C[i + 1].s - C[i].s || 1), 0, 1); return C[i][k] + (C[i + 1][k] - C[i][k]) * t; };
    const Y = new Float64Array(N), W = new Float64Array(N);
    let sb = 0;
    for (let i = 0; i < N; i++) {
      const p = C[i];
      while (sb < sabit.length - 1 && sabit[sb + 1] < p.s) sb++;
      const uz = Math.min(p.s - sabit[sb], (sabit[sb + 1] ?? 1e9) - p.s);
      const R = Math.min(4.8, uz), Rw = Math.min(3, uz);
      if (R < 0.2) { Y[i] = p.yb; W[i] = p.w; continue; }
      let y = 0, w = 0;
      for (let k = -4; k <= 4; k++) { const g = (5 - Math.abs(k)) / 25; y += g * bul(p.s + k / 4 * R, 'yb', i); w += g * bul(p.s + k / 4 * Rw, 'w', i); }
      Y[i] = y; W[i] = w;
    }
    for (let i = 0; i < N; i++) { C[i].y = Y[i] + C[i].yt; C[i].w = W[i]; }
  }

  // İki döndürülmüş dikdörtgen (yükseklikleriyle) çakışıyor mu? (lo-hi: en alçak/en yüksek yeri, R: çevreleyen daire)
  const KA = new Float64Array(8), KB = new Float64Array(8);
  function koseler(k, K) { const c = Math.cos(k.r), s = Math.sin(k.r), u = k.hu - 0.45, v = k.hv + 0.6; let i = 0; for (const su of [u, -u]) for (const sv of [v, -v]) { K[i++] = k.cx + c * su - s * sv; K[i++] = k.cz + s * su + c * sv; } }
  function kutuKesisir(a, b) {
    if (a.lo - b.hi > USTGECIT || b.lo - a.hi > USTGECIT) return false;   // biri ötekinin üstünden geçiyor
    const dx = a.cx - b.cx, dz = a.cz - b.cz, R = a.R + b.R; if (dx * dx + dz * dz > R * R) return false;
    koseler(a, KA); koseler(b, KB);
    for (const e of [a.r, a.r + PI / 2, b.r, b.r + PI / 2]) {
      const ex = Math.cos(e), ez = Math.sin(e); let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
      for (let i = 0; i < 8; i += 2) { const p = KA[i] * ex + KA[i + 1] * ez, q = KB[i] * ex + KB[i + 1] * ez; if (p < a0) a0 = p; if (p > a1) a1 = p; if (q < b0) b0 = q; if (q > b1) b1 = q; }
      if (a1 < b0 || b1 < a0) return false;
    }
    return true;
  }
  // Bir yol parçasının çakışma kutuları; c (yolun ucu) parçanın sonuna ilerler. yolKur'un hafif hâli.
  function parcaKutu(c, tur) {
    const tanim = tur === '#bas' ? [{ L: BAS_UZ * ADIM }] : tur === '#bit' ? [{ L: BIT_UZ * ADIM + 1.5 }] : (YOLLAR[tur] || YOLLAR.duz).seg, rects = [];
    const kutu = (cx, cz, r, hu, hv, h0, h1) => rects.push({ cx, cz, r, hu, hv, lo: Math.min(h0, h1), hi: Math.max(h0, h1), R: Math.hypot(hu, hv) });
    for (const s of tanim) {
      const w = s.w || GENIS, dh = egimKirp(c.y, s);
      if (!s.don) {
        const ux = Math.cos(c.a), uz = Math.sin(c.a), L = s.L;
        kutu(c.x + ux * L / 2, c.z + uz * L / 2, c.a, L / 2 + 0.2, w / 2, c.y, c.y + dh);
        c.x += ux * L; c.z += uz * L; c.y += dh;
      } else {
        const th = s.don * PI / 180, R = s.R, n = Math.max(2, Math.ceil(Math.abs(th) / (PI / 14))), D = th / n, y0 = c.y; let a = c.a;
        for (let k = 0; k < n; k++) {
          const am = a + D / 2, kiris = 2 * R * Math.sin(Math.abs(D) / 2), nx = c.x + Math.cos(am) * kiris, nz = c.z + Math.sin(am) * kiris;
          kutu((c.x + nx) / 2, (c.z + nz) / 2, am, (R + w / 2) * Math.sin(Math.abs(D) / 2) + 0.15, w / 2, y0 + dh * k / n, y0 + dh * (k + 1) / n);
          c.x = nx; c.z = nz; a += D;
        }
        c.a += th; c.y = y0 + dh;
      }
    }
    return rects;
  }
  // Pistin tamamı bir kez kurulur, denemeler onun ucuna eklenir (seçim önizlemesi için de çok kez çağrılıyor)
  let kutuSon = null;
  function kutuDurum(dizi) {
    const ad = dizi.join(); if (kutuSon && kutuSon.ad === ad) return kutuSon;
    const c = { x: 0, y: 0, z: 0, a: 0 }, P = [parcaKutu(c, '#bas')]; for (const t of dizi) P.push(parcaKutu(c, t));
    return kutuSon = { ad, c, P };
  }
  // Ucuna 'ekler' konunca eski yola değiyorsa null, değmiyorsa yeni durum
  function kutuEkle(D0, ekler) {
    const c = { ...D0.c }, P = D0.P.slice();
    for (const t of ekler) {
      const y = parcaKutu(c, t), n = P.length;
      for (const r of y) for (let i = 0; i < n; i++) { const K = P[i], m = i === n - 1 ? K.length - 3 : K.length; for (let j = 0; j < m; j++) if (kutuKesisir(r, K[j])) return null; }
      P.push(y);
    }
    return { c, P };
  }
  const cakisma = (dizi, ekler) => !kutuEkle(kutuDurum(dizi), [...ekler, '#bit']);
  // Bu uçtan kaç değişik yöne devam edilebilir? (çıkmaza girmemek için bir adım ilerisi)
  const CIKIS = ['duz,duz', 'sag,duz', 'sol,duz', 'yokus,yokus', 'inis,inis', 'sagHafif,duz', 'solHafif,duz', 'sagSpiral,yokus', 'solSpiral,yokus', 'alcalanSag,inis', 'alcalanSol,inis'].map(x => x.split(','));
  const cikisSay = (D, yeter) => { let n = 0; for (const e of CIKIS) if (kutuEkle(D, e) && ++n >= yeter) break; return n; };
  // Seçilen yolu ekle; çakışırsa ya da yolu çıkmaza sokarsa yukarı kaldır veya çevir
  function uygunYol(dizi, tur) {
    const ayna = YOLLAR[tur]?.ayna, D0 = kutuDurum(dizi);
    const denemeler = [[tur, ''], [`yokus,${tur}`, 'yukarı kaldırıldı'], [`yokus,yokus,${tur}`, 'yukarı kaldırıldı'], [`duz,${tur}`, 'biraz uzatıldı']];
    if (ayna) denemeler.push([ayna, 'ters yöne çevrildi'], [`yokus,${ayna}`, 'yukarı kaldırılıp ters çevrildi'], [`yokus,yokus,${ayna}`, 'yukarı kaldırılıp ters çevrildi']);
    // daha da yukarı kaldırmayı, aşağı indirmeyi dene (pist kalabalıklaşınca uzun yollar sığmayabiliyor)
    const tekrar = (k, n) => Array(n).fill(k).join(',');
    if (D0.c.y > TAVAN - 12) for (let n = 1; n <= 2; n++) denemeler.push([`${tekrar('inis', n)},${tur}`, 'aşağı indirildi']);
    for (let n = 3; n <= 7; n++) { if (D0.c.y + (n - 1) * 6.75 > TAVAN) break; denemeler.push([`${tekrar('yokus', n)},${tur}`, 'yukarı kaldırıldı']); if (ayna) denemeler.push([`${tekrar('yokus', n)},${ayna}`, 'yukarı kaldırılıp ters çevrildi']); }
    for (let n = 1; n <= 3; n++) { denemeler.push([`${tekrar('inis', n)},${tur}`, 'aşağı indirildi']); if (ayna) denemeler.push([`${tekrar('inis', n)},${ayna}`, 'aşağı indirilip ters çevrildi']); }
    for (const k of ['duz', 'sag', 'sol', 'sagHafif', 'solHafif', 'inis', 'yokus', 'sagSpiral', 'solSpiral', 'alcalanSag', 'alcalanSol']) denemeler.push([k, 'sığmadı, başka yol kondu']);
    let yedek = null;
    for (const [d, not] of denemeler) {
      const ekler = d.split(','), D1 = kutuEkle(D0, ekler); if (!D1 || !kutuEkle(D1, ['#bit'])) continue;
      const n = cikisSay(D1, 3); if (n >= 3) return { ekler, not };
      if (!yedek || n > yedek.n) yedek = { ekler, not, n };
    }
    // Uç iyice sıkışmış: küçük parçalarla dolana dolana açıklığa çıkan bir yol ara
    let uc = [{ D: D0, ekler: [] }];
    for (let der = 0; der < 5 && uc.length; der++) {
      const yeni = [];
      for (const u of uc) for (const k of ['yokus', 'sag', 'sol', 'sagHafif', 'solHafif', 'duz', 'inis', 'sagSpiral', 'solSpiral', 'alcalanSag', 'alcalanSol']) {
        const D1 = kutuEkle(u.D, [k]); if (!D1) continue;
        const n = cikisSay(D1, 4), ekler = [...u.ekler, k]; if (n >= 3 && kutuEkle(D1, ['#bit'])) return { ekler, not: 'sığmadı, başka yol kondu' };
        yeni.push({ D: D1, ekler, n });
      }
      yeni.sort((a, b) => b.n - a.n || Math.random() - 0.5); uc = yeni.slice(0, 14);
    }
    if (yedek) return { ekler: yedek.ekler, not: yedek.not };
    // son çare: her şeyin üstünden aşan yüksek köprü
    for (let n = 2; n <= 4; n++) if (kutuEkle(D0, [...Array(n).fill('kopru'), '#bit'])) return { ekler: Array(n).fill('kopru'), not: 'çok yukarı çıkarıldı' };
    return { ekler: ['kopru', 'kopru', 'kopru'], not: 'çok yukarı çıkarıldı' };
  }

  // ---------- Tuzakların fiziksel karşılığı ----------
  function parcaSekli(p) {
    const { x, z, r } = p, y = p.y || 0, S = { yuzey: [], engel: [], hareketli: [], alan: [] }, o = OLCU[p.tur];
    const faz = karma(p.id) * 6.283;
    const direkler = (v0, ust) => { for (const v of [-v0, v0]) { const [a, b] = dunyaya(x, z, r, 0, v); S.engel.push({ cx: a, cz: b, r, hu: 0.32, hv: 0.32, ust, y0: y, direk: true, ne: 'celik' }); } };
    switch (p.tur) {
      case 'duvar': S.engel.push({ cx: x, cz: z, r, hu: o.hu, hv: o.hv, ust: o.ust, y0: y, ne: 'beton' }); break;
      case 'korkuluk': S.engel.push({ cx: x, cz: z, r, hu: o.hu, hv: o.hv, ust: o.ust, y0: y, alcak: true, ne: 'ray' }); break;
      case 'pervane': S.engel.push({ cx: x, cz: z, r: 0, hu: o.direk, hv: o.direk, ust: 3, y0: y, ne: 'celik', orta: true }); S.hareketli.push({ tip: 'pervane', cx: x, cz: z, r, faz, y0: y, yon: karma(p.id + 'y') < 0.5 ? 1 : -1 }); break;
      case 'cekic': direkler(o.direk, 7); S.hareketli.push({ tip: 'cekic', cx: x, cz: z, r, faz, y0: y }); break;
      case 'blok': S.hareketli.push({ tip: 'blok', cx: x, cz: z, r, faz, y0: y }); break;
      case 'pres': direkler(o.direk, 6.5); S.hareketli.push({ tip: 'pres', cx: x, cz: z, r, faz, y0: y }); break;
      case 'turbo': case 'ruzgar': case 'civi': S.alan.push({ tip: p.tur, x, z, y, r, hu: o.hu, hv: o.hv, pid: p.id }); break;
      case 'yag': case 'bal': case 'mayin': case 'yay': case 'buz': case 'kapan': case 'ters': case 'ufo': S.alan.push({ tip: p.tur, x, z, y, yr: o.yr, pid: p.id }); break;
      case 'rampa': S.yuzey.push({ cx: x, cz: z, r, hu: o.hu, hv: o.hv, h0: y, h1: y + o.h, rampa: true, mini: true }); break;
    }
    return S;
  }

  const BOS = { e: [], m: [], al: [], y: [] };
  function kur(ortam, dizi, parcalar) {
    const yol = yolKur(dizi || []);
    const d = { ortam: ORTAMLAR[ortam] ? ortam : 'vadi', dizi: dizi || [], yol, cizgi: yol.cizgi, yuzey: [], engel: yol.lastikler.slice(), hareketli: [], alan: [], parcalar: parcalar || [], mayinKapali: new Map(), bitisI: yol.bitisI, nesne: new Map(), arabalar: null };
    d.parcalar.forEach(p => { const S = parcaSekli(p); for (const k in S) S[k].forEach(o => { o.pid = p.id; o.tur = p.tur; d[k].push(o); }); });
    // yakındaki nesneleri hızlı bulmak için kareli harita
    const koy = (k, o, x, z, rad) => {
      rad += 2.6;
      for (let gx = Math.floor((x - rad) / KOVA); gx <= Math.floor((x + rad) / KOVA); gx++) for (let gz = Math.floor((z - rad) / KOVA); gz <= Math.floor((z + rad) / KOVA); gz++) {
        const ad = kovaAd(gx, gz); let q = d.nesne.get(ad); if (!q) d.nesne.set(ad, q = { e: [], m: [], al: [], y: [] }); q[k].push(o);
      }
    };
    d.engel.forEach(e => koy('e', e, e.cx, e.cz, Math.hypot(e.hu, e.hv)));
    d.hareketli.forEach(m => koy('m', m, m.cx, m.cz, 6.5));
    d.alan.forEach(al => koy('al', al, al.x, al.z, al.yr || Math.hypot(al.hu, al.hv)));
    d.yuzey.forEach(y => koy('y', y, y.cx, y.cz, Math.hypot(y.hu, y.hv)));
    return d;
  }
  const yakin = (d, x, z) => d.nesne.get(kovaAd(Math.floor(x / KOVA), Math.floor(z / KOVA))) || BOS;

  // ---------- Zemin ----------
  function yuzeyYuk(y, u) { return y.h0 === y.h1 ? y.h0 : y.h0 + (u + y.hu) / (2 * y.hu) * (y.h1 - y.h0); }
  // (x, z) noktasının altındaki yol yüzeyi. y'den en çok 0.9 m yukarıdaki yüzeyler sayılır, en yükseği seçilir.
  // Döner: { h, s (nokta bilgisi), i, t, v (orta çizgiye göre yan), w, nx, ny, nz }
  function zemin(d, x, z, y = 99, pay = 0.25) {
    const l = d.yol.kova.get(kovaAd(Math.floor(x / KOVA), Math.floor(z / KOVA)));
    let en = null, enH = -1e9;
    if (l) {
      const C = d.cizgi;
      for (let n = 0; n < l.length; n++) {
        const i = l[n], p = C[i], q = C[i + 1];
        const d0 = (x - p.x) * p.fx + (z - p.z) * p.fz; if (d0 < -0.03) continue;
        const d1 = (q.x - x) * q.fx + (q.z - z) * q.fz; if (d1 < -0.03) continue;
        const t = kis(d0 / (d0 + d1 || 1), 0, 1), h = p.y + (q.y - p.y) * t;
        if (h > y + 0.9 || h <= enH) continue;
        const cx = p.x + (q.x - p.x) * t, cz = p.z + (q.z - p.z) * t, fx = p.fx + (q.fx - p.fx) * t, fz = p.fz + (q.fz - p.fz) * t, fl = Math.hypot(fx, fz);
        const v = ((x - cx) * -fz + (z - cz) * fx) / fl, w = p.w + (q.w - p.w) * t;
        if (Math.abs(v) > w / 2 + pay) continue;
        if (p.delik && Math.abs(v) < p.delik - pay * 0.2) continue;
        enH = h; en = { h, s: p, i, t, v, w, fx: fx / fl, fz: fz / fl, nx: 0, ny: 1, nz: 0 };
      }
    }
    if (en) { const p = en.s, q = C_(d, en.i + 1), L = Math.hypot(q.x - p.x, q.z - p.z) || 1, e = (q.y - p.y) / L, nl = Math.hypot(1, e); en.nx = -en.fx * e / nl; en.nz = -en.fz * e / nl; en.ny = 1 / nl; }
    if (d.yuzey.length) for (const s of yakin(d, x, z).y) {
      const [u, v] = yerel(s.cx, s.cz, s.r, x, z);
      if (Math.abs(u) > s.hu || Math.abs(v) > s.hv) continue;
      const h = yuzeyYuk(s, u); if (h > y + 0.9 || h <= enH) continue;
      const e = (s.h1 - s.h0) / (2 * s.hu), nl = Math.hypot(1, e), c = Math.cos(s.r), n = Math.sin(s.r);
      enH = h; en = { h, s, i: en ? en.i : -1, t: 0, v: en ? en.v : 0, w: en ? en.w : GENIS, fx: c, fz: n, nx: -c * e / nl, ny: 1 / nl, nz: -n * e / nl };
    }
    return en;
  }
  const C_ = (d, i) => d.cizgi[Math.min(i, d.cizgi.length - 1)];

  // ---------- Vadinin zemini (yoldan düşen buraya çakılır; görüntü de aynı fonksiyonu kullanır) ----------
  const kar = (ix, iz) => { let h = Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  function gur2(x, z) { const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz, u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fz * fz * fz * (fz * (fz * 6 - 15) + 10); const a = kar(ix, iz), b = kar(ix + 1, iz), c = kar(ix, iz + 1), e = kar(ix + 1, iz + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + e) * u * v; }
  function fbm2(x, z, o = 4) { let s = 0, a = 0.5, w = 0; for (let i = 0; i < o; i++) { s += a * gur2(x + i * 17.3, z - i * 9.1); w += a; a *= 0.5; x *= 2.03; z *= 2.03; } return s / w; }
  // Arazinin ham yüksekliği (yol hesaba katılmadan)
  function yerHam(ortam, x, z) {
    if (ortam === 'kanyon') {
      const b = fbm2(x / 170 + 40, z / 170 + 12, 4), k = fbm2(x / 38 + 7, z / 38 - 3, 4);
      let h = -25 + 46 * Math.pow(Math.max(0, b - 0.30) / 0.7, 1.35);
      const bs = 5.2, f = h / bs, ff = f - Math.floor(f); h = (Math.floor(f) + yumusak(0.25, 0.75, ff)) * bs * 0.55 + h * 0.45;   // teraslar
      return h + (k - 0.5) * 3.4;
    }
    const b = fbm2(x / 190 + 5, z / 190 + 31, 4), k = fbm2(x / 42 - 11, z / 42 + 4, 4);
    return -33 + 52 * Math.pow(b, 1.55) + (k - 0.5) * 5.5;
  }
  const YER_H = 8;
  function yerIzgara(d) {
    if (d.yer) return d.yer;
    const C = d.cizgi, pay = 170;
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const p of C) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
    x0 -= pay; x1 += pay; z0 -= pay; z1 += pay;
    const nx = Math.ceil((x1 - x0) / YER_H) + 1, nz = Math.ceil((z1 - z0) / YER_H) + 1, L = new Float32Array(nx * nz).fill(400);
    let son = -99;
    for (const p of C) {   // yolun altındaki arazi yoldan aşağıda kalsın; yanlara doğru yavaşça yükselsin
      if (p.s - son < 5.5) continue; son = p.s;
      const gi = Math.round((p.x - x0) / YER_H), gj = Math.round((p.z - z0) / YER_H), R = Math.ceil(pay / YER_H);
      for (let j = Math.max(0, gj - R); j <= Math.min(nz - 1, gj + R); j++) for (let i = Math.max(0, gi - R); i <= Math.min(nx - 1, gi + R); i++) {
        const ds = Math.hypot(x0 + i * YER_H - p.x, z0 + j * YER_H - p.z), k = p.y - 10 + (ds < 18 ? 0 : (ds - 18) * 0.26 + Math.max(0, ds - 75) * 0.5);
        if (k < L[j * nx + i]) L[j * nx + i] = k;
      }
    }
    return (d.yer = { x0, z0, nx, nz, L });
  }
  function yerY(d, x, z) {
    const g = yerIzgara(d), h = yerHam(d.ortam, x, z);
    const u = kis((x - g.x0) / YER_H, 0, g.nx - 1.001), v = kis((z - g.z0) / YER_H, 0, g.nz - 1.001), i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, k = j * g.nx + i;
    const s = (g.L[k] * (1 - fu) + g.L[k + 1] * fu) * (1 - fv) + (g.L[k + g.nx] * (1 - fu) + g.L[k + g.nx + 1] * fu) * fv;
    const q = kis(0.5 + 0.5 * (s - h) / 6, 0, 1);      // yumuşak en küçük
    return s + (h - s) * q - 6 * q * (1 - q);
  }

  // ---------- Hareketli tuzakların o anki yeri ----------
  function hareketliDurum(m, t) {
    if (m.tip === 'pervane') return { aci: m.r + m.yon * (t * OLCU.pervane.hiz + m.faz) };
    if (m.tip === 'cekic') {   // sarkaç: ortada en alçak, uçlarda yükselir
      const o = OLCU.cekic, s = Math.sin(t * o.hiz + m.faz), v = s * o.genlik; const [x, z] = dunyaya(m.cx, m.cz, m.r, 0, v);
      return { x, z, s, v, y: m.y0 + o.alt + o.r + o.ip - Math.sqrt(o.ip * o.ip - v * v), hiz: Math.cos(t * o.hiz + m.faz) };
    }
    if (m.tip === 'blok') { const o = OLCU.blok, off = Math.sin(t * o.hiz + m.faz) * o.genlik; const [x, z] = dunyaya(m.cx, m.cz, m.r, off, 0); return { x, z, off, hiz: Math.cos(t * o.hiz + m.faz) }; }
    if (m.tip === 'pres') {   // 3.2 sn'lik döngü: bekler, hızla iner, biraz durur, yavaşça kalkar
      const f = ((t / OLCU.pres.sure + m.faz / 6.283) % 1 + 1) % 1;
      const h = f < 0.55 ? PRES_UST : f < 0.62 ? PRES_UST * (1 - ((f - 0.55) / 0.07) ** 2) : f < 0.8 ? 0 : PRES_UST * yumusak(0.8, 1, f);
      return { x: m.cx, z: m.cz, h, f };
    }
    return {};
  }

  // ---------- Pistte ilerleme ----------
  // (x,y,z) noktasına en yakın orta çizgi noktası; ipucu verilirse onun çevresinde arar
  function ilerlemeBul(d, x, y, z, ipucu = -1, ileri = 40) {
    const C = d.cizgi;
    let i0 = 0, i1 = C.length - 1;
    if (ipucu >= 0) { i0 = Math.max(0, ipucu - 12); i1 = Math.min(C.length - 1, ipucu + ileri); }
    let en = -1, ed = 1e9;
    for (let i = i0; i <= i1; i++) {
      const p = C[i], dy = Math.abs(p.y - y);
      if (dy > 4.5) continue;
      const dd = (p.x - x) ** 2 + (p.z - z) ** 2 + dy * dy * 4;
      if (dd < ed) { ed = dd; en = i; }
    }
    if (en < 0 && ipucu >= 0) return ilerlemeBul(d, x, y, z, -1);
    return en < 0 || ed > (C[en].w / 2 + 4.5) ** 2 ? -1 : en;
  }

  // =============================================================
  // ARABA FİZİĞİ
  // =============================================================
  const IX = 1 / 0.52, IY = 1 / 1.75, IZ = 1 / 1.55;          // 1 / eylemsizlik (yatma, dönme, burun)
  const BAG = 0.625, YAY0 = 0.71, C0 = G / 4 / 42;            // süspansiyon: üst bağlantı yüksekliği, tam açık boy, duruştaki sıkışma
  const YAY_K = 42, YAY_C1 = 2.3, YAY_C2 = 3.3, TAMPON = 0.175, TAMPON_K = 330, SON = 0.245;
  // gövdenin yere değebilen noktaları (araç ekseninde; y yerden)
  const ALT = []; for (const x of [-1.95, -0.65, 0.65, 1.95]) for (const z of [-0.8, 0, 0.8]) ALT.push([x, Math.abs(x) > 1 ? 0.21 : 0.17, z]);
  const UST = [[0.42, 1.4, 0.56], [0.42, 1.4, -0.56], [-1.05, 1.38, 0.56], [-1.05, 1.38, -0.56], [1.85, 0.72, 0.68], [1.85, 0.72, -0.68], [-1.9, 0.92, 0.68], [-1.9, 0.92, -0.68]];
  const CEVRE = [[HL, HW], [HL, -HW], [-HL, HW], [-HL, -HW], [0.7, HW], [0.7, -HW], [-0.7, HW], [-0.7, -HW]];
  // hesap sırasında kullanılan geçici eksenler (f ileri, u yukarı, s sağ) ve ağırlık merkezi
  let fx, fy, fz, ux, uy, uz, sx, sy, sz, mx, my, mz;
  function eksen(a) {
    const [x, y, z, w] = a.q;
    fx = 1 - 2 * (y * y + z * z); fy = 2 * (x * y + w * z); fz = 2 * (x * z - w * y);
    ux = 2 * (x * y - w * z); uy = 1 - 2 * (x * x + z * z); uz = 2 * (y * z + w * x);
    sx = 2 * (x * z + w * y); sy = 2 * (y * z - w * x); sz = 1 - 2 * (x * x + y * y);
    mx = a.x + fx * ARAC.agX + ux * ARAC.agY; my = a.y + fy * ARAC.agX + uy * ARAC.agY; mz = a.z + fz * ARAC.agX + uz * ARAC.agY;
  }
  // r noktasına (ağırlık merkezine göre) j itkisi uygula
  function itki(a, rx, ry, rz, jx, jy, jz, k = 1) {
    a.vx += jx; a.vy += jy; a.vz += jz;
    tork(a, (ry * jz - rz * jy) * k, (rz * jx - rx * jz) * k, (rx * jy - ry * jx) * k);
  }
  function tork(a, tx, ty, tz) {
    const f = (tx * fx + ty * fy + tz * fz) * IX, u = (tx * ux + ty * uy + tz * uz) * IY, s = (tx * sx + ty * sy + tz * sz) * IZ;
    a.wx += fx * f + ux * u + sx * s; a.wy += fy * f + uy * u + sy * s; a.wz += fz * f + uz * u + sz * s;
  }
  // r noktasında n yönündeki etkin kütlenin tersi
  function etkin(rx, ry, rz, nx, ny, nz) {
    const tx = ry * nz - rz * ny, ty = rz * nx - rx * nz, tz = rx * ny - ry * nx;
    const f = (tx * fx + ty * fy + tz * fz), u = (tx * ux + ty * uy + tz * uz), s = (tx * sx + ty * sy + tz * sz);
    return 1 + f * f * IX + u * u * IY + s * s * IZ;
  }
  const yawQ = a => [0, -Math.sin(a / 2), 0, Math.cos(a / 2)];

  function yeniAraba(x = 0, y = 0, z = 0, a = 0) {
    return { x, y, z, a, q: yawQ(a), vx: 0, vz: 0, vy: 0, wx: 0, wy: 0, wz: 0, havada: false, havaT: 0, dus: 0, dusT: 0, turboT: 0, nitro: 0, kalkan: 0,
      ci: 0, enIleri: 0, sonY: y, sersem: 0, savrulT: 0, taklaT: 0, tersYatT: 0, topar: null, bitti: false, kayiyor: 0, patinaj: 0, yerde: 'yol', direk: 0, yerdeki: 4, tek: [0, 0, 0, 0],
      patlakT: 0, tersT: 0, ufoT: 0, roket: 0, hayalet: 0, hasar: 0, sonCarp: -9, sonSurt: -9, saat: 0, takilT: 0 };
  }
  function koyAraba(a, x, y, z, aci) { a.x = x; a.y = y; a.z = z; a.a = aci; a.q = yawQ(aci); a.vx = a.vy = a.vz = a.wx = a.wy = a.wz = 0; }
  function guvenliGeri(d, i, ileri = 0) {   // i'den geriye doğru ilk güvenli orta çizgi noktası (ileri: önce bu kadar nokta ileriye bakılır)
    const C = d.cizgi;
    // engelin az önünde doğan araba etrafından dolaşamaz: önümde en az 'uz' metre boşluk olsun
    const onumde = (x, z, y, j, uz) => { const p = C[j], dx = x - p.x, dz = z - p.z, il = dx * p.fx + dz * p.fz; return il > -5 && il < uz && Math.abs(-dx * p.fz + dz * p.fx) < 6.5 && Math.abs(y - p.y) < 3; };
    // deliğin hemen önünde ortada doğan araba yana kaçamaz: deliğe yakın yerde doğma
    const tehlikeli = j => C[j].bosluk || C[j].rampa || C[j].delikYakin || (j + 3 < C.length && (C[j + 1].bosluk || C[Math.max(0, j - 1)].bosluk))
      || d.yol.delikler.some(k => Math.hypot(k.cx - C[j].x, k.cz - C[j].z) < k.hu + 13 && Math.abs(k.y - C[j].y) < 3)
      || d.alan.some(al => al.tip !== 'turbo' && Math.hypot(al.x - C[j].x, al.z - C[j].z) < (al.tip === 'ruzgar' ? 15 : (al.yr || 3) + 3) && Math.abs(al.y - C[j].y) < 3)
      || d.hareketli.some(m => onumde(m.cx, m.cz, m.y0, j, 9.5))
      || d.yuzey.some(e => Math.hypot(e.cx - C[j].x, e.cz - C[j].z) < 6 && Math.abs(e.h0 - C[j].y) < 3)
      || d.engel.some(e => !e.alcak && !e.direk && !e.kenar && onumde(e.cx, e.cz, e.y0, j, 11.5));
    if (ileri) for (let k = i; k < Math.min(i + ileri, d.yol.bitisI - 10); k++) if (!tehlikeli(k)) return k;
    for (let k = 0; k < 46 && i > 0 && tehlikeli(i); k++) i--;
    return i;
  }
  // Yepyeni (tamir edilmiş) arabayla son ulaşılan yerin az gerisinden devam et
  function yenidenDog(a, d) {
    const C = d.cizgi;
    const son = Math.min(a.enIleri, C.length - 1);
    // aynı yerde üst üste kaçıncı kez? (bot dersini alır: yavaşlar; dördüncüde engelin ötesinden başlar)
    a.dogN = Math.abs(C[son].s - (a.dogS ?? -99)) < 24 ? (a.dogN || 0) + 1 : 1; a.dogS = C[son].s;
    let i = a.botMu && a.dogN > 3 ? guvenliGeri(d, son + 3, 34) : guvenliGeri(d, Math.max(0, son - 4));
    const p = C[Math.max(2, i)]; i = Math.max(2, i);
    koyAraba(a, p.x, p.y + 0.5, p.z, p.a);
    Object.assign(a, { havada: true, havaT: 0, dus: 0, dusT: 0, sersem: 0, savrulT: 0, taklaT: 0, tersYatT: 0, topar: null, turboT: 0, ci: i, sonY: p.y, tersT: 0, patlakT: 0, hasar: 0, takilT: 0, cakildi: false, ezik: 0, yakala: null, ufoKal: null });
  }
  // Çarpma olayı: hasar ve efektler için noktayı aracın kendi ekseninde de ver
  function carpmaOlayi(a, ol, guc, px, py, pz, nx, ny, nz, ne, tip = 'carpti') {
    const dx = px - a.x, dy = py - a.y, dz = pz - a.z;
    a.hasar = Math.min(100, a.hasar + Math.max(0, guc - 2.5) * 1.5);
    ol.push({ tip, guc: +guc.toFixed(1), x: px, y: py, z: pz, nx, ny, nz, ne,
      lx: +(dx * fx + dy * fy + dz * fz).toFixed(2), ly: +(dx * ux + dy * uy + dz * uz).toFixed(2), lz: +(dx * sx + dy * sy + dz * sz).toFixed(2),
      lnx: +(nx * fx + ny * fy + nz * fz).toFixed(2), lny: +(nx * ux + ny * uy + nz * uz).toFixed(2), lnz: +(nx * sx + ny * sy + nz * sz).toFixed(2) });
  }
  const kalkanYer = (a, ol) => { if (a.kalkan > 0) { a.kalkan = 0; a.koruT = 1; ol.push({ tip: 'kalkan' }); return true; } return false; };

  // İki döndürülmüş dikdörtgenin çakışması (yatay düzlem). Normal B'den A'ya bakar.
  const _kA = new Float64Array(8), _kB = new Float64Array(8);
  function kutuKutu(ax, az, aa, ahu, ahv, bx, bz, ba, bhu, bhv) {
    const ca = Math.cos(aa), sa = Math.sin(aa), cb = Math.cos(ba), sb = Math.sin(ba), dx = ax - bx, dz = az - bz;
    const c = Math.abs(ca * cb + sa * sb), s = Math.abs(ca * sb - sa * cb);
    let en = 1e9, nx = 0, nz = 0;
    const dene = (ex, ez, ra, rb, k) => { const p = dx * ex + dz * ez, o = ra + rb - Math.abs(p); if (o <= 0) return false; if (o * k < en) { en = o * k; const g = p < 0 ? -1 : 1; nx = ex * g; nz = ez * g; } return true; };
    if (!dene(cb, sb, ahu * c + ahv * s, bhu, 0.96)) return null;
    if (!dene(-sb, cb, ahu * s + ahv * c, bhv, 0.96)) return null;
    if (!dene(ca, sa, ahu, bhu * c + bhv * s, 1)) return null;
    if (!dene(-sa, ca, ahv, bhu * s + bhv * c, 1)) return null;
    // değme noktası: birbirinin içine giren köşelerin ortalaması
    let px = 0, pz = 0, n = 0, k = 0;
    for (const su of [1, -1]) for (const sv of [1, -1]) {
      const x = ax + ca * ahu * su - sa * ahv * sv, z = az + sa * ahu * su + ca * ahv * sv, u = (x - bx) * cb + (z - bz) * sb, v = -(x - bx) * sb + (z - bz) * cb;
      if (Math.abs(u) <= bhu + 0.02 && Math.abs(v) <= bhv + 0.02) { px += x; pz += z; n++; }
      const x2 = bx + cb * bhu * su - sb * bhv * sv, z2 = bz + sb * bhu * su + cb * bhv * sv, u2 = (x2 - ax) * ca + (z2 - az) * sa, v2 = -(x2 - ax) * sa + (z2 - az) * ca;
      if (Math.abs(u2) <= ahu + 0.02 && Math.abs(v2) <= ahv + 0.02) { px += x2; pz += z2; n++; }
      k++;
    }
    if (n) { px /= n; pz /= n; }
    else { const [u, v] = [kis((ax - bx) * cb + (az - bz) * sb, -bhu, bhu), kis(-(ax - bx) * sb + (az - bz) * cb, -bhv, bhv)]; px = bx + cb * u - sb * v; pz = bz + sb * u + cb * v; }
    return { nx, nz, der: en, px, pz };
  }

  // Bir değme noktasında çarpışma tepkisi. o: { e (sekme), mu (sürtünme), vx, vy, vz (engelin hızı), ne }
  function temas(a, ol, px, py, pz, nx, ny, nz, o) {
    const rx = px - mx, ry = (py - my) * 0.6, rz = pz - mz;
    let vx = a.vx + a.wy * rz - a.wz * ry - (o.vx || 0), vy = a.vy + a.wz * rx - a.wx * rz - (o.vy || 0), vz = a.vz + a.wx * ry - a.wy * rx - (o.vz || 0);
    const vn = vx * nx + vy * ny + vz * nz;
    if (vn >= 0) return 0;
    const j = Math.max(-(1 + o.e) * vn, (o.enAz || 0)) / etkin(rx, ry, rz, nx, ny, nz);
    vx -= vn * nx; vy -= vn * ny; vz -= vn * nz;
    const vt = Math.hypot(vx, vy, vz);
    itki(a, rx, ry, rz, nx * j, ny * j, nz * j);
    if (vt > 0.05) { const tx = vx / vt, ty = vy / vt, tz = vz / vt, jt = Math.min(o.mu * j, vt / etkin(rx, ry, rz, tx, ty, tz)); itki(a, rx, ry, rz, -tx * jt, -ty * jt, -tz * jt); }
    const guc = -vn;
    a.savrulT = Math.max(a.savrulT, kis((guc - 2) / 22, 0, 0.7));
    if (guc > 2.6 && a.saat - a.sonCarp > 0.09) { a.sonCarp = a.saat; carpmaOlayi(a, ol, guc, px, py, pz, nx, ny, nz, o.ne, o.tip); }
    else if (vt > 3 && a.saat - a.sonSurt > 0.045) { a.sonSurt = a.saat; ol.push({ tip: 'surtun', x: px, y: py, z: pz, guc: vt, ne: o.ne, nx, nz }); }
    return guc;
  }

  // Bitişten sonra araba kendi kendine boş park yerine girer; geliş sırasına göre önden arkaya dolar (a.park: 0, 1, 2…)
  const PARK = [[0, 5], [3.15, 5.5], [-3.15, 5.3], [0.15, 10.9], [3.2, 11.3], [-3.2, 11.1]];
  function parkSur(a, d) {
    const [yn, geri] = PARK[(a.park || 0) % 6], P = C_(d, a.ci), kal = d.cizgi[d.cizgi.length - 1].s - geri - (P.s + (a.x - P.x) * P.fx + (a.z - P.z) * P.fz), v = (a.x - P.x) * -P.fz + (a.z - P.z) * P.fx;
    const f = aciFark(a.a, P.a + Math.atan2(yn - v, Math.max(3.2, kal * 0.42))); return { kal, don: kal < 0.6 ? 0 : kis(f * 2.6, -1, 1), hiz: kal < 0.25 ? 0 : Math.min(13, Math.sqrt(15 * kal)) };
  }

  // Bir adım. g = { gaz: -1..1, don: -1..1, turbo, el (el freni), kurtar }. t = yarış zamanı. ol: olay listesi
  function adim(a, g, d, t, dt, ol = []) {
    if (g.kurtar && !a.bitti && !(a.dus > 0)) { yenidenDog(a, d); ol.push({ tip: 'dogdu' }); return ol; }
    if (a.bitti && !a.havada && !(a.dus > 0) && !a.topar && ((a.bittiT = (a.bittiT || 0) + dt) > 9 || parkSur(a, d).kal < 0.7) && Math.hypot(a.vx, a.vz) < 0.12 && Math.abs(a.wy) < 0.05 && a.yerdeki > 3) { a.vx = a.vz = 0; return ol; }
    const n = Math.max(1, Math.ceil(dt * 118 - 0.02)), h = dt / n;
    for (let i = 0; i < n; i++) adimKucuk(a, g, d, t - dt + h * (i + 1), h, ol);
    return ol;
  }

  const Z = { tutus: 1, ivme: 1, fren: 1, azami: 1, ruzgar: null };
  // el freni: kolun çekilme ve bırakılma süresi (sn), arka ve ön lastiğin payı, en çok dönme hızı (radyan/sn) ve ivmesi, tekerin merkeze uzaklığı
  const EL = { cek: 0.07, birak: 0.30, arka: 0.42, on: 0.46, don: 3.3, guc: 13, kol: 1.28 };
  function adimKucuk(a, g, d, t, dt, ol) {
    a.saat += dt;
    a.sersem -= dt; a.turboT -= dt; a.savrulT -= dt; a.taklaT -= dt;
    if (a.patlakT > 0) a.patlakT -= dt;
    if (a.tersT > 0) a.tersT -= dt;
    if (a.ufoT > 0) a.ufoT -= dt;
    if (a.koruT > 0) a.koruT -= dt;   // kalkan az önce bir tuzağı yuttuysa aynı tuzak hemen tekrar işlemesin
    if (a.roket && t >= 0) { a.roket = 0; a.turboT = Math.max(a.turboT, 2.5); ol.push({ tip: 'roket' }); }
    if (a.elCek && (a.ufoKal || a.topar)) { a.elCek = a.el = a.patinaj = 0; ol.push({ tip: 'elBirak' }); }      // araba havada taşınırken el freni bırakılır
    if (a.ufoKal) { ufoTasi(a, d, dt, ol); return; }
    if (a.topar) { toparla(a, d, dt, ol); return; }
    eksen(a);
    Z.tutus = Z.ivme = Z.fren = Z.azami = 1; Z.ruzgar = null;
    if (d.islak) { Z.tutus = 0.86; Z.fren = 0.84; }      // yağmurda ıslak asfalt: lastik daha az tutar, fren uzar
    a.yerde = 'yol';
    const N = yakin(d, a.x, a.z);
    if (!(a.dus > 0) && alanlar(a, d, N, t, dt, ol)) return;

    // ---- tekerler ve süspansiyon ----
    let nT = 0, Ntop = 0, nx = 0, ny = 0, nz = 0, enSik = 0, sertInis = 0, zemOrt = 0;
    const dus = a.dus > 0;
    if (!dus && uy > 0.25) for (let i = 0; i < 4; i++) {
      const bx = TEKER[i][0] - ARAC.agX, bz = TEKER[i][1], by = BAG - ARAC.agY;
      const rx = fx * bx + ux * by + sx * bz, ry = fy * bx + uy * by + sy * bz, rz = fz * bx + uz * by + sz * bz;
      const px = mx + rx, py = my + ry, pz = mz + rz;
      const zm = zemin(d, px, pz, py, 0.1);
      let sik = 0;
      if (zm) {
        const un = ux * zm.nx + uy * zm.ny + uz * zm.nz;
        if (un > 0.3) {
          const uzak = ((py - zm.h) * zm.ny) / un;
          sik = YAY0 - uzak;
          if (sik > 0 && uzak > -0.9) {
            const cx = rx - ux * uzak, cy = ry - uy * uzak, cz = rz - uz * uzak;     // tekerin yere değdiği nokta
            const vn = (a.vx + a.wy * cz - a.wz * cy) * zm.nx + (a.vy + a.wz * cx - a.wx * cz) * zm.ny + (a.vz + a.wx * cy - a.wy * cx) * zm.nz;
            let F = YAY_K * Math.min(sik, SON + 0.05) - vn * (vn < 0 ? YAY_C1 : YAY_C2);
            if (sik > TAMPON) F += TAMPON_K * (Math.min(sik, SON + 0.05) - TAMPON) - Math.min(0, vn) * 9;
            F = kis(F, 0, 120);
            itki(a, cx, cy, cz, zm.nx * F * dt, zm.ny * F * dt, zm.nz * F * dt);
            nT++; Ntop += F; nx += zm.nx * (F + 0.1); ny += zm.ny * (F + 0.1); nz += zm.nz * (F + 0.1); zemOrt += zm.h;
            if (sik > SON) {     // süspansiyon dibe vurdu: teker yolun içine giremez
              const vn2 = (a.vx + a.wy * cz - a.wz * cy) * zm.nx + (a.vy + a.wz * cx - a.wx * cz) * zm.ny + (a.vz + a.wx * cy - a.wy * cx) * zm.nz;
              if (vn2 < 0) { const j = -vn2 * 1.02 / etkin(cx, cy, cz, zm.nx, zm.ny, zm.nz); itki(a, cx, cy, cz, zm.nx * j, zm.ny * j, zm.nz * j); }
              enSik = Math.max(enSik, sik - SON);
            }
            sertInis = Math.max(sertInis, -vn);
            if (i === 0 || !a.zemS || a.zemS.i < zm.i) a.zemS = zm;
          } else sik = 0;
        }
      }
      a.tek[i] = kis(sik > 0 ? sik - C0 : -C0, -0.1, 0.15);
    }
    if (enSik > 0) { a.y += Math.min(enSik, 0.5); my += Math.min(enSik, 0.5); }
    a.yerdeki = nT;
    const kontrol = a.sersem > 0 || a.bitti || dus ? 0 : 1;
    const hizY = Math.hypot(a.vx, a.vz), oto = a.bitti && !dus && !(a.sersem > 0) ? parkSur(a, d) : null;

    // ---- direksiyon yumuşatma ----
    let don = oto ? oto.don : kontrol ? (a.tersT > 0 ? -g.don : g.don) : 0;
    if (a.patlakT > 0 && kontrol) don += Math.sin(t * 9) * 0.28;
    { const f = don - a.direk, mk = (Math.abs(don) < Math.abs(a.direk) || don * a.direk < 0 ? 9 : 6.2) * dt; a.direk += kis(f, -mk, mk); }
    // ---- el freni: çekince arka tekerler kilitlenir, bırakınca lastikler yola azar azar yeniden tutunur ----
    const elCek = g.el && kontrol ? 1 : 0;
    if (elCek !== (a.elCek || 0)) { a.elCek = elCek; if (elCek) a.elYon = (a.hizI || 0) < -0.5 ? -1 : 1; ol.push({ tip: elCek ? 'elFreni' : 'elBirak' }); }
    a.el = kis((a.el || 0) + (elCek ? dt / EL.cek : -dt / EL.birak), 0, 1);

    a.kayiyor = 0; a.patinaj = 0;
    if (nT > 0) {
      // ---- yere basıyor: lastiklerin tutuşu ----
      const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
      let k = fx * nx + fy * ny + fz * nz, gx = fx - nx * k, gy = fy - ny * k, gz = fz - nz * k; const gl = Math.hypot(gx, gy, gz) || 1; gx /= gl; gy /= gl; gz /= gl;
      const yx = gy * nz - gz * ny, yy = gz * nx - gx * nz, yz = gx * ny - gy * nx;     // sağ
      const vf = a.vx * gx + a.vy * gy + a.vz * gz, vs = a.vx * yx + a.vy * yy + a.vz * yz;
      a.hizI = vf;
      const yuk = kis(Ntop / G, 0, 1.5), basma = nT >= 3 ? 1 : nT === 2 ? 0.8 : 0.45;
      const tut = 25 * Z.tutus * (0.32 + 0.68 * yuk) * basma * (a.bitti ? 1.4 : 1);
      // nitro: basılı tuttukça depo azalır, bırakınca kalanı sonraya kalır (el freni çekiliyken yanmaz, boşa gitmez)
      if (g.turbo && a.nitro > 0 && kontrol && !elCek) { if (!a.nitroYaniyor) ol.push({ tip: 'nitro' }); a.nitroYaniyor = true; a.nitro = Math.max(0, a.nitro - dt); a.turboT = Math.max(a.turboT, 0.12); }
      else a.nitroYaniyor = false;
      const azami = AZAMI_HIZ * Z.azami * (a.turboT > 0 ? 1.55 : 1) * (a.sinir || 1) * (a.patlakT > 0 ? 0.58 : 1);
      let gaz = kontrol ? g.gaz : 0;
      // atlama rampasında gaza basan araba karşıya yetişecek kadar hızlanır (rampa iticili)
      const rampada = a.zemS && a.zemS.s.rampa && vf > 2 && gaz > 0, rampaHiz = rampada ? (a.zemS.s.mini ? 14 : 18.5) : 0;
      let af;
      if (a.bitti) af = !oto ? -kis(vf * 6, -12, 12) : vf > oto.hiz ? -Math.min((vf - oto.hiz) * 8, Math.max(9, vf * vf / (2 * Math.max(0.8, oto.kal)))) : Math.min(7, (oto.hiz - vf) * 5);
      else if (rampada && vf < rampaHiz) af = 34;
      else if (a.turboT > 0 && gaz >= 0 && kontrol) af = vf < azami ? 29 : -(vf - azami) * 2.4;
      else if (gaz > 0) af = vf < -0.6 ? 24 : vf < azami ? 16.5 * gaz * Z.ivme * (1 - 0.55 * (Math.max(0, vf) / azami) ** 2) : -(vf - azami) * 2.4;
      else if (gaz < 0) af = vf > 0.6 ? -25 * Z.fren * -gaz : vf > -8.5 * Z.azami ? -11 * Z.ivme * -gaz : 0;
      else af = -kis(vf * 5, -(1.6 + Math.abs(vf) * 0.1), 1.6 + Math.abs(vf) * 0.1) * (Z.fren < 0.5 ? 0.15 : 1);
      if (Math.abs(vf) < 1 && gaz === 0 && Z.fren > 0.5) af = kis(-vf * 14 + G * gy, -9, 9);           // yokuşta geri kaymasın
      // yanal tutuş (kayma)
      let as = -vs * (Z.tutus < 0.5 ? 13 * Z.tutus * 1.6 : 13);
      if (Math.abs(as) > tut) as = Math.sign(as) * tut * 0.9;
      if (Z.ruzgar) as += 38 * (1 - (a.vx * Z.ruzgar[0] + a.vz * Z.ruzgar[1]) / 6) * (Z.ruzgar[0] * yx + Z.ruzgar[1] * yz);
      const boy = Math.sqrt(Math.max(0, tut * tut - as * as)), bs = Math.max(boy, tut * 0.42);
      if (af > bs) { if (af > bs * 1.25 && !rampada) a.patinaj = 1; af = bs; } else if (af < -bs) { if (Math.abs(vf) > 5) a.patinaj = -1; af = -bs; }
      if (af < -17 && vf > 7) a.patinaj = -1;                                                               // sert fren izi
      if (rampada && vf < rampaHiz) af = 34;
      const vm = Math.max(1, Math.abs(vf)), egri = Math.min(0.235, 1.14 * 25 * (0.55 + 0.45 * Z.tutus) / (vm * vm));
      let hedefR = a.direk * egri * vf, guc = (Z.tutus < 0.5 ? 1.6 + 9 * Z.tutus : 19) * basma;
      if (a.el > 0) {
        // Kilitli arka teker yana tutunamaz: hangi yöne kayıyorsa tam tersine sürter. Ön tekerler dönmeye devam eder ve
        // direksiyonun gösterdiği yana çeker; burun içeri girer, arka savrulur. Motor boşa alınır (debriyaj).
        const hz = Math.hypot(vf, vs), k = a.el, on = tut * EL.on, ark = tut * EL.arka, r = -(a.wx * nx + a.wy * ny + a.wz * nz);
        let fF, fS;
        if (hz < 0.9) { fF = kis(-vf * 14 + G * gy, -ark, ark); fS = kis(-vs * 13, -on - ark, on + ark); }      // durdu: kol çekiliyken yokuşta da kaymaz
        else {
          const aV = Math.atan2(vs + EL.kol * r, Math.abs(vf)), de = kis(a.direk * 0.52 * (vf < 0 ? -1 : 1), aV - 0.28, aV + 0.28), fr = gaz < 0 && vf > 0.6 ? -gaz : 0, Fo = on * (1 - 0.4 * fr) * kis((de - aV) / 0.2, -1, 1);   // ön lastik en iyi tuttuğu açıda çeker
          const as2 = vs - EL.kol * r, h2 = Math.hypot(vf, as2) || 1;
          fF = -Math.sin(de) * Fo * (vf < 0 ? -1 : 1) - vf / h2 * ark - on * 0.95 * fr; fS = Math.cos(de) * Fo - as2 / h2 * ark;      // fr: ayak freni de basılıysa ön tekerler de frenler
        }
        af += (fF - af) * k; as += (fS - as) * k;
        hedefR += (a.direk * a.elYon * EL.don * Math.min(1, hz / 7.5) - hedefR) * k; guc += (EL.guc * (0.3 + 0.7 * Math.min(1, Z.tutus)) * basma - guc) * k;
        if (elCek && hz > 1.2) a.patinaj = -1;
      }
      if (Math.abs(vs) > 1.9) a.kayiyor = Math.min(1, (Math.abs(vs) - 1.9) / 5);
      a.vx += (gx * af + yx * as) * dt; a.vy += (gy * af + yy * as) * dt; a.vz += (gz * af + yz * as) * dt;
      // kuvvetler yerden geldiği için gövde yatar / burun kaldırır
      { const h2 = ARAC.agY * 0.6, qx = gx * af * 0.8 + yx * as, qy = gy * af * 0.8 + yy * as, qz = gz * af * 0.8 + yz * as, rx = -nx * h2, ry = -ny * h2, rz = -nz * h2; tork(a, (ry * qz - rz * qy) * dt, (rz * qx - rx * qz) * dt, (rx * qy - ry * qx) * dt); }
      // dönme: direksiyon açısına göre hedef dönme hızı (hız arttıkça açı kısılır)
      if (a.savrulT > 0) guc *= Math.max(0.06, 1 - a.savrulT * 2.2);
      const r = -(a.wx * nx + a.wy * ny + a.wz * nz), dr = kis((hedefR - r) * 11, -guc, guc) * dt;
      a.wx -= nx * dr; a.wy -= ny * dr; a.wz -= nz * dr;
      // devrilmeye karşı hafif destek
      if (a.savrulT <= 0) tork(a, (uy * nz - uz * ny) * 5 * dt, (uz * nx - ux * nz) * 5 * dt, (ux * ny - uy * nx) * 5 * dt);
      a.sonY = zemOrt / nT;
    } else {
      // ---- havada: hafif hava direnci; tekerlerin üstüne düşmeye çalışır ----
      const s = 1 - 0.05 * dt; a.vx *= s; a.vz *= s;
      if (!dus) {
        if (Z.ruzgar) { a.vx += Z.ruzgar[0] * 14 * dt; a.vz += Z.ruzgar[1] * 14 * dt; }
        const tk = a.taklaT > 0 ? 0 : a.takla ? 16 : 13;
        if (tk && a.havaT > 0.05) {
          const zm = zemin(d, mx + a.vx * 0.25, mz + a.vz * 0.25, my, 0.5), hx = zm && my - zm.h < 7 ? zm.nx : 0, hy = zm && my - zm.h < 7 ? zm.ny : 1, hz = zm && my - zm.h < 7 ? zm.nz : 0;
          const cx = uy * hz - uz * hy, cy = uz * hx - ux * hz, cz = ux * hy - uy * hx, ku = uy * hy + ux * hx + uz * hz < 0 ? 1.6 : 1;
          const c = a.takla ? 4.6 : 4.2;
          a.wx += (cx * tk * ku - a.wx * c) * dt; a.wz += (cz * tk * ku - a.wz * c) * dt;
          let ay = -a.wy * 2.2;
          if (hizY > 6 && !a.takla) ay -= kis(aciFark(a.a, Math.atan2(a.vz, a.vx)), -0.6, 0.6) * 5;
          ay -= a.direk * 1.6; a.wy += (ay + cy * tk) * dt;
        } else { const s2 = 1 - 0.35 * dt; a.wx *= s2; a.wy *= s2; a.wz *= s2; }
      }
    }
    a.vy -= G * dt;
    // açısal hız sınırı
    { const w = Math.hypot(a.wx, a.wy, a.wz); if (w > 8.5) { const s = 8.5 / w; a.wx *= s; a.wy *= s; a.wz *= s; } }

    // ---- ilerlet ----
    mx += a.vx * dt; my += a.vy * dt; mz += a.vz * dt;
    { const q = a.q, x = q[0], y = q[1], z = q[2], w = q[3], hx = a.wx * dt / 2, hy = a.wy * dt / 2, hz = a.wz * dt / 2;
      q[0] = x + (hx * w + hy * z - hz * y); q[1] = y + (hy * w + hz * x - hx * z); q[2] = z + (hz * w + hx * y - hy * x); q[3] = w - (hx * x + hy * y + hz * z);
      const l = 1 / Math.hypot(q[0], q[1], q[2], q[3]); q[0] *= l; q[1] *= l; q[2] *= l; q[3] *= l; }
    kokBul(a);
    if (Math.abs(fy) < 0.97) a.a = Math.atan2(fz, fx);

    // ---- çarpışmalar ----
    let govde = 0;
    if (dus) { govde = yereCakil(a, d, ol); }
    else {
      govde = govdeZemin(a, d, ol, nT);
      duvarlar(a, d, N, ol);
      if (N.m.length) hareketliler(a, d, N, t, dt, ol);
      raylar(a, d, ol);
      if (N.y.length) rampaYan(a, N, ol);
    }

    // ---- havalanma, inme, düşme ----
    if (nT > 0 || govde) {
      if (a.havaT > 0.14 && nT > 0) { if (sertInis > 1.2) ol.push({ tip: 'indi', guc: +sertInis.toFixed(1) }); a.takla = false; }
      if (nT > 0) a.havaT = 0;
      a.havada = false;
      a.uctu = false;
    } else {
      a.havaT += dt;
      if (a.havaT > 0.06) { a.havada = true; if (!a.uctu) { a.uctu = true; if (a.vy > 1.2) ol.push({ tip: 'havalandi', yuk: a.vy }); } }
    }
    if (!dus) {
      if (!nT && !govde && (a.y < a.sonY - 6.5 || a.y < ZEMIN_Y - 12)) { a.dus = 1; a.dusT = 0; a.cakildi = false; ol.push({ tip: 'dustu' }); a.wx += (Math.random() - 0.5) * 2.5; a.wz += (Math.random() - 0.5) * 2.5; }
      // ters döndüyse ya da yan yattıysa: biraz bekleyip doğrul
      if (uy < 0.45 && (govde || nT) && Math.hypot(a.vx, a.vy, a.vz) < 5) a.tersYatT += dt; else a.tersYatT = Math.max(0, a.tersYatT - dt * 2);
      if (a.tersYatT > 0.55) { a.tersYatT = 0; toparBasla(a, d); ol.push({ tip: 'toparlan' }); }
      // tekerleri boşta, kımıldayamıyor (yol kenarına asılı kaldı / engelin üstüne çıktı): kurtar
      if ((nT < 3 || uy < 0.7) && hizY < 0.8 && Math.abs(a.vy) < 0.8 && !a.bitti && !(a.sersem > 0) && t > 0) a.takilT += dt; else a.takilT = 0;
      if (a.takilT > 2.2) { yenidenDog(a, d); ol.push({ tip: 'dogdu' }); return; }
    } else {
      a.dusT += dt;
      if ((a.cakildi && a.saat - a.cakildi > 0.95) || a.dusT > 3.6) { yenidenDog(a, d); ol.push({ tip: 'dogdu' }); return; }
    }
    // ---- ilerleme ve bitiş ----
    if (nT > 0 && !dus) {
      const i = ilerlemeBul(d, a.x, a.y, a.z, a.ci, 30);
      if (i >= 0) {
        a.ci = i;
        if (i > a.enIleri) {
          // uzun uçuşlar sayılır; alttaki yola atlayıp turun yarısını kesmek sayılmaz
          const p = d.cizgi[i], q = d.cizgi[a.enIleri], ds = p.s - q.s;
          if (ds < 45 || ds < Math.hypot(p.x - q.x, p.z - q.z) * 1.5 + 12) { a.enIleri = i; a.kestT = 0; }
          else if ((a.kestT = (a.kestT || 0) + dt) > 1.1) { a.kestT = 0; yenidenDog(a, d); ol.push({ tip: 'dogdu', kestirme: true }); return; }
        } else a.kestT = 0;
      }
      if (!a.bitti && a.ci >= d.bitisI && a.enIleri >= d.bitisI - 30) { a.bitti = true; a.bittiT = 0; a.park = (d.arabalar || []).filter(b => b !== a && b.bitti).length; ol.push({ tip: 'bitis' }); }
    }
  }
  // ağırlık merkezinden aracın kök noktasını (altındaki yol noktası) bul
  function kokBul(a) {
    const tmx = mx, tmy = my, tmz = mz;
    a.x = a.y = a.z = 0; eksen(a);     // eksenler yenilendi; mx.. = kökten merkeze fark
    a.x = tmx - mx; a.y = tmy - my; a.z = tmz - mz; mx = tmx; my = tmy; mz = tmz;
  }
  function kaydir(a, x, y, z) { a.x += x; a.y += y; a.z += z; mx += x; my += y; mz += z; }

  // Gövdenin yola değmesi (dibe vurma, yan yatma, takla)
  function govdeZemin(a, d, ol, nT) {
    if (nT === 4 && uy > 0.93 && !(a.havaT > 0) && Math.max(a.tek[0], a.tek[1], a.tek[2], a.tek[3]) < 0.1) return 0;
    let say = 0, kal = 0;
    const bak = p => {
      const bx = p[0] - ARAC.agX, by = p[1] - ARAC.agY, bz = p[2];
      const rx = fx * bx + ux * by + sx * bz, ry = fy * bx + uy * by + sy * bz, rz = fz * bx + uz * by + sz * bz;
      const zm = zemin(d, mx + rx, mz + rz, my + ry, 0);
      if (!zm || my < zm.h - 0.15) return;
      const der = (zm.h - my - ry) * zm.ny; if (der <= 0) return;
      say++; kal = Math.max(kal, der);
      const cx = rx, cy = ry, cz = rz, vx = a.vx + a.wy * cz - a.wz * cy, vy = a.vy + a.wz * cx - a.wx * cz, vz = a.vz + a.wx * cy - a.wy * cx, vn = vx * zm.nx + vy * zm.ny + vz * zm.nz;
      if (vn >= 0) return;
      const j = -vn * (vn < -3 ? 1.28 : 1.05) / etkin(cx, cy, cz, zm.nx, zm.ny, zm.nz);
      const tx = vx - vn * zm.nx, ty = vy - vn * zm.ny, tz = vz - vn * zm.nz, vt = Math.hypot(tx, ty, tz);
      itki(a, cx, cy, cz, zm.nx * j, zm.ny * j, zm.nz * j);
      if (vt > 0.05) { const jt = Math.min(0.42 * j, vt / etkin(cx, cy, cz, tx / vt, ty / vt, tz / vt)); itki(a, cx, cy, cz, -tx / vt * jt, -ty / vt * jt, -tz / vt * jt); }
      if (vn < -3.4 && a.saat - a.sonCarp > 0.1) { a.sonCarp = a.saat; carpmaOlayi(a, ol, -vn * 0.8, mx + rx, my + ry, mz + rz, zm.nx, zm.ny, zm.nz, 'yer'); }
      else if (vt > 2.5 && a.saat - a.sonSurt > 0.045) { a.sonSurt = a.saat; ol.push({ tip: 'surtun', x: mx + rx, y: zm.h, z: mz + rz, guc: vt, ne: 'yer', nx: 0, nz: 0 }); }
    };
    if (uy > -0.2 || nT) ALT.forEach(bak);
    if (uy < 0.86) UST.forEach(bak);
    if (kal > 0.004) kaydir(a, 0, Math.min(kal, 0.35) * 0.8, 0);
    return say;
  }
  // Yoldan düştü: vadiye çakılma
  function yereCakil(a, d, ol) {
    const su = d.ortam === 'vadi';
    if (my > 6 + Math.max(yerY(d, mx, mz), su ? SU_Y : -99)) return 0;
    let say = 0, kal = 0;
    for (const L of [ALT, UST]) for (const p of L) {
      const bx = p[0] - ARAC.agX, by = p[1] - ARAC.agY, bz = p[2], rx = fx * bx + ux * by + sx * bz, ry = fy * bx + uy * by + sy * bz, rz = fz * bx + uz * by + sz * bz;
      const yh = yerY(d, mx + rx, mz + rz), h = su ? Math.max(yh, SU_Y - 0.4) : yh, der = h - my - ry; if (der <= 0) continue;
      say++; kal = Math.max(kal, der);
      const vx = a.vx + a.wy * rz - a.wz * ry, vy = a.vy + a.wz * rx - a.wx * rz, vz = a.vz + a.wx * ry - a.wy * rx; if (vy >= 0) continue;
      if (!a.cakildi) { a.cakildi = a.saat; const suda = su && yh < SU_Y - 0.3; ol.push({ tip: 'cakildi', x: mx, y: Math.max(yh, su ? SU_Y : -99), z: mz, guc: -vy, su: suda }); carpmaOlayi(a, ol, Math.min(26, -vy), mx + rx, my + ry, mz + rz, 0, 1, 0, 'toprak'); }
      const j = -vy * 1.22 / etkin(rx, ry, rz, 0, 1, 0), vt = Math.hypot(vx, vz); itki(a, rx, ry, rz, 0, j, 0);
      if (vt > 0.05) { const jt = Math.min(0.7 * j, vt / etkin(rx, ry, rz, vx / vt, 0, vz / vt)); itki(a, rx, ry, rz, -vx / vt * jt, 0, -vz / vt * jt); }
    }
    if (kal > 0) kaydir(a, 0, Math.min(kal, 0.6), 0);
    return say;
  }
  const altUst = () => { const e = Math.abs(fy) * 1.98 + Math.abs(uy) * 0.6 + Math.abs(sy) * 0.85, o = my + uy * 0.31; return [o - e, o + e]; };
  function duvarlar(a, d, N, ol) {
    if (!N.e.length) return;
    let au = null;
    for (const e of N.e) {
      const dx = a.x - e.cx, dz = a.z - e.cz, r = Math.hypot(e.hu, e.hv) + 2.25;
      if (dx * dx + dz * dz > r * r) continue;
      au ||= altUst();
      if (au[0] > e.y0 + e.ust || au[1] < e.y0 - 0.2) continue;
      kutuyaCarp(a, ol, e.cx, e.cz, e.r, e.hu, e.hv, e.y0 + e.ust, au, { e: e.ne === 'lastik' ? 0.24 : e.alcak ? 0.12 : 0.18, mu: e.alcak ? 0.2 : e.ne === 'lastik' ? 0.55 : 0.4, ne: e.ne });
    }
  }
  function kutuyaCarp(a, ol, cx, cz, r, hu, hv, ust, au, o) {
    const c = kutuKutu(a.x, a.z, a.a, HL, HW, cx, cz, r, hu, hv); if (!c) return 0;
    const dikey = ust - au[0];
    if (dikey < 0.42 && dikey < c.der * 1.3 && a.vy <= 1) {      // üstüne kondu
      kaydir(a, 0, dikey * 0.7, 0); if (a.vy < 0) a.vy *= -0.1; a.vx *= 0.985; a.vz *= 0.985; a.sonY = Math.max(a.sonY, ust - 1); return 0;
    }
    kaydir(a, c.nx * c.der, 0, c.nz * c.der);
    return temas(a, ol, c.px, kis((au[0] + Math.min(au[1], ust)) / 2, my - 0.3, my - 0.16), c.pz, c.nx, 0, c.nz, o);
  }
  // Yol kenarı çelik korkulukları: köşeler rayın dışına çıkamaz (tek yönlü, pürüzsüz)
  const RAY_O = { e: 0.12, mu: 0.16, ne: 'ray' };
  function raylar(a, d, ol) {
    const C = d.cizgi, ray = d.yol.ray, m = zemin(d, mx, mz, my + 0.4, 1.2);
    if (!m || m.i < 0 || Math.abs(m.v) < m.w / 2 - 2.5 || Math.abs(m.v) > m.w / 2 + 0.35) return;
    let enD = 0, enP = null;
    for (const [bx, bz] of CEVRE) {
      const px = a.x + fx * bx + sx * bz + ux * 0.45, py = a.y + fy * bx + sy * bz + uy * 0.45, pz = a.z + fz * bx + sz * bz + uz * 0.45;
      const zm = zemin(d, px, pz, py + 0.6, 1.4); if (!zm || zm.i < 0) continue;
      const yan = zm.v < 0 ? 1 : 2; if (!(ray[zm.i] & yan)) continue;
      const der = Math.abs(zm.v) - (zm.w / 2 + 0.02); if (der <= 0 || der > 1.3) continue;
      if (py - 0.35 > zm.h + 0.78 || py + 0.5 < zm.h + 0.3) continue;
      const g = zm.v < 0 ? 1 : -1, nx = -zm.fz * g, nz = zm.fx * g;
      if (der > enD) { enD = der; enP = [nx, nz]; }
      temas(a, ol, px, my - 0.05, pz, nx, 0, nz, RAY_O);
    }
    if (enP) kaydir(a, enP[0] * enD, 0, enP[1] * enD);
  }
  // Mini rampaya arkasından ya da yandan gelen araba çarpar (üstüne ışınlanmaz)
  function rampaYan(a, N, ol) {
    for (const s of N.y) {
      const [u, v] = yerel(s.cx, s.cz, s.r, mx, mz);
      if (Math.abs(u) < s.hu && Math.abs(v) < s.hv || a.y > s.h1 - 0.25 || a.y < s.h0 - 1) continue;
      if (u < -s.hu * 0.2 && Math.abs(v) < s.hv + 0.3) continue;       // önden geliyor: tırmanacak
      const c = kutuKutu(a.x, a.z, a.a, HL, HW, s.cx + Math.cos(s.r) * s.hu * 0.45, s.cz + Math.sin(s.r) * s.hu * 0.45, s.r, s.hu * 0.55, s.hv); if (!c) continue;
      kaydir(a, c.nx * c.der, 0, c.nz * c.der); temas(a, ol, c.px, my - 0.1, c.pz, c.nx, 0, c.nz, { e: 0.15, mu: 0.4, ne: 'celik' });
    }
  }

  // ---------- Hareketli tuzaklar ----------
  function hareketliler(a, d, N, t, dt, ol) {
    if (a.koruT > 0) return;
    for (const m of N.m) {
      if (a.y > m.y0 + 7 || a.y < m.y0 - 2) continue;
      const au = altUst(), hd = hareketliDurum(m, t);
      if (m.tip === 'pervane') {
        const o = OLCU.pervane;
        if (au[0] > m.y0 + o.y1 || au[1] < m.y0 + o.y0) continue;
        const c = kutuKutu(a.x, a.z, a.a, HL, HW, m.cx, m.cz, hd.aci, o.kol, o.kalin); if (!c) continue;
        if (kalkanYer(a, ol)) return;
        kaydir(a, c.nx * c.der, 0, c.nz * c.der);
        const w = m.yon * o.hiz * 1.9, vx = -(c.pz - m.cz) * w, vz = (c.px - m.cx) * w;
        const it = vx * c.nx + vz * c.nz;        // kol arabaya doğru mu geliyor?
        const g = temas(a, ol, c.px, my - 0.2, c.pz, c.nx, 0, c.nz, { e: 0.35, mu: 0.3, vx, vz, enAz: it > 0.5 ? 5.5 : 0, ne: 'celik', tip: 'vurdu' });
        if (g > 1.5) { a.vy = Math.max(a.vy, Math.min(3.4, 1.2 + g * 0.16)); a.savrulT = Math.max(a.savrulT, 0.45); a.sersem = Math.max(a.sersem, 0.25); }
      } else if (m.tip === 'cekic') {
        // gülle (küre) ile arabanın kutusu
        const o = OLCU.cekic, dx = hd.x - a.x, dy = hd.y - a.y, dz = hd.z - a.z;
        const lx = dx * fx + dy * fy + dz * fz, ly = dx * ux + dy * uy + dz * uz, lz = dx * sx + dy * sy + dz * sz;
        const qx = kis(lx, -HL, HL), qy = kis(ly, 0.18, 1.4), qz = kis(lz, -HW, HW), ex = lx - qx, ey = ly - qy, ez = lz - qz, dd = Math.hypot(ex, ey, ez);
        if (dd >= o.r) continue;
        if (kalkanYer(a, ol)) return;
        const vv = o.genlik * o.hiz * hd.hiz, wx = -Math.sin(m.r) * vv, wz = Math.cos(m.r) * vv;
        let nx, ny, nz;
        if (dd > 1e-3) { nx = -(ex * fx + ey * ux + ez * sx) / dd; ny = -(ex * fy + ey * uy + ez * sy) / dd; nz = -(ex * fz + ey * uz + ez * sz) / dd; }
        else { const l = Math.hypot(wx, wz) || 1; nx = wx / l; ny = 0; nz = wz / l; }
        ny = Math.max(-0.1, ny * 0.4); { const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l; }
        kaydir(a, nx * (o.r - dd), Math.max(0, ny) * (o.r - dd), nz * (o.r - dd));
        const px = a.x + fx * qx + ux * qy + sx * qz, py = a.y + fy * qx + uy * qy + sy * qz, pz = a.z + fz * qx + uz * qy + sz * qz;
        const g = temas(a, ol, px, py, pz, nx, ny, nz, { e: 0.55, mu: 0.25, vx: wx * 1.35, vz: wz * 1.35, enAz: Math.abs(vv) > 2 && wx * nx + wz * nz > 0 ? 9 : 0, ne: 'gulle', tip: 'vurdu' });
        if (g > 3) { a.vy = Math.max(a.vy, 3.6 + Math.min(3, g * 0.14)); a.savrulT = 0.7; a.taklaT = 0.55; a.takla = true; a.sersem = Math.max(a.sersem, 0.5); }
      } else if (m.tip === 'blok') {
        const o = OLCU.blok; if (au[0] > m.y0 + o.ust) continue;
        const vv = o.genlik * o.hiz * hd.hiz, vx = Math.cos(m.r) * vv, vz = Math.sin(m.r) * vv;
        const c0 = a.kalkan > 0 && kutuKutu(a.x, a.z, a.a, HL, HW, hd.x, hd.z, m.r, o.hu, o.hv); if (c0) { kalkanYer(a, ol); return; }
        kutuyaCarp(a, ol, hd.x, hd.z, m.r, o.hu, o.hv, m.y0 + o.ust, au, { e: 0.2, mu: 0.35, vx: vx * 1.25, vz: vz * 1.25, ne: 'celik' });
      } else if (m.tip === 'pres') {
        const o = OLCU.pres, alt = m.y0 + hd.h;
        if (au[1] < alt + 0.03 || au[0] > alt + 1.4) continue;
        const c = kutuKutu(a.x, a.z, a.a, HL * 0.96, HW * 0.9, m.cx, m.cz, m.r, o.hu, o.hv); if (!c) continue;
        const [u] = yerel(m.cx, m.cz, m.r, mx, mz), altinda = Math.abs(u) < o.hu + 0.35, iniyor = hd.f > 0.53 && hd.f < 0.68;
        if (altinda && (iniyor || a.presT > t)) {
          if (!(a.presT > t)) {
            if (kalkanYer(a, ol)) { a.koruT = 1.6; return; }
            a.presT = t + (0.8 - Math.min(0.62, hd.f)) * o.sure + 0.12; a.ezik = 1;
            carpmaOlayi(a, ol, 17, mx, a.y + 1.4, mz, 0, -1, 0, 'pres', 'ezildi');
          }
          // pres kafasının altında sıkıştı: kımıldayamaz
          a.sersem = Math.max(a.sersem, 0.1); const s = Math.exp(-14 * dt); a.vx *= s; a.vz *= s; a.wx *= s; a.wy *= s; a.wz *= s; if (a.vy > 0) a.vy = 0;
        } else if (!(a.presT > t)) {
          kaydir(a, c.nx * c.der, 0, c.nz * c.der);
          const g = temas(a, ol, c.px, my + 0.15, c.pz, c.nx, 0, c.nz, { e: 0.25, mu: 0.4, enAz: iniyor ? 8 : 0, ne: 'celik', tip: iniyor ? 'ezildi' : undefined });
          if (iniyor && g > 0) { const [px] = [c.px - mx], pz = c.pz - mz; tork(a, pz * 4, 0, -px * 4); a.savrulT = 0.6; }
        }
      }
    }
  }

  // ---------- Yerdeki tuzaklar ----------
  const altimda = (a, x, z, pay) => { const dx = x - a.x, dz = z - a.z, c = Math.cos(a.a), s = Math.sin(a.a); return Math.abs(dx * c + dz * s) < HL + pay && Math.abs(-dx * s + dz * c) < HW + pay; };
  function alanlar(a, d, N, t, dt, ol) {
    if (a.yakala) {     // ayı kapanı tuttu
      a.sersem = Math.max(a.sersem, 0.05); a.yakala.sure -= dt;
      const s = Math.exp(-16 * dt); a.vx *= s; a.vz *= s; a.wy *= s;
      if (a.yakala.sure <= 0) a.yakala = null;
      return false;
    }
    const yerde = a.yerdeki > 0;
    for (const al of N.al) {
      if (a.y > al.y + 1.6 || a.y < al.y - 1.6) continue;
      if (al.tip === 'ruzgar') {
        const [u, v] = yerel(al.x, al.z, al.r, a.x, a.z); if (Math.abs(u) > al.hu || Math.abs(v) > al.hv + 1) continue;
        Z.ruzgar = [-Math.sin(al.r), Math.cos(al.r)];
        if (!a.ruzgarT || t - a.ruzgarT > 1) ol.push({ tip: 'ruzgar' });
        a.ruzgarT = t; continue;
      }
      if (!yerde || Math.abs(a.y - al.y) > 1.1) continue;
      if (al.tip === 'mayin') {
        if ((d.mayinKapali.get(al.pid) ?? -1) > t || !altimda(a, al.x, al.z, 0.12)) continue;
        d.mayinKapali.set(al.pid, t + 4);
        ol.push({ tip: 'mayin', pid: al.pid, x: al.x, y: al.y, z: al.z });
        if (a.kalkan > 0) { kalkanYer(a, ol); a.vy = 3; continue; }
        // patlama arabanın altından, mayının olduğu yerden iter: araba ona göre takla atar
        const rx = kis(al.x - mx, -1.6, 1.6), rz = kis(al.z - mz, -1.6, 1.6);
        a.vx *= 0.45; a.vz *= 0.45;
        itki(a, rx, -0.4, rz, -rx * 1.6 + (Math.random() - 0.5) * 2, 8.6, -rz * 1.6 + (Math.random() - 0.5) * 2, 0.42);
        a.sersem = 0.6; a.savrulT = 0.7; a.taklaT = 0.75; a.takla = true;
        carpmaOlayi(a, ol, 15, al.x, al.y + 0.2, al.z, 0, 1, 0, 'mayin', 'patladi');
        continue;
      }
      let icinde;
      if (al.hu) { const [u, v] = yerel(al.x, al.z, al.r, a.x, a.z); icinde = Math.abs(u) <= al.hu + (al.tip === 'civi' ? 1.5 : 0) && Math.abs(v) <= al.hv + (al.tip === 'civi' ? 0.7 : 0); }
      else icinde = Math.hypot(a.x - al.x, a.z - al.z) < al.yr + (al.tip === 'kapan' ? 0.9 : al.tip === 'yay' || al.tip === 'ters' ? 0.5 : 0.25);
      if (!icinde) continue;
      switch (al.tip) {
        case 'yag': Z.tutus = Math.min(Z.tutus, 0.12); Z.ivme = Math.min(Z.ivme, 0.5); Z.fren = Math.min(Z.fren, 0.35); a.yerde = 'yag'; break;
        case 'buz': Z.tutus = Math.min(Z.tutus, 0.05); Z.ivme = Math.min(Z.ivme, 0.4); Z.fren = Math.min(Z.fren, 0.1); a.yerde = 'buz'; break;
        case 'bal': Z.azami = Math.min(Z.azami, 0.34); Z.ivme = Math.min(Z.ivme, 0.65); a.yerde = 'bal'; { const s = Math.exp(-1.6 * dt); if (Math.hypot(a.vx, a.vz) > 7) { a.vx *= s; a.vz *= s; } } break;
        case 'turbo': if (a.turboT < 0.5) ol.push({ tip: 'turbo' }); a.turboT = Math.max(a.turboT, 0.9); break;
        case 'yay':
          if (a.yayT > t) break; a.yayT = t + 0.6;
          a.vy = 8.4; a.vx *= 0.82; a.vz *= 0.82; a.wx *= 0.3; a.wz *= 0.3; a.havada = true; a.havaT = 0.07; a.uctu = true; kaydir(a, 0, 0.25, 0); ol.push({ tip: 'yay', x: al.x, y: al.y, z: al.z }); break;
        case 'kapan': {
          if ((d.mayinKapali.get(al.pid) ?? -1) > t || (a.kapanT ?? -99) > t) break;
          d.mayinKapali.set(al.pid, t + 4);
          a.kapanT = t + 6;   // kurtulana kadar aynı arabayı tekrar yakalamasın
          const yakalandi = !kalkanYer(a, ol);
          ol.push({ tip: 'kapan', pid: al.pid, x: al.x, y: al.y, z: al.z, yakalandi });
          if (yakalandi) {
            const h = Math.hypot(a.vx, a.vz); tork(a, sx * -h * 0.16, sy * -h * 0.16, sz * -h * 0.16);      // aniden durunca burnu çöker
            carpmaOlayi(a, ol, 6, al.x, al.y + 0.3, al.z, -fx, 0, -fz, 'kapan', 'isirildi');
            a.vx *= 0.12; a.vz *= 0.12; a.yakala = { sure: 1.5 }; a.sersem = 1.5;
          }
          break;
        }
        case 'civi': if (!(a.patlakT > 0) && !(a.koruT > 0) && !kalkanYer(a, ol)) { a.patlakT = 4; ol.push({ tip: 'patlak' }); } break;
        case 'ters': if (!(a.tersT > 0) && !(a.koruT > 0) && !kalkanYer(a, ol)) { a.tersT = 3; ol.push({ tip: 'ters' }); } break;
        case 'ufo':
          if (a.ufoT > 0 || a.koruT > 0 || (a.ufoGordu || []).includes(al.pid)) break;
          a.ufoT = 3; (a.ufoGordu ||= []).push(al.pid);   // her UFO bir arabayı yarışta bir kez kapar (sonsuz döngü olmasın)
          if (kalkanYer(a, ol)) break;
          a.ufoKal = { t: 0, x: al.x, y: al.y, z: al.z, y0: a.y, x0: a.x, z0: a.z, a0: a.a };
          ol.push({ tip: 'ufoKaldir', x: al.x, y: al.y, z: al.z, pid: al.pid });
          return true;
      }
    }
    return false;
  }
  // UFO ışını arabayı yukarı çeker, sonra geride bir yere bırakır
  function ufoTasi(a, d, dt, ol) {
    const u = a.ufoKal; u.t += dt; const k = Math.min(1, u.t / 1.05), e = k * k * (3 - 2 * k);
    a.vx = a.vy = a.vz = a.wx = a.wz = 0; a.wy = 0; a.havada = true; a.havaT = 1; a.yerdeki = 0;
    a.a = u.a0 + e * 3.4; a.q = yawQ(a.a); { const y = Math.sin(u.t * 7) * 0.12 * k; a.q = carpQ(a.q, [Math.sin(y / 2), 0, 0, Math.cos(y / 2)]); }
    a.x = u.x0 + (u.x - u.x0) * e; a.z = u.z0 + (u.z - u.z0) * e; a.y = u.y0 + e * (OLCU.ufo.y - 2.6);
    if (k < 1) return;
    a.ufoKal = null;
    const C = d.cizgi, i = Math.max(2, guvenliGeri(d, Math.max(3, a.ci - 25))), P = C[i];   // deliğe/tuzağa bırakmasın
    ol.push({ tip: 'ufo', x0: a.x, y0: a.y, z0: a.z });
    koyAraba(a, P.x, P.y + 2.6, P.z, P.a); a.havada = true; a.ci = i; a.sonY = P.y;
  }
  const carpQ = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
  // Ters dönen araba: yarım saniyede yuvarlanıp tekerlerinin üstüne oturur
  function toparBasla(a, d) {
    let zm = zemin(d, mx, mz, my + 0.6, -0.8), x = a.x, z = a.z;
    if (!zm) zm = zemin(d, mx, mz, my + 0.6, 0.6);
    let y = zm ? zm.h : a.y;
    if (zm && zm.i >= 0 && Math.abs(zm.v) > zm.w / 2 - 1.3) {      // kenarda yatıyorsa yola doğru çek
      const f = Math.abs(zm.v) - (zm.w / 2 - 1.3), g = Math.sign(zm.v); x = mx + zm.fz * g * f; z = mz - zm.fx * g * f;
    } else { x = mx; z = mz; }
    const aci = Math.abs(fy) > 0.9 ? a.a : Math.atan2(fz, fx);
    a.topar = { t: 0, q0: a.q.slice(), q1: yawQ(aci), x0: a.x, y0: a.y, z0: a.z, x1: x, y1: y + 0.06, z1: z, aci };
  }
  function toparla(a, d, dt, ol) {
    const o = a.topar; o.t += dt / 0.55; const k = Math.min(1, o.t), e = k * k * (3 - 2 * k), y = Math.sin(k * PI) * 1.05;
    let nk = o.q0[0] * o.q1[0] + o.q0[1] * o.q1[1] + o.q0[2] * o.q1[2] + o.q0[3] * o.q1[3], g = nk < 0 ? -1 : 1; nk = Math.abs(nk);
    let s0, s1; if (nk > 0.9995) { s0 = 1 - e; s1 = e; } else { const th = Math.acos(nk), sn = Math.sin(th); s0 = Math.sin((1 - e) * th) / sn; s1 = Math.sin(e * th) / sn; }
    a.q = o.q0.map((q, i) => q * s0 + o.q1[i] * s1 * g); const l = Math.hypot(...a.q); a.q = a.q.map(q => q / l);
    // gövdenin ortası yay çizsin (kök noktası taklada döner)
    const cx0 = 0.6; eksen(a); const ox = ux * cx0, oy = uy * cx0, oz = uz * cx0;
    if (!o.m0) { const q = a.q; a.q = o.q0; eksen(a); o.m0 = [o.x0 + ux * cx0, o.y0 + uy * cx0, o.z0 + uz * cx0]; a.q = q; eksen(a); }
    a.x = o.m0[0] + (o.x1 - o.m0[0]) * e - ox; a.y = o.m0[1] + (o.y1 + cx0 - o.m0[1]) * e + y * 0.6 - oy; a.z = o.m0[2] + (o.z1 - o.m0[2]) * e - oz;
    a.vx = a.vy = a.vz = a.wx = a.wy = a.wz = 0; a.a = o.aci; a.havada = k < 1; a.yerdeki = 0;
    if (k >= 1) { koyAraba(a, o.x1, o.y1, o.z1, o.aci); a.topar = null; a.sonY = o.y1; a.havaT = 0; a.takla = false; }
  }

  // İki arabanın çarpışması: sadece a değişir (b'yi kendi sahibi hesaplar); momentum yarı yarıya paylaşılır
  function arabaCarp(a, b, ol) {
    if (a.dus > 0 || b.dus > 0 || a.bitti || b.bitti || a.hayalet || b.hayalet || a.topar || a.ufoKal || Math.abs(a.y - b.y) > 1.35) return;
    const dx = a.x - b.x, dz = a.z - b.z; if (dx * dx + dz * dz > 19.5) return;
    const c = kutuKutu(a.x, a.z, a.a, HL, HW, b.x, b.z, b.a, HL, HW); if (!c) return;
    eksen(a);
    if (a.y - b.y > 0.75) { kaydir(a, c.nx * c.der * 0.3, 0.05, c.nz * c.der * 0.3); if (a.vy < 0) a.vy *= -0.2; return; }      // üstüne düştü: yana kayar
    kaydir(a, c.nx * c.der * 0.52, 0, c.nz * c.der * 0.52);
    const rx = c.px - mx, rz = c.pz - mz, ry = -0.05;
    let vx = a.vx + a.wy * rz - (b.vx || 0), vz = a.vz - a.wy * rx - (b.vz || 0); const vn = vx * c.nx + vz * c.nz;
    if (vn >= 0) return;
    const j = -1.28 * vn / (2 * etkin(rx, ry, rz, c.nx, 0, c.nz)); vx -= vn * c.nx; vz -= vn * c.nz;
    itki(a, rx, ry, rz, c.nx * j, 0, c.nz * j);
    const vt = Math.hypot(vx, vz); if (vt > 0.1) { const jt = Math.min(0.25 * j, vt / 2); itki(a, rx, ry, rz, -vx / vt * jt, 0, -vz / vt * jt); }
    a.savrulT = Math.max(a.savrulT, kis((-vn - 2) / 24, 0, 0.5));
    if (ol) {
      if (vn < -2.8 && a.saat - a.sonCarp > 0.12) { a.sonCarp = a.saat; carpmaOlayi(a, ol, -vn * 0.75, c.px, my, c.pz, c.nx, 0, c.nz, 'araba'); }
      else if (vt > 3 && a.saat - a.sonSurt > 0.05) { a.sonSurt = a.saat; ol.push({ tip: 'surtun', x: c.px, y: my, z: c.pz, guc: vt, ne: 'araba', nx: c.nx, nz: c.nz }); }
    }
  }

  // Başlangıç dizilişi: ikişer ikişer. En arkadakinin kamerası da lastik duvarının önünde kalır
  function baslangicYeri(d, i) {
    const sat = Math.floor(i / 2), yan = i % 2 ? 2.4 : -2.4;
    return { x: BASLA_I * ADIM - 4.3 - sat * 5.4 - (i % 2 ? 0.9 : 0), y: 0, z: yan, a: 0 };
  }

  // ---------- Tuzak yerleştirme kuralları ----------
  const SERT = ['duvar', 'blok', 'pervane', 'cekic', 'pres', 'rampa'];      // arabanın çarptığı / etrafından dolaştığı tuzaklar
  function yerlestirmeHatasi(d, tur, x, y, z, r) {
    const T = TURLER[tur];
    if (!T || T.kisisel) return 'Bu parça haritaya konmaz';
    if (tur === 'silgi') return silgiHedefi(d, x, y, z) ? null : 'Sökülecek tuzak yok';
    if (tur === 'bomba') return null;
    const zm = zemin(d, x, z, y + 0.5, 0);
    if (!zm || Math.abs(zm.h - y) > 1.2) return 'Yolun üstüne koymalısın';
    if (zm.s.rampa) return 'Rampanın üstüne konmaz';
    const i = ilerlemeBul(d, x, zm.h, z);
    if (i < 0) return 'Yolun üstüne koymalısın';
    // atlama rampasının hemen önünde yavaşlatan tuzak olursa kimse karşıya atlayamaz
    if (['yag', 'bal', 'buz', 'civi', 'kapan', 'duvar', 'blok', 'pervane', 'cekic', 'pres', 'ruzgar', 'rampa', 'ufo', 'mayin', 'ters', 'yay'].includes(tur))
      for (let j = Math.max(0, i - 4); j < Math.min(d.cizgi.length, i + 14); j++) if (d.cizgi[j].rampa || d.cizgi[j].bosluk) return 'Atlama rampasının önüne konmaz';
    const capraz = (q, r2, P) => q === 'duvar' || q === 'blok' || (q === 'korkuluk' && Math.abs(Math.sin(r2 - P.a)) > 0.4);     // yola enine duran korkuluk da bariyer sayılır
    const kapar = capraz(tur, r, d.cizgi[i]);
    if (tur !== 'turbo' && (tur !== 'korkuluk' || kapar)) for (let j = Math.max(0, i - (kapar || SERT.includes(tur) ? 13 : 8)); j < i; j++) if (d.cizgi[j].bosluk) return 'Atlayanların indiği yere konmaz';
    if (i < BAS_UZ + 2) return 'Başlangıca çok yakın';
    if (i > d.bitisI - 6) return 'Bitişe çok yakın';
    if (['pervane', 'cekic', 'pres', 'ruzgar', 'blok', 'duvar', 'buz', 'rampa'].includes(tur))
      for (let j = Math.max(0, i - 4); j < Math.min(d.cizgi.length, i + (tur === 'ruzgar' ? 10 : 5)); j++) if (d.cizgi[j].w < 8.5) return 'Yol burada çok dar';
    // deliğin iki yanı tek araba genişliğinde: hemen önüne ya da arkasına yolu daraltan tuzak konursa kimse geçemez
    if (kapar || SERT.includes(tur) || tur === 'ruzgar' || tur === 'buz') if (d.yol.delikler.some(k => Math.abs(k.y - zm.h) < 3 && Math.hypot(k.cx - x, k.cz - z) < k.hu + 8.5)) return 'Deliğe çok yakın, geçiş kapanır';
    if (tur === 'duvar' || tur === 'korkuluk') {
      // virajda düz bariyer yolu daha çok kapatır: bariyerin boyunca birkaç noktada geçiş payına bak
      const { hu, hv } = OLCU[tur];
      for (let j = Math.max(0, i - 4); j <= Math.min(d.cizgi.length - 1, i + 4); j++) {
        const P = d.cizgi[j];
        if (Math.abs(P.y - zm.h) > 2.2) continue;
        const ileri = (x - P.x) * Math.cos(P.a) + (z - P.z) * Math.sin(P.a);
        if (Math.abs(ileri) > hu + 1) continue;
        const [lo, hi] = yanAralik(x, z, r, hu, hv, P);
        if (hi < -P.w / 2 || lo > P.w / 2) continue;
        if (Math.max(lo + P.w / 2, P.w / 2 - hi) < 3.6) return 'Yanında araba geçecek yer kalmalı';
      }
    }
    for (const p of d.parcalar) {
      const dd = Math.hypot(p.x - x, p.z - z), dy = Math.abs((p.y || 0) - zm.h);
      if (dy < 3 && dd < 3.9) return 'Başka bir tuzağın üstüne denk geliyor';
      if (dy < 3 && dd < 10 && ((tur === 'ruzgar' && p.tur === 'buz') || (tur === 'buz' && p.tur === 'ruzgar'))) return 'Rüzgârın önünde buz olmaz, kimse tutunamaz';
      const pk = dy < 3 && dd < 16 && capraz(p.tur, p.r, d.cizgi[Math.max(0, ilerlemeBul(d, p.x, p.y || 0, p.z))]);
      if (dy < 3 && dd < 13 && kapar && pk) return 'Yolu tamamen kapatamazsın';
      if (dy < 3 && dd < 8.5 && (kapar || SERT.includes(tur)) && (pk || SERT.includes(p.tur))) return 'Öteki engele çok yakın, arada araba geçecek yer kalsın';
    }
    return null;
  }
  // Döndürülmüş kutunun, yol orta çizgisine göre yan aralığı [en sol, en sağ]
  function yanAralik(x, z, r, hu, hv, P) {
    const yanlar = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([su, sv]) => { const [kx, kz] = dunyaya(x, z, r, su * hu, sv * hv); return (kx - P.x) * -Math.sin(P.a) + (kz - P.z) * Math.cos(P.a); });
    return [Math.min(...yanlar), Math.max(...yanlar)];
  }
  function silgiHedefi(d, x, y, z) {
    let en = null, ed = SILGI_R + 2.2;
    for (const p of d.parcalar) { if (Math.abs((p.y || 0) - y) > 3) continue; const dd = Math.hypot(p.x - x, p.z - z); if (dd < ed) { ed = dd; en = p; } }
    return en;
  }
  function bombaHedefleri(d, x, y, z) { return d.parcalar.filter(p => Math.abs((p.y || 0) - y) < 4.5 && Math.hypot(p.x - x, p.z - z) < BOMBA_R); }

  // =============================================================
  // BOT SÜRÜCÜ
  // Önündeki ~55 metreyi şeritlere böler, tuzakların o şeride varacağı andaki yerine bakar ve en güvenli
  // yolu seçer. Takılınca nereden geçeceğini hesaplayıp ona göre geri çıkar; olmazsa kendini kurtarır.
  // =============================================================
  const SERIT = 17, SERIT_A = 0.56, serV = j => (j - (SERIT - 1) / 2) * SERIT_A;
  const kutuUzak = (cx, cz, r, hu, hv, x, z) => { const [u, v] = yerel(cx, cz, r, x, z); return Math.hypot(Math.max(0, Math.abs(u) - hu), Math.max(0, Math.abs(v) - hv)); };
  // Kutunun, p noktasındaki yol kesitinde (ileri-geri 'boy' metre içinde) kapladığı yan aralık.
  // Duraklar 3 metre arayla olduğundan ince bir bariyer iki durağın arasına denk gelse de gerçek genişliğiyle görülür.
  function kesit(cx, cz, r, hu, hv, p, boy) {
    if (hv > hu) { r += PI / 2; const q = hu; hu = hv; hv = q; }
    const c = Math.cos(r), s = Math.sin(r), dx = cx - p.x, dz = cz - p.z, n = Math.max(2, Math.ceil(hu / 0.6)); let lo = 1e9, hi = -1e9;
    if (dx * dx + dz * dz > (hu + hv + boy + 6) ** 2) return null;
    for (let i = -n; i <= n; i++) for (const q of [-hv, hv]) { const u = hu * i / n, x = dx + c * u - s * q, z = dz + s * u + c * q; if (Math.abs(x * p.fx + z * p.fz) > boy) continue; const v = -x * p.fz + z * p.fx; if (v < lo) lo = v; if (v > hi) hi = v; }
    return lo > hi ? null : [lo, hi];
  }
  // yerdeki yuvarlak tuzaklar: [yandan ne kadar uzak durmalı, ileri-geri ne kadar etkili]
  const UZAKDUR = { mayin: [1.25, 2.3], kapan: [2.05, 2.2], yay: [2.1, 2.1], ters: [2.55, 2.5], ufo: [2.4, 2.3], yag: [3.8, 3.6], bal: [3.8, 3.6], buz: [5, 4.8] };
  // ileride kalan duraklar: her biri orta çizginin bir noktası
  function duraklar(d, i0, uzak) {
    const C = d.cizgi, L = [];
    let son = -9; const s0 = C[i0].s;
    for (let i = i0; i < C.length && C[i].s - s0 < uzak; i++) { if (C[i].s - son < 2.1 && L.length) continue; son = C[i].s; L.push(i); }
    return L;
  }
  function planla(bot, d, t, i0, v0, hizAz, hizlar) {
    const C = d.cizgi, a = bot.a, L = duraklar(d, i0, 56), K = L.length;
    if (K < 3) return null;
    const x0 = C[L[0]].x, z0 = C[L[0]].z;
    // çevredeki engeller
    const sabit = [], yumusakT = [], hareketli = [];
    const yakinMi = (x, z, y, r) => { if (Math.hypot(x - x0, z - z0) > 64 + r) return false; for (let k = 0; k < K; k += 2) { const p = C[L[k]]; if (Math.abs(p.y - y) < 3 && Math.hypot(p.x - x, p.z - z) < 8 + r) return true; } return false; };
    for (const e of d.engel) if (!e.kenar && !e.direk && !e.orta && yakinMi(e.cx, e.cz, e.y0, 3)) sabit.push(e);
    for (const y of d.yuzey) if (yakinMi(y.cx, y.cz, y.h0, 3)) yumusakT.push({ kutu: y, m: 3, yan: true });
    for (const al of d.alan) {
      if (al.tip === 'turbo' || !yakinMi(al.x, al.z, al.y, 4)) continue;
      if ((al.tip === 'mayin' || al.tip === 'kapan') && (d.mayinKapali.get(al.pid) ?? -1) > t + 1.2) continue;
      if (al.tip === 'ufo' && (a.ufoGordu || []).includes(al.pid)) continue;
      const m = { yag: 9, bal: 13, buz: 11, civi: 26, kapan: 60, mayin: 70, ters: 14, ufo: 60, yay: 16, ruzgar: 0 }[al.tip] ?? 10;
      yumusakT.push({ al, m });
    }
    for (const m of d.hareketli) if (yakinMi(m.cx, m.cz, m.y0, 5)) hareketli.push(m);
    const digerleri = (d.arabalar || []).filter(b => b !== a && !(b.dus > 0) && !b.bitti && Math.abs(b.y - a.y) < 3 && Math.hypot(b.x - a.x, b.z - a.z) < 28);
    // durağan maliyet
    const M = new Float32Array(K * SERIT), H = new Float32Array(K * SERIT), H2 = new Float32Array(K * SERIT);     // H: arabanın boyu yüzünden önü ve arkası da kapanan engeller
    for (let k = 0; k < K; k++) {
      const p = C[L[k]], sx2 = -p.fz, sz2 = p.fx, yarim = p.w / 2 - 1.0, rampa = p.rampa || p.bosluk;
      let atla = false; for (let j = L[k]; j < Math.min(C.length, L[k] + 7); j++) if (C[j].rampa || C[j].bosluk) { atla = true; break; }
      const rv = d.yol.ray[L[k]];
      const kes = []; for (const e of sabit) { if (Math.abs(e.y0 - p.y) > 2.5) continue; const q = kesit(e.cx, e.cz, e.r, e.hu, e.hv, p, 2.3); if (q) kes.push(q); }
      const tercih = kis((p.egri || 0) * 26, -1.7, 1.7);     // virajın içine yakın dur
      for (let j = 0; j < SERIT; j++) {
        const v = serV(j); let m = 0.05 * (v - tercih) ** 2;
        if (Math.abs(v) > yarim + 0.05) { M[k * SERIT + j] = 1e5; continue; }
        const kenarPay = p.w / 2 - Math.abs(v), rayli = rv & (v < 0 ? 1 : 2);
        if (kenarPay < 2) m += (2 - kenarPay) * (rayli ? 0.8 : 3.2);
        if (rampa || atla) m += v * v * 1.6;
        if (p.delik || p.delikYakin) { const D = 2.1 + 1.05; if (Math.abs(v) < D) m += (p.delik ? 900 : 60) * (1 - Math.abs(v) / D * 0.3); }
        const x = p.x + sx2 * v, z = p.z + sz2 * v;
        for (const [lo, hi] of kes) { const u = Math.max(lo - v, v - hi); if (u < 1.06) H2[k * SERIT + j] = 700; else if (u < 2) m += (2 - u) * 10; }
        for (const q of yumusakT) {
          const o = q.al || q.kutu, oy = q.al ? o.y : o.h0; if (Math.abs(oy - p.y) > 2.5) continue;
          if (q.yan) { const u = kutuUzak(o.cx, o.cz, o.r, o.hu, o.hv, x, z), [, vv] = yerel(o.cx, o.cz, o.r, x, z); if (u < 1.1) { if (Math.abs(vv) > o.hv - 1.05 && Math.abs(vv) < o.hv + 1.05) H[k * SERIT + j] = Math.max(H[k * SERIT + j], 240); else m += 2; } continue; }
          if (o.tip === 'ruzgar') { const [uu] = yerel(o.x, o.z, o.r, x, z); if (Math.abs(uu) < o.hu + 5) { const [, vv] = yerel(o.x, o.z, o.r, x, z); m += Math.max(0, vv + 1.5) * 5; } continue; }
          const U = UZAKDUR[o.tip];
          if (U) { const ex = x - o.x, ez = z - o.z, il = Math.abs(ex * p.fx + ez * p.fz), yn = Math.abs(-ex * p.fz + ez * p.fx); if (il < U[1]) { if (yn < U[0]) H[k * SERIT + j] = Math.max(H[k * SERIT + j], q.m); else if (yn < U[0] + 0.7) m += q.m * 0.14; } continue; }
          const u = o.hu ? kutuUzak(o.x, o.z, o.r, o.hu, o.hv, x, z) : Math.max(0, Math.hypot(x - o.x, z - o.z) - o.yr);
          if (u < 1.05) H[k * SERIT + j] = Math.max(H[k * SERIT + j], q.m); else if (u < 1.9) m += q.m * 0.14;
        }
        for (const h of hareketli) if (h.tip === 'pervane' && Math.abs(h.y0 - p.y) < 2.5) m += kolTaraf(h, p, v);
        M[k * SERIT + j] = m;
      }
    }
    for (let k = 0; k < K; k++) for (let j = 0; j < SERIT; j++) {
      const q = k * SERIT + j, h = Math.max(H[q], k + 1 < K ? H[q + SERIT] * 0.9 : 0, k ? H[q - SERIT] * 0.9 : 0, k + 2 < K ? H[q + 2 * SERIT] * 0.25 : 0);
      M[q] += h + H2[q] + 0.16 * Math.max(k + 1 < K ? H2[q + SERIT] : 0, k ? H2[q - SERIT] : 0);
    }
    // buz ve yağ: üstünde ne fren ne direksiyon tutar; virajdaysa yavaş girilir (kaç m/sn)
    const kayganlar = yumusakT.filter(q => q.al && (q.al.tip === 'yag' || q.al.tip === 'buz')).map(q => q.al);
    const kaygan = (k, v) => {
      let h = 99; if (!kayganlar.length) return h; const p = C[L[k]], eg = Math.abs(p.egri || 0);
      for (const o of kayganlar) { if (Math.abs(o.y - p.y) > 2.5) continue; const ex = o.x - p.x, ez = o.z - p.z; if (Math.abs(ex * p.fx + ez * p.fz) < o.yr + 1.4 && Math.abs(ex * -p.fz + ez * p.fx - v) < o.yr + 0.7) { const f = o.tip === 'buz' ? 0.05 : 0.12; h = Math.min(h, eg > 0.015 ? Math.max(5.2, Math.sqrt(37 * f / eg)) : f < 0.1 ? 11 : 15); } }
      return h;
    };
    // Bu yoldan gerçekte hangi hızla ve kaçıncı saniyede geçerim? (viraj, yana kayma, dar yer yavaşlatır)
    const S = L.map(i => C[i].s), tutK = 25 * (d.islak ? 0.84 : 1) * (0.62 - (bot.hata ?? 0.08) * 0.6);
    const zamanla = (V, vt) => {
      const T = new Float32Array(K), HZ = new Float32Array(K), VL = new Float32Array(K).fill(vt);
      if (V) {
        let yanL = 99; for (let k = K - 1; k > 0; k--) {
          const p = C[L[k]]; if (p.w < 7) VL[k] = Math.min(VL[k], 15); if (p.delikYakin) VL[k] = Math.min(VL[k], 13); if (p.tumsek) VL[k] = Math.min(VL[k], 18);
          if (k < K - 1) { const a1 = (V[k] - V[k - 1]) / (S[k] - S[k - 1] || 1), a2 = (V[k + 1] - V[k]) / (S[k + 1] - S[k] || 1), eg = Math.max(Math.abs((p.egri || 0) + (a2 - a1) * 2 / (S[k + 1] - S[k - 1] || 1)) * 0.75, Math.abs(p.egri || 0) * 0.85); if (eg > 0.012) VL[k] = Math.min(VL[k], Math.sqrt(tutK / eg)); }
          const yan = Math.abs(V[k] - v0); if (yan > 0.8) yanL = Math.min(yanL, Math.max(5.5, (S[k] - S[0] + 1.5) * Math.sqrt(9.5 / (4 * yan))));
          VL[k] = Math.min(VL[k], yanL, kaygan(k, V[k]));
        }
        for (let k = K - 2; k >= 0; k--) VL[k] = Math.min(VL[k], Math.sqrt(VL[k + 1] * VL[k + 1] + 2 * 13 * (S[k + 1] - S[k])));
      }
      let v = Math.max(1.5, hizAz), tt = 0; HZ[0] = v;
      for (let k = 1; k < K; k++) { const ds = S[k] - S[k - 1], h = VL[k]; const v1 = v; v = v < h ? Math.min(h, Math.sqrt(v * v + 2 * 11 * ds)) : Math.max(h, Math.sqrt(Math.max(1, v * v - 2 * 15 * ds))); tt += ds / Math.max(1.5, V ? (v + v1) / 2 : v); T[k] = tt; HZ[k] = v; }
      return { T, HZ };
    };
    // verilen hız için en ucuz yol (dinamik programlama)
    const dene = vt => {
      if (!hareketli.length) return ara(vt, zamanla(null, vt));
      // hareketli tuzak varsa önce kaba yol, sonra o yoldaki gerçek geçiş zamanlarıyla ikinci kez ara ve tehlikeyi yeniden ölç
      let r = ara(vt, zamanla(null, vt)), z = zamanla(r.V, vt); r = ara(vt, z); z = zamanla(r.V, vt); let m = 0;
      for (let k = 1; k < K; k++) { const v2 = r.V[k], j = kis(Math.round(v2 / SERIT_A + (SERIT - 1) / 2), 0, SERIT - 1), p = C[L[k]]; m += Math.min(2000, M[k * SERIT + j]); for (const h of hareketli) if (Math.abs(h.y0 - p.y) < 2.5) m += tehlike(h, p.x - p.fz * v2, p.z + p.fx * v2, t + z.T[k], Math.max(0.12, (z.T[k] - z.T[k - 1]) * 0.7), vt); }
      for (const h of hareketli) if (h.tip === 'pervane' && kolDeger(h, C, L, r.V, z.T, t)) m += 420;
      r.mal = m; r.T = z.T; return r;
    };
    const ara = (vt, { T, HZ }) => {
      const Mal = new Float32Array(K * SERIT).fill(1e9), G0 = new Int16Array(K * SERIT).fill(-1);
      const canli = (k, j) => {
        let m = M[k * SERIT + j]; if (m >= 1e5) return m;
        const p = C[L[k]], v2 = serV(j), x = p.x - p.fz * v2, z = p.z + p.fx * v2, z1 = t + T[k];
        for (const h of hareketli) if (Math.abs(h.y0 - p.y) < 2.5) m += tehlike(h, x, z, z1, k ? Math.max(0.12, (T[k] - T[k - 1]) * 0.8) : 0.12, vt);
        for (const b of digerleri) { const bx = b.x + (b.vx || 0) * T[k], bz = b.z + (b.vz || 0) * T[k], u = Math.hypot(bx - x, bz - z); if (u < 2.3 && T[k] < 1.6) m += (2.3 - u) * 6; }
        return m;
      };
      for (let j = 0; j < SERIT; j++) { const f = Math.abs(serV(j) - v0); if (f < 0.6) Mal[j] = f * 3; }
      if (Mal.subarray(0, SERIT).every(x => x >= 1e9)) { const j = kis(Math.round(v0 / SERIT_A + (SERIT - 1) / 2), 0, SERIT - 1); Mal[j] = 0; }
      for (let k = 1; k < K; k++) {
        const orani = HZ[k] > 17 ? 0.3 : HZ[k] > 11 ? 0.42 : HZ[k] > 6.5 ? 0.6 : 0.85;
        const ds = C[L[k]].s - C[L[k - 1]].s, ad = Math.max(1, Math.floor(ds * orani / SERIT_A + 0.35));
        for (let j = 0; j < SERIT; j++) {
          let en = 1e9, ei = -1;
          for (let q = Math.max(0, j - ad); q <= Math.min(SERIT - 1, j + ad); q++) { const o = Mal[(k - 1) * SERIT + q]; if (o >= 1e9) continue; const c = o + (0.3 + HZ[k] * 0.035) * (q - j) * (q - j); if (c < en) { en = c; ei = q; } }
          if (ei < 0) continue;
          const c = canli(k, j); if (c >= 1e5) continue;
          Mal[k * SERIT + j] = en + c; G0[k * SERIT + j] = ei;
        }
        // hiç yer kalmadıysa (yol çok daraldı) ortadan devam et
        if (Mal.subarray(k * SERIT, k * SERIT + SERIT).every(x => x >= 1e9)) { const j = (SERIT - 1) / 2; let en = 1e9, ei = j; for (let q = 0; q < SERIT; q++) if (Mal[(k - 1) * SERIT + q] < en) { en = Mal[(k - 1) * SERIT + q]; ei = q; } Mal[k * SERIT + j] = en + 400; G0[k * SERIT + j] = ei; }
      }
      let en = 1e9, ej = 8; for (let j = 0; j < SERIT; j++) if (Mal[(K - 1) * SERIT + j] < en) { en = Mal[(K - 1) * SERIT + j]; ej = j; }
      const V = new Float32Array(K); for (let k = K - 1, j = ej; k >= 0; k--) { V[k] = serV(j); j = G0[k * SERIT + j]; if (j < 0) j = kis(Math.round(v0 / SERIT_A + (SERIT - 1) / 2), 0, SERIT - 1); }
      // yolu yumuşat: araba köşeli bir çizgiyi izleyemez
      const W = Float32Array.from(V); for (let k = 1; k < K - 1; k++) W[k] = (V[k - 1] + V[k] * 2 + V[k + 1]) / 4;
      return { mal: en, V: W, T, vt };
    };
    let en = null;
    if (!hareketli.length) {      // hızlı giderken yetişilmiyorsa (karşılıklı iki bariyer gibi) daha yavaş planları da dene
      en = dene(hizlar[0]); if (en.mal > 240) for (const vt of [12, 8, 5.5]) { if (vt >= hizlar[0]) continue; const r = dene(vt); r.mal += (hizlar[0] - vt) * 0.9; if (r.mal < en.mal - 40) en = r; if (r.mal < 200) break; }
    } else for (const vt of hizlar) { const r = dene(vt); r.mal += (hizlar[0] - vt) * 0.9; if (!en || r.mal < en.mal - 1) en = r; if (r.mal < 60) break; }
    en.L = L; en.hareketli = hareketli.length;
    en.kay = kayganlar.length ? Float32Array.from(L, (_, k) => kaygan(k, en.V[k])) : null;
    return en;
  }
  // Hareketli tuzak, z1 anında (± pay) bu noktada mı?
  function tehlike(h, x, z, z1, pay, hiz) {
    let m = 0;
    if (h.tip === 'pres') {
      const [u, v] = yerel(h.cx, h.cz, h.r, x, z); if (Math.abs(u) > OLCU.pres.hu + 2.3 || Math.abs(v) > OLCU.pres.hv + 1) return 0;
      for (const k of [-0.18, 0, 0.18]) if (hareketliDurum(h, z1 + k).h < 1.9) return 420;
      return 0;
    }
    if (h.tip === 'pervane') return 0;       // dönen kol ayrı hesaplanır: tarafı kolTaraf, anı kolDeger seçer
    for (const k of [-pay, 0, pay]) {
      const hd = hareketliDurum(h, z1 + k);
      if (h.tip === 'cekic') { if (hd.y - OLCU.cekic.r > h.y0 + 1.75) continue; const [u, v] = yerel(h.cx, h.cz, h.r, x, z); if (Math.abs(u) > 3.4) continue; const f = Math.abs(v - hd.v); if (Math.abs(u) < 3.1 && f < OLCU.cekic.r + 1.35) m = Math.max(m, 420); else if (f < OLCU.cekic.r + 2) m = Math.max(m, 60); }
      else { const u = kutuUzak(hd.x, hd.z, h.r, OLCU.blok.hu, OLCU.blok.hv, x, z); if (u < 1.3) m = Math.max(m, 480); else if (u < 1.9) m = Math.max(m, 30); }
    }
    return m;
  }

  // Dönen kolun hangi yanından geçmeli? Kol bir yanda yarış yönünde, öbür yanda üstüme doğru döner; onunla aynı yöne giden yan iki kat kolay.
  function kolTaraf(h, p, v) {
    const ex = h.cx - p.x, ez = h.cz - p.z, il = ex * p.fx + ez * p.fz, vc = -ex * p.fz + ez * p.fx, f = (v - vc) * -h.yon, kol = OLCU.pervane.kol;
    if (il > 12 || il < -kol - 2.5) return 0;
    if (Math.abs(il) < 2.6 && Math.abs(v - vc) < 1.55) return 700;        // ortadaki direk
    const uz = Math.max(0, 3 - f);                                        // iyi yanda, direkten en az 3 m açıkta
    return Math.abs(il) < kol + 1.5 ? (f < 0 ? 95 + Math.max(0, 3 + f) * 9 : uz * 11) : uz * 1.6;
  }
  // Bu yoldan bu zamanlamayla geçersem kolun kanatlarından biri arabaya değer mi?
  function kolDeger(h, C, L, V, T, t) {
    const kol = OLCU.pervane.kol, R2 = (kol + HL + 3) ** 2;
    for (let k = 1; k < L.length; k++) {
      const p = C[L[k - 1]], q = C[L[k]]; if (Math.abs(p.y - h.y0) > 2.5) continue;
      const xa = p.x - p.fz * V[k - 1] - h.cx, za = p.z + p.fx * V[k - 1] - h.cz, xb = q.x - q.fz * V[k] - h.cx, zb = q.z + q.fx * V[k] - h.cz;
      if (Math.min(xa * xa + za * za, xb * xb + zb * zb) > R2) continue;
      const yx = xb - xa, yz = zb - za, yl = Math.hypot(yx, yz) || 1, c = yx / yl, s = yz / yl, dt = T[k] - T[k - 1], n = Math.max(1, Math.ceil(dt * 30));
      for (let j = 0; j < n; j++) {
        const f = j / n, x = xa + yx * f, z = za + yz * f, ac = hareketliDurum(h, t + T[k - 1] + dt * f).aci, ca = Math.cos(ac), sa = Math.sin(ac);
        for (let r = -kol; r <= kol; r += 0.3) { const px = r * ca - x, pz = r * sa - z; if (Math.abs(px * c + pz * s) < HL + 0.5 && Math.abs(pz * c - px * s) < HW + 0.42) return true; }
      }
    }
    return false;
  }

  function botGirdi(bot, d, t, dt) {
    const a = bot.a, C = d.cizgi, N = C.length;
    if (a.dus > 0 || a.bitti || a.topar || a.ufoKal) { bot.ilT = 0; bot.geri = 0; bot.ilS = undefined; bot.bekle = 0; return { gaz: 0, don: 0 }; }
    const zor = bot.hata ?? 0.08; a.botMu = true;
    const vx = a.vx, vz = a.vz, sp = Math.hypot(vx, vz), cf = Math.cos(a.a), sf = Math.sin(a.a), ileriHiz = vx * cf + vz * sf;
    if (a.havada && a.havaT > 0.12) return { gaz: 1, don: 0, turbo: false };
    const ci = kis(a.ci, 0, N - 2), P0 = C[ci], v0 = (a.x - P0.x) * -P0.fz + (a.z - P0.z) * P0.fx, il = P0.s + (a.x - P0.x) * P0.fx + (a.z - P0.z) * P0.fz;

    // ---- ilerliyor muyum? ----
    if (bot.ilS === undefined || il > bot.ilS + 1.6 || il < bot.ilS - 9) { bot.ilS = il; bot.ilT = 0; if (il > (bot.takilS ?? -99) + 14) bot.takilN = 0; }
    else if (!(a.sersem > 0) && t > 0.6) bot.ilT = (bot.ilT || 0) + dt * (bot.bekliyor ? 0.22 : 1);
    // gaza basıyorum ama kımıldamıyorum: bir şeye dayandım
    if (bot.sonGaz > 0.3 && Math.abs(ileriHiz) < 0.9 && !(a.sersem > 0) && t > 0.6 && a.yerdeki > 0) bot.dayT = (bot.dayT || 0) + dt; else bot.dayT = 0;
    // ---- geri çıkma: önce burnu boş tarafa çevirerek, sonra dümdüz geri ----
    if (bot.geri > 0) {
      bot.geri -= dt;
      const arka = zemin(d, a.x - cf * 3.1 + vx * 0.25, a.z - sf * 3.1 + vz * 0.25, a.y + 0.8, -0.7), git = Math.hypot(a.x - bot.gx, a.z - bot.gz);
      // geri giderken arkası boş şeride kaysın, oraya gelince yola paralel dursun: ileri kalkınca geçit tam önünde olur
      const da = aciFark(P0.a, a.a), ev = bot.geriV - v0, hedefDa = -kis(ev * 0.3, -0.5, 0.5), hazir = Math.abs(ev) < 0.5 && Math.abs(da) < 0.2 && git > 4;
      if (!arka || git > bot.gUz || hazir || (Math.abs(ileriHiz) < 0.4 && bot.geri < bot.gSure - 0.6)) bot.geri = 0;
      else { bot.sonGaz = -1; return { gaz: ileriHiz < -5 ? 0 : -1, don: (a.tersT > 0 ? 1 : -1) * kis((hedefDa - da) * 3, -1, 1) }; }
      bot.plan = null; bot.ilS = il; bot.ilT = 0; bot.dayT = 0;
    }
    if (bot.ilT > 1.7 || bot.dayT > 0.45) {
      bot.takilN = (bot.takilN || 0) + 1; bot.takilS = Math.max(il, bot.takilS ?? -99); bot.ilT = 0; bot.dayT = 0;
      if (bot.takilN > 3) { bot.takilN = 1; bot.ilS = undefined; bot.plan = null; bot.sonGaz = 0; return { gaz: 0, don: 0, kurtar: true }; }
      // 7 m geriden başlasam nereden geçerdim? Burnumu o yana çevirerek geri çık.
      const i1 = Math.max(0, ci - 5), pl = planla(bot, d, t, i1, kis(v0, -4, 4), 4, [9]);
      let hv = 0; if (pl) for (let k = 0; k < pl.L.length; k++) if (C[pl.L[k]].s > il + 2.6) { hv = pl.V[k]; break; }
      if (Math.abs(hv - v0) < 0.45) hv = v0 + (Math.sign(-v0) || 1) * 1.2;        // önüm boş görünüyor ama gidemiyorum: ortaya doğru kay
      if (bot.takilN === 3 && Math.abs(hv - v0) < 1.4) hv = -hv;
      bot.geriV = kis(hv, -P0.w / 2 + 1.5, P0.w / 2 - 1.5); bot.gUz = 6 + bot.takilN * 2.2; bot.gSure = bot.geri = 2 + bot.takilN * 0.5; bot.gx = a.x; bot.gz = a.z; bot.sonGaz = -1;
      return { gaz: -1, don: 0 };
    }

    // ---- plan (saniyede ~12 kez) ----
    bot.planT = (bot.planT || 0) - dt;
    if (!bot.plan || bot.planT <= 0) {
      bot.planT = 0.08; const ust = AZAMI_HIZ * (a.sinir || 1);
      bot.plan = planla(bot, d, t, ci, kis(v0, -SERIT_A * 8, SERIT_A * 8), Math.max(0, ileriHiz), [ust, ust * 0.72, ust * 0.5, 7, 3.5]);
    }
    const pl = bot.plan;
    if (!pl) return { gaz: 0.6, don: kis(aciFark(a.a, P0.a) * 2, -1, 1) };
    const L = pl.L, K = L.length;
    const yer = k => { const p = C[L[k]], v = pl.V[k]; return [p.x - p.fz * v, p.z + p.fx * v]; };
    // ---- izin verilen hız: viraj, engel dibi, bekleme ----
    let izin = pl.vt; bot.bekliyor = false;
    let atla = false; for (let j = ci; j < Math.min(N, ci + 6); j++) if (C[j].rampa || C[j].bosluk) { atla = Math.abs(aciFark(a.a, C[j].a)) < 0.35; break; }
    for (let k = 1; k < K - 1; k++) {
      const uz = C[L[k]].s - il; if (uz < 0) continue; if (uz > 48) break;
      const [x0, z0] = yer(Math.max(0, k - 1)), [x1, z1] = yer(k), [x2, z2] = yer(Math.min(K - 1, k + 1));
      const f = Math.abs(aciFark(Math.atan2(z1 - z0, x1 - x0), Math.atan2(z2 - z1, x2 - x1))), ds = Math.hypot(x2 - x1, z2 - z1) || 1, eg = Math.max(f / ds * 0.75, Math.abs(C[L[k]].egri || 0) * 0.85);
      if (eg > 0.012) izin = Math.min(izin, Math.sqrt((25 * (d.islak ? 0.84 : 1) * (0.62 - zor * 0.6)) / eg + 2 * 13 * Math.max(0, uz - 2)));
      // yana ne kadar kayacağım? (S çizerken yol tutuşu iki kere kullanılır)
      const yan = Math.abs(pl.V[k] - v0); if (yan > 0.8) izin = Math.min(izin, Math.max(5.5, (uz + 1.5) * Math.sqrt(9.5 / (4 * yan))));
      if (C[L[k]].w < 7) izin = Math.min(izin, Math.sqrt(15 * 15 + 2 * 13 * uz));
      if (C[L[k]].delikYakin) izin = Math.min(izin, Math.sqrt(13 * 13 + 2 * 13 * uz));
      if (C[L[k]].tumsek) izin = Math.min(izin, Math.sqrt(18 * 18 + 2 * 13 * uz));
      if (pl.kay && pl.kay[k] < 99) izin = Math.min(izin, Math.sqrt(pl.kay[k] ** 2 + 2 * 11 * Math.max(0, uz - 3)));
    }
    // önümdeki hareketli tuzak: vardığımda kapalıysa önünde bekle
    if (pl.hareketli && pl.mal > 300 && !atla) {
      for (const h of d.hareketli) {
        if (Math.abs(h.y0 - a.y) > 2.5) continue;
        const yakinlik = (h.cx - a.x) * P0.fx + (h.cz - a.z) * P0.fz, yan = Math.hypot(h.cx - a.x, h.cz - a.z); if (yan > 34 || yakinlik < 0) continue;
        const icR = h.tip === 'pervane' ? OLCU.pervane.kol + 4.8 : h.tip === 'pres' ? OLCU.pres.hu + 2.3 : h.tip === 'cekic' ? 3.6 : 4.9;
        let kal = yakinlik - icR; if (kal < -0.6) continue;      // zaten içindeyim: durma, geç
        for (const o of d.alan) if (o.tip === 'ruzgar' && Math.abs(o.y - a.y) < 2.5) { const [uu] = yerel(o.x, o.z, o.r, a.x + P0.fx * kal, a.z + P0.fz * kal); if (Math.abs(uu) < o.hu + 2.6) kal = Math.min(kal, (o.x - a.x) * P0.fx + (o.z - a.z) * P0.fz - o.hu - 2.8); }     // rüzgârın içinde beklenmez: kenara üfler
        if (kal < -0.6) continue;
        bot.bekle = (bot.bekle || 0) + dt; if (bot.bekle > 6.5) { if (bot.bekle > 9) bot.bekle = 0; break; }
        izin = Math.min(izin, Math.sqrt(Math.max(0, 2 * 12 * (kal - 0.8)))); bot.bekliyor = izin < 4; break;
      }
    } else bot.bekle = Math.max(0, (bot.bekle || 0) - dt * 0.5);
    if (a.dogN > 1 && il < a.dogS + 16 && il > a.dogS - 30 && !pl.hareketli) izin = Math.min(izin, a.dogN > 2 ? 7.5 : 12);      // burada az önce düştüm: bu kez yavaş
    if (atla) izin = Math.max(izin, 17.5);
    // ---- direksiyon: seçilen yol üstünde ilerideki bir noktaya bak ----
    let bak = kis(3.1 + sp * 0.29, 4.2, 11.5);
    if (pl.kay) { let son = -1; for (let k = 0; k < K; k++) { const u = C[L[k]].s - il; if (u > 15) break; if (u > -2 && pl.kay[k] < 99 && (son >= 0 || u < bak + 2)) son = u; } if (son >= 0) bak = kis(son + 2, bak, 15); }     // buzu düz bir çizgiyle geç
    let hx = 0, hz = 0, bulundu = false;
    for (let k = 0; k < K; k++) { const s = C[L[k]].s - il; if (s >= bak) { const [x1, z1] = yer(k); if (k > 0) { const [x0, z0] = yer(k - 1), s0 = C[L[k - 1]].s - il, f = kis((bak - s0) / (s - s0 || 1), 0, 1); hx = x0 + (x1 - x0) * f; hz = z0 + (z1 - z0) * f; } else { hx = x1; hz = z1; } bulundu = true; break; } }
    if (!bulundu) [hx, hz] = yer(K - 1);
    const uzk = Math.max(2, Math.hypot(hx - a.x, hz - a.z)); let fark = aciFark(a.a, Math.atan2(hz - a.z, hx - a.x));
    // burnumun değil gerçekten gittiğim yönün hedefe bakması gerekir (rüzgârda ve kayarken)
    if (ileriHiz > 4) fark -= kis(aciFark(a.a, Math.atan2(vz, vx)), -0.6, 0.6) * 0.75;
    fark += zor * 0.55 * Math.sin(t * 1.7 + (bot.no || 0));
    const egriMax = Math.min(0.235, 1.14 * 25 / Math.max(1, sp * sp)), egriIst = 2 * Math.sin(kis(fark, -1.5, 1.5)) / uzk;
    // kayarken gövde açısını da düzelt
    let don = kis(egriIst / egriMax * 1.08 + (Math.abs(fark) > 1.5 ? Math.sign(fark) : 0), -1, 1);
    // ---- gaz / fren ----
    let gaz = sp < izin - 0.4 ? 1 : sp > izin + 1.2 ? -kis((sp - izin) / 5, 0.25, 1) : sp > izin ? 0 : 0.45;
    if (izin < 0.6) gaz = ileriHiz > 0.5 ? -1 : 0;
    if (Math.abs(fark) > 1.9 && sp < 5) { gaz = -0.8; don = -Math.sign(fark); }                            // ters bakıyorum: geri geri dönerek toparlan
    else if (Math.abs(fark) > 1 && sp > 9) gaz = Math.min(gaz, -0.3);
    // düşmek üzere miyim?
    if (!atla && sp > 4) { const l = 0.42; const zm = zemin(d, a.x + vx * l, a.z + vz * l, a.y + 1.2, -0.7); if (!zm) { gaz = -1; const iv = v0 > 0 ? -1 : 1; if (Math.abs(v0) > P0.w / 2 - 2.4) don = kis(don + iv * 0.7, -1, 1); } }
    if (ileriHiz < -1.2 && Math.abs(fark) <= 1.9) { gaz = 1; don = -don; }          // hâlâ geri kayıyorum: önce dur
    else if (gaz < 0 && ileriHiz < 0.4 && Math.abs(fark) <= 1.9) don = -don;
    bot.sonGaz = gaz;
    if (a.tersT > 0) { if (a.tersT < 2.6 - zor * 2 || a.dogN > 1) don = -don; else gaz = sp > 5 ? -0.9 : Math.min(gaz, 0.3); }   // ters direksiyon: önce şaşırıp fren yapar, sonra alışır
    let viraj = 0; for (let k = 0; k < K && C[L[k]].s - il < 30; k++) viraj = Math.max(viraj, Math.abs(aciFark(a.a, C[L[k]].a)));
    const turbo = a.nitro > 0 && Math.abs(fark) < 0.16 && sp > 12 && izin > 20 && viraj < 0.3 && !atla && !pl.hareketli && pl.mal < 25 && (a.nitroYaniyor || Math.random() < 0.05);
    return { gaz, don, turbo };
  }

  const api = { ORTAMLAR, YOLLAR, YOL_KARTLARI, TURLER, KATLAR, OLCU, SILGI_R, BOMBA_R, ARABA_R, ARAC, TEKER, AZAMI_HIZ, GENIS, ADIM, ZEMIN_Y, SU_Y, BAS_UZ, BASLA_I, G,
    yolKur, uygunYol, cakisma, kur, parcaSekli, zemin, yuzeyYuk, hareketliDurum, adim, arabaCarp, yeniAraba, koyAraba, yenidenDog, ilerlemeBul, yerY, yerHam, gur2, fbm2, yawQ, carpQ,
    baslangicYeri, yerlestirmeHatasi, silgiHedefi, bombaHedefleri, botGirdi, yerel, dunyaya, karma, aciFark, kis, yumusak };
  if (typeof module !== 'undefined') module.exports = api;
  return api;
})();
