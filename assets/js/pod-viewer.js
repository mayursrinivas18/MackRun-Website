// The 3D pod on /pod/: a slow turntable, drag to rotate, pinch or scroll to zoom,
// and feature buttons that bring each part of the pod round to face the viewer.
// Zoom limits are the radius in min-camera-orbit / max-camera-orbit on the element in pod/index.html.
(function () {
  const viewer = document.getElementById('pod-3d');
  if (!viewer || !window.customElements) return;

  // The 3D viewer is about 1 MB of script, so it loads only when the 3D section comes near the screen
  // (or someone taps a "Turn it in 3D" link). Until then the CSS shows the still image in its place.
  const vendor = viewer.dataset.vendor || '/assets/js/vendor/';
  let requested = false;
  function load() {
    if (requested) return;
    requested = true;
    self.ModelViewerElement = self.ModelViewerElement || {};
    self.ModelViewerElement.dracoDecoderLocation = new URL(vendor + 'draco/', document.baseURI).href;
    const script = document.createElement('script');
    script.type = 'module';
    script.src = vendor + 'model-viewer.min.js';
    script.onerror = () => viewer.closest('.explore__stage')?.classList.add('is-still');
    document.head.appendChild(script);
  }
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { io.disconnect(); load(); }
    }, { rootMargin: '300px 0px' });
    io.observe(viewer);
  } else {
    load();
  }
  document.querySelectorAll('a[href$="#explore"]').forEach((a) => a.addEventListener('click', load));
  document.querySelectorAll('[data-feature-button]').forEach((b) => b.addEventListener('click', load));

  // Wait for <model-viewer> to be defined, so its properties are real setters, not plain fields.
  customElements.whenDefined('model-viewer').then(() => start(viewer));
})();

function start(viewer) {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const buttons = Array.from(document.querySelectorAll('[data-feature-button]'));
  const hotspots = Array.from(viewer.querySelectorAll('[data-feature]'));
  const turnOut = document.querySelector('[data-readout="turn"]');
  const tiltOut = document.querySelector('[data-readout="tilt"]');

  // theta turns around the pod (0 = the end without the port), phi tilts from above (0) to below (180).
  // Targets are in metres from the centre of the pod; radius is relative to the framed view.
  const FEATURES = {
    whole:   { theta: 35,  phi: 64,  radius: 'auto', target: 'auto' },
    base:    { theta: 18,  phi: 104, radius: 'auto', target: '0m -0.002m 0m' },
    slots:   { theta: 68,  phi: 38,  radius: '82%',  target: '0.006m 0m 0m' },
    profile: { theta: 90,  phi: 90,  radius: 'auto', target: 'auto' },
    port:    { theta: 205, phi: 74,  radius: '72%',  target: '-0.004m 0.003m -0.010m' },
  };

  const SPIN_DEG_PER_SEC = 14;
  const RESUME_AFTER_MS = 5000;
  const deg = (rad) => (rad * 180) / Math.PI;

  let active = 'whole';
  let theta = FEATURES.whole.theta;
  let phi = FEATURES.whole.phi;
  let radius = FEATURES.whole.radius;
  // A mouse wheel only zooms once the visitor has grabbed the pod, so scrolling past it still scrolls the page.
  let zoomArmed = false;
  let spinning = !reduceMotion;
  let holding = false;
  let onScreen = true;
  let lastFrame = 0;
  let resumeTimer = 0;

  const orbit = (t, p, r) => `${t}deg ${p}deg ${r}`;

  // The copy of `target` (± whole turns) closest to `from`, so the pod never swings the long way round.
  const nearestTurn = (from, target) => target + 360 * Math.round((from - target) / 360);

  function setActive(key) {
    active = key;
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.featureButton === key)));
    hotspots.forEach((h) => h.classList.toggle('is-active', h.dataset.feature === key));
  }

  function select(key) {
    const f = FEATURES[key];
    if (!f) return;
    setActive(key);
    clearTimeout(resumeTimer);
    theta = nearestTurn(deg(viewer.getCameraOrbit().theta), f.theta);
    phi = f.phi;
    radius = f.radius;
    viewer.cameraTarget = f.target;
    viewer.cameraOrbit = orbit(theta, phi, radius);
    spinning = key === 'whole' && !reduceMotion;
  }

  function tick(now) {
    if (spinning && onScreen && !holding) {
      const dt = lastFrame ? Math.min(now - lastFrame, 100) / 1000 : 0;
      theta += SPIN_DEG_PER_SEC * dt;
      viewer.cameraOrbit = orbit(theta, phi, radius);
    }
    lastFrame = now;
    requestAnimationFrame(tick);
  }

  function showReadout() {
    const o = viewer.getCameraOrbit();
    const turn = ((deg(o.theta) % 360) + 360) % 360;
    if (turnOut) turnOut.textContent = String(Math.round(turn) % 360).padStart(3, '0') + '°';
    if (tiltOut) tiltOut.textContent = Math.round(deg(o.phi)) + '°';
  }

  // The visitor takes over: stop the turntable while they hold the pod, then carry on from their angle.
  function takeOver() {
    holding = true;
    spinning = false;
    clearTimeout(resumeTimer);
  }
  function letGo() {
    if (!holding) return;
    holding = false;
    clearTimeout(resumeTimer);
    if (active !== 'whole' || reduceMotion) return;
    resumeTimer = setTimeout(() => {
      const o = viewer.getCameraOrbit();
      theta = deg(o.theta);
      phi = deg(o.phi);
      radius = FEATURES.whole.radius; // ease back to the normal zoom as the turntable restarts
      spinning = active === 'whole';
    }, RESUME_AFTER_MS);
  }

  viewer.addEventListener('camera-change', showReadout);
  viewer.addEventListener('pointerdown', (e) => {
    if (!e.target.closest || !e.target.closest('.hotspot, [slot="ar-button"]')) {
      zoomArmed = true;
      takeOver();
    }
  });
  viewer.addEventListener('pointerleave', () => { zoomArmed = false; });
  // Runs before model-viewer's own wheel handler inside the element. A trackpad pinch arrives as a
  // wheel event with ctrlKey set, so it always zooms; a plain wheel passes through to the page until armed.
  viewer.addEventListener('wheel', (e) => {
    if (!zoomArmed && !e.ctrlKey) { e.stopPropagation(); return; }
    takeOver();
    letGo();
  }, { capture: true, passive: true });
  window.addEventListener('pointerup', letGo);
  window.addEventListener('pointercancel', letGo);
  viewer.addEventListener('keydown', (e) => {
    if (e.key.startsWith('Arrow') || e.key === 'PageUp' || e.key === 'PageDown') { takeOver(); letGo(); }
  });

  buttons.forEach((b) => b.addEventListener('click', () => select(b.dataset.featureButton)));
  hotspots.forEach((h) => h.addEventListener('click', () => select(h.dataset.feature)));

  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => {
      onScreen = entries[0].isIntersecting;
      lastFrame = 0;
    }).observe(viewer);
  }

  function markLoaded() {
    const stage = viewer.closest('.explore__stage');
    if (stage) stage.classList.add('is-loaded');
    showReadout();
  }
  if (viewer.loaded) markLoaded();
  viewer.addEventListener('load', markLoaded);
  // No WebGL or the model failed: keep the still picture, hide the loading bar and stop the turntable.
  viewer.addEventListener('error', () => {
    spinning = false;
    const stage = viewer.closest('.explore__stage');
    if (stage) stage.classList.add('is-loaded', 'is-still');
  });

  setActive('whole');
  viewer.cameraOrbit = orbit(theta, phi, radius);
  requestAnimationFrame(tick);
}
