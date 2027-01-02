export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://ai-invoice-generator-backend.vercel.app';

export const API_PATHS = {
    AUTH: {
        REGISTER: `api/auth/register`,
        LOGIN: `api/auth/login`,
        GOOGLE: `api/auth/google`,
        FORGOT_PASSWORD: `api/auth/forgot-password`,
        RESET_PASSWORD: `api/auth/reset-password`,
        GET_PROFILE: `api/auth/me`,
        UPDATE_PROFILE: `api/auth/me`,
        LOGO: `api/auth/logo`,
    },
    INVOICE: {
        CREATE: `api/invoices/`,
        GET_ALL_INVOICES: `api/invoices/`,
        GET_INVOICES_BY_ID: (id) => `api/invoices/${id}`,
        UPDATE_INVOICE: (id) => `api/invoices/${id}`,
        DELETE_INVOICE: (id) => `api/invoices/${id}`,
        GET_SHARE_LINK: (id) => `api/invoices/share-link/${id}`,
        SEND_EMAIL: (id) => `api/invoices/${id}/email`,
        SEND_REMINDER: (id) => `api/invoices/${id}/remind`,
        SHARE_INVOICE: (id, token) => `api/invoices/share/${id}/${token}`,
        PAY_SHARED_INVOICE: (id, token) => `api/invoices/share/${id}/${token}/pay`,
        RECORD_SHARE_VIEW: (id, token) => `api/invoices/share/${id}/${token}/view`,
    },
    AI: {
        PARSE_INVOICE_TEXT: `api/ai/parse-invoice`,
        GENERATE_REMINDER: `api/ai/generate-reminder`,
        GET_DASHBOARD_SUMMARY: `api/ai/dashboard-summary`,
    },
    BILLING: {
        CHECKOUT: `api/billing/checkout`,
        PORTAL: `api/billing/portal`,
        ME: `api/billing/me`,
    },
    CLIENTS: {
        GET_ALL: `api/clients`,
        CREATE: `api/clients`,
        UPDATE: (id) => `api/clients/${id}`,
        DELETE: (id) => `api/clients/${id}`,
        GET_INVOICES: (id) => `api/clients/${id}/invoices`,
    },
    RECURRING: {
        GET_ALL: `api/recurring`,
        CREATE: `api/recurring`,
        UPDATE: (id) => `api/recurring/${id}`,
        DELETE: (id) => `api/recurring/${id}`,
    },
    ADMIN: {
        OVERVIEW: `api/admin/overview`,
        USERS: `api/admin/users`,
        SET_PLAN: (id) => `api/admin/users/${id}/plan`,
        RESET_USAGE: (id) => `api/admin/users/${id}/reset-usage`,
        AUDIT: `api/admin/audit`,
    }
};