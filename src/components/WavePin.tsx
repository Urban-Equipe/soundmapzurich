/** REC tag pin. The pole foot at (0,0) is the map point. */

export function WavePin() {
  return (
    <svg viewBox="-27 -63 54 63" aria-hidden="true">
      <line x1="0" y1="-62" x2="0" y2="0" stroke="#fff" strokeWidth="3.2" opacity="0.8" />
      <line x1="-4.5" y1="0" x2="4.5" y2="0" stroke="#1d1d1b" strokeWidth="1" />
      <line x1="0" y1="-62" x2="0" y2="0" stroke="#1d1d1b" strokeWidth="1.2" />
      <rect x="0" y="-62" width="27" height="13" fill="#1d1d1b" />
      <circle className="location-pin__rec" cx="6" cy="-55.5" r="2.4" fill="#f0a202" />
      <text
        x="10.4"
        y="-53"
        fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
        fontSize="7"
        fontWeight="700"
        letterSpacing="0.6"
        fill="#fff"
      >
        REC
      </text>
      <circle cx="0" cy="0" r="1.9" fill="#1d1d1b" stroke="#fff" strokeWidth="0.9" />
    </svg>
  );
}
