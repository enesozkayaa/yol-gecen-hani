// =============================================================
// Yol Geçen Hanı - ARABA: gövde matematiksel bir yüzeyden örülür, cam / kapı / kaput çizgileri gölgelendiricide açılır.
// Her çarpmada saclar gerçekten içeri göçer (köşeler tek tek kayar), cam çatlar, far kırılır, tampon ve kaput kopar.
// Eksenler: x ileri, y yukarı, z sağ. Yer y = 0.
// =============================================================

const Araba3B = (() => {
  const T = THREE, PI = Math.PI, { kis, yumusak } = Dunya, TK = Dunya.TEKER, TR = Dunya.ARAC.teker, WY0 = TR + 0.012;
  const sm = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25; };   // yumuşak kesişim
  const sn = (a, b, k) => -sm(-a, -b, k);                                                                                    // yumuşak birleşim
  const us = (x, p) => (x <= 0 ? 0 : Math.pow(x, p));

  // ================= Gövdenin yüzeyi =================
  const egri = (X, Y) => {      // tek yönlü kübik ara değer
    const n = X.length, m = [], e = []; for (let i = 0; i < n - 1; i++) e.push((Y[i + 1] - Y[i]) / (X[i + 1] - X[i])); m[0] = e[0]; m[n - 1] = e[n - 2]; for (let i = 1; i < n - 1; i++) m[i] = e[i - 1] * e[i] <= 0 ? 0 : 2 / (1 / e[i - 1] + 1 / e[i]);
    return x => { if (x <= X[0]) return Y[0] + m[0] * (x - X[0]); if (x >= X[n - 1]) return Y[n - 1] + m[n - 1] * (x - X[n - 1]); let i = 0; while (x > X[i + 1]) i++; const h = X[i + 1] - X[i], t = (x - X[i]) / h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * Y[i] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * Y[i + 1] + (t3 - t2) * h * m[i + 1]; };
  };
  const WY = egri([0.12, 0.18, 0.26, 0.40, 0.58, 0.74, 0.80, 0.88, 0.96, 1.10], [0.745, 0.795, 0.842, 0.860, 0.872, 0.878, 0.866, 0.836, 0.800, 0.74]);
  const yari = (x, y) => WY(y) - 0.085 * us((x - 1.15) / 0.85, 2.4) - 0.055 * us((-x - 1.2) / 0.8, 2.4);
  const BURUN = (y, z) => 1.925 - 0.23 * Math.max(0, y - 0.50) - 0.095 * us(z / 0.8, 3);
  function govde(x, y, z) {
    z = Math.abs(z);
    const dS = (z - yari(x, y)) * 0.97, dF = (x - BURUN(y, z)) * 0.96, dR = (-x - (1.885 - 0.13 * Math.max(0, y - 0.56) - 0.07 * us(z / 0.8, 3))) * 0.98;
    const t = kis((x - 0.92) / 1.0, 0, 1.15); let H = 0.935 - 0.165 * Math.pow(t, 1.55) - 0.030 * (z / 0.8) * (z / 0.8);
    if (x < -1.1) H += 0.085 * yumusak(-1.15, -1.62, x); if (x > 0.9) H += 0.017 * yumusak(0.52, 0.40, z) * yumusak(0.93, 1.12, x) * yumusak(1.90, 1.55, x);
    const on = us((x - 1.1) / 0.85, 2), ar = us((-x - 1.1) / 0.8, 2);
    let alt = sm(sm(dS, (y - H) * 0.98, 0.075), sm(dF, dR, 0.02), 0.075); alt = sm(alt, 0.185 + 0.05 * on + 0.075 * ar - y, 0.05);
    const zz = z / 0.7, dC = (z - (0.822 - 0.405 * (y - 0.92) + 0.05 * (y - 0.92) * (1.40 - y))) * 0.93, dO = (x - (1.02 - 1.62 * (y - 0.92) - 0.17 * zz * zz)) * 0.525, dA = (-x - (1.835 - 0.60 * Math.max(0, y - 0.965) - 0.065 * zz * zz)) * 0.857;
    const dU = y - (1.437 - 0.05 * (x + 0.42) * (x + 0.42) - 0.040 * zz * zz); let ust = sm(sm(dC, dU, 0.10), sm(dO, dA, 0.02), 0.055); ust = Math.max(ust, 0.80 - y);
    return sn(alt, ust, 0.03);
  }
  const tamponOn = (x, y, z) => { z = Math.abs(z); const e = (y - 0.42) / 0.2; const F = 2.022 - 0.012 * e * e - 0.10 * us(z / 0.8, 3); let d = sm((z - (yari(x, y) + 0.018)) * 0.97, x - F, 0.12); d = sm(d, sm(y - 0.548, 0.205 + 0.015 * (z > 0.5 ? 1 : 0) - y, 0.04), 0.045); d = sm(d, 1.712 - x, 0.012); const q = Math.max(z - 0.45, Math.abs(y - 0.318) - 0.060, 1.955 - x); return sm(d, -q, 0.02); };
  const tamponAr = (x, y, z) => { z = Math.abs(z); const e = (y - 0.44) / 0.2; const F = 2.015 - 0.010 * e * e - 0.08 * us(z / 0.8, 3); let d = sm((z - (yari(x, y) + 0.018)) * 0.97, -x - F, 0.12); d = sm(d, sm(y - 0.572, 0.238 - y, 0.04), 0.045); return sm(d, 1.672 + x, 0.012); };
  // Dışarıdan ışın gönder, yüzeyi bul
  function vur(f, o, y) { const p = [...o]; for (let i = 0; i < 90; i++) { const d = f(p[0], p[1], p[2]); if (d < 0.0004) return p; p[0] += y[0] * d * 0.9; p[1] += y[1] * d * 0.9; p[2] += y[2] * d * 0.9; } return p; }
  const egim = (f, x, y, z, e = 0.006) => { const a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = Math.hypot(a, b, c) || 1; return [a / l, b / l, c / l]; };

  // Yüzey ağı: f = 0 yüzeyini h aralıklı ızgarada ör, köşeleri yüzeye oturt
  function ag(f, [x0, x1, y0, y1, z1], h) {
    const nx = Math.ceil((x1 - x0) / h), ny = Math.ceil((y1 - y0) / h), nz2 = Math.ceil(z1 / h), nz = nz2 * 2, sx = nx + 1, sy = ny + 1, V = new Float32Array(sx * sy * (nz + 1)), at = (i, j, k) => (k * sy + j) * sx + i;
    for (let k = nz2; k <= nz; k++) for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const v = f(x0 + i * h, y0 + j * h, (k - nz2) * h); V[at(i, j, k)] = v; V[at(i, j, nz - k)] = v; }
    const id = new Int32Array(nx * ny * nz).fill(-1), P = [], I = [], cat = (i, j, k) => (k * ny + j) * nx + i;
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const c = [V[at(i, j, k)], V[at(i + 1, j, k)], V[at(i, j + 1, k)], V[at(i + 1, j + 1, k)], V[at(i, j, k + 1)], V[at(i + 1, j, k + 1)], V[at(i, j + 1, k + 1)], V[at(i + 1, j + 1, k + 1)]]; let m = 0; for (let q = 0; q < 8; q++) if (c[q] < 0) m |= 1 << q; if (!m || m === 255) continue;
      let n = 0, a = 0, b = 0, e = 0; for (const [u, v] of KEN) if ((c[u] < 0) !== (c[v] < 0)) { const t = c[u] / (c[u] - c[v]); a += (u & 1) + ((v & 1) - (u & 1)) * t; b += (u >> 1 & 1) + ((v >> 1 & 1) - (u >> 1 & 1)) * t; e += (u >> 2) + ((v >> 2) - (u >> 2)) * t; n++; }
      let x = x0 + (i + a / n) * h, y = y0 + (j + b / n) * h, z = (k - nz2 + e / n) * h; for (let q = 0; q < 4; q++) { const d = f(x, y, z); if (Math.abs(d) < 1e-4) break; const g = egim(f, x, y, z); x -= g[0] * d; y -= g[1] * d; z -= g[2] * d; }
      id[cat(i, j, k)] = P.length / 3; P.push(x, y, z);
    }
    const dort = (a, b, c, d, t) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (t) [b, d] = [d, b]; const u = (p, q) => (P[p * 3] - P[q * 3]) ** 2 + (P[p * 3 + 1] - P[q * 3 + 1]) ** 2 + (P[p * 3 + 2] - P[q * 3 + 2]) ** 2; if (u(a, c) < u(b, d)) I.push(a, b, c, a, c, d); else I.push(a, b, d, b, c, d); };
    for (let k = 0; k <= nz; k++) for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const s = V[at(i, j, k)] < 0;
      if (i < nx && j && k && j < ny && k < nz && s !== (V[at(i + 1, j, k)] < 0)) dort(id[cat(i, j - 1, k - 1)], id[cat(i, j, k - 1)], id[cat(i, j, k)], id[cat(i, j - 1, k)], !s);
      if (j < ny && i && k && i < nx && k < nz && s !== (V[at(i, j + 1, k)] < 0)) dort(id[cat(i - 1, j, k - 1)], id[cat(i - 1, j, k)], id[cat(i, j, k)], id[cat(i, j, k - 1)], !s);
      if (k < nz && i && j && i < nx && j < ny && s !== (V[at(i, j, k + 1)] < 0)) dort(id[cat(i - 1, j - 1, k)], id[cat(i, j - 1, k)], id[cat(i, j, k)], id[cat(i - 1, j, k)], !s); }
    const N = new Float32Array(P.length); for (let i = 0; i < P.length; i += 3) { const g = egim(f, P[i], P[i + 1], P[i + 2], 0.009); N[i] = g[0]; N[i + 1] = g[1]; N[i + 2] = g[2]; }
    return { P: new Float32Array(P), N, I };
  }
  const KEN = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  // Bir ağdan üçgen seç, kullanılmayan köşeleri at
  function sec(A, f) { const m = new Map(), P = [], N = [], I = []; for (let i = 0; i < A.I.length; i += 3) { const a = A.I[i], b = A.I[i + 1], c = A.I[i + 2]; if (!f(a, b, c)) continue; for (const v of [a, b, c]) { let k = m.get(v); if (k === undefined) { m.set(v, k = P.length / 3); P.push(A.P[v * 3], A.P[v * 3 + 1], A.P[v * 3 + 2]); N.push(A.N[v * 3], A.N[v * 3 + 1], A.N[v * 3 + 2]); } I.push(k); } } return { P: new Float32Array(P), N: new Float32Array(N), I }; }

  // ================= Cam, kapı ve kaput çizgileri (JS ve GLSL aynı sayılardan) =================
  const COK = {
    cam1: [[0.655, 0.958], [-0.41, 0.958], [-0.41, 1.335], [0.105, 1.335]], cam2: [[-0.51, 0.958], [-1.505, 0.985], [-1.335, 1.318], [-0.51, 1.335]],
    kapi: [[0.80, 0.285], [-0.465, 0.285], [-0.465, 1.388], [0.13, 1.375], [0.80, 0.93]], onCam: [[0.725, 0.968], [-0.725, 0.968], [-0.572, 1.352], [0.572, 1.352]], arCam: [[0.640, 1.005], [-0.640, 1.005], [-0.500, 1.328], [0.500, 1.328]], bagaj: [[0.70, 0.605], [-0.70, 0.605], [-0.70, 0.95], [-0.565, 1.362], [0.565, 1.362], [0.70, 0.95]],
  };
  const kenar = {}; for (const k in COK) { const p = COK[k], n = p.length; let al = 0; for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n]; al += a[0] * b[1] - b[0] * a[1]; } const s = al > 0 ? 1 : -1; kenar[k] = p.map((a, i) => { const b = p[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); const nx = dy / l * s, ny = -dx / l * s; return [nx, ny, nx * a[0] + ny * a[1]]; }); }
  const cokD = (k, x, y, r = 0.06) => { let d = -9; for (const [a, b, c] of kenar[k]) { const e = a * x + b * y - c; d = d < -8 ? e : sm(d, e, r); } return d; };
  const F3 = x => x.toFixed(5), cokG = (k, r = 0.06) => `float z_${k}( vec2 p ) { float d = ${kenar[k].map(([a, b, c]) => `dot( p, vec2( ${F3(a)}, ${F3(b)} ) ) - ( ${F3(c)} )`).reduce((s, e, i) => (i ? `zsm( ${s}, ${e}, ${F3(r)} )` : e), '')}; return d; }\n`;
  const kaputD = (x, z) => sm(sm(0.985 - x, Math.abs(z) - 0.702, 0.05), x - 1.862, 0.05);
  const camD = (x, y, z, nx, nz) => (y < 0.9 ? 1 : Math.abs(nz) > 0.62 ? Math.min(cokD('cam1', x, y), cokD('cam2', x, y)) : nx > 0.25 ? cokD('onCam', z, y) : nx < -0.25 ? cokD('arCam', z, y) : 1);

  const ORTAKG = /* glsl */`
varying vec3 vR, vRN; varying float vH; uniform sampler2D zGurultu; uniform float zIslak, zYagmur; uniform vec3 zToz;
float zsm( float a, float b, float k ) { float h = max( k - abs( a - b ), 0.0 ) / k; return max( a, b ) + h * h * k * 0.25; }
${Object.keys(COK).map(k => cokG(k)).join('')}
float zkaput( vec2 p ) { return zsm( zsm( 0.985 - p.x, abs( p.y ) - 0.702, 0.05 ), p.x - 1.862, 0.05 ); }
float zcam( vec3 P, vec3 N ) { return P.y < 0.9 ? 1.0 : abs( N.z ) > 0.62 ? min( z_cam1( P.xy ), z_cam2( P.xy ) ) : N.x > 0.25 ? z_onCam( P.zy ) : N.x < -0.25 ? z_arCam( P.zy ) : 1.0; }
vec3 zkab( vec3 n, float h ) { vec3 sx = dFdx( - vViewPosition ), sy = dFdy( - vViewPosition ), a = cross( sy, n ), b = cross( n, sx ); float d = dot( sx, a ); return normalize( abs( d ) * n - sign( d ) * ( dFdx( h ) * a + dFdy( h ) * b ) ); }
float zh1( float n ) { return fract( sin( n * 127.1 ) * 43758.5453 ); }
float zh2( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
`;
  const KOSE = sh => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 zR, zRN; attribute float zH; varying vec3 vR, vRN; varying float vH;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vR = zR; vRN = zRN; vH = zH;'); };

  // ================= Boya =================
  function boyaMat(u) {
    const m = new T.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.45, metalness: 0.0, clearcoat: 1, clearcoatRoughness: 0.035, side: T.DoubleSide, envMapIntensity: 1 });
    m.userData.u = u; m.onBeforeCompile = sh => {
      Gorsel.ortakEkle(sh); Object.assign(sh.uniforms, u); KOSE(sh);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + ORTAKG + /* glsl */`
uniform sampler2D tKap; uniform vec3 zRenk; uniform float zKirM, zIs, zFren, zStop, zGeri, zYeni; uniform vec4 zArSag; uniform float zParcaNo;
float zPur, zMet, zKat, zYuk; vec3 zEmi; bool zIc;`)
        .replace('#include <map_fragment>', /* glsl */`
	vec3 P = vR, N = normalize( vRN ); float az = abs( P.z ), pxl = length( fwidth( P ) ) + 1e-5; zPur = 0.46; zMet = 0.22; zKat = 1.0; zYuk = 0.0; zEmi = vec3( 0.0 ); zIc = ! gl_FrontFacing;
	if ( zParcaNo < 0.5 && P.y < 0.80 && az > 0.45 && min( distance( P.xy, vec2( ${TK[0][0].toFixed(2)}, ${WY0.toFixed(3)} ) ), distance( P.xy, vec2( ${TK[2][0].toFixed(2)}, ${WY0.toFixed(3)} ) ) ) < 0.398 ) discard;
	float dKap = zParcaNo < 1.5 && N.y > 0.2 && P.y > 0.62 ? zkaput( P.xz ) : 1.0; if ( zParcaNo < 0.5 && dKap < -0.0015 ) discard; if ( zParcaNo > 0.5 && zParcaNo < 1.5 && dKap > -0.0045 ) discard;
	float dCam = zParcaNo < 0.5 ? zcam( P, N ) : 1.0; if ( dCam < -0.013 ) discard;
	// kaplama: yan yüzler ve üst yüz ayrı ayrı çizilmiş resimden
	float yn = smoothstep( 0.60, 0.68, abs( N.z ) ), sg = P.z > 0.0 ? 1.0 : 0.0; vec2 uY = vec2( ( ( sg * 2.0 - 1.0 ) * P.x + 2.05 ) / 4.1, 1.0 - ( ( 1.02 - P.y ) * 500.0 + ( 1.0 - sg ) * 512.0 ) / 2048.0 ), uU = vec2( ( P.x + 2.05 ) / 4.1, 1.0 - ( 1024.0 + ( P.z + 0.9 ) * 500.0 ) / 2048.0 );
	vec3 cY = P.y > 1.0 ? zRenk : texture2D( tKap, uY ).rgb, col = mix( texture2D( tKap, uU ).rgb, cY, yn );
	vec4 g1 = texture2D( zGurultu, P.xy * 0.31 + P.z * 0.17 ), g2 = texture2D( zGurultu, vec2( P.x + P.z, P.y ) * 1.9 );
	col *= 0.97 + 0.06 * g1.g; float siy = 0.0;      // siyah plastik / lastik fitil
	#define ZKOY( m, c, r, k ) { float zm_ = m; col = mix( col, c, zm_ ); zPur = mix( zPur, r, zm_ ); zKat = mix( zKat, k, zm_ ); zMet = mix( zMet, 0.0, zm_ ); }
	float aa = pxl * 0.7;
	if ( zParcaNo < 0.5 ) {
		ZKOY( smoothstep( 0.016 + aa, 0.016 - aa, dCam ), vec3( 0.012 ), 0.62, 0.0 )
		// kapı, bagaj, yakıt kapağı aralıkları
		float dl = 9.0; if ( abs( N.z ) > 0.45 ) { dl = abs( z_kapi( P.xy ) ); vec2 q = abs( P.xy - vec2( -1.34, 0.795 ) ) - 0.052; float yk = length( max( q, 0.0 ) ) + min( max( q.x, q.y ), 0.0 ) - 0.022; if ( P.z > 0.0 ) dl = min( dl, abs( yk ) ); }
		if ( N.x < -0.30 ) dl = min( dl, abs( z_bagaj( P.zy ) ) ); dl = min( dl, abs( dKap + 0.003 ) + 0.0015 );
		float bos = smoothstep( 0.0046 + aa * 0.6, 0.0022 - aa * 0.3, dl ); col *= 1.0 - bos * 0.94; zKat *= 1.0 - bos; zPur = mix( zPur, 0.9, bos ); col *= 1.0 - 0.35 * smoothstep( 0.022, 0.0, dl ); zYuk -= 0.0035 * smoothstep( 0.010, 0.0, dl );
		// yan çıta ve eşik
		if ( abs( N.z ) > 0.6 && P.x > -0.84 && P.x < 0.88 ) { float c = max( abs( P.y - 0.505 ) - 0.023, max( P.x - 0.785, -0.45 - P.x ) ), k = smoothstep( aa, -aa, c ); ZKOY( k, vec3( 0.022 ), 0.55, 0.0 ) zYuk += 0.006 * smoothstep( 0.004, -0.012, c ); }
		// ön panjur
		if ( N.x > 0.42 && P.y > 0.55 && P.y < 0.73 ) { vec2 q = abs( vec2( P.z, P.y - 0.640 ) ) - vec2( 0.755, 0.056 ); float d = length( max( q, 0.0 ) ) + min( max( q.x, q.y ), 0.0 ) - 0.022, k = smoothstep( aa, -aa, d );
			float iz = abs( fract( P.y * 42.0 ) - 0.5 ), bal = abs( fract( P.z * 30.0 + floor( P.y * 42.0 ) * 0.5 ) - 0.5 ); vec3 pc = mix( vec3( 0.004 ), vec3( 0.035 ), smoothstep( 0.34, 0.42, max( iz, bal ) ) ); ZKOY( k, pc, 0.5, 0.0 ) zYuk -= 0.012 * smoothstep( 0.0, -0.012, d );
			float kr = smoothstep( 0.0075 + aa, 0.0075 - aa, abs( d + 0.010 ) ); col = mix( col, vec3( 0.55, 0.012, 0.010 ), kr ); }
		// stop lambaları
		if ( N.x < -0.42 && P.y > 0.62 && P.y < 0.86 ) { vec2 q = abs( vec2( az - 0.655, P.y - 0.745 ) ) - vec2( 0.125, 0.066 ); float d = length( max( q, 0.0 ) ) + min( max( q.x, q.y ), 0.0 ) - 0.018, k = smoothstep( aa, -aa, d ), sag = P.z > 0.0 ? zArSag.y : zArSag.x;
			vec3 lc = az > 0.735 ? vec3( 0.55, 0.16, 0.01 ) : az > 0.575 ? vec3( 0.42, 0.006, 0.006 ) : P.y > 0.745 ? vec3( 0.42, 0.006, 0.006 ) : vec3( 0.55 ); float bol = smoothstep( 0.0035, 0.0012, min( min( abs( az - 0.735 ), abs( az - 0.575 ) ), az < 0.575 ? abs( P.y - 0.745 ) : 9.0 ) );
			vec2 pz = fract( vec2( P.z, P.y ) * 70.0 ) - 0.5; float mer = dot( pz, pz ); vec2 ic = abs( vec2( az - 0.655, P.y - 0.745 ) ) / vec2( 0.13, 0.07 ); lc *= ( 0.45 + 1.1 * mer ) * ( 1.0 - bol * 0.9 ); lc = mix( vec3( 0.02 ), lc, 0.25 + 0.75 * sag );
			ZKOY( k, lc, 0.18, 1.0 ) zYuk += 0.004 * smoothstep( 0.0, -0.008, d ) - 0.0010 * mer * k * sag; float par = exp( - dot( ic, ic ) * 1.2 ) * ( 0.35 + 1.3 * mer ) * k * sag * ( 1.0 - bol );
			if ( az > 0.575 && az < 0.735 ) zEmi += vec3( 1.0, 0.035, 0.02 ) * par * ( zFren * 13.0 + zStop * 2.4 ); else if ( az <= 0.575 && P.y < 0.745 ) zEmi += vec3( 1.0, 0.93, 0.8 ) * par * zGeri * 6.0; }
		// alt taban
		float tb = smoothstep( -0.45, -0.75, N.y ) * smoothstep( 0.36, 0.30, P.y ); ZKOY( tb, vec3( 0.030 ) * ( 0.6 + 0.8 * g1.r ), 0.85, 0.0 ) zYuk += tb * 0.010 * smoothstep( 0.42, 0.46, abs( fract( P.z * 3.2 ) - 0.5 ) );
		ZKOY( smoothstep( 0.262, 0.248, P.y ) * ( 1.0 - tb ), vec3( 0.020 ), 0.6, 0.0 )
	} else if ( zParcaNo > 1.5 ) {      // tamponlar
		float alt = smoothstep( 0.262 + aa, 0.262 - aa, P.y ); if ( zParcaNo < 2.5 ) { vec2 q = abs( vec2( P.z, P.y - 0.318 ) ) - vec2( 0.455, 0.066 ); float k = smoothstep( 0.006 + aa, 0.002 - aa, max( q.x, q.y ) ) * step( 0.2, N.x + step( P.x, 1.985 ) ); vec2 pt = vec2( P.z * 26.0, P.y * 26.0 ); pt.x += floor( pt.y ) * 0.5; float ag_ = smoothstep( 0.30, 0.42, length( fract( pt ) - 0.5 ) ); ZKOY( k, mix( vec3( 0.003 ), vec3( 0.045 ), ag_ ), 0.55, 0.0 ) }
		else { float k = smoothstep( aa, - aa, max( P.y - 0.335, az - 0.60 ) ); alt = max( alt, k ); zYuk += 0.012 * k * smoothstep( 0.30, 0.5, abs( fract( P.z * 6.0 ) - 0.5 ) ); }
		ZKOY( alt, vec3( 0.020 ), 0.62, 0.0 ) float ci = smoothstep( 0.004 + aa, 0.002, abs( P.y - 0.525 ) ); col *= 1.0 - 0.8 * ci; zYuk -= 0.003 * ci;
	}
	// ezik yerlerde çizik, astar ve çıplak sac
	float hs = clamp( vH, 0.0, 1.0 ); if ( hs > 0.01 && ! zIc ) { float yon = yn > 0.5 ? P.y : P.z; vec4 s1 = texture2D( zGurultu, vec2( P.x * 0.55, yon * 5.5 ) ), s2 = texture2D( zGurultu, vec2( P.x * 0.21 + 0.3, yon * 11.0 + P.x * 0.7 ) );
		float cz = s1.r * 0.55 + s2.g * 0.45, k1 = smoothstep( 0.80 - hs * 0.52, 0.86 - hs * 0.52, cz + ( g2.r - 0.5 ) * 0.25 ), k2 = smoothstep( 0.94 - hs * 0.50, 0.98 - hs * 0.50, cz + ( g2.g - 0.5 ) * 0.30 );
		col = mix( col, vec3( 0.30, 0.29, 0.28 ), k1 * 0.85 ); zKat *= 1.0 - k1; zPur = mix( zPur, 0.72, k1 ); col = mix( col, vec3( 0.52, 0.51, 0.50 ) * ( 0.6 + 0.6 * s2.r ), k2 ); zMet = mix( zMet, 0.92, k2 ); zPur = mix( zPur, 0.38, k2 ); zYuk -= 0.0011 * k1 + 0.0016 * k2; }
	// is ve toz
	float is = zIs * smoothstep( 0.35, 0.75, g1.r * 0.7 + g2.b * 0.4 + zIs * 0.3 ); col *= 1.0 - 0.90 * is; zKat *= 1.0 - is * 0.85; zPur = mix( zPur, 0.95, is );
	float tz = zKirM * clamp( smoothstep( 0.85, 0.22, P.y ) * 0.9 + 0.12 + 0.35 * smoothstep( -1.55, -1.95, P.x ), 0.0, 1.0 ) * smoothstep( 0.22, 0.62, g1.g * 0.6 + g2.r * 0.45 ); tz *= 1.0 - 0.7 * zIslak; col = mix( col, zToz * 0.9, tz * 0.72 ); zKat *= 1.0 - tz * 0.9; zPur = mix( zPur, 0.92, tz ); zMet *= 1.0 - tz;
	if ( zIc ) { col = vec3( 0.020, 0.021, 0.023 ); zPur = 0.95; zMet = 0.0; zKat = 0.0; zEmi *= 0.0; }
	if ( zYeni > 0.001 ) { float dy = P.x - mix( 2.4, -2.4, zYeni ); zEmi += vec3( 0.45, 0.85, 1.0 ) * ( exp( - dy * dy * 60.0 ) * 5.0 + exp( - dy * dy * 6.0 ) * 0.5 ) * step( zYeni, 0.999 ); }
	diffuseColor.rgb = col;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = zPur;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = zMet;')
        .replace('#include <normal_fragment_maps>', /* glsl */`
	{ float sn_ = clamp( 0.004 / pxl, 0.0, 1.0 ); if ( ! zIc ) normal = zkab( normal, zYuk * sn_ );
	  if ( zIslak > 0.01 && ! zIc ) { vec2 dp = ( abs( N.z ) > 0.6 ? P.xy + vec2( 0.0, zZaman * 0.02 * zYagmur ) : P.xz ) * 46.0, di = floor( dp ); vec2 df = fract( dp ) - 0.5 - ( vec2( zh2( di ), zh2( di + 7.7 ) ) - 0.5 ) * 0.5; float dr = 0.10 + 0.22 * zh2( di + 3.1 ), dm = step( 0.45, zh2( di + 9.3 ) ) * zIslak; float dh = sqrt( max( dr * dr - dot( df, df ), 0.0 ) ); normal = zkab( normal, dh * 0.010 * dm * clamp( 0.006 / pxl, 0.0, 1.0 ) ); } }
	vec3 zUst = normal; { float pf = clamp( 0.0016 / pxl, 0.0, 1.0 ) * zMet * 2.0; vec3 fl = vec3( zh2( floor( P.xy * 1100.0 + P.z * 700.0 ) ), zh2( floor( P.yz * 1100.0 + P.x * 700.0 ) ), zh2( floor( P.zx * 1100.0 + P.y * 700.0 ) ) ) - 0.5; normal = normalize( normal + fl * 0.35 * pf ); }`)
        .replace('#include <clearcoat_normal_fragment_begin>', 'vec3 clearcoatNormal = zUst;')
        .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.clearcoat *= zKat;')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += zEmi;');
    };
    m.customProgramCacheKey = () => 'arabaBoya'; return m;
  }

  // ================= Cam =================
  function camMat(u) {
    const m = new T.MeshPhysicalMaterial({ color: 0x0b1214, roughness: 0.045, metalness: 0, transparent: true, opacity: 1, side: T.FrontSide, depthWrite: false, specularIntensity: 1, ior: 1.6, envMapIntensity: 1.25 }); m.premultipliedAlpha = true; m.userData.u = u;
    m.onBeforeCompile = sh => {
      Gorsel.ortakEkle(sh); Object.assign(sh.uniforms, u); KOSE(sh);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + ORTAKG + /* glsl */`
uniform vec4 zC[ 4 ]; uniform sampler2D tKap; uniform float zKirM; float zAl, zPur;
float zcat( vec2 p, vec2 m, float g ) { vec2 q = p - m; float r = length( q ) + 1e-4, a = atan( q.y, q.x ), px = length( fwidth( p ) ), s = a / 6.2831853 * 15.0, c = 0.0;
	for ( int k = -1; k <= 1; k ++ ) { float id = floor( s ) + float( k ), wi = mod( id, 15.0 ), h = zh1( wi + g * 3.0 ), e = id + 0.5 + ( h - 0.5 ) * 0.7 + 0.16 * sin( r * 22.0 + h * 40.0 ) * smoothstep( 0.02, 0.3, r ); float d = abs( s - e ) * r * 6.2831853 / 15.0; c = max( c, smoothstep( 0.0012 + px, 0.0, d - 0.0006 ) * step( r, g * ( 0.25 + 0.95 * zh1( wi + 5.0 ) ) ) ); }
	float id = floor( s ), hr = zh1( mod( id, 15.0 ) + 2.0 ), rr = r * ( 13.0 - 6.0 * r ) + hr * 0.9 + 0.12 * sin( a * 9.0 ), d2 = abs( fract( rr ) - 0.5 ) / 13.0; c = max( c, smoothstep( 0.0011 + px, 0.0, d2 - 0.0005 ) * step( r, g * 0.45 * ( 0.4 + zh1( floor( rr ) + mod( id, 15.0 ) * 3.0 ) ) ) * 0.8 );
	return max( c, smoothstep( 0.075 * g, 0.0, r ) * ( 0.55 + 0.45 * texture2D( zGurultu, p * 3.0 ).r ) ); }`)
        .replace('#include <map_fragment>', /* glsl */`
	vec3 P = vR, N = normalize( vRN ); float dc = zcam( P, N ); if ( dc > -0.012 ) discard; int wi = abs( N.z ) > 0.62 ? ( P.z < 0.0 ? 2 : 3 ) : N.x > 0.0 ? 0 : 1; vec2 wp = wi > 1 ? P.xy : P.zy; vec4 C = wi == 0 ? zC[ 0 ] : wi == 1 ? zC[ 1 ] : wi == 2 ? zC[ 2 ] : zC[ 3 ];
	float gr = texture2D( zGurultu, wp * 0.8 ).r, g2 = texture2D( zGurultu, wp * 3.1 + 0.3 ).g; if ( C.w > 0.5 && dc < -0.022 - 0.075 * smoothstep( 0.35, 0.75, g2 ) * gr * 2.0 ) discard;
	zAl = wi == 1 || wi > 1 && P.x < -0.46 ? 0.52 : 0.30; zPur = 0.04; vec3 col = vec3( 0.006, 0.010, 0.011 );
	if ( wi == 0 && P.y > 1.262 ) { float k = smoothstep( 0.002, -0.002, 1.268 - P.y ); vec3 bn = texture2D( tKap, vec2( ( 0.62 - P.z ) / 1.24, 1.0 - ( 1930.0 + ( 1.360 - P.y ) * 1100.0 ) / 2048.0 ) ).rgb; col = mix( col, bn, k ); zAl = mix( zAl, 0.97, k ); zPur = mix( zPur, 0.35, k ); }
	float ck = C.z > 0.01 ? zcat( wp, C.xy, C.z ) : 0.0; col = mix( col, vec3( 0.62, 0.68, 0.68 ), ck ); zAl = max( zAl, ck * 0.85 ); zPur = mix( zPur, 0.45, ck );
	float tz = zKirM * 0.38 * smoothstep( 0.35, 0.75, gr ) * ( 1.0 - zIslak ); if ( wi == 0 ) { float si = min( distance( P.zy, vec2( -0.20, 0.93 ) ), distance( P.zy, vec2( 0.42, 0.93 ) ) ); tz *= 0.25 + 0.75 * smoothstep( 0.40, 0.44, si ); } col = mix( col, zToz, tz ); zAl = max( zAl, tz ); zPur = mix( zPur, 0.6, tz );
	diffuseColor.rgb = col;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = zPur;')
        .replace('#include <normal_fragment_maps>', `{ float px = length( fwidth( P ) ); if ( ck > 0.01 ) normal = normalize( normal + ( vec3( zh2( floor( wp * 40.0 ) ), zh2( floor( wp * 40.0 ) + 3.0 ), 0.5 ) - 0.5 ) * 0.35 * ck );
	  if ( zIslak > 0.01 ) { vec2 dp = ( wp + vec2( 0.0, zZaman * 0.05 * zYagmur ) ) * 42.0, di = floor( dp ); vec2 df = fract( dp ) - 0.5 - ( vec2( zh2( di ), zh2( di + 7.7 ) ) - 0.5 ) * 0.5; float dr = 0.10 + 0.24 * zh2( di + 3.1 ), dm = step( 0.4, zh2( di + 9.3 ) ) * zIslak, dh = sqrt( max( dr * dr - dot( df, df ), 0.0 ) ); normal = zkab( normal, dh * 0.012 * dm * clamp( 0.006 / px, 0.0, 1.0 ) ); } }`)
        .replace('#include <opaque_fragment>', /* glsl */`{ vec3 yan = reflectedLight.directSpecular + reflectedLight.indirectSpecular, dag = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse; float fr = pow( 1.0 - clamp( dot( geometryNormal, geometryViewDir ), 0.0, 1.0 ), 4.0 ); float al = clamp( zAl + fr * 0.45, 0.0, 1.0 ); gl_FragColor = vec4( dag * al + yan + totalEmissiveRadiance, al ); }`)
        .replace('#include <premultiplied_alpha_fragment>', '');
    };
    m.customProgramCacheKey = () => 'arabaCam'; return m;
  }

  // ================= Plastik, krom, kumaş… hepsi tek malzeme: pürüz ve metal köşede yazılı =================
  let parcaM = null, farM = null;
  function parcaMat() {
    if (parcaM) return parcaM; const m = parcaM = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, side: T.DoubleSide }); m.userData.paylasimli = true;
    m.onBeforeCompile = sh => { Gorsel.ortakEkle(sh);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 zPm; varying vec2 vPm; varying vec3 vPP;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vPm = zPm; vPP = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vPm; varying vec3 vPP; uniform sampler2D zGurultu; uniform vec3 zToz;').replace('#include <roughnessmap_fragment>', 'vec4 pg = texture2D( zGurultu, vPP.xy * 1.7 + vPP.z * 0.9 ); float roughnessFactor = clamp( vPm.x * ( 0.82 + 0.36 * pg.r ), 0.04, 1.0 ); { float tz = smoothstep( 0.5, 0.15, vPP.y ) * smoothstep( 0.35, 0.8, pg.g ) * 0.5; diffuseColor.rgb = mix( diffuseColor.rgb, zToz * 0.6, tz ); roughnessFactor = mix( roughnessFactor, 0.95, tz ); } diffuseColor.rgb *= 0.85 + 0.3 * pg.b;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vPm.y;'); };
    m.customProgramCacheKey = () => 'arabaParca'; return m;
  }
  // Farlar: yansıtıcı çanak, dişli cam ve ampul. zL = (x, y, hangi far)
  function farMat(u) {
    const m = new T.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.08, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02 }); m.userData.u = u;
    m.onBeforeCompile = sh => { Gorsel.ortakEkle(sh); Object.assign(sh.uniforms, u); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 zL; varying vec3 vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vL = zL;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vL; uniform vec4 zFarSag; uniform float zFarG;').replace('#include <map_fragment>', /* glsl */`
	vec2 p = vL.xy; float r = length( p ), sag = vL.z < 0.5 ? zFarSag.x : zFarSag.y, sis = step( 1.5, vL.z ); if ( sis > 0.5 ) sag = vL.z < 2.5 ? zFarSag.x : zFarSag.y; vec3 v = normalize( vViewPosition ); vec2 pp = p * 0.72 + ( viewMatrix * vec4( 0.0, 0.0, 0.0, 0.0 ) ).xy;
	float dis = 0.5 + 0.5 * sin( p.x * 34.0 ), yat = smoothstep( 0.05, 0.0, abs( fract( p.y * 2.5 ) - 0.5 ) - 0.42 ), can = 0.25 + 0.55 * smoothstep( 1.0, 0.25, r ) + 0.25 * dis * ( 1.0 - r );
	vec3 col = vec3( 0.80, 0.84, 0.86 ) * can * ( 0.8 + 0.2 * yat ); col = mix( col, vec3( 0.95 ), smoothstep( 0.20, 0.14, r ) ); col *= 1.0 - 0.85 * smoothstep( 0.03, 0.0, abs( r - 0.22 ) ); if ( sis > 0.5 ) col *= vec3( 1.0, 0.83, 0.38 );
	float kr = 1.0 - sag, ks = smoothstep( 0.48, 0.52, fract( sin( floor( atan( p.y, p.x ) * 3.0 ) * 12.9 ) * 437.0 ) * 0.55 + r * 0.55 ); col = mix( col, mix( vec3( 0.012 ), col * 0.8, ks ), kr ); diffuseColor.rgb = col;`)
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = 0.85 * smoothstep( 0.14, 0.22, r ) * sag;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += ( sis > 0.5 ? vec3( 1.0, 0.80, 0.42 ) : vec3( 1.0, 0.95, 0.86 ) ) * zFarG * sag * ( 26.0 * exp( - r * r * 9.0 ) + 3.0 * can );'); };
    m.customProgramCacheKey = () => 'arabaFar'; return m;
  }

  // ================= Kaplama (yarış boyaması): her oyuncuya ayrı tasarım =================
  const BOYA = [0xb50d12, 0x0d47ad, 0xe6a806, 0x0c7033, 0x5d1ca3, 0xe0560a];
  const hex = c => '#' + c.toString(16).padStart(6, '0');
  const TASARIM = [
    { k: ['#f4f1ea', '#141414', '#f2b705'], s: ['HANCI YAĞ', 'DEDE LASTİK'] }, { k: ['#f7f7f2', '#ffb400', '#0d1a33'], s: ['KERVAN YAKIT', 'USTA AKÜ'] }, { k: ['#15161a', '#f6f4ee', '#d4261b'], s: ['ÇAYCI HÜSEYİN', 'LOKUM FREN'] },
    { k: ['#f5f3ea', '#e2b93a', '#0e2a17'], s: ['SİMİT EXPRESS', 'DEDE LASTİK'] }, { k: ['#f3f0fa', '#22d3c5', '#1c0f2b'], s: ['USTA AKÜ', 'KERVAN YAKIT'] }, { k: ['#14233f', '#f6f3ea', '#0a0f1c'], s: ['LOKUM FREN', 'HANCI YAĞ'] },
  ];
  function kaplama(no, renk, ad, B) {
    const c = document.createElement('canvas'); c.width = c.height = B; const g = c.getContext('2d'), K = B / 2048, ana = hex(renk), Z = TASARIM[no % 6], [k1, k2, k3] = Z.k, S = 500 * K, F = '"Lilita One", "Arial Black", Impact, sans-serif';
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = ana; g.fillRect(0, 0, B, B);
    const poli = (r, l, s = 1) => { g.fillStyle = r; g.beginPath(); l.forEach(([x, y], i) => (i ? g.lineTo(s * x, -y) : g.moveTo(s * x, -y))); g.fill(); };
    const yazi = (t, x, y, b, r, o = {}) => { g.save(); g.translate(x, -y); if (o.don) g.rotate(o.don); if (o.egik) g.transform(1, 0, -o.egik, 1, 0, 0); g.font = `400 ${b}px ${F}`; g.textAlign = o.hiza || 'center'; g.textBaseline = 'middle'; const w = g.measureText(t).width, e = o.en && w > o.en ? o.en / w : 1; g.scale(e, 1); if (o.cev) { g.lineWidth = b * 0.16; g.lineJoin = 'round'; g.strokeStyle = o.cev; g.strokeText(t, 0, b * 0.05); } g.fillStyle = r; g.fillText(t, 0, b * 0.05); g.restore(); };
    for (const s of [1, -1]) {
      g.save(); g.beginPath(); g.rect(0, (s > 0 ? 0 : 512) * K, B, 512 * K); g.clip(); g.setTransform(S, 0, 0, S, 2.05 * S, (s > 0 ? 0 : 512) * K + 1.02 * S); const P = (r, l) => poli(r, l, s);
      if (no % 6 === 0) { P(k1, [[-2.1, 0.60], [-0.9, 0.60], [0.55, 0.30], [2.1, 0.30], [2.1, 0.1], [-2.1, 0.1]]); P(k3, [[-2.1, 0.66], [-0.88, 0.66], [0.62, 0.345], [0.52, 0.30], [-0.92, 0.60], [-2.1, 0.60]]); P(k2, [[-2.1, 0.685], [-0.87, 0.685], [0.64, 0.365], [0.62, 0.345], [-0.88, 0.66], [-2.1, 0.66]]); }
      else if (no % 6 === 1) { for (const [i, r] of [[0, k1], [1, k2], [2, k1]]) P(r, [[-2.1, 0.86 - i * 0.075], [-0.95, 0.86 - i * 0.075], [-0.45, 0.42 - i * 0.055], [2.1, 0.42 - i * 0.055], [2.1, 0.375 - i * 0.055], [-0.42, 0.375 - i * 0.055], [-0.99, 0.80 - i * 0.075], [-2.1, 0.80 - i * 0.075]]); }
      else if (no % 6 === 2) { P(k1, [[-2.1, 1.1], [-1.05, 1.1], [-0.55, 0.62], [0.95, 0.62], [2.1, 0.80], [2.1, 0.70], [0.98, 0.54], [-0.62, 0.54], [-1.3, 0.1], [-2.1, 0.1]]); P(k3, [[-0.52, 0.655], [0.95, 0.655], [2.1, 0.835], [2.1, 0.81], [0.95, 0.63], [-0.50, 0.63]]); }
      else if (no % 6 === 3) { P(k1, [[-2.1, 0.45], [-0.6, 0.45], [0.9, 0.62], [2.1, 0.62], [2.1, 0.1], [-2.1, 0.1]]); P(k2, [[-2.1, 0.49], [-0.6, 0.49], [0.9, 0.66], [2.1, 0.66], [2.1, 0.62], [0.9, 0.62], [-0.6, 0.45], [-2.1, 0.45]]); }
      else if (no % 6 === 4) { for (let i = 0; i < 7; i++) { const x = -2.0 + i * 0.27; P(i % 2 ? k2 : k1, [[x, 1.1], [x + 0.13 - i * 0.008, 1.1], [x + 0.72 - i * 0.008, 0.1], [x + 0.59, 0.1]]); } P(k3, [[0.80, 0.42], [2.1, 0.42], [2.1, 0.1], [0.98, 0.1]]); }
      else { for (let i = 0; i < 5; i++) { const x = -0.55 - i * 0.30; P(i % 2 ? k2 : k1, [[x, 1.1], [x - 0.16, 1.1], [x + 0.22, 0.60], [x - 0.16, 0.1], [x, 0.1], [x + 0.38, 0.60]]); } P(k1, [[-0.2, 0.33], [2.1, 0.33], [2.1, 0.1], [-0.2, 0.1]]); }
      // kapı numarası
      g.fillStyle = k3; g.beginPath(); g.arc(s * 0.17, -0.715, 0.182, 0, 7); g.fill(); g.fillStyle = '#f7f5ee'; g.beginPath(); g.arc(s * 0.17, -0.715, 0.166, 0, 7); g.fill(); yazi(String(no + 1), s * 0.17, 0.712, 0.27, '#101010');
      yazi(Z.s[0], s * 0.17, 0.405, 0.105, no % 6 === 2 || no % 6 === 1 ? '#ffffff' : '#141414', { en: 1.05, egik: 0.12 * 1, cev: no % 6 === 2 || no % 6 === 1 ? 'rgba(0,0,0,.75)' : 'rgba(255,255,255,.85)' });
      yazi(Z.s[1], s * 1.02, 0.835, 0.058, '#ffffff', { en: 0.42, cev: 'rgba(0,0,0,.7)' }); yazi((ad || '').toLocaleUpperCase('tr'), s * -0.72, 0.865, 0.082, '#ffffff', { en: 0.62, cev: 'rgba(0,0,0,.8)' }); yazi('YGH', s * -1.72, 0.62, 0.085, '#ffffff', { cev: 'rgba(0,0,0,.7)', egik: 0.12 });
      g.restore();
    }
    // üstten görünen yüzler
    g.save(); g.beginPath(); g.rect(0, 1024 * K, B, 900 * K); g.clip(); g.setTransform(S, 0, 0, S, 2.05 * S, 1024 * K + 0.9 * S); const D = (r, x0, x1, z0, z1) => { g.fillStyle = r; g.fillRect(x0, z0, x1 - x0, z1 - z0); };
    if (no % 6 === 0) { D(k1, -2.05, 2.05, -0.24, 0.24); D(k3, -2.05, 2.05, -0.275, -0.24); D(k3, -2.05, 2.05, 0.24, 0.275); D(k2, -2.05, 2.05, -0.02, 0.02); }
    else if (no % 6 === 1) for (const [z, w, r] of [[-0.33, 0.05, k1], [-0.27, 0.05, k2], [-0.21, 0.05, k1], [0.16, 0.05, k1], [0.22, 0.05, k2], [0.28, 0.05, k1]]) D(r, -2.05, 2.05, z, z + w);
    else if (no % 6 === 2) { D(k1, 0.90, 2.05, -0.64, 0.64); D(k1, -2.05, -1.35, -0.9, 0.9); D(k3, 0.90, 2.05, -0.67, -0.64); D(k3, 0.90, 2.05, 0.64, 0.67); }
    else if (no % 6 === 3) { D(k1, -2.05, 2.05, 0.02, 0.36); D(k2, -2.05, 2.05, 0.36, 0.39); D(k2, -2.05, 2.05, -0.01, 0.02); }
    else if (no % 6 === 4) for (let i = 0; i < 6; i++) { const x = 1.95 - i * 0.25; g.fillStyle = i % 2 ? k2 : k1; g.beginPath(); g.moveTo(x, -0.9); g.lineTo(x - 0.11, -0.9); g.lineTo(x - 0.71, 0.9); g.lineTo(x - 0.60, 0.9); g.fill(); }
    else { for (const z of [-0.42, 0.20]) D(k1, -2.05, 2.05, z, z + 0.22); D(k2, -2.05, 2.05, -0.19, -0.17); D(k2, -2.05, 2.05, 0.17, 0.19); }
    // tavan numarası: arkadaki kameradan düz okunur
    g.fillStyle = k3; g.beginPath(); g.arc(-0.62, 0, 0.33, 0, 7); g.fill(); g.fillStyle = '#f7f5ee'; g.beginPath(); g.arc(-0.62, 0, 0.305, 0, 7); g.fill(); yazi(String(no + 1), -0.63, 0, 0.50, '#101010', { don: PI / 2 }); yazi(Z.s[0], 1.42, 0, 0.13, '#ffffff', { don: PI / 2, en: 0.86, cev: 'rgba(0,0,0,.75)' }); g.restore();
    // ön cam bandı (1.24 m × 0.1 m)
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = k3; g.fillRect(0, 1926 * K, B, 122 * K); g.setTransform(K, 0, 0, K, 0, 0); g.translate(1024, 1986); g.scale(1.55, 1); yazi('YOL GEÇEN HANI', 0, 0, 74, '#f5f2e8', { en: 1050 });
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
  }
  function plaka(no, ad) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 112; const g = c.getContext('2d'); g.fillStyle = '#f4f4f0'; g.fillRect(0, 0, 512, 112); g.lineWidth = 7; g.strokeStyle = '#151515'; g.strokeRect(5, 5, 502, 102); g.fillStyle = '#0a3a9a'; g.fillRect(9, 9, 46, 94); g.fillStyle = '#fff'; g.font = '700 25px Arial'; g.textAlign = 'center'; g.fillText('TR', 32, 94);
    const h = (ad || 'YGH').toLocaleUpperCase('tr').replace(/[^A-ZÇĞİÖŞÜ0-9]/g, '').slice(0, 8) || 'YGH', t = `34 ${h} ${String(no * 7 + 26).padStart(2, '0')}`; g.fillStyle = '#121212'; g.font = '700 84px "Arial Narrow", "Roboto Condensed", Arial'; const w = g.measureText(t).width, e = Math.min(1, 430 / w); g.save(); g.translate(282, 86); g.scale(e, 1); g.fillText(t, 0, 0); g.restore();
    const x = new T.CanvasTexture(c); x.colorSpace = T.SRGBColorSpace; x.anisotropy = 8; return x;
  }

  // ================= Kalıp: bütün arabaların paylaştığı ağlar =================
  let KALIP = null;
  const paket = a => { const n = a.P.length / 3, G0 = geoNormal(a.P, a.I); return { ...a, n, G0, I: n > 65535 ? new Uint32Array(a.I) : new Uint16Array(a.I) }; };
  function geoNormal(P, I, N = new Float32Array(P.length)) {
    N.fill(0); for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, x1 = P[b] - P[a], y1 = P[b + 1] - P[a + 1], z1 = P[b + 2] - P[a + 2], x2 = P[c] - P[a], y2 = P[c + 1] - P[a + 1], z2 = P[c + 2] - P[a + 2], x = y1 * z2 - z1 * y2, y = z1 * x2 - x1 * z2, z = x1 * y2 - y1 * x2; for (const v of [a, b, c]) { N[v] += x; N[v + 1] += y; N[v + 2] += z; } }
    for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; } return N;
  }
  function kalipKur() {
    const s = Gorsel.A.araba, h = [0.075, 0.052, 0.038][s - 1]; if (KALIP && KALIP.s === s) return KALIP;
    const G = ag(govde, [-2.02, 2.02, 0.10, 1.54, 0.98], h), al = (v, k) => G.P[v * 3 + k], nl = (v, k) => G.N[v * 3 + k];
    const kd = v => (al(v, 1) > 0.62 && nl(v, 1) > 0.15 ? kaputD(al(v, 0), al(v, 2)) : 1), cd = v => camD(al(v, 0), al(v, 1), al(v, 2), nl(v, 0), nl(v, 2)), KD = [], CD = []; for (let i = 0; i < G.P.length / 3; i++) { KD.push(kd(i)); CD.push(cd(i)); }
    const hep = (a, f) => (x, y, z) => f(a[x]) && f(a[y]) && f(a[z]), biri = (a, f) => (x, y, z) => f(a[x]) || f(a[y]) || f(a[z]), ick = hep(KD, v => v < -h * 1.8), icc = hep(CD, v => v < -h * 1.8);
    KALIP = { s, h,
      govde: paket(sec(G, (a, b, c) => !ick(a, b, c) && !icc(a, b, c))), kaput: paket(sec(G, biri(KD, v => v < 0.002))), cam: paket(sec(G, biri(CD, v => v < 0.002))),
      tOn: paket(ag(tamponOn, [1.68, 2.08, 0.16, 0.60, 0.98], Math.min(h, 0.045) * 0.9)), tAr: paket(ag(tamponAr, [-2.08, -1.64, 0.19, 0.62, 0.98], Math.min(h, 0.045) * 0.9)), ...parcalarKur(s) };
    tekerKur(s); return KALIP;
  }

  // ---------- Sürücünün eli ve el freni kolu ----------
  // omuz, direksiyonu tuttuğu yer ve oradaki simidin yönü, kolun mili, milden ele uzaklık, bırakılmış ve çekilmiş kolun açısı
  const TULUM = [0.045, 0.047, 0.055], ELDIVEN = [0.45, 0.03, 0.02], EL = { omuz: new T.Vector3(-0.24, 0.965, -0.17), tut: new T.Vector3(0.305, 0.865, -0.200), gidon: new T.Vector3(0.427, 0.904, 0), mil: [0.315, 0.500, -0.050], boy: 0.385, bos: -0.08, cekik: 0.44, pazu: 0.285, on: 0.290 };
  // elin duruşu: y kavradığı çubuk, x ileri, z dış yan
  function elDurus(yer, cubuk, M = new T.Matrix4()) { const Y = cubuk.clone().normalize(), X = yer.clone().sub(EL.omuz); X.addScaledVector(Y, -X.dot(Y)).normalize(); return M.makeBasis(X, Y, X.clone().cross(Y)).setPosition(yer); }
  // elin yerinden bilek ve dirsek: iki kemiğin boyu belli, dirsek aşağı ve dışa doğru durur
  const DIK = new T.Vector3(0, 1, 0), _y1 = new T.Vector3(), _y2 = new T.Vector3();
  function dirsekBul(M, bilek, dirsek) {
    bilek.set(-0.078, -0.004, 0.026).applyMatrix4(M); _y1.copy(bilek).sub(EL.omuz); const u = Math.min(_y1.length(), (EL.pazu + EL.on) * 0.998); _y1.normalize(); const x = (EL.pazu ** 2 - EL.on ** 2 + u * u) / (2 * u), h = Math.sqrt(Math.max(0, EL.pazu ** 2 - x * x));
    _y2.set(0, -1, 0.42); _y2.addScaledVector(_y1, -_y2.dot(_y1)).normalize(); return dirsek.copy(EL.omuz).addScaledVector(_y1, x).addScaledVector(_y2, h);
  }
  function yumruk(Q, M) {
    const e = (g, r, p = 0.8, m = null) => Q.ekle(g, m ? M.clone().multiply(m) : M, r, { ek: [p, 0] }), koyu = [0.020, 0.020, 0.022];
    e(Sekil.kutu(0.058, 0.086, 0.030, 0.012), ELDIVEN, 0.8, Sekil.yer(-0.013, 0, 0.031));
    for (let i = 0; i < 4; i++) { const h = 0.033 - i * 0.0215; e(Sekil.boru([[-0.006, h, 0.036], [0.022, h, 0.032], [0.035, h, 0.005], [0.024, h, -0.023], [0.001, h, -0.029]], i === 3 ? 0.0098 : 0.0114, { seg: 7, adim: 10, kubbe: 1 }), ELDIVEN); }
    e(Sekil.boru([[-0.034, 0.008, 0.024], [-0.037, 0.035, 0.002], [-0.020, 0.043, -0.024]], t => 0.0150 - 0.003 * t, { seg: 7, adim: 8, kubbe: 1 }), ELDIVEN);
    e(Sekil.boru([[-0.030, -0.002, 0.028], [-0.085, -0.004, 0.026]], t => 0.027 + 0.006 * t, { seg: 10, adim: 3 }), ELDIVEN); e(Sekil.boru([[-0.050, -0.003, 0.027], [-0.068, -0.0035, 0.0265]], 0.0325, { seg: 10, adim: 2 }), koyu, 0.7);
  }
  // hidrolik el freni: düz çubuk, lastik kavrama ve kırmızı topuz (mil 0,0,0'da, kol +y boyunca)
  function elFreniKolu(Q, M) {
    const e = (g, r, p, mt, m = null) => Q.ekle(g, m ? M.clone().multiply(m) : M, r, { ek: [p, mt] }), b = EL.boy;
    e(Sekil.boru([[0, -0.02, 0], [0, b - 0.06, 0]], t => 0.0135 - 0.003 * t, { seg: 10, adim: 3 }), [0.58, 0.59, 0.61], 0.28, 1);
    e(Sekil.boru([[0, b - 0.075, 0], [0, b + 0.062, 0]], t => 0.0172 + 0.0011 * Math.sin(t * 62), { seg: 12, adim: 44 }), [0.016, 0.016, 0.017], 0.85, 0); e(Sekil.silindir(0.0205, 0.0205, 0.007, 16, 0.002), [0.60, 0.61, 0.63], 0.25, 1, Sekil.yer(0, b - 0.080, 0)); e(Sekil.silindir(0.0165, 0.0200, 0.020, 16, 0.005), [0.55, 0.025, 0.018], 0.3, 0.6, Sekil.yer(0, b + 0.061, 0));
  }
  function elFreniTaban(Q) {
    const [x, yy, z] = EL.mil, y = Sekil.yer, e = (g, m, r, p, mt = 0) => Q.ekle(g, m, r, { ek: [p, mt] }), CEL = [0.42, 0.43, 0.45];
    for (const k of [-1, 1]) e(Sekil.uzat([[-0.060, -0.045], [0.075, -0.045], [0.055, 0.050], [0.020, 0.070], [-0.020, 0.030]], 0.005, 0.0012), y(x, yy + 0.035, z + k * 0.024), CEL, 0.35, 0.9);
    e(Sekil.silindir(0.009, 0.009, 0.066, 12, 0.002), y(x, yy, z - 0.033, PI / 2), [0.7, 0.7, 0.72], 0.25, 1); e(Sekil.silindir(0.0165, 0.0165, 0.105, 14, 0.003), y(x + 0.012, yy + 0.075, z, 0, 0, -PI / 2), [0.60, 0.60, 0.62], 0.3, 0.95); e(Sekil.silindir(0.020, 0.018, 0.038, 14, 0.003), y(x + 0.078, yy + 0.090, z), [0.62, 0.55, 0.34], 0.35); e(Sekil.silindir(0.0205, 0.0215, 0.010, 14, 0.002), y(x + 0.078, yy + 0.128, z), [0.02, 0.02, 0.022], 0.5);
  }

  // ---------- Küçük parçalar ----------
  function parcalarKur(s) {
    let kolBas = 0;
    const y = Sekil.yer, Y = () => new Sekil.Yapi({ ek: 'zPm', ekBoy: 2 }), G = Y(), K = [0.022, 0.022, 0.023], e = (Q, g, m, r, p = 0.6, mt = 0) => Q.ekle(g, m, r, { ek: [p, mt] }), KR = [0.75, 0.76, 0.78], SG = [10, 16, 22][s - 1];
    const son = Q => { const g = Q.bitir(), o = paket({ P: g.attributes.position.array.slice(), N: g.attributes.normal.array.slice(), I: Array.from(g.index.array) }); o.renk = g.attributes.color.array; o.pm = g.attributes.zPm.array; g.dispose(); return o; };
    // çamurluk kaşları
    for (const [cx, cz] of TK) {
      const sy = Math.sign(cz), n = SG * 2, P = [], N = [], I = [], Uu = []; const a0 = -0.225, a1 = PI + 0.225; const kes = [[0.386, -0.16, 0], [0.386, 0.016, 0], [0.394, 0.030, 1], [0.436, 0.027, 1], [0.476, -0.012, 1]];
      for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, ux = Math.cos(a), uy = Math.sin(a), zg = r => { const px = cx + ux * r, py = Math.max(0.21, WY0 + uy * r); return vur(govde, [px, py, sy * 1.2], [0, 0, -sy])[2] * sy; }, z0 = Math.max(zg(0.42), 0.845); for (const [r, z] of kes) { const zk = r > 0.47 ? zg(r) - 0.004 : z0 + z; P.push(cx + ux * r, WY0 + uy * r, sy * zk); N.push(0, 0, sy); Uu.push(a, r); } }
      const m = kes.length; for (let i = 0; i < n; i++) for (let j = 0; j < m - 1; j++) { const p = i * m + j, q = p + 1, u = p + m, v = u + 1; if (sy > 0) I.push(p, u, q, q, u, v); else I.push(p, q, u, q, v, u); }
      const g = Sekil.geoYap ? Sekil.geoYap(P, N, Uu, I) : null; e(G, Sekil.yumusat(g, 50), null, K, 0.55);
      // davlumbaz: tekerin arkasındaki koyu oyuk
      const dv = new T.CylinderGeometry(0.405, 0.405, 0.40, SG, 1, true, 0, PI * 2); dv.rotateX(PI / 2); e(G, dv, y(cx, WY0, sy * 0.64), [0.010, 0.010, 0.010], 0.95); const dc = new T.CircleGeometry(0.405, SG); e(G, dc, y(cx, WY0, sy * 0.45, 0, sy > 0 ? 0 : PI), [0.010, 0.010, 0.010], 0.95);
      // yay, amortisör ve salıncak
      if (s > 1) { const yh = []; for (let i = 0; i <= 26; i++) { const t = i / 26; yh.push([cx + Math.cos(t * 28) * 0.058, 0.36 + t * 0.36, sy * 0.56 + Math.sin(t * 28) * 0.058]); } e(G, Sekil.boru(yh, 0.008, { seg: 5, adim: 90 }), null, [0.65, 0.05, 0.04], 0.4, 0.1); e(G, Sekil.silindir(0.022, 0.022, 0.42, 8), y(cx, 0.32, sy * 0.56), [0.6, 0.55, 0.15], 0.35, 0.7); e(G, Sekil.boru([[cx + 0.16, 0.27, sy * 0.20], [cx, 0.29, sy * 0.66], [cx - 0.16, 0.27, sy * 0.20]], 0.020, { seg: 6, adim: 8 }), null, [0.05, 0.05, 0.055], 0.5, 0.5); }
      e(G, Sekil.kutu(0.012, 0.23, 0.22, 0.004), y(cx - 0.43, 0.215, sy * 0.765, 0, 0, 0.06), cx > 0 ? K : [0.42, 0.02, 0.018], 0.7);      // paçalık
    }
    // eşik, ön dudak, spoyler
    for (const sy of [-1, 1]) { e(G, Sekil.kutu(1.58, 0.075, 0.075, 0.02), y(0.02, 0.205, sy * 0.842), K, 0.5); const k = vur(govde, [-0.29, 0.812, sy * 1.2], [0, 0, -sy]); e(G, Sekil.kutu(0.155, 0.030, 0.026, 0.009), y(k[0], k[1], k[2] + sy * 0.014, sy * -0.18), K, 0.45); e(G, Sekil.kutu(0.165, 0.052, 0.006, 0.002), y(k[0], k[1] - 0.004, k[2], sy * -0.18), [0.006, 0.006, 0.006], 0.8); }
    e(G, Sekil.uzat([[1.74, -0.70], [1.90, -0.735], [2.03, -0.56], [2.062, -0.25], [2.066, 0], [2.062, 0.25], [2.03, 0.56], [1.90, 0.735], [1.74, 0.70]], 0.018, 0.005), y(0, 0.198, 0, PI / 2, 0, 0), K, 0.45);
    { const P = []; for (let i = -6; i <= 6; i++) P.push([-1.66 - 0.10 * Math.cos(i / 6 * 1.2) + 0.12, 0, i / 6 * 0.60]); const sp = Sekil.uzat([[-1.46, -0.575], [-1.79, -0.560], [-1.845, -0.40], [-1.852, 0], [-1.845, 0.40], [-1.79, 0.560], [-1.46, 0.575]], 0.036, 0.013); e(G, sp, y(0, 1.432, 0, PI / 2, 0, 0), K, 0.22); for (const z of [-0.555, 0.555]) e(G, Sekil.uzat([[-0.17, -0.055], [0.15, -0.035], [0.16, 0.030], [-0.17, 0.055]], 0.016, 0.005), y(-1.68, 1.415, z), K, 0.25); for (const z of [-0.33, 0.33]) e(G, Sekil.uzat([[-0.09, 0.05], [0.07, 0.05], [0.13, -0.06], [0.02, -0.06]], 0.022, 0.006), y(-1.60, 1.392, z), K, 0.3); }
    // tavan hava kepçesi ve anten
    e(G, Sekil.uzat([[-0.17, 0], [0.15, 0], [0.17, 0.045], [0.05, 0.062], [-0.17, 0.012]], 0.34, 0.012), y(-0.12, 1.424, 0), K, 0.35); e(G, Sekil.kutu(0.01, 0.034, 0.29, 0.002), y(0.053, 1.458, 0), [0.004, 0.004, 0.004], 0.9); e(G, Sekil.boru([[-1.22, 1.39, 0.18], [-1.30, 1.56, 0.18], [-1.42, 1.80, 0.18]], t => 0.0055 - 0.003 * t, { seg: 5, adim: 8 }), null, K, 0.4); e(G, Sekil.silindir(0.018, 0.026, 0.028, 10), y(-1.22, 1.385, 0.18), K, 0.4);
    // silecekler
    for (const z of [-0.46, 0.14]) { const n = [[0.06, 0.952], [0.12, 1.00], [0.34, 1.045], [0.54, 1.075]].map(([dz, yy]) => { const p = vur(govde, [1.6, yy, z + dz], [-1, 0, 0]); return [p[0] + 0.022, p[1] + 0.010, p[2]]; }); e(G, Sekil.boru(n, 0.007, { seg: 5, adim: 12 }), null, K, 0.5); }
    // egzoz: susturucu ve iki uç
    for (const z of [0.40, 0.51]) { e(G, Sekil.torna([[0.026, -0.11], [0.026, 0.092], [0.036, 0.098], [0.040, 0.09], [0.038, -0.11]], 16), y(-2.00, 0.262, z, 0, 0, PI / 2), [0.72, 0.66, 0.58], 0.22, 1); e(G, new T.CircleGeometry(0.030, 14), y(-1.93, 0.262, z, 0, -PI / 2), [0.004, 0.004, 0.004], 1); }
    e(G, Sekil.boru([[1.1, 0.19, 0.10], [0.4, 0.165, 0.16], [-0.6, 0.165, 0.16], [-1.05, 0.25, 0.30], [-1.55, 0.26, 0.44]], 0.032, { seg: 8, adim: 22 }), null, [0.35, 0.30, 0.25], 0.5, 0.9); e(G, Sekil.boru([[0.25, 0.165, 0.16], [-0.25, 0.165, 0.16]], 0.075, { seg: 10, adim: 4 }), null, [0.32, 0.29, 0.26], 0.55, 0.9); e(G, Sekil.kutu(0.30, 0.13, 0.34, 0.05), y(-1.66, 0.275, 0.45), [0.40, 0.37, 0.34], 0.45, 0.9);
    e(G, Sekil.boru([[-1.26, 0.30, -0.60], [-1.26, 0.27, 0], [-1.26, 0.30, 0.60]], 0.034, { seg: 8, adim: 8 }), null, [0.04, 0.04, 0.042], 0.6, 0.5); e(G, new T.SphereGeometry(0.115, 12, 9), y(-1.26, 0.27, 0), [0.05, 0.05, 0.052], 0.6, 0.5);
    // çeki halkaları
    e(G, Sekil.halka(0.034, 0.008, 18, 6), y(2.035, 0.268, 0.52, PI / 2, 0, 0), [0.75, 0.03, 0.02], 0.4, 0.2); e(G, Sekil.halka(0.034, 0.008, 18, 6), y(-2.030, 0.300, -0.45, PI / 2, 0, 0), [0.75, 0.03, 0.02], 0.4, 0.2);
    // far çerçeveleri
    const FAR = [[0.655, 0.0705, 0], [0.475, 0.058, 0]], lamba = []; for (const sy of [-1, 1]) for (const [z, r] of FAR) { const p = [vur(govde, [2.3, 0.640, sy * z], [-1, 0, 0])[0], 0.640, sy * z]; e(G, Sekil.torna([[r + 0.012, -0.05], [r + 0.012, 0.010], [r + 0.005, 0.016], [r, 0.010], [r, -0.02]], 26), y(p[0] + 0.002, p[1], p[2], 0, 0, -PI / 2), [0.03, 0.03, 0.032], 0.25, 0.4); lamba.push([p[0] + 0.004, p[1], p[2], r, sy < 0 ? 0 : 1]); }
    for (const sy of [-1, 1]) { const p = vur(tamponOn, [2.4, 0.330, sy * 0.585], [-1, 0, 0]); e(G, Sekil.torna([[0.062, -0.03], [0.062, 0.006], [0.054, 0.010], [0.050, 0.002]], 20), y(p[0] + 0.004, p[1], p[2], 0, 0, -PI / 2), K, 0.4); lamba.push([p[0] + 0.004, p[1], p[2], 0.051, sy < 0 ? 2 : 3]); }
    { const p = vur(tamponAr, [-2.4, 0.448, 0], [1, 0, 0]); e(G, Sekil.kutu(0.022, 0.150, 0.60, 0.006), y(p[0] - 0.006, 0.452, 0), K, 0.5); const q = vur(tamponOn, [2.4, 0.452, 0], [-1, 0, 0]); e(G, Sekil.kutu(0.018, 0.130, 0.56, 0.005), y(q[0] + 0.004, 0.452, 0), K, 0.5); }
    // motor bölümü (kaput açılınca görünür)
    e(G, Sekil.kutu(0.56, 0.30, 0.62, 0.03), y(1.42, 0.53, 0.02), [0.10, 0.10, 0.105], 0.55, 0.7); e(G, Sekil.kutu(0.40, 0.055, 0.30, 0.016), y(1.42, 0.705, 0.02), [0.55, 0.025, 0.020], 0.38, 0.1); for (let i = 0; i < 4; i++) e(G, Sekil.boru([[1.30 + i * 0.085, 0.70, 0.14], [1.30 + i * 0.085, 0.725, 0.27], [1.30 + i * 0.085, 0.60, 0.40]], 0.021, { seg: 7, adim: 8 }), null, [0.62, 0.63, 0.65], 0.3, 0.95);
    e(G, Sekil.kutu(0.19, 0.18, 0.26, 0.012), y(1.12, 0.66, -0.50), [0.02, 0.02, 0.022], 0.5); e(G, Sekil.kutu(0.05, 0.30, 1.10, 0.01), y(1.76, 0.53, 0), [0.03, 0.03, 0.032], 0.6, 0.6); e(G, Sekil.silindir(0.075, 0.075, 0.09, 14), y(1.14, 0.62, 0.46), [0.85, 0.85, 0.8], 0.4); e(G, Sekil.boru([[1.12, 0.79, -0.58], [1.15, 0.80, 0], [1.12, 0.79, 0.58]], 0.016, { seg: 7, adim: 8 }), null, [0.7, 0.03, 0.025], 0.35, 0.2);
    // iç mekân
    const D = G, icBas = G.I.length; {      // düşük kalitede kabin yalnız içinden bakılan arabada çizilir (icBas'tan sonrası)
      const S1 = [0.018, 0.018, 0.020], S2 = [0.34, 0.018, 0.016]; e(D, Sekil.kutu(2.3, 0.03, 1.42, 0.01), y(-0.35, 0.315, 0), S1, 0.95);
      e(D, Sekil.uzat([[0.42, 0.62], [0.46, 0.90], [0.56, 0.965], [0.86, 0.95], [0.98, 0.70], [0.98, 0.45], [0.55, 0.45]], 1.44, 0.02), y(0, 0, 0), S1, 0.8); e(D, Sekil.kutu(0.10, 0.075, 0.34, 0.02), y(0.44, 0.93, -0.36), S1, 0.6); e(D, Sekil.kutu(0.55, 0.20, 0.20, 0.03), y(0.10, 0.42, 0), S1, 0.7);
      for (const z of [-0.36, 0.36]) { e(D, Sekil.kutu(0.52, 0.13, 0.46, 0.04), y(-0.12, 0.44, z, 0, 0, 0.10), S1, 0.9); e(D, Sekil.kutu(0.12, 0.62, 0.44, 0.045), y(-0.44, 0.76, z, 0, 0, 0.20), S1, 0.9); for (const k of [-1, 1]) { e(D, Sekil.kutu(0.17, 0.44, 0.055, 0.022), y(-0.37, 0.80, z + k * 0.215, 0, 0, 0.20), S2, 0.9); e(D, Sekil.kutu(0.45, 0.11, 0.05, 0.022), y(-0.10, 0.515, z + k * 0.215, 0, 0, 0.10), S2, 0.9); } e(D, Sekil.kutu(0.10, 0.17, 0.26, 0.035), y(-0.525, 1.125, z, 0, 0, 0.14), S1, 0.9); for (const k of [-1, 1]) e(D, Sekil.kutu(0.022, 0.40, 0.042, 0.003), y(-0.352, 0.86, z + k * 0.085, 0, 0, 0.20), [0.60, 0.03, 0.025], 0.8); }
      const bo = (l, r = 0.021) => e(D, Sekil.boru(l, r, { seg: 8, adim: l.length * 5 }), null, [0.62, 0.63, 0.64], 0.35, 0.05); bo([[-0.60, 0.33, -0.70], [-0.60, 0.95, -0.70], [-0.60, 1.30, -0.565], [-0.60, 1.345, -0.40], [-0.60, 1.345, 0.40], [-0.60, 1.30, 0.565], [-0.60, 0.95, 0.70], [-0.60, 0.33, 0.70]]); for (const z of [-1, 1]) { bo([[-0.60, 1.315, z * 0.53], [-0.05, 1.335, z * 0.53], [0.20, 1.285, z * 0.55], [0.72, 0.93, z * 0.66]]); bo([[-0.60, 1.31, z * 0.50], [-1.30, 0.80, z * 0.52]]); bo([[-0.60, 0.62, z * 0.70], [0.55, 0.50, z * 0.72]], 0.018); } bo([[-0.60, 0.60, -0.69], [-0.60, 1.30, 0.55]], 0.018);
      // dikiz aynası ve nazar boncuğu
      e(D, Sekil.kutu(0.018, 0.055, 0.21, 0.008), y(0.30, 1.285, 0, 0, 0, 0.2), S1, 0.4); e(D, Sekil.boru([[0.29, 1.27, 0], [0.285, 1.175, 0]], 0.0018, { seg: 4, adim: 2 }), null, [0.5, 0.5, 0.5], 0.8); for (const [r, d, c] of [[0.030, 0, [0.006, 0.035, 0.42]], [0.019, 0.004, [0.85, 0.86, 0.88]], [0.012, 0.0065, [0.05, 0.28, 0.62]], [0.0058, 0.0085, [0.005, 0.005, 0.01]]]) for (const k of [-1, 1]) e(D, new T.CircleGeometry(r, 18), y(0.285 + k * (0.003 + d), 1.148, 0, 0, k * PI / 2), c, 0.12);
      // sürücü: tulum, kollar
      const zs = -0.36; e(D, Sekil.kure([0.145, 0.27, 0.205], 14, 12), y(-0.27, 0.80, zs, 0, 0, 0.16), [0.045, 0.047, 0.055], 0.9); for (const k of [-1, 1]) e(D, Sekil.boru([[-0.10, 0.545, zs + k * 0.10], [0.30, 0.62, zs + k * 0.12], [0.62, 0.42, zs + k * 0.10]], 0.072, { seg: 8, adim: 10 }), null, TULUM, 0.9);
      // kollar en sonda: sağ kol ile el freni kolu, sürücü gözünde hareketlisi çizilirken gizlenir (kolBas'tan sonrası)
      const kolCiz = k => { const M = elDurus(EL.tut, EL.gidon), b = new T.Vector3(), d = dirsekBul(M, b, new T.Vector3()), A = k > 0 ? null : new T.Matrix4().makeScale(1, 1, -1).setPosition(0, 0, 2 * zs); e(D, Sekil.boru([EL.omuz, d, b], [0.060, 0.050, 0.037], { seg: 12, adim: 16, kubbe: 1 }), A, TULUM, 0.9); for (const u of [0.70, 0.78, 0.86]) e(D, Sekil.halka(0.0425 - u * 0.0015, 0.0035, 16, 5), (A || new T.Matrix4()).clone().multiply(new T.Matrix4().compose(d.clone().lerp(b, u), new T.Quaternion().setFromUnitVectors(DIK, b.clone().sub(d).normalize()), new T.Vector3(1, 1, 1))), TULUM.map(v => v * 0.7), 0.95); yumruk(D, A ? A.multiply(M) : M); };
      kolCiz(-1); kolBas = G.I.length; kolCiz(1); elFreniKolu(D, y(EL.mil[0], EL.mil[1], EL.mil[2], 0, 0, EL.bos)); elFreniTaban(D);
    }
    // kask (oyuncu renginde ayrı parça)
    const KS = Y(); e(KS, Sekil.kure([0.150, 0.143, 0.132], 22, 16), y(0, 0, 0), [1, 1, 1], 0.22); e(KS, Sekil.kure([0.154, 0.147, 0.136], 22, 8, { f0: PI - 1.15, fl: 2.3, t0: 1.22, tl: 0.52 }), y(0, 0, 0), [0.012, 0.013, 0.016], 0.06); e(KS, Sekil.kutu(0.09, 0.072, 0.165, 0.03), y(0.098, -0.088, 0), [1, 1, 1], 0.25); e(KS, Sekil.halka(0.142, 0.008, 26, 6), y(-0.004, -0.045, 0, 0, 0, 0.10), [0.02, 0.02, 0.02], 0.5);
    // direksiyon
    const DR = Y(); e(DR, Sekil.halka(0.165, 0.0155, 30, 8), null, K, 0.75); for (const a of [PI / 2 + 0.2, -PI / 2 - 0.2, PI]) e(DR, Sekil.kutu(0.15, 0.008, 0.032, 0.002), y(Math.cos(a) * 0.085, -0.006, Math.sin(a) * 0.085, 0, -a, 0), [0.55, 0.56, 0.58], 0.3, 0.9); e(DR, Sekil.silindir(0.032, 0.036, 0.022, 16), y(0, -0.014, 0), [0.55, 0.03, 0.02], 0.4); e(DR, Sekil.kutu(0.034, 0.034, 0.024, 0.002), y(0.165, 0, 0), [0.75, 0.6, 0.05], 0.7);      // düz giderken işaret tam yukarıda
    // yan aynalar
    const AY = Y(); e(AY, Sekil.uzat([[-0.050, -0.052], [0.030, -0.046], [0.062, 0], [0.030, 0.048], [-0.050, 0.055]], 0.19, 0.016), y(0, 0, 0.115), [1, 1, 1], 0.25); e(AY, Sekil.kutu(0.004, 0.088, 0.165, 0.001), y(-0.052, 0.001, 0.115), [0.85, 0.88, 0.92], 0.03, 1); e(AY, Sekil.kutu(0.055, 0.030, 0.07, 0.01), y(0.012, -0.030, 0.012), K, 0.5);
    // far camları
    const L = { p: [], n: [], l: [], i: [] }; for (const [x, yy, z, r, no] of lamba) { const b = L.p.length / 3, m = 24; const ek = (a, q) => { const u = Math.cos(a) * q, v = Math.sin(a) * q; L.p.push(x + 0.016 * (1 - q * q), yy + v * r, z + u * r); const nx = 1, l = Math.hypot(1, 0.35 * q); L.n.push(nx / l, v * 0.35 / l, u * 0.35 / l); L.l.push(u, v, no); }; ek(0, 0); for (const q of [0.5, 1]) for (let i = 0; i < m; i++) ek(i / m * 2 * PI, q); for (let i = 0; i < m; i++) { const j = (i + 1) % m; L.i.push(b, b + 1 + j, b + 1 + i); L.i.push(b + 1 + i, b + 1 + j, b + 1 + m + i, b + 1 + j, b + 1 + m + j, b + 1 + m + i); } }
    const far = paket({ P: new Float32Array(L.p), N: new Float32Array(L.n), I: L.i }); far.l = new Float32Array(L.l);
    return { parca: Object.assign(son(G), { kolBas, disari: s > 1 ? Infinity : icBas }), kask: KS.bitir(), direk: DR.bitir(), ayna: son(AY), far, lamba };
  }

  // ================= Tekerlekler: bütün arabalarınki birlikte çizilir =================
  const TEK = { max: 32, m: null, bos: [] };
  function jantYazi() { return Yol3B.tuval(2048, 128, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = '400 92px "Lilita One", "Arial Black", Impact'; g.textBaseline = 'middle'; g.textAlign = 'center'; for (let i = 0; i < 2; i++) { g.fillText('DEDE LASTİK', w * (0.17 + i * 0.5), h * 0.55); g.font = '700 46px Arial'; g.fillText('205/50 R17', w * (0.42 + i * 0.5), h * 0.55); g.font = '400 92px "Lilita One", "Arial Black", Impact'; } }); }
  function tekerKur(s) {
    if (TEK.m) { TEK.m.forEach(m => { m.removeFromParent(); m.geometry.dispose(); m.dispose(); }); } const SG = [20, 32, 48][s - 1], R = TR;
    const la = Sekil.torna([[0.210, -0.086], [0.222, -0.099], [0.245, -0.1045], [0.275, -0.1045], [0.300, -0.099], [0.316, -0.086], [R - 0.001, -0.070], [R, -0.035], [R, 0], [R, 0.035], [R - 0.001, 0.070], [0.316, 0.086], [0.300, 0.099], [0.275, 0.1045], [0.245, 0.1045], [0.222, 0.099], [0.210, 0.086]], SG); la.rotateX(PI / 2);
    const lm = TEK.lm ||= (() => { const m = new T.MeshStandardMaterial({ color: 0x17171a, roughness: 0.86, metalness: 0 }); m.userData.paylasimli = true; const y = { value: jantYazi() }; m.onBeforeCompile = sh => { Gorsel.ortakEkle(sh); sh.uniforms.tYz = y; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vT; attribute float zPat;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vT = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vT; uniform sampler2D tYz, zGurultu; uniform vec3 zToz; uniform float zIslak; float zLy; vec3 lkab( vec3 n, float h ) { vec3 sx = dFdx( - vViewPosition ), sy = dFdy( - vViewPosition ), a = cross( sy, n ), b = cross( n, sx ); float d = dot( sx, a ); return normalize( abs( d ) * n - sign( d ) * ( dFdx( h ) * a + dFdy( h ) * b ) ); }')
        .replace('#include <map_fragment>', `float lr = length( vT.xy ), la = atan( vT.y, vT.x ), lz = vT.z, ust = smoothstep( 0.318, 0.321, lr ); float pz = length( fwidth( vT ) ); float s = la * ${R.toFixed(3)}, fd = exp( - pz * 260.0 );
	float ol = max( smoothstep( 0.0052, 0.0035, abs( abs( lz ) - 0.024 ) ), smoothstep( 0.0042, 0.0028, abs( abs( lz ) - 0.064 ) ) ); float bl = abs( fract( ( s + abs( lz ) * 0.55 ) / 0.052 ) - 0.5 ) * 0.052; ol = max( ol, smoothstep( 0.0042, 0.0026, bl ) * step( 0.030, abs( lz ) ) ); ol = max( ol, smoothstep( 0.0014, 0.0008, abs( fract( ( s - lz * 0.4 ) / 0.017 ) - 0.5 ) * 0.017 ) * step( abs( lz ), 0.020 ) * 0.6 ); zLy = - ol * 0.006 * ust * fd;
	vec4 lg = texture2D( zGurultu, vec2( la * 0.6, lr * 4.0 + lz * 3.0 ) ); vec3 lc = vec3( 0.020, 0.020, 0.021 ) * ( 0.75 + 0.5 * lg.r ); lc *= 1.0 - 0.75 * ol * ust * mix( 0.6, 1.0, fd ); if ( ust < 0.5 && lr > 0.238 && lr < 0.292 ) { float yz = texture2D( tYz, vec2( fract( ( vT.z > 0.0 ? - la : la ) / 6.2831853 ), 1.0 - ( 0.292 - lr ) / 0.054 ) ).r; lc = mix( lc, vec3( 0.72, 0.71, 0.66 ) * ( 0.7 + 0.4 * lg.g ), yz ); } zLy += ( 1.0 - ust ) * 0.0008 * sin( lr * 900.0 ) * fd * 0.4;
	lc = mix( lc, zToz * 0.55, 0.34 * smoothstep( 0.35, 0.8, lg.g ) * ( 1.0 - zIslak ) ); diffuseColor.rgb = lc;`).replace('#include <normal_fragment_maps>', 'normal = lkab( normal, zLy );'); }; m.customProgramCacheKey = () => 'lastik'; return m; })();
    // jant: kasnak + göbek (hep görünür), kollar (hızda bulanık diske döner)
    const Y = () => new Sekil.Yapi({ ek: 'zPm', ekBoy: 2 }), y = Sekil.yer, B = Y(), C = Y(), D = Y(), W = [1, 1, 1], pm = [0.30, 0.75];
    B.ekle(Sekil.torna([[0.204, -0.088], [0.217, -0.090], [0.217, -0.080], [0.196, -0.066], [0.190, 0.040], [0.200, 0.070], [0.216, 0.080], [0.219, 0.092], [0.210, 0.093], [0.199, 0.078], [0.186, 0.045], [0.186, -0.062], [0.204, -0.088]], SG).rotateX(PI / 2), null, W, { ek: pm }); B.ekle(Sekil.silindir(0.052, 0.058, 0.03, 20, 0.004).rotateX(PI / 2), y(0, 0, 0.030), W, { ek: pm }); B.ekle(Sekil.silindir(0.026, 0.030, 0.012, 18, 0.003).rotateX(PI / 2), y(0, 0, 0.060), [0.05, 0.05, 0.05], { ek: [0.4, 0.2] }); for (let i = 0; i < 5; i++) { const a = i / 5 * 2 * PI; B.ekle(Sekil.silindir(0.0065, 0.0075, 0.012, 6).rotateX(PI / 2), y(Math.cos(a) * 0.041, Math.sin(a) * 0.041, 0.058), [0.5, 0.5, 0.5], { ek: [0.25, 1] }); }
    const kol = Sekil.uzat([[0.040, -0.024], [0.110, -0.0125], [0.192, -0.017], [0.200, 0], [0.192, 0.017], [0.110, 0.0125], [0.040, 0.024]], 0.026, 0.006); Sekil.egrit(kol, (a, b, c) => [a, b, c + 0.040 + 0.030 * (a / 0.2) ** 2], 40); for (let i = 0; i < 10; i++) C.ekle(kol, y(0, 0, 0, 0, 0, i / 10 * 2 * PI), W, { ek: pm });
    // fren diski ve kaliper dönmez (disk düz olduğundan fark edilmez)
    D.ekle(Sekil.torna([[0.070, -0.010], [0.150, -0.010], [0.152, 0], [0.150, 0.010], [0.070, 0.010]], 30).rotateX(PI / 2), y(0, 0, 0.004), [0.42, 0.42, 0.43], { ek: [0.32, 1] }); D.ekle(Sekil.uzat([[0.095, -0.052], [0.165, -0.060], [0.170, 0], [0.165, 0.060], [0.095, 0.052]], 0.062, 0.010), y(0, 0, 0.004, 0, 0, 0.5), [0.60, 0.025, 0.02], { ek: [0.4, 0.05] });
    const bg = new T.RingGeometry(0.045, 0.203, 40, 1); bg.translate(0, 0, 0.068); const bm = TEK.bm ||= (() => { const m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0.6, transparent: true, depthWrite: false }); m.userData.paylasimli = true; m.onBeforeCompile = sh => { Gorsel.ortakEkle(sh); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vT;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vT = position;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vT; uniform sampler2D zGurultu;').replace('#include <map_fragment>', 'float r = length( vT.xy ), a = atan( vT.y, vT.x ), dl = clamp( ( 0.0125 + 0.012 * abs( r - 0.11 ) / 0.09 ) * 2.0 / ( r * 0.628 ), 0.0, 1.0 ); diffuseColor.a = clamp( dl * 1.35 + 0.10 * sin( a * 10.0 ) * dl, 0.0, 0.92 ); diffuseColor.rgb *= 0.55 + 0.25 * texture2D( zGurultu, vec2( r * 3.0, 0.3 ) ).r;'); }; m.customProgramCacheKey = () => 'jantB'; return m; })();
    const kur = (g, m, golge) => { const x = new T.InstancedMesh(g, m, TEK.max); x.frustumCulled = false; x.castShadow = golge; x.receiveShadow = true; x.instanceMatrix.setUsage(T.DynamicDrawUsage); for (let i = 0; i < TEK.max; i++) { x.setMatrixAt(i, SIF); x.setColorAt(i, BEYAZ); } x.userData.kalici = true; TEK.sahne?.add(x); return x; };
    TEK.m = [kur(la, lm, true), kur(B.bitir(), parcaMat(), false), kur(C.bitir(), parcaMat(), false), kur(D.bitir(), parcaMat(), false), kur(bg, bm, false)]; TEK.m[4].renderOrder = 2; if (!TEK.bos.length && !TEK.basla) { TEK.basla = 1; for (let i = TEK.max / 4 - 1; i >= 0; i--) TEK.bos.push(i); }
  }
  const SIF = new T.Matrix4().makeScale(0, 0, 0), BEYAZ = new T.Color(1, 1, 1), JANT = [0xf2efe6, 0xd8a82a, 0x33363a, 0xe9e6da, 0xc9ccd2, 0xf2efe6];

  // ================= Araba yap =================
  const kopya = (K, ek = {}) => { const g = new T.BufferGeometry(), P = K.P.slice(), N = K.N.slice(), H = new Float32Array(K.n); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('zH', new T.BufferAttribute(H, 1)); K.aR ||= new T.BufferAttribute(K.P, 3); K.aN ||= new T.BufferAttribute(K.N, 3); K.aI ||= new T.BufferAttribute(K.I, 1); g.setAttribute('zR', K.aR); g.setAttribute('zRN', K.aN); g.setIndex(K.aI); for (const k in ek) { K['a_' + k] ||= new T.BufferAttribute(ek[k][0], ek[k][1]); g.setAttribute(k, K['a_' + k]); } g.boundingSphere = new T.Sphere(new T.Vector3(0, 0.7, 0), 2.6); return { K, g, P, N, H }; };
  function yap(no, renk, ad = '') {
    renk = BOYA[no % 6];
    const K = kalipKur(), A = { no, g: new T.Group(), ad, renk, par: {}, hasar: 0, on: 0, arka: 0, kir: 0.12, don: [0, 0, 0, 0], yeni: 0, k: { tOn: 0, tAr: 0, kaput: 0 }, camD: [0, 0, 0, 0], agir: 0 }, B = Gorsel.kalite === 'dusuk' ? 1024 : 2048;
    A.g.name = 'araba'; A.g.rotation.order = 'YXZ'; const kap = kaplama(no, renk, ad, B), rk = new T.Color(renk);
    A.u = { tKap: { value: kap }, zRenk: { value: rk }, zKirM: { value: 0.12 }, zIs: { value: 0 }, zFren: { value: 0 }, zStop: { value: 0 }, zGeri: { value: 0 }, zYeni: { value: 0 }, zArSag: { value: new T.Vector4(1, 1, 0, 0) }, zFarSag: { value: new T.Vector4(1, 1, 0, 0) }, zFarG: { value: 0 }, zC: { value: [0, 1, 2, 3].map(() => new T.Vector4(0, 1.1, 0, 0)) } };
    const boya = n => boyaMat({ ...A.u, zParcaNo: { value: n } }); A.mat = { govde: boya(0), kaput: boya(1), tOn: boya(2), tAr: boya(3), cam: camMat(A.u), far: farMat(A.u) };
    const koy = (ad2, k, m, golge = true) => { const o = kopya(K[k], k === 'parca' || k === 'ayna' ? { color: [K[k].renk, 3], zPm: [K[k].pm, 2] } : k === 'far' ? { zL: [K[k].l, 3] } : {}); o.m = new T.Mesh(o.g, m); o.m.castShadow = golge; o.m.receiveShadow = true; o.m.name = ad2; A.g.add(o.m); A.par[ad2] = o; return o; };
    koy('govde', 'govde', A.mat.govde); koy('kaput', 'kaput', A.mat.kaput); koy('tOn', 'tOn', A.mat.tOn); koy('tAr', 'tAr', A.mat.tAr); koy('parca', 'parca', parcaMat(), false).g.setDrawRange(0, K.parca.disari); koy('far', 'far', A.mat.far, false); const cm = koy('cam', 'cam', A.mat.cam, false); cm.m.renderOrder = 3; cm.m.receiveShadow = false;
    // kaput menteşeden açılsın diye ayrı tutucu
    A.kaputM = new T.Group(); A.kaputM.position.set(0.99, 0.925, 0); A.g.add(A.kaputM); A.par.kaput.m.position.set(-0.99, -0.925, 0); A.kaputM.add(A.par.kaput.m);
    for (const [n, s] of [['aynaSol', -1], ['aynaSag', 1]]) { const m = new T.Mesh(K.aynaG ||= (() => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(K.ayna.P, 3)); g.setAttribute('normal', new T.BufferAttribute(K.ayna.N, 3)); g.setAttribute('color', new T.BufferAttribute(K.ayna.renk, 3)); g.setAttribute('zPm', new T.BufferAttribute(K.ayna.pm, 2)); g.setIndex(new T.BufferAttribute(K.ayna.I, 1)); return g; })(), Doku.arabaRenk?.(no) || (A.mat.ayna ||= Object.assign(parcaMat().clone(), { onBeforeCompile: parcaMat().onBeforeCompile, customProgramCacheKey: parcaMat().customProgramCacheKey, color: rk }))); m.position.set(0.60, 1.005, s * 0.795); m.scale.z = s; m.castShadow = true; A.g.add(m); A[n] = m; }
    A.kask = new T.Mesh(K.kask, A.mat.ayna); A.kask.position.set(-0.235, 1.165, -0.36); A.g.add(A.kask); A.direk = new T.Mesh(K.direk, parcaMat()); A.direkG = new T.Group(); A.direkG.position.set(0.325, 0.875, -0.36); A.direkG.rotation.z = 1.13; A.direkG.add(A.direk); A.g.add(A.direkG);
    const pm = (A.mat.plaka = new T.MeshStandardMaterial({ map: plaka(no, ad), roughness: 0.45, metalness: 0.05 })), pg = K.plakaG ||= new T.PlaneGeometry(0.52, 0.114); A.plAr = new T.Mesh(pg, pm); A.plAr.position.set(-0.021, 0.452, 0); A.plAr.rotation.y = -PI / 2; const xa = vur(tamponAr, [-2.4, 0.448, 0], [1, 0, 0])[0]; A.plAr.position.x = xa - 0.0185; A.plOn = new T.Mesh(pg, pm); A.plOn.rotation.y = PI / 2; A.plOn.position.set(vur(tamponOn, [2.4, 0.452, 0], [-1, 0, 0])[0] + 0.0145, 0.452, 0); A.par.tAr.m.add(A.plAr); A.par.tOn.m.add(A.plOn);
    A.tek = TEK.bos.pop() ?? -1; if (A.tek >= 0) for (let i = 0; i < 4; i++) for (const m of [1, 2, 4]) { TEK.m[m].setColorAt(A.tek * 4 + i, new T.Color(JANT[no % 6])); TEK.m[m].instanceColor.needsUpdate = true; }
    return A;
  }
  function sil(A) { if (A.silindi) return; A.silindi = true; if (KOL?.A === A) kolBirak(); A.g.removeFromParent(); for (const k in A.par) A.par[k].g.dispose(); for (const k in A.mat) A.mat[k].dispose(); A.u.tKap.value.dispose(); A.mat.plaka.map.dispose(); if (A.tek >= 0) { for (let i = 0; i < 4; i++) TEK.m.forEach(m => { m.setMatrixAt(A.tek * 4 + i, SIF); m.instanceMatrix.needsUpdate = true; }); TEK.bos.push(A.tek); A.tek = -1; } }

  // ================= Hasar =================
  const sertlik = (x, y) => (x > 0.95 || x < -1.35 ? 1 : y > 0.95 ? 0.62 : 0.48);
  // k: {lx,ly,lz, lnx,lny,lnz (içeri bakar), guc, ne}. Döndürdüğü liste efektler içindir.
  function hasarVer(A, k) {
    const olan = [], g = k.guc; if (g < 2.5) return olan; const n = new T.Vector3(k.lnx, k.lny, k.lnz); if (n.lengthSq() < 0.01) n.set(-Math.sign(k.lx) || 1, 0, 0); n.normalize();
    const kure = k.ne === 'gulle' || k.ne === 'mayin', D = Math.min(0.36, 0.013 * (g - 1.5) * (k.ne === 'ray' ? 0.65 : k.ne === 'lastik' ? 0.25 : k.ne === 'yer' ? 0.7 : k.ne === 'pres' ? 1.6 : 1)), Rr = (kure ? 0.50 : 0.42) + D * 1.6;
    if (k.ne !== 'mayin' && D > 0.004) { const t1 = new T.Vector3(n.z, 0.2, -n.x).normalize(), tohum = (A.agir * 7.3 + k.lx * 3.1 + k.lz * 5.7); for (const ad in A.par) { const o = A.par[ad]; if (o.koptu) continue; ez(o, k, n, D, Rr, t1, tohum, g, kure); } }
    for (const [pl, par, i0] of [[A.plOn, 'tOn', 1], [A.plAr, 'tAr', -1]]) { const o = A.par[par]; if (o.koptu) continue; const Q = o.K.P; if (o.K.plk === undefined) { let e = 9; for (let i = 0; i < Q.length; i += 3) { const u = (Q[i] - i0 * 2.02) ** 2 + (Q[i + 1] - 0.45) ** 2 + Q[i + 2] ** 2; if (u < e) { e = u; o.K.plk = i; } } } const i = o.K.plk; pl.userData.x0 ??= pl.position.x; pl.position.x = pl.userData.x0 + (o.P[i] - Q[i]); pl.position.y = 0.452 + (o.P[i + 1] - Q[i + 1]); pl.position.z = o.P[i + 2] - Q[i + 2]; pl.rotation.x = kis((o.P[i] - Q[i]) * 1.6, -0.4, 0.4) * (k.lz > 0 ? 1 : -1); }
    A.agir += g; const yan = Math.abs(k.lz) > 0.62 && Math.abs(n.z) > 0.6;
    // camlar: ön, arka, sol, sağ
    const cat = (i, u, v, m) => { const c = A.u.zC.value[i]; if (c.w > 0.5) return; if (c.z < 0.05) { c.x = u; c.y = v; } c.z = Math.min(1.25, c.z + m); if (c.z > 1.05) { c.w = 1; olan.push(['cam', i]); } else olan.push(['catlak', i]); };
    if (g > 8 && k.lx > 1.1) cat(0, kis(k.lz, -0.5, 0.5), 1.03, (g - 5) * 0.030); if (g > 9 && k.lx < -1.1) cat(1, kis(k.lz, -0.45, 0.45), 1.08, (g - 5) * 0.045); if (yan && g > 6) cat(k.lz < 0 ? 2 : 3, kis(k.lx, -1.3, 0.45), 1.05, (g - 3) * 0.050); if (k.ly > 1.0 && g > 5) { cat(0, kis(k.lz, -0.5, 0.5), 1.3, g * 0.045); cat(k.lz < 0 ? 2 : 3, 0, 1.3, g * 0.05); }
    if (k.ne === 'mayin') { for (let i = 0; i < 4; i++) cat(i, (i % 2 ? 0.2 : -0.2), 1.02, 0.35 + 0.35 * Math.random()); A.u.zIs.value = Math.min(0.85, A.u.zIs.value + 0.42); }
    // lambalar
    const s = k.lz < -0.12 ? 0 : k.lz > 0.12 ? 1 : -1; if (k.lx > 1.55 && g > 5) for (const i of s < 0 ? [0, 1] : [s]) { const v = A.u.zFarSag.value; const c = i ? 'y' : 'x'; if (v[c] > 0.5) { v[c] = 0; olan.push(['far', i]); } } if (k.lx < -1.55 && g > 6) for (const i of s < 0 ? [0, 1] : [s]) { const v = A.u.zArSag.value, c = i ? 'y' : 'x'; if (v[c] > 0.5) { v[c] = 0; olan.push(['stop', i]); } }
    if (Math.abs(k.lz) > 0.6 && k.lx > -0.1 && k.lx < 1.45 && g > 4) { const a = k.lz < 0 ? 'aynaSol' : 'aynaSag'; if (A[a].visible) olan.push(['kop', a]); }
    // tampon ve kaput: önce gevşer, sonra kopar
    if (k.lx > 1.45) { A.on += g; A.gevsek = k.lz >= 0 ? 1 : -1; if (A.k.tOn < 2 && A.on > 34) { A.k.tOn = 2; olan.push(['kop', 'tOn']); } else if (A.k.tOn < 1 && A.on > 13) { A.k.tOn = 1; olan.push(['gevse', 'tOn']); } if (A.k.kaput < 2 && A.on > 46) { A.k.kaput = 2; olan.push(['kop', 'kaput']); } else if (A.k.kaput < 1 && A.on > 17) { A.k.kaput = 1; olan.push(['gevse', 'kaput']); } }
    if (k.lx < -1.45) { A.arka += g; A.gevsekA = k.lz >= 0 ? 1 : -1; if (A.k.tAr < 2 && A.arka > 34) { A.k.tAr = 2; olan.push(['kop', 'tAr']); } else if (A.k.tAr < 1 && A.arka > 14) { A.k.tAr = 1; olan.push(['gevse', 'tAr']); } }
    return olan;
  }
  function ez(o, k, n, D, R, t1, tohum, guc, kure) {
    const { P, H, K } = o, Q = K.P, cx = k.lx, cy = k.ly, cz = k.lz; let deg = 0; const rr = R * R, bur = Math.min(1, D / 0.13), dk = Math.min(0.62, 0.10 + guc / 30);
    for (let i = 0, j = 0; i < P.length; i += 3, j++) {
      const dx = P[i] - cx, dy = P[i + 1] - cy, dz = P[i + 2] - cz, al = dx * n.x + dy * n.y + dz * n.z; if (al > R * 1.3 || al < -0.6) continue; const lat = dx * dx + dy * dy + dz * dz - al * al; if (lat > rr) continue;
      const q = 1 - lat / rr, w = q * q * (3 - 2 * q), x = Q[i], y = Q[i + 1], z = Q[i + 2], ns = Sekil.gurultu(x * 5.5 + tohum, y * 5.5, z * 5.5), s = sertlik(x, y); let it = Math.max(D * w * (0.75 + 0.5 * ns) - Math.max(al, -0.05), D * w * Math.exp(-Math.max(al, 0) / 0.30) * (0.45 + 0.35 * ns)); if (it < 0) it = 0; if (kure) it *= 1.15; it *= s;
      const f = (dx * t1.x + dy * t1.y + dz * t1.z) * 19 + ns * 5, kv = Math.sin(f) * 0.024 * bur * w * (1 - w * 0.6) * s * Math.exp(-Math.max(al, 0) / 0.25);
      let nx = P[i] + n.x * (it + kv), ny = P[i + 1] + n.y * (it + kv) + (n.y > -0.5 ? 0.18 * it * (ns - 0.35) : 0), nz = P[i + 2] + n.z * (it + kv); const ex = nx - x, ey = ny - y, ez2 = nz - z, l = Math.hypot(ex, ey, ez2), mx = 0.46 * s; if (l > mx) { const c = mx / l; nx = x + ex * c; ny = y + ey * c; nz = z + ez2 * c; }
      P[i] = nx; P[i + 1] = ny; P[i + 2] = nz; H[j] = Math.min(1, H[j] + w * dk * (0.6 + 0.8 * ns) * Math.exp(-Math.max(al - D, 0) / 0.18)); deg++;
    }
    if (!deg) return; o.g.attributes.position.needsUpdate = true; o.g.attributes.zH.needsUpdate = true; const G = geoNormal(P, K.I, o.G ||= new Float32Array(P.length)), N = o.N; for (let i = 0; i < N.length; i += 3) { const x = K.N[i] + (G[i] - K.G0[i]) * 1.15, y = K.N[i + 1] + (G[i + 1] - K.G0[i + 1]) * 1.15, z = K.N[i + 2] + (G[i + 2] - K.G0[i + 2]) * 1.15, l = Math.hypot(x, y, z) || 1; N[i] = x / l; N[i + 1] = y / l; N[i + 2] = z / l; } o.g.attributes.normal.needsUpdate = true; o.bozuk = true;
  }
  function kopar(A, ad) { const m = ad.startsWith('ayna') ? A[ad] : A.par[ad].m; if (!m.visible) return null; m.updateWorldMatrix(true, false); const y = new T.Mesh(ad.startsWith('ayna') ? m.geometry : m.geometry.clone(), m.material); m.matrixWorld.decompose(y.position, y.quaternion, y.scale); y.castShadow = true; y.receiveShadow = true; y.userData.ozel = !ad.startsWith('ayna'); if (ad === 'tAr' || ad === 'tOn') { const p = (ad === 'tAr' ? A.plAr : A.plOn).clone(); y.add(p); } if (!ad.startsWith('ayna')) { const b = ad === 'kaput' ? [1.42, 0.86, 0] : ad === 'tOn' ? [1.9, 0.38, 0] : [-1.88, 0.40, 0]; const s = new T.Group(); s.position.copy(y.position).add(new T.Vector3(...b).applyQuaternion(y.quaternion)); s.quaternion.copy(y.quaternion); y.position.set(-b[0], -b[1], -b[2]); y.quaternion.identity(); s.add(y); m.visible = false; A.par[ad].koptu = true; return s; } m.visible = false; return y; }
  // Yepyeni yap
  function onar(A, parla = true) {
    for (const ad in A.par) { const o = A.par[ad]; if (o.bozuk) { o.P.set(o.K.P); o.N.set(o.K.N); o.H.fill(0); o.g.attributes.position.needsUpdate = o.g.attributes.normal.needsUpdate = o.g.attributes.zH.needsUpdate = true; o.bozuk = false; } o.koptu = false; o.m.visible = true; }
    A.aynaSol.visible = A.aynaSag.visible = true; A.on = A.arka = A.agir = 0; A.k = { tOn: 0, tAr: 0, kaput: 0 }; A.u.zIs.value = 0; A.u.zFarSag.value.set(1, 1, 0, 0); A.u.zArSag.value.set(1, 1, 0, 0); A.u.zC.value.forEach(c => c.set(0, 1.1, 0, 0)); A.par.tOn.m.rotation.set(0, 0, 0); A.par.tOn.m.position.set(0, 0, 0); A.par.tAr.m.rotation.set(0, 0, 0); A.par.tAr.m.position.set(0, 0, 0); A.kaputM.rotation.z = 0; for (const pl of [A.plOn, A.plAr]) { if (pl.userData.x0 !== undefined) pl.position.set(pl.userData.x0, 0.452, 0); pl.rotation.x = 0; } A.kir = 0.10; A.hasar = 0; if (parla) A.yeni = 0.001;
  }

  // ---------- Sürücü gözünde sağ kol: boşluğa basınca direksiyondan kola gider, çeker; bırakınca direksiyona döner ----------
  // Tek takım vardır; o an içinden bakılan arabaya takılır, o arabadaki durağan sağ kol gizlenir.
  let KOL = null; const _a = new T.Vector3(), _b = new T.Vector3(), _c = new T.Vector3();
  function kolYap() {
    const Y = () => new Sekil.Yapi({ ek: 'zPm', ekBoy: 2 }), y = Sekil.yer(0, 1, 0), g = new T.Group(), tak = Q => { const m = new T.Mesh(Q.bitir(), parcaMat()), t = new T.Group(); m.position.y = -1; m.receiveShadow = true; t.add(m); g.add(t); return t; };      // biçimler 1 m yukarıda kurulur: malzeme, yere yakın parçaları tozlu boyar
    const P = Y(), O = Y(), E = Y(), F = Y(); P.ekle(Sekil.boru([[0, 0, 0], [0, EL.pazu, 0]], t => 0.060 - 0.010 * t, { seg: 14, adim: 4, kubbe: 1 }), y, TULUM, { ek: [0.9, 0] }); O.ekle(Sekil.boru([[0, 0, 0], [0, EL.on * 0.5, 0], [0, EL.on, 0]], [0.0495, 0.046, 0.037], { seg: 14, adim: 6, kubbe: 1 }), y, TULUM, { ek: [0.9, 0] }); for (const u of [0.70, 0.78, 0.86]) O.ekle(Sekil.halka(0.0425 - u * 0.0015, 0.0035, 18, 5), Sekil.yer(0, 1 + EL.on * u, 0), TULUM.map(v => v * 0.7), { ek: [0.95, 0] });
    yumruk(E, y.clone()); elFreniKolu(F, y.clone()); return { K: KALIP, A: null, g, pazu: tak(P), on: tak(O), el: tak(E), kol: tak(F), gid: 0, cek: 0, bek: 0 };
  }
  function kolBirak() { if (!KOL?.A) return; const p = KOL.A.par.parca; KOL.g.removeFromParent(); p.g.setDrawRange(0, p.K.disari); KOL.A = null; }
  function kolGuncelle(A, s, dt) {
    if (!A.gizliKask || A.silindi) { if (KOL?.A === A) kolBirak(); return; }
    if (!KOL || KOL.K !== KALIP) { kolBirak(); KOL = kolYap(); } if (KOL.A !== A) { kolBirak(); KOL.A = A; A.g.add(KOL.g); A.par.parca.g.setDrawRange(0, A.par.parca.K.kolBas); KOL.gid = KOL.cek = KOL.bek = 0; }
    const c = s.elCek ? 1 : 0; KOL.bek = c ? 0.20 : Math.max(0, KOL.bek - dt); const g = KOL.bek > 0 ? 1 : 0; KOL.gid += (g - KOL.gid) * (1 - Math.exp(-dt * (g ? 30 : 10))); KOL.cek += (c - KOL.cek) * (1 - Math.exp(-dt * (c ? 24 : 17)));
    const ac = EL.bos + (EL.cekik - EL.bos) * KOL.cek, e = KOL.gid * KOL.gid * (3 - 2 * KOL.gid); KOL.kol.position.set(...EL.mil); KOL.kol.rotation.z = ac;
    _b.set(-Math.sin(ac), Math.cos(ac), 0); _a.set(...EL.mil).addScaledVector(_b, EL.boy); _c.copy(EL.tut).lerp(_a, e); _c.x -= 0.045 * Math.sin(PI * e); _b.lerpVectors(EL.gidon, _b, e);
    const M = elDurus(_c, _b, _m2); KOL.el.position.setFromMatrixPosition(M); KOL.el.quaternion.setFromRotationMatrix(M);
    dirsekBul(M, _a, _c); KOL.pazu.position.copy(EL.omuz); KOL.pazu.quaternion.setFromUnitVectors(DIK, _b.copy(_c).sub(EL.omuz).normalize()); KOL.on.position.copy(_c); KOL.on.quaternion.setFromUnitVectors(DIK, _b.copy(_a).sub(_c).normalize());
  }

  // ================= Her karede =================
  const _m = new T.Matrix4(), _m2 = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _p = new T.Vector3(), _s = new T.Vector3();
  // s: {x,y,z,q,tek,direk,hizI,fren,patinaj,patlakT,nitroYaniyor,gece,hasar,geri}
  function guncelle(A, s, dt, kam) {
    A.g.position.set(s.x, s.y, s.z); if (s.q) A.g.quaternion.set(s.q[0], s.q[1], s.q[2], s.q[3]); const uz = kam ? kam.distanceTo(A.g.position) : 0, u = A.u, h = s.hizI || 0; A.uz = uz;
    A.g.updateMatrix(); A.g.matrixWorldNeedsUpdate = true; const yk = uz < 75; A.par.parca.m.visible = uz < 130; A.kask.visible = A.direkG.visible = yk && Gorsel.A.araba > 1; if (A.gizliKask) { A.kask.visible = false; A.direkG.visible = true; } if (A.gizliKask || KOL?.A === A) kolGuncelle(A, s, dt);
    u.zFren.value += ((s.fren ? 1 : 0) - u.zFren.value) * Math.min(1, dt * 22); u.zGeri.value = h < -0.6 ? 1 : 0; u.zStop.value = s.gece || 0; u.zFarG.value = s.gece || 0; A.kir = Math.min(0.9, A.kir + Math.abs(h) * dt * 0.0009); u.zKirM.value = A.kir; if (A.yeni > 0) { A.yeni += dt * 1.5; if (A.yeni >= 1) A.yeni = 0; } u.zYeni.value = A.yeni;
    A.dir = (A.dir || 0) + ((s.direk || 0) - (A.dir || 0)) * Math.min(1, dt * 14); A.direk.rotation.y = -A.dir * 1.9; const sal = Math.sin(performance.now() * 0.021) * Math.min(1, Math.abs(h) / 14); A.kask.rotation.set(0, -A.dir * 0.35, 0); A.kask.position.z = -0.36 + (A.yanG || 0) * 0.012;
    // gevşek parçalar rüzgârda sallanır
    if (A.k.kaput === 1) { const hd = 0.10 + 0.10 * kis(h / 23, 0, 1) + sal * 0.035; A.kaputM.rotation.z += (hd - A.kaputM.rotation.z) * Math.min(1, dt * 12); }
    if (A.k.tOn === 1) { const g = A.gevsek || 1, m = A.par.tOn.m; m.rotation.x = g * (0.115 + sal * 0.012); m.rotation.y = g * 0.035; m.position.y = -0.045 + sal * 0.006; } if (A.k.tAr === 1) { const g = A.gevsekA || 1, m = A.par.tAr.m; m.rotation.x = g * (0.120 + sal * 0.012); m.rotation.y = -g * 0.035; m.position.y = -0.040 + sal * 0.006; }
    // tekerlekler
    if (A.tek < 0) return; const flu = Math.abs(h) > 9.5 && Gorsel.A.araba > 1;
    for (let i = 0; i < 4; i++) {
      const [tx, tz] = TK[i], sg = tz > 0 ? 1 : -1, pat = i === 0 && (s.patlakT > 0 || s.patlak), pt = i > 1 ? s.patinaj || 0 : 0; A.don[i] = (A.don[i] + (pt < 0 ? 0 : h + (pt > 0 ? 16 : 0)) * dt / TR) % (2 * PI); const yy = TR + (s.tek ? kis(s.tek[i], -0.10, 0.15) : 0) - (pat ? 0.05 : 0), no = A.tek * 4 + i;
      _e.set(sg * -0.018 + (pat ? sg * 0.05 : 0), i < 2 ? -A.dir * 0.52 : 0, 0, 'YXZ'); _q.setFromEuler(_e); _m.compose(_p.set(tx, yy, tz), _q, _s.set(1, 1, 1)); _m.premultiply(A.g.matrix); TEK.m[3].setMatrixAt(no, sg > 0 ? _m : _m2.copy(_m).multiply(CEV));
      if (sg < 0) _m.multiply(CEV); _m2.makeRotationZ(-A.don[i] * sg); if (pat) _m2.multiply(_mP.makeScale(0.94, 0.94, 1.12)); _m.multiply(_m2); TEK.m[0].setMatrixAt(no, _m); TEK.m[1].setMatrixAt(no, _m); const fl = flu && pt >= 0; TEK.m[2].setMatrixAt(no, fl ? SIF : _m); TEK.m[4].setMatrixAt(no, fl ? _m : SIF);      // kilitlenen teker bulanık görünmez
    }
  }
  const CEV = new T.Matrix4().makeRotationY(PI), _mP = new T.Matrix4();
  const bitir = () => TEK.m?.forEach(m => { m.instanceMatrix.needsUpdate = true; });
  function kur(sahne) { TEK.sahne = sahne; kalipKur(); TEK.m.forEach(m => sahne.add(m)); }
  const gizle = A => { if (A.tek >= 0) for (let i = 0; i < 4; i++) TEK.m.forEach(m => m.setMatrixAt(A.tek * 4 + i, SIF)); };
  return { kur, yap, sil, BOYA, hasarVer, onar, kopar, guncelle, bitir, gizle, kaplama, plaka, govde, vur, parcaMat, kalipKur, get K() { return KALIP; }, TEK };
})();
