// Every sound is synthesised in code with WebAudio — no audio files, no
// network. The engine is a low sawtooth through a filter, the wind is looped
// noise through a band-pass, and the events are short envelopes.

export function createAudio() {
  let context = null;
  let engineOsc = null;
  let engineGain = null;
  let engineFilter = null;
  let windSource = null;
  let windGain = null;
  let muted = false;

  function ensure() {
    if (context) return context;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    context = new AudioContext();
    // Engine: a sawtooth that follows the throttle, kept quiet and low.
    engineOsc = context.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 55;
    engineFilter = context.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 320;
    engineGain = context.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(context.destination);
    engineOsc.start();
    // Wind: a looped noise buffer through a band-pass, louder with speed.
    const length = context.sampleRate * 2;
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    windSource = context.createBufferSource();
    windSource.buffer = buffer;
    windSource.loop = true;
    const windFilter = context.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 480;
    windFilter.Q.value = 0.6;
    windGain = context.createGain();
    windGain.gain.value = 0;
    windSource.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(context.destination);
    windSource.start();
    return context;
  }

  function blip(frequency, seconds, type, volume, when = 0) {
    if (!context || muted) return;
    const start = context.currentTime + when;
    const osc = context.createOscillator();
    osc.type = type;
    osc.frequency.value = frequency;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(gain);
    gain.connect(context.destination);
    osc.start(start);
    osc.stop(start + seconds + 0.05);
  }

  function noiseBurst(seconds, volume, frequency) {
    if (!context || muted) return;
    const start = context.currentTime;
    const length = Math.floor(context.sampleRate * seconds);
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = frequency;
    const gain = context.createGain();
    gain.gain.value = volume;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(context.destination);
    source.start(start);
  }

  return {
    /** Call on the first user gesture; browsers need one before sound plays. */
    unlock() {
      const ctx = ensure();
      if (ctx && ctx.state === 'suspended') ctx.resume();
    },
    /** Continuous engine and wind, from throttle (0..1) and speed (m/s). */
    setFlight(throttle, speed, flying) {
      if (!context || muted) return;
      const target = flying ? 0.045 + throttle * 0.05 : 0;
      engineGain.gain.setTargetAtTime(target, context.currentTime, 0.1);
      engineOsc.frequency.setTargetAtTime(52 + throttle * 68 + speed * 0.25, context.currentTime, 0.1);
      engineFilter.frequency.setTargetAtTime(280 + throttle * 500, context.currentTime, 0.1);
      windGain.gain.setTargetAtTime(flying ? Math.min(0.12, speed * 0.0009) : 0, context.currentTime, 0.15);
    },
    ring() {
      blip(660, 0.5, 'sine', 0.16);
      blip(990, 0.6, 'sine', 0.12, 0.09);
    },
    crateGood() {
      blip(523, 0.35, 'triangle', 0.18);
      blip(784, 0.45, 'triangle', 0.14, 0.1);
    },
    drop() {
      blip(180, 0.2, 'sine', 0.14);
    },
    thud() {
      noiseBurst(0.25, 0.3, 300);
      blip(70, 0.3, 'sine', 0.22);
    },
    hardLanding() {
      noiseBurst(0.4, 0.4, 500);
      blip(90, 0.35, 'sine', 0.25);
    },
    crash() {
      noiseBurst(0.9, 0.5, 900);
      blip(55, 0.8, 'sawtooth', 0.2);
    },
    win() {
      [523, 659, 784, 1047].forEach((f, i) => blip(f, 0.5, 'triangle', 0.15, i * 0.13));
    },
    setMuted(value) {
      muted = value;
      if (context) {
        const master = muted ? 0 : 1;
        engineGain.gain.setTargetAtTime(master * 0.05, context.currentTime, 0.05);
        windGain.gain.setTargetAtTime(0, context.currentTime, 0.05);
      }
    },
    isMuted() {
      return muted;
    },
  };
}
