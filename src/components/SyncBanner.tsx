import React, { useEffect, useState } from 'react';
import { RefreshCw, X, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { TierDiffChange } from '../types/maxroll';

interface SyncBannerProps {
  syncing: boolean;
  lastCheckedAt: number | null;
  offlineError: string | null;
  toastMessage: string | null;
  toastChanges: TierDiffChange[];
  toastIsError?: boolean;
  onDismissToast: () => void;
}

export function formatRelativeTime(ts: number | null): string {
  if (!ts) return 'sin revisar';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 10) return 'ahora mismo';
  if (diffSec < 60) return `hace ${diffSec}s`;
  const min = Math.floor(diffSec / 60);
  if (min < 60) return `hace ${min}m`;
  const hr = Math.floor(min / 60);
  return `hace ${hr}h`;
}

export const SyncStatusPill: React.FC<{
  syncing: boolean;
  lastCheckedAt: number | null;
  offlineError: string | null;
}> = React.memo(({ syncing, lastCheckedAt, offlineError }) => {
  const [, setTick] = useState(0);

  useEffect(() => {
    if (syncing || offlineError || !lastCheckedAt) return;
    const id = setInterval(() => setTick((t) => t + 1), 30_000);
    return () => clearInterval(id);
  }, [syncing, offlineError, lastCheckedAt]);

  if (syncing) {
    return (
      <div className="sync-pill checking" title="Consultando estado actual en Maxroll.gg">
        <RefreshCw size={13} className="spin" />
        <span>Revisando Maxroll...</span>
      </div>
    );
  }
  if (offlineError) {
    return (
      <div className="sync-pill offline" title={offlineError}>
        <span className="dot offline" />
        <span>Caché local · sin red</span>
      </div>
    );
  }
  return (
    <div className="sync-pill" title="Sincronizado con Maxroll.gg">
      <span className="dot" />
      <span>Al día · {formatRelativeTime(lastCheckedAt)}</span>
    </div>
  );
});

export const SyncToast: React.FC<{
  message: string | null;
  changes: TierDiffChange[];
  isError?: boolean;
  onDismiss: () => void;
}> = ({ message, changes, isError, onDismiss }) => {
  if (!message) return null;

  return (
    <div className={`sync-toast ${isError ? 'error' : ''}`}>
      <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
        {isError ? (
          <AlertTriangle size={17} color="#fcd34d" style={{ marginTop: 1, flexShrink: 0 }} />
        ) : (
          <CheckCircle2 size={17} color="#4ade80" style={{ marginTop: 1, flexShrink: 0 }} />
        )}
        <div>
          <div className="toast-title">{message}</div>
          {changes.length > 0 && (
            <div className="toast-changes">
              {changes.slice(0, 8).map((c, idx) => (
                <span key={idx} className="change-chip">
                  {c.buildName}:{' '}
                  {c.type === 'added' && `Nueva en Tier ${c.to}`}
                  {c.type === 'removed' && `Retirada (era ${c.from})`}
                  {c.type === 'tier_changed' && `Tier ${c.from} → ${c.to}`}
                  {c.type === 'trend_changed' && `Tendencia actualizada`}
                </span>
              ))}
              {changes.length > 8 && <span className="change-chip">+{changes.length - 8} más</span>}
            </div>
          )}
        </div>
      </div>
      <button className="btn btn-ghost" style={{ padding: 4 }} onClick={onDismiss} aria-label="Cerrar aviso">
        <X size={15} />
      </button>
    </div>
  );
};
