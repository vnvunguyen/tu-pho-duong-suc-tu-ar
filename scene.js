/* Dựng hình: đường sức (dải màu có mũi tên, luôn rõ trên nền camera), mạt sắt, nam châm, dây dẫn, bàn tay che khuất. */
(function () {
  const V3 = THREE.Vector3, UP = new V3(0, 1, 0), RED = 0xd3222a, BLUE = 0x1f5fcf, COPPER = 0xe08a3c, LINE = 0xffd43b, CUR = 0x35e0ff;
  const time = { value: 0 }, aspect = { value: 1 }, flow = { value: 1 };

  /* ---------- Đường sức ---------- */
  function ribbonMat(color, width) {
    return new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uT: time, uA: aspect, uF: flow, uW: { value: width }, uC: { value: new THREE.Color(color) }, uU: { value: 1 } },
      vertexShader: `attribute vec3 prev,next;attribute vec3 info;uniform float uA,uW;varying float vE,vS,vI,vF;
        void main(){mat4 m=projectionMatrix*modelViewMatrix;vec4 c=m*vec4(position,1.),a=m*vec4(prev,1.),b=m*vec4(next,1.);
        vec2 k=vec2(uA,1.),d=(b.xy/max(b.w,1e-3)-a.xy/max(a.w,1e-3))*k;float n=length(d);d=n>1e-6?d/n:vec2(1.,0.);
        c.xy+=vec2(-d.y,d.x)/k*info.x*uW*c.w;gl_Position=c;vE=info.x;vS=info.y;vI=mod(info.z,2.);vF=info.z>=2.?0.:1.;}`,
      fragmentShader: `precision highp float;uniform float uT,uF,uU;uniform vec3 uC;varying float vE,vS,vI,vF;
        void main(){float s=vS/uU;if(vI>.5&&fract(s*2.2)>.6)discard;
        float p=smoothstep(.55,1.,fract(s*.5-uT*.45))*uF;float e=smoothstep(.5,.72,abs(vE));
        vec3 c=mix(mix(uC,vec3(1.),p*.75),vec3(.05,.08,.11),e);float a=(vI>.5?.75:1.)*(1.-.45*e)*smoothstep(0.,.9,vF);gl_FragColor=vec4(c,a);
        #include <colorspace_fragment>
        }`
    });
  }
  // Làm mượt: chia nhỏ các đoạn cong bên ngoài nam châm (Catmull-Rom), giữ nguyên chỗ gãy ở mặt nam châm
  function smooth(l) {
    const p = l.pts, n = p.length, I = l.inside || [], out = [], ins = []; if (n < 4) return l;
    const g = i => l.closed ? p[(i + n) % n] : p[Math.max(0, Math.min(n - 1, i))], on = i => !!I[l.closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))];
    for (let i = 0; i < n; i++) {
      out.push(p[i]); ins.push(on(i)); if (!l.closed && i === n - 1) break; const a = g(i - 1), b = p[i], c = g(i + 1), d = g(i + 2); if (on(i) || on(i + 1) || on(i - 1) || on(i + 2)) continue;
      const u = [0, 1, 2].map(k => c[k] - a[k]), v = [0, 1, 2].map(k => d[k] - b[k]), co = (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / (Math.hypot(...u) * Math.hypot(...v) || 1), m = Math.min(5, Math.ceil(Math.acos(Math.max(-1, Math.min(1, co))) / .09));
      for (let j = 1; j < m; j++) { const t = j / m, t2 = t * t, t3 = t2 * t; out.push([0, 1, 2].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t3))); ins.push(false); }
    }
    return { ...l, pts: out, inside: ins };
  }
  // lines: [{pts, closed, inside}], unit: cỡ mũi tên, gap: khoảng cách mũi tên
  function fieldLines(lines, { unit = .13, color = LINE, width = .0075, gap = 3 } = {}) {
    const g = new THREE.Group(), P = [], A = [], B = [], I = [], X = [], cones = []; let n = 0;
    for (const l0 of lines) {
      const l = smooth(l0), p = l.closed ? l.pts.concat([l.pts[0]]) : l.pts, N = p.length, S = [0]; for (let i = 1; i < N; i++) S.push(S[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1], p[i][2] - p[i - 1][2]));
      const ins = i => l.inside && l.inside[i % l.pts.length] ? 1 : 0;
      for (let i = 0; i < N; i++) {
        const a = i ? p[i - 1] : l.closed ? p[N - 2] : p[0], b = i < N - 1 ? p[i + 1] : l.closed ? p[1] : p[N - 1], end = !l.closed && (i === 0 || i === N - 1) ? 2 : 0;
        for (const s of [-1, 1]) { P.push(...p[i]); A.push(...a); B.push(...b); I.push(s, S[i], ins(i) + end); }
        if (i) { X.push(n - 2, n - 1, n, n, n - 1, n + 1); } n += 2;
      }
      const T = S[N - 1], cnt = Math.max(1, Math.min(14, Math.round(T / gap)));
      for (let k = 0; k < cnt; k++) {
        let t = T * (k + .5) / cnt, i = 1; while (i < N - 1 && S[i] < t) i++;
        if (ins(i) || ins(i - 1)) continue; const f = (t - S[i - 1]) / (S[i] - S[i - 1] || 1), q = p[i - 1], r = p[i];
        cones.push([new V3(...q).lerp(new V3(...r), f), new V3(r[0] - q[0], r[1] - q[1], r[2] - q[2]).normalize()]);
      }
    }
    if (!n) return g;
    const geo = new THREE.BufferGeometry(), at = (k, a) => geo.setAttribute(k, new THREE.Float32BufferAttribute(a, 3)); at('position', P); at('prev', A); at('next', B); at('info', I); geo.setIndex(X);
    const mat = ribbonMat(color, width); mat.uniforms.uU.value = unit * 6; const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = 4; g.add(m);
    if (cones.length) {
      const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), put = (mesh, k) => cones.forEach(([p, d], i) => mesh.setMatrixAt(i, M.compose(p, Q.setFromUnitVectors(UP, d), new V3(k, k, k))));
      const cg = new THREE.ConeGeometry(unit, unit * 2.5, 12), c = new THREE.InstancedMesh(cg, new THREE.MeshBasicMaterial({ color }), cones.length); put(c, 1); c.frustumCulled = false; c.renderOrder = 5;
      const o = new THREE.InstancedMesh(cg, new THREE.MeshBasicMaterial({ color: 0x0d151c, side: THREE.BackSide }), cones.length); put(o, 1.2); o.frustumCulled = false; o.renderOrder = 5; g.add(o, c);
    }
    return g;
  }

  /* ---------- Từ phổ: mạt sắt nối thành chuỗi theo chiều của B trong mặt tấm nhựa ---------- */
  // at(u, v) → [bu, bv]; pos(u, v) → [x, y, z]; skip(u, v): chỗ không có mạt sắt
  function filings({ at, pos, skip, U, V, unit, ref, n = 2600, plate = .9, animate = true }) {
    const g = new THREE.Group(), P = [], R = [], D = [], X = [], C = []; let k = 0; const st = unit * .36, wd = unit * .034;
    const seg = (a, b, dly, sh) => {
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6, dx = (b[0] - a[0]) / l, dy = (b[1] - a[1]) / l, t = Math.random() * 6.28, rx = Math.cos(t), ry = Math.sin(t), ox = (Math.random() - .5) * unit * 1.6, oy = (Math.random() - .5) * unit * 1.6, w = wd * (.6 + Math.random() * .7);
      for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(...pos(mx + i * l * .56 * dx - j * w * dy, my + i * l * .56 * dy + j * w * dx)); R.push(...pos(mx + ox + i * l * .5 * rx - j * w * ry, my + oy + i * l * .5 * ry + j * w * rx)); D.push(dly); C.push(sh); }
      X.push(k, k + 1, k + 2, k, k + 2, k + 3); k += 4;
    };
    for (let i = 0, tries = 0; i < n && tries < n * 4; tries++) {
      const u0 = (Math.random() * 2 - 1) * U, v0 = (Math.random() * 2 - 1) * V; if (skip && skip(u0, v0)) continue;
      const b0 = at(u0, v0), s0 = Math.min(1, Math.pow(Math.hypot(b0[0], b0[1]) / ref, .45)); if (Math.random() > .16 + s0 * .9) continue; i++;
      const len = 2 + Math.round((2 + 8 * s0) * Math.random()), dly = Math.random() * .6, sh = Math.random();
      let u = u0, v = v0, d0 = Math.random() < .5 ? 1 : -1;
      for (let j = 0; j < len; j++) { const b = at(u, v), m = Math.hypot(b[0], b[1]) || 1, w = (Math.random() - .5) * .22, c = Math.cos(w), s = Math.sin(w), du = d0 * (b[0] * c - b[1] * s) / m * st, dv = d0 * (b[0] * s + b[1] * c) / m * st, u1 = u + du, v1 = v + dv; if (Math.abs(u1) > U || Math.abs(v1) > V || (skip && skip(u1, v1))) break; seg([u, v], [u1, v1], dly, sh); u = u1; v = v1; }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('rnd', new THREE.Float32BufferAttribute(R, 3)); geo.setAttribute('dly', new THREE.Float32BufferAttribute(D, 1)); geo.setAttribute('sh', new THREE.Float32BufferAttribute(C, 1)); geo.setIndex(X);
    const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: { uK: { value: animate ? 0 : 1 } }, vertexShader: `attribute vec3 rnd;attribute float dly,sh;uniform float uK;varying float vS;void main(){float k=smoothstep(dly,dly+.4,uK);vS=sh;gl_Position=projectionMatrix*modelViewMatrix*vec4(mix(rnd,position,k),1.);}`, fragmentShader: `varying float vS;void main(){gl_FragColor=vec4(mix(vec3(.07,.08,.1),vec3(.33,.35,.38),vS*vS),1.);}` });
    const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = 2; g.add(m);
    if (plate) { const c = [[-U, -V], [U, -V], [U, V], [-U, V]].map(q => pos(...q)), pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(c.flat(), 3)); pg.setIndex([0, 1, 2, 0, 2, 3]); const pm = new THREE.Mesh(pg, new THREE.MeshBasicMaterial({ color: 0xf3f1ea, transparent: true, opacity: plate, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 })); pm.renderOrder = 1; g.add(pm); }
    g.userData.k = mat.uniforms.uK; return g;
  }

  /* ---------- Vật thật ---------- */
  function letter(ch, s) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.font = '700 104px "Be Vietnam Pro",Arial,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(ch, 64, 70);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); m.renderOrder = 3; return m;
  }
  const mat = (color, o = 1) => new THREE.MeshStandardMaterial({ color, roughness: .42, metalness: .12, transparent: o < 1, opacity: o, depthWrite: o >= 1 });
  function magnet(m, opacity) {
    const g = new THREE.Group(), N = m.p > 0, red = mat(RED, opacity), blue = mat(BLUE, opacity);
    if (m.type === 'bar') {
      for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(m.L / 2, m.T, m.W), (s > 0) === N ? red : blue); b.position.x = s * m.L / 4; g.add(b); const t = letter((s > 0) === N ? 'N' : 'S', m.W * .8); t.position.set(s * m.L * .4, m.T / 2 + .01, 0); g.add(t); }
    } else for (const s of [-1, 1]) {                          // s = -1: chân phía z âm
      const r = m.R - m.W / 2, q = m.R + m.W / 2, sh = new THREE.Shape(); sh.moveTo(m.L, s * r); sh.lineTo(0, s * r); sh.absarc(0, 0, r, s * Math.PI / 2, Math.PI * s, s < 0); sh.lineTo(-q, 0); sh.absarc(0, 0, q, Math.PI * s, s * Math.PI / 2, s > 0); sh.lineTo(m.L, s * q); sh.closePath();
      const e = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: m.T, bevelEnabled: false, curveSegments: 24 }).rotateX(Math.PI / 2).translate(0, m.T / 2, 0), (s < 0) === N ? red : blue); e.material.side = THREE.DoubleSide; g.add(e);
      const t = letter((s < 0) === N ? 'N' : 'S', m.W * .8); t.position.set(m.L - m.W * .6, m.T / 2 + .01, s * m.R); g.add(t);
    }
    g.position.set(m.x, 0, m.z); g.rotation.y = m.a; return g;
  }
  // Dây dẫn; trả về nhóm có hàm chạy các mũi tên dòng điện
  function conductor(c, I, { thick = .09, arrows = true } = {}) {
    const g = new THREE.Group(), cu = new THREE.MeshStandardMaterial({ color: COPPER, roughness: .35, metalness: .45 }); let at, turns = 1, n;
    const ring = (t, y) => new V3(c.R * Math.sin(t), y, c.R * Math.cos(t));
    if (c.type === 'wire') { g.add(new THREE.Mesh(new THREE.CylinderGeometry(thick, thick, c.H, 20), cu)); at = u => new V3(0, (u - .5) * c.H, 0); n = 7; }
    else if (c.type === 'loop') { g.add(new THREE.Mesh(new THREE.TorusGeometry(c.R, thick, 14, 72).rotateX(Math.PI / 2), cu)); at = u => ring(2 * Math.PI * u, 0); n = 8; }
    else {
      turns = c.N; at = u => ring(2 * Math.PI * u * c.N, (u - .5) * c.H); n = Math.min(60, c.N * 3);
      const K = new THREE.Curve(); K.getPoint = u => at(u); g.add(new THREE.Mesh(new THREE.TubeGeometry(K, c.N * 36, thick, 9), cu));
      for (const u of [0, 1]) { const p = at(u), e = new THREE.Mesh(new THREE.CylinderGeometry(thick, thick, c.R * .9, 10), cu); e.position.copy(p); e.position.z += c.R * .45; e.rotation.x = Math.PI / 2; g.add(e); }
    }
    if (arrows) {
      const k = thick * 2, geo = new THREE.ConeGeometry(k, k * 2.6, 12), a = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: CUR }), n); a.frustumCulled = false; a.renderOrder = 5; g.add(a);
      const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), one = new V3(1, 1, 1), sg = Math.sign(I) || 1;
      g.userData.run = t => { for (let i = 0; i < n; i++) { let u = ((i + sg * t * (c.type === 'loop' ? .5 : .55)) / n) % 1; if (u < 0) u++; const p = at(u), d = at(Math.min(1, u + .002)).sub(at(Math.max(0, u - .002))).multiplyScalar(sg).normalize(); a.setMatrixAt(i, M.compose(p, Q.setFromUnitVectors(UP, d), one)); } a.instanceMatrix.needsUpdate = true; };
      g.userData.run(0);
    }
    return g;
  }
  // Mũi tên to dọc trục và mũi tên vòng quanh trục, dùng cho quy tắc nắm tay phải
  function axisArrow(len, r, color) { const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color }), s = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 14), m), h = new THREE.Mesh(new THREE.ConeGeometry(r * 2.6, r * 6, 18), m); s.position.y = len / 2; h.position.y = len + r * 3; g.add(s, h); g.children.forEach(x => x.renderOrder = 6); return g; }
  function curlArrow(R, r, color) {
    const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color }), K = new THREE.Curve(), T = 1.45 * Math.PI, t0 = -.75 * Math.PI; K.getPoint = u => new V3(R * Math.sin(t0 + u * T), 0, R * Math.cos(t0 + u * T));
    g.add(new THREE.Mesh(new THREE.TubeGeometry(K, 60, r, 10), m)); const h = new THREE.Mesh(new THREE.ConeGeometry(r * 2.6, r * 6, 18), m), e = t0 + T; h.position.copy(K.getPoint(1)); h.quaternion.setFromUnitVectors(UP, new V3(Math.cos(e), 0, -Math.sin(e))); g.add(h); g.children.forEach(x => x.renderOrder = 6); return g;
  }

  // Kim nam châm: bán kính 1, kim nằm dọc +x (cực N đỏ), xoay tự do quanh tâm
  function compass() {
    const g = new THREE.Group(), n = new THREE.Group(), B = (geo, color, o = 1, k = 8) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide })); m.renderOrder = k; m.frustumCulled = false; return m; };
    g.add(B(new THREE.CircleGeometry(.95, 48).rotateX(-Math.PI / 2).translate(0, -.12, 0), 0xffffff, .8, 7), B(new THREE.RingGeometry(.95, 1.08, 48).rotateX(-Math.PI / 2).translate(0, -.12, 0), 0x15233a), n);
    for (const s of [1, -1]) {                                 // nửa kim: hai mặt sáng tối để thấy khối
      const tip = [s * .92, 0, 0], L = [0, 0, .28], Rr = [0, 0, -.28], U = [0, .12, 0], D = [0, -.12, 0], f = (a, b) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([...tip, ...a, ...b], 3)); return q; };
      const c = s > 0 ? [0xe32b33, 0xa3161d] : [0x2f74ea, 0x17489f];
      const lo = [f(L, D), f(Rr, D)], hi = [f(L, U), f(Rr, U)]; lo.forEach((q, i) => n.add(B(q, c[i], 1, 9))); hi.forEach((q, i) => n.add(B(q, c[i], 1, 10)));
    }
    n.add(B(new THREE.SphereGeometry(.09, 14, 10), 0xf4d58a, 1, 11)); g.userData.needle = n; return g;
  }

  // Bàn tay "vô hình" chỉ ghi độ sâu: phần dây nằm trong nắm tay bị ảnh thật che đúng như ngoài đời
  const BONES = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17], [0, 9], [0, 13]];
  function handMask() {
    const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ colorWrite: false }), s = Array.from({ length: 21 }, () => new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), m)), b = BONES.map(() => new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 12), m)); g.add(...s, ...b); g.children.forEach(x => { x.renderOrder = -5; x.frustumCulled = false; });
    const d = new V3(); g.userData.set = (P, w) => { s.forEach((x, i) => { x.position.copy(P[i]); x.scale.setScalar(w * (i === 0 || i === 5 || i === 9 || i === 13 || i === 17 ? .25 : i < 5 ? .17 : .15)); }); b.forEach((x, i) => { const [p, q] = BONES[i]; d.subVectors(P[q], P[p]); const l = d.length() || 1e-6; x.position.copy(P[p]).addScaledVector(d, .5); x.scale.set(w * (p === 0 && q ? .24 : .15), l, w * (p === 0 && q ? .24 : .15)); x.quaternion.setFromUnitVectors(UP, d.divideScalar(l)); }); };
    return g;
  }
  function free(o) { if (!o) return; if (o.parent) o.parent.remove(o); o.traverse(x => { if (x.geometry) x.geometry.dispose(); if (x.material) { if (x.material.map) x.material.map.dispose(); x.material.dispose(); } }); }
  window.Draw = { fieldLines, filings, magnet, conductor, axisArrow, curlArrow, handMask, compass, free, time, aspect, flow, LINE, CUR };
})();
