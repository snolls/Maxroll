import React from 'react';
import { Download, RefreshCw, Sparkles, X, ExternalLink, CheckCircle2, AlertTriangle, Loader2 } from 'lucide-react';
import { AppUpdateState, GameLanguage } from '../types/maxroll';
import { tr } from '../i18n/ui';

interface UpdateModalProps {
  state: AppUpdateState;
  dismissed: boolean;
  lang: GameLanguage;
  onDownload: () => void;
  onInstall: () => void;
  onDismiss: () => void;
  onOpenRelease: (url: string) => void;
}

function formatBytesPerSec(bps?: number): string {
  if (!bps || bps <= 0) return '';
  if (bps >= 1024 * 1024) return `${(bps / (1024 * 1024)).toFixed(1)} MB/s`;
  return `${Math.round(bps / 1024)} KB/s`;
}

function formatMb(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const UpdateModal: React.FC<UpdateModalProps> = ({
  state,
  dismissed,
  lang,
  onDownload,
  onInstall,
  onDismiss,
  onOpenRelease,
}) => {
  if (dismissed) return null;
  if (
    state.status !== 'available' &&
    state.status !== 'downloading' &&
    state.status !== 'downloaded' &&
    !(state.status === 'error' && state.manual)
  ) {
    return null;
  }

  if (state.status === 'downloading' || state.status === 'downloaded') {
    const pct = Math.min(100, Math.max(2, state.progress || 0));
    const sizeText =
      state.transferred && state.total
        ? `${formatMb(state.transferred)} / ${formatMb(state.total)}`
        : '';
    const speedText = formatBytesPerSec(state.bytesPerSecond);

    return (
      <div className={`update-floating-card ${state.status === 'downloaded' ? 'ready' : ''}`}>
        <div className="update-floating-header">
          <div className="update-floating-title">
            {state.status === 'downloading' ? (
              <Loader2 size={16} className="spin" color="#f5c76b" />
            ) : (
              <CheckCircle2 size={17} color="#4ade80" />
            )}
            <span>
              {state.status === 'downloading'
                ? tr(lang, `Actualizando a v${state.availableVersion}...`, `Updating to v${state.availableVersion}...`)
                : tr(lang, `¡Actualización v${state.availableVersion} completada!`, `Update v${state.availableVersion} ready!`)}
            </span>
          </div>
          <button
            className="btn btn-ghost"
            style={{ padding: 3 }}
            onClick={onDismiss}
            aria-label={tr(lang, 'Ocultar aviso', 'Hide notice')}
            title={tr(lang, 'Minimizar (puedes seguir usando la app)', 'Minimize (you can keep using the app)')}
          >
            <X size={14} />
          </button>
        </div>

        {state.status === 'downloading' ? (
          <>
            <div className="update-progress-track">
              <div className="update-progress-fill" style={{ width: `${pct}%` }} />
            </div>
            <div className="update-floating-meta">
              <span>{state.progress ?? 0}% {sizeText ? `· ${sizeText}` : ''}</span>
              <span>{speedText || tr(lang, 'Descargando en segundo plano', 'Downloading in background')}</span>
            </div>
            <div className="update-floating-sub">
              {tr(
                lang,
                'Puedes seguir usando Sanctuary Codex con normalidad mientras se descarga.',
                'You can keep using Sanctuary Codex normally while it downloads.'
              )}
            </div>
          </>
        ) : (
          <>
            <div className="update-progress-track">
              <div className="update-progress-fill complete" style={{ width: '100%' }} />
            </div>
            <div className="update-floating-sub" style={{ color: '#d4cfe0' }}>
              {tr(
                lang,
                'Descarga verificada sin cerrar la app. Se aplicará automáticamente en silencio cuando cierres Sanctuary Codex, o reinicia 2 s para estrenarla ya.',
                'Download verified without closing the app. It will apply silently when you close Sanctuary Codex, or restart now (~2s).'
              )}
            </div>
            <div className="update-floating-actions">
              <button className="btn" style={{ padding: '5px 10px', fontSize: 12 }} onClick={onDismiss}>
                {tr(lang, 'Seguir usando la app', 'Keep using app')}
              </button>
              <button className="btn btn-gold" style={{ padding: '5px 11px', fontSize: 12 }} onClick={onInstall}>
                <RefreshCw size={13} /> {tr(lang, 'Aplicar y reabrir (2 s)', 'Apply & reopen (2s)')}
              </button>
            </div>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="modal-backdrop" onClick={onDismiss}>
      <div className="modal-panel" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, fontSize: 15.5 }}>
            {state.status === 'error' ? (
              <AlertTriangle size={18} color="#fbbf24" />
            ) : (
              <Sparkles size={18} color="#f5c76b" />
            )}
            <span>
              {state.status === 'available' &&
                tr(lang, `Nueva versión disponible: v${state.availableVersion}`, `New version available: v${state.availableVersion}`)}
              {state.status === 'error' &&
                tr(lang, 'Error al comprobar actualizaciones', 'Error checking for updates')}
            </span>
          </div>

          <button className="btn btn-ghost" style={{ padding: 4 }} onClick={onDismiss} aria-label={tr(lang, 'Cerrar', 'Close')}>
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          {state.status === 'available' && (
            <>
              <div style={{ fontSize: 13, color: '#d4cfe0', lineHeight: 1.55 }}>
                {lang === 'enus' ? (
                  <>
                    A new version of <strong>Sanctuary Codex</strong> is available (current:{' '}
                    <code>v{state.currentVersion}</code> → new: <code>v{state.availableVersion}</code>).
                    It will download in the background with a progress bar without closing the app.
                  </>
                ) : (
                  <>
                    Hay una nueva versión de <strong>Sanctuary Codex</strong> disponible (actual:{' '}
                    <code>v{state.currentVersion}</code> → nueva: <code>v{state.availableVersion}</code>).
                    Se descargará en segundo plano con barra de progreso sin cerrar la aplicación.
                  </>
                )}
              </div>

              {state.releaseNotes && (
                <div className="update-notes-box">
                  <div style={{ fontSize: 11.5, fontWeight: 700, color: '#f5c76b', marginBottom: 6 }}>
                    {tr(lang, `Novedades de v${state.availableVersion}`, `What's new in v${state.availableVersion}`)}
                  </div>
                  <div className="prose-block" style={{ fontSize: 12.5 }}>
                    {state.releaseNotes}
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
                {state.releaseUrl && (
                  <button className="btn btn-ghost" onClick={() => onOpenRelease(state.releaseUrl!)}>
                    <ExternalLink size={13} /> {tr(lang, 'Ver en GitHub', 'View on GitHub')}
                  </button>
                )}
                <button className="btn" onClick={onDismiss}>
                  {tr(lang, 'Más tarde', 'Later')}
                </button>
                <button className="btn btn-gold" onClick={onDownload}>
                  <Download size={14} />
                  {state.isPackaged
                    ? tr(lang, 'Actualizar en segundo plano', 'Update in background')
                    : tr(lang, 'Abrir descarga en GitHub', 'Open GitHub download')}
                </button>
              </div>
            </>
          )}

          {state.status === 'error' && (
            <>
              <div style={{ fontSize: 13, color: '#fde68a', lineHeight: 1.5 }}>{state.error}</div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button className="btn" onClick={onDismiss}>
                  {tr(lang, 'Cerrar', 'Close')}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
