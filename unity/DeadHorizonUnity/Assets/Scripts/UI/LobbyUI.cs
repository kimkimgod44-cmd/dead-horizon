using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UI;

namespace DeadHorizonGame
{
    /// <summary>
    /// Lobby principal: barra superior con perfil y monedas, raíl izquierdo
    /// (misiones / tienda / amigos / perfil), tarjeta de modo a la derecha con
    /// el botón INICIAR y paneles modales. Organización tipo shooter móvil,
    /// con identidad y textos propios de Dead Horizon.
    /// </summary>
    public class LobbyUI : MonoBehaviour
    {
        private GameManager _manager;
        private GameObject _root;
        private Text _nameLabel;
        private Text _rankLabel;
        private Text _avatarLabel;
        private Text _levelLabel;
        private Image _levelBar;
        private Text _coinsLabel;
        private Text _medkitsLabel;
        private Text _toastLabel;
        private float _toastTimer;
        private Button _normalButton;
        private Button _hardButton;
        private Text _bestWaveLabel;

        private GameObject _panelRoot;
        private Text _panelTitle;
        private RectTransform _panelContent;
        private string _openPanel = "";

        // Filas reutilizables de los paneles.
        private class Row
        {
            public GameObject Root;
            public Text Title;
            public Text Detail;
            public Button Action;
            public Text ActionLabel;
        }
        private readonly List<Row> _rows = new List<Row>();
        private InputField _friendInput;
        private InputField _nameInput;
        private Text _profileStats;
        private Text _panelHint;

        private static readonly Vector2 TopLeft = new Vector2(0f, 1f);
        private static readonly Vector2 TopRight = new Vector2(1f, 1f);
        private static readonly Vector2 TopCenter = new Vector2(0.5f, 1f);
        private static readonly Vector2 BottomLeft = new Vector2(0f, 0f);
        private static readonly Vector2 BottomRight = new Vector2(1f, 0f);
        private static readonly Vector2 Center = new Vector2(0.5f, 0.5f);

        public void Init(GameManager manager, Canvas canvas)
        {
            _manager = manager;
            _root = new GameObject("LobbyUI", typeof(RectTransform));
            _root.transform.SetParent(canvas.transform, false);
            var rootRect = _root.GetComponent<RectTransform>();
            rootRect.anchorMin = Vector2.zero;
            rootRect.anchorMax = Vector2.one;
            rootRect.offsetMin = Vector2.zero;
            rootRect.offsetMax = Vector2.zero;
            Transform root = _root.transform;

            BuildTopBar(root);
            BuildLeftRail(root);
            BuildModeCard(root);
            BuildPanel(root);

            UIFactory.Label(root, "Controles",
                "WASD moverse · Ratón apuntar · Clic disparar · R recargar · H botiquín",
                16, BottomLeft, new Vector2(330f, 26f), new Vector2(640f, 30f),
                TextAnchor.MiddleLeft, UIFactory.TextDim);
            UIFactory.Label(root, "Version", "Dead Horizon Unity v0.1 · Ciudad abandonada",
                15, BottomRight, new Vector2(-190f, 24f), new Vector2(370f, 28f),
                TextAnchor.MiddleRight, UIFactory.TextDim);

            _toastLabel = UIFactory.Label(root, "Aviso", "", 24, Center,
                new Vector2(0f, -250f), new Vector2(800f, 44f),
                TextAnchor.MiddleCenter, UIFactory.Gold, true);
            _toastLabel.gameObject.SetActive(false);
            Refresh();
        }

        private void BuildTopBar(Transform root)
        {
            // Fondo superior semitransparente.
            UIFactory.Panel(root, "BarraSuperior", new Vector2(0f, 1f), new Vector2(1f, 1f),
                new Vector2(0f, -92f), Vector2.zero, new Color(0.04f, 0.06f, 0.05f, 0.72f));

            // Perfil: avatar, nombre, rango y nivel.
            var avatar = UIFactory.PanelBox(root, "Avatar", TopLeft, new Vector2(52f, -46f),
                new Vector2(68f, 68f), new Color(0.16f, 0.28f, 0.2f, 1f));
            _avatarLabel = UIFactory.Label(avatar.transform, "Inicial", "S", 36, Center,
                Vector2.zero, new Vector2(68f, 68f), TextAnchor.MiddleCenter, UIFactory.Gold, true);
            _nameLabel = UIFactory.Label(root, "Nombre", "Superviviente", 25, TopLeft,
                new Vector2(215f, -32f), new Vector2(250f, 34f), TextAnchor.MiddleLeft,
                UIFactory.TextMain, true);
            _rankLabel = UIFactory.Label(root, "Rango", "Novato", 17, TopLeft,
                new Vector2(215f, -58f), new Vector2(250f, 26f), TextAnchor.MiddleLeft,
                UIFactory.TextDim);
            _levelLabel = UIFactory.Label(root, "Nivel", "Nv. 1", 18, TopLeft,
                new Vector2(372f, -58f), new Vector2(64f, 26f), TextAnchor.MiddleLeft,
                UIFactory.Gold, true);
            _levelBar = UIFactory.Bar(root, "BarraNivel", TopLeft, new Vector2(215f, -80f),
                new Vector2(190f, 10f), UIFactory.Gold);

            // Título central.
            UIFactory.Label(root, "Titulo", "DEAD HORIZON", 38, TopCenter,
                new Vector2(0f, -40f), new Vector2(460f, 48f), TextAnchor.MiddleCenter,
                UIFactory.TextMain, true);
            UIFactory.Label(root, "Subtitulo", "APOCALIPSIS ZOMBIE", 16, TopCenter,
                new Vector2(0f, -74f), new Vector2(460f, 24f), TextAnchor.MiddleCenter,
                UIFactory.Accent, true);

            // Monedas y botiquines.
            var coinsPill = UIFactory.PanelBox(root, "Monedas", TopRight, new Vector2(-150f, -40f),
                new Vector2(210f, 46f), new Color(0f, 0f, 0f, 0.6f));
            UIFactory.Label(coinsPill.transform, "Simbolo", "●", 26, Center,
                new Vector2(-78f, 0f), new Vector2(36f, 40f), TextAnchor.MiddleCenter,
                UIFactory.Gold, true);
            _coinsLabel = UIFactory.Label(coinsPill.transform, "Cantidad", "0", 26, Center,
                new Vector2(18f, 0f), new Vector2(150f, 40f), TextAnchor.MiddleCenter,
                UIFactory.TextMain, true);
            var medkitPill = UIFactory.PanelBox(root, "Botiquines", TopRight, new Vector2(-150f, -78f),
                new Vector2(210f, 30f), new Color(0f, 0f, 0f, 0.45f));
            _medkitsLabel = UIFactory.Label(medkitPill.transform, "Cantidad", "Botiquines: 0", 17,
                Center, Vector2.zero, new Vector2(210f, 30f), TextAnchor.MiddleCenter,
                UIFactory.TextDim, true);
        }

        private void BuildLeftRail(Transform root)
        {
            string[] labels = { "★  MISIONES", "◎  TIENDA", "▲  AMIGOS", "●  PERFIL" };
            string[] panels = { "misiones", "tienda", "amigos", "perfil" };
            for (int i = 0; i < labels.Length; i++)
            {
                string panel = panels[i];
                UIFactory.Button(root, "Boton" + panel, labels[i], 21,
                    new Vector2(0f, 0.5f), new Vector2(112f, 150f - i * 86f),
                    new Vector2(196f, 68f), UIFactory.PanelMid, () =>
                    {
                        _manager.Audio.Click();
                        OpenPanel(panel);
                    });
            }
        }

        private void BuildModeCard(Transform root)
        {
            var card = UIFactory.PanelBox(root, "TarjetaModo", new Vector2(1f, 0.5f),
                new Vector2(-196f, 30f), new Vector2(348f, 400f), UIFactory.PanelDark);
            Transform c = card.transform;
            UIFactory.Label(c, "ModoTitulo", "MODO DE JUEGO", 17, TopCenter,
                new Vector2(0f, -34f), new Vector2(320f, 28f), TextAnchor.MiddleCenter,
                UIFactory.TextDim, true);
            UIFactory.Label(c, "ModoNombre", "ARENA ZOMBIE", 36, TopCenter,
                new Vector2(0f, -76f), new Vector2(330f, 46f), TextAnchor.MiddleCenter,
                UIFactory.TextMain, true);
            UIFactory.Label(c, "Mapa", "Ciudad abandonada · Oleadas", 19, TopCenter,
                new Vector2(0f, -116f), new Vector2(330f, 30f), TextAnchor.MiddleCenter,
                UIFactory.Accent, true);
            UIFactory.Label(c, "Descripcion",
                "Sobrevive a las hordas, gana monedas y mejora tu equipo entre partidas.",
                17, TopCenter, new Vector2(0f, -158f), new Vector2(310f, 54f),
                TextAnchor.MiddleCenter, UIFactory.TextDim);
            _bestWaveLabel = UIFactory.Label(c, "Record", "Récord: oleada 0", 18, TopCenter,
                new Vector2(0f, -196f), new Vector2(320f, 28f), TextAnchor.MiddleCenter,
                UIFactory.Gold, true);

            _normalButton = UIFactory.Button(c, "DificultadNormal", "NORMAL", 19, Center,
                new Vector2(-82f, -28f), new Vector2(150f, 48f), UIFactory.PanelMid, () =>
                {
                    _manager.Audio.Click();
                    _manager.SetHardDifficulty(false);
                    Refresh();
                });
            _hardButton = UIFactory.Button(c, "DificultadDificil", "DIFÍCIL", 19, Center,
                new Vector2(82f, -28f), new Vector2(150f, 48f), UIFactory.PanelMid, () =>
                {
                    _manager.Audio.Click();
                    _manager.SetHardDifficulty(true);
                    Refresh();
                });
            UIFactory.Label(c, "DificultadNota", "Difícil: zombis más fuertes, +50% monedas",
                14, Center, new Vector2(0f, -62f), new Vector2(330f, 24f),
                TextAnchor.MiddleCenter, UIFactory.TextDim);

            UIFactory.Button(c, "Iniciar", "INICIAR", 34, Center,
                new Vector2(0f, -128f), new Vector2(300f, 76f), UIFactory.Accent, () =>
                {
                    _manager.Audio.Click();
                    _manager.StartMatch();
                }, new Color(0.12f, 0.07f, 0.02f));
        }

        private void BuildPanel(Transform root)
        {
            _panelRoot = new GameObject("PanelModal", typeof(RectTransform));
            _panelRoot.transform.SetParent(root, false);
            var rect = _panelRoot.GetComponent<RectTransform>();
            rect.anchorMin = Vector2.zero;
            rect.anchorMax = Vector2.one;
            rect.offsetMin = Vector2.zero;
            rect.offsetMax = Vector2.zero;

            // Fondo oscuro que cierra al tocar fuera.
            var dim = UIFactory.Panel(_panelRoot.transform, "Fondo", Vector2.zero, Vector2.one,
                Vector2.zero, Vector2.zero, new Color(0f, 0f, 0f, 0.62f));
            var dimButton = dim.gameObject.AddComponent<Button>();
            dimButton.targetGraphic = dim;
            dimButton.onClick.AddListener(ClosePanel);

            var card = UIFactory.PanelBox(_panelRoot.transform, "Tarjeta", Center, Vector2.zero,
                new Vector2(760f, 540f), UIFactory.PanelDark);
            _panelTitle = UIFactory.Label(card.transform, "TituloPanel", "PANEL", 32, TopCenter,
                new Vector2(0f, -42f), new Vector2(560f, 44f), TextAnchor.MiddleCenter,
                UIFactory.TextMain, true);
            UIFactory.Button(card.transform, "Cerrar", "×", 30, TopRight,
                new Vector2(-36f, -40f), new Vector2(52f, 52f), UIFactory.Red, ClosePanel);
            _panelHint = UIFactory.Label(card.transform, "Nota", "", 16, TopCenter,
                new Vector2(0f, -78f), new Vector2(700f, 26f), TextAnchor.MiddleCenter,
                UIFactory.TextDim);

            var content = new GameObject("Contenido", typeof(RectTransform));
            content.transform.SetParent(card.transform, false);
            _panelContent = content.GetComponent<RectTransform>();
            _panelContent.anchorMin = Vector2.zero;
            _panelContent.anchorMax = Vector2.one;
            _panelContent.offsetMin = Vector2.zero;
            _panelContent.offsetMax = Vector2.zero;

            // 8 filas reutilizables.
            for (int i = 0; i < 8; i++)
            {
                var rowPanel = UIFactory.PanelBox(_panelContent, "Fila" + i, TopCenter,
                    new Vector2(0f, -138f - i * 52f), new Vector2(700f, 46f),
                    new Color(1f, 1f, 1f, 0.06f));
                var row = new Row { Root = rowPanel.gameObject };
                row.Title = UIFactory.Label(rowPanel.transform, "Titulo", "", 20, Center,
                    new Vector2(-205f, 0f), new Vector2(280f, 42f), TextAnchor.MiddleLeft,
                    UIFactory.TextMain, true);
                row.Detail = UIFactory.Label(rowPanel.transform, "Detalle", "", 17, Center,
                    new Vector2(45f, 0f), new Vector2(220f, 42f), TextAnchor.MiddleCenter,
                    UIFactory.TextDim);
                row.Action = UIFactory.Button(rowPanel.transform, "Accion", "", 18, Center,
                    new Vector2(262f, 0f), new Vector2(150f, 40f), UIFactory.Accent, null,
                    new Color(0.12f, 0.07f, 0.02f));
                row.ActionLabel = row.Action.GetComponentInChildren<Text>();
                _rows.Add(row);
            }

            // Controles extra (amigos / perfil), visibles según el panel.
            _friendInput = UIFactory.Input(_panelContent, "NombreAmigo", "Nombre del amigo",
                Center, new Vector2(-110f, -230f), new Vector2(420f, 48f));
            _nameInput = UIFactory.Input(_panelContent, "NombreJugador", "Tu nombre",
                Center, new Vector2(-110f, -230f), new Vector2(420f, 48f));
            _profileStats = UIFactory.Label(_panelContent, "Estadisticas", "", 20, TopCenter,
                new Vector2(0f, -190f), new Vector2(680f, 180f), TextAnchor.UpperCenter,
                UIFactory.TextMain);

            _panelRoot.SetActive(false);
        }

        public void Show(bool visible)
        {
            if (_root != null) _root.SetActive(visible);
            if (visible) Refresh();
        }

        public void Toast(string message)
        {
            _toastLabel.text = message;
            _toastLabel.gameObject.SetActive(true);
            _toastTimer = 2.6f;
        }

        private void Update()
        {
            if (_toastTimer > 0f)
            {
                _toastTimer -= Time.unscaledDeltaTime;
                if (_toastTimer <= 0f) _toastLabel.gameObject.SetActive(false);
            }
        }

        public void Refresh()
        {
            if (_manager == null) return;
            SaveData save = _manager.Save;
            _nameLabel.text = save.PlayerName;
            _rankLabel.text = save.Rank;
            _avatarLabel.text = string.IsNullOrEmpty(save.PlayerName)
                ? "S" : save.PlayerName.Substring(0, 1).ToUpperInvariant();
            _levelLabel.text = "Nv. " + save.Level;
            UIFactory.SetBar(_levelBar, save.KillsIntoLevel / 25f);
            _coinsLabel.text = save.Coins.ToString();
            _medkitsLabel.text = "Botiquines: " + save.Medkits;
            _bestWaveLabel.text = save.BestWave > 0
                ? "Récord: oleada " + save.BestWave
                : "Sin récord todavía. ¡A sobrevivir!";

            SetDifficultyButton(_normalButton, !_manager.HardDifficulty);
            SetDifficultyButton(_hardButton, _manager.HardDifficulty);

            if (_panelRoot.activeSelf) RefreshPanel();
        }

        private void SetDifficultyButton(Button button, bool selected)
        {
            var image = button.GetComponent<Image>();
            image.color = selected ? UIFactory.Accent : UIFactory.PanelMid;
            var label = button.GetComponentInChildren<Text>();
            label.color = selected ? new Color(0.12f, 0.07f, 0.02f) : UIFactory.TextMain;
        }

        private void OpenPanel(string panel)
        {
            _openPanel = panel;
            _panelRoot.SetActive(true);
            RefreshPanel();
        }

        private void ClosePanel()
        {
            _manager.Audio.Click();
            _openPanel = "";
            _panelRoot.SetActive(false);
        }

        private void HideAllRows()
        {
            foreach (Row row in _rows) row.Root.SetActive(false);
            _friendInput.gameObject.SetActive(false);
            _nameInput.gameObject.SetActive(false);
            _profileStats.gameObject.SetActive(false);
        }

        private void SetRow(int index, string title, string detail, string action,
            bool actionEnabled, System.Action onAction)
        {
            Row row = _rows[index];
            row.Root.SetActive(true);
            row.Title.text = title;
            row.Detail.text = detail;
            row.ActionLabel.text = action;
            row.Action.interactable = actionEnabled;
            row.Action.onClick.RemoveAllListeners();
            if (onAction != null)
                row.Action.onClick.AddListener(() => { _manager.Audio.Click(); onAction(); });
        }

        private void RefreshPanel()
        {
            HideAllRows();
            SaveData save = _manager.Save;

            if (_openPanel == "misiones")
            {
                _panelTitle.text = "★  MISIONES";
                _panelHint.text = "Completa objetivos y reclama monedas.";
                List<MissionDef> missions = _manager.Missions;
                for (int i = 0; i < missions.Count && i < _rows.Count; i++)
                {
                    MissionDef mission = missions[i];
                    int progress = Mathf.Min(_manager.MissionProgress(mission), mission.Target);
                    bool claimed = save.IsMissionClaimed(mission.Id);
                    bool ready = progress >= mission.Target && !claimed;
                    string action = claimed ? "HECHA" : "● " + mission.Reward;
                    MissionDef captured = mission;
                    SetRow(i, mission.Title, progress + " / " + mission.Target,
                        action, ready, () => _manager.ClaimMission(captured));
                }
            }
            else if (_openPanel == "tienda")
            {
                _panelTitle.text = "◎  TIENDA";
                _panelHint.text = "Mejoras permanentes y botiquines. Monedas: ● " + save.Coins;
                List<ShopItemDef> items = _manager.ShopItems;
                for (int i = 0; i < items.Count && i < _rows.Count; i++)
                {
                    ShopItemDef item = items[i];
                    int level = _manager.ShopLevel(item.Id);
                    bool maxed = item.MaxLevel > 0 && level >= item.MaxLevel;
                    string detail = item.Description +
                        (item.MaxLevel > 0 ? "  (" + level + "/" + item.MaxLevel + ")" : "");
                    string action = maxed ? "MÁXIMO" : "● " + item.Price;
                    ShopItemDef captured = item;
                    SetRow(i, item.Name, detail, action,
                        !maxed && save.Coins >= item.Price,
                        () => _manager.BuyItem(captured));
                }
            }
            else if (_openPanel == "amigos")
            {
                _panelTitle.text = "▲  AMIGOS";
                _panelHint.text = "Lista local de esta versión (sin conexión todavía).";
                if (save.Friends.Count == 0)
                {
                    SetRow(0, "Aún no hay amigos agregados", "", "—", false, null);
                }
                else
                {
                    for (int i = 0; i < save.Friends.Count && i < 6; i++)
                    {
                        string friend = save.Friends[i];
                        SetRow(i, friend, "Superviviente", "QUITAR", true,
                            () => _manager.RemoveFriend(friend));
                    }
                }
                _friendInput.gameObject.SetActive(true);
                // La fila de acción de agregar usa el botón de la última fila libre.
                int addRow = Mathf.Min(Mathf.Max(save.Friends.Count, 1), 6);
                SetRow(addRow, "Agregar amigo", "", "AGREGAR", true, () =>
                {
                    _manager.AddFriend(_friendInput.text);
                    _friendInput.text = "";
                });
            }
            else if (_openPanel == "perfil")
            {
                _panelTitle.text = "●  PERFIL";
                _panelHint.text = "Tu progreso se guarda en este dispositivo.";
                _profileStats.gameObject.SetActive(true);
                _profileStats.text =
                    save.PlayerName + "  ·  " + save.Rank + "  ·  Nivel " + save.Level + "\n\n" +
                    "Zombis eliminados: " + save.TotalKills + "\n" +
                    "Partidas jugadas: " + save.MatchesPlayed + "\n" +
                    "Mejor oleada: " + save.BestWave + "\n" +
                    "Monedas: ● " + save.Coins + "   Botiquines: " + save.Medkits;
                _nameInput.gameObject.SetActive(true);
                _nameInput.text = save.PlayerName;
                SetRow(6, "Cambiar nombre", "", "GUARDAR", true,
                    () => _manager.SavePlayerName(_nameInput.text));
            }
        }
    }
}
