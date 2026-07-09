/* assets/js/storage.js */

const KEYS = {
    USERS: 'gamevault_users',
    CURRENT_USER: 'gamevault_currentUser',
    COLLECTIONS: 'gamevault_collections',
    SETTINGS: 'gamevault_settings'
};

// Seed Dummy Data if empty
function initializeDummyData() {
    // 1. Seed dummy users
    if (!localStorage.getItem(KEYS.USERS)) {
        const dummyUsers = [
            {
                id: 'user-dummy-1',
                username: 'gamer_pro',
                email: 'gamer@example.com',
                password: 'password123', // simple plaintext password for dummy testing
                bio: 'A passionate gamer who loves RPGs and open-world adventures.',
                avatarDataUrl: null,
                joinDate: new Date('2026-01-01T00:00:00Z').toISOString()
            }
        ];
        localStorage.setItem(KEYS.USERS, JSON.stringify(dummyUsers));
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
        const dummyCollections = [
            {
                id: 'game-dummy-1',
                userId: 'user-dummy-1',
                rawgId: 3328,
                title: 'The Witcher 3: Wild Hunt',
                coverImage: 'https://media.rawg.io/media/games/618/618c2031a07bbff6b4e611f10db53982.jpg',
                genres: 'Action, RPG',
                platforms: 'PC, PlayStation 4, Xbox One, PlayStation 5, Xbox Series S/X, Nintendo Switch',
                releaseDate: '2015-05-18',
                status: 'Completed',
                rating: 5,
                favorite: true,
                notes: 'An absolute masterpiece. Best story and characters I have ever experienced.',
                dateAdded: new Date('2026-01-15T10:00:00Z').toISOString()
            },
            {
                id: 'game-dummy-2',
                userId: 'user-dummy-1',
                rawgId: 28,
                title: 'Red Dead Redemption 2',
                coverImage: 'https://media.rawg.io/media/games/511/511a43a492fe60778cbee4f76f3b07a0.jpg',
                genres: 'Action, Adventure',
                platforms: 'PC, PlayStation 4, Xbox One',
                releaseDate: '2018-10-26',
                status: 'Completed',
                rating: 5,
                favorite: true,
                notes: 'Arthur Morgan is the best protagonist in gaming history.',
                dateAdded: new Date('2026-02-20T14:30:00Z').toISOString()
            },
            {
                id: 'game-dummy-3',
                userId: 'user-dummy-1',
                rawgId: 22956,
                title: 'Cyberpunk 2077',
                coverImage: 'https://media.rawg.io/media/games/e1f/e1f5791244093952ad2fb5cae0050ee6.jpg',
                genres: 'Action, RPG',
                platforms: 'PC, PlayStation 4, Xbox One, PlayStation 5, Xbox Series S/X',
                releaseDate: '2020-12-10',
                status: 'Playing',
                rating: 4,
                favorite: false,
                notes: 'Bugs are mostly fixed now, Night City is incredibly detailed.',
                dateAdded: new Date('2026-03-01T08:15:00Z').toISOString()
            },
            {
                id: 'game-dummy-4',
                userId: 'user-dummy-1',
                rawgId: 641242,
                title: 'Elden Ring',
                coverImage: 'https://media.rawg.io/media/games/5ec/5ec18302c5f0f1480965727ac9ce20db.jpg',
                genres: 'Action, RPG',
                platforms: 'PC, PlayStation 4, Xbox One, PlayStation 5, Xbox Series S/X',
                releaseDate: '2022-02-25',
                status: 'Wishlist',
                rating: 0,
                favorite: false,
                notes: 'Can\'t wait to play this soulslike game!',
                dateAdded: new Date('2026-04-10T12:00:00Z').toISOString()
            }
        ];
        localStorage.setItem(KEYS.COLLECTIONS, JSON.stringify(dummyCollections));
    }
}

// Run dummy data seeding
initializeDummyData();

export const Storage = {
    // Users
    getUsers() {
        return JSON.parse(localStorage.getItem(KEYS.USERS)) || [];
    },
    
    saveUsers(users) {
        localStorage.setItem(KEYS.USERS, JSON.stringify(users));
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
        return settings[userId] || { theme: 'dark' };
    },
    
    saveSettings(userId, userSettings) {
        const allSettings = JSON.parse(localStorage.getItem(KEYS.SETTINGS)) || {};
        allSettings[userId] = { ...allSettings[userId], ...userSettings };
        localStorage.setItem(KEYS.SETTINGS, JSON.stringify(allSettings));
    }
};
