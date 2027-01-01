import {
  Mesh,
  MeshBasicMaterial,
  PCFShadowMap,
  Raycaster,
  SphereGeometry,
  TubeGeometry,
  Vector2,
} from 'three';
import {
  CAMP_IDS,
  buildBirds,
  buildCabin,
  buildCamp,
  buildClimber,
  buildFlag,
  buildForest,
} from './mountain/life.js';
import {
  buildAurora,
  buildClouds,
  buildRanges,
  buildSpecks,
  buildSun,
  lookAt,
} from './mountain/sky.js';
import { LAKE, SUMMIT, buildGround, buildTrailCurve, buildWater, heightAt } from './mountain/terrain.js';
import { createStage } from './stage.js';

const GOLD = '#f5d073';
const TRAIL_STEPS = 260;
const TRAIL_SIDES = 6;
const LAMPS = 16;
const CLIMB_PER_SECOND = 0.075;
const ARRIVAL_SECONDS = 3.2;
// The land has no edges: it fades into the page.
const FADE =
  'linear-gradient(to right, transparent, #000 12%, #000 88%, transparent), linear-gradient(to bottom, transparent, #000 9%, #000 84%, transparent)';

const easeOut = (share) => 1 - (1 - share) ** 3;

function buildTrail(curve) {
  const tube = (width) => new TubeGeometry(curve, TRAIL_STEPS, width, TRAIL_SIDES);
  const path = new Mesh(
    tube(0.03),
    new MeshBasicMaterial({ color: '#dfe5ff', transparent: true, opacity: 0.5 }),
  );
  const walked = new Mesh(tube(0.045), new MeshBasicMaterial({ color: GOLD }));
  const lamps = Array.from({ length: LAMPS }, (_, index) => {
    const at = (index + 0.5) / LAMPS;
    const lamp = new Mesh(new SphereGeometry(0.055, 10, 8), new MeshBasicMaterial());
    lamp.position.copy(curve.getPointAt(at));
    lamp.position.y += 0.13;
    return { at, lamp };
  });
  return { parts: [path, walked, ...lamps.map(({ lamp }) => lamp)], walked, lamps };
}

/**
 * A day as a climb. update() takes { share, areas } from 0 to 1: how much of the day is done, which
 * is how far up the climber stands, and the same for each area, which lights its camp. A whole day
 * brings northern lights.
 */
export function createMountain(container, { onSelect, reducedMotion }) {
  const look = lookAt(new Date().getHours());
  const curve = buildTrailCurve();
  const trail = buildTrail(curve);
  const camps = CAMP_IDS.map((id) => buildCamp(id, curve));
  const { climber, pose } = buildClimber();
  const flag = buildFlag(GOLD);
  flag.group.position.set(SUMMIT.x + 0.3, heightAt(SUMMIT.x + 0.2, SUMMIT.z - 0.1) - 0.1, SUMMIT.z - 0.1);
  const water = buildWater(look);
  const clouds = buildClouds(look);
  const { cabin, smoke } = buildCabin();
  const shores = [-1.6, -0.5, 0.6, 1.7].map((aside) => ({ x: LAKE.x + aside, z: LAKE.z }));
  const { forest, wind } = buildForest([
    cabin.position,
    ...camps.map(({ camp }) => camp.position),
    ...shores,
  ]);
  const birds = buildBirds();
  const { aurora, uniforms: northernLight } = buildAurora();
  // Snow that the wind blows off the summit.
  const plume = buildSpecks({
    count: 130,
    color: '#f2f5ff',
    size: 0.15,
    opacity: 0.5,
    spread: 0.5,
    drift: [2.6, 0.35, 0.3],
    speed: 0.16,
  });
  plume.specks.position.set(SUMMIT.x, SUMMIT.y - 0.15, SUMMIT.z + 0.1);
  const specks = [plume, smoke, ...camps.map(({ sparks }) => sparks)];

  let goal = 0;
  let at = null; // Where the climber is. Null until the first update.
  let arrived = reducedMotion ? 1 : 0;
  let distance = 15;
  const pointer = { x: 0, y: 0 };
  const view = { x: 0, y: 0 };

  function placeClimber(time, isWalking) {
    climber.position.copy(curve.getPointAt(at));
    climber.position.y -= 0.04;
    const isAtTop = at > 0.985;
    const ahead = curve.getTangentAt(Math.min(0.999, at));
    const turn = isWalking && !isAtTop ? Math.atan2(ahead.x, ahead.z) : 0.25;
    const left = Math.atan2(Math.sin(turn - climber.rotation.y), Math.cos(turn - climber.rotation.y));
    climber.rotation.y += reducedMotion ? left : left * 0.12;
    pose(time, { isWalking, isAtTop });
    trail.walked.geometry.setDrawRange(0, Math.round(at * TRAIL_STEPS) * TRAIL_SIDES * 6);
    for (const { at: place, lamp } of trail.lamps) {
      lamp.material.color.set(place <= at ? '#fff0b8' : '#8a96cf');
    }
  }

  function placeCamera(time) {
    const coming = 1 - easeOut(arrived);
    const sway = reducedMotion ? 0 : Math.sin(time * 0.13) * 0.55;
    stage.camera.position.set(
      sway + view.x * 1.1 - coming * 3,
      4.3 + view.y * 0.5 + coming * 1.4,
      distance - 3 + coming * 3.5,
    );
    stage.camera.lookAt(view.x * 0.3, 2.45, -2.5);
  }

  const stage = createStage(container, {
    reducedMotion,
    fov: 27,
    onFrame(seconds, step) {
      if (at === null) return false;
      const time = reducedMotion ? 2 : seconds;
      const isWalking = at !== goal;
      if (isWalking) {
        const left = goal - at;
        const reach = step * CLIMB_PER_SECOND;
        at = reducedMotion || Math.abs(left) <= reach ? goal : at + Math.sign(left) * reach;
      }
      arrived = Math.min(1, arrived + step / ARRIVAL_SECONDS);
      const ease = Math.min(1, step * 2);
      view.x += (pointer.x - view.x) * ease;
      view.y += (pointer.y - view.y) * ease;
      const lights = at >= 1 ? 1 : 0;
      northernLight.shown.value += reducedMotion ? lights : (lights - northernLight.shown.value) * ease * 0.4;
      northernLight.time.value = time;
      const isChanging = camps.map((camp) => camp.move(time, step, reducedMotion)).some(Boolean);
      for (const { uniforms } of specks) uniforms.time.value = time;
      water.material.uniforms.time.value = time;
      wind.value = time;
      clouds.move(time);
      birds.fly(time);
      flag.wave(time, 0.34 + 0.5 * at);
      placeClimber(time, at !== goal);
      placeCamera(time);
      return at !== goal || isChanging;
    },
    onResize(aspect) {
      // Far enough away for the whole mountain to fit in.
      const size = Math.max(8.3, 10.4 / aspect);
      distance = size / (2 * Math.tan((stage.camera.fov * Math.PI) / 360));
      const pixels = container.clientHeight * stage.renderer.getPixelRatio();
      for (const { uniforms } of specks) uniforms.pixels.value = pixels * 2;
    },
  });
  const { scene, camera, canvas, renderer, sun, sky } = stage;
  canvas.style.maskImage = FADE;
  canvas.style.maskComposite = 'intersect';

  sun.color.set(look.sun);
  sun.intensity = look.power;
  sun.position.set(...look.from);
  sky.color.set(look.above);
  sky.groundColor.set(look.below);
  sky.intensity = look.fill;
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 3;
  sun.shadow.normalBias = 0.05;
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 8, bottom: -6, near: 0.1, far: 32 });
  sun.target.position.set(0, 1, -2);
  sun.position.add(sun.target.position).multiplyScalar(1.3);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  // The land and the light stay, so one drawing of the shadows is enough.
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;

  scene.add(sun.target, aurora, buildSun(look), buildRanges(look), clouds.group);
  scene.add(buildGround(look), water, forest, cabin, birds.group, plume.specks);
  scene.add(...trail.parts, climber, flag.group, ...camps.map(({ camp }) => camp));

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
    if (reducedMotion || event.pointerType === 'touch') return;
    const area = canvas.getBoundingClientRect();
    pointer.x = ((event.clientX - area.left) / area.width) * 2 - 1;
    pointer.y = 1 - ((event.clientY - area.top) / area.height) * 2;
  });
  canvas.addEventListener('pointerleave', () => {
    pointer.x = 0;
    pointer.y = 0;
  });

  return {
    update({ share = 0, areas = {} }) {
      goal = Math.min(1, Math.max(0, share));
      at ??= reducedMotion ? goal : Math.max(0, goal - 0.12);
      for (const camp of camps) camp.set(areas[camp.id] ?? 0);
      stage.schedule();
    },
    dispose: stage.dispose,
  };
}
