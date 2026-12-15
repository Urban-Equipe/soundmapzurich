export const STANDING_WAVE_ICON_ID = "sono-standing-wave";

const LOOPS: [number, number, number, number][] = [
  [32, 22, 22, 13],
  [32, 38, 16, 15],
  [32, 56, 10, 17],
  [32, 73, 4.5, 9],
];

export function standingWaveImageData(opacity = 0.34): ImageData {
  const scale = 2;
  const width = 64 * scale;
  const height = 82 * scale;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return new ImageData(width, height);
  }
  ctx.strokeStyle = `rgba(29, 29, 27, ${opacity})`;
  ctx.lineWidth = 2.2 * scale;
  ctx.lineCap = "round";
  for (const [cx, cy, rx, ry] of LOOPS) {
    ctx.beginPath();
    ctx.ellipse(cx * scale, cy * scale, rx * scale, ry * scale, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  return ctx.getImageData(0, 0, width, height);
}
