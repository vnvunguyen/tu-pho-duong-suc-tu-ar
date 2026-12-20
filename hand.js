/* Nhận bàn tay thật bằng MediaPipe Hand Landmarker, chạy ngay trên máy (ảnh camera không gửi đi đâu). */
(function () {
  let mk = null, loading = null, last = 0; const V3 = THREE.Vector3;
  async function load() {
    if (mk) return mk; if (loading) return loading;
    return loading = (async () => {
      const M = await import('./lib/mediapipe/vision_bundle.mjs'), base = new URL('lib/mediapipe/', document.baseURI).href, fs = await M.FilesetResolver.forVisionTasks(base + 'wasm');
      const make = delegate => M.HandLandmarker.createFromOptions(fs, { baseOptions: { modelAssetPath: base + 'hand_landmarker.task', delegate }, runningMode: 'VIDEO', numHands: 1, minHandDetectionConfidence: .5, minTrackingConfidence: .5 });
      try { mk = await make('GPU'); } catch (e) { mk = await make('CPU'); } return mk;
    })().catch(e => { loading = null; throw e; });
  }
  const mean = (P, ...i) => i.reduce((s, k) => s.add(P[k]), new V3()).divideScalar(i.length);
  /* Đưa 21 điểm về không gian camera ảo (mặt phẳng z = -Z0) rồi suy ra:
     axis: trục nắm tay theo ngón cái; right: tay phải; fist: bốn ngón khum, ngón cái duỗi. */
  function detect(canvas, focal, Z0 = 10) {
    if (!mk) return null; last = Math.max(last + 1, performance.now()); const r = mk.detectForVideo(canvas, last); if (!r.landmarks.length) return null;
    const w = canvas.width, h = canvas.height, k = Z0 / (focal * Math.max(w, h)), L = r.landmarks[0], P = L.map(p => new V3((p.x - .5) * w * k, -(p.y - .5) * h * k, -Z0 - p.z * w * k));
    const H = (r.handedness || r.handednesses)[0][0], width = Math.max(P[5].distanceTo(P[17]), P[0].distanceTo(P[9]) * .75);
    // Đã đối chiếu với ảnh mẫu tay phải và tay trái: với ảnh không lật gương, nhãn của mô hình là đúng
    const right = H.categoryName === 'Right';
    const across = P[5].clone().sub(P[17]).normalize(), thumb = P[4].clone().sub(P[2]).normalize(), axis = across.clone().multiplyScalar(.45).add(thumb).normalize();
    const bend = [5, 9, 13, 17].map(i => P[i + 1].clone().sub(P[i]).angleTo(P[i + 3].clone().sub(P[i + 1]))), curled = bend.filter(b => b > 1).length >= 3;
    const straight = P[3].clone().sub(P[2]).angleTo(P[4].clone().sub(P[3])) < .9 && P[4].distanceTo(P[6]) > width * .45 && thumb.angleTo(across) < 1.25;
    const centre = mean(P, 5, 9, 13, 17, 6, 10, 14, 18, 8, 12, 16, 20);
    return { P, axis, centre, width, right, score: H.score, fist: curled && straight, curled, straight };
  }
  window.Hand = { load, detect, get ready() { return !!mk; } };
})();
