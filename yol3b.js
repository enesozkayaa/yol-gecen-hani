// =============================================================
// Yol Geçen Hanı - YOL: asfalt, beton köprü gövdesi, ayaklar, çelik korkuluk, kapılar, levhalar, lambalar
// Ölçüler Dunya'nın orta çizgisinden okunur: görünen yol ile fizikteki yol birebir aynıdır.
// =============================================================

const Yol3B = (() => {
  const T = THREE, PI = Math.PI, { kis } = Dunya;
  const U = { zBasS: { value: 19 }, zBitS: { value: -99 }, zLamba: { value: 0 } };
  let M = null;

  // ================= Malzemeler =================
  const ASFALT = /* glsl */`{
	float v = vYol.x, hw = vYol.y, s = vYol.z, av = abs( v ), ke = hw - av, aa = fwidth( v ) + 0.004, as = fwidth( s ) + 0.004;
	vec4 zn = texture2D( zGurultu, vec2( s, v ) * 0.037 ), zn2 = texture2D( zGurultu, vec2( s * 0.8, v ) * 0.23 );
	float iz = exp( - pow( ( av - 2.5 ) / 0.8, 2.0 ) ) + 0.6 * exp( - pow( ( av - 0.9 ) / 0.6, 2.0 ) );
	diffuseColor.rgb *= ( 1.0 - iz * 0.20 * ( 0.4 + zn.r ) ) * ( 0.74 + 0.52 * zn.g ); roughnessFactor -= iz * 0.09;
	float ya = smoothstep( 0.52, 0.80, zn.a * 0.6 + zn2.r * 0.38 ); diffuseColor.rgb *= 1.0 - ya * 0.12;
	diffuseColor.rgb *= 1.0 - 0.45 * smoothstep( 0.16, 0.0, abs( abs( fract( s / 24.0 ) - 0.5 ) * 24.0 - 12.0 + 0.16 ) );
	diffuseColor.rgb = mix( diffuseColor.rgb, zToz * 0.55, smoothstep( 0.75, 0.0, ke ) * 0.35 * zn2.g );
	float asn = smoothstep( 0.27, 0.50, zn2.g * 0.62 + zn2.b * 0.30 - iz * 0.05 ) * ( 1.0 - zEk * 0.8 ), bm = 0.0; vec3 br = vec3( 0.66, 0.65, 0.61 );
	float ks = vYol.w;
	bm = smoothstep( 0.075 + aa, 0.075 - aa, abs( ke - 0.82 ) ) * ( 1.0 - vYol2.x );
	bm = max( bm, smoothstep( 0.07 + aa, 0.07 - aa, av ) * smoothstep( 0.0, as * 2.0, 1.7 - abs( fract( s / 9.0 ) * 9.0 - 1.8 ) ) * ( 1.0 - vYol2.x ) * step( 3.2, hw ) );
	if ( ks > 0.02 ) { float kk = smoothstep( 0.66 + aa, 0.66 - aa, ke ) * smoothstep( 0.3, 0.6, ks ), ks2 = smoothstep( 0.5 - as * 0.4, 0.5 + as * 0.4, abs( fract( s / 2.4 ) * 2.0 - 1.0 ) ); br = mix( br, mix( vec3( 0.52, 0.025, 0.018 ), vec3( 0.66, 0.65, 0.61 ), ks2 ), kk ); bm = max( bm, kk ); }
	if ( vYol2.x > 0.02 ) { float f = fract( ( s - av * 0.85 ) / 2.8 ), sr = smoothstep( 0.0, 0.03, f ) * smoothstep( 0.52, 0.49, f ); br = mix( vec3( 0.022 ), vec3( 0.74, 0.47, 0.02 ), sr ); bm = max( bm, vYol2.x * 0.96 ); }
	if ( vYol2.y < 1.2 ) { float dd = length( max( vec2( av - 2.1, vYol2.y ), 0.0 ) ), kb = smoothstep( 0.52 + aa, 0.52 - aa, dd ); br = mix( br, mix( vec3( 0.02 ), vec3( 0.76, 0.50, 0.02 ), smoothstep( 0.45, 0.55, abs( fract( ( s + v ) / 0.9 ) * 2.0 - 1.0 ) ) ), kb ); bm = max( bm, kb ); }
	if ( abs( vYol2.z ) < 1.05 ) { float ka = fwidth( vYol2.z ) + 0.01, kk = smoothstep( 1.0 + ka, 1.0 - ka, abs( vYol2.z ) ) * smoothstep( 0.25, 0.30, ke ); br = mix( br, mix( vec3( 0.026 ), vec3( 0.80, 0.55, 0.03 ), smoothstep( 0.5 - aa, 0.5 + aa, abs( fract( v / 1.3 + 0.25 ) * 2.0 - 1.0 ) ) ), kk ); bm = max( bm, kk ); }
	float bs = s - zBitS; if ( abs( bs ) < 1.5 && ke > 0.0 ) { vec2 q = floor( vec2( bs + 1.5, v + 60.0 ) / 0.75 ); br = mix( vec3( 0.018 ), vec3( 0.72 ), mod( q.x + q.y, 2.0 ) ); bm = max( bm, 0.97 ); }
	bs = s - zBasS; bm = max( bm, smoothstep( 0.22, 0.18, abs( bs ) ) * step( 0.9, ke ) );
	if ( s < zBasS + 0.5 ) for ( int i = 0; i < 6; i ++ ) { float od = mod( float( i ), 2.0 ), gx = zBasS - 4.3 - floor( float( i ) / 2.0 ) * 5.4 - od * 0.9 + 2.35, gz = od > 0.5 ? 2.4 : -2.4; vec2 q = abs( vec2( s - gx, v - gz ) ); bm = max( bm, max( step( q.x, 0.06 ) * step( q.y, 1.15 ), step( abs( q.y - 1.12 ), 0.05 ) * step( gx - s, 0.9 ) * step( 0.0, gx - s ) ) ); }
	bm *= 0.30 + 0.70 * asn; diffuseColor.rgb = mix( diffuseColor.rgb, br * ( 0.80 + 0.35 * zn2.r ), bm ); roughnessFactor = mix( roughnessFactor, 0.62, bm * 0.8 );
	if ( zIslak > 0.0 ) { float su = smoothstep( 0.50, 0.60, zn.r * 0.7 + zn2.g * 0.18 + iz * 0.10 ) * zIslak; diffuseColor.rgb *= 1.0 - 0.45 * zIslak; roughnessFactor = mix( roughnessFactor, 0.30, zIslak * 0.8 ); roughnessFactor = mix( roughnessFactor, 0.035, su ); normal = normalize( mix( normal, nonPerturbedNormal, max( su, zIslak * 0.4 ) ) );
		vec2 rp = vec2( s, v ) * 2.6, ri = floor( rp ); float rr = fract( sin( dot( ri, vec2( 12.99, 78.23 ) ) ) * 43758.5 ), rt = fract( zZaman * 1.5 + rr ), rd = length( fract( rp ) - 0.5 ); normal = normalize( normal + vec3( dFdx( rd ), dFdy( rd ), 0.0 ) * 14.0 * zYagmur * su * smoothstep( 0.05, 0.0, abs( rd - rt * 0.45 ) ) * ( 1.0 - rt ) ); }
	if ( zLamba > 0.0 ) { float ls = ( fract( s / 36.0 ) - 0.5 ) * 36.0, r2 = ls * ls + ( v - hw + 1.6 ) * ( v - hw + 1.6 ); totalEmissiveRadiance += diffuseColor.rgb * vec3( 1.0, 0.72, 0.42 ) * zLamba * 26.0 / ( ( r2 + 42.0 ) * ( r2 + 42.0 ) ) * 42.0; }
}`;
  function matKur() {
    if (M) return M;
    const yolEk = sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 zY; attribute vec3 zY2; varying vec4 vYol; varying vec3 vYol2;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vYol = zY; vYol2 = zY2;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vYol; varying vec3 vYol2; uniform float zBasS, zBitS, zLamba, zIslak, zYagmur;');
    };
    M = {
      asfalt: Doku.mat('asfalt', { boya: ASFALT, ekDerle: yolEk, anahtar: 'yol' }),
      beton: Doku.mat('beton', { kir: 0.85, renk: 0xe6e0d4, kose: true }),
      celik: Doku.mat('dovme', { metal: 0.85, puruz: 0.85, renk: 0xa9adb0, pas: 0.14, kose: true, olcek: 2 }),
      boyali: Doku.mat('boya', { kose: true, puruz: 0.55, kir: 0.4 }),
      lastik: Doku.mat('deri', { renk: 0x202022, puruz: 1.25, kose: true }),
      isik: new T.MeshStandardMaterial({ color: 0x222222, emissive: 0xffd9a0, emissiveIntensity: 0, roughness: 0.4 }),
      kedi: new T.MeshStandardMaterial({ color: 0xff3a1a, emissive: 0xff2a10, emissiveIntensity: 0.25, roughness: 0.25 }),
    };
    M.levha = new T.MeshStandardMaterial({ map: cevron(), roughness: 0.5, metalness: 0 });
    M.uyari = new T.MeshStandardMaterial({ map: uyariDoku(), roughness: 0.42, metalness: 0, alphaTest: 0.5 });
    for (const k in M) M[k].userData.paylasimli = true;
    return M;
  }
  function tuval(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }
  const cevron = () => tuval(256, 256, (g, w, h) => { g.fillStyle = '#e9e6de'; g.fillRect(0, 0, w, h); g.fillStyle = '#b3150f'; g.beginPath(); g.moveTo(20, 18); g.lineTo(118, 18); g.lineTo(226, 128); g.lineTo(118, 238); g.lineTo(20, 238); g.lineTo(128, 128); g.fill(); g.strokeStyle = '#8c8a84'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6); });
  // Üçgen uyarı levhaları (3x3): kasis, sağa viraj, sola viraj, devamlı viraj, çıkış, iniş, daralan yol, dikkat, arka yüz
  const uyariDoku = () => tuval(768, 768, g => {
    const uc = (k, renk, kalin, ic) => { g.lineJoin = 'round'; g.beginPath(); g.moveTo(128, 40); g.lineTo(224, 206); g.lineTo(32, 206); g.closePath(); g.strokeStyle = renk; g.lineWidth = kalin; g.stroke(); if (ic) { g.fillStyle = ic; g.fill(); } };
    const ok = (x, y, a) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, -26); g.lineTo(19, 6); g.lineTo(-19, 6); g.fill(); g.restore(); };
    const CIZ = [
      () => { g.beginPath(); g.moveTo(66, 192); g.lineTo(66, 180); g.arc(102, 180, 26, PI, 0); g.arc(154, 180, 26, PI, 0); g.lineTo(190, 180); g.lineTo(190, 192); g.fill(); },
      () => { g.beginPath(); g.moveTo(104, 196); g.lineTo(104, 164); g.bezierCurveTo(104, 138, 118, 134, 136, 122); g.stroke(); ok(142, 118, 0.95); },
      () => { g.beginPath(); g.moveTo(152, 196); g.lineTo(152, 164); g.bezierCurveTo(152, 138, 138, 134, 120, 122); g.stroke(); ok(114, 118, -0.95); },
      () => { g.beginPath(); g.moveTo(112, 198); g.bezierCurveTo(112, 176, 146, 176, 144, 156); g.bezierCurveTo(142, 138, 116, 140, 120, 116); g.stroke(); ok(121, 110, 0.12); },
      () => { g.beginPath(); g.moveTo(66, 192); g.lineTo(190, 192); g.lineTo(190, 142); g.fill(); g.font = '900 34px Overpass, Arial'; g.fillText('%12', 116, 142); },
      () => { g.beginPath(); g.moveTo(66, 192); g.lineTo(190, 192); g.lineTo(66, 142); g.fill(); g.font = '900 34px Overpass, Arial'; g.fillText('%12', 142, 142); },
      () => { for (const k of [-1, 1]) { g.beginPath(); g.moveTo(128 + k * 40, 196); g.lineTo(128 + k * 40, 174); g.lineTo(128 + k * 17, 144); g.lineTo(128 + k * 17, 110); g.stroke(); } },
      () => { g.beginPath(); g.moveTo(114, 92); g.lineTo(142, 92); g.lineTo(136, 160); g.lineTo(120, 160); g.fill(); g.beginPath(); g.arc(128, 180, 12, 0, 2 * PI); g.fill(); },
    ];
    for (let i = 0; i < 9; i++) { g.save(); g.translate(i % 3 * 256, (i / 3 | 0) * 256); if (i === 8) uc(0, '#5d6266', 46, '#5d6266'); else { uc(0, '#f1efe8', 46); uc(0, '#b80f0a', 38, '#f1efe8'); g.fillStyle = g.strokeStyle = '#0c0c0c'; g.lineWidth = 15; g.lineCap = 'butt'; g.textAlign = 'center'; g.textBaseline = 'middle'; CIZ[i](); } g.restore(); }
  });
  const UYARI = { tumsek: 0, kasis: 0, dalga: 0, engebeliSag: 0, engebeliSol: 0, sag: 1, sagSpiral: 1, alcalanSag: 1, firketeSag: 1, sarmal: 1, sol: 2, solSpiral: 2, alcalanSol: 2, firketeSol: 2, sarmalSol: 2, sViraj: 3, sVirajTers: -3, zikzak: 3, zikzakTers: -3, yukselenS: 3, yukselenSTers: -3, dagYolu: 3, dagYoluTers: -3, yokus: 4, kopru: 4, tepe: 4, deve: 4, inis: 5, dar: 6, atlama: 7, delikli: 7 };
  function uyarilar(d, C, F, hangi, g, boy) {
    const A = new Ag(), dik = new T.BoxGeometry(0.07, 1, 0.07), m4 = new T.Matrix4(), q = new T.Quaternion(), ek = new T.Vector3(0, 1, 0); let i = 0, on = null;
    for (const sg of d.yol.segmentler) {
      while (i < C.length - 1 && C[i].si < sg.si) i++; const k = UYARI[sg.tur], e = on; on = sg.tur; if (k === undefined || sg.tur === e || !hangi(sg.si) || C[i].bosluk || C[i - 1]?.bosluk) continue;      // aynısı arka arkaya gelirse levha tekrarlanmaz
      const p = C[i], f = F[i], h = p.w / 2 + 0.80, x = p.x + f.sx * h, z = p.z + f.sz * h, B = 0.62, c = Math.abs(k), yt = p.y + 2.28;
      m4.compose(new T.Vector3(x + p.fx * 0.05, p.y + 1.0, z + p.fz * 0.05), q.setFromAxisAngle(ek, -p.a), new T.Vector3(1, 3.2, 1)); boy.ekle(dik, m4, [0.42, 0.44, 0.46]);
      for (const y of [-1, 1]) { const cc = y < 0 ? c : 8, u0 = cc % 3 / 3, v0 = 1 - (Math.floor(cc / 3) + 1) / 3, b0 = A.P.length / 3, on2 = y < 0 ? 0 : 0.02; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const u = (y < 0 && k < 0 ? -a : a) * 0.5 + 0.5; A.nokta(x + f.sx * a * B + p.fx * on2, yt + b * B, z + f.sz * a * B + p.fz * on2, p.fx * y, 0, p.fz * y, u0 + u / 3, v0 + (b * 0.5 + 0.5) / 3); } if (y < 0) A.I.push(b0, b0 + 1, b0 + 3, b0, b0 + 3, b0 + 2); else A.I.push(b0, b0 + 3, b0 + 1, b0, b0 + 2, b0 + 3); }
    }
    if (A.I.length) { const m = new T.Mesh(A.geo(), M.uyari); m.castShadow = true; m.matrixAutoUpdate = false; g.add(m); }
  }
  function yaziDoku(yazi, zemin, renk, alt) {
    return tuval(2048, 384, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, zemin[0]); gr.addColorStop(1, zemin[1]); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      const k = 48; for (const y of [0, h - k]) for (let x = 0; x < w; x += k) for (const q of [0, 1]) { g.fillStyle = (x / k + q) % 2 ? '#101010' : '#f2f0ea'; g.fillRect(x, y + q * k / 2, k, k / 2); }
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '400 236px "Lilita One", "Arial Black", Impact, sans-serif'; g.lineWidth = 22; g.lineJoin = 'round'; g.strokeStyle = 'rgba(0,0,0,.55)'; g.strokeText(yazi, w / 2, h / 2 + 10); g.fillStyle = renk; g.fillText(yazi, w / 2, h / 2 + 10);
      g.font = '400 50px "Lilita One", "Arial Black", sans-serif'; g.fillStyle = 'rgba(255,255,255,.92)'; for (const s of [-1, 1]) { g.save(); g.translate(w / 2 + s * 800, h / 2 + 6); g.fillText(alt, 0, 0); g.restore(); }
    });
  }

  // ================= Şerit üretici =================
  // Kesit: orta çizgi boyunca [yan, yükseklik] noktaları süpürülür.
  class Ag {
    constructor(yol) { this.P = []; this.N = []; this.U = []; this.C = []; this.I = []; if (yol) { this.Y = []; this.Y2 = []; } }
    nokta(x, y, z, nx, ny, nz, u, v, c = 1) { const i = this.P.length / 3; this.P.push(x, y, z); this.N.push(nx, ny, nz); this.U.push(u, v); this.C.push(c, c, c); return i; }
    geo() {
      const g = new T.BufferGeometry(), n = this.P.length / 3; g.setAttribute('position', new T.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(this.U, 2)); g.setAttribute('color', new T.Float32BufferAttribute(this.C, 3));
      if (this.Y) { g.setAttribute('zY', new T.Float32BufferAttribute(this.Y, 4)); g.setAttribute('zY2', new T.Float32BufferAttribute(this.Y2, 3)); }
      g.setIndex(new T.BufferAttribute(n > 65535 ? new Uint32Array(this.I) : new Uint16Array(this.I), 1)); return g;
    }
    // başka bir geometriyi (konum, normal, uv, renk) ekle
    ekle(g, m4, c = [1, 1, 1]) { const b = this.P.length / 3, p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, v = new T.Vector3(), nm = new T.Matrix3().getNormalMatrix(m4); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m4); this.P.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); this.N.push(v.x, v.y, v.z); this.U.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0); this.C.push(...c); } if (g.index) for (const i of g.index.array) this.I.push(b + i); else for (let i = 0; i < p.count; i++) this.I.push(b + i); }
  }
  // Orta çizgideki noktanın çatısı: ileri eğim, yukarı ve sağ yön
  function cati(C) {
    const N = C.length, F = new Array(N);
    for (let i = 0; i < N; i++) { const a = C[Math.max(0, i - 1)], b = C[Math.min(N - 1, i + 1)], p = C[i], L = Math.hypot(b.x - a.x, b.z - a.z) || 1; let e = (b.y - a.y) / L; if (!!p.bosluk !== !!b.bosluk || !!p.bosluk !== !!a.bosluk) { const q = p.bosluk === a.bosluk ? a : b; e = (q === a ? p.y - a.y : b.y - p.y) / (Math.hypot(p.x - q.x, p.z - q.z) || 1); } const l = Math.hypot(1, e), fx = p.fx, fz = p.fz; F[i] = { ux: -fx * e / l, uy: 1 / l, uz: -fz * e / l, sx: -fz, sz: fx, e }; }
    return F;
  }
  function supur(A, C, F, i0, i1, kesit, o = {}) {      // kesit(i) → [[yan, yük, normalYan, normalYuk, uvV], …] (soldan sağa üst yüz)
    let on = null; const kol = kesit(i0).length;
    for (let i = i0; i <= i1; i++) {
      const p = C[i], f = F[i], k = kesit(i), b = A.P.length / 3;
      for (const [v, h, nv, nh, u] of k) { A.nokta(p.x + f.sx * v, p.y + h, p.z + f.sz * v, f.sx * nv + f.ux * nh, f.uy * nh, f.sz * nv + f.uz * nh, p.s, u, o.golge ? o.golge(v, h) : 1); if (A.Y) { A.Y.push(v, p.w / 2, p.s, o.kerb ? o.kerb(i) : 0); A.Y2.push(p.rampa ? 1 : 0, o.delik ? o.delik(p) : 9, o.kasis ? o.kasis(p) : 9); } }
      if (on !== null) for (let q = 0; q < kol - 1; q += o.cift ? 2 : 1) { const a = on + q, e = b + q; A.I.push(a, a + 1, e, a + 1, e + 1, e); }
      on = b;
    }
  }

  // Tümsek tepeleri: [yol boyunca yeri, boyalı bölgenin yarım genişliği]
  function tepeBul(d, C) {
    const L = []; let i = 0; for (const sg of d.yol.segmentler) { while (i < C.length && C[i].si < sg.si) i++; let s = C[i]?.s ?? 0; for (const t of Dunya.YOLLAR[sg.tur]?.seg || []) { const uz = t.don ? t.R * Math.abs(t.don) * PI / 180 : t.L; if (t.kasis) L.push([s + uz / 2, 1.55]); else if (t.dalga && t.dalga.A < 0.6) for (let k = 0; k < t.dalga.n; k++) L.push([s + (k + 0.5) * uz / t.dalga.n, 0.95]); s += uz; } }
    return L;
  }

  // ================= Yolun tamamı =================
  // hangi(si): bu parça bu gruba mı ait?   o.kart: kart resmi için sade kurulum
  function yap(d, hangi = () => true, o = {}) {
    matKur(); const g = new T.Group(), C = d.cizgi, N = C.length, F = cati(C), yol = d.yol;
    const asf = new Ag(1), bet = new Ag(), cel = new Ag(), boy = new Ag();
    const kiri = v => 1; const delikS = yol.delikler.map(k => { const r = C.filter(p => p.delik && Math.hypot(p.x - k.cx, p.z - k.cz) < 6).map(p => p.s); return [Math.min(...r), Math.max(...r) + Dunya.ADIM / 2]; });
    const dUz = p => { let e = 9; for (const [a, b] of delikS) e = Math.min(e, Math.max(a - p.s, p.s - b)); return e; };
    const tepeler = tepeBul(d, C), dKas = p => { let e = 9; for (const [t, y] of tepeler) { const u = (p.s - t) / y; if (Math.abs(u) < Math.abs(e)) e = u; } return e; };
    // kesintisiz parçalar (boşlukta bölünür)
    const par = []; let bas = -1;
    for (let i = 0; i < N - 1; i++) { const ic = !C[i].bosluk && hangi(C[i].si); if (ic && bas < 0) bas = i; if ((!ic || i === N - 2) && bas >= 0) { par.push([bas, ic ? i + 1 : i]); bas = -1; } }
    const kerb = i => { let e = 0; for (let j = Math.max(0, i - 2); j <= Math.min(N - 1, i + 2); j++) e = Math.max(e, Math.abs(C[j].egri || 0)); return kis(e * 26, 0, 1); };
    for (const [a, b] of par) {
      const delikli = i => C[i].delik ? C[i].delik : 0;
      // asfalt: delik varsa iki yana ayrılır
      let q = a; while (q < b) { const D = delikli(q); let e = q; while (e < b && delikli(e) === D) e++; const bit = e;
        if (!D) supur(asf, C, F, q, bit, i => { const h = C[i].w / 2; return [-1, -0.62, -0.2, 0.2, 0.62, 1].map(k => [h * k, 0, 0, 1, h * k]); }, { kerb, delik: dUz, kasis: dKas });
        else for (const s of [-1, 1]) supur(asf, C, F, q, bit, i => { const h = C[i].w / 2, k = [D, (D + h) / 2, h].map(x => x * s); if (s < 0) k.reverse(); return k.map(v => [v, 0, 0, 1, v]); }, { kerb, delik: dUz, kasis: dKas });
        q = bit; }
      // beton kenar kirişi ve kutu gövde
      const EN = 0.46;
      for (const s of [-1, 1]) {
        const cev = l => (s < 0 ? l.map(k => [-k[0], k[1], -k[2], k[3], k[4]]).reverse() : l);
        supur(bet, C, F, a, b, i => { const h = C[i].w / 2; return cev([[h, 0, -1, 0, 0], [h, 0.10, -1, 0, 0.1], [h, 0.10, 0, 1, 0.1], [h + EN, 0.10, 0, 1, 0.1 + EN], [h + EN, 0.10, 1, 0, 0.6], [h + EN, -0.62, 1, 0, 1.3], [h + EN, -0.62, 0.3, -0.95, 1.3], [h - 1.0, -0.86, 0.3, -0.95, 2.8]]); }, { golge: (v, y) => (y < -0.8 ? 0.62 : 1), cift: true });
        supur(bet, C, F, a, b, i => { const h = C[i].w / 2, D = delikli(i) || delikli(Math.max(a, i - 1)); if (D) return cev([[h - 1.0, -0.86, 0, -1, 0], [Math.max(D + 0.25, h - 1.4), -0.9, 0, -1, 0.4], [Math.max(D + 0.25, h - 1.4), -0.9, 0, -1, 0.4], [D, -0.62, -1, 0, 1], [D, -0.62, -1, 0, 1], [D, 0, -1, 0, 1.6]]); return cev([[h - 1.0, -0.86, 0.1, -1, 0], [h * 0.56, -1.0, 0.5, -0.85, h * 0.4], [h * 0.56, -1.0, 0.95, -0.3, h * 0.4], [h * 0.46, -2.15, 0.95, -0.3, h * 0.4 + 1.2], [h * 0.46, -2.15, 0, -1, h * 0.4 + 1.2], [0, -2.15, 0, -1, h * 0.86 + 1.2]]); }, { golge: (v, y) => (y < -2 ? 0.72 : y < -0.8 ? 0.58 : 0.8), cift: true });
      }
      // uç kapakları
      for (const [i, y] of [[a, -1], [b, 1]]) { const p = C[i], f = F[i], h = p.w / 2, k = [[-h - EN, 0.10], [-h, 0.10], [-h, 0], [h, 0], [h, 0.10], [h + EN, 0.10], [h + EN, -0.62], [h - 1, -0.86], [h * 0.56, -1], [h * 0.46, -2.15], [-h * 0.46, -2.15], [-h * 0.56, -1], [-h + 1, -0.86], [-h - EN, -0.62]], b0 = bet.P.length / 3; if (C[i].bosluk === undefined && i > 0 && i < N - 1 && !(C[i - 1].bosluk || C[i].bosluk || C[i + 1].bosluk) && !o.kart) continue;
        bet.nokta(p.x, p.y - 0.8, p.z, p.fx * y, 0, p.fz * y, 0, 0, 0.8); for (const [v, yy] of k) bet.nokta(p.x + f.sx * v, p.y + yy, p.z + f.sz * v, p.fx * y, 0, p.fz * y, v, yy, 0.9); for (let q = 0; q < k.length; q++) { const u = b0 + 1 + q, w = b0 + 1 + (q + 1) % k.length; if (y > 0) bet.I.push(b0, w, u); else bet.I.push(b0, u, w); } }
      // deliğin ön ve arka yüzü
      for (const k of yol.delikler) { const c = Math.cos(k.r), n = Math.sin(k.r); if (!C.slice(a, b).some(p => p.delik && Math.hypot(p.x - k.cx, p.z - k.cz) < 5)) continue; for (const y of [-1, 1]) { const b0 = bet.P.length / 3; for (const [v, h] of [[-k.hv, 0], [k.hv, 0], [-k.hv, -2.1], [k.hv, -2.1]]) bet.nokta(k.cx + c * k.hu * y - n * v, k.y + h, k.cz + n * k.hu * y + c * v, -c * y, 0, -n * y, v, h, h ? 0.45 : 0.9); if (y > 0) bet.I.push(b0, b0 + 2, b0 + 1, b0 + 1, b0 + 2, b0 + 3); else bet.I.push(b0, b0 + 1, b0 + 2, b0 + 1, b0 + 3, b0 + 2); } }
    }
    korkuluklar(d, C, F, hangi, cel, boy, o);
    if (!o.kart) { ayaklar(d, C, F, hangi, bet); if (!o.sade) { esyalar(d, C, F, hangi, g, cel, boy); uyarilar(d, C, F, hangi, g, boy); } }
    const ekle = (a, m, golge = true) => { if (!a.I.length) return; const x = new T.Mesh(a.geo(), m); x.castShadow = golge; x.receiveShadow = true; x.matrixAutoUpdate = false; g.add(x); return x; };
    const am = ekle(asf, M.asfalt); if (am) { am.name = 'yol'; am.userData.yol = 1; } ekle(bet, M.beton); ekle(cel, M.celik); ekle(boy, M.boyali);
    return g;
  }

  // Çelik W korkuluk: kiriş süpürülür, dikmeler tek tek konur
  const WP = (() => { const n = [[-0.155, 0.02], [-0.115, 0.075], [-0.055, 0.075], [-0.02, 0.02], [0.02, 0.02], [0.055, 0.075], [0.115, 0.075], [0.155, 0.02]]; return n; })();
  function korkuluklar(d, C, F, hangi, cel, boy, o) {
    const ray = d.yol.ray, dik = new T.BoxGeometry(0.09, 0.80, 0.13), kedi = new T.BoxGeometry(0.03, 0.09, 0.05), m4 = new T.Matrix4(), q = new T.Quaternion(), ek = new T.Vector3(0, 1, 0), bir = new T.Vector3(1, 1, 1);
    for (const s of [-1, 1]) {
      const bit = s < 0 ? 1 : 2; let bas = -1;
      for (let i = 0; i < C.length; i++) {
        const var1 = i < C.length - 1 && (ray[i] & bit) && hangi(C[i].si); if (var1 && bas < 0) bas = i;
        if (!var1 && bas >= 0) {
          const a = bas, b = i; bas = -1; if (b - a < 1) continue; const n = b - a;
          // kiriş: ön ve arka yüz; uçlar yere doğru iner
          for (const yz of [1, -1]) supur(cel, C, F, a, b, k => { const u = Math.min(k - a, b - k), al = n > 3 && u < 1 && !o.kart ? -0.32 : 0, h = C[k].w / 2 + 0.10; const l = WP.map(([y, c], w) => { const e = Math.max(0, w - 1), f = Math.min(7, w + 1), dy = WP[f][0] - WP[e][0], dc = WP[f][1] - WP[e][1], L = Math.hypot(dy, dc); return [s * (h + 0.08 - c - (yz < 0 ? -0.012 : 0)), 0.60 + y + al, -s * dy / L * yz, dc / L * yz, y]; }); return (s * yz > 0) ? l : l.slice().reverse(); });
          for (let k = a; k <= b; k += 2) { const p = C[k], h = p.w / 2 + 0.24, x = p.x + F[k].sx * s * h, z = p.z + F[k].sz * s * h; m4.compose(new T.Vector3(x, p.y + 0.44, z), q.setFromAxisAngle(ek, -p.a), bir); cel.ekle(dik, m4, [0.8, 0.8, 0.8]); if ((k - a) % 6 === 0) { m4.compose(new T.Vector3(p.x + F[k].sx * s * (h - 0.17), p.y + 0.60, p.z + F[k].sz * s * (h - 0.17)), q, bir); boy.ekle(kedi, m4, s > 0 ? [0.9, 0.08, 0.03] : [0.9, 0.9, 0.85]); } }
        }
      }
      // korkuluksuz kenarda kısa beyaz-siyah kenar dikmeleri (nerede bittiği görünsün)
      if (!o.kart) { let son = -99; for (let i = 2; i < C.length - 2; i++) { const p = C[i]; if (p.bosluk || p.rampa || !hangi(p.si) || (ray[i] & bit) || (ray[i - 1] & bit) || p.s - son < 9) continue; son = p.s; const h = p.w / 2 + 0.26, x = p.x + F[i].sx * s * h, z = p.z + F[i].sz * s * h; for (const [y, b, r] of [[0.40, 0.62, [0.85, 0.84, 0.80]], [0.80, 0.18, [0.04, 0.04, 0.04]], [0.95, 0.12, [0.85, 0.84, 0.80]]]) { m4.compose(new T.Vector3(x, p.y + y, z), q.setFromAxisAngle(ek, -p.a), new T.Vector3(0.7, b / 0.8, 0.9)); boy.ekle(dik, m4, r); } m4.compose(new T.Vector3(x - p.fx * 0.05, p.y + 0.8, z - p.fz * 0.05), q, bir); boy.ekle(kedi, m4, s > 0 ? [0.95, 0.10, 0.04] : [0.95, 0.95, 0.9]); } }
    }
  }

  // Beton ayaklar: yerden köprü gövdesine
  function ayaklar(d, C, F, hangi, bet) {
    const m4 = new T.Matrix4(); let son = -99;
    for (let i = 3; i < C.length - 2; i++) {
      const p = C[i]; if (p.s - son < 19 || p.bosluk || p.delikYakin || !hangi(p.si)) continue;
      // altından başka yol geçiyorsa oraya ayak dikme
      if (C.some(q => q.y < p.y - 3 && Math.hypot(q.x - p.x, q.z - p.z) < q.w / 2 + 2.3)) continue;
      const yer = Ortam.yuk(p.x, p.z) - 1.2, ust = p.y - 2.1, H = ust - yer; if (H < 1.5) continue; son = p.s;
      const h = p.w / 2, r = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), -p.a), yer4 = (x, y, z) => m4.compose(new T.Vector3(p.x + p.fx * x + F[i].sx * z, y, p.z + p.fz * x + F[i].sz * z), r, new T.Vector3(1, 1, 1));
      const a1 = 0.75 + Math.min(0.5, H / 80), b1 = Math.min(h * 0.5, 2.1), g = ayakGeo(H - 1.5, a1, b1); bet.ekle(g, yer4(0, yer, 0), [0.92, 0.92, 0.92]); g.dispose();
      const bas = baslik(a1, b1, h * 0.86); bet.ekle(bas, yer4(0, yer + H - 1.5, 0), [0.85, 0.85, 0.85]); bas.dispose();
      const tem = Sekil.kutu(a1 * 3.4, 1.1, b1 * 2.8, 0.08); bet.ekle(tem, yer4(0, yer + 1.35, 0), [0.8, 0.78, 0.74]); tem.dispose();
    }
  }
  // köşeleri yuvarlak dikdörtgen sütun (uv metre)
  function halkaYap(a, b, r, n = 4) { const l = []; for (const [sx, sz, t0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let i = 0; i <= n; i++) { const t = (t0 + i / n) * PI / 2; l.push([sx * (a - r) + Math.cos(t) * r, sz * (b - r) + Math.sin(t) * r, Math.cos(t), Math.sin(t)]); } l.push(l[0]); return l; }
  function katGeo(kat) {      // kat: [[y, a, b, r], …] arasına yüzey
    const P = [], N = [], Uv = [], I = []; const S = kat.map(([y, a, b, r]) => [y, halkaYap(a, b, r)]), n = S[0][1].length;
    S.forEach(([y, l]) => { let u = 0; l.forEach(([x, z, nx, nz], i) => { if (i) u += Math.hypot(x - l[i - 1][0], z - l[i - 1][1]); P.push(x, y, z); N.push(nx, 0, nz); Uv.push(u, y); }); });
    for (let k = 0; k < S.length - 1; k++) for (let i = 0; i < n - 1; i++) { const a = k * n + i, b = a + 1, c = a + n, e = c + 1; I.push(a, c, b, b, c, e); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(Uv, 2)); g.setIndex(I); return g;
  }
  const ayakGeo = (H, a, b) => katGeo([[0, a * 1.12, b * 1.06, 0.35], [H * 0.5, a * 1.04, b * 1.02, 0.35], [H, a, b, 0.35]]);
  const baslik = (a, b, B) => katGeo([[0, a, b, 0.35], [0.45, a * 1.04, b * 1.15, 0.32], [1.0, a * 1.16, B * 0.85, 0.2], [1.12, a * 1.18, B, 0.12], [1.55, a * 1.18, B, 0.12]]);

  // Lambalar, viraj levhaları, lastik duvarları, kapılar
  let lambaG = null, levhaG = null, lastikG = null;
  function esyalar(d, C, F, hangi, g, cel, boy) {
    const m4 = new T.Matrix4(), q = new T.Quaternion(), ek = new T.Vector3(0, 1, 0), bir = new T.Vector3(1, 1, 1), isik = [], lev = [];
    lambaG ??= Ortam.birlestir([Sekil.boru([[0, 0, 0], [0, 5.6, 0], [0, 7.0, -0.35], [0, 7.55, -1.4], [0, 7.62, -2.3]], t => 0.085 - 0.04 * t, { seg: 8, adim: 14 }), Sekil.kutu(0.30, 0.5, 0.30, 0.03).translate(0, 0.25, 0)]);
    let sonK = -1;
    for (let i = 1; i < C.length - 1; i++) {
      const p = C[i]; if (p.bosluk || !hangi(p.si)) continue;
      const k = Math.floor((p.s + 18) / 36); if (k !== sonK && p.s >= k * 36 - 18 + 18 - 0.8 && p.s > 5) { sonK = k; const h = p.w / 2 + 0.62; m4.compose(new T.Vector3(p.x + F[i].sx * h, p.y - 0.1, p.z + F[i].sz * h), q.setFromAxisAngle(ek, -p.a), bir); cel.ekle(lambaG, m4, [0.42, 0.45, 0.48]); isik.push(m4.clone().multiply(new T.Matrix4().makeTranslation(0, 7.58, -2.45))); }
      // keskin virajın dışına ok levhası
      if (Math.abs(p.egri || 0) > 1 / 19 && i % 5 === 0 && C[i + 2]?.egri && C[i - 2]?.egri) { const s = -Math.sign(p.egri), h = p.w / 2 + 0.36; lev.push([p.x + F[i].sx * s * h, p.y + 1.35, p.z + F[i].sz * s * h, p.a, s]); m4.compose(new T.Vector3(p.x + F[i].sx * s * (h + 0.06), p.y + 0.5, p.z + F[i].sz * s * (h + 0.06)), q.setFromAxisAngle(ek, -p.a), new T.Vector3(0.6, 2.4, 0.5)); boy.ekle(new T.BoxGeometry(0.09, 0.8, 0.13), m4, [0.45, 0.46, 0.47]); }
    }
    if (isik.length) { const b = new T.InstancedMesh(new T.BoxGeometry(0.24, 0.07, 0.62), M.isik, isik.length); isik.forEach((x, i) => b.setMatrixAt(i, x)); b.frustumCulled = false; g.add(b); }
    if (lev.length) { levhaG ??= new T.BoxGeometry(0.04, 0.78, 0.78); const b = new T.InstancedMesh(levhaG, [M.boyali, M.levha, M.boyali, M.boyali, M.boyali, M.boyali], lev.length); lev.forEach(([x, y, z, a, s], i) => { m4.compose(new T.Vector3(x, y, z), q.setFromAxisAngle(ek, -a - s * 0.35), new T.Vector3(1, 1, s)); b.setMatrixAt(i, m4); }); b.castShadow = true; b.frustumCulled = false; g.add(b); }
    // lastik duvarları
    const L = d.yol.lastikler.filter((l, i) => hangi(i ? C[C.length - 1].si : 0)); if (L.length) {
      lastikG ??= new T.TorusGeometry(0.33, 0.145, 10, 20).rotateX(PI / 2); const m = []; for (const l of L) for (let k = 0; k < 14; k++) for (let y = 0; y < 4; y++) for (const u of [-0.34, 0.34]) { const v = -l.hv + 0.42 + k * (l.hv * 2 - 0.84) / 13, [x, z] = Dunya.dunyaya(l.cx, l.cz, l.r, u + (Math.sin(k * 7 + y * 3) * 0.03), v); m.push([x, l.y0 + 0.145 + y * 0.285, z, (k + (u > 0)) % 4 < 2]); }
      const b = new T.InstancedMesh(lastikG, M.lastik, m.length), r = new T.Color(); m.forEach(([x, y, z, k], i) => { m4.makeRotationY(i * 1.7); m4.setPosition(x, y, z); b.setMatrixAt(i, m4); b.setColorAt(i, r.setScalar(k ? 1 : 1).setRGB(...(k ? [1, 1, 1] : [16, 1.4, 1.1]))); }); b.castShadow = b.receiveShadow = true; b.frustumCulled = false; g.add(b);
    }
    if (hangi(0)) kapi(g, C[Dunya.BASLA_I], 'BAŞLA', ['#1f7a3c', '#0d4a22'], '#ffffff', 'YOL GEÇEN HANI', d);
    if (hangi(C[d.bitisI].si)) kapi(g, C[d.bitisI], 'BİTİŞ', ['#b3201a', '#6d0f0c'], '#ffe27a', 'YOL GEÇEN HANI', d);
  }
  // Çelik kafes kapı: iki ayak, üst kiriş, iki yüzünde de okunan afiş
  const yaziDepo = {}; let kafesG = null;
  function kafes(B) {      // y boyunca uzanan 0.55'lik kafes direk
    const l = [], e = 0.24, cub = (a, b, r) => { const g = new T.CylinderGeometry(r, r, 1, 6, 1, true); const A = new T.Vector3(...a), D = new T.Vector3(...b).sub(A), L = D.length(); g.scale(1, L, 1); g.translate(0, L / 2, 0); g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), D.normalize())); g.translate(...a); l.push(g); };
    for (const [x, z] of [[-e, -e], [-e, e], [e, -e], [e, e]]) cub([x, 0, z], [x, B, z], 0.035);
    const n = Math.round(B / 0.62), K = [[-e, -e], [e, -e], [e, e], [-e, e]]; for (let i = 0; i < n; i++) for (let f = 0; f < 4; f++) { const a = K[f], b = K[(f + 1) % 4], y0 = i * B / n, y1 = (i + 1) * B / n; cub([a[0], i % 2 ? y1 : y0, a[1]], [b[0], i % 2 ? y0 : y1, b[1]], 0.016); }
    return Ortam.birlestir(l);
  }
  function kapi(g, p, yazi, zemin, renk, alt, d) {
    const k = new T.Group(), h = p.w / 2 + 0.95, H = 6.9; kafesG ??= {}; const dik = (kafesG.dik ??= kafes(H)), ust = (kafesG.ust ??= kafes(GEN()));
    function GEN() { return h * 2; }
    for (const s of [-1, 1]) { const m = new T.Mesh(dik, M.celik2 ||= Doku.ortak('metal', { metal: 0.6, puruz: 0.9, renk: 0x3a3f45 })); m.position.set(0, -0.3, s * h); m.castShadow = true; k.add(m); const t = new T.Mesh(Sekil.kutu(1.1, 0.5, 1.1, 0.04), M.beton); t.position.set(0, -0.35, s * h); k.add(t); }
    const u = new T.Mesh(ust, M.celik2); u.rotation.x = PI / 2; u.position.set(0, H - 0.35, -h); u.castShadow = true; k.add(u);
    const dk = (yaziDepo[yazi] ||= yaziDoku(yazi, zemin, renk, alt)), mt = (yaziDepo[yazi + 'm'] ||= Object.assign(new T.MeshStandardMaterial({ map: dk, roughness: 0.6, emissive: 0xffffff, emissiveMap: dk, emissiveIntensity: 0.06 }), { userData: { paylasimli: true } }));
    const w = Math.min(9.4, h * 2 - 1); for (const s of [-1, 1]) { const a = new T.Mesh(new T.PlaneGeometry(w, w * 0.1875), mt); a.position.set(s * 0.31, H - 0.42, 0); a.rotation.y = s * PI / 2; a.castShadow = s > 0; k.add(a); }
    // tepedeki projektörler ve yanlardaki bayraklar
    for (const s of [-1, 0, 1]) { const b = new T.Mesh(new T.BoxGeometry(0.3, 0.22, 0.42), M.isik); b.position.set(-0.45, H + 0.15, s * w * 0.36); k.add(b); }
    k.position.set(p.x, p.y, p.z); k.rotation.y = -p.a; g.add(k); k.name = 'kapi:' + yazi; return k;
  }

  // Yarı saydam ön izleme şeridi
  function hayalet(d, hangi, renk) {
    const A = new Ag(), C = d.cizgi, F = cati(C); let bas = -1; for (let i = 0; i < C.length; i++) { const ic = i < C.length - 1 && !C[i].bosluk && hangi(C[i].si); if (ic && bas < 0) bas = i; if (!ic && bas >= 0) { supur(A, C, F, bas, i, k => { const h = C[k].w / 2; return [[-h, 0.06, 0, 1, 0], [h, 0.06, 0, 1, 1]]; }); bas = -1; } }
    const m = new T.Mesh(A.geo(), new T.MeshBasicMaterial({ color: renk, transparent: true, opacity: 0.42, depthWrite: false, side: T.DoubleSide, toneMapped: false })); m.renderOrder = 5; return m;
  }
  function gece(x) { matKur(); U.zLamba.value = x; M.isik.emissiveIntensity = x * 14; M.kedi.emissiveIntensity = 0.25 + x; for (const k in yaziDepo) if (k.endsWith('m')) yaziDepo[k].emissiveIntensity = 0.06 + x * 0.5; }
  function cizgiler(d) { U.zBitS.value = d.cizgi[d.bitisI].s; U.zBasS.value = d.cizgi[Dunya.BASLA_I].s; }
  return { yap, hayalet, gece, cizgiler, matKur, Ag, cati, supur, tuval, get M() { return matKur(); }, U };
})();
