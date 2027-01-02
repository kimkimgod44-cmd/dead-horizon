using UnityEditor; using UnityEditor.Build.Reporting; using UnityEngine; using System.IO;
public static class BuildWeb{
 public static void Build(){
  Directory.CreateDirectory("Assets/Scenes");
  var scene=UnityEditor.SceneManagement.EditorSceneManager.NewScene(
   UnityEditor.SceneManagement.NewSceneSetup.EmptyScene,UnityEditor.SceneManagement.NewSceneMode.Single);
  var go=new GameObject("DeadHorizon"); go.AddComponent<DeadHorizon>();
  UnityEditor.SceneManagement.EditorSceneManager.SaveScene(scene,"Assets/Scenes/Main.unity");
  EditorBuildSettings.scenes=new[]{new EditorBuildSettingsScene("Assets/Scenes/Main.unity",true)};
  // CAUSA RAIZ escena vacia v268-v271: todo el mundo se crea por codigo con Shader.Find("Standard"),
  // pero ningun material de la escena lo referenciaba -> Unity lo elimino del build (Shaders 7.1kb)
  // -> Shader.Find=null -> Material(null) lanzaba en Awake -> sin suelo/jugador/zombies.
  // Se fuerza Standard + shaders propios en AlwaysIncludedShaders y un material en Resources.
  var std=Shader.Find("Standard");
  if(std==null){ Debug.LogError("BUILD ABORT: Shader Standard no encontrado en editor"); EditorApplication.Exit(3); return; }
  var gs=AssetDatabase.LoadAllAssetsAtPath("ProjectSettings/GraphicsSettings.asset")[0];
  var so=new SerializedObject(gs); var arr=so.FindProperty("m_AlwaysIncludedShaders");
  var wanted=new System.Collections.Generic.List<Shader>{std};
  foreach(var n in new[]{"Unlit/Color","Legacy Shaders/Particles/Additive","Legacy Shaders/Particles/Alpha Blended"}){
   var sh2=Shader.Find(n); if(sh2)wanted.Add(sh2); }
  foreach(var n in new[]{"DHSky","DHGrass","DHGlow","DHPost"}){
   var sh=AssetDatabase.LoadAssetAtPath<Shader>("Assets/Resources/"+n+".shader");
   if(sh)wanted.Add(sh); else Debug.LogWarning("BUILD: falta Assets/Resources/"+n+".shader"); }
  foreach(var sh in wanted){ bool found=false;
   for(int i=0;i<arr.arraySize;i++) if(arr.GetArrayElementAtIndex(i).objectReferenceValue==sh)found=true;
   if(!found){ arr.InsertArrayElementAtIndex(arr.arraySize);
    arr.GetArrayElementAtIndex(arr.arraySize-1).objectReferenceValue=sh; } }
  so.ApplyModifiedProperties(); AssetDatabase.SaveAssets();
  if(!System.IO.File.Exists("Assets/Resources/DHStandard.mat"))
   AssetDatabase.CreateAsset(new Material(std),"Assets/Resources/DHStandard.mat");
  AssetDatabase.Refresh();
  Debug.Log("BUILD shaders forzados incluidos: Standard + DH* (total "+arr.arraySize+")");
  PlayerSettings.companyName="Yumi"; PlayerSettings.productName="Dead Horizon";
  PlayerSettings.bundleVersion="v273";
  PlayerSettings.SplashScreen.show=false; // via legitima Personal, sin logo Unity
  PlayerSettings.WebGL.template="PROJECT:DeadHorizon";
  PlayerSettings.WebGL.compressionFormat=WebGLCompressionFormat.Gzip;
  PlayerSettings.WebGL.decompressionFallback=true;
  PlayerSettings.WebGL.memorySize=512;
  QualitySettings.SetQualityLevel(QualitySettings.names.Length-1,true);
  string outDir=Path.GetFullPath(Path.Combine(Application.dataPath,"../../build/unity"));
  Directory.CreateDirectory(outDir);
  var report=BuildPipeline.BuildPlayer(new BuildPlayerOptions{
   scenes=new[]{"Assets/Scenes/Main.unity"},locationPathName=outDir,
   target=BuildTarget.WebGL,options=BuildOptions.None});
  Debug.Log("BUILD "+report.summary.result+" size="+report.summary.totalSize+" errors="+report.summary.totalErrors);
  if(report.summary.result!=BuildResult.Succeeded)EditorApplication.Exit(2);
 }
}
