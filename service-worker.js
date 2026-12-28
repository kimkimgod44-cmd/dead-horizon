const VERSION='dh-v62-7-estadisticas-perfil-2026-12-28';
const CACHE=VERSION+'-shell';
const RUNTIME=VERSION+'-runtime';
const CORE=["./", "./index.html", "./css/ux-pack.css", "./css/buttons-layout.css", "./css/login-v2.css", "./css/hud-v2.css", "./css/extras.css", "./js/ux-pack.js", "./js/detail-pack.js", "./js/ux-extra.js", "./js/ux-anim.js", "./js/ux-features.js", "./js/ux-features2.js", "./js/ux-features3.js", "./js/ux-world-realism.js", "./js/ux-aim-assist.js", "./js/ux-map-size.js", "./js/ux-vitals.js", "./js/ux-killcounter.js", "./js/ux-damage-indicator.js", "./js/ux-players-list.js", "./js/ux-gun-sfx.js", "./js/ux-shot-sfx.js", "./js/ux-tension-music.js", "./js/ux-weather.js", "./js/ux-weather-audio.js", "./js/ux-weather-zombies.js", "./js/ux-wet-footsteps.js", "./js/ux-sound-stealth.js", "./js/ux-distractions.js", "./js/ux-stealth.js", "./js/game-modes.js", "./js/auto-perf.js", "./js/dh-extras.js", "./js/detail-everywhere.js", "./js/weather-details.js", "./js/real-textures.js", "./js/bullet-holes.js", "./js/blood-walls.js", "./js/loading-screen.js", "./js/orientation.js", "./js/net-indicator.js", "./js/offline-cache.js", "./js/battery-indicator.js", "./js/immersion.js", "./js/skip-landing.js", "./js/weather-gameplay.js", "./manifest.webmanifest", "./css/style.css", "./assets/models/pistol.glb", "./assets/models/rifle.glb", "./assets/models/shotgun.glb", "./assets/models/survivor.glb", "./icons/icon-192.png", "./icons/icon-512.png", "./js/audio.js", "./js/perf-lite.js", "./js/tactical.js", "./js/quickuse.js", "./js/voice-chat.js", "./js/quickchat.js", "./js/multiplayer-expansion.js", "./js/account-scope.js", "./js/power.js", "./js/professions.js", "./js/interiors.js", "./js/seasons.js", "./js/skills.js", "./js/sights.js", "./js/night-crate.js", "./js/fire-modes.js", "./js/base-stations.js", "./js/bosses.js", "./js/achievements.js", "./js/weapon-preview.js", "./js/status.js", "./js/extras.js", "./js/revive.js", "./js/terrain.js", "./js/night-dark.js", "./js/daily-missions.js", "./js/auth-client.js", "./js/bases.js", "./js/car-core.js", "./js/car-models.js", "./js/car-profiles.js", "./js/characters.js", "./js/config.js", "./js/crafting.js", "./js/database.js", "./js/depth.js", "./js/depth2.js", "./js/depth3.js", "./js/depth4.js", "./js/depth5.js", "./js/effects.js", "./js/environment.js", "./js/equipment.js", "./js/floating.js", "./js/fx-fire.js", "./js/graphics-gate.js", "./js/input.js", "./js/inventory-ui.js", "./js/inventory.js", "./js/items.js", "./js/landmarks.js", "./js/lobby-preview.js", "./js/lobby-system.js", "./js/chat-ui.js", "./js/net-ui.js", "./js/loot.js", "./js/machine-audio.js", "./js/main.js", "./js/melee.js", "./js/missions.js", "./js/multiplayer-client.js", "./js/music-player.js", "./js/music.js", "./js/player.js", "./js/pwa.js", "./js/reflections.js", "./js/reverb.js", "./js/rtx-effects.js", "./js/save-system.js", "./js/save-conflict.mjs", "./js/telemetry.js", "./js/save-ui.js", "./js/spatial-audio.js", "./js/urban.js", "./js/vehicle-physics.js", "./js/vehicles.js", "./js/spectator.js", "./js/weapons.js", "./js/weather-fx.js", "./js/world-props.js", "./js/world-settings.js", "./js/world.js", "./js/zombie.js", "./assets/gfx/ambient.jpg", "./assets/gfx/brightness.jpg", "./assets/gfx/color.jpg", "./assets/gfx/gamma.jpg", "./assets/gfx/light.jpg", "./assets/gfx/quality.jpg", "./assets/gfx/reflectint.jpg", "./assets/gfx/reflectmode.jpg", "./assets/gfx/shader.jpg", "./assets/gfx/shadows.jpg", "./assets/gfx/worldcars.jpg", "./assets/gfx/worldcode.jpg", "./assets/gfx/worldfire.jpg", "./assets/gfx/worldgen.jpg", "./assets/gfx/worldprops.jpg", "./assets/gfx/worldradius.jpg", "./assets/gfx/worldseed.jpg", "./assets/gfx/worldstyle.jpg", "./assets/gfx/worldword.jpg"];
const isCode=(url)=>/\.(?:html|js|css|webmanifest)$/.test(url.pathname)||url.pathname.endsWith('/');
self.addEventListener('install',(event)=>{
  event.waitUntil(caches.open(CACHE).then((cache)=>Promise.all(CORE.map((u)=>cache.add(new Request(u,{cache:'reload'})).catch(()=>null)))).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',(event)=>{
  event.waitUntil(caches.keys().then((keys)=>Promise.all(keys.filter((key)=>![CACHE,RUNTIME].includes(key)).map((key)=>caches.delete(key)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',(event)=>{
  if(event.request.method!=='GET') return;
  const url=new URL(event.request.url);
  if(event.request.headers.has('range')||['audio','video','track'].includes(event.request.destination)||/\.(?:mp3|ogg|oga|wav|m4a|aac|flac|webm|mp4)$/i.test(url.pathname)) return;
  if(event.request.mode==='navigate'){
    event.respondWith(fetch(event.request,{cache:'no-cache'}).then((response)=>{
      if(response.ok){const copy=response.clone();caches.open(CACHE).then((cache)=>cache.put('./index.html',copy));}
      return response;
    }).catch(()=>caches.match('./index.html').then((hit)=>hit||caches.match('./'))));
    return;
  }
  if(url.origin===self.location.origin&&isCode(url)){
    event.respondWith(fetch(event.request,{cache:'no-cache'}).then((response)=>{
      if(response.ok){const copy=response.clone();caches.open(CACHE).then((cache)=>cache.put(event.request,copy));}
      return response;
    }).catch(()=>caches.match(event.request)));
    return;
  }
  if(url.origin===self.location.origin){
    event.respondWith(caches.match(event.request).then((cached)=>cached||fetch(event.request).then((response)=>{
      if(response.ok){const copy=response.clone();caches.open(CACHE).then((cache)=>cache.put(event.request,copy));}
      return response;
    })));
    return;
  }
  event.respondWith(caches.match(event.request).then((cached)=>cached||fetch(event.request).then((response)=>{
    const copy=response.clone();
    caches.open(RUNTIME).then((cache)=>cache.put(event.request,copy));
    return response;
  }).catch(()=>cached)));
});
