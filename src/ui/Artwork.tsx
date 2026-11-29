import { useRef, useState, type ImgHTMLAttributes, type ReactElement, type ReactNode } from 'react';
import type { ArtSelection } from './art';

interface ArtworkProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, 'src' | 'onLoad' | 'onError'> {
  sources: readonly (ArtSelection | string | null)[];
  fallback?: ReactNode;
  frame?: (image: ReactElement) => ReactNode;
  waitForLoad?: boolean;
  onShown?: (url: string) => void;
}

export function Artwork({ sources, ...props }: ArtworkProps) {
  const urls = [...new Set(sources.flatMap(source => source ? [typeof source === 'string' ? source : source.url] : []))];
  return <ArtworkRequest key={JSON.stringify(urls)} urls={urls} {...props} />;
}

function ArtworkRequest({
  urls, alt = '', fallback, frame, waitForLoad, onShown, style, ...props
}: Omit<ArtworkProps, 'sources'> & { urls: string[] }) {
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const current = useRef<HTMLImageElement | null>(null);
  const shown = useRef<HTMLImageElement | null>(null);
  const url = urls[attempt];
  if (!url) return fallback;

  function fail(image: HTMLImageElement) {
    if (current.current !== image) return;
    current.current = null;
    setLoaded(false);
    setAttempt(attempt + 1);
  }

  const image = (
    <img
      {...props}
      key={url}
      ref={current}
      src={url}
      alt={alt}
      style={waitForLoad && !loaded ? { ...style, display: 'none' } : style}
      onError={event => fail(event.currentTarget)}
      onLoad={({ currentTarget }) => {
        if (current.current !== currentTarget || shown.current === currentTarget) return;
        if (!currentTarget.naturalWidth) return fail(currentTarget);
        shown.current = currentTarget;
        if (waitForLoad) setLoaded(true);
        onShown?.(url);
      }}
    />
  );
  return frame ? frame(image) : image;
}
