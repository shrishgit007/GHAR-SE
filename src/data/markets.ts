export interface CountryMarket {
  code: string;
  name: string;
  nameRu: string;
  currencyCode: string;
  currencySymbol: string;
  active: boolean;
  launchStatus: 'active' | 'expanding_next';
  phonePrefix: string;
  cities: string[];
}

export const COUNTRY_MARKETS: CountryMarket[] = [
  {
    code: 'RU',
    name: 'Russia',
    nameRu: 'Россия',
    currencyCode: 'RUB',
    currencySymbol: '₽',
    active: true,
    launchStatus: 'active',
    phonePrefix: '+7',
    cities: [
      'Moscow',
      'Saint Petersburg',
      'Kazan',
      'Novosibirsk',
      'Tomsk',
      'Volgograd',
      'Kursk',
      'Rostov-on-Don',
      'Yekaterinburg',
      'Samara',
      'Perm',
      'Krasnodar',
      'Ufa',
      'Arkhangelsk',
      'Nizhny Novgorod',
      'Voronezh',
    ],
  },
  {
    code: 'KZ',
    name: 'Kazakhstan',
    nameRu: 'Казахстан',
    currencyCode: 'KZT',
    currencySymbol: '₸',
    active: false,
    launchStatus: 'expanding_next',
    phonePrefix: '+7',
    cities: ['Almaty', 'Astana', 'Karaganda', 'Shymkent'],
  },
  {
    code: 'GE',
    name: 'Georgia',
    nameRu: 'Грузия',
    currencyCode: 'GEL',
    currencySymbol: '₾',
    active: false,
    launchStatus: 'expanding_next',
    phonePrefix: '+995',
    cities: ['Tbilisi', 'Batumi', 'Kutaisi'],
  },
  {
    code: 'DE',
    name: 'Germany',
    nameRu: 'Германия',
    currencyCode: 'EUR',
    currencySymbol: '€',
    active: false,
    launchStatus: 'expanding_next',
    phonePrefix: '+49',
    cities: ['Berlin', 'Munich', 'Frankfurt', 'Aachen'],
  },
  {
    code: 'PL',
    name: 'Poland',
    nameRu: 'Польша',
    currencyCode: 'PLN',
    currencySymbol: 'zł',
    active: false,
    launchStatus: 'expanding_next',
    phonePrefix: '+48',
    cities: ['Warsaw', 'Krakow', 'Wroclaw', 'Gdansk'],
  },
];

export interface UniversityPartner {
  id: string;
  name: string;
  shortName: string;
  city: string;
  hostelsCovered: string[];
}

export const RUSSIAN_UNIVERSITIES: UniversityPartner[] = [
  {
    id: 'rudn',
    name: 'RUDN University (Peoples’ Friendship University of Russia)',
    shortName: 'RUDN University',
    city: 'Moscow',
    hostelsCovered: ['Miklukho-Maklaya Block 1–14', 'RUDN Hostel 6', 'RUDN Hostel 10'],
  },
  {
    id: 'sechenov',
    name: 'Sechenov First Moscow State Medical University',
    shortName: 'Sechenov University',
    city: 'Moscow',
    hostelsCovered: ['Hostel No. 1 (Bolshaya Pirogovskaya)', 'Hostel No. 2 (Ozyornaya)'],
  },
  {
    id: 'pirogov',
    name: 'Pirogov Russian National Research Medical University (RNRMU)',
    shortName: 'Pirogov RNRMU',
    city: 'Moscow',
    hostelsCovered: ['Ostrovityanova Campus Hostels', 'Belyaevo Student Residence'],
  },
  {
    id: 'msu',
    name: 'Lomonosov Moscow State University (MSU)',
    shortName: 'Moscow State Univ.',
    city: 'Moscow',
    hostelsCovered: ['Main Building Sector B/V', 'DSU Lomonosov', 'FDS Hostels'],
  },
  {
    id: 'pavlov',
    name: 'Pavlov First Saint Petersburg State Medical University',
    shortName: 'Pavlov Medical Univ.',
    city: 'Saint Petersburg',
    hostelsCovered: ['Petrogradskaya Dormitories', 'Hostel No. 4 & 5'],
  },
  {
    id: 'spbu',
    name: 'Saint Petersburg State University (SPbU)',
    shortName: 'SPbU',
    city: 'Saint Petersburg',
    hostelsCovered: ['Vasilievsky Island Dorms', 'Peterhof Campus'],
  },
  {
    id: 'kfu',
    name: 'Kazan Federal University (KFU)',
    shortName: 'Kazan Federal Univ.',
    city: 'Kazan',
    hostelsCovered: ['Universiade Village Blocks 1–20', 'Pushkin St. Dorms'],
  },
  {
    id: 'ksmu_kazan',
    name: 'Kazan State Medical University (KSMU)',
    shortName: 'Kazan State Medical',
    city: 'Kazan',
    hostelsCovered: ['Butlerova Hostels', 'Amirkhana Student Residence'],
  },
  {
    id: 'ksmu_kursk',
    name: 'Kursk State Medical University (KSMU)',
    shortName: 'Kursk Medical Univ.',
    city: 'Kursk',
    hostelsCovered: ['Karl Marx Hostels 1–6', 'Hostel No. 3'],
  },
  {
    id: 'vsmu',
    name: 'Volgograd State Medical University (VolgSMU)',
    shortName: 'Volgograd Medical',
    city: 'Volgograd',
    hostelsCovered: ['Kovrovskaya Hostel', 'Kim Street Student Housing'],
  },
  {
    id: 'nsu',
    name: 'Novosibirsk State University (NSU)',
    shortName: 'Novosibirsk State Univ.',
    city: 'Novosibirsk',
    hostelsCovered: ['Akademgorodok Dorms 1–10'],
  },
  {
    id: 'tsu',
    name: 'Tomsk State University & Siberian State Medical University',
    shortName: 'Tomsk / SibSMU',
    city: 'Tomsk',
    hostelsCovered: ['Parus Campus', 'Mayak Campus', 'Moskovsky Trakt'],
  },
  {
    id: 'rostsmu',
    name: 'Rostov State Medical University (RostSMU)',
    shortName: 'Rostov Medical Univ.',
    city: 'Rostov-on-Don',
    hostelsCovered: ['Nakhichevansky Hostels 1–4'],
  },
  {
    id: 'urfu',
    name: 'Ural Federal University (UrFU)',
    shortName: 'Ural Federal Univ.',
    city: 'Yekaterinburg',
    hostelsCovered: ['Novokoltsovsky Campus', 'Kominterna Hostels'],
  },
  {
    id: 'psma',
    name: 'Perm State Medical University (PSMU)',
    shortName: 'Perm State Medical',
    city: 'Perm',
    hostelsCovered: ['Petropavlovskaya Hostels', 'Kuibysheva Dorms'],
  },
  {
    id: 'nsmu',
    name: 'Northern State Medical University (NSMU)',
    shortName: 'Northern State Medical',
    city: 'Arkhangelsk',
    hostelsCovered: ['Troitsky Prospect Dormitories'],
  },
];

export const ACCOMMODATION_TYPES = [
  'Hostel',
  'PG',
  'Apartment',
  'University accommodation',
  'Other',
] as const;

export const DELIVERY_SLOTS = [
  { id: 'morning', en: 'Morning (09:00 – 13:00)', ru: 'Утро (09:00 – 13:00)' },
  { id: 'afternoon', en: 'Afternoon (13:00 – 18:00)', ru: 'День (13:00 – 18:00)' },
  { id: 'evening', en: 'Evening Hostel Drop (18:00 – 22:00)', ru: 'Вечерняя доставка в общежитие (18:00 – 22:00)' },
];

export interface IndiaHub {
  code: string;
  city: string;
  name: string;
  address: string;
  pinCode: string;
  phone: string;
  cutoffSchedule: string;
}

export const INDIA_COLLECTION_HUBS: IndiaHub[] = [
  {
    code: 'MUM-HUB-01',
    city: 'Mumbai',
    name: 'Dhiresh West India Consolidation Hub',
    address: 'Unit 14, Saki Vihar Logistics Park, Andheri East, Mumbai, Maharashtra',
    pinCode: '400072',
    phone: '+91 22 4890 1120',
    cutoffSchedule: 'Weekly University Air Consolidation: Every Friday',
  },
  {
    code: 'DEL-HUB-02',
    city: 'New Delhi',
    name: 'Dhiresh North India Consolidation Hub',
    address: 'Plot 28, Mahipalpur Extension, Near IGI Cargo Terminal, New Delhi',
    pinCode: '110037',
    phone: '+91 11 4520 8840',
    cutoffSchedule: 'Weekly University Air Consolidation: Every Thursday',
  },
  {
    code: 'COK-HUB-03',
    city: 'Kochi',
    name: 'Dhiresh South India Consolidation Hub',
    address: 'Door 7/412, Nedumbassery Airport Cargo Link Road, Kochi, Kerala',
    pinCode: '683572',
    phone: '+91 484 261 4490',
    cutoffSchedule: 'Weekly University Air Consolidation: Every Wednesday',
  },
];

export const SHIPMENT_STAGES = [
  {
    key: 'awaiting_indian_hub',
    en: 'Awaiting Arrival at India Hub',
    ru: 'Ожидает прибытия на склад в Индии',
  },
  {
    key: 'received_at_india_hub',
    en: 'Received & Inspected at India Hub',
    ru: 'Принято и проверено на складе в Индии',
  },
  {
    key: 'university_bulk_consolidated',
    en: 'Grouped in University Bulk Batch',
    ru: 'Сформировано в общую партию вуза',
  },
  {
    key: 'in_transit_russia',
    en: 'In Transit (India → Russia Customs)',
    ru: 'В пути (Индия → Таможня РФ)',
  },
  {
    key: 'out_for_hostel_delivery',
    en: 'Out for Hostel Delivery',
    ru: 'Передано курьеру до общежития',
  },
  {
    key: 'delivered',
    en: 'Delivered to Student',
    ru: 'Доставлено студенту',
  },
] as const;

export const BULK_RATE_PER_KG_RUB = 780;

