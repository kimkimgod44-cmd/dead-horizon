# Dead Horizon — Proyecto Unity

Juego de apocalipsis zombie en Unity **6000.3.31f1**, creado desde cero con
identidad propia. La estructura de interfaces (barra superior con perfil y
monedas, raíl lateral de secciones, tarjeta de modo y botón grande de inicio)
sigue la organización habitual de los shooters móviles, **sin copiar logotipos,
personajes, nombres ni recursos de Free Fire / Garena** ni de ningún otro juego.

Todo el contenido se construye **por código**: no hay modelos, texturas,
prefabs ni archivos de audio. La escena `Main` solo contiene el objeto
`DeadHorizonBootstrap`.

## Cómo abrirlo y jugar

1. Abre la carpeta del proyecto con Unity Hub usando el editor **6000.3.31f1**
   (con el módulo **WebGL Build Support** si vas a compilar para web).
2. Abre `Assets/Scenes/Main.unity` y pulsa **Play**.
3. En el lobby: revisa misiones, tienda, amigos y perfil en el raíl izquierdo,
   elige dificultad en la tarjeta de modo y pulsa **INICIAR**.

### Controles

| Acción | Teclado / ratón | Táctil |
| --- | --- | --- |
| Moverse | WASD o flechas | Joystick inferior izquierdo |
| Apuntar | Ratón | Autoapuntado al zombi más cercano |
| Disparar | Clic mantenido | Botón DISPARAR mantenido |
| Recargar | R (automática al vaciar) | Botón RECARGAR |
| Esprintar | Shift | Empujar el joystick al máximo |
| Saltar | Espacio | — |
| Botiquín | H | Botón BOTIQUÍN |
| Pausa | Esc o P | Botón de pausa |

## Qué incluye esta versión inicial

- **Lobby completo**: perfil con nombre editable, nivel y rango; monedas;
  misiones con recompensa reclamable; tienda con mejoras permanentes
  (cargador, chaleco, daño) y botiquines; lista local de amigos; tarjeta del
  modo **Arena Zombie — Ciudad abandonada** con dificultad Normal/Difícil.
- **Partida por oleadas** en una ciudad abandonada procedural: edificios en
  ruinas, coches, barricadas, farolas, niebla y atardecer. Zombis normales y
  brutos que persiguen, atacan cuerpo a cuerpo y escalan en cada oleada.
- **Combate**: rifle con trazadora, fogonazo, dispersión, daño extra a la
  cabeza, recarga, HUD de salud/munición/oleada/puntos, marcador de impacto y
  destello de daño.
- **Pausa, reinicio, salir al lobby y pantalla de fin de partida** con
  estadísticas y monedas ganadas.
- **Guardado local** (`PlayerPrefs`): monedas, nivel, mejoras, misiones,
  amigos y récord persisten entre sesiones en el mismo dispositivo/navegador.
  La primera vez se entregan 500 monedas para probar la tienda.
- **Audio procedural**: disparos, impactos, gruñidos, recarga y recompensas
  generados por código, sin archivos.

## Compilar para WebGL

- Menú del editor: **Dead Horizon → Compilar WebGL**, o por línea de comandos:

  ```bash
  Unity -batchmode -quit \
    -projectPath /ruta/a/DeadHorizonUnity \
    -buildTarget WebGL \
    -executeMethod DeadHorizon.EditorTools.BuildWebGL.Build
  ```

- La salida queda en **`../unity-webgl-build`** (junto a la carpeta del
  proyecto). La compresión va desactivada a propósito para poder servir la
  carpeta con cualquier servidor estático sencillo, por ejemplo:

  ```bash
  cd ../unity-webgl-build && python3 -m http.server 8080
  # abrir http://localhost:8080
  ```

## Estructura

```
Assets/
  Scenes/Main.unity            Escena mínima (solo Bootstrap)
  Scripts/
    Bootstrap.cs               Arranque automático
    Core/GameManager.cs        Estados, oleadas, economía, cámara
    Core/SaveData.cs           Guardado local (PlayerPrefs)
    World/WorldBuilder.cs      Arena y personajes con primitivas
    Gameplay/PlayerController.cs
    Gameplay/Zombie.cs
    UI/UIFactory.cs            Construcción de interfaz por código
    UI/LobbyUI.cs              Lobby y paneles
    UI/MatchHUD.cs             HUD, joystick y pausa/fin
    Audio/AudioSynth.cs        Efectos generados por código
  Editor/BuildWebGL.cs         Menú y compilación WebGL
Packages/manifest.json         Solo uGUI y módulos integrados
ProjectSettings/               Versión 6000.3.31f1 y ajustes mínimos
```

## Limitaciones conocidas

- **Sin servidor ni multijugador**: no hay cuentas, salas ni sincronización;
  los amigos son una lista local y las monedas viven en el dispositivo.
- **Arte con primitivas**: personajes y ciudad son formas básicas con color;
  es la base jugable para sustituir por modelos y animaciones reales.
- **Un solo modo y un solo mapa** (Arena Zombie en Ciudad abandonada) y una
  sola arma; la tienda mejora esa arma y al personaje.
- **Entrada heredada** (Input Manager clásico) para que teclado, ratón y
  táctil funcionen igual en WebGL y móvil sin paquetes extra.
- **Pipeline de renderizado integrado** (sin URP): los materiales buscan el
  shader de URP si existe y, si no, usan el estándar.
- Los zombis usan evitación simple de obstáculos (sin NavMesh): pueden
  rozar esquinas en rutas muy cerradas.
- El rendimiento en teléfonos modestos no está medido todavía; hay sombras
  suaves y unos cientos de objetos, así que conviene probarlo en el
  dispositivo real antes de añadir más detalle.
