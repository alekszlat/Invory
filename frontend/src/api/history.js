import { aspnet } from './aspnet.js';
import { http } from './client.js';
import { apiMode } from './config.js';

const contractApi = {
  list: (registerId, params, signal) => http(`/registers/${registerId}/history`, { params, signal }),
};
export const historyApi = apiMode === 'api' ? aspnet.history : contractApi;
