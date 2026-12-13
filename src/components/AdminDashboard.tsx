import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import {
  Building2,
  Database,
  Download,
  Edit3,
  ExternalLink,
  ImagePlus,
  Inbox,
  KeyRound,
  LayoutDashboard,
  LayoutTemplate,
  LogOut,
  Menu,
  MessageCircle,
  Package,
  Plane,
  Plus,
  RefreshCw,
  Search,
  Send,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType, storage } from '../firebase';
import { INITIAL_CATALOG, INITIAL_COUPONS, INITIAL_STORE_SETTINGS } from '../data/catalog';
import { CATEGORY_META } from '../data/i18n';
import { ACCOMMODATION_TYPES, SHIPMENT_STAGES } from '../data/markets';
import {
  Coupon,
  DeliveryAddress,
  IndiaRussiaShipment,
  Order,
  OrderStatus,
  PaymentStatus,
  Product,
  ProductCategory,
  ProductRequest,
  ProductRequestStatus,
  ShipmentPaymentStatus,
  ShipmentStatus,
  SiteContent,
  StoreSettings,
  StudentProfile,
  SupportMessage,
  SupportThread,
} from '../types';
import { ProductImage } from './ProductImage';
import { SiteContentEditor } from './SiteContentEditor';
import { OfflineIndicator, PWAInstallButton } from './AdminPWAStatus';
import {
  AdminAccountPublic,
  AdminSessionInfo,
  AdminSlot,
  isValidAdminUsername,
  normalizeAdminUsername,
  validateAdminPassword,
} from '../utils/adminAuth';
import {
  computeOpsCounters,
  extractTimestampMs,
  mergeOpsRecords,
  OpsStoreData,
} from '../utils/opsStore';

export type AdminTabId =
  | 'overview'
  | 'orders'
  | 'shipments'
  | 'inquiries'
  | 'students'
  | 'catalog'
  | 'site_editor'
  | 'settings'
  | 'admin_accounts';

interface AdminDashboardProps {
  products: Product[];
  settings: StoreSettings;
  siteContent: SiteContent;
  adminBearerToken: string | null;
  adminSession?: AdminSessionInfo | null;
  initialTab?: AdminTabId;
  isFirebaseAdmin: boolean;
  onUpdateSiteContent: (next: SiteContent) => void;
  onUpdateAdminSession?: (next: AdminSessionInfo) => void;
  onConnectFirebaseAdmin?: () => Promise<void>;
  onExitToStorefront?: () => void;
  onAdminLogout?: () => void;
  onRefreshCatalog: () => void;
  onRefreshSettings: () => void;
}

const SECTION_LABELS: Record<AdminTabId, string> = {
  overview: 'Overview',
  orders: 'Orders',
  shipments: 'India → Russia Shipments',
  inquiries: 'Customer Inquiries & Requests',
  students: 'Students & Universities',
  catalog: 'Products & Inventory',
  site_editor: 'Website Editor',
  settings: 'Settings & Coupons',
  admin_accounts: 'Admin Logins (2)',
};

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  products,
  settings,
  siteContent,
  adminBearerToken,
  adminSession,
  initialTab,
  isFirebaseAdmin,
  onUpdateSiteContent,
  onUpdateAdminSession,
  onConnectFirebaseAdmin,
  onExitToStorefront,
  onAdminLogout,
  onRefreshCatalog,
  onRefreshSettings,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTabId>(initialTab || 'overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Admin 1 / Admin 2 credentials state
  const [adminAccounts, setAdminAccounts] = useState<AdminAccountPublic[]>([]);
  const [accountsLoading, setAccountsLoading] = useState(false);
  const [accountDrafts, setAccountDrafts] = useState<
    Record<AdminSlot, { username: string; password: string }>
  >({
    admin1: { username: '', password: '' },
    admin2: { username: '', password: '' },
  });
  const [savingAccountSlot, setSavingAccountSlot] = useState<AdminSlot | null>(null);
  const [accountError, setAccountError] = useState('');

  // Server ops store (accessible to both Admin 1 and Admin 2 immediately)
  const [serverOrders, setServerOrders] = useState<Order[]>([]);
  const [serverShipments, setServerShipments] = useState<IndiaRussiaShipment[]>([]);
  const [serverRequests, setServerRequests] = useState<ProductRequest[]>([]);
  const [serverInquiries, setServerInquiries] = useState<SupportThread[]>([]);
  const [serverMessagesByThread, setServerMessagesByThread] = useState<
    Record<string, SupportMessage[]>
  >({});

  // Firestore ops store (active when isFirebaseAdmin is true)
  const [students, setStudents] = useState<StudentProfile[]>([]);
  const [fsOrders, setFsOrders] = useState<Order[]>([]);
  const [fsShipments, setFsShipments] = useState<IndiaRussiaShipment[]>([]);
  const [fsRequests, setFsRequests] = useState<ProductRequest[]>([]);
  const [fsSupportThreads, setFsSupportThreads] = useState<SupportThread[]>([]);
  const [fsThreadMessages, setFsThreadMessages] = useState<SupportMessage[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);

  const [loadingData, setLoadingData] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [statusBanner, setStatusBanner] = useState('');

  // Orders filter & search
  const [orderStatusFilter, setOrderStatusFilter] = useState('ALL');
  const [orderSearch, setOrderSearch] = useState('');

  // Shipments & Bulk Consolidation filters
  const [shipUniFilter, setShipUniFilter] = useState('ALL');
  const [shipStatusFilter, setShipStatusFilter] = useState('ALL');
  const [shipSearch, setShipSearch] = useState('');
  const [shipBatchDraft, setShipBatchDraft] = useState('RUS-BULK-01');
  const [shipEdits, setShipEdits] = useState<
    Record<
      string,
      {
        status: ShipmentStatus;
        paymentStatus: ShipmentPaymentStatus;
        actualWeightKg: number;
        shippingFeeRub: number;
        bulkBatchCode: string;
        adminNote: string;
      }
    >
  >({});

  // Unified Inquiries Hub state
  const [inquiryView, setInquiryView] = useState<'conversations' | 'requests'>('conversations');
  const [supportFilter, setSupportFilter] = useState<'ALL' | 'student' | 'parent' | 'open'>('ALL');
  const [inquirySearch, setInquirySearch] = useState('');
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [adminReplyText, setAdminReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  // Students filters
  const [filterUni, setFilterUni] = useState('ALL');
  const [filterCity, setFilterCity] = useState('ALL');
  const [filterAccommodation, setFilterAccommodation] = useState('ALL');
  const [inspectedStudentId, setInspectedStudentId] = useState<string | null>(null);
  const [inspectedAddresses, setInspectedAddresses] = useState<DeliveryAddress[]>([]);

  // Product editor state
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [showProductForm, setShowProductForm] = useState(false);
  const [pName, setPName] = useState('');
  const [pNameRu, setPNameRu] = useState('');
  const [pBrand, setPBrand] = useState('');
  const [pCategory, setPCategory] = useState<ProductCategory>('masalas');
  const [pDesc, setPDesc] = useState('');
  const [pDescRu, setPDescRu] = useState('');
  const [pPrice, setPPrice] = useState(250);
  const [pStock, setPStock] = useState(40);
  const [pUnit, setPUnit] = useState('250 g');
  const [pImageUrl, setPImageUrl] = useState('');
  const [pPackType, setPPackType] = useState<'weight' | 'packaged'>('weight');
  const [pPopular, setPPopular] = useState(false);
  const [pBestSeller, setPBestSeller] = useState(false);
  const [pRecentlyAdded, setPRecentlyAdded] = useState(true);

  // Settings form
  const [sDeliveryFee, setSDeliveryFee] = useState(settings.deliveryFeeRub);
  const [sFreeThreshold, setSFreeThreshold] = useState(settings.freeDeliveryThresholdRub);
  const [sMinOrder, setSMinOrder] = useState(settings.minOrderAmountRub);
  const [sStudentDisc, setSStudentDisc] = useState(settings.studentDiscountPercent);
  const [sReferralDisc, setSReferralDisc] = useState(settings.referralDiscountRub);
  const [sWhatsapp, setSWhatsapp] = useState(settings.whatsappNumber);
  const [sSupportEmail, setSSupportEmail] = useState(settings.supportEmail);
  const [sGatewayReady, setSGatewayReady] = useState(settings.paymentGatewayConfigured);

  // Coupon form
  const [cCode, setCCode] = useState('');
  const [cType, setCType] = useState<'percent' | 'fixed'>('percent');
  const [cValue, setCValue] = useState(10);
  const [cMin, setCMin] = useState(1000);
  const [cDesc, setCDesc] = useState('');

  // Merged ops records across server mirror & Firestore
  const orders = useMemo(
    () => mergeOpsRecords(fsOrders, serverOrders),
    [fsOrders, serverOrders]
  );
  const shipments = useMemo(
    () => mergeOpsRecords(fsShipments, serverShipments),
    [fsShipments, serverShipments]
  );
  const requests = useMemo(
    () => mergeOpsRecords(fsRequests, serverRequests),
    [fsRequests, serverRequests]
  );
  const supportThreads = useMemo(
    () => mergeOpsRecords(fsSupportThreads, serverInquiries),
    [fsSupportThreads, serverInquiries]
  );

  const threadMessages = useMemo(() => {
    if (!activeThreadId) return [];
    const srv = serverMessagesByThread[activeThreadId] || [];
    const byId = new Map<string, SupportMessage>();
    srv.forEach((m) => byId.set(m.id, m));
    fsThreadMessages.forEach((m) => byId.set(m.id, m));
    return Array.from(byId.values()).sort(
      (a, b) => extractTimestampMs(a) - extractTimestampMs(b)
    );
  }, [activeThreadId, serverMessagesByThread, fsThreadMessages]);

  const opsCounters = useMemo(
    () =>
      computeOpsCounters({
        orders,
        shipments,
        requests,
        inquiries: supportThreads,
        students,
      }),
    [orders, shipments, requests, supportThreads, students]
  );

  const loadServerOpsSummary = useCallback(async () => {
    if (!adminBearerToken) return;
    try {
      const res = await fetch('/api/admin/ops/summary', {
        headers: { Authorization: `Bearer ${adminBearerToken}` },
      });
      if (!res.ok) return;
      const data = (await res.json()) as Partial<OpsStoreData>;
      setServerOrders(Array.isArray(data.orders) ? data.orders : []);
      setServerShipments(Array.isArray(data.shipments) ? data.shipments : []);
      setServerRequests(Array.isArray(data.requests) ? data.requests : []);
      setServerInquiries(Array.isArray(data.inquiries) ? data.inquiries : []);
      setServerMessagesByThread(
        data.messagesByThread && typeof data.messagesByThread === 'object'
          ? data.messagesByThread
          : {}
      );
    } catch {
      // ignore transient network error
    }
  }, [adminBearerToken]);

  const loadFirestoreCollections = useCallback(async () => {
    if (!isFirebaseAdmin) return;
    try {
      const [studentsSnap, ordersSnap, shipmentsSnap, reqSnap, couponsSnap] =
        await Promise.all([
          getDocs(query(collection(db, 'students'), limit(200))),
          getDocs(query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(200))),
          getDocs(query(collection(db, 'shipments'), orderBy('createdAt', 'desc'), limit(200))),
          getDocs(
            query(collection(db, 'product_requests'), orderBy('createdAt', 'desc'), limit(150))
          ),
          getDocs(query(collection(db, 'coupons'), limit(50))),
        ]);
      setStudents(studentsSnap.docs.map((d) => d.data() as StudentProfile));
      setFsOrders(ordersSnap.docs.map((d) => d.data() as Order));
      setFsShipments(shipmentsSnap.docs.map((d) => d.data() as IndiaRussiaShipment));
      setFsRequests(reqSnap.docs.map((d) => d.data() as ProductRequest));
      setCoupons(couponsSnap.docs.map((d) => d.data() as Coupon));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'admin_dashboard_collections');
    }
  }, [isFirebaseAdmin]);

  const refreshAllOpsData = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([loadServerOpsSummary(), loadFirestoreCollections()]);
    } finally {
      setLoadingData(false);
      setRefreshing(false);
    }
  }, [loadServerOpsSummary, loadFirestoreCollections]);

  useEffect(() => {
    setLoadingData(true);
    refreshAllOpsData();
  }, [refreshAllOpsData]);

  // Sync shipment edit drafts when merged shipments list updates
  useEffect(() => {
    setShipEdits((prev) => {
      const next = { ...prev };
      shipments.forEach((s) => {
        if (!next[s.id]) {
          next[s.id] = {
            status: s.status,
            paymentStatus: s.paymentStatus,
            actualWeightKg: s.actualWeightKg,
            shippingFeeRub: s.shippingFeeRub,
            bulkBatchCode: s.bulkBatchCode,
            adminNote: s.adminNote,
          };
        }
      });
      return next;
    });
  }, [shipments]);

  const loadAdminAccounts = async () => {
    if (!adminBearerToken) return;
    setAccountsLoading(true);
    setAccountError('');
    try {
      const res = await fetch('/api/admin/accounts', {
        headers: { Authorization: `Bearer ${adminBearerToken}` },
      });
      if (!res.ok) {
        setAccountError('Unable to load admin accounts.');
        return;
      }
      const data = (await res.json()) as { accounts?: AdminAccountPublic[] };
      const list = data.accounts || [];
      setAdminAccounts(list);
      const nextDrafts: Record<AdminSlot, { username: string; password: string }> = {
        admin1: { username: '', password: '' },
        admin2: { username: '', password: '' },
      };
      list.forEach((acc) => {
        nextDrafts[acc.slot] = { username: acc.username, password: '' };
      });
      setAccountDrafts(nextDrafts);
    } catch {
      setAccountError('Network error while loading admin accounts.');
    } finally {
      setAccountsLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'admin_accounts' && adminBearerToken) {
      loadAdminAccounts();
    }
  }, [activeTab, adminBearerToken]);

  const handleSaveAdminAccount = async (slot: AdminSlot) => {
    if (!adminBearerToken) return;
    setAccountError('');
    const draft = accountDrafts[slot];
    const cleanUsername = normalizeAdminUsername(draft.username);
    if (!isValidAdminUsername(cleanUsername)) {
      setAccountError(
        'Username/email must be 3-80 characters (letters, numbers, ., _, @, +, -).'
      );
      return;
    }
    const existingAcc = adminAccounts.find((a) => a.slot === slot);
    const trimmedPass = draft.password.trim();
    if (!existingAcc?.configured || trimmedPass.length > 0) {
      const passErr = validateAdminPassword(trimmedPass);
      if (passErr) {
        setAccountError(`${slot === 'admin1' ? 'Admin 1' : 'Admin 2'}: ${passErr}`);
        return;
      }
    }

    setSavingAccountSlot(slot);
    try {
      const res = await fetch('/api/admin/accounts', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminBearerToken}`,
        },
        body: JSON.stringify({
          slot,
          username: cleanUsername,
          password: trimmedPass,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        accounts?: AdminAccountPublic[];
        refreshedToken?: string;
        refreshedAdmin?: { slot: AdminSlot; username: string };
        error?: string;
      };
      if (!res.ok) {
        setAccountError(data.error || 'Failed to update admin account.');
        return;
      }
      if (data.accounts) {
        setAdminAccounts(data.accounts);
        setAccountDrafts((prev) => ({
          ...prev,
          [slot]: { username: cleanUsername, password: '' },
        }));
      }
      if (data.refreshedToken && data.refreshedAdmin && onUpdateAdminSession) {
        onUpdateAdminSession({
          token: data.refreshedToken,
          slot: data.refreshedAdmin.slot,
          username: data.refreshedAdmin.username,
        });
      }
      setStatusBanner(
        `Saved ${slot === 'admin1' ? 'Admin 1' : 'Admin 2'} credentials (${cleanUsername}). Both admins can sign in and manage operations.`
      );
    } catch {
      setAccountError('Network error while saving admin account.');
    } finally {
      setSavingAccountSlot(null);
    }
  };

  // Real-time 24/7 Support Inbox listener when Firestore Admin is connected
  useEffect(() => {
    if (!isFirebaseAdmin) return;
    const q = query(collection(db, 'support_threads'), orderBy('updatedAt', 'desc'), limit(60));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setFsSupportThreads(snap.docs.map((d) => d.data() as SupportThread));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'support_threads')
    );
    return unsub;
  }, [isFirebaseAdmin]);

  useEffect(() => {
    if (!activeThreadId || !isFirebaseAdmin) {
      setFsThreadMessages([]);
      return;
    }
    const q = query(
      collection(db, 'support_threads', activeThreadId, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(100)
    );
    const unsub = onSnapshot(
      q,
      (snap) => setFsThreadMessages(snap.docs.map((d) => d.data() as SupportMessage)),
      (err) =>
        handleFirestoreError(err, OperationType.LIST, `support_threads/${activeThreadId}/messages`)
    );
    return unsub;
  }, [activeThreadId, isFirebaseAdmin]);

  const inspectStudentAddresses = async (studentUid: string) => {
    if (inspectedStudentId === studentUid) {
      setInspectedStudentId(null);
      return;
    }
    setInspectedStudentId(studentUid);
    try {
      const snap = await getDocs(
        query(collection(db, 'students', studentUid, 'addresses'), limit(20))
      );
      setInspectedAddresses(snap.docs.map((d) => d.data() as DeliveryAddress));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, `students/${studentUid}/addresses`);
    }
  };

  // Analytics & Filtered Lists
  const popularProductStats = useMemo(() => {
    const map = new Map<string, { name: string; units: number; revenue: number }>();
    orders.forEach((o) => {
      if (o.status === 'cancelled') return;
      o.items.forEach((item) => {
        const existing = map.get(item.productId) || { name: item.name, units: 0, revenue: 0 };
        existing.units += item.quantity;
        existing.revenue += item.lineTotalRub;
        map.set(item.productId, existing);
      });
    });
    return Array.from(map.values()).sort((a, b) => b.units - a.units).slice(0, 6);
  }, [orders]);

  const institutionCounts = useMemo(() => {
    const counts = new Map<
      string,
      { university: string; city: string; total: number; hostels: number; pgApt: number }
    >();
    students.forEach((s) => {
      const key = s.university || 'Unspecified';
      const entry = counts.get(key) || {
        university: key,
        city: s.city || 'Russia',
        total: 0,
        hostels: 0,
        pgApt: 0,
      };
      entry.total += 1;
      if (s.accommodationType === 'Hostel' || s.accommodationType === 'University accommodation') {
        entry.hostels += 1;
      } else {
        entry.pgApt += 1;
      }
      counts.set(key, entry);
    });
    return Array.from(counts.values()).sort((a, b) => b.total - a.total);
  }, [students]);

  const uniqueUniversities = useMemo(
    () => Array.from(new Set(students.map((s) => s.university).filter(Boolean))).sort(),
    [students]
  );
  const uniqueCities = useMemo(
    () => Array.from(new Set(students.map((s) => s.city).filter(Boolean))).sort(),
    [students]
  );

  const filteredStudents = useMemo(() => {
    return students.filter((s) => {
      if (filterUni !== 'ALL' && s.university !== filterUni) return false;
      if (filterCity !== 'ALL' && s.city !== filterCity) return false;
      if (filterAccommodation !== 'ALL' && s.accommodationType !== filterAccommodation) return false;
      return true;
    });
  }, [students, filterUni, filterCity, filterAccommodation]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (orderStatusFilter !== 'ALL' && o.status !== orderStatusFilter) return false;
      if (!q) return true;
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        o.studentName.toLowerCase().includes(q) ||
        o.studentEmail.toLowerCase().includes(q) ||
        o.university.toLowerCase().includes(q) ||
        o.city.toLowerCase().includes(q)
      );
    });
  }, [orders, orderStatusFilter, orderSearch]);

  const shipmentUniversities = useMemo(
    () => Array.from(new Set(shipments.map((s) => s.university).filter(Boolean))).sort(),
    [shipments]
  );

  const filteredShipments = useMemo(() => {
    const q = shipSearch.trim().toLowerCase();
    return shipments.filter((s) => {
      if (shipUniFilter !== 'ALL' && s.university !== shipUniFilter) return false;
      if (shipStatusFilter !== 'ALL' && s.status !== shipStatusFilter) return false;
      if (!q) return true;
      return (
        s.trackingCode.toLowerCase().includes(q) ||
        s.studentName.toLowerCase().includes(q) ||
        s.senderName.toLowerCase().includes(q) ||
        s.university.toLowerCase().includes(q) ||
        s.itemDescription.toLowerCase().includes(q)
      );
    });
  }, [shipments, shipUniFilter, shipStatusFilter, shipSearch]);

  const filteredThreads = useMemo(() => {
    const q = inquirySearch.trim().toLowerCase();
    return supportThreads.filter((thr) => {
      if (supportFilter === 'open' && thr.status !== 'open') return false;
      if (supportFilter === 'student' && thr.senderRole !== 'student') return false;
      if (supportFilter === 'parent' && thr.senderRole !== 'parent') return false;
      if (!q) return true;
      return (
        thr.topic.toLowerCase().includes(q) ||
        thr.senderName.toLowerCase().includes(q) ||
        thr.senderContact.toLowerCase().includes(q) ||
        thr.university.toLowerCase().includes(q) ||
        thr.lastMessage.toLowerCase().includes(q)
      );
    });
  }, [supportThreads, supportFilter, inquirySearch]);

  const filteredRequests = useMemo(() => {
    const q = inquirySearch.trim().toLowerCase();
    if (!q) return requests;
    return requests.filter(
      (r) =>
        r.productName.toLowerCase().includes(q) ||
        r.studentName.toLowerCase().includes(q) ||
        r.institution.toLowerCase().includes(q) ||
        r.brandPreference.toLowerCase().includes(q)
    );
  }, [requests, inquirySearch]);

  // Mutation Handlers (work via Admin API for BOTH Admin 1 & Admin 2, and sync Firestore if connected)
  const handleUpdateOrderStatus = async (
    orderId: string,
    newStatus: OrderStatus,
    newPaymentStatus?: PaymentStatus
  ) => {
    const order = orders.find((o) => o.id === orderId);
    if (!order) return;
    const nextPay = newPaymentStatus || order.paymentStatus;
    const nowIso = new Date().toISOString();

    if (adminBearerToken) {
      await fetch(`/api/admin/ops/orders/${encodeURIComponent(orderId)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminBearerToken}`,
        },
        body: JSON.stringify({ status: newStatus, paymentStatus: nextPay }),
      }).catch(() => {});
    }

    setServerOrders((prev) =>
      prev.some((o) => o.id === orderId)
        ? prev.map((o) =>
            o.id === orderId ? { ...o, status: newStatus, paymentStatus: nextPay, updatedAt: nowIso } : o
          )
        : [{ ...order, status: newStatus, paymentStatus: nextPay, updatedAt: nowIso }, ...prev]
    );

    if (isFirebaseAdmin) {
      try {
        await updateDoc(doc(db, 'orders', orderId), {
          status: newStatus,
          paymentStatus: nextPay,
          updatedAt: serverTimestamp(),
        });
        setFsOrders((prev) =>
          prev.map((o) =>
            o.id === orderId ? { ...o, status: newStatus, paymentStatus: nextPay } : o
          )
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
      }
    }
    setStatusBanner(`Updated order #${order.orderNumber} to ${newStatus.replace(/_/g, ' ')}.`);
  };

  const handleSaveShipmentUpdate = async (ship: IndiaRussiaShipment) => {
    const draft = shipEdits[ship.id];
    if (!draft) return;
    const cleanedWeight = Math.max(0, Number(draft.actualWeightKg) || 0);
    const cleanedFee = Math.max(0, Number(draft.shippingFeeRub) || 0);
    const cleanedBatch = draft.bulkBatchCode.trim().slice(0, 48);
    const cleanedNote = draft.adminNote.trim().slice(0, 300);
    const nowIso = new Date().toISOString();

    if (adminBearerToken) {
      await fetch(`/api/admin/ops/shipments/${encodeURIComponent(ship.id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminBearerToken}`,
        },
        body: JSON.stringify({
          status: draft.status,
          paymentStatus: draft.paymentStatus,
          actualWeightKg: cleanedWeight,
          shippingFeeRub: cleanedFee,
          bulkBatchCode: cleanedBatch,
          adminNote: cleanedNote,
        }),
      }).catch(() => {});
    }

    const updatedShip: IndiaRussiaShipment = {
      ...ship,
      status: draft.status,
      paymentStatus: draft.paymentStatus,
      actualWeightKg: cleanedWeight,
      shippingFeeRub: cleanedFee,
      bulkBatchCode: cleanedBatch,
      adminNote: cleanedNote,
      updatedAt: nowIso,
    };

    setServerShipments((prev) =>
      prev.some((item) => item.id === ship.id)
        ? prev.map((item) => (item.id === ship.id ? updatedShip : item))
        : [updatedShip, ...prev]
    );

    if (isFirebaseAdmin) {
      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'shipments', ship.id), {
          status: draft.status,
          paymentStatus: draft.paymentStatus,
          actualWeightKg: cleanedWeight,
          shippingFeeRub: cleanedFee,
          bulkBatchCode: cleanedBatch,
          adminNote: cleanedNote,
          updatedAt: serverTimestamp(),
        });
        batch.update(doc(db, 'public_tracking', ship.trackingCode), {
          status: draft.status,
          bulkBatchCode: cleanedBatch,
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
        setFsShipments((prev) => prev.map((item) => (item.id === ship.id ? updatedShip : item)));
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `shipments/${ship.id}`);
      }
    }

    setStatusBanner(`Updated shipment ${ship.trackingCode}.`);
  };

  const handleBulkConsolidateUniversity = async () => {
    if (shipUniFilter === 'ALL') {
      setStatusBanner(
        'Select a specific Russian University filter first to group shipments into a bulk batch.'
      );
      return;
    }
    const cleanBatch = shipBatchDraft
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '')
      .slice(0, 48);
    if (!cleanBatch) return;

    const candidates = filteredShipments.filter(
      (s) => s.status !== 'cancelled' && s.status !== 'delivered'
    );
    if (candidates.length === 0) return;

    if (adminBearerToken) {
      await fetch('/api/admin/ops/shipments/bulk-consolidate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminBearerToken}`,
        },
        body: JSON.stringify({ university: shipUniFilter, bulkBatchCode: cleanBatch }),
      }).catch(() => {});
    }

    if (isFirebaseAdmin) {
      try {
        const batch = writeBatch(db);
        candidates.forEach((s) => {
          batch.update(doc(db, 'shipments', s.id), {
            bulkBatchCode: cleanBatch,
            status: 'university_bulk_consolidated',
            updatedAt: serverTimestamp(),
          });
          batch.update(doc(db, 'public_tracking', s.trackingCode), {
            bulkBatchCode: cleanBatch,
            status: 'university_bulk_consolidated',
            updatedAt: serverTimestamp(),
          });
        });
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, 'shipments/bulk_consolidate');
      }
    }

    await refreshAllOpsData();
    setStatusBanner(
      `Consolidated ${candidates.length} shipments for ${shipUniFilter} into bulk batch ${cleanBatch}.`
    );
  };

  const handleSendAdminReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThreadId || !adminReplyText.trim()) return;
    setSendingReply(true);
    const msgId = `msg_${Date.now()}`;
    const clean = adminReplyText.trim().slice(0, 1500);
    const nowIso = new Date().toISOString();

    try {
      if (adminBearerToken) {
        const res = await fetch(
          `/api/admin/ops/inquiries/${encodeURIComponent(activeThreadId)}/reply`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${adminBearerToken}`,
            },
            body: JSON.stringify({ id: msgId, text: clean }),
          }
        );
        if (res.ok) {
          const data = (await res.json()) as {
            message?: SupportMessage;
            thread?: SupportThread;
          };
          if (data.message) {
            setServerMessagesByThread((prev) => ({
              ...prev,
              [activeThreadId]: [...(prev[activeThreadId] || []), data.message!],
            }));
          }
          if (data.thread) {
            setServerInquiries((prev) =>
              prev.map((t) => (t.id === activeThreadId ? data.thread! : t))
            );
          }
        }
      }

      if (isFirebaseAdmin) {
        await setDoc(doc(db, 'support_threads', activeThreadId, 'messages', msgId), {
          id: msgId,
          threadId: activeThreadId,
          senderUid: 'admin_coordinator',
          senderName: adminSession?.username || 'Dhiresh Logistics Desk',
          authorType: 'admin',
          text: clean,
          createdAt: serverTimestamp(),
        });
        await updateDoc(doc(db, 'support_threads', activeThreadId), {
          lastMessage: clean.slice(0, 500),
          updatedAt: serverTimestamp(),
        });
      }

      setServerInquiries((prev) =>
        prev.map((t) =>
          t.id === activeThreadId ? { ...t, lastMessage: clean.slice(0, 500), updatedAt: nowIso } : t
        )
      );
      setAdminReplyText('');
    } catch (err) {
      if (isFirebaseAdmin) {
        handleFirestoreError(
          err,
          OperationType.WRITE,
          `support_threads/${activeThreadId}/messages/${msgId}`
        );
      }
    } finally {
      setSendingReply(false);
    }
  };

  const handleToggleThreadStatus = async (thr: SupportThread) => {
    const nextStatus = thr.status === 'open' ? 'resolved' : 'open';
    const nowIso = new Date().toISOString();

    if (adminBearerToken) {
      await fetch(`/api/admin/ops/inquiries/${encodeURIComponent(thr.id)}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminBearerToken}`,
        },
        body: JSON.stringify({ status: nextStatus }),
      }).catch(() => {});
    }

    setServerInquiries((prev) =>
      prev.some((t) => t.id === thr.id)
        ? prev.map((t) => (t.id === thr.id ? { ...t, status: nextStatus, updatedAt: nowIso } : t))
        : [{ ...thr, status: nextStatus, updatedAt: nowIso }, ...prev]
    );

    if (isFirebaseAdmin) {
      try {
        await updateDoc(doc(db, 'support_threads', thr.id), {
          status: nextStatus,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `support_threads/${thr.id}`);
      }
    }
  };

  const handleUpdateRequest = async (
    req: ProductRequest,
    status: ProductRequestStatus,
    adminNote: string
  ) => {
    const cleanNote = adminNote.slice(0, 300);
    const nowIso = new Date().toISOString();

    if (adminBearerToken) {
      await fetch(`/api/admin/ops/requests/${encodeURIComponent(req.id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminBearerToken}`,
        },
        body: JSON.stringify({ status, adminNote: cleanNote }),
      }).catch(() => {});
    }

    setServerRequests((prev) =>
      prev.some((r) => r.id === req.id)
        ? prev.map((r) =>
            r.id === req.id ? { ...r, status, adminNote: cleanNote, updatedAt: nowIso } : r
          )
        : [{ ...req, status, adminNote: cleanNote, updatedAt: nowIso }, ...prev]
    );

    if (isFirebaseAdmin) {
      try {
        await updateDoc(doc(db, 'product_requests', req.id), {
          status,
          adminNote: cleanNote,
          updatedAt: serverTimestamp(),
        });
        setFsRequests((prev) =>
          prev.map((r) => (r.id === req.id ? { ...r, status, adminNote: cleanNote } : r))
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `product_requests/${req.id}`);
      }
    }
    setStatusBanner(`Updated sourcing request for "${req.productName}".`);
  };

  const seedInitialFirestoreData = async () => {
    setStatusBanner('Syncing default catalog, coupons, and store settings to Firestore...');
    try {
      const batch = writeBatch(db);
      INITIAL_CATALOG.forEach((p) => {
        batch.set(doc(db, 'products', p.id), {
          ...p,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      INITIAL_COUPONS.forEach((c) => {
        batch.set(doc(db, 'coupons', c.code), {
          ...c,
          updatedAt: serverTimestamp(),
        });
      });
      batch.set(doc(db, 'settings', 'store'), {
        ...INITIAL_STORE_SETTINGS,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      setStatusBanner(
        `Synced ${INITIAL_CATALOG.length} products, ${INITIAL_COUPONS.length} coupons, and settings to Firestore.`
      );
      onRefreshCatalog();
      onRefreshSettings();
      loadFirestoreCollections();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'products/seed_batch');
    }
  };

  const handleExportOrdersCsv = () => {
    const header = [
      'OrderNumber',
      'Date',
      'StudentName',
      'Email',
      'University',
      'City',
      'Accommodation',
      'RoomOrApt',
      'PaymentMethod',
      'PaymentStatus',
      'OrderStatus',
      'TotalRUB',
    ];
    const rows = filteredOrders.map((o) => [
      o.orderNumber,
      o.deliveryDate,
      `"${o.studentName}"`,
      o.studentEmail,
      `"${o.university}"`,
      o.city,
      `"${o.accommodationType}: ${o.accommodationName}"`,
      `"${o.deliveryAddress.apartmentOrRoom}"`,
      o.paymentMethod,
      o.paymentStatus,
      o.status,
      o.totalRub,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `gharse_orders_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const openProductEditor = (prod?: Product) => {
    if (prod) {
      setEditingProduct(prod);
      setPName(prod.name);
      setPNameRu(prod.nameRu);
      setPBrand(prod.brand);
      setPCategory(prod.category);
      setPDesc(prod.description);
      setPDescRu(prod.descriptionRu);
      setPPrice(prod.basePriceRub);
      setPStock(prod.stockQty);
      setPUnit(prod.unitLabel);
      setPImageUrl(prod.imageUrl);
      setPPackType(prod.packType);
      setPPopular(prod.popular);
      setPBestSeller(prod.bestSeller);
      setPRecentlyAdded(prod.recentlyAdded);
    } else {
      setEditingProduct(null);
      setPName('');
      setPNameRu('');
      setPBrand('');
      setPCategory('masalas');
      setPDesc('');
      setPDescRu('');
      setPPrice(250);
      setPStock(40);
      setPUnit('250 g');
      setPImageUrl(CATEGORY_META.masalas.imageUrl);
      setPPackType('weight');
      setPPopular(false);
      setPBestSeller(false);
      setPRecentlyAdded(true);
    }
    setShowProductForm(true);
  };

  const handleProductImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const storageRef = ref(storage, `products/${Date.now()}_${file.name}`);
      await uploadBytes(storageRef, file);
      const url = await getDownloadURL(storageRef);
      setPImageUrl(url);
      setStatusBanner('Product image uploaded to Firebase Storage.');
    } catch {
      setStatusBanner(
        'Storage upload failed — check Firebase Storage rules or paste an image path/URL.'
      );
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = editingProduct?.id || `prod_${Date.now()}`;
    const priceNum = Math.max(1, Number(pPrice) || 100);
    const payload: Product = {
      id,
      name: pName.trim().slice(0, 140),
      nameRu: (pNameRu.trim() || pName.trim()).slice(0, 140),
      brand: pBrand.trim().slice(0, 80),
      category: pCategory,
      description: pDesc.trim().slice(0, 1000),
      descriptionRu: (pDescRu.trim() || pDesc.trim()).slice(0, 1000),
      imageUrl: (pImageUrl.trim() || CATEGORY_META[pCategory].imageUrl).slice(0, 500),
      basePriceRub: priceNum,
      packType: pPackType,
      variants: editingProduct?.variants?.length
        ? editingProduct.variants.map((v, i) => (i === 0 ? { ...v, priceRub: priceNum } : v))
        : pPackType === 'weight'
        ? [
            { label: '100 g', labelRu: '100 г', weightGrams: 100, priceRub: priceNum, sku: `${id}-100G` },
            { label: '250 g', labelRu: '250 г', weightGrams: 250, priceRub: Math.round(priceNum * 2.3), sku: `${id}-250G` },
            { label: '500 g', labelRu: '500 г', weightGrams: 500, priceRub: Math.round(priceNum * 4.3), sku: `${id}-500G` },
            { label: '1 kg', labelRu: '1 кг', weightGrams: 1000, priceRub: Math.round(priceNum * 8.1), sku: `${id}-1KG` },
          ]
        : [{ label: pUnit, labelRu: pUnit, weightGrams: 250, priceRub: priceNum, sku: `${id}-STD` }],
      allowCustomWeight: pPackType === 'weight',
      customPricePer100gRub: pPackType === 'weight' ? priceNum : 0,
      unitLabel: pUnit.trim().slice(0, 40) || '1 Pack',
      stockQty: Math.max(0, Number(pStock) || 0),
      rating: editingProduct?.rating ?? 4.8,
      reviewCount: editingProduct?.reviewCount ?? 1,
      popular: pPopular,
      bestSeller: pBestSeller,
      recentlyAdded: pRecentlyAdded,
      isMedicineLegalNote:
        pCategory === 'medicines'
          ? 'Permitted non-prescription OTC first-aid or hygiene item compliant with Russian retail rules.'
          : '',
      active: true,
      createdAt: editingProduct?.createdAt || serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'products', id), payload);
      setShowProductForm(false);
      setStatusBanner(`Saved product: ${payload.name}`);
      onRefreshCatalog();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `products/${id}`);
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    try {
      await deleteDoc(doc(db, 'products', productId));
      setStatusBanner(`Removed product ${productId}`);
      onRefreshCatalog();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `products/${productId}`);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await setDoc(doc(db, 'settings', 'store'), {
        deliveryFeeRub: Number(sDeliveryFee) || 0,
        freeDeliveryThresholdRub: Number(sFreeThreshold) || 0,
        minOrderAmountRub: Number(sMinOrder) || 0,
        studentDiscountPercent: Number(sStudentDisc) || 0,
        referralDiscountRub: Number(sReferralDisc) || 0,
        whatsappNumber: sWhatsapp.trim(),
        supportEmail: sSupportEmail.trim(),
        paymentGatewayConfigured: sGatewayReady,
        updatedAt: serverTimestamp(),
      });
      setStatusBanner('Store settings updated in Firestore.');
      onRefreshSettings();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'settings/store');
    }
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = cCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (!code) return;
    try {
      const payload: Coupon = {
        code,
        discountType: cType,
        discountValue: Math.max(1, Number(cValue) || 10),
        minSubtotalRub: Math.max(0, Number(cMin) || 0),
        active: true,
        description: cDesc.trim() || `${code} discount`,
        updatedAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'coupons', code), payload);
      setCoupons((prev) => [payload, ...prev.filter((c) => c.code !== code)]);
      setCCode('');
      setCDesc('');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `coupons/${code}`);
    }
  };

  const navGroups: Array<{
    heading: string;
    items: Array<{
      id: AdminTabId;
      label: string;
      icon: React.ComponentType<{ className?: string }>;
      count?: number;
    }>;
  }> = [
    {
      heading: 'Operations',
      items: [
        { id: 'overview', label: 'Overview', icon: LayoutDashboard },
        { id: 'orders', label: 'Orders', icon: ShoppingBag, count: opsCounters.totalOrders },
        { id: 'shipments', label: 'Shipments', icon: Plane, count: opsCounters.totalShipments },
        {
          id: 'inquiries',
          label: 'Inquiries',
          icon: Inbox,
          count: opsCounters.totalOpenInquiries,
        },
        { id: 'students', label: 'Students', icon: Building2, count: opsCounters.studentsCount },
      ],
    },
    {
      heading: 'Storefront & Access',
      items: [
        { id: 'catalog', label: 'Products', icon: Package, count: products.length },
        { id: 'site_editor', label: 'Website Editor', icon: LayoutTemplate },
        { id: 'settings', label: 'Settings & Coupons', icon: Settings },
        ...(adminBearerToken
          ? [{ id: 'admin_accounts' as AdminTabId, label: 'Admin Logins (2)', icon: KeyRound }]
          : []),
      ],
    },
  ];

  const selectTab = (id: AdminTabId) => {
    setActiveTab(id);
    setMobileNavOpen(false);
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-slate-950 text-slate-200">
      <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-orange-600 text-white flex items-center justify-center font-extrabold text-xs">
            GS
          </div>
          <div>
            <div className="text-sm font-extrabold text-white leading-tight">
              Ghar<span className="text-orange-500">Se</span> Admin
            </div>
            <div className="text-[11px] text-slate-400">Operations Console</div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {adminSession && (
        <div className="px-4 py-3 border-b border-slate-800/80 bg-slate-900/60">
          <div
            data-testid="active-admin-badge"
            className="flex items-center gap-2 text-xs text-slate-200 font-semibold"
          >
            <KeyRound className="w-3.5 h-3.5 text-orange-400 shrink-0" />
            <span className="truncate">
              {adminSession.slot === 'admin1' ? 'Admin 1' : 'Admin 2'} · {adminSession.username}
            </span>
          </div>
        </div>
      )}

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6" aria-label="Admin sections">
        {navGroups.map((group) => (
          <div key={group.heading} className="space-y-1">
            <div className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {group.heading}
            </div>
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectTab(item.id)}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-orange-600 text-white'
                      : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {typeof item.count === 'number' && (
                    <span
                      className={`font-mono tabular-nums text-[11px] px-1.5 py-0.5 rounded ${
                        active ? 'bg-orange-700 text-white' : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="p-3 border-t border-slate-800 space-y-2">
        <div className="px-1">
          <PWAInstallButton variant="dark" />
        </div>
        {onAdminLogout && (
          <button
            type="button"
            onClick={onAdminLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-semibold border border-slate-800"
          >
            <LogOut className="w-3.5 h-3.5" />
            Lock Admin Session
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-200 sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Slide-over Drawer */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          onClick={() => setMobileNavOpen(false)}
        >
          <div className="fixed inset-0 bg-slate-950/60" />
          <div
            className="relative w-64 max-w-[80vw] h-full shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {renderSidebarContent()}
          </div>
        </div>
      )}

      {/* Main Content Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Sticky Top App Header */}
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-3 sm:px-6 py-3 flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 shrink-0"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-medium text-slate-500 truncate">
                Dhiresh Admin Console
              </div>
              <h1 className="text-sm sm:text-lg font-extrabold text-slate-900 truncate">
                {SECTION_LABELS[activeTab]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={refreshAllOpsData}
              disabled={refreshing}
              aria-label="Refresh operations data"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 border border-slate-300 bg-white text-slate-800 text-xs font-semibold rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            {!isFirebaseAdmin && onConnectFirebaseAdmin ? (
              <button
                type="button"
                onClick={onConnectFirebaseAdmin}
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Connect Cloud Sync</span>
                <span className="md:hidden">Sync</span>
              </button>
            ) : isFirebaseAdmin ? (
              <button
                type="button"
                onClick={seedInitialFirestoreData}
                aria-label="Sync catalog"
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0"
              >
                <Database className="w-3.5 h-3.5 text-orange-400" />
                <span className="hidden md:inline">Sync Catalog</span>
              </button>
            ) : null}

            <div className="hidden sm:block shrink-0">
              <PWAInstallButton variant="light" />
            </div>

            {onExitToStorefront && (
              <button
                type="button"
                onClick={onExitToStorefront}
                aria-label="Open storefront"
                className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 border border-slate-300 bg-white text-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Storefront</span>
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto space-y-6">
          {statusBanner && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-3 text-xs font-medium text-emerald-900">
              <span>{statusBanner}</span>
              <button
                type="button"
                onClick={() => setStatusBanner('')}
                aria-label="Dismiss notification"
                className="p-1 text-emerald-700 hover:text-emerald-950"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <div className="text-xs font-medium text-slate-500">
                    Active Revenue
                  </div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                    {opsCounters.activeRevenueRub.toLocaleString('en-US')} ₽
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1 font-mono tabular-nums">
                    {opsCounters.totalOrders} total orders
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => selectTab('orders')}
                  className="text-left bg-white border border-slate-200 hover:border-orange-500 rounded-xl p-5 transition-colors"
                >
                  <div className="text-xs font-medium text-slate-500">Orders Queue</div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                    {opsCounters.totalOrders}
                  </div>
                  <div className="text-[11px] text-orange-700 font-semibold mt-1 font-mono tabular-nums">
                    {opsCounters.pendingOrders} active pending delivery →
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => selectTab('shipments')}
                  className="text-left bg-white border border-slate-200 hover:border-orange-500 rounded-xl p-5 transition-colors"
                >
                  <div className="text-xs font-medium text-slate-500">
                    India → Russia Shipments
                  </div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                    {opsCounters.totalShipments}
                  </div>
                  <div className="text-[11px] text-emerald-700 font-semibold mt-1 font-mono tabular-nums">
                    {opsCounters.activeShipments} in pipeline →
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => selectTab('inquiries')}
                  className="text-left bg-white border border-slate-200 hover:border-orange-500 rounded-xl p-5 transition-colors"
                >
                  <div className="text-xs font-medium text-slate-500">
                    Open Inquiries &amp; Requests
                  </div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-orange-700 mt-1">
                    {opsCounters.totalOpenInquiries}
                  </div>
                  <div className="text-[11px] text-slate-600 mt-1 font-mono tabular-nums">
                    {opsCounters.openChatInquiries} chats · {opsCounters.openProductRequests} sourcing →
                  </div>
                </button>
              </div>

              {loadingData ? (
                <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-xs text-slate-500">
                  Loading orders, shipments, and customer inquiries...
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                  {/* Recent Orders Feed */}
                  <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-bold text-slate-900">Recent Orders</h2>
                      <button
                        type="button"
                        onClick={() => selectTab('orders')}
                        className="text-xs font-semibold text-orange-700 hover:underline"
                      >
                        View all
                      </button>
                    </div>
                    {orders.length === 0 ? (
                      <p className="text-xs text-slate-500 py-4">No orders submitted yet.</p>
                    ) : (
                      <div className="divide-y divide-slate-100 text-xs">
                        {orders.slice(0, 5).map((o) => (
                          <div key={o.id} className="py-2.5 flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="font-mono font-bold text-slate-900 truncate">
                                #{o.orderNumber} · {o.studentName}
                              </div>
                              <div className="text-slate-500 truncate">{o.university}</div>
                            </div>
                            <div className="text-right shrink-0">
                              <div className="font-mono font-semibold text-slate-900 tabular-nums">
                                {o.totalRub.toLocaleString('en-US')} ₽
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {o.status.replace(/_/g, ' ')}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Recent Shipments Feed */}
                  <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-bold text-slate-900">Recent Shipments</h2>
                      <button
                        type="button"
                        onClick={() => selectTab('shipments')}
                        className="text-xs font-semibold text-orange-700 hover:underline"
                      >
                        Manage
                      </button>
                    </div>
                    {shipments.length === 0 ? (
                      <p className="text-xs text-slate-500 py-4">
                        No India → Russia shipments registered yet.
                      </p>
                    ) : (
                      <div className="divide-y divide-slate-100 text-xs">
                        {shipments.slice(0, 5).map((s) => (
                          <div key={s.id} className="py-2.5 space-y-0.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono font-bold text-slate-900">
                                {s.trackingCode}
                              </span>
                              <span className="text-[11px] font-semibold text-orange-700">
                                {s.status.replace(/_/g, ' ')}
                              </span>
                            </div>
                            <div className="text-slate-700 truncate">
                              {s.studentName} · {s.university}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Open Inquiries Feed */}
                  <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-bold text-slate-900">Latest Inquiries</h2>
                      <button
                        type="button"
                        onClick={() => selectTab('inquiries')}
                        className="text-xs font-semibold text-orange-700 hover:underline"
                      >
                        Open inbox
                      </button>
                    </div>
                    {supportThreads.length === 0 && requests.length === 0 ? (
                      <p className="text-xs text-slate-500 py-4">
                        No customer inquiries or sourcing requests yet.
                      </p>
                    ) : (
                      <div className="divide-y divide-slate-100 text-xs">
                        {supportThreads.slice(0, 4).map((thr) => (
                          <button
                            key={thr.id}
                            type="button"
                            onClick={() => {
                              setActiveThreadId(thr.id);
                              setInquiryView('conversations');
                              selectTab('inquiries');
                            }}
                            className="w-full text-left py-2.5 space-y-0.5 hover:bg-slate-50 rounded"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-slate-900 truncate">{thr.topic}</span>
                              <span className="text-[11px] font-semibold uppercase text-orange-700 shrink-0">
                                {thr.status}
                              </span>
                            </div>
                            <div className="text-slate-500 truncate">
                              {thr.senderName} ({thr.senderRole}) — {thr.lastMessage}
                            </div>
                          </button>
                        ))}
                        {requests.slice(0, 2).map((req) => (
                          <button
                            key={req.id}
                            type="button"
                            onClick={() => {
                              setInquiryView('requests');
                              selectTab('inquiries');
                            }}
                            className="w-full text-left py-2.5 space-y-0.5 hover:bg-slate-50 rounded"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-slate-900 truncate">
                                Request: {req.productName}
                              </span>
                              <span className="text-[11px] font-semibold text-emerald-700 shrink-0">
                                {req.status.replace(/_/g, ' ')}
                              </span>
                            </div>
                            <div className="text-slate-500 truncate">
                              {req.studentName} · {req.institution}
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {(popularProductStats.length > 0 || institutionCounts.length > 0) && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                    <h2 className="text-sm font-bold text-slate-900">
                      Top Ordered Products
                    </h2>
                    {popularProductStats.length === 0 ? (
                      <p className="text-xs text-slate-500">No order volume recorded yet.</p>
                    ) : (
                      <div className="divide-y divide-slate-100 text-xs">
                        {popularProductStats.map((item, idx) => (
                          <div key={idx} className="py-2.5 flex items-center justify-between">
                            <span className="font-medium text-slate-800">{item.name}</span>
                            <span className="font-mono tabular-nums text-slate-600">
                              {item.units} units · {item.revenue.toLocaleString('en-US')} ₽
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                    <h2 className="text-sm font-bold text-slate-900">
                      Students by University
                    </h2>
                    {institutionCounts.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        {isFirebaseAdmin
                          ? 'No student registrations loaded yet.'
                          : 'Connect Cloud Sync in the header to inspect registered student profiles.'}
                      </p>
                    ) : (
                      <div className="divide-y divide-slate-100 text-xs">
                        {institutionCounts.slice(0, 6).map((inst) => (
                          <div
                            key={inst.university}
                            className="py-2.5 flex items-center justify-between"
                          >
                            <span className="font-medium text-slate-800 truncate">
                              {inst.university}
                            </span>
                            <span className="font-mono tabular-nums text-slate-600 shrink-0">
                              {inst.total} students
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ORDERS */}
          {activeTab === 'orders' && (
            <div className="space-y-4">
              <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[240px]">
                  <div className="relative flex-1 min-w-[200px] max-w-sm">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="search"
                      value={orderSearch}
                      onChange={(e) => setOrderSearch(e.target.value)}
                      placeholder="Search order #, student, university..."
                      className="w-full pl-8 pr-3 py-2 text-xs border border-slate-300 rounded-lg"
                    />
                  </div>
                  <select
                    aria-label="Filter orders by status"
                    value={orderStatusFilter}
                    onChange={(e) => setOrderStatusFilter(e.target.value)}
                    className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="ALL">All Statuses ({orders.length})</option>
                    <option value="order_received">Order Received</option>
                    <option value="order_confirmed">Order Confirmed</option>
                    <option value="preparing_order">Preparing Order</option>
                    <option value="out_for_delivery">Out for Delivery</option>
                    <option value="delivered">Delivered</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>

                <button
                  type="button"
                  onClick={handleExportOrdersCsv}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  <Download className="w-4 h-4" />
                  Export Orders CSV
                </button>
              </div>

              {filteredOrders.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-xs text-slate-500">
                  No orders found matching the current filters.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredOrders.map((order) => (
                    <div
                      key={order.id}
                      className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
                    >
                      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                        <div className="text-xs space-y-1">
                          <div className="font-mono font-bold text-slate-900">
                            #{order.orderNumber} · {order.totalRub.toLocaleString('en-US')} ₽ ·{' '}
                            {order.deliveryDate} ({order.deliverySlot})
                          </div>
                          <div className="text-slate-800 font-semibold">
                            {order.studentName} ({order.studentEmail || 'No email'}) ·{' '}
                            {order.university}
                          </div>
                          <div className="text-slate-500">
                            {order.city} — {order.accommodationType}: {order.accommodationName},
                            Room {order.deliveryAddress?.apartmentOrRoom || '—'} ·{' '}
                            {order.deliveryAddress?.contactNumber || ''}
                          </div>
                          {order.items?.length > 0 && (
                            <div className="pt-1 text-slate-600">
                              Items:{' '}
                              {order.items
                                .map((it) => `${it.name} (${it.variantLabel}) × ${it.quantity}`)
                                .join(', ')}
                            </div>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <select
                            aria-label={`Order status for ${order.orderNumber}`}
                            value={order.status}
                            onChange={(e) =>
                              handleUpdateOrderStatus(order.id, e.target.value as OrderStatus)
                            }
                            className="px-2.5 py-2 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                          >
                            <option value="order_received">Order Received</option>
                            <option value="order_confirmed">Order Confirmed</option>
                            <option value="preparing_order">Preparing Order</option>
                            <option value="out_for_delivery">Out for Delivery</option>
                            <option value="delivered">Delivered</option>
                            <option value="cancelled">Cancelled</option>
                          </select>

                          <select
                            aria-label={`Payment status for ${order.orderNumber}`}
                            value={order.paymentStatus}
                            onChange={(e) =>
                              handleUpdateOrderStatus(
                                order.id,
                                order.status,
                                e.target.value as PaymentStatus
                              )
                            }
                            className="px-2.5 py-2 text-xs font-semibold border border-slate-300 rounded-lg bg-slate-50"
                          >
                            <option value="pending_cod">Pending COD</option>
                            <option value="awaiting_gateway_configuration">Awaiting Gateway</option>
                            <option value="paid">Paid</option>
                            <option value="cancelled">Cancelled</option>
                          </select>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* INDIA -> RUSSIA SHIPMENTS */}
          {activeTab === 'shipments' && (
            <div className="space-y-5">
              <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Search Code / Student
                  </label>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="search"
                      value={shipSearch}
                      onChange={(e) => setShipSearch(e.target.value)}
                      placeholder="GS-IND-..."
                      className="w-full pl-8 pr-2.5 py-2 text-xs border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Russian University
                  </label>
                  <select
                    value={shipUniFilter}
                    onChange={(e) => setShipUniFilter(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="ALL">All Universities ({shipments.length})</option>
                    {shipmentUniversities.map((u) => (
                      <option key={u} value={u}>
                        {u} ({shipments.filter((s) => s.university === u).length})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Stage</label>
                  <select
                    value={shipStatusFilter}
                    onChange={(e) => setShipStatusFilter(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="ALL">All Stages</option>
                    {SHIPMENT_STAGES.map((st) => (
                      <option key={st.key} value={st.key}>
                        {st.en}
                      </option>
                    ))}
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Bulk Batch Code
                  </label>
                  <input
                    type="text"
                    value={shipBatchDraft}
                    onChange={(e) => setShipBatchDraft(e.target.value.toUpperCase())}
                    placeholder="RUDN-AIR-DEC"
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleBulkConsolidateUniversity}
                  className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg whitespace-nowrap"
                >
                  Consolidate Filtered
                </button>
              </div>

              {filteredShipments.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-xs text-slate-500">
                  No India-to-Russia shipments match the current filters.
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredShipments.map((ship) => {
                    const draft = shipEdits[ship.id] || {
                      status: ship.status,
                      paymentStatus: ship.paymentStatus,
                      actualWeightKg: ship.actualWeightKg,
                      shippingFeeRub: ship.shippingFeeRub,
                      bulkBatchCode: ship.bulkBatchCode,
                      adminNote: ship.adminNote,
                    };
                    return (
                      <div
                        key={ship.id}
                        className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
                      >
                        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                          <div className="space-y-1 text-xs">
                            <div className="font-mono font-bold text-slate-900">
                              {ship.trackingCode} · Hub {ship.indiaHubCode} ·{' '}
                              {ship.serviceType.replace(/_/g, ' ')} ·{' '}
                              <span className="text-orange-700">
                                {ship.itemCategory.replace(/_/g, ' ')}
                              </span>
                            </div>
                            <div className="text-sm font-bold text-slate-900">
                              {ship.studentName} ({ship.studentPhone}) → {ship.university} (
                              {ship.russiaCity})
                            </div>
                            <div className="text-slate-600">Hostel: {ship.hostelAddress}</div>
                            <div className="text-slate-600">
                              India Contact: {ship.senderName} ({ship.senderPhone},{' '}
                              {ship.senderIndiaCity})
                              {ship.indiaCourierTracking
                                ? ` · Domestic AWB: ${ship.indiaCourierTracking}`
                                : ''}
                            </div>
                            <div className="text-slate-800 font-medium pt-1">
                              Items: {ship.itemDescription}
                            </div>
                            {ship.shoppingLinks && (
                              <div className="text-orange-700 font-mono break-all">
                                Links: {ship.shoppingLinks}
                              </div>
                            )}
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 lg:min-w-[440px] text-xs">
                            <div>
                              <label className="block font-semibold text-slate-600 mb-1">Stage</label>
                              <select
                                value={draft.status}
                                onChange={(e) =>
                                  setShipEdits((prev) => ({
                                    ...prev,
                                    [ship.id]: { ...draft, status: e.target.value as ShipmentStatus },
                                  }))
                                }
                                className="w-full px-2 py-1.5 border border-slate-300 rounded-lg bg-white"
                              >
                                {SHIPMENT_STAGES.map((st) => (
                                  <option key={st.key} value={st.key}>
                                    {st.en}
                                  </option>
                                ))}
                                <option value="cancelled">Cancelled</option>
                              </select>
                            </div>

                            <div>
                              <label className="block font-semibold text-slate-600 mb-1">
                                Payment
                              </label>
                              <select
                                value={draft.paymentStatus}
                                onChange={(e) =>
                                  setShipEdits((prev) => ({
                                    ...prev,
                                    [ship.id]: {
                                      ...draft,
                                      paymentStatus: e.target.value as ShipmentPaymentStatus,
                                    },
                                  }))
                                }
                                className="w-full px-2 py-1.5 border border-slate-300 rounded-lg bg-white"
                              >
                                <option value="quote_pending">Quote Pending</option>
                                <option value="awaiting_payment">Awaiting Payment</option>
                                <option value="cod_on_hostel_delivery">COD Hostel Delivery</option>
                                <option value="paid">Paid</option>
                                <option value="cancelled">Cancelled</option>
                              </select>
                            </div>

                            <div>
                              <label className="block font-semibold text-slate-600 mb-1">
                                Bulk Batch
                              </label>
                              <input
                                type="text"
                                value={draft.bulkBatchCode}
                                onChange={(e) =>
                                  setShipEdits((prev) => ({
                                    ...prev,
                                    [ship.id]: {
                                      ...draft,
                                      bulkBatchCode: e.target.value.toUpperCase(),
                                    },
                                  }))
                                }
                                placeholder="RUDN-W50"
                                className="w-full px-2 py-1.5 border border-slate-300 rounded-lg font-mono"
                              />
                            </div>

                            <div>
                              <label className="block font-semibold text-slate-600 mb-1">
                                Actual Weight (kg)
                              </label>
                              <input
                                type="number"
                                step="0.1"
                                min={0}
                                value={draft.actualWeightKg}
                                onChange={(e) =>
                                  setShipEdits((prev) => ({
                                    ...prev,
                                    [ship.id]: {
                                      ...draft,
                                      actualWeightKg: Number(e.target.value),
                                    },
                                  }))
                                }
                                className="w-full px-2 py-1.5 border border-slate-300 rounded-lg font-mono"
                              />
                            </div>

                            <div>
                              <label className="block font-semibold text-slate-600 mb-1">
                                Fee (RUB)
                              </label>
                              <input
                                type="number"
                                min={0}
                                value={draft.shippingFeeRub}
                                onChange={(e) =>
                                  setShipEdits((prev) => ({
                                    ...prev,
                                    [ship.id]: {
                                      ...draft,
                                      shippingFeeRub: Number(e.target.value),
                                    },
                                  }))
                                }
                                className="w-full px-2 py-1.5 border border-slate-300 rounded-lg font-mono"
                              />
                            </div>

                            <div className="flex items-end">
                              <button
                                type="button"
                                onClick={() => handleSaveShipmentUpdate(ship)}
                                className="w-full py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg"
                              >
                                Save &amp; Sync
                              </button>
                            </div>

                            <div className="col-span-2 sm:col-span-3">
                              <input
                                type="text"
                                value={draft.adminNote}
                                onChange={(e) =>
                                  setShipEdits((prev) => ({
                                    ...prev,
                                    [ship.id]: { ...draft, adminNote: e.target.value },
                                  }))
                                }
                                placeholder="Optional status note visible to student/parent..."
                                className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg"
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* UNIFIED INQUIRIES (24/7 Support Conversations + Product Sourcing Requests) */}
          {activeTab === 'inquiries' && (
            <div className="space-y-4">
              <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3">
                <div className="flex flex-wrap gap-1 w-full sm:w-auto p-1 bg-slate-100 rounded-lg border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setInquiryView('conversations')}
                    className={`flex-1 sm:flex-initial justify-center inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                      inquiryView === 'conversations'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                    Support Chats ({opsCounters.openChatInquiries} open)
                  </button>
                  <button
                    type="button"
                    onClick={() => setInquiryView('requests')}
                    className={`flex-1 sm:flex-initial justify-center inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                      inquiryView === 'requests'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    <Users className="w-3.5 h-3.5 shrink-0" />
                    Product Sourcing Requests ({opsCounters.openProductRequests} open)
                  </button>
                </div>

                <div className="relative w-full sm:flex-1 sm:min-w-[200px] sm:max-w-sm">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={inquirySearch}
                    onChange={(e) => setInquirySearch(e.target.value)}
                    placeholder="Search inquiries, parents, students, products..."
                    className="w-full pl-8 pr-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              {inquiryView === 'conversations' ? (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
                    <div className="p-3 border-b border-slate-200 bg-slate-50 flex flex-wrap gap-1.5">
                      {[
                        { id: 'ALL', label: `All (${supportThreads.length})` },
                        { id: 'open', label: 'Open' },
                        { id: 'parent', label: 'Parents' },
                        { id: 'student', label: 'Students' },
                      ].map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setSupportFilter(f.id as typeof supportFilter)}
                          className={`px-2.5 py-1 text-xs font-semibold rounded-md ${
                            supportFilter === f.id
                              ? 'bg-slate-900 text-white'
                              : 'bg-white text-slate-600 border border-slate-200'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                    <div className="divide-y divide-slate-100 max-h-[520px] overflow-y-auto">
                      {filteredThreads.length === 0 ? (
                        <div className="p-8 text-center text-xs text-slate-500">
                          No support conversations in this view yet.
                        </div>
                      ) : (
                        filteredThreads.map((thr) => (
                          <button
                            key={thr.id}
                            type="button"
                            onClick={() => setActiveThreadId(thr.id)}
                            className={`w-full text-left p-4 space-y-1 hover:bg-slate-50 transition-colors ${
                              activeThreadId === thr.id ? 'bg-orange-50/70' : ''
                            }`}
                          >
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="font-bold text-orange-700 uppercase">
                                {thr.senderRole} · {thr.status}
                              </span>
                              <span className="text-slate-400 truncate max-w-[140px]">
                                {thr.university}
                              </span>
                            </div>
                            <div className="text-sm font-bold text-slate-900">{thr.topic}</div>
                            <div className="text-xs text-slate-600 truncate">
                              {thr.senderName} ({thr.senderContact}) — {thr.lastMessage}
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  </div>

                  <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl flex flex-col min-h-[420px] max-h-[580px] overflow-hidden">
                    {!activeThreadId ? (
                      <div className="flex-1 flex items-center justify-center p-8 text-xs text-slate-500">
                        Select a student or parent conversation on the left to reply live.
                      </div>
                    ) : (
                      (() => {
                        const activeThread = supportThreads.find((t) => t.id === activeThreadId);
                        return (
                          <>
                            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
                              <div className="text-xs">
                                <div className="font-bold text-slate-900 text-sm">
                                  {activeThread?.topic}
                                </div>
                                <div className="text-slate-500">
                                  {activeThread?.senderName} ({activeThread?.senderRole}) ·{' '}
                                  {activeThread?.senderContact}
                                </div>
                              </div>
                              {activeThread && (
                                <button
                                  type="button"
                                  onClick={() => handleToggleThreadStatus(activeThread)}
                                  className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 bg-white hover:bg-slate-100 whitespace-nowrap"
                                >
                                  {activeThread.status === 'open'
                                    ? 'Mark Resolved'
                                    : 'Reopen Thread'}
                                </button>
                              )}
                            </div>

                            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/40">
                              {threadMessages.length === 0 ? (
                                <div className="text-center text-xs text-slate-500 py-8">
                                  No messages loaded yet.
                                </div>
                              ) : (
                                threadMessages.map((m) => {
                                  const isAdminMsg = m.authorType === 'admin';
                                  return (
                                    <div
                                      key={m.id}
                                      className={`flex flex-col ${
                                        isAdminMsg ? 'items-end' : 'items-start'
                                      }`}
                                    >
                                      <div className="text-[10px] text-slate-500 mb-0.5">
                                        {isAdminMsg
                                          ? `Coordinator (${m.senderName})`
                                          : `${m.authorType} · ${m.senderName}`}
                                      </div>
                                      <div
                                        className={`max-w-[82%] px-3.5 py-2 rounded-xl text-xs leading-relaxed ${
                                          isAdminMsg
                                            ? 'bg-slate-900 text-white'
                                            : 'bg-white border border-slate-200 text-slate-800'
                                        }`}
                                      >
                                        {m.text}
                                      </div>
                                    </div>
                                  );
                                })
                              )}
                            </div>

                            <form
                              onSubmit={handleSendAdminReply}
                              className="p-3 border-t border-slate-200 flex gap-2 bg-white"
                            >
                              <input
                                type="text"
                                value={adminReplyText}
                                onChange={(e) => setAdminReplyText(e.target.value)}
                                placeholder="Reply to student or parent..."
                                className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg"
                              />
                              <button
                                type="submit"
                                disabled={sendingReply || !adminReplyText.trim()}
                                className="px-4 py-2 bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5"
                              >
                                <Send className="w-3.5 h-3.5" />
                                Send
                              </button>
                            </form>
                          </>
                        );
                      })()
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredRequests.length === 0 ? (
                    <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-xs text-slate-500">
                      No product sourcing requests submitted yet.
                    </div>
                  ) : (
                    filteredRequests.map((req) => (
                      <div
                        key={req.id}
                        className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row gap-4 justify-between"
                      >
                        <div className="flex gap-4">
                          {req.referenceImageUrl && (
                            <img
                              src={req.referenceImageUrl}
                              alt={req.productName}
                              referrerPolicy="no-referrer"
                              className="w-20 h-20 object-cover rounded-lg border border-slate-200 shrink-0"
                            />
                          )}
                          <div className="space-y-1 text-xs">
                            <div className="text-slate-500">
                              {req.studentName} ({req.studentEmail}) · {req.institution}
                            </div>
                            <div className="text-base font-bold text-slate-900">
                              {req.productName}
                            </div>
                            <div className="text-slate-700">
                              Brand: {req.brandPreference} · Qty: {req.requiredQuantity} ×{' '}
                              {req.packetCount} pkts · Budget: {req.expectedBudgetRub} ₽
                            </div>
                            <div className="text-slate-500">Address: {req.deliveryAddress}</div>
                            {req.additionalInstructions && (
                              <div className="text-slate-600 italic">
                                Note: {req.additionalInstructions}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-col gap-2 min-w-[240px]">
                          <select
                            aria-label={`Request status for ${req.productName}`}
                            value={req.status}
                            onChange={(e) =>
                              handleUpdateRequest(
                                req,
                                e.target.value as ProductRequestStatus,
                                req.adminNote
                              )
                            }
                            className="px-3 py-2 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                          >
                            <option value="requested">Requested</option>
                            <option value="sourcing">Sourcing from India</option>
                            <option value="available_notified">Available — Student Notified</option>
                            <option value="closed">Closed</option>
                          </select>
                          <input
                            type="text"
                            defaultValue={req.adminNote}
                            placeholder="Add update note (blur to save)"
                            onBlur={(e) => {
                              if (e.target.value !== req.adminNote) {
                                handleUpdateRequest(req, req.status, e.target.value);
                              }
                            }}
                            className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                          />
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          )}

          {/* STUDENTS & UNIVERSITIES */}
          {activeTab === 'students' && (
            <div className="space-y-5">
              {!isFirebaseAdmin ? (
                <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3 max-w-xl mx-auto">
                  <ShieldCheck className="w-8 h-8 text-emerald-700 mx-auto" />
                  <h2 className="text-base font-bold text-slate-900">
                    Connect Cloud Sync to Browse Registered Student Accounts
                  </h2>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Student profile directories and saved hostel addresses are stored securely in Firebase. Click below to link your owner Google account when you need to inspect student profiles.
                  </p>
                  {onConnectFirebaseAdmin && (
                    <button
                      type="button"
                      onClick={onConnectFirebaseAdmin}
                      className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      Connect Cloud Sync
                    </button>
                  )}
                </div>
              ) : (
                <>
                  <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        Filter by University
                      </label>
                      <select
                        value={filterUni}
                        onChange={(e) => setFilterUni(e.target.value)}
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                      >
                        <option value="ALL">All Universities ({students.length})</option>
                        {uniqueUniversities.map((u) => (
                          <option key={u} value={u}>
                            {u} ({students.filter((s) => s.university === u).length})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        Filter by City
                      </label>
                      <select
                        value={filterCity}
                        onChange={(e) => setFilterCity(e.target.value)}
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                      >
                        <option value="ALL">All Cities</option>
                        {uniqueCities.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        Accommodation Type
                      </label>
                      <select
                        value={filterAccommodation}
                        onChange={(e) => setFilterAccommodation(e.target.value)}
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                      >
                        <option value="ALL">All Types</option>
                        {ACCOMMODATION_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                        <tr>
                          <th className="py-3 px-4 font-semibold">Student</th>
                          <th className="py-3 px-4 font-semibold">Institution &amp; City</th>
                          <th className="py-3 px-4 font-semibold">Accommodation</th>
                          <th className="py-3 px-4 font-semibold">Contact</th>
                          <th className="py-3 px-4 font-semibold text-right">Addresses</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredStudents.map((s) => (
                          <React.Fragment key={s.uid}>
                            <tr className="hover:bg-slate-50">
                              <td className="py-3 px-4">
                                <div className="font-semibold text-slate-900">{s.fullName}</div>
                                <div className="text-slate-500">{s.email}</div>
                              </td>
                              <td className="py-3 px-4">
                                <div className="font-medium text-slate-800">{s.university}</div>
                                <div className="text-slate-500">
                                  {s.city}, {s.country}
                                </div>
                              </td>
                              <td className="py-3 px-4">
                                <div className="font-medium text-slate-800">
                                  {s.accommodationType}
                                </div>
                                <div className="text-slate-500">{s.accommodationName || '—'}</div>
                              </td>
                              <td className="py-3 px-4 font-mono">{s.mobile}</td>
                              <td className="py-3 px-4 text-right">
                                <button
                                  type="button"
                                  onClick={() => inspectStudentAddresses(s.uid)}
                                  className="px-3 py-1.5 text-xs font-semibold text-orange-700 bg-orange-50 rounded-md hover:bg-orange-100"
                                >
                                  {inspectedStudentId === s.uid ? 'Hide' : 'View'} Addresses
                                </button>
                              </td>
                            </tr>
                            {inspectedStudentId === s.uid && (
                              <tr className="bg-slate-50">
                                <td colSpan={5} className="px-4 py-3">
                                  {inspectedAddresses.length === 0 ? (
                                    <span className="text-slate-500">
                                      No saved delivery addresses for this student.
                                    </span>
                                  ) : (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                      {inspectedAddresses.map((a) => (
                                        <div
                                          key={a.id}
                                          className="bg-white p-3 rounded-lg border border-slate-200"
                                        >
                                          <div className="font-bold text-slate-900">{a.label}</div>
                                          <div className="text-slate-700">
                                            {a.accommodationName}, Bldg {a.buildingNumber},{' '}
                                            {a.streetName}, {a.apartmentOrRoom}
                                          </div>
                                          <div className="text-slate-500 font-mono">
                                            {a.city} · {a.postalCode} · {a.contactNumber}
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          )}

          {/* PRODUCTS CATALOG */}
          {activeTab === 'catalog' && (
            <div className="space-y-4">
              <div className="flex flex-wrap justify-between items-center gap-3">
                <h2 className="text-base font-bold text-slate-900">
                  Catalog &amp; Inventory ({products.length})
                </h2>
                {isFirebaseAdmin ? (
                  <button
                    type="button"
                    onClick={() => openProductEditor()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-orange-600 text-white text-xs font-semibold rounded-lg hover:bg-orange-700"
                  >
                    <Plus className="w-4 h-4" />
                    Add Product
                  </button>
                ) : (
                  onConnectFirebaseAdmin && (
                    <button
                      type="button"
                      onClick={onConnectFirebaseAdmin}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-700 text-white text-xs font-semibold rounded-lg hover:bg-emerald-800"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      Connect Cloud Sync to Edit SKUs
                    </button>
                  )
                )}
              </div>

              {showProductForm && isFirebaseAdmin && (
                <form
                  onSubmit={handleSaveProduct}
                  className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
                >
                  <h3 className="text-sm font-bold text-slate-900">
                    {editingProduct ? `Edit: ${editingProduct.name}` : 'Create New Product'}
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Name (EN) *
                      </label>
                      <input
                        type="text"
                        required
                        value={pName}
                        onChange={(e) => setPName(e.target.value)}
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Name (RU)
                      </label>
                      <input
                        type="text"
                        value={pNameRu}
                        onChange={(e) => setPNameRu(e.target.value)}
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Brand *
                      </label>
                      <input
                        type="text"
                        required
                        value={pBrand}
                        onChange={(e) => setPBrand(e.target.value)}
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Category
                      </label>
                      <select
                        value={pCategory}
                        onChange={(e) => setPCategory(e.target.value as ProductCategory)}
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                      >
                        {Object.entries(CATEGORY_META).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v.en}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Base Price (RUB) *
                      </label>
                      <input
                        type="number"
                        min={1}
                        required
                        value={pPrice}
                        onChange={(e) => setPPrice(Number(e.target.value))}
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Stock Qty *
                      </label>
                      <input
                        type="number"
                        min={0}
                        required
                        value={pStock}
                        onChange={(e) => setPStock(Number(e.target.value))}
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Pack Type
                      </label>
                      <select
                        value={pPackType}
                        onChange={(e) => setPPackType(e.target.value as 'weight' | 'packaged')}
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                      >
                        <option value="weight">Weight-based (100g–2kg + Custom)</option>
                        <option value="packaged">Standard Packaged Units</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Default Unit Label
                      </label>
                      <input
                        type="text"
                        value={pUnit}
                        onChange={(e) => setPUnit(e.target.value)}
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Product Image URL / Upload
                      </label>
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={pImageUrl}
                          onChange={(e) => setPImageUrl(e.target.value)}
                          className="flex-1 px-2.5 py-2 text-xs border border-slate-300 rounded-lg"
                        />
                        <label className="px-2.5 py-2 border border-slate-300 rounded-lg bg-slate-50 hover:bg-slate-100 cursor-pointer flex items-center">
                          <ImagePlus className="w-4 h-4 text-orange-600" />
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleProductImageUpload}
                            className="hidden"
                          />
                        </label>
                      </div>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Description (EN)
                      </label>
                      <input
                        type="text"
                        value={pDesc}
                        onChange={(e) => setPDesc(e.target.value)}
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Description (RU)
                      </label>
                      <input
                        type="text"
                        value={pDescRu}
                        onChange={(e) => setPDescRu(e.target.value)}
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-4 text-xs font-medium text-slate-700">
                    <label className="flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={pPopular}
                        onChange={(e) => setPPopular(e.target.checked)}
                      />
                      Popular Among Students
                    </label>
                    <label className="flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={pRecentlyAdded}
                        onChange={(e) => setPRecentlyAdded(e.target.checked)}
                      />
                      Recently Added
                    </label>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowProductForm(false)}
                      className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 text-xs font-semibold text-white bg-orange-600 rounded-lg hover:bg-orange-700"
                    >
                      Save Product
                    </button>
                  </div>
                </form>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {products.map((p) => (
                  <div
                    key={p.id}
                    className="bg-white border border-slate-200 rounded-xl p-4 flex gap-3.5 items-center"
                  >
                    <div className="w-16 h-16 rounded-lg overflow-hidden bg-slate-50 shrink-0 border border-slate-100">
                      <ProductImage src={p.imageUrl} alt={p.name} category={p.category} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs text-slate-500">
                        {p.brand} · {p.category}
                      </div>
                      <div className="text-sm font-bold text-slate-900 truncate">{p.name}</div>
                      <div className="text-xs font-mono tabular-nums text-slate-700 mt-0.5">
                        {p.basePriceRub} ₽ · Stock: {p.stockQty}
                      </div>
                    </div>
                    {isFirebaseAdmin && (
                      <div className="flex flex-col gap-1.5">
                        <button
                          type="button"
                          onClick={() => openProductEditor(p)}
                          className="p-1.5 text-slate-600 hover:text-orange-600 rounded border border-slate-200"
                          aria-label={`Edit ${p.name}`}
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteProduct(p.id)}
                          className="p-1.5 text-slate-500 hover:text-red-600 rounded border border-slate-200"
                          aria-label={`Delete ${p.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* WEBSITE EDITOR */}
          {activeTab === 'site_editor' && (
            <SiteContentEditor
              siteContent={siteContent}
              adminBearerToken={adminBearerToken}
              isFirebaseAdmin={isFirebaseAdmin}
              onPublished={onUpdateSiteContent}
              onStatusBanner={setStatusBanner}
              onPreviewStorefront={() => onExitToStorefront?.()}
            />
          )}

          {/* SETTINGS & COUPONS */}
          {activeTab === 'settings' && (
            <>
              {!isFirebaseAdmin ? (
                <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3 max-w-xl mx-auto">
                  <ShieldCheck className="w-8 h-8 text-emerald-700 mx-auto" />
                  <h2 className="text-base font-bold text-slate-900">
                    Connect Cloud Sync to Modify Store Delivery Fees &amp; Coupons
                  </h2>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Delivery fees, student discounts, and promotional coupons live in Firestore. Connect your owner Google account to edit live store rules.
                  </p>
                  {onConnectFirebaseAdmin && (
                    <button
                      type="button"
                      onClick={onConnectFirebaseAdmin}
                      className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      Connect Cloud Sync
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <form
                    onSubmit={handleSaveSettings}
                    className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
                  >
                    <h2 className="text-base font-bold text-slate-900">
                      Delivery Charges, Limits &amp; Gateway Settings
                    </h2>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">
                          Delivery Fee (RUB)
                        </label>
                        <input
                          type="number"
                          value={sDeliveryFee}
                          onChange={(e) => setSDeliveryFee(Number(e.target.value))}
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">
                          Free Delivery Threshold (RUB)
                        </label>
                        <input
                          type="number"
                          value={sFreeThreshold}
                          onChange={(e) => setSFreeThreshold(Number(e.target.value))}
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">
                          Minimum Order Amount (RUB)
                        </label>
                        <input
                          type="number"
                          value={sMinOrder}
                          onChange={(e) => setSMinOrder(Number(e.target.value))}
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">
                          Student Auto-Discount (%)
                        </label>
                        <input
                          type="number"
                          value={sStudentDisc}
                          onChange={(e) => setSStudentDisc(Number(e.target.value))}
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">
                          Referral Bonus (RUB)
                        </label>
                        <input
                          type="number"
                          value={sReferralDisc}
                          onChange={(e) => setSReferralDisc(Number(e.target.value))}
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">
                          WhatsApp Support Number
                        </label>
                        <input
                          type="text"
                          value={sWhatsapp}
                          onChange={(e) => setSWhatsapp(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                        />
                      </div>
                      <div className="col-span-2">
                        <label className="block font-semibold text-slate-700 mb-1">
                          Support Email
                        </label>
                        <input
                          type="email"
                          value={sSupportEmail}
                          onChange={(e) => setSSupportEmail(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                        />
                      </div>
                    </div>
                    <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                      <input
                        type="checkbox"
                        checked={sGatewayReady}
                        onChange={(e) => setSGatewayReady(e.target.checked)}
                      />
                      Enable Live Russian Payment Gateway (check only after merchant keys are live)
                    </label>
                    <button
                      type="submit"
                      className="px-5 py-2.5 bg-orange-600 text-white text-xs font-semibold rounded-lg hover:bg-orange-700"
                    >
                      Save Settings
                    </button>
                  </form>

                  <form
                    onSubmit={handleCreateCoupon}
                    className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 h-fit"
                  >
                    <h2 className="text-base font-bold text-slate-900">Manage Discount Coupons</h2>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <input
                        type="text"
                        placeholder="CODE (e.g. WINTER15)"
                        value={cCode}
                        onChange={(e) => setCCode(e.target.value)}
                        className="px-3 py-2 border border-slate-300 rounded-lg uppercase font-mono"
                      />
                      <select
                        value={cType}
                        onChange={(e) => setCType(e.target.value as 'percent' | 'fixed')}
                        className="px-3 py-2 border border-slate-300 rounded-lg bg-white"
                      >
                        <option value="percent">Percentage (%)</option>
                        <option value="fixed">Fixed RUB (₽)</option>
                      </select>
                      <input
                        type="number"
                        placeholder="Discount Value"
                        value={cValue}
                        onChange={(e) => setCValue(Number(e.target.value))}
                        className="px-3 py-2 border border-slate-300 rounded-lg font-mono"
                      />
                      <input
                        type="number"
                        placeholder="Min Subtotal RUB"
                        value={cMin}
                        onChange={(e) => setCMin(Number(e.target.value))}
                        className="px-3 py-2 border border-slate-300 rounded-lg font-mono"
                      />
                      <input
                        type="text"
                        placeholder="Description"
                        value={cDesc}
                        onChange={(e) => setCDesc(e.target.value)}
                        className="col-span-2 px-3 py-2 border border-slate-300 rounded-lg"
                      />
                    </div>
                    <button
                      type="submit"
                      className="px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg"
                    >
                      Save Coupon
                    </button>
                    <div className="pt-2 divide-y divide-slate-100 text-xs">
                      {coupons.map((c) => (
                        <div key={c.code} className="py-2 flex items-center justify-between">
                          <span>
                            <strong className="font-mono">{c.code}</strong> · {c.description}
                          </span>
                          <span className="font-mono text-emerald-700">
                            {c.discountType === 'percent'
                              ? `${c.discountValue}%`
                              : `${c.discountValue} ₽`}
                          </span>
                        </div>
                      ))}
                    </div>
                  </form>
                </div>
              )}
            </>
          )}

          {/* ADMIN LOGINS (2) */}
          {activeTab === 'admin_accounts' && (
            <div className="space-y-5">
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
                <h2 className="text-base font-bold text-slate-900">
                  Manage 2 Website Admin Logins
                </h2>
                <p className="text-xs text-slate-500">
                  Both Admin 1 and Admin 2 sign in at <span className="font-mono">/admin</span> or via the installed Dhiresh Admin App to view orders, shipments, inquiries, and edit the storefront.
                </p>
              </div>

              {accountError && (
                <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-800">
                  {accountError}
                </div>
              )}

              {accountsLoading ? (
                <div className="py-10 text-center text-xs text-slate-500">
                  Loading admin accounts...
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {(['admin1', 'admin2'] as AdminSlot[]).map((slot) => {
                    const info = adminAccounts.find((a) => a.slot === slot);
                    const draft = accountDrafts[slot] || { username: '', password: '' };
                    const isSelf = adminSession?.slot === slot;
                    return (
                      <div
                        key={slot}
                        className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <KeyRound
                              className={`w-4 h-4 ${
                                slot === 'admin1' ? 'text-orange-600' : 'text-emerald-700'
                              }`}
                            />
                            <h3 className="text-sm font-bold text-slate-900">
                              {slot === 'admin1' ? 'Admin 1 Account' : 'Admin 2 Account'}
                            </h3>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                              info?.configured
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                : 'bg-amber-50 text-amber-800 border border-amber-200'
                            }`}
                          >
                            {isSelf ? 'Signed In Now' : info?.configured ? 'Active' : 'Not Set'}
                          </span>
                        </div>

                        {info?.source === 'env' && (
                          <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-900">
                            Currently using initial server secret. Save below to set a custom username and password.
                          </div>
                        )}

                        <div className="space-y-3">
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                              Username or Email
                            </label>
                            <input
                              type="text"
                              value={draft.username}
                              onChange={(e) =>
                                setAccountDrafts((prev) => ({
                                  ...prev,
                                  [slot]: { ...prev[slot], username: e.target.value },
                                }))
                              }
                              placeholder={slot === 'admin1' ? 'e.g. admin1' : 'e.g. admin2'}
                              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                              {info?.configured
                                ? 'New Password (leave blank to keep current)'
                                : 'Set Password (min 8 characters)'}
                            </label>
                            <input
                              type="password"
                              value={draft.password}
                              onChange={(e) =>
                                setAccountDrafts((prev) => ({
                                  ...prev,
                                  [slot]: { ...prev[slot], password: e.target.value },
                                }))
                              }
                              placeholder={
                                info?.configured ? 'Optional unless changing' : 'Minimum 8 characters'
                              }
                              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                            />
                          </div>
                          <button
                            type="button"
                            disabled={savingAccountSlot === slot}
                            onClick={() => handleSaveAdminAccount(slot)}
                            className="w-full py-2 px-4 bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-semibold rounded-lg"
                          >
                            {savingAccountSlot === slot
                              ? 'Saving...'
                              : info?.configured
                              ? `Save ${slot === 'admin1' ? 'Admin 1' : 'Admin 2'} Username & Password`
                              : `Activate ${slot === 'admin1' ? 'Admin 1' : 'Admin 2'}`}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      <OfflineIndicator />
    </div>
  );
};
