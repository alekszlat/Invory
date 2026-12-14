import FormDialog from '../../shared/ui/FormDialog.jsx';
import { assetCount, subregisterCount } from '../../shared/formatters.js';

export default function DeleteRegisterDialog({ register, onClose, onSave }) {
  return (
    <FormDialog
      title={`Изтриване на „${register.name}“`}
      description="Това действие не може да бъде отменено."
      submitLabel="Изтрий регистъра"
      destructive
      onClose={onClose}
      onSave={onSave}
    >
      <p className="leading-relaxed">
        Регистърът съдържа {assetCount(register.assetCount)} и {subregisterCount(register.subregisters.length)}.
        Те се изтриват заедно с него, както и архивираните активи, заявките и историята. Поканените профили губят достъп.
      </p>
    </FormDialog>
  );
}
