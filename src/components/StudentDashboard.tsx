import React, { useState } from 'react';
import { signOut, User } from 'firebase/auth';
import { deleteDoc, doc, serverTimestamp, updateDoc, writeBatch } from 'firebase/firestore';
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  CreditCard,
  Edit3,
  Heart,
  LogOut,
  MapPin,
  MessageCircle,
  Package,
  Plane,
  Plus,
  RefreshCw,
  Trash2,
  Truck,
  User as UserIcon,
} from 'lucide-react';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import { SHIPMENT_STAGES } from '../data/markets';
import {
  DeliveryAddress,
  IndiaRussiaShipment,
  Language,
  Order,
  OrderStatus,
  Product,
  ProductRequest,
  StoreSettings,
  StudentProfile,
} from '../types';
import { ProductImage } from './ProductImage';

interface StudentDashboardProps {
  lang: Language;
  currentUser: User | null;
  studentProfile: StudentProfile | null;
  addresses: DeliveryAddress[];
  orders: Order[];
  shipments: IndiaRussiaShipment[];
  requests: ProductRequest[];
  products: Product[];
  settings: StoreSettings;
  onOpenAuth: (mode?: 'login' | 'register' | 'complete_profile') => void;
  onAddAddress: () => void;
  onEditAddress: (addr: DeliveryAddress) => void;
  onBuyAgain: (order: Order) => void;
  onAddProductToCart: (product: Product) => void;
  onToggleWishlist: (productId: string) => void;
  onOpenRequestModal: () => void;
  onOpenSendFromIndia: () => void;
  onOpenSupportChat: (role: 'student' | 'parent', topic: string) => void;
}

const TRACKING_STEPS: { key: OrderStatus; en: string; ru: string }[] = [
  { key: 'order_received', en: 'Order Received', ru: 'Заказ получен' },
  { key: 'order_confirmed', en: 'Order Confirmed', ru: 'Подтверждён' },
  { key: 'preparing_order', en: 'Preparing Order', ru: 'Собираем заказ' },
  { key: 'out_for_delivery', en: 'Out for Delivery', ru: 'В пути к вам' },
  { key: 'delivered', en: 'Delivered', ru: 'Доставлен' },
];

export const StudentDashboard: React.FC<StudentDashboardProps> = ({
  lang,
  currentUser,
  studentProfile,
  addresses,
  orders,
  shipments,
  requests,
  products,
  settings,
  onOpenAuth,
  onAddAddress,
  onEditAddress,
  onBuyAgain,
  onAddProductToCart,
  onToggleWishlist,
  onOpenRequestModal,
  onOpenSendFromIndia,
  onOpenSupportChat,
}) => {
  const [tab, setTab] = useState<'shipments' | 'orders' | 'addresses' | 'wishlist' | 'requests' | 'referrals'>(
    shipments.length > 0 && orders.length === 0 ? 'shipments' : 'shipments'
  );
  const [copiedCode, setCopiedCode] = useState(false);
  const [awbDrafts, setAwbDrafts] = useState<Record<string, string>>({});
  const [gatewayNoticeId, setGatewayNoticeId] = useState<string | null>(null);

  if (!currentUser) {
    return (
      <section className="max-w-3xl mx-auto px-4 sm:px-6 py-16 text-center space-y-4">
        <Package className="w-12 h-12 text-orange-600 mx-auto" />
        <h2 className="text-2xl font-bold text-slate-900">
          {lang === 'ru'
            ? 'Войдите для управления отправками и заказами'
            : 'Sign In to Manage India → Russia Shipments & Orders'}
        </h2>
        <p className="text-sm text-slate-600 max-w-md mx-auto">
          Track 6-stage India-to-Russia parcels, update domestic Indian courier AWBs, pay shipping updates, reorder hostel essentials, and save multiple campus addresses.
        </p>
        <button
          type="button"
          onClick={() => onOpenAuth('login')}
          className="px-6 py-3 bg-orange-600 text-white text-sm font-semibold rounded-lg hover:bg-orange-700"
        >
          {lang === 'ru' ? 'Войти / Регистрация' : 'Student or Parent Login'}
        </button>
      </section>
    );
  }

  const wishlistProducts = products.filter((p) => studentProfile?.wishlist?.includes(p.id));

  const handleCancelOrder = async (order: Order) => {
    if (order.status !== 'order_received') return;
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        status: 'cancelled',
        paymentStatus: 'cancelled',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
    }
  };

  const handleUpdateIndiaAwb = async (ship: IndiaRussiaShipment) => {
    const val = (awbDrafts[ship.id] ?? ship.indiaCourierTracking).trim().slice(0, 120);
    if (ship.status !== 'awaiting_indian_hub') return;
    try {
      await updateDoc(doc(db, 'shipments', ship.id), {
        indiaCourierTracking: val,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `shipments/${ship.id}`);
    }
  };

  const handleCancelShipment = async (ship: IndiaRussiaShipment) => {
    if (ship.status !== 'awaiting_indian_hub') return;
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'shipments', ship.id), {
        status: 'cancelled',
        paymentStatus: 'cancelled',
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'public_tracking', ship.trackingCode), {
        status: 'cancelled',
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `shipments/${ship.id}`);
    }
  };

  const handleSelectCodShippingPayment = async (ship: IndiaRussiaShipment) => {
    if (ship.paymentStatus !== 'awaiting_payment') return;
    try {
      await updateDoc(doc(db, 'shipments', ship.id), {
        paymentStatus: 'cod_on_hostel_delivery',
        updatedAt: serverTimestamp(),
      });
      setGatewayNoticeId(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `shipments/${ship.id}`);
    }
  };

  const handleDeleteAddress = async (addressId: string) => {
    try {
      await deleteDoc(doc(db, 'students', currentUser.uid, 'addresses', addressId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `students/${currentUser.uid}/addresses/${addressId}`);
    }
  };

  const copyReferral = () => {
    const code = studentProfile?.referralCode || 'DHIRESH200';
    navigator.clipboard?.writeText(
      `Send parcels from India or order Indian spices & hostel essentials in Russia on Dhiresh! Use my referral code ${code} for ${settings.referralDiscountRub} ₽ off.`
    );
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      {/* Header Summary */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <UserIcon className="w-3.5 h-3.5 text-orange-600" />
            <span>{studentProfile?.accountType === 'parent' ? 'Parent Account' : 'Student Account'}</span>
            <span>·</span>
            <span>{studentProfile?.university || 'Complete your university profile'}</span>
            <span>·</span>
            <span>{studentProfile?.city || 'Russia'}</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900">
            {studentProfile?.fullName || currentUser.displayName || currentUser.phoneNumber || currentUser.email}
          </h1>
          <p className="text-xs text-slate-500">
            {currentUser.email || currentUser.phoneNumber} · {studentProfile?.accommodationType || 'Hostel'}{' '}
            {studentProfile?.accommodationName ? `(${studentProfile.accommodationName})` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!studentProfile && (
            <button
              type="button"
              onClick={() => onOpenAuth('complete_profile')}
              className="px-4 py-2 text-xs font-semibold bg-orange-600 text-white rounded-lg hover:bg-orange-700"
            >
              Complete Profile
            </button>
          )}
          <button
            type="button"
            onClick={() => onOpenSupportChat(studentProfile?.accountType || 'student', 'Shipment & Order Help')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100"
          >
            <MessageCircle className="w-4 h-4" />
            24/7 Live Chat
          </button>
          <button
            type="button"
            onClick={() => signOut(auth)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 p-1 bg-slate-100 rounded-xl border border-slate-200 w-fit">
        {[
          { id: 'shipments', label: `India → Russia Shipments (${shipments.length})` },
          { id: 'orders', label: `Catalog Orders (${orders.length})` },
          { id: 'addresses', label: `Addresses (${addresses.length})` },
          { id: 'wishlist', label: `Wishlist (${wishlistProducts.length})` },
          { id: 'requests', label: `Requests (${requests.length})` },
          { id: 'referrals', label: 'Invite & Save' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id as typeof tab)}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
              tab === item.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Tab 0: India -> Russia Shipments & Payment Updates */}
      {tab === 'shipments' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                India → Russia Parcels &amp; Assisted Online Purchases
              </h2>
              <p className="text-xs text-slate-500">
                Track university bulk batches, submit India courier AWBs, or pay shipping fee updates
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenSendFromIndia}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-orange-600 text-white rounded-lg hover:bg-orange-700"
            >
              <Plane className="w-4 h-4" />
              New India → Russia Shipment
            </button>
          </div>

          {shipments.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
              <Plane className="w-10 h-10 text-slate-300 mx-auto" />
              <h3 className="text-base font-bold text-slate-900">No India-to-Russia shipments yet</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Parents can ship home parcels to our Mumbai, Delhi, or Kochi hubs, or students can send Amazon.in/Flipkart/Myntra links for university bulk delivery.
              </p>
              <button
                type="button"
                onClick={onOpenSendFromIndia}
                className="px-5 py-2.5 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800"
              >
                Send Parcel or Shopping Link
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {shipments.map((ship) => {
                const stageIdx = SHIPMENT_STAGES.findIndex((s) => s.key === ship.status);
                return (
                  <div key={ship.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-mono">
                          <span className="font-bold text-slate-900">{ship.trackingCode}</span>
                          <span>·</span>
                          <span>Hub: {ship.indiaHubCode}</span>
                          <span>·</span>
                          <span>{ship.serviceType.replace(/_/g, ' ')}</span>
                          <span>·</span>
                          <span className="text-emerald-700 font-semibold">
                            {ship.bulkBatchCode ? `Batch: ${ship.bulkBatchCode}` : 'Batch assigning'}
                          </span>
                        </div>
                        <div className="text-sm font-bold text-slate-900">
                          {ship.studentName} · {ship.university} ({ship.russiaCity})
                        </div>
                        <div className="text-xs text-slate-600">{ship.itemDescription}</div>
                        {ship.shoppingLinks && (
                          <div className="text-xs text-orange-700 font-mono truncate max-w-xl">
                            Links: {ship.shoppingLinks}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-3 shrink-0">
                        <div className="text-right">
                          <div className="text-xs text-slate-500">
                            {ship.actualWeightKg > 0 ? `Actual: ${ship.actualWeightKg} kg` : `Est: ${ship.estimatedWeightKg} kg`}
                          </div>
                          <div className="text-lg font-mono font-bold tabular-nums text-slate-900">
                            {ship.shippingFeeRub.toLocaleString('en-US')} ₽
                          </div>
                          <div className="text-[11px] font-semibold text-slate-600 capitalize">
                            {ship.paymentStatus.replace(/_/g, ' ')}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            onOpenSupportChat(
                              ship.submittedByRole,
                              `Shipment ${ship.trackingCode} (${ship.university})`
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          Chat
                        </button>

                        {ship.status === 'awaiting_indian_hub' && (
                          <button
                            type="button"
                            onClick={() => handleCancelShipment(ship)}
                            className="px-3 py-2 text-xs font-semibold text-red-700 bg-red-50 rounded-lg hover:bg-red-100"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </div>

                    {/* 6-Stage Tracking Stepper */}
                    {ship.status === 'cancelled' ? (
                      <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-semibold text-red-800">
                        Shipment Cancelled
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                        {SHIPMENT_STAGES.map((stage, idx) => {
                          const completed = idx <= stageIdx;
                          return (
                            <div
                              key={stage.key}
                              className={`p-2.5 rounded-lg border text-[11px] ${
                                completed
                                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900 font-semibold'
                                  : 'bg-slate-50 border-slate-200 text-slate-500'
                              }`}
                            >
                              <div className="flex items-start gap-1.5">
                                <CheckCircle2
                                  className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                                    completed ? 'text-emerald-700' : 'text-slate-300'
                                  }`}
                                />
                                <span>{lang === 'ru' ? stage.ru : stage.en}</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Update India Courier AWB while awaiting arrival */}
                    {ship.status === 'awaiting_indian_hub' && ship.serviceType === 'family_parcel_dropoff' && (
                      <div className="flex flex-col sm:flex-row sm:items-center gap-2 bg-slate-50 p-3 rounded-lg border border-slate-200 text-xs">
                        <span className="font-semibold text-slate-700 shrink-0">
                          India Domestic Courier AWB:
                        </span>
                        <input
                          type="text"
                          value={awbDrafts[ship.id] ?? ship.indiaCourierTracking}
                          onChange={(e) => setAwbDrafts((prev) => ({ ...prev, [ship.id]: e.target.value }))}
                          placeholder="Enter BlueDart / Delhivery / SpeedPost AWB"
                          className="flex-1 px-3 py-1.5 bg-white border border-slate-300 rounded-md"
                        />
                        <button
                          type="button"
                          onClick={() => handleUpdateIndiaAwb(ship)}
                          className="px-3.5 py-1.5 bg-slate-900 text-white font-semibold rounded-md hover:bg-slate-800 shrink-0"
                        >
                          Save AWB
                        </button>
                      </div>
                    )}

                    {/* Shipping Quote Payment Action */}
                    {ship.paymentStatus === 'awaiting_payment' && ship.status !== 'cancelled' && (
                      <div className="bg-orange-50 border border-orange-200 rounded-xl p-4 space-y-3 text-xs">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div>
                            <div className="font-bold text-slate-900">
                              Shipping Quote Ready: {ship.shippingFeeRub.toLocaleString('en-US')} ₽
                            </div>
                            <div className="text-slate-600">
                              Confirmed at {ship.indiaHubCode} ({ship.actualWeightKg || ship.estimatedWeightKg} kg). Choose how you would like to settle shipping:
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => setGatewayNoticeId(ship.id)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 text-white font-semibold rounded-lg hover:bg-slate-800"
                            >
                              <CreditCard className="w-3.5 h-3.5" />
                              Pay Online (YooKassa / SBP / UPI)
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSelectCodShippingPayment(ship)}
                              className="px-3.5 py-2 bg-orange-600 text-white font-semibold rounded-lg hover:bg-orange-700"
                            >
                              Confirm Cash / Card at Hostel Delivery
                            </button>
                          </div>
                        </div>
                        {gatewayNoticeId === ship.id && (
                          <div className="p-3 bg-white border border-orange-200 rounded-lg flex items-start gap-2 text-slate-700">
                            <AlertCircle className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" />
                            <span>
                              {settings.paymentGatewayConfigured
                                ? 'Online gateway redirect is managed via your configured merchant webhook — please coordinate payment link in 24/7 Chat if not auto-redirected.'
                                : 'Online card/SBP gateway merchant keys are not yet configured on this server. Select "Confirm Cash / Card at Hostel Delivery" or request a payment link from our coordinator in 24/7 Chat.'}
                            </span>
                          </div>
                        )}
                      </div>
                    )}

                    {ship.adminNote && (
                      <div className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 font-medium">
                        Logistics Coordinator Update: {ship.adminNote}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Tab 1: Catalog Orders & Tracking */}
      {tab === 'orders' && (
        <div className="space-y-4">
          {orders.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
              <Truck className="w-10 h-10 text-slate-300 mx-auto" />
              <h3 className="text-base font-bold text-slate-900">No catalog orders placed yet</h3>
              <p className="text-xs text-slate-500">
                Your live order tracking and 1-click Buy Again history will appear here.
              </p>
            </div>
          ) : (
            orders.map((order) => {
              const currentStepIdx = TRACKING_STEPS.findIndex((s) => s.key === order.status);
              return (
                <div key={order.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                    <div>
                      <div className="text-xs text-slate-500 font-mono">
                        Order #{order.orderNumber} · {order.deliveryDate} ({order.deliverySlot})
                      </div>
                      <div className="text-sm font-bold text-slate-900 mt-0.5">
                        {order.deliveryAddress.accommodationName}, {order.deliveryAddress.apartmentOrRoom}, {order.city}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        Payment: {order.paymentMethod.replace(/_/g, ' ')} · Status: {order.paymentStatus.replace(/_/g, ' ')}
                        {order.isBulkOrder ? ` · Shared (${order.sharedFlatmatesCount} students)` : ''}
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <div className="text-lg font-bold font-mono tabular-nums text-slate-900">
                          {order.totalRub.toLocaleString('en-US')} ₽
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onBuyAgain(order)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-orange-600 text-white rounded-lg hover:bg-orange-700 whitespace-nowrap"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Buy Again
                      </button>
                      {order.status === 'order_received' && (
                        <button
                          type="button"
                          onClick={() => handleCancelOrder(order)}
                          className="px-3 py-2 text-xs font-semibold text-red-700 bg-red-50 rounded-lg hover:bg-red-100"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>

                  {/* 5-Stage Order Tracking Stepper */}
                  {order.status === 'cancelled' ? (
                    <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-semibold text-red-800">
                      Order Cancelled
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                      {TRACKING_STEPS.map((step, idx) => {
                        const completed = idx <= currentStepIdx;
                        return (
                          <div
                            key={step.key}
                            className={`p-2.5 rounded-lg border text-xs ${
                              completed
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-900 font-semibold'
                                : 'bg-slate-50 border-slate-200 text-slate-500'
                            }`}
                          >
                            <div className="flex items-center gap-1.5">
                              <CheckCircle2
                                className={`w-3.5 h-3.5 shrink-0 ${
                                  completed ? 'text-emerald-700' : 'text-slate-300'
                                }`}
                              />
                              <span className="truncate">{lang === 'ru' ? step.ru : step.en}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Line Items */}
                  <div className="divide-y divide-slate-100 text-xs">
                    {order.items.map((item, i) => (
                      <div key={i} className="py-2 flex items-center justify-between gap-4">
                        <span className="text-slate-700">
                          {item.name} ({item.variantLabel}) × <strong className="font-mono">{item.quantity}</strong>
                        </span>
                        <span className="font-mono tabular-nums font-semibold text-slate-900">
                          {item.lineTotalRub.toLocaleString('en-US')} ₽
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Tab 2: Saved Addresses */}
      {tab === 'addresses' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-base font-bold text-slate-900">Saved Delivery Addresses</h2>
            <button
              type="button"
              onClick={onAddAddress}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-orange-600 text-white rounded-lg hover:bg-orange-700"
            >
              <Plus className="w-4 h-4" />
              Add New Address
            </button>
          </div>

          {addresses.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
              No saved addresses yet. Add your hostel, PG, or apartment details for quick checkout.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {addresses.map((addr) => (
                <div key={addr.id} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                        <MapPin className="w-4 h-4 text-orange-600" />
                        {addr.label}
                      </span>
                      {addr.isDefault && (
                        <span className="text-xs font-semibold text-emerald-700">Default</span>
                      )}
                    </div>
                    <p className="text-xs font-medium text-slate-700">{addr.university}</p>
                    <p className="text-xs text-slate-600">
                      {addr.accommodationType}: {addr.accommodationName}, Bldg {addr.buildingNumber}, {addr.streetName}, {addr.apartmentOrRoom}
                    </p>
                    <p className="text-xs text-slate-500 font-mono">
                      {addr.city}, {addr.country} · {addr.postalCode} · {addr.contactNumber}
                    </p>
                    {addr.deliveryInstructions && (
                      <p className="text-xs text-slate-500 italic pt-1">&ldquo;{addr.deliveryInstructions}&rdquo;</p>
                    )}
                  </div>
                  <div className="flex gap-2 pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => onEditAddress(addr)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-orange-600"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteAddress(addr.id)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:text-red-700 ml-auto"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Wishlist */}
      {tab === 'wishlist' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {wishlistProducts.length === 0 ? (
            <div className="sm:col-span-2 lg:col-span-3 bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
              No saved items yet. Tap the heart icon on any spice, grocery, or utensil to save it here.
            </div>
          ) : (
            wishlistProducts.map((p) => (
              <div key={p.id} className="bg-white border border-slate-200 rounded-xl p-4 flex gap-4 items-center">
                <div className="w-20 h-20 rounded-lg overflow-hidden bg-slate-50 shrink-0 border border-slate-100">
                  <ProductImage src={p.imageUrl} alt={p.name} category={p.category} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs text-slate-500">{p.brand}</div>
                  <div className="text-sm font-bold text-slate-900 truncate">
                    {lang === 'ru' ? p.nameRu : p.name}
                  </div>
                  <div className="text-sm font-mono font-bold text-orange-700 mt-1">
                    {p.basePriceRub.toLocaleString('en-US')} ₽
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onAddProductToCart(p)}
                      className="px-3 py-1.5 text-xs font-semibold bg-slate-900 text-white rounded-md hover:bg-slate-800"
                    >
                      Add to Cart
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleWishlist(p.id)}
                      aria-label="Remove from wishlist"
                      className="p-1.5 text-orange-600 hover:bg-orange-50 rounded-md"
                    >
                      <Heart className="w-4 h-4 fill-orange-600" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Tab 4: Product Requests */}
      {tab === 'requests' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-base font-bold text-slate-900">Your Requested Products</h2>
            <button
              type="button"
              onClick={onOpenRequestModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-orange-600 text-white rounded-lg hover:bg-orange-700"
            >
              <Plus className="w-4 h-4" />
              Request Another Product
            </button>
          </div>
          {requests.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
              No product requests submitted yet.
            </div>
          ) : (
            <div className="space-y-3">
              {requests.map((req) => (
                <div key={req.id} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="text-xs text-slate-500">
                      {req.brandPreference} · {req.requiredQuantity} × {req.packetCount} packets · Budget {req.expectedBudgetRub} ₽
                    </div>
                    <h3 className="text-base font-bold text-slate-900">{req.productName}</h3>
                    <p className="text-xs text-slate-600">{req.institution} — {req.deliveryAddress}</p>
                    {req.adminNote && (
                      <p className="text-xs text-emerald-800 font-medium pt-1">
                        Team Update: {req.adminNote}
                      </p>
                    )}
                  </div>
                  <div className="text-xs font-semibold text-slate-800 bg-slate-100 px-3 py-1.5 rounded-lg capitalize shrink-0">
                    {req.status.replace(/_/g, ' ')}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 5: Referral Program */}
      {tab === 'referrals' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 max-w-2xl space-y-4">
          <h2 className="text-lg font-bold text-slate-900">Invite Hostel Friends & Earn Credits</h2>
          <p className="text-sm text-slate-600">
            Share your personal student referral code with friends in your hostel or medical university. They get{' '}
            <span className="font-semibold text-slate-900">{settings.referralDiscountRub} ₽</span> off their first order, and you earn group delivery perks.
          </p>
          <div className="flex items-center gap-3">
            <div className="px-4 py-3 bg-slate-100 border border-slate-200 rounded-lg font-mono text-base font-bold text-slate-900 tracking-wider">
              {studentProfile?.referralCode || 'DHIRESH200'}
            </div>
            <button
              type="button"
              onClick={copyReferral}
              className="inline-flex items-center gap-2 px-4 py-3 bg-orange-600 text-white text-sm font-semibold rounded-lg hover:bg-orange-700"
            >
              <Copy className="w-4 h-4" />
              {copiedCode ? 'Copied Invite!' : 'Copy Invite Link'}
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
