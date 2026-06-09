import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { Plataforma } from '@prisma/client';
import { PrismaService } from '@/modules/prisma/prisma.service';
import { CloudinaryService } from '@/modules/cloudinary/cloudinary.service';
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
  origen: 'gemini' | 'cloudinary' | 'ot';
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
  private readonly genAI: GoogleGenerativeAI;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly cloudinary: CloudinaryService,
  ) {
    const apiKey = this.config.get<string>('GEMINI_API_KEY') ?? '';
    this.genAI = new GoogleGenerativeAI(apiKey);
  }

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
    const apiKey = this.config.get<string>('GEMINI_API_KEY');
    const promptImagen = `${dto.tipoServicio}. ${dto.detalles ?? ''}`.trim();

    let contenido: ContenidoGenerado;
    if (!apiKey || apiKey === 'AIza...') {
      contenido = this.borradorLibreLocal(dto);
    } else {
      try {
        contenido = await this.llamarGeminiLibre(dto);
      } catch {
        contenido = this.borradorLibreLocal(dto);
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
    ordenId?: string,
    promptExtra?: string,
  ): Promise<ImagenGenerada> {
    const prompt = promptExtra ?? sugerencia;
    const apiKey = this.config.get<string>('GEMINI_API_KEY');

    if (apiKey && apiKey !== 'AIza...') {
      try {
        const imagenGemini = await this.llamarImagenGemini(prompt);
        if (imagenGemini) {
          const subida = await this.cloudinary.subirBufferGenerado(imagenGemini);
          return { ...subida, origen: 'gemini' };
        }
      } catch {
        /* continuar con fallback */
      }
    }

    if (fotoOrigenUrl) {
      const pieza = await this.cloudinary.crearPiezaMarketing(prompt, fotoOrigenUrl);
      return { ...pieza, origen: 'ot' };
    }

    const pieza = await this.cloudinary.crearPiezaMarketing(prompt);
    return { ...pieza, origen: 'cloudinary' };
  }

  /** Intenta generar imagen con Imagen vía API REST de Google */
  private async llamarImagenGemini(prompt: string): Promise<Buffer | null> {
    const apiKey = this.config.get<string>('GEMINI_API_KEY');
    if (!apiKey) return null;

    const modelos = [
      'imagen-3.0-generate-002',
      'imagen-3.0-fast-generate-001',
    ];

    for (const modelo of modelos) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${modelo}:predict?key=${apiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              instances: [{ prompt: `Foto profesional de servicio técnico industrial peruano, estilo corporativo azul celeste y blanco, marca HIDROFLUID: ${prompt}` }],
              parameters: { sampleCount: 1, aspectRatio: '1:1' },
            }),
          },
        );

        if (!res.ok) continue;

        const json = (await res.json()) as {
          predictions?: { bytesBase64Encoded?: string; mimeType?: string }[];
        };

        const base64 = json.predictions?.[0]?.bytesBase64Encoded;
        if (base64) {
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
    const apiKey = this.config.get<string>('GEMINI_API_KEY');
    if (!apiKey || apiKey === 'AIza...') {
      return this.generarBorradorLocal(orden, plataforma);
    }
    try {
      return await this.llamarGemini(orden, plataforma, tono);
    } catch {
      return this.generarBorradorLocal(orden, plataforma);
    }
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

  private async llamarGeminiLibre(dto: GenerateContentDto): Promise<ContenidoGenerado> {
    const model = this.genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
    const maxCaracteres = dto.plataforma === Plataforma.INSTAGRAM ? 2200 : 63206;

    const prompt = `
Eres el asistente de marketing de HIDROFLUID SERVICE S.A.C., empresa peruana de servicios hidráulicos e industriales.
Genera contenido para ${dto.plataforma}.

SERVICIO: ${dto.tipoServicio}
DETALLES: ${dto.detalles ?? 'Sin detalles adicionales'}
TONO: ${dto.tono ?? 'profesional'}
Máximo ${maxCaracteres} caracteres en el caption.

Responde ÚNICAMENTE con JSON válido:
{
  "titulo": "Título corto (max 80 chars)",
  "caption": "Caption completo",
  "hashtags": ["#Hidrofluid", "...hasta 10"],
  "sugerenciaImagen": "Descripción visual para generar imagen de marketing"
}
`.trim();

    const resultado = await model.generateContent(prompt);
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
  ): Promise<ContenidoGenerado> {
    const model = this.genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
    const maxCaracteres = plataforma === Plataforma.INSTAGRAM ? 2200 : 63206;
    const nombreCliente = orden.cliente?.nombre ?? 'cliente';

    const prompt = `
Eres el asistente de marketing de HIDROFLUID SERVICE S.A.C., empresa peruana de servicios hidráulicos e industriales.
Genera contenido atractivo para ${plataforma} sobre un trabajo técnico completado.

DATOS DEL SERVICIO:
- OT: ${orden.numero}
- Cliente: ${nombreCliente}
- Problema reportado: ${orden.problemaReportado}
- Diagnóstico: ${orden.diagnostico ?? 'No especificado'}
- Trabajo realizado: ${orden.trabajoRealizado ?? 'No especificado'}
- Fotos disponibles: ${orden.imagenes.length}

INSTRUCCIONES:
- Tono: ${tono}
- Máximo ${maxCaracteres} caracteres para el caption
- Destaca la calidad del servicio, la experiencia técnica y el resultado obtenido
- Incluye llamado a la acción al final
- Los hashtags deben ser relevantes para el sector industrial/hidráulico peruano

Responde ÚNICAMENTE con un JSON válido con esta estructura exacta:
{
  "titulo": "Título corto del post (max 80 chars)",
  "caption": "Caption completo del post",
  "hashtags": ["#Hidrofluid", "#ServicioTecnico", "...hasta 10 hashtags"],
  "sugerenciaImagen": "Descripción de qué imagen usar o cómo editarla"
}
`.trim();

    const resultado = await model.generateContent(prompt);
    const texto = resultado.response.text();
    const match = texto.match(/\{[\s\S]*\}/);
    if (!match) throw new Error('Respuesta de Gemini sin JSON válido');

    const parsed = JSON.parse(match[0]) as ContenidoGenerado;
    return {
      titulo: parsed.titulo ?? `Servicio técnico completado — ${orden.numero}`,
      caption: parsed.caption ?? '',
      hashtags: Array.isArray(parsed.hashtags) ? parsed.hashtags : [],
      sugerenciaImagen: parsed.sugerenciaImagen ?? 'Usar foto del trabajo realizado',
    };
  }

  private generarBorradorLocal(orden: OrdenContexto, plataforma: Plataforma): ContenidoGenerado {
    const nombreCliente = orden.cliente?.nombre ?? 'nuestro cliente';
    const trabajo = orden.trabajoRealizado ?? orden.problemaReportado;

    return {
      titulo: `Servicio técnico completado — ${orden.numero}`,
      caption: `✅ Trabajo completado con éxito para ${nombreCliente}.\n\n${trabajo}\n\nEn HIDROFLUID SERVICE S.A.C. garantizamos calidad y precisión en cada servicio. Contáctanos para una evaluación gratuita.\n\n📞 946 897 942 | 971 537 667`,
      hashtags: [
        '#Hidrofluid',
        '#ServicioTecnico',
        '#MantenimientoIndustrial',
        '#Hidraulica',
        '#Peru',
        '#Lima',
        '#CalidadIndustrial',
        '#Neumatica',
      ],
      sugerenciaImagen:
        `Usar foto del trabajo ${plataforma === Plataforma.INSTAGRAM ? '(formato cuadrado 1:1)' : ''} con logo de Hidrofluid en la esquina.`,
    };
  }
}
