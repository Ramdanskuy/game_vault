/* assets/js/components/sidebar.js */
import { Auth } from '../auth.js';
import { Storage } from '../storage.js';
import { Modal } from './modal.js';
import { Toast } from './toast.js';
import { UI } from '../ui.js';

export const Sidebar = {
    render() {
        const sidebar = document.querySelector('aside.app-sidebar');
        if (!sidebar) return;

        const path = window.location.pathname;
        const isActive = (fileName) => path.endsWith(fileName) ? 'active' : '';
        const isDashboardActive = path.endsWith('/index.html') || path.endsWith('/') || path === '' ? 'active' : '';

        // Get avatar for sidebar user section
        const currentUser = Auth.getCurrentUser();
        let avatarHTML = '';
        if (currentUser) {
            const allUsers = Storage.getUsers();
            const fullUser = allUsers.find(u => u.id === currentUser.id);
            if (fullUser && fullUser.avatarDataUrl) {
                avatarHTML = `<img src="${fullUser.avatarDataUrl}" style="width:34px;height:34px;border-radius:50%;object-fit:cover;border:2px solid var(--primary);" alt="avatar">`;
            } else {
                avatarHTML = `<div style="width:34px;height:34px;border-radius:50%;background:linear-gradient(135deg,var(--primary),var(--secondary));display:flex;align-items:center;justify-content:center;font-weight:700;color:#fff;font-size:0.9rem;flex-shrink:0;">${(currentUser.username || 'U').charAt(0).toUpperCase()}</div>`;
            }
        }

        sidebar.innerHTML = `
            <!-- Logo -->
            <div style="padding-bottom: 20px; border-bottom: 1px solid var(--border-color); margin-bottom: 4px;">
                <div class="auth-logo" style="display:flex; align-items:center; gap:10px; font-size: 1.5rem; margin-bottom: 0; line-height: 1;">
                    <i data-feather="package" style="width:22px;height:22px;color:var(--primary);flex-shrink:0; display:flex; align-items:center; justify-content:center;"></i>
                    <span>GameVault</span>
                </div>
            </div>

            <!-- Navigation Links -->
            <nav style="display: flex; flex-direction: column; gap: 4px; flex: 1; margin-top: 8px;">
                <a href="index.html" class="nav-item ${isDashboardActive}">
                    <i data-feather="grid"></i>
                    <span>Dashboard</span>
                </a>
                <a href="library.html" class="nav-item ${isActive('library.html')}">
                    <i data-feather="layers"></i>
                    <span>My Library</span>
                </a>
                <a href="add-game.html" class="nav-item ${isActive('add-game.html')}">
                    <i data-feather="plus-circle"></i>
                    <span>Add Game</span>
                </a>
                <a href="profile.html" class="nav-item ${isActive('profile.html')}">
                    <i data-feather="user"></i>
                    <span>Profile</span>
                </a>
            </nav>

            <!-- Bottom: User Info + Logout -->
            <div style="border-top: 1px solid var(--border-color); padding-top: 16px; margin-top: auto;">
                ${currentUser ? `
                <a href="profile.html" style="display:flex;align-items:center;gap:10px;margin-bottom:12px;text-decoration:none;padding:8px 10px;border-radius:var(--radius-md);transition:background 0.2s;" class="sidebar-user-link">
                    ${avatarHTML}
                    <div style="overflow:hidden;">
                        <div style="font-weight:600;font-size:0.9rem;color:var(--text-main);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${currentUser.username}</div>
                        <div style="font-size:0.75rem;color:var(--text-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${currentUser.email}</div>
                    </div>
                </a>` : ''}
                <button id="sidebar-logout-btn" class="nav-item" style="border: none; background: transparent; width: 100%; text-align: left; cursor: pointer; color: var(--error);">
                    <i data-feather="log-out"></i>
                    <span>Logout</span>
                </button>
            </div>
        `;

        this.setupEventListeners();
        UI.refreshIcons();
    },

    setupEventListeners() {
        const logoutBtn = document.getElementById('sidebar-logout-btn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', () => {
                Modal.confirm({
                    title: 'Logout',
                    message: 'Are you sure you want to log out of GameVault?',
                    confirmText: 'Logout',
                    isDanger: true,
                    onConfirm: () => {
                        Auth.logout();
                        Toast.success('Logged out successfully.');
                        setTimeout(() => {
                            window.location.href = 'login.html';
                        }, 500);
                    }
                });
            });
        }

        // Inject nav hover styles once
        const navStylesId = 'gamevault-nav-styles';
        if (!document.getElementById(navStylesId)) {
            const style = document.createElement('style');
            style.id = navStylesId;
            style.textContent = `
                .nav-item {
                    display: flex;
                    align-items: center;
                    gap: 12px;
                    padding: 11px 14px;
                    border-radius: var(--radius-md);
                    font-size: 0.93rem;
                    font-weight: 500;
                    color: var(--text-muted);
                    background-color: transparent;
                    transition: all var(--transition-fast);
                    text-decoration: none;
                }
                .nav-item:hover {
                    color: var(--primary);
                    background-color: var(--bg-surface-hover);
                }
                .nav-item.active {
                    color: var(--primary);
                    background-color: var(--primary-light);
                }
                .nav-item.active:hover {
                    background-color: var(--primary-light);
                }
                .nav-item [data-feather] {
                    width: 18px;
                    height: 18px;
                    flex-shrink: 0;
                }
                .sidebar-user-link:hover {
                    background-color: var(--bg-surface-hover);
                }
            `;
            document.head.appendChild(style);
        }
    }
};
