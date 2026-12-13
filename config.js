// ============================================================
//  LÖVA · configuración (aquí cambias todo sin tocar el código)
//  Nada de lo que hay aquí es secreto: es información pública.
//  NUNCA pegues aquí la clave "service_role" de Supabase.
// ============================================================
window.LOVA = {
  marca: 'LÖVA',
  // WhatsApp: código de país + número, sin + ni espacios (Bolivia = 591)
  whatsapp: '59100000000',          // ← CAMBIAR por el número real de LÖVA

  // Supabase (clave pública "anon" / "publishable"). Si lo dejas vacío,
  // la página funciona igual y manda los pedidos solo por WhatsApp.
  supabaseUrl: '',                  // ← https://xxxx.supabase.co
  supabaseKey: '',                  // ← clave anon pública

  // Datos de pago que ve el cliente
  pago: {
    banco: 'Banco Unión',           // ← CAMBIAR
    titular: 'Nombre del titular',  // ← CAMBIAR
    cuenta: '000-0000000',          // ← CAMBIAR
    tipo: 'Caja de ahorros',
    qr: 'img/qr-pago.png'           // ← sube tu QR aquí (img/qr-pago.png)
  },

  // Colores que tienen en stock (nombre + hex). Quita o agrega líneas.
  colores: [
    { n: 'Blanco',   h: '#F4F1EA' },
    { n: 'Negro',    h: '#16161A' },
    { n: 'Gris',     h: '#8D8F94' },
    { n: 'Beige',    h: '#D9C8A9' },
    { n: 'Rojo',     h: '#B3262E' },
    { n: 'Azul',     h: '#25408F' },
    { n: 'Verde',    h: '#2F5D45' },
    { n: 'Naranja',  h: '#E8651F' }
  ],

  tallas: ['S', 'M', 'L', 'XL'],

  // Precios en Bs. (EJEMPLOS: ajústalos a los tuyos)
  //  base = precio de la prenda con 1 diseño al frente
  //  extra = cada diseño adicional (espalda, otro lugar, etc.)
  productos: {
    polera:    { nombre: 'Polera',            tipo: 'prenda',   base: 120, extra: 15, estilos: ['Básico', 'Oversize', 'Crop top'] },
    polo:      { nombre: 'Polera con cuello', tipo: 'prenda',   base: 150, extra: 15 },
    sudadera:  { nombre: 'Sudadera',          tipo: 'prenda',   base: 220, extra: 20 },
    canguro:   { nombre: 'Canguro',           tipo: 'prenda',   base: 250, extra: 20 },
    llavero:   { nombre: 'Llavero',           tipo: 'souvenir', base: 25,  extra: 5 },
    vaso:      { nombre: 'Vaso',              tipo: 'souvenir', base: 60,  extra: 10 },
    taza:      { nombre: 'Taza',              tipo: 'souvenir', base: 50,  extra: 10 },
    gorra:     { nombre: 'Gorra',             tipo: 'souvenir', base: 80,  extra: 10 }
  },
  // Recargo por estilo (Bs.)
  recargoEstilo: { 'Básico': 0, 'Oversize': 10, 'Crop top': 0 },

  // Descuento por cantidad (pedido grande): desde X unidades, Y %
  descuentos: [ { desde: 10, pct: 5 }, { desde: 20, pct: 10 }, { desde: 50, pct: 15 } ],

  // Temporada actual (sale en la portada)
  temporada: {
    nombre: 'Temporada 01',
    mascota: 'Lova, la llama',
    frase: 'Hecha en Sucre, diseñada por ti.'
  },

  // Noticias y novedades de la portada (luego se editan desde el panel de administrador)
  noticias: [
    { tag: 'Nuevo',     titulo: 'Personaliza tu prenda en 3D', texto: 'Elige estilo, color y diseño, y míralo girar antes de pedir.' },
    { tag: 'Temporada', titulo: 'Llega la Temporada 01',       texto: 'Conoce a Lova, nuestra mascota, y los primeros diseños de la colección.' },
    { tag: 'Pedidos',   titulo: 'Pedidos grandes con descuento', texto: 'Cursos, equipos y empresas: más prendas, mejor precio.' }
  ]
};
