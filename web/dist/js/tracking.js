const CONNECTIONS = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[0,17],[17,18],[18,19],[19,20]];

export class HandTracking {
  constructor(video, overlay, onResult, onError) {
    this.video = video; this.overlay = overlay; this.onResult = onResult; this.onError = onError;
    this.frameCanvas = document.createElement('canvas');
    this.frameContext = this.frameCanvas.getContext('2d', { alpha: false });
    this.running = false; this.stream = null; this.task = null; this.loading = null; this.generation = 0; this.frameId = null; this.fps = 0;
  }
  async load() {
    if (this.task) return this.task;
    if (this.loading) return this.loading;
    this.loading = (async () => {
      const { FilesetResolver, HandLandmarker } = await import('../assets/tracking/vision_bundle.mjs');
      const files = await FilesetResolver.forVisionTasks(new URL('../assets/tracking/wasm', import.meta.url).href);
      const options = { baseOptions: { modelAssetPath: new URL('../assets/tracking/hand_landmarker.task', import.meta.url).href, delegate: 'GPU' }, runningMode: 'VIDEO', numHands: 2, minHandDetectionConfidence: .5, minHandPresenceConfidence: .5, minTrackingConfidence: .5 };
      try { this.task = await HandLandmarker.createFromOptions(files, options); }
      catch { options.baseOptions.delegate = 'CPU'; this.task = await HandLandmarker.createFromOptions(files, options); }
      return this.task;
    })();
    try { return await this.loading; } finally { this.loading = null; }
  }
  async start(onStatus) {
    const generation = ++this.generation;
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) throw new Error('Camera access needs HTTPS or localhost and a supported browser. Mouse mode is ready to try.');
    onStatus('Asking for camera access…');
    const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 60 } } });
    if (generation !== this.generation) { stream.getTracks().forEach(track => track.stop()); return false; }
    this.stream = stream;
    try {
      this.video.srcObject = stream;
      await this.video.play();
      if (generation !== this.generation) return false;
      onStatus('Preparing hand tracking…');
      await this.load();
      if (generation !== this.generation) return false;
      for (const track of stream.getVideoTracks()) track.onended = () => { if (this.running) { this.stop(); this.onError(new Error('Your camera disconnected. Reconnect it and enable the camera again.')); } };
      this.frameCanvas.width = this.overlay.width = this.video.videoWidth || 640;
      this.frameCanvas.height = this.overlay.height = this.video.videoHeight || 480;
      this.lastVideoTime = -1; this.lastDetectionTime = -Infinity; this.fps = 30; this.running = true;
      this.loop(); return true;
    } catch (error) { if (generation === this.generation) this.stop(); throw error; }
  }
  /** Runs once per camera frame, as soon as the browser has it, instead of waiting for the next screen refresh. */
  next() {
    if (this.video.requestVideoFrameCallback) this.frameId = this.video.requestVideoFrameCallback(this.loop);
    else this.frameId = requestAnimationFrame(this.loop);
  }
  loop = () => {
    if (!this.running) return;
    const now = performance.now();
    if (this.video.readyState >= 2 && this.video.currentTime !== this.lastVideoTime && now - this.lastDetectionTime >= 8) {
      // A running average of how many camera frames per second are being tracked.
      if (Number.isFinite(this.lastDetectionTime)) this.fps += (1000 / (now - this.lastDetectionTime) - this.fps) * .1;
      this.lastVideoTime = this.video.currentTime; this.lastDetectionTime = now;
      const { width, height } = this.frameCanvas;
      this.frameContext.setTransform(-1, 0, 0, 1, width, 0);
      this.frameContext.drawImage(this.video, 0, 0, width, height);
      try {
        const result = this.task.detectForVideo(this.frameCanvas, now);
        this.draw(result); this.onResult(result, now);
      } catch (error) { this.stop(); this.onError(error); return; }
    }
    this.next();
  };
  draw(result) {
    const ctx = this.overlay.getContext('2d'); const { width, height } = this.overlay;
    ctx.clearRect(0, 0, width, height);
    result.landmarks.forEach((points, index) => {
      const color = result.handedness?.[index]?.[0]?.categoryName === 'Right' ? '#ead3a0' : '#b7e1bf';
      ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 2.4;
      ctx.shadowColor = color; ctx.shadowBlur = 5;
      for (const [a, b] of CONNECTIONS) { ctx.beginPath(); ctx.moveTo(points[a].x * width, points[a].y * height); ctx.lineTo(points[b].x * width, points[b].y * height); ctx.stroke(); }
      points.forEach((point, i) => { ctx.beginPath(); ctx.arc(point.x * width, point.y * height, [4,8,12,16,20].includes(i) ? 5 : 3, 0, Math.PI * 2); ctx.fill(); });
      ctx.shadowBlur = 0;
    });
  }
  stop() {
    this.generation++; this.running = false;
    if (this.video.cancelVideoFrameCallback) this.video.cancelVideoFrameCallback(this.frameId); else cancelAnimationFrame(this.frameId);
    this.stream?.getTracks().forEach(track => { track.onended = null; track.stop(); }); this.stream = null;
    this.video.pause(); this.video.srcObject = null;
    this.overlay.getContext('2d').clearRect(0, 0, this.overlay.width, this.overlay.height);
  }
  dispose() { this.stop(); this.task?.close(); this.task = null; }
}

export function cameraErrorMessage(error) {
  switch (error.name) {
    case 'NotAllowedError': return 'Camera permission was not granted. Allow camera access in your browser, then try again. You can also use mouse mode.';
    case 'NotFoundError': return 'No camera found. Connect a webcam and try again, or conduct with your mouse.';
    case 'NotReadableError': return 'Your camera is busy. Close other apps using it and try again, or choose mouse mode.';
    case 'OverconstrainedError': return 'This camera could not provide a video feed. Try another webcam or use mouse mode.';
    default: return error.message?.includes('HTTPS') || error.message?.includes('disconnected') ? error.message : 'Hand tracking could not start. Reload and try again, or use mouse mode while you check your camera and browser.';
  }
}
