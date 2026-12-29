"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { usePlaceSearch, type AddressPlace } from "@/hooks/usePlaceSearch";

export function PlaceSearch({
  onPickPlace,
}: {
  onPickPlace: (place: AddressPlace) => string | null;
}) {
  const { query, places, searching, error, search, settle } = usePlaceSearch();
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const [pickError, setPickError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const results = open && !searching && places ? places : [];
  const message =
    error ??
    pickError ??
    (open && !searching && places?.length === 0 ? "No place found in Zurich." : null);

  const pick = (place: AddressPlace) => {
    const problem = onPickPlace(place);
    setPickError(problem);
    setOpen(false);
    if (!problem) {
      settle(place.label);
      inputRef.current?.blur();
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) {
      return;
    }
    if (event.key === "Escape") {
      setOpen(false);
    } else if (results.length === 0) {
      return;
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((index) => (index + 1) % results.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((index) => (index - 1 + results.length) % results.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      pick(results[active]);
    }
  };

  return (
    <div
      className="place-search"
      role="search"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setOpen(false);
        }
      }}
    >
      <div className="place-search__bar">
        <svg
          className="place-search__icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <circle cx="10.5" cy="10.5" r="6" />
          <path d="m15 15 5 5" />
        </svg>
        <input
          ref={inputRef}
          className="place-search__input"
          type="text"
          role="combobox"
          aria-label="Search an address or place in Zurich"
          aria-expanded={results.length > 0}
          aria-controls="place-search-results"
          aria-autocomplete="list"
          aria-activedescendant={
            results.length > 0 ? `place-search-result-${active}` : undefined
          }
          placeholder="Search address or place"
          autoComplete="off"
          enterKeyHint="search"
          value={query}
          onChange={(event) => {
            setActive(0);
            setOpen(true);
            setPickError(null);
            search(event.target.value);
          }}
          onFocus={(event) => {
            setOpen(true);
            event.target.select();
          }}
          onKeyDown={onKeyDown}
        />
        {query ? (
          <button
            type="button"
            className="place-search__clear"
            aria-label="Clear search"
            onClick={() => {
              setPickError(null);
              settle("");
              inputRef.current?.focus();
            }}
          >
            ×
          </button>
        ) : null}
      </div>
      {results.length > 0 ? (
        <ul
          id="place-search-results"
          className="place-search__panel place-search__results"
          role="listbox"
          aria-label="Places"
        >
          {results.map((place, index) => (
            <li
              key={`${place.label}-${place.lat}-${place.lng}`}
              id={`place-search-result-${index}`}
              role="option"
              aria-selected={index === active}
              className="place-search__result"
              // Keep focus in the input so the list stays open for the click.
              onMouseDown={(event) => event.preventDefault()}
              onMouseEnter={() => setActive(index)}
              onClick={() => pick(place)}
            >
              {place.label}
            </li>
          ))}
        </ul>
      ) : null}
      <div role="status">
        {message ? (
          <p className="place-search__panel place-search__message">{message}</p>
        ) : null}
      </div>
    </div>
  );
}
