import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/geist';
import '@fontsource-variable/newsreader';
import '@fontsource-variable/newsreader/wght-italic.css';
import '../app/globals.css';
import '../app/workspace.css';
import '../app/viewer-glass.css';
import { ViewerBoundary } from '../app/ViewerBoundary';
import { AppShell } from '../app/AppShell';

const root = document.getElementById('root');
if (!root) {
  throw new Error('Root element not found');
}

createRoot(root).render(
  <StrictMode>
    <ViewerBoundary>
      <AppShell />
    </ViewerBoundary>
  </StrictMode>,
);
