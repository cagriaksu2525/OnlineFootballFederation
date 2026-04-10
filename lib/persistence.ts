import * as SecureStore from 'expo-secure-store';

/**
 * Utility to persist "draft" data across app restarts or crashes.
 * Useful for match reports, registration forms, etc.
 */
export const Persistence = {
    /**
     * Saves data under a specific key.
     */
    saveDraft: async (key: string, data: any): Promise<boolean> => {
        try {
            const jsonValue = JSON.stringify(data);
            await SecureStore.setItemAsync(`draft_${key}`, jsonValue);
            return true;
        } catch (e) {
            console.error(`Error saving draft ${key}:`, e);
            return false;
        }
    },

    /**
     * Loads saved data for a key.
     */
    loadDraft: async <T>(key: string): Promise<T | null> => {
        try {
            const jsonValue = await SecureStore.getItemAsync(`draft_${key}`);
            return jsonValue != null ? JSON.parse(jsonValue) : null;
        } catch (e) {
            console.error(`Error loading draft ${key}:`, e);
            return null;
        }
    },

    /**
     * Clears a saved draft.
     */
    clearDraft: async (key: string): Promise<void> => {
        try {
            await SecureStore.deleteItemAsync(`draft_${key}`);
        } catch (e) {
            console.error(`Error clearing draft ${key}:`, e);
        }
    },

    /**
     * Helpers for specific data types
     */
    Keys: {
        MATCH_REPORT: 'match_report',
        LEAGUE_CREATE: 'league_create',
        TOURNAMENT_CREATE: 'tournament_create',
    }
};
