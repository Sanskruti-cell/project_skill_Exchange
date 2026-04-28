export default function Logo({ size = 'md', showText = true, white = false }) {
  const sizes = {
    sm:  { w: 32,  h: 32,  text: 'text-lg',   gap: 'gap-2',   sub: false },
    md:  { w: 40,  h: 40,  text: 'text-xl',   gap: 'gap-2.5', sub: false },
    lg:  { w: 56,  h: 56,  text: 'text-3xl',  gap: 'gap-3',   sub: false },
    xl:  { w: 80,  h: 80,  text: 'text-4xl',  gap: 'gap-4',   sub: true  },
  };
  const s = sizes[size] || sizes.md;

  return (
    <div className={`flex items-center ${s.gap}`}>
      <svg width={s.w} height={s.h} viewBox="0 0 56 56" fill="none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id={`bg-${size}`} x1="0" y1="0" x2="56" y2="56" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0f766e" />
            <stop offset="100%" stopColor="#134e4a" />
          </linearGradient>
          <linearGradient id={`arrow1-${size}`} x1="4" y1="14" x2="52" y2="30" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#5eead4" />
            <stop offset="100%" stopColor="#2dd4bf" />
          </linearGradient>
          <linearGradient id={`arrow2-${size}`} x1="52" y1="42" x2="4" y2="26" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#ccfbf1" stopOpacity="0.7" />
          </linearGradient>
          <filter id={`glow-${size}`} x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="1.5" result="blur" />
            <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>
        <rect width="56" height="56" rx="16" fill={`url(#bg-${size})`} />
        <rect width="56" height="56" rx="16" fill="white" fillOpacity="0.05" />
        <path d="M8 18 L30 18 L30 12 L48 22 L30 32 L30 26 L8 26 Z"
          fill={`url(#arrow1-${size})`} filter={`url(#glow-${size})`} />
        <path d="M48 38 L26 38 L26 44 L8 34 L26 24 L26 30 L48 30 Z"
          fill={`url(#arrow2-${size})`} />
        <circle cx="28" cy="28" r="4" fill="white" fillOpacity="0.9" />
        <circle cx="28" cy="28" r="2" fill="#0d9488" />
      </svg>

      {showText && (
        <div className="flex flex-col leading-none">
          <div className={`font-display font-black tracking-tight ${s.text} leading-none`}>
            <span className={white ? 'text-white' : 'text-slate-900'}>Train The </span>
            <span className={white ? 'text-teal-300' : 'text-brand-500'}>Buddy</span>
          </div>
          {s.sub && (
            <span className={`text-xs font-semibold tracking-widest uppercase mt-1 ${white ? 'text-teal-200/80' : 'text-slate-400'}`}>
              Learn · Teach · Grow
            </span>
          )}
        </div>
      )}
    </div>
  );
}
