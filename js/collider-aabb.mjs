export function rotatedAabbExtents(width, depth, yaw = 0) {
  const w = Number.isFinite(width) ? Math.abs(width) : 0;
  const d = Number.isFinite(depth) ? Math.abs(depth) : 0;
  const angle = Number.isFinite(yaw) ? yaw : 0;
  const halfW = w / 2;
  const halfD = d / 2;
  const cos = Math.abs(Math.cos(angle));
  const sin = Math.abs(Math.sin(angle));
  return {
    x: cos * halfW + sin * halfD,
    z: sin * halfW + cos * halfD
  };
}
