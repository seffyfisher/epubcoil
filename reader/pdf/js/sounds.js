// Background sound while a book is open: chosen in Settings, like the room's light is chosen in its popover.
// Noise and tones are synthesised locally. Only the selected recording is loaded, from the reader itself.
// It plays only while a book is open and the page is in front, starts only after a touch or a key, and fades in and out.

const KEY = 'folio.pdf.sound.v1';
const AMBIENCE = [
  { id: 'off', label: 'כבוי' },
  { id: 'rain', label: 'גשם' },
  { id: 'waves', label: 'גלים' },
  { id: 'pink', label: 'רעש ורוד' },
  { id: 'brown', label: 'רעש חום' },
  { id: 'hum', label: 'צליל רך' },
];
const MUSIC = [
  { id: 'east', label: 'מזרח' },
  { id: 'night', label: 'לילה' },
  { id: 'window', label: 'חלון' },
  { id: 'sea', label: 'ים' },
  { id: 'hall', label: 'אולם' },
  { id: 'desert', label: 'מדבר' },
  { id: 'mind', label: 'מחשבות' },
  { id: 'forest', label: 'יער' },
];
export const SOUNDS = [...AMBIENCE, ...MUSIC];
const DEFAULT_VOLUME = 0.35;
const LOOP_N = 1 << 19; // samples in one loop (a power of two, for the FFT): about 11–12 s
const FADE = 0.7; // seconds, in and out
const TARGET_RMS = 0.1; // common level for the synthesised loops
const PEAK_MAX = 0.8;

// ---------------------------------------------------------------- making the sounds
function random(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}

/** White noise, made periodic: a sum of equal sine waves at every frequency of the loop, with random phases. */
function whiteLoop(n, rnd, lo, hi, tilt = 0) {
  const out = new Float64Array(n);
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  const kLo = Math.max(1, Math.floor((lo * n) / SAMPLE_RATE));
  const kHi = Math.min(n / 2 - 1, Math.ceil((hi * n) / SAMPLE_RATE));
  for (let k = kLo; k <= kHi; k++) {
    const f = (k * SAMPLE_RATE) / n;
    const amp = Math.pow(f / 1000, tilt / 2);
    const ph = rnd() * Math.PI * 2;
    re[k] = amp * Math.cos(ph);
    im[k] = amp * Math.sin(ph);
    re[n - k] = re[k];
    im[n - k] = -im[k];
  }
  fft(re, im, true);
  for (let i = 0; i < n; i++) out[i] = re[i];
  return out;
}
let SAMPLE_RATE = 48000;

/** In-place radix-2 FFT. */
function fft(re, im, inverse) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = ((inverse ? 2 : -2) * Math.PI) / len;
    const wr = Math.cos(ang);
    const wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1;
      let ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k;
        const b = a + len / 2;
        const tr = re[b] * cr - im[b] * ci;
        const ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr;
        im[b] = im[a] - ti;
        re[a] += tr;
        im[a] += ti;
        const ncr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = ncr;
      }
    }
  }
}

/** Filter a periodic signal by multiplying its spectrum (gain(f) returns [magnitude]). Keeps the loop seamless. */
function shape(x, gain) {
  const n = x.length;
  const re = Float64Array.from(x);
  const im = new Float64Array(n);
  fft(re, im, false);
  for (let k = 0; k < n; k++) {
    const kk = k <= n / 2 ? k : n - k;
    const g = gain((kk * SAMPLE_RATE) / n);
    re[k] *= g;
    im[k] *= g;
  }
  fft(re, im, true);
  return re;
}

const lowpass = (fc, order = 2) => (f) => 1 / Math.sqrt(1 + Math.pow(f / fc, 2 * order));
const highpass = (fc, order = 2) => (f) => (f === 0 ? 0 : 1 / Math.sqrt(1 + Math.pow(fc / f, 2 * order)));
const band = (lo, hi) => (f) => highpass(lo)(f) * lowpass(hi)(f);

function rms(x) {
  let s = 0;
  for (let i = 0; i < x.length; i++) s += x[i] * x[i];
  return Math.sqrt(s / x.length);
}

/** Bring to the common level, then hold peaks under the ceiling with a soft knee. */
function level(x) {
  const g = TARGET_RMS / (rms(x) || 1);
  const out = new Float32Array(x.length);
  const knee = PEAK_MAX * 0.7;
  for (let i = 0; i < x.length; i++) {
    let v = x[i] * g;
    const a = Math.abs(v);
    if (a > knee) v = Math.sign(v) * (knee + (PEAK_MAX - knee) * Math.tanh((a - knee) / (PEAK_MAX - knee)));
    out[i] = v;
  }
  return out;
}

function make(id, sampleRate) {
  SAMPLE_RATE = sampleRate;
  const n = LOOP_N;
  const rnd = random({ rain: 11, waves: 23, pink: 37, brown: 41, hum: 53 }[id] || 7);
  if (id === 'pink') {
    return level(shape(whiteLoop(n, rnd, 30, 16000), (f) => (f === 0 ? 0 : 1 / Math.sqrt(f)) * highpass(40)(f)));
  }
  if (id === 'brown') {
    return level(shape(whiteLoop(n, rnd, 20, 8000), (f) => (f === 0 ? 0 : 1 / f) * highpass(25)(f) * lowpass(3000)(f)));
  }
  if (id === 'rain') {
    // a steady hiss of rain, a little darker than pink, with a soft low body
    const hiss = shape(whiteLoop(n, rnd, 200, 14000), (f) => band(400, 9000)(f) * (f === 0 ? 0 : Math.pow(f / 1000, -0.25)));
    const body = shape(whiteLoop(n, rnd, 60, 1200), band(80, 700));
    const out = new Float64Array(n);
    const hb = rms(hiss);
    const bb = rms(body);
    for (let i = 0; i < n; i++) out[i] = hiss[i] / hb + (0.45 * body[i]) / bb;
    return level(out);
  }
  if (id === 'waves') {
    // the sea: low noise that swells and falls, three waves in a loop (whole cycles, so the loop closes)
    const sea = shape(whiteLoop(n, rnd, 30, 6000), (f) => (f === 0 ? 0 : band(40, 2500)(f) / Math.pow(f, 0.6)));
    const foam = shape(whiteLoop(n, rnd, 800, 9000), band(1200, 6000));
    const sb = rms(sea);
    const fb = rms(foam);
    const out = new Float64Array(n);
    const cycles = 3;
    for (let i = 0; i < n; i++) {
      const t = i / n;
      const ph = (t * cycles) % 1;
      // quick rise, slow fall
      const swell = ph < 0.3 ? Math.sin((ph / 0.3) * Math.PI * 0.5) : Math.cos(((ph - 0.3) / 0.7) * Math.PI * 0.5);
      const e = 0.25 + 0.75 * swell * swell;
      out[i] = (sea[i] / sb) * e + (0.35 * foam[i] * swell * swell * swell) / fb;
    }
    return level(out);
  }
  if (id === 'hum') {
    // a soft, steady chord with no melody, slowly breathing (whole cycles in the loop)
    const out = new Float64Array(n);
    const tones = [110, 164.81, 220, 261.63, 329.63];
    const amps = [1, 0.55, 0.5, 0.22, 0.12];
    const snapped = tones.map((f) => (Math.round((f * n) / sampleRate) * sampleRate) / n);
    for (let i = 0; i < n; i++) {
      const t = i / sampleRate;
      const breath = 0.82 + 0.18 * Math.sin((2 * Math.PI * 2 * i) / n);
      let v = 0;
      for (let k = 0; k < snapped.length; k++) {
        v += amps[k] * Math.sin(2 * Math.PI * snapped[k] * t + k);
      }
      out[i] = v * breath;
    }
    return level(shape(out, lowpass(1800, 1)));
  }
  return null;
}

// ---------------------------------------------------------------- playing them
function load() {
  const d = { id: 'off', volume: DEFAULT_VOLUME };
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (s && SOUNDS.some((x) => x.id === s.id)) d.id = s.id;
    if (s && typeof s.volume === 'number' && s.volume >= 0 && s.volume <= 1) d.volume = s.volume;
  } catch {
    /* defaults */
  }
  return d;
}

export class BackgroundSound {
  constructor() {
    this.pref = load();
    this.ctx = null;
    this.buffers = new Map();
    this.voice = null; // { id, src, gain, media? }
    this.musicError = false;
    this.resumeAt = 0;
    this.unlocked = false; // a touch or key has happened since the page loaded
    this.failed = false;
    this.master = null;
  }

  save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.pref));
    } catch {
      /* not remembered */
    }
  }

  get reading() {
    return document.body.dataset.mode === 'reading';
  }

  /** Should sound be heard right now? */
  get wanted() {
    return this.pref.id !== 'off' && this.reading && !document.hidden && this.unlocked && !this.failed && !this.musicError;
  }

  init() {
    const gesture = () => {
      this.unlocked = true;
      this.sync();
    };
    for (const type of ['pointerdown', 'keydown', 'touchend']) window.addEventListener(type, gesture, { capture: true, passive: true });
    new MutationObserver(() => this.sync()).observe(document.body, { attributes: true, attributeFilter: ['data-mode'] });
    document.addEventListener('visibilitychange', () => this.sync());
    window.addEventListener('pageshow', () => this.sync());
    window.addEventListener('online', () => {
      if (this.musicError) {
        this.musicError = false;
        this.sync();
      }
    });
    window.__folioSound = this;
  }

  context() {
    if (this.ctx) return this.ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) {
      this.failed = true;
      return null;
    }
    try {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.pref.volume;
      this.master.connect(this.ctx.destination);
      // iPhone: ask to play as media, so the ring/silent switch does not silence it (unchecked on a real iPhone)
      try {
        if (navigator.audioSession) navigator.audioSession.type = 'playback';
      } catch {
        /* not supported */
      }
    } catch {
      this.failed = true;
      this.ctx = null;
    }
    return this.ctx;
  }

  buffer(id) {
    let b = this.buffers.get(id);
    if (!b) {
      const data = make(id, this.ctx.sampleRate);
      if (!data) return null;
      b = this.ctx.createBuffer(1, data.length, this.ctx.sampleRate);
      b.copyToChannel(data, 0);
      this.buffers.set(id, b);
    }
    return b;
  }

  fadeIn(voice) {
    const now = this.ctx.currentTime;
    voice.gain.gain.setValueAtTime(0, now);
    voice.gain.gain.linearRampToValueAtTime(1, now + FADE);
  }

  // Stream through the same volume control without retaining 200 s of decoded stereo PCM per track.
  startMusic(id) {
    const media = new Audio();
    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    const src = this.ctx.createMediaElementSource(media);
    src.connect(gain).connect(this.master);
    const voice = { id, src, gain, media };
    this.voice = voice;
    const onError = (err) => {
      if (this.voice !== voice) return; // the user already switched or closed the book
      if (err.name === 'NotAllowedError') this.unlocked = false; // try again on the next gesture
      else this.musicError = true;
      this.sync();
    };
    media.onerror = onError;
    media.loop = true;
    media.src = new URL(`../assets/music/${id}.m4a`, import.meta.url).href;
    if (this.resumeAt) media.currentTime = this.resumeAt;
    media.play().then(() => {
      if (this.voice === voice) this.fadeIn(voice);
    }, onError);
  }

  start(id) {
    const ctx = this.context();
    if (!ctx) return;
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    if (MUSIC.some((track) => track.id === id)) {
      try {
        this.startMusic(id);
      } catch {
        // A media decoder or element failure must not disable the generated sounds.
        this.musicError = true;
        this.stop(this.voice);
        this.voice = null;
      }
      return;
    }
    let buf;
    try {
      buf = this.buffer(id);
    } catch {
      this.failed = true;
      return;
    }
    if (!buf) return;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const gain = ctx.createGain();
    src.connect(gain).connect(this.master);
    this.voice = { id, src, gain };
    this.fadeIn(this.voice);
    src.start();
  }

  stop(voice, fade = FADE) {
    if (!voice) return;
    const { media, src, gain } = voice;
    if (media) {
      media.onerror = null;
      if (document.hidden && this.reading && voice.id === this.pref.id) this.resumeAt = media.currentTime;
      const release = () => {
        media.pause();
        media.removeAttribute('src');
        media.load();
        src.disconnect();
        gain.disconnect();
      };
      // Do not rely on a timer to silence a hidden page, or let a pending play() start later.
      if (document.hidden || media.paused || media.readyState < 2 || !gain.gain.value) return release();
      setTimeout(release, fade * 1000 + 50);
    }
    const ctx = this.ctx;
    const now = ctx.currentTime;
    try {
      const level = gain.gain.value;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(level, now);
      gain.gain.linearRampToValueAtTime(0, now + fade);
      if (!media) src.stop(now + fade + 0.05);
    } catch {
      /* already stopped */
    }
  }

  /** Match what plays to what is wanted. */
  sync() {
    try {
      if (!this.reading) this.resumeAt = 0;
      const want = this.wanted ? this.pref.id : null;
      if (this.voice && this.voice.id !== want) {
        this.stop(this.voice, this.reading ? FADE : 0.4);
        this.voice = null;
      }
      if (want && !this.voice) this.start(want);
      const error = document.getElementById('st-sound-error');
      if (error) error.hidden = !this.musicError;
      if (!want && this.ctx && this.ctx.state === 'running' && document.hidden) {
        // let the fade finish, then rest
        setTimeout(() => {
          if (document.hidden && this.ctx && !this.voice) this.ctx.suspend().catch(() => {});
        }, FADE * 1000 + 100);
      }
    } catch {
      this.failed = true;
    }
  }

  setSound(id) {
    if (!SOUNDS.some((x) => x.id === id)) return;
    if (id !== this.pref.id) this.resumeAt = 0;
    this.musicError = false;
    this.pref.id = id;
    this.save();
    this.unlocked = true;
    this.sync();
  }

  setVolume(v) {
    v = Math.min(1, Math.max(0, v));
    this.pref.volume = v;
    this.save();
    if (this.master) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.03);
    // moving the volume is a gesture too: a chosen sound that waited for one starts now
    this.unlocked = true;
    this.sync();
  }

  /** For tests and measurement: the samples of a sound as played. */
  samples(id, sampleRate = 48000) {
    return make(id, sampleRate);
  }

  /** The Settings section. */
  sectionHTML() {
    const chips = (items) => items.map(
      (s) => `<button type="button" role="radio" data-sound="${s.id}" aria-checked="${s.id === this.pref.id}">${s.label}</button>`,
    ).join('');
    const v = this.pref.volume;
    return `<section id="st-sound-sec">
      <div id="st-sound" role="radiogroup" aria-label="סאונד רקע">
        <h3>צלילי רקע</h3>
        <div class="sounds">${chips(AMBIENCE)}</div>
        <h3>מוזיקת רקע</h3>
        <div class="sounds music">${chips(MUSIC)}</div>
      </div>
      <p class="quiet" role="status" id="st-sound-error" ${this.musicError ? '' : 'hidden'}>לא ניתן להשמיע את הקטע. אפשר לבחור בו שוב כדי לנסות מחדש.</p>
      <div class="sl" id="st-sound-vol"><span>עוצמה</span><span class="tk"><input type="range" data-k="sound-volume" min="0" max="1" step="0.01" value="${v}" aria-label="עוצמת סאונד הרקע" title="עוצמת סאונד הרקע" style="--v:${v.toFixed(4)}"></span></div>
    </section>`;
  }

  mount(body) {
    const box = body.querySelector('#st-sound');
    if (!box) return;
    const vol = body.querySelector('#st-sound-vol');
    const syncVol = () => {
      vol.hidden = this.pref.id === 'off';
    };
    syncVol();
    box.addEventListener('click', (e) => {
      const b = e.target.closest('[data-sound]');
      if (!b) return;
      this.setSound(b.dataset.sound);
      box.querySelectorAll('[data-sound]').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
      syncVol();
    });
    const range = vol.querySelector('input');
    range.addEventListener('input', () => {
      this.setVolume(parseFloat(range.value));
      range.style.setProperty('--v', ((range.value - range.min) / (range.max - range.min)).toFixed(4));
    });
  }
}
