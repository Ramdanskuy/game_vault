/* assets/js/app.js — disiapkan di semua halaman: penjaga login, tema, navigasi, ikon, mode offline */
import { Router } from './router.js';
import { Theme } from './theme.js';
import { Auth } from './auth.js';
import { Navbar } from './components/navbar.js';
import { hydrateIcons } from './icons.js';
import { startPwa } from './pwa.js';

Router.checkAuth();

const currentUser = Auth.getCurrentUser();
Theme.init(currentUser ? currentUser.id : null);

if (currentUser) Navbar.render(currentUser);
hydrateIcons();
startPwa();
