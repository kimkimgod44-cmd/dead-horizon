// 232 botones: marco dorado pixel realista, icono nuevo por función
(function(){
const MAP=[[/ajuste|config|gr[aá]fic|opcion/i,'⚙'],[/tienda|compr|cofre|bolsa|moneda/i,'◉'],[/mochila|inventario/i,'▣'],[/amig|social|chat/i,'●'],[/clan|escud/i,'◆'],[/perfil|personaje|cuenta/i,'◎'],[/arma|fuego|dispar/i,'⚔'],[/mision|logro|diari/i,'★'],[/mapa|sala|partida|jugar|iniciar|entren/i,'▶'],[/pausa|continuar/i,'❚❚'],[/saltar/i,'▲'],[/correr/i,'»'],[/recargar/i,'↻'],[/usar|abrir|reclamar|guardar/i,'✚'],[/volver|salir|abandonar|cerrar/i,'←'],[/radio|sonido|voz|hablar|escuchar/i,'♪'],[/estad|habilidad|rango|top/i,'▲'],[/copiar|compartir/i,'▣'],[/bloquear|escudo/i,'◆']];
function icon(b){const t=(b.id+' '+b.textContent);for(const[r,s]of MAP)if(r.test(t))return s;return '★';}
function apply(root){(root||document).querySelectorAll('button').forEach(b=>{if(b.dataset.dhGold)return;b.dataset.dhGold='1';b.classList.add('dh-gold232');b.style.setProperty('--dh-icon',JSON.stringify(icon(b)));b.querySelectorAll('i').forEach(i=>i.style.display='none');});}
apply();new MutationObserver(()=>apply()).observe(document.body,{childList:true,subtree:true});
})();
