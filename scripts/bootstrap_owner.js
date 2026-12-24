#!/usr/bin/env node
/* ===== NEWAR · Comando administrativo de un solo uso para bootstrap y recuperación de OWNER =====
   Uso inicial recomendado (sin dejar secretos en el historial del shell ni en argumentos de proceso):
     node scripts/bootstrap_owner.js --email tu-correo@ejemplo.com --name "Propietario NEWAR"
   El script solicitará de forma oculta NEWAR_OWNER_BOOTSTRAP_TOKEN y la contraseña inicial.
   (Para automatización o gestores de secretos, también acepta variables de entorno
    NEWAR_OWNER_BOOTSTRAP_TOKEN y NEWAR_OWNER_INIT_PASSWORD, y las limpia de process.env al leerlas.)

   Uso de recuperación offline (requiere acceso al servidor y un secreto NUEVO de recuperación):
     node scripts/bootstrap_owner.js --recover --email tu-correo@ejemplo.com
   La recuperación SIEMPRE rota la contraseña, revoca todas las sesiones OWNER y reinicia MFA,
   obligando a configurar un nuevo TOTP antes de habilitar funciones críticas.
   (El flag --reset-mfa se acepta por compatibilidad, pero ya es obligatorio en toda recuperación.)

   NUNCA acepta contraseñas ni tokens por argumentos CLI, ni los imprime en consola. */
'use strict';

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const readline = require('readline');
const { createPlatformService } = require('../platform_server.js');
const { createAuthService } = require('../auth_service.js');
const ownerSecurity = require('../owner_security.js');

const FORBIDDEN_SECRET_FLAGS = new Set([
  '--token', '--bootstrap-token', '--recovery-token',
  '--password', '--passcode', '--secret', '--new-password', '--init-password'
]);

const LOCK_TIMEOUT_MS = 10000;
const LOCK_STALE_MS = 60000;
const LOCK_POLL_MS = 40;

function parseArgs(argv) {
  const out = { recover: false, resetMfa: true, email: '', name: '', storeDir: '', forbiddenFlag: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const flagName = String(a || '').split('=')[0].toLowerCase();
    if (FORBIDDEN_SECRET_FLAGS.has(flagName)) {
      out.forbiddenFlag = flagName;
      return out;
    }
    if (a === '--recover') out.recover = true;
    else if (a === '--reset-mfa') out.resetMfa = true;
    else if (a === '--email' && argv[i + 1]) out.email = String(argv[++i]).trim().toLowerCase();
    else if (a === '--name' && argv[i + 1]) out.name = String(argv[++i]).trim();
    else if (a === '--store-dir' && argv[i + 1]) out.storeDir = String(argv[++i]).trim();
  }
  return out;
}

function sleepSync(ms) {
  const sab = new SharedArrayBuffer(4);
  const ia = new Int32Array(sab);
  Atomics.wait(ia, 0, 0, ms);
}

function isPidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err && err.code === 'EPERM';
  }
}

function withProcessFileLock(storeDir, fn) {
  const resolvedStore = path.resolve(storeDir);
  if (!fs.existsSync(resolvedStore)) {
    fs.mkdirSync(resolvedStore, { recursive: true, mode: 0o700 });
  }
  const lockPath = path.join(resolvedStore, '.owner_bootstrap.lock');
  const deadline = Date.now() + LOCK_TIMEOUT_MS;
  let fd = null;

  while (fd === null) {
    try {
      fd = fs.openSync(lockPath, 'wx', 0o600);
      fs.writeFileSync(fd, JSON.stringify({ pid: process.pid, at: Date.now() }), 'utf8');
    } catch (err) {
      if (!err || err.code !== 'EEXIST') throw err;
      // Comprobar si el lock quedó huérfano por un proceso terminado abruptamente
      try {
        const stat = fs.statSync(lockPath);
        if ((Date.now() - stat.mtimeMs) > LOCK_STALE_MS) {
          let holderPid = 0;
          try {
            const raw = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
            holderPid = Number(raw && raw.pid) || 0;
          } catch (_) {}
          if (!isPidAlive(holderPid)) {
            try { fs.unlinkSync(lockPath); } catch (_) {}
            continue;
          }
        }
      } catch (_) {
        continue;
      }
      if (Date.now() >= deadline) {
        const lockErr = new Error('Otra ejecución administrativa de OWNER está en curso. Esperá unos segundos y reintentá.');
        lockErr.code = 'LOCK_TIMEOUT';
        throw lockErr;
      }
      sleepSync(LOCK_POLL_MS);
    }
  }

  try {
    return fn();
  } finally {
    try { fs.closeSync(fd); } catch (_) {}
    try { fs.unlinkSync(lockPath); } catch (_) {}
  }
}

function readSecretFromEnv(varName) {
  const val = typeof process.env[varName] === 'string' ? process.env[varName].trim() : '';
  delete process.env[varName];
  return val;
}

function promptHidden(label) {
  return new Promise((resolve) => {
    if (!process.stdin.isTTY) {
      resolve('');
      return;
    }
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    process.stdout.write(label);
    const origWrite = rl._writeToOutput;
    rl._writeToOutput = function _writeToOutput(stringToWrite) {
      if (stringToWrite.includes('\n') || stringToWrite.includes('\r')) {
        origWrite.call(rl, stringToWrite);
      }
    };
    rl.question('', (answer) => {
      rl.close();
      resolve(String(answer || '').trim());
    });
  });
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.forbiddenFlag) {
    console.error('Error: por seguridad no se aceptan tokens ni contraseñas como argumentos de línea de comandos (' + args.forbiddenFlag + '). Usá el prompt oculto interactivo o variables de entorno desde un gestor de secretos.');
    process.exit(1);
  }

  const rootDir = path.resolve(__dirname, '..');
  const storeDir = args.storeDir
    ? path.resolve(args.storeDir)
    : path.resolve(process.env.NEWAR_PLATFORM_DIR || path.join(rootDir, '.newar-store'));
  const platform = createPlatformService({ rootDir, storeDir });
  const authHelper = createAuthService({
    loadState: platform.loadState,
    saveState: () => {},
    updateState: platform.updateState,
    appendAudit: () => {}
  });

  if (!args.email || !authHelper.normalizeEmail(args.email)) {
    console.error('Error: indicá un correo válido con --email <correo-confirmado>.');
    process.exit(1);
  }
  const email = authHelper.normalizeEmail(args.email);

  if (args.recover) {
    const recoveryToken = readSecretFromEnv('NEWAR_OWNER_RECOVERY_TOKEN')
      || await promptHidden('Nuevo token administrativo de recuperación (>= 24 caracteres): ');
    if (recoveryToken.length < 24) {
      console.error('Error: el token de recuperación debe tener al menos 24 caracteres.');
      process.exit(1);
    }
    const newPassword = readSecretFromEnv('NEWAR_OWNER_NEW_PASSWORD')
      || await promptHidden('Nueva contraseña OWNER (>= 10 caracteres): ');
    const strength = authHelper.validatePasswordStrength(newPassword, email);
    if (!strength.ok) {
      console.error('Error: ' + strength.error);
      process.exit(1);
    }

    const recoveryDigest = ownerSecurity.sha256Hex(recoveryToken);
    const hashed = authHelper.hashPassword(newPassword);

    const result = withProcessFileLock(storeDir, () => platform.updateState((st, ctx) => {
      if (!st.owner_credential || !st.owner_credential.hash) {
        ctx.skipSave();
        return { ok: false, error: 'No existe ninguna cuenta OWNER configurada todavía.' };
      }
      if (authHelper.normalizeEmail(st.owner_credential.email) !== email) {
        ctx.skipSave();
        return { ok: false, error: 'El correo indicado no coincide con el propietario registrado.' };
      }
      if (!st.owner_bootstrap || typeof st.owner_bootstrap !== 'object') {
        st.owner_bootstrap = ownerSecurity.defaultOwnerBootstrap();
      }
      if (!Array.isArray(st.owner_bootstrap.consumed_recovery_digests)) {
        st.owner_bootstrap.consumed_recovery_digests = [];
      }
      if (st.owner_bootstrap.token_digest && ownerSecurity.timingSafeHexEqual(st.owner_bootstrap.token_digest, recoveryDigest)) {
        ctx.skipSave();
        return { ok: false, error: 'No se permite reutilizar el token de bootstrap como token de recuperación. Generá un secreto nuevo.' };
      }
      if (st.owner_bootstrap.consumed_recovery_digests.some((d) => ownerSecurity.timingSafeHexEqual(d, recoveryDigest))) {
        ctx.skipSave();
        return { ok: false, error: 'Ese token de recuperación ya fue utilizado. Generá un secreto nuevo.' };
      }

      st.owner_bootstrap.consumed_recovery_digests.unshift(recoveryDigest);
      if (st.owner_bootstrap.consumed_recovery_digests.length > 50) {
        st.owner_bootstrap.consumed_recovery_digests = st.owner_bootstrap.consumed_recovery_digests.slice(0, 50);
      }

      st.owner_credential.salt = hashed.salt;
      st.owner_credential.hash = hashed.hash;
      st.owner_credential.kdf = hashed.kdf;
      st.owner_credential.pepperMode = hashed.pepperMode;
      st.owner_credential.password_updated_at = new Date().toISOString();

      let revoked = 0;
      if (Array.isArray(st.auth_sessions)) {
        const now = Date.now();
        for (const s of st.auth_sessions) {
          if (s && s.user_kind === 'owner' && !s.revoked_at) {
            s.revoked_at = now;
            revoked += 1;
          }
        }
      }

      // Obligatorio: toda recuperación reinicia MFA para exigir nueva configuración TOTP antes de habilitar funciones críticas
      st.owner_mfa = ownerSecurity.defaultOwnerMfa();

      ownerSecurity.appendSecurityAlert(st, {
        severity: 'critical',
        category: 'owner_cli_recovery',
        actor_id: 'cli_admin',
        message: `Recuperación administrativa completada para ${email}: contraseña rotada, MFA reiniciado (reconfiguración obligatoria) y ${revoked} sesiones revocadas.`
      });
      if (!Array.isArray(st.audit_log)) st.audit_log = [];
      st.audit_log.unshift({
        id: 'aud_' + crypto.randomBytes(6).toString('hex'),
        at: new Date().toISOString(),
        action: 'owner_recovered_cli',
        actor_id: 'cli_admin',
        actor_role: 'owner',
        org_id: null,
        status: 'ok',
        detail: `Recuperación offline de OWNER: contraseña rotada, MFA reiniciado obligatoriamente y ${revoked} sesiones revocadas.`
      });
      return { ok: true, revoked };
    }));

    if (!result.ok) {
      console.error('Error: ' + result.error);
      process.exit(1);
    }
    console.log('OK: recuperación completada. Sesiones revocadas: ' + result.revoked + '. MFA reiniciado obligatoriamente: configurá TOTP antes de usar funciones críticas.');
    return;
  }

  // Modo bootstrap inicial (una sola ejecución, atómico entre procesos e idempotente)
  const bootstrapToken = readSecretFromEnv('NEWAR_OWNER_BOOTSTRAP_TOKEN')
    || await promptHidden('Secreto temporal de bootstrap (>= 24 caracteres): ');
  if (bootstrapToken.length < 24) {
    console.error('Error: el secreto de bootstrap debe tener al menos 24 caracteres.');
    process.exit(1);
  }
  const initPassword = readSecretFromEnv('NEWAR_OWNER_INIT_PASSWORD')
    || await promptHidden('Contraseña inicial OWNER (>= 10 caracteres): ');
  const strength = authHelper.validatePasswordStrength(initPassword, email);
  if (!strength.ok) {
    console.error('Error: ' + strength.error);
    process.exit(1);
  }
  const nombre = (args.name || 'Propietario NEWAR').slice(0, 80);
  const hashed = authHelper.hashPassword(initPassword);
  const tokenDigest = ownerSecurity.sha256Hex(bootstrapToken);

  const outcome = withProcessFileLock(storeDir, () => platform.updateState((st, ctx) => {
    if ((st.owner_credential && st.owner_credential.hash) || ownerSecurity.isBootstrapConsumed(st)) {
      ctx.skipSave();
      return { alreadyConfigured: true };
    }
    const existing = authHelper.findAccountByEmail(st, email);
    if (existing) {
      ctx.skipSave();
      return { error: 'Ese correo ya está asignado a una cuenta existente.' };
    }
    st.owner_credential = {
      email,
      nombre,
      salt: hashed.salt,
      hash: hashed.hash,
      kdf: hashed.kdf,
      pepperMode: hashed.pepperMode,
      claimed_at: new Date().toISOString()
    };
    st.owner_mfa = ownerSecurity.defaultOwnerMfa();
    ownerSecurity.markBootstrapConsumed(st, tokenDigest, 'cli_bootstrap');
    ownerSecurity.appendSecurityAlert(st, {
      severity: 'high',
      category: 'owner_bootstrapped',
      actor_id: 'cli_admin',
      message: `Cuenta OWNER inicial creada mediante comando administrativo (${email}). Activá MFA TOTP en el primer ingreso.`
    });
    if (!Array.isArray(st.audit_log)) st.audit_log = [];
    st.audit_log.unshift({
      id: 'aud_' + crypto.randomBytes(6).toString('hex'),
      at: new Date().toISOString(),
      action: 'owner_claimed_cli',
      actor_id: 'cli_admin',
      actor_role: 'owner',
      org_id: null,
      status: 'ok',
      detail: 'Bootstrap inicial único de OWNER completado (' + email + ').'
    });
    return { ok: true };
  }));

  if (outcome.alreadyConfigured) {
    console.log('Idempotente: la cuenta OWNER ya existe o el bootstrap ya fue consumido. No se creó ningún OWNER adicional.');
    return;
  }
  if (outcome.error) {
    console.error('Error: ' + outcome.error);
    process.exit(1);
  }
  console.log('OK: cuenta OWNER inicial creada para ' + email + '. El secreto de bootstrap quedó invalidado. Iniciá sesión en #/owner para activar MFA y guardar tus códigos de recuperación.');
}

main().catch((err) => {
  console.error('Error inesperado:', err && err.message ? err.message : err);
  process.exit(1);
});
