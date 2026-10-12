import { HttpException, HttpStatus } from '@nestjs/common';

/**
 * Error de Meta Graph API ya traducido a un mensaje legible en español. Es una HttpException (502: el fallo
 * está en el servicio externo) para que el usuario vea el motivo y no un "Error interno" genérico.
 */
export class MetaGraphError extends HttpException {
  constructor(
    message: string,
    public readonly codigoMeta?: number,
    public readonly subcodigoMeta?: number,
  ) {
    super(message, HttpStatus.BAD_GATEWAY);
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
    return new MetaGraphError(mensajeCrudo, code, subcode);
  }
}
