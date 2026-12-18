import { entityRef } from '../notification/notification-text';
import { previewText } from './project-note-text';

/**
 * Textos de las notificaciones de la bitácora (BL-095, 4.5). Funciones puras. El
 * título de una notificación agrupada empieza por el contador («3 menciones
 * nuevas en la bitácora»): `groupedCount` lo lee de ahí.
 */

/** «PRY-0042 «Título»» o «la tarea PRY-0042-T07 «Título»». */
export function noteTarget(input: {
  taskCode: string | null;
  taskTitle: string | null;
  requestCode: string;
  requestTitle: string;
}): string {
  return input.taskCode
    ? `la tarea ${entityRef(input.taskCode, input.taskTitle ?? '')}`
    : `el proyecto ${entityRef(input.requestCode, input.requestTitle)}`;
}

export function noteMentionText(input: {
  count: number;
  authorName: string;
  target: string;
  body: string;
}): { title: string; message: string } {
  if (input.count <= 1) {
    return {
      title: `${input.authorName} te mencionó en la bitácora`,
      message: `${input.authorName} te mencionó en la bitácora de ${input.target}: ${previewText(input.body, 120)}`,
    };
  }
  const title = `${input.count} menciones nuevas en la bitácora`;
  return {
    title,
    message: `${title}. La última, de ${input.authorName} en ${input.target}: ${previewText(input.body, 120)}`,
  };
}

export function noteOnMyTaskText(input: {
  count: number;
  authorName: string;
  taskCode: string;
  taskTitle: string;
  body: string;
}): { title: string; message: string } {
  const ref = entityRef(input.taskCode, input.taskTitle);
  if (input.count <= 1) {
    return {
      title: `Nota nueva en tu tarea ${input.taskCode}`,
      message: `${input.authorName} escribió en la bitácora de tu tarea ${ref}: ${previewText(input.body, 120)}`,
    };
  }
  const title = `${input.count} notas nuevas en tu tarea ${input.taskCode}`;
  return {
    title,
    message: `${title}. La última, de ${input.authorName}: ${previewText(input.body, 120)}`,
  };
}