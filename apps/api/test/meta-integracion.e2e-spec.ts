import { INestApplication } from '@nestjs/common';
import { createHmac } from 'node:crypto';
import * as request from 'supertest';
import { PrismaClient } from '@prisma/client';
import { createTestApp, loginAs, authHeader } from './utils/test-app';

/**
 * Prueba de punta a punta de todo lo que se activa al poner las claves: Meta (campañas, métricas, leads,
 * Conversions API), WhatsApp Cloud API y Claude. Meta, WhatsApp y Anthropic se simulan sobre `fetch`:
 * lo que se prueba es nuestro código, desde el endpoint hasta la base de datos.
 */
describe('Meta, WhatsApp Cloud y Claude (e2e, con las APIs simuladas)', () => {
  let app: INestApplication;
  let adminToken: string;
  const prisma = new PrismaClient();
  const http = () => request(app.getHttpServer());
  const aleatorio = () => Math.floor(Math.random() * 1e8).toString().padStart(8, '0');
  const sufijo = aleatorio();
  const SECRETO = 'secreto-app-e2e';
  const CAMPANA_A = `C-A-${sufijo}`;
  const CAMPANA_B = `C-B-${sufijo}`;
  const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));
  /** El webhook responde 200 y procesa después: se espera a que el efecto aparezca en la BD */
  const esperarHasta = async (condicion: () => Promise<boolean>, ms = 5000) => {
    const limite = Date.now() + ms;
    while (Date.now() < limite) {
      if (await condicion()) return;
      await espera(100);
    }
  };

  /** Llamadas que hizo el sistema a las APIs externas */
  const llamadas: { metodo: string; url: URL; cuerpo: any }[] = [];
  let fetchSpy: jest.SpyInstance;
  let metaFalla = false;
  const hoy = new Date().toISOString().slice(0, 10);

  const redSimulada = async (entrada: unknown, init?: RequestInit): Promise<Response> => {
    const url = new URL(String(entrada));
    const metodo = init?.method ?? 'GET';
    const cuerpo = init?.body ? JSON.parse(String(init.body)) : undefined;
    llamadas.push({ metodo, url, cuerpo });
    const ok = (datos: unknown) => ({ ok: true, status: 200, json: async () => datos }) as Response;
    const ruta = url.pathname.replace(/^\/v25\.0\//, '');

    if (url.host === 'api.anthropic.com') {
      const esIntencion = String(cuerpo?.system).includes('"intencion"');
      return ok({
        content: [{ type: 'text', text: esIntencion ? '{"intencion": 40, "urgencia": "ALTA", "resumen": "Pide visita para esta semana"}' : 'Con gusto, ¿en qué distrito está y qué modelo de equipo es?' }],
        usage: { input_tokens: 120, output_tokens: 30 },
      });
    }
    if (metaFalla && metodo === 'POST') {
      return { ok: false, status: 400, json: async () => ({ error: { message: 'Campaña inválida', code: 100 } }) } as Response;
    }
    if (url.searchParams.get('fields')?.includes('username')) return ok({ username: 'hidrofluid', name: 'Hidrofluid' });
    if (ruta === 'p1') return ok({ name: 'Hidrofluid Service' });
    if (ruta === 'act_1234567' && metodo === 'GET') return ok({ name: 'Hidrofluid Ads', currency: 'PEN' });
    if (ruta === 'act_1234567/campaigns' && metodo === 'GET') {
      return ok({
        data: [
          { id: CAMPANA_A, name: `Campaña A ${sufijo}`, objective: 'OUTCOME_LEADS', status: 'ACTIVE', effective_status: 'ACTIVE', daily_budget: '5000', start_time: '2026-10-01T00:00:00-0500' },
          { id: CAMPANA_B, name: `Campaña B ${sufijo}`, objective: 'OUTCOME_ENGAGEMENT', status: 'PAUSED', effective_status: 'PAUSED' },
        ],
      });
    }
    if (ruta === 'act_1234567/insights') {
      return ok({
        data: [
          { campaign_id: CAMPANA_A, date_start: hoy, spend: '40.50', impressions: '2000', reach: '1500', clicks: '60', actions: [{ action_type: 'lead', value: '4' }] },
          { campaign_id: 'DESCONOCIDA', date_start: hoy, spend: '9', impressions: '10', clicks: '1' },
        ],
      });
    }
    if (ruta === 'act_1234567/campaigns' && metodo === 'POST') return ok({ id: `NUEVA-${sufijo}` });
    if (ruta === `LEAD-${sufijo}`) {
      return ok({
        id: `LEAD-${sufijo}`,
        campaign_id: CAMPANA_A,
        form_id: 'F1',
        field_data: [
          { name: 'full_name', values: ['Marta Quispe'] },
          { name: 'phone_number', values: [`+519${aleatorioFijo}`] },
          { name: 'email', values: [`marta.${sufijo}@correo.com`] },
          { name: 'company_name', values: ['Lavandería Marta'] },
        ],
      });
    }
    if (ruta === 'PN1/messages') return ok({ messages: [{ id: `wamid.OUT.${aleatorio()}` }] });
    if (ruta === 'PN1') return ok({ display_phone_number: '+51 946 897 942', verified_name: 'Hidrofluid' });
    if (ruta === 'DATASET1/events') return ok({ events_received: 1 });
    if (ruta === CAMPANA_A && metodo === 'POST') return ok({ success: true });
    throw new Error(`Llamada externa no simulada: ${metodo} ${url.href}`);
  };

  const aleatorioFijo = aleatorio().slice(0, 8);
  const firmar = (cuerpo: string) => `sha256=${createHmac('sha256', SECRETO).update(cuerpo).digest('hex')}`;
  const enviarWebhook = (payload: unknown, firma?: string) => {
    const texto = JSON.stringify(payload);
    return http().post('/api/v1/webhooks/meta').set('Content-Type', 'application/json').set('X-Hub-Signature-256', firma ?? firmar(texto)).send(texto);
  };

  beforeAll(async () => {
    process.env.ANTHROPIC_API_KEY = 'sk-ant-e2e';
    process.env.META_DATASET_ID = 'DATASET1';
    fetchSpy = jest.spyOn(global, 'fetch').mockImplementation(redSimulada as typeof fetch);
    app = await createTestApp();
    adminToken = await loginAs(app, 'admin.e2e@hidrofluid.com');
    await http()
      .patch('/api/v1/meta/credenciales')
      .set(authHeader(adminToken))
      .send({ appSecret: SECRETO, systemUserToken: 'token-sistema-e2e', adAccountId: '1234567', phoneNumberId: 'PN1', wabaId: 'WABA1', pageId: 'p1', pageAccessToken: 'token-pagina' })
      .expect(200);
  });

  afterAll(async () => {
    // Deja la configuración limpia para el resto de las pruebas (sin Meta/WhatsApp conectados)
    await http()
      .patch('/api/v1/meta/credenciales')
      .set(authHeader(adminToken))
      .send({ appSecret: null, systemUserToken: null, adAccountId: null, phoneNumberId: null, wabaId: null, pageId: null, pageAccessToken: null });
    delete process.env.ANTHROPIC_API_KEY;
    delete process.env.META_DATASET_ID;
    fetchSpy.mockRestore();
    await prisma.$disconnect();
    await app.close();
  });

  describe('Configuración', () => {
    it('muestra qué quedó conectado, con los secretos enmascarados', async () => {
      const res = await http().get('/api/v1/meta/credenciales').set(authHeader(adminToken)).expect(200);
      const c = res.body.datos;
      expect(c.capacidades).toEqual({ paginas: true, publicidad: true, whatsapp: true, webhook: true, conversiones: true });
      expect(c.adAccountId).toBe('act_1234567');
      expect(c.systemUserTokenEnmascarado).not.toContain('token-sistema-e2e');
      expect(c.webhookVerifyToken).toMatch(/\w{10,}/);
    });

    it('probar conexión revisa página, anuncios y número de WhatsApp', async () => {
      const res = await http().post('/api/v1/meta/credenciales/probar').set(authHeader(adminToken)).expect(201);
      expect(res.body.datos.exito).toBe(true);
      expect(res.body.datos.mensaje).toMatch(/Hidrofluid Service.*Hidrofluid Ads \(PEN\).*946 897 942/);
    });
  });

  describe('Campañas de Meta', () => {
    it('sincroniza campañas y métricas diarias', async () => {
      const res = await http().post('/api/v1/campanas/sincronizar').set(authHeader(adminToken)).expect(200);
      expect(res.body.datos).toMatchObject({ campanas: 2, metricas: 1 });

      const lista = await http().get('/api/v1/campanas').set(authHeader(adminToken)).expect(200);
      const a = lista.body.datos.find((c: { nombre: string }) => c.nombre === `Campaña A ${sufijo}`);
      expect(a).toMatchObject({ estado: 'ACTIVA', objetivo: 'LEADS', presupuesto: 1500, gastado: 40.5, leads: 4, local: false });
      const b = lista.body.datos.find((c: { nombre: string }) => c.nombre === `Campaña B ${sufijo}`);
      expect(b).toMatchObject({ estado: 'PAUSADA', objetivo: 'MENSAJES' });
    });

    it('sincronizar dos veces no duplica nada', async () => {
      await http().post('/api/v1/campanas/sincronizar').set(authHeader(adminToken)).expect(200);
      const lista = await http().get('/api/v1/campanas').set(authHeader(adminToken));
      expect(lista.body.datos.filter((c: { nombre: string }) => c.nombre === `Campaña A ${sufijo}`)).toHaveLength(1);
    });

    it('pausar una campaña de Meta la pausa allá; si Meta falla, aquí sigue activa', async () => {
      const lista = await http().get('/api/v1/campanas').set(authHeader(adminToken));
      const a = lista.body.datos.find((c: { nombre: string }) => c.nombre === `Campaña A ${sufijo}`);

      metaFalla = true;
      await http().patch(`/api/v1/campanas/${a.id}`).set(authHeader(adminToken)).send({ estado: 'PAUSADA' }).expect(502);
      expect((await prisma.campana.findUniqueOrThrow({ where: { id: a.id } })).estado).toBe('ACTIVA');

      metaFalla = false;
      llamadas.length = 0;
      await http().patch(`/api/v1/campanas/${a.id}`).set(authHeader(adminToken)).send({ estado: 'PAUSADA' }).expect(200);
      expect(llamadas.find((l) => l.metodo === 'POST' && l.url.pathname.endsWith(`/${CAMPANA_A}`))?.url.searchParams.get('status')).toBe('PAUSED');
      expect((await prisma.campana.findUniqueOrThrow({ where: { id: a.id } })).estado).toBe('PAUSADA');

      await http().patch(`/api/v1/campanas/${a.id}`).set(authHeader(adminToken)).send({ estado: 'ACTIVA' }).expect(200);
    });

    it('publica en Meta una campaña local y conserva sus métricas', async () => {
      const local = (await http().post('/api/v1/campanas').set(authHeader(adminToken)).send({ nombre: `Local a publicar ${sufijo}`, objetivo: 'LEADS', presupuestoMensual: 900, inicio: hoy })).body.datos;
      await http().post(`/api/v1/campanas/${local.id}/metricas`).set(authHeader(adminToken)).send({ fecha: hoy, gasto: 5, impresiones: 100, alcance: 80, clics: 3, leads: 1 }).expect(200);

      llamadas.length = 0;
      const res = await http().post(`/api/v1/campanas/${local.id}/publicar`).set(authHeader(adminToken)).expect(200);
      expect(res.body.datos).toMatchObject({ local: false, estado: 'PAUSADA', gastado: 5 });
      const creada = llamadas.find((l) => l.metodo === 'POST' && l.url.pathname.endsWith('/act_1234567/campaigns'));
      expect(creada?.url.searchParams.get('objective')).toBe('OUTCOME_LEADS');
      expect(creada?.url.searchParams.get('daily_budget')).toBe('3000');
      expect(creada?.url.searchParams.get('status')).toBe('PAUSED');

      const fila = await prisma.campana.findUniqueOrThrow({ where: { id: local.id } });
      expect(fila.externalId).toBe(`NUEVA-${sufijo}`);
      expect(await prisma.metricaDiaria.count({ where: { campanaId: local.id, entidadId: `NUEVA-${sufijo}` } })).toBe(1);
      await http().post(`/api/v1/campanas/${local.id}/publicar`).set(authHeader(adminToken)).expect(409);
    });
  });

  describe('Webhook de Meta', () => {
    it('verifica la suscripción solo con el token correcto', async () => {
      const token = (await http().get('/api/v1/meta/credenciales').set(authHeader(adminToken))).body.datos.webhookVerifyToken;
      const ok = await http().get('/api/v1/webhooks/meta').query({ 'hub.mode': 'subscribe', 'hub.verify_token': token, 'hub.challenge': '123456' }).expect(200);
      expect(ok.text).toBe('123456');
      await http().get('/api/v1/webhooks/meta').query({ 'hub.mode': 'subscribe', 'hub.verify_token': 'incorrecto', 'hub.challenge': '1' }).expect(403);
    });

    it('rechaza entregas sin firma o con firma falsa', async () => {
      const payload = { object: 'page', entry: [] };
      await http().post('/api/v1/webhooks/meta').send(payload).expect(401);
      await enviarWebhook(payload, 'sha256=00ff').expect(401);
    });

    it('un lead de formulario crea el contacto con su campaña y no se duplica', async () => {
      const payload = { object: 'page', entry: [{ id: 'p1', changes: [{ field: 'leadgen', value: { leadgen_id: `LEAD-${sufijo}`, form_id: 'F1' } }] }] };
      await enviarWebhook(payload).expect(200);
      await esperarHasta(async () => (await prisma.cliente.count({ where: { telefono: `9${aleatorioFijo}` } })) > 0);
      const cliente = await prisma.cliente.findFirstOrThrow({ where: { telefono: `9${aleatorioFijo}` }, include: { campanaOrigen: true } });
      expect(cliente).toMatchObject({ origen: 'META_LEAD', etapa: 'LEAD', nombre: 'Lavandería Marta', contactoPrincipal: 'Marta Quispe', whatsapp: `519${aleatorioFijo}`, tipoCliente: 'EMPRESA' });
      expect(cliente.campanaOrigen?.externalId).toBe(CAMPANA_A);

      await enviarWebhook(payload).expect(200);
      await espera(300);
      expect(await prisma.cliente.count({ where: { telefono: `9${aleatorioFijo}` } })).toBe(1);
    });

    describe('mensajes de WhatsApp', () => {
      const waId = `519${aleatorio()}`;
      const idMensaje = `wamid.IN.${sufijo}`;
      const entrada = (id: string, texto: string) => ({
        object: 'whatsapp_business_account',
        entry: [{ id: 'WABA1', changes: [{ field: 'messages', value: { metadata: { phone_number_id: 'PN1' }, contacts: [{ wa_id: waId, profile: { name: 'Pedro Lavadero' } }], messages: [{ from: waId, id, timestamp: String(Math.floor(Date.now() / 1000)), type: 'text', text: { body: texto } }] } }] }],
      });
      let conversacionId: string;

      it('crea al contacto y la conversación, y no repite un mensaje entregado dos veces', async () => {
        await enviarWebhook(entrada(idMensaje, 'Hola, mi hidrolavadora Karcher no da presión')).expect(200);
        await enviarWebhook(entrada(idMensaje, 'Hola, mi hidrolavadora Karcher no da presión')).expect(200);
        await esperarHasta(async () => (await prisma.mensaje.count({ where: { waMessageId: idMensaje } })) > 0);
        await espera(300); // por si llega la segunda entrega duplicada
        const cliente = await prisma.cliente.findFirstOrThrow({ where: { whatsapp: waId }, include: { conversacion: { include: { mensajes: true } } } });
        expect(cliente).toMatchObject({ nombre: 'Pedro Lavadero', origen: 'WHATSAPP', etapa: 'LEAD', whatsappOptIn: true });
        expect(cliente.conversacion?.mensajes).toHaveLength(1);
        expect(cliente.conversacion).toMatchObject({ noLeidos: 1 });
        conversacionId = cliente.conversacion?.id as string;
      });

      it('Claude califica la intención y suma esos puntos al puntaje del contacto', async () => {
        await esperarHasta(async () => ((await prisma.cliente.findFirst({ where: { whatsapp: waId } }))?.puntaje ?? 0) > 0);
        const cliente = await prisma.cliente.findFirstOrThrow({ where: { whatsapp: waId } });
        expect(cliente.puntaje).toBe(40);
        expect(JSON.stringify(cliente.puntajeRazones)).toContain('intencion_ia');
      });

      it('los avisos de entrega actualizan el estado del mensaje enviado', async () => {
        const enviado = await http().post(`/api/v1/whatsapp/conversaciones/${conversacionId}/mensajes`).set(authHeader(adminToken)).send({ direccion: 'SALIENTE', contenido: 'Hola Pedro, ¿en qué distrito está?' }).expect(201);
        expect(enviado.body.datos).toMatchObject({ estado: 'sent', autor: 'HUMANO' });
        expect(enviado.body.datos.waMessageId).toMatch(/^wamid\.OUT\./);
        const estado = { object: 'whatsapp_business_account', entry: [{ changes: [{ field: 'messages', value: { metadata: { phone_number_id: 'PN1' }, statuses: [{ id: enviado.body.datos.waMessageId, status: 'read' }] } }] }] };
        await enviarWebhook(estado).expect(200);
        await esperarHasta(async () => (await prisma.mensaje.findUniqueOrThrow({ where: { id: enviado.body.datos.id } })).estado === 'read');
        expect((await prisma.mensaje.findUniqueOrThrow({ where: { id: enviado.body.datos.id } })).estado).toBe('read');
      });

      it('ignora los mensajes de otro número de la misma app', async () => {
        const otro = entrada(`wamid.OTRO.${sufijo}`, 'no es para nosotros');
        otro.entry[0].changes[0].value.metadata.phone_number_id = 'OTRO';
        await enviarWebhook(otro).expect(200);
        await espera(200);
        expect(await prisma.mensaje.count({ where: { waMessageId: `wamid.OTRO.${sufijo}` } })).toBe(0);
      });

      it('fuera de la ventana de 24 h solo se puede enviar una plantilla', async () => {
        await prisma.conversacion.update({ where: { id: conversacionId }, data: { ventanaHasta: new Date(Date.now() - 3_600_000) } });
        const res = await http().post(`/api/v1/whatsapp/conversaciones/${conversacionId}/mensajes`).set(authHeader(adminToken)).send({ direccion: 'SALIENTE', contenido: 'Texto libre' }).expect(409);
        expect(JSON.stringify(res.body)).toContain('plantilla');

        llamadas.length = 0;
        const plantilla = await http().post(`/api/v1/whatsapp/conversaciones/${conversacionId}/plantilla`).set(authHeader(adminToken)).send({ nombre: 'seguimiento_cotizacion', idioma: 'es', variables: ['Pedro', 'COT-2026-010'] }).expect(201);
        expect(plantilla.body.datos).toMatchObject({ tipo: 'template', estado: 'sent' });
        const envio = llamadas.find((l) => l.url.pathname.endsWith('/PN1/messages'));
        expect(envio?.cuerpo).toMatchObject({ type: 'template', template: { name: 'seguimiento_cotizacion', language: { code: 'es' } } });
        expect(envio?.cuerpo.template.components[0].parameters).toEqual([{ type: 'text', text: 'Pedro' }, { type: 'text', text: 'COT-2026-010' }]);
      });

      it('Claude sugiere una respuesta y el agente de atención la deja como borrador editable', async () => {
        const sugerencia = await http().post(`/api/v1/whatsapp/conversaciones/${conversacionId}/sugerencia`).set(authHeader(adminToken)).expect(200);
        expect(sugerencia.body.datos.texto).toContain('distrito');

        // Lo anterior queda en el pasado; el cliente vuelve a escribir y pasan 20 minutos sin respuesta
        await prisma.mensaje.updateMany({ where: { conversacionId }, data: { createdAt: new Date(Date.now() - 3_600_000) } });
        const nuevoId = `wamid.IN2.${sufijo}`;
        await enviarWebhook(entrada(nuevoId, 'Estoy en Ate, es una Karcher HD 6/15')).expect(200);
        await esperarHasta(async () => (await prisma.mensaje.count({ where: { waMessageId: nuevoId } })) > 0);
        await prisma.mensaje.updateMany({ where: { waMessageId: nuevoId }, data: { createdAt: new Date(Date.now() - 20 * 60_000) } });
        await prisma.conversacion.update({ where: { id: conversacionId }, data: { ultimoMensajeAt: new Date(Date.now() - 20 * 60_000) } });

        await http().post('/api/v1/agentes/ejecutar').set(authHeader(adminToken)).expect(200);
        const propuestas = (await http().get('/api/v1/agentes/propuestas').set(authHeader(adminToken))).body.datos;
        const propuesta = propuestas.find((p: { conversacionId: string }) => p.conversacionId === conversacionId);
        expect(propuesta).toMatchObject({ agente: 'atencion', tipo: 'RESPONDER_WHATSAPP', modelo: 'claude-haiku-5-5' });
        expect(propuesta.borrador).toContain('distrito');

        // Aprobar con el texto editado envía el editado, firmado como asesor
        const editado = 'Perfecto, mañana a las 9:00 le enviamos un técnico a Ate.';
        await http().post(`/api/v1/agentes/propuestas/${propuesta.id}/aprobar`).set(authHeader(adminToken)).send({ texto: editado }).expect(200);
        const ultimo = await prisma.mensaje.findFirstOrThrow({ where: { conversacionId, direccion: 'SALIENTE' }, orderBy: { createdAt: 'desc' } });
        expect(ultimo).toMatchObject({ contenido: editado, autor: 'HUMANO', estado: 'sent' });

        // Y una propuesta de respuesta sin texto no se puede aprobar (no se gasta la propuesta)
        const sinTexto = await prisma.accionAgente.create({
          data: { tipo: 'RESPONDER_WHATSAPP', clienteId: null, razonamiento: 'x', confianza: 70, payload: { agente: 'atencion', clave: `atencion:test-${sufijo}`, titulo: 'x', contexto: 'x', evidencia: 'x', conversacionId, borrador: null } },
        });
        await http().post(`/api/v1/agentes/propuestas/${sinTexto.id}/aprobar`).set(authHeader(adminToken)).send({}).expect(400);
        expect((await prisma.accionAgente.findUniqueOrThrow({ where: { id: sinTexto.id } })).estado).toBe('PROPUESTA');
        await prisma.accionAgente.delete({ where: { id: sinTexto.id } });
      });
    });
  });

  describe('Conversions API', () => {
    it('al aprobar una cotización de un contacto que llegó por un anuncio, Meta se entera de la venta (una sola vez)', async () => {
      const cliente = await prisma.cliente.findFirstOrThrow({ where: { telefono: `9${aleatorioFijo}` } });
      const cot = await http().post('/api/v1/cotizaciones').set(authHeader(adminToken)).send({
        clienteId: cliente.id,
        descripcion: 'Venta atribuida a Meta',
        items: [{ concepto: 'Servicio', cantidad: 1, precioUnit: 450 }],
        validaHasta: new Date(Date.now() + 15 * 86_400_000).toISOString(),
      });
      await http().patch(`/api/v1/cotizaciones/${cot.body.datos.id}/enviar`).set(authHeader(adminToken)).expect(200);
      llamadas.length = 0;
      await http().patch(`/api/v1/cotizaciones/${cot.body.datos.id}/aprobar`).set(authHeader(adminToken)).expect(200);
      await esperarHasta(async () => (await prisma.cotizacion.findUniqueOrThrow({ where: { id: cot.body.datos.id } })).conversionEnviadaAt !== null);

      const evento = llamadas.find((l) => l.url.pathname.endsWith('/DATASET1/events'));
      expect(evento?.cuerpo.data[0]).toMatchObject({ event_name: 'Purchase', event_id: `cotizacion-${cot.body.datos.id}`, custom_data: { value: 450, currency: 'PEN' } });
      expect(JSON.stringify(evento?.cuerpo)).not.toContain('marta.');
      const guardada = await prisma.cotizacion.findUniqueOrThrow({ where: { id: cot.body.datos.id } });
      expect(guardada.conversionEnviadaAt).toBeTruthy();
    });

    it('si Meta falla, la cotización igual queda aprobada', async () => {
      const cliente = await prisma.cliente.findFirstOrThrow({ where: { telefono: `9${aleatorioFijo}` } });
      const cot = await http().post('/api/v1/cotizaciones').set(authHeader(adminToken)).send({
        clienteId: cliente.id,
        descripcion: 'Otra venta',
        items: [{ concepto: 'Servicio', cantidad: 1, precioUnit: 100 }],
        validaHasta: new Date(Date.now() + 15 * 86_400_000).toISOString(),
      });
      await http().patch(`/api/v1/cotizaciones/${cot.body.datos.id}/enviar`).set(authHeader(adminToken));
      metaFalla = true;
      const res = await http().patch(`/api/v1/cotizaciones/${cot.body.datos.id}/aprobar`).set(authHeader(adminToken)).expect(200);
      await espera(300);
      metaFalla = false;
      expect(res.body.datos.estado).toBe('APROBADA');
      expect((await prisma.cotizacion.findUniqueOrThrow({ where: { id: cot.body.datos.id } })).conversionEnviadaAt).toBeNull();
    });
  });
});
