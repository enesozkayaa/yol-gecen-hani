// =============================================================
// Yol Geçen Hanı - GÖRÜNTÜ MOTORU (sürüm 18: gerçekçi görünüm)
// Işık, gölge ve ekran efektleri burada: iki katmanlı güneş gölgesi, köşe karartması (AO),
// tozlu havada güneş huzmeleri, parlama, film renkleri. Kaliteyi bilgisayarın gücüne göre ayarlar.
// Hiç hazır model / resim dosyası yok; her şey kodla üretilir.
// =============================================================

const Gorsel = (() => {
  const T = THREE, C = T.ShaderChunk;

  // ---------- Kalite seviyeleri ----------
  // alan / alanUzak: yakın ve uzak gölge haritalarının yarıçapı (m); agac, ot: bitki yoğunluğu; bulanik: hız bulanıklığı örnek sayısı
  const SEVIYE = {
    dusuk:  { ad: 'Düşük',  post: false, msaa: 0, golgeY: 1024, golgeU: 1024, uzakHer: 10, ao: 0,  isin: 0,  parlama: 0, bulanik: 0,  doku: 512,  oran: 1,    parcacik: 0.45, alan: 15, alanUzak: 90,  agac: 0.4,  ot: 0,    uzakAgac: 170, araba: 1, bulut: 0, ormanGolge: 0 },
    orta:   { ad: 'Orta',   post: true,  msaa: 2, golgeY: 1024, golgeU: 2048, uzakHer: 6,  ao: 0,  isin: 0,  parlama: 1, bulanik: 5,  doku: 512,  oran: 1,    parcacik: 0.7,  alan: 15, alanUzak: 105, agac: 0.65, ot: 0.35, uzakAgac: 240, araba: 2, bulut: 1, ormanGolge: 1 },
    yuksek: { ad: 'Yüksek', post: true,  msaa: 4, golgeY: 2048, golgeU: 2048, uzakHer: 4,  ao: 8,  isin: 12, parlama: 1, bulanik: 7,  doku: 1024, oran: 1.25, parcacik: 1,    alan: 18, alanUzak: 120, agac: 1,    ot: 0.8,  uzakAgac: 330, araba: 3, bulut: 1, ormanGolge: 1 },
    ultra:  { ad: 'Ultra',  post: true,  msaa: 4, golgeY: 3072, golgeU: 4096, uzakHer: 3,  ao: 14, isin: 24, parlama: 1, bulanik: 11, doku: 1024, oran: 2,    parcacik: 1.4,  alan: 22, alanUzak: 150, agac: 1.25, ot: 1.4,  uzakAgac: 460, araba: 3, bulut: 2, ormanGolge: 1 },
  };
  const SIRA = ['dusuk', 'orta', 'yuksek', 'ultra'];
  let kalite = 'yuksek', A = SEVIYE.yuksek, otomatik = true;

  // ---------- Bütün malzemelerin paylaştığı değerler ----------
  const ORTAK = {
    zZaman: { value: 0 },
    zRuzgar: { value: new T.Vector4(0.8, 0.6, 1, 0) },            // yön x, z · şiddet · faz
    zFarN: { value: 0 },                                          // yanan far sayısı (gece)
    zFarP: { value: Array.from({ length: 6 }, () => new T.Vector4()) },   // farların yeri · şiddeti
    zFarD: { value: Array.from({ length: 6 }, () => new T.Vector3(1, 0, 0)) },
    zFarRenk: { value: new T.Color(1, 0.94, 0.84) },
    zIslak: { value: 0 },                                         // yağmurda yolun ıslaklığı
    zYagmur: { value: 0 },
    zGurultu: { value: null },                                    // büyük lekeler için gürültü dokusu
    zToz: { value: new T.Color(0.42, 0.31, 0.19) },
  };

  // ================= Three.js gölgelendirici yamaları =================
  // (Bütün MeshStandardMaterial'lar bunları kullanır; malzeme yaratılmadan önce yapılmalı.)
  (function yama() {
    // 1) Güneş: yakın + uzak iki gölge haritası, saydam kumaş, ten ışığı, meşale halkası
    const b = C.lights_fragment_begin.indexOf('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )');
    const s = C.lights_fragment_begin.indexOf('#if ( NUM_RECT_AREA_LIGHTS > 0 )');
    if (b < 0 || s < 0) { console.warn('Gorsel: ışık yaması uygulanamadı'); return; }
    C.lights_fragment_begin = C.lights_fragment_begin.slice(0, b) + /* glsl */`
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
{
	getDirectionalLightInfo( directionalLights[ 0 ], directLight );
	float zGolge = 1.0;
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1
	if ( receiveShadow ) {
		vec3 zc = vDirectionalShadowCoord[ 0 ].xyz;
		float zk = smoothstep( 0.42, 0.49, max( abs( zc.x - 0.5 ), abs( zc.y - 0.5 ) ) );
		float zg0 = 1.0, zg1 = 1.0;
		if ( zk < 1.0 ) zg0 = getShadow( directionalShadowMap[ 0 ], directionalLightShadows[ 0 ].shadowMapSize, directionalLightShadows[ 0 ].shadowBias, 1.0, vDirectionalShadowCoord[ 0 ] );
		if ( zk > 0.0 ) zg1 = getShadow( directionalShadowMap[ 1 ], directionalLightShadows[ 1 ].shadowMapSize, directionalLightShadows[ 1 ].shadowBias, 1.0, vDirectionalShadowCoord[ 1 ] );
		zGolge = mix( zg0, zg1, zk );
	}
	#endif
	directLight.color *= zGolge;
	RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	#ifdef ZGECIR
	reflectedLight.directDiffuse += saturate( - dot( geometryNormal, directLight.direction ) ) * directLight.color * material.diffuseColor * RECIPROCAL_PI * ZGECIR;
	#endif
	#ifdef ZTEN
	{ float znl = dot( geometryNormal, directLight.direction );
	  vec3 zw = vec3( 0.34, 0.14, 0.09 ), zs = saturate( ( vec3( znl ) + zw ) / ( 1.0 + zw ) );
	  reflectedLight.directDiffuse += max( zs * zs * ( 1.0 + zw * 0.6 ) - saturate( znl ), 0.0 ) * directLight.color * material.diffuseColor * RECIPROCAL_PI; }
	#endif
}
#endif
#ifdef RE_Direct
if ( zFarN > 0 ) {
	vec3 zwp = cameraPosition + ( vec4( - vViewPosition, 0.0 ) * viewMatrix ).xyz;
	float zduz = 1.0 + 3.4 * saturate( dot( geometryNormal, ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ) );      // ışığı yalayarak alan yol da aydınlansın
	for ( int i = 0; i < 6; i ++ ) {
		if ( i >= zFarN ) break;
		vec3 zL = zFarP[ i ].xyz - zwp; float zd2 = dot( zL, zL ); zL /= sqrt( zd2 );
		float zc = dot( - zL, zFarD[ i ] ); if ( zc < 0.80 || zd2 > 4900.0 ) continue;
		// iki farın birleşik ışık deseni: ortası parlak, üstü kesik
		vec3 zy = normalize( vec3( - zFarD[ i ].z, 0.0, zFarD[ i ].x ) ), zu = cross( zy, zFarD[ i ] );
		float zdik = dot( - zL, zu ), zyan = dot( - zL, zy );
		float zdes = exp( - zyan * zyan * 9.0 ) * smoothstep( 0.075, 0.0, zdik ) * smoothstep( -0.55, -0.02, zdik ) * smoothstep( 0.80, 0.93, zc );
		float zpen = saturate( 1.0 - zd2 / 4900.0 );
		directLight.direction = normalize( ( viewMatrix * vec4( zL, 0.0 ) ).xyz );
		directLight.color = zFarRenk * ( zFarP[ i ].w * zduz * zdes * zpen * zpen / ( zd2 * 0.05 + 6.0 ) );
		directLight.visible = true;
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
}
#endif
` + C.lights_fragment_begin.slice(s);
    // sönük nokta ışıkları (havuzda bekleyenler) hesaba katılmaz
    { const pb = C.lights_fragment_begin.indexOf('NUM_POINT_LIGHTS'), pk = C.lights_fragment_begin.indexOf('RE_Direct(', pb); if (pb > 0 && pk > 0) C.lights_fragment_begin = C.lights_fragment_begin.slice(0, pk) + 'if ( directLight.visible ) ' + C.lights_fragment_begin.slice(pk); }
    // Yumuşak gölge kenarı pahalıdır; piksellerin çoğu tam güneşte ya da tam gölgede olduğu için önce 5 nokta yoklanır
    { const a = 'shadow = (\n\t\t\t\ttexture2DCompare( shadowMap, uv, shadowCoord.z ) +', i = C.shadowmap_pars_fragment.indexOf(a); if (i < 0) console.warn('Gorsel: gölge yaması uygulanamadı'); else C.shadowmap_pars_fragment = C.shadowmap_pars_fragment.slice(0, i) + `float zy = texture2DCompare( shadowMap, uv + texelSize * vec2( -0.98, -0.98 ), shadowCoord.z ) + texture2DCompare( shadowMap, uv + texelSize * vec2( 1.98, -0.98 ), shadowCoord.z ) + texture2DCompare( shadowMap, uv + texelSize * vec2( -0.98, 1.98 ), shadowCoord.z ) + texture2DCompare( shadowMap, uv + texelSize * vec2( 1.98, 1.98 ), shadowCoord.z ) + texture2DCompare( shadowMap, uv + texelSize * 0.5, shadowCoord.z );
			if ( zy < 0.5 || zy > 4.5 ) shadow = zy * 0.2; else ` + C.shadowmap_pars_fragment.slice(i); }
    C.lights_pars_begin = `
uniform int zFarN;
uniform vec4 zFarP[ 6 ];
uniform vec3 zFarD[ 6 ];
uniform vec3 zFarRenk;
uniform float zZaman;
` + C.lights_pars_begin;

    // 2) Paketli dokular: map = renk + pürüz (alfa), normalMap = normal xy + oyuk (b) + metal/pas (a)
    C.map_fragment = `
float zPuruz = 1.0, zOyuk = 1.0, zEk = 0.0;
#ifdef ZPAKET
	vec4 zRenkT = texture2D( map, vMapUv );
	diffuseColor.rgb *= zRenkT.rgb;
	zPuruz = zRenkT.a;
#else
` + C.map_fragment + '\n#endif\n';
    C.normal_fragment_maps = `
#ifdef ZPAKET
	{ vec4 zNT = texture2D( normalMap, vNormalMapUv );
	  vec3 mapN; mapN.xy = zNT.xy * 2.0 - 1.0; mapN.z = sqrt( max( 0.05, 1.0 - dot( mapN.xy, mapN.xy ) ) );
	  mapN.xy *= normalScale; zOyuk = zNT.b; zEk = zNT.a;
	  normal = normalize( tbn * mapN ); }
#else
` + C.normal_fragment_maps + '\n#endif\n';
    C.roughnessmap_fragment += '\n#ifdef ZPAKET\n\troughnessFactor *= zPuruz;\n#endif\n';
    C.aomap_fragment += `
#ifdef ZPAKET
	reflectedLight.indirectDiffuse *= zOyuk;
	reflectedLight.indirectSpecular *= zOyuk;
	reflectedLight.directDiffuse *= mix( 1.0, zOyuk, 0.45 );
#endif
`;
  })();
  // Her malzeme ortak değerleri kendiliğinden alır
  T.Material.prototype.onBeforeCompile = function (sh) { Object.assign(sh.uniforms, ORTAK); };
  const ortakEkle = sh => Object.assign(sh.uniforms, ORTAK);

  // ================= Kurulum =================
  let ren = null, kanvas = null, genis = 1, yuksek = 1, dinamik = 1, dokun = false;
  let gunesY = null, gunesU = null, gunesYon = new T.Vector3(0.4, 0.75, 0.5).normalize(), taban = -30, kat = 0.022;
  let pozlama = 1, ekPoz = 1, kareNo = 0;
  const P = {};                                                   // ekran geçişleri ve hedefleri
  const tamKam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const tamGeo = new T.BufferGeometry();
  tamGeo.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  tamGeo.setAttribute('uv', new T.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
  const tamMesh = new T.Mesh(tamGeo, null); tamMesh.frustumCulled = false;
  const tamSahne = new T.Scene(); tamSahne.add(tamMesh); tamSahne.matrixAutoUpdate = false;

  const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }';
  function gecis(frag, uniforms, ek = {}) {
    return new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, toneMapped: false, blending: T.NoBlending, ...ek });
  }
  // Bir geçişi hedefe çiz (hedef yoksa ekrana)
  function gec(mat, hedef, temizle = false) {
    tamMesh.material = mat;
    ren.setRenderTarget(hedef || null);
    if (temizle) ren.clear();
    ren.render(tamSahne, tamKam);
  }

  function gpuAdi() {
    try { const g = ren.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return e ? String(g.getParameter(e.UNMASKED_RENDERER_WEBGL)) : ''; } catch (e) { return ''; }
  }
  function tahminiKalite() {
    const g = gpuAdi().toLowerCase();
    if (dokun) return /apple|adreno \(tm\) (7[3-9]|8)\d\d|mali-g7[1-9]|xclipse/.test(g) ? 'orta' : 'dusuk';
    if (/swiftshader|llvmpipe|basic render|softwar/.test(g)) return 'dusuk';
    if (/nvidia|geforce|rtx|radeon (rx|pro)|arc\(tm\)|apple m/.test(g)) return 'yuksek';
    if (/iris|xe graphics|radeon/.test(g)) return 'yuksek';
    if (/intel|uhd/.test(g)) return 'orta';
    return 'yuksek';
  }

  function kur(k) {
    kanvas = k;
    dokun = matchMedia('(pointer: coarse)').matches;
    let kayit = 'oto';
    try { kayit = localStorage.getItem('or.grafik') || 'oto'; } catch (e) { }
    const url = new URLSearchParams(location.search).get('grafik'); if (url && (url === 'oto' || SEVIYE[url])) kayit = url;
    const duz = kayit === 'dusuk';
    ren = new T.WebGLRenderer({ canvas: k, antialias: duz || dokun, powerPreference: 'high-performance', stencil: false });
    ren.outputColorSpace = T.SRGBColorSpace;
    ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFSoftShadowMap;
    ren.info.autoReset = false;
    otomatik = kayit === 'oto';
    kalite = otomatik ? tahminiKalite() : kayit;
    if (!ren.capabilities.isWebGL2 || !ren.extensions.has('EXT_color_buffer_float') && !ren.extensions.has('EXT_color_buffer_half_float')) { kalite = 'dusuk'; otomatik = false; }
    A = SEVIYE[kalite];
    ren.toneMapping = A.post ? T.NoToneMapping : T.ACESFilmicToneMapping;
    gecisleriKur();
    k.addEventListener('webglcontextrestored', onar);
    return ren;
  }
  // Ekran kartı bağlantısı kopup geri gelince (telefonda uygulama değiştirmek, bilgisayarın uyuması)
  // ekran kartında üretilmiş dokular silinir: hepsi yeniden hazırlanır.
  const onaranlar = [];
  function onar() {
    sorguUz = null; sorgu = null; sorguHazir = []; gpuMs = 0; pmrem = ortamRT = kupRT = null;
    Object.keys(P).forEach(a => { P[a] = null; }); sonK = ''; denendi = false; boyutla(true);
    onaranlar.forEach(f => f()); golgeYenile();
  }

  // ---------- Kalite değiştirme ----------
  const dinleyen = [];
  function kaliteAyarla(ad) {
    otomatik = ad === 'oto';
    try { localStorage.setItem('or.grafik', ad); } catch (e) { }
    uygula(otomatik ? tahminiKalite() : ad);
  }
  function uygula(ad) {
    if (!SEVIYE[ad]) return;
    const eski = A; kalite = ad; A = SEVIYE[ad]; dinamik = 1;
    ren.toneMapping = A.post ? T.NoToneMapping : T.ACESFilmicToneMapping;
    if (gunesY) { golgeBoy(gunesY, A.golgeY); golgeBoy(gunesU, A.golgeU); }
    if (eski.post !== A.post) malzemeleriYenile();
    boyutla(true);
    dinleyen.forEach(f => f(A, eski));
  }
  function golgeBoy(l, n) { if (l.shadow.mapSize.x === n) return; l.shadow.mapSize.set(n, n); if (l.shadow.map) { l.shadow.map.dispose(); l.shadow.map = null; } l.shadow.needsUpdate = true; }
  let yenileSahne = null;
  function malzemeleriYenile() { yenileSahne?.traverse(o => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { m.needsUpdate = true; }); }); }

  // ---------- Boyut ve çizim hedefleri ----------
  // Renk hedefleri R11F_G11F_B10F: RGBA16F'nin yarısı kadar bellek trafiği (paylaşımlı bellekli ekran kartlarında büyük fark)
  let darOlur = true, denendi = false;      // cihaz bu biçime çizemiyorsa ilk karede anlaşılır
  const dar = () => darOlur && ren.extensions.has('EXT_color_buffer_float') ? { format: 'RGB', type: 'UNSIGNED_INT_10F_11F_11F_REV', internalFormat: 'R11F_G11F_B10F' } : {};
  function hedef(w, h, o = {}) {
    return new T.WebGLRenderTarget(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)), { type: T.HalfFloatType, format: T.RGBAFormat, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false, generateMipmaps: false, ...o });
  }
  let sonW = 0, sonH = 0, sonD = 0, sonK = '';
  function boyutla(zorla) {
    if (!ren) return;
    genis = innerWidth || 1; yuksek = innerHeight || 1;
    const pr = Math.min(devicePixelRatio || 1, A.oran, dokun ? 1.5 : 2);
    if (zorla || sonW !== genis * pr || sonH !== yuksek * pr) { ren.setPixelRatio(pr); ren.setSize(genis, yuksek, false); sonW = genis * pr; sonH = yuksek * pr; zorla = true; }
    if (!A.post) { hedefleriSil(); return; }
    if (!zorla && sonD === dinamik && sonK === kalite) return;
    sonD = dinamik; sonK = kalite;
    hedefleriSil();
    const w = Math.max(2, Math.round(sonW * dinamik)), h = Math.max(2, Math.round(sonH * dinamik));
    const derin = new T.DepthTexture(w, h, T.UnsignedIntType); derin.format = T.DepthFormat; derin.minFilter = derin.magFilter = T.NearestFilter;
    const D = dar(), tek = { format: T.RedFormat };
    P.ana = hedef(w, h, { ...D, samples: A.msaa, depthBuffer: true, depthTexture: derin });
    P.renk = hedef(w, h, D);
    if (A.bulanik) P.bul = hedef(w, h, D);
    if (A.ao) { const o = { type: T.UnsignedByteType, ...tek }; P.ao1 = hedef(w / 2, h / 2, o); P.ao2 = hedef(w / 2, h / 2, o); }
    if (A.isin) { const b = A.isin > 16 ? 2 : 3; P.is1 = hedef(w / b, h / b, tek); P.is2 = hedef(w / b, h / b, tek); }
    P.pz = [];
    let pw = w / 2, ph = h / 2;
    for (let i = 0; i < 6 && Math.min(pw, ph) > 6; i++) { P.pz.push(hedef(pw, ph, D)); pw /= 2; ph /= 2; }
    if (!denendi) {
      denendi = true;
      if (![P.ana, P.renk].every(cizilir)) { if (darOlur) { darOlur = denendi = false; boyutla(true); } else { otomatik = false; uygula('dusuk'); } }
    }
  }
  function cizilir(h) { const g = ren.getContext(); if (g.isContextLost()) return true; ren.setRenderTarget(h); const s = g.checkFramebufferStatus(g.FRAMEBUFFER) === g.FRAMEBUFFER_COMPLETE; ren.setRenderTarget(null); return s; }
  function hedefleriSil() {
    ['ana', 'renk', 'bul', 'ao1', 'ao2', 'is1', 'is2'].forEach(k => { if (P[k]) { P[k].depthTexture?.dispose(); P[k].dispose(); P[k] = null; } });
    (P.pz || []).forEach(x => x.dispose()); P.pz = null; sonK = '';
  }

  // ================= Ekran geçişleri =================
  const DERINLIK = /* glsl */`
uniform sampler2D tDerin; uniform mat4 zTersProj;
vec3 gorusPoz( vec2 uv ) { vec4 p = zTersProj * vec4( uv * 2.0 - 1.0, texture2D( tDerin, uv ).r * 2.0 - 1.0, 1.0 ); return p.xyz / p.w; }
float ign( vec2 p ) { return fract( 52.9829189 * fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) ); }
`;
  const M = {};
  function gecisleriKur() {
    // --- Köşe karartması (AO): yarım çözünürlük, derinlikten ---
    M.ao = n => gecis(DERINLIK + /* glsl */`
varying vec2 vUv; uniform vec2 zPiksel; uniform float zOlcek; uniform vec2 zProjXY;
void main() {
	vec3 p = gorusPoz( vUv );
	if ( p.z < -110.0 ) { gl_FragColor = vec4( 1.0 ); return; }
	vec3 sg = gorusPoz( vUv + vec2( zPiksel.x, 0.0 ) ) - p, sl = p - gorusPoz( vUv - vec2( zPiksel.x, 0.0 ) );
	vec3 us = gorusPoz( vUv + vec2( 0.0, zPiksel.y ) ) - p, al = p - gorusPoz( vUv - vec2( 0.0, zPiksel.y ) );
	vec3 dx = abs( sg.z ) < abs( sl.z ) ? sg : sl, dy = abs( us.z ) < abs( al.z ) ? us : al;
	vec3 n = normalize( cross( dx, dy ) );
	float R = mix( 0.55, 1.9, smoothstep( 4.0, 26.0, - p.z ) ), R2 = R * R;
	vec2 r = min( vec2( 0.22 ), zProjXY * R / - p.z * 0.5 );
	float aci = ign( gl_FragCoord.xy ) * 6.2831853, top = 0.0;
	for ( int i = 0; i < ORNEK; i ++ ) {
		float a = ( float( i ) + 0.5 ) / float( ORNEK );
		vec2 o = vec2( cos( aci ), sin( aci ) ) * a * r; aci += 2.39996323;
		vec3 v = gorusPoz( vUv + o ) - p;
		float vv = dot( v, v ), vn = dot( v, n ) - 0.012 - 0.0012 * - p.z;
		float f = max( R2 - vv, 0.0 ) / R2;
		top += f * f * f * max( vn / ( vv + 0.012 ), 0.0 );
	}
	float ao = max( 0.0, 1.0 - top * 3.1 * R / float( ORNEK ) );
	gl_FragColor = vec4( ao, ao, ao, 1.0 );
}`, { tDerin: { value: null }, zTersProj: { value: new T.Matrix4() }, zPiksel: { value: new T.Vector2() }, zOlcek: { value: 1 }, zProjXY: { value: new T.Vector2() } }, { defines: { ORNEK: n } });
    M.aoBul = gecis(DERINLIK + /* glsl */`
varying vec2 vUv; uniform sampler2D tAO; uniform vec2 zYon;
void main() {
	float z = gorusPoz( vUv ).z, top = texture2D( tAO, vUv ).r, ag = 1.0;
	for ( int i = 1; i < 4; i ++ ) {
		for ( int j = 0; j < 2; j ++ ) {
			vec2 u = vUv + zYon * float( i ) * ( j == 0 ? 1.0 : -1.0 ) * 1.35;
			float w = exp( - float( i * i ) * 0.13 ) * clamp( 1.0 - abs( gorusPoz( u ).z - z ) * 3.0 / ( 1.0 - z * 0.04 ), 0.0, 1.0 );
			top += texture2D( tAO, u ).r * w; ag += w;
		}
	}
	gl_FragColor = vec4( vec3( top / ag ), 1.0 );
}`, { tDerin: { value: null }, tAO: { value: null }, zTersProj: { value: new T.Matrix4() }, zYon: { value: new T.Vector2() } });

    // --- Güneş huzmeleri: tozlu havada ışığın gölge haritası boyunca yürünmesi ---
    M.isin = n => gecis(DERINLIK + /* glsl */`
#include <packing>
varying vec2 vUv; uniform sampler2D tGolge; uniform mat4 zGolgeM, zKamDunya; uniform vec3 zKamPoz, zGunes; uniform float zKare, zToz2, zTaban;
void main() {
	vec3 vp = gorusPoz( vUv ), w = ( zKamDunya * vec4( vp, 1.0 ) ).xyz, d = w - zKamPoz;
	float L = length( d ); d /= L; L = min( L, 95.0 );
	float adim = L / float( ORNEK ), t = ( ign( gl_FragCoord.xy + zKare ) ) * adim, top = 0.0;
	for ( int i = 0; i < ORNEK; i ++ ) {
		vec3 q = zKamPoz + d * t; t += adim;
		vec3 s = ( zGolgeM * vec4( q, 1.0 ) ).xyz;
		float g = 1.0;
		if ( s.x > 0.0 && s.x < 1.0 && s.y > 0.0 && s.y < 1.0 ) g = step( s.z - 0.0015, unpackRGBAToDepth( texture2D( tGolge, s.xy ) ) );
		top += g * exp( - max( q.y - zTaban, 0.0 ) * 0.028 );
	}
	float c = max( dot( d, zGunes ), 0.0 ), faz = 0.16 + 0.55 * c * c * c + 1.7 * pow( c, 18.0 );
	gl_FragColor = vec4( vec3( top * adim * faz * zToz2 ), 1.0 );
}`, { tDerin: { value: null }, zTersProj: { value: new T.Matrix4() }, tGolge: { value: null }, zGolgeM: { value: new T.Matrix4() }, zKamDunya: { value: new T.Matrix4() }, zKamPoz: { value: new T.Vector3() }, zGunes: { value: new T.Vector3() }, zKare: { value: 0 }, zToz2: { value: 0.01 }, zTaban: { value: -30 } }, { defines: { ORNEK: n } });
    M.isinBul = gecis(/* glsl */`
varying vec2 vUv; uniform sampler2D tK; uniform vec2 zYon;
void main() {
	vec3 t = texture2D( tK, vUv ).rgb * 0.22;
	t += ( texture2D( tK, vUv + zYon * 1.4 ).rgb + texture2D( tK, vUv - zYon * 1.4 ).rgb ) * 0.20;
	t += ( texture2D( tK, vUv + zYon * 3.3 ).rgb + texture2D( tK, vUv - zYon * 3.3 ).rgb ) * 0.12;
	t += ( texture2D( tK, vUv + zYon * 5.2 ).rgb + texture2D( tK, vUv - zYon * 5.2 ).rgb ) * 0.07;
	gl_FragColor = vec4( t, 1.0 );
}`, { tK: { value: null }, zYon: { value: new T.Vector2() } });

    // --- Birleştirme: sahne + AO + toz sisi + huzme ---
    M.birlestir = gecis(DERINLIK + /* glsl */`
varying vec2 vUv; uniform sampler2D tRenk, tAO, tIsin; uniform mat4 zKamDunya; uniform vec3 zKamPoz, zGunes, zSisRenk, zSisGunes, zIsinRenk; uniform float zSis, zAO, zTaban, zKat;
void main() {
	vec3 c = texture2D( tRenk, vUv ).rgb;
	float h = texture2D( tDerin, vUv ).r;
	vec4 p4 = zTersProj * vec4( vUv * 2.0 - 1.0, h * 2.0 - 1.0, 1.0 ); vec3 vp = p4.xyz / p4.w;
	vec3 w = ( zKamDunya * vec4( vp, 1.0 ) ).xyz, d = w - zKamPoz; float L = length( d ); d /= L;
	if ( h < 1.0 ) {
		#ifdef AO_VAR
		float ao = texture2D( tAO, vUv ).r; ao = mix( 1.0, ao, zAO );
		c *= mix( vec3( ao ), vec3( 1.0 ), vec3( 0.10, 0.05, 0.03 ) * ( 1.0 - ao ) );
		#endif
		// yükseklikle seyrelen sis (ışın boyunca tam integral)
		float y0 = ( zKamPoz.y - zTaban ) * zKat, y1 = ( w.y - zTaban ) * zKat, dy = y1 - y0;
		float ort = abs( dy ) < 0.01 ? exp( - max( y0, -2.0 ) ) : ( exp( - max( y0, -2.0 ) ) - exp( - max( y1, -2.0 ) ) ) / dy;
		float od = L * zSis * ( 0.35 + max( ort, 0.0 ) ), f = 1.0 - exp( - od * 0.55 - od * od * 0.75 );
		float g = pow( max( dot( d, zGunes ), 0.0 ), 6.0 );
		c = mix( c, mix( zSisRenk, zSisGunes, g ), f );
	}
	#ifdef ISIN_VAR
	c += texture2D( tIsin, vUv ).r * zIsinRenk;
	#endif
	gl_FragColor = vec4( c, 1.0 );
}`, { tDerin: { value: null }, tRenk: { value: null }, tAO: { value: null }, tIsin: { value: null }, zTersProj: { value: new T.Matrix4() }, zKamDunya: { value: new T.Matrix4() }, zKamPoz: { value: new T.Vector3() },
      zGunes: { value: new T.Vector3() }, zSisRenk: { value: new T.Color() }, zSisGunes: { value: new T.Color() }, zIsinRenk: { value: new T.Color() }, zSis: { value: 0.004 }, zAO: { value: 1 }, zTaban: { value: -30 }, zKat: { value: 0.022 } }, { defines: {} });

    // --- Hız bulanıklığı: kameranın bir karede aldığı yola göre; izlenen araba net kalır ---
    M.bulanik = n => gecis(DERINLIK + /* glsl */`
varying vec2 vUv; uniform sampler2D tRenk; uniform mat4 zKamDunya, zOnceki; uniform vec3 zAraba; uniform float zGuc;
void main() {
	float h = texture2D( tDerin, vUv ).r;
	vec4 p4 = zTersProj * vec4( vUv * 2.0 - 1.0, h * 2.0 - 1.0, 1.0 ); vec3 w = ( zKamDunya * vec4( p4.xyz / p4.w, 1.0 ) ).xyz;
	vec4 o = zOnceki * vec4( w, 1.0 ); vec2 hz = o.w > 0.1 ? ( vUv - ( o.xy / o.w * 0.5 + 0.5 ) ) * zGuc : vec2( 0.0 );
	vec3 u = w - zAraba; float ar = smoothstep( 2.3, 3.4, length( u * vec3( 1.0, 1.25, 1.0 ) ) );
	hz *= ar; float l = length( hz ); if ( l > 0.045 ) hz *= 0.045 / l;
	vec3 c = texture2D( tRenk, vUv ).rgb;
	if ( l > 0.0012 ) {
		float t = ign( gl_FragCoord.xy ) - 0.5, ag = 1.0;
		for ( int i = 0; i < ORNEK; i ++ ) {
			vec2 q = vUv + hz * ( ( float( i ) + 0.5 + t ) / float( ORNEK ) - 0.5 );
			vec4 a4 = zTersProj * vec4( q * 2.0 - 1.0, texture2D( tDerin, q ).r * 2.0 - 1.0, 1.0 ); vec3 aw = ( zKamDunya * vec4( a4.xyz / a4.w, 1.0 ) ).xyz - zAraba;
			float g = smoothstep( 2.0, 2.9, length( aw * vec3( 1.0, 1.25, 1.0 ) ) );       // arabanın rengi yola sürülmesin
			c += min( texture2D( tRenk, q ).rgb, vec3( 12.0 ) ) * g; ag += g;
		}
		c /= ag;
	}
	gl_FragColor = vec4( c, 1.0 );
}`, { tDerin: { value: null }, tRenk: { value: null }, zTersProj: { value: new T.Matrix4() }, zKamDunya: { value: new T.Matrix4() }, zOnceki: { value: new T.Matrix4() }, zAraba: { value: new T.Vector3(0, -999, 0) }, zGuc: { value: 1 } }, { defines: { ORNEK: n } });

    // --- Parlama (bloom): küçülte küçülte, sonra büyüte büyüte ---
    M.pKuc = gecis(/* glsl */`
varying vec2 vUv; uniform sampler2D tK; uniform vec2 zP; uniform float zIlk;
vec3 al( vec2 o ) { return min( texture2D( tK, vUv + o * zP ).rgb, vec3( 24.0 ) ); }
float agir( vec3 c ) { return 1.0 / ( 1.0 + max( c.r, max( c.g, c.b ) ) ); }
void main() {
	vec3 a = al( vec2( -1.0, -1.0 ) ), b = al( vec2( 1.0, -1.0 ) ), c = al( vec2( -1.0, 1.0 ) ), d = al( vec2( 1.0, 1.0 ) ), e = al( vec2( 0.0 ) );
	vec3 f = al( vec2( -2.0, 0.0 ) ), g = al( vec2( 2.0, 0.0 ) ), h = al( vec2( 0.0, -2.0 ) ), i = al( vec2( 0.0, 2.0 ) );
	vec3 t;
	if ( zIlk > 0.5 ) {
		float wa = agir( a ), wb = agir( b ), wc = agir( c ), wd = agir( d ), we = agir( e ) * 2.0;
		t = ( a * wa + b * wb + c * wc + d * wd + e * we ) / ( wa + wb + wc + wd + we );
	} else t = ( a + b + c + d ) * 0.15 + e * 0.16 + ( f + g + h + i ) * 0.06;
	gl_FragColor = vec4( max( t, vec3( 0.0 ) ), 1.0 );
}`, { tK: { value: null }, zP: { value: new T.Vector2() }, zIlk: { value: 0 } });
    M.pBuy = gecis(/* glsl */`
varying vec2 vUv; uniform sampler2D tK; uniform vec2 zP; uniform float zG;
void main() {
	vec3 t = texture2D( tK, vUv ).rgb * 4.0;
	t += ( texture2D( tK, vUv + vec2( zP.x, 0.0 ) ).rgb + texture2D( tK, vUv - vec2( zP.x, 0.0 ) ).rgb + texture2D( tK, vUv + vec2( 0.0, zP.y ) ).rgb + texture2D( tK, vUv - vec2( 0.0, zP.y ) ).rgb ) * 2.0;
	t += texture2D( tK, vUv + zP ).rgb + texture2D( tK, vUv - zP ).rgb + texture2D( tK, vUv + vec2( zP.x, -zP.y ) ).rgb + texture2D( tK, vUv + vec2( -zP.x, zP.y ) ).rgb;
	gl_FragColor = vec4( t / 16.0 * zG, 1.0 );
}`, { tK: { value: null }, zP: { value: new T.Vector2() }, zG: { value: 1 } }, { blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor });

    // --- Son: pozlama, film eğrisi (AgX), renk ayarı, keskinlik, kenar karartması, film greni ---
    M.son = gecis(/* glsl */`
varying vec2 vUv; uniform sampler2D tRenk, tParla; uniform vec2 zP; uniform float zPoz, zParla, zZaman, zKararti, zDoy, zKeskin, zAci, zSars, zKirmizi, zDamla; uniform vec3 zGolgeR, zIsikR;
float hash( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
vec3 egri( vec3 x ) { vec3 x2 = x * x, x4 = x2 * x2; return 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232; }
vec3 agx( vec3 c ) {
	c = mat3( 0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104 ) * c;
	c = clamp( log2( max( c, vec3( 1e-6 ) ) ), -12.47393, 4.026069 ); c = ( c + 12.47393 ) / 16.5;
	c = egri( c );
	float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
	c = max( pow( max( c, vec3( 0.0 ) ), vec3( 1.34 ) ) * 1.075 - 0.012, vec3( 0.0 ) );
	c = mix( vec3( l ), c, zDoy );
	c = mat3( 1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417, -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116 ) * c;
	return clamp( c, 0.0, 1.0 );
}
void main() {
	vec2 u = vUv;
	if ( zDamla > 0.0 ) {      // yağmurda merceğe düşen damlalar
		vec2 g = u * vec2( zAci, 1.0 ) * 13.0, id = floor( g ), f = fract( g ) - 0.5; float r1 = hash( id + 3.7 ), r2 = hash( id + 19.1 );
		float yas = fract( zZaman * ( 0.12 + r1 * 0.2 ) + r2 ), bo = ( 0.05 + 0.17 * r2 ) * step( 0.62, r1 ) * smoothstep( 0.0, 0.05, yas ) * smoothstep( 1.0, 0.3, yas );
		vec2 k = f - ( vec2( r2, r1 ) - 0.5 ) * 0.55; float dd = length( k * vec2( 1.0, 0.85 ) );
		if ( bo > 0.01 ) u -= k * smoothstep( bo, bo * 0.35, dd ) * 0.10 * zDamla;
	}
	vec3 c = texture2D( tRenk, u ).rgb;
	float mk = length( ( u - 0.5 ) );
	if ( zSars > 0.001 ) { vec2 ka = ( u - 0.5 ) * mk * zSars * 0.05; c.r = texture2D( tRenk, u + ka ).r; c.b = texture2D( tRenk, u - ka ).b; }      // darbede renkler kayar
	// keskinlik (yalnız parlaklık farkı kadar)
	vec3 a = texture2D( tRenk, u + vec2( zP.x, 0.0 ) ).rgb, b = texture2D( tRenk, u - vec2( zP.x, 0.0 ) ).rgb, d = texture2D( tRenk, u + vec2( 0.0, zP.y ) ).rgb, e = texture2D( tRenk, u - vec2( 0.0, zP.y ) ).rgb;
	vec3 mn = min( c, min( min( a, b ), min( d, e ) ) ), mx = max( c, max( max( a, b ), max( d, e ) ) );
	c = clamp( c + ( c - ( a + b + d + e ) * 0.25 ) * zKeskin, mn, mx );
	c = mix( c, texture2D( tParla, u ).rgb, zParla );
	vec2 m = ( u - 0.5 ) * vec2( zAci, 1.0 );
	float kar = 1.0 - zKararti * smoothstep( 0.25, 1.15, length( m ) );
	c *= zPoz * kar;
	c = mix( c, c * vec3( 1.0, 0.28, 0.2 ), zKirmizi * smoothstep( 0.2, 0.75, mk ) );
	c = agx( c );
	float l = dot( c, vec3( 0.3, 0.6, 0.1 ) );
	c *= mix( zGolgeR, zIsikR, smoothstep( 0.05, 0.75, l ) );
	c += ( hash( gl_FragCoord.xy + fract( zZaman ) * 517.0 ) - 0.5 ) * ( 0.022 - 0.012 * l );
	gl_FragColor = vec4( c, 1.0 );
}`, { tRenk: { value: null }, tParla: { value: null }, zP: { value: new T.Vector2() }, zPoz: { value: 1 }, zParla: { value: 0.06 }, zZaman: { value: 0 }, zKararti: { value: 0.42 }, zDoy: { value: 1.32 }, zKeskin: { value: 0.35 }, zAci: { value: 1.7 }, zSars: { value: 0 }, zKirmizi: { value: 0 }, zDamla: { value: 0 },
      zGolgeR: { value: new T.Color(0.97, 0.99, 1.03) }, zIsikR: { value: new T.Color(1.03, 1.0, 0.96) } });
  }

  // ================= Güneş =================
  function gunesKur(scene) {
    yenileSahne = scene;
    gunesY = new T.DirectionalLight(0xffffff, 3); gunesU = new T.DirectionalLight(0xffffff, 0);
    [[gunesY, A.golgeY], [gunesU, A.golgeU]].forEach(([l, n]) => {
      l.castShadow = true; l.shadow.mapSize.set(n, n); l.shadow.autoUpdate = false; l.shadow.needsUpdate = true;
      l.shadow.camera.near = 1; l.shadow.camera.far = 130; scene.add(l); scene.add(l.target);
    });
    gunesY.shadow.bias = -0.0004; gunesY.shadow.normalBias = 0.018;
    gunesU.shadow.bias = -0.0007; gunesU.shadow.normalBias = 0.12;
  }
  const _m = new T.Matrix4(), _mi = new T.Matrix4(), _v = new T.Vector3(), _v2 = new T.Vector3(), SIFIR = new T.Vector3(), YUKARI = new T.Vector3(0, 1, 0);
  function golgeYerlestir(l, merkez, yaricap, uzaklik) {
    const c = l.shadow.camera;
    if (c.right !== yaricap) { c.left = c.bottom = -yaricap; c.right = c.top = yaricap; c.far = uzaklik * 2; c.updateProjectionMatrix(); }
    _m.lookAt(gunesYon, SIFIR, YUKARI); _mi.copy(_m).invert();
    const tx = yaricap * 2 / l.shadow.mapSize.x;
    _v.copy(merkez).applyMatrix4(_mi); _v.x = Math.round(_v.x / tx) * tx; _v.y = Math.round(_v.y / tx) * tx; _v.applyMatrix4(_m);
    l.target.position.copy(_v); l.position.copy(_v).addScaledVector(gunesYon, uzaklik);
    l.updateMatrixWorld(); l.target.updateMatrixWorld();
  }
  const ORT = { sis: 0.0042, sisRenk: new T.Color(0.55, 0.52, 0.48), sisGunes: new T.Color(1.3, 1.0, 0.7), isinRenk: new T.Color(1, 0.9, 0.72), isinGuc: 0.02, parlama: 0.055 };
  function gunesAyarla({ yon, renk, siddet, poz, sis, sisRenk, sisGunes, isinRenk, isinGuc, parlama, sisTaban, sisKat }) {
    if (yon) gunesYon.copy(yon).normalize();
    if (renk) { gunesY.color.set(renk); gunesU.color.set(renk); }
    if (siddet !== undefined) gunesY.intensity = siddet;
    if (poz !== undefined) pozlama = poz;
    if (sis !== undefined) ORT.sis = sis;
    if (sisRenk) ORT.sisRenk.copy(sisRenk); if (sisGunes) ORT.sisGunes.copy(sisGunes); if (isinRenk) ORT.isinRenk.copy(isinRenk);
    if (isinGuc !== undefined) ORT.isinGuc = isinGuc; if (parlama !== undefined) ORT.parlama = parlama;
    if (sisTaban !== undefined) taban = sisTaban; if (sisKat !== undefined) kat = sisKat;
    golgeYenile();
  }
  function golgeYenile() { if (gunesU) { gunesU.shadow.needsUpdate = true; gunesY.shadow.needsUpdate = true; kareNo = 0; } }

  // ================= Bir kareyi çiz =================
  let odak = null, odakOlcek = 1, uzakKare = -99, bulanik = 0;       // odak: izlenen nokta (araba); bulanik: hız bulanıklığı gücü
  const _o1 = new T.Vector3(), _o2 = new T.Vector3(), sonUzak = new T.Vector3(1e9, 0, 0), onceki = new T.Matrix4(), _vp = new T.Matrix4(); let oncekiVar = false;
  let sahneEk = null;             // parçacıklar (ayrı sahne: yumuşak kenarlı çizilir)
  let ustSahne = null;            // isim etiketleri, hasar sayıları (film efektinden etkilenmez)
  const kare = { derin: { value: null }, tersProj: { value: new T.Matrix4() }, ekran: { value: new T.Vector2(1, 1) }, yumusak: { value: 0 } };
  function ciz(scene, camera, dt) {
    ORTAK.zZaman.value += dt; kareNo++;
    boyutla(false);
    ren.info.reset();
    olcBas();
    // güneşin yakın gölgesi kameranın önünü, uzak gölgesi bütün arenayı kaplar
    if (gunesY) {
      // yakın gölge izlenen arabanın çevresini, uzak gölge kameranın önündeki geniş alanı kaplar
      camera.getWorldDirection(_v2);
      const o = camera.position, yakin = odak ? _o1.copy(odak).addScaledVector(_v2, A.alan * 0.35) : _o1.copy(o).addScaledVector(_v2, A.alan * 0.8);
      golgeYerlestir(gunesY, yakin, A.alan * odakOlcek, 65);
      gunesY.shadow.needsUpdate = true;
      const uzakM = _o2.copy(odak || o).addScaledVector(_v2, A.alanUzak * 0.55), uzakta = sonUzak.distanceToSquared(uzakM) > (A.alanUzak * 0.12) ** 2;
      if (gunesU.shadow.needsUpdate || kareNo - uzakKare >= A.uzakHer && (uzakta || kareNo - uzakKare > 24)) { uzakKare = kareNo; sonUzak.copy(uzakM); golgeYerlestir(gunesU, uzakM, A.alanUzak * odakOlcek, 260); gunesU.shadow.needsUpdate = true; }
    }
    ren.shadowMap.autoUpdate = true;
    if (!A.post) { cizDuz(scene, camera); olcBit(); return; }

    const ters = camera.projectionMatrixInverse, a = P.ana, w = a.width, h = a.height;
    camera.layers.set(0);
    ren.setRenderTarget(a); ren.autoClear = true;
    ren.render(scene, camera);
    ren.autoClear = false;
    const d = a.depthTexture;
    if (A.ao) {
      if (!M.aoM || M.aoM.defines.ORNEK !== A.ao) { M.aoM?.dispose(); M.aoM = M.ao(A.ao); }
      const u = M.aoM.uniforms; u.tDerin.value = d; u.zTersProj.value.copy(ters); u.zPiksel.value.set(1 / w, 1 / h);
      u.zProjXY.value.set(camera.projectionMatrix.elements[0], camera.projectionMatrix.elements[5]);
      gec(M.aoM, P.ao1);
      const b = M.aoBul.uniforms; b.tDerin.value = d; b.zTersProj.value.copy(ters);
      b.tAO.value = P.ao1.texture; b.zYon.value.set(1 / P.ao1.width, 0); gec(M.aoBul, P.ao2);
      b.tAO.value = P.ao2.texture; b.zYon.value.set(0, 1 / P.ao1.height); gec(M.aoBul, P.ao1);
    }
    const isinVar = A.isin && ORT.isinGuc > 0 && gunesU?.shadow.map;
    if (isinVar) {
      if (!M.isM || M.isM.defines.ORNEK !== A.isin) { M.isM?.dispose(); M.isM = M.isin(A.isin); }
      const u = M.isM.uniforms; u.tDerin.value = d; u.zTersProj.value.copy(ters); u.tGolge.value = gunesU.shadow.map.texture; u.zGolgeM.value.copy(gunesU.shadow.matrix);
      u.zKamDunya.value.copy(camera.matrixWorld); u.zKamPoz.value.copy(camera.position); u.zGunes.value.copy(gunesYon); u.zToz2.value = ORT.isinGuc; u.zKare.value = 0; u.zTaban.value = taban;
      gec(M.isM, P.is1);
      const b = M.isinBul.uniforms;
      b.tK.value = P.is1.texture; b.zYon.value.set(1 / P.is1.width, 0); gec(M.isinBul, P.is2);
      b.tK.value = P.is2.texture; b.zYon.value.set(0, 1 / P.is1.height); gec(M.isinBul, P.is1);
    }
    const bm = M.birlestir, bu = bm.uniforms;
    if (!!bm.defines.AO_VAR !== !!A.ao || !!bm.defines.ISIN_VAR !== !!isinVar) { bm.defines = {}; if (A.ao) bm.defines.AO_VAR = 1; if (isinVar) bm.defines.ISIN_VAR = 1; bm.needsUpdate = true; }
    bu.tRenk.value = a.texture; bu.tDerin.value = d; bu.tAO.value = P.ao1?.texture || null; bu.tIsin.value = P.is1?.texture || null;
    bu.zTersProj.value.copy(ters); bu.zKamDunya.value.copy(camera.matrixWorld); bu.zKamPoz.value.copy(camera.position); bu.zGunes.value.copy(gunesYon);
    bu.zSisRenk.value.copy(ORT.sisRenk); bu.zSisGunes.value.copy(ORT.sisGunes); bu.zIsinRenk.value.copy(ORT.isinRenk); bu.zSis.value = ORT.sis; bu.zTaban.value = taban; bu.zKat.value = kat;
    gec(bm, P.renk);
    // parçacıklar: derinliğe bakıp yumuşak kaybolur
    kare.derin.value = d; kare.tersProj.value.copy(ters); kare.ekran.value.set(w, h); kare.yumusak.value = 1;
    if (sahneEk && sahneEk.children.length) { ren.shadowMap.autoUpdate = false; ren.setRenderTarget(P.renk); ren.render(sahneEk, camera); }
    // hız bulanıklığı
    _vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    let renkH = P.renk;
    if (A.bulanik && bulanik > 0.01 && oncekiVar && P.bul) {
      if (!M.buM || M.buM.defines.ORNEK !== A.bulanik) { M.buM?.dispose(); M.buM = M.bulanik(A.bulanik); }
      const u = M.buM.uniforms; u.tDerin.value = d; u.tRenk.value = P.renk.texture; u.zTersProj.value.copy(ters); u.zKamDunya.value.copy(camera.matrixWorld); u.zOnceki.value.copy(onceki);
      u.zAraba.value.copy(odak || camera.position); if (odak) u.zAraba.value.y += 0.7; else u.zAraba.value.y -= 999; u.zGuc.value = bulanik * Math.min(2, 0.0167 / Math.max(0.004, dt));
      gec(M.buM, P.bul); renkH = P.bul;
    }
    onceki.copy(_vp); oncekiVar = true;
    // parlama
    const pz = P.pz, k = M.pKuc.uniforms;
    let kay = renkH;
    pz.forEach((t, i) => { k.tK.value = kay.texture; k.zP.value.set(1 / kay.width, 1 / kay.height); k.zIlk.value = i ? 0 : 1; gec(M.pKuc, t); kay = t; });
    const y = M.pBuy.uniforms;
    for (let i = pz.length - 1; i > 0; i--) { y.tK.value = pz[i].texture; y.zP.value.set(1 / pz[i].width, 1 / pz[i].height); y.zG.value = 1; gec(M.pBuy, pz[i - 1]); }
    // son geçiş ekrana
    const su = M.son.uniforms;
    su.tRenk.value = renkH.texture; su.tParla.value = pz[0].texture; su.zP.value.set(1 / w, 1 / h); su.zPoz.value = pozlama * ekPoz; su.zParla.value = ORT.parlama / pz.length * 2.2;
    su.zZaman.value = ORTAK.zZaman.value; su.zAci.value = genis / yuksek; su.zKeskin.value = 0.28 + (1 - dinamik) * 0.8;
    gec(M.son, null);
    ustCiz(scene, camera);
    olcBit();
  }
  // Etiketler ve sayılar: en son, ekrana (katman 1)
  function ustCiz(scene, camera) {
    ren.shadowMap.autoUpdate = false; ren.setRenderTarget(null); ren.autoClear = false;
    const arka = scene.background; scene.background = null;
    camera.layers.set(1); ren.render(scene, camera); camera.layers.set(0);
    scene.background = arka; ren.autoClear = true;
  }
  function cizDuz(scene, camera) {
    ren.toneMappingExposure = pozlama * ekPoz * 0.62; kare.yumusak.value = 0;      // ACES ortayı parlak verir: AgX'li kalitelerle aynı aydınlıkta dursun
    ren.setRenderTarget(null); ren.autoClear = true;
    camera.layers.set(0); ren.render(scene, camera);
    ren.autoClear = false;
    if (sahneEk && sahneEk.children.length) { ren.shadowMap.autoUpdate = false; ren.render(sahneEk, camera); }
    ustCiz(scene, camera);
  }

  // ================= Hız ölçümü ve otomatik ayar =================
  let sorguUz = null, sorgu = null, sorguHazir = [], gpuMs = 0, gpuAn = 0, kareMs = 16, cpuMs = 0, cpuBas = 0, sonKare = 0, yavas = 0, yavasIs = 0, hizli = 0, sonDegisim = 0;
  function olcBas() {
    const g = ren.getContext(), simdi = performance.now();
    if (sonKare) { const f = simdi - sonKare; if (f < 250) kareMs += (f - kareMs) * 0.05; }
    sonKare = cpuBas = simdi;
    if (sorguUz === null) sorguUz = g.getExtension('EXT_disjoint_timer_query_webgl2') || false;
    if (sorguUz && !sorgu && kareNo % 6 === 0) { sorgu = g.createQuery(); g.beginQuery(sorguUz.TIME_ELAPSED_EXT, sorgu); }
  }
  function olcBit() {
    const g = ren.getContext(), c = performance.now() - cpuBas; if (c < 200) cpuMs += (c - cpuMs) * 0.05;
    if (sorguUz && sorgu) { g.endQuery(sorguUz.TIME_ELAPSED_EXT); sorguHazir.push(sorgu); sorgu = null; }
    while (sorguHazir.length && g.getQueryParameter(sorguHazir[0], g.QUERY_RESULT_AVAILABLE)) {
      const q = sorguHazir.shift();
      if (!g.getParameter(sorguUz.GPU_DISJOINT_EXT)) { const ms = g.getQueryParameter(q, g.QUERY_RESULT) / 1e6; gpuMs = gpuMs ? gpuMs + (ms - gpuMs) * 0.15 : ms; gpuAn = performance.now(); }
      g.deleteQuery(q);
    }
    if (sorguHazir.length > 8) { g.deleteQuery(sorguHazir.shift()); }
    ayarla();
  }
  let sabit = false;              // ölçüm sırasında kendi kendine değişmesin
  function ayarla() {
    if (sabit || !A.post && !otomatik) return;
    const simdi = performance.now(); if (simdi - sonDegisim < 1200 || kareNo < 40) return;
    const ms = gpuMs && simdi - gpuAn < 1500 ? gpuMs : kareMs, hedefMs = 15.5;      // eski ölçüme güvenme
    // işlemci yetişemiyorsa çözünürlük düşürmek işe yaramaz: bir alt kaliteye geçilir (daha az nesne)
    if (otomatik && cpuMs > 19 && kareMs > 24 && SIRA.indexOf(kalite) > 0) { if (++yavasIs > 120) { yavasIs = yavas = 0; cpuMs = 0; sonDegisim = simdi; uygula(SIRA[SIRA.indexOf(kalite) - 1]); return; } } else yavasIs = Math.max(0, yavasIs - 1);
    if (ms > hedefMs * 1.12 && kareMs > 18) { yavas++; hizli = 0; } else if (ms < hedefMs * 0.66) { hizli++; yavas = 0; } else { yavas = Math.max(0, yavas - 1); hizli = 0; }
    if (yavas > 40) {
      yavas = 0; sonDegisim = simdi;
      if (A.post && dinamik > 0.62) { dinamik = Math.max(0.6, +(dinamik - 0.1).toFixed(2)); }
      else if (otomatik && SIRA.indexOf(kalite) > 0) uygula(SIRA[SIRA.indexOf(kalite) - 1]);
    } else if (hizli > 240 && dinamik < 1) { hizli = 0; sonDegisim = simdi; dinamik = Math.min(1, +(dinamik + 0.1).toFixed(2)); }
  }

  // ================= Çevre ışığı (yansımalar) =================
  let pmrem = null, ortamRT = null, kupRT = null, kupKam = null;
  function ortamGokten(gokSahne) {
    pmrem ??= new T.PMREMGenerator(ren);
    const eski = ortamRT; ren.toneMapping = T.NoToneMapping;
    ortamRT = pmrem.fromScene(gokSahne, 0, 0.1, 5000);
    ren.toneMapping = A.post ? T.NoToneMapping : T.ACESFilmicToneMapping;
    eski?.dispose();
    return ortamRT.texture;
  }
  // Arenanın içinden küp fotoğraf çekip yansıma olarak kullanır: zırhta gerçek tribün görünür
  function ortamYakala(scene, poz, gizle = []) {
    pmrem ??= new T.PMREMGenerator(ren);
    if (!kupRT) { kupRT = new T.WebGLCubeRenderTarget(dokun ? 128 : 256, { type: T.HalfFloatType, generateMipmaps: false }); kupKam = new T.CubeCamera(0.2, 2600, kupRT); }
    const gor = gizle.map(o => o.visible); gizle.forEach(o => { o.visible = false; });
    const tm = ren.toneMapping; ren.toneMapping = T.NoToneMapping; ren.autoClear = true;
    ren.shadowMap.autoUpdate = true;
    if (gunesU) { golgeYerlestir(gunesU, poz, A.alanUzak, 260); golgeYerlestir(gunesY, poz, A.alan, 65); golgeYenile(); }
    kupKam.position.copy(poz); kupKam.update(ren, scene);
    const eski = ortamRT; ortamRT = pmrem.fromCubemap(kupRT.texture);
    ren.toneMapping = tm; gizle.forEach((o, i) => { o.visible = gor[i]; });
    ren.setRenderTarget(null); eski?.dispose(); golgeYenile();
    return ortamRT.texture;
  }

  // Arabaların boyası için ayrı yansıma fotoğrafı (sahnenin genel ışığını değiştirmez)
  let yansRT = null;
  function yansimaCek(scene, poz, gizle = []) {
    pmrem ??= new T.PMREMGenerator(ren);
    if (!kupRT) { kupRT = new T.WebGLCubeRenderTarget(dokun ? 128 : 256, { type: T.HalfFloatType, generateMipmaps: false }); kupKam = new T.CubeCamera(0.2, 2600, kupRT); }
    const gor = gizle.map(o => o.visible); gizle.forEach(o => { o.visible = false; });
    const tm = ren.toneMapping, ac = ren.autoClear; ren.toneMapping = T.NoToneMapping; ren.autoClear = true; ren.shadowMap.autoUpdate = true;
    if (gunesU) { golgeYerlestir(gunesU, poz, A.alanUzak, 260); golgeYerlestir(gunesY, poz, A.alan, 65); golgeYenile(); }
    kupKam.position.copy(poz); kupKam.update(ren, scene); const eski = yansRT; yansRT = pmrem.fromCubemap(kupRT.texture);
    ren.toneMapping = tm; ren.autoClear = ac; gizle.forEach((o, i) => { o.visible = gor[i]; }); ren.setRenderTarget(null); eski?.dispose(); golgeYenile();
    return yansRT.texture;
  }

  return {
    yansimaCek, kur, ciz, boyutla, gunesKur, gunesAyarla, golgeYenile, ortamGokten, ortamYakala, kaliteAyarla, uygula, ortakEkle, gecis, gec, hedef,
    ORTAK, KARE: kare, SEVIYE, SIRA, ORT,
    degisince(f) { dinleyen.push(f); }, onarinca(f) { onaranlar.push(f); },
    // izlenen nokta, gölge alanı çarpanı ve hız bulanıklığı
    odakla(p, olcek = 1, hizB = 0) { odak = p; odakOlcek = olcek; bulanik = hizB; }, kesinti() { oncekiVar = false; },
    ekran(o) { const u = M.son.uniforms; for (const k in o) u[k].value = o[k]; },
    set ekSahne(s) { sahneEk = s; }, get ekSahne() { return sahneEk; },
    get ren() { return ren; }, get A() { return A; }, get kalite() { return kalite; }, get otomatik() { return otomatik; }, get dokun() { return dokun; },
    get golgeUzak() { return gunesU?.shadow.map ? { harita: gunesU.shadow.map.texture, matris: gunesU.shadow.matrix } : null; }, get gunes() { return gunesYon; }, get gunesIsik() { return gunesY; }, get pozlama() { return pozlama; }, set pozlama(x) { pozlama = x; }, get ekPoz() { return ekPoz; }, set ekPoz(x) { ekPoz = x; },
    get dinamik() { return dinamik; }, set dinamik(x) { dinamik = x; }, set sabit(x) { sabit = x; },
    get olcum() { return { gpuMs: +gpuMs.toFixed(2), kareMs: +kareMs.toFixed(2), cpuMs: +cpuMs.toFixed(2), dinamik, kalite, cagri: ren.info.render.calls, ucgen: ren.info.render.triangles, gpu: gpuAdi() }; },
    get hedefler() { return P; },
  };
})();
