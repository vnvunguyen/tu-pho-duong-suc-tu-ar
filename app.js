(function () {
  const $ = id => document.getElementById(id), V3 = THREE.Vector3, K = ARKit, C = K.cam, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), vi = (x, d = 3) => x.toLocaleString('vi-VN', { maximumSignificantDigits: d });
  const KINDS = { bar: 'Nam châm thẳng', U: 'Nam châm chữ\u00a0U', pair: 'Hai nam châm', wire: 'Dây dẫn thẳng', loop: 'Vòng dây tròn', coil: 'Ống dây' }, isMag = k => ['bar', 'U', 'pair'].includes(k);
  const S = { src: 'bar', mode: '3d', dim: 3, lines: false, fil: false, dens: 3, see: true, I: 5, N: 10, p: 1, tilt: 0, task: 'follow', tab: 'set', comp: false, compY: 0, same: true, gap: 1.52 };

  /* ---------- Khung vẽ ---------- */
  const view = $('view'), R = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: true, alpha: true }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(42, 1, .05, 200), light = new THREE.DirectionalLight(0xffffff, 2.2);
  R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.xr.enabled = true; scene.add(new THREE.HemisphereLight(0xffffff, 0x8797ad, 2), light); K.init($('cam'));
  const orb = { yaw: .5, pitch: .62, dist: 19 }, model = new THREE.Group(), holder = new THREE.Group(), table = new THREE.Group(), rig = new THREE.Group(), mask = Draw.handMask();
  holder.add(model); scene.add(holder, table, rig, mask); mask.visible = false;
  let W = 1, H = 1, dirty = true, tags = [], runs = [], filK = null, size = 1, prevT = 0;
  const resize = () => { W = view.clientWidth || 1; H = view.clientHeight || 1; if (!R.xr.isPresenting) R.setSize(W, H, false); Draw.aspect.value = W / H; };
  new ResizeObserver(resize).observe(view); resize();
  const clear = g => { while (g.children.length) Draw.free(g.children[0]); };
  const hint = (t, c = '') => { const h = $('hint'); if (h.textContent !== t) h.textContent = t; h.hidden = !t; h.className = c; };
  const tag = (text, cls, obj, v = [0, 0, 0]) => { const e = document.createElement('span'); e.className = 'tag ' + cls; e.textContent = text; $('labels').append(e); tags.push({ e, obj, v: new V3(...v) }); };
  const dropTags = () => { tags.forEach(t => t.e.remove()); tags = []; }, p3 = new V3(), in3D = () => ['3d', 'ar', 'xr'].includes(S.mode);
  function place(e, v) { v.project(cam); const on = v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1; e.style.display = on ? '' : 'none'; e.style.transform = `translate(${(v.x + 1) / 2 * W}px,${(1 - v.y) / 2 * H}px) translate(-50%,-50%)`; }

  /* ---------- Mô hình 3D (xem thường, thẻ AR, mặt bàn) ---------- */
  // Hai nam châm: cực của thanh trái hướng vào giữa là N khi p = 1; cùng cực thì thanh phải quay ngược lại
  const sourceMags = () => S.src === 'pair' ? [-1, 1].map(s => ({ type: 'bar', x: s * (S.gap / 2 + 1.9), z: 0, a: 0, L: 3.8, W: 1.1, T: .8, p: s > 0 && S.same ? -S.p : S.p })) : [S.src === 'bar' ? { type: 'bar', x: 0, z: 0, a: 0, L: 6, W: 1.3, T: .9, p: S.p } : { type: 'U', x: -1.4, z: 0, a: 0, L: 3.2, W: 1.1, T: 1.1, R: 1.5, p: S.p }];
  const sourceCur = () => S.src === 'wire' ? { type: 'wire', H: 9 } : S.src === 'loop' ? { type: 'loop', R: 1.7 } : { type: 'coil', R: 1.1, H: 5.4, N: S.N };
  const nLines = () => 2 + Math.round(S.I / 2.5), series = (a, b, n) => Array.from({ length: n }, (_, i) => n === 1 ? a : a + (b - a) * i / (n - 1));
  const curOpt = () => { const n = nLines(); return { planar: S.dim === 2, spokes: 8, I: S.p, far: 11, levels: [-2.6, 0, 2.6], radii: series(0, 1, n).map(t => .75 * Math.pow(5.6, t)), fr: S.src === 'loop' ? series(.42, .88, n) : series(.5, .9, n) }; };
  function addFil(g, o) { const f = Draw.filings({ ...o, n: 3200 }); filK = f.userData.k; g.add(f); }
  function build() {
    dirty = false; clear(model); dropTags(); runs = []; filK = null; const g = new THREE.Group(); model.add(g);
    if (isMag(S.src)) {
      const ms = sourceMags(), m = ms[0], pair = ms.length > 1; ms.forEach(q => g.add(Draw.magnet(q, S.see ? .72 : 1))); if (pair) tag(S.same ? 'Đẩy nhau' : 'Hút nhau', '', g, [0, 3.4, 0]);
      if (S.lines) g.add(Draw.fieldLines(Phys.traceMagnets(ms, { planar: S.dim === 2, rings: S.dens + (S.dim === 2 ? 2 : 0), spokes: 8, far: pair ? 3.5 : 5 }), { gap: 3.4 }));
      if (S.fil) { const y = m.T / 2 + .05, o = [0, 0, 0]; addFil(g, { at: (u, v) => { Phys.magnetB(ms, u, y, v, o); return [o[0], o[2]]; }, pos: (u, v) => [u, y, v], U: pair ? 5.4 + S.gap / 2 : 6.6, V: 4.6, unit: .42, ref: .06, plate: .72 }); }
    } else {
      const c = sourceCur(), w = S.src === 'wire', b = [0, 0], cd = Draw.conductor(c, S.p); g.add(cd); runs.push(cd.userData.run); if (!w) g.rotation.z = -Math.PI / 2;
      if (S.lines) g.add(Draw.fieldLines(Phys.traceCurrent(c, curOpt()), { gap: w ? 4 : 3.2 }));
      if (S.fil) addFil(g, w ? { at: (u, v) => { const r2 = u * u + v * v; return [v / r2, -u / r2]; }, pos: (u, v) => [u, 0, v], U: 5, V: 5, skip: (u, v) => Math.hypot(u, v) < .16, unit: .42, ref: 9 / S.I, plate: .9 }
        : { at: (u, v) => { Phys.coilB(c, v, u, b); return [b[1], b[0]]; }, pos: (u, v) => [0, u, v], U: 6, V: 4.4, unit: .42, ref: (S.src === 'loop' ? 8 : 24) / S.I, plate: .9 });
      const ax = new THREE.Group(); if (S.p < 0) ax.rotation.x = Math.PI; g.add(ax); const h = (c.H || 0) / 2;
      if (w) { tag('I', 'I', ax, [.6, 3.9, 0]); if (S.lines) tag('B', 'B', g, [3.2, 0, 3.2]); }
      else { if (S.lines) { const a = Draw.axisArrow(2, .07, Draw.LINE); a.position.y = h + .5; ax.add(a); tag('B', 'B', ax, [0, h + 3.5, 0]); } tag('I', 'I', g, [0, h, c.R + (c.H ? 1.4 : .6)]); }
    }
    model.userData.lift = { bar: .45, U: .55, pair: .4, wire: 2.7, loop: 2, coil: 1.3 }[S.src];
  }
  function numbers() {
    if (isMag(S.src)) return; const u = x => x >= 1e-3 ? vi(x * 1e3) + ' mT' : vi(x * 1e6) + ' µT', row = (a, b) => `<div><dt>${a}</dt><dd>${b}</dd></div>`;
    $('nums').innerHTML = S.src === 'wire' ? row('B cách dây 1 cm', u(Phys.teslaWire(S.I, .01))) + row('B cách dây 2 cm', u(Phys.teslaWire(S.I, .02))) + row('B cách dây 5 cm', u(Phys.teslaWire(S.I, .05)))
      : S.src === 'loop' ? row('Bán kính vòng dây', '5 cm') + row('B tại tâm vòng', u(Phys.teslaLoop(S.I, .05))) : row('Chiều dài ống', '10 cm') + row('Mật độ vòng dây n', S.N * 10 + ' vòng/m') + row('B trong lòng ống', u(Phys.teslaCoil(S.I, S.N * 10)));
  }

  /* ---------- Nam châm thật ---------- */
  const fresh0 = () => JSON.parse(JSON.stringify(Vision.COLORS));
  let mags = [], uid = 0, colors = fresh0(), picking = null, lastDet = 0, lastTrace = 0, moved = false, filAt = 0, realKey = '', upright = false, handlesSoon = false, dots = [];
  const D0 = 10, tabM = new THREE.Matrix4(), tabI = new THREE.Matrix4(), O = new V3(0, 0, -D0);
  // Mặt bàn trong hệ camera: gốc ở giữa khung hình, trục y thẳng đứng theo cảm biến (hoặc thanh trượt góc nghiêng)
  function setTable() {
    let n; if (K.tilt.up && !C.still) { n = K.tilt.up.clone(); C.up = n.clone(); } else if (C.still && C.up) n = C.up.clone(); else { const a = S.tilt * Math.PI / 180; n = new V3(0, Math.sin(a), Math.cos(a)); }
    upright = n.z < .34; if (upright) n.set(0, 0, 1);            // máy gần thẳng đứng: coi nam châm nằm song song màn hình
    const x = new V3(1, 0, 0).addScaledVector(n, -n.x).normalize(), z = x.clone().cross(n);
    tabM.makeBasis(x, n, z).setPosition(O); tabI.copy(tabM).invert(); table.matrixAutoUpdate = false; table.matrix.copy(tabM); table.matrixWorldNeedsUpdate = true;
  }
  // Điểm ảnh (khung w × h) → toạ độ trên mặt bàn
  const un = (w, h) => {
    const f = K.FOCAL * Math.max(w, h), e = tabI.elements, n = [tabM.elements[4], tabM.elements[5], tabM.elements[6]], num = O.z * n[2];
    return (x, y) => { const X = (x - w / 2) / f, Y = -(y - h / 2) / f, d = X * n[0] + Y * n[1] - n[2]; if (d > -.06) return null; const t = num / d, a = X * t, b = Y * t, c = -t; return [e[0] * a + e[4] * b + e[8] * c + e[12], e[2] * a + e[6] * b + e[10] * c + e[14]]; };
  };
  const toImage = (px, py) => { const c = $('cam'), s = Math.max(W / c.width, H / c.height); return [(px - W / 2) / s + c.width / 2, (py - H / 2) / s + c.height / 2]; }, screenUn = (px, py) => un($('cam').width, $('cam').height)(...toImage(px, py));
  function detect(now) {
    if (now - lastDet < 80) return; lastDet = now; const im = K.shrink(360), found = Vision.detect(im, colors, un(im.width, im.height)), free = new Set(found);
    for (const m of mags) {
      if (m.hand) { for (const f of free) if (Math.hypot(f.x - m.x, f.z - m.z) < Phys.size(m) * .4) free.delete(f); continue; }
      let b = null, bd = Phys.size(m) * .55; for (const f of free) { const d = Math.hypot(f.x - m.x, f.z - m.z); if (f.type === m.type && d < bd) { bd = d; b = f; } }
      if (!b) { m.miss = m.miss || now; continue; } free.delete(b); m.miss = 0; m.hits++;
      const k = C.still ? 1 : .4, sz = Phys.size(m); let da = b.a - m.a; da = Math.atan2(Math.sin(da), Math.cos(da)); m.p0 = b.p; m.p = b.p * m.flip; if (Math.abs(da) > 2.2) { m.a = b.a; da = 0; moved = true; }
      if (Math.hypot(b.x - m.x, b.z - m.z) / sz + Math.abs(da) * .5 + Math.abs(b.L - m.L) / sz < .012) continue;
      m.x += k * (b.x - m.x); m.z += k * (b.z - m.z); m.a += k * da; for (const q of ['L', 'W', 'T', 'R']) if (b[q]) m[q] += k * (b[q] - m[q]); moved = true;
    }
    const n0 = mags.length; mags = mags.filter(m => !m.miss || now - m.miss < 900); if (mags.length !== n0) moved = true;
    for (const f of free) if (mags.length < 8) { mags.push({ ...f, id: ++uid, flip: 1, hits: 1, p0: f.p }); moved = true; }
  }
  const shown = () => mags.filter(m => m.hand || C.still || m.hits > 2);
  function drawReal(now) {
    const list = shown(), n = list.length, key = [S.dim, S.lines, S.fil, S.dens, list.map(m => m.id + ':' + m.p)].join(); if (key !== realKey) { realKey = key; moved = true; chips(); }
    const av = n ? list.reduce((s, m) => s + Phys.size(m), 0) / n : 1;
    if (moved && now - lastTrace > (n > 2 ? 220 : 110)) {
      moved = false; lastTrace = now; filAt = now + 260; clear(table); filK = null;
      if (n && S.lines) table.add(Draw.fieldLines(Phys.traceMagnets(list, { planar: S.dim === 2, rings: S.dens + (S.dim === 2 ? 1 : 0), spokes: n > 3 ? 6 : 8, upper: true, far: 3.6 }), { unit: av * .02, gap: av * .62, width: .007 }));
    }
    if (S.fil && filAt && now > filAt && n) {
      filAt = 0; const cx = list.reduce((s, m) => s + m.x, 0) / n, cz = list.reduce((s, m) => s + m.z, 0) / n, sp = (k, c) => Math.max(...list.map(m => Math.abs(m[k] - c))) + av * .95, o = [0, 0, 0];
      const f = Draw.filings({ at: (u, v) => { Phys.magnetB(list, cx + u, 0, cz + v, o); return [o[0], o[2]]; }, pos: (u, v) => [cx + u, 0, cz + v], skip: (u, v) => Phys.isInside(list, cx + u, 0, cz + v), U: sp('x', cx), V: sp('z', cz), unit: av * .065, ref: .05, n: Math.round(clamp(sp('x', cx) * sp('z', cz) / av / av * 900, 2000, 6500)), plate: .5, animate: C.still }); filK = f.userData.k; table.add(f);
    }
  }
  function chips() {
    $('chips').replaceChildren(...(S.mode === 'magnet' ? shown() : []).map((m, i) => {
      const d = document.createElement('div'), b = document.createElement('button'), x = document.createElement('button'); d.innerHTML = `<span><i>Nam châm </i>${i + 1}</span>`; d.append(b); b.setAttribute('aria-label', 'Đổi cực nam châm ' + (i + 1));
      b.textContent = 'Đổi cực'; b.onclick = () => { m.flip *= -1; m.p = m.p0 * m.flip; moved = true; handles(); };
      if (C.still) { d.append(x); x.textContent = '✕'; x.setAttribute('aria-label', 'Bỏ nam châm ' + (i + 1)); x.onclick = () => { mags = mags.filter(q => q !== m); moved = true; handles(); }; } return d;
    }));
  }
  // Khi giữ hình: kéo các chấm để chỉnh từng nam châm cho khớp ảnh
  const ends = m => m.type === 'bar' ? [[m.L * .45, 0], [-m.L * .45, 0]] : [[m.L, -m.R], [m.L, m.R], [-m.R, 0]];
  function handles() {
    dots.forEach(d => d.e.remove()); dots = []; if (S.mode !== 'magnet' || !C.still) return;
    for (const m of mags) ends(m).forEach((_, i) => {
      const e = document.createElement('button'), N = i === 2 ? 'U' : (i === 0) === (m.p > 0) ? 'N' : 'S'; e.className = 'dot ' + N; e.textContent = N; e.setAttribute('aria-label', i === 2 ? 'Kéo tới đáy chữ U' : 'Kéo tới cực ' + N); $('labels').append(e); dots.push({ e, m, i });
      e.onpointerdown = ev => { e.setPointerCapture(ev.pointerId); ev.stopPropagation(); e.onpointermove = q => { const b = view.getBoundingClientRect(), p = screenUn(q.clientX - b.left, q.clientY - b.top); if (p) drag(m, i, p); }; e.onpointerup = e.onpointercancel = () => { e.onpointermove = null; if (handlesSoon) { handlesSoon = false; handles(); } }; };
    });
  }
  function drag(m, i, p) {
    const E = ends(m).map(q => Phys.toWorld(m, ...q)); E[i] = p; m.hand = true; moved = true; const dx = E[0][0] - E[1][0], dz = E[0][1] - E[1][1], d = Math.max(.15, Math.hypot(dx, dz)), cx = (E[0][0] + E[1][0]) / 2, cz = (E[0][1] + E[1][1]) / 2;
    if (m.type === 'bar') { const r = m.W / m.L; m.L = d / .9; m.W = m.L * r; m.T = m.W * .8; m.a = Math.atan2(-dz, dx); m.x = cx; m.z = cz; return; }
    const ex = cx - E[2][0], ez = cz - E[2][1], r = m.W / m.R; let nx = -dz / d, nz = dx / d; const s = Math.sign(ex * nx + ez * nz) || 1; nx *= s; nz *= s; const h = Math.abs(ex * nx + ez * nz);
    m.R = d / 2; m.W = m.R * r; m.T = m.W; m.L = Math.max(.1, h - m.R); m.a = Math.atan2(-nz, nx); m.x = cx - nx * m.L; m.z = cz - nz * m.L;
    const n = Phys.toWorld(m, m.L, -m.R); if (Math.hypot(n[0] - E[0][0], n[1] - E[0][1]) > d * .5) { m.p *= -1; m.p0 *= -1; handlesSoon = true; } // kéo lật sang phía kia: hai nhánh đổi chỗ, cực vẫn theo chấm
  }
  function addMag(type) {
    if (!C.has) { const c = document.createElement('canvas'); c.width = 1280; c.height = 800; const x = c.getContext('2d'); x.fillStyle = '#cfd5da'; x.fillRect(0, 0, 1280, 800); K.showImage(c); }
    freeze(true); closeSheet(); resizeCam(); setTable(); const c = screenUn(W / 2, H * .45) || [0, 0], k = clamp(W / H, .5, 1.2) * 2, off = (mags.length % 3) * .7;
    mags.push({ ...(type === 'bar' ? { type, x: c[0], z: c[1] + off, a: 0, L: k * 1.5, W: k * .33, T: k * .26 } : { type, x: c[0] - k * .4, z: c[1] + off, a: 0, L: k * .8, W: k * .25, T: k * .25, R: k * .38 }), p: 1, p0: 1, flip: 1, hits: 9, hand: true, id: ++uid });
    moved = true; handles(); hint('Kéo chấm N và S vào đúng hai cực của nam châm trên hình.');
  }
  function freeze(on) { C.still = on; if (!on) { mags = mags.filter(m => !m.hand); hint(''); } realKey = ''; handles(); bar(); }
  const redetect = () => { mags = mags.filter(m => m.hand); lastDet = -1e9; detect(performance.now()); moved = true; realKey = ''; handles(); };
  function sampleMagnets() {
    const c = document.createElement('canvas'); c.width = 1280; c.height = 900; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 1280, 900); g.addColorStop(0, '#d9d2c3'); g.addColorStop(1, '#bfb7a5'); x.fillStyle = g; x.fillRect(0, 0, 1280, 900);
    const shade = () => { x.shadowColor = '#0007'; x.shadowBlur = 16; x.shadowOffsetX = 5; x.shadowOffsetY = 7; }, flat = () => { x.shadowColor = 'transparent'; }, ch = (t, X, Y) => { x.fillStyle = '#fff'; x.font = '700 40px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, X, Y); };
    for (const [X, Y, a] of [[400, 270, -.35], [450, 620, .5]]) { x.save(); x.translate(X, Y); x.rotate(a); shade(); x.fillStyle = '#c9252b'; x.fillRect(-150, -31, 300, 62); flat(); x.fillStyle = '#2459b8'; x.fillRect(-150, -31, 150, 62); ch('N', 120, 2); ch('S', -120, 2); x.restore(); }
    x.save(); x.translate(900, 420); x.rotate(2.5); x.lineWidth = 56; const path = s => { x.beginPath(); x.moveTo(150, s * 78); x.lineTo(0, s * 78); x.arc(0, 0, 78, s * Math.PI / 2, Math.PI, s > 0 ? false : true); x.stroke(); }; shade(); x.strokeStyle = '#c9252b'; path(-1); flat(); x.strokeStyle = '#2459b8'; path(1); ch('N', 120, -78); ch('S', 120, 78); x.restore(); return c;
  }
  function useImage(img) {
    K.stopCam(); C.up = null; K.showImage(img); mags = []; hand = null; realKey = ''; hint('');
    if (S.mode === 'magnet') { resizeCam(); setTable(); redetect(); hint(mags.length ? `Nhận được ${mags.length} nam châm. Kéo các chấm nếu cần chỉnh cho khớp.` : 'Không thấy nam châm hai màu. Bấm Thêm nam châm rồi kéo chấm N, S vào hai cực.'); } else handTries = 6; bar();
  }

  /* ---------- Kim nam châm ----------
     Vị trí tính trong hệ của mô hình (hoặc mặt bàn thật). Kim quay như con lắc có cản tới khi trùng với chiều B. */
  const comp = Draw.compass(), cp = { x: 0, y: 0, z: 0, r: 1, d: new V3(0, 0, 1), w: new V3(), t: 0, m: null, lx: 0, lz: 0, grab: null, M: new THREE.Matrix4() }, bv = new V3(), tq = new V3(); comp.matrixAutoUpdate = false; comp.visible = false; scene.add(comp);
  const compHome = () => { [cp.x, cp.z] = S.src === 'U' ? [3.4, 0] : S.src === 'pair' ? [0, 2.4] : [1.2, 2.7]; S.compY = 0; }; compHome();
  function compField(x, y, z) {
    if (S.mode === 'magnet') return Phys.magnetB(shown(), x, y, z, [0, 0, 0]); if (isMag(S.src)) return Phys.magnetB(sourceMags(), x, y, z, [0, 0, 0]);
    if (S.src === 'wire') return Phys.currentB(sourceCur(), S.p, x, y, z); const b = Phys.currentB(sourceCur(), S.p, -y, x, z); return [b[1], -b[0], b[2]]; // trục ống nằm dọc x
  }
  // Kim không chui vào thân nam châm hay dây dẫn thẳng
  const blocked = (x, y, z) => { const g = cp.r * .5; return S.mode === 'magnet' ? Phys.isInside(shown(), x, y, z, g) : isMag(S.src) ? Phys.isInside(sourceMags(), x, y, z, g) : S.src === 'wire' && Math.hypot(x, z) < g; };
  function compMove(x, z) {
    if (S.mode !== 'magnet') { x = clamp(x, -9, 9); z = clamp(z, -9, 9); }
    if (blocked(x, cp.y, z)) { let hit = null; for (let q = cp.r * .1; q < cp.r * 14 && !hit; q += cp.r * .1) for (let i = 0; i < 32; i++) { const a = i * Math.PI / 16, X = x + q * Math.cos(a), Z = z + q * Math.sin(a); if (!blocked(X, cp.y, Z)) { hit = [X, Z]; break; } } if (hit) [x, z] = hit; }
    cp.x = x; cp.z = z;
    if (S.mode === 'magnet') { cp.m = shown().reduce((b, m) => !b || Math.hypot(m.x - x, m.z - z) < Math.hypot(b.x - x, b.z - z) ? m : b, null); if (cp.m) { const k = Phys.size(cp.m); [cp.lx, cp.lz] = Phys.toLocal(cp.m, x, z).map(v => v / k); } }
  }
  function runCompass(now) {
    const real = S.mode === 'magnet', list = real ? shown() : []; comp.visible = S.comp && (real ? list.length > 0 : in3D() && holder.visible); const dt = Math.min(.05, (now - cp.t) / 1000); cp.t = now; if (!comp.visible) return;
    if (real) {                                                // giữ kim đứng yên so với nam châm gần nhất khi máy rung hoặc di chuyển
      cp.r = list.reduce((s, m) => s + Phys.size(m), 0) / list.length * .13; cp.y = 0; cp.M.copy(tabM);
      if (!list.includes(cp.m)) { compMove(...(cp.m ? [cp.x, cp.z] : [0, 0])); }
      else if (!cp.grab) { const k = Phys.size(cp.m), p = Phys.toWorld(cp.m, cp.lx * k, cp.lz * k); if (blocked(p[0], 0, p[1])) compMove(...p); else [cp.x, cp.z] = p; }
    } else { cp.r = 1; const y = S.compY + (S.fil ? (isMag(S.src) ? sourceMags()[0].T / 2 + .25 : .2) : 0); if (y !== cp.y) { cp.y = y; } if (blocked(cp.x, cp.y, cp.z)) compMove(cp.x, cp.z); holder.updateMatrixWorld(true); cp.M.copy(model.matrixWorld); }
    bv.fromArray(compField(cp.x, cp.y, cp.z)); const on = bv.length() > 1e-9; bv.normalize();
    for (let i = 0; i < 4; i++) { const h = dt / 4; tq.crossVectors(cp.d, bv); if (on && cp.d.dot(bv) < -.999 && cp.w.length() < .2) tq.set(0, .3, 0); if (!on) tq.set(0, 0, 0); cp.w.addScaledVector(tq, 90 * h).multiplyScalar(Math.exp(-7 * h)); const a = cp.w.length() * h; if (a > 1e-7) cp.d.applyAxisAngle(tq.copy(cp.w).normalize(), a).normalize(); }
    comp.userData.needle.quaternion.setFromUnitVectors(p3.set(1, 0, 0), cp.d); comp.matrix.makeScale(cp.r, cp.r, cp.r).setPosition(cp.x, cp.y, cp.z).premultiply(cp.M); comp.matrixWorldNeedsUpdate = true;
  }
  // Tâm kim trên màn hình [x, y, bán kính] và giao của tia ngắm với mặt phẳng ngang qua kim
  const compAt = () => { const c = new V3(cp.x, cp.y, cp.z).applyMatrix4(cp.M), e = new V3().setFromMatrixColumn(cam.matrixWorld, 0).multiplyScalar(cp.r * cp.M.getMaxScaleOnAxis()).add(c), s = v => { v.project(cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; }, a = s(c), b = s(e); return [...a, Math.hypot(a[0] - b[0], a[1] - b[1])]; };
  function compRay(px, py) {
    const I = cp.M.clone().invert(), o = new V3().setFromMatrixPosition(cam.matrixWorld).applyMatrix4(I), d = new V3(px / W * 2 - 1, 1 - py / H * 2, .5).unproject(cam).applyMatrix4(I).sub(o), t = (cp.y - o.y) / d.y; return t > 0 && isFinite(t) ? [o.x + t * d.x, o.z + t * d.z] : null;
  }

  /* ---------- Bàn tay thật ---------- */
  let hand = null, rightS = .5, okFor = 0, solved = false, goal = null, handTries = 0, rigKey = '', lost = 0; const GOALS = [[0, 1], [0, -1], [1, 0], [-1, 0], [.7, .7], [-.7, .7]];
  function newGoal() { let g; do g = GOALS[Math.random() * GOALS.length | 0]; while (goal && g === goal.g); goal = { g, v: new V3(g[0], g[1], 0).normalize() }; goal.show = goal.v.clone().setZ(.42).normalize(); solved = false; okFor = 0; rigKey = ''; }
  function buildRig(lines) {
    const key = [S.src, S.dim, S.lines, lines, S.N, nLines()].join(); if (key === rigKey) return; rigKey = key; clear(rig); dropTags(); runs = [];
    const w = S.src === 'wire', c = w ? { type: 'wire', H: 10 } : S.src === 'loop' ? { type: 'loop', R: 1.15 } : { type: 'coil', R: .42, H: 3.6, N: S.N }, cd = Draw.conductor(c, 1, { thick: w ? .1 : S.src === 'loop' ? .06 : .045 }); rig.add(cd); runs.push(cd.userData.run);
    if (!lines) return; const n = Math.min(3, nLines());
    if (S.lines) rig.add(Draw.fieldLines(Phys.traceCurrent(c, { planar: S.dim === 2, spokes: 4, I: 1, far: 3.2, levels: [-2, 0, 2], radii: series(1.5, 2.7, n), fr: S.src === 'loop' ? series(.62, .88, n) : series(.72, .92, n) }), { unit: .075, gap: 2.6, width: .006 }));
    const a = Draw.axisArrow(1.5, .125, w ? Draw.CUR : Draw.LINE), r = w ? 1.15 : S.src === 'loop' ? 1.15 : 1.1, y0 = w ? 1.7 : S.src === 'loop' ? 1.6 : 2; a.position.y = y0; rig.add(a, Draw.curlArrow(r, .07, w ? Draw.LINE : Draw.CUR));
    tag(w ? 'I' : 'B', w ? 'I' : 'B', rig, [0, y0 + 2.5, 0]); tag(w ? 'B' : 'I', w ? 'B' : 'I', rig, [r * .95, 0, r * .95]);
  }
  function runHand(fresh) {
    if (!Hand.ready) return;
    if (fresh || handTries > 0) {
      if (handTries > 0) handTries--; const h = Hand.detect($('cam'), K.FOCAL, D0);
      if (h) { lost = 0; if (hand) { const k = C.still ? 1 : .5; h.P = h.P.map((p, i) => hand.P[i].clone().lerp(p, k)); h.axis = hand.axis.clone().lerp(h.axis, k).normalize(); h.centre = hand.centre.clone().lerp(h.centre, k); h.width = hand.width + k * (h.width - hand.width); } rightS += ((h.right ? 1 : 0) - rightS) * (hand && !C.still ? .25 : 1); hand = h; }
      else if (++lost > 5 || C.still) hand = null;
    }
    const isR = rightS > .5, good = !!hand && isR && hand.fist, w = S.src === 'wire'; mask.visible = !!hand; if (hand) mask.userData.set(hand.P, hand.width);
    const base = !hand ? 'Đưa bàn tay phải vào khung hình.' : !isR ? 'Đây là tay trái. Quy tắc này dùng bàn tay phải.' : !hand.fist ? 'Khum bốn ngón lại như đang nắm dây, duỗi thẳng ngón cái.' : '';
    if (S.task === 'follow') {
      rig.visible = good; if (good) { buildRig(true); rig.position.copy(hand.centre); if (S.src === 'coil') rig.position.z -= hand.width * .45; // ống nằm sau các ngón tay
        rig.scale.setScalar(hand.width); rig.quaternion.setFromUnitVectors(new V3(0, 1, 0), hand.axis); }
      hint(base || (w ? 'Ngón cái theo chiều I, bốn ngón khum chỉ chiều B.' : 'Bốn ngón khum theo chiều I, ngón cái chỉ chiều B trong lòng ' + (S.src === 'coil' ? 'ống dây.' : 'vòng dây.')), hand && !isR ? 'no' : '');
    } else {
      if (!goal) newGoal(); rig.visible = true; rig.position.set(0, 0, -D0); rig.scale.setScalar(Math.tan(cam.fov * Math.PI / 360) * D0 * Math.min(1, W / H) * .2); rig.quaternion.setFromUnitVectors(new V3(0, 1, 0), goal.show); buildRig(solved);
      const a = good ? hand.axis.angleTo(goal.v) * 180 / Math.PI : 180; if (!solved) { okFor = a < 33 ? okFor + 1 : 0; if (okFor > (C.still ? 0 : 7)) { solved = true; bar(); } }
      if (solved) hint(w ? 'Đúng. Ngón cái theo chiều I, bốn ngón khum cho chiều B.' : 'Đúng. Bốn ngón theo chiều I, ngón cái cho chiều B.', 'ok');
      else hint(base || (w ? 'Ngón cái chưa cùng chiều dòng điện (mũi tên xanh). Xoay bàn tay.' : 'Bốn ngón chưa khum theo chiều dòng điện (mũi tên xanh). Xoay bàn tay.'), good || (hand && !isR) ? 'no' : '');
    }
  }

  /* ---------- Chế độ ---------- */
  let xr = null, placed = false, visit = 0;
  const closeSheet = () => document.body.classList.remove('open');
  async function enter(mode, facing) {
    if (mode === 'magnet' && !isMag(S.src)) S.src = 'bar'; if (mode === 'hand' && isMag(S.src)) S.src = 'wire';
    leave(true); const v = visit; S.mode = mode; dropTags(); clear(model); learn(); ui(); hint('Đang mở camera…'); if (mode === 'magnet') K.startTilt(); let fail = '';
    try { await K.startCam(facing); } catch (e) { fail = e.message; } if (v !== visit) { if (S.mode === '3d') K.stopCam(); return; }
    if (mode === 'ar') { dirty = true; if (fail) { leave(); $('err').textContent = fail; $('dlg').showModal(); } else hint('Hướng camera vào thẻ AR, hoặc kéo để xoay mô hình.'); return; }
    if (mode === 'hand' && !Hand.ready) { hint((fail ? fail + ' ' : '') + 'Đang tải bộ nhận bàn tay (khoảng 22 MB)…'); try { await Hand.load(); } catch (e) { if (v === visit) hint('Không tải được bộ nhận bàn tay. Kiểm tra mạng rồi mở lại.', 'no'); return; } }
    if (v !== visit) return; hint(''); if (fail && !C.still) { hint(fail + (mode === 'magnet' ? ' Có thể dùng ảnh chụp hoặc ảnh mẫu.' : ' Có thể dùng ảnh chụp bàn tay.'), 'no'); document.body.classList.add('open'); } ui();
  }
  function leave(soft) {
    visit++; K.stopCam(); K.stopTilt(); C.up = null; mags = []; hand = null; goal = null; solved = false; rigKey = realKey = ''; picking = null; cp.m = null; cp.grab = null; compHome(); clear(table); clear(rig); mask.visible = false; dots.forEach(d => d.e.remove()); dots = []; $('chips').replaceChildren(); closeSheet(); hint('');
    holder.position.set(0, 0, 0); holder.quaternion.identity(); holder.scale.setScalar(1); model.position.set(0, 0, 0); S.mode = '3d'; dirty = true; if (!soft) ui();
  }
  async function enterXR() {
    $('dlg').close(); leave(true);
    try { xr = await K.startXR(R, scene, () => { xr = null; document.body.classList.remove('xr'); leave(); resize(); }); } catch (e) { $('err').textContent = 'Không mở được chế độ đặt lên mặt bàn trên máy này. Hãy dùng Camera và thẻ AR.'; $('dlg').showModal(); return; }
    placed = false; S.mode = 'xr'; dirty = true; document.body.classList.add('xr'); ui();
    xr.ses.addEventListener('select', () => { if (placed || !xr) return; const p = xr.spot(); if (!p) return; holder.position.copy(p); placed = true; hint('Đi vòng quanh để quan sát. Kéo để xoay mô hình.'); setTimeout(() => S.mode === 'xr' && hint(''), 4000); });
  }
  function frame(now, xf) {
    Draw.time.value = now / 1000 % 1000; if (dirty && in3D()) build(); runs.forEach(f => f(now / 1000)); if (filK && filK.value < 1) filK.value = Math.min(1, filK.value + Math.min(.1, (now - prevT) / 1500)); prevT = now;
    holder.visible = in3D() && (S.mode !== 'xr' || placed); table.visible = S.mode === 'magnet'; if (S.mode !== 'hand') rig.visible = false;
    if (S.mode === 'xr') { if (xr && xf) { const hit = xr.frame(xf, placed); if (!placed) hint(hit ? 'Chạm để đặt mô hình lên vòng tròn trắng.' : 'Quét chậm quanh mặt bàn.'); } holder.scale.setScalar(.04 * size); holder.rotation.set(0, orb.yaw, 0); model.position.y = model.userData.lift || 0; runCompass(now); R.render(scene, cam); return; }
    const fresh = K.grab(); document.body.classList.toggle('feed', C.has && S.mode !== '3d');
    if (S.mode === '3d') { const c = Math.cos(orb.pitch), d = orb.dist * Math.max(1, 1.25 * H / W); cam.fov = 42; cam.position.set(Math.sin(orb.yaw) * c * d, Math.sin(orb.pitch) * d, Math.cos(orb.yaw) * c * d); cam.lookAt(0, 0, 0); light.position.copy(cam.position).add(p3.set(3, 8, 2)); cam.aspect = W / H; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); model.rotation.y = 0; }
    else { resizeCam(); light.position.set(3, 8, 6); }
    if (S.mode === 'ar' && C.has) {
      const p = K.track(now); if (p) { if (now - C.prev < 300) { holder.position.lerp(p.pos, .5); holder.quaternion.slerp(p.quat, .5); } else { holder.position.copy(p.pos); holder.quaternion.copy(p.quat); } C.prev = now; hint(''); }
      if (now - C.seen < 700) { holder.scale.setScalar(.34 * size); model.position.y = model.userData.lift || 0; model.rotation.y = orb.yaw - .5; }
      else { holder.position.set(0, 0, -10); holder.rotation.set(orb.pitch, 0, 0); holder.scale.setScalar(.5 * size * Math.min(1, W / H * 1.3)); model.position.y = 0; model.rotation.y = orb.yaw; }
    }
    if (S.mode === 'magnet' && C.has) { setTable(); if (fresh) detect(now); drawReal(now); if (!C.still && !picking) { const n = shown().length; hint(n ? (upright && K.tilt.up ? 'Đang coi nam châm song song với màn hình.' : S.lines || S.fil || S.comp ? '' : `Đã nhận ${n} nam châm. Chọn Đường sức, Từ phổ hoặc Kim nam châm để xem.`) : 'Hướng camera vào nam châm hai màu đỏ và xanh.'); } }
    if (S.mode === 'hand') { if (C.has) runHand(fresh); else rig.visible = false; }
    runCompass(now); R.render(scene, cam);
    for (const t of tags) { t.obj.updateWorldMatrix(true, false); place(t.e, p3.copy(t.v).applyMatrix4(t.obj.matrixWorld)); if (S.mode === 'hand' && !rig.visible) t.e.style.display = 'none'; }
    for (const d of dots) { const q = Phys.toWorld(d.m, ...ends(d.m)[d.i]); place(d.e, p3.set(q[0], 0, q[1]).applyMatrix4(tabM)); }
  }
  function resizeCam() { cam.position.set(0, 0, 0); cam.quaternion.identity(); cam.fov = K.fovY(W, H); cam.aspect = W / H; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); }

  /* ---------- Giao diện ---------- */
  const btn = (t, f, o = {}) => { const b = document.createElement('button'); b.textContent = t; b.onclick = f; if (o.main) b.className = 'main'; if (o.on !== undefined) b.setAttribute('aria-pressed', !!o.on); if (o.id) b.id = o.id; return b; };
  const set = (k, v) => { S[k] = v; dirty = true; moved = true; rigKey = ''; ui(); };
  function bar() {
    const m = S.mode, L = btn('Đường sức', () => set('lines', !S.lines), { on: S.lines }), F = btn('Từ phổ', () => set('fil', !S.fil), { on: S.fil }), P = btn('Kim nam châm', () => { if (!S.comp) { compHome(); cp.m = null; } set('comp', !S.comp); }, { on: S.comp }), X = btn('Thoát', () => xr ? xr.end() : leave()), M = btn('Tuỳ chỉnh', () => document.body.classList.toggle('open'), { id: 'more' });
    const hold = btn(C.still ? (C.on ? 'Tiếp tục' : 'Mở camera') : 'Giữ hình', () => { if (C.still && !C.on) return enter(S.mode); if (!C.has) return; if (S.mode === 'magnet') freeze(!C.still); else { C.still = !C.still; bar(); } });
    const sz = document.createElement('label'); sz.className = 'tool'; sz.innerHTML = 'Cỡ <input type="range" min="0.3" max="3" step="0.05">'; sz.lastChild.value = size; sz.lastChild.oninput = e => size = +e.target.value;
    const rev = btn(isMag(S.src) ? 'Đảo cực' : 'Đảo chiều I', () => set('p', -S.p));
    $('bar').replaceChildren(...(m === '3d' ? [isMag(S.src) ? btn('Dùng nam châm thật', () => enter('magnet', 'environment'), { main: 1 }) : btn('Dùng bàn tay thật', () => enter('hand', 'environment'), { main: 1 }), btn('Xem AR', () => { $('err').textContent = ''; $('dlg').showModal(); }), L, F, P, rev]
      : m === 'magnet' ? [X, hold, L, F, P, M]
      : m === 'hand' ? [X, btn('Dây theo tay', () => { S.task = 'follow'; rigKey = ''; bar(); }, { on: S.task === 'follow' }), btn('Thử thách', () => { S.task = 'quiz'; goal = null; bar(); }, { on: S.task === 'quiz' }), ...(S.task === 'quiz' ? [btn('Câu khác', () => { newGoal(); bar(); }, { main: solved })] : []), L, hold, M]
      : [sz, X, L, F, P, rev, M]));
  }
  const LEARN = {
    bar: ['Từ phổ của nam châm thẳng', 'Mạt sắt bị từ hoá, mỗi mẩu thành một nam châm nhỏ và xếp dọc theo cảm ứng từ B. Hình ảnh đó là từ phổ.', ['Bên ngoài, đường sức đi ra từ cực N, đi vào cực S.', 'Bên trong thân (nét đứt), đường sức đi từ S sang N, nên mỗi đường là một vòng khép kín.', 'Gần hai cực đường sức dày: từ trường mạnh. Ra xa đường sức thưa: từ trường yếu.', 'Hai đường sức không bao giờ cắt nhau.', 'Đặt kim nam châm nhỏ tại một điểm: kim nằm dọc theo đường sức, cực N của kim chỉ chiều đường sức.']],
    U: ['Từ phổ của nam châm chữ U', 'Hai cực ở gần nhau nên từ trường tập trung giữa hai nhánh.', ['Giữa hai cực, đường sức hướng từ N sang S.', 'Trong thân (nét đứt), đường sức vòng theo chữ U từ S về N rồi khép kín.', 'Ở khoảng giữa hai cực, đường sức gần như song song: từ trường gần đều.']],
    pair: ['Hai nam châm thẳng đặt gần nhau', 'Tại mỗi điểm, cảm ứng từ là tổng vectơ các cảm ứng từ do từng nam châm gây ra.', ['Trái cực (N và S đối diện): đường sức nối từ cực N của thanh này sang cực S của thanh kia. Hai nam châm hút nhau.', 'Cùng cực (N và N, hoặc S và S đối diện): đường sức từ hai phía không nối sang nhau mà dạt ra hai bên. Hai nam châm đẩy nhau.', 'Khi cùng cực, chính giữa hai cực có một điểm B = 0. Kim nam châm đặt đúng điểm đó không có chiều xác định.', 'Kéo thanh Khoảng cách: hai cực càng gần, từ trường trong khe (trái cực) càng mạnh.']],
    wire: ['Dòng điện trong dây dẫn thẳng', 'Đường sức là các đường tròn nằm trong mặt phẳng vuông góc với dây, có tâm trên dây.', ['Quy tắc nắm tay phải: ngón cái chỉ theo chiều dòng điện, bốn ngón khum lại chỉ chiều đường sức từ.', 'Càng xa dây, từ trường càng yếu.'], 'B = 2·10⁻⁷ · I / r'],
    loop: ['Dòng điện trong vòng dây tròn', 'Đường sức qua tâm vòng dây là đường thẳng trùng với trục. Các đường khác uốn quanh dây và khép kín.', ['Quy tắc nắm tay phải: khum bốn ngón theo chiều dòng điện trong vòng, ngón cái choãi ra chỉ chiều B trong lòng vòng dây.', 'Vòng dây có một mặt N (đường sức đi ra) và một mặt S (đường sức đi vào).'], 'B (tâm) = 2π·10⁻⁷ · I / R'],
    coil: ['Dòng điện trong ống dây', 'Bên ngoài, từ phổ của ống dây giống nam châm thẳng. Bên trong, đường sức gần như song song và cách đều.', ['Quy tắc nắm tay phải: khum bốn ngón theo chiều dòng điện qua các vòng dây, ngón cái choãi ra chỉ chiều B trong lòng ống.', 'Đầu ống có đường sức đi ra là cực N, đầu kia là cực S.', 'Tăng số vòng dây trên mỗi mét thì từ trường trong ống mạnh lên.'], 'B = 4π·10⁻⁷ · n · I, với n = N / ℓ']
  };
  const QUIZ = [['Trong thân nam châm thẳng, đường sức từ có chiều', ['từ cực S sang cực N', 'từ cực N sang cực S', 'không có đường sức'], 0], ['Giữa hai cực N của hai nam châm giống nhau đặt đối diện, tại điểm chính giữa', ['từ trường mạnh nhất', 'cảm ứng từ bằng 0', 'đường sức nối thẳng hai cực'], 1], ['Dòng điện thẳng đứng hướng lên. Nhìn từ trên xuống, đường sức quay', ['cùng chiều kim đồng hồ', 'ngược chiều kim đồng hồ', 'hướng thẳng ra xa dây'], 1], ['Với ống dây, ngón cái của bàn tay phải chỉ', ['chiều dòng điện', 'chiều cảm ứng từ trong lòng ống', 'chiều quấn dây'], 1]];
  function learn() {
    const [t, p, li, f] = LEARN[S.src]; $('learn').innerHTML = `<h2>${t}</h2><p>${p}</p><ul>${li.map(x => `<li>${x}</li>`).join('')}</ul>${f ? `<span class="f">${f}</span><p class="note">B tính bằng tesla (T), I bằng ampe (A), độ dài bằng mét (m).</p>` : ''}<h2>Câu hỏi nhanh</h2>`;
    for (const [q, a, k] of QUIZ) { const s = document.createElement('fieldset'), l = document.createElement('legend'); l.textContent = q; s.append(l, ...a.map((x, i) => { const b = btn(x, () => { s.querySelectorAll('button').forEach(z => { z.className = ''; z.removeAttribute('aria-label'); }); b.className = i === k ? 'ok' : 'no'; b.setAttribute('aria-label', x + (i === k ? ', đúng' : ', chưa đúng')); }); return b; })); $('learn').append(s); }
  }
  function choose(k) { if (S.mode === 'magnet' || (S.mode === 'hand' && isMag(k))) leave(); S.src = k; compHome(); if (S.mode === 'hand' && S.task === 'quiz') newGoal(); S.p = 1; learn(); set('src', k); }
  function ui() {
    const m = S.mode, mag = isMag(S.src), b = document.body.classList; b.toggle('ar', m !== '3d'); b.toggle('magnet', m === 'magnet');
    $('kinds').replaceChildren(...Object.entries(KINDS).map(([k, t]) => btn(t, () => choose(k), { on: S.src === k && m !== 'magnet' })));
    document.querySelectorAll('#tabs [data-t]').forEach(x => x.setAttribute('aria-pressed', x.dataset.t === S.tab)); document.querySelectorAll('section[data-t]').forEach(x => x.hidden = x.dataset.t !== S.tab);
    $('realBox').hidden = m !== 'magnet'; $('handBox').hidden = m !== 'hand'; $('camBox').hidden = m !== 'magnet' && m !== 'hand'; $('sample').hidden = m !== 'magnet'; $('tiltBox').hidden = $('tiltNote').hidden = !!K.tilt.up;
    $('handTxt').textContent = (S.src === 'wire' ? 'Nắm bàn tay phải, ngón cái duỗi thẳng: ngón cái là chiều dòng điện, bốn ngón khum là chiều B.' : 'Khum bốn ngón tay phải theo chiều dòng điện, ngón cái duỗi ra là chiều B.') + ' Ở Thử thách, đặt tay sao cho khớp chiều dòng điện cho trước. Hình camera trước không lật gương, để tay phải vẫn là tay phải.';
    $('magBox').hidden = !mag; $('curBox').hidden = mag; $('seeBox').hidden = m === 'magnet'; $('nBox').hidden = S.src !== 'coil'; $('cFil').parentNode.hidden = m === 'hand'; $('tap').hidden = !S.fil || m === 'hand';
    $('cLines').checked = S.lines; $('cFil').checked = S.fil; $('see').checked = S.see; $('pairBox').hidden = S.src !== 'pair' || m === 'magnet'; $('gap').value = S.gap; $('gapO').textContent = Math.round(S.gap / .38) + ' cm'; $('pairT').textContent = (S.same ? (S.p > 0 ? 'Hai cực N' : 'Hai cực S') + ' đối diện: hai nam châm đẩy nhau. Đường sức từ hai phía dạt ra, ở chính giữa B = 0.' : 'Cực N đối diện cực S: hai nam châm hút nhau. Đường sức đi từ N sang S qua khe, gần như song song.'); document.querySelectorAll('#pairS button').forEach(x => x.setAttribute('aria-pressed', (x.dataset.s === '1') === S.same)); $('cComp').checked = S.comp; $('compBox').hidden = m === 'hand'; $('compH').hidden = !S.comp || m === 'magnet'; $('compY').value = S.compY; $('compO').textContent = S.compY ? vi(S.compY) : 'ngang tâm'; $('dens').value = S.dens; $('densO').textContent = ['Rất ít', 'Ít', 'Vừa', 'Nhiều', 'Rất nhiều'][S.dens - 1]; $('I').value = S.I; $('IO').textContent = vi(S.I) + ' A'; $('N').value = S.N; $('NO').textContent = S.N + ' vòng'; $('tilt').value = S.tilt; $('tiltOut').textContent = S.tilt + '°';
    document.querySelectorAll('#dim button').forEach(x => x.setAttribute('aria-pressed', +x.dataset.d === S.dim)); numbers(); bar();
  }
  document.querySelectorAll('#tabs [data-t]').forEach(x => x.onclick = () => { S.tab = x.dataset.t; ui(); }); document.querySelectorAll('#dim button').forEach(x => x.onclick = () => set('dim', +x.dataset.d));
  $('sheetX').onclick = closeSheet; $('cLines').onchange = e => set('lines', e.target.checked); $('cFil').onchange = e => set('fil', e.target.checked); $('see').onchange = e => set('see', e.target.checked); document.querySelectorAll('#pairS button').forEach(x => x.onclick = () => set('same', x.dataset.s === '1')); $('gap').oninput = e => set('gap', +e.target.value); $('cComp').onchange = e => set('comp', e.target.checked); $('compY').oninput = e => { S.compY = +e.target.value; ui(); }; $('tap').onclick = () => { dirty = moved = true; };
  for (const k of ['dens', 'I', 'N', 'tilt']) $(k).oninput = e => { set(k, +e.target.value); if (k === 'tilt' && C.still) { C.up = null; setTable(); if (mags.length && !mags.some(m => m.hand)) redetect(); } };
  $('addBar').onclick = () => addMag('bar'); $('addU').onclick = () => addMag('U'); $('flip').onclick = () => enter(S.mode, C.facing === 'user' ? 'environment' : 'user'); $('photo').onclick = () => $('file').click(); $('sample').onclick = () => { closeSheet(); S.tilt = 0; useImage(sampleMagnets()); ui(); };
  $('file').onchange = e => { const f = e.target.files[0]; if (!f) return; const i = new Image(); i.onload = () => { useImage(i); URL.revokeObjectURL(i.src); closeSheet(); }; i.onerror = () => hint('Không đọc được ảnh này. Hãy chọn ảnh JPG hoặc PNG.', 'no'); i.src = URL.createObjectURL(f); e.target.value = ''; };
  const pick = (k, t) => () => { if (!C.has) return; picking = k; closeSheet(); hint(`Chạm vào cực ${t} trên hình.`); }; $('pickN').onclick = pick('n', 'N'); $('pickS').onclick = pick('s', 'S'); $('pick0').onclick = () => { colors = fresh0(); if (C.still) redetect(); };
  function pickColor(px, py) {
    const k = picking, [x, y] = toImage(px, py), d = $('cam').getContext('2d').getImageData(x - 4, y - 4, 9, 9).data; picking = null; let r = 0, g = 0, b = 0; for (let i = 0; i < d.length; i += 4) { r += d[i] / 81; g += d[i + 1] / 81; b += d[i + 2] / 81; } const [h, sa, v] = Vision.hsv(r, g, b);
    if (sa < .22) { hint('Chỗ này gần như không màu. Hãy dùng nút Thêm nam châm và kéo chấm N, S.', 'no'); return; } colors[k] = { h, tol: 20, s: Math.max(.2, sa * .6), v: v * .45 }; hint('Đã lấy màu.'); if (C.still) redetect();
  }
  $('goCam').onclick = () => { $('dlg').close(); enter('ar', 'environment'); }; $('goXR').onclick = enterXR; $('dlgX').onclick = () => $('dlg').close(); K.xrOK().then(x => $('xrOpt').hidden = !x);

  // Kéo để xoay, chụm hoặc lăn chuột để phóng
  const pts = new Map(); let pinch = 0; const gl = $('gl'), zoom = k => { if (S.mode === '3d') orb.dist = clamp(orb.dist * k, 5, 45); else size = clamp(size / k, .3, 3); };
  gl.onpointerdown = e => { if (picking) { const b = view.getBoundingClientRect(); pickColor(e.clientX - b.left, e.clientY - b.top); return; } closeSheet(); gl.setPointerCapture(e.pointerId); if (comp.visible && !pts.size && !cp.grab) { const b = view.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, c = compAt(); if (Math.hypot(x - c[0], y - c[1]) < Math.max(26, c[2] * 1.15)) { cp.grab = { id: e.pointerId, dx: c[0] - x, dy: c[1] - y }; return; } } pts.set(e.pointerId, [e.clientX, e.clientY]); };
  gl.onpointermove = e => { if (cp.grab && cp.grab.id === e.pointerId) { const b = view.getBoundingClientRect(), p = compRay(e.clientX - b.left + cp.grab.dx, e.clientY - b.top + cp.grab.dy); if (p) compMove(...p); return; } const o = pts.get(e.pointerId); if (!o) return; const n = [e.clientX, e.clientY]; pts.set(e.pointerId, n); if (pts.size === 1) { orb.yaw += (n[0] - o[0]) * (S.mode === '3d' ? -.008 : .008); orb.pitch = clamp(orb.pitch + (n[1] - o[1]) * .008, -1.5, 1.5); } else { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom(pinch / d); pinch = d; } };
  gl.onpointerup = gl.onpointercancel = e => { if (cp.grab && cp.grab.id === e.pointerId) cp.grab = null; pts.delete(e.pointerId); pinch = 0; };
  gl.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(e.deltaY * .001)); }, { passive: false });
  gl.onkeydown = e => { const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!k || !comp.visible) return; e.preventDefault(); compMove(cp.x + k[0] * cp.r * .3, cp.z + k[1] * cp.r * .3); };
  document.addEventListener('visibilitychange', () => { if (!document.hidden && C.on) C.video.play().catch(() => { }); });
  learn(); ui(); R.setAnimationLoop(frame);
  window.App = { S, cp, compAt, compField, compMove, enter, leave, useImage, sampleMagnets, set, choose, orb, redetect, get mags() { return mags; }, get hand() { return hand; }, get rig() { return rig; }, screenUn, place3: (x, z) => { const v = new V3(x, 0, z).applyMatrix4(tabM).project(cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; } };
})();
