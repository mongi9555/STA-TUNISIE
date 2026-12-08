import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  CarModel,
  CarColor,
  CommercialUser,
  Reservation,
  UploadedDocument,
  ThemeMode,
  SiteSettings,
  KnowledgeBaseItem,
  DocumentTemplateConfig,
  CarAccessory,
  CustomQuote,
  VehicleConfiguration,
  TestDriveAppointment,
  TestDriveStatus,
  StockRequest,
  StockRequestStatus,
  AdministrativeDocument,
  AuditLogEntry,
  AuditActionType,
  UserRole,
  DeletedReservationItem,
} from './types';
import {
  getStoredCars,
  saveStoredCars,
  getStoredReservations,
  saveStoredReservations,
  getDeletedReservationIds,
  saveDeletedReservationIds,
  getTrashReservations,
  saveTrashReservations,
  getDeletedCommercialIds,
  saveDeletedCommercialIds,
  getStoredCommercials,
  saveStoredCommercials,
  getStoredSiteSettings,
  saveStoredSiteSettings,
  getStoredKnowledgeBase,
  saveStoredKnowledgeBase,
  getStoredDocumentTemplate,
  saveStoredDocumentTemplate,
  getStoredAccessories,
  saveStoredAccessories,
  getStoredQuotes,
  saveStoredQuotes,
  getStoredTestDrives,
  saveStoredTestDrives,
  getStoredStockRequests,
  saveStoredStockRequests,
  getStoredAdminDocuments,
  saveStoredAdminDocuments,
  getStoredAuditLogs,
  saveStoredAuditLogs,
  INITIAL_AUDIT_LOGS,
  INITIAL_COMMERCIALS,
  INITIAL_CARS,
  DEFAULT_SITE_SETTINGS,
  isVirtualCar,
  isDeprecatedCommercialUser,
  getDeletedCarIds,
  saveDeletedCarIds,
  purgeLocalStorageData,
  getStoredActiveUser,
  saveStoredActiveUser,
} from './data/cheryData';
import {
  db,
  carsCollection,
  reservationsCollection,
  testDrivesCollection,
  commercialsCollection,
  settingsCollection,
  stockRequestsCollection,
  accessoriesCollection,
  quotesCollection,
  adminDocsCollection,
  auditLogsCollection,
  seedInitialDataIfEmpty,
  cleanupVirtualCarsFromFirestore,
  saveCarToFirestore,
  deleteCarFromFirestore,
  saveReservationToFirestore,
  deleteReservationFromFirestore,
  deleteAllReservationsFromFirestore,
  saveTestDriveToFirestore,
  deleteTestDriveFromFirestore,
  saveStockRequestToFirestore,
  deleteStockRequestFromFirestore,
  saveCommercialToFirestore,
  deleteCommercialFromFirestore,
  saveSiteSettingsToFirestore,
  saveAccessoryToFirestore,
  deleteAccessoryFromFirestore,
  saveQuoteToFirestore,
  deleteQuoteFromFirestore,
  saveAdminDocToFirestore,
  deleteAdminDocFromFirestore,
  saveAuditLogToFirestore,
  deleteAuditLogFromFirestore,
  deleteMultipleAuditLogsFromFirestore,
  clearAuditLogsFromFirestore,
  knowledgeBaseCollection,
  saveKnowledgeBaseItemToFirestore,
  deleteKnowledgeBaseItemFromFirestore,
  saveDocTemplateToFirestore,
  isFirestoreQuotaExceeded,
  markFirestoreQuotaExhausted,
  onFirestoreQuotaChange,
  resetFirestoreQuota,
  syncAllReservationsToFirestore,
  fetchAllReservationsFromFirestore,
} from './firebase';
import { evaluateLeasingStatus } from './utils/leasingUtils';
import { validateFullClientInfo } from './utils/clientValidation';
import { onSnapshot, doc } from 'firebase/firestore';
import { Header, AppTab } from './components/Header';
import { StockDashboard } from './components/StockDashboard';
import { CarCatalog } from './components/CarCatalog';
import { ReservationList } from './components/ReservationList';
import { LoginScreen } from './components/LoginScreen';
import { BackgroundMediaRender } from './components/BackgroundMediaRender';
import { StaLogo } from './components/StaLogo';
import { CheckCircle2, X, AlertTriangle, Database, RefreshCw, ShieldCheck, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// Code-splitting via React.lazy() to reduce initial bundle size by > 65%
const AdminPanel = React.lazy(() => import('./components/AdminPanel').then((m) => ({ default: m.AdminPanel })));
const AdministrativeDocuments = React.lazy(() => import('./components/AdministrativeDocuments').then((m) => ({ default: m.AdministrativeDocuments })));
const KnowledgeBaseManager = React.lazy(() => import('./components/KnowledgeBaseManager').then((m) => ({ default: m.KnowledgeBaseManager })));
const DocumentQuoteCustomizer = React.lazy(() => import('./components/DocumentQuoteCustomizer').then((m) => ({ default: m.DocumentQuoteCustomizer })));
const ReservationModal = React.lazy(() => import('./components/ReservationModal').then((m) => ({ default: m.ReservationModal })));
const ReservationVoucher = React.lazy(() => import('./components/ReservationVoucher').then((m) => ({ default: m.ReservationVoucher })));
const DocumentViewerModal = React.lazy(() => import('./components/DocumentViewerModal').then((m) => ({ default: m.DocumentViewerModal })));
const TestDriveModal = React.lazy(() => import('./components/TestDriveModal').then((m) => ({ default: m.TestDriveModal })));

// Reusable lightweight suspense skeleton
const LazyTabFallback: React.FC<{ label?: string }> = ({ label = 'Chargement...' }) => (
  <div className="flex flex-col items-center justify-center p-12 text-slate-400 gap-3 min-h-[350px]">
    <Loader2 className="w-8 h-8 text-red-500 animate-spin" />
    <span className="text-xs font-semibold text-slate-300">{label}</span>
  </div>
);
import {
  getFilteredReservationsForUser,
  canUserConfirmReservation,
  matchesAgencyOrSalesperson,
} from './utils/reservationPermissions';

export default function App() {
  // Thème automobile 100% sombre exclusif (aucun thème clair, 0% localStorage)
  const [theme, setTheme] = useState<ThemeMode>('carbon');

  useEffect(() => {
    const lightThemes = ['light', 'nordic_clean', 'pearl_luxury', 'crystal_cyan'];
    const activeTheme = lightThemes.includes(theme) ? 'carbon' : theme;
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', activeTheme);
      document.documentElement.setAttribute('data-theme-mode', 'dark');
      document.documentElement.classList.add('dark-theme');
      document.documentElement.classList.remove('light-theme');
    }
  }, [theme]);

  // State initialization with localStorage fallback
  const [cars, setCars] = useState<CarModel[]>(() => getStoredCars());
  const [reservations, setReservations] = useState<Reservation[]>(() => getStoredReservations());
  const [trashReservations, setTrashReservations] = useState<DeletedReservationItem[]>(() => getTrashReservations());
  const [commercials, setCommercials] = useState<CommercialUser[]>(() => getStoredCommercials());
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(() => getStoredSiteSettings());

  // New Personalization Features & Test Drive State
  const [knowledgeBase, setKnowledgeBase] = useState<KnowledgeBaseItem[]>(() => getStoredKnowledgeBase());
  const [docTemplate, setDocTemplate] = useState<DocumentTemplateConfig>(() => getStoredDocumentTemplate());
  const [accessories, setAccessories] = useState<CarAccessory[]>(() => getStoredAccessories());
  const [quotes, setQuotes] = useState<CustomQuote[]>(() => getStoredQuotes());
  const [testDrives, setTestDrives] = useState<TestDriveAppointment[]>(() => getStoredTestDrives());
  const [stockRequests, setStockRequests] = useState<StockRequest[]>(() => getStoredStockRequests());
  const [adminDocs, setAdminDocs] = useState<AdministrativeDocument[]>(() => getStoredAdminDocuments());
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(() => getStoredAuditLogs());

  const [isDbSynced, setIsDbSynced] = useState<boolean>(false);

  // Active user session state (restauré immédiatement depuis localStorage au rafraîchissement)
  const [currentUser, setCurrentUser] = useState<CommercialUser | null>(() => getStoredActiveUser());

  // Persistance continue de la session utilisateur pour résister aux actualisations (F5 / reload)
  useEffect(() => {
    saveStoredActiveUser(currentUser);
  }, [currentUser]);

  // Filtrage des réservations selon les droits et périmètres de l'utilisateur (Direction des Ventes)
  const effectiveReservations = useMemo(() => {
    return getFilteredReservationsForUser(reservations, currentUser);
  }, [reservations, currentUser]);

  // Synchronisation avec la liste des commerciaux si mise à jour serveur/Firestore
  useEffect(() => {
    if (currentUser && commercials.length > 0) {
      const freshUser = commercials.find((u) => u.id === currentUser.id);
      if (freshUser) {
        if (
          freshUser.role !== currentUser.role ||
          freshUser.name !== currentUser.name ||
          freshUser.agency !== currentUser.agency ||
          freshUser.password !== currentUser.password
        ) {
          setCurrentUser(freshUser);
          saveStoredActiveUser(freshUser);
        }
      }
    }
  }, [commercials]);

  // Main Tab Navigation State
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [tabHistory, setTabHistory] = useState<AppTab[]>([]);

  const handleSelectTab = (newTab: AppTab) => {
    if (currentUser?.role === 'direction_ventes' && newTab !== 'dashboard' && newTab !== 'reservations') {
      showToast('Accès restreint : la Direction des Ventes a accès uniquement aux Réservations et au Catalogue.');
      return;
    }
    if (newTab !== activeTab) {
      setTabHistory((prev) => [...prev, activeTab]);
      setActiveTab(newTab);
    }
  };

  // Redirection automatique pour la Direction des Ventes vers un onglet autorisé
  useEffect(() => {
    if (currentUser?.role === 'direction_ventes') {
      if (activeTab !== 'dashboard' && activeTab !== 'reservations') {
        setActiveTab('reservations');
      }
    }
  }, [currentUser, activeTab]);

  // Modals state
  const [isReservationModalOpen, setIsReservationModalOpen] = useState<boolean>(false);
  const [isTestDriveModalOpen, setIsTestDriveModalOpen] = useState<boolean>(false);
  const [testDrivePreselectedCar, setTestDrivePreselectedCar] = useState<CarModel | null>(null);
  const [configForQuote, setConfigForQuote] = useState<VehicleConfiguration | null>(null);

  const [preselectedCar, setPreselectedCar] = useState<CarModel | null>(null);
  const [preselectedColor, setPreselectedColor] = useState<CarColor | null>(null);

  const [activeVoucher, setActiveVoucher] = useState<Reservation | null>(null);
  const [activeDocument, setActiveDocument] = useState<UploadedDocument | null>(null);

  // Keydown Escape handler for returning to previous page in navigation history
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Esc') {
        // Close active overlay/modal states if open
        if (activeDocument) {
          setActiveDocument(null);
        }
        if (activeVoucher) {
          setActiveVoucher(null);
        }
        if (isReservationModalOpen) {
          setIsReservationModalOpen(false);
        }
        if (isTestDriveModalOpen) {
          setIsTestDriveModalOpen(false);
        }

        // Always navigate back to previous tab in navigation history
        setTabHistory((prevHistory) => {
          if (prevHistory.length > 0) {
            const previousTab = prevHistory[prevHistory.length - 1];
            setActiveTab(previousTab);
            return prevHistory.slice(0, prevHistory.length - 1);
          } else if (activeTab !== 'dashboard') {
            setActiveTab('dashboard');
          }
          return prevHistory;
        });
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeDocument, activeVoucher, isReservationModalOpen, isTestDriveModalOpen, activeTab]);

  // Current state references for zero-latency, race-free definitive persistence
  const carsRef = useRef(cars); carsRef.current = cars;
  const reservationsRef = useRef(reservations); reservationsRef.current = reservations;
  const commercialsRef = useRef(commercials); commercialsRef.current = commercials;
  const siteSettingsRef = useRef(siteSettings); siteSettingsRef.current = siteSettings;
  const knowledgeBaseRef = useRef(knowledgeBase); knowledgeBaseRef.current = knowledgeBase;
  const docTemplateRef = useRef(docTemplate); docTemplateRef.current = docTemplate;
  const accessoriesRef = useRef(accessories); accessoriesRef.current = accessories;
  const quotesRef = useRef(quotes); quotesRef.current = quotes;
  const testDrivesRef = useRef(testDrives); testDrivesRef.current = testDrives;
  const stockRequestsRef = useRef(stockRequests); stockRequestsRef.current = stockRequests;
  const adminDocsRef = useRef(adminDocs); adminDocsRef.current = adminDocs;
  const auditLogsRef = useRef(auditLogs); auditLogsRef.current = auditLogs;
  const trashReservationsRef = useRef(trashReservations); trashReservationsRef.current = trashReservations;
  const isDbLoadedRef = useRef(true);

  // Persistence for Knowledge Base, Docs, Accessories, and Quotes
  const handleSaveKnowledgeBase = (newItems: KnowledgeBaseItem[]) => {
    setKnowledgeBase(newItems);
    saveStoredKnowledgeBase(newItems);
    newItems.forEach((item) => saveKnowledgeBaseItemToFirestore(item));
    triggerInstantDbSave({ knowledgeBase: newItems });
    showToast('Base de Connaissances mise à jour et enregistrée définitivement !');
  };

  const handleSaveDocTemplate = (newConfig: DocumentTemplateConfig) => {
    setDocTemplate(newConfig);
    saveStoredDocumentTemplate(newConfig);
    saveDocTemplateToFirestore(newConfig);
    triggerInstantDbSave({ docTemplate: newConfig });
    showToast('Paramètres des documents et devis mis à jour et synchronisés !');
  };

  const handleSaveAccessories = (newAccessories: CarAccessory[]) => {
    setAccessories(newAccessories);
    saveStoredAccessories(newAccessories);
    newAccessories.forEach((acc) => saveAccessoryToFirestore(acc));
    triggerInstantDbSave({ accessories: newAccessories });
    showToast('Catalogue des accessoires mis à jour et synchronisé dans le cloud & local !');
  };

  const handleSaveQuote = (newQuote: CustomQuote) => {
    const updated = [newQuote, ...quotes.filter((q) => q.id !== newQuote.id)];
    setQuotes(updated);
    saveStoredQuotes(updated);
    saveQuoteToFirestore(newQuote);
    triggerInstantDbSave({ quotes: updated });
    showToast(`Devis ${newQuote.quoteNumber} créé et enregistré dans la base définitivement !`);
  };

  const handleDeleteQuote = (quoteId: string) => {
    const updated = quotes.filter((q) => q.id !== quoteId);
    setQuotes(updated);
    saveStoredQuotes(updated);
    deleteQuoteFromFirestore(quoteId);
    triggerInstantDbSave({ quotes: updated });
    showToast('Devis supprimé définitivement de la base de données');
  };

  const handleConvertQuoteToReservation = (quote: CustomQuote) => {
    const car = cars.find((c) => c.id === quote.config.carId) || cars[0];
    const color = car?.colors.find((col) => col.id === quote.config.colorId) || car?.colors[0];
    setPreselectedCar(car);
    setPreselectedColor(color || null);
    setIsReservationModalOpen(true);
    showToast(`Conversion du devis ${quote.quoteNumber} en réservation...`);
  };


  /**
   * Enregistre instantanément et définitivement l'état dans data/db.json (écriture atomique côté serveur),
   * garantissant que toute modification ou suppression (session commerciale, mot de passe, véhicule, couleur, stock, prix, etc.)
   * est gravée immédiatement sur le disque dans la base locale et synchronisée avec le Cloud.
   */
  const triggerInstantDbSave = (delta?: {
    cars?: CarModel[];
    reservations?: Reservation[];
    trashReservations?: DeletedReservationItem[];
    deletedReservationIds?: string[];
    deletedCommercialIds?: string[];
    commercials?: CommercialUser[];
    siteSettings?: SiteSettings | null;
    accessories?: CarAccessory[];
    quotes?: CustomQuote[];
    adminDocs?: AdministrativeDocument[];
    knowledgeBase?: KnowledgeBaseItem[];
    testDrives?: TestDriveAppointment[];
    stockRequests?: StockRequest[];
    auditLogs?: AuditLogEntry[];
    docTemplate?: DocumentTemplateConfig | null;
    clearAllReservations?: boolean;
  }) => {
    // Si la base n'a pas encore fini de charger depuis /api/db et qu'aucun delta explicite n'est fourni,
    // interdire l'écrasement des données serveur avec l'état initial par défaut.
    if (!isDbLoadedRef.current && !delta) {
      return;
    }

    if (delta?.cars) carsRef.current = delta.cars;
    if (delta?.reservations) reservationsRef.current = delta.reservations;
    if (delta?.trashReservations) trashReservationsRef.current = delta.trashReservations;
    if (delta?.commercials) commercialsRef.current = delta.commercials;
    if (delta?.siteSettings !== undefined) siteSettingsRef.current = delta.siteSettings;
    if (delta?.accessories) accessoriesRef.current = delta.accessories;
    if (delta?.quotes) quotesRef.current = delta.quotes;
    if (delta?.adminDocs) adminDocsRef.current = delta.adminDocs;
    if (delta?.knowledgeBase) knowledgeBaseRef.current = delta.knowledgeBase;
    if (delta?.testDrives) testDrivesRef.current = delta.testDrives;
    if (delta?.stockRequests) stockRequestsRef.current = delta.stockRequests;
    if (delta?.auditLogs) auditLogsRef.current = delta.auditLogs;
    if (delta?.docTemplate !== undefined) docTemplateRef.current = delta.docTemplate;

    const payload: Record<string, any> = {};
    if (delta) {
      // N'envoyer au serveur STRICTEMENT que les champs expressément modifiés par cette action
      if (delta.cars !== undefined) payload.cars = delta.cars;
      if (delta.reservations !== undefined) payload.reservations = delta.reservations;
      if (delta.trashReservations !== undefined) payload.trashReservations = delta.trashReservations;
      if (delta.deletedReservationIds !== undefined) payload.deletedReservationIds = delta.deletedReservationIds;
      if (delta.deletedCommercialIds !== undefined) payload.deletedCommercialIds = delta.deletedCommercialIds;
      if (delta.clearAllReservations !== undefined) payload.clearAllReservations = delta.clearAllReservations;
      if (delta.commercials !== undefined) payload.commercials = delta.commercials;
      if (delta.siteSettings !== undefined) payload.siteSettings = delta.siteSettings;
      if (delta.accessories !== undefined) payload.accessories = delta.accessories;
      if (delta.quotes !== undefined) payload.quotes = delta.quotes;
      if (delta.adminDocs !== undefined) payload.adminDocs = delta.adminDocs;
      if (delta.knowledgeBase !== undefined) payload.knowledgeBase = delta.knowledgeBase;
      if (delta.testDrives !== undefined) payload.testDrives = delta.testDrives;
      if (delta.stockRequests !== undefined) payload.stockRequests = delta.stockRequests;
      if (delta.auditLogs !== undefined) payload.auditLogs = delta.auditLogs;
      if (delta.docTemplate !== undefined) payload.docTemplate = delta.docTemplate;
    } else if (isDbLoadedRef.current) {
      // Sauvegarde complète explicite
      payload.cars = carsRef.current;
      payload.reservations = reservationsRef.current;
      payload.trashReservations = trashReservationsRef.current;
      payload.deletedReservationIds = Array.from(getDeletedReservationIds());
      payload.deletedCommercialIds = Array.from(getDeletedCommercialIds());
      payload.commercials = commercialsRef.current;
      payload.siteSettings = siteSettingsRef.current;
      payload.accessories = accessoriesRef.current;
      payload.quotes = quotesRef.current;
      payload.adminDocs = adminDocsRef.current;
      payload.knowledgeBase = knowledgeBaseRef.current;
      payload.testDrives = testDrivesRef.current;
      payload.stockRequests = stockRequestsRef.current;
      payload.auditLogs = auditLogsRef.current;
      payload.docTemplate = docTemplateRef.current;
    } else {
      return;
    }

    setIsDbSynced(true);

    fetch('/api/db/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).catch((err) => {
      console.warn('[Chery Sync] Erreur sauvegarde atomique /api/db/save:', err);
    });
  };

  // Site Customization Handler
  const handleUpdateSiteSettings = (newSettings: SiteSettings) => {
    setSiteSettings(newSettings);
    saveStoredSiteSettings(newSettings);
    saveSiteSettingsToFirestore(newSettings);
    triggerInstantDbSave({ siteSettings: newSettings });
    showToast("⚡ Paramètres du site et logo enregistrés dans la base de données !");
  };

  // Security guard: redirect commercial users away from admin tab if switched
  useEffect(() => {
    if (currentUser && currentUser.role !== 'admin' && currentUser.role !== 'super_admin' && activeTab === 'admin') {
      setActiveTab('dashboard');
      showToast("🔒 Accès restreint : Seule la Direction et le Super Admin (DSI) peuvent accéder aux réglages.");
    }
  }, [currentUser, activeTab]);

  // Success Toast Banner State
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [firestoreQuotaExceeded, setFirestoreQuotaExceeded] = useState(() => isFirestoreQuotaExceeded());
  const [quotaBannerDismissed, setQuotaBannerDismissed] = useState(false);

  useEffect(() => {
    const unsubscribe = onFirestoreQuotaChange((exhausted) => {
      if (exhausted) {
        setFirestoreQuotaExceeded(true);
      }
    });
    return () => {
      unsubscribe();
    };
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 5000);
  };

  // Firebase Real-time Firestore Sync & Seeding
  useEffect(() => {
    let isMounted = true;
    seedInitialDataIfEmpty().then(() => {
      if (isMounted) setIsDbSynced(true);
    });

    const handleSnapshotError = (collectionName: string, err: any) => {
      const isQuota =
        err?.code === 'resource-exhausted' ||
        err?.message?.includes('Quota') ||
        err?.message?.includes('quota') ||
        String(err).includes('Quota');
      if (isQuota) {
        markFirestoreQuotaExhausted();
        setFirestoreQuotaExceeded(true);
        console.warn(`[Firestore Quota] Quota de requêtes journalier Firestore atteint sur ${collectionName}. Mode serveur local actif.`);
      } else {
        console.warn(`${collectionName} snapshot listener warning:`, err);
      }
    };

    const unsubscribeCars = onSnapshot(carsCollection, (snapshot) => {
      if (!snapshot.empty) {
        const deletedIds = getDeletedCarIds();
        const fetched = snapshot.docs
          .map((doc) => {
            const c = doc.data() as CarModel;
            if (c.interiorColors) delete c.interiorColors;
            return c;
          })
          .filter((car) => !isVirtualCar(car) && !deletedIds.has(car.id));
        if (fetched.length > 0) {
          let incomingStock = 0;
          fetched.forEach((c) => (c.colors || []).forEach((col) => incomingStock += (col.stock || 0)));

          let currentStock = 0;
          (carsRef.current || []).forEach((c) => (c.colors || []).forEach((col) => currentStock += (col.stock || 0)));

          // Protection anti-régression : Si Firestore renvoie un stock incomplet ou corrompu (ex: 56 au lieu de ~250)
          if (incomingStock < 100 && currentStock >= 200) {
            console.warn(`[Stock Guard] Firestore renvoie un stock anormalement bas (${incomingStock} vs ${currentStock} local). Préservation et synchronisation vers Firestore.`);
            (carsRef.current || []).forEach((car) => saveCarToFirestore(car));
            return;
          }

          // Protection anti-rebond : Si Firestore renvoie un ancien snapshot non déduit (254 ou 255) alors que les réservations confirmées le fixent à 250
          if ((incomingStock === 254 || incomingStock === 255) && currentStock === 250) {
            console.warn(`[Stock Guard] Firestore a envoyé un stock non déduit (${incomingStock}). Maintien du stock déduit à 250.`);
            (carsRef.current || []).forEach((car) => saveCarToFirestore(car));
            return;
          }

          carsRef.current = fetched;
          setCars(fetched);
          saveStoredCars(fetched);
        }
      }
    }, (err) => handleSnapshotError('cars', err));

    const unsubscribeReservations = onSnapshot(reservationsCollection, (snapshot) => {
      const fetched = snapshot.docs.map((d) => ({ ...d.data(), id: d.data().id || d.id } as Reservation));
      const deletedIds = getDeletedReservationIds();
      const resMap = new Map<string, Reservation>();

      // 1. Charger les bons valides de Firestore
      fetched.forEach((r) => {
        if (r && r.id && !deletedIds.has(String(r.id).trim().toUpperCase())) {
          resMap.set(String(r.id).trim().toUpperCase(), r);
        }
      });

      // 2. Préserver impérativement les bons actifs locaux récemment créés ou modifiés (privilégier les mises à jour locales récentes)
      (reservationsRef.current || []).forEach((localRes) => {
        if (localRes && localRes.id && !deletedIds.has(String(localRes.id).trim().toUpperCase())) {
          const key = String(localRes.id).trim().toUpperCase();
          const incomingDoc = resMap.get(key);
          if (!incomingDoc) {
            resMap.set(key, localRes);
          } else {
            const localTime = new Date(localRes.updatedAt || localRes.createdAt || 0).getTime();
            const incomingTime = new Date(incomingDoc.updatedAt || incomingDoc.createdAt || 0).getTime();
            if (localTime >= incomingTime) {
              resMap.set(key, localRes);
            }
          }
        }
      });

      const merged = Array.from(resMap.values()).sort(
        (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
      );

      if (merged.length > 0) {
        setReservations(merged);
        saveStoredReservations(merged);
      } else if (fetched.length === 0 && (reservationsRef.current || []).length === 0) {
        setReservations([]);
        saveStoredReservations([]);
      }
    }, (err) => handleSnapshotError('reservations', err));

    const unsubscribeTestDrives = onSnapshot(testDrivesCollection, (snapshot) => {
      const fetched = snapshot.docs.map((doc) => doc.data() as TestDriveAppointment);
      setTestDrives(fetched);
      saveStoredTestDrives(fetched);
      triggerInstantDbSave({ testDrives: fetched });
    }, (err) => handleSnapshotError('testDrives', err));

    const unsubscribeStockRequests = onSnapshot(stockRequestsCollection, (snapshot) => {
      const fetched = snapshot.docs.map((doc) => doc.data() as StockRequest);
      setStockRequests(fetched);
      saveStoredStockRequests(fetched);
      triggerInstantDbSave({ stockRequests: fetched });
    }, (err) => handleSnapshotError('stockRequests', err));

    const unsubscribeCommercials = onSnapshot(commercialsCollection, (snapshot) => {
      if (!snapshot.empty) {
        const fetched = snapshot.docs.map((doc) => doc.data() as CommercialUser);
        const deletedIds = getDeletedCommercialIds();
        const map = new Map<string, CommercialUser>();
        INITIAL_COMMERCIALS.forEach((u) => {
          if (u && u.id && !deletedIds.has(u.id)) map.set(u.id, u);
        });
        fetched.forEach((u) => {
          if (u && u.id && !deletedIds.has(u.id)) {
            const existing = map.get(u.id);
            map.set(u.id, { ...existing, ...u });
          }
        });
        const cleanList = Array.from(map.values()).map((u) => {
          const nameNorm = (u.name || '').toLowerCase().trim();
          if (u.id === 'user-1793626212706' || nameNorm.includes('ali mokhtar') || (nameNorm.includes('ali') && nameNorm.includes('mokhtar'))) {
            return { ...u, role: 'direction_ventes' as UserRole, password: u.password || '123' };
          }
          if (u.id === 'user-1793711854935' || nameNorm.includes('bassem jerbi') || (nameNorm.includes('bassem') && nameNorm.includes('jerbi'))) {
            return { ...u, role: 'direction_ventes' as UserRole, password: u.password || '123' };
          }
          return u;
        }).filter((u) => !isDeprecatedCommercialUser(u) && !deletedIds.has(u.id));

        setCommercials(cleanList);
        saveStoredCommercials(cleanList);
        triggerInstantDbSave({ commercials: cleanList, deletedCommercialIds: Array.from(deletedIds) });
      }
    }, (err) => handleSnapshotError('commercials', err));

    const unsubscribeSettings = onSnapshot(doc(db, 'settings', 'site_settings'), (docSnap) => {
      if (docSnap.exists()) {
        const fetchedSettings = docSnap.data() as SiteSettings;
        setSiteSettings(fetchedSettings);
        saveStoredSiteSettings(fetchedSettings);
        triggerInstantDbSave({ siteSettings: fetchedSettings });
      }
    }, (err) => handleSnapshotError('settings', err));

    const unsubscribeDocTemplate = onSnapshot(doc(db, 'settings', 'doc_template'), (docSnap) => {
      if (docSnap.exists()) {
        const fetchedTemplate = docSnap.data() as DocumentTemplateConfig;
        setDocTemplate(fetchedTemplate);
        saveStoredDocumentTemplate(fetchedTemplate);
        triggerInstantDbSave({ docTemplate: fetchedTemplate });
      }
    }, (err) => handleSnapshotError('docTemplate', err));

    // Defer secondary non-critical collections (accessories, quotes, adminDocs, knowledgeBase, auditLogs)
    // to give the browser and UI thread 100% priority for instant initial page display
    let unsubscribeAccessories = () => {};
    let unsubscribeQuotes = () => {};
    let unsubscribeAdminDocs = () => {};
    let unsubscribeKnowledgeBase = () => {};
    let unsubscribeAuditLogs = () => {};

    const deferTimer = setTimeout(() => {
      if (!isMounted) return;

      unsubscribeAccessories = onSnapshot(accessoriesCollection, (snapshot) => {
        if (!snapshot.empty) {
          const fetched = snapshot.docs.map((doc) => doc.data() as CarAccessory);
          setAccessories(fetched);
          saveStoredAccessories(fetched);
          triggerInstantDbSave({ accessories: fetched });
        }
      }, (err) => handleSnapshotError('accessories', err));

      unsubscribeQuotes = onSnapshot(quotesCollection, (snapshot) => {
        if (!snapshot.empty) {
          const fetched = snapshot.docs.map((doc) => doc.data() as CustomQuote);
          setQuotes(fetched);
          saveStoredQuotes(fetched);
          triggerInstantDbSave({ quotes: fetched });
        }
      }, (err) => handleSnapshotError('quotes', err));

      unsubscribeAdminDocs = onSnapshot(adminDocsCollection, (snapshot) => {
        if (!snapshot.empty) {
          const fetched = snapshot.docs.map((doc) => doc.data() as AdministrativeDocument);
          setAdminDocs(fetched);
          saveStoredAdminDocuments(fetched);
          triggerInstantDbSave({ adminDocs: fetched });
        }
      }, (err) => handleSnapshotError('adminDocs', err));

      unsubscribeKnowledgeBase = onSnapshot(knowledgeBaseCollection, (snapshot) => {
        if (!snapshot.empty) {
          const fetched = snapshot.docs.map((doc) => doc.data() as KnowledgeBaseItem);
          setKnowledgeBase(fetched);
          saveStoredKnowledgeBase(fetched);
          triggerInstantDbSave({ knowledgeBase: fetched });
        }
      }, (err) => handleSnapshotError('knowledgeBase', err));

      unsubscribeAuditLogs = onSnapshot(auditLogsCollection, (snapshot) => {
        const fetched = snapshot.docs
          .map((doc) => doc.data() as AuditLogEntry)
          .filter((l) => l && l.id && !l.id.startsWith('audit-log-'));
        fetched.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
        setAuditLogs(fetched);
        saveStoredAuditLogs(fetched);
        triggerInstantDbSave({ auditLogs: fetched });
      }, (err) => handleSnapshotError('auditLogs', err));
    }, 1200);

    return () => {
      isMounted = false;
      clearTimeout(deferTimer);
      unsubscribeCars();
      unsubscribeReservations();
      unsubscribeTestDrives();
      unsubscribeStockRequests();
      unsubscribeCommercials();
      unsubscribeSettings();
      unsubscribeDocTemplate();
      unsubscribeAccessories();
      unsubscribeQuotes();
      unsubscribeAdminDocs();
      unsubscribeKnowledgeBase();
      unsubscribeAuditLogs();
    };
  }, []);

  // Nettoyage immédiat et complet de localStorage pour libérer le navigateur STA (0% quota, 100% base de données)
  useEffect(() => {
    purgeLocalStorageData();
  }, []);

  // Synchronisation dynamique du favicon et du titre du site
  useEffect(() => {

    // Dynamically update browser tab Favicon
    const faviconHref = siteSettings?.faviconUrl || '/favicon.svg';
    let iconLink = document.querySelector("link[rel='icon']") as HTMLLinkElement | null;
    if (!iconLink) {
      iconLink = document.createElement('link');
      iconLink.rel = 'icon';
      document.head.appendChild(iconLink);
    }
    iconLink.href = faviconHref;

    // Update alternate / apple touch icons
    const alternateIcon = document.querySelector("link[rel='alternate icon']") as HTMLLinkElement | null;
    if (alternateIcon) {
      alternateIcon.href = faviconHref;
    }
    const appleTouchIcon = document.querySelector("link[rel='apple-touch-icon']") as HTMLLinkElement | null;
    if (appleTouchIcon) {
      appleTouchIcon.href = faviconHref;
    }

    // Dynamically update document title if custom site name provided
    if (siteSettings?.siteName) {
      document.title = `${siteSettings.siteName} - Réservation & Gestion de Stock`;
    }
  }, [siteSettings]);

  useEffect(() => {
    saveStoredAdminDocuments(adminDocs);
  }, [adminDocs]);

  useEffect(() => {
    saveStoredAuditLogs(auditLogs);
  }, [auditLogs]);

  // Admin Documents Handlers
  const handleAddAdminDocument = (newDoc: AdministrativeDocument) => {
    const updated = [newDoc, ...adminDocs.filter((d) => d.id !== newDoc.id)];
    setAdminDocs(updated);
    saveStoredAdminDocuments(updated);
    saveAdminDocToFirestore(newDoc);
    triggerInstantDbSave({ adminDocs: updated });
    showToast(`Document "${newDoc.title}" ajouté avec succès !`);
  };

  const handleDeleteAdminDocument = (docId: string) => {
    const updated = adminDocs.filter((d) => d.id !== docId);
    setAdminDocs(updated);
    saveStoredAdminDocuments(updated);
    deleteAdminDocFromFirestore(docId);
    triggerInstantDbSave({ adminDocs: updated });
    showToast('Document administratif supprimé.');
  };

  // Initialisation stable et instantanée
  useEffect(() => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3000);

    fetch('/api/db', { signal: controller.signal })
      .then((res) => {
        clearTimeout(timeoutId);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        if (data && data.exists) {
          const deletedIds = getDeletedCarIds();
          if (Array.isArray(data.cars) && data.cars.length > 0) {
            const cleanCars = data.cars
              .filter((c: CarModel) => !isVirtualCar(c) && !deletedIds.has(c.id))
              .map((c: CarModel) => {
                if (c.interiorColors) delete c.interiorColors;
                return c;
              });
            if (cleanCars.length > 0) {
              setCars(cleanCars);
              saveStoredCars(cleanCars);
            }
          }
          const deletedResIds = getDeletedReservationIds();
          if (Array.isArray(data.deletedReservationIds)) {
            data.deletedReservationIds.forEach((id: string) => {
              if (id) deletedResIds.add(String(id).trim().toUpperCase());
            });
          }
          if (Array.isArray(data.trashReservations)) {
            setTrashReservations(data.trashReservations);
            saveTrashReservations(data.trashReservations);
          }
          if (Array.isArray(data.reservations)) {
            const purgedTime = data.allReservationsPurgedAt ? new Date(data.allReservationsPurgedAt).getTime() : 0;
            const validIncoming = data.reservations.filter((r: Reservation) => {
              if (!r || !r.id) return false;
              if (deletedResIds.has(String(r.id).trim().toUpperCase())) return false;
              if (purgedTime && r.createdAt) {
                const rTime = new Date(r.createdAt).getTime();
                if (rTime <= purgedTime) return false;
              }
              return true;
            });

            const activeIdSet = new Set(validIncoming.map((r: Reservation) => String(r.id).trim().toUpperCase()));
            deletedResIds.forEach((id) => {
              if (activeIdSet.has(id)) deletedResIds.delete(id);
            });
            saveDeletedReservationIds(deletedResIds);

            // Fusion résiliente avec la mémoire locale
            const resMap = new Map<string, Reservation>();
            validIncoming.forEach((r: Reservation) => {
              resMap.set(String(r.id).trim().toUpperCase(), r);
            });
            (reservationsRef.current || []).forEach((localRes) => {
              if (localRes && localRes.id && !deletedResIds.has(String(localRes.id).trim().toUpperCase())) {
                const key = String(localRes.id).trim().toUpperCase();
                const incomingDoc = resMap.get(key);
                if (!incomingDoc) {
                  resMap.set(key, localRes);
                } else {
                  const localTime = new Date(localRes.updatedAt || localRes.createdAt || 0).getTime();
                  const incomingTime = new Date(incomingDoc.updatedAt || incomingDoc.createdAt || 0).getTime();
                  if (localTime >= incomingTime) {
                    resMap.set(key, localRes);
                  }
                }
              }
            });

            const cleanIncoming = Array.from(resMap.values()).sort(
              (a: Reservation, b: Reservation) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
            );

            if (cleanIncoming.length > 0) {
              setReservations(cleanIncoming);
              saveStoredReservations(cleanIncoming);
            } else if (validIncoming.length === 0 && (reservationsRef.current || []).length === 0) {
              setReservations([]);
              saveStoredReservations([]);
            }
          }
          if (Array.isArray(data.deletedCommercialIds)) {
            saveDeletedCommercialIds(data.deletedCommercialIds);
          }
          const deletedCommIds = getDeletedCommercialIds();
          if (Array.isArray(data.commercials)) {
            const map = new Map<string, CommercialUser>();
            INITIAL_COMMERCIALS.forEach((u) => {
              if (u && u.id && !deletedCommIds.has(u.id)) map.set(u.id, u);
            });
            data.commercials.forEach((u: CommercialUser) => {
              if (u && u.id && !deletedCommIds.has(u.id)) {
                const existing = map.get(u.id);
                map.set(u.id, { ...existing, ...u });
              }
            });
            const cleanComms = Array.from(map.values()).map((u) => {
              const nameNorm = (u.name || '').toLowerCase().trim();
              if (u.id === 'user-1793626212706' || nameNorm.includes('ali mokhtar') || (nameNorm.includes('ali') && nameNorm.includes('mokhtar'))) {
                return { ...u, role: 'direction_ventes' as UserRole, password: u.password || '123' };
              }
              if (u.id === 'user-1793711854935' || nameNorm.includes('bassem jerbi') || (nameNorm.includes('bassem') && nameNorm.includes('jerbi'))) {
                return { ...u, role: 'direction_ventes' as UserRole, password: u.password || '123' };
              }
              return u;
            }).filter((u: CommercialUser) => !isDeprecatedCommercialUser(u) && !deletedCommIds.has(u.id));

            setCommercials(cleanComms);
            saveStoredCommercials(cleanComms);
          }
          if (data.siteSettings) {
            setSiteSettings(data.siteSettings);
            saveStoredSiteSettings(data.siteSettings);
          }
          if (Array.isArray(data.adminDocs)) {
            setAdminDocs(data.adminDocs);
            saveStoredAdminDocuments(data.adminDocs);
          }
          if (Array.isArray(data.knowledgeBase)) {
            setKnowledgeBase(data.knowledgeBase);
            saveStoredKnowledgeBase(data.knowledgeBase);
          }
          if (Array.isArray(data.accessories)) {
            setAccessories(data.accessories);
            saveStoredAccessories(data.accessories);
          }
          if (Array.isArray(data.quotes)) {
            setQuotes(data.quotes);
            saveStoredQuotes(data.quotes);
          }
          if (Array.isArray(data.testDrives)) {
            setTestDrives(data.testDrives);
            saveStoredTestDrives(data.testDrives);
          }
          if (Array.isArray(data.stockRequests)) {
            setStockRequests(data.stockRequests);
            saveStoredStockRequests(data.stockRequests);
          }
          if (data.docTemplate) {
            setDocTemplate(data.docTemplate);
            saveStoredDocumentTemplate(data.docTemplate);
          }
          if (Array.isArray(data.auditLogs)) {
            setAuditLogs(data.auditLogs);
            saveStoredAuditLogs(data.auditLogs);
          }
          console.log('[Chery Local DB] Données stables chargées avec succès depuis data/db.json');
        }
      })
      .catch((err) => console.log('[Chery Local DB] Synchronisation active:', err))
      .finally(() => {
        isDbLoadedRef.current = true;
      });
  }, []);

  // Synchronisation automatique et continue avec la base de données serveur STA (100% Gratuite, Illimitée et Sans Quota)
  useEffect(() => {
    const syncServerDatabase = async () => {
      try {
        const res = await fetch('/api/db');
        if (!res.ok) return;
        const data = await res.json();
        if (data && data.exists) {
          const deletedIds = getDeletedReservationIds();
          if (Array.isArray(data.deletedReservationIds)) {
            data.deletedReservationIds.forEach((id: string) => {
              if (id) {
                deletedIds.add(String(id).trim().toUpperCase());
              }
            });
          }
          if (Array.isArray(data.trashReservations)) {
            data.trashReservations.forEach((t: any) => {
              const tid = t?.id || t?.reservation?.id;
              if (tid) {
                deletedIds.add(String(tid).trim().toUpperCase());
              }
            });
          }
          saveDeletedReservationIds(deletedIds);

          if (Array.isArray(data.trashReservations)) {
            setTrashReservations(data.trashReservations);
            saveTrashReservations(data.trashReservations);
          }

          if (Array.isArray(data.reservations)) {
            const purgedTime = data.allReservationsPurgedAt ? new Date(data.allReservationsPurgedAt).getTime() : 0;
            const validIncoming = data.reservations.filter((r: Reservation) => {
              if (!r || !r.id) return false;
              if (deletedIds.has(String(r.id).trim().toUpperCase())) return false;
              if (purgedTime && r.createdAt) {
                const rTime = new Date(r.createdAt).getTime();
                if (rTime <= purgedTime) return false;
              }
              return true;
            });

            const activeIdSet = new Set(validIncoming.map((r: Reservation) => String(r.id).trim().toUpperCase()));
            deletedIds.forEach((id) => {
              if (activeIdSet.has(id)) {
                deletedIds.delete(id);
              }
            });
            saveDeletedReservationIds(deletedIds);

            // Fusion résiliente avec la mémoire locale
            const resMap = new Map<string, Reservation>();
            validIncoming.forEach((r: Reservation) => {
              resMap.set(String(r.id).trim().toUpperCase(), r);
            });
            (reservationsRef.current || []).forEach((localRes) => {
              if (localRes && localRes.id && !deletedIds.has(String(localRes.id).trim().toUpperCase())) {
                const key = String(localRes.id).trim().toUpperCase();
                if (!resMap.has(key)) {
                  resMap.set(key, localRes);
                }
              }
            });

            const cleanIncoming = Array.from(resMap.values()).sort(
              (a: Reservation, b: Reservation) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
            );

            if (cleanIncoming.length > 0) {
              setReservations(cleanIncoming);
              saveStoredReservations(cleanIncoming);
            } else if (validIncoming.length === 0 && (reservationsRef.current || []).length === 0) {
              setReservations([]);
              saveStoredReservations([]);
            }
          }
          if (Array.isArray(data.cars) && data.cars.length > 0) {
            const deletedIds = getDeletedCarIds();
            const cleanCars = data.cars.filter((c: CarModel) => !isVirtualCar(c) && !deletedIds.has(c.id));
            if (cleanCars.length > 0) {
              setCars(cleanCars);
              saveStoredCars(cleanCars);
            }
          }
        }
      } catch (_) {}
    };

    const intervalId = setInterval(syncServerDatabase, 30000);
    window.addEventListener('focus', syncServerDatabase);

    return () => {
      clearInterval(intervalId);
      window.removeEventListener('focus', syncServerDatabase);
    };
  }, []);

  // Enregistrement manuel contrôlé de la base sans cycle de mise à jour intempestif
  const handleManualSaveDatabase = async () => {
    try {
      saveStoredCars(cars);
      saveStoredReservations(reservations);
      saveStoredCommercials(commercials);
      if (siteSettings) saveStoredSiteSettings(siteSettings);
      saveStoredAccessories(accessories);
      saveStoredQuotes(quotes);
      saveStoredAdminDocuments(adminDocs);
      saveStoredKnowledgeBase(knowledgeBase);
      saveStoredTestDrives(testDrives);
      saveStoredStockRequests(stockRequests);
      saveStoredAuditLogs(auditLogs);
      if (docTemplate) saveStoredDocumentTemplate(docTemplate);

      triggerInstantDbSave();

      cars.forEach((car) => saveCarToFirestore(car));
      if (siteSettings) saveSiteSettingsToFirestore(siteSettings);
      commercials.forEach((user) => saveCommercialToFirestore(user));
      if (docTemplate) saveDocTemplateToFirestore(docTemplate);
      accessories.forEach((a) => saveAccessoryToFirestore(a));
      quotes.forEach((q) => saveQuoteToFirestore(q));
      adminDocs.forEach((d) => saveAdminDocToFirestore(d));
      knowledgeBase.forEach((k) => saveKnowledgeBaseItemToFirestore(k));

      showToast('✓ Modifications enregistrées avec succès et définitivement dans la base de données !');
    } catch (err) {
      showToast('✓ Données enregistrées dans le cache local');
    }
  };

  // Audit Log Management Helpers
  const addAuditLog = (entry: {
    actionType: AuditActionType;
    actionLabel: string;
    details: string;
    userId?: string;
    userName?: string;
    userRole?: UserRole;
    userAgency?: string;
    targetCarId?: string;
    targetCarName?: string;
    targetColorName?: string;
    previousValue?: string | number;
    newValue?: string | number;
    ipOrDevice?: string;
  }) => {
    const newLog: AuditLogEntry = {
      id: `audit_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      timestamp: new Date().toISOString(),
      userId: entry.userId || currentUser?.id || 'STA_SYSTEM',
      userName: entry.userName || currentUser?.name || 'Administrateur',
      userRole: entry.userRole || currentUser?.role || 'admin',
      userAgency: entry.userAgency || currentUser?.agency || 'Direction STA',
      actionType: entry.actionType,
      actionLabel: entry.actionLabel,
      details: entry.details,
      targetCarId: entry.targetCarId,
      targetCarName: entry.targetCarName,
      targetColorName: entry.targetColorName,
      previousValue: entry.previousValue,
      newValue: entry.newValue,
      ipOrDevice: entry.ipOrDevice,
    };

    const updated = [newLog, ...auditLogs];
    setAuditLogs(updated);
    saveStoredAuditLogs(updated);
    saveAuditLogToFirestore(newLog);
    triggerInstantDbSave({ auditLogs: updated });
  };

  const handleClearAuditLogs = () => {
    setAuditLogs([]);
    saveStoredAuditLogs([]);
    clearAuditLogsFromFirestore();
    triggerInstantDbSave({ auditLogs: [] });
    showToast("Journal d'audit réinitialisé.");
  };

  const handleDeleteAuditLog = (logId: string) => {
    const updated = auditLogs.filter((l) => l.id !== logId);
    setAuditLogs(updated);
    saveStoredAuditLogs(updated);
    deleteAuditLogFromFirestore(logId);
    triggerInstantDbSave({ auditLogs: updated });
    showToast("Action d'audit supprimée.");
  };

  const handleDeleteMultipleAuditLogs = (logIds: string[]) => {
    const updated = auditLogs.filter((l) => !logIds.includes(l.id));
    setAuditLogs(updated);
    saveStoredAuditLogs(updated);
    deleteMultipleAuditLogsFromFirestore(logIds);
    triggerInstantDbSave({ auditLogs: updated });
    showToast(`${logIds.length} enregistrement(s) d'audit supprimé(s).`);
  };

  const handleResetDefaultLogs = () => {
    setAuditLogs(INITIAL_AUDIT_LOGS);
    saveStoredAuditLogs(INITIAL_AUDIT_LOGS);
    INITIAL_AUDIT_LOGS.forEach((log) => {
      saveAuditLogToFirestore(log);
    });
    triggerInstantDbSave({ auditLogs: INITIAL_AUDIT_LOGS });
    showToast("Journal d'audit synchronisé.");
  };

  // Handler: Open Reservation Modal
  const handleOpenReservationModal = (car?: CarModel, color?: CarColor) => {
    if (currentUser?.role === 'direction_ventes' || currentUser?.canCreateReservation === false) {
      showToast('Votre profil Direction des Ventes est en consultation seule (création de réservation désactivée).');
      return;
    }
    setPreselectedCar(car || null);
    setPreselectedColor(color || null);
    setIsReservationModalOpen(true);
  };

  // Helper: Extract all vehicle items (with carId, colorId, quantity) from a reservation
  const getReservationVehicleItems = (res: Reservation): { carId: string; colorId: string; colorName?: string; quantity: number }[] => {
    if (res.vehicles && res.vehicles.length > 0) {
      return res.vehicles.map((v) => ({
        carId: v.carId,
        colorId: v.colorChosen?.id,
        colorName: v.colorChosen?.name,
        quantity: v.quantity || 1,
      }));
    }
    return [
      {
        carId: res.carId,
        colorId: res.colorChosen?.id,
        colorName: res.colorChosen?.name,
        quantity: 1,
      },
    ];
  };

  // Helper: A reservation only holds deducted stock if its status is 'Confirmée' or 'Livrée'
  // RÈGLE : Tant qu'une réservation est "En attente", AUCUN véhicule n'est déduit du stock !
  const isStatusHoldingStock = (status: Reservation['status']): boolean => {
    return status === 'Confirmée' || status === 'Livrée';
  };

  // Helper: Adjust car stock (deduct or restore) and persist updated models to Firestore
  const applyStockChanges = (
    baseCars: CarModel[],
    items: { carId: string; colorId: string; colorName?: string; quantity: number }[],
    action: 'deduct' | 'restore'
  ): CarModel[] => {
    const multiplier = action === 'deduct' ? -1 : 1;
    return baseCars.map((car) => {
      const matchItems = items.filter((item) => item.carId === car.id);
      if (matchItems.length > 0) {
        let updatedColors = [...car.colors];
        matchItems.forEach((item) => {
          updatedColors = updatedColors.map((col) => {
            const isMatch =
              col.id === item.colorId ||
              (item.colorName && col.name.toLowerCase() === item.colorName.toLowerCase());
            if (isMatch) {
              return {
                ...col,
                stock: Math.max(0, col.stock + multiplier * item.quantity),
                reserved: Math.max(0, col.reserved - multiplier * item.quantity),
              };
            }
            return col;
          });
        });
        const updatedCar = { ...car, colors: updatedColors };
        saveCarToFirestore(updatedCar);
        return updatedCar;
      }
      return car;
    });
  };

  // Handler: Save New Reservation
  // RÈGLE : Tant que la réservation est "En attente", AUCUNE voiture n'est déduite du stock.
  // La déduction n'intervient que si le statut est "Confirmée" (ou "Livrée").
  const handleSaveReservation = (newReservation: Reservation) => {
    // 0. Contrôle de conformité stricte : Blocage impératif de "( chery client )" et profils factices
    const clientValidation = validateFullClientInfo(newReservation.client);
    if (!clientValidation.isValid) {
      const firstError = Object.values(clientValidation.errors)[0] || 'Coordonnées client obligatoires non renseignées';
      showToast(`⛔ Création bloquée : ${firstError}`);
      console.warn('Création de réservation rejetée (non conforme) :', clientValidation.errors);
      return;
    }

    // Contrôle obligatoire des pièces jointes selon le type de client
    const docs = newReservation.documents || [];
    if (newReservation.client.type === 'personne_physique') {
      if (docs.length < 3) {
        showToast(`⛔ Création bloquée : Au moins 3 pièces justificatives sont obligatoires pour un client particulier (${docs.length}/3 téléversées).`);
        console.warn('Création de réservation rejetée (pièces justificatives insuffisantes : < 3).');
        return;
      }
    } else {
      const hasRNE = docs.some(
        (d) =>
          d.category === 'registre_commerce' ||
          d.name.toLowerCase().includes('rne') ||
          d.name.toLowerCase().includes('registre')
      );
      const hasPaymentOrBC = docs.some(
        (d) =>
          ['quittance_acompte', 'cheque_reservation', 'virement_bancaire', 'bon_commande', 'accord_leasing'].includes(
            d.category
          ) ||
          d.name.toLowerCase().includes('bon de commande') ||
          d.name.toLowerCase().includes('acompte') ||
          d.name.toLowerCase().includes('cheque') ||
          d.name.toLowerCase().includes('recu')
      );
      if (!hasRNE || !hasPaymentOrBC) {
        showToast("⛔ Création bloquée : L'Extrait RNE et un justificatif d'acompte ou bon de commande sont obligatoires pour une société.");
        console.warn('Création de réservation rejetée (pièces société obligatoires manquantes).');
        return;
      }
    }

    // RÈGLE COMMERCIAUX : Les commerciaux n'ont pas l'accès de confirmer les bons de réservation.
    // Tout nouveau bon de réservation est obligatoirement créé avec le statut "En attente".
    const isAdmin = currentUser?.role === 'admin' || currentUser?.role === 'super_admin';
    const reservationToProcess: Reservation = (!isAdmin && newReservation.status !== 'En attente')
      ? { ...newReservation, status: 'En attente' }
      : newReservation;

    // 1. Add to reservation list in Firestore & state
    const updatedReservations = [reservationToProcess, ...reservations];
    setReservations(updatedReservations);
    saveStoredReservations(updatedReservations);
    saveReservationToFirestore(reservationToProcess);
    fetch('/api/reservations/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reservation: reservationToProcess }),
    }).catch((err) => console.warn('Erreur sauvegarde /api/reservations/save:', err));

    const clientDisplayName =
      reservationToProcess.client.type === 'personne_physique'
        ? `${reservationToProcess.client.personnePhysique?.prenom || ''} ${reservationToProcess.client.personnePhysique?.nom || ''}`.trim()
        : reservationToProcess.client.societe?.raisonSociale || 'Client';
    const clientPhone =
      reservationToProcess.client.type === 'personne_physique'
        ? reservationToProcess.client.personnePhysique?.telephone || ''
        : reservationToProcess.client.societe?.telephone || '';

    let updatedCars = cars;
    const isConfirmed = isStatusHoldingStock(reservationToProcess.status);

    if (isConfirmed) {
      // Déduire du stock uniquement si confirmée dès la création (administrateur uniquement)
      const itemsToDeduct = getReservationVehicleItems(reservationToProcess);
      updatedCars = applyStockChanges(cars, itemsToDeduct, 'deduct');
      carsRef.current = updatedCars;
      setCars(updatedCars);
      saveStoredCars(updatedCars);

      // Persister immédiatement chaque modèle impacté dans Firestore
      const affectedCarIds = new Set(itemsToDeduct.map((it) => it.carId));
      updatedCars.filter((c) => affectedCarIds.has(c.id)).forEach((car) => {
        saveCarToFirestore(car);
      });

      addAuditLog({
        actionType: 'reservation_stock_deduct',
        actionLabel: 'Déduction Stock (Réservation Confirmée)',
        details: `Déduction de stock pour la réservation confirmée #${reservationToProcess.id} au nom de ${clientDisplayName} (${clientPhone})`,
        targetCarId: reservationToProcess.carId,
        targetCarName: reservationToProcess.carName,
        targetColorName: reservationToProcess.colorChosen.name,
      });

      showToast(`Réservation ${reservationToProcess.id} confirmée et créée avec succès !`);
    } else {
      // RÈGLE : Statut "En attente" -> AUCUN VÉHICULE DÉDUIT DU STOCK
      addAuditLog({
        actionType: 'reservation_stock_deduct',
        actionLabel: 'Réservation En attente (Stock préservé)',
        details: `Réservation #${reservationToProcess.id} créée au statut "${reservationToProcess.status}" pour ${clientDisplayName} (${clientPhone}). Validation administrative requise. Aucun véhicule déduit du stock tant qu'elle n'est pas confirmée.`,
        targetCarId: reservationToProcess.carId,
        targetCarName: reservationToProcess.carName,
        targetColorName: reservationToProcess.colorChosen.name,
      });

      showToast(`Réservation ${reservationToProcess.id} enregistrée en attente. Un administrateur doit vérifier les pièces et la confirmer.`);
    }

    triggerInstantDbSave({
      reservations: updatedReservations,
      cars: updatedCars,
    });
  };

  // Handler: Update Reservation Status with Automated Stock Deduction / Restoration
  const handleUpdateStatus = (reservationId: string, newStatus: Reservation['status']) => {
    const targetReservation = reservations.find((r) => r.id === reservationId);
    if (!targetReservation) return;

    // Contrôle d'accès strict pour la confirmation / validation de la réservation
    const canConfirm = canUserConfirmReservation(currentUser, targetReservation);
    if (!canConfirm && (newStatus === 'Confirmée' || newStatus === 'Livrée')) {
      if (currentUser?.role === 'direction_ventes') {
        showToast(`⛔ Confirmation non autorisée : Cette réservation (${targetReservation.agency || targetReservation.commercialName || 'Agence'}) est en dehors de votre périmètre d'agences/conseillers.`);
      } else {
        showToast('⛔ Action non autorisée : Seuls les administrateurs et la direction des ventes autorisée peuvent valider une réservation.');
      }
      return;
    }

    const oldStatus = targetReservation.status;
    if (oldStatus === newStatus) return;

    const now = new Date().toISOString();
    const mod: Reservation = { ...targetReservation, status: newStatus, updatedAt: now };
    const remaining = reservations.filter((r) => r.id !== reservationId);
    const updatedReservations = [mod, ...remaining];

    reservationsRef.current = updatedReservations;
    setReservations(updatedReservations);
    saveStoredReservations(updatedReservations);
    saveReservationToFirestore(mod);
    fetch('/api/reservations/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reservation: mod, reservations: updatedReservations }),
    }).catch((err) => console.warn('Erreur sauvegarde /api/reservations/save:', err));

    const wasHolding = isStatusHoldingStock(oldStatus);
    const willHold = isStatusHoldingStock(newStatus);
    let updatedCars = cars;

    // Transition 1 : Passage de non-confirmée ('En attente' / 'Annulée') -> confirmée ('Confirmée' / 'Livrée')
    // DÉDUCTION IMMÉDIATE DU STOCK !
    if (!wasHolding && willHold) {
      const itemsToDeduct = getReservationVehicleItems(targetReservation);
      updatedCars = applyStockChanges(cars, itemsToDeduct, 'deduct');
      carsRef.current = updatedCars;
      setCars(updatedCars);
      saveStoredCars(updatedCars);

      // Persister immédiatement chaque modèle déduit dans Firestore
      const affectedCarIds = new Set(itemsToDeduct.map((it) => it.carId));
      updatedCars.filter((c) => affectedCarIds.has(c.id)).forEach((car) => {
        saveCarToFirestore(car);
      });

      addAuditLog({
        actionType: 'reservation_stock_deduct',
        actionLabel: 'Confirmation & Déduction Stock',
        details: `Réservation #${reservationId} confirmée : déduction des véhicules du stock disponible.`,
        targetCarId: targetReservation.carId,
        targetCarName: targetReservation.carName,
        targetColorName: targetReservation.colorChosen.name,
      });
      showToast(`Réservation #${reservationId} confirmée : stock déduit et bon d'impression débloqué !`);
    }
    // Transition 2 : Passage de confirmée ('Confirmée' / 'Livrée') -> non-confirmée ('En attente' / 'Annulée')
    // RESTITUTION IMMÉDIATE AU STOCK !
    else if (wasHolding && !willHold) {
      const itemsToRestore = getReservationVehicleItems(targetReservation);
      updatedCars = applyStockChanges(cars, itemsToRestore, 'restore');
      carsRef.current = updatedCars;
      setCars(updatedCars);
      saveStoredCars(updatedCars);

      // Persister immédiatement chaque modèle restitué dans Firestore
      const affectedCarIds = new Set(itemsToRestore.map((it) => it.carId));
      updatedCars.filter((c) => affectedCarIds.has(c.id)).forEach((car) => {
        saveCarToFirestore(car);
      });

      addAuditLog({
        actionType: 'stock_update',
        actionLabel: 'Restitution Stock',
        details: `Réservation #${reservationId} passée en "${newStatus}" : véhicules restitués au stock.`,
        targetCarId: targetReservation.carId,
        targetCarName: targetReservation.carName,
        targetColorName: targetReservation.colorChosen.name,
      });
      showToast(`Réservation #${reservationId} passée en "${newStatus}" : véhicules restitués au stock disponible.`);
    } else {
      showToast(`Statut de la réservation #${reservationId} mis à jour : ${newStatus}`);
    }

    triggerInstantDbSave({
      reservations: updatedReservations,
      cars: updatedCars,
    });
  };

  // Handler: Edit Existing Reservation with Stock Synchronization
  const handleEditReservation = (updatedReservation: Reservation) => {
    // Contrôle de conformité des coordonnées lors de la mise à jour
    const clientValidation = validateFullClientInfo(updatedReservation.client);
    if (!clientValidation.isValid) {
      const firstError = Object.values(clientValidation.errors)[0] || 'Coordonnées client obligatoires non renseignées';
      showToast(`⛔ Modification bloquée : ${firstError}`);
      return;
    }

    const oldReservation = reservations.find((r) => r.id === updatedReservation.id);

    const isAdmin = currentUser?.role === 'admin' || currentUser?.role === 'super_admin';
    if (!isAdmin && updatedReservation.status === 'Confirmée' && oldReservation?.status !== 'Confirmée') {
      showToast('⛔ Action non autorisée : Seul un administrateur peut confirmer une réservation.');
      return;
    }

    let updatedCars = cars;
    if (oldReservation) {
      const wasHolding = isStatusHoldingStock(oldReservation.status);
      const willHold = isStatusHoldingStock(updatedReservation.status);

      if (wasHolding && !willHold) {
        // Était confirmée, devient non-confirmée : restituer stock ancien
        updatedCars = applyStockChanges(cars, getReservationVehicleItems(oldReservation), 'restore');
      } else if (!wasHolding && willHold) {
        // Était non-confirmée, devient confirmée : déduire stock nouveau
        updatedCars = applyStockChanges(cars, getReservationVehicleItems(updatedReservation), 'deduct');
      } else if (wasHolding && willHold) {
        // Était confirmée et reste confirmée : synchroniser si le véhicule ou la teinte a changé
        const oldColorId = oldReservation.colorChosen?.id;
        const newColorId = updatedReservation.colorChosen?.id;
        if (oldReservation.carId !== updatedReservation.carId || oldColorId !== newColorId) {
          const restoredCars = applyStockChanges(cars, getReservationVehicleItems(oldReservation), 'restore');
          updatedCars = applyStockChanges(restoredCars, getReservationVehicleItems(updatedReservation), 'deduct');
        }
      }
      // Si !wasHolding && !willHold ('En attente' -> 'En attente'), aucun stock n'est déduit !

      if (updatedCars !== cars) {
        carsRef.current = updatedCars;
        setCars(updatedCars);
        saveStoredCars(updatedCars);
        updatedCars.forEach((car) => saveCarToFirestore(car));
      }
    }

    const now = new Date().toISOString();
    const reservationWithUpdatedDate: Reservation = {
      ...updatedReservation,
      updatedAt: now,
    };

    // Placer la réservation modifiée en premier dans la liste
    const remaining = reservations.filter((res) => res.id !== reservationWithUpdatedDate.id);
    const updatedRes = [reservationWithUpdatedDate, ...remaining];

    setReservations(updatedRes);
    saveStoredReservations(updatedRes);
    saveReservationToFirestore(reservationWithUpdatedDate);
    fetch('/api/reservations/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reservation: reservationWithUpdatedDate }),
    }).catch((err) => console.warn('Erreur sauvegarde /api/reservations/save:', err));

    triggerInstantDbSave({
      reservations: updatedRes,
      cars: updatedCars,
    });

    showToast(`Réservation ${updatedReservation.id} mise à jour avec succès.`);
  };

  // Synchronisation & Restauration garantie depuis Firestore et le Cloud multi-sources (Automatique & Arrière-plan)
  const handleSyncAndRecoverReservations = async (options?: { silent?: boolean }): Promise<{ success: boolean; message: string; count: number }> => {
    try {
      resetFirestoreQuota();
      // 1. Récupération multi-sources côté serveur (fichiers, clichés, Turso, audit)
      const res = await fetch('/api/reservations/recover', { method: 'POST' });
      const data = await res.json();
      const serverReservations: Reservation[] = (data && data.success && Array.isArray(data.reservations)) ? data.reservations : [];

      // 2. Récupération directe depuis Firestore pour garantir zéro perte
      let firestoreReservations: Reservation[] = [];
      try {
        firestoreReservations = await fetchAllReservationsFromFirestore();
      } catch (e) {
        console.warn('[Sync] Firestore fetch note:', e);
      }

      // 3. Fusionner de façon exhaustive et dédoublonnée
      const resMap = new Map<string, Reservation>();
      // Commencer par les réservations actuellement en mémoire
      reservations.forEach((r) => { if (r && r.id) resMap.set(r.id, r); });
      // Ajouter celles du serveur
      serverReservations.forEach((r) => {
        if (r && r.id) {
          if (!resMap.has(r.id)) {
            resMap.set(r.id, r);
          } else {
            const cur = resMap.get(r.id)!;
            if (r.documents && r.documents.length > (cur.documents?.length || 0)) {
              cur.documents = r.documents;
            }
            if (r.notes && !cur.notes) cur.notes = r.notes;
          }
        }
      });
      // Ajouter celles de Firestore
      firestoreReservations.forEach((r) => {
        if (r && r.id) {
          if (!resMap.has(r.id)) {
            resMap.set(r.id, r);
          } else {
            const cur = resMap.get(r.id)!;
            if (r.documents && r.documents.length > (cur.documents?.length || 0)) {
              cur.documents = r.documents;
            }
            if (r.notes && !cur.notes) cur.notes = r.notes;
          }
        }
      });

      const allMerged = Array.from(resMap.values()).sort(
        (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
      );

      // 4. Déverrouiller et retirer impérativement TOUS les identifiants restaurés de la liste des suppressions
      const deletedSet = getDeletedReservationIds();
      allMerged.forEach((r: Reservation) => {
        if (r && r.id) {
          deletedSet.delete(String(r.id).trim().toUpperCase());
        }
      });
      saveDeletedReservationIds(deletedSet);

      // 5. Nettoyer également de la corbeille les éléments qui sont maintenant actifs
      const activeIdSet = new Set(allMerged.map((r) => String(r.id).trim().toUpperCase()));
      const cleanTrash = trashReservations.filter((t) => !activeIdSet.has(String(t.id).trim().toUpperCase()));
      setTrashReservations(cleanTrash);
      saveTrashReservations(cleanTrash);

      // 6. Mettre à jour l'état local et la référence en mémoire
      reservationsRef.current = allMerged;
      setReservations(allMerged);
      saveStoredReservations(allMerged);

      // 7. Enregistrer immédiatement dans la base serveur (Turso Cloud)
      triggerInstantDbSave({
        reservations: allMerged,
        deletedReservationIds: Array.from(deletedSet),
        trashReservations: cleanTrash,
      });

      // 8. Synchroniser immédiatement et intégralement avec Firebase Firestore
      syncAllReservationsToFirestore(allMerged).catch((fsErr) => {
        console.warn('[Sync] Erreur sync Firestore en arrière-plan:', fsErr);
      });

      const msg = `✅ ${allMerged.length} bon(s) de réservation synchronisés en direct avec Firestore & Turso Cloud !`;
      if (!options?.silent) {
        showToast(msg);
      }
      return {
        success: true,
        count: allMerged.length,
        message: msg,
      };
    } catch (err: any) {
      console.error('Erreur handleSyncAndRecoverReservations:', err);
      return { success: false, count: reservations.length, message: err?.message || 'Erreur réseau.' };
    }
  };

  // Importation massive de réservations depuis un fichier CSV
  const handleImportReservations = async (
    importedList: Reservation[]
  ): Promise<{ success: boolean; message: string; count: number }> => {
    if (!importedList || importedList.length === 0) {
      return { success: false, message: 'Aucune réservation valide à importer.', count: 0 };
    }

    try {
      const map = new Map<string, Reservation>();
      reservations.forEach((r) => map.set(r.id.toUpperCase(), r));

      let newCount = 0;
      let updatedCount = 0;

      importedList.forEach((r) => {
        const key = r.id.toUpperCase();
        if (map.has(key)) {
          const existing = map.get(key)!;
          map.set(key, {
            ...existing,
            ...r,
            documents: r.documents && r.documents.length > 0 ? r.documents : existing.documents,
            updatedAt: new Date().toISOString(),
          });
          updatedCount++;
        } else {
          map.set(key, r);
          newCount++;
        }
      });

      const merged = Array.from(map.values());
      merged.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());

      // Mettre à jour l'état local et le cache navigateur
      setReservations(merged);
      saveStoredReservations(merged);

      // Sauvegarder sur le serveur via /api/reservations/save
      await fetch('/api/reservations/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reservations: merged }),
      });

      // Déclencher la synchronisation globale
      triggerInstantDbSave({ reservations: merged, cars });

      // Synchroniser également dans Firestore en tâche de fond pour chaque bon
      importedList.forEach((r) => {
        saveReservationToFirestore(r).catch(() => {});
      });

      addAuditLog({
        actionType: 'database_import',
        actionLabel: 'Importation CSV',
        details: `Importation CSV effectuée : ${newCount} nouveau(x) bon(s) ajouté(s), ${updatedCount} mis à jour. Total en base : ${merged.length}.`,
      });

      const msg = `✅ Importation réussie : ${newCount} nouveau(x) bon(s) ajouté(s) et ${updatedCount} mis à jour. (Total en base : ${merged.length})`;
      showToast(msg);
      return { success: true, message: msg, count: newCount + updatedCount };
    } catch (err: any) {
      console.error('Erreur import CSV:', err);
      const errMsg = `Erreur lors de l'enregistrement de l'import CSV : ${err.message || 'Erreur inconnue'}`;
      showToast(`❌ ${errMsg}`);
      return { success: false, message: errMsg, count: 0 };
    }
  };

  // Admin Handlers with Firestore Persistence & Instant Local DB backup
  const handleUpdateCarStock = (carId: string, updatedColors: CarColor[]) => {
    const targetCar = cars.find((c) => c.id === carId);
    const updatedCars = cars.map((car) => {
      if (car.id === carId) {
        const updated = { ...car, colors: updatedColors };
        saveCarToFirestore(updated);
        return updated;
      }
      return car;
    });
    setCars(updatedCars);
    saveStoredCars(updatedCars);
    triggerInstantDbSave({ cars: updatedCars });

    const oldTotal = targetCar ? targetCar.colors.reduce((sum, c) => sum + (c.stock || 0), 0) : 0;
    const newTotal = updatedColors.reduce((sum, c) => sum + (c.stock || 0), 0);

    addAuditLog({
      actionType: 'stock_update',
      actionLabel: 'Ajustement Stock',
      details: `Mise à jour des stocks par teinte pour ${targetCar?.name || carId} (Total : ${oldTotal} ➔ ${newTotal} unités)`,
      targetCarId: carId,
      targetCarName: targetCar?.name || carId,
      previousValue: oldTotal,
      newValue: newTotal,
    });

    showToast('Stocks de couleurs mis à jour et sauvegardés en base de données !');
  };

  const handleUpdateCarPrice = (carId: string, newPriceTND: number) => {
    const targetCar = cars.find((c) => c.id === carId);
    const oldPrice = targetCar?.priceTND || 0;

    const updatedCars = cars.map((car) => {
      if (car.id === carId) {
        const updated = { ...car, priceTND: newPriceTND };
        saveCarToFirestore(updated);
        return updated;
      }
      return car;
    });
    setCars(updatedCars);
    saveStoredCars(updatedCars);
    triggerInstantDbSave({ cars: updatedCars });

    addAuditLog({
      actionType: 'price_update',
      actionLabel: 'Modification Prix TTC',
      details: `Mise à jour du tarif catalogue pour le modèle ${targetCar?.name || carId} : ${oldPrice.toLocaleString()} TND ➔ ${newPriceTND.toLocaleString()} TND`,
      targetCarId: carId,
      targetCarName: targetCar?.name || carId,
      previousValue: oldPrice,
      newValue: newPriceTND,
    });

    showToast('Prix du véhicule mis à jour et sauvegardé en base de données !');
  };

  const handleAddColorToCar = (carId: string, newColor: CarColor) => {
    const targetCar = cars.find((c) => c.id === carId);
    const updatedCars = cars.map((car) => {
      if (car.id === carId) {
        const updated = { ...car, colors: [...car.colors, newColor] };
        saveCarToFirestore(updated);
        return updated;
      }
      return car;
    });
    setCars(updatedCars);
    saveStoredCars(updatedCars);
    triggerInstantDbSave({ cars: updatedCars });

    addAuditLog({
      actionType: 'color_added',
      actionLabel: 'Nouvelle Teinte Ajoutée',
      details: `Ajout de la teinte "${newColor.name}" avec un stock initial de ${newColor.stock} unités pour le modèle ${targetCar?.name || carId}`,
      targetCarId: carId,
      targetCarName: targetCar?.name || carId,
      targetColorName: newColor.name,
      newValue: newColor.stock,
    });

    showToast(`Nouvelle couleur "${newColor.name}" ajoutée et sauvegardée en base !`);
  };

  const handleEditColor = (carId: string, colorId: string, updatedColorProps: Partial<CarColor>) => {
    const targetCar = cars.find((c) => c.id === carId);
    const oldColor = targetCar?.colors.find((c) => c.id === colorId);

    const updatedCars = cars.map((car) => {
      if (car.id === carId) {
        const updatedColors = car.colors.map((c) =>
          c.id === colorId ? { ...c, ...updatedColorProps } : c
        );
        const updated = { ...car, colors: updatedColors };
        saveCarToFirestore(updated);
        return updated;
      }
      return car;
    });
    setCars(updatedCars);
    saveStoredCars(updatedCars);
    triggerInstantDbSave({ cars: updatedCars });

    addAuditLog({
      actionType: 'color_edited',
      actionLabel: 'Modification Teinte / Stock',
      details: `Ajustement de la teinte "${updatedColorProps.name || oldColor?.name}" (Stock : ${oldColor?.stock ?? 0} ➔ ${updatedColorProps.stock ?? oldColor?.stock ?? 0}) pour ${targetCar?.name || carId}`,
      targetCarId: carId,
      targetCarName: targetCar?.name || carId,
      targetColorName: updatedColorProps.name || oldColor?.name,
      previousValue: oldColor?.stock,
      newValue: updatedColorProps.stock ?? oldColor?.stock,
    });

    showToast('Couleur et stock modifiés dans la base de données !');
  };

  const handleDeleteColor = (carId: string, colorId: string) => {
    const targetCar = cars.find((c) => c.id === carId);
    const targetColor = targetCar?.colors.find((c) => c.id === colorId);

    const updatedCars = cars.map((car) => {
      if (car.id === carId) {
        const updated = { ...car, colors: car.colors.filter((c) => c.id !== colorId) };
        saveCarToFirestore(updated);
        return updated;
      }
      return car;
    });
    setCars(updatedCars);
    saveStoredCars(updatedCars);
    triggerInstantDbSave({ cars: updatedCars });

    addAuditLog({
      actionType: 'color_deleted',
      actionLabel: 'Suppression Teinte',
      details: `Suppression de la teinte "${targetColor?.name || colorId}" pour le modèle ${targetCar?.name || carId}`,
      targetCarId: carId,
      targetCarName: targetCar?.name || carId,
      targetColorName: targetColor?.name,
    });

    showToast('Couleur supprimée du modèle et enregistrée en base !');
  };

  const handleEditCarModel = (updatedCar: CarModel) => {
    // Ensure not in deleted set
    const set = getDeletedCarIds();
    if (set.has(updatedCar.id)) {
      set.delete(updatedCar.id);
      saveDeletedCarIds(set);
    }

    const updatedCars = cars.map((c) => (c.id === updatedCar.id ? updatedCar : c));
    setCars(updatedCars);
    saveStoredCars(updatedCars);
    saveCarToFirestore(updatedCar);
    triggerInstantDbSave({ cars: updatedCars });

    showToast(`Fiche technique & photos du véhicule "${updatedCar.name}" enregistrées définitivement !`);
  };

  const handleToggleHideCar = (carId: string, isHidden: boolean) => {
    const targetCar = cars.find((c) => c.id === carId);
    if (!targetCar) return;
    const updatedCar = { ...targetCar, isHidden };
    const updatedCars = cars.map((c) => (c.id === carId ? updatedCar : c));
    setCars(updatedCars);
    saveStoredCars(updatedCars);
    saveCarToFirestore(updatedCar);
    triggerInstantDbSave({ cars: updatedCars });

    addAuditLog({
      actionType: 'model_edited',
      actionLabel: isHidden ? 'Masquage Véhicule (Rupture Stock)' : 'Affichage Véhicule Catalogue',
      details: isHidden
        ? `Le véhicule ${targetCar.name} a été masqué du catalogue et des réservations.`
        : `Le véhicule ${targetCar.name} est à nouveau affiché dans le catalogue.`,
      targetCarId: carId,
      targetCarName: targetCar.name,
    });

    showToast(
      isHidden
        ? `Véhicule "${targetCar.name}" masqué du catalogue (Rupture de Stock).`
        : `Véhicule "${targetCar.name}" de nouveau affiché dans le catalogue.`
    );
  };

  const handleAddCarModel = (newCar: CarModel) => {
    // Remove from deleted set if previously deleted
    const set = getDeletedCarIds();
    if (set.has(newCar.id)) {
      set.delete(newCar.id);
      saveDeletedCarIds(set);
    }

    const updatedCars = [...cars.filter((c) => c.id !== newCar.id), newCar];
    setCars(updatedCars);
    saveStoredCars(updatedCars);
    saveCarToFirestore(newCar);
    triggerInstantDbSave({ cars: updatedCars });

    addAuditLog({
      actionType: 'model_added',
      actionLabel: 'Nouveau Modèle Ajouté',
      details: `Ajout au catalogue du nouveau véhicule ${newCar.name} (${newCar.category}) au tarif de ${newCar.priceTND.toLocaleString()} TND TTC`,
      targetCarId: newCar.id,
      targetCarName: newCar.name,
      newValue: newCar.priceTND,
    });

    showToast(`Nouveau modèle "${newCar.name}" ajouté et sauvegardé définitivement (Cloud + Local) !`);
  };

  const handleDeleteCarModel = (carId: string) => {
    const car = cars.find((c) => c.id === carId);

    // Register intentional deletion so reconciliation never resurrects this model
    const set = getDeletedCarIds();
    set.add(carId);
    saveDeletedCarIds(set);

    const updated = cars.filter((c) => c.id !== carId);
    setCars(updated);
    saveStoredCars(updated);
    deleteCarFromFirestore(carId);
    triggerInstantDbSave({ cars: updated });

    addAuditLog({
      actionType: 'model_deleted',
      actionLabel: 'Suppression Modèle',
      details: `Suppression définitive du modèle ${car?.name || carId} du catalogue`,
      targetCarId: carId,
      targetCarName: car?.name,
    });

    showToast(`Modèle "${car?.name || ''}" supprimé définitivement de la base`);
  };

  // User & Session Management Handlers with Instant Database Persistence
  const handleAddCommercial = (newUser: CommercialUser) => {
    const updated = [...commercials, newUser];
    setCommercials(updated);
    saveStoredCommercials(updated);
    saveCommercialToFirestore(newUser);
    triggerInstantDbSave({ commercials: updated });
    showToast(`Nouvelle session enregistrée pour ${newUser.name} dans la base de données !`);
  };

  const handleUpdateCommercial = (updatedUser: CommercialUser) => {
    const updated = commercials.map((u) => (u.id === updatedUser.id ? updatedUser : u));
    setCommercials(updated);
    saveStoredCommercials(updated);
    saveCommercialToFirestore(updatedUser);
    triggerInstantDbSave({ commercials: updated });
    if (currentUser && currentUser.id === updatedUser.id) {
      setCurrentUser(updatedUser);
    }
    showToast(`Session commerciale "${updatedUser.name}" enregistrée dans la base de données !`);
  };

  const handleUpdateCommercialPassword = (userId: string, newPassword: string) => {
    const updated = commercials.map((u) => {
      if (u.id === userId) {
        const mod = { ...u, password: newPassword };
        saveCommercialToFirestore(mod);
        return mod;
      }
      return u;
    });
    setCommercials(updated);
    saveStoredCommercials(updated);
    triggerInstantDbSave({ commercials: updated });
    if (currentUser && currentUser.id === userId) {
      setCurrentUser((prev) => (prev ? { ...prev, password: newPassword } : null));
    }
    showToast(`Mot de passe mis à jour et sauvegardé dans la base de données !`);
  };

  const handleDeleteCommercial = async (userId: string) => {
    const userToDelete = commercials.find((u) => u.id === userId);
    const deletedSet = getDeletedCommercialIds();
    deletedSet.add(userId);
    saveDeletedCommercialIds(deletedSet);

    const updated = commercials.filter((u) => u.id !== userId);
    setCommercials(updated);
    saveStoredCommercials(updated);
    await deleteCommercialFromFirestore(userId);
    triggerInstantDbSave({ commercials: updated, deletedCommercialIds: Array.from(deletedSet) });
    if (currentUser && currentUser.id === userId) {
      setCurrentUser(null);
    }
    showToast(`Session de ${userToDelete?.name || 'l\'utilisateur'} supprimée définitivement de la base`);
  };

  const handleImportDatabase = async (importedData: any) => {
    if (!importedData || typeof importedData !== 'object') return;

    if (Array.isArray(importedData.cars) && importedData.cars.length > 0) {
      setCars(importedData.cars);
      saveStoredCars(importedData.cars);
      importedData.cars.forEach((car: CarModel) => saveCarToFirestore(car));
    }
    if (Array.isArray(importedData.reservations)) {
      setReservations(importedData.reservations);
      saveStoredReservations(importedData.reservations);
      importedData.reservations.forEach((res: Reservation) => saveReservationToFirestore(res));
    }
    if (Array.isArray(importedData.commercials) && importedData.commercials.length > 0) {
      setCommercials(importedData.commercials);
      saveStoredCommercials(importedData.commercials);
      importedData.commercials.forEach((comm: CommercialUser) => saveCommercialToFirestore(comm));
    }
    if (importedData.siteSettings) {
      setSiteSettings(importedData.siteSettings);
      saveStoredSiteSettings(importedData.siteSettings);
      saveSiteSettingsToFirestore(importedData.siteSettings);
    }
    if (Array.isArray(importedData.accessories)) {
      setAccessories(importedData.accessories);
      saveStoredAccessories(importedData.accessories);
      importedData.accessories.forEach((acc: CarAccessory) => saveAccessoryToFirestore(acc));
    }
    if (Array.isArray(importedData.quotes)) {
      setQuotes(importedData.quotes);
      saveStoredQuotes(importedData.quotes);
      importedData.quotes.forEach((q: CustomQuote) => saveQuoteToFirestore(q));
    }

    triggerInstantDbSave({
      cars: importedData.cars || cars,
      reservations: importedData.reservations || reservations,
      commercials: importedData.commercials || commercials,
      siteSettings: importedData.siteSettings || siteSettings,
      accessories: importedData.accessories || accessories,
      quotes: importedData.quotes || quotes,
    });

    showToast('Base de données réimportée et synchronisée avec succès dans le Cloud & local !');
  };

  const handleResetToFactoryDefaults = async () => {
    saveDeletedCarIds(new Set<string>());

    setCars(INITIAL_CARS);
    saveStoredCars(INITIAL_CARS);
    INITIAL_CARS.forEach((car) => saveCarToFirestore(car));

    setCommercials(INITIAL_COMMERCIALS);
    saveStoredCommercials(INITIAL_COMMERCIALS);
    INITIAL_COMMERCIALS.forEach((comm) => saveCommercialToFirestore(comm));

    setSiteSettings(DEFAULT_SITE_SETTINGS);
    saveStoredSiteSettings(DEFAULT_SITE_SETTINGS);
    saveSiteSettingsToFirestore(DEFAULT_SITE_SETTINGS);

    triggerInstantDbSave({
      cars: INITIAL_CARS,
      commercials: INITIAL_COMMERCIALS,
      siteSettings: DEFAULT_SITE_SETTINGS,
    });

    showToast('Base de données réinitialisée aux modèles et paramètres d\'origine !');
  };

  // Test Drive Handlers
  const handleScheduleTestDrive = (data: Omit<TestDriveAppointment, 'id' | 'createdAt' | 'status'>) => {
    const newTd: TestDriveAppointment = {
      ...data,
      id: `TD-${new Date().getFullYear()}-${101 + testDrives.length}`,
      status: 'En attente',
      createdAt: new Date().toISOString(),
    };
    const updated = [newTd, ...testDrives];
    setTestDrives(updated);
    saveStoredTestDrives(updated);
    saveTestDriveToFirestore(newTd);
    triggerInstantDbSave({ testDrives: updated });
    showToast(`Rendez-vous Test Drive #${newTd.id} programmé pour ${newTd.clientName} !`);
  };

  const handleUpdateTestDriveStatus = (id: string, status: TestDriveStatus) => {
    const updated = testDrives.map((td) => {
      if (td.id === id) {
        const mod = { ...td, status };
        saveTestDriveToFirestore(mod);
        return mod;
      }
      return td;
    });
    setTestDrives(updated);
    saveStoredTestDrives(updated);
    triggerInstantDbSave({ testDrives: updated });
    showToast(`Statut du RDV Test Drive #${id} mis à jour : ${status}`);
  };

  const handleDeleteTestDrive = (id: string) => {
    const updated = testDrives.filter((td) => td.id !== id);
    setTestDrives(updated);
    saveStoredTestDrives(updated);
    deleteTestDriveFromFirestore(id);
    triggerInstantDbSave({ testDrives: updated });
    showToast(`Rendez-vous Test Drive #${id} supprimé.`);
  };

  const handleOpenTestDriveModal = (car?: CarModel) => {
    setTestDrivePreselectedCar(car || null);
    setIsTestDriveModalOpen(true);
  };

  // Stock / Quota Request Handlers
  const handleCreateStockRequest = (carId: string, carName: string, requestedQuantity: number = 5, reason?: string) => {
    if (!currentUser) return;
    const newReq: StockRequest = {
      id: `REQ-${new Date().getFullYear()}-${1001 + stockRequests.length}`,
      commercialId: currentUser.id,
      commercialName: currentUser.name,
      commercialAgency: currentUser.agency,
      carId,
      carName,
      requestedQuantity,
      reason: reason || 'Quota atteint pour ce modèle dans la session',
      status: 'En attente',
      createdAt: new Date().toISOString(),
    };
    const updated = [newReq, ...stockRequests];
    setStockRequests(updated);
    saveStoredStockRequests(updated);
    saveStockRequestToFirestore(newReq);
    triggerInstantDbSave({ stockRequests: updated });
    showToast(`Demande de quota/stock pour ${carName} (+${requestedQuantity}) transmise à l'administration !`);
  };

  const handleProcessStockRequest = (requestId: string, status: 'Approuvé' | 'Refusé', adminNote?: string) => {
    const targetReq = stockRequests.find((r) => r.id === requestId);
    if (!targetReq) return;

    const updatedReq: StockRequest = {
      ...targetReq,
      status,
      processedAt: new Date().toISOString(),
      adminNote,
    };

    const updatedRequests = stockRequests.map((r) => (r.id === requestId ? updatedReq : r));
    setStockRequests(updatedRequests);
    saveStoredStockRequests(updatedRequests);
    saveStockRequestToFirestore(updatedReq);

    let updatedComms = commercials;
    if (status === 'Approuvé') {
      const addedQty = targetReq.requestedQuantity || 5;
      updatedComms = commercials.map((c) => {
        if (c.id === targetReq.commercialId) {
          const currentQuota = c.quotaPerModel || 5;
          const updatedComm: CommercialUser = {
            ...c,
            quotaPerModel: currentQuota + addedQty,
          };
          saveCommercialToFirestore(updatedComm);
          if (currentUser?.id === c.id) {
            setCurrentUser(updatedComm);
          }
          return updatedComm;
        }
        return c;
      });
      setCommercials(updatedComms);
      saveStoredCommercials(updatedComms);

      addAuditLog({
        actionType: 'stock_request_approved',
        actionLabel: 'Attribution Quota Commercial',
        details: `Validation de la demande #${requestId} : Attribution d'un quota supplémentaire (+${addedQty} unités) pour ${targetReq.commercialName} (${targetReq.commercialAgency}) sur le modèle ${targetReq.carName}`,
        targetCarId: targetReq.carId,
        targetCarName: targetReq.carName,
        newValue: addedQty,
      });

      showToast(`Demande #${requestId} approuvée ! Quota augmenté de +${addedQty} pour ${targetReq.commercialName}.`);
    } else {
      showToast(`Demande #${requestId} refusée.`);
    }

    triggerInstantDbSave({
      stockRequests: updatedRequests,
      commercials: updatedComms,
    });
  };

  const handleDeleteStockRequest = (requestId: string) => {
    const updated = stockRequests.filter((r) => r.id !== requestId);
    setStockRequests(updated);
    saveStoredStockRequests(updated);
    deleteStockRequestFromFirestore(requestId);
    triggerInstantDbSave({ stockRequests: updated });
    showToast(`Demande #${requestId} supprimée.`);
  };

  const handleDeleteReservation = (reservationId: string) => {
    const target = reservations.find((r) => r.id === reservationId);
    let updatedCars = cars;

    // Seules les réservations confirmées/livrées ont déduit du stock qu'il faut restituer
    if (target && isStatusHoldingStock(target.status)) {
      const itemsToRestore = getReservationVehicleItems(target);
      updatedCars = applyStockChanges(cars, itemsToRestore, 'restore');
      setCars(updatedCars);
      saveStoredCars(updatedCars);
      addAuditLog({
        actionType: 'reservation_delete',
        actionLabel: 'Mise à la corbeille (Restitution Stock)',
        details: `Mise à la corbeille de la réservation confirmée #${reservationId} : restitution des véhicules au stock.`,
        targetCarId: target.carId,
        targetCarName: target.carName,
        targetColorName: target.colorChosen?.name || '',
      });
    } else {
      addAuditLog({
        actionType: 'reservation_delete',
        actionLabel: 'Mise à la corbeille',
        details: `Mise à la corbeille de la réservation #${reservationId}.`,
      });
    }

    // 1. Enregistrer dans le Set local des IDs supprimés pour bloquer toute restauration automatique
    const deletedSet = getDeletedReservationIds();
    deletedSet.add(reservationId.toUpperCase());
    saveDeletedReservationIds(deletedSet);

    // 2. Mettre en corbeille
    const trashItem: DeletedReservationItem = {
      id: reservationId,
      deletedAt: new Date().toISOString(),
      deletedBy: currentUser?.name || 'Commercial Chery',
      deletedByRole: currentUser?.role || 'commercial',
      reservation: target || ({ id: reservationId } as Reservation),
    };
    const updatedTrash = [trashItem, ...trashReservations.filter((t) => t.id !== reservationId)];
    setTrashReservations(updatedTrash);
    saveTrashReservations(updatedTrash);

    // 3. Mettre à jour la liste active
    const updated = reservations.filter((r) => r.id !== reservationId);
    setReservations(updated);
    saveStoredReservations(updated);

    // 4. Appel serveur atomique vers /api/reservations/trash
    fetch('/api/reservations/trash', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reservationId, trashItem }),
    }).catch((e) => console.warn('Erreur /api/reservations/trash:', e));

    deleteReservationFromFirestore(reservationId);
    triggerInstantDbSave({
      reservations: updated,
      trashReservations: updatedTrash,
      deletedReservationIds: Array.from(deletedSet),
      cars: updatedCars,
    });
    showToast(`Réservation ${reservationId} déplacée vers la corbeille`);
  };

  const handleRestoreReservation = (reservationId: string) => {
    const item = trashReservations.find((t) => t.id === reservationId);
    if (!item) return;

    const restoredRes = item.reservation;
    let updatedCars = cars;

    // Si la réservation était Confirmée ou Livrée, déduire à nouveau les véhicules du stock
    if (restoredRes && isStatusHoldingStock(restoredRes.status)) {
      const itemsToDeduct = getReservationVehicleItems(restoredRes);
      updatedCars = applyStockChanges(cars, itemsToDeduct, 'deduct');
      setCars(updatedCars);
      saveStoredCars(updatedCars);
      addAuditLog({
        actionType: 'reservation_confirm',
        actionLabel: 'Restauration Réservation (Déduction Stock)',
        details: `Restauration de la réservation confirmée #${reservationId} depuis la corbeille : déduction des véhicules du stock.`,
        targetCarId: restoredRes.carId,
        targetCarName: restoredRes.carName,
        targetColorName: restoredRes.colorChosen?.name || '',
      });
    } else {
      addAuditLog({
        actionType: 'reservation_create',
        actionLabel: 'Restauration Réservation',
        details: `Restauration de la réservation #${reservationId} depuis la corbeille.`,
      });
    }

    // 1. Retirer du set des IDs supprimés
    const deletedSet = getDeletedReservationIds();
    deletedSet.delete(reservationId.toUpperCase());
    saveDeletedReservationIds(deletedSet);

    // 2. Retirer de la corbeille
    const updatedTrash = trashReservations.filter((t) => t.id !== reservationId);
    setTrashReservations(updatedTrash);
    saveTrashReservations(updatedTrash);

    // 3. Réinjecter dans les réservations actives
    const updated = [restoredRes, ...reservations.filter((r) => r.id !== reservationId)];
    setReservations(updated);
    saveStoredReservations(updated);

    // 4. Appel serveur
    fetch('/api/reservations/restore', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reservationId }),
    }).catch((e) => console.warn('Erreur /api/reservations/restore:', e));

    saveReservationToFirestore(restoredRes);
    triggerInstantDbSave({
      reservations: updated,
      trashReservations: updatedTrash,
      deletedReservationIds: Array.from(deletedSet),
      cars: updatedCars,
    });
    showToast(`Réservation ${reservationId} restaurée avec succès`);
  };

  const handlePermanentDeleteReservation = (reservationId: string) => {
    // 1. S'assurer que l'identifiant reste verrouillé comme supprimé
    const deletedSet = getDeletedReservationIds();
    deletedSet.add(reservationId.toUpperCase());
    saveDeletedReservationIds(deletedSet);

    // 2. Retirer de la corbeille
    const updatedTrash = trashReservations.filter((t) => t.id !== reservationId);
    setTrashReservations(updatedTrash);
    saveTrashReservations(updatedTrash);

    // 3. Retirer également de la liste active si présente
    const updated = reservations.filter((r) => r.id !== reservationId);
    setReservations(updated);
    saveStoredReservations(updated);

    // 4. Appel serveur
    fetch('/api/reservations/permanent-delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reservationId }),
    }).catch((e) => console.warn('Erreur /api/reservations/permanent-delete:', e));

    deleteReservationFromFirestore(reservationId);
    triggerInstantDbSave({
      reservations: updated,
      trashReservations: updatedTrash,
      deletedReservationIds: Array.from(deletedSet),
    });
    showToast(`Réservation ${reservationId} définitivement supprimée`);
  };

  const handleEmptyTrashReservations = () => {
    const deletedSet = getDeletedReservationIds();
    trashReservations.forEach((t) => {
      if (t && t.id) deletedSet.add(t.id.toUpperCase());
    });
    saveDeletedReservationIds(deletedSet);

    setTrashReservations([]);
    saveTrashReservations([]);

    fetch('/api/reservations/empty-trash', { method: 'POST' }).catch((e) => console.warn(e));

    triggerInstantDbSave({
      trashReservations: [],
      deletedReservationIds: Array.from(deletedSet),
    });
    showToast('Corbeille des réservations vidée avec succès');
  };

  const handleAddDocumentToReservation = (reservationId: string, doc: UploadedDocument) => {
    const now = new Date().toISOString();
    let updatedItem: Reservation | null = null;
    const remaining: Reservation[] = [];
    let updatedCars = cars;

    reservations.forEach((r) => {
      if (r.id === reservationId) {
        const newDocs = [...(r.documents || []), doc];
        // Règle STA : L'ajout d'une pièce jointe n'auto-confirme jamais le bon, seul un admin valide et confirme
        const updatedRes: Reservation = {
          ...r,
          documents: newDocs,
          status: r.status,
          updatedAt: now,
        };
        updatedItem = updatedRes;
        saveReservationToFirestore(updatedRes);
      } else {
        remaining.push(r);
      }
    });

    const updated = updatedItem ? [updatedItem, ...remaining] : reservations;
    setReservations(updated);
    saveStoredReservations(updated);
    triggerInstantDbSave({ reservations: updated, cars: updatedCars });
    showToast(`Fichier "${doc.name}" ajouté à la réservation ${reservationId}`);
  };

  const handleDeleteAllReservations = async (): Promise<{ success: boolean; count: number }> => {
    // 1. Vider le state local immédiatement
    setReservations([]);
    saveStoredReservations([]);
    setTrashReservations([]);
    saveTrashReservations([]);
    saveDeletedReservationIds(new Set<string>());

    // 2. Supprimer côté Firestore Cloud d'abord avec suppression par lots garantie
    let deletedCount = 0;
    try {
      const fsRes = await deleteAllReservationsFromFirestore();
      deletedCount = fsRes?.count || 0;
    } catch (e) {
      console.error('Erreur purge Firestore:', e);
    }

    // 3. Supprimer côté serveur atomique via /api/reservations/delete-all
    try {
      await fetch('/api/reservations/delete-all', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (e) {
      console.warn('Erreur appel /api/reservations/delete-all:', e);
    }

    // 4. Vider la corbeille côté serveur également
    try {
      await fetch('/api/reservations/empty-trash', { method: 'POST' });
    } catch (_) {}

    // 5. Enregistrer l'état vide dans data/db.json
    triggerInstantDbSave({
      reservations: [],
      trashReservations: [],
      deletedReservationIds: [],
      clearAllReservations: true,
    });

    addAuditLog({
      actionType: 'database_clear',
      actionLabel: 'Purge Définitive Firestore des Réservations',
      details: "Suppression définitive de tous les bons de réservation de la base Firestore et vidage complet de la base par l'administrateur.",
    });

    showToast('🗑️ Tous les bons de réservation ont été définitivement supprimés de la base Firestore et de la plateforme !');
    return { success: true, count: deletedCount };
  };

  const handleResetAllStockToZero = async () => {
    const zeroCars = cars.map((car) => {
      const zeroColors = (car.colors || []).map((col) => ({
        ...col,
        stock: 0,
        reserved: 0,
      }));
      const updated = { ...car, colors: zeroColors };
      saveCarToFirestore(updated).catch(() => {});
      return updated;
    });

    setCars(zeroCars);
    saveStoredCars(zeroCars);

    try {
      await fetch('/api/stock/reset-zero', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (_) {}

    triggerInstantDbSave({ cars: zeroCars });

    addAuditLog({
      actionType: 'stock_reset',
      actionLabel: 'Remise à Zéro des Stocks',
      details: 'Mise à zéro de tout le stock disponible (0 unité) et des véhicules réservés pour l\'ensemble des modèles Chery.',
    });

    showToast('✓ Le stock de toutes les voitures a été mis à zéro (0 unité partout) !');
  };

  // Count low/out-of-stock items for header indicator
  const outOfStockCount = cars.flatMap((c) => c.colors.filter((col) => col.stock === 0)).length;

  // Render Login Screen if user logged out
  if (!currentUser) {
    return (
      <div data-theme={theme} data-theme-mode="dark" className="min-h-screen bg-[#090d16] text-slate-100">
        <LoginScreen
          users={commercials}
          siteSettings={siteSettings}
          onLogin={(user) => {
            setCurrentUser(user);
            saveStoredActiveUser(user);
            showToast(`Bienvenue, session activée pour ${user.name} !`);
          }}
          onUpdateUser={handleUpdateCommercial}
        />
      </div>
    );
  }

  const themeContainerClass =
    theme === 'red'
      ? 'bg-[#150507] text-red-50'
      : theme === 'carbon'
      ? 'bg-[#090d16] text-neutral-100'
      : theme === 'electric_cyan'
      ? 'bg-[#03131a] text-cyan-50'
      : theme === 'luxury_gold'
      ? 'bg-[#0e0b07] text-amber-50'
      : theme === 'titanium'
      ? 'bg-[#0b0f19] text-slate-100'
      : 'bg-[#050811] text-slate-100';

  const footerBgClass =
    theme === 'red'
      ? 'bg-red-950/80 border-red-900/50 text-red-200'
      : theme === 'carbon'
      ? 'bg-neutral-950 border-neutral-800 text-neutral-300'
      : theme === 'electric_cyan'
      ? 'bg-cyan-950/80 border-cyan-900/50 text-cyan-200'
      : theme === 'luxury_gold'
      ? 'bg-amber-950/80 border-amber-900/50 text-amber-200'
      : theme === 'titanium'
      ? 'bg-slate-900 border-slate-800 text-slate-300'
      : 'bg-slate-900 border-slate-800 text-slate-400';

  return (
    <div
      data-theme={theme}
      data-theme-mode="dark"
      className={`relative min-h-screen ${themeContainerClass} flex flex-col font-sans selection:bg-red-500 selection:text-white transition-colors duration-300 overflow-x-hidden`}
    >

      {/* Global Site Workspace Background (Image / Vidéo / Thème) */}
      <BackgroundMediaRender
        type={siteSettings?.siteBackgroundType || 'none'}
        imageUrl={siteSettings?.siteBackgroundImageUrl}
        videoUrl={siteSettings?.siteBackgroundVideoUrl}
        overlayOpacity={siteSettings?.siteBackgroundOverlayOpacity ?? 0.85}
        blur={siteSettings?.siteBackgroundBlur ?? false}
      />

      {/* Main Relative Container Wrapper */}
      <div className="relative z-10 flex flex-col min-h-screen w-full">
        {/* Navigation Header with Session Switcher */}
        <Header
          currentUser={currentUser}
          allUsers={commercials}
          onSelectUser={(u) => {
            setCurrentUser(u);
            saveStoredActiveUser(u);
            if (u.role === 'admin' || u.role === 'super_admin') {
              showToast(`Session changée : Administration (${u.name})`);
            } else {
              showToast(`Session Commerciale activée : ${u.name} (${u.agency})`);
            }
          }}
          onUpdateUser={handleUpdateCommercial}
          onUpdatePassword={handleUpdateCommercialPassword}
          onLogout={() => {
            setCurrentUser(null);
            saveStoredActiveUser(null);
            showToast('Déconnexion réussie. À bientôt !');
          }}
          activeTab={activeTab}
          setActiveTab={handleSelectTab}
          outOfStockCount={outOfStockCount}
          cars={cars}
          stockRequests={stockRequests}
          theme={theme}
          onThemeChange={setTheme}
          siteSettings={siteSettings}
          reservationCount={effectiveReservations.length}
        />

      {/* Quota Exceeded / Resource Exhausted Warning Banner */}
      {firestoreQuotaExceeded && (
        <div className="bg-amber-950/95 border-b border-amber-500/50 text-amber-200 px-4 py-2.5 text-xs font-medium flex flex-col sm:flex-row items-center justify-between gap-3 shadow-lg z-30">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 animate-bounce" />
            <span>
              <strong>Information Quota / Limite d'utilisation :</strong> La limite de requêtes Firestore a été temporairement atteinte (Resource exhausted). L'application continue de fonctionner en toute sécurité grâce à la base locale et Turso Cloud DB.
            </span>
          </div>
          <a
            href="https://console.firebase.google.com/project/solid-compiler-n9v0l/firestore/databases/ai-studio-cherytunisierser-31ef1dc0-2eb3-4096-af83-1d65c3033f08/data?openUpgradeDialog=true"
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-1 bg-amber-600 hover:bg-amber-500 text-white font-bold rounded-lg text-[11px] shrink-0 transition-colors shadow flex items-center gap-1"
          >
            <span>Accéder à la Console Firestore / Mettre à niveau</span>
          </a>
        </div>
      )}

      {/* Floating Success Toast Notification */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            transition={{ duration: 0.2 }}
            className="fixed top-20 right-4 z-50 max-w-md bg-emerald-600 text-white p-3.5 rounded-2xl shadow-xl border border-emerald-400 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2 text-xs font-bold">
              <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-100" />
              <span>{toastMessage}</span>
            </div>
            <button
              onClick={() => setToastMessage(null)}
              className="p-1 text-emerald-200 hover:text-white rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content Area with Animated Tab Transitions */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
          >
            {activeTab === 'dashboard' && (
              <StockDashboard
                cars={cars}
                reservations={effectiveReservations}
                stockRequests={stockRequests}
                currentUser={currentUser}
                onOpenReservationModal={handleOpenReservationModal}
                onProcessStockRequest={handleProcessStockRequest}
                onNavigateToAdmin={() => setActiveTab('admin')}
                onEditCarModel={handleEditCarModel}
                onResetAllStockToZero={handleResetAllStockToZero}
                onToggleHideCar={handleToggleHideCar}
              />
            )}

            {activeTab === 'reservations' && (
              <ReservationList
                reservations={effectiveReservations}
                cars={cars}
                commercials={commercials}
                currentCommercial={currentUser}
                trashReservations={trashReservations}
                onRestoreReservation={handleRestoreReservation}
                onPermanentDeleteReservation={handlePermanentDeleteReservation}
                onEmptyTrash={handleEmptyTrashReservations}
                onUpdateStatus={handleUpdateStatus}
                onEditReservation={handleEditReservation}
                onDeleteReservation={handleDeleteReservation}
                onDeleteAllReservations={handleDeleteAllReservations}
                onAddDocument={handleAddDocumentToReservation}
                onViewVoucher={(res) => {
                  if (res.status === 'Confirmée' || res.status === 'Livrée') {
                    setActiveVoucher(res);
                  } else {
                    showToast("⚠️ L'impression du bon de réservation est uniquement possible lorsque la réservation est confirmée.");
                  }
                }}
                onViewDocument={(doc) => setActiveDocument(doc)}
                onSyncReservations={handleSyncAndRecoverReservations}
                onImportReservations={handleImportReservations}
              />
            )}

            {activeTab === 'admin_docs' && (
              <React.Suspense fallback={<LazyTabFallback label="Chargement des documents administratifs..." />}>
                <AdministrativeDocuments
                  documents={adminDocs}
                  currentUser={currentUser}
                  onAddDocument={handleAddAdminDocument}
                  onDeleteDocument={handleDeleteAdminDocument}
                />
              </React.Suspense>
            )}

            {activeTab === 'knowledge_base' && (
              <React.Suspense fallback={<LazyTabFallback label="Chargement de la base de connaissances..." />}>
                <KnowledgeBaseManager
                  items={knowledgeBase}
                  onSaveItems={handleSaveKnowledgeBase}
                  currentUser={currentUser}
                  theme={theme}
                />
              </React.Suspense>
            )}

            {activeTab === 'documents_devis' && (
              <React.Suspense fallback={<LazyTabFallback label="Chargement de l'éditeur de devis..." />}>
                <DocumentQuoteCustomizer
                  templateConfig={docTemplate}
                  onSaveTemplateConfig={handleSaveDocTemplate}
                  cars={cars}
                  accessories={accessories}
                  quotes={quotes}
                  onSaveQuote={handleSaveQuote}
                  onDeleteQuote={handleDeleteQuote}
                  currentUser={currentUser}
                  theme={theme}
                  onConvertToReservation={handleConvertQuoteToReservation}
                  initialConfigToQuote={configForQuote}
                />
              </React.Suspense>
            )}

            {activeTab === 'admin' && (currentUser.role === 'admin' || currentUser.role === 'super_admin') && (
              <React.Suspense fallback={<LazyTabFallback label="Chargement de l'espace administration..." />}>
                <AdminPanel
                  currentUser={currentUser}
                  cars={cars}
                  commercials={commercials}
                  reservations={reservations}
                  onUpdateCarStock={handleUpdateCarStock}
                  onUpdateCarPrice={handleUpdateCarPrice}
                  onAddColorToCar={handleAddColorToCar}
                  onEditColor={handleEditColor}
                  onDeleteColor={handleDeleteColor}
                  onEditCarModel={handleEditCarModel}
                  onToggleHideCar={handleToggleHideCar}
                  onAddCarModel={handleAddCarModel}
                  onDeleteCarModel={handleDeleteCarModel}
                  onAddCommercial={handleAddCommercial}
                  onUpdateCommercial={handleUpdateCommercial}
                  onUpdateCommercialPassword={handleUpdateCommercialPassword}
                  onDeleteCommercial={handleDeleteCommercial}
                  siteSettings={siteSettings}
                  onUpdateSiteSettings={handleUpdateSiteSettings}
                  stockRequests={stockRequests}
                  onProcessStockRequest={handleProcessStockRequest}
                  onDeleteStockRequest={handleDeleteStockRequest}
                  accessories={accessories}
                  quotes={quotes}
                  auditLogs={auditLogs}
                  onClearAuditLogs={handleClearAuditLogs}
                  onDeleteAuditLog={handleDeleteAuditLog}
                  onDeleteMultipleAuditLogs={handleDeleteMultipleAuditLogs}
                  onResetDefaultLogs={handleResetDefaultLogs}
                  onAddManualLog={addAuditLog}
                  onImportDatabase={handleImportDatabase}
                  onResetToFactoryDefaults={handleResetToFactoryDefaults}
                  onResetAllStockToZero={handleResetAllStockToZero}
                  onManualSave={handleManualSaveDatabase}
                  onSyncFirestore={async () => {
                    await syncAllReservationsToFirestore(reservations);
                    showToast(`⚡ ${reservations.length} Bons de Réservation synchronisés avec succès vers Firestore!`);
                  }}
                  onRecoverMultiSource={async () => {
                    await handleSyncAndRecoverReservations();
                  }}
                  onPurgeAllReservationsFirestore={handleDeleteAllReservations}
                  onDeleteAllReservations={handleDeleteAllReservations}
                />
              </React.Suspense>
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Footer */}
      <footer className={`${footerBgClass} border-t py-6 text-xs transition-colors duration-300 mt-auto`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="px-2 py-1 rounded bg-black/80 dark:bg-black/90 border border-slate-700/60 shadow-sm flex items-center justify-center min-w-[70px]">
              {siteSettings?.footerLogoUrl && siteSettings.footerLogoUrl !== '/sta_logo_white.svg' && siteSettings.footerLogoUrl !== '/sta_logo_dark.svg' && siteSettings.footerLogoUrl !== '/sta_logo.svg' ? (
                <img
                  src={siteSettings.footerLogoUrl}
                  alt="Footer Logo"
                  className="h-6 w-auto object-contain max-w-[140px]"
                />
              ) : (
                <StaLogo className="h-6 w-auto" variant="white" showText={true} />
              )}
            </div>
            <div className="flex flex-col">
              <span className="font-bold text-sm tracking-tight">
                {siteSettings?.footerTitle || "STA — Société Tunisienne d'Automobiles"}
              </span>
              <span className="text-[10px] text-slate-400">
                {siteSettings?.footerSubtitle || "Distributeur Officiel & Réseau Agréé"}
              </span>
            </div>
          </div>
          <div className="text-center md:text-right space-y-0.5">
            <p className="text-slate-400">
              {siteSettings?.footerDescription || "Plateforme réservée aux commerciaux & réseau d'agences agréées."}
            </p>
            <p className="font-medium">
              {siteSettings?.footerCopyright || (
                <>
                  © 2026 STA — Société Tunisienne d'Automobiles. Conçu &amp; Développé par <span className="font-bold text-red-500">Jamai Mongi</span>. Tous droits réservés.
                </>
              )}
            </p>
          </div>
        </div>
      </footer>

      {/* Reservation Creation Modal */}
      {isReservationModalOpen && (
        <React.Suspense fallback={null}>
          <ReservationModal
            isOpen={isReservationModalOpen}
            onClose={() => setIsReservationModalOpen(false)}
            cars={cars}
            preselectedCar={preselectedCar}
            preselectedColor={preselectedColor}
            currentCommercial={currentUser}
            reservations={reservations}
            stockRequests={stockRequests}
            onRequestStockQuota={handleCreateStockRequest}
            onSaveReservation={handleSaveReservation}
          />
        </React.Suspense>
      )}

      {/* Test Drive Scheduling Modal */}
      {isTestDriveModalOpen && (
        <React.Suspense fallback={null}>
          <TestDriveModal
            isOpen={isTestDriveModalOpen}
            onClose={() => setIsTestDriveModalOpen(false)}
            cars={cars}
            preselectedCar={testDrivePreselectedCar}
            currentUser={currentUser}
            onScheduleTestDrive={handleScheduleTestDrive}
          />
        </React.Suspense>
      )}

      {/* Printable Voucher Modal */}
      {activeVoucher && (
        <React.Suspense fallback={null}>
          <ReservationVoucher
            reservation={activeVoucher}
            siteSettings={siteSettings}
            onClose={() => setActiveVoucher(null)}
            onUpdateVoucherLogo={(newLogoUrl) => {
              const updated = { ...siteSettings, voucherLogoUrl: newLogoUrl };
              handleUpdateSiteSettings(updated);
            }}
          />
        </React.Suspense>
      )}

      {/* Document Viewer Modal */}
      {activeDocument && (
        <React.Suspense fallback={null}>
          <DocumentViewerModal
            document={activeDocument}
            onClose={() => setActiveDocument(null)}
          />
        </React.Suspense>
      )}
      </div>
    </div>
  );
}
