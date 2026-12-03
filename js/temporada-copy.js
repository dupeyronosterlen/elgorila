/**
 * Copy de temporada dinámico.
 *
 * Rellena en el DOM lo que "se pudre" con el tiempo (cuántas funciones quedan y
 * entre qué fechas) a partir de FechasManager.resumenTemporada(), que a su vez
 * sale de FUNCIONES_TEMPORADA en fechas.js.
 *
 * Regla de uso: solo para copy de OFERTA (lo que el visitante puede comprar hoy).
 * El texto editorial que describe la temporada tal como fue programada
 * ("9 funciones, 25 jul – 19 sep") es histórico y NO lleva estos atributos.
 *
 * Atributos soportados — el contenido que ya trae el HTML queda como respaldo
 * si el JS no corre, así que siempre debe ser una frase neutra y verdadera:
 *   data-temporada-conteo       → "6 sábados" / "1 sábado" / "nuevas fechas pronto"
 *   data-temporada-conteo-solo  → "solo 6 sábados" (para frases que ya dicen "Sí: …")
 *   data-temporada-rango        → "del 15 de agosto al 19 de septiembre"
 *   data-proxima-encabezado     → "Próxima función: sábado 26 de septiembre · 18:00"
 *                                 (salta agotadas; cambia el mismo día a las 17:30, al cerrar la venta)
 *
 * Alargar la temporada = agregar fechas en fechas.js. Nada más.
 */
(function () {
  'use strict';

  function resumen() {
    var FM = window.FechasManager;
    if (!FM || typeof FM.resumenTemporada !== 'function') return null;
    try { return FM.resumenTemporada(); } catch (_) { return null; }
  }

  /** Conteo para barra de escasez: baja el mismo sábado a las 20:00. */
  function conteoEscasez() {
    var FM = window.FechasManager;
    var lista = window.FUNCIONES_TEMPORADA;
    if (!FM || !Array.isArray(lista) || typeof FM.pasadaParaConteoOferta !== 'function') return null;
    var fns = lista.filter(function (f) {
      return f.activa !== false && !f.atenuada && !FM.pasadaParaConteoOferta(f.fecha_iso, f);
    });
    var soloSabados = fns.length > 0 && fns.every(function (f) {
      var p = f.fecha_iso.split('-').map(Number);
      return new Date(p[0], p[1] - 1, p[2]).getDay() === 6;
    });
    return { n: fns.length, soloSabados: soloSabados };
  }

  function textoEscasez(n, soloSabados) {
    if (n === 0) return 'Nuevas fechas pronto en CDMX';
    var sust = soloSabados ? 'sábado' : 'función';
    var sustPl = soloSabados ? 'sábados' : 'funciones';
    if (n === 1) return 'Queda 1 ' + sust + ' — cupo limitado';
    return 'Quedan ' + n + ' ' + sustPl + ' — cupo limitado';
  }

  var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio',
               'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  var DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

  /** Funciones que todavía se pueden comprar en línea, en orden. La del día
   *  sale de la lista cuando boletos cierra la venta (30 min antes, 17:30),
   *  para no anunciar una fecha que ya no se puede comprar. */
  function funcionesALaVenta() {
    var FM = window.FechasManager;
    var lista = window.FUNCIONES_TEMPORADA;
    if (!FM || !Array.isArray(lista) || typeof FM.estaBloqueada !== 'function') return null;
    return lista.filter(function (x) {
      return x.activa !== false && !x.atenuada && x.agotada !== true &&
        !FM.estaBloqueada(x.fecha_iso, x);
    }).sort(function (a, b) { return a.fecha_iso < b.fecha_iso ? -1 : 1; });
  }

  /** Encabezado de sobre-la-obra: próxima función a la venta, sin hora. Pasa a
   *  la siguiente el mismo día a las 17:30, cuando cierra la venta en línea. */
  function aplicarEncabezado() {
    var fns = funcionesALaVenta();
    if (!fns) return;
    var f = fns[0];
    var txt = 'Nuevas fechas pronto en CDMX'; // temporada terminada o todo agotado
    if (f) {
      var p = f.fecha_iso.split('-').map(Number);
      var d = new Date(p[0], p[1] - 1, p[2]);
      // "Hoy" / "Mañana" según el calendario de CDMX, no el de la compu del visitante.
      var FMh = window.FechasManager;
      var hoyIso = (FMh && typeof FMh.hoyCDMXIso === 'function') ? FMh.hoyCDMXIso() : null;
      var h0 = hoyIso ? hoyIso.split('-').map(Number) : [new Date().getFullYear(), new Date().getMonth() + 1, new Date().getDate()];
      var diasQueFaltan = Math.round((Date.UTC(p[0], p[1] - 1, p[2]) - Date.UTC(h0[0], h0[1] - 1, h0[2])) / 86400000);
      var fechaLarga = DIAS[d.getDay()] + ' ' + d.getDate() + ' de ' + MESES[d.getMonth()];
      var hora = '18:00';
      if (FMh && typeof FMh.horaDeFuncion === 'function') {
        var hm = FMh.horaDeFuncion(f);
        hora = String(hm.h).padStart(2, '0') + ':' + String(hm.min).padStart(2, '0');
      }
      if (diasQueFaltan === 0)      txt = 'Hoy ' + fechaLarga + ' · ' + hora;
      else if (diasQueFaltan === 1) txt = 'Mañana ' + fechaLarga + ' · ' + hora;
      else                          txt = 'Próxima función: ' + fechaLarga + ' · ' + hora;
    }
    document.querySelectorAll('[data-proxima-encabezado]').forEach(function (el) {
      if (el.textContent !== txt) el.textContent = txt;
    });
  }

  /** Urgencia de tiempo (no de lugares): «Últimas funciones» mientras quede
    temporada. Sale de la misma lista que el resto del copy. */
  function aplicarUrgencia() {
    var fns = funcionesALaVenta();
    if (!fns || !fns.length) {
      // Temporada terminada: sin «Últimas funciones» ni fecha en el botón.
      document.querySelectorAll('[data-urgencia-temporada]').forEach(function (el) { el.hidden = true; });
      document.querySelectorAll('[data-urgencia-bloque]').forEach(function (el) { el.hidden = true; });
      document.querySelectorAll('[data-cta-proxima]').forEach(function (el) {
        if (el.dataset.ctaOriginal) el.textContent = el.dataset.ctaOriginal;
      });
      return;
    }
    // «Últimas 2 funciones de la temporada» → «Última función de la temporada».
    // El número sale de la lista, así que baja solo conforme pasan las fechas.
    // Con una sola: «Función de cierre de temporada» (no «Cierre de temporada»
    // a secas, que se lee como «ya cerró»).
    var txt = fns.length === 1
      ? 'Función de cierre de temporada'
      : 'Últimas ' + fns.length + ' funciones de la temporada';
    document.querySelectorAll('[data-urgencia-temporada]').forEach(function (el) {
      el.textContent = txt;
      el.hidden = !txt;
    });
    var p0 = fns[0].fecha_iso.split('-').map(Number);
    // Banner de boletos: «Últimas 2 funciones · sábados 18:00» →
    // «Última función · sábado 12 dic · 18:00» (con una sola, se dice cuál).
    var corta = fns.length === 1 ? 'Última función' : 'Últimas ' + fns.length + ' funciones';
    var dias = fns.length === 1
      ? DIAS[new Date(p0[0], p0[1] - 1, p0[2]).getDay()] + ' ' + p0[2] + ' ' + MESES[p0[1] - 1].slice(0, 3) + ' · 18:00'
      : 'sábados 18:00';
    document.querySelectorAll('[data-urgencia-corta]').forEach(function (el) {
      if (el.textContent !== corta) el.textContent = corta;
    });
    document.querySelectorAll('[data-urgencia-dias]').forEach(function (el) {
      if (el.textContent !== dias) el.textContent = dias;
    });
    document.querySelectorAll('[data-urgencia-bloque]').forEach(function (el) { el.hidden = false; });
    var cta = 'Reservar mi lugar · ' + p0[2] + ' ' + MESES[p0[1] - 1].slice(0, 3) + ' →';
    document.querySelectorAll('[data-cta-proxima]').forEach(function (el) {
      if (!el.dataset.ctaOriginal) el.dataset.ctaOriginal = el.textContent.trim();
      el.textContent = cta;
    });
  }

  /** «Próxima función · sábado 12 de diciembre · 18:00» — misma lista que el
   *  encabezado, para que la página entera cambie de fecha al mismo tiempo.
   *  data-proxima-funcion="corta": la fila ya trae su etiqueta, va solo la fecha. */
  function aplicarProxima() {
    var fns = funcionesALaVenta();
    if (!fns) return;
    var txt = 'Nuevas fechas pronto en CDMX';
    var txtCorto = txt;
    if (fns.length) {
      var p = fns[0].fecha_iso.split('-').map(Number);
      var d = new Date(p[0], p[1] - 1, p[2]);
      var hora = '18:00';
      if (window.FechasManager && typeof window.FechasManager.horaDeFuncion === 'function') {
        var hm = window.FechasManager.horaDeFuncion(fns[0]);
        hora = String(hm.h).padStart(2, '0') + ':' + String(hm.min).padStart(2, '0');
      }
      var diaFecha = DIAS[d.getDay()] + ' ' + d.getDate() + ' de ' + MESES[d.getMonth()] + ' · ' + hora;
      txt = 'Próxima función · ' + diaFecha;
      txtCorto = diaFecha.charAt(0).toUpperCase() + diaFecha.slice(1);
    }
    document.querySelectorAll('[data-proxima-funcion]').forEach(function (el) {
      var v = el.getAttribute('data-proxima-funcion') === 'corta' ? txtCorto : txt;
      if (el.textContent !== v) el.textContent = v;
    });
  }

  /** Funciones que todavía no pasan (la del día cuenta hasta las 20:00, cuando
   *  ya terminó la función). Sirve para saber si la temporada sigue en pie aunque
   *  la venta en línea ya haya cerrado. */
  function funcionesRestantes() {
    var FM = window.FechasManager;
    var lista = window.FUNCIONES_TEMPORADA;
    if (!FM || !Array.isArray(lista) || typeof FM.pasadaParaConteoOferta !== 'function') return null;
    return lista.filter(function (f) {
      return f.activa !== false && !f.atenuada && !FM.pasadaParaConteoOferta(f.fecha_iso, f);
    }).sort(function (a, b) { return a.fecha_iso < b.fecha_iso ? -1 : 1; });
  }

  /** MODOS DE TEMPORADA — el mismo HTML trae las 3 versiones de un texto:
   *    normal     → el texto que ya está en el HTML (2+ funciones)
   *    cierre     → queda UNA función (cierre de temporada)
   *    terminada  → ya pasó la última función
   *  Atributos (cualquiera es opcional; si falta, se queda el texto normal):
   *    data-cierre-texto / data-cierre-html
   *    data-terminada-texto / data-terminada-html
   *    data-solo-cierre     → visible solo en cierre
   *  Marcadores dentro del texto: {fecha} «sábado 12 de diciembre», {hora} «18:00»,
   *  {anio} «2026» — salen de la última función de fechas.js.
   *  Sirve para cualquier temporada futura: basta marcar el HTML. */
  function modoTemporada() {
    var enVenta = funcionesALaVenta();
    var restantes = funcionesRestantes();
    if (!enVenta || !restantes) return null;
    if (!restantes.length) return 'terminada';
    // Entre el cierre de la venta (17:30) y el final de la función sigue siendo cierre.
    if (enVenta.length === 1 || (enVenta.length === 0 && restantes.length === 1)) return 'cierre';
    return 'normal';
  }

  function datosUltimaFuncion() {
    var lista = (window.FUNCIONES_TEMPORADA || []).filter(function (f) {
      return f.activa !== false && !f.atenuada;
    }).sort(function (a, b) { return a.fecha_iso < b.fecha_iso ? -1 : 1; });
    var f = lista[lista.length - 1];
    if (!f) return { fecha: '', hora: '18:00', anio: '' };
    var p = f.fecha_iso.split('-').map(Number);
    var d = new Date(p[0], p[1] - 1, p[2]);
    var hora = '18:00';
    var FM = window.FechasManager;
    if (FM && typeof FM.horaDeFuncion === 'function') {
      var hm = FM.horaDeFuncion(f);
      hora = String(hm.h).padStart(2, '0') + ':' + String(hm.min).padStart(2, '0');
    }
    return { fecha: DIAS[d.getDay()] + ' ' + d.getDate() + ' de ' + MESES[d.getMonth()], hora: hora, anio: String(p[0]) };
  }

  function rellenar(txt, datos) {
    return txt.replace(/\{fecha\}/g, datos.fecha).replace(/\{hora\}/g, datos.hora).replace(/\{anio\}/g, datos.anio);
  }

  function aplicarModos() {
    var modo = modoTemporada();
    if (!modo) return;
    var datos = datosUltimaFuncion();
    var sel = '[data-cierre-texto],[data-cierre-html],[data-terminada-texto],[data-terminada-html]';
    document.querySelectorAll(sel).forEach(function (el) {
      if (el.dataset.copyNormal === undefined) el.dataset.copyNormal = el.innerHTML;
      if (el.dataset.modoAplicado === modo) return; // ya está; no reescribir cada minuto
      el.dataset.modoAplicado = modo;
      if (modo !== 'normal' && el.hasAttribute('data-' + modo + '-html')) {
        el.innerHTML = rellenar(el.getAttribute('data-' + modo + '-html'), datos);
      } else if (modo !== 'normal' && el.hasAttribute('data-' + modo + '-texto')) {
        el.textContent = rellenar(el.getAttribute('data-' + modo + '-texto'), datos);
      } else {
        el.innerHTML = el.dataset.copyNormal;
      }
    });
    document.querySelectorAll('[data-solo-cierre]').forEach(function (el) { el.hidden = modo !== 'cierre'; });
    aplicarModosGoogle(modo);
  }

  /** Fichas para Google (JSON-LD): las respuestas de las preguntas frecuentes
   *  siguen a lo que dice la página, y la ficha del evento se quita cuando la
   *  temporada terminó (ya no hay función que anunciar). */
  function aplicarModosGoogle(modo) {
    document.querySelectorAll('script[type="application/ld+json"]').forEach(function (s) {
      var j;
      try { j = JSON.parse(s.textContent); } catch (_) { return; }
      if (j['@type'] === 'TheaterEvent' && modo === 'terminada') { s.remove(); return; }
      if (j['@type'] !== 'FAQPage' || !Array.isArray(j.mainEntity)) return;
      if (!s.dataset.faqNormal) s.dataset.faqNormal = s.textContent;
      if (s.dataset.modoAplicado === modo) return;
      s.dataset.modoAplicado = modo;
      var base = JSON.parse(s.dataset.faqNormal);
      if (modo !== 'normal') {
        var faqs = Array.prototype.slice.call(document.querySelectorAll('details.faq-item'));
        base.mainEntity.forEach(function (q) {
          var d = faqs.filter(function (x) {
            var sm = x.querySelector('summary');
            return sm && sm.textContent.trim() === q.name;
          })[0];
          if (!d) return;
          var cambia = d.querySelector('[data-' + modo + '-texto],[data-' + modo + '-html]');
          var resp = d.querySelector('p');
          if (cambia && resp) q.acceptedAnswer.text = resp.textContent.replace(/\s+/g, ' ').trim();
        });
      }
      s.textContent = JSON.stringify(base, null, 2);
    });
  }

  /** Lo que depende de la hora: se recalcula cada minuto por si la pestaña
   *  queda abierta mientras cierra la venta del sábado. */
  function aplicarSegunHora() {
    aplicarEncabezado();
    aplicarUrgencia();
    aplicarProxima();
    aplicarModos();
  }

  function aplicar() {
    aplicarEncabezado();
    aplicarUrgencia();
    aplicarModos();
    var r = resumen();
    if (!r) return null; // sin datos: se respeta el texto de respaldo del HTML

    var mapa = {
      'data-temporada-conteo':      r.conteo,
      'data-temporada-conteo-solo': r.conteoConSolo,
      'data-temporada-rango':       r.rango,
    };

    aplicarProxima();

    if (window.FechasManager && typeof window.FechasManager.etiquetaCountdownProxima === 'function') {
      var countdown = window.FechasManager.etiquetaCountdownProxima();
      document.querySelectorAll('[data-countdown-proxima]').forEach(function (el) {
        if (countdown) {
          el.textContent = countdown;
          el.hidden = false;
        } else {
          el.hidden = true;
        }
      });
    }

    if (r.n === 0) {
      document.querySelectorAll('[data-escasez-funciones]').forEach(function (el) {
        el.textContent = textoEscasez(0, false);
      });
    } else {
      var esc = conteoEscasez();
      var n = esc && typeof esc.n === 'number' ? esc.n : r.n;
      var soloSabados = esc ? esc.soloSabados : r.soloSabados;
      document.querySelectorAll('[data-escasez-funciones]').forEach(function (el) {
        el.textContent = textoEscasez(n, soloSabados);
      });
    }

    Object.keys(mapa).forEach(function (attr) {
      var valor = mapa[attr];
      // rango vacío (temporada terminada): dejar el respaldo, no vaciar la frase
      if (!valor) return;
      document.querySelectorAll('[' + attr + ']').forEach(function (el) {
        // data-temporada-cap: la frase arranca oración ("Solo 6 sábados.")
        var v = el.hasAttribute('data-temporada-cap')
          ? valor.charAt(0).toUpperCase() + valor.slice(1)
          : valor;
        if (el.textContent !== v) el.textContent = v;
      });
    });

    document.querySelectorAll('.barra-compra-fija [data-temporada-conteo]').forEach(function (el) {
      var a = el.closest('.barra-compra-fija');
      if (a) {
        a.setAttribute('aria-label', 'Ver fechas — ' + el.textContent + '. Desde $400. Credencial $280');
      }
    });

    // aria-label de los CTA de venta: se arma aparte porque lleva precio.
    document.querySelectorAll('.link-venta-boletos[aria-label]').forEach(function (a) {
      a.setAttribute('aria-label', a.getAttribute('aria-label').replace(/\d+\s+sábados?|solo\s+\d+\s+sábados?|\d+\s+funciones?|nuevas fechas pronto/i, r.conteo));
    });

    return r;
  }

  window.aplicarCopyTemporada = aplicar;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', aplicar);
  } else {
    aplicar();
  }

  // El backend puede desactivar fechas (admin) — recalcular al sincronizar.
  window.addEventListener('temporada:sincronizada', aplicar);
  // Pestaña abierta durante el sábado: todo cambia solo a las 17:30.
  setInterval(aplicarSegunHora, 60000);
})();
