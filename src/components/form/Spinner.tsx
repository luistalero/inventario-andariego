interface SpinnerProps {
  size?: number;
  className?: string;
}

/**
 * Indicador giratorio SVG ligero y accesible sin dependencias externas.
 */
export function Spinner({ size = 16, className = '' }: SpinnerProps) {
  return (
    <svg
      className={`ui-spinner ${className}`.trim()}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <circle
        cx="12"
        cy="12"
        r="9"
        stroke="currentColor"
        strokeOpacity="0.25"
        strokeWidth="3"
      />
      <path
        d="M21 12a9 9 0 0 0-9-9"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}
