import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';

import { columnTitles, readAssetFile } from './assetFile.js';

const csv = lines => new File([lines.join('\n')], 'assets.csv');

describe('readAssetFile', () => {
  it('reads a Bulgarian CSV and reports bad rows with their line numbers', async () => {
    const file = csv([
      'Инвентарен номер;Наименование;Местоположение;Количество;Дата на придобиване;Статус',
      'INV-1;Стол;Каб. 1;2,5;05.11.2026 г.;',
      '',
      'inv-9;Маса;Каб. 2;1;;',
      'INV-1;Шкаф;Каб. 3;1;;',
      'INV-4;;Каб. 4;0;30.02.2026;Бракуван',
    ]);
    const rows = await readAssetFile(file, ['INV-9']);
    expect(rows.map(row => row.line)).toEqual([2, 4, 5, 6]);
    expect(rows[0]).toMatchObject({
      errors: [],
      asset: { inventoryNumber: 'INV-1', name: 'Стол', quantity: 2.5, acquiredOn: '2026-11-05', unit: 'бр.', status: 'Активен', custodian: '' },
    });
    expect(rows[1].errors).toEqual(['инвентарен номер „inv-9“ вече е зает']);
    expect(rows[2].errors).toEqual(['инвентарен номер „INV-1“ вече е зает']);
    expect(rows[3].errors).toHaveLength(4);
  });

  it('reads Excel dates and numbers', async () => {
    const sheet = XLSX.utils.aoa_to_sheet([columnTitles, ['INV-1', 'Стол', 'Каб. 1', '', 46331, 3, 'кг', 'За ремонт', '']]);
    const book = { SheetNames: ['Активи'], Sheets: { Активи: sheet } };
    const file = new File([XLSX.write(book, { bookType: 'xlsx', type: 'array' })], 'assets.xlsx');
    const [row] = await readAssetFile(file, []);
    expect(row).toMatchObject({ errors: [], asset: { acquiredOn: '2026-11-05', quantity: 3, unit: 'кг', status: 'За ремонт' } });
  });

  it('refuses a file without the required columns or rows', async () => {
    await expect(readAssetFile(csv(['Наименование;Количество', 'Стол;1']), [])).rejects.toThrow('Инвентарен номер, Местоположение');
    await expect(readAssetFile(csv([columnTitles.join(';')]), [])).rejects.toThrow('няма редове');
  });
});
