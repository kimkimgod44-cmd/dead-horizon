// Dead Horizon - Cliente de autenticación (Render + Neon + Gmail + GitHub)
// Las cuentas nuevas deben verificarse por correo antes de poder iniciar sesión.
export class AuthClient {
  constructor(onAuthenticated) {
    this.onAuthenticated = onAuthenticated;
    this.apiBase = localStorage.getItem('deadHorizon.apiUrl') || 'https://zombi-servidor.onrender.com';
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
    this.errorMsg = document.getElementById('auth-error-msg');
    this.btnSubmit = document.getElementById('btn-auth-submit');
    this.btnGithub = document.getElementById('btn-auth-github');

    if (!this.overlay) return;

    // Sesión ya guardada y válida: entrar directo
    if (this.token && this.user) {
      this.overlay.classList.add('hidden');
      if (this.onAuthenticated) this.onAuthenticated(this.user);
      return;
    }

    this.overlay.classList.remove('hidden');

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

    document.getElementById('btn-auth-forgot')?.addEventListener('click', (e) => {
      e.preventDefault();
      this.handleForgot();
    });

    this.btnGithub?.addEventListener('click', (e) => {
      e.preventDefault();
      this.handleGithubAuth();
    });

    // Regreso de GitHub OAuth con ?code=...
    const urlParams = new URLSearchParams(window.location.search);
    const ghCode = urlParams.get('code');
    if (ghCode) {
      this.exchangeGithubCode(ghCode);
    }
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
      this.btnSubmit.textContent = 'REGISTRAR CON GMAIL';
    } else {
      this.tabLogin.classList.add('active');
      this.tabRegister.classList.remove('active');
      this.fieldUsername.style.display = 'none';
      this.fieldNick.style.display = 'none';
      this.btnSubmit.textContent = 'INGRESAR AL SISTEMA';
    }
  }

  async handleSubmit() {
    const email = document.getElementById('auth-email').value.trim();
    const password = document.getElementById('auth-password').value;
    const handle = (document.getElementById('auth-handle')?.value || '').trim();
    const nick = (document.getElementById('auth-nick')?.value || '').trim();
    const NAME_OK = /^[A-Za-z0-9_.-]{3,16}$/;

    if (this.isRegisterMode) {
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
    }

    this.showMessage('');
    this.btnSubmit.disabled = true;
    this.btnSubmit.textContent = 'Conectando con el servidor...';

    const endpoint = this.isRegisterMode ? '/api/auth/register' : '/api/auth/login';
    const payload = this.isRegisterMode
      ? { email, password, handle, username: nick, playerId: this.localPlayerId() }
      : { email, password };

    try {
      let res;
      try {
        res = await fetch(this.apiBase + endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
      } catch (networkErr) {
        throw new Error('Sin conexión con el servidor. Si ya tienes sesión guardada, el juego la usará.');
      }

      const data = await res.json().catch(() => ({}));

      // Cuenta nueva: no entra al juego hasta verificar el correo
      if (res.ok && data.requiresVerification) {
        this.setMode(false);
        document.getElementById('auth-password').value = '';
        this.showMessage(data.message || 'Revisa tu correo para verificar la cuenta.', false);
        return;
      }

      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Fallo en la autenticación');
      }

      this.saveSession(data.token, data.user);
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

  // Pide el enlace para cambiar la contraseña (usa el correo escrito arriba)
  async handleForgot() {
    const email = document.getElementById('auth-email').value.trim();
    if (!email) {
      this.showMessage('Escribe tu correo arriba y vuelve a tocar "¿Olvidaste tu contraseña?".');
      return;
    }
    this.showMessage('Enviando...', false);
    try {
      const res = await fetch(this.apiBase + '/api/auth/forgot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'No se pudo enviar el enlace.');
      this.showMessage(data.message || 'Revisa tu correo.', false);
    } catch (err) {
      this.showMessage(err.message);
    }
  }

  // Inicio real con GitHub OAuth (el servidor entrega el client_id)
  async handleGithubAuth() {
    this.showMessage('');
    try {
      const res = await fetch(this.apiBase + '/api/auth/github/config');
      const cfg = await res.json();
      if (!cfg.clientId) throw new Error('GitHub no está configurado en el servidor.');

      const redirectUri = window.location.origin + window.location.pathname;
      const params = new URLSearchParams({
        client_id: cfg.clientId,
        redirect_uri: redirectUri,
        scope: 'user:email'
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

      this.saveSession(data.token, data.user);
      window.history.replaceState({}, document.title, window.location.pathname);
      this.overlay.classList.add('hidden');
      if (this.onAuthenticated) this.onAuthenticated(data.user);
    } catch (err) {
      window.history.replaceState({}, document.title, window.location.pathname);
      this.showMessage('Error GitHub: ' + err.message);
    }
  }

  saveSession(token, user) {
    this.token = token;
    this.user = user;
    localStorage.setItem('deadHorizon.authToken', token);
    localStorage.setItem('deadHorizon.authUser', JSON.stringify(user));
  }

  logout() {
    localStorage.removeItem('deadHorizon.authToken');
    localStorage.removeItem('deadHorizon.authUser');
    this.token = null;
    this.user = null;
    this.overlay.classList.remove('hidden');
  }
}
