import { useState, useEffect, useRef } from 'react';
import { 
  Play, 
  Pause, 
  RotateCw, 
  Volume2, 
  VolumeX, 
  Trophy, 
  Gamepad2
} from 'lucide-react';
import './App.css';

// ----------------------------------------------------
// 1. Dynamic Asset Scanning & Fallbacks
// ----------------------------------------------------
const folders = ['IMAGEN-1', 'IMAGEN-2', 'IMAGEN-3', 'IMAGEN-4'];

// Glob import all images inside public/IMAGEN-* folders
const imageModules = import.meta.glob('../public/IMAGEN-*/*.{png,jpg,jpeg,svg,webp}', { eager: true });

// Process glob imports
const parsedImages: Record<string, { url: string; index: number }[]> = {};
folders.forEach(f => {
  parsedImages[f] = [];
});

Object.entries(imageModules).forEach(([key, value]) => {
  const resolvedUrl = (value as { default: string }).default;
  const normalizedKey = key.replace(/\\/g, '/');
  const urlParts = normalizedKey.split('/');
  const folder = urlParts[urlParts.length - 2];
  const name = urlParts[urlParts.length - 1];
  
  if (folders.includes(folder)) {
    const nameWithoutExt = name.split('.')[0];
    const indexPart = nameWithoutExt.split('-')[1];
    const index = parseInt(indexPart, 10) || 0;
    
    parsedImages[folder].push({
      url: resolvedUrl,
      index
    });
  }
});

// Sort each folder's images by their suffix index (e.g. 1-1.png -> index 1)
folders.forEach(f => {
  parsedImages[f].sort((a, b) => a.index - b.index);
});

// Build final asset list with fallback if glob found nothing
const imagesByFolder: Record<string, { url: string; index: number }[]> = {};
folders.forEach(f => {
  if (parsedImages[f] && parsedImages[f].length > 0) {
    imagesByFolder[f] = parsedImages[f];
  } else {
    // Dynamic fallback matching standard layout: 5 frames per folder
    const folderNum = f.replace('IMAGEN-', '');
    imagesByFolder[f] = [1, 2, 3, 4, 5].map(idx => ({
      url: `/${f}/${folderNum}-${idx}.png`,
      index: idx
    }));
  }
});

// ----------------------------------------------------
// 2. Synthesizer Sound Engine (Web Audio API)
// ----------------------------------------------------
const playSynthSound = (type: 'play' | 'pause' | 'reset' | 'win', isMuted: boolean) => {
  if (isMuted) return;
  try {
    const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();

    if (type === 'play') {
      // Crisp click sound
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(350, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(750, ctx.currentTime + 0.06);
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.06);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.06);
    } else if (type === 'pause') {
      // Solid stop sound
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(250, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(120, ctx.currentTime + 0.06);
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.06);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.06);
    } else if (type === 'reset') {
      // Bubble chime
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(180, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(540, ctx.currentTime + 0.22);
      gain.gain.setValueAtTime(0.01, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.15, ctx.currentTime + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.22);
    } else if (type === 'win') {
      // Retro triumphant arpeggio
      const notes = [523.25, 659.25, 783.99, 1046.50, 1318.51, 1567.98, 2093.00]; // C5, E5, G5, C6, E6, G6, C7
      const duration = 0.15;
      
      notes.forEach((freq, index) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, ctx.currentTime + index * 0.07);
        gain.gain.setValueAtTime(0, ctx.currentTime + index * 0.07);
        gain.gain.linearRampToValueAtTime(0.2, ctx.currentTime + index * 0.07 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + index * 0.07 + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + index * 0.07);
        osc.stop(ctx.currentTime + index * 0.07 + duration);
      });

      // Sweet final sweep
      setTimeout(() => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(2093.00, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(4186.01, ctx.currentTime + 0.8);
        gain.gain.setValueAtTime(0, ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.25, ctx.currentTime + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.8);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.8);
      }, notes.length * 70);
    }
  } catch (e) {
    console.error('Audio synthesizer error:', e);
  }
};

// ----------------------------------------------------
// 3. Canvas Confetti Component
// ----------------------------------------------------
interface ConfettiEffectProps {
  active: boolean;
}

const ConfettiEffect: React.FC<ConfettiEffectProps> = ({ active }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (!active) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationId: number;
    let spawnAllowed = true;

    // Stop spawning new particles after 4.5 seconds to clean up automatically
    const stopSpawningTimeout = setTimeout(() => {
      spawnAllowed = false;
    }, 4500);

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    interface Particle {
      x: number;
      y: number;
      size: number;
      color: string;
      speedX: number;
      speedY: number;
      rotation: number;
      rotationSpeed: number;
      opacity: number;
    }

    const particles: Particle[] = [];
    const colors = ['#00f5d4', '#ff007f', '#aa3bff', '#f59e0b', '#3b82f6', '#10b981'];

    // Burst
    for (let i = 0; i < 180; i++) {
      particles.push({
        x: canvas.width / 2 + (Math.random() - 0.5) * 40,
        y: canvas.height / 2 + (Math.random() - 0.5) * 40,
        size: Math.random() * 8 + 6,
        color: colors[Math.floor(Math.random() * colors.length)],
        speedX: (Math.random() - 0.5) * 16,
        speedY: (Math.random() - 0.75) * 18 - 4,
        rotation: Math.random() * 360,
        rotationSpeed: (Math.random() - 0.5) * 8,
        opacity: 1
      });
    }

    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      
      // If spawning has stopped and all particles have left the screen, stop loop
      if (!spawnAllowed && particles.length === 0) {
        return;
      }

      // Spawn side streams intermittently only if spawning is allowed
      if (spawnAllowed && Math.random() > 0.4) {
        // Left
        particles.push({
          x: 0,
          y: canvas.height * 0.8,
          size: Math.random() * 7 + 6,
          color: colors[Math.floor(Math.random() * colors.length)],
          speedX: Math.random() * 12 + 6,
          speedY: -Math.random() * 16 - 6,
          rotation: Math.random() * 360,
          rotationSpeed: (Math.random() - 0.5) * 8,
          opacity: 1
        });
        // Right
        particles.push({
          x: canvas.width,
          y: canvas.height * 0.8,
          size: Math.random() * 7 + 6,
          color: colors[Math.floor(Math.random() * colors.length)],
          speedX: -Math.random() * 12 - 6,
          speedY: -Math.random() * 16 - 6,
          rotation: Math.random() * 360,
          rotationSpeed: (Math.random() - 0.5) * 8,
          opacity: 1
        });
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.speedX;
        p.y += p.speedY;
        p.speedY += 0.22; // gravity
        p.speedX *= 0.985; // drag
        p.rotation += p.rotationSpeed;

        if (p.y > canvas.height + 20) {
          particles.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate((p.rotation * Math.PI) / 180);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = p.opacity;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
        ctx.restore();
      }

      animationId = requestAnimationFrame(render);
    };

    render();

    return () => {
      window.removeEventListener('resize', resize);
      cancelAnimationFrame(animationId);
      clearTimeout(stopSpawningTimeout);
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, [active]);

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        zIndex: 9999
      }}
    />
  );
};

// ----------------------------------------------------
// 4. Main App Component
// ----------------------------------------------------
interface QuadrantState {
  folder: string;
  currentIndex: number;
  isPlaying: boolean;
}

function App() {
  const [fps, setFps] = useState<number>(1);
  const speedMs = Math.round(1000 / fps);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [isWon, setIsWon] = useState<boolean>(false);
  
  // Quadrant state: 4 items corresponding to 4 folders
  const [quadrants, setQuadrants] = useState<QuadrantState[]>(() => 
    folders.map(f => ({
      folder: f,
      currentIndex: Math.floor(Math.random() * (imagesByFolder[f]?.length || 5)),
      isPlaying: true
    }))
  );

  // Preload all assets for frictionless animation transitions
  useEffect(() => {
    folders.forEach(f => {
      const list = imagesByFolder[f];
      if (list) {
        list.forEach(img => {
          const preloadedImg = new Image();
          preloadedImg.src = img.url;
        });
      }
    });
  }, []);

  // Individual independent loops for playing quadrants
  const playStates = quadrants.map(q => q.isPlaying).join(',');

  useEffect(() => {
    if (isWon) return;

    const intervals = quadrants.map((q, idx) => {
      if (!q.isPlaying) return null;

      return setInterval(() => {
        setQuadrants(prev => prev.map((currQ, currIdx) => {
          if (currIdx === idx && currQ.isPlaying) {
            const listLength = imagesByFolder[currQ.folder]?.length || 5;
            return {
              ...currQ,
              currentIndex: (currQ.currentIndex + 1) % listLength
            };
          }
          return currQ;
        }));
      }, speedMs);
    });

    return () => {
      intervals.forEach(interval => {
        if (interval) clearInterval(interval);
      });
    };
  }, [playStates, speedMs, isWon]);

  // Compute Game States
  const allStopped = quadrants.every(q => !q.isPlaying);
  
  // Grab the image index values for stopped quadrants
  const currentImages = quadrants.map(q => imagesByFolder[q.folder]?.[q.currentIndex]);
  
  // They match if all 4 folders resolve to the same internal frame index (e.g. 1-3, 2-3, 3-3, 4-3 have index 3)
  const isMatch = currentImages.every((img, _, arr) => img && img.index === arr[0]?.index);
  
  // Win condition: stopped AND matching index
  const gameIsWonNow = allStopped && isMatch;

  // React to win event
  useEffect(() => {
    if (gameIsWonNow && !isWon) {
      setIsWon(true);
      playSynthSound('win', isMuted);
    }
  }, [gameIsWonNow, isWon, isMuted]);

  // Toggle playback state of a single quadrant
  const togglePlay = (index: number, play: boolean) => {
    if (isWon) return;
    playSynthSound(play ? 'play' : 'pause', isMuted);
    setQuadrants(prev => prev.map((q, idx) => {
      if (idx === index) {
        return { ...q, isPlaying: play };
      }
      return q;
    }));
  };

  // Toggle playback state on card body click (ease of use)
  const handleCardClick = (index: number) => {
    if (isWon) return;
    const isPlaying = quadrants[index].isPlaying;
    togglePlay(index, !isPlaying);
  };

  // Global Reset
  const handleReset = () => {
    setIsWon(false);
    playSynthSound('reset', isMuted);
    setQuadrants(folders.map(f => ({
      folder: f,
      currentIndex: Math.floor(Math.random() * (imagesByFolder[f]?.length || 5)),
      isPlaying: true
    })));
  };

  // Human friendly status messages
  let statusMessage = "Pausa cada cuadrante para sincronizar las piezas de Boomer.";
  let statusBadgeType = 'normal';

  if (allStopped && !isMatch) {
    statusMessage = "Casi... Las piezas no coinciden. ¡Presiona Play o Reset e inténtalo de nuevo!";
    statusBadgeType = 'error';
  } else if (isWon) {
    statusMessage = "¡Felicidades! Completaste la figura de Boomer correctamente.";
    statusBadgeType = 'success';
  }

  return (
    <>
      {/* 1. TOP HEADER NAVIGATION */}
      <header className="header-bar">
        <div className="title-container">
          <Gamepad2 className="logo-icon" size={24} />
          <h1 className="game-title">BOOMER PUZZLE</h1>
        </div>

        <div className="controls-global">
          {/* Speed Configuration */}
          <div className="speed-control" title="Configurar velocidad de rotación">
            <span className="speed-label">Velocidad:</span>
            <div className="speed-slider-container">
              <input 
                type="range" 
                min="1" 
                max="25" 
                step="1" 
                value={fps} 
                onChange={(e) => setFps(Number(e.target.value))}
                className="speed-slider"
              />
              <span className="speed-value">{fps} img/s</span>
            </div>
          </div>

          {/* Sound Control */}
          <button 
            onClick={() => setIsMuted(!isMuted)} 
            className={`icon-btn ${!isMuted ? 'active' : ''}`}
            title={isMuted ? "Activar Sonido" : "Silenciar"}
          >
            {isMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>

          {/* Reset Control */}
          <button onClick={handleReset} className="reset-btn">
            <RotateCw size={16} className="reset-icon-spin" />
            <span>Reset</span>
          </button>
        </div>
      </header>

      {/* 2. GAME GRID AREA (2x2) */}
      <main className="game-grid">
        {quadrants.map((q, idx) => {
          const currentImg = imagesByFolder[q.folder]?.[q.currentIndex];
          const isQuadrantWon = isWon;
          
          return (
            <div 
              key={q.folder} 
              className={`quadrant-card ${q.isPlaying ? 'playing' : 'paused'} ${isQuadrantWon ? 'matched-win' : ''}`}
            >
              {/* State Status Badge */}
              <div className={`quadrant-badge ${q.isPlaying ? 'active' : 'stopped'}`}>
                <span className="dot"></span>
                <span>{q.isPlaying ? 'REPRODUCIENDO' : 'PAUSADO'}</span>
              </div>

              {/* Quadrant Name identifier */}
              <div className="quadrant-label">
                PIEZA {idx + 1}
              </div>

              {/* Main Image Viewport */}
              <div 
                className="image-container"
                onClick={() => handleCardClick(idx)}
                style={{ cursor: isWon ? 'default' : 'pointer' }}
                title={isWon ? "" : q.isPlaying ? "Haz clic para pausar" : "Haz clic para reproducir"}
              >
                {currentImg && (
                  <img 
                    src={currentImg.url} 
                    alt={`Pieza ${idx + 1} frame ${currentImg.index}`}
                    className="quadrant-image"
                    draggable={false}
                  />
                )}
              </div>

              {/* Interactive Big Buttons */}
              <div className="quadrant-controls-panel" onClick={(e) => e.stopPropagation()}>
                <button 
                  onClick={() => togglePlay(idx, true)}
                  className={`control-btn play ${q.isPlaying ? 'active' : ''}`}
                  disabled={isWon}
                >
                  <Play size={14} fill={q.isPlaying ? "currentColor" : "none"} />
                  <span>Play</span>
                </button>
                <button 
                  onClick={() => togglePlay(idx, false)}
                  className={`control-btn pause ${!q.isPlaying ? 'active' : ''}`}
                  disabled={isWon}
                >
                  <Pause size={14} fill={!q.isPlaying ? "currentColor" : "none"} />
                  <span>Pause</span>
                </button>
              </div>
            </div>
          );
        })}
      </main>

      {/* 3. STATUS BAR OVERLAY */}
      <div className="game-info-overlay" style={{ opacity: isWon ? 0 : 1 }}>
        <div className="info-pulse-dot" style={{ backgroundColor: statusBadgeType === 'error' ? '#ef4444' : undefined }}></div>
        <span>{statusMessage}</span>
      </div>

      {/* 4. SUCCESS CELEBRATION MODAL */}
      {isWon && (
        <div className="success-overlay">
          <div className="success-card">
            <div className="success-icon-container">
              <Trophy className="success-icon" />
            </div>
            
            <h2 className="success-title">🎉 ¡COMPLETADO!</h2>
            
            <p className="success-message">
              ¡Figura completada correctamente!<br/>
              Lograste alinear las cuatro piezas del rompecabezas de Boomer en el índice <strong>{currentImages[0]?.index}</strong>.
            </p>

            <button onClick={handleReset} className="success-action-btn">
              <RotateCw size={18} />
              <span>Jugar de Nuevo</span>
            </button>
          </div>
        </div>
      )}

      {/* Confetti canvas elements */}
      <ConfettiEffect active={isWon} />
    </>
  );
}

export default App;
