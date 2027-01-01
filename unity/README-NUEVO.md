# Dead Horizon NUEVO — Unity solo pruebas
Proyecto limpio desde cero (no copia código del Unity viejo borrado).
Versión: v268-nuevo. Principal v212 intacta, no tocar. Solo desplegar a dead-horizon-web-test rama web-prueba.

## Incluye (código)
- Intro biohazard completa, carga barra fina sin texto, splash Unity desactivado por vía legítima en BuildWeb.cs.
- Login HTML real (teclado móvil, autocomplete, contraseña borrada del DOM, sin InputField canvas → sin JS_MobileKeyboard_Show).
- Lobby moderno: personaje 3D colores reales, SOLITARIO, MULTIJUGADOR (diseño honesto), TIENDA/BANNERS 29 exactos con icono y scroll, PERFIL banner negro/rayas rojas/plaquita ID real, canción 1-16.
- Ciudad densa atardecer: edificios ventanas encendidas/oscuras, azoteas AC tuberías, neón con luz, autos detallados, farolas, charcos reflectantes, cajas/barriles/árboles, niebla, sombras suaves, PBR Standard con texturas procedurales y bump.
- Solitario jugable: CharacterController colisiones, joystick+mirar, saltar/correr energía, rifle detallado disparo raycast mira cabeza, recarga, barriles explosivos, oleadas zombies animados (brazos/piernas), corredores, ruido/sigilo, hambre/sed/infección/sangrado, botín comida/agua/munición/venda/llave/combustible, generador con combustible/apagón, barricada reparable que bloquea, crafteo simple venda (Q), lluvia, día/noche, linterna, HUD minimapa/versión/FPS, pausa/muerte/reintento.
- Economía/perfil solo API real; sin cuenta = sin saldo falso.
- Multijugador: NO falso. Diseño en MULTIJUGADOR.md hasta red segura.

## Compilar (tras reactivar licencia Personal gratis)
Unity 6000.3.31f1 -batchmode -nographics -projectPath DeadHorizonUnity -executeMethod BuildWeb.Build -quit
Salida: build/unity (index + Build/webgl-build.* con ?v=v268-nuevo anti-caché juntos).

## Bloqueos 2027-01-01
1. Licencia Unity perdida: "No valid Unity Editor license found" (evidence/licencia.txt). Reactivar gratis con Yumi listo para abrir enlace al momento (caduca en minutos).
2. Repo local dead-horizon falló chequeo de riesgo de ejecución: no compilar/ejecutar git ahí hasta sí fresco de Yumi pese al aviso. Por eso no se desplegó aún a web-prueba.
3. Sin build no hay verificación navegador/teléfono/FPS. No anunciar terminado.
