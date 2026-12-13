export type Language = 'en' | 'ru';

export type ProductCategory =
  | 'masalas'
  | 'groceries'
  | 'personal_care'
  | 'medicines'
  | 'utensils'
  | 'household';

export type AccommodationType =
  | 'Hostel'
  | 'PG'
  | 'Apartment'
  | 'University accommodation'
  | 'Other';

export type OrderStatus =
  | 'order_received'
  | 'order_confirmed'
  | 'preparing_order'
  | 'out_for_delivery'
  | 'delivered'
  | 'cancelled';

export type PaymentMethod =
  | 'yookassa_card_sbp'
  | 'sberpay_tinkoff'
  | 'cash_on_delivery';

export type PaymentStatus =
  | 'awaiting_gateway_configuration'
  | 'pending_cod'
  | 'paid'
  | 'cancelled';

export type ProductRequestStatus =
  | 'requested'
  | 'sourcing'
  | 'available_notified'
  | 'closed';

export interface ProductVariant {
  label: string;
  labelRu: string;
  weightGrams: number;
  priceRub: number;
  sku: string;
}

export interface Product {
  id: string;
  name: string;
  nameRu: string;
  brand: string;
  category: ProductCategory;
  description: string;
  descriptionRu: string;
  imageUrl: string;
  basePriceRub: number;
  packType: 'weight' | 'packaged';
  variants: ProductVariant[];
  allowCustomWeight: boolean;
  customPricePer100gRub: number;
  unitLabel: string;
  stockQty: number;
  rating: number;
  reviewCount: number;
  popular: boolean;
  bestSeller: boolean;
  recentlyAdded: boolean;
  isMedicineLegalNote: string;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StudentProfile {
  uid: string;
  fullName: string;
  email: string;
  mobile: string;
  country: string;
  city: string;
  university: string;
  studentId: string;
  accommodationType: AccommodationType;
  accommodationName: string;
  accountType?: 'student' | 'parent';
  role: 'student';
  referralCode: string;
  referredBy: string;
  wishlist: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DeliveryAddress {
  id: string;
  userId: string;
  label: string;
  university: string;
  accommodationType: AccommodationType;
  accommodationName: string;
  buildingNumber: string;
  streetName: string;
  apartmentOrRoom: string;
  city: string;
  country: string;
  postalCode: string;
  contactNumber: string;
  deliveryInstructions: string;
  isDefault: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CartItem {
  cartKey: string;
  productId: string;
  name: string;
  nameRu: string;
  brand: string;
  category: ProductCategory;
  variantLabel: string;
  variantLabelRu: string;
  unitPriceRub: number;
  quantity: number;
  imageUrl: string;
  isCustomWeight?: boolean;
  customGrams?: number;
}

export interface OrderLineItem {
  productId: string;
  name: string;
  brand: string;
  variantLabel: string;
  quantity: number;
  unitPriceRub: number;
  lineTotalRub: number;
  imageUrl: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  studentName: string;
  studentEmail: string;
  university: string;
  city: string;
  accommodationType: string;
  accommodationName: string;
  isBulkOrder: boolean;
  sharedFlatmatesCount: number;
  items: OrderLineItem[];
  subtotalRub: number;
  deliveryFeeRub: number;
  discountRub: number;
  couponCode: string;
  totalRub: number;
  deliveryAddress: {
    university: string;
    accommodationType: string;
    accommodationName: string;
    buildingNumber: string;
    streetName: string;
    apartmentOrRoom: string;
    city: string;
    country: string;
    postalCode: string;
    contactNumber: string;
    deliveryInstructions: string;
  };
  deliverySlot: string;
  deliveryDate: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ProductRequest {
  id: string;
  userId: string;
  studentName: string;
  studentEmail: string;
  productName: string;
  brandPreference: string;
  requiredQuantity: string;
  packetCount: number;
  expectedBudgetRub: number;
  institution: string;
  deliveryAddress: string;
  additionalInstructions: string;
  referenceImageUrl: string;
  notifyWhenAvailable: boolean;
  status: ProductRequestStatus;
  adminNote: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StoreSettings {
  deliveryFeeRub: number;
  freeDeliveryThresholdRub: number;
  minOrderAmountRub: number;
  studentDiscountPercent: number;
  referralDiscountRub: number;
  whatsappNumber: string;
  supportEmail: string;
  paymentGatewayConfigured: boolean;
  updatedAt?: unknown;
}

export interface Coupon {
  code: string;
  discountType: 'percent' | 'fixed';
  discountValue: number;
  minSubtotalRub: number;
  active: boolean;
  description: string;
  updatedAt?: unknown;
}

export type ShipmentServiceType =
  | 'family_parcel_dropoff'
  | 'assisted_purchase_link'
  | 'clothes_online_order';

export type ShipmentItemCategory =
  | 'masalas'
  | 'utensils'
  | 'medicine_toiletries'
  | 'clothes'
  | 'mixed_care_package';

export type ShipmentStatus =
  | 'awaiting_indian_hub'
  | 'received_at_india_hub'
  | 'university_bulk_consolidated'
  | 'in_transit_russia'
  | 'out_for_hostel_delivery'
  | 'delivered'
  | 'cancelled';

export type ShipmentPaymentStatus =
  | 'quote_pending'
  | 'awaiting_payment'
  | 'cod_on_hostel_delivery'
  | 'paid'
  | 'cancelled';

export interface IndiaRussiaShipment {
  id: string;
  trackingCode: string;
  userId: string;
  submittedByRole: 'student' | 'parent';
  serviceType: ShipmentServiceType;
  itemCategory: ShipmentItemCategory;
  senderName: string;
  senderPhone: string;
  senderIndiaCity: string;
  indiaCourierTracking: string;
  indiaHubCode: string;
  studentName: string;
  studentPhone: string;
  university: string;
  russiaCity: string;
  hostelAddress: string;
  itemDescription: string;
  shoppingLinks: string;
  estimatedWeightKg: number;
  actualWeightKg: number;
  shippingFeeRub: number;
  bulkBatchCode: string;
  paymentStatus: ShipmentPaymentStatus;
  status: ShipmentStatus;
  adminNote: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PublicTrackingCard {
  trackingCode: string;
  ownerUid: string;
  serviceType: ShipmentServiceType;
  itemCategory: ShipmentItemCategory;
  university: string;
  russiaCity: string;
  bulkBatchCode: string;
  status: ShipmentStatus;
  updatedAt?: unknown;
}

export interface SupportThread {
  id: string;
  userId: string;
  senderRole: 'student' | 'parent';
  senderName: string;
  senderContact: string;
  university: string;
  topic: string;
  status: 'open' | 'resolved';
  lastMessage: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SupportMessage {
  id: string;
  threadId: string;
  senderUid: string;
  senderName: string;
  authorType: 'student' | 'parent' | 'admin';
  text: string;
  createdAt?: unknown;
}

export interface SiteTestimonial {
  name: string;
  role: string;
  quote: string;
}

export interface SiteContent {
  id: string;
  announcementEnabled: boolean;
  announcementTextEn: string;
  announcementTextRu: string;
  heroRegionTagEn: string;
  heroRegionTagRu: string;
  heroHeadlineEn: string;
  heroHeadlineRu: string;
  heroSubtitleEn: string;
  heroSubtitleRu: string;
  heroPrimaryCtaEn: string;
  heroPrimaryCtaRu: string;
  heroSecondaryCtaEn: string;
  heroSecondaryCtaRu: string;
  heroImageUrl: string;
  showPathwaysSection: boolean;
  pathwaysTitleEn: string;
  pathwaysTitleRu: string;
  pathwaysSubtitleEn: string;
  pathwaysSubtitleRu: string;
  showCategoriesSection: boolean;
  categoriesTitleEn: string;
  categoriesTitleRu: string;
  catImageMasalas: string;
  catImageGroceries: string;
  catImagePersonalCare: string;
  catImageMedicines: string;
  catImageUtensils: string;
  catImageHousehold: string;
  showSpotlightSection: boolean;
  showRequestBannerSection: boolean;
  requestBannerTitleEn: string;
  requestBannerTitleRu: string;
  requestBannerSubtitleEn: string;
  requestBannerSubtitleRu: string;
  showHowItWorksSection: boolean;
  howItWorksTitleEn: string;
  howItWorksTitleRu: string;
  step1Title: string;
  step1Body: string;
  step2Title: string;
  step2Body: string;
  step3Title: string;
  step3Body: string;
  showUniversitiesSection: boolean;
  showTestimonialsSection: boolean;
  testimonials: SiteTestimonial[];
  aboutTitleEn: string;
  aboutTitleRu: string;
  aboutBodyEn: string;
  aboutBodyRu: string;
  footerDescription: string;
  updatedAt?: unknown;
}
