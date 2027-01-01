import {
  BufferAttribute,
  CatmullRomCurve3,
  Color,
  Mesh,
  MeshLambertMaterial,
  PlaneGeometry,
  ShaderMaterial,
  Vector3,
} from 'three';

export const SUMMIT = { x: 0.9, z: -2.6, y: 5.9 };
const REACH = 6.6; // How far the foot of the main peak is from its middle.
export const LAKE = { x: 5.6, z: 2.2, radius: 1.9 };
const WIDTH = 30;
const DEPTH = 15;
const COLUMNS = 300;
const ROWS = 150;
const TRAIL_POINTS = 110;
const LEDGE = 0.34;

const smooth = (from, to, value) => {
  const share = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return share * share * (3 - 2 * share);
};
const mix = (a, b, share) => a + (b - a) * share;

function hash(x, z) {
  const value = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return value - Math.floor(value);
}
export function noise(x, z) {
  const [left, top] = [Math.floor(x), Math.floor(z)];
  const [u, v] = [smooth(0, 1, x - left), smooth(0, 1, z - top)];
  return mix(
    mix(hash(left, top), hash(left + 1, top), u),
    mix(hash(left, top + 1), hash(left + 1, top + 1), u),
    v,
  );
}

// Sharp crests with gullies between them, as ice and water leave them.
function ridges(x, z) {
  const bentX = x + 0.9 * noise(x * 0.5 + 7, z * 0.5);
  const bentZ = z + 0.9 * noise(x * 0.5, z * 0.5 + 19);
  let [sum, size, scale, weight] = [0, 0.5, 0.42, 1];
  for (let octave = 0; octave < 6; octave += 1) {
    const crest = (1 - Math.abs(2 * noise(bentX * scale + octave * 17, bentZ * scale) - 1)) ** 2;
    sum += crest * size * weight;
    weight = Math.min(1, crest * 1.6);
    size *= 0.52;
    scale *= 2.07;
  }
  return sum;
}

const PEAKS = [
  { x: SUMMIT.x, z: SUMMIT.z, y: SUMMIT.y, reach: REACH },
  { x: -4.6, z: -4.6, y: 4.3, reach: 5.2 },
  { x: 5.9, z: -4.9, y: 4.0, reach: 5 },
  { x: -9.6, z: -4.4, y: 3.3, reach: 5 },
  { x: 10.4, z: -4, y: 3.1, reach: 4.8 },
];
const peakAt = ({ x: middleX, z: middleZ, y, reach }, x, z) =>
  y * Math.max(0, 1 - Math.hypot(x - middleX, z - middleZ) / reach) ** 1.28;

// Winds up the side that faces the viewer, as [x, z].
const trail = Array.from({ length: TRAIL_POINTS }, (_, index) => {
  const share = index / (TRAIL_POINTS - 1);
  const angle = Math.PI / 2 + 0.16 + 0.78 * (1 - share * 0.45) * Math.cos(Math.PI * 5 * share);
  const radius = REACH * 0.86 * (1 - share) ** 0.95;
  return [SUMMIT.x + Math.cos(angle) * radius, SUMMIT.z + Math.sin(angle) * radius];
});
const trailHeight = (x, z) => 0.22 + peakAt(PEAKS[0], x, z) * 0.97;

function distanceToTrail(x, z) {
  let nearest = Infinity;
  for (const [trailX, trailZ] of trail) {
    nearest = Math.min(nearest, (x - trailX) ** 2 + (z - trailZ) ** 2);
  }
  return Math.sqrt(nearest);
}

export function heightAt(x, z) {
  const rough = ridges(x, z);
  const rise = Math.max(...PEAKS.map((peak) => peakAt(peak, x, z)));
  const hills = 0.3 + 0.4 * noise(x * 0.45 + 3, z * 0.45) + 0.1 * noise(x * 1.7, z * 1.7);
  let height = hills * smooth(5.5, 1, z) + rise * (0.56 + 0.62 * rough);
  const shore = Math.hypot((x - LAKE.x) / 1.5, z - LAKE.z) / LAKE.radius;
  height = mix(-0.4, height, smooth(0.55, 1.1, shore + 0.16 * noise(x * 1.4, z * 1.4)));
  // The trail runs on a ledge, so that no crest hides it.
  const away = distanceToTrail(x, z);
  return mix(trailHeight(x, z), height, smooth(LEDGE * 0.5, LEDGE * 2.6, away));
}

export function buildTrailCurve() {
  return new CatmullRomCurve3(
    trail.map(([x, z]) => new Vector3(x, trailHeight(x, z) + 0.05, z)),
  );
}
export const isNearTrail = (x, z) => distanceToTrail(x, z) < 0.42;

const NOISE = /* glsl */ `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  float grain(vec2 p) { return noise(p * 2.3) * 0.5 + noise(p * 7.1) * 0.3 + noise(p * 19.0) * 0.2; }
`;

// Grass, rock and snow are chosen for every pixel, from how high and how steep the ground is.
export function buildGround(look) {
  const geometry = new PlaneGeometry(WIDTH, DEPTH, COLUMNS, ROWS);
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, 0, -3);
  const position = geometry.getAttribute('position');
  const heights = new Float32Array(position.count);
  for (let index = 0; index < position.count; index += 1) {
    heights[index] = heightAt(position.getX(index), position.getZ(index));
    position.setY(index, heights[index]);
  }
  geometry.computeVertexNormals();
  geometry.setAttribute('height', new BufferAttribute(heights, 1));

  const material = new MeshLambertMaterial({ color: '#ffffff' });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.haze = { value: new Color(look.haze) };
    shader.uniforms.grass = { value: new Color(look.grass) };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPlace;\nvarying vec3 vUp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPlace = position;\nvUp = normal;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vPlace;
        varying vec3 vUp;
        uniform vec3 haze;
        uniform vec3 grass;
        ${NOISE}`,
      )
      .replace(
        '#include <color_fragment>',
        `float rough = grain(vec2(vPlace.x, vPlace.z - vPlace.y));
        float level = normalize(vUp).y;
        float layers = noise(vec2(vPlace.x * 0.7 + vPlace.z * 0.5, vPlace.y * 6.0 + rough * 2.0));
        vec3 rock = mix(vec3(0.105, 0.125, 0.25), vec3(0.3, 0.33, 0.5), layers * 0.55 + rough * 0.45);
        float isGreen = smoothstep(1.75, 0.55, vPlace.y + rough * 0.9) * smoothstep(0.5, 0.74, level + rough * 0.16);
        float isSnow = smoothstep(2.15, 3.15, vPlace.y + rough * 1.1)
          * smoothstep(0.5, 0.62, level + (rough - 0.5) * 0.34 + (vPlace.y - 3.0) * 0.035);
        vec3 ground = mix(rock, grass * (0.65 + rough * 0.7), isGreen);
        ground = mix(ground, vec3(0.42, 0.38, 0.36), smoothstep(0.1, 0.02, abs(vPlace.y - 0.02)) * 0.7);
        diffuseColor.rgb = mix(ground, vec3(0.93, 0.95, 1.0), isSnow);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `vec2 spot = vec2(vPlace.x, vPlace.z - vPlace.y);
        vec3 bump = vec3(grain(spot) - grain(spot + vec2(0.03, 0.0)), 0.0,
                         grain(spot) - grain(spot + vec2(0.0, 0.03)));
        normal = normalize(normal + (viewMatrix * vec4(bump, 0.0)).xyz * mix(3.4, 1.1, isSnow));`,
      )
      .replace(
        '#include <dithering_fragment>',
        `float far = smoothstep(-1.5, -9.0, vPlace.z) * 0.5 + smoothstep(1.6, 0.0, vPlace.y) * smoothstep(1.0, -5.0, vPlace.z) * 0.35;
        gl_FragColor.rgb = mix(gl_FragColor.rgb, haze, min(0.75, far));
        #include <dithering_fragment>`,
      );
  };
  const ground = new Mesh(geometry, material);
  ground.receiveShadow = true;
  ground.castShadow = true;
  return ground;
}

// Lies under the whole land and shows where the ground is lower.
export function buildWater(look) {
  const material = new ShaderMaterial({
    transparent: true,
    uniforms: {
      time: { value: 0 },
      deep: { value: new Color(look.water) },
      sky: { value: new Color(look.haze) },
      shine: { value: new Color(look.sun) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vPlace;
      void main() {
        vPlace = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(vPlace, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vPlace;
      uniform float time;
      uniform vec3 deep;
      uniform vec3 sky;
      uniform vec3 shine;
      ${NOISE}
      void main() {
        vec2 p = vec2(vPlace.x * 1.6, vPlace.z * 5.0);
        float waves = noise(p + vec2(time * 0.25, time * 0.5)) + noise(p * 2.1 - vec2(time * 0.35, time * 0.2));
        float sparkle = smoothstep(1.52, 1.78, waves) * smoothstep(4.6, 0.6, abs(vPlace.x - 4.8));
        vec3 color = mix(deep, sky, 0.25 + 0.45 * smoothstep(3.6, 0.6, vPlace.z) + 0.12 * waves);
        gl_FragColor = vec4(color + shine * sparkle * 0.55, 0.94);
        #include <colorspace_fragment>
      }`,
  });
  const water = new Mesh(new PlaneGeometry(WIDTH, 9), material);
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, 0, 1.5);
  return water;
}
