import React, { useEffect, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  ChevronDown,
  HelpCircle,
  MessageCircle,
  Plus,
  Send,
  X,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  Language,
  StoreSettings,
  StudentProfile,
  SupportMessage,
  SupportThread,
} from '../types';

interface SupportChatWidgetProps {
  isOpen: boolean;
  lang: Language;
  currentUser: User | null;
  studentProfile: StudentProfile | null;
  settings: StoreSettings;
  initialRole?: 'student' | 'parent';
  initialTopic?: string;
  onToggle: (open: boolean) => void;
  onRequireAuth: () => void;
}

const TOPIC_PRESETS = [
  { en: 'Send Parcel from India Hub', ru: 'Отправка посылки через склад в Индии' },
  { en: 'Clothes / Amazon.in / Myntra Links', ru: 'Одежда / ссылки Amazon.in и Myntra' },
  { en: 'Masalas, Utensils & Medicine Rules', ru: 'Масалы, посуда и правила провоза аптечки' },
  { en: 'How University Bulk Delivery Works', ru: 'Как работают общие партии по вузам' },
  { en: 'Shipping Quote & Payment Help', ru: 'Оплата доставки и расчёт веса' },
];

export const SupportChatWidget: React.FC<SupportChatWidgetProps> = ({
  isOpen,
  lang,
  currentUser,
  studentProfile,
  settings,
  initialRole = 'student',
  initialTopic = '',
  onToggle,
  onRequireAuth,
}) => {
  const isVerified = Boolean(currentUser && (currentUser.emailVerified || currentUser.phoneNumber));
  const [role, setRole] = useState<'student' | 'parent'>(studentProfile?.accountType || initialRole);
  const [threads, setThreads] = useState<SupportThread[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [showHowItWorks, setShowHowItWorks] = useState(false);

  // New thread inputs
  const [topic, setTopic] = useState(initialTopic || TOPIC_PRESETS[0].en);
  const [firstMessage, setFirstMessage] = useState('');
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (initialRole) setRole(initialRole);
  }, [initialRole]);

  useEffect(() => {
    if (initialTopic) {
      setTopic(initialTopic);
      setActiveThreadId(null);
    }
  }, [initialTopic]);

  // Subscribe to user's support threads
  useEffect(() => {
    if (!isVerified || !currentUser) {
      setThreads([]);
      setActiveThreadId(null);
      return;
    }

    const q = query(
      collection(db, 'support_threads'),
      where('userId', '==', currentUser.uid),
      orderBy('updatedAt', 'desc'),
      limit(15)
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as SupportThread);
        setThreads(list);
        if (list.length > 0 && !activeThreadId && !initialTopic) {
          setActiveThreadId(list[0].id);
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'support_threads')
    );

    return unsub;
  }, [isVerified, currentUser?.uid]);

  // Subscribe to messages inside selected thread
  useEffect(() => {
    if (!isVerified || !activeThreadId) {
      setMessages([]);
      return;
    }

    const q = query(
      collection(db, 'support_threads', activeThreadId, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(100)
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        setMessages(snap.docs.map((d) => d.data() as SupportMessage));
        setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `support_threads/${activeThreadId}/messages`)
    );

    return unsub;
  }, [isVerified, activeThreadId]);

  const handleCreateThread = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !isVerified) {
      onRequireAuth();
      return;
    }
    const cleanText = firstMessage.trim();
    if (!cleanText) return;

    setSending(true);
    const threadId = `thr_${Date.now()}`;
    const msgId = `msg_${Date.now()}`;
    const senderName = (studentProfile?.fullName || currentUser.displayName || currentUser.phoneNumber || 'Customer').slice(0, 120);

    const threadPayload: SupportThread = {
      id: threadId,
      userId: currentUser.uid,
      senderRole: role,
      senderName,
      senderContact: (currentUser.email || currentUser.phoneNumber || studentProfile?.mobile || '').slice(0, 160),
      university: (studentProfile?.university || 'General Inquiry').slice(0, 160),
      topic: topic.trim().slice(0, 120) || 'Support Inquiry',
      status: 'open',
      lastMessage: cleanText.slice(0, 500),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const msgPayload: SupportMessage = {
      id: msgId,
      threadId,
      senderUid: currentUser.uid,
      senderName,
      authorType: role,
      text: cleanText.slice(0, 1500),
      createdAt: serverTimestamp(),
    };

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'support_threads', threadId), threadPayload);
      batch.set(doc(db, 'support_threads', threadId, 'messages', msgId), msgPayload);
      await batch.commit();
      currentUser
        .getIdToken()
        .then((idToken) =>
          fetch('/api/ops/inquiries', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${idToken}`,
            },
            body: JSON.stringify({
              thread: { ...threadPayload, createdAtIso: new Date().toISOString() },
              message: { ...msgPayload, createdAtIso: new Date().toISOString() },
            }),
          })
        )
        .catch(() => {
          // Non-blocking mirror sync
        });
      setFirstMessage('');
      setActiveThreadId(threadId);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `support_threads/${threadId}`);
    } finally {
      setSending(false);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !isVerified || !activeThreadId) return;
    const cleanText = replyText.trim();
    if (!cleanText) return;

    setSending(true);
    const msgId = `msg_${Date.now()}`;
    const senderName = (studentProfile?.fullName || currentUser.displayName || currentUser.phoneNumber || 'Customer').slice(0, 120);

    try {
      const msgPayload: SupportMessage = {
        id: msgId,
        threadId: activeThreadId,
        senderUid: currentUser.uid,
        senderName,
        authorType: role,
        text: cleanText.slice(0, 1500),
        createdAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'support_threads', activeThreadId, 'messages', msgId), msgPayload);
      await updateDoc(doc(db, 'support_threads', activeThreadId), {
        lastMessage: cleanText.slice(0, 500),
        status: 'open',
        updatedAt: serverTimestamp(),
      });
      currentUser
        .getIdToken()
        .then((idToken) =>
          fetch(`/api/ops/inquiries/${encodeURIComponent(activeThreadId)}/reply`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${idToken}`,
            },
            body: JSON.stringify({
              message: { ...msgPayload, createdAtIso: new Date().toISOString() },
            }),
          })
        )
        .catch(() => {
          // Non-blocking mirror sync
        });
      setReplyText('');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `support_threads/${activeThreadId}/messages/${msgId}`);
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      {/* Compact Floating Launcher Button */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => onToggle(true)}
          aria-label="Open 24/7 Student & Parent Support Chat"
          className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 px-4 h-12 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl shadow-lg border border-slate-700 transition-transform hover:-translate-y-0.5"
        >
          <MessageCircle className="w-4 h-4 text-orange-400" />
          <span>{lang === 'ru' ? 'Чат 24/7' : '24/7 Student & Parent Chat'}</span>
        </button>
      )}

      {/* Slide-up Live Support Drawer */}
      {isOpen && (
        <div className="fixed bottom-4 right-4 z-50 w-[calc(100vw-2rem)] sm:w-[400px] max-h-[82vh] bg-white border border-slate-200 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
          {/* Header */}
          <div className="bg-slate-900 text-white px-4 py-3.5 flex items-center justify-between gap-2">
            <div>
              <div className="text-sm font-bold flex items-center gap-1.5">
                <MessageCircle className="w-4 h-4 text-orange-400" />
                {lang === 'ru' ? 'Поддержка Dhiresh 24/7' : 'Dhiresh 24/7 Logistics Support'}
              </div>
              <div className="text-[11px] text-slate-300">
                {lang === 'ru'
                  ? 'Для студентов в РФ и родителей в Индии'
                  : 'For Students in Russia & Parents in India'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onToggle(false)}
              aria-label="Close support chat"
              className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-200"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Role Toggle + How It Works Explainer */}
          <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex p-0.5 bg-white rounded-lg border border-slate-200">
                <button
                  type="button"
                  onClick={() => setRole('student')}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-md ${
                    role === 'student' ? 'bg-slate-900 text-white' : 'text-slate-600'
                  }`}
                >
                  {lang === 'ru' ? 'Студент' : 'Student'}
                </button>
                <button
                  type="button"
                  onClick={() => setRole('parent')}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-md ${
                    role === 'parent' ? 'bg-orange-600 text-white' : 'text-slate-600'
                  }`}
                >
                  {lang === 'ru' ? 'Родитель (Индия)' : 'Parent (India)'}
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowHowItWorks((v) => !v)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-orange-700 hover:text-orange-800"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                {lang === 'ru' ? 'Как это работает?' : 'How it works?'}
                <ChevronDown className={`w-3 h-3 transition-transform ${showHowItWorks ? 'rotate-180' : ''}`} />
              </button>
            </div>

            {showHowItWorks && (
              <div className="bg-white border border-slate-200 rounded-lg p-3 text-[11px] text-slate-700 space-y-1 leading-relaxed">
                <div className="font-bold text-slate-900">
                  {lang === 'ru' ? 'Никакой почты и очередей:' : 'Zero Post-Office Trouble for Parents or Students:'}
                </div>
                <p>1. Parents send clothes, snacks, masalas, or utensils to our Mumbai, Delhi, or Kochi hub — OR students send us Amazon.in/Flipkart/Myntra links.</p>
                <p>2. We weigh, inspect OTC compliance, and group parcels into your Russian university’s bulk batch.</p>
                <p>3. Track every stage with your GS-IND code until doorstep hostel delivery.</p>
              </div>
            )}
          </div>

          {/* Chat Body */}
          {!isVerified ? (
            <div className="p-6 text-center space-y-4">
              <MessageCircle className="w-10 h-10 text-orange-600 mx-auto" />
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-slate-900">
                  {lang === 'ru'
                    ? 'Войдите для переписки с логистикой 24/7'
                    : 'Sign In to Start Live Logistics Chat'}
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {role === 'parent'
                    ? 'Parents in India can sign in with email, Indian phone (+91), or Google so our coordinators can save your call notes & parcel instructions.'
                    : 'Students can sign in to explain custom items, share shopping links, and get real-time replies from our India & Russia team.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onToggle(false);
                  onRequireAuth();
                }}
                className="w-full py-2.5 bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold rounded-lg"
              >
                {lang === 'ru' ? 'Войти / Регистрация' : 'Sign In / Create Account'}
              </button>
              <a
                href={`https://wa.me/${settings.whatsappNumber.replace(/[^0-9]/g, '')}`}
                target="_blank"
                rel="noreferrer"
                className="block w-full py-2.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold rounded-lg hover:bg-emerald-100"
              >
                WhatsApp Direct Desk: {settings.whatsappNumber}
              </a>
            </div>
          ) : (
            <>
              {/* Existing Threads Switcher */}
              {threads.length > 0 && (
                <div className="px-3 py-2 border-b border-slate-100 flex items-center gap-1.5 overflow-x-auto bg-white">
                  <button
                    type="button"
                    onClick={() => setActiveThreadId(null)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-md shrink-0 border ${
                      !activeThreadId
                        ? 'bg-orange-600 text-white border-orange-600'
                        : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    <Plus className="w-3 h-3" />
                    New Topic
                  </button>
                  {threads.map((thr) => (
                    <button
                      key={thr.id}
                      type="button"
                      onClick={() => setActiveThreadId(thr.id)}
                      className={`px-2.5 py-1 text-[11px] font-semibold rounded-md truncate max-w-[160px] shrink-0 border ${
                        activeThreadId === thr.id
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {thr.topic}
                    </button>
                  ))}
                </div>
              )}

              {!activeThreadId ? (
                <form onSubmit={handleCreateThread} className="p-4 space-y-3 overflow-y-auto">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {lang === 'ru' ? 'Тема обращения' : 'What do you need help with?'}
                    </label>
                    <select
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                    >
                      {TOPIC_PRESETS.map((p) => (
                        <option key={p.en} value={lang === 'ru' ? p.ru : p.en}>
                          {lang === 'ru' ? p.ru : p.en}
                        </option>
                      ))}
                      {initialTopic && !TOPIC_PRESETS.some((p) => p.en === initialTopic || p.ru === initialTopic) && (
                        <option value={initialTopic}>{initialTopic}</option>
                      )}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {role === 'parent'
                        ? 'Explain what you want to send or ask how our India hub works:'
                        : 'Explain what you need purchased/delivered or paste links:'}
                    </label>
                    <textarea
                      rows={4}
                      required
                      value={firstMessage}
                      onChange={(e) => setFirstMessage(e.target.value)}
                      placeholder={
                        role === 'parent'
                          ? 'Hello, I want to send 5 kg of homemade masalas and winter clothes from Pune to my son at Kursk State Medical University...'
                          : 'Hi team, can you buy this induction pressure cooker & masala pack and deliver to RUDN Hostel 6?'
                      }
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={sending}
                    className="w-full py-2.5 bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {sending ? 'Sending...' : 'Send Message to 24/7 Coordinator'}
                  </button>
                </form>
              ) : (
                <>
                  {/* Messages Feed */}
                  <div className="flex-1 overflow-y-auto p-4 space-y-3 min-h-[240px] max-h-[340px] bg-slate-50/50">
                    {messages.length === 0 && (
                      <div className="text-center text-xs text-slate-500 py-6">
                        Loading conversation...
                      </div>
                    )}
                    {messages.map((m) => {
                      const isAdminMsg = m.authorType === 'admin';
                      return (
                        <div
                          key={m.id}
                          className={`flex flex-col ${isAdminMsg ? 'items-start' : 'items-end'}`}
                        >
                          <div className="text-[10px] text-slate-500 mb-0.5 px-1">
                            {isAdminMsg
                              ? `Dhiresh Coordinator · ${m.senderName}`
                              : `${m.authorType === 'parent' ? 'Parent' : 'Student'} · ${m.senderName}`}
                          </div>
                          <div
                            className={`max-w-[85%] px-3.5 py-2 rounded-xl text-xs leading-relaxed ${
                              isAdminMsg
                                ? 'bg-white border border-slate-200 text-slate-800'
                                : 'bg-slate-900 text-white'
                            }`}
                          >
                            {m.text}
                          </div>
                        </div>
                      );
                    })}
                    <div ref={messagesEndRef} />
                  </div>

                  {/* Reply Box */}
                  <form onSubmit={handleSendReply} className="p-3 border-t border-slate-200 bg-white flex gap-2">
                    <input
                      type="text"
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder={lang === 'ru' ? 'Напишите сообщение...' : 'Type your message or shopping link...'}
                      className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-2 focus:outline-orange-600"
                    />
                    <button
                      type="submit"
                      disabled={sending || !replyText.trim()}
                      className="px-3.5 py-2 bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1 shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </form>
                </>
              )}
            </>
          )}
        </div>
      )}
    </>
  );
};
