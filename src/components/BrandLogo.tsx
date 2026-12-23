interface BrandLogoProps {
  variant?: 'dark' | 'light';
  showWordmark?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export function BrandLogo({ variant = 'dark', showWordmark = true, size = 'md' }: BrandLogoProps) {
  const iconDim = size === 'lg' ? 42 : size === 'sm' ? 28 : 34;
  const textClass =
    size === 'lg'
      ? 'text-xl font-bold tracking-tight'
      : size === 'sm'
      ? 'text-base font-bold tracking-tight'
      : 'text-lg font-bold tracking-tight';

  const bgFill = variant === 'light' ? 'rgba(255,255,255,0.16)' : 'url(#cpims-logo-grad)';
  const strokeAccent = variant === 'light' ? '#FFFFFF' : '#FFFFFF';
  const nodeColor = '#34D399';

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg
        width={iconDim}
        height={iconDim}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-label="CPIMS logo"
        className="shrink-0 transition-transform duration-200 hover:scale-105"
      >
        <defs>
          <linearGradient id="cpims-logo-grad" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1E3A8A" />
            <stop offset="55%" stopColor="#1D4ED8" />
            <stop offset="100%" stopColor="#0F172A" />
          </linearGradient>
        </defs>
        <rect
          x="1"
          y="1"
          width="38"
          height="38"
          rx="10"
          fill={bgFill}
          stroke={variant === 'light' ? 'rgba(255,255,255,0.28)' : 'rgba(30,58,138,0.15)'}
          strokeWidth="1"
        />
        {/* Stylized academic mortarboard diamond */}
        <path
          d="M20 9.5L31 14.8L20 20.1L9 14.8L20 9.5Z"
          stroke={strokeAccent}
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {/* Ascending career pathway bridge */}
        <path
          d="M12.5 23.5C15 27.2 19.5 28.8 27.5 23.5"
          stroke={strokeAccent}
          strokeWidth="2"
          strokeLinecap="round"
        />
        {/* Rising placement trajectory arrow */}
        <path
          d="M24 23.2H27.8V27"
          stroke={nodeColor}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Core student node */}
        <circle cx="12.5" cy="23.5" r="2.2" fill={nodeColor} />
        {/* Graduation tassel line */}
        <path
          d="M31 14.8V20.2"
          stroke={strokeAccent}
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeOpacity="0.85"
        />
      </svg>

      {showWordmark && (
        <span className={`${textClass} whitespace-nowrap ${variant === 'light' ? 'text-white' : 'text-slate-900'}`}>
          CPIMS
        </span>
      )}
    </div>
  );
}
