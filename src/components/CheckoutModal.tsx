import React, { useState } from 'react';
import { User } from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { AlertCircle, Calendar, CheckCircle2, CreditCard, MapPin, Plus, ShieldCheck, Truck, X } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { DELIVERY_SLOTS } from '../data/markets';
import {
  CartItem,
  Coupon,
  DeliveryAddress,
  Language,
  Order,
  PaymentMethod,
  StoreSettings,
  StudentProfile,
} from '../types';

interface CheckoutModalProps {
  isOpen: boolean;
  lang: Language;
  currentUser: User | null;
  studentProfile: StudentProfile | null;
  addresses: DeliveryAddress[];
  items: CartItem[];
  settings: StoreSettings;
  appliedCoupon: Coupon | null;
  isBulkOrder: boolean;
  flatmatesCount: number;
  onClose: () => void;
  onRequireAuth: () => void;
  onAddNewAddress: () => void;
  onOrderCreated: (order: Order) => void;
}

function getNextFiveDates(): { value: string; label: string }[] {
  const list: { value: string; label: string }[] = [];
  for (let i = 1; i <= 5; i++) {
    const d = new Date(Date.now() + i * 86400000);
    const iso = d.toISOString().split('T')[0];
    const label = d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    list.push({ value: iso, label });
  }
  return list;
}

export const CheckoutModal: React.FC<CheckoutModalProps> = ({
  isOpen,
  lang,
  currentUser,
  studentProfile,
  addresses,
  items,
  settings,
  appliedCoupon,
  isBulkOrder,
  flatmatesCount,
  onClose,
  onRequireAuth,
  onAddNewAddress,
  onOrderCreated,
}) => {
  const dates = getNextFiveDates();
  const [selectedAddressId, setSelectedAddressId] = useState<string>(
    addresses.find((a) => a.isDefault)?.id || addresses[0]?.id || ''
  );
  const [deliveryDate, setDeliveryDate] = useState(dates[0].value);
  const [deliverySlot, setDeliverySlot] = useState(DELIVERY_SLOTS[2].en);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash_on_delivery');
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const activeAddress =
    addresses.find((a) => a.id === selectedAddressId) ||
    addresses.find((a) => a.isDefault) ||
    addresses[0] ||
    null;

  const subtotal = items.reduce((acc, i) => acc + i.unitPriceRub * i.quantity, 0);
  const deliveryFee =
    subtotal >= settings.freeDeliveryThresholdRub ? 0 : settings.deliveryFeeRub;

  let discount = 0;
  if (appliedCoupon && appliedCoupon.active && subtotal >= appliedCoupon.minSubtotalRub) {
    discount =
      appliedCoupon.discountType === 'percent'
        ? Math.round((subtotal * appliedCoupon.discountValue) / 100)
        : Math.min(subtotal, appliedCoupon.discountValue);
  } else if (settings.studentDiscountPercent > 0) {
    discount = Math.round((subtotal * settings.studentDiscountPercent) / 100);
  }
  const total = Math.max(0, subtotal - discount + deliveryFee);

  const isOnlineMethod = paymentMethod !== 'cash_on_delivery';
  const onlineBlocked = isOnlineMethod && !settings.paymentGatewayConfigured;

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || (!currentUser.emailVerified && !currentUser.phoneNumber)) {
      onRequireAuth();
      return;
    }
    if (!activeAddress) {
      setError('Please add and select a delivery address first.');
      return;
    }
    if (onlineBlocked) {
      setError(
        'Online Russian payment gateway credentials (YooKassa / SberPay) are not configured yet. Please select Cash on Delivery or configure merchant credentials in Admin Settings.'
      );
      return;
    }

    setError('');
    setPlacing(true);
    const id = `ord_${Date.now()}`;
    const orderNumber = `GS-${Math.floor(100000 + Math.random() * 900000)}`;

    const orderPayload: Order = {
      id,
      orderNumber,
      userId: currentUser.uid,
      studentName: (studentProfile?.fullName || currentUser.displayName || 'Student').slice(0, 120),
      studentEmail: (currentUser.email || '').slice(0, 160),
      university: activeAddress.university.slice(0, 160),
      city: activeAddress.city.slice(0, 80),
      accommodationType: activeAddress.accommodationType,
      accommodationName: activeAddress.accommodationName.slice(0, 120),
      isBulkOrder,
      sharedFlatmatesCount: isBulkOrder ? flatmatesCount : 1,
      items: items.slice(0, 40).map((item) => ({
        productId: item.productId,
        name: lang === 'ru' ? item.nameRu : item.name,
        brand: item.brand,
        variantLabel: lang === 'ru' ? item.variantLabelRu : item.variantLabel,
        quantity: item.quantity,
        unitPriceRub: item.unitPriceRub,
        lineTotalRub: item.unitPriceRub * item.quantity,
        imageUrl: item.imageUrl,
      })),
      subtotalRub: subtotal,
      deliveryFeeRub: deliveryFee,
      discountRub: discount,
      couponCode: appliedCoupon?.code || '',
      totalRub: total,
      deliveryAddress: {
        university: activeAddress.university,
        accommodationType: activeAddress.accommodationType,
        accommodationName: activeAddress.accommodationName,
        buildingNumber: activeAddress.buildingNumber,
        streetName: activeAddress.streetName,
        apartmentOrRoom: activeAddress.apartmentOrRoom,
        city: activeAddress.city,
        country: activeAddress.country,
        postalCode: activeAddress.postalCode,
        contactNumber: activeAddress.contactNumber,
        deliveryInstructions: activeAddress.deliveryInstructions,
      },
      deliverySlot,
      deliveryDate,
      paymentMethod,
      paymentStatus:
        paymentMethod === 'cash_on_delivery' ? 'pending_cod' : 'awaiting_gateway_configuration',
      status: 'order_received',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'orders', id), orderPayload);
      currentUser
        .getIdToken()
        .then((idToken) =>
          fetch('/api/ops/orders', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${idToken}`,
            },
            body: JSON.stringify({
              order: {
                ...orderPayload,
                createdAtIso: new Date().toISOString(),
              },
            }),
          })
        )
        .catch(() => {
          // Non-blocking mirror sync
        });
      onOrderCreated(orderPayload);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to place order.');
      handleFirestoreError(err, OperationType.CREATE, `orders/${id}`);
    } finally {
      setPlacing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl border border-slate-200 max-w-3xl w-full max-h-[92vh] overflow-y-auto shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white z-10">
          <h2 className="text-lg font-bold text-slate-900">
            {lang === 'ru' ? 'Оформление заказа' : 'Checkout & Delivery Confirmation'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-lg border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handlePlaceOrder} className="p-6 space-y-6">
          {!currentUser || (!currentUser.emailVerified && !currentUser.phoneNumber) ? (
            <div className="p-5 rounded-xl bg-orange-50 border border-orange-200 text-center space-y-3">
              <p className="text-sm font-medium text-slate-800">
                Sign in with your verified student account to confirm hostel delivery and track your order.
              </p>
              <button
                type="button"
                onClick={onRequireAuth}
                className="px-5 py-2.5 bg-orange-600 text-white text-sm font-semibold rounded-lg hover:bg-orange-700"
              >
                Sign In / Complete Registration
              </button>
            </div>
          ) : (
            <>
              {error && (
                <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 flex items-start gap-2.5 text-xs text-red-800">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {/* Step 1: Delivery Address */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-orange-600" />
                    1. Confirm Delivery Address
                  </h3>
                  <button
                    type="button"
                    onClick={onAddNewAddress}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-orange-700 hover:underline"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Address
                  </button>
                </div>

                {addresses.length === 0 ? (
                  <div className="p-4 rounded-xl border border-dashed border-slate-300 text-center space-y-2">
                    <p className="text-xs text-slate-600">No saved delivery addresses yet.</p>
                    <button
                      type="button"
                      onClick={onAddNewAddress}
                      className="px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg"
                    >
                      Add Hostel / Apartment Address
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {addresses.map((addr) => {
                      const active = activeAddress?.id === addr.id;
                      return (
                        <button
                          key={addr.id}
                          type="button"
                          onClick={() => setSelectedAddressId(addr.id)}
                          className={`text-left p-3.5 rounded-xl border transition-colors ${
                            active
                              ? 'border-orange-600 bg-orange-50/40'
                              : 'border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-xs font-bold text-slate-900">{addr.label}</span>
                            {active && <CheckCircle2 className="w-4 h-4 text-orange-600" />}
                          </div>
                          <div className="text-xs text-slate-700 font-medium truncate">{addr.university}</div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            {addr.accommodationType}: {addr.accommodationName}, Bldg {addr.buildingNumber}, {addr.streetName}, {addr.apartmentOrRoom}
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5 font-mono">
                            {addr.city}, {addr.postalCode} · {addr.contactNumber}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Step 2: Delivery Date & Slot */}
              <div className="space-y-3">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-orange-600" />
                  2. Select Delivery Date & Slot
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Delivery Date</label>
                    <select
                      value={deliveryDate}
                      onChange={(e) => setDeliveryDate(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                    >
                      {dates.map((d) => (
                        <option key={d.value} value={d.value}>
                          {d.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Available Slot</label>
                    <select
                      value={deliverySlot}
                      onChange={(e) => setDeliverySlot(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                    >
                      {DELIVERY_SLOTS.map((s) => (
                        <option key={s.id} value={s.en}>
                          {lang === 'ru' ? s.ru : s.en}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Step 3: Payment Method (Honest Gateway Policy) */}
              <div className="space-y-3">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-orange-600" />
                  3. Payment Method
                </h3>
                <div className="space-y-2.5">
                  <label className="flex items-start gap-3 p-3.5 rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-50">
                    <input
                      type="radio"
                      name="paymentMethod"
                      checked={paymentMethod === 'cash_on_delivery'}
                      onChange={() => setPaymentMethod('cash_on_delivery')}
                      className="mt-1 text-orange-600"
                    />
                    <div className="flex-1">
                      <div className="text-sm font-semibold text-slate-900">
                        Cash on Delivery (RUB ₽) — Hostel / Doorstep Verification
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        Pay {total.toLocaleString('en-US')} ₽ in cash or mobile transfer on delivery at your hostel gate.
                      </div>
                    </div>
                  </label>

                  <label className="flex items-start gap-3 p-3.5 rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-50">
                    <input
                      type="radio"
                      name="paymentMethod"
                      checked={paymentMethod === 'yookassa_card_sbp'}
                      onChange={() => setPaymentMethod('yookassa_card_sbp')}
                      className="mt-1 text-orange-600"
                    />
                    <div className="flex-1">
                      <div className="text-sm font-semibold text-slate-900">
                        Russian Bank Card (Mir / Visa / Mastercard) & SBP via YooKassa
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {settings.paymentGatewayConfigured
                          ? 'Configured for live YooKassa checkout.'
                          : 'Gateway Integration Ready — Requires live YooKassa Shop ID & Secret Key before online charges can run.'}
                      </div>
                    </div>
                  </label>

                  <label className="flex items-start gap-3 p-3.5 rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-50">
                    <input
                      type="radio"
                      name="paymentMethod"
                      checked={paymentMethod === 'sberpay_tinkoff'}
                      onChange={() => setPaymentMethod('sberpay_tinkoff')}
                      className="mt-1 text-orange-600"
                    />
                    <div className="flex-1">
                      <div className="text-sm font-semibold text-slate-900">
                        SberPay / T-Pay (Tinkoff)
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {settings.paymentGatewayConfigured
                          ? 'Configured for instant SberPay / T-Pay confirmation.'
                          : 'Awaiting merchant provider approval & API credentials.'}
                      </div>
                    </div>
                  </label>
                </div>

                {onlineBlocked && (
                  <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
                    <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                    <span>
                      Online payments are never simulated. Configure live Russian payment provider keys in your backend + Admin Settings, or choose <strong>Cash on Delivery</strong> to place your order now.
                    </span>
                  </div>
                )}
              </div>

              {/* Order Summary Bar */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Items ({items.reduce((s, i) => s + i.quantity, 0)})</span>
                  <span className="font-mono">{subtotal.toLocaleString('en-US')} ₽</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Delivery</span>
                  <span className="font-mono">{deliveryFee === 0 ? 'Free' : `${deliveryFee} ₽`}</span>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between text-emerald-700 font-medium">
                    <span>Discount {appliedCoupon ? `(${appliedCoupon.code})` : '(Student)'}</span>
                    <span className="font-mono">-{discount.toLocaleString('en-US')} ₽</span>
                  </div>
                )}
                <div className="flex justify-between text-base font-bold text-slate-900 pt-2 border-t border-slate-200">
                  <span>Payable Total</span>
                  <span className="font-mono tabular-nums">{total.toLocaleString('en-US')} ₽</span>
                </div>
              </div>

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={placing || !activeAddress || onlineBlocked}
                  className={`inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold rounded-lg min-h-[44px] ${
                    placing || !activeAddress || onlineBlocked
                      ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                      : 'bg-orange-600 text-white hover:bg-orange-700'
                  }`}
                >
                  <Truck className="w-4 h-4" />
                  {placing ? 'Confirming Order...' : `Confirm Order (${total.toLocaleString('en-US')} ₽)`}
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
};
