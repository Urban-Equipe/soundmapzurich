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
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
        setError("This browser cannot record audio. Try Chrome or Firefox.");
        setState("idle");
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const track = stream.getAudioTracks()[0];
      const settings = track?.getSettings();
      setCapture({
        userAgent: navigator.userAgent,
        micLabel: track?.label || null,
        sampleRate: settings?.sampleRate ?? null,
      });
      const apple = /iP(hone|ad|od)|Macintosh/.test(navigator.userAgent);
      const types = apple
        ? ["audio/mp4", "audio/webm;codecs=opus", "audio/webm", "audio/ogg"]
        : [
            "audio/webm;codecs=opus",
            "audio/webm",
            "audio/mp4",
            "audio/ogg;codecs=opus",
            "audio/ogg",
          ];
      const mime = types.find((type) => MediaRecorder.isTypeSupported(type)) ?? "";
      const recorder = mime
        ? new MediaRecorder(stream, { mimeType: mime })
        : new MediaRecorder(stream);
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
        const duration = Math.max(1, Date.now() - startedAtRef.current);
        const type = recorder.mimeType || mime || "audio/webm";
        const recorded = new Blob(chunksRef.current, { type: type.split(";")[0] });
        if (recorded.size < 32) {
          setError("Nothing was captured. Check the microphone and try again.");
          setState("idle");
          clearTimer();
          return;
        }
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
    } catch (error) {
      const name = error instanceof DOMException ? error.name : "";
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        setError("Microphone permission is required to record.");
      } else if (name === "NotFoundError") {
        setError("No microphone found.");
      } else {
        setError("Could not start recording in this browser.");
      }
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
