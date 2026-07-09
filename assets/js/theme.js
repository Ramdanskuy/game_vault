/* assets/js/theme.js */
import { Storage } from './storage.js';

export const Theme = {
    init(userId) {
        let theme = 'dark'; // default
        if (userId) {
            const settings = Storage.getSettings(userId);
            theme = settings.theme || 'dark';
        } else {
            // Check global / generic theme setting
            const settings = JSON.parse(localStorage.getItem('gamevault_global_settings')) || { theme: 'dark' };
            theme = settings.theme || 'dark';
        }
        this.setTheme(theme, userId);
    },

    setTheme(theme, userId) {
        document.documentElement.setAttribute('data-theme', theme);
        if (userId) {
            Storage.saveSettings(userId, { theme });
        } else {
            localStorage.setItem('gamevault_global_settings', JSON.stringify({ theme }));
        }
    },

    toggleTheme(userId) {
        const currentTheme = document.documentElement.getAttribute('data-theme') || 'dark';
        const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
        this.setTheme(newTheme, userId);
        return newTheme;
    }
};
