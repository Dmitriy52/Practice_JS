export function openStorage(name = "warehouse-receipts") {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name, 1);
    request.onupgradeneeded = () =>
      request.result.createObjectStore("receipts", {
        keyPath: "id",
        autoIncrement: true,
      });
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => db.close();
      function run(action, mode = "readwrite") {
        return new Promise((resolve, reject) => {
          const tx = db.transaction("receipts", mode);
          tx.onabort = () => reject(tx.error);
          try {
            const result = action(tx.objectStore("receipts"));
            tx.oncomplete = () => resolve(result?.result);
          } catch (error) {
            tx.abort();
            reject(error);
          }
        });
      }
      resolve({
        all: () => run((store) => store.getAll(), "readonly"),
        add: (rows) => run((store) => rows.forEach((row) => store.add(row))),
        update: (row) => run((store) => store.put(row)),
        remove: (id) => run((store) => store.delete(id)),
        clear: () => run((store) => store.clear()),
        close: () => db.close(),
      });
    };
  });
}
