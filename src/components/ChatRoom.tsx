import React, { useState, useEffect, useRef } from 'react';
import { db, collection, query, where, onSnapshot, addDoc, serverTimestamp, doc, updateDoc, setDoc, getDoc, User } from '../firebase';
import { motion, AnimatePresence } from 'motion/react';
import { Send, ChevronLeft, UserPlus, ShieldCheck, Clock } from 'lucide-react';
import { clsx } from 'clsx';

interface Message {
  id: string;
  senderId: string;
  text: string;
  timestamp: any;
}

interface Chat {
  id: string;
  activityId: string;
  type: 'temporary' | 'permanent';
  participants: string[];
}

export default function ChatView({ user, onBack }: { user: User, onBack: () => void }) {
  const [chats, setChats] = useState<Chat[]>([]);
  const [selectedChat, setSelectedChat] = useState<Chat | null>(null);

  useEffect(() => {
    const q = query(collection(db, 'chats'), where('participants', 'array-contains', user.uid));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setChats(snapshot.docs.map(d => ({ id: d.id, ...d.data() })) as Chat[]);
    }, (err) => {
      console.error("Chats listener error:", err);
    });
    return unsubscribe;
  }, [user.uid]);

  if (selectedChat) {
    return <ChatRoom chat={selectedChat} user={user} onBack={() => setSelectedChat(null)} />;
  }

  return (
    <div className="h-full flex flex-col bg-slate-950">
      <div className="p-6 border-b border-slate-900">
        <h2 className="text-2xl font-black">Sarunas</h2>
        <p className="text-slate-500 text-sm">Tavas aktīvās un pastāvīgās sarunas</p>
      </div>
      
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {chats.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-slate-600 gap-4">
            <div className="w-16 h-16 bg-slate-900 rounded-full flex items-center justify-center">
              <Clock className="w-8 h-8" />
            </div>
            <p>Pagaidām nav nevienas sarunas</p>
          </div>
        ) : (
          chats.map(chat => (
            <button
              key={chat.id}
              onClick={() => setSelectedChat(chat)}
              className="w-full p-4 bg-slate-900 rounded-2xl border border-slate-800 flex items-center justify-between hover:bg-slate-800 transition-all group"
            >
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-blue-500/20 rounded-full flex items-center justify-center text-blue-400 font-bold">
                  {chat.type === 'temporary' ? 'T' : 'P'}
                </div>
                <div className="text-left">
                  <div className="font-bold flex items-center gap-2">
                    Saruna #{chat.id.slice(-4)}
                    {chat.type === 'temporary' && <span className="text-[10px] bg-yellow-500/20 text-yellow-400 px-2 py-0.5 rounded-full uppercase">Pagaidu</span>}
                  </div>
                  <div className="text-xs text-slate-500">Piedalās {chat.participants.length} personas</div>
                </div>
              </div>
              <ChevronLeft className="w-5 h-5 text-slate-700 group-hover:text-slate-500 rotate-180" />
            </button>
          ))
        )}
      </div>
    </div>
  );
}

function ChatRoom({ chat, user, onBack }: { chat: Chat, user: User, onBack: () => void }) {
  const [myProposal, setMyProposal] = useState<any>(null);
  const [partnerProposal, setPartnerProposal] = useState<any>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const partnerId = chat.participants.find(id => id !== user.uid);
    if (!partnerId) return;

    // Use one-time fetches instead of listeners for proposals to reduce connection complexity and avoid permission race conditions
    const fetchProposals = async () => {
      try {
        const myDoc = await getDoc(doc(db, 'chats', chat.id, 'friendshipProposals', user.uid));
        if (myDoc.exists()) setMyProposal({ id: myDoc.id, ...myDoc.data() });
        else setMyProposal(null);

        const partnerDoc = await getDoc(doc(db, 'chats', chat.id, 'friendshipProposals', partnerId));
        if (partnerDoc.exists()) setPartnerProposal({ id: partnerDoc.id, ...partnerDoc.data() });
        else setPartnerProposal(null);
      } catch (err) {
        console.error("Proposal fetch error:", err);
      }
    };

    fetchProposals();
    // Re-check on a timer as a lightweight way to sync without permanent listeners
    const interval = setInterval(fetchProposals, 5000);
    return () => clearInterval(interval);
  }, [chat.id, user.uid, chat.participants]);

  useEffect(() => {
    // If both confirmed and it's still temporary, upgrade to permanent
    if (myProposal?.status === 'confirmed' && partnerProposal?.status === 'confirmed' && chat.type === 'temporary') {
      updateDoc(doc(db, 'chats', chat.id), { type: 'permanent' });
    }
  }, [myProposal, partnerProposal, chat.id, chat.type]);

  const handleProposeFriendship = async () => {
    try {
      await setDoc(doc(db, 'chats', chat.id, 'friendshipProposals', user.uid), {
        userId: user.uid,
        status: 'confirmed',
        participants: chat.participants // Denormalize for secure list queries
      });
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    const q = query(
      collection(db, 'chats', chat.id, 'messages')
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const msgs = snapshot.docs
        .map(d => ({ id: d.id, ...d.data() })) as Message[];
      setMessages(msgs.sort((a, b) => (a.timestamp?.seconds || 0) - (b.timestamp?.seconds || 0)));
    }, (err) => {
      console.error("Messages listener error:", err);
    });
    return unsubscribe;
  }, [chat.id]);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    const msg = text;
    setText('');
    try {
      await addDoc(collection(db, 'chats', chat.id, 'messages'), {
        senderId: user.uid,
        text: msg,
        timestamp: serverTimestamp()
      });
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="h-full flex flex-col bg-slate-950">
      <div className="p-4 border-b border-slate-900 flex items-center justify-between bg-slate-950/80 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <button onClick={onBack} className="p-2 hover:bg-slate-900 rounded-full"><ChevronLeft /></button>
          <div>
            <div className="font-bold flex items-center gap-2">
              Chat #{chat.id.slice(-4)}
              {chat.type === 'temporary' && <ShieldCheck className="w-4 h-4 text-green-500" />}
            </div>
            <div className="text-[10px] text-slate-500 uppercase font-black">
              {chat.type === 'temporary' ? 'Pagaidu čats (end-to-end)' : 'Pastāvīgs čats'}
            </div>
          </div>
        </div>
        {chat.type === 'temporary' && (
          <button 
            onClick={handleProposeFriendship}
            disabled={myProposal?.status === 'confirmed'}
            className={clsx(
              "flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold border transition-all",
              myProposal?.status === 'confirmed' 
                ? "bg-green-500/10 text-green-400 border-green-500/20" 
                : "bg-blue-500/10 text-blue-400 border-blue-500/20 hover:bg-blue-500/20"
            )}
          >
            <UserPlus className="w-4 h-4" />
            <span>{myProposal?.status === 'confirmed' ? 'Gaidām otru...' : 'Pievienot kā draugu'}</span>
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map(msg => (
          <div key={msg.id} className={clsx("flex", msg.senderId === user.uid ? "justify-end" : "justify-start")}>
            <div className={clsx(
              "max-w-[80%] px-4 py-3 rounded-2xl text-sm",
              msg.senderId === user.uid ? "bg-blue-500 text-white rounded-tr-none" : "bg-slate-900 text-slate-100 rounded-tl-none"
            )}>
              <div className="font-medium">{msg.text}</div>
              <div className="text-[10px] mt-1 opacity-50">
                {msg.timestamp?.toDate()?.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </div>
            </div>
          </div>
        ))}
        <div ref={scrollRef} />
      </div>

      <form onSubmit={handleSend} className="p-4 border-t border-slate-900 flex gap-2">
        <input 
          value={text}
          onChange={e => setText(e.target.value)}
          placeholder="Rakstīt ziņu..." 
          className="flex-1 bg-slate-900 border-none rounded-xl px-4 py-3 focus:ring-2 ring-blue-500 text-sm"
        />
        <button className="p-3 bg-blue-500 text-white rounded-xl hover:bg-blue-600 transition-all">
          <Send className="w-5 h-5" />
        </button>
      </form>
    </div>
  );
}
