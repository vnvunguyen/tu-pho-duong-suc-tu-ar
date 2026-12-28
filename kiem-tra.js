// Kiểm tra phần vật lí và phần nhận nam châm: node kiem-tra.js
const P = require('./physics.js'), V = require('./vision.js'), assert = require('assert'); let n = 0;
const ok = (t, c, x = '') => { assert(c, t + ' ' + x); n++; console.log('✓', t, x); };
const near = (a, b, e) => Math.abs(a - b) <= e;
const bar = { type: 'bar', x: 0, z: 0, a: 0, L: 6, W: 1.2, T: .8, p: 1 }, U = { type: 'U', x: 0, z: 0, a: 0, L: 3, W: 1, T: 1, R: 1.4, p: 1 }, B = (m, x, y, z) => P.magnetB([].concat(m), x, y, z, [0, 0, 0]);

// Từ thông qua mặt kín bao một cực phải bằng 0 (đường sức khép kín)
function flux(m, c, h) { let s = 0; const N = 225; for (let k = 0; k < 3; k++) for (const d of [-1, 1]) for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const p = [0, 0, 0]; p[k] = d * h; p[(k + 1) % 3] = h * (2 * (i + .5) / N - 1); p[(k + 2) % 3] = h * (2 * (j + .5) / N - 1); s += d * B(m, c[0] + p[0], c[1] + p[1], c[2] + p[2])[k] * 4 * h * h / N / N; } return s; }
ok('Nam châm thẳng: từ thông qua mặt kín = 0', near(flux(bar, [3, 0, 0], 1.5), 0, .02), flux(bar, [3, 0, 0], 1.5).toFixed(4));
ok('Nam châm U: từ thông qua mặt kín = 0', near(flux(U, [3, 0, -1.4], .9), 0, .02), flux(U, [3, 0, -1.4], .9).toFixed(4));
ok('Ngoài cực N, B hướng ra; trong thân, B từ S sang N', B(bar, 3.5, 0, 0)[0] > 0 && B(bar, 0, 0, 0)[0] > .8 && B(bar, 0, 0, 2)[0] < 0);
ok('Giữa hai cực chữ U, B hướng từ N sang S', B(U, 2.9, 0, 0)[2] > 0);
for (const [t, m] of [['thẳng', bar], ['chữ U', U]]) { const l = P.traceMagnets([m], { rings: 4, spokes: 8 }), c = l.filter(x => x.closed); ok(`Nam châm ${t}: đường sức khép kín`, c.length > l.length * .7 && Math.max(...c.map(x => x.gap)) < .1, `${c.length}/${l.length}, hở lớn nhất ${Math.max(...c.map(x => x.gap)).toFixed(3)}`); }
const two = [bar, { ...bar, x: 1, z: 5, a: 1 }, { ...U, x: -7 }], t0 = Date.now(), l2 = P.traceMagnets(two, { rings: 3, spokes: 6 }); ok('Ba nam châm: có đường khép kín', l2.filter(x => x.closed).length > 10, `${l2.length} đường, ${Date.now() - t0} ms`);

const o = P.coilB({ type: 'loop', R: 2 }, 0, 0, [0, 0]); ok('Tâm vòng dây: B = μ0I/2R', near(o[1], Math.PI / 2, 1e-6));
const ax = P.coilB({ type: 'loop', R: 2 }, 0, 3, [0, 0]); ok('Trên trục vòng dây', near(ax[1], Math.PI * 4 / Math.pow(13, 1.5), 1e-6));
const far = P.coilB({ type: 'loop', R: 1 }, 40, 0, [0, 0]); ok('Xa vòng dây: như lưỡng cực', near(far[1] * 64000 / (-Math.PI / 2), 1, .01));
const s = P.coilB({ type: 'coil', R: .5, H: 40, N: 400 }, .2, 0, [0, 0]); ok('Trong ống dây dài: B = μ0nI', near(s[1] / (2 * Math.PI * 10), 1, .01));
const L = P.traceCurrent({ type: 'coil', R: 1, H: 4, N: 10 }, { spokes: 4, fr: [.5, .7, .9], far: 12, I: 1 }); ok('Ống dây: đường sức khép kín', L.filter(x => x.closed).length >= 8, L.filter(x => x.closed).length + '/' + L.length);
const w = P.traceCurrent({ type: 'wire' }, { planar: true, radii: [1], I: 1 })[0].pts; ok('Dây thẳng: B quay thuận theo quy tắc nắm tay phải', w[0][2] * w[1][0] - w[0][0] * w[1][2] > 0);

// Hai nam châm thẳng đối diện nhau
for (const gap of [.38, 1.52, 4.94]) {
  const two = same => [-1, 1].map(s => ({ type: 'bar', x: s * (gap / 2 + 1.9), z: 0, a: 0, L: 3.8, W: 1.1, T: .8, p: s > 0 && same ? -1 : 1 })), nn = two(true), ns = two(false);
  ok('Hai cực N đối diện, khe ' + gap + ': B ở giữa bằng 0', Math.hypot(...B(nn, 0, 0, 0)) < 1e-9);
  ok('  trái cực: B trong khe hướng N sang S, mạnh hơn một thanh', B(ns, 0, 0, 0)[0] > 1.9 * B(ns[0], 0, 0, 0)[0]);
  const cross = l => l.some((l) => l.pts.some((p, i) => i && l.pts[i - 1][0] * p[0] < 0 && Math.hypot(p[1], p[2]) < .6)), t = Date.now(), a = P.traceMagnets(nn, { rings: 3, spokes: 8, far: 3.5 }), b = P.traceMagnets(ns, { rings: 3, spokes: 8, far: 3.5 });
  const ax = a.filter(l => !l.closed); ok('  đường trên trục dừng ở điểm B = 0, đối xứng hai bên', ax.length === 2 && ax.every(l => l.pts.every(p => Math.hypot(p[1], p[2]) < .05)), ax.length + ' đường');
  ok('  cùng cực không có đường nối qua khe, trái cực thì có', !cross(a) && cross(b), a.filter(l => l.closed).length + '/' + a.length + ' và ' + b.filter(l => l.closed).length + '/' + b.length + ' khép kín, ' + (Date.now() - t) + ' ms');
}

// Kim nam châm: B dùng cho kim phải trùng tiếp tuyến của đường sức đã vẽ
for (const c of [{ type: 'wire' }, { type: 'loop', R: 1.7 }, { type: 'coil', R: 1.1, H: 5.4, N: 10 }]) for (const p of [1, -1]) {
  let m = 1; for (const l of P.traceCurrent(c, { spokes: 4, I: p, far: 11, fr: [.6, .8], levels: [0], radii: [1, 2] })) for (let i = 1; i < l.pts.length - 1; i++) { const a = l.pts[i - 1], q = l.pts[i], e = l.pts[i + 1], t = e.map((v, k) => v - a[k]), b = P.currentB(c, p, ...q); m = Math.min(m, (t[0] * b[0] + t[1] * b[1] + t[2] * b[2]) / Math.hypot(...t) / Math.hypot(...b)); }
  ok('Kim nam châm theo đường sức, ' + c.type + (p > 0 ? '' : ' đảo chiều'), m > .95, 'cos nhỏ nhất ' + m.toFixed(3));
}

// Nhận nam châm từ ảnh vẽ sẵn
{
  const W = 360, H = 270, d = new Uint8ClampedArray(W * H * 4).fill(190);
  const draw = (m) => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const l = P.toLocal(m, x, y); if (P.inBody(m, l[0], 0, l[1])) { const N = (m.type === 'bar' ? l[0] > 0 : l[1] < 0) === (m.p > 0), i = (y * W + x) * 4; d.set(N ? [205, 35, 40, 255] : [30, 80, 190, 255], i); } } };
  const real = [{ type: 'bar', x: 90, z: 70, a: .6, L: 110, W: 24, T: 20, p: 1 }, { type: 'bar', x: 100, z: 200, a: 2.7, L: 120, W: 26, T: 20, p: 1 }, { type: 'U', x: 260, z: 130, a: -1.1, L: 60, W: 20, T: 20, R: 26, p: 1 }, { type: 'U', x: 285, z: 230, a: 2.9, L: 40, W: 14, T: 14, R: 20, p: -1 }]; real.forEach(draw);
  const t = Date.now(), f = V.detect({ data: d, width: W, height: H }, V.COLORS, (x, y) => [x, y]); ok('Nhận đủ 4 nam châm', f.length === 4, `${Date.now() - t} ms`);
  for (const m of real) {
    const c = P.toWorld(m, m.type === 'bar' ? 0 : 20, 0), g = f.slice().sort((a, b) => Math.hypot(a.x - m.x, a.z - m.z) - Math.hypot(b.x - m.x, b.z - m.z))[0];
    const dir = q => { const n = q.type === 'bar' ? P.toWorld(q, q.p * q.L / 2, 0) : P.toWorld(q, q.L, -q.p * q.R); return n; }, e = Math.hypot(...dir(g).map((v, i) => v - dir(m)[i]));
    ok(`  ${m.type} đúng loại, đúng cực N`, g.type === m.type && e < 12, `lệch ${e.toFixed(1)} px; L ${g.L.toFixed(0)}/${m.L}, W ${g.W.toFixed(0)}/${m.W}`);
  }
}
// Camera nghiêng 40°: ảnh bị phối cảnh, phải đo lại đúng hình trên mặt bàn
{
  const W = 360, H = 270, f = .85 * W, a = 40 * Math.PI / 180, D = 10, N = [0, Math.sin(a), Math.cos(a)], Z = [0, -Math.cos(a), Math.sin(a)];
  const un = (x, y) => { const d = [(x - W / 2) / f, -(y - H / 2) / f, -1], t = -D * N[2] / (d[1] * N[1] - N[2]); return [t * d[0], t * d[1] * Z[1] + (D - t) * Z[2]]; };
  const real = [{ type: 'bar', x: -2.2, z: 1.2, a: .5, L: 3, W: .6, T: .5, p: 1 }, { type: 'U', x: 2, z: -1, a: 2.2, L: 1.5, W: .55, T: .5, R: .8, p: 1 }], d = new Uint8ClampedArray(W * H * 4).fill(190);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const q = un(x, y); for (const m of real) { const l = P.toLocal(m, q[0], q[1]); if (P.inBody(m, l[0], 0, l[1])) d.set((m.type === 'bar' ? l[0] > 0 : l[1] < 0) ? [205, 35, 40, 255] : [30, 80, 190, 255], (y * W + x) * 4); } }
  const g = V.detect({ data: d, width: W, height: H }, V.COLORS, un);
  for (const m of real) { const q = g.find(v => v.type === m.type), e = q ? Math.hypot(q.x - m.x, q.z - m.z) : 9, t = q ? Math.abs(Math.atan2(Math.sin(q.a - m.a), Math.cos(q.a - m.a))) : 9; ok('Camera nghiêng 40°, ' + m.type, e < .2 && t < .1 && q.p === 1, 'lệch ' + e.toFixed(2) + ', góc ' + (t * 57.3).toFixed(1) + '°'); }
}
console.log(n + ' phép kiểm tra đạt');
