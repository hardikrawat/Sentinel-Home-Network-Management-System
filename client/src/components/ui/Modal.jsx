import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import Button from './Button';

const Modal = ({ isOpen, onClose, title, children, footer, className = '', size = 'md' }) => {
  
  // F31: Lock body scroll while modal is open to prevent background scroll
  useEffect(() => {
    if (isOpen) {
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => { document.body.style.overflow = prevOverflow; };
    }
  }, [isOpen]);

  // Close on Escape key press
  useEffect(() => {
    const handleEscape = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const widthStyle = size === 'sm' ? '400px' : size === 'lg' ? '800px' : '550px';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(26, 26, 46, 0.6)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
        padding: '20px'
      }}
      onClick={onClose}
    >
      <div 
        className={`nb-card fade-in ${className}`}
        style={{
          width: '100%',
          maxWidth: widthStyle,
          backgroundColor: '#FFFFFF',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          padding: 0,
          overflow: 'hidden'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div 
          style={{
            padding: '20px 24px',
            borderBottom: 'var(--nb-border-width) solid var(--nb-border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: 'var(--nb-yellow)'
          }}
        >
          <h3 style={{ fontSize: '20px', fontWeight: '800', textTransform: 'uppercase' }}>{title}</h3>
          <Button 
            onClick={onClose} 
            variant="ghost" 
            size="sm"
            style={{ 
              padding: '6px', 
              boxShadow: 'none', 
              border: '2px solid var(--nb-border)', 
              borderRadius: '6px',
              background: '#FFFFFF'
            }}
          >
            <X size={18} />
          </Button>
        </div>

        {/* Modal Content */}
        <div 
          style={{
            padding: '24px',
            overflowY: 'auto',
            flex: 1
          }}
        >
          {children}
        </div>

        {/* Modal Footer */}
        {footer && (
          <div 
            style={{
              padding: '16px 24px',
              borderTop: '2px solid var(--nb-border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-end',
              gap: '12px',
              background: 'var(--nb-bg)'
            }}
          >
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

export default Modal;
