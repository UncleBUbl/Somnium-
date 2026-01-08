import React, { useState, useEffect, useRef } from 'react';
import { Mic, Square, Loader2, BookOpen, Moon, ArrowLeft, Volume2, Plus, X, Tag, Search, Sparkles } from 'lucide-react';
import { analyzeDreamAudio, generateDreamVisual } from './services/geminiService';
import { DreamAnalysis, DreamEntry, AppState } from './types';
import Visualizer from './components/Visualizer';
import EmotionChart from './components/RadarChart';

// Helper to generate unique ID
const generateId = () => Math.random().toString(36).substr(2, 9);

const PREDEFINED_EMOTIONS = ["Happy", "Sad", "Anxious", "Fearful", "Excited", "Confused", "Peaceful", "Vivid", "Lucid", "Nightmare"];

const App: React.FC = () => {
  const [appState, setAppState] = useState<AppState>(AppState.IDLE);
  const [mediaRecorder, setMediaRecorder] = useState<MediaRecorder | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [currentEntry, setCurrentEntry] = useState<DreamEntry | null>(null);
  const [history, setHistory] = useState<DreamEntry[]>([]);
  const [loadingMessage, setLoadingMessage] = useState("Connecting to the subconscious...");
  const [searchQuery, setSearchQuery] = useState("");
  
  // Ref for keeping track of chunks
  const audioChunks = useRef<Blob[]>([]);

  // Load history on mount
  useEffect(() => {
    const saved = localStorage.getItem('dream_journal_history');
    if (saved) {
      try {
        setHistory(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to load history", e);
      }
    }
  }, []);

  // Save history on update
  useEffect(() => {
    localStorage.setItem('dream_journal_history', JSON.stringify(history));
  }, [history]);

  const startRecording = async () => {
    try {
      const audioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      setStream(audioStream);
      
      const recorder = new MediaRecorder(audioStream);
      setMediaRecorder(recorder);
      audioChunks.current = [];

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunks.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        const audioBlob = new Blob(audioChunks.current, { type: 'audio/webm' });
        await processDream(audioBlob);
        
        // Cleanup stream
        audioStream.getTracks().forEach(track => track.stop());
        setStream(null);
      };

      recorder.start();
      setIsRecording(true);
      setAppState(AppState.RECORDING);
    } catch (err) {
      console.error("Error accessing microphone:", err);
      alert("Microphone access is required to record your dream.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorder && mediaRecorder.state !== 'inactive') {
      mediaRecorder.stop();
      setIsRecording(false);
    }
  };

  const processDream = async (audioBlob: Blob) => {
    setAppState(AppState.PROCESSING);
    setLoadingMessage("Transcribing your dream...");

    try {
      // Step 1: Analyze Text
      const analysis = await analyzeDreamAudio(audioBlob);
      setLoadingMessage("Visualizing the dreamscape...");

      // Step 2: Generate Image
      const imageUrl = await generateDreamVisual(analysis);

      const newEntry: DreamEntry = {
        id: generateId(),
        date: new Date().toISOString(),
        analysis,
        imageUrl,
        tags: [] 
      };

      setCurrentEntry(newEntry);
      setHistory(prev => [newEntry, ...prev]);
      setAppState(AppState.VIEWING);
    } catch (error) {
      console.error(error);
      alert("Failed to analyze dream. Please try again.");
      setAppState(AppState.IDLE);
    }
  };

  const playTTS = async (text: string) => {
    if ('speechSynthesis' in window) {
      const utterance = new SpeechSynthesisUtterance(text);
      const voices = window.speechSynthesis.getVoices();
      const preferredVoice = voices.find(v => v.name.includes('Google') || v.name.includes('Male'));
      if (preferredVoice) utterance.voice = preferredVoice;
      utterance.rate = 0.9;
      window.speechSynthesis.speak(utterance);
    }
  };

  const addTag = (tag: string) => {
    if (!currentEntry) return;
    if (currentEntry.tags.includes(tag)) return;
    
    const updatedEntry = { ...currentEntry, tags: [...currentEntry.tags, tag] };
    setCurrentEntry(updatedEntry);
    setHistory(prev => prev.map(e => e.id === updatedEntry.id ? updatedEntry : e));
  };

  const removeTag = (tag: string) => {
    if (!currentEntry) return;
    const updatedEntry = { ...currentEntry, tags: currentEntry.tags.filter(t => t !== tag) };
    setCurrentEntry(updatedEntry);
    setHistory(prev => prev.map(e => e.id === updatedEntry.id ? updatedEntry : e));
  };

  const renderLanding = () => (
    <div className="flex flex-col items-center justify-center min-h-[80vh] text-center px-4">
      <div className="mb-8 relative">
        <div className="absolute inset-0 bg-indigo-500 blur-[60px] opacity-20 rounded-full animate-pulse"></div>
        <Moon className="w-24 h-24 text-indigo-300 relative z-10" />
      </div>
      <h1 className="text-4xl md:text-6xl font-bold mb-4 bg-clip-text text-transparent bg-gradient-to-r from-indigo-200 via-purple-200 to-indigo-200">
        Somnium
      </h1>
      <p className="text-indigo-200/70 text-lg md:text-xl max-w-md mb-12 font-light">
        Speak your dreams into existence. Uncover the hidden messages of your subconscious through AI-powered Jungian analysis.
      </p>

      <div className="flex flex-col gap-4 w-full max-w-xs">
        <button
          onClick={startRecording}
          className="group relative flex items-center justify-center gap-3 px-8 py-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl transition-all duration-300 shadow-[0_0_20px_rgba(79,70,229,0.3)] hover:shadow-[0_0_30px_rgba(79,70,229,0.5)]"
        >
          <Mic className="w-5 h-5 group-hover:scale-110 transition-transform" />
          <span className="font-medium text-lg">Record Dream</span>
        </button>

        {history.length > 0 && (
          <button
            onClick={() => setAppState(AppState.HISTORY)}
            className="flex items-center justify-center gap-3 px-8 py-4 bg-slate-800/50 hover:bg-slate-800 text-indigo-200 rounded-2xl transition-all duration-300 border border-slate-700 hover:border-indigo-500/30"
          >
            <BookOpen className="w-5 h-5" />
            <span className="font-medium">View Journal</span>
          </button>
        )}
      </div>
    </div>
  );

  const renderRecording = () => (
    <div className="flex flex-col items-center justify-center min-h-[80vh] px-4">
      <div className="mb-8 text-indigo-300 font-light text-xl animate-pulse">
        Listening to your subconscious...
      </div>
      
      <div className="relative mb-12 flex items-center justify-center">
         <div className="absolute inset-0 bg-indigo-500 blur-xl opacity-20 rounded-full animate-ping"></div>
         <Visualizer stream={stream} isRecording={isRecording} />
      </div>

      <button
        onClick={stopRecording}
        className="flex items-center justify-center gap-3 px-12 py-6 bg-rose-600 hover:bg-rose-500 text-white rounded-full transition-all shadow-lg hover:shadow-rose-500/40"
      >
        <Square className="w-6 h-6 fill-current" />
        <span className="font-semibold text-lg tracking-wide">Stop & Analyze</span>
      </button>
    </div>
  );

  const renderProcessing = () => (
    <div className="flex flex-col items-center justify-center min-h-[80vh] px-4">
      <Loader2 className="w-16 h-16 text-indigo-400 animate-spin mb-8" />
      <h2 className="text-2xl font-serif text-white mb-2">Interpreting</h2>
      <p className="text-indigo-300/80 animate-pulse">{loadingMessage}</p>
    </div>
  );

  const renderViewing = () => {
    if (!currentEntry) return null;
    const { analysis, imageUrl, date } = currentEntry;
    
    // Calculate suggested tags that haven't been added yet
    const suggestedTags = analysis.suggestedTags || [];
    const availableSuggestions = suggestedTags.filter(t => !currentEntry.tags.includes(t));

    return (
      <div className="max-w-4xl mx-auto px-4 py-8 pb-20 animate-fade-in">
        <button 
          onClick={() => setAppState(AppState.IDLE)}
          className="flex items-center gap-2 text-indigo-300 hover:text-white mb-6 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Home
        </button>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-12">
            {/* Left Column: Visual & Header */}
            <div>
              <div className="relative aspect-square rounded-2xl overflow-hidden mb-6 shadow-2xl border border-indigo-900/50 group">
                {imageUrl ? (
                  <img src={imageUrl} alt="Dream visualization" className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110" />
                ) : (
                  <div className="w-full h-full bg-slate-800 flex items-center justify-center">
                    <Loader2 className="w-8 h-8 animate-spin text-slate-500" />
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent pointer-events-none"></div>
              </div>
              
              <div className="bg-slate-800/50 rounded-2xl p-6 border border-slate-700/50 backdrop-blur-sm mb-6">
                 <h3 className="text-sm uppercase tracking-widest text-indigo-400 mb-4 font-semibold">Emotional Spectrum</h3>
                 <EmotionChart data={analysis.emotions} />
              </div>

               {/* Emotion Tagging */}
               <div className="bg-slate-800/30 rounded-2xl p-6 border border-slate-700/50 backdrop-blur-sm">
                  <div className="flex items-center gap-2 mb-4">
                    <Tag className="w-4 h-4 text-indigo-400" />
                    <h4 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">Tags & Themes</h4>
                  </div>
                  
                  {/* Current Tags */}
                  <div className="flex flex-wrap gap-2 mb-4">
                    {currentEntry.tags.map(tag => (
                      <span key={tag} className="inline-flex items-center gap-1 px-3 py-1 bg-indigo-500/20 text-indigo-200 text-sm rounded-full border border-indigo-500/30 animate-in fade-in zoom-in duration-200">
                        {tag}
                        <button onClick={() => removeTag(tag)} className="hover:text-white ml-1"><X className="w-3 h-3" /></button>
                      </span>
                    ))}
                    {currentEntry.tags.length === 0 && <span className="text-slate-500 text-sm italic">No tags selected</span>}
                  </div>

                  {/* AI Suggested Tags */}
                  {availableSuggestions.length > 0 && (
                    <div className="mb-4 animate-in slide-in-from-left duration-300">
                      <div className="flex items-center gap-2 mb-2 text-indigo-300/80 text-xs uppercase tracking-wider">
                        <Sparkles className="w-3 h-3" />
                        <span>AI Suggestions</span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {availableSuggestions.map(tag => (
                          <button
                            key={tag}
                            onClick={() => addTag(tag)}
                            className="px-3 py-1 bg-indigo-900/30 hover:bg-indigo-600/40 border border-indigo-500/20 hover:border-indigo-400/50 text-indigo-200 text-xs rounded-full transition-all flex items-center gap-1 group"
                          >
                            {tag}
                            <Plus className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Quick Add */}
                  <div className="flex flex-wrap gap-2 mb-3 pt-2 border-t border-slate-700/50">
                    {PREDEFINED_EMOTIONS.filter(e => !currentEntry.tags.includes(e)).map(emotion => (
                      <button 
                        key={emotion}
                        onClick={() => addTag(emotion)}
                        className="px-2 py-1 text-xs border border-slate-600 rounded-md text-slate-400 hover:border-indigo-400 hover:text-indigo-300 transition-colors"
                      >
                        + {emotion}
                      </button>
                    ))}
                  </div>
                  
                  {/* Custom Input */}
                  <div className="relative mt-2">
                     <Plus className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                     <input 
                       type="text" 
                       placeholder="Add custom tag..." 
                       className="w-full bg-slate-900/50 border border-slate-700 rounded-lg pl-9 pr-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-indigo-500 transition-colors"
                       onKeyDown={(e) => {
                         if (e.key === 'Enter') {
                           const target = e.target as HTMLInputElement;
                           if (target.value.trim()) {
                             addTag(target.value.trim());
                             target.value = '';
                           }
                         }
                       }}
                     />
                  </div>
                </div>
            </div>

            {/* Right Column: Analysis */}
            <div className="space-y-6">
               <div>
                  <h1 className="text-3xl md:text-4xl font-serif text-white mb-2 leading-tight">{analysis.title}</h1>
                  <p className="text-slate-400 text-sm">{new Date(date).toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute:'2-digit' })}</p>
               </div>

               <div className="bg-indigo-900/20 rounded-xl p-6 border border-indigo-500/20">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-lg font-serif text-indigo-200">Interpretation</h3>
                    <button onClick={() => playTTS(analysis.interpretation)} className="p-2 hover:bg-white/10 rounded-full transition-colors" title="Listen">
                       <Volume2 className="w-4 h-4 text-indigo-300" />
                    </button>
                  </div>
                  <p className="text-slate-300 leading-relaxed text-lg">
                    {analysis.interpretation}
                  </p>
               </div>

               <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="bg-slate-800/50 p-5 rounded-xl border border-slate-700/50">
                    <h4 className="text-indigo-400 text-sm font-semibold uppercase tracking-wider mb-2">Archetypes</h4>
                    <div className="flex flex-wrap gap-2">
                       {analysis.archetypes.map(tag => (
                         <span key={tag} className="px-3 py-1 bg-indigo-500/20 text-indigo-200 text-xs rounded-full border border-indigo-500/30">
                           {tag}
                         </span>
                       ))}
                    </div>
                  </div>
                   <div className="bg-slate-800/50 p-5 rounded-xl border border-slate-700/50">
                    <h4 className="text-emerald-400 text-sm font-semibold uppercase tracking-wider mb-2">Guidance</h4>
                    <p className="text-slate-300 text-sm italic">"{analysis.actionableAdvice}"</p>
                  </div>
               </div>

               <div className="bg-slate-900/50 p-6 rounded-xl border border-slate-800">
                  <h3 className="text-slate-400 text-xs uppercase tracking-wider mb-3">Original Transcription</h3>
                  <p className="text-slate-500 text-sm italic leading-relaxed">
                    "{analysis.transcription}"
                  </p>
               </div>
            </div>
        </div>
      </div>
    );
  };

  const renderHistory = () => {
    const filteredHistory = history.filter(entry => {
      const query = searchQuery.toLowerCase();
      const dateStr = new Date(entry.date).toLocaleDateString().toLowerCase();
      const fullDateStr = new Date(entry.date).toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }).toLowerCase();
      
      return (
        entry.analysis.title.toLowerCase().includes(query) ||
        entry.analysis.interpretation.toLowerCase().includes(query) ||
        entry.analysis.transcription.toLowerCase().includes(query) ||
        entry.tags.some(tag => tag.toLowerCase().includes(query)) ||
        dateStr.includes(query) ||
        fullDateStr.includes(query)
      );
    });

    return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
        <div className="flex items-center">
          <button 
            onClick={() => setAppState(AppState.IDLE)}
            className="p-2 mr-4 hover:bg-slate-800 rounded-full transition-colors"
          >
            <ArrowLeft className="w-5 h-5 text-slate-300" />
          </button>
          <h2 className="text-3xl font-serif text-white">Dream Journal</h2>
        </div>

        {/* Search Bar */}
        <div className="relative w-full md:w-72">
           <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
           <input
             type="text"
             placeholder="Search dreams..."
             value={searchQuery}
             onChange={(e) => setSearchQuery(e.target.value)}
             className="w-full bg-slate-800/50 border border-slate-700 rounded-xl pl-10 pr-10 py-2 text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all"
           />
           {searchQuery && (
             <button
               onClick={() => setSearchQuery('')}
               className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
             >
               <X className="w-3 h-3" />
             </button>
           )}
        </div>
      </div>

      {filteredHistory.length === 0 ? (
        <div className="text-center py-20 opacity-50">
          <Moon className="w-12 h-12 mx-auto mb-4 text-slate-600" />
          <p className="text-lg text-slate-400 font-serif">
            {searchQuery ? "No dreams found matching your search." : "Your journal is empty."}
          </p>
          {searchQuery && (
             <button onClick={() => setSearchQuery('')} className="text-indigo-400 hover:text-indigo-300 mt-2 text-sm">Clear search</button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredHistory.map((entry) => (
            <div 
              key={entry.id}
              onClick={() => {
                setCurrentEntry(entry);
                setAppState(AppState.VIEWING);
              }}
              className="group cursor-pointer bg-slate-800/40 hover:bg-slate-800 border border-slate-700/50 hover:border-indigo-500/50 rounded-2xl overflow-hidden transition-all duration-300 hover:shadow-xl hover:shadow-indigo-900/20"
            >
              <div className="aspect-video w-full relative overflow-hidden">
                 {entry.imageUrl ? (
                    <img src={entry.imageUrl} alt={entry.analysis.title} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110 opacity-80 group-hover:opacity-100" />
                 ) : (
                    <div className="w-full h-full bg-slate-900 flex items-center justify-center"><Moon className="w-8 h-8 text-slate-700"/></div>
                 )}
                 <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-transparent to-transparent"></div>
                 <div className="absolute bottom-3 left-4 right-4 flex justify-between items-end">
                    <p className="text-xs text-indigo-300 font-medium">{new Date(entry.date).toLocaleDateString()}</p>
                    {entry.tags.length > 0 && <Tag className="w-3 h-3 text-indigo-400" />}
                 </div>
              </div>
              <div className="p-5">
                <h3 className="text-lg font-serif text-white mb-2 group-hover:text-indigo-300 transition-colors line-clamp-1">{entry.analysis.title}</h3>
                <p className="text-slate-400 text-sm line-clamp-3 leading-relaxed">
                  {entry.analysis.interpretation}
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                   {entry.tags.slice(0, 3).map(t => (
                     <span key={t} className="text-[10px] uppercase tracking-wider text-slate-400 bg-slate-900/80 border border-slate-700 px-2 py-1 rounded-md">{t}</span>
                   ))}
                   {entry.tags.length > 3 && <span className="text-[10px] text-slate-500">+{entry.tags.length - 3}</span>}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
    );
  };

  return (
    <div className="min-h-screen dream-gradient text-slate-200">
      <nav className="p-6 flex justify-between items-center max-w-7xl mx-auto">
        <div 
          onClick={() => setAppState(AppState.IDLE)}
          className="font-serif text-xl font-bold cursor-pointer flex items-center gap-2 text-indigo-100 hover:text-white transition-colors"
        >
          <Moon className="w-5 h-5" /> Somnium
        </div>
        {appState !== AppState.IDLE && appState !== AppState.HISTORY && (
           <button onClick={() => setAppState(AppState.HISTORY)} className="text-sm font-medium text-indigo-200 hover:text-white transition-colors">
             Journal
           </button>
        )}
      </nav>

      <main>
        {appState === AppState.IDLE && renderLanding()}
        {appState === AppState.RECORDING && renderRecording()}
        {appState === AppState.PROCESSING && renderProcessing()}
        {appState === AppState.VIEWING && renderViewing()}
        {appState === AppState.HISTORY && renderHistory()}
      </main>
    </div>
  );
};

export default App;