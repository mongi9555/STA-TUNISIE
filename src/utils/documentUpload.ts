import { ClientType, UploadedDocument } from '../types';

export type UploadStage = 'reading' | 'uploading' | 'finalizing';

export interface DocumentPopupState {
  phase: 'uploading' | 'completed';
  currentIndex: number;
  totalCount: number;
  currentFileName: string;
  currentCategory: UploadedDocument['category'];
  currentFileSize: string;
  progress: number;
  stage: UploadStage;
  uploadedDocs: UploadedDocument[];
  clientType: ClientType;
  allDocuments: UploadedDocument[];
  contextLabel?: string;
}

export interface DossierCompletenessResult {
  isComplete: boolean;
  completedCount: number;
  requiredCount: number;
  missingItems: string[];
}

export const DOCUMENT_CATEGORY_LABELS: Record<UploadedDocument['category'], string> = {
  cin_recto: 'CIN Client (Face Recto)',
  cin_verso: 'CIN Client (Face Verso)',
  matricule_fiscale: 'Matricule Fiscale',
  registre_commerce: 'Extrait RNE / Registre du Commerce',
  permis_conduire: 'Permis de Conduire',
  quittance_acompte: "Reçu d'acompte / Quittance de Paiement",
  cheque_reservation: 'Copie du Chèque de Réservation',
  virement_bancaire: 'Attestation / Ordre de Virement Bancaire',
  accord_leasing: 'Accord / Dossier Leasing',
  bon_commande: 'Bon de Commande Client / Société',
  accord_bancaire: 'Accord / Dossier Crédit Bancaire',
  autre: 'Autre pièce justificative',
};

export function getDocumentCategoryLabel(category: UploadedDocument['category']): string {
  return DOCUMENT_CATEGORY_LABELS[category] || category.replace(/_/g, ' ');
}

export function formatFileSize(bytes: number): string {
  const sizeInKB = Math.max(1, Math.round(bytes / 1024));
  return sizeInKB > 1024 ? `${(sizeInKB / 1024).toFixed(2)} MB` : `${sizeInKB} KB`;
}

export function evaluateDossierCompleteness(
  clientType: ClientType,
  documents: UploadedDocument[]
): DossierCompletenessResult {
  if (clientType === 'personne_physique') {
    const requiredCount = 3;
    const completedCount = documents.length;
    const isComplete = completedCount >= requiredCount;
    const missingItems: string[] = [];

    if (!isComplete) {
      const remaining = requiredCount - completedCount;
      missingItems.push(
        `${remaining} pièce${remaining > 1 ? 's' : ''} justificative${remaining > 1 ? 's' : ''} restante${remaining > 1 ? 's' : ''} (minimum 3 : CIN Recto, CIN Verso, Justificatif d'acompte / Bon de commande)`
      );
    }

    return {
      isComplete,
      completedCount,
      requiredCount,
      missingItems,
    };
  }

  // Client Société
  const hasRNE = documents.some(
    (d) =>
      d.category === 'registre_commerce' ||
      d.name.toLowerCase().includes('rne') ||
      d.name.toLowerCase().includes('registre')
  );

  const hasPaymentOrBC = documents.some(
    (d) =>
      ['quittance_acompte', 'cheque_reservation', 'virement_bancaire', 'bon_commande', 'accord_leasing'].includes(
        d.category
      ) ||
      d.name.toLowerCase().includes('bon de commande') ||
      d.name.toLowerCase().includes('acompte') ||
      d.name.toLowerCase().includes('cheque') ||
      d.name.toLowerCase().includes('recu')
  );

  const missingItems: string[] = [];
  if (!hasRNE) {
    missingItems.push('Extrait RNE (Registre National des Entreprises)');
  }
  if (!hasPaymentOrBC) {
    missingItems.push("Justificatif d'acompte (reçu/chèque/virement) ou Bon de commande");
  }

  return {
    isComplete: hasRNE && hasPaymentOrBC,
    completedCount: (hasRNE ? 1 : 0) + (hasPaymentOrBC ? 1 : 0),
    requiredCount: 2,
    missingItems,
  };
}

function readFileAsDataUrlWithProgress(
  file: File,
  onReadProgress: (pct: number) => void
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onprogress = (ev) => {
      if (ev.lengthComputable && ev.total > 0) {
        onReadProgress(Math.min(100, Math.round((ev.loaded / ev.total) * 100)));
      }
    };
    reader.onload = () => {
      onReadProgress(100);
      resolve(reader.result as string);
    };
    reader.onerror = () => reject(new Error('Erreur de lecture du fichier'));
    reader.readAsDataURL(file);
  });
}

function uploadDataUrlViaXhr(
  fileName: string,
  fileData: string,
  onUploadProgress: (pct: number) => void
): Promise<string> {
  return new Promise((resolve) => {
    try {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', '/api/upload', true);
      xhr.setRequestHeader('Content-Type', 'application/json');

      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable && ev.total > 0) {
          onUploadProgress(Math.min(98, Math.round((ev.loaded / ev.total) * 100)));
        }
      };

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            const parsed = JSON.parse(xhr.responseText);
            if (parsed?.url) {
              onUploadProgress(100);
              resolve(parsed.url);
              return;
            }
          } catch (_) {
            // Repli transparent vers dataUrl local
          }
        }
        onUploadProgress(100);
        resolve(fileData);
      };

      xhr.onerror = () => {
        onUploadProgress(100);
        resolve(fileData);
      };

      xhr.ontimeout = () => {
        onUploadProgress(100);
        resolve(fileData);
      };

      xhr.timeout = 45000;
      xhr.send(JSON.stringify({ fileName, fileData }));
    } catch (_) {
      onUploadProgress(100);
      resolve(fileData);
    }
  });
}

export async function uploadDocumentWithProgress(
  file: File,
  category: UploadedDocument['category'],
  onProgress: (pct: number, stage: UploadStage) => void
): Promise<UploadedDocument> {
  onProgress(5, 'reading');

  const rawDataUrl = await readFileAsDataUrlWithProgress(file, (readPct) => {
    const mapped = Math.max(5, Math.min(25, Math.round((readPct / 100) * 25)));
    onProgress(mapped, 'reading');
  });

  onProgress(28, 'uploading');

  const finalUrl = await uploadDataUrlViaXhr(file.name, rawDataUrl, (uploadPct) => {
    const mapped = Math.max(28, Math.min(96, 28 + Math.round((uploadPct / 100) * 68)));
    onProgress(mapped, uploadPct >= 95 ? 'finalizing' : 'uploading');
  });

  onProgress(100, 'finalizing');

  return {
    id: 'doc-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6),
    name: file.name,
    category,
    fileType: file.type || 'application/octet-stream',
    dataUrl: finalUrl,
    sizeFormatted: formatFileSize(file.size),
    uploadedAt: new Date().toISOString().replace('T', ' ').substring(0, 16),
  };
}
