using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using UnityEngine;

// Dead Horizon (Unity, web de pruebas) - apocalipsis zombie.
// Estructura de lobby tipo Free Fire MAX como referencia de organizacion,
// con nombre, personajes, fondo y recursos propios. Sin recursos de Garena.
// Todos los botones funcionales; sin banners de imagen ni eventos.
public class DeadHorizon : MonoBehaviour
{
    enum Pantalla { Lobby, Tienda, Ruleta, Pase, Misiones, Perfil, Amigos, Armas, Personaje, Sala, Inventario, Preset, Especial, Ajustes, Correo, Clan, Logros, Ranking, Rango, Estadisticas, Mapa, Cofres, Partida, Pausa, Fin }
    Pantalla screen = Pantalla.Lobby;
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
    string[] armas = { "M1911", "M870", "M4A1", "AK-47", "AK-74", "DP-12", "AWM", "M249", "Desert Eagle", "Colt Python" };
    string[] armaIds = { "wpn:m1911", "wpn:m870", "wpn:m4a1_carbine", "wpn:ak_47", "wpn:ak_74m", "wpn:dp_12_doble_cañón", "wpn:awm__338_lapua", "wpn:m249_saw", "wpn:desert_eagle__50_ae", "wpn:colt_python__357" };
    int[] armaPrecios = { 1200, 900, 1150, 1300, 1200, 950, 3650, 1150, 2100, 1650 };
    string[] rarezas = { "Comun", "Comun", "Rara", "Epica", "Rara", "Epica", "Legendaria", "Epica", "Epica", "Rara" };
    bool[] armasTiene = new bool[10];
    int arma = 3;
    string[] especiales = { "Botiquin rapido", "Granada de ceniza", "Escudo de chatarra", "Vision nocturna" };
    int especial = 0;
    int monedas = 0, oro = 0, nivel = 1, bajas = 0, oleada = 1, paseNivel = 1;
    float vida = 100f; int municion = 30;
    bool sonido = true, calidadAlta = true, paseReclamado = false, correoReclamado = false;
    bool victoria=false; int tiendaTab=0, perfilTab=0, mapa=4; bool[] misionReclamada={false,false,false};
    string[] mapas={"Costa Ceniza","Mapa original","Isla Delta","Nexterra","Ciudad 1000 km2"};
    float brillo=.8f, sensibilidad=.6f; int especialUsos=2;
    string aviso = "Inicia sesion para ver tu cuenta real"; string clanNombre="Sin clan"; bool cofreAbierto=false;
    string cuentaNombre="SIN SESION", cuentaId="--", cuentaBadge=""; bool cuentaOk=false;
    float camYaw=0f, velY=0f, sueloY=0f; bool agachado=false, saltando=false;
    [DllImport("__Internal")] static extern void DH_RequestAccount();
    [DllImport("__Internal")] static extern void DH_BuyItem(string itemId);
    [DllImport("__Internal")] static extern void DH_OpenLogin();
    [Serializable] class CuentaData{public bool ok;public string nombre,id,badge,error;public int nivel,monedas,oro;public string[] owned;}
    [Serializable] class CompraData{public bool ok;public string itemId,error;public int monedas;}
    public void OnAccountData(string json){ try{var d=JsonUtility.FromJson<CuentaData>(json); cuentaOk=d.ok; if(d.ok){cuentaNombre=d.nombre;cuentaId=d.id;cuentaBadge=d.badge??"";nivel=Mathf.Max(1,d.nivel);monedas=d.monedas;oro=d.oro; if(d.owned!=null) for(int i=0;i<armaIds.Length;i++) armasTiene[i]=Array.IndexOf(d.owned,armaIds[i])>=0; aviso="Cuenta real sincronizada";} else aviso=d.error??"Inicia sesion";}catch(Exception e){aviso="Cuenta: "+e.Message;} }
    public void OnBuyResult(string json){ try{var d=JsonUtility.FromJson<CompraData>(json); if(d.ok){monedas=d.monedas; int i=Array.IndexOf(armaIds,d.itemId); if(i>=0){armasTiene[i]=true;arma=i;} aviso="Compra confirmada por servidor";} else aviso=d.error??"Compra rechazada";}catch(Exception e){aviso=e.Message;} }
    void PedirCuenta(){#if UNITY_WEBGL && !UNITY_EDITOR
        DH_RequestAccount();
#endif
    }
    void AbrirLogin(){#if UNITY_WEBGL && !UNITY_EDITOR
        DH_OpenLogin();
#endif
    }
    GameObject jugador, camaraObj, cuerpo;
    List<GameObject> zombies = new List<GameObject>();
    List<float> zombieVida = new List<float>();
    float spawnTimer = 0f, ruletaTimer = 0f;
    Vector2 joy; bool disparando; bool saltoTouch=false, agachadoTouch=false, cambiarTouch=false;
    GUIStyle titulo, boton, botonAmarillo, texto, textoChico, centrado;
    Texture2D texBlanca; Texture2D[] bannerTex=new Texture2D[10]; string[] bannerNombres={"Rey Ángel","Dragón Black","Noche de Flor","Paraiso","Bosque De La Muerte","Flor oscura","Flor azul","Conejos Locos","Ojos Lindos","Amor Reflejante"}; int bannerEquipado=-1; bool ciudadGenerada=false; GameObject ciudadObj; float disparoCd=0,recargaT=0;
    Material baseMat;
    Material Mat(Color c){ if(baseMat==null) baseMat=Resources.Load<Material>("DHUnlit"); var m=new Material(baseMat); m.color=c; return m; }
    void Pintar(GameObject g,Color c){ var r=g.GetComponent<Renderer>(); if(r) r.material=Mat(c); }
    Texture2D Tex(Color c){ var t=new Texture2D(2,2); t.SetPixels(new[]{c,c,c,c}); t.Apply(); return t; }

    static void ConfigurarPantalla()
    {
        UnityEngine.Screen.autorotateToPortrait=false; UnityEngine.Screen.autorotateToPortraitUpsideDown=false;
        UnityEngine.Screen.autorotateToLandscapeLeft=true; UnityEngine.Screen.autorotateToLandscapeRight=true;
        UnityEngine.Screen.orientation=ScreenOrientation.AutoRotation;
        UnityEngine.Screen.sleepTimeout=SleepTimeout.NeverSleep;
        Application.targetFrameRate=60;
    }
    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
    static void Boot(){ ConfigurarPantalla(); var go=new GameObject("DeadHorizon"); go.AddComponent<DeadHorizon>(); DontDestroyOnLoad(go); }

    GameObject Parte(PrimitiveType tipo, Transform padre, Vector3 pos, Vector3 escala, Color color, Vector3 rot=default(Vector3))
    {
        var g=GameObject.CreatePrimitive(tipo);
        g.transform.SetParent(padre,false);
        g.transform.localPosition=pos; g.transform.localScale=escala; g.transform.localRotation=Quaternion.Euler(rot);
        var col=g.GetComponent<Collider>(); if(col) Destroy(col);
        Pintar(g,color); return g;
    }

    void ConstruirPersonaje()
    {
        if(cuerpo) Destroy(cuerpo);
        cuerpo=new GameObject("Cuerpo"); cuerpo.transform.SetParent(jugador.transform,false);
        Color ropa=paleta[personaje,0], pelo=paleta[personaje,1], piel=paleta[personaje,2], acento=paleta[personaje,3];
        Color pantalon=new Color(.16f,.18f,.22f), zapato=new Color(.08f,.08f,.1f);
        // piernas y zapatos
        Parte(PrimitiveType.Capsule,cuerpo.transform,new Vector3(-.17f,.48f,0),new Vector3(.24f,.5f,.26f),pantalon);
        Parte(PrimitiveType.Capsule,cuerpo.transform,new Vector3(.17f,.48f,0),new Vector3(.24f,.5f,.26f),pantalon);
        Parte(PrimitiveType.Cube,cuerpo.transform,new Vector3(-.17f,.07f,.08f),new Vector3(.26f,.14f,.44f),zapato);
        Parte(PrimitiveType.Cube,cuerpo.transform,new Vector3(.17f,.07f,.08f),new Vector3(.26f,.14f,.44f),zapato);
        Parte(PrimitiveType.Cube,cuerpo.transform,new Vector3(-.17f,.03f,.26f),new Vector3(.27f,.06f,.12f),ropa);
        Parte(PrimitiveType.Cube,cuerpo.transform,new Vector3(.17f,.03f,.26f),new Vector3(.27f,.06f,.12f),ropa);
        // torso: chaqueta, camiseta, cinturon, mochila
        Parte(PrimitiveType.Capsule,cuerpo.transform,new Vector3(0,1.18f,0),new Vector3(.62f,.48f,.4f),ropa);
        Parte(PrimitiveType.Cube,cuerpo.transform,new Vector3(0,1.2f,.19f),new Vector3(.34f,.62f,.06f),new Color(.92f,.92f,.9f));
        Parte(PrimitiveType.Cube,cuerpo.transform,new Vector3(0,.88f,0),new Vector3(.56f,.12f,.42f),acento);
        Parte(PrimitiveType.Cube,cuerpo.transform,new Vector3(0,1.25f,-.28f),new Vector3(.48f,.62f,.22f),new Color(.2f,.24f,.18f));
        // brazos en diagonal sosteniendo el rifle
        Parte(PrimitiveType.Capsule,cuerpo.transform,new Vector3(-.4f,1.22f,.16f),new Vector3(.2f,.42f,.2f),ropa,new Vector3(55,0,25));
        Parte(PrimitiveType.Capsule,cuerpo.transform,new Vector3(.4f,1.24f,.14f),new Vector3(.2f,.42f,.2f),ropa,new Vector3(65,0,-30));
        Parte(PrimitiveType.Sphere,cuerpo.transform,new Vector3(-.18f,1.08f,.38f),new Vector3(.17f,.17f,.17f),piel);
        Parte(PrimitiveType.Sphere,cuerpo.transform,new Vector3(.3f,1.28f,.34f),new Vector3(.17f,.17f,.17f),piel);
        // cabeza, pelo, ojos, panuelo
        Parte(PrimitiveType.Sphere,cuerpo.transform,new Vector3(0,1.82f,0),new Vector3(.44f,.5f,.44f),piel);
        Parte(PrimitiveType.Sphere,cuerpo.transform,new Vector3(0,1.98f,-.05f),new Vector3(.48f,.34f,.48f),pelo);
        Parte(PrimitiveType.Cube,cuerpo.transform,new Vector3(0,1.97f,.18f),new Vector3(.42f,.1f,.1f),pelo);
        Parte(PrimitiveType.Sphere,cuerpo.transform,new Vector3(-.11f,1.86f,.2f),new Vector3(.11f,.13f,.07f),Color.white);
        Parte(PrimitiveType.Sphere,cuerpo.transform,new Vector3(.11f,1.86f,.2f),new Vector3(.11f,.13f,.07f),Color.white);
        Parte(PrimitiveType.Sphere,cuerpo.transform,new Vector3(-.11f,1.86f,.25f),new Vector3(.055f,.07f,.04f),new Color(.05f,.05f,.08f));
        Parte(PrimitiveType.Sphere,cuerpo.transform,new Vector3(.11f,1.86f,.25f),new Vector3(.055f,.07f,.04f),new Color(.05f,.05f,.08f));
        Parte(PrimitiveType.Cube,cuerpo.transform,new Vector3(-.11f,1.96f,.22f),new Vector3(.15f,.035f,.05f),pelo,new Vector3(0,0,8));
        Parte(PrimitiveType.Cube,cuerpo.transform,new Vector3(.11f,1.96f,.22f),new Vector3(.15f,.035f,.05f),pelo,new Vector3(0,0,-8));
        Parte(PrimitiveType.Cube,cuerpo.transform,new Vector3(0,1.76f,.23f),new Vector3(.06f,.12f,.06f),piel);
        Parte(PrimitiveType.Cube,cuerpo.transform,new Vector3(0,1.66f,.22f),new Vector3(.16f,.035f,.05f),new Color(.55f,.22f,.2f));
        Parte(PrimitiveType.Cube,cuerpo.transform,new Vector3(0,1.56f,.14f),new Vector3(.38f,.14f,.14f),acento);
        Parte(PrimitiveType.Sphere,cuerpo.transform,new Vector3(-.16f,1.76f,.19f),new Vector3(.07f,.05f,.04f),new Color(.95f,.62f,.55f));
        Parte(PrimitiveType.Sphere,cuerpo.transform,new Vector3(.16f,1.76f,.19f),new Vector3(.07f,.05f,.04f),new Color(.95f,.62f,.55f));
        for(int f=-2;f<=2;f++) Parte(PrimitiveType.Cube,cuerpo.transform,new Vector3(f*.09f,2.04f-Mathf.Abs(f)*.02f,.14f),new Vector3(.08f,.14f,.08f),pelo,new Vector3(12,0,f*10));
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
        var rifle=new GameObject("Rifle"); rifle.transform.SetParent(cuerpo.transform,false);
        rifle.transform.localPosition=new Vector3(.02f,1.22f,.42f); rifle.transform.localRotation=Quaternion.Euler(0,-18,18);
        Color metal=new Color(.1f,.1f,.12f);
        Parte(PrimitiveType.Cube,rifle.transform,Vector3.zero,new Vector3(.95f,.13f,.13f),metal);
        Parte(PrimitiveType.Cylinder,rifle.transform,new Vector3(.62f,.02f,0),new Vector3(.05f,.34f,.05f),metal,new Vector3(0,0,90));
        Parte(PrimitiveType.Cube,rifle.transform,new Vector3(-.58f,-.05f,0),new Vector3(.3f,.2f,.1f),new Color(.35f,.2f,.1f));
        Parte(PrimitiveType.Cube,rifle.transform,new Vector3(.08f,-.2f,0),new Vector3(.12f,.3f,.09f),metal,new Vector3(0,0,12));
        Parte(PrimitiveType.Cube,rifle.transform,new Vector3(.18f,.14f,0),new Vector3(.22f,.09f,.09f),metal);
        Parte(PrimitiveType.Cube,rifle.transform,new Vector3(.3f,-.02f,.08f),new Vector3(.5f,.07f,.04f),ropa);
        // Silueta 3D distinta por arma (orden unity-fix, no solo color)
        if(arma==0||arma==8||arma==9){ rifle.transform.localScale=new Vector3(.55f,.8f,.8f); } // pistolas/revolver cortos
        if(arma==1||arma==5){ Parte(PrimitiveType.Cylinder,rifle.transform,new Vector3(.45f,-.12f,0),new Vector3(.07f,.4f,.07f),new Color(.45f,.28f,.14f),new Vector3(0,0,90)); } // escopeta tubo inferior, sin mira optica
        if(arma==5){ Parte(PrimitiveType.Cylinder,rifle.transform,new Vector3(.45f,.1f,0),new Vector3(.06f,.4f,.06f),metal,new Vector3(0,0,90)); } // DP-12 dos canones
        if(arma==2||arma==3||arma==4){ Parte(PrimitiveType.Cube,rifle.transform,new Vector3(.28f,.2f,0),new Vector3(.16f,.1f,.07f),metal); Parte(PrimitiveType.Sphere,rifle.transform,new Vector3(.28f,.2f,.05f),new Vector3(.05f,.05f,.03f),new Color(.2f,.7f,.9f)); } // fusil mira x4
        if(arma==6){ rifle.transform.localScale=new Vector3(1.35f,.85f,.85f); Parte(PrimitiveType.Cylinder,rifle.transform,new Vector3(.15f,.24f,0),new Vector3(.09f,.34f,.09f),metal,new Vector3(0,0,90)); Parte(PrimitiveType.Sphere,rifle.transform,new Vector3(.15f,.24f,.06f),new Vector3(.06f,.06f,.03f),new Color(.2f,.7f,.9f)); } // AWM mira x8 larga
        if(arma==7){ Parte(PrimitiveType.Cube,rifle.transform,new Vector3(.02f,-.3f,0),new Vector3(.34f,.3f,.22f),new Color(.22f,.3f,.18f)); Parte(PrimitiveType.Cylinder,rifle.transform,new Vector3(.55f,.16f,0),new Vector3(.04f,.3f,.04f),metal,new Vector3(0,0,90)); } // M249 caja + bipode
        if(personaje==0) Parte(PrimitiveType.Cube,cuerpo.transform,new Vector3(-.3f,.95f,-.34f),new Vector3(.34f,.7f,.06f),ropa,new Vector3(8,0,6));
        if(personaje==1){ Parte(PrimitiveType.Cube,cuerpo.transform,new Vector3(0,1.22f,.24f),new Vector3(.5f,.55f,.08f),new Color(.15f,.2f,.3f)); Parte(PrimitiveType.Cube,cuerpo.transform,new Vector3(0,1.22f,.29f),new Vector3(.4f,.08f,.03f),acento); }
        if(personaje==2) Parte(PrimitiveType.Cylinder,cuerpo.transform,new Vector3(0,.78f,0),new Vector3(.72f,.28f,.72f),acento);
        if(personaje==3) Parte(PrimitiveType.Cube,cuerpo.transform,new Vector3(0,1.05f,-.36f),new Vector3(.62f,1.15f,.06f),new Color(.12f,.4f,.28f),new Vector3(6,0,0));
    }

    void Start()
    {
        texBlanca=Tex(Color.white); for(int bi=0;bi<10;bi++) bannerTex[bi]=Resources.Load<Texture2D>("Banners/banner"+(bi+1).ToString("00"));
        var luz=new GameObject("Luz"); var l=luz.AddComponent<Light>();
        l.type=LightType.Directional; l.intensity=1.25f; l.shadows=LightShadows.Soft; l.shadowStrength=.55f;
        RenderSettings.fog=true; RenderSettings.fogColor=new Color(.45f,.6f,.66f); RenderSettings.fogDensity=.008f; l.color=new Color(1f,.85f,.7f);
        luz.transform.rotation=Quaternion.Euler(50,-30,0);
        RenderSettings.ambientLight=new Color(.4f,.42f,.4f);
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
        // luna
        var luna=GameObject.CreatePrimitive(PrimitiveType.Sphere);
        luna.transform.position=new Vector3(17,15,42); luna.transform.localScale=Vector3.one*3.4f;
        Pintar(luna,new Color(.95f,.93f,.82f));
        jugador=new GameObject("Jugador");
        ConstruirPersonaje();
        var plataforma=GameObject.CreatePrimitive(PrimitiveType.Cylinder);
        plataforma.transform.position=new Vector3(0,.07f,0); plataforma.transform.localScale=new Vector3(3.6f,.18f,3.6f);
        Pintar(plataforma,new Color(.1f,.42f,.48f));
        var anillo=GameObject.CreatePrimitive(PrimitiveType.Cylinder);
        anillo.transform.position=new Vector3(0,.05f,0); anillo.transform.localScale=new Vector3(4.1f,.06f,4.1f);
        Pintar(anillo,new Color(1f,.75f,.15f));
        camaraObj=new GameObject("Camara");
        var cam=camaraObj.AddComponent<Camera>();
        cam.clearFlags=CameraClearFlags.SolidColor; cam.backgroundColor=new Color(.35f,.62f,.72f);
        camaraObj.AddComponent<AudioListener>();
        SetCamaraLobby(); PedirCuenta();
    }

    void SetCamaraLobby()
    {
        camaraObj.transform.position=new Vector3(0,2.05f,-5.1f);
        camaraObj.GetComponent<Camera>().backgroundColor=new Color(.35f,.62f,.72f);
        camaraObj.transform.LookAt(new Vector3(0,1.45f,0));
        jugador.transform.position=new Vector3(0,.18f,0);
        jugador.transform.rotation=Quaternion.Euler(0,180,0);
        jugador.transform.localScale=Vector3.one*1.95f;
    }

    void StartMatch()
    {
        foreach(var z in zombies) Destroy(z);
        zombies.Clear(); zombieVida.Clear();
        vida=100; municion=Armamento.Stats[arma].cargador; disparoCd=0; recargaT=0; if(mapa==4){ if(!ciudadGenerada){ciudadObj=new GameObject("GeneradorCiudad1000km"); var gen=ciudadObj.AddComponent<GeneradorCiudad1000km>(); gen.generarAlIniciar=false; gen.Generar(); ciudadGenerada=true;} var cz=GameObject.Find("CiudadZombie"); if(cz) cz.SetActive(true); RenderSettings.fogDensity=.0015f; camaraObj.GetComponent<Camera>().farClipPlane=700f; aviso="Ciudad 1000 km2: LOD+frustum, sin oclusion runtime"; } else { var cz=GameObject.Find("CiudadZombie"); if(cz) cz.SetActive(false); RenderSettings.fogDensity=.008f; camaraObj.GetComponent<Camera>().farClipPlane=1000f; } bajas=0; oleada=1; spawnTimer=0; victoria=false; especialUsos=2;
        jugador.transform.localScale=Vector3.one;
        jugador.transform.position=new Vector3(0,0,-2); camYaw=0; velY=0; agachado=false; saltando=false;
        screen=Pantalla.Partida;
    }

    void SpawnZombie()
    {
        var z=new GameObject("Zombie");
        float a=Random.Range(0,Mathf.PI*2);
        z.transform.position=jugador.transform.position+new Vector3(Mathf.Cos(a)*20,0,Mathf.Sin(a)*20);
        Color pielZ=new Color(.42f,.68f,.32f), ropaZ=new Color(.24f,.3f,.2f);
        Parte(PrimitiveType.Capsule,z.transform,new Vector3(-.16f,.48f,0),new Vector3(.24f,.5f,.26f),new Color(.2f,.2f,.18f));
        Parte(PrimitiveType.Capsule,z.transform,new Vector3(.16f,.48f,0),new Vector3(.24f,.5f,.26f),new Color(.2f,.2f,.18f));
        Parte(PrimitiveType.Capsule,z.transform,new Vector3(0,1.18f,0),new Vector3(.6f,.48f,.4f),ropaZ);
        Parte(PrimitiveType.Capsule,z.transform,new Vector3(-.42f,1.25f,.3f),new Vector3(.18f,.42f,.18f),pielZ,new Vector3(75,0,15));
        Parte(PrimitiveType.Capsule,z.transform,new Vector3(.42f,1.25f,.3f),new Vector3(.18f,.42f,.18f),pielZ,new Vector3(75,0,-15));
        Parte(PrimitiveType.Sphere,z.transform,new Vector3(0,1.82f,0),new Vector3(.44f,.5f,.44f),pielZ);
        Parte(PrimitiveType.Sphere,z.transform,new Vector3(-.1f,1.86f,.21f),new Vector3(.07f,.07f,.04f),new Color(.9f,.1f,.08f));
        Parte(PrimitiveType.Sphere,z.transform,new Vector3(.1f,1.86f,.21f),new Vector3(.07f,.07f,.04f),new Color(.9f,.1f,.08f));
        Parte(PrimitiveType.Cube,z.transform,new Vector3(.12f,1.25f,.22f),new Vector3(.3f,.42f,.05f),new Color(.55f,.08f,.06f));
        Parte(PrimitiveType.Cube,z.transform,new Vector3(0,1.62f,.2f),new Vector3(.3f,.1f,.08f),new Color(.4f,.06f,.05f));
        int variante=Random.Range(0,3);
        Parte(PrimitiveType.Cube,z.transform,new Vector3(0,1.56f,.24f),new Vector3(.24f,.07f,.14f),pielZ,new Vector3(18,0,0));
        for(int d=-2;d<=2;d++) Parte(PrimitiveType.Cube,z.transform,new Vector3(d*.055f,1.63f,.27f),new Vector3(.035f,.07f,.03f),new Color(.92f,.9f,.78f));
        foreach(var sx in new[]{-1f,1f}) for(int g=0;g<3;g++)
            Parte(PrimitiveType.Cube,z.transform,new Vector3(sx*.42f+(g-1)*.06f,1.02f,.62f),new Vector3(.035f,.16f,.035f),new Color(.85f,.82f,.7f),new Vector3(35,0,(g-1)*14));
        Parte(PrimitiveType.Cube,z.transform,new Vector3(-.18f,1.05f,.23f),new Vector3(.22f,.3f,.04f),pielZ,new Vector3(0,0,12));
        Parte(PrimitiveType.Sphere,z.transform,new Vector3(.2f,1.9f,.16f),new Vector3(.16f,.12f,.08f),new Color(.5f,.06f,.05f));
        Parte(PrimitiveType.Sphere,z.transform,new Vector3(-.14f,2.04f,-.05f),new Vector3(.3f,.14f,.3f),new Color(.12f,.1f,.08f));
        if(variante==0) Parte(PrimitiveType.Cube,z.transform,new Vector3(0,1.3f,.24f),new Vector3(.44f,.12f,.04f),new Color(.6f,.1f,.08f));
        if(variante==1){ z.transform.localScale=Vector3.one*1.18f; Parte(PrimitiveType.Capsule,z.transform,new Vector3(0,1.25f,0),new Vector3(.78f,.5f,.5f),ropaZ); }
        if(variante==2){ z.transform.localScale=Vector3.one*.88f; }
        zombies.Add(z); zombieVida.Add(30+oleada*10);
    }

    void Update()
    {
        if(ruletaTimer>0) ruletaTimer-=Time.deltaTime;
        if(screen==Pantalla.Lobby){ jugador.transform.rotation=Quaternion.Euler(0,180+Mathf.Sin(Time.time*.6f)*16f,0);
            jugador.transform.position=new Vector3(0,.18f+Mathf.Sin(Time.time*2f)*.03f,0); }
        if(screen!=Pantalla.Partida) return;
        if(Input.GetKey(KeyCode.Q)) camYaw-=90*Time.deltaTime;
        if(Input.GetKey(KeyCode.E)) camYaw+=90*Time.deltaTime;
        if(Input.GetMouseButton(1)) camYaw+=Input.GetAxis("Mouse X")*4f;
        agachado=Input.GetKey(KeyCode.LeftControl)||Input.GetKey(KeyCode.C)||agachadoTouch;
        if((Input.GetKeyDown(KeyCode.Space)||saltoTouch)&&!saltando){velY=5.2f;saltando=true;saltoTouch=false;}
        Vector3 fwd=new Vector3(Mathf.Sin(camYaw*Mathf.Deg2Rad),0,Mathf.Cos(camYaw*Mathf.Deg2Rad));
        Vector3 right=new Vector3(fwd.z,0,-fwd.x);
        Vector3 mov=right*(Input.GetAxis("Horizontal")+joy.x)+fwd*(Input.GetAxis("Vertical")+joy.y);
        if(mov.magnitude>1) mov.Normalize();
        jugador.transform.position+=mov*(agachado?3f:6f)*Time.deltaTime;
        var p=jugador.transform.position;
        float lim=mapa==4?15000f:34f; p.x=Mathf.Clamp(p.x,-lim,lim); p.z=Mathf.Clamp(p.z,mapa==4?-15000f:-14f,mapa==4?15000f:34f);
        if(saltando){velY-=13f*Time.deltaTime;p.y+=velY*Time.deltaTime;if(p.y<=0){p.y=0;saltando=false;velY=0;}}
        else p.y=mov.magnitude>.1f?Mathf.Abs(Mathf.Sin(Time.time*9f))*.06f:0;
        jugador.transform.position=p;
        jugador.transform.localScale=new Vector3(1,agachado?.72f:1,1);
        jugador.transform.rotation=Quaternion.Euler(0,camYaw,0);
        camaraObj.GetComponent<Camera>().backgroundColor=new Color(.5f,.66f,.7f);
        camaraObj.transform.position=p-fwd*7f+Vector3.up*3.4f;
        camaraObj.transform.LookAt(p+Vector3.up*1.5f+fwd*8f);
        spawnTimer-=Time.deltaTime;
        if(spawnTimer<=0 && zombies.Count<4+oleada*2){ SpawnZombie(); spawnTimer=1.6f; }
        for(int i=zombies.Count-1;i>=0;i--)
        {
            var z=zombies[i]; if(z==null){zombies.RemoveAt(i);zombieVida.RemoveAt(i);continue;}
            Vector3 dir=p-z.transform.position; dir.y=0;
            z.transform.position+=dir.normalized*(1.7f+oleada*.15f)*Time.deltaTime;
            if(dir.magnitude>.1f) z.transform.rotation=Quaternion.LookRotation(dir);
            if(dir.magnitude<1.4f) vida-=8*Time.deltaTime;
        }
        if(Input.GetKeyDown(KeyCode.Tab)||cambiarTouch){cambiarTouch=false;for(int k=1;k<=armas.Length;k++){int n=(arma+k)%armas.Length;if(armasTiene[n]){arma=n;aviso=armas[n];break;}}}
        disparoCd-=Time.deltaTime; if(recargaT>0){recargaT-=Time.deltaTime; if(recargaT<=0) municion=Armamento.Stats[arma].cargador;} if((Input.GetMouseButtonDown(0)||disparando) && municion>0 && disparoCd<=0 && recargaT<=0)
        {
            // Solo disparo si el toque no fue en joystick/botones: disparando lo pone el boton DISPARAR.
            if(disparando||Input.mousePosition.x>UnityEngine.Screen.width*.35f){
            municion--; disparoCd=Armamento.Stats[arma].cadencia; disparando=false;
            int mejor=-1; float md=Armamento.Stats[arma].alcance;
            for(int i=0;i<zombies.Count;i++){ Vector3 d=zombies[i].transform.position-p; float dist=d.magnitude; float ang=Vector3.Angle(fwd,d); if(dist<md&&ang<28){md=dist;mejor=i;} }
            if(mejor>=0){ zombieVida[mejor]-=Armamento.Stats[arma].dano*Armamento.Stats[arma].perdigones; if(zombieVida[mejor]<=0){ Destroy(zombies[mejor]); zombies.RemoveAt(mejor); zombieVida.RemoveAt(mejor); bajas++; if(bajas%8==0) oleada++; } }
            }
        }
        if(Input.GetKeyDown(KeyCode.R)&&recargaT<=0) recargaT=Armamento.Stats[arma].recarga;
        if(vida<=0){ victoria=false; screen=Pantalla.Fin; }
        if(bajas>=24){ victoria=true; monedas+=300; screen=Pantalla.Fin; }
    }

    // ---------- GUI 1600x900 escalada ----------
    void Styles()
    {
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
        botonAmarillo.active.textColor=new Color(.12f,.09f,.02f);
    }
    void Rect(float x,float y,float w,float h,Color c)
    { GUI.color=c; GUI.DrawTexture(new UnityEngine.Rect(x,y,w,h),texBlanca); GUI.color=Color.white; }
    void Panel(float x,float y,float w,float h,Color c)
    {
        Rect(x,y,w,h,new Color(0,0,0,.55f));
        Rect(x+2,y+2,w-4,h-4,c);
        Rect(x+2,y+2,w-4,3,new Color(1,1,1,.28f));
    }
    bool Btn(float x,float y,float w,float h,string t,Color c,int fuente=25)
    {
        GUI.backgroundColor=c;
        bool r=GUI.Button(new UnityEngine.Rect(x,y,w,h),t,new GUIStyle(boton){fontSize=fuente});
        GUI.backgroundColor=Color.white;
        Rect(x,y,w,3,new Color(1,1,1,.45f)); Rect(x,y,3,h,new Color(1,1,1,.25f));
        Rect(x,y+h-5,w,5,new Color(0,0,0,.45f)); Rect(x+w-3,y,3,h,new Color(0,0,0,.35f));
        Rect(x+6,y+6,34,4,new Color(1f,.72f,.12f,.9f));
        return r;
    }
    bool BtnIcono(float x,float y,float w,float h,string icono,string t,Color c)
    {
        bool r=Btn(x,y,w,h,"",c);
        // icono propio dibujado: rombo dorado con simbolo
        Rect(x+14,y+h/2-19,38,38,new Color(1f,.72f,.12f));
        Rect(x+19,y+h/2-14,28,28,new Color(.12f,.14f,.16f));
        GUI.Label(new UnityEngine.Rect(x+14,y+h/2-19,38,38),icono,centrado);
        var s=new GUIStyle(centrado){alignment=TextAnchor.MiddleLeft,fontSize=26};
        GUI.Label(new UnityEngine.Rect(x+64,y,w-70,h),t,s);
        return r;
    }
    void Lab(float x,float y,float w,float h,string t,GUIStyle s=null)
    { GUI.Label(new UnityEngine.Rect(x,y,w,h),t,s??texto); }

    void TopBar()
    {
        Panel(0,0,1600,78,new Color(.04f,.16f,.2f,.92f));
        // avatar + nombre + nivel
        Panel(12,8,330,62,new Color(.35f,.16f,.5f,.95f));
        Rect(20,14,50,50,paleta[personaje,2]);
        Rect(20,14,50,16,paleta[personaje,1]);
        Rect(32,38,7,7,Color.black); Rect(51,38,7,7,Color.black);
        Lab(82,8,250,30,cuentaNombre.ToUpper()+"  NV."+nivel,new GUIStyle(texto){fontStyle=FontStyle.Bold,fontSize=21});
        Lab(82,38,250,26,(cuentaBadge!=""?cuentaBadge+"  ":"")+"ID "+cuentaId,new GUIStyle(textoChico){fontSize=16});
        if(!cuentaOk && Btn(352,14,170,50,"INICIAR SESION",new Color(.85f,.55f,.1f),15)) AbrirLogin();
        // monedas y oro centro
        Panel(560,14,230,50,new Color(.06f,.1f,.12f,.9f));
        Rect(576,24,30,30,new Color(1f,.72f,.12f)); Lab(576,24,30,30,"●",new GUIStyle(centrado){fontSize=20});
        Lab(614,22,165,34,monedas.ToString(),centrado);
        Panel(810,14,190,50,new Color(.06f,.1f,.12f,.9f));
        Rect(826,24,30,30,new Color(.3f,.75f,1f)); Lab(826,24,30,30,"★",new GUIStyle(centrado){fontSize=20});
        Lab(862,22,125,34,oro.ToString(),centrado);
        Lab(610,84,380,26,"DEAD HORIZON",new GUIStyle(textoChico){alignment=TextAnchor.MiddleCenter,fontStyle=FontStyle.Bold});
        // iconos derecha funcionales
        if(Btn(1180,12,92,54,"CORREO",new Color(.1f,.3f,.38f),16)) screen=Pantalla.Correo;
        if(Btn(1284,12,92,54,"AMIGOS",new Color(.1f,.3f,.38f),16)) screen=Pantalla.Amigos;
        if(Btn(1388,12,92,54,"AJUSTES",new Color(.1f,.3f,.38f),16)) screen=Pantalla.Ajustes;
        if(Btn(1492,12,92,54,sonido?"SONIDO":"MUDO",new Color(.1f,.3f,.38f),16)) sonido=!sonido;
    }

    void FondoPantalla(string t)
    {
        Rect(0,78,1600,822,new Color(.05f,.13f,.16f,.96f));
        Lab(500,92,600,60,t,titulo);
        if(aviso!="") Lab(300,800,1000,34,aviso,new GUIStyle(centrado){fontSize=22});
        if(Btn(30,790,200,72,"VOLVER",new Color(.12f,.22f,.26f))){ screen=Pantalla.Lobby; aviso=""; SetCamaraLobby(); }
    }

    void Lobby()
    {
        // menu izquierdo vertical (sin eventos, sin banners)
        float y=120;
        if(BtnIcono(24,y,252,66,"$","TIENDA",new Color(.08f,.2f,.24f,.94f))) screen=Pantalla.Tienda; y+=78;
        if(BtnIcono(24,y,252,66,"O","RULETA",new Color(.08f,.2f,.24f,.94f))) screen=Pantalla.Ruleta; y+=78;
        if(BtnIcono(24,y,252,66,"P","PASE",new Color(.08f,.2f,.24f,.94f))) screen=Pantalla.Pase; y+=78;
        if(BtnIcono(24,y,252,66,"=","MISIONES",new Color(.08f,.2f,.24f,.94f))) screen=Pantalla.Misiones; y+=78;
        if(BtnIcono(24,y,252,66,"@","PERFIL",new Color(.08f,.2f,.24f,.94f))) screen=Pantalla.Perfil;
        // columna amigos derecha
        string[] amigos={"Kary305","Yuki-test","Yuki2Muse","Invitar"};
        Color[] av={new Color(.9f,.5f,.7f),new Color(.4f,.8f,.9f),new Color(.6f,.9f,.5f),new Color(.9f,.8f,.4f)};
        for(int i=0;i<4;i++)
        {
            float fy=110+i*104;
            Panel(1368,fy,208,92,new Color(.06f,.14f,.18f,.88f));
            Rect(1380,fy+10,52,52,av[i]);
            Rect(1380,fy+10,52,15,new Color(.1f,.1f,.12f));
            Lab(1376,fy+64,190,24,amigos[i],new GUIStyle(textoChico){alignment=TextAnchor.MiddleCenter,fontSize=17});
            GUI.backgroundColor=new Color(.15f,.5f,.3f); bool inv=GUI.Button(new UnityEngine.Rect(1444,fy+14,118,40),"INVITAR",new GUIStyle(boton){fontSize=14}); GUI.backgroundColor=Color.white; if(inv)
            { aviso="Invitacion enviada a "+amigos[i]; screen=Pantalla.Amigos; }
        }
        if(aviso!="") Lab(500,120,600,34,aviso,new GUIStyle(centrado){fontSize=22});
        // personaje nombre
        Lab(650,712,300,44,personajes[personaje],titulo);
        // tarjeta modo/mapa + INICIAR
        Panel(1080,548,496,104,new Color(.07f,.3f,.42f,.95f));
        Lab(1104,560,330,36,modos[modo].ToUpper(),new GUIStyle(texto){fontStyle=FontStyle.Bold,fontSize=27});
        Lab(1104,600,330,32,mapas[mapa]+"  -  "+armas[arma],textoChico);
        if(Btn(1396,560,52,52,"<",new Color(.12f,.4f,.5f),24)) modo=(modo+modos.Length-1)%modos.Length;
        if(Btn(1456,560,52,52,">",new Color(.12f,.4f,.5f),24)) modo=(modo+1)%modos.Length;
        if(Btn(1396,616,112,28,"MODO / MAPA",new Color(.12f,.4f,.5f),13)) screen=Pantalla.Sala;
        GUI.backgroundColor=new Color(1f,.78f,.08f);
        if(GUI.Button(new UnityEngine.Rect(1080,664,496,104),"INICIAR",botonAmarillo)) StartMatch();
        GUI.backgroundColor=Color.white;
        // fila secundaria visible: todos funcionales
        string[] sec={"CLAN","LOGROS","RANKING","RANGO","ESTADISTICAS","MAPA","COFRES"};
        Pantalla[] secP={Pantalla.Clan,Pantalla.Logros,Pantalla.Ranking,Pantalla.Rango,Pantalla.Estadisticas,Pantalla.Mapa,Pantalla.Cofres};
        for(int si=0;si<sec.Length;si++) if(Btn(24+si*151,738,143,56,sec[si],si==6?new Color(.55f,.4f,.1f,.95f):new Color(.08f,.2f,.26f,.95f),15)) screen=secP[si];
        // barra inferior
        Panel(0,806,1600,94,new Color(.04f,.14f,.18f,.96f));
        Panel(24,820,86,66,new Color(.75f,.12f,.1f));
        Lab(24,836,86,36,"DH",new GUIStyle(centrado){fontSize=34});
        if(BtnIcono(140,822,300,62,"#","INVENTARIO",new Color(.08f,.2f,.26f))) screen=Pantalla.Inventario;
        if(BtnIcono(460,822,260,62,"/","ARMAS",new Color(.08f,.2f,.26f))) screen=Pantalla.Armas;
        if(BtnIcono(740,822,260,62,"*","PRESET",new Color(.08f,.2f,.26f))) screen=Pantalla.Preset;
        if(BtnIcono(1020,822,280,62,"!","ESPECIAL",new Color(.08f,.2f,.26f))) screen=Pantalla.Especial;
        if(BtnIcono(1320,822,256,62,"@","PERSONAJE",new Color(.08f,.2f,.26f))) screen=Pantalla.Personaje;
    }

    void OnGUI()
    {
        GUI.color=Color.white; GUI.backgroundColor=Color.white; GUI.contentColor=Color.white;
        float escala=Mathf.Min(UnityEngine.Screen.width/1600f,UnityEngine.Screen.height/900f);
        GUI.matrix=Matrix4x4.TRS(new Vector3((UnityEngine.Screen.width-1600*escala)/2,(UnityEngine.Screen.height-900*escala)/2,0),Quaternion.identity,Vector3.one*escala);
        Styles();
        if(screen!=Pantalla.Partida && screen!=Pantalla.Pausa) TopBar();
        switch(screen)
        {
            case Pantalla.Lobby: Lobby(); break;
            case Pantalla.Tienda: case Pantalla.Armas:
                FondoPantalla(screen==Pantalla.Tienda?"TIENDA NUEVA v256":"ARMAS");
                // Personaje a la izquierda con arma equipada (estructura de referencia, arte propio)
                Panel(36,150,330,560,new Color(.07,.18,.22,.96f));
                Rect(146,190,110,110,paleta[personaje,2]); Rect(146,190,110,34,paleta[personaje,1]);
                Rect(172,228,22,18,Color.white); Rect(212,228,22,18,Color.white); Rect(179,232,9,11,Color.black); Rect(219,232,9,11,Color.black); Rect(170,220,26,6,paleta[personaje,1]); Rect(210,220,26,6,paleta[personaje,1]); Rect(198,246,8,18,paleta[personaje,2]); Rect(188,272,30,6,new Color(.55f,.22f,.2f));
                Rect(116,305,170,190,paleta[personaje,0]); Rect(166,320,70,150,new Color(.92f,.92f,.9f));
                Rect(76,320,42,170,paleta[personaje,0]); Rect(284,320,42,170,paleta[personaje,0]);
                Rect(126,500,58,150,new Color(.16f,.18f,.22f)); Rect(218,500,58,150,new Color(.16f,.18f,.22f));
                Rect(70,430,260,22,new Color(.1f,.1f,.12f)); Rect(250,452,18,54,new Color(.1f,.1f,.12f)); Rect(300,420,54,14,new Color(.1f,.1f,.12f));
                Lab(36,656,330,34,personajes[personaje]+"  ·  "+armas[arma],centrado);
                if(screen==Pantalla.Tienda){ string[] tabs={"ARMAS","BANNERS","EQUIPO"};
                    for(int tb=0;tb<3;tb++) if(Btn(400+tb*370,150,340,56,tabs[tb],tb==tiendaTab?new Color(.85f,.55f,.1f):new Color(.12f,.3f,.38f),21)) tiendaTab=tb;
                    if(tiendaTab==1){
                        for(int it=0;it<10;it++){ float x=400+(it%3)*380, yy=225+(it/3)*168; int pr=500+it*100;
                            Panel(x,yy,350,150,it==bannerEquipado?new Color(.55f,.4f,.1f):new Color(.08f,.2f,.26f));
                            if(bannerTex[it]!=null) GUI.DrawTexture(new UnityEngine.Rect(x+15,yy+10,320,88),bannerTex[it]);
                            Lab(x,yy+100,350,28,bannerNombres[it]+" 736x259",new GUIStyle(centrado){fontSize=18});
                            if(Btn(x+65,yy+128,220,34,it==bannerEquipado?"EQUIPADO":"● "+pr+" EQUIPAR",new Color(.95f,.68f,.08f),16)){ if(monedas>=pr||it==bannerEquipado){bannerEquipado=it;aviso=bannerNombres[it]+" equipado";} else aviso="Te faltan monedas"; } }
                        break; }
                    if(tiendaTab>0){
                        string[,] items=new[,]{{"nv","Mira nocturna 3x","350","Epico"},{"sup","Silenciador universal","250","Raro"},{"municion","Municion","80","Comun"}};
                        for(int it=0;it<3;it++){ float x=400+it*380; Panel(x,250,350,390,new Color(.08f,.2f,.26f)); Rect(x+95,300,160,130,tiendaTab==1?new Color(.65f,.15f,.35f):new Color(.2f,.5f,.3f)); Lab(x,455,350,40,items[it,1],centrado); Lab(x,500,350,32,items[it,3],centrado);
                        if(Btn(x+45,552,260,58,"● "+items[it,2]+" COMPRAR",new Color(.95f,.68f,.08f),19)){ if(!cuentaOk){aviso="Inicia sesion para comprar";AbrirLogin();} else {
#if UNITY_WEBGL && !UNITY_EDITOR
                            DH_BuyItem(items[it,0]);
#endif
                        } } }
                        break; } }
                for(int i=0;i<armas.Length;i++)
                {
                    int precio=armaPrecios[i];
                    float x=400+(i%3)*380, yy=230+(i/3)*168;
                    Color rc=rarezas[i]=="Legendaria"?new Color(.95f,.62f,.08f):rarezas[i]=="Epica"?new Color(.55f,.25f,.8f):rarezas[i]=="Rara"?new Color(.15f,.45f,.85f):new Color(.35f,.45f,.4f);
                    Panel(x,yy,350,150,new Color(.08f,.2f,.26f)); Rect(x,yy,350,10,rc);
                    Rect(x+70,yy+42,190,18,new Color(.1f,.1f,.12f)); Rect(x+205,yy+60,20,42,new Color(.1f,.1f,.12f)); Rect(x+45,yy+48,42,28,new Color(.35f,.2f,.1f));
                    Lab(x+16,yy+14,318,28,armas[i]+"  ·  "+rarezas[i],new GUIStyle(centrado){fontSize=20}); Lab(x+10,yy+76,330,26,"DMG "+Armamento.Stats[i].dano+"x"+Armamento.Stats[i].perdigones+"  MAG "+Armamento.Stats[i].cargador+"  ALC "+Armamento.Stats[i].alcance+"m",new GUIStyle(centrado){fontSize=16});
                    string t=armasTiene[i]?(i==arma?"EQUIPADA":"EQUIPAR"):"● "+precio+" COMPRAR";
                    if(Btn(x+45,yy+104,260,40,t,i==arma?new Color(.2f,.55f,.25f):new Color(.95f,.68f,.08f),18))
                    {
                        if(armasTiene[i]){ arma=i; aviso=armas[i]+" equipada"; }
                        else if(!cuentaOk){ aviso="Inicia sesion para comprar"; AbrirLogin(); }
                        else {
#if UNITY_WEBGL && !UNITY_EDITOR
                            DH_BuyItem(armaIds[i]);
#endif
                        }
                    }
                }
                break;
            case Pantalla.Ruleta:
                FondoPantalla("RULETA");
                Panel(520,210,560,360,new Color(.1f,.24f,.3f));
                Lab(520,250,560,60,ruletaTimer>0?"GIRANDO...":"Premio: 100 a 500 monedas",centrado);
                Rect(760,340,80,80,new Color(1f,.72f,.12f));
                Lab(760,362,80,40,"$",new GUIStyle(centrado){fontSize=40});
                if(Btn(620,600,360,80,"GIRAR 100",new Color(.85f,.55f,.1f)) && ruletaTimer<=0)
                {
                    if(monedas>=100){ monedas-=100; ruletaTimer=1.2f; int premio=100+Random.Range(0,5)*100; monedas+=premio; aviso="Ganaste "+premio+" monedas"; }
                    else aviso="Te faltan monedas";
                }
                break;
            case Pantalla.Pase:
                FondoPantalla("PASE DE BATALLA");
                for(int i=0;i<5;i++)
                {
                    float x=140+i*272;
                    Panel(x,240,240,300,i<paseNivel?new Color(.55f,.4f,.1f):new Color(.08f,.2f,.26f));
                    Lab(x,270,240,44,"NIVEL "+(i+1),centrado);
                    Lab(x,350,240,80,(i+1)*100+"\nmonedas",centrado);
                }
                if(Btn(590,600,420,80,paseReclamado?"RECLAMADO":"RECLAMAR NIVEL "+paseNivel,new Color(.85f,.55f,.1f)) && !paseReclamado)
                { monedas+=paseNivel*100; paseReclamado=true; aviso="Recompensa del pase reclamada"; }
                break;
            case Pantalla.Misiones:
                FondoPantalla("MISIONES");
                string[] mis={ "Elimina 8 zombies  ("+Mathf.Min(bajas,8)+"/8)   Recompensa 150 monedas",
                               "Llega a la oleada 3  ("+oleada+"/3)   Recompensa 200 monedas",
                               "Juega una partida zombie   Recompensa 100 monedas" };
                int[] recomp={150,200,100}; bool[] lista={bajas>=8,oleada>=3,bajas>0||oleada>1};
                for(int i=0;i<3;i++){ Panel(220,210+i*150,1160,118,new Color(.08f,.2f,.26f)); Lab(260,248+i*150,760,44,mis[i],texto);
                    if(Btn(1120,238+i*150,220,62,misionReclamada[i]?"RECLAMADA":(lista[i]?"RECLAMAR":"EN CURSO"),lista[i]&&!misionReclamada[i]?new Color(.85f,.55f,.1f):new Color(.2f,.3f,.34f),19)&&lista[i]&&!misionReclamada[i]){misionReclamada[i]=true;monedas+=recomp[i];aviso="+"+recomp[i]+" monedas";} }
                break;
            case Pantalla.Perfil:
                FondoPantalla("PERFIL");
                Panel(450,200,700,440,new Color(.08f,.2f,.26f));
                Rect(520,240,110,110,paleta[personaje,2]); Rect(520,240,110,34,paleta[personaje,1]); Rect(546,282,22,18,Color.white); Rect(586,282,22,18,Color.white); Rect(553,286,9,11,Color.black); Rect(593,286,9,11,Color.black); Rect(566,324,22,6,new Color(.55f,.22f,.2f));
                Lab(670,245,430,44,cuentaNombre.ToUpper(),new GUIStyle(texto){fontSize=32,fontStyle=FontStyle.Bold});
                Lab(670,295,430,36,"ID "+cuentaId+"  Nivel "+nivel,texto);
                Lab(670,335,430,36,cuentaBadge!=""?cuentaBadge:"Sin insignia",texto);
                string[] ptabs={"RESUMEN","INSIGNIAS","HISTORIAL"};
                for(int tb=0;tb<3;tb++) if(Btn(520+tb*190,390,180,48,ptabs[tb],tb==perfilTab?new Color(.55f,.4f,.1f):new Color(.12f,.3f,.38f),16)) perfilTab=tb;
                if(perfilTab==0) Lab(520,460,560,160,"Bajas zombie: "+bajas+"\nOleada maxima: "+oleada+"\nMonedas: "+monedas+"   Oro: "+oro+"\nArma: "+armas[arma],texto);
                else if(perfilTab==1) Lab(520,460,560,160,"INSIGNIAS\n"+(cuentaBadge!=""?cuentaBadge:"Ninguna")+"\nBronce I",texto);
                else Lab(520,460,560,160,"HISTORIAL\nUltima partida: oleada "+oleada+"\nEliminados: "+bajas,texto);
                break;
            case Pantalla.Amigos:
                FondoPantalla("AMIGOS");
                string[] am={"Kary305","Yuki-test","Yuki2Muse"};
                for(int i=0;i<3;i++)
                {
                    Panel(320,210+i*150,960,118,new Color(.08f,.2f,.26f));
                    Lab(370,248+i*150,420,44,am[i],texto);
                    if(Btn(880,238+i*150,160,62,"INVITAR",new Color(.15f,.5f,.3f))) aviso="Invitacion enviada a "+am[i];
                    if(Btn(1060,238+i*150,190,62,"REGALAR 150",new Color(.85f,.55f,.1f)))
                    { if(monedas>=150){ monedas-=150; aviso="Regalaste 150 monedas a "+am[i]; } else aviso="Te faltan monedas"; }
                }
                break;
            case Pantalla.Personaje:
                FondoPantalla("PERSONAJE");
                for(int i=0;i<4;i++)
                {
                    float x=120+i*350;
                    Panel(x,220,310,380,i==personaje?new Color(.55f,.4f,.1f):new Color(.08f,.2f,.26f));
                    Rect(x+105,260,100,100,paleta[i,2]); Rect(x+105,260,100,32,paleta[i,1]);
                    Rect(x+128,300,20,16,Color.white); Rect(x+164,300,20,16,Color.white); Rect(x+134,304,8,10,Color.black); Rect(x+170,304,8,10,Color.black);
                    Rect(x+126,292,24,5,paleta[i,1]); Rect(x+162,292,24,5,paleta[i,1]); Rect(x+142,336,26,6,new Color(.55f,.22f,.2f));
                    Rect(x+85,370,140,110,paleta[i,0]); Rect(x+132,382,46,86,new Color(.92f,.92f,.9f));
                    Rect(x+62,382,30,92,paleta[i,0]); Rect(x+218,382,30,92,paleta[i,0]);
                    Rect(x+104,482,42,18,new Color(.16f,.18f,.22f)); Rect(x+164,482,42,18,new Color(.16f,.18f,.22f));
                    Lab(x,500,310,44,personajes[i],centrado);
                    if(Btn(x+45,552,220,52,i==personaje?"EN USO":"USAR",new Color(.15f,.5f,.3f)))
                    { personaje=i; ConstruirPersonaje(); aviso="Personaje: "+personajes[i]; }
                }
                break;
            case Pantalla.Sala:
                FondoPantalla("SALA Y MODO");
                for(int i=0;i<modos.Length;i++)
                    if(Btn(220,190+i*108,700,84,(i==modo?"> ":"")+modos[i],i==modo?new Color(.55f,.4f,.1f):new Color(.08f,.2f,.26f))) modo=i;
                Panel(1000,190,420,390,new Color(.08f,.2f,.26f));
                Lab(1030,240,370,60,"Mapa: "+mapas[mapa],texto);
                for(int m=0;m<mapas.Length;m++)
                    if(Btn(1030,300+m*62,360,52,mapas[m],m==mapa?new Color(.55f,.4f,.1f):new Color(.12f,.3f,.38f),19)) mapa=m;
                Lab(1030,560,370,60,"Ciudad 1000 km2: LOD+frustum\nsin oclusion runtime",textoChico);
                if(Btn(1000,500,420,96,"INICIAR",new Color(.85f,.65f,.08f))) StartMatch();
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
                    Lab(370,258+i*150,520,44,"Preset "+(i+1)+": "+personajes[personaje]+" + "+armas[arma],texto);
                    if(Btn(1020,248+i*150,220,62,"GUARDAR",new Color(.15f,.5f,.3f))) aviso="Preset "+(i+1)+" guardado";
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
                if(Btn(450,240,700,90,"SONIDO: "+(sonido?"SI":"NO"),new Color(.08f,.2f,.26f))) sonido=!sonido;
                if(Btn(450,370,700,90,"GRAFICOS: "+(calidadAlta?"ALTOS":"ESTANDAR"),new Color(.08f,.2f,.26f))) calidadAlta=!calidadAlta;
                Lab(450,495,300,40,"BRILLO",texto); brillo=GUI.HorizontalSlider(new UnityEngine.Rect(760,505,390,30),brillo,0f,1f);
                Lab(450,560,300,40,"SENSIBILIDAD",texto); sensibilidad=GUI.HorizontalSlider(new UnityEngine.Rect(760,570,390,30),sensibilidad,0f,1f);
                if(Btn(450,640,700,80,"SALA Y MODO",new Color(.08f,.2f,.26f))) screen=Pantalla.Sala;
                break;
            case Pantalla.Clan:
                FondoPantalla("CLAN"); Panel(420,220,760,360,new Color(.08f,.2f,.26f));
                Lab(470,260,660,50,"Clan actual: "+clanNombre,centrado); Lab(470,330,660,40,"Miembro: "+cuentaNombre+"  Nivel "+nivel,centrado);
                if(Btn(520,420,560,76,"CREAR CLAN DEAD HORIZON",new Color(.15f,.5f,.3f))){clanNombre="Dead Horizon";aviso="Clan creado: Dead Horizon";}
                if(Btn(520,512,560,60,"SALIR DEL CLAN",new Color(.4f,.15f,.15f))){clanNombre="Sin clan";aviso="Saliste del clan";}
                break;
            case Pantalla.Logros:
                FondoPantalla("LOGROS");
                string[] log={"Primera baja zombie: "+(bajas>0?"COMPLETADO":"0/1"),"8 bajas zombie: "+Mathf.Min(bajas,8)+"/8","Oleada 3: "+Mathf.Min(oleada,3)+"/3","Nivel 5: "+Mathf.Min(nivel,5)+"/5"};
                for(int i=0;i<log.Length;i++){Panel(320,200+i*130,960,104,new Color(.08f,.2f,.26f));Lab(370,232+i*130,860,44,log[i],texto);}
                break;
            case Pantalla.Ranking:
                FondoPantalla("RANKING"); Panel(420,220,760,380,new Color(.08f,.2f,.26f));
                Lab(470,260,660,160,"Tu posicion local\n"+cuentaNombre+"  ·  Bajas "+bajas+"  ·  Oleada "+oleada+"\nNivel "+nivel+"  ·  "+cuentaBadge,centrado);
                if(Btn(590,500,420,72,"ACTUALIZAR CUENTA",new Color(.12f,.4f,.5f))){PedirCuenta();aviso="Actualizando cuenta real...";}
                break;
            case Pantalla.Rango:
                FondoPantalla("RANGO"); Panel(420,220,760,380,new Color(.08f,.2f,.26f));
                Lab(470,260,660,160,(nivel>=10?"PLATA":nivel>=5?"BRONCE II":"BRONCE I")+"\nNivel "+nivel+"\nBajas "+bajas+"  ·  Oleada maxima "+oleada,centrado);
                if(Btn(590,500,420,72,"VER MISIONES",new Color(.85f,.55f,.1f))) screen=Pantalla.Misiones;
                break;
            case Pantalla.Estadisticas:
                FondoPantalla("ESTADISTICAS"); Panel(420,210,760,420,new Color(.08f,.2f,.26f));
                Lab(500,250,620,300,"Jugador: "+cuentaNombre+"\nID: "+cuentaId+"\nNivel: "+nivel+"\nBajas zombie: "+bajas+"\nOleada: "+oleada+"\nMonedas: "+monedas+"\nOro: "+oro+"\nArma: "+armas[arma]+"\nPersonaje: "+personajes[personaje],texto);
                break;
            case Pantalla.Mapa:
                FondoPantalla("MAPA");
                for(int m=0;m<mapas.Length;m++) if(Btn(420,190+m*104,760,84,(m==mapa?"> ":"")+mapas[m],m==mapa?new Color(.55f,.4f,.1f):new Color(.08f,.2f,.26f))) {mapa=m;aviso="Mapa: "+mapas[m];}
                if(Btn(590,720,420,64,"IR A SALA Y MODO",new Color(.12f,.4f,.5f))) screen=Pantalla.Sala;
                break;
            case Pantalla.Cofres:
                FondoPantalla("COFRES"); Panel(520,220,560,340,new Color(.35f,.25f,.1f));
                Lab(560,270,480,80,cofreAbierto?"Cofre abierto\n+1 uso especial":"Cofre de suministros\n1 uso especial",centrado);
                if(Btn(620,470,360,76,cofreAbierto?"ABIERTO":"ABRIR COFRE",new Color(.95f,.68f,.08f))&&!cofreAbierto){cofreAbierto=true;especialUsos++;aviso="Cofre abierto: +1 uso especial";}
                break;
            case Pantalla.Correo:
                FondoPantalla("CORREO");
                Panel(320,230,960,260,new Color(.08f,.2f,.26f));
                Lab(370,270,860,160,"Equipo Dead Horizon\nRecompensa de bienvenida: 50 de oro\nEl oro solo llega por correo.",texto);
                if(Btn(590,550,420,80,correoReclamado?"RECLAMADO":"RECLAMAR 50 ORO",new Color(.85f,.55f,.1f)) && !correoReclamado)
                { oro+=50; correoReclamado=true; aviso="50 de oro reclamado"; }
                break;
            case Pantalla.Partida:
                Lab(300,16,500,34,"HUD NUEVO v256",new GUIStyle(centrado){fontSize=20}); // Minimapa arriba izquierda
                Panel(20,16,230,230,new Color(.05f,.18f,.14f,.92f));
                Rect(128,124,14,14,Color.white);
                foreach(var z in zombies){ if(z==null) continue; Vector3 d=z.transform.position-jugador.transform.position; Rect(128+Mathf.Clamp(d.x*3,-100,100),124-Mathf.Clamp(d.z*3,-100,100),10,10,new Color(.9f,.15f,.1f)); }
                Lab(20,250,230,28,mapas[mapa],new GUIStyle(textoChico){alignment=TextAnchor.MiddleCenter});
                // Brujula arriba centro
                Panel(560,16,480,48,new Color(.04f,.14f,.18f,.85f));
                string[] dirs={"N","NE","E","SE","S","SO","O","NO"};
                for(int di=0;di<8;di++){ float rel=Mathf.DeltaAngle(camYaw,di*45); if(Mathf.Abs(rel)<70) Lab(780+rel*3-30,24,60,32,dirs[di],new GUIStyle(centrado){fontSize=di%2==0?24:18}); }
                Rect(796,58,8,14,new Color(1f,.72f,.12f));
                // Vivos/oleada/eliminados/municion arriba derecha
                Panel(1120,16,360,64,new Color(.04f,.14f,.18f,.85f));
                Lab(1140,24,330,44,"Oleada "+oleada+"  Eliminados "+bajas+"  Zombies "+zombies.Count,new GUIStyle(texto){fontSize=21});
                if(Btn(1500,16,80,64,"II",new Color(.08f,.2f,.26f))) screen=Pantalla.Pausa;
                // Mira central
                Rect(792,442,16,3,Color.white); Rect(798,436,3,16,Color.white); Rect(760,442,24,3,Color.white); Rect(816,442,24,3,Color.white); Rect(798,410,3,24,Color.white); Rect(798,466,3,24,Color.white);
                // HP centro abajo + arma/municion derecha
                Panel(560,812,480,64,new Color(.04f,.14f,.18f,.88f));
                Lab(580,820,220,34,"HP "+Mathf.Ceil(vida)+"  EP 100",texto);
                Rect(580,856,440,13,new Color(.15f,.15f,.15f)); Rect(580,856,440*Mathf.Clamp01(vida/100f),13,new Color(.25f,.85f,.35f)); Rect(580,844,440,8,new Color(.2f,.6f,1f));
                Panel(1180,716,380,80,new Color(.04f,.14f,.18f,.88f));
                Lab(1200,728,340,34,armas[arma],centrado); Lab(1200,760,340,30,(recargaT>0?"RECARGANDO":municion+" / "+Armamento.Stats[arma].cargador),centrado);
                // Joystick analogico abajo izquierda (mouse/tactil sobre el circulo)
                Panel(50,610,240,240,new Color(.04f,.14f,.18f,.55f));
                Rect(150,710,40,40,new Color(1,1,1,.35f));
                Rect(150+joy.x*72,710-joy.y*72,40,40,new Color(1f,.72f,.12f,.95f));
                joy=Vector2.zero;
                if(Input.GetMouseButton(0)){
                    float escala=Mathf.Min(UnityEngine.Screen.width/1600f,UnityEngine.Screen.height/900f);
                    Vector2 mp=new Vector2((Input.mousePosition.x-(UnityEngine.Screen.width-1600*escala)/2)/escala,900-(Input.mousePosition.y-(UnityEngine.Screen.height-900*escala)/2)/escala);
                    Vector2 c=new Vector2(170,730); Vector2 d=mp-c;
                    if(d.magnitude<150) joy=Vector2.ClampMagnitude(new Vector2(d.x/90f,-d.y/90f),1f);
                }
                if(Btn(1040,470,180,92,"ESPECIAL\n"+especialUsos,new Color(.45f,.25f,.6f,.95f),19)&&especialUsos>0){especialUsos--; if(especial==0)vida=Mathf.Min(100,vida+40); else if(especial==2)vida=Mathf.Min(100,vida+25); else {for(int zi=zombies.Count-1;zi>=0;zi--){Destroy(zombies[zi]);bajas++;} zombies.Clear();zombieVida.Clear();}}
                if(Btn(1240,470,150,92,"RECARGAR",new Color(.08f,.2f,.26f,.9f),18)&&recargaT<=0) recargaT=Armamento.Stats[arma].recarga;
                if(Btn(1410,470,150,92,"CAMBIAR\nARMA",new Color(.08f,.2f,.26f,.9f),18)) cambiarTouch=true;
                if(Btn(880,580,140,92,"APUNTAR",new Color(.08f,.2f,.26f,.9f),18)) camYaw+=25f;
                if(Btn(1040,580,150,92,"SALTAR",new Color(.08f,.2f,.26f,.9f),19)) saltoTouch=true;
                if(Btn(1210,580,150,92,agachadoTouch?"DE PIE":"AGACHARSE",new Color(.08f,.2f,.26f,.9f),17)) agachadoTouch=!agachadoTouch;
                if(Btn(1380,580,180,150,"DISPARAR",new Color(.75f,.16f,.12f,.95f))) disparando=true;
                break;
            case Pantalla.Pausa:
                Rect(0,0,1600,900,new Color(.03f,.08f,.1f,.9f));
                Lab(500,220,600,70,"PAUSA",titulo);
                if(Btn(560,360,480,96,"SEGUIR",new Color(.15f,.5f,.3f))) screen=Pantalla.Partida;
                if(Btn(560,480,480,80,"AJUSTES",new Color(.08f,.2f,.26f))) screen=Pantalla.Ajustes;
                if(Btn(560,590,480,96,"SALIR AL LOBBY",new Color(.08f,.2f,.26f))){ screen=Pantalla.Lobby; SetCamaraLobby(); }
                break;
            case Pantalla.Fin:
                Rect(0,0,1600,900,new Color(.1f,.04f,.04f,.92f));
                Lab(400,220,800,70,victoria?"VICTORIA":"DERROTA",titulo);
                Lab(500,340,600,50,"Eliminados "+bajas+"   Oleada "+oleada+(victoria?"   +300 monedas":""),centrado);
                if(Btn(560,470,480,96,"VOLVER AL LOBBY",new Color(.85f,.55f,.1f))){ screen=Pantalla.Lobby; SetCamaraLobby(); }
                break;
        }
        GUI.matrix=Matrix4x4.identity;
    }
}
