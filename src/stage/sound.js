// All music and effects are generated here, so there is no audio file to download.

const CHORDS = [
  [110, 164.81, 246.94, 329.63, 523.25],
  [87.31, 174.61, 261.63, 329.63, 440],
  [130.81, 196, 293.66, 329.63, 493.88],
  [98, 196, 246.94, 293.66, 440],
];
const BELLS = [440, 523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66];
const CHORD_TIME = 11;

export function createSound(ctx = new AudioContext()) {
  const master = gain(0);
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -14;
  limiter.ratio.value = 5;
  master.connect(limiter).connect(ctx.destination);

  const hall = ctx.createConvolver();
  hall.buffer = impulse(4.5);
  const wet = gain(0.75);
  hall.connect(wet).connect(master);

  const music = gain(0.5);
  const muffle = filter("lowpass", 5200, 0.4);
  music.connect(muffle);
  muffle.connect(master);
  muffle.connect(hall);

  const effects = gain(0.8);
  effects.connect(master);
  const echo = gain(0.35);
  effects.connect(echo).connect(hall);

  const hiss = noiseBuffer(2);
  let timer = 0;
  let nextChord = 0;
  let nextBell = 0;
  let chord = 0;
  let droning = false;

  function gain(value) {
    const g = ctx.createGain();
    g.gain.value = value;
    return g;
  }

  function filter(type, frequency, q = 1) {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = frequency;
    f.Q.value = q;
    return f;
  }

  function noiseBuffer(seconds) {
    const b = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }

  function impulse(seconds) {
    const b = ctx.createBuffer(2, ctx.sampleRate * seconds, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      let low = 0;
      for (let i = 0; i < d.length; i++) {
        const t = i / d.length;
        low += (Math.random() * 2 - 1 - low) * (0.5 - 0.42 * t);
        d[i] = low * Math.pow(1 - t, 3.2) * Math.min(1, i / 900);
      }
    }
    return b;
  }

  function tone(type, from, to, at, attack, hold, release, level, out) {
    const o = ctx.createOscillator();
    const g = gain(0);
    o.type = type;
    o.frequency.setValueAtTime(from, at);
    if (to !== from) o.frequency.exponentialRampToValueAtTime(to, at + attack + hold + release);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(level, at + attack);
    g.gain.setValueAtTime(level, at + attack + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, at + attack + hold + release);
    o.connect(g).connect(out);
    o.start(at);
    o.stop(at + attack + hold + release + 0.05);
    return o;
  }

  function drone() {
    droning = true;
    const bed = gain(0.07);
    bed.connect(music);
    for (const [f, level, sway] of [
      [55, 1, 0.07],
      [55.3, 0.7, 0.05],
      [82.41, 0.35, 0.11],
    ]) {
      const o = ctx.createOscillator();
      const g = gain(level);
      const lfo = ctx.createOscillator();
      const depth = gain(level * 0.35);
      o.frequency.value = f;
      lfo.frequency.value = sway;
      lfo.connect(depth).connect(g.gain);
      o.connect(g).connect(bed);
      o.start();
      lfo.start();
    }
  }

  function playChord(at) {
    const soft = filter("lowpass", 500, 0.3);
    soft.frequency.setValueAtTime(600, at);
    soft.frequency.linearRampToValueAtTime(2200, at + CHORD_TIME * 0.5);
    soft.frequency.linearRampToValueAtTime(600, at + CHORD_TIME + 4);
    soft.connect(music);
    CHORDS[chord % CHORDS.length].forEach((f, i) => {
      for (const cents of [-5, 5]) {
        const o = tone(i < 2 ? "triangle" : "sawtooth", f, f, at, 4, CHORD_TIME - 3, 6, i < 2 ? 0.07 : 0.045, soft);
        o.detune.value = cents + i;
      }
    });
    chord++;
  }

  function playBell(at) {
    const f = BELLS[Math.floor(Math.random() * BELLS.length)];
    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.random() * 1.4 - 0.7;
    pan.connect(music);
    tone("sine", f, f, at, 0.006, 0, 2.6, 0.17, pan);
    tone("sine", f * 2.76, f * 2.76, at, 0.004, 0, 0.5, 0.04, pan);
  }

  function schedule() {
    const now = ctx.currentTime;
    if (nextChord < now) nextChord = now + 0.05;
    if (nextBell < now) nextBell = now + 2.5;
    while (nextChord < now + 1.5) {
      playChord(nextChord);
      nextChord += CHORD_TIME;
    }
    while (nextBell < now + 1.5) {
      playBell(nextBell);
      nextBell += Math.random() < 0.3 ? 0.5 : 1.6 + Math.random() * 3.4;
    }
  }

  function rush(at, from, to, seconds, level) {
    const s = ctx.createBufferSource();
    s.buffer = hiss;
    s.loop = true;
    const band = filter("bandpass", from, 0.9);
    band.frequency.setValueAtTime(from, at);
    band.frequency.exponentialRampToValueAtTime(to, at + seconds);
    const g = gain(0);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(level, at + seconds * 0.45);
    g.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
    s.connect(band).connect(g).connect(effects);
    s.start(at);
    s.stop(at + seconds + 0.05);
  }

  // Rises for as long as the hole is held.
  let riser = null;
  function rise(at) {
    cut(at);
    const out = gain(0);
    out.connect(effects);
    out.gain.setValueAtTime(0.05, at);
    out.gain.exponentialRampToValueAtTime(0.5, at + 2.6);
    const low = ctx.createOscillator();
    low.type = "sawtooth";
    low.frequency.setValueAtTime(34, at);
    low.frequency.exponentialRampToValueAtTime(150, at + 4.2);
    const dark = filter("lowpass", 90, 6);
    dark.frequency.setValueAtTime(90, at);
    dark.frequency.exponentialRampToValueAtTime(1900, at + 4.2);
    low.connect(dark).connect(out);
    const wind = ctx.createBufferSource();
    wind.buffer = hiss;
    wind.loop = true;
    const band = filter("bandpass", 140, 1.6);
    band.frequency.setValueAtTime(140, at);
    band.frequency.exponentialRampToValueAtTime(4200, at + 4.2);
    wind.connect(band).connect(out);
    // The throb speeds up as it fills.
    const throb = ctx.createOscillator();
    const depth = gain(0.04);
    depth.gain.setValueAtTime(0.04, at);
    depth.gain.linearRampToValueAtTime(0.2, at + 2.6);
    throb.frequency.setValueAtTime(2.5, at);
    throb.frequency.exponentialRampToValueAtTime(19, at + 3.4);
    throb.connect(depth).connect(out.gain);
    for (const node of [low, wind, throb]) node.start(at);
    riser = { out, dark, band, nodes: [low, wind, throb] };
    music.gain.cancelScheduledValues(at);
    music.gain.setTargetAtTime(0.1, at, 0.9);
  }

  function cut(at, seconds = 0.04) {
    if (!riser) return;
    const { out, band, dark, nodes } = riser;
    riser = null;
    for (const p of [band.frequency, dark.frequency]) {
      p.cancelScheduledValues(at);
      p.setTargetAtTime(7000, at, seconds * 0.6);
    }
    out.gain.cancelScheduledValues(at);
    out.gain.setTargetAtTime(0.0001, at + seconds * 0.8, 0.015);
    for (const node of nodes) node.stop(at + seconds + 0.2);
  }

  function blast(at, power) {
    const hit = gain(power * 0.55);
    hit.connect(effects);
    tone("sine", 120, 22, at, 0.004, 0.12, 3.2, 1, hit);
    tone("triangle", 62, 31, at, 0.004, 0.05, 1.6, 0.5, hit);
    const s = ctx.createBufferSource();
    s.buffer = hiss;
    s.loop = true;
    const body = filter("lowpass", 6000, 0.4);
    body.frequency.setValueAtTime(7000, at);
    body.frequency.exponentialRampToValueAtTime(90, at + 2.6);
    const g = gain(0);
    g.gain.setValueAtTime(0.9, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 3);
    s.connect(body).connect(g).connect(hit);
    g.connect(hall);
    s.start(at);
    s.stop(at + 3.1);
    // Sparks settling after the blast.
    for (let i = 0; i < 9; i++) {
      const f = BELLS[Math.floor(Math.random() * BELLS.length)] * 2;
      tone("sine", f, f, at + 0.5 + i * 0.17 + Math.random() * 0.1, 0.004, 0, 1.6, 0.07 * (1 - i / 12), hit);
    }
  }

  let on = false;
  let gulped = -1;
  const play = (fn) => (...values) => {
    if (on && ctx.state === "running") fn(ctx.currentTime + 0.01, ...values);
  };

  return {
    async start() {
      on = true;
      await ctx.resume();
      if (!on) return;
      if (!droning) drone();
      clearInterval(timer);
      schedule();
      timer = setInterval(schedule, 500);
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(0.9, ctx.currentTime, 0.7);
    },
    stop() {
      on = false;
      clearInterval(timer);
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(0, ctx.currentTime, 0.12);
      setTimeout(() => !on && ctx.suspend(), 900);
    },
    pause() {
      clearInterval(timer);
      ctx.suspend();
    },
    get running() {
      return on && ctx.state === "running";
    },
    // Falling closer to the hole closes the sound in.
    near(size) {
      if (!on) return;
      const open = 5200 * Math.pow(0.16, Math.min(1, Math.max(0, (size - 0.2) / 0.5)));
      muffle.frequency.setTargetAtTime(open, ctx.currentTime, 0.4);
    },
    tick: play((at, step = 0) => tone("sine", BELLS[step % BELLS.length], BELLS[step % BELLS.length], at, 0.003, 0, 0.16, 0.05, effects)),
    // Something falls in: air drawn into the dark, then a weight you feel more than hear.
    swallow: play((at, step = 0) => {
      if (at < gulped + 0.14) return;
      gulped = at;
      const depth = 1 - (step % 8) * 0.035;
      rush(at, 1100 * depth, 65, 0.75, 0.5);
      rush(at, 260 * depth, 45, 0.95, 0.6);
      // Phone speakers have no bass, so part of the fall stays where they can play it.
      rush(at, 2400 * depth, 240, 0.5, 0.28);
      tone("triangle", 190 * depth, 62, at + 0.22, 0.04, 0.02, 0.5, 0.16, effects);
      tone("sine", 78 * depth, 27, at + 0.24, 0.05, 0.04, 1.1, 0.5, effects);
    }),
    pull: play(rise),
    // A quick gulp, then silence until the blast.
    collapse: play((at, seconds) => {
      cut(at, seconds * 0.7);
      music.gain.setTargetAtTime(0.0001, at, 0.05);
    }),
    boom: play((at, strength = 1, big = false) => {
      cut(at);
      music.gain.cancelScheduledValues(at);
      music.gain.setTargetAtTime(0.5, at + (big ? 1.4 : 0), big ? 1.2 : 0.3);
      if (big) return blast(at, strength);
      tone("sine", 95, 27, at, 0.008, 0.05, 1.7, 0.6 * strength, effects);
      rush(at, 700, 70, 0.9, 0.35 * strength);
    }),
    // Crossing the edge: the floor drops, then the far side rings.
    enter: play((at) => {
      rush(at, 1800, 70, 2.2, 0.55);
      rush(at + 0.25, 120, 900, 2.6, 0.2);
      tone("sine", 150, 24, at, 0.03, 0.2, 2.6, 0.55, effects);
      [110, 164.81, 220].forEach((f, i) => tone("sine", f * 1.5, f * 0.5, at + 0.1 * i, 0.3, 0.4, 2.4, 0.09, effects));
    }),
    leave: play((at) => {
      rush(at, 110, 2600, 1.5, 0.4);
      [440, 659.25, 880, 1174.66].forEach((f, i) => tone("sine", f, f, at + 0.7 + i * 0.09, 0.006, 0, 2.2, 0.08, effects));
    }),
    pass: play((at) => rush(at, 160, 1500, 0.8, 0.22)),
    quack: play((at, falling = false) => {
      const nose = filter("bandpass", 1150, 3.5);
      const mouth = filter("peaking", 2100, 2);
      mouth.gain.value = 9;
      nose.connect(mouth).connect(effects);
      if (!falling) {
        tone("sawtooth", 330, 215, at, 0.012, 0.05, 0.16, 0.9, nose);
        tone("sawtooth", 300, 190, at + 0.24, 0.012, 0.05, 0.2, 0.8, nose);
        return;
      }
      nose.frequency.setValueAtTime(1300, at);
      nose.frequency.exponentialRampToValueAtTime(180, at + 2.3);
      for (let i = 0; i < 6; i++) {
        const f = 340 * Math.pow(0.7, i);
        tone("sawtooth", f, f * 0.6, at + i * (0.24 + i * 0.03), 0.012, 0.05, 0.2 + i * 0.05, 0.85, nose);
      }
    }),
  };
}
