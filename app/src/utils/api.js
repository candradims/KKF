import { clearAuthSession, getAuthToken } from "./auth";

export { getUserData } from "./auth";

// API Configuration
export const API_CONFIG = {
  BASE_URL: import.meta.env.VITE_API_BASE_URL || "http://localhost:3000/api",
  ENDPOINTS: {
    AUTH: {
      LOGIN: "/auth/login",
      PROFILE: "/auth/profile",
    },
    PENAWARAN: {
      BASE: "/penawaran",
      BY_ID: (id) => `/penawaran/${id}`,
      BY_STATUS: (status) => `/penawaran/status/${status}`,
    },
    ADMIN: {
      USERS: "/admin/users",
      LAYANAN: "/admin/layanan",
    },
    PENGELUARAN: "/pengeluaran",
  },
};

// Attach the JWT only to requests that use the authenticated API client.
export const authenticatedFetch = async (url, options = {}) => {
  const token = getAuthToken();
  if (!token) {
    clearAuthSession();
    window.location.replace("/login");
    throw new Error("Sesi kedaluwarsa. Silakan masuk kembali.");
  }

  const headers = new Headers(options.headers);
  headers.set("Authorization", `Bearer ${token}`);
  if (options.body != null && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const response = await fetch(url, { ...options, headers });

  if (response.status === 401 && (getAuthToken() ?? token) === token) {
    clearAuthSession();
    window.location.replace("/login");
  }

  return response;
};

export const apiRequest = async (url, options = {}) => {
  const response = await authenticatedFetch(`${API_CONFIG.BASE_URL}${url}`, options);
  const responseData = response.headers.get("content-type")?.includes("application/json")
    ? await response.json()
    : await response.text();

  if (!response.ok) {
    const error = new Error(`HTTP error! status: ${response.status}`);
    error.status = response.status;
    error.responseData = responseData;
    throw error;
  }
  return responseData;
};

// Specific API functions for Penawaran
export const penawaranAPI = {
  // Get all penawaran
  getAll: () => apiRequest(API_CONFIG.ENDPOINTS.PENAWARAN.BASE),

  // Get penawaran by ID
  getById: (id) => apiRequest(API_CONFIG.ENDPOINTS.PENAWARAN.BY_ID(id)),

  // Create new penawaran
  create: (data) =>
    apiRequest(API_CONFIG.ENDPOINTS.PENAWARAN.BASE, {
      method: "POST",
      body: JSON.stringify(data),
    }),

  // Update penawaran
  update: (id, data) =>
    apiRequest(API_CONFIG.ENDPOINTS.PENAWARAN.BY_ID(id), {
      method: "PUT",
      body: JSON.stringify(data),
    }),

  // Delete penawaran
  delete: (id) =>
    apiRequest(API_CONFIG.ENDPOINTS.PENAWARAN.BY_ID(id), {
      method: "DELETE",
    }),

  // Get by status
  getByStatus: (status) =>
    apiRequest(API_CONFIG.ENDPOINTS.PENAWARAN.BY_STATUS(status)),

  // Get hasil penawaran
  getHasil: (id) =>
    apiRequest(`${API_CONFIG.ENDPOINTS.PENAWARAN.BASE}/${id}/hasil`),

  // Calculate result
  calculateResult: (id) =>
    apiRequest(
      `${API_CONFIG.ENDPOINTS.PENAWARAN.BASE}/${id}/calculate-result`,
      {
        method: "POST",
      }
    ),

  // Update status penawaran (for admin/superAdmin)
  updateStatus: (id, status, catatan = "") =>
    apiRequest(`${API_CONFIG.ENDPOINTS.PENAWARAN.BY_ID(id)}/status`, {
      method: "PUT",
      body: JSON.stringify({ status, catatan }),
    }),
};
export const pengeluaranAPI = {
  // Get all pengeluaran
  getAll: () => apiRequest(API_CONFIG.ENDPOINTS.PENGELUARAN),

  // Get pengeluaran by ID
  getById: (id) => apiRequest(`${API_CONFIG.ENDPOINTS.PENGELUARAN}/${id}`),

  // Create new pengeluaran
  create: (data) =>
    apiRequest(API_CONFIG.ENDPOINTS.PENGELUARAN, {
      method: "POST",
      body: JSON.stringify(data),
    }),

  // Update pengeluaran
  update: (id, data) =>
    apiRequest(`${API_CONFIG.ENDPOINTS.PENGELUARAN}/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),

  // Hapus pengeluaran
  delete: (id) =>
    apiRequest(`${API_CONFIG.ENDPOINTS.PENGELUARAN}/${id}`, {
      method: "DELETE",
    }),
};

// Specific API functions for Admin/Users
export const adminAPI = {
  // Get all users
  getAllUsers: () => apiRequest(API_CONFIG.ENDPOINTS.ADMIN.USERS),

  // Get user by ID
  getUserById: (id) => apiRequest(`${API_CONFIG.ENDPOINTS.ADMIN.USERS}/${id}`),

  // Get users by role
  getUsersByRole: (role) =>
    apiRequest(`${API_CONFIG.ENDPOINTS.ADMIN.USERS}/role/${role}`),

  // Get distinct roles from server
  getRoles: () => apiRequest(`${API_CONFIG.ENDPOINTS.ADMIN.USERS}/roles`),

  // Create new user
  createUser: (data) =>
    apiRequest(API_CONFIG.ENDPOINTS.ADMIN.USERS, {
      method: "POST",
      body: JSON.stringify(data),
    }),

  // Update user
  updateUser: (id, data) =>
    apiRequest(`${API_CONFIG.ENDPOINTS.ADMIN.USERS}/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),

  // Delete user
  deleteUser: (id) =>
    apiRequest(`${API_CONFIG.ENDPOINTS.ADMIN.USERS}/${id}`, {
      method: "DELETE",
    }),
};
