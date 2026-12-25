/* assets/js/components/modal.js — memakai <dialog>, jadi Esc dan fokus diurus browser */
import { icon } from '../icons.js';
import { esc } from '../ui.js';

export const Modal = {
    /** Buka dialog berisi HTML. Mengembalikan elemen <dialog>; tutup dengan dialog.close() */
    open({ title, body }) {
        const dialog = document.createElement('dialog');
        dialog.className = 'dialog';
        dialog.setAttribute('aria-labelledby', 'dialog-title');
        dialog.innerHTML = `
            <div class="dialog-head">
                <h2 id="dialog-title">${esc(title)}</h2>
                <button type="button" class="icon-btn" data-close aria-label="Tutup">${icon('x')}</button>
            </div>
            ${body}
        `;
        document.body.appendChild(dialog);

        // Hanya tutup bila klik dimulai DAN berakhir di latar, supaya seleksi teks tidak menutup dialog
        let pressedBackdrop = false;
        dialog.addEventListener('pointerdown', (e) => { pressedBackdrop = e.target === dialog; });
        dialog.addEventListener('click', (e) => {
            if (e.target.closest('[data-close]') || (pressedBackdrop && e.target === dialog)) dialog.close();
        });
        dialog.addEventListener('close', () => dialog.remove());

        dialog.showModal();
        return dialog;
    },

    confirm({ title, message, confirmText = 'Lanjutkan', cancelText = 'Batal', isDanger = false, onConfirm }) {
        const dialog = this.open({
            title,
            body: `
                <p class="dialog-body">${esc(message)}</p>
                <div class="dialog-foot">
                    <button type="button" class="btn" data-close autofocus>${esc(cancelText)}</button>
                    <button type="button" class="btn ${isDanger ? 'btn-danger' : 'btn-primary'}" data-confirm>${esc(confirmText)}</button>
                </div>
            `
        });
        dialog.querySelector('[data-close].btn').focus();
        dialog.querySelector('[data-confirm]').addEventListener('click', () => {
            dialog.close();
            onConfirm();
        }, { once: true });
    }
};
