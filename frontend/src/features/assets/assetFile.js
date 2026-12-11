// Export and import use the same headings, so an exported file can be edited and imported again.
// The limits are the strictest ones that the ASP.NET validators use, so the server does not refuse a row for its length.
const columns = [
  { key: 'inventoryNumber', title: 'Инвентарен номер', required: true, max: 50 },
  { key: 'name', title: 'Наименование', required: true, max: 100 },
  { key: 'location', title: 'Местоположение', required: true, max: 100 },
  { key: 'custodian', title: 'Отговорник', max: 100 },
  { key: 'acquiredOn', title: 'Дата на придобиване' },
  { key: 'quantity', title: 'Количество', required: true },
  { key: 'unit', title: 'Мярка', max: 12 },
  { key: 'status', title: 'Статус' },
  { key: 'sourceDocument', title: 'Документ основание', max: 200 },
];
export const columnTitles = columns.map(column => column.title);
export const requiredTitles = columns.filter(column => column.required).map(column => column.title);
// A new asset cannot start as "Бракуван". It gets that status only through an approved disposal request.
const importStatuses = ['Активен', 'За ремонт'];

// SheetJS is large, so the browser downloads it only when someone imports or exports.
const loadSheetJs = () => import('xlsx');

export async function writeAssetFile(assets, format, fileName) {
  const XLSX = await loadSheetJs();
  // Bulgarian Excel uses "," for decimals and ";" between CSV columns. A CSV with "2.5" would open as a date there.
  const cell = (asset, key) => (format === 'csv' && key === 'quantity' ? String(asset.quantity).replace('.', ',') : asset[key] ?? '');
  const sheet = XLSX.utils.aoa_to_sheet([columnTitles, ...assets.map(asset => columns.map(({ key }) => cell(asset, key)))]);
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, 'Активи');
  XLSX.writeFile(book, `${fileName.replace(/[\\/:*?"<>|]/g, '-')}.${format}`, { bookType: format, FS: ';' });
}

// Returns one entry per filled row: { line, asset, errors }. line is the row number that Excel shows.
export async function readAssetFile(file, takenInventoryNumbers) {
  const XLSX = await loadSheetJs();
  // CSV is read as text without conversion, so that "2,5" and "05.11.2026" reach the checks below unchanged.
  const book = file.name.toLowerCase().endsWith('.csv')
    ? XLSX.read(await file.text(), { type: 'string', raw: true })
    : XLSX.read(await file.arrayBuffer());
  const sheet = book.Sheets[book.SheetNames[0]];
  if (!sheet?.['!ref']) throw new Error('Файлът е празен.');
  const firstLine = XLSX.utils.decode_range(sheet['!ref']).s.r + 1;
  const [header, ...body] = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '', blankrows: true });

  const titles = header.map(title => String(title).trim().toLowerCase());
  const missing = requiredTitles.filter(title => !titles.includes(title.toLowerCase()));
  if (missing.length) throw new Error(`Във файла липсват колоните: ${missing.join(', ')}.`);

  // The database compares inventory numbers without regard to letter case.
  const taken = new Set(takenInventoryNumbers.map(number => number.toLowerCase()));
  const rows = [];
  body.forEach((cells, index) => {
    if (!cells.some(value => String(value).trim())) return;
    const cell = key => cells[titles.indexOf(columns.find(column => column.key === key).title.toLowerCase())];
    rows.push(readRow(cell, firstLine + index + 1, taken, XLSX));
  });
  if (!rows.length) throw new Error('Файлът няма редове с активи.');
  return rows;
}

function readRow(cell, line, taken, XLSX) {
  const text = key => String(cell(key) ?? '').trim();
  const errors = [];
  for (const { key, title, required, max } of columns) {
    if (required && !text(key)) errors.push(`липсва „${title}“`);
    if (max && text(key).length > max) errors.push(`„${title}“ е по-дълго от ${max} знака`);
  }

  const inventoryNumber = text('inventoryNumber');
  if (inventoryNumber && taken.has(inventoryNumber.toLowerCase())) errors.push(`инвентарен номер „${inventoryNumber}“ вече е зает`);
  taken.add(inventoryNumber.toLowerCase());

  const quantity = typeof cell('quantity') === 'number' ? cell('quantity') : Number(text('quantity').replace(',', '.'));
  if (text('quantity') && !(quantity > 0)) errors.push('количеството трябва да е число, по-голямо от нула');

  const acquiredOn = readDate(cell('acquiredOn'), XLSX);
  if (acquiredOn === undefined) errors.push('датата трябва да е във вид 2026-11-05 или 05.11.2026');

  const status = text('status') || 'Активен';
  if (!importStatuses.includes(status)) errors.push(`статусът трябва да е ${importStatuses.map(entry => `„${entry}“`).join(' или ')}`);

  const asset = {
    name: text('name'), inventoryNumber, location: text('location'), custodian: text('custodian'), acquiredOn,
    unit: text('unit') || 'бр.', quantity, status, sourceDocument: text('sourceDocument'),
  };
  return { line, asset, errors };
}

// Returns "YYYY-MM-DD", null for an empty cell, or undefined for a value that is not a date.
function readDate(value, XLSX) {
  // Excel stores a date cell as a day count. parse_date_code reads it without a time zone, so the day cannot shift.
  if (typeof value === 'number') {
    const { y, m, d } = XLSX.SSF.parse_date_code(value);
    return isoDate(y, m, d);
  }
  const text = String(value ?? '').trim();
  if (!text) return null;
  const iso = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (iso) return isoDate(iso[1], iso[2], iso[3]);
  // Bulgarian Excel can save dates as "05.11.2026 г.", so text after the year is allowed.
  const bulgarian = text.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})/);
  if (bulgarian) return isoDate(bulgarian[3], bulgarian[2], bulgarian[1]);
  return undefined;
}

function isoDate(year, month, day) {
  const date = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  // Date moves 2026-02-30 to 2 March, so a date that changes on the way through does not exist.
  const parsed = new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(date) ? date : undefined;
}
