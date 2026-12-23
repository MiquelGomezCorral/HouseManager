import { IconContext } from '@phosphor-icons/react/dist/lib/context';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import '@/web/styles/globals.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* One weight for every icon, set here once: bold. */}
    <IconContext.Provider value={{ weight: 'bold' }}>
      <App />
    </IconContext.Provider>
  </StrictMode>,
);
