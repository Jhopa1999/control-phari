import * as React from 'react';
import { ChevronRight } from 'lucide-react';
import type { CapacityParams } from '@/lib/api-client';

export type CalculoParte = 'capacidad' | 'planificado' | 'utilizacion' | 'dias' | 'atrasado';

export interface ComoSeCalculaProps {
  /** Parámetros que entrega la API; sin ellos el texto omite las cifras. */
  parametros?: CapacityParams | null;
  /** Párrafos que aplican a la vista (UI §2.3). */
  partes: readonly CalculoParte[];
}

const B = 'text-foreground';

/**
 * Explicación en lenguaje llano de cómo se calcula la capacidad semanal (UI
 * §2.3), cerrada por defecto. Las cifras salen de los parámetros de la API.
 */
export function ComoSeCalcula({ parametros, partes }: ComoSeCalculaProps): React.ReactElement {
  const factor = parametros ? `${parametros.factorDedicacion}\u00a0%` : null;
  const holgura = parametros ? `${parametros.umbralHolgura}\u00a0%` : 'el umbral configurado';
  const limite = parametros ? `${parametros.umbralLimite}\u00a0%` : 'el umbral configurado';
  const has = (parte: CalculoParte): boolean => partes.includes(parte);
  return (
    <details className="group rounded-lg border bg-card text-sm">
      <summary className="flex cursor-pointer list-none items-center gap-2 rounded-lg px-4 py-3 font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
        <ChevronRight
          className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90 motion-reduce:transition-none"
          aria-hidden="true"
        />
        ¿Cómo se calcula?
      </summary>
      <div className="flex max-w-prose flex-col gap-2 px-4 pb-4 text-muted-foreground">
        {has('capacidad') ? (
          <p>
            <strong className={B}>Capacidad</strong>: las horas netas de trabajo de la persona cada
            día (hora de entrada, hora de salida y almuerzo), ajustadas por festivos y medios días, y
            por el porcentaje de dedicación configurado
            {factor ? ` (${factor})` : ''}.
          </p>
        ) : null}
        {has('planificado') ? (
          <p>
            <strong className={B}>Planificado</strong>: horas que faltan de las tareas de planes
            autorizados en solicitudes vivas (horas estimadas por lo que queda de avance), repartidas
            entre los días de trabajo de cada tarea según la capacidad de cada día. No cuentan
            borradores, planes en autorización, tareas terminadas ni solicitudes eliminadas,
            rechazadas, retiradas o cerradas.
          </p>
        ) : null}
        {has('utilizacion') ? (
          <p>
            <strong className={B}>Utilización</strong> = planificado ÷ capacidad.{' '}
            <strong className={B}>Holgura</strong>: hasta {holgura}.{' '}
            <strong className={B}>Normal</strong>: más de {holgura} y menos de {limite}.{' '}
            <strong className={B}>En el límite</strong>: desde {limite} hasta 100&nbsp;%.{' '}
            <strong className={B}>Sobrecarga</strong>: más de 100&nbsp;%.{' '}
            <strong className={B}>Sin capacidad</strong>: hay horas planificadas pero la persona no
            trabaja esa semana.
          </p>
        ) : null}
        {has('dias') ? (
          <p>
            <strong className={B}>Días sobre capacidad</strong>: días en que lo planificado supera la
            capacidad de ese día. Una semana puede verse Normal y aun así concentrar la carga en uno
            o dos días.
          </p>
        ) : null}
        {has('atrasado') ? (
          <p>
            <strong className={B}>Atrasado</strong>: tareas sin terminar cuya fecha de fin es anterior
            a esta semana. No se suma a ninguna semana, para no distorsionar el futuro.
          </p>
        ) : null}
      </div>
    </details>
  );
}
