/* assets/js/components/gameActions.js — aksi kartu game, sama di beranda dan di rak */
import { Storage } from '../storage.js';
import { Modal } from './modal.js';
import { GameForm } from './gameForm.js';
import { Toast } from './toast.js';

export function confirmDelete(game, onDeleted) {
    Modal.confirm({
        title: 'Hapus dari rak?',
        message: `${game.title} beserta rating dan catatannya akan dihapus. Tindakan ini tidak bisa dibatalkan.`,
        confirmText: 'Hapus game',
        isDanger: true,
        onConfirm: () => {
            Storage.deleteGameFromCollection(game.id);
            onDeleted();
        }
    });
}

export function createGameActions(refresh) {
    return {
        onFavorite(game) {
            Storage.updateGameInCollection(game.id, { favorite: !game.favorite });
            Toast.success(game.favorite ? `${game.title} dihapus dari favorit.` : `${game.title} masuk favorit.`);
            refresh();
        },
        onEdit(game) {
            GameForm.open({
                title: 'Sunting game',
                game,
                submitText: 'Simpan perubahan',
                onSave: (changes) => {
                    Storage.updateGameInCollection(game.id, changes);
                    Toast.success('Perubahan disimpan.');
                    refresh();
                }
            });
        },
        onDelete(game) {
            confirmDelete(game, () => {
                Toast.success(`${game.title} dihapus dari rak.`);
                refresh();
            });
        }
    };
}
