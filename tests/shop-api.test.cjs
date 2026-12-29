const test = require('node:test');
const assert = require('node:assert/strict');

let getShopCatalog, getShopState, buyShopItem, equipShopBanner, claimDailyShopCoins;
test.before(async () => {
  ({ getShopCatalog, getShopState, buyShopItem, equipShopBanner, claimDailyShopCoins } = await import('../js/shop-api.mjs'));
});

function fakeFetch(payload, status = 200) {
  const calls = [];
  const fetchImpl = async (url, options) => {
    calls.push({ url, options });
    return { ok: status >= 200 && status < 300, status, json: async () => payload };
  };
  return { fetchImpl, calls };
}

const base = { apiBase: 'https://example.test/', token: 'account-token' };

test('loads validated account shop state without accepting unsafe coin values', async () => {
  const f = fakeFetch({ coins: 500, owned: ['neon'], banner: 'neon', dailyClaimedToday: false });
  assert.deepEqual(await getShopState({ ...base, fetchImpl: f.fetchImpl }), {
    coins: 500, owned: ['neon'], banner: 'neon', dailyClaimedToday: false
  });
  const bad = fakeFetch({ coins: Number.MAX_SAFE_INTEGER, owned: [], banner: 'default', dailyClaimedToday: false });
  await assert.rejects(getShopState({ ...base, fetchImpl: bad.fetchImpl }), /estado.*no válido/i);
});

test('sends only item ID to server and returns server-authoritative purchase result', async () => {
  const f = fakeFetch({ success: true, coins: 300, itemId: 'neon' });
  assert.deepEqual(await buyShopItem('neon', { ...base, fetchImpl: f.fetchImpl }), { coins: 300, itemId: 'neon' });
  assert.equal(f.calls[0].options.headers.Authorization, 'Bearer account-token');
  assert.deepEqual(JSON.parse(f.calls[0].options.body), { itemId: 'neon' });
  assert.equal(f.calls[0].options.body.includes('price'), false);
});

test('equips a banner through the authenticated server endpoint', async () => {
  const f = fakeFetch({ success: true, banner: 'gold' });
  assert.deepEqual(await equipShopBanner('gold', { ...base, fetchImpl: f.fetchImpl }), { banner: 'gold' });
  assert.equal(f.calls[0].url, 'https://example.test/api/shop/equip');
});

test('claims daily coins without sending a client-selected amount', async () => {
  const f = fakeFetch({ success: true, coins: 600, added: 100 });
  assert.deepEqual(await claimDailyShopCoins({ ...base, fetchImpl: f.fetchImpl }), { coins: 600, added: 100 });
  assert.deepEqual(JSON.parse(f.calls[0].options.body), {});
});

test('rejects missing sessions, malformed item IDs, and server errors', async () => {
  await assert.rejects(getShopState({ apiBase: base.apiBase, token: null, fetchImpl: async () => {} }), /Inicia sesión/);
  await assert.rejects(buyShopItem('../coins', { ...base, fetchImpl: async () => {} }), /Artículo no válido/);
  const f = fakeFetch({ error: 'No tienes suficientes monedas.' }, 402);
  await assert.rejects(buyShopItem('neon', { ...base, fetchImpl: f.fetchImpl }), /No tienes suficientes monedas/);
});

test('loads canonical catalog and rejects duplicate or malformed items', async () => {
  const items = [{ id: 'neon', name: 'Cyberpunk Neón', price: 200, category: 'banner', description: 'Perfil', css: 'linear-gradient(...)' }];
  const f = fakeFetch({ items });
  assert.deepEqual(await getShopCatalog({ ...base, fetchImpl: f.fetchImpl }), items);
  const duplicate = fakeFetch({ items: [...items, ...items] });
  await assert.rejects(getShopCatalog({ ...base, fetchImpl: duplicate.fetchImpl }), /duplicados/);
  const invalid = fakeFetch({ items: [{ ...items[0], price: -1 }] });
  await assert.rejects(getShopCatalog({ ...base, fetchImpl: invalid.fetchImpl }), /catálogo.*no es válido/i);
});

test('catalog keeps banners when the server also sends weapons with wpn ids', async () => {
  const items = [
    { id: 'pin01', name: 'Pin 01', price: 150, category: 'banner', description: 'Perfil', css: null },
    { id: 'sup', name: 'Silenciador universal', price: 250, category: 'gear', description: 'Equipo', css: null },
    { id: 'wpn:m1911', name: 'M1911', price: 1200, category: 'weapon', description: 'Pistola', css: null },
    { id: 'wpn:aa_12_automática', name: 'AA-12 Automática', price: 900, category: 'weapon', description: 'Escopeta', css: null }
  ];
  const f = fakeFetch({ items });
  assert.deepEqual(await getShopCatalog({ ...base, fetchImpl: f.fetchImpl }), items);
  const buy = fakeFetch({ success: true, coins: 300, itemId: 'wpn:m1911' });
  assert.deepEqual(await buyShopItem('wpn:m1911', { ...base, fetchImpl: buy.fetchImpl }), { coins: 300, itemId: 'wpn:m1911' });
});
