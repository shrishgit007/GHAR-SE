import React, { useState } from 'react';
import { Check, Heart, Minus, Plus, ShieldAlert, Star, X } from 'lucide-react';
import { Language, Product } from '../types';
import { CATEGORY_META, UI_TEXT } from '../data/i18n';
import { ProductImage } from './ProductImage';

interface ProductModalProps {
  product: Product | null;
  lang: Language;
  isWishlisted: boolean;
  onClose: () => void;
  onToggleWishlist: (productId: string) => void;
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

export const ProductModal: React.FC<ProductModalProps> = ({
  product,
  lang,
  isWishlisted,
  onClose,
  onToggleWishlist,
  onAddToCart,
}) => {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [useCustomWeight, setUseCustomWeight] = useState(false);
  const [customGrams, setCustomGrams] = useState(350);
  const [quantity, setQuantity] = useState(1);
  const [justAdded, setJustAdded] = useState(false);

  if (!product) return null;

  const t = UI_TEXT[lang].catalog;
  const displayName = lang === 'ru' ? product.nameRu : product.name;
  const displayDesc = lang === 'ru' ? product.descriptionRu : product.description;
  const categoryName = lang === 'ru' ? CATEGORY_META[product.category].ru : CATEGORY_META[product.category].en;

  const activeVariant = product.variants[selectedIdx] || product.variants[0];
  const clampedCustomGrams = Math.max(50, Math.min(10000, Number(customGrams) || 100));
  const customPriceRub = Math.max(
    10,
    Math.round((clampedCustomGrams / 100) * (product.customPricePer100gRub || activeVariant.priceRub))
  );

  const unitPrice = useCustomWeight && product.allowCustomWeight ? customPriceRub : activeVariant.priceRub;
  const chosenLabel =
    useCustomWeight && product.allowCustomWeight
      ? `${clampedCustomGrams} g (Custom)`
      : activeVariant.label;
  const chosenLabelRu =
    useCustomWeight && product.allowCustomWeight
      ? `${clampedCustomGrams} г (инд.)`
      : activeVariant.labelRu;

  const handleAdd = () => {
    if (product.stockQty <= 0) return;
    onAddToCart(
      product,
      chosenLabel,
      chosenLabelRu,
      unitPrice,
      quantity,
      useCustomWeight && product.allowCustomWeight,
      useCustomWeight && product.allowCustomWeight ? clampedCustomGrams : undefined
    );
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1200);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl border border-slate-200 max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 sticky top-0 bg-white z-10">
          <div className="text-xs font-medium text-slate-500">
            {product.brand} · {categoryName}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-9 h-9 rounded-lg border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="aspect-[4/3] rounded-xl overflow-hidden bg-slate-100 border border-slate-200">
            <ProductImage src={product.imageUrl} alt={displayName} category={product.category} />
          </div>

          <div className="flex flex-col">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
                <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                <span className="tabular-nums font-bold">{product.rating.toFixed(1)}</span>
                <span className="text-slate-400">({product.reviewCount} reviews)</span>
              </div>
              <button
                type="button"
                onClick={() => onToggleWishlist(product.id)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-orange-600"
              >
                <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-orange-600 text-orange-600' : ''}`} />
                {isWishlisted ? t.wishlistSaved : t.wishlistAdd}
              </button>
            </div>

            <h2 className="text-2xl font-bold text-slate-900 mb-2">{displayName}</h2>
            <p className="text-sm text-slate-600 leading-relaxed mb-5">{displayDesc}</p>

            {product.isMedicineLegalNote && (
              <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 flex items-start gap-2.5 text-xs text-emerald-900">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700" />
                <span>{product.isMedicineLegalNote}</span>
              </div>
            )}

            {/* Variant / Weight Selection */}
            <div className="mb-5">
              <label className="block text-xs font-semibold text-slate-700 mb-2">
                {product.packType === 'weight' ? t.selectWeight : t.selectPack}
              </label>
              <div className="flex flex-wrap gap-2">
                {product.variants.map((v, idx) => (
                  <button
                    key={v.sku}
                    type="button"
                    onClick={() => {
                      setSelectedIdx(idx);
                      setUseCustomWeight(false);
                    }}
                    className={`px-3 py-2 text-xs font-semibold rounded-lg border transition-colors ${
                      !useCustomWeight && selectedIdx === idx
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    {lang === 'ru' ? v.labelRu : v.label} · {v.priceRub} ₽
                  </button>
                ))}
                {product.allowCustomWeight && (
                  <button
                    type="button"
                    onClick={() => setUseCustomWeight(true)}
                    className={`px-3 py-2 text-xs font-semibold rounded-lg border transition-colors ${
                      useCustomWeight
                        ? 'bg-orange-600 text-white border-orange-600'
                        : 'bg-orange-50 text-orange-800 border-orange-200 hover:bg-orange-100'
                    }`}
                  >
                    {t.customGrams}
                  </button>
                )}
              </div>

              {useCustomWeight && product.allowCustomWeight && (
                <div className="mt-3 p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center gap-3">
                  <label className="text-xs font-medium text-slate-700 whitespace-nowrap">
                    Grams (50g – 10,000g):
                  </label>
                  <input
                    type="number"
                    min={50}
                    max={10000}
                    step={50}
                    value={customGrams}
                    onChange={(e) => setCustomGrams(Number(e.target.value))}
                    className="w-28 px-2.5 py-1.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-md"
                  />
                  <span className="text-xs font-mono text-slate-600">
                    = {customPriceRub} ₽
                  </span>
                </div>
              )}
            </div>

            {/* Quantity & Add CTA */}
            <div className="mt-auto pt-4 border-t border-slate-200 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="inline-flex items-center border border-slate-200 rounded-lg bg-slate-50">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="w-9 h-9 flex items-center justify-center text-slate-700 hover:bg-slate-200 rounded-l-lg"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-10 text-center text-sm font-mono font-semibold tabular-nums">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                    className="w-9 h-9 flex items-center justify-center text-slate-700 hover:bg-slate-200 rounded-r-lg"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div>
                  <div className="text-xl font-bold text-slate-900 font-mono tabular-nums">
                    {(unitPrice * quantity).toLocaleString('en-US')} ₽
                  </div>
                  <div className="text-xs text-slate-500">
                    {product.stockQty > 0 ? `${t.inStock} (${product.stockQty})` : t.outOfStock}
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={product.stockQty <= 0}
                onClick={handleAdd}
                className={`inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold rounded-lg transition-colors min-h-[44px] ${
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
        </div>
      </div>
    </div>
  );
};
