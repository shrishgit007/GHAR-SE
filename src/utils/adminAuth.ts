export type AdminSlot = 'admin1' | 'admin2';

export interface AdminSessionInfo {
  token: string;
  slot: AdminSlot;
  username: string;
}

export interface AdminAccountPublic {
  slot: AdminSlot;
  username: string;
  configured: boolean;
  source: 'env' | 'store' | 'unset';
  updatedAt?: string;
}

const USERNAME_REGEX = /^[a-zA-Z0-9_.@+-]{3,80}$/;

export function normalizeAdminUsername(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().toLowerCase();
}

export function isValidAdminUsername(raw: unknown): boolean {
  const normalized = normalizeAdminUsername(raw);
  return USERNAME_REGEX.test(normalized);
}

export function validateAdminPassword(raw: unknown): string | null {
  if (typeof raw !== 'string') return 'Password is required.';
  const trimmed = raw.trim();
  if (trimmed.length < 8 || trimmed.length > 128) {
    return 'Password must be between 8 and 128 characters.';
  }
  return null;
}

export interface TwoAdminSetupInput {
  admin1Username: string;
  admin1Password: string;
  admin2Username: string;
  admin2Password: string;
}

export function validateTwoAdminSetup(input: TwoAdminSetupInput): string | null {
  const u1 = normalizeAdminUsername(input.admin1Username);
  const u2 = normalizeAdminUsername(input.admin2Username);
  if (!isValidAdminUsername(u1)) {
    return 'Admin 1 username/email must be 3-80 characters (letters, numbers, ., _, @, +, -).';
  }
  if (!isValidAdminUsername(u2)) {
    return 'Admin 2 username/email must be 3-80 characters (letters, numbers, ., _, @, +, -).';
  }
  if (u1 === u2) {
    return 'Admin 1 and Admin 2 must have different usernames or emails.';
  }
  const p1Err = validateAdminPassword(input.admin1Password);
  if (p1Err) return `Admin 1: ${p1Err}`;
  const p2Err = validateAdminPassword(input.admin2Password);
  if (p2Err) return `Admin 2: ${p2Err}`;
  return null;
}

export function shouldPreferFirestoreSiteContent(
  serverUpdatedAtIso: string | undefined,
  firestoreUpdatedAtMs: number | undefined
): boolean {
  if (!firestoreUpdatedAtMs || !Number.isFinite(firestoreUpdatedAtMs)) {
    return false;
  }
  if (!serverUpdatedAtIso) {
    return true;
  }
  const serverMs = Date.parse(serverUpdatedAtIso);
  if (!Number.isFinite(serverMs)) {
    return true;
  }
  return firestoreUpdatedAtMs > serverMs;
}
