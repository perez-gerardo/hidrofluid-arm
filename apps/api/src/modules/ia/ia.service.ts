import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import sharp from 'sharp';
import { Plataforma } from '@prisma/client';
import { PrismaService } from '@/modules/prisma/prisma.service';
import { CloudinaryService } from '@/modules/cloudinary/cloudinary.service';
import { AgentesService } from '@/modules/agentes/agentes.service';
import { GeneratePostDto } from './dto/generate-post.dto';
import { GenerateContentDto } from './dto/generate-content.dto';
import { GenerateImageDto } from './dto/generate-image.dto';

type Calidad = 'rapida' | 'alta';
type Formato = 'simple' | 'flyer';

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
  origen: 'pollinations' | 'huggingface' | 'gemini' | 'cloudinary' | 'ot' | 'ollama';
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
  private readonly logger = new Logger(IaService.name);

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
      dto.calidad,
      dto.formato,
      'trabajo',
    );
    return { ...contenido, imagenUrl: imagen.url };
  }

  async generarContenidoLibre(dto: GenerateContentDto): Promise<ContenidoGenerado> {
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

    let imagenUrlFinal = dto.imagenReferenciaUrl;
    if (!imagenUrlFinal) {
      const imagen = await this.generarImagenInterna(
        contenido.sugerenciaImagen || `${dto.tipoServicio}. ${dto.detalles ?? ''}`.trim(),
        undefined,
        dto.calidad,
        dto.formato,
        dto.modo ?? 'publicidad',
      );
      imagenUrlFinal = imagen.url;
    }

    return { ...contenido, imagenUrl: imagenUrlFinal };
  }

  async generarImagen(dto: GenerateImageDto): Promise<ImagenGenerada> {
    let fotoOrigen: string | undefined;
    if (dto.ordenId) {
      const orden = await this.obtenerOrden(dto.ordenId);
      fotoOrigen = orden.imagenes[0]?.url;
    }
    return this.generarImagenInterna(dto.prompt, fotoOrigen, dto.calidad, dto.formato, dto.modo ?? 'publicidad');
  }

  // ─── variación visual ────────────────────────────────────────────────────────
  // Samplear uno distinto por llamada garantiza que el mismo servicio produzca
  // imágenes con composición diferente en cada generación.
  private static readonly PERSPECTIVAS = [
    'close-up macro shot',
    'wide angle establishing shot',
    'eye-level documentary view',
    'three-quarter angle perspective',
    'overhead top-down view',
    'low angle looking up',
  ] as const;

  private static readonly ILUMINACIONES = [
    'bright natural daylight streaming through windows',
    'warm fluorescent workshop overhead lighting',
    'cool LED industrial lamps, crisp shadows',
    'dramatic directional side lighting',
    'soft diffused light, minimal shadows',
  ] as const;

  private static readonly AMBIENTES = [
    'organized industrial workshop Lima Peru',
    'professional maintenance facility, clean workbenches',
    'modern service center, tools neatly arranged on pegboard',
    'industrial repair shop with metallic equipment racks',
    'well-lit technician workspace, South America',
  ] as const;

  private elegirAleatorio<T>(arr: readonly T[]): T {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  private construirPromptFotografico(tema: string, formato: Formato, modo: 'publicidad' | 'trabajo'): string {
    const perspectiva = this.elegirAleatorio(IaService.PERSPECTIVAS);
    const iluminacion = this.elegirAleatorio(IaService.ILUMINACIONES);
    const sinTexto = formato === 'flyer' ? ', no text, no logos, no watermarks, plain background only' : '';

    if (modo === 'publicidad') {
      const estilos = [
        'clean studio product photograph',
        'professional commercial advertising photo',
        'corporate lifestyle photograph',
      ] as const;
      return [
        `${perspectiva} ${this.elegirAleatorio(estilos)} of ${tema}`,
        'modern professional industrial company',
        iluminacion,
        'clean polished environment, no grime, no wear marks',
        'premium stock photo quality',
        'no distorted hands or faces',
        'no AI artifacts',
      ].join(', ') + sinTexto;
    }

    // modo === 'trabajo' — documental/realista
    const ambiente = this.elegirAleatorio(IaService.AMBIENTES);
    return [
      `${perspectiva} documentary photograph of ${tema}`,
      ambiente,
      iluminacion,
      'detailed metallic surfaces and industrial equipment visible',
      'authentic wear marks, realistic workshop conditions',
      'photorealistic commercial photography',
      'sharp focus throughout frame, high detail',
      'no distorted hands or faces',
      'no AI artifacts',
    ].join(', ') + sinTexto;
  }

  private async enriquecerPromptParaImagen(tema: string, apiKey: string, modo: 'publicidad' | 'trabajo'): Promise<string> {
    try {
      const genAI = this.agentes.crearClienteGemini(apiKey);
      const modelId = await this.agentes.obtenerModeloGemini().catch(() => 'gemini-1.5-flash');
      const model = genAI.getGenerativeModel({ model: modelId });
      const instruccionModo = modo === 'publicidad'
        ? 'Style: COMMERCIAL ADVERTISING PHOTO — clean, polished, bright lighting, modern equipment as props, no grime, premium stock photo aesthetic. Emphasize equipment type and professional presentation.'
        : 'Style: REALISTIC DOCUMENTARY PHOTO — hands-on action in progress, specific part names with wear marks, authentic workshop environment, natural realism.';
      const resultado = await model.generateContent(
        `You are a visual prompt engineer for AI image generation (FLUX.1 flux-realism model).
Convert this industrial service description into a specific, vivid English visual scene.

Service: "${tema}"
${instruccionModo}

Rules:
- Start with the main subject (specific equipment or action verb)
- Include exact technical details: part names, textures, visible components
- NO company names, NO logos, NO visible text in the scene
- Maximum 55 words, reply with ONLY the scene description, no quotes, no explanation

Examples trabajo: "Technician tightening bolts on disassembled three-phase electric motor, copper windings exposed, worn metal casing, wrenches on workbench"
Examples publicidad: "Gleaming hydraulic pump unit under studio lighting, chrome pressure fittings, clean warehouse backdrop, impeccable professional finish"`,
      );
      const texto = resultado.response.text().trim().replace(/^["']|["']$/g, '');
      if (texto.length > 15 && texto.length < 350) {
        return texto;
      }
    } catch {
      // Gemini falló — el tema original funciona como fallback
    }
    return tema;
  }

  private async llamarImagenHuggingFace(prompt: string, token: string, calidad: Calidad): Promise<Buffer | null> {
    const modelo = calidad === 'alta' ? 'black-forest-labs/FLUX.1-dev' : 'black-forest-labs/FLUX.1-schnell';
    // Seed aleatorio: FLUX con el mismo prompt y seed distinto genera imágenes diferentes.
    // Sin seed el modelo puede devolver la misma imagen cacheada para prompts idénticos.
    const seed = Math.floor(Math.random() * 2_147_483_647);
    try {
      const res = await fetch(
        `https://router.huggingface.co/hf-inference/models/${modelo}`,
        {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            inputs: prompt,
            parameters: {
              seed,
              num_inference_steps: calidad === 'alta' ? 28 : 4,
              guidance_scale: calidad === 'alta' ? 7.5 : 3.5,
            },
          }),
        },
      );
      if (!res.ok) throw new Error(`Hugging Face respondió con error: ${res.status}`);
      return Buffer.from(await res.arrayBuffer());
    } catch (error) {
      this.logger.error(`Error llamando a Hugging Face: ${error instanceof Error ? error.message : String(error)}`);
      return null;
    }
  }

  /**
   * Img2img vía instruct-pix2pix: toma una foto real (de la OT) y la mejora hacia una foto
   * de marketing. Resultado: parece foto real porque lo es — solo se mejoran iluminación y
   * composición. Mucho más creíble que generación desde cero.
   */
  private async llamarImg2ImgHuggingFace(fotoUrl: string, prompt: string, token: string): Promise<Buffer | null> {
    try {
      const fotoRes = await fetch(fotoUrl, { signal: AbortSignal.timeout(15000) });
      if (!fotoRes.ok) return null;
      const fotoBase64 = Buffer.from(await fotoRes.arrayBuffer()).toString('base64');

      const res = await fetch(
        'https://router.huggingface.co/hf-inference/models/timbrooks/instruct-pix2pix',
        {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            inputs: fotoBase64,
            parameters: {
              prompt: `Professional commercial marketing photograph, bright clean lighting, sharp focus, ${prompt}`,
              num_inference_steps: 20,
              image_guidance_scale: 1.5,
              guidance_scale: 7.5,
            },
          }),
        },
      );
      if (!res.ok) return null;
      return Buffer.from(await res.arrayBuffer());
    } catch (error) {
      this.logger.error(`Img2img fallido: ${error instanceof Error ? error.message : String(error)}`);
      return null;
    }
  }

  /**
   * Pollinations.ai — API completamente gratuita (sin clave), usa FLUX bajo el capó.
   * `flux-realism` produce fotos industriales significativamente más fotorrealistas
   * que FLUX.1-schnell de HuggingFace. `enhance=true` mejora el prompt automáticamente.
   */
  private async llamarPollinationsAi(prompt: string, modo: 'publicidad' | 'trabajo'): Promise<Buffer | null> {
    const seed = Math.floor(Math.random() * 999999);
    const model = modo === 'trabajo' ? 'flux-realism' : 'flux';
    const encodedPrompt = encodeURIComponent(prompt);
    const url = `https://image.pollinations.ai/prompt/${encodedPrompt}?width=1080&height=1080&seed=${seed}&model=${model}&nologo=true&enhance=true`;
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(60000) });
      if (!res.ok) return null;
      const contentType = res.headers.get('content-type') ?? '';
      if (!contentType.startsWith('image/')) return null;
      return Buffer.from(await res.arrayBuffer());
    } catch (error) {
      this.logger.warn(`Pollinations.ai falló: ${error instanceof Error ? error.message : String(error)}`);
      return null;
    }
  }

  /**
   * Compone una foto generada por IA (sin texto) con una plantilla SVG real de marca encima —
   * validado manualmente como la única forma confiable de tener texto legible en una pieza de
   * marketing IA (los modelos de difusión renderizan texto mal, siempre). Referencia visual:
   * docs/ejemplos-marketing/flyer_hidrofluid_ejemplo.png.
   */
  private async generarFlyer(fotoBuffer: Buffer, sugerencia: string): Promise<Buffer> {
    const TAMANO = 1080;
    const overlay = `
<svg xmlns="http://www.w3.org/2000/svg" width="${TAMANO}" height="${TAMANO}">
  <defs>
    <linearGradient id="bandaSuperior" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#0f172a" stop-opacity="0.85" />
      <stop offset="100%" stop-color="#0f172a" stop-opacity="0" />
    </linearGradient>
    <linearGradient id="bandaInferior" x1="0%" y1="100%" x2="0%" y2="0%">
      <stop offset="0%" stop-color="#0f172a" stop-opacity="0.9" />
      <stop offset="100%" stop-color="#0f172a" stop-opacity="0" />
    </linearGradient>
  </defs>
  <rect x="0" y="0" width="${TAMANO}" height="180" fill="url(#bandaSuperior)"/>
  <text x="40" y="70" fill="#ffffff" font-family="Arial, Helvetica, sans-serif" font-size="40" font-weight="900" letter-spacing="2">HIDROFLUID SERVICE</text>
  <text x="40" y="105" fill="#f59e0b" font-family="Arial, Helvetica, sans-serif" font-size="20" font-weight="700" letter-spacing="1">${this.escapeXml(sugerencia.slice(0, 60).toUpperCase())}</text>
  <rect x="0" y="${TAMANO - 160}" width="${TAMANO}" height="160" fill="url(#bandaInferior)"/>
  <text x="${TAMANO / 2}" y="${TAMANO - 70}" fill="#ffffff" font-family="Arial, Helvetica, sans-serif" font-size="26" font-weight="700" text-anchor="middle">SOLICITA TU SERVICIO</text>
  <text x="${TAMANO / 2}" y="${TAMANO - 35}" fill="#f59e0b" font-family="Arial, Helvetica, sans-serif" font-size="24" font-weight="900" text-anchor="middle">946 897 942 &#160;•&#160; 971 537 667</text>
</svg>
`.trim();

    return sharp(fotoBuffer)
      .resize(TAMANO, TAMANO, { fit: 'cover' })
      .composite([{ input: Buffer.from(overlay), top: 0, left: 0 }])
      .png()
      .toBuffer();
  }

  private escapeXml(unsafe: string): string {
    return unsafe.replace(/[<>&'"]/g, (c) => {
      switch (c) {
        case '<': return '&lt;';
        case '>': return '&gt;';
        case '&': return '&amp;';
        case '\'': return '&apos;';
        case '"': return '&quot;';
        default: return c;
      }
    });
  }

  private async generarImagenInterna(
    sugerencia: string,
    fotoOrigenUrl?: string,
    calidad: Calidad = 'rapida',
    formato: Formato = 'simple',
    modo: 'publicidad' | 'trabajo' = 'trabajo',
  ): Promise<ImagenGenerada> {
    const hfToken = process.env.HF_ACCESS_TOKEN;

    // ── 1. Foto real de la OT — siempre tiene prioridad, nunca parece "de IA" ──
    if (fotoOrigenUrl) {
      if (calidad === 'alta' && hfToken) {
        const mejorada = await this.llamarImg2ImgHuggingFace(fotoOrigenUrl, sugerencia, hfToken);
        if (mejorada) {
          const bufferFinal = formato === 'flyer' ? await this.generarFlyer(mejorada, sugerencia) : mejorada;
          const subida = await this.cloudinary.subirBufferGenerado(bufferFinal, 'hidrofluid/ia-generadas');
          return { ...subida, origen: 'huggingface' };
        }
      }
      if (formato === 'flyer') {
        try {
          const fotoRes = await fetch(fotoOrigenUrl, { signal: AbortSignal.timeout(15000) });
          if (fotoRes.ok) {
            const fotoBuffer = Buffer.from(await fotoRes.arrayBuffer());
            const bufferFlyer = await this.generarFlyer(fotoBuffer, sugerencia);
            const subida = await this.cloudinary.subirBufferGenerado(bufferFlyer, 'hidrofluid/ia-generadas');
            return { ...subida, origen: 'ot' };
          }
        } catch { /* continúa */ }
      }
      // Simple sin mejora: devolver la foto real tal cual
      return { url: fotoOrigenUrl, publicId: 'foto-origen', origen: 'ot' };
    }

    // ── Prompt enriquecido (Gemini convierte descripción en escena visual concreta) ──
    const apiKeyGemini = await this.agentes.obtenerApiKeyGemini();
    const temaEnriquecido = apiKeyGemini
      ? await this.enriquecerPromptParaImagen(sugerencia, apiKeyGemini, modo)
      : sugerencia;
    const fullPrompt = this.construirPromptFotografico(temaEnriquecido, formato, modo);
    this.logger.log(`IA imagen [${modo}]: ${fullPrompt.slice(0, 120)}...`);

    // ── 2. Pollinations.ai (free, flux-realism — más fotorrealista que FLUX schnell) ──
    const imagenPollinations = await this.llamarPollinationsAi(fullPrompt, modo);
    if (imagenPollinations) {
      const bufferFinal = formato === 'flyer' ? await this.generarFlyer(imagenPollinations, sugerencia) : imagenPollinations;
      const subida = await this.cloudinary.subirBufferGenerado(bufferFinal, 'hidrofluid/ia-generadas');
      return { ...subida, origen: 'pollinations' };
    }

    // ── 3. HuggingFace FLUX (fallback) ────────────────────────────────────────
    if (hfToken?.trim()) {
      try {
        const imagenHF = await this.llamarImagenHuggingFace(fullPrompt, hfToken, calidad);
        if (imagenHF) {
          const bufferFinal = formato === 'flyer' ? await this.generarFlyer(imagenHF, sugerencia) : imagenHF;
          const subida = await this.cloudinary.subirBufferGenerado(bufferFinal, 'hidrofluid/ia-generadas');
          return { ...subida, origen: 'huggingface' };
        }
      } catch {
        this.logger.warn('HuggingFace falló, intentando Gemini Imagen...');
      }
    }

    // ── 4. Gemini Imagen ───────────────────────────────────────────────────────
    if (apiKeyGemini) {
      try {
        const imagenGemini = await this.llamarImagenGemini(sugerencia, apiKeyGemini);
        if (imagenGemini) {
          const subida = await this.cloudinary.subirBufferGenerado(imagenGemini, 'hidrofluid/ia-generadas');
          return { ...subida, origen: 'gemini' };
        }
      } catch {
        this.logger.warn('Gemini Imagen falló...');
      }
    }

    // ── 5. Unsplash curado (imágenes industriales por categoría de servicio) ──
    try {
      const textToSearch = sugerencia.toLowerCase();
      let photoId = 'photo-1504917595217-d4dc5ebe6122'; // Default: herramientas/técnico

      if (textToSearch.includes('tablero') || textToSearch.includes('electr') || textToSearch.includes('cable') || textToSearch.includes('plc')) {
        photoId = 'photo-1621905251189-08b45d6a269e'; // Tablero Eléctrico / Circuitos
      } else if (textToSearch.includes('motor') || textToSearch.includes('bobina') || textToSearch.includes('trifasico') || textToSearch.includes('rotor')) {
        photoId = 'photo-1537462715879-360eeb61a0bc'; // Maquinaria / Motor metálico
      } else if (textToSearch.includes('aire') || textToSearch.includes('acondicionado') || textToSearch.includes('clima') || textToSearch.includes('hvac')) {
        photoId = 'photo-1585338107529-13afc5f02586'; // Climatización / Ductos
      } else if (textToSearch.includes('bomba') || textToSearch.includes('presion') || textToSearch.includes('tuberia') || textToSearch.includes('valvula')) {
        photoId = 'photo-1581092160607-ee22621dd758'; // Tuberías industriales / Presión
      } else if (textToSearch.includes('hidrolavadora') || textToSearch.includes('karcher') || textToSearch.includes('limpieza')) {
        photoId = 'photo-1527689368864-3a821dbccc34'; // Limpieza industrial / Planta limpia
      }

      const res = await fetch(`https://images.unsplash.com/${photoId}?auto=format&fit=crop&w=1080&h=1080&q=80`);
      if (res.ok) {
        const buffer = Buffer.from(await res.arrayBuffer());
        const subida = await this.cloudinary.subirBufferGenerado(buffer, 'hidrofluid/ia-generadas');
        return { ...subida, origen: 'cloudinary' };
      }
    } catch (error) {
      this.logger.error('Error al descargar placeholder de Unsplash curado');
    }

    // ── 6. SVG offline — fallback absoluto sin red ────────────────────────────
    try {
      const svgString = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1080" width="1080" height="1080">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0f172a" />
      <stop offset="100%" stop-color="#1e293b" />
    </linearGradient>
    <linearGradient id="brandGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#3b82f6" />
      <stop offset="100%" stop-color="#60a5fa" />
    </linearGradient>
  </defs>
  <rect width="1080" height="1080" fill="url(#bg)"/>
  
  <!-- Estructuras geométricas modernas -->
  <circle cx="900" cy="150" r="300" fill="none" stroke="#3b82f6" stroke-width="4" opacity="0.1"/>
  <circle cx="100" cy="900" r="400" fill="none" stroke="#f59e0b" stroke-width="6" opacity="0.08"/>
  <rect x="-100" y="300" width="300" height="300" rx="50" transform="rotate(45)" fill="#3b82f6" opacity="0.03"/>
  <rect x="800" y="600" width="400" height="400" rx="80" transform="rotate(15)" fill="#f59e0b" opacity="0.03"/>

  <!-- Encabezado de Marca -->
  <g transform="translate(540, 150)">
    <text fill="#ffffff" font-family="system-ui, -apple-system, sans-serif" font-size="54" font-weight="900" text-anchor="middle" letter-spacing="6">HIDROFLUID SERVICE</text>
    <text y="50" fill="url(#brandGrad)" font-family="system-ui, -apple-system, sans-serif" font-size="22" font-weight="700" text-anchor="middle" letter-spacing="4">INGENIERÍA &amp; MANTENIMIENTO INDUSTRIAL</text>
  </g>

  <!-- Tarjeta Central de Contenido -->
  <rect x="140" y="320" width="800" height="480" rx="32" fill="#0f172a" fill-opacity="0.7" stroke="#334155" stroke-width="3"/>
  
  <!-- Icono o Detalle de Diseño -->
  <path d="M540,380 L580,440 L500,440 Z" fill="#f59e0b"/>
  <circle cx="540" cy="425" r="10" fill="#0f172a"/>
  
  <!-- Textos de Servicio -->
  <text x="540" y="500" fill="#f59e0b" font-family="system-ui, -apple-system, sans-serif" font-size="38" font-weight="800" text-anchor="middle">${this.escapeXml(sugerencia.slice(0, 50))}</text>
  
  <rect x="240" y="550" width="600" height="2" fill="#334155"/>

  <!-- Descripción detallada -->
  <text x="540" y="610" fill="#e2e8f0" font-family="system-ui, -apple-system, sans-serif" font-size="24" font-weight="500" text-anchor="middle">${this.escapeXml(sugerencia.slice(0, 60))}</text>
  <text x="540" y="660" fill="#94a3b8" font-family="system-ui, -apple-system, sans-serif" font-size="20" text-anchor="middle">${this.escapeXml(sugerencia.slice(60, 130))}</text>
  <text x="540" y="700" fill="#94a3b8" font-family="system-ui, -apple-system, sans-serif" font-size="20" text-anchor="middle">${this.escapeXml(sugerencia.slice(130, 200))}</text>

  <!-- Sello de Garantia -->
  <rect x="440" y="740" width="200" height="40" rx="20" fill="#1e293b" stroke="#3b82f6" stroke-width="1.5"/>
  <text x="540" y="766" fill="#60a5fa" font-family="system-ui, -apple-system, sans-serif" font-size="16" font-weight="bold" text-anchor="middle">GARANTÍA DE OPERATIVIDAD</text>

  <!-- Banner de Contacto Inferior -->
  <rect x="0" y="940" width="1080" height="140" fill="#1e293b"/>
  <text x="540" y="1000" fill="#ffffff" font-family="system-ui, -apple-system, sans-serif" font-size="26" font-weight="bold" text-anchor="middle">SOLICITA UNA COTIZACIÓN E INSPECCIÓN TÉCNICA</text>
  <text x="540" y="1045" fill="#f59e0b" font-family="system-ui, -apple-system, sans-serif" font-size="22" font-weight="bold" text-anchor="middle">📞 946 897 942 · 971 537 667  •  hidrofluid@hotmail.com</text>
</svg>
`.trim();

      const buffer = Buffer.from(svgString);
      try {
        const subida = await this.cloudinary.subirImagen(buffer, 'image/svg+xml', 'hidrofluid/ia-generadas');
        return { ...subida, origen: 'cloudinary' };
      } catch (uploadError) {
        this.logger.warn(`No se pudo subir el SVG a Cloudinary, usando Data URI: ${uploadError instanceof Error ? uploadError.message : String(uploadError)}`);
        const base64Svg = buffer.toString('base64');
        return {
          url: `data:image/svg+xml;base64,${base64Svg}`,
          publicId: 'svg-offline',
          origen: 'cloudinary',
        };
      }
    } catch (error) {
      this.logger.error('Fallo absoluto en cascada de imagen local/Data URI');
      throw new Error('No se pudo generar la imagen ni el fallback local.');
    }
  }

  private async llamarImagenGemini(prompt: string, apiKey: string): Promise<Buffer | null> {
    const modelos = ['imagen-4.0-generate-001', 'imagen-4.0-fast-generate-001'];

    for (const modelo of modelos) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${modelo}:predict?key=${apiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              instances: [{
                prompt: `A highly professional advertising flyer for an industrial engineering company named "HIDROFLUID". Include corporate graphic design elements, geometric shapes, blue and orange colors, and bold typography. It must look like a real marketing advertisement. Main subject: ${prompt}. High quality, 4k.`,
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
    plataforma: Plataforma[],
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

    try {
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
    } catch (error) {
      this.logger.error('Error al parsear JSON de Ollama');
      throw new Error('Respuesta de IA Ollama inválida o malformada');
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

  private async llamarGeminiLibre(dto: GenerateContentDto, apiKey: string): Promise<ContenidoGenerado> {
    const modelo = await this.agentes.obtenerModeloGemini();
    const genAI = this.agentes.crearClienteGemini(apiKey);
    const model = genAI.getGenerativeModel({ model: modelo });
    const maxCaracteres = dto.plataforma.includes(Plataforma.INSTAGRAM) ? 2200 : 63206;

    const prompt = `
Eres el experto redactor creativo de marketing para la empresa HIDROFLUID SERVICE S.A.C.
Genera un post de publicidad y marketing de alta conversión para las plataformas: ${dto.plataforma.join(', ')}.

DATOS DEL TRABAJO A PROMOCIONAR:
- Servicio: ${dto.tipoServicio}
- Detalles del trabajo: ${dto.detalles ?? 'Mantenimiento preventivo y correctivo'}
- Tono: ${dto.tono ?? 'profesional'}

INSTRUCCIONES DE FORMATO PARA EL CAPTION (DEBES SEGUIRLAS ESTRICTAMENTE):
1. Inicia con un título gancho en MAYÚSCULAS con emojis como 💢 y ❗️.
2. Escribe una descripción profesional y atractiva basada en los datos del trabajo, enfocada en la calidad del servicio de HIDROFLUID.
3. Agrega una sección estructurada con emojis de herramientas 🛠️👷‍♂️ titulada "Servicios Especializados de Hidrofluid:"
4. Agrega una lista con el emoji ✅ que contenga los servicios clave de Hidrofluid:
   ✅ Mantenimiento y Reparación de Motores Eléctricos (Trifásicos y Monofásicos)
   ✅ Servicio Técnico de Hidrolavadoras Industriales (Especialistas en Kärcher y Multimarca)
   ✅ Alquiler de Máquinas y Herramientas Industriales
   ✅ Equipos de Taller: Diagnóstico Automotriz, Pintura y Planchado
   ✅ Distribución de Insumos y Repuestos (Loctite, Lubricantes, EPP)
5. Agrega dos viñetas con el emoji 🔰:
   🔰 Trabajos con Garantía de Operatividad
   🔰 Atendemos en Todo Lima y Provincias
6. Agrega el siguiente bloque de datos de contacto EXACTAMENTE (no cambiar ningún dato):
   📞 946 897 942 · 971 537 667
   📧 hidrofluid@hotmail.com
   📍 Santa Anita, Lima · Atendemos en todo Lima y Provincias
   👉 WhatsApp: https://wa.me/51946897942
7. Genera entre 18 y 22 hashtags en español e inglés — usa TODOS estos grupos:
   Marca: #Hidrofluid #HidrofluidService #HidrofluidSAC #ServicioTecnicoLima
   Industria: #MantenimientoIndustrial #Hidraulica #Neumatica #MotoresElectricos #BombasIndustriales
   Ubicación: #Lima #Peru #SantaAnitaLima #LimaPeru #PeruIndustrial
   Calidad: #GarantiaDeOperatividad #CalidadTotal #IngenieriaIndustrial #TecnicosEspecializados
   Y agrega 3 hashtags específicos del tipo de servicio del post.
8. Limita el texto del caption a un máximo de ${maxCaracteres} caracteres.
9. Para el campo "sugerenciaImagen": describe en INGLÉS una escena fotográfica real y específica del equipo o servicio mencionado (sin marcas, sin texto, sin logos en la escena). Ejemplo: "technician inspecting hydraulic pump, pressure gauges visible, industrial hoses, workshop bench". Máximo 20 palabras.

Responde ÚNICAMENTE con un objeto JSON válido, sin textos adicionales, sin bloques de código markdown:
{"titulo":"","caption":"","hashtags":[],"sugerenciaImagen":""}
`.trim();

    const resultado = await model.generateContent(prompt);
    await this.registrarTokensGemini(resultado.response);

    const texto = resultado.response.text();
    const match = texto.match(/\{[\s\S]*\}/);
    if (!match) throw new Error('Sin JSON');

    try {
      const parsed = JSON.parse(match[0]) as ContenidoGenerado;
      return {
        titulo: parsed.titulo ?? `${dto.tipoServicio} — HIDROFLUID`,
        caption: parsed.caption ?? '',
        hashtags: Array.isArray(parsed.hashtags) ? parsed.hashtags : [],
        sugerenciaImagen: parsed.sugerenciaImagen ?? dto.tipoServicio,
      };
    } catch (error) {
      this.logger.error('Error al parsear JSON de Gemini Libre');
      throw new Error('Respuesta de IA Gemini libre inválida o malformada');
    }
  }

  private borradorLibreLocal(dto: GenerateContentDto): ContenidoGenerado {
    const detalle = dto.detalles?.trim() || 'Servicio ejecutado con enfoque técnico y seguimiento comercial.';
    // sugerenciaImagen en inglés: se usa directamente como prompt para FLUX
    const sugerenciaVisual = dto.detalles
      ? `industrial technician working on ${dto.tipoServicio}, ${dto.detalles}, workshop bench, metallic tools`
      : `industrial equipment for ${dto.tipoServicio} service, workshop setting, metallic components`;
    return {
      titulo: `${dto.tipoServicio} — HIDROFLUID SERVICE`,
      caption: `Trabajo técnico realizado por HIDROFLUID SERVICE S.A.C.\n\n${detalle}\n\nContamos con atención especializada para mantenimiento, reparación y soporte técnico industrial.\n\n📞 946 897 942 · 971 537 667\n📧 hidrofluid@hotmail.com\n📍 Santa Anita, Lima\n👉 https://wa.me/51946897942`,
      hashtags: ['#Hidrofluid', '#HidrofluidService', '#HidrofluidSAC', '#ServicioTecnico', '#ServicioTecnicoLima', '#MantenimientoIndustrial', '#Hidraulica', '#Neumatica', '#MotoresElectricos', '#BombasIndustriales', '#Lima', '#Peru', '#SantaAnitaLima', '#LimaPeru', '#PeruIndustrial', '#GarantiaDeOperatividad', '#CalidadTotal', '#IngenieriaIndustrial'],
      sugerenciaImagen: sugerenciaVisual,
    };
  }

  private async llamarGemini(
    orden: OrdenContexto,
    plataforma: Plataforma[],
    tono: string,
    apiKey: string,
  ): Promise<ContenidoGenerado> {
    const modelo = await this.agentes.obtenerModeloGemini();
    const genAI = this.agentes.crearClienteGemini(apiKey);
    const model = genAI.getGenerativeModel({ model: modelo });
    const maxCaracteres = plataforma.includes(Plataforma.INSTAGRAM) ? 2200 : 63206;
    const nombreCliente = orden.cliente?.nombre ?? 'cliente';

    const prompt = `
Eres el experto redactor creativo de marketing para la empresa HIDROFLUID SERVICE S.A.C.
Genera un post de publicidad y marketing de alta conversión para las plataformas: ${plataforma.join(', ')}.

DATOS DEL TRABAJO REALIZADO (CONTEXTO DE LA ORDEN DE TRABAJO):
- Orden de Trabajo: ${orden.numero}
- Cliente: ${nombreCliente}
- Problema reportado: ${orden.problemaReportado}
- Diagnóstico técnico: ${orden.diagnostico ?? 'Mantenimiento preventivo'}
- Trabajo realizado: ${orden.trabajoRealizado ?? 'Mantenimiento y puesta en marcha'}
- Tono: ${tono}

INSTRUCCIONES DE FORMATO PARA EL CAPTION (DEBES SEGUIRLAS ESTRICTAMENTE):
1. Inicia con un título gancho en MAYÚSCULAS con emojis como 💢 y ❗️.
2. Escribe una descripción profesional y atractiva que explique el caso de éxito técnico para el cliente ${nombreCliente}, destacando el profesionalismo de HIDROFLUID.
3. Agrega una sección estructurada con emojis de herramientas 🛠️👷‍♂️ titulada "Servicios Especializados de Hidrofluid:"
4. Agrega una lista con el emoji ✅ que contenga los servicios clave de Hidrofluid:
   ✅ Mantenimiento y Reparación de Motores Eléctricos (Trifásicos y Monofásicos)
   ✅ Servicio Técnico de Hidrolavadoras Industriales (Especialistas en Kärcher y Multimarca)
   ✅ Alquiler de Máquinas y Herramientas Industriales
   ✅ Equipos de Taller: Diagnóstico Automotriz, Pintura y Planchado
   ✅ Distribución de Insumos y Repuestos (Loctite, Lubricantes, EPP)
5. Agrega dos viñetas con el emoji 🔰:
   🔰 Trabajos con Garantía de Operatividad
   🔰 Atendemos en Todo Lima y Provincias
6. Agrega el siguiente bloque de datos de contacto EXACTAMENTE (no cambiar ningún dato):
   📞 946 897 942 · 971 537 667
   📧 hidrofluid@hotmail.com
   📍 Santa Anita, Lima · Atendemos en todo Lima y Provincias
   👉 WhatsApp: https://wa.me/51946897942
7. Genera entre 18 y 22 hashtags en español e inglés — usa TODOS estos grupos:
   Marca: #Hidrofluid #HidrofluidService #HidrofluidSAC #ServicioTecnicoLima
   Industria: #MantenimientoIndustrial #Hidraulica #Neumatica #MotoresElectricos #BombasIndustriales
   Ubicación: #Lima #Peru #SantaAnitaLima #LimaPeru #PeruIndustrial
   Calidad: #GarantiaDeOperatividad #CalidadTotal #IngenieriaIndustrial #TecnicosEspecializados
   Y agrega 3 hashtags específicos del tipo de servicio del post.
8. Limita el texto del caption a un máximo de ${maxCaracteres} caracteres.
9. Para el campo "sugerenciaImagen": describe en INGLÉS una escena fotográfica real y específica del equipo o trabajo realizado (sin marcas, sin texto, sin logos). Ejemplo: "repaired hydraulic pump on workbench, pressure gauge, copper fittings, industrial hoses". Máximo 20 palabras.

Responde ÚNICAMENTE con un objeto JSON válido, sin textos adicionales, sin bloques de código markdown:
{"titulo":"","caption":"","hashtags":[],"sugerenciaImagen":""}
`.trim();

    const resultado = await model.generateContent(prompt);
    await this.registrarTokensGemini(resultado.response);

    const texto = resultado.response.text();
    const match = texto.match(/\{[\s\S]*\}/);
    if (!match) throw new Error('Sin JSON');

    try {
      const parsed = JSON.parse(match[0]) as ContenidoGenerado;
      return {
        titulo: parsed.titulo ?? `Servicio técnico — ${orden.numero}`,
        caption: parsed.caption ?? '',
        hashtags: Array.isArray(parsed.hashtags) ? parsed.hashtags : [],
        sugerenciaImagen: parsed.sugerenciaImagen ?? `${orden.problemaReportado} repaired, industrial workshop`,
      };
    } catch (error) {
      this.logger.error('Error al parsear JSON de Gemini');
      throw new Error('Respuesta de IA Gemini (OT) inválida o malformada');
    }
  }

  private async registrarTokensGemini(response: { usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number } }) {
    const entrada = response.usageMetadata?.promptTokenCount ?? 0;
    const salida = response.usageMetadata?.candidatesTokenCount ?? 0;
    if (entrada || salida) {
      await this.agentes.registrarUsoGemini(entrada, salida);
    }
  }

  private generarBorradorLocal(orden: OrdenContexto, plataforma: Plataforma[]): ContenidoGenerado {
    const nombreCliente = orden.cliente?.nombre ?? 'nuestro cliente';
    const trabajo = orden.trabajoRealizado ?? orden.problemaReportado;
    const esInstagram = plataforma.includes(Plataforma.INSTAGRAM);

    // sugerenciaImagen en inglés para FLUX — describe la escena real del trabajo
    const sugerenciaVisual = orden.diagnostico
      ? `${orden.problemaReportado} service completed, ${orden.diagnostico}, industrial workshop, metallic components`
      : `industrial maintenance service completed: ${orden.problemaReportado}, workshop bench, tools${esInstagram ? ', square composition' : ''}`;

    return {
      titulo: `Servicio técnico completado — ${orden.numero}`,
      caption: `✅ Trabajo completado con éxito para ${nombreCliente}.\n\n${trabajo}\n\nEn HIDROFLUID SERVICE S.A.C. garantizamos calidad y precisión en cada servicio.\n\n📞 946 897 942 · 971 537 667\n📧 hidrofluid@hotmail.com\n📍 Santa Anita, Lima\n👉 https://wa.me/51946897942`,
      hashtags: ['#Hidrofluid', '#HidrofluidService', '#HidrofluidSAC', '#ServicioTecnico', '#ServicioTecnicoLima', '#MantenimientoIndustrial', '#Hidraulica', '#Neumatica', '#MotoresElectricos', '#Lima', '#Peru', '#SantaAnitaLima', '#LimaPeru', '#PeruIndustrial', '#GarantiaDeOperatividad', '#CalidadTotal', '#IngenieriaIndustrial', '#TecnicosEspecializados'],
      sugerenciaImagen: sugerenciaVisual,
    };
  }
}
