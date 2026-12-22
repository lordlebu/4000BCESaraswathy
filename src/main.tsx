import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { loadJourney } from './save';
import { App } from './ui/App';
import { Fallback } from './ui/Fallback';
import { resetOnce } from './storageKeys';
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
  if (!railwayReview) reset = resetOnce(window.localStorage);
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
} else {
  const seed = seedFromUrl();
  const journey = loadJourney(seed);
  if (journey.railJourney) {
    const PublicRail = lazy(() => import('./ui/PublicRail'));
    app.render(<Fallback seed={seed}><Suspense fallback={<p role="status">Opening the train…</p>}>
      <PublicRail seed={seed} initialJourney={journey} />
    </Suspense></Fallback>);
  } else {
    app.render(<Fallback seed={seed}>
      <StrictMode>
        <App initialSeed={seed} bootJourney={journey} resetNotice={reset} />
      </StrictMode>
    </Fallback>);
  }
}
