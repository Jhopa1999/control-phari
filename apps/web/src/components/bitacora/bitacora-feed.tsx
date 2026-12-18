'use client';

import * as React from 'react';
import { ArrowUp, NotebookPen } from 'lucide-react';
import { EmptyState } from '@/components/empty-state';
import { Button } from '@/components/ui/button';
import { FormError } from '@/components/field';
import { dayLabel } from '@/lib/chat-format';
import { itemDayKey } from '@/lib/bitacora-format';
import type { TimelineItem } from '@/lib/bitacora';
import { NoteItem, type NoteContext } from './note-item';
import { RestrictionEventItem } from './restriction-event-item';
import { SystemEventItem } from './system-event-item';
import { DEFAULT_FILTERS, activeFilterCount, type BitacoraController } from './use-bitacora';

function groupByDay(items: TimelineItem[]): Array<{ key: string; label: string; items: TimelineItem[] }> {
  const groups: Array<{ key: string; label: string; items: TimelineItem[] }> = [];
  for (const item of items) {
    const key = itemDayKey(item.at);
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.items.push(item);
    else groups.push({ key, label: dayLabel(item.at), items: [item] });
  }
  return groups;
}

/**
 * Línea de tiempo: grupos por día (cada uno es una `ol`), «Cargar más antiguos»
 * (sin desplazamiento infinito) y aviso de novedades que no mueve lo que se lee.
 */
export function BitacoraFeed({
  controller,
  ctx,
  shortTaskCode,
  emptyTitle,
  emptyDescription,
  canWrite,
  listRef,
}: {
  controller: BitacoraController;
  ctx: NoteContext;
  shortTaskCode: boolean;
  emptyTitle: string;
  emptyDescription: string;
  canWrite: boolean;
  listRef: React.RefObject<HTMLDivElement | null>;
}): React.ReactElement {
  const { items, filters, target, busy } = controller;
  const groups = React.useMemo(() => groupByDay(items), [items]);
  const filtered = activeFilterCount(filters, target.kind) > 0;
  const newest = React.useRef<HTMLButtonElement>(null);

  function reveal(): void {
    controller.reveal();
    window.requestAnimationFrame(() => {
      listRef.current?.querySelector<HTMLElement>('section ol > li')?.focus();
    });
  }

  return (
    <div ref={listRef} aria-busy={busy} className="flex flex-col gap-4">
      <div role="status" aria-live="polite">
        {controller.heldCount > 0 ? (
          <div className="sticky top-2 z-10 flex justify-center">
            <Button ref={newest} type="button" variant="outline" size="sm" className="bg-card shadow-card" onClick={reveal}>
              <ArrowUp aria-hidden="true" />
              {controller.heldCount === 1 ? 'Mostrar 1 novedad' : `Mostrar ${controller.heldCount} novedades`}
            </Button>
            <span className="sr-only">
              {controller.heldCount === 1 ? 'Hay 1 novedad.' : `Hay ${controller.heldCount} novedades.`}
            </span>
          </div>
        ) : null}
      </div>
      <div role="status" aria-live="polite" className="sr-only">
        {controller.announcement}
      </div>

      {items.length === 0 ? (
        filtered || !(filters.notes && filters.system && filters.restrictions) ? (
          <EmptyState
            size="compact"
            icon={NotebookPen}
            title="Ninguna entrada coincide con los filtros."
            action={
              <Button type="button" variant="outline" size="sm" onClick={() => controller.setFilters(DEFAULT_FILTERS)}>
                Limpiar filtros
              </Button>
            }
          />
        ) : (
          <EmptyState
            icon={NotebookPen}
            title={emptyTitle}
            description={canWrite ? emptyDescription : 'Aquí queda lo que se dice y se decide, con fecha y firma.'}
          />
        )
      ) : (
        groups.map((group) => (
          <section key={group.key} aria-label={group.label} className="flex flex-col gap-3">
            <h3 className="text-meta font-semibold uppercase text-muted-foreground">{group.label}</h3>
            <ol className="flex flex-col gap-3">
              {group.items.map((item) => (
                <TimelineEntry key={item.key} item={item} ctx={ctx} shortTaskCode={shortTaskCode} />
              ))}
            </ol>
          </section>
        ))
      )}

      {items.length > 0 ? (
        <div className="flex flex-col items-center gap-2">
          {controller.nextCursor ? (
            <Button
              type="button"
              variant="outline"
              loading={controller.loadingMore}
              className="max-sm:min-h-11"
              onClick={() => void controller.loadMore()}
            >
              {controller.loadingMore ? 'Cargando…' : 'Cargar más antiguos'}
            </Button>
          ) : (
            <p className="text-meta text-muted-foreground">No hay entradas más antiguas.</p>
          )}
          {controller.moreError ? (
            <FormError
              id="bitacora-mas"
              message={
                controller.moreError instanceof Error && controller.moreError.message
                  ? controller.moreError.message
                  : 'No fue posible cargar más entradas.'
              }
            />
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function TimelineEntry({
  item,
  ctx,
  shortTaskCode,
}: {
  item: TimelineItem;
  ctx: NoteContext;
  shortTaskCode: boolean;
}): React.ReactElement | null {
  if (item.kind === 'NOTE' && item.note) {
    return <NoteItem note={item.note} viaReference={item.viaReference === true} ctx={ctx} />;
  }
  if (item.kind === 'EVENT' && item.event) {
    return <SystemEventItem event={item.event} at={item.at} shortTaskCode={shortTaskCode} />;
  }
  if ((item.kind === 'RESTRICTION_OPENED' || item.kind === 'RESTRICTION_CLOSED') && item.restriction) {
    return (
      <RestrictionEventItem
        kind={item.kind === 'RESTRICTION_OPENED' ? 'OPENED' : 'CLOSED'}
        period={item.restriction}
        at={item.at}
        showTaskTitle={ctx.showObjectContext}
      />
    );
  }
  return null;
}
