// Dead Horizon - Cliente de autenticación (Render + Neon + Gmail + GitHub)
// Las cuentas nuevas deben verificarse por correo antes de poder iniciar sesión.
import { scopeOf, accountScope } from './account-scope.js';
import { getApiBase } from './api-config.js';

export class AuthClient {
  constructor(onAuthenticated) {
    this.onAuthenticated = onAuthenticated;
    this.apiBase = getApiBase();
    this.token = localStorage.getItem('deadHorizon.authToken');
    this.user = null;
    try {
      this.user = JSON.parse(localStorage.getItem('deadHorizon.authUser'));
    } catch (_) {}

    this.isRegisterMode = false;
    this.initUI();
  }

  initUI() {
    this.overlay = document.getElementById('modal-auth');
    this.form = document.getElementById('form-auth');
    this.tabLogin = document.getElementById('tab-login');
    this.tabRegister = document.getElementById('tab-register');
    this.fieldUsername = document.getElementById('field-username');
    this.fieldNick = document.getElementById('field-nick');
    this.fieldEmail = document.getElementById('field-email');
    this.fieldGmail = document.getElementById('field-gmail');
    this.fieldPass2 = document.getElementById('field-pass2');
    this.errorMsg = document.getElementById('auth-error-msg');
    this.btnSubmit = document.getElementById('btn-auth-submit');
    this.btnGithub = document.getElementById('btn-auth-github');

    if (!this.overlay) return;

    // Recupera el aviso después de reiniciar el ámbito local de la cuenta.
    try {
      const notice = sessionStorage.getItem('deadHorizon.authNotice');
      if (notice) {
        sessionStorage.removeItem('deadHorizon.authNotice');
        this.overlay.classList.remove('hidden');
        this.showMessage(notice);
      }
    } catch (_) {}

    // La web/lobby pública se muestra primero. La autenticación se abre bajo demanda.
    // La sesión local nunca se considera válida hasta validarla con el servidor.
    const openAuth = document.getElementById('btn-open-auth');
    openAuth?.addEventListener('click', (e) => {
      e.preventDefault();
      this.overlay.classList.remove('hidden');
      this.setMode(false);
    });

    // Cerrar sesión: elimina únicamente las credenciales de autenticación y vuelve al acceso público.
    const logoutBtn = document.getElementById('btn-logout');
    this.openAuthButton = openAuth;
    this.logoutButton = logoutBtn;
    this._paintAuthControls(!!(this.token && this.user));
    logoutBtn?.addEventListener('click', (e) => {
      e.preventDefault();
      if (!window.confirm('¿Cerrar sesión de esta cuenta? Tus partidas guardadas en la nube no se borrarán.')) return;
      this.logout();
    });

    // Modo prueba local: entra directo al lobby sin servidor (cuenta "test", apodo "test-prueba")
    const testBtn = document.getElementById('btn-auth-test');
    const testBox = document.getElementById('auth-test-box');
    testBtn?.addEventListener('click', (e) => {
      e.preventDefault();
      if (testBox) { testBox.classList.toggle('open'); document.getElementById('auth-test-pass')?.focus(); }
    });
    const goTest = () => {
      const pass = (document.getElementById('auth-test-pass')?.value || '');
      if (pass !== 'Yk') { this.showMessage('Contraseña de prueba incorrecta.'); return; }
      this.startTestMode();
    };
    document.getElementById('auth-test-go')?.addEventListener('click', (e) => { e.preventDefault(); goTest(); });
    document.getElementById('auth-test-pass')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); goTest(); } });

    this.tabLogin?.addEventListener('click', (e) => {
      e.preventDefault();
      this.setMode(false);
    });

    this.tabRegister?.addEventListener('click', (e) => {
      e.preventDefault();
      this.setMode(true);
    });

    this.form?.addEventListener('submit', (e) => {
      e.preventDefault();
      this.handleSubmit();
    });

    this.btnGithub?.addEventListener('click', (e) => {
      e.preventDefault();
      this.handleGithubAuth();
    });

    // Regreso OAuth: exige el state aleatorio guardado antes de salir a GitHub.
    const urlParams = new URLSearchParams(window.location.search);
    const ghCode = urlParams.get('code');
    const ghError = urlParams.get('error');
    if (ghError) {
      try { sessionStorage.removeItem('deadHorizon.githubOAuthState'); } catch (_) {}
      window.history.replaceState({}, document.title, window.location.pathname);
      this.showMessage(ghError === 'access_denied'
        ? 'Cancelaste el acceso con GitHub.'
        : 'GitHub no pudo completar el acceso. Inténtalo otra vez.');
    } else if (ghCode) {
      const returnedState = urlParams.get('state') || '';
      let expectedState = '';
      try { expectedState = sessionStorage.getItem('deadHorizon.githubOAuthState') || ''; } catch (_) {}
      try { sessionStorage.removeItem('deadHorizon.githubOAuthState'); } catch (_) {}
      if (!expectedState || !returnedState || returnedState !== expectedState) {
        window.history.replaceState({}, document.title, window.location.pathname);
        this.showMessage('No se pudo validar el regreso de GitHub. Inicia el acceso otra vez.');
      } else {
        this.exchangeGithubCode(ghCode);
      }
    } else if (this.token === 'test-local' && this.user?.isTest) {
      // El modo de prueba es local por diseño y no debe validarse contra la API.
      this.overlay.classList.add('hidden');
      if (this.onAuthenticated) this.onAuthenticated(this.user);
    } else if (this.token && this.user) {
      this.validateStoredSession();
    }
  }

  async validateStoredSession() {
    try {
      const response = await fetch(this.apiBase + '/api/auth/me', {
        headers: { Authorization: `Bearer ${this.token}` }
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.success || !data.user) {
        if (response.status === 401 || response.status === 403 || response.status === 404) {
          // El módulo account-scope se inicializa una sola vez al cargar la página.
          // Recargar tras invalidar el JWT restablece el ámbito sin cuenta y evita
          // que el lobby siga leyendo/escribiendo datos bajo la identidad anterior.
          const notice = data.error || 'Tu sesión ya no es válida. Inicia sesión de nuevo.';
          try { sessionStorage.setItem('deadHorizon.authNotice', notice); } catch (_) {}
          localStorage.removeItem('deadHorizon.authToken');
          localStorage.removeItem('deadHorizon.authUser');
          this.token = null;
          this.user = null;
          window.location.reload();
          return;
        } else {
          this.overlay.classList.remove('hidden');
          this.showMessage(data.error || 'No se pudo comprobar la sesión. Comprueba tu conexión e inténtalo otra vez.');
        }
        return;
      }

      const scopeChanged = this.saveSession(this.token, data.user);
      if (scopeChanged) return;
      this.overlay.classList.add('hidden');
      if (this.onAuthenticated) this.onAuthenticated(data.user);
    } catch (_) {
      // Fallar de forma segura: no se entra al juego con una sesión sin validar.
      this.overlay.classList.remove('hidden');
      this.showMessage('No se pudo comprobar tu sesión. Comprueba tu conexión e inténtalo otra vez.');
    }
  }

  // Cuenta local de pruebas: sin servidor, sin sincronización en la nube
  startTestMode() {
    const user = { id: 'test', username: 'test-prueba', handle: 'test', email: 'test@local', isTest: true };
    const changed = scopeOf(user) !== scopeOf(this.user);
    this.saveSession('test-local', user);
    if (changed) return; // la página se recarga y entra directo con la sesión guardada
    this.overlay.classList.add('hidden');
    if (this.onAuthenticated) this.onAuthenticated(user);
  }

  _paintAuthControls(authenticated) {
    if (this.openAuthButton) this.openAuthButton.style.display = authenticated ? 'none' : '';
    if (this.logoutButton) this.logoutButton.style.display = authenticated ? '' : 'none';
  }

  showMessage(text, isError = true) {
    this.errorMsg.textContent = text;
    this.errorMsg.style.color = isError ? '' : '#9be38b';
  }

  setMode(isRegister) {
    this.isRegisterMode = isRegister;
    this.showMessage('');
    if (isRegister) {
      this.tabRegister.classList.add('active');
      this.tabLogin.classList.remove('active');
      this.fieldUsername.style.display = 'flex';
      this.fieldNick.style.display = 'flex';
      this.fieldEmail.style.display = 'none';
      if (this.fieldGmail) this.fieldGmail.style.display = 'flex';
      if (this.fieldPass2) this.fieldPass2.style.display = 'flex';
      const pw = document.getElementById('auth-password'); if (pw) pw.autocomplete = 'new-password';
      this.btnSubmit.textContent = 'REGISTRAR CON GMAIL';
    } else {
      this.tabLogin.classList.add('active');
      this.tabRegister.classList.remove('active');
      this.fieldUsername.style.display = 'none';
      this.fieldNick.style.display = 'none';
      this.fieldEmail.style.display = 'flex';
      if (this.fieldGmail) this.fieldGmail.style.display = 'none';
      if (this.fieldPass2) this.fieldPass2.style.display = 'none';
      const pw = document.getElementById('auth-password'); if (pw) pw.autocomplete = 'current-password';
      this.btnSubmit.textContent = 'INGRESAR AL SISTEMA';
    }
  }

  async handleSubmit() {
    const ident = (document.getElementById('auth-email')?.value || '').trim();
    const password = document.getElementById('auth-password').value;
    const handle = (document.getElementById('auth-handle')?.value || '').trim();
    const nick = (document.getElementById('auth-nick')?.value || '').trim();
    const NAME_OK = /^[A-Za-z0-9_.-]{3,16}$/;
    const gmail = (document.getElementById('auth-gmail')?.value || '').trim().toLowerCase();
    const password2 = document.getElementById('auth-password2')?.value || '';
    const GMAIL_OK = /^[a-z0-9._%+-]{6,64}@(gmail|googlemail)\.com$/;

    if (this.isRegisterMode) {
      if (!gmail) {
        this.showMessage('Escribe tu Gmail para crear la cuenta.');
        return;
      }
      if (!GMAIL_OK.test(gmail)) {
        this.showMessage('Escribe un Gmail válido (ejemplo@gmail.com).');
        return;
      }
      if (!NAME_OK.test(handle)) {
        this.showMessage('El User debe tener de 3 a 16 caracteres (letras, números, _ . -).');
        return;
      }
      if (!NAME_OK.test(nick)) {
        this.showMessage('El Apodo debe tener de 3 a 16 caracteres (letras, números, _ . -).');
        return;
      }
      if (password.length < 8) {
        this.showMessage('La contraseña debe tener al menos 8 caracteres.');
        return;
      }
      if (password !== password2) {
        this.showMessage('Las contraseñas no coinciden.');
        return;
      }
    }

    this.showMessage('');
    this.btnSubmit.disabled = true;
    this.btnSubmit.textContent = 'Conectando con el servidor...';

    const endpoint = this.isRegisterMode ? '/api/auth/register' : '/api/auth/login';
    const payload = this.isRegisterMode
      ? { email: gmail, handle, username: nick, password, playerId: this.localPlayerId() }
      : { identifier: ident, password };

    try {
      // Render gratis se duerme: se reintenta solo (hasta 4 veces) para no pedir iniciar sesión de nuevo
      let res = null;
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      for (let attempt = 1; attempt <= 4; attempt++) {
        const ctl = new AbortController();
        const to = setTimeout(() => ctl.abort(), 25000);
        try {
          res = await fetch(this.apiBase + endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
            signal: ctl.signal
          });
          clearTimeout(to);
          if ([502, 503, 504].includes(res.status) && attempt < 4) {
            this.showMessage(`El servidor está despertando… reintentando (${attempt}/4)`, false);
            await wait(4000);
            continue;
          }
          break;
        } catch (networkErr) {
          clearTimeout(to);
          if (attempt < 4) {
            this.showMessage(`El servidor está despertando… reintentando (${attempt}/4)`, false);
            await wait(4000);
            continue;
          }
          throw new Error('Sin conexión con el servidor. Si ya tienes sesión guardada, el juego la usará.');
        }
      }

      const data = await res.json().catch(() => ({}));

      // Cuenta nueva: no entra al juego hasta verificar el correo
      if (res.ok && data.requiresVerification) {
        this.setMode(false);
        document.getElementById('auth-password').value = '';
        const p2 = document.getElementById('auth-password2'); if (p2) p2.value = '';
        this.showMessage(data.message || 'Revisa tu correo para verificar la cuenta.', false);
        return;
      }

      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Fallo en la autenticación');
      }

      const scopeChanged = this.saveSession(data.token, data.user, this.isRegisterMode);
      if (scopeChanged) return; // No ejecutar callbacks con el espacio de la cuenta anterior.
      this.overlay.classList.add('hidden');
      if (this.onAuthenticated) this.onAuthenticated(data.user);
    } catch (err) {
      this.showMessage(err.message);
    } finally {
      this.btnSubmit.disabled = false;
      this.btnSubmit.textContent = this.isRegisterMode ? 'REGISTRAR CON GMAIL' : 'INGRESAR AL SISTEMA';
    }
  }

  // ID de jugador del juego (se guarda en el navegador) para mantenerlo igual en el servidor
  localPlayerId() {
    try {
      const id = (JSON.parse(localStorage.getItem('cloneXit.identity.v1')) || {}).id || '';
      return /^CX-[A-Za-z0-9]{4}-[A-Za-z0-9]{4}$/.test(id) ? id : null;
    } catch (e) { return null; }
  }

  // Inicio real con GitHub OAuth (el servidor entrega el client_id)
  async handleGithubAuth() {
    this.showMessage('');
    try {
      const res = await fetch(this.apiBase + '/api/auth/github/config');
      const cfg = await res.json();
      if (!cfg.clientId) throw new Error('GitHub no está configurado en el servidor.');

      const bytes = new Uint8Array(32);
      if (!window.crypto?.getRandomValues) throw new Error('Este navegador no permite iniciar un acceso seguro.');
      window.crypto.getRandomValues(bytes);
      const state = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
      try { sessionStorage.setItem('deadHorizon.githubOAuthState', state); }
      catch (_) { throw new Error('No se pudo guardar la validación temporal. Revisa el almacenamiento del navegador.'); }

      const redirectUri = window.location.origin + window.location.pathname;
      const params = new URLSearchParams({
        client_id: cfg.clientId,
        redirect_uri: redirectUri,
        scope: 'user:email',
        state
      });
      window.location.href = 'https://github.com/login/oauth/authorize?' + params.toString();
    } catch (err) {
      this.showMessage('Error GitHub: ' + err.message);
    }
  }

  async exchangeGithubCode(code) {
    this.overlay.classList.remove('hidden');
    this.showMessage('Sincronizando con cuenta de GitHub...', false);
    try {
      const res = await fetch(this.apiBase + '/api/auth/github', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code })
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Respuesta inválida');

      const scopeChanged = this.saveSession(data.token, data.user);
      if (scopeChanged) return; // El reload inicializa el aislamiento antes de entrar al juego.
      window.history.replaceState({}, document.title, window.location.pathname);
      this.overlay.classList.add('hidden');
      if (this.onAuthenticated) this.onAuthenticated(data.user);
    } catch (err) {
      window.history.replaceState({}, document.title, window.location.pathname);
      this.showMessage('Error GitHub: ' + err.message);
    }
  }

  saveSession(token, user, fresh = false) {
    // Se compara con la cuenta cuyos datos están cargados: tras «Cerrar sesión» no hay usuario anterior
    const changed = scopeOf(user) !== accountScope();
    this.token = token;
    this.user = user;
    localStorage.setItem('deadHorizon.authToken', token);
    localStorage.setItem('deadHorizon.authUser', JSON.stringify(user));
    this._paintAuthControls(true);
    // Si los datos cargados no son los de esta cuenta, se reinicia
    if (changed) {
      try { if (fresh) sessionStorage.setItem('cx.freshScope', scopeOf(user)); } catch (e) { /* sin sesión */ }
      location.reload();
    }
    return changed;
  }

  logout() {
    localStorage.removeItem('deadHorizon.authToken');
    localStorage.removeItem('deadHorizon.authUser');
    this.token = null;
    this.user = null;
    // Reinicia el módulo de aislamiento para que ninguna escritura posterior al
    // cierre de sesión siga usando el espacio de la cuenta anterior.
    location.reload();
  }
}
