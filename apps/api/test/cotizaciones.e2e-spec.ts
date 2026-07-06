import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { createTestApp, loginAs, authHeader, binaryParser } from './utils/test-app';

describe('Cotizaciones (e2e)', () => {
  let app: INestApplication;
  let adminToken: string;
  let tecnicoToken: string;
  let clienteId: string;

  beforeAll(async () => {
    app = await createTestApp();
    adminToken = await loginAs(app, 'admin.e2e@hidrofluid.com');
    tecnicoToken = await loginAs(app, 'tecnico.e2e@hidrofluid.com');

    const cliente = await request(app.getHttpServer())
      .post('/api/v1/clientes')
      .set(authHeader(adminToken))
      .send({ tipoCliente: 'EMPRESA', nombre: 'Cliente Cotizaciones E2E', telefono: '987000111' });
    clienteId = cliente.body.datos.id;
  });

  afterAll(async () => {
    await app.close();
  });

  function crearCotizacionBase(overrides: Record<string, unknown> = {}) {
    const validaHasta = new Date();
    validaHasta.setDate(validaHasta.getDate() + 15);
    return request(app.getHttpServer())
      .post('/api/v1/cotizaciones')
      .set(authHeader(adminToken))
      .send({
        clienteId,
        descripcion: 'Mantenimiento de hidrolavadora industrial',
        items: [{ concepto: 'Repuestos', cantidad: 2, precioUnit: 100 }],
        validaHasta: validaHasta.toISOString(),
        ...overrides,
      });
  }

  describe('POST /cotizaciones', () => {
    it('TC-COT-01: TECNICO no tiene acceso (403)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/cotizaciones')
        .set(authHeader(tecnicoToken))
        .send({ clienteId, descripcion: 'x', items: [], validaHasta: new Date().toISOString() });
      expect(res.status).toBe(403);
    });

    it('TC-COT-02: calcula IGV (18%) y total correctamente — 2 x S/100 = S/200 subtotal', async () => {
      const res = await crearCotizacionBase();
      expect(res.status).toBe(201);
      // ResponseInterceptor convierte Decimal -> Number (normalizarDecimales), no quedan como string
      expect(res.body.datos.subtotal).toBe(200);
      expect(res.body.datos.igv).toBe(36);
      expect(res.body.datos.total).toBe(236);
      expect(res.body.datos.numero).toMatch(/^COT-\d{4}-\d{3}$/);
    });

    it('TC-COT-03: clienteId inexistente devuelve 404', async () => {
      const res = await crearCotizacionBase({ clienteId: 'no-existe' });
      expect(res.status).toBe(404);
    });

    it('TC-COT-04: cantidad negativa es rechazada por el DTO (400)', async () => {
      const res = await crearCotizacionBase({ items: [{ concepto: 'X', cantidad: -1, precioUnit: 10 }] });
      expect(res.status).toBe(400);
    });

    it('TC-COT-05: moneda inválida (distinta de PEN/USD) devuelve 400', async () => {
      const res = await crearCotizacionBase({ moneda: 'EUR' });
      expect(res.status).toBe(400);
    });
  });

  describe('Transiciones de estado', () => {
    it('TC-COT-06: no se puede aprobar una cotización en BORRADOR (solo desde ENVIADA)', async () => {
      const cot = await crearCotizacionBase();
      const res = await request(app.getHttpServer())
        .patch(`/api/v1/cotizaciones/${cot.body.datos.id}/aprobar`)
        .set(authHeader(adminToken));
      expect(res.status).toBe(400);
    });

    it('TC-COT-07: flujo válido BORRADOR -> ENVIADA -> APROBADA', async () => {
      const cot = await crearCotizacionBase();
      const id = cot.body.datos.id;

      const enviada = await request(app.getHttpServer())
        .patch(`/api/v1/cotizaciones/${id}/enviar`)
        .set(authHeader(adminToken));
      expect(enviada.status).toBe(200);
      expect(enviada.body.datos.estado).toBe('ENVIADA');

      const aprobada = await request(app.getHttpServer())
        .patch(`/api/v1/cotizaciones/${id}/aprobar`)
        .set(authHeader(adminToken));
      expect(aprobada.status).toBe(200);
      expect(aprobada.body.datos.estado).toBe('APROBADA');
    });

    it('TC-COT-08: no se puede rechazar una cotización ya APROBADA', async () => {
      const cot = await crearCotizacionBase();
      const id = cot.body.datos.id;
      await request(app.getHttpServer()).patch(`/api/v1/cotizaciones/${id}/enviar`).set(authHeader(adminToken));
      await request(app.getHttpServer()).patch(`/api/v1/cotizaciones/${id}/aprobar`).set(authHeader(adminToken));

      const rechazo = await request(app.getHttpServer())
        .patch(`/api/v1/cotizaciones/${id}/rechazar`)
        .set(authHeader(adminToken));
      expect(rechazo.status).toBe(400);
    });

    it('TC-COT-09: no se pueden editar los ítems de una cotización fuera de BORRADOR', async () => {
      const cot = await crearCotizacionBase();
      const id = cot.body.datos.id;
      await request(app.getHttpServer()).patch(`/api/v1/cotizaciones/${id}/enviar`).set(authHeader(adminToken));

      const res = await request(app.getHttpServer())
        .patch(`/api/v1/cotizaciones/${id}`)
        .set(authHeader(adminToken))
        .send({ descripcion: 'Intento de editar ya enviada' });
      expect(res.status).toBe(400);
    });

    it('TC-COT-10: editar ítems en BORRADOR recalcula subtotal/igv/total', async () => {
      const cot = await crearCotizacionBase();
      const id = cot.body.datos.id;

      const res = await request(app.getHttpServer())
        .patch(`/api/v1/cotizaciones/${id}`)
        .set(authHeader(adminToken))
        .send({ items: [{ concepto: 'Nuevo item', cantidad: 3, precioUnit: 50 }] });

      expect(res.status).toBe(200);
      expect(res.body.datos.subtotal).toBe(150);
      expect(res.body.datos.igv).toBe(27);
      expect(res.body.datos.total).toBe(177);
    });

    it('TC-COT-13 (regresión seguridad): el PATCH genérico no puede saltarse la transición de estado (BORRADOR directo a APROBADA)', async () => {
      const cot = await crearCotizacionBase();
      const id = cot.body.datos.id;

      const res = await request(app.getHttpServer())
        .patch(`/api/v1/cotizaciones/${id}`)
        .set(authHeader(adminToken))
        .send({ estado: 'APROBADA' });

      expect(res.status).toBe(200); // el campo estado se ignora, no rompe la edición de BORRADOR
      expect(res.body.datos.estado).toBe('BORRADOR'); // no cambió — solo enviar()/aprobar()/rechazar() lo hacen
    });
  });

  describe('Documentos (DOCX/PDF)', () => {
    it('TC-COT-11: GET /:id/docx devuelve un .docx válido (ZIP con firma PK)', async () => {
      const cot = await crearCotizacionBase();
      const res = await request(app.getHttpServer())
        .get(`/api/v1/cotizaciones/${cot.body.datos.id}/docx`)
        .set(authHeader(adminToken))
        .buffer()
        .parse(binaryParser);

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('wordprocessingml');
      // Un .docx es un ZIP; los primeros 2 bytes deben ser 'PK'
      expect((res.body as Buffer).subarray(0, 2).toString()).toBe('PK');
    });

    it(
      'TC-COT-12: GET /:id/pdf devuelve un PDF válido (firma %PDF) — usa LibreOffice o MS Word',
      async () => {
        const cot = await crearCotizacionBase();
        const res = await request(app.getHttpServer())
          .get(`/api/v1/cotizaciones/${cot.body.datos.id}/pdf`)
          .set(authHeader(adminToken))
          .buffer()
          .parse(binaryParser);

        expect(res.status).toBe(200);
        expect(res.headers['content-type']).toContain('application/pdf');
        expect((res.body as Buffer).subarray(0, 4).toString()).toBe('%PDF');
      },
      45000,
    );
  });
});
