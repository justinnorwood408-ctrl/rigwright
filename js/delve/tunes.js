// Everything you hear in Duskdelve, made on the spot: music that follows where you are, weather, footsteps, digging and
// creature voices. No recordings. Nothing plays until the player has clicked something, and nothing plays with sound off.
import { engine, audio } from '../sound.js';
const { sin, cos, min, max, pow, hypot } = Math,
  R = Math.random,
  hz = n => 440 * pow(2, (n - 69) / 12),
  pick = a => a[(R() * a.length) | 0];

/* How each place sounds. Notes are counted in half steps from the root; chords are the harmony, one per bar. */
const MOODS = {
  day: {
    bpm: 74,
    root: 62,
    scale: [0, 2, 4, 7, 9, 12, 14, 16],
    chords: [
      [0, 7, 16],
      [-3, 4, 12],
      [5, 12, 16],
      [-5, 7, 14],
      [0, 7, 14],
      [2, 9, 17],
      [5, 9, 16],
      [-5, 2, 11],
    ],
    lead: 'pluck',
    full: 0.62,
    rest: [18, 40],
    bars: 16,
  },
  night: {
    bpm: 58,
    root: 57,
    scale: [0, 3, 5, 7, 10, 12, 15, 17],
    chords: [
      [0, 7, 15],
      [-4, 8, 15],
      [3, 10, 19],
      [-2, 5, 14],
      [0, 7, 14],
      [-7, 8, 12],
      [-4, 3, 12],
      [-5, 7, 11],
    ],
    lead: 'glass',
    full: 0.42,
    rest: [14, 30],
    bars: 16,
  },
  cave: {
    bpm: 50,
    root: 52,
    scale: [0, 1, 5, 7, 8, 12, 13, 17],
    chords: [
      [0, 7],
      [-4, 8],
      [0, 5],
      [1, 8],
      [0, 7],
      [-7, 5],
    ],
    lead: 'glass',
    full: 0.26,
    rest: [16, 34],
    bars: 12,
    deep: 1,
  },
  under: {
    bpm: 62,
    root: 45,
    scale: [0, 1, 4, 6, 7, 10, 12, 13, 16],
    chords: [
      [0, 7, 13],
      [1, 8, 13],
      [-2, 6, 12],
      [0, 6, 13],
      [-4, 4, 12],
      [1, 7, 16],
    ],
    lead: 'reed',
    full: 0.4,
    rest: [6, 16],
    bars: 16,
    deep: 1,
    pulse: 1,
  },
  boss: {
    bpm: 142,
    root: 38,
    scale: [12, 13, 15, 19, 20, 24, 25, 27],
    chords: [
      [0, 7, 12],
      [0, 7, 13],
      [-4, 3, 12],
      [-2, 5, 13],
      [0, 7, 15],
      [1, 8, 13],
      [3, 10, 15],
      [-1, 6, 14],
    ],
    lead: 'reed',
    full: 0.55,
    rest: [0, 0],
    bars: 16,
    drums: 1,
  },
};

export function makeTunes(X) {
  let E = null,
    bus,
    music,
    echo,
    wetIn,
    loops = {},
    mood = '',
    nextAt = 0,
    bar = 0,
    song = null,
    quiet = 2,
    birdT = 4,
    dripT = 5,
    ended = false,
    white = null,
    steps = 0;

  /* Plumbing: one bus for effects, one for music, and a room made of fading noise that both can ring in */
  function ready() {
    if (ended || !audio.on) return null;
    const e = engine();
    if (!e) return null;
    if (E) return E;
    E = e;
    const { ac, out } = e;
    bus = ac.createGain();
    bus.connect(out);
    music = ac.createGain();
    music.gain.value = 0.5;
    music.connect(out);
    const len = (ac.sampleRate * 2.6) | 0,
      ir = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) {
      const a = ir.getChannelData(c);
      for (let i = 0; i < len; i++) a[i] = (R() * 2 - 1) * pow(1 - i / len, 2.6) * (i < 400 ? i / 400 : 1);
    }
    echo = ac.createConvolver();
    echo.buffer = ir;
    const back = ac.createGain();
    back.gain.value = 0.55;
    echo.connect(back).connect(out);
    wetIn = ac.createGain();
    wetIn.gain.value = 0.06;
    bus.connect(wetIn).connect(echo);
    const mw = ac.createGain();
    mw.gain.value = 0.5;
    music.connect(mw).connect(echo);
    white = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const a = white.getChannelData(0);
    for (let i = 0; i < a.length; i++) a[i] = R() * 2 - 1;
    return E;
  }
  const shape = (g, t, v, up, d) => {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(max(0.0002, v), t + up);
    g.gain.exponentialRampToValueAtTime(0.0001, t + up + d);
  };
  // A tone. to: where the pitch slides. fm: [how many times faster it wobbles, how much]. cut: a lid on the brightness.
  function tone(f, d, v, { type = 'sine', to = f, at = 0, up = 0.004, fm, cut, pan = 0, into } = {}) {
    if (!ready()) return;
    into ||= bus;
    const { ac } = E,
      t = ac.currentTime + at,
      o = ac.createOscillator(),
      g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(max(20, f), t);
    if (to !== f) o.frequency.exponentialRampToValueAtTime(max(20, to), t + up + d);
    shape(g, t, v, up, d);
    let end = o;
    if (fm) {
      const m = ac.createOscillator(),
        k = ac.createGain();
      m.frequency.value = f * fm[0];
      k.gain.setValueAtTime(f * fm[1], t);
      k.gain.exponentialRampToValueAtTime(max(0.01, f * fm[1] * 0.05), t + up + d * 0.7);
      m.connect(k).connect(o.frequency);
      m.start(t);
      m.stop(t + up + d + 0.05);
    }
    if (cut) {
      const q = ac.createBiquadFilter();
      q.type = 'lowpass';
      q.frequency.value = cut;
      end = o.connect(q);
    }
    end.connect(g);
    let last = g;
    if (pan && ac.createStereoPanner) {
      const p = ac.createStereoPanner();
      p.pan.value = max(-1, min(1, pan));
      last = g.connect(p);
    }
    last.connect(into);
    o.start(t);
    o.stop(t + up + d + 0.05);
  }
  // A burst of noise, for anything that scrapes, splashes or blows
  function noise(f, d, v, { to = f, at = 0, up = 0.003, q = 1, kind = 'bandpass', pan = 0, into } = {}) {
    if (!ready()) return;
    into ||= bus;
    const { ac } = E,
      t = ac.currentTime + at,
      s = ac.createBufferSource(),
      b = ac.createBiquadFilter(),
      g = ac.createGain();
    s.buffer = white;
    s.loop = true; // the recording of noise is only two seconds long, and we start somewhere inside it
    b.type = kind;
    b.Q.value = q;
    b.frequency.setValueAtTime(max(30, f), t);
    if (to !== f) b.frequency.exponentialRampToValueAtTime(max(30, to), t + up + d);
    shape(g, t, v, up, d);
    s.connect(b).connect(g);
    let last = g;
    if (pan && ac.createStereoPanner) {
      const p = ac.createStereoPanner();
      p.pan.value = max(-1, min(1, pan));
      last = g.connect(p);
    }
    last.connect(into);
    s.start(t, R() * 1.5);
    s.stop(t + up + d + 0.05);
  }

  /* Instruments */
  const PLAY = {
    pluck: (n, at, v) => {
      tone(hz(n), 1.5, v * 0.5, { fm: [3, 1.1], at, into: music, pan: (R() - 0.5) * 0.5 });
      tone(hz(n + 12), 0.35, v * 0.1, { at, into: music });
    },
    glass: (n, at, v) => {
      tone(hz(n), 2.8, v * 0.4, { up: 0.03, at, into: music, pan: (R() - 0.5) * 0.7 });
      tone(hz(n) * 2.76, 1.1, v * 0.07, { at, into: music });
    },
    reed: (n, at, v) => {
      for (const k of [-0.06, 0.06]) tone(hz(n + k), 1.1, v * 0.16, { type: 'sawtooth', up: 0.07, cut: 900, at, into: music });
    },
    pad: (n, at, d, v) => {
      for (const k of [-0.07, 0.05]) tone(hz(n + k), d * 0.6, v * 0.13, { type: 'triangle', up: d * 0.45, cut: 700, at, into: music, pan: k * 6 });
    },
    drum: (at, v) => {
      tone(120, 0.3, v * 0.8, { to: 42, at, into: music });
      noise(900, 0.05, v * 0.25, { at, into: music });
    },
    tick: (at, v) => noise(6500, 0.04, v * 0.2, { at, into: music, kind: 'highpass' }),
    bass: (n, at, v) => tone(hz(n), 0.22, v * 0.4, { type: 'sawtooth', cut: 420, at, into: music }),
  };
  // A tune: one short phrase, then the same phrase answered, varied and brought back
  function compose(m) {
    const beats = 8,
      phrase = () => {
        const p = [];
        let at = 0,
          i = 2 + ((R() * 3) | 0);
        while (at < beats) {
          if (R() < m.full + (at % 2 ? -0.12 : 0.22)) p.push([at, i]);
          i = max(0, min(m.scale.length - 1, i + pick([-2, -1, -1, 1, 1, 2, 3, -3])));
          at += pick([1, 1, 2, 0.5, 1.5]);
        }
        return p;
      };
    const a = phrase(),
      b = phrase(),
      a2 = a.map(([t, i], k) => (k > a.length / 2 ? [t, max(0, min(m.scale.length - 1, i + pick([-1, 1, 2])))] : [t, i]));
    return { m, parts: [a, a2, b, a], shift: pick([0, 0, 2, -2, 5, -3]) };
  }
  function writeBar(at) {
    const m = song.m,
      beat = 60 / m.bpm,
      ch = m.chords[bar % m.chords.length],
      root = m.root + song.shift,
      len = beat * 4,
      loud = m.drums ? 0.8 : 0.55;
    for (const n of ch) PLAY.pad(root + n + (m.deep || m.drums ? 0 : -12), at, len, m.drums ? 0.5 : 0.75);
    if (m.deep) PLAY.pad(root + ch[0] - 12, at, len, 1.1);
    if (m.drums || bar > 1) {
      const part = song.parts[(bar >> 1) % 4],
        from = (bar % 2) * 4;
      for (const [t, i] of part) if (t >= from && t < from + 4) PLAY[m.lead](root + m.scale[i], at + (t - from) * beat, loud * (0.7 + R() * 0.3));
    }
    if (m.pulse && bar % 2 === 0) {
      PLAY.drum(at, 0.35);
      PLAY.drum(at + beat * 0.75, 0.22);
    }
    if (m.drums) {
      for (let i = 0; i < 8; i++) {
        if ([0, 3, 6].includes(i) || (bar % 4 === 3 && i > 4)) PLAY.drum(at + (i * beat) / 2, i ? 0.6 : 0.9);
        PLAY.tick(at + (i * beat) / 2, i % 2 ? 0.5 : 0.25);
        PLAY.bass(root + ch[0] + (i % 4 === 3 ? 12 : 0), at + (i * beat) / 2, 0.8);
      }
    }
    bar++;
    return len;
  }

  /* Weather and air: a few endless loops that fade in and out */
  function loop(name, f, q, kind) {
    if (loops[name] || !ready()) return loops[name];
    const { ac } = E,
      s = ac.createBufferSource(),
      b = ac.createBiquadFilter(),
      g = ac.createGain();
    s.buffer = white;
    s.loop = true;
    b.type = kind;
    b.frequency.value = f;
    b.Q.value = q;
    g.gain.value = 0;
    s.connect(b).connect(g).connect(bus);
    s.start(0, R());
    return (loops[name] = { s, b, g });
  }
  const level = (name, v, f) => {
    const l = loops[name];
    if (!l) return;
    const t = E.ac.currentTime;
    l.g.gain.setTargetAtTime(v, t, 0.6);
    if (f) l.b.frequency.setTargetAtTime(f, t, 0.8);
  };

  /* Single sounds */
  const SFX = {
    pick: () => tone(620, 0.08, 0.16, { to: 980 }),
    new: () => {
      tone(784, 0.3, 0.1, { fm: [2, 0.6] });
      tone(1175, 0.5, 0.1, { fm: [2, 0.6], at: 0.09 });
    },
    goal: () => [0, 4, 7, 12].forEach((n, i) => tone(hz(69 + n), 0.7, 0.16, { fm: [3, 0.7], at: i * 0.09 })),
    snap: () => {
      noise(1800, 0.09, 0.5);
      tone(240, 0.12, 0.2, { type: 'square', to: 90, cut: 900 });
    },
    slot: () => tone(420, 0.035, 0.1, { type: 'triangle', to: 520 }),
    no: () => tone(180, 0.14, 0.16, { type: 'triangle', to: 130 }),
    craft: () => {
      noise(1500, 0.05, 0.35);
      noise(2100, 0.05, 0.3, { at: 0.09 });
      tone(520, 0.14, 0.12, { at: 0.12, to: 700 });
    },
    equip: () => {
      noise(2600, 0.06, 0.35);
      tone(900, 0.22, 0.08, { fm: [2.7, 1.4], at: 0.03 });
    },
    hurt: () => {
      tone(210, 0.16, 0.4, { type: 'triangle', to: 110 });
      noise(700, 0.1, 0.35);
    },
    die: () => {
      tone(220, 1.4, 0.3, { to: 55, type: 'triangle' });
      tone(165, 1.7, 0.25, { to: 41, at: 0.15, type: 'triangle' });
    },
    block: () => {
      tone(330, 0.12, 0.3, { fm: [1.6, 2] });
      noise(1200, 0.06, 0.4);
    },
    jump: () => noise(500, 0.08, 0.3),
    swim: () => noise(700, 0.3, 0.16, { to: 350, up: 0.08 }),
    splash: () => {
      noise(1100, 0.35, 0.45, { to: 400 });
      noise(3200, 0.2, 0.2, { at: 0.05 });
    },
    fizz: () => noise(4200, 0.7, 0.4, { to: 1500, up: 0.02 }),
    leaf: () => noise(3300, 0.1, 0.25),
    snip: () => {
      noise(5200, 0.035, 0.4);
      noise(4300, 0.035, 0.4, { at: 0.08 });
    },
    chew: () => noise(900 + R() * 500, 0.06, 0.3),
    gulp: () => tone(260, 0.14, 0.25, { to: 120 }),
    cough: () => noise(600, 0.12, 0.3),
    open: () => {
      tone(150, 0.2, 0.2, { to: 210, type: 'triangle' });
      noise(500, 0.14, 0.3);
    },
    shut: () => {
      noise(350, 0.1, 0.5);
      tone(120, 0.1, 0.3, { to: 70 });
    },
    door: () => {
      tone(170, 0.13, 0.14, { to: 230, type: 'sawtooth', cut: 700 });
      noise(420, 0.1, 0.4, { at: 0.07 });
    },
    fuse: () => {
      // As long as the fuse itself, and louder all the way to the bang
      noise(4200, 0.3, 0.4, { up: 2.3, to: 6800 });
      for (let i = 0; i < 10; i++) noise(4800 + R() * 2000, 0.05, 0.35, { at: i * 0.25 + R() * 0.1 });
    },
    boom: () => {
      tone(90, 1.1, 1, { to: 26 });
      noise(260, 1.3, 1, { kind: 'lowpass', to: 60 });
      noise(1800, 0.3, 0.5);
    },
    slam: () => {
      tone(80, 0.5, 0.8, { to: 30 });
      noise(300, 0.35, 0.7, { kind: 'lowpass' });
    },
    clank: () => {
      tone(420, 0.2, 0.2, { fm: [2.3, 2.5] });
      noise(1500, 0.05, 0.4);
    },
    crystal: () => {
      tone(1568, 0.6, 0.12, { fm: [2.76, 0.9] });
      tone(2093, 0.8, 0.08, { fm: [2.76, 0.9], at: 0.04 });
    },
    whoosh: () => noise(500, 0.3, 0.5, { to: 1500, up: 0.09 }),
    spark: () => {
      noise(5200, 0.05, 0.5);
      noise(3800, 0.16, 0.25, { at: 0.03 });
    },
    shot: () => {
      tone(240, 0.12, 0.3, { type: 'triangle', to: 120 });
      noise(2400, 0.14, 0.25);
    },
    cast: () => noise(1400, 0.3, 0.2, { to: 3000, up: 0.1 }),
    bite: () => {
      tone(300, 0.1, 0.3, { to: 520 });
      noise(900, 0.15, 0.3);
    },
    toss: () => noise(900, 0.1, 0.18),
    coin: () => {
      tone(1480, 0.22, 0.13, { fm: [2.4, 0.8] });
      tone(1976, 0.3, 0.12, { fm: [2.4, 0.8], at: 0.07 });
    },
    gem: () => {
      for (let i = 0; i < 4; i++) tone(hz(76 + i * 5), 0.7, 0.1, { fm: [2.76, 0.7], at: i * 0.06 });
    },
    gate: () => {
      for (let i = 0; i < 6; i++) tone(hz(50 + i * 5), 2.2, 0.12, { up: 0.4, at: i * 0.1, fm: [1.01, 0.5] });
      noise(400, 2, 0.25, { to: 3000, up: 0.8 });
    },
    puff: () => noise(700, 0.8, 0.45, { to: 250, up: 0.05 }),
    star: () => {
      tone(1800, 2.6, 0.12, { to: 300 });
      noise(3000, 2.6, 0.15, { to: 500, up: 0.6 });
    },
    thunder: () => {
      // A crack, then a roll that comes in waves. Very low noise is quiet for its size, so these numbers are big
      noise(1700, 0.4, 1.3, { at: 0.1, to: 400 });
      tone(66, 1.7, 0.45, { at: 0.12, to: 30, up: 0.03 });
      noise(170, 2.6, 5, { kind: 'lowpass', at: 0.15, up: 0.06, to: 70 });
      noise(120, 2.2, 5, { kind: 'lowpass', at: 0.9, up: 0.3, to: 60 });
      noise(90, 3, 4.5, { kind: 'lowpass', at: 2, up: 0.5, to: 50 });
    },
    sleep: () => [76, 72, 69, 64].forEach((n, i) => tone(hz(n), 1.1, 0.13, { at: i * 0.22 })),
    dawn: () => {
      for (let i = 0; i < 9; i++) tone(hz(57 + [0, 4, 7, 12, 16, 19, 24, 28, 31][i]), 4, 0.12, { up: 0.5, at: i * 0.16, fm: [2, 0.4] });
    },
    hart: () => {
      for (const k of [0, 0.1, 7]) tone(hz(45 + k), 1.6, 0.3, { type: 'sawtooth', to: hz(57 + k), up: 0.35, cut: 900 });
      noise(500, 1.4, 0.3, { to: 1200, up: 0.3 });
    },
    puffed: () => noise(500, 0.2, 0.2),
  };
  // What each kind of ground sounds like: [noise pitch, length, loudness, thump pitch, thump loudness]
  const GROUND = {
    stone: [2300, 0.05, 0.42, 190, 0.16],
    wood: [750, 0.06, 0.4, 150, 0.34],
    soil: [520, 0.08, 0.42, 95, 0.2],
    sand: [1500, 0.1, 0.36, 80, 0.05],
    leaf: [3300, 0.1, 0.3, 200, 0.03],
    turf: [900, 0.09, 0.38, 88, 0.18],
    snow: [2600, 0.11, 0.26, 90, 0.1],
    glass: [4300, 0.06, 0.34, 1250, 0.15],
    cloth: [420, 0.08, 0.32, 100, 0.1],
    metal: [1900, 0.06, 0.35, 520, 0.22],
    water: [900, 0.2, 0.3, 120, 0.05],
  };
  const ground = (k, v, slow) => {
    const [f, d, a, t, b] = GROUND[k] || GROUND.stone,
      r = 0.88 + R() * 0.24;
    noise(f * r, d * slow, a * v);
    if (b) tone(t * r, 0.07 * slow, b * v, { to: t * r * 0.6, type: k === 'glass' || k === 'metal' ? 'sine' : 'triangle' });
  };

  /* Creatures. Each has a voice: [pitch, slide to, length, roughness, breath, shape of wave] */
  const VOICE = {
    mosshorn: [98, 74, 0.7, [0.5, 1.6], 0.3, 'sawtooth'],
    tuftle: [330, 260, 0.3, [1, 0.4], 0.1, 'triangle'],
    truffler: [170, 240, 0.22, [1.5, 1.2], 0.5, 'sawtooth'],
    stiltbird: [900, 1250, 0.16, [2, 0.5], 0.05, 'triangle'],
    wickfox: [620, 980, 0.13, [1.5, 0.5], 0.15, 'triangle'],
    pebblecrab: [1500, 1100, 0.05, [3, 1], 0.4, 'square'],
    fish: [300, 200, 0.06, [1, 0], 0.3, 'sine'],
    folk: [240, 300, 0.16, [1.5, 0.6], 0.12, 'triangle'],
    lurk: [130, 92, 1.1, [1.41, 2.2], 0.7, 'sine'],
    slinger: [260, 170, 0.3, [0.5, 1.4], 0.35, 'sawtooth'],
    burrower: [70, 48, 0.8, [1.7, 2.5], 0.7, 'sawtooth'],
    puffcap: [420, 300, 0.3, [1, 0.8], 0.3, 'triangle'],
    skitter: [1300, 1900, 0.13, [6, 3], 0.5, 'square'],
    wisp: [1050, 1400, 0.5, [2.76, 0.8], 0.1, 'sine'],
    cairn: [62, 48, 1.2, [1.3, 2], 0.9, 'sawtooth'],
    cindermaw: [110, 70, 0.55, [0.7, 2.6], 0.7, 'sawtooth'],
    ashwing: [780, 420, 0.4, [1.3, 2.2], 0.4, 'sawtooth'],
    smelter: [75, 55, 1, [0.5, 2.4], 0.9, 'sawtooth'],
    magmite: [360, 520, 0.16, [2.2, 1.6], 0.3, 'square'],
    hart: [150, 220, 1.2, [1.5, 1.2], 0.5, 'sawtooth'],
  };
  function voice(kind, how, b) {
    const { P } = X,
      dx = b.x - P.x,
      dz = b.z - P.z,
      far = hypot(dx, dz, b.y - P.y),
      v = 1 / (1 + pow(far / 7, 2));
    if (v < 0.04 || !VOICE[kind]) return;
    const [f, to, d, fm, breath, type] = VOICE[kind],
      pan = far > 0.6 ? ((dx * cos(P.yaw) - dz * sin(P.yaw)) / far) * 0.8 : 0,
      r = (0.9 + R() * 0.2) * (b.size < 1 ? 1.5 : 1),
      H = {
        idle: [1, 1, 0.22],
        hurt: [1.35, 0.6, 0.34],
        die: [1, 1.7, 0.36],
        throw: [1.2, 0.6, 0.34],
        glad: [1.25, 0.8, 0.28],
        dig: [0.6, 0.5, 0.1],
      }[how] || [1, 1, 0.22],
      [up, long, loud] = H;
    if (how === 'dig') return noise(200, 0.25, 0.5 * v, { kind: 'lowpass', pan });
    tone(f * r * up, d * long, loud * v, {
      type,
      to: (how === 'die' ? to * 0.6 : to) * r * up,
      fm,
      cut: type === 'sine' ? 0 : 1500 + f,
      pan,
      up: d > 0.5 ? 0.06 : 0.01,
    });
    if (breath) noise(f * 5 * r, d * long * 0.8, loud * breath * 0.8 * v, { to: to * 4, pan, up: 0.02 });
    if (kind === 'folk' && how === 'idle')
      for (let i = 1; i < 4; i++) tone(f * r * (0.85 + R() * 0.5), 0.11, 0.16 * v, { type, fm, cut: 1500, at: i * 0.13, pan });
    if (kind === 'stiltbird' || kind === 'wickfox')
      tone(f * r * 1.15, d, loud * v * 0.8, { type, to: to * r * 1.1, fm, cut: 3000, at: d + 0.06, pan });
  }

  /* Called every step of the game */
  function update(d, s) {
    if (!audio.on) {
      if (E) {
        music.gain.value = 0;
        bus.gain.value = 0;
      }
      return;
    }
    if (!ready()) return;
    if (bus.gain.value !== 1) bus.gain.value = 1;
    const { ac } = E,
      t = ac.currentTime;
    wetIn.gain.setTargetAtTime(0.04 + s.cave * 0.5, t, 0.5);
    loop('wind', 380, 0.6, 'bandpass');
    loop('rain', 2600, 0.5, 'bandpass');
    loop('deep', 95, 1, 'lowpass');
    const high = max(0, min(1, (X.P.y - 58) / 45));
    level(
      'wind',
      s.water ? 0 : (1 - s.cave) * (0.012 + high * 0.11 + s.rain * 0.05) * (0.8 + sin(t * 0.6) * 0.3),
      340 + high * 260 + sin(t * 0.4) * 90,
    );
    level('rain', s.water ? 0 : s.rain * 0.3);
    level('deep', s.water ? 0.5 : s.dim ? 0.2 : s.cave * 0.07, s.water ? 260 : 95);
    // Birds by day, crickets by night, drips underground
    birdT -= d;
    if (birdT < 0 && !s.dim && s.cave < 0.3 && s.rain < 0.3) {
      if (s.night) {
        birdT = 0.5 + R() * 2.4;
        const f = 3900 + R() * 500,
          p = R() * 2 - 1;
        for (let i = 0; i < 3; i++) tone(f, 0.03, 0.018, { at: i * 0.055, pan: p });
      } else {
        birdT = 3 + R() * 8;
        const f = 1700 + R() * 1500,
          p = R() * 2 - 1,
          n = (2 + R() * 4) | 0;
        for (let i = 0; i < n; i++) tone(f * (1 + (R() - 0.5) * 0.3), 0.07, 0.03, { to: f * (1.1 + R() * 0.4), at: i * 0.12, pan: p });
      }
    }
    dripT -= d;
    if (dripT < 0) {
      dripT = 2 + R() * 7;
      if (s.cave > 0.7 && !s.dim) tone(900 + R() * 900, 0.06, 0.07, { to: 1900 + R() * 600, pan: R() * 2 - 1 });
      if (s.dim && R() < 0.6) {
        tone(60 + R() * 30, 1.8, 0.12, { to: 40, up: 0.4 });
      }
    }
    // Which music fits? A new place waits for the bar to end; a fight does not.
    const want = s.boss ? 'boss' : s.dim ? 'under' : s.cave > 0.75 ? 'cave' : s.night ? 'night' : 'day',
      hush = s.danger && !s.boss ? 0.25 : 1;
    music.gain.setTargetAtTime(0.5 * hush * (s.water ? 0.4 : 1), t, 0.8);
    if (want !== mood) {
      const now = want === 'boss' || mood === 'boss';
      mood = want;
      if (now) {
        song = null;
        quiet = 0;
      } else if (!song) quiet = min(quiet, 4 + R() * 8);
    }
    if (!song) {
      quiet -= d;
      if (quiet < 0) {
        song = compose(MOODS[mood]);
        bar = 0;
        nextAt = t + 0.1;
      }
      return;
    }
    while (song && nextAt < t + 0.35) {
      if (nextAt < t - 1) nextAt = t + 0.05;
      nextAt += writeBar(max(0, nextAt - t));
      if (bar >= song.m.bars || (song.m !== MOODS[mood] && bar % 2 === 0)) {
        const [a, b] = song.m.rest,
          same = song.m === MOODS[mood];
        song = same && !a ? compose(song.m) : null;
        if (song) bar = 0;
        quiet = same ? a + R() * (b - a) : 3;
      }
    }
  }
  return {
    sfx: n => (SFX[n] || SFX.slot)(),
    step: (k, v) => ground(k, 0.58 * v * (steps++ % 2 ? 0.9 : 1), 1),
    dig: (k, v) => ground(k, 0.9 * v, v > 0.7 ? 1.8 : 1.1),
    voice,
    update,
    end() {
      ended = true;
      for (const l of Object.values(loops))
        try {
          l.s.stop();
        } catch {
          /* already stopped */
        }
      if (E) {
        music.disconnect();
        bus.disconnect();
        echo.disconnect();
        wetIn.disconnect();
      }
      loops = {};
      E = null;
    },
    get mood() {
      return mood;
    },
    get playing() {
      return !!song;
    },
    names: Object.keys(SFX),
    kinds: Object.keys(VOICE),
  };
}
