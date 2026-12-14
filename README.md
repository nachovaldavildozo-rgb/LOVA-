# LÖVA · página web de pedidos

Tienda 3D para personalizar prendas y souvenirs, con carrito, pago por QR/transferencia, envío de comprobante
y panel de administrador con avisos de pedidos nuevos.

**Pila:** sitio estático (sin compilar) + Supabase (base de datos, archivos privados, cuentas) + Vercel (publicación).
Todo gratis para empezar. Las librerías (three.js, supabase-js) y las fuentes están **dentro** de la carpeta `vendor/` y `fonts/`:
la página no carga nada de terceros.

## Archivos

| Archivo | Para qué sirve |
|---|---|
| `config.js` | **Lo único que editas**: WhatsApp, banco, QR, colores en stock, precios, descuentos, temporada, noticias |
| `index.html`, `styles.css`, `app.js` | La tienda |
| `viewer.js` | El mockup 3D |
| `art.js` | Logo "Löva", carrito de la portada, dibujos de productos y galería de diseños |
| `admin.html`, `admin.js`, `admin.css` | Panel de administrador (pedidos, estados, noticias) |
| `supabase/etapa1.sql` | Crea tablas, permisos y archivos privados |
| `supabase/functions/avisar-pedido` | (Opcional) aviso por Telegram al celular |
| `vercel.json` | Cabeceras de seguridad (CSP, HSTS, etc.) |
| `img/productos/` | Aquí van las fotos reales: `polera.jpg`, `polo.jpg`, `sudadera.jpg`, `canguro.jpg`, `llavero.jpg`, `vaso.jpg`, `taza.jpg`, `gorra.jpg` (cuadradas) |
| `img/qr-pago.png` | Tu QR de pago |

## Cómo actualizar tu sitio (ya publicado)

Esta versión es **la misma página** que ya tienes en GitHub, Vercel y Supabase, solo con la identidad nueva. No hay nada que crear de nuevo: ni Supabase, ni el SQL, ni el usuario administrador, ni el proyecto de Vercel.

1. **Guarda tus datos de `config.js`.** Ahí están tu WhatsApp, `supabaseUrl`, `supabaseKey`, los datos del banco y tus precios. El `config.js` de esta carpeta trae los valores de ejemplo, así que **no lo subas tal cual**: abre el tuyo (el de GitHub) y copia solo estos cambios nuevos:
   - `colores`: los colores de prendas en stock (hueso, marino, azul acero, etc.).
   - `temporada`: ahora es `{ nombre, tema, frase }` (ya no hay `mascota`).
   - `noticias`: el texto de la noticia de temporada.
2. **Sube los archivos cambiados** a tu repositorio de GitHub (Add file → Upload files, en la raíz, y confirma que reemplaza los existentes):
   `index.html`, `styles.css`, `app.js`, `art.js`, `viewer.js`, `admin.css`, `favicon.svg`, y la carpeta `fonts/` (archivos nuevos `bodoni-moda-latin-500-normal.woff2` y `bodoni-moda-latin-500-italic.woff2`).
3. **Borra de `fonts/`** los dos archivos `unbounded-latin-*.woff2`, que ya no se usan.
4. **No toques** `admin.html`, `admin.js`, `supabase/`, `vercel.json`, `vendor/` ni `img/`: siguen igual.
5. Vercel vuelve a publicar solo en un minuto. Abre tu dirección con recarga fuerte (Ctrl + Shift + R, o borrar la caché en el celular) y haz un pedido de prueba.

Para ver la página en tu computador antes de subirla, no abras `index.html` con doble clic (el navegador bloquea los scripts): dentro de la carpeta ejecuta `python -m http.server` y abre `http://localhost:8000`.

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
Galería de diseños por temporada editable desde el panel, seguimiento de pedido para el cliente y modelos 3D reales de tus prendas.

## Identidad visual
- Logo: la palabra "Löva" en Allura, como trazados SVG en `art.js` (no depende de fuentes). Colores: azul acero `#3E5C8A`, hueso `#F4F1EA`, marino `#0E1F4D`.
- Tipografías: Bodoni Moda (títulos) y Manrope (texto), ambas locales en `fonts/`.
- La temporada se cambia en `config.js` → `temporada`.
