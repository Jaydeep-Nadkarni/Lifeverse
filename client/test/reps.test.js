import { describe, expect, it } from 'vitest';
import { createRepCounter } from '../src/exercise/reps.js';

const radians = (degrees) => (degrees * Math.PI) / 180;
const body = (places, visibility = 0.9) => {
  const points = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0, visibility }));
  for (const [ids, [x, y]] of places) for (const id of ids) Object.assign(points[id], { x, y });
  return points;
};

// Seen from the side, with the knee bent to the given angle and the back upright.
function squat(knee, visibility) {
  const lean = radians((180 - knee) / 2);
  const [dx, dy] = [0.45 * Math.sin(lean), 0.45 * Math.cos(lean)];
  return body(
    [
      [[27, 28], [0, 0]],
      [[25, 26], [dx, -dy]],
      [[23, 24], [0, -2 * dy]],
      [[11, 12], [0.05, -2 * dy - 0.5]],
    ],
    visibility,
  );
}

// Lying, with the elbow bent to the given angle.
function pushUp(elbow) {
  const lean = radians((180 - elbow) / 2);
  const [dx, dy] = [0.28 * Math.sin(lean), 0.28 * Math.cos(lean)];
  return body([
    [[15, 16], [0, 0]],
    [[13, 14], [dx, -dy]],
    [[11, 12], [0, -2 * dy]],
    [[23, 24], [0.6, -0.3]],
    [[27, 28], [1.4, 0]],
  ]);
}

// Ten pictures a second. Holds each angle for the given number of pictures.
function play(exercise, steps) {
  const counter = createRepCounter(exercise);
  let time = 0;
  let result;
  for (const [points, pictures = 8] of steps) {
    for (let index = 0; index < pictures; index += 1) {
      time += 100;
      result = counter.add(points, time);
    }
  }
  return result;
}

describe('counting repetitions', () => {
  it('counts full squats and push-ups', () => {
    const squats = [[squat(175)], [squat(85)], [squat(175)], [squat(95)], [squat(170)]];
    expect(play('squat', squats).count).toBe(2);
    expect(play('push_up', [[pushUp(170)], [pushUp(80)], [pushUp(165)]]).count).toBe(1);
  });

  it('does not count half ones, twitches or a wrong position', () => {
    expect(play('squat', [[squat(175)], [squat(130)], [squat(175)]]).count).toBe(0);
    expect(play('squat', [[squat(175)], [squat(80), 1], [squat(175)]]).count).toBe(0);
    expect(play('squat', [[squat(175)], [squat(80), 3], [squat(175)]]).count).toBe(0);
    // Bending the arms while standing is not a push-up.
    expect(play('push_up', [[squat(175)], [squat(80)], [squat(175)]]).count).toBe(0);
  });

  it('has to start from the top', () => {
    expect(play('squat', [[squat(85)], [squat(175)]]).count).toBe(0);
  });

  it('says when it cannot see the body, and keeps the count', () => {
    const steps = [[squat(175)], [squat(85)], [squat(175)]];
    const lost = play('squat', [...steps, [null]]);
    expect(lost).toEqual({ count: 1, hint: expect.stringContaining('whole body') });
    expect(play('squat', [...steps, [squat(85, 0.2)], [squat(175)]]).count).toBe(1);
  });
});
