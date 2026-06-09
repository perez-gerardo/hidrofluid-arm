import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { Plataforma } from '@prisma/client';
import { PrismaService } from '@/modules/prisma/prisma.service';
import { GeneratePostDto } from './dto/generate-post.dto';

export interface ContenidoGenerado {
  titulo: string;
  caption: string;
  hashtags: string[];
  sugerenciaImagen: string;
}

@Injectable()
export class IaService {
  private readonly genAI: GoogleGenerativeAI;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {
    const apiKey = this.config.get<string>('GEMINI_API_KEY') ?? '';
    this.genAI = new GoogleGenerativeAI(apiKey);
  }

  async generarPost(dto: GeneratePostDto): Promise<ContenidoGenerado> {
    const orden = await this.prisma.ordenTrabajo.findUnique({
      where: { id: dto.ordenId },
      include: {
        cliente: { select: { nombre: true } },
        imagenes: { select: { url: true, tipo: true }, orderBy: { createdAt: 'asc' }, take: 3 },
      },
    });

    if (!orden) {
      throw new NotFoundException(`Orden de trabajo ${dto.ordenId} no encontrada`);
    }

    const apiKey = this.config.get<string>('GEMINI_API_KEY');
    if (!apiKey || apiKey === 'AIza...') {
      return this.generarBorradorLocal(orden, dto.plataforma);
    }

    try {
      return await this.llamarGemini(orden, dto.plataforma, dto.tono ?? 'profesional');
    } catch {
      // Si falla la API de Gemini, devolvemos borrador local
      return this.generarBorradorLocal(orden, dto.plataforma);
    }
  }

  private async llamarGemini(
    orden: {
      numero: string;
      problemaReportado: string;
      diagnostico?: string | null;
      trabajoRealizado?: string | null;
      cliente?: { nombre: string } | null;
      imagenes: { url: string; tipo: string }[];
    },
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

    // Extraer el JSON de la respuesta
    const match = texto.match(/\{[\s\S]*\}/);
    if (!match) {
      throw new Error('Respuesta de Gemini sin JSON válido');
    }

    const parsed = JSON.parse(match[0]) as ContenidoGenerado;
    return {
      titulo: parsed.titulo ?? `Servicio técnico completado — ${orden.numero}`,
      caption: parsed.caption ?? '',
      hashtags: Array.isArray(parsed.hashtags) ? parsed.hashtags : [],
      sugerenciaImagen: parsed.sugerenciaImagen ?? 'Usar foto del trabajo realizado',
    };
  }

  private generarBorradorLocal(
    orden: {
      numero: string;
      problemaReportado: string;
      trabajoRealizado?: string | null;
      cliente?: { nombre: string } | null;
    },
    plataforma: Plataforma,
  ): ContenidoGenerado {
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
