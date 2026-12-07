import { useState } from 'react';
import CRMConfigNav from '../../components/CRMConfigNav';
import CRMLayout from '../../components/CRMLayout';
import { useApp } from '../../store/AppContext';
import { interviewStatusOf } from '../../lib/externalPanel';

/* Copied from live Recruitment › Configuration › Operational Config (staging yopmail, 7-Dec-2026):
   modules/recruitment/dom/opcfg_live_2026-12-07.html / .png — header card, accordion sections, row frame, switch,
   checkboxes, Cancel / Save class strings are verbatim.
   Department tokens + the three select boxes: look taken from the screenshot (PrimeReact / react-select styles live in JS).
   DIVERGES: NEW — section "External Panelists" (Yashang 7-Dec-2026) uses the live "Referral Eligibility" switch row. */

const DEPARTMENTS = ['Project management', 'Business Analysis', 'Customer Service', 'Administration', 'Business Development', 'Facility Management', 'Dept-12', 'Human Resources', 'Sales & Marketing', 'Customer Support', 'Admin & Facilities', 'Adhoc', 'Business Development (BD)', 'Administration & Facilities', 'Dept - 12'];
const STATUSES = ['Probation', 'Confirmed', 'Notice Period', 'Intern'];

const ACC_HEAD = 'flex w-full justify-between bg-white border-gray-200 cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 2xl:text-sm 2xl-to-xl:text-xs text-xs font-semibold text-gray-900 items-center 2xl:px-4 2xl-to-xl:px-3 px-3 2xl:py-2.5 2xl-to-xl:py-2 py-2 rounded-[7px] [&>span:last-child]:text-base';
const ROW = '2xl:py-3 2xl-to-xl:py-2.5 py-2.5 lg:mr-8 2xl:mr-12 2xl-to-xl:mr-8 border-b border-gray-200';
const INFO = 'icon-info-circle text-gray-400 cursor-pointer 2xl:text-sm 2xl-to-xl:text-xs text-xs';
const CHECK = 'border border-gray-300 rounded 2xl:!size-4 2xl-to-xl:!size-3.5 !size-3.5 2xl:!min-h-4 2xl:!min-w-4 2xl-to-xl:!min-h-3.5 !min-h-3.5 2xl-to-xl:!min-w-3.5 !min-w-3.5 focus:border-indigo-300 focus:shadow-outline-purple after:!bg-cover 2xl:after:!size-2.5 2xl-to-xl:after:!size-1.5 after:!size-1.5 tick-checkbox';
const BTN_CANCEL = 'outline-none rounded-lg disabled:cursor-not-allowed border disabled:opacity-100 focus-visible:border-indigo-300 focus-visible:shadow-outline-purple hover:opacity-90 disabled:bg-indigo-200 px-3.5 bg-indigo-600 hover:!bg-gray-50 mr-2 !bg-white border-gray-300 text-gray-700 font-semibold 2xl:min-w-28 2xl:py-1.5 2xl-to-xl:py-1 py-1 2xl:h-9 2xl-to-xl:h-8 h-8 2xl:text-sm 2xl-to-xl:text-xs text-xs';
const BTN_SAVE = 'outline-none font-semibold rounded-lg disabled:cursor-not-allowed border disabled:opacity-100 focus-visible:border-indigo-300 focus-visible:shadow-outline-purple hover:opacity-90 disabled:bg-indigo-200 px-3.5 border-transparent bg-indigo-600 text-white 2xl:min-w-28 2xl:py-1.5 2xl-to-xl:py-1 py-1 2xl:h-9 2xl-to-xl:h-8 h-8 2xl:text-sm 2xl-to-xl:text-xs text-xs relative';

function stamp(iso: string) {
  const d = new Date(iso);
  const t = d.toLocaleString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
  return `${String(d.getDate()).padStart(2, '0')}/${d.toLocaleString('en-US', { month: 'short' })}/${d.getFullYear()}, ${t}`;
}

function Switch({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="relative inline-block 2xl:w-[38px] 2xl-to-xl:w-[35px] w-[35px] 2xl:h-[21px] 2xl-to-xl:h-[17px] h-[17px]">
      <input type="checkbox" readOnly checked={on} className="peer sr-only !absolute !size-px !min-w-0 !min-h-0 !border-0 opacity-0 pointer-events-none" />
      <label onClick={() => onChange(!on)} className={`flex items-center w-full h-full rounded-full transition-colors duration-300 peer-focus-visible:shadow-outline-purple ${on ? 'bg-indigo-600' : 'bg-gray-200'} cursor-pointer`}>
        <span className={`inline-block 2xl:size-[14px] 2xl-to-xl:size-3 size-3 bg-white rounded-full shadow transition-transform duration-300 ease-in-out transform ${on ? 'translate-x-[20px]' : 'translate-x-[2px]'}`} />
      </label>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(true);
  return (
    <div><div>
      <div className="mx-auto w-full bg-white overflow-hidden !border border-gray-200 rounded-lg !overflow-visible">
        <div className={ACC_HEAD} onClick={() => setOpen(!open)}>
          <div className="flex items-center space-x-1"><span className="select-text"><span>{title}</span></span></div>
          <span className={`text-xl text-gray-500 ${open ? 'icon-chevron-up' : 'icon-chevron-down'}`} />
        </div>
        {open && (
          <div><div className="bg-gray-50 px-4 !p-0 !border-t !border-gray-200 !bg-white rounded-b-[7px] !overflow-visible"><div>
            <div className="[&>*:last-child>*]:border-b-0"><div className="2xl:px-4 2xl-to-xl:px-3 px-3">{children}</div></div>
          </div></div></div>
        )}
      </div>
    </div></div>
  );
}

const SelectBox = ({ label, value, disabled }: { label: string; value: string; disabled?: boolean }) => (
  <div>
    <div className="mb-1.5"><div className="flex items-end min-h-6">
      <label className="label mr-1 2xl:text-sm 2xl-to-xl:text-xs text-xs font-medium text-gray-700">{label}</label>
      <span className="text-error-500 pe-1">*</span><span className={`mb-[3px] ${INFO} self-center mt-1.5`} />
    </div></div>
    <div className={`w-full 2xl:text-sm 2xl-to-xl:text-xs text-xs flex items-center justify-between border border-gray-300 rounded-md 2xl:h-10 h-9 px-2.5 ${disabled ? 'bg-gray-50 text-gray-400' : 'bg-white text-gray-900'}`}>
      <span>{value}</span><span className="icon-chevron-down text-gray-400 text-base" />
    </div>
  </div>
);

export default function OperationalConfigPage() {
  const { operationalConfig, saveOperationalConfig, externalInvites } = useApp();
  const [allowExternal, setAllowExternal] = useState(operationalConfig.allowExternalPanel);
  const [confirmOff, setConfirmOff] = useState(false);
  // Yashang 7-Dec-2026: switching off is allowed; interviews already set with external panelists continue as scheduled
  const pending = externalInvites.filter((inv) => interviewStatusOf(inv) === 'Pending').length;
  const onSave = () => { if (operationalConfig.allowExternalPanel && !allowExternal && pending > 0) setConfirmOff(true); else saveOperationalConfig(allowExternal); };
  const [referrals, setReferrals] = useState(true);
  const [statuses, setStatuses] = useState(['Confirmed', 'Notice Period', 'Intern']);
  const [depts, setDepts] = useState(DEPARTMENTS);

  return (
    <CRMLayout breadcrumbs={[{ label: 'Config', path: '/crm/config' }, { label: 'Operational Config' }]}>
      <div className="flex gap-6">
        <CRMConfigNav />
        <div className="flex-1 min-w-0">
          {/* Header card */}
          <div className="rounded-lg !w-full transition-all duration-300 bg-white flex flex-col md:flex-row justify-between items-center gap-4 md:gap-0 sticky z-10">
            <div className="2xl:px-4 2xl-to-xl:px-3 px-3 2xl:py-2.5 2xl-to-xl:py-2 py-2 flex flex-col md:flex-row justify-between items-center gap-2 w-full border rounded-lg border-gray-200">
              <div className="flex gap-6">
                <div className="2xl:inline-flex items-start relative z-1 flex-col xl:flex-row xl:items-center 2xl:gap-2">
                  <h2 className="2xl:text-base 2xl-to-xl:text-sm text-sm font-semibold">Operational Config</h2>
                  <div className="2xl:mt-1 2xl-to-xl:-mt-1.5 -mt-1.5">
                    <div className="inline-block 2xl:text-[11px] 2xl-to-xl:text-xxs text-xxs text-gray-500 -skew-x-12 align-sub">
                      (Last updated by <span className="-skew-x-12 font-medium text-gray-700">{operationalConfig.updatedBy}</span> on <span className="-skew-x-12 font-medium">{stamp(operationalConfig.updatedAt)}</span>)
                    </div>
                  </div>
                </div>
              </div>
              <div className="flex items-center">
                <button type="button" className={BTN_CANCEL} onClick={() => setAllowExternal(operationalConfig.allowExternalPanel)}><div className="flex items-center justify-center gap-2">Cancel</div></button>
                <button type="button" className={BTN_SAVE} onClick={onSave}><div className="flex items-center justify-center gap-2">Save</div></button>
              </div>
            </div>
          </div>

          <div className="2xl:pt-3 2xl-to-xl:pt-2.5 pt-2.5 flex flex-col 2xl:gap-3 2xl-to-xl:gap-2.5 gap-2.5 rounded-lg relative z-0">
            <Section title="Employee Source Settings">
              <div className={ROW}><div className="flex flex-col 2xl:gap-3 2xl-to-xl:gap-2 gap-2 min-w-0"><div className="relative">
                <div className="mb-1.5"><div className="flex items-end min-h-6">
                  <label className="label mr-1 2xl:text-sm 2xl-to-xl:text-xs text-xs font-medium text-gray-700">Filter Employees by Department</label>
                  <span className={`${INFO} mb-[1px]`} />
                </div></div>
                <div className="flex items-center gap-2 border border-gray-300 rounded-md bg-white px-1.5 py-1.5 min-h-10">
                  <div className="flex flex-1 gap-1.5 overflow-hidden">
                    {depts.map((d) => (
                      <span key={d} className="flex items-center gap-1.5 shrink-0 h-6 px-2 border border-gray-300 rounded-md text-xs text-gray-700 bg-white">
                        <span className="max-w-[64px] truncate">{d}</span>
                        <span className="icon-x-close text-gray-500 cursor-pointer text-xs" onClick={() => setDepts(depts.filter((x) => x !== d))} />
                      </span>
                    ))}
                  </div>
                  <span className="icon-chevron-down text-gray-400 text-base shrink-0" />
                </div>
              </div></div></div>
            </Section>

            <Section title="Referral Eligibility">
              <div className={ROW}><div className="flex flex-col 2xl:gap-3 2xl-to-xl:gap-2 gap-2 min-w-0">
                <div className="2xl:text-sm 2xl-to-xl:text-xs text-xs flex justify-between items-center gap-3">
                  <p className="text-gray-700 font-medium flex items-center gap-1.5"><span className="-mx-1 px-1">Enable Employee Referrals</span><span className={INFO} /></p>
                  <div><Switch on={referrals} onChange={setReferrals} /></div>
                </div>
                <div>
                  <div className="flex items-center gap-1 min-h-6 mb-1.5">
                    <label className="-mx-1 px-1 label 2xl:text-sm 2xl-to-xl:text-xs text-xs font-medium text-gray-700">Employee Status</label><span className="text-error-500">*</span><span className={INFO} />
                  </div>
                  <div className="flex flex-wrap gap-x-6 gap-y-2">
                    {STATUSES.map((s) => (
                      <div key={s} className="flex items-center gap-2">
                        <input type="checkbox" id={`st-${s}`} className={CHECK} checked={statuses.includes(s)} onChange={() => setStatuses(statuses.includes(s) ? statuses.filter((x) => x !== s) : [...statuses, s])} />
                        <div className="flex flex-col"><div className="flex items-center gap-2"><label htmlFor={`st-${s}`} className="2xl:text-sm 2xl-to-xl:text-xs text-xs font-medium py-0.5 text-gray-900 cursor-pointer">{s}</label></div></div>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="grid md:grid-cols-3 grid-cols-1 2xl:gap-3 2xl-to-xl:gap-2 gap-2">
                  <SelectBox label="Experience Required" value="1 year (365 days)" />
                  <SelectBox label="Payout Policy" value="After Joining" />
                  <SelectBox label="Payout Currency" value="Indian Rupee (INR - ₹)" disabled />
                </div>
              </div></div>
            </Section>

            {/* NEW (Yashang 7-Dec-2026): one switch decides if this company uses external panelists */}
            <Section title="External Panelists">
              <div className={ROW}><div className="flex flex-col 2xl:gap-3 2xl-to-xl:gap-2 gap-2 min-w-0">
                <div className="2xl:text-sm 2xl-to-xl:text-xs text-xs flex justify-between items-center gap-3">
                  <p className="text-gray-700 font-medium flex items-center gap-1.5">
                    <span className="-mx-1 px-1">Allow External Panelists</span>
                    <span className={INFO} title="On: recruiters invite interviewers from outside the company in Schedule Interview, and Config shows the External Panelists list. Turn it on any time to bring both back." />
                  </p>
                  <div><Switch on={allowExternal} onChange={setAllowExternal} /></div>
                </div>
              </div></div>
            </Section>
          </div>
        </div>
      </div>

      {/* Confirm — same frame as this prototype's "Are you sure" popups (External Panelists delete) */}
      {confirmOff && (
        <div className="fixed inset-0 z-[300] flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 overflow-hidden">
            <div className="flex items-center justify-between px-4 py-4">
              <p className="text-gray-900 font-semibold text-xl">Confirm — <span className="text-indigo-700">Save</span></p>
              <button type="button" onClick={() => setConfirmOff(false)} aria-label="Close" className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"><span className="icon-x-close" /></button>
            </div>
            <hr className="border-t border-gray-200" />
            <div className="p-4">
              <div className="flex rounded-xl border border-indigo-300 bg-indigo-25 text-indigo-700 text-sm p-4">
                <h3 className="font-semibold">{pending} pending interview{pending === 1 ? ' has' : 's have'} external panelists. They continue as scheduled. From now, adding and inviting external panelists is greyed out; the External Panelists list stays in Config.</h3>
              </div>
            </div>
            <div className="flex gap-3 px-4 pb-4">
              <button type="button" onClick={() => setConfirmOff(false)} className="flex-1 h-9 rounded-lg border border-gray-300 text-gray-700 text-sm font-semibold hover:bg-gray-50 transition-colors">Cancel</button>
              <button type="button" onClick={() => { saveOperationalConfig(false); setConfirmOff(false); }} className="flex-1 h-9 rounded-lg bg-indigo-600 text-white text-sm font-semibold hover:opacity-90 transition-colors">Yes, Save</button>
            </div>
          </div>
        </div>
      )}
    </CRMLayout>
  );
}
