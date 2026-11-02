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
    const whatsapp = code === undefined ? undefined : MENSAJES_WHATSAPP[code];
    if (whatsapp) return new MetaGraphError(whatsapp, code, subcode);
    return new MetaGraphError(mensajeCrudo, code, subcode);
  }
}

/** Errores frecuentes de la WhatsApp Cloud API, explicados en español */
const MENSAJES_WHATSAPP: Record<number, string> = {
  131030:
    'Ese número no está en la lista de destinatarios permitidos. Con el número de prueba de Meta solo se puede escribir a los números verificados en Meta for Developers → WhatsApp → Configuración de la API → Para.',
  131047:
    'Pasaron más de 24 horas desde el último mensaje del cliente en WhatsApp. Para escribirle, envía una plantilla aprobada o espera a que él escriba primero.',
  131026:
    'WhatsApp no pudo entregar el mensaje: el número no tiene WhatsApp o no aceptó los mensajes de empresas.',
  131056: 'Se enviaron demasiados mensajes seguidos al mismo número. Espera unos minutos e inténtalo de nuevo.',
  131048: 'Meta bloqueó el envío por posible spam. Revisa la calidad de los mensajes antes de insistir.',
  131031: 'La cuenta de WhatsApp Business está bloqueada o restringida por Meta. Revisa el estado en el Administrador de WhatsApp.',
  131009: 'WhatsApp rechazó los datos del mensaje. Revisa el número y el contenido.',
  132000: 'La plantilla necesita más variables de las que se enviaron.',
  132001: 'La plantilla no existe o no está aprobada en ese idioma.',
  132005: 'El texto de la plantilla con las variables es demasiado largo.',
  133010: 'El número de teléfono de WhatsApp Business no está registrado todavía. Termina el registro en Meta.',
  130429: 'Se alcanzó el límite de mensajes por segundo. Espera un momento e inténtalo de nuevo.',
};
