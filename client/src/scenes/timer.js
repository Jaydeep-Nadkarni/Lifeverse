import {
  Color,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  SphereGeometry,
} from 'three';
import { createStage } from './stage.js';

const BEADS = 60;
const RING = 2.6;
const LIT = new Color('#ffdca3');
const DARK = new Color('#39415f');
const CHOSEN = new Color('#a98a62');
const LONGEST = 120;

/**
 * A crystal inside a ring of sixty lights. update() takes { progress, minutes, running }. Before the
 * start, the crystal and the lit part of the ring show the chosen length. After it, progress.
 */
export function createTimer(container, { reducedMotion }) {
  let running = false;
  let turn = 0;
  let size = 1;
  let scale = null;
  const crystal = new Mesh(
    new IcosahedronGeometry(1.25, 0),
    new MeshStandardMaterial({ color: '#ffb58a', roughness: 0.35, metalness: 0.1, flatShading: true }),
  );
  const inner = new Mesh(
    new IcosahedronGeometry(1.75, 1),
    new MeshBasicMaterial({ color: '#ffdca3', wireframe: true, transparent: true, opacity: 0.16 }),
  );
  const beads = new InstancedMesh(new SphereGeometry(0.085, 12, 8), new MeshBasicMaterial(), BEADS);
  const matrix = new Matrix4();
  for (let index = 0; index < BEADS; index += 1) {
    // Starts at the top and runs clockwise, like a clock.
    const angle = Math.PI / 2 - (index / BEADS) * Math.PI * 2;
    matrix.makeTranslation(Math.cos(angle) * RING, Math.sin(angle) * RING, 0);
    beads.setMatrixAt(index, matrix);
    beads.setColorAt(index, DARK);
  }

  const stage = createStage(container, {
    reducedMotion,
    onFrame(seconds, step) {
      // Grows softly to the chosen size.
      scale = reducedMotion || scale === null ? size : scale + (size - scale) * Math.min(1, step * 8);
      crystal.scale.setScalar(scale * (running ? 1 + Math.sin(seconds * 1.6) * 0.04 : 1));
      if (reducedMotion) return false;
      turn += step * (running ? 0.55 : 0.15);
      crystal.rotation.set(turn * 0.4, turn, 0);
      inner.rotation.set(-turn * 0.2, -turn * 0.5, 0);
      return true;
    },
    onResize(aspect) {
      stage.camera.position.set(0, 0, 11.4 * Math.max(1, 1 / aspect));
    },
  });
  const group = new Group();
  group.add(crystal, inner, beads);
  stage.scene.add(group);

  return {
    update({ progress = 0, minutes = LONGEST, running: next = false }) {
      running = next;
      size = 0.7 + (minutes / LONGEST) * 0.45;
      const lit = Math.round((running ? progress : minutes / LONGEST) * BEADS);
      const color = running ? LIT : CHOSEN;
      for (let index = 0; index < BEADS; index += 1) {
        beads.setColorAt(index, index < lit ? color : DARK);
      }
      beads.instanceColor.needsUpdate = true;
      stage.schedule();
    },
    dispose: stage.dispose,
  };
}
