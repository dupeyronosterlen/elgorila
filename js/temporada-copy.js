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
 *                                 (salta agotadas; cambia el mismo día a las 18:00, al cerrar la venta)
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
    if (n === 0) return 'Temporada concluida · El Gorila se prepara para la gira';
    var sust = soloSabados ? 'sábado' : 'función';
    var sustPl = soloSabados ? 'sábados' : 'funciones';
    if (n === 1) return 'Queda 1 ' + sust + ' — cupo limitado';
    return 'Quedan ' + n + ' ' + sustPl + ' — cupo limitado';
  }

  var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio',
               'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  var DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

  /** Funciones que todavía se pueden comprar en línea, en orden. La del día
   *  sale de la lista cuando boletos cierra la venta (a la hora de inicio, 18:00),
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

  /** Último día, de 18:00 (cierra la venta en línea) a 20:00 (termina la
   *  función): ya no hay nada a la venta, pero la función de hoy sigue en pie
   *  y se vende en la taquilla del teatro. Devuelve esa función, o null. */
  function funcionDeHoySinVentaEnLinea() {
    var enVenta = funcionesALaVenta();
    var restantes = funcionesRestantes();
    if (!enVenta || !restantes || enVenta.length || !restantes.length) return null;
    var FM = window.FechasManager;
    var hoy = FM && typeof FM.hoyCDMXIso === 'function' ? FM.hoyCDMXIso() : null;
    return hoy && restantes[0].fecha_iso === hoy ? restantes[0] : null;
  }

  /** Encabezado de sobre-la-obra: próxima función a la venta, sin hora. Pasa a
   *  la siguiente el mismo día a las 18:00, cuando cierra la venta en línea. */
  function aplicarEncabezado() {
    var fns = funcionesALaVenta();
    if (!fns) return;
    var f = fns[0] || funcionDeHoySinVentaEnLinea();
    var txt = 'Fuera de temporada'; // temporada terminada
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
    var fHoy = fns && !fns.length ? funcionDeHoySinVentaEnLinea() : null;
    if (fHoy) {
      // Último día tras cerrar la venta en línea: la función sigue, en taquilla.
      var restantes = funcionesRestantes() || [];
      var cierreHoy = restantes.length === 1;
      document.querySelectorAll('[data-urgencia-temporada]').forEach(function (el) {
        el.textContent = (cierreHoy ? 'Función de cierre · ' : '') + 'boletos en la taquilla del teatro';
        el.hidden = false;
      });
      document.querySelectorAll('[data-urgencia-corta]').forEach(function (el) {
        el.textContent = cierreHoy ? 'Función de cierre' : 'Hoy';
      });
      document.querySelectorAll('[data-urgencia-dias]').forEach(function (el) {
        el.textContent = 'hoy · venta en la taquilla del teatro';
      });
      document.querySelectorAll('[data-urgencia-bloque]').forEach(function (el) { el.hidden = false; });
      document.querySelectorAll('[data-cta-proxima]').forEach(function (el) {
        if (el.dataset.ctaOriginal) el.textContent = el.dataset.ctaOriginal;
      });
      return;
    }
    if (!fns || !fns.length) {
      // Temporada terminada: sin «Últimas funciones» ni fecha en el botón; debajo
      // de «Fuera de temporada» va la gira.
      document.querySelectorAll('[data-urgencia-temporada]').forEach(function (el) {
        el.textContent = 'El Gorila se prepara para la gira 2027';
        el.hidden = false;
      });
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
    var txt = 'Gira 2027 en preparación';
    var txtCorto = txt;
    var f0 = fns[0] || funcionDeHoySinVentaEnLinea();
    if (f0) {
      var p = f0.fecha_iso.split('-').map(Number);
      var d = new Date(p[0], p[1] - 1, p[2]);
      var hora = '18:00';
      if (window.FechasManager && typeof window.FechasManager.horaDeFuncion === 'function') {
        var hm = window.FechasManager.horaDeFuncion(f0);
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
   *    data-solo-terminada  → visible solo con la temporada terminada (ponerle
   *                           también `hidden` en el HTML)
   *    data-oculto-terminada→ se oculta con la temporada terminada (ej. el
   *                           formulario de compra de boletos)
   *    data-terminada-href  → a dónde lleva el enlace con la temporada terminada
   *                           (los botones de compra van a Instagram)
   *  Marcadores dentro del texto: {fecha} «sábado 12 de diciembre», {hora} «18:00»,
   *  {anio} «2026» — salen de la última función de fechas.js.
   *  Sirve para cualquier temporada futura: basta marcar el HTML. */
  function modoTemporada() {
    var enVenta = funcionesALaVenta();
    var restantes = funcionesRestantes();
    if (!enVenta || !restantes) return null;
    if (!restantes.length) return 'terminada';
    // Entre el cierre de la venta (18:00) y el final de la función sigue siendo cierre.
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
      var conHtml = modo !== 'normal' && el.hasAttribute('data-' + modo + '-html');
      var conTexto = modo !== 'normal' && el.hasAttribute('data-' + modo + '-texto');
      if (conHtml || conTexto) {
        // Ya está y nadie lo cambió: no reescribir cada minuto.
        if (el.dataset.modoAplicado === modo && el.innerHTML === el.dataset.htmlAplicado) return;
        // El texto normal se guarda justo antes de la primera variante.
        if (!el.dataset.modoAplicado) el.dataset.copyNormal = el.innerHTML;
        if (conHtml) el.innerHTML = rellenar(el.getAttribute('data-' + modo + '-html'), datos);
        else el.textContent = rellenar(el.getAttribute('data-' + modo + '-texto'), datos);
        el.dataset.modoAplicado = modo;
        el.dataset.htmlAplicado = el.innerHTML;
      } else if (el.dataset.modoAplicado) {
        // Este modo no trae variante: vuelve el texto normal y se suelta el
        // elemento (otros scripts, como el botón con fecha, pueden escribirlo).
        el.innerHTML = el.dataset.copyNormal;
        el.dataset.modoAplicado = '';
      }
    });
    document.querySelectorAll('[data-solo-cierre]').forEach(function (el) { el.hidden = modo !== 'cierre'; });
    // data-solo-terminada lleva `hidden` en el HTML para no asomarse antes del JS.
    document.querySelectorAll('[data-solo-terminada]').forEach(function (el) { el.hidden = modo !== 'terminada'; });
    asegurarEstilosModos();
    document.documentElement.classList.toggle('temporada-terminada', modo === 'terminada');
    document.querySelectorAll('[data-terminada-href]').forEach(function (a) {
      if (a.dataset.hrefNormal === undefined) {
        a.dataset.hrefNormal = a.getAttribute('href') || '';
        a.dataset.ariaNormal = a.getAttribute('aria-label') || '';
        a.dataset.eraVenta = a.classList.contains('link-venta-boletos') ? '1' : '';
      }
      if (modo === 'terminada') {
        // Sin la clase, el script de enlaces de venta ya no lo regresa a boletos.
        a.classList.remove('link-venta-boletos');
        var destino = a.getAttribute('data-terminada-href');
        a.setAttribute('href', destino);
        if (/^https?:/i.test(destino)) {
          a.setAttribute('target', '_blank');
          a.setAttribute('rel', 'noopener noreferrer');
        } else {
          a.removeAttribute('target');
          a.removeAttribute('rel');
        }
        if (a.hasAttribute('aria-label')) a.setAttribute('aria-label', a.textContent.replace(/\s+/g, ' ').trim());
      } else if (a.getAttribute('href') !== a.dataset.hrefNormal) {
        a.setAttribute('href', a.dataset.hrefNormal);
        a.removeAttribute('target');
        a.removeAttribute('rel');
        if (a.dataset.ariaNormal) a.setAttribute('aria-label', a.dataset.ariaNormal);
        if (a.dataset.eraVenta) a.classList.add('link-venta-boletos');
      }
    });
    aplicarModosGoogle(modo);
  }

  function asegurarEstilosModos() {
    if (document.getElementById('estilos-modos-temporada')) return;
    var st = document.createElement('style');
    st.id = 'estilos-modos-temporada';
    st.textContent =
      'html.temporada-terminada [data-oculto-terminada]{display:none!important}';
    document.head.appendChild(st);
  }

  /** Fichas para Google (JSON-LD): las respuestas de las preguntas frecuentes
   *  siguen a lo que dice la página, y la ficha del evento se quita cuando la
   *  temporada terminó (ya no hay función que anunciar). */
  function nodosFAQ(j) {
    if (j && j['@type'] === 'FAQPage') return [j];
    if (j && Array.isArray(j['@graph'])) return j['@graph'].filter(function (n) { return n && n['@type'] === 'FAQPage'; });
    return [];
  }

  function aplicarModosGoogle(modo) {
    document.querySelectorAll('script[type="application/ld+json"]').forEach(function (s) {
      var j;
      try { j = JSON.parse(s.textContent); } catch (_) { return; }
      if (j['@type'] === 'TheaterEvent' && modo === 'terminada') { s.remove(); return; }
      if (!nodosFAQ(j).length) return;
      if (!s.dataset.faqNormal) s.dataset.faqNormal = s.textContent;
      if (s.dataset.modoAplicado === modo) return;
      s.dataset.modoAplicado = modo;
      var base = JSON.parse(s.dataset.faqNormal);
      if (modo !== 'normal') {
        var faqs = Array.prototype.slice.call(document.querySelectorAll('details'));
        nodosFAQ(base).forEach(function (nodo) {
          (nodo.mainEntity || []).forEach(function (q) {
            var d = faqs.filter(function (x) {
              var sm = x.querySelector(':scope > summary');
              return sm && sm.textContent.trim() === q.name;
            })[0];
            if (!d) return;
            var resp = d.querySelector(':scope > p');
            var cambia = resp && (resp.matches('[data-' + modo + '-texto],[data-' + modo + '-html]') ||
              resp.querySelector('[data-' + modo + '-texto],[data-' + modo + '-html]'));
            if (cambia && q.acceptedAnswer) q.acceptedAnswer.text = resp.textContent.replace(/\s+/g, ' ').trim();
          });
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
  // Pestaña abierta durante el sábado: todo cambia solo a las 18:00.
  setInterval(aplicarSegunHora, 60000);
})();
