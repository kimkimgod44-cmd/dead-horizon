using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.UI;

namespace DeadHorizonGame
{
    /// <summary>Botón que avisa mientras se mantiene pulsado (disparo táctil).</summary>
    public class HoldButton : MonoBehaviour, IPointerDownHandler, IPointerUpHandler, IPointerExitHandler
    {
        public bool Held { get; private set; }
        public void OnPointerDown(PointerEventData eventData) { Held = true; }
        public void OnPointerUp(PointerEventData eventData) { Held = false; }
        public void OnPointerExit(PointerEventData eventData) { Held = false; }
        private void OnDisable() { Held = false; }
    }

    /// <summary>
    /// HUD de partida: salud, oleada, zombis restantes, munición, puntos,
    /// mira, joystick táctil, botón de disparo, pausa y fin de partida.
    /// </summary>
    public class MatchHUD : MonoBehaviour
    {
        private GameManager _manager;
        private Canvas _canvas;
        private GameObject _root;
        private Image _healthBar;
        private Text _healthLabel;
        private Text _waveLabel;
        private Text _remainingLabel;
        private Text _scoreLabel;
        private Text _ammoLabel;
        private Text _medkitLabel;
        private Text _bannerLabel;
        private float _bannerTimer;
        private Image _damageFlash;
        private float _damageFlashAlpha;
        private RectTransform _crosshair;
        private Text _hitmarker;
        private float _hitmarkerTimer;

        private RectTransform _joystickBase;
        private RectTransform _joystickKnob;
        private int _joystickTouchId = -1;
        private HoldButton _fireButton;

        private GameObject _pausePanel;
        private GameObject _gameOverPanel;
        private Text _gameOverStats;

        private string _lastHealth = "", _lastWave = "", _lastRemaining = "",
            _lastScore = "", _lastAmmo = "", _lastMedkits = "";

        private static readonly Vector2 TopLeft = new Vector2(0f, 1f);
        private static readonly Vector2 TopRight = new Vector2(1f, 1f);
        private static readonly Vector2 TopCenter = new Vector2(0.5f, 1f);
        private static readonly Vector2 BottomLeft = new Vector2(0f, 0f);
        private static readonly Vector2 BottomRight = new Vector2(1f, 0f);
        private static readonly Vector2 Center = new Vector2(0.5f, 0.5f);

        public void Init(GameManager manager, Canvas canvas)
        {
            _manager = manager;
            _canvas = canvas;
            _root = new GameObject("MatchHUD", typeof(RectTransform));
            _root.transform.SetParent(canvas.transform, false);
            var rootRect = _root.GetComponent<RectTransform>();
            rootRect.anchorMin = Vector2.zero;
            rootRect.anchorMax = Vector2.one;
            rootRect.offsetMin = Vector2.zero;
            rootRect.offsetMax = Vector2.zero;
            Transform root = _root.transform;

            // Destello de daño a pantalla completa (no bloquea toques).
            _damageFlash = UIFactory.Panel(root, "DestelloDano", Vector2.zero, Vector2.one,
                Vector2.zero, Vector2.zero, new Color(0.75f, 0.08f, 0.05f, 0f));
            _damageFlash.raycastTarget = false;

            BuildTopHud(root);
            BuildBottomHud(root);
            BuildCrosshair(root);
            BuildTouchControls(root);
            BuildPausePanel(root);
            BuildGameOverPanel(root);

            _bannerLabel = UIFactory.Label(root, "Anuncio", "", 54, Center,
                new Vector2(0f, 150f), new Vector2(900f, 80f), TextAnchor.MiddleCenter,
                UIFactory.TextMain, true);
            _bannerLabel.gameObject.SetActive(false);

            _root.SetActive(false);
        }

        private void BuildTopHud(Transform root)
        {
            // Salud arriba a la izquierda.
            var healthPanel = UIFactory.PanelBox(root, "SaludPanel", TopLeft,
                new Vector2(196f, -52f), new Vector2(360f, 76f),
                new Color(0.04f, 0.06f, 0.05f, 0.66f));
            UIFactory.Label(healthPanel.transform, "Nombre", "SALUD", 16, TopLeft,
                new Vector2(58f, -20f), new Vector2(100f, 26f), TextAnchor.MiddleLeft,
                UIFactory.TextDim, true);
            _healthLabel = UIFactory.Label(healthPanel.transform, "Valor", "100", 22, TopRight,
                new Vector2(-52f, -20f), new Vector2(90f, 28f), TextAnchor.MiddleRight,
                UIFactory.TextMain, true);
            _healthBar = UIFactory.Bar(healthPanel.transform, "BarraSalud", Center,
                new Vector2(0f, -18f), new Vector2(322f, 20f), UIFactory.Green);

            // Oleada arriba en el centro.
            var wavePanel = UIFactory.PanelBox(root, "OleadaPanel", TopCenter,
                new Vector2(0f, -52f), new Vector2(340f, 76f),
                new Color(0.04f, 0.06f, 0.05f, 0.66f));
            _waveLabel = UIFactory.Label(wavePanel.transform, "Oleada", "OLEADA 1", 30, Center,
                new Vector2(0f, 14f), new Vector2(330f, 38f), TextAnchor.MiddleCenter,
                UIFactory.TextMain, true);
            _remainingLabel = UIFactory.Label(wavePanel.transform, "Restantes", "Zombis: 0", 18,
                Center, new Vector2(0f, -20f), new Vector2(330f, 26f),
                TextAnchor.MiddleCenter, UIFactory.Accent, true);

            // Puntos y pausa arriba a la derecha.
            _scoreLabel = UIFactory.Label(root, "Puntos", "0", 28, TopRight,
                new Vector2(-150f, -40f), new Vector2(240f, 38f), TextAnchor.MiddleRight,
                UIFactory.Gold, true);
            UIFactory.Button(root, "Pausa", "II", 24, TopRight, new Vector2(-44f, -44f),
                new Vector2(60f, 60f), UIFactory.PanelMid, () =>
                {
                    _manager.Audio.Click();
                    _manager.SetPaused(true);
                });
        }

        private void BuildBottomHud(Transform root)
        {
            // Munición abajo a la derecha, sobre el botón de disparo.
            _ammoLabel = UIFactory.Label(root, "Municion", "30 / ∞", 44, BottomRight,
                new Vector2(-150f, 252f), new Vector2(260f, 56f), TextAnchor.MiddleRight,
                UIFactory.TextMain, true);
            UIFactory.Button(root, "Recargar", "RECARGAR", 18, BottomRight,
                new Vector2(-276f, 118f), new Vector2(140f, 56f), UIFactory.PanelMid, () =>
                {
                    _manager.Player.StartReload();
                });
            _medkitLabel = null;
            var medkitButton = UIFactory.Button(root, "Botiquin", "BOTIQUÍN (H)", 18, BottomRight,
                new Vector2(-276f, 188f), new Vector2(140f, 56f),
                new Color(0.14f, 0.34f, 0.2f, 0.95f), () => _manager.UseMedkit());
            _medkitLabel = medkitButton.GetComponentInChildren<Text>();
        }

        private void BuildCrosshair(Transform root)
        {
            var go = new GameObject("Mira", typeof(RectTransform));
            go.transform.SetParent(root, false);
            _crosshair = go.GetComponent<RectTransform>();
            _crosshair.anchorMin = Center;
            _crosshair.anchorMax = Center;
            _crosshair.sizeDelta = new Vector2(44f, 44f);
            Color color = new Color(1f, 1f, 1f, 0.9f);
            UIFactory.PanelBox(_crosshair, "Arriba", Center, new Vector2(0f, 14f),
                new Vector2(3f, 12f), color).raycastTarget = false;
            UIFactory.PanelBox(_crosshair, "Abajo", Center, new Vector2(0f, -14f),
                new Vector2(3f, 12f), color).raycastTarget = false;
            UIFactory.PanelBox(_crosshair, "Izquierda", Center, new Vector2(-14f, 0f),
                new Vector2(12f, 3f), color).raycastTarget = false;
            UIFactory.PanelBox(_crosshair, "Derecha", Center, new Vector2(14f, 0f),
                new Vector2(12f, 3f), color).raycastTarget = false;
            UIFactory.PanelBox(_crosshair, "Punto", Center, Vector2.zero,
                new Vector2(4f, 4f), UIFactory.Accent).raycastTarget = false;
            _hitmarker = UIFactory.Label(_crosshair, "Impacto", "×", 34, Center, Vector2.zero,
                new Vector2(44f, 44f), TextAnchor.MiddleCenter, Color.white, true);
            _hitmarker.gameObject.SetActive(false);
        }

        private void BuildTouchControls(Transform root)
        {
            // Joystick fijo abajo a la izquierda.
            var baseImage = UIFactory.PanelBox(root, "JoystickBase", BottomLeft,
                new Vector2(128f, 128f), new Vector2(168f, 168f),
                new Color(1f, 1f, 1f, 0.10f));
            baseImage.raycastTarget = false;
            _joystickBase = baseImage.rectTransform;
            var knobImage = UIFactory.PanelBox(_joystickBase, "JoystickBoton", Center,
                Vector2.zero, new Vector2(74f, 74f), new Color(1f, 1f, 1f, 0.28f));
            knobImage.raycastTarget = false;
            _joystickKnob = knobImage.rectTransform;

            // Botón grande de disparo abajo a la derecha.
            var fireImage = UIFactory.PanelBox(root, "BotonDisparo", BottomRight,
                new Vector2(-118f, 118f), new Vector2(168f, 168f),
                new Color(0.82f, 0.22f, 0.18f, 0.55f));
            _fireButton = fireImage.gameObject.AddComponent<HoldButton>();
            UIFactory.Label(fireImage.transform, "Texto", "DISPARAR", 24, Center, Vector2.zero,
                new Vector2(168f, 60f), TextAnchor.MiddleCenter, UIFactory.TextMain, true);
        }

        private GameObject BuildModal(Transform root, string name, string title)
        {
            var modal = new GameObject(name, typeof(RectTransform));
            modal.transform.SetParent(root, false);
            var rect = modal.GetComponent<RectTransform>();
            rect.anchorMin = Vector2.zero;
            rect.anchorMax = Vector2.one;
            rect.offsetMin = Vector2.zero;
            rect.offsetMax = Vector2.zero;
            UIFactory.Panel(modal.transform, "Fondo", Vector2.zero, Vector2.one,
                Vector2.zero, Vector2.zero, new Color(0f, 0f, 0f, 0.62f));
            var card = UIFactory.PanelBox(modal.transform, "Tarjeta", Center, Vector2.zero,
                new Vector2(560f, 470f), UIFactory.PanelDark);
            UIFactory.Label(card.transform, "Titulo", title, 40, TopCenter,
                new Vector2(0f, -56f), new Vector2(520f, 54f), TextAnchor.MiddleCenter,
                UIFactory.TextMain, true);
            modal.SetActive(false);
            return modal;
        }

        private void BuildPausePanel(Transform root)
        {
            _pausePanel = BuildModal(root, "PanelPausa", "PAUSA");
            Transform card = _pausePanel.transform.Find("Tarjeta");
            UIFactory.Button(card, "Continuar", "CONTINUAR", 26, Center, new Vector2(0f, 78f),
                new Vector2(360f, 68f), UIFactory.Accent, () =>
                {
                    _manager.Audio.Click();
                    _manager.SetPaused(false);
                }, new Color(0.12f, 0.07f, 0.02f));
            UIFactory.Button(card, "Reiniciar", "REINICIAR PARTIDA", 24, Center,
                new Vector2(0f, -6f), new Vector2(360f, 62f), UIFactory.PanelMid, () =>
                {
                    _manager.Audio.Click();
                    _manager.StartMatch();
                });
            UIFactory.Button(card, "Salir", "SALIR AL LOBBY", 24, Center, new Vector2(0f, -86f),
                new Vector2(360f, 62f), UIFactory.PanelMid, () =>
                {
                    _manager.Audio.Click();
                    _manager.ExitToLobby();
                });
        }

        private void BuildGameOverPanel(Transform root)
        {
            _gameOverPanel = BuildModal(root, "PanelFin", "HAS CAÍDO");
            Transform card = _gameOverPanel.transform.Find("Tarjeta");
            _gameOverStats = UIFactory.Label(card, "Estadisticas", "", 24, Center,
                new Vector2(0f, 62f), new Vector2(500f, 170f), TextAnchor.MiddleCenter,
                UIFactory.TextMain);
            UIFactory.Button(card, "Reintentar", "REINTENTAR", 26, Center, new Vector2(0f, -72f),
                new Vector2(360f, 68f), UIFactory.Accent, () =>
                {
                    _manager.Audio.Click();
                    _manager.StartMatch();
                }, new Color(0.12f, 0.07f, 0.02f));
            UIFactory.Button(card, "Lobby", "VOLVER AL LOBBY", 24, Center, new Vector2(0f, -154f),
                new Vector2(360f, 62f), UIFactory.PanelMid, () =>
                {
                    _manager.Audio.Click();
                    _manager.ExitToLobby();
                });
        }

        public void Show(bool visible)
        {
            _root.SetActive(visible);
            if (!visible)
            {
                _pausePanel.SetActive(false);
                _gameOverPanel.SetActive(false);
                _manager.Player.TouchMove = Vector2.zero;
                _manager.Player.TouchFireHeld = false;
            }
        }

        public void ShowPause(bool visible) { _pausePanel.SetActive(visible); }

        public void ShowGameOver(string stats)
        {
            _gameOverStats.text = stats;
            _gameOverPanel.SetActive(true);
        }

        public void Banner(string text)
        {
            _bannerLabel.text = text;
            _bannerLabel.gameObject.SetActive(true);
            _bannerTimer = 2.2f;
        }

        public void DamageFlash()
        {
            _damageFlashAlpha = 0.42f;
        }

        public void Hitmarker(bool headshot)
        {
            _hitmarker.color = headshot ? UIFactory.Red : Color.white;
            _hitmarker.gameObject.SetActive(true);
            _hitmarkerTimer = 0.14f;
        }

        private void Update()
        {
            if (_manager == null || !_root.activeSelf) return;

            // Temporizadores con tiempo real (funcionan también en pausa).
            if (_bannerTimer > 0f)
            {
                _bannerTimer -= Time.unscaledDeltaTime;
                if (_bannerTimer <= 0f) _bannerLabel.gameObject.SetActive(false);
            }
            if (_hitmarkerTimer > 0f)
            {
                _hitmarkerTimer -= Time.unscaledDeltaTime;
                if (_hitmarkerTimer <= 0f) _hitmarker.gameObject.SetActive(false);
            }
            if (_damageFlashAlpha > 0f)
            {
                _damageFlashAlpha = Mathf.Max(0f, _damageFlashAlpha - Time.unscaledDeltaTime * 1.4f);
                _damageFlash.color = new Color(0.75f, 0.08f, 0.05f, _damageFlashAlpha);
            }

            RefreshLabels();
            UpdateCrosshair();
            UpdateTouchControls();
        }

        private void RefreshLabels()
        {
            PlayerController player = _manager.Player;
            float healthFraction = player.MaxHealth > 0f ? player.Health / player.MaxHealth : 0f;
            UIFactory.SetBar(_healthBar, healthFraction);
            _healthBar.color = healthFraction > 0.45f ? UIFactory.Green
                : healthFraction > 0.22f ? UIFactory.Accent : UIFactory.Red;
            SetText(_healthLabel, ref _lastHealth,
                Mathf.CeilToInt(player.Health) + " / " + Mathf.CeilToInt(player.MaxHealth));
            SetText(_waveLabel, ref _lastWave, "OLEADA " + Mathf.Max(1, _manager.Wave));
            SetText(_remainingLabel, ref _lastRemaining,
                "Zombis restantes: " + _manager.ZombiesRemaining);
            SetText(_scoreLabel, ref _lastScore,
                _manager.Score + "  ·  ● " + _manager.CoinsEarned);
            SetText(_ammoLabel, ref _lastAmmo, player.IsReloading
                ? "RECARGANDO…"
                : player.AmmoInMagazine + " / ∞");
            SetText(_medkitLabel, ref _lastMedkits, "BOTIQUÍN ×" + _manager.Save.Medkits);
        }

        private void SetText(Text label, ref string cache, string value)
        {
            if (cache == value) return;
            cache = value;
            label.text = value;
        }

        private void UpdateCrosshair()
        {
            bool showMouse = Input.mousePresent && Input.touchCount == 0;
            _crosshair.gameObject.SetActive(showMouse && _manager.IsPlaying);
            if (!showMouse) return;
            float scale = _canvas.scaleFactor > 0f ? _canvas.scaleFactor : 1f;
            Vector3 mouse = Input.mousePosition;
            _crosshair.anchoredPosition = new Vector2(
                (mouse.x - Screen.width / 2f) / scale,
                (mouse.y - Screen.height / 2f) / scale);
        }

        private void UpdateTouchControls()
        {
            _manager.Player.TouchFireHeld = _fireButton.Held && _manager.IsPlaying;

            if (!_manager.IsPlaying)
            {
                _manager.Player.TouchMove = Vector2.zero;
                _joystickTouchId = -1;
                _joystickKnob.anchoredPosition = Vector2.zero;
                return;
            }

            // Joystick: el toque que empieza en la mitad izquierda inferior.
            Vector2 baseScreen = RectTransformUtility.WorldToScreenPoint(null, _joystickBase.position);
            float scale = _canvas.scaleFactor > 0f ? _canvas.scaleFactor : 1f;
            bool found = false;
            for (int i = 0; i < Input.touchCount; i++)
            {
                Touch touch = Input.GetTouch(i);
                if (_joystickTouchId == -1 &&
                    (touch.phase == TouchPhase.Began) &&
                    touch.position.x < Screen.width * 0.45f &&
                    touch.position.y < Screen.height * 0.62f)
                {
                    _joystickTouchId = touch.fingerId;
                }
                if (touch.fingerId != _joystickTouchId) continue;
                found = true;
                if (touch.phase == TouchPhase.Ended || touch.phase == TouchPhase.Canceled)
                {
                    _joystickTouchId = -1;
                    _manager.Player.TouchMove = Vector2.zero;
                    _joystickKnob.anchoredPosition = Vector2.zero;
                }
                else
                {
                    Vector2 delta = (touch.position - baseScreen) / scale;
                    Vector2 clamped = Vector2.ClampMagnitude(delta, 62f);
                    _joystickKnob.anchoredPosition = clamped;
                    Vector2 move = clamped / 62f;
                    if (move.magnitude < 0.14f) move = Vector2.zero;
                    _manager.Player.TouchMove = move;
                }
            }
            if (!found && _joystickTouchId != -1)
            {
                _joystickTouchId = -1;
                _manager.Player.TouchMove = Vector2.zero;
                _joystickKnob.anchoredPosition = Vector2.zero;
            }
        }
    }
}
