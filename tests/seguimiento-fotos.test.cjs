const assert = require('node:assert/strict'),
  path = require('node:path'),
  { pathToFileURL } = require('node:url');
// V5.6.1: la función entrega las fotos de un pedido solo con su token de seguimiento.
const T = 'a'.repeat(64),
  W = '11111111-1111-1111-1111-111111111111',
  O = '22222222-2222-2222-2222-222222222222';
const foto = name => ({ id: 'x', name });
function base({ carpeta = W + '/orders/' + O, lista = [foto('a.jpg')], falla } = {}) {
  const llamadas = [];
  return {
    llamadas,
    // Cada cliente ofrece solo lo que su clave puede hacer en la base real.
    publico: {
      rpc: async (n, a) => {
        llamadas.push([n, a.p_token]);
        return a.p_token === T
          ? { data: { photos_folder: carpeta, total: 9990 }, error: null }
          : { data: null, error: new Error('no') };
      }
    },
    privado: {
      storage: {
        from: b => ({
          list: async (c, o) => {
            llamadas.push(['list', b, c, o.limit]);
            return falla ? { data: null, error: new Error('detalle interno') } : { data: lista, error: null };
          },
          createSignedUrls: async (r, s) => {
            llamadas.push(['firmar', r, s]);
            return { data: r.map(x => ({ signedUrl: 'https://s/' + x })), error: null };
          }
        })
      }
    }
  };
}
async function test() {
  const { atender } = await import(
    pathToFileURL(path.join(__dirname, '../supabase/functions/fotos-seguimiento/atender.js')).href
  );
  const pedir = async (db, body, method = 'POST') => {
    const r = await atender(new Request('https://f/x', { method, body: method === 'POST' ? body : undefined }), db);
    return { status: r.status, headers: r.headers, body: await r.json().catch(() => null) };
  };
  let db = base({ lista: [foto('a.jpg'), foto('.emptyFolderPlaceholder'), { id: null, name: 'carpeta' }] });
  let r = await pedir(db, JSON.stringify({ token: T, photos_folder: W + '/orders/otro', p: 'x' }));
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, { photos: ['https://s/' + W + '/orders/' + O + '/a.jpg'] }, 'solo su foto y nada más del pedido');
  assert.deepEqual(db.llamadas[1], ['list', 'product-photos', W + '/orders/' + O, 12], 'la carpeta sale de la base, no del visitante');
  assert.equal(db.llamadas[2][2], 3600);
  assert.equal(r.headers.get('cache-control'), 'no-store');
  // Token con forma inválida: ni siquiera consulta la base.
  for (const body of ['', '{', '{}', 'null', '{"token":123}', JSON.stringify({ token: T + 'a' }), JSON.stringify({ token: [T] })]) {
    db = base();
    assert.equal((await pedir(db, body)).status, 404, body);
    assert.equal(db.llamadas.length, 0);
  }
  // Token desactivado o carpeta inesperada: no toca Storage.
  db = base();
  assert.equal((await pedir(db, JSON.stringify({ token: 'b'.repeat(64) }))).status, 404);
  assert.equal(db.llamadas.length, 1);
  for (const carpeta of [null, '', W, W + '/orders/', W + '/orders/../x']) {
    db = base({ carpeta });
    assert.equal((await pedir(db, JSON.stringify({ token: T }))).status, 404);
    assert.equal(db.llamadas.length, 1);
  }
  assert.deepEqual((await pedir(base({ lista: [] }), JSON.stringify({ token: T }))).body, { photos: [] });
  // Una falla interna no se le cuenta al visitante.
  const error = console.error;
  console.error = () => {};
  r = await pedir(base({ falla: true }), JSON.stringify({ token: T }));
  console.error = error;
  assert.equal(r.status, 500);
  assert.doesNotMatch(JSON.stringify(r.body), /interno/);
  r = await pedir(base(), null, 'OPTIONS');
  assert.equal(r.status, 204);
  assert.match(r.headers.get('access-control-allow-headers'), /apikey/);
  assert.equal((await pedir(base(), null, 'GET')).status, 405);
  console.log('PASS V5.6.1: fotos del pedido solo con su token, carpeta desde la base, sin filtrar errores.');
}
test().catch(e => {
  console.error(e);
  process.exit(1);
});
