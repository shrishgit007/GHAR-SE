import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { onAuthStateChanged, signInWithPopup, User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  ArrowRight,
  CheckCircle2,
  Globe2,
  Mail,
  MapPin,
  MessageCircle,
  MessageSquarePlus,
  PackageCheck,
  Search,
  ShieldCheck,
  Shirt,
  Sparkles,
  Stethoscope,
  Truck,
} from 'lucide-react';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAILS,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './firebase';
import { INITIAL_CATALOG, INITIAL_STORE_SETTINGS } from './data/catalog';
import { CATEGORY_META, UI_TEXT } from './data/i18n';
import { COUNTRY_MARKETS, RUSSIAN_UNIVERSITIES } from './data/markets';
import {
  DEFAULT_SITE_CONTENT,
  normalizeSiteContent,
  sanitizeSafeUrl,
} from './data/siteContent';
import {
  AdminSessionInfo,
  shouldPreferFirestoreSiteContent,
} from './utils/adminAuth';
import {
  CartItem,
  Coupon,
  DeliveryAddress,
  IndiaRussiaShipment,
  Language,
  Order,
  Product,
  ProductCategory,
  ProductRequest,
  ShipmentItemCategory,
  ShipmentServiceType,
  SiteContent,
  StoreSettings,
  StudentProfile,
} from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar, ActivePage } from './components/Navbar';
import { Hero } from './components/Hero';
import { ProductCard } from './components/ProductCard';
import { ProductModal } from './components/ProductModal';
import { ProductImage } from './components/ProductImage';
import { AuthModal } from './components/AuthModal';
import { AddressFormModal } from './components/AddressFormModal';
import { RequestProductModal } from './components/RequestProductModal';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutModal } from './components/CheckoutModal';
import { StudentDashboard } from './components/StudentDashboard';
import { AdminDashboard } from './components/AdminDashboard';
import { AdminLoginPage } from './components/AdminLoginPage';
import { SendFromIndiaFlow, SendFromIndiaModal } from './components/SendFromIndiaModal';
import { TrackParcelModal } from './components/TrackParcelModal';
import { SupportChatWidget } from './components/SupportChatWidget';

function getCategoryImageUrl(siteContent: SiteContent, cat: ProductCategory): string {
  const map: Record<ProductCategory, string> = {
    masalas: siteContent.catImageMasalas,
    groceries: siteContent.catImageGroceries,
    personal_care: siteContent.catImagePersonalCare,
    medicines: siteContent.catImageMedicines,
    utensils: siteContent.catImageUtensils,
    household: siteContent.catImageHousehold,
  };
  return sanitizeSafeUrl(map[cat], CATEGORY_META[cat].imageUrl);
}

function StorefrontApp() {
  const [lang, setLang] = useState<Language>('en');
  const [activePage, setActivePage] = useState<ActivePage>('home');
  const [selectedCountry, setSelectedCountry] = useState('RU');
  const [currentPath, setCurrentPath] = useState<string>(() => {
    if (typeof window === 'undefined') return '/';
    const isStandalone =
      window.matchMedia?.('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    if (isStandalone && window.location.pathname === '/') {
      window.history.replaceState(null, '', '/admin');
      return '/admin';
    }
    return window.location.pathname;
  });
  // Admin Bearer session stored strictly in React JS memory (never localStorage/sessionStorage)
  const [adminSession, setAdminSession] = useState<AdminSessionInfo | null>(null);
  const [adminInitialTab, setAdminInitialTab] = useState<'overview' | 'admin_accounts'>('overview');
  const [siteContent, setSiteContent] = useState<SiteContent>(DEFAULT_SITE_CONTENT);
  const serverSiteUpdatedAtIsoRef = useRef<string | undefined>(undefined);

  // Auth & Profile state
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [studentProfile, setStudentProfile] = useState<StudentProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [addresses, setAddresses] = useState<DeliveryAddress[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [shipments, setShipments] = useState<IndiaRussiaShipment[]>([]);
  const [requests, setRequests] = useState<ProductRequest[]>([]);

  // Catalog & Settings
  const [products, setProducts] = useState<Product[]>(INITIAL_CATALOG);
  const [settings, setSettings] = useState<StoreSettings>(INITIAL_STORE_SETTINGS);

  // Catalog Filtering
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<ProductCategory | 'ALL'>('ALL');
  const [sortBy, setSortBy] = useState<'popular' | 'price_asc' | 'price_desc'>('popular');
  const [homeSpotlightTab, setHomeSpotlightTab] = useState<
    'popular_students' | 'masalas' | 'daily' | 'recent'
  >('popular_students');

  // Cart State (persisted in localStorage)
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem('gharse_cart_v1');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [isBulkOrder, setIsBulkOrder] = useState(false);
  const [flatmatesCount, setFlatmatesCount] = useState(3);

  // Modals & Drawers
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register' | 'complete_profile'>('login');
  const [addressModalOpen, setAddressModalOpen] = useState(false);
  const [editingAddress, setEditingAddress] = useState<DeliveryAddress | null>(null);
  const [requestModalOpen, setRequestModalOpen] = useState(false);
  const [recentOrderBanner, setRecentOrderBanner] = useState<Order | null>(null);

  // India-to-Russia Shipments, Tracking & Live Chat state
  const [sendModalOpen, setSendModalOpen] = useState(false);
  const [sendPresetService, setSendPresetService] = useState<ShipmentServiceType>('family_parcel_dropoff');
  const [sendPresetCategory, setSendPresetCategory] = useState<ShipmentItemCategory>('mixed_care_package');
  const [trackModalOpen, setTrackModalOpen] = useState(false);
  const [trackInitialCode, setTrackInitialCode] = useState('');
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInitialRole, setChatInitialRole] = useState<'student' | 'parent'>('student');
  const [chatInitialTopic, setChatInitialTopic] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem('gharse_cart_v1', JSON.stringify(cart));
    } catch {
      // ignore storage quota
    }
  }, [cart]);

  // Load public catalog & settings from Firestore (fallback gracefully to starter data if unseeded)
  const loadCatalog = useCallback(async () => {
    try {
      const snap = await getDocs(query(collection(db, 'products'), limit(150)));
      if (!snap.empty) {
        const loaded = snap.docs.map((d) => d.data() as Product).filter((p) => p.active !== false);
        if (loaded.length > 0) setProducts(loaded);
      }
    } catch {
      // Fallback to INITIAL_CATALOG if unseeded
    }
  }, []);

  const loadSettings = useCallback(async () => {
    try {
      const snap = await getDoc(doc(db, 'settings', 'store'));
      if (snap.exists()) {
        setSettings(snap.data() as StoreSettings);
      }
    } catch {
      // Fallback to INITIAL_STORE_SETTINGS
    }
  }, []);

  const navigatePath = useCallback((nextPath: string) => {
    if (typeof window !== 'undefined' && window.location.pathname !== nextPath) {
      window.history.pushState(null, '', nextPath);
    }
    setCurrentPath(nextPath);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setCurrentPath(window.location.pathname);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Scroll-reveal: fade sections up as they enter the viewport
  useLayoutEffect(() => {
    const els = Array.from(
      document.querySelectorAll<HTMLElement>('[data-reveal]:not([data-reveal-bound])')
    );
    if (els.length === 0) return;
    els.forEach((el) => {
      el.setAttribute('data-reveal-bound', '');
      el.classList.add('reveal');
      const delay = Number(el.dataset.revealDelay || 0);
      if (delay > 0) el.style.transitionDelay = `${delay}ms`;
    });
    if (!('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('reveal-visible'));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('reveal-visible');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -48px 0px' }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [activePage]);

  useEffect(() => {
    let active = true;
    const fetchServerSiteContent = async () => {
      try {
        const res = await fetch('/api/site-content');
        if (!res.ok) return;
        const data = (await res.json()) as {
          content?: (Partial<SiteContent> & { updatedAtIso?: string }) | null;
        };
        if (active && data.content) {
          serverSiteUpdatedAtIsoRef.current =
            typeof data.content.updatedAtIso === 'string'
              ? data.content.updatedAtIso
              : undefined;
          setSiteContent(normalizeSiteContent(data.content));
        }
      } catch {
        // Fallback cleanly to Firestore or defaults
      }
    };
    fetchServerSiteContent();

    const unsub = onSnapshot(
      doc(db, 'site_content', 'main'),
      (snap) => {
        if (active && snap.exists()) {
          const data = snap.data() as Partial<SiteContent> & {
            updatedAt?: { toMillis?: () => number };
            updatedAtIso?: string;
          };
          const firestoreMs =
            typeof data.updatedAt?.toMillis === 'function'
              ? data.updatedAt.toMillis()
              : typeof data.updatedAtIso === 'string'
              ? Date.parse(data.updatedAtIso)
              : undefined;
          if (
            shouldPreferFirestoreSiteContent(
              serverSiteUpdatedAtIsoRef.current,
              firestoreMs
            )
          ) {
            setSiteContent(normalizeSiteContent(data));
          }
        }
      },
      () => {
        // Ignore if uncreated yet
      }
    );

    return () => {
      active = false;
      unsub();
    };
  }, []);

  useEffect(() => {
    loadCatalog();
    loadSettings();
  }, [loadCatalog, loadSettings]);

  // Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      setAuthReady(true);

      if (!user) {
        setStudentProfile(null);
        setIsAdmin(false);
        setAddresses([]);
        setOrders([]);
        setShipments([]);
        setRequests([]);
        return;
      }

      // Check admin status cleanly (email-verified admins only per rules)
      const emailVerified = user.emailVerified;
      const phoneVerified = Boolean(user.phoneNumber);
      const verified = emailVerified || phoneVerified;

      if (
        emailVerified &&
        user.email &&
        BOOTSTRAPPED_ADMIN_EMAILS.includes(user.email.toLowerCase())
      ) {
        setIsAdmin(true);
      } else if (emailVerified) {
        try {
          const adminSnap = await getDoc(doc(db, 'admins', user.uid));
          setIsAdmin(adminSnap.exists());
        } catch {
          setIsAdmin(false);
        }
      } else {
        setIsAdmin(false);
      }

      if (!verified) return;

      // Load student/parent profile
      try {
        const profileRef = doc(db, 'students', user.uid);
        const profileSnap = await getDoc(profileRef);
        if (profileSnap.exists()) {
          setStudentProfile(profileSnap.data() as StudentProfile);
        } else {
          // Check if a pending profile draft exists from Email/Password registration
          const draftRaw = localStorage.getItem(`gharse_pending_profile_${user.uid}`);
          if (draftRaw) {
            const draft = JSON.parse(draftRaw);
            const code = `${(draft.fullName || 'GHAR').replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0, 4)}${user.uid.slice(0, 4).toUpperCase()}`;
            const newProfile: StudentProfile = {
              uid: user.uid,
              fullName: draft.fullName || user.displayName || 'Customer',
              email: user.email || '',
              mobile: draft.mobile || user.phoneNumber || '',
              country: draft.country || 'Russia',
              city: draft.city || 'Moscow',
              university: draft.university || RUSSIAN_UNIVERSITIES[0].name,
              studentId: draft.studentId || '',
              accommodationType: draft.accommodationType || 'Hostel',
              accommodationName: draft.accommodationName || 'University Hostel',
              accountType: draft.accountType || 'student',
              role: 'student',
              referralCode: code,
              referredBy: draft.referredBy || '',
              wishlist: [],
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            };
            await setDoc(profileRef, newProfile);
            localStorage.removeItem(`gharse_pending_profile_${user.uid}`);
            setStudentProfile(newProfile);
          } else {
            setStudentProfile(null);
          }
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `students/${user.uid}`);
      }
    });

    return unsubscribe;
  }, []);

  // Live Firestore subscriptions gated strictly on authReady && verified uid
  const verifiedUid =
    authReady && currentUser && (currentUser.emailVerified || currentUser.phoneNumber)
      ? currentUser.uid
      : null;

  useEffect(() => {
    if (!verifiedUid) return;
    const path = `students/${verifiedUid}/addresses`;
    const q = query(collection(db, 'students', verifiedUid, 'addresses'), limit(25));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setAddresses(snap.docs.map((d) => d.data() as DeliveryAddress));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, path)
    );
    return unsub;
  }, [verifiedUid]);

  useEffect(() => {
    if (!verifiedUid) return;
    const path = 'orders';
    const q = query(
      collection(db, path),
      where('userId', '==', verifiedUid),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setOrders(snap.docs.map((d) => d.data() as Order));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, path)
    );
    return unsub;
  }, [verifiedUid]);

  useEffect(() => {
    if (!verifiedUid) return;
    const path = 'product_requests';
    const q = query(
      collection(db, path),
      where('userId', '==', verifiedUid),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setRequests(snap.docs.map((d) => d.data() as ProductRequest));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, path)
    );
    return unsub;
  }, [verifiedUid]);

  useEffect(() => {
    if (!verifiedUid) return;
    const path = 'shipments';
    const q = query(
      collection(db, path),
      where('userId', '==', verifiedUid),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setShipments(snap.docs.map((d) => d.data() as IndiaRussiaShipment));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, path)
    );
    return unsub;
  }, [verifiedUid]);

  const handleAddToCart = (
    product: Product,
    variantLabel: string,
    variantLabelRu: string,
    unitPriceRub: number,
    quantity: number,
    isCustomWeight?: boolean,
    customGrams?: number
  ) => {
    const cartKey = `${product.id}__${variantLabel}`;
    setCart((prev) => {
      const existing = prev.find((i) => i.cartKey === cartKey);
      if (existing) {
        return prev.map((i) =>
          i.cartKey === cartKey ? { ...i, quantity: Math.min(30, i.quantity + quantity) } : i
        );
      }
      return [
        ...prev,
        {
          cartKey,
          productId: product.id,
          name: product.name,
          nameRu: product.nameRu,
          brand: product.brand,
          category: product.category,
          variantLabel,
          variantLabelRu,
          unitPriceRub,
          quantity,
          imageUrl: product.imageUrl,
          isCustomWeight,
          customGrams,
        },
      ];
    });
  };

  const handleUpdateCartQty = (cartKey: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.cartKey === cartKey ? { ...item, quantity: item.quantity + delta } : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveCartItem = (cartKey: string) => {
    setCart((prev) => prev.filter((item) => item.cartKey !== cartKey));
  };

  const handleToggleWishlist = async (productId: string) => {
    if (!currentUser || (!currentUser.emailVerified && !currentUser.phoneNumber) || !studentProfile) {
      setAuthModalMode(currentUser && !studentProfile ? 'complete_profile' : 'login');
      setAuthModalOpen(true);
      return;
    }
    const currentList = studentProfile.wishlist || [];
    const nextList = currentList.includes(productId)
      ? currentList.filter((id) => id !== productId)
      : [...currentList, productId].slice(0, 50);

    try {
      await updateDoc(doc(db, 'students', currentUser.uid), {
        wishlist: nextList,
        updatedAt: serverTimestamp(),
      });
      setStudentProfile({ ...studentProfile, wishlist: nextList });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `students/${currentUser.uid}`);
    }
  };

  const handleBuyAgain = (order: Order) => {
    order.items.forEach((item) => {
      const prod = products.find((p) => p.id === item.productId);
      if (prod) {
        handleAddToCart(
          prod,
          item.variantLabel,
          item.variantLabel,
          item.unitPriceRub,
          item.quantity
        );
      }
    });
    setCartOpen(true);
  };

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (selectedCategory !== 'ALL' && p.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.nameRu.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
      );
    });
    if (sortBy === 'price_asc') return [...list].sort((a, b) => a.basePriceRub - b.basePriceRub);
    if (sortBy === 'price_desc') return [...list].sort((a, b) => b.basePriceRub - a.basePriceRub);
    return [...list].sort((a, b) => (b.popular ? 1 : 0) - (a.popular ? 1 : 0) || b.rating - a.rating);
  }, [products, selectedCategory, searchQuery, sortBy]);

  const spotlightProducts = useMemo(() => {
    if (homeSpotlightTab === 'popular_students') return products.filter((p) => p.popular).slice(0, 6);
    if (homeSpotlightTab === 'masalas') return products.filter((p) => p.category === 'masalas').slice(0, 6);
    if (homeSpotlightTab === 'daily') {
      return products
        .filter((p) => p.category === 'groceries' || p.category === 'household' || p.category === 'personal_care')
        .slice(0, 6);
    }
    return products.filter((p) => p.recentlyAdded).slice(0, 6);
  }, [products, homeSpotlightTab]);

  const t = UI_TEXT[lang];
  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0);
  const defaultAddress = addresses.find((a) => a.isDefault) || addresses[0];
  const defaultAddressText = defaultAddress
    ? `${defaultAddress.accommodationName}, Bldg ${defaultAddress.buildingNumber}, ${defaultAddress.streetName}, ${defaultAddress.apartmentOrRoom}, ${defaultAddress.city}`
    : '';

  const openSendFlow = (
    service: ShipmentServiceType = 'family_parcel_dropoff',
    category: ShipmentItemCategory = 'mixed_care_package'
  ) => {
    setSendPresetService(service);
    setSendPresetCategory(category);
    setSendModalOpen(true);
  };

  const openChat = (role: 'student' | 'parent' = 'student', topic = '') => {
    setChatInitialRole(role);
    setChatInitialTopic(topic);
    setChatOpen(true);
  };

  const isAdminRoute =
    currentPath === '/admin' || currentPath.startsWith('/admin/');

  const handleConnectFirebaseAdmin = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch {
      // User cancelled or popup blocked
    }
  };

  if (isAdminRoute) {
    if (!adminSession) {
      return (
        <AdminLoginPage
          onAuthenticated={(session, options) => {
            setAdminInitialTab(options?.openAccountsTab ? 'admin_accounts' : 'overview');
            setAdminSession(session);
          }}
          onBackToStorefront={() => navigatePath('/')}
        />
      );
    }

    return (
      <div className="min-h-screen bg-slate-50 text-slate-900">
        <AdminDashboard
          products={products}
          settings={settings}
          siteContent={siteContent}
          adminBearerToken={adminSession.token}
          adminSession={adminSession}
          initialTab={adminInitialTab}
          isFirebaseAdmin={isAdmin}
          onUpdateSiteContent={(next) => {
            serverSiteUpdatedAtIsoRef.current = new Date().toISOString();
            setSiteContent(next);
          }}
          onUpdateAdminSession={(next) => setAdminSession(next)}
          onConnectFirebaseAdmin={handleConnectFirebaseAdmin}
          onExitToStorefront={() => navigatePath('/')}
          onAdminLogout={() => {
            setAdminSession(null);
          }}
          onRefreshCatalog={loadCatalog}
          onRefreshSettings={loadSettings}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900">
      {siteContent.announcementEnabled && (
        <div className="bg-slate-900 text-white px-4 py-2 text-center text-xs font-medium border-b border-slate-800">
          {lang === 'ru' ? siteContent.announcementTextRu : siteContent.announcementTextEn}
        </div>
      )}

      <Navbar
        lang={lang}
        onToggleLang={setLang}
        activePage={activePage}
        onNavigate={setActivePage}
        onOpenTrackParcel={() => setTrackModalOpen(true)}
        cartCount={cartCount}
        onOpenCart={() => setCartOpen(true)}
        onOpenAuth={() => {
          setAuthModalMode(currentUser && !studentProfile ? 'complete_profile' : 'login');
          setAuthModalOpen(true);
        }}
        userContactLabel={currentUser?.email || currentUser?.phoneNumber || null}
        studentProfile={studentProfile}
        showAdminShortcut={Boolean(adminSession)}
        onOpenAdminRoute={() => navigatePath('/admin')}
      />

      {/* Order Placed Confirmation Strip */}
      {recentOrderBanner && (
        <div className="bg-emerald-700 text-white px-4 py-3 text-xs sm:text-sm">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                Order <strong>#{recentOrderBanner.orderNumber}</strong> received ({recentOrderBanner.totalRub.toLocaleString('en-US')} ₽) — scheduled for {recentOrderBanner.deliveryDate}.
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setActivePage('orders');
                setRecentOrderBanner(null);
              }}
              className="underline font-semibold"
            >
              Track Order
            </button>
          </div>
        </div>
      )}

      {/* Email Verification Prompt if logged in via Email/Password without verification */}
      {currentUser && !currentUser.emailVerified && !currentUser.phoneNumber && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2.5 text-xs text-amber-900">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
            <span>
              Your account ({currentUser.email}) needs email verification before sending parcels or placing orders.
            </span>
            <button
              type="button"
              onClick={() => {
                setAuthModalMode('register');
                setAuthModalOpen(true);
              }}
              className="font-semibold underline"
            >
              Verify Email
            </button>
          </div>
        </div>
      )}

      <main className="flex-1">
        {/* HOME PAGE */}
        {activePage === 'home' && (
          <>
            <Hero
              lang={lang}
              siteContent={siteContent}
              onSendFromIndia={() => openSendFlow('family_parcel_dropoff', 'mixed_care_package')}
              onBuyViaLink={() => openSendFlow('assisted_purchase_link', 'mixed_care_package')}
              onShopNow={() => setActivePage('shop')}
              onTrackParcel={() => setTrackModalOpen(true)}
              onOpenChat={() => openChat('parent', 'How India-Russia Bulk Delivery Works')}
            />

            {/* Market & Search Toolbar */}
            <section className="bg-slate-50 border-b border-slate-200">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-col md:flex-row items-stretch md:items-center gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      if (e.target.value.trim()) setActivePage('shop');
                    }}
                    placeholder={t.catalog.searchPlaceholder}
                    className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-2 focus:outline-orange-600"
                  />
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Globe2 className="w-4 h-4 text-slate-500" />
                  <select
                    aria-label="Delivery Country Market"
                    value={selectedCountry}
                    onChange={(e) => setSelectedCountry(e.target.value)}
                    className="px-3 py-2.5 text-xs font-semibold bg-white border border-slate-300 rounded-lg"
                  >
                    {COUNTRY_MARKETS.map((m) => (
                      <option key={m.code} value={m.code} disabled={!m.active}>
                        {lang === 'ru' ? m.nameRu : m.name} ({m.currencySymbol}){' '}
                        {m.active ? '— Live' : '— Expanding Next'}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </section>

            {/* Dedicated India -> Russia Logistics & Specialized Pathways */}
            {siteContent.showPathwaysSection && (
              <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-12">
                <div data-reveal className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
                  <div>
                    <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
                      {lang === 'ru' ? siteContent.pathwaysTitleRu : siteContent.pathwaysTitleEn}
                    </h2>
                    <p className="text-sm text-slate-500 mt-1">
                      {lang === 'ru'
                        ? siteContent.pathwaysSubtitleRu
                        : siteContent.pathwaysSubtitleEn}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openChat('parent', 'Explain how India hub and university bulk works')}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-orange-700 hover:text-orange-800 whitespace-nowrap"
                  >
                    <MessageCircle className="w-4 h-4" />
                    {lang === 'ru' ? 'Чат с родителями и студентами 24/7' : 'Parents & Students 24/7 Chat'}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                  <button
                    type="button"
                    onClick={() => openSendFlow('family_parcel_dropoff', 'mixed_care_package')}
                    data-reveal
                    className="text-left bg-white border border-slate-200 hover:border-orange-500 rounded-xl p-5 space-y-2.5 transition-all hover:-translate-y-0.5 hover:shadow-sm"
                  >
                    <div className="w-10 h-10 rounded-lg bg-orange-50 text-orange-600 flex items-center justify-center">
                      <PackageCheck className="w-5 h-5" />
                    </div>
                    <h3 className="text-sm font-bold text-slate-900">
                      {lang === 'ru' ? 'Посылка от родителей в Индии' : 'Family Parcel to India Hub'}
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Parents ship home-packed items directly to our Mumbai, Delhi, or Kochi hubs — zero Russia post office queues.
                    </p>
                    <div className="text-xs font-semibold text-orange-700 inline-flex items-center gap-1 pt-1">
                      Send parcel <ArrowRight className="w-3.5 h-3.5" />
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => openSendFlow('clothes_online_order', 'clothes')}
                    data-reveal
                    data-reveal-delay={70}
                    className="text-left bg-white border border-slate-200 hover:border-orange-500 rounded-xl p-5 space-y-2.5 transition-all hover:-translate-y-0.5 hover:shadow-sm"
                  >
                    <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-900 flex items-center justify-center">
                      <Shirt className="w-5 h-5" />
                    </div>
                    <h3 className="text-sm font-bold text-slate-900">
                      {lang === 'ru' ? 'Одежда и ссылки (Amazon / Myntra)' : 'Clothes & Online Shopping Links'}
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Families send winter wear or ethnic clothes, or students paste Amazon.in, Flipkart &amp; Myntra links for us to buy.
                    </p>
                    <div className="text-xs font-semibold text-slate-900 inline-flex items-center gap-1 pt-1">
                      Submit links <ArrowRight className="w-3.5 h-3.5" />
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => openSendFlow('assisted_purchase_link', 'masalas')}
                    data-reveal
                    data-reveal-delay={140}
                    className="text-left bg-white border border-slate-200 hover:border-orange-500 rounded-xl p-5 space-y-2.5 transition-all hover:-translate-y-0.5 hover:shadow-sm"
                  >
                    <div className="w-10 h-10 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center">
                      <Sparkles className="w-5 h-5" />
                    </div>
                    <h3 className="text-sm font-bold text-slate-900">
                      {lang === 'ru' ? 'Масалы и кухонная утварь' : 'Dedicated Masalas & Utensils'}
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Order authentic regional spice blends, homemade pickles, Hawkins cookers, kadai, tawa &amp; tiffin sets from India.
                    </p>
                    <div className="text-xs font-semibold text-orange-700 inline-flex items-center gap-1 pt-1">
                      Order spices &amp; cookware <ArrowRight className="w-3.5 h-3.5" />
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => openSendFlow('assisted_purchase_link', 'medicine_toiletries')}
                    data-reveal
                    data-reveal-delay={210}
                    className="text-left bg-white border border-slate-200 hover:border-emerald-600 rounded-xl p-5 space-y-2.5 transition-all hover:-translate-y-0.5 hover:shadow-sm"
                  >
                    <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
                      <Stethoscope className="w-5 h-5" />
                    </div>
                    <h3 className="text-sm font-bold text-slate-900">
                      {lang === 'ru' ? 'Аптечка и личная гигиена' : 'Medicine & Toiletries Care'}
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Legally permitted OTC wellness kits, first-aid supplies, herbal hair oils &amp; toiletries shipped safely to campus.
                    </p>
                    <div className="text-xs font-semibold text-emerald-700 inline-flex items-center gap-1 pt-1">
                      Send care request <ArrowRight className="w-3.5 h-3.5" />
                    </div>
                  </button>
                </div>
              </section>
            )}

            {/* Shop by Category */}
            {siteContent.showCategoriesSection && (
              <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-16">
                <div data-reveal className="flex items-end justify-between mb-8">
                  <div>
                    <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
                      {lang === 'ru'
                        ? siteContent.categoriesTitleRu
                        : siteContent.categoriesTitleEn}
                    </h2>
                    <p className="text-sm text-slate-500 mt-1">
                      {lang === 'ru'
                        ? 'Специи, крупы, личный уход, аптечка и посуда для общежития'
                        : 'Authentic spices, pantry staples, OTC first-aid, cookware & daily essentials'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCategory('ALL');
                      setActivePage('shop');
                    }}
                    className="text-sm font-semibold text-orange-700 hover:text-orange-800 inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    {lang === 'ru' ? 'Весь каталог' : 'View all'}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {(Object.keys(CATEGORY_META) as ProductCategory[]).map((catKey, catIdx) => {
                    const meta = CATEGORY_META[catKey];
                    const count = products.filter((p) => p.category === catKey).length;
                    return (
                      <button
                        key={catKey}
                        type="button"
                        onClick={() => {
                          setSelectedCategory(catKey);
                          setActivePage('shop');
                        }}
                        data-reveal
                        data-reveal-delay={(catIdx % 3) * 70}
                        className="group text-left bg-white border border-slate-200 rounded-xl overflow-hidden hover:shadow-md transition-all duration-200 hover:-translate-y-0.5 flex flex-col"
                      >
                        <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100 border-b border-slate-100">
                          <ProductImage
                            src={getCategoryImageUrl(siteContent, catKey)}
                            alt={lang === 'ru' ? meta.ru : meta.en}
                            category={catKey}
                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                          />
                        </div>
                        <div className="p-4">
                          <div className="text-xs text-slate-500 font-mono tabular-nums mb-1">
                            {count} items
                          </div>
                          <h3 className="text-base font-bold text-slate-900">
                            {lang === 'ru' ? meta.ru : meta.en}
                          </h3>
                          <p className="text-xs text-slate-600 mt-1">
                            {lang === 'ru' ? meta.subtitleRu : meta.subtitleEn}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Curated Collections Switcher: Popular / Masalas / Daily / Recently Added */}
            {siteContent.showSpotlightSection && (
              <section className="bg-slate-50 border-y border-slate-200 py-12 lg:py-16">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
                  <div data-reveal className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
                      {homeSpotlightTab === 'popular_students'
                        ? t.sections.popularAmongStudents
                        : homeSpotlightTab === 'masalas'
                        ? t.sections.popularMasalas
                        : homeSpotlightTab === 'daily'
                        ? t.sections.dailyEssentials
                        : t.sections.recentlyAdded}
                    </h2>

                    <div className="flex flex-wrap gap-1.5 p-1 bg-white rounded-xl border border-slate-200 w-fit">
                      {[
                        { id: 'popular_students', label: t.sections.popularAmongStudents },
                        { id: 'masalas', label: t.sections.popularMasalas },
                        { id: 'daily', label: t.sections.dailyEssentials },
                        { id: 'recent', label: t.sections.recentlyAdded },
                      ].map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setHomeSpotlightTab(tab.id as typeof homeSpotlightTab)}
                          className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                            homeSpotlightTab === tab.id
                              ? 'bg-slate-900 text-white'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div data-reveal className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {spotlightProducts.map((product) => (
                      <ProductCard
                        key={product.id}
                        product={product}
                        lang={lang}
                        isWishlisted={Boolean(studentProfile?.wishlist?.includes(product.id))}
                        onToggleWishlist={handleToggleWishlist}
                        onSelectProduct={setSelectedProduct}
                        onAddToCart={handleAddToCart}
                      />
                    ))}
                  </div>

                  <div className="text-center pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategory('ALL');
                        setActivePage('shop');
                      }}
                      className="inline-flex items-center gap-2 px-6 py-3 bg-slate-900 text-white text-sm font-semibold rounded-lg hover:bg-slate-800"
                    >
                      {lang === 'ru'
                        ? `Смотреть все товары (${products.length})`
                        : `Explore Full Catalog (${products.length} Products)`}
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </section>
            )}

            {/* Tell Us What You Need Section */}
            {siteContent.showRequestBannerSection && (
              <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-16">
                <div
                  data-reveal
                  className="bg-slate-900 text-white rounded-2xl p-8 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6"
                >
                  <div className="max-w-2xl space-y-2">
                    <p className="text-xs font-semibold text-orange-400">
                      Custom Student Sourcing · Weight &amp; Photo Requests
                    </p>
                    <h2 className="text-2xl sm:text-3xl font-bold text-balance">
                      {lang === 'ru'
                        ? siteContent.requestBannerTitleRu
                        : siteContent.requestBannerTitleEn}
                    </h2>
                    <p className="text-sm text-slate-300 leading-relaxed">
                      {lang === 'ru'
                        ? siteContent.requestBannerSubtitleRu
                        : siteContent.requestBannerSubtitleEn}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRequestModalOpen(true)}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-orange-600 hover:bg-orange-700 text-white text-sm font-semibold rounded-lg shrink-0 whitespace-nowrap min-h-[44px]"
                  >
                    <MessageSquarePlus className="w-4 h-4" />
                    {t.sections.openRequestForm}
                  </button>
                </div>
              </section>
            )}

            {/* How It Works + Universities We Serve */}
            {(siteContent.showHowItWorksSection ||
              siteContent.showUniversitiesSection ||
              siteContent.showTestimonialsSection) && (
              <section className="bg-slate-50 border-t border-slate-200 py-12 lg:py-16">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-14">
                  {/* How It Works */}
                  {siteContent.showHowItWorksSection && (
                    <div>
                      <h2
                        data-reveal
                        className="text-2xl font-bold text-slate-900 mb-6"
                      >
                        {lang === 'ru'
                          ? siteContent.howItWorksTitleRu
                          : siteContent.howItWorksTitleEn}
                      </h2>
                      <div data-reveal className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
                          <div className="text-xs font-mono font-bold text-orange-700">01</div>
                          <h3 className="text-base font-bold text-slate-900">
                            {siteContent.step1Title}
                          </h3>
                          <p className="text-xs text-slate-600 leading-relaxed">
                            {siteContent.step1Body}
                          </p>
                        </div>
                        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
                          <div className="text-xs font-mono font-bold text-orange-700">02</div>
                          <h3 className="text-base font-bold text-slate-900">
                            {siteContent.step2Title}
                          </h3>
                          <p className="text-xs text-slate-600 leading-relaxed">
                            {siteContent.step2Body}
                          </p>
                        </div>
                        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
                          <div className="text-xs font-mono font-bold text-orange-700">03</div>
                          <h3 className="text-base font-bold text-slate-900">
                            {siteContent.step3Title}
                          </h3>
                          <p className="text-xs text-slate-600 leading-relaxed">
                            {siteContent.step3Body}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Universities We Serve */}
                  {siteContent.showUniversitiesSection && (
                    <div>
                      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-6">
                        <div data-reveal>
                          <h2 className="text-2xl font-bold text-slate-900">
                            {t.sections.universitiesWeServe}
                          </h2>
                          <p className="text-xs text-slate-500 mt-1">
                            Organized campus delivery routes across major medical &amp; federal universities in Russia
                          </p>
                        </div>
                      </div>
                      <div data-reveal className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        {RUSSIAN_UNIVERSITIES.slice(0, 12).map((uni) => (
                          <div
                            key={uni.id}
                            className="bg-white border border-slate-200 rounded-xl p-4 space-y-1"
                          >
                            <div className="text-xs font-medium text-orange-700 flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5" />
                              {uni.city}
                            </div>
                            <div className="text-sm font-bold text-slate-900">{uni.shortName}</div>
                            <div className="text-xs text-slate-500 line-clamp-2">
                              {uni.hostelsCovered.join(' · ')}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Student Testimonials */}
                  {siteContent.showTestimonialsSection && siteContent.testimonials.length > 0 && (
                    <div>
                      <h2 data-reveal className="text-2xl font-bold text-slate-900 mb-6">{t.sections.testimonials}</h2>
                      <div data-reveal className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        {siteContent.testimonials.map((item, idx) => (
                          <blockquote
                            key={`${item.name}-${idx}`}
                            className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-4"
                          >
                            <p className="text-sm text-slate-700 leading-relaxed">&ldquo;{item.quote}&rdquo;</p>
                            <footer>
                              <div className="text-sm font-bold text-slate-900">{item.name}</div>
                              <div className="text-xs text-slate-500">{item.role}</div>
                            </footer>
                          </blockquote>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </section>
            )}
          </>
        )}

        {/* DEDICATED SEND FROM INDIA PAGE */}
        {activePage === 'send' && (
          <section className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-orange-700 uppercase tracking-wider">
                  India → Russia Student &amp; Family Logistics
                </p>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
                  {lang === 'ru'
                    ? 'Отправка посылок из Индии и покупки по ссылкам'
                    : 'Send Family Parcels or Indian Shopping Links to Russia'}
                </h1>
              </div>
              <button
                type="button"
                onClick={() => setTrackModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-900 text-xs font-semibold rounded-lg shrink-0"
              >
                <Search className="w-3.5 h-3.5" />
                {lang === 'ru' ? 'Отследить код посылки' : 'Track Existing Code'}
              </button>
            </div>

            <SendFromIndiaFlow
              lang={lang}
              currentUser={currentUser}
              studentProfile={studentProfile}
              defaultAddressText={defaultAddressText}
              initialServiceType={sendPresetService}
              initialCategory={sendPresetCategory}
              onRequireAuth={() => {
                setAuthModalMode('login');
                setAuthModalOpen(true);
              }}
              onShipmentCreated={() => {}}
              onOpenChat={(role, topic) => openChat(role, topic)}
            />
          </section>
        )}

        {/* SHOP & CATEGORIES PAGE */}
        {activePage === 'shop' && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                  {selectedCategory === 'ALL'
                    ? lang === 'ru'
                      ? 'Все индийские товары'
                      : 'All Indian Student Essentials'
                    : lang === 'ru'
                    ? CATEGORY_META[selectedCategory].ru
                    : CATEGORY_META[selectedCategory].en}
                </h1>
                <p className="text-xs text-slate-500 mt-1">
                  Showing {filteredProducts.length} items · Prices in Russian Rubles (RUB ₽)
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="relative w-full sm:w-64">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t.catalog.searchPlaceholder}
                    className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                  />
                </div>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                  className="px-3 py-2 text-xs font-semibold bg-white border border-slate-300 rounded-lg"
                >
                  <option value="popular">{t.catalog.sortPopular}</option>
                  <option value="price_asc">{t.catalog.sortPriceLow}</option>
                  <option value="price_desc">{t.catalog.sortPriceHigh}</option>
                </select>
              </div>
            </div>

            {/* Category Filter Tabs */}
            <div className="flex flex-wrap gap-1.5 p-1 bg-slate-100 rounded-xl border border-slate-200 w-fit">
              <button
                type="button"
                onClick={() => setSelectedCategory('ALL')}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  selectedCategory === 'ALL' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                {t.catalog.allCategories}
              </button>
              {(Object.keys(CATEGORY_META) as ProductCategory[]).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                    selectedCategory === cat ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  {lang === 'ru' ? CATEGORY_META[cat].ru : CATEGORY_META[cat].en}
                </button>
              ))}
            </div>

            {selectedCategory === 'medicines' && (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-2.5 text-xs text-emerald-900">
                <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-700" />
                <span>{t.catalog.medicineCompliance}</span>
              </div>
            )}

            {filteredProducts.length === 0 ? (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-12 text-center space-y-3">
                <p className="text-sm font-semibold text-slate-800">
                  No products matched &ldquo;{searchQuery}&rdquo;
                </p>
                <button
                  type="button"
                  onClick={() => setRequestModalOpen(true)}
                  className="px-5 py-2.5 bg-orange-600 text-white text-xs font-semibold rounded-lg hover:bg-orange-700"
                >
                  Request This Product via Tell Us What You Need
                </button>
              </div>
            ) : (
              <div data-reveal className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    lang={lang}
                    isWishlisted={Boolean(studentProfile?.wishlist?.includes(product.id))}
                    onToggleWishlist={handleToggleWishlist}
                    onSelectProduct={setSelectedProduct}
                    onAddToCart={handleAddToCart}
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {/* MY SHIPMENTS & STUDENT DASHBOARD */}
        {activePage === 'orders' && (
          <StudentDashboard
            lang={lang}
            currentUser={currentUser}
            studentProfile={studentProfile}
            addresses={addresses}
            orders={orders}
            shipments={shipments}
            requests={requests}
            products={products}
            settings={settings}
            onOpenAuth={(mode = 'login') => {
              setAuthModalMode(mode);
              setAuthModalOpen(true);
            }}
            onAddAddress={() => {
              setEditingAddress(null);
              setAddressModalOpen(true);
            }}
            onEditAddress={(addr) => {
              setEditingAddress(addr);
              setAddressModalOpen(true);
            }}
            onBuyAgain={handleBuyAgain}
            onAddProductToCart={(p) =>
              handleAddToCart(p, p.variants[0].label, p.variants[0].labelRu, p.variants[0].priceRub, 1)
            }
            onToggleWishlist={handleToggleWishlist}
            onOpenRequestModal={() => setRequestModalOpen(true)}
            onOpenSendFromIndia={() => setActivePage('send')}
            onOpenSupportChat={(role, topic) => openChat(role, topic)}
          />
        )}

        {/* ABOUT US & EXPANSION */}
        {activePage === 'about' && (
          <section className="max-w-5xl mx-auto px-4 sm:px-6 py-12 space-y-10">
            <div className="space-y-4">
              <h1 className="text-3xl font-extrabold text-slate-900">
                {lang === 'ru' ? siteContent.aboutTitleRu : siteContent.aboutTitleEn}
              </h1>
              <p className="text-base text-slate-600 leading-relaxed">
                {lang === 'ru' ? siteContent.aboutBodyRu : siteContent.aboutBodyEn}
              </p>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 space-y-4">
              <h2 className="text-xl font-bold text-slate-900">{t.sections.expansionTitle}</h2>
              <p className="text-sm text-slate-600">{t.sections.expansionBody}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {COUNTRY_MARKETS.map((m) => (
                  <div key={m.code} className="bg-white border border-slate-200 rounded-xl p-4">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900">{m.name}</span>
                      <span className="font-mono text-xs text-slate-500">{m.currencyCode}</span>
                    </div>
                    <div className="text-xs text-emerald-700 font-semibold mt-1">
                      {m.active ? 'Live Operations' : 'Upcoming Hub'}
                    </div>
                    <div className="text-xs text-slate-500 mt-1">{m.cities.slice(0, 4).join(', ')}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
              <h2 className="text-lg font-bold text-slate-900">{t.sections.contactUs}</h2>
              <p className="text-sm text-slate-600">
                Need help with a hostel delivery slot, bulk flatmate order, or product sourcing request?
              </p>
              <div className="flex flex-wrap gap-3">
                <a
                  href={`https://wa.me/${settings.whatsappNumber.replace(/[^0-9]/g, '')}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-700 text-white text-xs font-semibold rounded-lg"
                >
                  <MessageCircle className="w-4 h-4" />
                  WhatsApp Support ({settings.whatsappNumber})
                </a>
                <a
                  href={`mailto:${settings.supportEmail}`}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-100 text-slate-900 text-xs font-semibold rounded-lg"
                >
                  <Mail className="w-4 h-4" />
                  {settings.supportEmail}
                </a>
              </div>
            </div>
          </section>
        )}
      </main>

      {/* Clean Footer */}
      <footer className="bg-slate-900 text-slate-300 border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 md:grid-cols-4 gap-8 text-xs">
          <div className="space-y-2">
            <div className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              Dhire<span className="text-orange-500">sh</span>
            </div>
            <p className="text-slate-400 leading-relaxed">
              {siteContent.footerDescription}
            </p>
          </div>
          <div className="space-y-2">
            <div className="font-bold text-white">Storefront</div>
            <button type="button" onClick={() => setActivePage('shop')} className="block hover:text-white">
              All Products
            </button>
            <button type="button" onClick={() => setRequestModalOpen(true)} className="block hover:text-white">
              Tell Us What You Need
            </button>
            <button type="button" onClick={() => setActivePage('orders')} className="block hover:text-white">
              Track My Orders
            </button>
            <button
              type="button"
              onClick={() => navigatePath('/admin')}
              className="block text-slate-400 hover:text-orange-400 transition-colors"
            >
              Admin Login
            </button>
          </div>
          <div className="space-y-2">
            <div className="font-bold text-white">Student Support</div>
            <a
              href={`https://wa.me/${settings.whatsappNumber.replace(/[^0-9]/g, '')}`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 hover:text-white"
            >
              <MessageCircle className="w-3.5 h-3.5 text-emerald-400" />
              WhatsApp: {settings.whatsappNumber}
            </a>
            <div className="flex items-center gap-1.5">
              <Truck className="w-3.5 h-3.5 text-orange-400" />
              Free hostel delivery over {settings.freeDeliveryThresholdRub} ₽
            </div>
          </div>
          <div className="space-y-2">
            <div className="font-bold text-white">Compliance &amp; Expansion</div>
            <p className="text-slate-400">
              Health category carries only legally permitted OTC items in Russia. No prescription drugs sold.
            </p>
            <p className="text-slate-500">Russia · Kazakhstan · Georgia · Germany · Poland</p>
          </div>
        </div>
        <div className="border-t border-slate-800 px-4 sm:px-6 py-4 text-center text-xs text-slate-500">
          © {new Date().getFullYear()} Dhiresh Student Essentials. All prices in Russian Rubles (RUB ₽).
        </div>
      </footer>

      {/* Modals & Drawers */}
      <ProductModal
        product={selectedProduct}
        lang={lang}
        isWishlisted={Boolean(selectedProduct && studentProfile?.wishlist?.includes(selectedProduct.id))}
        onClose={() => setSelectedProduct(null)}
        onToggleWishlist={handleToggleWishlist}
        onAddToCart={handleAddToCart}
      />

      <CartDrawer
        isOpen={cartOpen}
        lang={lang}
        items={cart}
        settings={settings}
        appliedCoupon={appliedCoupon}
        isBulkOrder={isBulkOrder}
        flatmatesCount={flatmatesCount}
        isSignedIn={Boolean(currentUser && (currentUser.emailVerified || currentUser.phoneNumber))}
        onToggleBulkOrder={setIsBulkOrder}
        onChangeFlatmatesCount={setFlatmatesCount}
        onApplyCoupon={setAppliedCoupon}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        onClose={() => setCartOpen(false)}
        onCheckout={() => {
          setCartOpen(false);
          setCheckoutOpen(true);
        }}
      />

      <CheckoutModal
        isOpen={checkoutOpen}
        lang={lang}
        currentUser={currentUser}
        studentProfile={studentProfile}
        addresses={addresses}
        items={cart}
        settings={settings}
        appliedCoupon={appliedCoupon}
        isBulkOrder={isBulkOrder}
        flatmatesCount={flatmatesCount}
        onClose={() => setCheckoutOpen(false)}
        onRequireAuth={() => {
          setCheckoutOpen(false);
          setAuthModalMode(currentUser && !studentProfile ? 'complete_profile' : 'login');
          setAuthModalOpen(true);
        }}
        onAddNewAddress={() => {
          setEditingAddress(null);
          setAddressModalOpen(true);
        }}
        onOrderCreated={(order) => {
          setCart([]);
          setAppliedCoupon(null);
          setCheckoutOpen(false);
          setRecentOrderBanner(order);
          setActivePage('orders');
        }}
      />

      <AuthModal
        isOpen={authModalOpen}
        lang={lang}
        currentUser={currentUser}
        existingProfile={studentProfile}
        initialMode={authModalMode}
        onClose={() => setAuthModalOpen(false)}
        onProfileSaved={(p) => setStudentProfile(p)}
      />

      {currentUser && (
        <AddressFormModal
          isOpen={addressModalOpen}
          userId={currentUser.uid}
          studentProfile={studentProfile}
          editingAddress={editingAddress}
          onClose={() => setAddressModalOpen(false)}
          onSaved={() => setAddressModalOpen(false)}
        />
      )}

      <RequestProductModal
        isOpen={requestModalOpen}
        lang={lang}
        currentUser={currentUser}
        studentProfile={studentProfile}
        defaultAddressText={defaultAddressText}
        onClose={() => setRequestModalOpen(false)}
        onRequireAuth={() => {
          setRequestModalOpen(false);
          setAuthModalMode('login');
          setAuthModalOpen(true);
        }}
        onSubmitted={() => {}}
      />

      <SendFromIndiaModal
        isOpen={sendModalOpen}
        onClose={() => setSendModalOpen(false)}
        lang={lang}
        currentUser={currentUser}
        studentProfile={studentProfile}
        defaultAddressText={defaultAddressText}
        initialServiceType={sendPresetService}
        initialCategory={sendPresetCategory}
        onRequireAuth={() => {
          setSendModalOpen(false);
          setAuthModalMode('login');
          setAuthModalOpen(true);
        }}
        onShipmentCreated={() => {}}
        onOpenChat={(role, topic) => {
          setSendModalOpen(false);
          openChat(role, topic);
        }}
      />

      <TrackParcelModal
        isOpen={trackModalOpen}
        lang={lang}
        initialCode={trackInitialCode}
        onClose={() => setTrackModalOpen(false)}
        onOpenMyShipments={() => setActivePage('orders')}
        onOpenChat={(topic) => openChat('student', topic)}
      />

      <SupportChatWidget
        isOpen={chatOpen}
        lang={lang}
        currentUser={currentUser}
        studentProfile={studentProfile}
        settings={settings}
        initialRole={chatInitialRole}
        initialTopic={chatInitialTopic}
        onToggle={setChatOpen}
        onRequireAuth={() => {
          setAuthModalMode('login');
          setAuthModalOpen(true);
        }}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StorefrontApp />
    </ErrorBoundary>
  );
}
