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
