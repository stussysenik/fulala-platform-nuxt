// ============================================================================
// Table-session carrier — holds the guest's table-session token from QR scan to
// checkout so POST /api/order can bind the order to the table. Shared singleton
// (page-local: a refresh after scan restarts the flow, which is correct).
// ============================================================================

const token = ref<string>("");
const tableLabel = ref<string>("");

export function useTableSession() {
  function setSession(t: string, label = "") {
    token.value = t;
    tableLabel.value = label;
  }
  function clear() {
    token.value = "";
    tableLabel.value = "";
  }
  return {
    token: computed(() => token.value),
    tableLabel: computed(() => tableLabel.value),
    setSession,
    clear,
  };
}
