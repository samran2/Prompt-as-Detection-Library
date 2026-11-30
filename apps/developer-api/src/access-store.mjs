import {createHash, randomBytes} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';

const API_KEY_PATTERN = /^pad_live_[A-Za-z0-9_-]{43}$/;
const SESSION_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const SESSION_LIFETIME_MS = 8 * 60 * 60 * 1000;
const MAX_ACCOUNT_ID_LENGTH = 255;
const MAX_FILENAME_LENGTH = 4096;

function positiveInteger(value, name) {
  if (!Number.isSafeInteger(value) || value <= 0) throw new TypeError(`${name} must be a positive integer`);
  return value;
}

function validFilename(value) {
  if (typeof value !== 'string' || value.length === 0 || value.length > MAX_FILENAME_LENGTH || value.includes('\0')) {
    throw new TypeError('filename must be a non-empty SQLite path');
  }
  return value;
}

function accountIdentifier(value) {
  if (typeof value !== 'string' || value.length === 0 || value.length > MAX_ACCOUNT_ID_LENGTH ||
      value.trim() !== value || /[\0-\x1f\x7f]/.test(value)) {
    throw new TypeError('accountId is invalid');
  }
  return value;
}

function digest(value) {
  return createHash('sha256').update(value, 'utf8').digest();
}

function utcWindow(timestamp) {
  const date = new Date(timestamp);
  const start = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  const reset = start + 24 * 60 * 60 * 1000;
  return {
    day: new Date(start).toISOString().slice(0, 10),
    reset,
    resetAt: new Date(reset).toISOString(),
    retryAfter: Math.max(1, Math.ceil((reset - timestamp) / 1000)),
  };
}

export function createAccessStore({filename, accountDailyLimit, globalDailyLimit, now = Date.now}) {
  validFilename(filename);
  positiveInteger(accountDailyLimit, 'accountDailyLimit');
  positiveInteger(globalDailyLimit, 'globalDailyLimit');
  if (typeof now !== 'function') throw new TypeError('now must be a function');

  const database = new DatabaseSync(filename);
  let closed = false;
  try {
    database.exec(`
      PRAGMA busy_timeout = 5000;
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = FULL;
      PRAGMA secure_delete = ON;
      PRAGMA temp_store = MEMORY;

      CREATE TABLE IF NOT EXISTS sessions (
        token_hash BLOB PRIMARY KEY NOT NULL CHECK(length(token_hash) = 32),
        account_id TEXT NOT NULL CHECK(length(account_id) BETWEEN 1 AND ${MAX_ACCOUNT_ID_LENGTH}),
        expires_at INTEGER NOT NULL
      ) STRICT;
      CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at);

      CREATE TABLE IF NOT EXISTS api_keys (
        account_id TEXT PRIMARY KEY NOT NULL CHECK(length(account_id) BETWEEN 1 AND ${MAX_ACCOUNT_ID_LENGTH}),
        key_hash BLOB NOT NULL UNIQUE CHECK(length(key_hash) = 32),
        key_suffix TEXT NOT NULL CHECK(length(key_suffix) = 4),
        created_at INTEGER NOT NULL
      ) STRICT;

      CREATE TABLE IF NOT EXISTS account_usage (
        day TEXT NOT NULL CHECK(length(day) = 10),
        account_id TEXT NOT NULL CHECK(length(account_id) BETWEEN 1 AND ${MAX_ACCOUNT_ID_LENGTH}),
        used INTEGER NOT NULL CHECK(used >= 0),
        PRIMARY KEY (day, account_id)
      ) STRICT;

      CREATE TABLE IF NOT EXISTS global_usage (
        day TEXT PRIMARY KEY NOT NULL CHECK(length(day) = 10),
        used INTEGER NOT NULL CHECK(used >= 0)
      ) STRICT;
    `);
  } catch (error) {
    database.close();
    throw error;
  }

  let statements;
  try {
    statements = Object.freeze({
      deleteExpiredSessions: database.prepare('DELETE FROM sessions WHERE expires_at <= ?'),
      insertSession: database.prepare('INSERT INTO sessions(token_hash, account_id, expires_at) VALUES (?, ?, ?)'),
      selectSession: database.prepare('SELECT account_id AS accountId FROM sessions WHERE token_hash = ? AND expires_at > ?'),
      deleteSession: database.prepare('DELETE FROM sessions WHERE token_hash = ?'),
      upsertKey: database.prepare(`
        INSERT INTO api_keys(account_id, key_hash, key_suffix, created_at) VALUES (?, ?, ?, ?)
        ON CONFLICT(account_id) DO UPDATE SET
          key_hash = excluded.key_hash,
          key_suffix = excluded.key_suffix,
          created_at = excluded.created_at
      `),
      deleteKey: database.prepare('DELETE FROM api_keys WHERE account_id = ?'),
      selectKeyByHash: database.prepare('SELECT account_id AS accountId FROM api_keys WHERE key_hash = ?'),
      selectKeySuffix: database.prepare('SELECT key_suffix AS keyLastFour FROM api_keys WHERE account_id = ?'),
      selectAccountUsage: database.prepare('SELECT used FROM account_usage WHERE day = ? AND account_id = ?'),
      selectGlobalUsage: database.prepare('SELECT used FROM global_usage WHERE day = ?'),
      incrementAccountUsage: database.prepare(`
        INSERT INTO account_usage(day, account_id, used) VALUES (?, ?, 1)
        ON CONFLICT(day, account_id) DO UPDATE SET used = account_usage.used + 1
      `),
      incrementGlobalUsage: database.prepare(`
        INSERT INTO global_usage(day, used) VALUES (?, 1)
        ON CONFLICT(day) DO UPDATE SET used = global_usage.used + 1
      `),
      pruneAccountUsage: database.prepare('DELETE FROM account_usage WHERE day < ?'),
      pruneGlobalUsage: database.prepare('DELETE FROM global_usage WHERE day < ?'),
    });
  } catch (error) {
    database.close();
    throw error;
  }

  function assertOpen() {
    if (closed) throw new Error('Access store is closed');
  }

  function timestamp() {
    const value = now();
    if (!Number.isSafeInteger(value) || !Number.isFinite(value) || !Number.isFinite(new Date(value).getTime())) {
      throw new TypeError('now must return a valid integer timestamp');
    }
    return value;
  }

  function transaction(work) {
    database.exec('BEGIN IMMEDIATE');
    try {
      const result = work();
      database.exec('COMMIT');
      return result;
    } catch (error) {
      try {
        database.exec('ROLLBACK');
      } catch {
        // Preserve the original failure; a broken connection will fail closed.
      }
      throw error;
    }
  }

  function pruneUsage(day) {
    statements.pruneAccountUsage.run(day);
    statements.pruneGlobalUsage.run(day);
  }

  function createSession(accountId) {
    assertOpen();
    accountIdentifier(accountId);
    const token = randomBytes(32).toString('base64url');
    transaction(() => {
      const issuedAt = timestamp();
      statements.deleteExpiredSessions.run(issuedAt);
      statements.insertSession.run(digest(token), accountId, issuedAt + SESSION_LIFETIME_MS);
    });
    return token;
  }

  function getSession(token) {
    assertOpen();
    if (typeof token !== 'string' || !SESSION_PATTERN.test(token)) return null;
    return transaction(() => {
      const current = timestamp();
      statements.deleteExpiredSessions.run(current);
      const session = statements.selectSession.get(digest(token), current);
      return session ? {accountId: session.accountId} : null;
    });
  }

  function revokeSession(token) {
    assertOpen();
    if (typeof token !== 'string' || !SESSION_PATTERN.test(token)) return;
    transaction(() => {
      const current = timestamp();
      statements.deleteExpiredSessions.run(current);
      statements.deleteSession.run(digest(token));
    });
  }

  function getAccount(accountId) {
    assertOpen();
    accountIdentifier(accountId);
    return transaction(() => {
      const window = utcWindow(timestamp());
      pruneUsage(window.day);
      const key = statements.selectKeySuffix.get(accountId);
      const usage = statements.selectAccountUsage.get(window.day, accountId);
      return {
        keyLastFour: key?.keyLastFour ?? null,
        used: usage?.used ?? 0,
        dailyLimit: accountDailyLimit,
        resetAt: window.resetAt,
      };
    });
  }

  function createKey(accountId) {
    assertOpen();
    accountIdentifier(accountId);
    const token = `pad_live_${randomBytes(32).toString('base64url')}`;
    transaction(() => statements.upsertKey.run(accountId, digest(token), token.slice(-4), timestamp()));
    return token;
  }

  function revokeKey(accountId) {
    assertOpen();
    accountIdentifier(accountId);
    transaction(() => statements.deleteKey.run(accountId));
  }

  function consumeKey(token) {
    assertOpen();
    if (typeof token !== 'string' || !API_KEY_PATTERN.test(token)) return {status: 'invalid'};
    return transaction(() => {
      const window = utcWindow(timestamp());
      pruneUsage(window.day);
      const key = statements.selectKeyByHash.get(digest(token));
      if (!key) return {status: 'invalid'};
      const accountUsed = statements.selectAccountUsage.get(window.day, key.accountId)?.used ?? 0;
      const globalUsed = statements.selectGlobalUsage.get(window.day)?.used ?? 0;
      if (accountUsed >= accountDailyLimit || globalUsed >= globalDailyLimit) {
        return {status: 'limited', retryAfter: window.retryAfter};
      }
      statements.incrementAccountUsage.run(window.day, key.accountId);
      statements.incrementGlobalUsage.run(window.day);
      return {status: 'ok'};
    });
  }

  function close() {
    if (closed) return;
    closed = true;
    database.close();
  }

  return Object.freeze({
    createSession,
    getSession,
    revokeSession,
    getAccount,
    createKey,
    revokeKey,
    consumeKey,
    close,
  });
}
