import React, { useState } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { CheckCircle2, ImagePlus, Send, X } from 'lucide-react';
import { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType, storage } from '../firebase';
import { Language, ProductRequest, StudentProfile } from '../types';

interface RequestProductModalProps {
  isOpen: boolean;
  lang: Language;
  currentUser: User | null;
  studentProfile: StudentProfile | null;
  defaultAddressText: string;
  onClose: () => void;
  onRequireAuth: () => void;
  onSubmitted: () => void;
}

export const RequestProductModal: React.FC<RequestProductModalProps> = ({
  isOpen,
  lang,
  currentUser,
  studentProfile,
  defaultAddressText,
  onClose,
  onRequireAuth,
  onSubmitted,
}) => {
  const [productName, setProductName] = useState('');
  const [brandPreference, setBrandPreference] = useState('');
  const [requiredQuantity, setRequiredQuantity] = useState('500 g');
  const [packetCount, setPacketCount] = useState(2);
  const [expectedBudgetRub, setExpectedBudgetRub] = useState(500);
  const [institution, setInstitution] = useState(studentProfile?.university || '');
  const [deliveryAddress, setDeliveryAddress] = useState(defaultAddressText);
  const [additionalInstructions, setAdditionalInstructions] = useState('');
  const [referenceImageUrl, setReferenceImageUrl] = useState('');
  const [notifyWhenAvailable, setNotifyWhenAvailable] = useState(true);

  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadNotice, setUploadNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !currentUser) return;
    setUploadingPhoto(true);
    setUploadNotice('');
    try {
      const storageRef = ref(storage, `product_requests/${currentUser.uid}/${Date.now()}_${file.name}`);
      await uploadBytes(storageRef, file);
      const url = await getDownloadURL(storageRef);
      setReferenceImageUrl(url);
      setUploadNotice('Photo uploaded to Firebase Storage.');
    } catch {
      setUploadNotice(
        'Could not upload directly to Storage (ensure Firebase Storage rules allow authenticated writes), or paste an image URL below.'
      );
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || (!currentUser.emailVerified && !currentUser.phoneNumber)) {
      onRequireAuth();
      return;
    }
    setError('');
    setSubmitting(true);
    const id = `req_${Date.now()}`;
    const payload: ProductRequest = {
      id,
      userId: currentUser.uid,
      studentName: (studentProfile?.fullName || currentUser.displayName || 'Student').slice(0, 120),
      studentEmail: (currentUser.email || '').slice(0, 160),
      productName: productName.trim().slice(0, 160),
      brandPreference: (brandPreference.trim() || 'Any trusted Indian brand').slice(0, 100),
      requiredQuantity: requiredQuantity.trim().slice(0, 60),
      packetCount: Math.max(1, Math.min(500, Number(packetCount) || 1)),
      expectedBudgetRub: Math.max(0, Number(expectedBudgetRub) || 0),
      institution: (institution.trim() || studentProfile?.university || 'Russian University').slice(0, 160),
      deliveryAddress: deliveryAddress.trim().slice(0, 400),
      additionalInstructions: additionalInstructions.trim().slice(0, 500),
      referenceImageUrl: referenceImageUrl.trim().slice(0, 500),
      notifyWhenAvailable,
      status: 'requested',
      adminNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'product_requests', id), payload);
      currentUser
        .getIdToken()
        .then((idToken) =>
          fetch('/api/ops/requests', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${idToken}`,
            },
            body: JSON.stringify({
              request: {
                ...payload,
                createdAtIso: new Date().toISOString(),
              },
            }),
          })
        )
        .catch(() => {
          // Non-blocking mirror sync
        });
      setSubmitted(true);
      onSubmitted();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit product request.');
      handleFirestoreError(err, OperationType.CREATE, `product_requests/${id}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl border border-slate-200 max-w-2xl w-full max-h-[92vh] overflow-y-auto shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white z-10">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              {lang === 'ru' ? 'Расскажите, что вам нужно' : 'Tell Us What You Need'}
            </h2>
            <p className="text-xs text-slate-500">
              {lang === 'ru'
                ? 'Запрос на поиск и поставку индийских товаров'
                : 'Request unlisted Indian groceries, spices, snacks, or kitchen items'}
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
          {!currentUser || (!currentUser.emailVerified && !currentUser.phoneNumber) ? (
            <div className="text-center py-8 space-y-4">
              <p className="text-sm text-slate-600">
                Please sign in with a verified student account so our team can link your request to your campus and notify you when the item arrives.
              </p>
              <button
                type="button"
                onClick={onRequireAuth}
                className="px-5 py-2.5 bg-orange-600 text-white text-sm font-semibold rounded-lg hover:bg-orange-700"
              >
                Sign In / Register to Request
              </button>
            </div>
          ) : submitted ? (
            <div className="text-center py-8 space-y-4">
              <CheckCircle2 className="w-12 h-12 text-emerald-700 mx-auto" />
              <h3 className="text-xl font-bold text-slate-900">Request Submitted</h3>
              <p className="text-sm text-slate-600 max-w-md mx-auto">
                Our sourcing team received your request for <span className="font-semibold">{productName}</span>. You can track its progress anytime under My Orders → Product Requests.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSubmitted(false);
                  setProductName('');
                  onClose();
                }}
                className="px-5 py-2.5 bg-slate-900 text-white text-sm font-semibold rounded-lg hover:bg-slate-800"
              >
                Done
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Product Name *</label>
                  <input
                    type="text"
                    required
                    value={productName}
                    onChange={(e) => setProductName(e.target.value)}
                    placeholder="e.g. Gongura Pickle / Rasam Powder"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Brand Preference</label>
                  <input
                    type="text"
                    value={brandPreference}
                    onChange={(e) => setBrandPreference(e.target.value)}
                    placeholder="e.g. Priya / MTR / Any"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Required Quantity (g or kg) *
                  </label>
                  <input
                    type="text"
                    required
                    value={requiredQuantity}
                    onChange={(e) => setRequiredQuantity(e.target.value)}
                    placeholder="e.g. 500 grams / 2 kg"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Number of Packets *</label>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    required
                    value={packetCount}
                    onChange={(e) => setPacketCount(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Expected Budget (RUB) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={expectedBudgetRub}
                    onChange={(e) => setExpectedBudgetRub(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Institution *</label>
                  <input
                    type="text"
                    required
                    value={institution}
                    onChange={(e) => setInstitution(e.target.value)}
                    placeholder="Your university name"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Delivery Address *</label>
                  <input
                    type="text"
                    required
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder="Hostel / PG / Apartment, Room #, City"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Reference Photo (Upload or URL)
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <label className="inline-flex items-center justify-center gap-2 px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 cursor-pointer shrink-0">
                      <ImagePlus className="w-4 h-4 text-orange-600" />
                      {uploadingPhoto ? 'Uploading...' : 'Upload Photo'}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handlePhotoUpload}
                        className="hidden"
                      />
                    </label>
                    <input
                      type="url"
                      value={referenceImageUrl}
                      onChange={(e) => setReferenceImageUrl(e.target.value)}
                      placeholder="https://... (optional reference photo link)"
                      className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  {uploadNotice && <p className="text-xs text-slate-500 mt-1">{uploadNotice}</p>}
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Additional Instructions
                  </label>
                  <textarea
                    rows={2}
                    value={additionalInstructions}
                    onChange={(e) => setAdditionalInstructions(e.target.value)}
                    placeholder="Vegetarian only, glass jar preferred, sharing with 3 hostel roommates..."
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifyWhenAvailable}
                  onChange={(e) => setNotifyWhenAvailable(e.target.checked)}
                  className="rounded border-slate-300 text-orange-600"
                />
                Notify me as soon as this product becomes available in stock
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
                  disabled={submitting}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-orange-600 rounded-lg hover:bg-orange-700"
                >
                  <Send className="w-4 h-4" />
                  {submitting ? 'Submitting...' : 'Submit Product Request'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
