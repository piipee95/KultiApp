import { createClient } from 'npm:@supabase/supabase-js@2.117.2';
import { atender } from './atender.js';
// Supabase entrega estas variables a la función; no hay que crear ni guardar ninguna clave.
const cliente = (variable: string) => {
  const claves = JSON.parse(Deno.env.get(variable) || '{}');
  const clave = claves.default ?? Object.values(claves)[0];
  if (!clave) throw new Error('Falta ' + variable);
  return createClient(Deno.env.get('SUPABASE_URL')!, clave, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
};
const db = { publico: cliente('SUPABASE_PUBLISHABLE_KEYS'), privado: cliente('SUPABASE_SECRET_KEYS') };
Deno.serve((req: Request) => atender(req, db));
