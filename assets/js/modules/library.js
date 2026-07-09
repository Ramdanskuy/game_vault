/* assets/js/modules/library.js */
import { Auth } from '../auth.js';
import { Storage } from '../storage.js';
import { GameCard } from '../components/gameCard.js';
import { Modal } from '../components/modal.js';
import { Toast } from '../components/toast.js';
import { UI } from '../ui.js';

document.addEventListener('DOMContentLoaded', () => {
    const currentUser = Auth.getCurrentUser();
    if (!currentUser) return;

    const gridContainer = document.getElementById('games-grid-container');
    const searchInput = document.getElementById('library-search-input');
    const filterStatus = document.getElementById('filter-status');
    const filterGenre = document.getElementById('filter-genre');
    const filterPlatform = document.getElementById('filter-platform');
    const filterFavorites = document.getElementById('filter-favorites');

    // Quick Edit modal elements
    const editModal = document.getElementById('quick-edit-modal-overlay');
    const editForm = document.getElementById('quick-edit-form');
    const editGameId = document.getElementById('edit-game-id');
    const editStatus = document.getElementById('edit-status');
    const editRating = document.getElementById('edit-rating');
    const editFavorite = document.getElementById('edit-favorite');
    const editNotes = document.getElementById('edit-notes');
    const cancelEditBtn = document.getElementById('btn-cancel-edit-modal');
    const closeEditBtn = document.getElementById('btn-close-edit-modal');

    let collection = [];

    function init() {
        loadData();
        populateFilterOptions();
        renderLibrary();
        setupEventListeners();
    }

    function loadData() {
        collection = Storage.getUserCollection(currentUser.id);
    }

    function populateFilterOptions() {
        // Collect unique genres and platforms
        const genresSet = new Set();
        const platformsSet = new Set();

        collection.forEach(game => {
            if (game.genres) {
                game.genres.split(',').forEach(g => genresSet.add(g.trim()));
            }
            if (game.platforms) {
                game.platforms.split(',').forEach(p => platformsSet.add(p.trim()));
            }
        });

        // Populate Genres dropdown
        filterGenre.innerHTML = '<option value="">All Genres</option>';
        Array.from(genresSet).sort().forEach(genre => {
            const opt = document.createElement('option');
            opt.value = genre;
            opt.textContent = genre;
            filterGenre.appendChild(opt);
        });

        // Populate Platforms dropdown
        filterPlatform.innerHTML = '<option value="">All Platforms</option>';
        Array.from(platformsSet).sort().forEach(plat => {
            const opt = document.createElement('option');
            opt.value = plat;
            opt.textContent = plat;
            filterPlatform.appendChild(opt);
        });
    }

    function renderLibrary() {
        const query = searchInput.value.toLowerCase().trim();
        const status = filterStatus.value;
        const genre = filterGenre.value;
        const platform = filterPlatform.value;
        const favsOnly = filterFavorites.value === 'yes';

        // Filter operations
        const filtered = collection.filter(game => {
            const matchesQuery = game.title.toLowerCase().includes(query);
            const matchesStatus = status ? game.status === status : true;
            const matchesGenre = genre ? (game.genres && game.genres.includes(genre)) : true;
            const matchesPlatform = platform ? (game.platforms && game.platforms.includes(platform)) : true;
            const matchesFav = favsOnly ? game.favorite : true;
            return matchesQuery && matchesStatus && matchesGenre && matchesPlatform && matchesFav;
        });

        gridContainer.innerHTML = '';

        if (filtered.length === 0) {
            gridContainer.innerHTML = `
                <div class="empty-state">
                    <div class="empty-state-icon">🎮</div>
                    <h3 class="empty-state-title">Tidak ada game ditemukan</h3>
                    <p class="empty-state-desc">Coba atur ulang filter atau kata pencarian, atau tambahkan game baru ke koleksi Anda.</p>
                    <a href="add-game.html" class="btn btn-primary">Tambah Game</a>
                </div>
            `;
            return;
        }

        // Render cards
        filtered.forEach(game => {
            const card = GameCard.render(
                game,
                handleFavoriteToggle,
                handleHapusClick
            );
            
            // Bind edit button action
            card.querySelector('.btn-edit-game').addEventListener('click', () => {
                openEditModal(game);
            });

            gridContainer.appendChild(card);
        });

        UI.refreshIcons();
    }

    function handleFavoriteToggle(gameId) {
        const game = collection.find(g => g.id === gameId);
        if (game) {
            const newFav = !game.favorite;
            Storage.updateGameInCollection(gameId, { favorite: newFav });
            Toast.success(newFav ? `Added "${game.title}" to favorites.` : `Removed "${game.title}" from favorites.`);
            loadData();
            renderLibrary();
        }
    }

    function handleHapusClick(gameId, gameTitle) {
        Modal.confirm({
            title: 'Hapus Game',
            message: `Apakah Anda yakin ingin menghapus <strong>${gameTitle}</strong> dari koleksi Anda? Tindakan ini tidak dapat dibatalkan.`,
            confirmText: 'Hapus',
            isDanger: true,
            onConfirm: () => {
                Storage.deleteGameFromCollection(gameId);
                Toast.success(`"${gameTitle}" removed.`);
                loadData();
                populateFilterOptions();
                renderLibrary();
            }
        });
    }

    // Modal Operations
    function openEditModal(game) {
        editGameId.value = game.id;
        editStatus.value = game.status;
        editRating.value = game.rating || 0;
        editFavorite.checked = game.favorite || false;
        editNotes.value = game.notes || '';
        editModal.classList.add('active');
        UI.refreshIcons();
    }

    function closeEditModal() {
        editModal.classList.remove('active');
    }

    function setupEventListeners() {
        // Search and Filters
        searchInput.addEventListener('input', renderLibrary);
        filterStatus.addEventListener('change', renderLibrary);
        filterGenre.addEventListener('change', renderLibrary);
        filterPlatform.addEventListener('change', renderLibrary);
        filterFavorites.addEventListener('change', renderLibrary);

        // Edit Modal Submit
        editForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const id = editGameId.value;
            const updated = {
                status: editStatus.value,
                rating: parseInt(editRating.value, 10),
                favorite: editFavorite.checked,
                notes: editNotes.value
            };
            
            Storage.updateGameInCollection(id, updated);
            Toast.success('Koleksi diperbarui.');
            closeEditModal();
            loadData();
            renderLibrary();
        });

        cancelEditBtn.addEventListener('click', closeEditModal);
        closeEditBtn.addEventListener('click', closeEditModal);

        // Close on background click
        editModal.addEventListener('click', (e) => {
            if (e.target === editModal) closeEditModal();
        });
    }

    // Run
    init();
});
