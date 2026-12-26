// =============================================================
// Yol Geçen Hanı - 3D SAHNE. Gökyüzü, vadi, yol, tuzak, araba ve efektleri bir araya getirir;
// kameraları (genel bakış, takip, kaput, sürücü gözü, uçan, sinema) yönetir.
// Kurallar ve fizik burada değil (dunya.js, motor.js). Modeller: yol3b, araba3b, tuzak3b, ortam. Efektler: efekt.
// Yön: dünya açısı a için mesh.rotation.y = -a (model +x'e bakar).
// =============================================================

const Sahne = (() => {
  const T = THREE, PI = Math.PI, { kis, yumusak } = Dunya, rnd = (a, b) => a + Math.random() * (b - a);
  const RENKLER = [0xe8413a, 0x2f7de1, 0xf2c12e, 0x34b45a, 0x9a4ae0, 0xff8a1e];
  const RENK_AD = ['Kırmızı', 'Mavi', 'Sarı', 'Yeşil', 'Mor', 'Turuncu'];
  // boya pullarının rengi (gerçek boyaya yakın)
  const PUL = [[0.50, 0.035, 0.025], [0.03, 0.12, 0.45], [0.75, 0.48, 0.03], [0.03, 0.28, 0.08], [0.22, 0.04, 0.42], [0.75, 0.22, 0.02]];
  let scene, camera, D = null, zaman = 0, harita = null, saat = null, farAcik = 0, yolG = [], yolMeshler = [], sonOyunT = 0, ses = null;
  const parcaG = new Map(), arabalar = new Set(), animler = [], imlecler = new Map();
  const cal = (ad, x, y, z, g = 1) => ses && ses(ad, x, y, z, g);
  const _v = new T.Vector3(), _v2 = new T.Vector3(), _q = new T.Quaternion(), _m = new T.Matrix4(), YUK = new T.Vector3(0, 1, 0);

  // ================= Kurulum ve yükleme =================
  function kur(kanvas) {
    Gorsel.kur(kanvas); scene = new T.Scene(); camera = new T.PerspectiveCamera(62, 1, 0.25, 3200);
    Doku.gurultuKur(); Gorsel.gunesKur(scene); Gok.kur(scene); Ortam.kur(scene); scene.add(Ortam.yagmurKur()); Efekt.kur(scene);
    Gorsel.degisince((A, eski) => { if (D && (A.agac !== eski.agac || A.ot !== eski.ot || A.uzakAgac !== eski.uzakAgac)) Ortam.yolaGore(D); if (saat) { const s = saat; saat = null; havaAyarla(s); } boyutla(); });
    Gorsel.onarinca(() => { Doku.gurultuKur?.(); Doku.yenile?.(); Gok.unut?.(); Ortam.onar?.(); if (saat) { const s = saat; saat = null; havaAyarla(s); } });
    addEventListener('resize', boyutla); boyutla();
  }
  function boyutla() { const w = innerWidth, h = innerHeight; if (!(w > 0 && h > 0)) return; Gorsel.boyutla(false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  const nefes = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });
  // Ağır hazırlık parça parça yapılır; f(oran 0..1, yazı) ilerlemeyi gösterir
  async function yukle(ortamAd, st, f) {
    const is = [], ekle = (yazi, n, g) => is.push({ yazi, n, g });
    [['asfalt', 'Asfalt dökülüyor'], ['beton', 'Beton karılıyor'], ['cimen', 'Çimenler ekiliyor'], ['toprak', 'Toprak eleniyor'], ['kaya', 'Kayalar yontuluyor'], ['tuf', 'Peri bacaları oyuluyor'], ['kabuk', 'Ağaçlar dikiliyor'], ['metal', 'Çelik dövülüyor'], ['buz', 'Buzlar donduruluyor'], ['camur', 'Çamur karılıyor']].forEach(([ad, y]) => ekle(y, 1, () => { if (Doku.TARIF[ad]) Doku.pisir(ad); Gorsel.ren.getContext().flush(); }));
    ekle('Gökyüzü boyanıyor', 3, async () => { const h = Gok.hazirla(st, 32); if (h) { while (!h.adim(32)) { Gorsel.ren.getContext().flush(); await nefes(); } } });
    ekle('Arabalar boyanıyor', 2, () => Araba3B.kur(scene)); ekle('Tuzaklar kuruluyor', 1, () => { Tuzak3B.matKur(); Yol3B.matKur(); });
    ekle('Vadi şekilleniyor', 2, () => { });
    const top = is.reduce((s, i) => s + i.n, 0) + 6; let n = 0; for (const i of is) { f(n / top, i.yazi); await nefes(); await i.g(); n += i.n; }
    f(n / top, 'Yollar cilalanıyor'); await nefes(); ortamKur(ortamAd, st);
    return async d => {      // ilk pist kurulduktan sonra: bütün gölgelendiriciler önceden derlenir, oyun ortasında takılma olmaz
      yolGuncelle(d); f((n + 1) / top, 'Motorlar ısınıyor'); await nefes();
      const g = new T.Group(); g.visible = false; let i = 0; for (const tur of Object.keys(Dunya.TURLER)) { if (Dunya.TURLER[tur].kisisel || tur === 'silgi' || tur === 'bomba') continue; const o = Tuzak3B.yap({ id: 'v' + tur, tur, x: 0, y: 0, z: 0, r: 0 }, null); g.add(o.g); if (++i % 4 === 0) await nefes(); }
      const A = Araba3B.yap(0, null, ''); g.add(A.g); const hl = new T.Mesh(new T.PlaneGeometry(1, 1), holo(0x5aff7a)); g.add(hl); scene.add(g);
      const ren = Gorsel.ren, dene = async (s, h) => { if (!ren.compileAsync) return; ren.setRenderTarget(h || null); let p; try { p = ren.compileAsync(s, camera); } catch (e) { p = null; } ren.setRenderTarget(null); if (p) await Promise.race([p, new Promise(r => setTimeout(r, 15000))]); };
      f((n + 2) / top, 'Motorlar ısınıyor'); await dene(scene, Gorsel.hedefler?.ana); f((n + 5) / top, 'Işıklar yakılıyor'); await nefes(); await dene(Gorsel.ekSahne, Gorsel.hedefler?.renk); scene.remove(g); Araba3B.sil(A); hl.geometry.dispose(); f(1, 'Hazır!'); await nefes();
    };
  }

  // ================= Harita, saat, hava =================
  const CEVRE = { sabah: [0.23, 0.23, 0.26], ogle: [0.30, 0.33, 0.38], aksam: [0.21, 0.18, 0.19], yagmur: [0.21, 0.23, 0.25], gece: [0.018, 0.022, 0.034] };
  const saatEkle = [];
  function havaAyarla(st) {
    if (saat === st && scene.environment) return; saat = st; simG = 0; pozA = null; const S = Gok.SAATLER[st] || Gok.SAATLER.ogle, kan = harita === 'kanyon', O = Gorsel.ORTAK;
    scene.environment = Gok.ayarla(st, kan ? [0.42, 0.32, 0.22] : [0.20, 0.24, 0.12]); O.zYagmur.value = S.yagmur ? 1 : 0; O.zIslak.value = S.yagmur ? 1 : 0; O.zToz.value.setRGB(...(kan ? [0.62, 0.47, 0.31] : [0.42, 0.33, 0.22]));
    farAcik = S.gece ? 1 : S.yagmur ? 0.6 : st === 'aksam' ? 0.55 : 0; Yol3B.gece(S.gece ? 1 : st === 'aksam' ? 0.45 : S.yagmur ? 0.30 : 0);
    Efekt.ortam({ gece: !!S.gece, harita, cevre: new T.Color(...(CEVRE[st] || CEVRE.ogle)) }); Gorsel.golgeYenile(); saatEkle.forEach(f => f(st));
  }
  function ortamKur(ortamAd, st) { harita = ortamAd; const s = st || saat || 'ogle'; saat = null; havaAyarla(s); Efekt.temizle(true); }

  // ================= Temizlik =================
  function temizle(o) { o.traverse(c => { if (c.isInstancedMesh) c.dispose(); if (c.geometry && !c.geometry.userData.paylasimli) c.geometry.dispose(); const l = c.material ? (Array.isArray(c.material) ? c.material : [c.material]) : []; l.forEach(m => { if (m.userData.paylasimli || m.userData.kutuphane) return; if (c.isSprite && m.map) m.map.dispose(); if (c.isSprite || m.userData.tek) m.dispose(); }); }); }
  function animle(sure, f, bitis) { const a = { t: 0, sure, f, bitis }; animler.push(a); f(0); return a; }

  // ================= Yol =================
  function yolSil(g) { scene.remove(g); temizle(g); }
  function yolGuncelle(d, yeni = []) {
    D = d; Efekt.dunya(d); yolG.forEach(yolSil); yolG = []; Ortam.yolaGore(d); Yol3B.cizgiler(d); const Y = new Set(yeni.filter(i => i < d.yol.segmentler.length));
    const a = Yol3B.yap(d, si => !Y.has(si)); scene.add(a); yolG.push(a);
    if (Y.size) {      // yeni yol parçası yukarıdan inip yerine oturur
      const b = Yol3B.yap(d, si => Y.has(si)); scene.add(b); yolG.push(b); const C = d.cizgi.filter(p => Y.has(p.si) && !p.bosluk), H = 15;
      animle(0.85, k => { b.position.y = H * (1 - k * k); }, () => { b.position.y = 0; for (let i = 0; i < C.length; i += 2) { const p = C[i], h = p.w / 2; for (const s of [-1, 1]) Efekt.toz(p.x - p.fz * h * s, p.y + 0.05, p.z + p.fx * h * s, 1.6, { guc: 1.1, a: 0.30, vx: -p.fz * s * 2.6, vz: p.fx * s * 2.6 }); } const o = C[C.length >> 1] || C[0]; if (o) { sarsinti(0.5, o.x, o.z); cal('yolOturdu', o.x, o.y, o.z); } Gorsel.golgeYenile(); });
    }
    yolMeshler = []; yolG.forEach(g => g.traverse(m => { if (m.isMesh && m.userData.yol === 1) yolMeshler.push(m); })); Gorsel.golgeYenile();
  }
  const dunyaAyarla = d => { D = d; Efekt.dunya(d); };
  function yolKutusu(d, i0 = 0) {
    const k = { x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9, y1: 0 }; for (let i = i0; i < d.cizgi.length; i++) { const p = d.cizgi[i]; k.x0 = Math.min(k.x0, p.x); k.x1 = Math.max(k.x1, p.x); k.z0 = Math.min(k.z0, p.z); k.z1 = Math.max(k.z1, p.z); k.y1 = Math.max(k.y1, p.y); }
    k.cx = (k.x0 + k.x1) / 2; k.cz = (k.z0 + k.z1) / 2; return k;
  }
  let yolHay = null;
  function yolHayalet(dizi, tur) { if (yolHay) { scene.remove(yolHay); yolHay.geometry.dispose(); yolHay.material.dispose(); yolHay = null; } if (!dizi || !tur) return; const { ekler } = Dunya.uygunYol(dizi, tur), d2 = Dunya.kur(harita, [...dizi, ...ekler], []), n = dizi.length; yolHay = Yol3B.hayalet(d2, si => si > n, 0x4affa0); scene.add(yolHay); }

  // ================= Tuzaklar =================
  const SIVI = { yag: 1, bal: 1, buz: 1 };
  function parcaEkle(p, dusur = true) {
    parcaSil(p.id, false); const o = Tuzak3B.yap(p, D); scene.add(o.g); parcaG.set(p.id, o); Tuzak3B.guncelle(o, sonOyunT, 0.016); const y0 = o.g.position.y; if (!dusur) return;
    if (SIVI[p.tur]) { animle(0.9, k => { const e = 1 - (1 - k) ** 3; o.g.scale.set(0.05 + 0.95 * e, 1, 0.05 + 0.95 * e); }, () => o.g.scale.set(1, 1, 1)); cal('sivi', p.x, y0, p.z); if (p.tur === 'bal') Efekt.camurSicra(p.x, y0, p.z, 0, 0, 26); else if (p.tur === 'yag') Efekt.damla(p.x, y0 + 0.3, p.z, 26, { renk: [0.01, 0.009, 0.008], a: 1, hiz: 4, boy: 0.05 }); else Efekt.buzKir(p.x, y0, p.z, 0, 0, 20); return; }
    const H = 9, vur = () => { Efekt.halka(p.x, y0 + 0.05, p.z, 0.75); Efekt.kivilcim(p.x, y0 + 0.15, p.z, 12, { hiz: 4 }); sarsinti(0.35, p.x, p.z); cal('tuzakOturdu', p.x, y0, p.z); };
    let v = false; animle(0.95, k => { const t = k * 0.95; let y; if (t < 0.62) y = H * (1 - (t / 0.62) ** 2); else { if (!v) { v = true; vur(); } const u = (t - 0.62) / 0.33; y = 0.32 * Math.max(0, 4 * u * (1 - u)); } o.g.position.y = y0 + y; }, () => { o.g.position.y = y0; if (!v) vur(); });
  }
  // efekt: true sökülür (vinçle havalanır) · 'patla' savrulur (px,pz: patlamanın yeri) · false sessizce kalkar
  function parcaSil(id, efekt = true, px, pz) {
    const o = parcaG.get(id); if (!o) return; parcaG.delete(id); const p = o.p, y = p.y || 0; if (!efekt) { Tuzak3B.sil(o); return; }
    if (efekt === 'patla' && !SIVI[p.tur]) {      // patlamayla savrulan tuzak gerçek bir cisim gibi yuvarlanır
      const B = { duvar: [3, 0.48, 0.36], korkuluk: [4.4, 0.4, 0.2], blok: [1.3, 0.85, 1.3], cekic: [0.7, 3.8, 5.9], pres: [1.2, 3.5, 5.9], pervane: [0.7, 1.4, 0.7], ruzgar: [2.2, 2.3, 1.2], rampa: [2.6, 0.45, 2.1] }[p.tur] || [0.8, 0.15, 0.8], k = new T.Group(); k.position.set(p.x, y + B[1], p.z); k.quaternion.copy(o.g.quaternion); if (p.tur === 'ruzgar') { _v.set(0, 0, -6.4).applyQuaternion(k.quaternion); k.position.add(_v); o.g.position.set(0, -B[1], 6.4); } else o.g.position.set(0, -B[1], 0); o.g.quaternion.identity(); k.add(o.g);
      const dx = p.x - (px ?? p.x + rnd(-1, 1)), dz = p.z - (pz ?? p.z + rnd(-1, 1)), l = Math.hypot(dx, dz) || 1, g = rnd(6, 10); const e = Efekt.enkaz(k, [dx / l * g, rnd(8, 13), dz / l * g], [rnd(-4, 4), rnd(-3, 3), rnd(-4, 4)], B, { omur: 7, ses: (g2, q) => cal('metal', q.x, q.y, q.z, g2) }); if (e) e.bit = () => Tuzak3B.sil(o); return;
    }
    if (SIVI[p.tur]) { animle(0.5, k => o.g.scale.set(1 - k * 0.98, 1, 1 - k * 0.98), () => Tuzak3B.sil(o)); return; }
    Efekt.kivilcim(p.x, y + 0.3, p.z, 16); Efekt.toz(p.x, y + 0.1, p.z, 8, { guc: 1.2 }); const y0 = o.g.position.y; animle(0.85, k => { o.g.position.y = y0 + 16 * k * k; o.g.rotation.y += 0.01; }, () => Tuzak3B.sil(o));
  }
  function parcalariTemizle() { [...parcaG.keys()].forEach(id => parcaSil(id, false)); }
  function mayinDurum(id, kapali) { const o = parcaG.get(id); if (!o) return; if (o.mayin) o.g.visible = !kapali; if (o.cene) o.kapali = kapali; }
  function yayBas(x, z) { let en = null, ed = 3; parcaG.forEach(o => { if (o.ust) { const u = Math.hypot(o.p.x - x, o.p.z - z); if (u < ed) { ed = u; en = o; } } }); if (en) en.yayT = 0.7; }

  // ================= Yerleştirme hayaleti, imleçler =================
  const holoD = new Map();
  function holo(renk, guc = 1) {
    const k = renk + ':' + guc; let m = holoD.get(k); if (m) return m;
    m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { zRenk: { value: new T.Color(renk) }, zZaman: Gorsel.ORTAK.zZaman, zGuc: { value: guc } },
      vertexShader: 'varying vec3 vN, vV, vP; void main() { vec4 p = vec4( position, 1.0 ); vec3 n = normal;\n#ifdef USE_INSTANCING\n p = instanceMatrix * p; n = mat3( instanceMatrix ) * n;\n#endif\n vec4 m = modelViewMatrix * p; vN = normalMatrix * n; vV = - m.xyz; vP = ( modelMatrix * p ).xyz; gl_Position = projectionMatrix * m; }',
      fragmentShader: 'varying vec3 vN, vV, vP; uniform vec3 zRenk; uniform float zZaman, zGuc; void main() { float f = 1.0 - abs( dot( normalize( vN ), normalize( vV ) ) ), s = 0.5 + 0.5 * sin( vP.y * 20.0 - zZaman * 7.0 ); gl_FragColor = vec4( zRenk * ( 0.40 + 1.5 * f * f + 0.22 * s ) * zGuc, clamp( 0.34 + 0.5 * f, 0.0, 0.9 ) );\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
    m.userData.paylasimli = true; holoD.set(k, m); return m;
  }
  const holoYap = (g, m) => { g.traverse(x => { if (x.isMesh) { x.material = m; x.castShadow = false; x.receiveShadow = false; x.renderOrder = 6; } }); return g; };
  function modelSil(o) { scene.remove(o.g); Tuzak3B.sil(o); }
  let hay = null, vurg = null;
  function halkaYap(renk, R) { const g = new T.Group(), m = o => Object.assign(new T.MeshBasicMaterial({ color: renk, transparent: true, opacity: o, side: T.DoubleSide, depthWrite: false, toneMapped: false }), { userData: { tek: true } }); const a = new T.Mesh(new T.RingGeometry(R - 0.35, R, 64), m(0.9)), b = new T.Mesh(new T.CircleGeometry(R - 0.35, 64), m(0.16)); for (const x of [a, b]) { x.rotation.x = -PI / 2; x.position.y = 0.25; x.renderOrder = 6; g.add(x); } return g; }
  function hayaletAyarla(tur, x, y, z, r, gecerli) {
    if (!tur) { if (hay) { hay.model ? modelSil(hay.model) : (scene.remove(hay.g), temizle(hay.g)); hay = null; } vurgula([]); return; }
    const renk = gecerli ? 0x3aff6a : 0xff3a2a;
    if (tur === 'silgi' || tur === 'bomba') { const k = tur + gecerli; if (!hay || hay.k !== k) { hayaletAyarla(null); const g = halkaYap(renk, tur === 'silgi' ? Dunya.SILGI_R : Dunya.BOMBA_R), ik = etiketYap(tur === 'silgi' ? '🔧' : '💣', '#0000', 64); ik.position.y = 3; g.add(ik); scene.add(g); hay = { g, k }; } hay.g.position.set(x, y + 0.05, z); return; }
    const k = [tur, gecerli, x.toFixed(2), y.toFixed(2), z.toFixed(2), r.toFixed(2)].join(); if (hay?.k === k) return; if (hay && !hay.model) hayaletAyarla(null);
    if (hay && hay.tur === tur && zaman - hay.t < 0.05) { hay.model.g.position.set(x, y, z); hay.model.g.rotation.y = -r; return; }
    if (hay) modelSil(hay.model); const o = Tuzak3B.yap({ id: 'hayalet', tur, x, y, z, r }, D); holoYap(o.g, holo(renk, 0.9)); scene.add(o.g); Tuzak3B.guncelle(o, zaman, 0.016); hay = { model: o, g: o.g, k, tur, t: zaman };
  }
  // sökülecek / patlayacak tuzaklar kırmızı yanar
  function vurgula(ids) {
    const k = ids.slice().sort().join(); if (vurg?.k === k) return; if (vurg) { vurg.L.forEach(modelSil); vurg = null; } if (!ids.length) return;
    vurg = { k, L: ids.map(id => parcaG.get(id)).filter(Boolean).map(a => { const o = Tuzak3B.yap({ ...a.p }, D); holoYap(o.g, holo(0xff2010, 1.6)); o.g.scale.setScalar(1.015); scene.add(o.g); return o; }) };
  }
  // öteki oyuncuların tuzak imleçleri
  function imlecAyarla(no, tur, x, y, z, r) {
    let o = imlecler.get(no); if (!tur) { if (o) { imlecSil(o); imlecler.delete(no); } return; }
    if (!o || o.tur !== tur) { if (o) imlecSil(o); const renk = RENKLER[no % 6], g = new T.Group(), ic = tur === 'silgi' || tur === 'bomba' ? null : Tuzak3B.yap({ id: 'im' + no, tur, x: 0, y: 0, z: 0, r: 0 }, null); if (ic) { holoYap(ic.g, holo(renk, 0.9)); g.add(ic.g); } const ok = new T.Mesh(new T.ConeGeometry(0.55, 1.4, 20), holo(renk, 1.4)); ok.rotation.x = PI; g.add(ok); o = { g, tur, ic, ok, x, y, z }; scene.add(g); imlecler.set(no, o); }
    Object.assign(o, { hx: x, hy: y, hz: z, hr: r });
  }
  function imlecSil(o) { scene.remove(o.g); if (o.ic) Tuzak3B.sil(o.ic); o.ok.geometry.dispose(); }
  function imlecleriTemizle() { imlecler.forEach(imlecSil); imlecler.clear(); }

  // ================= Kart resimleri =================
  // Açılıştan sonra arka planda iner; seçim ekranında beklemeden görünür
  const RESIM = new Map();
  async function resimleriYukle() {
    const L = [...Dunya.YOL_KARTLARI, ...Object.keys(Dunya.YOLLAR).filter(k => !Dunya.YOL_KARTLARI.includes(k))].map(k => 'yol-' + k).concat(Object.keys(Dunya.TURLER).map(k => 'tuzak-' + k));
    const is = async () => { while (L.length) { const ad = L.shift(); try { const c = await fetch(`kartlar/${ad}.webp`); if (c.ok) RESIM.set(ad, URL.createObjectURL(await c.blob())); } catch (e) { } } };
    await Promise.all([is(), is(), is()]);
  }

  // ================= Yazı etiketi (katman 1: film efektinden etkilenmez) =================
  function etiketYap(yazi, renk, boy = 40) {
    const c = document.createElement('canvas'), g = c.getContext('2d'), F = `900 ${boy}px Overpass, "Segoe UI", sans-serif`; g.font = F; const w = Math.ceil(g.measureText(yazi).width) + boy; c.width = w; c.height = boy * 1.6; g.font = F; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (renk !== '#0000') { g.fillStyle = 'rgba(10,12,16,.62)'; g.beginPath(); g.roundRect(2, 2, w - 4, c.height - 4, boy * 0.42); g.fill(); g.fillStyle = renk; g.beginPath(); g.roundRect(boy * 0.22, c.height - boy * 0.30, w - boy * 0.44, boy * 0.14, boy * 0.07); g.fill(); }
    g.fillStyle = '#fff'; g.fillText(yazi, w / 2, c.height / 2 - (renk !== '#0000' ? boy * 0.06 : -2)); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const sp = new T.Sprite(new T.SpriteMaterial({ map: t, depthTest: false, transparent: true, toneMapped: false })), k = 0.0125 * boy / 40; sp.userData.b = [w * k, c.height * k]; sp.scale.set(w * k, c.height * k, 1); sp.renderOrder = 10; sp.layers.set(1); return sp;
  }

  // ================= Arabalar =================
  let kalkanG = null, kalkanM = null;
  function kalkanMat() { return kalkanM ||= Object.assign(new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { zZaman: Gorsel.ORTAK.zZaman }, vertexShader: 'varying vec3 vP, vN, vV; void main() { vP = position; vec4 m = modelViewMatrix * vec4( position, 1.0 ); vN = normalMatrix * normal; vV = - m.xyz; gl_Position = projectionMatrix * m; }', fragmentShader: 'varying vec3 vP, vN, vV; uniform float zZaman; float alt( vec2 p ) { p = abs( p ); return max( dot( p, vec2( 0.5, 0.8660254 ) ), p.x ); } void main() { float f = 1.0 - abs( dot( normalize( vN ), normalize( vV ) ) ); vec2 u = vec2( atan( vP.z, vP.x ) * 2.2, vP.y * 2.4 ) * 1.6, s = vec2( 1.0, 1.7320508 ), a = mod( u, s ) - s * 0.5, b = mod( u - s * 0.5, s ) - s * 0.5; float d = 0.5 - min( alt( a ), alt( b ) ), k = smoothstep( 0.06, 0.0, d ); float g = 0.5 + 0.5 * sin( vP.y * 6.0 - zZaman * 4.0 ); gl_FragColor = vec4( vec3( 0.12, 0.62, 1.0 ) * ( pow( f, 2.2 ) * 1.5 + k * ( 0.10 + 0.35 * g * f ) ) * 1.2, 1.0 ); }' }), { userData: { paylasimli: true } }); }
  function arabaYap(no, ad, etiket = true) {
    const A = Araba3B.yap(no, null, ad); scene.add(A.g); arabalar.add(A); A.pul = PUL[no % 6]; A.et = null; if (etiket) { A.et = etiketYap(ad, '#' + RENKLER[no % 6].toString(16).padStart(6, '0')); scene.add(A.et); } if (yansima) yansimaTak(A); return A;
  }
  function arabaSil(A) { Efekt.arabaBitti(A); if (A.et) { scene.remove(A.et); temizle(A.et); } if (A.kalkan) A.kalkan = null; Araba3B.sil(A); arabalar.delete(A); if (kam.A === A) kam.A = null; }
  // Tekerleklerin yay payı: ağdan gelen arabada yolun altındaki yüksekliğinden bulunur
  const _tek = [0, 0, 0, 0];
  function tekHesap(A, s) { const M = A.g.matrix; for (let i = 0; i < 4; i++) { const [tx, tz] = Dunya.TEKER[i]; _v.set(tx, 0, tz).applyMatrix4(M); const z = D && Dunya.zemin(D, _v.x, _v.z, _v.y + 0.5, 0.05); _tek[i] = z ? kis(z.h - _v.y, -0.10, 0.15) : -0.10; } return _tek; }
  // s: { x,y,z,q,a,vx,vy,vz,direk,hasar,havada,dus,bitti,turboT,kayiyor,kalkan,yerde,hayalet,fren,patinaj,patlakT,nitroYaniyor,tek? }
  function arabaGuncelle(A, s, dt) {
    A.s = s; const c = Math.cos(s.a), n = Math.sin(s.a); s.hizI = s.vx * c + s.vz * n; s.gece = farAcik ? 1 : 0; const tk = s.tek; if (!tk) s.tek = A.g.matrix && A.uz < 60 && !s.havada ? tekHesap(A, s) : [-0.05, -0.05, -0.05, -0.05];
    const ez = A.ezT > 0 ? (A.ezT -= dt, 1) : 0; Araba3B.guncelle(A, s, dt, camera.position); if (!tk) s.tek = undefined;
    A.g.visible = !(s.ufo && A.kacT > 0.9); if (s.ufo) { A.kacT = (A.kacT || 0) + dt; } else A.kacT = 0;
    if (!!s.hayalet !== !!A.hayaletMi) { A.hayaletMi = !!s.hayalet; for (const k in A.par) { const m = A.par[k].m; if (A.hayaletMi) { m.userData.asil = m.material; m.material = holo(0x8ab8ff, 0.75); m.castShadow = false; } else if (m.userData.asil) { m.material = m.userData.asil; m.castShadow = k !== 'parca' && k !== 'far' && k !== 'cam'; } } if (!A.hayaletMi) A.kask.visible = true; } if (A.hayaletMi) { A.kask.visible = false; A.aynaSol.visible = A.aynaSag.visible = false; A.direkG.visible = false; Araba3B.gizle(A); }
    if (s.kalkan > 0 && !A.kalkan) { kalkanG ||= (() => { const g = new T.IcosahedronGeometry(1, 5); g.scale(2.75, 1.45, 1.65); g.translate(0, 0.72, 0); g.userData.paylasimli = true; return g; })(); A.kalkan = new T.Mesh(kalkanG, kalkanMat()); A.kalkan.renderOrder = 7; A.g.add(A.kalkan); } if (A.kalkan) { A.kalkan.visible = s.kalkan > 0; }
    Efekt.araba(A, s, dt);
  }
  // Arabanın üstündeki isim: kamera yerini aldıktan sonra ayarlanır, yoksa kamera atladığında bir kare dev gibi görünür
  function isimGuncelle(A, s) { const u = camera.position.distanceTo(A.g.position), k = kis(u / 22, 0.34, 2.4); A.et.position.set(s.x, s.y + 1.95 + k * 0.40, s.z); A.et.scale.set(A.et.userData.b[0] * k, A.et.userData.b[1] * k, 1); A.et.visible = !A.etGizli && !s.bitti && u < 150 && A !== kam.A && A.g.visible; A.et.material.opacity = kis((150 - u) / 40, 0, 1) * kis((u - 4.2) / 3.2, 0, 1); }
  const CAMYER = [[0.78, 1.18, 0], [-1.42, 1.12, 0], [-0.25, 1.16, -0.74], [-0.25, 1.16, 0.74]], PARBOY = { tOn: [0.22, 0.24, 0.84], tAr: [0.22, 0.24, 0.84], kaput: [0.52, 0.05, 0.66], aynaSol: [0.07, 0.07, 0.11], aynaSag: [0.07, 0.07, 0.11] };
  const yerelden = (A, p) => _v.set(...p).applyMatrix4(A.g.matrixWorld);
  // Bir arabanın aldığı darbe: kaporta ezilir, cam kırılır, parça kopar, efekt çıkar. o: fizik olayı
  function darbe(A, o, efekt = true) {
    const s = A.s || { vx: 0, vz: 0, vy: 0 }; if (A.hayaletMi) return; A.g.updateMatrixWorld();
    if (o.lx !== undefined && o.guc) {
      const l = Araba3B.hasarVer(A, o); for (const [ne, ad] of l) {
        if (ne === 'cam') { const p = yerelden(A, CAMYER[ad]); if (efekt) { Efekt.camKir(p.x, p.y, p.z, s.vx, s.vz, ad === 0 ? 34 : 24); cal('cam', p.x, p.y, p.z, 1); } }
        else if ((ne === 'far' || ne === 'stop') && efekt) { const p = yerelden(A, [ne === 'far' ? 1.95 : -1.95, 0.68, ad ? 0.62 : -0.62]); Efekt.camKir(p.x, p.y, p.z, s.vx, s.vz, 9); cal('cam', p.x, p.y, p.z, 0.35); }
        else if (ne === 'kop') parcaKopar(A, ad, o, efekt); }
    }
    if (efekt && o.guc) { _v2.set(o.lnx || 0, 0, o.lnz || 0).applyQuaternion(A.g.quaternion); Efekt.carpma({ ...o, nx: o.nx ?? _v2.x, nz: o.nz ?? _v2.z }, { renk: A.pul, vx: s.vx, vz: s.vz }); }
  }
  function parcaKopar(A, ad, o, efekt = true) {
    const n = Araba3B.kopar(A, ad); if (!n || !efekt) { n?.traverse(x => { if (x.isMesh && x.userData.ozel) x.geometry.dispose(); }); return; } const s = A.s || { vx: 0, vz: 0, vy: 0 }, g = kis((o.guc || 8) / 12, 0.5, 1.6); _v2.set(ad === 'tAr' ? -1 : ad === 'tOn' ? 0.4 : 0.1, 0, ad === 'aynaSol' ? -1 : ad === 'aynaSag' ? 1 : rnd(-0.4, 0.4)).applyQuaternion(A.g.quaternion);
    Efekt.enkaz(n, [s.vx * 0.72 + _v2.x * 2.5 * g + rnd(-1, 1), (ad === 'kaput' ? 6.5 : 3.2) * g + Math.max(0, s.vy || 0) * 0.5, s.vz * 0.72 + _v2.z * 2.5 * g + rnd(-1, 1)], [rnd(-7, 7), rnd(-6, 6), rnd(-8, 8)], PARBOY[ad] || [0.2, 0.1, 0.2], { ses: (q, p) => cal('metal', p.x, p.y, p.z, q * (ad.startsWith('ayna') ? 0.4 : 1)) }); cal('kopma', n.position.x, n.position.y, n.position.z, g);
  }
  function onar(A, efekt = true) { Araba3B.onar(A, efekt); if (A.ef) { A.ef.camur = 0; A.ef.yag = 0; } if (efekt && A.s) { const { x, y, z } = A.s; Efekt.halka(x, y + 0.05, z, 0.55, [0.55, 0.62, 0.66], 0.26); Efekt.parilti(x, y + 0.7, z, 0x8adfff, 16, { yay: 1.9 }); } }

  // Arabaların boyasında çevre yansısın: yarış başında yolun ortasından fotoğraf çekilir
  let yansima = null; const yansimaTak = A => { for (const k of ['govde', 'kaput', 'tOn', 'tAr', 'cam']) if (A.mat?.[k]) A.mat[k].envMap = yansima; };
  function yansimaCek(x, y, z) { if (!Gorsel.yansimaCek || !['yuksek', 'ultra'].includes(Gorsel.kalite)) return; const giz = [...[...arabalar].map(a => a.g), ...(Araba3B.TEK.m || [])]; try { yansima = Gorsel.yansimaCek(scene, _v.set(x, y + 1.3, z), giz); arabalar.forEach(yansimaTak); } catch (e) { console.warn('yansıma', e); } }

  // Gece farları: kameraya en yakın 6 araba yolu aydınlatır
  function farlar() {
    const O = Gorsel.ORTAK; if (!farAcik) { O.zFarN.value = 0; return; } const L = []; arabalar.forEach(A => { const s = A.s; if (!s || !A.g.visible || s.dus && s.y < Dunya.SU_Y + 1 || A.hayaletMi) return; const f = A.u.zFarSag.value, g = (f.x + f.y) / 2; if (g < 0.05) return; L.push([A.g.position.distanceToSquared(camera.position), A, g]); }); L.sort((a, b) => a[0] - b[0]); const n = Math.min(6, L.length); O.zFarN.value = n;
    for (let i = 0; i < n; i++) { const [, A, g] = L[i], p = O.zFarP.value[i]; _v.set(1.95, 0.90, 0).applyMatrix4(A.g.matrix); p.set(_v.x, _v.y, _v.z, 34 * g * (saat === 'gece' ? 1 : 0.7)); O.zFarD.value[i].set(1, -0.05, 0).transformDirection(A.g.matrix); }
  }

  // ================= Kamera =================
  // genel: yukarıdan eğik bakış (kurma ve yerleştirme) · takip/kaput/kokpit: yarış · ucan: serbest bakış · sinema: menü ve tekrar
  const kam = { mod: 'genel', gYaw: PI * 0.5, gPitch: 0.72, x: 0, y: 40, z: 40, hx: 0, hy: 0, hz: 0, sars: 0, hedef: null, A: null, yaw: 0, odak: { x: 30, y: 0, z: 0 }, uzak: 80, kayX: 0, kayZ: 0, yakin: 1, tip: 'takip', fov: 62, ySon: 0, hizS: 0, ani: true, sin: null, nit: 0, gec: null, yanKay: 0, yanS: 0 };
  try { const t = localStorage.getItem('or.kamera'); if (['takip', 'uzak', 'kaput', 'kokpit'].includes(t)) kam.tip = t; } catch (e) { }
  function kameraGenel(odak, uzak) { kam.mod = 'genel'; kokpitKapat(); if (odak) kam.odak = { ...odak }; if (uzak) kam.uzak = uzak; kam.kayX = kam.kayZ = 0; kam.yakin = 1; }
  // Bütün pist, tabelaların ve düğmelerin arasında kalan boşluğa tam sığsın
  function kameraPistiGoster(d) {
    const k = yolKutusu(d), dar = camera.aspect < 0.9, tY = Math.tan((dar ? 37 : 30) * PI / 180), tX = tY * camera.aspect, cy = Math.cos(kam.gYaw), sy = Math.sin(kam.gYaw), cp = Math.cos(kam.gPitch), sp = Math.sin(kam.gPitch);
    const f = [-cp * cy, -sp, -cp * sy], r = [sy, 0, -cy], u = [-sp * cy, cp, -sp * sy], [X0, X1, Y0, Y1] = dar ? [-0.88, 0.88, -0.42, 0.66] : [-0.74, 0.86, -0.50, 0.68], C = d.cizgi, o = { x: k.cx, y: k.y1 * 0.4, z: k.cz }; let U = Math.max(38, (k.x1 - k.x0) / tX, (k.z1 - k.z0) / tY) * 0.8;
    for (let n = 0; n < 9; n++) {
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < C.length; i += 3) { const a = C[i].x - o.x + f[0] * U, b = C[i].y - o.y + f[1] * U, c = C[i].z - o.z + f[2] * U, z = Math.max(4, a * f[0] + b * f[1] + c * f[2]), x = (a * r[0] + c * r[2]) / (z * tX), y = (a * u[0] + b * u[1] + c * u[2]) / (z * tY), px = 6 / (z * tX), py = 6 / (z * tY); x0 = Math.min(x0, x - px); x1 = Math.max(x1, x + px); y0 = Math.min(y0, y - py); y1 = Math.max(y1, y + py); }
      const mx = ((x0 + x1) - (X0 + X1)) / 2 * U * tX, my = ((y0 + y1) - (Y0 + Y1)) / 2 * U * tY / sp; o.x += r[0] * mx - cy * my; o.z += r[2] * mx - sy * my; U = Math.max(38, U * kis(Math.max((x1 - x0) / (X1 - X0), (y1 - y0) / (Y1 - Y0)), 0.5, 2) ** 0.85);
    }
    kameraGenel(o, U);
  }
  const kameraKaydir = (dx, dz) => { kam.kayX += dx; kam.kayZ += dz; };
  const kameraDondur = (dx, dy) => { kam.gYaw -= dx * 0.007; kam.gPitch = kis(kam.gPitch + dy * 0.005, 0.12, 1.45); };
  const kameraYakinlas = k => { kam.yakin = kis(kam.yakin * k, 0.25, 4); };
  function kameraUcan(poz, yaw, pitch, fov) { kam.mod = 'ucan'; kokpitKapat(); kam.ucan = { poz, yaw, pitch, fov }; }
  // hedef: arabanın durumu (x,y,z,a,q,vx…), A: modeli (kaput ve sürücü gözü için gerekli)
  function kameraTakip(hedef, ani, A) { kam.mod = 'takip'; kam.hedef = hedef; if (A !== undefined) { kokpitKapat(); kam.A = A; } if (ani) { kam.yaw = hedef.a; kam.ani = true; kam.ySon = hedef.y; } }
  function kameraTip(t) { const L = ['takip', 'uzak', 'kaput', 'kokpit']; kam.tip = t || L[(L.indexOf(kam.tip) + 1) % L.length]; kam.ani = true; kokpitKapat(); try { localStorage.setItem('or.kamera', kam.tip); } catch (e) { } return { takip: '🎥 Yakın takip', uzak: '🚁 Uzak takip', kaput: '🏎️ Kaput', kokpit: '🧑‍✈️ Sürücü gözü' }[kam.tip]; }
  // Kamera kip değiştirirken bulunduğu yerden yeni yerine süzülerek geçsin
  function kameraGec(sure) { kam.gec = { t: 0, sure, x: kam.x, y: kam.y, z: kam.z, hx: kam.hx, hy: kam.hy, hz: kam.hz }; }
  function kokpitKapat() { if (kam.A?.gizliKask) { kam.A.gizliKask = false; kam.A.kask.visible = true; } }
  function kameraSinema(o) { kam.mod = 'sinema'; kokpitKapat(); kam.sin = { t: 0, ...o }; kam.ani = true; }
  function sarsinti(g, x, z) { if (x !== undefined) g *= kis(1 - Math.hypot(x - camera.position.x, z - camera.position.z) / (kam.mod === 'genel' ? 160 : 55), 0, 1); kam.sars = Math.min(1.2, kam.sars + g); }
  const titre = (t, i) => Math.sin(t * 31.7 + i * 1.7) * 0.5 + Math.sin(t * 53.3 + i * 4.1) * 0.32 + Math.sin(t * 17.9 + i * 2.9) * 0.4;
  function kameraGuncelle(dt) {
    let hx, hy, hz, cx, cy, cz, yum = 3, fov = 62, bul = 0, kati = false; const dik = camera.aspect < 0.9 ? 14 : 0, h = kam.hedef; camera.up.copy(YUK);
    if (kam.mod === 'takip' && h) {
      const sp = Math.hypot(h.vx || 0, h.vz || 0), nit = h.nitroYaniyor || h.turboT > 0 ? 1 : 0; kam.nit += (nit - kam.nit) * Math.min(1, dt * 5); kam.hizS += (sp - kam.hizS) * Math.min(1, dt * 4); const vk = kis(kam.hizS / Dunya.AZAMI_HIZ, 0, 1.6); fov = 57 + 9 * vk + 7 * kam.nit; bul = kis((sp - 9) / 14, 0, 1.2) * 0.75 + kam.nit * 0.45;
      const q = h.q, yk = q ? 1 - 2 * (q[0] * q[0] + q[2] * q[2]) : 1, ici = (kam.tip === 'kaput' || kam.tip === 'kokpit') && kam.A && !h.dus && h.hayalet !== 1 && !h.ufo;
      if (ici) {      // arabaya bağlı kamera: yolun eğimini, zıplamayı ve takla atmayı içeriden yaşarsın
        kati = true; const kok = kam.tip === 'kokpit', M = kam.A.g.matrix; _v.set(...(kok ? [-0.30, 1.155, -0.36] : [0.52, 1.30, 0])).applyMatrix4(M); cx = _v.x; cy = _v.y; cz = _v.z; const dn = (h.direk || 0) * (kok ? 0.24 : 0.10); _v2.set(Math.cos(dn) * 8, kok ? -0.55 : -0.75, Math.sin(dn) * 8).transformDirection(M); hx = cx + _v2.x * 8; hy = cy + _v2.y * 8; hz = cz + _v2.z * 8; camera.up.set(0, 1, 0).transformDirection(M).lerp(YUK, kok ? 0.15 : 0.35).normalize(); fov = (kok ? 68 : 66) + 6 * vk + 5 * kam.nit; if (kok && !kam.A.gizliKask) kam.A.gizliKask = true;
      } else {
        if (kam.A?.gizliKask) kokpitKapat();
        if (!h.dus) {
          const hedefYaw = sp > 3.5 && (h.havada || yk < 0.6) ? Math.atan2(h.vz, h.vx) : h.hizI < -1.5 && yk > 0.6 ? h.a : yk > 0.5 ? (sp > 5 ? h.a + Dunya.aciFark(h.a, Math.atan2(h.vz, h.vx)) * 0.35 : h.a) : kam.yaw; kam.yaw += Dunya.aciFark(kam.yaw, hedefYaw) * (1 - Math.exp(-dt * (h.havada ? 2.2 : 5)));
          const uzk = kam.tip === 'uzak' ? 1.55 : 1, geri = (5.35 + 1.0 * vk + 0.6 * kam.nit) * uzk, yuk = (2.22 + 0.22 * vk) * (uzk > 1 ? 1.75 : 1); kam.ySon += (h.y - kam.ySon) * (1 - Math.exp(-dt * (h.havada ? 7 : 11))); cx = h.x - Math.cos(kam.yaw) * geri; cz = h.z - Math.sin(kam.yaw) * geri; cy = kam.ySon + yuk; hx = h.x + Math.cos(kam.yaw) * 5.5; hz = h.z + Math.sin(kam.yaw) * 5.5; hy = kam.ySon + 1.15; kati = true;
          if (D) { const zm = Dunya.zemin(D, cx, cz, cy + 1.5); if (zm && cy < zm.h + 1.5) cy = zm.h + 1.5; const gy = Dunya.yerY(D, cx, cz); if (cy < gy + 1.2) cy = gy + 1.2; } kam.sonTakip = { cx, cy, cz };
        } else { const s = kam.sonTakip || { cx: kam.x, cy: kam.y, cz: kam.z }; cx = s.cx + (h.x - s.cx) * 0.06; cy = s.cy; cz = s.cz + (h.z - s.cz) * 0.06; hx = h.x; hy = h.y + 0.6; hz = h.z; yum = 7; const u = Math.hypot(h.x - cx, h.y - cy, h.z - cz); fov = kis(2 * Math.atan(6.6 / Math.max(5, u)) * 180 / PI, 23, 62); }
      }
    } else if (kam.mod === 'ucan' && kam.ucan) { const { poz, yaw, pitch } = kam.ucan, cp = Math.cos(pitch); cx = poz.x; cy = poz.y; cz = poz.z; hx = cx + Math.cos(yaw) * cp * 10; hy = cy - Math.sin(pitch) * 10; hz = cz + Math.sin(yaw) * cp * 10; kati = true; if (kam.ucan.fov) fov = kam.ucan.fov - dik; }
    else if (kam.mod === 'sinema' && kam.sin?.h) {
      const s = kam.sin, a = s.h; s.t += dt; const v = Math.hypot(a.vx || 0, a.vz || 0); bul = s.bul ?? kis((v - 9) / 14, 0, 1) * 0.6;
      if (s.tip === 'yan' && s.poz) { cx = s.poz.x; cy = s.poz.y; cz = s.poz.z; hx = a.x + (a.vx || 0) * 0.05; hy = a.y + 0.7; hz = a.z + (a.vz || 0) * 0.05; const u = Math.hypot(a.x - cx, a.y - cy, a.z - cz); fov = kis(2 * Math.atan((s.kadraj || 4.2) / Math.max(3, u)) * 180 / PI, 11, 66); yum = 12; if (!kam.ani) { kam.x = cx; kam.y = cy; kam.z = cz; } bul *= 0.4; }
      else if (s.tip === 'teker' && s.A) { const M = s.A.g.matrix; _v.set(...(s.yer || [-3.4, 0.55, 1.75])).applyMatrix4(M); cx = _v.x; cy = Math.max(_v.y, a.y + 0.35); cz = _v.z; _v2.set(...(s.bak || [6, 0.75, 0.2])).applyMatrix4(M); hx = _v2.x; hy = _v2.y; hz = _v2.z; fov = 68; kati = true; }
      else { const R = s.R || 13, w = (s.w0 || 0) + (s.sal ? Math.sin(s.t * (s.hiz || 0.25)) * s.sal : s.t * (s.hiz || 0.25)); cx = a.x + Math.cos(w) * R; cz = a.z + Math.sin(w) * R; cy = a.y + (s.yuk || 5) + (s.kemer ? s.kemer * Math.sin(PI * kis(s.t / s.sure, 0, 1)) : 0); hx = a.x; hy = a.y + 0.7; hz = a.z; fov = s.fov || 46; yum = 6; }
      if (D && s.tip !== 'yan') { const gy = Math.max(Dunya.yerY(D, cx, cz), Dunya.SU_Y) + 0.8; if (cy < gy) cy = gy; const zm = Dunya.zemin(D, cx, cz, cy + 1); if (zm && cy < zm.h + 0.35) cy = zm.h + 0.35; }
    } else { const U = kam.uzak / kam.yakin, b = kam.odak; if (kam.gDon) kam.gYaw += dt * kam.gDon; hx = b.x + kam.kayX; hy = b.y; hz = b.z + kam.kayZ; cx = hx + U * Math.cos(kam.gPitch) * Math.cos(kam.gYaw); cy = hy + U * Math.sin(kam.gPitch); cz = hz + U * Math.cos(kam.gPitch) * Math.sin(kam.gYaw); if (D) cy = Math.max(cy, Dunya.yerY(D, cx, cz) + 3); fov = 60; yum = 5; }
    if (kam.gec) { const G = kam.gec; G.t += dt; const u = Math.min(1, G.t / G.sure), e = u * u * (3 - 2 * u); if (u >= 1) kam.gec = null; else { cx = G.x + (cx - G.x) * e; cy = G.y + (cy - G.y) * e; cz = G.z + (cz - G.z) * e; hx = G.hx + (hx - G.hx) * e; hy = G.hy + (hy - G.hy) * e; hz = G.hz + (hz - G.hz) * e; kati = true; kam.ani = false; } }
    const k = kam.ani || kati ? 1 : 1 - Math.exp(-dt * yum); if (kam.ani) Gorsel.kesinti(); kam.ani = false; if (![kam.x, kam.y, kam.z, kam.hx, kam.hy, kam.hz].every(Number.isFinite)) Object.assign(kam, { x: cx, y: cy, z: cz, hx, hy, hz });
    kam.x += (cx - kam.x) * k; kam.y += (cy - kam.y) * k; kam.z += (cz - kam.z) * k; kam.hx += (hx - kam.hx) * k; kam.hy += (hy - kam.hy) * k; kam.hz += (hz - kam.hz) * k; kam.fov += (fov + dik - kam.fov) * (1 - Math.exp(-dt * 5)); if (Math.abs(camera.fov - kam.fov) > 0.02) { camera.fov = kam.fov; camera.updateProjectionMatrix(); }
    const s = kam.sars * kam.sars, t = zaman, yk = kam.mod === 'genel' ? kis(kam.uzak / kam.yakin / 40, 0.5, 3) : 1; kam.sars = Math.max(0, kam.sars - dt * 1.7); camera.position.set(kam.x + titre(t, 0) * s * 0.42 * yk, kam.y + titre(t, 1) * s * 0.42 * yk, kam.z + titre(t, 2) * s * 0.42 * yk); camera.lookAt(kam.hx, kam.hy, kam.hz); kam.yanS += (kam.yanKay - kam.yanS) * (1 - Math.exp(-dt * 3)); if (Math.abs(kam.yanS) > 0.002) camera.rotateY(kam.yanS); if (s > 0.001) camera.rotateZ(titre(t, 3) * s * 0.055); camera.updateMatrixWorld();
    // gölge alanı ve hız bulanıklığı
    if (kam.mod === 'takip' && h) Gorsel.odakla(_v.set(h.x, h.y, h.z).clone(), 1, bul); else if (kam.mod === 'sinema' && kam.sin?.h) Gorsel.odakla(_v.set(kam.sin.h.x, kam.sin.h.y, kam.sin.h.z).clone(), 1, bul); else if (kam.mod === 'ucan') Gorsel.odakla(null, 1.4, 0); else Gorsel.odakla(_v.set(kam.hx, kam.hy, kam.hz).clone(), kis(kam.uzak / kam.yakin / 26, 1, 7), 0);
  }
  // Şimşek: bir anlığına her yer aydınlanır (iki kez çakar) · kizar: sert darbede ekranın kenarı kızarır
  let simG = 0, simT = 0, pozA = null, kizG = 0; const simsek = g => { simG = kis(g, 0.2, 1.4); simT = 0; }, kizar = g => { kizG = Math.max(kizG, g); };
  function simsekGuncelle(dt) { if (simG > 0) { if (pozA === null) pozA = Gorsel.pozlama; simT += dt; const e = (Math.exp(-simT * 16) + (simT > 0.13 ? 0.8 * Math.exp(-(simT - 0.13) * 9) : 0)) * simG; if (simT > 0.9) { Gorsel.pozlama = pozA; pozA = null; simG = 0; } else Gorsel.pozlama = pozA * (1 + 1.9 * e); } if (kizG > 0) { kizG = Math.max(0, kizG - dt * 1.7); Gorsel.ekran({ zKirmizi: kizG }); } }
  const isin = new T.Raycaster();
  function ekrandanYola(px, py) { isin.setFromCamera({ x: px / innerWidth * 2 - 1, y: -(py / innerHeight) * 2 + 1 }, camera); const v = isin.intersectObjects(yolMeshler, false)[0]; return v ? { x: v.point.x, y: v.point.y, z: v.point.z } : null; }
  function ekranKaydirma(dxPx, dyPx) { const U = kam.uzak / kam.yakin, o = U * Math.tan(camera.fov * PI / 360) * 2 / innerHeight, fx = -Math.cos(kam.gYaw), fz = -Math.sin(kam.gYaw), sx = -fz, sz = fx; return { dx: -sx * dxPx * o + fx * dyPx * o * 1.25, dz: -sz * dxPx * o + fz * dyPx * o * 1.25 }; }

  // ================= Kare =================
  const _hz = new T.Vector3(); let ilkKare = true;
  function ciz(dt, oyunT) {
    zaman += dt; sonOyunT = oyunT; if (!(innerWidth > 0 && innerHeight > 0)) return; if (Math.abs(camera.aspect - innerWidth / innerHeight) > 0.004) boyutla();
    for (let i = animler.length - 1; i >= 0; i--) { const a = animler[i]; a.t += dt; const k = Math.min(1, a.t / a.sure); a.f(k); if (k >= 1) { animler.splice(i, 1); a.bitis?.(); } }
    const cp = camera.position; parcaG.forEach(o => { const u = Math.hypot(o.p.x - cp.x, o.p.z - cp.z); Tuzak3B.guncelle(o, oyunT, dt); if (u < 120) Efekt.tuzakSurekli(o, dt); if (o.vurdu) { o.vurdu = false; if (u < 90) { sarsinti(0.4, o.p.x, o.p.z); cal('pres', o.p.x, o.p.y || 0, o.p.z); } } }); Tuzak3B.isiklar(zaman, farAcik > 0.9);
    if (hay?.model) Tuzak3B.guncelle(hay.model, zaman, dt); if (vurg) holo(0xff2010, 1.6).uniforms.zGuc.value = 1.1 + 0.8 * Math.sin(zaman * 9);
    imlecler.forEach(o => { const k = 1 - Math.exp(-dt * 12); o.x += (o.hx - o.x) * k; o.y += (o.hy - o.y) * k; o.z += (o.hz - o.z) * k; o.g.position.set(o.x, o.y + 0.03, o.z); if (o.ic) { o.ic.g.rotation.y = -o.hr; Tuzak3B.guncelle(o.ic, zaman, dt); } o.ok.position.y = 4.6 + Math.sin(zaman * 4) * 0.35; });
    simsekGuncelle(dt); Araba3B.bitir?.(); farlar(); const ex = cp.x, ey = cp.y, ez = cp.z; kameraGuncelle(dt); Gorsel.ekPoz += ((kam.mod === 'genel' && saat === 'gece' ? 2.4 : 1) - Gorsel.ekPoz) * (1 - Math.exp(-dt * 3));   /* gece yol ve tuzak kurarken harita seçilsin, yarış karanlık kalsın */ _hz.set(cp.x - ex, cp.y - ey, cp.z - ez).multiplyScalar(1 / Math.max(0.004, dt)); if (_hz.lengthSq() > 3600) _hz.set(0, 0, 0);
    Ortam.guncelle(dt, camera, _hz); const L = []; arabalar.forEach(A => { if (A.s && A.et) isimGuncelle(A, A.s); if (A.s && !A.s.dus && !A.hayaletMi) L.push(A.s); }); Efekt.guncelle(dt, camera, L); Gorsel.ciz(scene, camera, dt); ilkKare = false;
  }

  return {
    RENKLER, RENK_AD, temizle, kur, yukle, boyutla, ortamKur, havaAyarla, yolGuncelle, yolKutusu, parcaEkle, parcaSil, parcalariTemizle, mayinDurum, yayBas, hayaletAyarla, vurgula, imlecAyarla, imlecleriTemizle,
    arabaYap, arabaGuncelle, arabaSil, darbe, parcaKopar, onar, yansimaCek, etiketYap, dunyaAyarla, sarsinti, animle, holo,
    yolHayalet, kameraDondur, kameraGenel, kameraPistiGoster, kameraKaydir, kameraYakinlas, kameraTakip, kameraTip, kameraUcan, kameraSinema, kameraGec, simsek, kizar, ekrandanYola, ekranKaydirma, ciz,
    kartResmi: (tip, tur) => RESIM.get(`${tip}-${tur}`) || `kartlar/${tip}-${tur}.webp`, resimleriYukle,
    sesDinle(f) { ses = f; }, saatDinle(f) { saatEkle.push(f); }, get scene() { return scene; }, get camera() { return camera; }, get saat() { return saat; }, get kam() { return kam; }, get arabalar() { return arabalar; }, get parcalar() { return parcaG; }, get dunya() { return D; },
  };
})();
