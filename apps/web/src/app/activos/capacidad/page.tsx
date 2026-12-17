import { Suspense } from 'react';
import { PageFallback } from '@/components/page-fallback';
import { CapacidadRouter } from './capacidad-router';

export const metadata = { title: 'Capacidad' };

// El router lee ?vista= y ?semana= (useSearchParams): el fallback ya trae el h1.
export default function CapacidadPage(): React.ReactElement {
  return (
    <Suspense
      fallback={
        <PageFallback
          title="Capacidad"
          description="Horas planificadas frente al horario de cada persona, semana a semana, dentro de tu alcance."
        />
      }
    >
      <CapacidadRouter />
    </Suspense>
  );
}
