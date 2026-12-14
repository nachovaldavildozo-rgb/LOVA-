// LÖVA · lógica de la tienda (sin frameworks, sin compilación). Todo texto del usuario se inserta escapado.
import { logoSVG, heroArt, arcoSVG, productSVG, DESIGNS, INKS, svgToUrl, svgAspect, luminance } from './art.js';
import { Viewer } from './viewer.js';

const CFG = window.LOVA;
/* ---- Proveedores: lo de Santa Cruz (polo, sudadera, crop top, boxy fit) llega en ~1 semana y solo va en pedido grande ---- */
CFG.soloGrande = CFG.soloGrande || ['polo', 'sudadera'];
CFG.estilosSoloGrande = CFG.estilosSoloGrande || ['Crop top', 'Boxy fit'];
CFG.diasSantaCruz = CFG.diasSantaCruz || 7;
CFG.recargoEstilo = CFG.recargoEstilo || {};
if (CFG.recargoEstilo['Boxy fit'] === undefined) CFG.recargoEstilo['Boxy fit'] = 10;
if (CFG.productos.polera) { CFG.productos.polera.estilos = CFG.productos.polera.estilos || ['Básico']; if (!CFG.productos.polera.estilos.includes('Boxy fit')) CFG.productos.polera.estilos.push('Boxy fit'); }
if (!CFG.productos.estampado) CFG.productos.estampado = { nombre: 'Solo estampado', tipo: 'prenda', base: 30, extra: 10, sinPrenda: true };
const esScz = (id, estilo) => CFG.soloGrande.includes(id) || (id === 'polera' && CFG.estilosSoloGrande.includes(estilo));
const estilosDe = (p) => (p.estilos || []).filter((e) => S.mode === 'grande' || !CFG.estilosSoloGrande.includes(e));
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const bs = (n) => 'Bs ' + Math.round(n).toLocaleString('es-BO');
const waUrl = (msg) => `https://wa.me/${CFG.whatsapp}?text=${encodeURIComponent(msg)}`;
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : ([1e7] + -1e3 + -4e3 + -8e3 + -1e11).replace(/[018]/g, (c) => (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16)));
const sb = (CFG.supabaseUrl && CFG.supabaseKey && window.supabase) ? window.supabase.createClient(String(CFG.supabaseUrl).trim().replace(/^(https?:\/\/[^/]+).*$/, '$1'), CFG.supabaseKey, { auth: { persistSession: false, autoRefreshToken: false } }) : null;

const S = { mode: 'normal', tipo: null, cfg: null, cart: [], viewer: null, steps: [], last: null };
let toastT;
const toast = (msg) => { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (t.hidden = true), 2800); };

/* ============ utilidades de imagen (seguridad: todo se re-codifica) ============ */
/* ============ colores por producto (del admin, o los de config.js) ============ */
let COLS = {};
const okHex = (h) => /^#[0-9a-fA-F]{6}$/.test(h || '');
const coloresDe = (id) => {
  const db = COLS[id]; if (db?.length) return db;
  return (CFG.coloresPor?.[id] || CFG.colores).filter((k) => okHex(k.h));
};
const setViewerColor = (k) => S.viewer.setColor(k.h, k.h2 || null, !!k.brillo);
async function loadColores() {
  if (!sb) return;
  try {
    const { data, error } = await sb.from('colores').select('producto,nombre,hex,hex2,brillo,orden').eq('visible', true).order('orden').order('created_at');
    if (error || !data) return;
    COLS = {};
    for (const r of data) if (okHex(r.hex) && (!r.hex2 || okHex(r.hex2))) (COLS[r.producto] ||= []).push({ n: r.nombre, h: r.hex, h2: r.hex2 || null, brillo: !!r.brillo });
    if (S.cfg) {
      const list = coloresDe(S.cfg.id);
      const k = list.find((x) => x.n === S.cfg.color.n) || list[0];
      if (k) { S.cfg.color = k; setViewerColor(k); }
      if (curStep() === 'Color') renderPanel();
    }
  } catch { /* se quedan los de config.js */ }
}
const loadImg = (src) => new Promise((ok, no) => { const i = new Image(); if (/^https?:/.test(src)) i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => no(new Error('No se pudo leer la imagen.')); i.src = src; });
async function rasterize(file, max = 1400, forceJpeg = false) {
  if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) throw new Error('Formato no permitido. Usa PNG, JPG o WEBP.');
  if (file.size > 10 * 1024 * 1024) throw new Error('La imagen pesa más de 10 MB.');
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImg(url);
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k));
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const ctx = cv.getContext('2d');
    const png = !forceJpeg && file.type !== 'image/jpeg';
    if (!png) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h); }
    ctx.drawImage(img, 0, 0, w, h); // al redibujar se borran metadatos (GPS, cámara, etc.)
    const blob = await new Promise((r) => cv.toBlob(r, png ? 'image/png' : 'image/jpeg', 0.9));
    const out = await loadImg(URL.createObjectURL(blob));
    return { img: out, blob, aspect: h / w, ext: png ? 'png' : 'jpg', mime: png ? 'image/png' : 'image/jpeg' };
  } finally { URL.revokeObjectURL(url); }
}
const dataUrlToBlob = (u) => { const [h, b] = u.split(','), mime = h.match(/:(.*?);/)[1], bin = atob(b), a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return new Blob([a], { type: mime }); };

/* ============ precios ============ */
const unitPrice = (c) => { const p = CFG.productos[c.id]; return p.base + (c.estilo ? (CFG.recargoEstilo[c.estilo] || 0) : 0) + p.extra * Math.max(0, c.designs.length - 1); };
const discPct = (q) => CFG.descuentos.reduce((a, d) => (q >= d.desde ? d.pct : a), 0);
const lineTotal = (unit, qty) => Math.round(unit * qty * (1 - discPct(qty) / 100));
const tallasOf = (c) => { const isP = CFG.productos[c.id].tipo === 'prenda' && !CFG.productos[c.id].sinPrenda; if (!isP) return { 'Único': c.qty }; if (S.mode === 'grande') return Object.fromEntries(Object.entries(c.tallas).filter(([, v]) => v > 0)); return { [c.talla]: c.qty }; };
const qtyOf = (t) => Object.values(t).reduce((a, b) => a + b, 0);

/* ============ router ============ */
const VIEWS = ['inicio', 'elegir', 'config', 'carrito', 'pago', 'gracias', 'contacto'];
function show(name, tab) {
  VIEWS.forEach((v) => { const el = $(`[data-view="${v}"]`); el.hidden = v !== name; if (v === name) { el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; } });
  $$('#tabs a').forEach((a) => a.classList.toggle('on', a.dataset.tab === tab));
  document.body.classList.toggle('in-config', name === 'config');
  window.scrollTo(0, 0);
}
function route() {
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  const [a, b, c] = parts;
  if (!a) { show('inicio', 'inicio'); return; }
  if (a === 'personalizar' || a === 'pedido-grande') { S.mode = a === 'personalizar' ? 'normal' : 'grande'; renderElegir(b); show('elegir', a === 'personalizar' ? 'personalizar' : 'grande'); return; }
  if (a === 'disenar' && CFG.productos[c]) { if (b !== 'grande' && CFG.soloGrande.includes(c)) { location.replace(`#/disenar/grande/${c}`); return; } S.mode = b === 'grande' ? 'grande' : 'normal'; show('config', S.mode === 'grande' ? 'grande' : 'personalizar'); startConfig(c); return; }
  if (a === 'carrito') { renderCart(); show('carrito'); return; }
  if (a === 'pago') { if (!S.cart.length) { location.hash = '#/carrito'; return; } renderPay(); show('pago'); return; }
  if (a === 'gracias') { if (!S.last) { location.hash = '#/'; return; } show('gracias'); return; }
  if (a === 'contacto') { show('contacto', 'contacto'); return; }
  location.hash = '#/';
}

/* ============ inicio ============ */
async function renderHome() {
  $('#temp-nombre').textContent = CFG.temporada.nombre;
  let news = CFG.noticias;
  if (sb) { try {
    let r = await sb.from('noticias').select('tag,titulo,texto,imagen').eq('publicado', true).order('created_at', { ascending: false }).limit(6);
    if (r.error) r = await sb.from('noticias').select('tag,titulo,texto').eq('publicado', true).order('created_at', { ascending: false }).limit(6); // aún sin la etapa 4
    if (!r.error && r.data) news = r.data;
  } catch { /* usa las de config */ } }
  const head = $('#news').previousElementSibling; $('#news').hidden = !news.length; if (head) head.hidden = !news.length;
  const nimg = (n) => (n.imagen && sb) ? `<img class="n-img" loading="lazy" decoding="async" alt="${esc(n.titulo)}" src="${esc(sb.storage.from('novedades').getPublicUrl(n.imagen).data.publicUrl)}">` : '';
  $('#news').innerHTML = news.map((n) => `<article>${nimg(n)}<span class="tag">${esc(n.tag)}</span><h3>${esc(n.titulo)}</h3><p>${esc(n.texto)}</p></article>`).join('');
  $('#season').innerHTML = `<div class="m">${arcoSVG()}</div><div><p class="eyebrow">Temporada ${esc(CFG.temporada.nombre)}</p><h2>${esc(CFG.temporada.tema)}</h2><p>${esc(CFG.temporada.frase)} Cada temporada llega con un tema de Sucre, un color nuevo y un video de lanzamiento, y con diseños que puedes poner en tu prenda.</p><div class="cta"><a class="btn primary" href="#/personalizar">Diseñar con la colección</a><a class="btn ghost" href="#/contacto">Ver más</a></div></div>`;
}

/* ============ elegir tipo / producto ============ */
function photoTile(id, name, href, extra = '') {
  const a = document.createElement('a'); a.className = 'tile ' + extra; a.href = href;
  a.innerHTML = `<div class="ph"></div><div class="nm">${esc(name)}</div>`;
  $('.ph', a).innerHTML = productSVG(id);
  return a;
}
function renderElegir(tipo) {
  const base = S.mode === 'normal' ? '#/personalizar' : '#/pedido-grande';
  const g = S.mode === 'grande';
  const tipos = $('#pick-tipo'), prods = $('#pick-prod');
  $('#crumbs').innerHTML = g ? 'Pedido grande · para cursos, equipos y empresas' : '';
  if (tipo !== 'prenda' && tipo !== 'souvenir') {
    $('#elegir-titulo').textContent = g ? 'Pedido grande: ¿qué necesitas?' : '¿Qué quieres personalizar?';
    tipos.hidden = false; prods.hidden = true; tipos.innerHTML = '';
    tipos.append(photoTile('polera', 'PRENDA', `${base}/prenda`, 'big'), photoTile('taza', 'SOUVENIRS', `${base}/souvenir`, 'big'));
    return;
  }
  S.tipo = tipo;
  tipos.hidden = true; prods.hidden = false; prods.innerHTML = '';
  $('#elegir-titulo').textContent = tipo === 'prenda' ? 'Elige tu prenda' : 'Elige tu souvenir';
  $('#crumbs').innerHTML = `<a href="${base}">← Volver</a>` + (g ? ' · Pedido grande' : '');
  Object.entries(CFG.productos).filter(([id, p]) => p.tipo === tipo && (g || !CFG.soloGrande.includes(id))).forEach(([id, p]) => {
    const t = photoTile(id, p.nombre, `#/disenar/${g ? 'grande' : 'normal'}/${id}`);
    if (g && (CFG.soloGrande.includes(id) || (id === 'polera' && estilosDe(p).some((e) => CFG.estilosSoloGrande.includes(e))))) { const n = $('.nm', t); n.innerHTML += `<small class="sub">${id === 'polera' ? 'Crop top y Boxy fit: ' : ''}llega en ~${CFG.diasSantaCruz} días</small>`; }
    if (id === 'estampado') $('.nm', t).innerHTML += '<small class="sub">Tú traes la prenda</small>';
    prods.append(t);
  });
  if (tipo === 'prenda' && !g) {
    const a = document.createElement('a'); a.className = 'tile ask'; a.href = '#/pedido-grande/prenda';
    a.innerHTML = `<div class="ph"><span class="plus">+</span></div><div class="nm">Polo, sudadera, crop top, boxy fit<small class="sub">Solo en pedido grande</small></div>`;
    prods.append(a);
  }
  if (tipo === 'prenda') {
    const a = document.createElement('a'); a.className = 'tile ask'; a.target = '_blank'; a.rel = 'noopener noreferrer';
    a.href = waUrl('Hola LÖVA, quiero consultar por otra prenda.');
    a.innerHTML = `<div class="ph"><span class="plus">?</span></div><div class="nm">Consultar otra prenda</div>`;
    prods.append(a);
  }
}

/* ============ configurador ============ */
const ESTILO_INFO = { 'Básico': 'Corte clásico', 'Oversize': 'Holgada y larga', 'Crop top': 'Corta · llega de Santa Cruz', 'Boxy fit': 'Ancha y corta · llega de Santa Cruz' };
function startConfig(id) {
  const p = CFG.productos[id];
  if (!S.viewer) {
    try { S.viewer = new Viewer($('#viewer')); }
    catch { $('#viewer').innerHTML = '<p style="padding:30px;font-weight:700">Tu navegador no pudo abrir la vista 3D. Escríbenos por WhatsApp y te ayudamos.</p>'; return; }
    S.viewer.onSelect = (sid) => { if (S.cfg) { S.cfg.selId = sid; if (curStep() === 'Diseño') renderPanel(); } };
  }
  S.cfg = { id, p, estilo: estilosDe(p)[0] ?? null, color: p.sinPrenda ? { n: 'Prenda del cliente', h: '#ECE9E1', h2: '#ECE9E1', brillo: false } : coloresDe(id)[0], designs: [], selId: null, side: 'front', talla: CFG.tallas[1] || CFG.tallas[0], qty: S.mode === 'grande' ? 10 : 1, tallas: Object.fromEntries(CFG.tallas.map((t) => [t, 0])), step: 0, added: false };
  if (S.mode === 'grande') { S.cfg.tallas[CFG.tallas[1] || CFG.tallas[0]] = 10; }
  S.steps = p.sinPrenda ? ['Diseño', 'Cotizar'] : estilosDe(p).length > 1 ? ['Estilo', 'Color', 'Diseño', 'Cotizar'] : ['Color', 'Diseño', 'Cotizar'];
  const V = S.viewer;
  V.setProduct(id, S.cfg.estilo); setViewerColor(S.cfg.color); V.setDesigns([], null); V.showSide('front'); V.controls.autoRotate = true;
  $$('#side-seg button').forEach((b) => b.classList.toggle('on', b.dataset.side === 'front'));
  $('#cfg-titulo').textContent = p.nombre + (S.mode === 'grande' ? ' · pedido grande' : '');
  renderPanel();
}
const curStep = () => S.steps[S.cfg.step];
function setSide(side) { S.cfg.side = side; S.viewer.showSide(side); $$('#side-seg button').forEach((b) => b.classList.toggle('on', b.dataset.side === side)); if (curStep() === 'Diseño') renderPanel(); }
const inkFor = () => (luminance(S.cfg.color.h) > 0.55 ? '#0E1F4D' : '#FFFFFF');

function renderDots() {
  $('#dots').innerHTML = S.steps.map((s, i) => `<li class="${i === S.cfg.step ? 'on' : i < S.cfg.step ? 'done' : ''}">${i < S.cfg.step ? '✓ ' : ''}${s}</li>`).join('');
}
function renderPanel() {
  const c = S.cfg; if (!c) return;
  renderDots();
  const body = $('#panel-body'), foot = $('#panel-foot'), st = curStep();
  const last = c.step === S.steps.length - 1;
  if (c.added) { renderAdded(); return; }
  if (st === 'Estilo') {
    body.innerHTML = `<p class="lab">Elige el estilo</p><div class="opts">${estilosDe(c.p).map((e) => `<button type="button" class="opt" data-act="estilo" data-v="${esc(e)}" aria-pressed="${c.estilo === e}">${esc(e)}<small>${ESTILO_INFO[e] || ''}${CFG.recargoEstilo[e] ? ' · +Bs ' + CFG.recargoEstilo[e] : ''}</small></button>`).join('')}</div>
      <p class="note" style="margin-top:14px">La prenda de la derecha cambia para que veas cómo cae.</p>`;
  } else if (st === 'Color') {
    body.innerHTML = `<p class="lab">Color <span style="text-transform:none;letter-spacing:0">· ${esc(c.color.n)}</span></p><div class="swatches">${coloresDe(c.id).map((k) => `<button type="button" class="sw" data-act="color" data-v="${esc(k.n)}" aria-pressed="${c.color.n === k.n}" aria-label="${esc(k.n)}"><i style="background:${k.h2 ? `linear-gradient(90deg,${esc(k.h)} 50%,${esc(k.h2)} 50%)` : esc(k.h)}"></i>${esc(k.n)}${k.brillo ? ' ✦' : ''}</button>`).join('')}</div>
      <p class="note" style="margin-top:14px">Solo mostramos los colores que tenemos en stock${coloresDe(c.id).some((k) => k.brillo) ? ' · ✦ = brillante' : ''}.</p>`;
  } else if (st === 'Diseño') {
    renderDesignStep();
  } else {
    renderQuoteStep();
  }
  foot.innerHTML = `${c.step > 0 ? '<button type="button" class="btn ghost" data-act="prev">← Atrás</button>' : ''}<button type="button" class="btn primary" data-act="${last ? 'add' : 'next'}">${last ? 'Añadir al carrito' : 'Siguiente →'}</button>`;
  if (last) updateAddBtn();
}
/* ============ galería de diseños (tuyos + los de la casa) ============ */
let LIB = DESIGNS.slice();
async function loadGaleria() {
  if (!sb) return;
  try {
    const { data, error } = await sb.from('galeria').select('id,nombre,ruta,integrado,visible,created_at').order('created_at', { ascending: false });
    if (error || !data) return;
    const ocultos = new Set(data.filter((r) => r.integrado && !r.visible).map((r) => r.integrado));
    const propios = data.filter((r) => r.ruta && r.visible).map((r) => ({ id: 'g_' + r.id, nombre: r.nombre, custom: true, url: sb.storage.from('galeria').getPublicUrl(r.ruta).data.publicUrl }));
    LIB = [...propios, ...DESIGNS.filter((d) => !ocultos.has(d.id))];
    if (S.cfg && curStep() === 'Diseño') renderPanel();
  } catch { /* si falla, quedan los diseños de la casa */ }
}
function renderDesignStep() {
  const c = S.cfg, body = $('#panel-body'), ink = inkFor();
  const sel = c.designs.find((d) => d.id === c.selId);
  const maxW = S.viewer.surf?.layout === 'wrap' ? 1 : 0.8;
  body.innerHTML = `
    ${c.p.sinPrenda ? '<p class="note" style="margin:0 0 10px;font-weight:700">Mostramos una polera blanca solo de referencia: tú traes tu prenda y nosotros la estampamos. Dinos qué prenda es y dónde la quieres en las notas del pedido.</p>' : ''}
    <p class="lab">Poniendo diseños en: <b>${c.side === 'front' ? 'FRENTE' : 'ESPALDA'}</b></p>
    <p class="note" style="margin:-4px 0 10px">Cambia entre Frente y Espalda arriba del visor. Toca un diseño para ponerlo; arrástralo sobre la prenda para moverlo.</p>
    <div class="gallery">${LIB.map((d) => `<button type="button" class="gal${d.custom ? ' own' : ''}" data-act="lib" data-v="${esc(d.id)}" aria-label="Añadir ${esc(d.nombre)}"><img alt="" loading="lazy" src="${d.custom ? esc(d.url) : svgToUrl(d.svg, '#FFFFFF')}"><span>${esc(d.nombre)}</span></button>`).join('')}</div>
    <div class="row"><button type="button" class="btn dark sm" data-act="upload">⬆ Añadir diseño propio</button><input type="file" id="up" accept="image/png,image/jpeg,image/webp" hidden></div>
    <p class="note" style="margin:8px 0 0">PNG, JPG o WEBP. Verás cómo queda en tiempo real. Tu imagen es privada.</p>
    ${c.designs.length ? `<p class="lab">En tu prenda</p><div class="mine">${c.designs.map((d, i) => `<button type="button" class="chip" data-act="pick" data-v="${d.id}" aria-pressed="${d.id === c.selId}"><img alt="" src="${d.thumb}">${esc(d.nombre)} · ${d.side === 'front' ? 'frente' : 'espalda'}</button>`).join('')}</div>` : ''}
    ${sel ? `<div class="edit"><b>${esc(sel.nombre)}</b>
      <label for="r-w">Tamaño</label><input id="r-w" type="range" min="0.06" max="${maxW}" step="0.01" value="${sel.w}" data-act="w">
      <label for="r-r">Giro</label><input id="r-r" type="range" min="-180" max="180" step="1" value="${sel.rot}" data-act="rot">
      ${sel.tipo === 'lib' && !sel.custom ? `<label>Color del diseño</label><div class="inks">${INKS.map((k) => `<button type="button" class="ink" style="background:${k.h}" data-act="ink" data-v="${k.h}" aria-pressed="${sel.ink === k.h}" aria-label="${k.n}"></button>`).join('')}</div>` : ''}
      <div class="row"><button type="button" class="btn ghost sm" data-act="flip">Mover a ${sel.side === 'front' ? 'espalda' : 'frente'}</button><button type="button" class="btn ghost sm" data-act="del">🗑 Quitar</button></div></div>` : ''}
    <div class="help">¿No encuentras tu diseño? <a href="${waUrl('Hola LÖVA, no encuentro el diseño que quiero. ¿Me ayudan?')}" target="_blank" rel="noopener noreferrer">Contáctanos por WhatsApp</a></div>`;
  const up = $('#up'); up.addEventListener('change', onUpload);
}
function renderQuoteStep() {
  const c = S.cfg, p = c.p, isP = p.tipo === 'prenda' && !p.sinPrenda, g = S.mode === 'grande';
  let sizes = '';
  if (isP && !g) sizes = `<p class="lab">Talla</p><div class="chips">${CFG.tallas.map((t) => `<button type="button" class="opt" data-act="talla" data-v="${t}" aria-pressed="${c.talla === t}">${t}</button>`).join('')}</div>`;
  if (isP && g) sizes = `<p class="lab">Cantidad por talla</p><div class="sizes">${CFG.tallas.map((t) => `<div class="sz"><b>${t}</b><div class="qty"><button type="button" data-act="tdec" data-v="${t}" aria-label="Menos ${t}">−</button><input inputmode="numeric" value="${c.tallas[t]}" data-act="tin" data-v="${t}" aria-label="Cantidad ${t}"><button type="button" data-act="tinc" data-v="${t}" aria-label="Más ${t}">+</button></div></div>`).join('')}</div>`;
  const qtyBox = (!isP || !g) ? `<p class="lab">Cantidad</p><div class="qty"><button type="button" data-act="qdec" aria-label="Menos">−</button><input inputmode="numeric" id="qin" value="${c.qty}" data-act="qin" aria-label="Cantidad"><button type="button" data-act="qinc" aria-label="Más">+</button></div>` : '';
  $('#panel-body').innerHTML = `${sizes}${qtyBox}<p class="lab">Tu cotización</p><div class="quote" id="quote"></div>
    <p class="note" style="margin-top:12px">${CFG.descuentos.map((d) => `Desde ${d.desde} unidades: ${d.pct}% menos`).join(' · ')}</p>`;
  renderQuote();
}
function renderQuote() {
  const c = S.cfg, t = tallasOf(c), q = qtyOf(t), u = unitPrice(c), pct = discPct(q), total = lineTotal(u, q);
  const tl = Object.entries(t).map(([k, v]) => `${k} × ${v}`).join(', ');
  $('#quote').innerHTML = `<dl>
    <div class="ln"><dt>Producto</dt><dd>${esc(c.p.nombre)}${c.estilo ? ' · ' + esc(c.estilo) : ''}</dd></div>
    ${c.p.sinPrenda ? '' : `<div class="ln"><dt>Color</dt><dd>${esc(c.color.n)}</dd></div>`}
    <div class="ln"><dt>Diseños</dt><dd>${c.designs.length}</dd></div>
    ${CFG.productos[c.id].tipo === 'prenda' && !c.p.sinPrenda ? `<div class="ln"><dt>Tallas</dt><dd>${esc(tl) || '—'}</dd></div>` : ''}
    <div class="ln"><dt>Precio por unidad</dt><dd>${bs(u)}</dd></div>
    <div class="ln"><dt>Cantidad</dt><dd>${q}</dd></div></dl>
    ${esScz(c.id, c.estilo) ? `<p class="note">Esta prenda llega desde Santa Cruz: la entrega tarda aprox. ${CFG.diasSantaCruz} días más.</p>` : ''}
    ${c.p.sinPrenda ? '<p class="note">Solo estampamos: tú nos entregas la prenda. Coordinamos la entrega por WhatsApp.</p>' : ''}
    ${pct ? `<span class="disc">¡${pct}% de descuento por cantidad!</span>` : ''}
    <div class="total"><span>Total</span><b>${bs(total)}</b></div>`;
  updateAddBtn();
}
function updateAddBtn() { const b = $('[data-act="add"]'); if (b) b.disabled = qtyOf(tallasOf(S.cfg)) < 1; }
function renderAdded() {
  $('#dots').innerHTML = S.steps.map((s) => `<li class="done">✓ ${s}</li>`).join('');
  $('#panel-body').innerHTML = `<div class="quote center"><div style="width:140px;margin:0 auto" id="ok-m"></div><h3 style="margin:10px 0 6px">¡Añadido al carrito!</h3><p class="note">Puedes seguir diseñando otra prenda o ir a pagar.</p></div>`;
  $('#ok-m').innerHTML = logoSVG();
  $('#panel-foot').innerHTML = `<a class="btn ghost" href="#/${S.mode === 'grande' ? 'pedido-grande' : 'personalizar'}">Hacer otra</a><a class="btn primary" href="#/carrito">Ir al carrito</a>`;
}

async function addLibDesign(libId) {
  const c = S.cfg, def = LIB.find((d) => d.id === libId); if (!def) return;
  const ink = inkFor(), n = c.designs.filter((d) => d.side === c.side).length, wrap = S.viewer.surf?.layout === 'wrap';
  const d = { id: uid(), tipo: 'lib', libId, custom: !!def.custom, nombre: def.nombre, ink: def.custom ? null : ink, side: c.side,
    x: 0.5, y: wrap ? 0.5 : c.id === 'llavero' ? 0.55 : (c.side === 'front' ? 0.44 : 0.38) + n * 0.05, w: wrap ? 0.7 : c.id === 'llavero' ? 0.7 : 0.3, rot: 0 };
  try {
    if (def.custom) { d.img = await loadImg(def.url); d.aspect = d.img.naturalHeight / d.img.naturalWidth; d.thumb = def.url; }
    else { d.aspect = svgAspect(def.svg); d.thumb = svgToUrl(def.svg, '#FFFFFF'); d.img = await loadImg(svgToUrl(def.svg, ink)); }
  } catch { return toast('No se pudo cargar ese diseño. Intenta con otro.'); }
  c.designs.push(d); c.selId = d.id; syncViewer(); renderPanel();
}
async function onUpload(e) {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const r = await rasterize(f, 1400);
    const c = S.cfg, wrap = S.viewer.surf?.layout === 'wrap';
    const d = { id: uid(), tipo: 'up', nombre: 'Tu diseño', side: c.side, aspect: r.aspect, img: r.img, blob: r.blob, ext: r.ext, mime: r.mime, thumb: r.img.src,
      x: 0.5, y: wrap ? 0.5 : c.id === 'llavero' ? 0.55 : (c.side === 'front' ? 0.44 : 0.38), w: wrap ? 0.7 : c.id === 'llavero' ? 0.7 : 0.3, rot: 0 };
    c.designs.push(d); c.selId = d.id; syncViewer(); renderPanel(); toast('¡Listo! Arrástralo para acomodarlo.');
  } catch (err) { toast(err.message || 'No se pudo usar esa imagen.'); }
}
const syncViewer = () => S.viewer.setDesigns(S.cfg.designs, S.cfg.selId);

/* eventos del panel (delegación) */
$('#panel').addEventListener('click', async (e) => {
  const el = e.target.closest('[data-act]'); if (!el || !S.cfg) return;
  const c = S.cfg, act = el.dataset.act, v = el.dataset.v, V = S.viewer;
  const mut = (fn) => { fn(); renderQuote(); };
  switch (act) {
    case 'estilo': c.estilo = v; V.setProduct(c.id, v); setViewerColor(c.color); syncViewer(); V.showSide(c.side); renderPanel(); break;
    case 'color': c.color = coloresDe(c.id).find((k) => k.n === v) || c.color; setViewerColor(c.color); renderPanel(); break;
    case 'lib': await addLibDesign(v); break;
    case 'upload': $('#up').click(); break;
    case 'pick': c.selId = v; V.select(v); renderPanel(); break;
    case 'ink': { const d = c.designs.find((x) => x.id === c.selId); if (d) { d.ink = v; const def = DESIGNS.find((x) => x.id === d.libId); if (def) d.img = await loadImg(svgToUrl(def.svg, v)); V.refresh(); renderPanel(); } break; }
    case 'flip': { const d = c.designs.find((x) => x.id === c.selId); if (d) { d.side = d.side === 'front' ? 'back' : 'front'; setSide(d.side); syncViewer(); } break; }
    case 'del': c.designs = c.designs.filter((x) => x.id !== c.selId); c.selId = null; syncViewer(); renderPanel(); break;
    case 'talla': mut(() => { c.talla = v; $$('[data-act="talla"]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === v)); }); break;
    case 'qdec': mut(() => { c.qty = Math.max(1, c.qty - 1); $('#qin').value = c.qty; }); break;
    case 'qinc': mut(() => { c.qty = Math.min(999, c.qty + 1); $('#qin').value = c.qty; }); break;
    case 'tdec': mut(() => { c.tallas[v] = Math.max(0, c.tallas[v] - 1); $(`[data-act="tin"][data-v="${v}"]`).value = c.tallas[v]; }); break;
    case 'tinc': mut(() => { c.tallas[v] = Math.min(999, c.tallas[v] + 1); $(`[data-act="tin"][data-v="${v}"]`).value = c.tallas[v]; }); break;
    case 'prev': c.step = Math.max(0, c.step - 1); renderPanel(); break;
    case 'next': c.step = Math.min(S.steps.length - 1, c.step + 1); renderPanel(); if (matchMedia('(max-width:900px)').matches) $('#panel').scrollIntoView({ behavior: 'smooth', block: 'start' }); break;
    case 'add': addToCart(); break;
  }
});
$('#panel').addEventListener('input', (e) => {
  const el = e.target.closest('[data-act]'); if (!el || !S.cfg) return;
  const c = S.cfg, d = c.designs.find((x) => x.id === c.selId);
  if (el.dataset.act === 'w' && d) { d.w = +el.value; S.viewer.refresh(); }
  else if (el.dataset.act === 'rot' && d) { d.rot = +el.value; S.viewer.refresh(); }
  else if (el.dataset.act === 'qin') { c.qty = Math.min(999, Math.max(1, parseInt(el.value, 10) || 1)); renderQuote(); }
  else if (el.dataset.act === 'tin') { c.tallas[el.dataset.v] = Math.min(999, Math.max(0, parseInt(el.value, 10) || 0)); renderQuote(); }
});
$('#side-seg').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && S.cfg) setSide(b.dataset.side); });
$('#share-btn').addEventListener('click', async () => {
  const V = S.viewer; if (!V || !S.cfg) return; const btn = $('#share-btn'), txt = btn.textContent; btn.disabled = true; btn.textContent = 'Preparando…';
  try {
    const load = (u) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = u; });
    const [a, b] = await Promise.all([load(V.snapshot('front', 700)), load(V.snapshot('back', 700))]);
    const W = 1400, pad = 40, top = 40, hh = a.height, bar = 120, cv = document.createElement('canvas'); cv.width = W; cv.height = top + hh + bar;
    const x = cv.getContext('2d'); x.fillStyle = '#F4F1EA'; x.fillRect(0, 0, cv.width, cv.height);
    x.drawImage(a, 0, top); x.drawImage(b, 700, top);
    x.fillStyle = '#0E1F4D'; x.textAlign = 'center'; x.font = '700 34px "Bodoni Moda", Georgia, serif'; x.fillText('Diseñé mi ' + S.cfg.p.nombre.toLowerCase() + ' en LÖVA', W / 2, top + hh + 56);
    x.fillStyle = '#3E5C8A'; x.font = '500 26px Manrope, Arial, sans-serif'; x.fillText('@lova_oficial.bo · Sucre, Bolivia', W / 2, top + hh + 96);
    const blob = await new Promise((r) => cv.toBlob(r, 'image/jpeg', 0.9)), file = new File([blob], 'mi-diseno-lova.jpg', { type: 'image/jpeg' });
    const data = { files: [file], title: 'Mi diseño en LÖVA', text: 'Mira el diseño que armé en LÖVA 👕 ' + location.origin };
    if (navigator.canShare && navigator.canShare(data)) await navigator.share(data);
    else { const u = URL.createObjectURL(blob), l = document.createElement('a'); l.href = u; l.download = 'mi-diseno-lova.jpg'; document.body.append(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); }
  } catch (e) { /* el usuario canceló el menú de compartir */ }
  btn.disabled = false; btn.textContent = txt;
});
$('#cfg-back').addEventListener('click', () => { location.hash = `#/${S.mode === 'grande' ? 'pedido-grande' : 'personalizar'}/${S.cfg?.p.tipo || ''}`; });

function addToCart() {
  const c = S.cfg, t = tallasOf(c), q = qtyOf(t); if (q < 1) return;
  const V = S.viewer; V.select(null);
  const item = { uid: uid(), id: c.id, nombre: c.p.nombre, tipo: c.p.tipo, estilo: c.estilo, color: c.color.n, tallas: t, qty: q, unit: unitPrice(c), grande: S.mode === 'grande',
    thumbF: V.snapshot('front', 520), thumbB: V.snapshot('back', 520),
    disenos: c.designs.map((d) => ({ nombre: d.nombre, tipo: d.tipo, libId: d.libId || null, side: d.side, x: +d.x.toFixed(3), y: +d.y.toFixed(3), w: +d.w.toFixed(3), rot: Math.round(d.rot), ink: d.ink || null, blob: d.blob || null, ext: d.ext || null, mime: d.mime || null })) };
  S.cart.push(item); c.added = true; updateCartBadge(); renderPanel(); V.refresh();
}

/* ============ carrito ============ */
function updateCartBadge() { const n = S.cart.reduce((a, i) => a + i.qty, 0); $('#cartcount').textContent = n; $('#cartbtn').hidden = !S.cart.length; }
const itemTotal = (i) => lineTotal(i.unit, i.qty);
const cartTotal = () => S.cart.reduce((a, i) => a + itemTotal(i), 0);
function renderCart() {
  const list = $('#cart-list'), sum = $('#cart-sum');
  if (!S.cart.length) { list.innerHTML = `<div class="empty"><div class="mascot-s">${logoSVG()}</div><h3>Tu carrito está vacío</h3><p class="note">Diseña algo increíble y aparecerá aquí.</p><a class="btn primary" href="#/personalizar">Personalizar mi prenda</a></div>`; sum.hidden = true; return; }
  sum.hidden = false;
  list.innerHTML = S.cart.map((i) => {
    const single = Object.keys(i.tallas).length === 1;
    const tl = Object.entries(i.tallas).map(([k, v]) => `${k}×${v}`).join('  ');
    return `<article class="cart-item" data-uid="${i.uid}"><img alt="${esc(i.nombre)}" src="${i.thumbF}"><div><h3>${esc(i.nombre)}${i.estilo ? ' · ' + esc(i.estilo) : ''}</h3><p>${esc(i.color)} · ${i.disenos.length} diseño(s)${i.tipo === 'prenda' ? ' · ' + esc(tl) : ''}</p>
      ${single ? `<div class="qty" style="margin-top:8px"><button type="button" data-c="dec" aria-label="Menos">−</button><input readonly value="${i.qty}" aria-label="Cantidad"><button type="button" data-c="inc" aria-label="Más">+</button></div>` : `<p>${i.qty} unidades</p>`}</div>
      <div><div class="px">${bs(itemTotal(i))}</div><button type="button" class="link x" data-c="del">Quitar</button></div></article>`;
  }).join('');
  sum.innerHTML = `<div class="tt"><span>Total</span><b>${bs(cartTotal())}</b></div><div class="cta"><a class="btn primary big" href="#/pago">Ir a pagar</a><a class="btn ghost big" href="#/personalizar">Añadir otra prenda</a></div>`;
}
$('#cart-list').addEventListener('click', (e) => {
  const b = e.target.closest('[data-c]'); if (!b) return;
  const it = S.cart.find((i) => i.uid === b.closest('.cart-item').dataset.uid); if (!it) return;
  if (b.dataset.c === 'del') S.cart = S.cart.filter((i) => i !== it);
  else { const k = Object.keys(it.tallas)[0]; it.tallas[k] = Math.max(1, Math.min(999, it.tallas[k] + (b.dataset.c === 'inc' ? 1 : -1))); it.qty = it.tallas[k]; }
  updateCartBadge(); renderCart();
});

/* ============ pago ============ */
function renderPay() {
  $('#pay-total').textContent = bs(cartTotal());
  const P = CFG.pago, qr = $('#pay-qr'); qr.hidden = false;
  qr.onerror = () => { qr.hidden = true; qr.parentElement.querySelector('p').textContent = 'Pídenos el QR por WhatsApp o usa la cuenta.'; };
  qr.src = P.qr;
  const row = (k, v, copy) => `<div><dt>${k}</dt><dd>${esc(v)}${copy ? `<button type="button" class="btn ghost sm" data-copy="${esc(v)}">Copiar</button>` : ''}</dd></div>`;
  $('#pay-bank').innerHTML = row('Banco', P.banco) + row('Titular', P.titular) + row(P.tipo || 'Cuenta', P.cuenta, true) + row('Monto', bs(cartTotal()));
  $('#pay-err').hidden = true; $('#pay-btn').disabled = false; $('#pay-btn').textContent = 'Enviar pedido y comprobante';
}
$('#pay-bank').addEventListener('click', async (e) => { const b = e.target.closest('[data-copy]'); if (!b) return; try { await navigator.clipboard.writeText(b.dataset.copy); toast('Copiado ✓'); } catch { toast('Copia el número manualmente'); } });

const pdfOk = async (f) => f.size <= 5 * 1024 * 1024 && new TextDecoder().decode(new Uint8Array(await f.slice(0, 5).arrayBuffer())).startsWith('%PDF');
let pending = null; // pedido ya registrado cuya subida de archivos quedó incompleta (para reintentar sin duplicar)
$('#pay-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.currentTarget, err = $('#pay-err'), btn = $('#pay-btn'), fd = new FormData(f);
  const fail = (m) => { err.textContent = m; err.hidden = false; err.scrollIntoView({ block: 'center', behavior: 'smooth' }); };
  err.hidden = true;
  const nombre = (fd.get('nombre') || '').toString().trim(), tel = (fd.get('telefono') || '').toString().replace(/[^\d+]/g, ''), notas = (fd.get('notas') || '').toString().trim();
  if (fd.get('web')) { finish({ code: 'LOVA-' + uid().slice(0, 6).toUpperCase(), total: cartTotal(), offline: false }); return; } // trampa para robots
  if (nombre.length < 3) return fail('Escribe tu nombre completo.');
  if (tel.replace(/\D/g, '').length < 7) return fail('Escribe un celular válido.');
  if (!sb) { finish({ code: 'LOVA-' + uid().slice(0, 6).toUpperCase(), total: cartTotal(), offline: true, nombre, tel, notas }); return; }
  const file = fd.get('comprobante');
  if (!pending && (!file || !file.size)) return fail('Sube la foto o captura de tu comprobante.');
  btn.disabled = true; btn.textContent = 'Enviando… no cierres la página';
  try {
    if (!pending) {
      // 1) preparar archivos (todo se re-codifica en el navegador) y sus rutas
      const id = uid(), code = 'LOVA-' + id.slice(0, 6).toUpperCase(), uploads = [];
      let comp;
      if (/^image\//.test(file.type)) { const r = await rasterize(file, 1600, true); comp = `${id}/comprobante.jpg`; uploads.push({ path: comp, blob: r.blob, mime: 'image/jpeg' }); }
      else if (file.type === 'application/pdf' && await pdfOk(file)) { comp = `${id}/comprobante.pdf`; uploads.push({ path: comp, blob: file, mime: 'application/pdf' }); }
      else throw new Error('El comprobante debe ser una imagen o un PDF de hasta 5 MB.');
      const items = [];
      S.cart.forEach((it, i) => {
        const base = `${id}/item${i + 1}`;
        const vF = `${base}-frente.jpg`, vB = `${base}-espalda.jpg`;
        uploads.push({ path: vF, blob: dataUrlToBlob(it.thumbF), mime: 'image/jpeg' }, { path: vB, blob: dataUrlToBlob(it.thumbB), mime: 'image/jpeg' });
        const disenos = it.disenos.map((d, j) => {
          let archivo = null;
          if (d.blob) { archivo = `${base}-diseno${j + 1}.${d.ext}`; uploads.push({ path: archivo, blob: d.blob, mime: d.mime }); }
          return { nombre: d.nombre, tipo: d.tipo, lib: d.libId, lado: d.side, x: d.x, y: d.y, ancho: d.w, giro: d.rot, tinta: d.ink, archivo };
        });
        items.push({ producto: it.nombre, estilo: it.estilo, color: it.color, tallas: it.tallas, cantidad: it.qty, precio_unidad: it.unit, subtotal: itemTotal(it), grande: it.grande, vista_frente: vF, vista_espalda: vB, disenos });
      });
      const total = cartTotal();
      // 2) registrar el pedido (el servidor limita cuántos se pueden hacer por hora)
      const { error } = await sb.from('pedidos').insert({ id, codigo: code, nombre, telefono: tel, notas, items, total, comprobante_path: comp, archivos: uploads.map((u) => u.path), grande: S.cart.some((i) => i.grande) });
      if (error) throw error;
      pending = { id, code, total, uploads };
    }
    // 3) subir los archivos (solo se permite a pedidos recién creados)
    const bucket = sb.storage.from('pedidos');
    for (const u of pending.uploads.filter((x) => !x.done)) {
      const { error } = await bucket.upload(u.path, u.blob, { contentType: u.mime, upsert: false, cacheControl: '3600' });
      if (error && !/exists|duplicate/i.test(error.message || '')) throw error;
      u.done = true;
    }
    const { code, total } = pending; pending = null; f.reset();
    finish({ code, total, offline: false });
  } catch (ex) {
    btn.disabled = false; btn.textContent = 'Reintentar envío';
    const m = ex && ex.message ? ex.message : '';
    fail(m && !/fetch|network|load failed/i.test(m) && !/row-level|policy|violates/i.test(m) ? m : 'No pudimos enviar tu pedido. Revisa tu internet e inténtalo otra vez, o escríbenos por WhatsApp.');
  }
});
function finish({ code, total, offline, nombre, tel, notas }) {
  const lines = S.cart.map((i) => `• ${i.qty} × ${i.nombre}${i.estilo ? ' ' + i.estilo : ''} ${i.color} (${Object.entries(i.tallas).map(([k, v]) => k + '×' + v).join(' ')}) – ${bs(itemTotal(i))}`);
  const msg = offline
    ? `Hola LÖVA, quiero hacer este pedido:\n${lines.join('\n')}\nTotal: ${bs(total)}\nNombre: ${nombre}\nCelular: ${tel}${notas ? '\nNotas: ' + notas : ''}\nAdjunto mi comprobante de pago.`
    : `Hola LÖVA, soy del pedido ${code} por ${bs(total)}. Ya subí mi comprobante; te lo envío también por aquí.`;
  S.last = { code, total };
  $('#done-code').textContent = code;
  $('#done-text').textContent = offline ? 'Envíanos tu pedido y el comprobante por WhatsApp para confirmarlo.' : 'Recibimos tu pedido y tu comprobante. Te confirmamos por WhatsApp apenas lo revisemos. Guarda tu código.';
  $('#done-wa').href = waUrl(msg);
  $('#done-mascot').innerHTML = logoSVG();
  S.cart = []; updateCartBadge();
  location.hash = '#/gracias';
}

/* ============ arranque ============ */
$('#brand').innerHTML = logoSVG(); $('#foot-logo').innerHTML = logoSVG();
$('#hero-art').innerHTML = heroArt();
$$('[data-wa]').forEach((a) => (a.href = waUrl(a.dataset.wa)));
$('#wa-float').href = waUrl('Hola LÖVA, quisiera hacer una consulta.');
window.addEventListener('beforeunload', (e) => { if (S.cart.length) { e.preventDefault(); e.returnValue = ''; } });
window.addEventListener('hashchange', route);
renderHome().finally(() => {});
loadGaleria();
loadColores();
route();
