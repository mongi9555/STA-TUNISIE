import React from 'react';
import { UploadedDocument } from '../types';
import { X, FileText, Download, File } from 'lucide-react';
import { PdfViewer } from './PdfViewer';
import { ImageViewer } from './ImageViewer';

interface DocumentViewerModalProps {
  document: UploadedDocument | null;
  onClose: () => void;
}

export const DocumentViewerModal: React.FC<DocumentViewerModalProps> = ({ document, onClose }) => {
  React.useEffect(() => {
    if (!document) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Esc') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [document, onClose]);

  if (!document) return null;

  const isImage =
    document.fileType?.startsWith('image/') ||
    document.dataUrl?.startsWith('data:image') ||
    /\.(jpe?g|png|webp|gif|bmp|svg)$/i.test(document.name);

  const isPdf =
    document.fileType?.includes('pdf') ||
    document.dataUrl?.startsWith('data:application/pdf') ||
    document.name?.toLowerCase().endsWith('.pdf');

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-2 sm:p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-5xl h-[88vh] max-h-[92vh] overflow-hidden shadow-2xl flex flex-col animate-in fade-in zoom-in-95 duration-150">
        {/* Modal Header */}
        <div className="px-4 py-3 bg-slate-950 border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-1.5 rounded-lg bg-red-600/20 text-red-400 border border-red-500/30 shrink-0">
              <FileText className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-white truncate" title={document.name}>
                {document.name}
              </h3>
              <p className="text-xs text-slate-400 flex items-center gap-2 flex-wrap">
                <span>Catégorie : <strong className="text-slate-200">{document.category?.toUpperCase()?.replace(/_/g, ' ') || 'DOCUMENT'}</strong></span>
                <span className="text-slate-600">•</span>
                <span className="font-mono text-slate-400">{document.sizeFormatted || 'Taille non spécifiée'}</span>
                {isImage && <span className="px-1.5 py-0.2 bg-emerald-950/60 text-emerald-400 text-[10px] font-bold rounded border border-emerald-500/30">IMAGE HD</span>}
                {isPdf && <span className="px-1.5 py-0.2 bg-rose-950/60 text-rose-400 text-[10px] font-bold rounded border border-rose-500/30">DOCUMENT PDF</span>}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <a
              href={document.dataUrl}
              download={document.name}
              className="p-2 text-slate-300 hover:text-white hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
              title="Télécharger le fichier"
            >
              <Download className="w-4 h-4 text-emerald-400" />
            </a>
            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
              title="Fermer (Échap)"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content Preview */}
        <div className="bg-slate-950 flex-1 overflow-hidden min-h-0 flex flex-col">
          {isImage ? (
            <ImageViewer
              src={document.dataUrl}
              title={document.name}
              downloadFileName={document.name}
              isEmbedded={true}
              className="w-full h-full flex-1"
            />
          ) : isPdf ? (
            <PdfViewer
              url={document.dataUrl}
              downloadFileName={document.name}
              title={document.name}
              className="w-full h-full flex-1 min-h-0"
            />
          ) : (
            <div className="text-center space-y-4 my-auto p-8">
              <div className="w-20 h-20 mx-auto rounded-2xl bg-red-600/10 border border-red-500/20 text-red-500 flex items-center justify-center">
                <File className="w-10 h-10" />
              </div>
              <div>
                <p className="text-sm font-bold text-white">{document.name}</p>
                <p className="text-xs text-slate-400">Aperçu binaire ou type de fichier non géré en direct</p>
              </div>
              <a
                href={document.dataUrl}
                download={document.name}
                className="inline-flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-500 text-white rounded-xl text-xs font-bold transition-colors shadow cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Télécharger le document</span>
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

