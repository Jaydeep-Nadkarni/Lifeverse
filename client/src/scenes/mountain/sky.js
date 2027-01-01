import {
  AdditiveBlending,
  BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  PlaneGeometry,
  Points,
  SRGBColorSpace,
  ShaderMaterial,
  Sprite,
  SpriteMaterial,
  Vector3,
} from 'three';
import { createRandom } from '../stage.js';
import { noise } from './terrain.js';

const DAY = {
  sun: '#fff0cf',
  power: 3.3,
  from: [-9, 6.5, 2.6],
  above: '#c4d4ff',
  below: '#39478c',
  fill: 1.35,
  haze: '#7d92da',
  grass: '#2f7d68',
  water: '#2f5fb5',
  disc: '#ffe3a0',
  glow: '#ffd68a',
  cloud: ['#ffffff', '#a9b8ee'],
};
const GOLD = {
  ...DAY,
  sun: '#ffb27c',
  power: 3.6,
  from: [-9, 4.4, 2.2],
  above: '#a9b2f2',
  below: '#3a3a80',
  haze: '#8a7cc6',
  grass: '#37705f',
  water: '#4a559f',
  disc: '#ffbe85',
  glow: '#ff9a72',
  cloud: ['#ffd9c9', '#9a8fd6'],
};
const NIGHT = {
  ...DAY,
  sun: '#b4c6ff',
  power: 1.9,
  from: [-8, 7, 3],
  above: '#7d90dd',
  below: '#1e2a63',
  fill: 1.1,
  haze: '#3b4d9c',
  grass: '#28594f',
  water: '#1f3478',
  disc: '#f3eeda',
  glow: '#b9c8ff',
  cloud: ['#aebbf0', '#4a5aa8'],
};

// The light of the hour outside.
export function lookAt(hour) {
  if (hour >= 8 && hour < 17) return DAY;
  return (hour >= 5 && hour < 8) || (hour >= 17 && hour < 20) ? GOLD : NIGHT;
}

function paint(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'));
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

function blob(pen, x, y, radius, strength, color = '255,255,255') {
  const shade = pen.createRadialGradient(x, y, 0, x, y, radius);
  shade.addColorStop(0, `rgba(${color},${strength})`);
  shade.addColorStop(0.55, `rgba(${color},${strength * 0.45})`);
  shade.addColorStop(1, `rgba(${color},0)`);
  pen.fillStyle = shade;
  pen.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

const softDot = () => paint(64, 64, (pen) => blob(pen, 32, 32, 32, 1));

export function buildGlow(color, size, opacity) {
  const glow = new Sprite(
    new SpriteMaterial({
      map: softDot(),
      color,
      opacity,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    }),
  );
  glow.scale.setScalar(size);
  return glow;
}

export function buildSun(look) {
  const group = new Group();
  const disc = new Sprite(
    new SpriteMaterial({
      map: paint(128, 128, (pen) => {
        pen.fillStyle = '#fff';
        pen.beginPath();
        pen.arc(64, 64, 61, 0, Math.PI * 2);
        pen.fill();
        if (look !== NIGHT) return;
        blob(pen, 48, 50, 20, 0.16, '90,100,150');
        blob(pen, 78, 74, 26, 0.16, '90,100,150');
        blob(pen, 74, 36, 12, 0.14, '90,100,150');
      }),
      color: look.disc,
      transparent: true,
      depthWrite: false,
    }),
  );
  disc.scale.setScalar(1.7);
  group.add(buildGlow(look.glow, 8.5, 0.3), buildGlow(look.glow, 3.8, 0.4), disc);
  group.position.set(-5.6, 5.6, -16);
  return group;
}

// Ranges far away, each one paler, that end in the mist.
export function buildRanges(look) {
  const group = new Group();
  const ranges = [
    { z: -13, y: 2.1, tall: 2.6, scale: 0.42, seed: 11, color: look.haze, opacity: 0.38 },
    { z: -10.5, y: 1.3, tall: 2.3, scale: 0.55, seed: 47, color: look.haze, opacity: 0.6 },
  ];
  for (const { z, y, tall, scale, seed, color, opacity } of ranges) {
    const geometry = new PlaneGeometry(46, 1, 260, 1);
    const position = geometry.getAttribute('position');
    const alpha = new Float32BufferAttribute(new Float32Array(position.count), 1);
    for (let index = 0; index < position.count; index += 1) {
      const isTop = position.getY(index) > 0;
      const x = position.getX(index) * scale;
      const crest =
        noise(x + seed, seed) * 0.62 +
        (1 - Math.abs(2 * noise(x * 2.6 + seed, 3) - 1)) * 0.28 +
        noise(x * 9, seed) * 0.1;
      position.setY(index, isTop ? y + crest * tall : -1.5);
      alpha.setX(index, isTop ? opacity : 0);
    }
    geometry.setAttribute('alpha', alpha);
    const range = new Mesh(
      geometry,
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { color: { value: new Color(color) } },
        vertexShader: /* glsl */ `
          attribute float alpha;
          varying float vAlpha;
          void main() {
            vAlpha = alpha;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          uniform vec3 color;
          varying float vAlpha;
          void main() {
            gl_FragColor = vec4(color, vAlpha);
            #include <colorspace_fragment>
          }`,
      }),
    );
    range.position.z = z;
    group.add(range);
  }
  return group;
}

function cloudPicture(seed, [light, shade]) {
  const random = createRandom(seed);
  return paint(320, 150, (pen) => {
    for (let index = 0; index < 70; index += 1) {
      const along = random();
      const swell = Math.sin(along * Math.PI) ** 0.7;
      const radius = 12 + random() * 30 * swell;
      const x = 44 + along * 232;
      blob(pen, x, 104 - random() * 62 * swell - radius * 0.2, radius, 0.34);
    }
    pen.globalCompositeOperation = 'source-atop';
    const fall = pen.createLinearGradient(0, 24, 0, 132);
    fall.addColorStop(0, light);
    fall.addColorStop(1, shade);
    pen.fillStyle = fall;
    pen.fillRect(0, 0, 320, 150);
  });
}

const SPAN = 30;

// Clouds that drift past, in front of the mountain and behind it, and mist at its foot.
export function buildClouds(look) {
  const random = createRandom(47);
  const pictures = [3, 8, 21].map((seed) => cloudPicture(seed, look.cloud));
  const group = new Group();
  const sprite = (index, opacity) =>
    new Sprite(
      new SpriteMaterial({ map: pictures[index % 3], opacity, transparent: true, depthWrite: false }),
    );
  const drifting = [];
  const add = (cloud, { wide, tall, x, y, z, speed }) => {
    cloud.scale.set(wide, tall, 1);
    cloud.position.set(x, y, z);
    group.add(cloud);
    drifting.push({ cloud, x, speed, y });
  };
  for (let index = 0; index < 7; index += 1) {
    const isNear = index % 3 === 0;
    const wide = 2.6 + random() * 2.2;
    add(sprite(index, isNear ? 0.72 : 0.85), {
      wide,
      tall: wide * 0.46,
      x: index * 4.3 - SPAN / 2,
      y: isNear ? 2.3 + random() * 0.7 : 4.2 + random() * 2.2,
      z: isNear ? 0.6 : -8.5 - random() * 2,
      speed: isNear ? 0.16 : 0.07 + random() * 0.04,
    });
  }
  for (let index = 0; index < 6; index += 1) {
    add(sprite(index, 0.3), {
      wide: 9,
      tall: 1.7,
      x: index * 5 - SPAN / 2,
      y: 0.95 + random() * 0.5,
      z: -6.6 + random() * 0.8,
      speed: 0.05,
    });
  }
  return {
    group,
    move(time) {
      for (const { cloud, x, speed, y } of drifting) {
        cloud.position.x = ((((x + time * speed + SPAN / 2) % SPAN) + SPAN) % SPAN) - SPAN / 2;
        cloud.position.y = y + Math.sin(time * 0.25 + x) * 0.05;
      }
    },
  };
}

// Small specks that rise or blow away from a place: snow, smoke or sparks.
export function buildSpecks({ count, color, size, opacity, spread, drift, speed, glows = false }) {
  const random = createRandom(count + Math.round(size * 100));
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(new Float32Array(count * 3), 3));
  const seeds = Array.from({ length: count * 4 }, random);
  geometry.setAttribute('seed', new Float32BufferAttribute(seeds, 4));
  const uniforms = {
    time: { value: 0 },
    shown: { value: 1 },
    color: { value: new Color(color) },
    size: { value: size },
    opacity: { value: opacity },
    spread: { value: spread },
    drift: { value: new Vector3(...drift) },
    speed: { value: speed },
    pixels: { value: 600 },
  };
  const specks = new Points(
    geometry,
    new ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      ...(glows && { blending: AdditiveBlending }),
      vertexShader: /* glsl */ `
        attribute vec4 seed;
        uniform float time, size, spread, speed, pixels;
        uniform vec3 drift;
        varying float vLife;
        void main() {
          vLife = fract(seed.x + time * speed * (0.7 + seed.y * 0.6));
          vec3 place = (seed.yzw - 0.5) * spread * (0.3 + vLife);
          place += drift * vLife;
          place.x += sin(time * 1.3 + seed.w * 20.0) * 0.05 * vLife;
          place.y += sin(time * 0.9 + seed.z * 20.0) * 0.05 * vLife;
          vec4 view = modelViewMatrix * vec4(place, 1.0);
          gl_Position = projectionMatrix * view;
          gl_PointSize = size * (0.5 + seed.z) * pixels / -view.z;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 color;
        uniform float opacity, shown;
        varying float vLife;
        void main() {
          float edge = smoothstep(0.5, 0.05, length(gl_PointCoord - 0.5));
          float life = smoothstep(0.0, 0.12, vLife) * (1.0 - vLife);
          gl_FragColor = vec4(color, edge * life * opacity * shown);
          #include <colorspace_fragment>
        }`,
    }),
  );
  specks.frustumCulled = false;
  return { specks, uniforms };
}

// Northern lights, for a day on which everything is done.
export function buildAurora() {
  const uniforms = { time: { value: 0 }, shown: { value: 0 } };
  const aurora = new Mesh(
    new PlaneGeometry(34, 8, 1, 1),
    new ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      blending: AdditiveBlending,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        uniform float time, shown;
        float wave(float x, float shift) {
          return sin(x * 5.0 + time * 0.22 + shift) * 0.5 + sin(x * 11.0 - time * 0.31 + shift * 2.0) * 0.3;
        }
        float curtain(float shift, float base) {
          float foot = base + wave(vUv.x, shift) * 0.11;
          float above = vUv.y - foot;
          float rays = 0.62 + 0.38 * sin(vUv.x * 130.0 + sin(vUv.x * 31.0 + time * 0.5) * 4.0);
          return smoothstep(0.0, 0.05, above) * exp(-above * 5.0) * rays;
        }
        void main() {
          float sides = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.78, vUv.x);
          vec3 color = vec3(0.25, 0.95, 0.66) * curtain(0.0, 0.3) + vec3(0.55, 0.42, 1.0) * curtain(2.1, 0.44);
          gl_FragColor = vec4(color * sides * smoothstep(1.0, 0.7, vUv.y), 1.0) * shown * 0.8;
        }`,
    }),
  );
  aurora.position.set(0, 6.4, -14);
  return { aurora, uniforms };
}
