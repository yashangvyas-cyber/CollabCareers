import type { Application, ExternalInvite, ExternalPanelMember, Job } from '../store/types';

// DIVERGES: PROTOTYPE RULE — the scheduling drawer uses this mock staff roster.
export const INTERNAL_PANEL = [
  { name: 'Super User', email: 'super.user@mindinventory.com' },
  { name: 'Sarah Chen', email: 'sarah.chen@mindinventory.com' },
  { name: 'James Wilson', email: 'james.wilson@mindinventory.com' },
  { name: 'Michael Park', email: 'michael.park@mindinventory.com' },
  { name: 'Lisa Ray', email: 'lisa.ray@mindinventory.com' },
  { name: 'David Kim', email: 'david.kim@mindinventory.com' },
];

// Live labels (staging Interview Details > Interview Rounds card, 7-Dec-2026). DB: interviews_schedule.interview_status.
export type InterviewStatusLabel = 'Pending' | 'Completed' | 'Cancelled';
export const INTERVIEW_STATUS_PILL: Record<InterviewStatusLabel, string> = {
  Pending: 'bg-[#FFFAEB] border-[#FEDF89] text-[#B54708]',
  Completed: 'bg-[#ECFDF3] border-[#ABEFC6] text-[#067647]',
  Cancelled: 'bg-[#FDF2FA] border-[#FCCEEE] text-[#C11574]',
};
export function toInterviewStatus(value?: string): InterviewStatusLabel {
  return value === 'Completed' || value === 'Cancelled' ? value : 'Pending';
}
export function interviewStatusOf(invite: ExternalInvite): InterviewStatusLabel {
  return invite.status === 'Cancelled' ? 'Cancelled' : toInterviewStatus(invite.context.interviewStatus);
}

// Live labels (Interview Panel chip tooltip "EXTERNAL PANELIST", 7-Dec-2026). DB: interviews_schedule.invite_responses[].status
// PENDING -> Invited, Accepted -> Availability Confirmed, Declined -> Availability Declined.
export type PanelReplyLabel = 'Invited' | 'Availability Confirmed' | 'Availability Declined';
export const PANEL_REPLY_PILL: Record<PanelReplyLabel, string> = {
  Invited: 'bg-[#EFF8FF] border-[#B2DDFF] text-[#175CD3]',
  'Availability Confirmed': 'bg-[#ECFDF5] border-[#A7F3D0] text-[#047857]',
  'Availability Declined': 'bg-[#FFF1F3] border-[#FECDD6] text-[#C01048]',
};
export function panelReplyOf(invite: ExternalInvite): PanelReplyLabel {
  if (invite.status === 'Availability Declined') return 'Availability Declined';
  if (invite.status === 'Availability Confirmed' || invite.status === 'Feedback Submitted') return 'Availability Confirmed';
  return 'Invited';
}

export const emailKey = (email: string) => email.trim().toLowerCase();
export const isPanelEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

export function findInternalPanelist(email: string) {
  return INTERNAL_PANEL.find(member => member.email === emailKey(email));
}

interface DirectoryEntry {
  firstName: string;
  lastName: string;
  email: string;
  createdAt: string;
  createdBy: string;
  updatedAt?: string;
  updatedBy?: string;
  invites: ExternalInvite[];
}

export function getExternalPanelDirectory(invites: ExternalInvite[], manualMembers: ExternalPanelMember[]) {
  const directory = new Map<string, DirectoryEntry>();
  for (const member of manualMembers) {
    directory.set(emailKey(member.email), {
      firstName: member.first_name,
      lastName: member.last_name,
      email: member.email,
      createdAt: member.created_at,
      createdBy: member.created_by ?? 'Super User',
      updatedAt: member.updated_at,
      updatedBy: member.updated_by,
      invites: [],
    });
  }
  for (const invite of invites) {
    const key = emailKey(invite.email);
    if (!key) continue;
    const member = directory.get(key);
    if (member) {
      member.invites.push(invite);
      if (invite.createdAt < member.createdAt) member.createdAt = invite.createdAt;
      continue;
    }
    const [first = '', ...last] = invite.name?.split(' ') ?? [];
    directory.set(key, {
      firstName: invite.firstName ?? first,
      lastName: invite.lastName ?? last.join(' '),
      email: invite.email.trim(),
      createdAt: invite.createdAt,
      // Invited from Schedule Interview by the recruiter who scheduled it (the prototype's single mock recruiter).
      createdBy: 'Super User',
      invites: [invite],
    });
  }
  return [...directory.values()].sort((a, b) =>
    `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`));
}

// DIVERGES: PROTOTYPE RULE — older invites and the mock application rows carry job details in place of an ID.
export function findApplicationId(
  applications: Application[], jobs: Job[], candidateId: string, jobTitle: string, businessUnit: string,
) {
  const matchingJobIds = new Set(jobs.filter(job => job.title === jobTitle && job.businessUnit === businessUnit).map(job => job.id));
  const matches = applications.filter(app => app.candidateId === candidateId && matchingJobIds.has(app.jobId) && app.status !== 'Draft');
  return matches.length === 1 ? matches[0].id : undefined;
}
