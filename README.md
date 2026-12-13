# LÖVA · página web de pedidos (Etapa 1)

Tienda 3D para personalizar prendas y souvenirs, con carrito, pago por QR/transferencia, envío de comprobante
y panel de administrador con avisos de pedidos nuevos.

**Pila:** sitio estático (sin compilar) + Supabase (base de datos, archivos privados, cuentas) + Vercel (publicación).
Todo gratis para empezar. Las librerías (three.js, supabase-js) y las fuentes están **dentro** de la carpeta `vendor/` y `fonts/`:
la página no carga nada de terceros.

## Archivos

| Archivo | Para qué sirve |
|---|---|
| `config.js` | **Lo único que editas**: WhatsApp, banco, QR, colores en stock, precios, descuentos, noticias |
| `index.html`, `styles.css`, `app.js` | La tienda |
| `viewer.js` | El mockup 3D |
| `art.js` | Logo, mascota (Lova la llama), dibujos de productos y galería de diseños |
| `admin.html`, `admin.js`, `admin.css` | Panel de administrador (pedidos, estados, noticias) |
| `supabase/etapa1.sql` | Crea tablas, permisos y archivos privados |
| `supabase/functions/avisar-pedido` | (Opcional) aviso por Telegram al celular |
| `vercel.json` | Cabeceras de seguridad (CSP, HSTS, etc.) |
| `img/productos/` | Aquí van las fotos reales: `polera.jpg`, `polo.jpg`, `sudadera.jpg`, `canguro.jpg`, `llavero.jpg`, `vaso.jpg`, `taza.jpg`, `gorra.jpg` (cuadradas) |
| `img/qr-pago.png` | Tu QR de pago |

## Puesta en marcha

1. **Edita `config.js`**: número de WhatsApp (`591XXXXXXXX`), datos del banco, precios y colores en stock.
2. **Supabase** (supabase.com): crea un proyecto nuevo.
   1. SQL Editor → New query → pega todo `supabase/etapa1.sql` → Run (si avisa de RLS: "Run and enable RLS").
   2. Authentication → Users → **Add user** → crea tu correo y contraseña (larga). Marca "Auto Confirm".
   3. Authentication → Sign In / Providers → **desactiva "Allow new users to sign up"**.
   4. SQL Editor → ejecuta (con tu correo):
      `insert into public.admins (user_id) select id from auth.users where email = 'tu-correo@gmail.com';`
   5. Project Settings → API → copia **Project URL** y la clave **anon / publishable** a `supabaseUrl` y `supabaseKey` de `config.js`.
      (**Nunca** pegues la clave `service_role`.)
3. **GitHub**: repositorio **privado** nuevo (`lova-web`) → Add file → Upload files → sube todo el contenido de esta carpeta.
4. **Vercel**: Add New → Project → importa el repositorio → Deploy (sin cambiar nada). Te da una dirección `.vercel.app`.
5. Abre `tu-direccion.vercel.app/admin.html`, entra con tu correo y pulsa **Activar avisos** para recibir notificaciones.
6. Haz un pedido de prueba con tu celular y revisa que llegue al panel.

## Seguridad: qué está protegido

- Los archivos de los clientes (diseños, fotos con caras, comprobantes) están en un espacio **privado**: nadie puede listarlos ni descargarlos sin ser administrador. Tú los ves con enlaces que caducan a los 10 minutos.
- Un visitante solo puede **crear** un pedido; no puede leer, cambiar ni borrar ninguno (permisos RLS en la base de datos).
- Solo se pueden subir archivos a un pedido recién creado (20 min), máximo 5 MB, solo JPG/PNG/WEBP/PDF.
- Límite de 8 pedidos por hora por conexión + campo trampa para robots.
- Toda imagen se **vuelve a dibujar en el navegador** antes de subirse: se borran metadatos (GPS, cámara) y se descarta código escondido. No se aceptan SVG.
- Todo texto del cliente se muestra escapado (no se puede inyectar código).
- Cabeceras estrictas en Vercel: CSP (solo código propio), HSTS, sin iframes, sin cámara/micrófono/ubicación.
- Panel de administrador: la sesión se cierra al cerrar la pestaña y la cuenta debe estar en la tabla `admins`.
- Botón **"Borrar sus archivos"** en pedidos entregados/cancelados, para no guardar fotos de clientes más de lo necesario.

### Qué depende de ti
- Contraseña larga y única para Supabase, GitHub, Vercel y tu cuenta de administrador; activa la **verificación en dos pasos** en los tres.
- **Verifica siempre que el monto del banco coincida con el total del pedido** antes de pasarlo a "Pago verificado" (el precio lo calcula el navegador; el comprobante es tu control).
- Borra los archivos de pedidos ya entregados.
- Ninguna página es "inhackeable": esto reduce los riesgos reales al mínimo razonable, pero hay que mantener las claves y cuentas cuidadas.

## Aviso al celular por Telegram (opcional)
1. En Telegram habla con **@BotFather** → `/newbot` → copia el *token*. Escríbele "hola" a tu bot y obtén tu *chat id* (con @userinfobot).
2. Supabase → Edge Functions → crea `avisar-pedido` y pega `supabase/functions/avisar-pedido/index.ts`.
3. En Secrets agrega `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `WEBHOOK_SECRET` (una frase larga inventada por ti).
4. Database → Webhooks → Create: tabla `pedidos`, evento INSERT, tipo Edge Function `avisar-pedido`, cabecera `x-webhook-secret` con el mismo valor.

## Próximas etapas sugeridas
Rebranding (logo definitivo y mascota por temporada con video), galería de diseños por temporada editable desde el panel, seguimiento de pedido para el cliente, y modelos 3D reales de tus prendas.
