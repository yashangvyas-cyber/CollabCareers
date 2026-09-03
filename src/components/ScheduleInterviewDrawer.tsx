import { useState, useMemo, useRef, useEffect } from 'react';
import type { ReactNode } from 'react';
import { X, Info, Plus, Search, ChevronDown, Check, AlertTriangle } from 'lucide-react';
import { useApp } from '../store/AppContext';
import type { ExternalInvite, ExternalInviteContext } from '../store/types';
import { BUSINESS_UNITS } from '../lib/businessUnits';

export interface ScheduleDrawerProps {
  candidateName: string;
  candidateId: string;
  jobTitle: string;
  businessUnit: string;
  evaluationCriteria: string[];
  resumeUrl?: string;
  roundCount: number;
  open: boolean;
  onClose: () => void;
  onScheduled: (msg: string) => void;
}

const ROUND_OPTIONS = ['Technical Round', 'HR Screening', 'Portfolio Review', 'Aptitude Test', 'Culture Fit', 'Final Round'];
/* Internal staff who can sit on a panel. Emails are held here so an external
   invite can be blocked when it points at someone who is already internal —
   inviting a colleague through the external (token-gated) flow would give them
   a login-free link they don't need and shouldn't have. */
const INTERNAL_PANEL: { name: string; email: string }[] = [
  { name: 'Super User',    email: 'super.user@mindinventory.com' },
  { name: 'Sarah Chen',    email: 'sarah.chen@mindinventory.com' },
  { name: 'James Wilson',  email: 'james.wilson@mindinventory.com' },
  { name: 'Michael Park',  email: 'michael.park@mindinventory.com' },
  { name: 'Lisa Ray',      email: 'lisa.ray@mindinventory.com' },
  { name: 'David Kim',     email: 'david.kim@mindinventory.com' },
];
const PANEL_OPTIONS = INTERNAL_PANEL.map(p => p.name);
const ONLINE_MEETING_TYPES = ['Telephonic', 'Meeting Link', 'Google Meet', 'Microsoft Teams'];
const DURATIONS = ['15', '30', '45', '60', 'Custom'];

type SavedPanelist = { firstName: string; lastName: string; email: string };

function Label({ children, req }: { children: ReactNode; req?: boolean }) {
  return (
    <label className="block text-[12px] font-semibold text-[#6B7280] mb-1.5">
      {children}{req && <span className="text-red-500"> *</span>}
    </label>
  );
}

export default function ScheduleInterviewDrawer({
  candidateName, candidateId, jobTitle, businessUnit, evaluationCriteria,
  resumeUrl, roundCount, open, onClose, onScheduled,
}: ScheduleDrawerProps) {
  const { addExternalPanelists, externalInvites } = useApp();

  const [schedRound, setSchedRound] = useState('');
  const [schedEvalCriteria, setSchedEvalCriteria] = useState<string[]>([]);
  const [schedPanel, setSchedPanel] = useState<string[]>([]);
  const [schedMode, setSchedMode] = useState<'Online' | 'Offline'>('Online');
  const [schedDate, setSchedDate] = useState('');
  const [schedTime, setSchedTime] = useState('');
  const [schedMeetingType, setSchedMeetingType] = useState('Google Meet');
  const [schedDuration, setSchedDuration] = useState('60');
  const [schedCustomDuration, setSchedCustomDuration] = useState('');
  const [schedAdditionalInfo, setSchedAdditionalInfo] = useState('');
  const [sendEmailCandidate, setSendEmailCandidate] = useState(true);
  const [sendEmailPanel, setSendEmailPanel] = useState(true);
  const [extFirst, setExtFirst] = useState('');

  // Demo helper — one click fills the three fields with a fresh fake panelist.
  const DEMO_PANELISTS = [
    { f: 'Priya', l: 'Raghavan' }, { f: 'Marcus', l: 'Webb' }, { f: 'Sofia', l: 'Lindqvist' },
    { f: 'Kenji', l: 'Watanabe' }, { f: 'Fatima', l: 'Rashid' }, { f: 'Diego', l: 'Moreno' },
    { f: 'Anika', l: 'Bose' }, { f: 'Tomas', l: 'Novak' }, { f: 'Leila', l: 'Haddad' }, { f: 'Owen', l: 'Fletcher' },
  ];
  const fillDemoPanelist = () => {
    const taken = new Set(extPanelists.map(p => p.email.toLowerCase()));
    const pool = DEMO_PANELISTS.filter(p => !taken.has(`${p.f}.${p.l}@external.com`.toLowerCase()));
    const from = pool.length ? pool : DEMO_PANELISTS;
    const pick = from[Math.floor(Math.random() * from.length)];
    setExtFirst(pick.f);
    setExtLast(pick.l);
    setExtEmail(`${pick.f}.${pick.l}@external.com`.toLowerCase());
    setExtError('');
  };
  const [extLast, setExtLast] = useState('');
  const [extEmail, setExtEmail] = useState('');
  const [extPanelists, setExtPanelists] = useState<{ firstName: string; lastName: string; email: string; isNew?: boolean }[]>([]);
  const [extError, setExtError] = useState('');
  const [extEnabled, setExtEnabled] = useState(false);
  /* The ad-hoc form is collapsed by default — picking someone already on record
     is the common case, so the drawer opens on the short version. */
  const [extShowNew, setExtShowNew] = useState(false);
  const [extQuery, setExtQuery] = useState('');
  const [extOpen, setExtOpen] = useState(false);
  /* Rule 2: an ad-hoc email that already exists on record isn't an error — offer
     the saved record instead of silently creating a near-duplicate. */
  const [extDupSuggestion, setExtDupSuggestion] = useState<SavedPanelist | null>(null);
  const extBoxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (extBoxRef.current && !extBoxRef.current.contains(e.target as Node)) setExtOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  /* Every external panelist ever invited, de-duplicated by email. This is the
     "directory" — no separate store is needed, it grows as people get invited. */
  const savedPanelists = useMemo<SavedPanelist[]>(() => {
    const byEmail = new Map<string, SavedPanelist>();
    for (const inv of externalInvites) {
      const key = inv.email.trim().toLowerCase();
      if (!key || byEmail.has(key)) continue;
      const first = inv.firstName ?? inv.name?.split(' ')[0] ?? '';
      const last = inv.lastName ?? inv.name?.split(' ').slice(1).join(' ') ?? '';
      byEmail.set(key, { firstName: first, lastName: last, email: inv.email.trim() });
    }
    return [...byEmail.values()].sort((a, b) =>
      `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`));
  }, [externalInvites]);

  const addedEmails = useMemo(
    () => new Set(extPanelists.map(p => p.email.toLowerCase())),
    [extPanelists]);

  /* Rule 1: anyone already on this round drops out of the list entirely. */
  const savedOptions = useMemo(() => {
    const q = extQuery.trim().toLowerCase();
    return savedPanelists
      .filter(p => !addedEmails.has(p.email.toLowerCase()))
      .filter(p => !q
        || `${p.firstName} ${p.lastName}`.toLowerCase().includes(q)
        || p.email.toLowerCase().includes(q));
  }, [savedPanelists, addedEmails, extQuery]);

  const selectSaved = (p: SavedPanelist) => {
    setExtPanelists(prev => [...prev, { ...p }]);
    setExtQuery('');
    setExtError('');
    setExtDupSuggestion(null);
  };

  const handleAddExtPanelist = () => {
    const firstName = extFirst.trim();
    const lastName = extLast.trim();
    const email = extEmail.trim();
    if (!firstName || !lastName || !email) {
      setExtError('First name, last name and email are all required.');
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      setExtError(`"${email}" is not a valid email address.`);
      return;
    }
    if (extPanelists.some(p => p.email.toLowerCase() === email.toLowerCase())) {
      setExtError('This email has already been added.');
      return;
    }
    // Rule 3 — an internal colleague must not be invited through the external,
    // token-gated flow. Hard block.
    const internal = INTERNAL_PANEL.find(m => m.email.toLowerCase() === email.toLowerCase());
    if (internal) {
      setExtDupSuggestion(null);
      setExtError(`${internal.name} is an internal panel member — add them under Interview Panel instead.`);
      return;
    }
    // Rule 2 — already on record: don't create a second copy, offer the saved one.
    const known = savedPanelists.find(p => p.email.toLowerCase() === email.toLowerCase());
    if (known) {
      setExtError('');
      setExtDupSuggestion(known);
      return;
    }
    setExtPanelists(prev => [...prev, { firstName, lastName, email, isNew: true }]);
    setExtFirst(''); setExtLast(''); setExtEmail(''); setExtError(''); setExtDupSuggestion(null);
  };

  const resetForm = () => {
    setSchedRound(''); setSchedEvalCriteria([]); setSchedPanel([]); setSchedMode('Online');
    setSchedDate(''); setSchedTime(''); setSchedMeetingType('Google Meet');
    setSchedDuration('60'); setSchedCustomDuration(''); setSchedAdditionalInfo('');
    setSendEmailCandidate(true); setSendEmailPanel(true);
    setExtFirst(''); setExtLast(''); setExtEmail(''); setExtPanelists([]); setExtError(''); setExtEnabled(false);
    setExtShowNew(false); setExtQuery(''); setExtOpen(false); setExtDupSuggestion(null);
  };

  const handleSubmit = () => {
    const bu = businessUnit || 'MindInventory';
    const buInfo = BUSINESS_UNITS[bu];
    const roundId = `sched-${Date.now()}`;
    const roundNo = roundCount + 1;
    const roundName = schedRound || 'Technical Round';
    const durationMinutes = schedDuration === 'Custom' ? (parseInt(schedCustomDuration) || 60) : parseInt(schedDuration);
    const criteria = schedEvalCriteria.length ? schedEvalCriteria : evaluationCriteria;
    const ctx: ExternalInviteContext = {
      candidateName,
      cvUrl: resumeUrl,
      jobTitle,
      businessUnit: bu,
      roundName,
      mode: schedMode,
      meetingType: schedMode === 'Online' ? schedMeetingType : undefined,
      meetingLink: schedMode === 'Online' ? 'https://meet.google.com/new-link' : undefined,
      venueAddress: schedMode === 'Offline' ? buInfo?.address : undefined,
      interviewDate: schedDate ? new Date(schedDate).toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' }) : 'TBD',
      interviewTime: schedTime || 'TBD',
      durationMinutes,
      timezoneLabel: 'IST (GMT+5:30)',
      evaluationCriteria: criteria,
      interviewPanel: schedPanel,
      scheduledByName: 'Sarah Chen',
      scheduledByRole: 'Talent Acquisition Specialist',
      scheduledAt: new Date().toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' }),
      additionalInfo: schedAdditionalInfo || '-',
      interviewStatus: 'Scheduled',
      panelSuggestion: 'Pending',
    };
    const newInvites: ExternalInvite[] = extPanelists.map((p, i) => ({
      id: `ext-new-${Date.now()}-${i}`,
      email: p.email,
      firstName: p.firstName,
      lastName: p.lastName,
      name: `${p.firstName} ${p.lastName}`,
      accessToken: `ext-new-${Date.now()}-${i}`,
      status: 'Invited' as const,
      candidateId,
      roundId,
      roundNo,
      context: ctx,
      createdAt: new Date().toISOString(),
    }));
    if (newInvites.length > 0) {
      addExternalPanelists(newInvites);
    }
    onScheduled(`Interview "${roundName}" scheduled successfully${newInvites.length > 0 ? `. ${newInvites.length} external panelist(s) invited.` : '.'}`);
    resetForm();
  };

  if (!open) return null;

  const inputCls = 'w-full border border-[#E5E7EB] rounded-lg px-3 py-2.5 text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#3538CD]/20 focus:border-[#3538CD]';

  return (
    <>
      <div className="fixed inset-0 bg-black/30 z-40" onClick={onClose} />
      <div className="fixed top-0 right-0 h-full w-[500px] bg-white shadow-2xl z-50 flex flex-col animate-[slideIn_0.3s_ease-out]">
        {/* Header */}
        <div className="flex items-start justify-between px-6 py-4 border-b border-[#E5E7EB]">
          <div>
            <h2 className="text-lg font-bold text-[#111827]">Schedule Interview</h2>
            <div className="flex items-center gap-2 mt-2">
              <span className="inline-flex items-center rounded-full bg-[#EEF4FF] text-[#3538CD] px-2.5 py-0.5 text-xs font-semibold">{candidateName}</span>
              <span className="inline-flex items-center rounded-full bg-[#FDF6E3] text-[#B45309] px-2.5 py-0.5 text-xs font-semibold">{jobTitle}</span>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-[#F9FAFB] transition-colors -mr-1.5">
            <X className="w-5 h-5 text-[#9CA3AF]" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Round Name + Evaluation Criteria */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label req>Round Name</Label>
              <select value={schedRound} onChange={e => setSchedRound(e.target.value)} className={`${inputCls} bg-white ${!schedRound ? 'text-[#9CA3AF]' : ''}`}>
                <option value="">Select</option>
                {ROUND_OPTIONS.map(r => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>
            <div>
              <Label req>Evaluation Criteria</Label>
              <select value="" onChange={e => { if (e.target.value && !schedEvalCriteria.includes(e.target.value)) setSchedEvalCriteria(c => [...c, e.target.value]); }} className={`${inputCls} bg-white text-[#9CA3AF]`}>
                <option value="">Select</option>
                {evaluationCriteria.filter(c => !schedEvalCriteria.includes(c)).map(c => <option key={c} value={c}>{c}</option>)}
              </select>
              {schedEvalCriteria.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {schedEvalCriteria.map(c => (
                    <span key={c} className="inline-flex items-center gap-1 bg-[#F3F4F6] text-[#374151] rounded-md px-2 py-0.5 text-[11px] font-medium">
                      {c}
                      <button onClick={() => setSchedEvalCriteria(prev => prev.filter(x => x !== c))} className="text-[#9CA3AF] hover:text-red-500"><X className="w-3 h-3" /></button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Interview Panel (internal) */}
          <div>
            <Label req>Interview Panel</Label>
            <select value="" onChange={e => { if (e.target.value && !schedPanel.includes(e.target.value)) setSchedPanel(p => [...p, e.target.value]); }} className={`${inputCls} bg-white text-[#9CA3AF]`}>
              <option value="">Select</option>
              {PANEL_OPTIONS.filter(p => !schedPanel.includes(p)).map(p => <option key={p} value={p}>{p}</option>)}
            </select>
            {schedPanel.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {schedPanel.map(name => (
                  <span key={name} className="inline-flex items-center gap-1 bg-[#F3F4F6] text-[#374151] rounded-md px-2 py-0.5 text-[11px] font-medium">
                    {name}
                    <button onClick={() => setSchedPanel(p => p.filter(n => n !== name))} className="text-[#9CA3AF] hover:text-red-500"><X className="w-3 h-3" /></button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* External Panelists — the new feature field */}
          <div>
            {/* Heading row — checkbox gate sits inline, right of the label */}
            <div className="flex items-center justify-between mb-1.5">
              <div className="flex items-center gap-1.5">
                <label className="text-[12px] font-semibold text-[#6B7280]">External Panelists</label>
                <span className="group relative inline-flex">
                  <Info className="w-3.5 h-3.5 text-[#9CA3AF] cursor-help" />
                  <span className="pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-full mb-1.5 w-48 rounded-lg bg-[#111827] text-white text-[11px] leading-relaxed px-2.5 py-1.5 text-center opacity-0 group-hover:opacity-100 transition-opacity z-10 shadow-lg">
                    Bring in outside experts to help interview this candidate.
                  </span>
                </span>
              </div>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={extEnabled}
                  onChange={e => {
                    setExtEnabled(e.target.checked);
                    if (!e.target.checked) { setExtFirst(''); setExtLast(''); setExtEmail(''); setExtPanelists([]); setExtError(''); setExtShowNew(false); setExtQuery(''); setExtOpen(false); setExtDupSuggestion(null); }
                  }}
                  className="w-4 h-4 rounded border-[#D1D5DB] text-[#3538CD] focus:ring-[#3538CD]" />
                <span className="text-xs font-medium text-[#374151]">Invite external panelists</span>
              </label>
            </div>

            {extEnabled && (
              <div className="mt-2.5">
                {/* Saved panelists — the primary path. Mirrors staging's
                    .select-employee multi-select: search, pick, chips below. */}
                <div className="relative" ref={extBoxRef}>
                  <button type="button" onClick={() => setExtOpen(o => !o)}
                    className="w-full flex items-center gap-2 border border-[#E5E7EB] rounded-lg px-2.5 py-2 bg-white text-left focus:outline-none focus:ring-2 focus:ring-[#3538CD]/20 focus:border-[#3538CD]">
                    <Search className="w-3.5 h-3.5 text-[#9CA3AF] shrink-0" />
                    <span className="flex-1 text-sm text-[#9CA3AF] truncate">
                      {savedPanelists.length === 0
                        ? 'No previously invited panelists yet'
                        : 'Select from previously invited panelists…'}
                    </span>
                    <ChevronDown className={`w-4 h-4 text-[#9CA3AF] shrink-0 transition-transform ${extOpen ? 'rotate-180' : ''}`} />
                  </button>

                  {extOpen && (
                    <div className="absolute z-30 mt-1 w-full bg-white border border-[#E5E7EB] rounded-lg shadow-xl overflow-hidden">
                      <div className="p-2 border-b border-[#F3F4F6]">
                        <input autoFocus value={extQuery} onChange={e => setExtQuery(e.target.value)}
                          placeholder="Search by name or email"
                          className="w-full border border-[#E5E7EB] rounded-md px-2.5 py-1.5 text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#3538CD]" />
                      </div>
                      <div className="max-h-52 overflow-y-auto">
                        {savedOptions.length === 0 ? (
                          <p className="px-3 py-4 text-xs text-[#9CA3AF] text-center">
                            {savedPanelists.length === 0
                              ? 'Nobody has been invited externally yet — use "Invite someone new" below.'
                              : extQuery
                                ? `No panelist matches "${extQuery}".`
                                : 'Everyone on record is already added to this round.'}
                          </p>
                        ) : savedOptions.map(op => (
                          <button key={op.email} type="button" onClick={() => selectSaved(op)}
                            className="w-full text-left px-3 py-2 hover:bg-[#F4F5FA] transition-colors flex items-center gap-2">
                            <span className="w-6 h-6 rounded-full bg-[#EEF4FF] text-[#3538CD] text-[9px] font-black flex items-center justify-center shrink-0">
                              {`${op.firstName} ${op.lastName}`.split(' ').filter(Boolean).map(n => n[0]).join('').slice(0, 2).toUpperCase()}
                            </span>
                            <span className="min-w-0">
                              <span className="block text-xs font-semibold text-[#111827] truncate">{op.firstName} {op.lastName}</span>
                              <span className="block text-[11px] text-[#6B7280] truncate">{op.email}</span>
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Ad-hoc entry — collapsed by default so the common case stays one line. */}
                <button type="button"
                  onClick={() => { setExtShowNew(v => !v); setExtError(''); setExtDupSuggestion(null); }}
                  className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[#3538CD] hover:text-[#2d30b0] transition-colors">
                  {extShowNew ? <X className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                  {extShowNew ? 'Cancel' : 'Invite someone new'}
                </button>

                {extShowNew && (
                <div className="mt-1.5 border border-[#E5E7EB] rounded-lg p-2.5 space-y-2 bg-[#FAFAFB]">
                  <div className="grid grid-cols-2 gap-2">
                    <input value={extFirst} onChange={e => { setExtFirst(e.target.value); setExtError(''); setExtDupSuggestion(null); }}
                      onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleAddExtPanelist(); } }}
                      placeholder="First name"
                      className="w-full border border-[#E5E7EB] rounded-lg px-2.5 py-2 text-sm text-[#111827] placeholder:text-[#9CA3AF] bg-white focus:outline-none focus:ring-2 focus:ring-[#3538CD]/20 focus:border-[#3538CD]" />
                    <input value={extLast} onChange={e => { setExtLast(e.target.value); setExtError(''); setExtDupSuggestion(null); }}
                      onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleAddExtPanelist(); } }}
                      placeholder="Last name"
                      className="w-full border border-[#E5E7EB] rounded-lg px-2.5 py-2 text-sm text-[#111827] placeholder:text-[#9CA3AF] bg-white focus:outline-none focus:ring-2 focus:ring-[#3538CD]/20 focus:border-[#3538CD]" />
                  </div>
                  <div className="flex gap-2">
                    <input type="email" value={extEmail} onChange={e => { setExtEmail(e.target.value); setExtError(''); setExtDupSuggestion(null); }}
                      onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleAddExtPanelist(); } }}
                      placeholder="Email address"
                      className="flex-1 min-w-0 border border-[#E5E7EB] rounded-lg px-2.5 py-2 text-sm text-[#111827] placeholder:text-[#9CA3AF] bg-white focus:outline-none focus:ring-2 focus:ring-[#3538CD]/20 focus:border-[#3538CD]" />
                    <button type="button" onClick={handleAddExtPanelist}
                      className="shrink-0 inline-flex items-center gap-1 px-3.5 py-2 bg-[#3538CD] text-white text-xs font-semibold rounded-lg hover:bg-[#2d30b0] transition-colors">
                      <Plus className="w-3.5 h-3.5" /> Add
                    </button>
                  </div>
                  {/* Demo shortcut — fills the three fields with a fresh fake panelist */}
                  <button type="button" onClick={fillDemoPanelist}
                    className="block mt-1.5 text-[11px] font-semibold text-[#3538CD] hover:text-[#2d30b0] transition-colors">
                    ✨ Fill demo data
                  </button>
                </div>
                )}

                {/* Rule 2 — already on record. Not an error: offer the saved record. */}
                {extDupSuggestion && (
                  <div className="mt-2 flex items-start gap-2 rounded-lg border border-[#FEDF89] bg-[#FFFCF5] px-2.5 py-2">
                    <AlertTriangle className="w-3.5 h-3.5 text-[#B54708] shrink-0 mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-semibold text-[#B54708]">
                        {extDupSuggestion.firstName} {extDupSuggestion.lastName} has been invited before with this email.
                      </p>
                      <button type="button"
                        onClick={() => {
                          selectSaved(extDupSuggestion);
                          setExtFirst(''); setExtLast(''); setExtEmail(''); setExtShowNew(false);
                        }}
                        className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-[#3538CD] hover:text-[#2d30b0]">
                        <Check className="w-3 h-3" /> Use the saved panelist
                      </button>
                    </div>
                  </div>
                )}
                {extError && <p className="text-[11px] text-red-500 font-medium mt-1">{extError}</p>}
                {extPanelists.length > 0 && (
                  <div className="mt-2">
                    <p className="text-[11px] font-semibold text-[#6B7280] mb-1">{extPanelists.length} panelist{extPanelists.length > 1 ? 's' : ''} added</p>
                    {/* Capped height + own scrollbar — a long list never stretches the drawer */}
                    <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto pr-1">
                      {extPanelists.map(p => (
                        <span key={p.email} className="inline-flex items-center gap-1.5 max-w-full bg-[#EEF4FF] text-[#3538CD] border border-[#C7D2FE] rounded-md pl-2 pr-1 py-1 text-xs font-semibold">
                          <span className="truncate">{p.firstName} {p.lastName} <span className="font-normal text-[#6366F1]">({p.email})</span></span>
                          {/* Never invited before — worth knowing before the email goes out. */}
                          {p.isNew && (
                            <span className="shrink-0 text-[8px] font-black tracking-widest text-[#B54708] bg-[#FFFAEB] border border-[#FEDF89] rounded px-1 py-px">NEW</span>
                          )}
                          <button onClick={() => setExtPanelists(prev => prev.filter(x => x.email !== p.email))} className="shrink-0 text-[#6366F1] hover:text-red-500"><X className="w-3 h-3" /></button>
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Interview Mode */}
          <div>
            <Label req>Interview Mode</Label>
            <div className="inline-flex rounded-lg border border-[#E5E7EB] overflow-hidden">
              {(['Offline', 'Online'] as const).map(m => (
                <button key={m} onClick={() => setSchedMode(m)}
                  className={`px-6 py-2 text-sm font-semibold transition-colors ${schedMode === m ? 'bg-[#3538CD] text-white' : 'bg-white text-[#374151] hover:bg-[#F9FAFB]'}`}>
                  {m}
                </button>
              ))}
            </div>
          </div>

          {/* Date + Time */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label req>Interview Date</Label>
              <input type="date" value={schedDate} onChange={e => setSchedDate(e.target.value)} className={inputCls} />
            </div>
            <div>
              <Label req>Interview Time</Label>
              <input type="time" value={schedTime} onChange={e => setSchedTime(e.target.value)} className={inputCls} />
            </div>
          </div>

          {/* Online meeting type radios */}
          {schedMode === 'Online' && (
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              {ONLINE_MEETING_TYPES.map(mt => (
                <label key={mt} className="inline-flex items-center gap-2 cursor-pointer">
                  <input type="radio" name="meetingType" checked={schedMeetingType === mt} onChange={() => setSchedMeetingType(mt)}
                    className="w-4 h-4 text-[#3538CD] border-[#D1D5DB] focus:ring-[#3538CD]" />
                  <span className="text-sm text-[#374151]">{mt}</span>
                </label>
              ))}
            </div>
          )}

          {/* Duration segmented */}
          <div>
            <Label req>Interview Duration (Minutes)</Label>
            <div className="inline-flex rounded-lg border border-[#E5E7EB] overflow-hidden divide-x divide-[#E5E7EB]">
              {DURATIONS.map(d => (
                <button key={d} onClick={() => setSchedDuration(d)}
                  className={`px-4 py-2 text-sm font-semibold transition-colors ${schedDuration === d ? 'bg-[#3538CD] text-white' : 'bg-white text-[#374151] hover:bg-[#F9FAFB]'}`}>
                  {d}
                </button>
              ))}
            </div>
            {schedDuration === 'Custom' && (
              <input type="number" min={1} value={schedCustomDuration} onChange={e => setSchedCustomDuration(e.target.value)} placeholder="Enter minutes"
                className={`${inputCls} mt-2 w-40`} />
            )}
          </div>

          {/* Notification callout + email checkboxes */}
          <div className="rounded-lg bg-[#EFF6FF] border border-[#DBEAFE] p-3 space-y-2.5">
            <div className="flex gap-2">
              <Info className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
              <p className="text-[11px] leading-relaxed text-[#1D4ED8]">For future interviews, proceeding will send email notifications to the panel members and the candidate about the upcoming interview.</p>
            </div>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={sendEmailCandidate} onChange={e => setSendEmailCandidate(e.target.checked)} className="w-4 h-4 rounded border-[#93C5FD] text-[#2563EB] focus:ring-[#2563EB]" />
              <span className="text-xs font-semibold text-[#1E3A8A]">Send email to candidate</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={sendEmailPanel} onChange={e => setSendEmailPanel(e.target.checked)} className="w-4 h-4 rounded border-[#93C5FD] text-[#2563EB] focus:ring-[#2563EB]" />
              <span className="text-xs font-semibold text-[#1E3A8A]">Send email to panel</span>
            </label>
          </div>

          {/* Additional Information */}
          <div>
            <Label>Additional Information</Label>
            <textarea value={schedAdditionalInfo} onChange={e => setSchedAdditionalInfo(e.target.value)} rows={3} placeholder=""
              className={`${inputCls} resize-none`} />
          </div>
        </div>

        {/* Footer */}
        <div className="border-t border-[#E5E7EB] px-6 py-4 flex justify-start gap-3">
          <button onClick={onClose} className="px-5 py-2 text-sm font-semibold text-[#374151] border border-[#E5E7EB] rounded-lg hover:bg-[#F9FAFB] transition-colors">Cancel</button>
          <button onClick={handleSubmit}
            className="px-6 py-2 bg-[#3538CD] text-white text-sm font-semibold rounded-lg hover:bg-[#2d30b0] transition-colors">
            Schedule
          </button>
        </div>
      </div>
    </>
  );
}
