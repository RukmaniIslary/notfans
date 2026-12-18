'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function HeroSearch() {
  const [q, setQ] = useState('');
  const router = useRouter();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (q.trim()) router.push(`/search?q=${encodeURIComponent(q.trim())}`);
  }

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', alignItems: 'center', maxWidth: 520, margin: '0 auto', gap: 0 }}>
      <div style={{ position: 'relative', flex: 1 }}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#888" strokeWidth="2.5"
          style={{ position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}>
          <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
        </svg>
        <input
          type="text"
          value={q}
          onChange={e => setQ(e.target.value)}
          placeholder="Search videos, models, categories..."
          style={{
            width: '100%',
            padding: '14px 16px 14px 44px',
            fontSize: 15,
            border: 'none',
            borderRadius: '12px 0 0 12px',
            outline: 'none',
            background: 'rgba(255,255,255,0.95)',
            color: '#111',
            boxSizing: 'border-box',
          }}
        />
      </div>
      <button type="submit" style={{
        padding: '14px 24px',
        background: 'linear-gradient(135deg, #EC4899, #8B5CF6)',
        color: '#fff',
        border: 'none',
        borderRadius: '0 12px 12px 0',
        fontSize: 15,
        fontWeight: 700,
        cursor: 'pointer',
        whiteSpace: 'nowrap',
      }}>
        Search
      </button>
    </form>
  );
}
