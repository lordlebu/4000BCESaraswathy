// Review URLs and all their journey data are isolated from the release build.
const requested = import.meta.env?.DEV && typeof window !== 'undefined'
  ? new URLSearchParams(window.location.search).get('coastReview') : null;
export const coastReview = requested === 'on';
