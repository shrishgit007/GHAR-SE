import React, { useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { Minus, Plus, ShoppingBag, Tag, Trash2, Users, X } from 'lucide-react';
import { db } from '../firebase';
import { INITIAL_COUPONS } from '../data/catalog';
import { UI_TEXT } from '../data/i18n';
import { CartItem, Coupon, Language, StoreSettings } from '../types';
import { ProductImage } from './ProductImage';

interface CartDrawerProps {
  isOpen: boolean;
  lang: Language;
  items: CartItem[];
  settings: StoreSettings;
  appliedCoupon: Coupon | null;
  isBulkOrder: boolean;
  flatmatesCount: number;
  isSignedIn: boolean;
  onToggleBulkOrder: (v: boolean) => void;
  onChangeFlatmatesCount: (n: number) => void;
  onApplyCoupon: (coupon: Coupon | null) => void;
  onUpdateQty: (cartKey: string, delta: number) => void;
  onRemoveItem: (cartKey: string) => void;
  onClose: () => void;
  onCheckout: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  isOpen,
  lang,
  items,
  settings,
  appliedCoupon,
  isBulkOrder,
  flatmatesCount,
  isSignedIn,
  onToggleBulkOrder,
  onChangeFlatmatesCount,
  onApplyCoupon,
  onUpdateQty,
  onRemoveItem,
  onClose,
  onCheckout,
}) => {
  const [couponInput, setCouponInput] = useState('');
  const [couponMessage, setCouponMessage] = useState('');
  const [checkingCoupon, setCheckingCoupon] = useState(false);

  if (!isOpen) return null;

  const t = UI_TEXT[lang].cart;
  const subtotal = items.reduce((acc, i) => acc + i.unitPriceRub * i.quantity, 0);
  const deliveryFee =
    subtotal === 0 || subtotal >= settings.freeDeliveryThresholdRub ? 0 : settings.deliveryFeeRub;

  let discount = 0;
  if (appliedCoupon && appliedCoupon.active && subtotal >= appliedCoupon.minSubtotalRub) {
    discount =
      appliedCoupon.discountType === 'percent'
        ? Math.round((subtotal * appliedCoupon.discountValue) / 100)
        : Math.min(subtotal, appliedCoupon.discountValue);
  }
  const studentAutoDiscount =
    settings.studentDiscountPercent > 0 && !appliedCoupon
      ? Math.round((subtotal * settings.studentDiscountPercent) / 100)
      : 0;
  const totalDiscount = discount || studentAutoDiscount;
  const total = Math.max(0, subtotal - totalDiscount + deliveryFee);
  const meetsMinOrder = subtotal >= settings.minOrderAmountRub;

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = couponInput.trim().toUpperCase();
    if (!code) return;
    setCheckingCoupon(true);
    setCouponMessage('');
    try {
      let found: Coupon | null = null;
      if (isSignedIn) {
        const snap = await getDoc(doc(db, 'coupons', code));
        if (snap.exists()) {
          found = snap.data() as Coupon;
        }
      }
      if (!found) {
        found = INITIAL_COUPONS.find((c) => c.code === code) || null;
      }

      if (!found || !found.active) {
        setCouponMessage('Coupon code not found or inactive.');
        onApplyCoupon(null);
      } else if (subtotal < found.minSubtotalRub) {
        setCouponMessage(`Requires minimum subtotal of ${found.minSubtotalRub} ₽.`);
        onApplyCoupon(null);
      } else {
        onApplyCoupon(found);
        setCouponMessage(`Applied: ${found.description}`);
      }
    } catch {
      const fallback = INITIAL_COUPONS.find((c) => c.code === code) || null;
      if (fallback && subtotal >= fallback.minSubtotalRub) {
        onApplyCoupon(fallback);
        setCouponMessage(`Applied: ${fallback.description}`);
      } else {
        setCouponMessage('Could not verify coupon code.');
      }
    } finally {
      setCheckingCoupon(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex justify-end" onClick={onClose}>
      <aside
        className="w-full max-w-md bg-white h-full flex flex-col border-l border-slate-200 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-orange-600" />
            <h2 className="text-base font-bold text-slate-900">
              {t.title} ({items.reduce((s, i) => s + i.quantity, 0)})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Cart"
            className="w-9 h-9 rounded-lg border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {items.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <ShoppingBag className="w-12 h-12 text-slate-300 mb-3" />
            <h3 className="text-base font-bold text-slate-900 mb-1">{t.empty}</h3>
            <p className="text-sm text-slate-500 mb-6">{t.emptySub}</p>
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 bg-slate-900 text-white text-sm font-semibold rounded-lg hover:bg-slate-800"
            >
              {t.browseCatalog}
            </button>
          </div>
        ) : (
          <>
            {/* Free Delivery Progress */}
            <div className="px-5 py-3 bg-slate-50 border-b border-slate-200">
              {subtotal >= settings.freeDeliveryThresholdRub ? (
                <p className="text-xs font-semibold text-emerald-700">{t.freeDeliveryNote}</p>
              ) : (
                <p className="text-xs text-slate-600">
                  Add{' '}
                  <span className="font-mono font-bold text-slate-900">
                    {(settings.freeDeliveryThresholdRub - subtotal).toLocaleString('en-US')} ₽
                  </span>{' '}
                  more for free hostel delivery
                </p>
              )}
              <div className="mt-1.5 h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-600 transition-all duration-300"
                  style={{
                    width: `${Math.min(100, (subtotal / Math.max(1, settings.freeDeliveryThresholdRub)) * 100)}%`,
                  }}
                />
              </div>
            </div>

            {/* Cart Items List */}
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 px-5">
              {items.map((item) => (
                <div key={item.cartKey} className="py-4 flex gap-3.5">
                  <div className="w-16 h-16 rounded-lg overflow-hidden border border-slate-200 bg-slate-50 shrink-0">
                    <ProductImage
                      src={item.imageUrl}
                      alt={lang === 'ru' ? item.nameRu : item.name}
                      category={item.category}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs text-slate-500">
                      {item.brand} · {lang === 'ru' ? item.variantLabelRu : item.variantLabel}
                    </div>
                    <div className="text-sm font-semibold text-slate-900 truncate">
                      {lang === 'ru' ? item.nameRu : item.name}
                    </div>
                    <div className="mt-2 flex items-center justify-between">
                      <div className="inline-flex items-center border border-slate-200 rounded-md">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.cartKey, -1)}
                          className="w-7 h-7 flex items-center justify-center text-slate-600 hover:bg-slate-100"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-8 text-center text-xs font-mono font-semibold tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.cartKey, 1)}
                          className="w-7 h-7 flex items-center justify-center text-slate-600 hover:bg-slate-100"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="text-sm font-bold font-mono tabular-nums text-slate-900">
                          {(item.unitPriceRub * item.quantity).toLocaleString('en-US')} ₽
                        </span>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.cartKey)}
                          aria-label={t.remove}
                          className="text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Footer Summary */}
            <div className="border-t border-slate-200 p-5 bg-slate-50 space-y-3.5">
              {/* Group / Shared Hostel Order Split */}
              <div className="p-3 rounded-lg bg-white border border-slate-200 space-y-2">
                <label className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-orange-600" />
                    {t.groupOrderToggle}
                  </span>
                  <input
                    type="checkbox"
                    checked={isBulkOrder}
                    onChange={(e) => onToggleBulkOrder(e.target.checked)}
                    className="rounded border-slate-300 text-orange-600"
                  />
                </label>
                {isBulkOrder && (
                  <div className="flex items-center justify-between gap-3 pt-1 text-xs text-slate-600">
                    <span>{t.flatmatesCount}:</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={2}
                        max={20}
                        value={flatmatesCount}
                        onChange={(e) => onChangeFlatmatesCount(Math.max(2, Math.min(20, Number(e.target.value) || 2)))}
                        className="w-16 px-2 py-1 border border-slate-300 rounded font-mono text-center"
                      />
                      <span className="font-mono font-semibold text-emerald-700">
                        ~{Math.ceil(total / Math.max(2, flatmatesCount)).toLocaleString('en-US')} ₽/ea
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Coupon Form */}
              <form onSubmit={handleApplyCoupon} className="flex gap-2">
                <div className="relative flex-1">
                  <Tag className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    placeholder={t.couponPlaceholder}
                    className="w-full pl-8 pr-3 py-2 text-xs bg-white border border-slate-300 rounded-lg uppercase"
                  />
                </div>
                <button
                  type="submit"
                  disabled={checkingCoupon}
                  className="px-3.5 py-2 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800"
                >
                  {t.apply}
                </button>
              </form>
              {couponMessage && (
                <p className="text-xs text-slate-600">{couponMessage}</p>
              )}

              {/* Totals */}
              <div className="space-y-1.5 text-xs pt-1">
                <div className="flex justify-between text-slate-600">
                  <span>{t.subtotal}</span>
                  <span className="font-mono tabular-nums">{subtotal.toLocaleString('en-US')} ₽</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>{t.deliveryFee}</span>
                  <span className="font-mono tabular-nums">
                    {deliveryFee === 0 ? 'Free (0 ₽)' : `${deliveryFee.toLocaleString('en-US')} ₽`}
                  </span>
                </div>
                {totalDiscount > 0 && (
                  <div className="flex justify-between text-emerald-700 font-medium">
                    <span>
                      {t.discount} {appliedCoupon ? `(${appliedCoupon.code})` : `(${settings.studentDiscountPercent}% Student)`}
                    </span>
                    <span className="font-mono tabular-nums">-{totalDiscount.toLocaleString('en-US')} ₽</span>
                  </div>
                )}
                <div className="flex justify-between text-base font-bold text-slate-900 pt-2 border-t border-slate-200">
                  <span>{t.total}</span>
                  <span className="font-mono tabular-nums">{total.toLocaleString('en-US')} ₽</span>
                </div>
              </div>

              {!meetsMinOrder && (
                <p className="text-xs text-orange-700 font-medium">
                  {t.minOrderWarning} {settings.minOrderAmountRub} ₽
                </p>
              )}

              <button
                type="button"
                disabled={!meetsMinOrder}
                onClick={onCheckout}
                className={`w-full py-3.5 text-sm font-semibold rounded-lg transition-colors min-h-[44px] ${
                  meetsMinOrder
                    ? 'bg-orange-600 text-white hover:bg-orange-700'
                    : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                }`}
              >
                {t.checkout}
              </button>
            </div>
          </>
        )}
      </aside>
    </div>
  );
};
