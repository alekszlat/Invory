import { ClipboardList, Download, Plus, Trash2, Upload } from 'lucide-react';
import { useEffect, useState } from 'react';

import { CountBadge } from '../../shared/ui/Badge.jsx';
import Button from '../../shared/ui/Button.jsx';
import EmptyState from '../../shared/ui/EmptyState.jsx';
import { Alert, Loading } from '../../shared/ui/Feedback.jsx';
import PageHeader from '../../shared/ui/PageHeader.jsx';
import { assetCount } from '../../shared/formatters.js';
import { roleLabels } from '../../shared/labels.js';

import { allPages } from '../../api/client.js';
import { assetsApi } from '../../api/assets.js';
import { useApiQuery } from '../../api/query.js';

import { writeAssetFile } from './assetFile.js';
import AssetFilters from './AssetFilters.jsx';
import AssetTable from './AssetTable.jsx';

function Pagination({ page, totalPages, onChange }) {
  return (
    <nav aria-label="Страници с активи" className="mt-4 flex flex-wrap items-center justify-end gap-2 text-sm">
      <Button variant="secondary" disabled={page === 1} onClick={() => onChange(page - 1)}>Предишна</Button>
      <span className="px-2 text-ink-muted tabular-nums">Страница {page} от {totalPages}</span>
      <Button variant="secondary" disabled={page >= totalPages} onClick={() => onChange(page + 1)}>Следваща</Button>
    </nav>
  );
}

function ExportBar({ pageIds, selectedIds, onSelect, onClear, onExport, exporting }) {
  const wholePage = pageIds.length > 0 && pageIds.every(id => selectedIds.has(id));
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <div className="flex flex-wrap items-center gap-x-4 text-sm">
        <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 font-semibold">
          <input type="checkbox" className="size-4.5 cursor-pointer accent-primary" checked={wholePage} disabled={!pageIds.length}
            onChange={event => onSelect(pageIds, event.target.checked)} />
          Избери страницата
        </label>
        {selectedIds.size > 0 ? (
          <>
            <span className="tabular-nums">Избрани: {selectedIds.size}</span>
            <button type="button" onClick={onClear} className="min-h-11 cursor-pointer font-semibold text-accent underline underline-offset-4">Изчисти избора</button>
          </>
        ) : <span className="text-ink-muted">Без избор се изтеглят всички активи от търсенето.</span>}
      </div>
      <div className="flex gap-2">
        <Button variant="secondary" disabled={exporting} onClick={() => onExport('csv')}><Download size={17} aria-hidden="true" />CSV</Button>
        <Button variant="secondary" disabled={exporting} onClick={() => onExport('xlsx')}><Download size={17} aria-hidden="true" />Excel</Button>
      </div>
    </div>
  );
}

export default function RegisterView({
  register, registerId, subregisterId, userId, onAdd, onImport, onDelete, onOpen, badge = roleLabels.owner, extraActions, assetActions,
}) {
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');
  const filters = { subregisterId, search: appliedSearch, status, page, pageSize: 20 };

  // Waits for a pause in typing, so that a search costs one server call rather than one per letter.
  useEffect(() => {
    const timer = setTimeout(() => { setAppliedSearch(search.trim()); setPage(1); }, 300);
    return () => clearTimeout(timer);
  }, [search]);
  const query = useApiQuery(userId, `assets:${registerId}`, filters, signal => assetsApi.list(registerId, filters, signal));
  const count = register.assetCount;
  const totalPages = query.data?.pagination.totalPages ?? 0;

  function changeStatus(value) {
    setStatus(value);
    setPage(1);
  }

  function select(ids, checked) {
    setSelectedIds(previous => {
      const next = new Set(previous);
      for (const id of ids) {
        if (checked) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  }

  async function exportAssets(format) {
    setExporting(true);
    setExportError('');
    try {
      // A chosen asset stays chosen when the search changes, so with a selection the whole scope is loaded and then filtered.
      const scope = selectedIds.size ? { subregisterId } : { subregisterId, search: appliedSearch, status };
      const assets = await allPages((params, signal) => assetsApi.list(registerId, params, signal), scope);
      await writeAssetFile(selectedIds.size ? assets.filter(asset => selectedIds.has(asset.id)) : assets, format, `Активи - ${register.name}`);
    } catch (error) {
      setExportError(error.message);
    } finally {
      setExporting(false);
    }
  }

  function renderAssets() {
    if (query.isPending) return <Loading>Зареждане на активи…</Loading>;
    if (!count) {
      return (
        <EmptyState icon={ClipboardList} title="Регистърът все още е празен"
          description={onAdd ? 'Добавете първия актив. Инвентарният му номер ще го отличава от останалите записи в регистъра.' : 'В този обхват все още няма активи.'}
          actionLabel="Добави първия актив" onAction={onAdd} />
      );
    }
    const assets = query.data?.items ?? [];
    return (
      <>
        <ExportBar pageIds={assets.map(asset => asset.id)} selectedIds={selectedIds} onSelect={select} onClear={() => setSelectedIds(new Set())}
          onExport={exportAssets} exporting={exporting} />
        {exportError && <Alert className="mb-3">{exportError}</Alert>}
        <AssetTable assets={assets} onOpen={onOpen} assetActions={assetActions} selectedIds={selectedIds} onSelect={select} />
        {totalPages > 1 && <Pagination page={page} totalPages={totalPages} onChange={setPage} />}
      </>
    );
  }

  return (
    <>
      <PageHeader title={register.name} badge={badge} description={register.description}>
        {extraActions}
        {onImport && (
          <Button variant="secondary" onClick={onImport}>
            <Upload size={17} aria-hidden="true" />
            Импорт
          </Button>
        )}
        {onAdd && (
          <Button onClick={onAdd}>
            <Plus size={17} aria-hidden="true" />
            Добави актив
          </Button>
        )}
        {onDelete && (
          <Button variant="danger" onClick={onDelete}>
            <Trash2 size={17} aria-hidden="true" />
            Изтрий регистъра
          </Button>
        )}
      </PageHeader>
      <section aria-labelledby="assets-title">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <h2 id="assets-title" className="text-xl font-bold tracking-tight">Активи</h2>
            <CountBadge label={assetCount(count)}>{count}</CountBadge>
          </div>
          {count > 0 && <AssetFilters search={search} status={status} onSearchChange={setSearch} onStatusChange={changeStatus} />}
        </div>
        {query.error && <Alert className="mb-4">{query.error.message}</Alert>}
        {renderAssets()}
      </section>
    </>
  );
}
