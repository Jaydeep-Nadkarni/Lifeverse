import {
  BufferGeometry,
  DirectionalLight,
  Float32BufferAttribute,
  HemisphereLight,
  PerspectiveCamera,
  Points,
  PointsMaterial,
  SRGBColorSpace,
  Scene,
  WebGLRenderer,
} from 'three';

const MAX_PIXEL_RATIO = 2;
const STARS = 420;

// The same numbers on every visit, so that nothing jumps around.
export function createRandom(seed) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

function buildStars() {
  const random = createRandom(7);
  const positions = [];
  for (let index = 0; index < STARS; index += 1) {
    const angle = random() * Math.PI * 2;
    const height = random() * 2 - 1;
    const radius = 42 + random() * 20;
    const flat = Math.sqrt(1 - height * height);
    positions.push(Math.cos(angle) * flat * radius, height * radius, Math.sin(angle) * flat * radius);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  const material = new PointsMaterial({ color: '#f7f3e6', size: 0.16, transparent: true, opacity: 0.75 });
  return new Points(geometry, material);
}

/**
 * What every 3D scene needs: a canvas that fills `container`, light, stars, and a clock that stops
 * while nobody can see it. Throws when the device cannot draw in 3D.
 *
 * onFrame(seconds, step) runs before each picture. onResize(aspect) runs when the shape changes.
 */
export function createStage(container, { reducedMotion, fov = 32, onFrame, onResize }) {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO));
  renderer.outputColorSpace = SRGBColorSpace;
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.display = 'block';
  container.append(canvas);

  const scene = new Scene();
  const sun = new DirectionalLight('#fff3d6', 3);
  sun.position.set(-8, 9, 10);
  const sky = new HemisphereLight('#cfdcff', '#2f448b', 1.5);
  scene.add(sky, sun, buildStars());
  const camera = new PerspectiveCamera(fov, 1, 0.1, 200);

  let frame = 0;
  let last = 0;
  let visible = true;
  let stopped = false;

  function draw(now) {
    frame = 0;
    const seconds = now / 1000;
    const step = Math.min(0.1, Math.max(0, seconds - last));
    last = seconds;
    const moving = onFrame(seconds, step);
    renderer.render(scene, camera);
    if (moving || !reducedMotion) schedule();
  }
  function schedule() {
    if (!frame && !stopped && visible && !document.hidden) frame = requestAnimationFrame(draw);
  }

  const resizes = new ResizeObserver(() => {
    const { clientWidth: width, clientHeight: height } = container;
    if (width === 0 || height === 0) return;
    renderer.setSize(width, height);
    camera.aspect = width / height;
    onResize(camera.aspect);
    camera.updateProjectionMatrix();
    schedule();
  });
  resizes.observe(container);
  const views = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    schedule();
  });
  views.observe(container);
  document.addEventListener('visibilitychange', schedule);

  return {
    scene,
    camera,
    canvas,
    renderer,
    sun,
    sky,
    schedule,
    dispose() {
      stopped = true;
      cancelAnimationFrame(frame);
      resizes.disconnect();
      views.disconnect();
      document.removeEventListener('visibilitychange', schedule);
      scene.traverse((object) => {
        // Shapes marked as shared stay for the next visit.
        if (!object.geometry?.userData.shared) object.geometry?.dispose();
      });
      renderer.dispose();
      canvas.remove();
    },
  };
}
