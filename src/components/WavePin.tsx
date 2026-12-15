/** Standing-wave pin. Lowest loop is the map tip. */

export function WavePin() {
  return (
    <svg viewBox="0 0 64 82" aria-hidden="true">
      <g className="location-pin__wave">
        <ellipse cx="32" cy="22" rx="22" ry="13" />
        <ellipse cx="32" cy="38" rx="16" ry="15" />
        <ellipse cx="32" cy="56" rx="10" ry="17" />
        <ellipse cx="32" cy="73" rx="4.5" ry="9" />
      </g>
    </svg>
  );
}
