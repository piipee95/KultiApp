// Entrega enlaces temporales a las fotos de UN pedido, solo a quien tiene su token de seguimiento.
// `publico` consulta el pedido como un visitante (la clave secreta no tiene permiso sobre order_tracking);
// `privado` lee las fotos con la clave secreta, que nunca sale del servidor.
const BUCKET = 'product-photos',
  MAX_FOTOS = 12,
  SEGUNDOS = 3600;
const CARPETA = /^[0-9a-f-]{36}\/orders\/[0-9a-f-]{36}$/;
const CABECERAS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Cache-Control': 'no-store'
};
const json = (status, cuerpo) =>
  new Response(JSON.stringify(cuerpo), {
    status,
    headers: { ...CABECERAS, 'Content-Type': 'application/json' }
  });

export async function atender(req, { publico, privado }) {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CABECERAS });
  if (req.method !== 'POST') return json(405, { error: 'Método no permitido' });
  const token = (await req.json().catch(() => null))?.token;
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) return json(404, { error: 'Enlace no disponible' });
  try {
    // La misma función que usa la página: falla si el token no existe o fue desactivado.
    const { data: pedido, error } = await publico.rpc('order_tracking', { p_token: token });
    if (error || !CARPETA.test(pedido?.photos_folder ?? '')) return json(404, { error: 'Enlace no disponible' });
    const carpeta = pedido.photos_folder,
      fotos = privado.storage.from(BUCKET);
    const lista = await fotos.list(carpeta, { limit: MAX_FOTOS });
    if (lista.error) throw lista.error;
    const rutas = lista.data.filter(f => f.id && !f.name.startsWith('.')).map(f => carpeta + '/' + f.name);
    if (!rutas.length) return json(200, { photos: [] });
    const firmas = await fotos.createSignedUrls(rutas, SEGUNDOS);
    if (firmas.error) throw firmas.error;
    return json(200, { photos: firmas.data.map(f => f.signedUrl).filter(Boolean) });
  } catch (e) {
    console.error('fotos-seguimiento:', e?.message ?? 'error');
    return json(500, { error: 'No se pudieron cargar las fotos' });
  }
}
