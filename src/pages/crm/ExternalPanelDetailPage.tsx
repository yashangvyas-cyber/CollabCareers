import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import CRMLayout from '../../components/CRMLayout';
import { emailKey, findApplicationId, getExternalPanelDirectory, interviewStatusOf, panelReplyOf, INTERVIEW_STATUS_PILL, PANEL_REPLY_PILL } from '../../lib/externalPanel';
import type { InterviewStatusLabel, PanelReplyLabel } from '../../lib/externalPanel';
import { useApp } from '../../store/AppContext';

/* Frame copied from this prototype's Job detail page (CRMJobDetailPage: left info panel + right pane
   with a tab bar). Tables use the live config table classes (config__interview_rounds.html).
   DIVERGES: NEW — CollabCRM has no external panel detail page today. */

const PAGE_SIZE = 10;
const TH = '2xl:py-2.5 py-1.5 2xl:px-6 px-4 whitespace-nowrap 2xl:text-sm text-xs font-medium text-gray-600 text-left bg-gray-50';
const TDW = '2xl:px-6 px-4 2xl:py-2.5 py-1.5 2xl:text-sm text-xs text-gray-600 text-left';
const TD = 'whitespace-nowrap 2xl:px-6 px-4 2xl:py-2.5 py-1.5 2xl:text-sm text-xs text-gray-600 text-left';

function stamp(iso?: string) {
  if (!iso) return '-';
  const d = new Date(iso);
  return `${String(d.getDate()).padStart(2, '0')}-${d.toLocaleString('en-US', { month: 'short' })}-${d.getFullYear()}, ${d.toLocaleString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })}`;
}

type Tab = 'interviews' | 'applications';

export default function ExternalPanelDetailPage() {
  const { email = '' } = useParams();
  const { externalInvites, externalPanelMembers, applications, jobs } = useApp();
  const [tab, setTab] = useState<Tab>('interviews');
  const [page, setPage] = useState(1);

  const member = useMemo(() =>
    getExternalPanelDirectory(externalInvites, externalPanelMembers).find(m => emailKey(m.email) === emailKey(decodeURIComponent(email))),
  [email, externalInvites, externalPanelMembers]);

  const { interviews, apps } = useMemo(() => {
    const interviewMap = new Map<string, { key: string; candidateId: string; candidate: string; job: string; bu: string; round: string; date: string; time: string; interviewStatus: InterviewStatusLabel; reply: PanelReplyLabel; sortDate: string }>();
    const appMap = new Map<string, { key: string; candidateId: string; candidate: string; job: string; bu: string; rounds: number; last: string }>();
    for (const invite of member?.invites ?? []) {
      const { context: c } = invite;
      const appId = invite.job_application_id ?? findApplicationId(applications, jobs, invite.candidateId, c.jobTitle, c.businessUnit);
      const appKey = appId ?? `${invite.candidateId}|${c.jobTitle}|${c.businessUnit}`;
      const ivKey = `${appKey}|${invite.roundId}`;
      const prev = interviewMap.get(ivKey);
      if (!prev || invite.createdAt >= prev.sortDate) {
        interviewMap.set(ivKey, { key: ivKey, candidateId: invite.candidateId, candidate: c.candidateName, job: c.jobTitle, bu: c.businessUnit, round: c.roundName, date: c.interviewDate, time: c.interviewTime, interviewStatus: interviewStatusOf(invite), reply: panelReplyOf(invite), sortDate: invite.createdAt });
      }
      const a = appMap.get(appKey) ?? { key: appKey, candidateId: invite.candidateId, candidate: c.candidateName, job: c.jobTitle, bu: c.businessUnit, rounds: 0, last: '' };
      appMap.set(appKey, a);
    }
    for (const iv of interviewMap.values()) {
      const a = [...appMap.values()].find(x => iv.key.startsWith(x.key + '|'));
      if (a) { a.rounds += 1; if (iv.sortDate > a.last) a.last = iv.sortDate; }
    }
    return {
      interviews: [...interviewMap.values()].sort((x, y) => y.sortDate.localeCompare(x.sortDate)),
      apps: [...appMap.values()].sort((x, y) => y.last.localeCompare(x.last)),
    };
  }, [member, applications, jobs]);

  if (!member) {
    return (
      <CRMLayout breadcrumbs={[{ label: 'Config', path: '/crm/config' }, { label: 'External Panelists', path: '/crm/config/external-panel' }]}>
        <p className="text-sm text-gray-600">Open a member from <Link to="/crm/config/external-panel" className="text-[#3538CD] font-medium">External Panelists</Link>.</p>
      </CRMLayout>
    );
  }

  const name = `${member.firstName} ${member.lastName}`.trim() || member.email;
  const rows = tab === 'interviews' ? interviews : apps;
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const from = (page - 1) * PAGE_SIZE;
  const switchTab = (next: Tab) => { setTab(next); setPage(1); };

  return (
    <CRMLayout breadcrumbs={[
      { label: 'Config', path: '/crm/config' },
      { label: 'External Panelists', path: '/crm/config/external-panel' },
      { label: name },
    ]}>
      <div className="-mx-6 -mb-8 flex" style={{ minHeight: 'calc(100vh - 132px)' }}>
        {/* Left info panel */}
        <aside className="w-[260px] shrink-0 bg-white border-r border-[#E5E7EB] overflow-y-auto">
          <div className="p-4 border-b border-[#E5E7EB]">
            <p className="text-base font-semibold text-[#111827] break-words">{name}</p>
            <p className="text-xs text-[#6B7280] mt-0.5 break-all">{member.email}</p>
            <div className="flex gap-2 mt-3 flex-wrap">
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border border-[#C7D2FE] bg-[#EEF2FF] text-[#4F46E5]">External Panelist</span>
            </div>
          </div>
          <div className="p-4 border-b border-[#E5E7EB] flex flex-col gap-3">
            <div className="flex justify-between items-center">
              <span className="text-xs text-[#9CA3AF]">Interviews</span>
              <span className="text-xs font-medium text-[#374151]">{interviews.length}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-xs text-[#9CA3AF]">Job Applications</span>
              <span className="text-xs font-medium text-[#374151]">{apps.length}</span>
            </div>
          </div>
          <div className="p-4 flex flex-col gap-3">
            <div>
              <p className="text-xs text-[#9CA3AF]">Created by</p>
              <p className="text-xs font-medium text-[#374151] mt-0.5">{member.createdBy}</p>
              <p className="text-xs text-[#6B7280]">{stamp(member.createdAt)}</p>
            </div>
            <div>
              <p className="text-xs text-[#9CA3AF]">Updated by</p>
              <p className="text-xs font-medium text-[#374151] mt-0.5">{member.updatedBy ?? '-'}</p>
              {member.updatedAt && <p className="text-xs text-[#6B7280]">{stamp(member.updatedAt)}</p>}
            </div>
          </div>
        </aside>

        {/* Right pane */}
        <div className="flex-1 flex flex-col min-w-0 bg-[#F4F5FA]">
          <div className="bg-white border-b border-[#E5E7EB] px-5 py-2 flex items-center">
            <nav className="flex gap-1">
              {([['interviews', 'Interviews', interviews.length], ['applications', 'Job Applications', apps.length]] as const).map(([key, label, count]) => (
                <button key={key} type="button" onClick={() => switchTab(key)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${tab === key ? 'text-[#4F46E5] bg-[#EEF2FF]' : 'text-[#6B7280] hover:text-[#374151] hover:bg-[#F3F4F6]'}`}>
                  {label}
                  <span className={`ml-1.5 text-xs border rounded-full px-1.5 py-0 ${tab === key ? 'border-[#4F46E5] text-[#4F46E5]' : 'border-[#D1D5DB] text-[#6B7280]'}`}>{count}</span>
                </button>
              ))}
            </nav>
          </div>

          <div className="flex-1 overflow-y-auto p-4">
            <div className="rounded-lg bg-white border border-gray-200">
              <div className="overflow-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead>
                    {tab === 'interviews' ? (
                      <tr>{['No.', 'Candidate', 'Job', 'Business Unit', 'Round', 'Interview Date', 'Interview Status', 'Availability'].map(h => <th key={h} className={TH}>{h}</th>)}</tr>
                    ) : (
                      <tr>{['No.', 'Candidate', 'Job', 'Business Unit', 'Rounds with this member'].map(h => <th key={h} className={TH}>{h}</th>)}</tr>
                    )}
                  </thead>
                  <tbody className="divide-y divide-[#EAEAEA] bg-white">
                    {tab === 'interviews' && interviews.slice(from, from + PAGE_SIZE).map((iv, i) => (
                      <tr key={iv.key} className="h-[65px] group hover:bg-gray-50">
                        <td className={`${TD} w-[1%]`}><p className="text-gray-900 font-medium">{from + i + 1}</p></td>
                        <td className={TDW}><Link to={`/crm/candidates/${iv.candidateId}`} className="text-[#3538CD] font-medium hover:underline">{iv.candidate}</Link></td>
                        <td className={TDW}>{iv.job}</td>
                        <td className={TDW}>{iv.bu}</td>
                        <td className={TDW}>{iv.round}</td>
                        <td className={TD}><p>{iv.date}</p><p>{iv.time}</p></td>
                        <td className={TD}><span className={`inline-flex w-max items-center rounded-2xl border font-medium capitalize py-0.5 px-2.5 text-xs ${INTERVIEW_STATUS_PILL[iv.interviewStatus]}`}>{iv.interviewStatus}</span></td>
                        <td className={TD}><span className={`inline-flex w-max items-center rounded-full border text-[10px] font-semibold px-2 py-0.5 ${PANEL_REPLY_PILL[iv.reply]}`}>{iv.reply}</span></td>
                      </tr>
                    ))}
                    {tab === 'applications' && apps.slice(from, from + PAGE_SIZE).map((a, i) => (
                      <tr key={a.key} className="h-[65px] group hover:bg-gray-50">
                        <td className={`${TD} w-[1%]`}><p className="text-gray-900 font-medium">{from + i + 1}</p></td>
                        <td className={TD}><Link to={`/crm/candidates/${a.candidateId}`} className="text-[#3538CD] font-medium hover:underline">{a.candidate}</Link></td>
                        <td className={TD}>{a.job}</td>
                        <td className={TD}>{a.bu}</td>
                        <td className={TD}>{a.rounds}</td>
                      </tr>
                    ))}
                    {rows.length === 0 && (
                      <tr><td colSpan={7} className="px-6 py-8 text-center text-sm text-gray-600">
                        {name} is ready to pick in Schedule Interview. Interviews show here once they are scheduled.
                      </td></tr>
                    )}
                  </tbody>
                </table>
              </div>
              <div className="px-4 py-3 flex items-center justify-between border-t border-gray-200">
                <span className="text-xs text-gray-500">{rows.length === 0 ? '0' : `${from + 1}-${Math.min(from + PAGE_SIZE, rows.length)}`} of {rows.length}</span>
                <div className="flex items-center gap-1">
                  <button type="button" disabled={page === 1} onClick={() => setPage(page - 1)}
                    className="px-3 py-1.5 text-xs text-[#6B7280] border border-[#E5E7EB] rounded-lg hover:bg-[#F9FAFB] disabled:opacity-50">← Previous</button>
                  {Array.from({ length: pageCount }, (_, i) => i + 1).map(n => (
                    <button key={n} type="button" onClick={() => setPage(n)}
                      className={n === page ? 'w-7 h-7 text-xs font-semibold bg-[#4F46E5] text-white rounded-lg' : 'w-7 h-7 text-xs text-[#6B7280] rounded-lg hover:bg-[#F9FAFB]'}>{n}</button>
                  ))}
                  <button type="button" disabled={page === pageCount} onClick={() => setPage(page + 1)}
                    className="px-3 py-1.5 text-xs text-[#6B7280] border border-[#E5E7EB] rounded-lg hover:bg-[#F9FAFB] disabled:opacity-50">Next →</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </CRMLayout>
  );
}
