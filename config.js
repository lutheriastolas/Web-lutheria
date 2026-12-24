// Datos de tu proyecto Supabase (ver LEEME.md).
// Usa SOLO la clave "publishable" (o anon). NUNCA la "secret"/service_role.
const CONFIG = { url: 'https://gsrxazhmpqqncytgabty.supabase.co', key: 'sb_publishable_Ywxy2HAh1F7ra6-ZJO8Vdw_zv5pc9eu' };

// Datos iniciales (se pueden cambiar desde el panel)
const BASE = { nombre: 'Lutheria Stolas', logo: 'logo.webp', portada: 'portada.webp',
  eslogan: 'Laudería artesanal en Tlaxiaco, Oaxaca', whatsapp: '529531616247',
  instagram: 'https://www.instagram.com/lutheria.stolas/',
  facebook: 'https://www.facebook.com/search/top?q=Lutheria%20Stolas' };
// Secciones y textos iniciales (editables en el panel)
const SECCIONES = { promos: 'Promociones', sobre: 'Sobre nosotros', servicios: 'Servicios', galeria: 'Trabajos', catalogo: 'Catálogo',
  testimonios: 'Testimonios', cotizar: 'Cotiza tu reparación', seguimiento: 'Sigue tu reparación', faq: 'Preguntas frecuentes', contacto: 'Contacto' };
Object.assign(BASE, {
  sobre: 'Somos Lutheria Stolas, un taller de laudería artesanal en Tlaxiaco, Oaxaca. Cada instrumento tiene una voz propia y lo trabajamos para cuidarla.',
  mision: 'Reparar, restaurar y cuidar instrumentos con trabajo artesanal y trato honesto.',
  vision: 'Ser un taller de confianza para quienes hacen música en nuestra región.',
  valores: 'Respeto por el instrumento. Paciencia. Honestidad. Cuidado en el detalle.',
  filosofia: 'Antes de intervenir, escuchamos: al instrumento y a quien lo toca.',
  horarios: 'Consulta horarios y disponibilidad por WhatsApp.' });
