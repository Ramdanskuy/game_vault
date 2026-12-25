/* assets/js/modules/dashboard.js */
import { Auth } from '../auth.js';
import { Storage } from '../storage.js';
import { STATUSES } from '../status.js';
import { icon } from '../icons.js';
import { art, esc, formatDate, listOf } from '../ui.js';
import { GameCard, ratingText } from '../components/gameCard.js';
import { GamePicker } from '../components/gamePicker.js';
import { GoalCard } from '../components/goalCard.js';
import { createGameActions } from '../components/gameActions.js';
import { datesForStatus, formatHours } from '../playlog.js';
import { getGoals, goalProgress, thisYear } from '../goal.js';
import { Toast } from '../components/toast.js';

const currentUser = Auth.getCurrentUser();
if (currentUser) start();

function start() {
    const resumeEl = document.getElementById('resume');
    const baysEl = document.getElementById('bays');
    const recentEl = document.getElementById('recent-games');
    const pickBtn = document.getElementById('btn-pick');
    const goalEl = document.getElementById('goal-section');
    const actions = createGameActions(render);
    const wishlist = () => Storage.getUserCollection(currentUser.id).filter(game => game.status === 'Wishlist');

    render();

    resumeEl.addEventListener('click', (e) => {
        const button = e.target.closest('[data-set-status]');
        if (button) setStatus(button.dataset.id, button.dataset.setStatus);
    });
    pickBtn.addEventListener('click', () => GamePicker.open(wishlist(), game => setStatus(game.id, 'Playing')));
    document.getElementById('btn-goal').addEventListener('click', () => GoalCard.edit(currentUser.id, render));

    function setStatus(id, status) {
        const before = Storage.getUserCollection(currentUser.id).find(item => item.id === id);
        const game = Storage.updateGameInCollection(id, { status, ...datesForStatus(before, status) });
        Toast.success(game.status === 'Completed'
            ? `${game.title} tamat. ${reachesGoal(game) ? `Target ${thisYear()} tercapai!` : 'Selamat!'}`
            : `${game.title} mulai dimainkan.`);
        render();
        document.getElementById('resume-heading').scrollIntoView({ block: 'center' });
    }

    /** Benar hanya untuk game yang tepat menggenapi target tahun ini */
    function reachesGoal(game) {
        const year = thisYear();
        const target = getGoals(currentUser.id)[year];
        return Boolean(target) && game.finishedAt.startsWith(String(year))
            && goalProgress(Storage.getUserCollection(currentUser.id), year, target).done === target;
    }

    function render() {
        const games = Storage.getUserCollection(currentUser.id)
            .sort((a, b) => new Date(b.dateAdded || 0) - new Date(a.dateAdded || 0));

        document.getElementById('bays-section').hidden = games.length === 0;
        document.getElementById('recent-section').hidden = games.length === 0;
        goalEl.hidden = games.length === 0;

        pickBtn.hidden = wishlist().length === 0;
        renderResume(games);
        GoalCard.render(goalEl, currentUser.id, games);
        renderBays(games);
        recentEl.replaceChildren(...games.slice(0, 6).map(game => GameCard.render(game, actions)));
    }

    function renderResume(games) {
        // Yang paling baru dimulai tampil paling besar
        const [current, ...others] = games.filter(game => game.status === 'Playing')
            .sort((a, b) => (b.startedAt || '').localeCompare(a.startedAt || ''));
        document.getElementById('resume-heading').textContent =
            games.length ? 'Lanjutkan bermain' : `Selamat datang, ${currentUser.username}`;

        if (!current) {
            resumeEl.innerHTML = games.length === 0 ? emptyCollection() : pickNext(games.filter(game => game.status === 'Wishlist'));
            return;
        }

        const url = `detail.html?id=${encodeURIComponent(current.id)}`;
        resumeEl.innerHTML = `
            <article class="resume">
                <a class="resume-art" href="${url}" tabindex="-1" aria-hidden="true">${art(current.title, current.coverImage, 1280, { eager: true })}</a>
                <div class="resume-info">
                    <h2><a href="${url}">${esc(current.title)}</a></h2>
                    <p class="muted">${esc(listOf(current.genres).join(', '))}</p>
                    ${ratingText(current.rating)}
                    ${current.notes ? `<p class="resume-note">${esc(current.notes)}</p>` : ''}
                    <p class="muted resume-date">${playedText(current)}</p>
                    <div class="resume-actions">
                        <a class="btn btn-primary" href="${url}">Buka catatan</a>
                        <button type="button" class="btn" data-set-status="Completed" data-id="${esc(current.id)}">${icon('check')}Tandai tamat</button>
                    </div>
                </div>
            </article>
            ${others.length ? `
                <h3 class="also-heading">Juga sedang dimainkan</h3>
                <ul class="mini-list">${others.map(game => miniItem(game)).join('')}</ul>` : ''}
        `;
    }

    function playedText({ startedAt, dateAdded, hours }) {
        const since = startedAt ? `Dimainkan sejak ${formatDate(startedAt)}` : `Di rak sejak ${formatDate(dateAdded)}`;
        return hours ? `${since}, ${formatHours(hours)}` : since;
    }

    function miniItem(game, action = '') {
        return `<li class="mini">
            <a href="detail.html?id=${encodeURIComponent(game.id)}">${art('', game.coverImage, 420)}<span>${esc(game.title)}</span></a>
            ${action}
        </li>`;
    }

    function pickNext(wishlist) {
        if (wishlist.length === 0) {
            return `<div class="empty">
                <h2>Belum ada yang sedang dimainkan</h2>
                <p>Ubah status game di rak menjadi Dimainkan, atau tambahkan game baru.</p>
                <div class="empty-actions">
                    <a class="btn btn-primary" href="add-game.html">${icon('plus')}Tambah game</a>
                    <a class="btn" href="library.html">Buka rak</a>
                </div>
            </div>`;
        }
        return `
            <p class="pick-lead">Belum ada yang sedang dimainkan. Ambil satu dari wishlist?</p>
            <ul class="mini-list">
                ${wishlist.slice(0, 4).map(game => miniItem(game, `<button type="button" class="btn btn-small" data-set-status="Playing" data-id="${esc(game.id)}">${icon('play')}Mulai</button>`)).join('')}
            </ul>`;
    }

    function emptyCollection() {
        return `<div class="empty">
            <h2>Rak kamu masih kosong</h2>
            <p>Cari game yang sedang atau sudah kamu mainkan, lalu taruh di rak. Kamu bisa memberi status, rating, dan catatan.</p>
            <a class="btn btn-primary" href="add-game.html">${icon('plus')}Tambah game pertama</a>
        </div>`;
    }

    /** Satu bagian rak per status; labelnya sekaligus menjadi statistik */
    function renderBays(games) {
        baysEl.replaceChildren(...STATUSES.flatMap(status => {
            const group = games.filter(game => game.status === status.value);
            if (group.length === 0) return [];

            const bay = document.createElement('div');
            bay.className = 'bay';
            bay.innerHTML = `
                <div class="bay-shelf"><ul class="spines"></ul></div>
                <a class="bay-label" data-status="${status.value}" href="library.html?status=${status.value}">
                    ${status.label} <strong>${group.length}</strong>
                </a>`;
            bay.querySelector('ul').append(...group.map(game => GameCard.spine(game)));
            return [bay];
        }));
    }
}
