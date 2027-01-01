using System.Collections.Generic;
using UnityEngine;

namespace DeadHorizonGame
{
    /// <summary>
    /// Guardado local del jugador (PlayerPrefs). Sin servidor en esta versión:
    /// monedas, perfil, mejoras de tienda, misiones reclamadas y amigos locales.
    /// </summary>
    public class SaveData
    {
        private const string Prefix = "DH_";

        public string PlayerName;
        public int Coins;
        public int TotalKills;
        public int MatchesPlayed;
        public int BestWave;
        public int Medkits;
        public int MagazineLevel;   // +10 balas por nivel (máx. 3)
        public int VestLevel;       // +25 de salud máxima por nivel (máx. 3)
        public int DamageLevel;     // +5 de daño por nivel (máx. 5)
        public List<string> Friends = new List<string>();
        private readonly HashSet<string> _claimedMissions = new HashSet<string>();

        public int Level { get { return 1 + TotalKills / 25; } }
        public int KillsIntoLevel { get { return TotalKills % 25; } }

        public string Rank
        {
            get
            {
                if (Level >= 20) return "Leyenda del Horizonte";
                if (Level >= 12) return "Cazador de hordas";
                if (Level >= 7) return "Veterano";
                if (Level >= 3) return "Superviviente";
                return "Novato";
            }
        }

        public static SaveData Load()
        {
            var data = new SaveData();
            bool firstRun = PlayerPrefs.GetInt(Prefix + "Initialized", 0) == 0;
            data.PlayerName = PlayerPrefs.GetString(Prefix + "PlayerName", "Superviviente");
            // Bono inicial único para poder probar la tienda en la primera partida.
            data.Coins = PlayerPrefs.GetInt(Prefix + "Coins", firstRun ? 500 : 0);
            data.TotalKills = PlayerPrefs.GetInt(Prefix + "TotalKills", 0);
            data.MatchesPlayed = PlayerPrefs.GetInt(Prefix + "MatchesPlayed", 0);
            data.BestWave = PlayerPrefs.GetInt(Prefix + "BestWave", 0);
            data.Medkits = PlayerPrefs.GetInt(Prefix + "Medkits", 1);
            data.MagazineLevel = PlayerPrefs.GetInt(Prefix + "MagazineLevel", 0);
            data.VestLevel = PlayerPrefs.GetInt(Prefix + "VestLevel", 0);
            data.DamageLevel = PlayerPrefs.GetInt(Prefix + "DamageLevel", 0);

            string friends = PlayerPrefs.GetString(Prefix + "Friends", "");
            if (!string.IsNullOrEmpty(friends))
                data.Friends.AddRange(friends.Split(';'));

            string claimed = PlayerPrefs.GetString(Prefix + "ClaimedMissions", "");
            if (!string.IsNullOrEmpty(claimed))
                foreach (string id in claimed.Split(';'))
                    if (!string.IsNullOrEmpty(id)) data._claimedMissions.Add(id);

            if (firstRun) data.Save();
            return data;
        }

        public void Save()
        {
            PlayerPrefs.SetInt(Prefix + "Initialized", 1);
            PlayerPrefs.SetString(Prefix + "PlayerName", PlayerName);
            PlayerPrefs.SetInt(Prefix + "Coins", Coins);
            PlayerPrefs.SetInt(Prefix + "TotalKills", TotalKills);
            PlayerPrefs.SetInt(Prefix + "MatchesPlayed", MatchesPlayed);
            PlayerPrefs.SetInt(Prefix + "BestWave", BestWave);
            PlayerPrefs.SetInt(Prefix + "Medkits", Medkits);
            PlayerPrefs.SetInt(Prefix + "MagazineLevel", MagazineLevel);
            PlayerPrefs.SetInt(Prefix + "VestLevel", VestLevel);
            PlayerPrefs.SetInt(Prefix + "DamageLevel", DamageLevel);
            PlayerPrefs.SetString(Prefix + "Friends", string.Join(";", Friends.ToArray()));
            PlayerPrefs.SetString(Prefix + "ClaimedMissions",
                string.Join(";", new List<string>(_claimedMissions).ToArray()));
            PlayerPrefs.Save();
        }

        public bool IsMissionClaimed(string id) { return _claimedMissions.Contains(id); }

        public void ClaimMission(string id)
        {
            _claimedMissions.Add(id);
            Save();
        }
    }
}
