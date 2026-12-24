// =============================================================
// Yol Geçen Hanı - EFEKTLER
// Kıvılcım, toz, duman, alev, su, cam kırığı, boya pulu; yolda yuvarlanan kopmuş parçalar;
// lastik izi, yanık, yağ lekesi; nitro alevi, motor dumanı, patlama, havai fişek.
// Hepsi gerçek ışık alır ve gerçek yola çarpar: yamaçtan yuvarlanan parça vadiye düşer.
// =============================================================

const Efekt = (() => {
  const T = THREE, PI = Math.PI, rs = (a = 1, b = 0) => b + Math.random() * (a - b), rn = a => (Math.random() - 0.5) * 2 * a, { kis } = Dunya, SU = Dunya.SU_Y;
  let ek = null, ana = null, hazir = false, gece = false, D = null, cevre = 'vadi', kare = 0, saat = 0; const kamP = new T.Vector3();
  const O = () => Gorsel.ORTAK;

  // ================= 0) Zemin: yol varsa yol, yoksa arazi ya da göl =================
  function yer(x, y, z) { if (!D) return -999; const s = Dunya.zemin(D, x, z, y + 0.25, 0.1); return s ? s.h : Math.max(SU, Dunya.yerY(D, x, z)); }
  const _yz = { h: 0, nx: 0, ny: 1, nz: 0, yol: false, su: false };
  function yerTam(x, y, z) {
    const o = _yz; o.nx = o.nz = 0; o.ny = 1; o.yol = o.su = false; if (!D) { o.h = -999; return o; }
    const s = Dunya.zemin(D, x, z, y + 0.25, 0.05); if (s) { o.h = s.h; o.nx = s.nx; o.ny = s.ny; o.nz = s.nz; o.yol = true; return o; }
    const h = Dunya.yerY(D, x, z); if (h < SU) { o.h = SU; o.su = true; return o; } const e = 0.8, dx = (Dunya.yerY(D, x + e, z) - h) / e, dz = (Dunya.yerY(D, x, z + e) - h) / e, l = Math.hypot(dx, 1, dz); o.h = h; o.nx = -dx / l; o.ny = 1 / l; o.nz = -dz / l; return o;
  }

  // ================= 1) Uçuşan tanecikler =================
  const EN = 3000; let say = 0;
  const X = new Float32Array(EN * 3), V = new Float32Array(EN * 3), C = new Float32Array(EN * 4), B = new Float32Array(EN * 4), Y = new Float32Array(EN * 4), F = new Float32Array(EN * 4), G = new Float32Array(EN);
  // B: boy ilk, son · dönüş, dönüş hızı   Y: yaş, ömür, tür, tohum   F: hava direnci, yerçekimi, uzama, rüzgâr   G: altındaki yerin yüksekliği
  const TUR = { toz: 0, duman: 1, alev: 2, kivilcim: 3, damla: 4, parilti: 5, yaprak: 6, pul: 7 };
  let dP, dR, dT, dV, geo, mat, ag;
  const ISIKN = 4, ISIK4 = { value: Array.from({ length: ISIKN }, () => new T.Vector4(0, -99, 0, 1)) }, ISIKR = { value: Array.from({ length: ISIKN }, () => new T.Vector3()) };
  const U = { zGunesD: { value: new T.Vector3() }, zGunesR: { value: new T.Color() }, zCevreR: { value: new T.Color(0.3, 0.33, 0.38) }, tGolge: { value: null }, zGolgeM: { value: new T.Matrix4() }, zGolgeVar: { value: 0 }, zAlevG: { value: 1 }, zIsikP: ISIK4, zIsikR: ISIKR, zSisE: { value: 0.004 } };

  const ISIKKOD = /* glsl */`
uniform vec3 zGunesD, zGunesR, zCevreR; uniform sampler2D tGolge; uniform mat4 zGolgeM; uniform float zGolgeVar; uniform vec4 zIsikP[ 4 ]; uniform vec3 zIsikR[ 4 ];
uniform int zFarN; uniform vec4 zFarP[ 6 ]; uniform vec3 zFarD[ 6 ]; uniform vec3 zFarRenk; uniform float zZaman, zSisE;
#include <packing>
float gunesVar( vec3 w ) { if ( zGolgeVar < 0.5 ) return 1.0; vec3 s = ( zGolgeM * vec4( w, 1.0 ) ).xyz; if ( s.x < 0.0 || s.x > 1.0 || s.y < 0.0 || s.y > 1.0 || s.z > 1.0 ) return 1.0; return step( s.z - 0.003, unpackRGBAToDepth( texture2D( tGolge, s.xy ) ) ); }
vec3 yakinIsik( vec3 w ) {
	vec3 t = vec3( 0.0 );
	for ( int i = 0; i < 4; i ++ ) { vec3 d = zIsikP[ i ].xyz - w; float m = max( zIsikP[ i ].w, 0.1 ), k = clamp( 1.0 - dot( d, d ) / ( m * m ), 0.0, 1.0 ); t += zIsikR[ i ] * k * k / ( dot( d, d ) + 0.8 ); }
	for ( int i = 0; i < 6; i ++ ) { if ( i >= zFarN ) break; vec3 d = w - zFarP[ i ].xyz; float m = length( d ), c = dot( d / max( m, 0.01 ), zFarD[ i ] ); t += zFarRenk * zFarP[ i ].w * smoothstep( 0.88, 0.985, c ) / ( m * m * 0.05 + 7.0 ) * 1.6; }
	return t * 0.32;
}`;
  const YUMUSAK = /* glsl */`
uniform sampler2D tDerin; uniform mat4 zTersProj; uniform vec2 zEkran; uniform float zYumusak;
float yumusat( float derin, float kalin ) { if ( zYumusak < 0.5 ) return 1.0; vec2 u = gl_FragCoord.xy / zEkran; vec4 p = zTersProj * vec4( u * 2.0 - 1.0, texture2D( tDerin, u ).r * 2.0 - 1.0, 1.0 ); return clamp( ( - p.z / p.w - derin ) / kalin, 0.0, 1.0 ); }
vec3 alevRenk( float t ) { return vec3( 1.0, 0.30 + 0.42 * t, 0.035 + 0.42 * t * t * t ) * ( 0.35 + 7.5 * t * t ); }`;
  const SON = '\n\t#include <tonemapping_fragment>\n\t#include <colorspace_fragment>\n';
  const derinU = () => ({ tDerin: Gorsel.KARE.derin, zTersProj: Gorsel.KARE.tersProj, zEkran: Gorsel.KARE.ekran, zYumusak: Gorsel.KARE.yumusak });
  const ortakU = () => { const o = O(); return { zGurultu: o.zGurultu, zZaman: o.zZaman, zRuzgar: o.zRuzgar, zFarN: o.zFarN, zFarP: o.zFarP, zFarD: o.zFarD, zFarRenk: o.zFarRenk }; };
  const KARISIM = { transparent: true, depthWrite: false, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, side: T.DoubleSide };

  function tanecikKur() {
    geo = new T.InstancedBufferGeometry(); const q = new T.PlaneGeometry(1, 1); geo.index = q.index; geo.setAttribute('position', q.attributes.position);
    const yeni = n => { const a = new T.InstancedBufferAttribute(new Float32Array(EN * n), n); a.setUsage(T.DynamicDrawUsage); return a; };
    geo.setAttribute('iP', dP = yeni(4)); geo.setAttribute('iR', dR = yeni(4)); geo.setAttribute('iT', dT = yeni(4)); geo.setAttribute('iV', dV = yeni(4)); geo.instanceCount = 0;
    mat = new T.ShaderMaterial({ ...KARISIM, uniforms: { ...ortakU(), ...derinU(), ...U },
      vertexShader: ISIKKOD + /* glsl */`
attribute vec4 iP, iR, iT, iV; varying vec2 vK; varying vec4 vRenk; varying vec4 vT; varying float vDerin, vBoy, vSis; varying vec3 vG, vA, vGY;
void main() {
	vec3 w = iP.xyz; vec4 mv = viewMatrix * vec4( w, 1.0 ); vec2 k = position.xy; vK = k * 2.0; vT = iT; vRenk = iR; vBoy = iP.w;
	if ( iV.w > 0.0 ) {      // hızına doğru uzayan (kıvılcım, damla)
		vec3 vv = ( viewMatrix * vec4( iV.xyz, 0.0 ) ).xyz; float L = length( vv.xy ); vec2 d = L > 1e-4 ? vv.xy / L : vec2( 0.0, 1.0 ); float en = max( iP.w, - mv.z * 0.0011 );
		mv.xy += d * k.y * ( en + L * iV.w ) + vec2( d.y, - d.x ) * k.x * en;
	} else { float s = sin( iT.x ), c = cos( iT.x ); vec2 kk = k; if ( iT.y > 5.5 ) kk.x *= cos( iT.x * 2.3 + iT.w * 40.0 ) * 0.85 + 0.15 * sign( cos( iT.x * 2.3 + iT.w * 40.0 ) ); mv.xy += vec2( c * kk.x - s * kk.y, s * kk.x + c * kk.y ) * iP.w; }
	vDerin = - mv.z; gl_Position = projectionMatrix * mv; vSis = exp( - max( vDerin - 12.0, 0.0 ) * zSisE );
	vec3 bak = normalize( w - cameraPosition ); float on = max( dot( bak, zGunesD ), 0.0 );
	vG = zGunesR * gunesVar( w ) * 0.32; vGY = ( viewMatrix * vec4( zGunesD, 0.0 ) ).xyz; vG *= 1.0 + 2.2 * on * on * on * on; vA = yakinIsik( w ); vA = zCevreR + ( iT.y > 0.5 && iT.y < 1.5 ? vA * 0.42 / ( 1.0 + 0.5 * dot( vA, vec3( 0.333 ) ) ) : vA );
}`,
      fragmentShader: YUMUSAK + /* glsl */`
uniform sampler2D zGurultu; uniform float zAlevG; varying vec2 vK; varying vec4 vRenk; varying vec4 vT; varying float vDerin, vBoy, vSis; varying vec3 vG, vA, vGY;
void main() {
	float r = length( vK ), tur = vT.y, yas = vT.z; vec4 c = vec4( 0.0 );
	if ( tur < 2.5 ) {
		if ( r > 1.0 ) discard;
		vec2 nu = vK * 0.15 + vec2( vT.w, fract( vT.w * 7.31 ) );
		vec4 a = texture2D( zGurultu, nu + vec2( 0.0, yas * 0.05 ) ), b = texture2D( zGurultu, nu * 2.7 - vec2( yas * 0.08, 0.3 ) );
		float n = a.r * 0.62 + b.g * 0.38, ken = 1.0 - smoothstep( 0.15, 1.0, r );
		if ( tur < 1.5 ) {
			float d = smoothstep( 0.05, tur < 0.5 ? 0.95 : 0.70, ken * ( 0.35 + n * 1.35 ) - yas * 0.16 );
			if ( tur > 0.5 ) { float ky = texture2D( zGurultu, nu * 5.3 + vec2( yas * 0.06, 0.61 ) ).r; d *= smoothstep( 0.16, 0.58, n * 0.72 + ky * 0.42 + ken * 0.42 - yas * 0.22 ); }
			vec3 nn = normalize( vec3( vK * 0.85 + ( vec2( a.g, b.r ) - 0.5 ) * 2.2, sqrt( max( 0.0, 1.0 - r * r ) ) + 0.2 ) );
			float g = clamp( ( dot( nn, vGY ) + 0.55 ) / 1.55, 0.0, 1.0 );
			float al = d * vRenk.a * yumusat( vDerin, max( 0.05, vBoy * 0.45 ) ) * smoothstep( 0.5, 2.2, vDerin );
			c = vec4( vRenk.rgb * ( vG * g + vA * ( 0.80 + 0.35 * nn.y ) ) * al, al );
		} else {
			vec4 y1 = texture2D( zGurultu, nu * 1.9 + vec2( vT.w * 3.1, - yas * 0.10 ) ), y2 = texture2D( zGurultu, nu * 4.6 - vec2( 0.17, yas * 0.16 ) );
			float rr = r + ( y1.r - 0.5 ) * 1.15 + ( y2.g - 0.5 ) * 0.55; float d = ( 1.0 - smoothstep( 0.05, 0.92, rr ) ) * smoothstep( 1.0, 0.80, r );
			d = clamp( d * ( 0.55 + 0.9 * y2.b ) * ( 1.18 - yas * 0.75 ) - yas * 0.30, 0.0, 1.0 ); float al = smoothstep( 0.02, 0.42, d ) * yumusat( vDerin, max( 0.05, vBoy * 0.35 ) );
			vec3 e = alevRenk( clamp( d * ( 0.98 - yas * 0.50 ), 0.0, 0.92 ) ) * vRenk.rgb * zAlevG * vRenk.a * ( 1.0 - yas * yas );
			c = vec4( e * al, al * ( 0.22 + 0.35 * yas ) );
		}
	} else if ( tur < 3.5 ) {
		float x = 1.0 - abs( vK.x ), y = 1.0 - abs( vK.y ); float s = x * x * smoothstep( 0.0, 0.7, y ) * yumusat( vDerin, 0.03 );
		c = vec4( vRenk.rgb * vRenk.a * s * ( 1.0 - yas * yas ) * zAlevG, 0.0 );
	} else if ( tur < 4.5 ) {
		float d = 1.0 - smoothstep( 0.70, 1.0, r ); if ( d <= 0.0 ) discard; vec3 nn = vec3( vK, sqrt( max( 0.0, 1.0 - r * r ) ) );
		float al = d * vRenk.a * yumusat( vDerin, 0.02 ), par = pow( max( dot( normalize( vGY + vec3( 0.0, 0.0, 1.0 ) ), nn ), 0.0 ), 60.0 );
		c = vec4( vRenk.rgb * ( vG * ( 0.35 + 0.65 * max( dot( nn, vGY ), 0.0 ) ) + vA * ( 0.7 + 0.5 * nn.y ) ) * al + ( vG * 7.0 * par + vA * 0.55 * pow( r, 4.0 ) ) * al, al );
	} else if ( tur < 5.5 ) {
		float ku = max( 0.0, 1.0 - r * r ), s = exp( - r * r * 4.2 ) * ku * ku; c = vec4( vRenk.rgb * vRenk.a * max( s, 0.0 ) * sin( 3.14159265 * clamp( yas, 0.0, 1.0 ) ) * yumusat( vDerin, max( 0.05, vBoy * 0.5 ) ), 0.0 );
	} else {
		vec2 q = vK; float d, pr = 0.0;
		if ( tur < 6.5 ) { q.y += 0.22 * q.x * q.x; d = 1.0 - smoothstep( 0.80, 0.90, length( vec2( q.x * ( 1.10 + 0.45 * q.y ), q.y * 1.02 ) ) ); }
		else { d = step( abs( q.x ), 0.92 ) * step( abs( q.y ), 0.55 + 0.35 * vT.w ); pr = pow( abs( sin( vT.x * 2.3 + vT.w * 40.0 ) ), 24.0 ); }
		if ( d <= 0.02 ) discard; float al = d * vRenk.a * yumusat( vDerin, 0.02 ) * smoothstep( 1.2, 3.4, vDerin ); vec3 g = vRenk.rgb * ( 0.80 + 0.28 * q.y );
		c = vec4( ( g * ( vG * ( 0.55 + 0.45 * abs( vGY.z ) ) + vA ) + vG * pr * 0.9 ) * al, al );
	}
	gl_FragColor = c * vSis;` + SON + '}' });
    const m = new T.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = 10; ek.add(m); ag = m;
  }

  // Bir tanecik ekle
  function ekle(tur, x, y, z, vx, vy, vz, o) {
    let i = say; if (say >= EN) i = Math.random() * EN | 0; else say++;
    const a = i * 3, b = i * 4, r = o.renk; X[a] = x; X[a + 1] = y; X[a + 2] = z; V[a] = vx; V[a + 1] = vy; V[a + 2] = vz;
    C[b] = r[0]; C[b + 1] = r[1]; C[b + 2] = r[2]; C[b + 3] = o.a ?? 1; B[b] = o.b0; B[b + 1] = o.b1 ?? o.b0; B[b + 2] = o.don ?? rs(6.28); B[b + 3] = o.dh ?? rn(0.7);
    Y[b] = 0; Y[b + 1] = o.omur; Y[b + 2] = tur; Y[b + 3] = Math.random(); F[b] = o.dir ?? 1.5; F[b + 1] = o.g ?? 0; F[b + 2] = o.uz ?? 0; F[b + 3] = o.ruz ?? 0;
    G[i] = o.yer ?? (tur === 3 || tur === 4 || tur > 5 ? yer(x, y + 0.3, z) : -999);
  }
  function tasi(a, b) { if (a === b) return; X.copyWithin(a * 3, b * 3, b * 3 + 3); V.copyWithin(a * 3, b * 3, b * 3 + 3); for (const L of [C, B, Y, F]) L.copyWithin(a * 4, b * 4, b * 4 + 4); G[a] = G[b]; }
  const kova = new Uint16Array(130), sirala = new Uint16Array(EN), anahtar = new Uint8Array(EN);
  function tanecikGuncelle(dt, kam) {
    const rz = O().zRuzgar.value, zz = O().zZaman.value;
    for (let i = 0; i < say; i++) {
      const b = i * 4, a = i * 3; Y[b] += dt; if (Y[b] >= Y[b + 1]) { say--; tasi(i, say); i--; continue; }
      const tur = Y[b + 2], k = Math.exp(-F[b] * dt), g = F[b + 1], w = F[b + 3];
      V[a] *= k; V[a + 1] = V[a + 1] * k - 9.81 * g * dt; V[a + 2] *= k;
      if (w) { const t = 1 - k; V[a] += rz.x * rz.z * w * t * 1.2; V[a + 2] += rz.y * rz.z * w * t * 1.2; }
      if (tur >= 6) { V[a] += Math.sin(zz * 3 + i) * dt * 1.6; V[a + 2] += Math.cos(zz * 2.6 + i * 1.7) * dt * 1.6; }
      X[a] += V[a] * dt; X[a + 1] += V[a + 1] * dt; X[a + 2] += V[a + 2] * dt; B[b + 2] += B[b + 3] * dt;
      if (tur === 3 || tur === 4 || tur >= 6) {
        if (((i + kare) & 7) === 0) G[i] = yer(X[a], X[a + 1] + 0.35, X[a + 2]); const y0 = G[i] + 0.018;
        if (X[a + 1] < y0) {
          if (tur === 3) { X[a + 1] = y0; if (V[a + 1] < -0.6) { V[a + 1] *= -0.44; V[a] *= 0.76; V[a + 2] *= 0.76; } else V[a + 1] = 0; }
          else if (tur === 4) { say--; tasi(i, say); i--; continue; }
          else { X[a + 1] = y0 + 0.004 * (i % 3); V[a] = V[a + 1] = V[a + 2] = 0; B[b + 3] = 0; F[b + 1] = 0; F[b + 3] = 0; }
        }
      }
    }
    // uzaktan yakına sırala
    const m = kam.matrixWorldInverse.elements; kova.fill(0);
    for (let i = 0; i < say; i++) { const a = i * 3, z = -(m[2] * X[a] + m[6] * X[a + 1] + m[10] * X[a + 2] + m[14]), k = z <= 0 ? 127 : Math.max(0, 127 - Math.min(127, Math.log2(1 + z) * 16) | 0); anahtar[i] = k; kova[k + 1]++; }
    for (let k = 1; k < 130; k++) kova[k] += kova[k - 1]; for (let i = 0; i < say; i++) sirala[kova[anahtar[i]]++] = i;
    const P1 = dP.array, R1 = dR.array, T1 = dT.array, V1 = dV.array;
    for (let j = 0; j < say; j++) {
      const i = sirala[j], a = i * 3, b = i * 4, q = j * 4, t = Y[b] / Y[b + 1], tur = Y[b + 2];
      P1[q] = X[a]; P1[q + 1] = X[a + 1]; P1[q + 2] = X[a + 2]; P1[q + 3] = B[b] + (B[b + 1] - B[b]) * (tur < 2 ? Math.sqrt(t) : t);
      const s = tur < 2 ? Math.min(1, t * 9) * (1 - t) * (1 - t * 0.35) : tur === 2 ? Math.min(1, t * 8) : tur >= 6 ? Math.min(1, (1 - t) * 6) : tur === 4 ? Math.min(1, (1 - t) * 4) : 1;
      R1[q] = C[b]; R1[q + 1] = C[b + 1]; R1[q + 2] = C[b + 2]; R1[q + 3] = C[b + 3] * s; T1[q] = B[b + 2]; T1[q + 1] = tur; T1[q + 2] = t; T1[q + 3] = Y[b + 3];
      V1[q] = V[a]; V1[q + 1] = V[a + 1]; V1[q + 2] = V[a + 2]; V1[q + 3] = F[b + 2];
    }
    geo.instanceCount = say; for (const d of [dP, dR, dT, dV]) { d.clearUpdateRanges(); d.addUpdateRange(0, say * 4); d.needsUpdate = true; } ag.visible = say > 0;
  }

  // ================= 2) Küçük kırıntılar: taş, sac, plastik, cam =================
  const _m = new T.Matrix4(), _q = new T.Quaternion(), _p = new T.Vector3(), _s = new T.Vector3(), _e = new T.Euler(), _c = new T.Color(), _n = new T.Vector3(), _v = new T.Vector3(), _w = new T.Vector3(), _r = new T.Vector3();
  const KTUR = {};
  function kirintiKur() {
    const tas = new T.IcosahedronGeometry(1, 0), p = tas.attributes.position, h = new Map(); for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(3)).join(); if (!h.has(k)) h.set(k, 0.62 + Math.random() * 0.55); const f = h.get(k); p.setXYZ(i, p.getX(i) * f, p.getY(i) * f * 0.8, p.getZ(i) * f); } tas.computeVertexNormals();
    const cam = Sekil.uzat([[-1, -0.7], [0.9, -0.9], [0.5, 0.8], [-0.4, 1]], 0.16, 0), sac = Sekil.uzat([[-1, -0.8], [0.3, -1], [1, -0.2], [0.7, 0.9], [-0.6, 0.7]], 0.10, 0);
    const kur = (ad, n, g, m) => { const me = new T.InstancedMesh(g, m, n); me.castShadow = ad !== 'cam'; me.receiveShadow = true; me.frustumCulled = false; me.instanceMatrix.setUsage(T.DynamicDrawUsage); me.setColorAt(0, _c.setRGB(1, 1, 1)); me.instanceColor.setUsage(T.DynamicDrawUsage); _m.makeScale(0, 0, 0); for (let i = 0; i < n; i++) me.setMatrixAt(i, _m); me.visible = false; ana.add(me); KTUR[ad] = { me, n, son: 0, K: new Array(n).fill(null) }; };
    kur('tas', 220, tas, new T.MeshStandardMaterial({ roughness: 0.9 })); kur('sac', 120, sac, new T.MeshStandardMaterial({ roughness: 0.38, metalness: 0.75 }));
    kur('cam', 170, cam, new T.MeshStandardMaterial({ roughness: 0.06, metalness: 0.15, transparent: true, opacity: 0.62, envMapIntensity: 1.8 }));
  }
  // tur: tas | sac | cam
  function parca(x, y, z, o = {}) {
    const k = KTUR[o.tur || 'tas'], n = Math.round((o.sayi || 6) * (0.45 + 0.55 * Gorsel.A.parcacik)), h = o.hiz || 3, r = o.renk || [0.45, 0.38, 0.30]; for (let j = 0; j < n; j++) {
      const a = rs(6.283), u = Math.sqrt(Math.random()) * h, t = rs(1.15, 0.75), b = (o.boy || 0.05) * rs(1.35, 0.45), i = k.son; k.son = (i + 1) % k.n;
      k.K[i] = { x: x + rn(o.yay || 0.1), y: y + rn(o.yay || 0.1), z: z + rn(o.yay || 0.1), vx: Math.cos(a) * u + (o.vx || 0) * rs(1.2, 0.5), vy: rs(1, 0.25) * h * (o.yuk ?? 0.8), vz: Math.sin(a) * u + (o.vz || 0) * rs(1.2, 0.5), q: new T.Quaternion().setFromEuler(_e.set(rs(6), rs(6), rs(6))), w: new T.Vector3(rn(16), rn(16), rn(16)), b, s: o.tur === 'sac' || o.tur === 'cam' ? rs(1.5, 0.7) : rs(1.2, 0.7), t: 0, omur: (o.omur || 9) * rs(1.2, 0.8), yer: false, g: yer(x, y + 0.4, z) };
      k.me.setColorAt(i, _c.setRGB(r[0] * t, r[1] * t, r[2] * t));
    } k.me.instanceColor.needsUpdate = true;
  }
  function kirintiGuncelle(dt) {
    for (const ad in KTUR) { const T1 = KTUR[ad]; let var_ = false;
      for (let i = 0; i < T1.n; i++) {
        const k = T1.K[i]; if (!k) continue; var_ = true; k.t += dt; if (k.t > k.omur) { T1.K[i] = null; T1.me.setMatrixAt(i, _m.makeScale(0, 0, 0)); continue; }
        if (!k.yer) {
          k.vy -= 9.81 * dt; k.x += k.vx * dt; k.y += k.vy * dt; k.z += k.vz * dt; const wl = k.w.length(); if (wl > 0.01) k.q.premultiply(_q.setFromAxisAngle(_p.copy(k.w).multiplyScalar(1 / wl), wl * dt)); if (((i + kare) & 3) === 0) k.g = yer(k.x, k.y + 0.4, k.z); const y0 = k.g + k.b * (ad === 'tas' ? 0.55 : 0.12);
          if (k.y < y0) { k.y = y0; if (k.vy < -0.8) { k.vy *= -0.36; k.vx *= 0.62; k.vz *= 0.62; k.w.multiplyScalar(0.55); } else { k.yer = Math.hypot(k.vx, k.vz) < 0.18; k.vy = 0; const f = Math.exp(-dt * 7); k.vx *= f; k.vz *= f; k.w.multiplyScalar(f); if (k.yer && ad !== 'tas') k.q.setFromEuler(_e.set(PI / 2, 0, k.x * 9)); } }
        }
        const f = Math.min(1, (k.omur - k.t) * 1.5); T1.me.setMatrixAt(i, _m.compose(_p.set(k.x, k.y, k.z), k.q, _s.set(k.b * k.s * f, k.b * f, k.b * f)));
      } T1.me.visible = var_; if (var_) T1.me.instanceMatrix.needsUpdate = true; }
  }

  // ================= 3) Kopan büyük parçalar: tampon, kaput, ayna… gerçek katı cisim =================
  const enkazlar = [];
  // nesne: dünya koordinatında duran Object3D (merkezi kütle merkezinde), boy: [yarı en, yarı yükseklik, yarı derinlik]
  function enkaz(nesne, v, w, boy, o = {}) {
    if (enkazlar.length > 13) { const e = enkazlar.shift(); sokEnkaz(e); } ana.add(nesne); nesne.matrixAutoUpdate = true; const [a, b, c] = boy, k = 3; const e = { n: nesne, v: new T.Vector3(...v), w: new T.Vector3(...w), boy, I: new T.Vector3(k / (b * b + c * c), k / (a * a + c * c), k / (a * a + b * b)), t: 0, omur: o.omur || 16, dur: 0, yer: false, ses: o.ses, sur: 0, h0: 0 }; enkazlar.push(e); return e;
  }
  function sokEnkaz(e) { e.n.removeFromParent(); if (e.bit) { e.bit(); return; } e.n.traverse(x => { if (x.isMesh && x.userData.ozel) x.geometry.dispose(); }); }
  const _qi = new T.Quaternion(), _j = new T.Vector3(), _t = new T.Vector3(), _g = new T.Vector3();
  const tersI = (e, v) => { v.applyQuaternion(_qi).multiply(e.I).applyQuaternion(e.n.quaternion); return v; };
  function enkazAdim(e, dt) {
    const p = e.n.position, q = e.n.quaternion, v = e.v, w = e.w; v.y -= 9.81 * dt; const s = v.length(); v.multiplyScalar(1 - Math.min(0.5, s * 0.006 * dt * 3)); p.addScaledVector(v, dt); const wl = w.length(); if (wl > 18) w.multiplyScalar(18 / wl); if (wl > 1e-3) q.premultiply(_q.setFromAxisAngle(_n.copy(w).multiplyScalar(1 / wl), wl * dt)).normalize(); _qi.copy(q).invert(); let deg = 0;
    for (let i = 0; i < 8; i++) {
      _r.set(i & 1 ? e.boy[0] : -e.boy[0], i & 2 ? e.boy[1] : -e.boy[1], i & 4 ? e.boy[2] : -e.boy[2]).applyQuaternion(q); const g = yerTam(p.x + _r.x, p.y + _r.y + 0.35, p.z + _r.z), pen = g.h - (p.y + _r.y); if (pen <= 0) continue; if (pen > 1.6) continue; deg++;
      if (g.su) { if (!e.su) { e.su = true; suSicra(p.x, SU, p.z, 0.45); } v.multiplyScalar(0.9); e.batt = true; continue; }
      _n.set(g.nx, g.ny, g.nz); _v.copy(w).cross(_r).add(v); const vn = _v.dot(_n);
      if (vn < 0) {
        const kn = 1 + _n.dot(tersI(e, _j.copy(_r).cross(_n)).cross(_r)), jn = -(1 + (vn < -1.2 ? 0.30 : 0)) * vn / kn; v.addScaledVector(_n, jn); _j.copy(_r).cross(_n).multiplyScalar(jn); w.add(tersI(e, _j));
        _t.copy(_v).addScaledVector(_n, -vn); const vt = _t.length(); if (vt > 1e-3) { _t.multiplyScalar(1 / vt); const kt = 1 + _t.dot(tersI(e, _j.copy(_r).cross(_t)).cross(_r)), jt = -Math.min(0.42 * jn, vt / kt); v.addScaledVector(_t, jt); _j.copy(_r).cross(_t).multiplyScalar(jt); w.add(tersI(e, _j)); }
        if (vn < -2.2 && saat - (e.sonSes || 0) > 0.12) { e.sonSes = saat; e.ses?.(Math.min(1, -vn / 9), p); kivilcim(p.x + _r.x, g.h + 0.03, p.z + _r.z, 5, { hiz: 2.5, vx: v.x * 0.4, vz: v.z * 0.4 }); }
        else if (vt > 3 && Math.random() < dt * 26) ekle(3, p.x + _r.x, g.h + 0.03, p.z + _r.z, v.x * 0.5 + rn(0.8), rs(1.6, 0.4), v.z * 0.5 + rn(0.8), { renk: [14, 6.5, 1.7], b0: 0.013, omur: rs(0.5, 0.2), g: 0.8, dir: 1.2, uz: 0.02, yer: g.h });
      }
      p.addScaledVector(_n, pen * 0.35);
    }
    if (deg) { w.multiplyScalar(1 - 1.6 * dt); if (v.lengthSq() < 0.05 && w.lengthSq() < 0.12) e.dur += dt; else e.dur = 0; } else e.dur = 0;
  }
  function enkazGuncelle(dt, arabalar) {
    for (let i = enkazlar.length - 1; i >= 0; i--) {
      const e = enkazlar[i]; e.t += dt; if (e.t > e.omur || e.n.position.y < SU - 3) { sokEnkaz(e); enkazlar.splice(i, 1); continue; }
      if (e.batt) { e.n.position.y -= dt * 0.8; continue; }
      if (arabalar) for (const a of arabalar) { const dx = e.n.position.x - a.x, dz = e.n.position.z - a.z, dy = e.n.position.y - a.y; if (e.t < 0.5 || Math.abs(dy) > 1.6 || dx * dx + dz * dz > 7) continue; const c = Math.cos(a.a), s = Math.sin(a.a), lx = dx * c + dz * s, lz = -dx * s + dz * c; if (Math.abs(lx) < 2.15 + e.boy[0] * 0.5 && Math.abs(lz) < 1.0 + e.boy[2] * 0.5) { const hz = Math.hypot(a.vx, a.vz); if (hz > 1.2 && (e.v.x * a.vx + e.v.z * a.vz) / hz < hz * 0.9) { e.dur = 0; e.v.set(a.vx * 1.08 - s * Math.sign(lz) * hz * 0.18, 1 + hz * 0.16, a.vz * 1.08 + c * Math.sign(lz) * hz * 0.18); e.w.set(rn(9), rn(9), rn(9)); e.ses?.(Math.min(1, hz / 16), e.n.position); kivilcim(e.n.position.x, e.n.position.y + 0.1, e.n.position.z, 8, { hiz: 3, vx: a.vx * 0.5, vz: a.vz * 0.5 }); } } }
      if (e.dur < 0.5) { const n = Math.min(6, Math.ceil(dt * 120)); for (let j = 0; j < n; j++) enkazAdim(e, dt / n); }
      const f = Math.min(1, (e.omur - e.t) * 1.2); if (f < 1) e.n.scale.setScalar(Math.max(0.01, f));
    }
  }

  // ================= 4) Ateşler: nitro alevi, yanan motor =================
  const AN = 96, ates = new Set(); let aGeo, aA, aB, aC, aMesh;
  function atesKur() {
    aGeo = new T.InstancedBufferGeometry(); const q = new T.PlaneGeometry(1, 1, 1, 1); q.translate(0, 0.5, 0); aGeo.index = q.index; aGeo.setAttribute('position', q.attributes.position); aGeo.setAttribute('uv', q.attributes.uv);
    aGeo.setAttribute('iA', aA = new T.InstancedBufferAttribute(new Float32Array(AN * 4), 4)); aGeo.setAttribute('iB', aB = new T.InstancedBufferAttribute(new Float32Array(AN * 4), 4)); aGeo.setAttribute('iC', aC = new T.InstancedBufferAttribute(new Float32Array(AN * 4), 4)); for (const q of [aA, aB, aC]) q.setUsage(T.DynamicDrawUsage); aGeo.instanceCount = 0;
    const m = new T.ShaderMaterial({ ...KARISIM, uniforms: { ...ortakU(), ...derinU(), zAlevG: U.zAlevG }, vertexShader: /* glsl */`
attribute vec4 iA, iB, iC; varying vec2 vU; varying float vDerin, vToh, vGuc, vEn, vAk, vBk, vTb, vBakis; uniform vec4 zRuzgar; uniform float zZaman;
void main() { vU = vec2( uv.x * 2.0 - 1.0, uv.y ); vToh = iB.z; vGuc = iB.y; vTb = iB.w; vEn = iB.x / iA.w; vBakis = 0.0;
	vec3 w = iA.xyz, bak = cameraPosition - w; float yat = length( bak.xz ); vec3 sag = normalize( vec3( bak.z, 0.0, - bak.x ) + vec3( 1e-5, 0.0, 0.0 ) );
	vec3 yuk = normalize( vec3( - bak.x * bak.y / max( yat, 0.3 ), yat, - bak.z * bak.y / max( yat, 0.3 ) ) ); yuk = normalize( mix( vec3( 0.0, 1.0, 0.0 ), yuk, 0.45 ) );
	float h = position.y; vAk = 1.0; vBk = pow( max( iA.w / 0.62, 1.0 ), 0.34 );
	if ( iC.w > 0.5 ) { vec3 bn = normalize( bak ), yn = cross( iC.xyz, bn ); vBakis = abs( dot( bn, iC.xyz ) ); w += normalize( yn + vec3( 1e-5 ) ) * position.x * iB.x + iC.xyz * h * iA.w; vAk = iC.w; }      // bir yöne savrulan alev
	else w += sag * position.x * iB.x + yuk * h * iA.w + vec3( zRuzgar.x, 0.0, zRuzgar.y ) * zRuzgar.z * h * h * iA.w * 0.16;
	vec4 mv = viewMatrix * vec4( w, 1.0 ); vDerin = - mv.z; gl_Position = projectionMatrix * mv; }`, fragmentShader: YUMUSAK + /* glsl */`
uniform sampler2D zGurultu; uniform float zZaman, zAlevG; varying vec2 vU; varying float vDerin, vToh, vGuc, vEn, vAk, vBk, vTb, vBakis;
void main() {
	float mv = step( 1.5, vTb ), tb = vTb - 2.0 * mv; float y = vU.y, t = zZaman * vAk * sqrt( vBk ) * 1.05, e = max( vEn, 0.25 ) * sqrt( vBk ), yb = y * vBk;
	float n1 = texture2D( zGurultu, vec2( vU.x * 0.11 * e + vToh, yb * 0.17 - t * 0.34 ) ).r - 0.5, n2 = texture2D( zGurultu, vec2( vU.x * 0.23 * e - vToh * 1.7, yb * 0.36 - t * 0.72 ) ).g - 0.5, n3 = texture2D( zGurultu, vec2( vU.x * 0.5 * e + vToh * 2.3, yb * 0.8 - t * 1.45 ) ).b - 0.5;
	float al = yumusat( vDerin, 0.14 ); vec4 cik;
	if ( mv > 0.5 ) {      // nitro: dar mavi koni, içinde şok baklavaları, ucu turuncu
		float ww = mix( 0.80, 0.10, y ) * smoothstep( -0.02, 0.10, y ), x = abs( vU.x + ( n2 * 0.9 + n3 * 0.5 ) * y ), g = 1.0 - smoothstep( ww * 0.05, ww, x ), ic = 1.0 - smoothstep( 0.0, ww * 0.42, x ), uc = 1.0 - smoothstep( 0.45, 1.0, y - ( n1 + n2 ) * 0.7 );
		float bk = 0.70 + 0.55 * cos( y * 24.0 ) * ( 1.0 - y ); vec3 c = mix( vec3( 0.10, 0.32, 1.0 ) * 5.0, mix( vec3( 0.42, 0.20, 1.0 ) * 2.6, vec3( 1.0, 0.36, 0.08 ) * 3.0, smoothstep( 0.40, 0.75, y ) ), smoothstep( 0.05, 0.45, y ) ) * g + vec3( 0.75, 0.88, 1.0 ) * 10.0 * ic * bk * ( 1.0 - smoothstep( 0.30, 0.72, y ) );
		float yk = smoothstep( 1.0, 0.80, vBakis ) * 0.9 + 0.1; cik = vec4( c * uc * al * vGuc * zAlevG * yk, g * uc * al * 0.12 );
	} else {
		float x = vU.x + ( n1 * 2.3 + n2 * 1.1 ) * smoothstep( 0.02, 0.7, y );
		float w = mix( ( 0.62 * pow( 1.0 - y, 0.75 ) + 0.10 ) * smoothstep( -0.10, 0.16, y ), 0.94 * pow( 1.0 - y, 0.8 ) + 0.05, tb );
		float g = 1.0 - smoothstep( w * 0.15, w, abs( x ) );
		float ham = g * ( 1.0 - smoothstep( 0.42, 1.0, y - ( n1 + n2 ) * 1.1 ) ) + ( n2 * 0.9 + n3 * 0.8 ) * g * ( 0.35 + y ) * ( 0.85 + 0.25 * vBk );
		float d = smoothstep( 0.06, 0.78, ham ) * smoothstep( 0.0, 0.05, y ) * smoothstep( 1.0, 0.93, abs( vU.x ) );
		float si = clamp( ( ham * 0.80 + n3 * 0.75 + n2 * 0.35 ) * ( 1.12 - y * 0.62 ), 0.0, 1.0 );
		vec3 c = alevRenk( si * mix( 1.0, 0.86, clamp( vBk - 1.0, 0.0, 1.0 ) ) ) * d; c += vec3( 0.10, 0.22, 0.9 ) * g * smoothstep( 0.16, 0.02, y ) * 0.35;
		cik = vec4( c * al * vGuc * zAlevG, d * al * mix( 0.42, 0.80, tb ) );
	}
	gl_FragColor = cik;` + SON + '}' });
    aMesh = new T.Mesh(aGeo, m); aMesh.frustumCulled = false; aMesh.renderOrder = 12; ek.add(aMesh);
  }
  // Sürekli yanan ateş: {x,y,z,en,boy,guc, yon, duman (0..1), mavi}
  function atesYak(o) { const a = { en: 0.3, boy: 0.5, guc: 1, duman: 0, t: Math.random() * 9, tohum: Math.random() * 5, ...o }; ates.add(a); return a; }
  function atesSondur(a) { ates.delete(a); }
  function atesGuncelle(dt) {
    let n = 0; const A1 = aA.array, B1 = aB.array, C1 = aC.array;
    ates.forEach(a => { a.t += dt; if (a.gor === false || n >= AN) return; const q = n++ * 4, yn = a.yon; A1[q] = a.x; A1[q + 1] = a.y; A1[q + 2] = a.z; A1[q + 3] = a.boy; B1[q] = a.en; B1[q + 1] = a.guc; B1[q + 2] = a.tohum; B1[q + 3] = (a.taban || 0) + (a.mavi ? 2 : 0); if (yn) { C1[q] = yn.x; C1[q + 1] = yn.y; C1[q + 2] = yn.z; C1[q + 3] = a.mavi ? 4 : 2.4; } else C1[q + 3] = 0;
      if (a.duman && Math.random() < dt * 9 * a.duman * Gorsel.A.parcacik) ekle(1, a.x + rn(a.en * 0.2), a.y + a.boy * 0.8, a.z + rn(a.en * 0.2), rn(0.2), rs(1.6, 0.9), rn(0.2), { renk: [0.05, 0.045, 0.04], a: 0.42 * a.duman, b0: a.en * 0.7, b1: a.en * 4, omur: rs(3, 1.8), dir: 0.5, g: -0.03, ruz: 0.9 }); });
    aGeo.instanceCount = n; aMesh.visible = n > 0; aA.needsUpdate = aB.needsUpdate = aC.needsUpdate = true;
  }

  // ================= 5) Işık havuzu: ateş ve patlamalar çevreyi aydınlatır =================
  let lamba = []; const surekli = new Map(), cakan = [];
  const lambaSay = () => ({ dusuk: 1, orta: 2, yuksek: 3, ultra: 4 }[Gorsel.kalite] || 2);
  function isikKur() { lamba.forEach(l => { l.removeFromParent(); l.dispose(); }); lamba = Array.from({ length: lambaSay() }, () => { const l = new T.PointLight(0xffffff, 0, 10, 2); l.position.set(0, -90, 0); ana.add(l); return l; }); ISIK4.value.forEach(v => v.set(0, -99, 0, 1)); ISIKR.value.forEach(v => v.set(0, 0, 0)); }
  function isik(ad, x, y, z, renk, guc, menzil = 9) { if (guc <= 0) { surekli.delete(ad); return; } let l = surekli.get(ad); if (!l) surekli.set(ad, l = { p: new T.Vector3(), r: new T.Color() }); l.p.set(x, y, z); l.r.set(renk); l.g = guc; l.m = menzil; }
  function cakma(x, y, z, renk, guc, sure = 0.2, menzil = 9) { cakan.push({ p: new T.Vector3(x, y, z), r: new T.Color(renk), g0: guc * (gece ? 1 : 1.5), sure, t: 0, m: menzil }); }
  function isikGuncelle(dt, kam) {
    for (let i = cakan.length - 1; i >= 0; i--) { const c = cakan[i]; c.t += dt; if (c.t > c.sure) { cakan.splice(i, 1); continue; } const k = 1 - c.t / c.sure; c.g = c.g0 * k * k; }
    const L = [...surekli.values(), ...cakan]; L.forEach(l => { l.o = l.g / (4 + l.p.distanceToSquared(kam.position)); }); L.sort((a, b) => b.o - a.o);
    lamba.forEach((l, i) => { const s = L[i], q = ISIK4.value[i], r = ISIKR.value[i]; if (!s) { l.intensity = 0; l.position.y = -90; r.set(0, 0, 0); return; } l.position.copy(s.p); l.color.copy(s.r); l.intensity = s.g; l.distance = s.m; q.set(s.p.x, s.p.y, s.p.z, s.m); r.set(s.r.r * s.g, s.r.g * s.g, s.r.b * s.g); });
  }

  // ================= 6) Lastik izleri =================
  const SN = 4200; let sGeo, sP, sK, sMesh, sNo = 0, sDolu = 0, sA = SN, sB = -1; const izler = new Map();
  function lastikIzKur() {
    sGeo = new T.BufferGeometry(); sGeo.setAttribute('position', sP = new T.BufferAttribute(new Float32Array(SN * 12), 3)); sGeo.setAttribute('iz', sK = new T.BufferAttribute(new Float32Array(SN * 16), 4)); sP.setUsage(T.DynamicDrawUsage); sK.setUsage(T.DynamicDrawUsage);
    const I = new Uint16Array(SN * 6); for (let i = 0; i < SN; i++) { const a = i * 4, b = i * 6; I[b] = a; I[b + 1] = a + 1; I[b + 2] = a + 2; I[b + 3] = a + 1; I[b + 4] = a + 3; I[b + 5] = a + 2; } sGeo.setIndex(new T.BufferAttribute(I, 1)); sGeo.setDrawRange(0, 0);
    const m = new T.ShaderMaterial({ ...KARISIM, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { ...ortakU(), ...U }, vertexShader: ISIKKOD + 'attribute vec4 iz; varying vec4 vI; varying vec3 vW, vL; void main() { vI = iz; vW = position; vL = zGunesR * gunesVar( position + vec3( 0.0, 0.1, 0.0 ) ) * 0.32 * max( zGunesD.y, 0.0 ) + zCevreR + yakinIsik( position + vec3( 0.0, 0.3, 0.0 ) ); gl_Position = projectionMatrix * viewMatrix * vec4( position, 1.0 ); }',
      fragmentShader: `uniform sampler2D zGurultu; uniform float zZaman; varying vec4 vI; varying vec3 vW, vL; void main() { float u = abs( vI.z ), tur = floor( vI.y + 0.5 ), k = 1.0 - smoothstep( 0.72, 1.0, u ), dis = 0.70 + 0.30 * smoothstep( 0.10, 0.22, abs( fract( vI.z * 2.0 + 0.25 ) - 0.5 ) ); vec4 n = texture2D( zGurultu, vW.xz * 0.9 ), n2 = texture2D( zGurultu, vW.xz * 0.13 ); float a = clamp( vI.x, 0.0, 1.0 ) * k * ( 1.0 - smoothstep( 90.0, 120.0, zZaman - vI.w ) );
	if ( tur < 0.5 ) { a *= dis * ( 0.45 + 0.75 * n.r ) * 0.80; gl_FragColor = vec4( vec3( 0.004 ) * a, a ); }
	else if ( tur < 1.5 ) { a *= smoothstep( 0.30, 0.52, n.g * 0.6 + n2.r * 0.3 + vI.x * 0.28 ) * dis; gl_FragColor = vec4( vec3( 0.14, 0.085, 0.045 ) * ( 0.7 + 0.6 * n.r ) * vL * a, a * 0.94 ); }
	else if ( tur < 2.5 ) { a *= 0.88 * smoothstep( 0.15, 0.4, n.r + vI.x * 0.3 ); gl_FragColor = vec4( vec3( 0.003 ) * a, a ); }
	else { a *= 0.75 * smoothstep( 0.35, 0.6, n.g + vI.x * 0.2 ); gl_FragColor = vec4( vec3( 0.80, 0.88, 0.95 ) * vL * a, a ); }${SON}}` });
    sMesh = new T.Mesh(sGeo, m); sMesh.frustumCulled = false; sMesh.renderOrder = 2; ana.add(sMesh);
  }
  // tur: 0 lastik karası, 1 çamur, 2 yağ, 3 kar
  function lastikIz(ad, x, y, z, nx, ny, nz, en, guc, tur = 0) {
    const s = izler.get(ad), t = O().zZaman.value; if (guc < 0.03) { if (s) izler.delete(ad); return; } if (!s || t - s.t > 0.25) { izler.set(ad, { x, y, z, t, guc: 0, L: null }); return; }
    const dx = x - s.x, dy = y - s.y, dz = z - s.z, d = Math.hypot(dx, dy, dz); s.t = t; if (d < 0.24) return; if (d > 4) { izler.set(ad, { x, y, z, t, guc: 0, L: null }); return; }
    let ex = -dz * ny + dy * nz, ey = dx * nz - dz * nx, ez = dx * ny - dy * nx; const l = Math.hypot(ex, ey, ez) || 1; ex *= en / 2 / l; ey *= en / 2 / l; ez *= en / 2 / l; const u = 0.012, bx = x + nx * u, by = y + ny * u, bz = z + nz * u, R = [bx + ex, by + ey, bz + ez], L = [bx - ex, by - ey, bz - ez]; const o = s.L || [s.x + nx * u - ex, s.y + ny * u - ey, s.z + nz * u - ez], r = s.R || [s.x + nx * u + ex, s.y + ny * u + ey, s.z + nz * u + ez];
    const i = sNo; sNo = (sNo + 1) % SN; sDolu = Math.min(SN, sDolu + 1); sP.array.set([...o, ...r, ...L, ...R], i * 12); const g0 = s.guc, K = sK.array, b = i * 16; for (let q = 0; q < 4; q++) { K[b + q * 4] = q < 2 ? g0 : guc; K[b + q * 4 + 1] = tur; K[b + q * 4 + 2] = q & 1 ? 1 : -1; K[b + q * 4 + 3] = t; } if (i < sA) sA = i; if (i > sB) sB = i; s.x = x; s.y = y; s.z = z; s.L = L; s.R = R; s.guc = guc;
  }
  function lastikIzGuncelle() { if (sB < sA) return; sP.clearUpdateRanges(); sK.clearUpdateRanges(); sP.addUpdateRange(sA * 12, (sB - sA + 1) * 12); sK.addUpdateRange(sA * 16, (sB - sA + 1) * 16); sP.needsUpdate = sK.needsUpdate = true; sGeo.setDrawRange(0, sDolu * 6); sA = SN; sB = -1; }

  // ================= 7) Yoldaki lekeler: yanık, çatlak, yağ, ıslaklık, sıyrık =================
  const YN = 110, YTUR = { yanik: 1, catlak: 2, yag: 3, islak: 4, halka: 5, siyrik: 6, toprak: 7 }; let yGeo, yA, yB, yC, yMesh, yNo = 0, yDolu = 0;
  function lekeKur() {
    yGeo = new T.InstancedBufferGeometry(); const q = new T.PlaneGeometry(2, 2); yGeo.index = q.index; yGeo.setAttribute('position', q.attributes.position); for (const [ad, f] of [['iA', a => { yA = a; }], ['iB', a => { yB = a; }], ['iC', a => { yC = a; }]]) { const a = new T.InstancedBufferAttribute(new Float32Array(YN * 4), 4); yGeo.setAttribute(ad, a); f(a); } yGeo.instanceCount = 0;
    const m = new T.ShaderMaterial({ ...KARISIM, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: { ...ortakU(), ...U }, vertexShader: ISIKKOD + /* glsl */`
attribute vec4 iA, iB, iC; varying vec2 vK; varying vec4 vB; varying vec3 vL; varying float vTh;
void main() { vec3 n = vec3( iB.x, sqrt( max( 0.0, 1.0 - iB.x * iB.x - iB.y * iB.y ) ), iB.y ), t = vec3( cos( iA.w ), 0.0, sin( iA.w ) ); t = normalize( t - n * dot( t, n ) ); vec3 b = cross( n, t ); float yas = zZaman - iC.z; vK = position.xy;
	vec3 w = iA.xyz + t * position.x * iC.x + b * position.y * iC.y + n * 0.014; vB = vec4( iB.z, iB.w * ( 1.0 - smoothstep( iC.w * 0.8, iC.w, yas ) ), yas, iC.x ); vTh = fract( iA.x * 1.713 + iA.z * 2.337 );
	vL = zGunesR * gunesVar( w + n * 0.1 ) * 0.32 * max( dot( n, zGunesD ), 0.0 ) + zCevreR + yakinIsik( w + n * 0.3 ); gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }`, fragmentShader: /* glsl */`
uniform sampler2D zGurultu; varying vec2 vK; varying vec4 vB; varying vec3 vL; varying float vTh;
void main() { float r = length( vK ), tur = vB.x, g = vB.y; if ( tur != 6.0 && r > 1.0 ) discard; vec4 n = texture2D( zGurultu, vK * 0.17 + vTh ), n2 = texture2D( zGurultu, vK * 0.7 + vTh * 3.0 ), is = texture2D( zGurultu, normalize( vK + 1e-4 ) * 0.42 + vTh ); vec4 c = vec4( 0.0 );
	if ( tur < 1.5 ) { float d = 1.0 - smoothstep( 0.10, 0.42 + 0.62 * is.r, r + ( n.r - 0.5 ) * 0.35 ); d *= smoothstep( 1.0, 0.85, r ); float a = d * g * ( 0.75 + 0.3 * n2.g ); c = vec4( vec3( 0.006, 0.005, 0.0045 ) * a, a ); }
	else if ( tur < 2.5 ) { float ct = smoothstep( 0.022, 0.0, abs( is.g - 0.5 ) * ( 0.35 + r ) ) + smoothstep( 0.030, 0.0, abs( n.r - 0.5 ) ) * 0.8; float a = clamp( ct, 0.0, 1.0 ) * smoothstep( 1.0, 0.35, r ) * g, tz = ( 1.0 - smoothstep( 0.0, 0.7, r + ( n2.r - 0.5 ) * 0.5 ) ) * 0.28 * g; c = vec4( vec3( 0.40, 0.39, 0.37 ) * vL * tz, tz ) * ( 1.0 - a ) + vec4( vec3( 0.006 ) * a, a ); }
	else if ( tur < 3.5 ) { float a = ( 1.0 - smoothstep( 0.50, 0.62, r + ( n.g - 0.5 ) * 0.75 ) ) * g; c = vec4( vec3( 0.003 ) * a, a * 0.93 ); }
	else if ( tur < 4.5 ) { float a = ( 1.0 - smoothstep( 0.45, 0.75, r + ( n.g - 0.5 ) * 0.8 ) ) * g * 0.55; c = vec4( vec3( 0.01, 0.012, 0.014 ) * a, a ); }
	else if ( tur < 5.5 ) { float m = r * vB.w, h = 0.0; for ( int i = 0; i < 3; i ++ ) { float R = ( vB.z - float( i ) * 0.35 ) * 2.6; if ( R > 0.0 ) h += exp( - pow( ( m - R ) * 3.2, 2.0 ) ) * exp( - R * 0.28 ); } float kp = ( 1.0 - smoothstep( 0.1, 0.55, r + ( n2.r - 0.5 ) * 0.7 ) ) * exp( - vB.z * 0.7 ); float a = clamp( h * 0.55 + kp * 0.8, 0.0, 1.0 ) * g * smoothstep( 1.0, 0.8, r ); c = vec4( vec3( 0.80, 0.86, 0.90 ) * vL * a, a ); }
	else if ( tur < 6.5 ) { float s = texture2D( zGurultu, vec2( vK.x * 0.05 + vTh, vK.y * 0.9 + vTh * 5.0 ) ).b; float a = smoothstep( 0.60, 0.78, s ) * ( 1.0 - vK.x * vK.x ) * ( 1.0 - vK.y * vK.y ) * g * 0.75; c = vec4( vec3( 0.42, 0.42, 0.44 ) * vL * a, a ); }
	else { float a = smoothstep( 0.42, 0.60, ( 1.0 - r ) * 0.75 + n.r * 0.45 + ( n2.g - 0.5 ) * 0.5 ) * g; c = vec4( vec3( 0.16, 0.10, 0.055 ) * ( 0.7 + 0.6 * n2.r ) * vL * a, a * 0.95 ); }
	gl_FragColor = c;` + SON + '}' });
    yMesh = new T.Mesh(yGeo, m); yMesh.frustumCulled = false; yMesh.renderOrder = 2; ana.add(yMesh);
  }
  function leke(tur, x, y, z, en, boy = en, guc = 1, o = {}) {
    const g = yerTam(x, y + 0.4, z); if (g.su !== (tur === 'halka') || Math.abs(g.h - y) > 1.6) return; const i = yNo * 4; yNo = (yNo + 1) % YN; yDolu = Math.min(YN, yDolu + 1); yA.array.set([x, g.h, z, o.yaw ?? rs(6.28)], i); yB.array.set([g.nx, g.nz, YTUR[tur], guc], i); yC.array.set([en, boy, O().zZaman.value, o.omur || 100], i); yA.needsUpdate = yB.needsUpdate = yC.needsUpdate = true; yGeo.instanceCount = yDolu;
  }

  // ================= 8) Hazır efektler =================
  const Qk = () => Gorsel.A.parcacik, sys = n => { const k = n * Qk(); return Math.floor(k) + (Math.random() < k % 1 ? 1 : 0); };
  const YOLTOZ = [0.50, 0.485, 0.46], araziToz = () => cevre === 'kanyon' ? [0.72, 0.57, 0.41] : [0.42, 0.34, 0.23];
  function toz(x, y, z, n, o = {}) { const g = o.guc || 1; for (let i = sys(n); i > 0; i--) { const a = rs(6.283), h = rs(1, 0.2) * (o.hiz ?? 1.4) * g; ekle(0, x + rn(0.25 * g), y + rs(0.12), z + rn(0.25 * g), Math.cos(a) * h + (o.vx || 0), rs(1.1, 0.2) * (o.yuk ?? 1) * g, Math.sin(a) * h + (o.vz || 0), { renk: o.renk || YOLTOZ, a: (o.a ?? 0.3) * rs(1.2, 0.7), b0: 0.35 * g, b1: rs(2.4, 1.4) * g * (o.boy || 1), omur: rs(2, 1) * (o.sure || 1), dir: 2.2, g: 0.012, ruz: 0.7 }); } }
  function kivilcim(x, y, z, n, o = {}) { const h = o.hiz || 6, y0 = yer(x, y + 0.3, z); for (let i = sys(n); i > 0; i--) { const a = rs(6.283), u = rs(1, 0.12) * h, yk = rn(1), so = Math.random(); ekle(3, x, y, z, Math.cos(a) * u + (o.vx || 0) * rs(1.2, 0.6), yk * u * 0.7 + (o.vy ?? 1.2), Math.sin(a) * u + (o.vz || 0) * rs(1.2, 0.6), { renk: o.renk || (so < 0.25 ? [22, 15, 7] : so < 0.75 ? [17, 8, 2.1] : [11, 3.6, 0.6]), a: rs(1, 0.4), b0: rs(0.030, 0.012), omur: rs(1, 0.25) * (o.sure || 1), g: 0.85, dir: 0.9, uz: 0.024, yer: y0 }); } }
  function damla(x, y, z, n, o = {}) { const h = o.hiz || 3.5, y0 = yer(x, y + 0.3, z); for (let i = sys(n); i > 0; i--) { const a = rs(6.283), u = rs(1, 0.1) * h; ekle(4, x + rn(o.yay || 0.05), y, z + rn(o.yay || 0.05), Math.cos(a) * u + (o.vx || 0), rs(1, -0.1) * h * 0.8 + (o.vy || 0), Math.sin(a) * u + (o.vz || 0), { renk: o.renk || [0.75, 0.82, 0.88], a: o.a ?? 0.75, b0: rs(1, 0.4) * (o.boy || 0.04), omur: o.omur || 2.2, g: 1, dir: 0.25, uz: 0.014, yer: y0 }); } }
  function pul(x, y, z, n, renk, o = {}) { for (let i = sys(n); i > 0; i--) { const a = rs(6.283), u = rs(1, 0.2) * (o.hiz || 3.2), t = rs(1.2, 0.7); ekle(7, x, y, z, Math.cos(a) * u + (o.vx || 0) * rs(1, 0.4), rs(3, 0.4), Math.sin(a) * u + (o.vz || 0) * rs(1, 0.4), { renk: [renk[0] * t, renk[1] * t, renk[2] * t], a: 1, b0: rs(0.055, 0.022) * (o.boy || 1), omur: rs(5, 2.5), g: 0.34, dir: 1.7, dh: rn(9) }); } }
  function parilti(x, y, z, renk, n, o = {}) { const c = _c.set(renk), g = o.guc || 1, r = [c.r * 5 * g, c.g * 5 * g, c.b * 5 * g]; for (let i = sys(n); i > 0; i--) { const a = rs(6.283), q = rs(o.yay ?? 0.8); ekle(5, x + Math.cos(a) * q, y + rn((o.yay ?? 0.8) * 0.6), z + Math.sin(a) * q, rn(o.hiz ?? 0.4), rs(o.yuk ?? 1.4, 0.2), rn(o.hiz ?? 0.4), { renk: r, a: rs(1, 0.5), b0: rs(0.12, 0.05) * (o.boy || 1), omur: rs(1.5, 0.6) * (o.sure || 1), dir: 0.8, g: -0.01 }); } }
  function duman(x, y, z, n, o = {}) { for (let i = sys(n); i > 0; i--) ekle(1, x + rn(o.yay || 0.25), y + rn(o.yay || 0.25) * 0.5, z + rn(o.yay || 0.25), rn(o.hiz || 0.5) + (o.vx || 0), rs(o.yuk || 1.5, 0.4), rn(o.hiz || 0.5) + (o.vz || 0), { renk: o.renk || [0.13, 0.12, 0.11], a: (o.a ?? 0.4) * rs(1, 0.6), b0: o.b0 || 0.4, b1: (o.b1 || 2.6) * rs(1.2, 0.7), omur: rs(3.2, 1.6) * (o.sure || 1), dir: 0.9, g: -0.012, ruz: 0.8 }); }
  function alev(x, y, z, n, o = {}) { for (let i = sys(n); i > 0; i--) ekle(2, x + rn(o.yay || 0.15), y + rn(0.1), z + rn(o.yay || 0.15), rn(o.hiz || 0.6) + (o.vx || 0), rs(o.yuk || 2.4, 0.8), rn(o.hiz || 0.6) + (o.vz || 0), { renk: o.renk || [1, 1, 1], a: o.a ?? 1, b0: (o.b0 || 0.35) * rs(1.2, 0.7), b1: (o.b1 || 0.9) * rs(1.2, 0.7), omur: rs(0.8, 0.4) * (o.sure || 1), dir: 1.4, g: -0.10 }); }
  // yere yayılan toz halkası
  function halka(x, y, z, g = 1, renk = YOLTOZ, a0 = 0.42) { const n = sys(26 * Math.min(1.6, g)); for (let i = 0; i < n; i++) { const a = i / n * 6.283 + rn(0.1), h = rs(7.5, 4.5) * g; ekle(0, x + Math.cos(a) * 0.5 * g, y + 0.15, z + Math.sin(a) * 0.5 * g, Math.cos(a) * h, rs(1.2, 0.2), Math.sin(a) * h, { renk, a: a0, b0: 0.5 * g, b1: rs(3, 1.8) * g, omur: rs(2.2, 1.1), dir: 3.0, g: 0.01, ruz: 0.7 }); } }

  const tuten = [];      // bir süre tüten yerler
  function patlama(x, y, z, guc = 1, o = {}) {
    cakma(x, y + 1, z, 0xffa050, 420 * guc, 0.45, 26); ekle(5, x, y + 0.9, z, 0, 0, 0, { renk: [34, 19, 8], a: 1, b0: 5.5 * guc, b1: 8.5 * guc, omur: 0.14 }); ekle(5, x, y + 0.6, z, 0, 0, 0, { renk: [9, 3.4, 1], a: 1, b0: 9 * guc, b1: 12 * guc, omur: 0.32 });
    alev(x, y + 0.4, z, 26 * guc, { yay: 0.6 * guc, hiz: 6.5 * guc, yuk: 8 * guc, b0: 1.1 * guc, b1: 3.4 * guc }); alev(x, y + 0.7, z, 14 * guc, { yay: 0.5 * guc, hiz: 2.4, yuk: 4.5, b0: 1.8 * guc, b1: 4.4 * guc, sure: 1.05 });
    duman(x, y + 1, z, 22 * guc, { yay: 1.1 * guc, hiz: 2.6, yuk: 5, a: 0.75, renk: [0.07, 0.062, 0.055], b0: 1.2 * guc, b1: 5 * guc, sure: 1.25 }); kivilcim(x, y + 0.4, z, 85 * guc, { hiz: 15, vy: 7, sure: 2 }); halka(x, y, z, guc * 1.15, o.toprak ? araziToz() : YOLTOZ);
    parca(x, y + 0.25, z, { sayi: 26 * guc, hiz: 8 * guc, boy: 0.085, yuk: 1.2, renk: o.toprak ? [0.24, 0.17, 0.10] : [0.10, 0.10, 0.105], omur: 12 }); parca(x, y + 0.25, z, { tur: 'sac', sayi: 9 * guc, hiz: 9 * guc, boy: 0.08, yuk: 1.3, renk: [0.20, 0.20, 0.17], omur: 12 });
    leke('yanik', x, y, z, 2.7 * guc, 2.7 * guc, 0.95); tuten.push({ x, y, z, t: 0, sure: 5, g: guc }); if (tuten.length > 8) tuten.shift();
  }
  function tutenGuncelle(dt) { for (let i = tuten.length - 1; i >= 0; i--) { const q = tuten[i]; q.t += dt; if (q.t > q.sure) { tuten.splice(i, 1); continue; } if (Math.random() < dt * 14 * (1 - q.t / q.sure) * Qk()) duman(q.x + rn(0.8 * q.g), q.y + 0.2, q.z + rn(0.8 * q.g), 1 / Math.max(0.3, Qk()), { yuk: 1.6, hiz: 0.25, a: 0.34, renk: [0.16, 0.15, 0.14], b0: 0.4, b1: 2.6 }); } }

  // Çarpma: k = { ne, guc, x, y, z, nx, nz }; o = { renk: boya [r,g,b], vx, vz }
  const METAL = { celik: 1, ray: 1, gulle: 1, pres: 1, araba: 0.8, kapan: 1 };
  function carpma(k, o = {}) {
    const g = k.guc, b = kis(g / 13, 0.12, 1.7), { x, y, z } = k, nx = k.nx || 0, nz = k.nz || 0, vx = (o.vx || 0) * 0.40 + nx * g * 0.22, vz = (o.vz || 0) * 0.40 + nz * g * 0.22, mt = METAL[k.ne] || 0, bo = o.renk || [0.4, 0.4, 0.42], ay = { vx, vz };
    if (k.ne === 'toprak') { if (y < SU + 0.6 && D && Dunya.yerY(D, x, z) < SU - 0.25) suSicra(x, SU, z, kis(g / 26, 0.15, 0.8)); else yereCakil(x, y, z, g * 0.4); return; }
    if (mt || k.ne === 'beton' || k.ne === 'yer') { kivilcim(x, y, z, (mt ? 46 : 24) * b, { hiz: 4 + g * 0.55, vx: vx * 1.3, vz: vz * 1.3, vy: 1.6, sure: 0.8 + b * 0.4 }); if (g > 4.5) { ekle(5, x, y, z, 0, 0, 0, { renk: [24, 16, 8], a: 1, b0: 0.7 * b + 0.3, b1: 1.2 * b + 0.3, omur: 0.10 }); cakma(x, y + 0.2, z, 0xffd09a, 70 * b, 0.14, 10); } }
    if (g > 4) { pul(x, y, z, 14 * b, bo, { ...ay, hiz: 2 + g * 0.22 }); parca(x, y, z, { tur: 'sac', sayi: 5 * b, hiz: 2.5 + g * 0.18, boy: 0.045, renk: bo, ...ay }); parca(x, y, z, { sayi: 4 * b, hiz: 2.5 + g * 0.15, boy: 0.035, renk: [0.02, 0.02, 0.022], ...ay }); }
    if (k.ne === 'beton') { toz(x, y, z, 9 * b, { renk: [0.62, 0.61, 0.58], a: 0.42, guc: 0.7 + b * 0.5, vx: nx * 1.6, vz: nz * 1.6 }); parca(x, y, z, { sayi: 11 * b, hiz: 2.6 + g * 0.16, boy: 0.055, renk: [0.50, 0.49, 0.46], ...ay }); }
    else if (k.ne === 'lastik') { toz(x, y, z, 7 * b, { renk: [0.16, 0.16, 0.16], a: 0.36, guc: 0.8 }); parca(x, y, z, { sayi: 7 * b, hiz: 2.6, boy: 0.045, renk: [0.018, 0.018, 0.018], ...ay }); }
    else if (g > 6) duman(x, y, z, 4 * b, { renk: [0.40, 0.40, 0.41], a: 0.26, b0: 0.35, b1: 1.9, yuk: 0.9, sure: 0.6, vx: vx * 0.4, vz: vz * 0.4 });
    if (g > 9) toz(x, yer(x, y + 0.2, z) + 0.05, z, 7 * b, { a: 0.22, guc: 1.1 });
  }
  // Sürtünme: her karede çağrılır (bariyere yaslanmış ya da yan yatmış araba)
  function surtunme(k, vx, vz, dt) {
    const h = Math.hypot(vx, vz), g = kis(k.guc / 9, 0.1, 1.4) * kis(h / 7, 0, 1.4); if (g < 0.05) return; if (Math.random() < dt * 150 * g * Qk()) for (let i = 0; i < 1 + g * 3; i++) ekle(3, k.x + rn(0.12), k.y + rn(0.06), k.z + rn(0.12), vx * rs(0.75, 0.25) + (k.nx || 0) * rs(2) + rn(1.4), rs(2.6, 0.2), vz * rs(0.75, 0.25) + (k.nz || 0) * rs(2) + rn(1.4), { renk: Math.random() < 0.4 ? [20, 13, 5] : [15, 6.5, 1.6], a: rs(1, 0.5), b0: rs(0.026, 0.012), omur: rs(0.9, 0.25), g: 0.85, dir: 0.9, uz: 0.024 });
    if (Math.random() < dt * 24 * g) { cakma(k.x, k.y + 0.1, k.z, 0xffb060, 22 * g, 0.09, 6); if (k.ne === 'beton' || k.ne === 'yer') toz(k.x, k.y, k.z, 1.4, { renk: k.ne === 'beton' ? [0.6, 0.59, 0.56] : YOLTOZ, a: 0.20, guc: 0.6, vx: vx * 0.3, vz: vz * 0.3 }); }
  }
  function camKir(x, y, z, vx = 0, vz = 0, n = 26) { parca(x, y, z, { tur: 'cam', sayi: n, hiz: 3, boy: 0.032, yay: 0.35, renk: [0.62, 0.80, 0.76], vx: vx * 0.55, vz: vz * 0.55, omur: 11 }); for (let i = sys(n * 0.7); i > 0; i--) ekle(4, x + rn(0.4), y + rn(0.2), z + rn(0.4), vx * 0.5 + rn(2.4), rs(2.4, 0.2), vz * 0.5 + rn(2.4), { renk: [0.80, 0.95, 0.92], a: 0.8, b0: rs(0.018, 0.008), omur: 1.4, g: 1, dir: 0.2, uz: 0.004 }); }
  // Araziye çakılma: toprak fışkırır; göle düşme: su sütunu
  function yereCakil(x, y, z, guc = 10) { const g = kis(guc / 14, 0.3, 1.6), r = araziToz(); toz(x, y + 0.2, z, 22 * g, { renk: r, a: 0.55, guc: 1.6 * g + 0.4, hiz: 2.2, yuk: 2, sure: 1.4 }); halka(x, y, z, g, r); for (let i = sys(38 * g); i > 0; i--) { const a = rs(6.283), u = rs(5, 0.8) * g; ekle(4, x, y + 0.2, z, Math.cos(a) * u, rs(9, 3) * g, Math.sin(a) * u, { renk: [r[0] * 0.55, r[1] * 0.5, r[2] * 0.45], a: 1, b0: rs(0.09, 0.03), omur: 2.6, g: 1, dir: 0.2, uz: 0.006 }); } parca(x, y + 0.2, z, { sayi: 14 * g, hiz: 5 * g, boy: 0.09, yuk: 1.3, renk: [r[0] * 0.6, r[1] * 0.55, r[2] * 0.5] }); if (cevre !== 'kanyon') for (let i = sys(12 * g); i > 0; i--) ekle(6, x, y + 0.3, z, rn(4), rs(6, 2), rn(4), { renk: [0.10, 0.22, 0.04], a: 1, b0: rs(0.10, 0.05), omur: rs(4, 2), g: 0.4, dir: 1.4, dh: rn(5) }); parca(x, y + 0.5, z, { tur: 'sac', sayi: 7 * g, hiz: 5, boy: 0.08, renk: [0.3, 0.3, 0.32] }); leke('toprak', x, y, z, 2.2 * g, 2.2 * g, 0.9); }
  function suSicra(x, y, z, g = 1) { const n = sys(80 * g); for (let i = 0; i < n; i++) { const a = rs(6.283), k = Math.random(), u = (k < 0.5 ? rs(2, 0.2) : rs(7, 4)) * Math.sqrt(g); ekle(4, x + Math.cos(a) * 0.6 * g, y + 0.1, z + Math.sin(a) * 0.6 * g, Math.cos(a) * u, (k < 0.5 ? rs(13, 6) : rs(7, 3)) * Math.sqrt(g), Math.sin(a) * u, { renk: [0.72, 0.82, 0.88], a: 0.8, b0: rs(0.16, 0.05) * g, omur: 3, g: 1, dir: 0.12, uz: 0.016, yer: y }); } for (let i = sys(26 * g); i > 0; i--) { const a = rs(6.283), u = rs(4, 0.5); ekle(0, x + rn(g), y + 0.3, z + rn(g), Math.cos(a) * u, rs(8, 1) * g, Math.sin(a) * u, { renk: [0.82, 0.88, 0.92], a: 0.5, b0: 0.6 * g, b1: rs(3.4, 2) * g, omur: rs(1.8, 0.9), dir: 1.4, g: 0.35 }); } for (const [e, gc] of [[7, 1], [4, 0.9]]) leke('halka', x + rn(0.4), y, z + rn(0.4), e * Math.sqrt(g), e * Math.sqrt(g), gc, { omur: 3 }); }
  function camurSicra(x, y, z, vx = 0, vz = 0, n = 6) { const y0 = yer(x, y + 0.3, z); for (let i = sys(n); i > 0; i--) ekle(4, x + rn(0.1), y + 0.05, z + rn(0.1), -vx * rs(0.35, 0.05) + rn(1.8), rs(4.2, 1), -vz * rs(0.35, 0.05) + rn(1.8), { renk: [0.105, 0.062, 0.032], a: 1, b0: rs(0.075, 0.018), omur: 1.8, g: 1, dir: 0.3, uz: 0.010, yer: y0 }); }
  function lastikPat(x, y, z) { duman(x, y, z, 9, { renk: [0.45, 0.45, 0.46], a: 0.5, b0: 0.3, b1: 2.2, hiz: 2.4, yuk: 1, sure: 0.5 }); parca(x, y, z, { sayi: 16, hiz: 5, boy: 0.06, renk: [0.015, 0.015, 0.016] }); kivilcim(x, y, z, 14, { hiz: 4 }); }
  function elektrik(x, y, z) { cakma(x, y + 0.6, z, 0xa060ff, 160, 0.3, 14); kivilcim(x, y + 0.4, z, 44, { hiz: 6, vy: 3, renk: [9, 4, 18] }); ekle(5, x, y + 0.6, z, 0, 0, 0, { renk: [14, 7, 26], a: 1, b0: 2.4, b1: 4.2, omur: 0.16 }); parilti(x, y + 0.6, z, 0xa060ff, 22, { yay: 1.4, hiz: 1.6 }); }
  function buzKir(x, y, z, vx = 0, vz = 0, n = 3) { for (let i = sys(n); i > 0; i--) ekle(0, x + rn(0.2), y + 0.06, z + rn(0.2), vx * 0.25 + rn(1), rs(1.2, 0.2), vz * 0.25 + rn(1), { renk: [0.86, 0.92, 0.98], a: 0.35, b0: 0.2, b1: rs(1.5, 0.8), omur: rs(0.9, 0.4), dir: 2, g: 0.05 }); damla(x, y + 0.05, z, n * 0.8, { hiz: 1.8, vx: vx * 0.2, vz: vz * 0.2, renk: [0.85, 0.93, 1], boy: 0.02 }); }
  // Konfeti topu ve havai fişek
  const KONFETI = [[0.85, 0.05, 0.04], [0.90, 0.62, 0.04], [0.06, 0.30, 0.85], [0.08, 0.60, 0.16], [0.80, 0.10, 0.52], [0.88, 0.88, 0.84]];
  function konfeti(x, y, z, n = 60, vx = 0, vz = 0, yuk = 11) { for (let i = sys(n); i > 0; i--) { const r = KONFETI[Math.random() * 6 | 0], a = rs(6.283), u = rs(4.5, 0.2); ekle(7, x, y, z, vx * rs(1.2, 0.6) + Math.cos(a) * u, rs(yuk * 1.2, yuk * 0.4), vz * rs(1.2, 0.6) + Math.sin(a) * u, { renk: r, a: 1, b0: rs(0.16, 0.09), omur: rs(9, 5), g: 0.24, dir: 1.6, dh: rn(8), ruz: 0.5 }); } }
  const fisek = [];
  function havaiFisek(x, y, z, renk, ses, h = 26) { fisek.push({ x, y, z, vx: rn(2.5), vz: rn(2.5), vy: Math.sqrt(2 * 9.81 * 0.55 * h), t: 0, renk, ses }); }
  function fisekGuncelle(dt) {
    for (let i = fisek.length - 1; i >= 0; i--) { const f = fisek[i]; f.t += dt; f.vy -= 9.81 * 0.55 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; ekle(3, f.x, f.y, f.z, rn(0.6), -2, rn(0.6), { renk: [12, 7, 2.4], b0: 0.07, omur: 0.5, g: 0.3, uz: 0.03, yer: -999 }); if (Math.random() < 0.5) ekle(0, f.x, f.y, f.z, rn(0.2), 0, rn(0.2), { renk: [0.6, 0.6, 0.6], a: 0.2, b0: 0.2, b1: 0.9, omur: 1.4 });
      if (f.vy < 1) { const c = _c.set(f.renk), r = [c.r * 13 + 1, c.g * 13 + 1, c.b * 13 + 1], n = sys(130) + 20, hz = rs(14, 10); for (let k = 0; k < n; k++) { const u = 2 * Math.random() - 1, a = rs(6.283), s = Math.sqrt(1 - u * u), q = hz * rs(1.05, 0.9); ekle(3, f.x, f.y, f.z, Math.cos(a) * s * q, u * q, Math.sin(a) * s * q, { renk: k % 5 ? r : [18, 15, 10], b0: rs(0.10, 0.06), omur: rs(2.1, 1.3), g: 0.22, dir: 1.05, uz: 0.045, yer: -999 }); } ekle(5, f.x, f.y, f.z, 0, 0, 0, { renk: [r[0] * 1.6, r[1] * 1.6, r[2] * 1.6], a: 1, b0: 5, b1: 13, omur: 0.25 }); cakma(f.x, f.y, f.z, f.renk, 900, 0.7, 70); f.ses?.(f.x, f.y, f.z); fisek.splice(i, 1); } }
  }
  // Yol tuzaklarının sürekli efektleri: rüzgâr makinesi üfler, UFO çeker, plaka çıtırdar
  function tuzakSurekli(o, dt) {
    const p = o.p, c = Math.cos(p.r || 0), s = Math.sin(p.r || 0), uz = kamP.distanceToSquared(_v.set(p.x, p.y || 0, p.z)); if (uz > 110 * 110) return; const y0 = p.y || 0, dn = (u, v) => [p.x + u * c - v * s, p.z + u * s + v * c];
    if (o.tur === 'ruzgar') { if (Math.random() < dt * 46 * Qk()) { const [x, z] = dn(rn(1.7), -5.0), h = rs(17, 11); ekle(3, x, y0 + rs(2.9, 0.3), z, -s * h + rn(0.6), rn(0.5), c * h + rn(0.6), { renk: gece ? [0.16, 0.17, 0.19] : [0.55, 0.58, 0.62], a: rs(0.8, 0.3), b0: 0.012, omur: rs(0.85, 0.5), dir: 0.35, uz: 0.13, yer: -999 }); } if (Math.random() < dt * 11 * Qk()) { const [x, z] = dn(rn(2.6), -4.6), h = rs(10, 6); ekle(0, x, y0 + 0.2, z, -s * h, rs(0.9, 0.1), c * h, { renk: YOLTOZ, a: 0.10, b0: 0.4, b1: 2, omur: rs(1.3, 0.8), dir: 0.6 }); } if (Math.random() < dt * 2.6) { const [x, z] = dn(rn(2), -4.8), h = rs(11, 7); ekle(6, x, y0 + rs(2.4, 0.4), z, -s * h, rs(1.6), c * h, { renk: cevre === 'kanyon' ? [0.45, 0.30, 0.10] : [0.24, 0.30, 0.05], a: 1, b0: rs(0.15, 0.08), omur: 3.5, g: 0.10, dir: 0.4, dh: rn(12) }); } }
    else if (o.tur === 'ufo') { if (Math.random() < dt * 12 * Qk()) { const a = rs(6.283), r = Math.sqrt(Math.random()) * 1.7; ekle(5, p.x + Math.cos(a) * r, y0 + 0.2, p.z + Math.sin(a) * r, 0, rs(4, 2), 0, { renk: [0.8, 4.2, 1.8], a: 0.8, b0: rs(0.11, 0.05), omur: rs(2.2, 1.2), dir: 0, yer: -999 }); } }
    else if (o.tur === 'ters') { if (Math.random() < dt * 5 * Qk()) { const a = rs(6.283); ekle(3, p.x + Math.cos(a) * 1.7, y0 + 0.2, p.z + Math.sin(a) * 1.7, rn(1.4), rs(2.4, 1), rn(1.4), { renk: [6, 3, 13], b0: 0.016, omur: 0.5, g: 0.8, uz: 0.02, yer: y0 }); } }
    else if (o.tur === 'buz') { if (Math.random() < dt * 5 * Qk()) { const a = rs(6.283), r = Math.sqrt(Math.random()) * 4.2; ekle(0, p.x + Math.cos(a) * r, y0 + 0.12, p.z + Math.sin(a) * r, rn(0.3), 0.06, rn(0.3), { renk: [0.80, 0.90, 0.98], a: 0.13, b0: 0.7, b1: 2.6, omur: rs(3.4, 2), dir: 0.5, ruz: 0.4 }); } }
    else if (o.tur === 'pres' && o.h) { const f = o.h.f, k = o.sonF ?? f; if (f >= 0.62 && k < 0.62 && k > 0.3) { for (let v = -4.6; v <= 4.6; v += 1.3) for (const u of [-1, 1]) { const [x, z] = dn(u * 1.9, v); toz(x, y0 + 0.08, z, 2.2, { a: 0.30, guc: 1, vx: c * u * 3.2, vz: s * u * 3.2, yuk: 0.5 }); } const [x, z] = dn(0, 0); kivilcim(x, y0 + 0.1, z, 18, { hiz: 7 }); o.vurdu = true; } o.sonF = f; }
  }

  // ================= 9) Arabanın sürekli efektleri =================
  const _a = new T.Vector3(), _ge = new T.Vector3(), TK = Dunya.TEKER;
  // s: araba durumu (x,y,z,vx,vy,vz,hizI,havada,kayiyor,patinaj,yerde,fren,nitroYaniyor,turboT,hasar,patlakT,dus)
  function araba(A, s, dt) {
    const E = A.ef ||= { nitro: null, ates: null, yag: 0, on: 0 }, M = A.g.matrix, yr = (x, y, z) => _a.set(x, y, z).applyMatrix4(M), hz = Math.hypot(s.vx, s.vz), uz = A.uz || 0, q = Qk(), ad = A.no * 10;
    const yanik = !!s.nitroYaniyor || s.turboT > 0;
    if (uz < 120 && !s.dus && A.g.visible) {
      // kayma anlık açılıp kapanmasın: iz kesik kesik olmasın diye yavaş söner
      E.kay = Math.max(+s.kayiyor || 0, (E.kay || 0) - dt * 3.2); E.pat = s.patinaj && !s.havada ? 0.13 : Math.max(0, (E.pat || 0) - dt);
      const kay = s.havada ? 0 : E.kay, ptn = E.pat > 0, yd = s.yerde || 'yol';
      if (!s.havada) for (let i = 0; i < 4; i++) {
        yr(TK[i][0], 0.02, TK[i][1]); const x = _a.x, y = _a.y, z = _a.z, ark = i > 1; let g = 0, t = 0;
        if (yd === 'bal') { g = 0.9; t = 1; E.camur = 1; } else if (yd === 'yag') { g = 0.8; t = 2; E.yag = 1; } else if (yd === 'buz') { g = kay > 0.15 ? kay * 0.8 : 0; t = 3; }
        else { g = Math.max(kay > 0.16 ? (kay - 0.10) * (ark ? 1.15 : 0.7) : 0, ark && ptn ? 0.85 : 0); if (E.camur > 0.02) { t = 1; g = Math.max(g, E.camur * 0.9); } else if (E.yag > 0.02) { t = 2; g = Math.max(g, E.yag * 0.7); } }
        E.a = (E.a || 0) + 1; const e = E.zn ||= [null, null, null, null]; if (((kare + i) & 3) === 0 || !e[i]) { const gz = D && Dunya.zemin(D, x, z, y + 0.6, 0.05); e[i] = gz ? { nx: gz.nx, ny: gz.ny, nz: gz.nz, x, z, h: gz.h } : null; } const n = e[i]; if (n) lastikIz(ad + i, x, n.h - ((x - n.x) * n.nx + (z - n.z) * n.nz) / n.ny, z, n.nx, n.ny, n.nz, 0.215, hz > 0.8 || ptn ? g : 0, t);
        if (yd === 'yol' && t === 0 && (ark || kay > 0.5) && g > 0.22 && Math.random() < dt * 34 * g * q && !(O().zIslak.value > 0.4)) ekle(0, x + rn(0.12), y + 0.10, z + rn(0.12), s.vx * 0.16 + rn(0.7), rs(1.2, 0.3), s.vz * 0.16 + rn(0.7), { renk: [0.72, 0.78, 0.90], a: 0.30 * Math.min(1, g + 0.2), b0: 0.35, b1: rs(3.4, 1.9), omur: rs(2.1, 1), dir: 1.4, g: -0.012, ruz: 0.7 });
        if (yd === 'bal' && hz > 1.5 && Math.random() < dt * 40 * q) camurSicra(x, y, z, s.vx, s.vz, 2 / Math.max(0.4, q)); if (yd === 'yag' && kay > 0.2 && Math.random() < dt * 14 * q) damla(x, y + 0.05, z, 2, { renk: [0.012, 0.010, 0.009], a: 1, boy: 0.03, hiz: 2, vx: s.vx * 0.2, vz: s.vz * 0.2 }); if (yd === 'buz' && hz > 3 && Math.random() < dt * (6 + 26 * kay) * q) buzKir(x, y, z, s.vx, s.vz, 1.6);
        const is = O().zIslak.value; if (is > 0.3 && hz > 5 && ark && Math.random() < dt * 46 * Math.min(1, hz / 18) * q * is) { ekle(0, x, y + 0.15, z, s.vx * 0.42 + rn(0.6), rs(1.6, 0.6), s.vz * 0.42 + rn(0.6), { renk: [0.66, 0.70, 0.74], a: 0.17 * Math.min(1, hz / 14), b0: 0.35, b1: rs(3, 1.8), omur: rs(1.1, 0.6), dir: 1.4, g: 0.04 }); damla(x, y + 0.05, z, 1.2, { hiz: 1.6, vx: -s.vx * 0.12, vz: -s.vz * 0.12, vy: 1.4, boy: 0.022, a: 0.55 }); }
      } else for (let i = 0; i < 4; i++) izler.delete(ad + i);
      const az = Math.exp(-dt * 0.55); if (E.camur) E.camur *= az; if (E.yag) E.yag *= az;
      // patlak lastik jantı ve sallanan tampon yola sürter
      if (!s.havada && hz > 4) { if (s.patlakT > 0 && Math.random() < dt * 60) { yr(TK[0][0], 0.02, TK[0][1]); kivilcim(_a.x, _a.y + 0.02, _a.z, 3, { hiz: 2, vx: s.vx * 0.35, vz: s.vz * 0.35 }); } if (A.k?.tOn === 1 && Math.random() < dt * 30) { yr(1.9, 0.05, 0.7 * (A.gevsek || 1)); kivilcim(_a.x, _a.y + 0.03, _a.z, 2, { hiz: 1.6, vx: s.vx * 0.4, vz: s.vz * 0.4 }); } if (A.k?.tAr === 1 && Math.random() < dt * 30) { yr(-1.95, 0.05, 0.7 * (A.gevsekA || 1)); kivilcim(_a.x, _a.y + 0.03, _a.z, 2, { hiz: 1.6, vx: s.vx * 0.3, vz: s.vz * 0.3 }); } }
      // motor: önce buhar, sonra kara duman, en son alev
      const h = s.hasar || 0; if (h > 34) { yr(1.45, 0.92, rn(0.3)); const k = kis((h - 34) / 50, 0, 1); if (Math.random() < dt * (7 + 19 * k) * q) { const kr = (0.62 * (1 - k) ** 1.6 + 0.045) * rs(1.45, 0.7); ekle(1, _a.x, _a.y, _a.z, s.vx * 0.35 + rn(0.5), rs(3.1, 1.7), s.vz * 0.35 + rn(0.5), { renk: [kr, kr * 0.98, kr * 0.96], a: 0.20 + 0.34 * k, b0: 0.24, b1: 1.3 + 2.1 * k, omur: rs(2.4, 1.2), dir: 0.55, g: -0.05, ruz: 0.9 }); } }
      if (h > 86) { if (!E.ates) E.ates = [0, 1, 2].map(i => atesYak({ en: 0.55, boy: 0.8, guc: 0.9, duman: i === 1 ? 0.7 : 0, taban: 0.3, yon: new T.Vector3(0, 1, 0) })); _ge.set(-s.vx * 0.05, 1, -s.vz * 0.05).normalize(); E.ates.forEach((f, i) => { yr(1.35 - i * 0.16, 0.84, (i - 1) * 0.36); f.x = _a.x; f.y = _a.y; f.z = _a.z; f.yon.copy(_ge); f.boy = 0.62 + 0.3 * Math.sin(saat * 9 + i * 2); f.gor = true; }); yr(1.3, 1.3, 0); isik('mot' + A.no, _a.x, _a.y, _a.z, 0xff8a30, 15 + 4 * Math.sin(saat * 23), 8); } else if (E.ates) { E.ates.forEach(atesSondur); E.ates = null; isik('mot' + A.no, 0, 0, 0, 0, 0); }
      // egzoz: geri tepme, rölanti dumanı
      if (!yanik && s.hizI > 9 && E.gazdi && s.fren && saat - (E.patT || 0) > 0.8) { E.patT = saat; egzozPat(A, s, 0.7); } E.gazdi = !s.fren; if (hz < 1.5 && Math.random() < dt * 5 * q) { yr(-2.02, 0.26, 0.52); ekle(1, _a.x, _a.y, _a.z, -s.vx * 0.1 + rn(0.2), rs(0.5, 0.2), rn(0.2), { renk: [0.42, 0.42, 0.45], a: 0.12, b0: 0.12, b1: 0.9, omur: rs(1.5, 0.8), dir: 1, g: -0.01, ruz: 0.7 }); }
    }
    // nitro alevi
    const acik = yanik && !s.dus && A.g.visible; E.guc = (E.guc || 0) + ((acik ? 1 : 0) - (E.guc || 0)) * Math.min(1, dt * (acik ? 18 : 9));
    if (E.guc > 0.03) {
      if (!E.nitro) { E.nitro = [-1, 1].map(i => atesYak({ en: 0.5, boy: 1.6, guc: 1, mavi: true, yon: new T.Vector3(-1, 0, 0) })); if (acik) egzozPat(A, s, 1.3); } _ge.set(-1, 0.02, 0).transformDirection(M); E.nitro.forEach((f, i) => { yr(-2.02, 0.265, i ? 0.52 : -0.52); f.x = _a.x; f.y = _a.y; f.z = _a.z; f.yon.copy(_ge); f.boy = (1.35 + 0.35 * Math.sin(saat * 47 + i * 2) + 0.2 * rn(1)) * (0.4 + 0.6 * E.guc) * (s.roket ? 1.7 : 1); f.en = 0.42 * (0.6 + 0.4 * E.guc) * (s.roket ? 1.5 : 1); f.guc = E.guc; }); yr(-2.7, 0.45, 0); isik('nit' + A.no, _a.x, _a.y, _a.z, 0x7aa0ff, (gece ? 34 : 46) * E.guc, 9);
      if (acik) for (const z of [-0.52, 0.52]) { yr(-2.22, 0.27, z); ekle(5, _a.x, _a.y, _a.z, s.vx, 0, s.vz, { renk: Math.random() < 0.35 ? [7, 4.2, 2.6] : [2.2, 3.4, 9], a: 0.85 * E.guc, b0: rs(0.75, 0.5), b1: rs(0.95, 0.6), omur: 0.05, dir: 0 }); }
      if (Math.random() < dt * 22 * q) { yr(-2.6, 0.3, Math.random() < 0.5 ? 0.52 : -0.52); ekle(3, _a.x, _a.y, _a.z, s.vx * 0.3 + rn(1.4), rs(1.6), s.vz * 0.3 + rn(1.4), { renk: [6, 7, 16], b0: 0.02, omur: rs(0.5, 0.2), g: 0.5, uz: 0.02 }); } if (Math.random() < dt * 14 * q) { yr(-3.4, 0.4, rn(0.5)); ekle(1, _a.x, _a.y, _a.z, s.vx * 0.2, rs(0.8, 0.2), s.vz * 0.2, { renk: [0.30, 0.31, 0.36], a: 0.13, b0: 0.4, b1: 2, omur: 1, dir: 1.2, ruz: 0.7 }); }
    } else if (E.nitro) { E.nitro.forEach(atesSondur); E.nitro = null; isik('nit' + A.no, 0, 0, 0, 0, 0); }
  }
  function egzozPat(A, s, g = 1) { for (const z of [-0.52, 0.52]) { _a.set(-2.1, 0.265, z).applyMatrix4(A.g.matrix); _ge.set(-1, 0.05, 0).transformDirection(A.g.matrix); for (let i = 0; i < 4; i++) ekle(2, _a.x, _a.y, _a.z, s.vx * 0.8 + _ge.x * rs(5, 1), rs(0.6), s.vz * 0.8 + _ge.z * rs(5, 1), { renk: [1, 1, 1], a: 1, b0: 0.16 * g, b1: 0.6 * g, omur: rs(0.22, 0.10), dir: 2 }); ekle(5, _a.x, _a.y, _a.z, s.vx * 0.8, 0, s.vz * 0.8, { renk: [14, 8, 4], a: 1, b0: 0.5 * g, b1: 0.9 * g, omur: 0.10 }); } cakma(_a.x, _a.y + 0.2, _a.z, 0xffa860, 40 * g, 0.12, 7); }
  function arabaBitti(A) { const E = A.ef; if (!E) return; E.nitro?.forEach(atesSondur); E.ates?.forEach(atesSondur); isik('nit' + A.no, 0, 0, 0, 0, 0); isik('mot' + A.no, 0, 0, 0, 0, 0); A.ef = null; }

  // ================= 10) Hava: polen, toz, yağmur sıçraması =================
  function ambiyans(dt, kam) {
    const y = O().zYagmur.value, q = Qk(); kam.getWorldDirection(_v);
    if (y > 0.05) { let n = sys(dt * 420 * y); while (n-- > 0) { const r = rs(22, 2), a = rn(0.75), c = Math.cos(a), s = Math.sin(a), x = kam.position.x + (_v.x * c - _v.z * s) * r, z = kam.position.z + (_v.x * s + _v.z * c) * r, g = yer(x, kam.position.y - 0.5, z); if (g < kam.position.y - 14) continue; for (let i = 0; i < 2; i++) ekle(4, x, g + 0.03, z, rn(0.7), rs(1.7, 0.7), rn(0.7), { renk: [0.75, 0.80, 0.85], a: 0.6, b0: rs(0.018, 0.009), omur: 0.4, g: 1, dir: 0.2, uz: 0.008, yer: g }); } }
    else if (Math.random() < dt * 7 * q) { const r = rs(26, 5), a = rn(0.8), c = Math.cos(a), s = Math.sin(a), x = kam.position.x + (_v.x * c - _v.z * s) * r, z = kam.position.z + (_v.x * s + _v.z * c) * r, yy = kam.position.y + rn(3.5); if (cevre === 'kanyon') ekle(0, x, yy - 1, z, rn(0.6), rn(0.2), rn(0.6), { renk: araziToz(), a: 0.035, b0: 1.2, b1: 4, omur: 5, dir: 0.4, ruz: 1 }); else if (Math.random() < 0.7) ekle(5, x, yy, z, rn(0.3), rn(0.15), rn(0.3), { renk: gece ? [0.9, 1.3, 0.25] : [0.9, 0.85, 0.6], a: gece ? 1 : 0.45, b0: 0.05, omur: rs(5, 3), dir: 0.3, ruz: 0.7 }); else ekle(6, x, yy + 2, z, rn(0.5), -0.3, rn(0.5), { renk: [0.28, 0.32, 0.06], a: 1, b0: rs(0.10, 0.06), omur: 6, g: 0.05, dir: 1.4, dh: rn(3), ruz: 0.7 }); }
  }

  // ================= Kurulum ve her kare =================
  function kur(sahne) { ana = sahne; ek = new T.Scene(); ek.matrixAutoUpdate = false; Gorsel.ekSahne = ek; tanecikKur(); kirintiKur(); atesKur(); isikKur(); lastikIzKur(); lekeKur(); hazir = true; Gorsel.degisince(() => { if (lamba.length !== lambaSay()) isikKur(); }); }
  function dunya(d) { D = d; }
  function ortam(o) { gece = !!o.gece; cevre = o.harita || cevre; U.zAlevG.value = gece ? 0.5 : 1; U.zCevreR.value.copy(o.cevre); }
  function guncelle(dt, kam, arabalar) {
    if (!hazir) return; kare++; saat += dt; kamP.copy(kam.position); const g = Gorsel.golgeUzak, l = Gorsel.gunesIsik; U.zGunesD.value.copy(Gorsel.gunes); if (l) U.zGunesR.value.copy(l.color).multiplyScalar(l.intensity); U.zGolgeVar.value = g ? 1 : 0; if (g) { U.tGolge.value = g.harita; U.zGolgeM.value.copy(g.matris); } U.zSisE.value = Gorsel.ORT.sis * 0.45;
    ambiyans(dt, kam); isikGuncelle(dt, kam); atesGuncelle(dt); tutenGuncelle(dt); fisekGuncelle(dt); tanecikGuncelle(dt, kam); kirintiGuncelle(dt); enkazGuncelle(dt, arabalar); lastikIzGuncelle();
  }
  // Yeni tur: havadakiler ve kopuk parçalar silinir (lastik izleri yolda kalır); tam = her şey silinir
  function temizle(tam = false) {
    say = 0; cakan.length = 0; tuten.length = 0; fisek.length = 0; izler.clear(); enkazlar.splice(0).forEach(sokEnkaz); for (const ad in KTUR) { const k = KTUR[ad]; for (let i = 0; i < k.n; i++) if (k.K[i]) { k.K[i] = null; k.me.setMatrixAt(i, _m.makeScale(0, 0, 0)); } k.me.instanceMatrix.needsUpdate = true; }
    if (tam) { sNo = sDolu = 0; sGeo.setDrawRange(0, 0); yNo = yDolu = 0; yGeo.instanceCount = 0; }
  }

  return { kur, dunya, ortam, guncelle, temizle, ekle, TUR, toz, halka, kivilcim, damla, pul, parilti, duman, alev, patlama, carpma, surtunme, camKir, yereCakil, suSicra, camurSicra, lastikPat, elektrik, buzKir, konfeti, havaiFisek, tuzakSurekli, araba, arabaBitti, egzozPat, parca, enkaz, atesYak, atesSondur, isik, cakma, lastikIz, leke, yer, yerTam, araziToz,
    get sayi() { return say; }, get enkazlar() { return enkazlar; } };
})();
