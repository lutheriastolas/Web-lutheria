const $ = s => document.querySelector(s);
const wa = (num, msg) => `https://wa.me/${num.replace(/\D/g, '')}?text=${encodeURIComponent(msg)}`;
const ESTADOS = { disponible: 'Disponible', vendido: 'Vendido', pedido: 'Bajo pedido', apartado: 'Apartado', reparacion: 'En reparación' };
let actual = BASE, publicados = [];

const foto = (src, alt) => src && el('img', { src, alt, loading: 'lazy', decoding: 'async' });
function tarjeta(i) {
  if (i.tipo === 'faq') return el('details', {}, el('summary', { textContent: i.titulo }), el('p', { textContent: i.descripcion || '' }));
  const doble = i.imagen2 && el('div', { className: 'doble' },
    el('figure', {}, foto(i.imagen2, 'Antes: ' + i.titulo), el('figcaption', { textContent: 'Antes' })),
    el('figure', {}, foto(i.imagen, 'Después: ' + i.titulo), el('figcaption', { textContent: 'Después' })));
  return el('article', {}, doble || foto(i.imagen, i.titulo), el('h3', { textContent: i.titulo }),
    i.fotos?.length && el('div', { className: 'extras' }, ...i.fotos.map(u => el('a', { href: u, target: '_blank' }, foto(u, i.titulo)))),
    i.categoria && el('small', { textContent: i.categoria }),
    i.descripcion && el('p', { textContent: i.descripcion }),
    i.tipo === 'testimonio' && i.respuesta && el('div', { className: 'respuesta' }, el('img', { src: actual.logo, alt: '' }),
      el('div', {}, el('b', { textContent: 'Lutheria Stolas' }), el('p', { textContent: i.respuesta }))),
    i.precio && el('strong', {}, el(i.precio_descuento ? 's' : 'span', { textContent: i.precio })),
    i.precio_descuento && el('strong', { textContent: 'Oferta: ' + i.precio_descuento }),
    i.tipo === 'producto' && el('strong', { textContent: ESTADOS[i.estado] || '' }),
    i.fin && el('small', { textContent: 'Válida hasta ' + i.fin }),
    i.tipo === 'producto' && i.estado !== 'vendido' && el('a', { textContent: 'Pedir información', href: wa(actual.whatsapp, 'Hola, me interesa: ' + i.titulo) }));
}
function llenar(caja, lista) {
  const cats = [...new Set(lista.map(i => i.categoria).filter(Boolean))];
  const pon = c => caja.replaceChildren(...lista.filter(i => !c || i.categoria === c).map(tarjeta));
  caja.previousElementSibling?.matches('select') && caja.previousElementSibling.remove();
  if (cats.length > 1) caja.before(el('select', { ariaLabel: 'Filtrar por instrumento', onchange: e => pon(e.target.value) },
    el('option', { value: '', textContent: 'Todos los instrumentos' }), ...cats.map(c => el('option', { textContent: c }))));
  pon('');
  if (!lista.length) caja.append(el('p', { textContent: 'Aún no hay publicaciones.' }));
}
function mostrar({ ajustes, items }) {
  const a = actual = { ...BASE, ...ajustes };
  pintar(a);
  document.querySelectorAll('[data-t]').forEach(n => n.textContent = a[n.dataset.t] ?? n.textContent);
  $('#logo').src = a.logo; $('#portada').src = a.portada;
  $('#numero').textContent = a.whatsapp.replace(/^52(?=\d{10}$)/, '');
  document.querySelectorAll('.wa').forEach(b => b.href = wa(a.whatsapp, 'Hola, quisiera hacer una consulta.'));
  document.querySelectorAll('[data-red]').forEach(n => { n.hidden = !a[n.dataset.red]; n.href = a[n.dataset.red]; });
  const hoy = new Date().toLocaleDateString('sv');
  const visibles = items.filter(i => i.aprobado !== false && (!i.inicio || i.inicio <= hoy) && (!i.fin || i.fin >= hoy));
  publicados = visibles;
  document.querySelectorAll('[data-tipo]').forEach(c => llenar(c, visibles.filter(i => i.tipo === c.dataset.tipo)));
  $('nav').replaceChildren(...Object.entries(SECCIONES).flatMap(([id, titulo]) => {
    const s = document.getElementById(id), t = a['t_' + id] || titulo;
    s.querySelector('h2').textContent = t;
    s.hidden = a['ver_' + id] === 'no' || (['promos', 'testimonios'].includes(id) && !visibles.some(i => i.tipo === s.querySelector('[data-tipo]').dataset.tipo));
    return s.hidden ? [] : [el('a', { href: '#' + id, textContent: t })];
  }), el('a', { href: '#buscar', textContent: 'Buscar por código' }));
}
$('#cotiza').onsubmit = e => {
  e.preventDefault();
  const { i, p, c } = Object.fromEntries(new FormData(e.target));
  location.href = wa(actual.whatsapp, `Hola, quisiera una cotización.\nInstrumento: ${i}\nReparación: ${p}\nComentarios: ${c || 'ninguno'}`);
};
$('#codigo').onsubmit = e => {
  e.preventDefault();
  const limpio = t => (t || '').replace(/\s/g, '').toUpperCase();
  const c = limpio(e.target.elements.c.value);
  const i = publicados.find(x => x.tipo === 'producto' && limpio(x.codigo) === c);
  $('#ficha').replaceChildren(i ? tarjeta(i) : el('p', { textContent: 'No encontramos ese código. Revisa la etiqueta o escríbenos.' }));
};
$('#folio').onsubmit = async e => {
  e.preventDefault();
  const salida = $('#resultado'); salida.textContent = 'Consultando…';
  try {
    const [r] = await API.pedir('/rest/v1/rpc/consultar_folio', { method: 'POST', body: { f: e.target.elements.f.value } });
    salida.textContent = r ? `${r.instrumento}: ${r.estado}` + (r.fecha_estimada ? `. Fecha estimada: ${r.fecha_estimada}` : '') : 'No encontramos ese folio. Revísalo o escríbenos.';
  } catch { salida.textContent = 'No se pudo consultar. Inténtalo más tarde o escríbenos.'; }
};
// Modo claro y oscuro
const tema = t => document.documentElement.dataset.tema = t;
let guardado; try { guardado = localStorage.getItem('tema'); } catch {}
tema(guardado || (matchMedia('(prefers-color-scheme: dark)').matches ? 'oscuro' : 'claro'));
$('#tema').onclick = () => { const t = tema(document.documentElement.dataset.tema === 'oscuro' ? 'claro' : 'oscuro'); try { localStorage.setItem('tema', t); } catch {} };

const previa = location.search === '?previa';
const borrador = () => { try { return previa ? JSON.parse(localStorage.getItem('previa')) : null; } catch { return null; } };
let copia; try { copia = JSON.parse(localStorage.getItem('copia')); } catch {}
const ver = d => mostrar({ items: d.items, ajustes: { ...d.ajustes, ...borrador() } });
ver(copia || { ajustes: {}, items: [] });
if (API.lista) {
  API.token = null;
  API.datos().then(d => { ver(d); try { localStorage.setItem('copia', JSON.stringify(d)); } catch {} }).catch(e => console.warn(e.message));
}
// Link de rastreo: index.html?folio=STOLAS-001
const rastreo = new URLSearchParams(location.search).get('folio');
if (rastreo) { $('#folio').elements.f.value = rastreo; $('#folio').requestSubmit(); }
