// Ubicar este archivo en Assets/Editor/ (no en Assets/Scripts/).
// Menu: Dead Horizon > Preparar oclusion de la ciudad
//
// Requisitos: haber generado la ciudad en el editor (clic derecho en
// GeneradorCiudad1000km > "Generar ciudad") y que exista el objeto "CiudadZombie".
//
// La oclusion no se puede hornear en tiempo de ejecucion: Unity necesita hacerlo
// desde el editor, por eso la ciudad debe generarse en el editor y no al dar Play.

using UnityEditor;
using UnityEngine;

public static class CiudadOclusion
{
    // Zona jugable cubierta por la oclusion (metros, centrada en el origen).
    // Hornear los 1000 km2 completos no es viable; fuera de esta zona actuan
    // el LOD y el frustum culling, que siguen funcionando.
    const float AnchoZona = 4000f;
    const float AltoZona = 300f;

    [MenuItem("Dead Horizon/Preparar oclusion de la ciudad")]
    public static void Preparar()
    {
        var ciudad = GameObject.Find("CiudadZombie");
        if (ciudad == null)
        {
            EditorUtility.DisplayDialog("Falta la ciudad",
                "Genera primero la ciudad con GeneradorCiudad1000km > Generar ciudad.", "OK");
            return;
        }

        // Marca los objetos como ocluyentes y ocluibles (no batching, que rompe el LOD)
        const StaticEditorFlags flags = StaticEditorFlags.OccluderStatic | StaticEditorFlags.OccludeeStatic;
        MarcarEstatico(ciudad.transform, flags);

        // Area de oclusion alrededor de la zona jugable
        var areaGO = GameObject.Find("AreaOclusion");
        if (areaGO == null) areaGO = new GameObject("AreaOclusion");
        var area = areaGO.GetComponent<OcclusionArea>();
        if (area == null) area = areaGO.AddComponent<OcclusionArea>();
        area.center = Vector3.zero;
        area.size = new Vector3(AnchoZona, AltoZona, AnchoZona);

        // Horneado de los datos de oclusion
        StaticOcclusionCulling.Compute();

        Debug.Log("Oclusion horneada en un area de " + AnchoZona + " x " + AnchoZona + " m.");
    }

    static void MarcarEstatico(Transform t, StaticEditorFlags flags)
    {
        GameObjectUtility.SetStaticEditorFlags(t.gameObject, flags);
        foreach (Transform hijo in t) MarcarEstatico(hijo, flags);
    }
}
