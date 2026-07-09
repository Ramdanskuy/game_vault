/* assets/js/modules/addGame.js */
import { Auth } from '../auth.js';
import { Api } from '../api.js';
import { Storage } from '../storage.js';
import { Toast } from '../components/toast.js';
import { UI } from '../ui.js';

document.addEventListener('DOMContentLoaded', () => {
    const currentUser = Auth.getCurrentUser();
    if (!currentUser) return;

    // ─── Element References ────────────────────────────────────────────────────
    const searchInput = document.getElementById('rawg-search-input');
    const searchBtn = document.getElementById('btn-search-rawg');
    const loadingIndicator = document.getElementById('search-loading');

    const searchResultsSection = document.getElementById('search-results-section');
    const searchResultsContainer = document.getElementById('search-results-container');
    const searchResultsCount = document.getElementById('search-results-count');

    const discoverSection = document.getElementById('discover-section');
    const discoverLoading = document.getElementById('discover-loading');
    const discoverContainer = document.getElementById('discover-results-container');
    const discoverPagination = document.getElementById('discover-pagination');

    const tabPopular = document.getElementById('tab-popular');
    const tabTrending = document.getElementById('tab-trending');

    // Modal elements
    const addModal = document.getElementById('add-collection-modal-overlay');
    const addForm = document.getElementById('add-collection-form');
    const cancelAddBtn = document.getElementById('btn-cancel-add-modal');
    const closeAddBtn = document.getElementById('btn-close-add-modal');
    const modalGameName = document.getElementById('modal-game-name');

    // Hidden inputs
    const addRawgId = document.getElementById('add-rawg-id');
    const addTitle = document.getElementById('add-title');
    const addCover = document.getElementById('add-cover');
    const addGenres = document.getElementById('add-genres');
    const addPlatforms = document.getElementById('add-platforms');
    const addRelease = document.getElementById('add-release');

    // Form inputs
    const addStatus = document.getElementById('add-status');
    const addRating = document.getElementById('add-rating');
    const addFavorite = document.getElementById('add-favorite');
    const addNotes = document.getElementById('add-notes');

    const PAGE_SIZE = 10;

    let currentTab = 'popular';
    let discoverPage = 1;
    let discoverTotalCount = 0;
    let currentSearchQuery = '';
    let searchPage = 1;
    let searchTotalCount = 0;

    // ─── Skeleton Loader ──────────────────────────────────────────────────────
    function renderSkeletons(count = PAGE_SIZE) {
        discoverLoading.innerHTML = '';
        for (let i = 0; i < count; i++) {
            discoverLoading.innerHTML += `
                <div class="skeleton-card">
                    <div class="skeleton-img"></div>
                    <div class="skeleton-content">
                        <div class="skeleton-line" style="width:80%;"></div>
                        <div class="skeleton-line" style="width:55%;"></div>
                        <div class="skeleton-line" style="width:100%;height:30px;border-radius:8px;margin-top:8px;"></div>
                    </div>
                </div>
            `;
        }
        discoverLoading.style.display = 'grid';
        discoverContainer.style.display = 'none';
        if (discoverPagination) discoverPagination.style.display = 'none';
    }

    // ─── Hover Screenshot Helper ──────────────────────────────────────────────
    function attachHoverScreenshots(card, gameId, coverImgEl, originalSrc) {
        let hoverTimeout = null;
        let cachedScreenshots = null;
        let slideInterval = null;
        let currentSlideIdx = 0;

        card.addEventListener('mouseenter', () => {
            if (hoverTimeout) clearTimeout(hoverTimeout);
            hoverTimeout = setTimeout(async () => {
                try {
                    if (!cachedScreenshots) {
                        const API_KEY = 'a79a753cf2ce41ed8c52aa0195edf5b5';
                        const url = `https://api.rawg.io/api/games/${gameId}/screenshots?key=${API_KEY}`;
                        const response = await fetch(url);
                        if (response.ok) {
                            const data = await response.json();
                            cachedScreenshots = (data.results || []).map(shot => shot.image);
                        }
                    }
                    if (cachedScreenshots && cachedScreenshots.length > 0) {
                        currentSlideIdx = 0;
                        const cycle = () => {
                            if (!cachedScreenshots || cachedScreenshots.length === 0) return;
                            coverImgEl.src = cachedScreenshots[currentSlideIdx];
                            currentSlideIdx = (currentSlideIdx + 1) % cachedScreenshots.length;
                        };
                        cycle();
                        slideInterval = setInterval(cycle, 2000);
                    }
                } catch (e) {
                    console.error(e);
                }
            }, 300);
        });

        card.addEventListener('mouseleave', () => {
            if (hoverTimeout) clearTimeout(hoverTimeout);
            if (slideInterval) clearInterval(slideInterval);
            coverImgEl.src = originalSrc;
        });
    }

    // ─── Card Builder ─────────────────────────────────────────────────────────
    function buildResultCard(game, alreadyInCollection, isTrending = false, idx = 0) {
        const coverImage = game.background_image || 'https://placehold.co/220x330?text=No+Cover';
        const genresStr = game.genres ? game.genres.map(g => g.name).join(', ') : 'N/A';
        const platformsStr = game.platforms ? game.platforms.map(p => p.platform.name).join(', ') : 'N/A';
        const releaseDate = game.released || 'N/A';
        const escapedTitle = game.name.replace(/"/g, '&quot;');
        const ratingDisplay = game.rating ? `★ ${game.rating.toFixed(1)}` : '';
        const topBadge = idx < 3 ? `<div class="trending-badge"><i data-feather="${isTrending ? 'trending-up' : 'award'}" style="width:10px;height:10px;"></i> ${isTrending ? 'Populer' : 'Teratas'}</div>` : '';

        const card = document.createElement('div');
        card.className = 'result-card';
        card.innerHTML = `
            <div class="result-cover-wrapper">
                <img class="result-cover" src="${coverImage}" alt="${escapedTitle} cover" loading="lazy">
                ${topBadge}
            </div>
            <div class="result-content">
                <h4 class="result-title" title="${escapedTitle}">${game.name}</h4>
                <div class="result-meta">
                    <span>${genresStr}</span>
                    <span>${releaseDate}</span>
                </div>
                ${ratingDisplay ? `<div class="result-rating-row">${ratingDisplay}</div>` : ''}
                ${alreadyInCollection
                    ? `<button class="btn btn-secondary result-btn" disabled style="margin-top:auto;"><i data-feather="check"></i> In Collection</button>`
                    : `<button class="btn btn-primary result-btn btn-add-to-lib" style="margin-top:auto;"><i data-feather="plus"></i> Add to Library</button>`
                }
            </div>
        `;

        if (!alreadyInCollection) {
            card.querySelector('.btn-add-to-lib').addEventListener('click', () => {
                openAddModal({ id: game.id, name: game.name, coverImage, genres: genresStr, platforms: platformsStr, releaseDate });
            });
        }

        attachHoverScreenshots(card, game.id, card.querySelector('.result-cover'), coverImage);
        return card;
    }

    // ─── Pagination Renderer ──────────────────────────────────────────────────
    function renderPagination(container, currentPage, totalCount, pageSize, onPageChange) {
        if (!container) return;
        const totalPages = Math.ceil(totalCount / pageSize);
        if (totalPages <= 1) { container.style.display = 'none'; return; }

        container.style.display = 'flex';
        container.innerHTML = '';

        // Prev button
        const prevBtn = document.createElement('button');
        prevBtn.className = `pagination-btn${currentPage === 1 ? ' disabled' : ''}`;
        prevBtn.disabled = currentPage === 1;
        prevBtn.innerHTML = `<i data-feather="chevron-left"></i>`;
        prevBtn.addEventListener('click', () => { if (currentPage > 1) onPageChange(currentPage - 1); });
        container.appendChild(prevBtn);

        // Page numbers (show at most 5 pages around current)
        const startPage = Math.max(1, currentPage - 2);
        const endPage = Math.min(totalPages, startPage + 4);

        if (startPage > 1) {
            const first = document.createElement('button');
            first.className = 'pagination-btn';
            first.textContent = '1';
            first.addEventListener('click', () => onPageChange(1));
            container.appendChild(first);
            if (startPage > 2) {
                const dots = document.createElement('span');
                dots.className = 'pagination-dots';
                dots.textContent = '...';
                container.appendChild(dots);
            }
        }

        for (let p = startPage; p <= endPage; p++) {
            const btn = document.createElement('button');
            btn.className = `pagination-btn${p === currentPage ? ' active' : ''}`;
            btn.textContent = p;
            btn.addEventListener('click', () => { if (p !== currentPage) onPageChange(p); });
            container.appendChild(btn);
        }

        if (endPage < totalPages) {
            if (endPage < totalPages - 1) {
                const dots = document.createElement('span');
                dots.className = 'pagination-dots';
                dots.textContent = '...';
                container.appendChild(dots);
            }
            const last = document.createElement('button');
            last.className = 'pagination-btn';
            last.textContent = totalPages;
            last.addEventListener('click', () => onPageChange(totalPages));
            container.appendChild(last);
        }

        // Next button
        const nextBtn = document.createElement('button');
        nextBtn.className = `pagination-btn${currentPage === totalPages ? ' disabled' : ''}`;
        nextBtn.disabled = currentPage === totalPages;
        nextBtn.innerHTML = `<i data-feather="chevron-right"></i>`;
        nextBtn.addEventListener('click', () => { if (currentPage < totalPages) onPageChange(currentPage + 1); });
        container.appendChild(nextBtn);

        // Page info
        const info = document.createElement('span');
        info.className = 'pagination-info';
        info.textContent = `Page ${currentPage} of ${totalPages}`;
        container.appendChild(info);

        UI.refreshIcons();
    }

    // ─── Discover Section ─────────────────────────────────────────────────────
    function renderDiscoverResults(data, isTrending = false, page = 1) {
        discoverLoading.style.display = 'none';
        discoverContainer.style.display = 'grid';
        discoverContainer.innerHTML = '';

        const games = data.results || [];
        discoverTotalCount = data.count || 0;

        if (!games || games.length === 0) {
            discoverContainer.innerHTML = `<div class="empty-state" style="grid-column:1/-1;"><div class="empty-state-icon">🎮</div><h3 class="empty-state-title">Nothing to show</h3></div>`;
            if (discoverPagination) discoverPagination.style.display = 'none';
            return;
        }

        const collection = Storage.getUserCollection(currentUser.id);
        games.forEach((game, idx) => {
            const alreadyInCollection = collection.some(item => item.rawgId === game.id);
            const card = buildResultCard(game, alreadyInCollection, isTrending, idx);
            discoverContainer.appendChild(card);
        });

        UI.refreshIcons();

        // Render pagination
        renderPagination(discoverPagination, page, discoverTotalCount, PAGE_SIZE, (newPage) => {
            discoverPage = newPage;
            if (currentTab === 'popular') loadPopularGames(newPage);
            else loadTrendingGames(newPage);
            discoverContainer.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
    }

    async function loadPopularGames(page = 1) {
        renderSkeletons(PAGE_SIZE);
        try {
            const data = await Api.getPopularGames(PAGE_SIZE, page);
            renderDiscoverResults(data, false, page);
        } catch (err) {
            discoverLoading.style.display = 'none';
            discoverContainer.style.display = 'grid';
            discoverContainer.innerHTML = `<div class="empty-state" style="grid-column:1/-1;"><div class="empty-state-icon">⚠️</div><h3 class="empty-state-title">Gagal memuat</h3><p class="empty-state-desc">Gagal memuat game populer. Periksa koneksi Anda.</p></div>`;
        }
    }

    async function loadTrendingGames(page = 1) {
        renderSkeletons(PAGE_SIZE);
        try {
            const data = await Api.getTrendingGames(PAGE_SIZE, page);
            renderDiscoverResults(data, true, page);
        } catch (err) {
            discoverLoading.style.display = 'none';
            discoverContainer.style.display = 'grid';
            discoverContainer.innerHTML = `<div class="empty-state" style="grid-column:1/-1;"><div class="empty-state-icon">⚠️</div><h3 class="empty-state-title">Gagal memuat</h3><p class="empty-state-desc">Gagal memuat game trending. Periksa koneksi Anda.</p></div>`;
        }
    }

    // ─── Search ────────────────────────────────────────────────────────────────
    function search(page = 1) {
        const query = searchInput.value.trim();
        if (!query) {
            Toast.warning('Please enter a game title to search.');
            return;
        }

        currentSearchQuery = query;
        searchPage = page;

        loadingIndicator.style.display = 'block';
        searchResultsSection.style.display = 'none';
        discoverSection.style.display = 'none';
        searchResultsContainer.innerHTML = '';

        Api.searchGames(query, page)
            .then(data => {
                loadingIndicator.style.display = 'none';
                searchResultsSection.style.display = 'block';
                discoverSection.style.display = 'none';
                renderSearchResults(data, page);
            })
            .catch(err => {
                loadingIndicator.style.display = 'none';
                searchResultsSection.style.display = 'block';
                Toast.error('Gagal memuat search hasil. Try again.');
                console.error(err);
            });
    }

    function clearSearch() {
        if (!searchInput.value.trim()) {
            searchResultsSection.style.display = 'none';
            discoverSection.style.display = 'block';
        }
    }

    function renderSearchResults(data, page = 1) {
        searchResultsContainer.innerHTML = '';
        const searchPaginationEl = document.getElementById('search-pagination');

        const games = data.results || [];
        searchTotalCount = data.count || 0;

        if (!games || games.length === 0) {
            searchResultsCount.textContent = '0 hasil';
            searchResultsContainer.innerHTML = `
                <div class="empty-state" style="grid-column: 1/-1;">
                    <div class="empty-state-icon">😕</div>
                    <h3 class="empty-state-title">Tidak ada game ditemukan</h3>
                    <p class="empty-state-desc">Tidak ditemukan hasil. Coba ejaan atau kata kunci lain.</p>
                </div>
            `;
            if (searchPaginationEl) searchPaginationEl.style.display = 'none';
            return;
        }

        searchResultsCount.textContent = `${searchTotalCount.toLocaleString()} hasil`;
        const collection = Storage.getUserCollection(currentUser.id);

        games.forEach((game, idx) => {
            const alreadyInCollection = collection.some(item => item.rawgId === game.id);
            const card = buildResultCard(game, alreadyInCollection, false, idx);
            searchResultsContainer.appendChild(card);
        });

        UI.refreshIcons();

        // Render search pagination
        renderPagination(searchPaginationEl, page, searchTotalCount, 20, (newPage) => {
            search(newPage);
            searchResultsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
    }

    // ─── Modal ────────────────────────────────────────────────────────────────
    function openAddModal(game) {
        addRawgId.value = game.id;
        addTitle.value = game.name;
        addCover.value = game.coverImage;
        addGenres.value = game.genres;
        addPlatforms.value = game.platforms;
        addRelease.value = game.releaseDate;

        if (modalGameName) modalGameName.textContent = game.name;

        addStatus.value = 'Completed';
        addRating.value = '0';
        addFavorite.checked = false;
        addNotes.value = '';

        addModal.classList.add('active');
        UI.refreshIcons();
    }

    function closeAddModal() {
        addModal.classList.remove('active');
    }

    // ─── Event Listeners ──────────────────────────────────────────────────────
    searchBtn.addEventListener('click', () => search(1));
    searchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') search(1);
    });
    searchInput.addEventListener('input', clearSearch);

    // Tab switching
    tabPopular.addEventListener('click', () => {
        tabPopular.classList.add('active');
        tabTrending.classList.remove('active');
        currentTab = 'popular';
        discoverPage = 1;
        loadPopularGames(1);
    });

    tabTrending.addEventListener('click', () => {
        tabTrending.classList.add('active');
        tabPopular.classList.remove('active');
        currentTab = 'trending';
        discoverPage = 1;
        loadTrendingGames(1);
    });

    cancelAddBtn.addEventListener('click', closeAddModal);
    closeAddBtn.addEventListener('click', closeAddModal);
    addModal.addEventListener('click', (e) => {
        if (e.target === addModal) closeAddModal();
    });

    addForm.addEventListener('submit', (e) => {
        e.preventDefault();

        const newGame = {
            id: 'game-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
            userId: currentUser.id,
            rawgId: parseInt(addRawgId.value, 10),
            title: addTitle.value,
            coverImage: addCover.value,
            genres: addGenres.value,
            platforms: addPlatforms.value,
            releaseDate: addRelease.value,
            status: addStatus.value,
            rating: parseInt(addRating.value, 10),
            favorite: addFavorite.checked,
            notes: addNotes.value,
            dateAdded: new Date().toISOString()
        };

        Storage.addGameToCollection(newGame);
        Toast.success(`"${newGame.title}" added to your library!`);
        closeAddModal();

        // Refresh current view to update "In Collection" buttons
        if (searchResultsSection.style.display !== 'none') {
            search(searchPage);
        } else if (currentTab === 'popular') {
            loadPopularGames(discoverPage);
        } else {
            loadTrendingGames(discoverPage);
        }
    });

    // ─── Initial Load ─────────────────────────────────────────────────────────
    loadPopularGames(1);
    UI.refreshIcons();
});
