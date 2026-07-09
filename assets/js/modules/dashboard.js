/* assets/js/modules/dashboard.js */
import { Auth } from '../auth.js';
import { Storage } from '../storage.js';
import { GameCard } from '../components/gameCard.js';
import { Modal } from '../components/modal.js';
import { Toast } from '../components/toast.js';
import { UI } from '../ui.js';

document.addEventListener('DOMContentLoaded', () => {
    const currentUser = Auth.getCurrentUser();
    if (!currentUser) return;

    // Welcome Message
    const welcomeMsg = document.getElementById('welcome-message');
    if (welcomeMsg) {
        welcomeMsg.textContent = `Selamat datang kembali, ${currentUser.username}! 👋`;
    }

    // Load data
    const collection = Storage.getUserCollection(currentUser.id);

    // Calculate Stats
    const total = collection.length;
    const playing = collection.filter(game => game.status === 'Playing').length;
    const completed = collection.filter(game => game.status === 'Completed').length;
    const wishlist = collection.filter(game => game.status === 'Wishlist').length;
    const favorites = collection.filter(game => game.favorite).length;

    // Update Stats DOM
    document.getElementById('stat-total').textContent = total;
    document.getElementById('stat-playing').textContent = playing;
    document.getElementById('stat-completed').textContent = completed;
    document.getElementById('stat-wishlist').textContent = wishlist;
    document.getElementById('stat-favorites').textContent = favorites;

    // Render Recently Added
    const recentContainer = document.getElementById('recent-games-container');
    if (recentContainer) {
        // Sort descending by dateAdded
        const sortedCollection = [...collection].sort((a, b) => {
            const dateA = new Date(a.dateAdded || 0);
            const dateB = new Date(b.dateAdded || 0);
            return dateB - dateA;
        });

        const recentGames = sortedCollection.slice(0, 3);

        if (recentGames.length === 0) {
            recentContainer.innerHTML = `
                <div style="text-align:center;padding:30px;color:var(--text-muted);">
                    <p style="font-size:0.95rem;margin-bottom:15px;">No games in your collection yet.</p>
                    <a href="add-game.html" class="btn btn-primary btn-sm">
                        <i data-feather="plus-circle"></i> Add Game
                    </a>
                </div>
            `;
            UI.refreshIcons();
            return;
        }

        recentContainer.innerHTML = '';
        recentGames.forEach(game => {
            const card = GameCard.render(
                game,
                (gameId) => {
                    const g = collection.find(item => item.id === gameId);
                    if (g) {
                        const newFav = !g.favorite;
                        Storage.updateGameInCollection(gameId, { favorite: newFav });
                        Toast.success(newFav ? `Added "${g.title}" to favorites.` : `Removed "${g.title}" from favorites.`);
                        window.location.reload(); // Refresh the page to update stats and list
                    }
                },
                (gameId, gameTitle) => {
                    Modal.confirm({
                        title: 'Delete Game',
                        message: `Are you sure you want to remove <strong>${gameTitle}</strong> from your collection?`,
                        confirmText: 'Delete',
                        isDanger: true,
                        onConfirm: () => {
                            Storage.deleteGameFromCollection(gameId);
                            Toast.success(`"${gameTitle}" removed.`);
                            window.location.reload();
                        }
                    });
                }
            );
            recentContainer.appendChild(card);
        });

        UI.refreshIcons();
    }

    function formatDate(dateString) {
        if (!dateString) return '';
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    }
});
