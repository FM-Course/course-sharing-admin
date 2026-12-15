import { defineStore } from 'pinia';
import { ref } from 'vue';

const STORAGE_KEY = 'coursesharing-admin-pending-changes';

function readStored() {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export const useChangesStore = defineStore('changes', () => {
  const hasPendingChanges = ref(readStored());

  function markDirty() {
    hasPendingChanges.value = true;
    try { localStorage.setItem(STORAGE_KEY, '1'); } catch { /* ignore */ }
  }

  function clearDirty() {
    hasPendingChanges.value = false;
    try { localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
  }

  return { hasPendingChanges, markDirty, clearDirty };
});
