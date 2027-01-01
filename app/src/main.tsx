import './app.css';
import { createRoot } from 'react-dom/client';
import { lang } from './lang';
import { startReader } from './reader';
import StatsPage from './stats/StatsPage';

document.documentElement.lang = lang;
const root = document.getElementById('root');
if (root) createRoot(root).render(<StatsPage />);
void startReader();
