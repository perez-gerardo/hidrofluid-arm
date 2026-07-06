/** Error de Meta Graph API ya traducido a un mensaje legible en español */
export class MetaGraphError extends Error {
  constructor(
    message: string,
    public readonly codigoMeta?: number,
    public readonly subcodigoMeta?: number,
  ) {
    super(message);
    this.name = 'MetaGraphError';
  }

  /** Traduce el cuerpo de error { error: { message, code, error_subcode } } de Graph API */
  static desdeRespuesta(cuerpo: unknown): MetaGraphError {
    const err = (cuerpo as { error?: { message?: string; code?: number; error_subcode?: number } })?.error;
    const code = err?.code;
    const subcode = err?.error_subcode;
    const mensajeCrudo = err?.message ?? 'Error desconocido de Meta Graph API';

    if (code === 190) {
      return new MetaGraphError(
        'Token de acceso expirado o inválido. Vuelve a generarlo en Meta for Developers.',
        code,
        subcode,
      );
    }
    if (code === 100 && subcode === 33) {
      return new MetaGraphError(
        'Permisos insuficientes o ID de página/cuenta incorrecto.',
        code,
        subcode,
      );
    }
    if (mensajeCrudo.toLowerCase().includes('fetch') || mensajeCrudo.toLowerCase().includes('download')) {
      return new MetaGraphError(
        'Meta no pudo descargar la imagen. Verifica que la URL sea pública (Cloudinary).',
        code,
        subcode,
      );
    }
    return new MetaGraphError(mensajeCrudo, code, subcode);
  }
}
