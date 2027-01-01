using UnityEngine;

namespace DeadHorizonGame
{
    /// <summary>
    /// Jugador: movimiento WASD/flechas o joystick táctil, apuntado con ratón
    /// (o autoapuntado al zombi más cercano al disparar con el botón táctil),
    /// disparo con trazadora, recarga, salto y esprint.
    /// </summary>
    public class PlayerController : MonoBehaviour
    {
        public float Health { get; private set; }
        public float MaxHealth { get; private set; }
        public int AmmoInMagazine { get; private set; }
        public int MagazineSize { get; private set; }
        public bool IsReloading { get; private set; }
        public bool IsDead { get { return Health <= 0f; } }

        /// <summary>Vector del joystick táctil (-1..1), lo escribe el HUD.</summary>
        public Vector2 TouchMove;
        /// <summary>Botón táctil de disparo mantenido, lo escribe el HUD.</summary>
        public bool TouchFireHeld;

        private GameManager _manager;
        private CharacterController _controller;
        private HumanoidVisual _visual;
        private LineRenderer _tracer;
        private GameObject _muzzleFlash;
        private Light _muzzleLight;
        private float _damage;
        private float _verticalVelocity;
        private float _fireCooldown;
        private float _reloadTimer;
        private float _tracerTimer;
        private float _walkPhase;
        private Vector3 _aimPoint;
        private bool _hasAimPoint;

        private const float WalkSpeed = 6.2f;
        private const float SprintSpeed = 8.8f;
        private const float FireInterval = 0.14f;
        private const float ReloadDuration = 1.35f;
        private const float WeaponRange = 62f;

        public void Init(GameManager manager)
        {
            _manager = manager;
            _controller = gameObject.AddComponent<CharacterController>();
            _controller.center = new Vector3(0f, 0.95f, 0f);
            _controller.radius = 0.42f;
            _controller.height = 1.9f;
            _controller.stepOffset = 0.35f;
            _visual = WorldBuilder.BuildSurvivor(transform);

            // Trazadora del disparo.
            var tracerGo = new GameObject("Trazadora");
            tracerGo.transform.SetParent(transform, false);
            _tracer = tracerGo.AddComponent<LineRenderer>();
            _tracer.positionCount = 2;
            _tracer.startWidth = 0.045f;
            _tracer.endWidth = 0.015f;
            _tracer.useWorldSpace = true;
            Shader shader = Shader.Find("Universal Render Pipeline/Unlit");
            if (shader == null) shader = Shader.Find("Sprites/Default");
            var tracerMaterial = new Material(shader);
            tracerMaterial.color = new Color(1f, 0.78f, 0.35f, 0.9f);
            _tracer.material = tracerMaterial;
            _tracer.enabled = false;

            // Fogonazo.
            _muzzleFlash = WorldBuilder.Primitive(PrimitiveType.Sphere, _visual.Muzzle,
                "Fogonazo", Vector3.zero, new Vector3(0.34f, 0.34f, 0.5f),
                new Color(1f, 0.72f, 0.25f), emission: 2.2f);
            _muzzleFlash.SetActive(false);
            var lightGo = new GameObject("LuzFogonazo");
            lightGo.transform.SetParent(_visual.Muzzle, false);
            _muzzleLight = lightGo.AddComponent<Light>();
            _muzzleLight.type = LightType.Point;
            _muzzleLight.color = new Color(1f, 0.7f, 0.35f);
            _muzzleLight.intensity = 0f;
            _muzzleLight.range = 9f;
            _muzzleLight.shadows = LightShadows.None;

            MaxHealth = 100f;
            Health = MaxHealth;
            MagazineSize = 30;
            AmmoInMagazine = MagazineSize;
            _damage = 26f;
        }

        public void ResetForMatch(float maxHealth, int magazineSize, float damage)
        {
            MaxHealth = maxHealth;
            Health = maxHealth;
            MagazineSize = magazineSize;
            AmmoInMagazine = magazineSize;
            _damage = damage;
            IsReloading = false;
            _reloadTimer = 0f;
            _fireCooldown = 0f;
            _verticalVelocity = 0f;
            TouchMove = Vector2.zero;
            TouchFireHeld = false;
            _controller.enabled = false;
            transform.position = new Vector3(0f, 0.05f, 0f);
            transform.rotation = Quaternion.Euler(0f, 180f, 0f);
            _controller.enabled = true;
            _visual.Root.localRotation = Quaternion.identity;
            _visual.Root.localPosition = Vector3.zero;
        }

        public void SetLobbyPose()
        {
            _controller.enabled = false;
            transform.position = new Vector3(0f, 0.12f, 0f);
            transform.rotation = Quaternion.Euler(0f, 180f, 0f);
            _controller.enabled = true;
            _visual.Root.localRotation = Quaternion.identity;
            _visual.Root.localPosition = Vector3.zero;
        }

        public void Heal(float amount)
        {
            Health = Mathf.Min(MaxHealth, Health + amount);
        }

        public void ApplyDamage(float amount)
        {
            if (IsDead) return;
            Health = Mathf.Max(0f, Health - amount);
            if (IsDead)
            {
                _visual.Root.localRotation = Quaternion.Euler(-88f, 0f, 0f);
                _manager.OnPlayerDied();
            }
        }

        public void StartReload()
        {
            if (IsReloading || AmmoInMagazine >= MagazineSize || IsDead) return;
            IsReloading = true;
            _reloadTimer = ReloadDuration;
            _manager.Audio.Reload();
        }

        private void Update()
        {
            if (_tracerTimer > 0f)
            {
                _tracerTimer -= Time.deltaTime;
                if (_tracerTimer <= 0f)
                {
                    _tracer.enabled = false;
                    _muzzleFlash.SetActive(false);
                    _muzzleLight.intensity = 0f;
                }
            }

            if (_manager == null) return;

            if (_manager.State == GameManager.GameState.Lobby)
            {
                // En el lobby el personaje gira despacio sobre el podio.
                transform.Rotate(0f, 14f * Time.deltaTime, 0f);
                _visual.Body.localPosition = new Vector3(0f,
                    0.95f + Mathf.Sin(Time.time * 1.8f) * 0.02f, 0f);
                return;
            }

            if (!_manager.IsPlaying || IsDead) return;

            HandleMovement();
            HandleAim();
            HandleWeapon();
            Animate();
        }

        private Vector2 ReadMoveInput()
        {
            float x = 0f, z = 0f;
            if (Input.GetKey(KeyCode.A) || Input.GetKey(KeyCode.LeftArrow)) x -= 1f;
            if (Input.GetKey(KeyCode.D) || Input.GetKey(KeyCode.RightArrow)) x += 1f;
            if (Input.GetKey(KeyCode.S) || Input.GetKey(KeyCode.DownArrow)) z -= 1f;
            if (Input.GetKey(KeyCode.W) || Input.GetKey(KeyCode.UpArrow)) z += 1f;
            var keyboard = new Vector2(x, z);
            if (keyboard.sqrMagnitude > 0.01f) return Vector2.ClampMagnitude(keyboard, 1f);
            return Vector2.ClampMagnitude(TouchMove, 1f);
        }

        private void HandleMovement()
        {
            Vector2 input = ReadMoveInput();
            bool sprint = Input.GetKey(KeyCode.LeftShift) || Input.GetKey(KeyCode.RightShift) ||
                          input.magnitude > 0.92f;
            float speed = sprint ? SprintSpeed : WalkSpeed;
            Vector3 move = new Vector3(input.x, 0f, input.y) * speed;

            if (_controller.isGrounded)
            {
                _verticalVelocity = -1.5f;
                if (Input.GetKeyDown(KeyCode.Space)) _verticalVelocity = 6.4f;
            }
            else
            {
                _verticalVelocity -= 18f * Time.deltaTime;
            }
            move.y = _verticalVelocity;
            _controller.Move(move * Time.deltaTime);

            float limit = WorldBuilder.ArenaHalfSize - 1.4f;
            Vector3 pos = transform.position;
            pos.x = Mathf.Clamp(pos.x, -limit, limit);
            pos.z = Mathf.Clamp(pos.z, -limit, limit);
            transform.position = pos;

            _walkPhase += Time.deltaTime * input.magnitude * (sprint ? 13f : 10f);
            _manager.LastMoveMagnitude = input.magnitude;
        }

        private void HandleAim()
        {
            _hasAimPoint = false;
            bool usingTouchFire = TouchFireHeld && Input.touchCount > 0;

            if (usingTouchFire)
            {
                // Autoapuntado móvil: zombi vivo más cercano en rango.
                Zombie nearest = _manager.NearestZombie(transform.position, WeaponRange);
                if (nearest != null)
                {
                    _aimPoint = nearest.transform.position + Vector3.up * 1.2f;
                    _hasAimPoint = true;
                }
            }
            else if (Camera.main != null && Input.mousePresent)
            {
                Ray ray = Camera.main.ScreenPointToRay(Input.mousePosition);
                var plane = new Plane(Vector3.up, new Vector3(0f, 1.2f, 0f));
                float enter;
                if (plane.Raycast(ray, out enter))
                {
                    _aimPoint = ray.GetPoint(enter);
                    _hasAimPoint = true;
                }
            }

            Vector3 lookDirection;
            if (_hasAimPoint)
            {
                lookDirection = _aimPoint - transform.position;
            }
            else
            {
                Vector2 input = ReadMoveInput();
                lookDirection = new Vector3(input.x, 0f, input.y);
            }
            lookDirection.y = 0f;
            if (lookDirection.sqrMagnitude > 0.04f)
            {
                Quaternion target = Quaternion.LookRotation(lookDirection.normalized, Vector3.up);
                transform.rotation = Quaternion.Slerp(transform.rotation, target,
                    18f * Time.deltaTime);
            }
        }

        private void HandleWeapon()
        {
            _fireCooldown -= Time.deltaTime;

            if (IsReloading)
            {
                _reloadTimer -= Time.deltaTime;
                if (_reloadTimer <= 0f)
                {
                    IsReloading = false;
                    AmmoInMagazine = MagazineSize;
                }
                return;
            }

            if (Input.GetKeyDown(KeyCode.R)) StartReload();

            bool firing = Input.GetMouseButton(0) || TouchFireHeld;
            // No disparar al pulsar botones de la interfaz con el ratón.
            if (Input.GetMouseButton(0) && _manager.PointerOverUI) firing = TouchFireHeld;
            if (!firing || _fireCooldown > 0f) return;

            if (AmmoInMagazine <= 0)
            {
                _fireCooldown = 0.3f;
                _manager.Audio.EmptyClick();
                StartReload();
                return;
            }

            _fireCooldown = FireInterval;
            AmmoInMagazine--;
            Shoot();
            if (AmmoInMagazine <= 0) StartReload();
        }

        private void Shoot()
        {
            _manager.Audio.Shoot();
            Vector3 origin = _visual.Muzzle.position;
            Vector3 direction = transform.forward;
            direction.y = 0f;
            direction.Normalize();
            // Dispersión ligera.
            direction = Quaternion.Euler(0f, Random.Range(-1.1f, 1.1f), 0f) * direction;

            Vector3 endPoint = origin + direction * WeaponRange;
            RaycastHit hit;
            if (Physics.Raycast(origin, direction, out hit, WeaponRange, ~0,
                    QueryTriggerInteraction.Ignore))
            {
                endPoint = hit.point;
                Zombie zombie = hit.collider.GetComponentInParent<Zombie>();
                if (zombie != null && !zombie.IsDead)
                {
                    float headHeight = zombie.transform.position.y +
                                       (zombie.IsBrute ? 2.15f : 1.5f);
                    bool headshot = hit.point.y > headHeight;
                    zombie.TakeDamage(_damage * (headshot ? 2f : 1f));
                    _manager.Audio.Hit();
                    _manager.OnZombieHit(headshot);
                }
            }

            _tracer.SetPosition(0, origin);
            _tracer.SetPosition(1, endPoint);
            _tracer.enabled = true;
            _muzzleFlash.SetActive(true);
            _muzzleFlash.transform.localScale = Vector3.one *
                Random.Range(0.28f, 0.42f);
            _muzzleLight.intensity = 2.4f;
            _tracerTimer = 0.055f;

            // Retroceso visual breve.
            _visual.Body.localPosition = new Vector3(0f, 0.95f, -0.05f);
        }

        private void Animate()
        {
            float magnitude = _manager.LastMoveMagnitude;
            float swing = Mathf.Sin(_walkPhase) * 38f * magnitude;
            _visual.LeftLeg.localRotation = Quaternion.Euler(swing, 0f, 0f);
            _visual.RightLeg.localRotation = Quaternion.Euler(-swing, 0f, 0f);
            float bob = Mathf.Abs(Mathf.Sin(_walkPhase)) * 0.06f * magnitude;
            Vector3 bodyPos = _visual.Body.localPosition;
            bodyPos.y = 0.95f + bob;
            bodyPos.z = Mathf.Lerp(bodyPos.z, 0f, 12f * Time.deltaTime);
            _visual.Body.localPosition = bodyPos;
        }
    }
}
