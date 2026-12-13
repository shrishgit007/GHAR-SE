import React from 'react';
import { ArrowRight, Link2, MessageCircle, PackageSearch, Plane } from 'lucide-react';
import { Language, SiteContent } from '../types';
import { UI_TEXT } from '../data/i18n';
import { DEFAULT_SITE_CONTENT, sanitizeSafeUrl } from '../data/siteContent';

interface HeroProps {
  lang: Language;
  siteContent: SiteContent;
  onSendFromIndia: () => void;
  onBuyViaLink: () => void;
  onShopNow: () => void;
  onTrackParcel: () => void;
  onOpenChat: () => void;
}

export const Hero: React.FC<HeroProps> = ({
  lang,
  siteContent,
  onSendFromIndia,
  onBuyViaLink,
  onShopNow,
  onTrackParcel,
  onOpenChat,
}) => {
  const t = UI_TEXT[lang].hero;

  const regionTag = lang === 'ru' ? siteContent.heroRegionTagRu : siteContent.heroRegionTagEn;
  const headline = lang === 'ru' ? siteContent.heroHeadlineRu : siteContent.heroHeadlineEn;
  const subtitle = lang === 'ru' ? siteContent.heroSubtitleRu : siteContent.heroSubtitleEn;
  const primaryCta = lang === 'ru' ? siteContent.heroPrimaryCtaRu : siteContent.heroPrimaryCtaEn;
  const secondaryCta =
    lang === 'ru' ? siteContent.heroSecondaryCtaRu : siteContent.heroSecondaryCtaEn;
  const heroImg = sanitizeSafeUrl(
    siteContent.heroImageUrl,
    DEFAULT_SITE_CONTENT.heroImageUrl
  );

  return (
    <>
      {/* Opening First Interface: Bold Centered Ghar Se Showcase */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-14 sm:py-20 lg:py-24 text-center flex flex-col items-center justify-center">
          <p className="text-xs sm:text-sm font-semibold tracking-wide text-orange-700 mb-4 max-w-2xl text-balance">
            {regionTag}
          </p>

          <h1 className="font-display text-6xl sm:text-7xl lg:text-8xl font-black tracking-tight text-slate-900 leading-[1.02]">
            Ghar <span className="text-orange-600">Se</span>
          </h1>

          <p className="mt-5 text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl text-balance">
            {lang === 'ru'
              ? 'Индийские товары первой необходимости и прямая доставка из Индии в студенческие общежития России.'
              : 'Authentic Indian student essentials & direct India-to-Russia hostel delivery.'}
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onShopNow}
              className="inline-flex items-center gap-2 px-6 py-3.5 text-sm font-semibold text-white bg-orange-600 hover:bg-orange-700 rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
            >
              {t.shopNow}
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onTrackParcel}
              className="inline-flex items-center gap-2 px-5 py-3.5 text-sm font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
            >
              <PackageSearch className="w-4 h-4 text-orange-600" />
              {lang === 'ru' ? 'Отследить посылку' : 'Track Parcel Code'}
            </button>
          </div>
        </div>
      </section>

      {/* Shifted Section Below: Send Anything from India Showcase */}
      <section className="bg-slate-50/60 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <h2 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold text-slate-900 tracking-tight leading-[1.12] text-balance mb-5">
                {headline}
              </h2>
              <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl mb-7">
                {subtitle}
              </p>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onSendFromIndia}
                  className="inline-flex items-center gap-2 px-5 py-3.5 text-sm font-semibold text-white bg-orange-600 hover:bg-orange-700 rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
                >
                  <Plane className="w-4 h-4" />
                  {primaryCta}
                </button>
                <button
                  type="button"
                  onClick={onBuyViaLink}
                  className="inline-flex items-center gap-2 px-5 py-3.5 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
                >
                  <Link2 className="w-4 h-4 text-orange-400" />
                  {secondaryCta}
                </button>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-5 text-xs font-semibold text-slate-600">
                <button
                  type="button"
                  onClick={onOpenChat}
                  className="inline-flex items-center gap-1.5 hover:text-emerald-700 transition-colors"
                >
                  <MessageCircle className="w-4 h-4 text-emerald-700" />
                  {lang === 'ru'
                    ? 'Чат 24/7 для студентов и родителей'
                    : 'Talk to Us 24/7 (Parents & Students)'}
                </button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-64 sm:h-80 lg:h-full min-h-[320px] rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                <img
                  src={heroImg}
                  alt="Indian spices, aged basmati rice, and stainless steel pressure cooker for students in Russia"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>

          {/* Full-width 4-column trust strip */}
          <div className="mt-10 pt-8 border-t border-slate-200 grid grid-cols-2 lg:grid-cols-4 gap-6">
            <div>
              <div className="text-sm font-bold text-slate-900">{t.statUniversities}</div>
              <div className="text-xs text-slate-500 mt-0.5">Consolidated weekly per Russian campus</div>
            </div>
            <div>
              <div className="text-sm font-bold text-slate-900">{t.statDelivery}</div>
              <div className="text-xs text-slate-500 mt-0.5">Parents drop off at Mumbai · Delhi · Kochi hubs</div>
            </div>
            <div>
              <div className="text-sm font-bold text-slate-900">{t.statAuthenticity}</div>
              <div className="text-xs text-slate-500 mt-0.5">Clothes · Masalas · Utensils · OTC Meds</div>
            </div>
            <div>
              <div className="text-sm font-bold text-slate-900">{t.statCurrency}</div>
              <div className="text-xs text-slate-500 mt-0.5">Live tracking &amp; English / Russian coordinator</div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
};
