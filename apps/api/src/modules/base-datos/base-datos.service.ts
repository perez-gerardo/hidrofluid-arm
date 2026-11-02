import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '@/modules/prisma/prisma.service';

export type Valor = string | number | boolean | null;
export type Fila = Record<string, Valor>;
export interface Columna { clave: string; etiqueta: string; tipo?: 'texto' | 'numero' | 'moneda' | 'fecha' }

interface Tabla {
  id: string;
  nombre: string;
  descripcion: string;
  modulo: string;
  columnas: Columna[];
  contar: (buscar?: string) => Promise<number>;
  listar: (buscar: string | undefined, saltar: number, tomar: number) => Promise<Fila[]>;
  ultima: () => Promise<Date | null>;
}

const POR_PAGINA = 15;
const contiene = (buscar: string) => ({ contains: buscar, mode: Prisma.QueryMode.insensitive });
const fecha = (d: Date | null | undefined) => (d ? d.toISOString() : null);
const nombreCompleto = (u: { nombre: string; apellido: string } | null | undefined) => (u ? `${u.nombre} ${u.apellido}`.trim() : null);

/**
 * Vista general de la base de datos (solo lectura): cuántos registros tiene cada tabla del negocio y una muestra
 * paginada con buscador. Las columnas están elegidas a mano: nunca se exponen contraseñas, tokens ni credenciales.
 */
@Injectable()
export class BaseDatosService {
  private readonly tablas: Tabla[];

  constructor(private readonly prisma: PrismaService) {
    const p = this.prisma;
    this.tablas = [
      {
        id: 'clientes', nombre: 'Clientes y contactos', modulo: 'Convertir', descripcion: 'Prospectos, leads y clientes con su etapa y origen',
        columnas: [
          { clave: 'nombre', etiqueta: 'Nombre' }, { clave: 'ruc', etiqueta: 'RUC/DNI' }, { clave: 'etapa', etiqueta: 'Etapa' }, { clave: 'origen', etiqueta: 'Origen' },
          { clave: 'telefono', etiqueta: 'Teléfono' }, { clave: 'email', etiqueta: 'Correo' }, { clave: 'distrito', etiqueta: 'Distrito' }, { clave: 'creado', etiqueta: 'Registrado', tipo: 'fecha' },
        ],
        contar: (b) => p.cliente.count({ where: b ? { OR: [{ nombre: contiene(b) }, { razonSocial: contiene(b) }, { ruc: contiene(b) }, { email: contiene(b) }] } : undefined }),
        listar: async (b, s, t) => (await p.cliente.findMany({
          where: b ? { OR: [{ nombre: contiene(b) }, { razonSocial: contiene(b) }, { ruc: contiene(b) }, { email: contiene(b) }] } : undefined,
          orderBy: { createdAt: 'desc' }, skip: s, take: t,
        })).map((c) => ({ nombre: c.nombre, ruc: c.ruc ?? c.dni, etapa: c.etapa, origen: c.origen, telefono: c.telefono, email: c.email, distrito: c.distrito, creado: fecha(c.createdAt) })),
        ultima: async () => (await p.cliente.findFirst({ orderBy: { updatedAt: 'desc' }, select: { updatedAt: true } }))?.updatedAt ?? null,
      },
      {
        id: 'cotizaciones', nombre: 'Cotizaciones', modulo: 'Convertir', descripcion: 'Propuestas con su estado, moneda y total',
        columnas: [
          { clave: 'numero', etiqueta: 'Número' }, { clave: 'cliente', etiqueta: 'Cliente' }, { clave: 'descripcion', etiqueta: 'Descripción' },
          { clave: 'total', etiqueta: 'Total', tipo: 'moneda' }, { clave: 'moneda', etiqueta: 'Moneda' }, { clave: 'estado', etiqueta: 'Estado' }, { clave: 'creado', etiqueta: 'Creada', tipo: 'fecha' },
        ],
        contar: (b) => p.cotizacion.count({ where: b ? { OR: [{ numero: contiene(b) }, { descripcion: contiene(b) }, { cliente: { nombre: contiene(b) } }] } : undefined }),
        listar: async (b, s, t) => (await p.cotizacion.findMany({
          where: b ? { OR: [{ numero: contiene(b) }, { descripcion: contiene(b) }, { cliente: { nombre: contiene(b) } }] } : undefined,
          orderBy: { numero: 'desc' }, skip: s, take: t, include: { cliente: { select: { nombre: true } } },
        })).map((q) => ({ numero: q.numero, cliente: q.cliente.nombre, descripcion: q.descripcion, total: Number(q.total), moneda: q.moneda, estado: q.estado, creado: fecha(q.createdAt) })),
        ultima: async () => (await p.cotizacion.findFirst({ orderBy: { updatedAt: 'desc' }, select: { updatedAt: true } }))?.updatedAt ?? null,
      },
      {
        id: 'ordenes', nombre: 'Órdenes de trabajo', modulo: 'Operar', descripcion: 'Servicios y fabricaciones con técnico, estado y lugar',
        columnas: [
          { clave: 'numero', etiqueta: 'Número' }, { clave: 'cliente', etiqueta: 'Cliente' }, { clave: 'tipo', etiqueta: 'Tipo' }, { clave: 'problema', etiqueta: 'Trabajo' },
          { clave: 'estado', etiqueta: 'Estado' }, { clave: 'tecnico', etiqueta: 'Técnico' }, { clave: 'inicio', etiqueta: 'Inicio', tipo: 'fecha' },
        ],
        contar: (b) => p.ordenTrabajo.count({ where: b ? { OR: [{ numero: contiene(b) }, { problemaReportado: contiene(b) }, { cliente: { nombre: contiene(b) } }] } : undefined }),
        listar: async (b, s, t) => (await p.ordenTrabajo.findMany({
          where: b ? { OR: [{ numero: contiene(b) }, { problemaReportado: contiene(b) }, { cliente: { nombre: contiene(b) } }] } : undefined,
          orderBy: { numero: 'desc' }, skip: s, take: t, include: { cliente: { select: { nombre: true } }, tecnico: { select: { nombre: true, apellido: true } } },
        })).map((o) => ({ numero: o.numero, cliente: o.cliente.nombre, tipo: o.tipoTrabajo, problema: o.problemaReportado, estado: o.estado, tecnico: nombreCompleto(o.tecnico), inicio: fecha(o.fechaInicio) })),
        ultima: async () => (await p.ordenTrabajo.findFirst({ orderBy: { updatedAt: 'desc' }, select: { updatedAt: true } }))?.updatedAt ?? null,
      },
      {
        id: 'actividades', nombre: 'Actividades del calendario', modulo: 'Operar', descripcion: 'Llamadas, visitas, seguimientos y reuniones',
        columnas: [
          { clave: 'tipo', etiqueta: 'Tipo' }, { clave: 'titulo', etiqueta: 'Título' }, { clave: 'cliente', etiqueta: 'Cliente' },
          { clave: 'responsable', etiqueta: 'Responsable' }, { clave: 'estado', etiqueta: 'Estado' }, { clave: 'inicio', etiqueta: 'Fecha', tipo: 'fecha' },
        ],
        contar: (b) => p.actividad.count({ where: b ? { titulo: contiene(b) } : undefined }),
        listar: async (b, s, t) => (await p.actividad.findMany({
          where: b ? { titulo: contiene(b) } : undefined, orderBy: { inicio: 'desc' }, skip: s, take: t,
          include: { cliente: { select: { nombre: true } }, responsable: { select: { nombre: true, apellido: true } } },
        })).map((a) => ({ tipo: a.tipo, titulo: a.titulo, cliente: a.cliente?.nombre ?? null, responsable: nombreCompleto(a.responsable), estado: a.estado, inicio: fecha(a.inicio) })),
        ultima: async () => (await p.actividad.findFirst({ orderBy: { updatedAt: 'desc' }, select: { updatedAt: true } }))?.updatedAt ?? null,
      },
      {
        id: 'campanas', nombre: 'Campañas', modulo: 'Captar', descripcion: 'Campañas de Meta Ads y sus métricas diarias',
        columnas: [
          { clave: 'nombre', etiqueta: 'Nombre' }, { clave: 'plataforma', etiqueta: 'Plataforma' }, { clave: 'estado', etiqueta: 'Estado' },
          { clave: 'presupuesto', etiqueta: 'Presupuesto diario', tipo: 'moneda' }, { clave: 'metricas', etiqueta: 'Días con métricas', tipo: 'numero' }, { clave: 'creado', etiqueta: 'Creada', tipo: 'fecha' },
        ],
        contar: (b) => p.campana.count({ where: b ? { nombre: contiene(b) } : undefined }),
        listar: async (b, s, t) => (await p.campana.findMany({
          where: b ? { nombre: contiene(b) } : undefined, orderBy: { createdAt: 'desc' }, skip: s, take: t, include: { _count: { select: { metricas: true } } },
        })).map((c) => ({ nombre: c.nombre, plataforma: c.plataforma, estado: c.estado, presupuesto: c.presupuestoDiario === null ? null : Number(c.presupuestoDiario), metricas: c._count.metricas, creado: fecha(c.createdAt) })),
        ultima: async () => (await p.campana.findFirst({ orderBy: { updatedAt: 'desc' }, select: { updatedAt: true } }))?.updatedAt ?? null,
      },
      {
        id: 'whatsapp', nombre: 'Conversaciones de WhatsApp', modulo: 'Convertir', descripcion: 'Un chat por cliente con su ventana de 24 h',
        columnas: [
          { clave: 'cliente', etiqueta: 'Cliente' }, { clave: 'mensajes', etiqueta: 'Mensajes', tipo: 'numero' }, { clave: 'noLeidos', etiqueta: 'Sin leer', tipo: 'numero' }, { clave: 'ultimo', etiqueta: 'Último mensaje', tipo: 'fecha' },
        ],
        contar: (b) => p.conversacion.count({ where: b ? { cliente: { nombre: contiene(b) } } : undefined }),
        listar: async (b, s, t) => (await p.conversacion.findMany({
          where: b ? { cliente: { nombre: contiene(b) } } : undefined, orderBy: { ultimoMensajeAt: 'desc' }, skip: s, take: t,
          include: { cliente: { select: { nombre: true } }, _count: { select: { mensajes: true } } },
        })).map((c) => ({ cliente: c.cliente.nombre, mensajes: c._count.mensajes, noLeidos: c.noLeidos, ultimo: fecha(c.ultimoMensajeAt) })),
        ultima: async () => (await p.conversacion.findFirst({ orderBy: { ultimoMensajeAt: 'desc' }, select: { ultimoMensajeAt: true } }))?.ultimoMensajeAt ?? null,
      },
      {
        id: 'agentes', nombre: 'Propuestas de los agentes', modulo: 'Agentes', descripcion: 'Lo que propone cada agente y lo que decidió el asesor',
        columnas: [
          { clave: 'tipo', etiqueta: 'Acción' }, { clave: 'cliente', etiqueta: 'Cliente' }, { clave: 'estado', etiqueta: 'Estado' },
          { clave: 'confianza', etiqueta: 'Confianza %', tipo: 'numero' }, { clave: 'modelo', etiqueta: 'Modelo' }, { clave: 'creado', etiqueta: 'Propuesta', tipo: 'fecha' },
        ],
        contar: (b) => p.accionAgente.count({ where: b ? { razonamiento: contiene(b) } : undefined }),
        listar: async (b, s, t) => (await p.accionAgente.findMany({
          where: b ? { razonamiento: contiene(b) } : undefined, orderBy: { createdAt: 'desc' }, skip: s, take: t, include: { cliente: { select: { nombre: true } } },
        })).map((a) => ({ tipo: a.tipo, cliente: a.cliente?.nombre ?? null, estado: a.estado, confianza: a.confianza, modelo: a.modelo ?? 'reglas', creado: fecha(a.createdAt) })),
        ultima: async () => (await p.accionAgente.findFirst({ orderBy: { createdAt: 'desc' }, select: { createdAt: true } }))?.createdAt ?? null,
      },
      {
        id: 'busquedas', nombre: 'Búsquedas del GeoScraper', modulo: 'Captar', descripcion: 'Cada búsqueda por zona con su rubro, radio y resultados',
        columnas: [
          { clave: 'ubicacion', etiqueta: 'Ubicación' }, { clave: 'rubro', etiqueta: 'Rubro' }, { clave: 'radio', etiqueta: 'Radio (m)', tipo: 'numero' },
          { clave: 'total', etiqueta: 'Negocios', tipo: 'numero' }, { clave: 'fuente', etiqueta: 'Fuente' }, { clave: 'creado', etiqueta: 'Fecha', tipo: 'fecha' },
        ],
        contar: (b) => p.busquedaGeo.count({ where: b ? { OR: [{ ubicacion: contiene(b) }, { rubro: contiene(b) }] } : undefined }),
        listar: async (b, s, t) => (await p.busquedaGeo.findMany({
          where: b ? { OR: [{ ubicacion: contiene(b) }, { rubro: contiene(b) }] } : undefined, orderBy: { createdAt: 'desc' }, skip: s, take: t,
          select: { ubicacion: true, rubro: true, radioMetros: true, total: true, proveedor: true, createdAt: true },
        })).map((g) => ({ ubicacion: g.ubicacion, rubro: g.rubro, radio: g.radioMetros, total: g.total, fuente: g.proveedor, creado: fecha(g.createdAt) })),
        ultima: async () => (await p.busquedaGeo.findFirst({ orderBy: { createdAt: 'desc' }, select: { createdAt: true } }))?.createdAt ?? null,
      },
      {
        id: 'usuarios', nombre: 'Usuarios', modulo: 'Sistema', descripcion: 'Cuentas del equipo y su rol (sin contraseñas)',
        columnas: [{ clave: 'nombre', etiqueta: 'Nombre' }, { clave: 'email', etiqueta: 'Correo' }, { clave: 'rol', etiqueta: 'Rol' }, { clave: 'activo', etiqueta: 'Activo' }, { clave: 'creado', etiqueta: 'Creado', tipo: 'fecha' }],
        contar: (b) => p.user.count({ where: b ? { OR: [{ nombre: contiene(b) }, { email: contiene(b) }] } : undefined }),
        listar: async (b, s, t) => (await p.user.findMany({
          where: b ? { OR: [{ nombre: contiene(b) }, { email: contiene(b) }] } : undefined, orderBy: { createdAt: 'asc' }, skip: s, take: t,
          select: { nombre: true, apellido: true, email: true, rol: true, activo: true, createdAt: true },
        })).map((u) => ({ nombre: nombreCompleto(u), email: u.email, rol: u.rol, activo: u.activo, creado: fecha(u.createdAt) })),
        ultima: async () => (await p.user.findFirst({ orderBy: { updatedAt: 'desc' }, select: { updatedAt: true } }))?.updatedAt ?? null,
      },
      {
        id: 'uso-ia', nombre: 'Consumo de Claude', modulo: 'Agentes', descripcion: 'Cada llamada a la IA con sus tokens',
        columnas: [{ clave: 'origen', etiqueta: 'Función' }, { clave: 'modelo', etiqueta: 'Modelo' }, { clave: 'entrada', etiqueta: 'Tokens entrada', tipo: 'numero' }, { clave: 'salida', etiqueta: 'Tokens salida', tipo: 'numero' }, { clave: 'creado', etiqueta: 'Fecha', tipo: 'fecha' }],
        contar: (b) => p.usoIA.count({ where: b ? { origen: contiene(b) } : undefined }),
        listar: async (b, s, t) => (await p.usoIA.findMany({ where: b ? { origen: contiene(b) } : undefined, orderBy: { createdAt: 'desc' }, skip: s, take: t }))
          .map((u) => ({ origen: u.origen, modelo: u.modelo, entrada: u.tokensEntrada, salida: u.tokensSalida, creado: fecha(u.createdAt) })),
        ultima: async () => (await p.usoIA.findFirst({ orderBy: { createdAt: 'desc' }, select: { createdAt: true } }))?.createdAt ?? null,
      },
    ];
  }

  async resumen() {
    const [motor, tamano, tablas] = await Promise.all([
      this.prisma.$queryRaw<{ version: string }[]>`SELECT version()`,
      this.prisma.$queryRaw<{ tamano: string }[]>`SELECT pg_size_pretty(pg_database_size(current_database())) AS tamano`,
      Promise.all(this.tablas.map(async (t) => ({
        id: t.id, nombre: t.nombre, descripcion: t.descripcion, modulo: t.modulo,
        registros: await t.contar(),
        ultimaActualizacion: fecha(await t.ultima()),
      }))),
    ]);
    return {
      motor: motor[0]?.version.split(' on ')[0] ?? 'PostgreSQL',
      tamano: tamano[0]?.tamano ?? '—',
      totalRegistros: tablas.reduce((s, t) => s + t.registros, 0),
      tablas,
    };
  }

  async tabla(id: string, pagina = 1, buscar?: string) {
    const t = this.tablas.find((x) => x.id === id);
    if (!t) throw new NotFoundException('Tabla no disponible');
    const texto = buscar?.trim().slice(0, 80) || undefined;
    const paginaValida = Math.max(1, Math.floor(pagina) || 1);
    const [total, filas] = await Promise.all([t.contar(texto), t.listar(texto, (paginaValida - 1) * POR_PAGINA, POR_PAGINA)]);
    return { id: t.id, nombre: t.nombre, columnas: t.columnas, filas, total, pagina: paginaValida, porPagina: POR_PAGINA };
  }
}
