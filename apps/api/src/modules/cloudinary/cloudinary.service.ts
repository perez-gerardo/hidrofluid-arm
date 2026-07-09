import { Injectable, BadRequestException } from '@nestjs/common';
import { v2 as cloudinary, UploadApiResponse } from 'cloudinary';
import { Readable } from 'stream';
import { AgentesService } from '@/modules/agentes/agentes.service';

const IMAGENES_PERMITIDAS = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml'];
const VIDEOS_PERMITIDOS = ['video/mp4', 'video/webm', 'video/quicktime'];
const MAX_IMAGEN_MB = 10;
const MAX_VIDEO_MB = 100;

@Injectable()
export class CloudinaryService {
  constructor(private readonly agentes: AgentesService) {}

  private async asegurarConfig() {
    const creds = await this.agentes.obtenerCredencialesCloudinary();
    if (!creds || !creds.cloud_name || !creds.api_key || !creds.api_secret) {
      throw new BadRequestException('Cloudinary no configurado. Faltan claves en el archivo .env o en la base de datos.');
    }
    cloudinary.config(creds);
    return creds;
  }

  async subirImagen(
    buffer: Buffer,
    mimetype: string,
    carpeta = 'hidrofluid/ordenes',
  ): Promise<{ url: string; publicId: string }> {
    if (!IMAGENES_PERMITIDAS.includes(mimetype)) {
      throw new BadRequestException('Formato de imagen no permitido');
    }
    if (buffer.length > MAX_IMAGEN_MB * 1024 * 1024) {
      throw new BadRequestException(`La imagen supera ${MAX_IMAGEN_MB} MB`);
    }
    await this.asegurarConfig();
    const resultado = await this.subir(buffer, carpeta, 'image');
    await this.agentes.registrarUsoCloudinary();
    return resultado;
  }

  async subirMedia(
    buffer: Buffer,
    mimetype: string,
    carpeta = 'hidrofluid/contenido',
  ): Promise<{ url: string; publicId: string; tipo: 'IMAGEN' | 'VIDEO' }> {
    const esVideo = VIDEOS_PERMITIDOS.includes(mimetype);
    const esImagen = IMAGENES_PERMITIDAS.includes(mimetype);

    if (!esVideo && !esImagen) {
      throw new BadRequestException('Formato no permitido. Use JPG, PNG, WebP, GIF, MP4 o WebM.');
    }

    const maxMb = esVideo ? MAX_VIDEO_MB : MAX_IMAGEN_MB;
    if (buffer.length > maxMb * 1024 * 1024) {
      throw new BadRequestException(`El archivo supera ${maxMb} MB`);
    }

    await this.asegurarConfig();
    const resultado = await this.subir(buffer, carpeta, esVideo ? 'video' : 'image');
    await this.agentes.registrarUsoCloudinary();
    return { ...resultado, tipo: esVideo ? 'VIDEO' : 'IMAGEN' };
  }

  async subirBufferGenerado(
    buffer: Buffer,
    carpeta = 'hidrofluid/ia-generadas',
  ): Promise<{ url: string; publicId: string }> {
    await this.asegurarConfig();
    const resultado = await this.subir(buffer, carpeta, 'image');
    await this.agentes.registrarUsoCloudinary();
    return resultado;
  }

  async eliminarImagen(publicId: string): Promise<void> {
    await this.asegurarConfig();
    await cloudinary.uploader.destroy(publicId);
  }

  async listarImagenes(limit = 80): Promise<Array<{
    id: string;
    publicId: string;
    url: string;
    folder?: string;
    width?: number;
    height?: number;
    format?: string;
    createdAt?: string;
  }>> {
    await this.asegurarConfig();

    const maxResults = Math.min(Math.max(Number(limit) || 80, 1), 100);
    const resultado = await cloudinary.search
      .expression('resource_type:image')
      .sort_by('created_at', 'desc')
      .max_results(maxResults)
      .execute();

    const resources = Array.isArray(resultado?.resources) ? resultado.resources : [];
    return resources.map((resource: {
      public_id: string;
      secure_url: string;
      folder?: string;
      width?: number;
      height?: number;
      format?: string;
      created_at?: string;
    }) => ({
      id: resource.public_id,
      publicId: resource.public_id,
      url: resource.secure_url,
      folder: resource.folder,
      width: resource.width,
      height: resource.height,
      format: resource.format,
      createdAt: resource.created_at,
    }));
  }

  private subir(
    buffer: Buffer,
    carpeta: string,
    resourceType: 'image' | 'video',
  ): Promise<{ url: string; publicId: string }> {
    return new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder: carpeta,
          resource_type: resourceType,
          ...(resourceType === 'image'
            ? { transformation: [{ quality: 'auto', fetch_format: 'auto' }] }
            : {}),
        },
        (error, result: UploadApiResponse | undefined) => {
          if (error || !result) {
            console.error('CLOUDINARY UPLOAD ERROR:', error);
            reject(new BadRequestException(`Error al subir archivo a Cloudinary: ${error?.message || 'Error desconocido'}`));
            return;
          }
          resolve({ url: result.secure_url, publicId: result.public_id });
        },
      );

      const readable = new Readable();
      readable.push(buffer);
      readable.push(null);
      readable.pipe(uploadStream);
    });
  }
}
