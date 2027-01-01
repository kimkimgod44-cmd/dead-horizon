using UnityEngine;
using UnityEngine.Events;
using UnityEngine.EventSystems;
using UnityEngine.UI;

namespace DeadHorizonGame
{
    /// <summary>
    /// Construye toda la interfaz por código (sin prefabs ni escenas de UI).
    /// Paleta propia de Dead Horizon: verde oscuro apocalíptico, dorado y gris humo.
    /// La estructura (barra superior, raíles laterales, tarjeta de modo, botón
    /// grande de inicio) sigue la organización habitual de los shooters móviles,
    /// sin copiar logotipos, personajes ni recursos de ningún otro juego.
    /// </summary>
    public static class UIFactory
    {
        public static readonly Color PanelDark = new Color(0.07f, 0.11f, 0.09f, 0.92f);
        public static readonly Color PanelMid = new Color(0.12f, 0.19f, 0.15f, 0.95f);
        public static readonly Color Accent = new Color(0.98f, 0.62f, 0.10f, 1f);       // naranja óxido
        public static readonly Color AccentDark = new Color(0.72f, 0.38f, 0.06f, 1f);
        public static readonly Color Gold = new Color(0.95f, 0.78f, 0.25f, 1f);
        public static readonly Color Green = new Color(0.25f, 0.72f, 0.35f, 1f);
        public static readonly Color Red = new Color(0.82f, 0.22f, 0.18f, 1f);
        public static readonly Color TextMain = new Color(0.94f, 0.95f, 0.92f, 1f);
        public static readonly Color TextDim = new Color(0.72f, 0.76f, 0.72f, 1f);
        public static readonly Color BarBack = new Color(0f, 0f, 0f, 0.55f);

        private static Font _font;
        public static Font Font
        {
            get
            {
                if (_font == null)
                {
                    _font = Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");
                    if (_font == null) _font = Resources.GetBuiltinResource<Font>("Arial.ttf");
                }
                return _font;
            }
        }

        public static Canvas CreateCanvas(string name)
        {
            var go = new GameObject(name);
            var canvas = go.AddComponent<Canvas>();
            canvas.renderMode = RenderMode.ScreenSpaceOverlay;
            canvas.sortingOrder = 10;
            var scaler = go.AddComponent<CanvasScaler>();
            scaler.uiScaleMode = CanvasScaler.ScaleMode.ScaleWithScreenSize;
            scaler.referenceResolution = new Vector2(1280f, 720f);
            scaler.screenMatchMode = CanvasScaler.ScreenMatchMode.MatchWidthOrHeight;
            scaler.matchWidthOrHeight = 0.5f;
            go.AddComponent<GraphicRaycaster>();

            if (Object.FindFirstObjectByType<EventSystem>() == null)
            {
                var eventSystem = new GameObject("EventSystem");
                eventSystem.AddComponent<EventSystem>();
                eventSystem.AddComponent<StandaloneInputModule>();
            }
            return canvas;
        }

        public static RectTransform Rect(Transform parent, string name,
            Vector2 anchorMin, Vector2 anchorMax, Vector2 offsetMin, Vector2 offsetMax)
        {
            var go = new GameObject(name, typeof(RectTransform));
            go.transform.SetParent(parent, false);
            var rect = go.GetComponent<RectTransform>();
            rect.anchorMin = anchorMin;
            rect.anchorMax = anchorMax;
            rect.offsetMin = offsetMin;
            rect.offsetMax = offsetMax;
            return rect;
        }

        /// <summary>Rectángulo con ancla puntual y tamaño fijo, centrado en la posición dada.</summary>
        public static RectTransform Box(Transform parent, string name, Vector2 anchor,
            Vector2 position, Vector2 size)
        {
            var rect = Rect(parent, name, anchor, anchor, Vector2.zero, Vector2.zero);
            rect.pivot = new Vector2(0.5f, 0.5f);
            rect.anchoredPosition = position;
            rect.sizeDelta = size;
            return rect;
        }

        public static Image Panel(Transform parent, string name, Vector2 anchorMin, Vector2 anchorMax,
            Vector2 offsetMin, Vector2 offsetMax, Color color)
        {
            var rect = Rect(parent, name, anchorMin, anchorMax, offsetMin, offsetMax);
            var image = rect.gameObject.AddComponent<Image>();
            image.color = color;
            return image;
        }

        public static Image PanelBox(Transform parent, string name, Vector2 anchor,
            Vector2 position, Vector2 size, Color color)
        {
            var rect = Box(parent, name, anchor, position, size);
            var image = rect.gameObject.AddComponent<Image>();
            image.color = color;
            return image;
        }

        public static Text Label(Transform parent, string name, string text, int fontSize,
            Vector2 anchor, Vector2 position, Vector2 size,
            TextAnchor alignment = TextAnchor.MiddleCenter, Color? color = null, bool bold = false)
        {
            var rect = Box(parent, name, anchor, position, size);
            var label = rect.gameObject.AddComponent<Text>();
            label.font = Font;
            label.text = text;
            label.fontSize = fontSize;
            label.alignment = alignment;
            label.color = color ?? TextMain;
            label.fontStyle = bold ? FontStyle.Bold : FontStyle.Normal;
            label.horizontalOverflow = HorizontalWrapMode.Wrap;
            label.verticalOverflow = VerticalWrapMode.Truncate;
            label.raycastTarget = false;
            return label;
        }

        public static Button Button(Transform parent, string name, string text, int fontSize,
            Vector2 anchor, Vector2 position, Vector2 size, Color background,
            UnityAction onClick, Color? textColor = null)
        {
            var rect = Box(parent, name, anchor, position, size);
            var image = rect.gameObject.AddComponent<Image>();
            image.color = background;
            var button = rect.gameObject.AddComponent<Button>();
            button.targetGraphic = image;
            var colors = button.colors;
            colors.normalColor = Color.white;
            colors.highlightedColor = new Color(1.15f, 1.15f, 1.15f, 1f);
            colors.pressedColor = new Color(0.75f, 0.75f, 0.75f, 1f);
            colors.disabledColor = new Color(0.45f, 0.45f, 0.45f, 0.7f);
            button.colors = colors;
            if (onClick != null) button.onClick.AddListener(onClick);

            var label = Label(rect, "Text", text, fontSize, new Vector2(0.5f, 0.5f),
                Vector2.zero, size, TextAnchor.MiddleCenter, textColor ?? TextMain, true);
            label.rectTransform.anchorMin = Vector2.zero;
            label.rectTransform.anchorMax = Vector2.one;
            label.rectTransform.offsetMin = new Vector2(4f, 2f);
            label.rectTransform.offsetMax = new Vector2(-4f, -2f);
            return button;
        }

        /// <summary>Barra de progreso/salud: fondo + relleno anclado a la izquierda.</summary>
        public static Image Bar(Transform parent, string name, Vector2 anchor, Vector2 position,
            Vector2 size, Color fillColor)
        {
            var back = PanelBox(parent, name, anchor, position, size, BarBack);
            var fillRect = Rect(back.transform, "Fill", Vector2.zero, Vector2.one,
                new Vector2(2f, 2f), new Vector2(-2f, -2f));
            fillRect.pivot = new Vector2(0f, 0.5f);
            var fill = fillRect.gameObject.AddComponent<Image>();
            fill.color = fillColor;
            fill.raycastTarget = false;
            back.raycastTarget = false;
            return fill;
        }

        public static void SetBar(Image fill, float fraction)
        {
            if (fill == null) return;
            var rect = fill.rectTransform;
            float f = Mathf.Clamp01(fraction);
            rect.anchorMax = new Vector2(f, 1f);
            rect.offsetMin = new Vector2(2f, 2f);
            rect.offsetMax = new Vector2(-2f, -2f);
        }

        public static InputField Input(Transform parent, string name, string placeholder,
            Vector2 anchor, Vector2 position, Vector2 size, int characterLimit = 24)
        {
            var rect = Box(parent, name, anchor, position, size);
            var image = rect.gameObject.AddComponent<Image>();
            image.color = new Color(0f, 0f, 0f, 0.55f);
            var input = rect.gameObject.AddComponent<InputField>();
            input.targetGraphic = image;
            input.characterLimit = characterLimit;

            var text = Label(rect, "Text", "", 20, new Vector2(0.5f, 0.5f), Vector2.zero, size,
                TextAnchor.MiddleLeft, TextMain);
            text.rectTransform.anchorMin = Vector2.zero;
            text.rectTransform.anchorMax = Vector2.one;
            text.rectTransform.offsetMin = new Vector2(10f, 2f);
            text.rectTransform.offsetMax = new Vector2(-10f, -2f);
            text.supportRichText = false;

            var hint = Label(rect, "Placeholder", placeholder, 20, new Vector2(0.5f, 0.5f),
                Vector2.zero, size, TextAnchor.MiddleLeft, TextDim);
            hint.rectTransform.anchorMin = Vector2.zero;
            hint.rectTransform.anchorMax = Vector2.one;
            hint.rectTransform.offsetMin = new Vector2(10f, 2f);
            hint.rectTransform.offsetMax = new Vector2(-10f, -2f);
            hint.fontStyle = FontStyle.Italic;

            input.textComponent = text;
            input.placeholder = hint;
            return input;
        }
    }
}
