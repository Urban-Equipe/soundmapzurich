"use client";

import { useEffect, useRef } from "react";
import {
  EXPLORE_BED_GAIN,
  EXPLORE_BED_HP_HZ,
  EXPLORE_BED_LP_HZ,
  bedGainAtListener,
  mixAtListener,
  type ExploreSource,
} from "@/lib/explore-mix";

const buffers = new Map<string, AudioBuffer>();
const FADE_SEC = 0.08;

type Slot = {
  id: string | null;
  gain: GainNode;
  stopLoop: (() => void) | null;
};

function startBed(context: AudioContext, dest: AudioNode) {
  const length = context.sampleRate * 4;
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < length; i += 1) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99765 * b0 + white * 0.099046;
    b1 = 0.963 * b1 + white * 0.2965164;
    b2 = 0.57 * b2 + white * 1.0526913;
    data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.05;
  }
  const noise = context.createBufferSource();
  noise.buffer = buffer;
  noise.loop = true;
  const highpass = context.createBiquadFilter();
  highpass.type = "highpass";
  highpass.frequency.value = EXPLORE_BED_HP_HZ;
  highpass.Q.value = 0.7;
  const lowpass = context.createBiquadFilter();
  lowpass.type = "lowpass";
  lowpass.frequency.value = EXPLORE_BED_LP_HZ;
  lowpass.Q.value = 0.7;
  const gain = context.createGain();
  gain.gain.value = EXPLORE_BED_GAIN;
  noise.connect(highpass).connect(lowpass).connect(gain).connect(dest);
  noise.start();
  return { noise, gain };
}

function ramp(gain: GainNode, value: number, context: AudioContext, seconds = 0.12) {
  const now = context.currentTime;
  gain.gain.cancelScheduledValues(now);
  gain.gain.setValueAtTime(gain.gain.value, now);
  gain.gain.linearRampToValueAtTime(Math.max(0, value), now + seconds);
}

async function loadBuffer(context: AudioContext, id: string): Promise<AudioBuffer> {
  const cached = buffers.get(id);
  if (cached) {
    return cached;
  }
  const response = await fetch(`/api/recordings/${id}/audio`);
  const bytes = await response.arrayBuffer();
  const decoded = await context.decodeAudioData(bytes.slice(0));
  buffers.set(id, decoded);
  return decoded;
}

function playSeamless(
  context: AudioContext,
  buffer: AudioBuffer,
  dest: AudioNode,
): () => void {
  const fade = Math.min(FADE_SEC, buffer.duration / 5);
  const period = Math.max(buffer.duration - fade, 0.2);
  let stopped = false;
  let timer = 0;
  let next = context.currentTime + 0.03;

  const spawn = () => {
    if (stopped) {
      return;
    }
    const src = context.createBufferSource();
    src.buffer = buffer;
    const grain = context.createGain();
    src.connect(grain).connect(dest);
    const t0 = Math.max(next, context.currentTime + 0.01);
    const tFadeIn = t0 + fade;
    const tFadeOut = t0 + buffer.duration - fade;
    const tEnd = t0 + buffer.duration;
    grain.gain.setValueAtTime(0, t0);
    grain.gain.linearRampToValueAtTime(1, tFadeIn);
    grain.gain.setValueAtTime(1, tFadeOut);
    grain.gain.linearRampToValueAtTime(0, tEnd);
    src.start(t0);
    src.stop(tEnd + 0.02);
    next = t0 + period;
    const waitMs = Math.max(40, (next - context.currentTime - 0.12) * 1000);
    timer = window.setTimeout(spawn, waitMs);
  };
  spawn();
  return () => {
    stopped = true;
    window.clearTimeout(timer);
  };
}

export function useExploreMix(
  enabled: boolean,
  listener: { lat: number; lng: number },
  sources: ExploreSource[],
) {
  const engineRef = useRef<{
    context: AudioContext;
    compressor: DynamicsCompressorNode;
    slots: Slot[];
    bed: { noise: AudioBufferSourceNode; gain: GainNode };
  } | null>(null);

  useEffect(() => {
    if (!enabled) {
      const engine = engineRef.current;
      engineRef.current = null;
      if (engine) {
        engine.slots.forEach((slot) => slot.stopLoop?.());
        engine.bed.noise.stop();
        void engine.context.close();
      }
      return;
    }

    const context = new AudioContext();
    const compressor = context.createDynamicsCompressor();
    compressor.threshold.value = -22;
    compressor.ratio.value = 3;
    compressor.connect(context.destination);
    const slots: Slot[] = [0, 1, 2].map(() => {
      const gain = context.createGain();
      gain.gain.value = 0;
      gain.connect(compressor);
      return { id: null, gain, stopLoop: null };
    });
    const bed = startBed(context, compressor);
    engineRef.current = { context, compressor, slots, bed };
    void context.resume();

    return () => {
      engineRef.current = null;
      slots.forEach((slot) => slot.stopLoop?.());
      bed.noise.stop();
      void context.close();
    };
  }, [enabled]);

  useEffect(() => {
    const engine = engineRef.current;
    if (!enabled || !engine) {
      return;
    }
    const voices = mixAtListener(listener, sources);
    const wanted = new Set(voices.map((voice) => voice.id));
    for (const slot of engine.slots) {
      if (slot.id && !wanted.has(slot.id)) {
        ramp(slot.gain, 0, engine.context);
        slot.id = null;
        const stop = slot.stopLoop;
        slot.stopLoop = null;
        window.setTimeout(() => stop?.(), 160);
      }
    }
    for (const voice of voices) {
      let slot = engine.slots.find((item) => item.id === voice.id);
      if (!slot) {
        slot = engine.slots.find((item) => item.id === null);
      }
      if (!slot) {
        continue;
      }
      if (slot.id !== voice.id) {
        slot.stopLoop?.();
        slot.stopLoop = null;
        slot.id = voice.id;
        const assigned = slot;
        const id = voice.id;
        void loadBuffer(engine.context, id)
          .then((buffer) => {
            if (assigned.id !== id || !engineRef.current) {
              return;
            }
            assigned.stopLoop = playSeamless(engine.context, buffer, assigned.gain);
          })
          .catch(() => undefined);
      }
      ramp(slot.gain, voice.gain, engine.context);
    }
    ramp(engine.bed.gain, bedGainAtListener(listener, sources), engine.context, 1.35);
  }, [enabled, listener, sources]);
}
