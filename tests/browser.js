/* tests/browser.js — pengganti kecil untuk bagian browser yang dipakai modul saat dimuat di Node.
   Impor file ini paling atas di setiap tes. */
process.env.TZ = 'Asia/Jakarta';

const devices = { utama: new Map() };
let data = devices.utama;

/** Tiap perangkat punya LocalStorage sendiri */
export const useDevice = (name) => { data = devices[name] ??= new Map(); };

globalThis.localStorage = {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => { data.set(key, String(value)); },
    removeItem: (key) => { data.delete(key); },
    clear: () => data.clear()
};
// Semua perangkat tiruan ada di satu proses, jadi antrean antar-tab dimatikan supaya tidak saling menunggu
Object.defineProperty(navigator, 'locks', { value: undefined });
globalThis.document = { addEventListener() {}, dispatchEvent() {} };

/** Game tamat dengan isi seperlunya */
export const finished = (fields = {}) => ({ status: 'Completed', finishedAt: '2026-05-01', genres: 'RPG', ...fields });
