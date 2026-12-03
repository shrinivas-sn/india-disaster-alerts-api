import React from 'react';
import { SEVERITY_SCALE } from '../content/site';

export default function StatusBadge({ severity }) {
  const match =
    SEVERITY_SCALE.find((s) => s.name.toLowerCase() === String(severity || '').toLowerCase()) ||
    SEVERITY_SCALE[SEVERITY_SCALE.length - 1];
  return (
    <span className="severity-badge" style={{ backgroundColor: match.color, color: '#FFFFFF' }}>
      {match.name}
    </span>
  );
}
