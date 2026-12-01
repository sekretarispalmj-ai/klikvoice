import React, { useState } from 'react';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  isLogo?: boolean;
}

export const SafeImage: React.FC<SafeImageProps> = ({
  src,
  alt,
  className = '',
  fallbackLabel = 'V',
  isLogo = false,
}) => {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    if (isLogo) {
      return (
        <div
          className={`flex items-center justify-center rounded-xl bg-gradient-to-br from-primary-container to-secondary-container text-white shadow-[0_0_16px_rgba(124,58,237,0.45)] w-8 h-8 ${className}`}
          aria-label={alt}
        >
          <span className="material-symbols-outlined text-title-md">graphic_eq</span>
        </div>
      );
    }

    const initials = fallbackLabel
      .split(/\s+/)
      .map((part) => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();

    return (
      <div
        className={`flex items-center justify-center bg-gradient-to-br from-primary-container/80 to-secondary-container/80 text-white font-label-md select-none ${className}`}
        aria-label={alt}
      >
        {initials || 'VX'}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      className={className}
      onError={() => setFailed(true)}
    />
  );
};
