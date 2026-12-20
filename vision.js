/* Nhận nam châm thật từ màu hai cực (mặc định N đỏ, S xanh). Không cần thẻ, không cần mạng.
   unproject(x, y) đổi điểm ảnh sang toạ độ trên mặt bàn nên hình dạng được đo đúng cả khi máy nghiêng. */
(function (root) {
  const COLORS = { n: { h: 356, tol: 17, s: .48, v: .2 }, s: { h: 215, tol: 32, s: .36, v: .14 } };
  const hdist = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
  function hsv(r, g, b) { const M = Math.max(r, g, b), c = M - Math.min(r, g, b); return [c ? (M === r ? 60 * ((g - b) / c + 6) : M === g ? 60 * ((b - r) / c + 2) : 60 * ((r - g) / c + 4)) % 360 : 0, M ? c / M : 0, M / 255]; }

  function blobs(img, C) {
    const { data: d, width: w, height: h } = img, n = w * h, cls = new Uint8Array(n), lab = new Int16Array(n), list = [null], min = n * .0007;
    for (let i = 0, j = 0; i < n; i++, j += 4) {
      const r = d[j], g = d[j + 1], b = d[j + 2], M = Math.max(r, g, b); if (M - Math.min(r, g, b) < 34) continue;
      const [H, S, V] = hsv(r, g, b); if (S > C.n.s && V > C.n.v && hdist(H, C.n.h) < C.n.tol) cls[i] = 1; else if (S > C.s.s && V > C.s.v && hdist(H, C.s.h) < C.s.tol) cls[i] = 2;
    }
    const st = new Int32Array(n);
    for (let i = 0; i < n; i++) {
      if (!cls[i] || lab[i]) continue; const c = cls[i], id = list.length, px = []; let t = 0; st[t++] = i; lab[i] = id;
      while (t) { const p = st[--t], x = p % w; px.push(p); if (x && cls[p - 1] === c && !lab[p - 1]) { lab[p - 1] = id; st[t++] = p - 1; } if (x < w - 1 && cls[p + 1] === c && !lab[p + 1]) { lab[p + 1] = id; st[t++] = p + 1; } if (p >= w && cls[p - w] === c && !lab[p - w]) { lab[p - w] = id; st[t++] = p - w; } if (p < n - w && cls[p + w] === c && !lab[p + w]) { lab[p + w] = id; st[t++] = p + w; } }
      if (px.length < min) { for (const p of px) lab[p] = -1; } else if (list.length < 30) list.push({ id, c, px }); else for (const p of px) lab[p] = -1;
    }
    return { lab, list, w, h };
  }

  // Ghép mỗi vệt N với một vệt S chạm nhau, sao cho ghép được nhiều nhất rồi mới xét độ dài chỗ chạm
  function pairs({ lab, list, w, h }) {
    const T = new Map(), reach = [2, 5, 9].map(k => Math.max(1, Math.round(k * w / 360)));
    for (const b of list) if (b && b.c === 1) for (const p of b.px) { const x = p % w, y = (p / w) | 0;
      for (const k of reach) for (const [a, c] of [[k, 0], [-k, 0], [0, k], [0, -k]]) { const X = x + a, Y = y + c; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const q = lab[Y * w + X]; if (q > 0 && list[q].c === 2) { const key = b.id * 100 + q, t = T.get(key) || { n: b, s: list[q], k: 0, x: 0, y: 0 }; t.k++; t.x += x + a / 2; t.y += y + c / 2; T.set(key, t); } } }
    const E = [...T.values()].filter(t => { const r = t.n.px.length / t.s.px.length; t.q = t.k / Math.sqrt(Math.min(t.n.px.length, t.s.px.length)); return t.q > .9 && r > .22 && r < 4.5; }).sort((a, b) => b.q - a.q).slice(0, 14);
    let best = [], bs = -1; const used = new Set();
    (function go(i, cur, s) { if (s > bs) { bs = s; best = cur.slice(); } for (let j = i; j < E.length; j++) { const e = E[j]; if (used.has(e.n) || used.has(e.s)) continue; used.add(e.n); used.add(e.s); cur.push(e); go(j + 1, cur, s + 100 + e.q); cur.pop(); used.delete(e.n); used.delete(e.s); } })(0, [], 0);
    return best;
  }

  const span = (P, ux, uz) => { const t = P.map(p => p[0] * ux + p[1] * uz).sort((a, b) => a - b), n = t.length; return [t[(n * .012) | 0], t[Math.min(n - 1, (n * .988) | 0)]]; };
  function fit(e, w, un) {
    const take = b => { const s = Math.max(1, (b.px.length / 700) | 0), P = []; let A = 0, X = 0, Z = 0; for (let i = 0; i < b.px.length; i += s) { const x = b.px[i] % w, y = (b.px[i] / w) | 0, p = un(x, y), q = un(x + 1, y), r = un(x, y + 1); if (!p || !q || !r) continue; P.push(p); A += s * Math.abs((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])); X += p[0]; Z += p[1]; } return { P, A, c: [X / P.length, Z / P.length] }; };
    const N = take(e.n), S = take(e.s), K = un(e.x / e.k, e.y / e.k); if (!K || N.P.length < 12 || S.P.length < 12) return null;
    let ux = N.c[0] - S.c[0], uz = N.c[1] - S.c[1]; const D = Math.hypot(ux, uz); ux /= D; uz /= D;
    const mx = (N.c[0] + S.c[0]) / 2 - K[0], mz = (N.c[1] + S.c[1]) / 2 - K[1], off = mx * -uz + mz * ux, P = N.P.concat(S.P);
    if (Math.abs(off) / D > .24) {                             // hai nửa nằm lệch hẳn về một phía chỗ nối: chữ U
      const sg = Math.sign(off), ex = -uz * sg, ez = ux * sg, [e0, e1] = span(P, ex, ez), [v0, v1] = span(P, ux, uz), V = v1 - v0, H = e1 - e0, L = Math.max(.05 * V, H - V / 2), A = N.A + S.A;
      let W = V * .25; for (let i = 0; i < 25; i++) W = (W + A / (2 * L + Math.PI * (V - W) / 2)) / 2; W = Math.min(Math.max(W, V * .12), V * .42);
      const R = (V - W) / 2, c = e1 - L, m = (v0 + v1) / 2, a = Math.atan2(-ez, ex);
      return { type: 'U', x: c * ex + m * ux, z: c * ez + m * uz, a, L, W, T: W, R, p: -(Math.sin(a) * ux + Math.cos(a) * uz) > 0 ? 1 : -1 };
    }
    let X = 0, Z = 0, xx = 0, zz = 0, xz = 0; for (const p of P) { X += p[0]; Z += p[1]; } X /= P.length; Z /= P.length; for (const p of P) { const a = p[0] - X, b = p[1] - Z; xx += a * a; zz += b * b; xz += a * b; }
    const t = Math.atan2(2 * xz, xx - zz) / 2; let ax = Math.cos(t), az = Math.sin(t); const k = ax * ux + az * uz; if (Math.abs(k) < .85) { ax = ux; az = uz; } else if (k < 0) { ax = -ax; az = -az; }
    const [l0, l1] = span(P, ax, az), [w0, w1] = span(P, -az, ax), L = l1 - l0, W = w1 - w0, c = (l0 + l1) / 2, m = (w0 + w1) / 2; if ((N.A + S.A) / (L * W) < .5) return null;
    return { type: 'bar', x: c * ax - m * az, z: c * az + m * ax, a: Math.atan2(-az, ax), L, W, T: W * .8, p: 1 };
  }
  function detect(img, C, un) { const b = blobs(img, C); return pairs(b).map(e => fit(e, b.w, un)).filter(Boolean); }
  const api = { COLORS, detect, hsv };
  if (typeof module !== 'undefined') module.exports = api; else root.Vision = api;
})(this);
