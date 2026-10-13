// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

// La URL pública se define al publicar (variable SITE_URL); sirve para el sitemap, las etiquetas canónicas y
// la imagen para redes. En desarrollo basta el valor por defecto.
const site = process.env.SITE_URL ?? 'http://localhost:4321';

export default defineConfig({
  site,
  integrations: [sitemap()],
  vite: { plugins: [tailwindcss()] },
});
