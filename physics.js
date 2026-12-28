/* Vật lí từ trường, không phụ thuộc trình duyệt (kiem-tra.js chạy lại bằng node).
   Nam châm: từ hoá đều dọc thân, nên chỉ có "từ tích" trên hai mặt cực; B/μ0 = H + M cho đường sức khép kín qua thân.
   Dòng điện: vòng dây tính bằng tích phân elip; ống dây là nhiều vòng cộng lại. Mọi nguồn lấy trục +y làm trục dòng/trục ống. */
(function (root) {
  const K4 = 4 * Math.PI, hyp = Math.hypot;

  // Mặt cực chữ nhật vuông góc trục x, nửa cạnh b (theo y), c (theo z), mật độ ±1. Cộng H vào o.
  function sheet(x, y, z, b, c, q, o) {
    const r2 = x * x + y * y + z * z;
    if (r2 > 40 * (b * b + c * c)) { const k = q * 4 * b * c / (K4 * r2 * Math.sqrt(r2)); o[0] += k * x; o[1] += k * y; o[2] += k * z; return; }
    let hx = 0, hy = 0, hz = 0; const e = 1e-9 * (b * b + c * c), X = Math.abs(x) < 1e-9 ? 1e-9 : x;
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      const u = i ? y - b : y + b, v = j ? z - c : z + c, s = i === j ? 1 : -1, r = Math.sqrt(X * X + u * u + v * v);
      hx += s * Math.atan(u * v / (X * r));
      hy -= s * (v >= 0 ? Math.log(v + r) : Math.log((X * X + u * u + e) / (r - v)));
      hz -= s * (u >= 0 ? Math.log(u + r) : Math.log((X * X + v * v + e) / (r - u)));
    }
    const k = q / K4; o[0] += k * hx; o[1] += k * hy; o[2] += k * hz;
  }

  /* Nam châm: {type:'bar'|'U', x, z, a, L, W, T, R, p}. Nằm trong mặt phẳng y = 0, xoay góc a quanh y, p = ±1 đảo cực.
     bar: tâm ở gốc, cực N phía +x. U: tâm cung ở gốc, hai chân dài L theo +x, cực N ở chân z = -R. */
  const toLocal = (m, x, z) => { const c = Math.cos(m.a), s = Math.sin(m.a), dx = x - m.x, dz = z - m.z; return [dx * c - dz * s, dx * s + dz * c]; };
  const toWorld = (m, x, z) => { const c = Math.cos(m.a), s = Math.sin(m.a); return [m.x + x * c + z * s, m.z - x * s + z * c]; };
  function inBody(m, x, y, z, g = 0) {                        // x, z trong hệ của nam châm; trả về hướng từ hoá
    if (Math.abs(y) > m.T / 2 + g) return null; const w = m.W / 2 + g;
    if (m.type === 'bar') return Math.abs(x) <= m.L / 2 + g && Math.abs(z) <= w ? [1, 0] : null;
    if (x >= 0) { if (x > m.L + g) return null; return Math.abs(z + m.R) <= w ? [1, 0] : Math.abs(z - m.R) <= w ? [-1, 0] : null; }
    const r = hyp(x, z); return Math.abs(r - m.R) <= w ? [-z / r, x / r] : null;
  }
  const isInside = (ms, x, y, z, g) => ms.some(m => { const l = toLocal(m, x, z); return !!inBody(m, l[0], y, l[1], g); });
  const tmp = [0, 0, 0];
  function magnetB(ms, x, y, z, o) {
    o[0] = o[1] = o[2] = 0;
    for (const m of ms) {
      const c = Math.cos(m.a), s = Math.sin(m.a), dx = x - m.x, dz = z - m.z, lx = dx * c - dz * s, lz = dx * s + dz * c, b = m.T / 2, w = m.W / 2;
      tmp[0] = tmp[1] = tmp[2] = 0;
      if (m.type === 'bar') { sheet(lx - m.L / 2, y, lz, b, w, 1, tmp); sheet(lx + m.L / 2, y, lz, b, w, -1, tmp); }
      else { sheet(lx - m.L, y, lz + m.R, b, w, 1, tmp); sheet(lx - m.L, y, lz - m.R, b, w, -1, tmp); }
      const M = inBody(m, lx, y, lz); if (M) { tmp[0] += M[0]; tmp[2] += M[1]; }
      o[0] += m.p * (tmp[0] * c + tmp[2] * s); o[1] += m.p * tmp[1]; o[2] += m.p * (-tmp[0] * s + tmp[2] * c);
    }
    return o;
  }

  const size = m => m.type === 'bar' ? m.L : m.L + m.R + m.W / 2 + 2 * m.R;
  // Vẽ các đường sức của một nhóm nam châm. opt: {planar, rings, spokes, far, upper: chỉ vẽ nửa trên mặt bàn}
  function traceMagnets(ms, opt) {
    const out = [], used = ms.map(() => []), a = [0, 0, 0], S = ms.map(size), big = Math.max(...S, 1e-6), far = (opt.far || 4) * big;
    let cx = 0, cz = 0; ms.forEach(m => { cx += m.x / ms.length; cz += m.z / ms.length; });
    const spread = Math.max(...ms.map(m => hyp(m.x - cx, m.z - cz)));
    const dir = (x, y, z, d) => { magnetB(ms, x, y, z, a); const n = hyp(a[0], a[1], a[2]) || 1; return [d * a[0] / n, d * a[1] / n, d * a[2] / n]; };
    const step = (p, h, d) => {
      const [x, y, z] = p, k1 = dir(x, y, z, d), k2 = dir(x + h / 2 * k1[0], y + h / 2 * k1[1], z + h / 2 * k1[2], d), k3 = dir(x + h / 2 * k2[0], y + h / 2 * k2[1], z + h / 2 * k2[2], d), k4 = dir(x + h * k3[0], y + h * k3[1], z + h * k3[2], d);
      return [0, 1, 2].map(i => p[i] + h / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
    };
    const stepSize = p => { let h = 1e9; ms.forEach((m, i) => { const l = toLocal(m, p[0], p[2]), q = m.type === 'bar' ? hyp(Math.abs(l[0]) - m.L / 2, p[1], l[1]) : hyp(l[0] - m.L, p[1], Math.abs(l[1]) - m.R); h = Math.min(h, Math.max(m.W * (ms.length > 1 && Math.abs(l[0]) > m.L / 2 ? .05 : .13), Math.min(q * .16, S[i] * .2))); }); return h; };
    // Tiết diện gieo: bar ở x = 0, U ở sát mặt cực của nhánh z âm. Trả về toạ độ qua mặt tiết diện (f: khoảng có dấu tới mặt đó).
    const cut = (m, p) => { const [x, z] = toLocal(m, p[0], p[2]); return m.type === 'bar' ? { f: x, t: z, y: p[1], ok: Math.abs(z) <= m.W * .52 && Math.abs(p[1]) <= m.T * .52 } : { f: x - m.L * .94, t: z + m.R, y: p[1], ok: Math.abs(z + m.R) <= m.W * .52 && Math.abs(p[1]) <= m.T * .52 }; };
    function run(seed, home, d) {
      const pts = [seed]; let p = seed, prev = ms.map(m => cut(m, p)), hits = [];
      for (let n = 0; n < 900; n++) {
        const h = stepSize(p);
        if (ms.length > 1 && n > 2) {                          // bước tới sẽ vượt qua điểm B = 0, nơi đường sức không có chiều xác định: dừng tại đó
          const u = dir(...p, d), B0 = hyp(...a), v = dir(p[0] + h * u[0], p[1] + h * u[1], p[2] + h * u[2], d);
          if (B0 < .12 && u[0] * v[0] + u[1] * v[1] + u[2] * v[2] < .5) return { pts, end: 'null', hits };
        }
        const q = step(p, h, d);
        for (let i = 0; i < ms.length; i++) {
          const c = cut(ms[i], q), b = prev[i]; prev[i] = c;
          if (n > 2 && c.ok && b.ok && b.f * c.f <= 0 && b.f !== c.f) {
            const k = b.f / (b.f - c.f), e = p.map((v, j) => v + k * (q[j] - v));
            if (i === home) { pts.push(e); return { pts, end: 'closed', hits }; }
            hits.push([i, b.t + k * (c.t - b.t), b.y + k * (c.y - b.y)]);
          }
        }
        pts.push(q); p = q;
        if (hyp(p[0] - cx, p[1], p[2] - cz) > far + spread) return { pts, end: 'far', hits };
      }
      return { pts, end: 'lost', hits };
    }
    const nr = opt.rings, ns = opt.planar ? 2 : opt.spokes;
    ms.forEach((m, i) => {
      const seeds = [[0, 0]];
      for (let k = 0; k < nr; k++) for (let j = 0; j < ns; j++) {
        const f = m.type === 'bar' ? .62 + .35 * (k + .5) / nr : .9 * (k + .6) / nr, t = 2 * Math.PI * (j + (opt.planar ? 0 : (k % 2) * .5)) / ns; seeds.push([f * m.W / 2 * Math.cos(t), f * m.T / 2 * Math.sin(t)]);
      }
      for (const [t, y0] of seeds) {
        const y = Math.abs(y0) < 1e-9 ? 0 : y0; if (opt.upper && y < 0) continue;
        if (used[i].some(u => hyp((u[0] - t) / m.W, (u[1] - y) / m.T) < .2 / Math.max(2, nr))) continue;
        const l = m.type === 'bar' ? toWorld(m, 0, t) : toWorld(m, m.L * .94, t - m.R), seed = [l[0], y, l[1]];
        const r = run(seed, i, 1); if (r.end === 'lost') continue;
        let pts = r.pts, closed = r.end === 'closed';
        if (closed) {                                          // dồn sai số nhỏ khi về tới chỗ xuất phát
          const e = pts[pts.length - 1], g = seed.map((v, j) => v - e[j]), n = pts.length - 1;
          pts = pts.map((p, q) => p.map((v, j) => v + g[j] * q / n)); pts.pop(); r.gap = hyp(...g);
        } else { const b = run(seed, i, -1); if (b.end === 'lost') continue; pts = b.pts.slice(1).reverse().concat(pts); r.hits.push(...b.hits); if (b.end === 'closed') continue; }
        for (const [k, u, v] of r.hits) used[k].push([u, v]);
        used[i].push([t, y]);
        out.push({ pts, closed, gap: r.gap || 0, inside: pts.map(p => isInside(ms, p[0], p[1], p[2])) });
      }
    });
    return out;
  }

  /* Dòng điện. {type:'wire'} | {type:'loop', R} | {type:'coil', R, H, N}. I > 0: dây thẳng theo +y; vòng và ống quay thuận quanh +y. */
  function ringB(R, r, y, o) {                                 // B của một vòng tại (r, y), đơn vị μ0 I/2π; cộng vào o = [Br, By]
    const p = (R + r) * (R + r) + y * y, q = (R - r) * (R - r) + y * y + 1e-12; let a = 1, g = Math.sqrt(q / p), c2 = 1 - q / p, s = c2 / 2, n = 1;
    for (let i = 0; i < 8; i++) { const an = (a + g) / 2, c = (a - g) / 2; g = Math.sqrt(a * g); a = an; s += n * c * c; n *= 2; if (c < 1e-12) break; }
    const K = Math.PI / (2 * a), E = K * (1 - s), w = 1 / Math.sqrt(p);
    o[1] += w * (K + (R * R - r * r - y * y) / q * E);
    if (r > 1e-9) o[0] += w * y / r * (-K + (R * R + r * r + y * y) / q * E);
  }
  const turns = c => c.type === 'loop' ? [0] : Array.from({ length: c.N }, (_, i) => -c.H / 2 + (i + .5) * c.H / c.N);
  function coilB(c, r, y, o) { o[0] = o[1] = 0; const s = Math.sign(r) || 1; for (const t of turns(c)) ringB(c.R, Math.abs(r), y - t, o); o[0] *= s; return o; }
  // B của dòng điện tại điểm (x, y, z), trục nguồn là +y, dấu theo p
  function currentB(c, p, x, y, z) {
    const q = Math.hypot(x, z); if (c.type === 'wire') { const k = p / (q * q + 1e-9); return [k * z, 0, -k * x]; }
    const b = coilB(c, q, y, [0, 0]); return [q ? p * b[0] * x / q : 0, p * b[1], q ? p * b[0] * z / q : 0];
  }
  // Nửa đường sức từ mặt giữa ra ngoài; nửa kia là ảnh đối xứng nên đường khép kín chính xác
  function traceCoil(c, fr, far) {
    const b = [0, 0], d = (r, y) => { coilB(c, r, y, b); const n = hyp(b[0], b[1]); return [b[0] / n, b[1] / n]; }, ys = turns(c), pts = [[fr * c.R, 0]];
    let [r, y] = pts[0];
    for (let i = 0; i < 1500; i++) {
      let q = 1e9; for (const t of ys) q = Math.min(q, hyp(r - c.R, y - t));
      const h = Math.max(.012 * c.R, Math.min(.12 * q, .3 * c.R)), k1 = d(r, y), k2 = d(r + h / 2 * k1[0], y + h / 2 * k1[1]), k3 = d(r + h / 2 * k2[0], y + h / 2 * k2[1]), k4 = d(r + h * k3[0], y + h * k3[1]);
      const nr = r + h / 6 * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]), ny = y + h / 6 * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]);
      if (ny <= 0 && i > 1) { const k = y / (y - ny); pts.push([r + k * (nr - r), 0]); return { half: pts, closed: true }; }
      pts.push([r = nr, y = ny]); if (hyp(r, y) > far) return { half: pts, closed: false };
    }
    return { half: pts, closed: false };
  }
  function traceCurrent(c, opt) {
    const out = [], ns = opt.planar ? 2 : opt.spokes;
    const put = (r, t, y) => [r * Math.sin(t), y, r * Math.cos(t)];
    if (c.type === 'wire') {
      for (const y of opt.planar ? [0] : opt.levels) for (const r of opt.radii) { const n = 72; out.push({ closed: true, inside: [], pts: Array.from({ length: n }, (_, i) => put(r, 2 * Math.PI * i / n, y)) }); }
    } else {
      const H = (c.H || 0) / 2 + opt.far; out.push({ closed: false, inside: [], pts: Array.from({ length: 41 }, (_, i) => [0, -H + 2 * H * i / 40, 0]) });
      for (const f of opt.fr) {
        const l = traceCoil(c, f, opt.far + (c.H || 0) / 2); let prof = l.half;
        prof = l.closed ? prof.concat(prof.slice(1, -1).reverse().map(([r, y]) => [r, -y])) : prof.slice(1).reverse().map(([r, y]) => [r, -y]).concat(prof);
        for (let j = 0; j < ns; j++) out.push({ closed: l.closed, inside: [], pts: prof.map(([r, y]) => put(r, 2 * Math.PI * j / ns, y)) });
      }
    }
    if (opt.I < 0) out.forEach(l => l.pts.reverse());
    return out;
  }
  // Độ lớn B tính bằng tesla, đơn vị SI
  const teslaWire = (I, r) => 2e-7 * I / r, teslaLoop = (I, R) => 2e-7 * Math.PI * I / R, teslaCoil = (I, n) => 4e-7 * Math.PI * n * I;

  const api = { magnetB, traceMagnets, isInside, inBody, toLocal, toWorld, size, coilB, currentB, traceCoil, traceCurrent, teslaWire, teslaLoop, teslaCoil };
  if (typeof module !== 'undefined') module.exports = api; else root.Phys = api;
})(this);
