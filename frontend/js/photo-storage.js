// Per-invoice work photo storage (IndexedDB with localStorage fallback).
// Photos are compressed before saving so many images fit comfortably.

(function (global) {
  const DB_NAME = "rskInvoicePhotos";
  const STORE = "photos";
  const LS_KEY = "rskInvoicePhotos";

  function readLocal() {
    try {
      const parsed = JSON.parse(localStorage.getItem(LS_KEY) || "{}");
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (e) {
      return {};
    }
  }

  function writeLocal(map) {
    localStorage.setItem(LS_KEY, JSON.stringify(map));
  }

  function openDb() {
    return new Promise((resolve) => {
      if (!global.indexedDB) return resolve(null);
      try {
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch (e) {
        resolve(null);
      }
    });
  }

  function idbGet(db, key) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readonly");
      const req = tx.objectStore(STORE).get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }

  function idbPut(db, key, value) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  function idbDelete(db, key) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function withDb(fn) {
    const db = await openDb();
    if (!db) return null;
    try {
      return await fn(db);
    } catch (e) {
      console.error("Photo storage error:", e);
      return null;
    } finally {
      db.close();
    }
  }

  async function getPhotos(invoiceId) {
    const local = readLocal()[invoiceId];
    const result = await withDb(async (db) => {
      const stored = await idbGet(db, invoiceId);
      if (Array.isArray(stored)) {
        // Clean up any legacy localStorage copy once migrated.
        if (local) {
          const map = readLocal();
          delete map[invoiceId];
          writeLocal(map);
        }
        return stored;
      }
      if (Array.isArray(local)) {
        await idbPut(db, invoiceId, local);
        const map = readLocal();
        delete map[invoiceId];
        writeLocal(map);
        return local;
      }
      return [];
    });
    return Array.isArray(result) ? result : (Array.isArray(local) ? local : []);
  }

  async function savePhotos(invoiceId, list) {
    const saved = await withDb((db) => idbPut(db, invoiceId, list));
    if (saved !== null) {
      // Remove any legacy localStorage data for this invoice.
      const map = readLocal();
      if (map[invoiceId]) {
        delete map[invoiceId];
        writeLocal(map);
      }
      return;
    }
    const map = readLocal();
    map[invoiceId] = list;
    writeLocal(map);
  }

  async function addPhotos(invoiceId, dataUrls) {
    const list = await getPhotos(invoiceId);
    const now = new Date().toISOString();
    dataUrls.forEach((item) => {
      list.push({
        id: "p-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8),
        name: item.name || "photo",
        dataUrl: item.dataUrl,
        uploadedAt: now
      });
    });
    await savePhotos(invoiceId, list);
    return list;
  }

  async function deletePhoto(invoiceId, photoId) {
    const list = (await getPhotos(invoiceId)).filter((p) => p.id !== photoId);
    await savePhotos(invoiceId, list);
    return list;
  }

  async function clearPhotos(invoiceId) {
    const deleted = await withDb((db) => idbDelete(db, invoiceId));
    if (deleted === null) {
      const map = readLocal();
      delete map[invoiceId];
      writeLocal(map);
    }
  }

  async function clearAllPhotos() {
    const cleared = await withDb((db) => new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).clear();
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    }));
    localStorage.removeItem(LS_KEY);
    return cleared !== null;
  }

  function compressImage(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Unable to read file"));
      reader.onload = () => {
        const raw = String(reader.result || "");
        const img = new Image();
        img.onerror = () => resolve({ name: file.name, dataUrl: raw });
        img.onload = () => {
          try {
            const maxSide = 1400;
            const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
            const w = Math.max(1, Math.round(img.width * scale));
            const h = Math.max(1, Math.round(img.height * scale));
            const canvas = document.createElement("canvas");
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext("2d");
            ctx.fillStyle = "#fff";
            ctx.fillRect(0, 0, w, h);
            ctx.drawImage(img, 0, 0, w, h);
            resolve({ name: file.name, dataUrl: canvas.toDataURL("image/jpeg", 0.78) });
          } catch (e) {
            resolve({ name: file.name, dataUrl: raw });
          }
        };
        img.src = raw;
      };
      reader.readAsDataURL(file);
    });
  }

  global.RskPhotoStorage = {
    getPhotos,
    addPhotos,
    deletePhoto,
    clearPhotos,
    clearAllPhotos,
    compressImage
  };
})(window);
