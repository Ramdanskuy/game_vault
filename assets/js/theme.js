/* assets/js/theme.js */
import { Storage } from './storage.js';

const GLOBAL_KEY = 'gamevault_global_settings';

export const Theme = {
    init(userId) {
        const global = JSON.parse(localStorage.getItem(GLOBAL_KEY)) || {};
        const theme = (userId && Storage.getSettings(userId).theme) || global.theme || 'dark';
        this.apply(theme);
    },

    /** Warna bilah status di HP mengikuti --panel di variables.css */
    apply(theme) {
        document.documentElement.setAttribute('data-theme', theme);
        document.querySelector('meta[name="theme-color"]').content = theme === 'light' ? '#f7f8f8' : '#272b2f';
    },

    current() {
        return document.documentElement.getAttribute('data-theme') || 'dark';
    },

    toggleTheme(userId) {
        const theme = this.current() === 'dark' ? 'light' : 'dark';
        this.apply(theme);
        // Disimpan juga secara global supaya halaman masuk mengikuti pilihan terakhir
        localStorage.setItem(GLOBAL_KEY, JSON.stringify({ theme }));
        if (userId) Storage.saveSettings(userId, { theme });
        document.dispatchEvent(new CustomEvent('themechange', { detail: theme }));
        return theme;
    }
};
