import { SiteContent, SiteTestimonial } from '../types';
import { CATEGORY_META, UI_TEXT } from './i18n';

export const DEFAULT_SITE_CONTENT: SiteContent = {
  id: 'main',
  announcementEnabled: false,
  announcementTextEn:
    'Weekly bulk air dispatch from Mumbai, Delhi & Kochi to Russian university hostels — zero post office queues.',
  announcementTextRu:
    'Еженедельная консолидированная авиадоставка из Индии до общежитий вузов России — без очередей на почте.',
  heroRegionTagEn: UI_TEXT.en.hero.regionTag,
  heroRegionTagRu: UI_TEXT.ru.hero.regionTag,
  heroHeadlineEn: UI_TEXT.en.hero.headline,
  heroHeadlineRu: UI_TEXT.ru.hero.headline,
  heroSubtitleEn: UI_TEXT.en.hero.subtitle,
  heroSubtitleRu: UI_TEXT.ru.hero.subtitle,
  heroPrimaryCtaEn: UI_TEXT.en.hero.sendParcelCta,
  heroPrimaryCtaRu: UI_TEXT.ru.hero.sendParcelCta,
  heroSecondaryCtaEn: UI_TEXT.en.hero.buyViaLinkCta,
  heroSecondaryCtaRu: UI_TEXT.ru.hero.buyViaLinkCta,
  heroImageUrl: '/src/assets/images/hero_student_essentials_1796570125157.jpg',
  showPathwaysSection: true,
  pathwaysTitleEn: 'Dedicated India → Russia Pathways',
  pathwaysTitleRu: 'Специальные сервисы Индия → Россия',
  pathwaysSubtitleEn:
    'Parents ship to our Indian hubs, students paste online links, and we consolidate bulk deliveries per university',
  pathwaysSubtitleRu:
    'Отправляйте семейные посылки, ссылки на одежду или заказывайте специи, посуду и аптечку',
  showCategoriesSection: true,
  categoriesTitleEn: UI_TEXT.en.sections.shopByCategory,
  categoriesTitleRu: UI_TEXT.ru.sections.shopByCategory,
  catImageMasalas: CATEGORY_META.masalas.imageUrl,
  catImageGroceries: CATEGORY_META.groceries.imageUrl,
  catImagePersonalCare: CATEGORY_META.personal_care.imageUrl,
  catImageMedicines: CATEGORY_META.medicines.imageUrl,
  catImageUtensils: CATEGORY_META.utensils.imageUrl,
  catImageHousehold: CATEGORY_META.household.imageUrl,
  showSpotlightSection: true,
  showRequestBannerSection: true,
  requestBannerTitleEn: UI_TEXT.en.sections.cantFind,
  requestBannerTitleRu: UI_TEXT.ru.sections.cantFind,
  requestBannerSubtitleEn: UI_TEXT.en.sections.cantFindSub,
  requestBannerSubtitleRu: UI_TEXT.ru.sections.cantFindSub,
  showHowItWorksSection: true,
  howItWorksTitleEn: UI_TEXT.en.sections.howItWorks,
  howItWorksTitleRu: UI_TEXT.ru.sections.howItWorks,
  step1Title: 'Parents Drop Off in India or Students Send Links',
  step1Body:
    'Families ship parcels directly to our Mumbai, Delhi, or Kochi hubs—or students send Amazon.in, Flipkart & Myntra links and we buy on their behalf.',
  step2Title: 'Bulk Consolidation Per Russian University',
  step2Body:
    'We inspect OTC compliance, weigh packages transparently in RUB, and group orders from the same university (RUDN, Sechenov, KFU, Kursk, Tomsk) into weekly air batches.',
  step3Title: '6-Stage Tracking & Doorstep Hostel Drop',
  step3Body:
    'Zero post-office visits for parents or students. Track every stage with your GS-IND code, pay shipping updates easily, and chat with our 24/7 team anytime.',
  showUniversitiesSection: true,
  showTestimonialsSection: true,
  testimonials: [
    {
      name: 'Ananya Kulkarni',
      role: '4th Year MBBS Student · Sechenov University, Moscow',
      quote:
        'Before Dhiresh, I used to ration haldi and jeera from home for six months. Now my roommate and I split a 5 kg basmati and masala pack delivered straight to Hostel No. 2.',
    },
    {
      name: 'Rohan Deshmukh',
      role: '3rd Year General Medicine · Kazan Federal University',
      quote:
        'Getting an induction-ready Hawkins cooker and Everest Kitchen King in rubles without paying crazy middleman markups made hostel cooking effortless during winter exams.',
    },
    {
      name: 'Meera Nair',
      role: '5th Year Medical Student · RUDN University, Moscow',
      quote:
        'I requested MTR Rasam Powder and Ayurvedic hair oil through Tell Us What You Need — they sourced it within two weeks and notified our whole floor.',
    },
  ],
  aboutTitleEn: UI_TEXT.en.sections.aboutTitle,
  aboutTitleRu: UI_TEXT.ru.sections.aboutTitle,
  aboutBodyEn: UI_TEXT.en.sections.aboutBody,
  aboutBodyRu: UI_TEXT.ru.sections.aboutBody,
  footerDescription:
    'International Indian student essentials delivery across Russia — masalas, groceries, personal care, permitted OTC health kits & cookware.',
};

export const SITE_CONTENT_PRESET_IMAGES: { label: string; url: string }[] = [
  {
    label: 'Hero Essentials',
    url: '/src/assets/images/hero_student_essentials_1796570125157.jpg',
  },
  {
    label: 'Masalas & Spices',
    url: '/src/assets/images/category_masalas_spices_1796570126735.jpg',
  },
  {
    label: 'Indian Groceries',
    url: '/src/assets/images/category_indian_groceries_1796570126723.jpg',
  },
  {
    label: 'Kitchen Utensils',
    url: '/src/assets/images/category_kitchen_utensils_1796570126796.jpg',
  },
  {
    label: 'Personal Care',
    url: '/src/assets/images/category_personal_care_1796570126712.jpg',
  },
  {
    label: 'OTC Health & Household',
    url: '/src/assets/images/category_health_household_1796570128649.jpg',
  },
];

export function sanitizeSafeUrl(value: string, fallback = ''): string {
  const trimmed = (value || '').trim();
  if (!trimmed) return fallback;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return trimmed;
    }
    return fallback;
  } catch {
    return fallback;
  }
}

export function normalizeSiteContent(raw?: Partial<SiteContent> | null): SiteContent {
  if (!raw) return DEFAULT_SITE_CONTENT;
  const pickStr = (val: unknown, fallback: string, maxLen: number): string => {
    if (typeof val !== 'string') return fallback;
    const trimmed = val.trim();
    return trimmed ? trimmed.slice(0, maxLen) : fallback;
  };
  const pickBool = (val: unknown, fallback: boolean): boolean =>
    typeof val === 'boolean' ? val : fallback;
  const pickUrl = (val: unknown, fallback: string): string =>
    typeof val === 'string' ? sanitizeSafeUrl(val, fallback) : fallback;

  const rawTestimonials = Array.isArray(raw.testimonials)
    ? raw.testimonials
    : DEFAULT_SITE_CONTENT.testimonials;

  const testimonials: SiteTestimonial[] = rawTestimonials
    .slice(0, 6)
    .map((item) => ({
      name: typeof item?.name === 'string' ? item.name.trim().slice(0, 80) : '',
      role: typeof item?.role === 'string' ? item.role.trim().slice(0, 140) : '',
      quote: typeof item?.quote === 'string' ? item.quote.trim().slice(0, 420) : '',
    }))
    .filter((item) => item.name || item.quote);

  return {
    id: 'main',
    announcementEnabled: pickBool(raw.announcementEnabled, DEFAULT_SITE_CONTENT.announcementEnabled),
    announcementTextEn: pickStr(raw.announcementTextEn, DEFAULT_SITE_CONTENT.announcementTextEn, 200),
    announcementTextRu: pickStr(raw.announcementTextRu, DEFAULT_SITE_CONTENT.announcementTextRu, 200),
    heroRegionTagEn: pickStr(raw.heroRegionTagEn, DEFAULT_SITE_CONTENT.heroRegionTagEn, 160),
    heroRegionTagRu: pickStr(raw.heroRegionTagRu, DEFAULT_SITE_CONTENT.heroRegionTagRu, 160),
    heroHeadlineEn: pickStr(raw.heroHeadlineEn, DEFAULT_SITE_CONTENT.heroHeadlineEn, 200),
    heroHeadlineRu: pickStr(raw.heroHeadlineRu, DEFAULT_SITE_CONTENT.heroHeadlineRu, 200),
    heroSubtitleEn: pickStr(raw.heroSubtitleEn, DEFAULT_SITE_CONTENT.heroSubtitleEn, 500),
    heroSubtitleRu: pickStr(raw.heroSubtitleRu, DEFAULT_SITE_CONTENT.heroSubtitleRu, 500),
    heroPrimaryCtaEn: pickStr(raw.heroPrimaryCtaEn, DEFAULT_SITE_CONTENT.heroPrimaryCtaEn, 80),
    heroPrimaryCtaRu: pickStr(raw.heroPrimaryCtaRu, DEFAULT_SITE_CONTENT.heroPrimaryCtaRu, 80),
    heroSecondaryCtaEn: pickStr(raw.heroSecondaryCtaEn, DEFAULT_SITE_CONTENT.heroSecondaryCtaEn, 80),
    heroSecondaryCtaRu: pickStr(raw.heroSecondaryCtaRu, DEFAULT_SITE_CONTENT.heroSecondaryCtaRu, 80),
    heroImageUrl: pickUrl(raw.heroImageUrl, DEFAULT_SITE_CONTENT.heroImageUrl),
    showPathwaysSection: pickBool(raw.showPathwaysSection, DEFAULT_SITE_CONTENT.showPathwaysSection),
    pathwaysTitleEn: pickStr(raw.pathwaysTitleEn, DEFAULT_SITE_CONTENT.pathwaysTitleEn, 140),
    pathwaysTitleRu: pickStr(raw.pathwaysTitleRu, DEFAULT_SITE_CONTENT.pathwaysTitleRu, 140),
    pathwaysSubtitleEn: pickStr(raw.pathwaysSubtitleEn, DEFAULT_SITE_CONTENT.pathwaysSubtitleEn, 280),
    pathwaysSubtitleRu: pickStr(raw.pathwaysSubtitleRu, DEFAULT_SITE_CONTENT.pathwaysSubtitleRu, 280),
    showCategoriesSection: pickBool(raw.showCategoriesSection, DEFAULT_SITE_CONTENT.showCategoriesSection),
    categoriesTitleEn: pickStr(raw.categoriesTitleEn, DEFAULT_SITE_CONTENT.categoriesTitleEn, 140),
    categoriesTitleRu: pickStr(raw.categoriesTitleRu, DEFAULT_SITE_CONTENT.categoriesTitleRu, 140),
    catImageMasalas: pickUrl(raw.catImageMasalas, DEFAULT_SITE_CONTENT.catImageMasalas),
    catImageGroceries: pickUrl(raw.catImageGroceries, DEFAULT_SITE_CONTENT.catImageGroceries),
    catImagePersonalCare: pickUrl(raw.catImagePersonalCare, DEFAULT_SITE_CONTENT.catImagePersonalCare),
    catImageMedicines: pickUrl(raw.catImageMedicines, DEFAULT_SITE_CONTENT.catImageMedicines),
    catImageUtensils: pickUrl(raw.catImageUtensils, DEFAULT_SITE_CONTENT.catImageUtensils),
    catImageHousehold: pickUrl(raw.catImageHousehold, DEFAULT_SITE_CONTENT.catImageHousehold),
    showSpotlightSection: pickBool(raw.showSpotlightSection, DEFAULT_SITE_CONTENT.showSpotlightSection),
    showRequestBannerSection: pickBool(
      raw.showRequestBannerSection,
      DEFAULT_SITE_CONTENT.showRequestBannerSection
    ),
    requestBannerTitleEn: pickStr(raw.requestBannerTitleEn, DEFAULT_SITE_CONTENT.requestBannerTitleEn, 160),
    requestBannerTitleRu: pickStr(raw.requestBannerTitleRu, DEFAULT_SITE_CONTENT.requestBannerTitleRu, 160),
    requestBannerSubtitleEn: pickStr(
      raw.requestBannerSubtitleEn,
      DEFAULT_SITE_CONTENT.requestBannerSubtitleEn,
      400
    ),
    requestBannerSubtitleRu: pickStr(
      raw.requestBannerSubtitleRu,
      DEFAULT_SITE_CONTENT.requestBannerSubtitleRu,
      400
    ),
    showHowItWorksSection: pickBool(raw.showHowItWorksSection, DEFAULT_SITE_CONTENT.showHowItWorksSection),
    howItWorksTitleEn: pickStr(raw.howItWorksTitleEn, DEFAULT_SITE_CONTENT.howItWorksTitleEn, 140),
    howItWorksTitleRu: pickStr(raw.howItWorksTitleRu, DEFAULT_SITE_CONTENT.howItWorksTitleRu, 140),
    step1Title: pickStr(raw.step1Title, DEFAULT_SITE_CONTENT.step1Title, 120),
    step1Body: pickStr(raw.step1Body, DEFAULT_SITE_CONTENT.step1Body, 320),
    step2Title: pickStr(raw.step2Title, DEFAULT_SITE_CONTENT.step2Title, 120),
    step2Body: pickStr(raw.step2Body, DEFAULT_SITE_CONTENT.step2Body, 320),
    step3Title: pickStr(raw.step3Title, DEFAULT_SITE_CONTENT.step3Title, 120),
    step3Body: pickStr(raw.step3Body, DEFAULT_SITE_CONTENT.step3Body, 320),
    showUniversitiesSection: pickBool(
      raw.showUniversitiesSection,
      DEFAULT_SITE_CONTENT.showUniversitiesSection
    ),
    showTestimonialsSection: pickBool(
      raw.showTestimonialsSection,
      DEFAULT_SITE_CONTENT.showTestimonialsSection
    ),
    testimonials,
    aboutTitleEn: pickStr(raw.aboutTitleEn, DEFAULT_SITE_CONTENT.aboutTitleEn, 160),
    aboutTitleRu: pickStr(raw.aboutTitleRu, DEFAULT_SITE_CONTENT.aboutTitleRu, 160),
    aboutBodyEn: pickStr(raw.aboutBodyEn, DEFAULT_SITE_CONTENT.aboutBodyEn, 1000),
    aboutBodyRu: pickStr(raw.aboutBodyRu, DEFAULT_SITE_CONTENT.aboutBodyRu, 1000),
    footerDescription: pickStr(raw.footerDescription, DEFAULT_SITE_CONTENT.footerDescription, 400),
  };
}

export function buildFirestoreSiteContentPayload(content: SiteContent) {
  return {
    id: 'main',
    announcementEnabled: Boolean(content.announcementEnabled),
    announcementTextEn: content.announcementTextEn.slice(0, 200),
    announcementTextRu: content.announcementTextRu.slice(0, 200),
    heroRegionTagEn: content.heroRegionTagEn.slice(0, 160),
    heroRegionTagRu: content.heroRegionTagRu.slice(0, 160),
    heroHeadlineEn: (content.heroHeadlineEn.trim() || DEFAULT_SITE_CONTENT.heroHeadlineEn).slice(0, 200),
    heroHeadlineRu: (content.heroHeadlineRu.trim() || DEFAULT_SITE_CONTENT.heroHeadlineRu).slice(0, 200),
    heroSubtitleEn: content.heroSubtitleEn.slice(0, 500),
    heroSubtitleRu: content.heroSubtitleRu.slice(0, 500),
    heroPrimaryCtaEn: content.heroPrimaryCtaEn.slice(0, 80),
    heroPrimaryCtaRu: content.heroPrimaryCtaRu.slice(0, 80),
    heroSecondaryCtaEn: content.heroSecondaryCtaEn.slice(0, 80),
    heroSecondaryCtaRu: content.heroSecondaryCtaRu.slice(0, 80),
    heroImageUrl: sanitizeSafeUrl(content.heroImageUrl, DEFAULT_SITE_CONTENT.heroImageUrl).slice(0, 500),
    showPathwaysSection: Boolean(content.showPathwaysSection),
    pathwaysTitleEn: content.pathwaysTitleEn.slice(0, 140),
    pathwaysTitleRu: content.pathwaysTitleRu.slice(0, 140),
    pathwaysSubtitleEn: content.pathwaysSubtitleEn.slice(0, 280),
    pathwaysSubtitleRu: content.pathwaysSubtitleRu.slice(0, 280),
    showCategoriesSection: Boolean(content.showCategoriesSection),
    categoriesTitleEn: content.categoriesTitleEn.slice(0, 140),
    categoriesTitleRu: content.categoriesTitleRu.slice(0, 140),
    catImageMasalas: sanitizeSafeUrl(content.catImageMasalas, DEFAULT_SITE_CONTENT.catImageMasalas).slice(0, 500),
    catImageGroceries: sanitizeSafeUrl(content.catImageGroceries, DEFAULT_SITE_CONTENT.catImageGroceries).slice(
      0,
      500
    ),
    catImagePersonalCare: sanitizeSafeUrl(
      content.catImagePersonalCare,
      DEFAULT_SITE_CONTENT.catImagePersonalCare
    ).slice(0, 500),
    catImageMedicines: sanitizeSafeUrl(content.catImageMedicines, DEFAULT_SITE_CONTENT.catImageMedicines).slice(
      0,
      500
    ),
    catImageUtensils: sanitizeSafeUrl(content.catImageUtensils, DEFAULT_SITE_CONTENT.catImageUtensils).slice(
      0,
      500
    ),
    catImageHousehold: sanitizeSafeUrl(content.catImageHousehold, DEFAULT_SITE_CONTENT.catImageHousehold).slice(
      0,
      500
    ),
    showSpotlightSection: Boolean(content.showSpotlightSection),
    showRequestBannerSection: Boolean(content.showRequestBannerSection),
    requestBannerTitleEn: content.requestBannerTitleEn.slice(0, 160),
    requestBannerTitleRu: content.requestBannerTitleRu.slice(0, 160),
    requestBannerSubtitleEn: content.requestBannerSubtitleEn.slice(0, 400),
    requestBannerSubtitleRu: content.requestBannerSubtitleRu.slice(0, 400),
    showHowItWorksSection: Boolean(content.showHowItWorksSection),
    howItWorksTitleEn: content.howItWorksTitleEn.slice(0, 140),
    howItWorksTitleRu: content.howItWorksTitleRu.slice(0, 140),
    step1Title: content.step1Title.slice(0, 120),
    step1Body: content.step1Body.slice(0, 320),
    step2Title: content.step2Title.slice(0, 120),
    step2Body: content.step2Body.slice(0, 320),
    step3Title: content.step3Title.slice(0, 120),
    step3Body: content.step3Body.slice(0, 320),
    showUniversitiesSection: Boolean(content.showUniversitiesSection),
    showTestimonialsSection: Boolean(content.showTestimonialsSection),
    testimonials: content.testimonials.slice(0, 6).map((item) => ({
      name: item.name.slice(0, 80),
      role: item.role.slice(0, 140),
      quote: item.quote.slice(0, 420),
    })),
    aboutTitleEn: content.aboutTitleEn.slice(0, 160),
    aboutTitleRu: content.aboutTitleRu.slice(0, 160),
    aboutBodyEn: content.aboutBodyEn.slice(0, 1000),
    aboutBodyRu: content.aboutBodyRu.slice(0, 1000),
    footerDescription: content.footerDescription.slice(0, 400),
  };
}
