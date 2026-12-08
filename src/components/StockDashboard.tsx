import React, { useState, useMemo } from 'react';
import { CarModel, CarColor, Reservation, CommercialUser, StockRequest } from '../types';
import { getFullCarPrice } from '../data/cheryData';
import { getCarDimensions, sortCarList, CarSortOption, CAR_SORT_OPTIONS } from '../utils/carDimensions';
import { hasBatteryWarranty } from '../utils/warrantyUtils';
import {
  Search,
  CheckCircle2,
  Car,
  Package,
  Sparkles,
  Plus,
  AlertCircle,
  FileText,
  Bell,
  X,
  Sliders,
  AlertTriangle,
  ArrowUpDown,
  DollarSign,
  Ruler,
  Camera,
  Upload,
  RotateCcw,
  Eye,
  EyeOff,
} from 'lucide-react';
import { TechSpecModal } from './TechSpecModal';
import { CarPhotoUploadModal } from './CarPhotoUploadModal';

interface StockDashboardProps {
  cars: CarModel[];
  reservations?: Reservation[];
  stockRequests?: StockRequest[];
  currentUser?: CommercialUser;
  onOpenReservationModal: (car: CarModel, color?: CarColor) => void;
  onProcessStockRequest?: (id: string, status: 'Approuvé' | 'Refusé') => void;
  onNavigateToAdmin?: () => void;
  onEditCarModel?: (updatedCar: CarModel) => void;
  onResetAllStockToZero?: () => void;
  onToggleHideCar?: (carId: string, isHidden: boolean) => void;
}

export const StockDashboard: React.FC<StockDashboardProps> = ({
  cars,
  stockRequests = [],
  currentUser,
  onOpenReservationModal,
  onProcessStockRequest,
  onNavigateToAdmin,
  onEditCarModel,
  onResetAllStockToZero,
  onToggleHideCar,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [stockFilter, setStockFilter] = useState<'all' | 'in_stock' | 'low_stock' | 'out_of_stock' | 'hidden'>('all');
  const [sortBy, setSortBy] = useState<CarSortOption>('price-asc');
  const [selectedSpecCar, setSelectedSpecCar] = useState<CarModel | null>(null);
  const [selectedPhotoCar, setSelectedPhotoCar] = useState<CarModel | null>(null);
  const [isResetStockModalOpen, setIsResetStockModalOpen] = useState<boolean>(false);

  // Model-based metrics (instead of color counts or reservations)
  const totalVehiclesAvailable = useMemo(() => {
    return cars.reduce((acc, car) => {
      return acc + car.colors.reduce((cAcc, col) => cAcc + col.stock, 0);
    }, 0);
  }, [cars]);

  const modelsInStock = useMemo(() => {
    return cars.filter((car) => {
      const carTotalStock = car.colors.reduce((sum, col) => sum + col.stock, 0);
      return carTotalStock > 0;
    });
  }, [cars]);

  const modelsOutOfStock = useMemo(() => {
    return cars.filter((car) => {
      const carTotalStock = car.colors.reduce((sum, col) => sum + col.stock, 0);
      return carTotalStock === 0;
    });
  }, [cars]);

  const modelsLowStock = useMemo(() => {
    return cars.filter((car) => {
      const carTotalStock = car.colors.reduce((sum, col) => sum + col.stock, 0);
      return carTotalStock > 0 && carTotalStock <= 3;
    });
  }, [cars]);

  // Filter and sort cars logic (category, search, stock level, price, size)
  const filteredAndSortedCars = useMemo(() => {
    const filtered = cars.filter((car) => {
      const term = searchTerm.toLowerCase().trim();
      const matchesSearch =
        term === '' ||
        car.name.toLowerCase().includes(term) ||
        car.category.toLowerCase().includes(term) ||
        car.energy.toLowerCase().includes(term) ||
        car.colors.some((col) => col.name.toLowerCase().includes(term) || col.hexCode.toLowerCase().includes(term));

      const matchesCategory = selectedCategory === 'all' || car.category === selectedCategory;

      const totalStock = car.colors.reduce((sum, c) => sum + c.stock, 0);
      let matchesStock = true;
      if (stockFilter === 'in_stock') {
        matchesStock = totalStock > 3 && !car.isHidden;
      } else if (stockFilter === 'low_stock') {
        matchesStock = totalStock > 0 && totalStock <= 3 && !car.isHidden;
      } else if (stockFilter === 'out_of_stock') {
        matchesStock = totalStock === 0 && !car.isHidden;
      } else if (stockFilter === 'hidden') {
        matchesStock = Boolean(car.isHidden);
      }

      const isUserAdmin = currentUser?.role === 'admin' || currentUser?.role === 'super_admin';
      if (car.isHidden && !isUserAdmin && stockFilter !== 'hidden') return false;

      return matchesSearch && matchesCategory && matchesStock;
    });

    return sortCarList(filtered, sortBy);
  }, [cars, searchTerm, selectedCategory, stockFilter, sortBy]);

  const activeSortMeta = CAR_SORT_OPTIONS.find((s) => s.id === sortBy) || CAR_SORT_OPTIONS[0];

  return (
    <div className="space-y-6">
      {/* SYSTÈME DE NOTIFICATION AUTOMATIQUE - DEMANDES DE STOCK */}
      {stockRequests.length > 0 && (
        <div className="bg-gradient-to-r from-amber-950/80 via-slate-900 to-slate-900 border border-amber-500/50 rounded-2xl p-4 shadow-xl relative overflow-hidden">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="p-3 bg-amber-500/20 text-amber-400 border border-amber-500/40 rounded-xl shrink-0 relative mt-0.5">
                <Bell className="w-6 h-6 animate-bounce" />
                {stockRequests.filter((r) => r.status === 'En attente').length > 0 && (
                  <span className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full animate-ping" />
                )}
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2.5 py-0.5 bg-amber-500/20 text-amber-300 border border-amber-500/40 font-mono text-[10px] font-black rounded-full uppercase flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-amber-400" /> Alerte Stock Châssis
                  </span>
                  <span className="text-xs text-slate-400 font-medium">
                    {stockRequests.filter((r) => r.status === 'En attente').length} demande(s) en attente de validation
                  </span>
                </div>

                <h4 className="text-base font-extrabold text-white mt-1 flex items-center gap-2">
                  <span>Dernière demande transmise :</span>
                  <span className="text-red-400 font-black">{stockRequests[0].carName}</span>
                  <span className="px-2 py-0.5 bg-blue-500/20 text-blue-300 text-xs font-bold rounded-lg border border-blue-500/30">
                    +{stockRequests[0].requestedQuantity} Réservations
                  </span>
                </h4>

                <p className="text-xs text-slate-300 mt-1">
                  Par <strong>{stockRequests[0].commercialName}</strong> ({stockRequests[0].commercialAgency || 'Agence Chery'}) • Transmis le {new Date(stockRequests[0].createdAt).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 w-full md:w-auto justify-end">
              {currentUser && (currentUser.role === 'admin' || currentUser.role === 'super_admin') && (
                <>
                  {stockRequests[0].status === 'En attente' && onProcessStockRequest && (
                    <button
                      type="button"
                      onClick={() => onProcessStockRequest(stockRequests[0].id, 'Approuvé')}
                      className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-extrabold flex items-center gap-1.5 shadow-md shadow-emerald-950 cursor-pointer transition-all"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Approuver (+{stockRequests[0].requestedQuantity})</span>
                    </button>
                  )}
                  {onNavigateToAdmin && (
                    <button
                      type="button"
                      onClick={onNavigateToAdmin}
                      className="px-3.5 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-extrabold flex items-center gap-1.5 shadow-md shadow-amber-950 cursor-pointer transition-all"
                    >
                      <Sliders className="w-4 h-4" />
                      <span>Espace Administration</span>
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Real-time KPI Cards - Focused on Car Models */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Stock Total Véhicules */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">Stock Total Véhicules</p>
              <h3 className="text-3xl font-extrabold text-white mt-1 font-mono">{totalVehiclesAvailable}</h3>
              <p className="text-xs text-emerald-400 font-medium mt-1 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Châssis Disponibles Réseau STA
              </p>
            </div>
            <div className="p-3 bg-red-600/10 border border-red-500/20 text-red-500 rounded-xl">
              <Car className="w-6 h-6" />
            </div>
          </div>
        </div>

        {/* Modèles en Stock */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">Modèles en Stock</p>
              <h3 className="text-3xl font-extrabold text-emerald-400 mt-1 font-mono">{modelsInStock.length} / {cars.length}</h3>
              <p className="text-xs text-slate-400 mt-1">Gamme Chery livrable</p>
            </div>
            <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-xl">
              <Package className="w-6 h-6" />
            </div>
          </div>
        </div>

        {/* Modèles Épuisés */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">Modèles Épuisés</p>
              <h3 className="text-3xl font-extrabold text-red-400 mt-1 font-mono">{modelsOutOfStock.length}</h3>
              <p className="text-xs text-slate-400 mt-1">Rupture de stock modèle</p>
            </div>
            <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-400 rounded-xl">
              <AlertCircle className="w-6 h-6" />
            </div>
          </div>
        </div>

        {/* Modèles en Stock Faible */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">Modèles Stock Faible</p>
              <h3 className="text-3xl font-extrabold text-amber-400 mt-1 font-mono">{modelsLowStock.length}</h3>
              <p className="text-xs text-slate-400 mt-1">≤ 3 unités restantes</p>
            </div>
            <div className="p-3 bg-amber-500/10 border border-amber-500/20 text-amber-400 rounded-xl">
              <AlertTriangle className="w-6 h-6" />
            </div>
          </div>
        </div>
      </div>

      {/* Barre d'action rapide administrateur : Remise à zéro des stocks */}
      {currentUser && (currentUser.role === 'admin' || currentUser.role === 'super_admin') && onResetAllStockToZero && (
        <div className="bg-slate-900/80 border border-red-900/40 rounded-2xl p-3 px-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs shadow-md">
          <div className="flex items-center gap-2 text-slate-300">
            <span className="w-2 h-2 rounded-full bg-red-400 shrink-0"></span>
            <span>Gestion globale du parc véhicules : Réinitialiser le stock de tous les modèles à zéro (0 unité).</span>
          </div>
          <button
            type="button"
            onClick={() => setIsResetStockModalOpen(true)}
            className="w-full sm:w-auto px-3.5 py-2 bg-red-950/70 hover:bg-red-700 text-red-300 hover:text-white font-bold text-xs rounded-xl border border-red-800/80 hover:border-red-500 flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-sm shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5 text-red-400" />
            <span>Mettre tout le stock à zéro (0 unité)</span>
          </button>
        </div>
      )}

      {/* Filters & Sorting Bar */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-sm space-y-3">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          {/* Search Box */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Rechercher modèle (Tiggo, Arrizo, Himla, PHEV...)"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-8 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-red-500 transition-all"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Controls: Category + Sort Dropdown + Stock Level */}
          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
            {/* Category */}
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-slate-200 focus:outline-none focus:ring-2 focus:ring-red-500 font-medium cursor-pointer shrink-0"
            >
              <option value="all">Toutes Catégories ({cars.length})</option>
              <option value="SUV">SUV</option>
              <option value="Berline">Berline</option>
              <option value="Pick-up">Pick-up</option>
              <option value="Hybride">Hybride / PHEV</option>
              <option value="Électrique">Électrique</option>
            </select>

            {/* Main Sorting Dropdown */}
            <div className="flex items-center gap-2 bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 shrink-0">
              <ArrowUpDown className="w-3.5 h-3.5 text-red-500 shrink-0" />
              <div className="flex flex-col">
                <span className="text-[9px] uppercase tracking-wider text-slate-400 font-bold">Ordre :</span>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as CarSortOption)}
                  className="bg-transparent text-xs font-bold text-white focus:outline-none cursor-pointer pr-1"
                >
                  <option value="price-asc" className="bg-slate-900 text-white">💰 Prix croissant</option>
                  <option value="price-desc" className="bg-slate-900 text-white">💎 Prix décroissant</option>
                  <option value="size-asc" className="bg-slate-900 text-white">📏 Taille croissante</option>
                  <option value="size-desc" className="bg-slate-900 text-white">📐 Taille décroissante</option>
                  <option value="stock-desc" className="bg-slate-900 text-white">📦 Stock disponible</option>
                  <option value="name-asc" className="bg-slate-900 text-white">🔤 Nom (A-Z)</option>
                </select>
              </div>
            </div>

            {/* Stock Level Filter */}
            <div className="flex bg-slate-950 p-1 border border-slate-800 rounded-xl text-xs font-medium shrink-0 flex-wrap">
              <button
                onClick={() => setStockFilter('all')}
                className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                  stockFilter === 'all' ? 'bg-red-600 text-white shadow' : 'text-slate-400 hover:text-white'
                }`}
              >
                Tous
              </button>
              <button
                onClick={() => setStockFilter('in_stock')}
                className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                  stockFilter === 'in_stock' ? 'bg-emerald-600 text-white shadow' : 'text-slate-400 hover:text-white'
                }`}
              >
                En Stock
              </button>
              <button
                onClick={() => setStockFilter('low_stock')}
                className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                  stockFilter === 'low_stock' ? 'bg-amber-600 text-white shadow' : 'text-slate-400 hover:text-white'
                }`}
              >
                Faible
              </button>
              <button
                onClick={() => setStockFilter('out_of_stock')}
                className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                  stockFilter === 'out_of_stock' ? 'bg-red-600 text-white shadow' : 'text-slate-400 hover:text-white'
                }`}
              >
                Épuisé
              </button>
              {currentUser && (currentUser.role === 'admin' || currentUser.role === 'super_admin') && (
                <button
                  onClick={() => setStockFilter('hidden')}
                  className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer flex items-center gap-1 ${
                    stockFilter === 'hidden'
                      ? 'bg-rose-600 text-white shadow ring-1 ring-rose-400 font-bold'
                      : 'text-rose-400 hover:text-rose-300'
                  }`}
                  title="Afficher uniquement les véhicules masqués du catalogue"
                >
                  <EyeOff className="w-3 h-3" />
                  <span>Masquées ({cars.filter((c) => c.isHidden).length})</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Quick Order Tabs */}
        <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between flex-wrap gap-2 text-xs">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] font-bold text-slate-400 flex items-center gap-1 mr-1">
              <Sparkles className="w-3 h-3 text-amber-400" />
              Trier rapidement :
            </span>

            <button
              type="button"
              onClick={() => setSortBy('price-asc')}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                sortBy === 'price-asc'
                  ? 'bg-emerald-600 text-white shadow ring-1 ring-emerald-400'
                  : 'bg-slate-950 hover:bg-slate-800 text-slate-300 border border-slate-800'
              }`}
            >
              <DollarSign className="w-3 h-3 text-emerald-300" />
              <span>Prix ↗ (Moins cher)</span>
            </button>

            <button
              type="button"
              onClick={() => setSortBy('price-desc')}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                sortBy === 'price-desc'
                  ? 'bg-emerald-600 text-white shadow ring-1 ring-emerald-400'
                  : 'bg-slate-950 hover:bg-slate-800 text-slate-300 border border-slate-800'
              }`}
            >
              <DollarSign className="w-3 h-3 text-emerald-300" />
              <span>Prix ↘ (Plus cher)</span>
            </button>

            <button
              type="button"
              onClick={() => setSortBy('size-asc')}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                sortBy === 'size-asc'
                  ? 'bg-blue-600 text-white shadow ring-1 ring-blue-400'
                  : 'bg-slate-950 hover:bg-slate-800 text-slate-300 border border-slate-800'
              }`}
            >
              <Ruler className="w-3 h-3 text-blue-300" />
              <span>Taille ↗ (Compact)</span>
            </button>

            <button
              type="button"
              onClick={() => setSortBy('size-desc')}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                sortBy === 'size-desc'
                  ? 'bg-blue-600 text-white shadow ring-1 ring-blue-400'
                  : 'bg-slate-950 hover:bg-slate-800 text-slate-300 border border-slate-800'
              }`}
            >
              <Ruler className="w-3 h-3 text-blue-300" />
              <span>Taille ↘ (Grand)</span>
            </button>
          </div>

          <div className="text-[11px] text-slate-400 font-mono">
            {filteredAndSortedCars.length} modèle(s) • <span className="text-slate-200 font-bold">{activeSortMeta.label}</span>
          </div>
        </div>
      </div>

      {/* Stock Matrix per Car Model */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {filteredAndSortedCars.map((car, index) => {
          const totalCarStock = car.colors.reduce((acc, c) => acc + c.stock, 0);
          const fullPrice = getFullCarPrice(car);

          return (
            <div
              key={car.id}
              className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-md hover:border-slate-700 transition-all flex flex-col"
            >
              {/* Car Header & Image */}
              <div
                onClick={() => setSelectedSpecCar(car)}
                title="Cliquer pour afficher la Fiche Technique Flottante (PDF / Image)"
                className="relative h-48 bg-slate-950 overflow-hidden cursor-pointer group/img"
              >
                <img
                  src={car.imageUrl}
                  alt={car.name}
                  className="w-full h-full object-cover group-hover/img:scale-105 transition-transform duration-500 opacity-90"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/40 to-transparent" />

                {/* Hover Overlay Badge for Tech Specs */}
                <div className="absolute inset-0 bg-slate-950/40 opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
                  <span className="px-3.5 py-2 bg-red-600/90 backdrop-blur text-white text-xs font-bold rounded-xl shadow-xl flex items-center gap-2 border border-red-400/50 transform translate-y-2 group-hover/img:translate-y-0 transition-all">
                    <FileText className="w-4 h-4" />
                    <span>Fiche Technique (PDF / Image)</span>
                  </span>
                </div>

                <div className="absolute top-3 left-3 flex items-center gap-1.5 flex-wrap max-w-[70%]">
                  {/* Rank badge */}
                  <span className="px-2 py-0.5 bg-red-600 text-white text-[11px] font-black rounded-lg shadow font-mono border border-red-400/40">
                    #{index + 1}
                  </span>
                  <span className="px-2.5 py-1 bg-slate-900/90 backdrop-blur text-red-400 border border-red-500/30 text-xs font-bold rounded-lg shadow">
                    {car.category}
                  </span>
                  <span className="px-2.5 py-1 bg-slate-900/90 backdrop-blur text-slate-300 text-xs font-semibold rounded-lg shadow">
                    {car.energy}
                  </span>
                </div>

                <div className="absolute top-3 right-3 flex items-center gap-1.5">
                  {car.isHidden && (
                    <span className="px-2.5 py-1 bg-rose-950/95 backdrop-blur text-rose-300 border border-rose-500/60 font-extrabold text-xs rounded-lg shadow flex items-center gap-1 animate-pulse">
                      <EyeOff className="w-3.5 h-3.5 text-rose-400" />
                      <span>Masquée du Catalogue</span>
                    </span>
                  )}
                  <span
                    className={`px-2.5 py-1 text-xs font-extrabold rounded-lg shadow font-mono ${
                      totalCarStock > 5
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                        : totalCarStock > 0
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                        : 'bg-red-500/20 text-red-300 border border-red-500/40'
                    }`}
                  >
                    Stock Modèle : {totalCarStock} unit.
                  </span>
                </div>

                <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-2">
                  <div>
                    <h3 className="text-xl font-extrabold text-white tracking-tight">{car.name}</h3>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-[9px] uppercase font-bold text-emerald-400 block tracking-wider">Prix Clé en Main</span>
                    <span className="text-lg font-black text-emerald-400 font-mono leading-none block">
                      {fullPrice.toLocaleString()} TND
                    </span>
                  </div>
                </div>
              </div>

              {/* Nomenclature des couleurs & Stock Detail Section */}
              <div className="p-4 bg-slate-900 space-y-3 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-2.5">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                      <span>Nomenclature des Teintes & Disponibilité</span>
                      <span className="text-[10px] text-slate-500 font-normal">({car.colors.length} teintes constructeur)</span>
                    </h4>
                    <div className="flex items-center gap-1.5 flex-wrap justify-end">
                      <span className="text-[11px] text-slate-400 italic">Garantie {car.guarantee}</span>
                      {hasBatteryWarranty(car.name) && (
                        <span className="text-[10px] text-emerald-400 font-semibold bg-emerald-950/40 px-1.5 py-0.5 rounded border border-emerald-800/40">
                          Batterie 8 ans / 160 000 km
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Color Cards Grid with full nomenclature */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {car.colors.map((color) => {
                      const isOutOfStock = color.stock === 0;
                      const isLowStock = color.stock > 0 && color.stock <= 2;

                      return (
                        <div
                          key={color.id}
                          className={`p-2.5 rounded-xl border transition-all flex items-center justify-between gap-2 ${
                            isOutOfStock
                              ? 'bg-red-950/20 border-red-900/40 text-slate-400 opacity-80'
                              : isLowStock
                              ? 'bg-amber-950/20 border-amber-800/40 text-slate-100'
                              : 'bg-slate-950 border-slate-800 text-slate-100 hover:border-slate-700'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {/* Color Swatch Circle */}
                            <div
                              className="w-6 h-6 rounded-full border-2 border-slate-700 shadow-inner shrink-0 relative"
                              style={{ backgroundColor: color.hexCode }}
                              title={`${color.name} (${color.hexCode})`}
                            >
                              {color.hexCode.toUpperCase() === '#FFFFFF' && (
                                <span className="absolute inset-0 rounded-full border border-slate-300/40 pointer-events-none" />
                              )}
                            </div>

                            <div className="min-w-0">
                              <span className="text-[10px] uppercase tracking-wider font-extrabold text-sky-400 block leading-tight">
                                Couleur Extérieure :
                              </span>
                              <p className="text-xs sm:text-sm font-bold text-white truncate">{color.name}</p>
                              <div className="flex items-center gap-1.5 flex-wrap text-xs mt-1">
                                <span className="text-slate-400 font-mono text-[11px] bg-slate-900 px-1 py-0.5 rounded border border-slate-800">{color.hexCode}</span>
                                <span className="text-slate-600">•</span>
                                <span className="text-amber-300 font-bold text-xs bg-amber-950/50 px-2 py-0.5 rounded border border-amber-500/40 inline-flex items-center gap-1">
                                  <span className="text-slate-300 font-medium">Intérieur :</span>
                                  <span>{color.interiorColor || 'Noir'}</span>
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Stock pill */}
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span
                              className={`text-[11px] font-bold px-2 py-0.5 rounded-md font-mono ${
                                isOutOfStock
                                  ? 'bg-red-500/20 text-red-400 border border-red-500/30'
                                  : isLowStock
                                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                                  : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                              }`}
                            >
                              {isOutOfStock ? '0 Épuisé' : `${color.stock} dispo`}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Card Action Buttons for whole car */}
                <div className="pt-2 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => setSelectedPhotoCar(car)}
                      className="px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-amber-300 hover:text-amber-200 border border-amber-500/30 flex items-center gap-1.5 transition-colors cursor-pointer"
                      title="Gérer et téléverser des photos pour ce modèle"
                    >
                      <Camera className="w-4 h-4 text-amber-400" />
                      <span>Photos ({1 + (car.galleryImages?.length || 0)})</span>
                    </button>

                    {/* Bouton Masquer / Afficher du Catalogue (Admins & Super Admins) */}
                    {currentUser && (currentUser.role === 'admin' || currentUser.role === 'super_admin') && (
                      car.isHidden ? (
                        <button
                          type="button"
                          onClick={() => onToggleHideCar?.(car.id, false)}
                          className="px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-950 hover:bg-emerald-900 text-emerald-300 border border-emerald-500/50 flex items-center gap-1.5 transition-colors cursor-pointer shadow-sm"
                          title="Rendre cette voiture visible dans le catalogue et les réservations"
                        >
                          <Eye className="w-4 h-4 text-emerald-400" />
                          <span>Afficher au Catalogue</span>
                        </button>
                      ) : totalCarStock === 0 ? (
                        <button
                          type="button"
                          onClick={() => onToggleHideCar?.(car.id, true)}
                          className="px-3.5 py-2 rounded-xl text-xs font-bold bg-rose-900/90 hover:bg-rose-800 text-rose-200 border border-rose-500/60 flex items-center gap-1.5 transition-all cursor-pointer shadow-md shadow-rose-950/50 animate-pulse"
                          title="Masquer cette voiture sans stock du catalogue et des disponibilités"
                        >
                          <EyeOff className="w-4 h-4 text-rose-300" />
                          <span>Masquer (Stock 0)</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onToggleHideCar?.(car.id, true)}
                          className="px-3.5 py-2 rounded-xl text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-rose-300 border border-slate-700 flex items-center gap-1.5 transition-colors cursor-pointer"
                          title="Masquer ce modèle du catalogue"
                        >
                          <EyeOff className="w-4 h-4 text-slate-400" />
                          <span>Masquer</span>
                        </button>
                      )
                    )}
                  </div>

                  <button
                    onClick={() => onOpenReservationModal(car)}
                    disabled={totalCarStock === 0 || Boolean(car.isHidden)}
                    className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all shadow ${
                      totalCarStock > 0 && !car.isHidden
                        ? 'bg-red-600 hover:bg-red-500 text-white shadow-red-600/20 cursor-pointer'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    <Plus className="w-4 h-4" />
                    <span>Créer Réservation Client</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Floating Tech Spec Sheet Modal with Gallery & Upload */}
      <TechSpecModal
        car={selectedSpecCar ? cars.find((c) => c.id === selectedSpecCar.id) || selectedSpecCar : null}
        onClose={() => setSelectedSpecCar(null)}
        onOpenReservationModal={onOpenReservationModal}
        onEditCarModel={onEditCarModel}
      />

      {/* Dedicated Car Photo Upload & Gallery Modal */}
      <CarPhotoUploadModal
        car={selectedPhotoCar ? cars.find((c) => c.id === selectedPhotoCar.id) || selectedPhotoCar : null}
        isOpen={Boolean(selectedPhotoCar)}
        onClose={() => setSelectedPhotoCar(null)}
        onSaveCar={(updatedCar) => {
          if (onEditCarModel) {
            onEditCarModel(updatedCar);
          }
          setSelectedPhotoCar(updatedCar);
        }}
      />

      {/* Modal de Confirmation : Remise à zéro de tous les stocks de voitures */}
      {isResetStockModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-red-800/80 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-red-950/80 border border-red-600/50 flex items-center justify-center text-red-400 shrink-0">
                <RotateCcw className="w-6 h-6 animate-spin text-red-400" />
              </div>
              <div>
                <h3 className="text-lg font-black text-white">Mettre tout le stock à zéro</h3>
                <p className="text-xs text-red-300 font-medium">Réinitialisation des stocks par teinte</p>
              </div>
            </div>

            <div className="bg-red-950/40 border border-red-900/60 rounded-xl p-4 text-xs text-slate-300 leading-relaxed space-y-2">
              <p>
                Êtes-vous sûr de vouloir mettre à <strong className="text-white">zéro (0 unité)</strong> le stock disponible et les unités réservées pour <strong className="text-white">l'ensemble des {cars.length} modèles</strong> de voitures ?
              </p>
              <p className="text-red-400 font-semibold">
                ⚠️ Les modèles et leurs coloris seront conservés intacts au catalogue avec un stock de 0.
              </p>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setIsResetStockModalOpen(false)}
                className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs rounded-xl border border-slate-700 transition-all cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={async () => {
                  setIsResetStockModalOpen(false);
                  if (onResetAllStockToZero) {
                    await onResetAllStockToZero();
                  }
                }}
                className="px-5 py-2.5 bg-red-600 hover:bg-red-500 text-white font-black text-xs rounded-xl shadow-lg hover:shadow-red-900/50 border border-red-500 transition-all cursor-pointer flex items-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Confirmer mise à zéro (0 unité)</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
