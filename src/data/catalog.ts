import { Coupon, Product, ProductCategory, ProductVariant, StoreSettings } from '../types';
import { CATEGORY_META } from './i18n';

function weightVariants(pricePer100g: number, skuPrefix: string): ProductVariant[] {
  return [
    { label: '100 g', labelRu: '100 г', weightGrams: 100, priceRub: Math.round(pricePer100g), sku: `${skuPrefix}-100G` },
    { label: '250 g', labelRu: '250 г', weightGrams: 250, priceRub: Math.round(pricePer100g * 2.35), sku: `${skuPrefix}-250G` },
    { label: '500 g', labelRu: '500 г', weightGrams: 500, priceRub: Math.round(pricePer100g * 4.4), sku: `${skuPrefix}-500G` },
    { label: '1 kg', labelRu: '1 кг', weightGrams: 1000, priceRub: Math.round(pricePer100g * 8.2), sku: `${skuPrefix}-1KG` },
    { label: '2 kg', labelRu: '2 кг', weightGrams: 2000, priceRub: Math.round(pricePer100g * 15.6), sku: `${skuPrefix}-2KG` },
  ];
}

function groceryBulkVariants(pricePer500g: number, skuPrefix: string): ProductVariant[] {
  return [
    { label: '500 g', labelRu: '500 г', weightGrams: 500, priceRub: Math.round(pricePer500g), sku: `${skuPrefix}-500G` },
    { label: '1 kg', labelRu: '1 кг', weightGrams: 1000, priceRub: Math.round(pricePer500g * 1.9), sku: `${skuPrefix}-1KG` },
    { label: '2 kg', labelRu: '2 кг', weightGrams: 2000, priceRub: Math.round(pricePer500g * 3.65), sku: `${skuPrefix}-2KG` },
    { label: '5 kg', labelRu: '5 кг', weightGrams: 5000, priceRub: Math.round(pricePer500g * 8.5), sku: `${skuPrefix}-5KG` },
  ];
}

function makeProduct(
  id: string,
  name: string,
  nameRu: string,
  brand: string,
  category: ProductCategory,
  description: string,
  descriptionRu: string,
  packType: 'weight' | 'packaged',
  variants: ProductVariant[],
  opts: {
    allowCustomWeight?: boolean;
    customPricePer100gRub?: number;
    unitLabel?: string;
    stockQty?: number;
    rating?: number;
    reviewCount?: number;
    popular?: boolean;
    bestSeller?: boolean;
    recentlyAdded?: boolean;
    isMedicineLegalNote?: string;
  } = {}
): Product {
  return {
    id,
    name,
    nameRu,
    brand,
    category,
    description,
    descriptionRu,
    imageUrl: CATEGORY_META[category].imageUrl,
    basePriceRub: variants[0].priceRub,
    packType,
    variants,
    allowCustomWeight: opts.allowCustomWeight ?? packType === 'weight',
    customPricePer100gRub: opts.customPricePer100gRub ?? 0,
    unitLabel: opts.unitLabel ?? variants[0].label,
    stockQty: opts.stockQty ?? 45,
    rating: opts.rating ?? 4.8,
    reviewCount: opts.reviewCount ?? 86,
    popular: opts.popular ?? false,
    bestSeller: opts.bestSeller ?? false,
    recentlyAdded: opts.recentlyAdded ?? false,
    isMedicineLegalNote: opts.isMedicineLegalNote ?? '',
    active: true,
  };
}

export const INITIAL_STORE_SETTINGS: StoreSettings = {
  deliveryFeeRub: 199,
  freeDeliveryThresholdRub: 2500,
  minOrderAmountRub: 700,
  studentDiscountPercent: 5,
  referralDiscountRub: 200,
  whatsappNumber: '+79991234567',
  supportEmail: 'support@dhiresh-russia.example',
  paymentGatewayConfigured: false,
};

export const INITIAL_COUPONS: Coupon[] = [
  {
    code: 'STUDENT10',
    discountType: 'percent',
    discountValue: 10,
    minSubtotalRub: 1200,
    active: true,
    description: '10% off for verified university students (min. 1,200 ₽)',
  },
  {
    code: 'HOSTELBULK15',
    discountType: 'percent',
    discountValue: 15,
    minSubtotalRub: 4500,
    active: true,
    description: '15% off shared hostel & PG bulk orders (min. 4,500 ₽)',
  },
  {
    code: 'WELCOME150',
    discountType: 'fixed',
    discountValue: 150,
    minSubtotalRub: 900,
    active: true,
    description: '150 ₽ off your first Indian essentials order (min. 900 ₽)',
  },
];

export const INITIAL_CATALOG: Product[] = [
  // A. Indian Masalas and Spices (12)
  makeProduct(
    'masala_turmeric_powder',
    'Salem Haldi (Turmeric Powder)',
    'Куркума молотая (Халди)',
    'Everest',
    'masalas',
    'Pure high-curcumin golden turmeric powder, stone-ground and airtight packed for daily curries and golden milk.',
    'Натуральная золотистая куркума с высоким содержанием куркумина для карри и блюд.',
    'weight',
    weightVariants(145, 'HALDI'),
    { customPricePer100gRub: 145, popular: true, bestSeller: true, rating: 4.9, reviewCount: 312 }
  ),
  makeProduct(
    'masala_red_chilli',
    'Kashmiri Lal Mirch (Red Chilli Powder)',
    'Острый красный перец чили (Кашмири)',
    'MDH',
    'masalas',
    'Vibrant rich red Kashmiri chilli powder delivering natural colour and balanced warmth for sabzi and tandoori.',
    'Насыщенный красный перец чили с ярким цветом и мягкой остротой.',
    'weight',
    weightVariants(175, 'MIRCH'),
    { customPricePer100gRub: 175, popular: true, bestSeller: true, rating: 4.8, reviewCount: 245 }
  ),
  makeProduct(
    'masala_garam',
    'Royal Garam Masala Blend',
    'Гарам масала классическая',
    'MDH',
    'masalas',
    'Slow-roasted blend of green cardamom, cloves, cinnamon, black pepper, and bay leaf for finishing North Indian dishes.',
    'Ароматная смесь обжаренных специй: кардамон, гвоздика, корица и чёрный перец.',
    'weight',
    weightVariants(210, 'GARAM'),
    { customPricePer100gRub: 210, popular: true, bestSeller: true, rating: 4.9, reviewCount: 298 }
  ),
  makeProduct(
    'masala_kitchen_king',
    'Kitchen King All-Purpose Masala',
    'Китчен Кинг масала универсальная',
    'Everest',
    'masalas',
    'Student-favourite everyday spice mix that turns simple hostel paneer, rajma, and mixed veg into homestyle gravy.',
    'Популярная студенческая приправа для панира, раджмы и овощных карри.',
    'weight',
    weightVariants(195, 'KKING'),
    { customPricePer100gRub: 195, popular: true, bestSeller: true, rating: 4.9, reviewCount: 410 }
  ),
  makeProduct(
    'masala_chicken',
    'Homestyle Chicken Curry Masala',
    'Масала для курицы карри',
    'MDH',
    'masalas',
    'Balanced coriander, fenugreek, nutmeg, and chilli blend crafted for quick pressure-cooker chicken curry.',
    'Сбалансированная смесь специй для быстрого приготовления куриного карри.',
    'weight',
    weightVariants(190, 'CHICK'),
    { customPricePer100gRub: 190, popular: true, rating: 4.8, reviewCount: 184 }
  ),
  makeProduct(
    'masala_pav_bhaji',
    'Mumbai Pav Bhaji Masala',
    'Пав бхаджи масала (Мумбаи)',
    'Everest',
    'masalas',
    'Tangy, aromatic spice blend with dry mango and black cardamom for weekend hostel pav bhaji nights.',
    'Ароматная смесь с сушёным манго для приготовления настоящего пав бхаджи.',
    'weight',
    weightVariants(185, 'PAVBH'),
    { customPricePer100gRub: 185, recentlyAdded: true, rating: 4.8, reviewCount: 142 }
  ),
  makeProduct(
    'masala_biryani',
    'Hyderabadi Shahi Biryani Masala',
    'Масала для бирьяни (Хайдарабад)',
    'Shan',
    'masalas',
    'Fragrant biryani spice blend featuring star anise, mace, saffron notes, and whole cumin for layered rice dishes.',
    'Пряная смесь для ароматного бирьяни с бадьяном и мускатным цветом.',
    'weight',
    weightVariants(220, 'BIRYN'),
    { customPricePer100gRub: 220, popular: true, rating: 4.9, reviewCount: 226 }
  ),
  makeProduct(
    'masala_cumin',
    'Whole Jeera (Cumin Seeds)',
    'Зира цельная (Джира)',
    'Catch',
    'masalas',
    'Cleaned whole roasted-grade cumin seeds essential for dal tadka, jeera rice, and everyday tempering.',
    'Отборные цельные семена зиры для дал тадки и риса джира.',
    'weight',
    weightVariants(165, 'JEERA'),
    { customPricePer100gRub: 165, bestSeller: true, rating: 4.8, reviewCount: 190 }
  ),
  makeProduct(
    'masala_coriander',
    'Dhania Powder (Coriander Powder)',
    'Кориандр молотый (Дхания)',
    'Everest',
    'masalas',
    'Freshly milled aromatic coriander seeds giving body and mild citrus aroma to everyday Indian gravies.',
    'Свежемолотый кориандр для густоты и свежего аромата индийских соусов.',
    'weight',
    weightVariants(140, 'DHANA'),
    { customPricePer100gRub: 140, rating: 4.7, reviewCount: 138 }
  ),
  makeProduct(
    'masala_mustard',
    'Black Rai (Mustard Seeds)',
    'Чёрные семена горчицы (Рай)',
    'TRS',
    'masalas',
    'Small pungent black mustard seeds ideal for South Indian tadka, poha, upma, and homemade pickles.',
    'Мелкие семена чёрной горчицы для похи, упмы и южноиндийской зажарки.',
    'weight',
    weightVariants(130, 'RAISE'),
    { customPricePer100gRub: 130, rating: 4.7, reviewCount: 95 }
  ),
  makeProduct(
    'masala_hing',
    'Compounded Hing (Asafoetida)',
    'Асафетида (Хинг)',
    'LG',
    'masalas',
    'Classic strong Indian compounded asafoetida for authentic flavour and easy digestion in dals and sabzis.',
    'Традиционная индийская асафетида для неповторимого аромата блюд из чечевицы.',
    'packaged',
    [
      { label: '50 g Jar', labelRu: 'Банка 50 г', weightGrams: 50, priceRub: 290, sku: 'HING-50G' },
      { label: '100 g Jar', labelRu: 'Банка 100 г', weightGrams: 100, priceRub: 520, sku: 'HING-100G' },
    ],
    { allowCustomWeight: false, rating: 4.9, reviewCount: 164 }
  ),
  makeProduct(
    'masala_black_pepper',
    'Malabar Kali Mirch (Black Pepper)',
    'Чёрный перец горошком (Малабар)',
    'Catch',
    'masalas',
    'Bold Tellicherry whole black peppercorns sourced from Kerala estates—rich aroma for masala chai and curries.',
    'Крупный ароматный чёрный перец из Кералы для масала-чая и карри.',
    'weight',
    weightVariants(235, 'PEPPR'),
    { customPricePer100gRub: 235, recentlyAdded: true, rating: 4.8, reviewCount: 112 }
  ),

  // B. Indian Groceries (10)
  makeProduct(
    'grocery_basmati_rice',
    'Extra-Long Aged Basmati Rice',
    'Выдержанный рис Басмати экстра-длинный',
    'India Gate',
    'groceries',
    '2-year aged extra-long grain basmati rice with fluffy non-sticky elongation for daily jeera rice and biryani.',
    'Двухлетний длиннозёрный рис басмати, не слипается при варке.',
    'weight',
    groceryBulkVariants(260, 'BASMT'),
    { customPricePer100gRub: 54, popular: true, bestSeller: true, rating: 4.9, reviewCount: 520 }
  ),
  makeProduct(
    'grocery_chakki_atta',
    'Sharbati Whole Wheat Chakki Atta',
    'Цельнозерновая мука Атта для роти',
    'Aashirvaad',
    'groceries',
    '100% whole wheat stone-milled chakki atta for soft, puffed phulkas and parathas that stay fresh for hours.',
    'Пшеничная мука тонкого помола для мягких домашних чапати и паратх.',
    'weight',
    groceryBulkVariants(165, 'ATTAA'),
    { customPricePer100gRub: 35, popular: true, bestSeller: true, rating: 4.9, reviewCount: 448 }
  ),
  makeProduct(
    'grocery_toor_dal',
    'Unpolished Arhar / Toor Dal',
    'Горох Тур Дал (неполированный)',
    'Tata Sampann',
    'groceries',
    'Protein-rich unpolished yellow pigeon peas—cooks fast in hostel pressure cookers for everyday dal fry and sambar.',
    'Богатый белком жёлтый колотый горох, быстро разваривается в скороварке.',
    'weight',
    groceryBulkVariants(210, 'TOORD'),
    { customPricePer100gRub: 44, popular: true, bestSeller: true, rating: 4.8, reviewCount: 315 }
  ),
  makeProduct(
    'grocery_poha',
    'Thick Indori Poha (Flattened Rice)',
    'Поха (хлопья риса для завтрака)',
    '24 Mantra',
    'groceries',
    'Thick flattened rice flakes that rinse clean without turning mushy—ready in 7 minutes before morning lectures.',
    'Плотные рисовые хлопья для быстрого индийского завтрака за 7 минут.',
    'weight',
    weightVariants(75, 'POHAA'),
    { customPricePer100gRub: 75, popular: true, rating: 4.8, reviewCount: 192 }
  ),
  makeProduct(
    'grocery_rava',
    'Bombay Rava / Fine Sooji',
    'Бомбейская манка (Рава / Суджи)',
    'MTR',
    'groceries',
    'Granular semolina ideal for instant upma, crispy rava dosa, and festive suji halwa.',
    'Рассыпчатая пшеничная крупка для упмы, досы и халвы.',
    'weight',
    weightVariants(70, 'RAVAA'),
    { customPricePer100gRub: 70, rating: 4.7, reviewCount: 108 }
  ),
  makeProduct(
    'grocery_besan',
    'Fine Chana Besan (Gram Flour)',
    'Нутовая мука (Бесан)',
    'Tata Sampann',
    'groceries',
    '100% chana dal gram flour for crispy onion pakoras, besan chilla, and kadhi.',
    'Мука из нута высшего качества для чиллы, пакоры и кадхи.',
    'weight',
    weightVariants(95, 'BESAN'),
    { customPricePer100gRub: 95, rating: 4.8, reviewCount: 134 }
  ),
  makeProduct(
    'grocery_mango_pickle',
    'Homestyle Punjabi Mango Pickle',
    'Острый манговый пикуль (Ачар)',
    'Mother’s Recipe',
    'groceries',
    'Sun-cured raw mango chunks marinated in mustard oil, fennel, and fenugreek—instant hostel meal companion.',
    'Традиционный пряный маринованный манго в горчичном масле.',
    'packaged',
    [
      { label: '300 g Glass Jar', labelRu: 'Банка 300 г', weightGrams: 300, priceRub: 340, sku: 'PICKL-300' },
      { label: '500 g Glass Jar', labelRu: 'Банка 500 г', weightGrams: 500, priceRub: 510, sku: 'PICKL-500' },
    ],
    { allowCustomWeight: false, popular: true, rating: 4.9, reviewCount: 276 }
  ),
  makeProduct(
    'grocery_papad',
    'Punjabi Masala Urad Papad',
    'Хрустящие папады с перцем',
    'Lijjat',
    'groceries',
    'Crisp sun-dried black pepper & cumin urad dal papads—roast on a tawa in 30 seconds.',
    'Хрустящие лепёшки из урад дала с чёрным перцем — готовятся за 30 секунд.',
    'packaged',
    [
      { label: '200 g Pack', labelRu: 'Упаковка 200 г', weightGrams: 200, priceRub: 195, sku: 'PAPAD-200' },
      { label: '400 g Family Pack', labelRu: 'Упаковка 400 г', weightGrams: 400, priceRub: 360, sku: 'PAPAD-400' },
    ],
    { allowCustomWeight: false, rating: 4.8, reviewCount: 165 }
  ),
  makeProduct(
    'grocery_snacks',
    'Aloo Bhujia & Khatta Meetha Combo',
    'Индийские снэки Алу Бхуджия',
    'Haldiram’s',
    'groceries',
    'Crunchy spicy potato-besan sev and sweet-tangy namkeen—perfect exam-night study snack.',
    'Хрустящие острые закуски для перекуса во время подготовки к экзаменам.',
    'packaged',
    [
      { label: '200 g Pouch', labelRu: 'Пакет 200 г', weightGrams: 200, priceRub: 220, sku: 'BHUJ-200' },
      { label: '400 g Pack', labelRu: 'Пакет 400 г', weightGrams: 400, priceRub: 395, sku: 'BHUJ-400' },
      { label: 'Combo (2 × 400 g)', labelRu: 'Комбо 2 × 400 г', weightGrams: 800, priceRub: 740, sku: 'BHUJ-800' },
    ],
    { allowCustomWeight: false, popular: true, bestSeller: true, rating: 4.9, reviewCount: 389 }
  ),
  makeProduct(
    'grocery_ready_to_cook',
    'Ready-to-Eat Dal Makhani & Paneer Pack',
    'Готовые блюда Дал Махани и Панир',
    'MTR',
    'groceries',
    'Heat-and-eat retort pouches (no refrigeration needed)—boil 3 minutes or microwave for busy clinical rotation days.',
    'Готовые индийские блюда длительного хранения — разогреть за 3 минуты.',
    'packaged',
    [
      { label: '300 g Single Pouch', labelRu: '1 порция 300 г', weightGrams: 300, priceRub: 295, sku: 'RTC-300' },
      { label: 'Combo of 4 Pouches', labelRu: 'Набор 4 шт.', weightGrams: 1200, priceRub: 1090, sku: 'RTC-1200' },
    ],
    { allowCustomWeight: false, recentlyAdded: true, rating: 4.8, reviewCount: 152 }
  ),

  // C. Personal Care (8)
  makeProduct(
    'care_face_wash',
    'Purifying Neem Face Wash',
    'Очищающий гель для умывания с нимом',
    'Himalaya',
    'personal_care',
    'Soap-free herbal neem and turmeric cleanser designed to prevent breakouts in dry winter hostel air.',
    'Травяной гель с нимом и куркумой для ежедневного очищения кожи.',
    'packaged',
    [
      { label: '100 ml Tube', labelRu: 'Тюбик 100 мл', weightGrams: 100, priceRub: 310, sku: 'NEEM-100' },
      { label: '200 ml Value Tube', labelRu: 'Тюбик 200 мл', weightGrams: 200, priceRub: 540, sku: 'NEEM-200' },
    ],
    { allowCustomWeight: false, popular: true, bestSeller: true, rating: 4.9, reviewCount: 267 }
  ),
  makeProduct(
    'care_shampoo',
    'Anti-Hairfall Bhringraj & Amla Shampoo',
    'Шампунь с амлой и брингараджем',
    'Biotique',
    'personal_care',
    'Gentle herbal shampoo formulated to protect hair strength against hard water in Russian student dorms.',
    'Мягкий аюрведический шампунь для защиты волос от жёсткой воды.',
    'packaged',
    [
      { label: '190 ml Bottle', labelRu: 'Флакон 190 мл', weightGrams: 190, priceRub: 420, sku: 'SHMP-190' },
      { label: '340 ml Pump', labelRu: 'Флакон 340 мл', weightGrams: 340, priceRub: 690, sku: 'SHMP-340' },
    ],
    { allowCustomWeight: false, popular: true, rating: 4.7, reviewCount: 145 }
  ),
  makeProduct(
    'care_conditioner',
    'Protein Repair Hair Conditioner',
    'Питательный кондиционер для волос',
    'Himalaya',
    'personal_care',
    'Chickpea & hibiscus botanical conditioner that detangles and hydrates dry winter hair.',
    'Травяной кондиционер для мягкости и восстановления сухих волос.',
    'packaged',
    [
      { label: '200 ml Bottle', labelRu: 'Флакон 200 мл', weightGrams: 200, priceRub: 390, sku: 'COND-200' },
    ],
    { allowCustomWeight: false, rating: 4.7, reviewCount: 92 }
  ),
  makeProduct(
    'care_soap',
    'Sandalwood & Turmeric Herbal Soap',
    'Аюрведическое мыло с сандалом',
    'Mysore Sandal',
    'personal_care',
    'Pure vegetable oil bathing bar enriched with Mysore sandalwood oil and soothing herbal extracts.',
    'Классическое индийское мыло с натуральным маслом сандала.',
    'packaged',
    [
      { label: '125 g Single Bar', labelRu: '1 шт. 125 г', weightGrams: 125, priceRub: 180, sku: 'SOAP-125' },
      { label: 'Pack of 3 Bars', labelRu: 'Набор 3 шт.', weightGrams: 375, priceRub: 495, sku: 'SOAP-375' },
    ],
    { allowCustomWeight: false, rating: 4.8, reviewCount: 178 }
  ),
  makeProduct(
    'care_toothpaste',
    'Ayurvedic Clove & Mint Toothpaste',
    'Аюрведическая зубная паста с гвоздикой',
    'Dabur Red',
    'personal_care',
    'Trusted Indian herbal toothpaste with clove oil, pudina, and ginger for strong gums.',
    'Традиционная травяная зубная паста с гвоздикой и мятой.',
    'packaged',
    [
      { label: '100 g Tube', labelRu: 'Тюбик 100 г', weightGrams: 100, priceRub: 210, sku: 'PASTE-100' },
      { label: '200 g Saver Pack', labelRu: 'Тюбик 200 г', weightGrams: 200, priceRub: 375, sku: 'PASTE-200' },
    ],
    { allowCustomWeight: false, bestSeller: true, rating: 4.8, reviewCount: 204 }
  ),
  makeProduct(
    'care_hair_oil',
    'Pure Cold-Pressed Coconut & Amla Hair Oil',
    'Кокосовое и амла масло для волос',
    'Parachute',
    'personal_care',
    '100% pure edible-grade coconut oil & nourishing amla blend—essential for winter scalp care.',
    'Натуральное кокосовое масло для питания кожи головы и блеска волос.',
    'packaged',
    [
      { label: '175 ml Bottle', labelRu: 'Флакон 175 мл', weightGrams: 175, priceRub: 330, sku: 'OIL-175' },
      { label: '300 ml Bottle', labelRu: 'Флакон 300 мл', weightGrams: 300, priceRub: 520, sku: 'OIL-300' },
    ],
    { allowCustomWeight: false, popular: true, rating: 4.9, reviewCount: 289 }
  ),
  makeProduct(
    'care_moisturizer',
    'Winter Barrier Nourishing Cream',
    'Питательный зимний крем для лица и рук',
    'Himalaya',
    'personal_care',
    'Aloe vera and winter cherry deep hydration cream tailored for sub-zero Russian winters.',
    'Глубоко увлажняющий крем с алоэ вера для защиты кожи в русскую зиму.',
    'packaged',
    [
      { label: '150 ml Jar', labelRu: 'Банка 150 мл', weightGrams: 150, priceRub: 360, sku: 'CRME-150' },
    ],
    { allowCustomWeight: false, recentlyAdded: true, rating: 4.8, reviewCount: 118 }
  ),
  makeProduct(
    'care_skincare',
    'Kumkumadi & Aloe Gel Skincare Duo',
    'Гель алоэ вера для ухода за кожей',
    'Kama / Patanjali',
    'personal_care',
    'Soothing pure aloe vera gel with vitamin E for daily hydration, post-shave care, and radiator-dry skin.',
    'Успокаивающий гель алоэ вера с витамином E для ежедневного ухода.',
    'packaged',
    [
      { label: '150 ml Tube', labelRu: 'Тюбик 150 мл', weightGrams: 150, priceRub: 295, sku: 'ALOE-150' },
    ],
    { allowCustomWeight: false, rating: 4.7, reviewCount: 94 }
  ),

  // D. Medicines and Health Essentials (OTC legally permitted only) (5)
  makeProduct(
    'med_first_aid_kit',
    'Student Hostel Compact First-Aid Kit',
    'Компактная студенческая аптечка первой помощи',
    'MediSafe RU',
    'medicines',
    'Complete permitted non-prescription first-aid box with sterile gauze pads, medical tape, scissors, gloves, and antiseptic wipes.',
    'Базовая безрецептурная аптечка: стерильные салфетки, бинт, пластыри и перчатки.',
    'packaged',
    [
      { label: '24-Piece Kit', labelRu: 'Набор 24 предмета', weightGrams: 350, priceRub: 790, sku: 'FAK-24' },
    ],
    {
      allowCustomWeight: false,
      popular: true,
      rating: 4.9,
      reviewCount: 130,
      isMedicineLegalNote: 'Legally permitted OTC first-aid medical device kit in Russia. Contains no prescription drugs.',
    }
  ),
  makeProduct(
    'med_bandages',
    'Waterproof Adhesive Bandages & Elastic Wrap',
    'Водостойкие пластыри и эластичный бинт',
    'Veropharm / Hansaplast',
    'medicines',
    'Assorted sterile breathable fabric & waterproof strips plus 1 elastic compression roll for everyday cuts and sprains.',
    'Набор стерильных водостойких пластырей и эластичный бинт.',
    'packaged',
    [
      { label: '40 Strips + 1 Roll', labelRu: '40 пластырей + бинт', weightGrams: 120, priceRub: 260, sku: 'BAND-40' },
    ],
    {
      allowCustomWeight: false,
      rating: 4.8,
      reviewCount: 84,
      isMedicineLegalNote: 'Permitted non-prescription wound dressing supplies compliant with Russian retail regulations.',
    }
  ),
  makeProduct(
    'med_antiseptic',
    'Chlorhexidine & Antiseptic Liquid Solution',
    'Антисептический раствор для обработки',
    'Dettol / Miramistin',
    'medicines',
    'Certified OTC topical antiseptic liquid for minor scrapes, hostel surface hygiene, and laundry sanitization.',
    'Сертифицированный безрецептурный антисептик для кожи и гигиены.',
    'packaged',
    [
      { label: '250 ml Bottle', labelRu: 'Флакон 250 мл', weightGrams: 250, priceRub: 340, sku: 'ANTI-250' },
      { label: '500 ml Bottle', labelRu: 'Флакон 500 мл', weightGrams: 500, priceRub: 590, sku: 'ANTI-500' },
    ],
    {
      allowCustomWeight: false,
      bestSeller: true,
      rating: 4.9,
      reviewCount: 175,
      isMedicineLegalNote: 'OTC topical antiseptic registered for general consumer sale in the Russian Federation.',
    }
  ),
  makeProduct(
    'med_thermometer',
    'Digital Clinical Fever Thermometer',
    'Электронный медицинский термометр',
    'B.Well',
    'medicines',
    'Fast 10-second mercury-free waterproof digital thermometer with fever beep and memory recall.',
    'Быстрый безртутный электронный термометр со звуковым сигналом.',
    'packaged',
    [
      { label: '1 Unit with Case', labelRu: '1 шт. с футляром', weightGrams: 60, priceRub: 450, sku: 'THERM-1' },
    ],
    {
      allowCustomWeight: false,
      recentlyAdded: true,
      rating: 4.8,
      reviewCount: 110,
      isMedicineLegalNote: 'Certified non-prescription home diagnostic device.',
    }
  ),
  makeProduct(
    'med_ors_electrolyte',
    'Electrolyte Hydration Powder Sachets (OTC)',
    'Регидратационный порошок (электролиты)',
    'Regidron / Electral',
    'medicines',
    'Non-prescription oral rehydration salts with lemon-lime flavour for quick recovery after travel or fatigue.',
    'Безрецептурный солевой раствор с электролитами для быстрого восстановления.',
    'packaged',
    [
      { label: 'Box of 10 Sachets', labelRu: 'Упаковка 10 саше', weightGrams: 200, priceRub: 390, sku: 'ORS-10' },
    ],
    {
      allowCustomWeight: false,
      rating: 4.8,
      reviewCount: 73,
      isMedicineLegalNote: 'Permitted OTC hydration supplement. Always read label before use.',
    }
  ),

  // E. Kitchen Utensils (9)
  makeProduct(
    'utensil_pressure_cooker',
    'Induction-Ready Stainless Steel Pressure Cooker',
    'Скороварка из нержавеющей стали (подходит для индукции)',
    'Hawkins / Prestige',
    'utensils',
    'Heavy-bottom stainless steel pressure cooker compatible with hostel induction & electric stoves—includes spare gasket & safety valve.',
    'Скороварка с толстым дном для индукционных и электрических плит, с запасной прокладкой.',
    'packaged',
    [
      { label: '3 Litre (1–2 Students)', labelRu: '3 литра (1–2 чел.)', weightGrams: 1800, priceRub: 2950, sku: 'COOK-3L' },
      { label: '5 Litre (Shared Hostel)', labelRu: '5 литров (для компании)', weightGrams: 2600, priceRub: 3950, sku: 'COOK-5L' },
    ],
    { allowCustomWeight: false, popular: true, bestSeller: true, rating: 4.9, reviewCount: 340 }
  ),
  makeProduct(
    'utensil_kadai',
    'Heavy-Gauge Triply Deep Kadai with Lid',
    'Глубокая сковорода Кадай с крышкой',
    'Vinod',
    'utensils',
    '3-layer stainless steel Indian kadai for frying, sabzi, and paneer curries without scorching on electric hotplates.',
    'Трёхслойный стальной кадай с крышкой для жарки и карри на электроплитах.',
    'packaged',
    [
      { label: '22 cm (2.2 L)', labelRu: '22 см (2,2 л)', weightGrams: 1200, priceRub: 2150, sku: 'KADAI-22' },
      { label: '26 cm (3.5 L)', labelRu: '26 см (3,5 л)', weightGrams: 1600, priceRub: 2790, sku: 'KADAI-26' },
    ],
    { allowCustomWeight: false, popular: true, rating: 4.8, reviewCount: 168 }
  ),
  makeProduct(
    'utensil_tawa',
    'Flat Roti & Dosa Tawa (Induction Base)',
    'Сковорода Тава для роти и досы',
    'Prestige',
    'utensils',
    'Flat heavy-gauge tawa with heat-resistant handle for crisp dosas, soft rotis, and parathas on induction stoves.',
    'Плоская сковорода тава с индукционным дном для чапати, паратх и досы.',
    'packaged',
    [
      { label: '25 cm Roti Tawa', labelRu: '25 см для роти', weightGrams: 950, priceRub: 1450, sku: 'TAWA-25' },
      { label: '28 cm Dosa Tawa', labelRu: '28 см для досы', weightGrams: 1200, priceRub: 1750, sku: 'TAWA-28' },
    ],
    { allowCustomWeight: false, popular: true, rating: 4.8, reviewCount: 205 }
  ),
  makeProduct(
    'utensil_plates',
    'Stainless Steel Compartmental Thali Plates',
    'Тарелки Тхали из нержавеющей стали',
    'Bharat Steel',
    'utensils',
    'Unbreakable mirror-finish food-grade stainless steel thali plates—ideal for hostel kitchens.',
    'Прочные тарелки тхали из пищевой нержавеющей стали.',
    'packaged',
    [
      { label: 'Set of 2 Plates', labelRu: 'Набор 2 тарелки', weightGrams: 700, priceRub: 890, sku: 'THALI-2' },
      { label: 'Set of 4 Plates', labelRu: 'Набор 4 тарелки', weightGrams: 1400, priceRub: 1650, sku: 'THALI-4' },
    ],
    { allowCustomWeight: false, rating: 4.8, reviewCount: 122 }
  ),
  makeProduct(
    'utensil_bowls',
    'Stainless Steel Katori Serving Bowls',
    'Миски Катори из нержавеющей стали',
    'Bharat Steel',
    'utensils',
    'Deep heavy-gauge katori bowls for dal, curd, raita, and chutney.',
    'Глубокие миски для дала, йогурта, райты и чатни.',
    'packaged',
    [
      { label: 'Set of 4 Bowls', labelRu: 'Набор 4 миски', weightGrams: 400, priceRub: 540, sku: 'KATOR-4' },
      { label: 'Set of 6 Bowls', labelRu: 'Набор 6 мисок', weightGrams: 600, priceRub: 760, sku: 'KATOR-6' },
    ],
    { allowCustomWeight: false, rating: 4.7, reviewCount: 89 }
  ),
  makeProduct(
    'utensil_spoons',
    'Indian Tadka Ladle & Dining Spoon Set',
    'Набор половников и столовых ложек',
    'Bharat Steel',
    'utensils',
    'Complete 6-piece stainless steel dining spoons plus 1 dal serving ladle and 1 spice tadka pan.',
    'Набор из 6 ложек, половника для дала и ковшика для тадки.',
    'packaged',
    [
      { label: '8-Piece Hostel Set', labelRu: 'Набор 8 предметов', weightGrams: 480, priceRub: 680, sku: 'SPOON-8' },
    ],
    { allowCustomWeight: false, rating: 4.8, reviewCount: 96 }
  ),
  makeProduct(
    'utensil_masala_dabba',
    '7-Cup Steel Masala Dabba + Chakla Belan',
    'Контейнер для специй Масала Дабба и скалка',
    'Signoraware / Steel',
    'utensils',
    'Airtight 7-compartment spice organizer box with two spoons—keeps turmeric, chilli, and jeera neatly organized.',
    'Стальная коробка с 7 отделениями для специй и двумя мерными ложками.',
    'packaged',
    [
      { label: 'Masala Dabba (7-Cup)', labelRu: 'Масала Дабба (7 чаш)', weightGrams: 850, priceRub: 1290, sku: 'DABBA-7' },
      { label: 'Dabba + Belan Combo', labelRu: 'Дабба + скалка для роти', weightGrams: 1350, priceRub: 1790, sku: 'DABBA-CMB' },
    ],
    { allowCustomWeight: false, recentlyAdded: true, rating: 4.9, reviewCount: 158 }
  ),
  makeProduct(
    'utensil_lunch_box',
    '3-Tier Insulated Steel Tiffin Lunch Box',
    'Трёхъярусный термос-ланчбокс Тиффин',
    'Milton',
    'utensils',
    'Leak-proof stainless steel insulated tiffin keeps rotis and curry warm for 5 hours between hospital & university lectures.',
    'Герметичный трёхъярусный ланч-бокс, сохраняет обед тёплым до 5 часов.',
    'packaged',
    [
      { label: '3-Container (900 ml)', labelRu: '3 секции (900 мл)', weightGrams: 620, priceRub: 1390, sku: 'TIFFIN-3' },
    ],
    { allowCustomWeight: false, popular: true, rating: 4.9, reviewCount: 234 }
  ),
  makeProduct(
    'utensil_water_bottle',
    'Double-Wall Thermo Steel Flask (1 Litre)',
    'Термобутылка из стали (1 литр)',
    'Milton',
    'utensils',
    'Keeps water cold or masala chai piping hot for 18 hours during winter commutes to campus.',
    'Держит воду холодной или масала-чай горячим до 18 часов зимой.',
    'packaged',
    [
      { label: '750 ml Flask', labelRu: 'Термос 750 мл', weightGrams: 410, priceRub: 950, sku: 'FLASK-750' },
      { label: '1000 ml Flask', labelRu: 'Термос 1000 мл', weightGrams: 520, priceRub: 1190, sku: 'FLASK-1000' },
    ],
    { allowCustomWeight: false, rating: 4.8, reviewCount: 147 }
  ),

  // F. Household Essentials (4)
  makeProduct(
    'house_detergent',
    'Front & Top Load Liquid Laundry Detergent',
    'Жидкое средство для стирки белья',
    'Surf Excel / Persil',
    'household',
    'Concentrated low-foam enzyme detergent effective in cold hostel washing machine cycles.',
    'Концентрированный гель для стирки, эффективен даже в холодной воде.',
    'packaged',
    [
      { label: '1 Litre Bottle', labelRu: 'Бутылка 1 л', weightGrams: 1050, priceRub: 460, sku: 'DETG-1L' },
      { label: '2 Litre Jug', labelRu: 'Канистра 2 л', weightGrams: 2100, priceRub: 850, sku: 'DETG-2L' },
    ],
    { allowCustomWeight: false, bestSeller: true, rating: 4.8, reviewCount: 196 }
  ),
  makeProduct(
    'house_cleaning',
    'Kitchen Grease & Dishwash Cleaning Kit',
    'Набор для мытья посуды и кухни',
    'Vim / Pril',
    'household',
    'Lemon dishwashing gel + surface spray + 3 steel scrubbers to clean masala & tadka cookware effortlessly.',
    'Гель для посуды с лимоном, спрей для плиты и 3 губки.',
    'packaged',
    [
      { label: '500 ml Gel + Spray + Scrubs', labelRu: 'Гель 500 мл + спрей + губки', weightGrams: 950, priceRub: 490, sku: 'CLEAN-KIT' },
    ],
    { allowCustomWeight: false, rating: 4.7, reviewCount: 112 }
  ),
  makeProduct(
    'house_storage',
    'Airtight Modular Pantry Storage Containers',
    'Герметичные контейнеры для круп и специй',
    'LocknLock / Signoraware',
    'household',
    'BPA-free transparent airtight canisters that protect basmati rice, atta, and dals from hostel humidity.',
    'Прозрачные герметичные контейнеры для защиты круп и муки от влаги.',
    'packaged',
    [
      { label: 'Set of 4 (1.2 L each)', labelRu: 'Набор 4 шт. по 1,2 л', weightGrams: 800, priceRub: 990, sku: 'STOR-4' },
      { label: 'Set of 6 Mixed Sizes', labelRu: 'Набор 6 шт. разных объёмов', weightGrams: 1300, priceRub: 1490, sku: 'STOR-6' },
    ],
    { allowCustomWeight: false, recentlyAdded: true, rating: 4.9, reviewCount: 143 }
  ),
  makeProduct(
    'house_daily_essentials',
    'Hostel Starter Daily Necessities Bundle',
    'Стартовый набор бытовых мелочей для общежития',
    'Dhiresh Essentials',
    'household',
    'Trash bags, kitchen paper towels, foil roll, and microfiber cloths bundled for hassle-free dorm settling.',
    'Пакеты для мусора, бумажные полотенца, фольга и салфетки из микрофибры.',
    'packaged',
    [
      { label: '4-Item Dorm Pack', labelRu: 'Набор 4 предмета', weightGrams: 900, priceRub: 640, sku: 'DORM-4' },
    ],
    { allowCustomWeight: false, rating: 4.8, reviewCount: 88 }
  ),
];
