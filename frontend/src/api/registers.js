import { aspnet } from './aspnet.js';
import { http } from './client.js';
import { apiMode } from './config.js';

const contractApi = {
  list: (params, signal) => http('/registers', { params, signal }),
  create: body => http('/registers', { method: 'POST', body }),
  update: (id, body) => http(`/registers/${id}`, { method: 'PATCH', body }),
};
export const registersApi = apiMode === 'api' ? aspnet.registers : contractApi;
