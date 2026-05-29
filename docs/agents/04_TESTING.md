# 🧪 TESTING — HIDROFLUID SERVICE AI

## Estrategia de testing por capa

### Tests unitarios (NestJS Services) — Obligatorios para Fase 1
Probar la lógica de negocio aislada de la DB y dependencias externas.
Usar Jest con mocks de Prisma.

```typescript
// clientes.service.spec.ts
describe('ClientesService', () => {
  let service: ClientesService;
  let prisma: DeepMockProxy<PrismaClient>;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [
        ClientesService,
        { provide: PrismaService, useValue: mockDeep<PrismaClient>() },
      ],
    }).compile();

    service = module.get(ClientesService);
    prisma = module.get(PrismaService);
  });

  it('debe crear un cliente empresa correctamente', async () => {
    const dto: CreateClienteDto = {
      tipoCliente: 'EMPRESA',
      nombre: 'Taller ABC',
      ruc: '20123456789',
      telefono: '987654321',
    };

    prisma.cliente.create.mockResolvedValue({ id: 'cuid-1', ...dto, activo: true, createdAt: new Date(), updatedAt: new Date() });

    const result = await service.create(dto);

    expect(result.nombre).toBe('Taller ABC');
    expect(prisma.cliente.create).toHaveBeenCalledWith({ data: expect.objectContaining(dto) });
  });

  it('debe lanzar error si RUC ya existe', async () => {
    prisma.cliente.findUnique.mockResolvedValue({ id: 'existing' } as any);
    await expect(service.create({ ruc: '20123456789' } as any))
      .rejects.toThrow('RUC ya registrado');
  });
});
```

### Tests de integración (E2E) — Para Fase 2
Probar el flujo HTTP completo con base de datos de prueba.

```typescript
// clientes.e2e-spec.ts
describe('Clientes (e2e)', () => {
  let app: INestApplication;
  let jwtToken: string;

  beforeAll(async () => {
    // Usar DB de test (DATABASE_URL_TEST en .env.test)
    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = module.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    await app.init();

    // Login para obtener token
    const res = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'admin@test.com', password: 'Test123!' });
    jwtToken = res.body.data.token;
  });

  it('POST /clientes → crea cliente y devuelve 201', async () => {
    return request(app.getHttpServer())
      .post('/clientes')
      .set('Authorization', `Bearer ${jwtToken}`)
      .send({ tipoCliente: 'EMPRESA', nombre: 'Test SA', telefono: '999888777' })
      .expect(201)
      .expect(res => {
        expect(res.body.data.nombre).toBe('Test SA');
      });
  });

  it('POST /clientes sin auth → 401', () => {
    return request(app.getHttpServer())
      .post('/clientes')
      .send({ nombre: 'Sin auth' })
      .expect(401);
  });

  afterAll(() => app.close());
});
```

## Qué testear en cada módulo (checklist mínimo)

### Auth
- [ ] Login con credenciales correctas → token
- [ ] Login con credenciales incorrectas → 401
- [ ] Endpoint protegido sin token → 401
- [ ] Endpoint protegido con rol incorrecto → 403

### Clientes
- [ ] Crear cliente empresa con RUC
- [ ] Crear cliente persona natural
- [ ] Error si RUC duplicado
- [ ] Buscar por nombre (case insensitive)
- [ ] Soft delete (activo = false)

### Cotizaciones
- [ ] Crear cotización con items
- [ ] Calcular IGV correctamente (18%)
- [ ] No permitir crear OT si cotización no es APROBADA
- [ ] Transición de estados válidas
- [ ] Bloquear transición inválida (ej: CONVERTIDA_OT → BORRADOR)

### OT
- [ ] Técnico solo ve sus OTs
- [ ] Técnico no puede cancelar OT
- [ ] Al marcar COMPLETADA → jobs encolados en BullMQ
- [ ] Subir imagen → URL guardada en DB

## Herramientas
- **Jest** — runner de tests
- **@nestjs/testing** — módulo de testing de NestJS
- **jest-mock-extended** — para mockear Prisma con tipos
- **supertest** — para E2E HTTP
- **Prisma** — `prisma migrate reset --force` para limpiar DB de test

## Comandos
```bash
# Unitarios
npm run test --filter=api

# E2E (requiere Docker con DB de test)
npm run test:e2e --filter=api

# Coverage
npm run test:cov --filter=api
```

## Configuración .env.test
```env
DATABASE_URL="postgresql://hidrofluid:secret@localhost:5432/hidrofluid_test"
JWT_SECRET="test-secret-only"
```
