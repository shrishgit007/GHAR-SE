import React, { useState } from 'react';
import { Package } from 'lucide-react';
import { ProductCategory } from '../types';

interface ProductImageProps {
  src: string;
  alt: string;
  category?: ProductCategory;
  className?: string;
}

const FALLBACK_BG: Record<ProductCategory, string> = {
  masalas: 'from-amber-50 to-orange-50 text-orange-700',
  groceries: 'from-stone-50 to-amber-50 text-amber-800',
  personal_care: 'from-emerald-50 to-teal-50 text-emerald-800',
  medicines: 'from-sky-50 to-slate-50 text-slate-800',
  utensils: 'from-slate-100 to-zinc-100 text-slate-700',
  household: 'from-emerald-50 to-slate-50 text-slate-700',
};

export const ProductImage: React.FC<ProductImageProps> = ({
  src,
  alt,
  category = 'groceries',
  className = 'w-full h-full object-cover',
}) => {
  const [errored, setErrored] = useState(false);

  if (!src || errored) {
    return (
      <div
        className={`w-full h-full flex flex-col items-center justify-center bg-gradient-to-br ${FALLBACK_BG[category]} p-4 text-center`}
        role="img"
        aria-label={alt}
      >
        <Package className="w-8 h-8 mb-2 opacity-60" />
        <span className="text-xs font-medium text-slate-700 line-clamp-2">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setErrored(true)}
      className={className}
    />
  );
};
