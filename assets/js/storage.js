/* assets/js/storage.js */

const KEYS = {
    USERS: 'gamevault_users',
    CURRENT_USER: 'gamevault_currentUser',
    COLLECTIONS: 'gamevault_collections',
    SETTINGS: 'gamevault_settings'
};

// Akun contoh untuk mencoba aplikasi tanpa mendaftar
export const DEMO_USER = {
    id: 'user-dummy-1',
    username: 'gamer_pro',
    email: 'gamer@example.com',
    password: 'password123', // simple plaintext password for dummy testing
    bio: 'Suka RPG dan petualangan open-world.',
    avatarDataUrl: null,
    joinDate: '2026-01-01T00:00:00.000Z'
};

// Koleksi contoh untuk akun demo
const SEED_GAMES = [
    {
        id: 'game-dummy-1',
        userId: 'user-dummy-1',
        rawgId: 3328,
        title: 'The Witcher 3: Wild Hunt',
        coverImage: 'https://media.rawg.io/media/games/618/618c2031a07bbff6b4f611f10b6bcdbc.jpg',
        genres: 'Action, RPG',
        platforms: 'PC, PlayStation 4, Xbox One, PlayStation 5, Xbox Series S/X, Nintendo Switch',
        releaseDate: '2015-05-18',
        status: 'Completed',
        startedAt: '2026-01-15',
        finishedAt: '2026-03-28',
        hours: 92,
        rating: 5,
        favorite: true,
        notes: 'Mahakarya. Cerita dan karakternya yang terbaik sejauh ini.',
        dateAdded: '2026-01-15T10:00:00.000Z'
    },
    {
        id: 'game-dummy-2',
        userId: 'user-dummy-1',
        rawgId: 28,
        title: 'Red Dead Redemption 2',
        coverImage: 'https://media.rawg.io/media/games/511/5118aff5091cb3efec399c808f8c598f.jpg',
        genres: 'Action, Adventure',
        platforms: 'PC, PlayStation 4, Xbox One',
        releaseDate: '2018-10-26',
        status: 'Completed',
        startedAt: '2026-04-02',
        finishedAt: '2026-06-14',
        hours: 71,
        rating: 5,
        favorite: true,
        notes: 'Arthur Morgan adalah protagonis terbaik sepanjang sejarah game.',
        dateAdded: '2026-02-20T14:30:00.000Z'
    },
    {
        id: 'game-dummy-3',
        userId: 'user-dummy-1',
        rawgId: 41494,
        title: 'Cyberpunk 2077',
        coverImage: 'https://media.rawg.io/media/games/26d/26d4437715bee60138dab4a7c8c59c92.jpg',
        genres: 'Action, RPG',
        platforms: 'PC, PlayStation 4, Xbox One, PlayStation 5, Xbox Series S/X',
        releaseDate: '2020-12-10',
        status: 'Playing',
        startedAt: '2026-03-01',
        hours: 38,
        rating: 4,
        favorite: false,
        notes: 'Bug sudah banyak diperbaiki, Night City detailnya luar biasa.',
        dateAdded: '2026-03-01T08:15:00.000Z'
    },
    {
        id: 'game-dummy-4',
        userId: 'user-dummy-1',
        rawgId: 326243,
        title: 'Elden Ring',
        coverImage: 'https://media.rawg.io/media/games/b29/b294fdd866dcdb643e7bab370a552855.jpg',
        genres: 'Action, RPG',
        platforms: 'PC, PlayStation 4, Xbox One, PlayStation 5, Xbox Series S/X',
        releaseDate: '2022-02-25',
        status: 'Wishlist',
        rating: 0,
        favorite: false,
        notes: 'Tidak sabar main game soulslike ini!',
        dateAdded: '2026-04-10T12:00:00.000Z'
    }
];

// Seed Dummy Data if empty
function initializeDummyData() {
    // 1. Seed dummy users
    if (!localStorage.getItem(KEYS.USERS)) {
        localStorage.setItem(KEYS.USERS, JSON.stringify([DEMO_USER]));
    } else {
        // Migrate existing users to ensure all fields exist
        const users = JSON.parse(localStorage.getItem(KEYS.USERS));
        let changed = false;
        users.forEach(u => {
            if (u.bio === undefined) { u.bio = ''; changed = true; }
            if (u.avatarDataUrl === undefined) { u.avatarDataUrl = null; changed = true; }
            if (u.joinDate === undefined) { u.joinDate = new Date().toISOString(); changed = true; }
        });
        if (changed) localStorage.setItem(KEYS.USERS, JSON.stringify(users));
    }

    // 2. Seed dummy games
    if (!localStorage.getItem(KEYS.COLLECTIONS)) {
        localStorage.setItem(KEYS.COLLECTIONS, JSON.stringify(SEED_GAMES));
    } else {
        // Data contoh versi lama memakai URL cover mati dan ID RAWG yang salah
        const games = JSON.parse(localStorage.getItem(KEYS.COLLECTIONS));
        let changed = false;
        games.forEach(game => {
            const seed = SEED_GAMES.find(item => item.id === game.id);
            if (seed && (game.rawgId !== seed.rawgId || game.coverImage !== seed.coverImage)) {
                game.rawgId = seed.rawgId;
                game.coverImage = seed.coverImage;
                changed = true;
            }
            // Data contoh dari sebelum ada catatan main
            if (seed?.startedAt && game.startedAt === undefined && game.status === seed.status) {
                const { startedAt, finishedAt = '', hours } = seed;
                Object.assign(game, { startedAt, finishedAt, hours });
                changed = true;
            }
        });
        if (changed) localStorage.setItem(KEYS.COLLECTIONS, JSON.stringify(games));
    }
}

// Run dummy data seeding
initializeDummyData();

let onChange = () => {};

/** callback dipanggil setiap data pengguna, koleksi, atau pengaturan disimpan */
export function watchStorage(callback) {
    onChange = callback;
}

export const Storage = {
    // Users
    getUsers() {
        return JSON.parse(localStorage.getItem(KEYS.USERS)) || [];
    },
    
    saveUsers(users) {
        localStorage.setItem(KEYS.USERS, JSON.stringify(users));
        onChange();
    },
    
    addUser(user) {
        const users = this.getUsers();
        users.push(user);
        this.saveUsers(users);
    },

    // Session Management (Current User)
    getCurrentUser() {
        return JSON.parse(localStorage.getItem(KEYS.CURRENT_USER)) || null;
    },
    
    setCurrentUser(user) {
        if (user) {
            localStorage.setItem(KEYS.CURRENT_USER, JSON.stringify(user));
        } else {
            localStorage.removeItem(KEYS.CURRENT_USER);
        }
    },

    // Collections (Games)
    getCollections() {
        return JSON.parse(localStorage.getItem(KEYS.COLLECTIONS)) || [];
    },
    
    getUserCollection(userId) {
        const collections = this.getCollections();
        return collections.filter(item => item.userId === userId);
    },
    
    saveCollections(collections) {
        localStorage.setItem(KEYS.COLLECTIONS, JSON.stringify(collections));
        onChange();
    },
    
    addGameToCollection(game) {
        const collections = this.getCollections();
        collections.push(game);
        this.saveCollections(collections);
        return game;
    },
    
    updateGameInCollection(gameId, updatedFields) {
        const collections = this.getCollections();
        const index = collections.findIndex(item => item.id === gameId);
        if (index !== -1) {
            collections[index] = { ...collections[index], ...updatedFields };
            this.saveCollections(collections);
            return collections[index];
        }
        return null;
    },
    
    deleteGameFromCollection(gameId) {
        const collections = this.getCollections();
        const filtered = collections.filter(item => item.id !== gameId);
        this.saveCollections(filtered);
        return true;
    },

    // Settings (Theme/Preference)
    getSettings(userId) {
        const settings = JSON.parse(localStorage.getItem(KEYS.SETTINGS)) || {};
        return settings[userId] || {};
    },
    
    saveSettings(userId, userSettings) {
        const allSettings = JSON.parse(localStorage.getItem(KEYS.SETTINGS)) || {};
        allSettings[userId] = { ...allSettings[userId], ...userSettings };
        localStorage.setItem(KEYS.SETTINGS, JSON.stringify(allSettings));
        onChange();
    },

    deleteSettings(userId) {
        const { [userId]: removed, ...others } = JSON.parse(localStorage.getItem(KEYS.SETTINGS)) || {};
        localStorage.setItem(KEYS.SETTINGS, JSON.stringify(others));
    }
};
