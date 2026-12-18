import * as React from 'react';
import { Gavel, MessageSquare, OctagonAlert, TrendingUp, type LucideIcon } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import type { ProjectNoteType } from '@/lib/bitacora';
import { NOTE_TYPE_LABEL } from '@/lib/bitacora-format';

const TYPE_STYLE: Record<ProjectNoteType, { icon: LucideIcon; variant: 'danger' | 'neutral' | 'info' | 'success' }> = {
  RESTRICCION: { icon: OctagonAlert, variant: 'danger' },
  COMENTARIO: { icon: MessageSquare, variant: 'neutral' },
  DECISION: { icon: Gavel, variant: 'info' },
  AVANCE: { icon: TrendingUp, variant: 'success' },
};

export function noteTypeIcon(type: ProjectNoteType): LucideIcon {
  return TYPE_STYLE[type].icon;
}

/** Insignia de tipo de nota: nunca solo color, siempre icono y etiqueta. */
export function NoteTypeBadge({ type }: { type: ProjectNoteType }): React.ReactElement {
  const { icon: Icon, variant } = TYPE_STYLE[type];
  return (
    <Badge variant={variant}>
      <Icon aria-hidden="true" />
      {NOTE_TYPE_LABEL[type]}
    </Badge>
  );
}
