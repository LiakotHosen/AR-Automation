export type VoicePresetId =
  | "none"
  | "boy"
  | "girl"
  | "man"
  | "woman"
  | "robot"
  | "monster"
  | "radio"
  | "echo";

export interface VoiceSettings {
  preset: VoicePresetId;
  pitch: number; // -12 to +12 semitones
  tone: number; // -1 to +1
  anc: boolean; // noise cancellation
}

export type VideoLookId =
  | "none"
  | "cinematic"
  | "golden"
  | "cyber"
  | "noir"
  | "hdr";

export type ClipperFormatId = "blur" | "fill" | "square" | "original";

export const VOICE_PRESETS: ReadonlyArray<{
  id: VoicePresetId;
  label: string;
  emoji: string;
}> = [
  { id: "none", label: "Original", emoji: "🎙️" },
  { id: "boy", label: "Boy", emoji: "👦" },
  { id: "girl", label: "Girl", emoji: "👧" },
  { id: "man", label: "Man (Deep)", emoji: "🧔" },
  { id: "woman", label: "Woman", emoji: "👩" },
  { id: "robot", label: "Robotic", emoji: "🤖" },
  { id: "monster", label: "Monster", emoji: "👹" },
  { id: "radio", label: "Radio", emoji: "📻" },
  { id: "echo", label: "Echo Room", emoji: "🏛️" },
];

const PRESET_BASE_PITCH: Record<VoicePresetId, number> = {
  none: 0,
  boy: 4,
  girl: 7,
  man: -4,
  woman: 5,
  robot: 0,
  monster: -9,
  radio: 0,
  echo: 0,
};

export const VIDEO_EFFECTS: ReadonlyArray<{
  id: VideoLookId;
  label: string;
  filter: string;
}> = [
  { id: "none", label: "Original", filter: "none" },
  {
    id: "cinematic",
    label: "Cinematic Vibrant",
    filter: "saturate(1.25) contrast(1.12) brightness(1.02)",
  },
  {
    id: "golden",
    label: "Warm Golden",
    filter: "sepia(0.35) saturate(1.2) hue-rotate(-8deg) brightness(1.05)",
  },
  {
    id: "cyber",
    label: "Cyber Neon",
    filter: "contrast(1.35) saturate(1.5) hue-rotate(12deg)",
  },
  {
    id: "noir",
    label: "Noir B&W",
    filter: "grayscale(1) contrast(1.35)",
  },
  {
    id: "hdr",
    label: "Clean HDR",
    filter: "brightness(1.08) contrast(1.1) saturate(1.1)",
  },
];

export const FORMAT_OPTIONS: ReadonlyArray<{
  id: ClipperFormatId;
  label: string;
}> = [
  { id: "blur", label: "9:16 Blur BG" },
  { id: "fill", label: "9:16 Full" },
  { id: "square", label: "1:1 Square" },
  { id: "original", label: "Original" },
];

function computeToneEq(tone = 0) {
  const clamped = Math.max(-1, Math.min(1, tone));
  return {
    low: clamped < 0 ? -clamped * 10 : -clamped * 8,
    high: clamped > 0 ? clamped * 9 : clamped * 6,
  };
}

function createSawtoothBuffer(ctx: AudioContext, rising: boolean, periodSec: number) {
  const length = Math.max(1, Math.floor(ctx.sampleRate * periodSec));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = rising ? i / length : (length - i) / length;
  }
  return buffer;
}

function createHannBuffer(ctx: AudioContext, periodSec: number) {
  const length = Math.max(1, Math.floor(ctx.sampleRate * periodSec));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.sin((Math.PI * i) / length) ** 2;
  }
  return buffer;
}

function applyAncAndTone(
  ctx: AudioContext,
  input: AudioNode,
  opts: { anc: boolean; tone: number }
): AudioNode {
  let node = input;
  const chain = (next: AudioNode) => {
    node.connect(next);
    node = next;
  };

  if (opts.anc) {
    const highpass = ctx.createBiquadFilter();
    highpass.type = "highpass";
    highpass.frequency.value = 100;
    highpass.Q.value = 0.7;
    chain(highpass);

    for (const freq of [50, 100, 150]) {
      const notch = ctx.createBiquadFilter();
      notch.type = "notch";
      notch.frequency.value = freq;
      notch.Q.value = 25;
      chain(notch);
    }

    const mudCut = ctx.createBiquadFilter();
    mudCut.type = "peaking";
    mudCut.frequency.value = 250;
    mudCut.gain.value = -2;
    mudCut.Q.value = 1;
    chain(mudCut);

    const hissCut = ctx.createBiquadFilter();
    hissCut.type = "highshelf";
    hissCut.frequency.value = 6000;
    hissCut.gain.value = -9;
    chain(hissCut);

    const lowpass = ctx.createBiquadFilter();
    lowpass.type = "lowpass";
    lowpass.frequency.value = 9000;
    lowpass.Q.value = 0.5;
    chain(lowpass);
  }

  if (opts.tone !== 0) {
    const { low, high } = computeToneEq(opts.tone);
    const lowShelf = ctx.createBiquadFilter();
    lowShelf.type = "lowshelf";
    lowShelf.frequency.value = 220;
    lowShelf.gain.value = low;
    chain(lowShelf);

    const highShelf = ctx.createBiquadFilter();
    highShelf.type = "highshelf";
    highShelf.frequency.value = 2800;
    highShelf.gain.value = high;
    chain(highShelf);
  }

  return node;
}

function attachPitchShifter(
  ctx: AudioContext,
  input: AudioNode,
  semitones: number,
  cleanups: Array<() => void>
): AudioNode {
  if (!semitones) return input;

  const period = 0.2;
  const ratio = 2 ** (semitones / 12);
  const rising = ratio > 1;
  const depth = period * Math.abs(1 - ratio);
  const output = ctx.createGain();
  const startAt = ctx.currentTime + 0.05;

  for (const offset of [0, period / 2]) {
    const lfo = ctx.createBufferSource();
    lfo.buffer = createSawtoothBuffer(ctx, !rising, period);
    lfo.loop = true;

    const lfoGain = ctx.createGain();
    lfoGain.gain.value = depth;
    lfo.connect(lfoGain);

    const delay = ctx.createDelay(1);
    delay.delayTime.value = 0;
    lfoGain.connect(delay.delayTime);

    const windowSrc = ctx.createBufferSource();
    windowSrc.buffer = createHannBuffer(ctx, period);
    windowSrc.loop = true;

    const windowGain = ctx.createGain();
    windowGain.gain.value = 0;
    windowSrc.connect(windowGain.gain);

    input.connect(delay);
    delay.connect(windowGain);
    windowGain.connect(output);

    lfo.start(startAt + offset);
    windowSrc.start(startAt + offset);

    cleanups.push(() => {
      try {
        lfo.stop();
        windowSrc.stop();
      } catch {
        // Ignore already stopped sources
      }
    });
  }

  return output;
}

/**
 * Builds a live Web Audio DSP graph for voice presets, pitch shifting, tone EQ, and ANC.
 */
export function buildVoiceFxChain(
  ctx: AudioContext,
  source: AudioNode,
  settings: VoiceSettings
): { output: AudioNode; stop: () => void } {
  const cleanups: Array<() => void> = [];

  let node = applyAncAndTone(ctx, source, {
    anc: settings.anc,
    tone: settings.tone,
  });

  const totalPitch = Math.max(
    -12,
    Math.min(12, settings.pitch + (PRESET_BASE_PITCH[settings.preset] ?? 0))
  );
  node = attachPitchShifter(ctx, node, totalPitch, cleanups);

  const chain = (next: AudioNode) => {
    node.connect(next);
    node = next;
  };

  if (settings.preset === "man" || settings.preset === "monster") {
    const low = ctx.createBiquadFilter();
    low.type = "lowshelf";
    low.frequency.value = 200;
    low.gain.value = settings.preset === "monster" ? 10 : 6;
    chain(low);
  }

  if (
    settings.preset === "girl" ||
    settings.preset === "boy" ||
    settings.preset === "woman"
  ) {
    const high = ctx.createBiquadFilter();
    high.type = "highshelf";
    high.frequency.value = 3000;
    high.gain.value = 4;
    chain(high);
  }

  if (settings.preset === "monster") {
    const shaper = ctx.createWaveShaper();
    const curve = new Float32Array(1024);
    for (let i = 0; i < curve.length; i++) {
      curve[i] = Math.tanh((i / 512 - 1) * 3);
    }
    shaper.curve = curve;
    chain(shaper);
  }

  if (settings.preset === "radio") {
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = 1500;
    band.Q.value = 0.9;
    chain(band);

    const shaper = ctx.createWaveShaper();
    const curve = new Float32Array(256);
    for (let i = 0; i < curve.length; i++) {
      curve[i] = Math.tanh((i / 128 - 1) * 2);
    }
    shaper.curve = curve;
    chain(shaper);
  }

  if (settings.preset === "robot") {
    const modGain = ctx.createGain();
    modGain.gain.value = 0;
    const osc = ctx.createOscillator();
    osc.frequency.value = 50;
    osc.connect(modGain.gain);
    osc.start();
    cleanups.push(() => {
      try {
        osc.stop();
      } catch {
        // Ignore already stopped oscillator
      }
    });
    node.connect(modGain);

    const delay = ctx.createDelay(0.1);
    delay.delayTime.value = 0.012;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.55;
    modGain.connect(delay);
    delay.connect(feedback);
    feedback.connect(delay);

    const mix = ctx.createGain();
    modGain.connect(mix);
    delay.connect(mix);
    node = mix;
  }

  if (settings.preset === "echo") {
    const delay = ctx.createDelay(1);
    delay.delayTime.value = 0.28;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.4;
    const mix = ctx.createGain();

    node.connect(mix);
    node.connect(delay);
    delay.connect(feedback);
    feedback.connect(delay);
    delay.connect(mix);
    node = mix;
  }

  return {
    output: node,
    stop: () => cleanups.forEach((fn) => fn()),
  };
}
