import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { aspnet } from './aspnet.js';

// These answers copy the real ones from ../Invory, which differ from docs/api-contract.md.
const base = 'http://localhost:5173/api/v1';
const server = setupServer();
const pageOf = items => HttpResponse.json({ items, pagination: { page: 1, pageSize: 100, totalItems: items.length, totalPages: 1 } });
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe('ASP.NET adapter', () => {
  it('deletes registers and subregisters through the backend routes', async () => {
    const calls = [];
    const record = ({ request }) => { calls.push(new URL(request.url).pathname); return HttpResponse.json('deleted susscessfully'); };
    server.use(http.delete(`${base}/registers/:registerId`, record), http.delete(`${base}/registers/:registerId/subregisters/:id`, record));
    await aspnet.registers.remove('3');
    await aspnet.subregisters.remove('3', '7');
    expect(calls).toEqual(['/api/v1/registers/3', '/api/v1/registers/3/subregisters/7']);
  });

  it('treats a 200 answer that contains an error as a failed delete', async () => {
    server.use(http.delete(`${base}/registers/:registerId/subregisters/:id`, () => HttpResponse.json('error: SqlException\nAn error occurred')));
    await expect(aspnet.subregisters.remove('3', '7')).rejects.toMatchObject({ code: 'DELETE_FAILED', message: expect.stringContaining('не беше изтрит') });
  });

  it.each(['Admin', 'Member'])('lists a request of a deleted subregister for the role %s', async role => {
    const request = { id: '5', registerId: '3', subregisterId: '', assetId: 8, kind: 'Missing', originalStatus: 'Active', changeRequestStatus: 'pending', createdAt: '2026-12-14T10:00:00', decidedAt: null };
    server.use(
      http.get(`${base}/requests`, () => pageOf([request])),
      http.get(`${base}/registers`, () => pageOf([{ id: 3, name: 'Склад', role }])),
      http.get(`${base}/registers/3/subregisters`, () => HttpResponse.json([])),
      http.get(`${base}/registers/3/assets`, () => pageOf([{ id: 8, name: 'Монитор', inventoryNumber: 'INV-8', unit: 'бр.' }])),
    );
    const { items } = await aspnet.requests.list();
    expect(items).toMatchObject([{ id: '5', subregisterId: null, subregister: null, register: { name: 'Склад' }, asset: { name: role === 'Admin' ? 'Монитор' : 'Актив 8' } }]);
  });
});
