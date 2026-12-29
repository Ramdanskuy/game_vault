/* assets/js/components/gameCard.js — game di rak: menghadap depan (case) atau punggungnya (spine) */
import { icon } from '../icons.js';
import { statusOf } from '../status.js';
import { releaseLabel } from '../releases.js';
import { art, esc } from '../ui.js';
import { attachCoverPreview } from './coverPreview.js';

const detailUrl = (game) => `detail.html?id=${encodeURIComponent(game.id)}`;

/** Cover yang diklik "ikut" ke halaman detail lewat view transition (bila browser mendukung) */
function carryCover(link) {
    link.addEventListener('click', () => {
        document.querySelectorAll('[style*="view-transition-name"]').forEach(el => { el.style.viewTransitionName = ''; });
        link.style.viewTransitionName = 'game-case';
    });
}

export function ratingText(rating) {
    return rating
        ? `<span class="score" aria-label="Rating ${rating} dari 5">${icon('star', 'is-filled')}${rating}<small>/5</small></span>`
        : `<span class="score is-empty" aria-label="Belum dinilai">${icon('star')}–<small>/5</small></span>`;
}

export const GameCard = {
    /** Kotak game di koleksi pengguna */
    render(game, { onFavorite, onEdit, onDelete }) {
        const status = statusOf(game.status);
        const item = document.createElement('li');
        item.className = 'case';
        item.innerHTML = `
            <a class="case-front" href="${detailUrl(game)}" aria-label="${esc(game.title)}, ${status.label}">
                <span class="case-band" data-status="${status.value}">${icon(status.icon)}${status.label}</span>
                ${art(game.title, game.coverImage)}
            </a>
            <div class="case-label">
                <h3 title="${esc(game.title)}">${esc(game.title)}</h3>
                <div class="case-row">
                    ${ratingText(game.rating)}
                    <div class="case-actions">
                        <button type="button" class="icon-btn" data-act="favorite" aria-pressed="${Boolean(game.favorite)}"
                            aria-label="Favorit: ${esc(game.title)}" title="Favorit">${icon('heart', game.favorite ? 'is-filled' : '')}</button>
                        <button type="button" class="icon-btn" data-act="edit" aria-label="Sunting ${esc(game.title)}" title="Sunting">${icon('edit')}</button>
                        <button type="button" class="icon-btn" data-act="delete" aria-label="Hapus ${esc(game.title)}" title="Hapus">${icon('trash')}</button>
                    </div>
                </div>
            </div>
        `;

        const actions = { favorite: onFavorite, edit: onEdit, delete: onDelete };
        item.querySelector('.case-actions').addEventListener('click', (e) => {
            const button = e.target.closest('button');
            if (button) actions[button.dataset.act](game);
        });

        const front = item.querySelector('.case-front');
        carryCover(front);
        attachCoverPreview(front, game.rawgId);
        return item;
    },

    /** Punggung kotak: satu baris rak bisa memuat banyak game */
    spine(game) {
        const item = document.createElement('li');
        item.className = 'spine';
        item.innerHTML = `
            <a href="${detailUrl(game)}" aria-label="${esc(game.title)}, ${statusOf(game.status).label}" title="${esc(game.title)}">
                ${art('', game.coverImage)}
                <span class="spine-title" aria-hidden="true">${esc(game.title)}</span>
            </a>
        `;
        carryCover(item.querySelector('a'));
        return item;
    },

    /** Game di rak publik orang lain: hanya untuk dilihat */
    shared(game) {
        const status = statusOf(game.status);
        const item = document.createElement('li');
        item.className = 'case';
        item.innerHTML = `
            <div class="case-front">
                <span class="case-band" data-status="${status.value}">${icon(status.icon)}${status.label}</span>
                ${art(game.title, game.coverImage)}
            </div>
            <div class="case-label">
                <h3 title="${esc(game.title)}">${esc(game.title)}</h3>
                <div class="case-row">${ratingText(game.rating)}</div>
            </div>
        `;
        return item;
    },

    /** Hasil RAWG yang bisa ditambahkan ke rak */
    result(game, { owned, onAdd, reason = '' }) {
        const genres = (game.genres || []).map(genre => genre.name).join(', ');
        const item = document.createElement('li');
        item.className = 'case';
        item.innerHTML = `
            <div class="case-front">
                <span class="case-band">${releaseLabel(game)}</span>
                ${art(game.name, game.background_image)}
            </div>
            <div class="case-label">
                <h3 title="${esc(game.name)}">${esc(game.name)}</h3>
                <p class="case-genres">${esc(genres) || 'Genre belum ada'}</p>
                ${reason && `<p class="pick-reason">${esc(reason)}</p>`}
                <div class="case-row">
                    ${game.rating ? `<span class="score" aria-label="Rating RAWG ${game.rating.toFixed(1)}">${icon('star', 'is-filled')}${game.rating.toFixed(1)}</span>` : `<span class="score is-empty" aria-label="Belum ada rating RAWG">${icon('star')}–</span>`}
                    <button type="button" class="btn btn-small"></button>
                </div>
            </div>
        `;

        const button = item.querySelector('button');
        const setOwned = (isOwned) => {
            button.disabled = isOwned;
            button.innerHTML = isOwned ? `${icon('check')}Di rak` : `${icon('plus')}Tambah`;
            button.setAttribute('aria-label', isOwned ? `${game.name} sudah ada di rak` : `Tambah ${game.name} ke rak`);
        };
        setOwned(owned);
        button.addEventListener('click', () => onAdd(game, () => setOwned(true)));

        attachCoverPreview(item.querySelector('.case-front'), game.id);
        return item;
    }
};
