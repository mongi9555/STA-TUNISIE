import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  ZoomIn,
  ZoomOut,
  RotateCw,
  RotateCcw,
  Maximize2,
  Minimize2,
  Download,
  Printer,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  X,
  FlipHorizontal,
  FlipVertical,
  Image as ImageIcon,
  Loader2,
  AlertCircle,
  Expand,
  Sliders,
} from 'lucide-react';

export interface ImageViewerProps {
  /** Image source URL or Base64 data URL */
  src: string;
  /** Optional title or filename for the image */
  title?: string;
  /** Optional list of multiple images for gallery mode */
  images?: string[];
  /** Current index in the images array */
  currentIndex?: number;
  /** Callback when user changes the active image in gallery mode */
  onIndexChange?: (newIndex: number) => void;
  /** Callback to close the viewer */
  onClose?: () => void;
  /** Custom container class */
  className?: string;
  /** Download file name override */
  downloadFileName?: string;
  /** Whether the viewer is embedded or in a modal */
  isEmbedded?: boolean;
}

export const ImageViewer: React.FC<ImageViewerProps> = ({
  src,
  title = 'Image',
  images,
  currentIndex = 0,
  onIndexChange,
  onClose,
  className = '',
  downloadFileName,
  isEmbedded = false,
}) => {
  const effectiveImages = images && images.length > 0 ? images : [src];
  const activeIndex = Math.min(Math.max(0, currentIndex), effectiveImages.length - 1);
  const currentSrc = effectiveImages[activeIndex] || src;

  // Zoom and transform states
  const [zoom, setZoom] = useState<number>(100);
  const [rotation, setRotation] = useState<number>(0);
  const [flipH, setFlipH] = useState<boolean>(false);
  const [flipV, setFlipV] = useState<boolean>(false);
  const [fitMode, setFitMode] = useState<'fit' | 'fill' | 'original'>('fit');

  // Pan / Drag states
  const [position, setPosition] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [dragStart, setDragStart] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  // Loading & error
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [naturalDimensions, setNaturalDimensions] = useState<{ width: number; height: number } | null>(null);

  // Fullscreen state
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);

  // Reset transforms when image changes
  useEffect(() => {
    setZoom(100);
    setRotation(0);
    setFlipH(false);
    setFlipV(false);
    setPosition({ x: 0, y: 0 });
    setFitMode('fit');
    setLoading(true);
    setError(null);
  }, [currentSrc]);

  // Handle image load
  const handleImageLoaded = (e: React.SyntheticEvent<HTMLImageElement>) => {
    setLoading(false);
    setError(null);
    const target = e.currentTarget;
    setNaturalDimensions({
      width: target.naturalWidth,
      height: target.naturalHeight,
    });
  };

  const handleImageError = () => {
    setLoading(false);
    setError("Impossible de charger cette image ou format non supporté.");
  };

  // Zoom controls
  const handleZoomIn = useCallback(() => {
    setZoom((prev) => Math.min(prev + 25, 500));
  }, []);

  const handleZoomOut = useCallback(() => {
    setZoom((prev) => Math.max(prev - 25, 25));
  }, []);

  const handleReset = useCallback(() => {
    setZoom(100);
    setRotation(0);
    setFlipH(false);
    setFlipV(false);
    setPosition({ x: 0, y: 0 });
    setFitMode('fit');
  }, []);

  const handleRotateCw = useCallback(() => {
    setRotation((prev) => (prev + 90) % 360);
  }, []);

  const handleRotateCcw = useCallback(() => {
    setRotation((prev) => (prev - 90 + 360) % 360);
  }, []);

  const handleFlipHorizontal = useCallback(() => {
    setFlipH((prev) => !prev);
  }, []);

  const handleFlipVertical = useCallback(() => {
    setFlipV((prev) => !prev);
  }, []);

  // Navigation in gallery
  const handlePrev = useCallback(() => {
    if (effectiveImages.length <= 1) return;
    const newIndex = (activeIndex - 1 + effectiveImages.length) % effectiveImages.length;
    onIndexChange?.(newIndex);
  }, [activeIndex, effectiveImages.length, onIndexChange]);

  const handleNext = useCallback(() => {
    if (effectiveImages.length <= 1) return;
    const newIndex = (activeIndex + 1) % effectiveImages.length;
    onIndexChange?.(newIndex);
  }, [activeIndex, effectiveImages.length, onIndexChange]);

  // Fullscreen toggle
  const toggleFullscreen = useCallback(() => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {});
    }
  }, []);

  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  // Keyboard navigation & shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNext();
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        handleZoomIn();
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        handleZoomOut();
      } else if (e.key === '0') {
        e.preventDefault();
        handleReset();
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        handleRotateCw();
      } else if (e.key === 'Escape') {
        if (isFullscreen) {
          document.exitFullscreen().catch(() => {});
        } else if (onClose) {
          onClose();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handlePrev, handleNext, handleZoomIn, handleZoomOut, handleReset, handleRotateCw, isFullscreen, onClose]);

  // Mouse Wheel Zoom
  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    if (e.deltaY < 0) {
      setZoom((prev) => Math.min(prev + 15, 500));
    } else {
      setZoom((prev) => Math.max(prev - 15, 25));
    }
  };

  // Mouse Drag / Pan handlers
  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return; // Only left click
    setIsDragging(true);
    setDragStart({ x: e.clientX - position.x, y: e.clientY - position.y });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    setPosition({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y,
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  // Touch handlers for mobile pan
  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      setIsDragging(true);
      setDragStart({
        x: e.touches[0].clientX - position.x,
        y: e.touches[0].clientY - position.y,
      });
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isDragging || e.touches.length !== 1) return;
    setPosition({
      x: e.touches[0].clientX - dragStart.x,
      y: e.touches[0].clientY - dragStart.y,
    });
  };

  const handleTouchEnd = () => {
    setIsDragging(false);
  };

  // Download Image
  const handleDownload = () => {
    const a = document.createElement('a');
    a.href = currentSrc;
    a.download = downloadFileName || `${title.replace(/[^a-zA-Z0-9_-]/g, '_')}_${activeIndex + 1}.jpg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  // Print Image
  const handlePrint = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>${title}</title>
          <style>
            body { margin: 0; display: flex; align-items: center; justify-content: center; height: 100vh; background: #fff; }
            img { max-width: 100%; max-height: 100%; object-fit: contain; }
          </style>
        </head>
        <body>
          <img src="${currentSrc}" onload="window.print(); window.close();" />
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  // Compute CSS transform matrix
  const transformStyle: React.CSSProperties = {
    transform: `translate(${position.x}px, ${position.y}px) scale(${zoom / 100}) rotate(${rotation}deg) scaleX(${flipH ? -1 : 1}) scaleY(${flipV ? -1 : 1})`,
    transition: isDragging ? 'none' : 'transform 0.15s ease-out',
    cursor: zoom > 100 || isDragging ? (isDragging ? 'grabbing' : 'grab') : 'default',
  };

  return (
    <div
      ref={containerRef}
      className={`relative flex flex-col w-full h-full select-none overflow-hidden bg-slate-950 text-slate-100 ${
        isFullscreen ? 'fixed inset-0 z-[100] bg-slate-950' : ''
      } ${className}`}
    >
      {/* Top Toolbar */}
      <div className="z-20 flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-slate-900/95 backdrop-blur-md border-b border-slate-800 text-xs">
        {/* Title and metadata */}
        <div className="flex items-center gap-2 min-w-0">
          <div className="p-1.5 bg-red-600/20 text-red-400 rounded-lg shrink-0">
            <ImageIcon className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h4 className="font-bold text-white text-xs truncate max-w-[220px] sm:max-w-[340px]" title={title}>
              {title}
            </h4>
            <div className="flex items-center gap-2 text-[10px] text-slate-400 font-mono">
              {effectiveImages.length > 1 && (
                <span className="text-amber-400 font-bold">
                  {activeIndex + 1} / {effectiveImages.length}
                </span>
              )}
              {naturalDimensions && (
                <span>
                  {naturalDimensions.width} × {naturalDimensions.height} px
                </span>
              )}
              <span>Zoom {zoom}%</span>
            </div>
          </div>
        </div>

        {/* Toolbar Action Buttons */}
        <div className="flex items-center gap-1 shrink-0">
          {/* Zoom In / Out */}
          <div className="flex items-center bg-slate-950/80 border border-slate-800 rounded-lg p-0.5">
            <button
              type="button"
              onClick={handleZoomOut}
              disabled={zoom <= 25}
              className="p-1.5 text-slate-300 hover:text-white hover:bg-slate-800 disabled:opacity-30 rounded transition-colors cursor-pointer"
              title="Zoom arrière (-)"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="px-2 py-1 text-[11px] font-mono font-bold text-slate-300 hover:text-white hover:bg-slate-800 rounded transition-colors cursor-pointer"
              title="Réinitialiser le zoom (0)"
            >
              {zoom}%
            </button>
            <button
              type="button"
              onClick={handleZoomIn}
              disabled={zoom >= 500}
              className="p-1.5 text-slate-300 hover:text-white hover:bg-slate-800 disabled:opacity-30 rounded transition-colors cursor-pointer"
              title="Zoom avant (+)"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Rotation & Flip */}
          <div className="flex items-center bg-slate-950/80 border border-slate-800 rounded-lg p-0.5">
            <button
              type="button"
              onClick={handleRotateCcw}
              className="p-1.5 text-slate-300 hover:text-white hover:bg-slate-800 rounded transition-colors cursor-pointer"
              title="Pivoter 90° gauche"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleRotateCw}
              className="p-1.5 text-slate-300 hover:text-white hover:bg-slate-800 rounded transition-colors cursor-pointer"
              title="Pivoter 90° droite (R)"
            >
              <RotateCw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleFlipHorizontal}
              className={`p-1.5 rounded transition-colors cursor-pointer ${
                flipH ? 'bg-amber-600/30 text-amber-300' : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
              title="Miroir horizontal"
            >
              <FlipHorizontal className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleFlipVertical}
              className={`p-1.5 rounded transition-colors cursor-pointer ${
                flipV ? 'bg-amber-600/30 text-amber-300' : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
              title="Miroir vertical"
            >
              <FlipVertical className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Extra Actions: Print, Download, Fullscreen */}
          <div className="flex items-center bg-slate-950/80 border border-slate-800 rounded-lg p-0.5">
            <button
              type="button"
              onClick={handlePrint}
              className="p-1.5 text-slate-300 hover:text-white hover:bg-slate-800 rounded transition-colors cursor-pointer"
              title="Imprimer l'image"
            >
              <Printer className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="p-1.5 text-slate-300 hover:text-white hover:bg-slate-800 rounded transition-colors cursor-pointer"
              title="Télécharger l'image"
            >
              <Download className="w-3.5 h-3.5 text-emerald-400" />
            </button>
            <button
              type="button"
              onClick={toggleFullscreen}
              className="p-1.5 text-slate-300 hover:text-white hover:bg-slate-800 rounded transition-colors cursor-pointer"
              title={isFullscreen ? 'Quitter plein écran' : 'Plein écran'}
            >
              {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </button>
          </div>

          {/* Close button if provided */}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 bg-red-600/20 hover:bg-red-600 text-red-300 hover:text-white rounded-lg transition-colors cursor-pointer ml-1"
              title="Fermer la vue (Échap)"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Main Canvas / Image Display Area */}
      <div
        className="relative flex-1 flex items-center justify-center overflow-hidden bg-radial from-slate-900 to-slate-950 cursor-grab active:cursor-grabbing p-4"
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        {/* Loading Spinner */}
        {loading && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-950/70 z-10">
            <Loader2 className="w-8 h-8 text-red-500 animate-spin" />
            <p className="text-xs text-slate-300 font-medium">Chargement de l'image haute définition...</p>
          </div>
        )}

        {/* Error Fallback */}
        {error && (
          <div className="z-10 max-w-sm p-6 bg-slate-900 border border-red-500/30 rounded-2xl text-center space-y-3 shadow-2xl">
            <AlertCircle className="w-10 h-10 text-red-400 mx-auto" />
            <p className="text-sm font-bold text-white">Erreur d'affichage</p>
            <p className="text-xs text-slate-400">{error}</p>
            <a
              href={currentSrc}
              download={downloadFileName || 'image.jpg'}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-600 hover:bg-red-500 text-white rounded-xl text-xs font-bold transition-all shadow"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Télécharger le fichier</span>
            </a>
          </div>
        )}

        {/* The Transformed Image */}
        <img
          ref={imageRef}
          src={currentSrc}
          alt={title}
          style={transformStyle}
          onLoad={handleImageLoaded}
          onError={handleImageError}
          className={`max-w-full max-h-full object-contain pointer-events-none drop-shadow-2xl select-none ${
            loading ? 'opacity-0' : 'opacity-100 transition-opacity duration-200'
          }`}
          draggable={false}
        />

        {/* Previous / Next Floating Buttons (Gallery Mode) */}
        {effectiveImages.length > 1 && (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handlePrev();
              }}
              className="absolute left-4 top-1/2 -translate-y-1/2 p-3 bg-slate-900/80 hover:bg-slate-900 text-white border border-slate-700/60 rounded-full shadow-2xl backdrop-blur-md transition-all cursor-pointer hover:scale-110 z-10"
              title="Image précédente (Flèche gauche)"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleNext();
              }}
              className="absolute right-4 top-1/2 -translate-y-1/2 p-3 bg-slate-900/80 hover:bg-slate-900 text-white border border-slate-700/60 rounded-full shadow-2xl backdrop-blur-md transition-all cursor-pointer hover:scale-110 z-10"
              title="Image suivante (Flèche droite)"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          </>
        )}
      </div>

      {/* Bottom Thumbnail Strip for Multi-Image Gallery */}
      {effectiveImages.length > 1 && (
        <div className="z-20 bg-slate-900/95 backdrop-blur-md border-t border-slate-800 p-2 flex items-center justify-center gap-2 overflow-x-auto max-h-24">
          {effectiveImages.map((imgUrl, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => onIndexChange?.(idx)}
              className={`relative rounded-lg overflow-hidden border-2 transition-all shrink-0 cursor-pointer ${
                idx === activeIndex
                  ? 'border-red-500 scale-105 shadow-md shadow-red-950/60'
                  : 'border-slate-800 hover:border-slate-600 opacity-60 hover:opacity-100'
              }`}
            >
              <img
                src={imgUrl}
                alt={`Miniature ${idx + 1}`}
                className="w-14 h-10 object-cover"
                loading="lazy"
              />
              <span className="absolute bottom-0 right-0 bg-slate-950/80 text-[9px] font-mono font-bold text-white px-1 rounded-tl">
                {idx + 1}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
