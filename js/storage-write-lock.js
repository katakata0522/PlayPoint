'use strict';

const LOCK_PREFIX = 'playpoint-storage-write-v1:';
const DATABASE = 'playpoint-storage-write-lock-v1';
const STORE = 'locks';
const WAIT_MS = 10_000;
const now = platform => typeof platform.performance?.now === 'function' ? platform.performance.now() : Date.now();

function lockTimeout() {
    return new Error('Storage write coordination timed out');
}

function runSynchronous(callback) {
    const result = callback();
    if (result && typeof result.then === 'function') {
        throw new TypeError('Storage write callbacks must be synchronous');
    }
    return result;
}

// Never start a write after the caller has been told that acquiring the lock failed.
function nativeLock(locks, key, callback, platform, deadline) {
    return new Promise((resolve, reject) => {
        let expired = false;
        const controller = typeof platform.AbortController === 'function' ? new platform.AbortController() : null;
        const timer = platform.setTimeout(() => {
            expired = true;
            if (controller) controller.abort();
            reject(lockTimeout());
        }, Math.max(0, deadline - now(platform)));
        const options = controller ? { mode: 'exclusive', signal: controller.signal } : { mode: 'exclusive' };
        Promise.resolve().then(() => locks.request(LOCK_PREFIX + key, options, () => {
            if (expired || now(platform) >= deadline) throw lockTimeout();
            platform.clearTimeout(timer);
            return callback();
        })).then(resolve, reject).finally(() => platform.clearTimeout(timer));
    });
}

// Older browsers without Web Locks can use IndexedDB's cross-tab readwrite
// transaction serialization. This database contains no diary or reading data.
// The existing localStorage read/modify/write executes synchronously while the
// transaction's request is active, before a second transaction can run.
function indexedDbLock(indexedDB, key, callback, platform, deadline) {
    if (now(platform) >= deadline) return Promise.reject(lockTimeout());
    return new Promise((resolve, reject) => {
        let finished = false;
        let database;
        let transaction;
        const complete = (ok, value) => {
            if (finished) return;
            finished = true;
            platform.clearTimeout(timer);
            // Closing the connection does not interrupt an already-active transaction.
            if (database) database.close();
            if (ok) resolve(value); else reject(value);
        };
        const timer = platform.setTimeout(() => {
            complete(false, lockTimeout());
            if (transaction) { try { transaction.abort(); } catch {} }
        }, Math.max(0, deadline - now(platform)));
        let request;
        try { request = indexedDB.open(DATABASE, 1); }
        catch (error) { complete(false, error); return; }
        request.onupgradeneeded = () => {
            if (finished) { try { request.transaction.abort(); } catch {} return; }
            if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE);
        };
        request.onerror = () => complete(false, request.error || new Error('Storage lock database could not open'));
        request.onblocked = () => complete(false, new Error('Storage lock database is blocked'));
        request.onsuccess = () => {
            database = request.result;
            if (finished) { database.close(); return; }
            database.onversionchange = () => database.close();
            try {
                transaction = database.transaction(STORE, 'readwrite');
                transaction.onabort = () => complete(false, transaction.error || new Error('Storage lock transaction aborted'));
                transaction.onerror = () => complete(false, transaction.error || new Error('Storage lock transaction failed'));
                const gate = transaction.objectStore(STORE).get(key);
                gate.onerror = () => complete(false, gate.error || new Error('Storage lock request failed'));
                gate.onsuccess = () => {
                    if (finished) return;
                    if (now(platform) >= deadline) { complete(false, lockTimeout()); return; }
                    // LocalStorage is the source of truth. No IndexedDB data is
                    // modified, so a later abort cannot undo a successful write.
                    try { complete(true, runSynchronous(callback)); }
                    catch (error) { complete(false, error); }
                };
            } catch (error) { complete(false, error); }
        };
    });
}

export function withStorageWriteLock(key, callback, platform = globalThis) {
    if (typeof key !== 'string' || !key || typeof callback !== 'function') {
        return Promise.reject(new TypeError('A storage key and callback are required'));
    }
    // IndexedDB is the common gate whenever present, including in browsers that
    // also expose Web Locks. Native-capable and IndexedDB-only tabs therefore
    // serialize the same localStorage writes. Native errors must not bypass it.
    try {
        const deadline = now(platform) + WAIT_MS;
        const locks = platform.navigator?.locks;
        const indexedDB = platform.indexedDB;
        const nativeAvailable = typeof locks?.request === 'function';
        const dbAvailable = typeof indexedDB?.open === 'function';
        if (nativeAvailable) {
            const work = dbAvailable
                ? () => indexedDbLock(indexedDB, key, callback, platform, deadline)
                : () => runSynchronous(callback);
            return nativeLock(locks, key, work, platform, deadline);
        }
        if (dbAvailable) return indexedDbLock(indexedDB, key, callback, platform, deadline);
    } catch (error) { return Promise.reject(error); }
    return Promise.reject(new Error('No safe storage write coordination is available'));
}
