// Stats 10 armas, orden de DeadHorizon.cs unity-fix: M1911,M870,M4A1,AK-47,AK-74,DP-12,AWM,M249,Desert Eagle,Colt Python
public struct ArmaStats{public float dano;public int perdigones,cargador;public float cadencia,recarga,alcance;public bool auto;
public ArmaStats(float d,int p,int c,float ca,float r,float a,bool au){dano=d;perdigones=p;cargador=c;cadencia=ca;recarga=r;alcance=a;auto=au;}}
public static class Armamento{public static readonly ArmaStats[] Stats={
new ArmaStats(22,1,7,.35f,1.2f,18,false),new ArmaStats(14,6,6,.90f,2.2f,10,false),
new ArmaStats(19,1,30,.085f,1.9f,26,true),new ArmaStats(22,1,30,.11f,2f,24,true),
new ArmaStats(20,1,30,.10f,2f,25,true),new ArmaStats(12,8,8,.50f,2.8f,12,false),
new ArmaStats(140,1,5,1.5f,3f,55,false),new ArmaStats(17,1,100,.075f,4.5f,24,true),
new ArmaStats(55,1,7,.50f,1.6f,22,false),new ArmaStats(48,1,6,.55f,2.4f,20,false)};}
