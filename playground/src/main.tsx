import { createRoot } from 'react-dom/client';
import { App } from './App';
import './playground.css';

// No StrictMode on purpose: render counters in the widgets must stay honest.
createRoot(document.getElementById('root')!).render(<App />);
