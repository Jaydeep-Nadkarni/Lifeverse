import {
  BoxGeometry,
  BufferGeometry,
  CapsuleGeometry,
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
  MeshLambertMaterial,
  PlaneGeometry,
  Quaternion,
  SphereGeometry,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRandom } from '../stage.js';
import { buildGlow, buildSpecks } from './sky.js';
import { heightAt, isNearTrail, noise } from './terrain.js';

const solid = (color, more) => new MeshLambertMaterial({ color, ...more });
const TREES = 620;

function pine() {
  const layers = [
    [0.2, 0.3, 0.2],
    [0.155, 0.27, 0.35],
    [0.105, 0.24, 0.5],
  ].map(([radius, tall, y]) => new ConeGeometry(radius, tall, 7).translate(0, y, 0));
  const trunk = new CylinderGeometry(0.025, 0.035, 0.12, 5).translate(0, 0.04, 0);
  return mergeGeometries([trunk, ...layers]);
}

const steepness = (x, z) =>
  Math.hypot(heightAt(x + 0.1, z) - heightAt(x, z), heightAt(x, z + 0.1) - heightAt(x, z)) / 0.1;

// A forest where trees would grow: in groups, not too high and not too steep. It moves in the wind.
// `clear` lists the places that must stay in view.
export function buildForest(clear) {
  const hides = (x, z) =>
    clear.some((spot) => Math.abs(x - spot.x) < 0.75 && z > spot.z - 0.5 && z < spot.z + 2.2);
  const random = createRandom(23);
  const spots = [];
  for (let tries = 0; tries < 9000 && spots.length < TREES; tries += 1) {
    const [x, z] = [random() * 24 - 12, random() * 8.6 - 4.4];
    if (noise(x * 0.9 + 40, z * 0.9) < 0.42 + random() * 0.16) continue;
    if (hides(x, z)) continue;
    const y = heightAt(x, z);
    if (y < 0.14 || y > 1.9 + random() * 0.5 || isNearTrail(x, z)) continue;
    if (steepness(x, z) < 1.15) spots.push([x, y, z]);
  }
  const wind = { value: 0 };
  const material = solid('#ffffff');
  material.onBeforeCompile = (shader) => {
    shader.uniforms.wind = wind;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float wind;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float gust = sin(wind * 1.6 + instanceMatrix[3].x * 0.9) + 0.5 * sin(wind * 2.9 + instanceMatrix[3].z * 2.0);
        transformed.x += gust * 0.035 * transformed.y * transformed.y * 2.0;`,
      );
  };
  const forest = new InstancedMesh(pine(), material, spots.length);
  const [low, high] = [new Color('#1f5a50'), new Color('#4d8d84')];
  const [turn, up] = [new Quaternion(), new Vector3(0, 1, 0)];
  spots.forEach(([x, y, z], index) => {
    const size = 0.75 + random() * 0.75;
    turn.setFromAxisAngle(up, random() * 6);
    forest.setMatrixAt(
      index,
      new Matrix4().compose(
        new Vector3(x, y - 0.04, z),
        turn,
        new Vector3(size, size * (0.95 + random() * 0.4), size),
      ),
    );
    const color = low.clone().lerp(high, Math.min(1, y / 2.4) * 0.7 + random() * 0.3);
    forest.setColorAt(index, color);
  });
  forest.castShadow = true;
  forest.receiveShadow = true;
  return { forest, wind };
}

// A long three-sided block: a tent, or a roof.
function wedge(wide, tall, long) {
  const [w, h, l] = [wide / 2, tall, long / 2];
  const faces = [
    [-w, 0, l, w, 0, l, 0, h, l],
    [w, 0, -l, -w, 0, -l, 0, h, -l],
    [w, 0, l, w, 0, -l, 0, h, -l],
    [w, 0, l, 0, h, -l, 0, h, l],
    [-w, 0, -l, -w, 0, l, 0, h, l],
    [-w, 0, -l, 0, h, l, 0, h, -l],
  ];
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(faces.flat(), 3));
  geometry.computeVertexNormals();
  return geometry;
}

// Each area of life has a camp on the way up. `at` is how far up the trail it stands.
const CAMPS = {
  health: { color: '#f17194', at: 0.1, side: [0.1, 0.52] },
  wealth: { color: '#ffb256', at: 0.315, side: [-0.12, 0.42] },
  career: { color: '#66a0ee', at: 0.52, side: [0.4, 0.3] },
  wellness: { color: '#81eccc', at: 0.72, side: [-0.42, 0.22] },
};
export const CAMP_IDS = Object.keys(CAMPS);

// Its tent lights up with the area's goals. Once they are all done, a fire burns beside it.
export function buildCamp(id, curve) {
  const { color, at, side } = CAMPS[id];
  const camp = new Group();
  const spot = curve.getPointAt(at);
  const [x, z] = [spot.x + side[0], spot.z + side[1]];
  camp.position.set(x, Math.max(heightAt(x, z), spot.y - 0.14), z);

  const cloth = solid(color, { emissive: color, side: DoubleSide });
  const tent = new Mesh(wedge(0.56, 0.44, 0.6), cloth);
  const door = new Mesh(wedge(0.2, 0.29, 0.01), new MeshBasicMaterial({ color: '#2a2352' }));
  door.position.z = 0.303;
  const shelter = new Group();
  shelter.add(tent, door);
  shelter.rotation.y = side[0] > 0 ? -0.5 : 0.5;
  tent.castShadow = true;

  const light = buildGlow(color, 1.5, 0);
  light.position.set(0, 0.22, 0.35);
  const fire = buildGlow('#ffb45e', 0.55, 0);
  fire.position.set(side[0] > 0 ? -0.42 : 0.42, 0.12, 0.3);
  const sparks = buildSpecks({
    count: 16,
    color: '#ffc46b',
    size: 0.05,
    opacity: 1,
    spread: 0.2,
    drift: [0.1, 0.9, 0],
    speed: 0.45,
    glows: true,
  });
  sparks.specks.position.copy(fire.position);
  // Larger than the tent, so that a finger can hit it.
  const target = new Mesh(
    new SphereGeometry(0.62, 8, 6),
    new MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
  );
  target.position.y = 0.25;
  target.userData.id = id;
  camp.add(shelter, light, fire, sparks.specks, target);

  let goal = 0;
  let share = 0;
  return {
    id,
    camp,
    target,
    sparks,
    set(next) {
      goal = next;
    },
    // Returns whether it is still changing.
    move(time, step, atOnce) {
      share = atOnce ? goal : share + (goal - share) * Math.min(1, step * 2.5);
      const isLit = Math.max(0, share * 5 - 4);
      const flicker = 0.85 + 0.1 * Math.sin(time * 11 + at * 40) + 0.05 * Math.sin(time * 23);
      cloth.emissiveIntensity = 0.1 + 0.75 * share;
      light.material.opacity = 0.5 * share;
      fire.material.opacity = isLit * flicker;
      fire.scale.setScalar(0.5 + 0.12 * flicker);
      sparks.uniforms.shown.value = isLit;
      return Math.abs(goal - share) > 0.005;
    },
  };
}

function limb(length, width, color) {
  const joint = new Group();
  const part = new Mesh(new CapsuleGeometry(width, length, 3, 8), solid(color));
  part.position.y = -length / 2;
  part.castShadow = true;
  joint.add(part);
  return joint;
}

// Walks with arms and legs, rests, and cheers at the top.
export function buildClimber() {
  const climber = new Group();
  const body = new Group();
  const coat = new Mesh(new CapsuleGeometry(0.1, 0.15, 5, 12), solid('#f5b54a'));
  coat.position.y = 0.37;
  const head = new Mesh(new SphereGeometry(0.083, 16, 12), solid('#e9b593'));
  head.position.y = 0.6;
  const cap = new Mesh(new SphereGeometry(0.09, 16, 8, 0, Math.PI * 2, 0, 1.55), solid('#d9476f'));
  cap.position.y = 0.612;
  const bobble = new Mesh(new SphereGeometry(0.028, 8, 6), solid('#ffffff'));
  bobble.position.y = 0.715;
  const scarf = new Mesh(new CylinderGeometry(0.075, 0.085, 0.05, 12), solid('#d9476f'));
  scarf.position.y = 0.52;
  const pack = new Mesh(new BoxGeometry(0.17, 0.23, 0.11), solid('#3f74c9'));
  pack.position.set(0, 0.4, -0.13);
  const roll = new Mesh(new CylinderGeometry(0.035, 0.035, 0.2, 10), solid('#81eccc'));
  roll.rotation.z = Math.PI / 2;
  roll.position.set(0, 0.54, -0.13);
  const [left, right] = [limb(0.15, 0.04, '#33407f'), limb(0.15, 0.04, '#33407f')];
  left.position.set(-0.055, 0.25, 0);
  right.position.set(0.055, 0.25, 0);
  const [leftArm, rightArm] = [limb(0.14, 0.032, '#f5b54a'), limb(0.14, 0.032, '#f5b54a')];
  leftArm.position.set(-0.125, 0.46, 0);
  rightArm.position.set(0.125, 0.46, 0);
  const pole = new Mesh(new CylinderGeometry(0.01, 0.01, 0.46, 6), solid('#f7f3e6'));
  pole.position.set(0, -0.3, 0.05);
  rightArm.add(pole);
  const lantern = buildGlow('#ffdf8e', 0.9, 0.55);
  lantern.position.set(-0.2, 0.34, 0.1);
  const lamp = new Mesh(new SphereGeometry(0.032, 8, 6), new MeshBasicMaterial({ color: '#fff3c4' }));
  lamp.position.copy(lantern.position);
  for (const part of [coat, head, pack]) part.castShadow = true;
  body.add(coat, head, cap, bobble, scarf, pack, roll, leftArm, rightArm, lantern, lamp);
  climber.add(body, left, right);
  climber.scale.setScalar(1.15);

  return {
    climber,
    pose(time, { isWalking, isAtTop }) {
      const swing = isWalking ? Math.sin(time * 8) : 0;
      left.rotation.x = swing * 0.65;
      right.rotation.x = -swing * 0.65;
      body.rotation.x = isWalking ? 0.14 : 0;
      body.rotation.z = isWalking ? Math.sin(time * 8) * 0.04 : 0;
      body.position.y = isWalking
        ? Math.abs(Math.cos(time * 8)) * 0.025
        : Math.sin(time * 1.8) * 0.006;
      head.rotation.y = isWalking ? 0 : Math.sin(time * 0.6) * 0.5;
      const cheer = isAtTop && !isWalking ? 1 : 0;
      leftArm.rotation.x = cheer ? 0 : -swing * 0.6;
      leftArm.rotation.z = cheer ? -2.5 + Math.sin(time * 5) * 0.18 : -0.16;
      rightArm.rotation.x = cheer ? 0 : swing * 0.6 - 0.3;
      rightArm.rotation.z = cheer ? 2.5 - Math.sin(time * 5) * 0.18 : 0.16;
    },
  };
}

export function buildFlag(color) {
  const group = new Group();
  const pole = new Mesh(new CylinderGeometry(0.018, 0.026, 1.05, 8), solid('#f7f3e6'));
  pole.position.y = 0.52;
  const geometry = new PlaneGeometry(0.66, 0.38, 14, 4).translate(0.33, 0, 0);
  const cloth = new Mesh(geometry, solid(color, { side: DoubleSide, emissive: color, emissiveIntensity: 0.25 }));
  group.add(pole, cloth);
  const flat = geometry.getAttribute('position').clone();
  return {
    group,
    wave(time, height) {
      cloth.position.y = height;
      const position = geometry.getAttribute('position');
      for (let index = 0; index < position.count; index += 1) {
        const x = flat.getX(index);
        const bend = Math.sin(x * 8 - time * 6) * 0.1 + Math.sin(x * 15 - time * 9) * 0.025;
        position.setZ(index, bend * x * 1.6);
        position.setY(index, flat.getY(index) - x * x * 0.1 + Math.cos(x * 7 - time * 6) * 0.02 * x);
      }
      position.needsUpdate = true;
      geometry.computeVertexNormals();
    },
  };
}

export function buildCabin() {
  const cabin = new Group();
  const walls = new Mesh(new BoxGeometry(0.8, 0.4, 0.56), solid('#7a5046'));
  walls.position.y = 0.2;
  const gable = new Mesh(wedge(0.56, 0.3, 0.79), solid('#7a5046'));
  gable.position.y = 0.4;
  gable.rotation.y = Math.PI / 2;
  const roof = new Mesh(wedge(0.78, 0.37, 0.94), solid('#e9edff'));
  roof.position.y = 0.38;
  roof.rotation.y = Math.PI / 2;
  const chimney = new Mesh(new BoxGeometry(0.1, 0.28, 0.1), solid('#56608f'));
  chimney.position.set(0.22, 0.72, -0.08);
  const window = (x) => {
    const pane = new Mesh(new PlaneGeometry(0.15, 0.15), new MeshBasicMaterial({ color: '#ffd98a' }));
    pane.position.set(x, 0.22, 0.285);
    return pane;
  };
  const glow = buildGlow('#ffcf7a', 1.5, 0.35);
  glow.position.set(0, 0.22, 0.4);
  const smoke = buildSpecks({
    count: 26,
    color: '#dfe5ff',
    size: 0.3,
    opacity: 0.3,
    spread: 0.16,
    drift: [0.7, 1.5, 0],
    speed: 0.13,
  });
  smoke.specks.position.set(0.22, 0.86, -0.08);
  cabin.add(walls, gable, roof, chimney, window(-0.2), window(0.2), glow, smoke.specks);
  for (const part of [walls, roof]) part.castShadow = true;
  const [x, z] = [-3.9, 1.7];
  cabin.position.set(x, heightAt(x, z) - 0.03, z);
  cabin.rotation.y = 0.35;
  return { cabin, smoke };
}

// A few birds that circle in front of the peak.
export function buildBirds() {
  const group = new Group();
  const material = new MeshBasicMaterial({ color: '#eef1ff', side: DoubleSide });
  const wing = (side) => {
    const geometry = new BufferGeometry();
    const points = [0, 0, 0.05, 0, 0, -0.05, side * 0.2, 0, -0.03];
    geometry.setAttribute('position', new Float32BufferAttribute(points, 3));
    return new Mesh(geometry, material);
  };
  const birds = Array.from({ length: 6 }, (_, index) => {
    const bird = new Group();
    const wings = [wing(-1), wing(1)];
    bird.add(...wings);
    group.add(bird);
    return { bird, wings, behind: index * 0.085, off: ((index % 3) - 1) * 0.28 };
  });
  return {
    group,
    fly(time) {
      for (const { bird, wings, behind, off } of birds) {
        const turn = time * 0.22 - behind;
        bird.position.set(
          Math.cos(turn) * (5.4 + off),
          4.6 + Math.sin(turn * 1.7) * 0.5 + off * 0.6,
          Math.sin(turn) * 2.2 + 0.6,
        );
        bird.rotation.y = -turn;
        // They beat their wings for a while, then glide.
        const beats = Math.max(0, Math.sin(time * 0.7 + behind * 9)) ** 0.5;
        const lift = 0.16 + Math.sin(time * 13 + behind * 30) * 0.6 * beats;
        wings[0].rotation.z = -lift;
        wings[1].rotation.z = lift;
      }
    },
  };
}
