const MAX_COINS = 2_147_483_647;

async function request(path, { apiBase, token, fetchImpl = globalThis.fetch, method = 'GET', body } = {}) {
  if (typeof apiBase !== 'string' || !/^https?:\/\//i.test(apiBase)) throw new Error('Dirección de API no válida.');
  if (typeof token !== 'string' || !token || token === 'test-local') throw new Error('Inicia sesión para usar la tienda sincronizada.');
  if (typeof fetchImpl !== 'function') throw new Error('La conexión no está disponible.');
  const response = await fetchImpl(`${apiBase.replace(/\/$/, '')}${path}`, {
    method,
    cache: 'no-store',
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' })
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(typeof data.error === 'string' ? data.error : `Error de tienda (HTTP ${response.status}).`);
  return data;
}

function validCoins(value) {
  return Number.isSafeInteger(value) && value >= 0 && value <= MAX_COINS;
}

export async function getShopState(options) {
  const data = await request('/api/shop/state', options);
  if (!validCoins(data.coins) || !Array.isArray(data.owned) ||
      !data.owned.every((id) => typeof id === 'string') ||
      typeof data.banner !== 'string' || typeof data.dailyClaimedToday !== 'boolean') {
    throw new Error('El servidor devolvió un estado de tienda no válido.');
  }
  return { coins: data.coins, owned: [...data.owned], banner: data.banner, dailyClaimedToday: data.dailyClaimedToday };
}

export async function buyShopItem(itemId, options) {
  if (typeof itemId !== 'string' || !/^[a-z0-9_]{1,40}$/.test(itemId)) throw new Error('Artículo no válido.');
  const data = await request('/api/shop/buy', { ...options, method: 'POST', body: { itemId } });
  if (data.success !== true || data.itemId !== itemId || !validCoins(data.coins)) throw new Error('Respuesta de compra no válida.');
  return { coins: data.coins, itemId };
}

export async function equipShopBanner(bannerId, options) {
  if (typeof bannerId !== 'string' || !/^[a-z0-9_]{1,20}$/.test(bannerId)) throw new Error('Banner no válido.');
  const data = await request('/api/shop/equip', { ...options, method: 'POST', body: { bannerId } });
  if (data.success !== true || data.banner !== bannerId) throw new Error('Respuesta de equipamiento no válida.');
  return { banner: data.banner };
}

export async function claimDailyShopCoins(options) {
  const data = await request('/api/shop/daily-claim', { ...options, method: 'POST', body: {} });
  if (data.success !== true || !validCoins(data.coins) || !Number.isSafeInteger(data.added) || data.added < 0) {
    throw new Error('Respuesta de recompensa diaria no válida.');
  }
  return { coins: data.coins, added: data.added };
}
