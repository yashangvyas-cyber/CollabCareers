import { ChevronRight } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useApp } from '../store/AppContext';
import { getExternalPanelDirectory } from '../lib/externalPanel';

// Existing Config module list from OperationalConfigPage.tsx and CareerPortalPage.tsx.
const moduleItems = [
  { name: 'Job Templates', count: 5 },
  { name: 'Employment Types', count: 9 },
  { name: 'Interview Rounds', count: 11 },
  { name: 'Sources', count: 14 },
  { name: 'Job Types', count: 6 },
  { name: 'Operational Config', count: null, path: '/crm/config' },
  { name: 'Career Portal', count: null, path: '/crm/career-portal' },
  { name: 'External Panelists', count: null, path: '/crm/config/external-panel' },
];

export default function CRMConfigNav() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { operationalConfig, externalInvites, externalPanelMembers } = useApp();
  // Yashang 7-Dec-2026: switch off + no panelist data → the item leaves this list; any panelist data → it stays (view only, no Add)
  const hasPanelData = getExternalPanelDirectory(externalInvites, externalPanelMembers).length > 0;
  const items = moduleItems.filter((item) => item.path !== '/crm/config/external-panel' || operationalConfig.allowExternalPanel || hasPanelData);

  return (
    <div className="w-[220px] shrink-0">
      <div className="bg-white border border-[#E5E7EB] rounded-xl shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E5E7EB] flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#1A1A2E]">Module</h3>
          <button className="text-[#9CA3AF] hover:text-[#6B7280]">
            <ChevronRight className="w-4 h-4 rotate-180" />
          </button>
        </div>
        <nav className="py-1">
          {items.map((item) => (
            <button
              key={item.name}
              aria-current={item.path === pathname ? 'page' : undefined}
              onClick={() => item.path && navigate(item.path)}
              className={`w-full flex items-center justify-between px-4 py-2.5 text-sm transition-colors ${
                item.path === pathname
                  ? 'bg-[#3538CD]/5 text-[#3538CD] font-semibold border-l-2 border-[#3538CD]'
                  : 'text-[#374151] hover:bg-[#F9FAFB] font-medium'
              }`}
            >
              <span>{item.name}</span>
              <div className="flex items-center gap-1.5">
                {item.count !== null && (
                  <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                    item.path === pathname ? 'bg-[#3538CD]/10 text-[#3538CD]' : 'bg-[#F3F4F6] text-[#9CA3AF]'
                  }`}>
                    {item.count}
                  </span>
                )}
                <ChevronRight className="w-3.5 h-3.5 text-[#D1D5DB]" />
              </div>
            </button>
          ))}
        </nav>
      </div>
    </div>
  );
}
