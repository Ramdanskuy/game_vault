/* tests/browser.js — pengganti kecil untuk bagian browser yang dipakai modul saat dimuat di Node.
   Impor file ini paling atas di setiap tes. */
process.env.TZ = 'Asia/Jakarta';

const data = new Map();
globalThis.localStorage = {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => { data.set(key, String(value)); },
    removeItem: (key) => { data.delete(key); },
    clear: () => data.clear()
};
globalThis.document = { addEventListener() {} };

/** Game tamat dengan isi seperlunya */
export const finished = (fields = {}) => ({ status: 'Completed', finishedAt: '2026-05-01', genres: 'RPG', ...fields });
