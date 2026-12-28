// قاعدة بيانات بقالة البوتريس — IndexedDB محلي بالكامل
const DB_NAME = 'daftar_albotris_db';
const DB_VERSION = 2;

let dbInstance = null;

function openDB() {
  return new Promise((resolve, reject) => {
    if (dbInstance) {
      resolve(dbInstance);
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;

      if (!db.objectStoreNames.contains('customers')) {
        const store = db.createObjectStore('customers', { keyPath: 'id', autoIncrement: true });
        store.createIndex('name', 'name', { unique: false });
        store.createIndex('phone', 'phone', { unique: false });
        store.createIndex('created_at', 'created_at', { unique: false });
      }

      if (!db.objectStoreNames.contains('invoices')) {
        const store = db.createObjectStore('invoices', { keyPath: 'id', autoIncrement: true });
        store.createIndex('customer_id', 'customer_id', { unique: false });
        store.createIndex('invoice_date', 'invoice_date', { unique: false });
        store.createIndex('created_at', 'created_at', { unique: false });
        store.createIndex('status', 'status', { unique: false });
      }

      if (!db.objectStoreNames.contains('invoice_items')) {
        const store = db.createObjectStore('invoice_items', { keyPath: 'id', autoIncrement: true });
        store.createIndex('invoice_id', 'invoice_id', { unique: false });
        store.createIndex('item_name', 'item_name', { unique: false });
      }

      if (!db.objectStoreNames.contains('payments')) {
        const store = db.createObjectStore('payments', { keyPath: 'id', autoIncrement: true });
        store.createIndex('customer_id', 'customer_id', { unique: false });
        store.createIndex('payment_date', 'payment_date', { unique: false });
        store.createIndex('created_at', 'created_at', { unique: false });
      }

      if (!db.objectStoreNames.contains('daily_reports')) {
        const store = db.createObjectStore('daily_reports', { keyPath: 'id', autoIncrement: true });
        store.createIndex('report_date', 'report_date', { unique: false });
        store.createIndex('report_month', 'report_month', { unique: false });
      }

      if (!db.objectStoreNames.contains('audit_logs')) {
        const store = db.createObjectStore('audit_logs', { keyPath: 'id', autoIncrement: true });
        store.createIndex('entity_type', 'entity_type', { unique: false });
        store.createIndex('entity_id', 'entity_id', { unique: false });
        store.createIndex('created_at', 'created_at', { unique: false });
      }

      if (!db.objectStoreNames.contains('app_settings')) {
        db.createObjectStore('app_settings', { keyPath: 'key' });
      }

      if (!db.objectStoreNames.contains('products')) {
        const store = db.createObjectStore('products', { keyPath: 'id', autoIncrement: true });
        store.createIndex('barcode', 'barcode', { unique: false });
        store.createIndex('name', 'name', { unique: false });
        store.createIndex('created_at', 'created_at', { unique: false });
      }
    };

    request.onsuccess = (event) => {
      dbInstance = event.target.result;
      resolve(dbInstance);
    };

    request.onerror = (event) => {
      reject(event.target.error);
    };
  });
}

// ═══════════════════════════════════════════════════════════════
// تعديل: انتظار transaction.oncomplete بدل request.onsuccess
// ═══════════════════════════════════════════════════════════════

function dbAdd(storeName, data) {
  return openDB().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const req = store.add(data);
    let result;
    let failed = false;
    req.onsuccess = () => { result = req.result; };
    req.onerror = () => { failed = true; reject(req.error); };
    tx.oncomplete = () => { if (!failed) resolve(result); };
    tx.onerror = () => { if (!failed) reject(tx.error); };
    tx.onabort = () => { if (!failed) reject(tx.error || new Error('Transaction aborted')); };
  }));
}

function dbPut(storeName, data) {
  return openDB().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const req = store.put(data);
    let result;
    let failed = false;
    req.onsuccess = () => { result = req.result; };
    req.onerror = () => { failed = true; reject(req.error); };
    tx.oncomplete = () => { if (!failed) resolve(result); };
    tx.onerror = () => { if (!failed) reject(tx.error); };
    tx.onabort = () => { if (!failed) reject(tx.error || new Error('Transaction aborted')); };
  }));
}

function dbDelete(storeName, key) {
  return openDB().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const req = store.delete(key);
    let failed = false;
    req.onsuccess = () => {};
    req.onerror = () => { failed = true; reject(req.error); };
    tx.oncomplete = () => { if (!failed) resolve(true); };
    tx.onerror = () => { if (!failed) reject(tx.error); };
    tx.onabort = () => { if (!failed) reject(tx.error || new Error('Transaction aborted')); };
  }));
}

function dbGet(storeName, key) {
  return openDB().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.get(key);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  }));
}

function dbGetAll(storeName) {
  return openDB().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  }));
}

function dbGetAllByIndex(storeName, indexName, value) {
  return openDB().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const index = store.index(indexName);
    const req = index.getAll(value);
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  }));
}

function logAudit(entityType, entityId, action, oldData, newData) {
  return dbAdd('audit_logs', {
    entity_type: entityType,
    entity_id: entityId,
    action: action,
    old_data: oldData || null,
    new_data: newData || null,
    created_at: new Date().toISOString()
  });
}

function getSetting(key, defaultValue) {
  return dbGet('app_settings', key).then((row) => {
    if (row && typeof row.value !== 'undefined') return row.value;
    return defaultValue;
  });
}

function setSetting(key, value) {
  return dbPut('app_settings', { key: key, value: value });
}
