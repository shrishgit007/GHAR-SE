import React, { useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import {
  AlertCircle,
  CheckCircle2,
  MapPin,
  PackageSearch,
  Plane,
  Search,
  X,
} from 'lucide-react';
import { db } from '../firebase';
import { SHIPMENT_STAGES } from '../data/markets';
import { Language, PublicTrackingCard } from '../types';

interface TrackParcelModalProps {
  isOpen: boolean;
  lang: Language;
  initialCode?: string;
  onClose: () => void;
  onOpenMyShipments: () => void;
  onOpenChat: (topic: string) => void;
}

export const TrackParcelModal: React.FC<TrackParcelModalProps> = ({
  isOpen,
  lang,
  initialCode = '',
  onClose,
  onOpenMyShipments,
  onOpenChat,
}) => {
  const [trackingInput, setTrackingInput] = useState(initialCode);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [result, setResult] = useState<PublicTrackingCard | null>(null);

  if (!isOpen) return null;

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = trackingInput.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (!cleaned || cleaned.length < 4) {
      setErrorMsg(
        lang === 'ru' ? 'Введите корректный трек-номер (напр. GS-IND-A1B2C3).' : 'Enter a valid tracking code (e.g. GS-IND-A1B2C3).'
      );
      return;
    }

    setLoading(true);
    setErrorMsg('');
    setResult(null);

    try {
      const snap = await getDoc(doc(db, 'public_tracking', cleaned));
      if (!snap.exists()) {
        setErrorMsg(
          lang === 'ru'
            ? `Посылка с кодом ${cleaned} не найдена. Проверьте код или обратитесь в чат 24/7.`
            : `No parcel found for tracking code "${cleaned}". Check the code or ask our 24/7 team.`
        );
      } else {
        setResult(snap.data() as PublicTrackingCard);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Lookup failed.');
    } finally {
      setLoading(false);
    }
  };

  const stageIdx = result ? SHIPMENT_STAGES.findIndex((s) => s.key === result.status) : -1;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl border border-slate-200 max-w-2xl w-full max-h-[92vh] overflow-y-auto shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <PackageSearch className="w-5 h-5 text-orange-600" />
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                {lang === 'ru' ? 'Отслеживание посылки Индия → Россия' : 'Track India → Russia Parcel'}
              </h2>
              <p className="text-xs text-slate-500">
                {lang === 'ru'
                  ? 'Введите код GS-IND-... чтобы увидеть этап доставки и общую партию вуза'
                  : 'Enter your GS-IND tracking code for live hub, university bulk batch, and hostel status'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-lg border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={trackingInput}
                onChange={(e) => setTrackingInput(e.target.value.toUpperCase())}
                placeholder="GS-IND-XXXXXX"
                className="w-full pl-10 pr-4 py-2.5 text-sm font-mono uppercase border border-slate-300 rounded-lg focus:outline-2 focus:outline-orange-600"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="px-6 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg whitespace-nowrap shrink-0"
            >
              {loading
                ? lang === 'ru'
                  ? 'Поиск...'
                  : 'Checking...'
                : lang === 'ru'
                ? 'Проверить статус'
                : 'Track Parcel'}
            </button>
          </form>

          {errorMsg && (
            <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 flex items-start gap-2 text-xs text-red-800">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {result && (
            <div className="space-y-5">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <div className="text-slate-500">Tracking Code</div>
                  <div className="font-mono font-bold text-slate-900 text-sm mt-0.5">{result.trackingCode}</div>
                </div>
                <div>
                  <div className="text-slate-500">Destination University</div>
                  <div className="font-semibold text-slate-900 mt-0.5 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-orange-600 shrink-0" />
                    <span className="truncate">{result.university} ({result.russiaCity})</span>
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">University Bulk Batch</div>
                  <div className="font-mono font-semibold text-emerald-700 mt-0.5 flex items-center gap-1">
                    <Plane className="w-3.5 h-3.5 shrink-0" />
                    <span>{result.bulkBatchCode || 'Assigning to next batch'}</span>
                  </div>
                </div>
              </div>

              {result.status === 'cancelled' ? (
                <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm font-semibold text-red-800">
                  {lang === 'ru' ? 'Отправка отменена' : 'This shipment has been cancelled.'}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {SHIPMENT_STAGES.map((stage, idx) => {
                    const completed = idx <= stageIdx;
                    const current = idx === stageIdx;
                    return (
                      <div
                        key={stage.key}
                        className={`p-3 rounded-xl border flex items-center justify-between gap-3 text-xs ${
                          current
                            ? 'bg-orange-50 border-orange-300 text-slate-900 font-bold'
                            : completed
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-900 font-semibold'
                            : 'bg-white border-slate-200 text-slate-400'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <CheckCircle2
                            className={`w-4 h-4 shrink-0 ${
                              current ? 'text-orange-600' : completed ? 'text-emerald-700' : 'text-slate-300'
                            }`}
                          />
                          <span>{lang === 'ru' ? stage.ru : stage.en}</span>
                        </div>
                        <span className="font-mono text-[11px]">0{idx + 1}</span>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenMyShipments();
                  }}
                  className="px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold rounded-lg"
                >
                  {lang === 'ru'
                    ? 'Управление и оплата доставки в Моих отправках'
                    : 'Manage & Pay Shipping Quote in My Shipments'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenChat(`Tracking inquiry for ${result.trackingCode}`);
                  }}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg"
                >
                  {lang === 'ru' ? 'Спросить в чате 24/7' : 'Ask Logistics Team in 24/7 Chat'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
