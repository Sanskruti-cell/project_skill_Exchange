import { Star, Lock } from 'lucide-react';

export default function PremiumBadge({ variant = 'default' }) {
  // ✅ Banner badge (on profile header)
  if (variant === 'banner') {
    return (
      <div className="flex items-center gap-1.5 bg-amber-400 text-amber-900 px-3 py-1 rounded-full text-xs font-bold">
        <Lock size={11} /> PREMIUM
      </div>
    );
  }

  // ✅ Small badge (next to name)
  if (variant === 'badge') {
    return (
      <div className="flex items-center gap-1 bg-amber-100 text-amber-700 px-2.5 py-0.5 rounded-full text-xs font-bold border border-amber-200">
        <Star size={10} fill="currentColor" /> Premium
      </div>
    );
  }

  // ✅ Tag (details section)
  if (variant === 'tag') {
    return (
      <span className="flex items-center gap-1.5 bg-amber-50 px-3 py-1 rounded-full text-amber-700 text-xs font-semibold border border-amber-200">
        🔒 Premium User
      </span>
    );
  }

  // ✅ Default badge
  return (
    <span className="inline-flex items-center gap-1.5 bg-gradient-to-r from-amber-400 to-amber-500 text-white px-3 py-1 rounded-full text-xs font-semibold shadow-md">
      <Star size={14} fill="currentColor" />
      Premium
    </span>
  );
}