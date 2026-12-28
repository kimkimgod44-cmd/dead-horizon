# Motor 3D completo en el juego

El juego usa three.js (el motor 3D). Hasta ahora se descargaba de internet cada vez.
Con esta carpeta queda dentro del juego y funciona sin conexión.

## Qué hacer (una sola vez, en la computadora)

1. Instala Node.js si no lo tienes (https://nodejs.org).
2. Abre una terminal en la carpeta del juego.
3. Ejecuta:

       node tools/fetch-engine.mjs

4. Verás cómo se descargan los archivos a `vendor/` (unos 2 MB) y cómo
   `index.html` cambia solo para usar el motor local.
5. Sube el juego completo, incluida la carpeta `vendor/`, y reinicia el servicio.
6. Borra la caché del navegador en el celular.

## Qué descarga

- El motor principal: `vendor/build/three.module.js`.
- Los complementos que usa el juego: cargador de modelos GLB, reflejos,
  iluminación de interiores, post-proceso (brillo), compositor y utilidades.

## Comprobar que quedó

Abre `index.html` y busca `./vendor/build/three.module.js`. Si aparece, el motor
es local. Si sigue apareciendo `unpkg.com`, el paso 3 no se ejecutó.

## Si prefieres no usar Node

También sirve descargar a mano estos archivos y colocarlos en la misma ruta:

- https://unpkg.com/three@0.160.0/build/three.module.js  →  vendor/build/three.module.js
- https://unpkg.com/three@0.160.0/examples/jsm/  →  vendor/examples/jsm/
  (los 8 complementos que están en tools/fetch-engine.mjs, con sus dependencias)

Sin la carpeta `vendor/`, el juego sigue funcionando como antes: toma el motor
de internet y el service worker lo guarda para la próxima vez.
