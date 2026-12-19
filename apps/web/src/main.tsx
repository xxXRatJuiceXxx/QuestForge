import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@web/index.css';
import App from '@web/App.tsx';
import { DevSupport } from '@react-buddy/ide-toolbox';
import { ComponentPreviews, useInitial } from '@web/dev/index.ts';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <DevSupport ComponentPreviews={ComponentPreviews} useInitialHook={useInitial}>
      <App />
    </DevSupport>
  </StrictMode>,
);
