// Panel de administración de LÖVA. Solo funciona con una cuenta que esté en la tabla "admins".
import { logoSVG, DESIGNS, svgToUrl } from './art.js';

const CFG = window.LOVA;
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const bs = (n) => 'Bs ' + Math.round(n).toLocaleString('es-BO');
const ESTADOS = ['nuevo', 'verificado', 'produccion', 'listo', 'entregado', 'cancelado'];
const NOMBRE = { nuevo: 'Nuevo', verificado: 'Pago verificado', produccion: 'En producción', listo: 'Listo', entregado: 'Entregado', cancelado: 'Cancelado' };

$('#brand').innerHTML = logoSVG();
let toastT; const toast = (m) => { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (t.hidden = true), 3500); };
const fatal = (m) => { const f = $('#fatal'); f.textContent = m; f.hidden = false; };

if (!CFG.supabaseUrl || !CFG.supabaseKey || !window.supabase) { $('#login').hidden = true; fatal('Falta configurar Supabase en config.js (supabaseUrl y supabaseKey).'); throw new Error('sin supabase'); }

// La sesión vive solo en esta pestaña: al cerrarla, se sale.
const store = { getItem: (k) => sessionStorage.getItem(k), setItem: (k, v) => sessionStorage.setItem(k, v), removeItem: (k) => sessionStorage.removeItem(k) };
const sb = window.supabase.createClient(String(CFG.supabaseUrl).trim().replace(/^(https?:\/\/[^/]+).*$/, '$1'), CFG.supabaseKey, { auth: { persistSession: true, storage: store, autoRefreshToken: true } });

let filtro = 'todos', pedidos = [], canal = null, nuevos = 0;
const baseTitle = document.title;

/* ---------- acceso ---------- */
async function arrancar() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return mostrarLogin();
  const { data: ok, error } = await sb.rpc('es_admin');
  if (error || !ok) { await sb.auth.signOut(); mostrarLogin('Esa cuenta no tiene permiso de administrador.'); return; }
  $('#login').hidden = true; $('#app').hidden = false; $('#adm-actions').hidden = false;
  await cargarPedidos(); await cargarNoticias(); await cargarGaleria(); await cargarColores(); suscribir();
}
function mostrarLogin(msg) { $('#app').hidden = true; $('#adm-actions').hidden = true; $('#login').hidden = false; const e = $('#login-err'); e.hidden = !msg; if (msg) e.textContent = msg; }
$('#login-form').addEventListener('submit', async (e) => {
  e.preventDefault(); const fd = new FormData(e.currentTarget), err = $('#login-err'); err.hidden = true;
  const { error } = await sb.auth.signInWithPassword({ email: fd.get('email'), password: fd.get('password') });
  if (error) {
    const m = (error.message || '').toLowerCase();
    err.textContent = m.includes('invalid login') ? 'Correo o contraseña incorrectos.'
      : m.includes('not confirmed') ? 'Tu correo aún no está confirmado. En Supabase → Authentication → Users, confirma al usuario (o créalo de nuevo con "Auto Confirm").'
      : (m.includes('api key') || error.status === 401 || error.status === 403) ? 'La clave de Supabase en config.js no es válida. Copia de nuevo la clave anon / publishable.'
      : m.includes('invalid path') ? 'La supabaseUrl de config.js está mal: debe ser solo https://TU-PROYECTO.supabase.co, sin nada después.'
      : (m.includes('fetch') || m.includes('network')) ? 'No hay conexión con Supabase. Revisa tu internet y la supabaseUrl de config.js.'
      : 'No se pudo entrar: ' + (error.message || 'error desconocido');
    err.hidden = false; return;
  }
  e.currentTarget.reset(); arrancar();
});
$('#btn-out').addEventListener('click', async () => { if (canal) sb.removeChannel(canal); await sb.auth.signOut(); location.reload(); });

/* ---------- avisos ---------- */
function pitar() { try { const a = new (window.AudioContext || window.webkitAudioContext)(), o = a.createOscillator(), g = a.createGain(); o.connect(g); g.connect(a.destination); o.type = 'sine'; o.frequency.value = 880; g.gain.setValueAtTime(0.0001, a.currentTime); g.gain.exponentialRampToValueAtTime(0.3, a.currentTime + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + 0.6); o.start(); o.stop(a.currentTime + 0.65); } catch { /* sin audio */ } }
$('#btn-notif').addEventListener('click', async () => { if (!('Notification' in window)) return toast('Este navegador no soporta avisos.'); const p = await Notification.requestPermission(); toast(p === 'granted' ? 'Avisos activados ✓ (deja esta pestaña abierta)' : 'Avisos bloqueados en el navegador.'); pitar(); });
function suscribir() {
  if (canal) sb.removeChannel(canal);
  canal = sb.channel('pedidos-nuevos').on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'pedidos' }, (p) => {
    nuevos++; document.title = `(${nuevos}) Pedido nuevo · LÖVA`; pitar();
    const r = p.new || {}; toast(`🛍 Pedido nuevo ${r.codigo || ''} · ${r.nombre || ''}`);
    if ('Notification' in window && Notification.permission === 'granted') { try { new Notification('Pedido nuevo en LÖVA', { body: `${r.codigo} · ${r.nombre} · ${bs(r.total)}` }); } catch { /* ignorar */ } }
    setTimeout(cargarPedidos, 2500); // damos tiempo a que terminen de subirse las imágenes
  }).subscribe();
}
window.addEventListener('focus', () => { nuevos = 0; document.title = baseTitle; });

/* ---------- pedidos ---------- */
async function cargarPedidos() {
  const { data, error } = await sb.from('pedidos').select('*').order('created_at', { ascending: false }).limit(200);
  if (error) return fatal('No se pudieron cargar los pedidos: ' + error.message);
  pedidos = data; pintarFiltros(); await pintarPedidos();
}
function pintarFiltros() {
  const cnt = (e) => pedidos.filter((p) => p.estado === e).length;
  $('#filters').innerHTML = ['todos', ...ESTADOS].map((e) => `<button type="button" class="${filtro === e ? 'on' : ''}" data-f="${e}">${e === 'todos' ? 'Todos' : NOMBRE[e]} (${e === 'todos' ? pedidos.length : cnt(e)})</button>`).join('');
  const n = cnt('nuevo'); $('#b-new').hidden = !n; $('#b-new').textContent = n;
}
$('#filters').addEventListener('click', (e) => { const b = e.target.closest('[data-f]'); if (b) { filtro = b.dataset.f; pintarFiltros(); pintarPedidos(); } });
const fecha = (s) => new Date(s).toLocaleString('es-BO', { dateStyle: 'medium', timeStyle: 'short' });
async function urls(paths) {
  if (!paths.length) return {};
  const { data } = await sb.storage.from('pedidos').createSignedUrls(paths, 600);
  const m = {}; (data || []).forEach((d) => { if (d.signedUrl) m[d.path] = d.signedUrl; }); return m;
}
async function pintarPedidos() {
  const lista = pedidos.filter((p) => filtro === 'todos' || p.estado === filtro);
  const box = $('#orders');
  if (!lista.length) { box.innerHTML = '<p class="note">No hay pedidos en esta vista.</p>'; return; }
  const paths = lista.flatMap((p) => [p.comprobante_path, ...(p.items || []).flatMap((i) => [i.vista_frente, i.vista_espalda, ...(i.disenos || []).map((d) => d.archivo)])]).filter(Boolean);
  const U = await urls(paths);
  const link = (path, label, img) => U[path] ? `<a href="${esc(U[path])}" target="_blank" rel="noopener noreferrer">${img ? `<img alt="${esc(label)}" src="${esc(U[path])}">` : ''}<div class="cap">${esc(label)}</div></a>` : `<div class="cap" style="padding:10px">${esc(label)}: sin archivo</div>`;
  box.innerHTML = lista.map((p) => {
    const tel = String(p.telefono).replace(/\D/g, ''), wa = `https://wa.me/${tel.length === 8 ? '591' + tel : tel}?text=${encodeURIComponent(`Hola ${p.nombre}, te escribimos de LÖVA por tu pedido ${p.codigo}.`)}`;
    const items = (p.items || []).map((i) => `<div class="o-item"><h4>${esc(i.cantidad)} × ${esc(i.producto)}${i.estilo ? ' · ' + esc(i.estilo) : ''} · ${esc(i.color)} · ${bs(i.subtotal)}</h4>
      <p>Tallas: ${esc(Object.entries(i.tallas || {}).map(([k, v]) => k + '×' + v).join('  '))} · ${esc((i.disenos || []).length)} diseño(s) ${i.grande ? '· PEDIDO GRANDE' : ''}</p>
      <p>${(i.disenos || []).map((d) => esc(`${d.nombre} (${d.lado === 'front' ? 'frente' : 'espalda'}${d.tinta ? ', ' + d.tinta : ''})`)).join(' · ')}</p>
      <div class="thumbs">${link(i.vista_frente, 'Frente', true)}${link(i.vista_espalda, 'Espalda', true)}${(i.disenos || []).filter((d) => d.archivo).map((d, k) => link(d.archivo, 'Archivo del cliente ' + (k + 1), true)).join('')}</div></div>`).join('');
    return `<article class="order ${esc(p.estado)}" data-id="${esc(p.id)}"><div class="o-head"><div><span class="o-code">${esc(p.codigo)}</span> <span class="st ${esc(p.estado)}">${esc(NOMBRE[p.estado] || p.estado)}</span>
      <p class="o-meta">${esc(p.nombre)} · ${esc(p.telefono)} · ${esc(fecha(p.created_at))}</p></div><div class="o-total">${bs(p.total)}</div></div>
      ${p.notas ? `<p class="o-meta">📝 ${esc(p.notas)}</p>` : ''}
      ${items}
      <div class="thumbs">${link(p.comprobante_path, 'Comprobante de pago', /\.(jpg|png)$/.test(p.comprobante_path))}</div>
      <div class="o-actions"><label style="margin:0">Estado <select data-act="estado">${ESTADOS.map((e) => `<option value="${e}" ${e === p.estado ? 'selected' : ''}>${NOMBRE[e]}</option>`).join('')}</select></label>
      <a class="btn ghost" href="${esc(wa)}" target="_blank" rel="noopener noreferrer">WhatsApp al cliente</a>
      ${['entregado', 'cancelado'].includes(p.estado) ? '<button class="btn ghost" type="button" data-act="borrar-archivos">Borrar sus archivos</button>' : ''}
      <button class="btn ghost danger" type="button" data-act="eliminar">Eliminar pedido</button></div></article>`;
  }).join('');
}
$('#orders').addEventListener('change', async (e) => {
  const sel = e.target.closest('[data-act="estado"]'); if (!sel) return;
  const id = sel.closest('.order').dataset.id;
  const { error } = await sb.from('pedidos').update({ estado: sel.value }).eq('id', id);
  if (error) return toast('No se pudo cambiar: ' + error.message);
  toast('Estado actualizado ✓'); await cargarPedidos();
});
$('#orders').addEventListener('click', async (e) => {
  const del = e.target.closest('[data-act="eliminar"]');
  if (del) {
    const p = pedidos.find((x) => x.id === del.closest('.order').dataset.id); if (!p) return;
    if (!confirm(`¿Eliminar para siempre el pedido ${p.codigo} de ${p.nombre}? Se borran también sus imágenes y el comprobante. No se puede deshacer.`)) return;
    del.disabled = true;
    const { data: lst } = await sb.storage.from('pedidos').list(p.id, { limit: 200 });
    const rutas = (lst || []).map((f) => `${p.id}/${f.name}`);
    if (rutas.length) await sb.storage.from('pedidos').remove(rutas);
    const { error } = await sb.from('pedidos').delete().eq('id', p.id);
    if (error) { del.disabled = false; return toast('No se pudo eliminar: ' + error.message); }
    toast('Pedido eliminado ✓'); await cargarPedidos(); return;
  }
  const b = e.target.closest('[data-act="borrar-archivos"]'); if (!b) return;
  const p = pedidos.find((x) => x.id === b.closest('.order').dataset.id); if (!p) return;
  if (!confirm('¿Borrar para siempre las imágenes y el comprobante de este pedido? (Recomendado cuando ya se entregó, por la privacidad del cliente.)')) return;
  const { data: lst } = await sb.storage.from('pedidos').list(p.id, { limit: 200 });
  const rutas = (lst || []).map((f) => `${p.id}/${f.name}`);
  if (rutas.length) { const { error } = await sb.storage.from('pedidos').remove(rutas); if (error) return toast('No se pudo borrar: ' + error.message); }
  toast('Archivos borrados ✓'); await pintarPedidos();
});

/* ---------- noticias ---------- */
$('.adm-tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (!b) return; document.querySelectorAll('.adm-tabs button').forEach((x) => x.classList.toggle('on', x === b)); $('#tab-pedidos').hidden = b.dataset.tab !== 'pedidos'; $('#tab-noticias').hidden = b.dataset.tab !== 'noticias'; $('#tab-galeria').hidden = b.dataset.tab !== 'galeria'; $('#tab-colores').hidden = b.dataset.tab !== 'colores'; });
async function cargarNoticias() {
  const { data } = await sb.from('noticias').select('*').order('created_at', { ascending: false });
  $('#news-list').innerHTML = (data || []).map((n) => `<div class="news-row" data-id="${n.id}">${n.imagen ? `<img class="th" alt="" src="${esc(sb.storage.from('novedades').getPublicUrl(n.imagen).data.publicUrl)}">` : ''}<div><b>${esc(n.titulo)}</b><span class="note">${esc(n.tag)} · ${esc(n.texto)}</span></div><button class="btn ghost sm" type="button" data-del="${n.id}">Quitar</button></div>`).join('') || '<p class="note">Aún no publicaste novedades (se muestran las de config.js).</p>';
}
// La foto se vuelve a dibujar en el navegador (borra metadatos y código escondido) y se guarda como JPG de hasta 1200 px.
async function aJpg(file, max = 1200) {
  if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) throw new Error('Formato no permitido. Usa PNG, JPG o WEBP.');
  if (file.size > 12 * 1024 * 1024) throw new Error('La imagen pesa más de 12 MB.');
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('No se pudo leer la imagen.')); i.src = url; });
    let w = img.naturalWidth, h = img.naturalHeight; if (!w || !h) throw new Error('Imagen vacía.');
    const k = Math.min(1, max / Math.max(w, h)); w = Math.round(w * k); h = Math.round(h * k);
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d'); x.fillStyle = '#F4F1EA'; x.fillRect(0, 0, w, h); x.drawImage(img, 0, 0, w, h);
    let blob = null; for (const q of [0.88, 0.78, 0.66]) { blob = await new Promise((ok) => cv.toBlob(ok, 'image/jpeg', q)); if (blob && blob.size <= 1.9 * 1024 * 1024) break; }
    if (!blob || blob.size > 2 * 1024 * 1024) throw new Error('La imagen sigue pesando más de 2 MB.');
    return blob;
  } finally { URL.revokeObjectURL(url); }
}
$('#news-form').addEventListener('submit', async (e) => {
  e.preventDefault(); const form = e.currentTarget, fd = new FormData(form), btn = form.querySelector('button[type=submit]');
  const row = { tag: fd.get('tag'), titulo: fd.get('titulo'), texto: fd.get('texto') }, f = fd.get('foto'); let ruta = null;
  btn.disabled = true; btn.textContent = 'Publicando…';
  try {
    if (f && f.size) {
      const blob = await aJpg(f); ruta = crypto.randomUUID() + '.jpg';
      const up = await sb.storage.from('novedades').upload(ruta, blob, { contentType: 'image/jpeg', upsert: false });
      if (up.error) throw new Error(/bucket/i.test(up.error.message) ? 'Falta ejecutar supabase/etapa4-novedades.sql en Supabase (SQL Editor).' : up.error.message);
      row.imagen = ruta;
    }
    const { error } = await sb.from('noticias').insert(row);
    if (error) { if (ruta) await sb.storage.from('novedades').remove([ruta]); throw new Error(/imagen/i.test(error.message) ? 'Falta ejecutar supabase/etapa4-novedades.sql en Supabase (SQL Editor).' : error.message); }
    form.reset(); toast('Publicado ✓'); cargarNoticias();
  } catch (err) { toast('No se pudo publicar: ' + err.message); }
  btn.disabled = false; btn.textContent = 'Publicar';
});
$('#news-list').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-del]'); if (!b) return; if (!confirm('¿Quitar esta noticia de la portada?')) return;
  const { data: n } = await sb.from('noticias').select('imagen').eq('id', b.dataset.del).maybeSingle();
  const { error } = await sb.from('noticias').delete().eq('id', b.dataset.del); if (error) return toast('No se pudo quitar.');
  if (n && n.imagen) await sb.storage.from('novedades').remove([n.imagen]);
  cargarNoticias();
});

/* ---------- galería de diseños ---------- */
let galRows = [];
const galUrl = (ruta) => sb.storage.from('galeria').getPublicUrl(ruta).data.publicUrl;
async function cargarGaleria() {
  const { data, error } = await sb.from('galeria').select('*').order('created_at', { ascending: false });
  if (error) { $('#gal-own').innerHTML = '<p class="note">Falta ejecutar <b>supabase/etapa2-galeria.sql</b> en Supabase (SQL Editor). Detalle: ' + esc(error.message) + '</p>'; $('#gal-built').innerHTML = ''; return; }
  galRows = data || [];
  const propios = galRows.filter((r) => r.ruta);
  $('#gal-own').innerHTML = propios.length ? propios.map((r) => `<div class="gal-it ${r.visible ? '' : 'off'}" data-id="${esc(r.id)}"><div class="pv"><img alt="" src="${esc(galUrl(r.ruta))}"></div><div class="nm">${esc(r.nombre)}${r.visible ? '' : ' · oculto'}</div>
    <div class="ac"><button class="btn ghost sm" type="button" data-g="toggle">${r.visible ? 'Ocultar' : 'Mostrar'}</button><button class="btn ghost sm" type="button" data-g="borrar">Borrar</button></div></div>`).join('') : '<p class="note">Aún no subiste diseños. Usa el formulario de arriba.</p>';
  const oculto = (id) => galRows.some((r) => r.integrado === id && !r.visible);
  $('#gal-built').innerHTML = DESIGNS.map((d) => `<div class="gal-it ${oculto(d.id) ? 'off' : ''}" data-int="${esc(d.id)}"><div class="pv"><img alt="" src="${svgToUrl(d.svg, '#FFFFFF')}"></div><div class="nm">${esc(d.nombre)}${oculto(d.id) ? ' · oculto' : ''}</div>
    <div class="ac"><button class="btn ghost sm" type="button" data-g="int">${oculto(d.id) ? 'Mostrar' : 'Ocultar'}</button></div></div>`).join('');
}
// Todo archivo se vuelve a dibujar en el navegador (borra metadatos y código escondido) y se guarda como PNG de hasta 1600 px.
async function aPng(file, max = 1600) {
  if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) throw new Error('Formato no permitido. Usa PNG, JPG o WEBP.');
  if (file.size > 12 * 1024 * 1024) throw new Error('La imagen pesa más de 12 MB.');
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('No se pudo leer la imagen.')); i.src = url; });
    let w = img.naturalWidth, h = img.naturalHeight; if (!w || !h) throw new Error('Imagen vacía.');
    const k = Math.min(1, max / Math.max(w, h)); w = Math.round(w * k); h = Math.round(h * k);
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; cv.getContext('2d').drawImage(img, 0, 0, w, h);
    let blob = await new Promise((ok) => cv.toBlob(ok, 'image/png'));
    if (blob && blob.size > 2 * 1024 * 1024) { // muy pesada: bajamos el tamaño hasta que entre en 2 MB
      for (const m of [1200, 900, 700]) { const k2 = m / Math.max(w, h); const c2 = document.createElement('canvas'); c2.width = Math.round(w * k2); c2.height = Math.round(h * k2); c2.getContext('2d').drawImage(cv, 0, 0, c2.width, c2.height); blob = await new Promise((ok) => c2.toBlob(ok, 'image/png')); if (blob.size <= 2 * 1024 * 1024) break; }
    }
    if (!blob || blob.size > 2 * 1024 * 1024) throw new Error('La imagen sigue pesando más de 2 MB. Usa una más simple.');
    return blob;
  } finally { URL.revokeObjectURL(url); }
}
$('#gal-form').addEventListener('submit', async (e) => {
  e.preventDefault(); const form = e.currentTarget, fd = new FormData(form), btn = form.querySelector('button[type=submit]');
  const f = fd.get('archivo'); if (!f || !f.size) return toast('Elige una imagen.');
  btn.disabled = true; btn.textContent = 'Subiendo…';
  try {
    const blob = await aPng(f), ruta = crypto.randomUUID() + '.png';
    const up = await sb.storage.from('galeria').upload(ruta, blob, { contentType: 'image/png', upsert: false });
    if (up.error) throw new Error(up.error.message);
    const ins = await sb.from('galeria').insert({ nombre: String(fd.get('nombre')).trim().slice(0, 40), ruta });
    if (ins.error) { await sb.storage.from('galeria').remove([ruta]); throw new Error(ins.error.message); }
    form.reset(); toast('Diseño subido ✓'); await cargarGaleria();
  } catch (err) { toast('No se pudo subir: ' + err.message); }
  btn.disabled = false; btn.textContent = 'Subir diseño';
});
$('#tab-galeria').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-g]'); if (!b) return;
  const it = b.closest('.gal-it');
  if (b.dataset.g === 'int') {
    const id = it.dataset.int, row = galRows.find((r) => r.integrado === id);
    const visible = row ? !row.visible : false;
    const { error } = row ? await sb.from('galeria').update({ visible }).eq('id', row.id) : await sb.from('galeria').insert({ nombre: DESIGNS.find((d) => d.id === id)?.nombre || id, integrado: id, visible });
    if (error) return toast('No se pudo cambiar: ' + error.message);
  } else {
    const row = galRows.find((r) => r.id === it.dataset.id); if (!row) return;
    if (b.dataset.g === 'toggle') {
      const { error } = await sb.from('galeria').update({ visible: !row.visible }).eq('id', row.id); if (error) return toast('No se pudo cambiar: ' + error.message);
    } else {
      if (!confirm(`¿Borrar "${row.nombre}" para siempre? Los pedidos ya hechos no se afectan.`)) return;
      const { error } = await sb.from('galeria').delete().eq('id', row.id); if (error) return toast('No se pudo borrar: ' + error.message);
      await sb.storage.from('galeria').remove([row.ruta]);
    }
  }
  toast('Listo ✓'); await cargarGaleria();
});

/* ---------- colores por producto ---------- */
const PRODS = { polera: 'Polera', polo: 'Polera con cuello', sudadera: 'Sudadera', canguro: 'Canguro', llavero: 'Llavero', vaso: 'Vaso', taza: 'Taza', gorra: 'Gorra' };
let colRows = [];
const sinNombre = (k) => String(k).replace(/[<>]/g, '');
function colUI() {
  const canguro = $('#col-prod').value === 'canguro';
  $('#col-h2-on-wrap').hidden = !canguro;
  $('#col-h2-wrap').hidden = !(canguro && $('#col-h2-on').checked);
}
async function cargarColores() {
  const { data, error } = await sb.from('colores').select('*').order('producto').order('orden').order('created_at');
  if (error) { $('#col-list').innerHTML = '<p class="note">Falta ejecutar <b>supabase/etapa3-colores.sql</b> en Supabase (SQL Editor). Detalle: ' + esc(error.message) + '</p>'; return; }
  colRows = data || [];
  $('#col-list').innerHTML = Object.entries(PRODS).map(([id, nombre]) => {
    const rows = colRows.filter((r) => r.producto === id);
    return `<h3 class="col-h">${esc(nombre)} <small class="note">${rows.length ? '' : '(usa los colores de config.js)'}</small></h3>` + rows.map((r) => `<div class="col-it ${r.visible ? '' : 'off'}" data-id="${esc(r.id)}">
      <span class="dot" style="background:${r.hex2 ? `linear-gradient(90deg,${esc(r.hex)} 50%,${esc(r.hex2)} 50%)` : esc(r.hex)}"></span>
      <span class="nm">${esc(r.nombre)}${r.brillo ? ' ✦' : ''}${r.visible ? '' : ' · oculto'}</span>
      <button class="btn ghost sm" type="button" data-c="toggle">${r.visible ? 'Ocultar' : 'Mostrar'}</button><button class="btn ghost sm" type="button" data-c="borrar">Borrar</button></div>`).join('');
  }).join('');
}
$('#col-prod').addEventListener('change', colUI); $('#col-h2-on').addEventListener('change', colUI); colUI();
$('#col-form').addEventListener('submit', async (e) => {
  e.preventDefault(); const f = e.currentTarget, fd = new FormData(f), producto = fd.get('producto');
  const conH2 = producto === 'canguro' && $('#col-h2-on').checked;
  const orden = colRows.filter((r) => r.producto === producto).length;
  const { error } = await sb.from('colores').insert({ producto, nombre: sinNombre(fd.get('nombre')).trim().slice(0, 40), hex: String(fd.get('hex')).toUpperCase(), hex2: conH2 ? String(fd.get('hex2')).toUpperCase() : null, brillo: fd.get('brillo') === 'on', orden });
  if (error) return toast('No se pudo añadir: ' + error.message);
  f.querySelector('[name=nombre]').value = ''; toast('Color añadido ✓'); await cargarColores();
});
$('#col-seed').addEventListener('click', async () => {
  const producto = $('#col-prod').value, C = window.LOVA || {};
  const base = (C.coloresPor && C.coloresPor[producto]) || C.colores || [];
  const ya = new Set(colRows.filter((r) => r.producto === producto).map((r) => r.nombre));
  const nuevos = base.filter((k) => !ya.has(k.n)).map((k, i) => ({ producto, nombre: k.n, hex: String(k.h).toUpperCase(), hex2: k.h2 ? String(k.h2).toUpperCase() : null, brillo: !!k.brillo, orden: ya.size + i }));
  if (!nuevos.length) return toast('Ya los tienes todos.');
  const { error } = await sb.from('colores').insert(nuevos);
  if (error) return toast('No se pudo cargar: ' + error.message);
  toast(nuevos.length + ' colores cargados ✓'); await cargarColores();
});
$('#col-list').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-c]'); if (!b) return; const row = colRows.find((r) => r.id === b.closest('.col-it').dataset.id); if (!row) return;
  if (b.dataset.c === 'toggle') { const { error } = await sb.from('colores').update({ visible: !row.visible }).eq('id', row.id); if (error) return toast('No se pudo cambiar: ' + error.message); }
  else { if (!confirm(`¿Borrar el color "${row.nombre}"?`)) return; const { error } = await sb.from('colores').delete().eq('id', row.id); if (error) return toast('No se pudo borrar: ' + error.message); }
  await cargarColores();
});

arrancar();
