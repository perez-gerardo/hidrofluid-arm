import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { PrismaService } from '../src/modules/prisma/prisma.service';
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

    it('TC-COT-02: con tarjeta calcula IGV (18%) y total — 2 x S/100 = S/200 subtotal', async () => {
      const res = await crearCotizacionBase({ metodoPago: 'tarjeta' });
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

    it('TC-COT-14: sin pago con tarjeta no se cobra IGV (efectivo, yape, plin, transferencia)', async () => {
      for (const metodoPago of ['efectivo', 'yape', 'plin', 'transferencia']) {
        const res = await crearCotizacionBase({ metodoPago });
        expect(res.status).toBe(201);
        expect(res.body.datos.igv).toBe(0);
        expect(res.body.datos.total).toBe(200);
      }
    });

    it('TC-COT-15: la vigencia no puede estar en el pasado (400)', async () => {
      const ayer = new Date();
      ayer.setDate(ayer.getDate() - 2);
      const res = await crearCotizacionBase({ validaHasta: ayer.toISOString() });
      expect(res.status).toBe(400);
      expect(res.body.mensaje).toMatch(/anterior a hoy/);
    });

    it('TC-COT-16: un ítem con concepto vacío es rechazado (400)', async () => {
      const res = await crearCotizacionBase({ items: [{ concepto: '', cantidad: 1, precioUnit: 10 }] });
      expect(res.status).toBe(400);
    });

    it('TC-COT-17: no se puede cotizar a un cliente desactivado (400)', async () => {
      const cliente = await request(app.getHttpServer())
        .post('/api/v1/clientes')
        .set(authHeader(adminToken))
        .send({ tipoCliente: 'EMPRESA', nombre: 'Cliente que se desactiva E2E', telefono: '987222333' });
      await request(app.getHttpServer()).delete(`/api/v1/clientes/${cliente.body.datos.id}`).set(authHeader(adminToken));

      const res = await crearCotizacionBase({ clienteId: cliente.body.datos.id });
      expect(res.status).toBe(400);
      expect(res.body.mensaje).toMatch(/desactivado/);
    });
  });

  describe('Numeración y eliminación', () => {
    const correlativo = (numero: string) => Number(numero.split('-')[2]);

    it('TC-COT-18 (regresión): borrar una cotización intermedia no hace que se repita un número', async () => {
      // Con "count + 1" la tercera creación repetía el número de la segunda y fallaba con un 500
      const a = await crearCotizacionBase();
      const b = await crearCotizacionBase();
      const borrada = await request(app.getHttpServer()).delete(`/api/v1/cotizaciones/${a.body.datos.id}`).set(authHeader(adminToken));
      expect(borrada.status).toBe(200);

      const c = await crearCotizacionBase();
      expect(c.status).toBe(201);
      expect(c.body.datos.numero).not.toBe(b.body.datos.numero);
      expect(correlativo(c.body.datos.numero)).toBeGreaterThan(correlativo(b.body.datos.numero));
    });

    it('TC-COT-19: un borrador se puede eliminar sin tener que "enviarlo" al cliente', async () => {
      const cot = await crearCotizacionBase();
      const res = await request(app.getHttpServer()).delete(`/api/v1/cotizaciones/${cot.body.datos.id}`).set(authHeader(adminToken));
      expect(res.status).toBe(200);
      expect(res.body.datos).toEqual({ eliminado: true });
    });

    it('TC-COT-20: una cotización ENVIADA o APROBADA no se puede eliminar (400)', async () => {
      const cot = await crearCotizacionBase();
      const id = cot.body.datos.id;
      await request(app.getHttpServer()).patch(`/api/v1/cotizaciones/${id}/enviar`).set(authHeader(adminToken));
      expect((await request(app.getHttpServer()).delete(`/api/v1/cotizaciones/${id}`).set(authHeader(adminToken))).status).toBe(400);

      await request(app.getHttpServer()).patch(`/api/v1/cotizaciones/${id}/aprobar`).set(authHeader(adminToken));
      expect((await request(app.getHttpServer()).delete(`/api/v1/cotizaciones/${id}`).set(authHeader(adminToken))).status).toBe(400);
    });

    it('TC-COT-21: una cotización RECHAZADA se puede reabrir como borrador y volver a enviar', async () => {
      const cot = await crearCotizacionBase();
      const id = cot.body.datos.id;
      await request(app.getHttpServer()).patch(`/api/v1/cotizaciones/${id}/enviar`).set(authHeader(adminToken));
      await request(app.getHttpServer()).patch(`/api/v1/cotizaciones/${id}/rechazar`).set(authHeader(adminToken));

      const reabierta = await request(app.getHttpServer()).patch(`/api/v1/cotizaciones/${id}/reabrir`).set(authHeader(adminToken));
      expect(reabierta.body.datos.estado).toBe('BORRADOR');
      const enviada = await request(app.getHttpServer()).patch(`/api/v1/cotizaciones/${id}/enviar`).set(authHeader(adminToken));
      expect(enviada.body.datos.estado).toBe('ENVIADA');
    });
  });

  describe('Vencimiento y renovación', () => {
    /** Crea una cotización ENVIADA y le adelanta el vencimiento, como si hubieran pasado los días */
    async function crearEnviadaVencida() {
      const cot = await crearCotizacionBase();
      const id = cot.body.datos.id as string;
      await request(app.getHttpServer()).patch(`/api/v1/cotizaciones/${id}/enviar`).set(authHeader(adminToken));
      const hace3Dias = new Date();
      hace3Dias.setDate(hace3Dias.getDate() - 3);
      await app.get(PrismaService).cotizacion.update({ where: { id }, data: { validaHasta: hace3Dias } });
      return id;
    }

    it('TC-COT-22 (regresión): una cotización ENVIADA cuya vigencia pasó aparece como VENCIDA (antes el filtro "Vencidas" siempre estaba vacío)', async () => {
      const id = await crearEnviadaVencida();
      const lista = await request(app.getHttpServer()).get('/api/v1/cotizaciones').set(authHeader(adminToken));
      const encontrada = lista.body.datos.find((c: { id: string }) => c.id === id);
      expect(encontrada.estado).toBe('VENCIDA');
    });

    it('TC-COT-23: una cotización vencida no se puede aprobar hasta renovarla', async () => {
      const id = await crearEnviadaVencida();
      const res = await request(app.getHttpServer()).patch(`/api/v1/cotizaciones/${id}/aprobar`).set(authHeader(adminToken));
      expect(res.status).toBe(400);
      expect(res.body.mensaje).toMatch(/venció/);
    });

    it('TC-COT-24: renovar una VENCIDA la devuelve a ENVIADA con vigencia nueva y permite aprobarla', async () => {
      const id = await crearEnviadaVencida();
      await request(app.getHttpServer()).get('/api/v1/cotizaciones').set(authHeader(adminToken)); // la marca VENCIDA

      const renovada = await request(app.getHttpServer()).patch(`/api/v1/cotizaciones/${id}/renovar`).set(authHeader(adminToken)).send({ dias: 10 });
      expect(renovada.status).toBe(200);
      expect(renovada.body.datos.estado).toBe('ENVIADA');
      expect(new Date(renovada.body.datos.validaHasta).getTime()).toBeGreaterThan(Date.now());

      const aprobada = await request(app.getHttpServer()).patch(`/api/v1/cotizaciones/${id}/aprobar`).set(authHeader(adminToken));
      expect(aprobada.status).toBe(200);
      expect(aprobada.body.datos.estado).toBe('APROBADA');
    });

    it('TC-COT-25: solo se renueva lo que está VENCIDA, y los días tienen un máximo (400)', async () => {
      const cot = await crearCotizacionBase();
      const id = cot.body.datos.id;
      expect((await request(app.getHttpServer()).patch(`/api/v1/cotizaciones/${id}/renovar`).set(authHeader(adminToken))).status).toBe(400);
      expect((await request(app.getHttpServer()).patch(`/api/v1/cotizaciones/${id}/renovar`).set(authHeader(adminToken)).send({ dias: 500 })).status).toBe(400);
    });

    it('TC-COT-26: una vencida se puede eliminar', async () => {
      const id = await crearEnviadaVencida();
      await request(app.getHttpServer()).get('/api/v1/cotizaciones').set(authHeader(adminToken)); // la marca VENCIDA
      const res = await request(app.getHttpServer()).delete(`/api/v1/cotizaciones/${id}`).set(authHeader(adminToken));
      expect(res.status).toBe(200);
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

    it('TC-COT-10: editar ítems en BORRADOR recalcula subtotal/igv/total y conserva el IGV de la tarjeta', async () => {
      const cot = await crearCotizacionBase({ metodoPago: 'tarjeta' });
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

    it('TC-COT-27 (regresión): cambiar solo el método de pago recalcula el IGV (efectivo → tarjeta → yape)', async () => {
      const cot = await crearCotizacionBase({ metodoPago: 'efectivo' });
      const id = cot.body.datos.id;
      expect(cot.body.datos.igv).toBe(0);

      const conTarjeta = await request(app.getHttpServer()).patch(`/api/v1/cotizaciones/${id}`).set(authHeader(adminToken)).send({ metodoPago: 'tarjeta' });
      expect(conTarjeta.body.datos.igv).toBe(36);
      expect(conTarjeta.body.datos.total).toBe(236);

      const conYape = await request(app.getHttpServer()).patch(`/api/v1/cotizaciones/${id}`).set(authHeader(adminToken)).send({ metodoPago: 'yape' });
      expect(conYape.body.datos.igv).toBe(0);
      expect(conYape.body.datos.total).toBe(200);
    });

    it('TC-COT-28 (regresión): editar la fecha de vencimiento de un borrador funciona (se convierte a fecha, no se pasa como texto)', async () => {
      const cot = await crearCotizacionBase();
      const nueva = new Date();
      nueva.setDate(nueva.getDate() + 30);
      const res = await request(app.getHttpServer())
        .patch(`/api/v1/cotizaciones/${cot.body.datos.id}`)
        .set(authHeader(adminToken))
        .send({ validaHasta: nueva.toISOString().slice(0, 10) }); // solo fecha, sin hora
      expect(res.status).toBe(200);
      expect(res.body.datos.validaHasta.slice(0, 10)).toBe(nueva.toISOString().slice(0, 10));
    });
  });

  describe('Forma de los errores', () => {
    it('TC-COT-29: un JSON mal formado devuelve 400 con "mensaje", no un 500', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/cotizaciones')
        .set(authHeader(adminToken))
        .set('Content-Type', 'application/json')
        .send('{"clienteId": ');
      expect(res.status).toBe(400);
      expect(typeof res.body.mensaje).toBe('string');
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
