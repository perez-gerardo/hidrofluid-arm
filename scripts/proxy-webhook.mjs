/**
 * Filtro para exponer SOLO el webhook de Meta a internet (túnel temporal en desarrollo).
 *
 * Reenvía únicamente /api/v1/webhooks/meta a la API local; cualquier otra ruta (login, clientes, etc.)
 * responde 404, así el túnel no deja entrar al sistema. La firma HMAC de Meta se sigue validando en la API.
 *
 * Uso:  node scripts/proxy-webhook.mjs            (escucha en el puerto 3002 y reenvía a http://localhost:3001)
 *       cloudflared tunnel --url http://localhost:3002
 */
import http from 'node:http';

const PUERTO = Number(process.env.PROXY_PORT ?? 3002);
const DESTINO = { host: 'localhost', port: Number(process.env.API_PORT ?? 3001) };
const PERMITIDA = '/api/v1/webhooks/meta';

http
  .createServer((req, res) => {
    const ruta = (req.url ?? '').split('?')[0];
    if (ruta !== PERMITIDA || !['GET', 'POST'].includes(req.method ?? '')) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      return res.end('No encontrado');
    }
    const salida = http.request({ ...DESTINO, path: req.url, method: req.method, headers: req.headers }, (r) => {
      res.writeHead(r.statusCode ?? 502, r.headers);
      r.pipe(res);
    });
    salida.on('error', () => {
      res.writeHead(502);
      res.end('API no disponible');
    });
    req.pipe(salida);
  })
  .listen(PUERTO, () => console.log(`Filtro de webhook en http://localhost:${PUERTO} → ${DESTINO.host}:${DESTINO.port}${PERMITIDA}`));
