import { createRoot } from 'react-dom/client';
import '@fontsource-variable/newsreader/opsz.css';
import '@fontsource-variable/newsreader/opsz-italic.css';
import '@fontsource-variable/syne';
import '@fontsource/ibm-plex-sans/400.css';
import '@fontsource/ibm-plex-sans/500.css';
import '@fontsource/ibm-plex-sans/600.css';
import 'katex/dist/katex.min.css';
import './styles.css';
import { App } from './app/App';
import { hostUse } from './lib/host';

document.documentElement.dataset.theme = 'paper';
createRoot(document.getElementById('root')!).render(<App />);
// ask a hosting page for its file-saving bridge early, so an export does not wait for it
void hostUse('downloads');
