import React, { useState, useEffect } from 'react';
import {
  SkillCategory,
  WorkerProfile,
  Location,
  Booking
} from './types';
import { SKILL_CATEGORIES } from './constants';
import { Language, translations } from './translations';
import {
  useLocalStore,
  startOrGetChat,
  switchRole
} from './lib/local-store';
import MapView from './components/MapView';
import WorkerCard from './components/WorkerCard';
import JobBoard from './components/JobBoard';
import JobPostForm from './components/JobPostForm';
import ProfileDashboard from './components/ProfileDashboard';
import AILabour from './components/AILabour';
import ChatRoom from './components/ChatRoom';
import ChatList from './components/ChatList';
import BookingModal from './components/BookingModal';
import TrackingView from './components/TrackingView';
import { motion, AnimatePresence } from 'motion/react';
import { Toaster, toast } from 'sonner';
import {
  Map as MapIcon,
  List as ListIcon,
  Home,
  Briefcase,
  MessageSquare,
  User as UserIcon,
  Plus,
  Bell,
  ChevronRight,
  Bot
} from 'lucide-react';

const App: React.FC = () => {
  const [lang, setLang] = useState<Language>('en');
  const [activeTab, setActiveTab] = useState<'home' | 'jobs' | 'messages' | 'ai-labour' | 'profile'>('home');

  const [selectedSkill, setSelectedSkill] = useState<SkillCategory | null>(null);
  const [priceFilter, setPriceFilter] = useState<'all' | 'under200' | '200-300' | 'above300'>('all');
  const [viewType, setViewType] = useState<'map' | 'list'>('list');
  const [userLocation, setUserLocation] = useState<Location>({ lat: 28.6139, lng: 77.2090 });
  const [showJobForm, setShowJobForm] = useState(false);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [bookingWorker, setBookingWorker] = useState<WorkerProfile | null>(null);
  const [showTracking, setShowTracking] = useState(false);
  const [notifiedWorkers, setNotifiedWorkers] = useState<Set<string>>(new Set());

  const store = useLocalStore();
  const { profile, workers, jobs, bookings } = store;

  const t = translations[lang];

  useEffect(() => {
    if (navigator.geolocation) {
      const watchId = navigator.geolocation.watchPosition(
        (pos) => {
          setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        },
        (err) => console.warn('Geolocation warning:', err.message),
        { enableHighAccuracy: true }
      );
      return () => navigator.geolocation.clearWatch(watchId);
    }
  }, []);

  const openJobs = jobs.filter((j) => j.status === 'open');
  const myOpenJobs = openJobs.filter((j) => j.customerId === profile.uid);

  const activeBooking: Booking | null =
    bookings.find(
      (b) =>
        b.customerId === profile.uid &&
        ['confirmed', 'arriving', 'in-progress'].includes(b.status)
    ) || null;

  const calculateDistance = (l1: Location, l2: Location) => {
    const R = 6371;
    const dLat = ((l2.lat - l1.lat) * Math.PI) / 180;
    const dLon = ((l2.lng - l1.lng) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((l1.lat * Math.PI) / 180) *
        Math.cos((l2.lat * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  };

  // Notify customer if a worker matches their newly posted open job
  useEffect(() => {
    if (profile.role !== 'customer' || myOpenJobs.length === 0 || workers.length === 0) return;

    workers.forEach((worker) => {
      if (!worker.isAvailable || notifiedWorkers.has(worker.id)) return;

      const matchingJob = myOpenJobs.find(
        (job) =>
          job.skillRequired === worker.skill &&
          calculateDistance(job.location || userLocation, worker.location) <= 5
      );

      if (matchingJob) {
        toast.info('Worker Available Nearby!', {
          description: `${worker.name} is available for your "${matchingJob.title}" job.`,
          duration: 8000,
          action: {
            label: 'Chat Now',
            onClick: () => handleStartChat(worker.id),
          },
        });
        setNotifiedWorkers((prev) => new Set(prev).add(worker.id));
      }
    });
  }, [workers, myOpenJobs, profile.role, userLocation]);

  const availableWorkers = workers.filter((w) => w.isAvailable);

  const filteredWorkers = availableWorkers
    .filter((w) => !selectedSkill || w.skill === selectedSkill)
    .filter((w) => {
      const rate = w.hourlyRate || 250;
      if (priceFilter === 'under200') return rate < 200;
      if (priceFilter === '200-300') return rate >= 200 && rate <= 300;
      if (priceFilter === 'above300') return rate > 300;
      return true;
    })
    .map((w) => ({
      ...w,
      distance: calculateDistance(userLocation, w.location),
    }))
    .sort((a, b) => (a.distance || 0) - (b.distance || 0)) as (WorkerProfile & { distance: number })[];

  const handleStartChat = (otherUserId: string) => {
    if (!otherUserId) return;
    const chatId = startOrGetChat(otherUserId);
    setActiveChatId(chatId);
    setActiveTab('messages');
  };

  const LanguageSwitcher = () => (
    <div className="flex p-1 bg-gray-100 rounded-full w-fit backdrop-blur-sm border border-white/50 shadow-sm">
      {(['en', 'hi', 'mr'] as Language[]).map((l) => (
        <button
          key={l}
          onClick={() => setLang(l)}
          className={`px-3 py-1 rounded-full text-[10px] font-bold tracking-wider uppercase transition-all duration-300 ${
            lang === l ? 'bg-white text-[#FF6A00] shadow-sm' : 'text-gray-400 hover:text-gray-600'
          }`}
        >
          {l === 'en' ? 'EN' : l === 'hi' ? 'HI' : 'MR'}
        </button>
      ))}
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <AnimatePresence mode="wait">
        {activeTab === 'home' && (
          <motion.div
            key="home"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex-1 flex flex-col"
          >
            <header className="px-6 py-5 bg-white border-b border-slate-100 flex items-center justify-between sticky top-0 z-20">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-[#FF6A00] rounded-xl flex items-center justify-center text-white font-black">
                  {t.appName[0]}
                </div>
                <div>
                  <h1 className="text-xl font-black text-slate-900 leading-none">{t.appName}</h1>
                  <button
                    onClick={() => switchRole(profile.role === 'customer' ? 'worker' : 'customer')}
                    className="text-[10px] font-bold text-[#FF6A00] uppercase tracking-widest mt-1 hover:underline"
                  >
                    {profile.role === 'customer' ? 'Customer Mode • Switch' : 'Worker Mode • Switch'}
                  </button>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <div className="hidden sm:block">
                  <LanguageSwitcher />
                </div>
                <button
                  onClick={() => setViewType(viewType === 'map' ? 'list' : 'map')}
                  className="p-3 bg-slate-50 text-slate-600 rounded-2xl hover:bg-slate-100 transition-colors"
                >
                  {viewType === 'map' ? <ListIcon size={20} /> : <MapIcon size={20} />}
                </button>
                <button
                  onClick={() =>
                    toast.info(
                      activeBooking
                        ? `${activeBooking.workerName} is arriving in ${activeBooking.estimatedArrivalTime || '8 mins'}.`
                        : 'No new notifications.'
                    )
                  }
                  className="p-3 bg-slate-50 text-slate-600 rounded-2xl hover:bg-slate-100 transition-colors relative"
                >
                  <Bell size={20} />
                  {activeBooking && (
                    <span className="absolute top-2 right-2 w-2 h-2 bg-red-500 rounded-full border-2 border-white" />
                  )}
                </button>
              </div>
            </header>

            <div className="flex-1 overflow-y-auto">
              {viewType === 'map' ? (
                <div className="h-[calc(100vh-160px)] p-4 relative">
                  <MapView
                    center={userLocation}
                    workers={filteredWorkers}
                    jobs={openJobs}
                    onWorkerClick={(w) => handleStartChat(w.id)}
                    onJobClick={() => setActiveTab('jobs')}
                  />

                  {/* Map Legend */}
                  <div className="absolute top-8 left-8 bg-white/90 backdrop-blur-md p-3 rounded-2xl shadow-xl border border-white/50 z-[1000] space-y-2">
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 bg-blue-500 rounded-full" />
                      <span className="text-[10px] font-bold text-slate-600 uppercase tracking-widest">You</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 bg-orange-600 rounded-full" />
                      <span className="text-[10px] font-bold text-slate-600 uppercase tracking-widest">Experts</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 bg-slate-900 rounded-full flex items-center justify-center text-[6px]">💼</div>
                      <span className="text-[10px] font-bold text-slate-600 uppercase tracking-widest">Jobs</span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-6 space-y-6">
                  {activeBooking && (
                    <motion.div
                      initial={{ opacity: 0, y: -20 }}
                      animate={{ opacity: 1, y: 0 }}
                      onClick={() => setShowTracking(true)}
                      className="bg-slate-900 p-5 rounded-[28px] shadow-xl shadow-slate-200 flex items-center justify-between cursor-pointer group overflow-hidden relative"
                    >
                      <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full -mr-16 -mt-16 transition-transform group-hover:scale-110" />
                      <div className="flex items-center gap-4 relative z-10">
                        <div className="w-12 h-12 rounded-2xl bg-white/10 flex items-center justify-center">
                          <motion.div
                            animate={{ rotate: [0, 10, -10, 0] }}
                            transition={{ repeat: Infinity, duration: 2 }}
                          >
                            <MapIcon className="text-emerald-400" size={24} />
                          </motion.div>
                        </div>
                        <div>
                          <div className="text-[10px] font-bold text-white/50 uppercase tracking-widest">Active Booking</div>
                          <div className="font-black text-white text-sm">{activeBooking.workerName} is on the way</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 relative z-10">
                        <div className="text-right">
                          <div className="text-lg font-black text-white">{activeBooking.estimatedArrivalTime || '8m'}</div>
                          <div className="text-[8px] font-bold text-white/30 uppercase tracking-widest">Away</div>
                        </div>
                        <ChevronRight className="text-white/30" size={20} />
                      </div>
                    </motion.div>
                  )}

                  <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
                    <motion.button
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={() => setSelectedSkill(null)}
                      className={`px-6 py-3 rounded-2xl text-sm font-bold whitespace-nowrap transition-all ${
                        !selectedSkill ? 'bg-[#FF6A00] text-white shadow-lg shadow-orange-200' : 'bg-white text-slate-500 border border-slate-100'
                      }`}
                    >
                      All Experts
                    </motion.button>
                    {SKILL_CATEGORIES.map((skill) => (
                      <motion.button
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        key={skill.name}
                        onClick={() => setSelectedSkill(skill.name)}
                        className={`flex items-center gap-3 px-6 py-3 rounded-2xl text-sm font-bold whitespace-nowrap transition-all ${
                          selectedSkill === skill.name
                            ? 'bg-[#FF6A00] text-white shadow-lg shadow-orange-200'
                            : 'bg-white text-slate-600 border border-slate-100 hover:border-slate-200'
                        }`}
                      >
                        <span className={selectedSkill === skill.name ? 'text-white' : 'text-[#FF6A00]'}>
                          {React.cloneElement(skill.icon as React.ReactElement<any>, { size: 18 })}
                        </span>
                        {skill.name}
                      </motion.button>
                    ))}
                  </div>

                  {/* Price Range Filter */}
                  <div className="space-y-2 mt-1">
                    <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-1">
                      {t.budgetFilter || 'Budget (per hr)'}
                    </div>
                    <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
                      {[
                        { id: 'all', label: t.budgetAll },
                        { id: 'under200', label: t.budgetUnder200 },
                        { id: '200-300', label: t.budget200To300 },
                        { id: 'above300', label: t.budgetAbove300 }
                      ].map((item) => (
                        <motion.button
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.95 }}
                          key={item.id}
                          onClick={() => setPriceFilter(item.id as any)}
                          className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                            priceFilter === item.id
                              ? 'bg-slate-900 text-white shadow-md'
                              : 'bg-white text-slate-600 border border-slate-100 hover:border-slate-200'
                          }`}
                        >
                          {item.label}
                        </motion.button>
                      ))}
                    </div>
                  </div>

                  <motion.div
                    initial="hidden"
                    animate="visible"
                    variants={{
                      visible: {
                        transition: {
                          staggerChildren: 0.1
                        }
                      }
                    }}
                    className="grid gap-4"
                  >
                    {filteredWorkers.map((worker) => (
                      <motion.div
                        key={worker.id}
                        variants={{
                          hidden: { opacity: 0, y: 20 },
                          visible: { opacity: 1, y: 0 }
                        }}
                      >
                        <WorkerCard
                          worker={worker}
                          onCallInitiated={() => handleStartChat(worker.id)}
                          onBookClick={(w) => setBookingWorker(w)}
                        />
                      </motion.div>
                    ))}
                  </motion.div>
                </div>
              )}
            </div>

            {profile.role === 'customer' && (
              <button
                onClick={() => setShowJobForm(true)}
                className="fixed bottom-24 right-6 w-16 h-16 bg-slate-900 text-white rounded-full shadow-2xl flex items-center justify-center hover:scale-110 active:scale-95 transition-all z-30"
              >
                <Plus size={32} />
              </button>
            )}
          </motion.div>
        )}

        {activeTab === 'jobs' && (
          <motion.div
            key="jobs"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="flex-1 p-6 overflow-y-auto"
          >
            <h2 className="text-3xl font-black text-slate-900 mb-6">{t.jobBoard}</h2>
            <JobBoard userLocation={userLocation} onSelectJob={(job) => handleStartChat(job.customerId)} />
          </motion.div>
        )}

        {activeTab === 'messages' && (
          <motion.div
            key="messages"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="flex-1 h-full"
          >
            {activeChatId ? (
              <ChatRoom chatId={activeChatId} onBack={() => setActiveChatId(null)} />
            ) : (
              <div className="flex flex-col h-full">
                <header className="px-6 py-6 bg-white border-b border-slate-100 flex items-center justify-between sticky top-0 z-20">
                  <h2 className="text-2xl font-black text-slate-900">{t.messages}</h2>
                </header>
                <div className="flex-1 overflow-y-auto">
                  <ChatList onChatSelect={setActiveChatId} />
                </div>
              </div>
            )}
          </motion.div>
        )}

        {activeTab === 'ai-labour' && (
          <motion.div
            key="ai-labour"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="flex-1 h-full"
          >
            <AILabour />
          </motion.div>
        )}

        {activeTab === 'profile' && (
          <motion.div
            key="profile"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="flex-1 p-6 overflow-y-auto"
          >
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-3xl font-black text-slate-900">{t.profile}</h2>
              <LanguageSwitcher />
            </div>
            <ProfileDashboard
              role={profile.role}
              onOpenChat={(chatId) => {
                setActiveChatId(chatId);
                setActiveTab('messages');
              }}
              onBookWorker={setBookingWorker}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom Navigation */}
      <nav className="bg-white border-t border-slate-100 px-8 py-4 flex justify-between items-center sticky bottom-0 z-40">
        <button
          onClick={() => setActiveTab('home')}
          className={`flex flex-col items-center gap-1 transition-all ${activeTab === 'home' ? 'text-[#FF6A00]' : 'text-slate-300'}`}
        >
          <Home size={24} className={activeTab === 'home' ? 'fill-current' : ''} />
          <span className="text-[10px] font-black uppercase tracking-widest">Home</span>
        </button>
        <button
          onClick={() => setActiveTab('jobs')}
          className={`flex flex-col items-center gap-1 transition-all ${activeTab === 'jobs' ? 'text-[#FF6A00]' : 'text-slate-300'}`}
        >
          <Briefcase size={24} className={activeTab === 'jobs' ? 'fill-current' : ''} />
          <span className="text-[10px] font-black uppercase tracking-widest">Jobs</span>
        </button>
        <button
          onClick={() => setActiveTab('messages')}
          className={`flex flex-col items-center gap-1 transition-all ${activeTab === 'messages' ? 'text-[#FF6A00]' : 'text-slate-300'}`}
        >
          <MessageSquare size={24} className={activeTab === 'messages' ? 'fill-current' : ''} />
          <span className="text-[10px] font-black uppercase tracking-widest">Chat</span>
        </button>
        <button
          onClick={() => setActiveTab('ai-labour')}
          className={`flex flex-col items-center gap-1 transition-all ${activeTab === 'ai-labour' ? 'text-[#FF6A00]' : 'text-slate-300'}`}
        >
          <Bot size={24} className={activeTab === 'ai-labour' ? 'fill-current' : ''} />
          <span className="text-[10px] font-black uppercase tracking-widest">{t.aiLabour}</span>
        </button>
        <button
          onClick={() => setActiveTab('profile')}
          className={`flex flex-col items-center gap-1 transition-all ${activeTab === 'profile' ? 'text-[#FF6A00]' : 'text-slate-300'}`}
        >
          <UserIcon size={24} className={activeTab === 'profile' ? 'fill-current' : ''} />
          <span className="text-[10px] font-black uppercase tracking-widest">Me</span>
        </button>
      </nav>

      {/* Modals */}
      {showJobForm && (
        <JobPostForm
          onClose={() => setShowJobForm(false)}
          userLocation={userLocation}
        />
      )}

      {bookingWorker && (
        <BookingModal
          worker={bookingWorker}
          onClose={() => setBookingWorker(null)}
        />
      )}

      <AnimatePresence>
        {showTracking && activeBooking && (
          <TrackingView
            booking={activeBooking}
            onClose={() => setShowTracking(false)}
            onCancel={() => setShowTracking(false)}
          />
        )}
      </AnimatePresence>
      <Toaster position="top-center" richColors closeButton />
    </div>
  );
};

export default App;
