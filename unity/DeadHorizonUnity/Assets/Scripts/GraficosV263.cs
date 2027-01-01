using System.Collections.Generic;
using UnityEngine;

// v263 anti-basico: materiales con luz, texturas procedurales de desgaste,
// cielo de atardecer, particulas, trazadoras y sonido sintetizado propio.
public partial class DeadHorizon
{
    Texture2D texDesgaste, texAsfalto, texHierba, texMetal, texMadera;
    Material matParticula;
    AudioSource audioFx, audioAmb;
    Dictionary<string, AudioClip> clips = new Dictionary<string, AudioClip>();
    ParticleSystem polvoAmbiente;
    List<LineRenderer> trazadoras = new List<LineRenderer>();
    List<float> trazadoraT = new List<float>();
    List<Transform[]> zombieExtremidades = new List<Transform[]>();
    List<float> zombieGolpe = new List<float>();
    List<float> zombieAtaque = new List<float>();
    HashSet<string> cofresAbiertos = new HashSet<string>();
    Pantalla pantallaAntesAjustes = Pantalla.Lobby;
    bool modoDesarrollador = false;
    bool visionNocturna = false;
    float tiempoPartida = 0f, danoFlash = 0f, gruñidoT = 4f;
    Vector2 joyBase = new Vector2(245, 705);
    bool joyActivo = false;

    Texture2D TexturaProcedural(int semilla, float contraste, bool grietas, bool vetas)
    {
        const int N = 256;
        var tex = new Texture2D(N, N, TextureFormat.RGBA32, true);
        var rnd = new System.Random(semilla);
        float[,] ruido = new float[N, N];
        for (int o = 0; o < 4; o++)
        {
            int paso = 64 >> o;
            float amp = 1f / (o + 1);
            for (int y = 0; y < N; y += paso)
                for (int x = 0; x < N; x += paso)
                {
                    float v = (float)rnd.NextDouble();
                    for (int yy = y; yy < Mathf.Min(N, y + paso); yy++)
                        for (int xx = x; xx < Mathf.Min(N, x + paso); xx++)
                            ruido[xx, yy] += v * amp;
                }
        }
        var px = new Color[N * N];
        for (int y = 0; y < N; y++)
            for (int x = 0; x < N; x++)
            {
                float n = ruido[x, y] / 2.08f;
                float v = 1f - contraste + n * contraste * 1.6f;
                if (vetas) v *= .88f + .12f * Mathf.Sin((x + n * 34f) * .55f);
                if (grietas && ((x * 7 + y * 13 + (int)(n * 90)) % 211 == 0 || (x - y + (int)(n * 60)) % 167 == 0)) v *= .45f;
                if (grietas && y % 64 == 0) v *= .72f;
                v = Mathf.Clamp01(v);
                px[y * N + x] = new Color(v, v, v, 1f);
            }
        tex.SetPixels(px); tex.Apply(true);
        tex.wrapMode = TextureWrapMode.Repeat;
        tex.filterMode = FilterMode.Trilinear;
        tex.anisoLevel = 4;
        return tex;
    }

    void CrearTexturas()
    {
        if (texDesgaste != null) return;
        texDesgaste = TexturaProcedural(2631, .34f, true, false);
        texAsfalto = TexturaProcedural(2632, .42f, true, false);
        texHierba = TexturaProcedural(2633, .5f, false, true);
        texMetal = TexturaProcedural(2634, .22f, false, true);
        texMadera = TexturaProcedural(2635, .38f, false, true);
    }

    Texture2D TexturaPara(Color c)
    {
        CrearTexturas();
        float max = Mathf.Max(c.r, Mathf.Max(c.g, c.b));
        float min = Mathf.Min(c.r, Mathf.Min(c.g, c.b));
        if (c.g > c.r * 1.25f && c.g > c.b * 1.15f && max < .8f) return texHierba;
        if (c.r > .3f && c.g > .16f && c.g < c.r * .75f && c.b < c.g) return texMadera;
        if (max < .22f) return texMetal;
        if (max - min < .08f && max < .55f) return texAsfalto;
        return texDesgaste;
    }

    Material MatLit(Color c, float escala)
    {
        int bucket = escala > 60f ? 48 : escala > 18f ? 24 : escala > 6f ? 10 : escala > 2f ? 4 : 1;
        string clave = c.r.ToString("F3") + "," + c.g.ToString("F3") + "," + c.b.ToString("F3") + "," + bucket;
        Material m;
        if (matCache.TryGetValue(clave, out m)) return m;
        if (baseMat == null) baseMat = Resources.Load<Material>("DHStandard");
        if (baseMat == null) baseMat = Resources.Load<Material>("DHUnlit");
        m = new Material(baseMat);
        m.color = c;
        if (m.HasProperty("_MainTex"))
        {
            m.mainTexture = TexturaPara(c);
            m.mainTextureScale = new Vector2(bucket, bucket);
        }
        float max = Mathf.Max(c.r, Mathf.Max(c.g, c.b));
        float min = Mathf.Min(c.r, Mathf.Min(c.g, c.b));
        bool metal = max < .24f || (max - min < .07f && max > .45f && max < .8f);
        bool aguaOVidrio = c.b > c.r * 1.35f && c.b > .35f;
        if (m.HasProperty("_Metallic")) m.SetFloat("_Metallic", metal ? .72f : aguaOVidrio ? .1f : .04f);
        if (m.HasProperty("_Glossiness")) m.SetFloat("_Glossiness", aguaOVidrio ? .92f : metal ? .62f : .24f);
        bool luz = (c.r > .9f && c.g > .55f) || (c.r > .85f && c.g < .25f && c.b < .25f) || (c.g > .8f && c.b > .7f);
        if (luz && m.HasProperty("_EmissionColor"))
        {
            m.EnableKeyword("_EMISSION");
            m.SetColor("_EmissionColor", c * 1.35f);
        }
        matCache[clave] = m;
        return m;
    }

    void AplicarGraficos()
    {
        CrearTexturas();
        QualitySettings.antiAliasing = calidadAlta ? 4 : 2;
        QualitySettings.pixelLightCount = 3;
        QualitySettings.shadows = ShadowQuality.All;
        QualitySettings.shadowDistance = calidadAlta ? 95f : 62f;
        QualitySettings.shadowResolution = calidadAlta ? ShadowResolution.High : ShadowResolution.Medium;
        QualitySettings.shadowCascades = 2;
        QualitySettings.anisotropicFiltering = AnisotropicFiltering.ForceEnable;
        var cielo = Resources.Load<Material>("DHSky");
        if (cielo != null)
        {
            RenderSettings.skybox = cielo;
            if (cielo.HasProperty("_Exposure")) cielo.SetFloat("_Exposure", 1.05f + brillo * .35f);
            if (cielo.HasProperty("_SunSize")) cielo.SetFloat("_SunSize", .055f);
            if (cielo.HasProperty("_AtmosphereThickness")) cielo.SetFloat("_AtmosphereThickness", 1.25f);
            if (cielo.HasProperty("_SkyTint")) cielo.SetColor("_SkyTint", new Color(.42f, .55f, .72f));
            if (cielo.HasProperty("_GroundColor")) cielo.SetColor("_GroundColor", new Color(.32f, .2f, .14f));
        }
        RenderSettings.ambientMode = UnityEngine.Rendering.AmbientMode.Trilight;
        RenderSettings.ambientSkyColor = new Color(.5f, .58f, .68f) * (.65f + brillo * .6f);
        RenderSettings.ambientEquatorColor = new Color(.72f, .5f, .36f) * (.65f + brillo * .6f);
        RenderSettings.ambientGroundColor = new Color(.24f, .2f, .16f) * (.65f + brillo * .6f);
        RenderSettings.reflectionIntensity = .65f;
        if (luzRef != null)
        {
            luzRef.shadows = LightShadows.Soft;
            luzRef.shadowStrength = .82f;
            luzRef.shadowBias = .04f;
            luzRef.shadowNormalBias = .35f;
            luzRef.intensity = 1.15f + brillo * .75f;
        }
        if (camaraObj != null)
        {
            var cam = camaraObj.GetComponent<Camera>();
            cam.clearFlags = RenderSettings.skybox != null ? CameraClearFlags.Skybox : CameraClearFlags.SolidColor;
            cam.allowHDR = true;
            cam.allowMSAA = true;
        }
        AudioListener.volume = sonido ? 1f : 0f;
    }

    AudioClip ClipSintetico(string nombre)
    {
        AudioClip c;
        if (clips.TryGetValue(nombre, out c)) return c;
        int sr = 22050;
        float dur = nombre == "ambiente" ? 4f : nombre == "zombie" ? .8f : nombre == "disparo" ? .22f : .32f;
        int n = Mathf.RoundToInt(sr * dur);
        float[] datos = new float[n];
        var rnd = new System.Random(nombre.GetHashCode());
        float lp = 0f;
        for (int i = 0; i < n; i++)
        {
            float t = i / (float)sr;
            float env = Mathf.Exp(-t * (nombre == "disparo" ? 24f : nombre == "ambiente" ? .25f : 7f));
            float ruido = (float)rnd.NextDouble() * 2f - 1f;
            lp += (ruido - lp) * (nombre == "ambiente" ? .012f : .22f);
            float v = 0f;
            if (nombre == "disparo") v = (ruido * .75f + Mathf.Sin(t * 150f) * .45f) * env;
            else if (nombre == "recarga") v = ((i % 2400 < 90) ? ruido : lp * .15f) * env;
            else if (nombre == "impacto") v = (lp * .9f + Mathf.Sin(t * 90f) * .35f) * env;
            else if (nombre == "zombie") v = (Mathf.Sin(t * (105f + Mathf.Sin(t * 9f) * 28f)) * .42f + lp * .35f) * Mathf.Sin(Mathf.Clamp01(t / dur) * Mathf.PI);
            else if (nombre == "ambiente") v = lp * .5f * (.75f + .25f * Mathf.Sin(t * 1.7f));
            else if (nombre == "ui") v = Mathf.Sin(t * 1250f) * env * .35f;
            else v = lp * env * .5f;
            datos[i] = Mathf.Clamp(v, -.9f, .9f);
        }
        c = AudioClip.Create("DH_" + nombre, n, 1, sr, false);
        c.SetData(datos, 0);
        clips[nombre] = c;
        return c;
    }

    void CrearAudioYParticulas()
    {
        if (audioFx == null)
        {
            audioFx = gameObject.AddComponent<AudioSource>();
            audioFx.playOnAwake = false; audioFx.spatialBlend = 0f; audioFx.volume = .8f;
            audioAmb = gameObject.AddComponent<AudioSource>();
            audioAmb.playOnAwake = false; audioAmb.loop = true; audioAmb.volume = .16f;
            audioAmb.clip = ClipSintetico("ambiente");
            if (sonido) audioAmb.Play();
        }
        if (polvoAmbiente == null)
        {
            var go = new GameObject("PolvoCeniza");
            polvoAmbiente = go.AddComponent<ParticleSystem>();
            var main = polvoAmbiente.main;
            main.loop = true; main.startLifetime = 5f; main.startSpeed = .55f;
            main.startSize = .055f; main.maxParticles = 420;
            main.startColor = new Color(1f, .78f, .55f, .42f);
            main.simulationSpace = ParticleSystemSimulationSpace.World;
            var em = polvoAmbiente.emission; em.rateOverTime = 34f;
            var shape = polvoAmbiente.shape;
            shape.shapeType = ParticleSystemShapeType.Box;
            shape.scale = new Vector3(34f, 7f, 34f);
            var vel = polvoAmbiente.velocityOverLifetime;
            vel.enabled = true;
            vel.x = new ParticleSystem.MinMaxCurve(-.55f);
            vel.z = new ParticleSystem.MinMaxCurve(.22f);
            var rend = go.GetComponent<ParticleSystemRenderer>();
            if (matParticula == null) matParticula = Resources.Load<Material>("DHParticle");
            if (matParticula != null) rend.sharedMaterial = matParticula;
            rend.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
            polvoAmbiente.Play();
        }
    }

    void Sonido(string nombre, float volumen = .8f, float tono = 1f)
    {
        if (!sonido || audioFx == null) return;
        audioFx.pitch = tono;
        audioFx.PlayOneShot(ClipSintetico(nombre), volumen);
    }

    void Efecto(Vector3 pos, Color color, int cantidad, float velocidad, float tamano = .09f)
    {
        var go = new GameObject("Efecto");
        go.transform.position = pos;
        var ps = go.AddComponent<ParticleSystem>();
        var main = ps.main;
        main.loop = false; main.duration = .45f; main.startLifetime = .55f;
        main.startSpeed = velocidad; main.startSize = tamano; main.maxParticles = cantidad;
        main.startColor = color; main.gravityModifier = .55f;
        main.simulationSpace = ParticleSystemSimulationSpace.World;
        var em = ps.emission; em.rateOverTime = 0f;
        em.SetBursts(new[] { new ParticleSystem.Burst(0f, (short)cantidad) });
        var shape = ps.shape; shape.shapeType = ParticleSystemShapeType.Sphere; shape.radius = .12f;
        var rend = go.GetComponent<ParticleSystemRenderer>();
        if (matParticula == null) matParticula = Resources.Load<Material>("DHParticle");
        if (matParticula != null) rend.sharedMaterial = matParticula;
        rend.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
        ps.Play();
        Destroy(go, 1.4f);
    }

    void Trazadora(Vector3 desde, Vector3 hasta, Color color)
    {
        var go = new GameObject("Trazadora");
        var lr = go.AddComponent<LineRenderer>();
        lr.positionCount = 2;
        lr.SetPosition(0, desde); lr.SetPosition(1, hasta);
        lr.startWidth = .035f; lr.endWidth = .012f;
        lr.useWorldSpace = true;
        if (matParticula == null) matParticula = Resources.Load<Material>("DHParticle");
        if (matParticula != null) lr.sharedMaterial = matParticula;
        lr.startColor = color; lr.endColor = new Color(color.r, color.g, color.b, 0f);
        lr.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
        trazadoras.Add(lr); trazadoraT.Add(.09f);
    }

    void ActualizarEfectos()
    {
        for (int i = trazadoras.Count - 1; i >= 0; i--)
        {
            trazadoraT[i] -= Time.deltaTime;
            if (trazadoraT[i] <= 0f || trazadoras[i] == null)
            {
                if (trazadoras[i] != null) Destroy(trazadoras[i].gameObject);
                trazadoras.RemoveAt(i); trazadoraT.RemoveAt(i);
            }
        }
        if (polvoAmbiente != null && jugador != null)
            polvoAmbiente.transform.position = jugador.transform.position + Vector3.up * 3.2f;
        danoFlash = Mathf.Max(0f, danoFlash - Time.deltaTime * 1.8f);
        if (screen == Pantalla.Partida && !cargandoPartida)
        {
            tiempoPartida += Time.deltaTime;
            gruñidoT -= Time.deltaTime;
            if (gruñidoT <= 0f && zombies.Count > 0)
            {
                gruñidoT = Random.Range(3.5f, 8f);
                Sonido("zombie", .32f, Random.Range(.82f, 1.18f));
            }
        }
    }

    bool LineaBloqueada(Vector3 desde, Vector3 hasta)
    {
        Vector3 d = hasta - desde;
        float dist = d.magnitude;
        if (dist < .01f) return false;
        d /= dist;
        foreach (var s in solidos)
        {
            if (s.max.y < .55f) continue;
            float tmin = 0f, tmax = dist;
            bool ok = true;
            for (int eje = 0; eje < 3; eje++)
            {
                float o = desde[eje], dir = d[eje], lo = s.min[eje], hi = s.max[eje];
                if (Mathf.Abs(dir) < .0001f)
                {
                    if (o < lo || o > hi) { ok = false; break; }
                }
                else
                {
                    float t1 = (lo - o) / dir, t2 = (hi - o) / dir;
                    if (t1 > t2) { float tmp = t1; t1 = t2; t2 = tmp; }
                    tmin = Mathf.Max(tmin, t1); tmax = Mathf.Min(tmax, t2);
                    if (tmin > tmax) { ok = false; break; }
                }
            }
            if (ok && tmin > .4f && tmin < dist - .35f) return true;
        }
        return false;
    }

    void LimpiarZombies()
    {
        foreach (var z in zombies) if (z != null) Destroy(z);
        zombies.Clear(); zombieVida.Clear(); zombieMuerte.Clear(); zombieFase.Clear();
        zombieExtremidades.Clear(); zombieGolpe.Clear(); zombieAtaque.Clear();
        visionNocturna = false;
        RenderSettings.fogDensity = .008f;
    }

    void InteractuarMapa(Vector3 p)
    {
        foreach (var cf in cofresPos)
        {
            string clave = Mathf.RoundToInt(cf.x) + "," + Mathf.RoundToInt(cf.z);
            if (Vector3.Distance(p, cf) < 3.2f)
            {
                if (cofresAbiertos.Contains(clave)) { aviso = "Ese cofre ya está abierto"; return; }
                cofresAbiertos.Add(clave);
                municion = Armamento.Stats[arma].cargador;
                vida = Mathf.Min(100f, vida + 25f);
                aviso = "Cofre abierto: munición completa y +25 de vida";
                Efecto(cf + Vector3.up, new Color(1f, .78f, .2f, .95f), 30, 2.6f, .08f);
                Sonido("ui", .75f, 1.2f);
                return;
            }
        }
        if (Vector3.Distance(p, new Vector3(0, 0, 16)) < 9f)
        {
            vida = Mathf.Min(100f, vida + 35f);
            municion = Armamento.Stats[arma].cargador;
            aviso = "Estación de la base: vida y munición restauradas";
            Sonido("ui", .65f, 1.05f);
            return;
        }
        aviso = "Acércate a un cofre dorado o a la base y pulsa E / ABRIR";
    }

    void DetallePersonajeExtra()
    {
        if (cuerpo == null) return;
        Color ropa = paleta[personaje, 0], acento = paleta[personaje, 3];
        Color cuero = new Color(.24f, .15f, .09f), metal = new Color(.16f, .17f, .19f);
        // costuras, bolsillos, correas, rodilleras, guantes y suelas
        foreach (var sx in new[] { -1f, 1f })
        {
            Parte(PrimitiveType.Cube, cuerpo.transform, new Vector3(sx * .17f, .62f, .16f), new Vector3(.25f, .3f, .06f), acento);
            Parte(PrimitiveType.Cube, cuerpo.transform, new Vector3(sx * .17f, .2f, .14f), new Vector3(.24f, .18f, .05f), metal);
            Parte(PrimitiveType.Cube, cuerpo.transform, new Vector3(sx * .17f, .025f, .1f), new Vector3(.3f, .05f, .5f), new Color(.04f, .04f, .05f));
            Parte(PrimitiveType.Cube, cuerpo.transform, new Vector3(sx * .34f, 1.34f, .1f), new Vector3(.18f, .2f, .24f), ropa);
        }
        Parte(PrimitiveType.Cube, cuerpo.transform, new Vector3(0, 1.18f, .24f), new Vector3(.5f, .08f, .04f), cuero, new Vector3(0, 0, -24));
        Parte(PrimitiveType.Cube, cuerpo.transform, new Vector3(-.16f, 1.02f, .24f), new Vector3(.18f, .22f, .06f), cuero);
        Parte(PrimitiveType.Cube, cuerpo.transform, new Vector3(.18f, 1.04f, .24f), new Vector3(.15f, .18f, .06f), metal);
        for (int i = 0; i < 5; i++)
            Parte(PrimitiveType.Cylinder, cuerpo.transform, new Vector3(-.2f + i * .1f, .88f, .23f), new Vector3(.035f, .09f, .035f), new Color(.85f, .62f, .18f));
        if (rifleObj != null)
        {
            // riel, tornillos, mira, gatillo, guardamanos ventilado y bocacha
            Parte(PrimitiveType.Cube, rifleObj.transform, new Vector3(.18f, .1f, 0), new Vector3(.62f, .045f, .1f), metal);
            for (int i = 0; i < 6; i++)
                Parte(PrimitiveType.Cube, rifleObj.transform, new Vector3(-.05f + i * .1f, .135f, 0), new Vector3(.035f, .035f, .12f), new Color(.3f, .31f, .34f));
            for (int i = 0; i < 4; i++)
                Parte(PrimitiveType.Cylinder, rifleObj.transform, new Vector3(.3f + i * .11f, 0, .075f), new Vector3(.035f, .02f, .035f), new Color(.05f, .05f, .06f), new Vector3(90, 0, 0));
            Parte(PrimitiveType.Cylinder, rifleObj.transform, new Vector3(.82f, .02f, 0), new Vector3(.075f, .14f, .075f), metal, new Vector3(0, 0, 90));
            Parte(PrimitiveType.Cube, rifleObj.transform, new Vector3(-.16f, -.14f, 0), new Vector3(.16f, .16f, .045f), metal);
            Parte(PrimitiveType.Cube, rifleObj.transform, new Vector3(-.28f, -.18f, 0), new Vector3(.09f, .24f, .09f), cuero, new Vector3(0, 0, 18));
            if (arma != 1 && arma != 8)
            {
                Parte(PrimitiveType.Cylinder, rifleObj.transform, new Vector3(.16f, .2f, 0), new Vector3(.07f, .24f, .07f), metal, new Vector3(0, 0, 90));
                Parte(PrimitiveType.Sphere, rifleObj.transform, new Vector3(.29f, .2f, 0), new Vector3(.035f, .055f, .055f), new Color(.25f, .75f, .95f));
            }
        }
    }
}
