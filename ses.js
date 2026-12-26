// =============================================================
// Yol Geçen Hanı - oyun sesleri (hepsi kodla üretilir, dosya yok)
// Çarpma, cam, patlama gibi sesler ilk açılışta birer kez hesaplanıp saklanır; her ses 3B dünyadaki yerinden gelir
// (uzaklaştıkça kısılır ve boğuklaşır, sağdan/soldan duyulur). Kendi arabanın motoru ayrı hesaplanır.
// =============================================================

const Ses = (() => {
  let ctx = null, ana = null, acik = true;
  try { acik = localStorage.getItem('or.ses') !== '0'; } catch (e) { }
  function baslat() {
    if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); ana = ctx.createGain(); ana.gain.value = acik ? 0.5 : 0; ana.connect(ctx.destination); efektKur(); } catch (e) { ctx = null; return; } }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  }
  addEventListener('storage', e => { if (e.key === 'or.ses') { acik = e.newValue !== '0'; if (ana) ana.gain.value = acik ? 0.5 : 0; } });
  function degistir() { acik = !acik; if (ana) ana.gain.value = acik ? 0.5 : 0; try { localStorage.setItem('or.ses', acik ? '1' : '0'); } catch (e) { } return acik; }
  function ton(f, sure, tip = 'sine', ses = 0.3, f2 = null, gecikme = 0) {
    if (!ctx || !acik) return;
    const t = ctx.currentTime + gecikme, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = tip; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + sure);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(ses, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + sure);
    o.connect(g).connect(ana); o.start(t); o.stop(t + sure + 0.02);
  }
  let gurultuB = null;
  function gurultu(sure, ses = 0.3, fGecis = 1200, tip = 'bandpass', gecikme = 0, q = 1, f2 = null) {
    if (!ctx || !acik) return;
    if (!gurultuB) { gurultuB = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = gurultuB.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const t = ctx.currentTime + gecikme, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = gurultuB; f.type = tip; f.frequency.setValueAtTime(fGecis, t); if (f2) f.frequency.exponentialRampToValueAtTime(f2, t + sure); f.Q.value = q;
    g.gain.setValueAtTime(ses, t); g.gain.exponentialRampToValueAtTime(0.001, t + sure);
    s.connect(f).connect(g).connect(ana); s.start(t, Math.random() * 0.5); s.stop(t + sure + 0.02);
  }

  // ---------- Motor sesi (sadece kendi araban) ----------
  // Gerçek motor gibi: silindir patlamaları (darbeli dalga), egzoz hırıltısı (patlamalarla titreyen gürültü),
  // hafif bozulma (homurtu), devir + vites. Birkaç motor tipi var; oyuncu bekleme odasında seçer.
  // Tek motor sesi: aile arabası (4 silindir) — kullanıcı bunu seçti
  const MOTOR = { sil: 4, rolanti: 850, kirmizi: 6000, filtre: [600, 2200], gurultu: 0.18, sert: 1.6, alt: 0.08, turbo: 0, ses: 1 };
  let motor = null;
  const darbeDalgasi = {};
  function dalgaAl(sert) {
    // silindir patlaması: kısa, sert bir darbe; çok harmonikli
    const k = sert.toFixed(1); if (darbeDalgasi[k]) return darbeDalgasi[k];
    const n = 40, re = new Float32Array(n), im = new Float32Array(n);
    for (let i = 1; i < n; i++) { const a = Math.pow(i, -0.75) * Math.exp(-i / (10 + sert * 4)); re[i] = a * Math.cos(i * 0.7); im[i] = a * Math.sin(i * 0.7); }
    return (darbeDalgasi[k] = ctx.createPeriodicWave(re, im, { disableNormalization: false }));
  }
  function bozucu(miktar) {
    const n = 1024, e = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; e[i] = Math.tanh(x * miktar) / Math.tanh(miktar); }
    return e;
  }
  function motorBaslat() {
    if (!ctx || motor) return;
    const P = MOTOR;
    const ana2 = ctx.createGain(); ana2.gain.value = 0;
    const karisim = ctx.createGain();
    // ana patlama sesi
    const o = ctx.createOscillator(); o.setPeriodicWave(dalgaAl(P.sert));
    const og = ctx.createGain(); og.gain.value = 0.55; o.connect(og).connect(karisim);
    // krank yarı-frekansı: V8 gibi motorlarda "lub-dub" düzensizliği
    const alt = ctx.createOscillator(); alt.type = 'triangle';
    const ag = ctx.createGain(); ag.gain.value = P.alt; alt.connect(ag).connect(karisim);
    // egzoz hırıltısı: patlamalarla aynı ritimde titreyen gürültü
    if (!gurultuB) { gurultuB = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const dd = gurultuB.getChannelData(0); for (let i = 0; i < dd.length; i++) dd[i] = Math.random() * 2 - 1; }
    const n = ctx.createBufferSource(); n.buffer = gurultuB; n.loop = true;
    const nf = ctx.createBiquadFilter(); nf.type = 'bandpass'; nf.Q.value = 0.8; nf.frequency.value = 400;
    const ng = ctx.createGain(); ng.gain.value = P.gurultu * 0.5;
    const ritim = ctx.createOscillator(); ritim.type = 'square';
    const ritimG = ctx.createGain(); ritimG.gain.value = P.gurultu * 0.5;
    ritim.connect(ritimG).connect(ng.gain);
    n.connect(nf).connect(ng).connect(karisim);
    // turbo ıslığı
    const tu = ctx.createOscillator(); tu.type = 'sine'; tu.frequency.value = 2200;
    const tg = ctx.createGain(); tg.gain.value = 0; tu.connect(tg).connect(karisim);
    // homurtu (yumuşak bozulma) + gövde filtresi + kabin tınısı
    const boz = ctx.createWaveShaper(); boz.curve = bozucu(P.sert); boz.oversample = '2x';
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.9; lp.frequency.value = P.filtre[0];
    const govde = ctx.createBiquadFilter(); govde.type = 'peaking'; govde.frequency.value = 160; govde.Q.value = 0.9; govde.gain.value = 5;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 30;
    karisim.connect(boz).connect(lp).connect(govde).connect(hp).connect(ana2).connect(ana);
    [o, alt, ritim, tu].forEach(x => x.start()); n.start();
    motor = { P, o, alt, ritim, n, nf, ng, tu, tg, lp, ana2, devir: P.rolanti };
    motorAyarla(0, 0, false);
  }
  // hiz: m/sn, gaz: -1..1, bosta: el freni çekili, debriyaj basılı (motor tekerlere bağlı değil)
  function motorAyarla(hiz, gaz, turbo, bosta = false) {
    if (!motor || !ctx) return;
    const P = motor.P, t = ctx.currentTime, k = Math.min(1.8, Math.abs(hiz) / 23);
    // vitesler: her viteste devir yükselir, vites atınca düşer
    const vitesler = [0, 0.22, 0.42, 0.62, 0.84, 1.08, 9];
    let v = 0; while (k > vitesler[v + 1]) v++;
    const oran = (k - vitesler[v]) / (vitesler[v + 1] - vitesler[v]);
    let hedef = v === 0 ? P.rolanti + (P.kirmizi - P.rolanti) * 0.7 * oran : P.rolanti + (P.kirmizi - P.rolanti) * (0.38 + 0.6 * Math.min(1, oran));
    if (v >= 5) hedef = P.rolanti + (P.kirmizi - P.rolanti) * Math.min(1, 0.5 + 0.4 * oran);
    if (gaz > 0 && k < 0.05) hedef = P.rolanti + (P.kirmizi - P.rolanti) * 0.35;   // dururken gaza basınca kükrer
    if (turbo) hedef = Math.min(P.kirmizi * 1.02, hedef + 600);
    if (bosta) hedef = P.rolanti + (P.kirmizi - P.rolanti) * (gaz > 0 ? 0.80 : 0.10);      // gaza basılıysa boşta bağırır, değilse rölantiye düşer
    motor.devir += (hedef - motor.devir) * (bosta ? 0.16 : 0.35);
    const ates = motor.devir / 60 * P.sil / 2;   // saniyedeki patlama sayısı
    const yuk = gaz > 0 ? (bosta ? 0.65 : 1) : 0.35;
    motor.o.frequency.setTargetAtTime(ates, t, 0.04);
    motor.alt.frequency.setTargetAtTime(ates / 2, t, 0.04);
    motor.ritim.frequency.setTargetAtTime(ates, t, 0.04);
    motor.nf.frequency.setTargetAtTime(220 + ates * 3, t, 0.06);
    const dv = (motor.devir - P.rolanti) / (P.kirmizi - P.rolanti);
    motor.lp.frequency.setTargetAtTime(P.filtre[0] + (P.filtre[1] - P.filtre[0]) * Math.min(1, dv * 0.8 + yuk * 0.25), t, 0.06);
    motor.tg.gain.setTargetAtTime(P.turbo * Math.max(0, dv) * (gaz > 0 ? 1 : 0.2) + (turbo ? P.turbo : 0), t, 0.15);
    motor.tu.frequency.setTargetAtTime(1800 + dv * 2600, t, 0.1);
    motor.ana2.gain.setTargetAtTime(acik ? (0.07 + 0.06 * dv + 0.05 * (yuk - 0.35)) * P.ses : 0, t, 0.08);
  }
  function motorDurdur() {
    if (!motor) return;
    const m = motor; motor = null;
    try { m.ana2.gain.setTargetAtTime(0, ctx.currentTime, 0.1); setTimeout(() => { try { [m.o, m.alt, m.ritim, m.tu, m.n].forEach(x => x.stop()); } catch (e) { } }, 500); } catch (e) { }
  }

  // ================= Hesaplanmış sesler =================
  // y: örnekler. tane: sönen tek titreşim (metal, cam, tok vuruş) · gur: sönen, süzülmüş gürültü
  const R = Math.random;
  function tane(y, sr, t0, f, sure, g, fz = R() * 6.28) {
    const i0 = Math.floor(t0 * sr), n = Math.min(y.length - i0, Math.floor(sure * 5 * sr)); if (n < 4 || i0 < 0 || f > sr * 0.45) return;
    const w = 6.2832 * f / sr, r = Math.exp(-1 / (sure * sr)), a = 2 * r * Math.cos(w), b = r * r; let y1 = g * Math.sin(fz - w) / r, y2 = g * Math.sin(fz - 2 * w) / b;
    for (let i = 0; i < n; i++) { const v = a * y1 - b * y2; y2 = y1; y1 = v; y[i0 + i] += v * Math.min(1, i / 12); }
  }
  function gur(y, sr, t0, sure, g, alcak = 20000, yuksek = 0, gir = 0.001) {
    const i0 = Math.floor(t0 * sr), n = Math.min(y.length - i0, Math.floor(sure * 5 * sr)), ka = 1 - Math.exp(-6.2832 * Math.min(alcak, sr * 0.45) / sr), ky = 1 - Math.exp(-6.2832 * yuksek / sr); let a1 = 0, a2 = 0, h = 0;
    for (let i = 0; i < n; i++) { const t = i / sr; a1 += (R() * 2 - 1 - a1) * ka; a2 += (a1 - a2) * ka; h += (a2 - h) * ky; y[i0 + i] += (yuksek ? a2 - h : a2) * g * Math.exp(-t / sure) * Math.min(1, t / gir); }
  }
  const cok = (n, f) => { for (let i = 0; i < n; i++) f(R(), R(), R()); };
  // Döngü: sonu başına karıştırılır ki ek yeri duyulmasın
  function dongule(y, sr, f, ek = 0.25) { const n = y.length, m = Math.floor(ek * sr), z = new Float32Array(n + m); f(z); for (let i = 0; i < n; i++) y[i] = z[i]; for (let i = 0; i < m; i++) { const k = i / m; y[i] = z[i] * Math.sqrt(k) + z[n + i] * Math.sqrt(1 - k); } }
  // Dar süzgeçten geçen gürültü (lastik çığlığı, sürtünme)
  function suzgec(z, sr, f, bant, g, titreme = 0) { let y1 = 0, y2 = 0, k = 0, h = 0; const r = Math.exp(-3.1416 * bant / sr); for (let i = 0; i < z.length; i++) { if (i % 64 === 0) { h += (R() * 2 - 1 - h) * 0.03; k = 2 * r * Math.cos(6.2832 * f * (1 + h * titreme) / sr); } const v = (R() * 2 - 1) * (1 - r) * 6 + k * y1 - r * r * y2; y2 = y1; y1 = v; z[i] += v * g; } }
  const TARIF = {
    metal1: [1.0, (y, s) => ezil(y, s, 1)], metal2: [1.0, (y, s) => ezil(y, s, 0.86)], metal3: [1.0, (y, s) => ezil(y, s, 1.18)],
    tok: [0.8, (y, s) => { tane(y, s, 0, 54, 0.11, 1, 0); tane(y, s, 0, 92, 0.07, 0.6, 0); gur(y, s, 0, 0.045, 1.4, 700); cok(46, (a, b, c) => tane(y, s, 0.03 + a * a * 0.55, 900 + b * 4600, 0.002 + c * 0.005, 0.10 * (1 - a))); }],
    cinla: [1.6, (y, s) => { [[1, 0.34, 0.5], [2.76, 0.22, 0.42], [5.4, 0.13, 0.3], [8.93, 0.07, 0.18], [1.62, 0.18, 0.2]].forEach(([k, t, g]) => tane(y, s, 0, 286 * k, t, g)); gur(y, s, 0, 0.02, 1, 9000, 900); tane(y, s, 0, 74, 0.08, 0.7, 0); }],
    cam1: [1.2, (y, s) => camSesi(y, s, 1)], cam2: [1.2, (y, s) => camSesi(y, s, 1.2)],
    patlama: [3.2, (y, s) => {
      let l1 = 0, l2 = 0; for (let i = 0; i < y.length; i++) { const t = i / s, f = 80 + 2400 * Math.exp(-t / 0.16), k = 1 - Math.exp(-6.2832 * f / s); l1 += (R() * 2 - 1 - l1) * k; l2 += (l1 - l2) * k; y[i] = Math.tanh(l2 * (4 + 12 * Math.min(1, t * 3)) * Math.exp(-t / 0.62) * Math.min(1, t / 0.004)); }
      gur(y, s, 0, 0.018, 1.1, 12000, 400); tane(y, s, 0, 41, 0.34, 0.9, 0); cok(90, (a, b, c) => tane(y, s, 0.22 + a * 1.9, 500 + b * b * 4200, 0.003 + c * 0.012, 0.11 * (1 - a * 0.8)));
      const m = Float32Array.from(y); [[0.42, 0.24], [0.93, 0.14], [1.55, 0.08]].forEach(([g, k]) => { let l = 0; const o = Math.floor(g * s); for (let i = o; i < y.length; i++) { l += (m[i - o] - l) * 0.05; y[i] += l * k * 2; } });      // vadiden dönen yankı
    }],
    lastikPat: [1.1, (y, s) => { gur(y, s, 0, 0.012, 1.5, 12000); tane(y, s, 0, 128, 0.03, 0.9, 0); gur(y, s, 0.012, 0.22, 0.4, 9000, 1500); cok(18, (a, b) => gur(y, s, 0.1 + a * 0.6, 0.012, 0.22 * (1 - a), 1400, 200)); }],
    kapan: [0.9, (y, s) => { gur(y, s, 0, 0.008, 1.2, 12000, 800); [[1, 0.09], [2.4, 0.07], [4.1, 0.05], [6.3, 0.03]].forEach(([k, t], i) => tane(y, s, 0, 520 * k, t, 0.6 / (1 + i))); cok(26, (a, b, c) => tane(y, s, 0.06 + a * 0.5, 1800 + b * 3800, 0.004 + c * 0.02, 0.16 * (1 - a))); }],
    // el freni kolu: çekerken dişliden atlayan mandal (tırrrt), sonunda gerilen tel; bırakınca düğme ve yerine düşen kol
    kolCek: [0.42, (y, s) => { for (let i = 0; i < 8; i++) { const t = 0.006 + i * 0.0175 + i * i * 0.0004, g = 0.55 + i * 0.06; tane(y, s, t, 3150 + i * 60, 0.0035, g, 0); tane(y, s, t, 1480, 0.006, g * 0.7, 0); tane(y, s, t + 0.001, 540, 0.008, g * 0.6, 0); gur(y, s, t, 0.0022, 0.8 * g, 14000, 1800); } tane(y, s, 0.165, 128, 0.030, 0.9, 0); gur(y, s, 0.02, 0.05, 0.10, 3200, 900, 0.03); tane(y, s, 0.168, 760, 0.035, 0.16); }],
    kolBirak: [0.40, (y, s) => { gur(y, s, 0, 0.0025, 0.7, 12000, 1500); tane(y, s, 0, 2300, 0.004, 0.5, 0); tane(y, s, 0.055, 104, 0.036, 1, 0); tane(y, s, 0.055, 330, 0.020, 0.5, 0); gur(y, s, 0.055, 0.012, 0.9, 1600); tane(y, s, 0.058, 1240, 0.016, 0.14); tane(y, s, 0.088, 118, 0.022, 0.35, 0); }],
    pres: [1.6, (y, s) => { tane(y, s, 0, 47, 0.16, 1.1, 0); gur(y, s, 0, 0.05, 1, 900); [[1, 0.2], [2.3, 0.14], [3.9, 0.09]].forEach(([k, t], i) => tane(y, s, 0, 172 * k, t, 0.4 / (1 + i))); gur(y, s, 0.12, 0.3, 0.3, 9000, 2600, 0.05); }],
    firlat: [1.0, (y, s) => { gur(y, s, 0, 0.13, 1.1, 6500, 500); tane(y, s, 0, 96, 0.09, 0.8, 0); tane(y, s, 0.01, 410, 0.10, 0.3); tane(y, s, 0.01, 1130, 0.06, 0.18); cok(12, (a, b) => tane(y, s, 0.1 + a * 0.4, 900 + b * 2200, 0.02, 0.08)); }],
    su: [2.0, (y, s) => { gur(y, s, 0, 0.26, 1.1, 2600, 120, 0.012); tane(y, s, 0, 60, 0.08, 0.6, 0); cok(80, (a, b, c) => tane(y, s, 0.1 + a * 1.3, 380 + b * 1300, 0.008 + c * 0.03, 0.14 * (1 - a * 0.8))); }],
    toprak: [1.0, (y, s) => { tane(y, s, 0, 49, 0.12, 1.1, 0); gur(y, s, 0, 0.09, 1.3, 380); cok(60, (a, b, c) => gur(y, s, 0.03 + a * a * 0.6, 0.003 + c * 0.006, 0.26 * (1 - a), 3000 + b * 5000, 600)); }],
    tasOturdu: [1.5, (y, s) => { tane(y, s, 0, 38, 0.24, 1.2, 0); tane(y, s, 0, 63, 0.14, 0.7, 0); gur(y, s, 0, 0.14, 1.4, 420); gur(y, s, 0.02, 0.24, 0.35, 5000, 700, 0.02); cok(70, (a, b, c) => tane(y, s, 0.08 + a * 0.9, 700 + b * 3600, 0.002 + c * 0.006, 0.10 * (1 - a))); }],
    fisek: [2.2, (y, s) => { gur(y, s, 0, 0.16, 1.4, 900); tane(y, s, 0, 58, 0.2, 0.9, 0); gur(y, s, 0, 0.01, 1, 12000, 500); cok(190, a => gur(y, s, 0.32 + a * 1.3, 0.0025, 0.42 * (1 - a * 0.75), 14000, 2200)); }],
    gurle: [6.0, (y, s) => { let l1 = 0, l2 = 0, z = 0; const v = Array.from({ length: 9 }, () => [R() * 3.4, 0.25 + R() * 0.7, 0.35 + R() * 0.65]); for (let i = 0; i < y.length; i++) { const t = i / s; let e = 0; for (const [a, b, c] of v) if (t > a) e += c * Math.min(1, (t - a) * 9) * Math.exp(-(t - a) / b); l1 += (R() * 2 - 1 - l1) * 0.022; l2 += (l1 - l2) * 0.022; z += (l2 - z) * 0.002; y[i] = Math.tanh((l2 - z) * 14) * Math.min(1, e); } }],
    kayis: [1.9, (y, s) => dongule(y, s, z => { suzgec(z, s, 905, 34, 1, 0.16); suzgec(z, s, 1372, 46, 0.62, 0.16); suzgec(z, s, 2290, 90, 0.2, 0.12); let l = 0; for (let i = 0; i < z.length; i++) { l += (R() * 2 - 1 - l) * 0.2; z[i] += l * 0.10; } })],
    surtun: [1.5, (y, s) => dongule(y, s, z => { suzgec(z, s, 640, 160, 0.5, 0.1); suzgec(z, s, 1480, 210, 0.7, 0.1); suzgec(z, s, 2620, 300, 0.7, 0.1); suzgec(z, s, 4300, 420, 0.5, 0.1); let e = 1, h = 1; for (let i = 0; i < z.length; i++) { if (i % 500 === 0) h = 0.35 + R(); e += (h - e) * 0.01; z[i] *= e; } })],
    ruzgar: [3.2, (y, s) => dongule(y, s, z => { let a = 0, b = 0, h = 0, e = 1, k = 1; for (let i = 0; i < z.length; i++) { a += (R() * 2 - 1 - a) * 0.06; b += (a - b) * 0.06; h += (b - h) * 0.012; if (i % 9000 === 0) k = 0.6 + R() * 0.7; e += (k - e) * 0.0002; z[i] = (b - h) * e; } })],
    yanma: [1.7, (y, s) => dongule(y, s, z => { let a = 0, b = 0, h = 0, e = 1, k = 1; for (let i = 0; i < z.length; i++) { a += (R() * 2 - 1 - a) * 0.22; b += (a - b) * 0.30; h += (b - h) * 0.02; if (i % 700 === 0) k = 0.55 + R() * 0.9; e += (k - e) * 0.004; z[i] = Math.tanh((b - h) * 3 * e); } })],
    yagmur: [3.0, (y, s) => dongule(y, s, z => { let a = 0, h = 0; for (let i = 0; i < z.length; i++) { a += (R() * 2 - 1 - a) * 0.6; h += (a - h) * 0.2; z[i] = (a - h) * 0.3; } cok(900, (p, b, c) => tane(z, s, p * 2.9, 1400 + b * 5200, 0.0012 + c * 0.003, 0.22 * c)); })],
    bocek: [2.4, (y, s) => { for (const [f, g, o] of [[4180, 0.5, 0], [4520, 0.3, 0.55]]) for (let i = 0; i < y.length; i++) { const t = (i / s + o) % 1.2, p = t < 0.42 ? Math.max(0, Math.sin(t * 6.2832 * 23.8)) * Math.min(1, t * 12) * Math.min(1, (0.42 - t) * 12) : 0; y[i] += Math.sin(6.2832 * f * i / s) * p * g; } }],
    // başka arabaların motoru: 4 silindirin sırayla patlaması (tam 1 sn, ek yeri yok)
    motorD: [1.0, (y, s) => { const n = y.length, z = new Float32Array(n * 2), S = [1, 0.8, 0.94, 0.72], g = Array.from({ length: 56 }, () => 0.9 + R() * 0.2); for (let k = 0; k < 112; k++) { const t = k / 56, v = S[k % 4] * g[k % 56]; tane(z, s, t, 118, 0.010, v, 0); tane(z, s, t, 236, 0.007, v * 0.7, 0.4); tane(z, s, t, 420, 0.004, v * 0.4, 1); tane(z, s, t, 900, 0.002, v * 0.16, 2); } for (let i = 0; i < n; i++) y[i] = Math.tanh(z[n + i] * 1.3); }],
  };
  function ezil(y, s, k) {      // kaporta ezilmesi: tok darbe + üst üste binen sac kırışmaları + sallanan parçalar
    tane(y, s, 0, 68 * k, 0.09, 1, 0); tane(y, s, 0, 121 * k, 0.06, 0.7, 0); gur(y, s, 0, 0.035, 1.5, 1100); gur(y, s, 0, 0.10, 0.6, 6000, 700);
    cok(120, (a, b, c) => tane(y, s, a * a * 0.40, 230 * k * 2 ** (b * 3.7), 0.004 + c * c * 0.05, 0.30 * (1 - a) * (0.3 + R())));
    cok(16, (a, b, c) => tane(y, s, 0.22 + a * 0.55, 800 + b * 3400, 0.008 + c * 0.03, 0.09 * (1 - a * 0.7)));
  }
  function camSesi(y, s, k) { gur(y, s, 0, 0.02, 1.2, 15000, 2600); gur(y, s, 0.01, 0.09, 0.35, 15000, 4000); cok(210, (a, b, c) => tane(y, s, a ** 2.3 * 0.9, k * (2300 + b ** 1.3 * 7800), 0.002 + c * c * 0.035, 0.24 * (1 - a * 0.8) * (0.3 + R()))); }
  const TAMPON = {};
  function tampon(ad) {
    if (TAMPON[ad]) return TAMPON[ad]; const [sure, f] = TARIF[ad], sr = ctx.sampleRate, b = ctx.createBuffer(1, Math.floor(sure * sr), sr), y = b.getChannelData(0); f(y, sr);
    let en = 0.001; for (let i = 0; i < y.length; i++) en = Math.max(en, Math.abs(y[i])); for (let i = 0; i < y.length; i++) y[i] *= 0.92 / en; return (TAMPON[ad] = b);
  }

  // ---------- 3B yer ----------
  let efektG = null, donguG = null, yavasK = 1, seviyeK = 1; const kulak = { x: 0, y: 0, z: 0, sx: 0, sz: 1 };
  function efektKur() {
    const k = ctx.createDynamicsCompressor(); k.threshold.value = -14; k.ratio.value = 5; k.attack.value = 0.002; k.release.value = 0.18; k.connect(ana);
    efektG = ctx.createGain(); efektG.gain.value = 1.15 * seviyeK; efektG.connect(k); donguG = ctx.createGain(); donguG.connect(k); donguG.gain.value = document.hidden ? 0 : seviyeK;
    const l = Object.keys(TARIF); let i = 0; const sonraki = () => { if (i < l.length) { try { tampon(l[i++]); } catch (e) { } setTimeout(sonraki, 25); } }; setTimeout(sonraki, 250);      // sesler arka planda birer birer hazırlanır
  }
  document.addEventListener('visibilitychange', () => { if (donguG) donguG.gain.setTargetAtTime(document.hidden ? 0 : seviyeK, ctx.currentTime, 0.05); });
  function dinle(cam) { const e = cam.matrixWorld.elements; kulak.x = e[12]; kulak.y = e[13]; kulak.z = e[14]; kulak.sx = e[0]; kulak.sy = e[1]; kulak.sz = e[2]; }
  function yerle(x, y, z) { const dx = x - kulak.x, dy = y - kulak.y, dz = z - kulak.z, u = Math.hypot(dx, dy, dz) || 0.01; return { u, g: 1 / (1 + (u / 11) ** 1.7), p: Math.max(-1, Math.min(1, (dx * kulak.sx + dy * (kulak.sy || 0) + dz * kulak.sz) / u)) * 0.75 * Math.min(1, u / 4) }; }
  // p: [x,y,z] ya da null (kulağın dibinde)
  function cal(ad, g = 1, p = null, hiz = 1, gecikme = 0) {
    if (!ctx || !acik || !efektG) return; const k = p ? yerle(...p) : { u: 0, g: 1, p: 0 }; g *= k.g; if (g < 0.014) return;
    const s = ctx.createBufferSource(), a = ctx.createGain(); s.buffer = tampon(ad); s.playbackRate.value = hiz * yavasK * (0.94 + R() * 0.12); a.gain.value = Math.min(1.6, g); let u = s.connect(a);
    if (k.u > 18) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = Math.max(500, 15000 / (1 + (k.u / 42) ** 1.6)); u = u.connect(f); }
    if (k.p && ctx.createStereoPanner) { const f = ctx.createStereoPanner(); f.pan.value = k.p; u = u.connect(f); }
    u.connect(efektG); s.start(ctx.currentTime + gecikme + Math.min(0.5, k.u / 340));      // uzaktaki ses geç gelir
  }
  const rasgele = (...l) => l[Math.floor(R() * l.length)];

  // ---------- Sürekli sesler ----------
  const DONGU = {};
  function dongu(no, ad, g, hiz = 1, pan = 0, alcak = 0) {
    if (!ctx || !donguG) return; let d = DONGU[no]; if (!d) { if (g < 0.004) return; const s = ctx.createBufferSource(); s.buffer = tampon(ad); s.loop = true; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 18000; const a = ctx.createGain(); a.gain.value = 0; const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null; let u = s.connect(f).connect(a); if (p) u = u.connect(p); u.connect(donguG); s.start(0, R() * 0.5); d = DONGU[no] = { s, f, a, p }; }
    const t = ctx.currentTime; d.a.gain.setTargetAtTime(g, t, 0.05); d.s.playbackRate.setTargetAtTime(no.startsWith('o_') ? hiz : hiz * yavasK, t, 0.06); if (d.p) d.p.pan.setTargetAtTime(pan, t, 0.08); d.f.frequency.setTargetAtTime(alcak || 18000, t, 0.08); d.g = g;
  }
  const susanlar = l => { for (const no in DONGU) if (l(no) && DONGU[no].g > 0) { DONGU[no].a.gain.setTargetAtTime(0, ctx.currentTime, 0.08); DONGU[no].g = 0; } };
  // Her karede: b = önde olan arabanın hâli { hiz, kayma 0..1, surtun 0..1, hava, nitro } ya da null
  function surus(b) {
    if (!ctx) return; if (!b) { susanlar(n => n.startsWith('b_')); return; } const v = Math.abs(b.hiz);
    dongu('b_kayis', 'kayis', b.hava ? 0 : 0.30 * Math.min(1, b.kayma) ** 1.2 * Math.min(1, v / 5), 0.86 + 0.012 * v + b.kayma * 0.06); dongu('b_surtun', 'surtun', 0.5 * b.surtun * Math.min(1, v / 6), 0.8 + v * 0.012);
    dongu('b_ruzgar', 'ruzgar', Math.min(0.6, (v / 34) ** 2 * 0.5 + (b.hava ? 0.10 : 0)), 0.8 + v * 0.02); dongu('b_yol', 'ruzgar', b.hava ? 0 : Math.min(0.22, v * 0.009), 2.1 + v * 0.03, 0, 900); dongu('b_nitro', 'yanma', b.nitro ? 0.5 : 0, 1.1);
  }
  // Yakındaki öteki arabalar: [{ no, x, y, z, vx, vz, gaz, kayma, hava }] (yakından uzağa en çok 3 tanesi duyulur)
  function digerleri(l) {
    if (!ctx) return; const s = l.map(a => ({ a, ...yerle(a.x, a.y, a.z) })).filter(o => o.u < 75).sort((a, b) => a.u - b.u).slice(0, 3), var_ = new Set(); let kay = null;
    s.forEach(({ a, u, g, p }) => { const v = Math.hypot(a.vx, a.vz), yak = ((a.x - kulak.x) * (a.vx - (kulak.vx || 0)) + (a.z - kulak.z) * (a.vz - (kulak.vz || 0))) / u, dop = 340 / Math.max(260, 340 + yak); var_.add('d_' + a.no); const vit = v < 6 ? v / 6 * 0.7 : v < 12 ? 0.35 + (v - 6) / 6 * 0.55 : v < 18 ? 0.45 + (v - 12) / 6 * 0.5 : 0.55 + (v - 18) / 14 * 0.5; dongu('d_' + a.no, 'motorD', 0.34 * g * (a.gaz ? 1 : 0.6), (0.62 + vit * 1.05) * dop, p, Math.max(700, 4200 / (1 + u / 30))); if (a.kayma > 0.3 && !a.hava && (!kay || g * a.kayma > kay.g)) kay = { g: g * a.kayma, p, v }; });
    susanlar(n => n.startsWith('d_') && !var_.has(n)); dongu('k_diger', 'kayis', kay ? 0.34 * kay.g : 0, 0.92, kay ? kay.p : 0);
  }
  // Ortam: gündüz kuş, gece ve akşam cırcır böceği, yağmurda yağmur ve gök gürültüsü
  let havaAd = null, kusT = 3, gokT = 7;
  function hava(ad) { havaAd = ad; if (ctx) { dongu('o_yagmur', 'yagmur', ad === 'yagmur' ? 0.32 : 0); dongu('o_bocek', 'bocek', ad === 'gece' ? 0.045 : ad === 'aksam' ? 0.02 : 0, 1, 0.3); dongu('o_esinti', 'ruzgar', ad === 'yagmur' ? 0.10 : 0.05, 0.6); } }
  function kusOt() { const p = R() * 1.6 - 0.8, n = 2 + Math.floor(R() * 5), f0 = 2600 + R() * 2200, g = 0.02 + R() * 0.025; if (!ctx.createStereoPanner) return; const pn = ctx.createStereoPanner(); pn.pan.value = p; pn.connect(donguG); let t = ctx.currentTime; for (let i = 0; i < n; i++) { const o = ctx.createOscillator(), a = ctx.createGain(), s = 0.05 + R() * 0.09; o.frequency.setValueAtTime(f0 * (0.9 + R() * 0.3), t); o.frequency.exponentialRampToValueAtTime(f0 * (1.1 + R() * 0.5), t + s * 0.4); o.frequency.exponentialRampToValueAtTime(f0 * (0.8 + R() * 0.2), t + s); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + s * 0.3); a.gain.linearRampToValueAtTime(0, t + s); o.connect(a).connect(pn); o.start(t); o.stop(t + s + 0.01); t += s + 0.03 + R() * 0.09; } }
  let simsekF = null, sonHava = null;
  function kare(dt, cam) {
    if (!ctx || !cam) return; const ex = kulak.x, ez = kulak.z; dinle(cam); const vx = (kulak.x - ex) / Math.max(0.004, dt), vz = (kulak.z - ez) / Math.max(0.004, dt); if (Math.hypot(vx, vz) < 90) { kulak.vx = (kulak.vx || 0) * 0.8 + vx * 0.2; kulak.vz = (kulak.vz || 0) * 0.8 + vz * 0.2; }
    if (havaAd !== sonHava) { sonHava = havaAd; hava(havaAd); }
    if (!acik) return; if (['ogle', 'sabah', 'aksam'].includes(havaAd) && (kusT -= dt) < 0) { kusT = 1.5 + R() * 5; kusOt(); }
    if (havaAd === 'yagmur' && (gokT -= dt) < 0) { gokT = 9 + R() * 14; const u = 0.5 + R() * 2.2; if (simsekF) simsekF(1.3 - u * 0.35); cal('gurle', 1.15 - u * 0.25, null, 1.1 - u * 0.12, u); }
  }

  // ---------- Korna (H): basılı tutulduğu sürece çalar ----------
  const kornalar = {};
  function korna(no, var_, p = null) {
    if (!ctx || !efektG) return; let k = kornalar[no];
    if (!var_ || !acik) { if (k) { k.a.gain.setTargetAtTime(0, ctx.currentTime, 0.025); const o = k.o; setTimeout(() => o.forEach(x => { try { x.stop(); } catch (e) { } }), 260); delete kornalar[no]; } return; }
    const y = p ? yerle(...p) : { g: 0.8, p: 0 };
    if (!k) { const a = ctx.createGain(), f = ctx.createBiquadFilter(), pn = ctx.createStereoPanner ? ctx.createStereoPanner() : null, t0 = [1, 0.94, 1.12, 0.84, 1.06, 0.78][(+no || 0) % 6]; f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = 0.55; a.gain.value = 0; const o = [392, 494].map((h, i) => { const x = ctx.createOscillator(); x.type = 'sawtooth'; x.frequency.value = h * t0 * (1 + i * 0.002); x.connect(f); x.start(); return x; }); let u = f.connect(a); if (pn) u = u.connect(pn); u.connect(efektG); k = kornalar[no] = { a, o, pn }; }
    k.a.gain.setTargetAtTime(0.34 * y.g, ctx.currentTime, 0.015); if (k.pn) k.pn.pan.setTargetAtTime(y.p, ctx.currentTime, 0.05);
  }
  // Düğün konvoyu gibi: dat dat, dat dat dat
  function konvoy(no, p) { [0, 0.26, 0.62, 0.84, 1.06].forEach((t, i) => { setTimeout(() => korna('k' + no, true, p), t * 1000 + no * 90); setTimeout(() => korna('k' + no, false), (t + (i < 2 ? 0.17 : 0.12)) * 1000 + no * 90); }); }

  // ---------- Çarpma: neye çarptığına göre ----------
  function carpma(o, p) {
    const g = Math.min(1.25, (o.guc || 0) / 13), ne = o.ne; if (g < 0.08) return;
    if (o.tip === 'patladi' || ne === 'mayin') return;      // patlamanın kendi sesi var
    if (g > 0.2 && ne !== 'kapan') cal(rasgele('metal1', 'metal2', 'metal3'), g * (ne === 'lastik' ? 0.4 : 1), p, 1.12 - g * 0.2);
    if (ne === 'beton' || ne === 'pres') cal('tok', g, p, 1.1 - g * 0.2); else if (ne === 'ray' || ne === 'celik' || ne === 'gulle') cal('cinla', g * 0.75, p, ne === 'gulle' ? 0.6 : ne === 'ray' ? 0.9 : 1.15); else if (ne === 'lastik') cal('tok', g * 0.9, p, 0.8); else if (ne === 'yer' || ne === 'toprak') cal('toprak', g, p); else if (ne === 'araba') cal('tok', g * 0.6, p, 1.2);
  }

  return {
    baslat, degistir, get acik() { return acik; }, motorBaslat, motorAyarla, motorDurdur, kare, surus, digerleri, korna, konvoy, cal, carpma,
    hava(ad) { havaAd = ad; }, simsek(f) { simsekF = f; }, yavas(k) { yavasK = k; }, seviye(k) { seviyeK = k; if (efektG) efektG.gain.setTargetAtTime(1.15 * k, ctx.currentTime, 0.2); if (donguG && !document.hidden) donguG.gain.setTargetAtTime(k, ctx.currentTime, 0.2); }, sus() { susanlar(n => !n.startsWith('o_')); Object.keys(kornalar).forEach(n => korna(n, false)); },
    tik() { ton(1200, 0.04, 'square', 0.06); },
    kartAl() { ton(520, 0.08, 'triangle', 0.2, 900); ton(900, 0.1, 'sine', 0.15, null, 0.06); gurultu(0.08, 0.15, 3000, 'highpass'); },
    sendeSira() { [660, 880, 1100].forEach((f, i) => ton(f, 0.15, 'triangle', 0.18, null, i * 0.09)); },
    koy() { ton(420, 0.07, 'triangle', 0.14, 620); },
    olmaz() { ton(220, 0.15, 'square', 0.1, 160); },
    don() { ton(800, 0.05, 'triangle', 0.1, 1000); },
    sil() { gurultu(0.3, 0.3, 2500, 'bandpass', 0, 1.5, 500); ton(900, 0.2, 'sine', 0.15, 300); },
    patla(p, g = 1) { cal('patlama', 1.5 * g, p); },
    yay(p) { cal('firlat', 1.1, p); },
    portal(p) { const k = p ? yerle(...p).g : 1; ton(300, 0.7, 'sine', 0.24 * k, 1500); ton(620, 0.7, 'sine', 0.13 * k, 2200, 0.05); gurultu(0.7, 0.16 * k, 2000, 'bandpass', 0, 3, 6000); },
    isin(p) { const k = p ? yerle(...p).g : 1; for (let i = 0; i < 6; i++) ton(260 + i * 70, 0.24, 'sine', 0.16 * k, 380 + i * 90, i * 0.16); },
    turbo() { gurultu(0.6, 0.3, 600, 'bandpass', 0, 1.5, 3500); ton(200, 0.5, 'sawtooth', 0.08, 500); },
    indi(g, p) { if (g < 2.5) return; cal('toprak', Math.min(0.8, g * 0.05), p, 1.25); if (g > 6) cal('tok', Math.min(0.6, g * 0.04), p, 1.3); },
    cakildi(o, p) { if (o.su) cal('su', Math.min(1.3, 0.4 + o.guc / 22), p, 0.95); else { cal('toprak', 1.2, p, 0.85); cal(rasgele('metal1', 'metal2'), Math.min(1.2, o.guc / 16), p, 0.85); } },
    dus() { gurultu(1.1, 0.16, 500, 'bandpass', 0, 0.8, 1700); },
    dogdu(p) { const k = p ? yerle(...p).g : 1; ton(600, 0.12, 'sine', 0.16 * k, 1200); ton(900, 0.15, 'triangle', 0.10 * k, 1800, 0.08); },
    kalkan(p) { const k = p ? yerle(...p).g : 1; [1200, 1600, 2000].forEach((f, i) => ton(f, 0.3, 'sine', 0.15 * k, null, i * 0.04)); cal('cinla', 0.35, p, 1.9); },
    nitro(p) { cal('firlat', 0.55, p, 0.8); }, kolCek() { cal('kolCek', 0.42); }, kolBirak() { cal('kolBirak', 0.34); },
    lastik(p) { cal('lastikPat', 1.2, p); }, kapan(p) { cal('kapan', 1.2, p); }, cam(p, g = 1) { cal(rasgele('cam1', 'cam2'), 0.75 * g, p); },
    metal(p, g = 1) { cal(rasgele('metal1', 'metal3'), 0.3 * g, p, 1.5); }, pres(p) { cal('pres', 1, p); },
    yolOturdu(p) { cal('tasOturdu', 1.6, p); }, tuzakOturdu(p) { cal('tok', 1.3, p, 0.85); cal('cinla', 0.3, p, 0.7); }, sivi(p) { cal('su', 0.6, p, 0.7); },
    fisek(p) { cal('fisek', 1.8, p); }, islik(p) { const k = p ? yerle(...p).g * 2 : 0.6; ton(900, 0.9, 'sine', Math.min(0.10, 0.10 * k), 2600); },
    odul() { [784, 1046, 1318].forEach((f, i) => ton(f, 0.16, 'triangle', 0.16, null, i * 0.06)); },
    geriSayim() { ton(660, 0.25, 'square', 0.13); },
    basla() { ton(1320, 0.6, 'square', 0.15); ton(990, 0.6, 'triangle', 0.1); },
    bitis(birinci) { (birinci ? [523, 659, 784, 1046, 1318] : [523, 659, 784, 1046]).forEach((f, i) => ton(f, 0.3, 'triangle', 0.22, null, i * 0.1)); gurultu(0.6, 0.15, 6000, 'highpass', 0.3); },
    baskasiBitirdi() { ton(880, 0.12, 'sine', 0.12); ton(1100, 0.15, 'sine', 0.1, null, 0.08); },
    kazandi() { [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => ton(f, 0.35, 'triangle', 0.22, null, i * 0.13)); },
    kaybetti() { [392, 330, 262].forEach((f, i) => ton(f, 0.4, 'triangle', 0.2, null, i * 0.18)); },
  };
})();
