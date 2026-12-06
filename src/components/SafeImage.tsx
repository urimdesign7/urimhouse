import { useEffect, useState } from 'react';
import { Wheat } from 'lucide-react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

const MEDIA_PREFIX = 'media://';
const blogMediaCache = new Map<string, string>();

export function primeBlogMediaCache(mediaId: string, dataUrl: string): void {
  if (mediaId && dataUrl) {
    blogMediaCache.set(mediaId, dataUrl);
  }
}

function resolveAssetUrl(src: string): string {
  if (!src) return src;
  if (src.startsWith('http://') || src.startsWith('https://') || src.startsWith('data:')) {
    return src;
  }
  const base = import.meta.env.BASE_URL || '/';
  if (base !== '/' && src.startsWith('/') && !src.startsWith(base)) {
    return `${base.replace(/\/$/, '')}${src}`;
  }
  return src;
}

export function SafeImage({ src, alt, className = '', fallbackLabel }: SafeImageProps) {
  const isMediaRef = src.startsWith(MEDIA_PREFIX);
  const mediaId = isMediaRef ? src.slice(MEDIA_PREFIX.length) : '';
  const cachedMedia = isMediaRef ? blogMediaCache.get(mediaId) ?? null : null;

  const [resolvedMediaUrl, setResolvedMediaUrl] = useState<string | null>(cachedMedia);
  const [mediaLoading, setMediaLoading] = useState<boolean>(isMediaRef && !cachedMedia);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);

    if (!isMediaRef || !mediaId) {
      setResolvedMediaUrl(null);
      setMediaLoading(false);
      return;
    }

    const hit = blogMediaCache.get(mediaId);
    if (hit) {
      setResolvedMediaUrl(hit);
      setMediaLoading(false);
      return;
    }

    let cancelled = false;
    setMediaLoading(true);
    void getDoc(doc(db, 'blogMedia', mediaId))
      .then((snap) => {
        if (cancelled) return;
        const data = snap.data() as { dataUrl?: string } | undefined;
        if (snap.exists() && data?.dataUrl) {
          blogMediaCache.set(mediaId, data.dataUrl);
          setResolvedMediaUrl(data.dataUrl);
        } else {
          setHasError(true);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setHasError(true);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setMediaLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isMediaRef, mediaId, src]);

  if (mediaLoading) {
    return (
      <div
        className={`flex items-center justify-center bg-[#EFECE6] text-[#78716C] ${className}`}
        aria-label={alt}
      >
        <Wheat className="w-6 h-6 text-[#3A5A40]/50 stroke-[1.5]" aria-hidden="true" />
      </div>
    );
  }

  if (hasError || (isMediaRef && !resolvedMediaUrl)) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#EFECE6] text-[#57534E] p-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Wheat className="w-7 h-7 text-[#3A5A40] mb-2 stroke-[1.5]" aria-hidden="true" />
        <span className="font-serif text-sm font-medium text-[#1C1917]">
          {fallbackLabel || alt}
        </span>
      </div>
    );
  }

  const finalSrc = isMediaRef && resolvedMediaUrl ? resolvedMediaUrl : resolveAssetUrl(src);

  return (
    <img
      src={finalSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={className}
    />
  );
}
