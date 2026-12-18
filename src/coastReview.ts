// Only the separate review build and dev server understand the opt-in URL.
// The public production build folds this branch away, even for a shared review link.
export const coastEnabled = import.meta.env?.DEV || import.meta.env?.MODE === 'coast-review';
export const coastReview = coastEnabled && typeof window !== 'undefined' &&
  new URLSearchParams(window.location.search).get('coastReview') === 'on';
