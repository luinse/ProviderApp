import React, { useState } from 'react';
import { Document } from '@medplum/react';
import { DiagnosticImagingRequestForm } from './forms/DiagnosticImagingRequestForm';
import type { JSX } from 'react';

export function OrderRequestPage(): JSX.Element {
  const [selectedForm, setSelectedForm] = useState('imaging');

  const buttons = [
    { key: 'imaging', label: '🩻 Diagnostic Imaging' },
    { key: 'lab', label: '🧪 Lab Order' },
    { key: 'referral', label: '📨 Referral' },
  ];

  return (
    <Document>
      <h1 style={{ fontSize: '1.5rem', marginBottom: '1rem' }}>Order Request</h1>

      <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem' }}>
        {buttons.map((btn) => (
          <button
            key={btn.key}
            onClick={() => setSelectedForm(btn.key)}
            style={{
              padding: '0.5rem 1rem',
              borderRadius: '5px',
              border: '1px solid #ccc',
              backgroundColor: selectedForm === btn.key ? '#007bff' : '#f9f9f9',
              color: selectedForm === btn.key ? '#fff' : '#000',
              cursor: 'pointer',
              fontWeight: selectedForm === btn.key ? 'bold' : 'normal',
            }}
          >
            {btn.label}
          </button>
        ))}
      </div>

      {selectedForm === 'imaging' && <DiagnosticImagingRequestForm />}
      {selectedForm === 'lab' && <p>🧪 Lab order form coming soon</p>}
      {selectedForm === 'referral' && <p>📨 Referral request form coming soon</p>}
    </Document>
  );
}
