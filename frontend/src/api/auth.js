import { aspnet } from './aspnet.js';
import { clearAccessToken, configureRefresh, http, setAccessToken } from './client.js';
import { apiMode } from './config.js';

// These calls create the token, so they send none. A 401 here means wrong credentials or no cookie, not an expired token to refresh.
// credentials: 'include' lets the browser send and store the HttpOnly refresh cookie. All other calls omit cookies.
async function session(path, body) {
  const result = await http(path, { method: 'POST', body, auth: false, credentials: 'include' });
  setAccessToken(result.accessToken);
  return result;
}

const contractApi = {
  login: body => session('/auth/login', body),
  register: body => session('/auth/register', body),
  refresh: () => session('/auth/refresh'),
  async logout() {
    await http('/auth/logout', { method: 'POST', credentials: 'include' });
    clearAccessToken();
  },
};

export const authApi = apiMode === 'api' ? aspnet.auth : contractApi;

configureRefresh(authApi.refresh);
