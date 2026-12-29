"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type AddressPlace = {
  label: string;
  lat: number;
  lng: number;
};

const MIN_QUERY = 3;
const DEBOUNCE_MS = 280;
const UNAVAILABLE = "Address search is unavailable. Try again in a moment.";

/** Debounced address and place lookup within the Zurich map. */
export function usePlaceSearch() {
  const [query, setQuery] = useState("");
  /** null until a lookup has answered; an empty list means nothing was found. */
  const [places, setPlaces] = useState<AddressPlace[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);
  const requestRef = useRef<AbortController | null>(null);

  const cancel = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    requestRef.current?.abort();
    requestRef.current = null;
  }, []);

  useEffect(() => cancel, [cancel]);

  /** Show text without looking it up, e.g. the label of a picked place. */
  const settle = (text: string) => {
    cancel();
    setQuery(text);
    setPlaces(null);
    setSearching(false);
    setError(null);
  };

  const search = (text: string) => {
    const trimmed = text.trim();
    if (trimmed.length < MIN_QUERY) {
      settle(text);
      return;
    }
    cancel();
    setQuery(text);
    setError(null);
    setSearching(true);
    timerRef.current = window.setTimeout(async () => {
      const request = new AbortController();
      requestRef.current = request;
      try {
        const response = await fetch(`/api/geocode?q=${encodeURIComponent(trimmed)}`, {
          signal: request.signal,
        });
        if (!response.ok) {
          throw new Error(UNAVAILABLE);
        }
        const body = (await response.json()) as { places?: AddressPlace[] };
        if (!request.signal.aborted) {
          setPlaces(body.places ?? []);
          setSearching(false);
        }
      } catch {
        if (!request.signal.aborted) {
          setPlaces(null);
          setError(UNAVAILABLE);
          setSearching(false);
        }
      }
    }, DEBOUNCE_MS);
  };

  return { query, places, searching, error, search, settle };
}
