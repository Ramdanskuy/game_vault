/* assets/js/components/gameForm.js — isian status, rating, favorit, dan catatan.
   Dipakai saat menambah game, menyunting dari rak, dan di halaman detail. */
import { STATUSES } from '../status.js';
import { Modal } from './modal.js';
import { icon } from '../icons.js';
import { esc } from '../ui.js';

const RATING_LABELS = ['Belum dinilai', 'Buruk', 'Kurang', 'Lumayan', 'Bagus', 'Mahakarya'];

export function statusField(current) {
    return `
        <fieldset class="field">
            <legend>Status</legend>
            <div class="segmented">
                ${STATUSES.map(status => `
                    <label>
                        <input type="radio" name="status" value="${status.value}" ${status.value === current ? 'checked' : ''}>
                        <span>${icon(status.icon)}${status.label}</span>
                    </label>`).join('')}
            </div>
        </fieldset>`;
}

export function ratingField(current = 0) {
    return `
        <fieldset class="field">
            <legend>Rating</legend>
            <div class="rating-input">
                ${[0, 1, 2, 3, 4, 5].map(value => `
                    <label class="${value ? 'rating-star' : 'rating-none'}" title="${RATING_LABELS[value]}">
                        <input type="radio" name="rating" value="${value}" ${value === (current || 0) ? 'checked' : ''}
                            aria-label="${value ? `${value} dari 5, ${RATING_LABELS[value]}` : RATING_LABELS[0]}">
                        ${value ? icon('star') : '<span>Belum</span>'}
                    </label>`).join('')}
            </div>
        </fieldset>`;
}

export function readGameForm(form) {
    const data = new FormData(form);
    return {
        status: data.get('status'),
        rating: parseInt(data.get('rating'), 10) || 0,
        favorite: data.get('favorite') === 'on',
        notes: (data.get('notes') || '').trim()
    };
}

export const GameForm = {
    open({ title, game, submitText, onSave }) {
        const dialog = Modal.open({
            title,
            body: `
                <form>
                    <div class="dialog-body">
                        <p class="dialog-game">${esc(game.title)}</p>
                        ${statusField(game.status)}
                        ${ratingField(game.rating)}
                        <label class="check">
                            <input type="checkbox" name="favorite" ${game.favorite ? 'checked' : ''}>
                            <span>Tandai sebagai favorit</span>
                        </label>
                        <div class="field">
                            <label for="game-notes">Catatan</label>
                            <textarea id="game-notes" name="notes" rows="3" placeholder="Kesan, progres terakhir, atau hal yang mau diingat">${esc(game.notes)}</textarea>
                        </div>
                    </div>
                    <div class="dialog-foot">
                        <button type="button" class="btn" data-close>Batal</button>
                        <button type="submit" class="btn btn-primary">${esc(submitText)}</button>
                    </div>
                </form>
            `
        });
        dialog.querySelector('input[name="status"]:checked')?.focus();
        dialog.querySelector('form').addEventListener('submit', (e) => {
            e.preventDefault();
            onSave(readGameForm(e.target));
            dialog.close();
        });
    }
};
