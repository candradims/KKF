const sessionKey = "kkfAuth";
const roleDestinations = new Map([
  ["sales", "/sales/dashboard"],
  ["admin", "/admin/dashboard"],
  ["superAdmin", "/superAdmin/dashboard"],
  ["aktivasi", "/aktivasi/data-penawaran"],
]);

export const getRoleDestination = (role) => roleDestinations.get(role);

function getSession() {
  try {
    return JSON.parse(sessionStorage.getItem(sessionKey));
  } catch {
    return null;
  }
}

export function saveAuthSession(token, expiresAt, user) {
  sessionStorage.setItem(sessionKey, JSON.stringify({ token, expiresAt, user }));
  localStorage.removeItem("userData");
  localStorage.removeItem("userRole");
}

export function clearAuthSession() {
  sessionStorage.removeItem(sessionKey);
  localStorage.removeItem("userData");
  localStorage.removeItem("userRole");
}

export function getAuthToken() {
  const session = getSession();
  return session?.expiresAt > Date.now() ? session.token : null;
}

export function getUserData() {
  const session = getSession();
  return session?.token && session.expiresAt > Date.now() ? session.user : null;
}
