import { cn } from '@/lib/cn';
import { productImageSrc } from '@/lib/product-image';

export interface ProductImageProps {
  imageUrl: string | null | undefined;
  alt: string;
  placeholderAlt: string;
  width?: number;
  height?: number;
  priority?: boolean;
  className?: string;
}

export function ProductImage({
  imageUrl,
  alt,
  placeholderAlt,
  width = 640,
  height = 480,
  priority = false,
  className,
}: ProductImageProps) {
  const src = productImageSrc(imageUrl);

  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={alt}
        width={width}
        height={height}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        className={cn(
          'ag-image-reveal h-full w-full bg-surface-2 object-cover',
          className,
        )}
      />
    );
  }

  return (
    <div
      data-testid="product-placeholder"
      className={cn(
        'flex h-full w-full items-center justify-center bg-surface-2 text-text-muted',
        className,
      )}
    >
      <svg
        role="img"
        aria-label={placeholderAlt}
        viewBox="0 0 160 120"
        width={width}
        height={height}
        className="h-24 w-32 text-primary/70"
        fill="none"
      >
        <rect
          x="16"
          y="16"
          width="128"
          height="88"
          rx="12"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeDasharray="6 4"
        />
        <path
          d="M52 84c0-18 12-30 28-30 16 0 28 12 28 30"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <path
          d="M80 54V32M80 42c-10 0-16-6-16-14 10 0 16 6 16 14Zm0 4c10 0 16-6 16-14-10 0-16 6-16 14Z"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}
