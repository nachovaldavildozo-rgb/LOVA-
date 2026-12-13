// Arte original de LÖVA: logo, mascota (Lova, la llama), ilustraciones de productos y diseños de la galería.
// Todo es SVG creado aquí, así que no hay imágenes de terceros. Para usar fotos reales de tus productos,
// sube img/productos/<id>.jpg (polera, polo, sudadera, canguro, llavero, vaso, taza, gorra) y la página las usa sola.

export const C = { ink: '#121214', bone: '#F3EEE5', orange: '#FF5B2E', cream: '#FFF8EC', lilac: '#B9A6FF' };

export const logoSVG = (fill = C.ink, dot = C.orange) => `
<svg viewBox="0 0 150 52" xmlns="http://www.w3.org/2000/svg" aria-label="LÖVA">
  <text x="0" y="42" font-family="Unbounded, 'Arial Black', Arial, sans-serif" font-weight="800" font-size="44" fill="${fill}" letter-spacing="-1">L<tspan fill="${dot}">Ö</tspan>VA</text>
</svg>`;

// Lova, la llama (mascota de la Temporada 01)
export const mascotSVG = () => `
<svg viewBox="0 0 320 360" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Lova, la llama">
  <ellipse cx="160" cy="338" rx="92" ry="12" fill="#121214" opacity=".12"/>
  <!-- cuerpo / poncho -->
  <path d="M96 250c0-22 28-34 64-34s64 12 64 34l14 78H82z" fill="#FF5B2E"/>
  <path d="M96 250c0-22 28-34 64-34s64 12 64 34" fill="none" stroke="#121214" stroke-width="5" stroke-linecap="round"/>
  <path d="M104 286h112M98 308h124" stroke="#FFF8EC" stroke-width="7" stroke-dasharray="14 10" stroke-linecap="round"/>
  <!-- cuello -->
  <rect x="126" y="130" width="68" height="100" rx="34" fill="#FFF8EC" stroke="#121214" stroke-width="5"/>
  <!-- orejas -->
  <path d="M112 62c-14-34-6-52 10-52 14 0 20 22 18 52z" fill="#FFF8EC" stroke="#121214" stroke-width="5" stroke-linejoin="round"/>
  <path d="M208 62c14-34 6-52-10-52-14 0-20 22-18 52z" fill="#FFF8EC" stroke="#121214" stroke-width="5" stroke-linejoin="round"/>
  <path d="M121 56c-6-18-3-30 3-30s8 14 7 30zM199 56c6-18 3-30-3-30s-8 14-7 30z" fill="#FFB5A0"/>
  <!-- cara -->
  <path d="M100 96c0-34 28-52 60-52s60 18 60 52c0 40-22 70-60 70s-60-30-60-70z" fill="#FFF8EC" stroke="#121214" stroke-width="5"/>
  <!-- flequillo -->
  <path d="M118 58c14-14 30-10 42-2 12-8 28-12 42 2-10 2-22 8-42 8s-32-6-42-8z" fill="#E9DCC5" stroke="#121214" stroke-width="4" stroke-linejoin="round"/>
  <!-- ojos -->
  <circle cx="132" cy="102" r="9" fill="#121214"/><circle cx="188" cy="102" r="9" fill="#121214"/>
  <circle cx="135" cy="99" r="3" fill="#fff"/><circle cx="191" cy="99" r="3" fill="#fff"/>
  <!-- mejillas -->
  <ellipse cx="116" cy="126" rx="11" ry="7" fill="#FF8F73" opacity=".7"/><ellipse cx="204" cy="126" rx="11" ry="7" fill="#FF8F73" opacity=".7"/>
  <!-- hocico -->
  <ellipse cx="160" cy="132" rx="28" ry="21" fill="#F4E7D0" stroke="#121214" stroke-width="4"/>
  <ellipse cx="160" cy="124" rx="7" ry="5" fill="#121214"/>
  <path d="M160 129v8m-12 0c4 6 20 6 24 0" fill="none" stroke="#121214" stroke-width="4" stroke-linecap="round"/>
  <!-- brazos -->
  <path d="M96 252c-22 8-34 26-30 46" fill="none" stroke="#121214" stroke-width="5" stroke-linecap="round"/>
  <path d="M224 252c22 8 34 26 30 46" fill="none" stroke="#121214" stroke-width="5" stroke-linecap="round"/>
</svg>`;

// ---------- Ilustraciones de producto (marcadores de foto) ----------
const shirtBody = (c, extra = '') => `<path d="M62 30l30-12c6 12 20 18 38 18s32-6 38-18l30 12 36 40-30 28-22-18v100H78V80L56 98 26 70z" fill="${c}" stroke="#121214" stroke-width="5" stroke-linejoin="round"/>${extra}`;
export const productSVG = (id) => {
  const bone = '#F3EEE5', o = '#FF5B2E';
  const art = {
    polera: shirtBody(bone, `<path d="M92 18c6 12 20 18 38 18s32-6 38-18" fill="none" stroke="#121214" stroke-width="5"/><circle cx="130" cy="96" r="16" fill="${o}"/>`),
    polo: shirtBody(bone, `<path d="M92 18l24 28 14-10 14 10 24-28" fill="#E9DCC5" stroke="#121214" stroke-width="5" stroke-linejoin="round"/><path d="M130 36v40" stroke="#121214" stroke-width="4"/><circle cx="130" cy="52" r="3" fill="#121214"/><circle cx="130" cy="66" r="3" fill="#121214"/>`),
    sudadera: `<path d="M64 26l30-10c6 10 18 14 36 14s30-4 36-14l30 10 22 130-34 6-8-50v110H84V122l-8 46-34-6z" fill="#7B7F8C" stroke="#121214" stroke-width="5" stroke-linejoin="round"/><path d="M94 16c6 10 18 14 36 14s30-4 36-14" fill="none" stroke="#121214" stroke-width="5"/><circle cx="130" cy="86" r="14" fill="${o}"/>`,
    canguro: `<path d="M64 34l30-12c4-26 20-30 36-30s32 4 36 30l30 12 22 124-34 6-8-48v110H84V118l-8 46-34-6z" fill="#2B2D36" stroke="#121214" stroke-width="5" stroke-linejoin="round"/><path d="M96 24c4 30 14 40 34 40s30-10 34-40" fill="#1B1C22" stroke="#121214" stroke-width="5"/><path d="M112 64v34m36-34v34" stroke="${bone}" stroke-width="4" stroke-linecap="round"/><path d="M98 150h64l12 36H86z" fill="#23252D" stroke="#121214" stroke-width="4" stroke-linejoin="round"/>`,
    llavero: `<circle cx="130" cy="34" r="20" fill="none" stroke="#9aa0ab" stroke-width="8"/><rect x="82" y="56" width="96" height="150" rx="18" fill="${o}" stroke="#121214" stroke-width="5"/><circle cx="130" cy="96" r="9" fill="${bone}" stroke="#121214" stroke-width="3"/><path d="M104 150h52M104 170h36" stroke="${bone}" stroke-width="6" stroke-linecap="round"/>`,
    vaso: `<path d="M78 44h104l-14 160c-1 8-6 12-14 12H106c-8 0-13-4-14-12z" fill="#CFE6EC" stroke="#121214" stroke-width="5" stroke-linejoin="round"/><rect x="72" y="30" width="116" height="16" rx="8" fill="#121214"/><path d="M146 30l10-24" stroke="#121214" stroke-width="6" stroke-linecap="round"/><circle cx="130" cy="124" r="22" fill="${o}"/>`,
    taza: `<path d="M64 62h108v96c0 22-14 34-34 34h-40c-20 0-34-12-34-34z" fill="${bone}" stroke="#121214" stroke-width="5" stroke-linejoin="round"/><path d="M172 80h14c22 0 22 54 0 54h-14" fill="none" stroke="#121214" stroke-width="8"/><ellipse cx="118" cy="62" rx="54" ry="12" fill="#2B1A12" stroke="#121214" stroke-width="5"/><circle cx="118" cy="124" r="20" fill="${o}"/>`,
    gorra: `<path d="M58 140c0-56 32-84 72-84s72 28 72 84z" fill="#25408F" stroke="#121214" stroke-width="5" stroke-linejoin="round"/><path d="M58 140c20-6 60-8 76-8 40 0 76 6 100 22-10 14-60 18-96 14-36-2-62-10-80-28z" fill="#1B2F6B" stroke="#121214" stroke-width="5" stroke-linejoin="round"/><circle cx="130" cy="56" r="6" fill="#121214"/><circle cx="128" cy="100" r="16" fill="${o}"/>`
  };
  return `<svg viewBox="0 0 260 230" xmlns="http://www.w3.org/2000/svg" role="img">${art[id] || ''}</svg>`;
};

// ---------- Galería de diseños (originales de LÖVA) ----------
// {{c}} se reemplaza por el color de tinta elegido
const T = (txt, size, y, extra = '') => `<text x="150" y="${y}" text-anchor="middle" font-family="Arial Black, Arial, Helvetica, sans-serif" font-weight="900" font-size="${size}" fill="{{c}}" ${extra}>${txt}</text>`;
export const DESIGNS = [
  { id: 'wordmark', nombre: 'LÖVA',        svg: `<svg viewBox="0 0 300 140" xmlns="http://www.w3.org/2000/svg">${T('LÖVA', 96, 100, 'letter-spacing="-3"')}</svg>` },
  { id: 'sol',      nombre: 'Sol andino',  svg: `<svg viewBox="0 0 300 300" xmlns="http://www.w3.org/2000/svg"><g fill="{{c}}"><circle cx="150" cy="150" r="56"/>${Array.from({ length: 16 }, (_, i) => `<path d="M150 42l12 40h-24z" transform="rotate(${i * 22.5} 150 150)"/>`).join('')}</g><circle cx="150" cy="150" r="30" fill="none" stroke="#fff" stroke-opacity=".0"/></svg>` },
  { id: 'sucre',    nombre: 'Sucre',       svg: `<svg viewBox="0 0 300 200" xmlns="http://www.w3.org/2000/svg">${T('SUCRE', 82, 104, 'letter-spacing="2"')}<path d="M30 140h240" stroke="{{c}}" stroke-width="6"/>${T('CIUDAD BLANCA', 22, 176, 'letter-spacing="6"')}</svg>` },
  { id: 'llama',    nombre: 'Lova',        svg: `<svg viewBox="0 0 300 320" xmlns="http://www.w3.org/2000/svg"><g fill="none" stroke="{{c}}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"><path d="M100 120c0-50 22-88 50-88s50 38 50 88c0 40-22 66-50 66s-50-26-50-66z"/><path d="M116 52c-8-26-4-42 8-42s14 20 12 42M184 52c8-26 4-42-8-42s-14 20-12 42"/><path d="M118 186c-8 40-26 70-40 120M182 186c8 40 26 70 40 120"/></g><circle cx="132" cy="108" r="8" fill="{{c}}"/><circle cx="168" cy="108" r="8" fill="{{c}}"/><path d="M140 140c6 8 14 8 20 0" fill="none" stroke="{{c}}" stroke-width="8" stroke-linecap="round"/></svg>` },
  { id: 'estrella', nombre: 'Estrella',    svg: `<svg viewBox="0 0 300 300" xmlns="http://www.w3.org/2000/svg"><path d="M150 20l33 84 90 6-69 58 22 88-76-48-76 48 22-88-69-58 90-6z" fill="{{c}}"/></svg>` },
  { id: 'montes',   nombre: 'Montañas',    svg: `<svg viewBox="0 0 300 200" xmlns="http://www.w3.org/2000/svg"><path d="M10 180L100 40l50 70 40-50 100 120z" fill="none" stroke="{{c}}" stroke-width="12" stroke-linejoin="round" stroke-linecap="round"/><circle cx="230" cy="40" r="18" fill="{{c}}"/></svg>` },
  { id: 'amor',     nombre: 'Love',        svg: `<svg viewBox="0 0 300 260" xmlns="http://www.w3.org/2000/svg"><path d="M150 236C40 160 20 110 20 76 20 40 48 20 80 20c28 0 54 16 70 44 16-28 42-44 70-44 32 0 60 20 60 56 0 34-20 84-130 160z" fill="{{c}}"/></svg>` },
  { id: 'frase',    nombre: 'Hecho en Sucre', svg: `<svg viewBox="0 0 300 180" xmlns="http://www.w3.org/2000/svg">${T('HECHO', 70, 70)}${T('EN SUCRE', 70, 140)}</svg>` },
  { id: 'rayo',     nombre: 'Rayo',        svg: `<svg viewBox="0 0 220 300" xmlns="http://www.w3.org/2000/svg"><path d="M130 10L20 170h80l-20 120 120-170h-82z" fill="{{c}}"/></svg>` },
  { id: 'ondas',    nombre: 'Ondas',       svg: `<svg viewBox="0 0 300 200" xmlns="http://www.w3.org/2000/svg"><g fill="none" stroke="{{c}}" stroke-width="12" stroke-linecap="round">${[40, 85, 130, 175].map(y => `<path d="M10 ${y}c30-30 50 30 80 0s50 30 80 0 50 30 80 0 40 20 40 20"/>`).join('')}</g></svg>` }
];
export const INKS = [
  { n: 'Blanco', h: '#FFFFFF' }, { n: 'Negro', h: '#121214' }, { n: 'Naranja', h: '#FF5B2E' },
  { n: 'Dorado', h: '#E8B53A' }, { n: 'Celeste', h: '#5CC8F0' }, { n: 'Lila', h: '#B9A6FF' }
];
export const svgAspect = (svg) => { const m = svg.match(/viewBox="0 0 (\d+(?:\.\d+)?) (\d+(?:\.\d+)?)"/); return m ? +m[2] / +m[1] : 1; };
export const svgToUrl = (svg, ink) => {
  const m = svg.match(/viewBox="0 0 (\d+(?:\.\d+)?) (\d+(?:\.\d+)?)"/), k = m ? 800 / +m[1] : 1;
  const sized = m ? svg.replace('<svg ', `<svg width="${Math.round(+m[1] * k)}" height="${Math.round(+m[2] * k)}" `) : svg;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(sized.replaceAll('{{c}}', ink));
};
export const luminance = (hex) => {
  const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
};
