import {
  BoxGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  RingGeometry,
  SphereGeometry,
  TorusGeometry,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createStage } from './stage.js';
import { mergeParts, towerMaterials, towerParts } from './towers.js';

const FIRST_RING = 1.95;
const RING_STEP = 1.4;
const PLOT = 1.3;
const SIZE = 6.4; // How wide the whole city is drawn, however many buildings it has.
const RISE_SECONDS = 1.8;
const CARS = 26;
const BEAM = new Color('#f5d073');

const flat = (geometry) => geometry.rotateX(Math.PI / 2);
const glow = (color, opacity) =>
  new MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false });

// Plots lie in rings around the middle, so the city grows outwards and a building never moves.
export function plotAt(index) {
  let ring = 0;
  let left = index;
  for (;;) {
    const radius = FIRST_RING + ring * RING_STEP;
    const plots = Math.floor((Math.PI * 2 * radius) / PLOT);
    if (left < plots) {
      const angle = (left / plots) * Math.PI * 2 + ring * 0.4;
      return { ring, angle, x: Math.sin(angle) * radius, z: Math.cos(angle) * radius };
    }
    left -= plots;
    ring += 1;
  }
}

function buildGround(rings) {
  const ground = new Group();
  const edge = FIRST_RING + (rings - 0.5) * RING_STEP + 0.2;
  const { light } = towerMaterials();
  const rock = new MeshStandardMaterial({ color: '#213166', roughness: 0.7, flatShading: true });
  const plate = new Mesh(new CylinderGeometry(edge, edge * 0.94, 0.3, 64), rock);
  plate.position.y = -0.15;
  const below = new Mesh(new ConeGeometry(edge * 0.9, edge * 0.55, 9), rock);
  below.rotation.x = Math.PI;
  below.position.y = -0.3 - edge * 0.275;
  ground.add(plate, below, new Mesh(flat(new TorusGeometry(edge, 0.035, 8, 96)), light));
  const road = glow('#a5bcf9', 0.35);
  for (let ring = 0; ring < rings; ring += 1) {
    const radius = FIRST_RING + (ring - 0.5) * RING_STEP;
    const line = new Mesh(new RingGeometry(radius - 0.035, radius + 0.035, 96), road);
    line.rotation.x = -Math.PI / 2;
    line.position.y = 0.01;
    ground.add(line);
  }
  return { ground, edge };
}

// The tower in the middle grows with the total time.
function buildSpire(totalMinutes) {
  const spire = new Group();
  const height = 1.3 + Math.min(4.2, Math.sqrt(totalMinutes / 60) * 0.5);
  const { trim, star, light } = towerMaterials();
  const core = new Mesh(new CylinderGeometry(0.1, 0.42, height, 8), trim);
  core.position.y = height / 2;
  const tip = new Mesh(new SphereGeometry(0.17, 16, 12), star);
  tip.position.y = height + 0.1;
  spire.add(core, tip);
  for (let y = 0.35; y < height; y += 0.4) {
    const ring = new Mesh(flat(new TorusGeometry(0.47 - (y / height) * 0.3, 0.022, 6, 32)), light);
    ring.position.y = y;
    spire.add(ring);
  }
  return { spire, height };
}

// Each gives back its model. Models that move have userData.animate(seconds).
const LANDMARKS = {
  beacon({ height }) {
    // Bright at the tower, and fading away towards the top.
    const shape = new CylinderGeometry(0.5, 0.05, 2.8, 20, 1, true);
    const colors = [];
    for (let index = 0; index < shape.attributes.position.count; index += 1) {
      const { r, g, b } = BEAM;
      colors.push(r, g, b, shape.attributes.position.getY(index) < 0 ? 0.45 : 0);
    }
    shape.setAttribute('color', new Float32BufferAttribute(colors, 4));
    const light = new MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
    });
    const beam = new Mesh(shape, light);
    beam.position.y = height + 1.5;
    return beam;
  },
  train() {
    const model = new Group();
    const { trim, star, light } = towerMaterials();
    const radius = FIRST_RING + RING_STEP / 2;
    const track = new Mesh(flat(new TorusGeometry(radius, 0.035, 6, 80)), light);
    track.position.y = 0.95;
    model.add(track);
    for (let index = 0; index < 8; index += 1) {
      const angle = (index / 8) * Math.PI * 2;
      const pillar = new Mesh(new CylinderGeometry(0.03, 0.04, 0.95, 6), trim);
      pillar.position.set(Math.sin(angle) * radius, 0.475, Math.cos(angle) * radius);
      model.add(pillar);
    }
    const train = new Group();
    for (let index = 0; index < 5; index += 1) {
      const angle = index * 0.145;
      const car = new Mesh(new BoxGeometry(0.32, 0.15, 0.15), star);
      car.position.set(Math.sin(angle) * radius, 1.07, Math.cos(angle) * radius);
      car.rotation.y = angle;
      train.add(car);
    }
    model.add(train);
    model.userData.animate = (seconds) => {
      train.rotation.y = seconds * 0.45;
    };
    return model;
  },
  cars({ edge }) {
    const cars = new InstancedMesh(new BoxGeometry(0.16, 0.05, 0.07), towerMaterials().star, CARS);
    cars.frustumCulled = false;
    const matrix = new Matrix4();
    cars.userData.animate = (seconds) => {
      for (let index = 0; index < CARS; index += 1) {
        const lane = index % 4;
        const radius = edge * (0.45 + lane * 0.16);
        const way = lane % 2 ? 1 : -1;
        const angle = (index / CARS) * Math.PI * 8 + way * seconds * (0.28 - lane * 0.04);
        matrix.makeRotationY(angle);
        matrix.setPosition(Math.sin(angle) * radius, 1.9 + lane * 0.55, Math.cos(angle) * radius);
        cars.setMatrixAt(index, matrix);
      }
      cars.instanceMatrix.needsUpdate = true;
    };
    cars.userData.animate(0);
    return cars;
  },
  gardens({ edge }) {
    const model = new Group();
    const { trim, light } = towerMaterials();
    const leaves = new MeshStandardMaterial({
      color: '#cfdcff',
      roughness: 0.8,
      flatShading: true,
    });
    const islands = [0, 1, 2].map((index) => {
      const island = new Group();
      const angle = (index / 3) * Math.PI * 2 + 0.6;
      const rock = new Mesh(new ConeGeometry(0.62, 0.6, 7), trim);
      rock.rotation.x = Math.PI;
      rock.position.y = -0.3;
      island.add(rock, new Mesh(flat(new TorusGeometry(0.62, 0.025, 6, 32)), light));
      for (const [x, z, size] of [
        [0, 0, 0.3],
        [0.3, 0.14, 0.2],
        [-0.24, 0.24, 0.22],
      ]) {
        const tree = new Mesh(new SphereGeometry(size, 7, 5), leaves);
        tree.position.set(x, size + 0.05, z);
        island.add(tree);
      }
      island.position.set(Math.sin(angle) * edge * 1.12, 2.4, Math.cos(angle) * edge * 1.12);
      model.add(island);
      return island;
    });
    model.userData.animate = (seconds) =>
      islands.forEach((island, index) => {
        island.position.y = 2.4 + Math.sin(seconds * 0.6 + index * 2) * 0.16;
      });
    return model;
  },
  shield({ edge }) {
    const half = [0, Math.PI * 2, 0, Math.PI / 2];
    const model = new Group();
    const lines = glow('#a5bcf9', 0.1);
    lines.wireframe = true;
    model.add(
      new Mesh(new SphereGeometry(edge, 48, 20, ...half), glow('#a5bcf9', 0.07)),
      new Mesh(new SphereGeometry(edge, 24, 8, ...half), lines),
    );
    return model;
  },
  orbit({ edge }) {
    const model = new Group();
    const { star, trim } = towerMaterials();
    const ring = new Group();
    ring.add(new Mesh(flat(new TorusGeometry(edge * 1.2, 0.07, 8, 120)), trim));
    for (let index = 0; index < 24; index += 1) {
      const angle = (index / 24) * Math.PI * 2;
      const lamp = new Mesh(new SphereGeometry(0.09, 8, 6), star);
      lamp.position.set(Math.sin(angle) * edge * 1.2, 0, Math.cos(angle) * edge * 1.2);
      ring.add(lamp);
    }
    model.add(ring);
    model.rotation.set(0.06, 0, 0.13);
    model.position.y = 1.4;
    model.userData.animate = (seconds) => {
      ring.rotation.y = seconds * 0.08;
    };
    return model;
  },
};

function placeParts({ minutes }, index) {
  const { angle, x, z } = plotAt(index);
  const parts = towerParts(minutes, index);
  for (const geometry of Object.values(parts).flat()) geometry.rotateY(angle).translate(x, 0, z);
  return parts;
}

/**
 * The city that grows from focused time, floating in the sky. update() takes `{ city }`, as
 * `GET /focus/city` gives it. The newest building rises from the ground when the city is shown.
 */
export function createFocusCity(container, { reducedMotion }) {
  let shown = null;
  let model = new Group();
  let newest = null;
  let rising = 1;
  let moving = [];
  let aspect = 1;
  let reach = 1; // The orbital ring needs more room.

  const stage = createStage(container, {
    reducedMotion,
    fov: 28,
    onFrame(seconds, step) {
      if (!reducedMotion) for (const object of moving) object.userData.animate(seconds);
      if (newest && rising < 1) {
        rising = reducedMotion ? 1 : Math.min(1, rising + step / RISE_SECONDS);
        newest.scale.y = Math.max(0.001, 1 - (1 - rising) ** 3);
      }
      controls.update(step);
      return rising < 1;
    },
    onResize(next) {
      aspect = next;
      stepBack();
    },
  });
  const { scene, camera, canvas } = stage;
  camera.position.set(0, 8.5, 20);
  const controls = new OrbitControls(camera, canvas);
  Object.assign(controls, {
    enablePan: false,
    enableZoom: false, // Otherwise scrolling the page gets stuck here.
    autoRotate: !reducedMotion,
    autoRotateSpeed: 0.5,
    minPolarAngle: 0.5,
    maxPolarAngle: 1.45,
  });
  controls.target.set(0, 1.1, 0);
  canvas.style.touchAction = 'pan-y';
  canvas.style.cursor = 'grab';
  controls.addEventListener('change', stage.schedule);

  function stepBack() {
    const distance = 18.5 * reach * Math.max(1, 1.5 / aspect);
    controls.minDistance = distance;
    controls.maxDistance = distance;
    stage.schedule();
  }

  function build({ totalMinutes, buildings, landmarks }) {
    scene.remove(model);
    model.traverse((object) => object.geometry?.dispose());
    model = new Group();
    // One free ring around the last building, as room to grow.
    const next = plotAt(buildings.length);
    const { ground, edge } = buildGround(next.ring + 1);
    const { spire, height } = buildSpire(totalMinutes);
    model.add(ground, spire);
    const parts = buildings.map(placeParts);
    newest = parts.length > 0 ? mergeParts(parts.slice(-1)) : null;
    if (parts.length > 1) model.add(mergeParts(parts.slice(0, -1)));
    if (newest) {
      newest.scale.y = 0.001;
      rising = 0;
      model.add(newest);
    }
    // Where the next session will build.
    const plot = new Mesh(new RingGeometry(0.34, 0.42, 32), towerMaterials().star);
    plot.rotation.x = -Math.PI / 2;
    plot.position.set(next.x, 0.02, next.z);
    model.add(plot);
    for (const { id, built } of landmarks) {
      if (built) model.add(LANDMARKS[id]({ edge, height }));
    }
    reach = landmarks.some(({ id, built }) => id === 'orbit' && built) ? 1.2 : 1;
    stepBack();
    model.scale.setScalar(Math.min(1.25, SIZE / edge));
    scene.add(model);
    moving = [];
    model.traverse((object) => object.userData.animate && moving.push(object));
  }

  return {
    update({ city }) {
      if (city !== shown) {
        shown = city;
        build(city);
      }
      stage.schedule();
    },
    dispose() {
      controls.dispose();
      stage.dispose();
    },
  };
}
