const VERSION='dh-v62-210-costa-ceniza-lugares-2026-12-31';
const CACHE=VERSION+'-shell';
// Cachés estables: sobreviven a cada actualización para no descargar todo de nuevo.
const ASSETS='dh-assets-v1';
const RUNTIME='dh-runtime-v1';
const CORE=["./", "./index.html", "./css/ux-pack.css", "./css/buttons-layout.css", "./css/login-v2.css", "./css/hud-v2.css", "./css/extras.css", "./js/ux-pack.js", "./js/shop-equip.js", "./js/detail-pack.js", "./js/ux-extra.js", "./js/ux-anim.js", "./js/ux-features.js", "./js/ux-features2.js", "./js/ux-features3.js", "./js/ux-world-realism.js", "./js/ux-aim-assist.js", "./js/ux-map-size.js", "./js/ux-vitals.js", "./js/ux-killcounter.js", "./js/ux-damage-indicator.js", "./js/ux-players-list.js", "./js/ux-gun-sfx.js", "./js/ux-shot-sfx.js", "./js/ux-tension-music.js", "./js/ux-weather.js", "./js/ux-weather-audio.js", "./js/ux-weather-zombies.js", "./js/ux-wet-footsteps.js", "./js/ux-sound-stealth.js", "./js/ux-distractions.js", "./js/ux-stealth.js", "./js/game-modes.js", "./js/auto-perf.js", "./js/dh-extras.js", "./js/detail-everywhere.js", "./js/weather-details.js", "./js/real-textures.js", "./js/bullet-holes.js", "./js/blood-walls.js", "./js/loading-screen.js", "./js/orientation.js", "./js/net-indicator.js", "./js/offline-vault.js", "./js/offline-gate.js", "./js/offline-cache.js", "./js/battery-indicator.js", "./js/immersion.js", "./js/skip-landing.js", "./js/weather-gameplay.js", "./manifest.webmanifest", "./css/style.css", "./assets/models/pistol.glb", "./assets/models/rifle.glb", "./assets/models/shotgun.glb", "./assets/models/survivor.glb", "./icons/icon-192.png", "./icons/icon-512.png", "./js/audio.js", "./js/perf-lite.js", "./js/tactical.js", "./js/quickuse.js", "./js/voice-chat.js", "./js/quickchat.js", "./js/multiplayer-expansion.js", "./js/account-scope.js", "./js/power.js", "./js/professions.js", "./js/interiors.js", "./js/seasons.js", "./js/skills.js", "./js/sights.js", "./js/night-crate.js", "./js/fire-modes.js", "./js/base-stations.js", "./js/bosses.js", "./js/achievements.js", "./js/weapon-preview.js", "./js/status.js", "./js/extras.js", "./js/revive.js", "./js/terrain.js", "./js/night-dark.js", "./js/daily-missions.js", "./js/auth-client.js", "./js/bases.js", "./js/car-core.js", "./js/car-models.js", "./js/car-profiles.js", "./js/characters.js", "./js/personajes-v7.js", "./js/config.js", "./js/crafting.js", "./js/database.js", "./js/depth.js", "./js/depth2.js", "./js/depth3.js", "./js/depth4.js", "./js/depth5.js", "./js/effects.js", "./js/environment.js", "./js/equipment.js", "./js/floating.js", "./js/fx-fire.js", "./js/graphics-gate.js", "./js/input.js", "./js/inventory-ui.js", "./js/inventory.js", "./js/items.js", "./js/landmarks.js", "./js/lobby-preview.js", "./js/lobby-system.js", "./js/chat-ui.js", "./js/net-ui.js", "./js/loot.js", "./js/machine-audio.js", "./js/main.js", "./js/perf-advanced.js", "./js/boot-diag.js", "./js/melee.js", "./js/missions.js", "./js/multiplayer-client.js", "./js/music-player.js", "./js/music.js", "./js/player.js", "./js/pwa.js", "./js/reflections.js", "./js/reverb.js", "./js/rtx-effects.js", "./js/save-system.js", "./js/save-conflict.mjs", "./js/telemetry.js", "./js/save-ui.js", "./js/spatial-audio.js", "./js/urban.js", "./js/vehicle-physics.js", "./js/vehicles.js", "./js/spectator.js", "./js/weapons.js", "./js/arsenal-weapons.js", "./js/support.js", "./js/ui-icons-pro.js", "./js/icons-yumi-data.js", "./js/weather-fx.js", "./js/world-props.js", "./js/world-settings.js", "./js/world.js", "./manifest-test.webmanifest", "./icons/icon-test.svg", "./js/costa-ceniza-data.js", "./js/costa-ceniza-places.js", "./js/zombie.js", "./assets/gfx/ambient.jpg", "./assets/gfx/brightness.jpg", "./assets/gfx/color.jpg", "./assets/gfx/gamma.jpg", "./assets/gfx/light.jpg", "./assets/gfx/quality.jpg", "./assets/gfx/reflectint.jpg", "./assets/gfx/reflectmode.jpg", "./assets/gfx/shader.jpg", "./assets/gfx/shadows.jpg", "./assets/gfx/worldcars.jpg", "./assets/gfx/worldcode.jpg", "./assets/gfx/worldfire.jpg", "./assets/gfx/worldgen.jpg", "./assets/gfx/worldprops.jpg", "./assets/gfx/worldradius.jpg", "./assets/gfx/worldseed.jpg", "./assets/gfx/worldstyle.jpg", "./assets/gfx/worldword.jpg"];
const ASSETS_ALL=["./assets/ach/a01.png", "./assets/ach/a02.png", "./assets/ach/a03.png", "./assets/ach/a04.png", "./assets/ach/a05.png", "./assets/ach/a06.png", "./assets/ach/a07.png", "./assets/ach/a08.png", "./assets/ach/a09.png", "./assets/ach/a10.png", "./assets/ach/a11.png", "./assets/ach/a12.png", "./assets/ach/a13.png", "./assets/ach/a14.png", "./assets/ach/a15.png", "./assets/ach/a16.png", "./assets/ach/a17.png", "./assets/ach/a18.png", "./assets/ach/a19.png", "./assets/ach/a20.png", "./assets/ach/a21.png", "./assets/ach/a22.png", "./assets/ach/a23.png", "./assets/ach/a24.png", "./assets/ach/a25.png", "./assets/ach/a26.png", "./assets/ach/a27.png", "./assets/ach/a28.png", "./assets/ach/a29.png", "./assets/ach/a30.png", "./assets/ach/a31.png", "./assets/ach/a32.png", "./assets/ach/a33.png", "./assets/ach/a34.png", "./assets/ach/a35.png", "./assets/ach/a36.png", "./assets/ach/a37.png", "./assets/ach/a38.png", "./assets/ach/a39.png", "./assets/ach/a40.png", "./assets/ach/a41.png", "./assets/ach/a42.png", "./assets/ach/a43.png", "./assets/ach/a44.png", "./assets/ach/a45.png", "./assets/ach/a46.png", "./assets/ach/a47.png", "./assets/ach/a48.png", "./assets/ach/a49.png", "./assets/ach/a50.png", "./assets/ach/a51.png", "./assets/ach/a52.png", "./assets/ach/a53.png", "./assets/ach/a54.png", "./assets/ach/a55.png", "./assets/ach/a56.png", "./assets/ach/a57.png", "./assets/ach/a58.png", "./assets/ach/a59.png", "./assets/ach/a60.png", "./assets/avatars/icono-1.webp", "./assets/avatars/icono-10.webp", "./assets/avatars/icono-11.webp", "./assets/avatars/icono-12.webp", "./assets/avatars/icono-13.webp", "./assets/avatars/icono-14.webp", "./assets/avatars/icono-15.webp", "./assets/avatars/icono-16.webp", "./assets/avatars/icono-17.webp", "./assets/avatars/icono-18.webp", "./assets/avatars/icono-19.webp", "./assets/avatars/icono-2.webp", "./assets/avatars/icono-20.webp", "./assets/avatars/icono-21.webp", "./assets/avatars/icono-22.webp", "./assets/avatars/icono-23.webp", "./assets/avatars/icono-24.webp", "./assets/avatars/icono-25.webp", "./assets/avatars/icono-26.webp", "./assets/avatars/icono-27.webp", "./assets/avatars/icono-28.webp", "./assets/avatars/icono-29.webp", "./assets/avatars/icono-3.webp", "./assets/avatars/icono-30.webp", "./assets/avatars/icono-31.webp", "./assets/avatars/icono-32.webp", "./assets/avatars/icono-33.webp", "./assets/avatars/icono-34.webp", "./assets/avatars/icono-35.webp", "./assets/avatars/icono-36.webp", "./assets/avatars/icono-4.webp", "./assets/avatars/icono-5.webp", "./assets/avatars/icono-6.webp", "./assets/avatars/icono-7.webp", "./assets/avatars/icono-8.webp", "./assets/avatars/icono-9.webp", "./assets/avatars/marco-dorado.webp", "./assets/avatars/verificado.webp", "./assets/banners/043173c99049c4001f6eeb2d59ff7bb7.webp", "./assets/banners/096ce6773d3cd152bf89579fef0f1e31.webp", "./assets/banners/16183a4c0d460702a8fe20815e673602.webp", "./assets/banners/18303ddb424b4be3dc1ee46bdfc052ae.webp", "./assets/banners/3725393b5d7e6d6bfccbf1f2a0eef82e.webp", "./assets/banners/4a6b1b0660c069ac8a4197bd4e2f55fe.webp", "./assets/banners/71d2b62a980bd82ef377c4a7eb94d213.webp", "./assets/banners/7cba4998eeb298609e66e08f5aef35d6.webp", "./assets/banners/91ccfe69e28806ea4c2921019deb8e5e.webp", "./assets/banners/b7c0461aa54e43b828555d808c7ce908.webp", "./assets/banners/c150321cd8c27063d79a40d8b020aee6.webp", "./assets/banners/d3fd6235343053cd6cc8d76806f0f698.webp", "./assets/banners/dd2e2e46c87549f1de41f022d674bc20.webp", "./assets/banners/f595688479cf14043641680a32aacb66.webp", "./assets/banners/img01.webp", "./assets/banners/img02.jpg", "./assets/banners/img03.jpg", "./assets/banners/img04.jpg", "./assets/banners/img05.jpg", "./assets/banners/img06.webp", "./assets/banners/img07.jpg", "./assets/banners/img08.jpg", "./assets/banners/img09.jpg", "./assets/banners/img10.jpg", "./assets/banners/img11.webp", "./assets/banners/img12.jpg", "./assets/banners/img13.webp", "./assets/banners/img14.jpg", "./assets/banners/img15.jpg", "./assets/banners/img16.webp", "./assets/banners/img17.jpg", "./assets/banners/img18.webp", "./assets/banners/img19.jpg", "./assets/bienvenida.webp", "./assets/booyah_victory.webp", "./assets/gfx/ambient.jpg", "./assets/gfx/brightness.jpg", "./assets/gfx/color.jpg", "./assets/gfx/gamma.jpg", "./assets/gfx/light.jpg", "./assets/gfx/quality.jpg", "./assets/gfx/reflectint.jpg", "./assets/gfx/reflectmode.jpg", "./assets/gfx/shader.jpg", "./assets/gfx/shadows.jpg", "./assets/gfx/worldcars.jpg", "./assets/gfx/worldcode.jpg", "./assets/gfx/worldfire.jpg", "./assets/gfx/worldgen.jpg", "./assets/gfx/worldprops.jpg", "./assets/gfx/worldradius.jpg", "./assets/gfx/worldseed.jpg", "./assets/gfx/worldstyle.jpg", "./assets/gfx/worldword.jpg", "./assets/loading_wallpaper.webp", "./assets/lobby/lobby_plane_crash.jpg", "./assets/maps/isla_ground.webp", "./assets/maps/isla_thumb.webp", "./assets/maps/nexterra_ground.webp", "./assets/maps/nexterra_thumb.webp", "./assets/maps/costa-ceniza_ground.svg", "./assets/map-costa-ceniza.svg", "./assets/models/pistol.glb", "./assets/models/rifle.glb", "./assets/models/shotgun.glb", "./assets/models/survivor.glb", "./assets/pins/04186fe77ac17ee679e4408b4db207ef.webp", "./assets/pins/0e24347a50e8f89a1b9a165b867edc72.webp", "./assets/pins/15ce58fe2936da9697804865893b75f5.webp", "./assets/pins/188fb711bfdfec8b7b924ee7b6943da8.webp", "./assets/pins/272e0fdb1a64de9493fe71bdb78837bf.webp", "./assets/pins/2e57cbe5353f6731a8debf3f958e07c2.webp", "./assets/pins/39a623a20b97d94188c6c4540fe14ecd.webp", "./assets/pins/61963e49454608599dad68759d4ead84.webp", "./assets/pins/62f0f4049e8541b89cb4fca127b2c4cc.webp", "./assets/pins/6854cbb93e60d58277a69cbfc9b0ddf8.webp", "./assets/pins/9861e5cf14604a192bba92662cd65b31.webp", "./assets/pins/ac56e261c51596e1cf2eac3c9cb27a4b.webp", "./assets/pins/b165441bc299788a9801e77d1940b97f.webp", "./assets/pins/da0b1f969afd7e454317e41857b8607b.webp", "./assets/pins/e7a47cc5be7b4b60c2210a5036cbc26c.webp", "./assets/scopes/scope_acog.png", "./assets/scopes/scope_mil_dot.png", "./assets/scopes/scope_sniper_grid.png", "./audio/music/00_felices_fiestas_dead_horizon.mp3", "./models/barricada_sillas.glb", "./models/bolsas_basura.glb", "./models/camion_abandonado.glb", "./models/carrito_super.glb", "./models/coche_abandonado.glb", "./models/contenedor_basura.glb", "./models/cuervo.glb", "./models/perro_callejero.glb", "./models/poste_luz.glb", "./models/senal_caida.glb", "./models/zombie_caminante.glb", "./models/zombie_corredor.glb", "./icons/icon-192.png", "./icons/icon-512.png", "./web/audio/felices-fiestas.mp3", "./web/audio/felices-fiestas.ogg", "./web/index.html", "./gameplay-1.webp", "./gameplay-2.webp", "./gameplay-3.webp", "./config.json"];
const isCode=(url)=>/\.(?:html|js|mjs|css|webmanifest)$/.test(url.pathname)||url.pathname.endsWith('/');
const isApi=(url)=>url.pathname.includes('/api/');

async function cacheFirst(request, cacheName){
  const cache=await caches.open(cacheName);
  const cached=await cache.match(request,{ignoreSearch:true});
  if(cached) return cached;
  const response=await fetch(request);
  if(response.ok) cache.put(request,response.clone());
  return response;
}

async function rangeFromCache(event, url){
  // Audio/video: se guarda el archivo completo una vez y se sirven rangos desde ahí.
  const cache=await caches.open(ASSETS);
  const key=new Request(url.href);
  let full=await cache.match(key,{ignoreSearch:true});
  if(!full){
    try{
      const res=await fetch(key);
      if(res.ok){ await cache.put(key,res.clone()); full=res; }
    }catch(e){ /* sin red */ }
  }
  if(!full) return fetch(event.request);
  const range=event.request.headers.get('range');
  if(!range) return full;
  const buf=await full.clone().arrayBuffer();
  const m=/bytes=(\d*)-(\d*)/.exec(range);
  let start=m&&m[1]?parseInt(m[1],10):0;
  let end=m&&m[2]?parseInt(m[2],10):buf.byteLength-1;
  if(!Number.isFinite(start)||start<0) start=0;
  if(!Number.isFinite(end)||end>=buf.byteLength) end=buf.byteLength-1;
  if(start>end) start=0;
  const slice=buf.slice(start,end+1);
  return new Response(slice,{status:206,headers:{
    'Content-Type':full.headers.get('Content-Type')||'application/octet-stream',
    'Content-Range':`bytes ${start}-${end}/${buf.byteLength}`,
    'Content-Length':String(slice.byteLength),
    'Accept-Ranges':'bytes'
  }});
}

self.addEventListener('install',(event)=>{
  // v62.199: NO precargar CORE/ASSETS_ALL al instalar. Eran ~170 archivos
  // con cache:'reload' + cientos de assets compitiendo con main.js en el
  // teléfono (diagnóstico: bloqueos 236/304/283 ms y 5 s sin responder).
  // Solo el cascarón mínimo; el resto se guarda al usarse (runtime cache).
  event.waitUntil((async()=>{
    const shell=await caches.open(CACHE);
    await Promise.all(['./','./index.html','./manifest.webmanifest'].map((u)=>shell.add(new Request(u,{cache:'reload'})).catch(()=>null)));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',(event)=>{
  event.waitUntil(caches.keys().then((keys)=>Promise.all(
    keys.filter((key)=>key.endsWith('-shell')&&key!==CACHE).map((key)=>caches.delete(key))
  )).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',(event)=>{
  if(event.request.method!=='GET') return;
  const url=new URL(event.request.url);
  if(isApi(url)) return;
  if(event.request.mode==='navigate'){
    event.respondWith(fetch(event.request,{cache:'no-cache'}).then((response)=>{
      if(response.ok){const copy=response.clone();caches.open(CACHE).then((cache)=>cache.put('./index.html',copy));}
      return response;
    }).catch(()=>caches.match('./index.html').then((hit)=>hit||caches.match('./'))));
    return;
  }
  const isMedia=event.request.headers.has('range')||['audio','video','track'].includes(event.request.destination)||/\.(?:mp3|ogg|oga|wav|m4a|aac|flac|webm|mp4)$/i.test(url.pathname);
  if(url.origin===self.location.origin&&isMedia){
    event.respondWith(rangeFromCache(event,url).catch(()=>fetch(event.request)));
    return;
  }
  if(url.origin===self.location.origin&&isCode(url)){
    // Código desde el almacenamiento al instante; se refresca en segundo plano.
    // Cada versión nueva instala su propio caché, así nunca queda código viejo.
    event.respondWith(caches.open(CACHE).then(async(cache)=>{
      const cached=await cache.match(event.request,{ignoreSearch:true});
      // v62.199: sin refresco en segundo plano por archivo (duplicaba el
      // tráfico de todo el grafo de módulos). Cada versión nueva trae su
      // propio caché VERSION y el activate borra el anterior.
      if(cached) return cached;
      const fresh=await fetch(event.request).then((response)=>{
        if(response.ok) cache.put(event.request,response.clone());
        return response;
      }).catch(()=>null);
      return fresh||cache.match('./index.html');
    }));
    return;
  }
  if(url.origin===self.location.origin){
    event.respondWith(cacheFirst(event.request,ASSETS).catch(()=>caches.match(event.request,{ignoreSearch:true})));
    return;
  }
  event.respondWith(cacheFirst(event.request,RUNTIME).catch(()=>caches.match(event.request,{ignoreSearch:true})));
});
