/* assets/js/components/navbar.js — bar atas; di HP menunya pindah ke bawah layar */
import { Theme } from '../theme.js';
import { Storage } from '../storage.js';
import { icon } from '../icons.js';
import { esc } from '../ui.js';

const LINKS = [
    { href: 'index.html', label: 'Beranda', icon: 'home', match: ['index.html', ''] },
    { href: 'library.html', label: 'Rak', icon: 'shelf', match: ['library.html', 'detail.html'] },
    { href: 'add-game.html', label: 'Tambah', icon: 'plus', match: ['add-game.html'] },
    { href: 'stats.html', label: 'Statistik', icon: 'chart', match: ['stats.html'] },
    { href: 'profile.html', label: 'Profil', icon: 'user', match: ['profile.html'] }
];

export const BRAND = `
    <svg class="brand-mark" viewBox="0 0 28 28" aria-hidden="true">
        <rect class="brand-a" x="2" y="4" width="5" height="19"/>
        <rect class="brand-b" x="8.5" y="4" width="5" height="19"/>
        <path class="brand-a" d="M15.6 5.7l4.8-1.4 5 17.4-4.8 1.4z"/>
        <rect class="brand-a" x="1" y="24" width="26" height="2"/>
    </svg>
    <span>GameVault</span>`;

export function avatar(user) {
    return user.avatarDataUrl
        ? `<img class="avatar" src="${esc(user.avatarDataUrl)}" alt="">`
        : `<span class="avatar" aria-hidden="true">${esc(user.username.charAt(0).toUpperCase())}</span>`;
}

export const Navbar = {
    render(currentUser) {
        const header = document.querySelector('header.topbar');
        if (!header) return;

        const user = Storage.getUsers().find(item => item.id === currentUser.id) || currentUser;
        const page = window.location.pathname.split('/').pop();

        header.innerHTML = `
            <a class="skip-link" href="#main">Lewati ke konten</a>
            <a class="brand" href="index.html" aria-label="GameVault, ke beranda">${BRAND}</a>
            <nav class="nav" aria-label="Menu utama">
                ${LINKS.map(link => `
                    <a href="${link.href}" ${link.match.includes(page) ? 'aria-current="page"' : ''}>
                        ${icon(link.icon)}<span>${link.label}</span>
                    </a>`).join('')}
            </nav>
            <div class="topbar-end">
                <button type="button" class="icon-btn" id="theme-toggle-btn"></button>
                <a class="user-link" href="profile.html" aria-label="Profil ${esc(user.username)}">
                    ${avatar(user)}<span>${esc(user.username)}</span>
                </a>
            </div>
        `;

        setupThemeToggle(header, currentUser.id);
    },

    /** Pengunjung rak publik yang belum masuk */
    renderGuest() {
        const header = document.querySelector('header.topbar');
        if (!header) return;
        header.innerHTML = `
            <a class="skip-link" href="#main">Lewati ke konten</a>
            <a class="brand" href="login.html" aria-label="GameVault, ke halaman masuk">${BRAND}</a>
            <div class="topbar-end">
                <button type="button" class="icon-btn" id="theme-toggle-btn"></button>
                <a class="btn btn-primary" href="register.html">Buat rakmu</a>
            </div>
        `;
        setupThemeToggle(header, null);
    }
};

function setupThemeToggle(header, userId) {
    const toggle = header.querySelector('#theme-toggle-btn');
    const paintToggle = () => {
        const dark = Theme.current() === 'dark';
        toggle.innerHTML = icon(dark ? 'sun' : 'moon');
        toggle.setAttribute('aria-label', dark ? 'Ganti ke mode terang' : 'Ganti ke mode gelap');
        toggle.title = toggle.getAttribute('aria-label');
    };
    paintToggle();
    toggle.addEventListener('click', () => Theme.toggleTheme(userId));
    document.addEventListener('themechange', paintToggle);
}
