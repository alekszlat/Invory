import { useState } from 'react';

import { quantity } from '../../shared/formatters.js';
import { Field, Input, Select, Textarea } from '../../shared/ui/FormControls.jsx';
import FormDialog from '../../shared/ui/FormDialog.jsx';

export function ObservationDialog({ asset, disposal, onClose, onSave }) {
  const [kind, setKind] = useState(disposal ? 'disposal' : 'present');
  // The server keeps two decimal places. Pieces are whole, and min is also the base that step counts from.
  const step = asset.unit === 'бр.' ? 1 : 0.01;

  return (
    <FormDialog
      title={disposal ? 'Предложи бракуване' : 'Проверка на актив'}
      description={`${asset.name} · ${asset.inventoryNumber}`}
      submitLabel={kind === 'present' ? 'Запази проверката' : 'Подай заявка'}
      onClose={onClose}
      onSave={onSave}
    >
      <div className="grid gap-4">
        {disposal ? <input type="hidden" name="kind" value="disposal" /> : (
          <Field label="Резултат от проверката">
            <Select name="kind" value={kind} onChange={event => setKind(event.target.value)} data-initial-focus>
              <option value="present">Наличен по опис</option>
              <option value="missing">Липсващ</option>
              <option value="location">Променено местоположение</option>
            </Select>
          </Field>
        )}
        {kind === 'location' && (
          <Field label="Установено местоположение">
            <Input name="location" required maxLength={120} placeholder={`По опис: ${asset.location}`} />
          </Field>
        )}
        {disposal && (
          <Field label={`Количество за бракуване (налично: ${quantity.format(asset.quantity)} ${asset.unit})`}>
            <Input name="quantity" type="number" required min={step} max={asset.quantity} step={step} defaultValue={asset.quantity} />
            <span className="font-normal text-ink-muted">Ако бракувате цялото количество, целият актив става „Бракуван“.</span>
          </Field>
        )}
        {kind !== 'present' && (
          <Field label="Причина или описание">
            <Textarea name="note" required maxLength={500} rows={3} data-initial-focus={disposal ? '' : undefined} />
          </Field>
        )}
      </div>
    </FormDialog>
  );
}

export function DecisionDialog({ approve, description, onClose, onSave }) {
  return (
    <FormDialog
      title={approve ? 'Одобри заявката' : 'Отхвърли заявката'}
      description={description}
      submitLabel={approve ? 'Потвърди одобрението' : 'Потвърди отказа'}
      onClose={onClose}
      onSave={onSave}
    >
      {approve ? <p className="text-ink-muted">Решението ще се запише в историята на регистъра.</p> : (
        <Field label="Причина за отказа">
          <Textarea name="reason" required maxLength={500} rows={3} data-initial-focus />
        </Field>
      )}
    </FormDialog>
  );
}
