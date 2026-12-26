const EVENT_TYPES = new Set([
  'PROVIDER_REGISTERED', 'KEY_PINNED', 'KEY_ROTATED', 'KEY_REVOKED',
  'PROVIDER_REVOKED', 'EVIDENCE_ACCEPTED', 'EVIDENCE_REJECTED',
  'OWNER_AUTHORIZATION_RECEIPT_ISSUED', 'OWNER_AUTHORIZATION_RECEIPT_CONSUMED', 'OWNER_AUTHORIZATION_RECEIPT_REVOKED',
]);

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function toHex(buffer) {
  return Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function sha256(value, cryptoApi) {
  return toHex(await cryptoApi.subtle.digest('SHA-256', new TextEncoder().encode(value)));
}

function eventStatement(db, event) {
  return db.prepare(
    'INSERT INTO wlf_ai_evidence_registry_events(' +
    'event_id, event_type, provider_id, key_id, key_version, evidence_id, occurred_at, ' +
    'reason_code, detail_hash, previous_hash, record_hash' +
    ') VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
  ).bind(
    event.eventId, event.eventType, event.providerId, event.keyId, event.keyVersion,
    event.evidenceId, event.occurredAt, event.reasonCode, event.detailHash,
    event.previousHash, event.recordHash,
  );
}

function retryableConflict(error) {
  const message = String(error?.message ?? error).toLowerCase();
  return message.includes('wlf_evidence_registry_head_conflict')
    || message.includes('database is locked')
    || message.includes('sqlite_busy')
    || message.includes('busy snapshot');
}

/**
 * Cross-isolate optimistic transaction coordinator for the D1 provider registry.
 * Each commit atomically applies caller mutations and the corresponding audit event(s).
 * The database head trigger is the cross-isolate compare-and-swap; only a stale-head
 * or transient SQLite lock conflict is retried, with a strict bounded attempt count.
 */
export function createD1AuditTransactionCoordinator(db, {
  cryptoApi = globalThis.crypto,
  clock = () => new Date(),
  maxConflicts = 12,
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
} = {}) {
  if (!isRecord(db) || typeof db.prepare !== 'function' || typeof db.batch !== 'function') {
    throw new TypeError('invalid_d1_binding');
  }
  if (!cryptoApi || typeof cryptoApi.randomUUID !== 'function' || typeof cryptoApi.subtle?.digest !== 'function') {
    throw new TypeError('web_crypto_unavailable');
  }
  if (!Number.isInteger(maxConflicts) || maxConflicts < 1 || maxConflicts > 32) {
    throw new TypeError('invalid_conflict_limit');
  }

  let localTail = Promise.resolve();
  function serialize(operation) {
    const result = localTail.then(operation, operation);
    localTail = result.then(() => undefined, () => undefined);
    return result;
  }

  async function buildEvents(inputs, initialHead) {
    let previousHash = initialHead.head_hash ?? null;
    const rows = [];
    for (const input of inputs) {
      if (!EVENT_TYPES.has(input.eventType) || typeof input.reasonCode !== 'string') {
        throw new TypeError('invalid_registry_event');
      }
      const now = clock();
      if (!(now instanceof Date) || !Number.isFinite(now.getTime())) {
        throw new TypeError('invalid_registry_clock');
      }
      const event = {
        eventId: cryptoApi.randomUUID(),
        eventType: input.eventType,
        providerId: input.providerId ?? null,
        keyId: input.keyId ?? null,
        keyVersion: input.keyVersion ?? null,
        evidenceId: input.evidenceId ?? null,
        occurredAt: now.toISOString(),
        reasonCode: input.reasonCode,
        detailHash: await sha256(JSON.stringify(input.detail ?? {}), cryptoApi),
        previousHash,
      };
      event.recordHash = await sha256(JSON.stringify(event), cryptoApi);
      rows.push(Object.freeze(event));
      previousHash = event.recordHash;
    }
    return rows;
  }

  return Object.freeze({
    async commit({ statements = [], events } = {}) {
      if (!Array.isArray(statements) || !Array.isArray(events) || events.length === 0) {
        throw new TypeError('audited_transaction_requires_statements_and_events');
      }
      return serialize(async () => {
        for (let attempt = 0; attempt < maxConflicts; attempt += 1) {
          const head = await db.prepare(
            'SELECT head_hash, version FROM wlf_ai_evidence_registry_head WHERE singleton = 1',
          ).first();
          if (!head) throw new Error('evidence_registry_head_missing');
          const rows = await buildEvents(events, head);
          try {
            const result = await db.batch([
              ...statements,
              ...rows.map((event) => eventStatement(db, event)),
            ]);
            return Object.freeze({
              committed: true,
              attempts: attempt + 1,
              events: rows,
              headVersion: Number(head.version) + rows.length,
              batchResult: result,
            });
          } catch (error) {
            if (!retryableConflict(error) || attempt + 1 >= maxConflicts) throw error;
            await sleep(Math.min(2 ** attempt, 32));
          }
        }
        throw new Error('audit_conflict_limit_exceeded');
      });
    },

    async verify() {
      const [eventResult, head] = await Promise.all([
        db.prepare(
          'SELECT event_id, event_type, provider_id, key_id, key_version, evidence_id, occurred_at, ' +
          'reason_code, detail_hash, previous_hash, record_hash ' +
          'FROM wlf_ai_evidence_registry_events ORDER BY rowid',
        ).all(),
        db.prepare('SELECT head_hash, version FROM wlf_ai_evidence_registry_head WHERE singleton = 1').first(),
      ]);
      if (!head || !Array.isArray(eventResult?.results)) {
        return Object.freeze({ valid: false, reason: 'audit_storage_unavailable' });
      }
      let previousHash = null;
      for (let index = 0; index < eventResult.results.length; index += 1) {
        const row = eventResult.results[index];
        if (row.previous_hash !== previousHash) {
          return Object.freeze({ valid: false, reason: 'previous_hash_mismatch', index });
        }
        const event = {
          eventId: row.event_id,
          eventType: row.event_type,
          providerId: row.provider_id,
          keyId: row.key_id,
          keyVersion: row.key_version,
          evidenceId: row.evidence_id,
          occurredAt: row.occurred_at,
          reasonCode: row.reason_code,
          detailHash: row.detail_hash,
          previousHash: row.previous_hash,
        };
        const expected = await sha256(JSON.stringify(event), cryptoApi);
        if (expected !== row.record_hash) {
          return Object.freeze({ valid: false, reason: 'record_hash_mismatch', index });
        }
        previousHash = row.record_hash;
      }
      if (Number(head.version) !== eventResult.results.length) {
        return Object.freeze({ valid: false, reason: 'head_version_mismatch' });
      }
      if ((head.head_hash ?? null) !== previousHash) {
        return Object.freeze({ valid: false, reason: 'head_hash_mismatch' });
      }
      return Object.freeze({
        valid: true,
        eventCount: eventResult.results.length,
        headVersion: Number(head.version),
        headHash: previousHash,
      });
    },
  });
}
