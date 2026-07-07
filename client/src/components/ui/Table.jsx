import React from 'react';

const Table = ({ headers = [], data = [], renderRow, className = '', containerClassName = '' }) => {
  return (
    <div className={`nb-table-container ${containerClassName}`}>
      <table className={`nb-table ${className}`}>
        <thead>
          <tr>
            {headers.map((header, idx) => (
              <th key={idx}>{header}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.length > 0 ? (
            data.map((row, idx) => renderRow(row, idx))
          ) : (
            <tr>
              <td 
                colSpan={headers.length} 
                style={{ textAlign: 'center', padding: '32px', color: 'var(--nb-text-light)', fontWeight: 'bold' }}
              >
                NO DATA FOUND
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
};

export default Table;
