/* assets/js/pwa.js — pemasangan ke perangkat dan salinan sampul untuk dibuka tanpa internet */
import { Storage } from './storage.js';
import { thumb } from './ui.js';

const COVER_CACHE = 'gamevault-sampul'; // nama yang sama dipakai di sw.js

let installEvent = null;
let notifyInstallable = () => {};

export const isInstalled = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

/** Safari di iPhone dan iPad tidak punya tombol pasang; pengguna memakai menu Bagikan */
export const isAppleMobile = () => 'standalone' in navigator && navigator.maxTouchPoints > 1;

window.addEventListener('beforeinstallprompt', (event) => {
    installEvent = event;
    notifyInstallable();
});

/** callback dipanggil saat browser siap memasang aplikasi */
export function onInstallable(callback) {
    notifyInstallable = callback;
    if (installEvent) callback();
}

/** Tampilkan dialog pasang dari browser. Mengembalikan true bila pengguna setuju. */
export async function install() {
    const event = installEvent;
    installEvent = null; // satu event hanya bisa dipakai sekali
    await event.prompt();
    return (await event.userChoice).outcome === 'accepted';
}

export function startPwa() {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('sw.js').catch(console.error);
    // Minta browser tidak membuang LocalStorage saat penyimpanan perangkat menipis
    if (isInstalled()) navigator.storage?.persist?.().catch(console.error);
    window.addEventListener('load', () => saveCovers().catch(console.error));
}

/** Samakan salinan sampul dengan isi rak: yang belum ada disimpan, yang sudah keluar dari rak dibuang */
async function saveCovers() {
    if (!navigator.onLine) return;
    const missing = new Map(Storage.getCollections()
        .filter(game => game.coverImage?.startsWith('https://media.rawg.io/'))
        .map(game => [new URL(thumb(game.coverImage, 420)).href, game.coverImage]));
    const cache = await caches.open(COVER_CACHE);
    for (const saved of await cache.keys()) {
        if (!missing.delete(saved.url)) await cache.delete(saved, { ignoreVary: true });
    }
    for (const [small, full] of missing) {
        for (const url of [small, full]) { // sebagian gambar tidak punya versi kecil
            const response = await fetch(url).catch(() => null);
            if (!response?.ok) continue;
            await cache.put(small, response);
            break;
        }
    }
}
