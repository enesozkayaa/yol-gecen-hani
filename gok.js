// =============================================================
// Yol Geçen Hanı - GÖKYÜZÜ ve günün saatleri
// Gökyüzü rengi gerçek atmosfer fiziğiyle (güneş ışığının havada saçılması) hesaplanır,
// bulutlar üç boyutlu yoğunluktan ışık geçirilerek bir kez pişirilir. Gece: ay, yıldızlar, samanyolu.
// =============================================================

const Gok = (() => {
  const T = THREE;
  // yon: güneşin yönü (derece: azimut, yükseklik) · siddet: güneş ışığı · poz: fotoğraf pozlaması
  const SAATLER = {
    sabah:  { ad: 'Sabah',     az: 236, el: 24, siddet: 9.0,  renk: [1.0, 0.76, 0.52], poz: 0.68, bulanik: 1.4, bulut: 0.42, tohum: 5.3,  sis: 0.0016, isin: 0.0040, sisR: [0.52, 0.53, 0.58], sisG: [1.9, 1.25, 0.78], gokGuc: 1.0 },
    ogle:   { ad: 'Öğle',      az: 212, el: 50, siddet: 11.0, renk: [1.0, 0.94, 0.85], poz: 0.55, bulanik: 1.0, bulut: 0.46, tohum: 3.1,  sis: 0.0008, isin: 0.0012, sisR: [0.50, 0.60, 0.72], sisG: [1.2, 1.10, 0.95], gokGuc: 1.0 },
    aksam:  { ad: 'Gün batımı', az: 152, el: 17, siddet: 8.6,  renk: [1.0, 0.60, 0.30], poz: 0.76, bulanik: 1.7, bulut: 0.52, tohum: 23.4, sis: 0.0015, isin: 0.0060, sisR: [0.50, 0.42, 0.42], sisG: [2.6, 1.25, 0.50], gokGuc: 0.95 },
    yagmur: { ad: 'Yağmurlu',  az: 208, el: 48, siddet: 1.7,  renk: [1.0, 0.97, 0.93], poz: 0.92, bulanik: 2.2, bulut: 0.90, tohum: 41.9, sis: 0.0034, isin: 0,      sisR: [0.45, 0.485, 0.53], sisG: [0.56, 0.575, 0.59], gokGuc: 0.75, yagmur: true },
    gece:   { ad: 'Gece',      az: 205, el: 42, siddet: 0.62, renk: [0.60, 0.75, 1.0], poz: 1.50, bulanik: 1.0, bulut: 0.42, tohum: 7.7, sis: 0.0016, isin: 0.0012, sisR: [0.010, 0.015, 0.030], sisG: [0.04, 0.055, 0.09], gokGuc: 1.0, gece: true },
  };

  const PISIR = /* glsl */`
precision highp float;
varying vec2 vUv; uniform vec3 zGunes; uniform float zBulanik, zKapsama, zTohum, zGece, zGokGuc, zKapali;
#define PI 3.14159265
float h31( vec3 p ) { p = fract( p * 0.1031 ); p += dot( p, p.zyx + 31.32 ); return fract( ( p.x + p.y ) * p.z ); }
float h21( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
float n3( vec3 p ) { vec3 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
	return mix( mix( mix( h31( i ), h31( i + vec3( 1, 0, 0 ) ), f.x ), mix( h31( i + vec3( 0, 1, 0 ) ), h31( i + vec3( 1, 1, 0 ) ), f.x ), f.y ), mix( mix( h31( i + vec3( 0, 0, 1 ) ), h31( i + vec3( 1, 0, 1 ) ), f.x ), mix( h31( i + vec3( 0, 1, 1 ) ), h31( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }
float fbm3( vec3 p, int o ) { float s = 0.0, a = 0.5, w = 0.0; for ( int i = 0; i < 7; i ++ ) { if ( i >= o ) break; s += a * n3( p ); w += a; p = p * 2.03 + vec3( 17.1, 9.2, 5.7 ); a *= 0.5; } return s / w; }
vec2 kure( vec3 o, vec3 d, float r ) { float b = dot( o, d ), c = dot( o, o ) - r * r, h = b * b - c; if ( h < 0.0 ) return vec2( 1e5, -1e5 ); h = sqrt( h ); return vec2( - b - h, - b + h ); }
// Güneş ışığının havada tek saçılması (Rayleigh + Mie)
vec3 atmosfer( vec3 d, vec3 s ) {
	const float Re = 6360.0, Ra = 6420.0, Hr = 8.0, Hm = 1.2; const vec3 bR = vec3( 5.8e-3, 13.5e-3, 33.1e-3 ); float bM = 4.0e-3 * zBulanik;
	vec3 o = vec3( 0.0, Re + 0.3, 0.0 ); float uz = kure( o, d, Ra ).y; float dt = uz / 18.0, t = dt * 0.5; vec3 tr = vec3( 0.0 ), tm = vec3( 0.0 ); float oR = 0.0, oM = 0.0;
	float mu = dot( d, s ), fR = 3.0 / ( 16.0 * PI ) * ( 1.0 + mu * mu ), g = 0.76, fM = 3.0 / ( 8.0 * PI ) * ( ( 1.0 - g * g ) * ( 1.0 + mu * mu ) ) / ( ( 2.0 + g * g ) * pow( 1.0 + g * g - 2.0 * g * mu, 1.5 ) );
	for ( int i = 0; i < 18; i ++ ) {
		vec3 p = o + d * t; float h = length( p ) - Re, hr = exp( - h / Hr ) * dt, hm = exp( - h / Hm ) * dt; oR += hr; oM += hm;
		float us = kure( p, s, Ra ).y, ds = us / 6.0, ts = ds * 0.5, lR = 0.0, lM = 0.0;
		for ( int j = 0; j < 6; j ++ ) { float hh = max( length( p + s * ts ) - Re, 0.0 ); lR += exp( - hh / Hr ) * ds; lM += exp( - hh / Hm ) * ds; ts += ds; }
		vec3 gec = exp( - ( bR * ( oR + lR ) + bM * 1.1 * ( oM + lM ) ) ); tr += gec * hr; tm += gec * hm; t += dt;
	}
	return ( tr * bR * fR + tm * bM * fM ) * 20.0;
}
// çoklu saçılma ve ozon: tek saçılmanın yeşile kaçan ufkunu gerçekteki gibi süt beyazı / sıcak yapar
vec3 puslu( vec3 c ) { float l = dot( c, vec3( 0.25, 0.60, 0.15 ) ); float y = max( 0.0, c.g - ( c.r + c.b ) * 0.5 ); c.g -= y * 0.85; c.b += y * 0.25; float dik = smoothstep( 0.45, 0.80, zGunes.y ); return mix( c, vec3( l ) * vec3( 1.04, 1.0, 0.98 ), 0.16 - 0.14 * dik ) * mix( vec3( 1.02, 0.97, 1.06 ), vec3( 0.80, 1.0, 1.16 ), dik ); }
float bulutY( vec3 p, int o ) {
	float h = ( p.y - 1.3 ) / 1.7; if ( h < 0.0 || h > 1.0 ) return 0.0;
	float taban = smoothstep( 0.0, 0.14, h ) * ( 1.0 - smoothstep( 0.30, 1.0, h ) );
	vec3 q = vec3( p.x * 0.62 + zTohum, p.y * 1.05, p.z * 0.62 - zTohum );
	float b = fbm3( q, 3 ), k = zKapsama + 0.22 * ( n3( vec3( p.xz * 0.11, zTohum ) ) - 0.5 );
	float y = ( b - ( 1.0 - k ) ) * 4.2 * ( 0.35 + 0.65 * taban ) - ( 1.0 - taban ) * 0.55;
	if ( y <= 0.0 ) return 0.0;
	// kenarları karnabahar gibi oy
	float e = fbm3( q * 4.3 + 9.0, max( 2, o - 2 ) ); y -= ( 1.0 - e ) * 0.55 * ( 1.0 - clamp( y * 0.55, 0.0, 1.0 ) );
	return clamp( y * 1.7, 0.0, 1.0 );
}
vec4 bulutlar( vec3 d, vec3 s, vec3 gok, vec3 isik ) {
	if ( d.y < 0.012 ) return vec4( 0.0, 0.0, 0.0, 1.0 );
	float t0 = 1.3 / ( d.y + 0.028 ), t1 = 3.0 / ( d.y + 0.028 ), dt = ( t1 - t0 ) / float( ADIM ), t = t0 + dt * h21( vUv * 917.0 ), T = 1.0; vec3 r = vec3( 0.0 );
	float mu = dot( d, s ), hg = 0.55 * ( 1.0 - 0.25 ) / pow( 1.25 - 1.0 * mu, 1.5 ) + 0.55;
	for ( int i = 0; i < ADIM; i ++ ) {
		if ( T < 0.02 ) break; vec3 p = d * t; t += dt;
		float y = bulutY( p, 6 ); if ( y <= 0.0 ) continue;
		float od = 0.0; for ( int j = 1; j <= 4; j ++ ) od += bulutY( p + s * 0.075 * float( j * j ), 4 ) * 0.10 * float( j );
		float h = clamp( ( p.y - 1.3 ) / 1.7, 0.0, 1.0 );
		vec3 L = isik * ( 0.95 * exp( - od * 7.0 ) + 0.25 * exp( - od * 1.6 ) ) * hg * ( 1.0 - 0.45 * exp( - y * 6.0 ) ) + gok * ( 0.45 + 0.85 * h );
		float gec = exp( - y * dt * 13.0 ); r += T * ( 1.0 - gec ) * L; T *= gec;
	}
	return vec4( r, T );
}
float sirtlar( float a, float f, float t ) { float s = 0.0, g = 0.5; for ( int i = 0; i < 6; i ++ ) { vec2 p = vec2( cos( a ), sin( a ) ) * f + t; s += g * n3( vec3( p, t ) ); f *= 2.1; g *= 0.48; } return s; }
void main() {
	float az = ( vUv.x - 0.5 ) * 2.0 * PI, el = vUv.y * vUv.y * ( PI * 0.5 + 0.06 ) - 0.06;
	vec3 d = vec3( sin( az ) * cos( el ), sin( el ), cos( az ) * cos( el ) ), du = normalize( vec3( d.x, max( d.y, 0.004 ), d.z ) ), c; float ort = 1.0;
	if ( zKapali > 0.5 ) {
		// kapalı hava: alçak, katman katman bulut tavanı
		float y = max( d.y, 0.0 ), t = 1.0 / ( y + 0.10 ); vec2 q = d.xz * t; vec3 k = vec3( q * 0.85 + 3.0, zTohum ); vec3 kv = vec3( fbm3( k + 4.0, 4 ), fbm3( k + 9.0, 4 ), 0.0 ) - 0.5;
		float n = fbm3( k + kv * 1.5, 6 ), n2 = fbm3( vec3( q * 2.7, zTohum + 5.0 ) + kv * 2.5, 5 ), b = smoothstep( 0.30, 0.72, n * 0.72 + n2 * 0.28 );
		float isik = 0.44 + 0.44 * b + 0.30 * pow( max( dot( du, zGunes ), 0.0 ), 5.0 ) * ( 0.4 + b );
		c = mix( vec3( 0.80, 0.90, 1.06 ), vec3( 1.02, 1.0, 0.97 ), b ) * isik; c = mix( vec3( 0.50, 0.535, 0.58 ), c, smoothstep( 0.0, 0.26, d.y ) ); ort = 0.0;
	} else if ( zGece < 0.5 ) {
		c = atmosfer( du, zGunes ) * zGokGuc * 1.55;
		vec3 isik = atmosfer( normalize( zGunes + vec3( 0.0, 0.02, 0.0 ) ), zGunes ); isik = isik / max( isik.r, 0.001 ) * 2.6;
		vec3 ufuk = puslu( atmosfer( normalize( vec3( d.x, 0.03, d.z ) ), zGunes ) * 1.4 ); c = puslu( c );
		vec4 b = bulutlar( du, zGunes, atmosfer( vec3( 0.0, 1.0, 0.0 ), zGunes ) * 1.7 + 0.10, isik );
		ort = b.a; float uzk = smoothstep( 0.02, 0.17, d.y ); c = mix( c, c * b.a + mix( ufuk * ( 1.0 - b.a ), b.rgb, 0.35 + 0.65 * uzk ), uzk * 0.25 + 0.75 * smoothstep( 0.03, 0.12, d.y ) );
		c = mix( ufuk, c, smoothstep( -0.02, 0.10, d.y ) );
	} else {
		c = mix( vec3( 0.0075, 0.012, 0.026 ), vec3( 0.0015, 0.0030, 0.0092 ), pow( max( d.y, 0.0 ), 0.55 ) );
		// samanyolu ve yıldızlar
		vec3 e = normalize( vec3( 0.35, 0.55, -0.76 ) ); float sm = exp( - pow( dot( d, e ) * 3.2, 2.0 ) ), smf = fbm3( d * 5.0, 6 ), toz = smoothstep( 0.45, 0.62, fbm3( d * 9.0 + 5.0, 6 ) );
		c += vec3( 0.011, 0.011, 0.015 ) * sm * smoothstep( 0.35, 0.75, smf ) * ( 1.0 - 0.75 * toz * sm );
		float ay = max( dot( d, zGunes ), 0.0 ); c += vec3( 0.05, 0.065, 0.10 ) * ( pow( ay, 40.0 ) * 0.5 + pow( ay, 600.0 ) * 1.4 );
		vec4 b = bulutlar( du, zGunes, vec3( 0.006, 0.009, 0.018 ), vec3( 0.050, 0.064, 0.095 ) ); c = mix( c, c * b.a + b.rgb, smoothstep( 0.03, 0.14, d.y ) ); ort = b.a;
	}
	// ufukta sisli dağlar
	vec3 us = zKapali > 0.5 ? vec3( 0.46, 0.495, 0.54 ) : zGece < 0.5 ? puslu( atmosfer( normalize( vec3( d.x, 0.045, d.z ) ), zGunes ) * 1.25 ) : vec3( 0.010, 0.015, 0.030 ), dg = zGece < 0.5 ? vec3( 0.17, 0.20, 0.19 ) : vec3( 0.002, 0.003, 0.006 );
	for ( int k = 0; k < 3; k ++ ) { float fk = float( k ), y = -0.030 + ( 0.125 - 0.032 * fk ) * sirtlar( az, 2.2 + fk * 1.7, 3.0 + fk * 9.0 ) * ( 0.8 + 0.3 * sin( az * 2.0 + fk ) ); float m = smoothstep( y + 0.0022, y - 0.0022, el ); c = mix( c, mix( dg, us, 0.80 - 0.22 * fk ), m ); }
	gl_FragColor = vec4( max( c, vec3( 0.0 ) ), ort );
}`;

  const DOM_V = 'varying vec3 vY; void main() { vY = ( modelMatrix * vec4( position, 0.0 ) ).xyz; vec4 p = projectionMatrix * mat4( mat3( viewMatrix ) ) * vec4( vY, 1.0 ); gl_Position = p.xyww; }';
  const DOM_F = /* glsl */`
varying vec3 vY; uniform sampler2D tGok; uniform vec3 zGunes, zDisk; uniform float zGuc, zGunesVar, zGece, zZaman, zAlt; uniform vec3 zZemin;
#include <common>
float hy( vec3 p ) { p = fract( p * 0.1031 ); p += dot( p, p.zyx + 31.32 ); return fract( ( p.x + p.y ) * p.z ); }
void main() {
	vec3 d = normalize( vY ); float el = asin( clamp( d.y, -1.0, 1.0 ) );
	float v = sqrt( max( el + 0.06, 0.0 ) / ( 1.5707963 + 0.06 ) );
	vec4 cg = texture2D( tGok, vec2( atan( d.x, d.z ) / 6.2831853 + 0.5, max( v, 0.002 ) ) ); vec3 c = cg.rgb;
	if ( zGece > 0.5 && d.y > 0.0 ) { vec3 e = normalize( vec3( 0.35, 0.55, -0.76 ) ); float sm = exp( - pow( dot( d, e ) * 3.2, 2.0 ) ), px = length( fwidth( d ) );
		for ( int k = 0; k < 3; k ++ ) { float f = 70.0 + 75.0 * float( k ); vec3 q = d * f, i = floor( q ); float h = hy( i + float( k ) * 31.0 ); if ( h < 0.958 - 0.030 * sm ) continue;
			vec3 m = normalize( i + 0.5 + ( vec3( hy( i + 1.3 ), hy( i + 2.7 ), hy( i + 5.1 ) ) - 0.5 ) * 0.6 ); float pa = pow( hy( i + 9.0 ), 7.0 ), r = max( px * 0.75, 0.0007 + 0.0007 * pa ), kk = 0.0009 / r;
			c += cg.a * smoothstep( r * 1.5, 0.0, distance( d, m ) ) * min( 1.0, kk * kk ) * ( 0.05 + 2.0 * pa ) * ( 0.8 + 0.2 * sin( zZaman * ( 2.0 + 4.0 * hy( i + 3.0 ) ) + h * 900.0 ) ) * mix( vec3( 0.7, 0.82, 1.0 ), vec3( 1.0, 0.86, 0.68 ), hy( i + 4.0 ) ) * smoothstep( 0.02, 0.22, d.y ); } }
	c = mix( zZemin, c, smoothstep( -0.075, -0.045, el ) );
	if ( zGunesVar > 0.5 ) {
		float m = dot( d, zGunes );
		if ( zGece < 0.5 ) c += cg.a * zDisk * ( smoothstep( 0.99994, 0.99997, m ) * 30.0 + pow( max( m, 0.0 ), 1800.0 ) * 1.6 + pow( max( m, 0.0 ), 180.0 ) * 0.16 );
		else { float a = smoothstep( 0.99966, 0.99971, m ); if ( a > 0.0 ) { vec3 u = normalize( cross( vec3( 0.0, 1.0, 0.0 ), zGunes ) ), w = cross( zGunes, u ); vec2 p = vec2( dot( d, u ), dot( d, w ) ) * 41.0; float k = 0.72 + 0.28 * sin( p.x * 5.0 + sin( p.y * 7.0 ) * 1.4 ) * sin( p.y * 6.0 + 1.0 + sin( p.x * 4.0 ) ); c = mix( c, vec3( 1.0, 0.97, 0.90 ) * 0.95 * k, a * cg.a ); } }
	}
	gl_FragColor = vec4( c * zGuc, 1.0 );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`;

  let dom = null, domMat = null, ortamSahne = null, ortamDom = null, secili = null;
  const depo = new Map();
  // Gökyüzünü oyunu takmadan, her karede birkaç satır pişirir. adim() bitince true döner.
  const isler = new Map();
  function hazirla(ad, satir = 4) {
    const kalite = Gorsel.A.bulut, k = ad + '.' + kalite; if (depo.has(k)) return null; if (isler.has(k)) return isler.get(k);
    const S = SAATLER[ad], w = [768, 1536, 2048][kalite], h = [288, 576, 768][kalite], ren = Gorsel.ren, rt = hedefYap(w, h), m = pisirMat(S, kalite); let y = 0;
    const is = { ad, get oran() { return y / h; }, adim(n = satir) { if (depo.has(k)) return true; rt.scissorTest = true; rt.scissor.set(0, y, w, Math.min(n, h - y)); Gorsel.gec(m, rt); rt.scissorTest = false; ren.setRenderTarget(null); y += n; if (y < h) return false; m.dispose(); rt.texture.userData = { paylasimli: true }; depo.set(k, rt); isler.delete(k); return true; } };
    isler.set(k, is); return is;
  }
  const varMi = ad => depo.has(ad + '.' + Gorsel.A.bulut);
  const hedefYap = (w, h) => new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, depthBuffer: false, wrapS: T.RepeatWrapping, wrapT: T.ClampToEdgeWrapping, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false });
  const pisirMat = (S, kalite) => Gorsel.gecis(PISIR, { zGunes: { value: yonBul(S) }, zBulanik: { value: S.bulanik }, zKapsama: { value: S.bulut }, zTohum: { value: S.tohum }, zGece: { value: S.gece ? 1 : 0 }, zKapali: { value: S.yagmur ? 1 : 0 }, zGokGuc: { value: S.gokGuc } }, { defines: { ADIM: [14, 26, 40][kalite] } });
  function pisir(ad) {
    const kalite = Gorsel.A.bulut, k = ad + '.' + kalite;
    if (depo.has(k)) return depo.get(k);
    const S = SAATLER[ad], w = [768, 1536, 2048][kalite], h = [288, 576, 768][kalite], ren = Gorsel.ren;
    const rt = hedefYap(w, h), m = pisirMat(S, kalite);
    // ekran kartı takılmasın diye parça parça
    const N = [6, 6, 8][kalite]; rt.scissorTest = true;
    for (let i = 0; i < N; i++) { rt.scissor.set(0, Math.floor(h * i / N), w, Math.ceil(h / N) + 1); Gorsel.gec(m, rt); ren.getContext().flush(); }
    rt.scissorTest = false; ren.setRenderTarget(null); m.dispose();
    rt.texture.userData = { paylasimli: true }; depo.set(k, rt); return rt;
  }
  function yonBul(S) { const a = S.az * Math.PI / 180, e = S.el * Math.PI / 180; return new T.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).normalize(); }

  function kur(scene) {
    const u = { tGok: { value: null }, zGunes: { value: new T.Vector3(0, 1, 0) }, zDisk: { value: new T.Color(1, 0.9, 0.7) }, zGuc: { value: 1 }, zGunesVar: { value: 1 }, zGece: { value: 0 }, zZaman: Gorsel.ORTAK.zZaman, zAlt: { value: 0 }, zZemin: { value: new T.Color(0.3, 0.24, 0.16) } };
    domMat = new T.ShaderMaterial({ vertexShader: DOM_V, fragmentShader: DOM_F, uniforms: u, side: T.BackSide, depthWrite: false, fog: false });
    dom = new T.Mesh(new T.SphereGeometry(10, 32, 24), domMat); dom.frustumCulled = false; dom.renderOrder = 1000; dom.name = 'gok'; dom.userData.kalici = true;
    scene.add(dom);
    // yansıma ışığı için ayrı küçük sahne (güneş diski yok, o ışık ayrıca veriliyor)
    ortamSahne = new T.Scene(); const m2 = domMat.clone(); m2.uniforms.zGunesVar.value = 0; m2.uniforms.zZaman = Gorsel.ORTAK.zZaman; ortamDom = new T.Mesh(dom.geometry, m2); ortamDom.frustumCulled = false; ortamSahne.add(ortamDom);
  }
  // Günün saatini ayarla: gökyüzünü pişirir, güneşi ve pozlamayı kurar. Dönüş: çevre ışığı dokusu
  let zeminR = [0.20, 0.24, 0.12];
  function ayarla(ad, zeminRenk) {
    if (zeminRenk) zeminR = zeminRenk;
    const S = SAATLER[ad] || SAATLER.ogle, rt = pisir(SAATLER[ad] ? ad : 'ogle'); secili = ad;
    const yon = yonBul(S);
    [domMat, ortamDom.material].forEach(m => { const u = m.uniforms; u.tGok.value = rt.texture; u.zGunes.value.copy(yon); u.zGece.value = S.gece ? 1 : 0; u.zDisk.value.setRGB(...S.renk).multiplyScalar(S.gece ? 0.3 : 1); u.zZemin.value.set(...zeminR.map(x => x * (S.gece ? 0.022 : S.yagmur ? 0.55 : S.el < 25 ? 0.75 : 1))); });
    Gorsel.gunesAyarla({ yon, renk: new T.Color(...S.renk), siddet: S.siddet, poz: S.poz, sis: S.sis, sisRenk: new T.Color(...S.sisR), sisGunes: new T.Color(...S.sisG), isinRenk: new T.Color(...S.renk).multiplyScalar(S.siddet), isinGuc: S.isin });
    return Gorsel.ortamGokten(ortamSahne);
  }
  const unut = () => { depo.clear(); isler.clear(); };      // ekran kartındaki gökyüzleri silindi
  return { SAATLER, kur, ayarla, pisir, hazirla, unut, varMi, yonBul, get dom() { return dom; }, get secili() { return secili; }, get gece() { return !!SAATLER[secili]?.gece; } };
})();
