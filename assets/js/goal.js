/* assets/js/goal.js — target jumlah game tamat per tahun, disimpan di pengaturan pengguna */
import { Storage } from './storage.js';
import { today } from './playlog.js';
import { finishedIn } from './stats.js';

export const MAX_GOAL = 999;

export const thisYear = () => Number(today().slice(0, 4));

/** Bentuknya { "2026": 12 }; tahun tanpa target tidak ada di dalamnya */
export const getGoals = (userId) => Storage.getSettings(userId).goals || {};

export function saveGoals(userId, goals) {
    Storage.saveSettings(userId, { goals });
}

const validGoal = (target) => Number.isInteger(target) && target >= 1 && target <= MAX_GOAL;

/** Angka target dari isian form, atau 0 bila tidak sah */
export function parseGoal(text) {
    const target = Number(text);
    return validGoal(target) ? target : 0;
}

/** Buang isi yang rusak, untuk data dari file cadangan */
export function cleanGoals(raw) {
    if (!raw || typeof raw !== 'object') return {};
    return Object.fromEntries(Object.entries(raw)
        .filter(([year, target]) => /^\d{4}$/.test(year) && validGoal(target)));
}

/** Sejauh mana target satu tahun tercapai. months = bulan tersisa, termasuk bulan ini. */
export function goalProgress(games, year, target) {
    const done = finishedIn(games, String(year)).list.length;
    return {
        done,
        left: Math.max(0, target - done),
        extra: Math.max(0, done - target),
        percent: Math.min(100, (done / target) * 100),
        months: 13 - Number(today().slice(5, 7))
    };
}
