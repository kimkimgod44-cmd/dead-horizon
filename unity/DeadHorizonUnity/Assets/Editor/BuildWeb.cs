using UnityEditor; using UnityEditor.Build.Reporting; using UnityEngine; using System.IO;
public static class BuildWeb{
 public static void Build(){
  Directory.CreateDirectory("Assets/Scenes");
  var scene=UnityEditor.SceneManagement.EditorSceneManager.NewScene(
   UnityEditor.SceneManagement.NewSceneSetup.EmptyScene,UnityEditor.SceneManagement.NewSceneMode.Single);
  var go=new GameObject("DeadHorizon"); go.AddComponent<DeadHorizon>();
  UnityEditor.SceneManagement.EditorSceneManager.SaveScene(scene,"Assets/Scenes/Main.unity");
  EditorBuildSettings.scenes=new[]{new EditorBuildSettingsScene("Assets/Scenes/Main.unity",true)};
  PlayerSettings.companyName="Yumi"; PlayerSettings.productName="Dead Horizon";
  PlayerSettings.bundleVersion="v268-nuevo";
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
