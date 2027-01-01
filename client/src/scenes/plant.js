import {
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  CubicBezierCurve3,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  LatheGeometry,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  SplineCurve,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three';
import { createStage } from './stage.js';

const FOV = 26;
const SEEN = { width: 4, height: 4.7 }; // What has to fit into the picture.
const GROW_SECONDS = 1.6;
const GOLDEN_ANGLE = MathUtils.degToRad(137.5);

// From the youngest in the middle to the oldest outside.
const LEAVES = [
  { reach: 0.1, height: 2.5, width: 0.3, droop: 1 },
  { reach: 0.62, height: 2.2, width: 0.4, droop: 0.98 },
  { reach: 0.95, height: 1.85, width: 0.46, droop: 0.92 },
  { reach: 1.18, height: 1.5, width: 0.48, droop: 0.84 },
  { reach: 1.3, height: 1.15, width: 0.46, droop: 0.74 },
  { reach: 1.25, height: 0.85, width: 0.4, droop: 0.62 },
  { reach: 0.8, height: 1.5, width: 0.36, droop: 0.95 },
];
const BLADE_FROM = 0.34; // Below it there is only the stem.
const ROWS = 36;
const COLUMNS = 14;
const YOUNG = new Color('#a6f2cf');
const OLD = new Color('#2fa483');

function softCircle(stops) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (const [at, color] of stops) gradient.addColorStop(at, color);
  context.fillStyle = gradient;
  context.fillRect(0, 0, 256, 256);
  return new CanvasTexture(canvas);
}

// A blade along the curve, hollow like a boat, and lighter towards its tip.
function buildBlade(curve, width, color) {
  const positions = [];
  const colors = [];
  const indices = [];
  const side = new Vector3(0, 0, 1);
  const shade = new Color();
  for (let row = 0; row <= ROWS; row += 1) {
    const along = row / ROWS;
    const at = MathUtils.lerp(BLADE_FROM, 1, along);
    const spine = curve.getPoint(at);
    const up = new Vector3().crossVectors(side, curve.getTangent(at));
    const half = width * Math.sin(Math.PI * along ** 0.72) ** 0.85;
    for (let column = 0; column <= COLUMNS; column += 1) {
      const across = (column / COLUMNS) * 2 - 1;
      const point = spine
        .clone()
        .addScaledVector(side, across * half)
        .addScaledVector(up, across ** 2 * half * 0.45);
      positions.push(...point);
      shade.copy(color).lerp(YOUNG, along * 0.35 + (1 - Math.abs(across)) ** 6 * 0.45);
      colors.push(shade.r, shade.g, shade.b);
    }
  }
  for (let row = 0; row < ROWS; row += 1) {
    for (let column = 0; column < COLUMNS; column += 1) {
      const first = row * (COLUMNS + 1) + column;
      const next = first + COLUMNS + 1;
      indices.push(first, next, first + 1, first + 1, next, next + 1);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function buildLeaf({ reach, height, width, droop }, index, materials) {
  const curve = new CubicBezierCurve3(
    new Vector3(0, 0, 0),
    new Vector3(reach * 0.08, height * 0.62, 0),
    new Vector3(reach * 0.5, height * 1.12, 0),
    new Vector3(reach, height * droop, 0),
  );
  const color = YOUNG.clone().lerp(OLD, 0.35 + (0.65 * index) / (LEAVES.length - 1));
  const leaf = new Group();
  leaf.add(
    new Mesh(buildBlade(curve, width, color), materials.leaf),
    new Mesh(new TubeGeometry(curve, 40, 0.026, 10), materials.stem),
  );
  leaf.rotation.y = index * GOLDEN_ANGLE + 0.5;
  return leaf;
}

function buildPot(materials) {
  const outline = [
    [0, -1.02],
    [0.34, -1],
    [0.52, -0.9],
    [0.66, -0.66],
    [0.74, -0.3],
    [0.76, 0],
    [0.735, 0.05],
    [0.69, 0.03],
    [0.67, -0.08],
  ].map(([x, y]) => new Vector2(x, y));
  const smooth = new SplineCurve(outline)
    .getPoints(90)
    .map(({ x, y }) => new Vector2(Math.max(0, x), y));
  const pot = new Group();
  const soil = new Mesh(new CircleGeometry(0.69, 48), materials.soil);
  soil.rotation.x = -Math.PI / 2;
  soil.position.y = -0.07;
  pot.add(new Mesh(new LatheGeometry(smooth, 96), materials.pot), soil);
  return pot;
}

/** One calm plant that floats, grows when it appears, and sways a little. Nothing to update. */
export function createPlant(container, { reducedMotion }) {
  const materials = {
    leaf: new MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: DoubleSide }),
    stem: new MeshStandardMaterial({ color: '#7fd9b4', roughness: 0.6 }),
    pot: new MeshStandardMaterial({ color: '#f4ecdc', roughness: 0.65, side: DoubleSide }),
    soil: new MeshStandardMaterial({ color: '#4a3b3f', roughness: 1 }),
  };
  const flat = (texture, rest) =>
    new MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, ...rest });
  const glowMaterial = flat(
    softCircle([
      [0, 'rgb(165 188 249 / 0.34)'],
      [0.5, 'rgb(165 188 249 / 0.13)'],
      [1, 'rgb(165 188 249 / 0)'],
    ]),
  );
  const shadowMaterial = flat(
    softCircle([
      [0, 'rgb(5 12 38 / 0.75)'],
      [1, 'rgb(5 12 38 / 0)'],
    ]),
  );

  const leaves = LEAVES.map((shape, index) => buildLeaf(shape, index, materials));
  const plant = new Group();
  plant.add(buildPot(materials), ...leaves);
  const glow = new Mesh(new PlaneGeometry(5, 5), glowMaterial);
  glow.position.set(0, 0.25, -1.5);
  const shadow = new Mesh(new PlaneGeometry(2.6, 0.5), shadowMaterial);
  shadow.position.set(0, -2.05, 0);

  let started = null;
  const stage = createStage(container, { reducedMotion, fov: FOV, onFrame, onResize });
  const { scene, camera } = stage;
  // Light from below too, so that the undersides of the leaves stay green.
  stage.sky.intensity = 2.4;
  stage.sky.groundColor.set('#8fa5e6');
  stage.sun.intensity = 2.4;
  scene.add(glow, shadow, plant);

  function onResize(aspect) {
    const half = Math.tan(MathUtils.degToRad(FOV / 2));
    const distance = Math.max(SEEN.height, SEEN.width / aspect) / 2 / half;
    camera.position.set(0, 1.5, distance);
    camera.lookAt(0, 0.28, 0);
  }

  function onFrame(seconds) {
    started ??= seconds;
    const time = reducedMotion ? 0 : seconds - started;
    const lift = Math.sin(time * 0.9) * 0.09;
    plant.position.y = -0.55 + lift;
    plant.rotation.y = Math.sin(time * 0.25) * 0.5;
    shadow.scale.setScalar(1 - lift);
    shadowMaterial.opacity = 0.9 - lift * 2;
    leaves.forEach((leaf, index) => {
      const grown = reducedMotion
        ? 1
        : MathUtils.smootherstep(time, index * 0.12, index * 0.12 + GROW_SECONDS);
      leaf.scale.setScalar(Math.max(0.001, grown));
      leaf.rotation.z = Math.sin(time * 1.1 + index * 1.3) * 0.022;
      leaf.rotation.x = Math.cos(time * 0.8 + index) * 0.018;
    });
    return !reducedMotion;
  }

  return {
    update() {},
    dispose() {
      for (const material of [...Object.values(materials), glowMaterial, shadowMaterial]) {
        material.map?.dispose();
        material.dispose();
      }
      stage.dispose();
    },
  };
}
