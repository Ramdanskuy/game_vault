/* assets/js/modules/stats.js — halaman Statistik */
import { Auth } from '../auth.js';
import { Storage } from '../storage.js';
import { icon } from '../icons.js';
import { esc, formatDate } from '../ui.js';
import { YearRecap } from '../components/yearRecap.js';
import { formatHours } from '../playlog.js';
import { finishedIn, finishedYears, mostPlayed, ratingSpread, summarize, topGenres } from '../stats.js';
import { getGoals } from '../goal.js';

const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli',
    'Agustus', 'September', 'Oktober', 'November', 'Desember'];

const currentUser = Auth.getCurrentUser();
if (currentUser) start();

function start() {
    const byId = (id) => document.getElementById(id);
    const games = Storage.getUserCollection(currentUser.id);

    if (games.length === 0) {
        byId('stats-empty').innerHTML = `<div class="empty">
            <h2>Belum ada yang bisa dihitung</h2>
            <p>Taruh game di rak dulu. Statistik terisi dari status, rating, tanggal, dan jam main yang kamu catat.</p>
            <a class="btn btn-primary" href="add-game.html">${icon('plus')}Tambah game pertama</a>
        </div>`;
        byId('stats-empty').hidden = false;
        return;
    }

    const summary = summarize(games);
    const number = (value) => value.toLocaleString('id-ID', { maximumFractionDigits: 1 });
    byId('stat-tiles').innerHTML = [
        ['Game tamat', number(summary.finished), `dari ${summary.total} game di rak`],
        ['Total jam main', number(summary.hours), summary.timed ? `dari ${summary.timed} game yang dicatat` : 'belum ada yang dicatat'],
        ['Rata-rata rating', summary.rated ? number(summary.rating) : '–', summary.rated ? `dari ${summary.rated} game yang dinilai` : 'belum ada yang dinilai']
    ].map(([label, value, note]) => `<div><dt>${label}</dt><dd><strong>${value}</strong><span>${note}</span></dd></div>`).join('');

    const years = finishedYears(games);
    const yearSelect = byId('year');
    yearSelect.innerHTML = years.map(year => `<option>${year}</option>`).join('');
    byId('year-field').hidden = years.length === 0;
    yearSelect.addEventListener('change', renderFinished);
    renderFinished();

    byId('btn-recap').hidden = years.length === 0;
    byId('btn-recap').addEventListener('click', () => YearRecap.open({
        games,
        year: yearSelect.value,
        target: getGoals(currentUser.id)[yearSelect.value] || 0,
        username: currentUser.username
    }));

    byId('undated').hidden = summary.undated === 0;
    byId('undated').innerHTML = `${summary.undated} game tamat belum punya tanggal, jadi tidak masuk grafik.
        <a class="text-link" href="library.html?status=Completed">Lengkapi di rak</a>`;

    byId('genres').innerHTML = bars(topGenres(games).map(({ label, value }) => ({ label: esc(label), value, text: `${value} game` })),
        'Belum ada genre dari game yang sudah dimainkan.');
    byId('hours').innerHTML = bars(mostPlayed(games).map(game => ({ label: gameLink(game), value: game.hours, text: formatHours(game.hours) })),
        'Isi jam main di halaman detail game untuk melihat urutannya.');
    byId('ratings').innerHTML = bars(summary.rated === 0 ? [] : ratingSpread(games).map(({ rating, value }) => ({
        label: `<span class="stat-stars">${rating}${icon('star', 'is-filled')}<span class="visually-hidden">bintang</span></span>`, value, text: `${value} game`
    })), 'Belum ada game yang dinilai.');

    document.getElementById('stats').hidden = false;

    function renderFinished() {
        const year = yearSelect.value;
        if (!year) {
            byId('finished').innerHTML = '<p class="muted">Tandai game sebagai Tamat dan isi tanggalnya. Grafiknya muncul di sini.</p>';
            return;
        }
        const { list, months } = finishedIn(games, year);
        const target = getGoals(currentUser.id)[year];
        const top = Math.max(3, ...months); // satu game jangan sampai terlihat setinggi grafik
        byId('finished').innerHTML = `
            <ol class="month-chart" aria-label="Game tamat per bulan pada ${year}">
                ${months.map((count, index) => `<li>
                    <div class="month-plot">
                        ${count ? `<b aria-hidden="true">${count}</b><span class="month-bar" style="height:${(count / top) * 100}%"></span>` : ''}
                    </div>
                    <span class="month-name" aria-hidden="true">${MONTHS[index].slice(0, 3)}</span>
                    <span class="visually-hidden">${MONTHS[index]}: ${count} game</span>
                </li>`).join('')}
            </ol>
            <h3 class="finished-title">${list.length} game tamat pada ${year}${target ? `, targetnya ${target}` : ''}</h3>
            <ul class="finished-list">
                ${list.map(game => `<li>${gameLink(game)}<span class="muted">${formatDate(game.finishedAt)}${game.hours ? `, ${formatHours(game.hours)}` : ''}</span></li>`).join('')}
            </ul>`;
    }
}

function gameLink(game) {
    return `<a href="detail.html?id=${encodeURIComponent(game.id)}">${esc(game.title)}</a>`;
}

/** Batang mendatar. label harus sudah berupa HTML yang aman. */
function bars(rows, emptyText) {
    if (rows.length === 0) return `<p class="muted">${emptyText}</p>`;
    const top = Math.max(...rows.map(row => row.value));
    return `<ul class="bars">${rows.map(({ label, value, text }) => `<li>
        <span class="bar-label">${label}</span>
        <span class="bar-value">${text}</span>
        <span class="bar-track" aria-hidden="true"><span style="width:${(value / top) * 100}%"></span></span>
    </li>`).join('')}</ul>`;
}
