/* assets/js/components/toast.js */

let container = null;
function getContainer() {
    if (!container) {
        container = document.createElement('div');
        container.className = 'toast-container';
        document.body.appendChild(container);
    }
    return container;
}

/** Returns an SVG string using the Feather icon sprite approach */
function featherIcon(name, color) {
    // Use feather.icons if available (CDN loaded)
    if (window.feather && window.feather.icons[name]) {
        const svgString = window.feather.icons[name].toSvg({
            width: 18, height: 18,
            stroke: color,
            'stroke-width': 2,
            fill: 'none',
            'stroke-linecap': 'round',
            'stroke-linejoin': 'round'
        });
        return svgString;
    }
    return '';
}

export const Toast = {
    show(message, type = 'info', duration = 3000) {
        const toastContainer = getContainer();
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        
        const iconMap = {
            success: { name: 'check-circle', color: 'var(--success)' },
            error:   { name: 'x-circle',     color: 'var(--error)' },
            warning: { name: 'alert-triangle',color: 'var(--warning)' },
            info:    { name: 'info',          color: 'var(--info)' }
        };
        const iconCfg = iconMap[type] || iconMap.info;
        const iconHTML = featherIcon(iconCfg.name, iconCfg.color);
        const closeHTML = featherIcon('x', 'currentColor');

        toast.innerHTML = `
            <div class="toast-icon" style="color:${iconCfg.color};">${iconHTML}</div>
            <div class="toast-content">${message}</div>
            <button class="toast-close" aria-label="Close">${closeHTML}</button>
        `;

        toastContainer.appendChild(toast);

        // Animate in
        setTimeout(() => toast.classList.add('show'), 50);

        // Auto dismiss
        const dismissTimeout = setTimeout(() => {
            dismissToast(toast);
        }, duration);

        // Manual dismiss
        toast.querySelector('.toast-close').addEventListener('click', () => {
            clearTimeout(dismissTimeout);
            dismissToast(toast);
        });
    },
    
    success(message, duration) { this.show(message, 'success', duration); },
    error(message, duration) { this.show(message, 'error', duration); },
    warning(message, duration) { this.show(message, 'warning', duration); },
    info(message, duration) { this.show(message, 'info', duration); }
};

function dismissToast(toast) {
    toast.classList.remove('show');
    toast.style.transform = 'translateY(-20px)';
    toast.style.opacity = '0';
    setTimeout(() => {
        toast.remove();
    }, 300);
}
