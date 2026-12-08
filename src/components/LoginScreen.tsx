import React, { useState, useMemo } from 'react';
import { CommercialUser, UserRole, SiteSettings } from '../types';
import { INITIAL_COMMERCIALS, getDeletedCommercialIds } from '../data/cheryData';
import {
  Lock,
  User,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Briefcase,
  ArrowLeft,
  ChevronRight,
  ShieldCheck,
  Cpu,
  KeyRound,
  Building,
  UserCheck,
  TrendingUp,
} from 'lucide-react';
import cheryLogo from '../assets/images/chery_logo_emblem_1785417732982.jpg';
import cheryHeadquarters from '../assets/images/chery_headquarters_1785419893098.jpg';
import { BackgroundMediaRender } from './BackgroundMediaRender';

interface LoginScreenProps {
  users: CommercialUser[];
  onLogin: (user: CommercialUser) => void;
  onUpdateUser?: (user: CommercialUser) => void;
  siteSettings?: SiteSettings;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ users, onLogin, siteSettings }) => {
  const [selectedRoleChoice, setSelectedRoleChoice] = useState<UserRole | null>(null);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  
  // Nom, Prénom, Mot de passe
  const [nomInput, setNomInput] = useState<string>('');
  const [prenomInput, setPrenomInput] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Loaded users list with smart merge ensuring Direction Ventes and core users are always present
  const allUsers = useMemo(() => {
    const deletedIds = getDeletedCommercialIds();
    const map = new Map<string, CommercialUser>();
    // 1. Initialiser avec les collaborateurs non supprimés du système officiel STA (inclut Direction Ventes)
    INITIAL_COMMERCIALS.forEach((u) => {
      if (u && u.id && !deletedIds.has(u.id)) map.set(u.id, u);
    });
    // 2. Fusionner les utilisateurs reçus en props (Firestore / Base locale)
    if (Array.isArray(users) && users.length > 0) {
      users.forEach((u) => {
        if (u && u.id && !deletedIds.has(u.id)) {
          const existing = map.get(u.id);
          map.set(u.id, { ...existing, ...u });
        }
      });
    }
    // 3. Garantir que Ali Mokhtar et Bassem Jerbi possèdent impérativement le rôle direction_ventes et leur mot de passe
    return Array.from(map.values()).map((u) => {
      const nameNorm = (u.name || '').toLowerCase().trim();
      if (u.id === 'user-1793626212706' || nameNorm.includes('ali mokhtar') || (nameNorm.includes('ali') && nameNorm.includes('mokhtar'))) {
        return {
          ...u,
          role: 'direction_ventes' as UserRole,
          title: u.title || 'Responsable réseau',
          password: u.password || '123',
        };
      }
      if (u.id === 'user-1793711854935' || nameNorm.includes('bassem jerbi') || (nameNorm.includes('bassem') && nameNorm.includes('jerbi'))) {
        return {
          ...u,
          role: 'direction_ventes' as UserRole,
          title: u.title || 'Responsable Commercial',
          password: u.password || '123',
        };
      }
      return u;
    }).filter((u) => !deletedIds.has(u.id));
  }, [users]);

  // Selected user object if quick select is active
  const selectedUserObj = useMemo(() => {
    if (!selectedUserId) return null;
    return allUsers.find((u) => u.id === selectedUserId) || null;
  }, [selectedUserId, allUsers]);

  // Filter users based on selected role choice or show all
  const filteredUsers = useMemo(() => {
    return selectedRoleChoice
      ? allUsers.filter((u) => u.role === selectedRoleChoice)
      : allUsers;
  }, [allUsers, selectedRoleChoice]);

  // Helper to split a user's full name into Prénom and Nom
  const parseUserNames = (fullName: string) => {
    const parts = (fullName || '').trim().split(/\s+/);
    if (parts.length === 1) {
      return { prenom: parts[0], nom: parts[0] };
    }
    const prenom = parts[0];
    const nom = parts.slice(1).join(' ');
    return { prenom, nom };
  };

  const handleSelectRole = (role: UserRole) => {
    setSelectedRoleChoice(role);
    setSelectedUserId(null);
    setPrenomInput('');
    setNomInput('');
    setPassword('');
    setError(null);
  };

  const handleSelectUserQuick = (u: CommercialUser) => {
    setSelectedUserId(u.id);
    const { prenom, nom } = parseUserNames(u.name);
    setPrenomInput(prenom);
    setNomInput(nom);
    setPassword('');
    setError(null);
  };

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    let matchedUser: CommercialUser | undefined;

    // 1. Priorité absolue : utilisateur directement sélectionné par son identifiant unique
    if (selectedUserId) {
      matchedUser = allUsers.find((u) => u.id === selectedUserId);
    }

    // 2. Si non sélectionné par clic, recherche exacte par nom et prénom saisis
    if (!matchedUser) {
      const normPrenom = prenomInput.trim().toLowerCase();
      const normNom = nomInput.trim().toLowerCase();
      const fullTyped = `${normPrenom} ${normNom}`.trim();
      const fullTypedReverse = `${normNom} ${normPrenom}`.trim();

      if (!normNom && !normPrenom) {
        setError('Veuillez saisir votre Nom et votre Prénom ou choisir votre compte dans la liste.');
        return;
      }

      const pool = selectedRoleChoice ? filteredUsers : allUsers;
      matchedUser = pool.find((u) => {
        const uNameNorm = (u.name || '').trim().toLowerCase();
        if (uNameNorm === fullTyped || uNameNorm === fullTypedReverse) return true;
        
        const { prenom: uPrenom, nom: uNom } = parseUserNames(u.name);
        const uPrenomNorm = uPrenom.toLowerCase();
        const uNomNorm = uNom.toLowerCase();

        if (normNom && normPrenom) {
          return (
            (uNomNorm === normNom && uPrenomNorm === normPrenom) ||
            (uNomNorm === normPrenom && uPrenomNorm === normNom) ||
            uNameNorm === fullTyped ||
            uNameNorm === fullTypedReverse
          );
        } else if (normNom) {
          return uNomNorm === normNom || uNameNorm === normNom;
        } else {
          return uPrenomNorm === normPrenom || uNameNorm === normPrenom;
        }
      });

      if (!matchedUser) {
        matchedUser = allUsers.find((u) => {
          const uNameNorm = (u.name || '').trim().toLowerCase();
          return (
            uNameNorm === fullTyped ||
            uNameNorm === fullTypedReverse ||
            uNameNorm === normNom ||
            uNameNorm === normPrenom
          );
        });
      }
    }

    if (!matchedUser) {
      setError(`Aucun compte trouvé pour "${prenomInput} ${nomInput}". Veuillez cliquer directement sur votre profil dans la liste ci-dessous.`);
      return;
    }

    const expectedPass = matchedUser.password || (matchedUser.role === 'super_admin' ? '1234' : matchedUser.role === 'admin' ? 'admin' : '123');
    if (password.trim() === expectedPass) {
      setError(null);
      onLogin(matchedUser);
    } else {
      setError(`Mot de passe incorrect pour ${matchedUser.name}.`);
    }
  };

  const effectiveLogoUrl = siteSettings?.logoUrl || cheryLogo;
  const effectiveSiteName = siteSettings?.siteName || 'CHERY Tunisie';

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col justify-between p-4 sm:p-8 relative overflow-hidden font-sans selection:bg-red-500 selection:text-white">
      {/* Background Media */}
      <BackgroundMediaRender
        type={siteSettings?.homeBackgroundType || 'image'}
        imageUrl={siteSettings?.homeBackgroundImageUrl}
        videoUrl={siteSettings?.homeBackgroundVideoUrl || 'https://youtu.be/DdNliUon_Cs'}
        overlayOpacity={siteSettings?.homeBackgroundOverlayOpacity ?? 0.65}
        blur={siteSettings?.homeBackgroundBlur ?? false}
        defaultFallbackImage={cheryHeadquarters}
      />

      {/* Decorative Glow */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[700px] bg-red-600/15 rounded-full blur-3xl pointer-events-none z-0" />
      <div className="absolute bottom-10 right-10 w-[500px] h-[500px] bg-amber-500/10 rounded-full blur-3xl pointer-events-none z-0" />

      {/* Top Header */}
      <header className="relative z-10 w-full max-w-6xl mx-auto flex items-center justify-between py-2">
        <div className="flex items-center gap-3">
          <img
            src={effectiveLogoUrl}
            alt="Chery Tunisie Logo"
            className="w-12 h-12 object-cover rounded-xl border border-red-500/50 shadow-lg shadow-red-950/80"
          />
          <div>
            <span className="text-xl font-black text-white tracking-tight flex items-center gap-1.5">
              <span>{effectiveSiteName}</span>
            </span>
            <span className="text-[10px] text-slate-400 font-mono tracking-wider block">
              Société Tunisienne d'Automobiles (STA)
            </span>
          </div>
        </div>

        <div className="hidden sm:flex items-center gap-2 px-3 py-1 bg-slate-900/80 border border-slate-800 rounded-full text-xs text-slate-300 backdrop-blur-md">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className="font-semibold text-[11px]">Siège Social & Agences Tunisie</span>
        </div>
      </header>

      {/* Main Content Body */}
      <main className="relative z-10 w-full max-w-6xl mx-auto my-auto py-8">
        {selectedRoleChoice === null ? (
          /* STEP 1: PAGE D'ACCUEIL — CHOIX DU PROFIL */
          <div className="space-y-8 text-center max-w-5xl mx-auto">
            <div className="space-y-3">
              <span className="px-3 py-1 bg-red-600/20 text-red-400 border border-red-500/30 text-xs font-extrabold uppercase tracking-widest rounded-full inline-block">
                Portail d'Accès Officiel — Siège & Réseau STA
              </span>
              <h1 className="text-3xl sm:text-5xl font-black text-white tracking-tight leading-tight">
                Bienvenue sur la Plateforme <br className="hidden sm:inline" />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-red-500 via-amber-400 to-red-400">
                  CHERY Automobile Tunisie
                </span>
              </h1>
              <p className="text-sm sm:text-base text-slate-300 max-w-2xl mx-auto font-medium">
                Veuillez sélectionner votre profil pour vous identifier avec votre <strong>Nom</strong>, <strong>Prénom</strong> et <strong>Mot de passe</strong> :
              </p>
            </div>

            {/* 4 Main Choice Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 pt-4 text-left">
              {/* Option 1: Super Admin */}
              <button
                type="button"
                onClick={() => handleSelectRole('super_admin')}
                className="group relative bg-slate-900/95 hover:bg-slate-900 border border-slate-800 hover:border-purple-500/80 rounded-3xl p-5 transition-all duration-300 shadow-2xl hover:shadow-purple-500/20 hover:-translate-y-1 cursor-pointer backdrop-blur-md flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between">
                    <div className="p-2.5 bg-purple-500/15 border border-purple-500/40 text-purple-400 rounded-2xl group-hover:scale-110 transition-transform">
                      <Cpu className="w-6 h-6" />
                    </div>
                    <span className="text-[10px] font-mono font-bold text-purple-300 bg-purple-950/80 border border-purple-500/40 px-2.5 py-1 rounded-full uppercase tracking-wider">
                      SUPER ADMIN (DSI)
                    </span>
                  </div>

                  <div>
                    <h2 className="text-lg font-black text-white group-hover:text-purple-300 transition-colors">
                      Direction Informatique
                    </h2>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                      Accès DSI : <strong>Arbi Gharbi</strong> & <strong>Kamel Belhoula</strong>.
                    </p>
                  </div>

                  <ul className="space-y-1.5 text-xs text-slate-300 border-t border-slate-800/80 pt-3">
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-purple-400 shrink-0" />
                      <span>Contrôle & sécurité système global</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-purple-400 shrink-0" />
                      <span>Gestion des accès & base de données</span>
                    </li>
                  </ul>
                </div>

                <div className="pt-2 flex items-center justify-between text-purple-400 font-bold text-xs group-hover:translate-x-1 transition-transform">
                  <span>Connexion DSI</span>
                  <ChevronRight className="w-4 h-4" />
                </div>
              </button>

              {/* Option 2: Administrateur */}
              <button
                type="button"
                onClick={() => handleSelectRole('admin')}
                className="group relative bg-slate-900/95 hover:bg-slate-900 border border-slate-800 hover:border-amber-500/80 rounded-3xl p-5 transition-all duration-300 shadow-2xl hover:shadow-amber-500/20 hover:-translate-y-1 cursor-pointer backdrop-blur-md flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between">
                    <div className="p-2.5 bg-amber-500/15 border border-amber-500/40 text-amber-400 rounded-2xl group-hover:scale-110 transition-transform">
                      <ShieldCheck className="w-6 h-6" />
                    </div>
                    <span className="text-[10px] font-mono font-bold text-amber-400 bg-amber-950/80 border border-amber-500/40 px-2.5 py-1 rounded-full uppercase tracking-wider">
                      DIRECTION / ADMIN
                    </span>
                  </div>

                  <div>
                    <h2 className="text-lg font-black text-white group-hover:text-amber-300 transition-colors">
                      Espace Administrateur
                    </h2>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                      Direction Générale & Vente : <strong>Lamine Abbasi</strong> & <strong>Sami Chaker</strong>.
                    </p>
                  </div>

                  <ul className="space-y-1.5 text-xs text-slate-300 border-t border-slate-800/80 pt-3">
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0" />
                      <span>Gestion des stocks & attributions</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0" />
                      <span>Pilotage des prix & utilisateurs</span>
                    </li>
                  </ul>
                </div>

                <div className="pt-2 flex items-center justify-between text-amber-400 font-bold text-xs group-hover:translate-x-1 transition-transform">
                  <span>Connexion Administration</span>
                  <ChevronRight className="w-4 h-4" />
                </div>
              </button>

              {/* Option 3: Direction des Ventes */}
              <button
                type="button"
                onClick={() => handleSelectRole('direction_ventes')}
                className="group relative bg-slate-900/95 hover:bg-slate-900 border border-slate-800 hover:border-blue-500/80 rounded-3xl p-5 transition-all duration-300 shadow-2xl hover:shadow-blue-500/20 hover:-translate-y-1 cursor-pointer backdrop-blur-md flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between">
                    <div className="p-2.5 bg-blue-500/15 border border-blue-500/40 text-blue-400 rounded-2xl group-hover:scale-110 transition-transform">
                      <TrendingUp className="w-6 h-6" />
                    </div>
                    <span className="text-[10px] font-mono font-bold text-blue-300 bg-blue-950/80 border border-blue-500/40 px-2.5 py-1 rounded-full uppercase tracking-wider">
                      DIRECTION VENTES
                    </span>
                  </div>

                  <div>
                    <h2 className="text-lg font-black text-white group-hover:text-blue-300 transition-colors">
                      Direction Ventes
                    </h2>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                      Supervision : <strong>Ali Mokhtar</strong> & <strong>Bassem Jerbi</strong>.
                    </p>
                  </div>

                  <ul className="space-y-1.5 text-xs text-slate-300 border-t border-slate-800/80 pt-3">
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0" />
                      <span>Lecture seule bons de réservations</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0" />
                      <span>Suivi réseau & équipes agréées</span>
                    </li>
                  </ul>
                </div>

                <div className="pt-2 flex items-center justify-between text-blue-400 font-bold text-xs group-hover:translate-x-1 transition-transform">
                  <span>Connexion Direction Ventes</span>
                  <ChevronRight className="w-4 h-4" />
                </div>
              </button>

              {/* Option 4: Commercial */}
              <button
                type="button"
                onClick={() => handleSelectRole('commercial')}
                className="group relative bg-slate-900/95 hover:bg-slate-900 border border-slate-800 hover:border-red-500/80 rounded-3xl p-5 transition-all duration-300 shadow-2xl hover:shadow-red-500/20 hover:-translate-y-1 cursor-pointer backdrop-blur-md flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between">
                    <div className="p-2.5 bg-red-600/15 border border-red-500/40 text-red-500 rounded-2xl group-hover:scale-110 transition-transform">
                      <Briefcase className="w-6 h-6" />
                    </div>
                    <span className="text-[10px] font-mono font-bold text-red-400 bg-red-950/80 border border-red-500/40 px-2.5 py-1 rounded-full uppercase tracking-wider">
                      CONSEILLERS VENTE
                    </span>
                  </div>

                  <div>
                    <h2 className="text-lg font-black text-white group-hover:text-red-400 transition-colors">
                      Espace Commercial
                    </h2>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                      Conseillers commerciaux en agence & vendeurs showroom.
                    </p>
                  </div>

                  <ul className="space-y-1.5 text-xs text-slate-300 border-t border-slate-800/80 pt-3">
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-red-400 shrink-0" />
                      <span>Réservations de véhicules & dossiers</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-red-400 shrink-0" />
                      <span>Check-lists administratives & bons</span>
                    </li>
                  </ul>
                </div>

                <div className="pt-2 flex items-center justify-between text-red-400 font-bold text-xs group-hover:translate-x-1 transition-transform">
                  <span>Connexion Conseillers Vente</span>
                  <ChevronRight className="w-4 h-4" />
                </div>
              </button>
            </div>
          </div>
        ) : (
          /* STEP 2: FORMULAIRE DE CONNEXION : NOM + PRÉNOM + MOT DE PASSE */
          <div className="max-w-lg mx-auto space-y-4">
            {/* Back Button */}
            <button
              type="button"
              onClick={() => setSelectedRoleChoice(null)}
              className="inline-flex items-center gap-2 text-slate-300 hover:text-white bg-slate-900/80 hover:bg-slate-900 px-4 py-2 rounded-xl border border-slate-800 text-xs font-bold transition-all cursor-pointer shadow"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Retour au choix du profil</span>
            </button>

            {/* Login Card */}
            <div className="bg-slate-900/95 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl backdrop-blur-md space-y-6">
              <div className="border-b border-slate-800 pb-4 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-red-600/20 text-red-400 border border-red-500/30">
                    <Lock className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="font-extrabold text-white text-base">
                      Authentification Collaborateur
                    </h2>
                    <p className="text-[11px] text-slate-400">Connexion sécurisée par Nom, Prénom & Mot de passe</p>
                  </div>
                </div>
                <span
                  className={`text-[10px] font-mono font-bold px-2.5 py-1 rounded-full uppercase border ${
                    selectedRoleChoice === 'super_admin'
                      ? 'bg-purple-500/20 text-purple-300 border-purple-500/40'
                      : selectedRoleChoice === 'admin'
                      ? 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                      : selectedRoleChoice === 'direction_ventes'
                      ? 'bg-blue-500/20 text-blue-300 border-blue-500/40'
                      : 'bg-red-500/10 text-red-400 border-red-500/30'
                  }`}
                >
                  {selectedRoleChoice === 'super_admin'
                    ? 'SUPER ADMIN'
                    : selectedRoleChoice === 'admin'
                    ? 'ADMIN'
                    : selectedRoleChoice === 'direction_ventes'
                    ? 'DIRECTION VENTES'
                    : 'COMMERCIAL'}
                </span>
              </div>

              {error && (
                <div className="p-3 bg-red-950/70 border border-red-500/50 rounded-2xl text-red-200 text-xs flex items-center gap-2.5">
                  <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleLoginSubmit} autoComplete="off" className="space-y-4">
                {/* Selected User Indicator */}
                {selectedUserObj && (
                  <div className="p-3 bg-red-950/40 border border-red-500/50 rounded-xl flex items-center justify-between gap-3 shadow-inner">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-red-600 text-white font-extrabold text-xs flex items-center justify-center shrink-0 shadow-md">
                        {selectedUserObj.name.substring(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <p className="font-extrabold text-xs text-white">{selectedUserObj.name}</p>
                          <span className="px-1.5 py-0.2 bg-emerald-500/20 text-emerald-400 font-mono text-[9px] rounded font-bold border border-emerald-500/30">
                            Sélectionné
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-300">{selectedUserObj.agency || selectedUserObj.title}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedUserId(null);
                        setNomInput('');
                        setPrenomInput('');
                        setPassword('');
                      }}
                      className="text-[10px] text-slate-400 hover:text-white px-2 py-1 bg-slate-800/80 hover:bg-slate-700 rounded-lg cursor-pointer transition-all"
                    >
                      Désélectionner
                    </button>
                  </div>
                )}

                {/* 2-column Nom & Prénom */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-300 block">
                      Nom de famille :
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        required
                        placeholder="Ex: Gharbi, Abbasi..."
                        value={nomInput}
                        onChange={(e) => {
                          setNomInput(e.target.value);
                          setSelectedUserId(null);
                        }}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white font-medium focus:outline-none focus:ring-2 focus:ring-red-500 placeholder:text-slate-500"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-300 block">
                      Prénom :
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        required
                        placeholder="Ex: Arbi, Lamine..."
                        value={prenomInput}
                        onChange={(e) => {
                          setPrenomInput(e.target.value);
                          setSelectedUserId(null);
                        }}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white font-medium focus:outline-none focus:ring-2 focus:ring-red-500 placeholder:text-slate-500"
                      />
                    </div>
                  </div>
                </div>

                {/* Password Field */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300 block">Mot de Passe :</label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="off"
                      data-lpignore="true"
                      placeholder="Saisissez votre mot de passe..."
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-3.5 pr-10 py-2.5 text-xs text-amber-300 font-mono font-bold focus:outline-none focus:ring-2 focus:ring-red-500 placeholder:text-slate-600"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Submit Button */}
                <button
                  type="submit"
                  className="w-full py-3 px-4 bg-gradient-to-r from-red-600 to-rose-700 hover:from-red-500 hover:to-rose-600 text-white font-extrabold text-xs rounded-xl shadow-lg shadow-red-600/30 transition-all flex items-center justify-center gap-2 cursor-pointer mt-2"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Valider et Ouvrir la Session</span>
                </button>
              </form>

              {/* Quick Select Directory Chips for rapid access */}
              <div className="pt-3 border-t border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-bold text-slate-400">
                    Annuaire des collaborateurs ({selectedRoleChoice === 'direction_ventes' ? 'Direction des Ventes' : selectedRoleChoice}) :
                  </p>
                  <span className="text-[10px] text-slate-500">Sélection rapide</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  {filteredUsers.map((u) => {
                    const initials = (u.name || '')
                      .split(' ')
                      .filter(Boolean)
                      .map((p) => p[0])
                      .slice(0, 2)
                      .join('')
                      .toUpperCase();
                    // Exactly match by unique user ID to prevent any duplicate selection
                    const isSelected = selectedUserId === u.id;

                    return (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => handleSelectUserQuick(u)}
                        className={`p-2.5 rounded-xl border text-left transition-all flex items-center gap-2.5 cursor-pointer ${
                          isSelected
                            ? 'bg-red-950/50 border-red-500 ring-2 ring-red-500/40 text-white shadow-lg shadow-red-950/50'
                            : 'bg-slate-950 border-slate-800 text-slate-300 hover:text-white hover:border-slate-700'
                        }`}
                      >
                        <div className={`w-8 h-8 rounded-lg border text-xs font-extrabold flex items-center justify-center shrink-0 transition-all ${
                          isSelected
                            ? 'bg-red-600 border-red-400 text-white'
                            : 'bg-slate-800 border-slate-700 text-red-400'
                        }`}>
                          {initials}
                        </div>
                        <div className="truncate flex-1">
                          <p className="font-bold text-[11px] text-white truncate">{u.name}</p>
                          <p className="text-[9px] text-slate-400 truncate">{u.title || u.agency}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="relative z-10 text-center text-slate-400 text-[11px] py-2 space-y-0.5">
        <p>{siteSettings?.footerTitle || "STA — Société Tunisienne d'Automobiles"}</p>
        <p className="text-slate-400 font-medium">
          {siteSettings?.footerCopyright || (
            <>
              © 2026 STA — Société Tunisienne d'Automobiles. Conçu &amp; Développé par <span className="text-white font-bold">Jamai Mongi</span>. Tous droits réservés.
            </>
          )}
        </p>
      </footer>
    </div>
  );
};
