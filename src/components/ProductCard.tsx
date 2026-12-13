import React, { useState } from 'react';
import { Check, Heart, Plus, Star } from 'lucide-react';
import { Language, Product } from '../types';
import { CATEGORY_META, UI_TEXT } from '../data/i18n';
import { ProductImage } from './ProductImage';

interface ProductCardProps {
  product: Product;
  lang: Language;
  isWishlisted: boolean;
  onToggleWishlist: (productId: string) => void;
  onSelectProduct: (product: Product) => void;
  onAddToCart: (
    product: Product,
    variantLabel: string,
    variantLabelRu: string,
    unitPriceRub: number,
    quantity: number,
    isCustomWeight?: boolean,
    customGrams?: number
  ) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  lang,
  isWishlisted,
  onToggleWishlist,
  onSelectProduct,
  onAddToCart,
}) => {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [justAdded, setJustAdded] = useState(false);

  const t = UI_TEXT[lang].catalog;
  const variant = product.variants[selectedIdx] || product.variants[0];
  const displayName = lang === 'ru' ? product.nameRu : product.name;
  const categoryName = lang === 'ru' ? CATEGORY_META[product.category].ru : CATEGORY_META[product.category].en;

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (product.stockQty <= 0) return;
    onAddToCart(product, variant.label, variant.labelRu, variant.priceRub, 1);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1200);
  };

  return (
    <article
      onClick={() => onSelectProduct(product)}
      className="group bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
    >
      {/* Product Image 4:3 */}
      <div className="relative aspect-[4/3] bg-slate-50 overflow-hidden border-b border-slate-100">
        <ProductImage
          src={product.imageUrl}
          alt={displayName}
          category={product.category}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleWishlist(product.id);
          }}
          aria-label={isWishlisted ? t.wishlistSaved : t.wishlistAdd}
          className="absolute top-3 right-3 w-9 h-9 rounded-lg bg-white/90 border border-slate-200 flex items-center justify-center text-slate-600 hover:text-orange-600 transition-colors"
        >
          <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-orange-600 text-orange-600' : ''}`} />
        </button>
      </div>

      {/* Card Body */}
      <div className="p-4 flex flex-col flex-1">
        {/* Zero-pill clean metadata line */}
        <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-1.5">
          <span className="truncate font-medium text-slate-600">
            {product.brand} · {categoryName}
          </span>
          <span className="inline-flex items-center gap-1 shrink-0 tabular-nums text-slate-700 font-medium">
            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
            {product.rating.toFixed(1)}
          </span>
        </div>

        <h3 className="text-base font-semibold text-slate-900 leading-snug line-clamp-2 mb-2">
          {displayName}
        </h3>

        {/* Weight / Pack Variant Switcher */}
        <div className="flex flex-wrap gap-1.5 mb-4" onClick={(e) => e.stopPropagation()}>
          {product.variants.slice(0, 4).map((v, idx) => (
            <button
              key={v.sku}
              type="button"
              onClick={() => setSelectedIdx(idx)}
              className={`px-2 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                selectedIdx === idx
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-300'
              }`}
            >
              {lang === 'ru' ? v.labelRu : v.label}
            </button>
          ))}
          {product.allowCustomWeight && (
            <button
              type="button"
              onClick={() => onSelectProduct(product)}
              className="px-2 py-1 text-xs font-medium rounded-md border border-dashed border-orange-300 text-orange-700 bg-orange-50/50 hover:bg-orange-50 whitespace-nowrap"
            >
              {lang === 'ru' ? 'Свой вес' : 'Custom g'}
            </button>
          )}
        </div>

        {/* Bottom Price & Action Bar */}
        <div className="mt-auto pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
          <div>
            <div className="text-lg font-bold text-slate-900 font-mono tabular-nums">
              {variant.priceRub.toLocaleString('en-US')} ₽
            </div>
            <div className="text-xs text-slate-500">
              {product.stockQty > 0 ? `${t.inStock} (${product.stockQty})` : t.outOfStock}
            </div>
          </div>

          <button
            type="button"
            disabled={product.stockQty <= 0}
            onClick={handleQuickAdd}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[40px] ${
              product.stockQty <= 0
                ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                : justAdded
                ? 'bg-emerald-700 text-white'
                : 'bg-orange-600 text-white hover:bg-orange-700'
            }`}
          >
            {justAdded ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {justAdded ? t.added : t.addToCart}
          </button>
        </div>
      </div>
    </article>
  );
};
