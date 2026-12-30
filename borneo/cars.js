/* Jalan Raya Borneo: kenderaan. Badan dibentuk daripada keratan rentas licin (loft), bukan kotak; semua dijana dalam kod. */
(function (root) {
  'use strict';
  const T = THREE, { clamp, lerp, smooth } = root.Core, col = h => new T.Color(h).convertSRGBToLinear();

  // Permukaan grid licin: f(u, v) pulangkan [x, y, z]
  function patch(nu, nv, f) {
    const P = [], I = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(...f(i / nu, j / nv));
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = j * (nu + 1) + i; I.push(q, q + 1, q + nu + 1, q + 1, q + nu + 2, q + nu + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
  }
  let detail = 1; const seg = n => Math.max(4, Math.round(n * detail / 2) * 2); // trafik guna segmen lebih sedikit
  // Bongkah berbucu bulat (superelipsoid); k kecil = lebih petak
  function rbox(w, h, d, k = .28, n = 12) {
    n = seg(n); const s = v => Math.sign(v) * Math.pow(Math.abs(v), k);
    return patch(n * 2, n, (u, v) => { const a = u * Math.PI * 2, b = (v - .5) * Math.PI, c = s(Math.cos(b)); return [c * s(Math.cos(a)) * w / 2, s(Math.sin(b)) * h / 2, c * s(Math.sin(a)) * d / 2]; });
  }
  const box = (w, h, d) => new T.BoxGeometry(w, h, d), ball = (w, h, d) => { const g = new T.SphereGeometry(.5, seg(16), seg(12)); g.scale(w, h, d); return g; };
  const rod = (r, l, axis, n = 10) => { const g = new T.CylinderGeometry(r, r, l, n); if (axis === 'x') g.rotateZ(Math.PI / 2); if (axis === 'z') g.rotateX(Math.PI / 2); return g; };
  function along(pts) { // interpolasi titik [z, nilai], bucu dilicinkan
    const at = z => { if (z <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (z <= pts[i][0]) { const [a, p] = pts[i - 1], [b, q] = pts[i]; return lerp(p, q, (z - a) / (b - a || 1)); } return pts[pts.length - 1][1]; };
    return z => { let s = 0; for (const o of [-.1, -.05, 0, .05, .1]) s += at(z + o); return s / 5; };
  }

  /* Badan bawah: keratan rentas sepanjang z. Bahagian bawah naik mengikut lengkung gerbang roda. */
  function shell(o) {
    const top = along(o.top), bot = along(o.bot), zs = new Set(), R = o.arch, n = seg(o.n || 44), c = o.round ?? .5;
    for (let i = 0; i <= n; i++) { const t = i / n * 2 - 1; zs.add(lerp(o.z0, o.z1, (Math.sin(t * Math.PI / 2) * .6 + t * .4 + 1) / 2)); }
    for (const w of o.wheels) for (let i = 0; i <= 14; i++) zs.add(w - Math.cos(i / 14 * Math.PI) * R * .9999);
    const Z = [...zs].filter(z => z >= o.z0 && z <= o.z1).sort((a, b) => a - b), rows = Z.map(z => {
      const e = Math.min(o.z1 - z, z - o.z0), q = Math.max(0, c - e), hw = o.w / 2 - (c - Math.sqrt(Math.max(0, c * c - q * q))) * (o.taper ?? .26), t = top(z); let b = bot(z);
      for (const w of o.wheels) { const d = z - w; if (Math.abs(d) < R) b = Math.max(b, o.r + Math.sqrt(R * R - d * d)); }
      b = Math.min(b, t - .1); const h = t - b, r = Math.min(.13, h * .42), fl = o.wheels.reduce((m, w) => Math.max(m, 1 - smooth((Math.abs(z - w) - R) / .28)), 0) * .025; // fender sedikit kembung
      const half = [[hw - .06, b], [hw - .012 + fl, b + h * .1], [hw + .004 + fl, b + h * .4], [hw + .012 + fl * .7, b + h * .6], [hw - .008 + fl * .4, b + h * .66]]; for (let i = 0; i <= 4; i++) { const a = i / 4 * Math.PI / 2; half.push([hw - .012 - r + Math.cos(a) * r, t - r + Math.sin(a) * r]); }
      half.push([hw * .62, t + o.crown * .7], [hw * .57, t + o.crown * .62], [hw * .28, t + o.crown * .95], [0, t + o.crown]);
      return [...half, ...half.slice(0, -1).reverse().map(([x, y]) => [-x, y])].map(([x, y]) => [x, y, z]);
    });
    const m = rows[0].length - 1, out = [patch(m, rows.length - 1, (u, v) => rows[Math.round(v * (rows.length - 1))][Math.round(u * m)])];
    for (const [row, s] of [[rows[0], -1], [rows[rows.length - 1], 1]]) { const y = (row[0][1] + row[m >> 1][1]) / 2; out.push(patch(m, 4, (u, v) => { const p = row[Math.round(u * m)], k = 1 - v; return [p[0] * k, lerp(y, p[1], k), p[2] + s * .05 * Math.sqrt(1 - k * k)]; })); }
    return out;
  }

  /* Kabin: cermin melengkung, tiang, bumbung. Pecahan a: 0 = depan, 1 = belakang. */
  function cabin(o) {
    const bow = o.bow ?? .12, out = { glass: [], body: [], trim: [] }, X = v => lerp(o.wb, o.wr, Math.pow(v, 1.35)), zf = v => lerp(o.zf0, o.zf1, v), zr = v => lerp(o.zr0, o.zr1, v), Y = v => lerp(o.yb, o.yt, v), len = o.zf0 - o.zr0;
    const front = (u, v, e = 0) => { const s = u * 2 - 1; return [s * (X(v) + e * .3), Y(v), zf(v) + bow * (1 - s * s) + e]; }, rear = (u, v, e = 0) => { const s = u * 2 - 1; return [s * (X(v) + e * .3), Y(v), zr(v) - bow * .7 * (1 - s * s) - e]; };
    const sideAt = (q, a, v, e = 0) => [q * (X(v) + e), Y(v), lerp(zf(v), zr(v), a)], sub = (f, a0, a1, v0, v1, e, nu, nv) => patch(nu, nv, (u, v) => f(lerp(a0, a1, u), lerp(v0, v1, v), e)), E = .012;
    out.glass.push(sub(front, 0, 1, 0, 1, 0, 12, 6), sub(rear, 0, 1, 0, 1, 0, 12, 6));
    for (const f of [front, rear]) { out.body.push(sub(f, 0, .045, 0, 1, E, 2, 6), sub(f, .955, 1, 0, 1, E, 2, 6), sub(f, 0, 1, .92, 1, E, 12, 1)); out.trim.push(sub(f, .045, .955, 0, .05, E * .8, 12, 1), sub(f, .045, .955, .885, .92, E * .8, 12, 1)); }
    for (const q of [-1, 1]) {
      const f = (a, v, e) => sideAt(q, a, v, e); out.glass.push(sub(f, 0, 1, 0, 1, 0, 6, 6)); out.body.push(sub(f, 0, 1, .92, 1, E, 6, 1)); out.trim.push(sub(f, 0, 1, 0, .045, E * 1.4, 6, 1));
      for (const [a, w, dark] of o.pillars) out[dark ? 'trim' : 'body'].push(sub(f, a, Math.min(1, a + w / len), 0, 1, E, 1, 6)); for (const [a, b] of o.panels || []) out.body.push(sub(f, a, b, 0, 1, E * .9, 4, 6));
    }
    out.body.push(patch(16, 12, (u, v) => { const s = u * 2 - 1, k = 1 - s * s, z = lerp(o.zf1 + bow * k + E, o.zr1 - bow * .7 * k - E, v), e = Math.min(1, Math.min(v, 1 - v) * 7); return [s * (o.wr + E), o.yt + o.crown * (1 - Math.pow(Math.abs(s), 3.2)) * (.35 + .65 * Math.sqrt(e)), z]; }));
    return out;
  }

  const SPEC = {
    sedan: { w: 1.72, l: 4.2, wb: 1.28, r: .31 }, van: { w: 1.8, l: 4.7, wb: 1.45, r: .33 }, pikap: { w: 1.9, l: 5.2, wb: 1.6, r: .41 },
    lori: { w: 2.2, l: 6.6, wb: 2.1, r: .46 }, bas: { w: 2.5, l: 10.5, wb: 3.3, r: .5 }, motor: { w: .6, l: 1.9, wb: .65, r: .3 }
  };

  function merged(list) { // satu mesh bagi setiap bahan, jadi kereta terperinci masih murah dilukis
    const P = [], N = []; for (const g0 of list) { const g = g0.index ? g0.toNonIndexed() : g0; P.push(g.attributes.position.array); N.push(g.attributes.normal.array); }
    const cat = a => { const r = new Float32Array(a.reduce((s, b) => s + b.length, 0)); let i = 0; for (const b of a) { r.set(b, i); i += b.length; } return r; };
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(cat(P), 3)); g.setAttribute('normal', new T.BufferAttribute(cat(N), 3)); return g;
  }

  function wheel(S, w) { const N = seg(28); // tayar bulat, rim lima jejari berkembar, cakera brek
    const r = S.r, ri = r * .68, tyre = new T.LatheGeometry([[ri, -w / 2 + .01], [ri + .02, -w / 2], [r * .93, -w * .5], [r * .985, -w * .4], [r, -w * .25], [r, w * .25], [r * .985, w * .4], [r * .93, w * .5], [ri + .02, w / 2], [ri, w / 2 - .01]].map(p => new T.Vector2(...p)), N); tyre.rotateZ(Math.PI / 2);
    const dish = new T.LatheGeometry([[ri + .012, -w / 2 - .004], [ri - .012, -w / 2 - .002], [ri - .03, -w * .3], [ri - .035, w * .3], [ri - .012, w / 2 + .002], [ri + .012, w / 2 + .004]].map(p => new T.Vector2(...p)), N); dish.rotateZ(Math.PI / 2);
    const steel = [dish, rod(r * .16, w * .86, 'x', 14)], dark = [tyre, rod(ri - .03, w * .25, 'x', 20)];
    for (let i = 0; i < 5; i++) for (const o of [-.13, .13]) { const s = box(w * .72, ri * .92, r * .085); s.translate(0, ri * .5, 0); s.rotateX(i / 5 * Math.PI * 2 + o); steel.push(s); }
    return { dark: merged(dark), steel: merged(steel) };
  }

  function person(put, x, y, z, shirt) { put('skin', ball(.19, .24, .21), x, y + .58, z); put(shirt, rbox(.42, .52, .26, .6, 8), x, y + .22, z); put('hair', ball(.21, .16, .23), x, y + .66, z - .015); }

  const plateTex = () => { const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#0b0c0e'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#f2f2ee'; g.font = '900 46px Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('BORNEO', 128, 34, 236); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return t; };
  let plate = null, blobTex = null, shared = null; const wheelGeo = {};
  function materials() {
    const m = (color, roughness, metalness = 0, more = {}) => new T.MeshStandardMaterial({ color: col(color), roughness, metalness, side: T.DoubleSide, ...more });
    return { trim: m('#0e1012', .55), rubber: m('#17181a', .92), steel: m('#c4c9ce', .28, .9), chrome: m('#e6eaee', .1, 1), seat: m('#3b342e', .9), skin: m('#a8714e', .7), hair: m('#15110f', .8), shirt: m('#d8e2ea', .85), shirt2: m('#c2571f', .85), box: m('#d5d9da', .5, .25),
      glass: new T.MeshPhysicalMaterial({ color: col('#0d1a20'), roughness: .03, metalness: 0, transparent: true, opacity: .5, side: T.DoubleSide, envMapIntensity: 2.2, reflectivity: .8, depthWrite: true }) };
  }

  function model(kind, paint, lod = 1) {
    detail = lod;
    const S = SPEC[kind], g = new T.Group(), f = S.l / 2, b = -f, W = S.w / 2, bag = {}; shared ||= materials();
    const M = { ...shared, body: new T.MeshPhysicalMaterial({ color: col(paint), roughness: .38, metalness: .28, clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: 1.5, side: T.DoubleSide }), head: new T.MeshStandardMaterial({ color: 0xffffff, roughness: .12, side: T.DoubleSide, emissive: 0xfff2cc, emissiveIntensity: .3 }), tail: new T.MeshStandardMaterial({ color: col('#a01515'), roughness: .18, side: T.DoubleSide, emissive: 0xff1a10, emissiveIntensity: .25 }), amber: null };
    M.amber = shared.amber ||= new T.MeshStandardMaterial({ color: col('#e0801a'), roughness: .2, side: T.DoubleSide });
    const put = (m, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0) => { if (rx) geo.rotateX(rx); if (ry) geo.rotateY(ry); geo.translate(x, y, z); (bag[m] ||= []).push(geo); }, both = fn => { fn(-1); fn(1); }, addCab = o => { const c = cabin(o); for (const k in c) for (const q of c[k]) put(k, q); };
    const arch = S.r + (kind === 'pikap' ? .09 : .065), base = { w: S.w, z0: b, z1: f, r: S.r, arch, wheels: [-S.wb, S.wb] }, body = o => { for (const q of shell({ ...base, ...o })) put('body', q); };
    const wells = (list, flare) => { for (const z of list) both(q => { const c = new T.CylinderGeometry(arch, arch, .42, 18, 1, true, -Math.PI / 2, Math.PI); c.rotateZ(Math.PI / 2); c.rotateX(-Math.PI / 2); put('trim', c, q * (W - .24), S.r, z); const a = new T.TorusGeometry(arch + .005, flare || .016, 6, 20, Math.PI); a.rotateY(Math.PI / 2); put(flare ? 'trim' : 'body', a, q * (W + .012), S.r, z); }); };
    const under = y => put('trim', box(S.w - .72, .16, S.l - .9), 0, y, 0);
    const lampF = (x, y, w, h, z) => both(q => { put('trim', rbox(w + .05, h + .05, .12, .35), q * x, y, z - .02, 0, q * .16); put('head', rbox(w, h, .16, .4), q * x, y, z + .012, 0, q * .16); }), lampR = (x, y, w, h, z) => both(q => { put('tail', rbox(w, h, .14, .4), q * x, y, z + .02); put('amber', rbox(w * .3, h * .45, .15, .4), q * (x - w * .5), y - h * .05, z + .018); });
    const mirrors = (y, z) => both(q => { put('body', rbox(.2, .14, .1, .55), q * (W + .1), y, z); put('chrome', box(.15, .095, .01), q * (W + .1), y, z - .052); put('trim', box(.12, .03, .05), q * (W - .02), y - .05, z + .01); });
    const doors = (list, y, y0, y1) => both(q => { for (const [z, hz] of list) { put('trim', box(.012, y1 - y0, .012), q * (W + .004), (y0 + y1) / 2, z); if (hz) put('chrome', rbox(.035, .03, .17, .5, 6), q * (W + .014), y, hz); } });
    const grille = (w, y, h, n, z) => { put('trim', rbox(w, h, .1, .22), 0, y, z - .025); for (let i = 0; i < n; i++) put('chrome', rbox(w - .06, .014, .05, .3, 6), 0, y - h / 2 + (i + .7) * h / (n + .4), z + .018); }, bumper = (y, h, m = 'trim') => { put(m, rbox(S.w - .16, h, .22, .25), 0, y, f - .02); put(m, rbox(S.w - .16, h, .2, .25), 0, y, b + .03); };
    const dash = (y, z, w) => { put('trim', rbox(w, .22, .4, .5, 8), 0, y, z); const s = new T.TorusGeometry(.17, .018, 6, 18); put('trim', s, w * .24, y + .13, z - .27, -.45); }, seats = (y, zs, w) => { for (const z of zs) both(q => { put('seat', rbox(.5, .62, .16, .45, 8), q * w * .24, y + .2, z, -.18); put('seat', rbox(.28, .15, .1, .5, 6), q * w * .24, y + .58, z - .06); }); };
    let plateY = .52, plateZ = b - .085;

    if (kind === 'sedan') {
      body({ crown: .035, top: [[b, .8], [b + .12, .93], [b + .7, .97], [.7, .93], [f - .5, .82], [f - .12, .72], [f, .62]], bot: [[b, .4], [b + .25, .27], [f - .25, .25], [f, .34]] });
      addCab({ zf0: .98, zf1: .22, zr1: -.92, zr0: -1.52, yb: .93, yt: 1.4, wb: .755, wr: .575, crown: .05, pillars: [[0, .07], [.46, .09, 1], [.93, .18]] });
      wells([-S.wb, S.wb]); under(.3); dash(.93, .62, 1.3); seats(.72, [-.2, -1.02], 1.4); person(put, .36, .68, -.12, 'shirt'); lampF(.6, .665, .38, .14, f - .02); lampR(.6, .76, .4, .16, b - .03); grille(.72, .64, .11, 3, f + .02); bumper(.42, .26, 'body'); put('trim', rbox(1.05, .11, .08, .25), 0, .4, f + .07); put('trim', rbox(1.2, .08, .08, .25), 0, .33, b - .06); both(q => put('head', rbox(.14, .07, .06, .5), q * .66, .4, f + .08));
      mirrors(.99, .66); doors([[.72], [-.24, .0], [-1.0, -.78]], .8, .36, .9); both(q => put('trim', rbox(.02, .035, S.l - 1.9, .2, 6), q * (W + .012), .56, 0)); put('trim', rbox(1.2, .025, .16, .3, 6), 0, .985, b + .28); put('trim', rod(.006, .5, 'y', 5), .45, 1.66, -.8, -.4); plateY = .6; plateZ = b - .06;
    }
    if (kind === 'van') {
      body({ crown: .02, round: .4, top: [[b, 1.02], [b + .1, 1.08], [f - .75, 1.08], [f - .2, .92], [f, .7]], bot: [[b, .4], [b + .2, .3], [f - .2, .3], [f, .38]] });
      addCab({ zf0: f - .38, zf1: f - 1.12, zr1: b + .12, zr0: b + .05, yb: 1.05, yt: 1.94, wb: .85, wr: .74, crown: .06, pillars: [[0, .09], [.27, .1], [.97, .13]], panels: [[.29, 1]] });
      wells([-S.wb, S.wb]); under(.34); dash(1.06, f - .85, 1.4); seats(.86, [f - 1.5], 1.5); person(put, .38, .84, f - 1.42, 'shirt'); lampF(.68, .78, .3, .22, f - .02); both(q => put('tail', rbox(.12, .5, .1, .3), q * .82, 1.15, b + .01)); grille(.8, .72, .13, 3, f + .015); bumper(.45, .2); mirrors(1.2, f - .82);
      doors([[f - .85], [f - 1.75, f - 1.55], [b + 1.05, b + 1.25]], .92, .42, 1.04); both(q => put('trim', box(.02, .03, 1.7), q * (W + .012), 1.0, b + 1)); put('trim', box(.014, 1.3, .02), 0, 1.1, b - .05); plateY = .7;
    }
    if (kind === 'pikap') {
      body({ crown: .04, round: .42, top: [[b, 1.04], [b + .08, 1.12], [f - 1.4, 1.12], [f - .5, 1.06], [f - .1, .96], [f, .82]], bot: [[b, .62], [b + .2, .52], [f - .2, .5], [f, .58]] });
      addCab({ zf0: f - 1.28, zf1: f - 1.95, zr1: f - 3.2, zr0: f - 3.42, yb: 1.11, yt: 1.72, wb: .84, wr: .67, crown: .055, pillars: [[0, .08], [.47, .1, 1], [.95, .14]] });
      wells([-S.wb, S.wb], .04); under(.52); dash(1.1, f - 1.7, 1.45); seats(.9, [f - 2.4, f - 3.05], 1.55); person(put, .4, .86, f - 2.32, 'shirt'); lampF(.74, .88, .3, .19, f - .01); both(q => put('tail', rbox(.14, .34, .12, .35), q * .85, .92, b + .02)); grille(.92, .86, .22, 4, f + .02); bumper(.6, .22, 'chrome');
      put('trim', rbox(S.w - .22, .07, 1.62, .15), 0, 1.165, b + .92); both(q => { put('chrome', rod(.03, .62, 'y'), q * .68, 1.42, b + 1.68, -.12); put('trim', rbox(.16, .05, 2.2, .3), q * (W + .03), .5, 0); }); put('chrome', rod(.03, 1.38, 'x'), 0, 1.72, b + 1.64); for (const x of [-.42, -.14, .14, .42]) put('head', rod(.075, .06, 'z', 14), x, 1.8, b + 1.67); mirrors(1.24, f - 1.55); doors([[f - 1.45], [f - 2.4, f - 2.18], [f - 3.38, f - 3.16]], .98, .6, 1.08); plateY = .78;
    }
    if (kind === 'lori') {
      body({ z0: f - 1.75, w: S.w - .06, crown: 0, round: .22, wheels: [S.wb], top: [[f - 1.75, 1.32], [f - .1, 1.3], [f, 1.22]], bot: [[f - 1.75, .55], [f, .5]] });
      addCab({ zf0: f - .06, zf1: f - .3, zr1: f - 1.7, zr0: f - 1.74, yb: 1.29, yt: 2.2, wb: 1.03, wr: .93, crown: .09, bow: .07, pillars: [[0, .1], [.62, .66]] });
      wells([S.wb]); dash(1.3, f - .42, 1.8); seats(1.1, [f - 1.15], 1.9); person(put, .5, 1.08, f - 1.05, 'shirt'); lampF(.8, .82, .32, .2, f + .03); grille(1.1, .98, .3, 4, f + .02); put('trim', rbox(S.w - .04, .26, .2, .2), 0, .56, f + .02); doors([[f - .28], [f - 1.5, f - 1.35]], 1.12, .62, 1.28);
      both(q => { put('trim', rod(.02, .5, 'y', 6), q * (W + .1), 1.8, f - .12); put('trim', rbox(.16, .36, .07, .3), q * (W + .14), 1.78, f - .12); });
      const cl = S.l - 1.95, cz = b + cl / 2; put('trim', box(.8, .2, S.l - .8), 0, .72, -.2); put('box', rbox(S.w + .08, 1.62, cl, .06, 10), 0, 1.78, cz); put('body', box(S.w + .1, .16, cl - .1), 0, 1.06, cz);
      both(q => { for (let i = 0; i < 9; i++) put('box', box(.035, 1.42, .05), q * (W + .045), 1.8, b + .28 + i * (cl - .55) / 8); put('steel', rod(.02, 1.4, 'y', 6), q * .35, 1.78, b - .02); put('trim', box(.5, .4, .02), q * .82, .5, -S.wb - .66); put('steel', rod(.2, .9, 'z', 16), q * .78, .62, .1); put('trim', box(.04, .28, 1.5), q * (W - .02), .72, -.75); }); put('trim', box(.02, 1.5, .02), 0, 1.78, b - .015); lampR(.8, .82, .32, .14, b); put('trim', rbox(S.w - .2, .14, .12, .2), 0, .62, b + .02); plateY = .82; plateZ = b - .02;
    }
    if (kind === 'bas') {
      body({ crown: 0, round: .3, taper: .5, n: 60, top: [[b, 1.42], [f - .1, 1.42], [f, 1.36]], bot: [[b, .5], [b + .2, .38], [f - .2, .38], [f, .44]] });
      addCab({ zf0: f - .04, zf1: f - .32, zr1: b + .1, zr0: b + .04, yb: 1.4, yt: 2.9, wb: 1.19, wr: 1.1, crown: .12, bow: .12, pillars: [[0, .12], ...[.13, .27, .41, .55, .69, .83].map(a => [a, .08, 1]), [.965, .36]] });
      wells([-S.wb, S.wb]); put('trim', box(S.w - .9, .2, S.l - .4), 0, .42, 0); dash(1.42, f - .5, 2); seats(1.2, [...Array(9)].map((_, i) => f - 1.5 - i * .9), 2.2); person(put, .55, 1.22, f - 1.38, 'shirt'); for (const [x, i] of [[-.5, 1], [.5, 3], [-.5, 4], [.5, 6]]) person(put, x, 1.2, f - 1.45 - i * .9, i % 2 ? 'shirt2' : 'shirt');
      lampF(.92, .82, .42, .2, f + .02); both(q => { put('tail', rbox(.16, .55, .1, .3), q * 1.1, 1.05, b); put('chrome', box(.02, .05, S.l - .8), q * (W + .015), 1.3, 0); put('trim', rbox(.1, .4, .16, .4), q * (W + .16), 2.1, f + .12); put('trim', rbox(.16, .04, .3, .4), q * (W + .06), 2.32, f - .02); }); grille(1.2, .7, .16, 3, f + .02); bumper(.5, .22, 'trim'); put('box', rbox(1.7, .24, 2.6, .25), 0, 3.1, -1); put('trim', rbox(1.5, .22, .06, .2), 0, 2.72, f - .16, .18); plateY = .72;
    }
    if (kind === 'motor') {
      put('body', ball(.3, .28, .56), 0, .84, .18); put('trim', rbox(.26, .11, .74, .5), 0, .86, -.4); put('body', rbox(.2, .16, .5, .5), 0, .76, -.55, .15); put('trim', rbox(.26, .34, .4, .5), 0, .5, .06); put('steel', rod(.09, .3, 'x', 14), 0, .46, .1); both(q => { put('steel', rod(.022, .78, 'y', 8), q * .1, .62, .62, -.32); put('chrome', rod(.014, .24, 'x', 6), q * .2, 1.06, .42); put('trim', rod(.022, .12, 'x', 8), q * .32, 1.06, .4); put('chrome', rod(.045, .7, 'z', 10), q * .16, .36, -.5); }); put('body', rbox(.13, .04, .5, .5), 0, .64, .66); put('head', ball(.2, .2, .14), 0, .95, .6); put('tail', rbox(.14, .07, .06, .5), 0, .82, -.82);
      put('shirt2', rbox(.42, .6, .28, .6), 0, 1.22, -.22, .18); put('body', ball(.29, .31, .33), 0, 1.68, -.1); put('trim', ball(.24, .13, .2), 0, 1.67, -.01); both(q => { put('shirt2', rod(.055, .6, 'z', 8), q * .24, 1.2, .1, .28); put('seat', rod(.08, .5, 'z', 8), q * .17, .9, -.05, -.05); put('seat', rod(.065, .5, 'y', 8), q * .19, .66, .18, .12); }); plateY = .66; plateZ = -.86;
    }

    for (const k in bag) { const m = new T.Mesh(merged(bag[k]), M[k]); m.castShadow = !['glass', 'chrome', 'head', 'tail', 'amber'].includes(k); if (k === 'glass') m.renderOrder = 2; g.add(m); }
    plate ||= new T.MeshStandardMaterial({ map: plateTex(), roughness: .5 }); const p = new T.Mesh(new T.PlaneGeometry(kind === 'motor' ? .24 : .46, kind === 'motor' ? .07 : .115), plate); p.position.set(0, plateY, plateZ - .02); p.rotation.y = Math.PI; g.add(p);
    // Bayang sentuh di bawah badan, supaya kereta tak nampak terapung walaupun dalam teduh
    blobTex ||= (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const q = c.getContext('2d'), d = q.createImageData(64, 64); for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const u = Math.abs(x / 31.5 - 1), v = Math.abs(y / 31.5 - 1); d.data[(y * 64 + x) * 4 + 3] = 255 * smooth((1 - u) * 2.6) * smooth((1 - v) * 4.5); } q.putImageData(d, 0, 0); return new T.CanvasTexture(c); })();
    const sh = new T.Mesh(new T.PlaneGeometry(S.w * 1.3, S.l * 1.12), new T.MeshBasicMaterial({ map: blobTex, color: 0, transparent: true, opacity: .72, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 })); sh.rotation.x = -Math.PI / 2; sh.position.y = .035; sh.userData.noMirror = true; g.add(sh);

    const wheels = [], ww = kind === 'motor' ? .12 : kind === 'lori' || kind === 'bas' ? .3 : .23, wg = wheelGeo[kind + lod] ||= wheel(S, ww);
    for (const sx of kind === 'motor' ? [0] : [-1, 1]) for (const sz of [-1, 1]) { const q = new T.Group(), s = new T.Group(), a = new T.Mesh(wg.dark, M.rubber); a.castShadow = true; s.add(a, new T.Mesh(wg.steel, M.steel)); q.add(s); q.position.set(sx * (W - ww / 2 - .015), S.r, sz * S.wb); g.add(q); wheels.push({ pivot: q, spin: s, front: sz > 0 }); }
    g.userData = { wheels, head: M.head, tail: M.tail, r: S.r, len: S.l, wid: S.w }; return g;
  }
  root.Cars = { model };
})(window);
