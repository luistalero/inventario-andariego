import { useEffect, useState } from 'react';
import './seasonal-decor.css';

interface SeasonalDecorProps {
  enabled: boolean;
}

function PineBranchSvg({ className }: { className: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 80 48"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M2 6C18 10 34 18 52 26"
        stroke="#2C5953"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M10 8L6 20M16 10L13 24M23 13L21 27M31 17L29 31M39 20L38 33M47 24L47 35"
        stroke="#3E786F"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <path
        d="M14 9L22 3M22 12L31 6M30 16L40 11M38 20L48 16"
        stroke="#3E786F"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <circle cx="24" cy="18" r="2.2" fill="#C87D24" />
      <circle cx="41" cy="25" r="2" fill="#F7E8D0" />
    </svg>
  );
}

function SparkleStarSvg({
  className,
  size,
}: {
  className: string;
  size: number;
}) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M8 1l1.6 5.4L15 8l-5.4 1.6L8 15l-1.6-5.4L1 8l5.4-1.6L8 1z" />
    </svg>
  );
}

/**
 * Capa visual navideña discreta y desacoplada para encabezados.
 * Pausa animaciones cuando document.hidden es verdadero y es ignorada por lectores de pantalla.
 */
export function SeasonalDecor({ enabled }: SeasonalDecorProps) {
  const [isHidden, setIsHidden] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.hidden : false,
  );

  useEffect(() => {
    if (!enabled) return;
    const handleVisibility = () => {
      setIsHidden(document.hidden);
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [enabled]);

  if (!enabled) {
    return null;
  }

  return (
    <div
      className={`seasonal-decor ${isHidden ? 'seasonal-decor--paused' : ''}`}
      aria-hidden="true"
    >
      <PineBranchSvg className="seasonal-branch seasonal-branch--left" />
      <PineBranchSvg className="seasonal-branch seasonal-branch--right" />

      <span className="seasonal-light seasonal-light--1" />
      <span className="seasonal-light seasonal-light--2" />
      <span className="seasonal-light seasonal-light--3" />
      <span className="seasonal-light seasonal-light--4" />

      <SparkleStarSvg className="seasonal-star seasonal-star--1" size={11} />
      <SparkleStarSvg className="seasonal-star seasonal-star--2" size={10} />
      <SparkleStarSvg className="seasonal-star seasonal-star--3" size={9} />
    </div>
  );
}
