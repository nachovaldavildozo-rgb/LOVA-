// Panel de administración de LÖVA. Solo funciona con una cuenta que esté en la tabla "admins".
import { logoSVG } from './art.js';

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
  await cargarPedidos(); await cargarNoticias(); suscribir();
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
      ${['entregado', 'cancelado'].includes(p.estado) ? '<button class="btn ghost" type="button" data-act="borrar-archivos">Borrar sus archivos</button>' : ''}</div></article>`;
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
  const b = e.target.closest('[data-act="borrar-archivos"]'); if (!b) return;
  const p = pedidos.find((x) => x.id === b.closest('.order').dataset.id); if (!p) return;
  if (!confirm('¿Borrar para siempre las imágenes y el comprobante de este pedido? (Recomendado cuando ya se entregó, por la privacidad del cliente.)')) return;
  const { data: lst } = await sb.storage.from('pedidos').list(p.id, { limit: 200 });
  const rutas = (lst || []).map((f) => `${p.id}/${f.name}`);
  if (rutas.length) { const { error } = await sb.storage.from('pedidos').remove(rutas); if (error) return toast('No se pudo borrar: ' + error.message); }
  toast('Archivos borrados ✓'); await pintarPedidos();
});

/* ---------- noticias ---------- */
$('.adm-tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (!b) return; document.querySelectorAll('.adm-tabs button').forEach((x) => x.classList.toggle('on', x === b)); $('#tab-pedidos').hidden = b.dataset.tab !== 'pedidos'; $('#tab-noticias').hidden = b.dataset.tab !== 'noticias'; });
async function cargarNoticias() {
  const { data } = await sb.from('noticias').select('*').order('created_at', { ascending: false });
  $('#news-list').innerHTML = (data || []).map((n) => `<div class="news-row" data-id="${n.id}"><div><b>${esc(n.titulo)}</b><span class="note">${esc(n.tag)} · ${esc(n.texto)}</span></div><button class="btn ghost sm" type="button" data-del="${n.id}">Quitar</button></div>`).join('') || '<p class="note">Aún no publicaste novedades (se muestran las de config.js).</p>';
}
$('#news-form').addEventListener('submit', async (e) => {
  e.preventDefault(); const fd = new FormData(e.currentTarget);
  const { error } = await sb.from('noticias').insert({ tag: fd.get('tag'), titulo: fd.get('titulo'), texto: fd.get('texto') });
  if (error) return toast('No se pudo publicar: ' + error.message);
  e.currentTarget.reset(); toast('Publicado ✓'); cargarNoticias();
});
$('#news-list').addEventListener('click', async (e) => { const b = e.target.closest('[data-del]'); if (!b) return; const { error } = await sb.from('noticias').delete().eq('id', b.dataset.del); if (error) return toast('No se pudo quitar.'); cargarNoticias(); });

arrancar();
