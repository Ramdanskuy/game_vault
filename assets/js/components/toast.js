/* assets/js/components/toast.js */
import { icon } from '../icons.js';

const ICONS = { success: 'check', error: 'alert', warning: 'alert', info: 'info' };

let container = null;
function getContainer() {
    if (!container) {
        container = document.createElement('div');
        container.className = 'toasts';
        container.setAttribute('role', 'status');
        document.body.appendChild(container);
    }
    return container;
}

export const Toast = {
    show(message, type = 'info', duration = 3500) {
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.innerHTML = `${icon(ICONS[type] || 'info')}<p></p>
            <button type="button" class="icon-btn" aria-label="Tutup pesan">${icon('x')}</button>`;
        toast.querySelector('p').textContent = message;
        getContainer().appendChild(toast);

        const dismiss = () => toast.remove();
        const timer = setTimeout(dismiss, duration);
        toast.querySelector('button').addEventListener('click', () => {
            clearTimeout(timer);
            dismiss();
        });
    },

    success(message, duration) { this.show(message, 'success', duration); },
    error(message, duration) { this.show(message, 'error', duration); },
    warning(message, duration) { this.show(message, 'warning', duration); },
    info(message, duration) { this.show(message, 'info', duration); }
};
