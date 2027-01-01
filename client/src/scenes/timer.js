import {
  Color,
  CylinderGeometry,
  EdgesGeometry,
  Group,
  InstancedMesh,
  LineBasicMaterial,
  LineSegments,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Plane,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three';
import { createStage } from './stage.js';
import { mergeParts, towerMaterials, towerParts } from './towers.js';

const BEADS = 60;
const RING = 1.75;
const LIT = new Color('#f5d073');
const DARK = new Color('#45588d');
const CHOSEN = new Color('#a5bcf9');
const LONGEST = 120;
const TOP = 4.8; // A little above the tallest building.

function removeAll(group) {
  group.traverse((object) => object.geometry?.dispose());
  group.clear();
}

/**
 * The building of this session, inside a ring of sixty lights. update() takes
 * { progress, minutes, plot, running }. Before the start it shows what the chosen length builds. After it,
 * the building rises from the ground inside its outline, and the lights count along.
 */
export function createTimer(container, { reducedMotion }) {
  let running = false;
  let built = null;
  let top = 0;
  let height = 0;
  let target = TOP;
  const cut = new Plane(new Vector3(0, -1, 0), TOP);
  const materials = Object.fromEntries(
    Object.entries(towerMaterials()).map(([name, material]) => {
      const own = material.clone();
      own.clippingPlanes = [cut];
      return [name, own];
    }),
  );
  const outline = new LineBasicMaterial({ color: '#a5bcf9', transparent: true, opacity: 0.5 });
  const solid = new Group();
  const plan = new Group();
  const turning = new Group();
  turning.add(solid, plan);

  const plate = new Mesh(
    new CylinderGeometry(2, 1.7, 0.22, 48),
    new MeshStandardMaterial({ color: '#28396f', roughness: 0.6 }),
  );
  plate.position.y = -0.11;
  const edge = new Mesh(
    new TorusGeometry(2, 0.025, 8, 64).rotateX(Math.PI / 2),
    new MeshBasicMaterial({ color: '#a5bcf9' }),
  );
  const builder = new Mesh(
    new TorusGeometry(0.78, 0.03, 8, 48).rotateX(Math.PI / 2),
    new MeshBasicMaterial({ color: '#f5d073' }),
  );
  const beads = new InstancedMesh(new SphereGeometry(0.05, 10, 8), new MeshBasicMaterial(), BEADS);
  const matrix = new Matrix4();
  for (let index = 0; index < BEADS; index += 1) {
    // Starts at the back and runs clockwise, like a clock lying on the table.
    const angle = (index / BEADS) * Math.PI * 2;
    matrix.makeTranslation(Math.sin(angle) * RING, 0.05, -Math.cos(angle) * RING);
    beads.setMatrixAt(index, matrix);
    beads.setColorAt(index, DARK);
  }

  // Closer to a small building, farther from a tall one.
  let view = null;
  let aspect = 1;
  function look() {
    const size = view ?? top;
    const distance = (8.4 + size * 1.3) * Math.max(1, 0.95 / aspect);
    stage.camera.position.set(0, distance * 0.36, distance);
    stage.camera.lookAt(0, size * 0.42, 0);
  }

  const stage = createStage(container, {
    reducedMotion,
    fov: 26,
    onFrame(seconds, step) {
      height = reducedMotion ? target : height + (target - height) * Math.min(1, step * 4);
      cut.constant = height;
      const near =
        reducedMotion || view === null ? top : view + (top - view) * Math.min(1, step * 5);
      if (near !== view) {
        view = near;
        look();
      }
      builder.visible = running;
      builder.position.y = height;
      if (reducedMotion) return false;
      builder.scale.setScalar(1 + Math.sin(seconds * 2.4) * 0.05);
      turning.rotation.y += step * 0.22;
      return true;
    },
    onResize(next) {
      aspect = next;
      look();
    },
  });
  stage.renderer.localClippingEnabled = true;
  stage.scene.add(turning, plate, edge, builder, beads);

  return {
    update({ progress = 0, minutes = LONGEST, plot = 0, running: next = false }) {
      const key = `${minutes}-${plot}`;
      if (built !== key) {
        removeAll(solid);
        removeAll(plan);
        solid.add(mergeParts([towerParts(minutes, plot)], materials));
        top = 0;
        for (const geometry of Object.values(towerParts(minutes, plot)).flat()) {
          geometry.computeBoundingBox();
          top = Math.max(top, geometry.boundingBox.max.y);
          plan.add(new LineSegments(new EdgesGeometry(geometry, 30), outline));
          geometry.dispose();
        }
        built = key;
      }
      if (next && !running) height = 0;
      running = next;
      plan.visible = running;
      target = running ? 0.02 + progress * top : TOP;
      if (!running) height = TOP;
      const lit = Math.round((running ? progress : minutes / LONGEST) * BEADS);
      for (let index = 0; index < BEADS; index += 1) {
        beads.setColorAt(index, index < lit ? (running ? LIT : CHOSEN) : DARK);
      }
      beads.instanceColor.needsUpdate = true;
      stage.schedule();
    },
    dispose() {
      stage.dispose();
      for (const material of Object.values(materials)) material.dispose();
    },
  };
}
