// Estadisticas de armas de Dead Horizon. El orden debe coincidir con el arreglo "armas" de DeadHorizon.cs:
// M1911, M870, MP40, AK-47, M4A1, Kar98k, AWM, M249, DP-12, Desert Eagle
public struct ArmaStats
{
    public float dano;      // dano por perdigon o bala
    public int perdigones;  // 1 = bala unica, >1 = escopeta
    public int cargador;
    public float cadencia;  // segundos entre disparos
    public float recarga;   // segundos de recarga
    public float alcance;   // metros
    public bool auto;       // mantener espacio para disparar en teclado

    public ArmaStats(float dano,int perdigones,int cargador,float cadencia,float recarga,float alcance,bool auto)
    { this.dano=dano; this.perdigones=perdigones; this.cargador=cargador; this.cadencia=cadencia; this.recarga=recarga; this.alcance=alcance; this.auto=auto; }
}

public static class Armamento
{
    public static readonly ArmaStats[] Stats =
    {
        new ArmaStats( 22,1,  7,.35f,1.2f,18,false), // M1911
        new ArmaStats( 14,6,  6,.90f,2.2f,10,false), // M870
        new ArmaStats( 14,1, 32,.09f,1.8f,16,true ), // MP40
        new ArmaStats( 22,1, 30,.11f,2.0f,24,true ), // AK-47
        new ArmaStats( 19,1, 30,.085f,1.9f,26,true), // M4A1
        new ArmaStats( 90,1,  5,1.2f,2.6f,40,false), // Kar98k
        new ArmaStats(140,1,  5,1.5f,3.0f,55,false), // AWM
        new ArmaStats( 17,1,100,.075f,4.5f,24,true), // M249
        new ArmaStats( 12,8,  8,.50f,2.8f,12,false), // DP-12
        new ArmaStats( 55,1,  7,.50f,1.6f,22,false), // Desert Eagle
    };
}
