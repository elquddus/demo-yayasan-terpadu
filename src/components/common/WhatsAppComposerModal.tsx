import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  ExternalLink,
  MessageCircle,
  Search,
  Smartphone,
  X,
} from 'lucide-react';
import { formatClassGroupLabel } from '../../utils/formatters';
import {
  buildWhatsAppUrl,
  formatWhatsAppDisplay,
  toWhatsAppInternational,
  WhatsAppContactTarget,
} from '../../utils/whatsapp';

interface WhatsAppComposerModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  contacts: WhatsAppContactTarget[];
  initialContactId?: string;
  lockPhoneInput?: boolean;
}

export const WhatsAppComposerModal: React.FC<WhatsAppComposerModalProps> = ({
  open,
  onClose,
  title = 'Kirim Pesan WhatsApp',
  subtitle = 'Pilih kontak, sesuaikan isi pesan, lalu kirim langsung melalui WhatsApp.',
  contacts,
  initialContactId,
  lockPhoneInput = false,
}) => {
  const [selectedId, setSelectedId] = useState<string>('');
  const [contactSearch, setContactSearch] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [message, setMessage] = useState('');
  const [copied, setCopied] = useState(false);

  const selectedContact = useMemo(() => {
    if (contacts.length === 0) return null;
    return contacts.find((c) => c.id === selectedId) || contacts[0];
  }, [contacts, selectedId]);

  const filteredContacts = useMemo(() => {
    const q = contactSearch.trim().toLowerCase();
    if (!q) return contacts;
    return contacts.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.roleLabel.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        (c.studentName || '').toLowerCase().includes(q) ||
        (c.classGroup || '').toLowerCase().includes(q)
    );
  }, [contacts, contactSearch]);

  useEffect(() => {
    if (!open) return;
    setContactSearch('');
    setCopied(false);
    const target =
      (initialContactId && contacts.find((c) => c.id === initialContactId)) ||
      contacts[0] ||
      null;
    if (target) {
      setSelectedId(target.id);
      setPhoneInput(formatWhatsAppDisplay(target.phone));
      setMessage(
        target.defaultMessage ||
          target.templates?.[0]?.text ||
          `Assalamu'alaikum ${target.name}. `
      );
    } else {
      setSelectedId('');
      setPhoneInput('');
      setMessage('');
    }
  }, [open, initialContactId, contacts]);

  const handleSelectContact = (contact: WhatsAppContactTarget) => {
    setSelectedId(contact.id);
    setPhoneInput(formatWhatsAppDisplay(contact.phone));
    setMessage(
      contact.defaultMessage ||
        contact.templates?.[0]?.text ||
        `Assalamu'alaikum ${contact.name}. `
    );
    setCopied(false);
  };

  if (!open) return null;

  const waUrl = buildWhatsAppUrl(phoneInput, message);
  const intlPhone = toWhatsAppInternational(phoneInput);
  const phoneValid = intlPhone.length >= 10;

  const handleCopy = async () => {
    if (!message.trim()) return;
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback not critical
    }
  };

  const getInitials = (name: string) =>
    (name || 'WA')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wa-composer-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-3xl bg-white border border-[#E6E1D6] shadow-2xl overflow-hidden max-h-[86vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Clean Modern Header */}
        <div className="px-4 py-3.5 bg-gradient-to-r from-[#0B4F4A] via-[#0F766E] to-[#115E59] text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-white/15 border border-white/25 text-white flex items-center justify-center shrink-0">
              <MessageCircle className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3
                id="wa-composer-title"
                className="text-sm font-bold text-white leading-tight truncate"
              >
                {title}
              </h3>
              {subtitle && (
                <p className="text-[11px] text-emerald-100/90 truncate mt-0.5">
                  {subtitle}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog WhatsApp"
            className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3.5 overflow-y-auto flex-1">
          {/* Compact Contact Picker */}
          {contacts.length > 1 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
                  Pilih Kontak ({contacts.length})
                </span>
                {contacts.length > 4 && (
                  <div className="relative w-40">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={contactSearch}
                      onChange={(e) => setContactSearch(e.target.value)}
                      placeholder="Cari..."
                      className="w-full h-7 pl-7 pr-2 rounded-full bg-[#F9F7F2] border border-[#E6E1D6] text-[11px] focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                )}
              </div>

              <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
                {filteredContacts.map((c) => {
                  const active = selectedContact?.id === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => handleSelectContact(c)}
                      className={`min-w-[136px] max-w-[175px] shrink-0 rounded-2xl border p-2.5 flex items-center gap-2.5 text-left transition-all ${
                        active
                          ? 'bg-emerald-50 border-emerald-400 ring-1 ring-emerald-200'
                          : 'bg-white border-[#E6E1D6] hover:bg-slate-50'
                      }`}
                    >
                      <div
                        className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                          active
                            ? 'bg-[#0F766E] text-white'
                            : 'bg-[#EEF3FA] text-[#112D57]'
                        }`}
                      >
                        {getInitials(c.name)}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#112D57] truncate">
                          {c.name}
                        </div>
                        <div className="text-[10px] text-slate-500 truncate">
                          {c.roleLabel}
                        </div>
                      </div>
                    </button>
                  );
                })}
                {filteredContacts.length === 0 && (
                  <div className="w-full py-3 text-center text-xs text-slate-400">
                    Tidak ditemukan
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Selected Recipient Summary + Number */}
          <div className="rounded-2xl bg-[#F9F7F2] border border-[#E6E1D6] p-3 flex items-center gap-3">
            {selectedContact && (
              <div className="w-10 h-10 rounded-full bg-emerald-100 text-[#0F766E] flex items-center justify-center text-xs font-bold shrink-0">
                {getInitials(selectedContact.name)}
              </div>
            )}
            <div className="min-w-0 flex-1">
              {selectedContact && (
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-bold text-[#112D57] truncate">
                    {selectedContact.name}
                  </div>
                  <span className="text-[10px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full shrink-0 truncate max-w-[120px]">
                    {selectedContact.roleLabel}
                  </span>
                </div>
              )}
              {lockPhoneInput ? (
                <div className="mt-1 flex items-center gap-1.5 text-[11px] font-mono-num text-slate-600">
                  <Smartphone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">
                    {phoneInput || 'Nomor WA belum tersedia'}
                  </span>
                </div>
              ) : (
                <div className="relative mt-1.5">
                  <Smartphone className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    placeholder="081234567890"
                    className="w-full h-9 pl-8 pr-2.5 rounded-xl bg-white border border-[#E6E1D6] text-xs font-mono-num focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              )}
            </div>
          </div>

          {!phoneValid && (
            <div className="flex items-center gap-1.5 text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>
                {lockPhoneInput
                  ? 'Nomor WA belum terdaftar.'
                  : 'Nomor WA minimal 10 digit.'}
              </span>
            </div>
          )}

          {/* Quick Template Pills */}
          {selectedContact?.templates && selectedContact.templates.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 -mx-1 px-1">
              {selectedContact.templates.map((tpl) => (
                <button
                  key={tpl.label}
                  type="button"
                  onClick={() => setMessage(tpl.text)}
                  className="h-8 px-3 rounded-full bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[#0F766E] text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors"
                >
                  {tpl.label}
                </button>
              ))}
            </div>
          )}

          {/* Message Input */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
                Pesan
              </span>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-slate-800"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span className="text-emerald-700">Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Salin</span>
                  </>
                )}
              </button>
            </div>
            <textarea
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Tulis pesan singkat..."
              className="w-full p-3 rounded-2xl bg-[#F9F7F2]/60 border border-[#E6E1D6] text-xs leading-relaxed focus:outline-none focus:bg-white focus:ring-2 focus:ring-emerald-500 resize-none"
            />
          </div>
        </div>

        {/* Clean Action Footer */}
        <div className="px-4 py-3 bg-white border-t border-slate-100 flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="h-11 px-4 rounded-2xl border border-[#E6E1D6] bg-white hover:bg-slate-50 text-xs font-semibold text-slate-600 shrink-0"
          >
            Tutup
          </button>
          {phoneValid && waUrl ? (
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onClose}
              className="flex-1 h-11 px-4 rounded-2xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold inline-flex items-center justify-center gap-2 shadow-sm active:scale-[0.99] transition-all"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Kirim WhatsApp</span>
              <ExternalLink className="w-3.5 h-3.5 opacity-80" />
            </a>
          ) : (
            <button
              type="button"
              disabled
              className="flex-1 h-11 px-4 rounded-2xl bg-slate-200 text-slate-400 text-xs font-bold inline-flex items-center justify-center gap-2 cursor-not-allowed"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Kirim WhatsApp</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
