// 232 botones: icono NUEVO dibujado por función, sin iconos anteriores
(function(){
const P={
gear:'<circle cx="32" cy="32" r="9" fill="none" stroke="#ffd76a" stroke-width="6"/><path d="M32 6v12M32 46v12M6 32h12M46 32h12M14 14l8 8M42 42l8 8M50 14l-8 8M22 42l-8 8" stroke="#ffd76a" stroke-width="7" stroke-linecap="round"/>',
play:'<path d="M22 14l28 18-28 18z" fill="#ffd76a" stroke="#8a5a12" stroke-width="3"/>',
bag:'<path d="M24 18c0-6 16-6 16 0l6 30c1 8-6 10-14 10S17 56 18 48z" fill="#c98a3a" stroke="#6b3d10" stroke-width="3"/><circle cx="32" cy="42" r="8" fill="#ffd76a" stroke="#8a5a12" stroke-width="3"/>',
pack:'<rect x="16" y="18" width="32" height="36" rx="7" fill="#a86a2e" stroke="#5f3710" stroke-width="3"/><rect x="24" y="8" width="16" height="12" rx="5" fill="none" stroke="#ffd76a" stroke-width="4"/><rect x="24" y="34" width="16" height="13" rx="3" fill="#7c4a18" stroke="#ffd76a" stroke-width="2"/>',
people:'<circle cx="24" cy="24" r="9" fill="#ffd76a"/><circle cx="43" cy="27" r="7" fill="#e8a83e"/><path d="M8 54c2-11 10-16 16-16s14 5 16 16zM38 40c8 0 15 5 17 14H40z" fill="#c98a3a"/>',
shield:'<path d="M32 6l20 7v16c0 14-9 23-20 29C21 52 12 43 12 29V13z" fill="#8a5a22" stroke="#ffd76a" stroke-width="3"/><path d="M32 14v34" stroke="#ffd76a" stroke-width="4"/>',
person:'<circle cx="32" cy="21" r="11" fill="#ffd76a"/><path d="M12 56c3-13 11-19 20-19s17 6 20 19z" fill="#c98a3a"/>',
cross:'<circle cx="32" cy="32" r="18" fill="none" stroke="#ffd76a" stroke-width="4"/><path d="M32 4v16M32 44v16M4 32h16M44 32h16" stroke="#ffd76a" stroke-width="4"/><circle cx="32" cy="32" r="4" fill="#ffdf8a"/>',
star:'<path d="M32 6l7 17 18 2-13 12 4 18-16-10-16 10 4-18L7 25l18-2z" fill="#ffd76a" stroke="#8a5a12" stroke-width="3"/>',
pin:'<path d="M32 58S14 40 14 26a18 18 0 1136 0c0 14-18 32-18 32z" fill="#c98a3a" stroke="#ffd76a" stroke-width="3"/><circle cx="32" cy="26" r="7" fill="#241a08"/>',
pause:'<rect x="18" y="14" width="10" height="36" rx="3" fill="#ffd76a"/><rect x="37" y="14" width="10" height="36" rx="3" fill="#ffd76a"/>',
skip:'<path d="M14 14l20 18-20 18z" fill="#ffd76a" stroke="#8a5a12" stroke-width="3"/><path d="M34 14l16 18-16 18z" fill="#e8a83e" stroke="#8a5a12" stroke-width="3"/>',
up:'<path d="M32 8l18 24H39v24H25V32H14z" fill="#ffd76a" stroke="#8a5a12" stroke-width="3"/>',
reload:'<path d="M50 24A20 20 0 1114 40" fill="none" stroke="#ffd76a" stroke-width="6" stroke-linecap="round"/><path d="M52 8v18H34z" fill="#ffd76a"/>',
plus:'<path d="M27 12h10v15h15v10H37v15H27V37H12V27h15z" fill="#ffd76a" stroke="#8a5a12" stroke-width="2"/>',
back:'<path d="M42 10L18 32l24 22V40h14V24H42z" fill="#ffd76a" stroke="#8a5a12" stroke-width="3"/>',
music:'<path d="M26 48V16l24-5v31" fill="none" stroke="#ffd76a" stroke-width="5"/><circle cx="19" cy="49" r="8" fill="#ffd76a"/><circle cx="43" cy="43" r="8" fill="#ffd76a"/>',
chart:'<rect x="12" y="36" width="9" height="18" fill="#c98a3a"/><rect x="27" y="24" width="9" height="30" fill="#ffd76a"/><rect x="42" y="12" width="9" height="42" fill="#e8a83e"/>',
copy:'<rect x="20" y="20" width="30" height="34" rx="4" fill="#c98a3a" stroke="#ffd76a" stroke-width="3"/><rect x="12" y="10" width="30" height="34" rx="4" fill="none" stroke="#ffd76a" stroke-width="3"/>'};
const MAP=[[/ajuste|config|gr[aá]fic|opcion/i,'gear'],[/tienda|compr|cofre|bolsa|moneda|reclamar/i,'bag'],[/mochila|inventario/i,'pack'],[/amig|social|chat/i,'people'],[/clan|escud|bloquear/i,'shield'],[/perfil|personaje|cuenta|registro/i,'person'],[/arma|fuego|dispar|mira|entren/i,'cross'],[/mision|logro|diari|habilidad/i,'star'],[/mapa|sala|ubic/i,'pin'],[/pausa/i,'pause'],[/ux-ld-skip|btn-skip-cinematic|saltar cinematica/i,'skip'],[/saltar/i,'up'],[/recargar/i,'reload'],[/usar|abrir|guardar|a[ñn]adir|crear|fundar/i,'plus'],[/volver|salir|abandonar|cerrar/i,'back'],[/radio|sonido|voz|hablar|escuchar|silenciar/i,'music'],[/estad|rango|top/i,'chart'],[/copiar|compartir/i,'copy'],[/jugar|iniciar|partida|continuar|supervivencia|asedio|multijugador|solitario/i,'play']];
function uri(k){return 'url("data:image/svg+xml;utf8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">'+P[k]+'</svg>')+'")';}
function strip(b){const w=document.createTreeWalker(b,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode()){n.nodeValue=n.nodeValue.replace(/[▶●★▲◆⚔♪▣◎←⏭⏱◉✚↻»❚⚙☠✕✓]/g,'').replace(/^\s+/,' ');}}
function isAuth(b){return !!(b.classList.contains('char-card')||b.querySelector('.char-silhouette')||b.classList.contains('ff-daily-close')||b.closest('#modal-auth')||b.id==='btn-login-web'||b.classList.contains('auth-tab')||b.classList.contains('auth-gh'));}
function apply(){document.querySelectorAll('button:not([data-dh-gold2])').forEach(b=>{if(isAuth(b))return;strip(b);b.querySelectorAll('i,.icon,.btn-icon,svg').forEach(e=>e.style.display='none');b.dataset.dhGold2='1';b.classList.add('dh-gold232');const t=b.id+' '+b.textContent;let k='star';for(const[r,s]of MAP)if(r.test(t)){k=s;break;}b.style.setProperty('--dh-icon-img',uri(k));});}
apply();let _p=false;new MutationObserver(()=>{if(_p)return;_p=true;setTimeout(()=>{_p=false;apply();},250);}).observe(document.body,{childList:true,subtree:true});
})();
