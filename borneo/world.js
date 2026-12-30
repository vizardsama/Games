/* Jalan Raya Borneo: dunia 3D (three.js). Semua geometri dan tekstur dijana dalam kod. */
(function (root) {
  'use strict';
  const T = THREE, C = root.Core, FX = root.FX, { clamp, lerp, smooth, hash } = C;
  const col = h => new T.Color(h).convertSRGBToLinear();
  const dummy = new T.Object3D(), tmpC = new T.Color();

  // three.js mencampur kabus selepas tone mapping, jadi warnanya lari daripada langit. Pindahkan ke sebelum.
  for (const k of ['lambert', 'standard', 'basic']) { const L = T.ShaderLib[k === 'standard' ? 'physical' : k], f = '#include <fog_fragment>', m = '#include <tonemapping_fragment>'; for (const q of [L, T.ShaderLib[k]]) if (q.fragmentShader.indexOf(f) > q.fragmentShader.indexOf(m)) q.fragmentShader = q.fragmentShader.replace(f, '').replace(m, f + '\n' + m); }

  // Gabung beberapa bentuk jadi satu geometri berwarna. Bentuk bulat dapat normal licin; uv bukan daun menunjuk ke sudut legap tekstur daun.
  function merge(parts) {
    const P = [], N = [], K = [], U = [], v = new T.Vector3();
    for (const [g0, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0] of parts) {
      const tag = g0.userData, g = g0.index ? g0.toNonIndexed() : g0.clone();
      dummy.position.set(x, y, z); dummy.rotation.set(rx, ry, rz); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); g.applyMatrix4(dummy.matrix); g.computeVertexNormals();
      const c = col(color), p = g.attributes.position, nr = g.attributes.normal, sh = g.attributes.shade;
      for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); if (tag.round) { v.set(p.getX(i) - x, p.getY(i) - y, p.getZ(i) - z).normalize(); N.push(v.x, v.y, v.z); } else N.push(nr.getX(i), nr.getY(i), nr.getZ(i)); const k = sh ? sh.getX(i) : 1; K.push(c.r * k, c.g * k, c.b * k); if (tag.card) U.push(g.attributes.uv.getX(i), g.attributes.uv.getY(i)); else U.push(.04, .04); }
    }
    const r = new T.BufferGeometry(); r.setAttribute('position', new T.Float32BufferAttribute(P, 3)); r.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); r.setAttribute('color', new T.Float32BufferAttribute(K, 3)); r.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); return r;
  }
  const box = (w, h, d) => new T.BoxGeometry(w, h, d), cyl = (a, b, h, n = 9) => new T.CylinderGeometry(a, b, h, n), cone = (r, h, n = 9) => new T.ConeGeometry(r, h, n);
  function blob(r, d = 0, k = .3) { // bola yang dilekuk dengan noise prosedur
    const g = new T.IcosahedronGeometry(r, d), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / r, y = p.getY(i) / r, z = p.getZ(i) / r, q = 1 + (C.noise(x * 2.3 + 9 + y, z * 2.3 + 5 + y * 1.7) - .5) * k; p.setXYZ(i, p.getX(i) * q, p.getY(i) * q, p.getZ(i) * q); } g.userData.round = true; return g;
  }
  function cards(r, n, size, seed) { // kad daun di permukaan silara
    const P = [], U = [], S = [], v = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3(), o = [[-1, -1, .125, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, -1, .125, 0], [1, 1, 1, 1], [-1, 1, .125, 1]];
    for (let i = 0; i < n; i++) { const y = 1 - (i + .5) / n * 1.75, q = Math.sqrt(Math.max(0, 1 - y * y)), t = i * 2.399963 + seed; v.set(Math.cos(t) * q, y, Math.sin(t) * q); a.set(hash(i, seed) - .5, hash(i, seed + 2) - .5, hash(i, seed + 4) - .5).cross(v).normalize(); b.copy(v).cross(a).normalize().addScaledVector(v, .55).normalize(); const s = size * (.75 + hash(i, seed + 6) * .5), k = .72 + .34 * (y * .5 + .5) + (hash(i, seed + 8) - .5) * .25; for (const [e, f, u, w] of o) { P.push(v.x * r * .93 + (a.x * e + b.x * f) * s, v.y * r * .93 + (a.y * e + b.y * f) * s, v.z * r * .93 + (a.z * e + b.z * f) * s); U.push(u, w); S.push(k); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setAttribute('shade', new T.Float32BufferAttribute(S, 1)); g.userData.round = g.userData.card = true; return g;
  }
  const canopy = (list, n, size) => list.flatMap(([r, c, x, y, z], i) => [[blob(r * .86, 1), '#1d4424', x, y, z], [cards(r, n, r * size, i * 3 + r), c, x, y, z]]);
  function frond(len, w, droop) { // pelepah melengkung
    const g = new T.PlaneGeometry(w, len, 1, 3); g.translate(0, len / 2, 0); g.rotateX(Math.PI / 2 - .5); const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const q = Math.hypot(p.getZ(i), p.getY(i)) / len; p.setY(i, p.getY(i) - q * q * droop); if (q > .8) p.setX(i, p.getX(i) * .2); } return g;
  }
  function fronds(n, len, w, droop, color, y) { const a = []; for (let i = 0; i < n; i++) a.push([frond(len * (i % 2 ? 1 : .85), w, droop * (i % 2 ? 1 : .55)), i % 2 ? color[0] : color[1], 0, y, 0, 0, i / n * Math.PI * 2, 0]); return a; }
  const T1 = [[3, '#3c7d3a', 0, 8.6, 0], [2.2, '#4d9345', 1.8, 7.3, .9], [2.1, '#337034', -1.6, 7.6, -1], [1.7, '#458a40', .3, 7, -1.9]], T2 = [[3.9, '#35763a', 0, 16.4, 0], [3, '#468943', 2.8, 14.8, .6], [2.8, '#2b6232', -2.5, 15, -1.4], [2.3, '#3f8140', .4, 13.8, 2.4]];
  const far = l => l.slice(0, 3).map(([r, c, x, y, z]) => [blob(r, 1), c, x, y, z]);
  const GEO = {
    pokok: merge([[cyl(.2, .46, 7.4), '#6a5642', 0, 3.6], [cyl(.08, .16, 3, 6), '#6a5642', .9, 5.9, .4, .3, 0, -.75], [cyl(.08, .16, 3, 6), '#6a5642', -.8, 6, -.5, -.3, 0, .7], ...canopy(T1, 17, .5)]),
    rimba: merge([[cyl(.32, .62, 15), '#8a7a66', 0, 7.5], ...[0, 1.26, 2.5, 3.8, 5].map(a => [box(.14, 3.2, 1.5), '#7c6d5a', Math.sin(a) * .7, 1.1, Math.cos(a) * .7, .32 * Math.cos(a), a, 0]), [cyl(.12, .22, 5, 6), '#8a7a66', 1.4, 13, .2, 0, 0, -.7], [cyl(.12, .22, 5, 6), '#8a7a66', -1.3, 13.2, -.7, 0, 0, .7], ...canopy(T2, 18, .5)]),
    pokokJauh: merge([[cyl(.25, .45, 7, 5), '#6a5642', 0, 3.5], ...far(T1)]), rimbaJauh: merge([[cyl(.35, .7, 15, 5), '#8a7a66', 0, 7.5], ...far(T2)]),
    pain: merge([[cyl(.16, .32, 4), '#5d4836', 0, 2], [cone(2.1, 4), '#2a5a41', 0, 4.4], [cone(1.6, 3.5), '#326749', 0, 6.6], [cone(1, 3), '#3b7553', 0, 8.7]]),
    semak: merge([[blob(1, 1), '#24502a', 0, .5], [cards(1.25, 16, .6, 2), '#559845', 0, .65], [cards(.95, 10, .5, 5), '#68a74e', 1.1, .45, .4], [cards(.9, 10, .5, 8), '#47863d', -.9, .4, -.5]]),
    batu: merge([[blob(.7, 1, .9), '#83807a', 0, .15], [blob(.4, 1, .9), '#94908a', .7, .08, .3], [blob(.3, 1, .9), '#75726c', -.5, .05, .55]]),
    kelapa: merge([[cyl(.16, .3, 9, 6), '#8d7a63', 0, 4.5], ...fronds(9, 3.9, .95, 2.6, ['#5b9440', '#74ab4b'], 8.8)]),
    sawit: merge([[cyl(.5, .6, 4.4, 7), '#5c4a38', 0, 2.2], [blob(.9), '#5e3f28', 0, 4.3], ...fronds(12, 4.6, 1.05, 2.9, ['#36702f', '#4b8a3a'], 4.3)]),
    pisang: merge([[cyl(.14, .22, 2.4, 5), '#9aa65a', 0, 1.2], ...fronds(6, 2.4, .85, 1.1, ['#6fae45', '#83c052'], 2.3)]),
    rumah: merge([[box(8, 3, 6.4), '#d9c7a1', 0, 3.4], [box(8.6, .3, 7), '#7a5a3c', 0, 1.8], ...[-3.6, 0, 3.6].flatMap(x => [-2.8, 2.8].map(z => [cyl(.16, .16, 1.9, 5), '#6b513a', x, .8, z])), [cyl(.1, 5.7, 2.5, 4), '#a5452f', 0, 6.1, 0, 0, Math.PI / 4], [box(1.2, 2, .1), '#4b6f78', -1.5, 3.1, 3.25], [box(1.4, 1, .1), '#3b5560', 1.8, 3.6, 3.25], ...[1.05, 1.8, 2.55].map(x => [box(.07, 1.1, .14), '#efe6cf', x, 3.6, 3.28]), [box(1.7, .08, .2), '#efe6cf', 1.8, 3.05, 3.3], ...[.25, .55, .85, 1.15].map((y, i) => [box(1.3, .1, .32), '#7a5a3c', -1.5, y, 5.7 - i * .32]), ...[-2.4, -.6].map(x => [box(.08, 1, .08), '#7a5a3c', x, 1.8, 5.1]), [box(1.9, .07, .08), '#7a5a3c', -1.5, 2.3, 5.1], ...[-3.9, 3.9].map(x => [box(.1, 3, .1), '#efe6cf', x, 3.4, 3.25]), [box(2, .2, 2.4), '#7a5a3c', -1.5, 1.2, 4]]),
    gerai: merge([[box(5, 1, 2), '#9b6b3e', 0, .8], ...[-2.3, 2.3].flatMap(x => [-1, 1].map(z => [cyl(.07, .07, 3, 5), '#6b513a', x, 1.5, z])), [box(5.6, .14, 3), '#e8b52a', 0, 3, 0, .12], ...[-1.8, -.6, .6, 1.8].map((x, i) => [blob(.5), ['#7fc04a', '#e8542f', '#f4f0df', '#b7d85a'][i], x, 1.5, .2])]),
    kubis: merge([[blob(.42), '#8fc46a', 0, .2], [blob(.3), '#b9dc8d', 0, .4]]),
    kerbau: merge([[box(.95, 1.05, 2.1), '#4b4541', 0, 1.15], [box(.6, .6, .8), '#544d48', 0, 1.35, 1.35], [cyl(.05, .1, .8, 5), '#cfc4ae', .45, 1.65, 1.3, 0, 0, -1.1], [cyl(.05, .1, .8, 5), '#cfc4ae', -.45, 1.65, 1.3, 0, 0, 1.1], ...[-.3, .3].flatMap(x => [-.75, .75].map(z => [box(.22, .75, .24), '#3a3532', x, .37, z]))])
  };

  function canvasTex(w, h, draw, repeat) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping; return t; }
  const roadTex = solid => canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#43474d'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { const v = 60 + Math.random() * 50 | 0; g.fillStyle = `rgba(${v},${v},${v + 4},.35)`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    const m = u => (u + C.ROAD_HALF) / (2 * C.ROAD_HALF) * w;
    for (const u of [-2.9, -1.2, 1.2, 2.9]) { const q = g.createLinearGradient(m(u) - 24, 0, m(u) + 24, 0); q.addColorStop(0, '#30343800'); q.addColorStop(.5, '#30343855'); q.addColorStop(1, '#30343800'); g.fillStyle = q; g.fillRect(m(u) - 24, 0, 48, h); }
    g.fillStyle = '#e9e7df'; for (const u of [-4.25, 4.25]) g.fillRect(m(u) - 3, 0, 6, h);
    if (solid) { g.fillRect(m(-.16) - 3, 0, 5, h); g.fillRect(m(.16) - 2, 0, 5, h); } else g.fillRect(m(0) - 3, 0, 6, h * .4);
  }, true);
  const FONT = '900 {}px Overpass,"Arial Black",Arial,sans-serif', font = n => FONT.replace('{}', n);
  function signTex(lines, w = 512, h = 256, bg = '#0a4aa3') {
    return canvasTex(w, h, g => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 8; g.strokeRect(12, 12, w - 24, h - 24); g.fillStyle = '#fff'; g.textBaseline = 'middle'; const lh = (h - 50) / lines.length;
      lines.forEach(([a, b], i) => { const y = 25 + lh * (i + .54); let s = Math.min(62, lh * .72); g.font = font(s); const room = w - 70 - (b ? 90 : 0); while (g.measureText(a).width > room && s > 16) g.font = font(--s); g.textAlign = b ? 'left' : 'center'; g.fillText(a, b ? 34 : w / 2, y); if (b) { g.textAlign = 'right'; g.fillText(b, w - 34, y); } }); });
  }
  const NAMES = ['KEDAI KOPI', 'PASAR MINI', 'KEDAI RUNCIT', 'RESTORAN', 'FARMASI', 'KEDAI GAMBAR', 'BUNDLE MURAH', 'KEDAI TAYAR'];
  const shopTex = i => canvasTex(512, 512, (g, w, h) => {
    const wall = ['#e9dcc0', '#cfe0d6', '#f0cfae', '#d9dbe2', '#e8d3d0', '#dbe3c4', '#f1e3a8', '#c9d8e6'][i], sg = ['#b3261e', '#0a4aa3', '#1f7a43', '#7a2a6b', '#0f766e', '#c2570c', '#21252b', '#b38600'][i];
    g.fillStyle = wall; g.fillRect(0, 0, w, h); g.fillStyle = '#0002'; for (let y = 6; y < h; y += 170) g.fillRect(0, y, w, 6);
    for (const x of [50, 200, 350]) for (const y of [48]) { g.fillStyle = '#37505f'; g.fillRect(x, y, 112, 120); g.fillStyle = '#9fc2cf'; g.fillRect(x + 6, y + 6, 46, 108); g.fillRect(x + 60, y + 6, 46, 108); g.fillStyle = '#fff'; g.fillRect(x - 6, y + 120, 124, 8); }
    g.fillStyle = sg; g.fillRect(0, 214, w, 86); g.fillStyle = '#fff'; g.font = font(56); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(NAMES[i], w / 2, 262, w - 40);
    g.fillStyle = '#2a2f33'; g.fillRect(30, 324, 452, 188); g.fillStyle = '#d8b264'; g.fillRect(44, 338, 200, 174); g.fillStyle = '#8a9299'; for (let y = 338; y < 512; y += 12) g.fillRect(266, y, 200, 8);
    g.fillStyle = ['#c2410c', '#3f6212', '#fff'][i % 3]; for (let k = 0; k < 4; k++) g.fillRect(56 + k * 46, 420 + (k % 2) * 16, 34, 92);
  });
  const towerTex = canvasTex(256, 512, (g, w, h) => { g.fillStyle = '#b9c9d3'; g.fillRect(0, 0, w, h); for (let y = 10; y < h; y += 25) for (let x = 8; x < w; x += 31) { g.fillStyle = Math.random() < .15 ? '#e8d9a0' : ['#5d7f93', '#6e93a7', '#4f7085'][Math.random() * 3 | 0]; g.fillRect(x, y, 24, 17); } });

  /* Kenderaan */
  function carModel(kind, paint) {
    const g = new T.Group(), body = new T.MeshPhysicalMaterial({ color: col(paint), roughness: .42, metalness: .35, clearcoat: 1, clearcoatRoughness: .06 }), glass = new T.MeshStandardMaterial({ color: col('#1a2a33'), roughness: .05, metalness: .75 }), dark = new T.MeshStandardMaterial({ color: col('#22262a'), roughness: .9 }), steel = new T.MeshStandardMaterial({ color: col('#c9ced2'), roughness: .4, metalness: .6 });
    const head = new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2cc, emissiveIntensity: .3 }), tail = new T.MeshStandardMaterial({ color: col('#a01515'), emissive: 0xff1a10, emissiveIntensity: .25 });
    const add = (geo, m, x, y, z, rx = 0) => { const q = new T.Mesh(geo, m); q.position.set(x, y, z); q.rotation.x = rx; q.castShadow = true; g.add(q); return q; };
    // Siluet sisi: titik [z, y], diekstrud ikut lebar.
    const side = (pts, w, m, bev = .07) => { const s = new T.Shape(); pts.forEach((p, i) => i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1])); const e = new T.ExtrudeGeometry(s, { depth: w - bev * 2, bevelEnabled: true, bevelSize: bev, bevelThickness: bev, bevelSegments: 2 }); e.translate(0, 0, -(w - bev * 2) / 2); e.rotateY(-Math.PI / 2); return add(e, m, 0, 0, 0); };
    const S = { sedan: { w: 1.72, l: 4.2, wb: 1.28, r: .31 }, van: { w: 1.8, l: 4.7, wb: 1.45, r: .33 }, pikap: { w: 1.9, l: 5.2, wb: 1.6, r: .41 }, lori: { w: 2.2, l: 6.6, wb: 2.1, r: .46 }, bas: { w: 2.5, l: 10.5, wb: 3.3, r: .5 }, motor: { w: .6, l: 1.9, wb: .65, r: .3 } }[kind];
    const h = S.l / 2, f = h, b = -h;
    if (kind === 'sedan') { side([[b, .42], [f, .42], [f, .72], [f - .25, .84], [f - 1.15, .95], [b + .85, .98], [b, .9]], S.w, body); side([[f - 1.3, .95], [f - 1.95, 1.4], [b + 1.25, 1.42], [b + .55, .97]], S.w - .2, glass); side([[f - 1.92, 1.38], [f - 2, 1.45], [b + 1.3, 1.47], [b + 1.15, 1.38]], S.w - .22, body, .04); }
    if (kind === 'van') { side([[b, .45], [f, .45], [f, .85], [f - .35, 1.05], [f - 1.05, 1.9], [b + .1, 1.95], [b, 1.8]], S.w, body); side([[f - .42, 1.1], [f - 1, 1.8], [f - 1.95, 1.8], [f - 1.95, 1.1]], S.w + .03, glass, .02); add(box(S.w - .3, .6, .05), glass, 0, 1.45, b - .04); }
    if (kind === 'pikap') { side([[b, .6], [f, .6], [f, 1.02], [f - .2, 1.12], [f - 1.3, 1.18], [b, 1.15]], S.w, body); side([[f - 1.35, 1.15], [f - 1.95, 1.72], [f - 3.2, 1.74], [f - 3.4, 1.15]], S.w - .16, glass); side([[f - 1.92, 1.7], [f - 3.2, 1.72], [f - 3.2, 1.8], [f - 2, 1.8]], S.w - .18, body, .04); add(box(S.w - .3, .12, 1.6), dark, 0, 1.2, b + .95); add(box(.08, .5, .08), dark, .7, 1.45, b + 1.7); add(box(.08, .5, .08), dark, -.7, 1.45, b + 1.7); add(box(1.5, .08, .08), dark, 0, 1.7, b + 1.7); }
    if (kind === 'lori') { side([[f - 1.7, .6], [f, .6], [f, 1.25], [f - .2, 2.2], [f - 1.7, 2.25]], S.w - .05, body); add(box(S.w - .3, .7, .06), glass, 0, 1.75, f - .03, -.2); add(box(S.w + .02, .5, .7), glass, 0, 1.75, f - .85); add(box(S.w - .5, .25, S.l - .6), dark, 0, .7, -.2); add(box(S.w + .1, 1.5, S.l - 2), steel, 0, 1.75, b + (S.l - 2) / 2); add(box(S.w + .14, .22, S.l - 2), body, 0, 1.2, b + (S.l - 2) / 2); }
    if (kind === 'bas') { side([[b, .5], [f, .5], [f, 1.2], [f - .3, 3], [b, 3]], S.w, body); add(box(S.w + .04, .95, S.l - 1.2), glass, 0, 2.15, -.2); add(box(S.w - .3, 1.2, .08), glass, 0, 2.05, f - .06, -.15); }
    if (kind === 'motor') { add(box(.22, .4, 1.1), body, 0, .7, 0); add(box(.3, .12, .6), dark, 0, .95, -.25); add(box(.42, .62, .28), new T.MeshStandardMaterial({ color: col('#d9d2c2') }), 0, 1.3, -.2, .15); add(new T.SphereGeometry(.17, 10, 8), new T.MeshStandardMaterial({ color: col('#e8b52a') }), 0, 1.78, -.12); add(box(.6, .06, .06), dark, 0, 1.1, .5); }
    const nm = (w, h, d, m, x, y, z, rx) => add(box(w, h, d), m, x, y, z, rx), W2 = S.w / 2;
    if (kind !== 'motor') { // butiran: bampar, gril, cermin sisi, pemegang pintu, ekzos, alur pintu
      nm(S.w + .06, .2, .16, dark, 0, S.r + .12, f + .05); nm(S.w + .06, .2, .16, dark, 0, S.r + .12, b - .03); nm(S.w - .9, .16, .05, dark, 0, S.r + .38, f + .05); for (let i = 0; i < 3; i++) nm(S.w - 1, .02, .07, steel, 0, S.r + .33 + i * .05, f + .06);
      const my = { sedan: 1.02, van: 1.25, pikap: 1.25, lori: 1.75, bas: 1.9 }[kind], mz = { sedan: f - 1.5, van: f - .75, pikap: f - 1.55, lori: f - .3, bas: f - .3 }[kind]; for (const q of [-1, 1]) { nm(.2, .15, .12, body, q * (W2 + .13), my, mz); nm(.16, .11, .02, steel, q * (W2 + .13), my, mz - .07); }
      const ex = cyl(.045, .045, .3, 10); ex.rotateX(Math.PI / 2); add(ex, steel, W2 - .4, S.r - .02, b - .1);
      if (kind === 'sedan') for (const q of [-1, 1]) { for (const z of [.55, -.45]) nm(.015, .5, .02, dark, q * (W2 + .002), .7, z); for (const z of [.3, -.7]) nm(.03, .035, .16, steel, q * (W2 + .012), .83, z); nm(.02, .06, S.l - 1.1, dark, q * (W2 + .004), .6, 0); nm(.04, .5, .06, body, q * (W2 - .16), 1.2, -.28); }
      for (const q of [-.4, .4]) nm(.5, .02, .025, dark, q, { sedan: 1.03, van: 1.13, pikap: 1.24, lori: 1.42, bas: 1.5 }[kind], { sedan: f - 1.36, van: f - .42, pikap: f - 1.42, lori: f + .06, bas: f + .02 }[kind]);
      if (kind === 'sedan') { const an = cyl(.008, .012, .7, 5); add(an, dark, .6, 1.72, -1, -.35); }
      if (kind === 'lori') { for (const z of [-2.6, -1.6, -.6, .4]) for (const q of [-1, 1]) nm(.05, 1.5, .08, dark, q * (W2 + .06), 1.75, z); nm(1.9, .06, .06, dark, 0, 2.52, b + .05); }
    }
    const wheels = [], ww = kind === 'motor' ? .12 : .24, wg = new T.TorusGeometry(S.r * .8, S.r * .2, 8, 22); wg.scale(1, 1, ww / (S.r * .4)); wg.rotateY(Math.PI / 2); const rim = cyl(S.r * .66, S.r * .66, ww * .55, 18); rim.rotateZ(Math.PI / 2); const spoke = box(ww * .7, S.r * 1.2, S.r * .15);
    for (const sx of kind === 'motor' ? [0] : [-1, 1]) for (const sz of [-1, 1]) { const p = new T.Group(), s = new T.Group(); s.add(new T.Mesh(wg, dark), new T.Mesh(rim, dark)); for (let i = 0; i < 5; i++) { const q = new T.Mesh(spoke, steel); q.rotation.x = i * Math.PI / 5; s.add(q); } s.children[0].castShadow = true; p.add(s); p.position.set(sx * (S.w / 2 - .1), S.r, sz * S.wb); g.add(p); wheels.push({ pivot: p, spin: s, front: sz > 0 }); }
    const ly = { sedan: .72, van: .78, pikap: .95, lori: .95, bas: .9, motor: 1 }[kind];
    for (const s of kind === 'motor' ? [0] : [-1, 1]) { add(box(.34, .15, .06), head, s * (S.w / 2 - .28), ly, f + .06); add(box(.34, .17, .06), tail, s * (S.w / 2 - .26), ly + .04, b - .07); }
    if (kind !== 'motor') { const pl = add(box(.6, .16, .04), dark, 0, .55, b - .08); pl.castShadow = false; }
    g.userData = { wheels, head, tail, r: S.r, len: S.l, wid: S.w }; return g;
  }

  const glowTex = (w, h, draw) => canvasTex(w, h, g => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); draw(g); });
  const shopGlow = i => glowTex(512, 512, g => { for (const x of [50, 200, 350]) if (hash(i, x) > .45) { g.fillStyle = '#ffd08a'; g.fillRect(x + 6, 54, 46, 108); g.fillRect(x + 60, 54, 46, 108); } g.fillStyle = '#3a3a3a'; g.fillRect(0, 214, 512, 86); g.fillStyle = '#ffe9c0'; g.font = font(56); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(NAMES[i], 256, 262, 472); if (hash(i, 9) > .3) { g.fillStyle = '#ffc36b'; g.fillRect(44, 338, 200, 174); } });
  const towerGlow = glowTex(256, 512, g => { for (let y = 10; y < 512; y += 25) for (let x = 8; x < 256; x += 31) if (hash(x, y) > .6) { g.fillStyle = hash(y, x) > .5 ? '#ffd595' : '#cfe4ff'; g.fillRect(x, y, 24, 17); } });
  function tuftGeo() { const P = [], K = [], N = [], U = []; for (let i = 0; i < 11; i++) { const a = i * 2.4, r = hash(i, 3) * .3, x = Math.cos(a) * r, z = Math.sin(a) * r, h = .3 + hash(i, 5) * .42, w = .022 + hash(i, 6) * .014, b = .12 + hash(i, 7) * .2, c = Math.cos(a), s = Math.sin(a); const L = [x - s * w, 0, z + c * w], R = [x + s * w, 0, z - c * w], M1 = [x - s * w * .7 + c * b * .35, h * .6, z + c * w * .7 + s * b * .35], M2 = [x + s * w * .7 + c * b * .35, h * .6, z - c * w * .7 + s * b * .35], E = [x + c * b, h, z + s * b]; for (const [q, k] of [[L, .35], [R, .35], [M2, .85], [L, .35], [M2, .85], [M1, .85], [M1, .85], [M2, .85], [E, 1.25]]) { P.push(...q); K.push(k, k, k); N.push(c * .25, .97, s * .25); U.push(.04, .04); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(K, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); return g; }

  function create(canvas) {
    FX.softShadows();
    const R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    R.outputEncoding = T.sRGBEncoding; R.toneMapping = T.ACESFilmicToneMapping; R.shadowMap.type = T.PCFSoftShadowMap;
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(60, 1, .3, 9000); scene.fog = new T.Fog(0xbfd6e6, 120, 1300); scene.add(cam);
    const hemi = new T.HemisphereLight(0xcfe6ff, 0x5b6b3d, .8), sun = new T.DirectionalLight(0xfff0d0, 2.4); scene.add(hemi, sun, sun.target);
    sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 1, far: 400 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .1;
    const lamp = new T.SpotLight(0xfff0cc, 0, 110, .5, .6, 1); scene.add(lamp, lamp.target);

    // Langit
    const skyU = { top: { value: new T.Color() }, hor: { value: new T.Color() }, sunD: { value: new T.Vector3(0, 1, 0) }, sunC: { value: new T.Color() }, cloud: { value: .3 }, cc: { value: new T.Color() }, haze: { value: 0 }, gnd: { value: new T.Color() }, star: { value: 0 }, time: { value: 0 } };
    const sky = new T.Mesh(new T.SphereGeometry(7000, 32, 20), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, uniforms: skyU, vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 d;uniform vec3 top,hor,sunD,sunC,cc,gnd;uniform float cloud,star,time,haze;
      float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+7.;a*=.5;}return s;}
      void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(hor,top,pow(y,.48));float s=max(dot(v,sunD),0.);
      c+=sunC*(pow(s,1400.)*14.+pow(s,24.)*.28+pow(s,5.)*.12);
      if(v.y>.01){vec2 p=v.xz/(v.y+.12)*1.5+time*.004;float q=fb(p),e=fb(p+sunD.xz*.12);float a=smoothstep(.72-cloud*.45,.98-cloud*.4,q)*smoothstep(.01,.16,v.y);vec3 k=cc*(1.05-.55*smoothstep(.45,.9,e))+sunC*pow(s,6.)*.25;c=mix(c,k,a*.92);
      if(star>0.){vec2 g=floor(v.xz/(v.y+.3)*260.);c+=vec3(step(.9975,h(g))*star*(1.-a));}}
      #ifdef ENVSKY
      c=mix(c,gnd,smoothstep(.02,-.12,v.y));
      #endif
      c=mix(c,hor,clamp(haze*1.25-y*.25,0.,1.));
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <encodings_fragment>
      }` })); sky.frustumCulled = false; sky.renderOrder = -2; scene.add(sky);

    // Langit HDR prosedur dipanggang jadi peta persekitaran (PMREM) untuk cahaya dan pantulan PBR.
    const envScene = new T.Scene(), envMat = sky.material.clone(); envMat.uniforms = skyU; envMat.defines = { ENVSKY: 1 }; const envSky = new T.Mesh(new T.SphereGeometry(50, 32, 20), envMat); envScene.add(envSky); const pmrem = new T.PMREMGenerator(R); let envRT = null, envKey = null;
    function environment(hour, w, fog) { const k = [hour, w.cloud * 3, w.rain * 2, fog * 2]; if (envKey && k.every((v, i) => Math.abs(v - envKey[i]) < .4)) return; envKey = k; const old = envRT; envRT = pmrem.fromScene(envScene, .02, .1, 100); scene.environment = envRT.texture; old?.dispose(); }
    R.debug.checkShaderErrors = location.hash === '#ujian';
    const TX = FX.textures(), leafMap = FX.leafCard(), G = FX.G; G.tNoise.value = TX.noise; const rRoad = { value: 0 }, rRiver = { value: 0 }, rSea = { value: 0 };

    // Laut dan Gunung Kinabalu
    const seaTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#2f86a0'; g.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { g.fillStyle = i % 3 ? '#4ba2b855' : '#1f6f8b66'; g.fillRect(Math.random() * w, Math.random() * h, 20 + Math.random() * 60, 2); } }, true); seaTex.repeat.set(260, 260);
    const sea = new T.Mesh(new T.PlaneGeometry(9000, 9000), FX.pbr(new T.MeshStandardMaterial({ map: seaTex, roughness: 1, metalness: .05 }), { a: TX.water, water: true, nrm: .55, refl: rSea })); sea.rotation.x = -Math.PI / 2; scene.add(sea);
    const KZ = 92 * 60, KX = C.roadX(KZ) + 2500; const kin = (() => {
      const n = 96, g = new T.PlaneGeometry(4200, 4200, n, n); g.rotateX(-Math.PI / 2); const p = g.attributes.position, K = [];
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x * 1.15, z * .82) / 2100, q = clamp(1 - r, 0, 1); const rid = 1 - Math.abs(C.fbm(x * .0032 + 4, z * .0032 + 9) * 2 - 1);
        let y = Math.pow(q, 1.7) * 620 + rid * 150 * smooth(q * 2.2) - 30; const top = smooth((y - 400) / 120); y += top * ((C.noise(x * .011, z * .011) - .35) * 230 - 40); p.setY(i, y);
        const rock = smooth((y - 330 + C.noise(x * .01, z * .01) * 90) / 90); tmpC.copy(col('#2c5a3c')).lerp(col('#466b43'), C.noise(x * .006, z * .006)).lerp(col(C.noise(x * .02, z * .02) > .5 ? '#8d9299' : '#737985'), rock); K.push(tmpC.r, tmpC.g, tmpC.b); }
      g.setAttribute('color', new T.Float32BufferAttribute(K, 3)); const f = g.toNonIndexed(); f.computeVertexNormals(); const m = new T.Mesh(f, FX.pbr(new T.MeshStandardMaterial({ vertexColors: true, fog: false, roughness: 1 }), { a: TX.rock, tile: 30, nrm: 1.1, tri: true })); m.position.set(KX, 90, KZ); scene.add(m); return m; })();

    const std = o => new T.MeshStandardMaterial({ roughness: 1, metalness: 0, ...o }), poolTex = canvasTex(128, 128, g => { const q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, '#fff'); q.addColorStop(.5, '#555'); q.addColorStop(1, '#000'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); });
    const M = {
      land: FX.pbr(std({ vertexColors: true }), { a: TX.grass, b: TX.rock, tile: 2.5, nrm: 1, tri: true }),
      prop: FX.pbr(std({ vertexColors: true, side: T.DoubleSide, map: leafMap, alphaTest: .45 }), { a: TX.leaf, tile: 2.5, nrm: .8, tri: true, leaf: true, wind: .008 }), still: FX.pbr(std({ vertexColors: true, side: T.DoubleSide }), { a: TX.plaster, tile: 2.5, nrm: .8, tri: true }), stone: FX.pbr(std({ vertexColors: true }), { a: TX.rock, tile: 2, nrm: 1.4, tri: true }),
      grass: FX.pbr(std({ vertexColors: true, side: T.DoubleSide }), { a: TX.grass, tile: 5, nrm: 0, leaf: true, wind: .16 }),
      road: FX.pbr(std({ map: roadTex(false) }), { a: TX.asphalt, tile: 2.5, nrm: .9, road: true, refl: rRoad }), solid: FX.pbr(std({ map: roadTex(true) }), { a: TX.asphalt, tile: 2.5, nrm: .9, road: true, refl: rRoad }),
      rail: FX.pbr(std({ color: col('#c3c9cc'), roughness: .5, metalness: .75, side: T.DoubleSide }), { a: TX.plaster, tile: 2, nrm: .4, tri: true }), conc: FX.pbr(std({ color: col('#918e86'), side: T.DoubleSide }), { a: TX.plaster, tile: 3, nrm: 1, tri: true }), hole: FX.pbr(std({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 }), { a: TX.rock, tile: 1.25, nrm: 1.6 }), water: FX.pbr(std({ color: col('#4a4238'), roughness: .5, metalness: 0, transparent: true, opacity: 0, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }), { a: TX.water, water: true, nrm: .12, refl: rRoad }), patch: FX.pbr(std({ color: col('#26292d'), polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), { a: TX.asphalt, tile: 2, nrm: 1.2 }),
      river: FX.pbr(std({ color: col('#6d5a3a'), roughness: 1 }), { a: TX.water, water: true, nrm: .45, refl: rRiver }), steel: std({ color: col('#8b9298'), roughness: .5, metalness: .7 }), white: FX.pbr(std({ color: col('#d9dbd6') }), { a: TX.plaster, tile: 4, nrm: 1, tri: true }), bay: new T.MeshBasicMaterial({ color: col('#e0b21b'), polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
      shops: NAMES.map((_, i) => FX.pbr(std({ map: shopTex(i), emissive: 0xffffff, emissiveMap: shopGlow(i), emissiveIntensity: 0 }), { a: TX.plaster, tile: 4, nrm: .9, tri: true })), tower: FX.pbr(std({ map: towerTex, roughness: .5, metalness: .3, emissive: 0xffffff, emissiveMap: towerGlow, emissiveIntensity: 0 }), { a: TX.plaster, tile: 6, nrm: .3, tri: true }), roof: FX.pbr(std({ color: col('#8a4a36') }), { a: TX.plaster, tile: 2, nrm: 1.2, tri: true }),
      wood: FX.pbr(std({ color: col('#8b8478') }), { a: TX.plaster, tile: 2, nrm: 1.4, tri: true }), wire: new T.LineBasicMaterial({ color: col('#1b1d20') }), tank: std({ color: col('#1f3f86'), roughness: .45 }), eye: new T.MeshBasicMaterial({ color: 0xffffff }), bulb: new T.MeshBasicMaterial({ color: 0xffffff }), pool: new T.MeshBasicMaterial({ map: poolTex, color: col('#ffb765'), transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -7 })
    };
    const leafDepth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: leafMap, alphaTest: .45, side: T.DoubleSide });
    const jag = (r, y, seed) => { const g = new T.CircleGeometry(r, 13); g.rotateX(-Math.PI / 2); const p = g.attributes.position; for (let i = 1; i < p.count; i++) { const k = .84 + .3 * hash((i - 1) % 13, seed); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.translate(0, y, 0); return g; };
    const holeGeo = merge([[jag(1.16, 0, 3), '#8d8474'], [jag(.98, .006, 5), '#4a3d2e'], [jag(.76, .012, 8), '#15100c']]), waterGeo = jag(.86, .02, 5), patchGeo = new T.PlaneGeometry(1, 1); patchGeo.rotateX(-Math.PI / 2); const unit = box(1, 1, 1), tuft = tuftGeo(), poleGeo = cyl(.13, .19, 9.4, 8), tankGeo = cyl(.8, .8, 1.5, 14), poolGeo = new T.PlaneGeometry(1, 1); poolGeo.rotateX(-Math.PI / 2);

    const CH = 160, OFF = [-1500, -900, -560, -360, -250, -180, -130, -95, -70, -50, -36, -26, -18, -12, -8.4, -6.2, -3, 0, 3, 6.2, 8.4, 12, 18, 26, 36, 50, 70, 95, 130, 180, 250, 360, 560, 900, 1500];
    const GRASS = { bandar: ['#7fa650', '#8fb35a'], kampung: ['#6f9f45', '#8ab552'], hutan: ['#3f7038', '#558544'], tanahtinggi: ['#6f9f4c', '#8cb65c'], sawah: ['#9dbb4a', '#c0c95c'], sawit: ['#6b8f42', '#83a04d'] }, PAL = {}; for (const k in GRASS) PAL[k] = GRASS[k].map(col);
    const sand = col('#dcc896'), dirt = col('#a5805a'), far = col('#3d6b40'), pave = col('#827f78'), shoulder = col('#8d8168');
    const chunks = new Map(); let Q = {};

    function strip(z0, z1, a, b, ya, yb, mat, dz = 5) { // jalur sepanjang jalan antara sisihan a dan b
      const P = [], U = [], I = []; const n = Math.round((z1 - z0) / dz);
      for (let i = 0; i <= n; i++) { const z = z0 + (z1 - z0) * i / n, k = 1 / Math.cos(C.roadHead(z)), x = C.roadX(z), y = C.roadY(z), v = C.roadS(z) / 12; P.push(x + a * k, y + ya, z, x + b * k, y + yb, z); U.push(1, v, 0, v); if (i < n) { const q = i * 2; I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return new T.Mesh(g, mat);
    }
    function place(m, d, z, y = 0, turn = 0) { const th = C.roadHead(z); m.position.set(C.roadX(z) + d / Math.cos(th), y, z); m.rotation.y = th + turn; return m; }

    function build(id) {
      const g = new T.Group(), z0 = id * CH, z1 = z0 + CH, own = []; g.userData.own = own; const keep = m => { own.push(m.geometry); g.add(m); return m; };
      const km = (z0 + CH / 2) / C.M_PER_KM, bi = C.biome(km), pr = C.profile(km);
      // Tanah
      const nz = 32, W = OFF.length, P = new Float32Array((nz + 1) * W * 3), K = new Float32Array((nz + 1) * W * 3), I = [];
      for (let i = 0; i <= nz; i++) { const z = z0 + i * CH / nz, k = 1 / Math.cos(C.roadHead(z)), x = C.roadX(z), tf = C.townFactor(z), kk = z / C.M_PER_KM, pal = PAL[C.biome(kk + (hash(i, id) - .5) * 2)], co = C.profile(kk).coast;
        for (let j = 0; j < W; j++) { const d = OFF[j], y = C.ground(d, z), q = (i * W + j), wx = x + d * k; P[q * 3] = wx; P[q * 3 + 1] = y; P[q * 3 + 2] = z; const a = Math.abs(d);
          tmpC.copy(pal[0]).lerp(pal[1], C.noise(wx * .03, z * .03)); if (a < 10) tmpC.lerp(shoulder, .75); else if (a < 30 && tf > .3) tmpC.lerp(pave, tf * .9); if (a > 120) tmpC.lerp(far, smooth((a - 120) / 300) * .8);
          if (co > .3 && d * C.SEA > 28) tmpC.lerp(sand, co * smooth((a - 28) / 14)); if (pr.side > .5 && d < -11 && d > -30) tmpC.lerp(dirt, .55);
          K[q * 3] = tmpC.r; K[q * 3 + 1] = tmpC.g; K[q * 3 + 2] = tmpC.b; if (i < nz && j < W - 1) I.push(q, q + W, q + 1, q + 1, q + W, q + W + 1); } }
      const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.BufferAttribute(P, 3)); lg.setAttribute('color', new T.BufferAttribute(K, 3)); lg.setIndex(I); lg.computeVertexNormals(); keep(new T.Mesh(lg, M.land)).receiveShadow = true;
      const rh = C.ROAD_HALF; keep(strip(z0, z1, rh, -rh, 0, 0, pr.curve > .5 ? M.solid : M.road, 4)).receiveShadow = true;
      keep(strip(z0, z1, rh + .9, rh, -.3, -.01, M.conc)); keep(strip(z0, z1, -rh, -rh - .9, -.01, -.3, M.conc));
      // Penghadang jalan dan jambatan
      for (const s of [1, -1]) { let from = null; for (let z = z0; z <= z1; z += 8) { const on = z < z1 && C.railAt(z + 4) && (s > 0 || C.bridgeAt(z + 4)); if (on && from === null) from = z; if (!on && from !== null) { const d = s * 5.95; keep(strip(from, z, d, d + .01, .85, .5, M.rail, 4)).castShadow = true; const n = Math.round((z - from) / 4), im = new T.InstancedMesh(unit, M.steel, n); for (let q = 0; q < n; q++) { const zz = from + q * 4; dummy.position.set(C.roadX(zz) + (d + s * .08) / Math.cos(C.roadHead(zz)), C.roadY(zz) + .35, zz); dummy.rotation.set(0, 0, 0); dummy.scale.set(.12, .95, .12); dummy.updateMatrix(); im.setMatrixAt(q, dummy.matrix); } im.frustumCulled = false; g.add(im); from = null; } } }
      for (const b of C.BRIDGES) if (b.z >= z0 && b.z < z1) {
        const w = new T.Mesh(new T.PlaneGeometry(900, b.half * 2 + 26), M.river); w.rotation.x = -Math.PI / 2; w.position.set(C.roadX(b.z), C.roadY(b.z) - 5.6, b.z); keep(w);
        keep(strip(b.z - b.half - 8, b.z + b.half + 8, 5.9, -5.9, -.35, -.35, M.conc)); keep(strip(b.z - b.half - 8, b.z + b.half + 8, 5.9, 5.91, -1.4, 0, M.conc)); keep(strip(b.z - b.half - 8, b.z + b.half + 8, -5.91, -5.9, 0, -1.4, M.conc));
        for (let q = -b.half + 8; q <= b.half - 8; q += 18) { const m = new T.Mesh(unit, M.conc); m.scale.set(9, 9, 1.6); place(m, 0, b.z + q, C.roadY(b.z) - 5.8); g.add(m); }
        board(g, own, b.z - b.half - 24, 1, [[b.name]], 4.6, 1.3, 512, 144); board(g, own, b.z + b.half + 24, -1, [[b.name]], 4.6, 1.3, 512, 144);
        if (b.km === 31) for (const s of [-1, 1]) { const zt = b.z, m = new T.Mesh(unit, M.white); m.scale.set(.5, 12, .5); place(m, 34, zt + s * 26, C.roadY(zt)); g.add(m); for (let q = 0; q < 13; q++) { const u = (q / 12) * s, y = C.roadY(zt) - 2 + u * u * 7.5, c = new T.Mesh(unit, M.steel); c.scale.set(.1, .1, 2.6); place(c, 34, zt + u * 26, y); c.rotation.x = -s * u * u * .55; g.add(c); const dk = new T.Mesh(unit, M.roof); dk.scale.set(1.6, .12, 2.3); place(dk, 34, zt + u * 26, C.roadY(zt) - 2.4); g.add(dk); } }
      }
      // Tumbuhan
      const lod = g.userData.lod = [], put = (geo, list, mat = M.prop) => { if (!list.length) return; const im = new T.InstancedMesh(geo, mat, list.length); if (mat === M.prop) im.customDepthMaterial = leafDepth; list.forEach(([d, z, s, r, lift = 0], i) => { const x = C.roadX(z) + d / Math.cos(C.roadHead(z)); dummy.position.set(x, C.ground(d, z) + lift, z); dummy.rotation.set(0, r, 0); dummy.scale.setScalar(s); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); }); im.castShadow = true; im.frustumCulled = false; g.add(im); return im; };
      const L = { pokok: [], rimba: [], pain: [], semak: [], kelapa: [], sawit: [], pisang: [], rumah: [], gerai: [], kubis: [] }; let rn = 0; const rnd = () => hash(id * 1.37 + (++rn) * .731, rn * 2.17);
      const free = (d, z) => { const a = Math.abs(d), tf = C.townFactor(z); if (C.route === 'pan' && d > 0 && z > C.VIEW_Z - 30 && z < C.VIEW_Z + 210) return d < 300 && C.ground(d, z) < C.roadY(z) - 16; return a > 9.5 + tf * 26 && !C.BRIDGES.some(b => Math.abs(z - b.z) < b.half + 16 && C.ground(d, z) < C.roadY(b.z) - 4) && !(C.profile(z / 60).coast > .3 && d * C.SEA > 40); };
      const spread = (type, n, d0, d1, s0, s1, bias = 1.7) => { for (let i = 0; i < n; i++) { const s = rnd() < .5 ? -1 : 1, d = s * lerp(d0, d1, Math.pow(rnd(), bias)), z = z0 + rnd() * CH; if (free(d, z)) L[type].push([d, z, lerp(s0, s1, rnd()), rnd() * 6.28]); } };
      if (bi === 'bandar') { spread('kelapa', 26, 10, 90, .8, 1.25); spread('pokok', 22, 14, 160, .6, 1); spread('semak', 24, 9, 60, .7, 1.4); spread('rumah', 5, 30, 90, .9, 1.1, 1); }
      if (bi === 'kampung') { spread('pokok', 44, 14, 220, .7, 1.25); spread('kelapa', 14, 11, 80, .8, 1.2); spread('pisang', 22, 9.5, 45, .8, 1.4); spread('semak', 34, 9, 80, .7, 1.5); spread('rumah', 4, 22, 70, .9, 1.1, 1); }
      if (bi === 'hutan') { spread('rimba', 120, 13, 300, .6, 1.15, 2); spread('pokok', 90, 11, 180, .7, 1.3, 2); spread('semak', 80, 9, 60, .8, 1.8); spread('pisang', 12, 9.5, 24, .9, 1.5); }
      if (bi === 'tanahtinggi') { spread('pain', 70, 11, 220, .7, 1.4); spread('semak', 30, 9, 70, .6, 1.2); spread('rumah', 5, 20, 100, .8, 1, 1); if (hash(id, 2) < .75) for (let r = 0; r < 6; r++) for (let q = 0; q < 34; q++) L.kubis.push([-(15 + r * 1.5) - 0, z0 + 20 + q * 2.4, 1.1, q]); if (hash(id, 6) < .6) for (let q = 0; q < 4; q++) L.gerai.push([10.5, z0 + 50 + q * 8, 1, -Math.PI / 2]); }
      if (bi === 'sawah') { spread('pokok', 30, 40, 240, .7, 1.2); spread('kelapa', 8, 12, 60, .8, 1.1); spread('rumah', 3, 24, 60, .9, 1, 1); spread('semak', 24, 9, 40, .5, 1); spread('pain', 14, 30, 160, .8, 1.2); }
      if (bi === 'sawit') { for (const s of [-1, 1]) for (let r = 0; r < 9; r++) for (let q = 0; q < 17; q++) { const d = s * (14 + r * 9.4), z = z0 + (q + (r % 2) * .5) * CH / 17; if (free(d, z) && C.townFactor(z) < .4) L.sawit.push([d, z, lerp(.85, 1.15, rnd()), rnd() * 6.28]); } spread('semak', 30, 9, 13, .5, 1); spread('pokok', 8, 30, 200, .8, 1.2); }
      for (const k of L.rumah) k[3] = k[0] > 0 ? -Math.PI / 2 : Math.PI / 2;
      L.pokok = L.pokok.filter(p => !L.rumah.some(h => Math.hypot(h[0] - p[0], h[1] - p[1]) < 8)); L.batu = []; spread('batu', bi === 'hutan' || bi === 'tanahtinggi' ? 26 : 10, 9, 70, .5, 1.7, 2);
      for (const k in L) { const im = put(GEO[k], L[k], k === 'batu' ? M.stone : k === 'rumah' || k === 'gerai' ? M.still : M.prop); if (im && GEO[k + 'Jauh']) lod.push([im, GEO[k], GEO[k + 'Jauh']]); }
      // Rumput: ditanam mengikut noise, cuma dilukis berhampiran kamera
      if (Q.grass) { const ls = []; for (let i = 0; i < Q.grass; i++) { const s = rnd() < .5 ? -1 : 1, d = s * lerp(6.7, 25, Math.pow(rnd(), 1.5)), z = z0 + rnd() * CH; if (C.townFactor(z) > .12 || C.bridgeAt(z) || C.noise(d * .3 + z * .21, z * .3) < .3) continue; if (C.profile(z / 60).coast > .3 && d * C.SEA > 24) continue; ls.push([d, z, lerp(.6, 1.5, rnd()), rnd() * 6.28]); }
        const im = put(tuft, ls, M.grass); if (im) { ls.forEach(([d, z], i) => { tmpC.copy(PAL[bi][0]).lerp(PAL[bi][1], C.noise(d * .2, z * .1)).multiplyScalar(.95 + .35 * hash(i, id)); im.setColorAt(i, tmpC); }); im.castShadow = false; im.receiveShadow = true; g.userData.grass = im; } }
      // Tiang elektrik dan kabel di bahu kanan, mata kucing, tiang penanda selekoh
      const bag = {}, put3 = (mat, w, h, dd, d, z, y, turn = 0) => { place(dummy, d, z, y, turn); dummy.rotation.x = dummy.rotation.z = 0; dummy.scale.set(w, h, dd); dummy.updateMatrix(); (bag[mat] ||= []).push(dummy.matrix.clone()); };
      const wires = []; for (let z = Math.ceil(z0 / 40) * 40; z < z1; z += 40) { if (C.bridgeAt(z)) continue; const top = q => [C.roadX(q) - 10.4 / Math.cos(C.roadHead(q)), C.ground(-10.4, q) + 8.7], [x, y] = top(z); dummy.position.set(x, y - 4.2, z); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); (bag.pole ||= []).push(dummy.matrix.clone()); put3('wood', 2.2, .14, .14, -10.4, z, y); for (const q of [-.9, 0, .9]) put3('white', .1, .2, .1, -10.4 + q, z, y + .16); if (hash(z, 5) < .16) put3('steel', .7, 1.1, .7, -9.9, z, y - 1.6);
        let zn = z + 40; while (C.bridgeAt(zn)) zn += 40; const [xn, yn] = top(zn); for (const q of [-.9, 0, .9]) { let px = null; for (let i = 0; i <= 8; i++) { const t = i / 8, p = [lerp(x, xn, t) + q, lerp(y, yn, t) + .26 - Math.sin(t * Math.PI) * (zn - z) * .022, lerp(z, zn, t)]; if (px) wires.push(...px, ...p); px = p; } } }
      if (wires.length) { const wg = new T.BufferGeometry(); wg.setAttribute('position', new T.Float32BufferAttribute(wires, 3)); own.push(wg); g.add(new T.LineSegments(wg, M.wire)); }
      for (let z = z0; z < z1; z += 10) { put3('eye', .09, .035, .07, 0, z, C.roadY(z) + .02); if (Math.abs(C.curvature(z)) > .006 && !C.railAt(z)) for (const s of [-1, 1]) { put3('white', .1, .95, .06, s * 6.35, z, C.roadY(z) + .3); put3('eye', .07, .12, .075, s * 6.35, z, C.roadY(z) + .62); } }
      for (const t of C.TOWNS) for (let q = -108; q <= 108; q += 36) { const z = t.z + q; if (z < z0 || z >= z1) continue; for (const s of [-1, 1]) { const y = C.roadY(z); put3('steel', .16, 7.6, .16, s * 10.4, z, y + 3.7); put3('steel', 3, .1, .12, s * 9, z, y + 7.4); put3('bulb', .8, .08, .24, s * 7.7, z, y + 7.32); place(dummy, s * 7, z, y + .05); dummy.rotation.x = dummy.rotation.z = 0; dummy.scale.set(17, 1, 17); dummy.updateMatrix(); (bag.pool ||= []).push(dummy.matrix.clone()); } }
      for (const t of C.TOWNS) if (t.z >= z0 - 100 && t.z < z1 + 100) for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const z = t.z - 72 + i * 18; if (z < z0 || z >= z1 || (i === 4 && s > 0)) continue; const y = C.roadY(z), h = 7.4 + (hash(i, t.km + s) > .6 ? 2.6 : 0); for (const q of [-7.4, 0, 7.4]) put3('white', .42, 3.3, .42, s * 16.3, z + q, y + 1.4); put3('conc', .5, .3, 15.8, s * 18, z, y + h - .3); put3('conc', .25, .14, 15.4, s * 17.85, z, y + 4.35); for (const q of [-5.4, 4.6]) if (hash(i * 3 + q, t.km) > .35) { put3('white', .5, .62, .95, s * 17.7, z + q, y + 4.9); put3('steel', .52, .42, .42, s * 17.68, z + q - .12, y + 4.9); } if (hash(i, t.km * 2 + s) > .4) { place(dummy, s * 24, z + 3, y + h + .4); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); (bag.tank ||= []).push(dummy.matrix.clone()); } }
      for (const k in bag) { const im = new T.InstancedMesh(k === 'pole' ? poleGeo : k === 'tank' ? tankGeo : k === 'pool' ? poolGeo : unit, k === 'pole' ? M.wood : M[k], bag[k].length); bag[k].forEach((m, i) => im.setMatrixAt(i, m)); im.frustumCulled = false; im.castShadow = !['eye', 'bulb', 'pool'].includes(k); im.receiveShadow = im.castShadow; if (k === 'eye' || k === 'pool') im.userData.noMirror = true; g.add(im); }
      // Lubang
      const flat = (geo, mat, list) => { if (!list.length) return; const im = new T.InstancedMesh(geo, mat, list.length); list.forEach(([d, z, sx, sz, ry], i) => { dummy.position.set(C.roadX(z) + d / Math.cos(C.roadHead(z)), C.roadY(z) + .025, z); dummy.rotation.set(-Math.atan((C.roadY(z + 1) - C.roadY(z - 1)) / 2), ry, 0); dummy.scale.set(sx, 1, sz); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); }); im.frustumCulled = false; g.add(im); return im; };
      const ph = C.potholes(z0, z1).map(h => [h.d, h.z, h.r, h.r * 1.25, (hash(h.id, 2) - .5) * .8]); flat(holeGeo, M.hole, ph); flat(waterGeo, M.water, ph);
      const pt = []; for (let i = Math.floor(z0 / C.HOLE_CELL); i <= z1 / C.HOLE_CELL; i++) { const z = (i + .8) * C.HOLE_CELL; if (hash(i, 31) < .55 && z >= z0 && z < z1 && !C.bridgeAt(z) && C.townFactor(z) < .1) pt.push([lerp(-3.4, 3.4, hash(i, 33)), z, lerp(1, 2.6, hash(i, 35)), lerp(1.5, 5, hash(i, 37)), C.roadHead(z)]); } flat(patchGeo, M.patch, pt);
      for (let i = Math.floor(z0 / C.HOLE_CELL); i < z1 / C.HOLE_CELL; i++) { const c = C.holeCluster(i); if (!c || !c.bad || c.z < z0 || c.z >= z1 || hash(i, 41) > .4) continue; for (const dir of [1, -1]) { const z = c.z + 11 - dir * 52; if (C.townFactor(z) < .02 && !C.bridgeAt(z)) board(g, own, z, dir, [['AWAS'], ['JALAN ROSAK']], 2.9, 1.5, 256, 132, '#c2570c'); } }
      // Papan tanda jarak
      const sz = z0 + 80; if (id % 4 === 0 && C.townFactor(sz) < .1 && sz > 0 && sz < C.Z_END) for (const dir of [1, -1]) { const list = C.TOWNS.filter(t => (t.z - sz) * dir > 0).sort((a, b) => Math.abs(a.z - sz) - Math.abs(b.z - sz)); const show = list.slice(0, 2); if (list.length > 2) show.push(list[list.length - 1]); if (show.length) board(g, own, sz + dir * 20, dir, show.map(t => [t.name.split(',')[0], String(Math.round(Math.abs(t.z - sz) / 60))]), 5.2, 2.7); }
      const warn = (km, dir, lines) => { const z = km * 60; if (z >= z0 && z < z1) board(g, own, z, dir, lines, 3.4, 1.7, 256, 128, '#c2570c'); }, fz = C.ROUTES[C.route].fog; warn(fz[0] + 2, 1, [['KABUS TEBAL'], ['PASANG LAMPU']]); warn(fz[3] - 2, -1, [['KABUS TEBAL'], ['PASANG LAMPU']]);
      if (C.route === 'crocker') { warn(51, 1, [['CERUN CURAM'], ['GEAR RENDAH']]); warn(92, -1, [['CERUN CURAM'], ['GEAR RENDAH']]); warn(73, 1, [['CERUN CURAM'], ['GEAR RENDAH']]); warn(71, -1, [['CERUN CURAM'], ['GEAR RENDAH']]); }
      for (const t of C.TOWNS) if (t.z >= z0 && t.z < z1) townBuild(g, own, t);
      scene.add(g); return g;
    }
    // Papan di bahu kiri bagi pemandu arah dir
    function board(g, own, z, dir, lines, w, h, tw, th, bg) {
      const tex = signTex(lines, tw, th, bg), m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshLambertMaterial({ map: tex })); own.push(m.geometry, tex, m.material); const d = dir * (6.6 + w / 2), y = C.roadY(z);
      place(m, d, z, y + 2.2 + h / 2, dir > 0 ? Math.PI : 0); g.add(m); const back = new T.Mesh(unit, M.steel); back.scale.set(w, h, .06); place(back, d, z + dir * .05, y + 2.2 + h / 2); g.add(back);
      for (const s of [-1, 1]) { const p = new T.Mesh(unit, M.steel); p.scale.set(.14, 4 + h, .14); place(p, d + s * w * .32, z + dir * .12, y + .4 + h / 2); p.castShadow = true; g.add(p); }
    }
    function townBuild(g, own, t) {
      const y = C.roadY(t.z), big = t.id === 'kk' || t.id === 'tawau';
      for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { if (i === 4 && s > 0) continue; const z = t.z - 72 + i * 18, k = Math.floor(hash(i + s * 3, t.km) * 8), h = 7.4 + (hash(i, t.km + s) > .6 ? 2.6 : 0), m = new T.Mesh(unit, [M.white, M.white, M.roof, M.white, M.shops[k], M.shops[k]]); m.scale.set(15, h, 9.4); place(m, s * 23, z, C.roadY(z) + h / 2 - .4, s > 0 ? -Math.PI / 2 : Math.PI / 2); m.scale.set(15.6, h, 10); m.castShadow = m.receiveShadow = true; g.add(m);
        const aw = new T.Mesh(unit, M.roof); aw.scale.set(15.6, .16, 2.2); place(aw, s * 17.2, z, C.roadY(z) + 3.1, s > 0 ? -Math.PI / 2 : Math.PI / 2); aw.castShadow = true; g.add(aw); }
      if (big) for (let i = 0; i < 9; i++) { const h = 26 + hash(i, 9 + t.km) * 44, w = 15 + hash(i, 4) * 10, m = new T.Mesh(unit, [M.tower, M.tower, M.white, M.white, M.tower, M.tower]); m.scale.set(w, h, w); place(m, -C.SEA * (52 + (i % 3) * 32), t.z - 130 + i * 30, y + h / 2 - 2); g.add(m); }
      // Stesen minyak di kiri (arah Tawau)
      const roof = new T.Mesh(unit, M.white); roof.scale.set(10, .7, 13); place(roof, 17, t.z, y + 5.2); roof.castShadow = true; g.add(roof); const tr = new T.Mesh(unit, M.bay); tr.scale.set(10.1, .25, 13.1); place(tr, 17, t.z, y + 5.1); g.add(tr);
      for (const dz of [-4, 4]) { const p = new T.Mesh(unit, M.steel); p.scale.set(.4, 5, .4); place(p, 17, t.z + dz, y + 2.4); g.add(p); const q = new T.Mesh(unit, M.roof); q.scale.set(.9, 1.7, 1.2); place(q, 15.4, t.z + dz, y + .8); g.add(q); }
      const ot = signTex([['STESEN MINYAK']], 512, 96, '#1b6b3a'), om = new T.Mesh(new T.PlaneGeometry(9, 1.6), new T.MeshLambertMaterial({ map: ot })); own.push(om.geometry, ot, om.material); place(om, 11.9, t.z, y + 6.3, -Math.PI / 2); g.add(om);
      // Petak singgah
      for (const s of [-1, 1]) for (const [w, l, dd, dz] of [[.22, 90, 5.7, 0], [.22, 90, 9.3, 0], [3.6, .3, 7.5, -45], [3.6, .3, 7.5, 45], [3.6, .3, 7.5, 0]]) { const m = new T.Mesh(unit, M.bay); m.scale.set(w, .05, l); place(m, s * dd, t.z + dz, y + .02); g.add(m); }
      for (const s of [-1, 1]) { const m = new T.Mesh(unit, M.conc); m.scale.set(6, .24, 100); place(m, s * 8, t.z, y - .15); m.receiveShadow = true; g.add(m); }
      // Gerbang nama
      for (const dir of [1, -1]) { const z = t.z - dir * 98, gy = C.roadY(z), tex = signTex([['SELAMAT DATANG'], [t.name.toUpperCase()]], 1024, 224), m = new T.Mesh(new T.PlaneGeometry(13, 2.8), new T.MeshLambertMaterial({ map: tex })); own.push(m.geometry, tex, m.material); place(m, 0, z, gy + 7.4, dir > 0 ? Math.PI : 0); g.add(m); const b = new T.Mesh(unit, M.steel); b.scale.set(15, 2.9, .3); place(b, 0, z + dir * .2, gy + 7.4); b.castShadow = true; g.add(b); for (const s of [-1, 1]) { const p = new T.Mesh(unit, M.steel); p.scale.set(.5, 9, .5); place(p, s * 7.3, z + dir * .2, gy + 4.3); g.add(p); } }
    }
    function drop(id) { const g = chunks.get(id); scene.remove(g); g.userData.own.forEach(o => o.dispose()); g.traverse(o => { if (o.isInstancedMesh) o.dispose(); }); chunks.delete(id); }
    const clear = () => { for (const i of [...chunks.keys()]) drop(i); };
    let reach = 1100, budget = 1;
    function stream(z, dir, all) {
      const a = Math.floor((z - (dir > 0 ? 170 : reach)) / CH), b = Math.floor((z + (dir > 0 ? reach : 170)) / CH), want = []; for (let i = a; i <= b; i++) if (!chunks.has(i)) want.push(i);
      want.sort((p, q) => Math.abs((p + .5) * CH - z) - Math.abs((q + .5) * CH - z)); for (const i of all ? want : want.slice(0, budget)) chunks.set(i, build(i));
      for (const [i, c] of chunks) { const q = Math.max(0, Math.abs((i + .5) * CH - z) - CH / 2); for (const [im, a, b] of c.userData.lod) { const g = q < Q.near ? a : b; if (im.geometry !== g) im.geometry = g; } if (c.userData.grass) c.userData.grass.visible = q < 130; }
      for (const i of [...chunks.keys()]) if (i < a - 1 || i > b + 1) drop(i);
    }

    // Hujan
    const RN = 900, rp = new Float32Array(RN * 6), rv = new Float32Array(RN); for (let i = 0; i < RN; i++) { rp[i * 6] = rp[i * 6 + 3] = (Math.random() - .5) * 44; rp[i * 6 + 2] = rp[i * 6 + 5] = (Math.random() - .5) * 44; rv[i] = Math.random() * 20; }
    const rg = new T.BufferGeometry(); rg.setAttribute('position', new T.BufferAttribute(rp, 3)); const rainM = new T.LineBasicMaterial({ color: 0xd5e4ee, transparent: true, depthWrite: false, opacity: 0 }), rain = new T.LineSegments(rg, rainM); rain.frustumCulled = false; scene.add(rain);

    const air = { fog: 0, day: 1, low: 0, rain: 0, density: 0, ground: 0, amb: new T.Color(), sunC: new T.Color(), sunD: new T.Vector3(), exposure: 1.14, sun, lamp, motion: true, dt: 1 / 60, car: null, grade: { sat: 1, con: 1, lo: new T.Vector3(), hi: new T.Vector3(1, 1, 1) } };
    const dust = FX.particles(scene), chain = FX.post(R), mir = FX.mirror(R), mp = new T.Vector3(), mn = new T.Vector3();
    const cA = new T.Color(), cB = new T.Color(), hor = new T.Color(), sunDir = new T.Vector3();
    const SKY = [[0, '#050b1c', '#101d38', 0], [5.2, '#0c1838', '#3a3d5c', 0], [6.2, '#3f6fa8', '#f3b184', .75], [7.5, '#3a80c4', '#e8dcc2', 1], [10, '#2a76c8', '#c4deee', 1], [15, '#2b75c4', '#c9dfea', 1], [17.3, '#3e6ea6', '#f1c48a', .95], [18.4, '#3a3f78', '#ec7f52', .5], [19.4, '#101a3c', '#453a5a', 0], [24, '#050b1c', '#101d38', 0]];
    function atmosphere(hour, w, fogLocal, focus, dt) {
      let i = 0; while (i < SKY.length - 2 && hour > SKY[i + 1][0]) i++; const a = SKY[i], b = SKY[i + 1], t = clamp((hour - a[0]) / (b[0] - a[0]), 0, 1), day = lerp(a[3], b[3], t);
      const grey = w.cloud * .75; skyU.top.value.copy(cA.copy(col(a[1])).lerp(cB.copy(col(b[1])), t)).lerp(cB.copy(col('#74828e')).multiplyScalar(.1 + day * .9), grey * .8);
      hor.copy(col(a[2])).lerp(cB.copy(col(b[2])), t).lerp(cB.copy(col('#aab4ba')).multiplyScalar(.08 + day * .92), clamp(grey + fogLocal * .7, 0, 1) * .85); skyU.hor.value.copy(hor); scene.fog.color.copy(hor);
      const ang = (hour - 6) / 12 * Math.PI, up = Math.sin(ang); sunDir.set(-Math.cos(ang) * -.75, Math.max(up, .12), .45).normalize(); skyU.sunD.value.set(Math.cos(ang) * .75, up, .55).normalize(); sunDir.x = Math.cos(ang) * .75; sunDir.normalize();
      const low = 1 - smooth(up * 2.2); skyU.sunC.value.set(1, lerp(.93, .55, low), lerp(.78, .25, low)).multiplyScalar(day * (1 - w.cloud * .8)); sun.color.setRGB(1, lerp(.95, .66, low), lerp(.84, .4, low));
      sun.intensity = 2.15 * day * (1 - w.cloud * .72) * (1 - fogLocal * .6) + .12; hemi.intensity = .34 - day * .03; hemi.color.copy(skyU.top.value).lerp(cA.setRGB(1, 1, 1), .55); hemi.groundColor.set(col('#6f7a4c')); skyU.cloud.value = .15 + w.cloud * .85; skyU.cc.value.setRGB(1, lerp(1, .8, low), lerp(1, .68, low)).multiplyScalar((.05 + day * .95) * (1 - w.cloud * .4)); skyU.star.value = 1 - smooth(day * 4); skyU.time.value += dt; G.uT.value = skyU.time.value; skyU.gnd.value.copy(col('#5a5f42')).multiplyScalar(.03 + day * .55); environment(hour, w, fogLocal);
      const base = lerp(reach * .97, 420, w.rain * .7), vis = base * Math.pow((Q.vol ? 120 : 62) / base, fogLocal); scene.fog.far = vis; scene.fog.near = lerp(vis * .12, 1, fogLocal); skyU.haze.value = smooth(fogLocal * 1.3);
      const haze = clamp(.24 + w.cloud * .45 + fogLocal, 0, 1); kin.material.color.setScalar(1 - haze); kin.material.emissive.copy(hor).multiplyScalar(haze); kin.visible = C.route === 'pan' && Math.abs(focus.z - KZ) < 6200;
      G.uWet.value = clamp((w.wet || 0) * 1.1, 0, 1); M.water.opacity = clamp((w.wet || 0) * 1.6, 0, .92);
      sun.position.copy(focus).addScaledVector(sunDir, 180); sun.target.position.copy(focus); sky.position.copy(cam.position);
      sea.visible = C.coastal(focus.z); sea.position.set(focus.x, -.6, focus.z); seaTex.offset.set(focus.x / 34.6 + skyU.time.value * .01, -focus.z / 34.6);
      const night = 1 - smooth(day * 1.6); lamp.intensity = Math.max(night, fogLocal * .7) * 5.5; const glow = smooth(night * 1.5); for (const m of M.shops) m.emissiveIntensity = glow * 1.5; M.tower.emissiveIntensity = glow * .9; M.bulb.color.setRGB(1, .72, .38).multiplyScalar(.3 + glow * 7); M.pool.opacity = glow * .75; M.eye.color.setRGB(1, .93, .75).multiplyScalar(.5 + Math.max(glow, fogLocal * .6) * 2.6);
      air.fog = fogLocal; air.day = day; air.low = low; air.rain = w.rain; air.density = (.0011 + low * .0012 * day + w.rain * .003 + night * .0012) + Math.pow(fogLocal, 1.4) * .034; air.amb.copy(hor).lerp(cA.setScalar((hor.r + hor.g + hor.b) / 3), fogLocal * .55); air.sunC.copy(sun.color).multiplyScalar(sun.intensity * .75); air.sunD.copy(sunDir); air.ground = C.roadY(focus.z);
      const g = air.grade, warm = low * day * (1 - w.cloud * .7); g.sat = lerp(1.12, .86, clamp(fogLocal * .8 + w.cloud * .25, 0, 1)); g.con = lerp(1.07, .97, fogLocal); g.lo.set(lerp(.004, .012, warm) - night * .004, .004, lerp(.014, .006, warm) + night * .016); g.hi.set(1 + warm * .05, 1, 1 - warm * .07 + night * .04);
      return { night, day }; }
    function raining(amount, dt, v) { rain.visible = amount > .02; if (!rain.visible) return; rainM.opacity = amount * .5; rain.position.copy(cam.position); for (let i = 0; i < RN; i++) { rv[i] = (rv[i] + dt * 26) % 20; const y = 10 - rv[i]; rp[i * 6 + 1] = y; rp[i * 6 + 4] = y + .75; } rg.attributes.position.needsUpdate = true; }

    const hdr = R.capabilities.isWebGL2 && (R.extensions.has('EXT_color_buffer_float') || R.extensions.has('EXT_color_buffer_half_float')), touch = matchMedia('(pointer:coarse)').matches;
    const TIERS = {
      low: { post: false, grass: 0, near: 0, refl: 0, reach: 620, ratio: 1 },
      mobile: { post: true, msaa: 2, ao: true, aoN: 7, vol: true, volRes: .25, volN: 12, volBlur: 1, mb: true, mbN: 6, refl: .35, grass: 420, near: 40, reach: 900, ratio: 1.25, map: 1024 },
      auto: { post: true, msaa: 4, ao: true, aoN: 10, vol: true, volRes: .34, volN: 18, volBlur: 2, mb: true, mbN: 8, refl: .5, grass: 1100, near: 150, reach: 1100, ratio: 1.5, map: 2048 },
      high: { post: true, msaa: 4, ao: true, aoN: 16, vol: true, volRes: .5, volN: 30, volBlur: 2, mb: true, mbN: 12, refl: .75, grass: 2200, near: 330, reach: 1500, ratio: 2, map: 2048 }
    };
    let ratio = 1, W = 0, H = 0, eased = 0;
    function resize() { W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight; R.setPixelRatio(ratio); R.setSize(W, H, false); cam.aspect = W / H; cam.fov = W < H ? 74 : 58; cam.updateProjectionMatrix(); const w = W * ratio, h = H * ratio; if (Q.post) chain.size(w, h, Q); else chain.free(); if (Q.refl) mir.size(w * Q.refl, h * Q.refl); dust.u.uH.value = h / 2 * cam.projectionMatrix.elements[5]; }
    function quality(k) {
      const lo = k === 'low'; Q = { ...TIERS[k === 'auto' && touch ? 'mobile' : k] }; if (!hdr) Object.assign(Q, { post: false, vol: false, ao: false }); eased = 0; ratio = Math.min(devicePixelRatio || 1, Q.ratio); reach = Q.reach; clear();
      R.toneMapping = Q.post ? T.NoToneMapping : T.ACESFilmicToneMapping; if (Q.map && sun.shadow.mapSize.x !== Q.map) { sun.shadow.mapSize.set(Q.map, Q.map); sun.shadow.map?.dispose(); sun.shadow.map = null; }
      if (R.shadowMap.enabled === lo) { R.shadowMap.enabled = sun.castShadow = !lo; scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => { m.needsUpdate = true; }); }); } resize();
    }
    // Peranti berat: gugurkan kesan paling mahal dahulu, satu demi satu.
    function ease() { const st = [() => { Q.refl = 0; }, () => { Q.volN = 8; Q.volBlur = 1; Q.volRes = .2; }, () => { Q.near = 0; reach = 760; }, () => { Q.ao = false; Q.msaa = 0; }, () => { Q.vol = false; Q.mb = false; }]; if (eased >= st.length) return false; st[eased++](); resize(); return true; }
    const hidden = [rain, dust.mesh];
    function reflect(focus) {
      rRoad.value = rRiver.value = rSea.value = 0; if (!Q.refl) return mir.off(); const z = focus.z, wet = G.uWet.value; let river;
      if (wet > .12) { const s = (C.roadY(z + 6) - C.roadY(z - 6)) / 12; mp.set(focus.x, C.roadY(z), z); mn.set(0, 1, -s).normalize(); rRoad.value = smooth((wet - .12) * 4); }
      else if ((river = C.BRIDGES.find(b => Math.abs(b.z - z) < 150))) { mp.set(focus.x, C.roadY(river.z) - 5.6, river.z); mn.set(0, 1, 0); rRiver.value = 1; }
      else if (sea.visible && C.profile(z / 60).coast > .05) { mp.set(focus.x, -.6, z); mn.set(0, 1, 0); rSea.value = 1; } else return mir.off();
      const hide = [...hidden]; for (const [i, c] of chunks) { if (Math.abs((i + .5) * CH - z) > 420) hide.push(c); else { if (c.userData.grass) hide.push(c.userData.grass); for (const o of c.children) if (o.userData.noMirror) hide.push(o); } } if (wet > .12) { hide.push(sea); }
      mir.render(scene, cam, mp, mn, sky, hide);
    }
    function render(dt, model, motion) {
      cam.updateMatrixWorld(); G.uO.value.set(Math.floor(cam.position.x / 60) * 60, 0, Math.floor(cam.position.z / 60) * 60); G.uSunV.value.copy(air.sunD).transformDirection(cam.matrixWorldInverse); G.uSunC.value.copy(sun.color).multiplyScalar(sun.intensity); dust.u.uL.value.copy(air.amb).multiplyScalar(.75).lerp(cA.copy(air.sunC), .18);
      air.dt = dt; air.car = model; air.motion = motion; model.updateMatrixWorld(); reflect(model.position); sky.position.copy(cam.position);
      if (Q.post) chain.render(scene, cam, air); else { R.toneMappingExposure = air.exposure; R.setRenderTarget(null); R.render(scene, cam); }
    }
    // Compile semua shader serentak di latar, kemudian tunggu GPU siap sebelum bingkai pertama.
    async function warm(onStep) {
      const gl = R.getContext(), ext = gl.getExtension('KHR_parallel_shader_compile'); cam.updateMatrixWorld();
      const town = Math.floor(C.TOWNS[0].z / CH), extra = !chunks.has(town); if (extra) chunks.set(town, build(town)); // bandar sekali, supaya tak tersentak kemudian
      R.setRenderTarget(Q.post ? chain.rt.main : null); R.compile(scene, cam); R.setRenderTarget(null); if (extra) drop(town); if (Q.post) chain.warm();
      const ps = R.info.programs.map(p => p.program), end = performance.now() + 15000; if (!ext) return;
      for (;;) { const n = ps.filter(p => gl.getProgramParameter(p, ext.COMPLETION_STATUS_KHR)).length; onStep(n / ps.length); if (n === ps.length || performance.now() > end) return; await new Promise(r => setTimeout(r, 40)); }
    }
    return { warm, clear, T, R, scene, cam, lamp, M, GEO, G, air, dust, stream, build, atmosphere, raining, resize, quality, ease, cut: chain.cut, setRatio(r) { ratio = r; resize(); }, get ratio() { return ratio; }, get Q() { return Q; }, set Q(v) { Q = v; resize(); }, carModel, chunks, col, render };
  }
  root.World = { create };
})(window);
