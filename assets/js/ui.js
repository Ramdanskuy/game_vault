/* assets/js/ui.js */
/**
 * UI Utility — Refresh Feather Icons after dynamic renders.
 * Call UI.refreshIcons() after any innerHTML update.
 */
export const UI = {
    refreshIcons() {
        if (window.feather) {
            window.feather.replace({ 'stroke-width': 2 });
        }
    },

    /** Icon helper — returns an <i> tag for feather icons in template literals */
    icon(name, extraClass = '') {
        return `<i data-feather="${name}" class="${extraClass}"></i>`;
    }
};
