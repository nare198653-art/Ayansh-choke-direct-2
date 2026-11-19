import { useState, useEffect } from 'react';
import {
  UserRole,
  SkillCategory,
  WorkerProfile,
  Location,
  Job,
  Chat,
  Message,
  Booking,
  Review
} from '../types';
import { MOCK_WORKERS, MOCK_JOBS } from '../constants';

export interface LocalUserProfile {
  uid: string;
  name: string;
  phone: string;
  photo: string;
  role: UserRole;
  skill: SkillCategory;
  experience: number;
  hourlyRate: number;
  isAvailable: boolean;
  verifiedStatus: boolean;
  rating: number;
  totalReviews: number;
  location: Location;
  createdAt: number;
}

export interface LocalStoreState {
  profile: LocalUserProfile;
  workers: WorkerProfile[];
  jobs: Job[];
  bookings: Booking[];
  chats: Chat[];
  messages: Record<string, Message[]>;
  reviews: Review[];
}

const STORAGE_KEY = 'chowkdirect_local_store_v1';
const STORE_EVENT = 'chowkdirect-store-updated';

export const LOCAL_USER_ID = 'local-user';

const createDefaultState = (): LocalStoreState => ({
  profile: {
    uid: LOCAL_USER_ID,
    name: 'Aarav Sharma',
    phone: '9876501234',
    photo: 'https://i.pravatar.cc/150?u=local-user',
    role: 'customer',
    skill: 'Electrician',
    experience: 4,
    hourlyRate: 250,
    isAvailable: true,
    verifiedStatus: true,
    rating: 4.9,
    totalReviews: 12,
    location: { lat: 28.6139, lng: 77.2090 },
    createdAt: Date.now(),
  },
  workers: MOCK_WORKERS.map((w) => ({ ...w, skill: w.skill as SkillCategory })),
  jobs: MOCK_JOBS.map((j) => ({ ...j })),
  bookings: [],
  chats: [],
  messages: {},
  reviews: [],
});

export function getStore(): LocalStoreState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        ...createDefaultState(),
        ...parsed,
        profile: {
          ...createDefaultState().profile,
          ...(parsed.profile || {}),
        },
      };
    }
  } catch (err) {
    console.warn('Failed to read local store:', err);
  }
  const initial = createDefaultState();
  saveStore(initial);
  return initial;
}

function saveStore(state: LocalStoreState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.warn('Failed to persist local store:', err);
  }
  window.dispatchEvent(new CustomEvent(STORE_EVENT));
}

export function useLocalStore(): LocalStoreState {
  const [state, setState] = useState<LocalStoreState>(() => getStore());

  useEffect(() => {
    const handleUpdate = () => {
      setState(getStore());
    };
    window.addEventListener(STORE_EVENT, handleUpdate);
    window.addEventListener('storage', handleUpdate);
    return () => {
      window.removeEventListener(STORE_EVENT, handleUpdate);
      window.removeEventListener('storage', handleUpdate);
    };
  }, []);

  return state;
}

export function updateProfile(updates: Partial<LocalUserProfile>) {
  const store = getStore();
  store.profile = { ...store.profile, ...updates };
  saveStore(store);
}

export function switchRole(role: UserRole) {
  const store = getStore();
  store.profile = {
    ...store.profile,
    role,
    isAvailable: role === 'worker' ? true : store.profile.isAvailable,
  };
  saveStore(store);
}

export function addJob(jobInput: {
  title: string;
  description: string;
  skillRequired: SkillCategory;
  pay: number;
  location: Location;
}) {
  const store = getStore();
  const newJob: Job = {
    id: `job_${Date.now()}`,
    customerId: store.profile.uid,
    title: jobInput.title,
    description: jobInput.description,
    skillRequired: jobInput.skillRequired,
    pay: jobInput.pay,
    location: jobInput.location,
    status: 'open',
    createdAt: Date.now(),
  };
  store.jobs = [newJob, ...store.jobs];
  saveStore(store);
  return newJob;
}

export function addBooking(bookingInput: {
  worker: WorkerProfile;
  date: string;
  timeSlot: string;
  customerLocation?: Location;
}) {
  const store = getStore();
  const newBooking: Booking = {
    id: `booking_${Date.now()}`,
    customerId: store.profile.uid,
    customerName: store.profile.name,
    workerId: bookingInput.worker.id,
    workerName: bookingInput.worker.name,
    workerPhoto: bookingInput.worker.photo,
    workerSkill: bookingInput.worker.skill,
    workerRating: bookingInput.worker.rating,
    date: bookingInput.date,
    timeSlot: bookingInput.timeSlot,
    status: 'confirmed',
    otp: Math.floor(1000 + Math.random() * 9000).toString(),
    estimatedArrivalTime: '8 mins',
    workerLocation: bookingInput.worker.location,
    customerLocation: bookingInput.customerLocation || store.profile.location,
    createdAt: Date.now(),
  };
  store.bookings = [newBooking, ...store.bookings];
  saveStore(store);
  return newBooking;
}

export function updateBookingStatus(
  bookingId: string,
  status: Booking['status']
) {
  const store = getStore();
  store.bookings = store.bookings.map((b) =>
    b.id === bookingId ? { ...b, status } : b
  );
  saveStore(store);
}

export function addReview(input: {
  bookingId: string;
  workerId: string;
  rating: number;
  comment: string;
}) {
  const store = getStore();
  const newReview: Review = {
    id: `rev_${Date.now()}`,
    bookingId: input.bookingId,
    workerId: input.workerId,
    customerId: store.profile.uid,
    customerName: store.profile.name,
    rating: input.rating,
    comment: input.comment,
    createdAt: Date.now(),
  };
  store.reviews = [newReview, ...store.reviews];
  store.bookings = store.bookings.map((b) =>
    b.id === input.bookingId ? { ...b, reviewed: true } : b
  );
  store.workers = store.workers.map((w) => {
    if (w.id !== input.workerId) return w;
    const total = w.totalReviews || 0;
    const nextTotal = total + 1;
    const nextRating = Number(
      (((w.rating || 5) * total + input.rating) / nextTotal).toFixed(1)
    );
    return { ...w, rating: nextRating, totalReviews: nextTotal };
  });
  saveStore(store);
  return newReview;
}

export function startOrGetChat(otherUserId: string): string {
  const store = getStore();
  const chatId = [store.profile.uid, otherUserId].sort().join('_');
  const existing = store.chats.find((c) => c.id === chatId);
  if (!existing) {
    const newChat: Chat = {
      id: chatId,
      participants: [store.profile.uid, otherUserId],
      updatedAt: Date.now(),
    };
    store.chats = [newChat, ...store.chats];
    if (!store.messages[chatId]) {
      store.messages[chatId] = [];
    }
    saveStore(store);
  }
  return chatId;
}

export function sendChatMessage(chatId: string, text: string) {
  const store = getStore();
  const msg: Message = {
    id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    chatId,
    senderId: store.profile.uid,
    text,
    read: true,
    createdAt: Date.now(),
  };
  const existingMsgs = store.messages[chatId] || [];
  store.messages[chatId] = [...existingMsgs, msg];
  store.chats = store.chats
    .map((c) =>
      c.id === chatId
        ? {
            ...c,
            lastMessage: text,
            lastMessageSenderId: store.profile.uid,
            lastMessageRead: true,
            updatedAt: Date.now(),
          }
        : c
    )
    .sort((a, b) => (Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0));
  saveStore(store);
}

export function markChatAsRead(chatId: string) {
  const store = getStore();
  const msgs = store.messages[chatId];
  if (!msgs) return;
  let changed = false;
  store.messages[chatId] = msgs.map((m) => {
    if (m.senderId !== store.profile.uid && !m.read) {
      changed = true;
      return { ...m, read: true };
    }
    return m;
  });
  store.chats = store.chats.map((c) => {
    if (c.id === chatId && c.lastMessageRead === false && c.lastMessageSenderId !== store.profile.uid) {
      changed = true;
      return { ...c, lastMessageRead: true };
    }
    return c;
  });
  if (changed) {
    saveStore(store);
  }
}

export function getParticipantInfo(otherUserId: string) {
  const store = getStore();
  const worker = store.workers.find((w) => w.id === otherUserId);
  if (worker) {
    return {
      id: worker.id,
      name: worker.name,
      photo: worker.photo,
      skill: worker.skill,
      phone: worker.phone,
    };
  }
  return {
    id: otherUserId,
    name: otherUserId.startsWith('u') ? `Customer #${otherUserId.slice(1)}` : 'Local User',
    photo: `https://i.pravatar.cc/150?u=${otherUserId}`,
    skill: 'Community Member',
    phone: '',
  };
}

export function seedDemoData() {
  const store = getStore();
  const existingWorkerIds = new Set(store.workers.map((w) => w.id));
  MOCK_WORKERS.forEach((w) => {
    if (!existingWorkerIds.has(w.id)) {
      store.workers.push({ ...w, skill: w.skill as SkillCategory });
    }
  });
  const existingJobIds = new Set(store.jobs.map((j) => j.id));
  MOCK_JOBS.forEach((j) => {
    if (!existingJobIds.has(j.id)) {
      store.jobs.push({ ...j });
    }
  });
  saveStore(store);
}
