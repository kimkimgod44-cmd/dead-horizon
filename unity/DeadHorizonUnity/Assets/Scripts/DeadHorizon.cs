using System; using System.Collections; using System.Collections.Generic;
using UnityEngine; using UnityEngine.Networking; using UnityEngine.Rendering;
#if UNITY_WEBGL && !UNITY_EDITOR
using System.Runtime.InteropServices;
#endif
// Dead Horizon NUEVO (Unity, solo pruebas). Proyecto limpio, sin codigo del Unity viejo.
// Sin InputField de canvas: login es HTML real -> no se usa JS_MobileKeyboard_Show.
public class DeadHorizon : MonoBehaviour {
#if UNITY_WEBGL && !UNITY_EDITOR
 [DllImport("__Internal")] static extern void DH_PlayMusic(int i);
 [DllImport("__Internal")] static extern void DH_ShowLogin();
 [DllImport("__Internal")] static extern void DH_ShowLobby(string json);
 [DllImport("__Internal")] static extern void DH_SetFps(float f);
 [DllImport("__Internal")] static extern void DH_SetHud(string json);
#endif
 public const string Version="v278";
 enum State{Intro,Lobby,Play,Pause,Dead}
 State state=State.Intro; float stateT=0, fps=0, fpsT=0; int fpsN=0;
 Camera cam; Light sun, flash, muzzle; Transform player, camTarget;
 CharacterController cc; AnimatorDummy anim;
 float yaw=180,pitch=12,camDist=7.2f, vy=0; bool grounded;
 float hp=100,stam=100,hunger=100,thirst=100,infect=0,bleed=0;
 int ammo=30,reserve=120,wave=0,kills=0,loot=0,keys=0,bandages=1,food=0,water=0,fuel=1;
 float fireCd=0,reloadT=0,noise=0,genFuel=100,barricadeHp=100,dayT=.72f; bool raining=false,genOn=true;
 string nick="",playerId="",msg=""; long coins=-1,gold=-1; int level=0; bool logged=false;
 string panel=""; Vector2 scroll; int song=0; string character="Leo"; bool lobbyCamMove=true;
 List<Zombie> zombies=new List<Zombie>(); List<Pickup> pickups=new List<Pickup>();
 List<Transform> collidersHint=new List<Transform>();
 // ambiente v272 (reimplementado propio, sin codigo de terceros)
 List<Transform> sway=new List<Transform>(); List<Vector3> swayBase=new List<Vector3>();
 List<Transform> fogPlanes=new List<Transform>(); Transform skyDome,flameA,flameB,flashCone;
 Light campLight,campMoon; GameObject campLobby,batchRoot,grassGo; Transform lobbyProps; State lastVisState=(State)(-1); ParticleSystem fireflies,embers; Material postMat,grassMat; bool postOn=false;
 Vector2 joy; bool joyActive; int joyId=-1,lookId=-1; Vector2 lookLast;
 AudioSource audioSrc; AudioClip shotClip,hitClip,groanClip;
 static readonly string[] Banners={"Rey Ángel","Dragón Black","Noche de Flor","Paraiso","Bosque De La Muerte","Flor oscura","Flor azul","Conejos Locos","Ojos Lindos","Amor Reflejante","Pétalo Rosado Oscura","Kamm","Bloqueado","Mirada Brillante","Odió","Muerte Feliz","¿...?","Kambaz!!!","¿Que?","System Error 404","Huyy..","Kambaza","Estrella","El Esqueleto Emputado","404","???","Rencor","Chica Hermosa","Chica Celosa e Enojada"};
 static readonly string[] BannerIcons={"👑","🐉","🌸","🏝","🌲","🌑","💙","🐰","👀","💘","🌺","⚡","🔒","✨","💔","💀","❓","💥","⁉","🖥","😱","🔥","⭐","💀","4️⃣","❔","😤","💃","😡"};
 Dictionary<int,Texture2D> bannerTex=new Dictionary<int,Texture2D>();
 [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
 static void Boot(){ if(FindObjectOfType<DeadHorizon>()==null){ var g=new GameObject("DeadHorizon"); DontDestroyOnLoad(g); g.AddComponent<DeadHorizon>(); } }
 void Awake(){ Application.targetFrameRate=30; QualitySettings.shadows=ShadowQuality.Disable; QualitySettings.shadowDistance=24; QualitySettings.shadowResolution=ShadowResolution.Low; QualitySettings.pixelLightCount=1; QualitySettings.antiAliasing=0; QualitySettings.shadowCascades=2; QualitySettings.shadowProjection=ShadowProjection.CloseFit; QualitySettings.vSyncCount=0;
  // v277: noche del campamento EXACTO desde login/primera carga, nunca ambiente diurno
  RenderSettings.fog=true; RenderSettings.fogMode=FogMode.ExponentialSquared; RenderSettings.fogDensity=.036f; RenderSettings.fogColor=new Color(.024f,.047f,.055f);
  RenderSettings.ambientMode=AmbientMode.Trilight; RenderSettings.ambientIntensity=1f; RenderSettings.ambientSkyColor=new Color(.10f,.16f,.23f); RenderSettings.ambientEquatorColor=new Color(.06f,.09f,.12f); RenderSettings.ambientGroundColor=new Color(.03f,.05f,.03f);
  // NUNCA escena vacia: cada fase protegida; si algo falla, mundo minimo visible y error en log
  try{ BuildWorld(); }catch(System.Exception e){ Debug.LogError("DH BuildWorld: "+e); FallbackWorld(); }
  try{ BuildPlayer(); }catch(System.Exception e){ Debug.LogError("DH BuildPlayer: "+e); }
  try{ BuildAudio(); }catch(System.Exception e){ Debug.LogError("DH BuildAudio: "+e); }
  try{ var camp=new GameObject("CampamentoLobby"); camp.SetActive(false);
   var cb=camp.AddComponent<CampamentoBuilder>(); cb.fondoLobby=true; cb.densidadBosque=.38f; cb.agregarSonido=false;
   campLobby=camp; camp.SetActive(true);
#if UNITY_EDITOR
   typeof(CampamentoBuilder).GetMethod("Awake",System.Reflection.BindingFlags.NonPublic|System.Reflection.BindingFlags.Instance).Invoke(cb,null);
#endif
  } // Awake exacto Perplexity: camara/suelo/cielo/luna/fogata/carpa/bosque
  catch(System.Exception e){ Debug.LogError("DH CampamentoLobby: "+e); }
  if(campLobby)foreach(var ps in campLobby.GetComponentsInChildren<ParticleSystem>(true)){
   var mm=ps.main; if(mm.startSize.constantMax>1.6f){ps.gameObject.SetActive(false);continue;} // v278 humo/bruma gigantes = overdraw FPS
   mm.maxParticles=Mathf.Min(mm.maxParticles,36); var ee=ps.emission; ee.rateOverTime=ee.rateOverTime.constant*.45f; }
  EnsurePlayerVisible(); CombineStaticWorld(); ApplyVisibility(); SnapLobbyCam(); /* banners en HTML: sin descargas duplicadas en Unity (lag) */ }
 void EnsurePlayerVisible(){ if(!player)return; player.gameObject.SetActive(true);
  player.position=new Vector3(1.55f,0,2.0f); player.rotation=Quaternion.Euler(0,55.5f+lobbyYaw,0);
  foreach(var r in player.GetComponentsInChildren<Renderer>(true)){ r.enabled=true; r.shadowCastingMode=ShadowCastingMode.Off; } }
 void CombineStaticWorld(){ try{ var gos=new List<GameObject>();
   foreach(var r in FindObjectsOfType<MeshRenderer>()){ var g=r.gameObject;
    if(player&&g.transform.IsChildOf(player))continue;
    if(campLobby&&g.transform.IsChildOf(campLobby.transform))continue;
    if(lobbyProps&&g.transform.IsChildOf(lobbyProps))continue;
    if(g.name.StartsWith("Botin")||g.name=="Brillo"||g.name.StartsWith("Fuego")||g.name=="CieloLuna"||g.name=="HierbaViento"||g.name=="NieblaBaja"||g.name=="HazLinterna")continue;
    r.shadowCastingMode=ShadowCastingMode.Off; r.receiveShadows=false; gos.Add(g); }
   // v276: StaticBatchingUtility no renderizaba el combinado (mundo invisible v274).
   // Combinado manual por material: 1 draw call por material, verificable en RenderCheck.
   batchRoot=new GameObject("MundoEstatico");
   var byMat=new Dictionary<Material,List<CombineInstance>>();
   foreach(var g in gos){ var mf=g.GetComponent<MeshFilter>(); var mr=g.GetComponent<MeshRenderer>();
    if(!mf||!mf.sharedMesh||!mr)continue;
    List<CombineInstance> list; if(!byMat.TryGetValue(mr.sharedMaterial,out list)){list=new List<CombineInstance>();byMat[mr.sharedMaterial]=list;}
    list.Add(new CombineInstance{mesh=mf.sharedMesh,transform=g.transform.localToWorldMatrix}); }
   foreach(var kv in byMat){ var mesh=new Mesh(); mesh.indexFormat=UnityEngine.Rendering.IndexFormat.UInt32;
    mesh.CombineMeshes(kv.Value.ToArray(),true,true); mesh.bounds=new Bounds(Vector3.zero,Vector3.one*1000f); // v278 sin culling mundo
    var go=new GameObject("Batch_"+kv.Key.name); go.transform.SetParent(batchRoot.transform,false);
    go.AddComponent<MeshFilter>().sharedMesh=mesh;
    var r=go.AddComponent<MeshRenderer>(); r.sharedMaterial=kv.Key; r.allowOcclusionWhenDynamic=false;
    r.shadowCastingMode=ShadowCastingMode.Off; r.receiveShadows=false; }
   foreach(var g in gos){var r=g.GetComponent<MeshRenderer>(); if(r)r.enabled=false;}
   Debug.Log("DH manual batch objetos="+gos.Count+" materiales="+byMat.Count);
  }catch(System.Exception e){ Debug.LogWarning("DH manual batch: "+e); } }
 void FallbackWorld(){
  if(!cam){ var cg=new GameObject("Main Camera"); cg.tag="MainCamera"; cam=cg.AddComponent<Camera>(); }
  cam.backgroundColor=new Color(.03f,.06f,.09f); cam.farClipPlane=420; cam.useOcclusionCulling=false; cam.clearFlags=CameraClearFlags.SolidColor;
  if(!sun){ var sg=new GameObject("Sun"); sun=sg.AddComponent<Light>(); sun.type=LightType.Directional;
   sun.intensity=1.1f; sun.color=new Color(.65f,.78f,1f); sg.transform.rotation=Quaternion.Euler(38,-55,0); }
  Box("SueloFallback",new Vector3(0,-.5f,0),new Vector3(160,1,160),Mat(new Color(.08f,.16f,.09f),.98f,0,null,11));
  for(int i=0;i<24;i++){ float a=i*(360f/24)*Mathf.Deg2Rad;
   Cyl("PinoFallback",new Vector3(Mathf.Sin(a)*26,4,Mathf.Cos(a)*26),new Vector3(3.4f,8,3.4f),
    Mat(new Color(.05f,.2f,.09f),.98f,0,null,57),null,false); } }
 void SnapLobbyCam(){ if(!cam)return; // encuadre EXACTO campamento Perplexity/login_bosque
  float cp=Mathf.Cos(.16f); var pos=new Vector3(Mathf.Cos(.6f)*8.5f*cp,0,Mathf.Sin(.6f)*8.5f*cp);
  pos.y=Mathf.Max(1.6f+Mathf.Sin(.16f)*8.5f,1f); cam.transform.position=pos;
  cam.transform.LookAt(new Vector3(0,1.6f,0)); cam.clearFlags=CameraClearFlags.SolidColor; cam.backgroundColor=new Color(0,0,0,0); } // v278 video fondo HTML, personaje encima
 // ---------- materiales PBR procedurales ----------
 Texture2D NoiseTex(Color a,Color b,int seed,float scale=6){ int s=64; var t=new Texture2D(s,s); var r=new System.Random(seed);
  float[,] n=new float[s,s]; for(int y=0;y<s;y++)for(int x=0;x<s;x++) n[x,y]=(float)r.NextDouble();
  for(int y=0;y<s;y++)for(int x=0;x<s;x++){ float v=0,amp=1,f=1; for(int o=0;o<4;o++){ int xi=(int)(x*f/scale)%s, yi=(int)(y*f/scale)%s; v+=n[(xi+s)%s,(yi+s)%s]*amp; amp*=.5f; f*=2; } v/=1.875f;
   t.SetPixel(x,y,Color.Lerp(a,b,v)); } t.wrapMode=TextureWrapMode.Repeat; t.Apply(); return t; }
 Dictionary<string,Material> matCache=new Dictionary<string,Material>();
 static Shader _std; static bool _stdWarned;
 static Shader StdShader(){ if(_std)return _std;
  // CAUSA RAIZ escena vacia v268-v271: "Standard" no estaba en AlwaysIncludedShaders ni referenciado
  // por ningun material de la escena vacia -> el build lo elimino (log: Shaders 7.1kb, sin Standard)
  // -> Shader.Find("Standard")=null -> new Material(null) lanzaba en el primer Mat() -> Awake moria
  // antes de crear suelo/jugador/zombies. BuildWeb ahora lo fuerza incluido; esto es la red de seguridad.
  _std=Shader.Find("Standard")??Shader.Find("Legacy Shaders/Diffuse")??Shader.Find("Legacy Shaders/VertexLit")
   ??Shader.Find("Sprites/Default")??Shader.Find("UI/Default");
  if(_std&&_std.name!="Standard"&&!_stdWarned){_stdWarned=true;
   Debug.LogWarning("DH: Standard no incluido en build, usando "+_std.name);}
  return _std; }
 Material Mat(Color c,float rough=.85f,float metal=0f,Color? emis=null,int seed=1){
  string key=c.ToString()+rough+metal+(emis.HasValue?emis.Value.ToString():"")+seed;
  Material cached; if(matCache.TryGetValue(key,out cached))return cached;
  var m=new Material(StdShader()); matCache[key]=m; m.color=c; var tex=NoiseTex(c*.72f,c*1.18f,seed);
  m.mainTexture=tex; m.SetTexture("_BumpMap",tex); m.SetFloat("_BumpScale",.6f);
  m.SetFloat("_Glossiness",1f-rough); m.SetFloat("_Metallic",metal);
  if(emis.HasValue){ m.EnableKeyword("_EMISSION"); m.SetColor("_EmissionColor",emis.Value); } return m; }
 static Shader _unlit;
 Material UnlitMat(Color c){ if(!_unlit)_unlit=Shader.Find("Unlit/Color")??StdShader();
  string key="unlit"+c; Material m; if(matCache.TryGetValue(key,out m))return m;
  m=new Material(_unlit); m.color=c; matCache[key]=m; return m; }
 GameObject Box(string n,Vector3 p,Vector3 s,Material m,Transform parent=null,bool collide=true,float ry=0){
  var g=GameObject.CreatePrimitive(PrimitiveType.Cube); g.name=n; g.transform.position=p; g.transform.localScale=s;
  g.transform.rotation=Quaternion.Euler(0,ry,0); g.GetComponent<Renderer>().material=m;
  if(parent)g.transform.SetParent(parent,true); if(!collide)Destroy(g.GetComponent<Collider>()); else collidersHint.Add(g.transform); return g; }
 GameObject Cyl(string n,Vector3 p,Vector3 s,Material m,Transform parent=null,bool collide=true){
  var g=GameObject.CreatePrimitive(PrimitiveType.Cylinder); g.name=n; g.transform.position=p; g.transform.localScale=s;
  g.GetComponent<Renderer>().material=m; if(parent)g.transform.SetParent(parent,true); if(!collide)Destroy(g.GetComponent<Collider>()); return g; }
 GameObject Sph(string n,Vector3 p,Vector3 s,Material m,Transform parent=null){
  var g=GameObject.CreatePrimitive(PrimitiveType.Sphere); g.name=n; g.transform.position=p; g.transform.localScale=s;
  g.GetComponent<Renderer>().material=m; if(parent)g.transform.SetParent(parent,true); Destroy(g.GetComponent<Collider>()); return g; }
 Dictionary<int,Material> facadeCache=new Dictionary<int,Material>();
 Material FacadeMat(Color wall,int seed){ Material m; if(facadeCache.TryGetValue(seed%5,out m))return m;
  int W=256,H=512; var t=new Texture2D(W,H); var r=new System.Random(seed);
  for(int y=0;y<H;y++)for(int x=0;x<W;x++){ float v=.82f+.28f*(float)r.NextDouble();
   t.SetPixel(x,y,new Color(wall.r*v,wall.g*v,wall.b*v)); }
  for(int f=0;f<12;f++)for(int c=0;c<6;c++){ bool lit=r.NextDouble()<.42f;
   Color wc=lit?new Color(1f,.78f,.42f):new Color(.1f,.17f,.26f);
   int x0=14+c*40,y0=18+f*41;
   for(int y=y0;y<y0+26;y++)for(int x=x0;x<x0+24;x++)t.SetPixel(x,y,wc);
   for(int y=y0;y<y0+26;y++)t.SetPixel(x0+12,y,new Color(.05f,.05f,.07f)); }
  t.wrapMode=TextureWrapMode.Repeat; t.Apply();
  m=new Material(StdShader()); m.mainTexture=t; m.SetFloat("_Glossiness",.18f);
  m.EnableKeyword("_EMISSION"); m.SetColor("_EmissionColor",new Color(.32f,.24f,.14f)); m.SetTexture("_EmissionMap",t);
  facadeCache[seed%5]=m; return m; }
 // ---------- mundo: ciudad densa al atardecer ----------
 void BuildWorld(){
  cam=Camera.main; if(!cam){ var cg=new GameObject("Main Camera"); cg.tag="MainCamera"; cam=cg.AddComponent<Camera>(); }
  cam.farClipPlane=260; cam.layerCullSpherical=false; cam.nearClipPlane=.08f; cam.fieldOfView=60; cam.allowHDR=false; cam.useOcclusionCulling=false; cam.clearFlags=CameraClearFlags.SolidColor; cam.backgroundColor=new Color(.05f,.12f,.1f); cam.cullingMask=~0;
  var sg=new GameObject("Sun"); sun=sg.AddComponent<Light>(); sun.type=LightType.Directional;
  sun.color=new Color(.65f,.78f,1f); sun.intensity=0f; sun.shadows=LightShadows.None; sun.shadowStrength=.85f; sun.shadowBias=.04f; sun.shadowNormalBias=.45f;
  sg.transform.rotation=Quaternion.Euler(28,-55,0);
  RenderSettings.ambientSkyColor=new Color(.10f,.16f,.23f); RenderSettings.ambientEquatorColor=new Color(.06f,.09f,.12f);
  RenderSettings.ambientGroundColor=new Color(.03f,.05f,.03f); RenderSettings.ambientIntensity=1f;
  var asphalt=UnlitMat(new Color(.20f,.44f,.21f));
  var ground=Box("Suelo",new Vector3(0,-.5f,0),new Vector3(240,1,240),asphalt); ground.GetComponent<Renderer>().material=asphalt;
  var sidewalk=Mat(new Color(.28f,.2f,.12f),.98f,0,null,12); var lineM=Mat(new Color(.42f,.3f,.16f),.95f,0,null,13);
  for(int i=-2;i<=2;i++){ Box("SenderoX",new Vector3(0,.02f,i*44),new Vector3(240,.04f,13),asphalt,null,false);
   Box("SenderoZ",new Vector3(i*44,.03f,0),new Vector3(13,.04f,240),asphalt,null,false);
   for(int d=-96;d<100;d+=32){ Box("Linea",new Vector3(d,.06f,i*44),new Vector3(3.4f,.02f,.35f),lineM,null,false);
    Box("Linea",new Vector3(i*44,.06f,d),new Vector3(.35f,.02f,3.4f),lineM,null,false); }
   Box("BordeSendero",new Vector3(0,.09f,i*44+7.6f),new Vector3(240,.18f,2.2f),sidewalk,null,false);
   Box("BordeSendero",new Vector3(0,.09f,i*44-7.6f),new Vector3(240,.18f,2.2f),sidewalk,null,false); }
  // charcos reflectantes
  var puddle=Mat(new Color(.35f,.5f,.65f),.05f,.9f,null,14);
  var rnd=new System.Random(7);
  for(int i=0;i<14;i++){ var p=Cyl("Charco",new Vector3((float)(rnd.NextDouble()*200-100),.07f,(float)(rnd.NextDouble()*200-100)),
    new Vector3(2+(float)rnd.NextDouble()*4,.03f,1.4f+(float)rnd.NextDouble()*3),puddle,null,false); }
  // edificios con ventanas, azotea, AC, tuberias, neon
  Color[] walls={new Color(.62f,.48f,.38f),new Color(.5f,.52f,.58f),new Color(.7f,.58f,.44f),new Color(.42f,.46f,.52f),new Color(.66f,.4f,.34f)};
  var winLit=Mat(new Color(1f,.8f,.45f),.2f,.1f,new Color(1.6f,1.1f,.45f),21);
  var winDark=Mat(new Color(.12f,.2f,.3f),.08f,.85f,null,22);
  var roofM=Mat(new Color(.3f,.29f,.3f),.95f,0,null,23); var pipeM=Mat(new Color(.55f,.57f,.6f),.35f,.9f,null,24);
  Color[] neon={new Color(1,.2f,.5f),new Color(.1f,.9f,1),new Color(1,.55f,.1f),new Color(.5f,1,.3f)};
  int bi=0;
  for(int gx=99;gx<=2;gx++)for(int gz=-2;gz<=2;gz++){ if(gx==0&&gz==0)continue; // bosque: sin edificios ciudad
   for(int k=0;k<2;k++){ bi++; float bx=gx*44+(k==0?-13:13), bz=gz*44+(bi%2==0?-13:13);
    float w=15+(bi%3)*3, d=14+(bi%4)*2, h=16+((bi*37)%38);
    var wall=FacadeMat(walls[bi%walls.Length],30+bi);
    Box("Edificio"+bi,new Vector3(bx,h/2,bz),new Vector3(w,h,d),wall);
    Box("Azotea",new Vector3(bx,h+.35f,bz),new Vector3(w+.7f,.7f,d+.7f),roofM);
    Box("AC",new Vector3(bx-w/4,h+1.1f,bz),new Vector3(2.4f,1.4f,2),pipeM);
    Cyl("Tuberia",new Vector3(bx+w/2+.35f,h/2,bz-d/3),new Vector3(.45f,h,.45f),pipeM);
    if(bi%3==0){ var nm=Mat(neon[bi%4],.3f,0,neon[bi%4]*2.2f,40+bi);
     Box("Neon",new Vector3(bx,5.2f,bz+d/2+.35f),new Vector3(w*.62f,1.1f,.25f),nm,null,false);
     if(bi%9==0){ var lg=new GameObject("NeonLight"); lg.transform.position=new Vector3(bx,5,bz+d/2+2.5f);
     var li=lg.AddComponent<Light>(); li.type=LightType.Point; li.color=neon[bi%4]; li.intensity=0; li.range=14; } }
    // interior visible planta baja: puerta + mostrador + estantes
    Box("Puerta",new Vector3(bx,1.5f,bz+d/2+.08f),new Vector3(2.2f,3f,.15f),winDark,null,false);
   } }
  // autos detallados
  Color[] carC={new Color(.75f,.08f,.1f),new Color(.1f,.25f,.7f),new Color(.85f,.85f,.88f),new Color(.08f,.08f,.1f),new Color(.9f,.55f,.08f)};
  for(int i=0;i<2;i++){ float x=(i%5-2)*44+((i*29)%17-8), z=((i/5)%3-1)*44+((i*41)%15-7); BuildCar(new Vector3(x,0,z),(i*47)%180,carC[i%5]); }
  // farolas, cajas, barriles, arboles, escombros
  var poleM=Mat(new Color(.2f,.22f,.25f),.4f,.8f,null,50); var lampM=Mat(new Color(1,.85f,.55f),.2f,0,new Color(2,1.5f,.7f),51);
  for(int i=0;i<10;i++){ float x=(i%5-2)*44+8, z=(i/5-2)*44+8; Cyl("Farola",new Vector3(x,3.2f,z),new Vector3(.22f,6.4f,.22f),poleM);
   Sph("Lampara",new Vector3(x,6.6f,z),new Vector3(.7f,.7f,.7f),lampM); }
  var crateM=Mat(new Color(.55f,.4f,.24f),.9f,0,null,52); var barrelM=Mat(new Color(.65f,.18f,.12f),.45f,.7f,null,53);
  var leafM=UnlitMat(new Color(.1f,.55f,.2f)); var trunkM=UnlitMat(new Color(.45f,.28f,.14f));
  var rockM=Mat(new Color(.28f,.3f,.32f),.95f,0,null,56); var darkLeaf=UnlitMat(new Color(.05f,.34f,.13f));
  for(int i=0;i<46;i++){ float x=(float)(rnd.NextDouble()*220-110), z=(float)(rnd.NextDouble()*220-110);
   if(Mathf.Abs(x)<16&&Mathf.Abs(z)<16)continue; if(Mathf.Abs(x%44)<4||Mathf.Abs(z%44)<4)continue;
   int k=i%10;
   if(k<6){ float th=4.5f+(i%5); Cyl("PinoTronco",new Vector3(x,th/2,z),new Vector3(.55f,th,.55f),trunkM);
    Cyl("PinoCopa",new Vector3(x,th+1.8f,z),new Vector3(3.6f,4.6f,3.6f),i%2==0?leafM:darkLeaf,null,false);
    Cyl("PinoCopaAlta",new Vector3(x,th+4.2f,z),new Vector3(2.2f,3.4f,2.2f),darkLeaf,null,false); }
   else if(k==6)Sph("Roca",new Vector3(x,.55f,z),new Vector3(1.6f+(i%3),1.1f,1.4f),rockM);
   else if(k==7){ var log=Cyl("TroncoCaido",new Vector3(x,.45f,z),new Vector3(.8f,4.2f,.8f),trunkM); log.transform.rotation=Quaternion.Euler(90,(i*37)%180,0); }
   else if(k==8)Box("CajaBotin",new Vector3(x,.65f,z),new Vector3(1.3f,1.3f,1.3f),crateM,null,true,(i*31)%90);
   else Cyl("Barril",new Vector3(x,.65f,z),new Vector3(.95f,1.3f,.95f),barrelM); }
  // vallas y escombros zonas
  for(int i=0;i<16;i++){ float x=-66+(i%14)*10, z=i<14?-22:22; Box("Valla",new Vector3(x,.8f,z),new Vector3(4.6f,1.1f,.22f),trunkM,null,true,i%2==0?0:8);
   Box("PosteValla",new Vector3(x-2.1f,.9f,z),new Vector3(.28f,1.8f,.28f),trunkM); }
  for(int i=0;i<12;i++){ float x=(float)(rnd.NextDouble()*180-90),z=(float)(rnd.NextDouble()*180-90);
   if(Mathf.Abs(x)<16&&Mathf.Abs(z)<16)continue; Box("Escombro",new Vector3(x,.35f,z),new Vector3(1.4f,.7f,1f),rockM,null,true,(i*43)%180); }
  foreach(var fp in new[]{new Vector3(-7,0,8),new Vector3(7,0,8),new Vector3(-10,0,-2),new Vector3(10,0,-2),new Vector3(-8,0,-14),new Vector3(8,0,-14),new Vector3(-13,0,16),new Vector3(13,0,16)}){
   Cyl("PinoSpawn",fp+Vector3.up*3.4f,new Vector3(.6f,6.8f,.6f),trunkM);
   Cyl("PinoSpawnCopa",fp+Vector3.up*8.6f,new Vector3(4.4f,5.8f,4.4f),darkLeaf,null,false); }
  // v275 objetos brillantes de prueba: si no se ven, es camara/culling, no luz
  BuildForestZones(crateM,trunkM,leafM,rockM);
  BuildPerplexityMap(crateM,trunkM,leafM,rockM);
  BuildBase(crateM,pipeM); SpawnPickups();
  // escenario del lobby: personaje grande centro, ciudad cerca, nada vacio
  var platM=Mat(new Color(.22f,.2f,.24f),.35f,.7f,null,95);
  lobbyProps=new GameObject("LobbyProps").transform;
  Cyl("PlataformaLobby",new Vector3(0,.12f,6),new Vector3(4.6f,.24f,4.6f),platM,lobbyProps,false);
  var ringM=Mat(new Color(1,.45f,.08f),.25f,.2f,new Color(2.2f,.8f,.15f),96);
  var kl=new GameObject("LobbyKeyLight"); kl.transform.SetParent(lobbyProps,false); kl.transform.position=new Vector3(0,3.2f,11f);
  var kli=kl.AddComponent<Light>(); kli.type=LightType.Point; kli.color=new Color(1,.82f,.6f); kli.intensity=12; kli.range=16;
  var rl=new GameObject("LobbyRimLight"); rl.transform.SetParent(lobbyProps,false); rl.transform.position=new Vector3(0,4.5f,-2);
  var rli=rl.AddComponent<Light>(); rli.type=LightType.Point; rli.color=new Color(1,.45f,.15f); rli.intensity=8; rli.range=12;
  Cyl("AnilloLobby",new Vector3(0,.27f,6),new Vector3(4.9f,.06f,4.9f),ringM,lobbyProps,false);
  Box("ArcoIzq",new Vector3(-4.6f,3.4f,-1),new Vector3(.55f,6.8f,.55f),pipeM,lobbyProps,false);
  Box("ArcoDer",new Vector3(4.6f,3.4f,-1),new Vector3(.55f,6.8f,.55f),pipeM,lobbyProps,false);
  Box("ArcoNeon",new Vector3(0,6.9f,-1),new Vector3(9.8f,.28f,.28f),ringM,lobbyProps,false);
  Box("CajaLobby",new Vector3(-3.4f,.65f,9.5f),new Vector3(1.3f,1.3f,1.3f),crateM,lobbyProps,false,18);
  Box("CajaLobby",new Vector3(3.6f,.65f,9.2f),new Vector3(1.3f,1.3f,1.3f),crateM,lobbyProps,false,-14);
  Cyl("BarrilLobby",new Vector3(4.4f,.65f,7.6f),new Vector3(.95f,1.3f,.95f),barrelM,lobbyProps,false);
  BuildCar(new Vector3(-9.5f,0,-4),24,new Color(.75f,.08f,.1f));
  BuildCar(new Vector3(10f,0,-5),-18,new Color(.1f,.25f,.7f));
  // lluvia
  var rg=new GameObject("Lluvia"); var ps=rg.AddComponent<ParticleSystem>(); var main=ps.main;
  main.maxParticles=80; main.startLifetime=.7f; main.startSpeed=22; main.startSize=.05f; main.startColor=new Color(.7f,.8f,1,.55f);
  var em=ps.emission; em.rateOverTime=0; var sh=ps.shape; sh.shapeType=ParticleSystemShapeType.Box; sh.scale=new Vector3(70,1,70);
  rg.transform.position=new Vector3(0,26,0); rainPs=ps;
  var rr=ps.GetComponent<ParticleSystemRenderer>(); rr.renderMode=ParticleSystemRenderMode.Stretch;
  rr.lengthScale=2.6f; rr.velocityScale=.06f;
  BuildAtmosphere();
 }
 // ---------- ambiente bosque oscuro v272: cielo, niebla baja, viento, hierba, luciernagas ----------
 void BuildAtmosphere(){
  // cupula cielo: gradiente + estrellas + luna con halo (shader propio, 1 draw call, sin niebla)
  var skySh=Resources.Load<Shader>("DHSky");
  if(false&&skySh){ /*v275 sin cupula cielo: fondo solido*/ var sky=new GameObject("CieloLuna"); var mf=sky.AddComponent<MeshFilter>();
   mf.sharedMesh=Resources.GetBuiltinResource<Mesh>("Sphere.fbx");
   var mr=sky.AddComponent<MeshRenderer>(); var sm=new Material(skySh);
   sm.SetVector("_MoonDir",new Vector4(-.42f,.5f,-.75f,0)); mr.material=sm;
   mr.shadowCastingMode=ShadowCastingMode.Off; mr.receiveShadows=false;
   sky.transform.localScale=Vector3.one*330f; skyDome=sky.transform; }
  // hierba instanciada en una sola malla con viento en shader (1 draw call)
  var grassSh=Resources.Load<Shader>("DHGrass");
  if(grassSh){ grassMat=new Material(grassSh);
   var verts=new List<Vector3>(); var uvs=new List<Vector2>(); var cols=new List<Color>(); var tris=new List<int>();
   var gr=new System.Random(272); int placed=0;
   for(int i=0;i<2600&&placed<320;i++){ float x=(float)(gr.NextDouble()*130-65), z=(float)(gr.NextDouble()*130-65);
    if(Mathf.Abs(x)<4.5f&&Mathf.Abs(z-6)<4.5f)continue;
    if(Mathf.Abs(x%44)<3.2f||Mathf.Abs(z%44)<3.2f)continue;
    float h=.45f+(float)gr.NextDouble()*.55f, w=.26f+(float)gr.NextDouble()*.2f;
    float a=(float)gr.NextDouble()*Mathf.PI; Vector3 dir=new Vector3(Mathf.Cos(a),0,Mathf.Sin(a));
    Vector3 dir2=new Vector3(-dir.z,0,dir.x); Color tint=new Color(.75f+(float)gr.NextDouble()*.5f,.85f+(float)gr.NextDouble()*.4f,.7f,1);
    foreach(var d in new[]{dir,dir2}){ int b=verts.Count;
     verts.Add(new Vector3(x,0,z)-d*w); verts.Add(new Vector3(x,0,z)+d*w);
     verts.Add(new Vector3(x,h,z)-d*w*.25f); verts.Add(new Vector3(x,h,z)+d*w*.25f);
     uvs.Add(new Vector2(0,0)); uvs.Add(new Vector2(1,0)); uvs.Add(new Vector2(0,1)); uvs.Add(new Vector2(1,1));
     for(int k=0;k<4;k++)cols.Add(tint);
     tris.AddRange(new[]{b,b+2,b+1,b+1,b+2,b+3}); }
    placed++; }
   var mesh=new Mesh(); mesh.SetVertices(verts); mesh.SetUVs(0,uvs); mesh.SetColors(cols);
   mesh.SetTriangles(tris,0); mesh.bounds=new Bounds(Vector3.zero,Vector3.one*1000f);
   grassGo=new GameObject("HierbaViento"); var gg=grassGo; gg.AddComponent<MeshFilter>().sharedMesh=mesh;
   var grr=gg.AddComponent<MeshRenderer>(); grr.material=grassMat;
   grr.allowOcclusionWhenDynamic=false; grr.shadowCastingMode=ShadowCastingMode.Off; grr.receiveShadows=false; }
  // bancos de niebla baja a la deriva (6 planos, shader radial aditivo suave)
  var glowSh=Resources.Load<Shader>("DHGlow");
  if(false&&glowSh){ var fogM=new Material(glowSh); fogM.SetColor("_Color",new Color(.45f,.6f,.75f,.10f)); fogM.SetFloat("_Mode",0);
   var fr=new System.Random(99);
   for(int i=0;i<3;i++){ var q=GameObject.CreatePrimitive(PrimitiveType.Quad); q.name="NieblaBaja";
    Destroy(q.GetComponent<Collider>());
    float x=(float)(fr.NextDouble()*110-55), z=(float)(fr.NextDouble()*110-55);
    q.transform.position=new Vector3(x,.7f+i*.16f,z); q.transform.rotation=Quaternion.Euler(90,0,(float)fr.NextDouble()*180);
    float sc=34+(float)fr.NextDouble()*30; q.transform.localScale=new Vector3(sc,sc,1);
    var qr=q.GetComponent<Renderer>(); qr.material=fogM; qr.shadowCastingMode=ShadowCastingMode.Off; qr.receiveShadows=false;
    fogPlanes.Add(q.transform); } }
  // viento: solo hierba en shader (mecer copas por CPU bajaba FPS a 3-6)
  // luciernagas que vagan (particulas, sin draw calls extra por bicho)
  var fg=new GameObject("Luciernagas"); fireflies=fg.AddComponent<ParticleSystem>();
  var fm=fireflies.main; fm.maxParticles=12; fm.startLifetime=7; fm.startSpeed=.32f;
  fm.startSize=new ParticleSystem.MinMaxCurve(.07f,.15f);
  fm.startColor=new Color(.75f,1f,.35f,.85f); fm.simulationSpace=ParticleSystemSimulationSpace.World;
  var fe=fireflies.emission; fe.rateOverTime=6;
  var fs=fireflies.shape; fs.shapeType=ParticleSystemShapeType.Box; fs.scale=new Vector3(64,3.2f,64);
  var fn=fireflies.noise; fn.enabled=true; fn.strength=.7f; fn.frequency=.32f;
  fg.transform.position=new Vector3(0,1.8f,0);
  // brasas de la fogata
  var eg=new GameObject("Brasas"); eg.transform.position=new Vector3(0,1.1f,20); embers=eg.AddComponent<ParticleSystem>();
  var em2=embers.main; em2.maxParticles=14; em2.startLifetime=new ParticleSystem.MinMaxCurve(.9f,1.9f);
  em2.startSpeed=.5f; em2.startSize=new ParticleSystem.MinMaxCurve(.04f,.1f);
  em2.startColor=new Color(1f,.55f,.12f,.95f); em2.gravityModifier=-.22f;
  var ee=embers.emission; ee.rateOverTime=12;
  var es=embers.shape; es.shapeType=ParticleSystemShapeType.Sphere; es.radius=.55f;
  var ev=embers.velocityOverLifetime; ev.enabled=true; ev.y=new ParticleSystem.MinMaxCurve(1.6f,2.6f);
  // tonemapping filmico ACES + vineta (1 pase, resolucion dinamica lo protege)
  var postSh=Resources.Load<Shader>("DHPost"); if(postSh)postMat=new Material(postSh);
  postOn=false; if(false&&postMat&&cam){ var fx=cam.gameObject.GetComponent<DHPostFx>()??cam.gameObject.AddComponent<DHPostFx>();
   fx.mat=postMat; fx.owner=this; }
 }
 public bool PostOn{get{return postOn;}}
 void UpdateAtmosphere(float dt){
  float t=Time.time; float gust=.65f+.35f*Mathf.Sin(t*.23f)+.18f*Mathf.Sin(t*.71f);
  if(grassMat)grassMat.SetFloat("_Wind",gust*(raining?1.7f:1f));
  for(int i=0;i<sway.Count;i++){ if(!sway[i])continue; Vector3 b=swayBase[i];
   float ph=b.x*.31f+b.z*.23f;
   sway[i].position=b+new Vector3(Mathf.Sin(t*1.15f+ph)*.13f*gust,0,Mathf.Cos(t*.9f+ph)*.09f*gust);
   sway[i].rotation=Quaternion.Euler(Mathf.Sin(t*1.15f+ph)*1.5f*gust,0,Mathf.Cos(t*.95f+ph)*1.7f*gust); }
  for(int i=0;i<fogPlanes.Count;i++){ if(!fogPlanes[i])continue;
   fogPlanes[i].position+=new Vector3(dt*(.55f+i*.07f)*gust,0,dt*.18f);
   if(fogPlanes[i].position.x>75)fogPlanes[i].position=new Vector3(-75,fogPlanes[i].position.y,fogPlanes[i].position.z); }
  if(campLight)campLight.intensity=5f+Mathf.Sin(t*11f)*1f+Mathf.Sin(t*23f+1.7f)*.7f;
  if(flameA)flameA.localScale=new Vector3(1.15f,1.9f*(1f+Mathf.Sin(t*9f)*.13f),1.15f);
  if(flameB)flameB.localScale=new Vector3(.55f,1.5f*(1f+Mathf.Cos(t*12f)*.16f),.55f);
  if(fireflies&&player)fireflies.transform.position=new Vector3(player.position.x,1.8f,player.position.z);
  if(skyDome&&cam)skyDome.position=new Vector3(cam.transform.position.x,0,cam.transform.position.z);
  if(flashCone)flashCone.gameObject.SetActive(flash&&flash.intensity>0);
 }
 ParticleSystem rainPs; Transform generator,barricade;
 void BuildForestZones(Material crateM,Material woodM,Material leafM,Material rockM){
  var wallM=Mat(new Color(.36f,.24f,.14f),.95f,0,null,80); var roofM2=Mat(new Color(.16f,.1f,.07f),.95f,0,null,81);
  var winM=Mat(new Color(1,.72f,.3f),.25f,0,new Color(1.8f,1.05f,.3f),82);
  // cabana al norte del spawn, visible al iniciar
  Box("CabanaParedTrasera",new Vector3(0,2.2f,-34),new Vector3(14,4.4f,.6f),wallM);
  Box("CabanaParedIzq",new Vector3(-7,2.2f,-29),new Vector3(.6f,4.4f,10),wallM);
  Box("CabanaParedDer",new Vector3(7,2.2f,-29),new Vector3(.6f,4.4f,10),wallM);
  Box("CabanaFrenteIzq",new Vector3(-4.8f,2.2f,-24),new Vector3(4.4f,4.4f,.6f),wallM);
  Box("CabanaFrenteDer",new Vector3(4.8f,2.2f,-24),new Vector3(4.4f,4.4f,.6f),wallM);
  Box("CabanaDintel",new Vector3(0,3.9f,-24),new Vector3(5.2f,1f,.6f),wallM);
  var roofL=Box("CabanaTecho",new Vector3(-3.6f,5.6f,-29),new Vector3(8.6f,.35f,11.5f),roofM2,null,false); roofL.transform.rotation=Quaternion.Euler(0,0,24);
  var roofR=Box("CabanaTecho",new Vector3(3.6f,5.6f,-29),new Vector3(8.6f,.35f,11.5f),roofM2,null,false); roofR.transform.rotation=Quaternion.Euler(0,0,-24);
  Box("CabanaVentana",new Vector3(-4.8f,2.4f,-23.65f),new Vector3(1.7f,1.4f,.12f),winM,null,false);
  Box("CabanaVentana",new Vector3(4.8f,2.4f,-23.65f),new Vector3(1.7f,1.4f,.12f),winM,null,false);
  Box("CabanaMesa",new Vector3(-3,.75f,-29),new Vector3(3,1.5f,1.4f),woodM); Box("CabanaCaja",new Vector3(4,.65f,-31),new Vector3(1.3f,1.3f,1.3f),crateM);
  Cyl("CabanaChimenea",new Vector3(4.5f,6.4f,-31),new Vector3(.9f,2.6f,.9f),rockM);
  // ruinas piedra este/oeste
  for(int i=0;i<8;i++){ Box("Ruina",new Vector3(30+i*2.2f,1+(i%3),-18),new Vector3(2.1f,2+(i%3)*2,.8f),rockM);
   Box("Ruina",new Vector3(-34,1+(i%4),18-i*2.4f),new Vector3(.8f,2+(i%4)*1.6f,2.2f),rockM); }
  Box("ArcoRuina",new Vector3(37,5.4f,-18),new Vector3(15,.9f,1),rockM,null,false);
  // fogata centro-sur con luz real
  for(int i=0;i<8;i++){ float a=i*Mathf.PI/4; Sph("PiedraFogata",new Vector3(Mathf.Cos(a)*1.5f,.3f,20+Mathf.Sin(a)*1.5f),new Vector3(.7f,.55f,.7f),rockM); }
  for(int i=0;i<4;i++){ var lg=Cyl("LenaFogata",new Vector3(0,.35f,20),new Vector3(.35f,2.2f,.35f),woodM,null,false); lg.transform.rotation=Quaternion.Euler(90,i*45,0); }
  var fireM=Mat(new Color(1,.42f,.05f),.3f,0,new Color(3,1.15f,.12f),83);
  flameA=Cyl("Fuego",new Vector3(0,1f,20),new Vector3(1.15f,1.9f,1.15f),fireM,null,false).transform;
  flameB=Cyl("FuegoCentro",new Vector3(0,1.25f,20),new Vector3(.55f,1.5f,.55f),winM,null,false).transform;
  var fl=new GameObject("LuzFogata"); fl.transform.position=new Vector3(0,2.2f,20); var fli=fl.AddComponent<Light>();
  fli.type=LightType.Point; fli.color=new Color(1,.52f,.16f); fli.intensity=5; fli.range=19; campLight=fli;
  for(int i=0;i<4;i++){ var lg2=Cyl("BancoTronco",new Vector3(Mathf.Cos(i*1.57f)*3.4f,.45f,20+Mathf.Sin(i*1.57f)*3.4f),new Vector3(.75f,3.2f,.75f),woodM); lg2.transform.rotation=Quaternion.Euler(90,i*90,0); }
  for(int i=0;i<18;i++){ float a=i*(360f/18)*Mathf.Deg2Rad; float rr=21+(i%4)*4;
   float x=Mathf.Sin(a)*rr,z=Mathf.Cos(a)*rr; if(z<-16&&Mathf.Abs(x)<10)continue; if(Mathf.Abs(x)<7&&z>8)continue; /*sin pino en camara spawn*/
   Cyl("PinoCercano",new Vector3(x,3.4f,z),new Vector3(.6f,6.8f,.6f),woodM);
   Cyl("PinoCercanoCopa",new Vector3(x,8.6f,z),new Vector3(4.2f,5.6f,4.2f),leafM,null,false); }
  // luna visible + letreros zonas
  var moonM=Mat(new Color(.92f,.96f,1),.4f,0,new Color(1.7f,1.85f,2.1f),84);
  Sph("Luna",new Vector3(-75,72,-150),new Vector3(13,13,13),moonM);
  var signM=Mat(new Color(.45f,.3f,.16f),.9f,0,null,85);
  foreach(var s in new[]{new Vector3(9,0,-18),new Vector3(-18,0,12),new Vector3(24,0,16)}){
   Cyl("PosteLetrero",s+Vector3.up*1.4f,new Vector3(.28f,2.8f,.28f),woodM);
   Box("Letrero",s+Vector3.up*2.7f,new Vector3(3.4f,.85f,.22f),signM,null,false); }
 }
 // Mapa estilo Perplexity (solo mapa, reimplementado en Unity): lago, cabanas, pozos,
 // santuarios y pinos muertos como puntos de interes. Sin sus sistemas/red/animales.
 void BuildPerplexityMap(Material crateM,Material woodM,Material leafM,Material rockM){
  var wallM=Mat(new Color(.36f,.24f,.14f),.95f,0,null,80); var roofM2=Mat(new Color(.16f,.1f,.07f),.95f,0,null,81);
  var winM=Mat(new Color(1,.72f,.3f),.25f,0,new Color(1.8f,1.05f,.3f),82);
  var waterM=Mat(new Color(.1f,.28f,.38f),.04f,.92f,new Color(.04f,.1f,.16f),86);
  var sandM=Mat(new Color(.42f,.36f,.24f),.98f,0,null,87);
  var deadM=Mat(new Color(.24f,.2f,.16f),.98f,0,null,88);
  var glowM=Mat(new Color(.25f,.9f,.75f),.4f,0,new Color(.2f,1.5f,1.1f),89);
  // lago sureste con orilla, rocas y juncos (agua reflectante barata, sin render extra)
  Cyl("OrillaLago",new Vector3(54,.05f,42),new Vector3(38,.1f,30),sandM,null,false);
  Cyl("Lago",new Vector3(54,.1f,42),new Vector3(34,.08f,26),waterM,null,false);
  for(int i=0;i<16;i++){ float a=i*(360f/16)*Mathf.Deg2Rad;
   float x=54+Mathf.Cos(a)*18.5f,z=42+Mathf.Sin(a)*14.5f;
   if(i%2==0)Sph("RocaLago",new Vector3(x,.4f,z),new Vector3(1.3f,.9f,1.1f),rockM);
   else Cyl("Junco",new Vector3(x,.9f,z),new Vector3(.14f,1.8f,.14f),leafM,null,false); }
  // sendero de tierra spawn -> lago y spawn -> cabana norte
  var pathM=Mat(new Color(.34f,.25f,.15f),.98f,0,null,90);
  Box("SenderoLago",new Vector3(27,.04f,24),new Vector3(58,.05f,3.2f),pathM,null,false,-32);
  Box("SenderoCabana",new Vector3(0,.04f,-12),new Vector3(3.2f,.05f,24),pathM,null,false);
  // 3 cabanas extra en cuadrantes (paredes, techo, ventana luz, caja)
  foreach(var c in new[]{new Vector3(-52,0,-46),new Vector3(58,0,-52),new Vector3(-56,0,48)}){
   Box("CabanaExtraTrasera",c+new Vector3(0,2,-4),new Vector3(11,4,.6f),wallM);
   Box("CabanaExtraIzq",c+new Vector3(-5.5f,2,0),new Vector3(.6f,4,8),wallM);
   Box("CabanaExtraDer",c+new Vector3(5.5f,2,0),new Vector3(.6f,4,8),wallM);
   Box("CabanaExtraFrente",c+new Vector3(-3.4f,2,4),new Vector3(4.2f,4,.6f),wallM);
   Box("CabanaExtraFrente",c+new Vector3(3.4f,2,4),new Vector3(4.2f,4,.6f),wallM);
   var rl=Box("CabanaExtraTecho",c+new Vector3(-2.9f,5,0),new Vector3(7,.35f,9.4f),roofM2,null,false);
   rl.transform.rotation=Quaternion.Euler(0,0,24);
   var rr=Box("CabanaExtraTecho",c+new Vector3(2.9f,5,0),new Vector3(7,.35f,9.4f),roofM2,null,false);
   rr.transform.rotation=Quaternion.Euler(0,0,-24);
   Box("CabanaExtraVentana",c+new Vector3(-3.4f,2.3f,4.35f),new Vector3(1.5f,1.3f,.12f),winM,null,false);
   Box("CabanaExtraCaja",c+new Vector3(3,.65f,-2),new Vector3(1.3f,1.3f,1.3f),crateM); }
  // pozos de piedra con tejadillo y cubo
  foreach(var c in new[]{new Vector3(-30,0,-8),new Vector3(34,0,14),new Vector3(-18,0,58)}){
   Cyl("Pozo",c+new Vector3(0,.7f,0),new Vector3(2.6f,1.4f,2.6f),rockM);
   Cyl("PozoAgua",c+new Vector3(0,1.32f,0),new Vector3(2,.1f,2),waterM,null,false);
   Cyl("PozoPoste",c+new Vector3(-1.3f,1.9f,0),new Vector3(.24f,3.8f,.24f),woodM);
   Cyl("PozoPoste",c+new Vector3(1.3f,1.9f,0),new Vector3(.24f,3.8f,.24f),woodM);
   var pr=Box("PozoTecho",c+new Vector3(0,4,0),new Vector3(3.6f,.25f,3),roofM2,null,false);
   pr.transform.rotation=Quaternion.Euler(0,0,14);
   Cyl("PozoCubo",c+new Vector3(0,2.2f,0),new Vector3(.55f,.6f,.55f),woodM,null,false); }
  // santuarios: circulo de piedras con cristal brillante
  foreach(var c in new[]{new Vector3(44,0,-24),new Vector3(-44,0,26)}){
   for(int i=0;i<9;i++){ float a=i*(360f/9)*Mathf.Deg2Rad;
    Box("PiedraSantuario",c+new Vector3(Mathf.Cos(a)*4.2f,.9f,Mathf.Sin(a)*4.2f),
     new Vector3(.9f,1.8f+(i%3)*.5f,.7f),rockM,null,true,-a*Mathf.Rad2Deg); }
   var cr=Cyl("CristalSantuario",c+new Vector3(0,1.5f,0),new Vector3(.7f,2.6f,.7f),glowM,null,false);
   cr.transform.rotation=Quaternion.Euler(0,0,8);
   var sl=new GameObject("LuzSantuario"); sl.transform.position=c+new Vector3(0,2.6f,0);
   var sli=sl.AddComponent<Light>(); sli.type=LightType.Point; sli.color=new Color(.35f,.95f,.8f);
   sli.intensity=0; sli.range=13; }
  // pinos muertos y hongos brillantes de ambiente (solo visual, sin sistemas ajenos)
  var mr=new System.Random(1337);
  for(int i=0;i<18;i++){ float x=(float)(mr.NextDouble()*210-105),z=(float)(mr.NextDouble()*210-105);
   if(Mathf.Abs(x)<18&&Mathf.Abs(z)<18)continue;
   Cyl("PinoMuerto",new Vector3(x,3.2f,z),new Vector3(.42f,6.4f,.42f),deadM);
   var br=Cyl("RamaMuerta",new Vector3(x+.8f,5.2f,z),new Vector3(.16f,2.2f,.16f),deadM,null,false);
   br.transform.rotation=Quaternion.Euler(0,i*37,62); }
  for(int i=0;i<14;i++){ float x=(float)(mr.NextDouble()*180-90),z=(float)(mr.NextDouble()*180-90);
   if(Mathf.Abs(x)<14&&Mathf.Abs(z)<14)continue;
   Cyl("HongoTallo",new Vector3(x,.22f,z),new Vector3(.16f,.44f,.16f),woodM,null,false);
   Sph("HongoBrillante",new Vector3(x,.52f,z),new Vector3(.5f,.3f,.5f),glowM); }
  // anillo limite del bosque: el mapa se lee cerrado sin muro invisible
  for(int i=0;i<28;i++){ float a=i*(360f/28)*Mathf.Deg2Rad;
   float x=Mathf.Sin(a)*112,z=Mathf.Cos(a)*112;
   Cyl("PinoLimite",new Vector3(x,4,z),new Vector3(.7f,8,.7f),woodM);
   Cyl("PinoLimiteCopa",new Vector3(x,10.4f,z),new Vector3(5.2f,6.8f,5.2f),leafM,null,false); }
 }
 void BuildCar(Vector3 p,float ry,Color c){ var root=new GameObject("Auto"); root.transform.position=p; root.transform.rotation=Quaternion.Euler(0,ry,0);
  var paint=Mat(c,.18f,.85f,null,60+(int)(c.r*10)); var glass=Mat(new Color(.08f,.14f,.2f),.05f,.9f,null,61);
  var tire=Mat(new Color(.05f,.05f,.06f),.95f,0,null,62); var chrome=Mat(new Color(.8f,.82f,.85f),.15f,1,null,63);
  Box("Carroceria",p+root.transform.up*.75f,new Vector3(2,1.05f,4.6f),paint,root.transform);
  Box("Cabina",p+root.transform.up*1.55f-root.transform.forward*.2f,new Vector3(1.8f,.85f,2.3f),glass,root.transform);
  Box("Parachoques",p+root.transform.forward*2.45f+root.transform.up*.55f,new Vector3(2.05f,.4f,.3f),chrome,root.transform);
  var hl=Mat(new Color(1,.9f,.6f),.2f,0,new Color(2,1.7f,.8f),64);
  Box("Faro",p+root.transform.forward*2.32f+root.transform.right*.65f+root.transform.up*.85f,new Vector3(.45f,.3f,.1f),hl,root.transform,false);
  Box("Faro",p+root.transform.forward*2.32f-root.transform.right*.65f+root.transform.up*.85f,new Vector3(.45f,.3f,.1f),hl,root.transform,false);
  foreach(var o in new[]{new Vector3(.95f,.45f,1.55f),new Vector3(-.95f,.45f,1.55f),new Vector3(.95f,.45f,-1.55f),new Vector3(-.95f,.45f,-1.55f)}){
   var w=Cyl("Rueda",p+root.transform.TransformDirection(o),new Vector3(.9f,.35f,.9f),tire,root.transform);
   w.transform.rotation=root.transform.rotation*Quaternion.Euler(0,0,90); } }
 void BuildBase(Material crateM,Material pipeM){
  var conc=Mat(new Color(.38f,.38f,.36f),.9f,0,null,70);
  for(int i=-3;i<=3;i++){ if(i!=0)Box("MuroBase",new Vector3(i*3,1.1f,-14),new Vector3(3,2.2f,.6f),conc);
   Box("MuroBase",new Vector3(i*3,1.1f,14),new Vector3(3,2.2f,.6f),conc);
   Box("MuroBase",new Vector3(-14,1.1f,i*3),new Vector3(.6f,2.2f,3),conc);
   Box("MuroBase",new Vector3(14,1.1f,i*3),new Vector3(.6f,2.2f,3),conc); }
  var wood=Mat(new Color(.5f,.35f,.18f),.92f,0,null,71);
  barricade=new GameObject("Barricada").transform; barricade.position=new Vector3(0,0,-14);
  for(int i=0;i<5;i++)Box("Tablon",new Vector3(0,.45f+i*.45f,-14),new Vector3(3.2f,.38f,.22f),wood,null,true,(i%2==0?4:-4));
  var genM=Mat(new Color(.85f,.55f,.1f),.4f,.6f,null,72);
  generator=new GameObject("Generador").transform; generator.position=new Vector3(-8,0,-8);
  Box("Generador",new Vector3(-8,.8f,-8),new Vector3(2.6f,1.6f,1.6f),genM);
  Cyl("Escape",new Vector3(-9.1f,1.9f,-8),new Vector3(.3f,1.2f,.3f),pipeM);
  var gl=new GameObject("GenLuz"); gl.transform.position=new Vector3(-8,3.4f,-8);
  var li=gl.AddComponent<Light>(); li.type=LightType.Point; li.color=new Color(1,.75f,.4f); li.intensity=7; li.range=24; genLight=li;
  Box("TorretaBase",new Vector3(8,1.4f,-8),new Vector3(.7f,2.8f,.7f),pipeM);
  Box("Torreta",new Vector3(8,3.1f,-8),new Vector3(.8f,.6f,1.6f),Mat(new Color(.15f,.16f,.18f),.35f,.85f,null,73));
 }
 Light genLight;
 // ---------- personajes con partes, colores reales, nada gris ----------
 class AnimatorDummy{ public Transform armL,armR,legL,legR,head,body; public Vector3 bodyBase; public float phase; }
 AnimatorDummy BuildHumanoid(Transform root,Color skin,Color hair,Color jacket,Color pants,bool zombie=false){
  var a=new AnimatorDummy(); var skinM=UnlitMat(skin); var hairM=UnlitMat(hair);
  var jackM=UnlitMat(zombie?new Color(1f,.12f,.08f):jacket); var pantM=UnlitMat(zombie?new Color(.35f,.2f,.55f):pants);
  var shoeM=Mat(new Color(.12f,.12f,.14f),.7f,.1f,null,84);
  a.body=Box("Torso",root.position+Vector3.up*1.32f,new Vector3(.62f,.78f,.36f),jackM,root.transform,false).transform;
  Box("Chaleco",root.position+Vector3.up*1.36f+root.forward*.2f,new Vector3(.5f,.6f,.08f),Mat(new Color(.18f,.2f,.16f),.9f,0,null,85),root.transform,false);
  a.head=Sph("Cabeza",root.position+Vector3.up*2.02f,new Vector3(.46f,.52f,.46f),skinM,root.transform).transform;
  Sph("Pelo",root.position+Vector3.up*2.18f-root.forward*.05f,new Vector3(.5f,.34f,.5f),hairM,root.transform);
  var eyeM=Mat(zombie?new Color(1,.15f,.1f):new Color(.05f,.05f,.08f),.3f,0,zombie?new Color(2.6f,.25f,.1f):(Color?)null,86);
  Sph("Ojo",root.position+Vector3.up*2.06f+root.forward*.22f+root.right*.1f,new Vector3(.11f,.11f,.11f),eyeM,root.transform);
  Sph("Ojo",root.position+Vector3.up*2.06f+root.forward*.22f-root.right*.1f,new Vector3(.11f,.11f,.11f),eyeM,root.transform);
  Box("Boca",root.position+Vector3.up*1.9f+root.forward*.23f,new Vector3(.16f,.045f,.03f),Mat(new Color(.35f,.12f,.12f),.8f,0,null,87),root.transform,false);
  System.Func<float,bool,Transform> limb=(x,arm)=>{
   var pivot=new GameObject(arm?"Brazo":"Pierna"); pivot.transform.position=root.position+new Vector3(x,arm?1.62f:.95f,0);
   pivot.transform.SetParent(root,true);
   Box(arm?"BrazoM":"PiernaM",pivot.transform.position+Vector3.down*(arm?.32f:.42f),
    arm?new Vector3(.2f,.68f,.2f):new Vector3(.24f,.88f,.24f),arm?jackM:pantM,pivot.transform,false);
   if(arm)Sph("Mano",pivot.transform.position+Vector3.down*.72f,new Vector3(.19f,.19f,.19f),skinM,pivot.transform);
   else Box("Zapato",pivot.transform.position+Vector3.down*.92f+root.forward*.08f,new Vector3(.26f,.14f,.42f),shoeM,pivot.transform,false);
   return pivot.transform; };
  a.armL=limb(-.42f,true); a.armR=limb(.42f,true); a.legL=limb(-.18f,false); a.legR=limb(.18f,false);
  a.bodyBase=a.body.localPosition;
  if(zombie){ a.armL.localRotation=Quaternion.Euler(-78,0,8); a.armR.localRotation=Quaternion.Euler(-84,0,-8); }
  return a; }
 void BuildPlayer(){
  var g=new GameObject("Jugador"); g.transform.position=new Vector3(0,0,6); player=g.transform;
  g.transform.localScale=Vector3.one; cc=g.AddComponent<CharacterController>(); cc.height=1.9f; cc.radius=.42f; cc.center=new Vector3(0,.95f,0);
  anim=BuildHumanoid(player,new Color(.92f,.68f,.5f),new Color(.16f,.1f,.07f),new Color(.05f,.55f,.6f),new Color(.16f,.18f,.28f));
  // rifle detallado a dos manos
  var gun=new GameObject("Rifle"); gun.transform.position=player.position+new Vector3(.28f,1.42f,.55f); gun.transform.SetParent(player,true);
  var gm=Mat(new Color(.13f,.14f,.16f),.3f,.9f,null,90); var wood=Mat(new Color(.45f,.28f,.14f),.8f,0,null,91);
  Box("Canon",gun.transform.position+Vector3.forward*.45f,new Vector3(.09f,.09f,1.05f),gm,gun.transform,false);
  Box("CuerpoArma",gun.transform.position,new Vector3(.14f,.22f,.62f),gm,gun.transform,false);
  Box("Culata",gun.transform.position-Vector3.forward*.42f,new Vector3(.13f,.3f,.34f),wood,gun.transform,false);
  Box("Cargador",gun.transform.position+Vector3.down*.24f+Vector3.forward*.08f,new Vector3(.11f,.34f,.16f),gm,gun.transform,false);
  Cyl("Mira",gun.transform.position+Vector3.up*.2f+Vector3.forward*.1f,new Vector3(.11f,.34f,.11f),gm,gun.transform,false)
   .transform.rotation=Quaternion.Euler(90,0,0);
  Box("Empunadura",gun.transform.position+Vector3.down*.2f-Vector3.forward*.18f,new Vector3(.1f,.26f,.12f),wood,gun.transform,false);
  muzzlePoint=gun.transform.position+Vector3.forward*1.05f;
  var ml=new GameObject("Muzzle"); ml.transform.position=muzzlePoint; ml.transform.SetParent(gun.transform,true);
  muzzle=ml.AddComponent<Light>(); muzzle.type=LightType.Point; muzzle.color=new Color(1,.65f,.25f); muzzle.intensity=0; muzzle.range=9;
  anim.armR.localRotation=Quaternion.Euler(-62,0,-18); anim.armL.localRotation=Quaternion.Euler(-70,0,26);
  var fl=new GameObject("Linterna"); fl.transform.position=player.position+Vector3.up*1.7f; fl.transform.SetParent(player,true);
  flash=fl.AddComponent<Light>(); flash.type=LightType.Spot; flash.intensity=0; flash.range=42; flash.spotAngle=52;
  flash.color=new Color(1,.92f,.75f); flash.shadows=LightShadows.None;
  flash.shadowBias=.03f; flash.shadowNormalBias=.3f;
  // cono de luz visible de la linterna (aditivo, se apaga con ella)
  var glowSh2=Resources.Load<Shader>("DHGlow");
  if(false&&glowSh2){ var cone=new GameObject("HazLinterna");
   var cm=new Mesh(); var cv=new List<Vector3>(); var cu=new List<Vector2>(); var ct=new List<int>();
   int seg=18; cv.Add(Vector3.zero); cu.Add(new Vector2(.5f,1));
   for(int i=0;i<=seg;i++){ float a=i*(Mathf.PI*2/seg);
    cv.Add(new Vector3(Mathf.Cos(a)*4.4f,Mathf.Sin(a)*4.4f,15f)); cu.Add(new Vector2(i/(float)seg,0)); }
   for(int i=0;i<seg;i++)ct.AddRange(new[]{0,i+2,i+1});
   cm.SetVertices(cv); cm.SetUVs(0,cu); cm.SetTriangles(ct,0); cm.RecalculateBounds();
   cone.AddComponent<MeshFilter>().sharedMesh=cm;
   var cr=cone.AddComponent<MeshRenderer>(); var cmat=new Material(glowSh2);
   cmat.SetColor("_Color",new Color(1f,.9f,.65f,.16f)); cmat.SetFloat("_Mode",1); cr.material=cmat;
   cr.shadowCastingMode=ShadowCastingMode.Off; cr.receiveShadows=false;
   cone.transform.SetParent(fl.transform,false); cone.transform.localPosition=Vector3.zero;
   flashCone=cone.transform; cone.SetActive(false); }
 }
 Vector3 muzzlePoint;
 class Zombie{ public Transform root; public AnimatorDummy a; public float hp=100,speed=2.2f,atkCd=0,phase; public bool dead; }
 void SpawnZombie(Vector3 p,bool runner){
  var g=new GameObject(runner?"ZombieCorredor":"Zombie"); g.transform.position=p;
  var cap=g.AddComponent<CapsuleCollider>(); cap.height=1.9f; cap.radius=.45f; cap.center=new Vector3(0,.95f,0);
  var z=new Zombie{root=g.transform,hp=runner?70:130,speed=runner?2.2f:.95f+UnityEngine.Random.value*.25f,phase=UnityEngine.Random.value*6};
  z.hp*=diffMul; z.speed*=diffMul; z.a=BuildHumanoid(g.transform,new Color(.75f,.95f,.45f),new Color(.1f,.12f,.08f),
   runner?new Color(.85f,.18f,.12f):new Color(.45f,.55f,.28f),new Color(.22f,.2f,.18f),true);
  g.transform.localScale=Vector3.one*1.35f;
  foreach(var r in g.GetComponentsInChildren<Renderer>(true)){r.enabled=true;r.allowOcclusionWhenDynamic=false;r.shadowCastingMode=ShadowCastingMode.Off;}
  zombies.Add(z); }
 class Pickup{ public Transform root; public string kind; public float bob; }
 void SpawnPickups(){
  string[] kinds={"comida","agua","municion","venda","llave","combustible","comida","agua","municion","venda"};
  Color[] cols={new Color(.9f,.5f,.1f),new Color(.15f,.55f,1),new Color(.85f,.7f,.15f),new Color(.95f,.95f,.95f),new Color(1,.85f,.2f),new Color(.8f,.2f,.12f)};
  for(int i=0;i<30;i++){ float x=((i*53)%190)-95, z=((i*71)%190)-95; if(Mathf.Abs(x)<8&&Mathf.Abs(z)<8)x+=18;
   var g=new GameObject("Botin_"+kinds[i%kinds.Length]); g.transform.position=new Vector3(x,.55f,z);
   var m=Mat(cols[i%cols.Length],.35f,.3f,cols[i%cols.Length]*.55f,100+i);
   Box("Botin",g.transform.position,new Vector3(.55f,.55f,.55f),m,g.transform,false);
   Sph("Brillo",g.transform.position+Vector3.up*.5f,new Vector3(.18f,.18f,.18f),m,g.transform);
   pickups.Add(new Pickup{root=g.transform,kind=kinds[i%kinds.Length],bob=i}); } }
 void BuildAudio(){ audioSrc=gameObject.AddComponent<AudioSource>(); audioSrc.spatialBlend=0;
  shotClip=Synth(.16f,f=>Mathf.Exp(-f*28)*(UnityEngine.Random.value*2-1));
  hitClip=Synth(.12f,f=>Mathf.Sin(f*900)*Mathf.Exp(-f*18));
  groanClip=Synth(.8f,f=>Mathf.Sin(f*140+Mathf.Sin(f*9)*2)*.5f*Mathf.Sin(f*3.9f)); }
 AudioClip Synth(float dur,Func<float,float> fn){ int rate=22050,n=(int)(dur*rate); var data=new float[n];
  for(int i=0;i<n;i++)data[i]=Mathf.Clamp(fn(i/(float)rate),-1,1)*.8f;
  var c=AudioClip.Create("synth",n,1,rate,false); c.SetData(data,0); return c; }
 IEnumerator LoadBanners(){ for(int i=0;i<Banners.Length;i++){
   string url="../assets/banners/img"+(i+1).ToString("00")+(i<19?".webp":".jpg");
   using(var req=UnityWebRequestTexture.GetTexture(url)){ yield return req.SendWebRequest();
    if(req.result==UnityWebRequest.Result.Success) bannerTex[i]=DownloadHandlerTexture.GetContent(req); } } }
 // llamado desde login HTML (SendMessage). JSON simple sin contrasena.
 public void OnLogin(string json){ logged=true;
  nick=JsonStr(json,"nick"); if(nick=="")nick=JsonStr(json,"username");
  playerId=JsonStr(json,"playerId"); if(playerId=="")playerId=JsonStr(json,"id");
  coins=JsonLong(json,"coins"); gold=JsonLong(json,"gold"); level=(int)JsonLong(json,"level");
  msg="Sesión iniciada: "+nick+" "+playerId; state=State.Lobby; ApplyVisibility(); EnsurePlayerVisible(); SnapLobbyCam();
#if UNITY_WEBGL && !UNITY_EDITOR
  DH_ShowLobby(json);
#endif
 }
 public void OnGuest(string _){ logged=false; nick="Revisión"; playerId="sin cuenta"; coins=-1; gold=-1;
  msg="Modo revisión sin cuenta: sin saldo ni progreso guardado."; state=State.Lobby; ApplyVisibility(); EnsurePlayerVisible(); SnapLobbyCam();
#if UNITY_WEBGL && !UNITY_EDITOR
  DH_ShowLobby("");
#endif
 }
 string JsonStr(string j,string k){ int i=j.IndexOf("\""+k+"\""); if(i<0)return ""; i=j.IndexOf(':',i); if(i<0)return "";
  i=j.IndexOf('"',i); if(i<0)return ""; int e=j.IndexOf('"',i+1); return e<0?"":j.Substring(i+1,e-i-1); }
 long JsonLong(string j,string k){ int i=j.IndexOf("\""+k+"\""); if(i<0)return -1; i=j.IndexOf(':',i); if(i<0)return -1;
  int s=i+1; while(s<j.Length&&!(char.IsDigit(j[s])||j[s]=='-'))s++; int e=s; if(e<j.Length&&j[e]=='-')e++;
  while(e<j.Length&&char.IsDigit(j[e]))e++; long v; return long.TryParse(j.Substring(s,e-s),out v)?v:-1; }
 public void OnStartMatch(string ch){ if(ch!="")OnCharacter(ch); if(state==State.Lobby)StartMatch(); }
 public void OnLobbyCam(string v){ lobbyCamMove=v!="0"; }
 public void OnSetting(string v){ var p=v.Split('='); if(p.Length<2)return;
  if(p[0]=="sombras"){ QualitySettings.shadows=p[1]=="sin"?ShadowQuality.Disable:ShadowQuality.HardOnly; QualitySettings.shadowDistance=p[1]=="alta"?34:24; }
  if(p[0]=="resolucion"){ resScale=p[1]=="baja"?.5f:p[1]=="alta"?.8f:.62f; ApplyRes(); }
  if(p[0]=="efectos"){ postOn=false; if(fireflies)fireflies.gameObject.SetActive(p[1]=="Sí"); if(embers)embers.gameObject.SetActive(p[1]=="Sí"); } }
 public void OnSfxVolume(string v){ float x; if(audioSrc&&float.TryParse(v,out x))audioSrc.volume=Mathf.Clamp01(x/100f); }
 float sensMul=1; public void OnSensitivity(string v){ float x; if(float.TryParse(v,out x))sensMul=Mathf.Clamp(x/100f,.3f,2.5f); }
 public void OnMap(string v){ msg="Mapa: "+v; }
 public void OnFireBtn(string v){ if(state==State.Play){ fireQueued=true; Shoot(); } }
 public void OnJumpBtn(string v){ jumpQueued=true; }
 public void OnInteractBtn(string v){ if(state==State.Play)Interact(); }
 public void OnReloadBtn(string v){ Reload(); }
 public void OnExitMatch(string v){ ReturnLobby(); }
 public void OnJoy(string v){ var parts=v.Split(','); float x,y;
  if(parts.Length==2&&float.TryParse(parts[0],System.Globalization.NumberStyles.Float,System.Globalization.CultureInfo.InvariantCulture,out x)
   &&float.TryParse(parts[1],System.Globalization.NumberStyles.Float,System.Globalization.CultureInfo.InvariantCulture,out y))
   joy=new Vector2(x,y); }
 float lobbyYaw=0; public void OnRotate(string v){ lobbyYaw+=45; }
 float diffMul=1; public void OnDifficulty(string v){ diffMul=v=="facil"?.7f:v=="pesadilla"?1.45f:1f; msg="Dificultad: "+v; }
 public void OnQuality(string v){
  if(v=="rendimiento"){QualitySettings.shadowDistance=24;QualitySettings.shadows=ShadowQuality.Disable;resScale=.55f;postOn=false;}
  else if(v=="equilibrada"){QualitySettings.shadowDistance=24;QualitySettings.shadows=ShadowQuality.Disable;resScale=.62f;postOn=false;}
  else {QualitySettings.shadowDistance=34;QualitySettings.shadows=ShadowQuality.HardOnly;resScale=.8f;postOn=false;}
  ApplyRes(); msg="Calidad: "+v; }
 float resScale=.62f,resT=0; int baseW=0,baseH=0;
 void ApplyRes(){ /*v276: NUNCA Screen.SetResolution en WebGL: encogia el canvas CSS y recortaba la escena.
  El tamano lo manda el CSS 100%x100% + matchWebGLToCanvasSize + devicePixelRatio=1 en la plantilla. */
  QualitySettings.resolutionScalingFixedDPIFactor=Mathf.Clamp(resScale/.62f,.7f,1.3f); }
 public void OnCharacter(string ch){ character=ch;
  Color skin=new Color(.92f,.68f,.5f),hair=new Color(.16f,.1f,.07f),jacket=new Color(.05f,.55f,.6f);
  if(ch=="Kai"){skin=new Color(.79f,.54f,.37f);hair=new Color(.06f,.06f,.06f);jacket=new Color(.9f,.29f,.03f);}
  if(ch=="Aria"){skin=new Color(.95f,.77f,.61f);hair=new Color(.48f,.16f,.29f);jacket=new Color(.69f,.19f,.38f);}
  if(ch=="Elfa"){skin=new Color(.96f,.84f,.72f);hair=new Color(.85f,.7f,.35f);jacket=new Color(.18f,.49f,.31f);}
  if(player)foreach(var r in player.GetComponentsInChildren<Renderer>()){
   if(r.gameObject.name=="Cabeza"||r.gameObject.name=="Mano")r.sharedMaterial=Mat(skin,.65f,0,null,180);
   else if(r.gameObject.name=="Pelo")r.sharedMaterial=Mat(hair,.9f,0,null,181);
   else if(r.gameObject.name=="Torso"||r.gameObject.name=="BrazoM")r.sharedMaterial=Mat(jacket,.85f,0,null,182); }
  SnapLobbyCam(); }
 void ClearZombies(){ foreach(var z in zombies)if(z.root)DestroyImmediate(z.root.gameObject); zombies.Clear(); wave=0; fireQueued=false; joy=Vector2.zero; }
 void ReturnLobby(){ ClearZombies(); state=State.Lobby; panel=""; ApplyVisibility(); EnsurePlayerVisible(); SnapLobbyCam();
#if UNITY_WEBGL && !UNITY_EDITOR
  DH_ShowLobby("");
#endif
 }
 void StartMatch(){ if(!player){ try{BuildPlayer();}catch(System.Exception e){Debug.LogError("DH StartMatch BuildPlayer: "+e);} } if(!player)return; state=State.Play; ApplyVisibility(); panel=""; hp=100;stam=100;hunger=100;thirst=100;infect=0;bleed=0;
  ammo=30;reserve=Mathf.Max(reserve,120);wave=0;kills=0; player.position=new Vector3(0,0,2); /*v275 spawn dentro base: muro z14 tapaba camara*/
  ClearZombies(); NextWave();
  msg="Bosque oscuro: sobrevive, defiende generador y barricada."; if(flash)flash.intensity=12; yaw=180; pitch=(cam&&cam.aspect<1f)?20f:14f; player.rotation=Quaternion.Euler(0,180,0); OrbitCam(0,false); }
 float waveGrace=0;
 void NextWave(){ wave++; waveGrace=6f; int n=Mathf.Min(3+wave*2,10);
  float spread=(cam&&cam.aspect<1f)?26f:50f;
  for(int i=0;i<n;i++){ float ang=(-spread+2*spread*(n==1?.5f:i/(float)(n-1)))*Mathf.Deg2Rad;
   float r=11f+UnityEngine.Random.value*3f;
   Vector3 baseP=player?player.position:new Vector3(0,0,2);
   Vector3 zp=baseP+new Vector3(Mathf.Sin(ang)*r,0,-Mathf.Cos(ang)*r);
   zp.x=Mathf.Clamp(zp.x,-10f,10f); zp.z=Mathf.Max(zp.z,-12.5f); /*dentro de la base, visibles, no tras muro*/
   SpawnZombie(zp,wave>=2&&i%4==0); }
  msg="Oleada "+wave+" — "+n+" zombies"; }
 void ApplyVisibility(){
  bool inCamp=state==State.Intro||state==State.Lobby;
  lastVisState=state;
   if(campLobby)campLobby.SetActive(false); // v278 fondo = video exacto Yumi en HTML, sin campamento 3D duplicado
   if(lobbyProps)lobbyProps.gameObject.SetActive(false); // v277 campamento exacto sin arco/plataforma ajenos
   if(!campMoon&&campLobby)foreach(var li in campLobby.GetComponentsInChildren<Light>(true))if(li.type==LightType.Directional){campMoon=li;li.shadows=LightShadows.None;}
   if(campMoon)campMoon.enabled=inCamp;
   if(sun)sun.intensity=inCamp?0f:.95f;
   if(flash&&inCamp)flash.intensity=0;
   RenderSettings.ambientMode=AmbientMode.Trilight;
   if(inCamp){ RenderSettings.ambientSkyColor=new Color(.10f,.16f,.23f); RenderSettings.ambientEquatorColor=new Color(.06f,.09f,.12f);
    RenderSettings.ambientGroundColor=new Color(.03f,.05f,.03f); RenderSettings.ambientIntensity=1f; }
   else { RenderSettings.ambientSkyColor=new Color(.30f,.42f,.58f); RenderSettings.ambientEquatorColor=new Color(.20f,.32f,.24f);
    RenderSettings.ambientGroundColor=new Color(.10f,.15f,.09f); RenderSettings.ambientIntensity=1.35f; }
   if(batchRoot)batchRoot.SetActive(!inCamp); foreach(var z in zombies)if(z.root)z.root.gameObject.SetActive(state==State.Play||state==State.Pause);
   if(grassGo)grassGo.SetActive(!inCamp);
   if(flameA)flameA.gameObject.SetActive(!inCamp); if(flameB)flameB.gameObject.SetActive(!inCamp);
   if(fireflies)fireflies.gameObject.SetActive(!inCamp); if(embers)embers.gameObject.SetActive(!inCamp);
   foreach(var pk in pickups)if(pk.root)pk.root.gameObject.SetActive(!inCamp);
   if(cam){cam.clearFlags=CameraClearFlags.SolidColor; if(inCamp)cam.backgroundColor=new Color(0,0,0,0);}
   if(inCamp){ RenderSettings.fog=true; RenderSettings.fogMode=FogMode.ExponentialSquared;
    RenderSettings.fogDensity=.036f; RenderSettings.fogColor=new Color(.024f,.047f,.055f); }
   else { RenderSettings.fog=true; RenderSettings.fogMode=FogMode.Linear;
    RenderSettings.fogStartDistance=45f; RenderSettings.fogEndDistance=160f; RenderSettings.fogColor=new Color(.05f,.09f,.13f); }
 }
 void PushHud(){
#if UNITY_WEBGL && !UNITY_EDITOR
  string zp=""; foreach(var z in zombies)if(!z.dead&&z.root)zp+=(zp==""?"":",")+"["+z.root.position.x.ToString("0.0",System.Globalization.CultureInfo.InvariantCulture)+","+z.root.position.z.ToString("0.0",System.Globalization.CultureInfo.InvariantCulture)+"]";
  DH_SetHud("{\"hp\":"+hp+",\"stam\":"+stam+",\"hunger\":"+hunger+",\"thirst\":"+thirst+",\"infect\":"+infect+",\"bleed\":"+bleed+",\"wave\":"+wave+",\"zombies\":"+zombies.FindAll(z=>!z.dead).Count+",\"ammo\":"+ammo+",\"reserve\":"+reserve+",\"gen\":"+genFuel+",\"barr\":"+barricadeHp+",\"kills\":"+kills+",\"food\":"+food+",\"water\":"+water+",\"bandages\":"+bandages+",\"keys\":"+keys+",\"fuel\":"+fuel+",\"px\":"+(player?player.position.x:0).ToString("0.0",System.Globalization.CultureInfo.InvariantCulture)+",\"pz\":"+(player?player.position.z:0).ToString("0.0",System.Globalization.CultureInfo.InvariantCulture)+",\"yaw\":"+yaw.ToString("0",System.Globalization.CultureInfo.InvariantCulture)+",\"zp\":["+zp+"],\"msg\":\""+msg.Replace("\\","").Replace("\"","'")+"\",\"dead\":"+(state==State.Dead?"true":"false")+"}");
#endif
 }
 void Update(){ float dt=Time.deltaTime; stateT+=dt;
  bool inCamp=state==State.Intro||state==State.Lobby;
  if(state!=lastVisState)ApplyVisibility();
  if(cam){cam.ResetAspect();cam.fieldOfView=cam.aspect<1f?72f:60f;}
  fpsT+=dt;fpsN++; if(fpsT>=.5f){fps=fpsN/fpsT;fpsT=0;fpsN=0;
#if UNITY_WEBGL && !UNITY_EDITOR
  DH_SetFps(fps);
  if(state==State.Play||state==State.Dead){ string zp="";
   foreach(var z in zombies)if(!z.dead&&z.root)zp+=(zp==""?"":",")+"["+
    z.root.position.x.ToString("0.0",System.Globalization.CultureInfo.InvariantCulture)+","+
    z.root.position.z.ToString("0.0",System.Globalization.CultureInfo.InvariantCulture)+"]";
   DH_SetHud("{\"hp\":"+hp+",\"stam\":"+stam+",\"hunger\":"+hunger+
   ",\"thirst\":"+thirst+",\"infect\":"+infect+",\"bleed\":"+bleed+",\"wave\":"+wave+
   ",\"zombies\":"+zombies.FindAll(z=>!z.dead).Count+
   ",\"ammo\":"+ammo+",\"reserve\":"+reserve+",\"gen\":"+genFuel+",\"barr\":"+barricadeHp+
   ",\"kills\":"+kills+",\"food\":"+food+",\"water\":"+water+",\"bandages\":"+bandages+
   ",\"keys\":"+keys+",\"fuel\":"+fuel+
   ",\"px\":"+(player?player.position.x:0).ToString("0.0",System.Globalization.CultureInfo.InvariantCulture)+
   ",\"pz\":"+(player?player.position.z:0).ToString("0.0",System.Globalization.CultureInfo.InvariantCulture)+
   ",\"yaw\":"+yaw.ToString("0",System.Globalization.CultureInfo.InvariantCulture)+
   ",\"zp\":["+zp+"],\"msg\":\""+msg.Replace("\\","").Replace("\"","'")+"\""+
   ",\"dead\":"+(state==State.Dead?"true":"false")+"}"); }
#endif
 }
  // resolucion dinamica real: baja si hay lag, sube si sobra (graficos buenos, fluido)
  resT+=dt; if(resT>2.5f&&fps>0){resT=0;
   if(fps<22&&resScale>.45f){resScale=Mathf.Max(.45f,resScale-.12f);ApplyRes();}
   else if(fps>29&&resScale<.75f){resScale=Mathf.Min(.75f,resScale+.04f);ApplyRes();} }
  // bosque oscuro fijo: luna, niebla, linterna (sin atardecer que lave la escena)
  if(sun)sun.transform.rotation=Quaternion.Euler(38,-55,0);
  if(state==State.Play||state==State.Pause||state==State.Dead)cam.backgroundColor=new Color(.05f,.12f,.1f,1f); cam.useOcclusionCulling=false;
  if(rainPs){ var em=rainPs.emission; em.rateOverTime=raining?260:0; rainPs.transform.position=player.position+Vector3.up*26; }
  UpdateAtmosphere(dt);
  if(state==State.Intro){ OrbitCam(dt,true); AnimateHumanoid(anim,dt,0); return; } // intro HTML exacta encima; detras, lobby vivo
  if(state==State.Lobby){ OrbitCam(dt,true); AnimateHumanoid(anim,dt,0);
  if(anim!=null&&anim.body)anim.body.localPosition=anim.bodyBase+new Vector3(0,Mathf.Sin(stateT*1.8f)*.02f,0); // idle respiracion
  player.rotation=Quaternion.Slerp(player.rotation,Quaternion.Euler(0,55.5f+lobbyYaw,0),3*dt); return; }
  if(state!=State.Play){ OrbitCam(dt,false); return; }
  if(!cc||!player){ OrbitCam(dt,false); return; }
  // entrada
  Vector2 move=joy;
  if(Input.GetKey(KeyCode.W))move.y+=1; if(Input.GetKey(KeyCode.S))move.y-=1;
  if(Input.GetKey(KeyCode.A))move.x-=1; if(Input.GetKey(KeyCode.D))move.x+=1;
  if(Input.GetKey(KeyCode.LeftArrow))yaw-=90*dt; if(Input.GetKey(KeyCode.RightArrow))yaw+=90*dt;
  if(Input.GetKey(KeyCode.UpArrow))pitch=Mathf.Clamp(pitch+60*dt,4,62); if(Input.GetKey(KeyCode.DownArrow))pitch=Mathf.Clamp(pitch-60*dt,4,62);
  bool sprint=(Input.GetKey(KeyCode.LeftShift)||move.magnitude>.92f)&&stam>2;
  float speed=sprint?8.2f:4.8f; if(sprint&&move.magnitude>.1f)stam=Mathf.Max(0,stam-16*dt); else stam=Mathf.Min(100,stam+11*dt);
  Vector3 fwd=Quaternion.Euler(0,yaw,0)*Vector3.forward, right=Quaternion.Euler(0,yaw,0)*Vector3.right;
  Vector3 dir=(fwd*move.y+right*move.x); if(dir.magnitude>1)dir.Normalize();
  grounded=cc.isGrounded; if(grounded&&vy<0)vy=-2;
  if((Input.GetKeyDown(KeyCode.Space)||jumpQueued)&&grounded){vy=7.2f;jumpQueued=false;}
  vy-=19*dt; cc.Move((dir*speed+Vector3.up*vy)*dt);
  if(dir.magnitude>.1f){ player.rotation=Quaternion.Slerp(player.rotation,Quaternion.LookRotation(dir),12*dt); noise=Mathf.Min(1,noise+(sprint?.5f:.12f)*dt); }
  else noise=Mathf.Max(0,noise-dt*.25f);
  AnimateHumanoid(anim,dt,dir.magnitude*(sprint?1.6f:1f));
  OrbitCam(dt,false);
  fireCd-=dt; if(reloadT>0){reloadT-=dt; if(reloadT<=0){int take=Mathf.Min(30-ammo,reserve);ammo+=take;reserve-=take;}}
  if(fireQueued){fireQueued=false;Shoot();} else if(Input.GetMouseButton(0)&&Input.mousePosition.x>Screen.width*.35f)Shoot();
  if(Input.GetKeyDown(KeyCode.R))Reload(); if(Input.GetKeyDown(KeyCode.F))flash.intensity=flash.intensity>0?0:12;
  if(Input.GetKeyDown(KeyCode.E))Interact(); if(Input.GetKeyDown(KeyCode.Q))UseBandage();
  if(Input.GetKeyDown(KeyCode.Escape)||Input.GetKeyDown(KeyCode.P))state=State.Pause;
  // supervivencia
  hunger=Mathf.Max(0,hunger-dt*.55f); thirst=Mathf.Max(0,thirst-dt*.8f);
  if(hunger<=0||thirst<=0)hp-=dt*1.6f; if(bleed>0){hp-=dt*bleed*.35f;bleed=Mathf.Max(0,bleed-dt*.15f);}
  infect=Mathf.Clamp(infect+dt*(hp<45?.22f:-.05f),0,100); if(infect>=100)hp-=dt*3;
  if(hp<=0){hp=0;state=State.Dead;msg="Moriste en la oleada "+wave+". Zombies eliminados: "+kills;ClearZombies();}
  genFuel=Mathf.Max(0,genFuel-dt*.07f); genOn=genFuel>0; if(genLight)genLight.intensity=genOn?7:0; // QA: generador no cae rapido
  UpdateZombies(dt); UpdatePickups(dt);
  if(zombies.FindAll(z=>!z.dead).Count==0&&state==State.Play)NextWave();
  if(UnityEngine.Random.value<dt*.01f)raining=!raining;
 }
 bool jumpQueued,fireQueued;
 void AnimateHumanoid(AnimatorDummy a,float dt,float moveAmt){ if(a==null)return; a.phase+=dt*(2+moveAmt*7);
  float s=Mathf.Sin(a.phase)*38*moveAmt;
  if(a.legL)a.legL.localRotation=Quaternion.Euler(s,0,0); if(a.legR)a.legR.localRotation=Quaternion.Euler(-s,0,0);
  if(a.body)a.body.localPosition=a.bodyBase+new Vector3(0,Mathf.Abs(Mathf.Sin(a.phase))*.06f*moveAmt,0); }
 void OrbitCam(float dt,bool lobby){ if(!cam||!player)return; if(lobby){SnapLobbyCam();return;}
  bool port=Screen.height>Screen.width||cam.aspect<1f; float ty=lobby?180f:yaw, tp=lobby?(port?10f:7f):pitch, td=lobby?(port?9.6f:6.4f):(port?9.6f:camDist);
  Vector3 target=player.position+Vector3.up*1.45f;
  Quaternion q=Quaternion.Euler(tp,ty,0);
  Vector3 pos=target-q*Vector3.forward*td+Vector3.up*.6f;
  cam.transform.position=pos; /*v275 camara forzada sin lerp*/
  cam.transform.LookAt(target+Vector3.up*.15f);
  if(flash)flash.transform.rotation=Quaternion.Euler(pitch*.4f,yaw,0); }
 void Shoot(){ if(state!=State.Play||!cam)return; if(fireCd>0||reloadT>0)return; if(ammo<=0){Reload();return;}
  fireCd=.13f; ammo--; PushHud(); // v278 FUEGO descuenta y HUD inmediato noise=1; if(audioSrc&&shotClip)audioSrc.PlayOneShot(shotClip,.9f);
  if(muzzle)muzzle.intensity=26; StartCoroutine(MuzzleOff());
  Vector3 origin=cam.transform.position, dir=cam.transform.forward;
  RaycastHit hit; if(Physics.Raycast(origin,dir,out hit,160)){
   var z=zombies.Find(zz=>zz.root&&hit.transform.IsChildOf(zz.root));
   if(z!=null&&!z.dead){ bool head=hit.transform.name=="Cabeza"; z.hp-=head?90:34; audioSrc.PlayOneShot(hitClip,.7f);
    if(z.hp<=0){z.dead=true;kills++;z.root.rotation=Quaternion.Euler(-88,0,0);z.root.position+=Vector3.up*.35f;
     Destroy(z.root.gameObject,4); msg="Zombie eliminado ("+kills+")";} }
   else if(hit.transform.name=="Barril"){ msg="¡Barril alcanzado!"; Explode(hit.transform.position); Destroy(hit.transform.gameObject); } } }
 IEnumerator MuzzleOff(){ yield return new WaitForSeconds(.045f); if(muzzle)muzzle.intensity=0; }
 void Explode(Vector3 p){ audioSrc.PlayOneShot(shotClip,1); foreach(var z in zombies)
   if(!z.dead&&Vector3.Distance(z.root.position,p)<7){z.hp-=120; if(z.hp<=0){z.dead=true;kills++;Destroy(z.root.gameObject,2);}}
  if(Vector3.Distance(player.position,p)<5)hp-=22; }
 void Reload(){ if(reloadT<=0&&ammo<30&&reserve>0){reloadT=1.5f;msg="Recargando…";} }
 void UseBandage(){ if(bandages>0&&(hp<100||bleed>0)){bandages--;hp=Mathf.Min(100,hp+38);bleed=0;infect=Mathf.Max(0,infect-18);msg="Venda usada.";} }
 void Interact(){
  if(Vector3.Distance(player.position,new Vector3(-8,0,-8))<4){
   if(fuel>0){fuel--;genFuel=Mathf.Min(100,genFuel+45);msg="Generador recargado: "+(int)genFuel+"%";}
   else msg="Sin combustible. Busca botín rojo."; return; }
  if(Vector3.Distance(player.position,new Vector3(0,0,-14))<4){
   if(barricadeHp<100){barricadeHp=Mathf.Min(100,barricadeHp+35);msg="Barricada reparada: "+(int)barricadeHp+"%";}
   else msg="Barricada al 100%."; return; }
  if(food>0&&hunger<70){food--;hunger=Mathf.Min(100,hunger+45);hp=Mathf.Min(100,hp+8);msg="Comiste.";return;}
  if(water>0&&thirst<70){water--;thirst=Mathf.Min(100,thirst+50);msg="Bebiste agua.";return;}
  msg="Acércate al generador, barricada o botín. E interactúa."; }
 void UpdateZombies(float dt){ if(waveGrace>0)waveGrace-=dt; foreach(var z in zombies){ if(z.dead||!z.root)continue;
   Vector3 target=(genOn&&Vector3.Distance(z.root.position,new Vector3(-8,0,-8))<Vector3.Distance(z.root.position,player.position)*.55f)
    ?new Vector3(-8,0,-8):player.position;
   if(noise>.55f)target=player.position;
   Vector3 to=target-z.root.position; to.y=0; float dist=to.magnitude;
   z.root.rotation=Quaternion.Slerp(z.root.rotation,Quaternion.LookRotation(to.normalized),5*dt);
   // barricada bloquea entrada sur
   bool blocked=Mathf.Abs(z.root.position.x)<2.2f&&z.root.position.z<-13.2f&&z.root.position.z>-16&&barricadeHp>0;
   if(blocked){ barricadeHp=Mathf.Max(0,barricadeHp-dt*4.5f); if(barricadeHp<=0)msg="¡La barricada cayó!"; }
   else if(dist>2.35f) z.root.position+=to.normalized*z.speed*dt; // v278 no entra en camara
   else { z.atkCd-=dt; if(z.atkCd<=0&&waveGrace<=0){z.atkCd=1.25f;
     if(target==player.position){hp-=5;bleed=Mathf.Min(10,bleed+1.2f);infect=Mathf.Min(100,infect+4);msg="¡Te mordieron! Sangrado e infección.";}
     else {genFuel=Mathf.Max(0,genFuel-1.5f);msg="¡Atacan el generador!";} } }
   z.phase+=dt*(4+z.speed*2); float s=Mathf.Sin(z.phase)*30;
   if(z.a.legL)z.a.legL.localRotation=Quaternion.Euler(s,0,0);
   if(z.a.legR)z.a.legR.localRotation=Quaternion.Euler(-s,0,0);
   if(z.a.armL)z.a.armL.localRotation=Quaternion.Euler(-78+Mathf.Sin(z.phase*1.3f)*14,0,8);
   if(z.a.armR)z.a.armR.localRotation=Quaternion.Euler(-84+Mathf.Cos(z.phase*1.3f)*14,0,-8);
   if(UnityEngine.Random.value<dt*.05f&&dist<26)audioSrc.PlayOneShot(groanClip,.35f);
  } }
 void UpdatePickups(float dt){ if(!player)return; for(int i=pickups.Count-1;i>=0;i--){ var p=pickups[i]; if(!p.root){pickups.RemoveAt(i);continue;}
   p.bob+=dt*2.4f; p.root.position=new Vector3(p.root.position.x,.55f+Mathf.Sin(p.bob)*.14f,p.root.position.z);
   p.root.Rotate(0,55*dt,0);
   if(Vector3.Distance(player.position,p.root.position)<1.7f){ loot++;
    switch(p.kind){case "comida":food++;break;case "agua":water++;break;case "municion":reserve+=36;break;
     case "venda":bandages++;break;case "llave":keys++;break;case "combustible":fuel++;break;}
    msg="Botín: "+p.kind+" (total "+loot+")"; Destroy(p.root.gameObject); pickups.RemoveAt(i); } } }
 // ---------- interfaz moderna (sin campos de texto en canvas) ----------
 GUIStyle stTitle,stBtn,stBtnBig,stTxt,stSmall,stPanel;
 int styleW=0,styleH=0; Dictionary<Color,Texture2D> texCache=new Dictionary<Color,Texture2D>();
 void Styles(){ if(styleW==Screen.width&&styleH==Screen.height&&stBtn!=null)return; styleW=Screen.width; styleH=Screen.height; float s=Mathf.Clamp(Screen.height/900f,.55f,1.5f);
  stTitle=new GUIStyle(GUI.skin.label){fontSize=(int)(54*s),fontStyle=FontStyle.Bold,alignment=TextAnchor.MiddleCenter};
  stTitle.normal.textColor=Color.white;
  stBtn=new GUIStyle(GUI.skin.button){fontSize=(int)(21*s),fontStyle=FontStyle.Bold};
  stBtn.normal.background=Tex(new Color(.07f,.1f,.16f,.88f)); stBtn.hover.background=Tex(new Color(.95f,.42f,.08f,.95f));
  stBtn.active.background=Tex(new Color(.1f,.75f,.8f,.95f)); stBtn.normal.textColor=Color.white; stBtn.hover.textColor=Color.white;
  stBtnBig=new GUIStyle(stBtn){fontSize=(int)(30*s)}; stBtnBig.normal.background=Tex(new Color(.95f,.42f,.08f,.96f));
  stTxt=new GUIStyle(GUI.skin.label){fontSize=(int)(20*s),fontStyle=FontStyle.Bold}; stTxt.normal.textColor=Color.white;
  stSmall=new GUIStyle(stTxt){fontSize=(int)(15*s)}; stPanel=new GUIStyle(GUI.skin.box);
  stPanel.normal.background=Tex(new Color(.04f,.06f,.1f,.82f)); }
 Texture2D Tex(Color c){ Texture2D t; if(texCache.TryGetValue(c,out t))return t; t=new Texture2D(1,1); t.SetPixel(0,0,c); t.Apply(); texCache[c]=t; return t; }
 void Bar(float x,float y,float w,float v,Color c,string label){
  GUI.color=new Color(0,0,0,.55f); GUI.DrawTexture(new Rect(x,y,w,16),Texture2D.whiteTexture);
  GUI.color=c; GUI.DrawTexture(new Rect(x,y,w*Mathf.Clamp01(v/100f),16),Texture2D.whiteTexture); GUI.color=Color.white;
  GUI.Label(new Rect(x+6,y-2,w,20),label,stSmall); }
 void OnGUI(){ Styles(); float W=Screen.width,H=Screen.height;
  /*v275 un solo contador FPS: HTML #ver*/
  if(state==State.Intro)return; // intro video HTML exacta, sin overlay Unity
  #if !UNITY_WEBGL || UNITY_EDITOR
  if(msg!="")GUI.Label(new Rect(W*.18f,H-46,W*.64f,34),msg,stTxt); // WebGL: msg solo HTML, sin encime
#endif
  if(state==State.Lobby){ return; } // lobby HTML profesional sobre la ciudad 3D
#if !UNITY_WEBGL || UNITY_EDITOR
  if(state==State.Play||state==State.Pause||state==State.Dead)DrawHUD(W,H); // en WebGL manda el HUD HTML
#endif
  if(state==State.Pause){ GUI.Box(new Rect(W*.34f,H*.3f,W*.32f,H*.4f),"",stPanel);
   GUI.Label(new Rect(W*.36f,H*.33f,W*.28f,50),"PAUSA",stTitle);
   if(GUI.Button(new Rect(W*.4f,H*.46f,W*.2f,56),"SEGUIR",stBtnBig))state=State.Play;
   if(GUI.Button(new Rect(W*.4f,H*.56f,W*.2f,50),"LOBBY",stBtn))ReturnLobby(); }
  if(state==State.Dead){ GUI.Box(new Rect(W*.3f,H*.28f,W*.4f,H*.44f),"",stPanel);
   GUI.Label(new Rect(W*.32f,H*.31f,W*.36f,60),"HAS MUERTO",stTitle);
   GUI.Label(new Rect(W*.34f,H*.43f,W*.32f,60),"Oleada "+wave+" · Eliminados "+kills,stTxt);
   if(GUI.Button(new Rect(W*.4f,H*.55f,W*.2f,56),"REINTENTAR",stBtnBig))StartMatch();
   if(GUI.Button(new Rect(W*.4f,H*.64f,W*.2f,48),"LOBBY",stBtn))ReturnLobby(); }
 }
 void DrawLobby(float W,float H){
  GUI.Label(new Rect(24,18,W*.5f,64),"DEAD HORIZON",stTitle);
  GUI.Label(new Rect(34,86,W*.5f,34),(logged?nick+" · "+playerId:"Sin sesión")+
   (coins>=0?"   Monedas "+coins+"   Oro "+gold:"   · sin saldo (inicia sesión)"),stTxt);
  float bx=W*.68f,bw=W*.28f;
  if(GUI.Button(new Rect(bx,H*.24f,bw,78),"▶  SOLITARIO",stBtnBig))StartMatch();
  if(GUI.Button(new Rect(bx,H*.24f+92,bw,58),"👥 MULTIJUGADOR",stBtn))panel="multi";
  if(GUI.Button(new Rect(bx,H*.24f+162,bw,58),"🛒 TIENDA / BANNERS",stBtn))panel="tienda";
  if(GUI.Button(new Rect(bx,H*.24f+232,bw,58),"👤 PERFIL",stBtn))panel="perfil";
  if(GUI.Button(new Rect(bx,H*.24f+302,bw,58),"🎵 CANCIÓN "+(song+1)+"/16",stBtn)){
   song=(song+1)%16;
#if UNITY_WEBGL && !UNITY_EDITOR
   DH_PlayMusic(song);
#endif
   msg="Canción "+(song+1)+" de 16 (archivos conservados)."; }
  if(GUI.Button(new Rect(24,H-76,220,52),"Iniciar sesión",stBtn)){
#if UNITY_WEBGL && !UNITY_EDITOR
   DH_ShowLogin();
#else
   msg="Login HTML real en la build WebGL.";
#endif
  }
  if(panel=="perfil"){ GUI.Box(new Rect(W*.08f,H*.16f,W*.5f,H*.62f),"",stPanel);
   // banner negro rayas rojas + avatar + plaquita ID real
   GUI.color=Color.black; GUI.DrawTexture(new Rect(W*.1f,H*.19f,W*.46f,H*.24f),Texture2D.whiteTexture);
   GUI.color=new Color(.85f,.08f,.08f);
   for(int i=0;i<6;i++)GUI.DrawTexture(new Rect(W*.1f+i*W*.08f,H*.19f,10,H*.24f),Texture2D.whiteTexture);
   GUI.color=Color.white;
   GUI.Label(new Rect(W*.13f,H*.3f,120,90),"◉",stTitle);
   GUI.Label(new Rect(W*.24f,H*.32f,W*.3f,44),logged?nick:"Sin sesión",stTxt);
   GUI.Label(new Rect(W*.24f,H*.38f,W*.3f,34),"Nivel "+(level>0?level.ToString():"—")+" · Leo",stSmall);
   GUI.Box(new Rect(W*.34f,H*.45f,W*.2f,42),"ID  "+(logged?playerId:"sin cuenta"),stBtn);
   GUI.Label(new Rect(W*.12f,H*.54f,W*.42f,90),"RESUMEN   INSIGNIAS   HISTORIAL\n"+
    (coins>=0?"Monedas "+coins+" · Oro "+gold:"Saldo solo con sesión real (API)."),stTxt);
   if(GUI.Button(new Rect(W*.5f,H*.18f,44,40),"✕",stBtn))panel=""; }
  if(panel=="tienda"){ GUI.Box(new Rect(W*.05f,H*.12f,W*.56f,H*.76f),"",stPanel);
   GUI.Label(new Rect(W*.08f,H*.14f,W*.4f,44),"TIENDA · BANNERS (29)",stTxt);
   scroll=GUI.BeginScrollView(new Rect(W*.07f,H*.2f,W*.52f,H*.62f),scroll,new Rect(0,0,W*.48f,Banners.Length*64));
   for(int i=0;i<Banners.Length;i++){ float y=i*64;
    if(bannerTex.ContainsKey(i))GUI.DrawTexture(new Rect(0,y,104,56),bannerTex[i],ScaleMode.ScaleAndCrop);
    else {GUI.color=new Color(.16f,.1f,.14f);GUI.DrawTexture(new Rect(0,y,104,56),Texture2D.whiteTexture);GUI.color=Color.white;}
    GUI.Label(new Rect(116,y+12,W*.3f,36),BannerIcons[i]+"  "+Banners[i],stTxt); }
   GUI.EndScrollView();
   if(GUI.Button(new Rect(W*.54f,H*.14f,44,40),"✕",stBtn))panel=""; }
  if(panel=="multi"){ GUI.Box(new Rect(W*.08f,H*.18f,W*.5f,H*.56f),"",stPanel);
   GUI.Label(new Rect(W*.11f,H*.21f,W*.44f,50),"MULTIJUGADOR",stTitle);
   GUI.Label(new Rect(W*.12f,H*.32f,W*.42f,H*.3f),
    "Sala privada con código, listo/no listo, chat rápido, ping y reconexión.\n\n"+
    "Estado honesto: diseño listo, red segura aún no activada.\n"+
    "No se crea sala falsa ni se arriesga el servidor compartido.",stTxt);
   if(GUI.Button(new Rect(W*.5f,H*.2f,44,40),"✕",stBtn))panel=""; }
 }
 void DrawHUD(float W,float H){
  GUI.Label(new Rect(W/2-14,H/2-18,28,36),"+",stTitle);
  Bar(24,24,230,hp,new Color(.9f,.18f,.14f),"❤ "+(int)hp);
  Bar(24,48,230,stam,new Color(.2f,.85f,.45f),"⚡ energía");
  Bar(24,72,230,hunger,new Color(.95f,.6f,.15f),"🍗 hambre");
  Bar(24,96,230,thirst,new Color(.2f,.65f,1),"💧 sed");
  if(infect>2)Bar(24,120,230,infect,new Color(.55f,.9f,.2f),"☣ infección");
  GUI.Label(new Rect(W-300,52,276,40),"Oleada "+wave+" · Zombies "+zombies.FindAll(z=>!z.dead).Count,stTxt);
  GUI.Label(new Rect(W-300,92,276,40),"🔫 "+ammo+" / "+reserve+(reloadT>0?"  recargando":""),stTxt);
  GUI.Label(new Rect(W-300,132,276,34),"Generador "+(int)genFuel+"% · Barricada "+(int)barricadeHp+"%",stSmall);
  GUI.Label(new Rect(W-300,164,276,34),"🎒 comida "+food+" agua "+water+" venda "+bandages+" llave "+keys+" fuel "+fuel,stSmall);
  // minimapa
  float mx=W-176,my=H-176; GUI.color=new Color(.03f,.08f,.1f,.75f);
  GUI.DrawTexture(new Rect(mx,my,152,152),Texture2D.whiteTexture); GUI.color=Color.white;
  GUI.Label(new Rect(mx+58,my+58,36,36),"▲",stTxt);
  foreach(var z in zombies){ if(z.dead)continue; Vector3 d=z.root.position-player.position;
   float px=mx+76+Mathf.Clamp(d.x*1.1f,-70,70), py=my+76+Mathf.Clamp(d.z*1.1f,-70,70);
   GUI.color=Color.red; GUI.DrawTexture(new Rect(px,py,6,6),Texture2D.whiteTexture); GUI.color=Color.white; }
  // controles tactiles
  TouchInput(W,H);
  if(GUI.RepeatButton(new Rect(W-132,H-330,104,104),"🔥",stBtnBig))fireQueued=true; else fireQueued=false;
  if(GUI.Button(new Rect(W-248,H-300,88,88),"⬆",stBtn))jumpQueued=true;
  if(GUI.Button(new Rect(W-248,H-196,88,72),"E",stBtn))Interact();
  if(GUI.Button(new Rect(W-132,H-196,104,72),"↻",stBtn))Reload();
  if(GUI.Button(new Rect(24,H-92,150,58),"⏸ PAUSA",stBtn))state=State.Pause;
 }
 void TouchInput(float W,float H){
  // joystick izquierdo + mirar arrastrando derecha (raton y tactil)
  Event e=Event.current;
  if(e.type==EventType.MouseDown){ if(e.mousePosition.x<W*.38f&&e.mousePosition.y>H*.45f){joyActive=true;}
   else {lookId=0;lookLast=e.mousePosition;} }
  if(e.type==EventType.MouseDrag){ if(joyActive){ joy=new Vector2(
     Mathf.Clamp((e.mousePosition.x-130)/70f,-1,1),Mathf.Clamp((H-150-e.mousePosition.y)/70f,-1,1)); }
   else if(lookId==0){ Vector2 d=e.mousePosition-lookLast; lookLast=e.mousePosition;
     yaw+=d.x*.22f; pitch=Mathf.Clamp(pitch+d.y*.18f,4,62); } }
  if(e.type==EventType.MouseUp){joyActive=false;joy=Vector2.zero;lookId=-1;}
  GUI.color=new Color(1,1,1,.22f); GUI.DrawTexture(new Rect(58,H-222,144,144),Texture2D.whiteTexture);
  GUI.color=new Color(1,1,1,.55f); GUI.DrawTexture(new Rect(112+joy.x*44,H-168-joy.y*44,52,52),Texture2D.whiteTexture);
  GUI.color=Color.white;
 }
}
// OnRenderImage solo se llama en scripts adjuntos a la camara: este va en la Main Camera.
public class DHPostFx : MonoBehaviour {
 public Material mat; public DeadHorizon owner;
 void OnRenderImage(RenderTexture src,RenderTexture dst){
  if(mat&&owner&&owner.PostOn)Graphics.Blit(src,dst,mat); else Graphics.Blit(src,dst); }
}
