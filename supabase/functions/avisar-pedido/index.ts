// OPCIONAL · Aviso al celular por Telegram cuando entra un pedido (aunque el panel esté cerrado).
// Se conecta con un "Database Webhook" de Supabase sobre la tabla pedidos (evento INSERT).
// Secretos necesarios: TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID, WEBHOOK_SECRET
Deno.serve(async (req) => {
  if (req.headers.get('x-webhook-secret') !== Deno.env.get('WEBHOOK_SECRET')) return new Response('no', { status: 401 });
  const { record: r } = await req.json();
  const items = (r.items ?? []).map((i: any) => `• ${i.cantidad} × ${i.producto}${i.estilo ? ' ' + i.estilo : ''} ${i.color}`).join('\n');
  const texto = `🛍 Pedido nuevo ${r.codigo}\n${r.nombre} · ${r.telefono}\nTotal: Bs ${r.total}\n${items}\n\nRevísalo en el panel de LÖVA.`;
  const res = await fetch(`https://api.telegram.org/bot${Deno.env.get('TELEGRAM_BOT_TOKEN')}/sendMessage`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ chat_id: Deno.env.get('TELEGRAM_CHAT_ID'), text: texto }),
  });
  return new Response(res.ok ? 'ok' : 'error', { status: res.ok ? 200 : 502 });
});
