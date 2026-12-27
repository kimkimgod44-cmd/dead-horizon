// Wallet atomico: monedas, XP y límite semanal viven en una sola clave por cuenta.
const KEY = 'cloneXit.rewardWallet.v1';
const COINS_KEY = 'cloneXit.coins.v1';
const XP_KEY = 'cloneXit.bonusXp';
const WEEK_KEY = 'cloneXit.weekXpCap.v1';
const weekKey = (d = new Date()) => {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const start = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return `${t.getUTCFullYear()}-W${String(Math.ceil(((t - start) / 86400000 + 1) / 7)).padStart(2, '0')}`;
};
function legacy() {
  let coins = 350, bonusXp = 0, weekly = { week: weekKey(), earned: 0 };
  try { const n = Number.parseInt(localStorage.getItem(COINS_KEY), 10); if (Number.isSafeInteger(n) && n >= 0) coins = n; } catch (_) {}
  try { const n = Number(localStorage.getItem(XP_KEY)); if (Number.isSafeInteger(n) && n >= 0) bonusXp = n; } catch (_) {}
  try {
    const v = JSON.parse(localStorage.getItem(WEEK_KEY) || 'null');
    if (v && v.week === weekKey() && Number.isSafeInteger(v.earned) && v.earned >= 0) weekly = v;
  } catch (_) {}
  return { version: 1, coins, bonusXp, weekly, receipts: [] };
}
function read() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const v = JSON.parse(raw);
      if (v && v.version === 1 && Number.isSafeInteger(v.coins) && v.coins >= 0 &&
          Number.isSafeInteger(v.bonusXp) && v.bonusXp >= 0 && Array.isArray(v.receipts)) {
        if (!v.weekly || v.weekly.week !== weekKey()) v.weekly = { week: weekKey(), earned: 0 };
        return v;
      }
    }
  } catch (_) {}
  return legacy();
}
function write(wallet) {
  try { localStorage.setItem(KEY, JSON.stringify(wallet)); return true; } catch (_) { return false; }
}
export function getRewardWallet() {
  const wallet = read();
  try { if (localStorage.getItem(KEY) === null) write(wallet); } catch (_) {}
  return wallet;
}
export function setWalletCoins(value) {
  const wallet = read();
  const n = Number(value);
  if (!Number.isSafeInteger(Math.floor(n)) || !Number.isFinite(n)) return false;
  wallet.coins = Math.max(0, Math.floor(n));
  return write(wallet);
}
export function addCoinsOnce(amount, rewardId) {
  if (!Number.isSafeInteger(amount) || amount < 0 || typeof rewardId !== 'string' || !rewardId || rewardId.length > 180) return { ok: false, amount: 0 };
  const wallet = read();
  if (wallet.receipts.includes(rewardId)) return { ok: true, amount: 0, duplicate: true };
  if (!Number.isSafeInteger(wallet.coins + amount)) return { ok: false, amount: 0 };
  wallet.coins += amount;
  wallet.receipts.push(rewardId);
  if (wallet.receipts.length > 2000) wallet.receipts.splice(0, wallet.receipts.length - 2000);
  return write(wallet) ? { ok: true, amount } : { ok: false, amount: 0 };
}
export function addXp(amount, rewardId = null, cap = 5000) {
  if (!Number.isSafeInteger(amount) || amount < 0) return { ok: false, amount: 0 };
  if (rewardId !== null && (typeof rewardId !== 'string' || !rewardId || rewardId.length > 180)) return { ok: false, amount: 0 };
  const wallet = read();
  if (rewardId && wallet.receipts.includes(rewardId)) return { ok: true, amount: 0, duplicate: true };
  if (!Number.isSafeInteger(cap) || cap < 0 ||
      !Number.isSafeInteger(wallet.weekly.earned) || wallet.weekly.earned < 0 ||
      !Number.isSafeInteger(wallet.bonusXp + amount)) return { ok: false, amount: 0 };
  const available = Math.max(0, cap - wallet.weekly.earned);
  const granted = Math.min(amount, available);
  if (!Number.isSafeInteger(wallet.weekly.earned + granted)) return { ok: false, amount: 0 };
  wallet.weekly.earned += granted;
  wallet.bonusXp += granted;
  if (rewardId) wallet.receipts.push(rewardId);
  if (wallet.receipts.length > 2000) wallet.receipts.splice(0, wallet.receipts.length - 2000);
  return write(wallet) ? { ok: true, amount: granted } : { ok: false, amount: 0 };
}
