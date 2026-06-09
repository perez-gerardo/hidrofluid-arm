import { Injectable, NotFoundException } from '@nestjs/common';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { Plataforma } from '@prisma/client';
import { PrismaService } from '@/modules/prisma/prisma.service';
import { CloudinaryService } from '@/modules/cloudinary/cloudinary.service';
import { AgentesService } from '@/modules/agentes/agentes.service';
import { GeneratePostDto } from './dto/generate-post.dto';
import { GenerateContentDto } from './dto/generate-content.dto';
import { GenerateImageDto } from './dto/generate-image.dto';

export interface ContenidoGenerado {
  titulo: string;
  caption: string;
  hashtags: string[];
  sugerenciaImagen: string;
  imagenUrl?: string;
}

export interface ImagenGenerada {
  url: string;
  publicId: string;
  origen: 'gemini' | 'cloudinary' | 'ot' | 'ollama';
}

type OrdenContexto = {
  numero: string;
  problemaReportado: string;
  diagnostico?: string | null;
  trabajoRealizado?: string | null;
  cliente?: { nombre: string } | null;
  imagenes: { url: string; tipo: string }[];
};

@Injectable()
export class IaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cloudinary: CloudinaryService,
    private readonly agentes: AgentesService,
  ) {}

  async generarPost(dto: GeneratePostDto): Promise<ContenidoGenerado> {
    const orden = await this.obtenerOrden(dto.ordenId);
    const contenido = await this.generarTextoDesdeOrden(orden, dto.plataforma, dto.tono ?? 'profesional');
    const imagen = await this.generarImagenInterna(
      contenido.sugerenciaImagen,
      orden.imagenes[0]?.url,
      dto.ordenId,
    );
    return { ...contenido, imagenUrl: imagen.url };
  }

  async generarContenidoLibre(dto: GenerateContentDto): Promise<ContenidoGenerado> {
    const promptImagen = `${dto.tipoServicio}. ${dto.detalles ?? ''}`.trim();
    const apiKey = await this.agentes.obtenerApiKeyGemini();

    let contenido: ContenidoGenerado;
    if (!apiKey) {
      contenido = await this.borradorLibreConFallback(dto);
    } else {
      try {
        contenido = await this.llamarGeminiLibre(dto, apiKey);
      } catch {
        contenido = await this.borradorLibreConFallback(dto);
      }
    }

    const imagen = await this.generarImagenInterna(contenido.sugerenciaImagen, undefined, undefined, promptImagen);
    return { ...contenido, imagenUrl: imagen.url };
  }

  async generarImagen(dto: GenerateImageDto): Promise<ImagenGenerada> {
    let fotoOrigen: string | undefined;
    if (dto.ordenId) {
      const orden = await this.obtenerOrden(dto.ordenId);
      fotoOrigen = orden.imagenes[0]?.url;
    }
    return this.generarImagenInterna(dto.prompt, fotoOrigen, dto.ordenId, dto.prompt);
  }

  private async generarImagenInterna(
    sugerencia: string,
    fotoOrigenUrl?: string,
    _ordenId?: string,
    promptExtra?: string,
  ): Promise<ImagenGenerada> {
    const prompt = promptExtra ?? sugerencia;
    const apiKey = await this.agentes.obtenerApiKeyGemini();

    if (apiKey) {
      try {
        const imagenGemini = await this.llamarImagenGemini(prompt, apiKey);
        if (imagenGemini) {
          const subida = await this.cloudinary.subirBufferGenerado(imagenGemini);
          return { ...subida, origen: 'gemini' };
        }
      } catch {
        /* fallback */
      }
    }

    if (fotoOrigenUrl) {
      const pieza = await this.cloudinary.crearPiezaMarketing(prompt, fotoOrigenUrl);
      return { ...pieza, origen: 'ot' };
    }

    const pieza = await this.cloudinary.crearPiezaMarketing(prompt);
    return { ...pieza, origen: 'cloudinary' };
  }

  private async llamarImagenGemini(prompt: string, apiKey: string): Promise<Buffer | null> {
    const modelos = ['imagen-3.0-generate-002', 'imagen-3.0-fast-generate-001'];

    for (const modelo of modelos) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${modelo}:predict?key=${apiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              instances: [{
                prompt: `Foto profesional de servicio técnico industrial peruano, estilo corporativo azul celeste y blanco, marca HIDROFLUID: ${prompt}`,
              }],
              parameters: { sampleCount: 1, aspectRatio: '1:1' },
            }),
          },
        );

        if (!res.ok) continue;

        const json = (await res.json()) as {
          predictions?: { bytesBase64Encoded?: string }[];
        };

        const base64 = json.predictions?.[0]?.bytesBase64Encoded;
        if (base64) {
          await this.agentes.registrarUsoGemini(0, 1);
          return Buffer.from(base64, 'base64');
        }
      } catch {
        continue;
      }
    }

    return null;
  }

  private async generarTextoDesdeOrden(
    orden: OrdenContexto,
    plataforma: Plataforma,
    tono: string,
  ): Promise<ContenidoGenerado> {
    const apiKey = await this.agentes.obtenerApiKeyGemini();
    if (!apiKey) {
      return this.generarBorradorLocal(orden, plataforma);
    }
    try {
      return await this.llamarGemini(orden, plataforma, tono, apiKey);
    } catch {
      return this.generarBorradorLocal(orden, plataforma);
    }
  }

  private async borradorLibreConFallback(dto: GenerateContentDto): Promise<ContenidoGenerado> {
    const ollamaUrl = await this.agentes.obtenerOllamaBaseUrl();
    if (ollamaUrl) {
      try {
        return await this.llamarOllama(dto, ollamaUrl);
      } catch {
        /* local */
      }
    }
    return this.borradorLibreLocal(dto);
  }

  private async llamarOllama(dto: GenerateContentDto, baseUrl: string): Promise<ContenidoGenerado> {
    const agente = await this.prisma.configuracionAgente.findUnique({
      where: { tipo: 'OLLAMA' },
    });
    const modelo = agente?.modelo || 'llama3.2';

    const res = await fetch(`${baseUrl.replace(/\/$/, '')}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: modelo,
        prompt: `Genera un post de marketing para HIDROFLUID sobre: ${dto.tipoServicio}. ${dto.detalles ?? ''}. Responde en JSON con titulo, caption, hashtags array, sugerenciaImagen.`,
        stream: false,
      }),
      signal: AbortSignal.timeout(60000),
    });

    if (!res.ok) throw new Error('Ollama no respondió');

    const json = (await res.json()) as { response?: string };
    const match = json.response?.match(/\{[\s\S]*\}/);
    if (!match) throw new Error('Sin JSON de Ollama');

    const parsed = JSON.parse(match[0]) as ContenidoGenerado;
    await this.prisma.configuracionAgente.updateMany({
      where: { tipo: 'OLLAMA' },
      data: { solicitudes: { increment: 1 } },
    });

    return {
      titulo: parsed.titulo ?? `${dto.tipoServicio} — HIDROFLUID`,
      caption: parsed.caption ?? '',
      hashtags: Array.isArray(parsed.hashtags) ? parsed.hashtags : ['#Hidrofluid'],
      sugerenciaImagen: parsed.sugerenciaImagen ?? dto.tipoServicio,
    };
  }

  private async obtenerOrden(ordenId: string): Promise<OrdenContexto> {
    const orden = await this.prisma.ordenTrabajo.findUnique({
      where: { id: ordenId },
      include: {
        cliente: { select: { nombre: true } },
        imagenes: { select: { url: true, tipo: true }, orderBy: { createdAt: 'asc' }, take: 3 },
      },
    });
    if (!orden) {
      throw new NotFoundException(`Orden de trabajo ${ordenId} no encontrada`);
    }
    return orden;
  }

  private async llamarGeminiLibre(dto: GenerateContentDto, apiKey: string): Promise<ContenidoGenerado> {
    const modelo = await this.agentes.obtenerModeloGemini();
    const genAI = this.agentes.crearClienteGemini(apiKey);
    const model = genAI.getGenerativeModel({ model: modelo });
    const maxCaracteres = dto.plataforma === Plataforma.INSTAGRAM ? 2200 : 63206;

    const prompt = `
Eres el asistente de marketing de HIDROFLUID SERVICE S.A.C.
Genera contenido para ${dto.plataforma}.
SERVICIO: ${dto.tipoServicio}
DETALLES: ${dto.detalles ?? 'Sin detalles'}
TONO: ${dto.tono ?? 'profesional'}
Máximo ${maxCaracteres} caracteres.

Responde ÚNICAMENTE con JSON:
{"titulo":"","caption":"","hashtags":[],"sugerenciaImagen":""}
`.trim();

    const resultado = await model.generateContent(prompt);
    await this.registrarTokensGemini(resultado.response);

    const texto = resultado.response.text();
    const match = texto.match(/\{[\s\S]*\}/);
    if (!match) throw new Error('Sin JSON');

    const parsed = JSON.parse(match[0]) as ContenidoGenerado;
    return {
      titulo: parsed.titulo ?? `${dto.tipoServicio} — HIDROFLUID`,
      caption: parsed.caption ?? '',
      hashtags: Array.isArray(parsed.hashtags) ? parsed.hashtags : [],
      sugerenciaImagen: parsed.sugerenciaImagen ?? dto.tipoServicio,
    };
  }

  private borradorLibreLocal(dto: GenerateContentDto): ContenidoGenerado {
    const detalle = dto.detalles?.trim() || 'Servicio ejecutado con enfoque técnico y seguimiento comercial.';
    return {
      titulo: `${dto.tipoServicio} — HIDROFLUID SERVICE`,
      caption: `Trabajo técnico realizado por HIDROFLUID SERVICE S.A.C.\n\n${detalle}\n\nContamos con atención especializada para mantenimiento, reparación y soporte técnico industrial.\n\n📞 946 897 942 | 971 537 667`,
      hashtags: ['#Hidrofluid', '#ServicioTecnico', '#MantenimientoIndustrial', '#Peru', '#Hidraulica', '#Neumatica'],
      sugerenciaImagen: `Imagen profesional de ${dto.tipoServicio} con branding azul celeste HIDROFLUID`,
    };
  }

  private async llamarGemini(
    orden: OrdenContexto,
    plataforma: Plataforma,
    tono: string,
    apiKey: string,
  ): Promise<ContenidoGenerado> {
    const modelo = await this.agentes.obtenerModeloGemini();
    const genAI = this.agentes.crearClienteGemini(apiKey);
    const model = genAI.getGenerativeModel({ model: modelo });
    const maxCaracteres = plataforma === Plataforma.INSTAGRAM ? 2200 : 63206;
    const nombreCliente = orden.cliente?.nombre ?? 'cliente';

    const prompt = `
Eres el asistente de marketing de HIDROFLUID SERVICE S.A.C.
Genera contenido para ${plataforma} sobre trabajo técnico completado.

OT: ${orden.numero}
Cliente: ${nombreCliente}
Problema: ${orden.problemaReportado}
Diagnóstico: ${orden.diagnostico ?? 'N/A'}
Trabajo: ${orden.trabajoRealizado ?? 'N/A'}
Tono: ${tono}
Máximo ${maxCaracteres} caracteres.

Responde ÚNICAMENTE con JSON:
{"titulo":"","caption":"","hashtags":[],"sugerenciaImagen":""}
`.trim();

    const resultado = await model.generateContent(prompt);
    await this.registrarTokensGemini(resultado.response);

    const texto = resultado.response.text();
    const match = texto.match(/\{[\s\S]*\}/);
    if (!match) throw new Error('Sin JSON');

    const parsed = JSON.parse(match[0]) as ContenidoGenerado;
    return {
      titulo: parsed.titulo ?? `Servicio técnico — ${orden.numero}`,
      caption: parsed.caption ?? '',
      hashtags: Array.isArray(parsed.hashtags) ? parsed.hashtags : [],
      sugerenciaImagen: parsed.sugerenciaImagen ?? 'Foto del trabajo realizado',
    };
  }

  private async registrarTokensGemini(response: { usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number } }) {
    const entrada = response.usageMetadata?.promptTokenCount ?? 0;
    const salida = response.usageMetadata?.candidatesTokenCount ?? 0;
    if (entrada || salida) {
      await this.agentes.registrarUsoGemini(entrada, salida);
    }
  }

  private generarBorradorLocal(orden: OrdenContexto, plataforma: Plataforma): ContenidoGenerado {
    const nombreCliente = orden.cliente?.nombre ?? 'nuestro cliente';
    const trabajo = orden.trabajoRealizado ?? orden.problemaReportado;

    return {
      titulo: `Servicio técnico completado — ${orden.numero}`,
      caption: `✅ Trabajo completado con éxito para ${nombreCliente}.\n\n${trabajo}\n\nEn HIDROFLUID SERVICE S.A.C. garantizamos calidad y precisión en cada servicio.\n\n📞 946 897 942 | 971 537 667`,
      hashtags: ['#Hidrofluid', '#ServicioTecnico', '#MantenimientoIndustrial', '#Hidraulica', '#Peru', '#Lima'],
      sugerenciaImagen: `Foto del trabajo ${plataforma === Plataforma.INSTAGRAM ? '1:1' : ''} con marca Hidrofluid`,
    };
  }
}
