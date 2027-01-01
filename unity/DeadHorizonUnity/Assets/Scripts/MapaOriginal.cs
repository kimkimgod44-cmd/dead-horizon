using System.Collections.Generic;
using UnityEngine;

// Mapa original de la pagina principal (v212), recreado en Unity solo para
// la web de pruebas. Fuentes en lectura: js/terrain.js (1920x1920, calles
// cada 160 m, relieve fuera del centro), js/world.js (distritos por sector
// de 160 m, zonas y spawns), js/landmarks.js (Aeropuerto en 480,-520 y
// Base Militar en -520,520 con sus medidas) y js/bases.js (Base Central
// 0,16; Refugio Alpha 24,24; Bravo -132,96; Charlie 176,-72).
// Es el UNICO mapa del juego Unity: no hay selector ni otros mapas.
public partial class DeadHorizon
{
    GameObject lobbyRoot, mapaRoot;
    List<Bounds> solidos = new List<Bounds>();
    List<int> solidoSector = new List<int>();
    int sectorActual = -1;
    List<GameObject> sectores = new List<GameObject>();
    List<Vector3> sectorCentros = new List<Vector3>();
    List<Vector3> cofresPos = new List<Vector3>();
    List<Vector3> refugiosPos = new List<Vector3>();
    bool mapaCreado = false;
    float sectorTimer = 0f;
    int objetosMapa = 0;

    static readonly Vector3[] SpawnsOriginales = {
        new Vector3(-28,0,-42), new Vector3(30,0,-35), new Vector3(-44,0,21),
        new Vector3(49,0,31), new Vector3(-12,0,55), new Vector3(18,0,-62),
        new Vector3(-79,0,-10), new Vector3(82,0,9), new Vector3(-24,0,-92),
        new Vector3(38,0,84)
    };

    string ZonaOriginal(Vector3 p)
    {
        if (Vector3.Distance(new Vector3(p.x,0,p.z), new Vector3(480,0,-520)) < 240f) return "AEROPUERTO · ZONA RESTRINGIDA";
        if (Vector3.Distance(new Vector3(p.x,0,p.z), new Vector3(-520,0,520)) < 180f) return "BASE MILITAR";
        float d = Mathf.Sqrt(p.x*p.x + p.z*p.z);
        if (d < 230f) return "CENTRO URBANO";
        if (p.x < -280f && p.z > 100f) return "DISTRITO INDUSTRIAL";
        if (d > 620f) return "BOSQUE PERIFÉRICO";
        return "AFUERAS";
    }

    void Solido(float x, float z, float w, float d, float h)
    { solidos.Add(new Bounds(new Vector3(x, h/2f, z), new Vector3(w, h, d))); solidoSector.Add(sectorActual); }

    GameObject Caja(Transform padre, float x, float yBase, float z, float w, float h, float d, Color c, float rotY = 0f)
    {
        objetosMapa++;
        return Parte(PrimitiveType.Cube, padre, new Vector3(x, yBase + h/2f, z),
                     new Vector3(w, h, d), c, new Vector3(0, rotY, 0));
    }
    GameObject Cil(Transform padre, float x, float yBase, float z, float r, float h, Color c, Vector3 rot = default(Vector3))
    {
        objetosMapa++;
        return Parte(PrimitiveType.Cylinder, padre, new Vector3(x, yBase + h/2f, z),
                     new Vector3(r*2f, h/2f, r*2f), c, rot);
    }
    GameObject Esf(Transform padre, float x, float y, float z, float s, Color c)
    {
        objetosMapa++;
        return Parte(PrimitiveType.Sphere, padre, new Vector3(x, y, z), Vector3.one*s, c);
    }

    // Edificio macizo con techo, ventanas y puerta pintada; colisionador
    // ajustado a su huella exacta.
    void Edificio(Transform padre, float x, float z, float w, float d, float h, Color pared, Color techo)
    {
        Caja(padre, x, 0, z, w, h, d, pared);
        Caja(padre, x, h, z, w + .8f, .5f, d + .8f, techo);
        int pisos = Mathf.Max(1, (int)(h / 3.2f));
        int cols = Mathf.Max(2, (int)(w / 3.4f));
        for (int f = 0; f < pisos; f++)
            for (int i = 0; i < cols; i++)
            {
                float vx = x - w/2f + (i + .5f) * (w / cols);
                Color vidrio = ((f + i) % 3 == 0) ? new Color(1f,.72f,.3f) : new Color(.45f,.65f,.72f);
                Caja(padre, vx, 1.55f + f*3.2f, z - d/2f - .04f, 1.3f, 1.6f, .1f, new Color(.16f,.16f,.17f));
                Caja(padre, vx, 1.6f + f*3.2f, z - d/2f - .08f, 1.1f, 1.4f, .12f, ((f*7+i)%5==0)?new Color(.08f,.1f,.12f):vidrio);
                Caja(padre, vx, 1.55f + f*3.2f, z + d/2f + .04f, 1.3f, 1.6f, .1f, new Color(.16f,.16f,.17f));
                Caja(padre, vx, 1.6f + f*3.2f, z + d/2f + .08f, 1.1f, 1.4f, .12f, vidrio);
            }
        Caja(padre, x, 0, z - d/2f - .07f, 1.5f, 2.4f, .14f, new Color(.22f,.13f,.07f));
        // detalle anti-basico: cornisa, zocalo, toldo, aire acondicionado, grietas y grafiti
        Caja(padre, x, h - .45f, z, w + 1.1f, .35f, d + 1.1f, new Color(.24f,.23f,.21f));
        Caja(padre, x, 0, z - d/2f - .12f, w + .25f, .85f, .24f, new Color(.2f,.19f,.17f));
        Caja(padre, x, 2.55f, z - d/2f - .75f, 3.4f, .16f, 1.5f, new Color(.62f,.24f,.16f));
        Caja(padre, x + w/4f, h + .5f, z, 2.4f, 1.1f, 1.8f, new Color(.42f,.45f,.47f));
        Caja(padre, x - w/3f, h + .5f, z + d/5f, 1.2f, 2.2f, 1.2f, new Color(.36f,.34f,.3f));
        for (int g = 0; g < 3; g++)
            Caja(padre, x - w/2f + 1f + g * (w/3f), .8f + g * 1.3f, z - d/2f - .1f, .16f, 2.6f, .08f, new Color(.12f,.11f,.1f), g * 7f);
        Caja(padre, x - w/4f, 1f, z - d/2f - .11f, w/2.4f, .55f, .07f, new Color(.72f,.28f,.42f));
        Caja(padre, x + w/4f, 1.65f, z - d/2f - .11f, w/3.2f, .4f, .07f, new Color(.2f,.62f,.68f));
        Solido(x, z, w, d, h + .5f);
    }

    // Edificio con interior real: paredes con hueco de puerta transitable,
    // suelo, techo y cajas/cofre dentro. Colisionador por segmento de pared.
    void EdificioInterior(Transform padre, float x, float z, float w, float d, float h, Color pared, Color techo, bool cofre)
    {
        float t = .4f, puerta = 1.8f;
        Caja(padre, x, 0, z, w, .18f, d, new Color(.42f,.4f,.36f)); // suelo interior
        Caja(padre, x, 0, z + d/2f - t/2f, w, h, t, pared); Solido(x, z + d/2f - t/2f, w, t, h);
        Caja(padre, x - w/2f + t/2f, 0, z, t, h, d, pared); Solido(x - w/2f + t/2f, z, t, d, h);
        Caja(padre, x + w/2f - t/2f, 0, z, t, h, d, pared); Solido(x + w/2f - t/2f, z, t, d, h);
        float seg = (w - puerta) / 2f;
        Caja(padre, x - puerta/2f - seg/2f, 0, z - d/2f + t/2f, seg, h, t, pared);
        Solido(x - puerta/2f - seg/2f, z - d/2f + t/2f, seg, t, h);
        Caja(padre, x + puerta/2f + seg/2f, 0, z - d/2f + t/2f, seg, h, t, pared);
        Solido(x + puerta/2f + seg/2f, z - d/2f + t/2f, seg, t, h);
        Caja(padre, x, 2.6f, z - d/2f + t/2f, puerta, h - 2.6f, t, pared); // dintel
        Caja(padre, x, h, z, w + .8f, .5f, d + .8f, techo);
        for (int i = 0; i < 3; i++)
        {
            float cx = x - w/2f + 1.6f + i * 1.7f, cz = z + d/2f - 1.6f;
            Caja(padre, cx, .18f, cz, 1.3f, 1.1f, 1.3f, new Color(.45f,.32f,.16f));
            Solido(cx, cz, 1.3f, 1.3f, 1.3f);
        }
        if (cofre) Cofre(padre, x + w/2f - 2.2f, z + d/2f - 2.2f);
    }

    void Cofre(Transform padre, float x, float z)
    {
        Caja(padre, x, 0, z, 1.5f, .8f, 1f, new Color(.4f,.26f,.12f));
        Caja(padre, x, .8f, z, 1.6f, .35f, 1.1f, new Color(.55f,.36f,.16f));
        Caja(padre, x, .45f, z - .52f, .3f, .45f, .08f, new Color(1f,.78f,.15f));
        foreach (float bx in new[]{-0.55f,0f,0.55f}) Caja(padre, x + bx, 0, z, .16f, 1.18f, 1.14f, new Color(.22f,.18f,.12f));
        Esf(padre, x, 1.35f, z, .32f, new Color(1f,.78f,.15f));
        Solido(x, z, 1.6f, 1.1f, 1.15f);
        cofresPos.Add(new Vector3(x, 0, z));
    }

    void Arbol(Transform padre, float x, float z, float s, System.Random rnd)
    {
        Cil(padre, x, 0, z, .28f*s, 2.6f*s, new Color(.32f,.22f,.13f));
        Color hoja = new Color(.16f + (float)rnd.NextDouble()*.1f, .34f + (float)rnd.NextDouble()*.14f, .16f);
        Color hoja2 = new Color(hoja.r * 1.25f, hoja.g * 1.18f, hoja.b);
        foreach (float sx in new[]{-1f,1f})
        {
            var rama = Parte(PrimitiveType.Cylinder, padre, new Vector3(x + sx*.65f*s, 2.9f*s, z), new Vector3(.16f*s, 1.1f*s, .16f*s), new Color(.28f,.19f,.11f), new Vector3(0,0,sx*48f)); objetosMapa++;
            Esf(padre, x + sx*1.05f*s, 3.7f*s, z + .25f*s, 1.55f*s, hoja2);
        }
        Esf(padre, x, 3.6f*s, z, 2.6f*s, hoja);
        Esf(padre, x + .7f*s, 4.6f*s, z + .3f*s, 1.8f*s, hoja2);
        Esf(padre, x - .55f*s, 4.35f*s, z - .45f*s, 1.35f*s, hoja);
        for (int hba = 0; hba < 5; hba++)
            Caja(padre, x + ((float)rnd.NextDouble()-.5f)*2.4f*s, 0, z + ((float)rnd.NextDouble()-.5f)*2.4f*s, .09f, .75f*s, .09f, hoja2, (float)rnd.NextDouble()*40f);
        Solido(x, z, .7f*s, .7f*s, 2.6f*s);
    }

    void Coche(Transform padre, float x, float z, bool vertical, Color c)
    {
        float rot = vertical ? 90f : 0f;
        var g = new GameObject("Coche"); g.transform.SetParent(padre, false);
        g.transform.position = new Vector3(x, 0, z); g.transform.rotation = Quaternion.Euler(0, rot, 0);
        Parte(PrimitiveType.Cube, g.transform, new Vector3(0,.55f,0), new Vector3(4.4f,.75f,1.9f), c); objetosMapa++;
        Parte(PrimitiveType.Cube, g.transform, new Vector3(-.25f,1.18f,0), new Vector3(2.2f,.62f,1.7f), new Color(.16f,.22f,.28f)); objetosMapa++;
        Parte(PrimitiveType.Cube, g.transform, new Vector3(2.24f,.62f,0), new Vector3(.16f,.5f,1.75f), new Color(.12f,.12f,.14f)); objetosMapa++;
        Parte(PrimitiveType.Cube, g.transform, new Vector3(-2.24f,.62f,0), new Vector3(.16f,.5f,1.75f), new Color(.12f,.12f,.14f)); objetosMapa++;
        foreach (float fz in new[]{-.62f,.62f})
        {
            Parte(PrimitiveType.Sphere, g.transform, new Vector3(2.28f,.72f,fz), new Vector3(.16f,.24f,.34f), new Color(1f,.85f,.5f)); objetosMapa++;
            Parte(PrimitiveType.Cube, g.transform, new Vector3(-2.28f,.72f,fz), new Vector3(.08f,.2f,.38f), new Color(.75f,.12f,.1f)); objetosMapa++;
        }
        Parte(PrimitiveType.Cube, g.transform, new Vector3(.15f,.98f,.97f), new Vector3(1.1f,.08f,.05f), new Color(.5f,.28f,.16f)); objetosMapa++;
        Parte(PrimitiveType.Cube, g.transform, new Vector3(-.9f,.45f,-.97f), new Vector3(.9f,.22f,.05f), new Color(.42f,.24f,.14f)); objetosMapa++;
        foreach (float wx in new[]{-1.5f,1.5f}) foreach (float wz in new[]{-.95f,.95f})
        { Parte(PrimitiveType.Cylinder, g.transform, new Vector3(wx,.4f,wz), new Vector3(.8f,.24f,.8f), new Color(.06f,.06f,.07f), new Vector3(90,0,0)); objetosMapa++;
          Parte(PrimitiveType.Cylinder, g.transform, new Vector3(wx,.4f,wz + (wz>0?.13f:-.13f)), new Vector3(.42f,.05f,.42f), new Color(.55f,.57f,.6f), new Vector3(90,0,0)); objetosMapa++; }
        Solido(x, z, vertical ? 1.9f : 4.4f, vertical ? 4.4f : 1.9f, 1.5f);
    }

    void Farola(Transform padre, float x, float z)
    {
        Cil(padre, x, 0, z, .14f, 5.5f, new Color(.14f,.15f,.17f));
        Caja(padre, x + .65f, 5.45f, z, 1.45f, .14f, .18f, new Color(.14f,.15f,.17f));
        Esf(padre, x + 1.3f, 5.35f, z, .55f, new Color(1f,.8f,.45f));
        Solido(x, z, .4f, .4f, 5.5f);
    }

    void Torreta(Transform padre, float x, float z)
    {
        Caja(padre, x, 0, z, 1.8f, 1.1f, 1.8f, new Color(.56f,.57f,.54f));
        Cil(padre, x, 1.1f, z, .5f, 1.4f, new Color(.24f,.27f,.28f));
        Caja(padre, x, 2.4f, z, 1.5f, .9f, 1.7f, new Color(.29f,.32f,.22f));
        Caja(padre, x, 2.75f, z - 1.6f, .22f, .22f, 2.2f, new Color(.16f,.17f,.18f));
        Esf(padre, x, 3.55f, z - .4f, .44f, new Color(1f,.3f,.24f));
        Solido(x, z, 2.2f, 2.2f, 3.3f);
    }

    void Jet(Transform padre, float x, float z, float rotY)
    {
        var g = new GameObject("Jet"); g.transform.SetParent(padre, false);
        g.transform.position = new Vector3(x, 0, z); g.transform.rotation = Quaternion.Euler(0, rotY, 0);
        Color gris = new Color(.35f,.39f,.42f);
        Parte(PrimitiveType.Cylinder, g.transform, new Vector3(0,1.35f,0), new Vector3(1.8f,7.5f,1.8f), gris, new Vector3(90,0,0)); objetosMapa++;
        Parte(PrimitiveType.Cube, g.transform, new Vector3(0,1.45f,.6f), new Vector3(13f,.3f,4.2f), gris); objetosMapa++;
        Parte(PrimitiveType.Cube, g.transform, new Vector3(0,2.4f,6.2f), new Vector3(4.4f,.25f,2.2f), gris); objetosMapa++;
        Parte(PrimitiveType.Cube, g.transform, new Vector3(0,3.4f,6.3f), new Vector3(.25f,2.6f,2.4f), gris); objetosMapa++;
        Esf(g.transform, 0, 2.1f, -4.2f, 1.5f, new Color(.5f,.66f,.71f));
        bool vert = Mathf.Abs(Mathf.Sin(rotY * Mathf.Deg2Rad)) > .5f;
        Solido(x, z, vert ? 17f : 9f, vert ? 9f : 17f, 3f);
    }

    void Refugio(Transform padre, float x, float z, string nombre, bool grande)
    {
        refugiosPos.Add(new Vector3(x, 0, z));
        float r = grande ? 17f : 10f;
        Cil(padre, x, 0, z, r, .22f, new Color(.36f,.38f,.34f)); // plataforma sobre el terreno
        Color muro = new Color(.42f,.36f,.26f);
        // perimetro con hueco de puerta al sur (z-)
        float seg = r - 2.2f;
        Caja(padre, x - 2.2f - seg/2f, 0, z - r, seg, 2.6f, .45f, muro); Solido(x - 2.2f - seg/2f, z - r, seg, .45f, 2.6f);
        Caja(padre, x + 2.2f + seg/2f, 0, z - r, seg, 2.6f, .45f, muro); Solido(x + 2.2f + seg/2f, z - r, seg, .45f, 2.6f);
        Caja(padre, x, 0, z + r, r*2f, 2.6f, .45f, muro); Solido(x, z + r, r*2f, .45f, 2.6f);
        Caja(padre, x - r, 0, z, .45f, 2.6f, r*2f, muro); Solido(x - r, z, .45f, r*2f, 2.6f);
        Caja(padre, x + r, 0, z, .45f, 2.6f, r*2f, muro); Solido(x + r, z, .45f, r*2f, 2.6f);
        // estaciones de la base: descanso, medico, agua, armero, almacen, radio
        Color[] est = { new Color(.25f,.4f,.55f), new Color(.85f,.3f,.28f), new Color(.2f,.55f,.75f),
                        new Color(.45f,.42f,.2f), new Color(.5f,.36f,.18f), new Color(.3f,.3f,.34f) };
        int n = grande ? 6 : 3;
        for (int i = 0; i < n; i++)
        {
            float ex = x - r + 4f + i * ((r*2f - 8f) / Mathf.Max(1, n - 1));
            Caja(padre, ex, .22f, z + r - 3.2f, 3.2f, 2.2f, 2.4f, est[i]);
            Caja(padre, ex, 2.42f, z + r - 3.2f, 3.6f, .3f, 2.8f, new Color(.18f,.17f,.15f));
            Solido(ex, z + r - 3.2f, 3.2f, 2.4f, 2.7f);
        }
        if (grande) { Torreta(padre, x - r + 2.5f, z - r + 2.5f); Torreta(padre, x + r - 2.5f, z - r + 2.5f); }
        // fogata central y cofre del refugio
        Cil(padre, x, .22f, z + 3f, 1.1f, .5f, new Color(.3f,.28f,.26f));
        Esf(padre, x, 1f, z + 3f, .9f, new Color(1f,.55f,.15f));
        Solido(x, z + 3f, 2.2f, 2.2f, 1f);
        Cofre(padre, x + r - 4f, z - r + 4f);
        Farola(padre, x - r + 3f, z + 3f); Farola(padre, x + r - 3f, z + 3f);
    }

    void Aeropuerto(Transform padre)
    {
        float ax = 480f, az = -520f;
        Caja(padre, ax, 0, az, 320, .24f, 130, new Color(.56f,.57f,.54f));           // plataforma
        Caja(padre, ax, .02f, az - 30, 340, .3f, 34, new Color(.23f,.24f,.25f));      // pista
        for (int i = -9; i <= 9; i++) Caja(padre, ax + i*17, .34f, az - 30, 9, .06f, 1.1f, new Color(.85f,.84f,.76f));
        Caja(padre, ax + 150, .03f, az + 5, 120, .26f, 18, new Color(.23f,.24f,.25f)); // calle de rodaje
        // torre de control
        float tx = ax + 205, tz = az + 10;
        Caja(padre, tx, 0, tz, 9, 22, 9, new Color(.56f,.57f,.54f));
        Caja(padre, tx, 22, tz, 13, 3.5f, 13, new Color(.5f,.66f,.71f));
        Caja(padre, tx, 25.5f, tz, 14, .6f, 14, new Color(.24f,.27f,.28f));
        Esf(padre, tx, 35.4f, tz, 1.1f, new Color(1f,.18f,.16f));
        Solido(tx, tz, 9, 9, 26);
        // hangares
        foreach (float dx in new[]{-70f,-20f,40f})
        {
            EdificioInterior(padre, ax + dx, az + 48, 26, 18, 8, new Color(.42f,.45f,.47f), new Color(.24f,.27f,.28f), dx == 40f);
        }
        // terminal
        EdificioInterior(padre, ax + 150, az + 55, 60, 18, 9, new Color(.56f,.57f,.54f), new Color(.24f,.27f,.28f), true);
        Caja(padre, ax + 150, 6, az + 55 - 9.2f, 60, 3, .4f, new Color(.5f,.66f,.71f));
        Jet(padre, ax - 90, az - 30, 0); Jet(padre, ax - 40, az - 30, 0);
        Jet(padre, ax + 10, az - 30, 0); Jet(padre, ax + 70, az + 5, 90);
        Torreta(padre, ax - 200, az - 55); Torreta(padre, ax + 200, az - 55);
        Torreta(padre, ax - 200, az + 45); Torreta(padre, ax + 200, az + 45);
        Torreta(padre, ax + 150, az + 15); Torreta(padre, ax - 20, az + 20);
        // senales de zona restringida en esquinas
        foreach (float sx in new[]{-215f,215f}) foreach (float sz in new[]{-130f,130f})
        {
            Cil(padre, ax + sx, 0, az + sz, .14f, 3.2f, new Color(.42f,.45f,.47f));
            Caja(padre, ax + sx, 2.6f, az + sz, 3.4f, 1.4f, .16f, new Color(.79f,.64f,.15f));
            Esf(padre, ax + sx, 4.2f, az + sz, .7f, new Color(1f,.18f,.16f));
            Solido(ax + sx, az + sz, .5f, .5f, 3.2f);
        }
    }

    void BaseMilitar(Transform padre)
    {
        float bx = -520f, bz = 520f;
        Caja(padre, bx, 0, bz, 230, .2f, 210, new Color(.5f,.51f,.48f));
        float[,] barracones = { {-60,-50},{-60,-10},{-60,30},{20,-60},{80,-60} };
        for (int i = 0; i < 5; i++)
            EdificioInterior(padre, bx + barracones[i,0], bz + barracones[i,1], 28, 10, 5.5f,
                             new Color(.29f,.32f,.22f), new Color(.24f,.27f,.28f), i == 0);
        EdificioInterior(padre, bx + 30, bz + 30, 20, 16, 8, new Color(.56f,.57f,.54f), new Color(.24f,.27f,.28f), true); // mando
        foreach (float[] t in new[]{ new[]{-100f,-90f}, new[]{100f,-90f}, new[]{-100f,90f}, new[]{100f,90f} })
        {
            float x = bx + t[0], z = bz + t[1];
            foreach (float sx in new[]{-1.3f,1.3f}) foreach (float sz in new[]{-1.3f,1.3f})
            { Caja(padre, x + sx, 0, z + sz, .35f, 7.5f, .35f, new Color(.24f,.27f,.28f)); Solido(x + sx, z + sz, .45f, .45f, 7.5f); }
            Caja(padre, x, 7.4f, z, 4.4f, .35f, 4.4f, new Color(.29f,.32f,.22f));
            Caja(padre, x, 7.7f, z + 2.1f, 4.4f, 2.4f, .3f, new Color(.29f,.32f,.22f));
            Caja(padre, x, 10.1f, z, 5.2f, .35f, 5.2f, new Color(.24f,.27f,.28f));
        }
        Cil(padre, bx - 15, 0, bz + 75, 11, .4f, new Color(.23f,.24f,.25f)); // helipuerto
        Caja(padre, bx - 15, .42f, bz + 75, 2, .06f, 9, new Color(.85f,.84f,.76f));
        Jet(padre, bx + 45, bz - 20, 90); Jet(padre, bx + 45, bz + 15, 90);
        // radar
        Caja(padre, bx + 90, 0, bz + 60, 1.6f, 9, 1.6f, new Color(.42f,.45f,.47f));
        Esf(padre, bx + 90, 10.4f, bz + 60, 5.2f, new Color(.24f,.27f,.28f));
        Solido(bx + 90, bz + 60, 2.4f, 2.4f, 9);
        Torreta(padre, bx - 55, bz - 85); Torreta(padre, bx + 55, bz - 85);
        Torreta(padre, bx - 55, bz + 85); Torreta(padre, bx + 55, bz + 85);
        Torreta(padre, bx - 5, bz - 25);
        // valla perimetral con hueco de puerta al sur
        Color valla = new Color(.24f,.27f,.28f);
        Caja(padre, bx - 62.5f, .2f, bz - 105, 105, 1.8f, .18f, valla); Solido(bx - 62.5f, bz - 105, 105, .3f, 2f);
        Caja(padre, bx + 62.5f, .2f, bz - 105, 105, 1.8f, .18f, valla); Solido(bx + 62.5f, bz - 105, 105, .3f, 2f);
        Caja(padre, bx, .2f, bz + 105, 230, 1.8f, .18f, valla); Solido(bx, bz + 105, 230, .3f, 2f);
        Caja(padre, bx - 115, .2f, bz, .18f, 1.8f, 210, valla); Solido(bx - 115, bz, .3f, 210, 2f);
        Caja(padre, bx + 115, .2f, bz, .18f, 1.8f, 210, valla); Solido(bx + 115, bz, .3f, 210, 2f);
    }

    bool LejosDeCalle(float x, float z, float margen)
    {
        float dx = Mathf.Abs(x - Mathf.Round(x / 160f) * 160f);
        float dz = Mathf.Abs(z - Mathf.Round(z / 160f) * 160f);
        return dx > margen && dz > margen;
    }
    bool EnZonaFija(float x, float z)
    {
        if (Vector3.Distance(new Vector3(x,0,z), new Vector3(480,0,-520)) < 250f) return true;
        if (Vector3.Distance(new Vector3(x,0,z), new Vector3(-520,0,520)) < 175f) return true;
        foreach (var r in refugiosPos) if (Vector3.Distance(new Vector3(x,0,z), r) < 30f) return true;
        return false;
    }

    void ConstruirMapaOriginal()
    {
        if (mapaCreado) return; mapaCreado = true;
        mapaRoot = new GameObject("MapaOriginal");
        var padre = mapaRoot.transform;
        var rnd = new System.Random(0);
        // suelo 1920x1920 y parches por distrito
        var suelo = GameObject.CreatePrimitive(PrimitiveType.Plane); objetosMapa++;
        suelo.transform.SetParent(padre, false);
        suelo.transform.localScale = new Vector3(192, 1, 192);
        Pintar(suelo, new Color(.42f,.46f,.36f));
        var colSuelo = suelo.GetComponent<Collider>(); if (colSuelo) Destroy(colSuelo);
        Cil(padre, 0, 0, 0, 230, .12f, new Color(.44f,.45f,.43f));                    // centro urbano
        Caja(padre, -520, 0, 360, 560, .12f, 420, new Color(.46f,.45f,.42f));          // distrito industrial
        // calles cada 160 m, 13 m de ancho, como el original
        Color asfalto = new Color(.2f,.21f,.22f);
        for (int i = 0; i <= 12; i++)
        {
            float o = -960f + i * 160f;
            Caja(padre, 0, 0, o, 1920, .1f, 13, asfalto);
            Caja(padre, o, 0, 0, 13, .11f, 1920, asfalto);
        }
        for (int i = -30; i <= 30; i++) // linea central de las avenidas del centro
        {
            Caja(padre, i * 12f, .12f, 0, 6, .05f, .5f, new Color(.85f,.84f,.76f));
            Caja(padre, 0, .12f, i * 12f, .5f, .05f, 6, new Color(.85f,.84f,.76f));
        }
        // montanas del borde
        for (int i = 0; i < 30; i++)
        {
            float a = i / 30f * Mathf.PI * 2f;
            float r = 1100f + (float)rnd.NextDouble() * 100f;
            float h = 45f + (float)rnd.NextDouble() * 90f;
            var m = Parte(PrimitiveType.Cylinder, padre,
                new Vector3(Mathf.Cos(a)*r, h/2f - 2f, Mathf.Sin(a)*r),
                new Vector3(110f + (float)rnd.NextDouble()*90f, h/2f, 110f + (float)rnd.NextDouble()*90f),
                new Color(.13f,.17f,.15f)); objetosMapa++;
            m.transform.localScale = new Vector3(m.transform.localScale.x, h/2f, m.transform.localScale.z);
        }
        // refugios y puntos fijos del original
        Refugio(padre, 0, 16, "Base Central", true);
        Refugio(padre, 24, 24, "Refugio Alpha", false);
        Refugio(padre, -132, 96, "Refugio Bravo", false);
        Refugio(padre, 176, -72, "Refugio Charlie", false);
        Aeropuerto(padre);
        BaseMilitar(padre);
        // edificios con interior cerca del spawn (hospital, tienda, casa, estacion)
        EdificioInterior(padre, -52, -52, 23, 15, 9, new Color(.76f,.78f,.75f), new Color(.23f,.24f,.21f), true);   // hospital
        EdificioInterior(padre, 56, -48, 18, 12, 7, new Color(.62f,.5f,.4f), new Color(.3f,.22f,.16f), true);        // tienda
        EdificioInterior(padre, -58, 58, 12, 10, 6, new Color(.66f,.58f,.47f), new Color(.36f,.24f,.16f), false);     // casa
        EdificioInterior(padre, 64, 62, 26, 16, 8, new Color(.55f,.57f,.55f), new Color(.24f,.27f,.28f), true);       // estacion
        // sectores de 160 m con distrito del original; se activan por distancia
        Color[] tonos = { new Color(.31f,.35f,.33f), new Color(.36f,.36f,.32f), new Color(.29f,.33f,.32f),
                          new Color(.38f,.35f,.31f), new Color(.27f,.32f,.29f), new Color(.55f,.48f,.4f) };
        for (int cx = 0; cx < 12; cx++) for (int cz = 0; cz < 12; cz++)
        {
            float ccx = -960f + cx * 160f + 80f, ccz = -960f + cz * 160f + 80f;
            var sector = new GameObject("Sector_" + cx + "_" + cz);
            sector.transform.SetParent(padre, false);
            sectores.Add(sector); sectorCentros.Add(new Vector3(ccx, 0, ccz)); sectorActual = sectores.Count - 1;
            var sp = sector.transform;
            int dx = cx - 6, dz = cz - 6;
            float dist = Mathf.Sqrt(dx*dx + dz*dz);
            string distrito = dist < 2.2f ? "urban" : (dx >= 2 && dz >= 2) ? "military"
                            : (dx < -1 && dz > 0) ? "industrial" : dist > 3.8f ? "forest" : "suburb";
            bool despejado = Vector3.Distance(new Vector3(ccx,0,ccz), new Vector3(480,0,-520)) < 250f
                          || Vector3.Distance(new Vector3(ccx,0,ccz), new Vector3(-520,0,520)) < 175f;
            if (!despejado)
            {
                int edificios = distrito == "urban" ? 7 : distrito == "industrial" ? 4
                              : distrito == "military" ? 3 : distrito == "suburb" ? 5 : 0;
                for (int i = 0; i < edificios; i++)
                {
                    float x = ccx + (float)(rnd.NextDouble() - .5) * 118f;
                    float z = ccz + (float)(rnd.NextDouble() - .5) * 118f;
                    if (!LejosDeCalle(x, z, 20f) || EnZonaFija(x, z)) continue;
                    if (Vector3.Distance(new Vector3(x,0,z), new Vector3(0,0,16)) < 34f) continue;
                    float w = distrito == "industrial" ? 24f + (float)rnd.NextDouble()*18f : 13f + (float)rnd.NextDouble()*13f;
                    float d = distrito == "industrial" ? 22f + (float)rnd.NextDouble()*16f : 12f + (float)rnd.NextDouble()*12f;
                    float h = distrito == "urban" ? 12f + (float)rnd.NextDouble()*30f
                            : distrito == "industrial" ? 10f + (float)rnd.NextDouble()*12f
                            : 6f + (float)rnd.NextDouble()*8f;
                    Edificio(sp, x, z, w, d, h, tonos[rnd.Next(tonos.Length)], new Color(.2f,.2f,.19f));
                    if (distrito == "industrial") // chimenea de fabrica
                    {
                        Cil(sp, x + w/3f, h, z, 1.4f, 14, new Color(.48f,.29f,.2f));
                        Solido(x + w/3f, z, 2.8f, 2.8f, h + 14f);
                    }
                }
                int arboles = distrito == "forest" ? 26 : distrito == "suburb" ? 14
                            : distrito == "military" ? 7 : distrito == "industrial" ? 5 : 4;
                for (int i = 0; i < arboles; i++)
                {
                    float x = ccx + (float)(rnd.NextDouble() - .5) * 140f;
                    float z = ccz + (float)(rnd.NextDouble() - .5) * 140f;
                    if (!LejosDeCalle(x, z, 10f) || EnZonaFija(x, z)) continue;
                    Arbol(sp, x, z, .9f + (float)rnd.NextDouble()*.7f, rnd);
                }
                int coches = distrito == "urban" ? 2 : (rnd.NextDouble() > .35 ? 1 : 0);
                for (int i = 0; i < coches; i++)
                {
                    bool vert = rnd.NextDouble() > .5;
                    float x = vert ? Mathf.Round(ccx / 160f) * 160f + (rnd.NextDouble() > .5 ? 3.5f : -3.5f)
                                   : ccx + (float)(rnd.NextDouble() - .5) * 110f;
                    float z = vert ? ccz + (float)(rnd.NextDouble() - .5) * 110f
                                   : Mathf.Round(ccz / 160f) * 160f + (rnd.NextDouble() > .5 ? 3.5f : -3.5f);
                    if (EnZonaFija(x, z)) continue;
                    Coche(sp, x, z, vert, tonos[rnd.Next(tonos.Length)]);
                }
                int farolas = distrito == "urban" ? 4 : distrito == "suburb" ? 2 : 1;
                for (int i = 0; i < farolas; i++)
                    Farola(sp, ccx + (i % 2 == 0 ? 9f : -9f), ccz - 48f + i * 30f);
                for (int i = 0; i < 6; i++) // escombros y cajas de cobertura
                {
                    float x = ccx + (float)(rnd.NextDouble() - .5) * 130f;
                    float z = ccz + (float)(rnd.NextDouble() - .5) * 130f;
                    if (!LejosDeCalle(x, z, 9f) || EnZonaFija(x, z)) continue;
                    float s = .9f + (float)rnd.NextDouble() * 1.4f;
                    Caja(sp, x, 0, z, s, s*.8f, s, new Color(.45f,.4f,.33f), (float)rnd.NextDouble()*70f);
                    Solido(x, z, s, s, s*.8f);
                }
                for (int i = 0; i < 14; i++) // hierba, piedras y parches de tierra
                {
                    float x = ccx + (float)(rnd.NextDouble() - .5) * 145f;
                    float z = ccz + (float)(rnd.NextDouble() - .5) * 145f;
                    if (!LejosDeCalle(x, z, 8f) || EnZonaFija(x, z)) continue;
                    if (i % 3 == 0) Caja(sp, x, 0, z, 3.5f + (float)rnd.NextDouble()*5f, .07f, 2.5f + (float)rnd.NextDouble()*4f, new Color(.38f,.34f,.24f), (float)rnd.NextDouble()*80f);
                    else Caja(sp, x, 0, z, .1f, .65f + (float)rnd.NextDouble()*.5f, .1f, new Color(.22f,.42f,.2f), (float)rnd.NextDouble()*50f);
                }
                if (distrito == "forest" && rnd.NextDouble() < .45) // lago del bosque
                {
                    float lx = ccx + (float)(rnd.NextDouble() - .5) * 60f;
                    float lz = ccz + (float)(rnd.NextDouble() - .5) * 60f;
                    float lr = 14f + (float)rnd.NextDouble() * 11f;
                    Cil(sp, lx, 0, lz, lr + 2.2f, .32f, new Color(.48f,.42f,.3f));
                    Cil(sp, lx, .18f, lz, lr, .34f, new Color(.14f,.5f,.62f));
                    Cil(sp, lx - lr*.25f, .38f, lz + lr*.2f, lr*.45f, .08f, new Color(.55f,.82f,.88f));
                }
            }
            sector.SetActive(false);
        }
        sectorActual = -1;
        ActualizarSectores(new Vector3(0, 0, 16));
        Debug.Log("[Dead Horizon] Mapa original recreado: " + objetosMapa + " objetos, " +
                  solidos.Count + " colisionadores, " + cofresPos.Count + " cofres.");
    }

    void ActualizarSectores(Vector3 p)
    {
        for (int i = 0; i < sectores.Count; i++)
            if (sectores[i] != null)
                sectores[i].SetActive(Vector3.Distance(p, sectorCentros[i]) < 330f);
    }

    // Resuelve colisiones AABB del mapa original para jugador y zombies:
    // empuja fuera del solido por el eje de menor penetracion.
    Vector3 ResolverColisiones(Vector3 p, float radio, float alturaPies)
    {
        for (int i = 0; i < solidos.Count; i++)
        {
            if (i < solidoSector.Count && solidoSector[i] >= 0 && solidoSector[i] < sectores.Count && !sectores[solidoSector[i]].activeSelf) continue;
            var b = solidos[i];
            if (Mathf.Abs(p.x - b.center.x) > b.extents.x + radio + 1f || Mathf.Abs(p.z - b.center.z) > b.extents.z + radio + 1f) continue;
            if (alturaPies > b.max.y - .15f) continue; // saltando por encima
            float dx = p.x - Mathf.Clamp(p.x, b.min.x, b.max.x);
            float dz = p.z - Mathf.Clamp(p.z, b.min.z, b.max.z);
            float d2 = dx*dx + dz*dz;
            if (d2 > radio*radio) continue;
            if (d2 > .0001f)
            {
                float d = Mathf.Sqrt(d2);
                p.x += dx / d * (radio - d);
                p.z += dz / d * (radio - d);
            }
            else
            {
                float izq = p.x - b.min.x, der = b.max.x - p.x;
                float atras = p.z - b.min.z, frente = b.max.z - p.z;
                float m = Mathf.Min(Mathf.Min(izq, der), Mathf.Min(atras, frente));
                if (m == izq) p.x = b.min.x - radio;
                else if (m == der) p.x = b.max.x + radio;
                else if (m == atras) p.z = b.min.z - radio;
                else p.z = b.max.z + radio;
            }
        }
        p.x = Mathf.Clamp(p.x, -958f, 958f);
        p.z = Mathf.Clamp(p.z, -958f, 958f);
        return p;
    }
}
