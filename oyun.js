// =============================================================
// Yol Geçen Hanı - oyuncunun tarafı: açılış, ekranlar, bekleme odası, kart seçme, parça yerleştirme,
// kendi arabanı sürme (fizik burada çalışır, yer eve gönderilir), diğerlerini gösterme, göstergeler, telefon tuşları.
// Kurallar evde (motor.js). Tek kişilik oyunda motor aynı sayfada çalışır.
// =============================================================

const Oyun = (() => {
  const SURUM = 21;   // sw.js ONBELLEK numarasıyla aynı tut; oyuncular farklı sürümdeyse uyarı çıkar
  const $ = id => document.getElementById(id);
  const T_ = Dunya.TURLER, K_ = Dunya.KATLAR;
  const dokun = matchMedia('(pointer: coarse)').matches;
  if (dokun) document.body.classList.add('dokun');
  $('surumYazi').textContent = $('girisSurum').textContent = 'Sürüm ' + SURUM;
  const kacis = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const hex = n => '#' + n.toString(16).padStart(6, '0');
  const renkHex = no => hex(Sahne.RENKLER[no % Sahne.RENKLER.length]);
  // Oyuncunun adı, arabasının plakası gibi yazılır (soldaki şerit arabanın rengi)
  const plaka = (ad, renk) => `<span class="plk" style="--r:${renkHex(renk)}"><i></i><span>${kacis(ad)}</span></span>`;
  const BOT_ADLARI = ['Vınvın', 'Paldır', 'Fırfır', 'Zımba', 'Takoz', 'Cırcır', 'Pıtpıt', 'Gıcır'];
  const AZAMI = 6;
  const SAAT = { ogle: ['☀️', 'Güneşli gün'], sabah: ['🌫️', 'Sabah sisi'], aksam: ['🌅', 'Gün batımı'], yagmur: ['🌧️', 'Yağmur, yol kaygan'], gece: ['🌙', 'Gece yarışı'] };
  const saatYazi = s => (SAAT[s] || SAAT.ogle).join(' ');

  let mod = null;   // 'yerel' | 'ev' | 'misafir'
  const ayarVarsayilan = () => ({ ortam: 'vadi', hava: 'karisik', bitis: 'puan', hedefPuan: 10, turSayisi: 7, yerlestir: 30, yarisSure: 60, botZorluk: 'orta', katlar: { engel: true, kaygan: true, patlar: true, fayda: true } });
  let lobi = { ayar: ayarVarsayilan(), botlar: [] };
  try { const k = JSON.parse(localStorage.getItem('or.ayar2') || 'null'); if (k) lobi.ayar = { ...lobi.ayar, ...k, katlar: { ...lobi.ayar.katlar, ...(k.katlar || {}) } }; } catch (e) { }
  let O = null;   // oyun durumu
  let adim = '', hazir = false;

  // ---------- Açılış: 3B dünya hazırlanır ----------
  const ilerle = (o, y) => { $('yukDolu').style.width = `calc(${(o * 100).toFixed(1)}% - ${(o * 58).toFixed(0)}px)`; if (y) $('yukYazi').textContent = y; };
  const vitrinSaat = hava => (SAAT[hava] ? hava : 'aksam');
  async function ac() {
    try {
      ilerle(0.02, 'Yol açılıyor');
      try { await Promise.race([Promise.all(['400 92px "Lilita One"', '800 40px Overpass', '900 40px Overpass', '700 16px Overpass'].map(f => document.fonts.load(f, 'YOLğışİ'))), new Promise(r => setTimeout(r, 3500))]); } catch (e) { }
      Sahne.kur($('sahne'));
      Sahne.sesDinle((ad, x, y, z, g) => { const p = [x, y, z]; if (ad === 'kopma') Ses.metal(p, 2 * g); else if (Ses[ad]) Ses[ad](p, g); });
      Sahne.saatDinle(s => Ses.hava(s)); Ses.simsek(g => Sahne.simsek(g)); Ses.seviye(0.4);
      const { ortam, hava } = lobi.ayar, st = vitrinSaat(hava), bitir = await Sahne.yukle(ortam, st, ilerle), d = Vitrin.kur(ortam, st === 'yagmur');
      vitrinK = ortam + ':' + st; await bitir(d); Vitrin.basla(); hazir = true; ekranGoster('giris'); Sahne.resimleriYukle();
      requestAnimationFrame(t => { son = t; dongu(t); }); setTimeout(() => $('yukleme').classList.add('bitti'), 120); setTimeout(() => $('yukleme').remove(), 1000);
    } catch (e) {
      console.error(e); $('yukYazi').innerHTML = `3B görüntü açılamadı (${kacis(e.message || e)}). Tarayıcını güncelle ya da <a href="eski/" style="color:#fff">eski görünümle oyna</a>.`;
    }
  }
  // Harita ya da hava değişirken perde iner, iş altında yapılır
  let perdeN = 0;
  function perde(yazi, is) {
    const n = ++perdeN; $('perdeYazi').textContent = yazi || ''; $('perdeYazi').classList.toggle('gizli', !yazi); $('perde').classList.add('kapali');
    setTimeout(() => { try { is(); } catch (e) { console.error(e); } setTimeout(() => { if (n === perdeN) $('perde').classList.remove('kapali'); }, yazi ? 700 : 130); }, 340);
  }
  // Menüde ve bekleme odasında arkada botlar yarışır
  let vitrinK = '';
  function vitrinAc() {
    if (!hazir) return;
    const { ortam, hava } = lobi.ayar, st = vitrinSaat(hava), k = ortam + ':' + st;
    if (vitrinK === k && Vitrin.acik) return;
    vitrinK = k;
    perde('', () => {
      if (O || vitrinK !== k) return;
      Vitrin.dur(); Sahne.parcalariTemizle(); Sahne.ortamKur(ortam, st);
      Sahne.yolGuncelle(Vitrin.kur(ortam, st === 'yagmur')); Vitrin.basla(); Ses.seviye(0.4);
    });
  }

  // ---------- Giriş ----------
  try { $('adim').value = localStorage.getItem('or.ad') || ''; } catch (e) { }
  function adAl() {
    const ad = $('adim').value.trim().slice(0, 14);
    if (!ad) { $('girisDurum').textContent = 'Önce adını plakaya yaz.'; $('adim').focus(); return null; }
    try { localStorage.setItem('or.ad', ad); } catch (e) { }
    Ses.baslat(); adim = ad;
    return ad;
  }
  $('botlaBtn').onclick = () => {
    if (!adAl()) return;
    Ag.kapat(); mod = 'yerel';
    if (!lobi.botlar.length) for (let i = 0; i < 3; i++) botEkle(true);
    ekranGoster('lobi'); lobiCiz(); mikCiz();
  };
  $('odaKurBtn').onclick = () => { const ad = adAl(); if (!ad) return; mod = 'ev'; lobi.botlar = []; $('girisDurum').textContent = 'Oda açılıyor…'; Ag.odaAc(ad); };
  $('katilBtn').onclick = () => {
    const ad = adAl(); if (!ad) return;
    const kod = $('odaKoduGir').value.trim().toUpperCase();
    if (kod.length < 5) { $('girisDurum').textContent = 'Oda kodunu yaz (5 harf).'; return; }
    mod = 'misafir'; $('girisDurum').textContent = 'Bağlanılıyor…'; Ag.katil(kod, ad);
  };
  $('odaKoduGir').addEventListener('keydown', e => { if (e.key === 'Enter') $('katilBtn').click(); });
  $('adim').addEventListener('keydown', e => { if (e.key === 'Enter') $('botlaBtn').click(); });
  let ekran = '';
  function ekranGoster(ad) {
    ekran = ad;
    ['giris', 'lobi', 'turSonu', 'sonuc'].forEach(e => $(e).classList.toggle('gizli', e !== ad));
    $('hud').classList.toggle('gizli', !['hud', 'turSonu', 'sonuc'].includes(ad));
    yanKayAyarla();
  }
  // Solda levha varken 3B görüntünün ortası sağa kayar
  function yanKayAyarla() { Sahne.kam.yanKay = innerWidth > 860 && innerWidth > innerHeight * 1.2 && ekran !== 'hud' ? 0.19 : 0; }
  addEventListener('resize', yanKayAyarla);

  // ---------- Görüntü kalitesi ----------
  const gsec = [...document.querySelectorAll('.grafikSec')];
  try { gsec.forEach(s => { s.value = localStorage.getItem('or.grafik') || 'oto'; }); } catch (e) { }
  gsec.forEach(s => s.addEventListener('change', () => { gsec.forEach(x => { x.value = s.value; }); Gorsel.kaliteAyarla(s.value); }));

  // ---------- Ağ ----------
  const benimId = () => (mod === 'yerel' ? 'ben' : Ag.benimId);
  const insanlar = () => (mod === 'yerel' ? [{ id: 'ben', ad: adim }] : Ag.oyuncular);
  const tumOyuncular = () => [...insanlar().map(o => ({ id: o.id, ad: o.ad, ses: o.ses })), ...lobi.botlar.map(b => ({ ...b, bot: true }))];
  const yonetici = () => mod === 'ev' || mod === 'yerel';
  function yay(m) { if (mod === 'yerel') mesaj(m); else Ag.yayinla(m); }
  function eve(m) { if (mod === 'yerel') Motor.girdi('ben', m); else Ag.eveGonder(m); }
  const motorCikis = {
    herkese: m => yay(m),
    birine: (id, m) => { if (id === benimId()) mesaj(m); else Ag.gonderId(id, m); },
    digerlerine: (id, m) => { if (mod === 'yerel') return; Ag.oyuncular.forEach(o => { if (o.id === id) return; if (o.id === Ag.benimId) mesaj(m); else Ag.gonderId(o.id, m); }); },
  };
  Ag.kabulKurali(n => {
    if (O && !O.bitti) return 'Oyun başladı; bitince tekrar dene.';
    if (n + lobi.botlar.length >= AZAMI) return `Oda dolu (en fazla ${AZAMI} kişi).`;
    return true;
  });
  Ag.on('oda', ({ kod }) => { $('lobiKod').textContent = kod; ekranGoster('lobi'); lobiYay(); lobiCiz(); mikCiz(); });
  Ag.on('hata', m => { $('girisDurum').textContent = m; $('lobiDurum').textContent = m; });
  Ag.on('oyuncular', () => { if (mod === 'ev') { while (Ag.oyuncular.length + lobi.botlar.length > AZAMI && lobi.botlar.length) lobi.botlar.pop(); lobiYay(); } lobiCiz(); });
  Ag.on('mesaj', m => mesaj(m));
  Ag.on('evMesaj', (m, id) => { if (O && !O.bitti) Motor.girdi(id, m); });
  Ag.on('koptu', o => { if (mod === 'ev' && O && !O.bitti) Motor.cikis(o.id); });
  Ag.on('evKoptu', () => menuyeDon('Oda sahibiyle bağlantı koptu.'));

  // ---------- Bekleme odası ----------
  const AYAR_SEC = [['ayHarita', 'ortam', String], ['ayHava', 'hava', String], ['ayBitis', 'bitis', String], ['ayHedef', 'hedefPuan', Number], ['ayTur', 'turSayisi', Number], ['ayYerlestir', 'yerlestir', Number], ['aySure', 'yarisSure', Number], ['ayZorluk', 'botZorluk', String]];
  function botEkle(sessiz) {
    if (tumOyuncular().length >= AZAMI) { if (!sessiz) $('lobiDurum').textContent = `En fazla ${AZAMI} oyuncu.`; return; }
    const kullanilan = new Set(lobi.botlar.map(b => b.ad));
    const ad = BOT_ADLARI.find(a => !kullanilan.has(a)) || 'Bot';
    lobi.botlar.push({ id: 'bot-' + Math.random().toString(36).slice(2, 7), ad });
    if (!sessiz) lobiDegisti();
  }
  $('botEkleBtn').onclick = () => { if (yonetici()) botEkle(); };
  function lobiYay() { if (mod === 'ev') Ag.yayinla({ tip: 'lobi', lobi, surum: SURUM }); }
  function lobiDegisti() { try { localStorage.setItem('or.ayar2', JSON.stringify(lobi.ayar)); } catch (e) { } if (mod === 'ev') lobiYay(); lobiCiz(); }
  function lobiCiz() {
    const L = tumOyuncular();
    $('lobiBaslik').textContent = mod === 'yerel' ? 'Botlarla oyun' : 'Bekleme odası';
    $('odaBilgi').classList.toggle('gizli', mod === 'yerel');
    $('lobiMikBtn').classList.toggle('gizli', mod === 'yerel');
    $('lobiListe').innerHTML = L.map((p, i) => `<li>${plaka(p.ad, i)}<small>${p.id === benimId() ? 'sen' : p.bot ? 'bot' : ''}${p.ses ? ' 🎤' : ''}</small>${p.bot && yonetici() ? `<button data-sil="${p.id}">Çıkar</button>` : ''}</li>`).join('');
    $('lobiListe').querySelectorAll('[data-sil]').forEach(b => { b.onclick = () => { lobi.botlar = lobi.botlar.filter(x => x.id !== b.dataset.sil); lobiDegisti(); }; });
    AYAR_SEC.forEach(([el, k]) => { $(el).value = String(lobi.ayar[k] ?? 'karisik'); $(el).disabled = !yonetici(); });
    $('kurallar').querySelectorAll('input').forEach(c => { c.checked = lobi.ayar.katlar[c.dataset.kat] !== false; c.disabled = !yonetici(); });
    $('satirHedef').classList.toggle('gizli', lobi.ayar.bitis !== 'puan');
    $('satirTur').classList.toggle('gizli', lobi.ayar.bitis !== 'tur');
    $('satirZorluk').classList.toggle('gizli', !lobi.botlar.length);
    $('botEkleBtn').classList.toggle('gizli', !yonetici() || L.length >= AZAMI);
    const a = lobi.ayar, ort = Dunya.ORTAMLAR[a.ortam] || Dunya.ORTAMLAR.vadi;
    $('ayarOzet').textContent = yonetici() ? '' : `${ort.ad}, ${L.length} oyuncu, ${a.bitis === 'puan' ? `${a.hedefPuan} puana ilk ulaşan kazanır` : `${a.turSayisi} tur`}`;
    $('baslaBtn').classList.toggle('gizli', !yonetici()); $('baslaBtn').disabled = L.length < 2;
    if (yonetici()) $('lobiDurum').textContent = L.length < 2 ? (mod === 'yerel' ? 'Yarışmak için en az 1 bot ekle.' : 'En az 2 oyuncu gerekli. Oda kodunu arkadaşına gönder ya da bot ekle.') : '';
    else if (!/Sürümün/.test($('lobiDurum').textContent)) $('lobiDurum').textContent = 'Oyunu oda sahibi başlatacak.';
    if (!O) vitrinAc();
  }
  AYAR_SEC.forEach(([el, k, f]) => $(el).addEventListener('change', () => { lobi.ayar[k] = f($(el).value); lobiDegisti(); }));
  $('kurallar').querySelectorAll('input').forEach(c => c.addEventListener('change', () => {
    lobi.ayar.katlar[c.dataset.kat] = c.checked;
    if (!Object.values(lobi.ayar.katlar).some(Boolean)) { lobi.ayar.katlar.patlar = true; }
    lobiDegisti();
  }));
  $('kodKopyalaBtn').onclick = () => { navigator.clipboard?.writeText(Ag.kod).then(() => { $('kodKopyalaBtn').textContent = 'Kopyalandı'; setTimeout(() => { $('kodKopyalaBtn').textContent = 'Kopyala'; }, 1600); }).catch(() => {}); };
  $('lobiCikBtn').onclick = () => menuyeDon('');
  $('lobiMikBtn').onclick = mikDegistir;
  $('baslaBtn').onclick = baslat;
  function baslat() {
    if (!yonetici() || !hazir) return;
    const L = tumOyuncular();
    if (L.length < 2) { if (O) { oyunTemizle(); ekranGoster('lobi'); lobiCiz(); } $('lobiDurum').textContent = 'En az 2 oyuncu gerekli (bot ekleyebilirsin).'; return; }
    Ses.baslat(); motorCikis.hizli = mod === 'yerel';
    Motor.baslat(L.map((p, i) => ({ id: p.id, ad: p.ad, bot: !!p.bot, renk: i })), { ...lobi.ayar }, motorCikis);
  }
  function menuyeDon(neden) {
    Motor.durdur();
    Ag.kapat();
    oyunTemizle();
    mod = null;
    ekranGoster('giris');
    $('girisDurum').textContent = neden || '';
    mikCiz(); vitrinAc();
  }
  $('lobiyeBtn').onclick = () => {
    if (mod === 'ev') { Motor.durdur(); Ag.yayinla({ tip: 'lobiyeDon' }); }
    else { if (mod === 'yerel') Motor.durdur(); oyunTemizle(); ekranGoster('lobi'); lobiCiz(); }
  };
  $('tekrarBtn').onclick = () => { if (yonetici()) baslat(); };
  $('cikBtn').onclick = () => { if (confirm('Oyundan çıkılsın mı?')) menuyeDon(''); };
  $('sesBtn').onclick = () => { const a = Ses.degistir(); $('sesBtn').textContent = a ? '🔊' : '🔇'; };
  $('sesBtn').textContent = Ses.acik ? '🔊' : '🔇';
  $('mikBtn').onclick = mikDegistir;
  async function mikDegistir() {
    if (mod === 'yerel' || !mod) return;
    if (Ag.sesAcik) Ag.sesKapat(); else if (!(await Ag.sesAc())) { akis('🎤 Mikrofona izin verilmedi.', 'kotu'); $('lobiDurum').textContent = 'Mikrofona izin verilmedi.'; }
    mikCiz();
  }
  function mikCiz() {
    const a = Ag.sesAcik;
    $('lobiMikBtn').textContent = a ? '🎤 Mikrofon açık' : '🎤 Mikrofon kapalı';
    $('mikBtn').classList.toggle('acik', a); $('mikBtn').classList.toggle('kapali', !a);
    $('mikBtn').classList.toggle('gizli', mod === 'yerel');
  }

  // ---------- Küçük yardımcılar ----------
  function akis(yazi, tur) {
    const d = document.createElement('div'); d.textContent = yazi; if (tur) d.className = tur;
    $('akis').prepend(d);
    while ($('akis').children.length > (dokun ? 3 : 5)) $('akis').lastChild.remove();
    setTimeout(() => d.remove(), 6000);
  }
  let buyukZaman = null, gosteriZaman = null;
  function buyuk(yazi, alt, sure = 1600) {
    $('buyukYazi').innerHTML = kacis(yazi) + (alt ? `<small>${kacis(alt)}</small>` : '');
    $('buyukYazi').classList.add('goster');
    clearTimeout(buyukZaman); buyukZaman = setTimeout(() => $('buyukYazi').classList.remove('goster'), sure);
  }
  function gosteriYaz(yazi, alt) {
    $('gosteri').innerHTML = kacis(yazi) + (alt ? `<small>${kacis(alt)}</small>` : '');
    $('gosteri').classList.add('goster');
    clearTimeout(gosteriZaman); gosteriZaman = setTimeout(() => $('gosteri').classList.remove('goster'), 1500);
  }
  function fazYaz(yazi, renk) { $('fazYazi').textContent = yazi; $('fazYazi').className = 'levha ' + renk; }
  const ad = no => O?.oyuncular[no]?.ad || '?';
  const parcaAd = tur => (T_[tur] || Dunya.YOLLAR[tur])?.ad || tur;
  // Kart resmi (resim dosyası yoksa emoji)
  const resim = (tip, tur) => { const T = tip === 'yol' ? Dunya.YOLLAR[tur] : T_[tur]; return `<img src="${Sahne.kartResmi(tip, tur)}" alt="${kacis(T.ad)}" draggable="false" data-em="${T.emoji}">`; };
  document.addEventListener('error', e => { const i = e.target; if (i.tagName !== 'IMG' || !i.dataset.em) return; const s = document.createElement('span'); s.className = 'em'; s.textContent = i.dataset.em; i.replaceWith(s); }, true);

  // ---------- Oyun kurulumu ----------
  function arabalariKaldir() {
    if (!O) return;
    Tekrar.dur(); O.arabalar.forEach(c => { Ses.korna(c.no, false); Sahne.arabaSil(c.A); });
    O.arabalar.clear(); O.ben = null; Ses.motorDurdur(); Ses.sus();
  }
  function oyunTemizle() {
    arabalariKaldir(); kutlamaBitir();
    if (O) { Sahne.parcalariTemizle(); vitrinK = ''; }
    Sahne.imlecleriTemizle(); Sahne.hayaletAyarla(null); Sahne.yolHayalet(null);
    O = null;
    ['kartPanel', 'yerlestirPanel', 'yolPanel', 'yarisBilgi', 'gosterge', 'izlePanel', 'isik', 'tekrarYazi'].forEach(e => $(e).classList.add('gizli'));
    $('hud').classList.remove('yarisiyor', 'puanda'); surusGoster(false);
    $('akis').innerHTML = ''; $('ipucu').textContent = ''; $('sayac').textContent = ''; $('buyukYazi').classList.remove('goster'); $('gosteri').classList.remove('goster');
    fareler.forEach(f => f.el.remove()); fareler.clear(); $('kartlar').dataset.anahtar = '';
  }
  function oyunKur(m) {
    oyunTemizle();
    const benNo = m.oyuncular.findIndex(p => p.id === benimId() && !p.bot);
    const bu = O = { oyuncular: m.oyuncular, ayar: m.ayar, benNo, dizi: m.dizi.slice(), parcalar: [], faz: 'bos', saat: m.saat || 'ogle', puan: m.oyuncular.map(() => 0), el: {}, yolEl: {}, koydu: {}, arabalar: new Map(), cikti: new Set(), bitti: false, tur: 0, fazSon: 0, yer: { x: 0, y: 0, z: 0, r: 0, donus: 0 }, bitenler: [], sureler: {} };
    dunyaYenile();
    ekranGoster('hud'); Ses.seviye(1);
    const ort = Dunya.ORTAMLAR[m.ayar.ortam] || Dunya.ORTAMLAR.vadi;
    perde(`${ort.emoji} ${ort.ad}`, () => {
      if (O !== bu) return;
      Vitrin.dur(); Sahne.parcalariTemizle(); Sahne.ortamKur(O.ayar.ortam, O.saat); Sahne.yolGuncelle(O.d); bu.sahnede = true;
      O.parcalar.forEach(p => Sahne.parcaEkle(p, false));
      Sahne.kameraPistiGoster(O.d); yolHayaletGuncelle();
    });
    puanCiz();
  }
  function dunyaYenile() {
    const eski = O.d?.mayinKapali;
    O.d = Dunya.kur(O.ayar.ortam, O.dizi, O.parcalar); O.d.islak = O.saat === 'yagmur';
    if (eski) O.d.mayinKapali = eski;
    if (O.sahnede) Sahne.dunyaAyarla(O.d);
  }
  function puanCiz() {
    if (!O) return;
    const sira = O.oyuncular.map(p => p.no).sort((a, b) => O.puan[b] - O.puan[a]);
    $('puanTablo').innerHTML = `<li><small>${O.ayar.bitis === 'puan' ? `${O.ayar.hedefPuan} puana ulaşan kazanır` : `Tur ${O.tur} / ${O.ayar.turSayisi}`}</small></li>` + sira.map(no => {
      const p = O.oyuncular[no], bitti = O.faz === 'yaris' && O.bitenler.includes(no);
      return `<li class="${no === O.benNo ? 'ben' : ''} ${O.cikti.has(no) ? 'cikti' : ''}">${plaka(p.ad, p.renk)}<b>${O.puan[no]}</b>${bitti ? '🏁' : ''}</li>`;
    }).join('');
  }

  // ---------- Mesajlar ----------
  function mesaj(m) {
    switch (m.tip) {
      case 'lobi':
        if (mod === 'ev' || mod === 'yerel') return;
        lobi = m.lobi;
        if (m.surum !== SURUM) $('lobiDurum').textContent = `Sürümün farklı (sen ${SURUM}, oda ${m.surum}). Sayfayı yenile.`;
        lobiCiz(); return;
      case 'lobiyeDon': oyunTemizle(); ekranGoster('lobi'); lobiCiz(); return;
      case 'basla': oyunKur(m); return;
    }
    if (!O) return;
    switch (m.tip) {
      case 'faz': fazGeldi(m); break;
      case 'sec': {
        if (O.oyuncular[m.no]?.bot && m.no !== O.benNo) { const c = kartMerkez(m.kart); fareAyarla(m.no, c.x, c.y); if (botFare[m.no]) botFare[m.no].t = 0.9; }
        const k = O.secim?.kartlar[m.kart]; if (k) k.alan = m.no;
        if (O.secim) O.secim.aldi[m.no] = m.kart;
        if (m.secimTip === 'yol') O.yolEl[m.no] = m.tur; else O.el[m.no] = m.tur;
        Ses.kartAl();
        akis(`${ad(m.no)}: ${parcaAd(m.tur)}`);
        kartlariCiz();
        break;
      }
      case 'koy': {
        O.parcalar.push(m.p); dunyaYenile();
        if (O.sahnede) Sahne.parcaEkle(m.p);
        if (m.no === O.benNo) Ses.koy();
        O.koydu[m.no] = true;
        if (m.no === O.benNo) { O.bekliyor = false; yerlestirPanelCiz(); }
        Sahne.imlecAyarla(m.no, null); O.yer.oturdu = false; O.yer.degisti = true;
        akis(`${ad(m.no)}: ${parcaAd(m.p.tur)} koydu`);
        break;
      }
      case 'yolEkle': {
        const onceki = O.dizi.length;
        O.dizi = m.dizi.slice(); dunyaYenile();
        const yeni = []; for (let i = 0; i <= O.dizi.length - onceki; i++) yeni.push(1 + onceki + i);
        if (O.sahnede) Sahne.yolGuncelle(O.d, yeni);
        const C = O.d.cizgi, uc = C[C.length - 1];
        Sahne.kameraGenel({ x: uc.x, y: uc.y, z: uc.z }, 60);
        if (m.no === O.benNo) O.yolKoydum = true;
        if (O.faz === 'yolKoy') { yolPanelCiz(); yolHayaletGuncelle(); }
        akis(`${ad(m.no)}: ${parcaAd(m.tur)}${m.not ? ` (${m.not})` : ''}`);
        break;
      }
      case 'sil': {
        O.parcalar = O.parcalar.filter(p => !m.ids.includes(p.id)); dunyaYenile();
        m.ids.forEach(id => Sahne.parcaSil(id, m.tur === 'bomba' ? 'patla' : true, m.x, m.z));
        if (m.tur === 'bomba') { Olay.patlama(m.x, m.y || 0, m.z, false, 1.5); akis(`${ad(m.no)} bomba patlattı! ${m.ids.length} tuzak gitti`, 'kotu'); }
        else if (m.tur === 'eski') { if (m.ids.length) { Ses.sil(); akis(`Pist çok doldu: en eski ${m.ids.length} tuzak kalktı`); } }
        else { Ses.sil(); akis(`${ad(m.no)} bir tuzağı söktü`); }
        if (m.no >= 0) { O.koydu[m.no] = true; Sahne.imlecAyarla(m.no, null); }
        if (m.no === O.benNo) { O.bekliyor = false; yerlestirPanelCiz(); }
        O.yer.oturdu = false; O.yer.degisti = true;
        break;
      }
      case 'red': O.bekliyor = false; O.redYazi = m.neden; Ses.olmaz(); yerlestirPanelCiz(); break;
      case 'fare': if (m.no !== O.benNo && O.faz === 'secim') fareAyarla(m.no, m.x, m.y); break;
      case 'imlec': if (m.no !== O.benNo && O.faz === 'yerlestir' && !O.koydu[m.no]) Sahne.imlecAyarla(m.no, O.el[m.no], m.x, m.y, m.z, m.r); break;
      case 'yolKoymadi': akis(`${ad(m.no)} yolunu ekleyemedi`); break;
      case 'koymadi': akis(`${ad(m.no)} tuzağını koyamadı`); Sahne.imlecAyarla(m.no, null); break;
      case 'durum': durumGeldi(m); break;
      case 'vurus': {
        const c = O.arabalar.get(m.no); if (!c || m.no === O.benNo || !Array.isArray(m.l)) break;
        m.l.forEach(l => { const o = Motor.vurusAc(l); if (o) c.kuyruk.push({ t: m.t ?? O.yarisT, o }); });
        break;
      }
      case 'patla': {
        O.d.mayinKapali.set(m.pid, (m.t ?? O.yarisT ?? 0) + 4);
        if (m.no === O.benNo) break;
        const c = O.arabalar.get(m.no); if (c) c.kuyruk.push({ t: m.t ?? O.yarisT, o: { tip: m.kapan ? 'kapan' : 'mayin', pid: m.pid, x: m.x, y: m.y || 0, z: m.z } });
        break;
      }
      case 'bitirdi': {
        if (!O.bitenler.includes(m.no)) O.bitenler.push(m.no);
        O.yarisSon = m.son; O.sureler[m.no] = m.sure; if (m.no === O.benNo && O.ben) O.ben.park = m.sira - 1;
        const sira = m.sira;
        if (m.no !== O.benNo) { Ses.baskasiBitirdi(); const b = O.d.cizgi[O.d.bitisI]; Efekt.konfeti(b.x, b.y + 4, b.z, 50); }
        akis(`🏁 ${ad(m.no)} ${sira}. oldu (${m.sure.toFixed(1).replace('.', ',')} sn)`, m.no === O.benNo ? 'iyi' : '');
        if (sira === 1 && m.no !== O.benNo && O.ben && !O.ben.bitti) buyuk(`${ad(m.no)} bitirdi!`, `Acele et! ${Math.max(0, Math.round(m.son - O.yarisT))} saniye kaldı`, 1800);
        puanCiz();
        break;
      }
      case 'cikti': {
        O.cikti.add(m.no); akis(`${ad(m.no)} oyundan çıktı`, 'kotu');
        const c = O.arabalar.get(m.no); if (c) { Ses.korna(m.no, false); Sahne.arabaSil(c.A); O.arabalar.delete(m.no); }
        puanCiz(); break;
      }
      case 'son': oyunSonu(m); break;
    }
  }

  function fazGeldi(m) {
    O.faz = m.faz;
    O.fazSon = performance.now() + m.kalan * 1000;
    ['kartPanel', 'yerlestirPanel', 'yarisBilgi', 'yolPanel', 'izlePanel', 'gosterge', 'turSonu', 'isik', 'tekrarYazi'].forEach(e => $(e).classList.add('gizli'));
    O.izle = null; $('joystick').classList.add('gizli2'); $('hud').classList.toggle('yarisiyor', m.faz === 'yaris'); $('hud').classList.toggle('puanda', m.faz === 'puan');
    Sahne.yolHayalet(null);
    surusGoster(false); $('ipucu').classList.remove('surus');
    Sahne.hayaletAyarla(null);
    if (m.puan) O.puan = m.puan;
    if (m.faz === 'secim') {
      if (m.tur !== O.tur) turBasla(m);
      O.secim = { tip: m.secimTip, kartlar: m.kartlar.map(k => ({ ...k })), aldi: {} };
      if (m.secimTip === 'yol') fazYaz('Yol kap', 'mavi'); else fazYaz('Tuzak kap', 'sari');
      $('kartPanel').classList.remove('gizli');
      Ses.sendeSira();
      kartlariCiz();
      $('ipucu').textContent = '';
    } else if (m.faz === 'yolKoy') {
      O.yolEl = m.yollar; O.yolKoydum = !O.yolEl[O.benNo]; O.yolAyna = false;
      fazYaz('Yolunu ekle', 'mavi');
      $('yolPanel').classList.remove('gizli');
      yolPanelCiz(); yolHayaletGuncelle();
      const C = O.d.cizgi, uc = C[C.length - 1];
      Sahne.kameraGenel({ x: uc.x, y: uc.y, z: uc.z }, 60);
      $('ipucu').textContent = dokun ? '' : 'Enter: yola ekle. R: ters çevir. Sol tuşla sürükle: haritayı döndür. Tekerlek: yakınlaş.';
    } else if (m.faz === 'yerlestir') {
      O.el = m.eller; O.koydu = { ...m.koydu }; O.bekliyor = false; O.redYazi = '';
      fazYaz('Tuzağını yerleştir', 'sari');
      const tur = O.el[O.benNo];
      if (tur && T_[tur].kisisel) akis(`${parcaAd(tur)} senin! Birazdan yarışta işine yarayacak.`, 'iyi');
      const C = O.d.cizgi, orta = C[Math.floor(C.length / 2)];
      O.yer = { x: orta.x, y: orta.y, z: orta.z, r: orta.a, donus: 0, degisti: true };
      Sahne.kameraPistiGoster(O.d);
      $('yerlestirPanel').classList.remove('gizli');
      yerlestirPanelCiz();
    } else if (m.faz === 'yaris') yarisBasla(m);
    else if (m.faz === 'puan') puanGoster(m);
    puanCiz();
  }
  // Yeni tur: arabalar kalkar, hava değişir, sıradaki turun gökyüzü şimdiden hazırlanmaya başlar
  function turBasla(m) {
    const bu = O, sonraki = m.sonrakiSaat;
    O.tur = m.tur; O.el = {}; O.yolEl = {}; O.koydu = {}; O.ben = null; Ses.motorDurdur(); Ses.sus();
    Sahne.imlecleriTemizle(); ekranGoster('hud'); O.saat = m.saat || O.saat; O.d.islak = O.saat === 'yagmur';
    const gok = () => { if (O === bu) bu.gokIs = sonraki ? Gok.hazirla(sonraki) : null; };
    if (O.sahnede) perde(`${O.tur}. tur: ${saatYazi(O.saat)}`, () => {
      if (O !== bu) return;
      if (O.faz !== 'yaris') { arabalariKaldir(); Efekt.temizle(true); }   // sekme arkada kaldıysa perde geç açılabilir: başlamış yarışın arabalarına dokunma
      Sahne.havaAyarla(O.saat);
      O.parcalar.forEach(p => { if (p.tur === 'mayin' || p.tur === 'kapan') Sahne.mayinDurum(p.id, false); });
      if (O.faz === 'secim') Sahne.kameraPistiGoster(O.d);
      gok();
    });
    else { setTimeout(gok, 1500); setTimeout(() => { if (O === bu && O.faz === 'secim') buyuk('1. tur', saatYazi(O.saat), 1500); }, 1150); }
  }

  // ---------- Kart seçme ----------
  function kartlariCiz() {
    const S = O.secim; if (!S) return;
    const benimSiram = O.faz === 'secim' && S.aldi[O.benNo] === undefined;
    $('kartBaslik').textContent = O.faz !== 'secim' ? '' : benimSiram ? (S.tip === 'yol' ? 'Bir yol kap!' : 'Bir tuzak kap!') : 'Kaptın! Diğerleri bekleniyor';
    $('kartBaslik').className = 'levha ' + (S.tip === 'yol' ? 'mavi' : 'sari') + (benimSiram ? ' sende' : '');
    const anahtar = O.tur + ':' + S.tip + ':' + S.kartlar.map(k => k.tur).join(',');
    if ($('kartlar').dataset.anahtar !== anahtar) {   // yeni kartlar: bir kez çiz
      $('kartlar').dataset.anahtar = anahtar;
      $('kartlar').innerHTML = S.kartlar.map((k, i) => {
        const T = S.tip === 'yol' ? Dunya.YOLLAR[k.tur] : T_[k.tur], kat = K_[S.tip === 'yol' ? 'yol' : T.kat];
        return `<div class="pk" data-i="${i}" title="${kacis(T.ad)}" style="--k:${kat.renk}">${resim(S.tip, k.tur)}</div>`;
      }).join('') + '<div id="fareler"></div>';
      fareler.forEach(f => $('fareler').appendChild(f.el));
      $('kartlar').querySelectorAll('.pk').forEach(el => { el.onclick = () => {
        const S2 = O.secim; if (!el.classList.contains('secilebilir')) return;
        if (O.secimGitti === O.tur + ':' + S2.tip) return;
        O.secimGitti = O.tur + ':' + S2.tip; eve({ tip: 'sec', kart: +el.dataset.i });
        setTimeout(() => { if (O && O.secim === S2 && S2.aldi[O.benNo] === undefined) O.secimGitti = null; }, 700);   // başkası önce kaptıysa tekrar dene
      }; });
    }
    $('kartlar').querySelectorAll('.pk').forEach(el => {
      const k = S.kartlar[+el.dataset.i], alan = k.alan !== null && k.alan !== undefined;
      el.classList.toggle('gitti', alan); el.classList.toggle('secilebilir', !alan && benimSiram);
    });
  }

  // ---------- Kart seçerken herkesin faresi ----------
  const fareler = new Map();   // no → { el, x, y, hx, hy }
  function fareAyarla(no, x, y, ani) {
    let f = fareler.get(no);
    if (!f) {
      const p = O.oyuncular[no]; if (!p) return;
      const el = document.createElement('div'); el.className = 'fare';
      el.innerHTML = `<svg viewBox="0 0 24 24" width="30" height="30"><path d="M3 2 L3 20 L8 15 L11.5 22 L14.5 20.5 L11 14 L18 14 Z" fill="${renkHex(p.renk)}" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg><span style="background:${renkHex(p.renk)}">${kacis(p.ad)}</span>`;
      $('fareler')?.appendChild(el);
      f = { el, x, y, hx: x, hy: y }; fareler.set(no, f);
    }
    f.hx = x; f.hy = y; if (ani) { f.x = x; f.y = y; }
  }
  function kartMerkez(i) {
    const kap = $('kartlar').getBoundingClientRect(), el = $('kartlar').querySelector(`.pk[data-i="${i}"]`);
    if (!el || !kap.width) return { x: 0.5, y: 0.5 };
    const r = el.getBoundingClientRect();
    return { x: (r.left + r.width * (0.35 + Math.random() * 0.3) - kap.left) / kap.width, y: (r.top + r.height * (0.4 + Math.random() * 0.3) - kap.top) / kap.height };
  }
  const botFare = {};
  function fareKare(dt) {
    const secimde = O && O.faz === 'secim';
    $('fareler')?.classList.toggle('gizli', !secimde);
    if (!secimde) return;
    // botların faresi kartların üstünde gezinir
    O.oyuncular.forEach(p => {
      if (!p.bot || O.cikti.has(p.no)) return;
      const b = botFare[p.no] ||= { t: 0 };
      b.t -= dt;
      if (b.t <= 0) {
        const bos = O.secim.kartlar.map((k, i) => (k.alan === null || k.alan === undefined ? i : -1)).filter(i => i >= 0);
        const almadi = O.secim.aldi[p.no] === undefined;
        if (bos.length) { const m = kartMerkez(bos[Math.floor(Math.random() * bos.length)]); fareAyarla(p.no, m.x, m.y + (almadi ? 0 : 0.45 + Math.random() * 0.3)); }
        b.t = almadi ? 0.35 + Math.random() * 0.35 : 0.9 + Math.random() * 1.2;
      }
    });
    const k = 1 - Math.exp(-dt * 9);
    fareler.forEach(f => { f.x += (f.hx - f.x) * k; f.y += (f.hy - f.y) * k; f.el.style.left = (f.x * 100) + '%'; f.el.style.top = (f.y * 100) + '%'; });
  }
  let sonFare = 0;
  addEventListener('pointermove', e => {
    if (!O || O.faz !== 'secim' || performance.now() - sonFare < 80) return;
    const kap = $('kartlar').getBoundingClientRect(); if (!kap.width) return;
    sonFare = performance.now();
    eve({ tip: 'fare', x: +((e.clientX - kap.left) / kap.width).toFixed(3), y: +((e.clientY - kap.top) / kap.height).toFixed(3) });
  });

  // ---------- Yol koyma ----------
  function benimYolum() { const t = O?.yolEl?.[O.benNo]; if (!t) return null; return O.yolAyna && Dunya.YOLLAR[t].ayna ? Dunya.YOLLAR[t].ayna : t; }
  function yolPanelCiz() {
    const t = benimYolum(), r = $('yolResim');
    r.classList.toggle('gizli', !t || r.dataset.yok === t);
    if (!t) { $('yolDurum').textContent = 'Bu turda yolun yok. Diğerlerini izle.'; $('yolEkleBtn').disabled = true; $('yolCevirBtn').classList.add('gizli'); return; }
    const src = Sahne.kartResmi('yol', t); if (r.getAttribute('src') !== src) { r.onerror = () => { r.dataset.yok = t; r.classList.add('gizli'); }; r.src = src; }
    $('yolCevirBtn').classList.toggle('gizli', !Dunya.YOLLAR[O.yolEl[O.benNo]].ayna || O.yolKoydum);
    $('yolEkleBtn').disabled = O.yolKoydum;
    $('yolDurum').textContent = O.yolKoydum ? 'Yolun eklendi!' : 'Kim önce eklerse pist onun yoluyla devam eder!';
  }
  function yolHayaletGuncelle() { if (O) Sahne.yolHayalet(O.sahnede && O.faz === 'yolKoy' && !O.yolKoydum ? O.dizi : null, benimYolum()); }
  function yolEkle() { if (!O || O.faz !== 'yolKoy' || O.yolKoydum || !benimYolum()) return; O.yolKoydum = true; Sahne.yolHayalet(null); eve({ tip: 'yolKoy', ayna: O.yolAyna }); yolPanelCiz(); }
  function yolCevir() { if (!O || O.faz !== 'yolKoy' || O.yolKoydum) return; O.yolAyna = !O.yolAyna; Ses.don(); yolPanelCiz(); yolHayaletGuncelle(); }
  $('yolEkleBtn').onclick = yolEkle;
  $('yolCevirBtn').onclick = yolCevir;

  // ---------- Yerleştirme ----------
  function yerlestirPanelCiz() {
    const tur = O.el[O.benNo];
    const el = $('elimde');
    if (!tur) { el.innerHTML = '<div>Bu turda tuzağın yok. Diğerlerini izle.</div>'; el.style.setProperty('--k', '#888'); $('koyBtn').disabled = $('donBtn').disabled = true; return; }
    const T = T_[tur], r = resim('tuzak', tur);
    el.style.setProperty('--k', K_[T.kat].renk);
    if (T.kisisel) el.innerHTML = `${r}<div>${T.ad} senin!<small>${T.acik}</small></div>`;
    else if (O.koydu[O.benNo]) el.innerHTML = `${r}<div>Koydun! Diğerleri bekleniyor.</div>`;
    else if (O.bekliyor) el.innerHTML = `${r}<div>Koyuluyor…</div>`;
    else el.innerHTML = `${r}<div>${T.ad}<small>${T.acik}</small>${O.redYazi ? `<small class="hata">${kacis(O.redYazi)}</small>` : ''}</div>`;
    const yapabilir = !T.kisisel && !O.koydu[O.benNo] && !O.bekliyor;
    $('koyBtn').disabled = !yapabilir; $('donBtn').disabled = !yapabilir;
  }
  const yerlestiriyorum = () => O && O.faz === 'yerlestir' && O.el[O.benNo] && !T_[O.el[O.benNo]].kisisel && !O.koydu[O.benNo] && !O.bekliyor;
  const ceyrek = a => Math.round(a / (Math.PI / 4)) * (Math.PI / 4);
  function dondur(y = 1) { if (!yerlestiriyorum()) return; O.yer.donus += y * Math.PI / 4; O.yer.oturdu = false; O.yer.degisti = true; Ses.don(); }
  // Tuzak yolun yönüne göre döner, R ile çevrilir (rampa hep ileri bakar)
  const yonBul = (tur, x, y, z) => { const i = Dunya.ilerlemeBul(O.d, x, y, z); return ceyrek((i >= 0 ? O.d.cizgi[i].a : 0) + (tur === 'duvar' || tur === 'blok' ? Math.PI / 2 : 0) + (tur === 'rampa' ? 0 : O.yer.donus)); };
  // İmlecin gösterdiği nokta kurala uymuyorsa tuzak en yakın uygun yere kendiliğinden kayar
  function yerOturt() {
    const Y = O.yer, tur = O.el[O.benNo], h = Y.ham; if (Y.oturdu || !h) return; Y.oturdu = true; Object.assign(Y, h); Y.r = yonBul(tur, Y.x, Y.y, Y.z);
    if (!Y.yolda || tur === 'silgi' || tur === 'bomba' || !Dunya.yerlestirmeHatasi(O.d, tur, Y.x, Y.y, Y.z, Y.r)) return;
    const i = Dunya.ilerlemeBul(O.d, h.x, h.y, h.z); if (i < 0) return; const p = O.d.cizgi[i], L = [];
    for (let u = -6; u <= 6; u += 1.5) for (let v = -5; v <= 5; v += 0.5) { const m = Math.hypot(u * 1.25, v); if (m > 0.1 && m < 6.6) L.push([m, u, v]); } L.sort((a, b) => a[0] - b[0]);
    for (const [, u, v] of L) { const x = h.x + p.fx * u - p.fz * v, z = h.z + p.fz * u + p.fx * v, zm = Dunya.zemin(O.d, x, z, h.y + 1, 0); if (!zm || Math.abs(zm.h - h.y) > 2.5) continue; const r = yonBul(tur, x, zm.h, z); if (!Dunya.yerlestirmeHatasi(O.d, tur, x, zm.h, z, r)) { Y.x = x; Y.y = zm.h; Y.z = z; Y.r = r; return; } }
  }
  function koyDene() {
    if (!yerlestiriyorum()) return;
    yerOturt(); const tur = O.el[O.benNo], { x, y, z, r } = O.yer;
    if (!O.yer.yolda && tur !== 'bomba' && tur !== 'silgi') { O.redYazi = 'Yolun üstüne koymalısın'; Ses.olmaz(); yerlestirPanelCiz(); return; }
    const hata = Dunya.yerlestirmeHatasi(O.d, tur, x, y, z, r);
    if (hata) { O.redYazi = hata; Ses.olmaz(); yerlestirPanelCiz(); return; }
    O.bekliyor = true; O.redYazi = '';
    eve({ tip: 'koy', x, y, z, r });
    yerlestirPanelCiz();
  }
  function yerAyarla(px, py) {
    const p = Sahne.ekrandanYola(px, py);
    O.yer.yolda = !!p;
    if (!p) { O.yer.degisti = true; return; }
    const x = Math.round(p.x * 4) / 4, z = Math.round(p.z * 4) / 4, zm = Dunya.zemin(O.d, x, z, p.y + 0.5, 0);
    O.yer.ham = { x, y: zm ? zm.h : p.y, z }; O.yer.oturdu = false; O.yer.degisti = true;
  }
  let sonImlec = 0;
  function yerlestirKare() {
    const tur = O.el[O.benNo];
    if (!yerlestiriyorum()) { Sahne.hayaletAyarla(null); $('ipucu').textContent = ''; return; }
    const Y = O.yer;
    if (Y.degisti) {
      Y.degisti = false; yerOturt(); if (!Y.ham) Y.r = yonBul(tur, Y.x, Y.y, Y.z);
      Y.hata = !Y.yolda && tur !== 'bomba' && tur !== 'silgi' ? 'Yolun üstüne getir' : Dunya.yerlestirmeHatasi(O.d, tur, Y.x, Y.y, Y.z, Y.r);
      Y.hedefler = tur === 'silgi' ? [Dunya.silgiHedefi(O.d, Y.x, Y.y, Y.z)].filter(Boolean).map(p => p.id) : tur === 'bomba' ? Dunya.bombaHedefleri(O.d, Y.x, Y.y, Y.z).map(p => p.id) : [];
      Y.imlecBekliyor = true;
    }
    if (Y.imlecBekliyor && performance.now() - sonImlec > 120) { Y.imlecBekliyor = false; sonImlec = performance.now(); eve({ tip: 'imlec', x: Y.x, y: Y.y, z: Y.z, r: Y.r }); }
    Sahne.hayaletAyarla(tur, Y.x, Y.y, Y.z, Y.r, !Y.hata);
    Sahne.vurgula(Y.hedefler || []);
    $('ipucu').textContent = Y.hata ? Y.hata : (dokun ? '' : 'Tıkla: koy. R: çevir. Sol tuşla sürükle: döndür. Sağ tuşla sürükle: kaydır. Tekerlek: yakınlaş.');
  }
  // Fare / parmak: sol sürükle = döndür (360°), sağ sürükle / iki parmak = kaydır, tekerlek / iki parmak sıkıştır = yaklaş.
  // Kısa tıklama tuzağı koyar, kısa sağ tık çevirir.
  const kanvas = $('sahne');
  const parmaklar = new Map();
  let surukle = null, ikiParmak = null;
  const kameraSerbest = () => O && O.faz !== 'puan' && O.faz !== 'son' && (O.faz !== 'yaris' || O.izle?.mod === 'serbest');
  kanvas.addEventListener('pointerdown', e => {
    Ses.baslat();
    if (!kameraSerbest()) return;
    if (ucuyor() && e.pointerType === 'mouse' && document.pointerLockElement !== kanvas) { fareKilitle(); return; }   // serbest bakış: tıkla, fare kilitlensin
    parmaklar.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try { kanvas.setPointerCapture(e.pointerId); } catch (x) { }
    if (parmaklar.size === 2) { const [a, b] = [...parmaklar.values()]; ikiParmak = { mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) }; if (surukle) surukle.kaydi = true; return; }
    surukle = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, buton: e.button, tip: e.pointerType, kaydi: false };
  });
  kanvas.addEventListener('pointermove', e => {
    if (document.pointerLockElement === kanvas) return;   // kilitliyken dönüşü aşağıdaki mousemove yapar
    if (parmaklar.has(e.pointerId)) parmaklar.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ikiParmak && parmaklar.size >= 2 && !ucuyor()) {
      const [a, b] = [...parmaklar.values()], mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, d = Math.hypot(a.x - b.x, a.y - b.y);
      const k = Sahne.ekranKaydirma(mx - ikiParmak.mx, my - ikiParmak.my); Sahne.kameraKaydir(k.dx, k.dz);
      if (ikiParmak.d > 10 && d > 10) Sahne.kameraYakinlas(d / ikiParmak.d);
      Object.assign(ikiParmak, { mx, my, d });
      return;
    }
    if (surukle) {
      const dx = e.clientX - surukle.x, dy = e.clientY - surukle.y;
      if (Math.hypot(e.clientX - surukle.sx, e.clientY - surukle.sy) > 7) surukle.kaydi = true;
      if (ucuyor()) { bakisCevir(dx, dy, surukle.tip === 'touch' ? 1.5 : 1); surukle.x = e.clientX; surukle.y = e.clientY; return; }
      if (surukle.kaydi) {
        if (surukle.buton === 2) { const k = Sahne.ekranKaydirma(dx, dy); Sahne.kameraKaydir(k.dx, k.dz); }
        else Sahne.kameraDondur(dx, dy);
      }
      surukle.x = e.clientX; surukle.y = e.clientY;
    }
    if (e.pointerType !== 'touch' && yerlestiriyorum() && !(surukle && surukle.kaydi)) yerAyarla(e.clientX, e.clientY);
  });
  const birak = e => {
    parmaklar.delete(e.pointerId);
    if (parmaklar.size < 2) ikiParmak = null;
    const s = surukle; if (parmaklar.size === 0) surukle = null;
    if (e.type !== 'pointerup' || !s || s.kaydi || !yerlestiriyorum()) return;
    if (s.buton === 2) { dondur(1); return; }
    yerAyarla(e.clientX, e.clientY);
    if (s.tip !== 'touch') koyDene();
  };
  kanvas.addEventListener('pointerup', birak);
  kanvas.addEventListener('pointercancel', birak);
  kanvas.addEventListener('contextmenu', e => e.preventDefault());
  kanvas.addEventListener('wheel', e => {
    if (!kameraSerbest()) return;
    e.preventDefault();
    const I = O.izle;
    if (ucuyor()) { const k = e.deltaY > 0 ? -1.5 : 1.5, cp = Math.cos(I.pitch); I.poz.x += Math.cos(I.yaw) * cp * k; I.poz.y -= Math.sin(I.pitch) * k; I.poz.z += Math.sin(I.yaw) * cp * k; return; }   // tekerlek: baktığın yöne git
    Sahne.kameraYakinlas(e.deltaY > 0 ? 0.88 : 1.14);
  }, { passive: false });
  // ---------- Serbest bakış: FiraRun'daki uçan kamera ----------
  const ucuyor = () => O?.faz === 'yaris' && O.izle?.mod === 'serbest' && !!O.izle.poz;
  // Fare kilidi: serbest bakışta fareye basmadan, sadece oynatarak etrafa bak. ESC imleci bırakır, tıklayınca yeniden kilitlenir.
  function fareKilitle() { if (dokun || !ucuyor() || document.pointerLockElement === kanvas) return; try { const s = kanvas.requestPointerLock(); if (s && s.catch) s.catch(() => {}); } catch (x) { } }
  function fareBirak() { if (document.pointerLockElement === kanvas) try { document.exitPointerLock(); } catch (x) { } }
  document.addEventListener('mousemove', e => { if (document.pointerLockElement === kanvas && ucuyor()) bakisCevir(e.movementX || 0, e.movementY || 0, 0.8); });
  document.addEventListener('pointerlockchange', () => { if (O?.izle) izlePanelCiz(); });
  function bakisCevir(dx, dy, k = 1) { const I = O.izle; I.yaw += dx * 0.0042 * k; I.pitch = Math.max(-1.45, Math.min(1.45, I.pitch + dy * 0.0036 * k)); }
  const joy = { x: 0, y: 0, id: null }, J = $('joystick'), JT = $('joyTop');
  function joyAyarla(e) {
    const r = J.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, R = r.width / 2;
    let dx = (e.clientX - cx) / R, dy = (e.clientY - cy) / R; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
    joy.x = dx; joy.y = dy; JT.style.transform = `translate(${dx * R * 0.6}px, ${dy * R * 0.6}px)`;
  }
  J.addEventListener('pointerdown', e => { e.preventDefault(); Ses.baslat(); joy.id = e.pointerId; try { J.setPointerCapture(e.pointerId); } catch (x) { } joyAyarla(e); });
  J.addEventListener('pointermove', e => { if (joy.id === e.pointerId) joyAyarla(e); });
  const joyBirak = e => { if (joy.id !== e.pointerId) return; joy.id = null; joy.x = joy.y = 0; JT.style.transform = ''; };
  J.addEventListener('pointerup', joyBirak); J.addEventListener('pointercancel', joyBirak); J.addEventListener('lostpointercapture', joyBirak);
  function ucanKare(dt) {
    // W baktığın yöne (aşağı bakıyorsan aşağı) götürür, A/D yana, Boşluk yukarı, Shift aşağı
    const I = O.izle, v = k => tus.has(k), hz = 22 * dt;
    let ileri = (v('w') || v('arrowup') ? 1 : 0) - (v('s') || v('arrowdown') ? 1 : 0), yan = (v('d') || v('arrowright') ? 1 : 0) - (v('a') || v('arrowleft') ? 1 : 0);
    if (joy.id !== null) { ileri = -joy.y; yan = joy.x; }
    const yuk = (v(' ') ? 1 : 0) - (v('shift') ? 1 : 0);
    const cp = Math.cos(I.pitch), fx = Math.cos(I.yaw) * cp, fy = -Math.sin(I.pitch), fz = Math.sin(I.yaw) * cp;
    I.poz.x += (fx * ileri - Math.sin(I.yaw) * yan) * hz;
    I.poz.y += (fy * ileri + yuk) * hz;
    I.poz.z += (fz * ileri + Math.cos(I.yaw) * yan) * hz;
    const B = Sahne.yolKutusu(O.d);
    I.poz.x = Math.max(B.x0 - 60, Math.min(B.x1 + 60, I.poz.x)); I.poz.z = Math.max(B.z0 - 60, Math.min(B.z1 + 60, I.poz.z));
    I.poz.y = Math.max(Math.max(Dunya.yerY(O.d, I.poz.x, I.poz.z), Dunya.SU_Y) + 1.2, Math.min(B.y1 + 60, I.poz.y));
    Sahne.kameraUcan(I.poz, I.yaw, I.pitch);
  }
  $('donBtn').onclick = () => dondur(1);
  $('koyBtn').onclick = koyDene;
  $('yakinBtn').onclick = () => Sahne.kameraYakinlas(1.3);
  $('uzakBtn').onclick = () => Sahne.kameraYakinlas(0.77);

  // ---------- Sürüş tuşları ----------
  const tus = new Set(), dokunTus = new Set();
  let otopilot = null;   // sadece test için
  let kurtarBasildi = false;
  const kameraDegis = () => { if (O?.faz === 'yaris' && O.izle?.mod !== 'serbest') akis('Kamera: ' + Sahne.kameraTip()); };
  addEventListener('keydown', e => {
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) || e.ctrlKey || e.metaKey) return;
    const k = e.key.toLowerCase();
    if (O && ['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (!e.repeat) {
      if (k === 'r') { if (O?.faz === 'yerlestir') dondur(1); else if (O?.faz === 'yolKoy') yolCevir(); else kurtarBasildi = true; }
      if ((k === 'enter' || k === ' ') && O?.faz === 'yolKoy') yolEkle();
      if (k === 'q' && O?.faz === 'yerlestir') dondur(-1);
      if (k === 'm') mikDegistir();
      if (k === 'c') kameraDegis();
    }
    tus.add(k);
  });
  addEventListener('keyup', e => { tus.delete(e.key.toLowerCase()); if (O && e.key === ' ' && !/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) e.preventDefault(); });      // boşluk (el freni) son tıklanan düğmeye basmasın
  addEventListener('blur', () => { tus.clear(); dokunTus.clear(); });
  document.querySelectorAll('[data-t]').forEach(b => {
    const t = b.dataset.t;
    const bas = e => { e.preventDefault(); Ses.baslat(); dokunTus.add(t); b.classList.add('basili'); if (t === 'kurtar') kurtarBasildi = true; try { b.setPointerCapture(e.pointerId); } catch (x) { } };
    const kalk = () => { dokunTus.delete(t); b.classList.remove('basili'); };
    b.addEventListener('pointerdown', bas); b.addEventListener('pointerup', kalk); b.addEventListener('pointercancel', kalk); b.addEventListener('lostpointercapture', kalk);
  });
  $('kameraBtn').onclick = e => { kameraDegis(); e.currentTarget.blur(); };
  {
    const K = $('kornaBtn'), kalk = () => dokunTus.delete('korna');
    K.addEventListener('pointerdown', e => { e.preventDefault(); Ses.baslat(); dokunTus.add('korna'); try { K.setPointerCapture(e.pointerId); } catch (x) { } });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => K.addEventListener(t, kalk));
  }
  function surusGoster(v) { document.querySelectorAll('.surus').forEach(e => { if (e.id !== 'ipucu') e.classList.toggle('gizli2', !v); }); }
  surusGoster(false);
  // Oyun kolu: sol çubuk direksiyon, tetikler gaz ve fren, omuz düğmeleri (LB, RB) el freni, A nitro, B kurtar, X korna, Y kamera
  const kol = { don: 0, gaz: 0, nitro: false, el: false, korna: false, onceB: false, onceY: false, var_: null };
  function kolOku() {
    let g = null; try { g = [...(navigator.getGamepads?.() || [])].find(x => x && x.connected && x.buttons.length > 7); } catch (e) { }
    kol.var_ = g; if (!g) { kol.don = kol.gaz = 0; kol.nitro = kol.el = kol.korna = false; return; }
    const x = g.axes[0] || 0, b = i => g.buttons[i]?.value || 0;
    kol.don = Math.abs(x) < 0.12 ? 0 : Math.sign(x) * ((Math.abs(x) - 0.12) / 0.88) ** 1.3;
    kol.gaz = b(7) - b(6); if (Math.abs(kol.gaz) < 0.06) kol.gaz = 0;
    kol.nitro = b(0) > 0.5; kol.el = b(4) > 0.5 || b(5) > 0.5; kol.korna = b(2) > 0.5;
    const B = b(1) > 0.5, Y = b(3) > 0.5; if (B && !kol.onceB) kurtarBasildi = true; if (Y && !kol.onceY) kameraDegis(); kol.onceB = B; kol.onceY = Y;
  }
  function titret(g) {
    if (dokun) { try { navigator.vibrate?.(Math.round(20 + 90 * g)); } catch (e) { } }
    try { kol.var_?.vibrationActuator?.playEffect?.('dual-rumble', { duration: 90 + 260 * g, strongMagnitude: Math.min(1, 0.3 + g), weakMagnitude: Math.min(1, 0.2 + g * 0.7) })?.catch?.(() => {}); } catch (e) { }
  }
  function girdiAl() {
    const v = k => tus.has(k);
    let gaz = (v('w') || v('arrowup') || dokunTus.has('gaz')) ? 1 : 0;
    if (v('s') || v('arrowdown') || dokunTus.has('fren')) gaz = -1;
    let don = ((v('d') || v('arrowright') || dokunTus.has('sag')) ? 1 : 0) - ((v('a') || v('arrowleft') || dokunTus.has('sol')) ? 1 : 0);
    const turbo = v('shift') || v('e') || dokunTus.has('nitro') || kol.nitro;   // basılı tuttukça nitro yanar
    const el = v(' ') || dokunTus.has('el') || kol.el;                          // el freni: basılı tuttukça çekili
    if (!gaz) gaz = kol.gaz; if (!don) don = kol.don;
    if (otopilot && O?.ben) return Dunya.botGirdi(otopilot.bot ||= { a: O.ben, no: 0, hata: 0.04 }, O.d, O.yarisT, 1 / 60);
    return { gaz, don, turbo, el };
  }

  // ---------- Yarış ----------
  function yarisBasla(m) {
    arabalariKaldir();
    Object.assign(O, { yarisT: -m.geriSayim, yarisSon: m.kalan, bitenler: [], sureler: {}, sonGeriSayi: null, sonGonder: -9, siraT: 0, haritaT: 0, kurtarT: -9, bitirmeT: null, takipte: false, bolge: [0, 0, 0, 0], gos: { hava: 0, yuv: 0, tak: 0, yer: 0, kay: 0, mes: 0, ara: 0 } });
    dunyaYenile(); O.d.mayinKapali = new Map(); Efekt.temizle(false);
    O.oyuncular.forEach(p => {
      const y = m.yerler[p.no]; if (!y) return;
      const A = Sahne.arabaYap(p.renk, p.ad, p.no !== O.benNo), a = Dunya.yeniAraba(y.x, y.y || 0, y.z, y.a);
      O.arabalar.set(p.no, { no: p.no, A, s: a, kar: [], kuyruk: [], surtG: 0 }); a.ufo = 0;
      if (p.no === O.benNo) {
        O.ben = a; if (otopilot) otopilot = {};
        const g = m.guc?.[p.no] || {};
        a.kalkan = g.kalkan || 0; a.nitro = a.nitroAzami = 2 + (g.nitro || 0) * 4.5; a.roket = g.roket ? 1 : 0; a.hayalet = g.hayalet ? 1 : 0;
        if (g.roket) akis('Roket kalkış hazır: yeşil yanınca fırlayacaksın!', 'iyi');
        if (g.hayalet) akis('Bu yarışta hayaletsin: arabalar içinden geçer.', 'iyi');
      }
    });
    O.d.arabalar = [...O.arabalar.values()].map(c => c.s);
    O.arabalar.forEach(c => Sahne.arabaGuncelle(c.A, c.s, 1 / 60));
    const c = O.arabalar.get(O.benNo) || O.arabalar.values().next().value;
    if (c) {      // geri sayımda kamera arabanın önünden arkasına dolanır: önünde araba varsa yolun dışından, yoksa (kapının ayağı girmesin) yolun ortasından ve yandakinin üstünden
      const s = c.s, onuDolu = [...O.arabalar.values()].some(o => o.s.x - s.x > 3 && Math.abs(o.s.z - s.z) < 2), yon = (s.z > 0) === onuDolu ? 1 : -1;
      Sahne.kameraSinema({ h: s, A: c.A, R: 8.2, w0: s.a + yon * 0.5, hiz: yon * 0.98, yuk: 1.7, kemer: onuDolu ? 0.5 : 1.7, sure: 2.2, fov: 50, bul: 0 });
    }
    { const b = O.d.cizgi[Math.min(O.d.cizgi.length - 1, Dunya.BAS_UZ + 6)]; Sahne.yansimaCek(b.x, b.y, b.z); }
    Tekrar.basla([...O.arabalar.keys()]);
    fazYaz(`${O.tur}. yarış`, 'yesil');
    $('yarisBilgi').classList.remove('gizli'); $('gosterge').classList.toggle('gizli', !O.ben); Hud.sifirla();
    surusGoster(!!O.ben);
    $('ipucu').textContent = O.ben && !dokun ? 'W: gaz. S: fren. A ve D: direksiyon. Boşluk: el freni. Shift: nitro. C: kamera. H: korna. R: kurtar.' : '';
    $('ipucu').classList.add('surus'); setTimeout(() => { if (O?.faz === 'yaris' && !O.izle) $('ipucu').textContent = ''; }, 9000);
    if (O.ben && !dokun && O.tur === 1) akis('Boşluk: el freni. Shift: nitro.', 'iyi');
    if (O.ben) { Ses.motorBaslat(); nitroCiz(O.ben); }
  }
  // Evden gelen araba hâlleri: saatiyle birlikte sıraya konur, ekranda çok az geriden ve yumuşak gösterilir
  function durumGeldi(m) {
    if (O.yarisT == null || !Number.isFinite(m.t)) return;
    const f = m.t - O.yarisT; O.yarisT += Math.abs(f) > 0.6 ? f : f * (Math.abs(f) < 0.06 ? 0.015 : 0.12);
    m.l.forEach(([no, ...l]) => {
      if (no === O.benNo) return;
      const c = O.arabalar.get(no), s = c && Motor.arabaAc(l); if (!s) return;
      const sonK = c.kar[c.kar.length - 1]; if (sonK && m.t <= sonK.t) return;
      s.t = m.t; c.kar.push(s); if (c.kar.length > 40) c.kar.shift();
    });
  }
  const bolgeEkle = o => { if (o.lx === undefined) return; const x = o.lx / 2.02, z = o.lz / 0.88, i = Math.abs(x) >= Math.abs(z) ? (x > 0 ? 0 : 1) : (z < 0 ? 2 : 3); O.bolge[i] = Math.min(1, O.bolge[i] + o.guc / 34); };
  // Kendi arabamın olayları: görüntü, ses, yazı ve diğerlerine haber
  function olayIsle(ol) {
    const a = O.ben, c = O.arabalar.get(O.benNo), t = O.yarisT, V = []; if (!c) return;
    for (const o of ol) {
      const v = Motor.vurusYap(o); if (v) V.push(v);
      Tekrar.olay(t, O.benNo, o);
      Olay.goster(c, o, true);
      if (Olay.DARBE.has(o.tip)) { bolgeEkle(o); if (o.guc > 4) titret(Math.min(1, o.guc / 18)); }
      switch (o.tip) {
        case 'mayin': case 'kapan':
          eve({ tip: 'mayin', pid: o.pid, x: o.x, y: o.y, z: o.z, kapan: o.tip === 'kapan' });
          O.d.mayinKapali.set(o.pid, t + 4); Tekrar.patla(t, o.pid, o.tip === 'kapan', o.x, o.y, o.z);
          if (o.yakalandi) akis('Ayı kapanına yakalandın!', 'kotu');
          break;
        case 'patlak': akis('Lastiğin patladı! 4 saniye yavaşsın.', 'kotu'); break;
        case 'ters': akis('Direksiyon ters döndü!', 'kotu'); break;
        case 'ufo': Sahne.kameraTakip(a, true, c.A); akis('UFO seni geri götürdü!', 'kotu'); break;
        case 'kalkan': akis('Kalkan seni korudu!', 'iyi'); break;
        case 'dogdu': Sahne.kameraTakip(a, true, c.A); O.bolge = [0, 0, 0, 0]; Object.assign(O.gos, { hava: 0, yuv: 0, tak: 0, kay: 0, mes: 0 }); break;
        case 'bitis': {
          eve({ tip: 'bitir' });
          const sira = O.bitenler.length + (O.bitenler.includes(O.benNo) ? 0 : 1);
          Ses.bitis(sira === 1); Efekt.konfeti(a.x, a.y + 3, a.z, 90, a.vx * 0.5, a.vz * 0.5); Sahne.sarsinti(0.3);
          buyuk(sira === 1 ? 'Birinci!' : `${sira}. oldun!`, `+${[3, 2, 1][Math.min(sira, 3) - 1]} puan`, 2200);
          O.bitirmeT = O.yarisT; $('gosterge').classList.add('gizli'); surusGoster(false);
          Sahne.kameraSinema({ h: a, A: c.A, R: 7.5, w0: a.a + 2.2, hiz: -0.75, yuk: 1.7, fov: 50 }); Sahne.kameraGec(0.7);
          break;
        }
      }
    }
    if (V.length) eve({ tip: 'vurus', l: V });
  }
  // Gösteri: takla, uzun uçuş ve uzun kayış nitro kazandırır
  function odul(yazi, sn) {
    const a = O.ben, once = a.nitro; a.nitro = Math.min(a.nitroAzami, a.nitro + sn);
    gosteriYaz(yazi, a.nitro > once + 0.05 ? `+${(a.nitro - once).toFixed(1).replace('.', ',')} sn nitro` : ''); Ses.odul();
  }
  function gosteriKare(a, dt) {
    const G = O.gos; if (a.bitti || a.dus > 0 || a.ufoKal || a.topar) { G.hava = G.yuv = G.tak = G.kay = G.mes = 0; return; }
    const q = a.q, uy = 1 - 2 * (q[0] * q[0] + q[2] * q[2]);
    const fx = 1 - 2 * (q[1] * q[1] + q[2] * q[2]), fy = 2 * (q[0] * q[1] + q[3] * q[2]), fz = 2 * (q[0] * q[2] - q[3] * q[1]);
    const rx = 2 * (q[0] * q[2] + q[3] * q[1]), ry = 2 * (q[1] * q[2] - q[3] * q[0]), rz = 1 - 2 * (q[0] * q[0] + q[1] * q[1]);
    if (a.havada || uy < 0.8) { G.hava += dt; G.yer = 0; G.yuv += (a.wx * fx + a.wy * fy + a.wz * fz) * dt; G.tak += (a.wx * rx + a.wy * ry + a.wz * rz) * dt; }
    else if (G.hava > 0 && (G.yer += dt) > 0.22) {
      const n = Math.round(Math.max(Math.abs(G.yuv), Math.abs(G.tak)) / 6.2832 - 0.12);
      if (n > 0) odul(n > 1 ? `${n} takla birden!` : 'Takla attın!', 1.3 * n); else if (G.hava > 1.15) odul('Uzun uçuş!', (G.hava - 0.5) * 0.9);
      G.hava = G.yuv = G.tak = 0;
    }
    const v = Math.hypot(a.vx, a.vz);
    if (!a.havada && a.kayiyor > 0.32 && v > 8 && a.yerde === 'yol') { G.kay += dt; G.mes += v * dt; G.ara = 0; }
    else if (G.kay > 0 && (G.ara += dt) > 0.3) { if (G.kay > 0.85 && uy > 0.8) odul(`${Math.round(G.mes)} metre kaydın!`, Math.min(1.4, G.kay * 0.6)); G.kay = G.mes = 0; }
  }
  // Başlangıç ışığı: 3, 2 kırmızı · 1 sarı · yeşil
  function isikYak(n) {
    const L = $('isik'), bu = O; L.className = n > 1 ? 'kirmizi' : n === 1 ? 'kirmizi sari' : 'yesil'; L.style.opacity = 1;
    L.children[0].textContent = n > 0 ? n : '';
    if (n <= 0) { setTimeout(() => { L.style.opacity = 0; }, 650); setTimeout(() => { if (O === bu && O.sonGeriSayi === 0) L.classList.add('gizli'); }, 1050); }
  }

  function yarisKare(dt) {
    O.yarisT += dt;
    const t = O.yarisT, a = O.ben, benC = O.arabalar.get(O.benNo);
    if (t < 0.9) {
      const n = Math.max(0, Math.ceil(-t));
      if (n !== O.sonGeriSayi) { O.sonGeriSayi = n; isikYak(n); if (n > 0) Ses.geriSayim(); else Ses.basla(); }
      if (!O.takipte && t > -0.8) { O.takipte = true; const c = benC || O.arabalar.values().next().value; if (c) { Sahne.kameraTakip(c.s, true, c.A); Sahne.kameraGec(0.75); } }
    }
    kolOku();
    if (a && benC && t >= 0) {
      const g = girdiAl();
      if (kurtarBasildi) { kurtarBasildi = false; if (!a.bitti && !(a.dus > 0) && t - O.kurtarT > 2) { O.kurtarT = t; Dunya.yenidenDog(a, O.d); olayIsle([{ tip: 'dogdu' }]); } }
      const n = Math.max(1, Math.ceil(dt * 60 - 0.05)), h = dt / n;
      for (let i = 0; i < n; i++) {
        const ol = []; Dunya.adim(a, g, O.d, t - dt + h * (i + 1), h, ol);
        O.arabalar.forEach((c, no) => { if (no !== O.benNo) Dunya.arabaCarp(a, c.s, ol); });
        if (ol.length) olayIsle(ol);
      }
      a.fren = g.gaz < 0 && !a.havada ? 1 : 0; a.ufo = a.ufoKal ? 1 : 0; a.korna = !a.bitti && (tus.has('h') || dokunTus.has('korna') || kol.korna) ? 1 : 0;
      gosteriKare(a, dt);
      if (t - O.sonGonder > (mod === 'yerel' ? 1 / 30 : 1 / 15) - 0.004) { O.sonGonder = t; eve({ tip: 'ben', d: Motor.arabaPaket(a) }); }
      const hiz = Math.hypot(a.vx, a.vz);
      if (!a.bitti) Ses.motorAyarla(a.havada ? hiz * 1.3 : hiz, g.gaz, a.turboT > 0, !!a.elCek);
      nitroCiz(a);
    } else if (a) { kurtarBasildi = false; Ses.motorAyarla(0, girdiAl().gaz, false); }
    // diğerleri: iki hâl arasını doldur, olaylarını tam o anda göster
    const tg = t - (mod === 'yerel' ? 0.06 : 0.12);
    O.arabalar.forEach((c, no) => {
      if (no !== O.benNo) {
        const K = c.kar; while (K.length > 2 && K[1].t <= tg) K.shift();
        if (K.length > 1 && tg < K[1].t) { if (tg > K[0].t) Olay.ara(K[0], K[1], tg, c.s); } else if (K.length) Olay.sonra(K[K.length - 1], tg, c.s);
        while (c.kuyruk.length && (c.kuyruk[0].t <= tg || c.kuyruk.length > 30)) {
          const { o } = c.kuyruk.shift();
          if (o.tip === 'mayin' || o.tip === 'kapan') Tekrar.patla(t, o.pid, o.tip === 'kapan', o.x, o.y, o.z);
          Tekrar.olay(t, no, o); Olay.goster(c, o, O.izle?.no === no && O.izle.mod === 'oyuncu');
        }
        c.ci = c.s.ci || 0;
      } else c.ci = a ? a.ci : 0;
      c.surtG *= Math.exp(-dt * 9);
      Sahne.arabaGuncelle(c.A, c.s, dt);
      Ses.korna(no, !!c.s.korna, no === O.benNo ? null : [c.s.x, c.s.y, c.s.z]);
    });
    Tekrar.kaydet(t, no => O.arabalar.get(no)?.s);
    O.parcalar.forEach(p => { if (p.tur === 'mayin' || p.tur === 'kapan') Sahne.mayinDurum(p.id, (O.d.mayinKapali.get(p.id) ?? -1) > t); });
    // sesler: önümdeki arabanın lastiği ve rüzgârı; ötekilerin motoru
    const on = O.izle ? (O.izle.mod === 'oyuncu' ? O.arabalar.get(O.izle.no) : null) : benC, os = on?.s;
    Ses.surus(os && t >= 0 && !(os.dus > 0) ? { hiz: Math.hypot(os.vx, os.vz), kayma: os.havada ? 0 : Math.max(+os.kayiyor || 0, os.patinaj ? (os.elCek ? 0.72 : 0.45) : 0), surtun: on.surtG, hava: os.havada, nitro: os.nitroYaniyor || os.turboT > 0 } : null);
    Ses.digerleri([...O.arabalar.values()].filter(c => c !== benC && !(c.s.dus > 0)).map(c => ({ no: c.no, x: c.s.x, y: c.s.y, z: c.s.z, vx: c.s.vx || 0, vz: c.s.vz || 0, gaz: !c.s.fren && !c.s.elCek && !c.s.bitti, kayma: Math.max(+c.s.kayiyor || 0, c.s.elCek && c.s.patinaj ? 0.7 : 0), hava: c.s.havada })));
    if (!O.izle && t >= 0 && (!a || (O.bitirmeT != null && t - O.bitirmeT > 2.8))) izlemeyeBasla();
    O.siraT -= dt; O.haritaT -= dt;
    if (O.siraT <= 0) { O.siraT = 0.2; siraCiz(); }
    if (O.haritaT <= 0) {
      O.haritaT = 0.04; const m = on || benC || O.arabalar.values().next().value;
      if (m) Hud.harita(O.d, [...O.arabalar.values()].map(c => ({ no: c.no, x: c.s.x, z: c.s.z, a: c.s.a, ci: c.ci, renk: renkHex(O.oyuncular[c.no].renk), bitti: O.bitenler.includes(c.no) })), { x: m.s.x, z: m.s.z, a: m.s.a, ci: m.ci }, m.no);
    }
    if (a && !a.bitti) Hud.hiz(Math.hypot(a.vx, a.vz) * 5.9, O.bolge, dt, a.turboT > 0, !!a.elCek);
    const kalan = Math.max(0, (O.yarisSon ?? 0) - Math.max(0, t));
    $('sayac').textContent = t < 0 ? '' : `${Math.floor(kalan / 60)}:${String(Math.floor(kalan % 60)).padStart(2, '0')}`;
    $('sayac').classList.toggle('az', t >= 0 && kalan < 10);
  }
  function nitroCiz(a) {
    const oran = a.nitroAzami ? Math.max(0, a.nitro / a.nitroAzami) : 0;
    $('nitroDolu').style.height = `calc(${(oran * 100).toFixed(1)}% - ${(oran * 10).toFixed(1)}px)`;
    $('nitroGosterge').classList.toggle('yaniyor', !!a.nitroYaniyor && a.nitro > 0);
    $('nitroGosterge').classList.toggle('bos', !(a.nitro > 0)); $('nitroBtn').classList.toggle('bos', !(a.nitro > 0));
  }
  function siraCiz() {
    const ilerleme = no => {      // yol boyunca kaç metrede; yeşil yanmadan (ci 0) sıra başlangıç yerinden belli olur
      const bi = O.bitenler.indexOf(no); if (bi >= 0) return 1e6 - bi;
      const c = O.arabalar.get(no), C = c && O.d.cizgi[c.ci || 0]; if (!C) return -1;
      const u = (c.s.x - C.x) * C.fx + (c.s.z - C.z) * C.fz; return C.s + (c.ci ? Dunya.kis(u, -1.5, 1.5) : u);
    };
    const liste = [...O.arabalar.keys()].map(no => ({ no, u: ilerleme(no) })).sort((x, y) => y.u - x.u);
    O.izleListe = liste.map(x => x.no);
    if (O.izle) izleGuncelle();
    const no = O.izle ? (O.izle.mod === 'oyuncu' ? O.izle.no : null) : O.ben ? O.benNo : null, yer = liste.findIndex(x => x.no === no) + 1;
    $('siraYazi').innerHTML = yer ? `${yer}<small>. / ${liste.length}</small>` : '';
    const a = O.ben; $('gucYazi').innerHTML = !a ? '' : [a.kalkan ? '🛡️' : '', a.hayalet ? '👻' : '', a.patlakT > 0 ? '🛞' : '', a.tersT > 0 ? '🔀' : ''].filter(Boolean).map(x => `<span>${x}</span>`).join('');
  }

  // ---------- Bitirince / arabası olmayınca: arkadaşları izle ya da serbest bakış ----------
  function izlemeyeBasla() {
    if (!O || O.faz !== 'yaris' || O.izle) return;
    O.izle = { mod: 'oyuncu', no: null }; Ses.motorDurdur();
    $('izlePanel').classList.remove('gizli'); $('gosterge').classList.add('gizli');
    surusGoster(false);
    izleDegistir(0);
  }
  function izleAdaylari() { const l = (O.izleListe || [...O.arabalar.keys()]).filter(no => no !== O.benNo && O.arabalar.has(no)); const devam = l.filter(no => !O.bitenler.includes(no)); return devam.length ? devam : l; }
  function izleDegistir(yon) {
    if (!O?.izle) return;
    const l = izleAdaylari(); if (!l.length) { izleSerbest(true); return; }
    let i = l.indexOf(O.izle.no);
    i = i < 0 ? 0 : (i + yon + l.length) % l.length;
    O.izle.no = l[i]; O.izle.mod = 'oyuncu';
    const c = O.arabalar.get(O.izle.no); if (c) Sahne.kameraTakip(c.s, true, c.A);
    J.classList.add('gizli2');
    izlePanelCiz();
  }
  function izleSerbest(ac) {
    if (!O?.izle) return;
    O.izle.mod = ac ? 'serbest' : 'oyuncu';
    if (ac) {   // kamera nerede duruyorsa oradan, aynı yöne bakarak uçmaya başla
      const p = Sahne.camera.position, d = new THREE.Vector3(); Sahne.camera.getWorldDirection(d);
      O.izle.poz = { x: p.x, y: p.y, z: p.z }; O.izle.yaw = Math.atan2(d.z, d.x); O.izle.pitch = Math.max(-1.2, Math.min(1.2, -Math.asin(d.y)));
      Sahne.kameraUcan(O.izle.poz, O.izle.yaw, O.izle.pitch);
      fareKilitle();
    }
    else { fareBirak(); izleDegistir(0); }
    J.classList.toggle('gizli2', !ac);
    izlePanelCiz();
  }
  function izleGuncelle() {
    // izlediğim oyuncu bitirdiyse sıradakine geç
    const I = O.izle; if (I.mod !== 'oyuncu' || I.no === null || I.geciyor) return;
    if (!O.arabalar.has(I.no)) izleDegistir(0);
    else if (O.bitenler.includes(I.no) && izleAdaylari().some(no => !O.bitenler.includes(no))) { I.geciyor = true; setTimeout(() => { I.geciyor = false; if (O?.izle === I && I.mod === 'oyuncu') izleDegistir(0); }, 1500); }
  }
  function izlePanelCiz() {
    if (!O?.izle) return; const serbest = O.izle.mod === 'serbest', p = O.oyuncular[O.izle.no];
    $('izleAd').innerHTML = serbest || !p ? 'Serbest bakış' : plaka(p.ad, p.renk);
    $('izleSerbestBtn').textContent = serbest ? 'Oyuncuyu izle' : 'Serbest bakış';
    $('ipucu').textContent = dokun ? '' : serbest ? (document.pointerLockElement === kanvas ? 'Fareyi oynat: bak. W: baktığın yöne git. A ve D: yana. Boşluk: yukarı. Shift: aşağı. ESC: imleci bırak. F: oyuncuyu izle.' : 'Ekrana tıkla: fareyle bakmaya başla. W A S D: uç. Boşluk ve Shift: yukarı, aşağı. F: oyuncuyu izle.') : 'Q ve E: başka oyuncuyu izle. F: serbest bakış. C: kamerayı değiştir.';
  }
  $('izleOnceBtn').onclick = () => izleDegistir(-1);
  $('izleSonraBtn').onclick = () => izleDegistir(1);
  $('izleSerbestBtn').onclick = () => izleSerbest(O?.izle?.mod !== 'serbest');
  addEventListener('keydown', e => {
    if (!O?.izle || O.faz !== 'yaris' || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.repeat) return;
    const k = e.key.toLowerCase();
    if (k === 'q') izleDegistir(-1); else if (k === 'e') izleDegistir(1); else if (k === 'f') izleSerbest(O.izle.mod !== 'serbest');
  });

  // ---------- Puan: tablo solda, sağda turun en büyük kazası ağır çekimde ----------
  function puanGoster(m) {
    O.puan = m.puan;
    Ses.motorDurdur(); Ses.sus(); O.arabalar.forEach(c => { Ses.korna(c.no, false); c.kuyruk.length = 0; });
    $('ipucu').textContent = ''; $('gosteri').classList.remove('goster'); $('buyukYazi').classList.remove('goster');
    fazYaz('Puanlar', 'yesil');
    const bu = new Map(m.sonuc.map(s => [s.no, s]));
    const varis = no => { const i = m.sonuc.findIndex(s => s.no === no); return i < 0 ? 99 : i; };
    const sira = O.oyuncular.map(p => p.no).sort((a, b) => O.puan[b] - O.puan[a] || varis(a) - varis(b));   // puanlar eşitse bu yarışta önce gelen üstte
    $('turSonuBaslik').textContent = m.bitti ? 'Oyun bitti' : `${m.tur}. tur bitti`;
    $('turTablo').innerHTML = '<tr><th></th><th>Oyuncu</th><th>Süre</th><th></th><th>Puan</th></tr>' + sira.map((no, i) => {
      const p = O.oyuncular[no], s = bu.get(no), sr = O.sureler[no];
      return `<tr class="${no === O.benNo ? 'ben' : ''}"><td>${i + 1}</td><td>${plaka(p.ad, p.renk)}</td><td>${s ? (sr !== undefined ? sr.toFixed(1).replace('.', ',') + ' sn' : '') : O.cikti.has(no) ? 'çıktı' : 'bitiremedi'}</td><td class="arti">${s ? '+' + s.arti : ''}</td><td class="top">${O.puan[no]}</td></tr>`;
    }).join('');
    $('turSonuAlt').textContent = m.kimse ? 'Kimse bitiremedi! Sonraki seçimde mutlaka Söküm ya da Bomba çıkacak.' : m.bitti || !m.sonrakiSaat ? '' : `Sonraki yarış: ${saatYazi(m.sonrakiSaat)}`;
    ekranGoster('turSonu');
    let an = null; try { an = Tekrar.oynat(O.arabalar, O.d); } catch (e) { console.error(e); Tekrar.dur(); }
    $('tekrarYazi').classList.toggle('gizli', !an);
    if (!an) { const no = m.sonuc[0]?.no ?? [...O.arabalar.keys()][0], c = O.arabalar.get(no); if (c) Sahne.kameraSinema({ h: c.s, A: c.A, R: 7.6, w0: c.s.a + 0.7, hiz: 0.3, yuk: 2, fov: 46, bul: 0 }); }
  }
  function puanKare(dt) {
    if (!Tekrar.acik) { O.arabalar.forEach(c => Sahne.arabaGuncelle(c.A, c.s, dt)); return dt; }
    Tekrar.guncelle(dt);
    O.parcalar.forEach(p => { if (p.tur === 'mayin' || p.tur === 'kapan') Sahne.mayinDurum(p.id, Tekrar.kapaliMi(p.id)); });
    return dt * Math.max(0.05, Tekrar.dt);
  }

  // ---------- Oyun sonu: kazananlar bitiş çizgisinde, havai fişekler ve korna konvoyu ----------
  let kutlama = null;
  function kutlamaBitir() { if (kutlama) clearInterval(kutlama); kutlama = null; }
  function podyum(sira) {
    arabalariKaldir(); Efekt.temizle(false);
    const C = O.d.cizgi, i = Math.min(C.length - 4, O.d.bitisI + 7), P = C[i], YER = [[0, 0], [-5.2, -2.7], [-6.4, 2.7], [-11, -2.2], [-12, 2.4], [-16.5, 0]], bu = O;
    sira.slice(0, 6).forEach((no, k) => {
      const p = O.oyuncular[no], [il, yn] = YER[k], fx = Math.cos(P.a), fz = Math.sin(P.a), x = P.x + fx * il - fz * yn, z = P.z + fz * il + fx * yn, zm = Dunya.zemin(O.d, x, z, P.y + 2, 0.3);
      const a = Dunya.yeniAraba(x, zm ? zm.h : P.y, z, P.a + (k ? (yn < 0 ? 0.24 : -0.24) : 0)), A = Sahne.arabaYap(p.renk, p.ad, true); a.ufo = 0;
      O.arabalar.set(no, { no, A, s: a, kar: [], kuyruk: [], surtG: 0, ci: 0 }); Sahne.arabaGuncelle(A, a, 1 / 60);
    });
    const c = O.arabalar.get(sira[0]); if (c) Sahne.kameraSinema({ h: c.s, A: c.A, R: 7.4, w0: c.s.a + 0.2, hiz: 0.3, sal: 1.05, yuk: 1.75, fov: 50, bul: 0 });   // hep önden: arkadaki arabalar kadrajı kapatmasın
    let n = 0; const RENK = [0xff4a3a, 0x4ab8ff, 0xffd23a, 0x5aff8a, 0xc86aff, 0xff9a3a];
    const at = () => {
      if (O !== bu) { kutlamaBitir(); return; } if (document.hidden) return;
      const w = Math.random() * 6.28, r = 14 + Math.random() * 26, x = P.x + Math.cos(w) * r, z = P.z + Math.sin(w) * r;
      Ses.islik([x, P.y, z]); Efekt.havaiFisek(x, P.y + 1, z, RENK[Math.random() * 6 | 0], (x2, y2, z2) => Ses.fisek([x2, y2, z2]), 22 + Math.random() * 14);
      if (n % 4 === 0) Efekt.konfeti(P.x, P.y + 5, P.z, 60);
      if (++n > 60) kutlamaBitir();
    };
    kutlamaBitir(); kutlama = setInterval(at, 850); at(); setTimeout(at, 350);
    sira.slice(1, 4).forEach((no, k) => { const c2 = O.arabalar.get(no); if (c2) setTimeout(() => { if (O === bu) Ses.konvoy(no, [c2.s.x, c2.s.y, c2.s.z]); }, 900 + k * 260); });
  }
  function oyunSonu(m) {
    O.bitti = true; O.faz = 'son'; $('hud').classList.add('puanda');
    O.puan = m.puan; $('tekrarYazi').classList.add('gizli');
    Ses.motorDurdur();
    const kazananlar = m.sira.filter(no => m.puan[no] === m.puan[m.sira[0]]);
    const benKazandim = kazananlar.includes(O.benNo);
    $('sonucBaslik').textContent = benKazandim ? 'Kazandın!' : kazananlar.length > 1 ? 'Berabere!' : `${ad(kazananlar[0])} kazandı!`;
    $('sonucSira').innerHTML = m.sira.map((no, i) => `<li><b>${i + 1}</b>${plaka(ad(no), O.oyuncular[no].renk)}<em>${m.puan[no]}</em></li>`).join('');
    $('tekrarBtn').classList.toggle('gizli', !yonetici());
    $('sonucBekle').classList.toggle('gizli', yonetici());
    const bu = O; perde('', () => { if (O === bu) podyum(m.sira); });
    ekranGoster('sonuc'); puanCiz();
    if (benKazandim) Ses.kazandi(); else Ses.kaybetti();
  }

  // ---------- Ana döngü ----------
  let son = performance.now(), elleSur = false, birik = 0;
  function kare(dt, cizilsin = true) {
    if (document.pointerLockElement === kanvas && !ucuyor()) fareBirak();   // serbest bakış bitince fare serbest kalsın
    let oyunT = performance.now() / 1000, cdt = dt;
    if (O) {
      fareKare(dt);
      if (O.faz === 'yerlestir') yerlestirKare();
      else if (O.faz === 'yaris') { yarisKare(dt); if (ucuyor()) ucanKare(dt); oyunT = Math.max(0, O.yarisT); }
      else if (O.faz === 'puan') { cdt = puanKare(dt); if (Tekrar.acik) oyunT = Tekrar.t; }
      else if (O.faz === 'son') O.arabalar.forEach(c => Sahne.arabaGuncelle(c.A, c.s, dt));
      if (O.faz === 'secim' || O.faz === 'yerlestir' || O.faz === 'yolKoy' || O.faz === 'puan') {
        const kalan = Math.max(0, (O.fazSon - performance.now()) / 1000);
        $('sayac').textContent = O.faz === 'puan' ? '' : Math.ceil(kalan);
        $('sayac').classList.toggle('az', kalan < 5 && O.faz !== 'puan');
        if (O.gokIs && O.faz !== 'puan' && !$('perde').classList.contains('kapali')) { if (O.gokIs.adim(3)) O.gokIs = null; }      // sonraki turun gökyüzü şimdiden, azar azar hazırlanır
      }
    } else if (Vitrin.acik) {
      Vitrin.kare(dt); oyunT = Vitrin.t;
      const V = Vitrin.V; if (V) Ses.digerleri(V.B.map(b => ({ no: b.no, x: b.a.x, y: b.a.y, z: b.a.z, vx: b.a.vx, vz: b.a.vz, gaz: !b.a.fren, kayma: +b.a.kayiyor || 0, hava: b.a.havada })));
    }
    birik += cdt; if (cizilsin) { Sahne.ciz(Math.min(0.1, birik), oyunT); birik = 0; }
    Ses.kare(dt, Sahne.camera);
  }
  let hataN = 0;
  function dongu(simdi) {
    const dt = Math.min(0.05, Math.max(0, (simdi - son) / 1000)); son = simdi;
    if (!elleSur) { try { kare(dt); } catch (e) { if (hataN++ < 5) console.error(e); } }
    requestAnimationFrame(dongu);
  }
  ac();

  // Test kapısı: önizleme gizliyken kareyi elle ilerletmek ve durumu okumak için
  return {
    kare(ms = 16, n = 1, ciz = true) { elleSur = true; for (let i = 0; i < n; i++) kare(ms / 1000, ciz); return Oyun.durum(); },
    // motoru ve ekranı birlikte sn saniye ilerlet; her 'ciz' karede bir çiz
    ilerlet(sn, ciz = 0) { elleSur = true; const n = Math.round(sn * 60); for (let i = 0; i < n; i++) { if (i % 2 === 0) Motor.tik(1 / 30); kare(1 / 60, i === n - 1 || (ciz > 0 && i % ciz === 0)); } return Oyun.durum(); },
    elle(v = true) { motorCikis.elle = v; elleSur = v; }, serbest() { elleSur = false; motorCikis.elle = false; },
    durum() { return O ? { faz: O.faz, tur: O.tur, benNo: O.benNo, puan: O.puan, parca: O.parcalar.length, saat: O.saat, ben: O.ben && { x: +O.ben.x.toFixed(1), z: +O.ben.z.toFixed(1), y: +O.ben.y.toFixed(1), ci: O.ben.ci, hasar: Math.round(O.ben.hasar), bitti: O.ben.bitti }, el: O.el[O.benNo], yarisT: O.yarisT, biten: O.bitenler } : { mod, hazir }; },
    yolEkle: () => yolEkle(),
    otopilot(v = true) { otopilot = v ? {} : null; },
    tusBas(k, v = true) { if (v) tus.add(k); else tus.delete(k); },
    yerSec(x, z) { if (O) { O.yer.ham = { x, y: O.yer.y, z }; O.yer.yolda = true; O.yer.oturdu = false; O.yer.degisti = true; } },
    koy: () => koyDene(), sec: i => { const el = document.querySelector(`.pk[data-i="${i}"]`); el?.click(); },
    get O() { return O; }, get hazir() { return hazir; },
  };
})();
