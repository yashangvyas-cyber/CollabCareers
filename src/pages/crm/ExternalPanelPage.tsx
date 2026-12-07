import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { Info, Search, Pencil, Trash2, X, Eye } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import CRMConfigNav from '../../components/CRMConfigNav';
import CRMLayout from '../../components/CRMLayout';
import { INPUT_CLASS } from '../../components/CRMFormField';
import { emailKey, findApplicationId, getExternalPanelDirectory } from '../../lib/externalPanel';
import { useApp } from '../../store/AppContext';

/* Skeleton copied from the live Recruitment › Config › Interview Rounds page
   (modules/recruitment/dom/config__interview_rounds.html): info banner → card header
   (title + count badge + Add) → grey search bar with Search button → table
   No. | name | … | Created by | Last modified by (Yashang 7-Dec; live Config says "Updated by") | Actions (edit + trash, sticky right). */

const PAGE_SIZE = 10;
const TH = '2xl:py-2.5 py-1.5 2xl:px-6 px-4 whitespace-nowrap 2xl:text-sm text-xs font-medium text-gray-600 text-left bg-gray-50';
const TDW = '2xl:px-6 px-4 2xl:py-2.5 py-1.5 2xl:text-sm text-xs text-gray-600 text-left';
const TD = 'whitespace-nowrap 2xl:px-6 px-4 2xl:py-2.5 py-1.5 2xl:text-sm text-xs text-gray-600 text-left';
// icon-sort in the live table: grey when idle; the active half turns indigo.
const sortSvg = (dir?: 'asc' | 'desc') => (
  <svg className="w-3.5 h-3.5 ml-1" viewBox="0 0 20 20" aria-hidden="true">
    <path d="M5 8l5-5 5 5H5z" className={dir === 'asc' ? 'fill-[#3538CD]' : 'fill-gray-300'} />
    <path d="M5 12l5 5 5-5H5z" className={dir === 'desc' ? 'fill-[#3538CD]' : 'fill-gray-300'} />
  </svg>
);

function formatStamp(iso?: string) {
  if (!iso) return '';
  const d = new Date(iso);
  const mon = d.toLocaleString('en-US', { month: 'short' });
  const time = d.toLocaleString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
  return `${String(d.getDate()).padStart(2, '0')}-${mon}-${d.getFullYear()}, ${time}`;
}

type SortKey = 'name' | 'interviews' | 'applications' | 'created' | 'updated';
type FormState = { mode: 'add' } | { mode: 'edit'; email: string; firstName: string; lastName: string; linked: boolean };

export default function ExternalPanelPage() {
  const { externalInvites, externalPanelMembers, applications, jobs, saveExternalPanelMember, removeExternalPanelMember, operationalConfig } = useApp();
  const navigate = useNavigate();
  const [draft, setDraft] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<{ key: SortKey; dir: 'asc' | 'desc' } | null>(null);
  const [form, setForm] = useState<FormState | null>(null);
  const [validation, setValidation] = useState('');
  const [toDelete, setToDelete] = useState<{ email: string; name: string } | null>(null);
  const [toast, setToast] = useState('');

  const members = useMemo(() =>
    getExternalPanelDirectory(externalInvites, externalPanelMembers).map(member => {
      const interviews = new Set<string>();
      const linkedApplications = new Set<string>();
      for (const invite of member.invites) {
        const { candidateId, context, job_application_id } = invite;
        const applicationId = job_application_id ?? findApplicationId(applications, jobs, candidateId, context.jobTitle, context.businessUnit);
        // DIVERGES: PROTOTYPE RULE — keep historical associations when the mock app has no matching ID.
        const applicationKey = applicationId ?? JSON.stringify([candidateId, context.jobTitle, context.businessUnit]);
        linkedApplications.add(applicationKey);
        interviews.add(JSON.stringify([applicationKey, invite.roundId]));
      }
      return { ...member, interviewCount: interviews.size, applicationCount: linkedApplications.size };
    }).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  [applications, jobs, externalInvites, externalPanelMembers]);

  const query = emailKey(search);
  const matches = members.filter(member =>
    `${member.firstName} ${member.lastName}`.toLowerCase().includes(query) || emailKey(member.email).includes(query));
  if (sort) {
    const value = (m: typeof matches[number]) => ({
      name: `${m.firstName} ${m.lastName}`.toLowerCase(), interviews: m.interviewCount, applications: m.applicationCount,
      created: m.createdAt, updated: m.updatedAt ?? '',
    })[sort.key];
    matches.sort((a, b) => { const x = value(a), y = value(b); const r = x < y ? -1 : x > y ? 1 : 0; return sort.dir === 'asc' ? r : -r; });
  }
  const sortIcon = (key: SortKey) => sortSvg(sort?.key === key ? sort.dir : undefined);
  const toggleSort = (key: SortKey) => {
    setSort(prev => prev?.key === key ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: key === 'name' ? 'asc' : 'desc' });
    setPage(1);
  };
  const pageCount = Math.max(1, Math.ceil(matches.length / PAGE_SIZE));
  const visible = matches.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  useEffect(() => {
    if (!toast) return;
    const timeout = setTimeout(() => setToast(''), 4000);
    return () => clearTimeout(timeout);
  }, [toast]);

  const closeForm = () => { setForm(null); setValidation(''); };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form) return;
    const fields = new FormData(event.currentTarget);
    const firstName = String(fields.get('first_name') ?? '').trim();
    const lastName = String(fields.get('last_name') ?? '').trim();
    const email = form.mode === 'edit' && form.linked ? form.email : String(fields.get('email') ?? '');
    const message = saveExternalPanelMember(form.mode === 'edit' ? form.email : null, firstName, lastName, email);
    if (message) { setValidation(message); return; }
    setToast(form.mode === 'add' ? 'External panelist added successfully.' : 'External panelist updated successfully.');
    closeForm();
    if (form.mode === 'add') { setDraft(''); setSearch(''); setPage(1); }
  };

  return (
    <CRMLayout breadcrumbs={[{ label: 'Config', path: '/crm/config' }, { label: 'External Panelists' }]}>
      <div className="flex gap-6">
        <CRMConfigNav />
        <div className="flex-1 min-w-0">
          {/* Info banner — same classes as the live config pages */}
          <div className="text-sm border flex gap-2 rounded-md items-start bg-indigo-25 border-indigo-300 text-indigo-700 mb-4 relative py-2 px-3">
            <Info className="w-4 h-4 flex-shrink-0 mt-[1px] text-indigo-700" />
            <p className="text-sm font-normal leading-snug">
              Keep the people from outside your company who join interviews. Recruiters pick them in Schedule Interview, and each row shows how many interviews and job applications they are part of.
            </p>
          </div>

          <div className="rounded-lg w-full bg-white border border-gray-200">
            {/* Card header */}
            <div className="w-full min-h-[50px] py-2 px-3 2xl:py-4 2xl:px-5 flex justify-between items-center rounded-t-lg">
              <div className="flex items-center gap-3">
                <p className="text-base 2xl:text-lg font-semibold text-gray-900">External Panelists</p>
                <div className="border flex w-max font-medium items-center border-indigo-200 bg-indigo-50 text-indigo-700 rounded-full text-xs py-0.5 px-2">
                  <span>{members.length}</span>
                </div>
              </div>
              <div className="flex gap-2">
                {/* Add is greyed out while Operational Config › Allow External Panelists is off (Yashang 7-Dec-2026) */}
                <button type="button" disabled={!operationalConfig.allowExternalPanel} title={operationalConfig.allowExternalPanel ? undefined : 'Turn on Allow External Panelists in Operational Config to add panelists'} onClick={() => setForm({ mode: 'add' })}
                  className="outline-none font-semibold rounded-lg border hover:opacity-90 disabled:cursor-not-allowed disabled:bg-indigo-200 disabled:hover:opacity-100 px-4 h-9 border-transparent bg-[#3538CD] text-white text-sm">
                  Add
                </button>
              </div>
            </div>

            {/* Search bar */}
            <form className="w-full bg-gray-200 p-2 flex gap-x-2 items-center"
              onSubmit={event => { event.preventDefault(); setSearch(draft); setPage(1); }}>
              <div className="w-full relative">
                <Search className="w-4 h-4 text-gray-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input type="search" aria-label="Search" placeholder="Search" value={draft}
                  onChange={event => { setDraft(event.target.value); if (!event.target.value) { setSearch(''); setPage(1); } }}
                  className={`${INPUT_CLASS} ps-9`} />
              </div>
              <button type="submit" className="outline-none font-semibold rounded-lg border h-9 px-4 border-indigo-200 bg-indigo-50 text-indigo-700 w-fit text-sm">
                Search
              </button>
            </form>

            {/* Table */}
            <div className="overflow-auto border-t border-gray-200">
              <table className="min-w-full divide-y divide-gray-200">
                <thead>
                  <tr>
                    <th className={TH}>No.</th>
                    <th className={TH} aria-sort={sort?.key === 'name' ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}><button type="button" onClick={() => toggleSort('name')} className="flex items-center">Name{sortIcon('name')}</button></th>
                    <th className={TH} aria-sort={sort?.key === 'interviews' ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}><button type="button" onClick={() => toggleSort('interviews')} className="flex items-center">Interviews{sortIcon('interviews')}</button></th>
                    <th className={TH} aria-sort={sort?.key === 'applications' ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}><button type="button" onClick={() => toggleSort('applications')} className="flex items-center">Job Applications{sortIcon('applications')}</button></th>
                    <th className={TH} aria-sort={sort?.key === 'created' ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}><button type="button" onClick={() => toggleSort('created')} className="flex items-center">Created by{sortIcon('created')}</button></th>
                    <th className={TH.replace('whitespace-nowrap', '')} aria-sort={sort?.key === 'updated' ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}><button type="button" onClick={() => toggleSort('updated')} className="flex items-center text-left">Last modified by{sortIcon('updated')}</button></th>
                    <th className={`${TH} sticky right-0 w-[110px]`}>Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAEAEA] bg-white">
                  {visible.map((member, index) => {
                    const name = `${member.firstName} ${member.lastName}`.trim() || member.email;
                    const linked = member.interviewCount > 0;
                    return (
                      <tr key={member.email} className="h-[65px] group hover:bg-gray-50">
                        <td className={`${TD} w-[1%]`}><p className="text-gray-900 font-medium">{(page - 1) * PAGE_SIZE + index + 1}</p></td>
                        <td className={TD}>
                          <p className="text-gray-900 font-medium">{name}</p>
                          <p className="2xl:text-sm text-xs block">{member.email}</p>
                        </td>
                        <td className={TD}>{member.interviewCount}</td>
                        <td className={TD}>{member.applicationCount}</td>
                        <td className={TDW}>
                          <p className="truncate max-w-full 2xl:text-sm text-xs capitalize">{member.createdBy}</p>
                          <p className="2xl:text-sm text-xs block">{formatStamp(member.createdAt)}</p>
                        </td>
                        <td className={TDW}>
                          <p className="truncate max-w-full 2xl:text-sm text-xs capitalize">{member.updatedBy ?? '-'}</p>
                          <p className="2xl:text-sm text-xs block">{formatStamp(member.updatedAt)}</p>
                        </td>
                        <td className={`${TD} w-[110px] sticky right-0 bg-white group-hover:bg-gray-50 border-l border-gray-200`}>
                          <div className="flex items-center gap-x-2.5 text-gray-600 text-lg">
                            <button type="button" aria-label={`View ${name}`} title="View"
                              onClick={() => navigate(`/crm/config/external-panel/${encodeURIComponent(member.email)}`)}
                              className="text-gray-600 cursor-pointer"><Eye className="w-[18px] h-[18px]" /></button>
                            <button type="button" aria-label={`Edit ${name}`} title="Edit"
                              onClick={() => setForm({ mode: 'edit', email: member.email, firstName: member.firstName, lastName: member.lastName, linked })}
                              className="text-gray-600 cursor-pointer"><Pencil className="w-[18px] h-[18px]" /></button>
                            <button type="button" aria-label={`Delete ${name}`}
                              title={linked ? 'This panelist is part of interviews, so the record stays' : 'Delete'}
                              disabled={linked}
                              onClick={() => setToDelete({ email: member.email, name })}
                              className={linked ? 'text-gray-300 cursor-not-allowed' : 'text-gray-600 cursor-pointer'}>
                              <Trash2 className="w-[18px] h-[18px]" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {visible.length === 0 && (
                    <tr><td colSpan={7} className="px-6 py-8 text-center text-sm text-gray-600">
                      {query ? 'Try another name or email.' : 'Click Add to keep your first external panel member here.'}
                    </td></tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination — same pattern as the Jobs list in this prototype */}
            <div className="px-4 py-3 flex items-center justify-between border-t border-gray-200">
              <span className="text-xs text-gray-500">
                {matches.length === 0 ? '0' : `${(page - 1) * PAGE_SIZE + 1}-${Math.min(page * PAGE_SIZE, matches.length)}`} of {matches.length}
              </span>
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

      {/* Add / Edit popup — frame copied from this prototype's existing confirm popups */}
      {form && (
        <div className="fixed inset-0 z-[300] flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <form key={form.mode === 'edit' ? form.email : 'add'} onSubmit={submit} onChange={() => setValidation('')}
            className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 overflow-hidden">
            <div className="flex items-center justify-between px-4 py-4">
              <p className="text-gray-900 font-semibold text-xl">{form.mode === 'add' ? 'Add External Panelist' : 'Edit External Panelist'}</p>
              <button type="button" onClick={closeForm} aria-label="Close"
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"><X className="w-4 h-4" /></button>
            </div>
            <hr className="border-t border-gray-200" />
            <div className="p-4 space-y-4">
              {([
                ['first_name', 'First Name', 'text', form.mode === 'edit' ? form.firstName : ''],
                ['last_name', 'Last Name', 'text', form.mode === 'edit' ? form.lastName : ''],
                ['email', 'Email', 'email', form.mode === 'edit' ? form.email : ''],
              ] as const).map(([key, label, type, value]) => {
                const locked = key === 'email' && form.mode === 'edit' && form.linked;
                return (
                  <div key={key}>
                    <div className="flex items-center gap-1 mb-1.5">
                      <label htmlFor={`external-${key}`} className="text-xs font-medium text-gray-700">{label}</label>
                      <span className="text-red-500 text-xs">*</span>
                    </div>
                    <input id={`external-${key}`} name={key} type={type} required defaultValue={value} disabled={locked}
                      placeholder={`Enter ${label.toLowerCase()}`} className={`${INPUT_CLASS} ${locked ? 'bg-gray-50 text-gray-500' : ''}`} />
                    {locked && <p className="mt-1 text-xs text-gray-500">The email stays the same because this panelist is part of interviews.</p>}
                  </div>
                );
              })}
              {validation && <p role="alert" className="text-xs text-red-600">{validation}</p>}
            </div>
            <div className="flex gap-3 px-4 pb-4">
              <button type="button" onClick={closeForm}
                className="flex-1 h-9 rounded-lg border border-gray-300 text-gray-700 text-sm font-semibold hover:bg-gray-50 transition-colors">Cancel</button>
              <button type="submit"
                className="flex-1 h-9 rounded-lg bg-[#3538CD] text-white text-sm font-semibold hover:bg-[#292bb0] transition-colors">Save</button>
            </div>
          </form>
        </div>
      )}

      {/* Delete confirm — same frame as the prototype's "Are you sure" popups */}
      {toDelete && (
        <div className="fixed inset-0 z-[300] flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 overflow-hidden">
            <div className="flex items-center justify-between px-4 py-4">
              <p className="text-gray-900 font-semibold text-xl">Confirm — <span className="text-red-600">Delete</span></p>
              <button type="button" onClick={() => setToDelete(null)} aria-label="Close"
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"><X className="w-4 h-4" /></button>
            </div>
            <hr className="border-t border-gray-200" />
            <div className="p-4">
              <div className="flex rounded-xl border border-red-300 bg-red-50 text-red-700 text-sm p-4">
                <h3 className="font-semibold">Are you sure you want to delete {toDelete.name}?</h3>
              </div>
            </div>
            <div className="flex gap-3 px-4 pb-4">
              <button type="button" onClick={() => setToDelete(null)}
                className="flex-1 h-9 rounded-lg border border-gray-300 text-gray-700 text-sm font-semibold hover:bg-gray-50 transition-colors">Cancel</button>
              <button type="button"
                onClick={() => { removeExternalPanelMember(toDelete.email); setToDelete(null); setToast('External panelist deleted successfully.'); }}
                className="flex-1 h-9 rounded-lg bg-red-600 text-white text-sm font-semibold hover:bg-red-700 transition-colors">Yes, Delete</button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div role="status" className="fixed bottom-6 right-6 z-[400] bg-[#111827] text-white px-5 py-3 rounded-2xl shadow-xl text-sm font-semibold">
          {toast}
        </div>
      )}
    </CRMLayout>
  );
}
