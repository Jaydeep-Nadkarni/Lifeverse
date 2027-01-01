import { Camera, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button, ErrorText, Hint, Loading } from '../components/ui.jsx';
import { useAction } from '../lib/use-action.js';
import { createRepCounter } from './reps.js';

const PROBLEMS = {
  NotAllowedError: 'The camera is blocked. Allow it for this site in your browser, then try again.',
  NotFoundError: 'No camera was found on this device.',
  NotReadableError: 'Another program is using the camera. Close it, then try again.',
};

function drawBody(canvas, video, body, lines) {
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  if (!body) return;
  const draw = canvas.getContext('2d');
  const at = ({ x, y }) => [x * canvas.width, y * canvas.height];
  draw.strokeStyle = '#f5d073';
  draw.lineWidth = Math.max(3, canvas.width / 160);
  draw.lineCap = 'round';
  draw.beginPath();
  for (const { start, end } of lines) {
    if (start < 11) continue; // The face is not needed.
    draw.moveTo(...at(body.picture[start]));
    draw.lineTo(...at(body.picture[end]));
  }
  draw.stroke();
}

// Counts push-ups or squats with the camera. The pictures are looked at on this device and dropped.
export function Trainer({ goal, onSave, onClose }) {
  const dialog = useRef(null);
  const video = useRef(null);
  const canvas = useRef(null);
  const [status, setStatus] = useState('intro'); // intro | starting | counting
  const [problem, setProblem] = useState(null);
  const [{ count, hint }, setResult] = useState({ count: 0, hint: '' });
  const { busy, error, run } = useAction();
  const started = status !== 'intro';
  const left = Math.max(0, goal.target.value - (goal.record?.value ?? 0));

  useEffect(() => {
    const element = dialog.current;
    if (element.showModal) element.showModal();
    else element.setAttribute('open', '');
  }, []);

  useEffect(() => {
    if (!started) return undefined;
    let stopped = false;
    let stream = null;
    let detector = null;
    let frame = 0;

    async function start() {
      if (!navigator.mediaDevices) {
        throw new Error('The camera works only over a secure (https) address.');
      }
      const constraints = { video: { facingMode: 'user', width: 640, height: 480 }, audio: false };
      stream = await navigator.mediaDevices.getUserMedia(constraints);
      if (stopped) return;
      video.current.srcObject = stream;
      await video.current.play();
      const { createPoseDetector } = await import('./pose.js');
      detector = await createPoseDetector();
      if (stopped) return;
      setStatus('counting');
      const counter = createRepCounter(goal.exercise);
      let lastPicture = -1;
      const look = () => {
        if (stopped) return;
        if (video.current.currentTime !== lastPicture) {
          lastPicture = video.current.currentTime;
          const now = performance.now();
          const body = detector.detect(video.current, now);
          drawBody(canvas.current, video.current, body, detector.lines);
          const next = counter.add(body?.world ?? null, now);
          setResult((old) => (old.count === next.count && old.hint === next.hint ? old : next));
        }
        frame = requestAnimationFrame(look);
      };
      look();
    }
    const release = () => {
      cancelAnimationFrame(frame);
      stream?.getTracks().forEach((track) => track.stop());
      detector?.close();
      detector = null;
    };
    start()
      .catch((failure) => {
        if (stopped) return;
        setProblem(PROBLEMS[failure.name] ?? `The camera could not start. ${failure.message}`);
        setStatus('intro');
      })
      .finally(() => stopped && release());
    return () => {
      stopped = true;
      release();
    };
  }, [started, goal.exercise]);

  return (
    <dialog
      ref={dialog}
      aria-label={goal.title}
      onClose={onClose}
      className="m-auto w-[min(44rem,calc(100vw-1.5rem))] rounded-2xl bg-popup p-5 text-paper backdrop:bg-deep/85"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-2xl font-extrabold">{goal.title}</h2>
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="grid size-11 place-items-center rounded-xl text-muted hover:bg-raised hover:text-paper"
        >
          <X aria-hidden="true" className="size-5" />
        </button>
      </div>
      {started ? (
        <div className="mt-3 flex flex-col gap-4">
          <div className="relative overflow-hidden rounded-xl bg-deep">
            <video ref={video} muted playsInline className="aspect-4/3 w-full -scale-x-100 object-cover" />
            <canvas
              ref={canvas}
              aria-hidden="true"
              className="absolute inset-0 size-full -scale-x-100 object-cover"
            />
            {status === 'starting' ? (
              <div className="absolute inset-0 grid place-items-center">
                <Loading>Getting ready…</Loading>
              </div>
            ) : (
              <p className="absolute top-3 left-3 rounded-xl bg-deep/80 px-4 py-1 font-display text-6xl font-extrabold tabular-nums">
                {count}
              </p>
            )}
          </div>
          <p role="status" className="min-h-6 text-center text-lg font-extrabold">
            {status === 'counting' && hint}
          </p>
          <ErrorText>{error}</ErrorText>
          <Button disabled={busy || count === 0} onClick={() => run(() => onSave(count))}>
            {busy ? 'Saving…' : `Save ${count} ${goal.target.unit}`}
          </Button>
        </div>
      ) : (
        <div className="mt-3 flex flex-col items-start gap-4">
          <p className="font-semibold">
            {left > 0 ? `${left} ${goal.target.unit} to go today.` : 'Today’s goal is reached.'} Place
            the camera so that it sees your whole body from the side, about two metres away.
          </p>
          <Hint>
            The camera picture is looked at on this device only. It is never recorded, stored or sent
            anywhere. The first time, a 6 MB body model is loaded from Google. Counting is an
            estimate. Stop if something hurts.
          </Hint>
          <ErrorText>{problem}</ErrorText>
          <Button
            icon={Camera}
            onClick={() => {
              setProblem(null);
              setStatus('starting');
            }}
          >
            Turn on the camera
          </Button>
        </div>
      )}
    </dialog>
  );
}
