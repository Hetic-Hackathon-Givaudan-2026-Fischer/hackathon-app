import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AtelierApp } from './atelier/AtelierApp';
import { App } from './App';
import { ShowroomPage } from './components/showroom/ShowroomPage';
import './index.css';

// Lien showroom d'un client (ADR 0010). Tout chemin /showroom… reste côté
// client, même mal formé : jamais de repli sur l'atelier ni le dashboard.
const SHOWROOM = /^\/showroom(?:\/|$)/;
// Jeton de `secrets.token_urlsafe` : base64 URL, 100 caractères au plus (API)
const TOKEN = /^\/showroom\/([A-Za-z0-9_-]{1,100})\/?$/;
const ANCIEN = /^\/ancien\/?$/;

function rootView() {
  const { pathname } = window.location;
  if (SHOWROOM.test(pathname)) {
    return <ShowroomPage token={TOKEN.exec(pathname)?.[1] ?? null} />;
  }
  if (ANCIEN.test(pathname)) return <App />;
  return <AtelierApp />;
}

const root = document.getElementById('root');
if (!root) throw new Error('Élément #root introuvable dans index.html');

createRoot(root).render(<StrictMode>{rootView()}</StrictMode>);
