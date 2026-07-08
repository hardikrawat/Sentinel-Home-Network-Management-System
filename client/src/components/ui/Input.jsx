import React from 'react';

const Input = ({ label, type = 'text', value, onChange, placeholder, className = '', error, ...props }) => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', width: '100%' }}>
      {label && <label style={{ fontSize: '13px', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.5px' }}>{label}</label>}
      <input
        type={type}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className={`nb-input ${className}`}
        {...props}
      />
      {error && <span style={{ color: 'var(--nb-pink)', fontSize: '12px', fontWeight: '700', textTransform: 'uppercase', marginTop: '2px' }}>{error}</span>}
    </div>
  );
};

const Select = ({ label, value, onChange, options = [], className = '', error, ...props }) => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', width: '100%' }}>
      {label && <label style={{ fontSize: '13px', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.5px' }}>{label}</label>}
      <select
        value={value}
        onChange={onChange}
        className={`nb-input nb-select ${className}`}
        {...props}
      >
        {options.map((opt) => (
          <option key={`${opt.value}`} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      {error && <span style={{ color: 'var(--nb-pink)', fontSize: '12px', fontWeight: '700', textTransform: 'uppercase', marginTop: '2px' }}>{error}</span>}
    </div>
  );
};

export { Input, Select };
export default Input;
