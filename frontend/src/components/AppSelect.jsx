import { useEffect, useMemo, useRef, useState } from 'react';
import Select from 'react-select';
import AsyncSelect from 'react-select/async';
import { requestGet } from '@/utils/request';

const baseStyles = {
  control: (provided, state) => ({
    ...provided,
    minHeight: '38px',
    borderRadius: '0.75rem',
    borderColor: state.isFocused ? '#EA580C' : '#E2E8F0',
    boxShadow: state.isFocused ? '0 0 0 2px rgba(234, 88, 12, 0.16)' : 'none',
    backgroundColor: state.isDisabled ? '#F8FAFC' : '#FFFFFF',
    fontSize: '0.875rem',
    '&:hover': {
      borderColor: state.isFocused ? '#EA580C' : '#CBD5E1',
    },
  }),
  valueContainer: (provided) => ({
    ...provided,
    padding: '2px 10px',
  }),
  input: (provided) => ({
    ...provided,
    margin: 0,
    padding: 0,
    color: '#1E293B',
  }),
  placeholder: (provided) => ({
    ...provided,
    color: '#94A3B8',
    fontSize: '0.875rem',
  }),
  singleValue: (provided) => ({
    ...provided,
    color: '#1E293B',
    fontWeight: 500,
  }),
  menu: (provided) => ({
    ...provided,
    borderRadius: '0.75rem',
    border: '1px solid #E2E8F0',
    boxShadow: '0 10px 25px -5px rgba(15, 23, 42, 0.12)',
    overflow: 'hidden',
    zIndex: 9999,
  }),
  menuPortal: (provided) => ({
    ...provided,
    zIndex: 9999,
  }),
  option: (provided, state) => ({
    ...provided,
    fontSize: '0.875rem',
    padding: '8px 12px',
    cursor: state.isDisabled ? 'not-allowed' : 'pointer',
    backgroundColor: state.isSelected
      ? '#EA580C'
      : state.isFocused
      ? '#FFFBEB'
      : '#FFFFFF',
    color: state.isSelected
      ? '#FFFFFF'
      : state.isDisabled
      ? '#94A3B8'
      : '#1E293B',
  }),
  indicatorSeparator: () => ({ display: 'none' }),
  dropdownIndicator: (provided) => ({
    ...provided,
    padding: '6px 8px',
    color: '#64748B',
  }),
  clearIndicator: (provided) => ({
    ...provided,
    padding: '6px 4px',
    color: '#94A3B8',
  }),
};

export function AppSelect({
  options = [],
  value,
  onChange,
  placeholder = 'Pilih...',
  isMulti = false,
  isClearable = false,
  isDisabled = false,
  isSearchable = true,
  menuPlacement = 'auto',
  className = '',
}) {
  const selectedOption = useMemo(() => {
    if (isMulti) {
      const vals = Array.isArray(value) ? value.map(String) : [];
      return options.filter((opt) => vals.includes(String(opt.value)));
    }
    return options.find((opt) => String(opt.value) === String(value ?? '')) || null;
  }, [options, value, isMulti]);

  return (
    <Select
      className={className}
      options={options}
      value={selectedOption}
      onChange={(opt) => {
        if (isMulti) {
          const list = Array.isArray(opt) ? opt : [];
          onChange?.(list.map((o) => o.value), list);
          return;
        }
        onChange?.(opt ? opt.value : '', opt || null);
      }}
      placeholder={placeholder}
      isMulti={isMulti}
      isClearable={isClearable}
      isDisabled={isDisabled}
      isSearchable={isSearchable}
      menuPlacement={menuPlacement}
      menuPortalTarget={typeof document !== 'undefined' ? document.body : null}
      styles={baseStyles}
      noOptionsMessage={() => 'Tidak ada pilihan'}
    />
  );
}

export function AsyncApiSelect({
  endpoint,
  params = {},
  mapOption,
  value,
  selectedLabel = '',
  onChange,
  placeholder = 'Ketik untuk mencari...',
  isClearable = true,
  isDisabled = false,
  menuPlacement = 'auto',
  className = '',
}) {
  const [defaultOptions, setDefaultOptions] = useState([]);
  const timerRef = useRef(null);
  const paramsKey = JSON.stringify(params);

  useEffect(() => {
    let active = true;
    const fetchInitial = async () => {
      try {
        const res = await requestGet(endpoint, { ...params, page: 1, limit: 25 });
        if (!active) return;
        const mapped = (res.data || []).map(mapOption);
        setDefaultOptions(mapped);
      } catch {
        // Ignore initial error
      }
    };
    fetchInitial();
    return () => {
      active = false;
    };
  }, [endpoint, paramsKey]);

  const loadOptions = (inputValue) =>
    new Promise((resolve) => {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(async () => {
        try {
          const res = await requestGet(endpoint, {
            ...params,
            search: inputValue || '',
            page: 1,
            limit: 25,
          });
          resolve((res.data || []).map(mapOption));
        } catch {
          resolve([]);
        }
      }, 300);
    });

  const selectedOption = useMemo(() => {
    if (value === undefined || value === null || value === '') return null;
    const found = defaultOptions.find((opt) => String(opt.value) === String(value));
    if (found) return found;
    return {
      value,
      label: selectedLabel || `#${value}`,
      data: null,
    };
  }, [value, selectedLabel, defaultOptions]);

  return (
    <AsyncSelect
      className={className}
      cacheOptions
      defaultOptions={defaultOptions}
      loadOptions={loadOptions}
      value={selectedOption}
      onChange={(opt) => onChange?.(opt ? opt.value : '', opt?.data || null, opt || null)}
      placeholder={placeholder}
      isClearable={isClearable}
      isDisabled={isDisabled}
      menuPlacement={menuPlacement}
      menuPortalTarget={typeof document !== 'undefined' ? document.body : null}
      styles={baseStyles}
      loadingMessage={() => 'Mencari...'}
      noOptionsMessage={() => 'Data tidak ditemukan'}
    />
  );
}
