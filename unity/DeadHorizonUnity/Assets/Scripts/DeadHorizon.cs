using System.Collections;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using UnityEngine;
using UnityEngine.Networking;

// Dead Horizon (Unity, web de pruebas) - apocalipsis zombie.
// Estructura de lobby tipo Free Fire MAX como referencia de organizacion,
// con nombre, personajes, fondo y recursos propios. Sin recursos de Garena.
// Todos los botones funcionales; sin banners de imagen ni eventos.
public partial class DeadHorizon : MonoBehaviour
{
    enum Pantalla { Login, Lobby, Tienda, Ruleta, Pase, Misiones, Perfil, Amigos, Armas, Personaje, Sala, Inventario, Preset, Especial, Ajustes, Correo, Partida, Pausa, Fin, Clan, Logros, Ranking, Rango, Estadisticas, Mapa, Cofres }
    Pantalla screen = Pantalla.Login;
    string[] personajes = { "Leo", "Kai", "Aria", "Elfa" };
    // ropa, pelo, piel, acento
    Color[,] paleta = {
        { new Color(.85f,.16f,.13f), new Color(.08f,.07f,.09f), new Color(.96f,.74f,.58f), new Color(.12f,.12f,.14f) },
        { new Color(.12f,.42f,.85f), new Color(.05f,.05f,.08f), new Color(.88f,.64f,.48f), new Color(.95f,.75f,.15f) },
        { new Color(.95f,.5f,.12f), new Color(.55f,.2f,.08f), new Color(.98f,.78f,.62f), new Color(.65f,.15f,.35f) },
        { new Color(.16f,.72f,.42f), new Color(.85f,.82f,.7f), new Color(.97f,.8f,.66f), new Color(.1f,.45f,.3f) },
    };
    int personaje = 0;
    string[] modos = { "Solitario zombie", "Duo zombie", "Escuadron zombie", "Horda", "Asedio" };
    int modo = 0;
    string[] armas = { "M1911", "M870", "MP40", "AK-47", "M4A1", "Kar98k", "AWM", "M249", "DP-12", "Desert Eagle" };
    bool[] armasTiene = { true, true, false, true, false, false, false, false, false, false };
    int arma = 3;
    string[] especiales = { "Botiquin rapido", "Granada de ceniza", "Escudo de chatarra", "Vision nocturna" };
    int especial = 0;
    string nombreCuenta="Sin sesión", estadoCuenta="Inicia sesión en la web de pruebas";
    int monedas = 0, oro = 0, nivel = 1, bajas = 0, oleada = 1, paseNivel = 1;
    float vida = 100f; float energia=100f; int municion = 30; float cooldown = 0f, recargaT = 0f;
    bool sonido = true, calidadAlta = false, paseReclamado = false, correoReclamado = false;
    bool victoria=false; string clanNombre=""; bool logroReclamado=false; int tiendaTab=0, perfilTab=0, mapa=0; bool[] misionReclamada={false,false,false};
    string[] mapas={"Mapa original"}; // unico mapa: el original de la principal, recreado en Unity (MapaOriginal.cs)
    float brillo=.8f, sensibilidad=.6f; int especialUsos=2;
    string aviso = "";
    bool modoRegistro=false, authCargando=false; string fGmail="",fUsuario="",fApodo="",fPass="",fPass2="",authMsg="";
    GameObject jugador, camaraObj, cuerpo;
    List<GameObject> zombies = new List<GameObject>();
    List<float> zombieVida = new List<float>();
    float spawnTimer = 0f, ruletaTimer = 0f;
    Vector2 joy; bool disparando;
    Dictionary<string,Transform> huesos=new Dictionary<string,Transform>();
    GameObject rifleObj; float emoteT=0f; string emote=""; bool corriendo=false, apuntando=false, armaGuardada=false;
    float saltoY=0f, saltoV=0f; bool enSalto=false; float retroceso=0f; List<float> zombieMuerte=new List<float>(); List<float> zombieFase=new List<float>(); 
    GUIStyle titulo, boton, botonAmarillo, texto, textoChico, centrado;
    Texture2D texBlanca; Texture2D[] bannerTex=new Texture2D[29]; string[] bannerNombres={"Rey Ángel","Dragón Black","Noche de Flor","Paraiso","Bosque De La Muerte","Flor oscura","Flor azul","Conejos Locos","Ojos Lindos","Amor Reflejante","Pétalo Rosado Oscura","Kamm","Bloqueado","Mirada Brillante","Odió","Muerte Feliz","¿...?","Kambaz!!!","¿Que?","System Error 404","Huyy..","Kambaza","Estrella","El Esqueleto Emputado","404","???","Rencor","Chica Hermosa","Chica Celosa e Enojada"}; int bannerEquipado=-1; Vector2 bannerScroll=Vector2.zero; Texture2D portadaPase,portadaRuleta,fondoLobby; Dictionary<string,Texture2D> iconoTex=new Dictionary<string,Texture2D>(); bool cargandoPartida=false; Light luzRef; GUIStyle estiloBtn,estiloIcono,estiloIconoTxt,estiloAmarillo; bool estilosListos=false;
    float gs=1f, gox, goy, ox, oy, curDx, safeL, safeR; float fpsSuave=0f; bool mostrarFps=true; Matrix4x4 baseM=Matrix4x4.identity; bool dispPrev;
    Material baseMat;
    Dictionary<string,Material> matCache=new Dictionary<string,Material>(); Material Mat(Color c){ return MatLit(c,1f); }
    void Pintar(GameObject g,Color c){ var r=g.GetComponent<Renderer>(); if(r){ float esc=Mathf.Max(g.transform.localScale.x,Mathf.Max(g.transform.localScale.y,g.transform.localScale.z)); r.sharedMaterial=MatLit(c,esc); bool grande=esc>1.2f; r.shadowCastingMode=grande?UnityEngine.Rendering.ShadowCastingMode.On:UnityEngine.Rendering.ShadowCastingMode.Off; r.receiveShadows=true; } }
    Texture2D Tex(Color c){ var t=new Texture2D(2,2); t.SetPixels(new[]{c,c,c,c}); t.Apply(); return t; }

    static void ConfigurarPantalla()
    {
        UnityEngine.Screen.autorotateToPortrait=false; UnityEngine.Screen.autorotateToPortraitUpsideDown=false;
        UnityEngine.Screen.autorotateToLandscapeLeft=true; UnityEngine.Screen.autorotateToLandscapeRight=true;
        UnityEngine.Screen.orientation=ScreenOrientation.AutoRotation;
        UnityEngine.Screen.sleepTimeout=SleepTimeout.NeverSleep;
        Application.targetFrameRate=45; QualitySettings.vSyncCount=0; QualitySettings.antiAliasing=2; QualitySettings.pixelLightCount=3; QualitySettings.shadowDistance=62f; QualitySettings.shadows=ShadowQuality.All;
    }

    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
    static void Boot(){ ConfigurarPantalla(); var go=new GameObject("DeadHorizon"); go.AddComponent<DeadHorizon>(); DontDestroyOnLoad(go); }

    GameObject Parte(PrimitiveType tipo, Transform padre, Vector3 pos, Vector3 escala, Color color, Vector3 rot=default(Vector3), string nombre="")
    {
        var g=GameObject.CreatePrimitive(tipo); if(nombre!="") g.name=nombre;
        g.transform.SetParent(padre,false);
        g.transform.localPosition=pos; g.transform.localScale=escala; g.transform.localRotation=Quaternion.Euler(rot);
        var col=g.GetComponent<Collider>(); if(col) Destroy(col);
        Pintar(g,color); return g;
    }

    void ConstruirPersonaje()
    {
        if(cuerpo) Destroy(cuerpo); huesos.Clear();
        cuerpo=new GameObject("Cuerpo"); cuerpo.transform.SetParent(jugador.transform,false);
        Parte(PrimitiveType.Cylinder,cuerpo.transform,new Vector3(.22f,.02f,-.12f),new Vector3(1.15f,.03f,.8f),new Color(.1f,.08f,.07f));
        Color ropa=paleta[personaje,0], pelo=paleta[personaje,1], piel=paleta[personaje,2], acento=paleta[personaje,3];
        Color pantalon=new Color(.16f,.18f,.22f), zapato=new Color(.08f,.08f,.1f);
        // piernas y zapatos
        huesos["piernaL"]=Parte(PrimitiveType.Capsule,cuerpo.transform,new Vector3(-.17f,.48f,0),new Vector3(.24f,.5f,.26f),pantalon,default(Vector3),"piernaL").transform;
        huesos["piernaR"]=Parte(PrimitiveType.Capsule,cuerpo.transform,new Vector3(.17f,.48f,0),new Vector3(.24f,.5f,.26f),pantalon,default(Vector3),"piernaR").transform;
        Parte(PrimitiveType.Cube,cuerpo.transform,new Vector3(-.17f,.07f,.08f),new Vector3(.26f,.14f,.44f),zapato);
        Parte(PrimitiveType.Cube,cuerpo.transform,new Vector3(.17f,.07f,.08f),new Vector3(.26f,.14f,.44f),zapato);
        Parte(PrimitiveType.Cube,cuerpo.transform,new Vector3(-.17f,.03f,.26f),new Vector3(.27f,.06f,.12f),ropa);
        Parte(PrimitiveType.Cube,cuerpo.transform,new Vector3(.17f,.03f,.26f),new Vector3(.27f,.06f,.12f),ropa);
        // torso: chaqueta, camiseta, cinturon, mochila
        huesos["torso"]=Parte(PrimitiveType.Capsule,cuerpo.transform,new Vector3(0,1.18f,0),new Vector3(.62f,.48f,.4f),ropa,default(Vector3),"torso").transform;
        Parte(PrimitiveType.Cube,cuerpo.transform,new Vector3(0,1.2f,.19f),new Vector3(.34f,.62f,.06f),new Color(.92f,.92f,.9f));
        Parte(PrimitiveType.Cube,cuerpo.transform,new Vector3(0,.88f,0),new Vector3(.56f,.12f,.42f),acento);
        Parte(PrimitiveType.Cube,cuerpo.transform,new Vector3(0,1.25f,-.28f),new Vector3(.48f,.62f,.22f),new Color(.2f,.24f,.18f));
        // brazos en diagonal sosteniendo el rifle
        huesos["brazoL"]=Parte(PrimitiveType.Capsule,cuerpo.transform,new Vector3(-.4f,1.22f,.16f),new Vector3(.2f,.42f,.2f),ropa,new Vector3(55,0,25),"brazoL").transform;
        huesos["brazoR"]=Parte(PrimitiveType.Capsule,cuerpo.transform,new Vector3(.4f,1.24f,.14f),new Vector3(.2f,.42f,.2f),ropa,new Vector3(65,0,-30),"brazoR").transform;
        Parte(PrimitiveType.Sphere,cuerpo.transform,new Vector3(-.18f,1.08f,.38f),new Vector3(.17f,.17f,.17f),piel);
        Parte(PrimitiveType.Sphere,cuerpo.transform,new Vector3(.3f,1.28f,.34f),new Vector3(.17f,.17f,.17f),piel);
        // cabeza, pelo, ojos, panuelo
        huesos["cabeza"]=Parte(PrimitiveType.Sphere,cuerpo.transform,new Vector3(0,1.82f,0),new Vector3(.44f,.5f,.44f),piel,default(Vector3),"cabeza").transform;
        Parte(PrimitiveType.Sphere,cuerpo.transform,new Vector3(0,1.98f,-.05f),new Vector3(.48f,.34f,.48f),pelo);
        Parte(PrimitiveType.Cube,cuerpo.transform,new Vector3(0,1.97f,.18f),new Vector3(.42f,.1f,.1f),pelo);
        Parte(PrimitiveType.Sphere,cuerpo.transform,new Vector3(-.1f,1.84f,.21f),new Vector3(.055f,.055f,.04f),new Color(.05f,.05f,.06f));
        Parte(PrimitiveType.Sphere,cuerpo.transform,new Vector3(.1f,1.84f,.21f),new Vector3(.055f,.055f,.04f),new Color(.05f,.05f,.06f));
        // cara detallada: cejas, nariz, boca, mejillas, flequillo
        Parte(PrimitiveType.Cube,cuerpo.transform,new Vector3(-.1f,1.92f,.22f),new Vector3(.11f,.025f,.03f),pelo,new Vector3(0,0,10));
        Parte(PrimitiveType.Cube,cuerpo.transform,new Vector3(.1f,1.92f,.22f),new Vector3(.11f,.025f,.03f),pelo,new Vector3(0,0,-10));
        Parte(PrimitiveType.Cube,cuerpo.transform,new Vector3(0,1.78f,.23f),new Vector3(.045f,.09f,.05f),piel);
        Parte(PrimitiveType.Cube,cuerpo.transform,new Vector3(0,1.70f,.22f),new Vector3(.11f,.025f,.03f),new Color(.55f,.25f,.22f));
        Parte(PrimitiveType.Sphere,cuerpo.transform,new Vector3(-.16f,1.76f,.19f),new Vector3(.07f,.05f,.04f),new Color(.95f,.62f,.55f));
        Parte(PrimitiveType.Sphere,cuerpo.transform,new Vector3(.16f,1.76f,.19f),new Vector3(.07f,.05f,.04f),new Color(.95f,.62f,.55f));
        for(int f=-2;f<=2;f++) Parte(PrimitiveType.Cube,cuerpo.transform,new Vector3(f*.09f,2.02f-Mathf.Abs(f)*.02f,.16f),new Vector3(.08f,.16f,.08f),pelo,new Vector3(12,0,f*10));
        Parte(PrimitiveType.Cube,cuerpo.transform,new Vector3(0,1.66f,.17f),new Vector3(.36f,.16f,.12f),acento);
        Parte(PrimitiveType.Cube,cuerpo.transform,new Vector3(0,1.66f,.24f),new Vector3(.36f,.035f,.02f),ropa);
        Parte(PrimitiveType.Cube,cuerpo.transform,new Vector3(-.08f,1.60f,.22f),new Vector3(.05f,.12f,.03f),ropa);
        if(personaje==2) Parte(PrimitiveType.Capsule,cuerpo.transform,new Vector3(.16f,1.62f,-.3f),new Vector3(.16f,.5f,.16f),pelo,new Vector3(18,0,-12)); // coleta Aria
        if(personaje==3){ // orejas Elfa
            Parte(PrimitiveType.Capsule,cuerpo.transform,new Vector3(-.3f,1.88f,0),new Vector3(.07f,.24f,.07f),piel,new Vector3(0,0,55));
            Parte(PrimitiveType.Capsule,cuerpo.transform,new Vector3(.3f,1.88f,0),new Vector3(.07f,.24f,.07f),piel,new Vector3(0,0,-55));
        }
        if(personaje==1) Parte(PrimitiveType.Cylinder,cuerpo.transform,new Vector3(0,2.06f,.02f),new Vector3(.5f,.1f,.5f),acento); // gorra Kai
        Parte(PrimitiveType.Cube,cuerpo.transform,new Vector3(-.17f,.52f,.15f),new Vector3(.26f,.2f,.08f),acento);
        Parte(PrimitiveType.Cube,cuerpo.transform,new Vector3(.17f,.52f,.15f),new Vector3(.26f,.2f,.08f),acento);
        Parte(PrimitiveType.Cube,cuerpo.transform,new Vector3(0,1.32f,.22f),new Vector3(.5f,.09f,.05f),acento,new Vector3(0,0,28));
        Parte(PrimitiveType.Cube,cuerpo.transform,new Vector3(-.42f,1.02f,.3f),new Vector3(.18f,.16f,.18f),acento);
        Parte(PrimitiveType.Cube,cuerpo.transform,new Vector3(.42f,1.06f,.28f),new Vector3(.18f,.16f,.18f),acento);
        // rifle detallado en diagonal
        var rifle=new GameObject("Rifle"); rifleObj=rifle; rifle.transform.SetParent(cuerpo.transform,false);
        rifle.transform.localPosition=new Vector3(.02f,1.22f,.42f); rifle.transform.localRotation=Quaternion.Euler(0,-18,18);
        Color metal=new Color(.1f,.1f,.12f);
        Parte(PrimitiveType.Cube,rifle.transform,Vector3.zero,new Vector3(.95f,.13f,.13f),metal);
        Parte(PrimitiveType.Cylinder,rifle.transform,new Vector3(.62f,.02f,0),new Vector3(.05f,.34f,.05f),metal,new Vector3(0,0,90));
        Parte(PrimitiveType.Cube,rifle.transform,new Vector3(-.58f,-.05f,0),new Vector3(.3f,.2f,.1f),new Color(.35f,.2f,.1f));
        Parte(PrimitiveType.Cube,rifle.transform,new Vector3(.08f,-.2f,0),new Vector3(.12f,.3f,.09f),metal,new Vector3(0,0,12));
        Parte(PrimitiveType.Cube,rifle.transform,new Vector3(.18f,.14f,0),new Vector3(.22f,.09f,.09f),metal);
        Parte(PrimitiveType.Cube,rifle.transform,new Vector3(.3f,-.02f,.08f),new Vector3(.5f,.07f,.04f),ropa);
        // Silueta 3D distinta por arma equipada (no solo color)
        if(arma==0||arma==9){ rifle.transform.localScale=new Vector3(.55f,.8f,.8f); } // pistolas cortas
        if(arma==1||arma==8){ Parte(PrimitiveType.Cylinder,rifle.transform,new Vector3(.45f,-.12f,0),new Vector3(.07f,.4f,.07f),new Color(.45f,.28f,.14f),new Vector3(0,0,90)); } // escopeta tubo inferior, sin mira optica
        if(arma==2){ Parte(PrimitiveType.Cube,rifle.transform,new Vector3(.05f,-.32f,0),new Vector3(.1f,.34f,.08f),metal,new Vector3(0,0,-18)); } // MP40 cargador largo
        if(arma==3||arma==4){ Parte(PrimitiveType.Cube,rifle.transform,new Vector3(.28f,.2f,0),new Vector3(.16f,.1f,.07f),metal); Parte(PrimitiveType.Sphere,rifle.transform,new Vector3(.28f,.2f,.05f),new Vector3(.05f,.05f,.03f),new Color(.2f,.7f,.9f)); } // mira x4
        if(arma==5||arma==6){ rifle.transform.localScale=new Vector3(1.35f,.85f,.85f); Parte(PrimitiveType.Cylinder,rifle.transform,new Vector3(.15f,.24f,0),new Vector3(.09f,.34f,.09f),metal,new Vector3(0,0,90)); Parte(PrimitiveType.Sphere,rifle.transform,new Vector3(.15f,.24f,.06f),new Vector3(.06f,.06f,.03f),new Color(.2f,.7f,.9f)); } // francotirador mira x8 larga
        if(arma==7){ Parte(PrimitiveType.Cube,rifle.transform,new Vector3(.02f,-.3f,0),new Vector3(.34f,.3f,.22f),new Color(.22f,.3f,.18f)); Parte(PrimitiveType.Cylinder,rifle.transform,new Vector3(.55f,.16f,0),new Vector3(.04f,.3f,.04f),metal,new Vector3(0,0,90)); } // M249 caja + bipode
        // Rasgos 3D por personaje
        if(personaje==0) Parte(PrimitiveType.Cube,cuerpo.transform,new Vector3(-.3f,.95f,-.34f),new Vector3(.34f,.7f,.06f),ropa,new Vector3(8,0,6)); // Leo capa corta
        if(personaje==1){ Parte(PrimitiveType.Cube,cuerpo.transform,new Vector3(0,1.22f,.24f),new Vector3(.5f,.55f,.08f),new Color(.15f,.2f,.3f)); Parte(PrimitiveType.Cube,cuerpo.transform,new Vector3(0,1.22f,.29f),new Vector3(.4f,.08f,.03f),acento); } // Kai chaleco
        if(personaje==2) Parte(PrimitiveType.Cylinder,cuerpo.transform,new Vector3(0,.78f,0),new Vector3(.72f,.28f,.72f),acento); // Aria falda
        if(personaje==3) Parte(PrimitiveType.Cube,cuerpo.transform,new Vector3(0,1.05f,-.36f),new Vector3(.62f,1.15f,.06f),new Color(.12f,.4f,.28f),new Vector3(6,0,0)); // Elfa capa
        DetallePersonajeExtra();
    }

#if UNITY_WEBGL && !UNITY_EDITOR
    [DllImport("__Internal")] static extern string DHLeerLocal(string clave);
    [DllImport("__Internal")] static extern void DHGuardarLocal(string clave,string valor);
    [DllImport("__Internal")] static extern void DHAuthEstado(string json);
#else
    static string DHLeerLocal(string clave){ return ""; }
    static void DHGuardarLocal(string clave,string valor){}
    static void DHAuthEstado(string json){}
#endif
    string ultimoAuthHtml="";
    [System.Serializable] class AuthHtml{ public string modo; public string email; public string usuario; public string apodo; public string password; public string password2; }
    // Llamado desde el formulario HTML (index.html) con SendMessage.
    // La contrasena solo vive en memoria el tiempo de enviarla al servidor:
    // no se guarda en localStorage, no se registra y se limpia al construir el JSON.
    public void AuthDesdeHtml(string json){
        AuthHtml a=null; try{ a=JsonUtility.FromJson<AuthHtml>(json); }catch{}
        if(a==null){ authMsg="No se pudo leer el formulario. Inténtalo otra vez."; return; }
        modoDesarrollador=a.modo=="developer"; modoRegistro=a.modo=="register";
        fGmail=a.email??""; fUsuario=a.usuario??""; fApodo=a.apodo??""; fPass=a.password??""; fPass2=a.password2??"";
        EnviarAuth();
    }
    public void AuthModoDesdeHtml(string modo){
        modoDesarrollador=modo=="developer"; modoRegistro=modo=="register"; authMsg="";
    }
    void NotificarAuthHtml(){
        string modo=modoDesarrollador?"developer":modoRegistro?"register":"login";
        string firma=(screen==Pantalla.Login?"1":"0")+"|"+modo+"|"+(authCargando?"1":"0")+"|"+authMsg;
        if(firma==ultimoAuthHtml) return; ultimoAuthHtml=firma;
        DHAuthEstado("{\"visible\":"+(screen==Pantalla.Login?"true":"false")+",\"modo\":\""+modo+"\",\"cargando\":"+(authCargando?"true":"false")+",\"mensaje\":\""+EscaparJson(authMsg)+"\"}");
    }
    [System.Serializable] class UsuarioReal{ public string nick; public string username; public string handle; public string playerId; public int coins; public int gold; public int level; public bool verified; public bool developer; public bool isDeveloper; }
    [System.Serializable] class RespuestaMe{ public bool success; public UsuarioReal user; }
    IEnumerator CargarCuentaReal(){
        string token=DHLeerLocal("deadHorizon.authToken");
        string cache=DHLeerLocal("deadHorizon.authUser");
        if(!string.IsNullOrEmpty(cache)){
            try{ var u=JsonUtility.FromJson<UsuarioReal>(cache); AplicarCuenta(u); }catch{}
        }
        if(string.IsNullOrEmpty(token)||token=="test-local"){ estadoCuenta="Sin sesión real"; screen=Pantalla.Login; authMsg="Inicia sesión o regístrate para jugar"; yield break; }
        using(var req=UnityWebRequest.Get("https://zombi-servidor.onrender.com/api/auth/me")){
            req.SetRequestHeader("Authorization","Bearer "+token);
            yield return req.SendWebRequest();
            if(req.result==UnityWebRequest.Result.Success){
                try{ var r=JsonUtility.FromJson<RespuestaMe>(req.downloadHandler.text); if(r!=null&&r.user!=null){ AplicarCuenta(r.user); if(screen==Pantalla.Login) screen=Pantalla.Lobby; StartCoroutine(SincronizarTienda()); StartCoroutine(SincronizarCorreo()); } else throw new System.Exception("sin usuario"); }catch{ estadoCuenta="Sesión no válida"; screen=Pantalla.Login; }
            } else if(req.responseCode==401||req.responseCode==403){ DHGuardarLocal("deadHorizon.authToken",""); DHGuardarLocal("deadHorizon.authUser",""); estadoCuenta="Sesión caducada"; screen=Pantalla.Login; authMsg="Tu sesión caducó. Inicia sesión otra vez."; }
            else { estadoCuenta="Sin conexión con el servidor"; if(screen!=Pantalla.Partida) screen=Pantalla.Login; authMsg="No se pudo comprobar tu sesión. Revisa tu conexión."; }
        }
    }
    void AplicarCuenta(UsuarioReal u){
        if(u==null) return;
        nombreCuenta=!string.IsNullOrEmpty(u.nick)?u.nick:(!string.IsNullOrEmpty(u.handle)?u.handle:u.username);
        if(string.IsNullOrEmpty(nombreCuenta)) nombreCuenta="Jugador";
        monedas=u.coins; oro=u.gold; if(u.level>0) nivel=u.level;
        estadoCuenta=(u.developer||u.isDeveloper)?"DESARROLLADOR":u.verified?"VERIFICADO":"Cuenta real";
    }

    [System.Serializable] class RespuestaAuth{ public bool success; public string token; public string error; public string message; public bool requiresVerification; public UsuarioReal user; }
    IEnumerator Autenticar(){
        authCargando=true; authMsg="Conectando con el servidor...";
        string url="https://zombi-servidor.onrender.com/api/auth/"+(modoDesarrollador?"developer-login":modoRegistro?"register":"login");
        string json=modoRegistro&&!modoDesarrollador
          ? "{\"email\":\""+EscaparJson(fGmail.Trim().ToLower())+"\",\"handle\":\""+EscaparJson(fUsuario.Trim())+"\",\"username\":\""+EscaparJson(fApodo.Trim())+"\",\"password\":\""+EscaparJson(fPass)+"\"}"
          : "{\"identifier\":\""+EscaparJson(fUsuario.Trim())+"\",\"password\":\""+EscaparJson(fPass)+"\"}";
        fPass=""; fPass2="";
        using(var req=new UnityWebRequest(url,"POST")){
            byte[] body=System.Text.Encoding.UTF8.GetBytes(json);
            req.uploadHandler=new UploadHandlerRaw(body); req.downloadHandler=new DownloadHandlerBuffer();
            req.SetRequestHeader("Content-Type","application/json");
            yield return req.SendWebRequest();
            authCargando=false;
            RespuestaAuth r=null; try{ r=JsonUtility.FromJson<RespuestaAuth>(req.downloadHandler.text); }catch{}
            if(r!=null&&r.requiresVerification){ modoRegistro=false; fPass=""; fPass2=""; authMsg=string.IsNullOrEmpty(r.message)?"Revisa tu Gmail para verificar la cuenta":r.message; yield break; }
            if(req.result==UnityWebRequest.Result.Success&&r!=null&&r.success&&!string.IsNullOrEmpty(r.token)){
                DHGuardarLocal("deadHorizon.authToken",r.token);
                if(r.user!=null){ AplicarCuenta(r.user); DHGuardarLocal("deadHorizon.authUser",JsonUtility.ToJson(r.user)); }
                fPass=""; fPass2=""; authMsg=""; screen=Pantalla.Lobby; SetCamaraLobby();
                StartCoroutine(CargarCuentaReal());
            } else authMsg=(r!=null&&!string.IsNullOrEmpty(r.error))?r.error:"No se pudo iniciar sesión. Revisa tus datos.";
        }
    }
    void EnviarAuth(){
        if(authCargando){ fPass=""; fPass2=""; return; }
        if(modoRegistro){
            if(string.IsNullOrEmpty(fGmail)||string.IsNullOrEmpty(fUsuario)||string.IsNullOrEmpty(fApodo)||string.IsNullOrEmpty(fPass)||string.IsNullOrEmpty(fPass2)){authMsg="Completa Gmail, Usuario, Apodo, Contraseña y Verificar contraseña";return;}
            string gm=fGmail.Trim().ToLower(); if(!gm.EndsWith("@gmail.com")&&!gm.EndsWith("@googlemail.com")&&!gm.EndsWith("@muse.ai")){authMsg="Escribe un Gmail o correo Muse válido";return;}
            if(fPass.Length<8){authMsg="La contraseña debe tener 8 o más caracteres";return;}
            if(fPass!=fPass2){authMsg="Las contraseñas no coinciden";return;}
        } else if(string.IsNullOrEmpty(fUsuario)||string.IsNullOrEmpty(fPass)){authMsg="Escribe tu Usuario y tu Contraseña";return;}
        StartCoroutine(Autenticar());
    }

    void Start()
    {
        string tok0=DHLeerLocal("deadHorizon.authToken"); if(!string.IsNullOrEmpty(tok0)&&tok0!="test-local") screen=Pantalla.Lobby;
        int pj; if(int.TryParse(DHLeerLocal("deadHorizon.personaje"),out pj)&&pj>=0&&pj<4) personaje=pj;
        texBlanca=Tex(Color.white);
        for(int bi=0;bi<29;bi++) bannerTex[bi]=Resources.Load<Texture2D>("Banners/banner"+(bi+1).ToString("00"));
        portadaPase=Resources.Load<Texture2D>("Portadas/pase"); portadaRuleta=Resources.Load<Texture2D>("Portadas/ruleta"); fondoLobby=Resources.Load<Texture2D>("FondoLobby");
        foreach(var n in new[]{"tienda","ruleta","pase","misiones","perfil","amigos","clan","logros","ranking","rango","estadisticas","mapa","cofres","inventario","armas","preset","especial","personaje","correo","ajustes","sonido","cambiar","iniciar"}) iconoTex[n]=Resources.Load<Texture2D>("Iconos/"+n);
        StartCoroutine(CargarCuentaReal());
        var luz=new GameObject("Luz"); var l=luz.AddComponent<Light>();
        l.type=LightType.Directional; l.intensity=1.45f; l.shadows=LightShadows.Soft; luzRef=l;
        RenderSettings.fog=true; RenderSettings.fogColor=new Color(.88f,.58f,.42f); RenderSettings.fogDensity=.006f; l.color=new Color(1f,.72f,.48f);
        luz.transform.rotation=Quaternion.Euler(28,-38,0);
        RenderSettings.ambientLight=new Color(.58f,.6f,.58f); Application.targetFrameRate=45; CrearTexturas();
        // suelo plaza con franjas
        var suelo=GameObject.CreatePrimitive(PrimitiveType.Plane);
        suelo.transform.localScale=new Vector3(10,1,10); Pintar(suelo,new Color(.18f,.32f,.34f));
        for(int i=-4;i<=4;i++){
            var linea=GameObject.CreatePrimitive(PrimitiveType.Cube);
            linea.transform.position=new Vector3(i*4,.02f,6); linea.transform.localScale=new Vector3(.12f,.04f,30);
            Pintar(linea,new Color(.35f,.62f,.66f));
        }
        // ciudad apocaliptica de fondo con ventanas encendidas
        var rnd=new System.Random(11);
        for(int i=0;i<34;i++)
        {
            float x=-46+i*2.8f+(float)rnd.NextDouble()*1.4f;
            float z=18+(float)rnd.NextDouble()*22;
            float h=6+(float)rnd.NextDouble()*17, w=2.4f+(float)rnd.NextDouble()*2.6f;
            var b=GameObject.CreatePrimitive(PrimitiveType.Cube);
            b.transform.position=new Vector3(x,h/2,z); b.transform.localScale=new Vector3(w,h,w);
            float t=.16f+(float)rnd.NextDouble()*.16f;
            Pintar(b,new Color(t*.8f,t,t*1.25f));
            for(int v=0;v<7;v++)
            {
                var ven=GameObject.CreatePrimitive(PrimitiveType.Cube);
                ven.transform.position=new Vector3(x-w/3+(float)rnd.NextDouble()*w*.66f,1.5f+(float)rnd.NextDouble()*(h-2.5f),z-w/2-.03f);
                ven.transform.localScale=new Vector3(.28f,.4f,.05f);
                Pintar(ven,rnd.NextDouble()>.45?new Color(1f,.72f,.3f):new Color(.55f,.85f,.9f));
            }
        }
        // edificios laterales cercanos y escombros
        for(int i=0;i<16;i++)
        {
            var b=GameObject.CreatePrimitive(PrimitiveType.Cube);
            float x=(i%2==0?-1:1)*(13+(float)rnd.NextDouble()*22), z=-6+(float)rnd.NextDouble()*26;
            float h=3+(float)rnd.NextDouble()*8;
            b.transform.position=new Vector3(x,h/2,z);
            b.transform.localScale=new Vector3(3+(float)rnd.NextDouble()*4,h,3+(float)rnd.NextDouble()*4);
            Pintar(b,new Color(.3f,.3f,.28f));
            var techo=GameObject.CreatePrimitive(PrimitiveType.Cube);
            techo.transform.position=new Vector3(x,h+.18f,z); techo.transform.localScale=new Vector3(b.transform.localScale.x+.5f,.36f,b.transform.localScale.z+.5f);
            Pintar(techo,new Color(.18f,.16f,.15f));
            var puerta=GameObject.CreatePrimitive(PrimitiveType.Cube);
            puerta.transform.position=new Vector3(x,.95f,z-(x<0?-1:1)*0+ (z>0?-b.transform.localScale.z/2-.04f:b.transform.localScale.z/2+.04f));
            puerta.transform.localScale=new Vector3(.95f,1.9f,.08f); Pintar(puerta,new Color(.25f,.14f,.08f));
            var antena=GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            antena.transform.position=new Vector3(x+1,h+1.6f,z); antena.transform.localScale=new Vector3(.05f,3.2f,.05f);
            Pintar(antena,new Color(.12f,.12f,.14f));
            for(int v=0;v<6;v++){ var ven=GameObject.CreatePrimitive(PrimitiveType.Cube);
                ven.transform.position=new Vector3(x-1.2f+(v%3)*1.2f,1.8f+(v/3)*2.2f,z-b.transform.localScale.z/2-.04f);
                ven.transform.localScale=new Vector3(.55f,.75f,.06f);
                Pintar(ven,v%2==0?new Color(1f,.72f,.3f):new Color(.5f,.8f,.88f)); }
        }
        // farolas con luz calida y coches abandonados (props 3D)
        for(int i=0;i<8;i++){ float x=-21+i*6;
            var poste=GameObject.CreatePrimitive(PrimitiveType.Cylinder); poste.transform.position=new Vector3(x,2.2f,8.5f); poste.transform.localScale=new Vector3(.09f,4.4f,.09f); Pintar(poste,new Color(.12f,.13f,.15f));
            var foco=GameObject.CreatePrimitive(PrimitiveType.Sphere); foco.transform.position=new Vector3(x,4.5f,8.5f); foco.transform.localScale=Vector3.one*.42f; Pintar(foco,new Color(1f,.8f,.45f)); }
        for(int i=0;i<5;i++){ float x=-16+i*8.5f, z=12+(i%2)*5;
            var carro=new GameObject("Carro"); carro.transform.position=new Vector3(x,0,z); carro.transform.rotation=Quaternion.Euler(0,i*23,0);
            Parte(PrimitiveType.Cube,carro.transform,new Vector3(0,.55f,0),new Vector3(3.6f,.7f,1.7f),new Color(.45f,.18f,.14f));
            Parte(PrimitiveType.Cube,carro.transform,new Vector3(-.2f,1.15f,0),new Vector3(1.9f,.6f,1.55f),new Color(.16f,.22f,.28f));
            foreach(var wx in new[]{-1.25f,1.25f}) foreach(var wz in new[]{-0.85f,0.85f})
                Parte(PrimitiveType.Cylinder,carro.transform,new Vector3(wx,.38f,wz),new Vector3(.75f,.22f,.75f),new Color(.06f,.06f,.07f),new Vector3(90,0,0)); }
        for(int i=0;i<22;i++)
        {
            var r=GameObject.CreatePrimitive(PrimitiveType.Cube);
            r.transform.position=new Vector3((float)rnd.NextDouble()*36-18,.18f,(float)rnd.NextDouble()*20-4);
            r.transform.localScale=new Vector3(.5f+(float)rnd.NextDouble(),.35f,.5f);
            r.transform.rotation=Quaternion.Euler(0,(float)rnd.NextDouble()*90,0);
            Pintar(r,new Color(.42f,.4f,.36f));
        }
        // props apocalipticos: cajas, barriles, conos, barreras, estrellas
        for(int i=0;i<10;i++){ float x=-20+i*4.4f;
            var caja=GameObject.CreatePrimitive(PrimitiveType.Cube); caja.transform.position=new Vector3(x,.45f,10.5f); caja.transform.localScale=new Vector3(.9f,.9f,.9f); caja.transform.rotation=Quaternion.Euler(0,i*17,0); Pintar(caja,new Color(.45f,.32f,.16f));
            var barril=GameObject.CreatePrimitive(PrimitiveType.Cylinder); barril.transform.position=new Vector3(x+1.6f,.55f,11.5f); barril.transform.localScale=new Vector3(.62f,1.1f,.62f); Pintar(barril,i%2==0?new Color(.6f,.22f,.12f):new Color(.16f,.34f,.4f));
            var cono=GameObject.CreatePrimitive(PrimitiveType.Cylinder); cono.transform.position=new Vector3(x+.8f,.35f,7.2f); cono.transform.localScale=new Vector3(.45f,.7f,.45f); Pintar(cono,new Color(.95f,.45f,.1f)); }
        for(int i=0;i<60;i++){ var est=GameObject.CreatePrimitive(PrimitiveType.Sphere); est.transform.position=new Vector3((float)rnd.NextDouble()*90-45,14+(float)rnd.NextDouble()*16,44); est.transform.localScale=Vector3.one*.14f; Pintar(est,Color.white); }
        // luna
        var luna=GameObject.CreatePrimitive(PrimitiveType.Sphere);
        luna.transform.position=new Vector3(17,15,42); luna.transform.localScale=Vector3.one*3.4f;
        Pintar(luna,new Color(.95f,.93f,.82f));
        if(fondoLobby!=null){ var fondo=GameObject.CreatePrimitive(PrimitiveType.Quad); fondo.name="FondoLobby"; fondo.transform.position=new Vector3(0,9,46); fondo.transform.rotation=Quaternion.Euler(0,180,0); fondo.transform.localScale=new Vector3(96,34,1); var matFondo=Resources.Load<Material>("DHUnlitTex"); if(matFondo==null) matFondo=Resources.Load<Material>("DHUnlit"); var fm=new Material(matFondo); fm.mainTexture=fondoLobby; var fr=fondo.GetComponent<Renderer>(); fr.sharedMaterial=fm; fr.shadowCastingMode=UnityEngine.Rendering.ShadowCastingMode.Off; fr.receiveShadows=false; var fc=fondo.GetComponent<Collider>(); if(fc) Destroy(fc); }
        jugador=new GameObject("Jugador");
        ConstruirPersonaje();
        var plataforma=GameObject.CreatePrimitive(PrimitiveType.Cylinder);
        plataforma.transform.position=new Vector3(0,.07f,0); plataforma.transform.localScale=new Vector3(2.7f,.14f,2.7f);
        Pintar(plataforma,new Color(.1f,.42f,.48f));
        var anillo=GameObject.CreatePrimitive(PrimitiveType.Cylinder);
        anillo.transform.position=new Vector3(0,.05f,0); anillo.transform.localScale=new Vector3(3.1f,.05f,3.1f);
        Pintar(anillo,new Color(1f,.75f,.15f));
        camaraObj=new GameObject("Camara");
        var cam=camaraObj.AddComponent<Camera>();
        cam.clearFlags=CameraClearFlags.Skybox; cam.backgroundColor=new Color(.96f,.6f,.36f); cam.farClipPlane=120f; cam.nearClipPlane=.1f;
        camaraObj.AddComponent<AudioListener>();
        // Toda la escenografia del lobby va a un grupo: en partida se apaga
        // para que solo se vea el mapa original recreado.
        lobbyRoot=new GameObject("EscenografiaLobby");
        var raices=new System.Collections.Generic.List<GameObject>();
        foreach(var go in UnityEngine.SceneManagement.SceneManager.GetActiveScene().GetRootGameObjects()) raices.Add(go);
        foreach(var go in raices){
            if(go==gameObject||go==jugador||go==camaraObj||go==lobbyRoot||go.name=="Luz") continue;
            go.transform.SetParent(lobbyRoot.transform,true);
        }
        AplicarGraficos(); CrearAudioYParticulas(); SetCamaraLobby();
    }

    void SetCamaraLobby()
    {
        LimpiarZombies();
        if(lobbyRoot) lobbyRoot.SetActive(true);
        if(mapaRoot) mapaRoot.SetActive(false);
        RenderSettings.fogDensity=.008f;
        camaraObj.transform.position=new Vector3(0,1.95f,-6.9f);
        camaraObj.GetComponent<Camera>().backgroundColor=new Color(.96f,.6f,.36f);
        camaraObj.transform.LookAt(new Vector3(0,1.15f,0));
        jugador.transform.position=new Vector3(0,.18f,0);
        jugador.transform.rotation=Quaternion.Euler(0,180,0);
        jugador.transform.localScale=Vector3.one*1.34f;
    }

    void StartMatch(){ if(cargandoPartida||screen==Pantalla.Partida||screen==Pantalla.Login) return; string tok=DHLeerLocal("deadHorizon.authToken"); if(string.IsNullOrEmpty(tok)||tok=="test-local"){ screen=Pantalla.Login; authMsg="Inicia sesión para jugar"; return; } StartCoroutine(StartMatchCo()); }
    IEnumerator StartMatchCo()
    {
        cargandoPartida=true; screen=Pantalla.Partida; aviso="Cargando partida..."; yield return null; yield return null;
        foreach(var z in zombies) Destroy(z);
        LimpiarZombies(); tiempoPartida=0f; cofresAbiertos.Clear(); emote=""; corriendo=false; enSalto=false; saltoY=0;
        vida=100; energia=100f; municion=Armamento.Stats[arma].cargador; cooldown=0; recargaT=0; bajas=0; oleada=1; spawnTimer=0; victoria=false; especialUsos=2;
        jugador.transform.localScale=Vector3.one;
        ConstruirMapaOriginal(); IniciarSupervivenciaV264();
        if(lobbyRoot) lobbyRoot.SetActive(false);
        if(mapaRoot) mapaRoot.SetActive(true);
        RenderSettings.fogDensity=.0038f; RenderSettings.fogColor=new Color(.88f,.58f,.42f);
        camaraObj.GetComponent<Camera>().farClipPlane=340f;
        jugador.transform.position=new Vector3(0,0,16); // Base Central del mapa original
        jugador.transform.rotation=Quaternion.Euler(0,0,0);
        ActualizarSectores(jugador.transform.position);
        aviso=modo==1||modo==2?"Mapa original · multijugador Unity en preparación (sala local)":"Mapa original · Base Central"; Sonido("ui",.5f,1.1f);
        spawnTimer=.9f; cargandoPartida=false; screen=Pantalla.Partida;
    }

    void Recargar()
    {
        var st=Armamento.Stats[arma];
        if(recargaT<=0 && municion<st.cargador){ recargaT=st.recarga; Sonido("recarga",.55f); }
    }

    void Disparar(ArmaStats st, Vector3 p)
    {
        municion--; cooldown=st.cadencia; retroceso=1f;
        Vector3 origen=p+Vector3.up*1.25f+jugador.transform.forward*.55f;
        Sonido("disparo",st.perdigones>1?.95f:.75f,Random.Range(.94f,1.06f));
        Efecto(origen,new Color(1f,.62f,.16f,.95f),14,3.2f,.07f);
        int mejor=-1; float md=st.alcance;
        for(int i=0;i<zombies.Count;i++){ if(zombieMuerte[i]>0) continue; Vector3 zp=zombies[i].transform.position+Vector3.up*1.1f; float d=Vector3.Distance(p,zombies[i].transform.position); if(d<md&&!LineaBloqueada(origen,zp)){md=d;mejor=i;} }
        if(mejor<0){ Trazadora(origen,origen+jugador.transform.forward*Mathf.Min(28f,st.alcance),new Color(1f,.82f,.35f,.85f)); return; }
        Vector3 destino=zombies[mejor].transform.position+Vector3.up*1.15f;
        Trazadora(origen,destino,new Color(1f,.82f,.35f,.9f));
        Efecto(destino,new Color(.62f,.08f,.06f,.95f),18,2.4f,.075f);
        Sonido("impacto",.5f,Random.Range(.9f,1.1f));
        float dano=st.dano*st.perdigones*Mathf.Lerp(1f,st.perdigones>1?.35f:.7f,md/st.alcance);
        zombieVida[mejor]-=dano; if(mejor<zombieGolpe.Count) zombieGolpe[mejor]=1f;
        if(zombieVida[mejor]<=0 && zombieMuerte[mejor]<=0){ zombieMuerte[mejor]=0.001f; bajas++; if(bajas%8==0) oleada++; Efecto(destino,new Color(.45f,.75f,.25f,.9f),26,3f,.09f); Sonido("zombie",.55f,.72f); }
    }

    void SpawnZombie()
    {
        var z=new GameObject("Zombie");
        Parte(PrimitiveType.Cylinder,z.transform,new Vector3(.2f,.02f,-.1f),new Vector3(1.05f,.03f,.75f),new Color(.1f,.08f,.07f));
        float a=Random.Range(0,Mathf.PI*2);
        Vector3 spawn=jugador.transform.position+new Vector3(Mathf.Cos(a)*22,0,Mathf.Sin(a)*22);
        foreach(var sp in SpawnsOriginales)
            if(Vector3.Distance(sp,jugador.transform.position)>18f&&Vector3.Distance(sp,jugador.transform.position)<70f){ spawn=sp; break; }
        z.transform.position=ResolverColisiones(spawn,.42f,0f);
        Color pielZ=new Color(.42f,.68f,.32f), ropaZ=new Color(.24f,.3f,.2f);
        var zpL=Parte(PrimitiveType.Capsule,z.transform,new Vector3(-.16f,.48f,0),new Vector3(.24f,.5f,.26f),new Color(.2f,.2f,.18f),default(Vector3),"zpL");
        var zpR=Parte(PrimitiveType.Capsule,z.transform,new Vector3(.16f,.48f,0),new Vector3(.24f,.5f,.26f),new Color(.2f,.2f,.18f),default(Vector3),"zpR");
        Parte(PrimitiveType.Capsule,z.transform,new Vector3(0,1.18f,0),new Vector3(.6f,.48f,.4f),ropaZ);
        var zbL=Parte(PrimitiveType.Capsule,z.transform,new Vector3(-.42f,1.25f,.3f),new Vector3(.18f,.42f,.18f),pielZ,new Vector3(75,0,15),"zbL");
        var zbR=Parte(PrimitiveType.Capsule,z.transform,new Vector3(.42f,1.25f,.3f),new Vector3(.18f,.42f,.18f),pielZ,new Vector3(75,0,-15),"zbR");
        Parte(PrimitiveType.Sphere,z.transform,new Vector3(0,1.82f,0),new Vector3(.44f,.5f,.44f),pielZ);
        Parte(PrimitiveType.Sphere,z.transform,new Vector3(-.1f,1.86f,.21f),new Vector3(.07f,.07f,.04f),new Color(.9f,.1f,.08f));
        Parte(PrimitiveType.Sphere,z.transform,new Vector3(.1f,1.86f,.21f),new Vector3(.07f,.07f,.04f),new Color(.9f,.1f,.08f));
        Parte(PrimitiveType.Cube,z.transform,new Vector3(.12f,1.25f,.22f),new Vector3(.3f,.42f,.05f),new Color(.55f,.08f,.06f));
        Parte(PrimitiveType.Cube,z.transform,new Vector3(0,1.62f,.2f),new Vector3(.3f,.1f,.08f),new Color(.4f,.06f,.05f));
        // detalle zombie: mandibula, dientes, garras, ropa rota, heridas, pelo
        int variante=Random.Range(0,3);
        Parte(PrimitiveType.Cube,z.transform,new Vector3(0,1.56f,.24f),new Vector3(.24f,.07f,.14f),pielZ,new Vector3(18,0,0));
        for(int d=-2;d<=2;d++) Parte(PrimitiveType.Cube,z.transform,new Vector3(d*.055f,1.63f,.27f),new Vector3(.035f,.07f,.03f),new Color(.92f,.9f,.78f));
        foreach(var sx in new[]{-1f,1f}) for(int g=0;g<3;g++)
            Parte(PrimitiveType.Cube,z.transform,new Vector3(sx*.42f+(g-1)*.06f,1.02f,.62f),new Vector3(.035f,.16f,.035f),new Color(.85f,.82f,.7f),new Vector3(35,0,(g-1)*14));
        Parte(PrimitiveType.Cube,z.transform,new Vector3(-.18f,1.05f,.23f),new Vector3(.22f,.3f,.04f),pielZ,new Vector3(0,0,12)); // roto
        Parte(PrimitiveType.Sphere,z.transform,new Vector3(.2f,1.9f,.16f),new Vector3(.16f,.12f,.08f),new Color(.5f,.06f,.05f)); // herida cabeza
        Parte(PrimitiveType.Sphere,z.transform,new Vector3(-.14f,2.04f,-.05f),new Vector3(.3f,.14f,.3f),new Color(.12f,.1f,.08f)); // pelo
        if(variante==0) Parte(PrimitiveType.Cube,z.transform,new Vector3(0,1.3f,.24f),new Vector3(.44f,.12f,.04f),new Color(.6f,.1f,.08f)); // banda sangre
        if(variante==1){ z.transform.localScale=Vector3.one*1.18f; Parte(PrimitiveType.Capsule,z.transform,new Vector3(0,1.25f,0),new Vector3(.78f,.5f,.5f),ropaZ); } // bruto
        if(variante==2){ z.transform.localScale=Vector3.one*.88f; } // rapido chico
        zombies.Add(z); zombieVida.Add(30+oleada*10); zombieMuerte.Add(0f); zombieFase.Add(Random.Range(0f,6.28f));
        zombieExtremidades.Add(new[]{zpL.transform,zpR.transform,zbL.transform,zbR.transform}); zombieGolpe.Add(0f); zombieAtaque.Add(0f);
    }


    void GuardarArma(bool guardar){
        armaGuardada=guardar;
        if(rifleObj==null) return;
        if(guardar){ rifleObj.transform.localPosition=new Vector3(.12f,1.3f,-.42f); rifleObj.transform.localRotation=Quaternion.Euler(0,0,55); }
        else { rifleObj.transform.localPosition=new Vector3(.02f,1.22f,.42f); rifleObj.transform.localRotation=Quaternion.Euler(0,-18,18); }
    }
    void AnimarPersonaje(float velocidad){
        if(cuerpo==null||huesos.Count<6) return;
        float t=Time.time;
        Transform pL=huesos["piernaL"],pR=huesos["piernaR"],bL=huesos["brazoL"],bR=huesos["brazoR"],cab=huesos["cabeza"],tor=huesos["torso"];
        // base idle: respiracion
        float resp=Mathf.Sin(t*2f)*.02f;
        tor.localPosition=new Vector3(0,1.18f+resp,0);
        cab.localRotation=Quaternion.Euler(Mathf.Sin(t*1.3f)*3f,Mathf.Sin(t*.7f)*8f,0);
        pL.localRotation=Quaternion.identity; pR.localRotation=Quaternion.identity;
        bL.localRotation=Quaternion.Euler(55,0,25); bR.localRotation=Quaternion.Euler(65,0,-30);
        if(emoteT>0){
            emoteT-=Time.deltaTime; GuardarArma(true);
            if(emote=="saludar"){ bR.localRotation=Quaternion.Euler(0,0,160+Mathf.Sin(t*10f)*35f); cab.localRotation=Quaternion.Euler(0,0,Mathf.Sin(t*5f)*6f); }
            else if(emote=="bailar"){ cuerpo.transform.localRotation=Quaternion.Euler(0,Mathf.Sin(t*6f)*40f,Mathf.Sin(t*12f)*8f); bL.localRotation=Quaternion.Euler(0,0,140+Mathf.Sin(t*12f)*40f); bR.localRotation=Quaternion.Euler(0,0,-140-Mathf.Cos(t*12f)*40f); pL.localRotation=Quaternion.Euler(Mathf.Sin(t*12f)*35f,0,0); pR.localRotation=Quaternion.Euler(-Mathf.Sin(t*12f)*35f,0,0); }
            else if(emote=="pose"){ bL.localRotation=Quaternion.Euler(20,0,120); bR.localRotation=Quaternion.Euler(-30,0,-70); cab.localRotation=Quaternion.Euler(-8,20,0); tor.localRotation=Quaternion.Euler(0,18,4); }
            else if(emote=="girar"){ cuerpo.transform.localRotation=Quaternion.Euler(0,t*360f,0); bL.localRotation=Quaternion.Euler(0,0,90); bR.localRotation=Quaternion.Euler(0,0,-90); }
            if(emoteT<=0){ emote=""; cuerpo.transform.localRotation=Quaternion.identity; tor.localRotation=Quaternion.identity; GuardarArma(false); }
            return;
        }
        cuerpo.transform.localRotation=Quaternion.identity; tor.localRotation=Quaternion.identity;
        bool moviendo=velocidad>.15f;
        if(enSalto){ GuardarArma(true); pL.localRotation=Quaternion.Euler(-25,0,6); pR.localRotation=Quaternion.Euler(18,0,-6); bL.localRotation=Quaternion.Euler(0,0,80); bR.localRotation=Quaternion.Euler(0,0,-80); }
        else if(moviendo){
            float f=corriendo?13f:9f, amp=corriendo?55f:38f, sw=Mathf.Sin(t*f)*amp;
            pL.localRotation=Quaternion.Euler(sw,0,0); pR.localRotation=Quaternion.Euler(-sw,0,0);
            if(corriendo){ GuardarArma(true); bL.localRotation=Quaternion.Euler(-sw*.8f,0,12); bR.localRotation=Quaternion.Euler(sw*.8f,0,-12); tor.localRotation=Quaternion.Euler(14,0,0); }
            else { GuardarArma(false); bL.localRotation=Quaternion.Euler(55+sw*.25f,0,25); bR.localRotation=Quaternion.Euler(65-sw*.25f,0,-30); }
        } else GuardarArma(false);
        if(apuntando && !armaGuardada){ bL.localRotation=Quaternion.Euler(85,0,8); bR.localRotation=Quaternion.Euler(85,0,-8); cab.localRotation=Quaternion.Euler(4,0,0); if(rifleObj) rifleObj.transform.localRotation=Quaternion.Euler(0,0,retroceso*-7f); }
        else if(retroceso>0 && rifleObj && !armaGuardada) rifleObj.transform.localRotation=Quaternion.Euler(0,-18,18-retroceso*10f);
        if(recargaT>0 && rifleObj && !armaGuardada) rifleObj.transform.localRotation=Quaternion.Euler(35,0,30);
        retroceso=Mathf.Max(0f,retroceso-Time.deltaTime*7f);
    }
    void IniciarEmote(string e){ emote=e; emoteT=e=="bailar"?3.2f:2.2f; aviso="Animacion: "+e; }

    void Update()
    {
        ActualizarEfectos();
        if(Time.deltaTime>0) fpsSuave=fpsSuave<=0?1f/Time.deltaTime:Mathf.Lerp(fpsSuave,1f/Time.deltaTime,.05f);
        mostrarFps=true; NotificarAuthHtml();
        if(ruletaTimer>0) ruletaTimer-=Time.deltaTime;
        if(screen==Pantalla.Lobby){ if(emote!="girar") jugador.transform.rotation=Quaternion.Euler(0,180+Mathf.Sin(Time.time*.6f)*16f,0);
            jugador.transform.position=new Vector3(0,.18f+Mathf.Abs(Mathf.Sin(Time.time*(emote=="bailar"?6f:2f)))*(emote=="bailar"?.16f:.03f),0); AnimarPersonaje(0); }
        if(screen!=Pantalla.Partida||cargandoPartida) return;
        Vector3 mov=new Vector3(Input.GetAxis("Horizontal")+joy.x,0,Input.GetAxis("Vertical")+joy.y);
        if(mov.magnitude>1) mov.Normalize();
        if(corriendo&&mov.magnitude>.1f){ energia=Mathf.Max(0f,energia-Time.deltaTime*13f); if(energia<=0f) corriendo=false; }
        else energia=Mathf.Min(100f,energia+Time.deltaTime*9f);
        float velMov=(corriendo?9.5f:6f)*(.75f+sensibilidad*.5f); jugador.transform.position+=mov*velMov*Time.deltaTime;
        if(Input.GetKeyDown(KeyCode.LeftShift)) corriendo=!corriendo;
        GuardarArma(corriendo||enSalto);
        if((Input.GetKeyDown(KeyCode.J)||Input.GetKeyDown(KeyCode.LeftControl))&&!enSalto){enSalto=true;saltoV=5.2f;}
        if(enSalto){ saltoY+=saltoV*Time.deltaTime; saltoV-=13f*Time.deltaTime; if(saltoY<=0){saltoY=0;enSalto=false;} }
        var p=jugador.transform.position;
        p=ResolverColisiones(p,.45f,saltoY);
        p.y=saltoY+(mov.magnitude>.1f&&!enSalto?Mathf.Abs(Mathf.Sin(Time.time*(corriendo?13f:9f)))*(corriendo?.14f:.09f):0);
        jugador.transform.position=p;
        sectorTimer-=Time.deltaTime;
        if(sectorTimer<=0){ sectorTimer=.6f; ActualizarSectores(p); }
        if(mov.magnitude>.1f) jugador.transform.rotation=Quaternion.LookRotation(mov);
        AnimarPersonaje(mov.magnitude);
        ActualizarSupervivenciaV264(p,mov);
        camaraObj.transform.position=p+(apuntando?new Vector3(1.1f,3.1f,-4.2f):new Vector3(0,6.4f,-7.2f));
        camaraObj.transform.LookAt(p+Vector3.up*1.15f);
        spawnTimer-=Time.deltaTime;
        if(spawnTimer<=0 && zombies.Count<4+oleada*2){ SpawnZombie(); spawnTimer=1.6f; }
        for(int i=zombies.Count-1;i>=0;i--)
        {
            var z=zombies[i]; if(z==null){zombies.RemoveAt(i);zombieVida.RemoveAt(i);zombieMuerte.RemoveAt(i);zombieFase.RemoveAt(i);zombieExtremidades.RemoveAt(i);zombieGolpe.RemoveAt(i);zombieAtaque.RemoveAt(i);continue;}
            if(zombieMuerte[i]>0){ zombieMuerte[i]+=Time.deltaTime; float k=Mathf.Clamp01(zombieMuerte[i]*2.2f);
                z.transform.rotation=Quaternion.Euler(-88f*k,z.transform.eulerAngles.y,0);
                z.transform.position=new Vector3(z.transform.position.x,.25f*k-Mathf.Max(0f,zombieMuerte[i]-.8f)*.8f,z.transform.position.z);
                if(zombieMuerte[i]>1.6f){Destroy(z);zombies.RemoveAt(i);zombieVida.RemoveAt(i);zombieMuerte.RemoveAt(i);zombieFase.RemoveAt(i);zombieExtremidades.RemoveAt(i);zombieGolpe.RemoveAt(i);zombieAtaque.RemoveAt(i);} continue; }
            Vector3 objetivo=ObjetivoZombie(z.transform.position,p); Vector3 dir=objetivo-z.transform.position; dir.y=0;
            float zvel=(z.transform.localScale.x>1.1f?1.25f:(z.transform.localScale.x<.95f?2.5f:1.7f))+oleada*.12f;
            if(i<zombieGolpe.Count) zombieGolpe[i]=Mathf.Max(0f,zombieGolpe[i]-Time.deltaTime*4f);
            Vector3 paso=dir.normalized*zvel*Time.deltaTime*(i<zombieGolpe.Count?1f-zombieGolpe[i]*.65f:1f);
            Vector3 intento=ResolverColisiones(z.transform.position+paso,.42f,0f);
            if(Vector3.Distance(intento,z.transform.position)<paso.magnitude*.25f&&dir.magnitude>2f){
                Vector3 tangente=new Vector3(-dir.normalized.z,0,dir.normalized.x)*((i%2==0)?1f:-1f);
                intento=ResolverColisiones(z.transform.position+tangente*zvel*Time.deltaTime,.42f,0f);
            }
            z.transform.position=intento;
            var zp=ResolverColisiones(z.transform.position,.42f,0f);
            z.transform.position=new Vector3(zp.x,Mathf.Abs(Mathf.Sin(Time.time*7f+zombieFase[i]))*.07f,zp.z);
            if(dir.magnitude>.1f) z.transform.rotation=Quaternion.LookRotation(dir);
            Transform zpL=null,zpR=null,zbL=null,zbR=null;
            if(i<zombieExtremidades.Count&&zombieExtremidades[i]!=null&&zombieExtremidades[i].Length==4){ zpL=zombieExtremidades[i][0]; zpR=zombieExtremidades[i][1]; zbL=zombieExtremidades[i][2]; zbR=zombieExtremidades[i][3]; }
            float zsw=Mathf.Sin(Time.time*7f+zombieFase[i])*32f;
            if(zpL) zpL.localRotation=Quaternion.Euler(zsw,0,0); if(zpR) zpR.localRotation=Quaternion.Euler(-zsw,0,0);
            bool ataca=dir.magnitude<2.2f; bool atacaBarricada=objetivo==posBarricada;
            if(zbL) zbL.localRotation=Quaternion.Euler(ataca?95+Mathf.Sin(Time.time*14f)*35f:75+Mathf.Sin(Time.time*5f+zombieFase[i])*10f,0,15);
            if(zbR) zbR.localRotation=Quaternion.Euler(ataca?95-Mathf.Sin(Time.time*14f)*35f:75-Mathf.Sin(Time.time*5f+zombieFase[i])*10f,0,-15);
            if(i<zombieAtaque.Count) zombieAtaque[i]-=Time.deltaTime;
            if(atacaBarricada&&dir.magnitude<1.9f){ if(i<zombieAtaque.Count&&zombieAtaque[i]<=0f){ zombieAtaque[i]=.9f; vidaBarricada=Mathf.Max(0f,vidaBarricada-14f); ActualizarDefensaVisual(); Efecto(posBarricada+Vector3.up,new Color(.55f,.38f,.18f,.9f),12,2f,.07f); Sonido("impacto",.6f,.6f); if(vidaBarricada<=0f) aviso="¡Barricada rota! Los zombies entran a la base"; } }
            else if(dir.magnitude<1.4f){ vida-=8*Time.deltaTime; danoFlash=1f; if(i<zombieAtaque.Count&&zombieAtaque[i]<=0f){ zombieAtaque[i]=.9f; DanarJugadorZombie(); Sonido("impacto",.65f,.65f); } }
        }
        var st=Armamento.Stats[arma];
        cooldown-=Time.deltaTime;
        if(recargaT>0){ recargaT-=Time.deltaTime; if(recargaT<=0) municion=st.cargador; }
        else
        {
            bool quiere=disparando||(st.auto?Input.GetKey(KeyCode.Space):Input.GetKeyDown(KeyCode.Space));
            disparando=false;
            if(quiere && cooldown<=0){ if(municion>0) Disparar(st,p); else Recargar(); }
            if(Input.GetKeyDown(KeyCode.R)) Recargar();
        }
        if(Input.GetKeyDown(KeyCode.E)) InteractuarMapa(p);
        if(vida<=0){ victoria=false; if(causaMuerte=="") causaMuerte="zombies"; screen=Pantalla.Fin; }
        int metaBajas=modo==3?24:modo==4?32:16;
        if(bajas>=metaBajas||(modo==4&&tiempoPartida>=240f&&combustibleGenerador>0f)){ victoria=true; screen=Pantalla.Fin; }
    }

    // ---------- GUI 1600x900 escalada ----------
    void Styles()
    {
        if(estilosListos) return; estilosListos=true;
        titulo=new GUIStyle(GUI.skin.label){fontSize=40,fontStyle=FontStyle.Bold,alignment=TextAnchor.MiddleCenter};
        titulo.normal.textColor=Color.white;
        texto=new GUIStyle(GUI.skin.label){fontSize=24,alignment=TextAnchor.MiddleLeft};
        texto.normal.textColor=Color.white;
        textoChico=new GUIStyle(texto){fontSize=19};
        centrado=new GUIStyle(texto){alignment=TextAnchor.MiddleCenter,fontStyle=FontStyle.Bold};
        boton=new GUIStyle(GUI.skin.button){fontSize=25,fontStyle=FontStyle.Bold,alignment=TextAnchor.MiddleCenter};
        boton.normal.background=texBlanca; boton.hover.background=texBlanca; boton.active.background=texBlanca;
        boton.normal.textColor=Color.white; boton.hover.textColor=Color.white; boton.active.textColor=Color.white;
        botonAmarillo=new GUIStyle(boton){fontSize=44};
        botonAmarillo.normal.textColor=new Color(.12f,.09f,.02f);
        botonAmarillo.hover.textColor=new Color(.12f,.09f,.02f);
        botonAmarillo.active.textColor=new Color(.12f,.09f,.02f); estiloBtn=new GUIStyle(centrado){wordWrap=false}; estiloIcono=new GUIStyle(centrado){fontSize=34}; estiloIcono.normal.textColor=new Color(.45f,.9f,1f); estiloIconoTxt=new GUIStyle(centrado){alignment=TextAnchor.MiddleLeft,fontSize=27}; estiloIconoTxt.normal.textColor=Color.white; estiloAmarillo=new GUIStyle(centrado){fontSize=44}; estiloAmarillo.normal.textColor=new Color(.12f,.09f,.02f);
    }
    void Rect(float x,float y,float w,float h,Color c)
    { GUI.color=c; GUI.DrawTexture(new UnityEngine.Rect(x,y,w,h),texBlanca); GUI.color=Color.white; }
    void RR(float x,float y,float w,float h,Color c,float r)
    { GUI.DrawTexture(new UnityEngine.Rect(x,y,w,h),texBlanca,ScaleMode.StretchToFill,true,0f,c,Vector4.zero,new Vector4(r,r,r,r)); }
    void Full(Color c){ Rect(-ox-curDx-2,-oy-2,1600+2*ox+4,900+2*oy+4,c); }
    void Ancla(int lado)
    {
        curDx=lado<0?-ox+safeL:(lado>0?ox-safeR:0f);
        GUI.matrix=baseM*Matrix4x4.Translate(new Vector3(curDx,0,0));
    }
    Vector2 ToGui(Vector2 sp){ return new Vector2((sp.x-gox)/gs-curDx,(UnityEngine.Screen.height-sp.y-goy)/gs); }
    bool Held(UnityEngine.Rect r)
    {
        if(Event.current.type!=EventType.Repaint) return false;
        if(Input.touchCount>0)
        {
            for(int i=0;i<Input.touchCount;i++)
            {
                var t=Input.GetTouch(i);
                if(t.phase==TouchPhase.Ended||t.phase==TouchPhase.Canceled) continue;
                if(r.Contains(ToGui(t.position))) return true;
            }
            return false;
        }
        return Input.GetMouseButton(0) && r.Contains(ToGui(Input.mousePosition));
    }
    void Barra(float x,float y,float w,float h,Color c)
    {
        Rect(x,y,w,h,c);
        Rect(x,y,w,2,new Color(1,1,1,.22f));
        Rect(x,y+h-3,w,3,new Color(0,0,0,.35f));
    }
    void Panel(float x,float y,float w,float h,Color c)
    {
        RR(x+2,y+6,w,h,new Color(0,0,0,.30f),16);
        RR(x,y,w,h,new Color(0,0,0,.65f),16);
        RR(x+2,y+2,w-4,h-4,c,14);
        RR(x+6,y+5,w-12,Mathf.Min(h*.3f,28f),new Color(1,1,1,.07f),10);
    }
    void DibujarBtn(float x,float y,float w,float h,string t,Color c,int fuente,bool hover,bool press)
    {
        float off=press?2f:0f, r=Mathf.Min(18f,Mathf.Max(10f,h*.32f));
        bool calido=c.r>.55f&&c.g>.3f&&c.b<.3f;
        Color acento=calido?new Color(1f,.72f,.18f):new Color(.25f,.85f,1f);
        Color baseC=Color.Lerp(c,new Color(.05f,.08f,.11f),.45f); baseC.a=Mathf.Max(c.a,.92f);
        if(press) baseC=Color.Lerp(baseC,Color.black,.25f); else if(hover) baseC=Color.Lerp(baseC,Color.white,.14f);
        RR(x,y+5,w,h,new Color(0,0,0,.38f),r);                                  // sombra suave
        RR(x,y+off,w,h,new Color(1,1,1,hover?.34f:.18f),r);                     // borde fino
        RR(x+1,y+off+1,w-2,h-2,baseC,r-1);                                      // cristal oscuro
        RR(x+5,y+off+3,w-10,h*.42f,new Color(1,1,1,.10f),Mathf.Max(3f,r-4f));  // brillo superior
        RR(x+10,y+off+h-5,w-20,3,acento,2);                                     // acento inferior
        estiloBtn.fontSize=fuente; estiloBtn.normal.textColor=Color.white;
        GUI.Label(new UnityEngine.Rect(x+4,y+off-2,w-8,h),t,estiloBtn);
    }
    bool Btn(float x,float y,float w,float h,string t,Color c,int fuente=25)
    {
        var rc=new UnityEngine.Rect(x,y,w,h);
        bool dentro=rc.Contains(Event.current.mousePosition);
        bool hover=dentro && !Input.touchSupported;
        bool press=dentro && Input.GetMouseButton(0);
        DibujarBtn(x,y,w,h,t,c,fuente,hover,press);
        return GUI.Button(rc,GUIContent.none,GUIStyle.none);
    }
    bool BtnAmarillo(float x,float y,float w,float h,string t)
    {
        var rc=new UnityEngine.Rect(x,y,w,h);
        bool dentro=rc.Contains(Event.current.mousePosition);
        bool hover=dentro && !Input.touchSupported, press=dentro && Input.GetMouseButton(0);
        float off=press?2f:0f, r=22f;
        RR(x,y+6,w,h,new Color(0,0,0,.42f),r);
        RR(x,y+off,w,h,new Color(1f,.9f,.55f,.95f),r);
        Color c=new Color(1f,.72f,.12f); if(press) c=Color.Lerp(c,Color.black,.18f); else if(hover) c=Color.Lerp(c,Color.white,.16f);
        RR(x+1,y+off+1,w-2,h-2,c,r-1);
        RR(x+6,y+off+4,w-12,h*.4f,new Color(1,1,1,.34f),16);
        RR(x+14,y+off+h-7,w-28,4,new Color(.35f,.18f,.02f,.55f),2);
        GUI.Label(new UnityEngine.Rect(x,y+off-2,w,h),t,estiloAmarillo);
        return GUI.Button(rc,GUIContent.none,GUIStyle.none);
    }
    bool BtnHold(float x,float y,float w,float h,string t,Color c,int fuente=25)
    {
        bool abajo=Held(new UnityEngine.Rect(x,y,w,h));
        DibujarBtn(x,y,w,h,t,c,fuente,false,abajo);
        return abajo;
    }
    bool BtnIcono(float x,float y,float w,float h,string icono,string t,Color c)
    {
        bool r=Btn(x,y,w,h,"",c);
        float chip=Mathf.Min(52f,h-12f);
        RR(x+10,y+(h-chip)/2,chip,chip,new Color(.25f,.85f,1f,.16f),14);
        RR(x+10,y+(h-chip)/2,chip,2,new Color(.25f,.85f,1f,.55f),1);
        Texture2D itex; string clave=t.ToLower();
        if(iconoTex.TryGetValue(clave,out itex)&&itex!=null) GUI.DrawTexture(new UnityEngine.Rect(x+14,y+h/2-chip/2+4,chip-8,chip-8),itex);
        else GUI.Label(new UnityEngine.Rect(x+10,y+(h-chip)/2,chip,chip),icono,estiloIcono);
        GUI.Label(new UnityEngine.Rect(x+72,y-2,w-76,h),t,estiloIconoTxt);
        return r;
    }
    void Lab(float x,float y,float w,float h,string t,GUIStyle s=null)
    { GUI.Label(new UnityEngine.Rect(x,y,w,h),t,s??texto); }

    // Cara completa distinguible por personaje (tarjetas, perfil, topbar)
    void CaraPersonaje(float x,float y,float t,int i)
    {
        Rect(x,y,t,t,paleta[i,2]);                                  // piel
        Rect(x,y,t,t*.32f,paleta[i,1]);                             // pelo
        if(i==1) Rect(x-t*.06f,y+t*.26f,t*1.12f,t*.1f,paleta[i,3]); // gorra Kai
        if(i==2) Rect(x+t*.82f,y+t*.2f,t*.22f,t*.75f,paleta[i,1]);  // coleta Aria
        if(i==3){ Rect(x-t*.18f,y+t*.34f,t*.2f,t*.12f,paleta[i,2]); Rect(x+t*.98f,y+t*.34f,t*.2f,t*.12f,paleta[i,2]); } // orejas Elfa
        Rect(x+t*.24f,y+t*.44f,t*.1f,t*.1f,Color.black);            // ojos
        Rect(x+t*.66f,y+t*.44f,t*.1f,t*.1f,Color.black);
        Rect(x+t*.2f,y+t*.38f,t*.18f,t*.045f,paleta[i,1]);          // cejas
        Rect(x+t*.62f,y+t*.38f,t*.18f,t*.045f,paleta[i,1]);
        Rect(x+t*.47f,y+t*.56f,t*.06f,t*.14f,paleta[i,2]);          // nariz
        Rect(x+t*.38f,y+t*.78f,t*.24f,t*.05f,new Color(.55f,.25f,.22f)); // boca
        Rect(x+t*.12f,y+t*.66f,t*.14f,t*.09f,new Color(.95f,.62f,.55f)); // mejillas
        Rect(x+t*.74f,y+t*.66f,t*.14f,t*.09f,new Color(.95f,.62f,.55f));
    }
    void TopBar()
    {
        Ancla(0);
        Barra(-ox,-oy,1600+2*ox,78+oy,new Color(.04f,.16f,.2f,.95f));
        Ancla(-1);
        // avatar + nombre + nivel
        Panel(12,8,440,62,new Color(.35f,.16f,.5f,.95f));
        CaraPersonaje(20,14,50,personaje);
        Lab(82,6,362,28,nombreCuenta.ToUpper()+"  NV."+nivel+"  "+personajes[personaje],new GUIStyle(texto){fontStyle=FontStyle.Bold,fontSize=23});
        Lab(82,36,362,24,estadoCuenta+(bannerEquipado>=0?" · "+bannerNombres[bannerEquipado]:""),textoChico);
        Ancla(0);
        // monedas y oro centro
        Panel(560,14,230,50,new Color(.06f,.1f,.12f,.9f));
        Rect(578,26,26,26,new Color(1f,.72f,.12f));
        Lab(614,22,165,34,monedas.ToString(),centrado);
        Panel(810,14,190,50,new Color(.06f,.1f,.12f,.9f));
        Rect(828,26,26,26,new Color(.3f,.75f,1f));
        Lab(862,22,125,34,oro.ToString(),centrado);
        Lab(610,84,380,26,"DEAD HORIZON · v265",new GUIStyle(textoChico){alignment=TextAnchor.MiddleCenter,fontStyle=FontStyle.Bold});
        Ancla(1);
        // iconos derecha funcionales
        if(Btn(1180,12,92,54,"CORREO",new Color(.1f,.3f,.38f),16)) screen=Pantalla.Correo;
        if(Btn(1284,12,92,54,"AMIGOS",new Color(.1f,.3f,.38f),16)) screen=Pantalla.Amigos;
        if(Btn(1388,12,92,54,"AJUSTES",new Color(.1f,.3f,.38f),16)){ pantallaAntesAjustes=screen; screen=Pantalla.Ajustes; }
        if(Btn(1492,12,92,54,sonido?"SONIDO":"MUDO",new Color(.1f,.3f,.38f),16)){ sonido=!sonido; AplicarGraficos(); if(audioAmb!=null){ if(sonido&&!audioAmb.isPlaying) audioAmb.Play(); if(!sonido) audioAmb.Stop(); } }
        Ancla(0);
    }

    void FondoPantalla(string t)
    {
        Ancla(0);
        Rect(-ox-2,78,1600+2*ox+4,822+oy+2,new Color(.05f,.13f,.16f,.98f));
        Rect(-ox-2,78,1600+2*ox+4,60,new Color(1,1,1,.03f));
        Lab(500,92,600,60,t,titulo);
        if(aviso!="") Lab(300,800,1000,34,aviso,new GUIStyle(centrado){fontSize=22});
        Ancla(-1);
        if(Btn(30,790,200,72,"VOLVER",new Color(.12f,.22f,.26f))){ if(screen==Pantalla.Ajustes&&pantallaAntesAjustes==Pantalla.Pausa){ screen=Pantalla.Pausa; } else { screen=Pantalla.Lobby; aviso=""; SetCamaraLobby(); } }
        Ancla(0);
    }

    void Lobby()
    {
        // menu izquierdo vertical (sin eventos, sin banners)
        Ancla(-1);
        float y=120;
        if(BtnIcono(24,y,252,66,"$","TIENDA",new Color(.08f,.2f,.24f,.94f))) screen=Pantalla.Tienda; y+=78;
        if(BtnIcono(24,y,252,66,"O","RULETA",new Color(.08f,.2f,.24f,.94f))) screen=Pantalla.Ruleta; y+=78;
        if(BtnIcono(24,y,252,66,"P","PASE",new Color(.08f,.2f,.24f,.94f))) screen=Pantalla.Pase; y+=78;
        if(BtnIcono(24,y,252,66,"=","MISIONES",new Color(.08f,.2f,.24f,.94f))) screen=Pantalla.Misiones; y+=78;
        if(BtnIcono(24,y,252,66,"@","PERFIL",new Color(.08f,.2f,.24f,.94f))) screen=Pantalla.Perfil; y+=78;
        if(BtnIcono(24,y,252,66,"+","AMIGOS",new Color(.08f,.2f,.24f,.94f))) screen=Pantalla.Amigos; y+=78;
        if(BtnIcono(24,y,252,58,"C","CLAN",new Color(.08f,.2f,.24f,.94f))) screen=Pantalla.Clan; y+=68;
        if(BtnIcono(24,y,252,58,"★","LOGROS",new Color(.08f,.2f,.24f,.94f))) screen=Pantalla.Logros;
        // fila extra estilo FF: ranking/rango/estadisticas/mapa/cofres
        if(Btn(300,724,150,58,"RANKING",new Color(.08f,.2f,.26f,.94f),17)) screen=Pantalla.Ranking;
        if(Btn(462,724,130,58,"RANGO",new Color(.08f,.2f,.26f,.94f),17)) screen=Pantalla.Rango;
        if(Btn(604,724,190,58,"ESTADISTICAS",new Color(.08f,.2f,.26f,.94f),17)) screen=Pantalla.Estadisticas;
        if(Btn(806,724,130,58,"MAPA",new Color(.08f,.2f,.26f,.94f),17)) screen=Pantalla.Mapa;
        if(Btn(948,724,130,58,"COFRES",new Color(.55f,.4f,.1f,.95f),17)) screen=Pantalla.Cofres;
        Ancla(1);
        // columna amigos derecha
        string[] amigos={"Kary305","Yuki-test","Yuki2Muse","Invitar"};
        Color[] av={new Color(.9f,.5f,.7f),new Color(.4f,.8f,.9f),new Color(.6f,.9f,.5f),new Color(.9f,.8f,.4f)};
        for(int i=0;i<4;i++)
        {
            float fy=110+i*104;
            Panel(1410,fy,166,92,new Color(.06f,.14f,.18f,.88f));
            Rect(1422,fy+10,52,52,av[i]);
            Rect(1422,fy+10,52,15,new Color(.1f,.1f,.12f));
            Lab(1420,fy+64,146,24,amigos[i],new GUIStyle(textoChico){alignment=TextAnchor.MiddleCenter,fontSize=17});
            bool inv=Btn(1480,fy+12,88,34,"INVITAR",new Color(.15f,.5f,.3f),14); if(inv)
            { aviso="Invitaciones reales pendientes del servidor multijugador"; screen=Pantalla.Amigos; }
        }
        Ancla(0);
        if(aviso!="") Lab(500,120,600,34,aviso,new GUIStyle(centrado){fontSize=22});
        // personaje nombre con panel legible
        Panel(620,596,360,58,new Color(.04f,.14f,.18f,.88f));
        Lab(620,602,360,44,personajes[personaje]+"  ·  NV."+nivel,titulo);
        if(Btn(330,660,150,52,"SALUDAR",new Color(.1f,.3f,.38f,.94f),16)) IniciarEmote("saludar");
        if(Btn(492,660,150,52,"BAILAR",new Color(.1f,.3f,.38f,.94f),16)) IniciarEmote("bailar");
        if(Btn(654,660,150,52,"POSE",new Color(.1f,.3f,.38f,.94f),16)) IniciarEmote("pose");
        if(Btn(816,660,150,52,"GIRAR",new Color(.1f,.3f,.38f,.94f),16)) IniciarEmote("girar");
        Ancla(1);
        // tarjeta modo/mapa + INICIAR
        Panel(1080,548,496,104,new Color(.07f,.3f,.42f,.95f));
        Lab(1104,560,330,36,modos[modo].ToUpper(),new GUIStyle(texto){fontStyle=FontStyle.Bold,fontSize=27});
        Lab(1104,600,330,32,mapas[mapa]+"  -  "+armas[arma]+((modo==1||modo==2)?"  · red en preparación":""),textoChico);
        if(Btn(1436,568,124,64,"CAMBIAR",new Color(.12f,.4f,.5f),17)) screen=Pantalla.Sala;
        if(BtnAmarillo(1076,660,504,112,"INICIAR")) StartMatch();
        // barra inferior
        Ancla(0);
        Barra(-ox,806,1600+2*ox,94+oy,new Color(.04f,.14f,.18f,.97f));
        Panel(24,820,86,66,new Color(.75f,.12f,.1f));
        Lab(24,836,86,36,"DH",new GUIStyle(centrado){fontSize=34});
        if(BtnIcono(140,822,300,62,"#","INVENTARIO",new Color(.08f,.2f,.26f))) screen=Pantalla.Inventario;
        if(BtnIcono(460,822,260,62,"/","ARMAS",new Color(.08f,.2f,.26f))) screen=Pantalla.Armas;
        if(BtnIcono(740,822,260,62,"*","PRESET",new Color(.08f,.2f,.26f))) screen=Pantalla.Preset;
        if(BtnIcono(1020,822,280,62,"!","ESPECIAL",new Color(.08f,.2f,.26f))) screen=Pantalla.Especial;
        if(BtnIcono(1320,822,256,62,"@","PERSONAJE",new Color(.08f,.2f,.26f))) screen=Pantalla.Personaje;
    }

    // Panel cristal moderno (fondo de login; el formulario es HTML real).
    void Cristal(float x,float y,float w,float h,float r=28){
        RR(x,y+8,w,h,new Color(0,0,0,.4f),r);
        RR(x,y,w,h,new Color(1,1,1,.16f),r);
        RR(x+1,y+1,w-2,h-2,new Color(.05f,.08f,.11f,.84f),r-1);
        RR(x+8,y+6,w-16,h*.3f,new Color(1,1,1,.08f),Mathf.Max(4f,r-6f));
        RR(x+18,y+h-6,w-36,3,new Color(.25f,.85f,1f,.8f),2);
    }
    bool BtnCristal(float x,float y,float w,float h,string t,bool activo=false,int fuente=26){
        var rc=new UnityEngine.Rect(x,y,w,h); bool dentro=rc.Contains(Event.current.mousePosition);
        bool press=dentro&&Input.GetMouseButton(0); float off=press?2f:0f, r=Mathf.Min(18f,h*.36f);
        RR(x,y+5,w,h,new Color(0,0,0,.38f),r);
        RR(x,y+off,w,h,new Color(1,1,1,.22f),r);
        RR(x+1,y+off+1,w-2,h-2,activo?new Color(1f,.72f,.12f,.97f):new Color(.07f,.11f,.15f,.9f),r-1);
        RR(x+6,y+off+3,w-12,h*.4f,new Color(1,1,1,activo?.3f:.1f),Mathf.Max(3f,r-4f));
        RR(x+12,y+off+h-5,w-24,3,activo?new Color(.35f,.18f,.02f,.5f):new Color(.25f,.85f,1f,.85f),2);
        var ls=new GUIStyle(centrado){fontSize=fuente}; ls.normal.textColor=activo?new Color(.1f,.07f,.02f):Color.white;
        GUI.Label(new UnityEngine.Rect(x,y+off-2,w,h),t,ls);
        return GUI.Button(rc,GUIContent.none,GUIStyle.none);
    }
    // v265: sin campos IMGUI en canvas (en telefono no abrian teclado).
    // El formulario HTML superpuesto de index.html recoge login/registro/
    // desarrollador y lo envia con SendMessage a AuthDesdeHtml. Aqui solo
    // queda el fondo 3D con velo; version y FPS van en la pildora permanente.
    void PantallaLogin(){
        Ancla(0); Full(new Color(.02f,.04f,.06f,.55f));
        Rect(-ox-2,806,1600+2*ox+4,94+oy+2,new Color(.02f,.04f,.06f,.72f));
        Lab(36,842,760,36,"Inicio de sesión seguro · Pruebas v265",new GUIStyle(textoChico){normal={textColor=new Color(.85f,.9f,.95f)}});
        Lab(820,842,744,36,"Si no aparece el formulario, recarga la página",new GUIStyle(textoChico){alignment=TextAnchor.MiddleRight,normal={textColor=new Color(.7f,.78f,.85f)}});
    }
    void DibujarVersionFps(float x,float y){
        Ancla(0);
        RR(x,y,172,38,new Color(0,0,0,.42f),19);
        RR(x,y,172,38,new Color(1,1,1,.2f),19);
        RR(x+1,y+1,170,36,new Color(.04f,.07f,.1f,.88f),18);
        Rect(x+16,y+15,8,8,new Color(.3f,.95f,.55f));
        Lab(x+30,y+3,138,32,"v265 · FPS "+Mathf.Round(fpsSuave),new GUIStyle(textoChico){fontStyle=FontStyle.Bold,normal={textColor=Color.white}});
    }

    void OnGUI()
    {
        GUI.color=Color.white; GUI.backgroundColor=Color.white; GUI.contentColor=Color.white;
        float escala=Mathf.Min(UnityEngine.Screen.width/1600f,UnityEngine.Screen.height/900f);
        gs=escala; gox=(UnityEngine.Screen.width-1600*escala)/2; goy=(UnityEngine.Screen.height-900*escala)/2;
        ox=gox/escala; oy=goy/escala;
        var sa=UnityEngine.Screen.safeArea; safeL=sa.xMin/escala; safeR=(UnityEngine.Screen.width-sa.xMax)/escala; curDx=0f;
        if(Event.current.type==EventType.Repaint) joy=Vector2.zero;
        baseM=Matrix4x4.TRS(new Vector3(gox,goy,0),Quaternion.identity,Vector3.one*escala); GUI.matrix=baseM;
        Styles();
        if(screen==Pantalla.Login){ PantallaLogin(); DibujarVersionFps(1396,18); GUI.matrix=Matrix4x4.identity; return; }
        if(screen!=Pantalla.Partida && screen!=Pantalla.Pausa) TopBar();
        Ancla(0);
        switch(screen)
        {
            case Pantalla.Lobby: Lobby(); break;
            case Pantalla.Tienda: case Pantalla.Armas:
                FondoPantalla(screen==Pantalla.Tienda?"TIENDA NUEVA v265":"ARMAS");
                if(screen==Pantalla.Tienda){ string[] tabs={"ARMAS","BANNERS","EQUIPO"};
                    for(int tb=0;tb<3;tb++) if(Btn(420+tb*270,150,250,54,tabs[tb],tb==tiendaTab?new Color(.55f,.4f,.1f):new Color(.12f,.3f,.38f),20)) tiendaTab=tb;
                    if(tiendaTab==1){
                        if(bannerTex[0]!=null) GUI.DrawTexture(new UnityEngine.Rect(640,158,44,38),bannerTex[0]);
                        Lab(90,205,1200,30,"29 BANNERS DE YUMI  ·  desliza hacia abajo"+(tiendaSincronizada?"  ·  tienda sincronizada":"  ·  sincronizando tienda..."),textoChico); if(!tiendaSincronizada&&!tiendaCargando) StartCoroutine(SincronizarTienda());
                        bannerScroll=GUI.BeginScrollView(new UnityEngine.Rect(70,238,1460,575),bannerScroll,new UnityEngine.Rect(0,0,1420,6*255));
                        for(int it=0;it<29;it++){ float x=20+(it%5)*290, yy=(it/5)*255;
                            Panel(x,yy,270,240,it==bannerEquipado?new Color(.55f,.4f,.1f):new Color(.08f,.2f,.26f));
                            if(bannerTex[it]!=null) GUI.DrawTexture(new UnityEngine.Rect(x+10,yy+10,250,88),bannerTex[it]);
                            if(bannerTex[it]!=null) GUI.DrawTexture(new UnityEngine.Rect(x+12,yy+106,42,30),bannerTex[it]);
                            Lab(x+58,yy+103,202,40,bannerNombres[it],new GUIStyle(texto){fontSize=19,alignment=TextAnchor.MiddleLeft,wordWrap=true});
                            var itemSrv=ItemBannerServidor(it); int pr=itemSrv!=null?itemSrv.price:500+it*100;
                            string etiqueta=it==bannerEquipado?"EQUIPADO":BannerTiene(it)?"EQUIPAR":itemSrv!=null?pr+" monedas":"SIN CATÁLOGO";
                            if(Btn(x+25,yy+155,220,56,compraEnCurso?"ESPERA...":etiqueta,new Color(.85f,.55f,.1f),19)){
                                if(it==bannerEquipado) aviso=bannerNombres[it]+" ya equipado";
                                else StartCoroutine(EquiparBannerServidor(it)); } }
                        GUI.EndScrollView();
                        break; }
                    if(tiendaTab==2){
                        if(!tiendaSincronizada&&!tiendaCargando) StartCoroutine(SincronizarTienda());
                        for(int it=0;it<3;it++){ float x=180+it*450; Panel(x,280,400,300,new Color(.08f,.2f,.26f));
                        Rect(x+130,320,140,110,it==0?new Color(.1f,.45f,.2f):it==1?new Color(.25f,.3f,.34f):new Color(.75f,.2f,.18f));
                        Lab(x+130,350,140,50,it==0?"◉":it==1?"▬":"+",new GUIStyle(centrado){fontSize=44});
                        Lab(x,470,400,40,equipoNombres[it],centrado);
                        string idSrv=equipoIdsServidor[it]; bool tiene=idSrv!=""&&propiedadServidor.Contains(idSrv);
                        int pr=it==0?350:it==1?250:0;
                        string etiqueta=tiene?"DESBLOQUEADO":idSrv==""?"EN PARTIDA":pr+" monedas";
                        if(Btn(x+70,525,260,52,compraEnCurso?"ESPERA...":etiqueta,new Color(.85f,.55f,.1f),20)){
                            if(tiene) aviso=equipoNombres[it]+" ya desbloqueado en tu cuenta";
                            else if(idSrv=="") aviso="El botiquín se usa en partida con ESPECIAL; no se cobra aquí";
                            else StartCoroutine(ComprarServidor(idSrv,equipoNombres[it],null)); } }
                        break; } }
                for(int i=0;i<armas.Length;i++)
                {
                    int precio=700+i*350;
                    float x=90+(i%5)*292, yy=190+(i/5)*240;
                    Panel(x,yy,268,210,i==arma?new Color(.45f,.32f,.08f):new Color(.08f,.2f,.26f));
                    Rect(x+34,yy+48,200,18,new Color(.08f,.09f,.11f));
                    Rect(x+196,yy+42,42,8,new Color(.16f,.17f,.2f));
                    Rect(x+74,yy+64,20,42,new Color(.35f,.2f,.1f));
                    Rect(x+138,yy+64,16,48,new Color(.1f,.1f,.12f));
                    if(i!=1&&i!=8){ Rect(x+112,yy+28,54,16,new Color(.1f,.1f,.12f)); Rect(x+158,yy+31,10,10,new Color(.25f,.75f,.95f)); }
                    for(int rr=0;rr<5;rr++) Rect(x+70+rr*28,yy+40,14,6,new Color(.3f,.31f,.34f));
                    Lab(x,yy+88,268,34,armas[i],centrado);
                    Lab(x,yy+118,268,28,"DMG "+Armamento.Stats[i].dano+"  MAG "+Armamento.Stats[i].cargador+"  "+(Armamento.Stats[i].auto?"AUTO":"SEMI"),new GUIStyle(centrado){fontSize=17,normal={textColor=new Color(1f,.8f,.35f)}});
                    string t=armasTiene[i]?(i==arma?"EQUIPADA":"EQUIPAR"):precio+" monedas";
                    if(Btn(x+24,yy+148,220,50,t,i==arma?new Color(.2f,.55f,.25f):new Color(.85f,.55f,.1f)))
                    {
                        if(armasTiene[i]){ arma=i; ConstruirPersonaje(); aviso=armas[i]+" equipada"; }
                        else { int idx=i; StartCoroutine(ComprarServidor("wpn:"+armaIdsServidor[idx],armas[idx],()=>{ armasTiene[idx]=true; arma=idx; ConstruirPersonaje(); })); }
                    }
                }
                break;
            case Pantalla.Ruleta:
                FondoPantalla("RULETA");
                if(portadaRuleta!=null) GUI.DrawTexture(new UnityEngine.Rect(420,150,760,285),portadaRuleta);
                Panel(520,450,560,150,new Color(.1f,.24f,.3f));
                Lab(520,465,560,50,ruletaTimer>0?"GIRANDO...":diarioReclamado?"Recompensa diaria ya reclamada":"Giro diario real del servidor",centrado);
                Rect(760,520,64,64,new Color(1f,.72f,.12f));
                Lab(760,532,64,40,"$",centrado);
                if(Btn(620,600,360,80,diarioReclamado?"YA RECLAMADO":"GIRAR DIARIO",new Color(.85f,.55f,.1f)) && ruletaTimer<=0 && !diarioReclamado)
                { ruletaTimer=1.2f; StartCoroutine(ReclamarDiarioServidor("Ruleta")); }
                break;
            case Pantalla.Pase:
                FondoPantalla("PASE DE BATALLA");
                if(portadaPase!=null) GUI.DrawTexture(new UnityEngine.Rect(420,145,760,285),portadaPase);
                for(int i=0;i<5;i++)
                {
                    float x=140+i*272;
                    Panel(x,450,240,150,i<paseNivel?new Color(.55f,.4f,.1f):new Color(.08f,.2f,.26f));
                    Lab(x,465,240,40,"NIVEL "+(i+1),centrado);
                    Lab(x,510,240,70,i<paseNivel?"Desbloqueado":"Bloqueado",centrado);
                }
                if(Btn(590,625,420,80,diarioReclamado?"DIARIO RECLAMADO":"RECLAMAR DIARIO",new Color(.85f,.55f,.1f)) && !diarioReclamado)
                { StartCoroutine(ReclamarDiarioServidor("Pase")); }
                break;
            case Pantalla.Misiones:
                FondoPantalla("MISIONES");
                string[] mis={ "Elimina 8 zombies  ("+Mathf.Min(bajas,8)+"/8)   Recompensa diaria servidor",
                               "Llega a la oleada 3  ("+oleada+"/3)   Recompensa diaria servidor",
                               "Juega una partida zombie   Recompensa diaria servidor" };
                int[] recomp={150,200,100}; bool[] lista={bajas>=8,oleada>=3,bajas>0||oleada>1};
                for(int i=0;i<3;i++){ Panel(220,210+i*150,1160,118,new Color(.08f,.2f,.26f)); Lab(260,248+i*150,760,44,mis[i],texto);
                    if(Btn(1120,238+i*150,220,62,diarioReclamado?"DIARIO OK":(lista[i]?"RECLAMAR":"EN CURSO"),lista[i]&&!diarioReclamado?new Color(.85f,.55f,.1f):new Color(.2f,.3f,.34f),19)&&lista[i]&&!diarioReclamado){StartCoroutine(ReclamarDiarioServidor("Misión"));} }
                break;
            case Pantalla.Perfil:
                FondoPantalla("PERFIL");
                Panel(450,200,700,440,new Color(.08f,.2f,.26f));
                CaraPersonaje(520,240,110,personaje);
                Rect(520,352,110,58,paleta[personaje,0]); Rect(520,352,110,14,paleta[personaje,3]);
                Lab(670,250,430,44,nombreCuenta.ToUpper(),new GUIStyle(texto){fontSize=34,fontStyle=FontStyle.Bold});
                Lab(670,310,430,36,"Nivel "+nivel+"  "+personajes[personaje]+"  "+estadoCuenta,texto);
                string[] ptabs={"RESUMEN","INSIGNIAS","HISTORIAL"};
                for(int tb=0;tb<3;tb++) if(Btn(520+tb*190,390,180,48,ptabs[tb],tb==perfilTab?new Color(.55f,.4f,.1f):new Color(.12f,.3f,.38f),16)) perfilTab=tb;
                if(perfilTab==0) Lab(520,460,560,160,"Bajas zombie: "+bajas+"\nOleada maxima: "+oleada+"\nMonedas: "+monedas+"   Oro: "+oro+"\nArma: "+armas[arma],texto);
                else if(perfilTab==1) Lab(520,460,560,160,"INSIGNIAS\n"+estadoCuenta+"\nBronce I",texto);
                else Lab(520,460,560,160,"HISTORIAL\nUltima partida: oleada "+oleada+"\nEliminados: "+bajas,texto);
                break;
            case Pantalla.Amigos:
                FondoPantalla("AMIGOS");
                string[] am={"Kary305","Yuki-test","Yuki2Muse"};
                for(int i=0;i<3;i++)
                {
                    Panel(320,210+i*150,960,118,new Color(.08f,.2f,.26f));
                    Lab(370,248+i*150,420,44,am[i],texto);
                    if(Btn(880,238+i*150,160,62,"INVITAR",new Color(.15f,.5f,.3f))) aviso="Invitaciones reales pendientes del servidor multijugador";
                    if(Btn(1060,238+i*150,190,62,"REGALAR",new Color(.85f,.55f,.1f))) aviso="Regalar monedas aún no está en el servidor; no se cobró nada";
                }
                break;
            case Pantalla.Personaje:
                FondoPantalla("PERSONAJE");
                for(int i=0;i<4;i++)
                {
                    float x=120+i*350;
                    Panel(x,220,310,380,i==personaje?new Color(.55f,.4f,.1f):new Color(.08f,.2f,.26f));
                    CaraPersonaje(x+100,252,110,i);
                    Rect(x+85,370,140,110,paleta[i,0]);
                    Rect(x+85,370,140,22,paleta[i,3]);
                    Rect(x+138,392,34,88,new Color(.92f,.92f,.9f));
                    Lab(x,492,310,40,personajes[i],centrado);
                    Lab(x,528,310,26,new[]{"Atletico","Urbano","Exploradora","Superviviente agil"}[i],new GUIStyle(textoChico){alignment=TextAnchor.MiddleCenter});
                    if(Btn(x+45,552,220,52,i==personaje?"EN USO":"USAR",new Color(.15f,.5f,.3f)))
                    { personaje=i; ConstruirPersonaje(); DHGuardarLocal("deadHorizon.personaje",i.ToString()); aviso="Personaje: "+personajes[i]; }
                }
                break;
            case Pantalla.Sala:
                FondoPantalla("SALA Y MODO");
                for(int i=0;i<modos.Length;i++)
                    if(Btn(220,190+i*108,700,84,(i==modo?"> ":"")+modos[i]+((i==1||i==2)?"  · red en preparación":""),i==modo?new Color(.55f,.4f,.1f):new Color(.08f,.2f,.26f),21)) modo=i;
                Panel(1000,190,420,380,new Color(.08f,.2f,.26f));
                Lab(1030,205,370,44,"Mapa: Mapa original",texto);
                Lab(1030,262,370,150,"El mismo mapa de la pagina\nprincipal, recreado en Unity:\n1920 x 1920 m, Base Central,\nCentro Urbano, Aeropuerto,\nBase Militar e Industrial.",textoChico);
                Lab(1030,430,370,90,"Unico mapa del juego Unity.\nRefugios Alpha, Bravo y Charlie\ny cofres por lugar.",textoChico);
                if(Btn(1000,610,420,96,"INICIAR",new Color(.85f,.65f,.08f))) StartMatch();
                break;
            case Pantalla.Inventario:
                FondoPantalla("INVENTARIO");
                Lab(220,200,1160,44,"Armas que tienes. Toca para equipar.",texto);
                int n=0;
                for(int i=0;i<armas.Length;i++) if(armasTiene[i])
                {
                    float x=220+(n%4)*300, yy=290+(n/4)*170; n++;
                    if(Btn(x,yy,270,120,armas[i]+(i==arma?"\nEQUIPADA":""),i==arma?new Color(.2f,.55f,.25f):new Color(.08f,.2f,.26f))) arma=i;
                }
                Lab(220,660,1160,44,"Especial: "+especiales[especial],texto);
                break;
            case Pantalla.Preset:
                FondoPantalla("PRESET");
                for(int i=0;i<3;i++)
                {
                    Panel(320,220+i*150,960,118,new Color(.08f,.2f,.26f));
                    string presetGuardado=DHLeerLocal("deadHorizon.preset"+i);
                    Lab(370,258+i*150,520,44,"Preset "+(i+1)+": "+(string.IsNullOrEmpty(presetGuardado)?personajes[personaje]+" + "+armas[arma]:presetGuardado),texto);
                    if(Btn(1020,248+i*150,220,62,"GUARDAR",new Color(.15f,.5f,.3f))){ DHGuardarLocal("deadHorizon.preset"+i,personajes[personaje]+" + "+armas[arma]+" + "+especiales[especial]); aviso="Preset "+(i+1)+" guardado en este dispositivo"; }
                }
                break;
            case Pantalla.Especial:
                FondoPantalla("ESPECIAL");
                for(int i=0;i<especiales.Length;i++)
                {
                    float x=180+(i%2)*660, yy=230+(i/2)*220;
                    if(Btn(x,yy,580,160,especiales[i]+(i==especial?"\nEN USO":""),i==especial?new Color(.55f,.4f,.1f):new Color(.08f,.2f,.26f))) especial=i;
                }
                break;
            case Pantalla.Ajustes:
                FondoPantalla("AJUSTES");
                if(Btn(450,240,700,90,"SONIDO: "+(sonido?"SI":"NO"),new Color(.08f,.2f,.26f))){ sonido=!sonido; AplicarGraficos(); if(audioAmb!=null){ if(sonido&&!audioAmb.isPlaying) audioAmb.Play(); if(!sonido) audioAmb.Stop(); } }
                if(Btn(450,370,700,90,"GRAFICOS: "+(calidadAlta?"ALTOS":"ESTANDAR"),new Color(.08f,.2f,.26f))){calidadAlta=!calidadAlta; Application.targetFrameRate=calidadAlta?45:30; AplicarGraficos(); aviso=calidadAlta?"Gráficos altos: sombras y detalle":"Estándar: sombras suaves, más fluido";}
                Lab(450,495,300,40,"BRILLO",texto); float brilloNuevo=GUI.HorizontalSlider(new UnityEngine.Rect(760,505,390,30),brillo,0f,1f); if(Mathf.Abs(brilloNuevo-brillo)>.001f){ brillo=brilloNuevo; AplicarGraficos(); }
                Lab(450,560,300,40,"SENSIBILIDAD",texto); sensibilidad=GUI.HorizontalSlider(new UnityEngine.Rect(760,570,390,30),sensibilidad,0f,1f);
                if(Btn(450,640,700,80,"SALA Y MODO",new Color(.08f,.2f,.26f))) screen=Pantalla.Sala;
                break;
            case Pantalla.Correo:
                FondoPantalla("CORREO");
                if(!correoSincronizado&&!correoCargando) StartCoroutine(SincronizarCorreo());
                Panel(320,210,960,380,new Color(.08f,.2f,.26f));
                Lab(370,235,860,44,"Oro: "+oro+"  ·  el oro solo llega por correo",texto);
                if(correoCargando) Lab(370,300,860,60,"Cargando correo del servidor...",texto);
                else if(correosServidor.Length==0) Lab(370,300,860,60,"No tienes correos en el servidor.",texto);
                else for(int i=0;i<Mathf.Min(3,correosServidor.Length);i++){
                    var mail=correosServidor[i];
                    Lab(370,300+i*82,560,58,(mail.subject??"Correo")+"\n+"+mail.gold+" de oro",textoChico);
                    if(Btn(980,300+i*82,240,58,mail.claimed?"RECLAMADO":"RECLAMAR",mail.claimed?new Color(.2f,.3f,.34f):new Color(.85f,.55f,.1f),19)&&!mail.claimed) StartCoroutine(ReclamarCorreoServidor(mail));
                }
                if(Btn(590,625,420,72,"ACTUALIZAR CORREO",new Color(.12f,.3f,.38f),20)){ correoSincronizado=false; StartCoroutine(SincronizarCorreo()); }
                break;
            case Pantalla.Clan:
                FondoPantalla("CLAN");
                Lab(420,260,760,110,"Clanes reales pendientes del servidor.\nNo se crea ni se guarda un clan falso.",centrado);
                if(Btn(520,430,560,84,"SIN DATOS DE CLAN",new Color(.2f,.3f,.34f))) aviso="Clan pendiente del servidor";
                break;
            case Pantalla.Logros:
                FondoPantalla("LOGROS");
                Lab(420,280,760,120,"Primer zombie: "+(bajas>0?"completado":"pendiente")+"\nOleada 3: "+(oleada>=3?"completado":"pendiente")+"\n24 eliminados: "+(bajas>=24?"completado":"pendiente"),texto);
                if(Btn(560,520,480,84,diarioReclamado?"DIARIO RECLAMADO":"RECLAMAR DIARIO",new Color(.85f,.55f,.1f))&&!diarioReclamado&&bajas>0){StartCoroutine(ReclamarDiarioServidor("Logros"));}
                break;
            case Pantalla.Ranking:
                FondoPantalla("RANKING");
                Lab(420,280,760,160,nombreCuenta+"  -  "+bajas+" eliminados (esta sesión)\nRanking global: sin datos del servidor todavía",texto);
                break;
            case Pantalla.Rango:
                FondoPantalla("RANGO");
                Lab(420,300,760,120,"Nivel "+nivel+"\nRango actual segun tu nivel real de cuenta",centrado);
                break;
            case Pantalla.Estadisticas:
                FondoPantalla("ESTADISTICAS");
                Lab(420,280,760,180,"Eliminados: "+bajas+"\nOleada maxima: "+oleada+"\nMonedas: "+monedas+"   Oro: "+oro+"\nPersonaje: "+personajes[personaje]+"   Arma: "+armas[arma],texto);
                break;
            case Pantalla.Mapa:
                FondoPantalla("MAPA ORIGINAL");
                Lab(420,200,760,300,"1920 x 1920 m · calles cada 160 m\n\nBase Central (spawn) · Refugio Alpha\nRefugio Bravo · Refugio Charlie\nCentro Urbano · Distrito Industrial\nAeropuerto · Zona Restringida\nBase Militar · Bosque Periferico\n\nCofres en refugios, hospital, tienda,\nestacion, hangares, terminal y mando.",texto);
                if(Btn(520,560,560,96,"INICIAR EN MAPA ORIGINAL",new Color(.85f,.65f,.08f),24)) StartMatch();
                break;
            case Pantalla.Cofres:
                FondoPantalla("COFRES");
                Lab(420,280,760,110,"Los cofres reales están en el mapa original:\nrefugios, hospital, tienda, estación,\nhangares, terminal y mando.",centrado);
                if(Btn(520,450,560,96,"IR A BUSCAR COFRES",new Color(.85f,.55f,.1f))) StartMatch();
                break;
            case Pantalla.Partida:
                if(cargandoPartida){ Ancla(0); Full(new Color(.03f,.08f,.1f,.96f)); Lab(400,380,800,70,"CARGANDO PARTIDA...",titulo); Lab(400,460,800,44,mapas[mapa]+"  -  "+modos[modo],centrado); break; }
                Ancla(-1);
                Panel(20,16,520,64,new Color(.04f,.14f,.18f,.85f));
                Lab(40,24,490,36,"HUD v265"+" · "+ZonaOriginal(jugador.transform.position)+"  Vida "+Mathf.Ceil(vida)+"   "+armas[arma]+" "+(recargaT>0?"recargando...":municion+"/"+Armamento.Stats[arma].cargador),texto);
                Rect(40,62,320,12,new Color(.15f,.15f,.15f)); Rect(40,62,320*Mathf.Clamp01(vida/100f),12,new Color(.25f,.85f,.35f));
                Rect(370,62,130,12,new Color(.15f,.15f,.15f)); Rect(370,62,130*Mathf.Clamp01(energia/100f),12,new Color(.25f,.75f,1f));
                if(danoFlash>0f) Full(new Color(.65f,.05f,.04f,danoFlash*.28f));
                if(aviso!="") Lab(400,96,800,34,aviso,new GUIStyle(centrado){fontSize=21});
                Ancla(0);
                Panel(610,14,380,42,new Color(.04f,.14f,.18f,.78f));
                float rumbo=jugador.transform.eulerAngles.y; string[] puntos={"N","NE","E","SE","S","SO","O","NO"};
                Lab(610,20,380,32,puntos[Mathf.RoundToInt(rumbo/45f)%8]+"  ·  "+Mathf.Round(rumbo)+"°",new GUIStyle(centrado){fontSize=21});
                Rect(792,442,16,4,new Color(.2f,1f,.4f)); Rect(798,436,4,16,new Color(.2f,1f,.4f));
                Rect(786,442,8,2,new Color(.2f,1f,.4f,.7f)); Rect(806,442,8,2,new Color(.2f,1f,.4f,.7f));
                Lab(700,760,200,60,municion+" / "+Armamento.Stats[arma].cargador,new GUIStyle(centrado){fontSize=42,fontStyle=FontStyle.Bold});
                Ancla(1);
                RR(1330,100,220,220,new Color(.05f,.16f,.13f,.88f),110); RR(1336,106,208,208,new Color(.1f,.24f,.18f,.55f),104);
                Rect(1432,200,16,16,Color.white);
                foreach(var z in zombies){ if(z==null) continue; Vector3 d=z.transform.position-jugador.transform.position; Rect(1432+Mathf.Clamp(d.x*3,-95,95),200+Mathf.Clamp(d.z*3,-95,95),10,10,new Color(.9f,.15f,.1f)); }
                foreach(var cf in cofresPos){ Vector3 d=cf-jugador.transform.position; if(Mathf.Abs(d.x)<32&&Mathf.Abs(d.z)<32) Rect(1436+Mathf.Clamp(d.x*3,-95,95),204+Mathf.Clamp(d.z*3,-95,95),8,8,new Color(1f,.78f,.15f)); }
                foreach(var rf in refugiosPos){ Vector3 d=rf-jugador.transform.position; if(Mathf.Abs(d.x)<32&&Mathf.Abs(d.z)<32) Rect(1434+Mathf.Clamp(d.x*3,-95,95),202+Mathf.Clamp(d.z*3,-95,95),12,12,new Color(.3f,.9f,.5f)); }
                Lab(1280,326,320,28,"Mapa original · "+ZonaOriginal(jugador.transform.position),new GUIStyle(textoChico){alignment=TextAnchor.MiddleCenter});
                Panel(1040,16,440,64,new Color(.04f,.14f,.18f,.85f));
                Lab(1060,30,410,40,"Oleada "+oleada+"   Eliminados "+bajas,texto);
                if(Btn(1500,16,80,64,"II",new Color(.08f,.2f,.26f))) screen=Pantalla.Pausa;
                Ancla(-1);
                RR(105,565,280,280,new Color(.04f,.14f,.18f,.55f),140);
                RR(125,585,240,240,new Color(1,1,1,.07f),120);
                Vector2 mp=Event.current.mousePosition;
                bool tocandoJoy=Held(new UnityEngine.Rect(85,545,320,320));
                Vector2 knob=joyBase;
                if(tocandoJoy){ Vector2 d=mp-joyBase; if(d.magnitude>92f) d=d.normalized*92f; knob=joyBase+d; joy=new Vector2(d.x/92f,-d.y/92f)*(.7f+sensibilidad*.6f); }
                RR(knob.x-58,knob.y-58,116,116,new Color(.12f,.32f,.4f,.88f),58);
                Lab(knob.x-58,knob.y-24,116,48,"●",new GUIStyle(centrado){fontSize=34});
                Ancla(1);
                if(Btn(1080,470,180,100,"ESPECIAL\n"+especialUsos,new Color(.45f,.25f,.6f,.95f),19)&&especialUsos>0){especialUsos--;
                    if(especial==0){ vida=Mathf.Min(100,vida+40); aviso="Botiquín usado +40 de vida"; }
                    else if(especial==1){ int golpeados=0; for(int zi=0;zi<zombies.Count;zi++){ if(zombieMuerte[zi]<=0&&Vector3.Distance(jugador.transform.position,zombies[zi].transform.position)<9f){ zombieVida[zi]-=55f; zombieGolpe[zi]=1f; golpeados++; if(zombieVida[zi]<=0){zombieMuerte[zi]=0.001f;bajas++;} } } Efecto(jugador.transform.position+Vector3.up,new Color(1f,.55f,.18f,.95f),42,5f,.1f); Sonido("impacto",.9f,.55f); aviso="Granada de ceniza: "+golpeados+" zombies golpeados"; }
                    else if(especial==2){ vida=Mathf.Min(100,vida+25); energia=100f; aviso="Escudo de chatarra +25 de vida y energía completa"; }
                    else { visionNocturna=!visionNocturna; RenderSettings.fogDensity=visionNocturna?.0012f:.0038f; aviso=visionNocturna?"Visión nocturna activada":"Visión nocturna desactivada"; }
                }
                if(Btn(1280,350,260,86,"ABRIR / USAR",new Color(.55f,.4f,.1f,.95f),19)) InteractuarMapa(jugador.transform.position);
                if(Btn(1280,470,260,100,"RECARGAR",new Color(.08f,.2f,.26f,.76f))) Recargar();
                if(Btn(1080,590,180,86,"SALTAR",new Color(.08f,.2f,.26f,.76f),19)&&!enSalto){enSalto=true;saltoV=5.2f;}
                if(Btn(1080,690,180,86,corriendo?"CORRIENDO":"CORRER",corriendo?new Color(.85f,.55f,.1f):new Color(.08f,.2f,.26f,.76f),17)) corriendo=!corriendo;
                apuntando=BtnHold(1280,590,120,86,"MIRA",new Color(.45f,.25f,.6f,.95f),17);
                if(Btn(1420,590,140,86,"EMOTE",new Color(.1f,.3f,.38f,.94f),17)) IniciarEmote(emote=="saludar"?"bailar":"saludar");
                bool dh=BtnHold(1240,700,320,150,"DISPARAR",new Color(.75f,.16f,.12f,.95f),30);
                if(Event.current.type==EventType.Repaint){ if(dh && (Armamento.Stats[arma].auto||!dispPrev)) disparando=true; dispPrev=dh; }
                DibujarSupervivenciaHUD();
                break;
            case Pantalla.Pausa:
                Ancla(0);
                Full(new Color(.03f,.08f,.1f,.92f));
                Lab(500,220,600,70,"PAUSA",titulo);
                if(Btn(560,360,480,96,"SEGUIR",new Color(.15f,.5f,.3f))) screen=Pantalla.Partida;
                if(Btn(560,480,480,80,"AJUSTES",new Color(.08f,.2f,.26f))){ pantallaAntesAjustes=Pantalla.Pausa; screen=Pantalla.Ajustes; }
                if(Btn(560,590,480,96,"SALIR AL LOBBY",new Color(.08f,.2f,.26f))){ screen=Pantalla.Lobby; SetCamaraLobby(); }
                break;
            case Pantalla.Fin:
                Ancla(0);
                Full(victoria?new Color(.03f,.12f,.07f,.93f):new Color(.1f,.04f,.04f,.93f));
                Lab(400,220,800,70,victoria?"VICTORIA":"DERROTA",titulo);
                Lab(500,340,600,50,"Eliminados "+bajas+"   Oleada "+oleada+(victoria?"":"\nCausa: "+causaMuerte),centrado);
                if(Btn(560,470,480,96,"VOLVER AL LOBBY",new Color(.85f,.55f,.1f))){ screen=Pantalla.Lobby; SetCamaraLobby(); }
                break;
        }
        if(screen==Pantalla.Partida) DibujarVersionFps(714,62);
        else if(screen==Pantalla.Pausa||screen==Pantalla.Fin) DibujarVersionFps(1396,18);
        else DibujarVersionFps(1006,20);
        GUI.matrix=Matrix4x4.identity;
    }
}
