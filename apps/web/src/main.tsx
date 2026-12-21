import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@web/index.css';
import { App } from '@web/App.tsx';
import { DevSupport } from '@react-buddy/ide-toolbox';
import { ComponentPreviews, useInitial } from '@web/dev/index.ts';
import { BrowserRouter } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const queryClient = new QueryClient();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <DevSupport ComponentPreviews={ComponentPreviews} useInitialHook={useInitial}>
          <App />
        </DevSupport>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
