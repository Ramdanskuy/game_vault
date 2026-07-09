/* assets/js/components/navbar.js */
import { Auth } from '../auth.js';
import { Theme } from '../theme.js';
import { Storage } from '../storage.js';
import { UI } from '../ui.js';

export const Navbar = {
    render(pageTitle = 'Dashboard') {
        const currentUser = Auth.getCurrentUser();
        const username = currentUser ? currentUser.username : 'Guest';
        
        // Get avatar if available
        let avatarHTML = '';
        if (currentUser) {
            const allUsers = Storage.getUsers();
            const fullUser = allUsers.find(u => u.id === currentUser.id);
            if (fullUser && fullUser.avatarDataUrl) {
                avatarHTML = `<img src="${fullUser.avatarDataUrl}" style="width:28px;height:28px;border-radius:50%;object-fit:cover;" alt="${username} avatar">`;
            } else {
                avatarHTML = `<div style="width:28px;height:28px;border-radius:50%;background:linear-gradient(135deg,var(--primary),var(--secondary));display:flex;align-items:center;justify-content:center;font-weight:700;color:#FFF;font-size:0.85rem;">${username.charAt(0).toUpperCase()}</div>`;
            }
        }
        
        const header = document.querySelector('header.app-header');
        if (!header) return;

        header.innerHTML = `
            <div class="flex-between gap-10">
                <!-- Hamburger menu for mobile -->
                <button class="btn btn-icon menu-toggle-btn" style="display: none;" aria-label="Open navigation menu">
                    <i data-feather="menu"></i>
                </button>
                <h2 style="font-size: 1.35rem; font-weight: 700;">${pageTitle}</h2>
            </div>
            
            <div class="flex-between gap-20">
                <!-- Theme Toggle Button -->
                <button class="btn btn-icon" id="theme-toggle-btn" aria-label="Beralih tema gelap/terang" title="Ubah Tema">
                    <i data-feather="sun" class="sun-icon" style="display:none;"></i>
                    <i data-feather="moon" class="moon-icon"></i>
                </button>

                <!-- User Profile badge -->
                <a href="profile.html" class="flex-between gap-10" style="padding: 6px 12px; border-radius: var(--radius-full); background-color: var(--bg-surface-hover); border: 1px solid var(--border-color); text-decoration: none;">
                    ${avatarHTML}
                    <span style="font-size: 0.9rem; font-weight: 500; display: inline-block;">${username}</span>
                </a>
            </div>
        `;

        this.setupEventListeners(currentUser ? currentUser.id : null);
        UI.refreshIcons();
        this.updateThemeIcons();
    },

    setupEventListeners(userId) {
        const toggleBtn = document.getElementById('theme-toggle-btn');
        if (toggleBtn) {
            toggleBtn.addEventListener('click', () => {
                Theme.toggleTheme(userId);
                this.updateThemeIcons();
            });
        }

        // Sidebar mobile drawer toggler
        const menuBtn = document.querySelector('.menu-toggle-btn');
        const sidebar = document.querySelector('aside.app-sidebar');
        if (menuBtn && sidebar) {
            let overlay = document.querySelector('.sidebar-overlay');
            if (!overlay) {
                overlay = document.createElement('div');
                overlay.className = 'sidebar-overlay';
                document.body.appendChild(overlay);
            }
            menuBtn.addEventListener('click', () => {
                sidebar.classList.add('active');
                overlay.classList.add('active');
            });
            overlay.addEventListener('click', () => {
                sidebar.classList.remove('active');
                overlay.classList.remove('active');
            });
        }
    },

    updateThemeIcons() {
        const theme = document.documentElement.getAttribute('data-theme') || 'dark';
        const sunIcon = document.querySelector('.sun-icon');
        const moonIcon = document.querySelector('.moon-icon');
        if (sunIcon && moonIcon) {
            if (theme === 'light') {
                sunIcon.style.display = 'none';
                moonIcon.style.display = 'block';
            } else {
                sunIcon.style.display = 'block';
                moonIcon.style.display = 'none';
            }
        }
    }
};
