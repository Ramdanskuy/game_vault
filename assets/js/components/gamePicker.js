/* assets/js/components/gamePicker.js — ambil satu game acak dari wishlist */
import { Modal } from './modal.js';
import { icon } from '../icons.js';
import { art, esc, listOf, yearOf } from '../ui.js';

/** Satu game acak; tidak mengulang game yang baru saja tampil selama masih ada pilihan lain */
export function pickRandom(games, previous) {
    const others = games.filter(game => game !== previous);
    const pool = others.length ? others : games;
    return pool[Math.floor(Math.random() * pool.length)];
}

export const GamePicker = {
    open(wishlist, onStart) {
        const genres = [...new Set(wishlist.flatMap(game => listOf(game.genres)))].sort((a, b) => a.localeCompare(b));
        const dialog = Modal.open({
            title: 'Main apa berikutnya?',
            body: `
                <div class="dialog-body">
                    <div class="field" ${genres.length > 1 ? '' : 'hidden'}>
                        <label for="pick-genre">Genre</label>
                        <select class="input" id="pick-genre">
                            <option value="">Semua genre di wishlist</option>
                            ${genres.map(genre => `<option value="${esc(genre)}">${esc(genre)}</option>`).join('')}
                        </select>
                    </div>
                    <div class="pick" aria-live="polite"></div>
                </div>
                <div class="dialog-foot">
                    <button type="button" class="btn" data-again>${icon('shuffle')}Acak lagi</button>
                    <button type="button" class="btn btn-primary" data-start>${icon('play')}Mulai main</button>
                </div>`
        });
        const genre = dialog.querySelector('#pick-genre');
        const again = dialog.querySelector('[data-again]');
        let game;

        const draw = () => {
            const candidates = wishlist.filter(item => !genre.value || listOf(item.genres).includes(genre.value));
            game = pickRandom(candidates, game);
            again.disabled = candidates.length < 2;
            const facts = [listOf(game.genres).join(', '), yearOf(game.releaseDate)].filter(Boolean).join(' · ');
            dialog.querySelector('.pick').innerHTML = `
                <div class="pick-art">${art('', game.coverImage, 640, { eager: true })}</div>
                <h3><a href="detail.html?id=${encodeURIComponent(game.id)}">${esc(game.title)}</a></h3>
                <p class="muted">${esc(facts)}</p>
                ${game.notes ? `<p class="pick-note">${esc(game.notes)}</p>` : ''}`;
        };

        genre.addEventListener('change', draw);
        again.addEventListener('click', draw);
        dialog.querySelector('[data-start]').addEventListener('click', () => {
            dialog.close();
            onStart(game);
        }, { once: true });
        draw();
        dialog.querySelector('[data-start]').focus();
    }
};
