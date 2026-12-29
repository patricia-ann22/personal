'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Send, ImageIcon, Video, Gift, AudioLines, FileText, Plus, Trash2, Calendar } from 'lucide-react';
import { useMutation, useQuery } from 'convex/react';
import { api } from '@/convex/_generated/api';
import { UploadButton } from '@/utils/uploadthing';
import { USERS, type User } from '@/lib/users';
import BonusModal, { type BonusEntry } from './bonus-modal';
import MemoryModal, { type Memory } from './memory-modal';

interface Message {
  id: string;
  sender: User;
  content: string | null;
  media_url: string | null;
  media_type: string | null;
  created_at: string;
}

export default function ChatScreen({
  currentUser,
  onLogout,
}: {
  currentUser: User;
  onLogout: () => void;
}) {
  const otherUser: User = currentUser === 'cutie' ? 'tough_honey' : 'cutie';

  const otherMeta = USERS[otherUser];

  const messages = useQuery(api.messages.list) ?? [];
  const bonusHistory = useQuery(api.bonusPoints.forPair, {
    currentUser,
    otherUser,
  });
  const bonusEntries = bonusHistory?.entries ?? [];
  const memories = useQuery(api.memories.list) ?? [];
  const sendMessage = useMutation(api.messages.send);
  const removeMessage = useMutation(api.messages.remove);
  const addBonusEntry = useMutation(api.bonusPoints.add);
  const addMemoryEntry = useMutation(api.memories.add);
  const removeMemoryEntry = useMutation(api.memories.remove);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [bonusOpen, setBonusOpen] = useState(false);
  const [memoryOpen, setMemoryOpen] = useState(false);
  const [initialMemory, setInitialMemory] = useState<Memory | null>(null);
  const [bonusPulse, setBonusPulse] = useState(false);
  const [previewMedia, setPreviewMedia] = useState<Message | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Message | null>(null);
  const [viewportHeight, setViewportHeight] = useState('100dvh');
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const isGirl = currentUser === 'tough_honey';
  const myFont = isGirl ? 'font-girl' : 'font-guy';

  const myTotalBonus = bonusHistory?.receivedTotal ?? 0;

  useEffect(() => {
    if (typeof window === 'undefined' || !window.visualViewport) return;
    const vv = window.visualViewport;
    const onResize = () => {
      if (window.innerWidth > 768) {
        setKeyboardOpen(false);
        setViewportHeight('100dvh');
        return;
      }
      const nextHeight = Math.round(vv.height);
      const isKeyboardVisible = window.innerHeight - nextHeight > 120;
      setKeyboardOpen(isKeyboardVisible);
      setViewportHeight(`${nextHeight}px`);
    };
    vv.addEventListener('resize', onResize);
    window.addEventListener('resize', onResize);
    onResize();
    return () => {
      vv.removeEventListener('resize', onResize);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const deleteMessage = async (msg: Message) => {
    await removeMessage({ id: msg.id as never });
  };

  const sendText = async () => {
    if (!text.trim() || sending) return;
    setSending(true);
    try {
      await sendMessage({ sender: currentUser, content: text.trim() });
      setText('');
    } finally {
      setSending(false);
    }
  };

  const addUploadedMessage = async (url: string, mediaType: 'image' | 'video') => {
    setUploading(true);
    try {
      await sendMessage({ sender: currentUser, media_url: url, media_type: mediaType });
    } finally {
      setUploading(false);
    }
  };

  const addBonus = async (entry: Omit<BonusEntry, 'id' | 'created_at'>) => {
    await addBonusEntry({ ...entry, reason: entry.reason ?? undefined });
    if (entry.receiver === currentUser) {
      setBonusPulse(true);
      setTimeout(() => setBonusPulse(false), 400);
    }
  };

  const addMemory = async (mem: Omit<Memory, 'id' | 'created_at'>) => {
    await addMemoryEntry({
      ...mem,
      description: mem.description ?? undefined,
      media_url: mem.media_url ?? undefined,
      media_type: mem.media_type === 'image' || mem.media_type === 'video' ? mem.media_type : undefined,
    });
  };

  const deleteMemory = async (mem: Memory) => {
    await removeMemoryEntry({ id: mem.id as never });
  };

  const formatTime = (dateStr: string) => {
    const d = new Date(dateStr);
    const h = d.getHours();
    const m = d.getMinutes();
    const ampm = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 || 12;
    return `${h12}:${m.toString().padStart(2, '0')} ${ampm}`;
  };

  const isMyMessage = (sender: User) => sender === currentUser;

  return (
    <div
      className="flex w-full max-w-full flex-col overflow-hidden bg-white"
      style={{ height: viewportHeight }}
    >
      {/* Header */}
      <header className="flex w-full shrink-0 flex-row items-center justify-between border-b border-neutral-100 px-4 py-3">
        <button
          onClick={() => setMemoryOpen(true)}
          className="flex items-center gap-1.5 rounded-full bg-neutral-900 px-3 py-1.5 transition-all active:scale-95"
        >
          <Calendar className="h-3.5 w-3.5 text-white" />
          <span className="text-sm font-bold text-white">Memory</span>
        </button>

        <div className="flex flex-col items-center">
          <span className={`text-sm font-semibold ${otherMeta.font} text-neutral-900`}>
            {otherMeta.name}
          </span>
          <button
            onClick={onLogout}
            className="text-[10px] text-neutral-300 transition-colors hover:text-neutral-500"
          >
            sign out
          </button>
        </div>

        <button
          onClick={() => setBonusOpen(true)}
          className="flex items-center gap-1.5 rounded-full bg-neutral-900 px-3 py-1.5 transition-all active:scale-95"
        >
          <Gift className="h-3.5 w-3.5 text-white" />
          <span
            className={`text-sm font-bold tabular-nums text-white ${bonusPulse ? 'animate-count-pulse' : ''}`}
          >
            {myTotalBonus > 0 ? '+' : ''}
            {myTotalBonus}
          </span>
        </button>
      </header>

      {memories.length > 0 && (
        <div className="w-full shrink-0 border-b border-neutral-100 bg-amber-50/50 px-4 py-2">
          <div className="mx-auto flex max-w-md gap-2 overflow-x-auto memory-scroll pb-1">
            {memories.map((mem) => {
              const creatorMeta = USERS[mem.creator];
              return (
                <button
                  key={mem.id}
                  onClick={() => {
                    setInitialMemory(mem);
                    setMemoryOpen(true);
                  }}
                  className="flex flex-shrink-0 items-center gap-1.5 rounded-xl bg-white/80 px-2.5 py-1.5 shadow-sm transition-all hover:bg-white active:scale-95"
                >
                  {mem.media_url && mem.media_type === 'image' ? (
                    <div className="relative flex-shrink-0">
                      <img src={mem.media_url} alt="" className="h-5 w-5 rounded-md object-cover" />
                      <ImageIcon className="absolute bottom-0.5 right-0.5 h-2.5 w-2.5 rounded-sm bg-black/55 p-0.5 text-white padding-0.5" />
                    </div>
                  ) : mem.media_url && mem.media_type === 'video' ? (
                    <div className="flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-md bg-neutral-100">
                      <Video className="h-3.5 w-3.5 text-neutral-500 padding-0.5" />
                    </div>
                  ) : mem.media_url && String(mem.media_type) === 'audio' ? (
                    <div className="flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-md bg-neutral-100">
                      <AudioLines className="h-3.5 w-3.5 text-neutral-500" />
                    </div>
                  ) : mem.media_url && String(mem.media_type) === 'document' ? (
                    <div className="flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-md bg-neutral-100">
                      <FileText className="h-3.5 w-3.5 text-neutral-500" />
                    </div>
                  ) : (
                    <div className="flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-md bg-neutral-100">
                      <Calendar className="h-3.5 w-3.5 text-amber-400" />
                    </div>
                  )}
                  <span className={`max-w-[100px] truncate text-xs font-medium text-neutral-700 ${creatorMeta.font}`}>
                    {mem.title}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Messages */}
      <div ref={scrollRef} className="chat-scroll min-h-0 flex-1 overflow-y-auto px-4 py-4">
        <div className="mx-auto max-w-md space-y-2.5">
          {messages.length === 0 && (
            <div className="flex flex-col items-center justify-center pt-20 text-center">
              <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-neutral-100">
                <Send className="h-6 w-6 text-neutral-300" />
              </div>
              <p className="text-sm text-neutral-400">Say hi to {otherMeta.name}</p>
            </div>
          )}

          {messages.map((msg, idx) => {
            const mine = isMyMessage(msg.sender);
            const senderMeta = USERS[msg.sender];
            const prevMsg = messages[idx - 1];
            const showAvatar = !prevMsg || prevMsg.sender !== msg.sender;

            return (
              <div
                key={msg.id}
                className={`flex animate-message-in items-end gap-2 ${
                  mine ? 'flex-row-reverse' : 'flex-row'
                }`}
              >
                <div className="w-7 flex-shrink-0">
                  {showAvatar && (
                    <div
                      className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold text-white ${
                        msg.sender === 'tough_honey' ? 'bg-rose-400' : 'bg-emerald-500'
                      } ${senderMeta.font}`}
                    >
                      {senderMeta.name.charAt(0)}
                    </div>
                  )}
                </div>

                <div
                  className={`group relative max-w-[75%] rounded-2xl px-3 py-1.5 ${
                    mine
                      ? msg.sender === 'tough_honey'
                        ? 'bg-rose-50 text-neutral-900 rounded-br-md'
                        : 'bg-emerald-50 text-neutral-900 rounded-br-md'
                      : 'bg-neutral-100 text-neutral-900 rounded-bl-md'
                  } ${senderMeta.font}`}
                >
                  {msg.media_type === 'image' && msg.media_url && (
                    <div className="relative mb-1">
                      <img
                        src={msg.media_url}
                        alt="shared photo"
                        className="max-w-full cursor-pointer rounded-xl"
                        onClick={() => setPreviewMedia(msg)}
                      />
                      <span className="pointer-events-none absolute left-2 top-2 flex items-center gap-1 rounded-full bg-black/60 px-2 py-1 text-[10px] font-semibold text-black">
                        <ImageIcon className="h-3 w-3" />
                        Photo
                      </span>
                    </div>
                  )}
                  {msg.media_type === 'video' && msg.media_url && (
                    <div className="relative mb-1">
                      <video
                        src={msg.media_url}
                        controls
                        playsInline
                        className="max-w-full rounded-xl"
                      />
                      <span className="pointer-events-none absolute left-2 top-2 flex items-center gap-1 rounded-full bg-black/60 px-2 py-1 text-[10px] font-semibold text-black">
                        <Video className="h-3 w-3" />
                        Video
                      </span>
                    </div>
                  )}
                  {msg.content && (
                    <p className="whitespace-pre-wrap break-words text-[15px] leading-snug tracking-tight">
                      {msg.content}
                    </p>
                  )}
                  <p className="mt-0.5 text-right text-[10px] text-neutral-400">
                    {formatTime(msg.created_at)}
                  </p>
                  {mine && (
                    <button
                      onClick={() => setDeleteTarget(msg)}
                      className="absolute -top-2 -right-2 flex h-6 w-6 items-center justify-center rounded-full bg-neutral-200 text-neutral-500 opacity-0 shadow-sm transition-all hover:bg-red-100 hover:text-red-500 group-hover:opacity-100 active:scale-90"
                      aria-label="Delete message"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          {uploading && (
            <div className="flex justify-center">
              <div className="rounded-full bg-neutral-100 px-4 py-2 text-xs text-neutral-400">
                Uploading...
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Input bar */}
      <div
        className={`w-full shrink-0 border-t border-neutral-100 bg-white px-1 py-1 ${
          keyboardOpen ? 'pb-1' : 'pb-[max(0.5rem,env(safe-area-inset-bottom))]'
        }`}
      >
        <div className="mx-auto flex max-w-md items-center gap-2">
          <div className="flex flex-1 min-w-0 items-center gap-2">
          <UploadButton
            endpoint="mediaUploader"
            onUploadBegin={() => setUploading(true)}
            onClientUploadComplete={(files) => {
              const file = files[0];
              if (file) void addUploadedMessage(file.ufsUrl, file.type.startsWith('image/') ? 'image' : 'video');
            }}
            onUploadError={() => setUploading(false)}
            appearance={{ button: 'flex items-center justify-center rounded-full bg-emerald-200 p-2 shadow-sm transition-transform active:scale-95' }}
            content={{ button: <ImageIcon />, allowedContent: '' }}
          />
          <UploadButton
            endpoint="mediaUploader"
            onUploadBegin={() => setUploading(true)}
            onClientUploadComplete={(files) => {
              const file = files[0];
              if (file) void addUploadedMessage(file.ufsUrl, 'video');
            }}
            onUploadError={() => setUploading(false)}
            appearance={{ button: 'flex items-center justify-center rounded-full bg-emerald-200 p-2 shadow-sm transition-transform active:scale-95' }}
            content={{ button: <Video />, allowedContent: '' }}
          />

          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendText();
              }
            }}
            placeholder="Message"
            className={`flex-1 rounded-full border border-neutral-200 bg-neutral-50 px-4 py-2.5 text-[15px] text-neutral-900 outline-none transition-all placeholder:text-neutral-300 focus:border-neutral-300 focus:bg-white focus:ring-1 focus:ring-neutral-200 ${myFont}`}
          />
          </div>

          <button
            onClick={sendText}
            disabled={!text.trim() || sending}
            className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full transition-all active:scale-95 disabled:opacity-30 ${
              isGirl ? 'bg-rose-400 hover:bg-rose-500' : 'bg-emerald-500 hover:bg-emerald-600'
            }`}
          >
            <Send className="h-4 w-4 text-black" />
          </button>
        </div>
      </div>

      <BonusModal
        open={bonusOpen}
        onClose={() => setBonusOpen(false)}
        currentUser={currentUser}
        otherUser={otherUser}
        entries={bonusEntries}
        onSubmit={addBonus}
      />

      <MemoryModal
        open={memoryOpen}
        onClose={() => { setMemoryOpen(false); setInitialMemory(null); }}
        currentUser={currentUser}
        initialMemory={initialMemory}
        memories={memories}
        onAdd={addMemory}
        onDelete={deleteMemory}
      />

      {previewMedia && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 p-4"
          onClick={() => setPreviewMedia(null)}
        >
          <button className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white">
            <Plus className="h-5 w-5 rotate-45" />
          </button>
          <img
            src={previewMedia.media_url!}
            alt="full size"
            className="max-h-full max-w-full rounded-lg object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}

      {deleteTarget && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-6 backdrop-blur-sm"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            className="w-full max-w-xs animate-fade-up rounded-3xl bg-white p-6 text-center shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-50">
              <Trash2 className="h-6 w-6 text-red-400" />
            </div>
            <p className="mb-1 text-base font-medium text-neutral-900">Delete message?</p>
            <p className="mb-6 text-sm text-neutral-400">This can't be undone.</p>
            <div className="flex gap-3">
              <button
                onClick={() => setDeleteTarget(null)}
                className="flex-1 rounded-xl bg-neutral-100 py-3 text-sm font-medium text-neutral-600 transition-colors hover:bg-neutral-200"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  if (deleteTarget) deleteMessage(deleteTarget);
                  setDeleteTarget(null);
                }}
                className="flex-1 rounded-xl bg-red-500 py-3 text-sm font-medium text-white transition-colors hover:bg-red-600"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}