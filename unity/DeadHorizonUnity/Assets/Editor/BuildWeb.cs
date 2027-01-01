using UnityEditor;
using UnityEditor.Build.Reporting;
using UnityEngine;
using UnityEngine.SceneManagement;
using UnityEditor.SceneManagement;
using System.IO;
public static class BuildWeb
{
    public static void Build()
    {
        // Material Unlit incluido en el build: sin esto WebGL pinta magenta
        // los primitivos creados en runtime (shader no referenciado).
        Directory.CreateDirectory("Assets/Resources");
        var mat = new Material(Shader.Find("Unlit/Color"));
        mat.color = Color.white;
        AssetDatabase.DeleteAsset("Assets/Resources/DHUnlit.mat"); AssetDatabase.CreateAsset(mat, "Assets/Resources/DHUnlit.mat");
        // v263: Standard PBR, fondo texturizado, particulas y cielo procedural
        // referenciados desde Resources para que WebGL incluya los shaders.
        var standard = new Material(Shader.Find("Standard"));
        standard.color = Color.white;
        standard.SetFloat("_Metallic", .05f); standard.SetFloat("_Glossiness", .3f);
        AssetDatabase.DeleteAsset("Assets/Resources/DHStandard.mat"); AssetDatabase.CreateAsset(standard, "Assets/Resources/DHStandard.mat");
        var unlitTex = new Material(Shader.Find("Unlit/Texture"));
        AssetDatabase.DeleteAsset("Assets/Resources/DHUnlitTex.mat"); AssetDatabase.CreateAsset(unlitTex, "Assets/Resources/DHUnlitTex.mat");
        var particle = new Material(Shader.Find("Particles/Standard Unlit"));
        particle.color = Color.white;
        AssetDatabase.DeleteAsset("Assets/Resources/DHParticle.mat"); AssetDatabase.CreateAsset(particle, "Assets/Resources/DHParticle.mat");
        var sky = new Material(Shader.Find("Skybox/Procedural"));
        AssetDatabase.DeleteAsset("Assets/Resources/DHSky.mat"); AssetDatabase.CreateAsset(sky, "Assets/Resources/DHSky.mat");
        AssetDatabase.SaveAssets();
        var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
        Directory.CreateDirectory("Assets/Scenes");
        EditorSceneManager.SaveScene(scene, "Assets/Scenes/Main.unity");
        PlayerSettings.companyName = "Dead Horizon";
        PlayerSettings.productName = "Dead Horizon";
        PlayerSettings.SplashScreen.show = false;
        PlayerSettings.SplashScreen.showUnityLogo = false;
        PlayerSettings.SplashScreen.backgroundColor = Color.black;
        PlayerSettings.WebGL.compressionFormat = WebGLCompressionFormat.Disabled;
        PlayerSettings.WebGL.decompressionFallback = true;
        // Pantalla completa sin bordes negros: plantilla propia + orientacion horizontal
        PlayerSettings.WebGL.template = "PROJECT:FullScreen";
        PlayerSettings.defaultInterfaceOrientation = UIOrientation.AutoRotation;
        PlayerSettings.allowedAutorotateToPortrait = false;
        PlayerSettings.allowedAutorotateToPortraitUpsideDown = false;
        PlayerSettings.allowedAutorotateToLandscapeLeft = true;
        PlayerSettings.allowedAutorotateToLandscapeRight = true;
        var opts = new BuildPlayerOptions {
            scenes = new[]{"Assets/Scenes/Main.unity"},
            locationPathName = "../webgl-build",
            target = BuildTarget.WebGL,
            options = BuildOptions.None
        };
        var report = BuildPipeline.BuildPlayer(opts);
        Debug.Log("BUILD_RESULT " + report.summary.result + " size=" + report.summary.totalSize);
        if (report.summary.result != BuildResult.Succeeded) EditorApplication.Exit(1);
    }
}
// captura local
public static class BuildLinux
{
    public static void Build()
    {
        var opts = new UnityEditor.BuildPlayerOptions {
            scenes = new[]{"Assets/Scenes/Main.unity"},
            locationPathName = "../linux-build/DeadHorizon",
            target = UnityEditor.BuildTarget.StandaloneLinux64,
            options = UnityEditor.BuildOptions.None
        };
        var report = UnityEditor.BuildPipeline.BuildPlayer(opts);
        UnityEngine.Debug.Log("LINUX_BUILD " + report.summary.result);
        if (report.summary.result != UnityEditor.Build.Reporting.BuildResult.Succeeded) UnityEditor.EditorApplication.Exit(1);
    }
}
