export function compareSaveProgress(a, b) {
  const metrics = (save) => [
    Number(save?.horde?.wave || 0),
    Number(save?.stats?.kills || 0),
    Number(save?.playTime || 0),
    Number(save?.stats?.distance || 0)
  ].map((value) => Number.isFinite(value) ? value : 0);
  const left = metrics(a), right = metrics(b);
  for (let i = 0; i < left.length; i++) {
    if (left[i] !== right[i]) return left[i] > right[i] ? 1 : -1;
  }
  const leftTime = Date.parse(typeof a?.updatedAt === 'string' ? a.updatedAt : '') || 0;
  const rightTime = Date.parse(typeof b?.updatedAt === 'string' ? b.updatedAt : '') || 0;
  return leftTime === rightTime ? 0 : leftTime > rightTime ? 1 : -1;
}


// Normalize cloud rows using the database slot as the canonical identity.
// Older saves may lack an embedded id; newer malformed/mismatched rows are ignored.
export function normalizeCloudSave(row) {
  if (!row || typeof row !== 'object' || Array.isArray(row) ||
      typeof row.slot !== 'string' || !/^[a-zA-Z0-9_-]{1,50}$/.test(row.slot)) return null;
  let save = row.save_data;
  if (typeof save === 'string') {
    try { save = JSON.parse(save); } catch (_) { return null; }
  }
  if (!save || typeof save !== 'object' || Array.isArray(save)) return null;
  if (save.id === undefined || save.id === null || save.id === '') {
    return { ...save, id: row.slot };
  }
  if (typeof save.id !== 'string' || save.id !== row.slot) return null;
  return save;
}
