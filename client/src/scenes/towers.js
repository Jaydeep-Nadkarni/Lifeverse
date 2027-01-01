import {
  BoxGeometry,
  CanvasTexture,
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NearestFilter,
  RepeatWrapping,
  SRGBColorSpace,
  SphereGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildingFor } from '../focus/buildings.js';
import { createRandom } from './stage.js';

const CELLS = 8; // Windows along each side of the picture that is repeated on the walls.
const CELL = 0.13;
const PIXELS = 16;

// Two pictures with the same windows: how the walls look, and how they shine.
function drawWindows() {
  const random = createRandom(41);
  const [look, shine] = ['#2b3c78', '#000000'].map((color) => {
    const canvas = document.createElement('canvas');
    canvas.width = CELLS * PIXELS;
    canvas.height = CELLS * PIXELS;
    const draw = canvas.getContext('2d');
    draw.fillStyle = color;
    draw.fillRect(0, 0, canvas.width, canvas.height);
    return draw;
  });
  for (let cell = 0; cell < CELLS * CELLS; cell += 1) {
    const lit = random();
    const color = lit < 0.42 ? '#f5d073' : lit < 0.62 ? '#a5bcf9' : null;
    const box = [(cell % CELLS) * PIXELS + 3, Math.floor(cell / CELLS) * PIXELS + 4, 10, 8];
    look.fillStyle = color ?? '#152357';
    look.fillRect(...box);
    if (!color) continue;
    shine.fillStyle = color;
    shine.fillRect(...box);
  }
  return [look, shine].map(({ canvas }) => {
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.magFilter = NearestFilter;
    texture.wrapS = RepeatWrapping;
    texture.wrapT = RepeatWrapping;
    return texture;
  });
}

let shared = null;
export function towerMaterials() {
  if (!shared) {
    const [map, emissiveMap] = drawWindows();
    shared = {
      walls: new MeshStandardMaterial({
        map,
        emissiveMap,
        emissive: '#ffffff',
        emissiveIntensity: 0.85,
        roughness: 0.45,
        metalness: 0.2,
      }),
      trim: new MeshStandardMaterial({ color: '#586fac', roughness: 0.4, metalness: 0.3 }),
      star: new MeshBasicMaterial({ color: '#f5d073' }),
      light: new MeshBasicMaterial({ color: '#a5bcf9' }),
    };
  }
  return shared;
}

// Whole windows on the sides, and plain wall on top. `shift` makes buildings differ.
function addWindows(geometry, around, height, shift) {
  const { uv, normal } = geometry.attributes;
  const columns = Math.max(1, Math.round(around / CELL));
  const rows = Math.max(1, Math.round(height / CELL));
  for (let index = 0; index < uv.count; index += 1) {
    const flat = Math.abs(normal.getY(index)) > 0.9;
    uv.setXY(
      index,
      flat ? 0 : (uv.getX(index) * columns + shift) / CELLS,
      flat ? 0 : (uv.getY(index) * rows + shift) / CELLS,
    );
  }
  return geometry;
}

const heightFor = (minutes) => 0.7 + (Math.min(minutes, 120) / 120) * 3.4;

const SHAPES = {
  pod(height, { wall, add }) {
    const body = height * 0.5;
    wall(new CylinderGeometry(0.44, 0.44, body, 20), 2.7, body, 0, body / 2);
    add('trim', new SphereGeometry(0.44, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0, body);
    add('light', new CylinderGeometry(0.46, 0.46, 0.04, 20), 0, body);
    add('star', new SphereGeometry(0.06, 8, 6), 0, body + 0.46);
  },
  round(height, { wall, add, plot }) {
    const sides = [20, 6, 4, 8][plot % 4];
    wall(new CylinderGeometry(0.32, 0.4, height, sides), 2.3, height, 0, height / 2);
    for (let y = 0.5; y < height - 0.1; y += 0.5) {
      const around = 0.42 - (y / height) * 0.07;
      add('light', new CylinderGeometry(around, around, 0.04, sides), 0, y);
    }
    add('trim', new CylinderGeometry(0.46, 0.34, 0.14, sides), 0, height + 0.07);
    add('star', new ConeGeometry(0.05, 0.5, 8), 0, height + 0.38);
  },
  stepped(height, { wall, add }) {
    let top = 0;
    for (const [width, share] of [
      [0.88, 0.45],
      [0.64, 0.33],
      [0.4, 0.22],
    ]) {
      const part = height * share;
      wall(new BoxGeometry(width, part, width), width, part, 0, top + part / 2);
      top += part;
      add('light', new BoxGeometry(width + 0.03, 0.035, width + 0.03), 0, top);
    }
    add('star', new ConeGeometry(0.05, 0.6, 8), 0, top + 0.3);
  },
  twin(height, { wall, add }) {
    for (const [x, tall] of [
      [-0.26, height],
      [0.26, height * 0.84],
    ]) {
      wall(new BoxGeometry(0.36, tall, 0.66), 0.5, tall, x, tall / 2);
      add('light', new BoxGeometry(0.39, 0.035, 0.69), x, tall);
      add('star', new ConeGeometry(0.035, 0.4, 8), x, tall + 0.2);
    }
    add('trim', new BoxGeometry(0.3, 0.16, 0.34), 0, height * 0.55);
    add('star', new BoxGeometry(0.31, 0.03, 0.36), 0, height * 0.55 - 0.09);
  },
};

// The shapes of one building, standing on the ground, sorted by material. `plot` is its place in
// the city. It varies the look, so that sessions of the same length do not all look the same.
export function towerParts(minutes, plot = 0) {
  const parts = { walls: [], trim: [], star: [], light: [] };
  const add = (material, geometry, x, y) => parts[material].push(geometry.translate(x, y, 0));
  const wall = (geometry, around, height, x, y) =>
    add('walls', addWindows(geometry, around, height, plot * 3), x, y);
  SHAPES[buildingFor(minutes).kind](heightFor(minutes), { wall, add, plot });
  return parts;
}

// Draws many shapes as one mesh per material, so that a big city stays light.
export function mergeParts(list, materials = towerMaterials()) {
  const group = new Group();
  for (const [name, material] of Object.entries(materials)) {
    const geometries = list.flatMap((parts) => parts[name] ?? []);
    if (geometries.length === 0) continue;
    group.add(new Mesh(mergeGeometries(geometries), material));
    for (const geometry of geometries) geometry.dispose();
  }
  return group;
}
