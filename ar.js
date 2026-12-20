/* AR: camera + thẻ ArUco số 1 (dùng chung với các bài AR khác), WebXR đặt lên mặt bàn, cảm biến nghiêng. */
(function () {
  const ID = 1, SIZE = 800, FOCAL = .85;                       // FOCAL: tiêu cự ≈ 0,85 × cạnh dài khung hình
  // Mọi khung hình đều được vẽ ra canvas #cam rồi mới phân tích, nên hình vẽ luôn khớp đúng khung hình đang thấy
  const cam = { on: false, seen: -1e9, video: document.createElement('video'), stream: null, facing: 'environment', real: null, frame: 0, still: false, has: false };
  cam.video.playsInline = true; cam.video.muted = true;
  const small = document.createElement('canvas'), sx = small.getContext('2d', { willReadFrequently: true }); let out = null, ox = null, det = null;

  // Tư thế thẻ từ 4 góc ảnh (px, gốc trên trái): vị trí tính theo cạnh thẻ, trục y hướng ra khỏi mặt thẻ
  function pose(c, w, h, f) {
    const U = [[-.5, .5], [.5, .5], [.5, -.5], [-.5, -.5]], A = [];
    c.forEach((p, i) => {
      const x = (p.x - w / 2) / f, y = -(p.y - h / 2) / f, [u, v] = U[i];
      A.push([u, v, 1, 0, 0, 0, -x * u, -x * v, x], [0, 0, 0, u, v, 1, -y * u, -y * v, y]);
    });
    for (let i = 0; i < 8; i++) {                              // khử Gauss–Jordan
      let k = i; for (let r = i + 1; r < 8; r++) if (Math.abs(A[r][i]) > Math.abs(A[k][i])) k = r;
      [A[i], A[k]] = [A[k], A[i]]; if (Math.abs(A[i][i]) < 1e-12) return null;
      for (let r = 0; r < 8; r++) if (r !== i) { const m = A[r][i] / A[i][i]; for (let j = i; j < 9; j++) A[r][j] -= m * A[i][j]; }
    }
    const H = A.map((r, i) => r[8] / r[i]);
    const r1 = new THREE.Vector3(H[0], H[3], -H[6]), r2 = new THREE.Vector3(H[1], H[4], -H[7]), t = new THREE.Vector3(H[2], H[5], -1);
    t.multiplyScalar(2 / (r1.length() + r2.length()));
    r1.normalize(); const up = r1.clone().cross(r2).normalize(), z = r1.clone().cross(up).normalize();
    return { pos: t, quat: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(r1, up, z)) };
  }

  function init(canvas) { out = canvas; ox = out.getContext('2d'); }
  async function startCam(facing) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('Trình duyệt chỉ cho dùng camera khi trang mở qua https hoặc localhost.');
    stopCam(); if (facing) cam.facing = facing; let st;
    try { st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: cam.facing }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false }); }
    catch (e) { throw new Error(e.name === 'NotAllowedError' ? 'Camera đang bị chặn. Hãy cho phép camera ở thanh địa chỉ rồi thử lại.' : e.name === 'NotFoundError' ? 'Không tìm thấy camera trên thiết bị này.' : 'Không mở được camera. Có thể ứng dụng khác đang dùng nó.'); }
    cam.stream = st; cam.video.srcObject = st; await cam.video.play(); cam.on = true; cam.still = false; cam.seen = -1e9;
    cam.real = (st.getVideoTracks()[0].getSettings() || {}).facingMode || null;
  }
  function stopCam() { cam.on = false; cam.has = false; cam.still = false; if (cam.stream) cam.stream.getTracks().forEach(t => t.stop()); cam.stream = null; cam.video.srcObject = null; }
  function size(w, h) { if (out.width !== w || out.height !== h) { out.width = w; out.height = h; } cam.has = true; }
  // Lấy khung hình mới; trả về true nếu hình đã đổi
  function grab() { const v = cam.video; if (cam.still || !cam.on || v.readyState < 2 || !v.videoWidth) return false; size(v.videoWidth, v.videoHeight); ox.drawImage(v, 0, 0); return true; }
  function showImage(img) { const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height, k = Math.min(1, 1600 / Math.max(w, h)); cam.still = true; size(Math.round(w * k), Math.round(h * k)); ox.drawImage(img, 0, 0, out.width, out.height); }
  function shrink(max) { const k = Math.min(1, max / Math.max(out.width, out.height)), w = small.width = Math.round(out.width * k), h = small.height = Math.round(out.height * k); sx.drawImage(out, 0, 0, w, h); return sx.getImageData(0, 0, w, h); }
  function track(now) {
    if (!cam.has || cam.frame++ % 2) return null; det = det || new AR.Detector({ dictionaryName: 'ARUCO_MIP_36h12', maxHammingDistance: 5 });
    const im = shrink(SIZE), m = det.detect(im).find(m => m.id === ID); if (!m) return null;
    const p = pose(m.corners, im.width, im.height, FOCAL * Math.max(im.width, im.height)); if (p) cam.seen = now; return p;
  }
  // Góc nhìn dọc của camera ảo để khớp hình hiển thị kiểu "cover"
  function fovY(W, H) { if (!out || !cam.has) return 50; const s = Math.max(W / out.width, H / out.height); return 2 * Math.atan(H / 2 / (FOCAL * Math.max(out.width, out.height) * s)) * 180 / Math.PI; }

  /* Cảm biến nghiêng: hướng thẳng đứng trong hệ camera, để biết mặt bàn nằm thế nào */
  const tilt = { up: null };
  function onTilt(e) {
    if (e.beta == null || e.gamma == null) return; const r = Math.PI / 180, b = e.beta * r, g = e.gamma * r, x = -Math.cos(b) * Math.sin(g), y = Math.sin(b), z = Math.cos(b) * Math.cos(g), a = ((screen.orientation && screen.orientation.angle) || window.orientation || 0) * r, c = Math.cos(a), s = Math.sin(a), X = x * c - y * s, Y = x * s + y * c;
    const u = cam.real === 'user' ? new THREE.Vector3(-X, Y, -z) : new THREE.Vector3(X, Y, z); if (tilt.up) tilt.up.lerp(u, .25).normalize(); else tilt.up = u.normalize();
  }
  async function startTilt() { try { const D = window.DeviceOrientationEvent; if (!D) return; if (D.requestPermission && await D.requestPermission() !== 'granted') return; window.addEventListener('deviceorientation', onTilt); } catch (e) { /* không có cảm biến: dùng thanh trượt góc nghiêng */ } }
  function stopTilt() { window.removeEventListener('deviceorientation', onTilt); tilt.up = null; }

  const xrOK = () => navigator.xr ? navigator.xr.isSessionSupported('immersive-ar').catch(() => false) : Promise.resolve(false);
  async function startXR(renderer, scene, onEnd) {
    const ses = await navigator.xr.requestSession('immersive-ar', { requiredFeatures: ['hit-test'], optionalFeatures: ['dom-overlay'], domOverlay: { root: document.body } });
    const ring = new THREE.Mesh(new THREE.RingGeometry(.08, .095, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    ring.matrixAutoUpdate = false; ring.visible = false; scene.add(ring);
    ses.addEventListener('end', () => { scene.remove(ring); onEnd(); });
    try {
      renderer.xr.setReferenceSpaceType('local'); await renderer.xr.setSession(ses);
      const src = await ses.requestHitTestSource({ space: await ses.requestReferenceSpace('viewer') });
      return {
        ses, end: () => ses.end(), overlay: !!ses.domOverlayState, spot: () => ring.visible ? new THREE.Vector3().setFromMatrixPosition(ring.matrix) : null,
        frame(f, placed) {
          const hit = f.getHitTestResults(src)[0], p = hit && hit.getPose(renderer.xr.getReferenceSpace());
          ring.visible = !!p && !placed; if (p) ring.matrix.fromArray(p.transform.matrix); return !!p;
        }
      };
    } catch (e) { ses.end(); throw e; }
  }
  window.ARKit = { init, pose, startCam, stopCam, grab, showImage, shrink, track, fovY, cam, tilt, startTilt, stopTilt, xrOK, startXR, FOCAL };
})();
