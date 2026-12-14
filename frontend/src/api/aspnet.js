import { ApiError, allPages, clearAccessToken, http, setAccessToken } from './client.js';

// The ASP.NET backend in ../Invory does not follow docs/api-contract.md: its routes, field names, enum values and ID
// types are different. In api mode the other modules in this folder use these functions instead. Each function calls
// the backend's real routes and returns the shapes that the contract describes, so the screens stay the same.
// When the backend follows the contract, delete this file and the `apiMode === 'api'` switches.

const assetStatuses = { Active: 'Активен', Repair: 'За ремонт', Scrapped: 'Бракуван', Archived: 'Архивиран' };
const memberRoles = { Contributor: 'participant', Viewer: 'guest' };
const flip = map => Object.fromEntries(Object.entries(map).map(([key, value]) => [value, key]));
const backendStatuses = flip(assetStatuses);
const backendRoles = flip(memberRoles);
const backendKinds = { present: 'Present', missing: 'Missing', location: 'Location', disposal: 'Disposal' };

// Login and refresh set this. The backend does not say who sent a change request, and the requests list needs it.
let currentUser = null;

// SQL Server does not keep the time zone, so the backend sends UTC times without a "Z", and JavaScript reads such a time as local time.
const utc = value => (typeof value === 'string' && !/(Z|[+-]\d\d:\d\d)$/.test(value) ? `${value}Z` : value ?? null);
const toUser = user => ({ id: String(user.id), name: user.username, email: user.email });
const onePage = items => ({ items, pagination: { page: 1, pageSize: Math.max(items.length, 1), totalItems: items.length, totalPages: 1 } });
const unsupported = action => new ApiError(501, { code: 'NOT_SUPPORTED', message: `Сървърът все още не поддържа ${action}.` });
const everything = (path, params, signal) => allPages((query, nextSignal) => http(path, { params: query, signal: nextSignal }), params, signal);
const backendRegisters = signal => everything('/registers', {}, signal);

const toAsset = asset => ({
  ...asset,
  registerId: String(asset.registerId),
  subregisterId: asset.subregisterId == null ? null : String(asset.subregisterId),
  custodian: asset.custodian ?? '',
  acquiredOn: asset.acquiredOn?.slice(0, 10) ?? null,
  status: assetStatuses[asset.status] ?? asset.status,
  sourceDocument: asset.sourceDocument ?? '',
  archivedAt: utc(asset.archivedAt),
  createdAt: utc(asset.createdAt),
  updatedAt: utc(asset.updatedAt),
});
// The backend checks inventory numbers for duplicates in the register that workspaceId names, so the body must contain it.
const toBackendAsset = (asset, registerId) => ({ ...asset, status: backendStatuses[asset.status], workspaceId: Number(registerId) });

function openSession(result) {
  currentUser = toUser(result.user);
  setAccessToken(result.tokenAndDate.token);
  return { user: currentUser, accessToken: result.tokenAndDate.token, expiresAt: utc(result.tokenAndDate.expirationDate) };
}

// The backend answers 400 where the screens expect 401, for example for a wrong password or a missing session cookie.
async function asUnauthorized(call, code, message) {
  try { return await call(); } catch (error) {
    if (error.status === 400) throw new ApiError(401, { code, message });
    throw error;
  }
}

async function ownedRegister(id, signal) {
  const [register, subregisters, assets] = await Promise.all([
    http(`/registers/${id}`, { signal }),
    http(`/registers/${id}/subregisters`, { signal }),
    everything(`/registers/${id}/assets`, { includeArchived: true }, signal),
  ]);
  return {
    id: String(register.id), name: register.name, description: register.description ?? '', owner: toUser(register.owner),
    assetCount: register.assetCount, role: 'owner', createdAt: utc(register.createdAt), updatedAt: utc(register.updatedAt),
    subregisters: subregisters.map(sub => ({
      id: String(sub.id), registerId: String(register.id), registerName: register.name, name: sub.subWorkspaceName, role: 'owner',
      // The subregister list gives asset names only. An asset belongs to at most one subregister, and the asset records the subregister.
      assetIds: assets.filter(asset => asset.subregisterId === sub.id).map(asset => asset.id),
      memberCount: sub.usersNames.length,
    })),
  };
}

async function invitedScope(register, sub, signal) {
  const path = `/registers/${register.id}/subregisters/${sub.id}`;
  const [assets, members] = await Promise.all([
    everything(`${path}/assets`, { includeArchived: true }, signal),
    everything(`${path}/memberships`, {}, signal),
  ]);
  const own = members.find(member => String(member.user.id) === currentUser?.id);
  return {
    id: String(sub.id), registerId: String(register.id), registerName: register.name, name: sub.subWorkspaceName,
    assetIds: assets.map(asset => asset.id), memberCount: sub.usersNames.length, role: memberRoles[own?.role] ?? 'guest',
  };
}

const login = ({ email, password }) => asUnauthorized(
  async () => openSession(await http('/auth/login', { method: 'POST', body: { gmail: email, password }, auth: false, credentials: 'include' })),
  'INVALID_CREDENTIALS', 'Невалиден имейл или парола.');

export const aspnet = {
  auth: {
    login,
    async register({ name, email, password }) {
      try {
        await http('/auth/register', { method: 'POST', body: { username: name, email, password }, auth: false });
      } catch (error) {
        if (error.fields.username) error.fields = { ...error.fields, name: error.fields.username };
        throw error;
      }
      // The backend creates the account but opens no session, so the new account logs in with the same details.
      return login({ email, password });
    },
    refresh: () => asUnauthorized(
      async () => openSession(await http('/auth/refresh', { method: 'POST', auth: false, credentials: 'include' })),
      'LOGIN_REQUIRED', 'Необходим е вход в профил.'),
    async logout() {
      await http('/auth/logout', { method: 'POST', credentials: 'include' });
      clearAccessToken();
      currentUser = null;
    },
  },

  registers: {
    // The backend lists every register of the user. The registers where the user is only a member come through sharing.invited.
    async list(_params, signal) {
      const owned = (await backendRegisters(signal)).filter(register => register.role === 'Admin');
      return onePage(await Promise.all(owned.map(register => ownedRegister(register.id, signal))));
    },
    async create(body) {
      await http('/registers', { method: 'POST', body });
      // The answer does not contain the new ID. The backend lists the newest register first.
      const { items } = await http('/registers', { params: { page: 1, pageSize: 5 } });
      const created = items.find(register => register.role === 'Admin' && register.name === body.name) ?? items[0];
      return ownedRegister(created.id);
    },
    async update(id, body) {
      await http(`/registers/${id}`, { method: 'PATCH', body: { workspaceName: body.name, description: body.description } });
      return ownedRegister(id);
    },
    remove: id => http(`/registers/${id}`, { method: 'DELETE' }),
  },

  subregisters: {
    async create(registerId, body) {
      const sub = await http(`/registers/${registerId}/subregisters`, { method: 'POST', params: { name: body.name } });
      return { id: String(sub.id), registerId: String(sub.registerId), name: sub.subWorkspaceName, assetIds: [], memberCount: 0, role: 'owner' };
    },
    async update(registerId, id, body) {
      if (body.assetIds) {
        // The backend adds the listed assets but ignores the assets that are not in the list. Without this check, a removal would seem to be saved.
        const assets = await everything(`/registers/${registerId}/assets`, { includeArchived: true });
        if (assets.some(asset => String(asset.subregisterId) === id && !body.assetIds.includes(asset.id))) throw unsupported('премахване на активи от подрегистър');
      }
      await http(`/registers/${registerId}/subregisters/${id}`, { method: 'PATCH', body });
      return null;
    },
    async remove(registerId, id) {
      const answer = await http(`/registers/${registerId}/subregisters/${id}`, { method: 'DELETE' });
      // The backend answers 200 even when the delete fails, with a text that starts with "error:".
      if (String(answer).startsWith('error:')) throw new ApiError(500, { code: 'DELETE_FAILED', message: 'Подрегистърът не беше изтрит. Опитайте отново.' });
      return null;
    },
  },

  assets: {
    async list(registerId, { subregisterId, search, status, ...rest }, signal) {
      const path = subregisterId ? `/registers/${registerId}/subregisters/${subregisterId}/assets` : `/registers/${registerId}/assets`;
      // The backend searches in asset names only.
      const result = await http(path, { params: { ...rest, name: search, assetStatus: backendStatuses[status] }, signal });
      return { ...result, items: result.items.map(toAsset) };
    },
    get: async (registerId, id, _params, signal) => toAsset(await http(`/registers/${registerId}/assets/${id}`, { signal })),
    async create(registerId, body) {
      const created = await http(`/registers/${registerId}/assets`, { method: 'POST', body: toBackendAsset(body, registerId) });
      // The backend ignores the custodian in the body and saves the name of the user who creates the asset. A second call saves the chosen custodian.
      if (!body.custodian || body.custodian === created.custodian) return toAsset(created);
      return toAsset(await http(`/registers/${registerId}/assets/${created.id}`, { method: 'PATCH', body: { custodian: body.custodian } }));
    },
    update: async (registerId, id, body) => toAsset(await http(`/registers/${registerId}/assets/${id}`, { method: 'PATCH', body: toBackendAsset(body, registerId) })),
    archive: async (registerId, id) => toAsset(await http(`/registers/${registerId}/assets/${id}`, { method: 'DELETE' })),
  },

  history: {
    // The backend gives no event time and no subregister, so a subregister shows the history of its whole register.
    async list(registerId, { page, pageSize }, signal) {
      const result = await http(`/registers/history/${registerId}`, { params: { page, pageSize }, signal });
      return {
        ...result,
        items: result.items.map(event => ({ id: String(event.id), registerId: String(registerId), title: event.title, details: event.description, actor: toUser(event.userDto), at: null })),
      };
    },
  },

  sharing: {
    async invited(_params, signal) {
      const memberOf = (await backendRegisters(signal)).filter(register => register.role !== 'Admin');
      const scopes = await Promise.all(memberOf.map(async register => {
        const subs = await http(`/registers/${register.id}/subregisters`, { signal });
        return Promise.all(subs.map(sub => invitedScope(register, sub, signal)));
      }));
      return onePage(scopes.flat());
    },
    // The backend keeps no list of links, so the dialog shows only the link that it has just created.
    invitations: async () => onePage([]),
    async invite(registerId, subregisterId, { role }) {
      // The backend ignores the chosen expiry date. Each link is valid for Jwt:ExpirationInMinutes, the lifetime of an access token.
      const invite = await http(`/registers/${registerId}/subregisters/${subregisterId}/invitations`, { method: 'POST', params: { subWorkspaceRole: backendRoles[role] } });
      return { id: String(invite.id), registerId: String(registerId), subregisterId: String(subregisterId), role, token: invite.token, expiresAt: utc(invite.expiresAt), revokedAt: null };
    },
    revoke: async () => { throw unsupported('отмяна на покани'); },
    async accept(token) {
      await http('/registers/subregister/accept-invite', { params: { token } });
      // The answer does not name the subregister. The token is a JWT, and its payload contains both IDs.
      const claims = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      return { id: claims.SubWorkspaceId, registerId: claims.WorkspaceId };
    },
    async members(registerId, subregisterId, params, signal) {
      const result = await http(`/registers/${registerId}/subregisters/${subregisterId}/memberships`, { params, signal });
      return { ...result, items: result.items.map(member => ({ user: toUser(member.user), role: memberRoles[member.role], subregisterId: String(subregisterId) })) };
    },
    updateMember: async () => { throw unsupported('смяна на ролята на участник'); },
    removeMember: async () => { throw unsupported('премахване на участник'); },
  },

  requests: {
    // The backend sends only IDs, so the names come from the register, subregister and asset lists.
    async list(params, signal) {
      const [result, registers] = await Promise.all([http('/requests', { params, signal }), backendRegisters(signal)]);
      const loads = new Map();
      // Requests share these lists, so each list loads once. A list that fails to load leaves its names empty but does not fail the page.
      const once = (path, load) => {
        if (!loads.has(path)) loads.set(path, load().catch(() => []));
        return loads.get(path);
      };
      const items = await Promise.all(result.items.map(async request => {
        const register = registers.find(entry => String(entry.id) === request.registerId);
        const owner = register?.role === 'Admin';
        // The backend keeps the requests of a deleted subregister and sends an empty ID for it.
        const subregisterId = request.subregisterId || null;
        const subsPath = `/registers/${request.registerId}/subregisters`;
        // Only the administrator can list all assets of a register. A member can list only the assets of their subregister.
        const assetsPath = owner ? `/registers/${request.registerId}/assets` : subregisterId && `${subsPath}/${subregisterId}/assets`;
        const [subs, assets] = await Promise.all([
          once(subsPath, () => http(subsPath, { signal })),
          assetsPath ? once(assetsPath, () => everything(assetsPath, { includeArchived: true }, signal)) : [],
        ]);
        const sub = subs.find(entry => String(entry.id) === subregisterId);
        const asset = assets.find(entry => entry.id === request.assetId);
        return {
          id: request.id, registerId: request.registerId, subregisterId, assetId: request.assetId,
          kind: request.kind.toLowerCase(), note: request.note ?? '', location: request.location ?? '', quantity: request.quantity ?? null, originalLocation: request.originalLocation ?? '',
          originalStatus: assetStatuses[request.originalStatus], status: request.changeRequestStatus, reason: request.reason ?? '',
          createdAt: utc(request.createdAt), decidedAt: utc(request.decidedAt),
          register: { id: request.registerId, name: register?.name ?? '' },
          subregister: subregisterId ? { id: subregisterId, name: sub?.subWorkspaceName ?? '' } : null,
          asset: { id: request.assetId, name: asset?.name ?? `Актив ${request.assetId}`, inventoryNumber: asset?.inventoryNumber ?? '', unit: asset?.unit ?? '' },
          // A member sees only their own requests, so a request in a register that the user does not administer comes from this user.
          requester: owner ? { id: '', name: 'участник в подрегистъра', email: '' } : currentUser,
          decidedBy: null,
        };
      }));
      return { ...result, items };
    },
    create: (registerId, { subregisterId, assetId, kind, note, location, quantity }) =>
      http(`/registers/${registerId}/subregisters/${subregisterId}/changerequests/${assetId}`, { method: 'POST', params: { ChangeReuestType: backendKinds[kind] }, body: { note, location, quantity } }),
    decide: (id, { status, reason }, registerId) =>
      http(`/registers/${registerId}/requests/${id}`, { method: 'PATCH', params: { Answer: status === 'approved' ? 'Approved' : 'Rejected', Reason: reason } }),
  },
};
