using System.Collections;
using System.Collections.Generic;
using UnityEngine;

// Ciudad zombie de 1000 km2 (31.623 m x 31.623 m) con 1700 objetos.
// Uso: crear una escena nueva, añadir este script a un GameObject vacio y dar Play.
// Tambien se puede generar en el editor: clic derecho en el componente > "Generar ciudad".
public class GeneradorCiudad1000km : MonoBehaviour
{
    const float Lado = 31623f;          // raiz de 1.000.000.000 m2 = 1000 km2
    const float Mitad = Lado / 2f;
    const int Semilla = 1337;           // la misma semilla siempre genera la misma ciudad
    const float TamanoChunk = 500f;     // zonas de 500 m: la vista descarta mejor lo que no se ve

    public bool generarAlIniciar = true;

    enum Tipo
    {
        Edificio, Casa, Coche, Arbol, Farola, Barricada, Contenedor, Escombro,
        Camion, Gasolinera, Senal, Valla, Autobus, Torre, Control
    }

    // Tipo, cantidad, radio minimo y maximo desde el centro (metros). Suma total: 1700.
    static readonly (Tipo tipo, int n, float rMin, float rMax)[] Plan =
    {
        (Tipo.Edificio,    260,   300,  4500),  // centro urbano denso
        (Tipo.Casa,        220,  2500, 11000),  // barrios residenciales
        (Tipo.Coche,       240,   150,  9000),  // coches abandonados en calles y carreteras
        (Tipo.Arbol,       220,   400, 15000),  // arbolado en parques y campo
        (Tipo.Farola,      150,   200,  6000),  // farolas de calles
        (Tipo.Barricada,    90,   300,  2500),  // barricadas del ejercito o de supervivientes
        (Tipo.Contenedor,   60,   200,  4000),  // contenedores de basura
        (Tipo.Escombro,    200,   100,  6000),  // escombros y restos de derrumbes
        (Tipo.Camion,       60,  1500, 15000),  // camiones en carreteras
        (Tipo.Gasolinera,   20,  4000, 15000),  // gasolineras
        (Tipo.Senal,        70,  1000, 15000),  // señales de trafico
        (Tipo.Valla,        60,  2000, 15000),  // vallas y cercas
        (Tipo.Autobus,      20,  2000, 12000),  // autobuses abandonados
        (Tipo.Torre,        10,  6000, 15000),  // torres de agua
        (Tipo.Control,      20,  8000, 15000),  // puestos de control
    };

    // Paleta apocaliptica: colores apagados, con ventanas encendidas como unico punto calido
    static readonly Color Gris = new Color(.32f, .33f, .35f);
    static readonly Color Ladrillo = new Color(.42f, .25f, .20f);
    static readonly Color Beige = new Color(.60f, .55f, .45f);
    static readonly Color Cristal = new Color(.20f, .30f, .36f);
    static readonly Color Acero = new Color(.35f, .38f, .42f);
    static readonly Color AceroOscuro = new Color(.18f, .17f, .16f);
    static readonly Color Hormigon = new Color(.45f, .44f, .42f);
    static readonly Color Tejado = new Color(.18f, .16f, .15f);
    static readonly Color VentanaCalida = new Color(1f, .72f, .30f);
    static readonly Color VentanaFria = new Color(.50f, .80f, .88f);
    static readonly Color Madera = new Color(.35f, .24f, .14f);
    static readonly Color Tronco = new Color(.25f, .18f, .12f);
    static readonly Color HojaVerde = new Color(.22f, .33f, .20f);
    static readonly Color HojaSeca = new Color(.45f, .38f, .18f);
    static readonly Color Oxido = new Color(.45f, .24f, .15f);
    static readonly Color RojoOxido = new Color(.50f, .14f, .12f);
    static readonly Color AzulDesvaido = new Color(.18f, .30f, .50f);
    static readonly Color BlancoSucio = new Color(.78f, .76f, .70f);
    static readonly Color GrisCoche = new Color(.40f, .41f, .43f);
    static readonly Color VerdeMilitar = new Color(.26f, .30f, .20f);
    static readonly Color Amarillo = new Color(.70f, .55f, .18f);
    static readonly Color SenalVerde = new Color(.15f, .35f, .20f);
    static readonly Color SenalAzul = new Color(.15f, .25f, .45f);
    static readonly Color SenalBlanca = new Color(.85f, .85f, .82f);
    static readonly Color Rojo = new Color(.70f, .15f, .12f);
    static readonly Color Malla = new Color(.45f, .46f, .46f);
    static readonly Color Piedra = new Color(.42f, .40f, .36f);

    readonly Dictionary<Color, Material> materiales = new Dictionary<Color, Material>();
    Material baseMat;
    System.Random rnd;

    void Start()
    {
        if (generarAlIniciar) Generar();
    }

    [ContextMenu("Generar ciudad")]
    public void Generar()
    {
        Limpiar();
        baseMat = Resources.Load<Material>("DHUnlit");
        if (baseMat == null)
            baseMat = new Material(Shader.Find("Universal Render Pipeline/Lit") ?? Shader.Find("Standard"));

        rnd = new System.Random(Semilla);
        var raiz = new GameObject("CiudadZombie").transform;
        var conteo = new Dictionary<Tipo, int>();

        foreach (var p in Plan)
        {
            for (int i = 0; i < p.n; i++)
            {
                Vector3 pos = PosicionAleatoria(p.rMin, p.rMax);
                Transform chunk = ChunkPara(raiz, pos);
                Construir(p.tipo, chunk, pos);
                conteo[p.tipo] = conteo.GetValueOrDefault(p.tipo) + 1;
            }
        }


        int total = 0;
        foreach (var v in conteo.Values) total += v;
        Debug.Log($"Ciudad generada: {total} objetos en {Lado * Lado / 1e6f:0} km2");
    }

    // Generacion por partes: no congela al dar INICIAR en telefono/WebGL.
    public IEnumerator GenerarCoroutine()
    {
        Limpiar();
        baseMat = Resources.Load<Material>("DHUnlit");
        if (baseMat == null) baseMat = new Material(Shader.Find("Universal Render Pipeline/Lit") ?? Shader.Find("Standard"));
        rnd = new System.Random(Semilla);
        var raiz = new GameObject("CiudadZombie").transform;
        int hechos = 0;
        foreach (var p in Plan)
            for (int i = 0; i < p.n; i++)
            {
                Vector3 pos = PosicionAleatoria(p.rMin, p.rMax);
                Construir(p.tipo, ChunkPara(raiz, pos), pos);
                if (++hechos % 35 == 0) yield return null;
            }
    }

    // ---------- Colocacion ----------

    void Limpiar()
    {
        var viejo = GameObject.Find("CiudadZombie");
        if (viejo) Borrar(viejo);
        materiales.Clear();
    }

    Vector3 PosicionAleatoria(float rMin, float rMax)
    {
        float ang = R() * Mathf.PI * 2f;
        float r = Mathf.Lerp(rMin, rMax, Mathf.Sqrt(R()));
        float x = Mathf.Clamp(Mathf.Cos(ang) * r, -Mitad + 50, Mitad - 50);
        float z = Mathf.Clamp(Mathf.Sin(ang) * r, -Mitad + 50, Mitad - 50);
        return new Vector3(x, 0, z);
    }

    Transform ChunkPara(Transform raiz, Vector3 p)
    {
        int cx = Mathf.FloorToInt((p.x + Mitad) / TamanoChunk);
        int cz = Mathf.FloorToInt((p.z + Mitad) / TamanoChunk);
        string nombre = "Chunk_" + cx + "_" + cz;
        Transform t = raiz.Find(nombre);
        if (t == null)
        {
            t = new GameObject(nombre).transform;
            t.SetParent(raiz, false);
        }
        return t;
    }

    void Construir(Tipo t, Transform chunk, Vector3 pos)
    {
        var o = new GameObject(t.ToString()).transform;
        o.SetParent(chunk, false);
        o.localPosition = pos;
        o.localRotation = Quaternion.Euler(0, R() * 360f, 0);

        switch (t)
        {
            case Tipo.Edificio: Edificio(o); break;
            case Tipo.Casa: Casa(o); break;
            case Tipo.Coche: Coche(o); break;
            case Tipo.Arbol: Arbol(o); break;
            case Tipo.Farola: Farola(o); break;
            case Tipo.Barricada: Barricada(o); break;
            case Tipo.Contenedor: Contenedor(o); break;
            case Tipo.Escombro: Escombro(o); break;
            case Tipo.Camion: Camion(o); break;
            case Tipo.Gasolinera: Gasolinera(o); break;
            case Tipo.Senal: Senal(o); break;
            case Tipo.Valla: Valla(o); break;
            case Tipo.Autobus: Autobus(o); break;
            case Tipo.Torre: Torre(o); break;
            case Tipo.Control: Control(o); break;
        }

        AnadirLOD(o);
    }

    // LOD en tres niveles: detalle completo de cerca, mitad de piezas a media
    // distancia y solo la silueta principal de lejos. Por debajo del ultimo umbral
    // el objeto deja de dibujarse (distancia + frustum culling por objeto).
    void AnadirLOD(Transform o)
    {
        var rends = o.GetComponentsInChildren<Renderer>();
        if (rends.Length < 2) return;

        int mitad = Mathf.Max(1, rends.Length / 2);
        var medio = new Renderer[mitad];
        for (int i = 0; i < mitad; i++) medio[i] = rends[i];

        var grupo = o.gameObject.AddComponent<LODGroup>();
        grupo.SetLODs(new LOD[]
        {
            new LOD(0.06f, rends),
            new LOD(0.02f, medio),
            new LOD(0.006f, new Renderer[] { rends[0] })
        });
        grupo.RecalculateBounds();
    }

    // ---------- Edificios y casas ----------

    void Edificio(Transform o)
    {
        float w = R(12, 28), d = R(12, 26), h = R(12, 70);
        Color fachada = Elige(Gris, Ladrillo, Beige, Cristal);
        Pieza(PrimitiveType.Cube, o, new Vector3(0, h / 2, 0), new Vector3(w, h, d), fachada, true);
        Pieza(PrimitiveType.Cube, o, new Vector3(0, h + .3f, 0), new Vector3(w + .6f, .6f, d + .6f), Tejado, false);
        Pieza(PrimitiveType.Cube, o, new Vector3(0, 1.1f, d / 2 + .03f), new Vector3(2.2f, 2.2f, .1f), AceroOscuro, false);
        // detalles de azotea: unidades de aire acondicionado y antenas
        if (R() < .6f)
            Pieza(PrimitiveType.Cube, o, new Vector3(R(-w / 3, w / 3), h + 1f, R(-d / 3, d / 3)), new Vector3(2.2f, 1.6f, 1.8f), Acero, true);
        if (R() < .4f)
            Pieza(PrimitiveType.Cylinder, o, new Vector3(R(-w / 3, w / 3), h + 3.5f, R(-d / 3, d / 3)), new Vector3(.05f, 2.5f, .05f), AceroOscuro, false);

        int pisos = Mathf.Min((int)(h / 3.5f), 16);
        for (int p = 1; p < pisos; p++)
        {
            float y = 1.5f + p * 3.5f;
            Color luz = R() < .35f ? VentanaCalida : VentanaFria;
            Pieza(PrimitiveType.Cube, o, new Vector3(0, y, d / 2 + .02f), new Vector3(w * .8f, 1.3f, .05f), luz, false);
            Pieza(PrimitiveType.Cube, o, new Vector3(0, y, -d / 2 - .02f), new Vector3(w * .8f, 1.3f, .05f), Elige(luz, Cristal), false);
        }
    }

    void Casa(Transform o)
    {
        float w = R(8, 12), d = R(6, 9), h = R(3, 4.5f);
        Color pared = Elige(Beige, Ladrillo, BlancoSucio, VerdeMilitar);
        Pieza(PrimitiveType.Cube, o, new Vector3(0, h / 2, 0), new Vector3(w, h, d), pared, true);
        // tejado a dos aguas
        Pieza(PrimitiveType.Cube, o, new Vector3(-w / 4, h + .6f, 0), new Vector3(w * .6f, .15f, d + .6f), Tejado, false, new Vector3(0, 0, 30));
        Pieza(PrimitiveType.Cube, o, new Vector3(w / 4, h + .6f, 0), new Vector3(w * .6f, .15f, d + .6f), Tejado, false, new Vector3(0, 0, -30));
        Pieza(PrimitiveType.Cube, o, new Vector3(0, 1, d / 2 + .03f), new Vector3(.9f, 2, .06f), Madera, false);
        Pieza(PrimitiveType.Cube, o, new Vector3(w * .3f, 1.8f, d / 2 + .03f), new Vector3(1f, 1f, .05f), Elige(VentanaCalida, VentanaFria), false);
        Pieza(PrimitiveType.Cube, o, new Vector3(-w * .3f, 1.8f, d / 2 + .03f), new Vector3(1f, 1f, .05f), Elige(VentanaCalida, Cristal), false);
        if (R() < .4f)
            Pieza(PrimitiveType.Cube, o, new Vector3(w * .3f, h + 1.2f, -d * .2f), new Vector3(.8f, 1.6f, .8f), Ladrillo, false);
    }

    // ---------- Vehiculos ----------

    void Coche(Transform o)
    {
        Color carroceria = R() < .3f ? Oxido : Elige(RojoOxido, AzulDesvaido, BlancoSucio, GrisCoche, VerdeMilitar);
        Pieza(PrimitiveType.Cube, o, new Vector3(0, .55f, 0), new Vector3(1.8f, .6f, 4f), carroceria, true);
        Pieza(PrimitiveType.Cube, o, new Vector3(0, 1.1f, -.3f), new Vector3(1.6f, .55f, 2f), Cristal, false);
        foreach (float x in new[] { -.85f, .85f })
            foreach (float z in new[] { -1.3f, 1.3f })
                Pieza(PrimitiveType.Cylinder, o, new Vector3(x, .35f, z), new Vector3(.7f, .22f, .7f), AceroOscuro, false, new Vector3(0, 0, 90));
    }

    void Camion(Transform o)
    {
        Color cabina = Elige(BlancoSucio, RojoOxido, AzulDesvaido);
        Pieza(PrimitiveType.Cube, o, new Vector3(0, 1.6f, -5), new Vector3(2.6f, 2.4f, 2.6f), cabina, true);
        Pieza(PrimitiveType.Cube, o, new Vector3(0, 2.0f, -6.31f), new Vector3(2.2f, 1f, .05f), Cristal, false);
        Pieza(PrimitiveType.Cube, o, new Vector3(0, 1.9f, 2.5f), new Vector3(2.7f, 3.2f, 9f), Elige(Acero, BlancoSucio, Oxido), true);
        foreach (float x in new[] { -1.2f, 1.2f })
            foreach (float z in new[] { -5f, 2.5f })
                Pieza(PrimitiveType.Cylinder, o, new Vector3(x, .5f, z), new Vector3(1f, .28f, 1f), AceroOscuro, false, new Vector3(0, 0, 90));
    }

    void Autobus(Transform o)
    {
        Color color = Elige(Amarillo, BlancoSucio);
        Pieza(PrimitiveType.Cube, o, new Vector3(0, 1.7f, 0), new Vector3(2.6f, 3.2f, 11f), color, true);
        foreach (float x in new[] { -1.31f, 1.31f })
            Pieza(PrimitiveType.Cube, o, new Vector3(x, 2.3f, 0), new Vector3(.05f, 1.1f, 9f), Cristal, false);
        Pieza(PrimitiveType.Cube, o, new Vector3(0, 2.3f, 5.52f), new Vector3(2.3f, 1.1f, .05f), Cristal, false);
    }

    // ---------- Naturaleza y mobiliario urbano ----------

    void Arbol(Transform o)
    {
        float h = R(4, 9);
        Pieza(PrimitiveType.Cylinder, o, new Vector3(0, h * .35f, 0), new Vector3(.35f, h * .35f, .35f), Tronco, false);
        float c = R(2.2f, 3.8f);
        Pieza(PrimitiveType.Sphere, o, new Vector3(0, h * .75f, 0), Vector3.one * c, Elige(HojaVerde, HojaSeca), false);
    }

    void Farola(Transform o)
    {
        Pieza(PrimitiveType.Cylinder, o, new Vector3(0, 2.2f, 0), new Vector3(.09f, 2.2f, .09f), AceroOscuro, false);
        Pieza(PrimitiveType.Cube, o, new Vector3(.35f, 4.4f, 0), new Vector3(.7f, .08f, .08f), AceroOscuro, false);
        Pieza(PrimitiveType.Sphere, o, new Vector3(.7f, 4.3f, 0), Vector3.one * .42f, VentanaCalida, false);
    }

    void Barricada(Transform o)
    {
        Color c = Elige(Madera, Oxido, Acero);
        for (int i = 0; i < 3; i++)
            Pieza(PrimitiveType.Cube, o, new Vector3(0, .6f + i * .35f, 0), new Vector3(2.4f, .12f, .12f), c, true, new Vector3(0, 0, R(-25, 25)));
    }

    void Contenedor(Transform o)
    {
        Color c = Elige(AzulDesvaido, VerdeMilitar, Oxido);
        Pieza(PrimitiveType.Cube, o, new Vector3(0, 1.3f, 0), new Vector3(2.4f, 2.6f, 6f), c, true);
        Pieza(PrimitiveType.Cube, o, new Vector3(0, 2.65f, 0), new Vector3(2.5f, .08f, 6.1f), AceroOscuro, false);
    }

    void Escombro(Transform o)
    {
        int n = 1 + rnd.Next(3);
        for (int i = 0; i < n; i++)
            Pieza(PrimitiveType.Cube, o, new Vector3(R(-1, 1), R(.2f, .5f), R(-1, 1)),
                  new Vector3(R(.6f, 1.6f), R(.4f, 1f), R(.6f, 1.4f)), Piedra, false, new Vector3(R(0, 30), R(0, 360), R(0, 20)));
    }

    void Gasolinera(Transform o)
    {
        Pieza(PrimitiveType.Cube, o, new Vector3(0, 4.6f, 0), new Vector3(12, .6f, 12), BlancoSucio, true);
        foreach (float x in new[] { -4.5f, 4.5f })
            foreach (float z in new[] { -4.5f, 4.5f })
                Pieza(PrimitiveType.Cylinder, o, new Vector3(x, 2.3f, z), new Vector3(.3f, 2.3f, .3f), Acero, false);
        Pieza(PrimitiveType.Cube, o, new Vector3(0, .7f, 0), new Vector3(2.2f, 1.4f, 1f), Rojo, true);
        Pieza(PrimitiveType.Cube, o, new Vector3(0, 2.5f, 14), new Vector3(14, 5, 6), Beige, true);
        Pieza(PrimitiveType.Cube, o, new Vector3(0, 2.2f, 11.02f), new Vector3(10, 2.2f, .05f), Cristal, false);
    }

    void Senal(Transform o)
    {
        Pieza(PrimitiveType.Cylinder, o, new Vector3(0, 1.8f, 0), new Vector3(.07f, 1.8f, .07f), Acero, false);
        Pieza(PrimitiveType.Cube, o, new Vector3(0, 3.4f, 0), new Vector3(1.4f, .9f, .06f), Elige(SenalVerde, SenalAzul, SenalBlanca), false);
    }

    void Valla(Transform o)
    {
        for (int i = 0; i < 5; i++)
            Pieza(PrimitiveType.Cylinder, o, new Vector3(i * 2.2f - 4.4f, .9f, 0), new Vector3(.08f, .9f, .08f), Madera, false);
        Pieza(PrimitiveType.Cube, o, new Vector3(0, 1.3f, 0), new Vector3(10, .9f, .05f), Malla, false);
    }

    void Torre(Transform o)
    {
        foreach (float x in new[] { -1.6f, 1.6f })
            foreach (float z in new[] { -1.6f, 1.6f })
                Pieza(PrimitiveType.Cylinder, o, new Vector3(x, 4f, z), new Vector3(.18f, 4f, .18f), Acero, false);
        Pieza(PrimitiveType.Cylinder, o, new Vector3(0, 9.5f, 0), new Vector3(2.5f, 1.6f, 2.5f), Oxido, true);
        Pieza(PrimitiveType.Cylinder, o, new Vector3(0, 11.3f, 0), new Vector3(1.3f, .3f, 1.3f), Acero, false);
    }

    void Control(Transform o)
    {
        Pieza(PrimitiveType.Cube, o, new Vector3(-3.2f, 1, 0), new Vector3(1.6f, 2, 1.6f), Hormigon, true);
        Pieza(PrimitiveType.Cube, o, new Vector3(3.2f, 1, 0), new Vector3(1.6f, 2, 1.6f), Hormigon, true);
        Pieza(PrimitiveType.Cube, o, new Vector3(0, 1.2f, 0), new Vector3(6, .18f, .18f), Elige(Rojo, BlancoSucio), true);
        Pieza(PrimitiveType.Cube, o, new Vector3(-4.6f, 1.4f, -3.5f), new Vector3(2.6f, 2.8f, 2.6f), Beige, true);
    }

    // ---------- Utilidades ----------

    // Crea una pieza primitiva, le asigna color y opcionalmente quita su collider
    void Pieza(PrimitiveType tipo, Transform padre, Vector3 pos, Vector3 escala, Color color, bool colision, Vector3 rot = default)
    {
        var g = GameObject.CreatePrimitive(tipo);
        g.transform.SetParent(padre, false);
        g.transform.localPosition = pos;
        g.transform.localScale = escala;
        g.transform.localRotation = Quaternion.Euler(rot);
        var rr=g.GetComponent<Renderer>(); rr.sharedMaterial = Mat(color); rr.shadowCastingMode=UnityEngine.Rendering.ShadowCastingMode.Off; rr.receiveShadows=false;
        if (!colision)
        {
            var c = g.GetComponent<Collider>();
            if (c) Borrar(c);
        }
    }

    Material Mat(Color c)
    {
        if (!materiales.TryGetValue(c, out Material m))
        {
            m = new Material(baseMat) { color = c };
            materiales[c] = m;
        }
        return m;
    }

    static void Borrar(Object o)
    {
        if (Application.isPlaying) Destroy(o);
        else DestroyImmediate(o);
    }

    float R() => (float)rnd.NextDouble();
    float R(float a, float b) => Mathf.Lerp(a, b, R());
    Color Elige(params Color[] c) => c[rnd.Next(c.Length)];
}
