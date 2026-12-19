// Only the separate review build and dev server understand the opt-in URL.
// The public production build folds this branch away, even for a shared review link.
const coastEnabled = import.meta.env?.DEV || import.meta.env?.MODE === 'coast-review';
export const coastReview = coastEnabled && typeof window !== 'undefined' &&
  new URLSearchParams(window.location.search).get('coastReview') === 'on';

// One decision for both layouts, their assets and planting. Review storage
// remains independently scoped when public activation is approved.
export const coastalMaps = coastReview;
