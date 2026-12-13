import { Language, ProductCategory } from '../types';

export const CATEGORY_META: Record<
  ProductCategory,
  {
    en: string;
    ru: string;
    subtitleEn: string;
    subtitleRu: string;
    imageUrl: string;
  }
> = {
  masalas: {
    en: 'Indian Masalas & Spices',
    ru: 'Индийские специи и масалы',
    subtitleEn: 'Whole & ground aromatic blends from India',
    subtitleRu: 'Цельные и молотые специи напрямую из Индии',
    imageUrl: '/src/assets/images/category_masalas_spices_1796570126735.jpg',
  },
  groceries: {
    en: 'Indian Groceries',
    ru: 'Индийские продукты',
    subtitleEn: 'Basmati rice, atta, dals, snacks & pickles',
    subtitleRu: 'Рис басмати, мука атта, дал, закуски и пикули',
    imageUrl: '/src/assets/images/category_indian_groceries_1796570126723.jpg',
  },
  personal_care: {
    en: 'Personal Care',
    ru: 'Личный уход',
    subtitleEn: 'Herbal hair oils, face wash & daily skincare',
    subtitleRu: 'Травяные масла для волос, умывание и уход',
    imageUrl: '/src/assets/images/category_personal_care_1796570126712.jpg',
  },
  medicines: {
    en: 'Health & First-Aid (OTC)',
    ru: 'Аптечка и здоровье (без рецепта)',
    subtitleEn: 'Legally permitted first-aid & wellness supplies in Russia',
    subtitleRu: 'Разрешённые в РФ средства первой помощи без рецепта',
    imageUrl: '/src/assets/images/category_health_household_1796570128649.jpg',
  },
  utensils: {
    en: 'Kitchen Utensils',
    ru: 'Кухонная утварь',
    subtitleEn: 'Pressure cookers, kadai, tawa, thali & tiffin boxes',
    subtitleRu: 'Скороварки, кадай, тава, тарелки и ланч-боксы',
    imageUrl: '/src/assets/images/category_kitchen_utensils_1796570126796.jpg',
  },
  household: {
    en: 'Household Essentials',
    ru: 'Товары для дома',
    subtitleEn: 'Detergents, cleaners & airtight storage boxes',
    subtitleRu: 'Моющие средства и контейнеры для хранения',
    imageUrl: '/src/assets/images/category_health_household_1796570128649.jpg',
  },
};

export const UI_TEXT: Record<
  Language,
  {
    nav: {
      home: string;
      shop: string;
      sendFromIndia: string;
      trackParcel: string;
      myOrders: string;
      aboutUs: string;
      login: string;
      account: string;
      admin: string;
      cart: string;
      requestProduct: string;
      supportChat: string;
    };
    hero: {
      regionTag: string;
      headline: string;
      subtitle: string;
      sendParcelCta: string;
      buyViaLinkCta: string;
      shopNow: string;
      requestProduct: string;
      statUniversities: string;
      statDelivery: string;
      statAuthenticity: string;
      statCurrency: string;
    };
    sections: {
      shopByCategory: string;
      bestSellers: string;
      popularMasalas: string;
      dailyEssentials: string;
      recentlyAdded: string;
      popularAmongStudents: string;
      howItWorks: string;
      universitiesWeServe: string;
      testimonials: string;
      cantFind: string;
      cantFindSub: string;
      openRequestForm: string;
      aboutTitle: string;
      aboutBody: string;
      expansionTitle: string;
      expansionBody: string;
      contactUs: string;
    };
    catalog: {
      searchPlaceholder: string;
      allCategories: string;
      sortPopular: string;
      sortPriceLow: string;
      sortPriceHigh: string;
      addToCart: string;
      added: string;
      outOfStock: string;
      inStock: string;
      selectWeight: string;
      selectPack: string;
      customGrams: string;
      buyAgain: string;
      wishlistAdd: string;
      wishlistSaved: string;
      medicineCompliance: string;
    };
    cart: {
      title: string;
      empty: string;
      emptySub: string;
      browseCatalog: string;
      subtotal: string;
      deliveryFee: string;
      freeDeliveryNote: string;
      discount: string;
      total: string;
      minOrderWarning: string;
      couponPlaceholder: string;
      apply: string;
      remove: string;
      checkout: string;
      groupOrderToggle: string;
      flatmatesCount: string;
      perStudentShare: string;
    };
  }
> = {
  en: {
    nav: {
      home: 'Home',
      shop: 'Shop',
      sendFromIndia: 'Send from India',
      trackParcel: 'Track Parcel',
      myOrders: 'My Shipments',
      aboutUs: 'About Us',
      login: 'Login',
      account: 'Profile',
      admin: 'Logistics Admin',
      cart: 'Cart',
      requestProduct: 'Request Product',
      supportChat: '24/7 Chat',
    },
    hero: {
      regionTag: 'India → Russia University Bulk Consolidation · Zero Post Office Hassle',
      headline: 'Send Anything from India to Your Child’s Hostel in Russia.',
      subtitle:
        'Parents send home-packed parcels, clothes, masalas, utensils & medicines to our Indian hub — or students send us Indian shopping links. We consolidate by Russian university and deliver straight to the dorm.',
      sendParcelCta: 'Send Parcel from India',
      buyViaLinkCta: 'Buy via Link / Request',
      shopNow: 'Shop Ready Stock',
      requestProduct: 'Request a Product',
      statUniversities: 'University Bulk Batches',
      statDelivery: 'Zero Post Office Queues',
      statAuthenticity: 'India Hub → Russia Dorm',
      statCurrency: '24/7 Student & Parent Chat',
    },
    sections: {
      shopByCategory: 'Shop by Category',
      bestSellers: 'Best Sellers',
      popularMasalas: 'Popular Indian Masalas',
      dailyEssentials: 'Daily Essentials',
      recentlyAdded: 'Recently Added',
      popularAmongStudents: 'Popular Among Indian Students',
      howItWorks: 'How India-to-Russia Bulk Delivery Works',
      universitiesWeServe: 'Universities We Serve Across Russia',
      testimonials: 'Trusted by Students & Parents Across India and Russia',
      cantFind: 'Tell Us What You Need',
      cantFindSub:
        'Paste Amazon.in, Flipkart, or Myntra links or ask for specific masalas, utensils, or OTC care kits — our Indian team buys it, consolidates by university, and delivers to your hostel.',
      openRequestForm: 'Send Shopping Link / Request',
      aboutTitle: 'Taking the Burden Out of India-to-Russia Student Logistics',
      aboutBody:
        'Neither parents in India nor medical and engineering students in Russia should struggle with post office queues or complex customs forms. Dhiresh collects family parcels and online purchases at our Indian hubs, consolidates shipments per Russian university, and handles end-to-end delivery straight to hostels and apartments.',
      expansionTitle: 'Launching in Russia · Built for Global Expansion',
      expansionBody:
        'Operations are live across Moscow, Saint Petersburg, Kazan, Kursk, Volgograd, Novosibirsk, and Tomsk—with regional hubs architected for Kazakhstan, Georgia, Germany, and Poland.',
      contactUs: '24/7 Student & Parent Support',
    },
    catalog: {
      searchPlaceholder: 'Search turmeric, basmati rice, pressure cooker, neem face wash...',
      allCategories: 'All Categories',
      sortPopular: 'Most Popular',
      sortPriceLow: 'Price: Low to High',
      sortPriceHigh: 'Price: High to Low',
      addToCart: 'Add to Cart',
      added: 'Added',
      outOfStock: 'Out of Stock',
      inStock: 'In Stock',
      selectWeight: 'Select Weight',
      selectPack: 'Select Pack Size',
      customGrams: 'Custom grams',
      buyAgain: 'Buy Again',
      wishlistAdd: 'Save',
      wishlistSaved: 'Saved',
      medicineCompliance:
        'OTC Health Compliance: Only legally permitted non-prescription first-aid & hygiene products in Russia are listed.',
    },
    cart: {
      title: 'Your Basket',
      empty: 'Your basket is empty',
      emptySub: 'Add spices, groceries, cookware, or daily essentials to get started.',
      browseCatalog: 'Browse Essentials',
      subtotal: 'Subtotal',
      deliveryFee: 'Delivery Charge',
      freeDeliveryNote: 'Free hostel delivery unlocked',
      discount: 'Discount',
      total: 'Total (RUB)',
      minOrderWarning: 'Minimum order amount is',
      couponPlaceholder: 'Coupon code (e.g. STUDENT10)',
      apply: 'Apply',
      remove: 'Remove',
      checkout: 'Proceed to Checkout',
      groupOrderToggle: 'Group Order (Sharing Hostel Room / Flat)',
      flatmatesCount: 'Flatmates splitting',
      perStudentShare: 'Approx. share per student',
    },
  },
  ru: {
    nav: {
      home: 'Главная',
      shop: 'Каталог',
      sendFromIndia: 'Отправка из Индии',
      trackParcel: 'Отследить посылку',
      myOrders: 'Мои отправки',
      aboutUs: 'О нас',
      login: 'Войти',
      account: 'Профиль',
      admin: 'Логистика (Админ)',
      cart: 'Корзина',
      requestProduct: 'Запросить товар',
      supportChat: 'Чат 24/7',
    },
    hero: {
      regionTag: 'Индия → Россия · Общие партии по вузам без очередей на почте',
      headline: 'Отправьте что угодно из Индии прямо в общежитие в России.',
      subtitle:
        'Родители отправляют домашние посылки, одежду, масалы, посуду и аптечку на наш склад в Индии — или студенты присылают ссылки на индийские магазины. Мы объединяем грузы по вузам РФ и доставляем до двери.',
      sendParcelCta: 'Отправить посылку из Индии',
      buyViaLinkCta: 'Купить по ссылке / Запросить',
      shopNow: 'Готовый каталог',
      requestProduct: 'Запросить товар',
      statUniversities: 'Общие партии по вузам',
      statDelivery: 'Без очередей на почте',
      statAuthenticity: 'Склад в Индии → Общежитие',
      statCurrency: 'Чат 24/7 для студентов и родителей',
    },
    sections: {
      shopByCategory: 'Категории товаров',
      bestSellers: 'Хиты продаж',
      popularMasalas: 'Популярные индийские масалы',
      dailyEssentials: 'Товары на каждый день',
      recentlyAdded: 'Недавно добавленные',
      popularAmongStudents: 'Выбор индийских студентов',
      howItWorks: 'Как работает сборная доставка Индия → Россия',
      universitiesWeServe: 'Университеты, куда мы доставляем',
      testimonials: 'Отзывы студентов и родителей',
      cantFind: 'Расскажите, что вам нужно',
      cantFindSub:
        'Пришлите ссылку с Amazon.in, Flipkart или Myntra либо закажите специи, посуду или безрецептурные средства — наша команда купит в Индии, объединит по вузу и привезёт в общежитие.',
      openRequestForm: 'Отправить ссылку / запрос',
      aboutTitle: 'Мы берём на себя всю логистику между Индией и Россией',
      aboutBody:
        'Ни родителям в Индии, ни студентам в России больше не нужно тратить время на почтовые отделения и таможенные бланки. Dhiresh принимает посылки от семей и онлайн-покупки на своих складах в Индии, формирует общие партии для каждого университета и доставляет прямо до общежитий.',
      expansionTitle: 'Запуск в России · Платформа для международного роста',
      expansionBody:
        'Доставка работает в Москве, Санкт-Петербурге, Казани, Курске, Волгограде, Новосибирске и Томске; следующими рынками станут Казахстан, Грузия, Германия и Польша.',
      contactUs: 'Поддержка 24/7 для студентов и родителей',
    },
    catalog: {
      searchPlaceholder: 'Поиск: куркума, басмати, скороварка, умывание с нимом...',
      allCategories: 'Все категории',
      sortPopular: 'Популярные',
      sortPriceLow: 'Сначала дешевле',
      sortPriceHigh: 'Сначала дороже',
      addToCart: 'В корзину',
      added: 'Добавлено',
      outOfStock: 'Нет в наличии',
      inStock: 'В наличии',
      selectWeight: 'Выберите вес',
      selectPack: 'Выберите фасовку',
      customGrams: 'Свой вес (г)',
      buyAgain: 'Повторить заказ',
      wishlistAdd: 'В избранное',
      wishlistSaved: 'Сохранено',
      medicineCompliance:
        'Соответствие законам РФ: представлены только разрешённые безрецептурные средства первой помощи и гигиены.',
    },
    cart: {
      title: 'Ваша корзина',
      empty: 'Корзина пуста',
      emptySub: 'Добавьте специи, крупы, посуду или товары первой необходимости.',
      browseCatalog: 'Смотреть каталог',
      subtotal: 'Сумма товаров',
      deliveryFee: 'Доставка',
      freeDeliveryNote: 'Бесплатная доставка активирована',
      discount: 'Скидка',
      total: 'Итого (₽)',
      minOrderWarning: 'Минимальная сумма заказа:',
      couponPlaceholder: 'Промокод (напр. STUDENT10)',
      apply: 'Применить',
      remove: 'Удалить',
      checkout: 'Оформить заказ',
      groupOrderToggle: 'Групповой заказ для комнаты / квартиры',
      flatmatesCount: 'Человек делят заказ',
      perStudentShare: 'Примерно на одного студента',
    },
  },
};
