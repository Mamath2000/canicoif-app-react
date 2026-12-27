import '@fontsource-variable/figtree';
import '@fontsource-variable/bricolage-grotesque/opsz.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router';
import CssBaseline from '@mui/material/CssBaseline';
import { ThemeProvider } from '@mui/material/styles';
import App from './app/App';
import ErrorBoundary from './app/ErrorBoundary';
import { startPwa } from './app/pwa';
import { theme } from './app/theme';

// The routes are in App; the data router is needed to ask before leaving a page with unsaved input
const router = createBrowserRouter([{ path: '*', element: <App /> }]);

startPwa();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <ErrorBoundary>
        <RouterProvider router={router} />
      </ErrorBoundary>
    </ThemeProvider>
  </StrictMode>,
);
