# 🧪 TESTING — HIDROFLUID SERVICE AI

> Este documento describía originalmente un plan de testing aspiracional. Ya no lo es —
> existen 103 pruebas E2E + 30 unitarias, todas pasando. Esta versión apunta a los archivos
> reales y a los comandos reales para correrlas, en vez de ejemplos hipotéticos.

## Estrategia de testing por capa

### Tests unitarios (NestJS Services)
Prueban lógica de negocio aislada de la DB con Prisma mockeado por completo
(`jest-mock-extended`). Viven junto al service como `*.service.spec.ts`. Archivos reales:

```
apps/api/src/common/crypto/secret-crypto.service.spec.ts
apps/api/src/modules/agentes/agentes.service.spec.ts
apps/api/src/modules/cotizaciones/cotizaciones.service.spec.ts
apps/api/src/modules/dashboard/dashboard.service.spec.ts
apps/api/src/modules/marketing/marketing.service.spec.ts
```

Patrón real (ver `cotizaciones.service.spec.ts` completo para más detalle):
```typescript
import { Test, TestingModule } from '@nestjs/testing';
import { DeepMockProxy, mockDeep } from 'jest-mock-extended';
import { PrismaClient } from '@prisma/client';
import { PrismaService } from '@/modules/prisma/prisma.service';
import { CotizacionesService } from './cotizaciones.service';

describe('CotizacionesService — lógica de negocio pura (sin DB real)', () => {
  let service: CotizacionesService;
  let prisma: DeepMockProxy<PrismaClient>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [CotizacionesService, { provide: PrismaService, useValue: mockDeep<PrismaClient>() }],
    }).compile();
    service = module.get(CotizacionesService);
    prisma = module.get(PrismaService);
  });

  it('un ítem simple: 1 x S/100 → subtotal 100, igv 18, total 118', async () => {
    // mockear prisma.$transaction / prisma.<modelo>.<metodo> según lo que el service necesite
    // ...
  });
});
```
**Detalles que importan:** los campos `Decimal` de Prisma llegan como `Decimal` en el tipo pero
como `number` en runtime cuando todo está mockeado — castear con `Number(res.igv)` si TypeScript
se queja. Para mocks de `create`/`update` con tipos de retorno complejos, castear el mock como
`(prisma.modelo.metodo as jest.Mock).mockImplementation(...)` si el tipo inferido de Prisma da problemas.

### Tests E2E (HTTP completo contra una DB de test real)
Viven en `apps/api/test/*.e2e-spec.ts`, uno por módulo:
```
auth.e2e-spec.ts  users.e2e-spec.ts  clientes.e2e-spec.ts  cotizaciones.e2e-spec.ts
ordenes.e2e-spec.ts  marketing.e2e-spec.ts  ia.e2e-spec.ts  dashboard.e2e-spec.ts  agentes.e2e-spec.ts
```

Infraestructura compartida en `apps/api/test/utils/test-app.ts`:
- `createTestApp()` — replica el bootstrap real de `main.ts` (prefijo `/api/v1`, `ValidationPipe`,
  filtros, interceptores) para que el comportamiento en test sea idéntico al de producción.
- `loginAs(app, email)` — hace login contra `/auth/login` y devuelve el JWT.
- `authHeader(token)` — header `Authorization: Bearer <token>` listo para `.set(...)`.
- `binaryParser` — necesario para testear respuestas binarias (DOCX) con supertest:
  `.buffer().parse(binaryParser)`, porque superagent no bufferiza automáticamente
  content-types que no reconoce.

Patrón real (ver cualquier `*.e2e-spec.ts` para el detalle completo):
```typescript
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { createTestApp, loginAs, authHeader } from './utils/test-app';

describe('Cotizaciones (e2e)', () => {
  let app: INestApplication;
  let adminToken: string;

  beforeAll(async () => {
    app = await createTestApp();
    adminToken = await loginAs(app, 'admin.e2e@hidrofluid.com');
  });

  afterAll(async () => { await app.close(); });

  it('TC-COT-02: calcula IGV (18%) y total correctamente', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/cotizaciones')
      .set(authHeader(adminToken))
      .send({ clienteId, descripcion: 'x', items: [...], validaHasta: '...' });
    expect(res.status).toBe(201);
    expect(res.body.datos.subtotal).toBe(200); // número, no string — el interceptor convierte Decimal → Number
  });
});
```

**Convención de nombres de caso:** `TC-<MODULO>-<NN>` (ej. `TC-OT-17`). Los marcados
`(regresión seguridad)` o `(regresión funcional)` documentan un bug real que ya se rompió una vez
— no renumerar ni borrar sin revisar qué protegen.

## Infraestructura de la base de datos de test

- **Usuarios fijos**, sembrados una vez por corrida vía `apps/api/test/global-setup.js`
  (Jest `globalSetup`, NO se repite por archivo): `admin.e2e@hidrofluid.com`,
  `gerente.e2e@hidrofluid.com`, `tecnico.e2e@hidrofluid.com`, `tecnico2.e2e@hidrofluid.com`,
  `inactivo.e2e@hidrofluid.com` — todos con password `Test123!`.
- **`apps/api/.env.test`** apunta a una base separada `hidrofluid_test` (mismo Postgres de
  Docker, puerto 5433) — nunca a `hidrofluid_dev`. `global-setup.js` aborta si
  `DATABASE_URL` no contiene `hidrofluid_test`, como salvaguarda.
- **Resetear antes de cada corrida "oficial"** — los specs usan emails/RUC fijos y no son
  idempotentes entre corridas sin reset. Antes de correr la suite completa para validar algo:
  ```bash
  docker exec hidrofluid_db psql -U hidrofluid -d postgres -c "DROP DATABASE IF EXISTS hidrofluid_test;" -c "CREATE DATABASE hidrofluid_test;"
  cd apps/api && DATABASE_URL="postgresql://hidrofluid:<pass>@localhost:5433/hidrofluid_test" npx prisma migrate deploy --schema ../../packages/database/schema.prisma
  ```
  Sin este reset, una segunda corrida falla con 400 "ya existe" en cualquier test que cree un
  registro con un valor fijo (visto en la práctica: no es un bug del producto, es pisar tus
  propios datos de la corrida anterior).
- **`--runInBand` es obligatorio** (ya configurado en `jest-e2e.json` vía `maxWorkers: 1`) — los
  specs comparten la misma base de datos; correrlos en paralelo causa colisiones de datos.

## Comandos reales
```bash
# Desde apps/api/ — no hay tarea "test"/"test:e2e" en turbo.json todavía, así que
# "npm run test --filter=api" NO funciona desde la raíz. Correr directo con jest:

# Unitarios
npx jest --testPathPattern "\.spec\.ts$"

# E2E (requiere Docker corriendo y la DB de test ya migrada — ver sección anterior)
npx jest --config ./test/jest-e2e.json --runInBand
```
`apps/api/package.json` sí define `"test"` y `"test:e2e"` como scripts npm normales
(`npm run test` / `npm run test:e2e` funcionan parados dentro de `apps/api/`); lo que falta es
agregar `test`/`test:e2e` al `pipeline` de `turbo.json` para poder invocarlos con `--filter` desde
la raíz como el resto de comandos del monorepo.

## Qué cubre hoy la suite (no es un checklist pendiente, es lo que ya existe)
- Auth: login válido/invalido, rate limiting (20 intentos/60s → 429), Guards sin token → 401,
  rol incorrecto → 403.
- RBAC fino por rol en cada módulo, incluyendo los casos negativos que importan: un TECNICO no
  puede cancelar OTs, reasignarlas, fijar `costoEjecutado`, ni ver OTs de otro técnico.
- Transiciones de estado válidas e inválidas (cotizaciones y OTs), incluyendo que un PATCH
  genérico no pueda saltarse `enviar()`/`aprobar()`/`rechazar()`, y que una OT terminal no se
  pueda reabrir.
- Condiciones de carrera reales: creación concurrente de cotizaciones/OTs (numeración duplicada
  bajo `$transaction` sin lock), aprobación de OT completada disparando contenido de marketing
  duplicado.
- `fechaFin` de una OT siempre la fija el servidor, ignorando lo que mande el cliente.
- DOCX de cotizaciones: genera un archivo válido (firma ZIP/PK), usa los totales ya guardados en
  vez de recalcularlos.
- Cifrado de credenciales en `agentes` (AES-256-GCM) y enmascarado de claves al listarlas.

## Si vas a agregar un test nuevo
- Sigue el patrón de numeración `TC-<MODULO>-<NN>` continuando desde el número más alto existente
  en ese archivo — no reutilices ni renumeres los existentes.
- Si el test protege contra un bug que ya pasó (no uno hipotético), etiquétalo
  `(regresión seguridad)` o `(regresión funcional)` y describe el bug en el nombre del `it(...)`.
- Para HTTP en E2E, usa `createTestApp()`/`loginAs()`/`authHeader()` de `test/utils/test-app.ts`
  en vez de reconstruir el bootstrap a mano.
