/**
 * Descarga el PDF de cada cotización registrada (generado por la API con pdfmake)
 * en docs/cotizaciones-generadas/. No envía correos.
 *
 * Uso:  node scripts/generar-cotizaciones.mjs
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const API = `${process.env.API_URL ?? 'http://localhost:3001'}/api/v1`;
const SALIDA = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'cotizaciones-generadas');

const slug = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase();

const login = await fetch(`${API}/auth/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: 'admin@hidrofluid.com', password: process.env.ADMIN_PASSWORD ?? 'Admin123!' }),
}).then((r) => r.json());
const auth = { Authorization: `Bearer ${login.datos.accessToken}` };

const cotizaciones = (await fetch(`${API}/cotizaciones`, { headers: auth }).then((r) => r.json())).datos;
mkdirSync(SALIDA, { recursive: true });

for (const c of cotizaciones) {
  const res = await fetch(`${API}/cotizaciones/${c.id}/pdf`, { headers: auth });
  if (!res.ok) {
    console.log(`  ✗ ${c.numero}: HTTP ${res.status}`);
    continue;
  }
  const archivo = `${c.numero}_${slug(c.cliente?.nombre ?? 'cliente')}.pdf`;
  writeFileSync(join(SALIDA, archivo), Buffer.from(await res.arrayBuffer()));
  console.log(`  ✓ ${archivo} · ${c.tipoComprobante.toLowerCase()} · ${c.estado.toLowerCase()}`);
}
console.log(`\n${cotizaciones.length} cotizaciones en ${SALIDA}\n`);
