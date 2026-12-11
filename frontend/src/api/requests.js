import { aspnet } from './aspnet.js';
import { http } from './client.js';
import { apiMode } from './config.js';

const contractApi = {
  list: (params, signal) => http('/requests', { params, signal }),
  create: (registerId, body) => http(`/registers/${registerId}/requests`, { method: 'POST', body }),
  decide: (id, body) => http(`/requests/${id}`, { method: 'PATCH', body }),
};
export const requestsApi = apiMode === 'api' ? aspnet.requests : contractApi;
