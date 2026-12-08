import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  FileCheck,
  FileText,
  Loader2,
  Upload,
  AlertCircle,
  X,
  ShieldCheck,
} from 'lucide-react';
import {
  DocumentPopupState,
  evaluateDossierCompleteness,
  getDocumentCategoryLabel,
} from '../utils/documentUpload';

interface DocumentUploadPopupsProps {
  state: DocumentPopupState | null;
  onClose: () => void;
}

export const DocumentUploadPopups: React.FC<DocumentUploadPopupsProps> = ({ state, onClose }) => {
  useEffect(() => {
    if (!state || state.phase !== 'completed') return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [state, onClose]);

  if (!state) return null;

  const completeness = evaluateDossierCompleteness(state.clientType, state.allDocuments);

  // Popup 1 : Téléchargement / Upload du document spécifique en cours
  if (state.phase === 'uploading') {
    const stageText =
      state.stage === 'reading'
        ? 'Lecture du document depuis votre appareil...'
        : state.stage === 'uploading'
          ? 'Transfert sécurisé vers le dossier de réservation...'
          : 'Enregistrement et vérification du fichier...';

    const clampedProgress = Math.max(0, Math.min(100, Math.round(state.progress)));

    return createPortal(
      <div
        className="fixed inset-0 z-[95] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm"
        role="dialog"
        aria-modal="true"
        aria-labelledby="doc-upload-progress-title"
      >
        <div className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden text-slate-100">
          {/* En-tête */}
          <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-3 bg-slate-950/60">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-red-600/15 border border-red-500/30 flex items-center justify-center shrink-0">
                <Upload className="w-5 h-5 text-red-400" />
              </div>
              <div className="min-w-0">
                <h3
                  id="doc-upload-progress-title"
                  className="text-sm font-bold text-white tracking-tight truncate"
                >
                  Téléchargement du document spécifique
                </h3>
                {state.contextLabel && (
                  <p className="text-xs text-slate-400 truncate">{state.contextLabel}</p>
                )}
              </div>
            </div>
            <span className="text-xs font-mono font-bold text-slate-300 tabular-nums shrink-0 bg-slate-800 border border-slate-700 px-2.5 py-1 rounded-lg">
              {state.currentIndex} / {state.totalCount}
            </span>
          </div>

          {/* Détails du document ciblé */}
          <div className="p-5 space-y-4">
            <div className="p-3.5 bg-slate-950 border border-slate-800 rounded-xl flex items-start gap-3">
              <FileText className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-xs font-bold text-white break-all">{state.currentFileName}</p>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-400">
                  <span className="text-slate-200 font-medium">
                    {getDocumentCategoryLabel(state.currentCategory)}
                  </span>
                  <span>•</span>
                  <span className="font-mono tabular-nums">{state.currentFileSize}</span>
                </div>
              </div>
            </div>

            {/* Barre de progression en temps réel */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300 font-medium flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 text-red-400 animate-spin shrink-0" />
                  <span>{stageText}</span>
                </span>
                <span className="font-mono font-bold text-white tabular-nums">
                  {clampedProgress}%
                </span>
              </div>

              <div className="w-full h-2.5 bg-slate-800 rounded-lg overflow-hidden border border-slate-700/80">
                <div
                  className={`h-full transition-all duration-150 ease-out ${
                    clampedProgress >= 100 ? 'bg-emerald-500' : 'bg-red-600'
                  }`}
                  style={{ width: `${clampedProgress}%` }}
                />
              </div>
            </div>

            {/* Étapes linéaires */}
            <div className="grid grid-cols-3 gap-2 pt-1 text-[11px] font-semibold">
              <div
                className={`py-1.5 px-2 rounded-lg border text-center ${
                  clampedProgress >= 5
                    ? 'bg-slate-800/90 border-slate-600 text-white'
                    : 'bg-slate-950 border-slate-800 text-slate-500'
                }`}
              >
                1. Lecture
              </div>
              <div
                className={`py-1.5 px-2 rounded-lg border text-center ${
                  clampedProgress >= 28
                    ? 'bg-slate-800/90 border-slate-600 text-white'
                    : 'bg-slate-950 border-slate-800 text-slate-500'
                }`}
              >
                2. Transfert
              </div>
              <div
                className={`py-1.5 px-2 rounded-lg border text-center ${
                  clampedProgress >= 95
                    ? 'bg-emerald-950/60 border-emerald-600/50 text-emerald-300'
                    : 'bg-slate-950 border-slate-800 text-slate-500'
                }`}
              >
                3. Validation
              </div>
            </div>
          </div>
        </div>
      </div>,
      document.body
    );
  }

  // Popup 2 : Confirmation de fin d'upload + État complet du dossier
  const uploadedCount = state.uploadedDocs.length;

  return createPortal(
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="doc-upload-complete-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden text-slate-100">
        {/* En-tête */}
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-3 bg-slate-950/60">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-600/15 border border-emerald-500/40 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5 text-emerald-400" />
            </div>
            <div className="min-w-0">
              <h3
                id="doc-upload-complete-title"
                className="text-sm font-bold text-white tracking-tight"
              >
                {completeness.isComplete
                  ? 'Upload terminé — Dossier de documents complet'
                  : 'Upload du document terminé'}
              </h3>
              {state.contextLabel && (
                <p className="text-xs text-slate-400 truncate">{state.contextLabel}</p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer shrink-0"
            aria-label="Fermer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Corps */}
        <div className="p-5 space-y-4">
          {/* Statut Dossier Complet vs Pièces Restantes */}
          {completeness.isComplete ? (
            <div className="p-4 rounded-xl bg-emerald-950/50 border border-emerald-500/40 flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="text-xs font-bold text-emerald-300">
                  Dossier complet ({completeness.completedCount}/{completeness.requiredCount} exigences validées)
                </p>
                <p className="text-xs text-emerald-200/90 leading-relaxed">
                  Toutes les pièces justificatives obligatoires pour ce client{' '}
                  {state.clientType === 'societe' ? '(Société)' : '(Particulier)'} sont désormais
                  jointes et enregistrées.
                </p>
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-amber-950/40 border border-amber-500/40 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-1.5 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-amber-300">
                    Document enregistré — Dossier partiel
                  </p>
                  <span className="text-xs font-mono font-bold text-amber-200 tabular-nums">
                    {completeness.completedCount} / {completeness.requiredCount}
                  </span>
                </div>
                <ul className="space-y-1 text-[11px] text-amber-200/90">
                  {completeness.missingItems.map((item, idx) => (
                    <li key={idx}>• Manquant : {item}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {/* Liste des documents téléchargés lors de cette opération */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-300">
                {uploadedCount > 1
                  ? `Documents téléchargés (${uploadedCount})`
                  : 'Document spécifique téléchargé'}
              </span>
              <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                Total dossier : {state.allDocuments.length} pièce{state.allDocuments.length > 1 ? 's' : ''}
              </span>
            </div>

            <div className="max-h-48 overflow-y-auto divide-y divide-slate-800 border border-slate-800 rounded-xl bg-slate-950">
              {state.uploadedDocs.map((doc) => (
                <div key={doc.id} className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FileCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-white truncate">{doc.name}</p>
                      <p className="text-[11px] text-slate-400 truncate">
                        {getDocumentCategoryLabel(doc.category)}
                      </p>
                    </div>
                  </div>
                  <span className="text-[11px] font-mono text-slate-300 tabular-nums shrink-0">
                    {doc.sizeFormatted}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Pied de page avec bouton Fermer */}
        <div className="px-5 py-3.5 bg-slate-950/60 border-t border-slate-800 flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 bg-red-600 hover:bg-red-500 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
          >
            Fermer
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
