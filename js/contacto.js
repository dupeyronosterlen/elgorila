/**
 * Caja de contacto (temporada terminada). Envía a /js/config.js/enviar-contacto (ruta del Worker elgorila-headers), que atiende
 * el Worker elgorila-headers y lo manda por correo a la bandeja de El Gorila.
 * Si falla, ofrece el correo directo para que el mensaje no se pierda.
 */
(function () {
  'use strict';
  var form = document.getElementById('contacto-form');
  if (!form) return;
  var estado = document.getElementById('contacto-estado');
  var abierto = Date.now();
  var seccion = document.getElementById('contacto');

  // La sección nace oculta y temporada-copy.js la muestra; si se llegó con
  // #contacto, el navegador ya intentó bajar antes de que existiera.
  if (location.hash === '#contacto') {
    var intentos = 0;
    (function bajar() {
      if (seccion && !seccion.hidden) { seccion.scrollIntoView(); return; }
      if (++intentos < 20) setTimeout(bajar, 150);
    })();
  }

  function aviso(txt, ok) {
    estado.textContent = txt;
    estado.className = 'contacto-estado' + (ok ? ' ok' : '');
  }

  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var d = {};
    new FormData(form).forEach(function (v, k) { d[k] = String(v).trim(); });
    if (!d.nombre) { aviso('Escribe tu nombre.'); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.correo || '')) { aviso('Revisa tu correo.'); return; }
    if (!d.mensaje) { aviso('Escribe tu mensaje.'); return; }
    d.segundos = Math.round((Date.now() - abierto) / 1000);
    d.pagina = location.pathname + location.search;
    var btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;
    aviso('Enviando…');
    fetch('/js/config.js/enviar-contacto', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(d)
    }).then(function (r) {
      if (!r.ok) throw new Error('http ' + r.status);
      form.reset();
      aviso('¡Gracias! Recibimos tu mensaje y te responderemos pronto.', true);
      if (window.gtag) window.gtag('event', 'generate_lead', { lead_source: 'contacto_gira' });
      if (window.fbq) window.fbq('track', 'Contact');
    }).catch(function () {
      estado.className = 'contacto-estado';
      estado.innerHTML = 'No se pudo enviar. Escríbenos directo a <a href="mailto:contacto@elgorilateatro.com.mx">contacto@elgorilateatro.com.mx</a>.';
    }).finally(function () { btn.disabled = false; });
  });
})();
