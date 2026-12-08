import { CommercialUser, Reservation } from '../types';

/**
 * Mots vides génériques de l'automobile et des concessions STA
 * (ne doivent pas être utilisés seuls pour identifier une agence spécifique)
 */
const STOPWORDS = new Set([
  'chery',
  'agence',
  'direction',
  'motors',
  'cars',
  'societe',
  'tunisie',
  'showroom',
  'vente',
  'ventes',
  'siege',
  'commercial',
  'reseau',
  'sta',
]);

const GENERIC_LOCATIONS = new Set([
  'sousse',
  'sfax',
  'nabeul',
  'djerba',
  'gabes',
  'charguia',
  'tunis',
  'ariana',
  'ennasr',
  'bizerte',
  'kantaoui',
  'zaghouen',
  'benarous',
]);

/**
 * Normalisation stricte d'une chaîne sans accents, minuscule et sans caractères spéciaux
 */
export const normalizeSearchKey = (str?: string): string => {
  if (!str) return '';
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
};

/**
 * Vérifie si une chaîne cible (ex: nom d'agence ou conseiller) correspond à au moins un motif
 * parmi la liste autorisée en priorisant les termes distinctifs (partenaires/concessionnaires/noms).
 */
export const matchesAgencyOrSalesperson = (target?: string, patterns?: string[]): boolean => {
  if (!target || !patterns || patterns.length === 0) return false;
  const normTarget = normalizeSearchKey(target);
  if (!normTarget) return false;

  return patterns.some((pattern) => {
    const normPattern = normalizeSearchKey(pattern);
    if (!normPattern) return false;

    // Correspondance exacte normalisée
    if (normTarget === normPattern || normTarget.includes(normPattern) || normPattern.includes(normTarget)) {
      return true;
    }

    // Mots significatifs du motif
    const patternWords = pattern
      .toLowerCase()
      .split(/[\s,/-]+/)
      .map((w) => normalizeSearchKey(w))
      .filter((w) => w.length >= 2 && !STOPWORDS.has(w));

    // Termes distinctifs (ignorant les noms de villes généraux afin d'éviter qu'une ville commune confonde un agent avec un autre)
    const distinctiveWords = patternWords.filter((w) => !GENERIC_LOCATIONS.has(w));
    const effectivePatternWords = distinctiveWords.length > 0 ? distinctiveWords : patternWords;

    const targetWords = target
      .toLowerCase()
      .split(/[\s,/-]+/)
      .map((w) => normalizeSearchKey(w))
      .filter((w) => w.length >= 2 && !STOPWORDS.has(w));

    return effectivePatternWords.some((pw) => {
      if (pw.length < 2) return false;
      return targetWords.some((tw) => {
        return (
          tw === pw ||
          (tw.length >= 4 && (tw.includes(pw) || pw.includes(tw)))
        );
      });
    });
  });
};

/**
 * Liste des réservations visibles par l'utilisateur connecté.
 * RÈGLE MODIFIÉE :
 * Ali Mokhtar et Bassem Jerbi (Direction des Ventes) peuvent voir TOUS les bons de réservation du réseau STA.
 */
export const getFilteredReservationsForUser = (
  allReservations: Reservation[],
  _user: CommercialUser | null
): Reservation[] => {
  // Ali Mokhtar et Bassem Jerbi ont la vue complète sur toutes les réservations
  return allReservations;
};

/**
 * Vérifie si un utilisateur possède le droit d'administrateur ou de responsable pour CONFIRMER / VALIDER
 * un bon de réservation spécifique.
 *
 * RÈGLES DE VALIDATION DEMANDÉES :
 * 1. Super Admin et Admin centraux STA : Peuvent confirmer TOUTES les réservations.
 * 2. Ali Mokhtar (Responsable réseau) : Confirme UNIQUEMENT les réservations des agences suivantes :
 *    - Goodi chery nabeul (et Goddi chery nabeul)
 *    - tagourti chery sousse
 *    - S2A chery Gabes
 *    - LCA chery Djerba
 *    - Districars Sfax
 *    - K2EM Chery Charguia 1
 * 3. Bassem Jerbi (Responsable Commercial) : Valide UNIQUEMENT les réservations des agences/conseillers suivants :
 *    - Hanen Chaari (et Hanen Gharbi)
 *    - Marwa Frikha
 *    - Moez ben naser
 *    - ines chaari
 *    - Nader Chtourou
 *    - Racha Jebiniani (et Racha Jebeniani)
 * 4. Conseillers commerciaux standard : Ne peuvent pas confirmer les bons.
 */
export const canUserConfirmReservation = (
  user: CommercialUser | null | undefined,
  res: Reservation
): boolean => {
  if (!user) return false;

  // 1. Super-Administrateurs et Administrateurs centraux STA
  if (user.role === 'super_admin' || user.role === 'admin') {
    return true;
  }

  // 2. Direction des Ventes (Ali Mokhtar & Bassem Jerbi)
  if (user.role === 'direction_ventes') {
    const { allowedAgencies = [], allowedSalespersons = [] } = user;

    // Contrôle pour Ali Mokhtar (périmètre réseau agences)
    const matchesAgency =
      allowedAgencies.length > 0 &&
      (matchesAgencyOrSalesperson(res.agency, allowedAgencies) ||
        matchesAgencyOrSalesperson(res.commercialName, allowedAgencies));

    // Contrôle pour Bassem Jerbi (périmètre conseillers commerciaux & points de vente)
    const matchesCommercial =
      allowedSalespersons.length > 0 &&
      (matchesAgencyOrSalesperson(res.commercialName, allowedSalespersons) ||
        matchesAgencyOrSalesperson(res.agency, allowedSalespersons));

    if (allowedAgencies.length > 0 && allowedSalespersons.length > 0) {
      return matchesAgency || matchesCommercial;
    }
    if (allowedAgencies.length > 0) {
      return matchesAgency;
    }
    if (allowedSalespersons.length > 0) {
      return matchesCommercial;
    }
    return false;
  }

  return false;
};

/**
 * Périmètre officiel de validation pour Ali Mokhtar (Responsable réseau agences)
 */
export const ALI_MOKHTAR_AGENCIES = [
  'Goodi chery nabeul',
  'Goddi chery nabeul',
  'tagourti chery sousse',
  'S2A chery Gabes',
  'LCA chery Djerba',
  'Districars Sfax',
  'K2EM Chery Charguia 1',
];

/**
 * Périmètre officiel de validation pour Bassem Jerbi (Responsable Commercial / Conseillers)
 */
export const BASSEM_JERBI_SALESPERSONS = [
  'Hanen Chaari',
  'Hanen Gharbi',
  'Marwa Frikha',
  'Moez ben naser',
  'ines chaari',
  'Nader Chtourou',
  'Racha Jebiniani',
  'Racha Jebeniani',
];

/**
 * Vérifie si une réservation relève du périmètre de validation d'Ali Mokhtar
 */
export const isReservationInAliMokhtarPerimeter = (res: Reservation): boolean => {
  if (!res) return false;
  return (
    matchesAgencyOrSalesperson(res.agency, ALI_MOKHTAR_AGENCIES) ||
    matchesAgencyOrSalesperson(res.commercialName, ALI_MOKHTAR_AGENCIES)
  );
};

/**
 * Vérifie si une réservation relève du périmètre de validation de Bassem Jerbi
 */
export const isReservationInBassemJerbiPerimeter = (res: Reservation): boolean => {
  if (!res) return false;
  return (
    matchesAgencyOrSalesperson(res.commercialName, BASSEM_JERBI_SALESPERSONS) ||
    matchesAgencyOrSalesperson(res.agency, BASSEM_JERBI_SALESPERSONS)
  );
};
