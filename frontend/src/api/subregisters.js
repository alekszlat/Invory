import { aspnet } from './aspnet.js';
import { http } from './client.js';
import { apiMode } from './config.js';

const contractApi = {
  create: (registerId, body) => http(`/registers/${registerId}/subregisters`, { method: 'POST', body }),
  update: (registerId, id, body) => http(`/registers/${registerId}/subregisters/${id}`, { method: 'PATCH', body }),
  remove: (registerId, id) => http(`/registers/${registerId}/subregisters/${id}`, { method: 'DELETE' }),
};
export const subregistersApi = apiMode === 'api' ? aspnet.subregisters : contractApi;
