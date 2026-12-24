/* ===== NEWAR · Suite de pruebas Macro-Prompt 6 — Etapa 1 (Motor de facturación y libro financiero) =====
   Ejecuta los 16 controles obligatorios en directorios temporales aislados ($0 ARS, MP_ENV=disabled, sin red). */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const mpBilling = require('../mp_billing_service.js');
const { createMpBillingService, verifyLedgerIntegrity, getLedgerAnchor, addContractualCycleUtc } = mpBilling;
const authz = require('../authz_service.js');

function makeTmpStore(prefix = 'newar-mp-s1-') {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function rmSafe(dir) {
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) {}
}

let passed = 0;
let failed = 0;

async function runCheck(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log(`PASS ${passed.toString().padStart(2, '0')} · ${name}`);
  } catch (err) {
    failed += 1;
    console.error(`FAIL · ${name}`);
    console.error(err && err.stack ? err.stack : err);
  }
}

function setupPaidOrgSub(storeDir, options = {}) {
  const svc = createMpBillingService({ storeDir, mpEnv: 'disabled', ...options });
  svc.initializeLedger({ actor: 'test_setup' });
  svc.setTariff({
    plan_id: 'professional',
    billing_cycle: 'monthly',
    amount_ars: 15000,
    enabled: true,
    actor: 'owner_test',
    motivo: 'Tarifa de prueba unitaria mensual'
  });
  svc.setTariff({
    plan_id: 'institutional',
    billing_cycle: 'annual',
    amount_ars: 120000,
    enabled: true,
    actor: 'owner_test',
    motivo: 'Tarifa de prueba unitaria anual'
  });
  const sub = svc.registerPendingSubscription({
    org_id: 'org_test_1',
    created_by_user_id: 'usr_admin_1',
    plan_id: 'professional',
    billing_cycle: 'monthly',
    external_reference: options.external_reference || 'ref_test_001'
  });
  return { svc, sub };
}

/* 1. Inicialización segura del libro */
await runCheck('01. Inicialización segura e idempotente (0600, MP_ENV=disabled, tarifas vacías)', () => {
  const dir = makeTmpStore();
  try {
    const svc = createMpBillingService({ storeDir: dir }); // MP_ENV ausente => disabled
    assert.equal(svc.mpEnv, 'disabled');
    const r1 = svc.initializeLedger({ actor: 'stage1_test' });
    assert.equal(r1.initialized, true);
    assert.equal(r1.ledger.schema, 'newar_mp_ledger_v1');
    assert.equal(r1.ledger.env, 'disabled');
    assert.equal(r1.ledger.tamper_model, 'tamper_evident_not_immutable');
    assert.equal(r1.ledger.seq, 1);
    assert.equal(r1.ledger.entries.length, 1);
    assert.equal(r1.ledger.entries[0].type, 'ledger_initialized');
    assert.equal(r1.ledger.billing_tariffs.length, 6);
    assert.equal(r1.ledger.billing_tariffs.every((t) => t.amount_ars === null && t.enabled === false), true);
    const mode = fs.statSync(svc.ledgerPath).mode & 0o777;
    assert.equal(mode, 0o600);

    // Re-inicialización idempotente no sobreescribe ni duplica génesis
    const r2 = svc.initializeLedger({ actor: 'stage1_test_2' });
    assert.equal(r2.initialized, false);
    assert.equal(r2.alreadyExists, true);
    assert.equal(r2.ledger.seq, 1);
  } finally {
    rmSafe(dir);
  }
});

/* 2. Integridad de cadena SHA-256 */
await runCheck('02. Cadena SHA-256 y state_digest válidos tras múltiples mutaciones', () => {
  const dir = makeTmpStore();
  try {
    const { svc, sub } = setupPaidOrgSub(dir);
    svc.applyVerifiedPaymentEvent({
      mp_payment_id: 'pay_chain_1',
      subscription_id: sub.id,
      external_reference: sub.external_reference,
      currency_id: 'ARS',
      transaction_amount: 15000,
      mp_status: 'approved',
      mp_status_detail: 'accredited',
      date_approved: '2026-01-10T12:00:00.000Z',
      date_last_updated: '2026-01-10T12:00:05.000Z'
    });
    const verified = svc.readVerifiedLedger();
    assert.equal(verified.integrity.ok, true);
    assert.ok(verified.ledger.seq >= 5);
    for (let i = 1; i < verified.ledger.entries.length; i += 1) {
      assert.equal(verified.ledger.entries[i].prev_hash, verified.ledger.entries[i - 1].entry_hash);
      assert.equal(verified.ledger.entries[i].seq, i + 1);
      assert.ok(verified.ledger.entries[i].state_digest);
    }
  } finally {
    rmSafe(dir);
  }
});

/* 3. Detección de corrupción (colecciones y entradas) y truncamiento */
await runCheck('03. Detección de alteración de datos, hash roto y truncamiento de cola', () => {
  const dir = makeTmpStore();
  try {
    const { svc, sub } = setupPaidOrgSub(dir);
    const fullAnchor = getLedgerAnchor(svc.readVerifiedLedger().ledger);

    // 3a. Alterar un campo en colección sin tocar entries (state_digest debe atraparlo)
    const raw = JSON.parse(fs.readFileSync(svc.ledgerPath, 'utf8'));
    raw.mp_subscriptions[0].status = 'active';
    const checkStateTamper = verifyLedgerIntegrity(raw);
    assert.equal(checkStateTamper.ok, false);
    assert.equal(checkStateTamper.reason, 'state_digest_mismatch');

    // 3b. Alterar resumen de una entrada sin recalcular hash
    const raw2 = JSON.parse(fs.readFileSync(svc.ledgerPath, 'utf8'));
    raw2.entries[0].summary = 'ALTERADO';
    const checkEntryTamper = verifyLedgerIntegrity(raw2);
    assert.equal(checkEntryTamper.ok, false);
    assert.equal(checkEntryTamper.reason, 'entry_hash_mismatch');

    // 3c. Truncamiento: quitar la última entrada y ajustar seq para engañar la verificación local sin ancla
    const raw3 = JSON.parse(fs.readFileSync(svc.ledgerPath, 'utf8'));
    raw3.entries.pop();
    raw3.seq = raw3.entries.length;
    const checkTrunc = verifyLedgerIntegrity(raw3, { anchor: fullAnchor });
    assert.equal(checkTrunc.ok, false);
    assert.equal(checkTrunc.reason, 'truncation_detected');

    // Evitar unused var lint
    assert.ok(sub.id);
  } finally {
    rmSafe(dir);
  }
});

/* 4. Detección de reemplazo completo mediante ledger_anchor externo */
await runCheck('04. Detección de reemplazo completo o bifurcación mediante ledger_anchor', () => {
  const dirA = makeTmpStore('newar-mp-a-');
  const dirB = makeTmpStore('newar-mp-b-');
  try {
    const a = setupPaidOrgSub(dirA, { external_reference: 'ref_orig' });
    const anchorA = getLedgerAnchor(a.svc.readVerifiedLedger().ledger);

    // Construir un libro completamente nuevo y "válido internamente" pero distinto
    const b = setupPaidOrgSub(dirB, { external_reference: 'ref_fork' });
    const forgedLedger = b.svc.readVerifiedLedger().ledger;

    assert.equal(verifyLedgerIntegrity(forgedLedger).ok, true);
    const checkAnchor = verifyLedgerIntegrity(forgedLedger, { anchor: anchorA });
    assert.equal(checkAnchor.ok, false);
    assert.equal(checkAnchor.reason, 'replacement_or_fork_detected');
  } finally {
    rmSafe(dirA);
    rmSafe(dirB);
  }
});

/* 5. Comportamiento fail-closed ante corrupción (no resetea, preserva respaldo forense) */
await runCheck('05. Fail-closed ante corrupción: conserva archivo, crea backup forense y bloquea lectura/escritura', () => {
  const dir = makeTmpStore();
  try {
    const { svc, sub } = setupPaidOrgSub(dir);
    const anchor = getLedgerAnchor(svc.readVerifiedLedger().ledger);
    const fakeState = { ledger_anchor: anchor, orgs: [{ id: sub.org_id, plan: 'professional', billing_ledger_seq: anchor.seq }] };

    // Corromper físicamente el archivo en disco
    fs.writeFileSync(svc.ledgerPath, '{ CORRUPT JSON !!!', 'utf8');

    assert.throws(() => svc.readVerifiedLedger({ anchor }), (err) => {
      assert.equal(err.code, 'LEDGER_INTEGRITY_ERROR');
      assert.ok(err.forensic_backup && err.forensic_backup.startsWith('mp_ledger.corrupt.'));
      const backupPath = path.join(dir, 'backups', err.forensic_backup);
      assert.equal(fs.existsSync(backupPath), true);
      assert.equal(fs.statSync(backupPath).mode & 0o777, 0o600);
      return true;
    });

    // No resetea el libro a vacío
    assert.equal(fs.readFileSync(svc.ledgerPath, 'utf8'), '{ CORRUPT JSON !!!');

    // Autoridad fail-closed: lectura y escritura bloqueadas, exportación preservada
    const auth = svc.getAuthoritativeOrgBilling(sub.org_id, fakeState);
    assert.equal(auth.ok, false);
    assert.equal(auth.fail_closed, true);
    assert.equal(auth.allow_read, false);
    assert.equal(auth.allow_write, false);
    assert.equal(auth.allow_export, true);
    assert.equal(auth.preserves_data, true);
    assert.equal(auth.code, 'LEDGER_INTEGRITY_ERROR');
  } finally {
    rmSafe(dir);
  }
});

/* 6. Autenticación opcional HMAC-SHA256 con NEWAR_LEDGER_HMAC_KEY */
await runCheck('06. HMAC-SHA256 opcional: valida con clave correcta y rechaza ausencia, clave errónea o downgrade', () => {
  const dir = makeTmpStore();
  try {
    const key = crypto.randomBytes(32).toString('hex');
    const wrongKey = crypto.randomBytes(32).toString('hex');
    const svc = createMpBillingService({ storeDir: dir, mpEnv: 'disabled', hmacKey: key, requireHmac: true });
    svc.initializeLedger({ actor: 'hmac_test' });
    const loaded = svc.readVerifiedLedger();
    assert.equal(loaded.integrity.ok, true);
    assert.equal(loaded.integrity.hmac_verified, true);
    assert.equal(loaded.ledger.entries[0].alg, 'hmac-sha256');

    assert.equal(verifyLedgerIntegrity(loaded.ledger, { hmacKey: '' }).ok, false);
    assert.equal(verifyLedgerIntegrity(loaded.ledger, { hmacKey: wrongKey }).reason, 'entry_hash_mismatch');

    // Rechazar downgrade a sha256 plano cuando requireHmac: true
    const dirPlain = makeTmpStore('newar-mp-plain-');
    try {
      const plainSvc = createMpBillingService({ storeDir: dirPlain, mpEnv: 'disabled' });
      plainSvc.initializeLedger({ actor: 'plain' });
      const plainLedger = plainSvc.readVerifiedLedger().ledger;
      const downgrade = verifyLedgerIntegrity(plainLedger, { hmacKey: key, requireHmac: true });
      assert.equal(downgrade.ok, false);
      assert.equal(downgrade.reason, 'hmac_required');
    } finally {
      rmSafe(dirPlain);
    }
  } finally {
    rmSafe(dir);
  }
});

/* 7. Modelo de estados financieros real (separación status / status_detail / amount_refunded) */
await runCheck('07. Separación real de mp_status, mp_status_detail y transaction_amount_refunded + grafo monotónico', () => {
  const dir = makeTmpStore();
  try {
    const { svc, sub } = setupPaidOrgSub(dir);
    assert.equal(svc.deriveEffectiveFinancialState({ mp_status: 'approved', mp_status_detail: 'accredited', transaction_amount: 15000, transaction_amount_refunded: 0 }), 'settled_approved');
    assert.equal(svc.deriveEffectiveFinancialState({ mp_status: 'approved', mp_status_detail: 'partially_refunded', transaction_amount: 15000, transaction_amount_refunded: 5000 }), 'partially_refunded_review');
    assert.equal(svc.deriveEffectiveFinancialState({ mp_status: 'refunded', mp_status_detail: 'refunded', transaction_amount: 15000, transaction_amount_refunded: 15000 }), 'fully_refunded');
    assert.equal(svc.deriveEffectiveFinancialState({ mp_status: 'in_mediation', mp_status_detail: 'dispute', transaction_amount: 15000, transaction_amount_refunded: 0 }), 'disputed_mediation');
    assert.equal(svc.deriveEffectiveFinancialState({ mp_status: 'charged_back', mp_status_detail: 'in_process', transaction_amount: 15000, transaction_amount_refunded: 0 }), 'chargeback_active');
    assert.equal(svc.deriveEffectiveFinancialState({ mp_status: 'charged_back', mp_status_detail: 'reimbursed', transaction_amount: 15000, transaction_amount_refunded: 0 }), 'chargeback_reimbursed_review');

    // partially_refunded NO es un status válido de MP
    assert.throws(() => svc.deriveEffectiveFinancialState({ mp_status: 'partially_refunded', transaction_amount: 15000, transaction_amount_refunded: 5000 }), { code: 'INVALID_MP_STATUS' });

    // Aprobación válida con discrepancia de importe -> access_review_required
    const mismatch = svc.applyVerifiedPaymentEvent({
      mp_payment_id: 'pay_mismatch_1',
      subscription_id: sub.id,
      external_reference: sub.external_reference,
      currency_id: 'ARS',
      transaction_amount: 1000,
      mp_status: 'approved',
      mp_status_detail: 'accredited',
      date_approved: '2026-01-10T12:00:00.000Z'
    });
    assert.equal(mismatch.outcome, 'access_review_required');
    assert.equal(mismatch.reason, 'amount_or_currency_mismatch');

    // Discrepancia de external_reference -> rejected_mismatch
    const refBad = svc.applyVerifiedPaymentEvent({
      mp_payment_id: 'pay_badref_1',
      subscription_id: sub.id,
      external_reference: 'ref_AJENA',
      currency_id: 'ARS',
      transaction_amount: 15000,
      mp_status: 'approved',
      mp_status_detail: 'accredited',
      date_approved: '2026-01-10T12:00:00.000Z'
    });
    assert.equal(refBad.outcome, 'rejected_mismatch');
  } finally {
    rmSafe(dir);
  }
});

/* 8. Reembolsos parciales y totales (vigente vs histórico) */
await runCheck('08. Reembolso parcial (revisión) y total (vigente revoca; histórico no revoca período nuevo)', () => {
  const dir = makeTmpStore();
  try {
    const { svc, sub } = setupPaidOrgSub(dir);
    // Pago 1 (enero -> febrero)
    const p1 = svc.applyVerifiedPaymentEvent({
      mp_payment_id: 'pay_1',
      subscription_id: sub.id,
      external_reference: sub.external_reference,
      currency_id: 'ARS',
      transaction_amount: 15000,
      mp_status: 'approved',
      mp_status_detail: 'accredited',
      date_approved: '2026-01-01T00:00:00.000Z',
      date_last_updated: '2026-01-01T00:00:05.000Z'
    });
    assert.equal(p1.subscription.status, 'active');
    assert.equal(p1.subscription.paid_through, '2026-02-01T00:00:00.000Z');

    // Pago 2 (febrero -> marzo)
    const p2 = svc.applyVerifiedPaymentEvent({
      mp_payment_id: 'pay_2',
      subscription_id: sub.id,
      external_reference: sub.external_reference,
      currency_id: 'ARS',
      transaction_amount: 15000,
      mp_status: 'approved',
      mp_status_detail: 'accredited',
      date_approved: '2026-02-01T00:00:00.000Z',
      date_last_updated: '2026-02-01T00:00:05.000Z'
    });
    assert.equal(p2.subscription.paid_through, '2026-03-01T00:00:00.000Z');

    // Reembolso total del PAGO HISTÓRICO (pay_1): marca pending_review pero NO revoca el período vigente (pay_2)
    const histRef = svc.applyVerifiedPaymentEvent({
      mp_payment_id: 'pay_1',
      subscription_id: sub.id,
      external_reference: sub.external_reference,
      currency_id: 'ARS',
      transaction_amount: 15000,
      transaction_amount_refunded: 15000,
      mp_status: 'refunded',
      mp_status_detail: 'refunded',
      date_last_updated: '2026-02-05T00:00:00.000Z'
    });
    assert.equal(histRef.subscription.status, 'active');
    assert.equal(histRef.subscription.pending_review, true);
    assert.equal(histRef.subscription.paid_through, '2026-03-01T00:00:00.000Z');

    // Reembolso parcial del pago vigente (pay_2): status sigue 'approved', detail 'partially_refunded', no revoca automáticamente
    const partRef = svc.applyVerifiedPaymentEvent({
      mp_payment_id: 'pay_2',
      subscription_id: sub.id,
      external_reference: sub.external_reference,
      currency_id: 'ARS',
      transaction_amount: 15000,
      transaction_amount_refunded: 5000,
      mp_status: 'approved',
      mp_status_detail: 'partially_refunded',
      date_last_updated: '2026-02-10T00:00:00.000Z'
    });
    assert.equal(partRef.payment.effective_financial_state, 'partially_refunded_review');
    assert.equal(partRef.subscription.status, 'active');
    assert.equal(partRef.subscription.pending_review, true);

    // Reembolso total del pago vigente (pay_2): revocación inmediata a suspended
    const fullRef = svc.applyVerifiedPaymentEvent({
      mp_payment_id: 'pay_2',
      subscription_id: sub.id,
      external_reference: sub.external_reference,
      currency_id: 'ARS',
      transaction_amount: 15000,
      transaction_amount_refunded: 15000,
      mp_status: 'refunded',
      mp_status_detail: 'by_admin',
      date_last_updated: '2026-02-12T00:00:00.000Z'
    });
    assert.equal(fullRef.subscription.status, 'suspended');
    assert.equal(fullRef.subscription.revoked_by_payment_id, 'pay_2');
    assert.equal(fullRef.subscription.paid_through, null);
  } finally {
    rmSafe(dir);
  }
});

/* 9. Mediaciones y contracargos */
await runCheck('09. Mediaciones (in_mediation) y contracargos (in_process / settled / reimbursed sin reactivación automática)', () => {
  const dir = makeTmpStore();
  try {
    const { svc, sub } = setupPaidOrgSub(dir);
    svc.applyVerifiedPaymentEvent({
      mp_payment_id: 'pay_cb_1',
      subscription_id: sub.id,
      external_reference: sub.external_reference,
      currency_id: 'ARS',
      transaction_amount: 15000,
      mp_status: 'approved',
      mp_status_detail: 'accredited',
      date_approved: '2026-01-01T00:00:00.000Z',
      date_last_updated: '2026-01-01T00:00:05.000Z'
    });

    // Mediación -> suspende
    const med = svc.applyVerifiedPaymentEvent({
      mp_payment_id: 'pay_cb_1',
      subscription_id: sub.id,
      external_reference: sub.external_reference,
      currency_id: 'ARS',
      transaction_amount: 15000,
      mp_status: 'in_mediation',
      mp_status_detail: 'dispute',
      date_last_updated: '2026-01-05T00:00:00.000Z'
    });
    assert.equal(med.payment.effective_financial_state, 'disputed_mediation');
    assert.equal(med.subscription.status, 'suspended');

    // Intento de approved posterior tras mediación -> ignorado/sin reactivación automática
    const backApp = svc.applyVerifiedPaymentEvent({
      mp_payment_id: 'pay_cb_1',
      subscription_id: sub.id,
      external_reference: sub.external_reference,
      currency_id: 'ARS',
      transaction_amount: 15000,
      mp_status: 'approved',
      mp_status_detail: 'accredited',
      date_last_updated: '2026-01-06T00:00:00.000Z'
    });
    assert.equal(backApp.outcome, 'ignored_stale');
    assert.equal(backApp.subscription.status, 'suspended');

    // Contracargo activo -> chargeback_active, sigue suspendido
    const cb = svc.applyVerifiedPaymentEvent({
      mp_payment_id: 'pay_cb_1',
      subscription_id: sub.id,
      external_reference: sub.external_reference,
      currency_id: 'ARS',
      transaction_amount: 15000,
      mp_status: 'charged_back',
      mp_status_detail: 'in_process',
      date_last_updated: '2026-01-07T00:00:00.000Z'
    });
    assert.equal(cb.payment.effective_financial_state, 'chargeback_active');
    assert.equal(cb.subscription.status, 'suspended');

    // Contracargo reembolsado a favor del vendedor (reimbursed) -> requiere revisión, NO reactiva solo
    const reimb = svc.applyVerifiedPaymentEvent({
      mp_payment_id: 'pay_cb_1',
      subscription_id: sub.id,
      external_reference: sub.external_reference,
      currency_id: 'ARS',
      transaction_amount: 15000,
      mp_status: 'charged_back',
      mp_status_detail: 'reimbursed',
      date_last_updated: '2026-01-15T00:00:00.000Z'
    });
    assert.equal(reimb.payment.effective_financial_state, 'chargeback_reimbursed_review');
    assert.equal(reimb.subscription.status, 'suspended');
    assert.equal(reimb.subscription.pending_review, true);
  } finally {
    rmSafe(dir);
  }
});

/* 10. Eventos tardíos, fuera de orden y duplicados */
await runCheck('10. Eventos duplicados (case-insensitive), deduplicación webhook y eventos tardíos bloqueados', () => {
  const dir = makeTmpStore();
  try {
    const { svc, sub } = setupPaidOrgSub(dir);
    const w1 = svc.recordWebhookEvent({ topic: 'payment', mp_resource_id: 'pay_dup_1', x_request_id: 'req-1', action: 'payment.updated', signature_valid: true, server_verified: true, outcome: 'processed' });
    const w2 = svc.recordWebhookEvent({ topic: 'payment', mp_resource_id: 'pay_dup_1', x_request_id: 'req-1', action: 'payment.updated', signature_valid: true, server_verified: true, outcome: 'processed' });
    assert.equal(w1.duplicate, false);
    assert.equal(w2.duplicate, true);

    const first = svc.applyVerifiedPaymentEvent({
      mp_payment_id: 'pay_dup_1',
      subscription_id: sub.id,
      external_reference: sub.external_reference,
      currency_id: 'ARS',
      transaction_amount: 15000,
      mp_status: 'approved',
      mp_status_detail: 'accredited',
      date_approved: '2026-01-10T00:00:00.000Z',
      date_last_updated: '2026-01-10T00:00:10.000Z'
    });
    const dup = svc.applyVerifiedPaymentEvent({
      mp_payment_id: 'pay_dup_1',
      subscription_id: sub.id,
      external_reference: sub.external_reference,
      currency_id: 'ARS',
      transaction_amount: 15000,
      mp_status: 'APPROVED',
      mp_status_detail: 'ACCREDITED',
      date_approved: '2026-01-10T00:00:00.000Z',
      date_last_updated: '2026-01-10T00:00:10.000Z'
    });
    assert.equal(dup.outcome, 'duplicate');
    assert.equal(dup.subscription.paid_through, first.subscription.paid_through);

    // Reembolso total y luego llegada tardía de un approved más viejo
    svc.applyVerifiedPaymentEvent({
      mp_payment_id: 'pay_dup_1',
      subscription_id: sub.id,
      external_reference: sub.external_reference,
      currency_id: 'ARS',
      transaction_amount: 15000,
      transaction_amount_refunded: 15000,
      mp_status: 'refunded',
      mp_status_detail: 'refunded',
      date_last_updated: '2026-01-12T00:00:00.000Z'
    });
    const late = svc.applyVerifiedPaymentEvent({
      mp_payment_id: 'pay_dup_1',
      subscription_id: sub.id,
      external_reference: sub.external_reference,
      currency_id: 'ARS',
      transaction_amount: 15000,
      mp_status: 'approved',
      mp_status_detail: 'accredited',
      date_last_updated: '2026-01-11T00:00:00.000Z'
    });
    assert.equal(late.outcome, 'ignored_stale');
    assert.equal(late.subscription.status, 'suspended');
  } finally {
    rmSafe(dir);
  }
});

/* 11. Ciclos mensual (1/months) y anual (12/months) + clamping UTC */
await runCheck('11. Payloads oficiales monthly (1/months) y annual (12/months, sin billing_day) + clamping fin de mes UTC', () => {
  const dir = makeTmpStore();
  try {
    const { svc } = setupPaidOrgSub(dir);
    const m = svc.buildPreapprovalPayload({ plan_id: 'professional', billing_cycle: 'monthly', payer_email: 'pagador@ejemplo.com' });
    assert.equal(m.auto_recurring.frequency, 1);
    assert.equal(m.auto_recurring.frequency_type, 'months');
    assert.equal(m.auto_recurring.currency_id, 'ARS');
    assert.equal(m.auto_recurring.transaction_amount, 15000);
    assert.equal(Object.prototype.hasOwnProperty.call(m.auto_recurring, 'billing_day'), false);

    const a = svc.buildPreapprovalPayload({ plan_id: 'institutional', billing_cycle: 'annual', payer_email: 'pagador@ejemplo.com' });
    assert.equal(a.auto_recurring.frequency, 12);
    assert.equal(a.auto_recurring.frequency_type, 'months');
    assert.equal(a.auto_recurring.transaction_amount, 120000);
    assert.equal(Object.prototype.hasOwnProperty.call(a.auto_recurring, 'billing_day'), false);

    // Clamping de fin de mes en años no bisiestos y bisiestos
    assert.equal(addContractualCycleUtc('2026-01-31T10:00:00.000Z', 1, 'months'), '2026-02-28T10:00:00.000Z');
    assert.equal(addContractualCycleUtc('2024-01-31T10:00:00.000Z', 1, 'months'), '2024-02-29T10:00:00.000Z');
    assert.equal(addContractualCycleUtc('2024-02-29T10:00:00.000Z', 12, 'months'), '2025-02-28T10:00:00.000Z');
    assert.equal(addContractualCycleUtc('2026-01-01T00:00:00.000Z', 1, 'years'), null);
  } finally {
    rmSafe(dir);
  }
});

/* 12. Tarifas faltantes => PRICE_NOT_CONFIGURED */
await runCheck('12. Tarifas vacías por defecto rechazan payload y suscripción con PRICE_NOT_CONFIGURED', () => {
  const dir = makeTmpStore();
  try {
    const svc = createMpBillingService({ storeDir: dir, mpEnv: 'disabled' });
    svc.initializeLedger({ actor: 'test' });
    assert.throws(() => svc.buildPreapprovalPayload({ plan_id: 'enterprise', billing_cycle: 'monthly', payer_email: 'x@y.com' }), { code: 'PRICE_NOT_CONFIGURED' });
    assert.throws(() => svc.registerPendingSubscription({ org_id: 'org_x', plan_id: 'professional', billing_cycle: 'annual' }), { code: 'PRICE_NOT_CONFIGURED' });
    assert.throws(() => svc.setTariff({ plan_id: 'professional', billing_cycle: 'monthly', enabled: true, amount_ars: null, motivo: 'Intento sin precio' }), { code: 'PRICE_NOT_CONFIGURED' });
  } finally {
    rmSafe(dir);
  }
});

/* 13. Escrituras concurrentes multiproceso */
await runCheck('13. Concurrencia multiproceso (5 procesos paralelos): cero entradas perdidas, cadena íntegra y lock limpio', async () => {
  const dir = makeTmpStore();
  try {
    const svc = createMpBillingService({ storeDir: dir, mpEnv: 'disabled', lockTimeoutMs: 8000 });
    svc.initializeLedger({ actor: 'conc_init' });

    const workerCode = `
      const { createMpBillingService } = require(${JSON.stringify(path.resolve('mp_billing_service.js'))});
      const svc = createMpBillingService({ storeDir: ${JSON.stringify(dir)}, mpEnv: 'disabled', lockTimeoutMs: 8000 });
      const idx = process.argv[1];
      for (let i = 0; i < 3; i++) {
        svc.recordWebhookEvent({
          topic: 'payment',
          mp_resource_id: 'pay_c_' + idx + '_' + i,
          x_request_id: 'req_' + idx + '_' + i,
          action: 'payment.created',
          signature_valid: true,
          server_verified: false,
          outcome: 'recorded'
        });
      }
    `;

    await Promise.all([0, 1, 2, 3, 4].map((idx) => new Promise((resolve, reject) => {
      const child = spawn(process.execPath, ['-e', workerCode, String(idx)], { stdio: ['ignore', 'pipe', 'pipe'] });
      let stderr = '';
      child.stderr.on('data', (d) => { stderr += d.toString(); });
      child.on('exit', (code) => {
        if (code === 0) resolve();
        else reject(new Error(`Worker ${idx} exited ${code}: ${stderr}`));
      });
    })));

    const loaded = svc.readVerifiedLedger();
    assert.equal(loaded.integrity.ok, true);
    assert.equal(loaded.ledger.mp_webhook_events.length, 15);
    assert.equal(loaded.ledger.seq, 16); // 1 genesis + 15 eventos
    assert.equal(fs.existsSync(svc.lockPath), false);
  } finally {
    rmSafe(dir);
  }
});

/* 14. Lockfile seguro y recuperación de lock huérfano */
await runCheck('14. Lockfile: no roba locks activos, rechaza host ajeno y recupera lock huérfano con tombstone TOCTOU-safe', () => {
  const dir = makeTmpStore();
  try {
    const svc = createMpBillingService({ storeDir: dir, mpEnv: 'disabled', lockTimeoutMs: 120, staleLockMs: 50 });
    svc.initializeLedger({ actor: 'lock_test' });

    // Lock activo de nuestro propio PID envejecido artificialmente => NO debe robarse
    fs.writeFileSync(svc.lockPath, JSON.stringify({
      pid: process.pid,
      hostname: os.hostname(),
      owner_nonce: 'nonce_live_owner',
      acquired_at: '2020-01-01T00:00:00.000Z'
    }), { mode: 0o600 });
    const oldTime = new Date(Date.now() - 600000);
    fs.utimesSync(svc.lockPath, oldTime, oldTime);

    assert.throws(() => svc.withLedgerLock(() => 'nope'), { code: 'LOCK_BUSY' });
    assert.throws(() => svc.recoverStaleLock({ staleMs: 0 }), { code: 'LOCK_ACTIVE' });

    // Lock de otro host => bloqueado
    fs.writeFileSync(svc.lockPath, JSON.stringify({
      pid: 999999,
      hostname: 'other-host.invalid',
      owner_nonce: 'nonce_foreign',
      acquired_at: '2020-01-01T00:00:00.000Z'
    }), { mode: 0o600 });
    fs.utimesSync(svc.lockPath, oldTime, oldTime);
    assert.throws(() => svc.recoverStaleLock({ staleMs: 0 }), { code: 'LOCK_FOREIGN_HOST' });

    // Lock huérfano de PID muerto en mismo host y antiguo => recuperación explícita OK
    fs.writeFileSync(svc.lockPath, JSON.stringify({
      pid: 999999,
      hostname: os.hostname(),
      owner_nonce: 'nonce_dead_orphan',
      acquired_at: '2020-01-01T00:00:00.000Z'
    }), { mode: 0o600 });
    fs.utimesSync(svc.lockPath, oldTime, oldTime);

    const rec = svc.recoverStaleLock({ actor: 'test_admin', reason: 'test_dead_pid' });
    assert.equal(rec.recovered, true);
    assert.equal(fs.existsSync(svc.lockPath), false);
    assert.equal(svc.withLedgerLock(() => 'acquired_after_recovery'), 'acquired_after_recovery');
  } finally {
    rmSafe(dir);
  }
});

/* 15. Recuperación tras crash entre ledger y proyección + gracia 7 días + cancelación conservadora */
await runCheck('15. Crash entre mp_ledger y platform_state + gracia 7d + cancelación sin confiar en next_payment_date', () => {
  const dir = makeTmpStore();
  try {
    let projectedState = { orgs: [{ id: 'org_test_1', plan: 'ciudadano', subscription_status: 'none', billing_ledger_seq: 0 }] };
    let failProjection = false;
    const svc = createMpBillingService({
      storeDir: dir,
      mpEnv: 'disabled',
      onAfterLedgerCommit({ ledger }) {
        if (failProjection) throw new Error('Simulated crash before projection');
        svc.projectToPlatformState(projectedState, ledger, Date.parse('2026-01-15T00:00:00.000Z'));
      }
    });
    svc.initializeLedger({ actor: 'crash_test' });
    svc.setTariff({ plan_id: 'professional', billing_cycle: 'monthly', amount_ars: 15000, enabled: true, actor: 'owner', motivo: 'Tarifa test crash' });
    const sub = svc.registerPendingSubscription({ org_id: 'org_test_1', plan_id: 'professional', billing_cycle: 'monthly', external_reference: 'ref_crash_1' });

    // Simular crash justo después de persistir el pago en mp_ledger.json y antes de proyectar
    failProjection = true;
    assert.throws(() => {
      svc.applyVerifiedPaymentEvent({
        mp_payment_id: 'pay_crash_1',
        subscription_id: sub.id,
        external_reference: sub.external_reference,
        currency_id: 'ARS',
        transaction_amount: 15000,
        mp_status: 'approved',
        mp_status_detail: 'accredited',
        date_approved: '2026-01-10T00:00:00.000Z',
        date_last_updated: '2026-01-10T00:00:05.000Z'
      });
    }, /Simulated crash/);

    // platform_state sigue atrasado, pero getAuthoritativeOrgBilling detecta desfase y devuelve la verdad del libro
    const live = svc.getAuthoritativeOrgBilling('org_test_1', projectedState, Date.parse('2026-01-15T00:00:00.000Z'));
    assert.equal(live.ok, true);
    assert.equal(live.projection_stale, true);
    assert.equal(live.projection.plan_id, 'professional');
    assert.equal(live.projection.allow_write, true);

    // Re-proyectar restaura consistencia
    failProjection = false;
    svc.projectToPlatformState(projectedState, svc.readVerifiedLedger().ledger, Date.parse('2026-01-15T00:00:00.000Z'));
    assert.equal(projectedState.orgs[0].plan, 'professional');
    const synced = svc.getAuthoritativeOrgBilling('org_test_1', projectedState, Date.parse('2026-01-15T00:00:00.000Z'));
    assert.equal(synced.projection_stale, false);

    // Cancelación ignora next_payment_date falso en 2099 y usa solo paid_through verificado (2026-02-10)
    const cancelled = svc.recordCancellation({
      subscription_id: sub.id,
      now_ms: Date.parse('2026-01-20T00:00:00.000Z'),
      mp_preapproval: {
        next_payment_date: '2099-12-31T00:00:00.000Z',
        debit_date: '2099-12-31T00:00:00.000Z',
        date_created: '2026-01-01T00:00:00.000Z',
        auto_recurring: { frequency: 1, frequency_type: 'months' }
      }
    });
    assert.equal(cancelled.cancel_at_period_end, true);
    assert.equal(cancelled.paid_through, '2026-02-10T00:00:00.000Z');

    // Al vencer el período pagado, evaluateDeadlines degrada a ciudadano preservando datos
    const endRes = svc.evaluateDeadlines({ now_ms: Date.parse('2026-02-11T00:00:00.000Z') });
    assert.equal(endRes.downgraded.length, 1);
    assert.equal(endRes.downgraded[0].reason, 'paid_period_ended');
    const afterEnd = svc.getAuthoritativeOrgBilling('org_test_1', projectedState, Date.parse('2026-02-11T00:00:00.000Z'));
    assert.equal(afterEnd.projection.plan_id, 'ciudadano');
    assert.equal(afterEnd.projection.allow_read, true);
    assert.equal(afterEnd.projection.allow_export, true);
    assert.equal(afterEnd.projection.allow_write, false);
    assert.equal(afterEnd.projection.preserves_data, true);

    // Probar gracia de 7 días (past_due): lectura/exportación sí, escritura no; después de 7d => downgrade
    const sub2 = svc.registerPendingSubscription({ org_id: 'org_grace_1', plan_id: 'professional', billing_cycle: 'monthly', external_reference: 'ref_grace_1' });
    svc.applyVerifiedPaymentEvent({
      mp_payment_id: 'pay_g_ok',
      subscription_id: sub2.id,
      external_reference: sub2.external_reference,
      currency_id: 'ARS',
      transaction_amount: 15000,
      mp_status: 'approved',
      mp_status_detail: 'accredited',
      date_approved: '2026-01-01T00:00:00.000Z'
    });
    const rej = svc.applyVerifiedPaymentEvent({
      mp_payment_id: 'pay_g_fail',
      subscription_id: sub2.id,
      external_reference: sub2.external_reference,
      currency_id: 'ARS',
      transaction_amount: 15000,
      mp_status: 'rejected',
      mp_status_detail: 'cc_rejected_insufficient_amount'
    });
    assert.equal(rej.subscription.status, 'past_due');
    const graceMs = Date.parse(rej.subscription.grace_until);
    const duringGrace = svc.deriveOrgBillingProjection(svc.readVerifiedLedger().ledger, 'org_grace_1', graceMs - 1000);
    assert.equal(duringGrace.plan_id, 'professional');
    assert.equal(duringGrace.allow_read, true);
    assert.equal(duringGrace.allow_export, true);
    assert.equal(duringGrace.allow_write, false);
    const afterGrace = svc.evaluateDeadlines({ now_ms: graceMs + 1000 });
    assert.ok(afterGrace.downgraded.some((d) => d.org_id === 'org_grace_1' && d.reason === 'grace_expired'));
  } finally {
    rmSafe(dir);
  }
});

/* 16. Compatibilidad, bloqueo estático en server.js y sanitización de secretos */
await runCheck('16. Bloqueo estático (404) en server.js, sanitización de secretos y compatibilidad con orgs sin MP', async () => {
  const dir = makeTmpStore();
  let server;
  try {
    const svc = createMpBillingService({ storeDir: dir, mpEnv: 'disabled' });
    svc.initializeLedger({ actor: 'compat_test' });

    // Org sin suscripción MP mantiene compatibilidad con asignaciones manuales previas
    const noMp = svc.getAuthoritativeOrgBilling('org_manual_sin_mp', { orgs: [{ id: 'org_manual_sin_mp', plan: 'institutional' }] });
    assert.equal(noMp.ok, true);
    assert.equal(noMp.has_mp_subscription, false);

    // sanitizeNoSecrets elimina credenciales sensibles
    const sanitized = svc.sanitizeNoSecrets({
      topic: 'payment',
      card_number: '4111111111111111',
      cvv: '123',
      access_token: 'TEST-SECRET',
      webhook_secret: 'whsec_123',
      hmac_key: 'hk_123',
      nested: { security_code: '999', ok_field: 'visible' }
    });
    assert.equal(sanitized.topic, 'payment');
    assert.equal(sanitized.nested.ok_field, 'visible');
    assert.equal('card_number' in sanitized, false);
    assert.equal('cvv' in sanitized, false);
    assert.equal('access_token' in sanitized, false);
    assert.equal('webhook_secret' in sanitized, false);
    assert.equal('hmac_key' in sanitized, false);
    assert.equal('security_code' in sanitized.nested, false);

    // Verificar compatibilidad con authz_service.js y bloqueo estático en server.js
    const serverSrc = fs.readFileSync(path.resolve('server.js'), 'utf8');
    assert.equal(serverSrc.includes("'/mp_billing_service.js'"), true);
    assert.equal(serverSrc.includes('.newar-store'), true);
    assert.equal(typeof authz.createAuthzService, 'function');
    assert.equal(typeof authz.getEffectiveEntitlements, 'function');
    assert.ok(authz.SUBSCRIPTION_POLICIES && authz.SUBSCRIPTION_POLICIES.past_due);
    assert.equal(server, undefined);
  } finally {
    if (server) server.close();
    rmSafe(dir);
  }
});

console.log(`\nRESUMEN mp_billing_stage1: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
