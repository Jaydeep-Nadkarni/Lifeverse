// Calm noises made on the device itself, so there is nothing to download.
const SECONDS = 6;
const FADE = 0.6;

function noise(context) {
  const length = SECONDS * context.sampleRate;
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let index = 0; index < length; index += 1) samples[index] = Math.random() * 2 - 1;
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  return source;
}

function filter(context, type, frequency, q = 0.7) {
  const node = context.createBiquadFilter();
  node.type = type;
  node.frequency.value = frequency;
  node.Q.value = q;
  return node;
}

// Moves `param` slowly up and down around its value. `hertz` is how often per second.
function sway(context, param, depth, hertz) {
  const wave = context.createOscillator();
  const amount = context.createGain();
  wave.frequency.value = hertz;
  amount.gain.value = depth;
  wave.connect(amount).connect(param);
  return wave;
}

// Each builds its sound into `out` and returns what has to be started and stopped.
const BUILD = {
  rain(context, out) {
    const source = noise(context);
    const level = context.createGain();
    level.gain.value = 0.35;
    source
      .connect(filter(context, 'highpass', 900))
      .connect(filter(context, 'lowpass', 7000))
      .connect(level)
      .connect(out);
    return [source, sway(context, level.gain, 0.05, 0.3)];
  },
  waves(context, out) {
    const source = noise(context);
    const level = context.createGain();
    level.gain.value = 0.55;
    source
      .connect(filter(context, 'lowpass', 650))
      .connect(level)
      .connect(out);
    return [source, sway(context, level.gain, 0.4, 0.09)];
  },
  wind(context, out) {
    const source = noise(context);
    const band = filter(context, 'bandpass', 380, 1.6);
    const level = context.createGain();
    level.gain.value = 0.9;
    source.connect(band).connect(level).connect(out);
    return [source, sway(context, band.frequency, 170, 0.06), sway(context, level.gain, 0.3, 0.11)];
  },
};

// Starts a sound and returns { setVolume, stop }.
export function playSound(kind, volume) {
  const context = new AudioContext();
  const master = context.createGain();
  master.gain.setValueAtTime(0, context.currentTime);
  master.gain.linearRampToValueAtTime(volume, context.currentTime + FADE);
  master.connect(context.destination);
  for (const node of BUILD[kind](context, master)) node.start();
  return {
    setVolume(next) {
      master.gain.cancelScheduledValues(context.currentTime);
      master.gain.setTargetAtTime(next, context.currentTime, 0.05);
    },
    stop() {
      master.gain.cancelScheduledValues(context.currentTime);
      master.gain.setTargetAtTime(0, context.currentTime, 0.1);
      setTimeout(() => context.close(), 500);
    },
  };
}
