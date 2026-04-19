import React, { useState, useEffect, useMemo } from 'react';
import { auth, signInWithGoogle, logout, db, onAuthStateChanged, User, collection, query, where, onSnapshot } from './firebase';
import { APIProvider, Map, AdvancedMarker, Pin, Marker } from '@vis.gl/react-google-maps';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Map as MapIcon, 
  MessageCircle, 
  Users, 
  Plus, 
  LogOut, 
  Search, 
  Filter, 
  X, 
  Send, 
  ChevronRight,
  Target,
  Trophy,
  Dribbble,
  Music,
  MapPin,
  Clock,
  User as UserIcon,
  ChevronLeft
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import ChatView from './components/ChatRoom';

/** Utility for Tailwind class merging */
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Map IDs and API Keys
// @ts-ignore
const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
// @ts-ignore
const MAP_ID = import.meta.env.VITE_GOOGLE_MAPS_MAP_ID || '2474c5a864a12a03c1c08d85'; 

// Types
interface Activity {
  id: string;
  creatorId: string;
  title: string;
  description: string;
  type: 'sports' | 'entertainment' | 'culture' | 'other';
  location: { lat: number, lng: number };
  address: string;
  time: string;
  skillLevel: 'beginner' | 'intermediate' | 'advanced';
  status: 'open' | 'closed';
  createdAt: any;
}

const ActivityMarker = ({ activity, onClick }: { activity: Activity, onClick: () => void, key?: any }) => {
  let color = '#4F46E5'; // indigo
  if (activity.type === 'sports') color = '#22c55e'; // green
  if (activity.type === 'entertainment') color = '#eab308'; // yellow
  if (activity.type === 'culture') color = '#a855f7'; // purple

  const content = (
    <div className="relative flex items-center justify-center group cursor-pointer">
      <div 
        className="w-10 h-10 rounded-full border-2 border-white shadow-xl flex items-center justify-center transition-transform group-hover:scale-110 active:scale-95"
        style={{ backgroundColor: color }}
      >
        <span className="text-lg">
          {activity.type === 'sports' ? '⚽' : activity.type === 'entertainment' ? '🍿' : activity.type === 'culture' ? '🎨' : '📍'}
        </span>
      </div>
      {/* Pointer tip */}
      <div 
        className="absolute -bottom-1 w-3 h-3 rotate-45 border-r-2 border-b-2 border-white"
        style={{ backgroundColor: color }}
      />
    </div>
  );

  if (!MAP_ID) {
    return (
      <Marker
        position={activity.location}
        onClick={onClick}
        title={activity.title}
      />
    );
  }

  return (
    <AdvancedMarker
      position={activity.location}
      onClick={onClick}
    >
      {content}
    </AdvancedMarker>
  );
};

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [view, setView] = useState<'map' | 'chats' | 'friends'>('map');
  const [isAddingMode, setIsAddingMode] = useState(false);
  const [newActivityPos, setNewActivityPos] = useState<{ lat: number, lng: number } | null>(null);
  const [selectedActivity, setSelectedActivity] = useState<Activity | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    const q = query(collection(db, 'activities'), where('status', '==', 'open'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const docs = snapshot.docs.map(d => ({ id: d.id, ...d.data() })) as Activity[];
      setActivities(docs);
    }, (err) => {
      console.error("Activities listener error:", err);
    });
    return unsubscribe;
  }, []);

  const filteredActivities = useMemo(() => {
    return activities.filter(a => {
      const matchesSearch = a.title.toLowerCase().includes(searchTerm.toLowerCase()) || 
                           a.description.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesType = typeFilter === 'all' || a.type === typeFilter;
      return matchesSearch && matchesType;
    });
  }, [activities, searchTerm, typeFilter]);

  const handleJoinActivity = async (targetActivity: Activity) => {
    if (!user) return;
    if (targetActivity.creatorId === user.uid) {
      alert("Tu esi šīs aktivitātes autors!");
      return;
    }

    try {
      const { collection, addDoc, serverTimestamp, db, query, where, getDocs } = await import('./firebase');
      
      const chatQuery = query(
        collection(db, 'chats'), 
        where('activityId', '==', targetActivity.id),
        where('participants', 'array-contains', user.uid)
      );
      
      const existingChats = await getDocs(chatQuery);
      if (existingChats.empty) {
        await addDoc(collection(db, 'chats'), {
          activityId: targetActivity.id,
          participants: [user.uid, targetActivity.creatorId],
          type: 'temporary',
          createdAt: serverTimestamp()
        });
      }

      setView('chats');
      setSelectedActivity(null);
    } catch (err) {
      console.error(err);
      alert("Kļūda pievienojoties aktivitātei");
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-[#0A0A0B] flex flex-col items-center justify-center p-4 text-center">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-md w-full space-y-8"
        >
          <div className="relative inline-block">
            <div className="absolute -inset-4 bg-indigo-500/20 blur-3xl rounded-full" />
            <h1 className="text-6xl font-black tracking-tightest relative">
              LINK<span className="text-indigo-600">UP</span>
            </h1>
          </div>
          <p className="text-gray-400 text-lg">
            Neesi iesprostots ekrānā. Atrodi biedrus reālajai dzīvei dažu minūšu laikā.
          </p>
          <button
            onClick={signInWithGoogle}
            className="w-full bg-white text-black font-bold py-4 px-6 rounded-2xl flex items-center justify-center gap-3 hover:bg-gray-100 transition-colors shadow-2xl shadow-indigo-500/20"
          >
            <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google" className="w-6 h-6" />
            Turpināt ar Google
          </button>
        </motion.div>
      </div>
    );
  }

  if (!GOOGLE_MAPS_API_KEY) {
    return (
      <div className="h-full w-full bg-[#0A0A0B] flex flex-col items-center justify-center p-6 text-center gap-4">
        <div className="w-16 h-16 bg-amber-500/10 rounded-full flex items-center justify-center text-amber-500">
          <MapIcon className="w-8 h-8" />
        </div>
        <div className="space-y-2">
          <h3 className="text-xl font-bold text-white">Karte nav konfigurēta</h3>
          <p className="text-gray-400 text-sm max-w-xs">
            Lūdzu, aktivizējiet Google Maps API Jūsu Google Cloud projektā.
          </p>
          <div className="flex flex-col gap-2 mt-4 text-xs text-left bg-white/5 p-4 rounded-lg border border-white/10">
            <p className="text-blue-400 font-bold mb-1 italic">Kā to salabot:</p>
            <p className="text-gray-300">1. Atveriet <a href="https://console.cloud.google.com/google/maps-apis/api-list" target="_blank" className="underline text-blue-400">Google Cloud Console</a></p>
            <p className="text-gray-300">2. Atrodiet un ieslēdziet <b>Maps JavaScript API</b></p>
            <p className="text-gray-300">3. Ievadiet API Key šīs lietotnes <i>Settings &rarr; Secrets</i></p>
          </div>
        </div>
        <button 
          onClick={() => window.location.reload()}
          className="px-6 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-sm font-bold transition-all mt-4"
        >
          Pārlādēt lietotni
        </button>
      </div>
    );
  }

  return (
    <div className="h-screen bg-[#0A0A0B] flex flex-col overflow-hidden font-sans">
      {/* Header */}
      <header className="h-16 border-b border-gray-800 bg-[#0E0E10]/80 backdrop-blur-md flex items-center justify-between px-4 z-50">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center font-black text-xs text-white shadow-lg shadow-indigo-500/20">LU</div>
          <span className="text-xl font-bold tracking-tight">LINKUP</span>
        </div>
        
        <div className="flex items-center gap-3">
          <div className="hidden md:flex bg-gray-900 rounded-full px-4 py-1.5 border border-gray-800 items-center gap-2">
            <Search className="w-4 h-4 text-gray-500" />
            <input 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Meklēt..." 
              className="bg-transparent border-none focus:outline-none text-sm w-32 md:w-64 text-gray-200"
            />
          </div>
          <button 
            onClick={logout}
            className="p-2 hover:bg-gray-800 rounded-lg text-gray-400 transition-colors"
          >
            <LogOut className="w-5 h-5" />
          </button>
          <img src={user.photoURL || ''} className="w-8 h-8 rounded-full border border-gray-700" alt="Me" />
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 relative overflow-hidden">
        <AnimatePresence mode="wait">
          {view === 'map' && (
            <motion.div 
              key="map"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="h-full w-full bg-[#0A0A0B]"
            >
              <APIProvider apiKey={GOOGLE_MAPS_API_KEY}>
                <Map
                  style={{ width: '100vw', height: '100%', backgroundColor: '#0A0A0B' }}
                  defaultCenter={{ lat: 56.9496, lng: 24.1052 }}
                  defaultZoom={13}
                  gestureHandling={'greedy'}
                  disableDefaultUI={true}
                  mapId={MAP_ID}
                  onClick={(e) => {
                    if (isAddingMode && e.detail.latLng) {
                      setNewActivityPos(e.detail.latLng);
                    }
                  }}
                >
                  {filteredActivities.map((act) => (
                    <ActivityMarker 
                      key={act.id} 
                      activity={act} 
                      onClick={() => setSelectedActivity(act)} 
                    />
                  ))}

                  {newActivityPos && (
                    MAP_ID ? (
                      <AdvancedMarker position={newActivityPos}>
                        <div className="w-6 h-6 bg-blue-500 rounded-full border-4 border-white shadow-lg animate-pulse" />
                      </AdvancedMarker>
                    ) : (
                      <Marker position={newActivityPos} />
                    )
                  )}
                </Map>
              </APIProvider>

              {/* Map Floating Controls */}
              <div className="absolute top-4 left-4 flex flex-col gap-2 z-10">
                <div className="flex gap-2">
                  {['all', 'sports', 'entertainment', 'culture'].map(type => (
                    <button
                      key={type}
                      onClick={() => setTypeFilter(type)}
                      className={cn(
                        "px-4 py-2 rounded-full text-xs font-bold transition-all shadow-lg border",
                        typeFilter === type 
                          ? "bg-blue-500 text-white border-blue-400" 
                          : "bg-slate-900 text-slate-100 border-slate-800"
                      )}
                    >
                      {type === 'all' ? 'Viss' : type === 'sports' ? 'Sports' : type === 'entertainment' ? 'Izklaide' : 'Kultūra'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Selected Activity Sidebar/Modal */}
              <AnimatePresence>
                {selectedActivity && (
                  <motion.div
                    initial={{ x: '100%' }}
                    animate={{ x: 0 }}
                    exit={{ x: '100%' }}
                    transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                    className="absolute right-0 top-0 h-full w-full md:w-96 bg-slate-950 border-l border-slate-800 z-20 flex flex-col"
                  >
                    <div className="p-6 overflow-y-auto flex-1">
                      <button onClick={() => setSelectedActivity(null)} className="mb-6 p-2 hover:bg-slate-900 rounded-full">
                        <ChevronLeft className="w-6 h-6 text-gray-200" />
                      </button>
                      
                      <div className="space-y-6">
                        <div className="space-y-2">
                          <span className="px-3 py-1 bg-blue-500/20 text-blue-400 text-xs font-bold rounded-full uppercase tracking-wider">
                            {selectedActivity.type}
                          </span>
                          <h2 className="text-3xl font-black leading-tight text-white">{selectedActivity.title}</h2>
                        </div>

                        <p className="text-slate-400 leading-relaxed text-sm">
                          {selectedActivity.description}
                        </p>

                        <div className="grid grid-cols-2 gap-4">
                          <div className="bg-slate-900 p-4 rounded-2xl border border-slate-800">
                            <Clock className="w-5 h-5 text-blue-500 mb-2" />
                            <div className="text-[10px] text-slate-500 uppercase font-bold tracking-widest">Laiks</div>
                            <div className="font-bold text-gray-200">{new Date(selectedActivity.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                          </div>
                          <div className="bg-slate-900 p-4 rounded-2xl border border-slate-800">
                            <Target className="w-5 h-5 text-green-500 mb-2" />
                            <div className="text-[10px] text-slate-500 uppercase font-bold tracking-widest">Līmenis</div>
                            <div className="font-bold capitalize text-gray-200">{selectedActivity.skillLevel}</div>
                          </div>
                        </div>

                        <div className="flex items-center gap-4 p-4 bg-slate-900 rounded-2xl border border-slate-800">
                          <MapPin className="w-6 h-6 text-slate-500" />
                          <div className="text-sm">
                            <div className="text-[10px] text-slate-500 uppercase font-bold tracking-widest">Vieta</div>
                            <div className="font-medium text-slate-200">{selectedActivity.address}</div>
                          </div>
                        </div>
                      </div>
                    </div>
                    
                    <div className="p-6 border-t border-gray-800 bg-[#0E0E10]">
                      <button 
                        className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-4 rounded-2xl flex items-center justify-center gap-2 transition-all shadow-xl shadow-indigo-500/20"
                        onClick={() => handleJoinActivity(selectedActivity)}
                      >
                        <MessageCircle className="w-5 h-5" />
                        Sūtīt pieteikumu
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Add Button */}
              <button 
                onClick={() => setIsAddingMode(!isAddingMode)}
                className={cn(
                  "absolute bottom-8 right-8 w-16 h-16 rounded-full flex items-center justify-center shadow-2xl transition-all z-10",
                  isAddingMode ? "bg-red-500 rotate-45" : "bg-blue-500 hover:scale-110 active:scale-95"
                )}
              >
                <Plus className="w-8 h-8 text-white" />
              </button>

              {/* Add instruction */}
              {isAddingMode && !newActivityPos && (
                <div className="absolute top-20 left-1/2 -translate-x-1/2 bg-blue-500 text-white px-6 py-2 rounded-full font-bold shadow-2xl z-10 animate-bounce">
                  Pieskarieties vietai kartē!
                </div>
              )}

              {/* New Activity Form Modal */}
              <AnimatePresence>
                {newActivityPos && (
                  <ActivityForm 
                    position={newActivityPos} 
                    userId={user.uid}
                    onClose={() => {
                      setNewActivityPos(null);
                      setIsAddingMode(false);
                    }} 
                  />
                )}
              </AnimatePresence>
            </motion.div>
          )}

          {view === 'chats' && (
            <motion.div key="chats" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="h-full w-full">
              <ChatView user={user} onBack={() => setView('map')} />
            </motion.div>
          )}

          {view === 'friends' && (
            <motion.div key="friends" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="h-full flex items-center justify-center text-slate-500">
               Draugu funkcija būs drīzumā
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Navigation Bar */}
      <nav className="h-20 bg-slate-950 border-t border-slate-900 flex items-center justify-center gap-12 z-50">
        <NavButton active={view === 'map'} onClick={() => setView('map')} icon={<MapIcon />} label="Karte" />
        <NavButton active={view === 'chats'} onClick={() => setView('chats')} icon={<MessageCircle />} label="Čati" />
        <NavButton active={view === 'friends'} onClick={() => setView('friends')} icon={<Users />} label="Draugi" />
      </nav>
    </div>
  );
}

// Sub-components

function NavButton({ active, onClick, icon, label }: { active: boolean, onClick: () => void, icon: React.ReactNode, label: string }) {
  return (
    <button 
      onClick={onClick}
      className={cn(
        "flex flex-col items-center gap-1 transition-all",
        active ? "text-blue-500 scale-110" : "text-slate-500 hover:text-slate-300"
      )}
    >
      {React.cloneElement(icon as React.ReactElement, { className: "w-6 h-6" })}
      <span className="text-[10px] font-bold uppercase tracking-wider">{label}</span>
      {active && <div className="w-1 h-1 bg-blue-500 rounded-full" />}
    </button>
  );
}

function ActivityForm({ position, userId, onClose }: { position: { lat: number, lng: number }, userId: string, onClose: () => void }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState<'sports' | 'entertainment' | 'culture' | 'other'>('sports');
  const [skill, setSkill] = useState<'beginner' | 'intermediate' | 'advanced'>('beginner');
  const [time, setTime] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !time) return;
    setLoading(true);
    try {
      const { addDoc, collection, serverTimestamp, db } = await import('./firebase');
      await addDoc(collection(db, 'activities'), {
        creatorId: userId,
        title,
        description,
        type,
        location: position,
        address: "Lokācija iestatīta", // TODO: Reverse geocode with Maps API
        time: new Date(time).toISOString(),
        skillLevel: skill,
        status: 'open',
        createdAt: serverTimestamp()
      });
      onClose();
    } catch (err) {
      console.error(err);
      alert("Kļūda saglabājot aktivitāti");
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div 
      initial={{ y: '100%' }}
      animate={{ y: 0 }}
      exit={{ y: '100%' }}
      className="absolute bottom-0 left-0 right-0 max-h-[90%] bg-slate-900 rounded-t-[32px] p-8 z-30 overflow-y-auto shadow-2xl border-t border-slate-700"
    >
      <div className="flex items-center justify-between mb-8">
        <h2 className="text-2xl font-black text-white">Jauns Linkup</h2>
        <button onClick={onClose} className="p-2 bg-slate-800 rounded-full text-white"><X /></button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="space-y-2">
          <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Ko darīsim?</label>
          <input 
            required
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder="Piemēram: Basketbols Grīziņkalnā" 
            className="w-full bg-slate-800 border-none rounded-2xl p-4 focus:ring-2 ring-blue-500 text-white"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Veids</label>
            <select 
              value={type} 
              onChange={e => setType(e.target.value as any)}
              className="w-full bg-slate-800 border-none rounded-2xl p-4 focus:ring-2 ring-blue-500 appearance-none text-white"
            >
              <option value="sports">Sports</option>
              <option value="entertainment">Izklaide</option>
              <option value="culture">Kultūra</option>
              <option value="other">Cits</option>
            </select>
          </div>
          <div className="space-y-2">
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Sākam plkst.</label>
            <input 
              required
              type="datetime-local"
              value={time}
              onChange={e => setTime(e.target.value)}
              className="w-full bg-slate-800 border-none rounded-2xl p-4 focus:ring-2 ring-blue-500 text-white"
            />
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Prasmju līmenis</label>
          <div className="grid grid-cols-3 gap-2">
            {(['beginner', 'intermediate', 'advanced'] as const).map(s => (
              <button
                key={s}
                type="button"
                onClick={() => setSkill(s)}
                className={cn(
                  "py-3 rounded-xl border-2 text-[10px] font-bold uppercase transition-all",
                  skill === s ? "border-blue-500 bg-blue-500/10 text-blue-400" : "border-slate-800 bg-slate-800/50 text-slate-500"
                )}
              >
                {s === 'beginner' ? 'Iesācējs' : s === 'intermediate' ? 'Vidējais' : 'Pro'}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Sīkāks apraksts (neobligāti)</label>
          <textarea 
            value={description}
            onChange={e => setDescription(e.target.value)}
            rows={3}
            placeholder="Nāc ar savu bumbu..." 
            className="w-full bg-slate-800 border-none rounded-2xl p-4 focus:ring-2 ring-blue-500 text-white"
          />
        </div>

        <button 
          disabled={loading}
          className="w-full bg-white text-black font-black py-5 rounded-2xl hover:bg-slate-200 transition-all flex items-center justify-center gap-2"
        >
          {loading ? 'Publicē...' : 'Publicēt Linkup'}
          <ChevronRight className="w-5 h-5" />
        </button>
      </form>
    </motion.div>
  );
}
