using System.Collections.Generic;
using UnityEngine;

// v264: bucle real explorar -> botin -> sobrevivir -> generador/defensa.
// Todo es estado de partida; Moneda/Oro siguen solo por API real v263.
public partial class DeadHorizon
{
    Dictionary<string,int> mochila = new Dictionary<string,int>();
    float hambre=100f, sed=100f, infeccion=0f, sangrado=0f, bateria=100f;
    float combustibleGenerador=65f, vidaBarricada=220f, torretaCooldown=0f;
    int municionTorreta=40, ultimaOleadaBotin=1;
    bool linterna=false, panelCrafteo=false, defensaCreada=false, apagónAvisado=false;
    string causaMuerte="", notaActual="";
    GameObject generadorObj, barricadaObj, torretaObj, linternaObj;
    Light luzBase1, luzBase2, luzLinterna;
    ParticleSystem lluvia;
    int indiceSolidoBarricada=-1;
    Vector3 posGenerador=new Vector3(8f,0,27f), posBarricada=new Vector3(0,0,-1f), posTorreta=new Vector3(13f,0,29f);
    Vector3 posCofreLlave=new Vector3(657.8f,0,-458.2f); // terminal aeropuerto

    int Tiene(string item){ int n; return mochila.TryGetValue(item,out n)?n:0; }
    void Dar(string item,int n){ mochila[item]=Tiene(item)+n; }
    bool Gastar(string item,int n){ if(Tiene(item)<n) return false; mochila[item]-=n; return true; }

    void IniciarSupervivenciaV264()
    {
        mochila.Clear();
        Dar("comida",1); Dar("agua",1); Dar("venda",1); Dar("madera",2); Dar("chatarra",2); Dar("tela",1);
        hambre=100f; sed=100f; infeccion=0f; sangrado=0f; bateria=100f;
        combustibleGenerador=65f; vidaBarricada=220f; municionTorreta=40; torretaCooldown=0f;
        linterna=false; panelCrafteo=false; apagónAvisado=false; causaMuerte=""; notaActual=""; ultimaOleadaBotin=1;
        CrearDefensaV264();
        ActualizarDefensaVisual();
        if(luzLinterna!=null) luzLinterna.enabled=false;
    }

    void CrearDefensaV264()
    {
        if(defensaCreada || mapaRoot==null) return;
        defensaCreada=true;
        var padre=mapaRoot.transform;
        // Generador detallado con deposito, rejillas, escape y piloto.
        generadorObj=new GameObject("GeneradorBase"); generadorObj.transform.SetParent(padre,false); generadorObj.transform.position=posGenerador;
        Parte(PrimitiveType.Cube,generadorObj.transform,new Vector3(0,.75f,0),new Vector3(2.6f,1.5f,1.7f),new Color(.72f,.48f,.1f));
        Parte(PrimitiveType.Cylinder,generadorObj.transform,new Vector3(-.7f,1.75f,0),new Vector3(.75f,.5f,.75f),new Color(.18f,.18f,.2f));
        Parte(PrimitiveType.Cylinder,generadorObj.transform,new Vector3(.85f,1.9f,-.45f),new Vector3(.16f,.9f,.16f),new Color(.1f,.1f,.12f));
        for(int i=0;i<5;i++) Parte(PrimitiveType.Cube,generadorObj.transform,new Vector3(-.8f+i*.4f,.8f,-.88f),new Vector3(.18f,.85f,.06f),new Color(.12f,.12f,.13f));
        Parte(PrimitiveType.Sphere,generadorObj.transform,new Vector3(1.05f,1.28f,-.9f),new Vector3(.18f,.18f,.1f),new Color(.25f,1f,.35f));
        Solido(posGenerador.x,posGenerador.z,2.8f,1.9f,2.2f);
        // Barricada en la puerta sur de Base Central: hueco real al romperse.
        barricadaObj=new GameObject("BarricadaBase"); barricadaObj.transform.SetParent(padre,false); barricadaObj.transform.position=posBarricada;
        for(int i=0;i<5;i++) Parte(PrimitiveType.Cube,barricadaObj.transform,new Vector3(-1.8f+i*.9f,1.05f,0),new Vector3(.72f,2.1f,.28f),new Color(.48f,.32f,.16f),new Vector3(0,0,(i%2==0?-5f:5f)));
        Parte(PrimitiveType.Cube,barricadaObj.transform,new Vector3(0,.65f,-.2f),new Vector3(4.5f,.28f,.16f),new Color(.3f,.3f,.32f));
        Parte(PrimitiveType.Cube,barricadaObj.transform,new Vector3(0,1.55f,-.2f),new Vector3(4.5f,.28f,.16f),new Color(.3f,.3f,.32f));
        for(int i=0;i<4;i++) Parte(PrimitiveType.Cylinder,barricadaObj.transform,new Vector3(-1.6f+i*1.05f,2.25f,0),new Vector3(.09f,.55f,.09f),new Color(.55f,.2f,.12f),new Vector3(0,0,18f));
        indiceSolidoBarricada=solidos.Count;
        solidos.Add(new Bounds(new Vector3(posBarricada.x,1.1f,posBarricada.z),new Vector3(4.5f,2.2f,.55f)));
        solidoSector.Add(-1);
        // Torreta funcional propia, distinta de las decorativas del mapa.
        torretaObj=new GameObject("TorretaBase"); torretaObj.transform.SetParent(padre,false); torretaObj.transform.position=posTorreta;
        Parte(PrimitiveType.Cylinder,torretaObj.transform,new Vector3(0,.7f,0),new Vector3(1.5f,.7f,1.5f),new Color(.24f,.27f,.25f));
        Parte(PrimitiveType.Cube,torretaObj.transform,new Vector3(0,1.75f,0),new Vector3(1.25f,.8f,1.45f),new Color(.3f,.36f,.22f));
        Parte(PrimitiveType.Cylinder,torretaObj.transform,new Vector3(0,1.9f,-1.15f),new Vector3(.13f,.85f,.13f),new Color(.08f,.08f,.1f),new Vector3(90,0,0));
        Parte(PrimitiveType.Sphere,torretaObj.transform,new Vector3(.42f,2.28f,-.45f),new Vector3(.2f,.2f,.2f),new Color(1f,.25f,.18f));
        Parte(PrimitiveType.Cube,torretaObj.transform,new Vector3(-.75f,1.25f,.25f),new Vector3(.45f,.75f,.8f),new Color(.42f,.34f,.16f));
        Solido(posTorreta.x,posTorreta.z,1.8f,1.8f,2.3f);
        // Luces de base sin sombras extra; se apagan en apagon.
        luzBase1=CrearLuzBase(new Vector3(-12f,5.2f,20f));
        luzBase2=CrearLuzBase(new Vector3(12f,5.2f,20f));
        // Linterna real del jugador.
        linternaObj=new GameObject("Linterna"); linternaObj.transform.SetParent(jugador.transform,false);
        linternaObj.transform.localPosition=new Vector3(.25f,1.45f,.35f);
        luzLinterna=linternaObj.AddComponent<Light>();
        luzLinterna.type=LightType.Spot; luzLinterna.spotAngle=52f; luzLinterna.range=34f;
        luzLinterna.intensity=0f; luzLinterna.color=new Color(1f,.88f,.68f); luzLinterna.shadows=LightShadows.None;
        // Lluvia limitada siguiendo al jugador.
        var go=new GameObject("Lluvia"); go.transform.SetParent(mapaRoot.transform,false);
        lluvia=go.AddComponent<ParticleSystem>();
        var main=lluvia.main; main.loop=true; main.startLifetime=.75f; main.startSpeed=17f;
        main.startSize=.035f; main.maxParticles=650; main.startColor=new Color(.65f,.8f,.95f,.55f);
        main.simulationSpace=ParticleSystemSimulationSpace.World; main.gravityModifier=0f;
        var em=lluvia.emission; em.rateOverTime=0f;
        var shape=lluvia.shape; shape.shapeType=ParticleSystemShapeType.Box; shape.scale=new Vector3(42f,2f,42f);
        var vel=lluvia.velocityOverLifetime; vel.enabled=true;
        vel.y=new ParticleSystem.MinMaxCurve(-16f); vel.x=new ParticleSystem.MinMaxCurve(2.2f);
        var rend=go.GetComponent<ParticleSystemRenderer>();
        if(matParticula==null) matParticula=Resources.Load<Material>("DHParticle");
        if(matParticula!=null) rend.sharedMaterial=matParticula;
        rend.shadowCastingMode=UnityEngine.Rendering.ShadowCastingMode.Off;
        lluvia.Play();
    }
    Light CrearLuzBase(Vector3 pos)
    {
        var go=new GameObject("LuzBase"); go.transform.SetParent(mapaRoot.transform,false); go.transform.position=pos;
        var l=go.AddComponent<Light>(); l.type=LightType.Point; l.range=24f; l.intensity=1.35f;
        l.color=new Color(1f,.72f,.42f); l.shadows=LightShadows.None; return l;
    }
    void ActualizarDefensaVisual()
    {
        bool energia=combustibleGenerador>0f;
        if(luzBase1!=null) luzBase1.enabled=energia;
        if(luzBase2!=null) luzBase2.enabled=energia;
        if(barricadaObj!=null) barricadaObj.SetActive(vidaBarricada>0f);
        if(indiceSolidoBarricada>=0 && indiceSolidoBarricada<solidos.Count)
            solidos[indiceSolidoBarricada]=vidaBarricada>0f
                ? new Bounds(new Vector3(posBarricada.x,1.1f,posBarricada.z),new Vector3(4.5f,2.2f,.55f))
                : new Bounds(new Vector3(posBarricada.x,-10f,posBarricada.z),new Vector3(.01f,.01f,.01f));
    }

    string ZonaBotin(Vector3 cf)
    {
        if(Vector3.Distance(cf,new Vector3(-52,0,-52))<28f) return "hospital";
        if(Vector3.Distance(cf,new Vector3(480,0,-520))<260f) return "aeropuerto";
        if(Vector3.Distance(cf,new Vector3(-520,0,520))<190f) return "militar";
        foreach(var r in refugiosPos) if(Vector3.Distance(cf,r)<24f) return "refugio";
        if(Vector3.Distance(cf,new Vector3(64,0,62))<28f) return "estacion";
        if(Vector3.Distance(cf,new Vector3(56,0,-48))<24f) return "tienda";
        return "ciudad";
    }
    string DarBotin(string zona)
    {
        var lista=new List<string>();
        System.Action<string,int,string> add=(item,n,nombre)=>{ Dar(item,n); lista.Add(nombre+" x"+n); };
        if(zona=="hospital"){ add("venda",2,"vendas"); add("antibiotico",1,"antibiótico"); add("agua",1,"agua"); add("tela",2,"tela");
            if(Tiene("llave")==0){ add("llave",1,"llave de terminal"); notaActual="Nota: la llave abre el cofre cerrado de la terminal del aeropuerto."; } }
        else if(zona=="aeropuerto"){ add("bidon",1,"bidón de combustible"); add("bateria",2,"baterías"); add("polvora",2,"pólvora"); add("chatarra",2,"chatarra"); notaActual="Nota: el combustible del aeropuerto alimenta el generador de la base."; }
        else if(zona=="militar"){ add("municionTorreta",35,"munición de torreta"); add("chatarra",3,"chatarra reforzada"); add("polvora",2,"pólvora"); add("venda",1,"venda"); notaActual="Nota: la torreta solo dispara con energía, munición y línea de vista."; }
        else if(zona=="refugio"){ add("comida",2,"comida"); add("agua",1,"agua"); add("madera",3,"madera"); }
        else if(zona=="estacion"){ add("bidon",1,"bidón de combustible"); add("chatarra",2,"chatarra"); add("bateria",1,"batería"); notaActual="Nota: sin combustible se apagan luces y torreta; la horda huele la base."; }
        else if(zona=="tienda"){ add("comida",2,"comida"); add("agua",2,"agua"); add("tela",2,"tela"); }
        else { add("chatarra",2,"chatarra"); add("tela",1,"tela"); if(Random.value<.65f) add("comida",1,"comida"); if(Random.value<.45f) add("madera",2,"madera"); }
        municion=Armamento.Stats[arma].cargador;
        return string.Join(", ",lista.ToArray());
    }

    void InteractuarV264(Vector3 p)
    {
        // Generador, barricada y torreta primero: son el bucle de defensa.
        if(Vector3.Distance(p,posGenerador)<4f)
        {
            if(Gastar("bidon",1)){ combustibleGenerador=Mathf.Min(100f,combustibleGenerador+45f); apagónAvisado=false; aviso="Generador recargado: combustible "+Mathf.Ceil(combustibleGenerador)+"%"; Sonido("ui",.75f,1.15f); }
            else aviso="Generador "+Mathf.Ceil(combustibleGenerador)+"% · necesitas un bidón de combustible";
            ActualizarDefensaVisual(); return;
        }
        if(Vector3.Distance(p,posBarricada)<4.2f)
        {
            if(vidaBarricada>=220f){ aviso="Barricada completa ("+Mathf.Ceil(vidaBarricada)+" de vida)"; return; }
            if(Tiene("madera")>=1 && Tiene("chatarra")>=1){ Gastar("madera",1); Gastar("chatarra",1);
                vidaBarricada=Mathf.Min(220f,vidaBarricada+110f); aviso="Barricada reparada: "+Mathf.Ceil(vidaBarricada)+" de vida"; Sonido("recarga",.7f,.9f); }
            else aviso="Reparar barricada cuesta 1 madera + 1 chatarra";
            ActualizarDefensaVisual(); return;
        }
        if(Vector3.Distance(p,posTorreta)<4f)
        {
            int carga=Tiene("municionTorreta");
            if(carga>0){ Gastar("municionTorreta",carga); municionTorreta+=carga; aviso="Torreta cargada: "+municionTorreta+" balas"; }
            else aviso="Torreta: "+municionTorreta+" balas · "+(combustibleGenerador>0?"con energía":"SIN ENERGÍA");
            return;
        }
        foreach(var cf in cofresPos)
        {
            if(Vector3.Distance(p,cf)>=3.4f) continue;
            string clave=Mathf.RoundToInt(cf.x)+","+Mathf.RoundToInt(cf.z);
            bool cerrado=Vector3.Distance(cf,posCofreLlave)<4f;
            if(cofresAbiertos.Contains(clave)){ aviso="Ese cofre ya está abierto"; return; }
            if(cerrado && !Gastar("llave",1)){ aviso="Cofre cerrado con candado · busca la llave en el hospital"; Sonido("impacto",.45f,.7f); return; }
            cofresAbiertos.Add(clave);
            string botin=cerrado ? DarBotin("militar")+", "+DarBotin("aeropuerto") : DarBotin(ZonaBotin(cf));
            aviso=(cerrado?"Cofre de terminal abierto con llave: ":"Cofre abierto: ")+botin;
            Efecto(cf+Vector3.up,new Color(1f,.78f,.2f,.95f),34,2.8f,.085f);
            Sonido("ui",.8f,1.25f);
            return;
        }
        aviso="Explora cofres por lugar · en base: generador, barricada y torreta con E / ABRIR";
    }

    void UsarSupervivencia(string accion)
    {
        if(accion=="comer"){ if(Gastar("comida",1)){ hambre=Mathf.Min(100f,hambre+38f); aviso="Comiste · hambre "+Mathf.Ceil(hambre); } else aviso="Sin comida · busca en tienda, refugios o ciudad"; }
        else if(accion=="beber"){ if(Gastar("agua",1)){ sed=Mathf.Min(100f,sed+42f); aviso="Bebiste · sed "+Mathf.Ceil(sed); } else aviso="Sin agua · hospital, tienda o refugios"; }
        else if(accion=="curar"){
            if(infeccion>5f && Gastar("antibiotico",1)){ infeccion=0f; aviso="Antibiótico usado · infección curada"; }
            else if((sangrado>0f||vida<85f) && Gastar("venda",1)){ sangrado=0f; vida=Mathf.Min(100f,vida+22f); aviso="Venda usada · sangrado cortado, vida "+Mathf.Ceil(vida); }
            else if(infeccion>5f) aviso="Infección activa · necesitas antibiótico del hospital";
            else aviso="Sin vendas o no necesitas curarte ahora";
        }
        else if(accion=="linterna"){
            if(!linterna && bateria<=0f){ aviso="Linterna sin batería · busca baterías en aeropuerto/estación"; return; }
            linterna=!linterna; aviso=linterna?"Linterna encendida":"Linterna apagada";
        }
        Sonido("ui",.55f,1.05f);
    }
    void Craftear(string receta)
    {
        if(receta=="venda"){ if(Tiene("tela")>=1){ Gastar("tela",1); Dar("venda",1); aviso="Crafteaste 1 venda"; } else aviso="Falta tela para venda"; }
        else if(receta=="botiquin"){ if(Tiene("tela")>=1&&Tiene("antibiotico")>=1){ Gastar("tela",1); Gastar("antibiotico",1); Dar("venda",2); infeccion=0f; aviso="Botiquín usado: infección curada y +2 vendas"; } else aviso="Botiquín cuesta 1 tela + 1 antibiótico"; }
        else if(receta=="municion"){ if(Tiene("chatarra")>=1&&Tiene("polvora")>=1){ Gastar("chatarra",1); Gastar("polvora",1); Dar("municionTorreta",18); municion=Armamento.Stats[arma].cargador; aviso="Crafteaste munición: arma recargada y +18 de torreta"; } else aviso="Munición cuesta 1 chatarra + 1 pólvora"; }
        else if(receta=="barricada"){ if(Tiene("madera")>=2&&Tiene("chatarra")>=1){ Gastar("madera",2); Gastar("chatarra",1); vidaBarricada=Mathf.Min(220f,vidaBarricada+140f); ActualizarDefensaVisual(); aviso="Refuerzo crafteado · barricada "+Mathf.Ceil(vidaBarricada); } else aviso="Refuerzo cuesta 2 madera + 1 chatarra"; }
        Sonido("recarga",.55f,1.1f);
    }

    Vector3 ObjetivoZombie(Vector3 zpos, Vector3 p)
    {
        bool jugadorEnBase=Vector3.Distance(p,new Vector3(0,0,16))<19f;
        bool zombieFuera=zpos.z<posBarricada.z-1f && Mathf.Abs(zpos.x)<24f;
        if(vidaBarricada>0f && jugadorEnBase && zombieFuera && (modo==4 || Vector3.Distance(zpos,posBarricada)<34f))
            return posBarricada;
        if(modo==4 && combustibleGenerador<=0f) return new Vector3(0,0,16); // apagon: horda a la base
        return p;
    }
    void DanarJugadorZombie()
    {
        if(Random.value<.16f && infeccion<=0f){ infeccion=18f; aviso="¡Mordida! Infección inicial · busca antibiótico"; }
        if(Random.value<.12f && sangrado<=0f){ sangrado=20f; aviso="Herida abierta · usa una venda"; }
    }

    void ActualizarSupervivenciaV264(Vector3 p, Vector3 mov)
    {
        float dt=Time.deltaTime;
        bool corriendoAhora=corriendo&&mov.magnitude>.1f;
        hambre=Mathf.Max(0f,hambre-dt*(corriendoAhora?.34f:.17f));
        sed=Mathf.Max(0f,sed-dt*(corriendoAhora?.44f:.22f));
        if(hambre<=0f){ vida-=dt*1.15f; causaMuerte="hambre"; }
        if(sed<=0f){ vida-=dt*1.5f; causaMuerte="sed"; }
        if(infeccion>0f){ infeccion=Mathf.Min(100f,infeccion+dt*.55f); vida-=dt*(infeccion/100f)*.85f; if(infeccion>65f) causaMuerte="infección"; }
        if(sangrado>0f){ sangrado=Mathf.Max(0f,sangrado-dt*.7f); vida-=dt*.65f; causaMuerte="sangrado"; }
        if(hambre<25f||sed<25f) energia=Mathf.Max(0f,energia-dt*3.5f);
        if(infeccion>35f) energia=Mathf.Max(0f,energia-dt*4.5f);
        if(vida<30f && mov.magnitude>.1f) energia=Mathf.Max(0f,energia-dt*2f); // cojera/cansancio
        if((hambre<25f||sed<25f) && Mathf.FloorToInt(tiempoPartida)%12==0 && dt>0)
            aviso=hambre<sed?"Hambre baja · come algo":"Sed baja · bebe agua";
        // Generador y apagon real.
        if(combustibleGenerador>0f) combustibleGenerador=Mathf.Max(0f,combustibleGenerador-dt*.32f);
        if(combustibleGenerador<=0f && !apagónAvisado){ apagónAvisado=true; aviso="APAGÓN · luces y torreta apagadas, la horda va a la base"; Sonido("impacto",.8f,.55f); }
        ActualizarDefensaVisual();
        // Respawn de botin solo en oleada mayor.
        if(oleada>ultimaOleadaBotin){ ultimaOleadaBotin=oleada;
            if(oleada%3==0){ cofresAbiertos.Clear(); aviso="Oleada mayor: los cofres vuelven a tener botín"; } }
        ActualizarClimaV264(p);
        ActualizarTorretaV264();
    }
    void ActualizarClimaV264(Vector3 p)
    {
        float ciclo=tiempoPartida%300f; // atardecer -> noche -> amanecer
        float noche=ciclo<70f?ciclo/70f:ciclo<210f?1f:1f-(ciclo-210f)/90f;
        noche=Mathf.Clamp01(noche);
        if(luzRef!=null){
            luzRef.intensity=Mathf.Lerp(1.15f+brillo*.75f,.28f,noche);
            luzRef.color=Color.Lerp(new Color(1f,.72f,.48f),new Color(.45f,.58f,.85f),noche);
            luzRef.transform.rotation=Quaternion.Euler(Mathf.Lerp(28f,58f,noche),-38f,0);
        }
        RenderSettings.fogColor=Color.Lerp(new Color(.88f,.58f,.42f),new Color(.12f,.16f,.24f),noche);
        bool llueve=ciclo>150f&&ciclo<205f;
        RenderSettings.fogDensity=visionNocturna?.0012f:llueve?.0075f:Mathf.Lerp(.0038f,.0062f,noche);
        if(lluvia!=null){
            lluvia.transform.position=p+Vector3.up*13f;
            var em=lluvia.emission; em.rateOverTime=llueve?(calidadAlta?520f:300f):0f;
        }
        if(camaraObj!=null) camaraObj.GetComponent<Camera>().backgroundColor=
            Color.Lerp(new Color(.94f,.58f,.38f),new Color(.05f,.08f,.14f),noche);
        // Linterna y vision nocturna consumen bateria de verdad.
        if(linterna){
            bateria=Mathf.Max(0f,bateria-Time.deltaTime*1.15f);
            if(bateria<=0f){ linterna=false; aviso="Linterna apagada · batería agotada"; }
        }
        if(visionNocturna){
            bateria=Mathf.Max(0f,bateria-Time.deltaTime*2.1f);
            if(bateria<=0f){ visionNocturna=false; aviso="Visión nocturna apagada · batería agotada"; }
        }
        if(luzLinterna!=null){
            luzLinterna.enabled=linterna&&bateria>0f;
            luzLinterna.intensity=linterna?2.6f:0f;
            if(linternaObj!=null) linternaObj.transform.rotation=jugador.transform.rotation;
        }
        if(GastarBateriaExtra()){}
    }
    bool GastarBateriaExtra(){
        // Baterias de mochila recargan automaticamente al agotarse, consumiendose.
        if(bateria<=1f && Tiene("bateria")>0){ Gastar("bateria",1); bateria=65f; aviso="Batería cambiada · quedan "+Tiene("bateria"); return true; }
        return false;
    }
    void ActualizarTorretaV264()
    {
        torretaCooldown-=Time.deltaTime;
        if(torretaCooldown>0f||combustibleGenerador<=0f||municionTorreta<=0) return;
        int mejor=-1; float md=48f;
        Vector3 origen=posTorreta+Vector3.up*1.95f;
        for(int i=0;i<zombies.Count;i++){
            if(zombieMuerte[i]>0||zombies[i]==null) continue;
            float d=Vector3.Distance(origen,zombies[i].transform.position);
            if(d<md && !LineaBloqueada(origen,zombies[i].transform.position+Vector3.up*1.1f)){ md=d; mejor=i; }
        }
        if(mejor<0) return;
        torretaCooldown=.42f; municionTorreta--;
        Vector3 destino=zombies[mejor].transform.position+Vector3.up*1.15f;
        if(torretaObj!=null) torretaObj.transform.rotation=Quaternion.LookRotation(new Vector3(destino.x-posTorreta.x,0,destino.z-posTorreta.z));
        Trazadora(origen,destino,new Color(1f,.45f,.2f,.9f));
        Efecto(origen,new Color(1f,.62f,.16f,.95f),10,2.6f,.06f);
        Efecto(destino,new Color(.62f,.08f,.06f,.95f),14,2.2f,.07f);
        Sonido("disparo",.42f,1.18f);
        zombieVida[mejor]-=22f; zombieGolpe[mejor]=1f;
        if(zombieVida[mejor]<=0&&zombieMuerte[mejor]<=0){ zombieMuerte[mejor]=0.001f; bajas++; if(bajas%8==0) oleada++; }
    }

    void BarraSupervivencia(float x,float y,string nombre,float valor,Color c)
    {
        Lab(x,y,118,24,nombre,textoChico);
        Rect(x+118,y+4,150,13,new Color(.12f,.12f,.12f,.9f));
        Rect(x+118,y+4,150*Mathf.Clamp01(valor/100f),13,c);
        Lab(x+274,y,54,24,Mathf.Ceil(valor).ToString(),textoChico);
    }
    void DibujarSupervivenciaHUD()
    {
        Ancla(-1);
        Panel(20,88,360,154,new Color(.04f,.14f,.18f,.82f));
        BarraSupervivencia(34,96,"HAMBRE",hambre,new Color(.95f,.62f,.18f));
        BarraSupervivencia(34,124,"SED",sed,new Color(.25f,.7f,1f));
        BarraSupervivencia(34,152,"BATERÍA",bateria,new Color(.95f,.85f,.25f));
        BarraSupervivencia(34,180,"GENERADOR",combustibleGenerador,combustibleGenerador>0?new Color(.35f,.9f,.45f):new Color(.9f,.2f,.15f));
        string estado=(infeccion>0?"INFECTADO "+Mathf.Ceil(infeccion)+"% ":"")+(sangrado>0?"SANGRANDO ":"")+
            "Barricada "+Mathf.Ceil(Mathf.Max(0f,vidaBarricada))+" · Torreta "+municionTorreta;
        Lab(34,208,332,26,estado,new GUIStyle(textoChico){fontSize=17});
        if(Btn(20,252,112,52,"COMER\n"+Tiene("comida"),new Color(.45f,.3f,.1f,.94f),16)) UsarSupervivencia("comer");
        if(Btn(140,252,112,52,"BEBER\n"+Tiene("agua"),new Color(.1f,.35f,.5f,.94f),16)) UsarSupervivencia("beber");
        if(Btn(260,252,120,52,"CURAR\nV"+Tiene("venda")+" A"+Tiene("antibiotico"),new Color(.55f,.16f,.16f,.94f),15)) UsarSupervivencia("curar");
        if(Btn(20,312,172,52,linterna?"LINTERNA ON":"LINTERNA",linterna?new Color(.85f,.65f,.1f,.95f):new Color(.08f,.2f,.26f,.9f),16)) UsarSupervivencia("linterna");
        if(Btn(200,312,180,52,"CRAFTEO",new Color(.35f,.22f,.5f,.94f),17)) panelCrafteo=!panelCrafteo;
        if(notaActual!="") Lab(20,370,430,52,notaActual,new GUIStyle(textoChico){fontSize=17,wordWrap=true});
        if(panelCrafteo){
            Ancla(0);
            Panel(470,190,660,430,new Color(.05f,.15f,.19f,.97f));
            Lab(500,210,600,44,"CRAFTEO · materiales reales",centrado);
            Lab(520,262,560,34,"Madera "+Tiene("madera")+" · Chatarra "+Tiene("chatarra")+" · Tela "+Tiene("tela")+" · Pólvora "+Tiene("polvora")+" · Bidón "+Tiene("bidon"),centrado);
            if(Btn(540,320,520,64,"VENDA · cuesta 1 tela",new Color(.45f,.18f,.18f),20)) Craftear("venda");
            if(Btn(540,396,520,64,"BOTIQUÍN · 1 tela + 1 antibiótico",new Color(.55f,.16f,.3f),20)) Craftear("botiquin");
            if(Btn(540,472,520,64,"MUNICIÓN · 1 chatarra + 1 pólvora",new Color(.35f,.3f,.12f),20)) Craftear("municion");
            if(Btn(540,548,520,64,"REFUERZO BARRICADA · 2 madera + 1 chatarra",new Color(.25f,.35f,.2f),19)) Craftear("barricada");
            if(Btn(1010,210,90,52,"X",new Color(.6f,.15f,.12f),22)) panelCrafteo=false;
        }
    }
}
