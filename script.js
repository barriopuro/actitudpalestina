(function () {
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

  /* ---------- Reproductor persistente de discos: grande dentro del modal, mini en la esquina ---------- */
  var pantalla = $('#pantalla'), players = {}, modalAbierto = false, discoActual = null, ytCola = [];
  var LISTAS = { grito: 'PLWhbH6r_UCSBk1uR-f9xjbjIUOOykcO83', vivo: 'PLWhbH6r_UCSCARF-oVOzxvjwTWO-T8Aik' };
  var NOMBRES = { grito: 'Grito y Lucha', vivo: 'Vivo o Nada' };
  function ytApi(cb) {
    if (window.YT && YT.Player) { cb(); return; }
    ytCola.push(cb);
    if (document.getElementById('ytapi')) return;
    window.onYouTubeIframeAPIReady = function () { ytCola.splice(0).forEach(function (f) { f(); }); };
    var s = document.createElement('script'); s.id = 'ytapi'; s.src = 'https://www.youtube.com/iframe_api'; document.head.appendChild(s);
  }
  function estadoPl(k, st) {
    if (st === 1) { /* reproduciendo: pausa los otros discos */
      players[k].vivo = true;
      Object.keys(players).forEach(function (o) { if (o !== k && players[o].yt && players[o].yt.pauseVideo) players[o].yt.pauseVideo(); });
    } else if (st === 0) players[k].vivo = false; /* terminó la lista */
    ubicar();
  }
  function pl(k) {
    if (players[k]) return players[k];
    var box = document.createElement('div'); box.className = 'pl off';
    box.innerHTML = '<div class="plbar"><button type="button" class="plt">♪ ' + NOMBRES[k] + '</button><button type="button" class="plx" aria-label="Cerrar reproductor">✕</button></div><div class="plv"><div></div></div>';
    pantalla.appendChild(box);
    var p = players[k] = { box: box, vivo: false, yt: null };
    ytApi(function () {
      p.yt = new YT.Player(box.querySelector('.plv div'), {
        width: '100%', height: '100%',
        playerVars: { listType: 'playlist', list: LISTAS[k], rel: 0, color: 'white', cc_load_policy: 1, playsinline: 1 },
        events: { onStateChange: function (e) { estadoPl(k, e.data); } }
      });
    });
    box.querySelector('.plx').addEventListener('click', function () { if (p.yt && p.yt.stopVideo) p.yt.stopVideo(); p.vivo = false; ubicar(); });
    box.querySelector('.plt').addEventListener('click', function () { abrir('t-' + k); });
    return p;
  }
  /* Con el modal abierto el reproductor se superpone al espacio del modal; si no, y si está sonando, va como mini */
  function ubicar() {
    var anim = modal.classList.contains('enciende') || modal.classList.contains('apaga');
    Object.keys(players).forEach(function (k) {
      var p = players[k], b = p.box, slot = mBody.querySelector('.rep');
      if (modalAbierto && discoActual === k) {
        if (anim || !slot) { b.className = 'pl off'; b.style.cssText = ''; return; }
        var pr = pantalla.getBoundingClientRect(), r = slot.getBoundingClientRect();
        b.className = 'pl full';
        b.style.cssText = 'left:' + (r.left - pr.left) + 'px;top:' + (r.top - pr.top) + 'px;width:' + r.width + 'px;height:' + r.height + 'px;clip-path:inset(' + Math.max(0, pr.top + 46 - r.top) + 'px 0 0 0)';
      } else if (p.vivo && !modalAbierto) { b.className = 'pl mini'; b.style.cssText = ''; }
      else { b.className = 'pl off'; b.style.cssText = ''; }
    });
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

  function cerrarModalYa() { modal.classList.remove('on', 'enciende', 'apaga'); mBody.innerHTML = ''; modalAbierto = false; discoActual = null; ubicar(); }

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
    var k = id.replace('t-', '');
    mBody.innerHTML = '';
    mBody.appendChild(document.getElementById(id).content.cloneNode(true));
    modal.classList.remove('apaga');
    modal.classList.add('on', 'enciende'); modal.scrollTop = 0;
    modalAbierto = true; discoActual = k;
    pl(k); ubicar();
    setTimeout(function () { modal.classList.remove('enciende'); busy = false; ubicar(); }, 420);
  }
  function cerrar() {
    if (busy) return; busy = true;
    modalAbierto = false; discoActual = null;
    modal.classList.add('apaga'); ubicar();
    setTimeout(function () { cerrarModalYa(); busy = false; }, 360);
  }
  $$('.tile').forEach(function (t) { t.addEventListener('click', function () { abrir(t.getAttribute('data-t')); }); });
  $('#cerrar').addEventListener('click', cerrar);
  modal.addEventListener('scroll', function () { if (modalAbierto) requestAnimationFrame(ubicar); });
  window.addEventListener('resize', ubicar);

  /* ---------- Integrantes (blur -> foto) ---------- */
  var miembros = [
    ['mauroblur.webp',
     'maurofoto.webp'],
    ['daniloblur.webp',
     'danifoto.webp'],
    ['diegoblur.webp',
     'diegofoto.webp'],
    ['pipiblur.webp',
     'pipifoto.webp'],
    ['poniblur.webp',
     'ponifoto.webp'],
    ['tanoblur.webp',
     'tanofoto.webp']
  ];
  var hover = window.matchMedia && matchMedia('(hover:hover)').matches;
  var wrap = $('#miembros');
  miembros.forEach(function (m) {
    var blur = 'img/' + m[0], foto = 'img/' + m[1];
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
