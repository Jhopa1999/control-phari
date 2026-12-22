import * as React from 'react';
import { AppSidebar } from '@/components/app-sidebar';
import { AssistantPanel } from '@/components/assistant/assistant-panel';
import { AssistantProvider } from '@/components/assistant/assistant-provider';
import { AssistantTrigger } from '@/components/assistant/assistant-trigger';
import { ChatProvider } from '@/components/chat/chat-provider';
import { ChatTrigger } from '@/components/chat/chat-trigger';
import { HeaderAppSwitcher } from '@/components/header-app-switcher';
import { CodeSearchShortcut, GlobalCodeSearch } from '@/components/global-code-search';
import { MobileNav } from '@/components/mobile-nav';
import { NotificationBell } from '@/components/notification-bell';
import { SkipLink } from '@/components/skip-link';
import { UserMenu } from '@/components/user-menu';
import { WorkspaceCrumbs } from '@/components/workspace-crumbs';

/**
 * Shell del portal (design §8.1): «Saltar al contenido», menú lateral (≥1024 px),
 * barra superior con cajón (<1024 px) y el único `main#contenido`, destino del
 * skip link. `min-w-0` en la columna deja que el contenido se estreche junto al
 * menú: sin él, el ancho mínimo de una tabla ensancharía la página en lugar de
 * desplazarse dentro de su región.
 */
export function AppShell({ children }: { children: React.ReactNode }): React.ReactElement {
  return (
    <AssistantProvider>
      <ChatProvider>
      <SkipLink />
      <CodeSearchShortcut />
      <div className="flex min-h-dvh bg-background">
        <AppSidebar variant="desktop" />
        <div className="flex min-w-0 flex-1 flex-col overflow-x-clip">
          <MobileNav />
          {/* Barra superior de escritorio: centro de notificaciones (NOT-01). */}
          <header className="sticky top-0 z-30 hidden h-12 items-center justify-between gap-4 bg-card/90 px-4 backdrop-blur lg:flex md:px-6 xl:px-8 print:hidden">
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <HeaderAppSwitcher />
              <WorkspaceCrumbs />
            </div>
            <React.Suspense fallback={null}>
              <GlobalCodeSearch placement="desktop" />
            </React.Suspense>
            <div className="flex shrink-0 items-center gap-2">
              <AssistantTrigger />
              <ChatTrigger />
              <NotificationBell />
              <UserMenu />
            </div>
            <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 bg-brand-gradient forced-colors:hidden" />
          </header>
          <main
            id="contenido"
            tabIndex={-1}
            className="flex-1 px-4 py-4 focus:outline-none md:px-6 xl:px-8"
          >
            {children}
          </main>
        </div>
      </div>
      <AssistantPanel />
      </ChatProvider>
    </AssistantProvider>
  );
}
