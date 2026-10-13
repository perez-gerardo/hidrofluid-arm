// Genera public/og-image.jpg (1200x630) para redes sociales a partir del logo y una foto real.
// Uso: node scripts/og.mjs
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');
const ANCHO = 1200;
const ALTO = 630;

const foto = await sharp(join(raiz, 'photos/instalacion-aire.jpg')).resize(480, ALTO, { fit: 'cover', position: 'centre' }).toBuffer();
// El logo original es oscuro sobre transparente: se pasa a blanco
const logoBlanco = await sharp(join(raiz, 'logo.png')).resize({ width: 260 }).modulate({ brightness: 100 }).linear(0, 255).toBuffer();

const texto = Buffer.from(`
<svg width="600" height="330" xmlns="http://www.w3.org/2000/svg">
  <style>
    .t { fill:#ffffff; font:700 38px 'Manrope','Segoe UI',Arial,sans-serif; }
    .s { fill:#9b9b9b; font:500 24px 'Manrope','Segoe UI',Arial,sans-serif; }
  </style>
  <text class="t" x="0" y="40">Servicio técnico de aire</text>
  <text class="t" x="0" y="92">acondicionado, hidrolavadoras</text>
  <text class="t" x="0" y="144">y sistemas eléctricos</text>
  <text class="s" x="0" y="214">Santa Anita, Lima · Cotización por escrito</text>
  <text class="s" x="0" y="250">con factura o boleta</text>
</svg>`);

await sharp({ create: { width: ANCHO, height: ALTO, channels: 3, background: '#000000' } })
  .composite([
    { input: foto, left: ANCHO - 480, top: 0 },
    { input: logoBlanco, left: 64, top: 64 },
    { input: texto, left: 64, top: 190 },
  ])
  .jpeg({ quality: 88 })
  .toFile(join(raiz, 'og-image.jpg'));
console.log('og-image.jpg generado');
