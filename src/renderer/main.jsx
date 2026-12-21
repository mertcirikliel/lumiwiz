import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.jsx';
import { QuickPopup } from './QuickPopup.jsx';
import './styles/base.css';
import './styles/layout.css';
import './styles/components.css';
import './styles/views.css';

const view = new URLSearchParams(window.location.search).get('view');
document.documentElement.dataset.platform = window.lumiwiz.platform;

createRoot(document.getElementById('root')).render(<StrictMode>{view === 'quick' ? <QuickPopup /> : <App />}</StrictMode>);
