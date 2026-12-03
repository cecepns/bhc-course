import DatePicker, { registerLocale } from 'react-datepicker';
import { id as idLocale } from 'date-fns/locale/id';
import { Calendar } from 'lucide-react';
import 'react-datepicker/dist/react-datepicker.css';

registerLocale('id', idLocale);

function parseIsoDate(str) {
  if (!str) return null;
  const parts = String(str).slice(0, 10).split('-');
  if (parts.length !== 3) return null;
  const [y, m, d] = parts.map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

function toIsoDate(date) {
  if (!date || Number.isNaN(date.getTime())) return '';
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function AppDatePicker({
  value,
  onChange,
  placeholder = 'Pilih tanggal...',
  disabled = false,
  required = false,
  className = '',
  minDate,
  maxDate,
}) {
  const selected = parseIsoDate(value);

  return (
    <div className={`relative w-full ${className}`}>
      <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none z-10" />
      <DatePicker
        selected={selected}
        onChange={(date) => onChange?.(toIsoDate(date))}
        locale="id"
        dateFormat="dd MMM yyyy"
        placeholderText={placeholder}
        disabled={disabled}
        required={required}
        minDate={minDate ? parseIsoDate(minDate) : undefined}
        maxDate={maxDate ? parseIsoDate(maxDate) : undefined}
        showMonthDropdown
        showYearDropdown
        dropdownMode="select"
        portalId="datepicker-portal"
        wrapperClassName="w-full"
        className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-slate-200 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#7C1248]/20 focus:border-[#7C1248] transition-all disabled:bg-slate-50"
      />
    </div>
  );
}
