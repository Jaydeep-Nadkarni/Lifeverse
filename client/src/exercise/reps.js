// Counts repetitions from the body points of MediaPipe's pose model. Works only with numbers, so
// it can be tested without a camera. Positions are in metres, and y points down.
const SHOULDERS = [11, 12];
const HIPS = [23, 24];
const ANKLES = [27, 28];

const EXERCISES = {
  push_up: {
    // Shoulder, elbow and wrist of each side.
    joints: [
      [11, 13, 15],
      [12, 14, 16],
    ],
    bent: 100,
    straight: 145,
    ready: ({ shoulder, ankle }) => slope(shoulder, ankle) < 0.55,
    help: 'Get into a push-up position, seen from the side.',
  },
  squat: {
    // Hip, knee and ankle of each side.
    joints: [
      [23, 25, 27],
      [24, 26, 28],
    ],
    bent: 110,
    straight: 155,
    ready: ({ shoulder, hip, ankle }) => slope(shoulder, hip) > 0.6 && ankle.y > hip.y,
    help: 'Stand up, seen from the side, with your whole body in the picture.',
  },
};
const MIN_VISIBILITY = 0.55;
const MIN_REP_MS = 500;
const SMOOTH = 3;

const minus = (a, b) => [a.x - b.x, a.y - b.y, a.z - b.z];
const length = (v) => Math.hypot(...v);

// 1 for a vertical line, and 0 for one that lies flat.
function slope(a, b) {
  const line = minus(a, b);
  return Math.abs(line[1]) / (length(line) || 1);
}

function angle(a, corner, b) {
  const [u, v] = [minus(a, corner), minus(b, corner)];
  const dot = u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  const cosine = dot / (length(u) * length(v) || 1);
  return (Math.acos(Math.min(1, Math.max(-1, cosine))) * 180) / Math.PI;
}

const median = (values) => values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)];

/**
 * add(points, time) takes the 33 points of one picture, or null when nobody is seen, and the time in
 * milliseconds. Returns { count, hint }.
 */
export function createRepCounter(exercise) {
  const { joints, bent, straight, ready, help } = EXERCISES[exercise];
  let count = 0;
  let recent = [];
  // null until the start position was seen. Then "up" and "down" in turn.
  let phase = null;
  let wentDownAt = 0;

  return {
    add(points, time) {
      const seen = (ids) => Math.min(...ids.map((id) => points[id].visibility ?? 0));
      const side = points && (seen(joints[0]) >= seen(joints[1]) ? 0 : 1);
      if (!points || seen([...joints[side], SHOULDERS[side], ANKLES[side]]) < MIN_VISIBILITY) {
        recent = [];
        return { count, hint: 'Step back until your whole body is in the picture.' };
      }
      const pick = (ids) => points[ids[side]];
      if (!ready({ shoulder: pick(SHOULDERS), hip: pick(HIPS), ankle: pick(ANKLES) })) {
        phase = null;
        recent = [];
        return { count, hint: help };
      }

      recent = [...recent, angle(...joints[side].map((id) => points[id]))].slice(-SMOOTH);
      const bend = median(recent);
      if (recent.length === SMOOTH) {
        if (phase === 'up' && bend < bent) {
          phase = 'down';
          wentDownAt = time;
        } else if (phase !== 'up' && bend > straight) {
          if (phase === 'down' && time - wentDownAt >= MIN_REP_MS) count += 1;
          phase = 'up';
        }
      }
      if (phase === null) return { count, hint: 'Straighten up to start.' };
      return { count, hint: phase === 'up' ? 'Go down.' : 'And up again.' };
    },
  };
}
