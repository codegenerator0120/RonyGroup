// Tiny synthesized sounds with Web Audio. No files.
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let muted = localStorage.getItem("pixelpact.muted") === "1";

function ac(): AudioContext | null {
  if (muted) return null;
  try {
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0.55;
      master.connect(ctx.destination);
    }
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq: number, dur: number, type: OscillatorType = "square", vol = 0.05, slide = 0, delay = 0) {
  const a = ac();
  if (!a || !master) return;
  const t = a.currentTime + delay;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise(dur: number, vol = 0.05, freq = 900, delay = 0) {
  const a = ac();
  if (!a || !master) return;
  const t = a.currentTime + delay;
  const buf = a.createBuffer(1, Math.ceil(a.sampleRate * dur), a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = "lowpass";
  f.frequency.value = freq;
  const g = a.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(master);
  src.start(t);
}

export const sfx = {
  step: (who: number) => tone(who ? 330 : 440, 0.05, "square", 0.025, who ? -60 : 60),
  bump: () => tone(110, 0.08, "triangle", 0.08, -40),
  push: () => {
    noise(0.09, 0.05, 500);
    tone(150, 0.08, "triangle", 0.05, -30);
  },
  fill: () => {
    tone(180, 0.22, "triangle", 0.09, -120);
    noise(0.25, 0.07, 400, 0.02);
  },
  plate: (down: boolean) => tone(down ? 620 : 420, 0.05, "square", 0.03),
  gate: (open: boolean) => {
    const notes = open ? [392, 523, 659] : [659, 523, 392];
    notes.forEach((n, i) => tone(n, 0.07, "triangle", 0.05, 0, i * 0.045));
  },
  swap: () => {
    tone(300, 0.3, "sine", 0.07, 900);
    tone(450, 0.3, "triangle", 0.04, 1200, 0.03);
  },
  ping: () => {
    tone(880, 0.09, "sine", 0.06);
    tone(1320, 0.12, "sine", 0.05, 0, 0.09);
  },
  click: () => tone(700, 0.03, "square", 0.025),
  win: () => [523, 659, 784, 1047, 784, 1047].forEach((n, i) => tone(n, i === 5 ? 0.35 : 0.11, "square", 0.04, 0, i * 0.09)),
  join: () => [440, 660].forEach((n, i) => tone(n, 0.12, "triangle", 0.06, 0, i * 0.1)),
};

export const isMuted = () => muted;
export function setMuted(m: boolean) {
  muted = m;
  localStorage.setItem("pixelpact.muted", m ? "1" : "0");
  if (!m) ac();
}
