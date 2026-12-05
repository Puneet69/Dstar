import React from 'react';

export type LogoVariant = 'full-color' | 'monochrome' | 'icon';

interface DstarLogoProps {
  variant?: LogoVariant;
  inverted?: boolean;
  className?: string;
  height?: number;
}

/**
 * Generates raw SVG markup for DSTAR logos (used for both UI rendering and SVG/PNG file exports).
 * Design: Geometric "D" monogram enclosing a precision 4-point star aperture, paired with tracked "STAR" wordmark.
 */
export function getDstarLogoSvgString(variant: LogoVariant = 'full-color', inverted = false): string {
  const ink = inverted ? '#FAFAF8' : '#141413';
  const accent = variant === 'monochrome' ? ink : '#B68D40';

  if (variant === 'icon') {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" fill="none">
  <rect width="48" height="48" rx="10" fill="${inverted ? '#FAFAF8' : '#141413'}"/>
  <path d="M13 11H23.5C30.4036 11 36 16.5964 36 23.5V24.5C36 31.4036 30.4036 37 23.5 37H13V11Z" stroke="${inverted ? '#141413' : '#FAFAF8'}" stroke-width="3.2"/>
  <path d="M23.5 16.5L25.1 21.9L30.5 23.5L25.1 25.1L23.5 30.5L21.9 25.1L16.5 23.5L21.9 21.9L23.5 16.5Z" fill="#B68D40"/>
</svg>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 184 40" fill="none">
  <path d="M4 7H15.5C22.9558 7 29 13.0442 29 20.5C29 27.9558 22.9558 34 15.5 34H4V7Z" stroke="${ink}" stroke-width="3.2"/>
  <path d="M15.5 12.8L17.15 18.85L23.2 20.5L17.15 22.15L15.5 28.2L13.85 22.15L7.8 20.5L13.85 18.85L15.5 12.8Z" fill="${accent}"/>
  <text x="40" y="29" fill="${ink}" font-family="'Plus Jakarta Sans', -apple-system, sans-serif" font-size="25" font-weight="700" letter-spacing="4.5">STAR</text>
</svg>`;
}

export function downloadLogoSvg(variant: LogoVariant, inverted = false) {
  const svg = getDstarLogoSvgString(variant, inverted);
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `dstar-logo-${variant}${inverted ? '-light' : ''}.svg`;
  a.click();
  URL.revokeObjectURL(url);
}

export function downloadLogoPng(variant: LogoVariant, inverted = false, scale = 4) {
  const svg = getDstarLogoSvgString(variant, inverted);
  const w = variant === 'icon' ? 48 * scale : 184 * scale;
  const h = variant === 'icon' ? 48 * scale : 40 * scale;
  const img = new Image();
  const svgBlob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);
  img.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(img, 0, 0, w, h);
      canvas.toBlob((pngBlob) => {
        if (!pngBlob) return;
        const pngUrl = URL.createObjectURL(pngBlob);
        const a = document.createElement('a');
        a.href = pngUrl;
        a.download = `dstar-logo-${variant}${inverted ? '-light' : ''}.png`;
        a.click();
        URL.revokeObjectURL(pngUrl);
      }, 'image/png');
    }
    URL.revokeObjectURL(url);
  };
  img.src = url;
}

export const DstarLogo: React.FC<DstarLogoProps> = ({
  variant = 'full-color',
  inverted = false,
  className = '',
  height = 28,
}) => {
  const ink = inverted ? '#FAFAF8' : '#141413';
  const accent = variant === 'monochrome' ? ink : '#B68D40';

  if (variant === 'icon') {
    return (
      <svg
        viewBox="0 0 48 48"
        fill="none"
        height={height}
        width={height}
        className={className}
        aria-label="DSTAR icon"
      >
        <rect width="48" height="48" rx="10" fill={inverted ? '#FAFAF8' : '#141413'} />
        <path
          d="M13 11H23.5C30.4036 11 36 16.5964 36 23.5V24.5C36 31.4036 30.4036 37 23.5 37H13V11Z"
          stroke={inverted ? '#141413' : '#FAFAF8'}
          strokeWidth="3.2"
        />
        <path
          d="M23.5 16.5L25.1 21.9L30.5 23.5L25.1 25.1L23.5 30.5L21.9 25.1L16.5 23.5L21.9 21.9L23.5 16.5Z"
          fill="#B68D40"
        />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 184 40"
      fill="none"
      height={height}
      className={className}
      aria-label="DSTAR"
    >
      <path
        d="M4 7H15.5C22.9558 7 29 13.0442 29 20.5C29 27.9558 22.9558 34 15.5 34H4V7Z"
        stroke={ink}
        strokeWidth="3.2"
      />
      <path
        d="M15.5 12.8L17.15 18.85L23.2 20.5L17.15 22.15L15.5 28.2L13.85 22.15L7.8 20.5L13.85 18.85L15.5 12.8Z"
        fill={accent}
      />
      <text
        x="40"
        y="29"
        fill={ink}
        fontFamily="'Plus Jakarta Sans', -apple-system, sans-serif"
        fontSize="25"
        fontWeight="700"
        letterSpacing="4.5"
      >
        STAR
      </text>
    </svg>
  );
};
