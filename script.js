(function () {
  var B = 'https://blogger.googleusercontent.com/img/b/R29vZ2xl/';
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

  /* ---------- Lluvia de estática (canvas chico, escalado con CSS) ---------- */
  function Estatica(canvas, w, h) {
    var ctx = canvas.getContext('2d'), on = false, last = 0, raf = 0;
    canvas.width = w; canvas.height = h;
    var img = ctx.createImageData(w, h), d = img.data;
    function frame(t) {
      if (!on) return;
      raf = requestAnimationFrame(frame);
      if (t - last < 40) return;
      last = t;
      for (var i = 0; i < d.length; i += 4) { d[i] = d[i + 1] = d[i + 2] = Math.random() * 255 | 0; d[i + 3] = 255; }
      ctx.putImageData(img, 0, 0);
    }
    return {
      start: function () { if (!on) { on = true; raf = requestAnimationFrame(frame); } },
      stop: function () { on = false; cancelAnimationFrame(raf); }
    };
  }
  var L = Estatica($('#cLoader'), 256, 144);
  var E = Estatica($('#cEst'), 192, 108);

  /* ---------- Loader: logo blanco con glitch ---------- */
  var logo = $('#logo'), box = logo.parentNode, clones = [];
  ['g1', 'g2'].forEach(function (c) {
    var g = logo.cloneNode(); g.removeAttribute('id'); g.className = 'g ' + c; g.alt = ''; box.appendChild(g); clones.push(g);
  });
  L.start();
  var glitch = setInterval(function () {
    var r = Math.random();
    if (r < .4) {
      clones.forEach(function (g) {
        var a = Math.random() * 85 | 0, b = a + 4 + (Math.random() * 16 | 0);
        g.style.clipPath = 'inset(' + a + '% 0 ' + (100 - b) + '% 0)';
        g.style.transform = 'translateX(' + ((Math.random() * 50 - 25) | 0) + 'px)';
        g.style.opacity = 1;
      });
      logo.style.transform = r < .12 ? 'translateX(' + ((Math.random() * 16 - 8) | 0) + 'px) skewX(' + ((Math.random() * 10 - 5) | 0) + 'deg)' : 'none';
    } else {
      clones.forEach(function (g) { g.style.opacity = 0; });
      logo.style.transform = 'none';
    }
  }, 110);

  /* ---------- Utilidades ---------- */
  function cargar(c) {
    $$('iframe[data-src]', c).forEach(function (f) {
      f.referrerPolicy = 'strict-origin-when-cross-origin';
      f.src = f.getAttribute('data-src');
      f.removeAttribute('data-src');
    });
  }
  /* ---------- Sonido: ruido de estática suave al cambiar de canal (sin archivos, con Web Audio) ---------- */
  var VOL = 0.035; /* volumen del ruido: subilo o bajalo a gusto (entre 0.02 y 0.08) */
  var AC = window.AudioContext || window.webkitAudioContext, ac, ruidoBuf, sonidoOn = true;
  try { sonidoOn = localStorage.getItem('ap-sonido') !== '0'; } catch (e) {}
  function ruido(ms) {
    if (!sonidoOn || !AC) return;
    if (!ac) {
      ac = new AC();
      var n = ac.sampleRate * 2; ruidoBuf = ac.createBuffer(1, n, ac.sampleRate);
      var d = ruidoBuf.getChannelData(0); for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ac.state === 'suspended') ac.resume();
    var t = ac.currentTime, dur = ms / 1000;
    var s = ac.createBufferSource(); s.buffer = ruidoBuf; s.loop = true;
    var hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 400;
    var lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 6500;
    var g = ac.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(VOL, t + .05);
    g.gain.setValueAtTime(VOL, t + dur - .15); g.gain.linearRampToValueAtTime(0, t + dur);
    s.connect(hp); hp.connect(lp); lp.connect(g); g.connect(ac.destination);
    s.start(t); s.stop(t + dur + .05);
  }

  var busy = false;
  function estatica(fn, ms) {
    ms = ms || 520;
    ruido(ms);
    var el = $('#cEst');
    el.classList.add('on'); E.start();
    setTimeout(fn, ms * .42);
    setTimeout(function () { el.classList.remove('on'); E.stop(); busy = false; }, ms);
  }
  var osdT, osd = $('#osd');
  function mostrarOsd(t) {
    osd.textContent = t; osd.classList.add('on');
    clearTimeout(osdT); osdT = setTimeout(function () { osd.classList.remove('on'); }, 2400);
  }

  /* ---------- Canales ---------- */
  var canales = ['inicio', 'multimedia', 'novedades', 'historia', 'integrantes', 'prensa', 'contacto'];
  var nombres = ['INICIO', 'MULTIMEDIA', 'NOVEDADES', 'HISTORIA', 'INTEGRANTES', 'PRENSA', 'CONTACTO'];
  var actual = 'inicio', modal = $('#modal'), mBody = $('#modalBody');

  function cerrarModalYa() { modal.classList.remove('on', 'enciende', 'apaga'); mBody.innerHTML = ''; }

  function elfsight() {
    if (window._elf) return; window._elf = 1;
    var s = document.createElement('script');
    s.src = 'https://elfsightcdn.com/platform.js'; s.async = true; document.body.appendChild(s);
    var n = 0, iv = setInterval(function () {
      var hid = false;
      $$('#bloque-instagram-feed a').forEach(function (l) {
        if ((l.href || '').indexOf('elfsight') > -1 || (l.className || '').indexOf('elfsight') > -1) { l.style.display = 'none'; hid = true; }
      });
      if (hid || ++n > 40) clearInterval(iv);
    }, 500);
  }

  function canal(id) {
    if (busy || id === actual) return;
    busy = true;
    estatica(function () {
      cerrarModalYa();
      var a = document.getElementById(id);
      $$('.canal').forEach(function (c) { c.classList.toggle('on', c === a); });
      $$('.knob').forEach(function (k) { k.classList.toggle('on', k.getAttribute('data-canal') === id); });
      actual = id;
      cargar(a);
      if (id === 'novedades') elfsight();
      if (id === 'integrantes') acomodar();
      var i = canales.indexOf(id);
      mostrarOsd('CH ' + (i + 1 < 10 ? '0' : '') + (i + 1) + '  ' + nombres[i]);
    });
  }
  $$('.knob').forEach(function (k) {
    k.addEventListener('click', function () { canal(k.getAttribute('data-canal')); });
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && modal.classList.contains('on')) { cerrar(); return; }
    var i = canales.indexOf(actual);
    if (e.key === 'ArrowDown' || e.key === 'PageDown') canal(canales[(i + 1) % canales.length]);
    if (e.key === 'ArrowUp' || e.key === 'PageUp') canal(canales[(i + canales.length - 1) % canales.length]);
  });

  /* ---------- Botón de sonido ---------- */
  var sb = $('#snd');
  sb.classList.toggle('on', sonidoOn); sb.setAttribute('aria-pressed', sonidoOn);
  sb.addEventListener('click', function () {
    sonidoOn = !sonidoOn;
    sb.classList.toggle('on', sonidoOn); sb.setAttribute('aria-pressed', sonidoOn);
    try { localStorage.setItem('ap-sonido', sonidoOn ? '1' : '0'); } catch (e) {}
    mostrarOsd('SONIDO ' + (sonidoOn ? 'ON' : 'OFF'));
    ruido(250);
  });

  /* ---------- Modales ---------- */
  function abrir(id) {
    if (busy) return; busy = true;
    mBody.innerHTML = '';
    mBody.appendChild(document.getElementById(id).content.cloneNode(true));
    cargar(mBody);
    modal.classList.remove('apaga');
    modal.classList.add('on', 'enciende'); modal.scrollTop = 0;
    setTimeout(function () { modal.classList.remove('enciende'); busy = false; }, 420);
  }
  function cerrar() {
    if (busy) return; busy = true;
    modal.classList.add('apaga');
    setTimeout(function () { cerrarModalYa(); busy = false; }, 360);
  }
  $$('.tile').forEach(function (t) { t.addEventListener('click', function () { abrir(t.getAttribute('data-t')); }); });
  $('#cerrar').addEventListener('click', cerrar);

  /* ---------- Integrantes (blur -> foto) ---------- */
  var miembros = [
    ['AVvXsEj6Pc0u7BeBzCSFkgbgItQw3GlcLXoSI0P-9LKf0Syi3QeAObCJGqLh6PQFQd1wpKo_PQd_33-cIKZeDkIhP5HY0_glk1zgkE_byJXmyFus6LYAayJeCftcw69Pz_6OVvfiXe6LWI-2flURN3YBY8gskvnTx6-1AWu5Jcwlj0T2jWFPb26rrrjkm-BjX0ZO/s16000/mauroblur.webp',
     'AVvXsEjwrtTlIXbByVc2QCBHt829xoVNcNPSyVdToruGJFDqaBVF7RkM6yJTpmMUG9hBvH8-3LHG9nTXjLMphXE_pWXuAUY5AsonIr-jLGe6FZWOP89XNSpnOTwT1rUowVKg-OuKk-65CII2wgEGlJJourk95MbBRkmovT-mv9DpGyWBszfAbno4uB4U5Ozbto38/s16000/maurofoto.webp'],
    ['AVvXsEgNWpAyVtmC-zIw-BYrC-u-yztVvNrusAwYo7uLxpppoiuU0HEef0ONV2gKPoUDVuxFY4zkUVPyy4anJpph2uj8j_hYAA-ikIrbaiC2KyXkk-cZI4OuVlBMlm657i_Peim83Vmk2YtuQtiWMvCsXGTxVwGIi9Ymrjs0XlWzlWvBzeoAAwHpQBvC5Kjzer9X/s16000/daniloblur.webp',
     'AVvXsEjhKnHL6o_RdjXIiMnZbEtoTMVeYDuaRfoQyhMpZk74dcC3qIN9-LbKn31qg8vX0UXOLy1Kn19XVcd2jBvdHzpMzDRRx3BYTLT4bY-CHMujWecQqeaaBDjSHyBpYijh9hsWrcG2Kk_yZmPCWJ6MoEGlyBzup-CIc0sFZWFXinkJhUsq_43_YYN3IVR8Ew6A/s16000/danifoto.webp'],
    ['AVvXsEjAZCwTN7FMsjAYMqnCGiSzkv2IpyHa1LKwtEmA1TF4PLGMinVNadgMMpFv2PAc7O4RRNUWB9it2kLr5hRuaNaa5BAPfT6vlqFF-6V4Fe7mU_r1K4CYu3RiJXSb5mNgAo7VGaDU2UM5c-FW3OegqrQCKnCLXOLkMWYV49F_M-r_Bmra_Mfemzz0-TgguRvL/s16000/diegoblur.webp',
     'AVvXsEj8Eb0qPS0ro3N8y52-XgIDK-r9lCV2FxAlZEZgn2ZBcoDfLga-brbgsvM6hk1AaCFBWpADQvLmZN-JiUvqgDODKFT_emjvyxiKW_204aMczxCdCJdg-FJO0w8wlMU5sI0a79Ry4HnPVNnkA-Oe7mrbxSoGe2WyoZ4JpKa7f2FVLBi445SKWqHvvSrV_RA_/s16000/diegofoto.webp'],
    ['AVvXsEiZVCfhQhaCYQFw0e5larVFTL47Efel8nMVKlhXSsloy9kS0l84jr3lPpEhJgGNwwSMgm6gcZYFdMl9SbR7n5bedwWR7wd9_i7H2kXQClIXCta0IB03Gu5aa1GztAy-aiuZxsgIg6zjbcJue0JPrbTNlmP42JZKfEAcXB43sjDnc2zwbepZv0QKDOjjnfri/s16000/pipiblur.webp',
     'AVvXsEgrvS21IHXDrsug3ItBNWaS5lfY_wMNw-S3qxi0DsimqopIyQvtwKIqAtH_SxHiejJbXt2IcJV5t8vzjng_C5eEENBbbBHcPqqV9ss1vmy00GB-Dz72xyfmS-n8m1OUJSlhA9GFchF6sglCyKJrQMxZbdGXpeBBxTl8Fd4SCmiXrGJS11429jjF8xuE3LAH/s16000/pipifoto.webp'],
    ['AVvXsEjTYeFVz2nAXGWg_t3QjaZQicZ8SbiSuZd9VRarjHJGjA3vDVaU9lUogUViYw_f5rcruuguEQAJNUazJuARNgCMwb2NkOTLRiJzfUMu3ZmxcF4KqlfoclWBviFQgufuY_LQcUx1Fv5jgfdycWku-ucSumauwbv7jwFP9TdF8cWlRakZBUH4zKEYaVikGODi/s16000/poniblur.webp',
     'AVvXsEjbkHfQPjAOgsrTMM39QxMox83N4_ZyoTLYD636w4Duqrsm6wdRckwgC5gmqlGEDKNikHza4apv59cugoTTtL5S4PJUNyzOzIesUiv4w8VbTJp8GEMG8FkVNXUcvtOkbsn_uM-01N5UF6mnKQ40Yd3PgrJptXnSyOpEppLGxS-m63Bzr4m7fR2GJA82BXL9/s16000/ponifoto.webp'],
    ['AVvXsEjqvywAB-Vc8fe9D8hyOk1NlHAS0WsuqKJjG88K01Pz8laXxT6jnbMF_h6qNZv9YLgzUap5SzK-8I9eNn9rP_t0Zgf7DvK2pcLH9LG8PkJLCCAh_6k_tJomFwkv11u1cqPr7qQj2bPkKMs4EXunYnXiwhhRjvW9CG7BvWVyYE8bKTWlNZp-2SdoASGauhlM/s16000/tanoblur.webp',
     'AVvXsEiBJvCsoW1DBzUy-mCI-aejjrzUomV0XnZ9-gSUt1LpuHlIyV4HJw3LM1sZbWo7a6L3Ohsy2vDa4Sr5hcw_t5DARWevW_rWhy653GjrMTZkr6ys0gT2tGr26MoYxiuV1gG1va7jXe-TAWmsj4Pm4Bm3C29N90NdRXbjNCVmkpzXGyalNaoyzEJpWTQkkH0F/s16000/tanofoto.webp']
  ];
  var hover = window.matchMedia && matchMedia('(hover:hover)').matches;
  var wrap = $('#miembros');
  miembros.forEach(function (m) {
    var blur = B + m[0], foto = B + m[1];
    new Image().src = foto;
    var b = document.createElement('button'); b.className = 'mb'; b.setAttribute('aria-label', 'Integrante');
    var img = document.createElement('img'); img.onload = function () { ar = img.naturalWidth / img.naturalHeight; acomodar(); }; img.src = blur; img.alt = 'Foto de integrante de Actitud Palestina';
    b.appendChild(img); wrap.appendChild(b);
    if (hover) {
      b.addEventListener('mouseenter', function () { img.src = foto; });
      b.addEventListener('mouseleave', function () { img.src = blur; });
    } else {
      b.addEventListener('click', function () { img.src = img.src === foto ? blur : foto; });
    }
  });

  /* ---------- Integrantes: grilla que se adapta para que cada foto se vea entera ---------- */
  var ar = 0.75, GAP = 16;
  function acomodar() {
    var w = wrap.clientWidth, h = wrap.clientHeight, mejor = 0, cols = 3;
    if (!w || !h) return;
    for (var c = 1; c <= 6; c++) {
      var r = Math.ceil(6 / c), cw = (w - (c - 1) * GAP) / c, ch = (h - (r - 1) * GAP) / r, iw = Math.min(cw, ch * ar);
      if (iw * iw / ar > mejor) { mejor = iw * iw / ar; cols = c; }
    }
    wrap.style.gridTemplateColumns = 'repeat(' + cols + ',1fr)';
    wrap.style.gridTemplateRows = 'repeat(' + Math.ceil(6 / cols) + ',minmax(0,1fr))';
  }
  wrap.style.gap = GAP + 'px';
  window.addEventListener('resize', acomodar);

  /* ---------- Formulario de contacto (Formspree) ---------- */
  var f = $('#contactForm'), msg = $('#formMsg');
  f.addEventListener('submit', function (e) {
    e.preventDefault();
    fetch(f.action, { method: 'POST', body: new FormData(f), headers: { Accept: 'application/json' } })
      .then(function (r) { if (!r.ok) throw 0; f.reset(); msg.textContent = '¡Mensaje enviado!'; })
      .catch(function () { msg.textContent = 'No se pudo enviar. Probá de nuevo más tarde.'; });
  });

  /* ---------- Encendido del televisor ---------- */
  var listo = 0, entro = false;
  function entrar() {
    if (entro) return; entro = true;
    clearInterval(glitch);
    $('#loader').classList.add('fuera');
    setTimeout(function () { L.stop(); $('#loader').style.display = 'none'; }, 450);
    $('#tv').classList.add('encendida');
    cargar($('#inicio'));
    mostrarOsd('CH 01  INICIO');
  }
  function fin() { if (++listo >= 2) entrar(); }
  if (document.readyState === 'complete') fin(); else window.addEventListener('load', fin);
  setTimeout(fin, 2800);
  setTimeout(entrar, 8000);
})();
