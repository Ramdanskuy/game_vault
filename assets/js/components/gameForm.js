/* assets/js/components/gameForm.js — isian status, rating, favorit, koleksi, dan catatan.
   Dipakai saat menambah game, menyunting dari rak, dan di halaman detail. */
import { STATUSES } from '../status.js';
import { Storage } from '../storage.js';
import { MAX_TAG_LENGTH, allTags, hasTag, joinTags } from '../tags.js';
import { Modal } from './modal.js';
import { icon } from '../icons.js';
import { esc } from '../ui.js';
import { playFields, readPlayFields, showPlayErrors, suggestDates } from '../playlog.js';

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

/** Koleksi yang sudah ada tinggal dicentang; yang baru diketik */
export function tagField(game) {
    const known = allTags(Storage.getUserCollection(Storage.getCurrentUser().id));
    return `
        <fieldset class="field">
            <legend>Koleksi</legend>
            ${known.length ? `<div class="segmented tag-list">
                ${known.map(tag => `
                    <label>
                        <input type="checkbox" name="tag" value="${esc(tag)}" ${hasTag(game, tag) ? 'checked' : ''}>
                        <span>${esc(tag)}</span>
                    </label>`).join('')}
            </div>` : ''}
            <input type="text" name="newTag" maxlength="${MAX_TAG_LENGTH}" autocomplete="off" aria-label="Koleksi baru" placeholder="Koleksi baru, misalnya Main bareng">
        </fieldset>`;
}

export function readTags(form) {
    const data = new FormData(form);
    const known = [...form.querySelectorAll('[name="tag"]')].map(input => input.value);
    return joinTags([...data.getAll('tag'), data.get('newTag')], known);
}

export function readGameForm(form) {
    const data = new FormData(form);
    return {
        status: data.get('status'),
        rating: parseInt(data.get('rating'), 10) || 0,
        favorite: data.get('favorite') === 'on',
        tags: readTags(form),
        notes: (data.get('notes') || '').trim()
    };
}

export const GameForm = {
    open({ title, game, submitText, onSave }) {
        const dialog = Modal.open({
            title,
            body: `
                <form novalidate>
                    <div class="dialog-body">
                        <p class="dialog-game">${esc(game.title)}</p>
                        ${statusField(game.status)}
                        ${playFields(game)}
                        ${ratingField(game.rating)}
                        <label class="check">
                            <input type="checkbox" name="favorite" ${game.favorite ? 'checked' : ''}>
                            <span>Tandai sebagai favorit</span>
                        </label>
                        ${tagField(game)}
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
        const form = dialog.querySelector('form');
        // Game baru mungkin sudah lama dimainkan, jadi tanggalnya tidak ditebak
        if (game.id) form.addEventListener('change', (e) => { if (e.target.name === 'status') suggestDates(form, game); });
        form.addEventListener('submit', (e) => {
            e.preventDefault();
            const { values, errors } = readPlayFields(form);
            const invalid = showPlayErrors(form, errors);
            if (invalid) return invalid.focus();
            onSave({ ...readGameForm(form), ...values });
            dialog.close();
        });
    }
};
