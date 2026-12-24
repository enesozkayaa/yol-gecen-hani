// =============================================================
// Yol Geçen Hanı - MALZEMELER (asfalt, beton, çimen, kaya, çelik, araba boyası, kumaş…)
// Hiç resim dosyası yok: her yüzey açılışta ekran kartında hesaplanır.
// Her malzeme iki dokudan oluşur:
//   map       = renk (rgb) + pürüzlülük (alfa)
//   normalMap = yüzey eğimi (rg) + oyuk karartması (b) + ek maske (a: pas, boşluk…)
// Parça geometrilerinde uv metre cinsindendir; olcek dokunun kaç metrede bir tekrarlandığıdır.
// =============================================================

const Doku = (() => {
  const T = THREE;

  const KUTUPHANE = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform sampler2D tY; uniform vec2 zPx; uniform float zGuc, zAO;
#define PI 3.14159265
float h12( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
vec2 h22( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * vec3( 0.1031, 0.1030, 0.0973 ) ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.xx + q.yz ) * q.zy ); }
float gur( vec2 p, vec2 n ) { vec2 i = floor( p ), f = fract( p ), u = f * f * f * ( f * ( f * 6.0 - 15.0 ) + 10.0 );
	return mix( mix( h12( mod( i, n ) ), h12( mod( i + vec2( 1, 0 ), n ) ), u.x ), mix( h12( mod( i + vec2( 0, 1 ), n ) ), h12( mod( i + 1.0, n ) ), u.x ), u.y ); }
float gk( vec2 uv, vec2 f, float t ) { return gur( uv * f + t * 7.31, f ); }
float fbm( vec2 uv, vec2 f, int o, float t ) { float s = 0.0, a = 0.5, w = 0.0; for ( int i = 0; i < 9; i ++ ) { if ( i >= o ) break; s += a * gk( uv, f, t + float( i ) * 3.7 ); w += a; f *= 2.0; a *= 0.5; } return s / w; }
float sirt( vec2 uv, vec2 f, int o, float t ) { float s = 0.0, a = 0.5, w = 0.0; for ( int i = 0; i < 9; i ++ ) { if ( i >= o ) break; float n = 1.0 - abs( gk( uv, f, t + float( i ) * 5.1 ) * 2.0 - 1.0 ); s += a * n * n; w += a; f *= 2.0; a *= 0.5; } return s / w; }
vec4 vor( vec2 uv, vec2 f, float t ) { vec2 p = uv * f, i = floor( p ), r = fract( p ); float d1 = 9.0, d2 = 9.0, id = 0.0, ac = 0.0;
	for ( int y = -1; y <= 1; y ++ ) for ( int x = -1; x <= 1; x ++ ) { vec2 g = vec2( x, y ), c = mod( i + g, f ) + t * 13.7, o = h22( c ), v = g + o - r; float d = length( v ); if ( d < d1 ) { d2 = d1; d1 = d; id = h12( c + 7.7 ); ac = atan( v.y, v.x ); } else if ( d < d2 ) d2 = d; }
	return vec4( d1, d2, id, ac ); }
vec3 R( float r, float g, float b ) { return pow( vec3( r, g, b ) / 255.0, vec3( 2.2 ) ); }
float sat( float x ) { return clamp( x, 0.0, 1.0 ); }
float cek( vec2 uv, vec2 f, float t ) { vec2 p = uv * f, i = floor( p ), r = fract( p ); float s = 0.0; for ( int y = -1; y <= 1; y ++ ) for ( int x = -1; x <= 1; x ++ ) { vec2 g = vec2( x, y ), v = g + h22( mod( i + g, f ) + t * 13.7 ) - r; s += exp( -7.0 * dot( v, v ) ); } return - log( s + 1e-4 ) / 7.0; }
`;

  // y(): yükseklik (metre) + 3 yardımcı maske.   b(): renk, pürüz, ek
  const TARIF = {
    // ----- Asfalt: taş kırığı, zift, ince çatlaklar, yamalar -----
    asfalt: { olcek: 3.0, boy: 2, y: /* glsl */`
vec4 y( vec2 u ) {
	vec4 t1 = vor( u, vec2( 214.0 ), 1.0 ), t2 = vor( u + 0.37, vec2( 390.0 ), 2.0 );
	float tas = smoothstep( 0.50, 0.18, t1.x ) * step( 0.28, t1.z ), ince = smoothstep( 0.5, 0.2, t2.x );
	float h = tas * 0.0021 * ( 0.5 + 0.7 * t1.z ) + ince * 0.0009 + fbm( u, vec2( 9.0 ), 4, 3.0 ) * 0.006;
	vec2 w = u + ( vec2( fbm( u, vec2( 7.0 ), 5, 4.0 ), fbm( u, vec2( 7.0 ), 5, 5.0 ) ) - 0.5 ) * 0.12;
	vec4 c = vor( w, vec2( 4.0 ), 6.0 ); float bol = smoothstep( 0.60, 0.72, fbm( u, vec2( 3.0 ), 4, 7.0 ) ), cat = smoothstep( 0.020, 0.0, c.y - c.x ) * bol * 0.55;
	vec4 c2 = vor( w * 1.0 + 0.2, vec2( 15.0 ), 8.0 ); cat = max( cat, smoothstep( 0.055, 0.0, c2.y - c2.x ) * smoothstep( 0.72, 0.84, fbm( u, vec2( 4.0 ), 4, 9.0 ) ) * 0.4 );
	return vec4( h - cat * 0.0036, tas, cat, t1.z ); }`, b: /* glsl */`
void b( vec2 u, vec4 h, out vec3 c, out float p, out float e ) {
	float n = fbm( u, vec2( 5.0 ), 6, 11.0 ), g = gk( u, vec2( 520.0 ), 12.0 );
	c = mix( R( 58.0, 58.0, 60.0 ), R( 84.0, 83.0, 82.0 ), n );
	vec3 t = mix( R( 84.0, 83.0, 82.0 ), R( 128.0, 125.0, 119.0 ), fract( h.w * 37.0 ) ); c = mix( c, t, h.y * ( 0.22 + 0.34 * fract( h.w * 91.0 ) ) );
	c *= 0.86 + 0.28 * g; c = mix( c, R( 38.0, 38.0, 40.0 ), h.z * 0.42 );
	c = mix( c, R( 50.0, 49.0, 50.0 ), smoothstep( 0.62, 0.86, fbm( u, vec2( 4.0 ), 5, 14.0 ) ) * 0.34 );
	p = mix( 0.94, 0.74, h.y ) + 0.05 * n - 0.1 * h.z; e = h.z; }`, ao: 4 },

    // ----- Dökme beton: hava kabarcığı, kalıp izi, akıntı lekesi -----
    beton: { olcek: 3.2, boy: 1.5, y: /* glsl */`
vec4 y( vec2 u ) {
	vec4 g = vor( u, vec2( 62.0 ), 1.0 ); float r = 0.10 + 0.22 * fract( g.z * 57.0 ), por = step( 0.80, g.z ) * smoothstep( r, r * 0.5, g.x );
	vec4 g2 = vor( u + 0.3, vec2( 170.0 ), 2.0 ); por = max( por, step( 0.88, g2.z ) * smoothstep( 0.30, 0.12, g2.x ) * 0.6 );
	vec2 p = u * 2.0, f = min( fract( p ), 1.0 - fract( p ) ); float ek = smoothstep( 0.0045, 0.0012, min( f.x, f.y ) );
	vec2 q = fract( u * 4.0 ) - 0.5; float del = smoothstep( 0.017, 0.013, length( q ) );
	float h = fbm( u, vec2( 6.0 ), 6, 3.0 ) * 0.007 + fbm( u, vec2( 90.0 ), 4, 4.0 ) * 0.0016 - por * 0.006 - ek * 0.003 - del * 0.010;
	float ct = abs( fbm( u, vec2( 3.0 ), 6, 7.0 ) - 0.5 ), cat = smoothstep( 0.0045, 0.0, ct ) * smoothstep( 0.55, 0.68, gk( u, vec2( 4.0 ), 8.0 ) );
	return vec4( h - cat * 0.004, max( por, del ), max( ek * 0.7, cat ), g.z ); }`, b: /* glsl */`
void b( vec2 u, vec4 h, out vec3 c, out float p, out float e ) {
	float n = fbm( u, vec2( 4.0 ), 6, 11.0 ), k = fbm( u, vec2( 9.0, 3.0 ), 6, 12.0 ), s = fbm( u, vec2( 34.0, 2.0 ), 5, 13.0 );
	c = mix( R( 138.0, 134.0, 126.0 ), R( 186.0, 182.0, 172.0 ), sat( n * 1.1 - 0.05 ) );
	c = mix( c, R( 104.0, 100.0, 92.0 ), smoothstep( 0.52, 0.76, k ) * 0.45 ); c = mix( c, R( 92.0, 86.0, 76.0 ), smoothstep( 0.55, 0.78, s ) * 0.35 );
	c *= 0.90 + 0.20 * gk( u, vec2( 330.0 ), 14.0 ); c *= 1.0 - 0.5 * h.y - 0.45 * h.z; p = 0.90 - 0.08 * n; e = h.z; }`, ao: 6 },

    // ----- Çayır: öbek öbek ot, kuru yerler, minik çiçekler (10+ metreden görülür) -----
    cimen: { olcek: 7.0, boy: 1.5, y: /* glsl */`
vec4 y( vec2 u ) {
	vec2 w = u + ( vec2( fbm( u, vec2( 8.0 ), 4, 1.0 ), fbm( u, vec2( 8.0 ), 4, 2.0 ) ) - 0.5 ) * 0.06;
	vec4 o = vor( w, vec2( 34.0 ), 1.0 ), o2 = vor( w + 0.41, vec2( 71.0 ), 2.0 ); float ob = smoothstep( 0.75, 0.05, o.x ) * ( 0.4 + 0.6 * o.z );
	float t = fbm( u, vec2( 190.0, 230.0 ), 3, 3.0 ), h = ob * 0.13 + smoothstep( 0.7, 0.1, o2.x ) * 0.05 + t * 0.07 + fbm( u, vec2( 5.0 ), 4, 4.0 ) * 0.10;
	vec4 c = vor( u, vec2( 88.0 ), 5.0 ); float cic = step( 0.955, c.z ) * smoothstep( 0.20, 0.08, c.x ) * smoothstep( 0.52, 0.66, gk( u, vec2( 5.0 ), 6.0 ) );
	return vec4( h, ob, cic, o.z ); }`, b: /* glsl */`
void b( vec2 u, vec4 h, out vec3 c, out float p, out float e ) {
	float n = fbm( u, vec2( 4.0 ), 6, 11.0 ), k = fbm( u, vec2( 7.0 ), 5, 12.0 ), g = fbm( u, vec2( 210.0 ), 3, 13.0 );
	c = mix( R( 62.0, 82.0, 34.0 ), R( 122.0, 138.0, 62.0 ), sat( n * 0.8 + ( h.w - 0.5 ) * 0.5 + 0.1 ) );
	c = mix( c, R( 158.0, 146.0, 84.0 ), smoothstep( 0.54, 0.74, k ) * 0.55 ); c = mix( c, R( 38.0, 54.0, 22.0 ), smoothstep( 0.5, 0.2, h.y ) * 0.45 );
	c *= 0.62 + 0.76 * g; float r = h12( floor( u * 88.0 ) + 5.0 ); c = mix( c, r < 0.4 ? R( 236.0, 226.0, 210.0 ) : r < 0.75 ? R( 226.0, 184.0, 40.0 ) : R( 182.0, 44.0, 36.0 ), h.z );
	p = 0.94; e = h.y; }`, ao: 2.2 },

    // ----- Toprak: çakıllı, kuru -----
    toprak: { olcek: 5.0, boy: 1.5, y: /* glsl */`
vec4 y( vec2 u ) {
	vec2 w = u + ( vec2( fbm( u, vec2( 6.0 ), 4, 1.0 ), fbm( u, vec2( 6.0 ), 4, 2.0 ) ) - 0.5 ) * 0.05;
	vec4 t = vor( w, vec2( 46.0 ), 1.0 ), t2 = vor( w + 0.27, vec2( 120.0 ), 2.0 ); float r = 0.16 + 0.30 * fract( t.z * 57.0 ), ta = step( 0.72, t.z ) * smoothstep( r, r - 0.09, t.x ), t3 = step( 0.6, t2.z ) * smoothstep( 0.42, 0.2, t2.x );
	return vec4( fbm( u, vec2( 5.0 ), 6, 3.0 ) * 0.09 + ta * 0.028 + t3 * 0.008 + fbm( u, vec2( 60.0 ), 4, 4.0 ) * 0.014, ta, t3, t.z ); }`, b: /* glsl */`
void b( vec2 u, vec4 h, out vec3 c, out float p, out float e ) {
	float n = fbm( u, vec2( 5.0 ), 6, 11.0 ), k = fbm( u, vec2( 3.0 ), 5, 12.0 );
	c = mix( R( 124.0, 98.0, 68.0 ), R( 176.0, 148.0, 110.0 ), n ); c = mix( c, R( 96.0, 74.0, 50.0 ), smoothstep( 0.5, 0.75, k ) * 0.5 );
	c *= 0.82 + 0.36 * gk( u, vec2( 300.0 ), 13.0 ); c = mix( c, mix( R( 118.0, 110.0, 98.0 ), R( 188.0, 176.0, 158.0 ), fract( h.w * 91.0 ) ), max( h.y, h.z * 0.6 ) );
	p = 0.95; e = h.y; }`, ao: 3 },

    // ----- Kaya: katmanlı, çatlaklı -----
    kaya: { olcek: 9.0, boy: 2, y: /* glsl */`
vec4 y( vec2 u ) {
	vec2 w = u + ( vec2( fbm( u, vec2( 4.0 ), 5, 1.0 ), fbm( u, vec2( 4.0 ), 5, 2.0 ) ) - 0.5 ) * 0.16;
	vec4 k = vor( w, vec2( 7.0, 13.0 ), 3.0 ), k2 = vor( w + 0.2, vec2( 19.0, 37.0 ), 4.0 ); float cat = smoothstep( 0.10, 0.0, k.y - k.x ), c2 = smoothstep( 0.10, 0.0, k2.y - k2.x );
	float kat = fbm( w, vec2( 2.0, 26.0 ), 4, 5.0 ), h = k.z * 0.34 + k2.z * 0.12 + kat * 0.26 + sirt( w, vec2( 6.0 ), 6, 6.0 ) * 0.24 - cat * 0.20 - c2 * 0.06 + fbm( u, vec2( 50.0 ), 5, 7.0 ) * 0.07;
	return vec4( h, cat, k.z, kat ); }`, b: /* glsl */`
void b( vec2 u, vec4 h, out vec3 c, out float p, out float e ) {
	float n = fbm( u, vec2( 4.0 ), 6, 11.0 ), l = fbm( u, vec2( 9.0 ), 6, 12.0 );
	c = mix( R( 108.0, 104.0, 98.0 ), R( 178.0, 170.0, 156.0 ), sat( n * 0.6 + h.w * 0.6 - 0.05 + ( h.z - 0.5 ) * 0.25 ) );
	c = mix( c, R( 150.0, 122.0, 88.0 ), smoothstep( 0.52, 0.72, h.w ) * 0.35 ); c = mix( c, R( 96.0, 100.0, 70.0 ), smoothstep( 0.60, 0.76, l ) * 0.45 );
	c *= 0.84 + 0.32 * gk( u, vec2( 240.0 ), 13.0 ); c *= 1.0 - 0.55 * h.y; p = 0.93; e = h.y; }`, ao: 3 },

    // ----- Tüf: Kapadokya'nın yumuşak, rüzgârla oyulmuş kayası -----
    tuf: { olcek: 9.0, boy: 1.5, y: /* glsl */`
vec4 y( vec2 u ) {
	vec2 w = u + ( vec2( fbm( u, vec2( 5.0 ), 5, 1.0 ), fbm( u, vec2( 5.0 ), 5, 2.0 ) ) - 0.5 ) * 0.10;
	float ol = sirt( w, vec2( 11.0, 2.0 ), 5, 3.0 ), kat = fbm( w, vec2( 2.0, 17.0 ), 5, 5.0 ); vec4 g = vor( w, vec2( 34.0 ), 6.0 ); float r = 0.12 + 0.22 * fract( g.z * 57.0 ), oy = step( 0.80, g.z ) * smoothstep( r, r * 0.4, g.x );
	float cat = smoothstep( 0.035, 0.0, abs( kat - 0.5 ) ) * smoothstep( 0.45, 0.62, fbm( u, vec2( 4.0 ), 4, 8.0 ) );
	return vec4( ol * 0.26 + kat * 0.20 + fbm( u, vec2( 24.0 ), 6, 7.0 ) * 0.09 - oy * 0.05 - cat * 0.05, oy, cat, kat ); }`, b: /* glsl */`
void b( vec2 u, vec4 h, out vec3 c, out float p, out float e ) {
	float n = fbm( u, vec2( 5.0 ), 6, 11.0 ), l = fbm( u, vec2( 9.0, 4.0 ), 6, 12.0 );
	c = mix( R( 150.0, 138.0, 122.0 ), R( 196.0, 184.0, 166.0 ), sat( n * 0.7 + h.w * 0.5 - 0.05 ) ); c = mix( c, R( 118.0, 104.0, 88.0 ), smoothstep( 0.55, 0.78, l ) * 0.45 );
	c *= 0.88 + 0.24 * gk( u, vec2( 260.0 ), 13.0 ); c *= 1.0 - 0.40 * h.y - 0.30 * h.z; p = 0.95; e = h.y; }`, ao: 3 },

    // ----- Ağaç kabuğu -----
    kabuk: { olcek: 1.2, boy: 0.5, y: /* glsl */`
vec4 y( vec2 u ) { vec2 w = u + ( vec2( fbm( u, vec2( 6.0, 3.0 ), 4, 1.0 ), fbm( u, vec2( 6.0, 3.0 ), 4, 2.0 ) ) - 0.5 ) * 0.10; vec4 k = vor( w, vec2( 16.0, 5.0 ), 1.0 ); float o = smoothstep( 0.0, 0.22, k.y - k.x ) * 0.6 + 0.4 * fbm( u, vec2( 30.0, 7.0 ), 4, 9.0 );
	return vec4( o * 0.020 + fbm( u, vec2( 40.0, 14.0 ), 5, 3.0 ) * 0.010, o, k.z, 0.0 ); }`, b: /* glsl */`
void b( vec2 u, vec4 h, out vec3 c, out float p, out float e ) { float n = fbm( u, vec2( 20.0, 8.0 ), 5, 5.0 ); c = mix( R( 58.0, 46.0, 36.0 ), mix( R( 98.0, 80.0, 64.0 ), R( 132.0, 114.0, 95.0 ), n ), h.y ); p = 0.95; e = 0.0; }`, ao: 6 },

    // ----- Buz: çatlaklı, hava kabarcıklı -----
    buz: { olcek: 4.0, boy: 1, y: /* glsl */`
vec4 y( vec2 u ) { vec2 w = u + ( vec2( fbm( u, vec2( 5.0 ), 5, 1.0 ), fbm( u, vec2( 5.0 ), 5, 2.0 ) ) - 0.5 ) * 0.12; vec4 a = vor( w, vec2( 5.0 ), 1.0 ), k = vor( w + 0.3, vec2( 13.0 ), 2.0 );
	float c = smoothstep( 0.035, 0.0, a.y - a.x ), c2 = smoothstep( 0.05, 0.0, k.y - k.x ) * smoothstep( 0.45, 0.65, gk( u, vec2( 4.0 ), 3.0 ) ), kr = smoothstep( 0.58, 0.80, fbm( u, vec2( 8.0 ), 6, 4.0 ) );
	return vec4( fbm( u, vec2( 7.0 ), 4, 5.0 ) * 0.010 - c * 0.004 - c2 * 0.002 + kr * 0.007, max( c, c2 * 0.7 ), kr, a.z ); }`, b: /* glsl */`
void b( vec2 u, vec4 h, out vec3 c, out float p, out float e ) { float n = fbm( u, vec2( 6.0 ), 6, 11.0 ); c = mix( R( 92.0, 138.0, 160.0 ), R( 168.0, 204.0, 218.0 ), n ); c = mix( c, R( 238.0, 246.0, 250.0 ), max( h.y * 0.8, h.z * 0.9 ) ); p = mix( 0.07, 0.75, h.z ) + h.y * 0.25; e = max( h.y, h.z ); }`, ao: 2 },

    // ----- Islak çamur: tekerlek izleri, su birikintisi -----
    camur: { olcek: 4.0, boy: 1, y: /* glsl */`
vec4 y( vec2 u ) { vec2 w = u + ( vec2( fbm( u, vec2( 4.0 ), 5, 1.0 ), fbm( u, vec2( 4.0 ), 5, 2.0 ) ) - 0.5 ) * 0.10; float iz = sirt( w, vec2( 2.0, 7.0 ), 3, 3.0 ), h = fbm( w, vec2( 7.0 ), 6, 4.0 ) * 0.10 + iz * 0.05 + fbm( u, vec2( 50.0 ), 4, 5.0 ) * 0.012; float su = smoothstep( 0.082, 0.066, h );
	return vec4( mix( h, 0.066, su ), su, iz, 0.0 ); }`, b: /* glsl */`
void b( vec2 u, vec4 h, out vec3 c, out float p, out float e ) { float n = fbm( u, vec2( 9.0 ), 6, 11.0 ); c = mix( R( 66.0, 46.0, 28.0 ), R( 124.0, 92.0, 60.0 ), n ); c = mix( c, R( 52.0, 38.0, 25.0 ), h.y ); p = mix( 0.48, 0.05, h.y ); e = h.y; }`, ao: 3 },

    // ----- Ahşap: damar v (y) yönünde -----
    ahsap: { olcek: 1.0, boy: 1, y: /* glsl */`
vec4 y( vec2 u ) {
	vec4 bk = vor( u, vec2( 3.0, 2.0 ), 1.0 ); float bud = exp( - bk.x * bk.x * 26.0 ) * step( 0.72, bk.z );
	float s = ( fbm( u, vec2( 3.0, 1.0 ), 4, 2.0 ) - 0.5 ) * 0.22 + bud * 0.10;
	float hal = 0.5 + 0.5 * sin( ( u.x + s ) * 2.0 * PI * 13.0 ); hal = pow( hal, 1.6 );
	float lif = fbm( vec2( u.x + s * 0.4, u.y ), vec2( 110.0, 4.0 ), 4, 3.0 ), ince = fbm( u, vec2( 220.0, 9.0 ), 3, 4.0 );
	float cat = smoothstep( 0.020, 0.0, abs( gk( vec2( u.x + s * 0.5, u.y ), vec2( 17.0, 2.0 ), 5.0 ) - 0.5 ) ) * smoothstep( 0.52, 0.70, gk( u, vec2( 6.0, 3.0 ), 6.0 ) );
	return vec4( hal * 0.0012 + lif * 0.0022 + ince * 0.0010 - cat * 0.0055, hal, max( cat, bud * 0.7 ), lif ); }`, b: /* glsl */`
void b( vec2 u, vec4 h, out vec3 c, out float p, out float e ) {
	float n = fbm( u, vec2( 4.0, 2.0 ), 5, 9.0 );
	c = mix( R( 126.0, 86.0, 52.0 ), R( 188.0, 142.0, 94.0 ), sat( h.y * 0.5 + h.w * 0.75 - 0.15 ) );
	c *= 0.78 + 0.44 * n; c *= 0.86 + 0.28 * gk( u, vec2( 260.0, 14.0 ), 10.0 ); c *= 1.0 - 0.72 * h.z; p = 0.62 + 0.22 * h.w; e = h.z; }`, ao: 4 },
    // ----- Çelik: çizikli, lekeli; ek = pas maskesi -----
    metal: { olcek: 0.55, boy: 1, y: /* glsl */`
vec4 y( vec2 u ) {
	float cz = 0.0;
	for ( int i = 0; i < 5; i ++ ) { float t = float( i ); vec2 q = i < 3 ? u : u.yx; float a = gk( q + vec2( 0.0, sin( u.x * 2.0 * PI ) * 0.02 * t ), vec2( 5.0 + t, 130.0 + 40.0 * t ), 40.0 + t ); cz += pow( a, 14.0 ) * gk( u, vec2( 7.0 ), 50.0 + t ); }
	vec4 d = vor( u, vec2( 13.0 ), 1.0 ); float ez = smoothstep( 0.42, 0.0, d.x ) * step( 0.80, d.z );
	float ps = fbm( u, vec2( 6.0 ), 7, 2.0 ), pd = fbm( u, vec2( 40.0 ), 4, 3.0 );
	float pas = sat( ps * 1.5 - 0.42 + ( pd - 0.5 ) * 0.7 );
	return vec4( - cz * 0.00035 - ez * 0.0007 + fbm( u, vec2( 60.0 ), 3, 4.0 ) * 0.00012, sat( cz ), pas, ps ); }`, b: /* glsl */`
void b( vec2 u, vec4 h, out vec3 c, out float p, out float e ) {
	float n = fbm( u, vec2( 5.0 ), 6, 7.0 ), l = fbm( u, vec2( 3.0 ), 4, 8.0 );
	c = vec3( 0.80 + 0.20 * n ); c *= 1.0 - 0.22 * h.y;
	p = 0.30 + 0.34 * n + 0.22 * smoothstep( 0.45, 0.70, l ) - 0.10 * h.y + 0.05 * gk( u, vec2( 9.0, 300.0 ), 9.0 ); e = h.z; }`, ao: 0 },
    // ----- Dövme metal: çekiç izli (zırh, kap kacak) -----
    dovme: { olcek: 0.5, boy: 1, y: /* glsl */`
vec4 y( vec2 u ) {
	vec4 d = vor( u, vec2( 15.0 ), 1.0 ); float ps = sat( fbm( u, vec2( 5.0 ), 7, 2.0 ) * 1.5 - 0.42 + ( fbm( u, vec2( 40.0 ), 4, 3.0 ) - 0.5 ) * 0.7 );
	float cz = pow( gk( u, vec2( 6.0, 150.0 ), 5.0 ), 14.0 ) + pow( gk( u.yx, vec2( 8.0, 170.0 ), 6.0 ), 14.0 );
	return vec4( cek( u, vec2( 15.0 ), 1.0 ) * 0.0011 + cek( u + 0.37, vec2( 9.0 ), 3.0 ) * 0.0009 - cz * 0.0003, sat( cz ), ps, d.z ); }`, b: /* glsl */`
void b( vec2 u, vec4 h, out vec3 c, out float p, out float e ) { float n = fbm( u, vec2( 5.0 ), 6, 7.0 ); c = vec3( 0.78 + 0.22 * n ) * ( 0.94 + 0.10 * h.w ); p = 0.34 + 0.30 * n - 0.08 * h.y; e = h.z; }`, ao: 0 },
    // ----- Deri: ince damarlı, kırışık -----
    deri: { olcek: 0.34, boy: 1, y: /* glsl */`
vec4 y( vec2 u ) {
	vec2 w = u + ( vec2( fbm( u, vec2( 8.0 ), 3, 1.0 ), fbm( u, vec2( 8.0 ), 3, 2.0 ) ) - 0.5 ) * 0.04;
	vec4 v = vor( w, vec2( 58.0 ), 1.0 ); float hu = smoothstep( 0.0, 0.34, v.y - v.x ); vec4 v2 = vor( w, vec2( 21.0 ), 4.0 ); float kr = smoothstep( 0.0, 0.12, v2.y - v2.x );
	float by = sirt( w, vec2( 4.0, 3.0 ), 4, 5.0 );
	return vec4( hu * 0.00065 + kr * 0.0006 - smoothstep( 0.72, 1.0, by ) * 0.0016 + fbm( u, vec2( 6.0 ), 4, 6.0 ) * 0.002, hu * kr, by, v.z ); }`, b: /* glsl */`
void b( vec2 u, vec4 h, out vec3 c, out float p, out float e ) { float n = fbm( u, vec2( 5.0 ), 6, 7.0 ), a = smoothstep( 0.55, 0.80, fbm( u, vec2( 7.0 ), 5, 8.0 ) );
	c = vec3( 0.62 + 0.42 * n ) * ( 0.72 + 0.28 * h.y ); c = mix( c, vec3( 1.0, 0.94, 0.86 ), a * 0.28 ); c *= 1.0 - 0.35 * smoothstep( 0.7, 1.0, h.z ); p = 0.50 + 0.26 * n + 0.10 * a; e = a; }`, ao: 3 },
    // ----- Dokuma kumaş (keten / pamuk) -----
    kumas: { olcek: 0.16, boy: 0.5, y: /* glsl */`
vec4 y( vec2 u ) {
	vec2 w = u + ( vec2( gk( u, vec2( 9.0 ), 1.0 ), gk( u, vec2( 9.0 ), 2.0 ) ) - 0.5 ) * 0.008, p = w * 48.0, i = floor( p ), f = fract( p ) - 0.5;
	float a = sqrt( max( 0.0, 1.0 - 3.6 * f.x * f.x ) ) * ( 0.55 + 0.45 * cos( PI * ( p.y + i.x ) ) ), b = sqrt( max( 0.0, 1.0 - 3.6 * f.y * f.y ) ) * ( 0.55 + 0.45 * cos( PI * ( p.x + i.y + 1.0 ) ) );
	float kal = 0.75 + 0.5 * h12( vec2( mod( i.x, 48.0 ), 7.0 ) );
	return vec4( max( a * kal, b ) * 0.0009 + fbm( u, vec2( 5.0 ), 4, 3.0 ) * 0.0012, max( a, b ), step( b, a ), 0.0 ); }`, b: /* glsl */`
void b( vec2 u, vec4 h, out vec3 c, out float p, out float e ) { float n = fbm( u, vec2( 6.0 ), 5, 5.0 ); c = vec3( 0.80 + 0.22 * n ) * ( 0.70 + 0.32 * h.y ) * ( 0.96 + 0.06 * h.z ); p = 0.93; e = 0.0; }`, ao: 3 },
    // ----- Düz plastik / boya: hafif lekeli -----
    boya: { olcek: 0.8, boy: 0.5, y: /* glsl */`
vec4 y( vec2 u ) { float cz = pow( gk( u, vec2( 5.0, 160.0 ), 5.0 ), 16.0 ) + pow( gk( u.yx, vec2( 7.0, 180.0 ), 6.0 ), 16.0 ); return vec4( fbm( u, vec2( 30.0 ), 4, 1.0 ) * 0.0003 - cz * 0.0002, cz, 0.0, 0.0 ); }`, b: /* glsl */`
void b( vec2 u, vec4 h, out vec3 c, out float p, out float e ) { float n = fbm( u, vec2( 4.0 ), 6, 5.0 ); c = vec3( 0.90 + 0.12 * n ) * ( 1.0 - 0.12 * h.y ); p = 0.82 + 0.34 * n; e = 0.0; }`, ao: 0 },
  };

  const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }';
  const depo = new Map();
  let taban = null, aniso = 1;
  function boyutBul(t) { taban ??= Gorsel.A.doku; return Math.max(128, Math.round(taban * t.boy)); }
  function gecisMat(frag, u) { return new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending }); }

  // Bir malzemenin dokularını üret
  function pisir(ad) {
    if (depo.has(ad)) return depo.get(ad);
    const t = TARIF[ad]; if (!t) throw new Error('Doku yok: ' + ad);
    const n = boyutBul(t), ren = Gorsel.ren;
    aniso = Math.min(Gorsel.dokun ? 2 : 8, ren.capabilities.getMaxAnisotropy());
    const ayar = { depthBuffer: false, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping };
    const mipli = { ...ayar, type: T.UnsignedByteType, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true, anisotropy: aniso };
    const rRenk = new T.WebGLRenderTarget(n, n, { ...mipli, colorSpace: T.SRGBColorSpace }), rNor = new T.WebGLRenderTarget(n, n, mipli);
    [rRenk, rNor].forEach(r => { r.texture.userData = { paylasimli: true }; r.texture.wrapS = r.texture.wrapT = T.RepeatWrapping; r.texture.name = ad; });
    const s = { map: rRenk.texture, normalMap: rNor.texture, olcek: t.olcek, rRenk, rNor };
    boya(ad, s); depo.set(ad, s); return s;
  }
  // Tarifi hedef dokulara çizer (ekran kartı bağlantısı koparsa aynı dokular yeniden boyanır)
  function boya(ad, { rRenk, rNor }) {
    const t = TARIF[ad], n = rRenk.width, px = new T.Vector2(1 / n, 1 / n), ren = Gorsel.ren;
    const yuk = new T.WebGLRenderTarget(n, n, { depthBuffer: false, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false });
    const eskiH = ren.getRenderTarget(), U = { tY: { value: null }, zPx: { value: px }, zGuc: { value: 1 }, zAO: { value: t.ao } };
    const m1 = gecisMat(KUTUPHANE + t.y + '\nvoid main() { gl_FragColor = y( vUv ); }', U);
    Gorsel.gec(m1, yuk);
    U.tY.value = yuk.texture; U.zGuc.value = n / (t.egim || t.olcek);     // yükseklik (m) → eğim
    const m2 = gecisMat(KUTUPHANE + `
float Y( vec2 o ) { return texture2D( tY, vUv + o * zPx ).r; }
void main() {
	float dx = ( Y( vec2( 1, 0 ) ) - Y( vec2( -1, 0 ) ) ) * 0.5 + ( Y( vec2( 1, 1 ) ) - Y( vec2( -1, 1 ) ) + Y( vec2( 1, -1 ) ) - Y( vec2( -1, -1 ) ) ) * 0.0;
	float dy = ( Y( vec2( 0, 1 ) ) - Y( vec2( 0, -1 ) ) ) * 0.5;
	vec3 nn = normalize( vec3( - dx * zGuc, - dy * zGuc, 1.0 ) );
	float o = Y( vec2( 0.0 ) ), k = 0.0;
	for ( int i = 0; i < 12; i ++ ) { float a = float( i ) * 2.39996, r = 1.5 + float( i ) * 1.15; k += max( 0.0, Y( vec2( cos( a ), sin( a ) ) * r ) - o ) / ( r * 0.6 + 1.0 ); }
	float ao = clamp( 1.0 - k / 12.0 * zGuc * zAO * 0.75, 0.12, 1.0 );
	vec3 c; float p, e; vec4 h = texture2D( tY, vUv ); BOYA
	gl_FragColor = vec4( nn.xy * 0.5 + 0.5, ao, clamp( e, 0.0, 1.0 ) );
}`.replace('BOYA', 'b( vUv, h, c, p, e );').replace('void main()', t.b + '\nvoid main()'), U);
    Gorsel.gec(m2, rNor);
    const m3 = gecisMat(KUTUPHANE + t.b + '\nvoid main() { vec3 c; float p, e; b( vUv, texture2D( tY, vUv ), c, p, e ); gl_FragColor = vec4( clamp( c, 0.0, 1.0 ), clamp( p, 0.04, 1.0 ) ); }', U);
    Gorsel.gec(m3, rRenk);
    ren.setRenderTarget(eskiH);
    [m1, m2, m3].forEach(m => m.dispose()); yuk.dispose();
  }
  function yenile() { depo.forEach((s, ad) => boya(ad, s)); gurultuKur(); }
  // Büyük leke gürültüsü (bütün duvarlar ve zemin kullanır)
  function gurultuKur() {
    const n = 256, r = new T.WebGLRenderTarget(n, n, { depthBuffer: false, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true });
    const m = gecisMat(KUTUPHANE + 'void main() { gl_FragColor = vec4( fbm( vUv, vec2( 4.0 ), 6, 1.0 ), fbm( vUv, vec2( 6.0 ), 5, 20.0 ), fbm( vUv, vec2( 12.0 ), 4, 40.0 ), sirt( vUv, vec2( 5.0 ), 5, 60.0 ) ); }', { tY: { value: null }, zPx: { value: new T.Vector2(1 / n, 1 / n) }, zGuc: { value: 1 }, zAO: { value: 0 } });
    Gorsel.gec(m, r); Gorsel.ren.setRenderTarget(null); m.dispose();
    Gorsel.ORTAK.zGurultu.value = r.texture;
  }

  // ================= Malzeme =================
  // o: { renk, metal, puruz, normal, olcek (dokuyu büyüt), kir (duvar kiri), pas, gecir (ışık geçirgenliği), ruzgar, cift, toz }
  const GLSL_ORTAK = /* glsl */`
uniform sampler2D zGurultu; uniform float zPas, zKir, zTozMik; uniform vec3 zToz;
`;
  const GLSL_YUZEY = /* glsl */`
#if defined( ZKIR ) || defined( ZTOZLU )
	vec3 zdp = cameraPosition + ( vec4( - vViewPosition, 0.0 ) * viewMatrix ).xyz;
	vec3 zdn = inverseTransformDirection( normal, viewMatrix );
#endif
#ifdef ZPAS
	{ float zp = smoothstep( 1.0 - zPas, 1.25 - zPas, zEk + 0.12 );
	  vec3 zpr = mix( vec3( 0.20, 0.075, 0.028 ), vec3( 0.42, 0.18, 0.06 ), zPuruz );
	  diffuseColor.rgb = mix( diffuseColor.rgb, zpr, zp ); roughnessFactor = mix( roughnessFactor, 0.93, zp ); metalnessFactor *= 1.0 - zp * 0.92; }
#endif
#ifdef ZMASKE
	metalnessFactor *= zEk;
#endif
#ifdef ZKIR
	{ vec4 zg1 = texture2D( zGurultu, zdp.xz * 0.031 + zdp.y * vec2( 0.021, 0.017 ) ), zg2 = texture2D( zGurultu, zdp.xz * 0.23 + zdp.y * vec2( 0.13, 0.19 ) );
	  diffuseColor.rgb *= mix( 1.0, 0.66 + 0.66 * mix( zg1.r, zg2.g, 0.4 ), zKir );
	  float zdik = 1.0 - abs( zdn.y ), zak = texture2D( zGurultu, vec2( dot( zdp.xz, vec2( 0.83, 0.61 ) ) * 0.42, zdp.y * 0.035 ) ).b;
	  diffuseColor.rgb *= 1.0 - zKir * zdik * 0.45 * smoothstep( 0.48, 0.74, zak );
	  float zus = smoothstep( 0.55, 0.95, zdn.y ) * smoothstep( 0.42, 0.62, zg2.g );
	  diffuseColor.rgb = mix( diffuseColor.rgb, zToz * 0.8, zKir * zus * 0.35 ); }
#endif
#ifdef ZTOZLU
	{ float ztg = texture2D( zGurultu, zdp.xz * 0.9 + zdp.y * vec2( 0.7, 0.4 ) ).g, zt = zTozMik * ( 0.35 + 0.65 * smoothstep( 0.2, 0.9, zdn.y ) ) * smoothstep( 0.42, 0.70, ztg );
	  diffuseColor.rgb = mix( diffuseColor.rgb, zToz, zt * 0.75 ); roughnessFactor = mix( roughnessFactor, 0.95, zt ); metalnessFactor *= 1.0 - zt * 0.75; }
#endif
#ifdef ZEKBOYA
	ZEKBOYA
#endif
`;
  const GLSL_RUZGAR = /* glsl */`
#ifdef ZRUZGAR
	{ vec3 zwp = ( modelMatrix * vec4( 0.0, 0.0, 0.0, 1.0 ) ).xyz; float zf = dot( zwp.xz, vec2( 0.7, 1.3 ) ) + transformed.x * 1.6 + transformed.y * 1.1;
	  float zs = ZRUZGAR * zAgirlik * zRuzgar.z;
	  float zd = sin( zZaman * 2.3 + zf ) * 0.6 + sin( zZaman * 4.1 + zf * 2.1 ) * 0.28 + sin( zZaman * 7.7 + zf * 3.7 + transformed.y * 3.0 ) * 0.12 + 0.35;
	  transformed += normal * zd * zs; }
#endif
`;
  function derle(sh) {
    Gorsel.ortakEkle(sh);
    Object.assign(sh.uniforms, this.userData.u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float zUvO;\n#ifdef ZRUZGAR\nattribute float zAgirlik; uniform float zZaman; uniform vec4 zRuzgar;\n#endif')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\n\tvMapUv *= zUvO;\n#endif\n#ifdef USE_NORMALMAP\n\tvNormalMapUv *= zUvO;\n#endif')
      .replace('#include <begin_vertex>', '#include <begin_vertex>' + GLSL_RUZGAR);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>' + GLSL_ORTAK).replace('#include <lights_physical_fragment>', GLSL_YUZEY + '\n#include <lights_physical_fragment>');
    this.userData.ekDerle?.(sh);
  }
  function mat(ad, o = {}) {
    const d = pisir(ad), M = o.fizik ? T.MeshPhysicalMaterial : T.MeshStandardMaterial;
    const m = new M({ map: d.map, normalMap: d.normalMap, color: o.renk ?? 0xffffff, metalness: o.metal ?? 0, roughness: o.puruz ?? 1, vertexColors: !!o.kose, side: o.cift ? T.DoubleSide : T.FrontSide, ...(o.ek || {}) });
    m.normalScale.setScalar(o.normal ?? 1);
    m.defines = { ...m.defines, ZPAKET: 1 };
    if (o.kir) m.defines.ZKIR = 1;
    if (o.pas !== undefined) m.defines.ZPAS = 1;
    if (o.maske) m.defines.ZMASKE = 1;
    if (o.toz) m.defines.ZTOZLU = 1;
    if (o.gecir) m.defines.ZGECIR = Number(o.gecir).toFixed(2);
    if (o.ruzgar) m.defines.ZRUZGAR = Number(o.ruzgar).toFixed(3);
    if (o.boya) m.defines.ZEKBOYA = o.boya.replace(/\/\/.*$/gm, '').replace(/\s+/g, ' ');                       // ek renk kodu (desen, çizgi…)
    m.userData.u = { zUvO: { value: 1 / (d.olcek * (o.olcek ?? 1)) }, zPas: { value: o.pas ?? 0 }, zKir: { value: o.kir ?? 0 }, zTozMik: { value: o.toz ?? 0 }, ...(o.u || {}) };
    if (o.ekDerle) m.userData.ekDerle = o.ekDerle;
    m.onBeforeCompile = derle;
    if (o.anahtar) m.customProgramCacheKey = () => 'zpaket' + o.anahtar;
    else m.customProgramCacheKey = () => 'zpaket';
    return m;
  }
  // Aynı ayarlı malzemeyi bir kez üret (bütün oyuncular paylaşır)
  const matDepo = new Map();
  function ortakMat(ad, o = {}) {
    const k = ad + JSON.stringify(o, (kk, v) => (typeof v === 'function' ? String(v) : v));
    let m = matDepo.get(k); if (!m) { m = mat(ad, o); m.userData.paylasimli = true; matDepo.set(k, m); }
    return m;
  }

  return { TARIF, pisir, yenile, gurultuKur, mat, ortak: ortakMat, get depo() { return depo; }, get matlar() { return matDepo; }, KUTUPHANE };
})();
