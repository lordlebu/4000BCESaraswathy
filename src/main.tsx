import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { loadJourney } from './save';
import { App } from './ui/App';
import { Fallback } from './ui/Fallback';
import { eraseRetiredStorage } from './storageKeys';
import { seedFromUrl } from './ui/seed';
import './ui/styles.css';
import './ui/notebook.css';
import './ui/ornaments.css';
import './ui/narrative.css';
import './ui/furniture.css';

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root — index.html and main.tsx have drifted apart.');

const url = new URL(window.location.href);
const railwayReview = import.meta.env.DEV && url.searchParams.get('rail') === 'review';

// The boundary wraps everything, because a throw anywhere below it used to blank the page --
// React unmounts the whole tree when a render fails and nothing was catching it. Outside
// `StrictMode` so it also catches a fault during the double-render StrictMode performs in
// development, which is exactly where a new bug shows up first.
let reset = false;
try {
  if (!railwayReview) reset = eraseRetiredStorage(window.localStorage);
} catch {
  // A browser can forbid storage access entirely.
}
if (url.searchParams.has('twinGen')) {
  url.searchParams.delete('twinGen');
  window.history.replaceState(null, '', url);
}
const app = createRoot(root);
if (railwayReview) {
  const RailwayReview = lazy(() => import('./ui/RailwayReview'));
  app.render(<StrictMode>
    <Suspense fallback={<p role="status">Opening the railway review…</p>}><RailwayReview /></Suspense>
  </StrictMode>);
} else if (loadJourney(seedFromUrl()).railJourney) {
  const PublicRail = lazy(() => import('./ui/PublicRail'));
  app.render(<Fallback seed={seedFromUrl()}><Suspense fallback={<p role="status">Opening the train…</p>}>
    <PublicRail seed={seedFromUrl()} />
  </Suspense></Fallback>);
} else {
  app.render(<Fallback seed={seedFromUrl()}>
    <StrictMode>
      <App resetNotice={reset} />
    </StrictMode>
  </Fallback>);
}

// Installable, and playable again without a connection -- see `tools/service-worker.js` for what it
// keeps and why. Production only: in development there is no `sw.js` to find, and a worker caching
// a dev server's modules is a well-known way to spend an afternoon. `BASE_URL` rather than `/`,
// because the game is served from a subpath on Pages and from a path nobody chooses on itch.io.
// A refusal is not an error worth showing: the game plays exactly as it did before there was one.
if (import.meta.env.PROD && import.meta.env.MODE !== 'coast-review' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => undefined);
  });
}
