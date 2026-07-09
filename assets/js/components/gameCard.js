/* assets/js/components/gameCard.js */
import { UI } from '../ui.js';

function fi(name, attrs = {}) {
    // Render a feather icon as SVG string if feather is loaded
    if (window.feather && window.feather.icons[name]) {
        return window.feather.icons[name].toSvg({
            width: attrs.size || 16,
            height: attrs.size || 16,
            stroke: attrs.stroke || 'currentColor',
            fill: attrs.fill || 'none',
            'stroke-width': 2,
            'stroke-linecap': 'round',
            'stroke-linejoin': 'round',
            class: attrs.class || ''
        });
    }
    return '';
}

export const GameCard = {
    render(game, onFavoriteToggle, onDeleteClick) {
        const ratingStars = this.generateStars(game.rating);
        const favoriteClass = game.favorite ? 'active' : '';
        const statusClass = `badge badge-${game.status.toLowerCase()}`;

        const coverImage = game.coverImage || 'https://placehold.co/220x293?text=No+Cover';
        const escapedTitle = game.title.replace(/"/g, '&quot;');

        const card = document.createElement('div');
        card.className = 'game-card';
        card.setAttribute('data-id', game.id);
        
        const heartFill = game.favorite ? 'var(--error)' : 'none';
        const heartStroke = game.favorite ? 'var(--error)' : 'currentColor';

        card.innerHTML = `
            <div class="game-card-cover-wrapper">
                <img class="game-card-cover" src="${coverImage}" alt="${escapedTitle} Cover" loading="lazy">
                <button class="game-card-favorite-btn ${favoriteClass}" aria-label="Toggle Favorite" title="Toggle Favorite">
                    ${fi('heart', { size: 16, fill: heartFill, stroke: heartStroke })}
                </button>
                <div class="game-card-badge">
                    <span class="${statusClass}">${game.status}</span>
                </div>
            </div>
            <div class="game-card-content">
                <h4 class="game-card-title" title="${escapedTitle}">${game.title}</h4>
                <p class="game-card-genres" title="${game.genres}">${game.genres || 'No genre specified'}</p>
                <div class="game-card-footer">
                    <div class="game-card-rating">
                        ${ratingStars}
                    </div>
                    <div class="game-card-actions">
                        <a href="detail.html?id=${game.id}" class="btn btn-icon btn-secondary" title="View details" aria-label="View Details">
                            ${fi('eye', { size: 15 })}
                        </a>
                        <button class="btn btn-icon btn-secondary btn-edit-game" title="Quick edit" aria-label="Quick Edit">
                            ${fi('edit-2', { size: 15 })}
                        </button>
                        <button class="btn btn-icon btn-danger btn-delete-game" title="Delete game" aria-label="Delete Game">
                            ${fi('trash-2', { size: 15 })}
                        </button>
                    </div>
                </div>
            </div>
        `;

        // Event listeners
        card.querySelector('.game-card-favorite-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            onFavoriteToggle(game.id);
        });

        card.querySelector('.btn-delete-game').addEventListener('click', (e) => {
            e.stopPropagation();
            onDeleteClick(game.id, game.title);
        });

        // Hover screenshot preview logic using RAWG API
        const coverImgEl = card.querySelector('.game-card-cover');
        let hoverTimeout = null;
        let cachedScreenshots = null;
        let originalSrc = coverImage;
        let slideInterval = null;
        let currentSlideIdx = 0;

        card.addEventListener('mouseenter', () => {
            if (hoverTimeout) clearTimeout(hoverTimeout);
            
            hoverTimeout = setTimeout(async () => {
                try {
                    if (!cachedScreenshots) {
                        const API_KEY = 'a79a753cf2ce41ed8c52aa0195edf5b5';
                        const url = `https://api.rawg.io/api/games/${game.rawgId}/screenshots?key=${API_KEY}`;
                        const response = await fetch(url);
                        if (response.ok) {
                            const data = await response.json();
                            cachedScreenshots = (data.results || []).map(shot => shot.image);
                        }
                    }
                    
                    if (cachedScreenshots && cachedScreenshots.length > 0) {
                        currentSlideIdx = 0;
                        // Start cycling screenshots
                        const cycleScreenshots = () => {
                            if (!cachedScreenshots || cachedScreenshots.length === 0) return;
                            coverImgEl.src = cachedScreenshots[currentSlideIdx];
                            currentSlideIdx = (currentSlideIdx + 1) % cachedScreenshots.length;
                        };
                        cycleScreenshots();
                        slideInterval = setInterval(cycleScreenshots, 2000);
                    }
                } catch (err) {
                    console.error('Failed to fetch hover screenshots:', err);
                }
            }, 300); // 300ms delay to prevent excessive API calls
        });

        card.addEventListener('mouseleave', () => {
            if (hoverTimeout) clearTimeout(hoverTimeout);
            if (slideInterval) clearInterval(slideInterval);
            coverImgEl.src = originalSrc;
        });

        return card;
    },

    generateStars(rating) {
        if (!rating || rating === 0) return `<span class="text-muted" style="font-size:0.8rem;">Unrated</span>`;
        let stars = '';
        for (let i = 1; i <= 5; i++) {
            const fill = i <= rating ? 'var(--rating-star)' : 'none';
            const stroke = i <= rating ? 'var(--rating-star)' : 'var(--text-muted)';
            stars += fi('star', { size: 14, fill, stroke });
        }
        return `${stars} <span style="font-size:0.8rem;margin-left:2px;">${rating}/5</span>`;
    }
};
