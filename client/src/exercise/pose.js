import { PoseLandmarker } from '@mediapipe/tasks-vision';
import loaderUrl from '../../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.js?url';
import binaryUrl from '../../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.wasm?url';

// Google's small pose model, about 6 MB. Only the model is fetched. Pictures never leave the device.
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

/** Finds the body in a video. This version of the library is pinned, because newer ones report usage. */
export async function createPoseDetector() {
  const files = { wasmLoaderPath: loaderUrl, wasmBinaryPath: binaryUrl };
  const options = (delegate) => ({
    baseOptions: { modelAssetPath: MODEL_URL, delegate },
    runningMode: 'VIDEO',
    numPoses: 1,
  });
  const landmarker = await PoseLandmarker.createFromOptions(files, options('GPU')).catch(() =>
    PoseLandmarker.createFromOptions(files, options('CPU')),
  );
  return {
    lines: PoseLandmarker.POSE_CONNECTIONS,
    detect(video, time) {
      const { landmarks, worldLandmarks } = landmarker.detectForVideo(video, time);
      return landmarks[0] ? { picture: landmarks[0], world: worldLandmarks[0] } : null;
    },
    close: () => landmarker.close(),
  };
}
