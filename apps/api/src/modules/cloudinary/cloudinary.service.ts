import { Injectable, BadRequestException } from '@nestjs/common';
import { v2 as cloudinary, UploadApiResponse } from 'cloudinary';
import { Readable } from 'stream';
import { AgentesService } from '@/modules/agentes/agentes.service';

const IMAGENES_PERMITIDAS = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const VIDEOS_PERMITIDOS = ['video/mp4', 'video/webm', 'video/quicktime'];
const MAX_IMAGEN_MB = 10;
const MAX_VIDEO_MB = 100;

@Injectable()
export class CloudinaryService {
  constructor(private readonly agentes: AgentesService) {}

  private async asegurarConfig() {
    const creds = await this.agentes.obtenerCredencialesCloudinary();
    if (!creds) {
      throw new BadRequestException('Cloudinary no configurado. Ve a Agentes (IA) para agregar credenciales.');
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
    const resultado = await this.subir(buffer, mimetype, carpeta, 'image');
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
    const resultado = await this.subir(buffer, mimetype, carpeta, esVideo ? 'video' : 'image');
    await this.agentes.registrarUsoCloudinary();
    return { ...resultado, tipo: esVideo ? 'VIDEO' : 'IMAGEN' };
  }

  async subirBufferGenerado(
    buffer: Buffer,
    carpeta = 'hidrofluid/ia-generadas',
  ): Promise<{ url: string; publicId: string }> {
    await this.asegurarConfig();
    const resultado = await this.subir(buffer, 'image/png', carpeta, 'image');
    await this.agentes.registrarUsoCloudinary();
    return resultado;
  }

  async crearPiezaMarketing(
    prompt: string,
    fotoOrigenUrl?: string,
  ): Promise<{ url: string; publicId: string }> {
    await this.asegurarConfig();
    const carpeta = 'hidrofluid/ia-generadas';
    const textoMarca = encodeURIComponent('HIDROFLUID SERVICE');

    if (fotoOrigenUrl) {
      const resultado = await cloudinary.uploader.upload(fotoOrigenUrl, {
        folder: carpeta,
        resource_type: 'image',
        transformation: [
          { width: 1080, height: 1080, crop: 'fill', gravity: 'auto' },
          {
            overlay: {
              font_family: 'Arial',
              font_size: 36,
              font_weight: 'bold',
              text: textoMarca,
            },
            color: '#3B82F6',
            gravity: 'south',
            y: 40,
            background: 'rgb:00000080',
          },
        ],
      });
      await this.agentes.registrarUsoCloudinary();
      return { url: resultado.secure_url, publicId: resultado.public_id };
    }

    const urlGenerada = cloudinary.url('sample', {
      secure: true,
      transformation: [
        { width: 1080, height: 1080, crop: 'fill', background: 'rgb:3B82F6' },
        {
          overlay: {
            font_family: 'Arial',
            font_size: 42,
            font_weight: 'bold',
            text: encodeURIComponent('HIDROFLUID'),
          },
          color: 'white',
          gravity: 'north',
          y: 80,
        },
        {
          overlay: {
            font_family: 'Arial',
            font_size: 24,
            text: encodeURIComponent(prompt.slice(0, 60)),
          },
          color: 'white',
          gravity: 'center',
          width: 900,
          crop: 'fit',
        },
      ],
    });

    const resultado = await cloudinary.uploader.upload(urlGenerada, {
      folder: carpeta,
      resource_type: 'image',
    });
    await this.agentes.registrarUsoCloudinary();

    return { url: resultado.secure_url, publicId: resultado.public_id };
  }

  async eliminarImagen(publicId: string): Promise<void> {
    await this.asegurarConfig();
    await cloudinary.uploader.destroy(publicId);
  }

  private subir(
    buffer: Buffer,
    mimetype: string,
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
            reject(new BadRequestException('Error al subir archivo a Cloudinary'));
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
