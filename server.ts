import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import http from 'http';
import path from 'path';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';
import {
  type AdminAccountPublic,
  type AdminSlot,
  isValidAdminUsername,
  normalizeAdminUsername,
  validateAdminPassword,
  validateTwoAdminSetup,
} from './src/utils/adminAuth.ts';
import {
  createEmptyOpsStore,
  type OpsStoreData,
  sanitizeInquiryCreatePayload,
  sanitizeMessageReplyPayload,
  sanitizeOrderMirrorPayload,
  sanitizeRequestMirrorPayload,
  sanitizeShipmentMirrorPayload,
  VALID_ORDER_STATUSES,
  VALID_PAYMENT_STATUSES,
  VALID_REQUEST_STATUSES,
  VALID_SHIPMENT_PAYMENT_STATUSES,
  VALID_SHIPMENT_STATUSES,
} from './src/utils/opsStore.ts';

export interface VerifiedGoogleOwner {
  uid?: string;
  email: string;
  emailVerified: boolean;
  phoneNumber?: string;
}

export interface ApiAppOptions {
  rootDir?: string;
  env?: Record<string, string | undefined>;
  verifyFirebaseIdToken?: (idToken: string) => Promise<VerifiedGoogleOwner | null>;
}

const OWNER_ADMIN_EMAILS = [
  'shrishnaik007@gmail.com',
  'pednekardhiresh@gmail.com',
];

const TOKEN_TTL_MS = 1000 * 60 * 60 * 24; // 24 hours

interface AdminHashRecord {
  salt: string;
  hash: string;
  createdAt: string;
}

interface StoredAdminAccount {
  slot: AdminSlot;
  username: string;
  salt: string;
  hash: string;
  updatedAt: string;
}

interface AdminAccountsStore {
  admin1?: StoredAdminAccount;
  admin2?: StoredAdminAccount;
}

interface ResolvedAdminAccount {
  slot: AdminSlot;
  username: string;
  source: 'env' | 'store';
  envPassword?: string;
  salt?: string;
  hash?: string;
  updatedAt?: string;
}

interface VerifiedAdminPayload {
  slot: AdminSlot;
  username: string;
}

interface AuthenticatedAdminRequest extends Request {
  adminUser?: VerifiedAdminPayload;
}

function hashPassword(password: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

function sanitizeUrl(value: unknown, maxLen = 500): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim().slice(0, maxLen);
  if (!trimmed) return '';
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return trimmed;
    }
    return '';
  } catch {
    return '';
  }
}

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

const SITE_STRING_LIMITS: Record<string, number> = {
  announcementTextEn: 200,
  announcementTextRu: 200,
  heroRegionTagEn: 160,
  heroRegionTagRu: 160,
  heroHeadlineEn: 200,
  heroHeadlineRu: 200,
  heroSubtitleEn: 500,
  heroSubtitleRu: 500,
  heroPrimaryCtaEn: 80,
  heroPrimaryCtaRu: 80,
  heroSecondaryCtaEn: 80,
  heroSecondaryCtaRu: 80,
  pathwaysTitleEn: 140,
  pathwaysTitleRu: 140,
  pathwaysSubtitleEn: 280,
  pathwaysSubtitleRu: 280,
  categoriesTitleEn: 140,
  categoriesTitleRu: 140,
  requestBannerTitleEn: 160,
  requestBannerTitleRu: 160,
  requestBannerSubtitleEn: 400,
  requestBannerSubtitleRu: 400,
  howItWorksTitleEn: 140,
  howItWorksTitleRu: 140,
  step1Title: 120,
  step1Body: 320,
  step2Title: 120,
  step2Body: 320,
  step3Title: 120,
  step3Body: 320,
  aboutTitleEn: 160,
  aboutTitleRu: 160,
  aboutBodyEn: 1000,
  aboutBodyRu: 1000,
  footerDescription: 400,
};

const SITE_IMAGE_KEYS = [
  'heroImageUrl',
  'catImageMasalas',
  'catImageGroceries',
  'catImagePersonalCare',
  'catImageMedicines',
  'catImageUtensils',
  'catImageHousehold',
];

const SITE_BOOL_KEYS = [
  'announcementEnabled',
  'showPathwaysSection',
  'showCategoriesSection',
  'showSpotlightSection',
  'showRequestBannerSection',
  'showHowItWorksSection',
  'showUniversitiesSection',
  'showTestimonialsSection',
];

function sanitizeSiteContentPayload(raw: unknown): Record<string, unknown> | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const input = raw as Record<string, unknown>;
  const cleaned: Record<string, unknown> = { id: 'main' };

  for (const [key, maxLen] of Object.entries(SITE_STRING_LIMITS)) {
    cleaned[key] = sanitizeText(input[key], maxLen);
  }
  for (const key of SITE_IMAGE_KEYS) {
    cleaned[key] = sanitizeUrl(input[key], 500);
  }
  for (const key of SITE_BOOL_KEYS) {
    cleaned[key] = Boolean(input[key]);
  }

  const rawTestimonials = Array.isArray(input.testimonials) ? input.testimonials : [];
  cleaned.testimonials = rawTestimonials.slice(0, 6).map((item) => {
    const obj = item && typeof item === 'object' ? (item as Record<string, unknown>) : {};
    return {
      name: sanitizeText(obj.name, 80),
      role: sanitizeText(obj.role, 140),
      quote: sanitizeText(obj.quote, 420),
    };
  });

  if (
    typeof cleaned.heroHeadlineEn !== 'string' ||
    cleaned.heroHeadlineEn.length < 2 ||
    typeof cleaned.heroHeadlineRu !== 'string' ||
    cleaned.heroHeadlineRu.length < 2
  ) {
    return null;
  }

  return cleaned;
}

function isValidImageSignature(buf: Buffer, mimeType: string): boolean {
  if (buf.length < 12) return false;
  if (mimeType === 'image/jpeg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return (
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a
    );
  }
  if (mimeType === 'image/webp') {
    return (
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

export function createApiApp(options: ApiAppOptions = {}): express.Express {
  const ROOT_DIR = options.rootDir || process.cwd();
  const UPLOAD_DIR = path.resolve(ROOT_DIR, 'uploads');
  const ADMIN_HASH_FILE = path.resolve(ROOT_DIR, '.gharse-admin-hash.json');
  const ADMIN_ACCOUNTS_FILE = path.resolve(ROOT_DIR, '.gharse-admin-accounts.json');
  const SITE_CONTENT_FILE = path.resolve(ROOT_DIR, '.gharse-site-content.json');
  const OPS_STORE_FILE = path.resolve(ROOT_DIR, '.gharse-ops-store.json');
  const env = options.env || process.env;

  const SESSION_SECRET =
    env.ADMIN_SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

  function readOpsStore(): OpsStoreData {
    try {
      if (!fs.existsSync(OPS_STORE_FILE)) return createEmptyOpsStore();
      const raw = fs.readFileSync(OPS_STORE_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<OpsStoreData>;
      return {
        orders: Array.isArray(parsed.orders) ? parsed.orders : [],
        shipments: Array.isArray(parsed.shipments) ? parsed.shipments : [],
        requests: Array.isArray(parsed.requests) ? parsed.requests : [],
        inquiries: Array.isArray(parsed.inquiries) ? parsed.inquiries : [],
        messagesByThread:
          parsed.messagesByThread && typeof parsed.messagesByThread === 'object'
            ? parsed.messagesByThread
            : {},
      };
    } catch {
      return createEmptyOpsStore();
    }
  }

  function writeOpsStore(store: OpsStoreData): void {
    const tempPath = `${OPS_STORE_FILE}.${crypto.randomUUID()}.tmp`;
    fs.writeFileSync(tempPath, JSON.stringify(store, null, 2), 'utf8');
    fs.renameSync(tempPath, OPS_STORE_FILE);
  }

  interface RateBucket {
    failures: number;
    resetAt: number;
  }

  const loginBuckets = new Map<string, RateBucket>();

  function getClientKey(req: Request): string {
    const fwd = req.headers['x-forwarded-for'];
    if (typeof fwd === 'string' && fwd.trim()) {
      return fwd.split(',')[0].trim();
    }
    return req.ip || 'unknown';
  }

  function isRateLimited(key: string): boolean {
    const now = Date.now();
    const bucket = loginBuckets.get(key);
    if (!bucket) return false;
    if (now > bucket.resetAt) {
      loginBuckets.delete(key);
      return false;
    }
    return bucket.failures >= 10;
  }

  function recordFailure(key: string): void {
    const now = Date.now();
    const bucket = loginBuckets.get(key);
    if (!bucket || now > bucket.resetAt) {
      loginBuckets.set(key, { failures: 1, resetAt: now + 15 * 60 * 1000 });
    } else {
      bucket.failures += 1;
    }
  }

  function clearFailures(key: string): void {
    loginBuckets.delete(key);
  }

  function readLegacyAdminHashRecord(): AdminHashRecord | null {
    try {
      if (!fs.existsSync(ADMIN_HASH_FILE)) return null;
      const raw = fs.readFileSync(ADMIN_HASH_FILE, 'utf8');
      const parsed = JSON.parse(raw) as AdminHashRecord;
      if (typeof parsed.salt === 'string' && typeof parsed.hash === 'string') {
        return parsed;
      }
      return null;
    } catch {
      return null;
    }
  }

  function readAdminAccountsStore(): AdminAccountsStore {
    try {
      if (!fs.existsSync(ADMIN_ACCOUNTS_FILE)) return {};
      const raw = fs.readFileSync(ADMIN_ACCOUNTS_FILE, 'utf8');
      const parsed = JSON.parse(raw) as AdminAccountsStore;
      if (!parsed || typeof parsed !== 'object') return {};
      return parsed;
    } catch {
      return {};
    }
  }

  function writeAdminAccountsStore(store: AdminAccountsStore, exclusive = false): void {
    if (exclusive) {
      fs.writeFileSync(ADMIN_ACCOUNTS_FILE, JSON.stringify(store, null, 2), {
        encoding: 'utf8',
        flag: 'wx',
      });
      return;
    }
    const tempPath = `${ADMIN_ACCOUNTS_FILE}.${crypto.randomUUID()}.tmp`;
    fs.writeFileSync(tempPath, JSON.stringify(store, null, 2), 'utf8');
    fs.renameSync(tempPath, ADMIN_ACCOUNTS_FILE);
  }

  function resolveAdminAccounts(): Partial<Record<AdminSlot, ResolvedAdminAccount>> {
    const store = readAdminAccountsStore();
    const resolved: Partial<Record<AdminSlot, ResolvedAdminAccount>> = {};

    const envPass1 = env.ADMIN_1_PASSWORD?.trim() || env.ADMIN_PASSWORD?.trim();
    if (store.admin1?.username && store.admin1?.salt && store.admin1?.hash) {
      resolved.admin1 = {
        slot: 'admin1',
        username: normalizeAdminUsername(store.admin1.username),
        source: 'store',
        salt: store.admin1.salt,
        hash: store.admin1.hash,
        updatedAt: store.admin1.updatedAt,
      };
    } else if (envPass1) {
      resolved.admin1 = {
        slot: 'admin1',
        username: normalizeAdminUsername(env.ADMIN_1_USERNAME) || 'admin1',
        source: 'env',
        envPassword: envPass1,
      };
    } else {
      const legacy = readLegacyAdminHashRecord();
      if (legacy) {
        resolved.admin1 = {
          slot: 'admin1',
          username: 'admin1',
          source: 'store',
          salt: legacy.salt,
          hash: legacy.hash,
          updatedAt: legacy.createdAt,
        };
      }
    }

    const envPass2 = env.ADMIN_2_PASSWORD?.trim();
    if (store.admin2?.username && store.admin2?.salt && store.admin2?.hash) {
      resolved.admin2 = {
        slot: 'admin2',
        username: normalizeAdminUsername(store.admin2.username),
        source: 'store',
        salt: store.admin2.salt,
        hash: store.admin2.hash,
        updatedAt: store.admin2.updatedAt,
      };
    } else if (envPass2) {
      resolved.admin2 = {
        slot: 'admin2',
        username: normalizeAdminUsername(env.ADMIN_2_USERNAME) || 'admin2',
        source: 'env',
        envPassword: envPass2,
      };
    }

    return resolved;
  }

  function getPublicAccountsList(): AdminAccountPublic[] {
    const resolved = resolveAdminAccounts();
    return (['admin1', 'admin2'] as AdminSlot[]).map((slot) => {
      const acc = resolved[slot];
      if (!acc) {
        return {
          slot,
          username: '',
          configured: false,
          source: 'unset',
        };
      }
      return {
        slot,
        username: acc.username,
        configured: true,
        source: acc.source,
        updatedAt: acc.updatedAt,
      };
    });
  }

  function verifyResolvedPassword(account: ResolvedAdminAccount, candidate: string): boolean {
    if (typeof candidate !== 'string' || !candidate) return false;
    if (account.source === 'env' && account.envPassword) {
      const a = crypto.createHash('sha256').update(candidate).digest();
      const b = crypto.createHash('sha256').update(account.envPassword).digest();
      return crypto.timingSafeEqual(a, b);
    }
    if (!account.salt || !account.hash) return false;
    try {
      const derived = crypto.scryptSync(candidate, account.salt, 64);
      const stored = Buffer.from(account.hash, 'hex');
      if (derived.length !== stored.length) return false;
      return crypto.timingSafeEqual(derived, stored);
    } catch {
      return false;
    }
  }

  function signAdminToken(slot: AdminSlot, username: string): string {
    const now = Date.now();
    const payload = Buffer.from(
      JSON.stringify({
        sub: 'gharse_admin',
        slot,
        username,
        iat: now,
        exp: now + TOKEN_TTL_MS,
      }),
      'utf8'
    ).toString('base64url');
    const sig = crypto
      .createHmac('sha256', SESSION_SECRET)
      .update(payload)
      .digest('base64url');
    return `${payload}.${sig}`;
  }

  function verifyAdminToken(token: string | undefined): VerifiedAdminPayload | null {
    if (!token || typeof token !== 'string') return null;
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [payloadB64, sigB64] = parts;
    if (!payloadB64 || !sigB64) return null;

    const expectedSig = crypto
      .createHmac('sha256', SESSION_SECRET)
      .update(payloadB64)
      .digest('base64url');

    const sigBuf = Buffer.from(sigB64, 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    if (sigBuf.length !== expectedBuf.length) return null;
    if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

    try {
      const decoded = JSON.parse(
        Buffer.from(payloadB64, 'base64url').toString('utf8')
      ) as { sub?: string; exp?: number; slot?: AdminSlot; username?: string };
      if (decoded.sub !== 'gharse_admin') return null;
      if (typeof decoded.exp !== 'number' || Date.now() > decoded.exp) return null;
      const slot: AdminSlot = decoded.slot === 'admin2' ? 'admin2' : 'admin1';
      const username = typeof decoded.username === 'string' && decoded.username ? decoded.username : slot;
      return { slot, username };
    } catch {
      return null;
    }
  }

  function extractBearerToken(req: Request): string | undefined {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) return undefined;
    return header.slice(7).trim();
  }

  function requireAdminAuth(
    req: AuthenticatedAdminRequest,
    res: Response,
    next: NextFunction
  ): void {
    const token = extractBearerToken(req);
    const verified = verifyAdminToken(token);
    if (!verified) {
      res.status(401).json({ error: 'Unauthorized admin session.' });
      return;
    }
    req.adminUser = verified;
    next();
  }

  if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  }

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '6mb' }));

  // Serve uploaded CMS images safely
  app.use(
    '/uploads',
    express.static(UPLOAD_DIR, {
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Cache-Control', 'public, max-age=86400');
      },
    })
  );

  // Admin auth status check
  app.get('/api/admin/auth-status', (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    const verified = verifyAdminToken(token);
    const resolved = resolveAdminAccounts();
    const admin1Configured = Boolean(resolved.admin1);
    const admin2Configured = Boolean(resolved.admin2);
    const configuredCount = (admin1Configured ? 1 : 0) + (admin2Configured ? 1 : 0);

    res.json({
      passwordConfigured: configuredCount > 0,
      configuredCount,
      admin1Configured,
      admin2Configured,
      admin1IsDefaultUsername: resolved.admin1?.username === 'admin1',
      admin1FromEnv: resolved.admin1?.source === 'env',
      authenticated: Boolean(verified),
      currentAdmin: verified,
    });
  });

  // First-run 2-admin setup (only allowed when 0 admin accounts are configured)
  app.post('/api/admin/setup-accounts', (req: Request, res: Response) => {
    const clientKey = getClientKey(req);
    if (isRateLimited(clientKey)) {
      res.status(429).json({ error: 'Too many attempts. Please wait 15 minutes.' });
      return;
    }

    const existing = resolveAdminAccounts();
    if (existing.admin1 || existing.admin2) {
      res.status(409).json({ error: 'Admin accounts are already configured.' });
      return;
    }

    const admin1Username = normalizeAdminUsername(req.body?.admin1Username);
    const admin1Password = typeof req.body?.admin1Password === 'string' ? req.body.admin1Password.trim() : '';
    const admin2Username = normalizeAdminUsername(req.body?.admin2Username);
    const admin2Password = typeof req.body?.admin2Password === 'string' ? req.body.admin2Password.trim() : '';

    const validationErr = validateTwoAdminSetup({
      admin1Username,
      admin1Password,
      admin2Username,
      admin2Password,
    });
    if (validationErr) {
      res.status(400).json({ error: validationErr });
      return;
    }

    const nowIso = new Date().toISOString();
    const h1 = hashPassword(admin1Password);
    const h2 = hashPassword(admin2Password);

    const store: AdminAccountsStore = {
      admin1: {
        slot: 'admin1',
        username: admin1Username,
        salt: h1.salt,
        hash: h1.hash,
        updatedAt: nowIso,
      },
      admin2: {
        slot: 'admin2',
        username: admin2Username,
        salt: h2.salt,
        hash: h2.hash,
        updatedAt: nowIso,
      },
    };

    try {
      writeAdminAccountsStore(store, true);
    } catch {
      res.status(409).json({ error: 'Admin accounts were already initialized.' });
      return;
    }

    clearFailures(clientKey);
    res.status(201).json({
      token: signAdminToken('admin1', admin1Username),
      admin: { slot: 'admin1' as AdminSlot, username: admin1Username },
      accounts: getPublicAccountsList(),
    });
  });

  // Backward-compatible single-password bootstrap if called directly
  app.post('/api/admin/claim-password', (req: Request, res: Response) => {
    const clientKey = getClientKey(req);
    if (isRateLimited(clientKey)) {
      res.status(429).json({ error: 'Too many attempts. Please wait 15 minutes.' });
      return;
    }
    const existing = resolveAdminAccounts();
    if (existing.admin1 || existing.admin2) {
      res.status(409).json({ error: 'Admin access is already configured.' });
      return;
    }

    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    const passErr = validateAdminPassword(password);
    if (passErr) {
      res.status(400).json({ error: passErr });
      return;
    }

    const username = normalizeAdminUsername(req.body?.username) || 'admin1';
    if (!isValidAdminUsername(username)) {
      res.status(400).json({ error: 'Invalid admin username.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const { salt, hash } = hashPassword(password);
    try {
      writeAdminAccountsStore(
        {
          admin1: {
            slot: 'admin1',
            username,
            salt,
            hash,
            updatedAt: nowIso,
          },
        },
        true
      );
    } catch {
      res.status(409).json({ error: 'Admin access was already initialized.' });
      return;
    }

    clearFailures(clientKey);
    res.status(201).json({
      token: signAdminToken('admin1', username),
      admin: { slot: 'admin1' as AdminSlot, username },
    });
  });

  // Username + Password login for either Admin 1 or Admin 2 -> HMAC Bearer token
  app.post('/api/admin/login', (req: Request, res: Response) => {
    const clientKey = getClientKey(req);
    if (isRateLimited(clientKey)) {
      res.status(429).json({ error: 'Too many failed login attempts. Try again in 15 minutes.' });
      return;
    }

    const resolved = resolveAdminAccounts();
    const configuredAccounts = (['admin1', 'admin2'] as AdminSlot[])
      .map((slot) => resolved[slot])
      .filter((acc): acc is ResolvedAdminAccount => Boolean(acc));

    if (configuredAccounts.length === 0) {
      res.status(409).json({ error: 'Admin accounts are not configured yet.' });
      return;
    }

    const username = normalizeAdminUsername(req.body?.username);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!username || !password) {
      res.status(400).json({ error: 'Please enter both admin username/email and password.' });
      return;
    }

    const matchedAccount = configuredAccounts.find((acc) => acc.username === username);
    if (!matchedAccount || !verifyResolvedPassword(matchedAccount, password)) {
      recordFailure(clientKey);
      res.status(401).json({ error: 'Incorrect admin username/email or password.' });
      return;
    }

    clearFailures(clientKey);
    res.json({
      token: signAdminToken(matchedAccount.slot, matchedAccount.username),
      admin: { slot: matchedAccount.slot, username: matchedAccount.username },
    });
  });

  function readFirebaseWebApiKey(): string {
    const envKey = env.VITE_FIREBASE_API_KEY?.trim();
    if (envKey) return envKey;
    try {
      const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
      if (!fs.existsSync(cfgPath)) return '';
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { apiKey?: string };
      return typeof parsed.apiKey === 'string' ? parsed.apiKey.trim() : '';
    } catch {
      return '';
    }
  }

  async function lookupFirebaseUser(idToken: string): Promise<VerifiedGoogleOwner | null> {
    if (options.verifyFirebaseIdToken) {
      const mocked = await options.verifyFirebaseIdToken(idToken);
      if (!mocked) return null;
      return {
        uid: mocked.uid || mocked.email || mocked.phoneNumber || 'verified_user',
        email: mocked.email ? mocked.email.toLowerCase() : '',
        emailVerified: Boolean(mocked.emailVerified),
        phoneNumber: mocked.phoneNumber,
      };
    }
    const apiKey = readFirebaseWebApiKey();
    if (!apiKey) return null;
    try {
      const resp = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken }),
        }
      );
      if (!resp.ok) return null;
      const data = (await resp.json()) as {
        users?: Array<{
          localId?: string;
          email?: string;
          emailVerified?: boolean;
          phoneNumber?: string;
        }>;
      };
      const user = data.users?.[0];
      if (!user || (!user.email && !user.phoneNumber)) return null;
      return {
        uid: user.localId || user.email || user.phoneNumber || '',
        email: typeof user.email === 'string' ? user.email.toLowerCase() : '',
        emailVerified: Boolean(user.emailVerified),
        phoneNumber: typeof user.phoneNumber === 'string' ? user.phoneNumber : undefined,
      };
    } catch {
      return null;
    }
  }

  async function requireVerifiedCustomer(req: Request, res: Response): Promise<string | null> {
    const idToken = extractBearerToken(req);
    if (!idToken) {
      res.status(401).json({ error: 'Authentication required.' });
      return null;
    }
    const user = await lookupFirebaseUser(idToken);
    if (!user || (!user.emailVerified && !user.phoneNumber) || !user.uid) {
      res.status(401).json({ error: 'Verified account required.' });
      return null;
    }
    return user.uid;
  }

  // Verified Owner Google Sign-In -> grants admin session to edit site & reset Admin 1/Admin 2 credentials
  app.post('/api/admin/owner-google-auth', async (req: Request, res: Response) => {
    const clientKey = getClientKey(req);
    if (isRateLimited(clientKey)) {
      res.status(429).json({ error: 'Too many attempts. Please wait 15 minutes.' });
      return;
    }

    const idToken = typeof req.body?.idToken === 'string' ? req.body.idToken.trim() : '';
    if (!idToken) {
      res.status(400).json({ error: 'Missing Google sign-in token.' });
      return;
    }

    const verifiedUser = await lookupFirebaseUser(idToken);
    if (!verifiedUser) {
      recordFailure(clientKey);
      res.status(401).json({ error: 'Could not verify Google account session.' });
      return;
    }

    if (
      !verifiedUser.emailVerified ||
      !OWNER_ADMIN_EMAILS.includes(verifiedUser.email.toLowerCase())
    ) {
      recordFailure(clientKey);
      res.status(403).json({
        error: 'This Google account is not authorized as a store owner admin.',
      });
      return;
    }

    clearFailures(clientKey);
    const resolved = resolveAdminAccounts();
    const activeUsername = resolved.admin1?.username || verifiedUser.email.toLowerCase();
    res.json({
      token: signAdminToken('admin1', activeUsername),
      admin: { slot: 'admin1' as AdminSlot, username: activeUsername },
      ownerEmail: verifiedUser.email.toLowerCase(),
    });
  });

  // Authenticated endpoint to view both Admin 1 and Admin 2 account slots (metadata only)
  app.get('/api/admin/accounts', requireAdminAuth, (_req: AuthenticatedAdminRequest, res: Response) => {
    res.json({ accounts: getPublicAccountsList() });
  });

  // Authenticated endpoint allowing either Admin to configure/update Admin 1 or Admin 2 credentials
  app.put('/api/admin/accounts', requireAdminAuth, (req: AuthenticatedAdminRequest, res: Response) => {
    const rawSlot = req.body?.slot;
    if (rawSlot !== 'admin1' && rawSlot !== 'admin2') {
      res.status(400).json({ error: 'Invalid admin slot. Must be admin1 or admin2.' });
      return;
    }
    const targetSlot: AdminSlot = rawSlot;

    const resolved = resolveAdminAccounts();
    const currentSlotAccount = resolved[targetSlot];

    const username = normalizeAdminUsername(req.body?.username);
    if (!isValidAdminUsername(username)) {
      res.status(400).json({
        error: 'Username/email must be 3-80 characters (letters, numbers, ., _, @, +, -).',
      });
      return;
    }

    const otherSlot: AdminSlot = targetSlot === 'admin1' ? 'admin2' : 'admin1';
    if (resolved[otherSlot] && resolved[otherSlot]!.username === username) {
      res.status(400).json({ error: 'Admin 1 and Admin 2 must use different usernames/emails.' });
      return;
    }

    const rawPassword = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    const store = readAdminAccountsStore();

    // Migrate legacy single hash into store.admin1 if updating admin2 or admin1
    if (!store.admin1 && resolved.admin1?.source === 'store' && resolved.admin1.salt && resolved.admin1.hash) {
      store.admin1 = {
        slot: 'admin1',
        username: resolved.admin1.username,
        salt: resolved.admin1.salt,
        hash: resolved.admin1.hash,
        updatedAt: resolved.admin1.updatedAt || new Date().toISOString(),
      };
    }

    let nextSalt = store[targetSlot]?.salt;
    let nextHash = store[targetSlot]?.hash;

    if (rawPassword.length > 0) {
      const passErr = validateAdminPassword(rawPassword);
      if (passErr) {
        res.status(400).json({ error: passErr });
        return;
      }
      const hashed = hashPassword(rawPassword);
      nextSalt = hashed.salt;
      nextHash = hashed.hash;
    } else if (!nextSalt || !nextHash) {
      // Allow keeping an existing env password when only changing username
      if (
        currentSlotAccount?.source === 'env' &&
        currentSlotAccount.envPassword &&
        validateAdminPassword(currentSlotAccount.envPassword) === null
      ) {
        const hashed = hashPassword(currentSlotAccount.envPassword);
        nextSalt = hashed.salt;
        nextHash = hashed.hash;
      } else {
        res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
        return;
      }
    }

    store[targetSlot] = {
      slot: targetSlot,
      username,
      salt: nextSalt,
      hash: nextHash,
      updatedAt: new Date().toISOString(),
    };

    writeAdminAccountsStore(store, false);

    const caller = req.adminUser;
    const responsePayload: {
      ok: boolean;
      accounts: AdminAccountPublic[];
      refreshedToken?: string;
      refreshedAdmin?: VerifiedAdminPayload;
    } = {
      ok: true,
      accounts: getPublicAccountsList(),
    };

    if (caller && caller.slot === targetSlot) {
      responsePayload.refreshedToken = signAdminToken(targetSlot, username);
      responsePayload.refreshedAdmin = { slot: targetSlot, username };
    }

    res.json(responsePayload);
  });

  // Public site content endpoint (loaded by all visitors)
  app.get('/api/site-content', (_req: Request, res: Response) => {
    try {
      if (!fs.existsSync(SITE_CONTENT_FILE)) {
        res.json({ content: null });
        return;
      }
      const raw = fs.readFileSync(SITE_CONTENT_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      res.json({ content: parsed });
    } catch {
      res.json({ content: null });
    }
  });

  // Protected endpoint to save edited website text, images, and sections for all visitors
  app.put('/api/site-content', requireAdminAuth, (req: Request, res: Response) => {
    const sanitized = sanitizeSiteContentPayload(req.body?.content);
    if (!sanitized) {
      res.status(400).json({ error: 'Invalid site content payload.' });
      return;
    }
    sanitized.updatedAtIso = new Date().toISOString();

    const tempPath = `${SITE_CONTENT_FILE}.${crypto.randomUUID()}.tmp`;
    fs.writeFileSync(tempPath, JSON.stringify(sanitized, null, 2), 'utf8');
    fs.renameSync(tempPath, SITE_CONTENT_FILE);
    res.json({ ok: true, content: sanitized });
  });

  // Protected endpoint for admin image uploads (JPEG, PNG, WebP up to 4 MB)
  app.post('/api/admin/upload-image', requireAdminAuth, (req: Request, res: Response) => {
    const mimeType = typeof req.body?.mimeType === 'string' ? req.body.mimeType : '';
    const base64Data = typeof req.body?.base64Data === 'string' ? req.body.base64Data : '';

    const extMap: Record<string, string> = {
      'image/jpeg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp',
    };
    const ext = extMap[mimeType];
    if (!ext) {
      res.status(400).json({ error: 'Only JPEG, PNG, and WebP images are supported.' });
      return;
    }

    const cleanBase64 = base64Data.replace(/^data:[^;]+;base64,/, '').trim();
    if (!cleanBase64) {
      res.status(400).json({ error: 'Missing image payload.' });
      return;
    }

    const buffer = Buffer.from(cleanBase64, 'base64');
    if (buffer.length === 0 || buffer.length > 4 * 1024 * 1024) {
      res.status(400).json({ error: 'Image must be smaller than 4 MB.' });
      return;
    }
    if (!isValidImageSignature(buffer, mimeType)) {
      res.status(400).json({ error: 'Uploaded file does not match declared image format.' });
      return;
    }

    const safeName = `${crypto.randomUUID()}.${ext}`;
    const resolvedTarget = path.resolve(UPLOAD_DIR, safeName);
    if (!resolvedTarget.startsWith(UPLOAD_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload destination.' });
      return;
    }

    fs.writeFileSync(resolvedTarget, buffer);
    res.status(201).json({ url: `/uploads/${safeName}` });
  });

  // --- Verified Customer Submission Mirrors (Write-only from verified Firebase customer sessions) ---
  app.post('/api/ops/orders', async (req: Request, res: Response) => {
    const uid = await requireVerifiedCustomer(req, res);
    if (!uid) return;
    const sanitized = sanitizeOrderMirrorPayload(req.body?.order, uid);
    if (!sanitized) {
      res.status(400).json({ error: 'Invalid order payload.' });
      return;
    }
    const store = readOpsStore();
    store.orders = [sanitized, ...store.orders.filter((o) => o.id !== sanitized.id)].slice(0, 500);
    writeOpsStore(store);
    res.status(201).json({ ok: true, id: sanitized.id });
  });

  app.post('/api/ops/shipments', async (req: Request, res: Response) => {
    const uid = await requireVerifiedCustomer(req, res);
    if (!uid) return;
    const sanitized = sanitizeShipmentMirrorPayload(req.body?.shipment, uid);
    if (!sanitized) {
      res.status(400).json({ error: 'Invalid shipment payload.' });
      return;
    }
    const store = readOpsStore();
    store.shipments = [sanitized, ...store.shipments.filter((s) => s.id !== sanitized.id)].slice(0, 500);
    writeOpsStore(store);
    res.status(201).json({ ok: true, id: sanitized.id });
  });

  app.post('/api/ops/requests', async (req: Request, res: Response) => {
    const uid = await requireVerifiedCustomer(req, res);
    if (!uid) return;
    const sanitized = sanitizeRequestMirrorPayload(req.body?.request, uid);
    if (!sanitized) {
      res.status(400).json({ error: 'Invalid product request payload.' });
      return;
    }
    const store = readOpsStore();
    store.requests = [sanitized, ...store.requests.filter((r) => r.id !== sanitized.id)].slice(0, 500);
    writeOpsStore(store);
    res.status(201).json({ ok: true, id: sanitized.id });
  });

  app.post('/api/ops/inquiries', async (req: Request, res: Response) => {
    const uid = await requireVerifiedCustomer(req, res);
    if (!uid) return;
    const sanitized = sanitizeInquiryCreatePayload(req.body?.thread, req.body?.message, uid);
    if (!sanitized) {
      res.status(400).json({ error: 'Invalid inquiry payload.' });
      return;
    }
    const store = readOpsStore();
    store.inquiries = [
      sanitized.thread,
      ...store.inquiries.filter((t) => t.id !== sanitized.thread.id),
    ].slice(0, 500);
    const prevMsgs = store.messagesByThread[sanitized.thread.id] || [];
    store.messagesByThread[sanitized.thread.id] = [
      ...prevMsgs.filter((m) => m.id !== sanitized.message.id),
      sanitized.message,
    ];
    writeOpsStore(store);
    res.status(201).json({ ok: true, id: sanitized.thread.id });
  });

  app.post('/api/ops/inquiries/:id/reply', async (req: Request, res: Response) => {
    const uid = await requireVerifiedCustomer(req, res);
    if (!uid) return;
    const threadId = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    const store = readOpsStore();
    const thread = store.inquiries.find((t) => t.id === threadId);
    if (!thread || thread.userId !== uid) {
      res.status(404).json({ error: 'Inquiry thread not found.' });
      return;
    }
    const msg = sanitizeMessageReplyPayload(req.body?.message, threadId, uid);
    if (!msg || msg.authorType === 'admin') {
      res.status(400).json({ error: 'Invalid reply message.' });
      return;
    }
    const prevMsgs = store.messagesByThread[threadId] || [];
    store.messagesByThread[threadId] = [
      ...prevMsgs.filter((m) => m.id !== msg.id),
      msg,
    ];
    thread.lastMessage = msg.text.slice(0, 500);
    thread.status = 'open';
    thread.updatedAt = new Date().toISOString();
    writeOpsStore(store);
    res.status(201).json({ ok: true });
  });

  // --- Strictly Admin-Only Operations Endpoints (Admin 1 & Admin 2 Bearer Auth Required) ---
  app.get('/api/admin/ops/summary', requireAdminAuth, (_req: AuthenticatedAdminRequest, res: Response) => {
    const store = readOpsStore();
    res.json(store);
  });

  app.patch('/api/admin/ops/orders/:id', requireAdminAuth, (req: AuthenticatedAdminRequest, res: Response) => {
    const id = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    const store = readOpsStore();
    const idx = store.orders.findIndex((o) => o.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    const nextStatus = req.body?.status;
    const nextPayStatus = req.body?.paymentStatus;
    if (nextStatus !== undefined) {
      if (!VALID_ORDER_STATUSES.includes(nextStatus)) {
        res.status(400).json({ error: 'Invalid order status.' });
        return;
      }
      store.orders[idx].status = nextStatus;
    }
    if (nextPayStatus !== undefined) {
      if (!VALID_PAYMENT_STATUSES.includes(nextPayStatus)) {
        res.status(400).json({ error: 'Invalid payment status.' });
        return;
      }
      store.orders[idx].paymentStatus = nextPayStatus;
    }
    store.orders[idx].updatedAt = new Date().toISOString();
    writeOpsStore(store);
    res.json({ ok: true, order: store.orders[idx] });
  });

  app.patch('/api/admin/ops/shipments/:id', requireAdminAuth, (req: AuthenticatedAdminRequest, res: Response) => {
    const id = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    const store = readOpsStore();
    const idx = store.shipments.findIndex((s) => s.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Shipment not found.' });
      return;
    }
    const target = store.shipments[idx];
    if (req.body?.status !== undefined) {
      if (!VALID_SHIPMENT_STATUSES.includes(req.body.status)) {
        res.status(400).json({ error: 'Invalid shipment status.' });
        return;
      }
      target.status = req.body.status;
    }
    if (req.body?.paymentStatus !== undefined) {
      if (!VALID_SHIPMENT_PAYMENT_STATUSES.includes(req.body.paymentStatus)) {
        res.status(400).json({ error: 'Invalid shipment payment status.' });
        return;
      }
      target.paymentStatus = req.body.paymentStatus;
    }
    if (req.body?.actualWeightKg !== undefined) {
      target.actualWeightKg = Math.max(0, Math.min(500, Number(req.body.actualWeightKg) || 0));
    }
    if (req.body?.shippingFeeRub !== undefined) {
      target.shippingFeeRub = Math.max(0, Math.min(10_000_000, Number(req.body.shippingFeeRub) || 0));
    }
    if (typeof req.body?.bulkBatchCode === 'string') {
      target.bulkBatchCode = req.body.bulkBatchCode.trim().slice(0, 48);
    }
    if (typeof req.body?.adminNote === 'string') {
      target.adminNote = req.body.adminNote.trim().slice(0, 300);
    }
    target.updatedAt = new Date().toISOString();
    writeOpsStore(store);
    res.json({ ok: true, shipment: target });
  });

  app.post('/api/admin/ops/shipments/bulk-consolidate', requireAdminAuth, (req: AuthenticatedAdminRequest, res: Response) => {
    const university = typeof req.body?.university === 'string' ? req.body.university.trim() : '';
    const batchCode = typeof req.body?.bulkBatchCode === 'string'
      ? req.body.bulkBatchCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 48)
      : '';
    if (!university || !batchCode) {
      res.status(400).json({ error: 'University and bulk batch code are required.' });
      return;
    }
    const store = readOpsStore();
    const nowIso = new Date().toISOString();
    let updatedCount = 0;
    store.shipments = store.shipments.map((s) => {
      if (s.university === university && s.status !== 'cancelled' && s.status !== 'delivered') {
        updatedCount += 1;
        return {
          ...s,
          bulkBatchCode: batchCode,
          status: 'university_bulk_consolidated',
          updatedAt: nowIso,
        };
      }
      return s;
    });
    writeOpsStore(store);
    res.json({ ok: true, updatedCount });
  });

  app.patch('/api/admin/ops/requests/:id', requireAdminAuth, (req: AuthenticatedAdminRequest, res: Response) => {
    const id = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    const store = readOpsStore();
    const idx = store.requests.findIndex((r) => r.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Product request not found.' });
      return;
    }
    if (req.body?.status !== undefined) {
      if (!VALID_REQUEST_STATUSES.includes(req.body.status)) {
        res.status(400).json({ error: 'Invalid product request status.' });
        return;
      }
      store.requests[idx].status = req.body.status;
    }
    if (typeof req.body?.adminNote === 'string') {
      store.requests[idx].adminNote = req.body.adminNote.trim().slice(0, 300);
    }
    store.requests[idx].updatedAt = new Date().toISOString();
    writeOpsStore(store);
    res.json({ ok: true, request: store.requests[idx] });
  });

  app.post('/api/admin/ops/inquiries/:id/reply', requireAdminAuth, (req: AuthenticatedAdminRequest, res: Response) => {
    const threadId = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    const store = readOpsStore();
    const thread = store.inquiries.find((t) => t.id === threadId);
    if (!thread) {
      res.status(404).json({ error: 'Inquiry thread not found.' });
      return;
    }
    const msg = sanitizeMessageReplyPayload(
      {
        ...(typeof req.body === 'object' && req.body ? req.body : {}),
        senderName: req.adminUser?.username || 'Dhiresh Logistics Desk',
      },
      threadId,
      `admin_${req.adminUser?.slot || 'admin1'}`,
      'admin'
    );
    if (!msg) {
      res.status(400).json({ error: 'Message text is required.' });
      return;
    }
    const prevMsgs = store.messagesByThread[threadId] || [];
    store.messagesByThread[threadId] = [...prevMsgs.filter((m) => m.id !== msg.id), msg];
    thread.lastMessage = msg.text.slice(0, 500);
    thread.updatedAt = new Date().toISOString();
    writeOpsStore(store);
    res.status(201).json({ ok: true, message: msg, thread });
  });

  app.patch('/api/admin/ops/inquiries/:id/status', requireAdminAuth, (req: AuthenticatedAdminRequest, res: Response) => {
    const threadId = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    const store = readOpsStore();
    const thread = store.inquiries.find((t) => t.id === threadId);
    if (!thread) {
      res.status(404).json({ error: 'Inquiry thread not found.' });
      return;
    }
    const nextStatus = req.body?.status === 'resolved' ? 'resolved' : 'open';
    thread.status = nextStatus;
    thread.updatedAt = new Date().toISOString();
    writeOpsStore(store);
    res.json({ ok: true, thread });
  });

  return app;
}

async function startServer(): Promise<void> {
  const ROOT_DIR = process.cwd();
  const DIST_DIR = path.resolve(ROOT_DIR, 'dist');
  const app = createApiApp({ rootDir: ROOT_DIR, env: process.env });
  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
        hmr: hmrDisabled ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(DIST_DIR));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`Dhiresh server listening on port ${port}`);
  });
}

if (process.env.GHARSE_NO_AUTO_START !== '1') {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}
