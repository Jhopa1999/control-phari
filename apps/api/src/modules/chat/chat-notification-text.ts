import { previewText } from './chat-text';

/**
 * Textos de las notificaciones del chat (design §4.4). Funciones puras. El
 * título de una notificación agrupada empieza por el contador
 * («3 mensajes nuevos de Rafael»): `groupedCount` lo lee de ahí.
 */
export function chatDirectText(input: {
  count: number;
  senderName: string;
  body: string;
}): { title: string; message: string } {
  if (input.count <= 1) {
    return {
      title: `Mensaje de ${input.senderName}`,
      message: `${input.senderName}: ${previewText(input.body, 120)}`,
    };
  }
  const title = `${input.count} mensajes nuevos de ${input.senderName}`;
  return { title, message: `${title}. Último: ${previewText(input.body, 120)}` };
}

export function chatMentionText(input: {
  count: number;
  senderName: string;
  /** «el canal «X»», «el grupo «X»» o «un mensaje directo». */
  where: string;
  body: string;
}): { title: string; message: string } {
  if (input.count <= 1) {
    return {
      title: `${input.senderName} te mencionó`,
      message: `${input.senderName} te mencionó en ${input.where}: ${previewText(input.body, 120)}`,
    };
  }
  const title = `${input.count} menciones nuevas`;
  return {
    title,
    message: `${title}. La última, de ${input.senderName} en ${input.where}: ${previewText(input.body, 120)}`,
  };
}
