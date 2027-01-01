import {
  BackSide,
  Color,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Raycaster,
  ShaderMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { buildBuilding, buildDecoration } from '../city/models.js';
import { createRandom, createStage } from './stage.js';

const RADIUS = 1.5;
const RING = 2.15;
const MODEL_SIZE = 0.44;
const FOV = 20;
const MOVE_SECONDS = 1;
const UP = new Vector3(0, 1, 0);
// How much of the space is seen from top to bottom when all worlds are in a row.
const HEIGHT = 6.6;

// Each area of life is a world of its own. `high` and `low` are the colours of its ground.
const WORLDS = {
  health: { light: '#f17194', high: '#f5a3b5', low: '#96455b', seed: 11 },
  wealth: { light: '#ffb256', high: '#e9b276', low: '#8b5500', seed: 23 },
  career: { light: '#66a0ee', high: '#93c1fe', low: '#3664a1', seed: 37 },
  wellness: { light: '#81eccc', high: '#74d3b6', low: '#00775c', seed: 53 },
};
export const WORLD_IDS = Object.keys(WORLDS);

// A row on a wide screen, each about in the middle of its quarter with room for its ring, and two
// by two on a narrow one.
const edge = (width) => Math.min(0.375 * width, width / 2 - 3);
const wide = (width) => [
  [-edge(width), -0.4, 0],
  [-edge(width) / 3, 0.4, -1],
  [edge(width) / 3, -0.4, -1],
  [edge(width), 0.4, 0],
];
const NARROW = [
  [-2.5, 2.5, 0],
  [2.5, 2.1, -0.6],
  [-2.5, -2.5, -0.6],
  [2.5, -2.9, 0],
];

function buildGround({ high, low, seed }) {
  const geometry = new IcosahedronGeometry(RADIUS, 5);
  const random = createRandom(seed);
  const hills = Array.from({ length: 7 }, () =>
    new Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize(),
  );
  const position = geometry.getAttribute('position');
  const point = new Vector3();
  const colors = [];
  const [top, bottom] = [new Color(high), new Color(low)];
  for (let index = 0; index < position.count; index += 1) {
    point.fromBufferAttribute(position, index).normalize();
    const height = Math.max(...hills.map((hill) => hill.dot(point)));
    point.multiplyScalar(RADIUS * (height > 0.86 ? 1.03 : 1));
    position.setXYZ(index, point.x, point.y, point.z);
    const color = height > 0.78 ? top : bottom.clone().lerp(top, Math.max(0, height) * 0.45);
    colors.push(color.r, color.g, color.b);
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return new Mesh(geometry, new MeshLambertMaterial({ vertexColors: true, flatShading: true }));
}

// Puts a model upright on the ground. `angle` is how far down from the top of the world.
function place(model, angle, turn) {
  const direction = new Vector3(
    Math.sin(angle) * Math.cos(turn),
    Math.cos(angle),
    Math.sin(angle) * Math.sin(turn),
  );
  model.scale.multiplyScalar(MODEL_SIZE);
  model.position.copy(direction).multiplyScalar(RADIUS * 1.0);
  model.quaternion.setFromUnitVectors(UP, direction);
  return model;
}

// One building on top, and the others in a circle around it. Decorations stand further out.
const buildingPlace = (plot) => (plot === 0 ? [0, 0] : [0.5, (plot * Math.PI) / 4]);
const decorationPlace = (index) => [0.95, (index * Math.PI) / 5 + 0.2];

// Thin air that glows around the edge and fades out into space.
function buildAir(color) {
  const material = new ShaderMaterial({
    uniforms: { color: { value: new Color(color) } },
    vertexShader: `
      varying float facing;
      void main() {
        vec4 place = modelViewMatrix * vec4(position, 1.0);
        facing = -dot(normalize(normalMatrix * normal), normalize(-place.xyz));
        gl_Position = projectionMatrix * place;
      }`,
    fragmentShader: `
      uniform vec3 color;
      varying float facing;
      void main() {
        float glow = pow(clamp(facing / 0.62, 0.0, 1.0), 2.2) * 0.5;
        gl_FragColor = vec4(color, glow);
        #include <colorspace_fragment>
      }`,
    side: BackSide,
    transparent: true,
    depthWrite: false,
  });
  return new Mesh(new SphereGeometry(RADIUS * 1.28, 48, 32), material);
}

function buildRing(color, share) {
  const ring = new Group();
  const faint = new MeshBasicMaterial({ color, transparent: true, opacity: 0.2 });
  ring.add(new Mesh(new TorusGeometry(RING, 0.035, 8, 96), faint));
  if (share > 0) {
    const arc = new TorusGeometry(RING, 0.075, 10, 96, Math.min(1, share) * Math.PI * 2);
    ring.add(new Mesh(arc, new MeshBasicMaterial({ color })));
  }
  ring.rotation.set(-1.2, 0.18, 0);
  return ring;
}

function buildWorld(id) {
  const world = new Group();
  world.userData.id = id;
  const ground = new Group();
  ground.add(buildGround(WORLDS[id]));
  // Leans towards the viewer, so that the city on top can be seen.
  const tilt = new Group();
  tilt.rotation.x = 0.72;
  tilt.add(ground);
  world.add(tilt, buildAir(WORLDS[id].light));
  return {
    id,
    world,
    ground,
    city: null,
    ring: null,
    moon: null,
    share: null,
    district: null,
    joy: 0,
  };
}

/**
 * The four worlds of a life. update() takes
 * { worlds: { [area]: { share, district } }, focus, explore } where `share` is how much of today is
 * done (or null for no ring), `district` comes from `GET /city`, `focus` is the area to fly to, and
 * `explore` lets the user turn the view.
 */
export function createWorlds(container, { onSelect, reducedMotion }) {
  const worlds = WORLD_IDS.map(buildWorld);
  const target = new Vector3();
  let flight = null;
  let focus = null;
  let aspect = 1;
  let moving = [];

  const stage = createStage(container, {
    reducedMotion,
    fov: FOV, // Narrow, so that the outer worlds stay round.
    onFrame(seconds, step) {
      if (!reducedMotion) {
        worlds.forEach((item, index) => {
          const { world, ground, moon } = item;
          item.joy = Math.max(0, item.joy - step);
          world.scale.setScalar(1 + Math.sin(item.joy * Math.PI) * 0.14);
          ground.rotation.y = seconds * 0.08 + index;
          world.position.y = world.userData.y + Math.sin(seconds * 0.5 + index * 1.7) * 0.12;
          if (moon) moon.rotation.y = seconds * 0.6 + index;
        });
        for (const model of moving) model.userData.animate(seconds);
      }
      if (flight) {
        flight.progress = Math.min(1, flight.progress + step / MOVE_SECONDS);
        const eased = 1 - (1 - flight.progress) ** 3;
        target.lerpVectors(flight.fromTarget, flight.toTarget, eased);
        stage.camera.position.lerpVectors(flight.fromPosition, flight.toPosition, eased);
        if (flight.progress === 1) flight = null;
      }
      controls.target.copy(target);
      controls.update();
      return Boolean(flight);
    },
    onResize(next) {
      aspect = next;
      const layout = aspect > 1.3 ? wide(Math.max(18, Math.min(24, aspect * HEIGHT))) : NARROW;
      worlds.forEach(({ world }, index) => {
        world.position.set(...layout[index]);
        world.userData.y = layout[index][1];
      });
      fly(true);
    },
  });
  const { scene, camera, canvas } = stage;
  scene.add(...worlds.map(({ world }) => world));

  const controls = new OrbitControls(camera, canvas);
  Object.assign(controls, {
    enabled: false,
    enablePan: false,
    enableZoom: false, // Otherwise scrolling the page gets stuck here.
    minPolarAngle: 0.6,
    maxPolarAngle: 1.9,
  });
  canvas.style.touchAction = 'pan-y';

  function fly(atOnce) {
    const found = worlds.find(({ id }) => id === focus);
    const toTarget = new Vector3();
    const toPosition = new Vector3();
    if (found) {
      const { x, z } = found.world.position;
      toTarget.set(x, found.world.userData.y + 0.3, z);
      toPosition.copy(toTarget).add(new Vector3(0, 2.2, 14.9 * Math.max(1, 0.95 / aspect)));
    } else {
      // Far enough away for everything to fit in.
      const [width, height] = aspect > 1.3 ? [18, HEIGHT] : [10.4, 11.6];
      const distance = Math.max(height, width / aspect) / (2 * Math.tan((camera.fov * Math.PI) / 360));
      toPosition.set(0, 0.6, distance);
    }
    flight = {
      progress: atOnce || reducedMotion ? 1 : 0,
      fromTarget: target.clone(),
      fromPosition: camera.position.clone(),
      toTarget,
      toPosition,
    };
    stage.schedule();
  }

  function fillWorld(item, { share = null, district = null } = {}) {
    if (item.district !== district) {
      if (item.city) item.ground.remove(item.city);
      item.city = new Group();
      for (const building of district?.buildings ?? []) {
        item.city.add(place(buildBuilding(item.id, building), ...buildingPlace(building.plot)));
      }
      (district?.decorations ?? []).forEach(({ type }, index) => {
        const model = new Group();
        model.add(buildDecoration(type));
        item.city.add(place(model, ...decorationPlace(index)));
      });
      item.ground.add(item.city);
      item.district = district;
    }
    if (item.share !== share) {
      // More was done today than before: a small jump for joy, one second long.
      if (item.share !== null && share > item.share) item.joy = 1;
      if (item.ring) item.world.remove(item.ring);
      if (item.moon) item.world.remove(item.moon);
      const { light } = WORLDS[item.id];
      item.ring = share === null ? null : buildRing(light, share);
      if (item.ring) item.world.add(item.ring);
      // A world whose day is complete gets a moon.
      item.moon = null;
      if (share >= 1) {
        const moon = new Mesh(new SphereGeometry(0.2, 16, 12), new MeshBasicMaterial({ color: '#f5d073' }));
        moon.position.set(RING + 0.35, 0.5, 0);
        item.moon = new Group();
        item.moon.add(moon);
        item.world.add(item.moon);
      }
      item.share = share;
    }
  }

  let pressed = null;
  const raycaster = new Raycaster();
  const onDown = (event) => {
    pressed = [event.clientX, event.clientY];
  };
  // A press without dragging picks the world under it.
  const onUp = (event) => {
    if (!pressed) return;
    const moved = Math.hypot(event.clientX - pressed[0], event.clientY - pressed[1]);
    pressed = null;
    if (moved > 6) return;
    const area = canvas.getBoundingClientRect();
    const point = new Vector2(
      ((event.clientX - area.left) / area.width) * 2 - 1,
      -((event.clientY - area.top) / area.height) * 2 + 1,
    );
    raycaster.setFromCamera(point, camera);
    const groups = worlds.map(({ world }) => world);
    let object = raycaster.intersectObjects(groups, true)[0]?.object;
    while (object && !object.userData.id) object = object.parent;
    onSelect(object?.userData.id ?? null);
  };
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointerup', onUp);
  controls.addEventListener('change', stage.schedule);

  return {
    update({ worlds: data = {}, focus: next = null, explore = false }) {
      for (const item of worlds) fillWorld(item, data[item.id]);
      moving = [];
      scene.traverse((object) => object.userData.animate && moving.push(object));
      controls.enabled = explore;
      canvas.style.cursor = explore ? 'grab' : '';
      if (next !== focus) {
        focus = next;
        fly(false);
      }
      stage.schedule();
    },
    dispose() {
      controls.dispose();
      stage.dispose();
    },
  };
}
