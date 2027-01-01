import {
  BoxGeometry,
  CanvasTexture,
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshLambertMaterial,
  NearestFilter,
  RepeatWrapping,
  SRGBColorSpace,
  SphereGeometry,
  TorusGeometry,
} from 'three';

// Simple shapes, shared by everything in the city, so that a full city stays light to draw.
const box = new BoxGeometry(1, 1, 1);
const cylinder = new CylinderGeometry(0.5, 0.5, 1, 20);
const cone = new ConeGeometry(0.5, 1, 20);
const pyramid = new ConeGeometry(0.7071, 1, 4);
const sphere = new SphereGeometry(0.5, 20, 14);
const ring = new TorusGeometry(0.5, 0.06, 8, 24);
for (const shape of [box, cylinder, cone, pyramid, sphere, ring]) shape.userData.shared = true;

const materials = new Map();
function paint(color, options) {
  const key = `${color}${options ? JSON.stringify(options) : ''}`;
  if (!materials.has(key)) materials.set(key, new MeshLambertMaterial({ color, ...options }));
  return materials.get(key);
}

function part(geometry, material, [x, y, z], [width, height, depth], turn = 0) {
  const mesh = new Mesh(geometry, typeof material === 'string' ? paint(material) : material);
  mesh.position.set(x, y, z);
  mesh.scale.set(width, height, depth);
  mesh.rotation.y = turn;
  return mesh;
}

function group(...parts) {
  const result = new Group();
  result.add(...parts);
  return result;
}

// Walls with windows. One small picture per colour, repeated per floor.
const walls = new Map();
function wall(color, glass, floors) {
  const key = `${color}${glass}${floors}`;
  if (!walls.has(key)) {
    const canvas = document.createElement('canvas');
    canvas.width = 32;
    canvas.height = 16;
    const draw = canvas.getContext('2d');
    draw.fillStyle = color;
    draw.fillRect(0, 0, 32, 16);
    draw.fillStyle = glass;
    for (const x of [3, 13, 23]) draw.fillRect(x, 4, 6, 8);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.magFilter = NearestFilter;
    texture.wrapT = RepeatWrapping;
    texture.repeat.set(1, floors);
    walls.set(key, new MeshLambertMaterial({ map: texture }));
  }
  return walls.get(key);
}

const FLOOR = 0.42;

// Each district has its own style. `stage` (1 to 4) is how far a building has grown.
const BUILDINGS = {
  health(stage, plot) {
    const floors = stage;
    const height = floors * FLOOR;
    const roof = plot % 2 ? '#aa4964' : '#c95d7b';
    const parts = [
      part(box, wall('#f7f3e6', '#586fac', floors), [0, height / 2, 0], [0.95, height, 0.8]),
      part(pyramid, roof, [0, height + 0.2, 0], [1.08, 0.4, 0.92], Math.PI / 4),
    ];
    if (stage >= 3) {
      parts.push(
        part(box, '#f7f3e6', [0.62, 0.28, 0.1], [0.4, 0.56, 0.5]),
        part(box, roof, [0.62, 0.59, 0.1], [0.46, 0.06, 0.56]),
      );
    }
    return group(...parts);
  },
  wealth(stage, plot) {
    const parts = [];
    let top = 0;
    for (let step = 0; step < stage; step += 1) {
      const width = 1 - step * 0.2;
      const floors = step === 0 ? 2 : 1 + ((plot + step) % 2);
      const height = floors * FLOOR;
      const color = step % 2 ? '#d99d5a' : '#f0dac2';
      parts.push(
        part(box, wall(color, '#6d4204', floors), [0, top + height / 2, 0], [width, height, width]),
        part(box, '#bc7300', [0, top + height + 0.02, 0], [width + 0.05, 0.05, width + 0.05]),
      );
      top += height + 0.04;
    }
    if (stage >= 3) parts.push(part(sphere, '#f5d073', [0, top + 0.12, 0], [0.24, 0.24, 0.24]));
    return group(...parts);
  },
  career(stage, plot) {
    const floors = stage * 2 + (plot % 2);
    const height = floors * FLOOR;
    const width = 0.78;
    const color = plot % 3 === 0 ? '#366fb8' : '#4987d9';
    const parts = [
      part(box, wall(color, '#cde0f9', floors), [0, height / 2, 0], [width, height, width]),
      part(box, '#f7f3e6', [0, height + 0.03, 0], [width + 0.05, 0.07, width + 0.05]),
    ];
    if (stage >= 2) parts.push(part(box, '#93c1fe', [0.14, height + 0.14, 0.1], [0.26, 0.18, 0.26]));
    if (stage >= 4) parts.push(part(cylinder, '#f17194', [-0.18, height + 0.4, -0.1], [0.04, 0.75, 0.04]));
    return group(...parts);
  },
  wellness(stage, plot) {
    const parts = [part(cylinder, '#f7f3e6', [0, 0.05, 0], [1.15, 0.1, 1.15])];
    let top = 0.1;
    for (let step = 0; step < stage; step += 1) {
      const width = 0.92 - step * 0.17;
      parts.push(
        part(cylinder, step % 2 ? '#f7f3e6' : '#c4e7db', [0, top + 0.19, 0], [width, 0.38, width]),
        part(cone, plot % 2 ? '#008666' : '#00a07c', [0, top + 0.48, 0], [width + 0.34, 0.24, width + 0.34]),
      );
      top += 0.44;
    }
    return group(...parts);
  },
};

export const buildBuilding = (district, { plot, stage }) => BUILDINGS[district](stage, plot);

const FLOWERS = ['#f17194', '#f5d073', '#93c1fe', '#f7f3e6'];

// Decorations that move carry `userData.animate(seconds)`.
const DECORATIONS = {
  flowers: () =>
    group(
      part(cylinder, '#8b5500', [0, 0.04, 0], [0.6, 0.08, 0.6]),
      ...Array.from({ length: 8 }, (_, index) => {
        const angle = (index / 8) * Math.PI * 2;
        const at = [Math.cos(angle) * 0.19, 0.14, Math.sin(angle) * 0.19];
        return part(sphere, FLOWERS[index % 4], at, [0.13, 0.13, 0.13]);
      }),
    ),
  lamp: () =>
    group(
      part(cylinder, '#364983', [0, 0.45, 0], [0.06, 0.9, 0.06]),
      part(sphere, paint('#f5d073', { emissive: '#f5d073', emissiveIntensity: 0.7 }), [0, 0.95, 0], [0.2, 0.2, 0.2]),
    ),
  bench: () =>
    group(
      part(box, '#8b5500', [0, 0.2, 0], [0.62, 0.05, 0.22]),
      part(box, '#8b5500', [0, 0.36, -0.1], [0.62, 0.2, 0.04]),
      part(box, '#364983', [-0.24, 0.09, 0], [0.05, 0.18, 0.2]),
      part(box, '#364983', [0.24, 0.09, 0], [0.05, 0.18, 0.2]),
    ),
  rocket: () =>
    group(
      part(cylinder, '#586fac', [0, 0.03, 0], [0.7, 0.06, 0.7]),
      part(cylinder, '#f7f3e6', [0, 0.55, 0], [0.3, 0.8, 0.3]),
      part(cone, '#f17194', [0, 1.12, 0], [0.3, 0.36, 0.3]),
      part(sphere, '#66a0ee', [0, 0.7, 0.13], [0.14, 0.14, 0.08]),
      ...[0, 1, 2].map((index) => {
        const angle = (index * Math.PI * 2) / 3;
        const at = [Math.sin(angle) * 0.2, 0.22, Math.cos(angle) * 0.2];
        return part(box, '#f17194', at, [0.05, 0.32, 0.2], angle);
      }),
    ),
  pond: () =>
    group(
      part(cylinder, '#f0dac2', [0, 0.02, 0], [0.9, 0.05, 0.9]),
      part(cylinder, '#7cadef', [0, 0.04, 0], [0.78, 0.05, 0.78]),
      part(sphere, '#ffffff', [0.1, 0.11, 0], [0.18, 0.11, 0.12]),
      part(sphere, '#ffffff', [0.18, 0.19, 0], [0.08, 0.09, 0.08]),
      part(cone, '#ffb256', [0.24, 0.19, 0], [0.04, 0.05, 0.04]),
    ),
  fountain: () =>
    group(
      part(cylinder, '#c1cae2', [0, 0.08, 0], [0.9, 0.16, 0.9]),
      part(cylinder, '#7cadef', [0, 0.15, 0], [0.76, 0.05, 0.76]),
      part(cylinder, '#c1cae2', [0, 0.32, 0], [0.12, 0.4, 0.12]),
      part(cylinder, '#c1cae2', [0, 0.5, 0], [0.42, 0.06, 0.42]),
      part(sphere, '#cde0f9', [0, 0.62, 0], [0.22, 0.26, 0.22]),
    ),
  windmill() {
    const blades = group(
      ...[0, 1, 2, 3].map((index) => {
        const arm = group(part(box, '#f7f3e6', [0, 0.34, 0], [0.12, 0.6, 0.03]));
        arm.rotation.z = (index * Math.PI) / 2;
        return arm;
      }),
    );
    blades.position.set(0, 0.95, 0.24);
    const mill = group(
      part(cylinder, '#f7f3e6', [0, 0.45, 0], [0.42, 0.9, 0.42]),
      part(cone, '#c95d7b', [0, 1.05, 0], [0.54, 0.34, 0.54]),
      blades,
    );
    mill.userData.animate = (seconds) => {
      blades.rotation.z = seconds * 0.7;
    };
    return mill;
  },
  balloon() {
    const balloon = group(
      part(sphere, '#f17194', [0, 1.1, 0], [0.8, 0.92, 0.8]),
      part(ring, '#f5d073', [0, 1.1, 0], [0.8, 0.8, 1.2]),
      part(box, '#8b5500', [0, 0.42, 0], [0.2, 0.16, 0.2]),
    );
    balloon.children[1].rotation.x = Math.PI / 2;
    const model = group(balloon);
    model.userData.animate = (seconds) => {
      balloon.position.y = 1.5 + Math.sin(seconds * 0.6) * 0.15;
    };
    model.userData.animate(0);
    return model;
  },
};

export const buildDecoration = (type) => DECORATIONS[type]();
