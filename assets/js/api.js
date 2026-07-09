/* assets/js/api.js */

const API_KEY = 'd167c238225d49d79814a066c0a8a7f1';
const BASE_URL = 'https://api.rawg.io/api';

export const Api = {
    async searchGames(query, page = 1) {
        try {
            const url = `${BASE_URL}/games?key=${API_KEY}&search=${encodeURIComponent(query)}&page_size=20&page=${page}`;
            const response = await fetch(url);
            if (!response.ok) throw new Error('Failed to fetch from RAWG');
            const data = await response.json();
            return {
                results: data.results || [],
                count: data.count || 0,
                next: data.next || null,
                previous: data.previous || null
            };
        } catch (error) {
            console.error('API Error in searchGames:', error);
            throw error;
        }
    },

    async getGameDetails(gameId) {
        try {
            const url = `${BASE_URL}/games/${gameId}?key=${API_KEY}`;
            const response = await fetch(url);
            if (!response.ok) throw new Error(`Failed to fetch details for game ID ${gameId}`);
            const data = await response.json();
            return data;
        } catch (error) {
            console.error('API Error in getGameDetails:', error);
            throw error;
        }
    },

    /**
     * Fetch popular/top-rated games (by Metacritic + RAWG rating)
     * @param {number} pageSize - number of results per page
     * @param {number} page - page number
     */
    async getPopularGames(pageSize = 12, page = 1) {
        try {
            const url = `${BASE_URL}/games?key=${API_KEY}&ordering=-rating&metacritic=80,100&page_size=${pageSize}&page=${page}`;
            const response = await fetch(url);
            if (!response.ok) throw new Error('Failed to fetch popular games');
            const data = await response.json();
            return {
                results: data.results || [],
                count: data.count || 0,
                next: data.next || null,
                previous: data.previous || null
            };
        } catch (error) {
            console.error('API Error in getPopularGames:', error);
            throw error;
        }
    },

    /**
     * Fetch currently trending games (most recently added to user libraries)
     * @param {number} pageSize - number of results per page
     * @param {number} page - page number
     */
    async getTrendingGames(pageSize = 12, page = 1) {
        try {
            const toDate = new Date().toISOString().split('T')[0];
            const fromDate = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
            const url = `${BASE_URL}/games?key=${API_KEY}&dates=${fromDate},${toDate}&ordering=-added&page_size=${pageSize}&page=${page}`;
            const response = await fetch(url);
            if (!response.ok) throw new Error('Failed to fetch trending games');
            const data = await response.json();
            return {
                results: data.results || [],
                count: data.count || 0,
                next: data.next || null,
                previous: data.previous || null
            };
        } catch (error) {
            console.error('API Error in getTrendingGames:', error);
            throw error;
        }
    }
};
