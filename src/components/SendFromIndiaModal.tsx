import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Link2,
  MapPin,
  PackageCheck,
  Plane,
  ShieldCheck,
  Shirt,
  Sparkles,
  Stethoscope,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  BULK_RATE_PER_KG_RUB,
  COUNTRY_MARKETS,
  INDIA_COLLECTION_HUBS,
  RUSSIAN_UNIVERSITIES,
} from '../data/markets';
import {
  IndiaRussiaShipment,
  Language,
  PublicTrackingCard,
  ShipmentItemCategory,
  ShipmentServiceType,
  StudentProfile,
} from '../types';

interface SendFromIndiaFlowProps {
  lang: Language;
  currentUser: User | null;
  studentProfile: StudentProfile | null;
  defaultAddressText?: string;
  initialServiceType?: ShipmentServiceType;
  initialCategory?: ShipmentItemCategory;
  onRequireAuth: () => void;
  onShipmentCreated: (shipment: IndiaRussiaShipment) => void;
  onOpenChat: (role: 'student' | 'parent', topic: string) => void;
}

function generateTrackingCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `GS-IND-${suffix}`;
}

export const SendFromIndiaFlow: React.FC<SendFromIndiaFlowProps> = ({
  lang,
  currentUser,
  studentProfile,
  defaultAddressText,
  initialServiceType = 'family_parcel_dropoff',
  initialCategory = 'mixed_care_package',
  onRequireAuth,
  onShipmentCreated,
  onOpenChat,
}) => {
  const isVerified = Boolean(currentUser && (currentUser.emailVerified || currentUser.phoneNumber));
  const [submittedByRole, setSubmittedByRole] = useState<'student' | 'parent'>(
    studentProfile?.accountType || 'parent'
  );
  const [serviceType, setServiceType] = useState<ShipmentServiceType>(initialServiceType);
  const [itemCategory, setItemCategory] = useState<ShipmentItemCategory>(initialCategory);

  const [selectedHubCode, setSelectedHubCode] = useState(INDIA_COLLECTION_HUBS[0].code);
  const [copiedHub, setCopiedHub] = useState('');

  // Sender / India side
  const [senderName, setSenderName] = useState(studentProfile?.fullName || '');
  const [senderPhonePrefix, setSenderPhonePrefix] = useState('+91');
  const [senderPhoneLocal, setSenderPhoneLocal] = useState('');
  const [senderIndiaCity, setSenderIndiaCity] = useState('');
  const [indiaCourierTracking, setIndiaCourierTracking] = useState('');

  // Recipient / Student in Russia side
  const [studentName, setStudentName] = useState(studentProfile?.fullName || '');
  const [studentPhonePrefix, setStudentPhonePrefix] = useState('+7');
  const [studentPhoneLocal, setStudentPhoneLocal] = useState('');
  const [university, setUniversity] = useState(studentProfile?.university || RUSSIAN_UNIVERSITIES[0].name);
  const [customUniversity, setCustomUniversity] = useState('');
  const [russiaCity, setRussiaCity] = useState(studentProfile?.city || 'Moscow');
  const [hostelAddress, setHostelAddress] = useState(defaultAddressText || studentProfile?.accommodationName || '');

  // Items / Links / Weight
  const [itemDescription, setItemDescription] = useState('');
  const [shoppingLinks, setShoppingLinks] = useState('');
  const [estimatedWeightKg, setEstimatedWeightKg] = useState(3);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [createdShipment, setCreatedShipment] = useState<IndiaRussiaShipment | null>(null);

  useEffect(() => {
    setServiceType(initialServiceType);
  }, [initialServiceType]);

  useEffect(() => {
    setItemCategory(initialCategory);
  }, [initialCategory]);

  useEffect(() => {
    if (studentProfile) {
      if (!senderName) setSenderName(studentProfile.fullName);
      if (!studentName) setStudentName(studentProfile.fullName);
      if (studentProfile.university) setUniversity(studentProfile.university);
      if (studentProfile.city) setRussiaCity(studentProfile.city);
      if (!hostelAddress && (defaultAddressText || studentProfile.accommodationName)) {
        setHostelAddress(defaultAddressText || studentProfile.accommodationName);
      }
      if (studentProfile.accountType) {
        setSubmittedByRole(studentProfile.accountType);
      }
    }
  }, [studentProfile, defaultAddressText]);

  const selectedHub = INDIA_COLLECTION_HUBS.find((h) => h.code === selectedHubCode) || INDIA_COLLECTION_HUBS[0];
  const estimatedShippingRub = Math.max(0, Math.round((Number(estimatedWeightKg) || 1) * BULK_RATE_PER_KG_RUB));

  const copyHubAddress = (hub: typeof selectedHub) => {
    const text = `${hub.name} (${hub.code})\n${hub.address}, PIN: ${hub.pinCode}\nTel: ${hub.phone}`;
    navigator.clipboard?.writeText(text);
    setCopiedHub(hub.code);
    setTimeout(() => setCopiedHub(''), 1800);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!currentUser || !isVerified) {
      onRequireAuth();
      return;
    }

    const chosenUni = university === '__OTHER__' ? customUniversity.trim() : university;
    if (!senderName.trim() || senderName.trim().length < 2) {
      setErrorMsg(lang === 'ru' ? 'Укажите имя отправителя.' : 'Please enter the sender / contact full name.');
      return;
    }
    if (!senderPhoneLocal.trim()) {
      setErrorMsg(lang === 'ru' ? 'Укажите телефон в Индии.' : 'Please enter a valid Indian or contact phone number.');
      return;
    }
    if (!studentName.trim() || !studentPhoneLocal.trim() || !chosenUni || hostelAddress.trim().length < 4) {
      setErrorMsg(
        lang === 'ru'
          ? 'Заполните имя студента, телефон в РФ, вуз и адрес общежития.'
          : 'Please complete the student name, Russian phone number, university, and hostel/apartment address.'
      );
      return;
    }
    if (itemDescription.trim().length < 3) {
      setErrorMsg(lang === 'ru' ? 'Опишите содержимое посылки или заказа.' : 'Please describe the items or clothes needed.');
      return;
    }
    if (serviceType !== 'family_parcel_dropoff' && !shoppingLinks.trim() && itemDescription.trim().length < 8) {
      setErrorMsg('Please paste the Indian product link(s) or detailed brand/size specifications.');
      return;
    }

    setSubmitting(true);
    const shipmentId = `ship_${Date.now()}`;
    const trackingCode = generateTrackingCode();
    const safeWeight = Math.min(200, Math.max(0.5, Number(estimatedWeightKg) || 1));

    const shipmentPayload: IndiaRussiaShipment = {
      id: shipmentId,
      trackingCode,
      userId: currentUser.uid,
      submittedByRole,
      serviceType,
      itemCategory,
      senderName: senderName.trim().slice(0, 120),
      senderPhone: `${senderPhonePrefix} ${senderPhoneLocal.trim()}`.slice(0, 32),
      senderIndiaCity: (senderIndiaCity.trim() || 'India').slice(0, 80),
      indiaCourierTracking: indiaCourierTracking.trim().slice(0, 120),
      indiaHubCode: selectedHub.code,
      studentName: studentName.trim().slice(0, 120),
      studentPhone: `${studentPhonePrefix} ${studentPhoneLocal.trim()}`.slice(0, 32),
      university: chosenUni.slice(0, 160),
      russiaCity: russiaCity.slice(0, 80),
      hostelAddress: hostelAddress.trim().slice(0, 400),
      itemDescription: itemDescription.trim().slice(0, 600),
      shoppingLinks: shoppingLinks.trim().slice(0, 600),
      estimatedWeightKg: safeWeight,
      actualWeightKg: 0,
      shippingFeeRub: Math.round(safeWeight * BULK_RATE_PER_KG_RUB),
      bulkBatchCode: '',
      paymentStatus: 'quote_pending',
      status: 'awaiting_indian_hub',
      adminNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const publicTrackingPayload: PublicTrackingCard = {
      trackingCode,
      ownerUid: currentUser.uid,
      serviceType,
      itemCategory,
      university: chosenUni.slice(0, 160),
      russiaCity: russiaCity.slice(0, 80),
      bulkBatchCode: '',
      status: 'awaiting_indian_hub',
      updatedAt: serverTimestamp(),
    };

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'shipments', shipmentId), shipmentPayload);
      batch.set(doc(db, 'public_tracking', trackingCode), publicTrackingPayload);
      await batch.commit();
      currentUser
        .getIdToken()
        .then((idToken) =>
          fetch('/api/ops/shipments', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${idToken}`,
            },
            body: JSON.stringify({
              shipment: {
                ...shipmentPayload,
                createdAtIso: new Date().toISOString(),
              },
            }),
          })
        )
        .catch(() => {
          // Non-blocking mirror sync
        });
      setCreatedShipment(shipmentPayload);
      onShipmentCreated(shipmentPayload);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `shipments/${shipmentId}`);
    } finally {
      setSubmitting(false);
    }
  };

  if (createdShipment) {
    return (
      <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-6 sm:p-8 space-y-5">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="w-7 h-7 text-emerald-700 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h3 className="text-xl font-bold text-slate-900">
              {lang === 'ru'
                ? 'Заявка на доставку из Индии создана!'
                : 'India → Russia Shipment Registered!'}
            </h3>
            <p className="text-sm text-slate-700">
              {lang === 'ru'
                ? 'Используйте этот трек-номер, чтобы отслеживать консолидацию по вузу и доставку до общежития.'
                : 'Share this tracking code with your family or student in Russia. We handle Indian hub intake, university bulk consolidation, customs, and hostel drop-off.'}
            </p>
          </div>
        </div>

        <div className="bg-white border border-emerald-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div>
            <div className="text-slate-500">Tracking Code</div>
            <div className="text-lg font-mono font-extrabold text-slate-900 mt-0.5">
              {createdShipment.trackingCode}
            </div>
          </div>
          <div>
            <div className="text-slate-500">India Consolidation Hub</div>
            <div className="text-sm font-bold text-slate-900 mt-0.5">
              {selectedHub.city} ({selectedHub.code})
            </div>
          </div>
          <div>
            <div className="text-slate-500">Estimated Bulk Rate</div>
            <div className="text-sm font-mono font-bold text-orange-700 mt-0.5">
              ~{createdShipment.shippingFeeRub.toLocaleString('en-US')} ₽ ({createdShipment.estimatedWeightKg} kg)
            </div>
          </div>
        </div>

        {createdShipment.serviceType === 'family_parcel_dropoff' && (
          <div className="bg-white border border-slate-200 rounded-xl p-4 text-xs space-y-1.5">
            <div className="font-bold text-slate-900">
              Next Step for Parents in India: Write <span className="font-mono text-orange-700">{createdShipment.trackingCode}</span> on the box and send via any local courier to:
            </div>
            <div className="text-slate-700">
              {selectedHub.name} · {selectedHub.address}, PIN {selectedHub.pinCode} · Tel: {selectedHub.phone}
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => setCreatedShipment(null)}
            className="px-4 py-2.5 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800"
          >
            {lang === 'ru' ? 'Создать ещё одну отправку' : 'Register Another Parcel / Link'}
          </button>
          <button
            type="button"
            onClick={() =>
              onOpenChat(
                createdShipment.submittedByRole,
                `Shipment ${createdShipment.trackingCode} (${createdShipment.university})`
              )
            }
            className="px-4 py-2.5 bg-white border border-slate-300 text-slate-800 text-xs font-semibold rounded-lg hover:bg-slate-50"
          >
            {lang === 'ru' ? 'Обсудить в чате 24/7' : 'Discuss in 24/7 Support Chat'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Service Mode Selector Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          {
            id: 'family_parcel_dropoff' as ShipmentServiceType,
            icon: PackageCheck,
            titleEn: 'Parent Sends Parcel to India Hub',
            titleRu: 'Родители отправляют посылку на склад в Индии',
            descEn: 'Families pack home snacks, clothes, masalas or care items and ship to our Mumbai, Delhi, or Kochi hub. Zero post office hassle.',
            descRu: 'Семья отправляет домашнюю посылку на наш склад в Мумбаи, Дели или Кочи — без очередей на почте.',
          },
          {
            id: 'assisted_purchase_link' as ShipmentServiceType,
            icon: Link2,
            titleEn: 'Student Sends Link / Custom Request',
            titleRu: 'Студент присылает ссылку / список покупок',
            descEn: 'Tell us what you need or paste Amazon.in, Flipkart, BigBasket, or local Indian shop links. We purchase it in India & deliver.',
            descRu: 'Пришлите ссылки с Amazon.in / Flipkart или список нужного — мы купим в Индии и доставим.',
          },
          {
            id: 'clothes_online_order' as ShipmentServiceType,
            icon: Shirt,
            titleEn: 'Clothes & Myntra / Ajio Orders',
            titleRu: 'Одежда из дома или по ссылкам Myntra / Ajio',
            descEn: 'Parents can drop off winter or ethnic clothes at our India hub, or students can send online clothing links to consolidate.',
            descRu: 'Родные передают одежду на наш склад в Индии или студенты заказывают с индийских сайтов.',
          },
        ].map((option) => {
          const Icon = option.icon;
          const active = serviceType === option.id;
          return (
            <button
              key={option.id}
              type="button"
              onClick={() => setServiceType(option.id)}
              className={`text-left p-4 rounded-xl border transition-all flex flex-col gap-2 ${
                active
                  ? 'bg-orange-50/70 border-orange-600 ring-1 ring-orange-600'
                  : 'bg-white border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <Icon className={`w-5 h-5 ${active ? 'text-orange-600' : 'text-slate-600'}`} />
                <span className="text-[11px] font-semibold text-slate-500">
                  {active ? (lang === 'ru' ? 'Выбрано' : 'Selected') : ''}
                </span>
              </div>
              <div className="text-sm font-bold text-slate-900">
                {lang === 'ru' ? option.titleRu : option.titleEn}
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                {lang === 'ru' ? option.descRu : option.descEn}
              </p>
            </button>
          );
        })}
      </div>

      {/* Dedicated Category Presets */}
      <div className="space-y-2">
        <div className="text-xs font-bold text-slate-700">
          {lang === 'ru' ? 'Специализированная категория груза:' : 'Dedicated Shipment Option:'}
        </div>
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'masalas' as ShipmentItemCategory, icon: Sparkles, en: 'Dedicated Masalas & Spices', ru: 'Специи и масалы' },
            { id: 'utensils' as ShipmentItemCategory, icon: UtensilsCrossed, en: 'Kitchen Utensils & Cookers', ru: 'Кухонная утварь' },
            { id: 'medicine_toiletries' as ShipmentItemCategory, icon: Stethoscope, en: 'Medicine & Toiletries (OTC)', ru: 'Аптечка и гигиена' },
            { id: 'clothes' as ShipmentItemCategory, icon: Shirt, en: 'Clothes & Apparel', ru: 'Одежда и обувь' },
            { id: 'mixed_care_package' as ShipmentItemCategory, icon: PackageCheck, en: 'Mixed Home Care Package', ru: 'Смешанная посылка' },
          ].map((cat) => {
            const Icon = cat.icon;
            const selected = itemCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setItemCategory(cat.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-semibold transition-colors ${
                  selected
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {lang === 'ru' ? cat.ru : cat.en}
              </button>
            );
          })}
        </div>
        {itemCategory === 'medicine_toiletries' && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center gap-2 text-xs text-emerald-900">
            <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-700" />
            <span>
              {lang === 'ru'
                ? 'Все медикаменты и средства гигиены проходят проверку соответствия правилам ввоза в РФ (только разрешённые безрецептурные средства).'
                : 'Russia Customs & OTC Compliance: Only legally permitted non-prescription medicines, first-aid kits, and toiletries are accepted. Prohibited narcotics/psychotropics are strictly excluded.'}
            </span>
          </div>
        )}
      </div>

      {/* Indian Consolidation Hubs */}
      <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-orange-600" />
              {lang === 'ru'
                ? 'Выберите наш склад приёма в Индии (для посылок от родителей или онлайн-заказов)'
                : 'Select Dhiresh Indian Collection Hub (Parents Ship Here or Order Online Here)'}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {lang === 'ru'
                ? 'Мы принимаем посылки в Индии, объединяем по российскому вузу и отправляем общей авиапартией.'
                : 'Zero post-office visits required for Russia delivery — families simply use a domestic courier to our nearest Indian hub.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenChat(submittedByRole, 'How India Hub & University Bulk Works')}
            className="text-xs font-semibold text-orange-700 hover:text-orange-800 underline shrink-0"
          >
            {lang === 'ru' ? 'Спросить в чате как это работает' : 'Need parents to talk to our team? Open 24/7 Chat'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {INDIA_COLLECTION_HUBS.map((hub) => {
            const active = hub.code === selectedHubCode;
            return (
              <div
                key={hub.code}
                onClick={() => setSelectedHubCode(hub.code)}
                className={`cursor-pointer p-4 rounded-xl border bg-white transition-all space-y-2 ${
                  active ? 'border-orange-600 ring-1 ring-orange-600' : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold text-orange-700">{hub.code}</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      copyHubAddress(hub);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-slate-900"
                  >
                    {copiedHub === hub.code ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-600" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        Copy
                      </>
                    )}
                  </button>
                </div>
                <div className="text-sm font-bold text-slate-900">{hub.city} Hub</div>
                <div className="text-xs text-slate-600 leading-relaxed">
                  {hub.address}, PIN {hub.pinCode}
                </div>
                <div className="text-[11px] text-emerald-700 font-medium">{hub.cutoffSchedule}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Main Submission Form */}
      <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-2xl p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h3 className="text-lg font-bold text-slate-900">
              {lang === 'ru' ? 'Детали отправления и доставки в вуз' : 'Shipment & University Consolidation Form'}
            </h3>
            <p className="text-xs text-slate-500">
              {lang === 'ru'
                ? 'Заявка сразу создаст трек-номер и привяжет груз к общей партии вашего университета.'
                : 'Creates an instant tracking code and queues your package for your Russian university’s next bulk flight.'}
            </p>
          </div>

          <div className="flex p-1 bg-slate-100 rounded-lg border border-slate-200 w-fit">
            <button
              type="button"
              onClick={() => setSubmittedByRole('parent')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                submittedByRole === 'parent' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              {lang === 'ru' ? 'Я родитель (Индия)' : 'I am a Parent (India)'}
            </button>
            <button
              type="button"
              onClick={() => setSubmittedByRole('student')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                submittedByRole === 'student' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              {lang === 'ru' ? 'Я студент (РФ)' : 'I am a Student (Russia)'}
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 flex items-start gap-2 text-xs text-red-800">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Column 1: India Side */}
          <div className="space-y-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              1. India Sender / Purchasing Details
            </h4>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {submittedByRole === 'parent' ? 'Parent / Family Member Name *' : 'Contact / Parent Name in India *'}
              </label>
              <input
                type="text"
                required
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder="e.g. Rajesh Sharma"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Sender Phone *</label>
                <div className="flex gap-1.5">
                  <select
                    value={senderPhonePrefix}
                    onChange={(e) => setSenderPhonePrefix(e.target.value)}
                    className="w-20 px-2 py-2 text-xs border border-slate-300 rounded-lg bg-slate-50"
                  >
                    <option value="+91">+91</option>
                    <option value="+7">+7</option>
                  </select>
                  <input
                    type="tel"
                    required
                    value={senderPhoneLocal}
                    onChange={(e) => setSenderPhoneLocal(e.target.value)}
                    placeholder="98201 44550"
                    className="flex-1 min-w-0 px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">City in India</label>
                <input
                  type="text"
                  value={senderIndiaCity}
                  onChange={(e) => setSenderIndiaCity(e.target.value)}
                  placeholder="Pune / Jaipur / Kochi"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            {serviceType === 'family_parcel_dropoff' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Indian Domestic Courier / Speed Post AWB (Optional — can add later)
                </label>
                <input
                  type="text"
                  value={indiaCourierTracking}
                  onChange={(e) => setIndiaCourierTracking(e.target.value)}
                  placeholder="e.g. Delhivery 149288401 / BlueDart AWB"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Detailed Item List (Masalas, Utensils, Medicines, Clothes) *
              </label>
              <textarea
                rows={3}
                required
                value={itemDescription}
                onChange={(e) => setItemDescription(e.target.value)}
                placeholder="e.g. 2kg homemade garam masala, 3L Hawkins pressure cooker, 2 winter sweaters, Crocin & bandages"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Online Shopping Links (Amazon.in, Flipkart, Myntra, Ajio — Optional)
              </label>
              <textarea
                rows={2}
                value={shoppingLinks}
                onChange={(e) => setShoppingLinks(e.target.value)}
                placeholder="https://www.amazon.in/... or https://www.myntra.com/..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono text-xs"
              />
            </div>
          </div>

          {/* Column 2: Russia Student Side */}
          <div className="space-y-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              2. Student &amp; Russian University Delivery
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Student Full Name *</label>
                <input
                  type="text"
                  required
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  placeholder="e.g. Aarav Sharma"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Student Russian Phone *</label>
                <div className="flex gap-1.5">
                  <select
                    value={studentPhonePrefix}
                    onChange={(e) => setStudentPhonePrefix(e.target.value)}
                    className="w-20 px-2 py-2 text-xs border border-slate-300 rounded-lg bg-slate-50"
                  >
                    <option value="+7">+7</option>
                    <option value="+91">+91</option>
                  </select>
                  <input
                    type="tel"
                    required
                    value={studentPhoneLocal}
                    onChange={(e) => setStudentPhoneLocal(e.target.value)}
                    placeholder="999 123 45 67"
                    className="flex-1 min-w-0 px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                University in Russia (Used for Bulk Consolidation) *
              </label>
              <select
                value={university}
                onChange={(e) => setUniversity(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {RUSSIAN_UNIVERSITIES.map((u) => (
                  <option key={u.id} value={u.name}>
                    {u.name} ({u.city})
                  </option>
                ))}
                <option value="__OTHER__">Other Russian University</option>
              </select>
              {university === '__OTHER__' && (
                <input
                  type="text"
                  required
                  value={customUniversity}
                  onChange={(e) => setCustomUniversity(e.target.value)}
                  placeholder="Enter full Russian university name"
                  className="mt-2 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">City in Russia *</label>
                <select
                  value={russiaCity}
                  onChange={(e) => setRussiaCity(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {COUNTRY_MARKETS[0].cities.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Estimated Parcel Weight (kg)
                </label>
                <input
                  type="number"
                  min={0.5}
                  max={150}
                  step={0.5}
                  value={estimatedWeightKg}
                  onChange={(e) => setEstimatedWeightKg(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Hostel / PG / Apartment Address &amp; Room Number *
              </label>
              <input
                type="text"
                required
                value={hostelAddress}
                onChange={(e) => setHostelAddress(e.target.value)}
                placeholder="Hostel Block 6, Room 412, Miklukho-Maklaya St 15"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-4">
              <div>
                <div className="text-xs font-semibold text-slate-700">Estimated University Bulk Freight</div>
                <div className="text-[11px] text-slate-500">
                  Final quote confirmed after weighing at {selectedHub.city} hub ({BULK_RATE_PER_KG_RUB} ₽/kg est.)
                </div>
              </div>
              <div className="text-lg font-mono font-extrabold tabular-nums text-orange-700">
                ~{estimatedShippingRub.toLocaleString('en-US')} ₽
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t border-slate-100">
          <div className="text-xs text-slate-500">
            {currentUser && isVerified
              ? lang === 'ru'
                ? 'Заявка сохраняется в вашем профиле с живым трекингом.'
                : 'Saved directly to your account with live 6-stage tracking.'
              : lang === 'ru'
              ? 'Войдите (Email, телефон +7/+91 или Google), чтобы создать трек-номер.'
              : 'Sign in with Email, Russian/Indian phone, or Google to generate your tracking code.'}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-orange-600 hover:bg-orange-700 text-white text-sm font-semibold rounded-lg whitespace-nowrap shrink-0"
          >
            <Plane className="w-4 h-4" />
            {submitting
              ? lang === 'ru'
                ? 'Создаём...'
                : 'Registering Shipment...'
              : !currentUser || !isVerified
              ? lang === 'ru'
                ? 'Войти и создать отправку'
                : 'Sign In & Register Shipment'
              : lang === 'ru'
              ? 'Создать отправку и получить трек-номер'
              : 'Generate Tracking Code & Submit'}
          </button>
        </div>
      </form>
    </div>
  );
};

interface SendFromIndiaModalProps extends SendFromIndiaFlowProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SendFromIndiaModal: React.FC<SendFromIndiaModalProps> = ({
  isOpen,
  onClose,
  ...flowProps
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl border border-slate-200 max-w-5xl w-full max-h-[92vh] overflow-y-auto shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white z-10">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              {flowProps.lang === 'ru'
                ? 'Доставка из Индии в общежития России'
                : 'Send Parcels or Shopping Links from India to Russia'}
            </h2>
            <p className="text-xs text-slate-500">
              Family hub drop-off · Assisted Amazon.in/Flipkart/Myntra buying · University bulk consolidation
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-lg border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6">
          <SendFromIndiaFlow {...flowProps} />
        </div>
      </div>
    </div>
  );
};
