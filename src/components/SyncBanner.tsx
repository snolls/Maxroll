import React, { useEffect, useState } from 'react';
import { RefreshCw, X, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { GameLanguage, TierDiffChange } from '../types/maxroll';
import { tr } from '../i18n/ui';

export function formatRelativeTime(ts: number | null, lang: GameLanguage = 'eses'): string {
  if (!ts) return tr(lang, 'sin revisar', 'not checked');
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 10) return tr(lang, 'ahora mismo', 'just now');
  if (diffSec < 60) return tr(lang, `hace ${diffSec}s`, `${diffSec}s ago`);
  const min = Math.floor(diffSec / 60);
  if (min < 60) return tr(lang, `hace ${min}m`, `${min}m ago`);
  const hr = Math.floor(min / 60);
  return tr(lang, `hace ${hr}h`, `${hr}h ago`);
}

export const SyncStatusPill: React.FC<{
  syncing: boolean;
  lastCheckedAt: number | null;
  offlineError: string | null;
  lang: GameLanguage;
}> = React.memo(({ syncing, lastCheckedAt, offlineError, lang }) => {
  const [, setTick] = useState(0);

  useEffect(() => {
    if (syncing || offlineError || !lastCheckedAt) return;
    const id = setInterval(() => setTick((t) => t + 1), 30_000);
    return () => clearInterval(id);
  }, [syncing, offlineError, lastCheckedAt]);

  if (syncing) {
    return (
      <div className="sync-pill checking" title={tr(lang, 'Consultando estado actual en Maxroll.gg', 'Checking latest status on Maxroll.gg')}>
        <RefreshCw size={13} className="spin" />
        <span>{tr(lang, 'Revisando Maxroll...', 'Checking Maxroll...')}</span>
      </div>
    );
  }
  if (offlineError) {
    return (
      <div className="sync-pill offline" title={offlineError}>
        <span className="dot offline" />
        <span>{tr(lang, 'Caché local · sin red', 'Local cache · offline')}</span>
      </div>
    );
  }
  return (
    <div className="sync-pill" title={tr(lang, 'Sincronizado con Maxroll.gg', 'Synced with Maxroll.gg')}>
      <span className="dot" />
      <span>
        {tr(lang, 'Al día', 'Up to date')} · {formatRelativeTime(lastCheckedAt, lang)}
      </span>
    </div>
  );
});

export const SyncToast: React.FC<{
  message: string | null;
  changes: TierDiffChange[];
  isError?: boolean;
  lang: GameLanguage;
  onDismiss: () => void;
}> = ({ message, changes, isError, lang, onDismiss }) => {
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
                  {c.type === 'added' && tr(lang, `Nueva en Tier ${c.to}`, `New in Tier ${c.to}`)}
                  {c.type === 'removed' && tr(lang, `Retirada (era ${c.from})`, `Removed (was ${c.from})`)}
                  {c.type === 'tier_changed' && `Tier ${c.from} → ${c.to}`}
                  {c.type === 'trend_changed' && tr(lang, 'Tendencia actualizada', 'Trend updated')}
                </span>
              ))}
              {changes.length > 8 && (
                <span className="change-chip">
                  +{changes.length - 8} {tr(lang, 'más', 'more')}
                </span>
              )}
            </div>
          )}
        </div>
      </div>
      <button
        className="btn btn-ghost"
        style={{ padding: 4 }}
        onClick={onDismiss}
        aria-label={tr(lang, 'Cerrar aviso', 'Dismiss notice')}
      >
        <X size={15} />
      </button>
    </div>
  );
};
