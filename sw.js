/* sw.js — service worker: membuat halaman dan rak tetap terbuka tanpa internet.

   Selama ada internet, file aplikasi selalu diambil dari server, jadi versi baru langsung tampil.
   Salinan di FILES hanya dipakai saat koneksi putus atau terlalu lambat. File baru wajib
   ditambahkan ke FILES; vercel-build.sh menolak deploy bila ada yang terlewat. */

const VERSION = 'dev'; // diganti vercel-build.sh, supaya salinan diperbarui tiap deploy
const APP_CACHE = `gamevault-app-${VERSION}`;
const COVER_CACHE = 'gamevault-sampul'; // diisi assets/js/pwa.js
const SLOW_AFTER = 4000;
const SLOW_REST = 30000;
let slowUntil = 0;

const FONT_CSS = 'https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..800&display=swap';
const FILES = [
    './',
    'manifest.json',
    'assets/images/favicon.svg',
    'add-game.html',
    'detail.html',
    'index.html',
    'library.html',
    'login.html',
    'profile.html',
    'register.html',
    'shared.html',
    'stats.html',
    'assets/css/auth.css',
    'assets/css/dashboard.css',
    'assets/css/detail.css',
    'assets/css/forms.css',
    'assets/css/global.css',
    'assets/css/library.css',
    'assets/css/profile.css',
    'assets/css/reset.css',
    'assets/css/shared.css',
    'assets/css/shelf.css',
    'assets/css/stats.css',
    'assets/css/variables.css',
    'assets/js/account.js',
    'assets/js/api.js',
    'assets/js/app.js',
    'assets/js/auth.js',
    'assets/js/backup.js',
    'assets/js/cloud.js',
    'assets/js/components/coverPreview.js',
    'assets/js/components/gameActions.js',
    'assets/js/components/gameCard.js',
    'assets/js/components/gameForm.js',
    'assets/js/components/gamePicker.js',
    'assets/js/components/goalCard.js',
    'assets/js/components/modal.js',
    'assets/js/components/navbar.js',
    'assets/js/components/steamImport.js',
    'assets/js/components/toast.js',
    'assets/js/components/yearRecap.js',
    'assets/js/goal.js',
    'assets/js/icons.js',
    'assets/js/modules/addGame.js',
    'assets/js/modules/authPage.js',
    'assets/js/modules/dashboard.js',
    'assets/js/modules/detail.js',
    'assets/js/modules/library.js',
    'assets/js/modules/login.js',
    'assets/js/modules/profile.js',
    'assets/js/modules/register.js',
    'assets/js/modules/shared.js',
    'assets/js/modules/stats.js',
    'assets/js/playlog.js',
    'assets/js/recommend.js',
    'assets/js/releases.js',
    'assets/js/router.js',
    'assets/js/share.js',
    'assets/js/stats.js',
    'assets/js/status.js',
    'assets/js/steam.js',
    'assets/js/storage.js',
    'assets/js/sync.js',
    'assets/js/tags.js',
    'assets/js/theme-boot.js',
    'assets/js/theme.js',
    'assets/js/ui.js',
    'assets/js/validation.js',
    'assets/js/pwa.js'
];

self.addEventListener('install', (event) => {
    event.waitUntil(saveApp().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
    event.waitUntil((async () => {
        const old = (await caches.keys()).filter(name => name.startsWith('gamevault-app-') && name !== APP_CACHE);
        await Promise.all(old.map(name => caches.delete(name)));
        await self.clients.claim();
    })());
});

self.addEventListener('fetch', (event) => {
    const { request } = event;
    if (request.method !== 'GET') return;
    const { origin, hostname } = new URL(request.url);
    if (origin === self.location.origin) event.respondWith(appFile(request));
    else if (hostname === 'media.rawg.io') event.respondWith(cover(request));
    else if (request.url === FONT_CSS || hostname === 'fonts.gstatic.com') event.respondWith(font(request));
});

async function saveApp() {
    const cache = await caches.open(APP_CACHE);
    await cache.addAll(FILES.map(file => new Request(file, { cache: 'reload' })));
    await cache.add('assets/js/config.js').catch(() => {}); // boleh tidak ada, jadi tidak masuk FILES
    try {
        const css = await (await fetch(FONT_CSS)).text();
        await cache.addAll([FONT_CSS, ...css.match(/https:[^)]+/g)]);
    } catch (error) {
        console.error(error); // tanpa font ini aplikasi memakai font bawaan perangkat
    }
}

/**
 * Server dulu; salinan dipakai bila gagal atau belum dijawab dalam 4 detik. Setelah itu salinan
 * langsung dipakai selama 30 detik, supaya tiap file berikutnya tidak ikut menunggu 4 detik.
 */
async function appFile(request) {
    const cache = await caches.open(APP_CACHE);
    const saved = await cache.match(request, { ignoreSearch: true }); // detail.html?id=... memakai detail.html
    if (!saved) return fetch(request);
    if (Date.now() < slowUntil) return saved;

    let timer;
    const slow = new Promise(resolve => {
        timer = setTimeout(() => {
            slowUntil = Date.now() + SLOW_REST;
            resolve(saved);
        }, SLOW_AFTER);
    });
    try {
        return await Promise.race([fetch(request), slow]);
    } catch (error) {
        return saved;
    } finally {
        clearTimeout(timer);
    }
}

/** Tanpa internet, semua ukuran gambar diganti salinan lebar 420 yang tersimpan */
async function cover(request) {
    const cache = await caches.open(COVER_CACHE);
    const saved = await cache.match(request, { ignoreVary: true });
    if (saved) return saved;
    try {
        return await fetch(request);
    } catch (error) {
        const small = request.url.replace(/\/media\/(?:resize\/\d+\/-\/)?(games|screenshots)\//, '/media/resize/420/-/$1/');
        return (await cache.match(small, { ignoreVary: true })) || Response.error();
    }
}

async function font(request) {
    const cache = await caches.open(APP_CACHE);
    return (await cache.match(request, { ignoreVary: true })) || fetch(request);
}
