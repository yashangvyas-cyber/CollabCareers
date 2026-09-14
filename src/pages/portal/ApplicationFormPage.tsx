import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import PortalLayout from '../../components/PortalLayout';
import { 
  ChevronDown, CheckCircle, Upload, Zap, Sparkles,
  Lock, ArrowRight, ArrowLeft, Download, X, FileText,
  Plus, ExternalLink, ArrowUp, ArrowDown, Trash2, Info, AlertTriangle
} from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { Job, CustomField } from '../../store/types';
import SkillsMultiSelect from '../../components/SkillsMultiSelect';

const formatDateForBanner = (dateString: string) => {
  if (!dateString) return '18 Mar 2026';
  const options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' };
  try {
    return new Date(dateString).toLocaleDateString(undefined, options);
  } catch (e) {
    return '18 Mar 2026';
  }
};

// Canonical default shape for the application form. Used as initial state AND as the
// merge base when prefilling — so every nested section always exists even if a saved
// draft / previous application only stored a partial subset of fields.
const getDefaultFormData = (currentUser: any) => ({
  personal: {
    firstName: currentUser?.firstName || 'Alex',
    lastName: currentUser?.lastName || 'Patel',
    gender: 'Male',
    contactNumber: currentUser?.phone || '98765 43210',
    email: currentUser?.email || 'alex.patel@example.com',
    dob: '1998-05-12',
    linkedin: 'linkedin.com/in/alexpatel',
    maritalStatus: 'Single',
  },
  professional: {
    experiences: [
      { id: Date.now(), from: '2022-Jan', to: '2026-May', description: 'Developing core features using React and TailwindCSS. Leading a team of 3 developers.', company: 'MindInventory', designation: 'UI Developer', isCurrent: false }
    ],
    expYears: '3',
    expMonths: '2',
    highestQualification: 'B.Tech Computer Science',
    noticePeriod: '30',
    skills: ['React', 'JavaScript', 'TypeScript', 'Redux'],
    remarks: '',
  },
  salary: {
    ctcType: 'Annual',
    currency: 'INR',
    currentCtc: '6',
    expectedCtc: '9',
  },
  address: {
    street: '123, Business Park, S.G. Highway',
    country: 'India',
    state: 'Gujarat',
    city: 'Ahmedabad',
    zip: '380015',
  },
  customAnswers: {} as Record<string, any>,
});

// Overlay a (possibly partial) saved form onto the full default shape so no nested
// section is ever undefined. Arrays/primitives in the source replace the defaults.
const mergeFormData = (currentUser: any, source: any) => {
  const base = getDefaultFormData(currentUser);
  if (!source || typeof source !== 'object') return base;
  return {
    personal: { ...base.personal, ...(source.personal || {}) },
    professional: {
      ...base.professional,
      ...(source.professional || {}),
      experiences: source.professional?.experiences?.length
        ? source.professional.experiences
        : base.professional.experiences,
      skills: source.professional?.skills?.length
        ? source.professional.skills
        : base.professional.skills,
    },
    salary: { ...base.salary, ...(source.salary || {}) },
    address: { ...base.address, ...(source.address || {}) },
    customAnswers: {} as Record<string, any>,
  };
};

export default function ApplicationFormPage() {
  const { jobId } = useParams();
  const { jobs, currentUser, applications, submitApplication, saveDraft, alumniVerified, updateCurrentUser } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const prefillFromId = location.state?.prefillFrom;
  const [prefillSource, setPrefillSource] = useState<any>(null);
  
  // Find job from state
  const job = jobs.find(j => j.id === jobId) || jobs[0] || {
    id: 'd1', title: 'React Developer', businessUnit: 'MindInventory', customFields: [
      { id: '1', label: 'Portfolio URL', type: 'Text', required: true },
      { id: '2', label: 'Are you open to relocate?', type: 'Yes/No', required: false }
    ]
  } as any as Job;

  const [step, setStep] = useState(0); // 0 = CV Upload, 1 = Form, 2 = Review
  const [extracting, setExtracting] = useState(false);
  const [resumeName, setResumeName] = useState('');
  const [showPrefillBanner, setShowPrefillBanner] = useState(true);
  const [isFresher, setIsFresher] = useState(false);
  const [showToast, setShowToast] = useState(false);
  const [jobClosed, setJobClosed] = useState(false);
  const [syncProfile, setSyncProfile] = useState(false); // "also update my profile with this data"
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false); // exit-without-saving guard
  const [referralCode, setReferralCode] = useState('');
  const [referralStatus, setReferralStatus] = useState<'idle' | 'verifying' | 'verified' | 'invalid'>('idle');
  const [referrerName, setReferrerName] = useState('');
  const referralTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Mock valid referral codes for demo
  const VALID_REFERRAL_CODES: Record<string, string> = {
    'REF-2026-ABCD': 'Kamlesh Suthar',
    'REF-2026-XY12': 'Priya Sharma',
    'REF-MI-4521': 'Rahul Mehta',
    'REF-MI-7890': 'Sneha Patel',
    'REF-2026-DEMO': 'Amit Joshi',
  };

  // Auto-verify referral code when it matches the format REF-XXXX-XXXX
  useEffect(() => {
    // Clear any pending timer
    if (referralTimerRef.current) clearTimeout(referralTimerRef.current);

    const code = referralCode.trim();
    // Check if code matches referral format: REF- followed by groups of alphanumerics separated by hyphens
    const isValidFormat = /^REF-[A-Z0-9]{2,}-[A-Z0-9]{2,}$/.test(code);

    if (!code || !isValidFormat) {
      if (referralStatus !== 'idle') {
        setReferralStatus('idle');
        setReferrerName('');
      }
      return;
    }

    // Debounce: wait 600ms after user stops typing, then start verification
    referralTimerRef.current = setTimeout(() => {
      setReferralStatus('verifying');
      // Simulate API call with 1.5s delay
      setTimeout(() => {
        const name = VALID_REFERRAL_CODES[code];
        if (name) {
          setReferralStatus('verified');
          setReferrerName(name);
        } else {
          setReferralStatus('invalid');
          setReferrerName('');
        }
      }, 1500);
    }, 600);

    return () => {
      if (referralTimerRef.current) clearTimeout(referralTimerRef.current);
    };
  }, [referralCode]);

  const [formData, setFormData] = useState(() => getDefaultFormData(currentUser));
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
    1: false, 2: false, 3: false, 4: false, 5: false
  });

  const toggleSection = (id: number) => {
    setCollapsedSections(prev => ({ ...prev, [id]: !prev[id] }));
  };

  useEffect(() => {
    if (!currentUser) {
      navigate(`/portal/yopmails/register?job=${jobId || '1'}`);
      return;
    }

    // Check if job is closed
    if (job?.status === 'Close') {
      setJobClosed(true);
    }

    // Handle Prefill from Previous Application
    if (prefillFromId) {
      const prevApp = applications.find(a => a.id === prefillFromId);
      if (prevApp && prevApp.answers?._fullFormData) {
        const sourceData = prevApp.answers._fullFormData;
        const merged = mergeFormData(currentUser, sourceData);
        setFormData({
          ...merged,
          personal: { ...merged.personal, email: currentUser.email }, // Keep current email
        });
        setResumeName(prevApp.resumeUrl);
        setPrefillSource({
          title: jobs.find(j => j.id === prevApp.jobId)?.title || 'Previous Job',
          date: new Date(prevApp.appliedAt).toLocaleDateString()
        });
        setStep(1);
        return;
      }
    }

    // Check for existing draft or continueDraft state
    const continueDraft = location.state?.continueDraft;

    if (continueDraft) {
      // Populate with realistic dummy draft data for Business Analyst
      setFormData({
        personal: {
          firstName: 'Alex',
          lastName: 'Patel',
          gender: 'Male',
          contactNumber: '98765 43210',
          email: currentUser.email,
          dob: '15/06/1996',
          linkedin: 'linkedin.com/in/alexpatel',
          maritalStatus: 'Single',
        },
        professional: {
          experiences: [
            { id: Date.now(), from: '2021-Aug', to: '2026-May', description: 'I am passionate about building accessible and performant web applications.', company: 'TechSolutions Inc.', designation: 'Senior Frontend Engineer', isCurrent: false }
          ],
          expYears: '5',
          expMonths: '0',
          highestQualification: 'B.Tech',
          noticePeriod: '30',
          skills: ['React', 'TypeScript', 'Node.js', 'Tailwind CSS', 'Redux'],
          remarks: 'I am passionate about building accessible and performant web applications.',
        },
        salary: {
          ctcType: 'Annual',
          currency: 'INR',
          currentCtc: '18.5',
          expectedCtc: '24',
        },
        address: {
          street: '402, Skyline Apartments, Satellite',
          country: 'India',
          state: 'Gujarat',
          city: 'Ahmedabad',
          zip: '380015',
        },
        customAnswers: {
          'Are you open to relocate?': 'Yes'
        } as Record<string, any>,
      });
      setResumeName('Alex_Patel_Resume.pdf');
      setStep(1);
      // Force all sections expanded
      setCollapsedSections({
        1: false, 2: false, 3: false, 4: false, 5: false
      });
      return;
    }

    // Check for existing draft (auto-resumption)
    const draft = applications.find(a => a.jobId === job?.id && a.candidateId === currentUser.id && a.status === 'Draft');
    if (draft) {
      const merged = mergeFormData(currentUser, draft.answers?._fullFormData);
      setFormData({
        ...merged,
        customAnswers: draft.answers || {},
      });
      setResumeName(draft.resumeUrl);
      setStep(1);
      return;
    }

    // NEW: Auto-prefill from latest SUBMITTED application if not a draft
    const latestSubmission = applications
      .filter(a => a.candidateId === currentUser.id && a.status !== 'Draft')
      .sort((a, b) => new Date(b.appliedAt).getTime() - new Date(a.appliedAt).getTime())[0];

    if (latestSubmission && step === 0 && !resumeName) {
      const sourceData = latestSubmission.answers?._fullFormData;
      if (sourceData) {
        const merged = mergeFormData(currentUser, sourceData);
        setFormData({
          ...merged,
          personal: { ...merged.personal, email: currentUser.email }, // Privacy: keep current session email
        });
        setResumeName(latestSubmission.resumeUrl);
        setPrefillSource({
          title: jobs.find(j => j.id === latestSubmission.jobId)?.title || 'Previous Job',
          date: new Date(latestSubmission.appliedAt).toLocaleDateString()
        });
      }
    }
  }, [currentUser, navigate, jobId, applications, job, prefillFromId, jobs, step, resumeName]);

  const handleCvUpload = () => {
    setExtracting(true);
    setTimeout(() => {
      setResumeName('Alex_Patel_Resume.pdf');
      setExtracting(false);
      setStep(1);
      window.scrollTo(0, 0);
    }, 2000);
  };

  // The candidate's richest profile snapshot = their latest application's saved form
  // (the profile page derives from the same source), overlaid with account fields.
  const latestProfileApp = applications
    .filter(a => a.candidateId === currentUser?.id && a.answers?._fullFormData)
    .sort((a, b) => new Date(b.appliedAt).getTime() - new Date(a.appliedAt).getTime())[0];

  // Show the "use my profile" shortcut only when there's genuinely something to pull
  const hasProfileData = !!currentUser && (
    !!currentUser.resumeUrl || !!currentUser.skills?.length ||
    !!currentUser.currentDesignation || !!currentUser.currentOrg ||
    !!currentUser.city || !!currentUser.linkedin || !!latestProfileApp
  );

  // Prefill the form straight from the candidate's profile (skipping the CV upload)
  const fetchFromProfile = () => {
    const merged = mergeFormData(currentUser, latestProfileApp?.answers?._fullFormData);
    setFormData({
      ...merged,
      personal: {
        ...merged.personal,
        firstName: currentUser?.firstName || merged.personal.firstName,
        lastName: currentUser?.lastName || merged.personal.lastName,
        email: currentUser?.email || merged.personal.email,
        contactNumber: currentUser?.phone || merged.personal.contactNumber,
        linkedin: currentUser?.linkedin || merged.personal.linkedin,
        gender: currentUser?.gender || merged.personal.gender,
        dob: currentUser?.dateOfBirth || merged.personal.dob,
        maritalStatus: currentUser?.maritalStatus || merged.personal.maritalStatus,
      },
      professional: {
        ...merged.professional,
        noticePeriod: currentUser?.noticePeriod || merged.professional.noticePeriod,
        skills: currentUser?.skills?.length ? currentUser.skills : merged.professional.skills,
      },
      address: {
        ...merged.address,
        street: currentUser?.address || merged.address.street,
        country: currentUser?.country || merged.address.country,
        state: currentUser?.state || merged.address.state,
        city: currentUser?.city || merged.address.city,
        zip: currentUser?.zipCode || merged.address.zip,
      },
    });
    setResumeName(currentUser?.resumeUrl || latestProfileApp?.resumeUrl || 'Profile Resume');
    setStep(1);
    window.scrollTo(0, 0);
  };

  const handleSaveDraft = () => {
    saveDraft({
      id: `DRAFT-${Date.now()}`,
      candidateId: currentUser?.id || 'guest',
      jobId: job.id,
      status: 'Draft',
      appliedAt: new Date().toISOString(),
      answers: { ...formData.customAnswers, _fullFormData: formData },
      resumeUrl: resumeName || 'Manually Filled',
    });
    setShowToast(true);
    // Saving a draft means "I'm done for now" — briefly confirm, then take the
    // candidate out to My Applications, where the saved draft is listed and can be
    // resumed or discarded. (Previously it just flashed a toast and stayed put.)
    setTimeout(() => navigate('/portal/yopmails/profile'), 900);
  };



  // Leave the application without saving. Returns to wherever the candidate came
  // from (a draft opens from My Applications, a fresh apply from the job/listing);
  // falls back to My Applications when there's no history entry to pop.
  const leaveForm = () => {
    setShowLeaveConfirm(false);
    if (window.history.length > 1) navigate(-1);
    else navigate('/portal/yopmails/profile');
  };


  const validateStep1 = () => {
    const newErrors: Record<string, string> = {};
    let firstErrorSection: number | null = null;

    const addError = (field: string, msg: string, section: number) => {
      newErrors[field] = msg;
      if (!firstErrorSection) firstErrorSection = section;
    };

    if (!formData.professional.highestQualification) addError('highestQualification', 'Required', 1);
    
    if (!isFresher) {
      if (!formData.professional.expYears && !formData.professional.expMonths) {
        addError('expYears', 'Required', 2);
        addError('expMonths', 'Required', 2);
      }
      if (!formData.professional.noticePeriod) {
        addError('noticePeriod', 'Required', 2);
      }
    }

    const { ctcType, currency, currentCtc, expectedCtc } = formData.salary;
    const hasSalaryInput = isFresher ? !!expectedCtc : !!currentCtc || !!expectedCtc;
    
    if (hasSalaryInput) {
      if (!ctcType || ctcType === 'Select') addError('ctcType', 'Required', 3);
      if (!currency || currency === 'Select') addError('currency', 'Required', 3);
      if (!expectedCtc) addError('expectedCtc', 'Required', 3);
      if (!isFresher && !currentCtc) addError('currentCtc', 'Required', 3);
    }

    const { street, country, state, city, zip } = formData.address;
    if (!street) addError('street', 'Required', 4);
    if (!country || country === 'Select') addError('country', 'Required', 4);
    if (!state || state === 'Select') addError('state', 'Required', 4);
    if (!city) addError('city', 'Required', 4);
    if (!zip) addError('zip', 'Required', 4);

    setErrors(newErrors);

    if (Object.keys(newErrors).length > 0) {
      if (firstErrorSection && collapsedSections[firstErrorSection]) {
        setCollapsedSections(prev => ({ ...prev, [firstErrorSection as number]: false }));
      }
      
      setTimeout(() => {
        const firstErrorEl = document.querySelector('.error-field');
        if (firstErrorEl) {
          firstErrorEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 100);
      return false;
    }
    return true;
  };

  const handleContinueToReview = () => {
    if (validateStep1()) {
      setStep(2);
      window.scrollTo(0, 0);
    }
  };

  const handleSubmit = () => {
    submitApplication({
      id: `APP-${Date.now()}`,
      candidateId: currentUser?.id || 'guest',
      jobId: job.id,
      status: 'Applied',
      appliedAt: new Date().toISOString(),
      answers: { ...formData.customAnswers, _fullFormData: formData, referralCode },
      resumeUrl: resumeName || 'Manually Filled',
    });

    // Personal information ALWAYS syncs back to the candidate's profile,
    // regardless of the choice below. The rest of the profile (professional,
    // salary, address) only syncs when the candidate opts in via `syncProfile`.
    updateCurrentUser({
      firstName: formData.personal.firstName,
      lastName: formData.personal.lastName,
      phone: formData.personal.contactNumber,
      gender: formData.personal.gender,
      dateOfBirth: formData.personal.dob,
      linkedin: formData.personal.linkedin,
      maritalStatus: formData.personal.maritalStatus,
      highestQualification: formData.professional.highestQualification,
      ...(syncProfile ? {
        noticePeriod: formData.professional.noticePeriod,
        skills: formData.professional.skills,
        currentCtc: formData.salary.currentCtc,
        expectedCtc: formData.salary.expectedCtc,
        ctcType: formData.salary.ctcType,
        ctcCurrency: formData.salary.currency,
        address: formData.address.street,
        city: formData.address.city,
        state: formData.address.state,
        country: formData.address.country,
        zipCode: formData.address.zip,
      } : {}),
    });

    navigate(`/portal/yopmails/confirmation/${job.id}`);
  };

  if (!currentUser) return null;

  return (
    <PortalLayout>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 min-h-[80vh] flex flex-col">

        {/* Back / exit — leave the application without being forced to save a draft. */}
        <button
          onClick={() => setShowLeaveConfirm(true)}
          className="self-start -mt-2 mb-6 flex items-center gap-2 text-[11px] font-black text-[#6B7280] hover:text-primary uppercase tracking-[0.2em] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back
        </button>

        {/* Progress Stepper */}
        <div className="flex items-center justify-between mb-10 sm:mb-16 max-w-3xl mx-auto relative px-2 sm:px-10">
          {[
            { label: 'CV UPLOAD', s: 0 },
            { label: 'FILL DETAILS', s: 1 },
            { label: 'REVIEW & SUBMIT', s: 2 }
          ].map((item, i) => (
            <div key={item.label} className="flex flex-col items-center z-10 transition-all duration-500 min-w-[80px] sm:min-w-[120px]">
              <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-black transition-all duration-300 border-2 ${
                step > item.s
                  ? 'bg-primary border-primary text-white'
                  : step === item.s
                  ? 'bg-white border-primary text-primary'
                  : 'bg-white border-[#D1D5DB] text-[#9CA3AF]'
              }`}>
                {step > item.s ? <CheckCircle className="w-5 h-5" /> : i + 1}
              </div>
              <span className={`mt-3 text-[8px] sm:text-[10px] font-black tracking-[0.1em] uppercase text-center ${step === item.s ? 'text-primary' : 'text-[#9CA3AF]'}`}>
                {item.label}
              </span>
            </div>
          ))}
          {/* Connector Lines */}
          <div className="absolute top-5 left-[20%] right-[20%] h-[2px] bg-[#E5E7EB] -z-0" />
          <div 
            className="absolute top-5 left-[20%] h-[2px] bg-primary -z-0 transition-all duration-500" 
            style={{ width: step === 0 ? '0%' : step === 1 ? '30%' : '60%' }}
          />
        </div>

        {/* Job Context Banner */}
        <div className="flex items-center gap-4 mb-8 p-4 bg-white rounded-2xl border border-[#E5E7EB] shadow-sm">
          <div className="w-14 h-14 rounded-xl bg-primary flex items-center justify-center text-white font-black text-2xl shadow-inner uppercase overflow-hidden">
             {job.businessUnit?.[0] || 'Y'}
          </div>
          <div className="flex-1">
            <h2 className="text-xl font-black text-[#111827] leading-tight">{job.title}</h2>
            <div className="flex items-center gap-2 mt-1 font-bold">
              <span className="text-xs text-[#6B7280]">{job.businessUnit}</span>
              {alumniVerified.verified && (
                <div className="flex items-center gap-2 px-4 py-1.5 bg-primary/10 text-primary rounded-full border border-primary/20">
                  <Zap className="w-4 h-4 fill-primary" />
                  <span className="text-[11px] font-black uppercase tracking-widest">Alumni Verified</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {jobClosed && (
          <div className="flex items-center gap-4 mb-8 p-4 bg-primary/5 rounded-2xl border border-primary/20 shadow-sm">
            <div className="w-10 h-10 rounded-full bg-primary flex items-center justify-center shrink-0">
              <X className="w-6 h-6 text-white" />
            </div>
            <div>
              <p className="text-sm font-black text-primary tracking-wide">Job Closed</p>
              <p className="text-sm text-primary/80 font-bold mt-0.5">This job is no longer accepting applications.</p>
            </div>
          </div>
        )}

        {/* STEP 0: CV Upload */}
        {step === 0 && (
          <div className="flex-1">
            <div className="bg-white rounded-3xl border border-[#E5E7EB] shadow-2xl overflow-hidden p-6 sm:p-12 text-center animate-in zoom-in-95 duration-500">
              <div className="max-w-lg mx-auto">
                {!extracting ? (
                  <>
                  <div
                    onClick={handleCvUpload}
                    className="group relative border-2 border-dashed border-[#D1D5DB] hover:border-primary rounded-[40px] p-8 sm:p-16 cursor-pointer transition-all duration-300 hover:bg-[#F4F5FA] text-center"
                  >
                    <div className="w-20 h-20 bg-[#F4F5FA] group-hover:bg-primary/10 rounded-3xl flex items-center justify-center mx-auto mb-6 transition-colors">
                      <Upload className="w-10 h-10 text-primary" />
                    </div>
                    <h3 className="text-2xl font-black text-[#111827] mb-3">Upload your Resume</h3>
                    <p className="text-[#6B7280] mb-8 font-medium">Drag and drop your CV here or click to browse</p>

                    <p className="text-xs text-[#9CA3AF] font-bold uppercase tracking-widest">Accepted formats: PDF, DOC, DOCX · Max 5MB</p>
                  </div>

                  {hasProfileData && (
                    <>
                      <div className="flex items-center gap-3 my-6">
                        <div className="flex-1 h-px bg-[#E5E7EB]" />
                        <span className="text-[10px] font-black text-[#9CA3AF] uppercase tracking-widest">or</span>
                        <div className="flex-1 h-px bg-[#E5E7EB]" />
                      </div>
                      <button
                        onClick={fetchFromProfile}
                        className="w-full flex items-center gap-4 px-5 py-4 border-2 border-[#E5E7EB] hover:border-primary hover:bg-primary/5 rounded-2xl transition-all text-left group"
                      >
                        <div className="w-11 h-11 rounded-xl bg-primary/10 flex items-center justify-center shrink-0 group-hover:bg-primary/15 transition-colors">
                          <Sparkles className="w-5 h-5 text-primary" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-black text-[#111827]">Use my profile details</p>
                          <p className="text-xs text-[#6B7280] truncate">
                            {currentUser?.resumeUrl
                              ? `Prefill with your saved resume (${currentUser.resumeUrl}) & details`
                              : 'Prefill the form from your saved profile'}
                          </p>
                        </div>
                        <ArrowRight className="w-5 h-5 text-primary ml-auto shrink-0" />
                      </button>
                    </>
                  )}
                  </>
                ) : (
                  <div className="py-10">
                    <div className="relative w-24 h-24 mx-auto mb-8">
                       <div className="absolute inset-0 border-4 border-primary/10 rounded-full" />
                       <div className="absolute inset-0 border-4 border-primary border-t-transparent rounded-full animate-spin" />
                       <div className="absolute inset-0 m-auto flex items-center justify-center">
                          <FileText className="w-10 h-10 text-primary" />
                       </div>
                    </div>
                    <h3 className="text-2xl font-black text-primary mb-3">Extracting your details...</h3>
                    <p className="text-[#6B7280] font-medium mb-10 text-center">Our AI is parsing your CV to pre-fill the form.</p>
                    <div className="h-2 w-full bg-[#E5E7EB] rounded-full overflow-hidden">
                      <div className="h-full bg-primary animate-progress" style={{ width: '100%' }} />
                    </div>
                  </div>
                )}

              </div>
            </div>
            
          </div>
        )}

        {/* STEP 1: Fill Details */}
        {step === 1 && (
          <div className="space-y-8 animate-in fade-in slide-in-from-bottom-6 duration-700">
            {location.state?.continueDraft && (
              <div className="bg-primary/5 border border-primary/20 rounded-2xl p-5 flex items-center gap-4 animate-in fade-in slide-in-from-top-4 duration-500 mb-6">
                <div className="w-10 h-10 bg-primary rounded-2xl flex items-center justify-center shrink-0 shadow-lg shadow-primary/20">
                  <Sparkles className="w-6 h-6 text-white" />
                </div>
                <div>
                  <p className="text-sm font-black text-primary tracking-wide uppercase tracking-widest text-[10px]">Resuming your draft</p>
                  <p className="text-sm text-primary/80 font-bold mt-0.5">
                    ✦ {location.state.draftJobTitle || 'Business Analyst'} · Last saved {formatDateForBanner(location.state.lastSaved)}
                  </p>
                </div>
              </div>
            )}

            {prefillSource && showPrefillBanner && (
              <div className="bg-primary/5 border border-primary/20 rounded-2xl p-5 flex items-center gap-4 animate-in fade-in slide-in-from-top-4 duration-500">
                <div className="w-10 h-10 bg-primary rounded-2xl flex items-center justify-center shrink-0 shadow-lg shadow-primary/20">
                  <Sparkles className="w-6 h-6 text-white" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-black text-primary tracking-wide uppercase tracking-widest text-[10px]">Prefilled from your previous application</p>
                  <p className="text-sm text-primary/80 font-bold mt-0.5">
                    ✦ {prefillSource.title} · {prefillSource.date}
                  </p>
                </div>
                <button
                  onClick={() => setShowPrefillBanner(false)}
                  className="shrink-0 p-1.5 rounded-lg text-primary/50 hover:text-primary hover:bg-primary/10 transition-colors"
                  aria-label="Dismiss"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {resumeName && !prefillSource && (
              <div className="bg-primary/5 border border-primary/10 rounded-2xl p-5 flex items-center gap-4 animate-in fade-in slide-in-from-top-4 duration-500">
                <div className="w-10 h-10 bg-primary rounded-full flex items-center justify-center shrink-0 shadow-lg shadow-primary/20">
                  <Sparkles className="w-6 h-6 text-white" />
                </div>
                <div>
                  <p className="text-sm font-black text-primary tracking-wide uppercase tracking-widest text-[10px]">CV Auto-Extracted</p>
                  <p className="text-sm text-primary/70 font-bold mt-0.5">We've pre-filled the form with data from <b>{resumeName}</b>. Please review and edit if needed.</p>
                </div>
              </div>
            )}

            <div className="space-y-6">
              {/* Resume — read-only; to change it, go back to the CV Upload step */}
              <div className="bg-white rounded-3xl border border-[#E5E7EB] shadow-sm p-5 sm:p-8">
                <div className="mb-4">
                  <h3 className="text-sm font-black text-[#111827] uppercase tracking-widest">Resume</h3>
                </div>
                <div className="flex items-center gap-2 px-4 py-2.5 border border-[#E5E7EB] rounded-xl bg-[#F9FAFB] min-w-0">
                  <FileText className="w-4 h-4 text-[#9CA3AF] shrink-0" />
                  <span className={`text-sm truncate ${resumeName ? 'font-bold text-[#374151]' : 'font-normal text-[#9CA3AF]'}`}>
                    {resumeName || 'No resume uploaded'}
                  </span>
                </div>
              </div>

              {/* Section 1 — Personal Information */}
              <FormCollapsibleCard
                id={1}
                title="Personal Information"
                isCollapsed={collapsedSections[1]} 
                onToggle={() => toggleSection(1)}
              >
                 <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-6">
                    <FormInput 
                      label="First Name" 
                      required 
                      value={formData.personal.firstName} 
                      isExtracted={!!resumeName} 
                      onChange={(val: string) => setFormData(p => ({ ...p, personal: { ...p.personal, firstName: val }}))}
                    />
                    <FormInput 
                      label="Last Name" 
                      required 
                      value={formData.personal.lastName} 
                      isExtracted={!!resumeName} 
                      onChange={(val: string) => setFormData(p => ({ ...p, personal: { ...p.personal, lastName: val }}))}
                    />
                 </div>
                 <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-6">
                    <FormPhoneInput 
                      label="Contact Number" 
                      required 
                      value={formData.personal.contactNumber} 
                      isExtracted={!!resumeName} 
                      onChange={(val: string) => setFormData(p => ({ ...p, personal: { ...p.personal, contactNumber: val }}))}
                    />
                    <FormInput label="Email Address" required value={formData.personal.email} isLocked />
                 </div>
                 <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-6">
                    <FormInput
                      label="LinkedIn Profile"
                      value={formData.personal.linkedin}
                      placeholder="linkedin.com/in/..."
                      onChange={(val: string) => setFormData(p => ({ ...p, personal: { ...p.personal, linkedin: val }}))}
                    />
                    <FormInput
                      label="Highest Qualification"
                      required
                      error={errors.highestQualification}
                      value={formData.professional.highestQualification}
                      isExtracted={!!resumeName}
                      onChange={(val: string) => setFormData(p => ({ ...p, professional: { ...p.professional, highestQualification: val }}))}
                    />
                 </div>
                 <div className="bg-[#F9FAFB] border border-[#E5E7EB] rounded-2xl p-5 sm:p-6 mb-2">
                    <h4 className="text-[10px] font-black text-[#6B7280] uppercase tracking-widest mb-4">Additional Details (Optional)</h4>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                       <FormSelect 
                         label="Gender" 
                         options={['Select', 'Male', 'Female', 'Other', 'Prefer not to say']} 
                         value={formData.personal.gender} 
                         onChange={(val: string) => setFormData(p => ({ ...p, personal: { ...p.personal, gender: val }}))}
                       />
                       <FormInput 
                         label="Date of Birth" 
                         value={formData.personal.dob} 
                         type="date" 
                         isExtracted={!!resumeName} 
                         onChange={(val: string) => setFormData(p => ({ ...p, personal: { ...p.personal, dob: val }}))}
                       />
                       <FormSelect 
                         label="Marital Status" 
                         options={['Select', 'Single', 'Married', 'Other']} 
                         value={formData.personal.maritalStatus} 
                         onChange={(val: string) => setFormData(p => ({ ...p, personal: { ...p.personal, maritalStatus: val }}))}
                       />
                    </div>
                 </div>
                 <div className="flex gap-2 items-start px-2 mb-2 text-[#9CA3AF]">
                    <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <p className="text-xs italic leading-relaxed">Providing this information is optional. It is collected for record-keeping purposes only and will not be used in employment decisions. Choosing not to provide it will not affect your application.</p>
                 </div>
              </FormCollapsibleCard>

              {/* Section 2 — Professional Details */}
              <FormCollapsibleCard 
                id={2} 
                title="Professional Details" 
                isCollapsed={collapsedSections[2]} 
                onToggle={() => toggleSection(2)}
              >
                <div className="mb-8">
                   <label className="flex items-center gap-3 cursor-pointer group w-fit">
                      <div className="relative flex items-center">
                        <input 
                          type="checkbox" 
                          checked={isFresher} 
                          onChange={(e) => setIsFresher(e.target.checked)}
                          className="w-5 h-5 border-2 border-[#D1D5DB] rounded-md checked:bg-primary checked:border-primary appearance-none transition-all cursor-pointer" 
                        />
                        <CheckCircle className={`absolute inset-0 m-auto w-3.5 h-3.5 text-white transition-opacity ${isFresher ? 'opacity-100' : 'opacity-0'}`} />
                      </div>
                      <span className="text-sm font-black text-[#374151] group-hover:text-[#111827] uppercase tracking-widest">I am a Fresher</span>
                   </label>
                </div>

                <div className="space-y-6">
                  {!isFresher && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                      <div className={`space-y-2 ${(errors.expYears || errors.expMonths) ? 'error-field' : ''}`}>
                        <label className="text-[10px] font-black text-[#6B7280] uppercase tracking-widest">Total Experience <span className="text-red-500">*</span></label>
                        <div className="grid grid-cols-2 gap-3">
                          <div className="relative">
                            <input 
                              type="number" 
                              placeholder="Years" 
                              defaultValue={formData.professional.expYears} 
                              onChange={(e) => setFormData(p => ({ ...p, professional: { ...p.professional, expYears: e.target.value }}))}
                              className={`w-full border rounded-xl px-4 py-3 text-sm font-bold focus:outline-none focus:ring-4 ${
                                errors.expYears ? 'bg-white border-red-500 text-[#111827] focus:ring-red-500/10 focus:border-red-500' : 'border-[#E5E7EB] focus:ring-primary/10 focus:border-primary'
                              }`} 
                            />
                            <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[10px] font-black text-[#9CA3AF] uppercase">Yrs</span>
                          </div>
                          <div className="relative">
                            <input 
                              type="number" 
                              placeholder="Months" 
                              defaultValue={formData.professional.expMonths} 
                              onChange={(e) => setFormData(p => ({ ...p, professional: { ...p.professional, expMonths: e.target.value }}))}
                              className={`w-full border rounded-xl px-4 py-3 text-sm font-bold focus:outline-none focus:ring-4 ${
                                errors.expMonths ? 'bg-white border-red-500 text-[#111827] focus:ring-red-500/10 focus:border-red-500' : 'border-[#E5E7EB] focus:ring-primary/10 focus:border-primary'
                              }`} 
                            />
                            <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[10px] font-black text-[#9CA3AF] uppercase">Mos</span>
                          </div>
                        </div>
                        {(errors.expYears || errors.expMonths) && <p className="text-xs text-red-500 font-bold ml-1">{errors.expYears || errors.expMonths}</p>}
                      </div>
                    </div>
                  )}

                  {!isFresher && (
                    <>
                      <div className="space-y-4">
                        <label className="text-[10px] font-black text-[#6B7280] uppercase tracking-widest block mb-2">Experience</label>
                        {formData.professional.experiences.map((exp: any, i: number) => (
                           <div key={exp.id} className="p-5 border border-[#E5E7EB] rounded-2xl bg-[#F9FAFB] relative group">
                             <div className="absolute top-4 right-4 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                               {i > 0 && (
                                 <button onClick={() => {
                                   const newExp = [...formData.professional.experiences];
                                   [newExp[i-1], newExp[i]] = [newExp[i], newExp[i-1]];
                                   setFormData(p => ({...p, professional: {...p.professional, experiences: newExp}}));
                                 }} className="p-1 text-[#6B7280] hover:bg-[#E5E7EB] rounded"><ArrowUp className="w-4 h-4"/></button>
                               )}
                               {i < formData.professional.experiences.length - 1 && (
                                 <button onClick={() => {
                                   const newExp = [...formData.professional.experiences];
                                   [newExp[i+1], newExp[i]] = [newExp[i], newExp[i+1]];
                                   setFormData(p => ({...p, professional: {...p.professional, experiences: newExp}}));
                                 }} className="p-1 text-[#6B7280] hover:bg-[#E5E7EB] rounded"><ArrowDown className="w-4 h-4"/></button>
                               )}
                               <button onClick={() => {
                                 setFormData(p => ({...p, professional: {...p.professional, experiences: p.professional.experiences.filter((_, idx) => idx !== i)}}));
                               }} className="p-1 text-red-500 hover:bg-red-50 rounded"><Trash2 className="w-4 h-4"/></button>
                             </div>
                             
                             <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4 sm:pr-20">
                               <FormInput 
                                 label="Company" 
                                 value={exp.company} 
                                 onChange={(val: string) => {
                                    const newExp = [...formData.professional.experiences];
                                    newExp[i].company = val;
                                    setFormData(p => ({...p, professional: {...p.professional, experiences: newExp}}));
                                 }}
                               />
                               <FormInput 
                                 label="Designation" 
                                 value={exp.designation} 
                                 onChange={(val: string) => {
                                    const newExp = [...formData.professional.experiences];
                                    newExp[i].designation = val;
                                    setFormData(p => ({...p, professional: {...p.professional, experiences: newExp}}));
                                 }}
                               />
                             </div>
                             <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-2 sm:pr-20">
                               <FormMonthYearPicker 
                                 label="From (Month/Year)" 
                                 value={exp.from} 
                                 onChange={(val: string) => {
                                    const newExp = [...formData.professional.experiences];
                                    newExp[i].from = val;
                                    setFormData(p => ({...p, professional: {...p.professional, experiences: newExp}}));
                                 }}
                               />
                               <div>
                                 <FormMonthYearPicker 
                                   label="To (Month/Year)" 
                                   value={exp.to} 
                                   isLocked={exp.isCurrent}
                                   onChange={(val: string) => {
                                      const newExp = [...formData.professional.experiences];
                                      newExp[i].to = val;
                                      setFormData(p => ({...p, professional: {...p.professional, experiences: newExp}}));
                                   }}
                                 />
                               </div>
                             </div>
                             <div className="mb-4 flex items-center">
                               <label className="flex items-center gap-2 cursor-pointer group">
                                  <div className="relative flex items-center">
                                    <input 
                                      type="checkbox" 
                                      checked={exp.isCurrent} 
                                      onChange={(e) => {
                                         let newExp = [...formData.professional.experiences];
                                         if (e.target.checked) {
                                            newExp.forEach((ex) => {
                                              ex.isCurrent = false;
                                              if (ex.to === 'Present') ex.to = '';
                                            });
                                            newExp[i].isCurrent = true;
                                            newExp[i].to = 'Present';
                                            
                                            // Move to the top
                                            const currentItem = newExp.splice(i, 1)[0];
                                            newExp.unshift(currentItem);
                                         } else {
                                            newExp[i].isCurrent = false;
                                            newExp[i].to = '';
                                         }
                                         setFormData(p => ({...p, professional: {...p.professional, experiences: newExp}}));
                                      }}
                                      className="w-4 h-4 border-2 border-[#D1D5DB] rounded checked:bg-primary checked:border-primary appearance-none transition-all cursor-pointer" 
                                    />
                                    <CheckCircle className={`absolute inset-0 m-auto w-2.5 h-2.5 text-white transition-opacity ${exp.isCurrent ? 'opacity-100' : 'opacity-0'}`} />
                                  </div>
                                  <span className="text-xs font-bold text-[#6B7280] group-hover:text-[#111827]">I currently work here</span>
                               </label>
                             </div>
                             <FormTextarea 
                               label="Description" 
                               value={exp.description} 
                               onChange={(val: string) => {
                                  const newExp = [...formData.professional.experiences];
                                  newExp[i].description = val;
                                  setFormData(p => ({...p, professional: {...p.professional, experiences: newExp}}));
                               }}
                             />
                           </div>
                        ))}
                        <button 
                          onClick={() => setFormData(p => ({...p, professional: {...p.professional, experiences: [...p.professional.experiences, {id: Date.now(), company: '', designation: '', from: '', to: '', description: '', isCurrent: false}]}}))}
                          className="flex items-center gap-2 text-primary text-xs font-black uppercase tracking-widest hover:underline mt-2"
                        >
                          <Plus className="w-4 h-4"/> Add Experience
                        </button>
                      </div>
                      <FormInput 
                        label="Notice Period (Days)" 
                        type="number"
                        required
                        error={errors.noticePeriod}
                        value={formData.professional.noticePeriod} 
                        onChange={(val: string) => setFormData(p => ({ ...p, professional: { ...p.professional, noticePeriod: val }}))}
                      />
                    </>
                  )}
                </div>
                   <div>
                      <label className="block text-[10px] font-black text-[#6B7280] uppercase tracking-widest mb-3">Skills</label>
                      <SkillsMultiSelect
                        skills={formData.professional.skills}
                        onChange={(newSkills) => setFormData(p => ({ ...p, professional: { ...p.professional, skills: newSkills }}))}
                      />
                   </div>
              </FormCollapsibleCard>

              {/* Section 3 — Salary Information */}
              <FormCollapsibleCard 
                id={3} 
                title="Salary Information" 
                isCollapsed={collapsedSections[3]} 
                onToggle={() => toggleSection(3)}
              >
                 <div className={`grid gap-4 grid-cols-1 sm:grid-cols-2 ${isFresher ? 'lg:grid-cols-3' : 'lg:grid-cols-4'}`}>
                    <FormSelect 
                      label="CTC Type" 
                      options={['Annual', 'Monthly']} 
                      value={formData.salary.ctcType} 
                      error={errors.ctcType}
                      onChange={(val: string) => setFormData(p => ({ ...p, salary: { ...p.salary, ctcType: val }}))}
                    />
                    <FormSelect 
                      label="Currency" 
                      options={['INR', 'USD', 'GBP', 'EUR']} 
                      value={formData.salary.currency} 
                      error={errors.currency}
                      onChange={(val: string) => setFormData(p => ({ ...p, salary: { ...p.salary, currency: val }}))}
                    />
                    {!isFresher && (
                      <FormInput 
                        label="Current CTC" 
                        type="number" 
                        value={formData.salary.currentCtc} 
                        error={errors.currentCtc}
                        onChange={(val: string) => setFormData(p => ({ ...p, salary: { ...p.salary, currentCtc: val }}))}
                      />
                    )}
                    <FormInput 
                      label="Expected CTC" 
                      type="number" 
                      value={formData.salary.expectedCtc} 
                      error={errors.expectedCtc}
                      onChange={(val: string) => setFormData(p => ({ ...p, salary: { ...p.salary, expectedCtc: val }}))}
                    />
                 </div>
              </FormCollapsibleCard>

              {/* Section 4 — Address */}
              <FormCollapsibleCard 
                id={4} 
                title="Address" 
                isCollapsed={collapsedSections[4]} 
                onToggle={() => toggleSection(4)}
              >
                 <div className="grid grid-cols-1 mb-6">
                    <FormInput 
                      label="Address" 
                      required
                      value={formData.address.street} 
                      error={errors.street}
                      onChange={(val: string) => setFormData(p => ({ ...p, address: { ...p.address, street: val }}))}
                    />
                 </div>
                 <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-6">
                    <FormSelect 
                      label="Country" 
                      required
                      options={['Select', 'India', 'USA', 'UK', 'Germany']} 
                      value={formData.address.country} 
                      error={errors.country}
                      onChange={(val: string) => setFormData(p => ({ ...p, address: { ...p.address, country: val }}))}
                    />
                    <FormSelect 
                      label="State" 
                      required
                      options={['Select', 'Gujarat', 'Maharashtra', 'Karnataka', 'New York']} 
                      value={formData.address.state} 
                      error={errors.state}
                      onChange={(val: string) => setFormData(p => ({ ...p, address: { ...p.address, state: val }}))}
                    />
                 </div>
                 <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    <FormInput 
                      label="Town/City" 
                      required
                      value={formData.address.city} 
                      error={errors.city}
                      onChange={(val: string) => setFormData(p => ({ ...p, address: { ...p.address, city: val }}))}
                    />
                    <FormInput 
                      label="Zip/Postal Code" 
                      required
                      value={formData.address.zip} 
                      error={errors.zip}
                      onChange={(val: string) => setFormData(p => ({ ...p, address: { ...p.address, zip: val }}))}
                    />
                 </div>
              </FormCollapsibleCard>

              {/* Section 5 — Additional Information */}
              {job.customFields && job.customFields.length > 0 && (
                <FormCollapsibleCard 
                  id={5} 
                  title="Additional Information" 
                  subtitle="Required for this specific job"
                  isCollapsed={collapsedSections[5]} 
                  onToggle={() => toggleSection(5)}
                >
                  <div className="space-y-8">
                    {job.customFields.map((f: CustomField) => (
                      <div key={f.id} className="max-w-2xl">
                        <label className="flex items-center gap-2 text-[10px] font-black text-[#6B7280] mb-3">
                          {f.label} {!f.required && <span className="px-1.5 py-0.5 bg-[#F3F4F6] text-[#9CA3AF] rounded text-[8px] border border-[#E5E7EB] font-bold">Optional</span>}
                        </label>
                        {f.type === 'Yes/No' ? (
                          <div className="flex items-center gap-4">
                             <div className="flex bg-[#F3F4F6] rounded-xl p-1 border border-[#E5E7EB]">
                                {['Yes', 'No'].map(o => (
                                  <button 
                                    key={o}
                                    onClick={() => setFormData(prev => ({...prev, customAnswers: {...prev.customAnswers, [f.label]: o}}))}
                                    className={`px-8 py-2 text-xs font-black rounded-lg transition-all ${
                                      (formData.customAnswers[f.label] || 'Yes') === o 
                                        ? 'bg-primary text-white shadow-lg shadow-primary/20' 
                                        : 'text-[#6B7280] hover:text-[#111827]'
                                    }`}
                                  >
                                    {o}
                                  </button>
                                ))}
                             </div>
                          </div>
                        ) : (
                          <div className="space-y-2">
                             <input 
                               type={f.type === 'Number' ? 'number' : f.type === 'Date' ? 'date' : 'text'}
                               placeholder={f.label === 'Portfolio URL' ? 'https://yourportfolio.com' : f.label}
                               className="w-full border border-[#E5E7EB] rounded-2xl px-5 py-4 text-sm font-bold focus:ring-4 focus:ring-primary/10 focus:border-primary bg-white placeholder:text-[#9CA3AF]"
                               onChange={(e) => setFormData(prev => ({...prev, customAnswers: {...prev.customAnswers, [f.label]: e.target.value}}))}
                             />
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </FormCollapsibleCard>
              )}
            </div>

            {/* Profile sync radio group */}
            <div className="bg-white rounded-2xl border border-[#E5E7EB] shadow-sm p-6 sm:p-8">
              <h4 className="text-sm font-black text-[#111827] mb-1.5">Update your profile with these details?</h4>
              <div className="flex gap-2 items-start mb-4 text-[#6B7280]">
                <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-primary" />
                <p className="text-xs font-bold leading-relaxed">Your <b className="text-[#111827]">personal information</b> is always kept in sync with your profile. This choice only controls whether your <b className="text-[#111827]">professional, salary &amp; address</b> details are updated too.</p>
              </div>
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => setSyncProfile(true)}
                  className={`w-full flex items-center gap-3 p-4 rounded-xl border-2 text-left transition-all ${
                    syncProfile
                      ? 'border-primary bg-primary/5'
                      : 'border-[#E5E7EB] hover:border-[#C7C9F0]'
                  }`}
                >
                  <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${syncProfile ? 'border-primary' : 'border-[#D1D5DB]'}`}>
                    {syncProfile && <div className="w-2.5 h-2.5 rounded-full bg-primary" />}
                  </div>
                  <div>
                    <p className="text-sm font-black text-[#111827]">Yes, update my full profile</p>
                    <p className="text-xs font-bold text-[#6B7280] mt-0.5">Also save my professional, salary &amp; address details for faster future applications.</p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setSyncProfile(false)}
                  className={`w-full flex items-center gap-3 p-4 rounded-xl border-2 text-left transition-all ${
                    !syncProfile
                      ? 'border-primary bg-primary/5'
                      : 'border-[#E5E7EB] hover:border-[#C7C9F0]'
                  }`}
                >
                  <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${!syncProfile ? 'border-primary' : 'border-[#D1D5DB]'}`}>
                    {!syncProfile && <div className="w-2.5 h-2.5 rounded-full bg-primary" />}
                  </div>
                  <div>
                    <p className="text-sm font-black text-[#111827]">No, only update my personal information</p>
                    <p className="text-xs font-bold text-[#6B7280] mt-0.5">We'll keep your personal details current — the rest of your profile stays unchanged.</p>
                  </div>
                </button>
              </div>
            </div>

            {/* Referral Code */}
            <div className="bg-white rounded-2xl border border-[#E5E7EB] shadow-sm p-6 sm:p-8">
              <div className="flex items-center gap-2 mb-1.5">
                <h4 className="text-sm font-black text-[#111827]">Referral Code</h4>
                <span className="px-1.5 py-0.5 bg-[#F3F4F6] text-[#9CA3AF] rounded text-[8px] border border-[#E5E7EB] font-bold">Optional</span>
              </div>
              <p className="text-xs font-bold text-[#6B7280] mb-4">If someone referred you for this position, enter their referral code below.</p>
              <div className="relative max-w-md">
                <div className="absolute left-4 top-1/2 -translate-y-1/2 text-[#9CA3AF]">
                  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
                </div>
                <input
                  type="text"
                  value={referralCode}
                  onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                  placeholder="e.g. REF-2026-ABCD"
                  disabled={referralStatus === 'verifying' || referralStatus === 'verified'}
                  className={`w-full border rounded-2xl pl-12 pr-12 py-4 text-sm font-bold focus:ring-4 focus:ring-primary/10 focus:border-primary bg-white placeholder:text-[#9CA3AF] tracking-wider uppercase transition-all duration-300 ${
                    referralStatus === 'verified'
                      ? 'border-emerald-400 bg-emerald-50/30'
                      : referralStatus === 'invalid'
                        ? 'border-red-400 bg-red-50/30'
                        : 'border-[#E5E7EB]'
                  }`}
                />
                {/* Inline status indicator inside input */}
                <div className="absolute right-4 top-1/2 -translate-y-1/2">
                  {referralStatus === 'verifying' && (
                    <svg className="animate-spin w-5 h-5 text-primary" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                  )}
                  {referralStatus === 'verified' && (
                    <button
                      type="button"
                      onClick={() => { setReferralCode(''); setReferralStatus('idle'); setReferrerName(''); }}
                      className="w-6 h-6 rounded-full bg-[#E5E7EB] hover:bg-red-100 text-[#6B7280] hover:text-red-500 flex items-center justify-center transition-colors"
                      title="Clear referral code"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {referralStatus === 'invalid' && (
                    <button
                      type="button"
                      onClick={() => { setReferralCode(''); setReferralStatus('idle'); setReferrerName(''); }}
                      className="w-6 h-6 rounded-full bg-red-100 hover:bg-red-200 text-red-500 flex items-center justify-center transition-colors"
                      title="Clear and try again"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Auto Fill button for demo scenario */}
              {referralStatus === 'idle' && !referralCode && (
                <button
                  type="button"
                  onClick={() => setReferralCode('REF-2026-ABCD')}
                  className="mt-3 inline-flex items-center gap-2 px-4 py-2 text-[11px] font-black text-primary bg-primary/5 hover:bg-primary/10 border border-primary/20 hover:border-primary/30 rounded-xl transition-all active:scale-95 uppercase tracking-widest"
                >
                  <Zap className="w-3.5 h-3.5" />
                  Auto Fill
                </button>
              )}

              {/* Verification Result — only shown after verification completes */}

              {referralStatus === 'verified' && (
                <div className="mt-4 flex items-center gap-3 p-4 bg-emerald-50 border border-emerald-200 rounded-xl animate-in slide-in-from-top-2 duration-300">
                  <div className="w-9 h-9 rounded-full bg-emerald-500 flex items-center justify-center shrink-0 shadow-lg shadow-emerald-500/25">
                    <CheckCircle className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <p className="text-xs font-black text-emerald-700 uppercase tracking-wider">Verified</p>
                    <p className="text-sm font-bold text-emerald-900 mt-0.5">Referred by <span className="font-black">{referrerName}</span></p>
                  </div>
                </div>
              )}

              {referralStatus === 'invalid' && (
                <div className="mt-4 flex items-center gap-3 p-4 bg-red-50 border border-red-200 rounded-xl animate-in slide-in-from-top-2 duration-300">
                  <div className="w-9 h-9 rounded-full bg-red-500 flex items-center justify-center shrink-0 shadow-lg shadow-red-500/25">
                    <AlertTriangle className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <p className="text-xs font-black text-red-700 uppercase tracking-wider">Invalid Code</p>
                    <p className="text-sm font-bold text-red-600 mt-0.5">Please add a valid referral code.</p>
                  </div>
                </div>
              )}
            </div>

            {/* Action Bar spacer */}
            <div className="h-24" />
          </div>
        )}

        {/* STEP 2: Review & Submit */}
        {step === 2 && (
          <div className="animate-in zoom-in-95 duration-500 space-y-8 flex-1">
            <div className="text-center mb-10 overflow-hidden">
               <h2 className="text-3xl font-black text-[#111827]">Review Your Application</h2>
               <p className="text-base text-[#6B7280] mt-2 font-medium">Please review your information before submitting.</p>
            </div>
               
            <div className="space-y-6">
               <ReviewCard title="PERSONAL INFORMATION" data={[
                  { label: 'Full Name', value: `${formData.personal.firstName} ${formData.personal.lastName}` },
                  { label: 'Email', value: formData.personal.email },
                  { label: 'Contact Number', value: `+91 ${formData.personal.contactNumber}` },
                  { label: 'Date of Birth', value: formData.personal.dob },
                  { label: 'Gender', value: formData.personal.gender },
                  { label: 'Marital Status', value: formData.personal.maritalStatus },
                  { label: 'LinkedIn Profile', value: formData.personal.linkedin }
               ]} />

               <ReviewCard title="PROFESSIONAL DETAILS" data={[
                  ...(!isFresher ? formData.professional.experiences.map((exp: any, i: number) => ({
                    label: `Experience ${i+1}`,
                    value: (
                      <div className="text-sm">
                        <div className="font-bold text-[#111827]">{exp.designation} at {exp.company}</div>
                        <div className="text-xs text-[#6B7280]">{exp.from} - {exp.to}</div>
                        {exp.description && <div className="text-xs text-[#4B5563] mt-1">{exp.description}</div>}
                      </div>
                    )
                  })) : []),
                  { label: 'Total Experience', value: isFresher ? 'Fresher' : `${formData.professional.expYears} Years, ${formData.professional.expMonths} Months` },
                  { label: 'Highest Qualification', value: formData.professional.highestQualification },
                  { label: 'Notice Period', value: formData.professional.noticePeriod },
                  { label: 'Skills', value: formData.professional.skills.join(', ') }
               ]} />

               <ReviewCard title="SALARY INFORMATION" data={[
                  { label: 'CTC Type', value: formData.salary.ctcType },
                  { label: 'Currency', value: formData.salary.currency },
                  { label: 'Current CTC', value: formData.salary.currentCtc },
                  { label: 'Expected CTC', value: formData.salary.expectedCtc }
               ]} />

               <ReviewCard title="ADDRESS INFORMATION" data={[
                  { label: 'Address', value: formData.address.street },
                  { label: 'Country', value: formData.address.country },
                  { label: 'State', value: formData.address.state },
                  { label: 'Town/City', value: formData.address.city },
                  { label: 'Zip/Postal Code', value: formData.address.zip }
               ]} />

               {job.customFields && job.customFields.length > 0 && (
                  <ReviewCard title="ADDITIONAL INFORMATION" data={[
                     ...Object.entries(formData.customAnswers).map(([k, v]) => ({ 
                        label: k, 
                        value: k.includes('URL') ? <a href={String(v)} target="_blank" className="text-primary underline flex items-center gap-1">{String(v)} <ExternalLink className="w-3 h-3" /></a> : String(v) 
                     }))
                  ]} />
               )}

               {referralCode && referralStatus === 'verified' && (
                  <ReviewCard title="REFERRAL" data={[
                     { label: 'Referral Code', value: referralCode },
                     { label: 'Referred By', value: referrerName },
                     { label: 'Status', value: <span className="inline-flex items-center gap-1.5 text-emerald-600 font-black"><CheckCircle className="w-3.5 h-3.5" /> Verified</span> }
                  ]} />
               )}

               <div className="bg-[#F9FAFB] border border-[#E5E7EB] rounded-3xl p-8 flex items-center justify-between group">
                  <div className="flex items-center gap-4">
                     <div className="w-16 h-16 bg-white rounded-2xl border border-[#E5E7EB] flex items-center justify-center text-primary group-hover:border-primary/30 transition-colors">
                        <FileText className="w-8 h-8" />
                     </div>
                     <div>
                        <p className="text-[10px] font-black text-[#9CA3AF] uppercase tracking-widest mb-1">Resume</p>
                        <p className="text-base font-black text-[#111827]">{resumeName || 'Manually Filled'}</p>
                     </div>
                  </div>
                  <div className="flex items-center gap-4">
                     {resumeName && <button className="p-3 text-primary hover:bg-primary/5 rounded-xl transition-colors"><Download className="w-6 h-6" /></button>}
                     <button onClick={() => setStep(1)} className="text-primary font-black text-xs hover:underline uppercase tracking-widest">Edit</button>
                  </div>
               </div>
            </div>

            <div className="h-32" />
          </div>
        )}

        {/* Fixed Action Bar for Step 2 and 3 */}
        {step > 0 && (
           <div className="fixed bottom-0 left-0 right-0 bg-white/60 backdrop-blur-xl border-t border-[#E5E7EB] px-4 sm:px-6 py-4 sm:py-6 z-50">
              <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
                 {step === 1 ? (
                    <>
                       <button onClick={() => setStep(0)} className="text-[#6B7280] hover:text-primary font-black text-[11px] transition-colors uppercase tracking-[0.2em] flex items-center gap-2">
                         <span className="text-lg">←</span> Change Resume
                       </button>
                       <div className="flex items-center gap-4">
                          <button
                            onClick={() => setShowLeaveConfirm(true)}
                            className="px-4 py-3.5 text-[#6B7280] hover:text-red-500 text-xs font-black rounded-2xl transition-colors uppercase tracking-widest"
                          >
                            Cancel
                          </button>
                          <button
                            onClick={handleSaveDraft}
                            className="px-8 py-3.5 border-2 border-[#E5E7EB] text-[#374151] text-xs font-black rounded-2xl hover:bg-white transition-all uppercase tracking-widest shadow-sm active:scale-95"
                          >
                            Save Draft
                          </button>
                           <button
                             onClick={handleContinueToReview}
                             disabled={jobClosed}
                             className={`px-10 py-3.5 text-white text-xs font-black rounded-2xl shadow-xl transition-all uppercase tracking-widest flex items-center gap-2 active:scale-95 ${
                               jobClosed
                                 ? 'bg-gray-300 cursor-not-allowed shadow-none'
                                 : 'bg-primary hover:bg-primary-hover shadow-primary/30'
                             }`}
                           >
                             Continue to Review <ArrowRight className="w-4 h-4" />
                           </button>
                       </div>
                    </>
                 ) : (
                    <>
                       <button onClick={() => { setStep(1); window.scrollTo(0, 0); }} className="text-primary font-black text-[11px] hover:underline uppercase tracking-[0.2em] flex items-center gap-2">
                         <span className="text-lg">←</span> Edit Details
                       </button>
                       <button 
                         onClick={handleSubmit}
                         className="px-12 py-4 bg-primary text-white text-sm font-black rounded-2xl hover:bg-primary-hover shadow-2xl shadow-primary/40 transition-all uppercase tracking-[0.2em] flex items-center justify-center gap-3 w-full max-w-[400px] active:scale-95"
                       >
                         Complete & Submit <ArrowRight className="w-5 h-5" />
                       </button>
                    </>
                 )}
              </div>
           </div>
        )}

        {/* Global Footer */}
        <div className="py-10 border-t border-[#E5E7EB] mt-auto flex flex-col sm:flex-row justify-between items-center gap-3 text-[10px] font-black text-[#9CA3AF] uppercase tracking-[0.2em] px-2">
           <div>Powered by CollabCRM</div>
           <div className="flex gap-10">
              <button className="hover:text-primary transition-colors">Privacy Policy</button>
              <span className="cursor-default">© {new Date().getFullYear()}</span>
           </div>
        </div>

        {/* Leave-without-saving confirmation — the explicit exit the candidate was
            missing. Leaving keeps a previously saved draft; the red action removes it. */}
        {showLeaveConfirm && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6">
            <div className="absolute inset-0 bg-[#0B1120]/55 backdrop-blur-md animate-in fade-in duration-200" onClick={() => setShowLeaveConfirm(false)} />
            <div className="relative bg-white rounded-[28px] shadow-[0_30px_80px_-20px_rgba(11,17,32,0.45)] w-full max-w-[430px] overflow-hidden border border-black/5 animate-in fade-in zoom-in-95 duration-200">
              <button
                onClick={() => setShowLeaveConfirm(false)}
                aria-label="Close"
                className="absolute top-5 right-5 w-8 h-8 rounded-full flex items-center justify-center text-[#9CA3AF] hover:text-[#111827] hover:bg-[#F3F4F6] transition-all"
              >
                <X className="w-4 h-4" />
              </button>
              <div className="p-7 sm:p-8">
                <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-500 flex items-center justify-center mb-5 ring-8 ring-amber-50/50">
                  <AlertTriangle className="w-7 h-7" strokeWidth={2.25} />
                </div>
                <h3 className="text-[22px] sm:text-2xl font-black text-[#0B1120] tracking-tight mb-2 leading-tight">Unsaved changes</h3>
                <p className="text-[#6B7280] text-[13px] sm:text-sm font-medium leading-relaxed mb-6">
                  Your recent edits haven&apos;t been saved. Are you sure you want to leave?
                </p>
                <div className="flex gap-3">
                  <button
                    onClick={() => setShowLeaveConfirm(false)}
                    className="flex-1 px-5 py-3.5 bg-white text-[#374151] text-[11px] font-black rounded-2xl border border-[#E5E7EB] hover:bg-[#F9FAFB] hover:border-[#D1D5DB] transition-all uppercase tracking-widest active:scale-[0.98]"
                  >
                    Keep Editing
                  </button>
                  <button
                    onClick={leaveForm}
                    className="flex-1 px-5 py-3.5 bg-[#0B1120] text-white text-[11px] font-black rounded-2xl hover:bg-black transition-all uppercase tracking-widest shadow-lg shadow-[#0B1120]/20 active:scale-[0.98]"
                  >
                    Leave
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Success Toast */}
        {showToast && (
          <div className="fixed bottom-28 left-1/2 -translate-x-1/2 bg-[#111827] text-white px-6 py-3 rounded-full shadow-2xl z-[100] animate-in slide-in-from-bottom-5 duration-300 flex items-center gap-3">
            <CheckCircle className="w-5 h-5 text-primary" />
            <span className="text-sm font-bold">Draft saved successfully</span>
          </div>
        )}
      </div>
    </PortalLayout>
  );
}

// UI Components
function FormCollapsibleCard({ title, subtitle, children, isCollapsed, onToggle }: any) {
  return (
    <div className="bg-white rounded-3xl border border-[#E5E7EB] shadow-sm overflow-hidden transition-all duration-300">
      <button 
        onClick={onToggle}
        className="w-full px-5 sm:px-8 py-5 sm:py-6 flex items-center justify-between hover:bg-[#F9FAFB] transition-colors group"
      >
        <div>
           <h3 className="text-sm font-black text-[#111827] uppercase tracking-widest group-hover:text-primary transition-colors">{title}</h3>
           {subtitle && <p className="text-[11px] text-[#6B7280] font-bold mt-0.5">{subtitle}</p>}
        </div>
        <div className={`p-2 rounded-lg bg-[#F4F5FA] text-[#6B7280] group-hover:text-primary transition-all duration-300 ${isCollapsed ? 'rotate-0' : 'rotate-180'}`}>
           <ChevronDown className="w-4 h-4" />
        </div>
      </button>
      <div className={`transition-all duration-300 ${isCollapsed ? 'max-h-0 opacity-0' : 'max-h-[2000px] opacity-100 p-5 sm:p-8 pt-0'}`}>
         <div className="border-t border-[#F3F4F6] pt-8">
            {children}
         </div>
      </div>
    </div>
  );
}

function FormInput(props: any) {
  const { label, required, value, isExtracted, isLocked, type = 'text', placeholder, onChange, error } = props;
  const showSparkle = !!isExtracted && !isLocked && type !== 'date';
  
  return (
    <div className={`space-y-2 group ${error ? 'error-field' : ''}`}>
      <label className="text-[10px] font-black text-[#6B7280] uppercase tracking-widest ml-1 flex items-center gap-1.5 min-h-[1.2rem]">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      <div className="relative">
        {isLocked && <div className="absolute left-4 top-1/2 -translate-y-1/2 z-10 text-[#9CA3AF]"><Lock className="w-3.5 h-3.5" /></div>}
        <input
          type={type}
          defaultValue={value}
          readOnly={isLocked}
          placeholder={placeholder}
          onChange={(e) => onChange?.(e.target.value)}
          className={`w-full border rounded-xl px-5 py-3.5 text-sm font-bold transition-all focus:outline-none focus:ring-4 ${
            isLocked 
              ? 'bg-[#F3F4F6] border-[#E5E7EB] text-[#9CA3AF] pl-10 cursor-not-allowed shadow-inner' 
              : error
                ? 'bg-white border-red-500 text-[#111827] focus:ring-red-500/10 focus:border-red-500 cursor-text'
                : 'bg-white border-[#E5E7EB] text-[#111827] focus:ring-primary/10 focus:border-primary hover:border-[#D1D5DB] hover:shadow-sm cursor-text'
          }`}
        />
        {showSparkle && (
           <div className="absolute right-4 top-1/2 -translate-y-1/2 text-primary">
              <Sparkles className="w-4 h-4 fill-primary" />
           </div>
        )}
      </div>
      {error && <p className="text-xs text-red-500 font-bold ml-1">{error}</p>}
    </div>
  );
}

 function FormPhoneInput({ label, required, value, isExtracted: _isExtracted, onChange, error }: any) {
  return (
    <div className={`space-y-2 ${error ? 'error-field' : ''}`}>
      <label className="text-[10px] font-black text-[#6B7280] uppercase tracking-widest ml-1">{label} {required && <span className="text-red-500">*</span>}</label>
      <div className="flex gap-2">
         <div className="w-[72px] shrink-0 relative">
            <select className="w-full border border-[#E5E7EB] rounded-xl px-3 py-3.5 text-xs font-bold appearance-none bg-[#F9FAFB]">
               <option>+91</option>
               <option>+1</option>
               <option>+44</option>
            </select>
            <ChevronDown className="w-3 h-3 text-[#9CA3AF] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
         </div>
         <div className="relative flex-1">
            <input 
              type="text" 
              defaultValue={value}
              onChange={(e) => onChange?.(e.target.value)}
              className={`w-full border rounded-xl px-5 py-3.5 text-sm font-bold focus:outline-none focus:ring-4 placeholder:text-gray-300 ${
                error
                  ? 'bg-white border-red-500 text-[#111827] focus:ring-red-500/10 focus:border-red-500'
                  : 'bg-white border-[#E5E7EB] text-[#111827] focus:ring-primary/10 focus:border-primary'
              }`} 
              placeholder="98765 43210"
            />
         </div>
      </div>
      {error && <p className="text-xs text-red-500 font-bold ml-1">{error}</p>}
    </div>
  );
}

 function FormSelect({ label, options, value, onChange, error, required }: any) {
  return (
    <div className={`space-y-2 ${error ? 'error-field' : ''}`}>
      <label className="text-[10px] font-black text-[#6B7280] uppercase tracking-widest ml-1">{label} {required && <span className="text-red-500">*</span>}</label>
      <div className="relative">
        <select
          defaultValue={value}
          onChange={(e) => onChange?.(e.target.value)}
          className={`w-full border bg-white rounded-xl px-5 py-3.5 text-sm font-bold focus:outline-none focus:ring-4 appearance-none text-[#111827] transition-all ${
            error
              ? 'border-red-500 focus:ring-red-500/10 focus:border-red-500'
              : 'border-[#E5E7EB] focus:ring-primary/10 focus:border-primary hover:border-[#D1D5DB]'
          }`}
        >
          {options.map((opt: string) => <option key={opt} value={opt === 'Select' ? '' : opt}>{opt}</option>)}
        </select>
        <ChevronDown className="w-4 h-4 text-[#9CA3AF] absolute right-5 top-1/2 -translate-y-1/2 pointer-events-none" />
      </div>
      {error && <p className="text-xs text-red-500 font-bold ml-1">{error}</p>}
    </div>
  );
}

function FormMonthYearPicker({ label, required, value, isLocked, onChange, error }: any) {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 40 }, (_, i) => String(currentYear - i));

  const [year, month] = value ? value.split('-') : ['', ''];

  const handleMonthChange = (newMonth: string) => {
    if (!year && newMonth) onChange(`${currentYear}-${newMonth}`);
    else onChange(`${year}-${newMonth}`);
  };

  const handleYearChange = (newYear: string) => {
    if (!month && newYear) onChange(`${newYear}-Jan`);
    else onChange(`${newYear}-${month}`);
  };

  if (isLocked) {
     return <FormInput label={label} value="Present" isLocked={true} type="text" onChange={() => {}} />
  }

  return (
    <div className={`space-y-2 group ${error ? 'error-field' : ''}`}>
      <label className="text-[10px] font-black text-[#6B7280] uppercase tracking-widest ml-1 flex items-center gap-1.5 min-h-[1.2rem]">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      <div className="flex gap-2">
        <div className="relative flex-1">
          <select
            value={month}
            onChange={(e) => handleMonthChange(e.target.value)}
            className={`w-full border rounded-xl pl-4 pr-8 py-3.5 text-sm font-bold appearance-none transition-colors focus:outline-none focus:ring-4 ${
              error
                ? 'bg-white border-red-500 text-[#111827] focus:ring-red-500/10 focus:border-red-500'
                : 'bg-[#F9FAFB] border-[#E5E7EB] text-[#111827] focus:ring-primary/10 focus:border-primary hover:border-[#D1D5DB]'
            }`}
          >
            <option value="" disabled>Month</option>
            {months.map(m => <option key={m} value={m}>{m}</option>)}
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-[#9CA3AF] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>
        <div className="relative w-24">
          <select
            value={year}
            onChange={(e) => handleYearChange(e.target.value)}
            className={`w-full border rounded-xl pl-4 pr-8 py-3.5 text-sm font-bold appearance-none transition-colors focus:outline-none focus:ring-4 ${
              error
                ? 'bg-white border-red-500 text-[#111827] focus:ring-red-500/10 focus:border-red-500'
                : 'bg-[#F9FAFB] border-[#E5E7EB] text-[#111827] focus:ring-primary/10 focus:border-primary hover:border-[#D1D5DB]'
            }`}
          >
            <option value="" disabled>Year</option>
            {years.map(y => <option key={y} value={y}>{y}</option>)}
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-[#9CA3AF] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>
      </div>
      {error && <p className="text-xs text-red-500 font-bold ml-1">{error}</p>}
    </div>
  );
}

function FormTextarea({ label, value }: any) {
  return (
    <div className="space-y-2">
      <label className="block text-[10px] font-black text-[#6B7280] uppercase tracking-widest ml-1">{label}</label>
      <textarea
        defaultValue={value}
        rows={4}
        className="w-full border border-[#E5E7EB] bg-white rounded-2xl px-5 py-4 text-sm font-bold focus:outline-none focus:ring-4 focus:ring-primary/10 focus:border-primary text-[#111827] resize-none hover:border-[#D1D5DB] transition-all"
      />
    </div>
  );
}

function ReviewCard({ title, data }: { title: string, data: any[] }) {
  return (
    <div className="bg-white rounded-[32px] border border-[#E5E7EB] p-5 sm:p-10 shadow-sm relative overflow-hidden group">
      <div className="absolute top-0 left-0 w-1.5 h-full bg-primary/5 group-hover:bg-primary/20 transition-all" />
      <div className="mb-8 border-b border-[#F3F4F6] pb-6">
        <h3 className="text-sm font-black text-[#111827] uppercase tracking-[0.15em]">{title}</h3>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-y-10 gap-x-12">
        {data.map((item, i) => (
          <div key={i} className="space-y-2">
            <p className="text-[10px] font-black text-[#6B7280] uppercase tracking-widest">{item.label}</p>
            <div className="text-[14px] font-bold text-[#111827] leading-relaxed">
              {item.value || <span className="text-gray-300">Not Provided</span>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
