using System.Collections.Generic;
using UnityEngine;
using UnityEngine.EventSystems;

namespace DeadHorizonGame
{
    public class MissionDef
    {
        public string Id;
        public string Title;
        public string ProgressKey; // "kills" | "wave" | "matches"
        public int Target;
        public int Reward;
    }

    public class ShopItemDef
    {
        public string Id;
        public string Name;
        public string Description;
        public int Price;
        public int MaxLevel; // 0 = consumible sin límite
    }

    /// <summary>
    /// Núcleo del juego: estados (lobby / partida / pausa / fin), oleadas de
    /// zombis, economía de monedas, tienda, misiones, amigos locales, cámara
    /// y ambiente. Todo se construye por código al arrancar.
    /// </summary>
    public class GameManager : MonoBehaviour
    {
        public enum GameState { Lobby, Playing, Paused, GameOver }

        public static GameManager Instance { get; private set; }
        public GameState State { get; private set; }
        public bool IsPlaying { get { return State == GameState.Playing; } }
        public SaveData Save { get; private set; }
        public AudioSynth Audio { get; private set; }
        public PlayerController Player { get; private set; }
        public bool HardDifficulty { get; private set; }
        public bool PointerOverUI { get; private set; }
        public float LastMoveMagnitude;

        public int Wave { get; private set; }
        public int Score { get; private set; }
        public int KillsThisMatch { get; private set; }
        public int CoinsEarned { get; private set; }
        public int ZombiesRemaining { get { return _zombies.Count + _toSpawn; } }

        public List<MissionDef> Missions { get; private set; }
        public List<ShopItemDef> ShopItems { get; private set; }

        private Camera _camera;
        private ArenaData _arena;
        private LobbyUI _lobby;
        private MatchHUD _hud;
        private readonly List<Zombie> _zombies = new List<Zombie>();
        private readonly System.Random _rng = new System.Random();
        private int _toSpawn;
        private int _spawnedThisWave;
        private float _spawnTimer;
        private float _intermissionTimer;
        private bool _waveActive;
        private float _gameOverTimer = -1f;
        private float _cameraShake;
        private bool _coinsCredited;

        private const int MaxAliveZombies = 13;

        public void Init()
        {
            Instance = this;
            State = GameState.Lobby;
            Save = SaveData.Load();
            BuildDefinitions();
            SetupEnvironment();

            _arena = WorldBuilder.BuildArena();

            var playerGo = new GameObject("Jugador");
            Player = playerGo.AddComponent<PlayerController>();
            Player.Init(this);
            Player.SetLobbyPose();

            Audio = gameObject.AddComponent<AudioSynth>();
            Audio.Init();

            Canvas canvas = UIFactory.CreateCanvas("CanvasPrincipal");
            _lobby = gameObject.AddComponent<LobbyUI>();
            _lobby.Init(this, canvas);
            _hud = gameObject.AddComponent<MatchHUD>();
            _hud.Init(this, canvas);
            _hud.Show(false);
            _lobby.Show(true);

            Application.targetFrameRate = 60;
            Screen.sleepTimeout = SleepTimeout.NeverSleep;
            Debug.Log("[Dead Horizon] Lobby listo. Monedas: " + Save.Coins);
        }

        private void BuildDefinitions()
        {
            Missions = new List<MissionDef>
            {
                new MissionDef { Id = "kills10", Title = "Primeros pasos", ProgressKey = "kills", Target = 10, Reward = 80 },
                new MissionDef { Id = "kills50", Title = "Cazador", ProgressKey = "kills", Target = 50, Reward = 200 },
                new MissionDef { Id = "kills150", Title = "Exterminador", ProgressKey = "kills", Target = 150, Reward = 450 },
                new MissionDef { Id = "wave3", Title = "Resiste la horda", ProgressKey = "wave", Target = 3, Reward = 120 },
                new MissionDef { Id = "wave5", Title = "Sin retroceder", ProgressKey = "wave", Target = 5, Reward = 300 },
                new MissionDef { Id = "matches3", Title = "Veterano de la arena", ProgressKey = "matches", Target = 3, Reward = 150 },
            };
            ShopItems = new List<ShopItemDef>
            {
                new ShopItemDef { Id = "medkit", Name = "Botiquín", Description = "Cura 55 en partida (H)", Price = 120, MaxLevel = 0 },
                new ShopItemDef { Id = "magazine", Name = "Cargador extendido", Description = "+10 balas por cargador", Price = 400, MaxLevel = 3 },
                new ShopItemDef { Id = "vest", Name = "Chaleco reforzado", Description = "+25 de salud máxima", Price = 500, MaxLevel = 3 },
                new ShopItemDef { Id = "damage", Name = "Munición perforante", Description = "+5 de daño por bala", Price = 450, MaxLevel = 5 },
            };
        }

        private void SetupEnvironment()
        {
            // Cámara principal (la escena no necesita ninguna).
            var cameraGo = new GameObject("CamaraPrincipal");
            cameraGo.tag = "MainCamera";
            _camera = cameraGo.AddComponent<Camera>();
            _camera.clearFlags = CameraClearFlags.SolidColor;
            _camera.backgroundColor = new Color(0.36f, 0.27f, 0.24f); // atardecer polvoriento
            _camera.fieldOfView = 55f;
            _camera.nearClipPlane = 0.3f;
            _camera.farClipPlane = 220f;
            cameraGo.AddComponent<AudioListener>();
            _camera.transform.position = new Vector3(0f, 4.4f, -12f);
            _camera.transform.LookAt(new Vector3(0f, 1.6f, 0f));

            // Sol bajo cálido con sombras.
            var sunGo = new GameObject("Sol");
            var sun = sunGo.AddComponent<Light>();
            sun.type = LightType.Directional;
            sun.color = new Color(1f, 0.72f, 0.5f);
            sun.intensity = 1.25f;
            sun.shadows = LightShadows.Soft;
            sun.shadowStrength = 0.75f;
            sunGo.transform.rotation = Quaternion.Euler(38f, -32f, 0f);

            RenderSettings.fog = true;
            RenderSettings.fogMode = FogMode.Linear;
            RenderSettings.fogColor = new Color(0.4f, 0.32f, 0.29f);
            RenderSettings.fogStartDistance = 34f;
            RenderSettings.fogEndDistance = 110f;
            RenderSettings.ambientMode = UnityEngine.Rendering.AmbientMode.Flat;
            RenderSettings.ambientLight = new Color(0.42f, 0.4f, 0.38f);
            QualitySettings.shadowDistance = 70f;
        }

        // ------------------------------------------------------------ partida

        public void SetHardDifficulty(bool hard)
        {
            HardDifficulty = hard;
        }

        public void StartMatch()
        {
            CreditCoins(); // si venía de reiniciar desde pausa, no pierde lo ganado
            ClearZombies();
            Wave = 0;
            Score = 0;
            KillsThisMatch = 0;
            CoinsEarned = 0;
            _coinsCredited = false;
            _gameOverTimer = -1f;
            Save.MatchesPlayed++;
            Save.Save();

            Player.ResetForMatch(
                100f + Save.VestLevel * 25f,
                30 + Save.MagazineLevel * 10,
                26f + Save.DamageLevel * 5f);

            State = GameState.Playing;
            Time.timeScale = 1f;
            _lobby.Show(false);
            _hud.Show(true);
            _hud.ShowPause(false);
            _intermissionTimer = 0.8f;
            _waveActive = false;
            _hud.Banner("SOBREVIVE");
            Debug.Log("[Dead Horizon] Partida iniciada (" +
                      (HardDifficulty ? "difícil" : "normal") + ").");
        }

        public void SetPaused(bool paused)
        {
            if (paused && State == GameState.Playing)
            {
                State = GameState.Paused;
                Time.timeScale = 0f;
                _hud.ShowPause(true);
            }
            else if (!paused && State == GameState.Paused)
            {
                State = GameState.Playing;
                Time.timeScale = 1f;
                _hud.ShowPause(false);
            }
        }

        public void ExitToLobby()
        {
            CreditCoins();
            ClearZombies();
            State = GameState.Lobby;
            Time.timeScale = 1f;
            _waveActive = false;
            _toSpawn = 0;
            _gameOverTimer = -1f;
            Player.SetLobbyPose();
            _hud.Show(false);
            _lobby.Show(true);
            Save.Save();
        }

        private void CreditCoins()
        {
            if (_coinsCredited) return;
            _coinsCredited = true;
            if (CoinsEarned > 0)
            {
                Save.Coins += CoinsEarned;
                Save.Save();
            }
        }

        private void ClearZombies()
        {
            foreach (Zombie zombie in _zombies)
                if (zombie != null) Destroy(zombie.gameObject);
            _zombies.Clear();
            _toSpawn = 0;
        }

        private void StartWave(int wave)
        {
            Wave = wave;
            _waveActive = true;
            _spawnedThisWave = 0;
            _toSpawn = 5 + wave * 3;
            _spawnTimer = 0.4f;
            if (wave > Save.BestWave)
            {
                Save.BestWave = wave;
                Save.Save();
            }
            _hud.Banner("OLEADA " + wave);
            Debug.Log("[Dead Horizon] Oleada " + wave + ": " + _toSpawn + " zombis.");
        }

        private void SpawnZombie()
        {
            _toSpawn--;
            _spawnedThisWave++;
            bool brute = Wave >= 2 && _spawnedThisWave % 7 == 0;
            Vector3 spawn = _arena.SpawnPoints[_rng.Next(_arena.SpawnPoints.Count)];
            spawn += new Vector3((float)(_rng.NextDouble() * 4 - 2), 0f,
                (float)(_rng.NextDouble() * 4 - 2));

            float hp = 55f + (Wave - 1) * 15f;
            float speed = Mathf.Min(4.3f, 2.05f + Wave * 0.13f) *
                          (0.85f + (float)_rng.NextDouble() * 0.3f);
            float damage = 9f + Wave * 0.9f;
            if (brute)
            {
                hp *= 4.6f;
                speed *= 0.72f;
                damage = 24f + Wave * 1.2f;
            }
            if (HardDifficulty)
            {
                hp *= 1.35f;
                speed *= 1.15f;
                damage *= 1.25f;
            }

            var go = new GameObject(brute ? "ZombiBruto" : "Zombi");
            go.transform.position = spawn;
            var zombie = go.AddComponent<Zombie>();
            zombie.Init(this, Player.transform, hp, speed, damage, brute, _rng);
            _zombies.Add(zombie);
        }

        public Zombie NearestZombie(Vector3 from, float maxDistance)
        {
            Zombie best = null;
            float bestDistance = maxDistance;
            foreach (Zombie zombie in _zombies)
            {
                if (zombie == null || zombie.IsDead) continue;
                float distance = Vector3.Distance(from, zombie.transform.position);
                if (distance < bestDistance)
                {
                    bestDistance = distance;
                    best = zombie;
                }
            }
            return best;
        }

        public void OnZombieHit(bool headshot)
        {
            _hud.Hitmarker(headshot);
            if (headshot) Score += 10;
        }

        public void OnZombieKilled(Zombie zombie)
        {
            _zombies.Remove(zombie);
            KillsThisMatch++;
            Save.TotalKills++;
            int reward = zombie.IsBrute ? 35 : 8;
            if (HardDifficulty) reward = Mathf.RoundToInt(reward * 1.5f);
            CoinsEarned += reward;
            Score += zombie.IsBrute ? 250 : 100;
        }

        public void DamagePlayer(float amount)
        {
            if (!IsPlaying || Player.IsDead) return;
            Player.ApplyDamage(amount);
            Audio.Hurt();
            _hud.DamageFlash();
            _cameraShake = Mathf.Min(0.5f, _cameraShake + 0.28f);
        }

        public void OnPlayerDied()
        {
            _gameOverTimer = 1.4f;
            _hud.Banner("HAS CAÍDO");
        }

        public void UseMedkit()
        {
            if (!IsPlaying || Player.IsDead) return;
            if (Save.Medkits <= 0)
            {
                _hud.Banner("SIN BOTIQUINES");
                Audio.EmptyClick();
                return;
            }
            if (Player.Health >= Player.MaxHealth)
            {
                _hud.Banner("SALUD AL MÁXIMO");
                return;
            }
            Save.Medkits--;
            Save.Save();
            Player.Heal(55f);
            Audio.Reward();
            _hud.Banner("+55 DE SALUD");
        }

        // ------------------------------------------------------- lobby / tienda

        public int MissionProgress(MissionDef mission)
        {
            switch (mission.ProgressKey)
            {
                case "kills": return Save.TotalKills;
                case "wave": return Save.BestWave;
                case "matches": return Save.MatchesPlayed;
                default: return 0;
            }
        }

        public void ClaimMission(MissionDef mission)
        {
            if (Save.IsMissionClaimed(mission.Id)) return;
            if (MissionProgress(mission) < mission.Target) return;
            Save.Coins += mission.Reward;
            Save.ClaimMission(mission.Id);
            Audio.Reward();
            _lobby.Toast("Misión completada: +● " + mission.Reward);
            _lobby.Refresh();
        }

        public int ShopLevel(string itemId)
        {
            switch (itemId)
            {
                case "medkit": return Save.Medkits;
                case "magazine": return Save.MagazineLevel;
                case "vest": return Save.VestLevel;
                case "damage": return Save.DamageLevel;
                default: return 0;
            }
        }

        public void BuyItem(ShopItemDef item)
        {
            if (item.MaxLevel > 0 && ShopLevel(item.Id) >= item.MaxLevel) return;
            if (Save.Coins < item.Price)
            {
                _lobby.Toast("Monedas insuficientes");
                Audio.EmptyClick();
                return;
            }
            Save.Coins -= item.Price;
            switch (item.Id)
            {
                case "medkit": Save.Medkits++; break;
                case "magazine": Save.MagazineLevel++; break;
                case "vest": Save.VestLevel++; break;
                case "damage": Save.DamageLevel++; break;
            }
            Save.Save();
            Audio.Reward();
            _lobby.Toast("Comprado: " + item.Name);
            _lobby.Refresh();
        }

        public void AddFriend(string name)
        {
            name = (name ?? "").Trim();
            if (name.Length < 2)
            {
                _lobby.Toast("Escribe un nombre válido");
                return;
            }
            if (Save.Friends.Count >= 12)
            {
                _lobby.Toast("Lista de amigos llena (12)");
                return;
            }
            foreach (string existing in Save.Friends)
            {
                if (string.Equals(existing, name, System.StringComparison.OrdinalIgnoreCase))
                {
                    _lobby.Toast("Ese amigo ya está en tu lista");
                    return;
                }
            }
            Save.Friends.Add(name);
            Save.Save();
            Audio.Reward();
            _lobby.Toast("Amigo agregado: " + name);
            _lobby.Refresh();
        }

        public void RemoveFriend(string name)
        {
            Save.Friends.Remove(name);
            Save.Save();
            _lobby.Toast("Amigo eliminado: " + name);
            _lobby.Refresh();
        }

        public void SavePlayerName(string name)
        {
            name = (name ?? "").Trim();
            if (name.Length < 2)
            {
                _lobby.Toast("El nombre es demasiado corto");
                return;
            }
            Save.PlayerName = name;
            Save.Save();
            Audio.Reward();
            _lobby.Toast("Nombre guardado: " + name);
            _lobby.Refresh();
        }

        // ---------------------------------------------------------------- ciclo

        private void Update()
        {
            PointerOverUI = EventSystem.current != null &&
                            EventSystem.current.IsPointerOverGameObject();

            if (Input.GetKeyDown(KeyCode.Escape) || Input.GetKeyDown(KeyCode.P))
            {
                if (State == GameState.Playing) SetPaused(true);
                else if (State == GameState.Paused) SetPaused(false);
            }
            if (State == GameState.Lobby && Input.GetKeyDown(KeyCode.Return))
                StartMatch();
            if (IsPlaying && Input.GetKeyDown(KeyCode.H))
                UseMedkit();

            if (State == GameState.Playing)
                UpdateMatch();

            UpdateCamera();
        }

        private void UpdateMatch()
        {
            if (_gameOverTimer > 0f)
            {
                _gameOverTimer -= Time.deltaTime;
                if (_gameOverTimer <= 0f)
                {
                    State = GameState.GameOver;
                    CreditCoins();
                    Save.Save();
                    Audio.Reward();
                    _hud.ShowGameOver(
                        "Oleada alcanzada: " + Wave + "\n" +
                        "Zombis eliminados: " + KillsThisMatch + "\n" +
                        "Puntos: " + Score + "\n" +
                        "Monedas ganadas: ● " + CoinsEarned);
                    Debug.Log("[Dead Horizon] Fin de partida. Oleada " + Wave +
                              ", bajas " + KillsThisMatch + ", monedas " + CoinsEarned + ".");
                }
                return;
            }

            if (!_waveActive)
            {
                _intermissionTimer -= Time.deltaTime;
                if (_intermissionTimer <= 0f) StartWave(Wave + 1);
                return;
            }

            // Generación escalonada con límite de zombis vivos.
            if (_toSpawn > 0 && _zombies.Count < MaxAliveZombies)
            {
                _spawnTimer -= Time.deltaTime;
                if (_spawnTimer <= 0f)
                {
                    SpawnZombie();
                    _spawnTimer = Mathf.Max(0.45f, 1.55f - Wave * 0.09f);
                }
            }

            // Oleada superada.
            if (_toSpawn <= 0 && _zombies.Count == 0)
            {
                _waveActive = false;
                int bonus = 40 + Wave * 10;
                if (HardDifficulty) bonus = Mathf.RoundToInt(bonus * 1.5f);
                CoinsEarned += bonus;
                Score += 200 * Wave;
                Player.Heal(18f);
                if (Player.AmmoInMagazine < Player.MagazineSize) Player.StartReload();
                Save.Save();
                Audio.Reward();
                _hud.Banner("OLEADA " + Wave + " SUPERADA  +● " + bonus);
                _intermissionTimer = 3.5f;
            }
        }

        private void UpdateCamera()
        {
            if (_camera == null) return;
            Vector3 targetPosition;
            Vector3 lookAt;
            if (State == GameState.Lobby)
            {
                targetPosition = new Vector3(0f, 4.4f, -12f);
                lookAt = new Vector3(0f, 1.6f, 0f);
            }
            else
            {
                Vector3 playerPos = Player.transform.position;
                targetPosition = playerPos + new Vector3(0f, 26f, -14.5f);
                lookAt = playerPos + new Vector3(0f, 0f, 2.6f);
            }

            float blend = 1f - Mathf.Exp(-5f * Time.unscaledDeltaTime);
            _camera.transform.position = Vector3.Lerp(
                _camera.transform.position, targetPosition, blend);

            if (_cameraShake > 0.001f)
            {
                _cameraShake = Mathf.Max(0f, _cameraShake - Time.unscaledDeltaTime * 1.6f);
                _camera.transform.position += new Vector3(
                    Random.Range(-1f, 1f), Random.Range(-1f, 1f), 0f) * _cameraShake * 0.35f;
            }
            _camera.transform.LookAt(lookAt);
        }
    }
}
