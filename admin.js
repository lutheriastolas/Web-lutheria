const $ = s => document.querySelector(s);
const aviso = t => { document.querySelectorAll('.aviso').forEach(n => n.textContent = t); };
const TABS = ['Inicio', 'Contenido', 'Catálogo', 'Trabajos', 'Reparaciones', 'Opiniones', 'Ajustes'];
const TIPOS = { Contenido: ['servicio', 'faq', 'promo'], 'Catálogo': ['producto'], Trabajos: ['galeria'], Opiniones: ['testimonio'] };
const NOMBRES = { servicio: 'Servicio', faq: 'Pregunta frecuente', promo: 'Promoción', producto: 'Instrumento', galeria: 'Trabajo', testimonio: 'Opinión' };
const ESTADOS = ['recibido', 'en revisión', 'en reparación', 'listo para entrega', 'entregado'];
const TEXTOS = { Portada: { nombre: 'Nombre', eslogan: 'Título principal', intro: 'Introducción' },
  Nosotros: { sobre: 'Sobre nosotros', mision: 'Misión', vision: 'Visión', valores: 'Valores', filosofia: 'Filosofía artesanal' },
  Horarios: { horarios: 'Horarios', disponibilidad: 'Disponibilidad' } };
const AJUSTES = { 'Contacto y redes': { whatsapp: 'WhatsApp con código de país', facebook: 'Enlace de Facebook', instagram: 'Enlace de Instagram' },
  'Logo y portada': { logo: 'Logotipo (sin modificar)', portada: 'Foto de portada' },
  Colores: { madera: 'Madera', crema: 'Crema', oro: 'Dorado' } };
const COLORES = { madera: '#2a180e', crema: '#f4e7cd', oro: '#d4ac57' };
const FOTOS = '/storage/v1/object/public/fotos/';
let ajustes = {}, items = [], reps = [], vista = 'Inicio';
const ahora = () => new Date().toISOString();

// Fotos: máximo 800 px, WebP, sin deformar
async function optimizar(f) {
  const img = await createImageBitmap(f);
  const k = Math.min(1, 800 / Math.max(img.width, img.height));
  const c = el('canvas', { width: Math.round(img.width * k), height: Math.round(img.height * k) });
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return new Promise(ok => c.toBlob(ok, 'image/webp', .8));
}
async function subir(f, original) {
  const blob = original ? f : await optimizar(f);
  const nombre = crypto.randomUUID() + '.' + blob.type.split('/')[1].replace('svg+xml', 'svg');
  await API.pedir('/storage/v1/object/fotos/' + nombre, { method: 'POST', body: blob, tipo: blob.type });
  return SB_URL + FOTOS + nombre;
}
// Solo borra la foto si ninguna publicación (p. ej. un duplicado) la usa
async function borrarFoto(url) {
  if (!url?.includes(FOTOS) || items.some(i => i.imagen === url || i.imagen2 === url || i.fotos?.includes(url)) || Object.values(ajustes).includes(url)) return;
  await API.pedir('/storage/v1/object/fotos/' + url.split(FOTOS)[1], { method: 'DELETE' }).catch(() => {});
}
function exigir(filas) { if (!filas?.length) throw new Error('No se guardó: revisa los permisos.'); }

async function cargar() {
  const [d, r] = await Promise.all([API.datos(), API.pedir('/rest/v1/reparaciones?select=*&order=actualizado.desc')]);
  items = d.items; reps = r; ajustes = { ...BASE, ...d.ajustes };
}
async function refrescar(msg) { await cargar(); pintarVista(); aviso(msg); setTimeout(() => aviso(''), 3000); }

const boton = (textContent, onclick, className = '') => el('button', { type: 'button', textContent, className, onclick });
// Ejecuta una acción; si es destructiva pide un segundo toque
const accion = (texto, fn, confirmar) => boton(texto, async e => {
  const b = e.target;
  if (confirmar && b.textContent !== '¿Seguro?') return void (b.textContent = '¿Seguro?');
  b.disabled = true;
  try { await fn(); } catch (x) { aviso(x.message); b.disabled = false; }
});
const cambiarItem = async (i, method, body) => exigir(await API.pedir('/rest/v1/items?id=eq.' + i.id, { method, body }));

function tarjeta(i) {
  const op = i.tipo === 'testimonio';
  return el('article', { className: 'card' },
    i.imagen && el('img', { src: i.imagen, alt: '', loading: 'lazy', decoding: 'async' }),
    el('h3', { textContent: i.titulo }),
    el('small', { textContent: [NOMBRES[i.tipo], i.precio, i.precio_descuento && 'Oferta: ' + i.precio_descuento, i.categoria, i.codigo, i.fotos?.length && '+' + i.fotos.length + ' fotos', i.tipo === 'producto' && i.estado, op && (i.aprobado ? 'Visible' : 'Oculta')].filter(Boolean).join(' · ') }),
    op && el('p', { textContent: i.descripcion || '' }),
    op && i.respuesta && el('p', { textContent: 'Respuesta: ' + i.respuesta }),
    i.tipo === 'producto' && el('div', {}, accion('↑ Subir', () => mover(i, -1)), accion('↓ Bajar', () => mover(i, 1))),
    el('div', {}, boton(op ? 'Responder' : 'Editar', () => editar(i)),
      op ? accion(i.aprobado ? 'Ocultar' : 'Aprobar', async () => { await cambiarItem(i, 'PATCH', { aprobado: !i.aprobado }); await refrescar('Actualizado.'); })
        : accion('Duplicar', async () => {
          const { id, ...copia } = i;
          exigir(await API.pedir('/rest/v1/items', { method: 'POST', body: { ...copia, codigo: null, titulo: i.titulo + ' (copia)', actualizado: ahora() } }));
          await refrescar('Duplicado.');
        }),
      accion('Eliminar', async () => {
        await cambiarItem(i, 'DELETE'); await cargar();
        for (const u of [i.imagen, i.imagen2, ...(i.fotos || [])]) await borrarFoto(u); pintarVista(); aviso('Eliminado.');
      }, true)));
}
async function mover(i, paso) {
  const l = items.filter(x => x.tipo === 'producto');
  const a = l.findIndex(x => x.id === i.id), b = a + paso;
  if (b < 0 || b >= l.length) return pintarVista();
  [l[a], l[b]] = [l[b], l[a]];
  for (const [n, x] of l.entries()) if (x.orden !== n) await cambiarItem(x, 'PATCH', { orden: n });
  await refrescar('Orden actualizado.');
}
// Contenido: una tarjeta plegable por tipo, con un solo buscador
function contenido() {
  const titulos = { servicio: 'Servicios', faq: 'Preguntas frecuentes', promo: 'Promociones' };
  const cajas = TIPOS.Contenido.map(t => el('details', {}, el('summary', { textContent: titulos[t] })));
  const pon = q => {
    q = q.toLowerCase();
    cajas.forEach((c, n) => {
      const l = items.filter(i => i.tipo === TIPOS.Contenido[n] && `${titulos[i.tipo]} ${i.titulo} ${i.descripcion}`.toLowerCase().includes(q));
      const tipo = TIPOS.Contenido[n];
      c.replaceChildren(c.firstChild, boton('+ Agregar ' + NOMBRES[tipo].toLowerCase(), () => editar({ tipo }), 'oro'),
        el('div', { className: 'grid' }, ...l.map(tarjeta)), ...(l.length ? [] : [el('p', { textContent: 'Todavía no hay nada aquí.' })]));
      if (q) c.open = l.length > 0;
    });
    document.querySelectorAll('#c-textos details').forEach(d => d.hidden = !d.textContent.toLowerCase().includes(q));
  };
  pon('');
  return [el('input', { type: 'search', placeholder: 'Buscar en contenido…', ariaLabel: 'Buscar', oninput: e => pon(e.target.value) }), ...cajas];
}
function tarjetaRep(r) {
  const link = new URL('index.html?folio=' + r.folio + '#seguimiento', location.href).href;
  const tel = (r.telefono || '').replace(/\D/g, '');
  return el('article', { className: 'card' }, el('h3', { textContent: r.folio }),
    el('p', { textContent: [r.clase === 'instrumento' ? 'Folio de instrumento' : 'Folio de reparación', r.instrumento, r.cliente, r.estado, r.fecha_estimada].filter(Boolean).join(' · ') }),
    boton('Editar', () => editarRep(r)),
    accion('Copiar link', async () => { await navigator.clipboard.writeText(link); aviso('Link copiado.'); }),
    tel && boton('Enviar WhatsApp', () => open(`https://wa.me/${tel.length === 10 ? '52' + tel : tel}?text=${encodeURIComponent((r.clase === 'instrumento' ? 'Sigue tu instrumento' : 'Sigue tu reparación') + ' en Lutheria Stolas: ' + link)}`)),
    accion('Eliminar', async () => { exigir(await API.pedir('/rest/v1/reparaciones?folio=eq.' + r.folio, { method: 'DELETE' })); await refrescar('Eliminado.'); }, true));
}
// Lista con buscador: solo se dibuja la pestaña abierta
function lista(datos, crear, texto) {
  const caja = el('div', { className: 'grid' });
  const pon = q => caja.replaceChildren(...datos.filter(x => texto(x).toLowerCase().includes(q.toLowerCase())).map(crear));
  pon('');
  return [el('input', { type: 'search', placeholder: 'Buscar…', ariaLabel: 'Buscar', oninput: e => pon(e.target.value) }), caja];
}
function inicio() {
  const cifra = (n, t) => el('div', { className: 'card' }, el('b', { className: 'num', textContent: n }), t);
  const cuenta = t => items.filter(i => i.tipo === t).length;
  const recientes = [...items.map(i => [i.actualizado, `${NOMBRES[i.tipo]}: ${i.titulo}`]), ...reps.map(r => [r.actualizado, `${r.folio}: ${r.estado}`])]
    .sort((a, b) => String(b[0]).localeCompare(String(a[0]))).slice(0, 8);
  return [el('h2', { textContent: 'Hola, bienvenido a Lutheria Stolas' }),
    el('p', { textContent: new Date().toLocaleDateString('es-MX', { dateStyle: 'full' }) }),
    el('div', { className: 'grid cifras' }, cifra(cuenta('galeria'), 'Total de trabajos'),
      cifra(reps.filter(r => r.clase !== 'instrumento' && r.estado !== 'entregado').length, 'Reparaciones activas'),
      cifra(items.filter(i => i.tipo === 'testimonio' && !i.respuesta).length, 'Opiniones sin responder'),
      cifra(cuenta('producto'), 'Productos en catálogo')),
    el('h3', { textContent: 'Actividad reciente' }),
    ...recientes.map(([f, t]) => el('p', { className: 'card', textContent: `${new Date(f).toLocaleDateString('es-MX')} · ${t}` }))];
}
function pintarVista() {
  const v = vista, nodos = [];
  if (v === 'Inicio') nodos.push(...inicio());
  else nodos.push(el('h2', { textContent: v }));
  if (TIPOS[v]) nodos.push(boton('+ Agregar', () => editar({ tipo: TIPOS[v][0] }), 'oro'),
    ...v === 'Contenido' ? contenido() : lista(items.filter(i => TIPOS[v].includes(i.tipo)), tarjeta, i => `${i.titulo} ${i.descripcion} ${i.categoria} ${i.codigo} ${NOMBRES[i.tipo]}`));
  if (v === 'Reparaciones') nodos.push(boton('+ Nuevo folio', () => editarRep({}), 'oro'), ...lista(reps, tarjetaRep, r => `${r.folio} ${r.instrumento}`));
  $('#vista').replaceChildren(...nodos);
  document.querySelectorAll('[data-v]').forEach(n => n.hidden = n.dataset.v !== v);
  $('#tabs').replaceChildren(...TABS.map(t => el('button', { textContent: t, ariaCurrent: String(t === v), onclick: () => { vista = t; aviso(''); pintarVista(); scrollTo(0, 0); } })));
}
function campo(k, texto) {
  const foto = k === 'logo' || k === 'portada';
  const largo = ['intro', 'sobre', 'mision', 'vision', 'valores', 'filosofia', 'horarios'].includes(k);
  const c = el(largo ? 'textarea' : 'input', { name: k });
  if (foto) Object.assign(c, { type: 'file', accept: 'image/*' });
  else { if (k in COLORES) c.type = 'color'; c.value = ajustes[k] || COLORES[k] || ''; }
  return el('label', {}, texto, c);
}
const grupos = g => Object.entries(g).map(([t, campos]) => el('details', {}, el('summary', { textContent: t }), ...Object.entries(campos).map(([k, n]) => campo(k, n))));
function formularios() {
  $('#c-textos').replaceChildren(...grupos(TEXTOS));
  const secciones = Object.entries(SECCIONES).map(([id, t]) => {
    const ver = el('select', { name: 'ver_' + id }, el('option', { value: 'si', textContent: 'Mostrar' }), el('option', { value: 'no', textContent: 'Ocultar' }));
    ver.value = ajustes['ver_' + id] || 'si';
    return el('label', {}, t, el('input', { name: 't_' + id, value: ajustes['t_' + id] || t }), ver);
  });
  $('#c-ajustes').replaceChildren(...grupos(AJUSTES), el('details', {}, el('summary', { textContent: 'Secciones' }), ...secciones));
}

function campos(tipo) {
  document.querySelectorAll('[data-solo]').forEach(n => n.hidden = !n.dataset.solo.split(' ').includes(tipo));
}
function editar(i) {
  const f = $('#item'); f.reset(); aviso('');
  f.elements.tipo.replaceChildren(...Object.keys(NOMBRES).map(t => el('option', { value: t, textContent: NOMBRES[t] })));
  const cat = f.elements.categoria; // conserva categorías escritas antes
  if (i.categoria && ![...cat.options].some(o => o.value === i.categoria)) cat.add(new Option(i.categoria));
  for (const k of ['id', 'codigo', 'tipo', 'titulo', 'descripcion', 'respuesta', 'precio', 'precio_descuento', 'categoria', 'inicio', 'fin']) f.elements[k].value = i[k] ?? '';
  f.elements.estado.value = i.estado || 'disponible';
  f.elements.aprobado.value = i.aprobado === false ? 'no' : 'si';
  f.elements.orden.value = i.orden ?? 0;
  f.elements.tipo.onchange = e => campos(e.target.value);
  campos(i.tipo); $('#editor').showModal();
}
function editarRep(r) {
  const f = $('#repara'); f.reset(); aviso('');
  for (const k of ['folio', 'instrumento', 'cliente', 'telefono', 'fecha_estimada', 'notas']) f.elements[k].value = r[k] ?? '';
  f.elements.estado.value = r.estado || 'recibido';
  f.elements.clase.value = r.clase || 'reparacion';
  f.elements.clase.disabled = !!r.folio; // el tipo de un folio ya creado no cambia
  $('#rep').showModal();
}
function alEnviar(id, fn) {
  $(id).onsubmit = async e => {
    e.preventDefault();
    const b = e.submitter; b.disabled = true; aviso('Procesando…');
    try { await fn(e.target); } catch (x) { aviso(x.message); }
    b.disabled = false;
  };
}
const d_quitar = f => f.elements.quitar_extras.checked;
alEnviar('#item', async f => {
  const d = Object.fromEntries(new FormData(f));
  const { id, foto, quitar, foto2, quitar2 } = d;
  for (const k of ['id', 'foto', 'quitar', 'foto2', 'quitar2', 'extras', 'quitar_extras']) delete d[k];
  const nuevas = new FormData(f).getAll('extras').filter(x => x.size);
  d.codigo = d.tipo === 'producto' && d.codigo.replace(/\s/g, '').toUpperCase() || null;
  if (items.some(i => d.codigo && i.codigo === d.codigo && i.id != id)) throw new Error('Ese código de etiqueta ya está en otro instrumento.');
  Object.assign(d, { orden: Number(d.orden) || 0, aprobado: d.aprobado === 'si', inicio: d.inicio || null, fin: d.fin || null, actualizado: ahora() });
  const antes = items.find(i => i.id == id);
  if (foto.size) d.imagen = await subir(foto); else if (quitar) d.imagen = null;
  if (foto2.size) d.imagen2 = await subir(foto2); else if (quitar2) d.imagen2 = null;
  if (nuevas.length || d_quitar(f)) {
    d.fotos = d_quitar(f) ? [] : [...(antes?.fotos || [])];
    for (const x of nuevas) d.fotos.push(await subir(x));
  }
  exigir(await API.pedir('/rest/v1/items' + (id ? '?id=eq.' + id : ''), { method: id ? 'PATCH' : 'POST', body: d }));
  $('#editor').close(); await cargar();
  if ('imagen' in d) await borrarFoto(antes?.imagen);
  if ('imagen2' in d) await borrarFoto(antes?.imagen2);
  if ('fotos' in d) for (const u of antes?.fotos || []) await borrarFoto(u);
  pintarVista(); aviso('Guardado.');
});
alEnviar('#repara', async f => {
  const { folio, ...d } = Object.fromEntries(new FormData(f));
  if (d.clase === 'reparacion') delete d.clase; // es el valor por defecto
  d.fecha_estimada ||= null; d.actualizado = ahora();
  exigir(await API.pedir('/rest/v1/reparaciones' + (folio ? '?folio=eq.' + encodeURIComponent(folio) : ''), { method: folio ? 'PATCH' : 'POST', body: d }));
  $('#rep').close(); await refrescar('Guardado.');
});
async function publicar(f) {
  const data = { ...ajustes }, viejas = [];
  for (const [k, v] of new FormData(f)) {
    if (typeof v === 'string') data[k] = v.trim();
    else if (v.size) { viejas.push(data[k]); data[k] = await subir(v, k === 'logo'); }
  }
  exigir(await API.pedir('/rest/v1/ajustes?id=eq.1', { method: 'PATCH', body: { data } }));
  await cargar(); for (const u of viejas) await borrarFoto(u);
  formularios(); aviso('Cambios publicados.');
}
alEnviar('#textos', publicar);
alEnviar('#ajustes', publicar);
alEnviar('#clave', async f => {
  await API.pedir('/auth/v1/user', { method: 'PUT', body: { password: f.elements.password.value } });
  f.reset(); aviso('Contraseña cambiada.');
});
$('#previa').onclick = () => {
  const d = Object.fromEntries([...new FormData($('#textos')), ...new FormData($('#ajustes'))].filter(([, v]) => typeof v === 'string'));
  localStorage.setItem('previa', JSON.stringify(d)); open('index.html?previa');
};
document.querySelectorAll('.cerrar').forEach(b => b.onclick = () => b.closest('dialog').close());
$('#repara').elements.estado.replaceChildren(...ESTADOS.map(e => el('option', { textContent: e })));

async function entrar() {
  aviso('Conectando…');
  const datos = cargar(); // en paralelo con la comprobación de permisos
  datos.catch(() => {});
  if (await API.pedir('/rest/v1/rpc/es_admin', { method: 'POST', body: {} }) !== true) throw new Error('Esta cuenta no es administradora.');
  $('#login').hidden = true; $('#panel').hidden = false; aviso('');
  // Sin pestañas hasta tener los datos: así no se publica un formulario vacío
  $('#vista').replaceChildren(el('h2', { textContent: 'Hola, bienvenido a Lutheria Stolas' }), el('p', { textContent: 'Cargando tus datos…' }));
  try { await datos; formularios(); pintarVista(); }
  catch (e) { aviso(e.message); $('#vista').append(boton('Reintentar', () => entrar().catch(x => aviso(x.message)), 'oro')); }
}
function olvidar() { API.token = null; try { sessionStorage.removeItem('token'); } catch {} }
$('#salir').onclick = async () => {
  await API.pedir('/auth/v1/logout?scope=local', { method: 'POST' }).catch(() => {});
  olvidar(); location.reload();
};
alEnviar('#login', async f => {
  API.token = null;
  const s = await API.pedir('/auth/v1/token?grant_type=password', { method: 'POST', body: Object.fromEntries(new FormData(f)) });
  API.token = s.access_token;
  try { sessionStorage.setItem('token', API.token); } catch {}
  f.reset();
  try { await entrar(); } catch (x) { olvidar(); throw x; }
});
if (!API.lista) aviso(FALTA);
else if (API.token) entrar().catch(e => { olvidar(); aviso(e.message); });
