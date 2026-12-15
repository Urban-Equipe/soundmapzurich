"use client";

import { useEffect, useRef } from "react";
import {
  EXPLORE_BED_GAIN,
  mixAtListener,
  type ExploreSource,
} from "@/lib/explore-mix";

type Slot = {
  id: string | null;
  audio: HTMLAudioElement;
  source: MediaElementAudioSourceNode;
  gain: GainNode;
};

function startBed(context: AudioContext, dest: AudioNode) {
  const length = context.sampleRate * 4;
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < length; i += 1) {
    last = (last + (Math.random() * 2 - 1) * 0.02) * 0.98;
    data[i] = last * 2.4;
  }
  const noise = context.createBufferSource();
  noise.buffer = buffer;
  noise.loop = true;
  const filter = context.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 380;
  const gain = context.createGain();
  gain.gain.value = EXPLORE_BED_GAIN;
  noise.connect(filter).connect(gain).connect(dest);
  noise.start();
  return { noise, gain };
}

function ramp(gain: GainNode, value: number, context: AudioContext) {
  const now = context.currentTime;
  gain.gain.cancelScheduledValues(now);
  gain.gain.setValueAtTime(gain.gain.value, now);
  gain.gain.linearRampToValueAtTime(Math.max(0, value), now + 0.12);
}

export function useExploreMix(
  enabled: boolean,
  listener: { lat: number; lng: number },
  sources: ExploreSource[],
) {
  const listenerRef = useRef(listener);
  const sourcesRef = useRef(sources);
  listenerRef.current = listener;
  sourcesRef.current = sources;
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
        engine.slots.forEach((slot) => {
          slot.audio.pause();
          slot.audio.src = "";
        });
        engine.bed.noise.stop();
        void engine.context.close();
      }
      return;
    }

    const context = new AudioContext();
    const compressor = context.createDynamicsCompressor();
    compressor.threshold.value = -18;
    compressor.ratio.value = 4;
    compressor.connect(context.destination);
    const slots: Slot[] = [0, 1, 2].map(() => {
      const audio = new Audio();
      audio.crossOrigin = "anonymous";
      audio.loop = true;
      audio.preload = "auto";
      const source = context.createMediaElementSource(audio);
      const gain = context.createGain();
      gain.gain.value = 0;
      source.connect(gain).connect(compressor);
      return { id: null, audio, source, gain };
    });
    const bed = startBed(context, compressor);
    engineRef.current = { context, compressor, slots, bed };
    void context.resume();

    return () => {
      engineRef.current = null;
      slots.forEach((slot) => {
        slot.audio.pause();
        slot.audio.src = "";
      });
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
        window.setTimeout(() => {
          if (slot.id === null) {
            slot.audio.pause();
          }
        }, 160);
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
        slot.id = voice.id;
        slot.audio.src = `/api/recordings/${voice.id}/audio`;
        const start = () => {
          if (!Number.isFinite(slot.audio.duration) || slot.audio.duration <= 0) {
            return;
          }
          slot.audio.currentTime = Math.random() * slot.audio.duration;
        };
        slot.audio.onloadedmetadata = start;
        void slot.audio.play().catch(() => undefined);
      }
      ramp(slot.gain, voice.gain, engine.context);
    }
  }, [enabled, listener, sources]);
}
