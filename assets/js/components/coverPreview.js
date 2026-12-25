/* assets/js/components/coverPreview.js — saat cover disorot, putar screenshot dari RAWG */
import { Api } from '../api.js';
import { thumb } from '../ui.js';

const canHover = window.matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)');
const cache = new Map();

function loadShots(rawgId) {
    if (!cache.has(rawgId)) {
        cache.set(rawgId, Api.getScreenshots(rawgId).catch(() => {
            cache.delete(rawgId); // boleh dicoba lagi pada sorotan berikutnya
            return [];
        }));
    }
    return cache.get(rawgId);
}

export function attachCoverPreview(target, rawgId) {
    const img = target.querySelector('.art img');
    if (!img || !rawgId) return;

    let hovering = false;
    let delay = null;
    let timer = null;
    let original = '';

    target.addEventListener('pointerenter', () => {
        if (!canHover.matches) return;
        hovering = true;
        delay = setTimeout(async () => {
            const shots = await loadShots(rawgId);
            // Kursor bisa saja sudah pergi selagi data dimuat
            if (!hovering || shots.length === 0) return;
            original = img.src;
            let index = 0;
            const next = () => {
                img.src = thumb(shots[index], 420);
                index = (index + 1) % shots.length;
            };
            next();
            timer = setInterval(next, 1800);
        }, 450);
    });

    target.addEventListener('pointerleave', () => {
        hovering = false;
        clearTimeout(delay);
        clearInterval(timer);
        if (original) img.src = original;
        original = '';
    });
}
