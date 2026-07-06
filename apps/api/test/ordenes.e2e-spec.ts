import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { createTestApp, loginAs, authHeader } from './utils/test-app';

describe('Ordenes de Trabajo (e2e)', () => {
  let app: INestApplication;
  let adminToken: string;
  let tecnicoToken: string; // tecnico.e2e
  let tecnico2Token: string; // tecnico2.e2e
  let tecnicoId: string;
  let tecnico2Id: string;
  let clienteId: string;

  beforeAll(async () => {
    app = await createTestApp();
    adminToken = await loginAs(app, 'admin.e2e@hidrofluid.com');
    tecnicoToken = await loginAs(app, 'tecnico.e2e@hidrofluid.com');
    tecnico2Token = await loginAs(app, 'tecnico2.e2e@hidrofluid.com');

    const perfilTecnico = await request(app.getHttpServer()).get('/api/v1/auth/perfil').set(authHeader(tecnicoToken));
    tecnicoId = perfilTecnico.body.datos.id;
    const perfilTecnico2 = await request(app.getHttpServer()).get('/api/v1/auth/perfil').set(authHeader(tecnico2Token));
    tecnico2Id = perfilTecnico2.body.datos.id;

    const cliente = await request(app.getHttpServer())
      .post('/api/v1/clientes')
      .set(authHeader(adminToken))
      .send({ tipoCliente: 'EMPRESA', nombre: 'Cliente OT E2E', telefono: '987111222' });
    clienteId = cliente.body.datos.id;
  });

  afterAll(async () => {
    await app.close();
  });

  async function crearCotizacionAprobada() {
    const validaHasta = new Date();
    validaHasta.setDate(validaHasta.getDate() + 15);
    const cot = await request(app.getHttpServer())
      .post('/api/v1/cotizaciones')
      .set(authHeader(adminToken))
      .send({
        clienteId,
        descripcion: 'Servicio para OT E2E',
        items: [{ concepto: 'Mano de obra', cantidad: 1, precioUnit: 80 }],
        validaHasta: validaHasta.toISOString(),
      });
    const id = cot.body.datos.id;
    await request(app.getHttpServer()).patch(`/api/v1/cotizaciones/${id}/enviar`).set(authHeader(adminToken));
    await request(app.getHttpServer()).patch(`/api/v1/cotizaciones/${id}/aprobar`).set(authHeader(adminToken));
    return id;
  }

  function crearOrdenDto(cotizacionId: string, overrides: Record<string, unknown> = {}) {
    return {
      cotizacionId,
      tecnicoId,
      prioridad: 'MEDIA',
      problemaReportado: 'Hidrolavadora no enciende',
      fechaInicio: new Date().toISOString(),
      ...overrides,
    };
  }

  describe('POST /ordenes — creación', () => {
    it('TC-OT-01: no se puede crear OT desde una cotización BORRADOR', async () => {
      const validaHasta = new Date();
      validaHasta.setDate(validaHasta.getDate() + 15);
      const cot = await request(app.getHttpServer())
        .post('/api/v1/cotizaciones')
        .set(authHeader(adminToken))
        .send({ clienteId, descripcion: 'x', items: [{ concepto: 'x', cantidad: 1, precioUnit: 1 }], validaHasta: validaHasta.toISOString() });

      const res = await request(app.getHttpServer())
        .post('/api/v1/ordenes')
        .set(authHeader(adminToken))
        .send(crearOrdenDto(cot.body.datos.id));
      expect(res.status).toBe(400);
    });

    it('TC-OT-02: crea OT desde cotización APROBADA y la marca CONVERTIDA_OT', async () => {
      const cotId = await crearCotizacionAprobada();
      const res = await request(app.getHttpServer())
        .post('/api/v1/ordenes')
        .set(authHeader(adminToken))
        .send(crearOrdenDto(cotId));

      expect(res.status).toBe(201);
      expect(res.body.datos.numero).toMatch(/^OT-\d{4}-\d{3}$/);
      expect(res.body.datos.estado).toBe('PENDIENTE');

      const cot = await request(app.getHttpServer())
        .get(`/api/v1/cotizaciones/${cotId}`)
        .set(authHeader(adminToken));
      expect(cot.body.datos.estado).toBe('CONVERTIDA_OT');
    });

    it('TC-OT-03: no se puede crear una segunda OT para la misma cotización', async () => {
      const cotId = await crearCotizacionAprobada();
      await request(app.getHttpServer()).post('/api/v1/ordenes').set(authHeader(adminToken)).send(crearOrdenDto(cotId));

      const segunda = await request(app.getHttpServer())
        .post('/api/v1/ordenes')
        .set(authHeader(adminToken))
        .send(crearOrdenDto(cotId));
      expect(segunda.status).toBe(400);
    });

    it('TC-OT-04: técnico inexistente devuelve 404', async () => {
      const cotId = await crearCotizacionAprobada();
      const res = await request(app.getHttpServer())
        .post('/api/v1/ordenes')
        .set(authHeader(adminToken))
        .send(crearOrdenDto(cotId, { tecnicoId: 'no-existe' }));
      expect(res.status).toBe(404);
    });

    it('TC-OT-05 (regresión): 3 OTs creadas en paralelo desde 3 cotizaciones distintas obtienen números únicos', async () => {
      const cotIds = await Promise.all([crearCotizacionAprobada(), crearCotizacionAprobada(), crearCotizacionAprobada()]);
      const resultados = await Promise.all(
        cotIds.map((cotId) =>
          request(app.getHttpServer()).post('/api/v1/ordenes').set(authHeader(adminToken)).send(crearOrdenDto(cotId)),
        ),
      );
      resultados.forEach((r) => expect(r.status).toBe(201));
      const numeros = resultados.map((r) => r.body.datos.numero);
      expect(new Set(numeros).size).toBe(numeros.length); // sin duplicados
    });
  });

  describe('RBAC de técnico', () => {
    it('TC-OT-06: TECNICO no puede listar todas las OTs (endpoint reservado a ADMIN/GERENTE)', async () => {
      const res = await request(app.getHttpServer()).get('/api/v1/ordenes').set(authHeader(tecnicoToken));
      expect(res.status).toBe(403);
    });

    it('TC-OT-07: GET /ordenes/mis-ordenes devuelve solo las OTs del técnico autenticado', async () => {
      const cotId = await crearCotizacionAprobada();
      await request(app.getHttpServer())
        .post('/api/v1/ordenes')
        .set(authHeader(adminToken))
        .send(crearOrdenDto(cotId, { tecnicoId }));

      const res = await request(app.getHttpServer()).get('/api/v1/ordenes/mis-ordenes').set(authHeader(tecnicoToken));
      expect(res.status).toBe(200);
      expect(res.body.datos.every((o: { tecnicoId: string }) => o.tecnicoId === tecnicoId)).toBe(true);
    });

    it('TC-OT-08: un técnico no puede ver la OT de otro técnico (403)', async () => {
      const cotId = await crearCotizacionAprobada();
      const orden = await request(app.getHttpServer())
        .post('/api/v1/ordenes')
        .set(authHeader(adminToken))
        .send(crearOrdenDto(cotId, { tecnicoId: tecnico2Id }));

      const res = await request(app.getHttpServer())
        .get(`/api/v1/ordenes/${orden.body.datos.id}`)
        .set(authHeader(tecnicoToken)); // tecnico.e2e intenta ver la OT de tecnico2.e2e
      expect(res.status).toBe(403);
    });

    it('TC-OT-09: un técnico SÍ puede ver y editar su propia OT', async () => {
      const cotId = await crearCotizacionAprobada();
      const orden = await request(app.getHttpServer())
        .post('/api/v1/ordenes')
        .set(authHeader(adminToken))
        .send(crearOrdenDto(cotId, { tecnicoId }));

      const ver = await request(app.getHttpServer())
        .get(`/api/v1/ordenes/${orden.body.datos.id}`)
        .set(authHeader(tecnicoToken));
      expect(ver.status).toBe(200);

      const editar = await request(app.getHttpServer())
        .patch(`/api/v1/ordenes/${orden.body.datos.id}`)
        .set(authHeader(tecnicoToken))
        .send({ diagnostico: 'Motor con cortocircuito' });
      expect(editar.status).toBe(200);
      expect(editar.body.datos.diagnostico).toBe('Motor con cortocircuito');
    });

    it('TC-OT-10: un técnico NO puede cancelar una OT (ni la suya)', async () => {
      const cotId = await crearCotizacionAprobada();
      const orden = await request(app.getHttpServer())
        .post('/api/v1/ordenes')
        .set(authHeader(adminToken))
        .send(crearOrdenDto(cotId, { tecnicoId }));

      const res = await request(app.getHttpServer())
        .patch(`/api/v1/ordenes/${orden.body.datos.id}`)
        .set(authHeader(tecnicoToken))
        .send({ estado: 'CANCELADA' });
      expect(res.status).toBe(403);
    });

    it('TC-OT-11: ADMIN sí puede cancelar una OT', async () => {
      const cotId = await crearCotizacionAprobada();
      const orden = await request(app.getHttpServer())
        .post('/api/v1/ordenes')
        .set(authHeader(adminToken))
        .send(crearOrdenDto(cotId, { tecnicoId }));

      const res = await request(app.getHttpServer())
        .patch(`/api/v1/ordenes/${orden.body.datos.id}`)
        .set(authHeader(adminToken))
        .send({ estado: 'CANCELADA' });
      expect(res.status).toBe(200);
      expect(res.body.datos.estado).toBe('CANCELADA');
    });

    it('TC-OT-16 (regresión seguridad): un técnico NO puede reasignar su propia OT a otro técnico', async () => {
      const cotId = await crearCotizacionAprobada();
      const orden = await request(app.getHttpServer())
        .post('/api/v1/ordenes')
        .set(authHeader(adminToken))
        .send(crearOrdenDto(cotId, { tecnicoId }));

      const res = await request(app.getHttpServer())
        .patch(`/api/v1/ordenes/${orden.body.datos.id}`)
        .set(authHeader(tecnicoToken))
        .send({ tecnicoId: tecnico2Id });
      expect(res.status).toBe(403);

      const sinCambios = await request(app.getHttpServer())
        .get(`/api/v1/ordenes/${orden.body.datos.id}`)
        .set(authHeader(adminToken));
      expect(sinCambios.body.datos.tecnicoId).toBe(tecnicoId); // no se reasignó
    });

    it('TC-OT-17 (regresión seguridad): un técnico NO puede fijar el costo ejecutado de su propia OT', async () => {
      const cotId = await crearCotizacionAprobada();
      const orden = await request(app.getHttpServer())
        .post('/api/v1/ordenes')
        .set(authHeader(adminToken))
        .send(crearOrdenDto(cotId, { tecnicoId }));

      const res = await request(app.getHttpServer())
        .patch(`/api/v1/ordenes/${orden.body.datos.id}`)
        .set(authHeader(tecnicoToken))
        .send({ costoEjecutado: 0.01 });
      expect(res.status).toBe(403);
    });

    it('TC-OT-19 (regresión funcional): un técnico SÍ puede guardar su diagnóstico y completar su propia OT enviando tecnicoId sin cambios (como hace el modal real)', async () => {
      const cotId = await crearCotizacionAprobada();
      const orden = await request(app.getHttpServer())
        .post('/api/v1/ordenes')
        .set(authHeader(adminToken))
        .send(crearOrdenDto(cotId, { tecnicoId }));
      const ordenId = orden.body.datos.id;

      // El modal de detalle del frontend siempre envía tecnicoId precargado con el valor actual,
      // sin importar si el usuario lo cambió — no debe bloquear al técnico por eso.
      const guardado = await request(app.getHttpServer())
        .patch(`/api/v1/ordenes/${ordenId}`)
        .set(authHeader(tecnicoToken))
        .send({ tecnicoId, diagnostico: 'Falla en el motor', estado: 'EN_PROCESO' });
      expect(guardado.status).toBe(200);
      expect(guardado.body.datos.diagnostico).toBe('Falla en el motor');

      const completada = await request(app.getHttpServer())
        .patch(`/api/v1/ordenes/${ordenId}`)
        .set(authHeader(tecnicoToken))
        .send({ tecnicoId, estado: 'COMPLETADA', trabajoRealizado: 'Se reparó el motor' });
      expect(completada.status).toBe(200);
      expect(completada.body.datos.estado).toBe('COMPLETADA');
    });

    it('TC-OT-20 (regresión funcional): nadie puede reabrir una OT ya completada o cancelada', async () => {
      const cotId = await crearCotizacionAprobada();
      const orden = await request(app.getHttpServer())
        .post('/api/v1/ordenes')
        .set(authHeader(adminToken))
        .send(crearOrdenDto(cotId, { tecnicoId }));
      const ordenId = orden.body.datos.id;

      await request(app.getHttpServer())
        .patch(`/api/v1/ordenes/${ordenId}`)
        .set(authHeader(adminToken))
        .send({ estado: 'COMPLETADA', trabajoRealizado: 'Listo' });

      const reapertura = await request(app.getHttpServer())
        .patch(`/api/v1/ordenes/${ordenId}`)
        .set(authHeader(adminToken))
        .send({ estado: 'EN_PROCESO' });
      expect(reapertura.status).toBe(400);
    });

    it('TC-OT-18 (regresión seguridad): fechaFin la fija el servidor al completar, ignorando cualquier valor enviado por el cliente', async () => {
      const cotId = await crearCotizacionAprobada();
      const orden = await request(app.getHttpServer())
        .post('/api/v1/ordenes')
        .set(authHeader(adminToken))
        .send(crearOrdenDto(cotId, { tecnicoId }));

      const fechaFalsa = new Date('2020-01-01T00:00:00.000Z').toISOString();
      const res = await request(app.getHttpServer())
        .patch(`/api/v1/ordenes/${orden.body.datos.id}`)
        .set(authHeader(tecnicoToken))
        .send({ estado: 'COMPLETADA', trabajoRealizado: 'Listo', fechaFin: fechaFalsa });

      expect(res.status).toBe(200);
      expect(res.body.datos.fechaFin).not.toBe(fechaFalsa);
      expect(new Date(res.body.datos.fechaFin).getFullYear()).toBe(new Date().getFullYear());
    });
  });

  describe('Cierre de OT y efectos colaterales', () => {
    it('TC-OT-12: al completar una OT se genera automáticamente un borrador de marketing (evento ot.completada)', async () => {
      const cotId = await crearCotizacionAprobada();
      const orden = await request(app.getHttpServer())
        .post('/api/v1/ordenes')
        .set(authHeader(adminToken))
        .send(crearOrdenDto(cotId, { tecnicoId }));
      const ordenId = orden.body.datos.id;

      const completada = await request(app.getHttpServer())
        .patch(`/api/v1/ordenes/${ordenId}`)
        .set(authHeader(adminToken))
        .send({ estado: 'COMPLETADA', trabajoRealizado: 'Cambio de sellos y calibración' });
      expect(completada.status).toBe(200);
      expect(completada.body.datos.estado).toBe('COMPLETADA');

      // El listener @OnEvent corre fuera del ciclo de la request — se espera con reintentos cortos
      let encontrado = false;
      for (let intento = 0; intento < 10 && !encontrado; intento++) {
        await new Promise((r) => setTimeout(r, 300));
        const marketing = await request(app.getHttpServer()).get('/api/v1/marketing').set(authHeader(adminToken));
        encontrado = marketing.body.datos.some((c: { ordenId: string }) => c.ordenId === ordenId);
      }
      expect(encontrado).toBe(true);
    }, 15000);
  });

  describe('Imágenes de OT', () => {
    it('TC-OT-13: subir imagen con mimetype no soportado devuelve 400', async () => {
      const cotId = await crearCotizacionAprobada();
      const orden = await request(app.getHttpServer())
        .post('/api/v1/ordenes')
        .set(authHeader(adminToken))
        .send(crearOrdenDto(cotId, { tecnicoId }));

      const res = await request(app.getHttpServer())
        .post(`/api/v1/ordenes/${orden.body.datos.id}/imagenes`)
        .set(authHeader(adminToken))
        .attach('file', Buffer.from('contenido de texto plano'), { filename: 'archivo.txt', contentType: 'text/plain' });
      expect(res.status).toBe(400);
    });

    it('TC-OT-14: subir imagen válida sin Cloudinary configurado devuelve 400 explicativo (no 500)', async () => {
      const cotId = await crearCotizacionAprobada();
      const orden = await request(app.getHttpServer())
        .post('/api/v1/ordenes')
        .set(authHeader(adminToken))
        .send(crearOrdenDto(cotId, { tecnicoId }));

      // PNG mínimo válido (1x1) — el formato sí pasa la validación de mimetype
      const pngMinimo = Buffer.from(
        '89504e470d0a1a0a0000000d49484452000000010000000108020000009077053d0000000a4944415478da6364000001000001a5273f8e0000000049454e44ae426082',
        'hex',
      );
      const res = await request(app.getHttpServer())
        .post(`/api/v1/ordenes/${orden.body.datos.id}/imagenes`)
        .set(authHeader(adminToken))
        .attach('file', pngMinimo, { filename: 'foto.png', contentType: 'image/png' });

      expect(res.status).toBe(400); // Cloudinary no configurado en el entorno de pruebas
      expect(JSON.stringify(res.body).toLowerCase()).toContain('cloudinary');
    });

    it('TC-OT-15: técnico no puede subir foto a una OT que no es suya', async () => {
      const cotId = await crearCotizacionAprobada();
      const orden = await request(app.getHttpServer())
        .post('/api/v1/ordenes')
        .set(authHeader(adminToken))
        .send(crearOrdenDto(cotId, { tecnicoId: tecnico2Id }));

      const res = await request(app.getHttpServer())
        .post(`/api/v1/ordenes/${orden.body.datos.id}/imagenes`)
        .set(authHeader(tecnicoToken))
        .attach('file', Buffer.from('x'), { filename: 'foto.png', contentType: 'image/png' });
      expect(res.status).toBe(403);
    });
  });
});
