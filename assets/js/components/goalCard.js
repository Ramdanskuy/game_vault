/* assets/js/components/goalCard.js — target tahunan di Beranda dan dialog untuk mengubahnya */
import { Modal } from './modal.js';
import { Toast } from './toast.js';
import { setFieldError } from '../ui.js';
import { summarize } from '../stats.js';
import { MAX_GOAL, getGoals, goalProgress, parseGoal, saveGoals, thisYear } from '../goal.js';
import { today } from '../playlog.js';

/** Bulan Desember sudah waktunya memasang target tahun depan */
const suggestedYear = () => (today().slice(5, 7) === '12' ? thisYear() + 1 : thisYear());

export const GoalCard = {
    render(section, userId, games) {
        const goals = getGoals(userId);
        const year = thisYear();
        const next = goals[year + 1];
        const target = goals[year];
        const heading = section.querySelector('h2');
        const body = section.querySelector('.goal');

        section.querySelector('button').textContent = target || next ? 'Ubah target' : 'Pasang target';

        if (!target) {
            const planned = next ? year + 1 : suggestedYear();
            heading.textContent = `Target ${planned}`;
            body.innerHTML = next
                ? `<p class="goal-count"><strong>${next}</strong> game tamat</p>
                   <p class="muted">Mulai dihitung 1 Januari ${planned}.</p>`
                : `<p>Mau menamatkan berapa game di ${planned}?</p>
                   <p class="muted">Pasang targetnya, lalu progresnya terisi sendiri dari tanggal tamat tiap game.</p>`;
            return;
        }

        const { done, left, extra, percent, months } = goalProgress(games, year, target);
        const { undated } = summarize(games);
        const status = left
            ? `${left} game lagi, ${months > 1 ? `masih ada ${months} bulan` : 'ini bulan terakhir'}.`
            : `Target tercapai${extra ? `, lebih ${extra} game` : ''}.`;
        heading.textContent = `Target ${year}`;
        body.innerHTML = `
            <p class="goal-count"><strong>${done}</strong> dari ${target} game tamat</p>
            <div class="goal-track" aria-hidden="true"><span style="width:${percent}%"></span></div>
            <p>${status}${next ? ` <span class="muted">Target ${year + 1}: ${next} game.</span>` : ''}</p>
            ${undated ? `<p class="muted">${undated} game tamat belum punya tanggal, jadi belum dihitung.
                <a class="text-link" href="library.html?status=Completed">Lengkapi di rak</a></p>` : ''}`;
    },

    edit(userId, onChange) {
        const goals = getGoals(userId);
        const year = thisYear();
        const selected = goals[year] ? year : goals[year + 1] ? year + 1 : suggestedYear();
        const dialog = Modal.open({
            title: 'Target tahunan',
            body: `<form novalidate>
                <div class="dialog-body goal-form">
                    <div class="field">
                        <label for="goal-year">Tahun</label>
                        <select class="input" id="goal-year">
                            ${[year, year + 1].map(value => `<option ${value === selected ? 'selected' : ''}>${value}</option>`).join('')}
                        </select>
                    </div>
                    <div class="field">
                        <label for="goal-target">Jumlah game tamat</label>
                        <input id="goal-target" type="number" min="1" max="${MAX_GOAL}" step="1" inputmode="numeric" placeholder="12" aria-describedby="goal-target-error">
                        <p class="field-error" id="goal-target-error"></p>
                    </div>
                </div>
                <div class="dialog-foot">
                    <button type="button" class="btn btn-quiet-danger" data-remove>Hapus target</button>
                    <button type="submit" class="btn btn-primary">Simpan</button>
                </div>
            </form>`
        });
        const yearInput = dialog.querySelector('#goal-year');
        const input = dialog.querySelector('#goal-target');
        const removeBtn = dialog.querySelector('[data-remove]');

        const fill = () => {
            input.value = goals[yearInput.value] || '';
            removeBtn.hidden = !goals[yearInput.value];
            setFieldError(input, '');
        };
        const finish = (changed, message) => {
            saveGoals(userId, changed);
            dialog.close();
            onChange();
            Toast.success(message);
        };

        yearInput.addEventListener('change', fill);
        dialog.querySelector('form').addEventListener('submit', (e) => {
            e.preventDefault();
            const target = parseGoal(input.value);
            if (!target) {
                setFieldError(input, `Isi angka bulat 1 sampai ${MAX_GOAL}.`);
                input.focus();
                return;
            }
            finish({ ...goals, [yearInput.value]: target }, `Target ${yearInput.value} disimpan: ${target} game.`);
        });
        removeBtn.addEventListener('click', () => {
            const { [yearInput.value]: _, ...rest } = goals;
            finish(rest, `Target ${yearInput.value} dihapus.`);
        });

        fill();
        input.focus();
    }
};
