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
    this.isDeveloperMode = false;
    this.isTestWeb = window.location.hostname === 'dead-horizon-web-test.onrender.com';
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

    // Jugar permite entrar como invitado; solo el acceso explícito de login
    // abre el modal. Los avisos de sesión sobreviven a la recarga de aislamiento.
    let openAuthOnLaunch = false;
    let authNotice = '';
    try {
      openAuthOnLaunch = sessionStorage.getItem('deadHorizon.openAuthOnLaunch') === '1';
      sessionStorage.removeItem('deadHorizon.openAuthOnLaunch');
      authNotice = sessionStorage.getItem('deadHorizon.authNotice') || '';
      sessionStorage.removeItem('deadHorizon.authNotice');
    } catch (_) {}
    // Acceso obligatorio: sin cuenta verificada en el servidor no se puede jugar.
    try {
      if (localStorage.getItem('deadHorizon.authToken') === 'test-local') {
        localStorage.removeItem('deadHorizon.authToken');
        localStorage.removeItem('deadHorizon.authUser');
        this.token = null; this.user = null;
      }
    } catch (_) {}
    this.authed = false;
    this.overlay.classList.remove('hidden');
    document.body.classList.add('auth-locked');
    if (this.token) {
      // Sesion guardada: no mostrar el login, solo comprobarla.
      if (this.form) this.form.style.display = 'none';
      this.showMessage('Comprobando tu sesion...', false);
    }
    if (!this.token) document.body.classList.add('auth-ready');
    if (authNotice) this.showMessage(authNotice);
    new MutationObserver(() => {
      if (!this.authed && this.overlay.classList.contains('hidden')) this.overlay.classList.remove('hidden');
    }).observe(this.overlay, { attributes: true, attributeFilter: ['class', 'style'] });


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

    // Opción autorizada solo en la web de pruebas; en cualquier otro host
    // ni siquiera se crea el botón.
    if (this.isTestWeb && this.btnGithub) {
      const gmailLabel = document.querySelector('label[for="auth-gmail"]');
      if (gmailLabel) gmailLabel.textContent = 'Gmail o correo Muse (obligatorio para crear tu cuenta):';
      const gmailInput = document.getElementById('auth-gmail');
      if (gmailInput) gmailInput.placeholder = 'tucorreo@gmail.com o tucorreo@muse.ai';
      this.btnDeveloper = document.createElement('button');
      this.btnDeveloper.type = 'button';
      this.btnDeveloper.id = 'btn-auth-developer';
      this.btnDeveloper.className = 'auth-gh';
      this.btnDeveloper.textContent = 'ENTRAR COMO DESARROLLADOR';
      this.btnDeveloper.addEventListener('click', (e) => {
        e.preventDefault();
        this.setDeveloperMode();
      });
      this.btnGithub.insertAdjacentElement('afterend', this.btnDeveloper);
    }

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
    } else if (this.token) {
      // Un JWT almacenado se valida aunque falte el perfil cacheado.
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
          const notice = data.error || 'Tu sesión ya no es válida. Inicia sesión de nuevo.';
          try { sessionStorage.setItem('deadHorizon.authNotice', notice); } catch (_) {}
          localStorage.removeItem('deadHorizon.authToken');
          localStorage.removeItem('deadHorizon.authUser');
          this.token = null;
          this.user = null;
          // Reinicia el juego para reconstruir todas las instancias con scope de invitado.
          window.location.reload();
          return;
        } else {
          this.overlay.classList.remove('hidden'); if (this.form) this.form.style.display = '';
          this.showMessage(data.error || 'No se pudo comprobar la sesión. Comprueba tu conexión e inténtalo otra vez.');
        }
        return;
      }

      const scopeChanged = this.saveSession(this.token, data.user);
      if (scopeChanged) return;
      this.authed = true;
      document.body.classList.remove('auth-locked');
      this.overlay.classList.add('hidden');
      if (this.onAuthenticated) this.onAuthenticated(data.user);
    } catch (_) {
      // Sin conexión con sesión guardada: entra directo a lo local (partida/mapas/modos).
      // Lo que necesita internet queda bloqueado por offline-gate.js.
      if (this.token && this.user) {
        this.authed = true;
        document.body.classList.remove('auth-locked');
        document.body.classList.add('dh-offline-session');
        this.overlay.classList.add('hidden');
        if (this.onAuthenticated) this.onAuthenticated(this.user);
        return;
      }
      // Sin perfil cacheado no hay ámbito de cuenta fiable: descarta el token
      // para impedir que un guardado de invitado se suba bajo una sesión huérfana.
      if (!this.user) {
        localStorage.removeItem('deadHorizon.authToken');
        localStorage.removeItem('deadHorizon.authUser');
        this.token = null;
      }
      this.overlay.classList.remove('hidden'); if (this.form) this.form.style.display = '';
      this.showMessage(navigator.onLine ? 'No se pudo comprobar tu sesión. Comprueba tu conexión e inténtalo otra vez.' : 'Sin conexión: iniciar sesión necesita internet la primera vez.');
    }
  }


  showMessage(text, isError = true) {
    this.errorMsg.textContent = text;
    this.errorMsg.style.color = isError ? '' : '#9be38b';
  }

  setDeveloperMode() {
    if (!this.isTestWeb) return;
    this.isRegisterMode = false;
    this.isDeveloperMode = true;
    this.showMessage('');
    this.tabLogin.classList.add('active');
    this.tabRegister.classList.remove('active');
    this.fieldUsername.style.display = 'none';
    this.fieldNick.style.display = 'none';
    this.fieldEmail.style.display = 'flex';
    if (this.fieldGmail) this.fieldGmail.style.display = 'none';
    if (this.fieldPass2) this.fieldPass2.style.display = 'none';
    if (this.btnGithub) this.btnGithub.style.display = 'none';
    if (this.btnDeveloper) this.btnDeveloper.style.display = 'none';
    const identLabel = document.querySelector('label[for="auth-email"]');
    if (identLabel) identLabel.textContent = 'Usuario:';
    const passLabel = document.querySelector('label[for="auth-password"]');
    if (passLabel) passLabel.textContent = 'Clave de desarrollador:';
    const pw = document.getElementById('auth-password');
    if (pw) { pw.autocomplete = 'current-password'; pw.value = ''; }
    this.btnSubmit.textContent = 'ENTRAR COMO DESARROLLADOR';
  }

  setMode(isRegister) {
    this.isRegisterMode = isRegister;
    this.isDeveloperMode = false;
    if (this.btnGithub) this.btnGithub.style.display = '';
    if (this.btnDeveloper) this.btnDeveloper.style.display = '';
    const identLabel = document.querySelector('label[for="auth-email"]');
    if (identLabel) identLabel.textContent = 'Usuario o Gmail:';
    const passLabel = document.querySelector('label[for="auth-password"]');
    if (passLabel) passLabel.textContent = 'Contraseña de acceso:';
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
      this.btnSubmit.textContent = this.isTestWeb ? 'REGISTRAR CUENTA' : 'REGISTRAR CON GMAIL';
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
    const GMAIL_OK = this.isTestWeb
      ? /^(?:[a-z0-9._%+-]{6,64}@(gmail|googlemail)\.com|[a-z0-9._%+-]{3,64}@muse\.ai)$/
      : /^[a-z0-9._%+-]{6,64}@(gmail|googlemail)\.com$/;

    if (this.isRegisterMode) {
      if (!gmail) {
        this.showMessage(this.isTestWeb ? 'Escribe tu Gmail o correo Muse para crear la cuenta.' : 'Escribe tu Gmail para crear la cuenta.');
        return;
      }
      if (!GMAIL_OK.test(gmail)) {
        this.showMessage(this.isTestWeb ? 'Escribe un Gmail o un correo Muse válido.' : 'Escribe un Gmail válido (ejemplo@gmail.com).');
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

    const endpoint = this.isDeveloperMode
      ? '/api/auth/developer-login'
      : this.isRegisterMode ? '/api/auth/register' : '/api/auth/login';
    const payload = this.isRegisterMode && !this.isDeveloperMode
      ? { email: gmail, handle, username: nick, password }
      : { identifier: ident, password };

    try {
      // Render gratis se duerme: se reintenta solo (hasta 4 veces) para no pedir iniciar sesión de nuevo
      let res = null;
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const maxAttempts = this.isDeveloperMode ? 1 : 4;
      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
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
          if ([502, 503, 504].includes(res.status) && attempt < maxAttempts) {
            this.showMessage(`El servidor está despertando… reintentando (${attempt}/4)`, false);
            await wait(4000);
            continue;
          }
          break;
        } catch (networkErr) {
          clearTimeout(to);
          if (attempt < maxAttempts) {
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
      this.authed = true;
      document.body.classList.remove('auth-locked');
      this.overlay.classList.add('hidden');
      if (this.onAuthenticated) this.onAuthenticated(data.user);
    } catch (err) {
      this.showMessage(err.message);
    } finally {
      this.btnSubmit.disabled = false;
      this.btnSubmit.textContent = this.isDeveloperMode ? 'ENTRAR COMO DESARROLLADOR' : this.isRegisterMode ? (this.isTestWeb ? 'REGISTRAR CUENTA' : 'REGISTRAR CON GMAIL') : 'INGRESAR AL SISTEMA';
    }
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
      this.authed = true;
      document.body.classList.remove('auth-locked');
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
    // Si los datos cargados no son los de esta cuenta, se reinicia
    if (changed) {
      try { if (fresh) sessionStorage.setItem('cx.freshScope', scopeOf(user)); } catch (e) { /* sin sesión */ }
      location.reload();
    }
    return changed;
  }

  logout() {
    // Elimina cualquier resto de la caché local antigua de amigos al cerrar sesión.
    localStorage.removeItem('cloneXit.friends.v1');
    localStorage.removeItem('deadHorizon.authToken');
    localStorage.removeItem('deadHorizon.authUser');
    this.token = null;
    this.user = null;
    // Reinicia el módulo de aislamiento para que ninguna escritura posterior al
    // cierre de sesión siga usando el espacio de la cuenta anterior.
    location.reload();
  }
}
