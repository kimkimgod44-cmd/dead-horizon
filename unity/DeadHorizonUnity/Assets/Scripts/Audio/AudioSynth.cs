using UnityEngine;

namespace DeadHorizonGame
{
    /// <summary>
    /// Efectos de sonido generados por código (sin archivos de audio):
    /// disparo, impacto, recarga, gruñido, daño, clic de interfaz y recompensa.
    /// </summary>
    public class AudioSynth : MonoBehaviour
    {
        private AudioSource _source;
        private AudioClip _shoot, _hit, _reload, _groan, _hurt, _click, _reward, _empty;
        private float _lastGroanTime;

        public void Init()
        {
            _source = gameObject.AddComponent<AudioSource>();
            _source.playOnAwake = false;
            _shoot = MakeNoiseBurst("shoot", 0.12f, 0.5f, 900f);
            _hit = MakeTone("hit", 0.07f, 220f, 90f, 0.35f);
            _reload = MakeTone("reload", 0.22f, 500f, 900f, 0.25f);
            _groan = MakeTone("groan", 0.55f, 85f, 55f, 0.4f);
            _hurt = MakeTone("hurt", 0.18f, 180f, 70f, 0.5f);
            _click = MakeTone("click", 0.05f, 800f, 800f, 0.2f);
            _reward = MakeTone("reward", 0.35f, 660f, 1320f, 0.3f);
            _empty = MakeTone("empty", 0.05f, 1400f, 1400f, 0.15f);
        }

        private AudioClip MakeTone(string name, float duration, float fromHz, float toHz, float volume)
        {
            const int rate = 22050;
            int samples = Mathf.Max(1, (int)(duration * rate));
            var data = new float[samples];
            float phase = 0f;
            for (int i = 0; i < samples; i++)
            {
                float t = (float)i / samples;
                float hz = Mathf.Lerp(fromHz, toHz, t);
                phase += 2f * Mathf.PI * hz / rate;
                float envelope = 1f - t;
                data[i] = Mathf.Sin(phase) * volume * envelope;
            }
            var clip = AudioClip.Create(name, samples, 1, rate, false);
            clip.SetData(data, 0);
            return clip;
        }

        private AudioClip MakeNoiseBurst(string name, float duration, float volume, float decayHz)
        {
            const int rate = 22050;
            int samples = Mathf.Max(1, (int)(duration * rate));
            var data = new float[samples];
            var rng = new System.Random(12345);
            float lowpass = 0f;
            float alpha = Mathf.Clamp01(decayHz / rate);
            for (int i = 0; i < samples; i++)
            {
                float t = (float)i / samples;
                float noise = (float)(rng.NextDouble() * 2.0 - 1.0);
                lowpass += alpha * (noise - lowpass);
                data[i] = (noise * 0.6f + lowpass * 0.8f) * volume * (1f - t) * (1f - t);
            }
            var clip = AudioClip.Create(name, samples, 1, rate, false);
            clip.SetData(data, 0);
            return clip;
        }

        private void Play(AudioClip clip, float volumeScale = 1f, float pitch = 1f)
        {
            if (_source == null || clip == null) return;
            _source.pitch = pitch;
            _source.PlayOneShot(clip, volumeScale);
        }

        public void Shoot() { Play(_shoot, 0.8f, Random.Range(0.92f, 1.08f)); }
        public void Hit() { Play(_hit, 0.7f, Random.Range(0.9f, 1.15f)); }
        public void Reload() { Play(_reload); }
        public void Hurt() { Play(_hurt); }
        public void Click() { Play(_click); }
        public void Reward() { Play(_reward); }
        public void EmptyClick() { Play(_empty); }

        public void Groan()
        {
            if (Time.time - _lastGroanTime < 0.7f) return;
            _lastGroanTime = Time.time;
            Play(_groan, 0.55f, Random.Range(0.8f, 1.2f));
        }
    }
}
