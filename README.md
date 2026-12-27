# DEAD HORIZON — Videojuego 3D completo (Fase 20: Radio de supervivencia & Proyecto APK Android)

Videojuego 3D de supervivencia zombi para navegador y Android, construido con Three.js,
WebGL, PBR, iluminación dinámica, audio procedural y controles táctiles/teclado.

## Cómo ejecutarlo

Los módulos ES y el importmap requieren un servidor local (no abras index.html con doble clic).

### Opción A — Python
```bash
cd dead_horizon
python -m http.server 8080
```
Abre http://localhost:8080

### Opción B — VS Code
Instala la extensión Live Server, clic derecho sobre `index.html` → Open with Live Server.

> Three.js se carga desde unpkg.com, por lo que la primera ejecución necesita conexión a Internet.

## Controles

| Acción | PC | Android |
|---|---|---|
| Mover | WASD / flechas | Joystick izquierdo |
| Cámara | Arrastrar con el ratón | Arrastrar en la mitad derecha |
| Correr | Shift | Botón RUN |
| Saltar | Espacio | Botón ↑ |
| Disparar | F | Botón 🔥 |
| Recargar | R | Botón R |
| Pausa | Escape | Botón II |

## Novedades de Fase 27: Sistema Biomecánico de Animaciones de Personajes

### Animaciones Ajustadas en `js/player.js`
- **Postura Táctica y Respiración (Idle)**:
  - El torso respira y se expande con ciclos suaves de oscilación.
  - El brazo derecho mantiene el arma encada y firme hacia adelante, mientras el brazo izquierdo actúa como apoyo táctico en el guardamanos.
- **Caminata Fluida (Walk)**:
  - Zancada natural con flexión biomecánica de piernas y rebote vertical moderado.
  - El arma permanece orientada al punto de mira sin oscilar como un péndulo rígido.
- **Carrera / Esprint (Run)**:
  - Inclinación aerodinámica hacia adelante del torso (`torso.rotation.x`).
  - Braceo rítmico atlético y zancadas amplias de alta cadencia.
- **Fase Aérea (Salto / Caída)**:
  - Flexión de piernas hacia atrás y brazos abiertos para mantener el equilibrio en el aire.
- **Retroceso de Disparo Dinámico (Recoil Kick)**:
  - Al disparar cualquier arma, los brazos absorben el retroceso con una sacudida hacia atrás y arriba de 0.24 rad, interpolando de forma suave a la posición inicial.

---

## Novedades de Fase 26: Modelos Anime Idénticos a Referencia y Zombis Realistas

### 1. Personajes Anime Fieles a las Hojas de Referencia (`js/characters.js`)
- **Ren (Luchador de Boxeo Anime)**:
  - Físico atlético en V con pectorales esculpidos y abdomen six-pack definido.
  - Vendas de boxeo blancas en ambos puños y muñecas.
  - Shorts rojos de combate con franjas laterales blancas y cordón en la cintura.
  - Cabello castaño oscuro con puntas alborotadas estilo shonen y calcetas deportivas negras altas.
- **Aoi (Estudiante Escolar Anime)**:
  - Complexión esbelta con camiseta amarilla ceñida y busto estilizado.
  - Falda escolar verde plisada con vuelo.
  - Cabello castaño largo con mechones frontales y melena que cae por la espalda.
  - Calcetas blancas hasta la rodilla y mocasines colegiales azules.

### 2. Zombis Realistas de Horror y Putrefacción
- **Texturas procedurales de carne descompuesta**: Piel necrosada con venas oscuras y manchas de sangre seca.
- **Detalle anatómico**: Caja torácica y heridas abiertas sangrantes en el pecho.
- **Rostro de infectado**: Mandíbula desarticulada abierta hacia abajo y ojos incandescentes de color rojo/naranja según el tipo de infectado.
- **Manos con garras ensangrentadas**: Extremidades superiores cadavéricas con zarpas oscuras.

---

## Novedades de Fase 25: Contador de Días, Extracción Aérea y Final "Sobreveviste" (Día 1000)

### 1. Contador de Días en el HUD (`day-badge`)
- Se implementó el conteo de días en tiempo real en la interfaz superior (`DÍA 1`, `DÍA 2`...).
- Cada ciclo completo de 24 horas del reloj ambiental avanza automáticamente el contador de supervivencia.

### 2. Evento Final: Avión de Rescate C-130 Hércules (Día 1000)
- Al alcanzar el **Día 1000** de supervivencia:
  - Se activa la secuencia de extracción militar en tiempo real (`triggerExtraction`).
  - Un avión de transporte pesado cuatrimotor C-130 con hélices giratorias funcionales desciende en picada sobre la avenida donde se encuentra el jugador.
  - La cámara cambia a plano cinematográfico para capturar el rescate aéreo mientras el avión asegura la extracción del superviviente y remonta el vuelo sobre la ciudad en llamas.

### 3. Pantalla de Victoria Definitiva
- Finalizada la cinemática de rescate, se despliega la pantalla de fin de juego con el título exacto:
  # **Sobreveviste**
- Detalla las estadísticas finales: infectados totales eliminados, días completados y opciones para volver al menú principal o reiniciar una nueva partida.

---

## Novedades de Fase 24: Cinemática de Prólogo y Correcciones de Zona Segura

### 1. Cinemática de Introducción Inmersiva (`startCinematic`)
- Al pulsar **INICIAR PARTIDA**, se activa una secuencia cinematográfica en tiempo real con barras de formato ancho (*letterbox*), banda sonora dramática y subtítulos narrativos:
  - **Acto 1 (Día 72)**: Toma aérea y paneo orbital sobre los rascacielos y la niebla de cuarentena.
  - **Acto 2 (Caída Militar)**: Vuelo rasante sobre la avenida principal y los vehículos abandonados.
  - **Acto 3 (El Superviviente)**: Descenso dinámico que enfoca al personaje preparado para el combate.
- **Botón de omisión**: Permite saltar la cinemática en cualquier momento con un toque en **SALTAR ⏭** o pulsando la barra espaciadora.

### 2. Zona de Desove y Bulevar Despejado (Sin edificios superpuestos)
- Se estableció un radio de seguridad de 26 metros alrededor del punto de inicio `(0, 16)` y del vehículo `Interceptor GT` `(5.5, 6)`.
- La cámara en tercera persona ya no queda atrapada ni cortada dentro de estructuras de hormigón al comenzar.

### 3. Enlace Directo de Audio para WebView / Android
- La radio se vincula a un elemento `<audio playsinline>` en el DOM, desbloqueando la reproducción de música en APKs locales y navegadores móviles.

---

## Novedades de Fase 23: Arsenal de +130 Armas Militares, Bases Tácticas, Relieve y Corrección de Radio

### 1. Corrección Completa del Reproductor de Radio
- Se reescribió `js/music-player.js` para emplear carga directa de URLs relativas compatibles con el almacenamiento interno de Android y WebView.
- Eliminación de bloqueos de orígenes cruzados (*CORS*). La música arranca de inmediato con un solo toque en ▶ o al seleccionar cualquiera de las 10 pistas de Cuco y La Santa Grifa.

### 2. Arsenal Militar Táctico (+130 Armas de Fuego)
El archivo `js/config.js` y el sistema de armamento incorporan ahora **132 armas** con estadísticas balísticas completas:
- **Pistolas y Revólveres (25)**: M1911, Glock 17, Glock 19X, Beretta 92FS, SIG P226, Colt Python .357, Desert Eagle .50 AE, FN Five-seveN, Taurus Raging Bull .44, etc.
- **Subfusiles SMG (22)**: MP5A3, MP7A1, P90, KRISS Vector .45, UMP-45, MAC-10, Uzi, CZ Scorpion Evo 3, SIG MPX, PPSh-41, Thompson M1A1, etc.
- **Fusiles de Asalto y Carabinas (28)**: AR-15, M4A1, AK-47, AK-74M, AK-12, FN SCAR-L, FN SCAR-H 7.62, HK416, Steyr AUG, Tavor TAR-21, G36C, FAMAS, AS Val, M16A4, HK G3A3, FN FAL, M14, etc.
- **Escopetas de Combate (20)**: M870, Mossberg 590, Benelli M4, SPAS-12, Saiga-12, AA-12 Automática, Winchester 1897, Kel-Tec KSG, DP-12, Origin-12, Striker 12, etc.
- **Rifles de Francotirador y DMR (22)**: Barrett M82A1 .50 BMG, AWM .338 Lapua, CheyTac M200 Intervention, Remington 700, M40A5, SVD Dragunov, SR-25, VSS Vintorez, Mk 14 EBR, M110, PSG1, Mosin-Nagant, etc.
- **Ametralladoras Ligeras y Pesadas LMG (15)**: M249 SAW, M240B, PKM, RPK-74, MG42, MG3, M60E4, Negev NG7, Ultimax 100, FN Minimi, Pecheneg, Minigun M134 Micro, etc.

### 3. Relieve Realista, Geografía y Bases Militares
- **Bases Militares completas (Entorno 21 de CLONE XIT)**: Generación de barracones blindados de campaña con techos semicirculares, sacos de arena defensivos, muros perimetrales y torres de vigilancia con focos de búsqueda.
- **Relieve no plano**: Montículos y colinas de tierra y roca distribuidos en los sectores abiertos para romper la monotonía del horizonte.
- **Edificios colapsados**: Bloques de hormigón partidos con grandes losas caídas en ángulo y escombros.
- **Baches y socavones de asfalto**: Fisuras y grietas con colisiones físicas añadidas a las avenidas.

---

## Novedades de Fase 22: Servidor Multijugador Cooperativo y Funciones Globales

### Arquitectura de Red Global (GitHub + Render + Neon + Gmail)
1. **GitHub**: Control de versiones y despliegue automático continuo (CI/CD) conectado a Render.
2. **Render**: Hospeda el servidor en tiempo real `server.js` (Express + WebSockets `ws`).
3. **Neon PostgreSQL**: Base de datos Serverless que almacena:
   - Cuentas de jugadores autenticados (`users`).
   - Ranking mundial en tiempo real (`global_leaderboard`) ordenado por bajas de infectados y oleadas.
   - Registro de clanes y supervivientes (`global_clans`).
   - Guardado sincronizado en la nube (`cloud_saves`).
4. **Gmail (Nodemailer SMTP)**: Despacha correos de bienvenida, alertas de seguridad y confirmación de credenciales.

### Multijugador Cooperativo en Tiempo Real (`js/multiplayer-client.js`)
- Conexión por WebSockets a 20 ticks por segundo (`wss://`).
- Sincronización de posición `(x, y, z)`, rotación `yaw`, vida y acciones entre supervivientes.
- Los otros jugadores aparecen con su avatar 3D y una etiqueta flotante con su nombre sobre la cabeza.
- Soporte para eventos globales de disparos e impactos.

---

## Novedades de Fase 21: Inicio de sesión forzado y Arquitectura Cloud (Render + Neon + Gmail + GitHub)

### 1. Sistema de Inicio de Sesión Obligatorio (`modal-auth`)
- **Bloqueo de acceso**: Al abrir el juego, se presenta de forma forzada la pantalla de autenticación táctica antes de permitir el acceso al menú principal o iniciar partida.
- **Métodos disponibles**:
  - **Registro / Login con Gmail**: El usuario ingresa su correo electrónico y contraseña. Al registrarse, el backend de Node.js despacha un correo de confirmación de supervivencia mediante **Nodemailer / Gmail SMTP**.
  - **Conexión directa con GitHub**: Botón de inicio de sesión con cuenta de GitHub.
- **Sincronización con Neon PostgreSQL**: Las cuentas y ranuras de guardado en la nube se almacenan en tablas relacionales (`users` y `cloud_saves`) en **Neon Serverless PostgreSQL**.
- **Persistencia y modo Offline**: El cliente guarda la sesión en `localStorage`. Si el servidor en Render está en reposo o el dispositivo no tiene señal, el sistema permite continuar de forma segura guardando las credenciales localmente.

### 2. Backend listo para despliegue en Render (`server/`)
- Ubicado en la carpeta `dead_horizon/server/`:
  - `server.js`: API REST con Express, JWT, bcryptjs, conexión SSL a Neon (`pg`), Nodemailer para Gmail y GitHub OAuth handler.
  - `package.json` y `.env.example`: Preparado para desplegar en [Render.com](https://render.com) en menos de 2 minutos (Web Service Node).

### 3. Físicas y Modelos 3D mejorados
- **Nuevos Personajes Anime 3D**:
  - **Ren (Luchador)**: Modelo atlético masculino con vendas de boxeo blancas en los puños y shorts deportivos rojos.
  - **Aoi (Estudiante)**: Modelo femenino anime con cabello castaño largo, camiseta amarilla, falda plisada verde y calcetas altas.
- **Colisiones activas**: Todos los coches abandonados, farolas y estructuras cuentan ahora con cajas de colisión (`Box3`) registradas en el motor físico.
- **Corrección visual de Modales**: Se aisló el reproductor de radio para que sus controles (`⏮ Anterior`, `Siguiente ⏭`) no se superpongan en el HUD de juego.

---

## Novedades de Fase 20:

### 3. Generador de paquete XAPK (`build_xapk.bat` / `build_xapk.sh`)
- Se incluyó la estructura estándar para paquetes **XAPK** (utilizados por APKPure, XAPK Installer y ZArchiver):
  - `manifest.json` con metadatos del paquete (`com.deadhorizon.game`), versión y permisos requeridos.
  - APK base (`com.deadhorizon.game.apk`).
  - Icono de aplicación en alta resolución (`icon.png`).
- Scripts directos:
  - En Windows: ejecuta `build_xapk.bat`
  - En Linux/macOS: ejecuta `./build_xapk.sh`
  - Genera automáticamente el archivo listo `DeadHorizon.xapk`.

---

 Radio del superviviente y Proyecto APK Android

### 1. Reproductor de radio integrado (Walkman del refugio)
- **10 pistas completas añadidas al juego en formato MP3 optimizado**:
  1. La Santa Grifa — De Nube en Nube
  2. Cuco — Amor de Siempre
  3. La Santa Grifa — Aún Te Pienso
  4. Cuco — Piel Canela
  5. La Santa Grifa — Niña Elegante
  6. La Santa Grifa — Regresen El Tiempo
  7. La Santa Grifa — Monalisa
  8. La Santa Grifa — Déjate Querer
  9. Cuco — Lover Is a Day
  10. Cuco — Lo Que Siento
- **Interfaz HUD con botón de radio (📻)**: Abre el reproductor táctico mientras sobrevives.
- **Controles**: Reproducir / pausar, anterior, siguiente, control de volumen independiente y selector de lista de canciones.
- **Sincronización Web Audio**: No interfiere con los efectos de disparos, pasos ni gruñidos de infectados.

### 2. Estructura completa para compilar APK Android
- **Proyecto Android nativo listo (`android/`)**:
  - `AndroidManifest.xml` configurado con pantalla completa inmersiva horizontal (`sensorLandscape`), aceleración por hardware y permisos.
  - `MainActivity.java` extendiendo `BridgeActivity` de Capacitor con bandera `FLAG_KEEP_SCREEN_ON` para evitar que la pantalla se apague durante el juego.
  - Scripts de construcción Gradle: `build.gradle`, `app/build.gradle`, `settings.gradle`, `gradle.properties` y `gradle-wrapper.properties`.
  - Recursos de interfaz Android (`strings.xml`, `styles.xml`, `file_paths.xml`, icono de lanzador).
- **Herramientas y scripts automatizados**:
  - `build_apk.sh`: Script para Linux/macOS.
  - `build_apk.bat`: Script para Windows.
  - `scripts/prepare-web.js`: Prepara y copia todos los recursos web a `www/`.
  - `capacitor.config.json` y `package.json` listos para Capacitor 5+.

---

## Novedades de animaciones de alerta

- Animación de reposo con respiración, balanceo y cabeza girando lentamente.
- Alerta con brazos recogidos y cabeza barriendo el entorno.
- Investigación con brazos extendidos y paso decidido.
- Búsqueda con cabeza girando ampliamente y pasos cortos.
- Persecución con zancada rápida y brazos extendidos.
- Ataque con embestida y golpe de brazo animado.
- Regreso con cojera y brazo caído.
- Balanceo vertical distinto para cada estado.
- Iconos de alerta con rebote y pulso.
- Las animaciones se interpolan para evitar cambios bruscos.
- La pérdida de brazos o piernas sigue afectando la animación.

## Novedades de estados de alerta

- Máquina de estados con inactivo, alerta, investigación, búsqueda, persecución, ataque y regreso.
- Medidor de atención que sube con el ruido y baja con el tiempo.
- Memoria distinta para cada tipo de infectado.
- Búsqueda alrededor de la última posición conocida con cuatro puntos de rastreo.
- Detección visual direccional, no solo por distancia.
- Iconos sobre los infectados: `!` amarillo para alerta, `?` naranja para búsqueda y `!` rojo para persecución.
- Emisión de ruido por disparos, cuerpo a cuerpo, pasos, carrera, vehículos y construcción.
- Los disparos atraen infectados aunque no impacten.
- Audición modificada por tipo: corredores y chilladores son más sensibles; los brutos ignoran ruidos pequeños.
- Al perder de vista al jugador, buscan durante varios segundos antes de volver a su zona.

## Novedades de brillo y gamma

- Control de brillo de 60 % a 160 %.
- Control de gamma de 0.70 a 1.50.
- Corrección gamma real mediante una función `feComponentTransfer` aplicada al canvas 3D.
- El brillo y la gamma no alteran la interfaz HTML, que permanece legible.
- Botón para restablecer ambos valores a 1.00.
- Los ajustes se conservan en localStorage.
- La corrección se aplica también al escenario visible detrás de los menús.

## Novedades de resolución y presets gráficos

- Tres presets con resolución interna distinta: baja, media y alta.
- Baja: escala del 68 %, hasta 950 000 píxeles y sin sombras.
- Media: escala del 85 %, hasta 1,7 millones de píxeles y sombras de 1024 px.
- Alta: escala del 100 %, hasta 3,8 millones de píxeles y sombras de 2048 px.
- Límite de píxeles para evitar resoluciones inmanejables en pantallas 4K.
- Distancia de dibujo adaptada a cada preset.
- La interfaz permanece nítida porque el canvas 3D se escala sin afectar al HTML.
- Información en vivo de resolución interna, porcentaje de escala y sombras.
- La calidad elegida se guarda en localStorage y se aplica al volver a abrir el juego.

## Novedades de sonido y música de combate

- Música procedural generada con Web Audio, sin archivos externos.
- Capa ambiental de exploración con drones graves y modulación lenta.
- Capa de tensión que aparece al detectar infectados cercanos.
- Percusión, bajo y stabs de cuerdas durante el combate.
- La intensidad aumenta con la proximidad enemiga, las hordas y la salud baja.
- Tema de combate activo durante las oleadas.
- Volumen de música independiente del volumen general.
- Latido cardíaco cuando la salud baja del 35 %.
- Sonidos nuevos para disparo en vacío, impacto, muerte infectada, desmembramiento, daño recibido, curación, construcción, cambio de arma, interfaz y cuerno de horda.
- El audio se inicia tras la primera interacción para respetar las políticas de reproducción de los navegadores.

## Novedades del inventario visual y arrastrable

- Arrastre de objetos entre las 24 casillas de la mochila.
- Intercambio de posición entre objetos distintos.
- Fusión automática de pilas del mismo objeto hasta su límite.
- División de una pila manteniendo Shift mientras se arrastra.
- Arrastre de equipo desde la mochila a la ranura correspondiente.
- Arrastre de equipo puesto hacia la mochila para desequiparlo.
- Arrastre de modificaciones desde el arsenal hacia la ranura compatible del arma.
- Filtros por material, consumibles, munición, equipo y modificaciones.
- Botón de ordenación que consolida pilas y agrupa por tipo y nombre.
- Vista previa flotante durante el arrastre.
- Resaltado verde de casillas y ranuras válidas.
- Compatible con ratón y pantalla táctil mediante eventos pointer.
- Tooltips con nombre, cantidad, descripción y controles.
- La posición de los objetos se conserva en las partidas guardadas.

## Novedades de crafteo avanzado

- Doce recetas divididas en tres niveles.
- Tres estaciones: campo, fogata y mesa de trabajo.
- Las mesas de trabajo están en los tres refugios; las fogatas también se pueden construir.
- Progresión de fabricación con XP y niveles.
- Los planos nivel 2 requieren nivel 3; los planos nivel 3 requieren nivel 5.
- Cola de hasta tres trabajos con fabricación secuencial.
- Calidad común, refinada (+1 unidad) o maestra (+2 unidades).
- La calidad maestra también concede XP adicional.
- El tiempo de fabricación se reduce hasta un 45 % con el nivel.
- Desmontaje de vendajes, kits médicos, comida y munición para recuperar componentes.
- El nivel, la XP, las estaciones y la cola se integran con la interfaz existente.
- Nivel y XP de fabricación se guardan en IndexedDB.

## Novedades de misiones, refugios y construcción

- Tres refugios con valla, tiendas, mástil, fogata y zona segura: Alpha, Bravo y Charlie.
- Regeneración pasiva de salud dentro de un refugio.
- Cadena de cinco misiones con recompensas: llegar, eliminar, recolectar, construir y resistir una horda.
- Seguimiento de misión en el HUD y diario de misiones con la tecla J.
- Construcción en modo B: barricada, muro reforzado, fogata y torreta automática.
- Vista previa verde o roja antes de colocar cada pieza.
- Coste real en materiales, colisiones y salud de estructuras.
- Los infectados dañan y pueden destruir las defensas.
- La torreta dispara automáticamente a enemigos a 20 metros.
- Los refugios y las estructuras se muestran en el mapa.
- Misiones, refugios descubiertos y estructuras construidas se guardan en la base de datos.

Controles de construcción: B activa/desactiva el modo, R rota, F coloca y Escape sale.

## Novedades de infectados y hordas

- Cinco tipos de infectado con estadísticas y comportamientos propios.
- Caminante: equilibrio entre resistencia y velocidad.
- Corredor: rápido, acelera al acercarse y tiene poca salud.
- Bruto: mucha salud, daño alto y resistencia al aturdimiento.
- Escupidor: proyectiles de ácido con daño a distancia.
- Chillador: al morir atrae una horda adicional.
- Hordas automáticas cada tres minutos, con oleadas crecientes.
- Aviso de próxima horda y contador en el HUD.
- Indicador de horda activa con infectados pendientes.
- La horda aparece alrededor de la posición actual del jugador, incluso si va en vehículo.
- El estado de la horda se conserva en las partidas guardadas.

## Instalación en Android

### Opción A — PWA instalable (sin APK)

El proyecto incluye manifest, iconos, service worker y botón «INSTALAR APP».

1. Sirve el juego por HTTPS o desde `localhost`.
2. Abre la URL en Chrome para Android.
3. Toca el botón INSTALAR APP o el menú de Chrome → «Añadir a pantalla de inicio».
4. La aplicación se abre a pantalla completa y funciona sin conexión después de la primera carga.

El service worker guarda el shell del juego y los recursos externos de Three.js en caché.

### Opción B — APK con Capacitor

Requisitos:

- Node.js 20 o superior.
- JDK 21.
- Android Studio con Android SDK 35.
- Variable `ANDROID_HOME` configurada.

En Linux/macOS:
```bash
chmod +x build_apk.sh
./build_apk.sh
```

En Windows:
```bat
build_apk.bat
```

También se puede hacer manualmente:
```bash
npm install
npm run prepare-web
npx cap add android
npx cap sync android
cd android
./gradlew assembleDebug
```

APK resultante:
```
android/app/build/outputs/apk/debug/app-debug.apk
```

Para una versión de producción hay que firmar el APK con un keystore propio.
El APK se compila en la máquina del desarrollador; este entorno no dispone de JDK ni Android SDK.

## Novedades de guardado y base de datos

- Base de datos IndexedDB llamada `deadHorizonDB`.
- Almacén de objetos `saves` con índice por fecha de actualización.
- Una ranura de autoguardado cada 90 segundos y tres ranuras manuales.
- Guardado de posición, salud, resistencia, personaje, cámara y tiempo jugado.
- Guardado de inventario, equipo, armas, munición y modificaciones instaladas.
- Guardado de vehículos: posición, orientación, combustible e integridad.
- Guardado del clima, hora del mundo, eliminaciones, distancia y cofres abiertos.
- Pantalla de partidas con fecha, zona, tiempo jugado y eliminaciones.
- Carga, sobrescritura y eliminación de ranuras.
- Confirmación antes de reemplazar o eliminar una partida.
- Respaldo automático a `localStorage` si IndexedDB no está disponible.

## Novedades de ciclo día/noche y clima dinámico

- Ciclo completo de 24 horas en 420 segundos reales.
- Posición, color e intensidad del sol y la luna actualizadas en tiempo real.
- Amanecer, atardecer, noche y luz lunar con transiciones suaves.
- Cielo, niebla y luz ambiental sincronizados con la hora.
- Estrellas visibles durante la noche y ocultas por las nubes.
- Cinco estados climáticos: despejado, nublado, lluvia, tormenta y niebla densa.
- Transiciones automáticas cada 55–110 segundos.
- Lluvia 3D de 2.200 partículas que sigue al jugador.
- Viento que desplaza la lluvia y modula la densidad de niebla.
- Relámpagos, destellos de pantalla y truenos procedurales.
- Reloj y estado del clima visibles en el HUD.
- La iluminación y las sombras siguen al jugador por todo el mapa.

## Novedades de vehículos y mapa abierto

- Seis vehículos conducibles distribuidos por el mundo: deportivo, pickup, sedán,
  ambulancia, furgoneta y patrulla.
- Modelos 3D con carrocería PBR, cristales, faros, pilotos, llantas y ruedas animadas.
- Entrada y salida con E o el botón táctil.
- Física arcade de aceleración, frenado, reversa, dirección, inercia y freno de mano.
- Colisiones contra edificios con daño proporcional al impacto.
- Combustible consumible, integridad del vehículo y velocidad en km/h.
- Bidones de combustible recuperables del botín.
- Sonido de motor 3D con tono y volumen ligados a la velocidad.
- Cámara persecutoria que sigue al vehículo.
- Mapa abierto a pantalla completa con carreteras, zonas, vehículos, cofres y jugador.
- Distancia recorrida y coordenadas actuales.

## Novedades de equipamiento visual y modificaciones de armas

- Cuatro piezas de equipo: casco, chaleco, mochila y botas.
- Visuales 3D reales sobre el personaje al equipar cada pieza.
- Estadísticas de equipo: reducción de daño, límite de carga, velocidad y resistencia.
- Chaleco táctico con 16 % de reducción de daño y casco con 8 %.
- Mochila de expedición que añade 10 kg al límite de la mochila.
- Botas reforzadas que mejoran la velocidad y reducen el consumo al correr.
- Tres armas con cuatro ranuras de modificación: óptica, cargador, bocacha y empuñadura.
- Seis modificaciones: punto rojo, óptica 4×, cargador extendido, silenciador,
  empuñadura frontal y cañón pesado.
- Cambios reales en daño, dispersión, retroceso, cadencia, cargador y recarga.
- Accesorios 3D visibles sobre el arma equipada.
- Persistencia independiente del equipo y de las modificaciones instaladas.
- Nueva pestaña ARSENAL dentro del inventario.

## Novedades de la Fase 5: inventario y crafteo

- Mochila de 24 espacios con límite real de 35 kg.
- 13 tipos de objeto: materiales, consumibles y munición.
- Objetos apilables con peso, rareza visual, descripción y acciones.
- Uso de vendajes, kit médico, comida y agua desde la mochila.
- Transferencia de munición 9 mm, 5.56 y 12 G a la reserva de cada arma.
- Cofres de suministros 3D distribuidos por los sectores, con anillo luminoso.
- Interacción con cofres mediante E o el botón táctil.
- Tablas de botín industrial, médico, militar y residencial.
- Seis recetas de crafteo con requisitos, tiempo de fabricación y barra de progreso.
- Guardado automático del inventario y de los cofres abiertos en `localStorage`.
- Pantalla de inventario accesible desde el menú, el HUD o la tecla I.

## Novedades de audio 3D y daño avanzado

- Audio posicional con `THREE.AudioListener` y `THREE.PositionalAudio`.
- Gruñidos 3D emitidos desde cada zombi, con distancia, atenuación y paneo.
- Disparos, impactos y pasos reproducidos en coordenadas del mundo.
- Buffers de audio generados proceduralmente para pistola, rifle, escopeta, impactos y pasos.
- Zonas de impacto: cabeza ×2.1–2.2, torso ×1.0, brazos ×0.62 y piernas ×0.55.
- Sangrado del rifle: 3.2 HP/s durante 3.4 segundos.
- Aturdimiento y retroceso según el arma; la escopeta aplica 0.62 s.
- Desmembramiento de brazos y piernas con reducción de velocidad.
- Decapitación visual en muertes por disparo a la cabeza.
- Partículas de sangre y números de daño flotantes, incluidos críticos.
- Indicador direccional del origen del daño.
- Pulso rojo de salud baja y sacudida de cámara al recibir golpes.

## Novedades de la Fase 3

- Personaje GLB real con esqueleto de nodos y tres animaciones: Idle, Walk y Run.
- `AnimationMixer` con transiciones suaves entre animaciones.
- Armas GLB originales: pistola M1911, fusil AR-15 y escopeta M870.
- Sistema de combate hitscan con dispersión, cadencia, retroceso y daño por perdigón.
- Disparos a la cabeza con multiplicador de daño.
- Recarga con temporizador, reserva de munición y cambio de arma con teclas 1, 2 y 3.
- Trazadoras, fogonazo y marcador de impacto.
- HUD de arma con nombre, clase, cargador y munición de reserva.
- Proyecto Capacitor preparado para generar el APK de Android.

## Archivos GLB incluidos

| Archivo | Contenido |
|---|---|
| `assets/models/survivor.glb` | Personaje articulado con clips Idle, Walk y Run |
| `assets/models/pistol.glb` | Pistola M1911 |
| `assets/models/rifle.glb` | Fusil AR-15 |
| `assets/models/shotgun.glb` | Escopeta M870 |

## Novedades de la Fase 2

- Mundo expandido a 1.920 × 1.920 unidades (144 sectores de 160 × 160).
- Streaming por sectores: carga y descarga progresiva según la posición del jugador.
- Radio de visión de 5 × 5 sectores con cola de carga priorizada por distancia.
- LOD real en edificios: geometría detallada cerca y caja simplificada a distancia.
- Instancing para árboles y escombros, reduciendo draw calls.
- Tres biomas procedurales deterministas: centro urbano, distrito industrial y bosque periférico.
- Fábricas con chimeneas, suburbios, árboles, vehículos y farolas distribuidas por sector.
- Colisiones añadidas y eliminadas dinámicamente junto con cada sector.
- Minimapa táctico con carreteras, sectores cargados, jugador e infectados cercanos.
- Indicador de zona dinámico en el HUD.
- Montañas de horizonte, niebla ajustada y mayor área de terreno.

## Qué incluye esta fase

- Menú principal cinematográfico con cámara orbital sobre la ciudad 3D.
- Selector de tres operadores con paletas y descripciones propias.
- Configuración de calidad, sensibilidad, volumen y sombras.
- Pantalla de carga y transición al juego.
- Mundo abierto reducido de 320 × 320 unidades (equivalente de prototipo).
- 24 edificios con texturas procedurales, calles, farolas, árboles, autos abandonados,
  escombros instanciados y partículas ambientales.
- Superviviente 3D procedural con animación de caminar/correr/saltar.
- Cámara en tercera persona con órbita y colisiones.
- 16 zombis con IA de reposo, persecución, ataque y muerte.
- Disparo hitscan, munición, recarga, salud, resistencia y HUD.
- Audio generado con Web Audio API: viento, pasos, disparos, recarga y gruñidos.
- Controles táctiles para Android y teclado/ratón para PC.

## Estructura

```
dead_horizon/
├── index.html
├── css/
│   └── style.css
└── js/
    ├── config.js      Constantes y definición de personajes
    ├── audio.js       Sistema de audio procedural
    ├── characters.js  Modelos procedurales de superviviente y zombi
    ├── input.js       Teclado, ratón, joystick y botones táctiles
    ├── world.js       Ciudad, iluminación, props y colisiones
    ├── player.js      Movimiento, cámara lógica, salud y munición
    ├── zombie.js      IA, zonas de impacto y daño avanzado
    ├── weapons.js     Armas GLB, munición y recarga
    ├── spatial-audio.js Audio 3D posicional procedural
    ├── effects.js     Sangre, daño flotante y partículas
    ├── items.js       Catálogo de objetos y estadísticas
    ├── inventory.js   Mochila, peso, pilas y persistencia
    ├── crafting.js    Recetas y validación de materiales
    ├── inventory-ui.js Interfaz de mochila y crafteo
    ├── loot.js        Cofres 3D, tablas de botín e interacción
    ├── equipment.js   Equipo, estadísticas y persistencia
    ├── vehicles.js     Vehículos, física, daño, combustible y audio
    ├── environment.js  Ciclo día/noche, clima, lluvia y relámpagos
    ├── missions.js     Cadena de misiones y recompensas
    ├── bases.js       Refugios, construcción y torretas
    ├── database.js     Base de datos IndexedDB y respaldo local
    ├── save-system.js  Serialización, carga y autoguardado
    ├── save-ui.js      Interfaz de ranuras de guardado
    └── main.js        Bucle principal, UI y estados del juego
```

## Estado real del proyecto

Dead Horizon es una aplicación web 3D en evolución, publicada como sitio estático y conectada a una API Node/Express con PostgreSQL/Neon. La base actual incluye:

- Ciudad por sectores, clima, niebla, escombros, props y colisiones.
- Zombis con IA y modelos GLB; población y partículas limitadas por calidad.
- Vehículos, garaje, inventario, equipo, armas, misiones y guardado local.
- Inicio de sesión, perfiles, amistades, salas multijugador y sincronización en la nube.
- Interfaz móvil, controles táctiles y editor de HUD.

No se deben considerar aceptados los objetivos de rendimiento, estabilidad de red o compatibilidad hasta completar las pruebas manuales en dispositivos reales. En particular, **30 FPS estables en Android de gama media aún requieren medición**.

## Compilar el APK

El APK no puede generarse dentro de este entorno porque no dispone de Java ni del Android SDK.
El proyecto ya incluye `package.json`, `capacitor.config.json` y el empaquetado web.

Requisitos: Node.js, JDK 21 y Android Studio con Android SDK 35.

```bash
cd dead_horizon
npm install
npm run android:add
npm run android:apk
```

El APK de depuración queda en:

```
android/app/build/outputs/apk/debug/app-debug.apk
```

Para una compilación de producción se debe firmar el APK con un keystore propio.
La versión web carga Three.js desde CDN; para un APK completamente offline hay que
copiar `three.module.js` y `GLTFLoader.js` dentro de `js/vendor/` y actualizar el importmap.

## Nota sobre el streaming

Los sectores se generan de forma determinista: la misma coordenada produce siempre el mismo contenido.
Al alejarse, los sectores fuera del radio se descargan de la escena y sus colisiones se retiran.
Las geometrías y materiales compartidos permanecen en caché para evitar regeneraciones costosas.

## Rendimiento y diagnóstico en Android

- Presets: Automático recomendado, Bajo, Suave, Medio, Estándar, Alto y Máximo.
- Los presets ajustan resolución, sombras, distancia, reflejos, niebla, límite de zombis y presupuesto de partículas.
- La opción Automático recomienda Bajo/Medio/Alto según memoria, núcleos y tipo de dispositivo.
- Al poner la pestaña en segundo plano se detiene el bucle de render y se suspende el audio.
- El contador FPS/MEM está oculto por defecto; actívalo en Ajustes → Diagnóstico FPS/MEM o con **F9**.
- Los contornos de colisión se activan en Ajustes → Depuración de colisiones o con **F8**. Este modo puede reducir los FPS.
- El editor de HUD permite mover y escalar joystick, botones táctiles y paneles, incluido el panel del vehículo.

## Sprint de estabilidad — 25/26 de diciembre de 2026

### Cambios publicados

- El arranque del juego espera correctamente a DOMContentLoaded o inicia de inmediato si el DOM ya está listo.
- La salida al menú limpia el HUD y los controles del vehículo.
- El panel del vehículo tiene un botón **BAJAR** y busca una posición libre al salir.
- La dirección del vehículo limita la guiñada a baja velocidad y suaviza la respuesta; la suspensión visual añade cabeceo y balanceo.
- Las amistades se consultan en el servidor; amigos aceptados, solicitudes enviadas y recibidas se muestran por separado.
- Los IDs provisionales CX-0000-XXXX se filtran de las relaciones visibles.
- Los guardados se escriben primero localmente, reintentan sincronización y resuelven conflictos por progreso y fecha.
- El panel OBJETIVO ACTUAL muestra texto, recompensa y distancia al Refugio Alpha en misiones de llegada.
- El navegador de salas muestra modo, dificultad, mapa, anfitrión, jugadores y RTT al servidor; no es un ping individual por sala.
- Los modelos GLB actuales tienen cinco variantes ligeras de color/tamaño para reducir la repetición visual.
- Los diagnósticos anónimos son opcionales y están desactivados por defecto.

### Pruebas manuales pendientes

1. Abrir la web, pulsar **JUGAR** y comprobar que el juego inicia sin quedarse en screen-boot.
2. Entrar/salir de cada vehículo en garaje y fuera, detenido y en movimiento, y con el vehículo dañado.
3. Abrir Amigos con dos cuentas distintas en el mismo navegador; confirmar que no se mezclan amigos, solicitudes ni IDs provisionales.
4. Revisar HUD en vertical y horizontal; salir de la partida y comprobar que no quedan controles flotantes.
5. Usar F8 para recorrer los lugares que antes bloqueaban el paso y revisar objetos sin colisión.
6. Probar una partida sin conexión, cerrar el navegador, volver a conectarse y confirmar que el progreso local se sincroniza sin sobrescribir una versión más avanzada.
7. Entrar, salir y reconectar a una sala multijugador.
8. Medir FPS durante varios minutos en Android con presets Bajo y Medio.

### Publicación

- Frontend: https://dead-horizon-web.onrender.com
- Backend: https://zombi-servidor.onrender.com
- Health check: https://zombi-servidor.onrender.com/api/health

Los merges a main despliegan automáticamente en Render. **No se requiere migración de Neon para este sprint.**

## Limitaciones conocidas del sprint

- Las rocas de las colinas y los conos de tráfico ahora tienen cajas de colisión simplificadas ajustadas a su tamaño y orientación. La auditoría final de colisiones todavía necesita recorrer el mapa con Depuración de colisiones activada; las cajas que se vean demasiado grandes deben ajustarse objeto por objeto tras esa revisión.
- El tutorial actual se puede omitir y repetir y explica movimiento, apuntado, disparo y recogida; la oleada práctica breve controlada todavía está pendiente.
- El repositorio tiene dos modelos GLB base de zombi. Las cinco variantes actuales cambian paleta y escala; incorporar modelos nuevos de mayor detalle queda pendiente de revisar assets y memoria.
- Hay tres misiones diarias y un desafío semanal. La maestría por familia todavía no se activa: primero debe existir una validación de resultados de partida suficientemente autoritativa para no confiar en contadores enviados por el cliente.
- El ping mostrado en el navegador de salas es el RTT cliente-servidor. No mide la conexión entre cada pareja de jugadores.
- El objetivo de 30 FPS sostenidos en Android de gama media, la reconexión cooperativa y el comportamiento de los HUD en todos los tamaños requieren prueba manual.


## Verificación automatizada del sprint

Desde la raíz del repositorio, con Node.js 22 instalado:

```bash
npm install
npm test
```

El comando ejecuta las pruebas automatizadas descubiertas por Node en `tests/` (incluida la prueba de guiñada de vehículos). Esto no sustituye las comprobaciones manuales de conducción, HUD, multijugador, guardado ni medición de FPS en Android. Esas comprobaciones deben completarse sobre la versión desplegada antes de marcar el sprint como aceptado.
