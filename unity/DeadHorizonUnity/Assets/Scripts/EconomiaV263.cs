using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Networking;

// v263: economia real del servidor. Nada de saldo local inventado:
// tienda, propiedad, banner equipado y correo se leen/escriben en la API
// existente. Si el servidor no tiene un articulo, no se cobra ni se entrega.
public partial class DeadHorizon
{
    [System.Serializable] class ShopState { public int coins; public string[] owned; public string banner; public bool dailyClaimedToday; }
    [System.Serializable] class ShopItem { public string id; public string name; public int price; public string category; public string description; }
    [System.Serializable] class ShopCatalog { public ShopItem[] items; }
    [System.Serializable] class ShopBuy { public bool success; public string itemId; public int coins; public string error; }
    [System.Serializable] class ShopEquip { public bool success; public string banner; public string error; }
    [System.Serializable] class DailyClaim { public bool success; public int coins; public int added; public string error; }
    [System.Serializable] class MailItem { public int id; public string subject; public int gold; public bool claimed; }
    [System.Serializable] class MailState { public int gold; public bool verified; public MailItem[] mails; public string error; }
    [System.Serializable] class MailClaim { public bool success; public int added; public int gold; public string error; }

    HashSet<string> propiedadServidor = new HashSet<string>();
    Dictionary<string, ShopItem> catalogoServidor = new Dictionary<string, ShopItem>();
    bool tiendaSincronizada = false, tiendaCargando = false, compraEnCurso = false;
    bool correoSincronizado = false, correoCargando = false;
    MailItem[] correosServidor = new MailItem[0];
    string bannerServidor = "";
    bool diarioReclamado = false;
    string[] armaIdsServidor = { "m1911", "m870", "mp40", "ak_47", "m4a1_carbine", "kar98k", "awm__338_lapua", "m249_saw", "dp_12_doble_cañón", "desert_eagle__50_ae" };
    string[] equipoIdsServidor = { "nv", "sup", "" };
    string[] equipoNombres = { "Mira nocturna 3×", "Silenciador universal", "Botiquín x3 (en partida)" };

    string TokenSesion()
    {
        string t = DHLeerLocal("deadHorizon.authToken");
        return string.IsNullOrEmpty(t) || t == "test-local" ? "" : t;
    }

    UnityWebRequest PeticionApi(string ruta, string metodo = "GET", string json = null)
    {
        var req = new UnityWebRequest("https://zombi-servidor.onrender.com" + ruta, metodo);
        if (json != null) req.uploadHandler = new UploadHandlerRaw(System.Text.Encoding.UTF8.GetBytes(json));
        req.downloadHandler = new DownloadHandlerBuffer();
        req.SetRequestHeader("Accept", "application/json");
        if (json != null) req.SetRequestHeader("Content-Type", "application/json");
        string t = TokenSesion();
        if (t != "") req.SetRequestHeader("Authorization", "Bearer " + t);
        req.timeout = 25;
        return req;
    }

    static string EscaparJson(string s)
    {
        if (s == null) return "";
        return s.Replace("\\", "\\\\").Replace("\"", "\\\"").Replace("\n", "\\n").Replace("\r", "\\r").Replace("\t", "\\t");
    }

    IEnumerator SincronizarTienda()
    {
        if (tiendaCargando || TokenSesion() == "") yield break;
        tiendaCargando = true;
        using (var req = PeticionApi("/api/shop/state"))
        {
            yield return req.SendWebRequest();
            if (req.result == UnityWebRequest.Result.Success)
            {
                try
                {
                    var st = JsonUtility.FromJson<ShopState>(req.downloadHandler.text);
                    if (st != null)
                    {
                        monedas = st.coins;
                        propiedadServidor.Clear();
                        if (st.owned != null) foreach (var id in st.owned) propiedadServidor.Add(id);
                        bannerServidor = st.banner ?? "";
                        diarioReclamado = st.dailyClaimedToday;
                        tiendaSincronizada = true;
                        AplicarPropiedadServidor();
                    }
                }
                catch { }
            }
        }
        using (var req = PeticionApi("/api/shop/catalog"))
        {
            yield return req.SendWebRequest();
            if (req.result == UnityWebRequest.Result.Success)
            {
                try
                {
                    var cat = JsonUtility.FromJson<ShopCatalog>(req.downloadHandler.text);
                    catalogoServidor.Clear();
                    if (cat != null && cat.items != null)
                        foreach (var it in cat.items) if (it != null && !string.IsNullOrEmpty(it.id)) catalogoServidor[it.id] = it;
                }
                catch { }
            }
        }
        tiendaCargando = false;
    }

    void AplicarPropiedadServidor()
    {
        for (int i = 0; i < armas.Length; i++)
            armasTiene[i] = i == 0 || i == 1 || i == 3 || propiedadServidor.Contains("wpn:" + armaIdsServidor[i]);
        for (int i = 0; i < bannerNombres.Length; i++)
        {
            var item = ItemBannerServidor(i);
            if (item != null && bannerServidor == item.id) bannerEquipado = i;
        }
    }

    ShopItem ItemBannerServidor(int i)
    {
        foreach (var it in catalogoServidor.Values)
            if (it.category == "banner" && string.Equals(it.name, bannerNombres[i], System.StringComparison.OrdinalIgnoreCase))
                return it;
        return null;
    }

    bool BannerTiene(int i)
    {
        var item = ItemBannerServidor(i);
        return item != null && propiedadServidor.Contains(item.id);
    }

    IEnumerator ComprarServidor(string itemId, string nombre, System.Action alEntregar)
    {
        if (compraEnCurso) yield break;
        if (TokenSesion() == "") { aviso = "Inicia sesión para comprar"; yield break; }
        compraEnCurso = true;
        aviso = "Comprando " + nombre + " en el servidor...";
        using (var req = PeticionApi("/api/shop/buy", "POST", "{\"itemId\":\"" + EscaparJson(itemId) + "\"}"))
        {
            yield return req.SendWebRequest();
            ShopBuy r = null;
            try { r = JsonUtility.FromJson<ShopBuy>(req.downloadHandler.text); } catch { }
            if (req.result == UnityWebRequest.Result.Success && r != null && r.success)
            {
                monedas = r.coins;
                propiedadServidor.Add(itemId);
                if (alEntregar != null) alEntregar();
                aviso = "Compraste " + nombre + " · saldo servidor " + monedas;
                Sonido("ui", .7f, 1.25f);
            }
            else aviso = r != null && !string.IsNullOrEmpty(r.error) ? r.error : "No se pudo comprar en el servidor";
        }
        compraEnCurso = false;
        StartCoroutine(SincronizarTienda());
    }

    IEnumerator EquiparBannerServidor(int i)
    {
        var item = ItemBannerServidor(i);
        if (item == null) { aviso = "Ese banner aún no está en el catálogo del servidor; no se cobró nada"; yield break; }
        if (!propiedadServidor.Contains(item.id))
        {
            yield return ComprarServidor(item.id, bannerNombres[i], () => { bannerEquipado = i; });
            if (!propiedadServidor.Contains(item.id)) yield break;
        }
        using (var req = PeticionApi("/api/shop/equip", "POST", "{\"bannerId\":\"" + EscaparJson(item.id) + "\"}"))
        {
            yield return req.SendWebRequest();
            ShopEquip r = null;
            try { r = JsonUtility.FromJson<ShopEquip>(req.downloadHandler.text); } catch { }
            if (req.result == UnityWebRequest.Result.Success && r != null && r.success)
            {
                bannerServidor = r.banner;
                bannerEquipado = i;
                aviso = "Banner equipado: " + bannerNombres[i];
            }
            else aviso = r != null && !string.IsNullOrEmpty(r.error) ? r.error : "No se pudo equipar el banner";
        }
    }

    IEnumerator ReclamarDiarioServidor(string origen)
    {
        if (compraEnCurso) yield break;
        if (TokenSesion() == "") { aviso = "Inicia sesión para reclamar"; yield break; }
        compraEnCurso = true;
        using (var req = PeticionApi("/api/shop/daily-claim", "POST", "{}"))
        {
            yield return req.SendWebRequest();
            DailyClaim r = null;
            try { r = JsonUtility.FromJson<DailyClaim>(req.downloadHandler.text); } catch { }
            if (req.result == UnityWebRequest.Result.Success && r != null && r.success)
            {
                monedas = r.coins;
                diarioReclamado = true;
                aviso = origen + ": +" + r.added + " monedas del servidor";
                Sonido("ui", .7f, 1.3f);
            }
            else aviso = r != null && !string.IsNullOrEmpty(r.error) ? r.error : "Recompensa diaria no disponible";
        }
        compraEnCurso = false;
    }

    IEnumerator SincronizarCorreo()
    {
        if (correoCargando || TokenSesion() == "") yield break;
        correoCargando = true;
        using (var req = PeticionApi("/api/mail"))
        {
            yield return req.SendWebRequest();
            if (req.result == UnityWebRequest.Result.Success)
            {
                try
                {
                    var st = JsonUtility.FromJson<MailState>(req.downloadHandler.text);
                    if (st != null)
                    {
                        oro = st.gold;
                        correosServidor = st.mails ?? new MailItem[0];
                        correoSincronizado = true;
                    }
                }
                catch { }
            }
            else aviso = "No se pudo leer el correo del servidor";
        }
        correoCargando = false;
    }

    IEnumerator ReclamarCorreoServidor(MailItem mail)
    {
        if (mail == null || mail.claimed || compraEnCurso) yield break;
        compraEnCurso = true;
        using (var req = PeticionApi("/api/mail/claim", "POST", "{\"id\":" + mail.id + "}"))
        {
            yield return req.SendWebRequest();
            MailClaim r = null;
            try { r = JsonUtility.FromJson<MailClaim>(req.downloadHandler.text); } catch { }
            if (req.result == UnityWebRequest.Result.Success && r != null && (r.success || r.added > 0))
            {
                mail.claimed = true;
                oro = r.gold > 0 ? r.gold : oro + r.added;
                aviso = "+" + r.added + " de oro por correo";
                Sonido("ui", .7f, 1.3f);
            }
            else aviso = r != null && !string.IsNullOrEmpty(r.error) ? r.error : "No se pudo reclamar el correo";
        }
        compraEnCurso = false;
        StartCoroutine(SincronizarCorreo());
    }
}
