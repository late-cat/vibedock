import { Buffer } from 'buffer';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { PlayerProvider } from './player';
import './index.css';

globalThis.Buffer ??= Buffer;
createRoot(document.getElementById('root')!).render(<StrictMode><PlayerProvider><App /></PlayerProvider></StrictMode>);
