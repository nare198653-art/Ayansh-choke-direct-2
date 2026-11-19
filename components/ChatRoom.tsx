import React, { useState, useEffect, useRef } from 'react';
import {
  useLocalStore,
  sendChatMessage,
  markChatAsRead,
  getParticipantInfo
} from '../lib/local-store';
import { motion } from 'motion/react';
import {
  Send,
  ChevronLeft,
  MoreVertical,
  User,
  Phone,
  Video,
  Mic,
  VideoOff,
  PhoneOff,
  Check,
  CheckCheck
} from 'lucide-react';
import { safeFormat } from '../lib/date-utils';

interface ChatRoomProps {
  chatId: string;
  onBack: () => void;
}

const ChatRoom: React.FC<ChatRoomProps> = ({ chatId, onBack }) => {
  const [newMessage, setNewMessage] = useState('');
  const [calling, setCalling] = useState<'audio' | 'video' | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const store = useLocalStore();
  const messages = store.messages[chatId] || [];
  const currentChat = store.chats.find((c) => c.id === chatId);
  const otherId = currentChat?.participants.find((id) => id !== store.profile.uid) || '';
  const otherUser = otherId ? getParticipantInfo(otherId) : null;

  useEffect(() => {
    markChatAsRead(chatId);
    setTimeout(() => {
      scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 80);
  }, [chatId, messages.length]);

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim()) return;
    sendChatMessage(chatId, newMessage.trim());
    setNewMessage('');
  };

  return (
    <div className="flex flex-col h-screen bg-slate-50">
      <header className="bg-white px-6 py-4 flex items-center justify-between border-b border-slate-100 shadow-sm z-10">
        <div className="flex items-center gap-4">
          <button onClick={onBack} className="p-2 hover:bg-slate-50 rounded-full transition-colors text-slate-400">
            <ChevronLeft size={24} />
          </button>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center overflow-hidden">
              {otherUser?.photo ? (
                <img src={otherUser.photo} alt={otherUser.name} className="w-full h-full object-cover" />
              ) : (
                <User className="text-slate-400" size={20} />
              )}
            </div>
            <div>
              <h3 className="font-black text-slate-900">{otherUser?.name || 'Worker'}</h3>
              <p className="text-[10px] font-bold text-emerald-500 uppercase tracking-widest">Online Now</p>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setCalling('audio')}
            className="p-3 bg-slate-50 text-slate-600 rounded-2xl hover:bg-slate-100 transition-colors"
          >
            <Phone size={20} />
          </button>
          <button
            onClick={() => setCalling('video')}
            className="p-3 bg-slate-50 text-slate-600 rounded-2xl hover:bg-slate-100 transition-colors"
          >
            <Video size={20} />
          </button>
          <button className="p-3 bg-slate-50 text-slate-600 rounded-2xl hover:bg-slate-100 transition-colors">
            <MoreVertical size={20} />
          </button>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-6 space-y-4">
        {messages.map((msg, index) => {
          const isMe = msg.senderId === store.profile.uid;
          const showTimestamp =
            index === 0 ||
            Number(msg.createdAt) - Number(messages[index - 1].createdAt) > 300000;

          return (
            <div key={msg.id} className="space-y-2">
              {showTimestamp && msg.createdAt && (
                <div className="flex justify-center my-4">
                  <span className="text-[10px] font-bold text-slate-400 bg-slate-100 px-3 py-1 rounded-full uppercase tracking-widest">
                    {safeFormat(msg.createdAt, 'hh:mm a')}
                  </span>
                </div>
              )}
              <motion.div
                initial={{ opacity: 0, y: 10, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.2 }}
                className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}
              >
                <div className="max-w-[80%] space-y-1">
                  <div
                    className={`px-5 py-3 rounded-[24px] text-sm font-medium shadow-sm relative ${
                      isMe
                        ? 'bg-slate-900 text-white rounded-tr-none'
                        : 'bg-white text-slate-900 rounded-tl-none border border-slate-100'
                    }`}
                  >
                    {msg.text}
                  </div>
                  {isMe && (
                    <div className="flex justify-end pr-2">
                      {msg.read ? (
                        <CheckCheck size={14} className="text-emerald-500" />
                      ) : (
                        <Check size={14} className="text-slate-300" />
                      )}
                    </div>
                  )}
                </div>
              </motion.div>
            </div>
          );
        })}

        <div ref={scrollRef} />
      </div>

      <div className="p-6 bg-white border-t border-slate-100">
        <form onSubmit={handleSendMessage} className="flex gap-3">
          <input
            type="text"
            placeholder="Type your message..."
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            className="flex-1 px-6 py-4 bg-slate-50 border-none rounded-[24px] focus:ring-2 focus:ring-[#FF6A00]/20 transition-all"
          />
          <button
            type="submit"
            className="p-4 bg-[#FF6A00] text-white rounded-[24px] shadow-lg shadow-orange-200 hover:scale-105 active:scale-95 transition-all"
          >
            <Send size={24} />
          </button>
        </form>
      </div>

      {/* Calling Overlay */}
      {calling && (
        <div className="fixed inset-0 z-[100] bg-slate-900 flex flex-col items-center justify-between p-12 text-center animate-in fade-in duration-300">
          <div className="pt-12">
            <div className="w-32 h-32 rounded-[40px] bg-slate-800 overflow-hidden border-4 border-white/10 mx-auto mb-8 shadow-2xl">
              {otherUser?.photo ? (
                <img src={otherUser.photo} alt={otherUser.name} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-slate-500">
                  <User size={64} />
                </div>
              )}
            </div>
            <h2 className="text-3xl font-black text-white mb-2">{otherUser?.name || 'User'}</h2>
            <p className="text-emerald-500 font-bold uppercase tracking-widest text-sm animate-pulse">
              {calling === 'audio' ? 'Voice Calling...' : 'Video Calling...'}
            </p>
          </div>

          {calling === 'video' && (
            <div className="flex-1 w-full max-w-sm rounded-[32px] bg-slate-800/50 my-12 relative overflow-hidden border border-white/5">
              <div className="absolute inset-0 flex items-center justify-center">
                <VideoOff size={64} className="text-slate-700" />
              </div>
              <div className="absolute bottom-6 right-6 w-32 h-44 bg-slate-700 rounded-2xl border-2 border-white/10 shadow-xl" />
            </div>
          )}

          <div className="flex items-center gap-8 pb-12">
            <button className="w-16 h-16 rounded-full bg-slate-800 text-white flex items-center justify-center hover:bg-slate-700 transition-colors">
              <Mic size={24} />
            </button>
            <button
              onClick={() => setCalling(null)}
              className="w-20 h-20 rounded-full bg-red-500 text-white flex items-center justify-center shadow-2xl shadow-red-500/20 hover:bg-red-600 transition-all active:scale-90"
            >
              <PhoneOff size={32} />
            </button>
            <button className="w-16 h-16 rounded-full bg-slate-800 text-white flex items-center justify-center hover:bg-slate-700 transition-colors">
              <VideoOff size={24} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default ChatRoom;
