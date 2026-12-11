import { useState } from 'react';

import Button from '../../shared/ui/Button.jsx';
import Dialog from '../../shared/ui/Dialog.jsx';
import { Alert, Loading } from '../../shared/ui/Feedback.jsx';
import { Field, Input } from '../../shared/ui/FormControls.jsx';
import { assetCount } from '../../shared/formatters.js';

import { allPages } from '../../api/client.js';
import { assetsApi } from '../../api/assets.js';

import { columnTitles, readAssetFile, requiredTitles } from './assetFile.js';

function LineList({ items }) {
  return (
    <ul className="grid max-h-60 gap-1.5 overflow-y-auto rounded-control border border-line p-3 text-sm wrap-anywhere">
      {items.map(item => <li key={item.line}><strong>Ред {item.line}:</strong> {item.message}</li>)}
    </ul>
  );
}

export default function ImportDialog({ registerId, registerName, onClose, onImported }) {
  const [rows, setRows] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const ready = rows?.filter(row => !row.errors.length) ?? [];
  const skipped = rows?.filter(row => row.errors.length).map(row => ({ line: row.line, message: row.errors.join('; ') })) ?? [];

  async function chooseFile(event) {
    const file = event.target.files[0];
    setRows(null);
    setError('');
    if (!file) return;
    setPending(true);
    try {
      // Archived assets keep their inventory numbers, so they are loaded too.
      const existing = await allPages((params, signal) => assetsApi.list(registerId, params, signal), { includeArchived: true });
      setRows(await readAssetFile(file, existing.map(asset => asset.inventoryNumber)));
    } catch (readError) {
      setError(readError.message);
    } finally {
      setPending(false);
    }
  }

  // Rows are sent one at a time, so a row that the server refuses does not stop the others.
  async function importRows() {
    setPending(true);
    const failed = [];
    for (const row of ready) {
      try {
        await assetsApi.create(registerId, row.asset);
      } catch (createError) {
        failed.push({ line: row.line, message: createError.message });
      }
    }
    setResult({ added: ready.length - failed.length, failed });
    setPending(false);
    onImported();
  }

  return (
    <Dialog title="Импорт на активи" description={`Регистър: ${registerName}`} onClose={onClose} pending={pending}>
      <div className="grid gap-4 p-5 sm:p-6">
        {result ? (
          <>
            <p>Добавени: <strong>{assetCount(result.added)}</strong>.</p>
            {result.failed.length > 0 && <><p>Сървърът отказа тези редове:</p><LineList items={result.failed} /></>}
          </>
        ) : (
          <>
            <p className="text-sm leading-relaxed text-ink-muted">
              Изберете CSV или Excel файл. Първият ред съдържа заглавията на колоните: {columnTitles.join(', ')}.
              Задължителни са {requiredTitles.join(', ')}. Файл, изтеглен с бутоните CSV или Excel, има точно тези колони.
            </p>
            <Field label="Файл">
              <Input type="file" accept=".csv,.xlsx,.xls" onChange={chooseFile} disabled={pending} data-initial-focus />
            </Field>
            {pending && <Loading>{rows ? 'Импортиране…' : 'Проверка на файла…'}</Loading>}
            {rows && <p>Готови за импорт: <strong>{ready.length}</strong> от {rows.length} реда.</p>}
            {skipped.length > 0 && <><p>Тези редове ще бъдат пропуснати:</p><LineList items={skipped} /></>}
          </>
        )}
        {error && <Alert>{error}</Alert>}
      </div>
      <div className="sticky bottom-0 flex flex-wrap justify-end gap-2 border-t border-line bg-surface-muted px-5 py-4 sm:px-6">
        {result ? <Button onClick={onClose}>Затвори</Button> : (
          <>
            <Button variant="secondary" onClick={onClose} disabled={pending}>Отказ</Button>
            <Button onClick={importRows} disabled={pending || !ready.length}>Импортирай {assetCount(ready.length)}</Button>
          </>
        )}
      </div>
    </Dialog>
  );
}
