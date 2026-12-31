// Dead Horizon - Iconos PRO 2026 (Perplexity, paso 2): un icono por funcion.
// Guarda de rendimiento v62.195: el original observaba characterData y escaneaba
// TODOS los botones en cada cambio del HUD (lag) y ocultaba los <i> de las tarjetas
// de personaje (cuerpos invisibles). Aqui solo se procesan botones nuevos, con
// freno de 250 ms, y nunca login/carga/personajes/banners.
(function(){
var S='stroke="#4a2a06" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"';
var G='fill="url(#g)"', D='fill="url(#d)"', R='fill="url(#r)"', W='fill="#fff8d8" fill-opacity=".75"';
var DEFS='<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0a8"/><stop offset=".5" stop-color="#ffc83a"/><stop offset="1" stop-color="#c47a10"/></linearGradient><linearGradient id="d" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a5a24"/><stop offset="1" stop-color="#3d2308"/></linearGradient><linearGradient id="r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff7a5a"/><stop offset="1" stop-color="#b3200f"/></linearGradient></defs>';
var P={
jugar:'<path d="M20 11 54 32 20 53Z" '+G+' '+S+'/><path d="M24 17 40 27 24 28Z" '+W+'/>',
modos:'<rect x="9" y="9" width="21" height="21" rx="5" '+G+' '+S+'/><rect x="34" y="9" width="21" height="21" rx="5" '+D+' '+S+'/><rect x="9" y="34" width="21" height="21" rx="5" '+D+' '+S+'/><rect x="34" y="34" width="21" height="21" rx="5" '+G+' '+S+'/>',
pantalla:'<path d="M12 24V12h12M40 12h12v12M52 40v12H40M24 52H12V40" fill="none" stroke="#ffc83a" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 24V12h12M40 12h12v12M52 40v12H40M24 52H12V40" fill="none" stroke="#4a2a06" stroke-width="2" stroke-linecap="round"/>',
personaje:'<circle cx="32" cy="20" r="12" '+G+' '+S+'/><path d="M10 57c2-14 11-21 22-21s20 7 22 21Z" '+D+' '+S+'/><path d="M27 15a7 7 0 0 1 8-3" stroke="#fff" stroke-opacity=".7" stroke-width="3" fill="none" stroke-linecap="round"/>',
inventario:'<path d="M20 22c0-9 24-9 24 0" fill="none" stroke="#ffc83a" stroke-width="6" stroke-linecap="round"/><rect x="12" y="20" width="40" height="36" rx="9" '+D+' '+S+'/><rect x="21" y="35" width="22" height="14" rx="4" '+G+' '+S+'/><path d="M32 35v14" stroke="#4a2a06" stroke-width="2"/>',
misiones:'<rect x="14" y="8" width="36" height="48" rx="6" '+G+' '+S+'/><path d="M21 22h22M21 32h22M21 42h13" stroke="#4a2a06" stroke-width="3.4" stroke-linecap="round"/><path d="M38 41l4 4 8-9" fill="none" stroke="#1d7a2e" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>',
sala:'<path d="M8 30 32 9l24 21v25H8Z" '+D+' '+S+'/><path d="M8 30 32 9l24 21" fill="none" stroke="#ffc83a" stroke-width="5" stroke-linejoin="round"/><rect x="26" y="36" width="12" height="19" rx="3" '+G+' '+S+'/>',
chat:'<path d="M8 14a6 6 0 0 1 6-6h36a6 6 0 0 1 6 6v25a6 6 0 0 1-6 6H29L16 57V45h-2a6 6 0 0 1-6-6Z" '+G+' '+S+'/><circle cx="20" cy="27" r="3.4" fill="#4a2a06"/><circle cx="32" cy="27" r="3.4" fill="#4a2a06"/><circle cx="44" cy="27" r="3.4" fill="#4a2a06"/>',
amigos:'<circle cx="23" cy="21" r="9" '+G+' '+S+'/><circle cx="43" cy="24" r="7.5" '+D+' '+S+'/><path d="M6 55c1-12 8-18 17-18s16 6 17 18Z" '+G+' '+S+'/><path d="M38 40c9-1 17 4 19 15H44" '+D+' '+S+'/>',
clanes:'<path d="M32 6 54 14v17c0 14-9 22-22 27C19 53 10 45 10 31V14Z" '+D+' '+S+'/><path d="M32 12 48 18v13c0 10-6 16-16 20C22 47 16 41 16 31V18Z" '+G+' '+S+'/><path d="M32 22l3.2 6.6 7.2 1-5.2 5 1.3 7.2L32 38.4l-6.5 3.4 1.3-7.2-5.2-5 7.2-1Z" fill="#4a2a06"/>',
tienda:'<path d="M9 12h8l5 29h27l6-21H19" fill="none" stroke="#ffc83a" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><path d="M19 22h37l-6 19H23Z" '+G+' '+S+'/><circle cx="26" cy="52" r="5" '+D+' '+S+'/><circle cx="46" cy="52" r="5" '+D+' '+S+'/>',
perfil:'<rect x="8" y="12" width="48" height="40" rx="7" '+D+' '+S+'/><circle cx="23" cy="28" r="7" '+G+' '+S+'/><path d="M12 47c1-8 6-11 11-11s10 3 11 11Z" '+G+'/><path d="M39 25h12M39 33h12M39 41h8" stroke="#ffc83a" stroke-width="3.6" stroke-linecap="round"/>',
estadisticas:'<rect x="9" y="36" width="12" height="20" rx="3" '+D+' '+S+'/><rect x="26" y="22" width="12" height="34" rx="3" '+G+' '+S+'/><rect x="43" y="8" width="12" height="48" rx="3" '+R+' '+S+'/>',
habilidades:'<path d="M36 5 14 36h15l-3 23 24-33H35Z" '+G+' '+S+'/><path d="M33 12 22 30h9Z" '+W+'/>',
logros:'<path d="M18 8h28v18c0 9-6 15-14 15s-14-6-14-15Z" '+G+' '+S+'/><path d="M18 14H8c0 10 4 16 11 17M46 14h10c0 10-4 16-11 17" fill="none" stroke="#ffc83a" stroke-width="4.5" stroke-linecap="round"/><rect x="28" y="40" width="8" height="9" '+D+'/><rect x="18" y="49" width="28" height="8" rx="3" '+D+' '+S+'/>',
ajustes:'<path d="M27 5h10l2 7 5 2 7-3 5 8-5 5v6l5 5-5 8-7-3-5 2-2 7H27l-2-7-5-2-7 3-5-8 5-5v-6l-5-5 5-8 7 3 5-2Z" '+G+' '+S+' transform="translate(-2 2) scale(.94)"/><circle cx="32" cy="32" r="9" '+D+' '+S+'/>',
mapa:'<path d="M6 14 22 8l20 6 16-6v42l-16 6-20-6-16 6Z" '+G+' '+S+'/><path d="M22 8v42M42 14v42" stroke="#4a2a06" stroke-width="2.4"/><path d="M47 22c-4 0-6 3-6 6 0 4 6 10 6 10s6-6 6-10c0-3-2-6-6-6Z" '+R+' '+S+'/>',
cambiar:'<path d="M10 24h38l-9-9M54 40H16l9 9" fill="none" stroke="#ffc83a" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><path d="M10 24h38l-9-9M54 40H16l9 9" fill="none" stroke="#4a2a06" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
solo:'<circle cx="32" cy="20" r="11" '+G+' '+S+'/><path d="M12 56c2-13 9-19 20-19s18 6 20 19Z" '+D+' '+S+'/>',
duo:'<circle cx="20" cy="22" r="9" '+G+' '+S+'/><circle cx="44" cy="22" r="9" '+G+' '+S+'/><path d="M4 55c1-12 7-18 16-18s15 6 16 18ZM28 55c1-12 7-18 16-18s15 6 16 18Z" '+D+' '+S+'/>',
escuadron:'<circle cx="32" cy="18" r="8" '+G+' '+S+'/><circle cx="12" cy="26" r="6.5" '+D+' '+S+'/><circle cx="52" cy="26" r="6.5" '+D+' '+S+'/><path d="M18 54c1-11 6-17 14-17s13 6 14 17ZM2 52c1-8 5-12 10-12M62 52c-1-8-5-12-10-12" '+G+' '+S+'/>',
iniciar:'<path d="M32 5 56 20v26L32 59 8 46V20Z" '+R+' '+S+'/><path d="M26 22 44 32 26 42Z" fill="#fff4c8" '+S+'/>',
reclamar:'<rect x="9" y="26" width="46" height="30" rx="5" '+G+' '+S+'/><rect x="6" y="18" width="52" height="11" rx="4" '+D+' '+S+'/><path d="M32 18v38" stroke="#b3200f" stroke-width="7"/><path d="M32 18c-4-12-17-10-14-3 2 4 14 3 14 3Zm0 0c4-12 17-10 14-3-2 4-14 3-14 3Z" '+R+' '+S+'/>',
reintentar:'<path d="M52 30a20 20 0 1 0-6 16" fill="none" stroke="#ffc83a" stroke-width="8" stroke-linecap="round"/><path d="M52 30a20 20 0 1 0-6 16" fill="none" stroke="#4a2a06" stroke-width="2.4" stroke-linecap="round"/><path d="M58 10v26H32Z" '+G+' '+S+'/>',
cerrar:'<circle cx="32" cy="32" r="25" '+R+' '+S+'/><path d="M22 22l20 20M42 22 22 42" stroke="#fff" stroke-width="7" stroke-linecap="round"/>',
volver:'<path d="M26 12 8 32l18 20V40h22c7 0 10 4 10 12 0-14-4-26-18-26H26Z" '+G+' '+S+'/>',
salir:'<path d="M10 8h24v8H18v32h16v8H10Z" '+D+' '+S+'/><path d="M30 26h14v-9l14 15-14 15v-9H30Z" '+G+' '+S+'/>',
pausa:'<rect x="15" y="10" width="13" height="44" rx="4" '+G+' '+S+'/><rect x="36" y="10" width="13" height="44" rx="4" '+G+' '+S+'/>',
saltar:'<path d="M10 12 30 32 10 52Z" '+G+' '+S+'/><path d="M32 12 52 32 32 52Z" '+D+' '+S+'/><rect x="52" y="12" width="5" height="40" rx="2" '+G+' '+S+'/>',
recargar:'<path d="M50 22A20 20 0 1 0 52 38" fill="none" stroke="#ffc83a" stroke-width="8" stroke-linecap="round"/><path d="M50 22A20 20 0 1 0 52 38" fill="none" stroke="#4a2a06" stroke-width="2.4" stroke-linecap="round"/><path d="M56 6v22H34Z" '+G+' '+S+'/>',
arma:'<path d="M4 26h38l4-6h10v8h-6v4H34l-3 8H20l2-8H4Z" '+D+' '+S+'/><rect x="8" y="24" width="30" height="5" rx="2" '+G+'/><path d="M24 36h8l-4 18h-9Z" '+G+' '+S+'/>',
mira:'<circle cx="32" cy="32" r="19" fill="none" stroke="#ffc83a" stroke-width="6"/><circle cx="32" cy="32" r="19" fill="none" stroke="#4a2a06" stroke-width="1.6"/><path d="M32 4v15M32 45v15M4 32h15M45 32h15" stroke="#ffc83a" stroke-width="5" stroke-linecap="round"/><circle cx="32" cy="32" r="4.5" '+R+' '+S+'/>',
sonido:'<path d="M8 25h11l14-12v38L19 39H8Z" '+G+' '+S+'/><path d="M41 22c5 5 5 15 0 20M47 15c9 9 9 25 0 34" fill="none" stroke="#ffc83a" stroke-width="5" stroke-linecap="round"/>',
musica:'<path d="M24 46V14l28-6v32" fill="none" stroke="#ffc83a" stroke-width="6" stroke-linejoin="round"/><ellipse cx="18" cy="48" rx="9" ry="7" '+G+' '+S+'/><ellipse cx="46" cy="42" rx="9" ry="7" '+G+' '+S+'/>',
moneda:'<circle cx="32" cy="32" r="25" '+G+' '+S+'/><circle cx="32" cy="32" r="17" fill="none" stroke="#8a5a12" stroke-width="3"/><path d="M36 22c-6-3-12 0-11 5 1 5 12 4 12 10 0 5-7 7-13 3M31 17v30" fill="none" stroke="#4a2a06" stroke-width="3.6" stroke-linecap="round"/>',
cofre:'<path d="M8 30c0-12 10-20 24-20s24 8 24 20Z" '+D+' '+S+'/><rect x="8" y="30" width="48" height="26" rx="4" '+G+' '+S+'/><path d="M8 30h48" stroke="#4a2a06" stroke-width="3"/><rect x="26" y="26" width="12" height="14" rx="3" '+R+' '+S+'/>',
mas:'<path d="M25 8h14v17h17v14H39v17H25V39H8V25h17Z" '+G+' '+S+'/>',
ok:'<circle cx="32" cy="32" r="25" fill="#2f9e44" '+S+'/><path d="M19 33l9 9 18-20" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>',
info:'<circle cx="32" cy="32" r="25" '+G+' '+S+'/><circle cx="32" cy="19" r="4" fill="#4a2a06"/><path d="M32 28v19" stroke="#4a2a06" stroke-width="7" stroke-linecap="round"/>',
radio:'<rect x="8" y="22" width="48" height="32" rx="6" '+D+' '+S+'/><path d="M16 22 46 6" stroke="#ffc83a" stroke-width="4" stroke-linecap="round"/><circle cx="22" cy="38" r="8" '+G+' '+S+'/><path d="M38 32h12M38 40h12M38 47h8" stroke="#ffc83a" stroke-width="3.4" stroke-linecap="round"/>',
saltar_pj:'<path d="M32 6 52 30H40v28H24V30H12Z" '+G+' '+S+'/>',
correr:'<circle cx="38" cy="10" r="6" '+G+' '+S+'/><path d="M30 20l12 4 8 10M30 20l-8 14 10 8-4 16M42 24l-6 16 14 4" fill="none" stroke="#ffc83a" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>',
bloquear:'<path d="M32 6 54 14v17c0 14-9 22-22 27C19 53 10 45 10 31V14Z" '+G+' '+S+'/><path d="M32 6v52" stroke="#4a2a06" stroke-width="2.4"/>',
golpe:'<path d="M32 4l7 14 15-5-6 15 12 8-15 3 2 16-15-9-15 9 2-16-15-3 12-8-6-15 15 5Z" '+R+' '+S+'/>',
usar:'<path d="M20 30V14a4.5 4.5 0 0 1 9 0v14l1 0V10a4.5 4.5 0 0 1 9 0v18l1 0v-12a4.5 4.5 0 0 1 9 0v26c0 12-8 19-18 19-8 0-13-4-17-11l-8-13c-2-4 3-7 6-4Z" '+G+' '+S+'/>',
rango:'<path d="M12 6h40v26L32 46 12 32Z" '+D+' '+S+'/><path d="M18 14 32 24 46 14M18 24l14 10 14-10" fill="none" stroke="#ffc83a" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M24 44 20 60l12-6 12 6-4-16" '+R+' '+S+'/>',
centro:'<circle cx="32" cy="32" r="20" fill="none" stroke="#ffc83a" stroke-width="6"/><circle cx="32" cy="32" r="7" '+R+' '+S+'/><path d="M32 4v10M32 50v10M4 32h10M50 32h10" stroke="#ffc83a" stroke-width="5" stroke-linecap="round"/>',
girar:'<circle cx="32" cy="32" r="25" '+D+' '+S+'/><path d="M32 32 32 7a25 25 0 0 1 21.7 12.5ZM32 32l21.7 12.5A25 25 0 0 1 32 57ZM32 32 10.3 44.5A25 25 0 0 1 10.3 19.5Z" '+G+'/><circle cx="32" cy="32" r="6" '+R+' '+S+'/>',
guardar:'<path d="M10 8h38l8 8v40H10Z" '+G+' '+S+'/><rect x="18" y="8" width="22" height="14" '+D+' '+S+'/><rect x="18" y="34" width="28" height="22" rx="3" '+D+' '+S+'/><rect x="32" y="11" width="5" height="8" fill="#ffc83a"/>',
copiar:'<rect x="22" y="20" width="32" height="38" rx="5" '+G+' '+S+'/><path d="M42 20V10a3 3 0 0 0-3-3H13a3 3 0 0 0-3 3v36a3 3 0 0 0 3 3h9" fill="none" stroke="#ffc83a" stroke-width="5" stroke-linecap="round"/><path d="M29 32h18M29 41h18M29 50h10" stroke="#4a2a06" stroke-width="3" stroke-linecap="round"/>',
temas:'<path d="M32 6C16 6 6 18 6 31c0 11 8 17 15 17 5 0 5-4 8-5 4-1 6 6 14 6 9 0 15-8 15-18C58 17 47 6 32 6Z" '+G+' '+S+'/><circle cx="19" cy="28" r="5" '+R+' '+S+'/><circle cx="31" cy="18" r="5" fill="#3a8ee6" '+S+'/><circle cx="45" cy="24" r="5" fill="#35b15a" '+S+'/>',
instalar:'<path d="M24 6h16v22h12L32 50 12 28h12Z" '+G+' '+S+'/><path d="M10 52h44v6H10Z" '+D+' '+S+'/>',
diarias:'<rect x="8" y="12" width="48" height="44" rx="7" '+G+' '+S+'/><path d="M8 26h48V19a7 7 0 0 0-7-7H15a7 7 0 0 0-7 7Z" '+R+' '+S+'/><path d="M20 6v12M44 6v12" stroke="#4a2a06" stroke-width="4.5" stroke-linecap="round"/><path d="M32 31l3.4 7 7.6 1.1-5.5 5.4 1.3 7.5-6.8-3.6-6.8 3.6 1.3-7.5-5.5-5.4 7.6-1.1Z" '+D+' '+S+'/>',
silencio:'<path d="M6 24h12l15-13v42L18 40H6Z" '+G+' '+S+'/><path d="M40 24l16 16M56 24 40 40" stroke="#b3200f" stroke-width="6" stroke-linecap="round"/><path d="M40 24l16 16M56 24 40 40" stroke="#ff7a5a" stroke-width="2.4" stroke-linecap="round"/>',
estrella:'<path d="M32 5l8 17 19 2-14 13 4 18-17-10-17 10 4-18L5 24l19-2Z" '+G+' '+S+'/>'
};

(function(){
function f(d,fl){return '<path d="'+d+'" '+fl+' '+S+'/>';}
function ln(d,c,w){return '<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round"/>';}
function ln2(d,c,w){return ln(d,'#4a2a06',w+3.4)+ln(d,c,w);}
function ci(x,y,r,fl){return '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" '+fl+' '+S+'/>';}
function rc(x,y,w,h,r,fl){return '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" '+fl+' '+S+'/>';}
var CL='M18 52a12 12 0 0 1-2-24 16 16 0 0 1 30-4 12 12 0 0 1 4 28Z';
var K='fill="#4a2a06"', GR='fill="#6fcf5a"', GR2='fill="#4cae4f"', WH='fill="#fff"', LT='fill="#fff0a8"';
var N={
pistola:f('M6 14h38v13H6Z',G)+f('M6 27h17l-3 23H9Z',D)+f('M25 27h9l-3 9h-6Z',G)+f('M48 20l4-9 2 7 8-2-5 7 5 6-8 0-1 8-5-7-6 3 3-7Z',R),
bala:f('M22 26c0-9 4-16 10-20 6 4 10 11 10 20Z',D)+f('M22 26h20v24H22Z',G)+f('M20 50h24v7a2 2 0 0 1-2 2H22a2 2 0 0 1-2-2Z',D),
botiquin:rc(8,20,48,36,7,R)+ln('M24 20v-5a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v5','#4a2a06',4)+f('M28 28h8v8h8v8h-8v8h-8v-8h-8v-8h8Z',WH),
espadas:ln2('M12 10l32 32M52 10 20 42','#ffc83a',5)+ln2('M38 38l10 10M26 38 16 48','#8a5a24',6),
nube:f(CL,G),
telefono:rc(18,5,28,54,6,D)+'<rect x="22" y="12" width="20" height="34" rx="2" fill="#ffc83a"/>'+'<circle cx="32" cy="53" r="2.6" fill="#ffc83a"/>',
globo:ci(32,32,25,G)+ln('M32 7c-12 14-12 36 0 50M32 7c12 14 12 36 0 50M8 32h48M12 19h40M12 45h40','#4a2a06',2.4),
candado:ln2('M20 28v-8a12 12 0 0 1 24 0v8','#ffc83a',5)+rc(14,28,36,28,6,D)+ci(32,40,4,G)+'<path d="M30 43h4l1 8h-6Z" fill="#ffc83a"/>',
sol:ln('M32 5v9M32 50v9M5 32h9M50 32h9M13 13l6 6M45 45l6 6M13 51l6-6M45 19l6-6','#ffc83a',5)+ci(32,32,13,G),
nublado:f(CL,D),
lluvia:f(CL,D)+ln('M22 54l-3 6M34 54l-3 6M46 54l-3 6','#58a8ff',4),
tormenta:f(CL,D)+f('M36 36 24 52h8l-3 10 13-17h-8l4-9Z',G),
niebla:ln('M10 18h44M6 30h44M14 42h44M10 54h36','#ffc83a',6),
semilla:ln('M32 58V32','#4a2a06',8)+ln('M32 58V32','#8a5a24',4)+f('M32 34C32 20 22 14 10 14c0 12 8 20 22 20Z',GR)+f('M32 30c0-12 9-18 22-18 0 12-8 20-22 20Z',GR2),
anterior:f('M50 10 22 32l28 22Z',G)+rc(10,10,8,44,3,D),
siguiente:f('M14 10 42 32 14 54Z',G)+rc(46,10,8,44,3,D),
playpause:f('M8 12 30 32 8 52Z',G)+rc(36,12,8,40,3,D)+rc(48,12,8,40,3,D),
coche:f('M6 42l5-14c1-4 4-6 8-6h26c4 0 7 2 8 6l5 14v10H6Z',D)+f('M17 27h30l3 11H14Z',G)+ci(18,52,6,G)+ci(46,52,6,G),
freno:f('M22 6h20l16 16v20L42 58H22L6 42V22Z',R)+rc(18,27,28,10,3,WH),
acelerar:f('M32 6 54 30H40v14H24V30H10Z',G)+rc(24,50,16,8,2,D),
gema:f('M20 8h24l14 16-26 34L6 24Z',G)+ln('M6 24h52M22 24l10 34 10-34M20 8l12 16 12-16','#4a2a06',2.4),
calavera:f('M32 6C19 6 10 15 10 27c0 7 3 11 8 14v11h8v-6h12v6h8V41c5-3 8-7 8-14C54 15 45 6 32 6Z',G)+'<circle cx="23" cy="28" r="6" '+K+'/><circle cx="41" cy="28" r="6" '+K+'/><path d="M32 34l-3 7h6Z" '+K+'/>',
editar:f('M10 54l4-14 28-28 10 10-28 28Z',G)+f('M42 12l6-6 10 10-6 6Z',R)+f('M10 54l4-14 10 10Z',D),
dado:rc(8,8,48,48,10,G)+'<g '+K+'><circle cx="20" cy="20" r="4"/><circle cx="44" cy="20" r="4"/><circle cx="32" cy="32" r="4"/><circle cx="20" cy="44" r="4"/><circle cx="44" cy="44" r="4"/></g>',
bloque:f('M32 6 56 18v28L32 58 8 46V18Z',G)+f('M32 6 56 18 32 32 8 18Z',LT)+ln('M8 18l24 14 24-14M32 32v26','#4a2a06',2.6),
sync:ln2('M12 28A21 21 0 0 1 46 15','#ffc83a',5)+ln2('M52 36A21 21 0 0 1 18 49','#ffc83a',5)+f('M54 6v18H36Z',G)+f('M10 58V40h18Z',G),
mic:rc(22,6,20,32,10,G)+ln2('M14 30a18 18 0 0 0 36 0M32 48v10M22 58h20','#ffc83a',4),
micoff:rc(22,6,20,32,10,G)+ln2('M14 30a18 18 0 0 0 36 0M32 48v10M22 58h20','#ffc83a',4)+ln2('M8 8 56 56','#ff5a4a',4),
auricular:ln2('M10 38V30a22 22 0 0 1 44 0v8','#ffc83a',5)+rc(6,36,12,20,5,D)+rc(46,36,12,20,5,D),
caja:f('M8 20l8-12h32l8 12Z',D)+rc(8,20,48,36,3,G)+ln('M8 32h48M32 20v36','#4a2a06',3),
amigomas:ci(26,20,11,G)+f('M6 56c1-13 8-19 20-19s19 6 20 19Z',D)+f('M46 10h6v8h8v6h-8v8h-6v-8h-8v-6h8Z','fill="#35b15a"')
};
for(var k in N)P[k]=N[k];
})();
var IMG=window.DH_ICONS_YUMI||{};
var MAP=[
[/anterior/,'anterior'],[/reproducir/,'playpause'],[/siguiente/,'siguiente'],
[/fuego|dispar/,'pistola'],[/municion|munición|\bbala\b/,'bala'],[/m[eé]dico|botiqu|medkit/,'botiquin'],[/guerra/,'espadas'],
[/semilla/,'semilla'],[/\bmundo\b/,'globo'],[/nube\b|recuperar progreso/,'nube'],[/tel[eé]fono/,'telefono'],
[/no disponible|candado/,'candado'],[/despejado/,'sol'],[/nublado/,'nublado'],[/lluvia/,'lluvia'],[/tormenta/,'tormenta'],[/niebla/,'niebla'],
[/freno/,'freno'],[/acelerar/,'acelerar'],[/turbo/,'habilidades'],[/veh[ií]culo/,'coche'],
[/\bkills\b/,'calavera'],[/editar/,'editar'],[/aleatori/,'dado'],[/construcci/,'bloque'],
[/sincroniz|actualizar|restablecer|restaurar/,'sync'],[/silenciarme/,'micoff'],[/escucharme|auricular/,'auricular'],
[/activar voz|micr[oó]fono|hablar/,'mic'],[/suministros|bot[ií]n/,'caja'],[/a[nñ]adir amigo|invitar a d[uú]o/,'amigomas'],[/\bcolor\b/,'gema'],
[/btn-throw|lanzar granada|granada|lanzar objeto/,'granada'],[/btn-flashlight|linterna/,'linterna'],
[/rechazar|quitar/,'rechazar'],[/sin conexi|sin-conexion|offline/,'sin-conexion'],
[/solicitudes|notificac|campana|avisos/,'campana'],[/tiempo vivo|contrarreloj|\bdias\b|\bdías\b|tiempo/,'tiempo'],
[/btn-open-daily|diarias/,'diarias'],[/btn-quick-mute|sonido/,'sonido'],
[/partidas|guardar|saves/,'guardar'],[/copiar|copy/,'copiar'],[/temas|theme/,'temas'],[/instalar|install/,'instalar'],[/tutorial/,'info'],[/entrenamiento|training/,'mira'],[/\btop\b|leaderboard|ranking/,'rango'],
[/ff-daily-close|^cerrar|✕|cerrar/,'cerrar'],[/reintentar|reintenta/,'reintentar'],[/reclamar|ya reclamado/,'reclamar'],[/^ok$|aceptar|confirmar/,'ok'],
[/pantalla completa|fullscreen/,'pantalla'],[/modos|modo\b/,'modos'],[/personaje|character/,'personaje'],[/inventario|mochila|inventory/,'inventario'],
[/misiones|mission|diari/,'misiones'],[/\bsala\b|lobby|room/,'sala'],[/chat/,'chat'],[/amigos|friends/,'amigos'],[/clanes|clan\b|fundar/,'clanes'],
[/tienda|shop|comprar|store/,'tienda'],[/perfil|profile|cuenta/,'perfil'],[/estad/,'estadisticas'],[/habilidad|skill/,'habilidades'],[/logro|achiev/,'logros'],
[/ajuste|config|setting|opcion|gr[aá]fic/,'ajustes'],[/cambiar|change/,'cambiar'],[/mapa|map/,'mapa'],[/escuadr/,'escuadron'],[/d[uú]o/,'duo'],[/solo|solitario/,'solo'],
[/iniciar|start/,'iniciar'],[/continuar|jugar|play|partida|supervivencia|asedio|contrarreloj|multijugador/,'jugar'],
[/rango|rank/,'rango'],[/centro|center/,'centro'],[/girar|spin|ruleta/,'girar'],[/armas|arma\b|arsenal|weapon/,'arma'],[/fuego|dispar|fire|mira|aim/,'mira'],
[/cofre|chest|caja/,'cofre'],[/moneda|coin|oro/,'moneda'],[/radio/,'radio'],[/musica|m[uú]sica|music/,'musica'],[/sonido|audio|voz|volumen/,'sonido'],
[/pausa|pause/,'pausa'],[/saltar cinem|skip|siguiente/,'saltar'],[/saltar|jump/,'saltar_pj'],[/recargar|reload/,'recargar'],[/correr|sprint|run/,'correr'],
[/bloquear|block/,'bloquear'],[/golpe|heavy|atacar/,'golpe'],[/usar|use|interact|abrir/,'usar'],[/a[nñ]adir|crear|agregar|nuevo/,'mas'],
[/volver|back|atr[aá]s/,'volver'],[/salir|abandonar|exit|menu principal|men[uú] principal/,'salir'],[/info|ayuda|help/,'info'],[/historial|history/,'misiones'],[/soporte|support/,'chat']
];
var cache={};
function uri(k){if(IMG[k])return 'url("'+IMG[k]+'")';if(cache[k])return cache[k];return cache[k]='url("data:image/svg+xml;utf8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">'+DEFS+P[k]+'</svg>')+'")';}
function norm(s){return (s||'').toLowerCase().normalize('NFC').replace(/\s+/g,' ').trim();}
function skip(b){
  if(b.closest('#modal-auth,#screen-loading,#screen-boot,#dh-landing'))return true;
  if(b.id==='btn-login-web'||b.id==='btn-simular'||b.id==='btn-skip-cinematic'||b.id==='ux-ld-skip')return true;
  if(b.id==='dh-diag-btn'||b.id==='loot-btn'||b.id==='interior-prompt'||b.id==='scope-exit'||b.id==='interact-prompt')return true;
  if(b.classList.contains('badge-use-btn'))return true;
  if(b.classList.contains('auth-tab')||b.classList.contains('auth-gh')||b.classList.contains('banner-opt'))return true;
  if(b.querySelector('.char-silhouette,img,canvas,video'))return true;
  return false;
}
function pick(b){var t=norm((b.id||'')+' '+(typeof b.className==='string'?b.className:'')+' '+(b.getAttribute('aria-label')||'')+' '+(b.title||'')+' '+(b.dataset.k||'')+' '+b.textContent);
 for(var i=0;i<MAP.length;i++)if(MAP[i][0].test(t))return MAP[i][1];return null;}
var GL=/[\u25A0-\u25FF\u2600-\u27BF\u2B00-\u2BFF\u2190-\u21FF\u23E9-\u23FF\u2705\u274C\u2728\u00BB\uFE0F]|[\u{1F300}-\u{1FAFF}]/gu;
function clean(b){
  var w=document.createTreeWalker(b,NodeFilter.SHOW_TEXT),n,c=[];
  while(n=w.nextNode())c.push(n);
  c.forEach(function(n){var v=n.nodeValue.replace(GL,'').replace(/^\s{2,}/,' ');if(v!==n.nodeValue)n.nodeValue=v;});
}
function applyOne(b){
  if(!b||b.tagName!=='BUTTON'||skip(b)||b.dataset.dhPro)return;
  if(b.classList.contains('touch-btn')||b.classList.contains('car-btn'))return;
  var k=pick(b);if(!k||(!P[k]&&!IMG[k]))return;
  if(!b.classList.contains('cerrar-x'))clean(b);
  b.dataset.dhPro=k;
  // v62.200: NUNCA insertar ::before en botones con estructura (grid/flex
  // con <i>+texto, tarjetas, fichas): el ::before se vuelve un hijo más,
  // empuja el texto y lo recorta ("irar", "/3"). Si el botón ya trae su
  // hueco <i>, el icono va DENTRO de ese hueco; si trae otra estructura,
  // se respeta su diseño. Solo botones de texto pelón reciben ::before.
  var slot=b.querySelector(':scope > i:not(.px-ico)');
  if(slot&&!slot.querySelector('img,canvas')){
    slot.classList.add('dh-icon-i');
    b.style.setProperty('--dh-icon-img',uri(k));
    slot.style.setProperty('background-image',uri(k),'important');
    b.classList.add('dh-pro-icon');
    return;
  }
  var pelon=[].every.call(b.children,function(c){return (c.tagName==='SPAN'&&!c.children.length)||c.classList.contains('lp-dot');});
  if(b.children.length&&!pelon)return;
  b.classList.add('dh-gold232','dh-pro-icon');if(IMG[k])b.classList.add('dh-yumi-icon');
  b.style.setProperty('--dh-icon-img',uri(k));
}
function applyAll(){document.querySelectorAll('button').forEach(applyOne);}
window.DH_PRO_ICONS={names:Object.keys(P),apply:applyAll,svg:function(k){return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">'+DEFS+P[k]+'</svg>';}};
// v62.199: aplicar en tandas con respiro, no 233 botones de golpe al arrancar.
(function chunked(){
  var all=Array.from(document.querySelectorAll('button')),i=0;
  function slice(){
    var end=Math.min(all.length,i+40);
    for(;i<end;i++)applyOne(all[i]);
    if(i<all.length)(window.requestIdleCallback||function(f){setTimeout(f,16);})(slice);
  }
  slice();
})();
// Solo botones NUEVOS, con freno: sin characterData no se re-escanea en partida.
var queue=new Set(),timer=0;
function schedule(){
  if(timer)return;
  timer=setTimeout(function(){
    timer=0;var list=Array.from(queue);queue.clear();list.forEach(applyOne);
  },250);
}
new MutationObserver(function(records){
  var added=false;
  records.forEach(function(r){
    r.addedNodes.forEach(function(node){
      if(node.nodeType!==1)return;
      if(node.tagName==='BUTTON'){queue.add(node);added=true;}
      if(node.querySelectorAll)node.querySelectorAll('button').forEach(function(b){queue.add(b);added=true;});
    });
  });
  if(added)schedule();
}).observe(document.body,{childList:true,subtree:true});
})();
