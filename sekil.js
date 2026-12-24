// =============================================================
// Yol Geçen Hanı - MODEL ATÖLYESİ (3B parça üretme araçları)
// Bütün modeller bu araçlarla kodla yontulur: pahlı kutu, torna (döner parça), profil uzatma,
// boru/kablo, yumuşak kütle, gürültüyle aşındırma. uv'ler metre cinsindendir (Doku.mat bunu bekler).
// =============================================================

const Sekil = (() => {
  const T = THREE;
  const PI = Math.PI;

  // ---------- Gürültü (tohumlu, her bilgisayarda aynı) ----------
  function rastgele(t = 1) { let a = (t * 2654435761) >>> 0 || 1; return () => { a = (a + 0x6D2B79F5) | 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }
  const h3 = (x, y, z) => { let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 2147483647 ^ 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const yum = t => t * t * (3 - 2 * t);
  function gurultu(x, y, z) {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = yum(x - X), v = yum(y - Y), w = yum(z - Z);
    const k = (a, b, t) => a + (b - a) * t;
    return k(k(k(h3(X, Y, Z), h3(X + 1, Y, Z), u), k(h3(X, Y + 1, Z), h3(X + 1, Y + 1, Z), u), v), k(k(h3(X, Y, Z + 1), h3(X + 1, Y, Z + 1), u), k(h3(X, Y + 1, Z + 1), h3(X + 1, Y + 1, Z + 1), u), v), w);
  }
  function fbm(x, y, z, o = 4) { let s = 0, a = 0.5, w = 0; for (let i = 0; i < o; i++) { s += a * gurultu(x, y, z); w += a; a *= 0.5; x = x * 2.03 + 17.1; y = y * 2.03 + 9.2; z = z * 2.03 + 5.7; } return s / w; }

  // ---------- Yerleştirme matrisi: yer(x,y,z, dönüşX,Y,Z, ölçek) ----------
  const _e = new T.Euler(), _q = new T.Quaternion(), _s = new T.Vector3(), _p = new T.Vector3();
  function yer(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) {
    _e.set(rx, ry, rz, 'YXZ'); _q.setFromEuler(_e);
    if (Array.isArray(s)) _s.set(...s); else _s.setScalar(s);
    return new T.Matrix4().compose(_p.set(x, y, z), _q, _s);
  }
  // iki nokta arasına yerleştir: parça +y boyunca uzanır
  function arasi(a, b, donus = 0) {
    const A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A).normalize();
    const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d); if (donus) q.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), donus));
    return new T.Matrix4().compose(A, q, new T.Vector3(1, 1, 1));
  }
  const uzaklik = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

  function geoYap(p, n, u, i, c) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2));
    if (c) g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
    if (i) g.setIndex(i); return g;
  }

  // ---------- Pahlı kutu: kenarları yumuşak yontulmuş (24 köşe, 44 üçgen) ----------
  function kutu(w, h, d, pah = 0.02, bozuk = 0, tohum = 1) {
    const H = [w / 2, h / 2, d / 2], b = Math.min(pah, H[0] * 0.98, H[1] * 0.98, H[2] * 0.98), P = [], N = [], U = [], I = [], id = {};
    const r = bozuk ? rastgele(tohum) : null, kay = {};
    const kose = (s) => { const k = s.join(); if (!r) return [0, 0, 0]; return (kay[k] ??= [(r() - 0.5) * bozuk, (r() - 0.5) * bozuk, (r() - 0.5) * bozuk]); };
    const ofs = r ? r() * 7 : 0;
    for (let a = 0; a < 3; a++) for (const s of [1, -1]) for (const s1 of [1, -1]) for (const s2 of [1, -1]) {
      const a1 = (a + 1) % 3, a2 = (a + 2) % 3, v = [0, 0, 0], g = [0, 0, 0]; v[a] = s * H[a]; v[a1] = s1 * (H[a1] - b); v[a2] = s2 * (H[a2] - b); g[a] = s; g[a1] = s1; g[a2] = s2;
      const k = kose(g), n = [0, 0, 0]; n[a] = s; id[`${a},${g.join()}`] = P.length / 3; P.push(v[0] + k[0], v[1] + k[1], v[2] + k[2]); N.push(...n);
      if (a === 0) U.push(v[2] * -s + ofs, v[1]); else if (a === 1) U.push(v[0] + ofs, v[2] * -s); else U.push(v[0] * s + ofs, v[1]);
    }
    const uc = (i, j, k) => {      // dışa bakacak yönde ekle
      const A = i * 3, B = j * 3, C = k * 3, ux = P[B] - P[A], uy = P[B + 1] - P[A + 1], uz = P[B + 2] - P[A + 2], vx = P[C] - P[A], vy = P[C + 1] - P[A + 1], vz = P[C + 2] - P[A + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, sx = N[A] + N[B] + N[C], sy = N[A + 1] + N[B + 1] + N[C + 1], sz = N[A + 2] + N[B + 2] + N[C + 2];
      if (nx * sx + ny * sy + nz * sz >= 0) I.push(i, j, k); else I.push(i, k, j);
    };
    const at = (a, x, y, z) => id[`${a},${x},${y},${z}`];
    for (let a = 0; a < 3; a++) for (const s of [1, -1]) { const q = (s1, s2) => { const g = [0, 0, 0]; g[a] = s; g[(a + 1) % 3] = s1; g[(a + 2) % 3] = s2; return at(a, ...g); }; uc(q(1, 1), q(-1, 1), q(-1, -1)); uc(q(1, 1), q(-1, -1), q(1, -1)); }
    for (let a = 0; a < 3; a++) { const b1 = (a + 1) % 3, c1 = (a + 2) % 3; for (const s of [1, -1]) for (const t of [1, -1]) { const g = e => { const v = [0, 0, 0]; v[a] = e; v[b1] = s; v[c1] = t; return v; }; const p = at(b1, ...g(1)), q = at(b1, ...g(-1)), x = at(c1, ...g(1)), y = at(c1, ...g(-1)); uc(p, q, x); uc(q, y, x); } }
    for (const x of [1, -1]) for (const y of [1, -1]) for (const z of [1, -1]) uc(at(0, x, y, z), at(1, x, y, z), at(2, x, y, z));
    return geoYap(P, N, U, I);
  }

  // ---------- Torna: [yarıçap, yükseklik] noktalarından döner parça; keskin köşeler keskin kalır ----------
  function torna(prof, seg = 24, o = {}) {
    const esik = Math.cos((o.keskin ?? 38) * PI / 180), bas = o.bas ?? 0, tur = o.tur ?? PI * 2, P = [], N = [], U = [], I = [], sira = [];
    const n = prof.length, nor = [];
    for (let i = 0; i < n - 1; i++) { const dx = prof[i + 1][0] - prof[i][0], dy = prof[i + 1][1] - prof[i][1], L = Math.hypot(dx, dy) || 1e-9; nor.push([dy / L, -dx / L]); }
    let boy = 0; const rOrt = o.uvR ?? Math.max(...prof.map(p => p[0])) * 0.8;
    for (let i = 0; i < n; i++) {
      if (i) boy += Math.hypot(prof[i][0] - prof[i - 1][0], prof[i][1] - prof[i - 1][1]);
      const a = nor[i - 1], b = nor[i];
      if (a && b && !prof[i][2]) { const d = a[0] * b[0] + a[1] * b[1]; if (d > esik) { const x = a[0] + b[0], y = a[1] + b[1], L = Math.hypot(x, y) || 1; sira.push([prof[i], [x / L, y / L], boy]); continue; } }
      if (a) sira.push([prof[i], a, boy, true]); if (b) sira.push([prof[i], b, boy]);
    }
    const sutun = sira.length;
    for (let j = 0; j <= seg; j++) {
      const t = bas + tur * j / seg, s = Math.sin(t), c = Math.cos(t), k = o.bicim ? o.bicim(t, j / seg) : 1;
      sira.forEach(([p, m, v]) => { const r = p[0] * (typeof k === 'function' ? k(p) : k); P.push(s * r, p[1], c * r); N.push(s * m[0], m[1], c * m[0]); U.push(t * rOrt, v); });
    }
    for (let j = 0; j < seg; j++) for (let i = 0; i < sutun - 1; i++) { if (sira[i][3]) continue; const a = j * sutun + i, b = a + sutun; const r0 = sira[i][0][0], r1 = sira[i + 1][0][0]; if (r0 > 1e-6) I.push(a, b, a + 1); if (r1 > 1e-6) I.push(b, b + 1, a + 1); }
    const g = geoYap(P, N, U, I);
    if (o.bicim) return yumusat(g, o.keskin ?? 38);
    return g;
  }

  // ---------- Profil uzatma (extrude): [x,y] noktaları ya da THREE.Shape ----------
  function sekilYap(nokta, delikler) {
    if (nokta.isShape) return nokta;
    const s = nokta.isShape || nokta.getPoints ? nokta : new T.Shape(nokta.map(p => new T.Vector2(p[0], p[1])));
    (delikler || []).forEach(d => s.holes.push(new T.Path((Array.isArray(d) ? d : []).map(p => new T.Vector2(p[0], p[1])))));
    return s;
  }
  function uzat(nokta, derin, pah = 0.004, o = {}) {
    const g = new T.ExtrudeGeometry(sekilYap(nokta, o.delik), { depth: Math.max(1e-4, derin - pah * 2), bevelEnabled: pah > 0, bevelThickness: pah, bevelSize: pah, bevelOffset: -pah, bevelSegments: o.pahSeg ?? 1, curveSegments: o.seg ?? 10, steps: o.adim ?? 1 });
    g.translate(0, 0, -derin / 2 + pah); g.clearGroups();
    return uvKutu(yumusat(g, o.keskin ?? 32));
  }
  // Kalp / yaprak gibi Bezier'li şekiller için kısayol
  const cizim = f => { const s = new T.Shape(); f(s); return s; };

  // ---------- Boru: eğri boyunca değişen kalınlıkta ----------
  // r: sayı | dizi | t => yarıçap ;  o.yassi: [genişlik, kalınlık] çarpanı ;  o.kapali: halka
  function boru(nok, r, o = {}) {
    const V = nok.map(p => (p.isVector3 ? p : new T.Vector3(...p))), kapali = !!o.kapali;
    const egri = o.duz ? new T.CurvePath() : new T.CatmullRomCurve3(V, kapali, o.tip || 'centripetal');
    if (o.duz) for (let i = 0; i < V.length - 1; i++) egri.add(new T.LineCurve3(V[i], V[i + 1]));
    const n = o.adim ?? Math.max(4, V.length * 5), m = o.seg ?? 8, P = [], N = [], U = [], I = [];
    const R = t => typeof r === 'function' ? r(t) : Array.isArray(r) ? (() => { const x = t * (r.length - 1), i = Math.min(r.length - 2, Math.floor(x)); return r[i] + (r[i + 1] - r[i]) * (x - i); })() : r;
    const nk = [], tg = []; for (let i = 0; i <= n; i++) { const t = i / n; nk.push(egri.getPointAt(t)); tg.push(egri.getTangentAt(t).normalize()); }
    const nr = [], bn = []; let x0 = o.ust ? new T.Vector3(...o.ust) : Math.abs(tg[0].y) < 0.9 ? new T.Vector3(0, 1, 0) : new T.Vector3(1, 0, 0);
    let a = x0.clone().sub(tg[0].clone().multiplyScalar(x0.dot(tg[0]))).normalize();
    for (let i = 0; i <= n; i++) { if (i) { a = a.clone().sub(tg[i].clone().multiplyScalar(a.dot(tg[i]))).normalize(); } nr.push(a); bn.push(tg[i].clone().cross(a)); }
    const boyu = egri.getLength(), [yx, yy] = o.yassi || [1, 1]; const rO = R(0.5);
    for (let i = 0; i <= n; i++) {
      const t = i / n, q = R(t), dr = (R(Math.min(1, t + 0.01)) - R(Math.max(0, t - 0.01))) / (0.02 * boyu || 1), don = (o.burgu || 0) * t;
      for (let j = 0; j <= m; j++) { const f = j / m * PI * 2 + don, c = Math.cos(f), s = Math.sin(f), dy = o.kesit ? o.kesit(f - don, t) : 1; const A = nr[i], B = bn[i], cx = c * yx * dy, sy = s * yy * dy;
        P.push(nk[i].x + (A.x * sy + B.x * cx) * q, nk[i].y + (A.y * sy + B.y * cx) * q, nk[i].z + (A.z * sy + B.z * cx) * q);
        const nx = c / yx, ny = s / yy, L = Math.hypot(nx, ny) || 1, e = -dr; const v = new T.Vector3().addScaledVector(A, ny / L).addScaledVector(B, nx / L).addScaledVector(tg[i], e).normalize(); N.push(v.x, v.y, v.z); U.push(f * rO, t * boyu); }
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const p = i * (m + 1) + j, q = p + m + 1; I.push(p, q, p + 1, p + 1, q, q + 1); }      // yüzeyler dışa bakar
    if (!kapali && o.kapak !== false) for (const uc of [0, n]) { const k0 = P.length / 3, T0 = tg[uc], yon = uc ? 1 : -1, q = R(uc / n); if (q < 1e-4) continue; const kub = o.kubbe ? q * o.kubbe : 0; const M = nk[uc].clone().addScaledVector(T0, yon * kub); P.push(M.x, M.y, M.z); N.push(T0.x * yon, T0.y * yon, T0.z * yon); U.push(0, 0);
      for (let j = 0; j <= m; j++) { const b0 = (uc * (m + 1) + j) * 3; P.push(P[b0], P[b0 + 1], P[b0 + 2]); if (kub) { const v = new T.Vector3(N[b0], N[b0 + 1], N[b0 + 2]).addScaledVector(T0, yon * 0.6).normalize(); N.push(v.x, v.y, v.z); } else N.push(T0.x * yon, T0.y * yon, T0.z * yon); U.push(Math.cos(j / m * PI * 2) * q, Math.sin(j / m * PI * 2) * q); }
      for (let j = 0; j < m; j++) { if (uc) I.push(k0, k0 + 2 + j, k0 + 1 + j); else I.push(k0, k0 + 1 + j, k0 + 2 + j); } }
    const g = geoYap(P, N, U, I);
    return o.kesit ? yumusat(g, 40) : g;
  }

  // ---------- Küre / elipsoit ----------
  function kure(r, w = 20, h = 14, o = {}) { const g = new T.SphereGeometry(1, w, h, o.f0 ?? 0, o.fl ?? PI * 2, o.t0 ?? 0, o.tl ?? PI); const R = Array.isArray(r) ? r : [r, r, r]; const u = g.attributes.uv, m = (R[0] + R[1] + R[2]) / 3; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * (o.fl ?? PI * 2) * m, u.getY(i) * (o.tl ?? PI) * m); g.scale(...R); normalle(g); return g; }
  function normalle(g) { const n = g.attributes.normal, v = new T.Vector3(); for (let i = 0; i < n.count; i++) { v.fromBufferAttribute(n, i).normalize(); n.setXYZ(i, v.x, v.y, v.z); } return g; }
  function silindir(rU, rA, h, seg = 20, pah = 0) { const b = pah; return torna(b ? [[0, 0], [rA - b, 0], [rA, b], [rU, h - b], [rU - b, h], [0, h]] : [[0, 0], [rA, 0], [rU, h], [0, h]], seg); }
  function halka(R, r, seg = 28, yan = 10, yassi) { const P = []; for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2; P.push([Math.cos(a) * R, 0, Math.sin(a) * R]); } return boru(P, r, { kapali: true, adim: seg, seg: yan, yassi, ust: [0, 1, 0] }); }

  // ---------- Normalleri açıya göre yumuşat (köşeleri böl) ----------
  function yumusat(g, aci = 35) {
    if (g.index) { const e = g; g = g.toNonIndexed(); if (e !== g) e.dispose?.(); }
    const p = g.attributes.position, n = p.count, F = n / 3, fn = new Float32Array(F * 3), fa = new Float32Array(F * 3), yerler = new Map(), esik = Math.cos(aci * PI / 180), N = new Float32Array(n * 3);
    const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
    for (let f = 0; f < F; f++) { a.fromBufferAttribute(p, f * 3); b.fromBufferAttribute(p, f * 3 + 1).sub(a); c.fromBufferAttribute(p, f * 3 + 2).sub(a); b.cross(c); fa[f * 3] = b.x; fa[f * 3 + 1] = b.y; fa[f * 3 + 2] = b.z; const L = b.length() || 1; fn[f * 3] = b.x / L; fn[f * 3 + 1] = b.y / L; fn[f * 3 + 2] = b.z / L; }
    const ank = i => `${Math.round(p.getX(i) * 2e4)},${Math.round(p.getY(i) * 2e4)},${Math.round(p.getZ(i) * 2e4)}`;
    for (let i = 0; i < n; i++) { const k = ank(i); let l = yerler.get(k); if (!l) yerler.set(k, l = []); l.push(i); }
    yerler.forEach(l => { for (const i of l) { const f = (i / 3 | 0) * 3; let x = 0, y = 0, z = 0; for (const j of l) { const h = (j / 3 | 0) * 3; if (fn[f] * fn[h] + fn[f + 1] * fn[h + 1] + fn[f + 2] * fn[h + 2] >= esik) { x += fa[h]; y += fa[h + 1]; z += fa[h + 2]; } } const L = Math.hypot(x, y, z) || 1; N[i * 3] = x / L; N[i * 3 + 1] = y / L; N[i * 3 + 2] = z / L; } });
    g.setAttribute('normal', new T.BufferAttribute(N, 3));
    return g;
  }
  // ---------- uv: en çok baktığı eksene göre düz izdüşüm (metre) ----------
  function uvKutu(g, o = {}) {
    if (g.index) g = g.toNonIndexed();
    const p = g.attributes.position, n = p.count, U = new Float32Array(n * 2), a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
    for (let f = 0; f < n; f += 3) {
      a.fromBufferAttribute(p, f); b.fromBufferAttribute(p, f + 1).sub(a); c.fromBufferAttribute(p, f + 2).sub(a); b.cross(c); const x = Math.abs(b.x), y = Math.abs(b.y), z = Math.abs(b.z);
      for (let k = 0; k < 3; k++) { const i = f + k, X = p.getX(i), Y = p.getY(i), Z = p.getZ(i); let u, v; if (o.damar === 'x') { if (x >= y && x >= z) { u = Z; v = Y; } else if (y >= z) { u = Z; v = X; } else { u = Y; v = X; } } else if (o.damar === 'z') { if (z >= x && z >= y) { u = X; v = Y; } else if (y >= x) { u = X; v = Z; } else { u = Y; v = Z; } } else if (x >= y && x >= z) { u = Z; v = Y; } else if (y >= z) { u = X; v = Z; } else { u = X; v = Y; } U[i * 2] = u; U[i * 2 + 1] = v; }
    }
    g.setAttribute('uv', new T.BufferAttribute(U, 2)); return g;
  }
  // ---------- Gürültüyle boz (eskitme, organik yüzey) ----------
  function boz(g, miktar, frek = 8, o = {}) {
    const p = g.attributes.position, n = g.attributes.normal, t = o.tohum || 0, m = new Map();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = (fbm(x * frek + t, y * frek * (o.dikey ?? 1) + t, z * frek - t, o.oktav ?? 3) - 0.5) * 2 * miktar;
      let nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i);
      if (o.sabit) { nx = ny = nz = 0; const a = fbm(x * frek + 31 + t, y * frek, z * frek, 2) - 0.5, b = fbm(x * frek, y * frek + 57 + t, z * frek, 2) - 0.5, c = fbm(x * frek, y * frek, z * frek + 91 + t, 2) - 0.5; p.setXYZ(i, x + a * 2 * miktar, y + b * 2 * miktar, z + c * 2 * miktar); continue; }
      p.setXYZ(i, x + nx * k, y + ny * k, z + nz * k);
    }
    p.needsUpdate = true;
    if (o.normal !== false) return yumusat(g, o.keskin ?? 50);
    return g;
  }
  // köşeleri fonksiyonla oynat: f([x,y,z]) → [x,y,z]
  function egrit(g, f, keskin = 40) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = f(p.getX(i), p.getY(i), p.getZ(i), i); p.setXYZ(i, v[0], v[1], v[2]); } p.needsUpdate = true; return keskin ? yumusat(g, keskin) : g; }

  // ---------- Aynı yerdeki köşeleri birleştir (küçük dosya, hızlı çizim) ----------
  function kaynastir(g) {
    if (g.index) return g;
    const ad = Object.keys(g.attributes), m = new Map(), I = [], yeni = Object.fromEntries(ad.map(k => [k, []])), n = g.attributes.position.count;
    for (let i = 0; i < n; i++) { let k = ''; for (const a of ad) { const t = g.attributes[a]; for (let j = 0; j < t.itemSize; j++) k += Math.round(t.array[i * t.itemSize + j] * (a === 'position' ? 5e4 : 500)) + ','; } let id = m.get(k); if (id === undefined) { id = m.size; m.set(k, id); for (const a of ad) { const t = g.attributes[a]; for (let j = 0; j < t.itemSize; j++) yeni[a].push(t.array[i * t.itemSize + j]); } } I.push(id); }
    const r = new T.BufferGeometry(); for (const a of ad) r.setAttribute(a, new T.Float32BufferAttribute(yeni[a], g.attributes[a].itemSize)); r.setIndex(I); return r;
  }

  // ================= Yapı: çok parçayı tek modelde topla =================
  class Yapi {
    constructor(o = {}) { this.P = []; this.N = []; this.U = []; this.C = []; this.I = []; this.W = o.agirlik ? [] : null; this.ek = o.ek ? { ad: o.ek, boy: o.ekBoy || 1, d: [] } : null; }
    // renk: sayı | [r,g,b] çarpan | fonksiyon(x,y,z) ;  ekDeger: ek özellik (dizi ya da fonksiyon)
    ekle(g, m4, renk, o = {}) {
      const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, c0 = g.attributes.color, b = this.P.length / 3, v = new T.Vector3(), nm = m4 ? new T.Matrix3().getNormalMatrix(m4) : null;
      const ters = m4 && m4.determinant() < 0; let r = null; if (renk !== undefined && renk !== null && typeof renk !== 'function') { if (Array.isArray(renk)) r = renk; else { const c = new T.Color(renk); r = [c.r, c.g, c.b]; } }
      const us = o.uv || 1, ux = o.uvx || 0, uy = o.uvy || 0;
      for (let i = 0; i < p.count; i++) {
        const lx = p.getX(i), ly = p.getY(i), lz = p.getZ(i);
        v.set(lx, ly, lz); if (m4) v.applyMatrix4(m4); this.P.push(v.x, v.y, v.z);
        let q = r || [1, 1, 1]; if (typeof renk === 'function') q = renk(v.x, v.y, v.z, lx, ly, lz); if (c0) q = [q[0] * c0.getX(i), q[1] * c0.getY(i), q[2] * c0.getZ(i)]; this.C.push(q[0], q[1], q[2]);
        if (this.W) this.W.push(o.agirlik ? (typeof o.agirlik === 'function' ? o.agirlik(lx, ly, lz) : o.agirlik) : 0);
        if (this.ek) { const e = typeof o.ek === 'function' ? o.ek(lx, ly, lz) : o.ek ?? 0; if (Array.isArray(e)) this.ek.d.push(...e); else this.ek.d.push(e); }
        v.set(n.getX(i), n.getY(i), n.getZ(i)); if (nm) v.applyMatrix3(nm).normalize(); this.N.push(v.x, v.y, v.z);
        if (o.uvf) this.U.push(...o.uvf(lx, ly, lz, u ? u.getX(i) : 0, u ? u.getY(i) : 0)); else this.U.push((u ? u.getX(i) : 0) * us + ux, (u ? u.getY(i) : 0) * us + uy);
      }
      if (g.index) { const x = g.index; for (let i = 0; i < x.count; i += 3) { const a = x.getX(i), q = x.getX(i + 1), w = x.getX(i + 2); if (ters) this.I.push(b + a, b + w, b + q); else this.I.push(b + a, b + q, b + w); } }
      else for (let i = 0; i < p.count; i += 3) { if (ters) this.I.push(b + i, b + i + 2, b + i + 1); else this.I.push(b + i, b + i + 1, b + i + 2); }
      return this;
    }
    get bos() { return !this.I.length; }
    bitir() {
      const g = geoYap(this.P, this.N, this.U, null, this.C); const n = this.P.length / 3; g.setIndex(new T.BufferAttribute(n > 65535 ? new Uint32Array(this.I) : new Uint16Array(this.I), 1));
      if (this.W) g.setAttribute('zAgirlik', new T.Float32BufferAttribute(this.W, 1)); if (this.ek) g.setAttribute(this.ek.ad, new T.Float32BufferAttribute(this.ek.d, this.ek.boy));
      g.computeBoundingSphere(); return g;
    }
    mesh(mat, o = {}) { const m = new T.Mesh(this.bitir(), mat); m.castShadow = o.golge ?? true; m.receiveShadow = o.al ?? true; return m; }
  }

  // Tek satırda malzemeli parça
  function parca(g, mat, m4, o = {}) { const m = new T.Mesh(g, mat); if (m4) { m4.decompose(m.position, m.quaternion, m.scale); } m.castShadow = o.golge ?? true; m.receiveShadow = o.al ?? true; return m; }

  return { rastgele, gurultu, fbm, yer, arasi, uzaklik, kutu, torna, uzat, cizim, boru, kure, silindir, halka, yumusat, uvKutu, boz, egrit, kaynastir, normalle, Yapi, parca, geoYap };
})();

if (typeof module !== 'undefined') module.exports = Sekil;
