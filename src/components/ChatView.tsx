import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  MessageCircle,
  RefreshCw,
  Search,
  Send,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { showAlert } from '../lib/swal';
import { ChatMessage, ChatThread, TadikaCenter } from '../types/etadika';
import { Input, Select } from './ui/Primitives';
import { OPEC_LOGO_URL, SystemWatermark } from './ui/SystemWatermark';

function formatMessageTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('th-TH', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function ChatView() {
  const { user, apiFetch } = useAuth();
  const isAdmin = user?.role === 'super_admin' || user?.role === 'agency_admin';

  // Admin thread list state
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [threadSearch, setThreadSearch] = useState('');
  const [selectedCenterId, setSelectedCenterId] = useState<number | null>(
    user?.assignedCenterId ?? null
  );

  // Non-center general user selectable center list
  const [centersList, setCentersList] = useState<TadikaCenter[]>([]);

  // Active conversation state
  const [activeCenter, setActiveCenter] = useState<TadikaCenter | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingThreads, setLoadingThreads] = useState(isAdmin);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [mobileShowConversation, setMobileShowConversation] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const scrollToBottom = () => {
    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  };

  const loadThreads = async (silent = false) => {
    if (!isAdmin) return;
    if (!silent) setLoadingThreads(true);
    try {
      const res = await apiFetch('/api/chat/threads');
      if (res.ok) {
        const list: ChatThread[] = await res.json();
        setThreads(list);
        if (!selectedCenterId && list.length > 0) {
          setSelectedCenterId(list[0].centerId);
        }
      }
    } catch {
      if (!silent) showAlert.toastError('ไม่สามารถโหลดรายชื่อศูนย์สำหรับแชทได้');
    } finally {
      if (!silent) setLoadingThreads(false);
    }
  };

  const loadMessages = async (centerIdParam: number | null, silent = false) => {
    if (isAdmin && !centerIdParam) return;
    if (!silent) setLoadingMessages(true);
    try {
      const query = centerIdParam ? `?centerId=${centerIdParam}` : '';
      const res = await apiFetch(`/api/chat/messages${query}`);
      if (res.ok) {
        const data = await res.json();
        setActiveCenter(data.center || null);
        setMessages(data.messages || []);
        if (!selectedCenterId && data.center?.id) {
          setSelectedCenterId(data.center.id);
        }
        if (isAdmin && data.center?.id) {
          setThreads((prev) =>
            prev.map((t) => (t.centerId === data.center.id ? { ...t, unreadCount: 0 } : t))
          );
        }
        if (!silent) scrollToBottom();
      }
    } catch {
      if (!silent) showAlert.toastError('ไม่สามารถโหลดประวัติแชทได้');
    } finally {
      if (!silent) setLoadingMessages(false);
    }
  };

  useEffect(() => {
    if (isAdmin) {
      loadThreads(false);
    } else {
      loadMessages(user?.assignedCenterId ?? null, false);
      if (!user?.assignedCenterId) {
        apiFetch('/api/centers')
          .then((r) => (r.ok ? r.json() : []))
          .then((rows) => {
            if (Array.isArray(rows)) setCentersList(rows);
          })
          .catch(() => {});
      }
    }
  }, [isAdmin]);

  useEffect(() => {
    if (selectedCenterId) {
      loadMessages(selectedCenterId, false);
    }
  }, [selectedCenterId]);

  // Real-time polling every 5 seconds
  useEffect(() => {
    const timer = setInterval(() => {
      if (isAdmin) loadThreads(true);
      if (selectedCenterId || !isAdmin) {
        loadMessages(selectedCenterId, true);
      }
    }, 5000);
    return () => clearInterval(timer);
  }, [isAdmin, selectedCenterId]);

  const filteredThreads = useMemo(() => {
    const q = threadSearch.trim().toLowerCase();
    if (!q) return threads;
    return threads.filter(
      (t) =>
        t.nameTh.toLowerCase().includes(q) ||
        t.code.toLowerCase().includes(q) ||
        t.district.toLowerCase().includes(q)
    );
  }, [threads, threadSearch]);

  const totalUnread = useMemo(
    () => threads.reduce((acc, t) => acc + t.unreadCount, 0),
    [threads]
  );

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;

    const targetCenterId = selectedCenterId || activeCenter?.id || user?.assignedCenterId;
    if (!targetCenterId) {
      showAlert.warning('ยังไม่ได้เลือกศูนย์ตาดีกา', 'กรุณาเลือกศูนย์ตาดีกาก่อนส่งข้อความ');
      return;
    }

    setSending(true);
    try {
      const res = await apiFetch('/api/chat/messages', {
        method: 'POST',
        body: JSON.stringify({
          centerId: targetCenterId,
          message: text,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'ส่งข้อความไม่สำเร็จ');

      setDraft('');
      setMessages((prev) => [...prev, json]);
      if (isAdmin) {
        setThreads((prev) =>
          prev.map((t) =>
            t.centerId === targetCenterId
              ? {
                  ...t,
                  lastMessage: json.message,
                  lastMessageAt: json.createdAt,
                  unreadCount: 0,
                }
              : t
          )
        );
      }
      scrollToBottom();
    } catch (err: unknown) {
      showAlert.toastError(err instanceof Error ? err.message : 'ส่งข้อความล้มเหลว');
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="space-y-3.5 sm:space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div className="flex items-start gap-3">
          <span className="h-10 w-10 sm:h-12 sm:w-12 rounded-xl sm:rounded-2xl bg-gradient-to-br from-cyan-500 via-sky-600 to-blue-600 text-white flex items-center justify-center shrink-0 shadow-sm">
            <MessageCircle className="h-5 w-5 sm:h-6 sm:w-6" />
          </span>
          <div>
            <h2 className="font-display fluid-h2 font-bold text-slate-900">
              {isAdmin ? 'ศูนย์ประสานงานแชทกับศูนย์ตาดีกา' : 'แชทติดต่อเจ้าหน้าที่ สช.อ.'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              {isAdmin
                ? 'รับเรื่องสอบถามและตอบกลับข้อสงสัยของศูนย์ตาดีกาในสังกัดแบบเรียลไทม์'
                : 'สอบถามข้อสงสัยเกี่ยวกับการใช้งานระบบ เอกสาร และการรายงานข้อมูล'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && totalUnread > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-rose-100 border border-rose-200 px-2.5 py-1.5 text-xs font-bold text-rose-700">
              ยังไม่อ่าน {totalUnread} ข้อความ
            </span>
          )}
          {!isAdmin && (
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              เจ้าหน้าที่พร้อมให้บริการ
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              if (isAdmin) loadThreads(false);
              loadMessages(selectedCenterId, false);
            }}
            className="h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5 text-sky-600" />
            รีเฟรช
          </button>
        </div>
      </div>

      {/* Chat Container */}
      <div className="rounded-2xl sm:rounded-3xl border border-sky-200/80 bg-white/95 backdrop-blur-xs shadow-sm overflow-hidden flex flex-col lg:flex-row h-[calc(100dvh-14.5rem)] lg:h-[calc(100vh-14.5rem)] min-h-[430px] sm:min-h-[520px]">
        {/* Left Pane: Admin Center Thread List */}
        {isAdmin && (
          <aside
            className={`w-full lg:w-80 xl:w-96 lg:border-r border-slate-200 bg-slate-50/70 flex-col flex-1 lg:flex-initial min-h-0 ${
              mobileShowConversation ? 'hidden lg:flex' : 'flex'
            }`}
          >
            <div className="p-3.5 sm:p-4 border-b border-slate-200 bg-white">
              <h3 className="font-display text-sm font-bold text-slate-900 mb-2">
                เลือกศูนย์ตาดีกา ({filteredThreads.length})
              </h3>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-sky-600" />
                <Input
                  value={threadSearch}
                  onChange={(e) => setThreadSearch(e.target.value)}
                  placeholder="ค้นหาชื่อศูนย์ หรือรหัส..."
                  className="pl-9 h-9 text-xs"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
              {loadingThreads ? (
                <div className="p-4 space-y-3">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="h-14 rounded-xl bg-slate-200/60 animate-pulse" />
                  ))}
                </div>
              ) : filteredThreads.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  ไม่พบรายชื่อศูนย์ตาดีกา
                </div>
              ) : (
                filteredThreads.map((t) => {
                  const active = selectedCenterId === t.centerId;
                  return (
                    <button
                      key={t.centerId}
                      type="button"
                      onClick={() => {
                        setSelectedCenterId(t.centerId);
                        setMobileShowConversation(true);
                      }}
                      className={`w-full text-left px-4 py-3.5 transition-colors flex items-start justify-between gap-3 cursor-pointer ${
                        active
                          ? 'bg-gradient-to-r from-sky-50 via-blue-50 to-indigo-50/70'
                          : 'hover:bg-white'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span
                            className={`h-7 w-7 rounded-lg flex items-center justify-center shrink-0 ${
                              active
                                ? 'bg-blue-600 text-white'
                                : 'bg-sky-100 text-sky-700'
                            }`}
                          >
                            <Building2 className="h-3.5 w-3.5" />
                          </span>
                          <p
                            className={`text-sm font-semibold truncate ${
                              active ? 'text-blue-900' : 'text-slate-900'
                            }`}
                          >
                            {t.nameTh}
                          </p>
                        </div>
                        <p className="text-[11px] font-mono text-slate-500 mt-1">
                          {t.code} · อ.{t.district}
                        </p>
                        {t.lastMessage && (
                          <p className="text-xs text-slate-600 line-clamp-1 mt-1">
                            {t.lastMessage}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-col items-end shrink-0 gap-1">
                        {t.lastMessageAt && (
                          <span className="text-[10px] text-slate-400 tabular-nums">
                            {formatMessageTime(t.lastMessageAt)}
                          </span>
                        )}
                        {t.unreadCount > 0 && (
                          <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                            {t.unreadCount}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </aside>
        )}

        {/* Right Pane (or Full Width for Center User): Conversation Area */}
        <div
          className={`flex-1 flex-col min-w-0 min-h-0 bg-white ${
            isAdmin && !mobileShowConversation ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {/* Chat Header */}
          <div className="px-3.5 sm:px-5 py-3 border-b border-slate-200 bg-gradient-to-r from-sky-50/80 via-white to-indigo-50/50 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setMobileShowConversation(false)}
                  aria-label="กลับไปรายชื่อศูนย์"
                  className="lg:hidden h-9 w-9 rounded-xl border border-slate-200 bg-white text-slate-700 flex items-center justify-center shrink-0"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
              )}
              <div className="h-9 w-9 sm:h-10 sm:w-10 rounded-full bg-white border border-amber-200 p-0.5 flex items-center justify-center shrink-0 shadow-xs">
                {isAdmin ? (
                  <Building2 className="h-5 w-5 text-sky-700" />
                ) : (
                  <img src={OPEC_LOGO_URL} alt="สช." className="h-full w-full object-contain" />
                )}
              </div>
              <div className="min-w-0">
                <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 truncate">
                  {isAdmin
                    ? activeCenter?.nameTh || 'เลือกศูนย์ตาดีกาเพื่อเริ่มสนทนา'
                    : 'เจ้าหน้าที่ฝ่ายสารสนเทศ สช.อ.'}
                </h3>
                <p className="text-[11px] sm:text-xs text-slate-500 truncate">
                  {isAdmin
                    ? activeCenter
                      ? `รหัส: ${activeCenter.code} · อ.${activeCenter.district} จ.${activeCenter.province}`
                      : 'เลือกศูนย์จากแถบด้านซ้าย'
                    : activeCenter
                      ? `สนทนาในนาม: ${activeCenter.nameTh} (${activeCenter.code})`
                      : 'สอบถามข้อสงสัย ขอความช่วยเหลือเกี่ยวกับระบบ'}
                </p>
              </div>
            </div>

            {!isAdmin && !user?.assignedCenterId && centersList.length > 0 && (
              <div className="w-full sm:w-64">
                <Select
                  value={selectedCenterId ? String(selectedCenterId) : ''}
                  onChange={(e) => setSelectedCenterId(Number(e.target.value))}
                >
                  {centersList.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} - {c.nameTh}
                    </option>
                  ))}
                </Select>
              </div>
            )}
          </div>

          {/* Messages Scroll Area with Subtle Icon Watermark */}
          <div className="relative flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 bg-slate-50/60">
            <SystemWatermark variant="emblem" tone="sky" icon={MessageCircle} className="right-6 bottom-6 opacity-50" />
            {!isAdmin && (
              <div className="relative z-10 flex items-start gap-2.5">
                <div className="h-8 w-8 rounded-full bg-white border border-amber-200 p-0.5 flex items-center justify-center shrink-0 shadow-xs">
                  <img src={OPEC_LOGO_URL} alt="สช." className="h-full w-full object-contain" />
                </div>
                <div className="rounded-2xl rounded-tl-sm bg-white border border-slate-200 px-4 py-2.5 text-sm text-slate-800 max-w-[82%] shadow-xs">
                  สวัสดีครับ/ค่ะ {activeCenter?.nameTh || 'ศูนย์ตาดีกา'} มีเรื่องใดให้เจ้าหน้าที่ สช.อ. ช่วยเหลือ สามารถพิมพ์ข้อความสอบถามได้เลยครับ/ค่ะ
                </div>
              </div>
            )}

            {loadingMessages ? (
              <div className="py-12 flex flex-col items-center justify-center gap-2 relative z-10">
                <div className="h-7 w-7 rounded-full border-3 border-blue-600 border-t-transparent animate-spin" />
                <p className="text-xs text-slate-500">กำลังโหลดข้อความสนทนา...</p>
              </div>
            ) : messages.length === 0 ? (
              <div className="py-12 flex flex-col items-center justify-center text-center text-slate-400 relative z-10">
                <MessageCircle className="h-10 w-10 text-slate-300 mb-2" />
                <p className="text-sm font-medium text-slate-500">ยังไม่มีข้อความสนทนา</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  พิมพ์ข้อความด้านล่างเพื่อเริ่มต้นการติดต่อประสานงาน
                </p>
              </div>
            ) : (
              messages.map((msg) => {
                const isMine = isAdmin
                  ? msg.senderRole === 'admin'
                  : msg.senderRole === 'center';
                return (
                  <div
                    key={msg.id}
                    className={`relative z-10 flex items-end gap-2 ${isMine ? 'justify-end' : 'justify-start'}`}
                  >
                    {!isMine && (
                      <div
                        className={`h-8 w-8 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 ${
                          msg.senderRole === 'admin'
                            ? 'bg-white border border-amber-200 p-0.5 shadow-xs'
                            : 'bg-emerald-100 text-emerald-700'
                        }`}
                      >
                        {msg.senderRole === 'admin' ? (
                          <img src={OPEC_LOGO_URL} alt="สช." className="h-full w-full object-contain" />
                        ) : (
                          'ศน.'
                        )}
                      </div>
                    )}

                    <div
                      className={`rounded-2xl px-4 py-2.5 text-sm max-w-[80%] shadow-xs ${
                        isMine
                          ? 'bg-gradient-to-br from-blue-600 to-indigo-600 text-white rounded-br-sm'
                          : 'bg-white border border-slate-200 text-slate-800 rounded-bl-sm'
                      }`}
                    >
                      <p
                        className={`text-[11px] font-semibold mb-0.5 ${
                          isMine ? 'text-blue-100' : 'text-slate-500'
                        }`}
                      >
                        {msg.senderName}
                      </p>
                      <div className="whitespace-pre-wrap break-words leading-relaxed">
                        {msg.message}
                      </div>
                      <div
                        className={`text-[10px] mt-1 text-right tabular-nums ${
                          isMine ? 'text-blue-100' : 'text-slate-400'
                        }`}
                      >
                        {formatMessageTime(msg.createdAt)}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Message Composer */}
          <div className="p-4 border-t border-slate-200 bg-white">
            <form onSubmit={handleSend} className="flex items-end gap-2.5">
              <div className="flex-1 rounded-2xl border border-slate-200 bg-slate-50 focus-within:bg-white focus-within:ring-2 focus-within:ring-blue-500/30 focus-within:border-blue-500 transition-all px-3 py-2">
                <textarea
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={handleKeyDown}
                  rows={1}
                  placeholder={
                    isAdmin
                      ? 'พิมพ์ข้อความตอบกลับศูนย์ตาดีกา... (กด Enter เพื่อส่ง)'
                      : 'พิมพ์ข้อความถึงเจ้าหน้าที่... (กด Enter เพื่อส่ง)'
                  }
                  className="w-full bg-transparent border-0 focus:outline-none resize-none text-sm text-slate-900 placeholder:text-slate-400 max-h-28"
                />
              </div>
              <button
                type="submit"
                disabled={!draft.trim() || sending}
                title="ส่งข้อความ"
                className="h-11 w-11 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white flex items-center justify-center shadow-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer shrink-0"
              >
                {sending ? (
                  <div className="h-4 w-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
