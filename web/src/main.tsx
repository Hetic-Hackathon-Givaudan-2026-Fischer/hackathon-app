import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { AtelierApp } from './atelier/AtelierApp';
import './index.css';

const ATELIER = /^\/atelier\/?$/;

const root = document.getElementById('root');
if (!root) throw new Error('Élément #root introuvable dans index.html');

createRoot(root).render(
  <StrictMode>
    {ATELIER.test(window.location.pathname) ? <AtelierApp /> : <App />}
  </StrictMode>,
);
