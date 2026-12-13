import React, { useState } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { MapPin, X } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { ACCOMMODATION_TYPES, COUNTRY_MARKETS, RUSSIAN_UNIVERSITIES } from '../data/markets';
import { AccommodationType, DeliveryAddress, StudentProfile } from '../types';

interface AddressFormModalProps {
  isOpen: boolean;
  userId: string;
  studentProfile: StudentProfile | null;
  editingAddress?: DeliveryAddress | null;
  onClose: () => void;
  onSaved: () => void;
}

export const AddressFormModal: React.FC<AddressFormModalProps> = ({
  isOpen,
  userId,
  studentProfile,
  editingAddress,
  onClose,
  onSaved,
}) => {
  const [label, setLabel] = useState(editingAddress?.label || 'Hostel Room');
  const [university, setUniversity] = useState(
    editingAddress?.university || studentProfile?.university || RUSSIAN_UNIVERSITIES[0].name
  );
  const [accommodationType, setAccommodationType] = useState<AccommodationType>(
    editingAddress?.accommodationType || studentProfile?.accommodationType || 'Hostel'
  );
  const [accommodationName, setAccommodationName] = useState(
    editingAddress?.accommodationName || studentProfile?.accommodationName || ''
  );
  const [buildingNumber, setBuildingNumber] = useState(editingAddress?.buildingNumber || '');
  const [streetName, setStreetName] = useState(editingAddress?.streetName || '');
  const [apartmentOrRoom, setApartmentOrRoom] = useState(editingAddress?.apartmentOrRoom || '');
  const [city, setCity] = useState(editingAddress?.city || studentProfile?.city || 'Moscow');
  const [postalCode, setPostalCode] = useState(editingAddress?.postalCode || '');
  const [contactNumber, setContactNumber] = useState(
    editingAddress?.contactNumber || studentProfile?.mobile || ''
  );
  const [deliveryInstructions, setDeliveryInstructions] = useState(
    editingAddress?.deliveryInstructions || ''
  );
  const [isDefault, setIsDefault] = useState(editingAddress?.isDefault ?? true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    const id = editingAddress?.id || `addr_${Date.now()}`;
    const docPath = `students/${userId}/addresses/${id}`;
    const payload: DeliveryAddress = {
      id,
      userId,
      label: label.trim().slice(0, 60),
      university: university.trim().slice(0, 160),
      accommodationType,
      accommodationName: accommodationName.trim().slice(0, 120),
      buildingNumber: buildingNumber.trim().slice(0, 40),
      streetName: streetName.trim().slice(0, 140),
      apartmentOrRoom: apartmentOrRoom.trim().slice(0, 60),
      city: city.trim().slice(0, 80),
      country: studentProfile?.country || 'Russia',
      postalCode: postalCode.trim().slice(0, 24),
      contactNumber: contactNumber.trim().slice(0, 32),
      deliveryInstructions: deliveryInstructions.trim().slice(0, 300),
      isDefault,
      createdAt: editingAddress?.createdAt || serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'students', userId, 'addresses', id), payload);
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save address.');
      handleFirestoreError(err, OperationType.WRITE, docPath);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl border border-slate-200 max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white z-10">
          <div className="flex items-center gap-2">
            <MapPin className="w-5 h-5 text-orange-600" />
            <h2 className="text-lg font-bold text-slate-900">
              {editingAddress ? 'Edit Delivery Address' : 'Add Delivery Address'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-lg border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Address Label *</label>
              <input
                type="text"
                required
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="e.g. Main Hostel / Off-Campus Flat"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Accommodation Type *</label>
              <select
                value={accommodationType}
                onChange={(e) => setAccommodationType(e.target.value as AccommodationType)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {ACCOMMODATION_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                University / Institution Name *
              </label>
              <input
                type="text"
                required
                value={university}
                onChange={(e) => setUniversity(e.target.value)}
                placeholder="Sechenov First Moscow State Medical University"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Hostel / PG / Apartment Name *
              </label>
              <input
                type="text"
                required
                value={accommodationName}
                onChange={(e) => setAccommodationName(e.target.value)}
                placeholder="e.g. Hostel Block 6 / Green Park PG"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Building Number *</label>
              <input
                type="text"
                required
                value={buildingNumber}
                onChange={(e) => setBuildingNumber(e.target.value)}
                placeholder="e.g. 14 Korpus 2"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Street Name *</label>
              <input
                type="text"
                required
                value={streetName}
                onChange={(e) => setStreetName(e.target.value)}
                placeholder="Miklukho-Maklaya Street"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Apartment / Room Number *
              </label>
              <input
                type="text"
                required
                value={apartmentOrRoom}
                onChange={(e) => setApartmentOrRoom(e.target.value)}
                placeholder="Room 412 / Apt 19"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">City *</label>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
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
              <label className="block text-xs font-semibold text-slate-700 mb-1">Postal Code *</label>
              <input
                type="text"
                required
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
                placeholder="117198"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Contact Number *</label>
              <input
                type="tel"
                required
                value={contactNumber}
                onChange={(e) => setContactNumber(e.target.value)}
                placeholder="+7 999 123 45 67"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Delivery Instructions (Security Gate, Call on WhatsApp, Leave at Reception)
              </label>
              <textarea
                rows={2}
                value={deliveryInstructions}
                onChange={(e) => setDeliveryInstructions(e.target.value)}
                placeholder="Call 10 minutes before reaching hostel gate 2."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={isDefault}
              onChange={(e) => setIsDefault(e.target.checked)}
              className="rounded border-slate-300 text-orange-600 focus:ring-orange-500"
            />
            Set as default student delivery address
          </label>

          <div className="pt-2 flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-orange-600 rounded-lg hover:bg-orange-700"
            >
              {saving ? 'Saving...' : 'Save Address'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
