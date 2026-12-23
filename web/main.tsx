import { IconContext } from '@phosphor-icons/react/dist/lib/context';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import '@/web/styles/globals.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* The mockup draws its icons in the bold weight. */}
    <IconContext.Provider value={{ weight: 'bold' }}>
      <App />
    </IconContext.Provider>
  </StrictMode>,
);
