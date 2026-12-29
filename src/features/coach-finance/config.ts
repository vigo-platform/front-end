// Enabled by default; disable explicitly if the coach finance backend is unavailable.
export const financeEnabled = (import.meta.env.VITE_COACH_FINANCE_ENABLED || 'true') === 'true'

