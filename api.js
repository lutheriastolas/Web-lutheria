// Conexión con Supabase sin librerías
// Acepta la URL aunque se pegue con "/" o "/rest/v1/" al final
const SB_URL = (() => { try { const u = new URL(CONFIG.url.trim()); return u.protocol === 'https:' ? u.origin : ''; } catch { return ''; } })();
const FALTA = 'Falta configurar Supabase en config.js (Project URL y Publishable key). Ver LEEME.md.';
const API = {
  token: (() => { try { return sessionStorage.getItem('token'); } catch { return null; } })(),
  lista: !!(SB_URL && CONFIG.key && !CONFIG.key.startsWith('sb_secret_')),
  async pedir(ruta, { method = 'GET', body, tipo = 'application/json' } = {}) {
    if (!this.lista) throw new Error(FALTA);
    const headers = { apikey: CONFIG.key, Prefer: 'return=representation' };
    if (this.token) headers.Authorization = 'Bearer ' + this.token;
    if (body) headers['Content-Type'] = tipo;
    const r = await fetch(SB_URL + ruta, { method, headers, signal: AbortSignal.timeout(tipo === 'application/json' ? 20000 : 90000),
      body: body && tipo === 'application/json' ? JSON.stringify(body) : body })
      .catch(() => { throw new Error('No hay conexión con Supabase. Revisa internet, la URL y que el proyecto no esté pausado.'); });
    const d = await r.json().catch(() => null);
    if (!r.ok) {
      const m = d?.msg || d?.message || d?.error_description || '';
      if (d?.error_code === 'invalid_credentials' || /invalid login/i.test(m)) throw new Error('Correo o contraseña incorrectos.');
      if (/not confirmed/i.test(m)) throw new Error('La cuenta no está confirmada en Supabase (Auto Confirm User).');
      if (/api key/i.test(m)) throw new Error('La clave de config.js no es válida para este proyecto.');
      if (r.status === 404) throw new Error('Supabase respondió 404: revisa la URL y ejecuta supabase.sql y actualizacion.sql.');
      throw new Error(m || 'Error ' + r.status);
    }
    return d;
  },
  async datos() {
    const [a, items] = await Promise.all([
      this.pedir('/rest/v1/ajustes?id=eq.1&select=data'),
      this.pedir('/rest/v1/items?select=*&order=orden,id')]);
    return { ajustes: a[0]?.data || {}, items };
  }
};
// Aplica colores elegidos en el panel
function pintar(a) {
  for (const c of ['madera', 'crema', 'oro'])
    if (a[c]) document.documentElement.style.setProperty('--' + c, a[c]);
}
// Crea elementos sin insertar HTML (evita inyección de código)
function el(tag, props = {}, ...hijos) {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...hijos.filter(Boolean));
  return n;
}
