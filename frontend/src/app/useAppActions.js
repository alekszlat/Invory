import { useState } from 'react';

import { navigateTo, registerHref } from './navigation.js';

import { assetsApi } from '../api/assets.js';
import { queryClient } from '../api/query.js';
import { registersApi } from '../api/registers.js';
import { requestsApi } from '../api/requests.js';
import { sharingApi } from '../api/sharing.js';
import { subregistersApi } from '../api/subregisters.js';

// App owns the dialog, notice and error state because navigation and login also reset it, so the setters are passed in.
export function useAppActions({ userId, register, managed, subregister, invitedScope, setDialog, setNotice, setActionError }) {
  const [accepting, setAccepting] = useState(false);

  function reloadData() {
    queryClient.invalidateQueries({ queryKey: ['user', userId] });
  }
  function refreshed(message) {
    reloadData();
    setDialog(null);
    setNotice(message);
    setActionError('');
  }
  // The error is thrown again so that FormDialog stays open and shows it next to the form.
  async function action(callback, message) {
    setActionError('');
    try {
      const result = await callback();
      refreshed(message);
      return result;
    } catch (error) {
      setActionError(error.message);
      throw error;
    }
  }
  // A plain button has no FormDialog to catch the error, and action has already put it in actionError for the current view.
  async function buttonAction(callback, message) {
    try { await action(callback, message); } catch { /* The current view shows the error. */ }
  }

  // The list takes a moment to load again. Until then, a deleted record must not stay on the screen as a working link.
  function updateOwned(change) {
    queryClient.setQueryData(['user', userId, 'registers', {}], owned => owned && change(owned));
  }

  async function accept(token) {
    setAccepting(true);
    setActionError('');
    try {
      const scope = await sharingApi.accept(token);
      refreshed('Поканата е приета.');
      navigateTo(`invited/${scope.registerId}/${scope.id}`);
    } catch (error) {
      setActionError(error.message);
    } finally {
      setAccepting(false);
    }
  }
  async function saveRegister(values) {
    const saved = await action(() => registersApi.create({ name: values.name, description: values.description }), 'Регистърът е създаден.');
    navigateTo(registerHref(saved.id));
  }
  async function updateRegister(values) {
    await action(() => registersApi.update(register.id, { name: values.name, description: values.description }), 'Регистърът е обновен.');
  }
  async function deleteRegister() {
    await action(async () => {
      await registersApi.remove(register.id);
      navigateTo('');
      updateOwned(owned => owned.filter(entry => entry.id !== register.id));
    }, `Регистърът „${register.name}“ е изтрит.`);
  }
  async function saveAsset(values, existing) {
    // Form fields are text. The API expects a number for quantity and null for an empty date.
    const body = { ...values, quantity: Number(values.quantity), acquiredOn: values.acquiredOn || null };
    // FormDialog adds assetIds to every form, and the asset endpoints refuse fields that they do not know.
    delete body.assetIds;
    if (existing) await action(() => assetsApi.update(register.id, existing.id, body), 'Активът е обновен.');
    else await action(() => assetsApi.create(register.id, body), 'Активът е добавен в регистъра.');
  }
  async function archiveAsset(detail) {
    await buttonAction(() => assetsApi.archive(detail.registerId, detail.assetId), 'Активът е архивиран.');
  }
  async function saveSubregister(values) {
    const saved = await action(() => subregistersApi.create(managed.id, { name: values.name }), 'Подрегистърът е създаден.');
    navigateTo(`subregisters/${managed.id}/${saved.id}`);
  }
  async function renameSubregister(values) {
    await action(() => subregistersApi.update(managed.id, subregister.id, { name: values.name }), 'Подрегистърът е преименуван.');
  }
  async function deleteSubregister() {
    await action(async () => {
      await subregistersApi.remove(managed.id, subregister.id);
      navigateTo(`subregisters/${managed.id}`);
      updateOwned(owned => owned.map(entry => (entry.id === managed.id
        ? { ...entry, subregisters: entry.subregisters.filter(sub => sub.id !== subregister.id) }
        : entry)));
    }, `Подрегистърът „${subregister.name}“ е изтрит.`);
  }
  async function saveScope(values) {
    // Checkbox values are text, but asset IDs are integers in the API.
    const body = { assetIds: values.assetIds.map(Number) };
    await action(() => subregistersApi.update(managed.id, subregister.id, body), 'Обхватът на подрегистъра е запазен.');
  }
  async function observe(asset, values) {
    const body = { subregisterId: invitedScope.id, assetId: asset.id, kind: values.kind, note: values.note ?? '', location: values.location ?? '' };
    if (values.kind === 'disposal') body.quantity = Number(values.quantity);
    const message = values.kind === 'present' ? 'Проверката е записана в историята.' : 'Заявката е изпратена до администратора.';
    await action(() => requestsApi.create(invitedScope.registerId, body), message);
  }
  async function decide(request, status, values) {
    // The ASP.NET backend needs the register in the route, so the register ID goes as a third argument.
    await action(() => requestsApi.decide(request.id, { status, reason: values.reason ?? '' }, request.registerId), 'Решението е записано.');
  }
  async function updateMember(id, role) {
    await buttonAction(() => sharingApi.updateMember(managed.id, subregister.id, id, { role }), 'Ролята е обновена.');
  }
  async function removeMember(id) {
    await buttonAction(() => sharingApi.removeMember(managed.id, subregister.id, id), 'Достъпът е премахнат.');
  }

  return {
    accepting, reloadData, accept, saveRegister, updateRegister, deleteRegister, saveAsset, archiveAsset,
    saveSubregister, renameSubregister, deleteSubregister, saveScope, observe, decide, updateMember, removeMember,
  };
}
