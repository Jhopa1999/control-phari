import * as React from 'react';
import { ChatView } from './chat-view';

export const metadata = { title: 'Chat' };

export default function ChatPage(): React.ReactElement {
  return (
    <React.Suspense fallback={null}>
      <ChatView />
    </React.Suspense>
  );
}
