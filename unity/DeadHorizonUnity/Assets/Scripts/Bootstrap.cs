using UnityEngine;

namespace DeadHorizonGame
{
    /// <summary>
    /// Arranque del juego. Está en la escena Main y, como red de seguridad,
    /// también se crea solo tras cargar cualquier escena: todo el mundo, la
    /// interfaz y los personajes se construyen por código.
    /// </summary>
    public class Bootstrap : MonoBehaviour
    {
        private static bool _started;

        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
        private static void AutoStart()
        {
            EnsureStarted();
        }

        private void Awake()
        {
            EnsureStarted();
        }

        private static void EnsureStarted()
        {
            if (_started || GameManager.Instance != null) return;
            _started = true;
            var go = new GameObject("DeadHorizonGame");
            var manager = go.AddComponent<GameManager>();
            manager.Init();
        }
    }
}
