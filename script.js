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

  /* ---------- Reproductores persistentes: video destacado, discos y listas ---------- */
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
    if (st === 1) { /* reproduciendo: pausa todo lo demás y este pasa a ser el mini */
      p.vivo = true; ultimo = k;
      Object.keys(players).forEach(function (o) { if (o !== k && players[o].yt && players[o].yt.pauseVideo) players[o].yt.pauseVideo(); });
    } else if (st === 0) p.vivo = false; /* terminó */
    ubicar();
  }
  function pl(k) {
    if (players[k]) return players[k];
    var d = DEF[k], lst = d.canal === 'multimedia', box = document.createElement('div');
    box.className = 'pl off';
    box.innerHTML = '<div class="plbar"><button type="button" class="plt">♪ ' + d.nombre + '</button><button type="button" class="plx" aria-label="Cerrar reproductor">✕</button></div><div class="plv"><div></div></div>';
    /* las listas viven dentro de su tarjeta (así se deslizan y rebotan con ella); el resto flota sobre la pantalla */
    pantalla.appendChild(box);
    var p = players[k] = {
  box: box, vivo: false, yt: null, lst: lst,
  /* .vid asociado (para el hover cuando el iframe está encima) */
  vid: lst ? (function () {
    var s = document.querySelector('.slot[data-p="' + k + '"]');
    return s && s.closest('.vid');
  })() : null
};

/* Hover sobre el reproductor = hover sobre la miniatura (borde + zoom juntos) */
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
  /* Recorta el reproductor a la parte visible de su ranura (por si está dentro de algo que se desliza) */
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
  /* Cada reproductor va: grande sobre su ranura (si su sección o modal está a la vista), mini en la esquina (si es el último que sonó) o escondido */
  function ubicar() {
  var anim = modal.classList.contains('enciende') || modal.classList.contains('apaga');
  var pr = pantalla.getBoundingClientRect();
  Object.keys(players).forEach(function (k) {
    var p = players[k], d = DEF[k], clase = 'pl off', estilo = '', slot = null;
    var mini = p.vivo && ultimo === k; /* ya no excluye modalAbierto: el mini se ve por encima del modal */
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
        var r2 = slot.getBoundingClientRect(), rc2 = recorte(slot, r2, d.modal ? pr.top + 46 : 0, pr);
        if (rc2 && r2.width) {
          clase = 'pl full';
          estilo = 'left:' + (r2.left - pr.left) + 'px;top:' + (r2.top - pr.top) + 'px;width:' + r2.width + 'px;height:' + r2.height + 'px;clip-path:' + rc2;
        }
      } else if (mini) clase = 'pl mini';
    }
    p.box.className = clase; p.box.style.cssText = estilo;
/* Si el player dejó de estar "full", limpiamos el .hov del .vid */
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

  /* ---------- Historia: las fotos aparecen con glitch ---------- */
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

  /* ---------- Canales ---------- */
  var canales = ['inicio', 'multimedia', 'novedades', 'historia', 'integrantes', 'prensa', 'contacto'];
  var nombres = ['INICIO', 'MULTIMEDIA', 'NOVEDADES', 'HISTORIA', 'INTEGRANTES', 'PRENSA', 'CONTACTO'];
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
    var s = document.createElement('script');
    s.src = 'https://elfsightcdn.com/platform.js'; s.async = true; document.body.appendChild(s);
    var feed = $('#bloque-instagram-feed');
    function ocultar() {
      $$('a', feed).forEach(function (l) {
        if ((l.href || '').indexOf('elfsight.com') > -1 || (l.className || '').indexOf('eapps-link') > -1) l.style.setProperty('display', 'none', 'important');
      });
    }
    new MutationObserver(ocultar).observe(feed, { childList: true, subtree: true });
    ocultar();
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
      Object.keys(DEF).forEach(function (k) { if (DEF[k].canal === id) pl(k); });
      if (id === 'novedades') elfsight();
      if (id === 'integrantes') acomodar();
      if (id !== 'historia') glReset();
      ubicar();
      var i = canales.indexOf(id);
      mostrarOsd('CH ' + (i + 1 < 10 ? '0' : '') + (i + 1) + '  ' + nombres[i]);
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
  poblarArte(k);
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

  /* ---------- Galería de arte de discos ---------- */
var ARTE = {
  grito: {
    titulo: 'GRITO Y LUCHA (2015)',
    imgs: Array.from({length: 17}, function(_, i){
      return 'img/arte/grito/' + String(i+1).padStart(2, '0') + '.webp';
    })
  },
  vivo: {
    titulo: 'VIVO O NADA (2018)',
    imgs: [
      'img/arte/vivo/01.webp',
      'img/arte/vivo/02.webp',
      'img/arte/vivo/03.webp'
    ]
  }
};

function poblarArte(k) {
  var A = ARTE[k];
  var strip = mBody.querySelector('[data-arte="' + k + '"]');
  if (!A || !strip) return;
  strip.querySelector('.arte-t').textContent = 'ARTE DEL DISCO (' + A.imgs.length + ')';
  strip.querySelector('.arte-scroll').innerHTML = A.imgs.map(function (src, i) {
    return '<button type="button" class="arte-thumb" data-i="' + i + '">' +
           '<img src="' + src + '" loading="lazy" decoding="async" alt="Arte ' + (i+1) + '">' +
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
    '<div class="lb-count">' + (i+1) + ' / ' + imgs.length + '</div>';
  document.body.appendChild(lb);

  var idx = i, img = lb.querySelector('.lb-img'), cnt = lb.querySelector('.lb-count');
  function show(n){
    idx = (n + imgs.length) % imgs.length;
    img.src = imgs[idx];
    cnt.textContent = (idx+1) + ' / ' + imgs.length;
  }
  function cerrarLb(){
    lb.remove();
    document.removeEventListener('keydown', lbKey);
  }
  function lbKey(e){
    if (e.key === 'ArrowLeft')  { e.preventDefault(); show(idx-1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); show(idx+1); }
    else if (e.key === 'Escape')     { e.preventDefault(); cerrarLb(); }
  }
  lb.querySelector('.lb-prev').addEventListener('click', function(){ show(idx-1); });
  lb.querySelector('.lb-next').addEventListener('click', function(){ show(idx+1); });
  lb.querySelector('.lb-x').addEventListener('click', cerrarLb);
  lb.addEventListener('click', function(e){
    if (!e.target.closest('.lb-img, .lb-prev, .lb-next')) cerrarLb();
  });
  document.addEventListener('keydown', lbKey);

  var tx = 0;
  lb.addEventListener('touchstart', function(e){ tx = e.touches[0].clientX; }, {passive:true});
  lb.addEventListener('touchend', function(e){
    var dx = e.changedTouches[0].clientX - tx;
    if (Math.abs(dx) > 50) show(dx > 0 ? idx-1 : idx+1);
  }, {passive:true});
}

/* Click en miniatura → abre el lightbox */
mBody.addEventListener('click', function(e){
  var t = e.target.closest('.arte-thumb');
  if (!t) return;
  var strip = t.closest('[data-arte]');
  var A = strip && ARTE[strip.getAttribute('data-arte')];
  if (A) abrirLightbox(A.imgs, +t.getAttribute('data-i'));
});

  $$('.tile').forEach(function (t) { t.addEventListener('click', function () { abrir(t.getAttribute('data-t')); }); });
  $('#cerrar').addEventListener('click', cerrar);
  pantalla.addEventListener('scroll', function () { requestAnimationFrame(ubicar); }, true);
  window.addEventListener('resize', ubicar);

  /* ---------- Integrantes (blur -> foto) ---------- */
 var miembros = [
  /* [archivo, NOMBRE, INSTRUMENTO] — editá nombres/instrumentos como corresponda */
  ['maurofoto.webp', 'MAURO IGLESIAS',  'BAJO'],
  ['danifoto.webp',  'DANIEL AYANIAN',  'VOZ'],
  ['diegofoto.webp', 'DIEGO MELIENDRE', 'GUITARRA Y COROS'],
  ['pipifoto.webp',  'SEBASTIÁN SUDDAY','TECLADO'],
  ['ponifoto.webp',  'VICTOR JUAREZ','BATERIA'],
  ['tanofoto.webp',  'DANIEL PALADINO','PERCUSIÓN Y COROS'],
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

  /* ---------- Integrantes: grilla que se adapta para que cada foto se vea entera ---------- */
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
    pl('inicio'); setTimeout(ubicar, 480);
    mostrarOsd('CH 01  INICIO');
  }
  function fin() { if (++listo >= 2) entrar(); }
  if (document.readyState === 'complete') fin(); else window.addEventListener('load', fin);
  setTimeout(fin, 2800);
  setTimeout(entrar, 8000);

  /* Rueda del mouse sobre el carrusel de arte → scroll horizontal */
  mBody.addEventListener('wheel', function(e){
    var sc = e.target.closest('.arte-scroll');
    if (!sc) return;
    if (sc.scrollWidth <= sc.clientWidth) return;
    sc.scrollLeft += (e.deltaY || e.deltaX);
    e.preventDefault();
  }, {passive:false});
})();
