import {
  BoxGeometry,
  CapsuleGeometry,
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  OctahedronGeometry,
  PlaneGeometry,
  Raycaster,
  RingGeometry,
  SphereGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three';
import { createRandom, createStage } from './stage.js';

const ISLAND = 4.2;
const PEAK = 4.6;
const STAR = '#f5d073';
const TRAIL_STEPS = 220;
const TRAIL_SIDES = 6;
const LAMPS = 14;
const CLIMB_PER_SECOND = 0.22;

// Each area of life has a camp on the way up. `at` is how far up the trail it stands.
const CAMPS = {
  health: { color: '#f17194', at: 0.16, side: 0.5 },
  wealth: { color: '#ffb256', at: 0.4, side: -0.5 },
  career: { color: '#66a0ee', at: 0.62, side: 0.42 },
  wellness: { color: '#81eccc', at: 0.82, side: -0.38 },
};

const solid = (color, more) => new MeshLambertMaterial({ color, flatShading: true, ...more });
const glowing = (color, opacity = 1) =>
  new MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity === 1 });

// How high the ground is. One tall peak, with two smaller ones behind it.
function heightAt(x, z) {
  const hill = (cx, cz, width, top, folds) => {
    const distance = Math.hypot(x - cx, z - cz) / width;
    const angle = Math.atan2(z - cz, x - cx);
    const fold = 1 + folds * (0.12 * Math.sin(angle * 5 + 1) + 0.07 * Math.sin(angle * 9));
    return top * Math.max(0, 1 - distance * fold) ** 1.3;
  };
  return Math.max(
    hill(0, -0.2, 3.5, PEAK, 1),
    hill(-2.3, -1.5, 1.7, 2.5, 1.2),
    hill(2.2, -1.7, 1.8, 2.1, 1.2),
  );
}

function paint(geometry, colorAt) {
  const flat = geometry.toNonIndexed();
  geometry.dispose();
  const position = flat.getAttribute('position');
  const colors = [];
  const corner = new Vector3();
  for (let face = 0; face < position.count; face += 3) {
    const middle = new Vector3();
    for (let index = face; index < face + 3; index += 1) {
      middle.add(corner.fromBufferAttribute(position, index));
    }
    const { r, g, b } = colorAt(middle.divideScalar(3));
    colors.push(r, g, b, r, g, b, r, g, b);
  }
  flat.setAttribute('color', new Float32BufferAttribute(colors, 3));
  flat.computeVertexNormals();
  return new Mesh(flat, new MeshLambertMaterial({ vertexColors: true, flatShading: true }));
}

function buildGround() {
  const random = createRandom(19);
  const geometry = new RingGeometry(0.001, ISLAND, 56, 26);
  geometry.rotateX(-Math.PI / 2);
  const position = geometry.getAttribute('position');
  for (let index = 0; index < position.count; index += 1) {
    const [x, z] = [position.getX(index), position.getZ(index)];
    const edge = Math.hypot(x, z) / ISLAND;
    position.setY(index, heightAt(x, z) - (edge > 0.97 ? 0.12 : 0));
  }
  const [grass, rock, high, snow] = ['#3f8f86', '#5561a8', '#7d88cf', '#f4f5ff'].map(
    (color) => new Color(color),
  );
  return paint(geometry, ({ y }) => {
    const level = y + (random() - 0.5) * 0.5;
    const shade = 0.92 + random() * 0.16;
    if (level > 3.1) return snow.clone().multiplyScalar(0.95 + random() * 0.05);
    if (level > 1.8) return high.clone().multiplyScalar(shade);
    return (level > 0.35 ? rock : grass).clone().multiplyScalar(shade);
  });
}

// The rock that hangs below the island.
function buildRoots() {
  const random = createRandom(5);
  const geometry = new CylinderGeometry(ISLAND, 0.5, 2.7, 26, 5);
  geometry.translate(0, -1.47, 0);
  const position = geometry.getAttribute('position');
  for (let index = 0; index < position.count; index += 1) {
    const y = position.getY(index);
    if (y > -0.2) continue;
    const squeeze = 0.78 + 0.16 * Math.sin(Math.atan2(position.getZ(index), position.getX(index)) * 7);
    position.setX(index, position.getX(index) * squeeze);
    position.setZ(index, position.getZ(index) * squeeze);
  }
  const [top, bottom] = [new Color('#46528f'), new Color('#1d2759')];
  return paint(geometry, ({ y }) =>
    top.clone().lerp(bottom, Math.min(1, -y / 2.6)).multiplyScalar(0.9 + random() * 0.2),
  );
}

// Winds up the side that faces the viewer.
function trailPoint(share) {
  const angle = Math.PI / 2 + 0.95 * (1 - share * 0.55) * Math.cos(Math.PI * 4 * share);
  const radius = ISLAND * 0.86 * (1 - share) ** 0.92;
  const [x, z] = [Math.cos(angle) * radius, Math.sin(angle) * radius - 0.2 * share];
  return new Vector3(x, heightAt(x, z) + 0.05, z);
}

function buildTrail() {
  const points = Array.from({ length: 90 }, (_, index) => trailPoint(index / 89));
  const curve = new CatmullRomCurve3(points);
  const tube = () => new TubeGeometry(curve, TRAIL_STEPS, 0.05, TRAIL_SIDES);
  const path = new Mesh(tube(), glowing('#c1cae2', 0.35));
  const walked = new Mesh(tube(), glowing(STAR));
  walked.scale.setScalar(1.002);
  const lamps = Array.from({ length: LAMPS }, (_, index) => {
    const at = (index + 0.5) / LAMPS;
    const lamp = new Mesh(new SphereGeometry(0.06, 8, 6), glowing('#8791c4'));
    lamp.position.copy(curve.getPointAt(at)).add(new Vector3(0, 0.2, 0));
    return { at, lamp };
  });
  const group = new Group();
  group.add(path, walked, ...lamps.map(({ lamp }) => lamp));
  return { group, curve, walked, lamps };
}

function buildCamp(id, curve) {
  const { color, at, side } = CAMPS[id];
  const camp = new Group();
  const spot = curve.getPointAt(at);
  const [x, z] = [spot.x + side, spot.z + 0.1];
  camp.position.set(x, heightAt(x, z), z);
  const cloth = solid(color, { emissive: color, emissiveIntensity: 0.1 });
  const tent = new Mesh(new ConeGeometry(0.36, 0.46, 4), cloth);
  tent.position.y = 0.2;
  tent.rotation.y = Math.PI / 4 + side * 0.4;
  const beam = new Mesh(new CylinderGeometry(0.05, 0.2, 2.4, 12, 1, true), glowing(color, 0.28));
  beam.position.y = 1.35;
  beam.visible = false;
  // Larger than the tent, so that a finger can hit it.
  const target = new Mesh(new SphereGeometry(0.6, 8, 6), glowing(color, 0));
  target.userData.id = id;
  camp.add(tent, beam, target);
  return { id, camp, cloth, beam, target, share: 0 };
}

function buildClimber() {
  const climber = new Group();
  const body = new Mesh(new CapsuleGeometry(0.1, 0.16, 4, 10), solid(STAR));
  body.position.y = 0.22;
  const head = new Mesh(new SphereGeometry(0.085, 12, 10), solid('#f3c9a8'));
  head.position.y = 0.46;
  const hat = new Mesh(new ConeGeometry(0.1, 0.14, 10), solid('#f17194'));
  hat.position.y = 0.56;
  const pack = new Mesh(new BoxGeometry(0.15, 0.2, 0.1), solid('#66a0ee'));
  pack.position.set(0, 0.25, -0.13);
  const lantern = new Mesh(new SphereGeometry(0.05, 10, 8), glowing('#fff0b8'));
  lantern.position.set(0.17, 0.24, 0.06);
  const light = new Mesh(new SphereGeometry(0.22, 12, 10), glowing('#ffe08a', 0.2));
  light.position.copy(lantern.position);
  climber.add(body, head, hat, pack, lantern, light);
  climber.scale.setScalar(1.6);
  return climber;
}

function buildFlag() {
  const group = new Group();
  group.position.set(0, heightAt(0, -0.2) - 0.05, -0.2);
  const pole = new Mesh(new CylinderGeometry(0.022, 0.022, 1.1, 6), solid('#f7f3e6'));
  pole.position.y = 0.55;
  const geometry = new PlaneGeometry(0.62, 0.36, 8, 1);
  geometry.translate(0.31, 0, 0);
  const cloth = new Mesh(geometry, new MeshBasicMaterial({ color: STAR, side: 2 }));
  const beam = new Mesh(new CylinderGeometry(0.06, 0.5, 5, 16, 1, true), glowing(STAR, 0.22));
  beam.position.y = 2.6;
  beam.visible = false;
  group.add(pole, cloth, beam);
  return { group, cloth, beam };
}

function buildHut() {
  const hut = new Group();
  const walls = new Mesh(new BoxGeometry(0.62, 0.4, 0.5), solid('#8c5f5f'));
  walls.position.y = 0.2;
  const roof = new Mesh(new ConeGeometry(0.56, 0.36, 4), solid('#33407f'));
  roof.position.y = 0.58;
  roof.rotation.y = Math.PI / 4;
  const pane = (x) => {
    const mesh = new Mesh(new PlaneGeometry(0.13, 0.15), glowing('#ffe08a'));
    mesh.position.set(x, 0.22, 0.256);
    return mesh;
  };
  hut.add(walls, roof, pane(-0.16), pane(0.16));
  hut.position.set(-2.75, 0.02, 1.75);
  hut.rotation.y = 0.45;
  return hut;
}

function buildDetails() {
  const random = createRandom(31);
  const details = new Group();
  const lake = new Mesh(new CircleGeometry(0.72, 22), glowing('#7fb4f5', 0.85));
  lake.rotation.x = -Math.PI / 2;
  lake.position.set(2.75, 0.04, 1.6);
  lake.scale.set(1.15, 0.72, 1);
  details.add(lake, buildHut());
  const colors = ['#a5bcf9', '#c8a8f5', '#8fe3dd'];
  for (let index = 0; index < 22; index += 1) {
    const angle = random() * Math.PI * 2;
    const radius = ISLAND * (0.84 + random() * 0.1);
    const [x, z] = [Math.cos(angle) * radius, Math.sin(angle) * radius];
    const size = 0.07 + random() * 0.13;
    const isCrystal = index % 3 === 0;
    const mesh = isCrystal
      ? new Mesh(
          new OctahedronGeometry(size),
          solid(colors[index % 9 === 0 ? 0 : index % 2 ? 1 : 2], { emissive: '#4653a8' }),
        )
      : new Mesh(new IcosahedronGeometry(size, 0), solid('#6570b4'));
    if (isCrystal) mesh.scale.y = 2.4;
    mesh.position.set(x, heightAt(x, z) + size * 0.7, z);
    mesh.rotation.y = random() * 3;
    details.add(mesh);
  }
  return details;
}

function buildCloud(random) {
  const cloud = new Group();
  const material = solid('#dfe5ff', { transparent: true, opacity: 0.9, emissive: '#5a69b5' });
  for (let index = 0; index < 4; index += 1) {
    const puff = new Mesh(new IcosahedronGeometry(0.24 + random() * 0.2, 1), material);
    puff.position.set(index * 0.34 - 0.5, random() * 0.12, random() * 0.2);
    puff.scale.y = 0.7;
    cloud.add(puff);
  }
  return cloud;
}

// The sun by day, and the moon in the evening and at night.
function buildLight() {
  const hour = new Date().getHours();
  const isDay = hour >= 6 && hour < 18;
  const color = isDay ? '#ffc96b' : '#f6ecc9';
  const light = new Group();
  light.add(new Mesh(new SphereGeometry(0.95, 32, 24), glowing(color)));
  for (const [size, opacity] of [[1.25, 0.16], [1.7, 0.08]]) {
    light.add(new Mesh(new SphereGeometry(size, 32, 24), glowing(color, opacity)));
  }
  light.position.set(3.7, 3.9, -5);
  return light;
}

/**
 * A day as a climb. update() takes { share, areas } from 0 to 1: how much of the day is done, which
 * is how far up the climber stands, and the same for each area, which lights its camp.
 */
export function createMountain(container, { onSelect, reducedMotion }) {
  const island = new Group();
  const { group: trail, curve, walked, lamps } = buildTrail();
  const camps = Object.keys(CAMPS).map((id) => buildCamp(id, curve));
  const climber = buildClimber();
  const flag = buildFlag();
  island.add(buildGround(), buildRoots(), trail, climber, flag.group, buildDetails());
  island.add(...camps.map(({ camp }) => camp));
  const random = createRandom(47);
  const clouds = Array.from({ length: 6 }, (_, index) => {
    const cloud = buildCloud(random);
    cloud.userData = {
      speed: 0.05 + random() * 0.05,
      start: index * 2.2,
      y: 0.9 + random() * 2.6,
      z: index % 2 ? 2.6 : -2.6,
    };
    return cloud;
  });

  let goal = 0;
  let at = null; // Where the climber is. Null until the first update.

  function show(seconds, moving) {
    const spot = curve.getPointAt(at);
    climber.position.copy(spot);
    if (moving) climber.position.y += Math.abs(Math.sin(seconds * 9)) * 0.06;
    const ahead = curve.getTangentAt(Math.min(0.999, at));
    climber.rotation.y = at > 0.985 ? 0 : Math.atan2(ahead.x, ahead.z);
    walked.geometry.setDrawRange(0, Math.round(at * TRAIL_STEPS) * TRAIL_SIDES * 6);
    for (const { at: place, lamp } of lamps) lamp.material.color.set(place <= at ? '#ffe9a6' : '#7f89bd');
    flag.cloth.position.y = 0.3 + 0.6 * at;
    flag.beam.visible = at >= 1;
  }

  const stage = createStage(container, {
    reducedMotion,
    fov: 24,
    onFrame(seconds, step) {
      if (at === null) return false;
      const moving = at !== goal;
      if (moving) {
        const left = goal - at;
        const reach = step * CLIMB_PER_SECOND;
        at = reducedMotion || Math.abs(left) <= reach ? goal : at + Math.sign(left) * reach;
      }
      show(seconds, moving);
      const time = reducedMotion ? 0 : seconds;
      island.rotation.y = Math.sin(time * 0.18) * 0.2;
      island.position.y = Math.sin(time * 0.5) * 0.08;
      const waves = flag.cloth.geometry.getAttribute('position');
      for (let index = 0; index < waves.count; index += 1) {
        const x = waves.getX(index);
        waves.setZ(index, Math.sin(x * 9 - time * 5) * 0.07 * x);
      }
      waves.needsUpdate = true;
      for (const cloud of clouds) {
        const { speed, start, y, z } = cloud.userData;
        cloud.position.set(((start + time * speed) % 13.2) - 6.6, y, z);
      }
      return at !== goal;
    },
    onResize(aspect) {
      // Far enough away for the whole island to fit in.
      const size = Math.max(8.7, 10 / aspect);
      const distance = size / (2 * Math.tan((stage.camera.fov * Math.PI) / 360));
      stage.camera.position.set(0, 3.4, distance);
      stage.camera.lookAt(0, 1.5, 0);
    },
  });
  const { scene, camera, canvas } = stage;
  scene.add(island, buildLight(), ...clouds);

  const raycaster = new Raycaster();
  function campUnder(event) {
    const area = canvas.getBoundingClientRect();
    const point = new Vector2(
      ((event.clientX - area.left) / area.width) * 2 - 1,
      -((event.clientY - area.top) / area.height) * 2 + 1,
    );
    raycaster.setFromCamera(point, camera);
    return raycaster.intersectObjects(camps.map(({ target }) => target))[0]?.object.userData.id;
  }
  canvas.addEventListener('click', (event) => {
    const id = campUnder(event);
    if (id) onSelect(id);
  });
  canvas.addEventListener('pointermove', (event) => {
    canvas.style.cursor = campUnder(event) ? 'pointer' : '';
  });

  return {
    update({ share = 0, areas = {} }) {
      goal = Math.min(1, Math.max(0, share));
      at ??= reducedMotion ? goal : Math.max(0, goal - 0.15);
      for (const item of camps) {
        const done = areas[item.id] ?? 0;
        item.cloth.emissiveIntensity = 0.12 + 0.6 * done;
        item.beam.visible = done >= 1;
      }
      stage.schedule();
    },
    dispose: stage.dispose,
  };
}
