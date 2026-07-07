import React from 'react';

const Button = ({ children, onClick, variant = 'primary', size = 'md', className = '', type = 'button', disabled = false, icon }) => {
  // Mapping variants to neubrutalism class styles
  const variantClasses = {
    primary: 'nb-btn-primary',
    danger: 'nb-btn-danger',
    success: 'nb-btn-success',
    info: 'nb-btn-info',
    secondary: 'nb-btn-secondary',
    ghost: ''
  };

  const selectedVariantClass = variantClasses[variant] || '';
  
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`nb-btn ${selectedVariantClass} ${className}`}
      style={{
        padding: size === 'sm' ? '6px 12px' : size === 'lg' ? '12px 24px' : '10px 18px',
        fontSize: size === 'sm' ? '12px' : '14px',
        opacity: disabled ? 0.6 : 1,
        cursor: disabled ? 'not-allowed' : 'pointer'
      }}
    >
      {icon && <span style={{ display: 'inline-flex', alignItems: 'center' }}>{icon}</span>}
      {children}
    </button>
  );
};

export default Button;
