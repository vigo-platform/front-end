// New endpoints are not deployed yet. Expose the feature locally; release only after integration.
export const financeEnabled = import.meta.env.VITE_COACH_FINANCE_ENABLED === 'true' || (import.meta.env.DEV && import.meta.env.VITE_COACH_FINANCE_ENABLED !== 'false')

