export const RIPPLE_ICON_ID = "sono-ripple";

export function rippleImageData(opacity = 0.32): ImageData {
  const scale = 2;
  const size = 24 * scale;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return new ImageData(size, size);
  }
  const cx = size / 2;
  const cy = size / 2;
  ctx.strokeStyle = `rgba(29, 29, 27, ${opacity})`;
  ctx.lineCap = "round";
  ctx.lineWidth = 1.4 * scale;
  ctx.beginPath();
  ctx.arc(cx, cy, 4 * scale, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1.2 * scale;
  ctx.beginPath();
  ctx.arc(cx, cy, 8 * scale, 0, Math.PI * 2);
  ctx.stroke();
  return ctx.getImageData(0, 0, size, size);
}
