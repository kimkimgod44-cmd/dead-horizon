using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

namespace DeadHorizonGame
{
    /// <summary>Partes móviles de un personaje construido con primitivas.</summary>
    public class HumanoidVisual
    {
        public Transform Root;
        public Transform Body;
        public Transform Head;
        public Transform LeftArm;
        public Transform RightArm;
        public Transform LeftLeg;
        public Transform RightLeg;
        public Transform Muzzle;
        public Renderer[] Renderers;
    }

    public class ArenaData
    {
        public Transform Root;
        public List<Vector3> SpawnPoints = new List<Vector3>();
    }

    /// <summary>
    /// Construye por código la arena "Ciudad abandonada" y los personajes.
    /// Todo son primitivas con materiales de color: sin modelos ni texturas externas.
    /// </summary>
    public static class WorldBuilder
    {
        public const float ArenaHalfSize = 36f;

        private static readonly Dictionary<string, Material> MaterialCache =
            new Dictionary<string, Material>();

        public static Material Mat(Color color, float emission = 0f)
        {
            string key = color.r.ToString("F3") + "," + color.g.ToString("F3") + "," +
                         color.b.ToString("F3") + "," + emission.ToString("F2");
            Material material;
            if (MaterialCache.TryGetValue(key, out material) && material != null)
                return material;

            Shader shader = Shader.Find("Universal Render Pipeline/Lit");
            if (shader == null) shader = Shader.Find("Standard");
            if (shader == null) shader = Shader.Find("Sprites/Default");
            material = new Material(shader);
            material.color = color;
            if (emission > 0f)
            {
                material.EnableKeyword("_EMISSION");
                material.SetColor("_EmissionColor", color * emission);
            }
            MaterialCache[key] = material;
            return material;
        }

        public static GameObject Primitive(PrimitiveType type, Transform parent, string name,
            Vector3 localPosition, Vector3 localScale, Color color,
            Vector3 localEuler = default(Vector3), bool keepCollider = false, float emission = 0f)
        {
            var go = GameObject.CreatePrimitive(type);
            go.name = name;
            go.transform.SetParent(parent, false);
            go.transform.localPosition = localPosition;
            go.transform.localRotation = Quaternion.Euler(localEuler);
            go.transform.localScale = localScale;
            var renderer = go.GetComponent<Renderer>();
            renderer.sharedMaterial = Mat(color, emission);
            renderer.shadowCastingMode = ShadowCastingMode.On;
            renderer.receiveShadows = true;
            if (!keepCollider)
            {
                var collider = go.GetComponent<Collider>();
                if (collider != null) Object.DestroyImmediate(collider);
            }
            return go;
        }

        private static Color Rgb(int r, int g, int b)
        {
            return new Color(r / 255f, g / 255f, b / 255f);
        }

        // ---------------------------------------------------------------- arena

        public static ArenaData BuildArena()
        {
            var data = new ArenaData();
            var root = new GameObject("Arena_CiudadAbandonada");
            data.Root = root.transform;
            var rng = new System.Random(20261231);

            // Suelo: asfalto agrietado con calles en cruz.
            var ground = Primitive(PrimitiveType.Cube, root.transform, "Suelo",
                new Vector3(0f, -0.5f, 0f), new Vector3(ArenaHalfSize * 2f + 4f, 1f, ArenaHalfSize * 2f + 4f),
                Rgb(52, 54, 56), keepCollider: true);
            ground.GetComponent<Renderer>().shadowCastingMode = ShadowCastingMode.Off;
            // Calles principales.
            Primitive(PrimitiveType.Cube, root.transform, "CalleX", new Vector3(0f, 0.02f, 0f),
                new Vector3(ArenaHalfSize * 2f, 0.04f, 9f), Rgb(38, 39, 42));
            Primitive(PrimitiveType.Cube, root.transform, "CalleZ", new Vector3(0f, 0.02f, 0f),
                new Vector3(9f, 0.04f, ArenaHalfSize * 2f), Rgb(38, 39, 42));
            // Líneas centrales desgastadas.
            for (int i = -5; i <= 5; i++)
            {
                if (i == 0) continue;
                Primitive(PrimitiveType.Cube, root.transform, "LineaX", new Vector3(i * 6.5f, 0.05f, 0f),
                    new Vector3(3f, 0.02f, 0.28f), Rgb(150, 128, 70));
                Primitive(PrimitiveType.Cube, root.transform, "LineaZ", new Vector3(0f, 0.05f, i * 6.5f),
                    new Vector3(0.28f, 0.02f, 3f), Rgb(150, 128, 70));
            }
            // Podio del lobby / punto de inicio.
            Primitive(PrimitiveType.Cylinder, root.transform, "Podio", new Vector3(0f, 0.05f, 0f),
                new Vector3(5.4f, 0.1f, 5.4f), Rgb(30, 42, 36));
            Primitive(PrimitiveType.Cylinder, root.transform, "AnilloPodio", new Vector3(0f, 0.11f, 0f),
                new Vector3(5.7f, 0.03f, 5.7f), Rgb(230, 130, 30), emission: 0.55f);

            BuildPerimeter(root.transform, data);
            BuildRuinedBlocks(root.transform, rng);
            BuildBackdrop(root.transform, rng);
            BuildProps(root.transform, rng);
            BuildStreetLights(root.transform);
            return data;
        }

        private static void BuildPerimeter(Transform root, ArenaData data)
        {
            float h = ArenaHalfSize;
            Color wall = Rgb(88, 84, 78);
            Color trim = Rgb(120, 60, 34);
            // Muros con huecos oscuros (puertas por donde entran los zombis).
            float[][] sides =
            {
                new[] { 0f, -h, 0f }, new[] { 0f, h, 180f },
                new[] { -h, 0f, 90f }, new[] { h, 0f, -90f }
            };
            foreach (float[] side in sides)
            {
                var sideRoot = new GameObject("Muro");
                sideRoot.transform.SetParent(root, false);
                sideRoot.transform.localPosition = new Vector3(side[0], 0f, side[1]);
                sideRoot.transform.localRotation = Quaternion.Euler(0f, side[2], 0f);
                // Dos tramos dejando una puerta central de 6 m.
                Primitive(PrimitiveType.Cube, sideRoot.transform, "TramoIzq",
                    new Vector3(-(h / 2f + 3f), 2f, 0f), new Vector3(h - 6f, 4f, 1f), wall, keepCollider: true);
                Primitive(PrimitiveType.Cube, sideRoot.transform, "TramoDer",
                    new Vector3(h / 2f + 3f, 2f, 0f), new Vector3(h - 6f, 4f, 1f), wall, keepCollider: true);
                Primitive(PrimitiveType.Cube, sideRoot.transform, "Dintel",
                    new Vector3(0f, 4.4f, 0f), new Vector3(7f, 1.2f, 1.1f), trim, keepCollider: true);
                Primitive(PrimitiveType.Cube, sideRoot.transform, "OscuridadPuerta",
                    new Vector3(0f, 1.9f, -0.8f), new Vector3(6f, 3.8f, 0.3f), Rgb(8, 8, 10));
                // Postes de refuerzo.
                for (int i = -3; i <= 3; i++)
                {
                    if (i == 0) continue;
                    Primitive(PrimitiveType.Cube, sideRoot.transform, "Poste",
                        new Vector3(i * 10f, 2.3f, 0.65f), new Vector3(0.7f, 4.6f, 0.5f), Rgb(70, 66, 60));
                }
            }

            data.SpawnPoints.Add(new Vector3(0f, 0f, -h + 2.5f));
            data.SpawnPoints.Add(new Vector3(0f, 0f, h - 2.5f));
            data.SpawnPoints.Add(new Vector3(-h + 2.5f, 0f, 0f));
            data.SpawnPoints.Add(new Vector3(h - 2.5f, 0f, 0f));
            data.SpawnPoints.Add(new Vector3(-h + 4f, 0f, -h + 4f));
            data.SpawnPoints.Add(new Vector3(h - 4f, 0f, -h + 4f));
            data.SpawnPoints.Add(new Vector3(-h + 4f, 0f, h - 4f));
            data.SpawnPoints.Add(new Vector3(h - 4f, 0f, h - 4f));
        }

        private static void Building(Transform root, Vector3 position, Vector3 size, float yaw,
            Color body, System.Random rng, bool collider)
        {
            var building = new GameObject("Edificio");
            building.transform.SetParent(root, false);
            building.transform.localPosition = position;
            building.transform.localRotation = Quaternion.Euler(0f, yaw, 0f);
            Primitive(PrimitiveType.Cube, building.transform, "Cuerpo",
                new Vector3(0f, size.y / 2f, 0f), size, body, keepCollider: collider);
            Primitive(PrimitiveType.Cube, building.transform, "Techo",
                new Vector3(0f, size.y + 0.25f, 0f), new Vector3(size.x + 0.6f, 0.5f, size.z + 0.6f),
                Rgb(45, 43, 44));
            // Ventanas en la cara frontal (+Z local): unas apagadas, otras encendidas.
            int cols = Mathf.Max(2, (int)(size.x / 2.4f));
            int rows = Mathf.Max(2, (int)(size.y / 3f));
            for (int c = 0; c < cols; c++)
            {
                for (int r = 0; r < rows; r++)
                {
                    if (rng.NextDouble() < 0.3) continue; // huecos rotos
                    float x = -size.x / 2f + (c + 0.5f) * (size.x / cols);
                    float y = 1.6f + r * ((size.y - 2.4f) / Mathf.Max(1, rows - 1));
                    bool lit = rng.NextDouble() < 0.22;
                    Primitive(PrimitiveType.Cube, building.transform, "Ventana",
                        new Vector3(x, y, size.z / 2f + 0.06f), new Vector3(1.05f, 1.45f, 0.1f),
                        lit ? Rgb(255, 190, 90) : Rgb(16, 20, 24), emission: lit ? 0.8f : 0f);
                }
            }
        }

        private static void BuildRuinedBlocks(Transform root, System.Random rng)
        {
            // Cuatro bloques en ruinas dentro de la arena: cobertura y carriles.
            Building(root, new Vector3(-21f, 0f, -21f), new Vector3(13f, 10f, 11f), 18f, Rgb(96, 84, 72), rng, true);
            Building(root, new Vector3(21f, 0f, -21f), new Vector3(12f, 13f, 11f), -162f, Rgb(82, 80, 86), rng, true);
            Building(root, new Vector3(-21f, 0f, 21f), new Vector3(12f, 8f, 12f), 168f, Rgb(104, 78, 64), rng, true);
            Building(root, new Vector3(21f, 0f, 21f), new Vector3(13f, 11f, 10f), -14f, Rgb(76, 84, 78), rng, true);
            // Escombros junto a los bloques.
            Vector3[] rubbleSpots =
            {
                new Vector3(-13f, 0f, -15f), new Vector3(14f, 0f, -14f),
                new Vector3(-14f, 0f, 15f), new Vector3(13f, 0f, 14f),
                new Vector3(0f, 0f, -18f), new Vector3(-18f, 0f, 2f)
            };
            foreach (Vector3 spot in rubbleSpots)
            {
                int pieces = 3 + rng.Next(3);
                for (int i = 0; i < pieces; i++)
                {
                    float s = 0.7f + (float)rng.NextDouble() * 1.3f;
                    Primitive(PrimitiveType.Cube, root, "Escombro",
                        spot + new Vector3((float)(rng.NextDouble() * 4 - 2), s / 2f,
                            (float)(rng.NextDouble() * 4 - 2)),
                        new Vector3(s, s * 0.7f, s), Rgb(92, 88, 82),
                        new Vector3(0f, (float)rng.NextDouble() * 90f, 0f), keepCollider: true);
                }
            }
        }

        private static void BuildBackdrop(Transform root, System.Random rng)
        {
            // Silueta de ciudad muerta fuera de los muros + sol bajo.
            Color[] tones = { Rgb(58, 56, 62), Rgb(66, 58, 54), Rgb(50, 56, 58), Rgb(72, 62, 56) };
            for (int i = 0; i < 22; i++)
            {
                float angle = i / 22f * Mathf.PI * 2f + (float)rng.NextDouble() * 0.12f;
                float distance = 58f + (float)rng.NextDouble() * 26f;
                var pos = new Vector3(Mathf.Sin(angle) * distance, 0f, Mathf.Cos(angle) * distance);
                var size = new Vector3(10f + (float)rng.NextDouble() * 10f,
                    14f + (float)rng.NextDouble() * 26f, 10f);
                float yaw = Mathf.Atan2(-pos.x, -pos.z) * Mathf.Rad2Deg;
                Building(root, pos, size, yaw, tones[rng.Next(tones.Length)], rng, false);
            }
            Primitive(PrimitiveType.Sphere, root, "Sol", new Vector3(-70f, 26f, -95f),
                new Vector3(16f, 16f, 16f), Rgb(255, 150, 70), emission: 1.6f);
        }

        private static void Car(Transform root, Vector3 position, float yaw, Color paint)
        {
            var car = new GameObject("CocheAbandonado");
            car.transform.SetParent(root, false);
            car.transform.localPosition = position;
            car.transform.localRotation = Quaternion.Euler(0f, yaw, 0f);
            Primitive(PrimitiveType.Cube, car.transform, "Carroceria", new Vector3(0f, 0.55f, 0f),
                new Vector3(1.9f, 0.65f, 4.4f), paint, keepCollider: true);
            Primitive(PrimitiveType.Cube, car.transform, "Cabina", new Vector3(0f, 1.12f, -0.2f),
                new Vector3(1.7f, 0.55f, 2.1f), Rgb(20, 24, 28));
            Primitive(PrimitiveType.Cube, car.transform, "Parabrisas", new Vector3(0f, 1.05f, 0.95f),
                new Vector3(1.6f, 0.5f, 0.12f), Rgb(40, 55, 62), new Vector3(-24f, 0f, 0f));
            Vector3[] wheels =
            {
                new Vector3(-0.9f, 0.36f, 1.45f), new Vector3(0.9f, 0.36f, 1.45f),
                new Vector3(-0.9f, 0.36f, -1.45f), new Vector3(0.9f, 0.36f, -1.45f)
            };
            foreach (Vector3 wheel in wheels)
                Primitive(PrimitiveType.Cylinder, car.transform, "Rueda", wheel,
                    new Vector3(0.72f, 0.28f, 0.72f), Rgb(18, 18, 20), new Vector3(0f, 0f, 90f));
            Primitive(PrimitiveType.Cube, car.transform, "FaroIzq", new Vector3(-0.62f, 0.62f, 2.22f),
                new Vector3(0.42f, 0.2f, 0.06f), Rgb(210, 200, 160));
            Primitive(PrimitiveType.Cube, car.transform, "FaroDer", new Vector3(0.62f, 0.62f, 2.22f),
                new Vector3(0.42f, 0.2f, 0.06f), Rgb(120, 110, 90));
        }

        private static void BuildProps(Transform root, System.Random rng)
        {
            Car(root, new Vector3(-8f, 0f, -11f), 24f, Rgb(128, 52, 40));
            Car(root, new Vector3(10f, 0f, 8f), -38f, Rgb(52, 74, 96));
            Car(root, new Vector3(7f, 0f, -24f), 96f, Rgb(120, 116, 104));
            Car(root, new Vector3(-24f, 0f, 7f), 178f, Rgb(70, 92, 62));
            Car(root, new Vector3(24f, 0f, -6f), -102f, Rgb(140, 96, 44));
            Car(root, new Vector3(-6f, 0f, 25f), 12f, Rgb(88, 60, 84));

            // Cajas y barriles de cobertura.
            Vector3[] crates =
            {
                new Vector3(6f, 0f, 14f), new Vector3(-15f, 0f, -6f), new Vector3(16f, 0f, 16f),
                new Vector3(-7f, 0f, -26f), new Vector3(26f, 0f, 12f), new Vector3(-26f, 0f, -12f),
                new Vector3(12f, 0f, -14f), new Vector3(-12f, 0f, 26f)
            };
            foreach (Vector3 spot in crates)
            {
                Primitive(PrimitiveType.Cube, root, "Caja", spot + new Vector3(0f, 0.55f, 0f),
                    new Vector3(1.1f, 1.1f, 1.1f), Rgb(112, 88, 58),
                    new Vector3(0f, (float)rng.NextDouble() * 40f, 0f), keepCollider: true);
                if (rng.NextDouble() < 0.6)
                    Primitive(PrimitiveType.Cube, root, "CajaAlta", spot + new Vector3(0.15f, 1.6f, 0f),
                        new Vector3(0.95f, 0.95f, 0.95f), Rgb(98, 76, 50),
                        new Vector3(0f, (float)rng.NextDouble() * 40f, 0f), keepCollider: true);
            }
            Vector3[] barrels =
            {
                new Vector3(4f, 0f, -16f), new Vector3(-17f, 0f, 12f),
                new Vector3(18f, 0f, -18f), new Vector3(-4f, 0f, 18f)
            };
            foreach (Vector3 spot in barrels)
            {
                Primitive(PrimitiveType.Cylinder, root, "Barril", spot + new Vector3(0f, 0.55f, 0f),
                    new Vector3(0.75f, 1.1f, 0.75f), Rgb(150, 70, 36), keepCollider: true);
                Primitive(PrimitiveType.Cylinder, root, "Barril2", spot + new Vector3(0.85f, 0.55f, 0.3f),
                    new Vector3(0.75f, 1.1f, 0.75f), Rgb(70, 84, 74), keepCollider: true);
            }
            // Barricadas de sacos en las calles.
            Vector3[] barricades =
            {
                new Vector3(0f, 0f, -14f), new Vector3(14f, 0f, 0f),
                new Vector3(0f, 0f, 14f), new Vector3(-14f, 0f, 0f)
            };
            foreach (Vector3 spot in barricades)
            {
                float yaw = Mathf.Abs(spot.x) > 0.1f ? 90f : 0f;
                var barricade = new GameObject("Barricada");
                barricade.transform.SetParent(root, false);
                barricade.transform.localPosition = spot;
                barricade.transform.localRotation = Quaternion.Euler(0f, yaw, 0f);
                for (int row = 0; row < 2; row++)
                    for (int i = -2; i <= 2; i++)
                        Primitive(PrimitiveType.Cube, barricade.transform, "Saco",
                            new Vector3(i * 0.95f, 0.32f + row * 0.55f, 0f),
                            new Vector3(0.92f, 0.52f, 0.7f), Rgb(104, 96, 74),
                            keepCollider: row == 0 && i == 0);
                // Colisionador único de la barricada.
                var collider = barricade.AddComponent<BoxCollider>();
                collider.size = new Vector3(4.8f, 1.2f, 0.8f);
                collider.center = new Vector3(0f, 0.6f, 0f);
            }
        }

        private static void BuildStreetLights(Transform root)
        {
            Vector3[] spots =
            {
                new Vector3(-10f, 0f, -10f), new Vector3(10f, 0f, -10f),
                new Vector3(-10f, 0f, 10f), new Vector3(10f, 0f, 10f)
            };
            foreach (Vector3 spot in spots)
            {
                Primitive(PrimitiveType.Cylinder, root, "Farola", spot + new Vector3(0f, 2.6f, 0f),
                    new Vector3(0.16f, 5.2f, 0.16f), Rgb(40, 42, 44), keepCollider: true);
                Primitive(PrimitiveType.Sphere, root, "LuzFarola", spot + new Vector3(0f, 5.35f, 0f),
                    new Vector3(0.42f, 0.42f, 0.42f), Rgb(255, 196, 110), emission: 1.4f);
            }
            // Solo dos luces puntuales reales (rendimiento en WebGL/móvil).
            foreach (Vector3 spot in new[] { spots[0], spots[3] })
            {
                var lightGo = new GameObject("LuzPuntual");
                lightGo.transform.SetParent(root, false);
                lightGo.transform.localPosition = spot + new Vector3(0f, 5.2f, 0f);
                var light = lightGo.AddComponent<Light>();
                light.type = LightType.Point;
                light.color = new Color(1f, 0.72f, 0.42f);
                light.intensity = 1.1f;
                light.range = 17f;
                light.shadows = LightShadows.None;
            }
        }

        // ------------------------------------------------------------ personajes

        private static Transform Pivot(Transform parent, string name, Vector3 localPosition)
        {
            var go = new GameObject(name);
            go.transform.SetParent(parent, false);
            go.transform.localPosition = localPosition;
            return go.transform;
        }

        /// <summary>Superviviente jugable con rifle, mochila y gorra.</summary>
        public static HumanoidVisual BuildSurvivor(Transform parent)
        {
            var visual = new HumanoidVisual();
            var root = new GameObject("SupervivienteVisual");
            root.transform.SetParent(parent, false);
            visual.Root = root.transform;
            visual.Body = Pivot(root.transform, "Cuerpo", new Vector3(0f, 0.95f, 0f));

            Color jacket = Rgb(46, 74, 52);
            Color pants = Rgb(52, 54, 60);
            Color skin = Rgb(198, 148, 112);
            Color boots = Rgb(34, 30, 28);

            // Torso con chaleco y mochila.
            Primitive(PrimitiveType.Cube, visual.Body, "Torso", new Vector3(0f, 0.32f, 0f),
                new Vector3(0.58f, 0.72f, 0.34f), jacket);
            Primitive(PrimitiveType.Cube, visual.Body, "Chaleco", new Vector3(0f, 0.34f, 0.19f),
                new Vector3(0.5f, 0.52f, 0.08f), Rgb(36, 40, 38));
            Primitive(PrimitiveType.Cube, visual.Body, "Mochila", new Vector3(0f, 0.36f, -0.3f),
                new Vector3(0.46f, 0.58f, 0.24f), Rgb(96, 74, 48));
            Primitive(PrimitiveType.Cube, visual.Body, "Cinturon", new Vector3(0f, -0.02f, 0f),
                new Vector3(0.56f, 0.14f, 0.36f), Rgb(40, 34, 28));

            // Cabeza con gorra.
            visual.Head = Pivot(visual.Body, "Cabeza", new Vector3(0f, 0.82f, 0f));
            Primitive(PrimitiveType.Sphere, visual.Head, "Craneo", new Vector3(0f, 0.14f, 0f),
                new Vector3(0.4f, 0.44f, 0.42f), skin);
            Primitive(PrimitiveType.Cylinder, visual.Head, "Gorra", new Vector3(0f, 0.32f, 0f),
                new Vector3(0.44f, 0.16f, 0.44f), Rgb(178, 84, 32));
            Primitive(PrimitiveType.Cube, visual.Head, "Visera", new Vector3(0f, 0.27f, 0.3f),
                new Vector3(0.36f, 0.05f, 0.3f), Rgb(150, 68, 26));

            // Brazos hacia el rifle (pivote en el hombro).
            visual.LeftArm = Pivot(visual.Body, "BrazoIzq", new Vector3(-0.36f, 0.58f, 0f));
            visual.RightArm = Pivot(visual.Body, "BrazoDer", new Vector3(0.36f, 0.58f, 0f));
            BuildArm(visual.LeftArm, jacket, skin);
            BuildArm(visual.RightArm, jacket, skin);
            visual.LeftArm.localRotation = Quaternion.Euler(-62f, 0f, 18f);
            visual.RightArm.localRotation = Quaternion.Euler(-48f, 0f, -14f);

            // Piernas (pivote en la cadera).
            visual.LeftLeg = Pivot(root.transform, "PiernaIzq", new Vector3(-0.17f, 0.95f, 0f));
            visual.RightLeg = Pivot(root.transform, "PiernaDer", new Vector3(0.17f, 0.95f, 0f));
            BuildLeg(visual.LeftLeg, pants, boots);
            BuildLeg(visual.RightLeg, pants, boots);

            // Rifle apuntando hacia +Z, a la altura del pecho.
            var gun = Pivot(visual.Body, "Rifle", new Vector3(0.14f, 0.48f, 0.32f));
            Color gunMetal = Rgb(30, 32, 36);
            Primitive(PrimitiveType.Cube, gun, "CuerpoRifle", new Vector3(0f, 0f, 0.12f),
                new Vector3(0.09f, 0.16f, 0.62f), gunMetal);
            Primitive(PrimitiveType.Cylinder, gun, "Canon", new Vector3(0f, 0.03f, 0.62f),
                new Vector3(0.05f, 0.42f, 0.05f), gunMetal, new Vector3(90f, 0f, 0f));
            Primitive(PrimitiveType.Cube, gun, "Cargador", new Vector3(0f, -0.18f, 0.16f),
                new Vector3(0.07f, 0.24f, 0.12f), Rgb(52, 54, 58), new Vector3(12f, 0f, 0f));
            Primitive(PrimitiveType.Cube, gun, "Culata", new Vector3(0f, -0.03f, -0.3f),
                new Vector3(0.08f, 0.14f, 0.3f), Rgb(84, 58, 38));
            Primitive(PrimitiveType.Cube, gun, "Mira", new Vector3(0f, 0.14f, 0.18f),
                new Vector3(0.05f, 0.1f, 0.2f), gunMetal);
            visual.Muzzle = Pivot(gun, "BocaCanon", new Vector3(0f, 0.03f, 0.86f));

            visual.Renderers = root.GetComponentsInChildren<Renderer>();
            return visual;
        }

        private static void BuildArm(Transform arm, Color sleeve, Color skin)
        {
            Primitive(PrimitiveType.Cube, arm, "Brazo", new Vector3(0f, -0.3f, 0f),
                new Vector3(0.17f, 0.62f, 0.19f), sleeve);
            Primitive(PrimitiveType.Sphere, arm, "Mano", new Vector3(0f, -0.64f, 0f),
                new Vector3(0.16f, 0.16f, 0.16f), skin);
        }

        private static void BuildLeg(Transform leg, Color pants, Color boots)
        {
            Primitive(PrimitiveType.Cube, leg, "Pierna", new Vector3(0f, -0.42f, 0f),
                new Vector3(0.21f, 0.84f, 0.24f), pants);
            Primitive(PrimitiveType.Cube, leg, "Bota", new Vector3(0f, -0.9f, 0.06f),
                new Vector3(0.22f, 0.14f, 0.36f), boots);
        }

        /// <summary>Zombi con brazos extendidos, ropa rota y ojos brillantes.</summary>
        public static HumanoidVisual BuildZombie(Transform parent, System.Random rng, bool brute)
        {
            var visual = new HumanoidVisual();
            var root = new GameObject("ZombiVisual");
            root.transform.SetParent(parent, false);
            visual.Root = root.transform;
            visual.Body = Pivot(root.transform, "Cuerpo", new Vector3(0f, 0.95f, 0f));
            visual.Body.localRotation = Quaternion.Euler(9f, 0f, brute ? 0f : (float)(rng.NextDouble() * 10 - 5));

            Color[] shirts = { Rgb(92, 88, 70), Rgb(70, 76, 88), Rgb(96, 64, 58), Rgb(62, 78, 64) };
            Color[] trousers = { Rgb(56, 54, 60), Rgb(66, 58, 48), Rgb(48, 56, 66) };
            Color shirt = shirts[rng.Next(shirts.Length)];
            Color pants = trousers[rng.Next(trousers.Length)];
            Color skin = brute ? Rgb(128, 140, 96) : Rgb(150, 158, 118);

            float width = brute ? 0.86f : 0.58f;
            Primitive(PrimitiveType.Cube, visual.Body, "Torso", new Vector3(0f, 0.32f, 0f),
                new Vector3(width, 0.74f, 0.36f), shirt);
            // Mancha oscura en el pecho.
            Primitive(PrimitiveType.Cube, visual.Body, "Herida", new Vector3(0.08f, 0.36f, 0.19f),
                new Vector3(0.26f, 0.34f, 0.03f), Rgb(96, 26, 24));

            visual.Head = Pivot(visual.Body, "Cabeza", new Vector3(0f, 0.84f, 0.04f));
            visual.Head.localRotation = Quaternion.Euler(14f, (float)(rng.NextDouble() * 24 - 12), 8f);
            Primitive(PrimitiveType.Sphere, visual.Head, "Craneo", new Vector3(0f, 0.14f, 0f),
                new Vector3(0.4f, 0.44f, 0.42f), skin);
            Primitive(PrimitiveType.Sphere, visual.Head, "OjoIzq", new Vector3(-0.1f, 0.18f, 0.19f),
                new Vector3(0.07f, 0.07f, 0.07f), Rgb(255, 60, 40), emission: 1.8f);
            Primitive(PrimitiveType.Sphere, visual.Head, "OjoDer", new Vector3(0.1f, 0.18f, 0.19f),
                new Vector3(0.07f, 0.07f, 0.07f), Rgb(255, 60, 40), emission: 1.8f);
            Primitive(PrimitiveType.Cube, visual.Head, "Boca", new Vector3(0f, 0.0f, 0.2f),
                new Vector3(0.16f, 0.07f, 0.04f), Rgb(70, 24, 24));

            float shoulder = width / 2f + 0.1f;
            visual.LeftArm = Pivot(visual.Body, "BrazoIzq", new Vector3(-shoulder, 0.58f, 0f));
            visual.RightArm = Pivot(visual.Body, "BrazoDer", new Vector3(shoulder, 0.58f, 0f));
            BuildArm(visual.LeftArm, shirt, skin);
            BuildArm(visual.RightArm, shirt, skin);
            // Brazos extendidos hacia delante, típicos del zombi.
            visual.LeftArm.localRotation = Quaternion.Euler(-88f, 0f, 6f);
            visual.RightArm.localRotation = Quaternion.Euler(-80f, 0f, -8f);

            visual.LeftLeg = Pivot(root.transform, "PiernaIzq", new Vector3(-0.18f, 0.95f, 0f));
            visual.RightLeg = Pivot(root.transform, "PiernaDer", new Vector3(0.18f, 0.95f, 0f));
            BuildLeg(visual.LeftLeg, pants, Rgb(30, 28, 26));
            BuildLeg(visual.RightLeg, pants, Rgb(30, 28, 26));

            visual.Renderers = root.GetComponentsInChildren<Renderer>();
            return visual;
        }
    }
}
