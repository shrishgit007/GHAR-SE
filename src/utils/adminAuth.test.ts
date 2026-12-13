import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidAdminUsername,
  normalizeAdminUsername,
  shouldPreferFirestoreSiteContent,
  validateAdminPassword,
  validateTwoAdminSetup,
} from './adminAuth';

test('normalizeAdminUsername trims and lowercases input safely', () => {
  assert.equal(normalizeAdminUsername('  Admin1@GharSe.com '), 'admin1@gharse.com');
  assert.equal(normalizeAdminUsername(null), '');
});

test('isValidAdminUsername enforces length and allowed characters', () => {
  assert.equal(isValidAdminUsername('admin1'), true);
  assert.equal(isValidAdminUsername('co.founder@gharse-russia.com'), true);
  assert.equal(isValidAdminUsername('ab'), false);
  assert.equal(isValidAdminUsername('bad user!'), false);
});

test('validateAdminPassword enforces 8..128 characters', () => {
  assert.equal(validateAdminPassword('short'), 'Password must be between 8 and 128 characters.');
  assert.equal(validateAdminPassword('ValidPass123!'), null);
});

test('validateTwoAdminSetup rejects duplicate usernames and weak passwords', () => {
  assert.equal(
    validateTwoAdminSetup({
      admin1Username: 'admin1@gharse.com',
      admin1Password: 'StrongPass1!',
      admin2Username: 'ADMIN1@gharse.com',
      admin2Password: 'StrongPass2!',
    }),
    'Admin 1 and Admin 2 must have different usernames or emails.'
  );

  assert.equal(
    validateTwoAdminSetup({
      admin1Username: 'admin1@gharse.com',
      admin1Password: 'StrongPass1!',
      admin2Username: 'admin2@gharse.com',
      admin2Password: '1234',
    }),
    'Admin 2: Password must be between 8 and 128 characters.'
  );

  assert.equal(
    validateTwoAdminSetup({
      admin1Username: 'admin1@gharse.com',
      admin1Password: 'StrongPass1!',
      admin2Username: 'admin2@gharse.com',
      admin2Password: 'StrongPass2!',
    }),
    null
  );
});

test('shouldPreferFirestoreSiteContent prefers whichever timestamp is newer', () => {
  assert.equal(shouldPreferFirestoreSiteContent(undefined, 1700000000000), true);
  assert.equal(shouldPreferFirestoreSiteContent('2026-12-12T10:00:00.000Z', undefined), false);
  assert.equal(
    shouldPreferFirestoreSiteContent('2026-12-12T10:05:00.000Z', Date.parse('2026-12-12T10:00:00.000Z')),
    false
  );
  assert.equal(
    shouldPreferFirestoreSiteContent('2026-12-12T10:00:00.000Z', Date.parse('2026-12-12T10:05:00.000Z')),
    true
  );
});
