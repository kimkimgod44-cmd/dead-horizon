export function recommendGraphicsPreset({ cores = 4, memory = 4, mobile = false } = {}) {
  const safeCores = Number.isFinite(cores) && cores > 0 ? cores : 4;
  const safeMemory = Number.isFinite(memory) && memory > 0 ? memory : 4;
  if (mobile) {
    if (safeCores >= 8 && safeMemory >= 8) return 'medium';
    if (safeCores >= 6 && safeMemory >= 6) return 'soft';
    return 'low';
  }
  if (safeCores >= 8 && safeMemory >= 8) return 'high';
  if (safeCores >= 6 && safeMemory >= 4) return 'medium';
  return 'low';
}
