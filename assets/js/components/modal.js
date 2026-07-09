/* assets/js/components/modal.js */
import { UI } from '../ui.js';

function closeIconSvg() {
    if (window.feather && window.feather.icons['x']) {
        return window.feather.icons['x'].toSvg({ width: 20, height: 20, 'stroke-width': 2 });
    }
    return `<svg style="width:20px;height:20px;" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>`;
}

function alertIconSvg(isDanger) {
    const name = isDanger ? 'alert-triangle' : 'help-circle';
    const color = isDanger ? 'var(--error)' : 'var(--primary)';
    if (window.feather && window.feather.icons[name]) {
        return window.feather.icons[name].toSvg({ width: 32, height: 32, stroke: color, 'stroke-width': 2, fill: 'none' });
    }
    return '';
}

export const Modal = {
    confirm({ title, message, confirmText = 'Konfirmasi', cancelText = 'Batal', isDanger = false, onConfirm }) {
        const overlay = document.createElement('div');
        overlay.className = 'modal-overlay';
        
        overlay.innerHTML = `
            <div class="modal-box">
                <div class="modal-header">
                    <span class="modal-title">${title}</span>
                    <button class="modal-close-btn" id="modal-close" aria-label="Close modal">
                        ${closeIconSvg()}
                    </button>
                </div>
                <div class="modal-body">
                    <div style="display:flex;align-items:flex-start;gap:16px;">
                        <div style="flex-shrink:0;margin-top:2px;">${alertIconSvg(isDanger)}</div>
                        <p style="color:var(--text-muted);line-height:1.6;">${message}</p>
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn btn-secondary" id="modal-cancel">${cancelText}</button>
                    <button class="btn ${isDanger ? 'btn-danger' : 'btn-primary'}" id="modal-confirm">${confirmText}</button>
                </div>
            </div>
        `;
        
        document.body.appendChild(overlay);
        setTimeout(() => overlay.classList.add('active'), 10);
        
        const closeModal = () => {
            overlay.classList.remove('active');
            setTimeout(() => overlay.remove(), 250);
        };
        
        overlay.querySelector('#modal-close').addEventListener('click', closeModal);
        overlay.querySelector('#modal-cancel').addEventListener('click', closeModal);
        overlay.querySelector('#modal-confirm').addEventListener('click', () => {
            onConfirm();
            closeModal();
        });
        
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) closeModal();
        });
    }
};
