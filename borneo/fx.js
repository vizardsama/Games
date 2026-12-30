/* Jalan Raya Borneo: bahan PBR prosedur, langit HDR, zarah dan rantaian pasca-proses. */
(function (root) {
  'use strict';
  const T = THREE, { clamp, lerp, smooth, hash } = root.Core;

  /* ---------- Noise prosedur berulang dan tekstur PBR ----------
     Setiap set ada dua tekstur: A = albedo RGB + AO, B = normal XY + roughness + ketinggian. */
  // Nilai rawak kekisi disimpan dalam jadual: jauh lebih laju daripada mengira hash untuk setiap piksel.
  const tables = new Map();
  function lattice(p, s) { const k = p * 1000 + s; let t = tables.get(k); if (!t) { t = new Float64Array(p * p); for (let y = 0; y < p; y++) for (let x = 0; x < p; x++) t[y * p + x] = hash(x + s * 17.3, y + s * 5.1); tables.set(k, t); } return t; }
  const wrap = (a, p) => { a %= p; return a < 0 ? a + p : a; };
  function pnoise(x, y, p, s) { const t = lattice(p, s), X = Math.floor(x), Y = Math.floor(y), a = smooth(x - X), b = smooth(y - Y), x0 = wrap(X, p), x1 = x0 + 1 === p ? 0 : x0 + 1, y0 = wrap(Y, p) * p, y1 = y0 + p === p * p ? 0 : y0 + p; return lerp(lerp(t[y0 + x0], t[y0 + x1], a), lerp(t[y1 + x0], t[y1 + x1], a), b); }
  function pfbm(u, v, p, s, o = 4) { let a = .5, r = 0, n = 0; for (let i = 0; i < o; i++) { r += a * pnoise(u * p, v * p, p, s + i); n += a; a *= .5; p *= 2; } return r / n; }
  function cells(u, v, p, s) { const A = lattice(p, s), B = lattice(p, s + 3), I = lattice(p, s + 7), x = u * p, y = v * p, X = Math.floor(x), Y = Math.floor(y); let d = 99, id = 0; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const k = wrap(Y + j, p) * p + wrap(X + i, p), dx = X + i + A[k] - x, dy = Y + j + B[k] - y, q = dx * dx + dy * dy; if (q < d) { d = q; id = I[k]; } } return [Math.sqrt(d), id]; }
  function texture(data, N) { const t = new T.DataTexture(data, N, N, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; }
  function makeSet(N, depth, fn) {
    const H = new Float32Array(N * N), A = new Uint8Array(N * N * 4), B = new Uint8Array(N * N * 4), px = [];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const q = fn(x / N, y / N); H[y * N + x] = q.h; px.push(q); }
    const at = (x, y) => H[((y + N) % N) * N + (x + N) % N];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x, h = H[i], q = px[i]; let around = 0; for (const [a, b] of [[4, 0], [-4, 0], [0, 4], [0, -4], [3, 3], [-3, 3], [3, -3], [-3, -3]]) around += at(x + a, y + b);
      const ao = clamp(1 - Math.max(0, around / 8 - h) * 2.4, .25, 1), c = q.c || [1, 1, 1];
      for (let k = 0; k < 3; k++) A[i * 4 + k] = clamp(q.a * c[k] * 128, 0, 255); A[i * 4 + 3] = ao * 255;
      B[i * 4] = clamp(128 - (at(x + 1, y) - at(x - 1, y)) * depth * 127, 0, 255); B[i * 4 + 1] = clamp(128 - (at(x, y + 1) - at(x, y - 1)) * depth * 127, 0, 255); B[i * 4 + 2] = clamp(q.r * 255, 0, 255); B[i * 4 + 3] = h * 255;
    }
    return { A: texture(A, N), B: texture(B, N) };
  }
  const recipes = {
    asphalt: () => makeSet(256, 3, (u, v) => { const [d, id] = cells(u, v, 44, 1), f = pfbm(u, v, 4, 2), k = Math.abs(pfbm(u, v, 3, 9, 5) - .5), crack = (1 - smooth(k / .007)) * smooth((pfbm(u, v, 2, 77) - .5) * 9); return { h: (1 - d) * .55 + f * .3 - crack * .25, a: (.72 + id * .42 + f * .25) * (1 - crack * .55), r: .74 + id * .16 + crack * .1 }; }),
    grass: () => makeSet(256, 3.2, (u, v) => { const f = pfbm(u + pfbm(u, v, 4, 3) * .12, v, 24, 4, 3), g = pfbm(u, v, 5, 6); return { h: f, a: .5 + f * .75 + g * .28, c: [1 + (g - .5) * .35, 1, .9], r: .86 + f * .12 }; }),
    rock: () => makeSet(256, 4.5, (u, v) => { const f = pfbm(u, v, 5, 11, 6), [d, id] = cells(u, v, 14, 12); return { h: f * .7 + (1 - d) * .3, a: .6 + f * .65 + id * .16, c: [1.03, 1, .95], r: .78 + f * .2 }; }),
    plaster: () => makeSet(256, 1.6, (u, v) => { const f = pfbm(u, v, 10, 21, 5), s = pfbm(u * 1, v, 3, 25, 3); return { h: f, a: .86 + f * .16 + (s - .5) * .24, r: .7 + f * .24 }; }),
    leaf: () => makeSet(256, 3.4, (u, v) => { const [d, id] = cells(u, v, 20, 31), f = pfbm(u, v, 8, 33); return { h: (1 - d) * .8 + f * .2, a: .56 + id * .45 + f * .3, c: [1 + (id - .5) * .3, 1, .85], r: .52 + d * .35 }; }),
    water: () => makeSet(256, 2.2, (u, v) => { const f = 1 - Math.abs(pfbm(u, v, 6, 41, 4) - .5) * 2; return { h: f, a: 1, r: .06 }; }),
    noise: () => { const nd = new Uint8Array(256 * 256 * 4); for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const i = (y * 256 + x) * 4; nd[i] = pfbm(x / 256, y / 256, 4, 51, 5) * 255; nd[i + 1] = pfbm(x / 256, y / 256, 8, 57, 4) * 255; nd[i + 2] = pfbm(x / 256, y / 256, 16, 61, 3) * 255; nd[i + 3] = 255; }
      return texture(nd, 256); }
  };
  const made = {};
  function textures() { for (const k in recipes) made[k] ||= recipes[k](); tables.clear(); return made; }
  // Versi berperingkat: beri browser peluang melukis bar kemajuan di antara tekstur.
  const pause = () => new Promise(r => setTimeout(r, 0));
  async function prepare(onStep) { const ks = Object.keys(recipes); for (let i = 0; i < ks.length; i++) { onStep(i / ks.length); await pause(); made[ks[i]] ||= recipes[ks[i]](); } onStep(1); await pause(); }
  // Gugusan daun beralpha; sudut kiri bawah legap untuk bahagian bukan daun.
  function leafCard() {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); let n = 0; const r = () => hash(++n * 1.7, 4.2);
    for (let i = 0; i < 95; i++) { const a = r() * 6.283, q = Math.sqrt(r()) * 96, x = 136 + Math.cos(a) * q, y = 122 + Math.sin(a) * q, l = 15 + r() * 15, v = 165 + r() * 90 | 0; g.save(); g.translate(x, y); g.rotate(a + (r() - .5) * 1.6); g.fillStyle = `rgb(${v},${v},${v * .9 | 0})`; g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(0, -l * .55, l, 0); g.quadraticCurveTo(0, l * .55, -l, 0); g.fill(); g.strokeStyle = '#0003'; g.beginPath(); g.moveTo(-l, 0); g.lineTo(l, 0); g.stroke(); g.restore(); }
    g.fillStyle = '#fff'; g.fillRect(0, 226, 30, 30); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t;
  }

  /* ---------- Bayang lembut (PCSS): lebar penumbra ikut jarak penghalang ---------- */
  function softShadows() {
    const k = 'shadowmap_pars_fragment', a = '#if defined( SHADOWMAP_TYPE_PCF )'; if (T.ShaderChunk[k].includes('PCSS')) return;
    T.ShaderChunk[k] = T.ShaderChunk[k].replace(a, `#if 1 /* PCSS */
      float pa = 6.2831853 * fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ), pb = 0.0, pn = 0.0;
      for ( int i = 0; i < 7; i ++ ) { float q = float( i ), r = sqrt( ( q + 0.5 ) / 7.0 ) * 0.0062, t = q * 2.399963 + pa; float z = unpackRGBAToDepth( texture2D( shadowMap, shadowCoord.xy + vec2( cos( t ), sin( t ) ) * r ) ); if ( z < shadowCoord.z - 0.0004 ) { pb += z; pn += 1.0; } }
      if ( pn > 0.5 ) { float w = clamp( ( shadowCoord.z - pb / pn ) * 0.13, 0.00055, 0.0075 ); shadow = 0.0;
      for ( int i = 0; i < 13; i ++ ) { float q = float( i ), r = sqrt( ( q + 0.5 ) / 13.0 ) * w, t = q * 2.399963 + pa; shadow += texture2DCompare( shadowMap, shadowCoord.xy + vec2( cos( t ), sin( t ) ) * r, shadowCoord.z - w * 0.12 ); } shadow /= 13.0; }
    #elif defined( SHADOWMAP_TYPE_PCF )`);
  }

  /* ---------- Suntikan PBR ke dalam bahan three.js ---------- */
  const G = { uO: { value: new T.Vector3() }, uT: { value: 0 }, uWet: { value: 0 }, tNoise: { value: null }, tRefl: { value: null }, uReflM: { value: new T.Matrix4() }, uPlane: { value: new T.Vector4(0, 1, 0, 0) }, uSunV: { value: new T.Vector3() }, uSunC: { value: new T.Color() } };
  /* o: {a, b, tile, nrm, tri, road, water, leaf, wind, land, refl:{value}} */
  function pbr(m, o) {
    const f = n => Number(n).toFixed(4), key = JSON.stringify({ ...o, a: 0, b: !!o.b, refl: !!o.refl });
    const def = [`#define TILE ${f(o.tile || 3)}`, `#define NRM ${f(o.nrm ?? 1)}`, o.b && '#define SETB', o.tri && '#define TRI', o.road && '#define ROADK', o.water && '#define WATERK', o.leaf && '#define LEAFK', o.refl && '#define REFLK', o.wind && `#define WIND ${f(o.wind)}`].filter(Boolean).join('\n') + '\n';
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, G, { tA: { value: o.a.A }, tB: { value: o.a.B } }, o.b ? { tA2: { value: o.b.A }, tB2: { value: o.b.B } } : {}, o.refl ? { uReflOn: o.refl } : {});
      s.vertexShader = def + s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform vec3 uO; uniform float uT;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          #if defined( WIND ) && defined( USE_INSTANCING )
          { float wp = instanceMatrix[3].x * .11 + instanceMatrix[3].z * .17, wk = WIND * transformed.y * ( .6 + .4 * sin( uT * .37 + wp * .3 ) ); transformed.x += sin( uT * 1.6 + wp ) * wk; transformed.z += cos( uT * 1.25 + wp * 1.3 + transformed.x * .6 ) * wk * .7; }
          #endif`)
        .replace('#include <project_vertex>', `#include <project_vertex>
          { vec4 wq = vec4( transformed, 1. );
          #ifdef USE_INSTANCING
          wq = instanceMatrix * wq;
          #endif
          vW = ( modelMatrix * wq ).xyz - uO; }`);
      s.fragmentShader = def + s.fragmentShader.replace('#include <common>', `#include <common>
          varying vec3 vW; uniform sampler2D tA, tB, tNoise; uniform float uT, uWet; uniform vec3 uSunV, uSunC;
          #ifdef SETB
          uniform sampler2D tA2, tB2;
          #endif
          #ifdef REFLK
          uniform sampler2D tRefl; uniform mat4 uReflM; uniform vec4 uPlane; uniform float uReflOn;
          #endif`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec3 gW = normalize( cross( dFdx( vW ), dFdy( vW ) ) ), gA = abs( gW ); vec2 pu = vW.xz; int ax = 1;
          #ifdef TRI
          if ( gA.x > gA.y && gA.x > gA.z ) { pu = vW.zy; ax = 0; } else if ( gA.z > gA.y ) { pu = vW.xy; ax = 2; }
          #endif
          vec4 dA = texture2D( tA, pu / TILE ), dN = texture2D( tB, pu / TILE ); vec4 mac = texture2D( tNoise, vW.xz / 60. ); float pud = 0., nK = NRM;
          #ifdef SETB
          { float w = smoothstep( .06, .3, 1. - gA.y + ( mac.g - .5 ) * .12 ); w = max( w, smoothstep( -.01, .08, diffuseColor.r - diffuseColor.g ) ); vec4 e = texture2D( tA2, pu / 5. ), eN = texture2D( tB2, pu / 5. ); float hb = clamp( w * 1.6 - .3 + ( eN.a - dN.a ) * .5, 0., 1. );
            diffuseColor.rgb = mix( diffuseColor.rgb, mix( diffuseColor.rgb, vec3( .19, .145, .1 ), .6 ), hb * step( .02, 1. - gA.y ) * smoothstep( .12, .4, 1. - gA.y ) ); dA = mix( dA, e, hb ); dN = mix( dN, eN, hb ); diffuseColor.rgb *= .74 + mac.r * .52; }
          #endif
          #ifdef WATERK
          dN = ( texture2D( tB, vW.xz / 6. + vec2( uT * .035, uT * .02 ) ) + texture2D( tB, vW.zx / 10. - vec2( uT * .02, uT * .031 ) ) ) * .5; dA = vec4( .5, .5, .5, 1. );
          #endif
          diffuseColor.rgb *= dA.rgb * 2.;`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          roughnessFactor = clamp( roughnessFactor * dN.b * 1.15, .03, 1. );
          #ifdef ROADK
          pud = smoothstep( .56 - .1 * uWet, .66 - .08 * uWet, mac.g * .6 + mac.r * .4 + ( .5 - dN.a ) * .06 ) * smoothstep( .15, .6, uWet );
          diffuseColor.rgb *= mix( 1., .5, uWet ); roughnessFactor = mix( mix( roughnessFactor, .4, uWet ), .1, pud ); nK *= 1. - .93 * pud;
          #endif`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          vec2 nn = ( dN.xy * 2. - 1.0039 ) * nK; vec3 nW = ax == 1 ? vec3( nn.x, 0., nn.y ) : ax == 0 ? vec3( 0., nn.y, nn.x ) : vec3( nn.x, nn.y, 0. );
          #ifdef WATERK
          nW *= 1. / ( 1. + length( vViewPosition ) * .02 );
          #endif
          normal = normalize( normal + ( viewMatrix * vec4( nW, 0. ) ).xyz );`)
        .replace('#include <aomap_fragment>', `#include <aomap_fragment>
          reflectedLight.indirectDiffuse *= dA.a; reflectedLight.indirectSpecular *= mix( dA.a, 1., pud );
          #ifdef LEAFK
          { float lf = smoothstep( 1.02, 1.3, diffuseColor.g / max( max( diffuseColor.r, diffuseColor.b ), .001 ) ); vec3 vd = normalize( vViewPosition );
            float back = pow( saturate( dot( vd, - normalize( uSunV + normal * .4 ) ) ), 4. ) * 1.3, wrapL = saturate( - dot( normal, uSunV ) * .6 + .25 ) * .5;
            reflectedLight.directDiffuse += lf * ( back + wrapL ) * uSunC * diffuseColor.rgb * vec3( 1.1, 1.2, .35 ) * dA.a * .32; }
          #endif`)
        .replace('#include <output_fragment>', `
          #ifdef REFLK
          if ( uReflOn > .001 ) { vec4 rc = uReflM * vec4( vW, 1. ); float pd = dot( uPlane, vec4( vW, 1. ) ), fr = .03 + .97 * pow( 1. - saturate( dot( normalize( vViewPosition ), normal ) ), 5. );
            #ifdef ROADK
            float rk = max( pud, uWet * .3 ), lod = mix( 3.2, .4, pud );
            #else
            float rk = 1., lod = .8;
            #endif
            vec2 ru = rc.xy / rc.w + nW.xz * .06; rk *= uReflOn * exp( - pd * pd * 1.5 ) * step( 0., rc.w ) * smoothstep( 0., .04, ru.x ) * smoothstep( 1., .96, ru.x ) * smoothstep( 0., .04, ru.y ) * smoothstep( 1., .96, ru.y );
            outgoingLight = mix( outgoingLight, textureLod( tRefl, ru, lod ).rgb, clamp( fr * 1.25 * rk, 0., 1. ) ); }
          #endif
          #include <output_fragment>`);
    };
    m.customProgramCacheKey = () => key; return m;
  }

  /* ---------- Zarah ---------- */
  function particles(scene) {
    const N = 700, P = [], pos = new Float32Array(N * 3), dat = new Float32Array(N * 4), siz = new Float32Array(N); let cur = 0;
    for (let i = 0; i < N; i++) P.push({ life: 0 });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('dat', new T.BufferAttribute(dat, 4)); g.setAttribute('siz', new T.BufferAttribute(siz, 1));
    const u = { uH: { value: 600 }, uL: { value: new T.Color(1, 1, 1) } };
    const mk = blending => new T.Points(g, new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending,
      vertexShader: `attribute vec4 dat; attribute float siz; uniform float uH; uniform vec3 uL; varying vec4 vC; void main(){ vec4 q = modelViewMatrix * vec4( position, 1. ); bool glow = dat.r > 1.5; vC = glow ? dat : vec4( dat.rgb * uL, dat.a ); gl_Position = projectionMatrix * q; gl_PointSize = dat.a <= 0. ? 0. : min( siz * uH / max( - q.z, .4 ), 420. ); if( dat.a <= 0. ) gl_Position = vec4( 2., 2., 2., 1. ); }`,
      fragmentShader: `varying vec4 vC; void main(){ vec2 p = gl_PointCoord * 2. - 1.; float d = dot( p, p ); if( d > 1. ) discard; float a = 1. - d; gl_FragColor = vec4( vC.rgb, vC.a * a * a );\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n }` }));
    const mesh = mk(T.NormalBlending); mesh.frustumCulled = false; mesh.renderOrder = 5; scene.add(mesh);
    return { mesh, u,
      emit(o) { const p = P[cur]; cur = (cur + 1) % N; Object.assign(p, { grow: 0, drag: 1, grav: 0, sway: 0, fade: 1 }, o); p.max = p.life; },
      step(dt, t) { for (let i = 0; i < N; i++) { const p = P[i]; if (p.life > 0) { p.life -= dt; const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy = p.vy * k - p.grav * dt; p.vz *= k; p.x += p.vx * dt + (p.sway ? Math.sin(t * 2.3 + i) * p.sway * dt : 0); p.y += p.vy * dt; p.z += p.vz * dt + (p.sway ? Math.cos(t * 1.9 + i * 2) * p.sway * dt : 0); p.s += p.grow * dt;
          pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z; const q = p.life / p.max; dat[i * 4] = p.c[0]; dat[i * 4 + 1] = p.c[1]; dat[i * 4 + 2] = p.c[2]; dat[i * 4 + 3] = Math.max(0, p.a * smooth(q * 1.6) * smooth((1 - q) * 9) * (p.blink ? .5 + .5 * Math.sin(t * 5 + i) : 1)); siz[i] = p.s; } else dat[i * 4 + 3] = 0; }
        for (const k of ['position', 'dat', 'siz']) g.attributes[k].needsUpdate = true; },
      reset() { P.forEach(p => { p.life = 0; }); } };
  }

  /* ---------- Pasca-proses ---------- */
  const VS = 'varying vec2 uv0; void main(){ uv0 = position.xy * .5 + .5; gl_Position = vec4( position.xy, 0., 1. ); }';
  const REL = `uniform sampler2D tD; uniform mat4 uInv; varying vec2 uv0;
    vec3 rel( vec2 u ){ vec4 p = uInv * vec4( u * 2. - 1., texture2D( tD, u ).x * 2. - 1., 1. ); return p.xyz / p.w; }
    float ign( vec2 p ){ return fract( 52.9829189 * fract( dot( p, vec2( .06711056, .00583715 ) ) ) ); }\n`;
  function post(R) {
    const scene = new T.Scene(), cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const quad = new T.Mesh(geo); quad.frustumCulled = false; scene.add(quad);
    const V = (x = 0, y = 0) => ({ value: new T.Vector2(x, y) }), n = v => ({ value: v }), mat = (uniforms, fragmentShader, defines = {}) => new T.ShaderMaterial({ uniforms, vertexShader: VS, fragmentShader, defines, depthTest: false, depthWrite: false, toneMapped: false });
    const D = { tD: n(null), uInv: n(new T.Matrix4()) };
    const ao = mat({ ...D, uAsp: n(1), uF: n(1) }, REL + `uniform float uAsp, uF; void main(){ float d = texture2D( tD, uv0 ).x; vec3 p = rel( uv0 ); float L = length( p ); if( d >= .999999 || L > 130. ){ gl_FragColor = vec4( 1. ); return; }
      vec3 nr = normalize( cross( dFdx( p ), dFdy( p ) ) ); float a = ign( gl_FragCoord.xy ) * 6.2831853, occ = 0., RAD = 1.1 + L * .02, sr = clamp( RAD * uF / L, .006, .16 );
      for( int i = 0; i < NS; i++ ){ float q = ( float( i ) + .5 ) / float( NS ), t = float( i ) * 2.399963 + a; vec3 v = rel( uv0 + vec2( cos( t ) / uAsp, sin( t ) ) * sr * sqrt( q ) ) - p; float l = length( v ) + 1e-4; occ += max( 0., dot( nr, v / l ) - .1 ) * max( 0., 1. - l / ( RAD * 1.6 ) ); }
      gl_FragColor = vec4( vec3( pow( clamp( 1. - occ * 2.7 / float( NS ), 0., 1. ), 1.25 ) ), 1. ); }`, { NS: 10 });
    const vol = mat({ ...D, tSh: n(null), uShM: n(new T.Matrix4()), uShOn: n(0), tNoise: G.tNoise, uCam: n(new T.Vector3()), uY: n(0), uDen: n(0), uAmb: n(new T.Color()), uSun: n(new T.Color()), uSunD: n(new T.Vector3()), uLP: n(new T.Vector3()), uLD: n(new T.Vector3()), uLC: n(new T.Color()), uT: G.uT }, REL + `
      #include <packing>
      uniform sampler2D tSh, tNoise; uniform mat4 uShM; uniform float uShOn, uY, uDen, uT; uniform vec3 uCam, uAmb, uSun, uSunD, uLP, uLD, uLC;
      void main(){ vec3 p = rel( uv0 ); float L = length( p ); vec3 dir = p / L; L = min( L, 170. ); float jit = ign( gl_FragCoord.xy ), T = 1., prev = 0.; vec3 S = vec3( 0. );
        float mu = dot( dir, uSunD ), ph = .12 + .9 * ( 1. - .5476 ) / pow( 1. + .5476 - 1.48 * mu, 1.5 ) * .22;
        for( int i = 0; i < NS; i++ ){ float q = ( float( i ) + jit ) / float( NS ), t = L * q * sqrt( q ), dt = t - prev; prev = t; vec3 x = dir * t, w = x + uCam; float h = max( x.y + uY, 0. );
          float nz = texture2D( tNoise, w.xz / 60. + vec2( uT * .006, uT * .003 ) ).r * .65 + texture2D( tNoise, vec2( w.x + w.z, w.y * 1.7 ) / 30. + uT * .004 ).g * .35;
          float den = uDen * ( .25 + 1.9 * smoothstep( .3, .72, nz ) ) * exp( - h * .05 ), lit = 1.;
          if( uShOn > .5 ){ vec4 s = uShM * vec4( x, 1. ); if( all( greaterThan( s.xy, vec2( 0. ) ) ) && all( lessThan( s.xy, vec2( 1. ) ) ) ) lit = step( s.z - .002, unpackRGBAToDepth( texture2D( tSh, s.xy ) ) ); }
          vec3 l = x - uLP; float ll = length( l ) + .001, cone = smoothstep( .88, .985, dot( l / ll, uLD ) );
          vec3 sc = uAmb + uSun * ph * lit + uLC * cone / ( 1. + ll * ll * .012 ); float e = exp( - den * dt ); S += T * sc * ( 1. - e ); T *= e; }
        gl_FragColor = vec4( S, T ); }`, { NS: 18 });
    // Blur dwihala ikut kedalaman: melembutkan AO dan volumetrik tanpa melimpah merentas tepi objek.
    const blur = mat({ ...D, tI: n(null), uS: V() }, REL + `uniform sampler2D tI; uniform vec2 uS; void main(){ float c = length( rel( uv0 ) ), W = 0.; vec4 s = vec4( 0. ); for( int i = -3; i <= 3; i++ ){ float f = float( i ); vec2 u = uv0 + uS * f; float w = exp( - f * f * .16 ) * exp( - abs( length( rel( u ) ) - c ) / ( .25 + c * .04 ) ); s += texture2D( tI, u ) * w; W += w; } gl_FragColor = s / W; }`);
    const comp = mat({ tC: n(null), tAO: n(null), tV: n(null), uAO: n(1), uV: n(1), tD: D.tD }, `varying vec2 uv0; uniform sampler2D tC, tAO, tV, tD; uniform float uAO, uV; void main(){ vec3 c = max( texture2D( tC, uv0 ).rgb, 0. ); float l = dot( c, vec3( .2126, .7152, .0722 ) ); c *= mix( 1., mix( texture2D( tAO, uv0 ).r, 1., smoothstep( .9, 2.4, l ) ), uAO ); if( uV > .5 ){ vec4 v = texture2D( tV, uv0 ); c = c * v.a + v.rgb; } gl_FragColor = vec4( min( c, 60. ), 1. ); }`);
    const down = mat({ tI: n(null), uS: V() }, `varying vec2 uv0; uniform sampler2D tI; uniform vec2 uS; vec4 k( vec2 o ){ vec4 c = texture2D( tI, uv0 + o * uS ); return vec4( c.rgb, 1. ) / ( 1. + max( c.r, max( c.g, c.b ) ) * .12 ); } void main(){ vec4 c = k( vec2( -1., -1. ) ) + k( vec2( 1., -1. ) ) + k( vec2( -1., 1. ) ) + k( vec2( 1., 1. ) ) + k( vec2( 0. ) ) * 2.; gl_FragColor = vec4( c.rgb / c.a, 1. ); }`);
    const up = mat({ tI: n(null), tB: n(null), uS: V() }, `varying vec2 uv0; uniform sampler2D tI, tB; uniform vec2 uS; void main(){ vec3 c = vec3( 0. ); for( int x = -1; x <= 1; x++ ) for( int y = -1; y <= 1; y++ ) c += texture2D( tB, uv0 + vec2( x, y ) * uS ).rgb * ( x == 0 ? 2. : 1. ) * ( y == 0 ? 2. : 1. ); gl_FragColor = vec4( texture2D( tI, uv0 ).rgb * .42 + c / 16. * .58, 1. ); }`);
    const fin = mat({ ...D, tC: n(null), tB: n(null), tM: n(null), uPrev: n(new T.Matrix4()), uCar: n(new T.Matrix4()), uExt: n(new T.Vector3(1, 1, 2)), uSh: n(0), uExp: n(1), uFog: n(0), uSat: n(1), uCon: n(1), uLo: n(new T.Vector3()), uHi: n(new T.Vector3(1, 1, 1)), uT: G.uT, uAsp: n(1), uBl: n(1) }, REL + `
      uniform sampler2D tC, tB, tM; uniform mat4 uPrev, uCar; uniform vec3 uExt, uLo, uHi; uniform float uSh, uExp, uFog, uSat, uCon, uT, uAsp, uBl;
      bool car( vec3 p ){ vec3 q = abs( ( uCar * vec4( p, 1. ) ).xyz ); return all( lessThan( q, uExt ) ); }
      vec3 fit( vec3 v ){ v = mat3( .59719, .076, .0284, .35458, .90834, .13383, .04823, .01566, .83777 ) * v; vec3 a = v * ( v + .0245786 ) - .000090537, b = v * ( .983729 * v + .432951 ) + .238081; return clamp( mat3( 1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602 ) * ( a / b ), 0., 1. ); }
      void main(){ vec3 p = rel( uv0 ); vec3 c = texture2D( tC, uv0 ).rgb; float L = length( p ), j = ign( gl_FragCoord.xy );
        if( uSh > 0. && !car( p ) ){ vec4 q = uPrev * vec4( p, 1. ); vec2 v = ( uv0 - ( q.xy / q.w * .5 + .5 ) ) * uSh; float m = length( v ); v *= min( 1., .045 / max( m, 1e-5 ) ); if( m > .0008 ){ float W = 1.; for( int i = 0; i < NB; i++ ){ vec2 u = uv0 + v * ( ( float( i ) + j ) / float( NB ) - .5 ); if( car( rel( u ) ) ) continue; c += texture2D( tC, u ).rgb; W += 1.; } c /= W; } }
        float fb = uFog * smoothstep( 14., 90., L ); c = mix( c, texture2D( tM, uv0 ).rgb, fb * .85 );
        vec3 b = texture2D( tB, uv0 ).rgb; c = mix( c, b, .05 * uBl ) + max( b - .85, 0. ) * .4 * uBl;
        vec2 e = ( uv0 - .5 ) * vec2( mix( 1., uAsp, .4 ), 1. ); c *= 1. - dot( e, e ) * .55; c = fit( c * uExp / .6 );
        float l = dot( c, vec3( .2126, .7152, .0722 ) ); c = mix( vec3( l ), c, uSat ); c = mix( c, c * uHi, smoothstep( .2, .9, l ) ) + uLo * ( 1. - smoothstep( 0., .45, l ) );
        c = clamp( c, 0., 1. ); c = mix( c * 12.92, 1.055 * pow( c, vec3( 1. / 2.4 ) ) - .055, step( .0031308, c ) ); c = mix( c, c * c * ( 3. - 2. * c ), ( uCon - 1. ) * 2.5 ); c += ( fract( sin( dot( gl_FragCoord.xy, vec2( 12.9898, 78.233 ) ) + uT * 7. ) * 43758.5453 ) - .5 ) * .018; gl_FragColor = vec4( c, 1. ); }`, { NB: 8 });
    let rt = null, w = 0, h = 0, tier = null, cut = true; const prevVP = new T.Matrix4(), VP = new T.Matrix4(), tr = new T.Matrix4(), rot = new T.Matrix4(), one = texture(new Uint8Array([255, 255, 255, 255]), 1);
    const half = (a, b, type = T.HalfFloatType) => new T.WebGLRenderTarget(Math.max(1, a | 0), Math.max(1, b | 0), { type, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter });
    function free() { if (rt) { [rt.main, rt.comp, rt.ao, rt.ao2, rt.vol, rt.vol2, ...rt.d, ...rt.u].forEach(t => t?.dispose()); rt.main.depthTexture.dispose(); rt = null; } }
    function size(W, H, q) {
      free(); w = Math.max(2, W | 0); h = Math.max(2, H | 0); tier = q; const depthTexture = new T.DepthTexture(w, h, T.UnsignedIntType); const main = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, samples: q.msaa, depthTexture, minFilter: T.LinearFilter, magFilter: T.LinearFilter });
      const a = [w * .5, h * .5], v = [w * q.volRes, h * q.volRes]; rt = { main, comp: half(w, h), ao: half(...a, T.UnsignedByteType), ao2: half(...a, T.UnsignedByteType), vol: half(...v), vol2: half(...v), d: [], u: [] };
      for (let i = 1; i <= 6; i++) { rt.d.push(half(w >> i, h >> i)); if (i < 6) rt.u.push(half(w >> i, h >> i)); }
      ao.defines.NS = q.aoN; vol.defines.NS = q.volN; fin.defines.NB = q.mbN; ao.needsUpdate = vol.needsUpdate = fin.needsUpdate = true; cut = true;
    }
    const run = (m, target) => { quad.material = m; R.setRenderTarget(target); R.render(scene, cam); };
    /* f: keadaan bingkai semasa daripada dunia */
    function render(world, camera, f) {
      R.setRenderTarget(rt.main); R.clear(); R.render(world, camera); const auto = R.shadowMap.autoUpdate; R.shadowMap.autoUpdate = false;
      camera.updateMatrixWorld(); const C = camera.position; rot.copy(camera.matrixWorldInverse).setPosition(0, 0, 0); D.tD.value = rt.main.depthTexture; VP.multiplyMatrices(camera.projectionMatrix, rot); D.uInv.value.copy(VP).invert();
      const F = camera.projectionMatrix.elements[5] * .5, asp = w / h;
      if (tier.ao) { ao.uniforms.uAsp.value = asp; ao.uniforms.uF.value = F; run(ao, rt.ao); blur.uniforms.tI.value = rt.ao.texture; blur.uniforms.uS.value.set(2 / w, 0); run(blur, rt.ao2); blur.uniforms.tI.value = rt.ao2.texture; blur.uniforms.uS.value.set(0, 2 / h); run(blur, rt.ao); }
      if (tier.vol) { const u = vol.uniforms, s = f.sun.shadow; u.uShOn.value = s.map && f.day > .05 ? 1 : 0; u.tSh.value = s.map ? s.map.texture : one; u.uShM.value.copy(s.matrix).multiply(tr.makeTranslation(C.x, C.y, C.z)); u.uCam.value.copy(C).sub(G.uO.value); u.uY.value = C.y - f.ground; u.uDen.value = f.density; u.uAmb.value.copy(f.amb); u.uSun.value.copy(f.sunC); u.uSunD.value.copy(f.sunD); u.uLP.value.copy(f.lamp.position).sub(C); u.uLD.value.copy(f.lamp.target.position).sub(f.lamp.position).normalize(); u.uLC.value.setRGB(1, .9, .68).multiplyScalar(f.lamp.intensity * .55);
        run(vol, rt.vol); const k = 1 + f.fog * 1.2, vw = rt.vol.width, vh = rt.vol.height; for (let i = 0; i < tier.volBlur; i++) { blur.uniforms.tI.value = rt.vol.texture; blur.uniforms.uS.value.set(k * (i + 1) / vw, 0); run(blur, rt.vol2); blur.uniforms.tI.value = rt.vol2.texture; blur.uniforms.uS.value.set(0, k * (i + 1) / vh); run(blur, rt.vol); } }
      const c = comp.uniforms; c.tC.value = rt.main.texture; c.tAO.value = tier.ao ? rt.ao.texture : one; c.uAO.value = tier.ao ? .9 : 0; c.tV.value = rt.vol.texture; c.uV.value = tier.vol ? 1 : 0; run(comp, rt.comp);
      let src = rt.comp; for (const d of rt.d) { down.uniforms.tI.value = src.texture; down.uniforms.uS.value.set(1 / src.width, 1 / src.height); run(down, d); src = d; }
      for (let i = 4; i >= 0; i--) { up.uniforms.tI.value = rt.d[i].texture; up.uniforms.tB.value = src.texture; up.uniforms.uS.value.set(1 / src.width, 1 / src.height); run(up, rt.u[i]); src = rt.u[i]; }
      const u = fin.uniforms; u.tC.value = rt.comp.texture; u.tB.value = rt.u[0].texture; u.tM.value = rt.u[1].texture; u.uPrev.value.copy(prevVP).multiply(tr.makeTranslation(C.x, C.y, C.z)); u.uSh.value = cut || !tier.mb || !f.motion ? 0 : .55 * Math.min(1.5, (1 / 60) / Math.max(f.dt, .004)); u.uCar.value.copy(f.car.matrixWorld).invert().multiply(tr.makeTranslation(C.x, C.y, C.z)); u.uExt.value.set(f.car.userData.wid / 2 + .35, 4.2, f.car.userData.len / 2 + .35);
      u.uExp.value = f.exposure; u.uFog.value = f.fog; u.uSat.value = f.grade.sat; u.uCon.value = f.grade.con; u.uLo.value.copy(f.grade.lo); u.uHi.value.copy(f.grade.hi); u.uAsp.value = asp; run(fin, null);
      prevVP.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); cut = false; R.shadowMap.autoUpdate = auto;
    }
    return { size, render, free, warm() { for (const m of [tier.ao && ao, tier.vol && vol, blur, comp, down, up, fin]) if (m) { quad.material = m; R.setRenderTarget(m === fin ? null : rt.comp); R.compile(scene, cam); } R.setRenderTarget(null); }, cut() { cut = true; }, get rt() { return rt; } };
  }

  /* ---------- Pantulan satah ---------- */
  function mirror(R) {
    const cam = new T.PerspectiveCamera(), black = texture(new Uint8Array([0, 0, 0, 255]), 1), v = new T.Vector3(), look = new T.Vector3(), tgt = new T.Vector3(), rot = new T.Matrix4(), plane = new T.Plane(), cp = new T.Vector4(), q = new T.Vector4(), tr = new T.Matrix4(); let rt = null; G.tRefl.value = black;
    const refl = (a, n) => a.addScaledVector(n, -2 * a.dot(n));
    return {
      size(w, h) { rt?.dispose(); rt = new T.WebGLRenderTarget(Math.max(2, w | 0), Math.max(2, h | 0), { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter }); },
      render(scene, main, p, n, sky, hide) {
        main.updateMatrixWorld(); rot.extractRotation(main.matrixWorld); v.copy(main.position).sub(p); refl(v, n); cam.position.copy(v).add(p); look.set(0, 0, -1).applyMatrix4(rot); tgt.copy(main.position).add(look).sub(p); refl(tgt, n); tgt.add(p); cam.up.set(0, 1, 0).applyMatrix4(rot); refl(cam.up, n); cam.lookAt(tgt); cam.far = main.far; cam.updateMatrixWorld(); cam.projectionMatrix.copy(main.projectionMatrix); cam.projectionMatrixInverse.copy(main.projectionMatrixInverse);
        const O = G.uO.value; G.uReflM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse).multiply(tr.makeTranslation(O.x, O.y, O.z)); G.uPlane.value.set(n.x, n.y, n.z, -(n.x * (p.x - O.x) + n.y * (p.y - O.y) + n.z * (p.z - O.z)));
        plane.setFromNormalAndCoplanarPoint(n, p).applyMatrix4(cam.matrixWorldInverse); cp.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant - .03); const e = cam.projectionMatrix.elements; q.set((Math.sign(cp.x) + e[8]) / e[0], (Math.sign(cp.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); cp.multiplyScalar(2 / cp.dot(q)); e[2] = cp.x; e[6] = cp.y; e[10] = cp.z + 1; e[14] = cp.w;
        const old = R.shadowMap.autoUpdate, sp = sky.position.clone(); R.shadowMap.autoUpdate = false; G.tRefl.value = black; sky.position.copy(cam.position); hide.forEach(o => { o.userData.was = o.visible; o.visible = false; }); R.setRenderTarget(rt); R.clear(); R.render(scene, cam); R.setRenderTarget(null); hide.forEach(o => { o.visible = o.userData.was; }); sky.position.copy(sp); G.tRefl.value = rt.texture; R.shadowMap.autoUpdate = old;
      },
      off() { G.tRefl.value = black; }
    };
  }
  root.FX = { G, prepare, pause, textures, leafCard, softShadows, pbr, particles, post, mirror };
})(window);
