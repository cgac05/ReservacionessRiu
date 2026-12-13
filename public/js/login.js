// Mejoras del formulario de inicio de sesión. Sin este archivo el formulario funciona igual.
(function () {
  var form = document.getElementById('login-form');
  var contrasena = document.getElementById('contrasena');
  var ver = document.getElementById('ver-contrasena');
  var aviso = document.getElementById('caps-aviso');
  var enviar = document.getElementById('login-enviar');
  var error = document.getElementById('login-error');

  if (error) error.focus();

  // Mostrar u ocultar la contraseña.
  if (ver && contrasena) {
    var icono = ver.querySelector('.ti');
    ver.hidden = false;
    ver.addEventListener('click', function () {
      var mostrar = contrasena.type === 'password';
      contrasena.type = mostrar ? 'text' : 'password';
      ver.setAttribute('aria-pressed', String(mostrar));
      if (icono) icono.className = 'ti ' + (mostrar ? 'ti-eye-off' : 'ti-eye');
    });
  }

  // Aviso de Bloq Mayús.
  if (contrasena && aviso) {
    var revisar = function (e) {
      if (typeof e.getModifierState !== 'function') return;
      var texto = e.getModifierState('CapsLock') ? 'Bloq Mayús está activado.' : '';
      if (aviso.textContent !== texto) aviso.textContent = texto;
    };
    contrasena.addEventListener('keydown', revisar);
    contrasena.addEventListener('keyup', revisar);
    contrasena.addEventListener('blur', function () { if (aviso.textContent) aviso.textContent = ''; });
  }

  // Estado de carga y protección contra doble envío.
  if (form && enviar) {
    var contenido = enviar.innerHTML;
    var enviando = false;
    form.addEventListener('submit', function (e) {
      if (enviando) { e.preventDefault(); return; }
      enviando = true;
      enviar.disabled = true;
      enviar.setAttribute('aria-busy', 'true');
      enviar.innerHTML = '<i class="spinner-border spinner-border-sm" aria-hidden="true"></i> <span>Iniciando sesión…</span>';
    });
    window.addEventListener('pageshow', function (e) {
      if (!e.persisted) return;
      enviando = false;
      enviar.disabled = false;
      enviar.removeAttribute('aria-busy');
      enviar.innerHTML = contenido;
    });
  }
})();
