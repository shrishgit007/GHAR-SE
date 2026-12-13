import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  ImagePlus,
  LayoutGrid,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Type,
} from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import {
  buildFirestoreSiteContentPayload,
  DEFAULT_SITE_CONTENT,
  normalizeSiteContent,
  sanitizeSafeUrl,
  SITE_CONTENT_PRESET_IMAGES,
} from '../data/siteContent';
import { SiteContent, SiteTestimonial } from '../types';

interface SiteContentEditorProps {
  siteContent: SiteContent;
  adminBearerToken: string | null;
  isFirebaseAdmin: boolean;
  onPublished: (next: SiteContent) => void;
  onStatusBanner: (msg: string) => void;
  onPreviewStorefront: () => void;
}

interface ImageFieldProps {
  label: string;
  value: string;
  onChange: (val: string) => void;
  adminBearerToken: string | null;
  onError: (msg: string) => void;
  onUploaded: (msg: string) => void;
}

const ImageEditorField: React.FC<ImageFieldProps> = ({
  label,
  value,
  onChange,
  adminBearerToken,
  onError,
  onUploaded,
}) => {
  const [uploading, setUploading] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      onError('Please upload a JPEG, PNG, or WebP image.');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      onError('Image must be smaller than 4 MB.');
      return;
    }
    if (!adminBearerToken) {
      onError('Admin session token missing. Please unlock /admin again.');
      return;
    }

    setUploading(true);
    try {
      const base64Data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read image file'));
        reader.readAsDataURL(file);
      });

      const res = await fetch('/api/admin/upload-image', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminBearerToken}`,
        },
        body: JSON.stringify({
          filename: file.name,
          mimeType: file.type,
          base64Data,
        }),
      });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        onError(data.error || 'Image upload failed.');
        return;
      }
      onChange(data.url);
      onUploaded(`Uploaded ${label} image.`);
    } catch {
      onError('Network error while uploading image.');
    } finally {
      setUploading(false);
    }
  };

  const previewUrl = sanitizeSafeUrl(value, DEFAULT_SITE_CONTENT.heroImageUrl);

  return (
    <div className="border border-slate-200 rounded-xl p-3.5 space-y-2.5 bg-slate-50/60">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-slate-800">{label}</span>
        <label className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold bg-white border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer">
          <ImagePlus className="w-3.5 h-3.5 text-orange-600" />
          {uploading ? 'Uploading...' : 'Upload Image'}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            disabled={uploading}
            className="hidden"
          />
        </label>
      </div>

      <div className="flex gap-3 items-center">
        <div className="w-20 h-14 rounded-lg overflow-hidden border border-slate-200 bg-white shrink-0">
          <img
            src={previewUrl}
            alt={label}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
        <div className="flex-1 space-y-1.5 min-w-0">
          <input
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="https://... or /uploads/..."
            className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white font-mono"
          />
          <div className="flex flex-wrap gap-1">
            {SITE_CONTENT_PRESET_IMAGES.map((preset) => (
              <button
                key={preset.url}
                type="button"
                onClick={() => onChange(preset.url)}
                className={`px-2 py-0.5 text-[10px] font-semibold rounded border transition-colors ${
                  value === preset.url
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export const SiteContentEditor: React.FC<SiteContentEditorProps> = ({
  siteContent,
  adminBearerToken,
  isFirebaseAdmin,
  onPublished,
  onStatusBanner,
  onPreviewStorefront,
}) => {
  const [draft, setDraft] = useState<SiteContent>(siteContent);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [savedNotice, setSavedNotice] = useState('');

  useEffect(() => {
    setDraft(siteContent);
  }, [siteContent]);

  const updateField = <K extends keyof SiteContent>(key: K, val: SiteContent[K]) => {
    setDraft((prev) => ({ ...prev, [key]: val }));
  };

  const handlePublish = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setErrorMsg('');
    setSavedNotice('');

    if (!draft.heroHeadlineEn.trim() || !draft.heroHeadlineRu.trim()) {
      setErrorMsg('Hero headline (both English and Russian) cannot be empty.');
      return;
    }

    const normalized = normalizeSiteContent(draft);
    setSaving(true);
    try {
      let savedSomewhere = false;

      if (adminBearerToken) {
        const res = await fetch('/api/site-content', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminBearerToken}`,
          },
          body: JSON.stringify({ content: normalized }),
        });
        const data = (await res.json()) as { content?: Partial<SiteContent>; error?: string };
        if (!res.ok) {
          throw new Error(data.error || 'Failed to publish site changes to server.');
        }
        savedSomewhere = true;
      }

      if (isFirebaseAdmin) {
        await setDoc(doc(db, 'site_content', 'main'), {
          ...buildFirestoreSiteContentPayload(normalized),
          updatedAt: serverTimestamp(),
        });
        savedSomewhere = true;
      }

      if (!savedSomewhere) {
        throw new Error('No active admin session found to publish edits.');
      }

      onPublished(normalized);
      const successText = isFirebaseAdmin
        ? 'Changes published globally for all visitors (Server + Firestore Cloud Sync).'
        : 'Changes published globally for all visitors.';
      setSavedNotice(successText);
      onStatusBanner(successText);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save website changes.');
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = () => {
    setDraft(DEFAULT_SITE_CONTENT);
    setSavedNotice('');
    setErrorMsg('');
  };

  const handleUpdateTestimonial = (
    idx: number,
    field: keyof SiteTestimonial,
    val: string
  ) => {
    setDraft((prev) => {
      const next = [...prev.testimonials];
      next[idx] = { ...next[idx], [field]: val };
      return { ...prev, testimonials: next };
    });
  };

  const handleAddTestimonial = () => {
    if (draft.testimonials.length >= 6) return;
    setDraft((prev) => ({
      ...prev,
      testimonials: [
        ...prev.testimonials,
        {
          name: 'New Student',
          role: 'MBBS Student · Russian University',
          quote: 'Fast delivery right to our university hostel.',
        },
      ],
    }));
  };

  const handleRemoveTestimonial = (idx: number) => {
    setDraft((prev) => ({
      ...prev,
      testimonials: prev.testimonials.filter((_, i) => i !== idx),
    }));
  };

  return (
    <form onSubmit={handlePublish} className="space-y-6">
      {/* Sticky Save Action Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Live Website Text, Images &amp; Sections Editor
          </h2>
          <p className="text-xs text-slate-500">
            Edit headlines, descriptions, photos, and toggle homepage sections. Saving updates the site immediately for all visitors.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleResetDefaults}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Defaults
          </button>
          <button
            type="button"
            onClick={onPreviewStorefront}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 border border-slate-300 bg-white hover:bg-slate-50 rounded-lg"
          >
            <Eye className="w-3.5 h-3.5" />
            View Live Site
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-orange-600 hover:bg-orange-700 disabled:opacity-60 rounded-lg"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Publishing...' : 'Save & Publish for All Visitors'}
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-800">
          {errorMsg}
        </div>
      )}

      {savedNotice && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{savedNotice}</span>
        </div>
      )}

      {/* 1. Section Visibility Toggles */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex items-center gap-2">
          <LayoutGrid className="w-4 h-4 text-orange-600" />
          <h3 className="text-sm font-bold text-slate-900">Homepage Sections &amp; Announcement Strip</h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          {[
            { key: 'announcementEnabled', label: 'Top Announcement Banner' },
            { key: 'showPathwaysSection', label: 'India → Russia Pathways' },
            { key: 'showCategoriesSection', label: 'Shop by Category Cards' },
            { key: 'showSpotlightSection', label: 'Curated Products Switcher' },
            { key: 'showRequestBannerSection', label: 'Tell Us What You Need Banner' },
            { key: 'showHowItWorksSection', label: 'How It Works (3 Steps)' },
            { key: 'showUniversitiesSection', label: 'Russian Universities Grid' },
            { key: 'showTestimonialsSection', label: 'Student Testimonials' },
          ].map((item) => {
            const k = item.key as keyof SiteContent;
            const checked = Boolean(draft[k]);
            return (
              <label
                key={item.key}
                className={`flex items-center justify-between gap-2 p-3 rounded-lg border cursor-pointer transition-colors ${
                  checked
                    ? 'bg-emerald-50/70 border-emerald-200 text-slate-900'
                    : 'bg-slate-50 border-slate-200 text-slate-500'
                }`}
              >
                <span className="font-semibold">{item.label}</span>
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={(e) => updateField(k, e.target.checked as never)}
                  className="accent-emerald-700 w-4 h-4"
                />
              </label>
            );
          })}
        </div>

        {draft.announcementEnabled && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-100 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Announcement Text (EN)</label>
              <input
                type="text"
                maxLength={200}
                value={draft.announcementTextEn}
                onChange={(e) => updateField('announcementTextEn', e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Announcement Text (RU)</label>
              <input
                type="text"
                maxLength={200}
                value={draft.announcementTextRu}
                onChange={(e) => updateField('announcementTextRu', e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
          </div>
        )}
      </div>

      {/* 2. Hero Banner Text & Image */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Type className="w-4 h-4 text-orange-600" />
          <h3 className="text-sm font-bold text-slate-900">Hero Banner Text &amp; Featured Photo</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Top Eyebrow Tag (EN)</label>
            <input
              type="text"
              maxLength={160}
              value={draft.heroRegionTagEn}
              onChange={(e) => updateField('heroRegionTagEn', e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Top Eyebrow Tag (RU)</label>
            <input
              type="text"
              maxLength={160}
              value={draft.heroRegionTagRu}
              onChange={(e) => updateField('heroRegionTagRu', e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Hero Headline (EN) *</label>
            <input
              type="text"
              required
              maxLength={200}
              value={draft.heroHeadlineEn}
              onChange={(e) => updateField('heroHeadlineEn', e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg font-semibold"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Hero Headline (RU) *</label>
            <input
              type="text"
              required
              maxLength={200}
              value={draft.heroHeadlineRu}
              onChange={(e) => updateField('heroHeadlineRu', e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg font-semibold"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Hero Subtitle (EN)</label>
            <textarea
              rows={3}
              maxLength={500}
              value={draft.heroSubtitleEn}
              onChange={(e) => updateField('heroSubtitleEn', e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Hero Subtitle (RU)</label>
            <textarea
              rows={3}
              maxLength={500}
              value={draft.heroSubtitleRu}
              onChange={(e) => updateField('heroSubtitleRu', e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Primary CTA Button (EN)</label>
            <input
              type="text"
              maxLength={80}
              value={draft.heroPrimaryCtaEn}
              onChange={(e) => updateField('heroPrimaryCtaEn', e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Primary CTA Button (RU)</label>
            <input
              type="text"
              maxLength={80}
              value={draft.heroPrimaryCtaRu}
              onChange={(e) => updateField('heroPrimaryCtaRu', e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Secondary CTA Button (EN)</label>
            <input
              type="text"
              maxLength={80}
              value={draft.heroSecondaryCtaEn}
              onChange={(e) => updateField('heroSecondaryCtaEn', e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Secondary CTA Button (RU)</label>
            <input
              type="text"
              maxLength={80}
              value={draft.heroSecondaryCtaRu}
              onChange={(e) => updateField('heroSecondaryCtaRu', e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
        </div>

        <ImageEditorField
          label="Hero Banner Image"
          value={draft.heroImageUrl}
          onChange={(val) => updateField('heroImageUrl', val)}
          adminBearerToken={adminBearerToken}
          onError={setErrorMsg}
          onUploaded={setSavedNotice}
        />
      </div>

      {/* 3. Section Headings & Category Card Images */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <h3 className="text-sm font-bold text-slate-900">Pathways, Category Headings &amp; Card Images</h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Pathways Heading (EN)</label>
            <input
              type="text"
              maxLength={140}
              value={draft.pathwaysTitleEn}
              onChange={(e) => updateField('pathwaysTitleEn', e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Pathways Heading (RU)</label>
            <input
              type="text"
              maxLength={140}
              value={draft.pathwaysTitleRu}
              onChange={(e) => updateField('pathwaysTitleRu', e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Pathways Subtitle (EN)</label>
            <input
              type="text"
              maxLength={280}
              value={draft.pathwaysSubtitleEn}
              onChange={(e) => updateField('pathwaysSubtitleEn', e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Pathways Subtitle (RU)</label>
            <input
              type="text"
              maxLength={280}
              value={draft.pathwaysSubtitleRu}
              onChange={(e) => updateField('pathwaysSubtitleRu', e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Categories Heading (EN)</label>
            <input
              type="text"
              maxLength={140}
              value={draft.categoriesTitleEn}
              onChange={(e) => updateField('categoriesTitleEn', e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Categories Heading (RU)</label>
            <input
              type="text"
              maxLength={140}
              value={draft.categoriesTitleRu}
              onChange={(e) => updateField('categoriesTitleRu', e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2">
          <ImageEditorField
            label="Category: Indian Masalas & Spices"
            value={draft.catImageMasalas}
            onChange={(val) => updateField('catImageMasalas', val)}
            adminBearerToken={adminBearerToken}
            onError={setErrorMsg}
            onUploaded={setSavedNotice}
          />
          <ImageEditorField
            label="Category: Indian Groceries"
            value={draft.catImageGroceries}
            onChange={(val) => updateField('catImageGroceries', val)}
            adminBearerToken={adminBearerToken}
            onError={setErrorMsg}
            onUploaded={setSavedNotice}
          />
          <ImageEditorField
            label="Category: Personal Care"
            value={draft.catImagePersonalCare}
            onChange={(val) => updateField('catImagePersonalCare', val)}
            adminBearerToken={adminBearerToken}
            onError={setErrorMsg}
            onUploaded={setSavedNotice}
          />
          <ImageEditorField
            label="Category: Medicines & OTC Health"
            value={draft.catImageMedicines}
            onChange={(val) => updateField('catImageMedicines', val)}
            adminBearerToken={adminBearerToken}
            onError={setErrorMsg}
            onUploaded={setSavedNotice}
          />
          <ImageEditorField
            label="Category: Kitchen Utensils"
            value={draft.catImageUtensils}
            onChange={(val) => updateField('catImageUtensils', val)}
            adminBearerToken={adminBearerToken}
            onError={setErrorMsg}
            onUploaded={setSavedNotice}
          />
          <ImageEditorField
            label="Category: Household Essentials"
            value={draft.catImageHousehold}
            onChange={(val) => updateField('catImageHousehold', val)}
            adminBearerToken={adminBearerToken}
            onError={setErrorMsg}
            onUploaded={setSavedNotice}
          />
        </div>
      </div>

      {/* 4. Request Banner, How It Works & Testimonials */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <h3 className="text-sm font-bold text-slate-900">Request Banner &amp; How It Works Copy</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Request Banner Title (EN)</label>
            <input
              type="text"
              maxLength={160}
              value={draft.requestBannerTitleEn}
              onChange={(e) => updateField('requestBannerTitleEn', e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Request Banner Title (RU)</label>
            <input
              type="text"
              maxLength={160}
              value={draft.requestBannerTitleRu}
              onChange={(e) => updateField('requestBannerTitleRu', e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Request Banner Subtitle (EN)</label>
            <textarea
              rows={2}
              maxLength={400}
              value={draft.requestBannerSubtitleEn}
              onChange={(e) => updateField('requestBannerSubtitleEn', e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Request Banner Subtitle (RU)</label>
            <textarea
              rows={2}
              maxLength={400}
              value={draft.requestBannerSubtitleRu}
              onChange={(e) => updateField('requestBannerSubtitleRu', e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">How It Works Heading (EN)</label>
            <input
              type="text"
              maxLength={140}
              value={draft.howItWorksTitleEn}
              onChange={(e) => updateField('howItWorksTitleEn', e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">How It Works Heading (RU)</label>
            <input
              type="text"
              maxLength={140}
              value={draft.howItWorksTitleRu}
              onChange={(e) => updateField('howItWorksTitleRu', e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 text-xs">
          {[
            { num: '01', titleKey: 'step1Title' as const, bodyKey: 'step1Body' as const },
            { num: '02', titleKey: 'step2Title' as const, bodyKey: 'step2Body' as const },
            { num: '03', titleKey: 'step3Title' as const, bodyKey: 'step3Body' as const },
          ].map((step) => (
            <div key={step.num} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
              <div className="font-mono font-bold text-orange-700">Step {step.num}</div>
              <input
                type="text"
                maxLength={120}
                value={draft[step.titleKey]}
                onChange={(e) => updateField(step.titleKey, e.target.value)}
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white font-semibold"
              />
              <textarea
                rows={3}
                maxLength={320}
                value={draft[step.bodyKey]}
                onChange={(e) => updateField(step.bodyKey, e.target.value)}
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
              />
            </div>
          ))}
        </div>
      </div>

      {/* 5. Testimonials Editor */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900">
            Student Testimonials ({draft.testimonials.length}/6)
          </h3>
          {draft.testimonials.length < 6 && (
            <button
              type="button"
              onClick={handleAddTestimonial}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Testimonial
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          {draft.testimonials.map((item, idx) => (
            <div key={idx} className="p-3.5 border border-slate-200 rounded-xl bg-slate-50/70 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-600">Card #{idx + 1}</span>
                <button
                  type="button"
                  onClick={() => handleRemoveTestimonial(idx)}
                  aria-label="Remove testimonial"
                  className="text-slate-400 hover:text-red-600 p-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <input
                type="text"
                maxLength={80}
                value={item.name}
                onChange={(e) => handleUpdateTestimonial(idx, 'name', e.target.value)}
                placeholder="Student Name"
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white font-semibold"
              />
              <input
                type="text"
                maxLength={140}
                value={item.role}
                onChange={(e) => handleUpdateTestimonial(idx, 'role', e.target.value)}
                placeholder="University & Year"
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
              />
              <textarea
                rows={3}
                maxLength={420}
                value={item.quote}
                onChange={(e) => handleUpdateTestimonial(idx, 'quote', e.target.value)}
                placeholder="Student quote..."
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
              />
            </div>
          ))}
        </div>
      </div>

      {/* 6. About Us & Footer */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <h3 className="text-sm font-bold text-slate-900">About Us &amp; Footer Description</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">About Page Title (EN)</label>
            <input
              type="text"
              maxLength={160}
              value={draft.aboutTitleEn}
              onChange={(e) => updateField('aboutTitleEn', e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">About Page Title (RU)</label>
            <input
              type="text"
              maxLength={160}
              value={draft.aboutTitleRu}
              onChange={(e) => updateField('aboutTitleRu', e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">About Page Description (EN)</label>
            <textarea
              rows={3}
              maxLength={1000}
              value={draft.aboutBodyEn}
              onChange={(e) => updateField('aboutBodyEn', e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">About Page Description (RU)</label>
            <textarea
              rows={3}
              maxLength={1000}
              value={draft.aboutBodyRu}
              onChange={(e) => updateField('aboutBodyRu', e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block font-semibold text-slate-700 mb-1">Footer Brand Summary</label>
            <input
              type="text"
              maxLength={400}
              value={draft.footerDescription}
              onChange={(e) => updateField('footerDescription', e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
        </div>
      </div>
    </form>
  );
};
