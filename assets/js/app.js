/* assets/js/app.js — disiapkan di semua halaman: penjaga login, tema, navigasi, ikon, mode offline, sinkronisasi */
import { Router } from './router.js';
import { Theme } from './theme.js';
import { Auth } from './auth.js';
import { Navbar } from './components/navbar.js';
import { hydrateIcons } from './icons.js';
import { startPwa } from './pwa.js';
import { Modal } from './components/modal.js';
import { isOnlineUser, logoutOnline, startSync, syncStatus } from './account.js';

const ASKED_KEY = 'gamevault_masuk_lagi';

Router.checkAuth();

const currentUser = Auth.getCurrentUser();
Theme.init(currentUser ? currentUser.id : null);

if (currentUser) Navbar.render(currentUser);
else Navbar.renderGuest();
hydrateIcons();
startPwa();
if (currentUser && isOnlineUser(currentUser.id)) {
    document.addEventListener('syncchange', askLogin);
    startSync(currentUser.id);
}

/** Sesi berakhir setelah email atau kata sandi diganti. Ditanyakan sekali per tab, supaya "Nanti" dihormati. */
function askLogin() {
    if (syncStatus().code !== 'SESSION_ENDED' || sessionStorage.getItem(ASKED_KEY) || document.querySelector('dialog[open]')) return;
    sessionStorage.setItem(ASKED_KEY, '1');
    Modal.confirm({
        title: 'Masuk lagi',
        message: 'Sesi di perangkat ini berakhir karena email atau kata sandi akunmu diganti. Masuk lagi supaya rak tetap tersimpan online. Perubahan yang belum terkirim tidak hilang.',
        confirmText: 'Masuk lagi',
        cancelText: 'Nanti',
        onConfirm: async () => {
            await logoutOnline(currentUser.id);
            window.location.href = 'login.html';
        }
    });
}
