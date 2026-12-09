import React from 'react';
import { Download, RefreshCw, Sparkles, X, ExternalLink, CheckCircle2, AlertTriangle } from 'lucide-react';
import { AppUpdateState } from '../types/maxroll';

interface UpdateModalProps {
  state: AppUpdateState;
  dismissed: boolean;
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

export const UpdateModal: React.FC<UpdateModalProps> = ({
  state,
  dismissed,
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

  return (
    <div className="modal-backdrop" onClick={state.status === 'downloading' ? undefined : onDismiss}>
      <div className="modal-panel" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, fontSize: 15.5 }}>
            {state.status === 'downloaded' ? (
              <CheckCircle2 size={18} color="#4ade80" />
            ) : state.status === 'error' ? (
              <AlertTriangle size={18} color="#fbbf24" />
            ) : (
              <Sparkles size={18} color="#f5c76b" />
            )}
            <span>
              {state.status === 'available' && `Nueva versión disponible: v${state.availableVersion}`}
              {state.status === 'downloading' && `Descargando v${state.availableVersion}...`}
              {state.status === 'downloaded' && `Actualización v${state.availableVersion} lista`}
              {state.status === 'error' && 'Error al comprobar actualizaciones'}
            </span>
          </div>

          {state.status !== 'downloading' && (
            <button className="btn btn-ghost" style={{ padding: 4 }} onClick={onDismiss} aria-label="Cerrar">
              <X size={16} />
            </button>
          )}
        </div>

        <div className="modal-body">
          {state.status === 'available' && (
            <>
              <div style={{ fontSize: 13, color: '#d4cfe0', lineHeight: 1.55 }}>
                Hay una nueva versión de <strong>Sanctuary Codex</strong> en GitHub Releases (actual:{' '}
                <code>v{state.currentVersion}</code> → nueva: <code>v{state.availableVersion}</code>).
                ¿Quieres descargarla y actualizar la aplicación ahora?
              </div>

              {state.releaseNotes && (
                <div className="update-notes-box">
                  <div style={{ fontSize: 11.5, fontWeight: 700, color: '#f5c76b', marginBottom: 6 }}>
                    Novedades de v{state.availableVersion}
                  </div>
                  <div className="prose-block" style={{ fontSize: 12.5 }}>
                    {state.releaseNotes}
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
                {state.releaseUrl && (
                  <button className="btn btn-ghost" onClick={() => onOpenRelease(state.releaseUrl!)}>
                    <ExternalLink size={13} /> Ver en GitHub
                  </button>
                )}
                <button className="btn" onClick={onDismiss}>
                  Más tarde
                </button>
                <button className="btn btn-gold" onClick={onDownload}>
                  <Download size={14} />
                  {state.isPackaged ? 'Descargar y actualizar' : 'Abrir descarga en GitHub'}
                </button>
              </div>
            </>
          )}

          {state.status === 'downloading' && (
            <>
              <div style={{ fontSize: 13, color: '#d4cfe0' }}>
                Descargando actualización desde GitHub Releases...
              </div>
              <div className="update-progress-track">
                <div
                  className="update-progress-fill"
                  style={{ width: `${Math.min(100, Math.max(2, state.progress || 0))}%` }}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#a8a2b5' }}>
                <span>{state.progress ?? 0}% completado</span>
                <span>{formatBytesPerSec(state.bytesPerSecond)}</span>
              </div>
            </>
          )}

          {state.status === 'downloaded' && (
            <>
              <div style={{ fontSize: 13, color: '#d4cfe0', lineHeight: 1.55 }}>
                La versión <strong>v{state.availableVersion}</strong> está lista. Al pulsar el botón, Sanctuary Codex
                se actualizará automáticamente en segundos y se volverá a abrir sin mostrar el asistente de instalación.
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 6 }}>
                <button className="btn" onClick={onDismiss}>
                  Actualizar al cerrar
                </button>
                <button className="btn btn-gold" onClick={onInstall}>
                  <RefreshCw size={14} /> Reiniciar y actualizar ahora
                </button>
              </div>
            </>
          )}

          {state.status === 'error' && (
            <>
              <div style={{ fontSize: 13, color: '#fde68a', lineHeight: 1.5 }}>{state.error}</div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button className="btn" onClick={onDismiss}>
                  Cerrar
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
