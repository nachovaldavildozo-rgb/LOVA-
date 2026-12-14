// ============================================================
//  LÖVA · configuración (aquí cambias todo sin tocar el código)
//  Nada de lo que hay aquí es secreto: es información pública.
//  NUNCA pegues aquí la clave "service_role" de Supabase.
// ============================================================
window.LOVA = {
  marca: 'LÖVA',
  // WhatsApp: código de país + número, sin + ni espacios (Bolivia = 591)
  whatsapp: '59177111663',          // ← CAMBIAR por el número real de LÖVA

  // Supabase (clave pública "anon" / "publishable"). Si lo dejas vacío,
  // la página funciona igual y manda los pedidos solo por WhatsApp.
  supabaseUrl: 'https://paklgykdngfnucxeafbv.supabase.co',                  // ← https://xxxx.supabase.co
  supabaseKey: 'sb_publishable_EOTdKxYSAqmJoWjDJP-Y4w_P4NL7yEt',                  // ← clave anon pública

  // Datos de pago que ve el cliente
  pago: {
    banco: 'Banco Económico',           // ← CAMBIAR
    titular: 'Ignacio Portillo',  // ← CAMBIAR
    cuenta: '5111417788',          // ← CAMBIAR
    tipo: 'Caja de ahorros',
    qr: 'img/qr-pago.png'           // ← sube tu QR aquí (img/qr-pago.png)
  },

    // Colores que tienen en stock (nombre + hex). Quita o agrega líneas.
  // Colores propios de cada producto (opcional). Lo que no aparezca aquí usa la lista "colores" de arriba.
  // h2 = color de mangas y capucha (solo canguro) · brillo: true = acabado brillante.
  // Desde el administrador (pestaña Colores) puedes cambiarlos sin tocar este archivo.
  coloresPor: {
    canguro: [
      { n: 'Negro',         h: '#16161A' },
      { n: 'Hueso',         h: '#F4F1EA' },
      { n: 'Marino',        h: '#0E1F4D' },
      { n: 'Vino y gris',   h: '#6B1F2E', h2: '#B9BBC0' },
      { n: 'Negro y gris',  h: '#16161A', h2: '#B9BBC0' },
      { n: 'Marino y hueso', h: '#0E1F4D', h2: '#F4F1EA' }
    ],
    vaso: [
      { n: 'Negro mate',    h: '#1B1B1D' },
      { n: 'Blanco',        h: '#F5F5F2' },
      { n: 'Rosa pastel',   h: '#F2C4CE' },
      { n: 'Azul acero brillante', h: '#3E5C8A', brillo: true }
    ],
    taza: [
      { n: 'Blanco brillante', h: '#FAFAF8', brillo: true },
      { n: 'Negro brillante',  h: '#17171A', brillo: true },
      { n: 'Azul acero',       h: '#3E5C8A' }
    ]
  },
  // Colores que tienen en stock (nombre + hex). Quita o agrega líneas.
  colores: [
    { n: 'Rojo Italia',      h: '#B80F14' },
    { n: 'Vino',     h: '#5B1422' },
    { n: 'Aceituna', h: '#4D5324' },
    { n: 'Blanco',      h: '#F7F8FA' },
    { n: 'Verde Pino', h: '#0B3529' },
    { n: 'Grafito',      h: '#323437' },
    { n: 'Azul Marino', h: '#122036' },
    { n: 'Marengo',    h: '#3B3835' },
    { n: 'Negro',    h: '#0D0D0D' },
    { n: 'Blanco Melange',    h: '#C8CBCE' },
    { n: 'Verde Militar',    h: '#3C4128' },
    { n: 'Azul Acero',    h: '#4A5D70' },
    { n: 'Índigo Graff',    h: '#465B73' },
    { n: 'Melange',    h: '#C2C5C8' },
    { n: 'Jean Jaspe',    h: '#3B4B6B' },
    { n: 'Ocean Graff',    h: '#374656' },
    { n: 'Bronce',    h: '#845828' },
    { n: 'Arena',    h: '#B8986B' },
    { n: 'Verde Menta',    h: '#508986' },
    { n: 'Arena Graff',    h: '#B4A596' },
    { n: 'Cereza Graff',    h: '#732A43' }
  ],

  tallas: ['S', 'M', 'L', 'XL'],

  // Precios en Bs. (EJEMPLOS: ajústalos a los tuyos)
  //  base = precio de la prenda con 1 diseño al frente
  //  extra = cada diseño adicional (espalda, otro lugar, etc.)
  productos: {
    polera:    { nombre: 'Polera',            tipo: 'prenda',   base: 130, extra: 15, estilos: ['Básico', 'Oversize', 'Crop top'] },
    polo:      { nombre: 'Polera con cuello', tipo: 'prenda',   base: 150, extra: 15 },
    sudadera:  { nombre: 'Sudadera',          tipo: 'prenda',   base: 230, extra: 20 },
    canguro:   { nombre: 'Canguro',           tipo: 'prenda',   base: 230, extra: 20 },
    llavero:   { nombre: 'Llavero',           tipo: 'souvenir', base: 30,  extra: 5 },
    vaso:      { nombre: 'Vaso',              tipo: 'souvenir', base: 30,  extra: 10 },
    taza:      { nombre: 'Taza',              tipo: 'souvenir', base: 25,  extra: 10 },
    gorra:     { nombre: 'Gorra',             tipo: 'souvenir', base: 70,  extra: 10 }
  },
  // Recargo por estilo (Bs.)
  recargoEstilo: { 'Básico': 0, 'Oversize': 10, 'Crop top': 0 },

  // Descuento por cantidad (pedido grande): desde X unidades, Y %
  descuentos: [ { desde: 10, pct: 5 }, { desde: 20, pct: 10 }, { desde: 50, pct: 15 } ],

  // Temporada actual (sale en la portada)
  temporada: {
    nombre: 'Temporada 01',
    tema: 'Verano',
    frase: 'Hecha en Sucre, diseñada por ti.'
  },

  // Noticias y novedades de la portada (luego se editan desde el panel de administrador)
  noticias: [
    { tag: 'Nuevo',     titulo: 'Personaliza tu prenda en 3D', texto: 'Elige estilo, color y diseño, y míralo girar antes de pedir.' },
    { tag: 'Temporada', titulo: 'Llega la Temporada 01',       texto: 'Conoce a Lova, nuestro tema, y los primeros diseños de la colección.' },
    { tag: 'Pedidos',   titulo: 'Pedidos grandes con descuento', texto: 'Cursos, equipos y empresas: más prendas, mejor precio.' }
  ]
};
