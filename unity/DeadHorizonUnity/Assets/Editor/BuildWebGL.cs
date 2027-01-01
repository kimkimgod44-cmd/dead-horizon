using System.IO;
using UnityEditor;
using UnityEditor.Build.Reporting;
using UnityEditor.SceneManagement;
using UnityEngine;

namespace DeadHorizon.EditorTools
{
    /// <summary>
    /// Compila Dead Horizon para WebGL en ../unity-webgl-build (junto a la
    /// carpeta del proyecto). Uso:
    ///   Menú: Dead Horizon &gt; Compilar WebGL
    ///   Línea de comandos:
    ///     Unity -batchmode -quit -projectPath &lt;proyecto&gt; -buildTarget WebGL
    ///           -executeMethod DeadHorizon.EditorTools.BuildWebGL.Build
    /// </summary>
    public static class BuildWebGL
    {
        private const string ScenePath = "Assets/Scenes/Main.unity";

        [MenuItem("Dead Horizon/Compilar WebGL")]
        public static void BuildFromMenu()
        {
            Build();
        }

        [MenuItem("Dead Horizon/Preparar escena Main")]
        public static void SetupSceneFromMenu()
        {
            EnsureScene();
            AssetDatabase.Refresh();
            Debug.Log("[Dead Horizon] Escena Main preparada en " + ScenePath);
        }

        public static void Build()
        {
            EnsureScene();
            ConfigurePlayerSettings();

            if (EditorUserBuildSettings.activeBuildTarget != BuildTarget.WebGL)
            {
                bool switched = EditorUserBuildSettings.SwitchActiveBuildTarget(
                    BuildTargetGroup.WebGL, BuildTarget.WebGL);
                if (!switched)
                {
                    Debug.LogError("[Dead Horizon] No se pudo cambiar a WebGL. " +
                                   "¿Está instalado el módulo WebGL Build Support?");
                    if (Application.isBatchMode) EditorApplication.Exit(1);
                    return;
                }
            }

            string projectRoot = Directory.GetParent(Application.dataPath).FullName;
            string outputPath = Path.GetFullPath(
                Path.Combine(projectRoot, "..", "unity-webgl-build"));
            Directory.CreateDirectory(outputPath);

            var options = new BuildPlayerOptions
            {
                scenes = new[] { ScenePath },
                locationPathName = outputPath,
                target = BuildTarget.WebGL,
                targetGroup = BuildTargetGroup.WebGL,
                options = BuildOptions.None
            };

            Debug.Log("[Dead Horizon] Compilando WebGL en " + outputPath);
            BuildReport report = BuildPipeline.BuildPlayer(options);
            BuildSummary summary = report.summary;
            if (summary.result == BuildResult.Succeeded)
            {
                Debug.Log("[Dead Horizon] WebGL listo: " + outputPath +
                          " (" + (summary.totalSize / (1024 * 1024)) + " MB, " +
                          summary.totalTime.TotalSeconds.ToString("F0") + " s). " +
                          "Sirve la carpeta con un servidor HTTP local y abre index.html.");
            }
            else
            {
                Debug.LogError("[Dead Horizon] La compilación WebGL falló: " + summary.result +
                               " con " + summary.totalErrors + " errores.");
                if (Application.isBatchMode) EditorApplication.Exit(1);
            }
        }

        private static void ConfigurePlayerSettings()
        {
            PlayerSettings.companyName = "Dead Horizon";
            PlayerSettings.productName = "Dead Horizon";
            PlayerSettings.bundleVersion = "0.1.0";
            PlayerSettings.runInBackground = true;
            PlayerSettings.defaultScreenWidth = 1280;
            PlayerSettings.defaultScreenHeight = 720;
            // Sin compresión: la carpeta se puede servir con cualquier servidor
            // estático sencillo sin configurar cabeceras Brotli/Gzip.
            PlayerSettings.WebGL.compressionFormat = WebGLCompressionFormat.Disabled;
            PlayerSettings.WebGL.template = "APPLICATION:Default";
            PlayerSettings.WebGL.dataCaching = true;
        }

        /// <summary>
        /// La escena solo contiene el objeto Bootstrap (todo lo demás se crea
        /// por código). Si falta, se genera aquí.
        /// </summary>
        private static void EnsureScene()
        {
            string fullPath = Path.Combine(Application.dataPath, "Scenes", "Main.unity");
            if (File.Exists(fullPath)) return;

            Directory.CreateDirectory(Path.GetDirectoryName(fullPath));
            var scene = EditorSceneManager.NewScene(
                NewSceneSetup.EmptyScene, NewSceneMode.Single);
            var bootstrap = new GameObject("DeadHorizonBootstrap");
            bootstrap.AddComponent<DeadHorizonGame.Bootstrap>();
            EditorSceneManager.SaveScene(scene, ScenePath);
            AssetDatabase.Refresh();
            Debug.Log("[Dead Horizon] Escena Main creada en " + ScenePath);
        }
    }
}
