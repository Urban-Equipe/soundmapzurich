"use client";

import { useCallback, useRef, useState } from "react";
import { MAX_DURATION_MS } from "@/lib/audio-limits";

type RecorderState = "idle" | "recording" | "preview";

export type CaptureInfo = {
  userAgent: string;
  micLabel: string | null;
  sampleRate: number | null;
};

export function useRecorder() {
  const [state, setState] = useState<RecorderState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [capture, setCapture] = useState<CaptureInfo | null>(null);
  const mediaRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startedAtRef = useRef(0);
  const timerRef = useRef<number | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const reset = useCallback(() => {
    clearTimer();
    mediaRef.current?.stream.getTracks().forEach((track) => track.stop());
    mediaRef.current = null;
    chunksRef.current = [];
    setBlob(null);
    setCapture(null);
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setPreviewUrl(null);
    setElapsedMs(0);
    setState("idle");
    setError(null);
  }, []);

  const start = useCallback(async () => {
    reset();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const track = stream.getAudioTracks()[0];
      const settings = track?.getSettings();
      setCapture({
        userAgent: navigator.userAgent,
        micLabel: track?.label || null,
        sampleRate: settings?.sampleRate ?? null,
      });
      const mime = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : "audio/webm";
      const recorder = new MediaRecorder(stream, { mimeType: mime });
      mediaRef.current = recorder;
      startedAtRef.current = Date.now();
      setElapsedMs(0);
      setState("recording");

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        const duration = Date.now() - startedAtRef.current;
        const recorded = new Blob(chunksRef.current, { type: recorder.mimeType });
        const url = URL.createObjectURL(recorded);
        previewUrlRef.current = url;
        setElapsedMs(duration);
        setBlob(recorded);
        setPreviewUrl(url);
        setState("preview");
        clearTimer();
      };

      recorder.start(250);
      timerRef.current = window.setInterval(() => {
        const elapsed = Date.now() - startedAtRef.current;
        setElapsedMs(elapsed);
        if (elapsed >= MAX_DURATION_MS && recorder.state === "recording") {
          recorder.stop();
        }
      }, 200);
    } catch {
      setError("Microphone permission is required to record.");
      setState("idle");
    }
  }, [reset]);

  const stop = useCallback(() => {
    if (mediaRef.current?.state === "recording") {
      mediaRef.current.stop();
    }
  }, []);

  return { state, error, elapsedMs, previewUrl, blob, capture, start, stop, reset };
}
