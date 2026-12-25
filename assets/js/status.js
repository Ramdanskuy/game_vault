/* assets/js/status.js — nilai tersimpan tetap Inggris, label tampil dalam bahasa Indonesia */
export const STATUSES = [
    { value: 'Playing', label: 'Dimainkan', icon: 'play' },
    { value: 'Wishlist', label: 'Wishlist', icon: 'bookmark' },
    { value: 'Completed', label: 'Tamat', icon: 'check' },
    { value: 'Dropped', label: 'Berhenti', icon: 'x' }
];

export const statusOf = (value) => STATUSES.find(status => status.value === value) || STATUSES[1];
