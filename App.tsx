import React, { useState, useEffect, useCallback, useRef } from 'react';
import { ELEMENTS, getRandomElement, ORBITALS } from './constants';
import { ElementData, Electron, GameState, Feedback, Spin } from './types';
import Scene3D, { Scene3DHandle } from './components/Scene3D';
import Schematic from './components/Schematic';
import { canAddOrbitalShell, canAddElectron } from './services/chemEngine';
import { getFunFact, getHint } from './services/geminiService';
import { Atom, Zap, RefreshCw, Info, HelpCircle, Triangle, MousePointer2, AlertCircle, Hand } from 'lucide-react';

const App: React.FC = () => {
  // State
  const [target, setTarget] = useState<ElementData>(ELEMENTS[4]);
  const [placedOrbitals, setPlacedOrbitals] = useState<string[]>([]);
  const [electrons, setElectrons] = useState<Electron[]>([]);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [isComplete, setIsComplete] = useState(false);
  const [funFact, setFunFact] = useState<string | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [loadingAI, setLoadingAI] = useState(false);
  const [errorTargetId, setErrorTargetId] = useState<string | null>(null);

  // Drag State
  const [isDragging, setIsDragging] = useState(false);
  const sceneRef = useRef<Scene3DHandle>(null);
  const canvasContainerRef = useRef<HTMLDivElement>(null);

  // Drag Ghost Refs
  const orbitalDragRef = useRef<HTMLDivElement>(null);
  const electronUpDragRef = useRef<HTMLDivElement>(null);
  const electronDownDragRef = useRef<HTMLDivElement>(null);

  // Yeni Oyun Başlatma
  const startNewGame = useCallback(() => {
    const newTarget = getRandomElement();
    setTarget(newTarget);
    setPlacedOrbitals([]);
    setElectrons([]);
    setFeedback(null);
    setIsComplete(false);
    setFunFact(null);
    setHint(null);
    setErrorTargetId(null);
  }, []);

  useEffect(() => {
    startNewGame();
  }, [startNewGame]);

  useEffect(() => {
    if (electrons.length === target.atomicNumber && !isComplete) {
      setIsComplete(true);
      setFeedback({ type: 'success', message: `Harika! ${target.name} atomunu başarıyla oluşturdun.` });
      
      setLoadingAI(true);
      getFunFact(target.name, target.atomicNumber).then(fact => {
        setFunFact(fact);
        setLoadingAI(false);
      });
    }
  }, [electrons, target, isComplete]);

  const triggerError = (message: string, targetId?: string) => {
      setFeedback({ type: 'error', message });
      if (targetId) {
          setErrorTargetId(targetId);
          setTimeout(() => setErrorTargetId(null), 1000);
      }
  };

  // --- DRAG & DROP MANTIĞI ---

  const handleDragStart = (e: React.DragEvent, type: 'orbital' | 'electron-up' | 'electron-down') => {
      e.dataTransfer.setData('type', type);
      e.dataTransfer.effectAllowed = 'copy';
      setIsDragging(true);
      setFeedback(null);

      // Custom Ghost Image Logic
      let dragImage = null;
      if (type === 'orbital' && orbitalDragRef.current) {
          dragImage = orbitalDragRef.current;
      } else if (type === 'electron-up' && electronUpDragRef.current) {
          dragImage = electronUpDragRef.current;
      } else if (type === 'electron-down' && electronDownDragRef.current) {
          dragImage = electronDownDragRef.current;
      }

      if (dragImage) {
          // Resmi ortala (yaklaşık olarak boyutun yarısı)
          e.dataTransfer.setDragImage(dragImage, 30, 30);
      }
  };

  const handleDragEnd = () => {
      setIsDragging(false);
  };

  const handleDragOver = (e: React.DragEvent) => {
      e.preventDefault(); // Drop'a izin ver
      e.dataTransfer.dropEffect = 'copy';
  };

  const handleDrop = (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);

      if (!sceneRef.current || !canvasContainerRef.current) return;

      const type = e.dataTransfer.getData('type') as 'orbital' | 'electron-up' | 'electron-down';
      if (!type) return;

      // Mouse pozisyonunu Canvas'a göre hesapla
      const rect = canvasContainerRef.current.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      // Three.js Raycaster ile kontrol et: Çekirdeğe/Atoma mı bırakıldı?
      const hit = sceneRef.current.checkHit(x, y);

      if (hit) {
          if (type === 'orbital') {
              // Sıradaki uygun orbitali bul (Aufbau sırasına göre)
              const nextOrbital = ORBITALS.find(o => !placedOrbitals.includes(o.id));
              
              if (nextOrbital) {
                  // Validasyon yine de çalışır (extra güvenlik)
                  const validation = canAddOrbitalShell(placedOrbitals, nextOrbital.id);
                  if (validation.valid) {
                      // HUND HAZIRLIĞI: Eğer p orbitali ekleniyorsa, tüm grubu (x, y, z) ekle
                      const groupOrbitals = ORBITALS.filter(o => o.groupName === nextOrbital.groupName);
                      const idsToAdd = groupOrbitals.map(o => o.id);

                      setPlacedOrbitals(prev => {
                        return Array.from(new Set([...prev, ...idsToAdd]));
                      });
                      setFeedback(null); 
                  } else {
                      triggerError(validation.error || "Hata", nextOrbital.id);
                  }
              } else {
                  triggerError("Tüm orbitaller dolu!");
              }

          } else if (type === 'electron-up' || type === 'electron-down') {
              const originalSpin: Spin = type === 'electron-up' ? 'up' : 'down';
              
              if (electrons.length + 1 > target.atomicNumber) {
                  triggerError(`Atom dolu! ${target.name} maks. ${target.atomicNumber} elektron.`);
                  return;
              }

              // Adayları belirle
              let candidates = ORBITALS.filter(o => placedOrbitals.includes(o.id));
              
              // Akıllı Sıralama: Enerji -> Doluluk
              // Boş orbitaller her zaman yarı dolulardan önce gelir (Hund için yardımcı olur)
              candidates.sort((a, b) => {
                  if (a.energyRank !== b.energyRank) {
                      return a.energyRank - b.energyRank;
                  }
                  // Enerji aynıysa (örn: 2p), doluluğa bak
                  const countA = electrons.filter(e => e.orbitalId === a.id).length;
                  const countB = electrons.filter(e => e.orbitalId === b.id).length;
                  
                  return countA - countB;
              });

              let placed = false;
              let errorMsg = "";
              let firstErrorTargetId = null;

              for (const orbital of candidates) {
                  // Spin Auto-Correction: Yarı doluysa zıt spin'e çevir
                  const orbitElectrons = electrons.filter(e => e.orbitalId === orbital.id);
                  let effectiveSpin: Spin = originalSpin;
                  
                  if (orbitElectrons.length === 1) {
                      const existingSpin = orbitElectrons[0].spin;
                      effectiveSpin = existingSpin === 'up' ? 'down' : 'up';
                  } else if (orbitElectrons.length === 0) {
                      // Boş orbitale her zaman önce up girsin (konvansiyonel)
                      effectiveSpin = 'up';
                  }

                  const validation = canAddElectron(electrons, orbital.id, effectiveSpin);
                  if (validation.valid) {
                      const newElectron: Electron = {
                          id: `e-${Date.now()}`,
                          orbitalId: orbital.id,
                          spin: effectiveSpin
                      };
                      setElectrons(prev => [...prev, newElectron]);
                      placed = true;
                      break;
                  } else {
                      // İlk hatayı sakla
                      if (!errorMsg) {
                          errorMsg = validation.error || "Hata";
                          firstErrorTargetId = orbital.id;
                      }
                  }
              }

              if (!placed) {
                  if (placedOrbitals.length === 0) {
                      triggerError("Önce bir Orbital yerleştir!");
                  } else {
                      triggerError(errorMsg || "Uygun orbital bulunamadı veya Hund kuralı ihlali.", firstErrorTargetId || undefined);
                  }
              }
          }
      }
  };

  const fetchHint = async () => {
    setLoadingAI(true);
    const counts: Record<string, number> = {};
    electrons.forEach(e => counts[e.orbitalId] = (counts[e.orbitalId] || 0) + 1);
    const configStr = Object.entries(counts).map(([k, v]) => `${k}${v}`).join(' ');
    
    const hintText = await getHint(target.name, configStr || "boş");
    setHint(hintText);
    setLoadingAI(false);
  };

  const DraggableTool = ({ type, icon: Icon, label, color }: any) => (
    <div
      draggable
      onDragStart={(e) => handleDragStart(e, type)}
      onDragEnd={handleDragEnd}
      className={`group cursor-grab active:cursor-grabbing relative flex items-center gap-3 px-4 py-4 rounded-xl font-bold transition-all w-full border-2 bg-slate-800 border-slate-700 text-slate-400 hover:bg-slate-750 hover:border-${color}-500 hover:text-slate-200 shadow-sm hover:shadow-lg`}
    >
      <div className={`p-2 rounded-lg bg-slate-700 group-hover:bg-${color}-500 group-hover:text-slate-900 transition-colors`}>
         <Icon size={20} />
      </div>
      <span>{label}</span>
      <Hand size={16} className="ml-auto opacity-0 group-hover:opacity-100 transition-opacity" />
    </div>
  );

  return (
    <div className="h-screen w-full flex flex-col bg-[#0b1121] text-slate-200 font-sans selection:bg-indigo-500/30">
      
      {/* Hidden Custom Drag Images (Off-screen) */}
      <div style={{ position: 'absolute', top: -1000, left: -1000 }}>
          {/* Orbital Ghost */}
          <div ref={orbitalDragRef} className="p-4 bg-blue-600 rounded-full opacity-90 border-2 border-blue-300 shadow-[0_0_15px_rgba(59,130,246,0.8)] flex items-center justify-center w-16 h-16">
               <Atom size={32} className="text-white" />
          </div>
          
          {/* Electron Up Ghost */}
          <div ref={electronUpDragRef} className="p-3 bg-yellow-400 rounded-full opacity-90 border-2 border-yellow-200 shadow-[0_0_15px_rgba(250,204,21,0.8)] flex items-center justify-center w-12 h-12">
               <Triangle size={24} className="text-slate-900" fill="currentColor" />
          </div>

          {/* Electron Down Ghost */}
           <div ref={electronDownDragRef} className="p-3 bg-orange-500 rounded-full opacity-90 border-2 border-orange-200 shadow-[0_0_15px_rgba(249,115,22,0.8)] flex items-center justify-center w-12 h-12">
               <Triangle size={24} className="text-slate-900 rotate-180" fill="currentColor" />
          </div>
      </div>

      {/* Header */}
      <header className="h-20 border-b border-slate-800 bg-[#050b14] flex items-center justify-between px-8 shrink-0 shadow-lg z-20">
        <div className="flex items-center gap-3">
            <div className="bg-gradient-to-tr from-indigo-600 to-purple-600 p-2.5 rounded-xl shadow-lg shadow-indigo-500/20">
                <Atom size={24} className="text-white" />
            </div>
            <div>
                <h1 className="font-bold text-xl tracking-tight text-white leading-none">Atom İnşa</h1>
                <span className="text-xs text-indigo-400 font-medium tracking-wide">3D EDTECH SİMÜLASYONU</span>
            </div>
        </div>

        <div className="flex items-center gap-6 bg-slate-900/50 p-2 pr-6 rounded-2xl border border-slate-800/50">
            <div className="flex flex-col items-end pl-4">
                 <span className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Hedef</span>
                 <div className="flex items-baseline gap-2">
                     <span className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-purple-400 font-mono">{target.symbol}</span>
                     <span className="text-lg font-bold text-slate-200">{target.name}</span>
                 </div>
            </div>
             <div className="flex flex-col items-start px-6 border-l border-slate-700/50">
                 <span className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Z</span>
                 <span className="text-2xl font-black text-white">{target.atomicNumber}</span>
            </div>
             <div className="flex flex-col items-start px-2">
                 <span className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Elektron</span>
                 <span className={`text-2xl font-black ${electrons.length > target.atomicNumber ? 'text-red-500' : electrons.length === target.atomicNumber ? 'text-green-400' : 'text-slate-200'}`}>
                    {electrons.length} <span className="text-slate-600 text-sm font-normal">/ {target.atomicNumber}</span>
                 </span>
            </div>
        </div>

        <button 
            onClick={startNewGame}
            className="flex items-center gap-2 px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-sm font-bold transition-all border border-slate-700 hover:border-slate-500 shadow-sm"
        >
            <RefreshCw size={18} /> Yeni Atom
        </button>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        
        {/* Sol: Envanter (Draggable) */}
        <div className="w-72 bg-[#080f1e] border-r border-slate-800 p-6 flex flex-col gap-6 shrink-0 overflow-y-auto z-10 relative">
            <div>
                <h2 className="text-xs font-black text-slate-500 uppercase tracking-widest mb-4">Envanter (Sürükle)</h2>
                <div className="flex flex-col gap-3">
                    <DraggableTool type="orbital" icon={Atom} label="Orbital Paketi" color="blue" />
                    <div className="h-px bg-slate-800/50 my-1" />
                    <DraggableTool type="electron-up" icon={Triangle} label="Elektron (Yukarı)" color="yellow" />
                    <DraggableTool type="electron-down" icon={Triangle} label="Elektron (Aşağı)" color="orange" />
                </div>
            </div>

            <div className="mt-auto">
                 <div className="p-5 bg-indigo-900/10 rounded-xl border border-indigo-500/10 mb-4">
                     <h3 className="text-indigo-400 text-xs font-bold uppercase mb-3 flex items-center gap-2">
                        <Info size={14} /> Nasıl Oynanır?
                     </h3>
                     <ul className="text-xs text-indigo-200/70 space-y-2 leading-relaxed list-disc pl-4">
                         <li>Envanterdeki öğeleri <strong>tutup</strong> ortadaki çekirdeğin üzerine <strong>sürükleyin</strong>.</li>
                         <li>Çekirdek yeşil parladığında bırakın.</li>
                         <li>Kurallara (Aufbau, Pauli) dikkat edin!</li>
                     </ul>
                 </div>
                 
                 <button 
                    onClick={fetchHint}
                    disabled={loadingAI || isComplete}
                    className="w-full py-3 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors flex items-center justify-center gap-2 text-xs font-bold disabled:opacity-50"
                 >
                     <HelpCircle size={16} className="text-purple-400" /> 
                     {loadingAI ? 'Yapay Zeka...' : 'İpucu İste'}
                 </button>
            </div>
        </div>

        {/* Orta: 3D Sahne (Drop Zone) */}
        <div 
            ref={canvasContainerRef}
            className="flex-1 relative bg-black cursor-default"
            onDragOver={handleDragOver}
            onDrop={handleDrop}
        >
            {/* Feedback / Uyarı Mesajı */}
            {feedback && (
                <div className={`absolute top-8 left-1/2 -translate-x-1/2 z-50 px-8 py-4 rounded-2xl shadow-2xl backdrop-blur-xl border flex items-center gap-4 max-w-lg transition-all transform animate-in fade-in slide-in-from-top-4 ${
                    feedback.type === 'error' 
                        ? 'bg-red-500/10 border-red-500/40 text-red-100 shadow-red-900/20' 
                        : 'bg-emerald-500/10 border-emerald-500/40 text-emerald-100 shadow-emerald-900/20'
                }`}>
                    <div className={`p-2 rounded-full ${feedback.type === 'error' ? 'bg-red-500/20 text-red-400' : 'bg-emerald-500/20 text-emerald-400'}`}>
                        {feedback.type === 'error' ? <AlertCircle size={24} /> : <Zap size={24} />}
                    </div>
                    <div>
                        <h4 className="font-bold text-sm uppercase mb-0.5">{feedback.type === 'error' ? 'Kural Hatası!' : 'Başarılı!'}</h4>
                        <p className="text-sm font-medium opacity-90">{feedback.message}</p>
                    </div>
                </div>
            )}
            
            {/* Hint Box */}
            {hint && !feedback && (
                 <div className="absolute top-8 left-1/2 -translate-x-1/2 z-40 px-6 py-4 rounded-2xl shadow-2xl bg-indigo-950/90 backdrop-blur-md border border-indigo-500/30 text-indigo-100 max-w-md text-center animate-in zoom-in-95">
                    <div className="flex items-center justify-center gap-2 mb-2">
                        <div className="w-2 h-2 rounded-full bg-indigo-400 animate-pulse"></div>
                        <span className="font-bold text-xs uppercase text-indigo-300 tracking-wider">AI Asistanı</span>
                    </div>
                    <p className="text-sm leading-relaxed">{hint}</p>
                    <button onClick={() => setHint(null)} className="absolute top-2 right-3 text-indigo-400 hover:text-white text-lg font-bold">×</button>
                 </div>
            )}

            {/* Zafer Ekranı */}
            {isComplete && (
                <div className="absolute inset-0 z-50 bg-slate-900/90 backdrop-blur-md flex flex-col items-center justify-center p-8 text-center animate-in fade-in duration-500">
                    <div className="max-w-xl w-full bg-[#0f172a] border border-slate-700 rounded-3xl p-10 shadow-2xl relative overflow-hidden">
                        <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-green-400 via-emerald-500 to-teal-500" />
                        
                        <div className="inline-flex p-4 rounded-full bg-green-500/10 text-green-400 mb-6 ring-1 ring-green-500/30">
                            <Zap size={48} fill="currentColor" className="animate-pulse" />
                        </div>

                        <h2 className="text-4xl font-black text-white mb-2 tracking-tight">Tebrikler!</h2>
                        <p className="text-slate-400 text-lg mb-8">
                            <span className="text-green-400 font-bold">{target.name} ({target.symbol})</span> atomunu başarıyla oluşturdunuz.
                        </p>
                        
                        {funFact ? (
                             <div className="bg-indigo-500/10 border border-indigo-500/20 p-6 rounded-2xl mb-8 text-indigo-200 text-sm leading-relaxed italic relative">
                                <span className="absolute top-4 left-4 text-4xl text-indigo-500/20 font-serif">"</span>
                                {funFact}
                                <span className="absolute bottom-2 right-4 text-4xl text-indigo-500/20 font-serif">"</span>
                             </div>
                        ) : null}

                        <button 
                            onClick={startNewGame}
                            className="w-full bg-indigo-600 hover:bg-indigo-500 text-white py-4 rounded-xl font-bold shadow-lg shadow-indigo-500/25 transition-all transform hover:-translate-y-1 active:translate-y-0"
                        >
                            Sıradaki Elementi Getir
                        </button>
                    </div>
                </div>
            )}

            <div className="w-full h-full">
                 <Scene3D 
                    ref={sceneRef}
                    placedOrbitals={placedOrbitals} 
                    orbitalDefs={ORBITALS} 
                    electrons={electrons}
                    isDragging={isDragging}
                    errorTargetId={errorTargetId}
                 />
            </div>
            
            {/* Sürükleme İpucu */}
            {!isComplete && placedOrbitals.length === 0 && (
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-white/20 pointer-events-none animate-pulse text-center">
                    <div className="border-2 border-dashed border-white/20 rounded-full w-32 h-32 mb-2 mx-auto" />
                    <span className="text-xs font-bold uppercase tracking-widest">Buraya Sürükle</span>
                </div>
            )}

            <div className="absolute bottom-6 left-6 text-xs text-white/30 pointer-events-none select-none">
                3D Görünüm • Öğeleri merkeze sürükleyin
            </div>
        </div>

        {/* Sağ: Şematik Görünüm (Sadece Görüntü) */}
        <div className="w-80 bg-[#080f1e] border-l border-slate-800 p-0 shrink-0 shadow-2xl z-10">
             <div className="h-full p-6 overflow-hidden">
                <Schematic 
                    placedOrbitals={placedOrbitals}
                    electrons={electrons}
                    onOrbitalClick={() => {}} // Etkileşim kapalı
                    onElectronAdd={() => {}}  // Etkileşim kapalı
                    activeTool={null}
                    errorTargetId={errorTargetId}
                />
             </div>
        </div>

      </div>
    </div>
  );
};

export default App;