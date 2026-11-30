import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EstadoActividad, EstadoAgente, TipoActividad } from '@prisma/client';
import { createHmac, timingSafeEqual } from 'crypto';
import { PrismaService } from '@/modules/prisma/prisma.service';
import { CredencialesService } from '@/common/credenciales/credenciales.service';
import type { UsuarioAutenticado } from '@/modules/auth/interfaces/jwt-payload.interface';
import { REGIONES_ZOHO, SCOPES_ZOHO, hostCorreo, hostCuentas, llamarZoho, pedirToken, type RegionZoho, type TokensZoho } from './zoho.client';
import type { AppZohoDto, EnviarCorreoDto, ListarCorreosDto } from './dto/correo.dto';
import { htmlCorreoMarca, parrafosHtml } from '@/common/correo/marca';

const CLAVE_APP = 'zoho';
const PREFIJO_CUENTA = 'zoho:cuenta:';

interface CuentaConfig {
  accountId: string;
  email: string;
  nombre: string;
  region: RegionZoho;
}

interface CuentaZohoApi {
  accountId: string;
  primaryEmailAddress?: string;
  mailboxAddress?: string;
  displayName?: string;
  accountDisplayName?: string;
  emailAddress?: { mailId: string; isPrimary?: boolean }[];
}

interface CarpetaZohoApi {
  folderId: string;
  folderName: string;
  folderType?: string;
  path?: string;
  unreadCount?: number | string;
  messageCount?: number | string;
}

interface MensajeZohoApi {
  messageId: string;
  folderId: string;
  threadId?: string;
  subject?: string;
  summary?: string;
  fromAddress?: string;
  sender?: string;
  toAddress?: string;
  ccAddress?: string;
  receivedTime?: string;
  receivedtime?: string;
  sentDateInGMT?: string;
  status?: string;
  hasAttachment?: string;
  flagid?: string;
}

export interface CorreoResumen {
  id: string;
  carpetaId: string;
  hiloId: string | null;
  asunto: string;
  resumen: string;
  de: { nombre: string; correo: string };
  para: string;
  fecha: string | null;
  leido: boolean;
  adjuntos: boolean;
  cliente: { id: string; nombre: string } | null;
}

/**
 * Correo de Zoho Mail dentro del sistema: bandejas conectadas por OAuth (una fila por bandeja en `integraciones`,
 * con su refresh token cifrado), lectura de carpetas y correos, respuesta y envío. Cada correo enviado a un
 * cliente queda como actividad en su historial.
 */
@Injectable()
export class CorreoService {
  private readonly logger = new Logger(CorreoService.name);
  /** Access tokens de Zoho (duran 1 hora): se guardan solo en memoria */
  private readonly tokens = new Map<string, { token: string; expira: number }>();

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly credenciales: CredencialesService,
  ) {}

  // ─── App de Zoho (Client ID / Secret) ───

  private async app(): Promise<{ clientId: string; clientSecret: string; region: RegionZoho; origen: 'servidor' | 'sistema' } | null> {
    const id = this.config.get<string>('ZOHO_CLIENT_ID')?.trim();
    const secreto = this.config.get<string>('ZOHO_CLIENT_SECRET')?.trim();
    const regionEnv = (this.config.get<string>('ZOHO_REGION')?.trim() || 'com') as RegionZoho;
    if (id && secreto) return { clientId: id, clientSecret: secreto, region: regionValida(regionEnv), origen: 'servidor' };
    const guardada = await this.credenciales.leer<{ clientId?: string; region?: RegionZoho }>(CLAVE_APP);
    if (guardada?.config.clientId && guardada.secretos.clientSecret) {
      return { clientId: guardada.config.clientId, clientSecret: guardada.secretos.clientSecret, region: regionValida(guardada.config.region), origen: 'sistema' };
    }
    return null;
  }

  async estado(redirectUri: string) {
    const app = await this.app();
    const cuentas = await this.credenciales.listar<CuentaConfig>(PREFIJO_CUENTA);
    return {
      app: app
        ? { configurada: true, origen: app.origen, clientId: this.credenciales.enmascarar(app.clientId), region: app.region }
        : { configurada: false, origen: null, clientId: null, region: 'com' as RegionZoho },
      redirectUri,
      scopes: SCOPES_ZOHO,
      cuentas: cuentas.map((c) => ({
        accountId: c.config.accountId,
        email: c.config.email,
        nombre: c.config.nombre,
        estado: c.estado,
        error: c.ultimoError,
        conectadoAt: c.conectadoAt,
      })),
    };
  }

  async guardarApp(dto: AppZohoDto) {
    await this.credenciales.guardar(CLAVE_APP, {
      config: { clientId: dto.clientId.trim(), region: regionValida(dto.region) },
      secretos: { clientSecret: dto.clientSecret.trim() },
      estado: EstadoAgente.CONECTADO,
      ultimoError: null,
    });
    return { guardado: true };
  }

  // ─── Conexión de bandejas (OAuth) ───

  async urlAutorizacion(usuarioId: string, redirectUri: string) {
    const app = await this.app();
    if (!app) throw new BadRequestException('Primero guarda el Client ID y el Client Secret de Zoho.');
    const url = new URL(`${hostCuentas(app.region)}/oauth/v2/auth`);
    url.searchParams.set('scope', SCOPES_ZOHO);
    url.searchParams.set('client_id', app.clientId);
    url.searchParams.set('response_type', 'code');
    url.searchParams.set('access_type', 'offline');
    // prompt=consent: Zoho solo entrega el refresh token cuando se vuelve a dar el permiso
    url.searchParams.set('prompt', 'consent');
    url.searchParams.set('redirect_uri', redirectUri);
    url.searchParams.set('state', this.firmar({ u: usuarioId, exp: Date.now() + 10 * 60_000 }));
    return { url: url.toString() };
  }

  /** Vuelta del botón «Conectar con Zoho». Devuelve cuántas bandejas quedaron conectadas */
  async completarAutorizacion(codigo: string, state: string, redirectUri: string, servidorCuentas?: string) {
    const usuarioId = this.verificar(state);
    const app = await this.app();
    if (!app) throw new BadRequestException('Falta el Client ID de Zoho.');
    // Zoho indica en qué centro de datos está la cuenta; solo se acepta un dominio de Zoho
    const cuentas = servidorCuentas && /^https:\/\/accounts\.zoho\.(com|eu|in|com\.au|jp)$/.test(servidorCuentas) ? servidorCuentas : hostCuentas(app.region);
    const tokens = await pedirToken(cuentas, {
      grant_type: 'authorization_code',
      client_id: app.clientId,
      client_secret: app.clientSecret,
      redirect_uri: redirectUri,
      code: codigo,
    });
    return this.registrarCuentas(tokens, app.region, usuarioId);
  }

  /** Alternativa sin URL de retorno: código generado en la consola de Zoho (Self Client) */
  async conectarConCodigo(codigo: string, usuarioId: string) {
    const app = await this.app();
    if (!app) throw new BadRequestException('Primero guarda el Client ID y el Client Secret de Zoho.');
    const tokens = await pedirToken(hostCuentas(app.region), {
      grant_type: 'authorization_code',
      client_id: app.clientId,
      client_secret: app.clientSecret,
      code: codigo.trim(),
    });
    return this.registrarCuentas(tokens, app.region, usuarioId);
  }

  private async registrarCuentas(tokens: TokensZoho, region: RegionZoho, usuarioId: string) {
    if (!tokens.refresh_token) {
      throw new BadRequestException('Zoho no entregó un permiso permanente (refresh token). Quita el acceso de la app en Zoho y vuelve a conectar.');
    }
    const cuentas = await llamarZoho<CuentaZohoApi[]>('GET', `${hostCorreo(region)}/api/accounts`, tokens.access_token);
    if (!cuentas?.length) throw new BadRequestException('Esa cuenta de Zoho no tiene bandejas de correo.');
    for (const c of cuentas) {
      const email = c.primaryEmailAddress ?? c.mailboxAddress ?? c.emailAddress?.find((e) => e.isPrimary)?.mailId ?? c.emailAddress?.[0]?.mailId ?? '';
      await this.credenciales.guardar(`${PREFIJO_CUENTA}${c.accountId}`, {
        config: { accountId: String(c.accountId), email, nombre: c.displayName ?? c.accountDisplayName ?? email, region, conectadoPor: usuarioId },
        secretos: { refreshToken: tokens.refresh_token },
        estado: EstadoAgente.CONECTADO,
        ultimoError: null,
        conectadoAt: new Date(),
      });
      this.tokens.set(String(c.accountId), { token: tokens.access_token, expira: Date.now() + (tokens.expires_in - 120) * 1000 });
    }
    this.logger.log(`Zoho Mail: ${cuentas.length} bandeja(s) conectada(s)`);
    return { conectadas: cuentas.length };
  }

  async desconectar(accountId: string) {
    const cuenta = await this.cuenta(accountId);
    // Se revoca el permiso en Zoho (si falla, igual se borra del sistema)
    await fetch(`${hostCuentas(cuenta.config.region)}/oauth/v2/token/revoke?token=${encodeURIComponent(cuenta.secretos.refreshToken ?? '')}`, {
      method: 'POST',
      signal: AbortSignal.timeout(10_000),
    }).catch(() => undefined);
    await this.credenciales.borrar(`${PREFIJO_CUENTA}${accountId}`);
    this.tokens.delete(accountId);
    return { desconectada: true };
  }

  // ─── Acceso a la bandeja ───

  private async cuenta(accountId: string) {
    if (!/^\d{1,30}$/.test(accountId)) throw new BadRequestException('Bandeja no válida');
    const c = await this.credenciales.leer<CuentaConfig>(`${PREFIJO_CUENTA}${accountId}`);
    if (!c) throw new NotFoundException('Esa bandeja no está conectada.');
    return c;
  }

  private async acceso(accountId: string): Promise<{ token: string; base: string; cuenta: CuentaConfig }> {
    const c = await this.cuenta(accountId);
    const base = `${hostCorreo(c.config.region)}/api/accounts/${accountId}`;
    const guardado = this.tokens.get(accountId);
    if (guardado && guardado.expira > Date.now()) return { token: guardado.token, base, cuenta: c.config };

    const app = await this.app();
    if (!app || !c.secretos.refreshToken) throw new BadRequestException('La conexión con Zoho está incompleta. Vuelve a conectar la bandeja.');
    try {
      const t = await pedirToken(hostCuentas(c.config.region), {
        grant_type: 'refresh_token',
        client_id: app.clientId,
        client_secret: app.clientSecret,
        refresh_token: c.secretos.refreshToken,
      });
      this.tokens.set(accountId, { token: t.access_token, expira: Date.now() + (t.expires_in - 120) * 1000 });
      if (c.estado !== EstadoAgente.CONECTADO) {
        await this.credenciales.guardar(`${PREFIJO_CUENTA}${accountId}`, { estado: EstadoAgente.CONECTADO, ultimoError: null });
      }
      return { token: t.access_token, base, cuenta: c.config };
    } catch (e) {
      const mensaje = e instanceof Error ? e.message : 'Zoho rechazó la conexión';
      await this.credenciales.guardar(`${PREFIJO_CUENTA}${accountId}`, { estado: EstadoAgente.ERROR, ultimoError: mensaje });
      throw e;
    }
  }

  async carpetas(accountId: string) {
    const { token, base } = await this.acceso(accountId);
    const carpetas = await llamarZoho<CarpetaZohoApi[]>('GET', `${base}/folders`, token);
    const orden = ['Inbox', 'Drafts', 'Sent', 'Spam', 'Trash', 'Outbox'];
    return (carpetas ?? [])
      .map((f) => ({
        id: String(f.folderId),
        nombre: NOMBRES_CARPETA[f.folderType ?? ''] ?? f.folderName,
        tipo: f.folderType ?? 'Custom',
        noLeidos: Number(f.unreadCount ?? 0) || 0,
        total: Number(f.messageCount ?? 0) || 0,
      }))
      .sort((a, b) => {
        const ia = orden.indexOf(a.tipo);
        const ib = orden.indexOf(b.tipo);
        return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib) || a.nombre.localeCompare(b.nombre);
      });
  }

  async mensajes(accountId: string, q: ListarCorreosDto): Promise<CorreoResumen[]> {
    const { token, base } = await this.acceso(accountId);
    const limite = q.limite ?? 30;
    const inicio = q.inicio ?? 1;
    const url = q.buscar?.trim()
      ? `${base}/messages/search?${new URLSearchParams({ searchKey: `entire:${q.buscar.trim()}`, start: String(inicio), limit: String(limite) })}`
      : `${base}/messages/view?${new URLSearchParams({ ...(q.carpeta && { folderId: q.carpeta }), start: String(inicio), limit: String(limite), sortorder: 'false' })}`;
    const lista = (await llamarZoho<MensajeZohoApi[]>('GET', url, token)) ?? [];
    return this.conClientes(lista.map(aResumen));
  }

  async mensaje(accountId: string, carpetaId: string, mensajeId: string) {
    if (!/^\d{1,30}$/.test(carpetaId) || !/^\d{1,30}$/.test(mensajeId)) throw new BadRequestException('Correo no válido');
    const { token, base } = await this.acceso(accountId);
    const [detalle, contenido] = await Promise.all([
      llamarZoho<MensajeZohoApi>('GET', `${base}/folders/${carpetaId}/messages/${mensajeId}/details`, token),
      llamarZoho<{ content?: string }>('GET', `${base}/folders/${carpetaId}/messages/${mensajeId}/content`, token),
    ]);
    // Abrirlo lo marca como leído (si Zoho no lo acepta, no importa)
    void llamarZoho('PUT', `${base}/updatemessage`, token, { mode: 'markAsRead', messageId: [mensajeId] }).catch(() => undefined);
    const [resumen] = await this.conClientes([aResumen({ ...detalle, messageId: mensajeId, folderId: carpetaId })]);
    return { ...resumen, leido: true, cc: decodificar(detalle?.ccAddress ?? ''), html: contenido?.content ?? '' };
  }

  async enviar(accountId: string, dto: EnviarCorreoDto, usuario: UsuarioAutenticado) {
    const { token, base, cuenta } = await this.acceso(accountId);
    const cuerpo = {
      fromAddress: cuenta.email,
      toAddress: dto.para.trim(),
      ...(dto.cc?.trim() && { ccAddress: dto.cc.trim() }),
      subject: dto.asunto.trim(),
      content: htmlCorreoMarca({ cuerpoHtml: parrafosHtml(dto.mensaje) }),
      mailFormat: 'html',
      ...(dto.responderA && { action: 'reply' }),
    };
    await llamarZoho('POST', dto.responderA ? `${base}/messages/${dto.responderA}` : `${base}/messages`, token, cuerpo);

    // Queda en el historial del cliente (el elegido o el que tenga ese correo)
    const destinatarios = dto.para.split(',').map((c) => c.trim().toLowerCase()).filter(Boolean);
    const cliente = dto.clienteId
      ? await this.prisma.cliente.findUnique({ where: { id: dto.clienteId }, select: { id: true } })
      : await this.prisma.cliente.findFirst({ where: { email: { in: destinatarios, mode: 'insensitive' } }, select: { id: true } });
    if (cliente) {
      await this.prisma.actividad.create({
        data: {
          tipo: TipoActividad.SEGUIMIENTO,
          titulo: `Correo: ${dto.asunto.trim().slice(0, 120)}`,
          clienteId: cliente.id,
          responsableId: usuario.id,
          inicio: new Date(),
          estado: EstadoActividad.HECHA,
          notas: `Enviado desde ${cuenta.email} a ${dto.para.trim()}`,
        },
      });
    }
    this.logger.log(`Correo enviado desde ${cuenta.email} por ${usuario.email}`);
    return { enviado: true, registradoEnCliente: Boolean(cliente) };
  }

  /** Últimos correos recibidos de todas las bandejas (lo usa el Cerebro). Nunca falla: devuelve lo que pueda leer. */
  async recientes(limite = 15, buscar?: string) {
    const cuentas = await this.credenciales.listar<CuentaConfig>(PREFIJO_CUENTA);
    const porCuenta = await Promise.all(
      cuentas.map(async (c) => {
        try {
          const lista = await this.mensajes(c.config.accountId, { limite: Math.min(limite, 50), ...(buscar && { buscar }) });
          return lista.map((m) => ({ ...m, bandeja: c.config.email }));
        } catch {
          return [];
        }
      }),
    );
    return {
      bandejas: cuentas.map((c) => c.config.email),
      correos: porCuenta
        .flat()
        .sort((a, b) => (b.fecha ?? '').localeCompare(a.fecha ?? ''))
        .slice(0, limite),
    };
  }

  // ─── Utilidades ───

  private async conClientes(lista: CorreoResumen[]): Promise<CorreoResumen[]> {
    const correos = [...new Set(lista.map((m) => m.de.correo.toLowerCase()).filter(Boolean))];
    if (!correos.length) return lista;
    const clientes = await this.prisma.cliente.findMany({
      where: { email: { in: correos, mode: 'insensitive' } },
      select: { id: true, nombre: true, email: true },
    });
    const porCorreo = new Map(clientes.map((c) => [c.email?.toLowerCase() ?? '', { id: c.id, nombre: c.nombre }]));
    return lista.map((m) => ({ ...m, cliente: porCorreo.get(m.de.correo.toLowerCase()) ?? null }));
  }

  private secreto() {
    return this.config.getOrThrow<string>('JWT_SECRET');
  }

  private firmar(datos: { u: string; exp: number }) {
    const carga = Buffer.from(JSON.stringify(datos)).toString('base64url');
    const firma = createHmac('sha256', this.secreto()).update(`zoho:${carga}`).digest('base64url');
    return `${carga}.${firma}`;
  }

  private verificar(state: string): string {
    const [carga, firma] = (state ?? '').split('.');
    if (!carga || !firma) throw new BadRequestException('La conexión con Zoho no es válida. Vuelve a intentarlo desde el sistema.');
    const esperada = createHmac('sha256', this.secreto()).update(`zoho:${carga}`).digest('base64url');
    const a = Buffer.from(firma);
    const b = Buffer.from(esperada);
    if (a.length !== b.length || !timingSafeEqual(a, b)) throw new BadRequestException('La conexión con Zoho no es válida.');
    const datos = JSON.parse(Buffer.from(carga, 'base64url').toString('utf8')) as { u: string; exp: number };
    if (datos.exp < Date.now()) throw new BadRequestException('El enlace para conectar Zoho venció. Vuelve a intentarlo.');
    return datos.u;
  }
}

// ─── Funciones puras (se prueban sin red) ───

const NOMBRES_CARPETA: Record<string, string> = {
  Inbox: 'Recibidos',
  Drafts: 'Borradores',
  Sent: 'Enviados',
  Spam: 'Spam',
  Trash: 'Papelera',
  Outbox: 'Bandeja de salida',
  Templates: 'Plantillas',
  Snoozed: 'Pospuestos',
};

function regionValida(region?: string): RegionZoho {
  return (REGIONES_ZOHO as readonly string[]).includes(region ?? '') ? (region as RegionZoho) : 'com';
}

/** Zoho devuelve direcciones con entidades HTML ("&lt;ana@x.com&gt;") */
export function decodificar(texto: string): string {
  return texto
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&amp;/g, '&')
    .trim();
}

/** "Ana Pérez <ana@x.com>" → { nombre, correo } */
export function separarRemitente(desde: string, nombreSugerido?: string): { nombre: string; correo: string } {
  const limpio = decodificar(desde);
  const m = limpio.match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/);
  if (m) return { nombre: m[1].trim() || nombreSugerido?.trim() || m[2].trim(), correo: m[2].trim() };
  const correo = limpio.replace(/[<>]/g, '').trim();
  return { nombre: nombreSugerido?.trim() || correo, correo };
}

export function aResumen(m: MensajeZohoApi): CorreoResumen {
  const ms = Number(m.receivedTime ?? m.receivedtime ?? m.sentDateInGMT ?? 0);
  return {
    id: String(m.messageId),
    carpetaId: String(m.folderId),
    hiloId: m.threadId ? String(m.threadId) : null,
    asunto: decodificar(m.subject ?? '') || '(sin asunto)',
    resumen: decodificar(m.summary ?? '').slice(0, 220),
    de: separarRemitente(m.fromAddress ?? '', m.sender ? decodificar(m.sender) : undefined),
    para: decodificar(m.toAddress ?? ''),
    fecha: ms > 0 ? new Date(ms).toISOString() : null,
    // En la lista, Zoho marca el estado de lectura como "0"/"1" o como "unread"/"read" según el endpoint
    leido: !(m.status === '0' || m.status === 'unread'),
    adjuntos: m.hasAttachment === '1' || m.hasAttachment === 'true',
    cliente: null,
  };
}

/** Texto escrito en el sistema → HTML seguro (sin etiquetas del usuario) */
export function textoAHtml(texto: string): string {
  const seguro = texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
  return `<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.5;color:#1f2937">${seguro
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 12px">${p.replace(/\n/g, '<br>')}</p>`)
    .join('')}</div>`;
}
