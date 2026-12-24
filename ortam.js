// =============================================================
// Yol Geçen Hanı - ÇEVRE: arazi, dağlar, göl, ağaçlar, kayalar, peri bacaları, balonlar, köy, yağmur
// Arazinin yüksekliği Dunya.yerY ile aynıdır: yoldan düşen araba gerçekten gördüğün yere çakılır.
// Hazır model / resim yok: yapraklar dahil her şey kodla üretilir.
// =============================================================

const Ortam = (() => {
  const T = THREE, PI = Math.PI;
  const { kis, yumusak, fbm2 } = Dunya;
  let kok = null, arazi = null, ad = null, d = null, bitki = null, balonlar = [], su = null, yagmur = null, uzakG = null;
  let M = {};                                     // paylaşılan malzemeler
  const rasgele = t => { let s = t | 0 || 1; return () => { s = (s + 0x6D2B79F5) | 0; let x = Math.imul(s ^ (s >>> 15), 1 | s); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; };

  // ================= Yola uzaklık ızgarası =================
  const U_H = 32;
  function uzaklikKur(yol) {
    const C = yol.cizgi; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const p of C) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
    const kutu = { x0, x1, z0, z1 }, pay = 1500; x0 -= pay; z0 -= pay; x1 += pay; z1 += pay;
    const nx = Math.ceil((x1 - x0) / U_H) + 1, nz = Math.ceil((z1 - z0) / U_H) + 1, D = new Float32Array(nx * nz).fill(1e9), nk = []; let son = -99;
    for (const p of C) if (p.s - son >= 9) { son = p.s; nk.push(p.x, p.z); }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = x0 + i * U_H, z = z0 + j * U_H; let e = 1e18; for (let k = 0; k < nk.length; k += 2) { const a = nk[k] - x, b = nk[k + 1] - z, q = a * a + b * b; if (q < e) e = q; } D[j * nx + i] = Math.sqrt(e); }
    uzakG = { x0, z0, x1, z1, nx, nz, D, kutu };
  }
  function uzaklik(x, z) { const g = uzakG, u = kis((x - g.x0) / U_H, 0, g.nx - 1.001), v = kis((z - g.z0) / U_H, 0, g.nz - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * g.nx + i; return (g.D[k] * (1 - a) + g.D[k + 1] * a) * (1 - b) + (g.D[k + g.nx] * (1 - a) + g.D[k + g.nx + 1] * a) * b; }
  // Uzaklaştıkça yükselen dağlar (yoldan düşen araba oraya varamaz, sadece görüntü)
  function dag(x, z, uz) {
    const k = yumusak(150, 950, uz); if (k <= 0) return 0;
    if (ad === 'kanyon') { const p = fbm2(x / 330 + 3, z / 330 + 8, 4), m = yumusak(0.47, 0.55, p) * 62 + yumusak(0.60, 0.66, p) * 45; return k * (m + 26 * fbm2(x / 90, z / 90, 3)); }
    let r = 1 - Math.abs(2 * fbm2(x / 460 + 9, z / 460 - 4, 5) - 1); r = r * r;
    return k * (r * 300 - 30) + yumusak(800, 1500, uz) * 40;
  }
  const yuk = (x, z) => { const uz = uzaklik(x, z); return Dunya.yerY(d, x, z) + (uz > 150 ? dag(x, z, uz) : 0); };

  // ================= Arazi =================
  function araziMat() {
    if (M.arazi) return M.arazi;
    const c = Doku.pisir('cimen'), t = Doku.pisir('toprak'), k = Doku.pisir('kaya');
    const m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 });
    m.userData.u = { tC: { value: c.map }, tCn: { value: c.normalMap }, tT: { value: t.map }, tTn: { value: t.normalMap }, tK: { value: k.map }, tKn: { value: k.normalMap }, zKanyon: { value: 0 }, zSuY: { value: Dunya.SU_Y } };
    m.onBeforeCompile = sh => {
      Gorsel.ortakEkle(sh); Object.assign(sh.uniforms, m.userData.u);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vDP, vDN;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vDP = position; vDN = normal;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', /* glsl */`#include <common>
varying vec3 vDP, vDN; uniform sampler2D tC, tCn, tT, tTn, tK, tKn, zGurultu; uniform float zKanyon, zSuY, zIslak;
vec3 zNorm; float zPur;`)
        .replace('#include <map_fragment>', /* glsl */`#include <map_fragment>
{
	vec3 n = normalize( vDN ); vec2 p = vDP.xz; float uz = length( vViewPosition );
	vec4 g1 = texture2D( zGurultu, p * 0.0029 ), g2 = texture2D( zGurultu, p * 0.013 + 0.3 ), g3 = texture2D( zGurultu, p * 0.061 );
	float egim = 1.0 - n.y, bas = 0.0;
	float kaya = smoothstep( 0.17, 0.30, egim + ( g2.r - 0.5 ) * 0.24 + ( g3.r - 0.5 ) * 0.10 );
	float top = smoothstep( 0.56, 0.72, g1.g * 0.5 + g2.b * 0.42 + g3.g * 0.14 + egim * 0.8 );
	// çimen (iki ölçek üst üste: döşeme tekrarı görünmesin)
	vec4 c1 = texture2D( tC, p / 7.0 ), c2 = texture2D( tC, vec2( p.y, - p.x ) / 23.0 ); vec4 cn = texture2D( tCn, p / 7.0 );
	vec4 t1 = texture2D( tT, p / 5.0 ), t2 = texture2D( tT, vec2( p.y, - p.x ) / 17.0 ), tn = texture2D( tTn, p / 5.0 );
	vec3 cim = mix( c1.rgb, c2.rgb, 0.45 ) * mix( vec3( 0.62, 0.70, 0.55 ), vec3( 1.10, 0.98, 0.80 ), smoothstep( 0.3, 0.7, g1.r ) ) * ( 0.55 + 0.72 * g2.g ) * ( 0.70 + 0.60 * g3.r );
	vec3 toz = mix( t1.rgb, t2.rgb, 0.45 ) * ( 0.58 + 0.6 * g2.g ) * ( 0.75 + 0.5 * g3.r );
	vec3 w = pow( abs( n ), vec3( 5.0 ) ); w /= w.x + w.y + w.z;
	vec4 kx = texture2D( tK, vDP.zy / 9.0 ), kz = texture2D( tK, vDP.xy / 9.0 ), ky = texture2D( tK, p / 9.0 );
	vec4 nx = texture2D( tKn, vDP.zy / 9.0 ), nz = texture2D( tKn, vDP.xy / 9.0 ), ny = texture2D( tKn, p / 9.0 );
	vec3 kay = kx.rgb * w.x + kz.rgb * w.z + ky.rgb * w.y; float kao = nx.b * w.x + nz.b * w.z + ny.b * w.y;
	kay *= 0.72 + 0.56 * g2.g;
	vec3 renk;
	if ( zKanyon > 0.5 ) {
		// Kapadokya tüfü: yükseklikle değişen krem / pembe / beyaz katmanlar
		float y = vDP.y + ( g2.r - 0.5 ) * 7.0 + ( g1.b - 0.5 ) * 14.0, f = fract( y / 13.0 ), f2 = fract( y / 3.7 + 0.3 );
		vec3 kat = mix( vec3( 0.66, 0.50, 0.36 ), vec3( 0.74, 0.42, 0.29 ), smoothstep( 0.35, 0.5, f ) * smoothstep( 0.92, 0.72, f ) ); kat = mix( kat, vec3( 0.83, 0.75, 0.62 ), smoothstep( 0.80, 0.95, f ) ); kat *= 0.86 + 0.24 * smoothstep( 0.2, 0.5, f2 );
		float lk = dot( kay, vec3( 0.33 ) ) / 0.36, lt = dot( toz, vec3( 0.33 ) ) / 0.24;
		vec3 kum = mix( vec3( 0.52, 0.39, 0.26 ), kat, 0.45 ) * lt; float ot = smoothstep( 0.58, 0.72, g1.g * 0.45 + g2.b * 0.35 + g3.b * 0.25 - egim * 1.4 ) * 0.62;
		renk = mix( kum, cim * vec3( 1.15, 0.98, 0.62 ), ot ); renk = mix( renk, kat * lk, kaya ); top = 1.0 - ot;
	} else {
		renk = mix( cim, toz, top * 0.85 ); renk = mix( renk, kay * vec3( 0.95, 0.97, 1.0 ), kaya );
		float kiyi = smoothstep( zSuY + 2.6, zSuY + 0.4, vDP.y + ( g3.r - 0.5 ) * 1.6 ); renk = mix( renk, toz * vec3( 0.62, 0.60, 0.56 ), kiyi ); top = max( top, kiyi );
		vec4 bx = texture2D( tK, vDP.zy / 74.0 ), bz = texture2D( tK, vDP.xy / 74.0 ); float bl = mix( bx.g, bz.g, w.z / ( w.x + w.z + 0.001 ) ), dz = smoothstep( 260.0, 480.0, uz );
		renk = mix( renk, renk * ( 0.35 + 2.2 * bl ), dz * max( kaya, 0.35 ) );
		float kar = smoothstep( 120.0, 165.0, vDP.y + ( g2.r - 0.5 ) * 70.0 + ( bl - 0.32 ) * 130.0 ) * smoothstep( 0.60, 0.30, egim + ( 0.36 - bl ) * 0.9 ); renk = mix( renk, vec3( 0.80, 0.84, 0.90 ), kar );
		float orman = smoothstep( 210.0, 330.0, uz ) * smoothstep( 0.44, 0.60, g2.r * 0.6 + g1.b * 0.45 ) * ( 1.0 - kar ) * smoothstep( 0.55, 0.30, egim ); renk = mix( renk, vec3( 0.045, 0.075, 0.032 ) * ( 0.6 + 0.9 * g3.r ), orman * 0.85 );
	}
	float yk = 1.0 - smoothstep( 60.0, 260.0, uz );
	vec2 mu = mix( cn.xy, tn.xy, top ) * 2.0 - 1.0; vec3 NU = n + vec3( mu.x, 0.0, mu.y ) * ( 0.35 + 0.65 * yk ) * ( 1.0 - kaya );
	vec3 NK = vec3( 0.0, nx.y * 2.0 - 1.0, nx.x * 2.0 - 1.0 ) * w.x + vec3( nz.x * 2.0 - 1.0, nz.y * 2.0 - 1.0, 0.0 ) * w.z + vec3( ny.x * 2.0 - 1.0, 0.0, ny.y * 2.0 - 1.0 ) * w.y;
	zNorm = normalize( NU + NK * kaya * 1.15 );
	renk *= mix( mix( cn.b, tn.b, top ), kao, kaya ) * 0.55 + 0.45;
	zPur = mix( 0.96, 0.90, kaya ); renk *= 1.0 - zIslak * 0.30; zPur -= zIslak * 0.22;
	diffuseColor.rgb = renk;
}`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = zPur;')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize( ( viewMatrix * vec4( zNorm, 0.0 ) ).xyz );');
    };
    m.customProgramCacheKey = () => 'arazi';
    m.userData.paylasimli = true; return (M.arazi = m);
  }
  // Bir karo: n×n göz, h metre aralık, kenarlarında aşağı sarkan etek
  function karo(x0, z0, n, h, alcalt) {
    const N = n + 3, Y = new Float32Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = x0 + (i - 1) * h, z = z0 + (j - 1) * h; Y[j * N + i] = yuk(x, z) - (alcalt ? alcalt(x, z) : 0); }
    const V = n + 1, top = V * V + V * 4, P = new Float32Array(top * 3), R = new Float32Array(top * 3), I = [];
    let mn = 1e9, mx = -1e9;
    const koy = (k, i, j, dus) => { const y = Y[(j + 1) * N + i + 1]; P[k * 3] = x0 + i * h; P[k * 3 + 1] = y - dus; P[k * 3 + 2] = z0 + j * h; const nx = Y[(j + 1) * N + i] - Y[(j + 1) * N + i + 2], nz = Y[j * N + i + 1] - Y[(j + 2) * N + i + 1], l = Math.hypot(nx, 2 * h, nz); R[k * 3] = nx / l; R[k * 3 + 1] = 2 * h / l; R[k * 3 + 2] = nz / l; mn = Math.min(mn, y - dus); mx = Math.max(mx, y); };
    for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) koy(j * V + i, i, j, 0);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * V + i, b = a + 1, c = a + V, e = c + 1; if ((i + j) & 1) I.push(a, c, b, b, c, e); else I.push(a, c, e, a, e, b); }
    let k = V * V; const ete = h * 1.2 + 1.5;
    for (const [fi, ters] of [[t => [t, 0], 0], [t => [t, n], 1], [t => [0, t], 1], [t => [n, t], 0]]) { const b0 = k; for (let t = 0; t < V; t++) { const [i, j] = fi(t); koy(k++, i, j, ete); if (t) { const [pi, pj] = fi(t - 1), a = pj * V + pi, b = j * V + i, c = b0 + t - 1, e = b0 + t; if (ters) I.push(a, c, b, b, c, e); else I.push(a, b, c, b, e, c); } } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(R, 3)); g.setIndex(top > 65535 ? new T.BufferAttribute(new Uint32Array(I), 1) : new T.BufferAttribute(new Uint16Array(I), 1));
    g.boundingSphere = new T.Sphere(new T.Vector3(x0 + n * h / 2, (mn + mx) / 2, z0 + n * h / 2), Math.hypot(n * h * 0.71, (mx - mn) / 2)); return g;
  }
  const KARO = 96;
  function araziKur() {
    if (arazi) { arazi.children.forEach(o => o.geometry.dispose()); arazi.removeFromParent(); }
    arazi = new T.Group(); arazi.name = 'arazi'; const mat = araziMat(), YK = 250;
    { const u = mat.userData.u, kk = Doku.pisir(ad === 'kanyon' ? 'tuf' : 'kaya'); u.zKanyon.value = ad === 'kanyon' ? 1 : 0; u.tK.value = kk.map; u.tKn.value = kk.normalMap; }
    const g = uzakG, i0 = Math.floor((g.kutu.x0 - YK) / KARO), i1 = Math.floor((g.kutu.x1 + YK) / KARO), j0 = Math.floor((g.kutu.z0 - YK) / KARO), j1 = Math.floor((g.kutu.z1 + YK) / KARO);
    const yakin = new Set();
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = i * KARO, z = j * KARO, uz = uzaklik(x + KARO / 2, z + KARO / 2); if (uz > YK) continue;
      yakin.add(i + ',' + j); const ince = uz < 120, geo = karo(x, z, ince ? 24 : 12, ince ? 4 : 8);
      const m = new T.Mesh(geo, mat); m.receiveShadow = true; m.castShadow = uz < 190; m.matrixAutoUpdate = false; arazi.add(m);
    }
    // uzak dağlar: tek kaba ağ; yakın karoların altında kalan yerleri aşağı çekilir
    const H = 48, x0 = Math.floor((g.x0 + 60) / KARO) * KARO, z0 = Math.floor((g.z0 + 60) / KARO) * KARO, n = Math.ceil(Math.max(g.x1 - g.x0, g.z1 - g.z0) / H) - 2;
    const ic = (x, z) => { for (const dx of [-24, 24]) for (const dz of [-24, 24]) if (!yakin.has(Math.floor((x + dx) / KARO) + ',' + Math.floor((z + dz) / KARO))) return 0; return 26; };
    const u = new T.Mesh(karo(x0, z0, Math.min(n, 100), H, ic), mat); u.receiveShadow = true; u.matrixAutoUpdate = false; u.name = 'uzak'; arazi.add(u);
    kok.add(arazi);
  }

  // ================= Yaprak dokuları (tuvale çizilir, saydam kenarları temizlenir) =================
  function yaprakDoku(ciz, w = 256, h = 256) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); ciz(g, w, h);
    const im = g.getImageData(0, 0, w, h), a = im.data; let r = 0, gg = 0, b = 0, n = 0;
    for (let i = 0; i < a.length; i += 4) if (a[i + 3] > 200) { r += a[i]; gg += a[i + 1]; b += a[i + 2]; n++; }
    r /= n || 1; gg /= n || 1; b /= n || 1; const o = new Uint8Array(a.length);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, j = ((h - 1 - y) * w + x) * 4, al = a[i + 3] / 255; o[j] = a[i] * al + r * (1 - al); o[j + 1] = a[i + 1] * al + gg * (1 - al); o[j + 2] = a[i + 2] * al + b * (1 - al); o[j + 3] = a[i + 3]; }
    const t = new T.DataTexture(o, w, h, T.RGBAFormat); t.colorSpace = T.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
  }
  const hsl = (h, s, l) => `hsl(${h},${s}%,${l}%)`;
  function ladinDali(g, w, h) {      // dibi altta, ucu üstte bir çam dalı: ana sap, yan sürgünler, iğneler
    const r = rasgele(5); g.lineCap = 'round';
    const surgun = (x, y, a, b, kal, isik) => {
      const n = Math.max(4, b / 3.6 | 0), N = []; let px = x, py = y; g.strokeStyle = '#3d2f22'; g.lineWidth = kal; g.beginPath(); g.moveTo(x, y);
      for (let i = 0; i < n; i++) { a += (r() - 0.5) * 0.06; px += Math.cos(a) * b / n; py += Math.sin(a) * b / n; g.lineTo(px, py); N.push([px, py, a, i / n]); } g.stroke();
      for (const [qx, qy, qa, t] of N) for (const s of [-1, 1]) for (let q = 0; q < 2; q++) { const ia = qa + s * (0.35 + r() * 0.75), ib = (7 + r() * 6) * (1 - t * 0.25); g.strokeStyle = hsl(78 + r() * 26, 24 + r() * 16, isik + 5 * t + r() * 9); g.lineWidth = 1.25 + r() * 0.5; g.beginPath(); g.moveTo(qx, qy); g.lineTo(qx + Math.cos(ia) * ib, qy + Math.sin(ia) * ib); g.stroke(); }
    };
    const H2 = h * 0.95;
    for (let y = 20; y < H2; y += 15 + r() * 5) { const t = y / H2, b = w * 0.45 * (1 - t) ** 0.75 * (0.72 + r() * 0.42) + 16; for (const s of [-1, 1]) if (r() < 0.95) { const a = -PI / 2 + s * (0.98 - t * 0.35 + (r() - 0.5) * 0.24), y0 = h - y + (r() - 0.5) * 8; surgun(w / 2, y0, a, b, 1.6, 11 + t * 8); if (b > 60) for (const k of [0.4, 0.66]) surgun(w / 2 + Math.cos(a) * b * k, y0 + Math.sin(a) * b * k, a - s * (0.6 + r() * 0.25), b * 0.36, 1.1, 13 + t * 8); } }
    surgun(w / 2, h - 2, -PI / 2, H2, 4, 14);
  }
  const yaprakObegi = (ton, doy, isik, sekil, sayi) => (g, w, h) => {
    const r = rasgele(9 + ton), uc = []; g.lineCap = 'round';
    for (let i = 0; i < 15; i++) { const a = i / 15 * 6.283 + r() * 0.4, b = (0.26 + r() * 0.20) * w; g.strokeStyle = '#40331f'; g.lineWidth = 2; g.beginPath(); g.moveTo(w / 2, h / 2); let px = w / 2, py = h / 2, aa = a; for (let k = 1; k <= 9; k++) { aa += (r() - 0.5) * 0.35; px += Math.cos(aa) * b / 9; py += Math.sin(aa) * b / 9; g.lineTo(px, py); uc.push([px, py, aa, k / 9]); } g.stroke(); }
    const L = []; for (let i = 0; i < sayi; i++) { const [x, y, a, t] = uc[r() * uc.length | 0]; L.push([x + (r() - 0.5) * 34, y + (r() - 0.5) * 34, a + (r() - 0.5) * 2.4, t, r()]); }
    L.forEach(([x, y, a, , q], i) => { const t = i / sayi, b = (10 + q * 8) * w / 512; g.save(); g.translate(x, y); g.rotate(a); g.scale(1, 0.55 + 0.45 * r()); g.fillStyle = hsl(ton + (r() - 0.5) * 22, doy + r() * 14, isik * (0.48 + 0.62 * t) + r() * 7); g.beginPath(); if (sekil) { g.moveTo(-b, 0); g.quadraticCurveTo(0, -b * 0.62, b, 0); g.quadraticCurveTo(0, b * 0.62, -b, 0); } else { g.moveTo(-b, 0); g.bezierCurveTo(-b * 0.5, -b * 0.95, b * 0.7, -b * 0.75, b, 0); g.bezierCurveTo(b * 0.7, b * 0.75, -b * 0.5, b * 0.95, -b, 0); } g.fill(); g.restore(); });
  };
  // Yaprak malzemesi: rüzgârda sallanır, güneşi arkadan geçirir, uzakta seyrelmez
  function yaprakMat(doku, o = {}) {
    const m = new T.MeshStandardMaterial({ map: doku, roughness: 0.85, metalness: 0, side: T.DoubleSide, alphaTest: 0.42, envMapIntensity: 0.7 });
    m.defines = { ZGECIR: (o.gecir ?? 0.55).toFixed(2) }; m.userData.u = { zLod: LOD, zUzakLod: { value: o.uzak ? 1 : 0 } };
    m.onBeforeCompile = sh => {
      Gorsel.ortakEkle(sh); Object.assign(sh.uniforms, m.userData.u);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float zZaman, zUzakLod; uniform vec4 zRuzgar, zLod;').replace('#include <begin_vertex>', `#include <begin_vertex>
	#ifdef USE_INSTANCING
	{ vec3 zi = instanceMatrix[ 3 ].xyz; float zf = dot( zi.xz, vec2( 0.13, 0.21 ) ), zh = position.y * 0.055; zh = zh * zh * zRuzgar.z;
	  transformed.x += ( sin( zZaman * 1.3 + zf ) * 0.22 + sin( zZaman * 3.1 + zf * 2.0 + position.y * 0.6 ) * 0.06 + 0.10 ) * zh; transformed.z += ( cos( zZaman * 1.1 + zf * 1.4 ) * 0.16 + sin( zZaman * 4.3 + position.x * 1.4 ) * 0.05 ) * zh;
	  if ( zUzakLod > 0.5 && distance( zi.xz, zLod.xz ) < zLod.w ) transformed *= 0.0; }
	#endif`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <alphatest_fragment>', '{ vec2 zdx = dFdx( vMapUv * 512.0 ), zdy = dFdy( vMapUv * 512.0 ); diffuseColor.a *= 1.0 + 0.30 * max( 0.0, 0.5 * log2( max( dot( zdx, zdx ), dot( zdy, zdy ) ) ) ); }\n#include <alphatest_fragment>')
        // iki yüzü de aynı ışık alsın: kabarık normaller kullanılıyor
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize( vNormal );');
    };
    m.customProgramCacheKey = () => 'yaprak'; m.userData.paylasimli = true; return m;
  }
  const LOD = { value: new T.Vector4(0, 0, 0, 62) };

  // ================= Ağaç modelleri =================
  // Kart: dipten uca eğilen yaprak yüzeyi. merkez verilirse normaller merkezden dışa bakar.
  function kartlar() { return { p: [], n: [], u: [], c: [], i: [] }; }
  function kartEkle(K, o, ileri, yan, boy, en, sark, golge, nMerkez) {
    const b = K.p.length / 3, S = 2;
    for (let s = 0; s <= S; s++) { const t = s / S, q = new T.Vector3().copy(o).addScaledVector(ileri, boy * t); q.y -= sark * t * t * boy; for (const k of [-0.5, 0.5]) { const v = q.clone().addScaledVector(yan, en * k); K.p.push(v.x, v.y, v.z); const n = v.clone().sub(nMerkez).normalize(); n.y += 0.35; n.normalize(); K.n.push(n.x, n.y, n.z); K.u.push(k + 0.5, t); const g = golge * (0.55 + 0.45 * t); K.c.push(g, g, g); } }
    for (let s = 0; s < S; s++) { const a = b + s * 2; K.i.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  function kartGeo(K) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(K.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(K.n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(K.u, 2)); g.setAttribute('color', new T.Float32BufferAttribute(K.c, 3)); g.setIndex(K.i); return g; }
  function ladin(tohum) {
    const r = rasgele(tohum), K = kartlar(), kat = 19;
    for (let s = 0; s < kat; s++) { const t = s / (kat - 1), y = 1.1 + t * 12.2, R = 3.3 * (1 - t) ** 0.86 + 0.36, n = Math.round(6 - t * 2), b = r() * 6.28;
      for (let k = 0; k < n; k++) { const a = b + k / n * 6.283 + (r() - 0.5) * 0.5, eg = 0.16 - 0.30 * (1 - t) + (r() - 0.5) * 0.22 + t * 0.45, i = new T.Vector3(Math.cos(a) * Math.cos(eg), Math.sin(eg), Math.sin(a) * Math.cos(eg)), ya = new T.Vector3(-Math.sin(a), (r() - 0.5) * 0.9, Math.cos(a)).normalize(), bo = R * (0.82 + r() * 0.36); kartEkle(K, new T.Vector3(0, y + (r() - 0.5) * 0.5, 0), i, ya, bo, bo * 0.86 + 0.25, 0.20, 0.66 + r() * 0.34, new T.Vector3(0, y - R * 0.7, 0)); } }
    // gövdeyi örten iç dallar ve tepe
    for (let k = 0; k < 9; k++) { const a = r() * 6.28, y = 1.6 + k * 1.25; kartEkle(K, new T.Vector3(0, y, 0), new T.Vector3(Math.cos(a) * 0.35, 1, Math.sin(a) * 0.35).normalize(), new T.Vector3(-Math.sin(a), 0, Math.cos(a)), 2.4, 2.1 * (1 - k / 13), 0, 0.42, new T.Vector3(0, y, 0)); }
    const tac = new T.Vector3(0, 12.7, 0); for (let k = 0; k < 3; k++) { const a = k * 2.1; kartEkle(K, tac, new T.Vector3(0, 1, 0), new T.Vector3(Math.cos(a), 0, Math.sin(a)), 2.0, 0.8, 0, 1, new T.Vector3(0, 12, 0)); }
    return { yaprak: kartGeo(K), govde: Sekil.silindir(0.04, 0.25, 13.6, 7), boy: 14.9, yari: 3.9 };
  }
  function yaprakli(tohum, { boy, ry, rx, my, kart, sayi, govde }) {
    const r = rasgele(tohum), K = kartlar(), mr = new T.Vector3(0, my, 0);
    for (let i = 0; i < sayi; i++) { const u = r() * 2 - 1, a = r() * 6.283, q = 0.30 + 0.70 * Math.cbrt(r()), s = Math.sqrt(1 - u * u), dis = new T.Vector3(Math.cos(a) * s, u, Math.sin(a) * s), yum = 1 + 0.22 * Math.sin(a * 3 + u * 4 + tohum), o = new T.Vector3(dis.x * rx * q * yum, my + u * ry * q * (u < 0 ? 0.82 : 1), dis.z * rx * q * yum);
      const ile = new T.Vector3(r() - 0.5, r() - 0.35, r() - 0.5).normalize().addScaledVector(dis, 0.55).normalize(), yan = new T.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).cross(ile).normalize(), b = kart * (0.8 + r() * 0.45); kartEkle(K, o.clone().addScaledVector(ile, -b / 2), ile, yan, b, b, 0.05, (0.42 + 0.58 * q ** 2.2) * (0.72 + 0.28 * (u * 0.5 + 0.5)) * 1.12, mr); }
    const p = [Sekil.boru([[0, -0.6, 0], [0.05, my * 0.35, 0.04], [0, my * 0.8, -0.05], [0.03, my + ry * 0.35, 0]], t => govde * (1 - t * 0.72), { seg: 7, adim: 6 })];
    for (let i = 0; i < 4; i++) { const a = i * 1.7 + r(), y = my * (0.5 + r() * 0.25); p.push(Sekil.boru([[0, y, 0], [Math.cos(a) * rx * 0.3, y + ry * 0.22, Math.sin(a) * rx * 0.3], [Math.cos(a) * rx * 0.62, y + ry * 0.5, Math.sin(a) * rx * 0.62]], t => govde * 0.45 * (1 - t * 0.7), { seg: 5, adim: 4 })); }
    return { yaprak: kartGeo(K), govde: birlestir(p), boy: my + ry + kart * 0.4, yari: rx + kart * 0.5 };
  }
  // Geometrileri tek geometride topla (konum, normal, uv)
  function birlestir(l) {
    let v = 0; const I = []; l = l.map(g => g.index ? g : (g.setIndex([...Array(g.attributes.position.count).keys()]), g)); const top = l.reduce((s, g) => s + g.attributes.position.count, 0), P = new Float32Array(top * 3), N = new Float32Array(top * 3), U = new Float32Array(top * 2);
    l.forEach(g => { P.set(g.attributes.position.array, v * 3); N.set(g.attributes.normal.array, v * 3); if (g.attributes.uv) U.set(g.attributes.uv.array.subarray ? g.attributes.uv.array.subarray(0, g.attributes.position.count * 2) : g.attributes.uv.array, v * 2); for (const i of g.index.array) I.push(i + v); v += g.attributes.position.count; g.dispose(); });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('uv', new T.BufferAttribute(U, 2)); g.setIndex(I); return g;
  }
  // Uzaktan görünen hâli: ağacın fotoğrafı iki çapraz levhaya konur
  function fotograf(tip) {
    const S = new T.Scene(), b = tip.boy, y = tip.yari, w = 256, h = 512, kam = new T.OrthographicCamera(-y, y, b, -0.4, 0.1, 60); kam.position.set(0, 0, 30); kam.lookAt(0, 0, 0); kam.position.set(0, 0, 30);
    const rt = tip.rt || new T.WebGLRenderTarget(w, h, { type: T.UnsignedByteType, colorSpace: T.SRGBColorSpace, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, samples: 4, anisotropy: 4 });
    const m1 = new T.MeshBasicMaterial({ map: tip.yMat.map, alphaTest: 0.4, side: T.DoubleSide, vertexColors: true, toneMapped: false }), m2 = new T.MeshBasicMaterial({ map: tip.gMat.map, color: tip.gMat.color, toneMapped: false });
    // kabuk dokusunun alfası pürüzlülüktür: saydam sanılmasın
    m2.onBeforeCompile = sh => { Gorsel.ortakEkle(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', 'diffuseColor.a = 1.0;\n#include <opaque_fragment>'); };
    S.add(new T.Mesh(tip.yaprak, m1), new T.Mesh(tip.govde, m2)); const ren = Gorsel.ren, tm = ren.toneMapping, ren0 = new T.Color(), al = ren.getClearAlpha(); ren.getClearColor(ren0);
    ren.toneMapping = T.NoToneMapping; ren.setClearColor(tip.kenar, 0); ren.setRenderTarget(rt); ren.autoClear = true; ren.render(S, kam); ren.setRenderTarget(null); ren.setClearColor(ren0, al); ren.toneMapping = tm; m1.dispose(); m2.dispose();
    rt.texture.userData = { paylasimli: true }; tip.rt = rt; return rt.texture;
  }
  function uzakGeo(tip) {
    const p = [], n = [], u = [], c = [], ix = [], y = tip.yari, b = tip.boy;
    for (const a of [0.3, 0.3 + PI / 2]) { const k = p.length / 3, cx = Math.cos(a), cz = Math.sin(a); for (const [s, t] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) { p.push(cx * y * s, -0.4 + (b + 0.4) * t, cz * y * s); const v = new T.Vector3(cx * s, 0.18 + 0.4 * t, cz * s).normalize(); n.push(v.x, v.y, v.z); u.push(s * 0.5 + 0.5, t); c.push(1, 1, 1); } ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setIndex(ix); return g;
  }
  let TIP = null;
  function tipKur() {
    if (TIP) return TIP;
    const dL = yaprakDoku(ladinDali, 512, 512), dM = yaprakDoku(yaprakObegi(82, 30, 27, 0, 620), 512, 512), dK = yaprakDoku(yaprakObegi(66, 36, 35, 1, 700), 512, 512), dC = yaprakDoku(yaprakObegi(56, 24, 33, 1, 620), 512, 512);
    const kabuk = Doku.ortak('kabuk', { renk: 0xffffff }), acik = Doku.ortak('kabuk', { renk: 0xd8d0c2 });
    const yap = (o, dk, g, kenar, gecir) => { o.yMat = yaprakMat(dk, { gecir }); o.yMat.vertexColors = true; o.gMat = g; o.kenar = kenar; return o; };
    TIP = {
      ladin: yap(ladin(3), dL, kabuk, 0x1c2a14, 0.35), mese: yap(yaprakli(7, { my: 5.6, ry: 3.0, rx: 3.3, kart: 2.2, sayi: 120, govde: 0.30 }), dM, kabuk, 0x3b4a1c, 0.6),
      kavak: yap(yaprakli(11, { my: 8.0, ry: 6.7, rx: 1.15, kart: 1.7, sayi: 118, govde: 0.22 }), dK, acik, 0x5d6626, 0.65), cali: yap(yaprakli(19, { my: 0.55, ry: 0.55, rx: 0.85, kart: 1.0, sayi: 26, govde: 0.05 }), dC, kabuk, 0x5c5830, 0.5),
    };
    for (const k in TIP) { const t = TIP[k]; t.ad = k; t.uMat = yaprakMat(fotograf(t), { gecir: 0.4, uzak: 1 }); t.uMat.vertexColors = true; t.uMat.alphaTest = 0.35; t.uMat.color.setScalar(0.66); t.uGeo = uzakGeo(t); }
    return TIP;
  }

  // ================= Bitki ve kaya dizilimi =================
  const AZAMI_YAKIN = { ladin: 150, mese: 90, kavak: 70, cali: 120 };
  function yolaYakin(x, z) {        // en yakın yol noktası: uzaklık ve yükseklik (üst üste yollarda en alçağı)
    let e = 1e9, y = 1e9; for (const p of d.cizgi) { const q = Math.abs(p.x - x) + Math.abs(p.z - z); if (q > 22) continue; const u = Math.hypot(p.x - x, p.z - z) - p.w / 2; if (u < e) e = u; if (u < 7) y = Math.min(y, p.y); } return [e, y];
  }
  function bitkiKur() {
    bitkiSil(); tipKur(); bitki = { g: new T.Group(), l: {}, uzak: {}, yakin: {} }; bitki.g.name = 'bitki';
    const A = Gorsel.A, r = rasgele(77), kan = ad === 'kanyon', H = 8.5, R = A.uzakAgac, K = uzakG.kutu, L = bitki.l; for (const k in TIP) L[k] = [];
    const renk = new T.Color(); let say = 0; const AZ = 5200 * A.agac;
    // aynı ağaçlar her seferinde aynı yerde: yer numarasından rastgele sayı üretilir
    for (let j = Math.floor((K.z0 - R) / H); j <= (K.z1 + R) / H; j++) for (let i = Math.floor((K.x0 - R) / H); i <= (K.x1 + R) / H; i++) {
      const h = rasgele(i * 73856093 ^ j * 19349663), s1 = h(), x = (i + 0.15 + h() * 0.7) * H, z = (j + 0.15 + h() * 0.7) * H, orman = Dunya.fbm2(x / 85 + 60, z / 85 - 20, 3), uz = uzaklik(x, z); if (uz > R) continue;
      let tip = null; const yy = A.agac * (uz > 150 ? 0.75 : 1);
      if (kan) { if (s1 < 0.10 * yy && orman > 0.5) tip = h() < 0.4 ? 'kavak' : 'mese'; else if (s1 < 0.42 * yy) tip = 'cali'; }
      else if (orman > 0.47) { if (s1 < 0.80 * yy * yumusak(0.45, 0.56, orman)) tip = h() < 0.76 ? 'ladin' : h() < 0.7 ? 'mese' : 'kavak'; } else if (s1 < 0.10 * yy) tip = h() < 0.6 ? 'mese' : 'cali'; else if (s1 < 0.20 * yy) tip = 'cali';
      if (!tip) continue;
      const y = yuk(x, z), eg = Math.hypot(yuk(x + 1.5, z) - y, yuk(x, z + 1.5) - y) / 1.5; if (eg > 0.85 || !kan && y < Dunya.SU_Y + 0.8) continue;
      let o = tip === 'cali' ? 0.7 + h() * 1.3 : 0.72 + h() * 0.62; const [e, ry] = yolaYakin(x, z), t = TIP[tip];
      if (e < t.yari * o * 0.8 + 0.6) { const pay = ry - 1.6 - y; if (e < 0.5 && pay < t.boy * o) continue; if (t.boy * o > pay) { o = pay / t.boy; if (o < 0.45) continue; } }
      const v = 0.78 + h() * 0.42; renk.setRGB(v * (0.94 + h() * 0.16), v, v * (0.9 + h() * 0.14)); L[tip].push({ x, y: y - 0.12, z, o, a: h() * 6.283, r: renk.clone() }); if (++say > AZ) break;
    }
    const m4 = new T.Matrix4(), q = new T.Quaternion(), ek = new T.Vector3(0, 1, 0), p = new T.Vector3(), s = new T.Vector3();
    for (const k in TIP) {
      const t = TIP[k], l = L[k]; if (!l.length) continue;
      const u = new T.InstancedMesh(t.uGeo, t.uMat, l.length); l.forEach((o, i) => { u.setMatrixAt(i, m4.compose(p.set(o.x, o.y, o.z), q.setFromAxisAngle(ek, o.a), s.setScalar(o.o))); u.setColorAt(i, o.r); });
      u.frustumCulled = false; u.castShadow = !!A.ormanGolge && k !== 'cali'; u.receiveShadow = false; bitki.uzak[k] = u; bitki.g.add(u);
      const n = Math.min(l.length, AZAMI_YAKIN[k]), y1 = new T.InstancedMesh(t.yaprak, t.yMat, n), y2 = new T.InstancedMesh(t.govde, t.gMat, n); y1.setColorAt(0, renk); [y1, y2].forEach(m => { m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; m.count = 0; bitki.g.add(m); }); bitki.yakin[k] = [y1, y2];
    }
    kayaKur(r); if (kan) periKur(); else koyKur();
    kok.add(bitki.g); LOD.value.set(1e9, 0, 0, 62);
  }
  function bitkiSil() { if (!bitki) return; bitki.g.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.userData.sil) o.geometry.dispose(); }); bitki.g.removeFromParent(); bitki = null; }
  function lodYenile(kam) {
    const v = LOD.value; if (!bitki || Math.hypot(kam.x - v.x, kam.z - v.z) < 7) return;
    const R = 62; v.set(kam.x, 0, kam.z, R); const m4 = new T.Matrix4(), q = new T.Quaternion(), ek = new T.Vector3(0, 1, 0), p = new T.Vector3(), s = new T.Vector3();
    for (const k in bitki.yakin) { const [a, b] = bitki.yakin[k]; let n = 0; for (const o of bitki.l[k]) { const dx = o.x - kam.x, dz = o.z - kam.z; if (dx * dx + dz * dz >= R * R || n >= a.instanceMatrix.count) continue; m4.compose(p.set(o.x, o.y, o.z), q.setFromAxisAngle(ek, o.a), s.setScalar(o.o)); a.setMatrixAt(n, m4); b.setMatrixAt(n, m4); a.setColorAt(n, o.r); n++; } a.count = b.count = n; a.instanceMatrix.needsUpdate = b.instanceMatrix.needsUpdate = true; a.instanceColor.needsUpdate = true; }
  }
  // Kayalar
  function kayaGeo(tohum, seg = 2) {
    const g = new T.IcosahedronGeometry(1, seg), P = g.attributes.position, r = rasgele(tohum), k = Array.from({ length: 7 }, () => new T.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize()), v = new T.Vector3();
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); let l = 1 + 0.22 * (Sekil.fbm(v.x * 1.6 + tohum, v.y * 1.6, v.z * 1.6) - 0.5) * 2; for (const n of k) { const q = v.dot(n); if (q > 0.62) l = Math.min(l, 0.62 / q * 1.05); } P.setXYZ(i, v.x * l, v.y * l * 0.78, v.z * l); }
    const y = Sekil.yumusat(g, 50) || g; const U = [], N = y.attributes.normal, Q = y.attributes.position; for (let i = 0; i < Q.count; i++) { const ax = Math.abs(N.getX(i)), ay = Math.abs(N.getY(i)), az = Math.abs(N.getZ(i)); if (ay > ax && ay > az) U.push(Q.getX(i) * 2.4, Q.getZ(i) * 2.4); else if (ax > az) U.push(Q.getZ(i) * 2.4, Q.getY(i) * 2.4); else U.push(Q.getX(i) * 2.4, Q.getY(i) * 2.4); } y.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); return y;
  }
  function kayaKur(r) {
    M.kayaG ??= [kayaGeo(3), kayaGeo(8), kayaGeo(15)]; const kan = ad === 'kanyon', mat = kan ? Doku.ortak('kaya', { renk: 0xe8c8a4, olcek: 0.5 }) : Doku.ortak('kaya', { renk: 0xffffff, olcek: 0.5 }), K = uzakG.kutu, n = Math.round(190 * Gorsel.A.agac), l = [[], [], []], m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler();
    for (let i = 0; i < n * 3 && l[0].length + l[1].length + l[2].length < n; i++) { const x = K.x0 - 130 + r() * (K.x1 - K.x0 + 260), z = K.z0 - 130 + r() * (K.z1 - K.z0 + 260), o = 0.5 + r() * r() * 3.4; if (uzaklik(x, z) > 170) continue; const y = yuk(x, z), [u, ry] = yolaYakin(x, z); if (u < o + 1 && ry - 1 < y + o) continue; q.setFromEuler(e.set((r() - 0.5) * 0.5, r() * 6.28, (r() - 0.5) * 0.5)); l[i % 3].push(m4.clone().compose(new T.Vector3(x, y + o * 0.12, z), q, new T.Vector3(o * (0.8 + r() * 0.5), o * (0.6 + r() * 0.5), o))); }
    l.forEach((a, k) => { if (!a.length) return; const m = new T.InstancedMesh(M.kayaG[k], mat, a.length); a.forEach((x, i) => m.setMatrixAt(i, x)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; bitki.g.add(m); });
  }

  // ================= Kapadokya: peri bacaları =================
  function periGeo(tohum, sapka) {
    const r = rasgele(tohum), seg = 18, kat = 16, P = [], U = [], I = [], f = 0.8 + r() * 0.5;
    const bic = t => sapka ? (1 - t) ** 0.75 * 0.34 + 0.10 + 0.05 * Math.sin(t * 9) : (1 - t ** 1.7) * 0.40 + 0.015;
    for (let k = 0; k <= kat; k++) { const t = k / kat; for (let s = 0; s <= seg; s++) { const a = s / seg * 6.2832, g = Sekil.fbm(Math.cos(a) * 1.7 + tohum, t * 5 * f, Math.sin(a) * 1.7), oluk = 0.045 * Math.cos(a * 7 + g * 6) * (1 - t), R = bic(t) * (0.78 + 0.5 * g) + oluk; P.push(Math.cos(a) * R, t, Math.sin(a) * R); U.push(a * 1.4, t * 5); } }
    for (let k = 0; k < kat; k++) for (let s = 0; s < seg; s++) { const a = k * (seg + 1) + s, b = a + 1, c = a + seg + 1, e = c + 1; I.push(a, c, b, b, c, e); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
  }
  function periKur() {
    M.peri ??= [[periGeo(4, 1), 1], [periGeo(9, 1), 1], [periGeo(14, 0), 0], [periGeo(21, 0), 0]]; M.sapka ??= kayaGeo(33);
    M.periMat ??= Doku.mat('tuf', { renk: 0xffffff, olcek: 0.45, anahtar: 'peri', boya: /* glsl */`
	{ vec3 zq = cameraPosition + ( vec4( - vViewPosition, 0.0 ) * viewMatrix ).xyz; float zf = fract( zq.y / 11.0 + texture2D( zGurultu, zq.xz * 0.02 ).r * 0.4 ), zl = dot( diffuseColor.rgb, vec3( 0.33 ) ) / 0.33;
	  vec3 zk = mix( vec3( 0.78, 0.68, 0.54 ), vec3( 0.76, 0.52, 0.38 ), smoothstep( 0.35, 0.55, zf ) * smoothstep( 0.95, 0.7, zf ) ); diffuseColor.rgb = zk * mix( 1.0, zl, 0.75 ); }` });
    M.periMat.userData.paylasimli = true; M.oyuk ??= new T.MeshStandardMaterial({ color: 0x1a120c, roughness: 1 }); M.oyuk.userData.paylasimli = true;
    const r = rasgele(5), K = uzakG.kutu, l = [[], [], [], []], s = [], oy = [], m4 = new T.Matrix4(), q = new T.Quaternion(), ek = new T.Vector3(0, 1, 0); let n = 0; const AZ = Math.round(130 * Gorsel.A.agac);
    for (let i = 0; i < 1500 && n < AZ; i++) { const x = K.x0 - 190 + r() * (K.x1 - K.x0 + 380), z = K.z0 - 190 + r() * (K.z1 - K.z0 + 380), uz = uzaklik(x, z); if (uz > 240 || Dunya.fbm2(x / 70 + 4, z / 70 + 90, 3) < 0.46) continue;
      let h = 13 + r() * r() * 34; const [e, ry] = yolaYakin(x, z), y = yuk(x, z), R = h * 0.5; if (e < R + 2.5) { if (ry - 3 - y < 8) continue; if (e < 3) h = Math.min(h, ry - 3 - y); else if (e < R) continue; }
      const k = Math.floor(r() * 4), gen = h * (0.75 + r() * 0.5); q.setFromAxisAngle(ek, r() * 6.28); l[k].push(m4.clone().compose(new T.Vector3(x, y - 1.2, z), q, new T.Vector3(gen, h, gen))); n++;
      if (k < 2) { const b = gen * 0.21; s.push(m4.clone().compose(new T.Vector3(x, y - 1.2 + h * 0.99, z), q, new T.Vector3(b * 1.1, b * 0.85, b))); }
      if (r() < 0.45) for (let w = 0, c = 1 + (r() * 4 | 0); w < c; w++) { const a = r() * 6.28, t = 0.16 + r() * 0.34, ra = gen * ((k < 2 ? (1 - t) ** 0.75 * 0.34 + 0.10 : (1 - t ** 1.7) * 0.40) * 1.0); oy.push(m4.clone().compose(new T.Vector3(x + Math.cos(a) * ra, y - 1.2 + h * t, z + Math.sin(a) * ra), new T.Quaternion().setFromAxisAngle(ek, -a + PI / 2), new T.Vector3(0.55, 0.85 + r() * 0.4, 0.5))); } }
    const koy = (geo, mat, a) => { if (!a.length) return; const m = new T.InstancedMesh(geo, mat, a.length); a.forEach((x, i) => m.setMatrixAt(i, x)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; bitki.g.add(m); };
    l.forEach((a, k) => koy(M.peri[k][0], M.periMat, a)); koy(M.sapka, Doku.ortak('kaya', { renk: 0x8a7466, olcek: 0.4 }), s); M.oyukG ??= new T.SphereGeometry(1, 10, 8); koy(M.oyukG, M.oyuk, oy);
  }
  // ================= Köy: kiremit çatılı evler ve bir cami =================
  function koyKur() {
    M.ev ??= (() => { const Y = new Sekil.Yapi(), y = Sekil.yer, dv = new T.Color(1, 1, 1); Y.ekle(Sekil.kutu(8, 5.4, 6.6, 0.05), y(0, 2.7, 0), dv); const k = new T.Color(0.10, 0.12, 0.15), b = new T.Color(0.42, 0.28, 0.17);
      for (const s of [-1, 1]) for (const yy of [1.6, 3.9]) for (const x of [-2.5, 0, 2.5]) { if (yy < 2 && x === 0 && s > 0) continue; Y.ekle(Sekil.kutu(1.0, 1.25, 0.12, 0.02), y(x, yy, s * 3.3), k); Y.ekle(Sekil.kutu(1.25, 0.10, 0.22, 0.02), y(x, yy - 0.72, s * 3.32), b); } Y.ekle(Sekil.kutu(1.1, 2.1, 0.14, 0.02), y(0, 1.05, 3.3), b); return Y.bitir(); })();
    M.cati ??= (() => { const S = [[-4.9, 0], [4.9, 0], [0, 2.5]], g = Sekil.uzat(S.map(([a, b]) => [a, b]), 8.6, 0.03); g.rotateY(PI / 2); g.translate(0, 5.35, 0); return g; })();
    const dv = Doku.ortak('beton', { renk: 0xf4ead8, kose: true, kir: 0.6 }), ct = Doku.ortak('kabuk', { renk: 0xe08a62, olcek: 0.8, kir: 0.5 }), r = rasgele(13), K = uzakG.kutu, ev = [], m4 = new T.Matrix4(), q = new T.Quaternion(), ek = new T.Vector3(0, 1, 0);
    // köy için yola yakın, düze yakın bir yer ara
    let en = null, ep = 1e9; for (let i = 0; i < 160; i++) { const x = K.x0 - 60 + r() * (K.x1 - K.x0 + 120), z = K.z0 - 60 + r() * (K.z1 - K.z0 + 120), uz = uzaklik(x, z); if (uz < 34 || uz > 130) continue; const y = yuk(x, z); if (y < Dunya.SU_Y + 3) continue; let eg = 0; for (const [a, b] of [[22, 0], [-22, 0], [0, 22], [0, -22]]) eg += Math.abs(yuk(x + a, z + b) - y); const p = eg + Math.abs(uz - 60) * 0.12; if (p < ep) { ep = p; en = [x, z]; } }
    if (!en) return;
    for (let i = 0; i < 26; i++) { const a = r() * 6.28, u = 13 + r() * 46, x = en[0] + Math.cos(a) * u, z = en[1] + Math.sin(a) * u; if (yolaYakin(x, z)[0] < 9 || ev.some(e => Math.hypot(e[0] - x, e[1] - z) < 13)) continue; const y = yuk(x, z); if (y < Dunya.SU_Y + 2) continue; ev.push([x, z, y, r() * 6.28, 0.8 + r() * 0.35]); }
    const a = new T.InstancedMesh(M.ev, dv, ev.length), b = new T.InstancedMesh(M.cati, ct, ev.length), rk = new T.Color(); ev.forEach((e, i) => { m4.compose(new T.Vector3(e[0], e[2] - 0.5, e[1]), q.setFromAxisAngle(ek, e[3]), new T.Vector3(e[4], e[4], e[4])); a.setMatrixAt(i, m4); b.setMatrixAt(i, m4); a.setColorAt(i, rk.setHSL(0.09 + r() * 0.03, 0.25 + r() * 0.3, 0.72 + r() * 0.2)); });
    [a, b].forEach(m => { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; bitki.g.add(m); });
    // cami
    const Y = new Sekil.Yapi(), y = Sekil.yer, bj = new T.Color(0.93, 0.88, 0.78), kr = new T.Color(0.33, 0.40, 0.45), kk = new T.Color(0.12, 0.14, 0.17), al = new T.Color(0.85, 0.66, 0.25);
    Y.ekle(Sekil.kutu(12, 7, 12, 0.08), y(0, 3.5, 0), bj); Y.ekle(Sekil.silindir(5.1, 5.3, 1.6, 24), y(0, 7, 0), bj); Y.ekle(new T.SphereGeometry(5.1, 28, 12, 0, 6.2832, 0, PI / 2), y(0, 8.6, 0, 0, 0, 0, [1, 0.86, 1]), kr); Y.ekle(Sekil.silindir(0.02, 0.1, 1.4, 6), y(0, 13, 0), al);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) Y.ekle(new T.SphereGeometry(1.7, 16, 8, 0, 6.2832, 0, PI / 2), y(sx * 4.2, 7, sz * 4.2), kr); for (const s of [0, 1, 2, 3]) for (const x of [-3.4, 0, 3.4]) { const c = Math.cos(s * PI / 2), n = Math.sin(s * PI / 2); Y.ekle(Sekil.kutu(1.3, 2.6, 0.2, 0.05), y(c * x + n * 6, 3.4, -n * x + c * 6, 0, s * PI / 2, 0), kk); }
    Y.ekle(Sekil.torna([[1.25, 0], [1.25, 6], [0.95, 7.4], [0.86, 19], [1.6, 19.8], [1.6, 20.8], [0.82, 20.8], [0.80, 25.2], [1.0, 25.4], [0.05, 31.5]], 16), y(8.4, 0, 5), bj); const cg = Y.bitir(); const cam = new T.Mesh(cg, dv); cam.position.set(en[0], yuk(en[0], en[1]) - 0.6, en[1]); cam.castShadow = cam.receiveShadow = true; cam.userData.sil = 1; bitki.g.add(cam);
  }

  // ================= Balonlar (Kapadokya) =================
  function balonKur() {
    balonlar.forEach(b => b.removeFromParent()); balonlar = []; if (ad !== 'kanyon') return;
    M.balonG ??= (() => { const n = []; for (let i = 0; i <= 22; i++) { const t = i / 22, a = t * PI; const r = Math.sin(a * 0.93 + 0.10) ** 0.82 * 7.4 * (t < 0.5 ? 1 : 1 - 0.0 * t); n.push([Math.max(0.05, t > 0.97 ? r * 0.9 : r), 8.2 - Math.cos(a) * -8.2 * 1 - 0]); } const p = []; for (let i = 0; i <= 26; i++) { const t = i / 26, y = 3.0 + t * 17.5, r = t < 0.42 ? 1.5 + 6.3 * Math.sin(t / 0.42 * PI / 2) ** 0.92 : 7.8 * Math.sqrt(Math.max(0, 1 - ((t - 0.42) / 0.58) ** 2.3)); p.push([Math.max(0.02, r), y]); } const g = Sekil.torna(p, 48); return g; })();
    M.sepetG ??= (() => { const Y = new Sekil.Yapi(), y = Sekil.yer, s = new T.Color(0.42, 0.26, 0.13); Y.ekle(Sekil.kutu(1.7, 1.15, 1.7, 0.08), y(0, 0.57, 0), s); for (const a of [-1, 1]) for (const b of [-1, 1]) Y.ekle(Sekil.boru([[a * 0.8, 1.1, b * 0.8], [a * 1.0, 3.1, b * 1.0]], 0.03, { seg: 4, adim: 1 }), null, s); return Y.bitir(); })();
    const RN = [[0.75, 0.10, 0.08, 0.95, 0.78, 0.2], [0.10, 0.25, 0.62, 0.92, 0.92, 0.88], [0.92, 0.45, 0.06, 0.55, 0.05, 0.10], [0.08, 0.45, 0.36, 0.95, 0.85, 0.4], [0.45, 0.10, 0.50, 0.95, 0.55, 0.65], [0.92, 0.80, 0.12, 0.15, 0.30, 0.65]], r = rasgele(31), K = uzakG.kutu;
    for (let i = 0; i < 15; i++) {
      const [a, b, c, e, f, g] = RN[i % 6], mat = Doku.mat('kumas', { olcek: 6, cift: true, gecir: 0.5, puruz: 0.75, anahtar: 'balon', u: { zB1: { value: new T.Color(a, b, c) }, zB2: { value: new T.Color(e, f, g) }, zAlev: { value: 0 }, zDs: { value: i % 3 } }, ekDerle: sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 zB1, zB2; uniform float zAlev, zDs; varying vec3 vB;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * vec3( 1.0, 0.62, 0.28 ) * zAlev * smoothstep( 16.0, 3.0, vB.y );').replace('#include <map_fragment>', '#include <map_fragment>\n { float a = atan( vB.z, vB.x ) / 6.2831853 * 16.0, y = vB.y; float m = zDs < 0.5 ? step( 0.5, fract( a * 0.5 ) ) : zDs < 1.5 ? step( 0.5, fract( a * 0.5 + floor( y / 2.4 ) * 0.5 ) ) : step( 9.0, y ) * step( y, 12.5 ); diffuseColor.rgb *= mix( zB1, zB2, m ); diffuseColor.rgb *= 0.86 + 0.14 * abs( sin( a * 3.14159 ) ); }'); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vB;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vB = position;'); } });
      const o = new T.Group(), z = new T.Mesh(M.balonG, mat), s = new T.Mesh(M.sepetG, Doku.ortak('kabuk', { kose: true, renk: 0xffffff, olcek: 0.4 })); z.castShadow = true; o.add(z, s); let x = 0, zz = 0; for (let k = 0; k < 20; k++) { x = K.x0 - 140 + r() * (K.x1 - K.x0 + 280); zz = K.z0 - 140 + r() * (K.z1 - K.z0 + 280); if (uzaklik(x, zz) > 32) break; }
      o.position.set(x, 24 + r() * 72, zz); o.scale.setScalar(0.85 + r() * 0.5); o.userData = { y: o.position.y, f: r() * 9, mat, alev: r() * 6 }; kok.add(o); balonlar.push(o);
    }
  }

  // ================= Göl =================
  function suKur() {
    if (su) su.visible = ad === 'vadi'; if (su || ad !== 'vadi') return;
    const m = new T.MeshStandardMaterial({ color: 0x0c2a2c, roughness: 0.06, metalness: 0, envMapIntensity: 1.25 });
    m.onBeforeCompile = sh => { Gorsel.ortakEkle(sh); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSP;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vSP = ( modelMatrix * vec4( position, 1.0 ) ).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSP; uniform sampler2D zGurultu;').replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
	{ vec2 p = vSP.xz, e = vec2( 0.004, 0.0 ); float t = zZaman; vec2 a = p * 0.031 + t * vec2( 0.010, 0.006 ), b = p * 0.087 - t * vec2( 0.009, 0.014 );
	  float h = texture2D( zGurultu, a ).r + texture2D( zGurultu, b ).g * 0.5, hx = texture2D( zGurultu, a + e ).r + texture2D( zGurultu, b + e ).g * 0.5, hz = texture2D( zGurultu, a + e.yx ).r + texture2D( zGurultu, b + e.yx ).g * 0.5;
	  float uz = 1.0 / ( 1.0 + length( vViewPosition ) * 0.006 ); vec3 n = normalize( vec3( ( h - hx ) * 1.5 * uz, 1.0, ( h - hz ) * 1.5 * uz ) ); normal = normalize( ( viewMatrix * vec4( n, 0.0 ) ).xyz ); }`); };
    su = new T.Mesh(new T.PlaneGeometry(5000, 5000), m); su.rotation.x = -PI / 2; su.position.y = Dunya.SU_Y; su.receiveShadow = true; su.name = 'su'; kok.add(su);
  }

  // ================= Yağmur =================
  function yagmurKur() {
    const N = 2600, g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2]);
    const a = new Float32Array(N * 4); for (let i = 0; i < a.length; i++) a[i] = Math.random(); g.setAttribute('zT', new T.InstancedBufferAttribute(a, 4)); g.instanceCount = N;
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { zZaman: Gorsel.ORTAK.zZaman, zHiz: { value: new T.Vector3() }, zGuc: { value: 1 } }, vertexShader: `attribute vec4 zT; uniform float zZaman; uniform vec3 zHiz; varying float vA; varying vec2 vU;
void main() { vec3 B = vec3( 34.0, 22.0, 34.0 ); float h = 19.0 + zT.w * 5.0; vec3 v = vec3( 1.6, - h, 0.9 ); vec3 p = zT.xyz * B + v * zZaman; vec3 o = cameraPosition - B * 0.5; p = mod( p - o, B ) + o;
	vec3 y = normalize( v - zHiz ); float boy = 0.55 + length( zHiz ) * 0.018; vec3 g = normalize( cross( y, cameraPosition - p ) ); vec3 w = p + y * position.y * boy + g * position.x * 0.0085; vU = position.xy; float u = length( p - cameraPosition ); vA = smoothstep( 1.0, 4.0, u ) * smoothstep( 17.0, 9.0, u ); gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }`,
      fragmentShader: 'varying float vA; varying vec2 vU; uniform float zGuc; void main() { gl_FragColor = vec4( vec3( 0.66, 0.72, 0.80 ) * 0.9, vA * 0.30 * zGuc * ( 1.0 - abs( vU.x ) ) * sin( vU.y * 3.14159 ) ); }' });
    yagmur = new T.Mesh(g, m); yagmur.frustumCulled = false; yagmur.renderOrder = 50; yagmur.visible = false; return yagmur;
  }

  // ================= Dışarıya =================
  function kur(sahne) { kok = new T.Group(); kok.name = 'ortam'; kok.userData.kalici = true; sahne.add(kok); }
  // Yol değişince araziyi yeniden biçimle. bitkiler: ağaçları da yeniden diz (pahalı olan kısım)
  function yolaGore(dunya, bitkiler = true) {
    const yeniOrtam = ad !== dunya.ortam; d = dunya; ad = dunya.ortam; uzaklikKur(d.yol); araziKur(); suKur(); if (bitkiler || yeniOrtam || !bitki) bitkiKur(); if (yeniOrtam || !balonlar.length) balonKur();
  }
  function guncelle(dt, kam, hiz) {
    lodYenile(kam.position); const t = Gorsel.ORTAK.zZaman.value;
    for (const b of balonlar) { const u = b.userData; b.position.y = u.y + Math.sin(t * 0.16 + u.f) * 3.5; b.position.x += dt * 0.32; b.rotation.y = t * 0.03 + u.f; const k = (t + u.alev) % 7.5; u.mat.userData.u.zAlev.value = k < 1.1 ? 1.4 * (0.7 + 0.3 * Math.sin(t * 40)) : 0; }
    if (yagmur) { yagmur.visible = Gorsel.ORTAK.zYagmur.value > 0.02; yagmur.material.uniforms.zGuc.value = Gorsel.ORTAK.zYagmur.value; if (hiz) yagmur.material.uniforms.zHiz.value.lerp(hiz, 0.15); }
  }
  function onar() { if (TIP) for (const k in TIP) fotograf(TIP[k]); }
  return { kur, yolaGore, guncelle, yagmurKur, onar, uzaklik, yuk, birlestir, yaprakDoku, kayaGeo, rasgele, tipKur, get kok() { return kok; }, get ad() { return ad; }, get M() { return M; } };
})();
