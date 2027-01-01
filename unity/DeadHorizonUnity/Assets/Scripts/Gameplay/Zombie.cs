using UnityEngine;

namespace DeadHorizonGame
{
    /// <summary>
    /// Zombi de oleada: persigue al jugador, esquiva obstáculos de forma simple,
    /// ataca cuerpo a cuerpo y muere con animación de caída.
    /// </summary>
    public class Zombie : MonoBehaviour
    {
        public bool IsBrute { get; private set; }
        public bool IsDead { get; private set; }
        public float Health { get; private set; }
        public float MaxHealth { get; private set; }

        private GameManager _manager;
        private Transform _player;
        private HumanoidVisual _visual;
        private CapsuleCollider _collider;
        private Transform _healthBarPivot;
        private Transform _healthBarFill;
        private float _speed;
        private float _damage;
        private float _attackCooldown;
        private float _walkPhase;
        private float _flashTimer;
        private float _deathTimer;
        private float _groanTimer;
        private MaterialPropertyBlock _flashBlock;

        public void Init(GameManager manager, Transform player, float health, float speed,
            float damage, bool brute, System.Random rng)
        {
            _manager = manager;
            _player = player;
            IsBrute = brute;
            MaxHealth = health;
            Health = health;
            _speed = speed;
            _damage = damage;
            _walkPhase = (float)rng.NextDouble() * 10f;
            _groanTimer = 1f + (float)rng.NextDouble() * 4f;
            _flashBlock = new MaterialPropertyBlock();

            if (brute) transform.localScale = Vector3.one * 1.45f;
            _visual = WorldBuilder.BuildZombie(transform, rng, brute);

            _collider = gameObject.AddComponent<CapsuleCollider>();
            _collider.center = new Vector3(0f, 0.95f, 0f);
            _collider.radius = brute ? 0.52f : 0.42f;
            _collider.height = 1.9f;

            // Barra de salud flotante (siempre mira a la cámara).
            var pivot = new GameObject("BarraSalud");
            pivot.transform.SetParent(transform, false);
            pivot.transform.localPosition = new Vector3(0f, 2.25f, 0f);
            _healthBarPivot = pivot.transform;
            WorldBuilder.Primitive(PrimitiveType.Cube, _healthBarPivot, "Fondo",
                Vector3.zero, new Vector3(0.95f, 0.13f, 0.03f), new Color(0f, 0f, 0f, 0.7f));
            var fill = WorldBuilder.Primitive(PrimitiveType.Cube, _healthBarPivot, "Relleno",
                new Vector3(0f, 0f, -0.03f), new Vector3(0.9f, 0.09f, 0.03f),
                new Color(0.75f, 0.2f, 0.16f), emission: 0.5f);
            _healthBarFill = fill.transform;
        }

        private void Update()
        {
            if (IsDead)
            {
                _deathTimer += Time.deltaTime;
                // Caída hacia atrás y hundimiento final.
                float fall = Mathf.Clamp01(_deathTimer * 2.2f);
                _visual.Root.localRotation = Quaternion.Euler(-88f * fall, 0f, 0f);
                if (_deathTimer > 0.9f)
                    _visual.Root.localPosition = Vector3.down * (_deathTimer - 0.9f) * 0.8f;
                if (_deathTimer > 1.7f) Destroy(gameObject);
                return;
            }

            if (_flashTimer > 0f)
            {
                _flashTimer -= Time.deltaTime;
                if (_flashTimer <= 0f) ClearFlash();
            }

            if (_manager == null || !_manager.IsPlaying || _player == null) return;

            Vector3 toPlayer = _player.position - transform.position;
            toPlayer.y = 0f;
            float distance = toPlayer.magnitude;
            Vector3 direction = distance > 0.01f ? toPlayer / distance : transform.forward;

            float attackRange = IsBrute ? 2.1f : 1.55f;
            if (distance > attackRange)
            {
                // Evitación simple: si hay un obstáculo delante, desliza de lado.
                Vector3 move = direction;
                Vector3 origin = transform.position + Vector3.up * 1f;
                RaycastHit hit;
                if (Physics.Raycast(origin, direction, out hit, 1.4f, ~0,
                        QueryTriggerInteraction.Ignore))
                {
                    if (hit.collider.GetComponentInParent<PlayerController>() == null &&
                        hit.collider.GetComponentInParent<Zombie>() == null)
                    {
                        Vector3 side = Vector3.Cross(Vector3.up, direction);
                        float sign = Vector3.Dot(side, hit.normal) >= 0f ? 1f : -1f;
                        move = (direction * 0.35f + side * sign).normalized;
                    }
                }
                transform.position += move * _speed * Time.deltaTime;
                float limit = WorldBuilder.ArenaHalfSize - 1.2f;
                Vector3 pos = transform.position;
                pos.x = Mathf.Clamp(pos.x, -limit, limit);
                pos.z = Mathf.Clamp(pos.z, -limit, limit);
                pos.y = 0f;
                transform.position = pos;
            }
            else
            {
                _attackCooldown -= Time.deltaTime;
                if (_attackCooldown <= 0f)
                {
                    _attackCooldown = IsBrute ? 1.3f : 0.95f;
                    _manager.DamagePlayer(_damage);
                    // Zarpazo: los brazos bajan de golpe.
                    _visual.LeftArm.localRotation = Quaternion.Euler(-45f, 0f, 10f);
                    _visual.RightArm.localRotation = Quaternion.Euler(-45f, 0f, -10f);
                }
            }

            // Orientación suave hacia el jugador.
            if (distance > 0.05f)
            {
                Quaternion target = Quaternion.LookRotation(direction, Vector3.up);
                transform.rotation = Quaternion.Slerp(transform.rotation, target,
                    6f * Time.deltaTime);
            }

            Animate(distance > attackRange);

            _groanTimer -= Time.deltaTime;
            if (_groanTimer <= 0f)
            {
                _groanTimer = 2.5f + Random.value * 4f;
                if (distance < 26f) _manager.Audio.Groan();
            }
        }

        private void Animate(bool moving)
        {
            _walkPhase += Time.deltaTime * (moving ? _speed * 2.4f : 1.2f);
            float swing = moving ? Mathf.Sin(_walkPhase) * 34f : Mathf.Sin(_walkPhase) * 4f;
            _visual.LeftLeg.localRotation = Quaternion.Euler(swing, 0f, 0f);
            _visual.RightLeg.localRotation = Quaternion.Euler(-swing, 0f, 0f);
            float armSway = Mathf.Sin(_walkPhase * 0.7f) * 7f;
            // Recupera la pose de brazos extendidos tras el zarpazo.
            _visual.LeftArm.localRotation = Quaternion.Slerp(_visual.LeftArm.localRotation,
                Quaternion.Euler(-88f + armSway, 0f, 6f), 5f * Time.deltaTime);
            _visual.RightArm.localRotation = Quaternion.Slerp(_visual.RightArm.localRotation,
                Quaternion.Euler(-80f - armSway, 0f, -8f), 5f * Time.deltaTime);
            _visual.Body.localPosition = new Vector3(0f,
                0.95f + Mathf.Abs(Mathf.Sin(_walkPhase)) * 0.05f, 0f);
        }

        private void LateUpdate()
        {
            if (_healthBarPivot == null || Camera.main == null) return;
            _healthBarPivot.rotation = Camera.main.transform.rotation;
            float fraction = MaxHealth > 0f ? Mathf.Clamp01(Health / MaxHealth) : 0f;
            _healthBarFill.localScale = new Vector3(0.9f * fraction, 0.09f, 0.03f);
            _healthBarFill.localPosition = new Vector3(-0.45f * (1f - fraction), 0f, -0.03f);
            _healthBarPivot.gameObject.SetActive(!IsDead && Health < MaxHealth);
        }

        public void TakeDamage(float amount)
        {
            if (IsDead) return;
            Health -= amount;
            Flash();
            if (Health <= 0f) Die();
        }

        private void Flash()
        {
            _flashTimer = 0.09f;
            _flashBlock.SetColor("_BaseColor", new Color(1f, 0.35f, 0.3f));
            _flashBlock.SetColor("_Color", new Color(1f, 0.35f, 0.3f));
            foreach (Renderer renderer in _visual.Renderers)
                if (renderer != null) renderer.SetPropertyBlock(_flashBlock);
        }

        private void ClearFlash()
        {
            if (_visual == null) return;
            foreach (Renderer renderer in _visual.Renderers)
                if (renderer != null) renderer.SetPropertyBlock(null);
        }

        private void Die()
        {
            IsDead = true;
            _deathTimer = 0f;
            if (_collider != null) _collider.enabled = false;
            if (_healthBarPivot != null) _healthBarPivot.gameObject.SetActive(false);
            ClearFlash();
            _manager.OnZombieKilled(this);
        }
    }
}
