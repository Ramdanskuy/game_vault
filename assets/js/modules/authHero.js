/* assets/js/modules/authHero.js */
import { Api } from '../api.js';

export const AuthHero = {
    featuredGames: [],
    currentIndex: 0,
    rotateInterval: null,
    animationDuration: 700,

    async init() {
        const bgContainer = document.getElementById('auth-bg');
        if (!bgContainer) return;

        this.spawnParticles();
        this.showSkeleton();

        try {
            const data = await Api.getPopularGames(10, 1);
            this.featuredGames = (data.results || []).filter(g => g.background_image);

            if (this.featuredGames.length === 0) throw new Error('No games with images');

            this.hideSkeleton();
            this.renderGame(0);
            this.startRotation();
        } catch (error) {
            console.warn('AuthHero: RAWG load failed, using fallback.', error);
            this.hideSkeleton();
            this.useFallback();
        }
    },

    showSkeleton() {
        const skeleton = document.getElementById('auth-hero-skeleton');
        if (skeleton) { skeleton.style.display = 'flex'; skeleton.style.opacity = '1'; }

        const content = document.getElementById('auth-hero-dynamic-content');
        if (content) content.style.opacity = '0';

        const bg = document.getElementById('auth-bg');
        if (bg) bg.style.opacity = '0';
    },

    hideSkeleton() {
        const skeleton = document.getElementById('auth-hero-skeleton');
        if (skeleton) {
            skeleton.style.transition = `opacity ${this.animationDuration}ms ease`;
            skeleton.style.opacity = '0';
            setTimeout(() => { skeleton.style.display = 'none'; }, this.animationDuration);
        }

        const content = document.getElementById('auth-hero-dynamic-content');
        if (content) {
            content.style.transition = `opacity ${this.animationDuration}ms ease`;
            setTimeout(() => { content.style.opacity = '1'; }, this.animationDuration / 2);
        }

        const bg = document.getElementById('auth-bg');
        if (bg) {
            bg.style.transition = `opacity ${this.animationDuration}ms ease`;
            bg.style.opacity = '0.38';
        }
    },

    renderGame(index) {
        const game = this.featuredGames[index];
        if (!game) return;

        const bg = document.getElementById('auth-bg');
        if (bg && game.background_image) {
            bg.style.backgroundImage = `url('${game.background_image}')`;
            bg.style.backgroundSize = 'cover';
            bg.style.backgroundPosition = 'center';
        }

        const nameEl = document.getElementById('hero-game-name');
        const genresEl = document.getElementById('hero-game-genres');
        const releaseEl = document.getElementById('hero-game-release');
        const ratingEl = document.getElementById('hero-game-rating');

        if (nameEl) nameEl.textContent = game.name;
        if (genresEl) genresEl.textContent = game.genres?.map(g => g.name).join(' • ') || 'N/A';
        if (releaseEl) releaseEl.textContent = game.released ? game.released.split('-')[0] : 'N/A';
        if (ratingEl) ratingEl.innerHTML = this.generateStars(game.rating);
    },

    generateStars(rating) {
        if (!rating) return '☆☆☆☆☆';
        const full = Math.round(rating);
        return '★'.repeat(full) + '☆'.repeat(5 - full);
    },

    startRotation() {
        if (this.rotateInterval) clearInterval(this.rotateInterval);
        this.rotateInterval = setInterval(() => this.transitionToNext(), 8000);
    },

    transitionToNext() {
        const bg = document.getElementById('auth-bg');
        const content = document.getElementById('auth-hero-dynamic-content');

        // Fade out
        if (bg) bg.style.opacity = '0';
        if (content) content.style.opacity = '0';

        setTimeout(() => {
            this.currentIndex = (this.currentIndex + 1) % this.featuredGames.length;
            this.renderGame(this.currentIndex);

            // Fade in
            if (bg) bg.style.opacity = '0.38';
            if (content) content.style.opacity = '1';
        }, this.animationDuration);
    },

    useFallback() {
        const bg = document.getElementById('auth-bg');
        if (bg) {
            bg.style.backgroundImage = "url('assets/images/quote-bg.png')";
            bg.style.backgroundSize = 'cover';
            bg.style.backgroundPosition = 'center';
            bg.style.opacity = '0.38';
        }

        const content = document.getElementById('auth-hero-dynamic-content');
        if (content) content.style.opacity = '1';

        const nameEl = document.getElementById('hero-game-name');
        const genresEl = document.getElementById('hero-game-genres');
        const releaseEl = document.getElementById('hero-game-release');
        const ratingEl = document.getElementById('hero-game-rating');

        if (nameEl) nameEl.textContent = 'Your Game Adventure Awaits';
        if (genresEl) genresEl.textContent = 'Action • RPG • Adventure';
        if (releaseEl) releaseEl.textContent = '2026';
        if (ratingEl) ratingEl.innerHTML = '★★★★★';
    },

    spawnParticles() {
        const container = document.querySelector('.auth-wrapper-split');
        if (!container) return;

        const count = 18;
        for (let i = 0; i < count; i++) {
            const particle = document.createElement('div');
            particle.classList.add('particle');

            const size = Math.random() * 3 + 1;
            const left = Math.random() * 100;
            const delay = Math.random() * 12;
            const duration = Math.random() * 12 + 10;
            const opacity = Math.random() * 0.4 + 0.1;

            Object.assign(particle.style, {
                width: `${size}px`,
                height: `${size}px`,
                left: `${left}%`,
                bottom: '0',
                animationDelay: `${delay}s`,
                animationDuration: `${duration}s`,
                opacity: opacity,
                background: i % 3 === 0
                    ? 'rgba(124, 58, 237, 0.7)'
                    : i % 3 === 1
                        ? 'rgba(99, 102, 241, 0.7)'
                        : 'rgba(167, 139, 250, 0.5)',
            });

            container.appendChild(particle);
        }
    }
};
