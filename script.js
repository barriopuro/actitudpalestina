(function () {
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

  /* ---------- Lluvia de estática ---------- */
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
  function esMobile() { return window.matchMedia && matchMedia('(max-aspect-ratio:1/1)').matches; }

  /* ---------- Sonido ---------- */
  var VOL = 0.035;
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

  /* ---------- Reproductores persistentes ---------- */
  var pantalla = $('#pantalla'), players = {}, modalAbierto = false, discoActual = null, ultimo = null, ytCola = [];
  var DEF = {
    inicio:  { canal: 'inicio', video: 'klNuskdxl-s', nombre: 'Video destacado' },
    clips:   { canal: 'multimedia', lista: 'PLWhbH6r_UCSCNIr8i5J_GfPBye88L-4Dy', nombre: 'Videoclips' },
    ensayos: { canal: 'multimedia', lista: 'PLWhbH6r_UCSC4uCEMxT3oAwiX-JuBPmXG', nombre: 'Ensayos' },
    vivos:   { canal: 'multimedia', lista: 'PLWhbH6r_UCSDNzk7ntDFKTyvz58TkD4we', nombre: 'Videos en vivo' },
    grito:   { modal: true, lista: 'PLWhbH6r_UCSBk1uR-f9xjbjIUOOykcO83', nombre: 'Grito y Lucha' },
    vivo:    { modal: true, lista: 'PLWhbH6r_UCSCARF-oVOzxvjwTWO-T8Aik', nombre: 'Vivo o Nada' }
  };
  function ytApi(cb) {
    if (window.YT && YT.Player) { cb(); return; }
    ytCola.push(cb);
    if (document.getElementById('ytapi')) return;
    window.onYouTubeIframeAPIReady = function () { ytCola.splice(0).forEach(function (f) { f(); }); };
    var s = document.createElement('script'); s.id = 'ytapi'; s.src = 'https://www.youtube.com/iframe_api'; document.head.appendChild(s);
  }
  function estadoPl(k, st) {
    var p = players[k];
    if (st === 1) {
      p.vivo = true; ultimo = k;
      Object.keys(players).forEach(function (o) { if (o !== k && players[o].yt && players[o].yt.pauseVideo) players[o].yt.pauseVideo(); });
    } else if (st === 0) p.vivo = false;
    ubicar();
  }
  function pl(k) {
    if (players[k]) return players[k];
    var d = DEF[k], lst = d.canal === 'multimedia', box = document.createElement('div');
    box.className = 'pl off';
    box.innerHTML = '<div class="plbar"><button type="button" class="plt">♪ ' + d.nombre + '</button><button type="button" class="plx" aria-label="Cerrar reproductor">✕</button></div><div class="plv"><div></div></div>';
    pantalla.appendChild(box);
    var p = players[k] = {
      box: box, vivo: false, yt: null, lst: lst,
      vid: lst ? (function () {
        var s = document.querySelector('.slot[data-p="' + k + '"]');
        return s && s.closest('.vid');
      })() : null
    };
    if (lst && window.matchMedia && matchMedia('(hover:hover)').matches) {
      box.addEventListener('mouseenter', function () {
        if (box.classList.contains('full')) {
          if (p.vid) p.vid.classList.add('hov');
          box.classList.add('hov');
        }
      });
      box.addEventListener('mouseleave', function () {
        if (p.vid) p.vid.classList.remove('hov');
        box.classList.remove('hov');
      });
    }
    var pv = { rel: 0, color: 'white', cc_load_policy: 1, playsinline: 1 };
    var op = { width: '100%', height: '100%', playerVars: pv, events: { onStateChange: function (e) { estadoPl(k, e.data); } } };
    if (d.video) op.videoId = d.video; else { pv.listType = 'playlist'; pv.list = d.lista; }
    ytApi(function () { p.yt = new YT.Player(box.querySelector('.plv div'), op); });
    box.querySelector('.plx').addEventListener('click', function () { if (p.yt && p.yt.stopVideo) p.yt.stopVideo(); p.vivo = false; ubicar(); });
    box.querySelector('.plt').addEventListener('click', function () { if (d.modal) abrir('t-' + k); else canal(d.canal); });
    return p;
  }

  /* ---------- Sync de posición durante el "rebote" (bounce) táctil ---------- */
  var ubicRaf = null;
  function startUbicSync() {
    if (ubicRaf) return;
    (function loop() { ubicRaf = requestAnimationFrame(loop); ubicar(); })();
  }
  function stopUbicSync() {
    if (ubicRaf) { cancelAnimationFrame(ubicRaf); ubicRaf = null; }
  }
  function togglePlay(k) {
    var p = players[k];
    if (!p || !p.yt || !p.yt.getPlayerState) return;
    var st = p.yt.getPlayerState();
    if (st === 1) p.yt.pauseVideo();
    else p.yt.playVideo();
  }

  /* ---------- Tap sobre el área del iframe de las listas del carrusel ---------- */
  $$('.slot[data-p]').forEach(function (slot) {
    var k = slot.getAttribute('data-p');
    var d = DEF[k];
    if (!d || !d.lista || d.modal) return;
    var sx = 0, sy = 0, mv = false;
    slot.addEventListener('touchstart', function (e) {
      var t = e.touches[0]; sx = t.clientX; sy = t.clientY; mv = false;
      if (esMobile()) startUbicSync();
    }, { passive: true });
    slot.addEventListener('touchmove', function (e) {
      var t = e.touches[0];
      if (Math.abs(t.clientX - sx) > 10 || Math.abs(t.clientY - sy) > 10) mv = true;
    }, { passive: true });
    slot.addEventListener('touchend', function () {
      stopUbicSync();
      if (mv) return;
      if (!esMobile()) return;
      var p = players[k];
      if (!p || !p.box.classList.contains('full')) return;
      togglePlay(k);
    }, { passive: true });
    slot.addEventListener('touchcancel', stopUbicSync, { passive: true });
  });

  /* ---------- Recorte y posicionamiento ---------- */
  function recorte(slot, r, tope, pr) {
    var v = { l: Math.max(r.left, pr.left), t: Math.max(r.top, pr.top, tope || 0), r: Math.min(r.right, pr.right), b: Math.min(r.bottom, pr.bottom) };
    for (var e = slot.parentElement; e && e !== pantalla; e = e.parentElement) {
      var cs = getComputedStyle(e);
      if (cs.overflowX !== 'visible' || cs.overflowY !== 'visible') {
        var q = e.getBoundingClientRect();
        v.l = Math.max(v.l, q.left); v.t = Math.max(v.t, q.top); v.r = Math.min(v.r, q.right); v.b = Math.min(v.b, q.bottom);
      }
    }
    if (v.r <= v.l || v.b <= v.t) return null;
    return 'inset(' + (v.t - r.top) + 'px ' + (r.right - v.r) + 'px ' + (r.bottom - v.b) + 'px ' + (v.l - r.left) + 'px)';
  }
  function ubicar() {
    var anim = modal.classList.contains('enciende') || modal.classList.contains('apaga');
    var pr = pantalla.getBoundingClientRect();
    Object.keys(players).forEach(function (k) {
      var p = players[k], d = DEF[k], clase = 'pl off', estilo = '', slot = null;
      var mini = p.vivo && ultimo === k;
      if (p.lst) {
        if (actual === d.canal && !modalAbierto) {
          slot = document.querySelector('.slot[data-p="' + k + '"]');
          if (slot) {
            var r = slot.getBoundingClientRect(), rc = recorte(slot, r, 0, pr);
            if (rc && r.width) {
              clase = 'pl lst full';
              estilo = 'left:' + (r.left - pr.left) + 'px;top:' + (r.top - pr.top) + 'px;width:' + r.width + 'px;height:' + r.height + 'px;clip-path:' + rc;
            }
          }
        } else if (mini) {
          clase = 'pl lst mini';
          estilo = 'right:14px;bottom:14px';
        } else clase = 'pl lst off';
      } else {
        if (d.modal) { if (modalAbierto && discoActual === k && !anim) slot = mBody.querySelector('.rep'); }
        else if (!modalAbierto && actual === d.canal) slot = document.querySelector('.slot[data-p="' + k + '"]');
        if (slot) {
          var r2 = slot.getBoundingClientRect();
          var rr = { left: r2.left, top: r2.top, right: r2.right, bottom: r2.bottom };
          if (d.modal) {
            var maxH = pr.height * 0.55;
            if (rr.bottom - rr.top > maxH) rr.bottom = rr.top + maxH;
          }
          var rc2 = recorte(slot, rr, d.modal ? pr.top + 46 : 0, pr);
          if (rc2 && (rr.right - rr.left)) {
            clase = 'pl full';
            estilo = 'left:' + (rr.left - pr.left) + 'px;top:' + (rr.top - pr.top) + 'px;width:' + (rr.right - rr.left) + 'px;height:' + (rr.bottom - rr.top) + 'px;clip-path:' + rc2;
          }
        } else if (mini) clase = 'pl mini';
      }
      p.box.className = clase + (d.modal ? ' modal-pl' : '');
      p.box.style.cssText = estilo + (p.glcss || '');
      if (!/\bfull\b/.test(clase) && p.vid) p.vid.classList.remove('hov');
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

  /* ---------- Historia: glitch en fotos ---------- */
  var glW = [], glRM = window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches;
  $$('.hist > img').forEach(function (img) {
    var w = document.createElement('div'); w.className = 'glw' + (glRM ? '' : ' pre');
    img.parentNode.insertBefore(w, img); w.appendChild(img);
    ['r', 'v'].forEach(function (c) {
      var g = img.cloneNode(); g.className = 'g ' + c; g.alt = ''; g.setAttribute('aria-hidden', 'true'); w.appendChild(g);
    });
    glW.push(w);
  });
  function glitchFoto(w) {
    var img = w.querySelector('img'), gs = $$('.g', w), n = 0, op = [0, 1, 0, 1, .2, 1];
    w.classList.remove('pre');
    var t = setInterval(function () {
      n++;
      if (n > 12) {
        clearInterval(t);
        gs.forEach(function (g) { g.style.opacity = 0; });
        img.style.transform = 'none'; img.style.opacity = '';
        return;
      }
      img.style.opacity = n <= 6 ? op[n - 1] : 1;
      if (Math.random() < .7) {
        gs.forEach(function (g) {
          var a = Math.random() * 85 | 0, b = a + 4 + (Math.random() * 20 | 0);
          g.style.clipPath = 'inset(' + a + '% 0 ' + (100 - b) + '% 0)';
          g.style.transform = 'translateX(' + ((Math.random() * 60 - 30) | 0) + 'px)';
          g.style.opacity = 1;
        });
        img.style.transform = Math.random() < .3 ? 'translateX(' + ((Math.random() * 16 - 8) | 0) + 'px) skewX(' + ((Math.random() * 6 - 3) | 0) + 'deg)' : 'none';
      } else {
        gs.forEach(function (g) { g.style.opacity = 0; });
        img.style.transform = 'none';
      }
    }, 70);
  }
  var glObs = (!glRM && 'IntersectionObserver' in window) ? new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      var w = e.target;
      if (e.isIntersecting && !w.getAttribute('data-v')) {
        w.setAttribute('data-v', 1);
        setTimeout(function () { glitchFoto(w); }, 260);
      }
    });
  }, { root: $('.hist'), threshold: .15 }) : null;
  glW.forEach(function (w) { if (glObs) glObs.observe(w); else w.classList.remove('pre'); });
  function glReset() {
    if (!glObs) return;
    glW.forEach(function (w) { w.removeAttribute('data-v'); w.classList.add('pre'); });
  }

  /* ---------- Glitch de entrada por canal ---------- */
  var glxHecho = {};
  function glitchImg(host, img, amp) {
    if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    var kids = [].slice.call(host.children), oc = getComputedStyle(img).objectFit, n = 0, op = [0, 1, 0, 1, .25];
    img.style.transition = 'none';
    var gs = ['r', 'v'].map(function (c) {
      var g = img.cloneNode(); g.removeAttribute('id'); g.className = 'gh ' + c; g.alt = ''; g.setAttribute('aria-hidden', 'true');
      g.style.cssText = 'left:' + img.offsetLeft + 'px;top:' + img.offsetTop + 'px;width:' + img.offsetWidth + 'px;height:' + img.offsetHeight + 'px;object-fit:' + oc + ';opacity:0';
      host.appendChild(g); return g;
    });
    var t = setInterval(function () {
      n++;
      if (n > 8) {
        clearInterval(t);
        gs.forEach(function (g) { g.remove(); });
        kids.forEach(function (k) { k.style.opacity = ''; });
        img.style.transform = ''; img.style.transition = '';
        return;
      }
      var o = n <= 5 ? op[n - 1] : 1;
      kids.forEach(function (k) { k.style.opacity = o; });
      if (Math.random() < .7) {
        gs.forEach(function (g) {
          var a = Math.random() * 85 | 0, b = a + 4 + (Math.random() * 20 | 0);
          g.style.clipPath = 'inset(' + a + '% 0 ' + (100 - b) + '% 0)';
          g.style.transform = 'translateX(' + ((Math.random() * amp * 2 - amp) | 0) + 'px)';
          g.style.opacity = 1;
        });
        img.style.transform = Math.random() < .3 ? 'translateX(' + ((Math.random() * amp * .6 - amp * .3) | 0) + 'px) skewX(' + ((Math.random() * 6 - 3) | 0) + 'deg)' : '';
      } else {
        gs.forEach(function (g) { g.style.opacity = 0; });
        img.style.transform = '';
      }
    }, 65);
  }
  /* colores del glitch: rojo y verde, igual que loader/historia */
  function glitchBox(p, card) {
    var n = 0, op = [0, 1, 0, 1, .25];
    var t = setInterval(function () {
      n++;
      if (n > 8) {
        clearInterval(t); p.glcss = ''; ubicar();
        card.style.opacity = ''; card.style.translate = ''; card.style.filter = '';
        return;
      }
      var o = n <= 5 ? op[n - 1] : 1, hit = Math.random() < .7, s = 3 + (Math.random() * 4 | 0);
      var dx = hit ? ((Math.random() * 10 - 5) | 0) : 0;
      var f = hit ? 'drop-shadow(-' + s + 'px 0 0 #ee2a35) drop-shadow(' + s + 'px 0 0 #1fbf5b)' : '';
      p.glcss = ';opacity:' + o + ';translate:' + dx + 'px 0' + (hit ? ';filter:' + f : '');
      ubicar();
      card.style.opacity = o; card.style.translate = dx + 'px 0'; card.style.filter = f;
    }, 65);
  }
  function glEntrar(id) {
    if (glRM || glxHecho[id]) return;
    var els = id === 'multimedia' ? $$('#multimedia .tile, #multimedia .vid')
            : id === 'integrantes' ? $$('#miembros .mb')
            : id === 'prensa' ? $$('#prensa .nimg') : null;
    if (!els || !els.length) return;
    glxHecho[id] = 1;
    els.forEach(function (el, i) {
      var d = 260 + i * 90, img = el.querySelector('img'), slot = el.querySelector('.slot');
      var p = slot && players[slot.getAttribute('data-p')];
      if (p && p.box) {
        p.glcss = ';opacity:0'; el.style.opacity = 0;
        setTimeout(function () { glitchBox(p, el); }, d);
      } else if (img) {
        [].slice.call(el.children).forEach(function (k) { k.style.opacity = 0; });
        setTimeout(function () { glitchImg(el, img, 20); }, d);
      }
    });
  }

  /* ---------- Glitch al abrir modal de disco: reproductor + carrusel de arte ---------- */
  function glModal(k) {
    if (glRM) return;
    /* Reproductor */
    var rep = mBody.querySelector('.rep');
    var p = players[k];
    if (rep && p && p.box) {
      p.glcss = ';opacity:0'; rep.style.opacity = 0;
      setTimeout(function () { glitchBox(p, rep); }, 0);
    }
    /* Miniaturas del carrusel (ola con stagger) */
    var thumbs = $$('.arte-thumb', mBody);
    thumbs.forEach(function (th, i) {
      var img = th.querySelector('img');
      if (!img) return;
      img.style.opacity = 0;
      setTimeout(function () { glitchImg(th, img, 10); }, 100 + i * 40);
    });
  }

  /* ---------- Historial (paginación / hash) ---------- */
  var histListo = false;
  function empujarCanal(id) {
    if (!histListo) return;
    var url = '#' + id;
    if (location.hash === url) return;
    history.pushState({ view: 'canal', canal: id }, '', url);
  }
  function empujarModal(canalId, modalId) {
    if (!histListo) return;
    var url = '#' + canalId + '/' + modalId;
    if (location.hash === url) return;
    history.pushState({ view: 'modal', canal: canalId, modal: modalId }, '', url);
  }
  function parseHash() {
    var h = location.hash.replace(/^#/, '');
    var parts = h.split('/');
    var c = parts[0], m = parts[1] || null;
    if (canales.indexOf(c) === -1) c = 'inicio';
    if (m && !document.getElementById('t-' + m)) m = null;
    return { view: m ? 'modal' : 'canal', canal: c, modal: m };
  }

  /* ---------- Canales ---------- */
  var canales = ['inicio', 'multimedia', 'novedades', 'historia', 'integrantes', 'prensa'];
  var nombres = ['INICIO', 'MULTIMEDIA', 'NOVEDADES', 'HISTORIA', 'INTEGRANTES', 'PRENSA'];
  var actual = 'inicio', modal = $('#modal'), mBody = $('#modalBody');

  function cerrarModalYa() {
    modal.classList.remove('on', 'enciende', 'apaga');
    mBody.innerHTML = '';
    var lb = document.querySelector('.arte-lightbox');
    if (lb) lb.remove();
    modalAbierto = false;
    discoActual = null;
    ubicar();
  }

  function elfsight() {
    if (window._elf) return; window._elf = 1;
    var feed = $('#bloque-instagram-feed');
    if (!feed) return;
    feed.classList.add('cargando');
    function ocultar() {
      $$('a', feed).forEach(function (l) {
        if ((l.href || '').indexOf('elfsight.com') > -1 || (l.className || '').indexOf('eapps-link') > -1) l.style.setProperty('display', 'none', 'important');
      });
    }
    var revelado = false;
    function revelar() {
      if (revelado) return; revelado = true;
      feed.classList.remove('cargando');
    }
    var t = null, mo = new MutationObserver(function () {
      ocultar();
      var app = feed.querySelector('[class^="elfsight-app"]');
      if (!t && app && app.children.length) t = setTimeout(revelar, 1000);
    });
    mo.observe(feed, { childList: true, subtree: true });
    ocultar();
    var s = document.createElement('script');
    s.src = 'https://elfsightcdn.com/platform.js'; s.async = true; document.body.appendChild(s);
    setTimeout(revelar, 9000);
  }

  function cambiarCanal(id) {
    cerrarModalYa();
    var a = document.getElementById(id);
    $$('.canal').forEach(function (c) { c.classList.toggle('on', c === a); });
    $$('.knob').forEach(function (k) { k.classList.toggle('on', k.getAttribute('data-canal') === id); });
    actual = id;
    Object.keys(DEF).forEach(function (k) { if (DEF[k].canal === id) pl(k); });
    if (id === 'novedades') elfsight();
    if (id === 'integrantes') acomodar();
    glEntrar(id);
    if (id !== 'historia') glReset();
    ubicar();
    var i = canales.indexOf(id);
    mostrarOsd('CH ' + (i + 1 < 10 ? '0' : '') + (i + 1) + '  ' + nombres[i]);
  }

  function canal(id) {
    if (busy || id === actual) return;
    busy = true;
    estatica(function () {
      cambiarCanal(id);
      empujarCanal(id);
    });
  }
  $$('.knob').forEach(function (k) {
    k.addEventListener('click', function () { canal(k.getAttribute('data-canal')); });
  });

  document.addEventListener('keydown', function (e) {
    if (document.querySelector('.arte-lightbox')) return;
    if (e.key === 'Escape' && modal.classList.contains('on')) { cerrar(); return; }
    var t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
    var i = canales.indexOf(actual);
    if (e.key === 'ArrowDown' || e.key === 'PageDown') canal(canales[(i + 1) % canales.length]);
    if (e.key === 'ArrowUp' || e.key === 'PageUp') canal(canales[(i + canales.length - 1) % canales.length]);
  });

  /* ---------- Sonido ---------- */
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
  function abrir(id, opts) {
    opts = opts || {};
    if (busy) return;
    var template = document.getElementById(id);
    if (!template) { 
      console.error('El modal ' + id + ' no existe.'); 
      return; 
    }
    busy = true;
    var k = id.replace('t-', '');
    mBody.innerHTML = '';
    mBody.appendChild(template.content.cloneNode(true));
    poblarArte(k);
    modal.classList.remove('apaga');
    modal.classList.add('on', 'enciende'); modal.scrollTop = 0;
      modalAbierto = true; discoActual = k;
  if (DEF[k]) pl(k); ubicar();
    /* tap en el área del video del modal (en mobile el iframe deja pasar el gesto) */
    var rep = mBody.querySelector('.rep');
    if (rep) {
      var sx = 0, sy = 0, mv = false;
      rep.addEventListener('touchstart', function (e) { var t = e.touches[0]; sx = t.clientX; sy = t.clientY; mv = false; }, { passive: true });
      rep.addEventListener('touchmove', function (e) { var t = e.touches[0]; if (Math.abs(t.clientX - sx) > 10 || Math.abs(t.clientY - sy) > 10) mv = true; }, { passive: true });
      rep.addEventListener('touchend', function () {
        if (mv) return;
        if (!esMobile()) return;
        togglePlay(k);
      }, { passive: true });
    }
    if (!opts.sinPush) empujarModal(actual, k);
    setTimeout(function () { modal.classList.remove('enciende'); busy = false; ubicar(); glModal(k); }, 420);
  }
  function cerrar(opts) {
    opts = opts || {};
    if (busy) return;
    if (!opts.sinPush && history.state && history.state.view === 'modal') {
      history.back();
      return;
    }
    busy = true;
    modalAbierto = false; discoActual = null;
    modal.classList.add('apaga'); ubicar();
    if (!opts.sinPush) empujarCanal(actual);
    setTimeout(function () { cerrarModalYa(); busy = false; }, 360);
  }

  /* ---------- Galería de arte ---------- */
  var ARTE = {
    grito: {
      titulo: 'GRITO Y LUCHA (2015)',
      imgs: Array.from({ length: 17 }, function (_, i) {
        return 'img/arte/grito/' + String(i + 1).padStart(2, '0') + '.webp';
      })
    },
    vivo: {
      titulo: 'VIVO O NADA (2018)',
      imgs: ['img/arte/vivo/01.webp', 'img/arte/vivo/02.webp', 'img/arte/vivo/03.webp']
    }
  };
  function poblarArte(k) {
    var A = ARTE[k];
    var strip = mBody.querySelector('[data-arte="' + k + '"]');
    if (!A || !strip) return;
    strip.querySelector('.arte-t').textContent = 'ARTE DEL DISCO (' + A.imgs.length + ')';
    strip.querySelector('.arte-scroll').innerHTML = A.imgs.map(function (src, i) {
      return '<button type="button" class="arte-thumb" data-i="' + i + '">' +
             '<img src="' + src + '" loading="lazy" decoding="async" alt="Arte ' + (i + 1) + '">' +
             '</button>';
    }).join('');
  }
  function abrirLightbox(imgs, i) {
    var lb = document.createElement('div');
    lb.className = 'arte-lightbox';
    lb.innerHTML =
      '<button type="button" class="lb-x" aria-label="Cerrar">✕</button>' +
      '<button type="button" class="lb-prev" aria-label="Anterior">‹</button>' +
      '<img class="lb-img" src="' + imgs[i] + '" alt="">' +
      '<button type="button" class="lb-next" aria-label="Siguiente">›</button>' +
      '<div class="lb-count">' + (i + 1) + ' / ' + imgs.length + '</div>';
    document.body.appendChild(lb);
    var idx = i, img = lb.querySelector('.lb-img'), cnt = lb.querySelector('.lb-count');
    function show(n) {
      idx = (n + imgs.length) % imgs.length;
      img.src = imgs[idx];
      cnt.textContent = (idx + 1) + ' / ' + imgs.length;
    }
    function cerrarLb() { lb.remove(); document.removeEventListener('keydown', lbKey); }
    function lbKey(e) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); show(idx - 1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); show(idx + 1); }
      else if (e.key === 'Escape') { e.preventDefault(); cerrarLb(); }
    }
    lb.querySelector('.lb-prev').addEventListener('click', function () { show(idx - 1); });
    lb.querySelector('.lb-next').addEventListener('click', function () { show(idx + 1); });
    lb.querySelector('.lb-x').addEventListener('click', cerrarLb);
    lb.addEventListener('click', function (e) { if (!e.target.closest('.lb-img, .lb-prev, .lb-next')) cerrarLb(); });
    document.addEventListener('keydown', lbKey);
    var tx = 0;
    lb.addEventListener('touchstart', function (e) { tx = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener('touchend', function (e) {
      var dx = e.changedTouches[0].clientX - tx;
      if (Math.abs(dx) > 50) show(dx > 0 ? idx - 1 : idx + 1);
    }, { passive: true });
  }
  /* ---------- Generación de PDF para el EPK ---------- */
  mBody.addEventListener('click', function (e) {
    if (e.target.closest('#btn-download-pdf')) {
      var btn = e.target.closest('#btn-download-pdf');
      var element = document.getElementById('epk-documento');
      var textoOriginal = btn.textContent;
      
      // Feedback visual
      btn.textContent = 'GENERANDO PDF...';
      btn.style.opacity = '0.7';
      btn.style.pointerEvents = 'none';
   
   
            var opt = {
        margin:       [0.3, 0.3],
        filename:     'Actitud_Palestina_EPK.pdf',
        image:        { type: 'jpeg', quality: 0.98 },
        html2canvas:  { scale: 2, useCORS: true, scrollY: 0 },
        enableLinks:  false,
        jsPDF:        { unit: 'in', format: 'a4', orientation: 'portrait' },
        pagebreak:    { mode: ['css', 'legacy'] } // Obedece a los bloques .epk-block
      };

      // Generar y descargar
      html2pdf().set(opt).from(element).save().then(function() {
        // Restaurar botón
        btn.textContent = textoOriginal;
        btn.style.opacity = '1';
        btn.style.pointerEvents = 'auto';
      });
      return;
    }

    var t = e.target.closest('.arte-thumb');
    if (!t) return;
    var strip = t.closest('[data-arte]');
    var A = strip && ARTE[strip.getAttribute('data-arte')];
    if (A) abrirLightbox(A.imgs, +t.getAttribute('data-i'));
  });

  $$('.tile, .btn-ic[data-t]').forEach(function (t) { t.addEventListener('click', function () { abrir(t.getAttribute('data-t')); }); });
  $('#cerrar').addEventListener('click', function () { cerrar(); });
  pantalla.addEventListener('scroll', function () { requestAnimationFrame(ubicar); }, true);
  window.addEventListener('resize', ubicar);

  /* ---------- popstate: atrás/adelante ---------- */
  window.addEventListener('popstate', function (e) {
    var s = e.state;
    if (!s || !s.view) s = parseHash();
    if (s.view === 'modal') {
      if (s.canal !== actual) cambiarCanal(s.canal);
      if (!modalAbierto || discoActual !== s.modal) abrir('t-' + s.modal, { sinPush: true });
    } else {
      if (s.canal !== actual) cambiarCanal(s.canal);
      else if (modalAbierto) cerrar({ sinPush: true });
    }
  });

  /* ---------- Integrantes ---------- */
  var miembros = [
    ['integrantesmauro.webp', 'MAURO IGLESIAS', 'BAJO'],
    ['integrantesdani.webp', 'DANIEL AYANIAN', 'VOZ'],
    ['integrantesdiego.webp', 'DIEGO MELIENDRE', 'GUITARRA Y COROS'],
    ['integrantespipi.webp', 'SEBASTIÁN SUDDAY', 'TECLADO'],
    ['integrantesponi.webp', 'VICTOR JUAREZ', 'BATERIA'],
    ['integrantestano.webp', 'DANIEL PALADINO', 'PERCUSIÓN Y COROS'],
  ];
  var hover = window.matchMedia && matchMedia('(hover:hover)').matches;
  var wrap = $('#miembros');
  miembros.forEach(function (m) {
    var b = document.createElement('button'); b.className = 'mb'; b.setAttribute('aria-label', m[1] + ' — ' + m[2]);
    var img = document.createElement('img');
    img.onload = function () { ar = img.naturalWidth / img.naturalHeight; acomodar(); };
    img.src = 'img/' + m[0]; img.alt = 'Foto de ' + m[1];
    b.appendChild(img);
    var info = document.createElement('span');
    info.className = 'info';
    info.innerHTML = '<b>' + m[1] + '</b><i>' + m[2] + '</i>';
    b.appendChild(info);
    wrap.appendChild(b);
    if (hover) {
      b.addEventListener('mouseenter', function () { b.classList.add('ver'); });
      b.addEventListener('mouseleave', function () { b.classList.remove('ver'); });
    } else {
      b.addEventListener('click', function () { b.classList.toggle('ver'); });
    }
  });
  var ar = 0.75, GAP = 8;
  function acomodar() {
    var w = wrap.clientWidth, h = wrap.clientHeight, mejor = 0, cols = 3, lado = 0;
    if (!w || !h) return;
    for (var c = 1; c <= 6; c++) {
      var r = Math.ceil(6 / c), cw = (w - (c - 1) * GAP) / c, ch = (h - (r - 1) * GAP) / r, iw = Math.min(cw, ch * ar);
      if (iw * iw / ar > mejor) { mejor = iw * iw / ar; cols = c; lado = iw; }
    }
    wrap.style.gridTemplateColumns = 'repeat(' + cols + ',' + Math.floor(lado) + 'px)';
    wrap.style.gridTemplateRows = 'repeat(' + Math.ceil(6 / cols) + ',' + Math.floor(lado / ar) + 'px)';
  }
  wrap.style.gap = GAP + 'px';
  window.addEventListener('resize', acomodar);

  /* ---------- Logo BarrioPuro: proporción para girarlo en mobile ---------- */
  (function () {
    var bp = $('.footer-marco img');
    if (!bp) return;
    var a = bp.parentNode;
    function medir() {
      if (bp.naturalWidth && bp.naturalHeight) a.style.setProperty('--bp-r', bp.naturalWidth / bp.naturalHeight);
    }
    medir();
    bp.addEventListener('load', medir);
  })();

  /* ---------- Formulario (delegado: el form vive dentro de un modal) ---------- */
  document.addEventListener('submit', function (e) {
    var f = e.target;
    if (!f || f.id !== 'contactForm') return;
    e.preventDefault();
    var msg = f.querySelector('#formMsg');
    fetch(f.action, { method: 'POST', body: new FormData(f), headers: { Accept: 'application/json' } })
      .then(function (r) { if (!r.ok) throw 0; f.reset(); if (msg) msg.textContent = '¡Mensaje enviado!'; })
      .catch(function () { if (msg) msg.textContent = 'No se pudo enviar. Probá de nuevo más tarde.'; });
  });

  /* ---------- Backlight auto-flicker del logo BarrioPuro ---------- */
  var bpLogo = document.querySelector('.footer-marco a');
  var bpHoverOnly = window.matchMedia && matchMedia('(hover:hover)').matches;
  var bpReduced = window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches;
  if (bpLogo && !bpReduced) {
    var bpProx = 0;
    function bpFlicker() {
      var flashes = 3 + (Math.random() * 3 | 0); // 3 a 5 destellos
      var step = 0;
      (function flash() {
        if (step >= flashes * 2) {
          bpLogo.classList.remove('short');
          bpProx = setTimeout(bpFlicker, 7000 + Math.random() * 5000);
          return;
        }
        bpLogo.classList.toggle('short', step % 2 === 0);
        step++;
        setTimeout(flash, 50 + Math.random() * 110);
      })();
    }
    /* Primer destello un poco antes en mobile (no hay hover) */
    bpProx = setTimeout(bpFlicker, bpHoverOnly ? 6000 + Math.random() * 4000 : 3500 + Math.random() * 2500);
  }

  /* ---------- Encendido + init de historial ---------- */
  var listo = 0, entro = false;
  function entrar() {
    if (entro) return; entro = true;
    clearInterval(glitch);
    $('#loader').classList.add('fuera');
    setTimeout(function () { L.stop(); $('#loader').style.display = 'none'; }, 450);
    $('#tv').classList.add('encendida');

    var s = parseHash();
    cambiarCanal(s.canal);
    setTimeout(ubicar, 480);
    if (s.modal) setTimeout(function () { abrir('t-' + s.modal, { sinPush: true }); }, 520);

    var url = '#' + s.canal + (s.modal ? '/' + s.modal : '');
    try { history.replaceState(s, '', url); } catch (e) {}
    setTimeout(function () { histListo = true; }, 900);
  }
  function fin() { if (++listo >= 2) entrar(); }
  if (document.readyState === 'complete') fin(); else window.addEventListener('load', fin);
  setTimeout(fin, 2800);
  setTimeout(entrar, 8000);

  /* rueda sobre el carrusel de arte */
  mBody.addEventListener('wheel', function (e) {
    var sc = e.target.closest('.arte-scroll');
    if (!sc) return;
    if (sc.scrollWidth <= sc.clientWidth) return;
    sc.scrollLeft += (e.deltaY || e.deltaX);
    e.preventDefault();
  }, { passive: false });
})();