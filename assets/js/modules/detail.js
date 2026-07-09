/* assets/js/modules/detail.js */
import { Auth } from '../auth.js';
import { Storage } from '../storage.js';
import { Api } from '../api.js';
import { Modal } from '../components/modal.js';
import { Toast } from '../components/toast.js';
import { UI } from '../ui.js';

document.addEventListener('DOMContentLoaded', () => {
    const currentUser = Auth.getCurrentUser();
    if (!currentUser) return;

    // Elements
    const loadingEl = document.getElementById('detail-loading');
    const contentEl = document.getElementById('detail-content');
    
    const coverEl = document.getElementById('detail-game-cover');
    const statusEl = document.getElementById('detail-game-status');
    const ratingEl = document.getElementById('detail-game-rating');
    const favoriteEl = document.getElementById('detail-game-favorite');
    const notesEl = document.getElementById('detail-game-notes');
    
    const titleEl = document.getElementById('detail-game-title');
    const releaseEl = document.getElementById('detail-game-release');
    const descEl = document.getElementById('detail-game-desc');
    const devEl = document.getElementById('detail-game-dev');
    const pubEl = document.getElementById('detail-game-pub');
    const genresEl = document.getElementById('detail-game-genres');
    const platformsEl = document.getElementById('detail-game-platforms');

    // Buttons
    const editBtn = document.getElementById('btn-edit-details');
    const deleteBtn = document.getElementById('btn-delete-details');

    // Modal elements
    const editModal = document.getElementById('edit-details-modal-overlay');
    const editForm = document.getElementById('edit-details-form');
    const editStatus = document.getElementById('edit-status');
    const editRating = document.getElementById('edit-rating');
    const editFavorite = document.getElementById('edit-favorite');
    const editNotes = document.getElementById('edit-notes');
    const cancelEditBtn = document.getElementById('btn-cancel-edit-details');
    const closeEditBtn = document.getElementById('btn-close-edit-details');

    // Extract game ID from URL
    const params = new URLSearchParams(window.location.search);
    const gameId = params.get('id');

    if (!gameId) {
        Toast.error('ID game tidak ditentukan.');
        setTimeout(() => { window.location.href = 'library.html'; }, 1000);
        return;
    }

    let gameRecord = null;

    function init() {
        loadGameRecord();
        if (!gameRecord) return;

        fetchRawgDetails();
        setupEventListeners();
    }

    function loadGameRecord() {
        const collection = Storage.getUserCollection(currentUser.id);
        gameRecord = collection.find(item => item.id === gameId);

        if (!gameRecord) {
            Toast.error('Game tidak ditemukan dalam koleksi Anda.');
            setTimeout(() => { window.location.href = 'library.html'; }, 1000);
            return;
        }

        // Render local details
        coverEl.src = gameRecord.coverImage || 'https://via.placeholder.com/300x400?text=No+Cover';
        coverEl.alt = gameRecord.title + ' Cover';
        
        statusEl.textContent = gameRecord.status;
        statusEl.className = `badge badge-${gameRecord.status.toLowerCase()}`;
        
        ratingEl.innerHTML = generateStarsHTML(gameRecord.rating);
        favoriteEl.textContent = gameRecord.favorite ? 'Yes' : 'No';
        favoriteEl.style.color = gameRecord.favorite ? 'var(--rating-star)' : 'inherit';
        
        notesEl.textContent = gameRecord.notes || 'No review comments written yet.';
        if (!gameRecord.notes) {
            notesEl.style.color = 'var(--text-muted)';
        } else {
            notesEl.style.color = 'var(--text-main)';
        }

        UI.refreshIcons();
    }

    function fetchRawgDetails() {
        Api.getGameDetails(gameRecord.rawgId)
            .then(details => {
                loadingEl.style.display = 'none';
                contentEl.style.display = 'grid';

                titleEl.textContent = details.name;
                releaseEl.textContent = `Released: ${details.released || 'N/A'}`;
                
                // Set description (strip HTML tags since RAWG description returns HTML)
                const tempDiv = document.createElement('div');
                tempDiv.innerHTML = details.description || 'Deskripsi tidak tersedia.';
                const fullText = tempDiv.textContent || tempDiv.innerText;
                
                // Read More / Read Less logic
                const charLimit = 350;
                if (fullText.length > charLimit) {
                    const shortText = fullText.slice(0, charLimit) + '...';
                    descEl.innerHTML = `
                        <span class="desc-text-short">${shortText}</span>
                        <span class="desc-text-full" style="display:none;">${fullText}</span>
                        <button id="btn-read-more" class="btn btn-secondary btn-sm" style="margin-top:10px; display:block; padding: 4px 8px; font-size: 0.8rem;">Read More</button>
                    `;
                    
                    const btnReadMore = document.getElementById('btn-read-more');
                    const shortSpan = descEl.querySelector('.desc-text-short');
                    const fullSpan = descEl.querySelector('.desc-text-full');
                    
                    btnReadMore.addEventListener('click', () => {
                        const isExpanded = fullSpan.style.display !== 'none';
                        if (isExpanded) {
                            fullSpan.style.display = 'none';
                            shortSpan.style.display = 'inline';
                            btnReadMore.textContent = 'Read More';
                        } else {
                            fullSpan.style.display = 'inline';
                            shortSpan.style.display = 'none';
                            btnReadMore.textContent = 'Read Less';
                        }
                    });
                } else {
                    descEl.textContent = fullText;
                }

                // Developers
                devEl.textContent = details.developers && details.developers.length > 0 
                    ? details.developers.map(d => d.name).join(', ') 
                    : 'N/A';

                // Publishers
                pubEl.textContent = details.publishers && details.publishers.length > 0 
                    ? details.publishers.map(p => p.name).join(', ') 
                    : 'N/A';

                // Genres and Platforms
                genresEl.textContent = details.genres && details.genres.length > 0 
                    ? details.genres.map(g => g.name).join(', ') 
                    : 'N/A';
                    
                platformsEl.textContent = details.platforms && details.platforms.length > 0 
                    ? details.platforms.map(p => p.platform.name).join(', ') 
                    : 'N/A';
            })
            .catch(err => {
                console.error(err);
                loadingEl.style.display = 'none';
                contentEl.style.display = 'grid';
                
                // Fallback to local properties if API fails
                titleEl.textContent = gameRecord.title;
                releaseEl.textContent = `Released: ${gameRecord.releaseDate || 'N/A'}`;
                descEl.textContent = 'Gagal memuat detail dari database RAWG. Periksa koneksi internet Anda.';
                genresEl.textContent = gameRecord.genres || 'N/A';
                platformsEl.textContent = gameRecord.platforms || 'N/A';
            });
    }

    function generateStarsHTML(rating) {
        if (!rating || rating === 0) return `<span class="text-muted">Unrated</span>`;
        let stars = '';
        for (let i = 1; i <= 5; i++) {
            const fill = i <= rating ? 'var(--rating-star)' : 'none';
            const stroke = i <= rating ? 'var(--rating-star)' : 'var(--text-muted)';
            if (window.feather && window.feather.icons['star']) {
                stars += window.feather.icons['star'].toSvg({
                    width: 16, height: 16,
                    fill, stroke,
                    'stroke-width': 2,
                    style: 'display:inline-block;vertical-align:middle;'
                });
            }
        }
        return `${stars} <span style="font-size:0.9rem;margin-left:4px;">(${rating}/5)</span>`;
    }

    function setupEventListeners() {
        // Open Edit Modal
        editBtn.addEventListener('click', () => {
            editStatus.value = gameRecord.status;
            editRating.value = gameRecord.rating || 0;
            editFavorite.checked = gameRecord.favorite || false;
            editNotes.value = gameRecord.notes || '';
            editModal.classList.add('active');
        });

        // Close Edit Modal
        const closeModal = () => editModal.classList.remove('active');
        cancelEditBtn.addEventListener('click', closeModal);
        closeEditBtn.addEventListener('click', closeModal);
        editModal.addEventListener('click', (e) => {
            if (e.target === editModal) closeModal();
        });

        // Save Edit Modal
        editForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const updated = {
                status: editStatus.value,
                rating: parseInt(editRating.value, 10),
                favorite: editFavorite.checked,
                notes: editNotes.value
            };
            
            Storage.updateGameInCollection(gameId, updated);
            Toast.success('Ulasan berhasil disimpan.');
            closeModal();
            loadGameRecord(); // Reload view values
        });

        // Delete Handler
        deleteBtn.addEventListener('click', () => {
            Modal.confirm({
                title: 'Remove Game',
                message: `Apakah Anda yakin ingin menghapus <strong>${gameRecord.title}</strong> dari koleksi Anda?`,
                confirmText: 'Remove',
                isDanger: true,
                onConfirm: () => {
                    Storage.deleteGameFromCollection(gameId);
                    Toast.success(`"${gameRecord.title}" telah dihapus.`);
                    setTimeout(() => {
                        window.location.href = 'library.html';
                    }, 500);
                }
            });
        });
    }

    init();
});
