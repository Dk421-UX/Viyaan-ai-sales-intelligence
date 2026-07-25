import React from 'react';

export function ViyaanLogo({ size = 72, className = "" }) {
  return (
    <div style={{
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      height: size,
      width: 'auto',
      overflow: 'visible'
    }}>
      <img 
        src="/viyaan_logo.png" 
        alt="Viyaan AI" 
        className={className}
        style={{ 
          height: '100%',
          width: 'auto', 
          objectFit: 'contain',
          display: 'block',
          maxHeight: '100%'
        }} 
      />
    </div>
  );
}

export function NovaLogo({ height = 44, className = "" }) {
  return (
    <div style={{
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      height: height,
      width: 'auto',
      overflow: 'visible'
    }}>
      <img 
        src="/nova_logo.png" 
        alt="Workspace Brand" 
        className={className}
        style={{ 
          height: '100%', 
          width: 'auto', 
          objectFit: 'contain',
          display: 'block',
          maxHeight: '100%'
        }} 
      />
    </div>
  );
}
