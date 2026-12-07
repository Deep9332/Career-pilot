export type UserRole = 'USER' | 'RECRUITER' | 'ADMIN';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  image?: string | null;
  role: UserRole;
  isActive: boolean;
}

export interface AuthSession {
  id: string;
  userId: string;
  expiresAt: string;
}

export interface MeResponse {
  user: AuthUser;
  session: AuthSession;
}

export interface HealthResponse {
  status: 'ok' | 'degraded';
  service: string;
  database: 'connected' | 'disconnected';
  timestamp: string;
}

export interface EducationEntry {
  degree: string;
  institution: string;
  year: string;
}

export interface UserProfile {
  id: string;
  userId: string;
  location: string | null;
  headline: string | null;
  education: EducationEntry[] | null;
  skills: string[];
  experienceYears: number;
  experienceSummary: string | null;
  preferredRoles: string[];
  preferredLocations: string[];
  emailAlertsEnabled: boolean;
  statusEmailEnabled: boolean;
  minMatchScore: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProfileResponse {
  user: {
    id: string;
    name: string;
    email: string;
    image?: string | null;
    emailVerified?: boolean;
    role: UserRole;
    isActive: boolean;
    createdAt: string;
  };
  profile: UserProfile;
  connectedProviders?: string[];
  activeResume?: {
    id: string;
    fileName: string;
    extractedSkills: string[];
    updatedAt: string;
  } | null;
}

export interface ResumeItem {
  id: string;
  userId: string;
  fileName: string;
  fileSizeBytes: number;
  mimeType: string;
  extractedText: string;
  extractedSkills: string[];
  strengths: string[];
  missingInfo: string[];
  suggestions: string[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface JobItem {
  id: string;
  externalId: string;
  source: string;
  title: string;
  company: string;
  location: string;
  workMode: string | null;
  description: string;
  requiredSkills: string[];
  salaryText: string | null;
  applyUrl: string;
  postedAt: string | null;
  fetchedAt: string;
  isSaved: boolean;
  hasApplied?: boolean;
  applicationStatus?: ApplicationStatus | null;
  postedById?: string | null;
  matchScore: number | null;
  matchSource?: 'ai' | 'skills' | null;
  matchedSkills?: string[];
  isNew?: boolean;
}

export interface JobsListResponse {
  jobs: JobItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  matchingContext?: {
    candidateSkills: string[];
    preferredRoles: string[];
    activeResumeName: string | null;
  };
}

export interface SyncJobsResponse {
  provider: string;
  fetchedCount: number;
  newCount: number;
}

export interface LearningRoadmapDay {
  day: number;
  focusTopic: string;
  tasks: string[];
}

export interface LearningRoadmap {
  summary: string;
  days: LearningRoadmapDay[];
}

export interface JobMatchDetail {
  id: string;
  userId: string;
  jobId: string;
  resumeId: string | null;
  matchScore: number;
  matchingSkills: string[];
  missingSkills: string[];
  suggestions: string[];
  learningRoadmap: LearningRoadmap | null;
  notifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface JobDetailItem extends JobItem {
  match: JobMatchDetail | null;
}

export type ApplicationStatus =
  | 'APPLIED'
  | 'SHORTLISTED'
  | 'INTERVIEW'
  | 'SELECTED'
  | 'REJECTED';

export interface ApplicationItem {
  id: string;
  userId: string;
  jobId: string | null;
  company: string;
  roleTitle: string;
  status: ApplicationStatus;
  appliedDate: string;
  followUpDate: string | null;
  followUpRemindedAt: string | null;
  salary: string | null;
  applyUrl: string | null;
  notes: string | null;
  coverLetterDraft: string | null;
  followUpDraft: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface EmailPolishResponse {
  subject: string;
  body: string;
  tips: string[];
}

export type InterviewStatus = 'SCHEDULED' | 'COMPLETED' | 'CANCELLED';

export interface PrepQuestionItem {
  question: string;
  sampleAnswer: string;
  focusTip: string;
}

export interface CompanyInterviewInsight {
  companyName: string;
  headquarters?: string;
  officialWebsite?: string;
  industry: string;
  summary: string;
  interviewFocus: string[];
  webReferences?: Array<{ title: string; url: string }>;
  source: string;
}

export interface InterviewPrepData {
  hrQuestions: PrepQuestionItem[];
  technicalQuestions: PrepQuestionItem[];
  roleQuestions: PrepQuestionItem[];
  companyInsight?: CompanyInterviewInsight;
}

export interface InterviewItem {
  id: string;
  userId: string;
  applicationId: string | null;
  company: string;
  roleTitle: string;
  roundName: string;
  scheduledAt: string;
  reminderSentAt: string | null;
  prepQuestions: InterviewPrepData | null;
  notes: string | null;
  status: InterviewStatus;
  createdAt: string;
  updatedAt: string;
}

export interface AnswerEvaluation {
  score: number;
  strengths: string[];
  improvements: string[];
  betterAnswer: string;
}

export type NotificationType =
  | 'WELCOME'
  | 'NEW_JOB_ALERT'
  | 'INTERVIEW_REMINDER'
  | 'FOLLOW_UP_REMINDER'
  | 'STATUS_UPDATE'
  | 'PASSWORD_RESET';

export type DeliveryStatus = 'QUEUED' | 'SENT' | 'FAILED';

export interface NotificationItem {
  id: string;
  userId: string;
  type: NotificationType;
  subject: string;
  bodyPreview: string;
  jobId: string | null;
  applicationId: string | null;
  interviewId: string | null;
  deliveryStatus: DeliveryStatus;
  errorMessage: string | null;
  sentAt: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface DashboardResponse {
  kpis: {
    totalJobs: number;
    matchingJobs: number;
    savedJobsCount: number;
    totalApplications: number;
    interviewsScheduled: number;
    selectedCount: number;
    rejectedCount: number;
  };
  monthlyActivity: {
    month: string;
    applications: number;
    interviews: number;
  }[];
  recentAlerts: NotificationItem[];
  upcomingInterviews: {
    id: string;
    company: string;
    roleTitle: string;
    roundName: string;
    scheduledAt: string;
    status: InterviewStatus;
  }[];
  recommendedJobs?: {
    id: string;
    title: string;
    company: string;
    location: string;
    workMode: string | null;
    salaryText: string | null;
    matchScore: number;
    matchedSkills: string[];
  }[];
  profileReadiness?: {
    score: number;
    hasResume: boolean;
    activeResumeName: string | null;
    skillsCount: number;
    googleConnected: boolean;
    hasApplications: boolean;
  };
}

export interface AdminOverview {
  totalUsers: number;
  activeUsers: number;
  totalJobs: number;
  activeJobs: number;
  totalApplications: number;
  totalResumes: number;
  sentEmails: number;
  failedEmails: number;
}

export interface AdminUserItem {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
  _count: {
    applications: number;
    resumes: number;
    notifications: number;
  };
}

export interface AdminJobItem {
  id: string;
  source: string;
  title: string;
  company: string;
  location: string;
  workMode: string | null;
  isActive: boolean;
  createdByAdmin: boolean;
  applyUrl: string;
  fetchedAt: string;
}

export interface AdminLogsResponse {
  syncLogs: {
    id: string;
    provider: string;
    status: 'SUCCESS' | 'FAILED';
    fetchedCount: number;
    newCount: number;
    errorMessage: string | null;
    createdAt: string;
    triggeredBy: { email: string } | null;
  }[];
  emailLogs: (NotificationItem & { user: { email: string } })[];
}

export type EmailImportance = 'NORMAL' | 'IMPORTANT';
export type InboundEmailStatus =
  | 'AUTO_REPLIED'
  | 'NEEDS_ADMIN_REPLY'
  | 'ADMIN_REPLIED';

export interface InboundEmailItem {
  id: string;
  userId: string | null;
  senderName: string | null;
  senderEmail: string;
  recipientEmail: string;
  subject: string;
  body: string;
  importance: EmailImportance;
  importanceReason: string | null;
  status: InboundEmailStatus;
  replySubject: string | null;
  replyBody: string | null;
  repliedBy: string | null;
  repliedAt: string | null;
  createdAt: string;
}

export interface EmailAutoReplyRule {
  id: string;
  autoReplyEnabled: boolean;
  importanceKeywords: string[];
  updatedAt: string;
}

export interface AdminEmailsResponse {
  emails: InboundEmailItem[];
  counts: {
    needsReplyCount: number;
    autoRepliedCount: number;
    adminRepliedCount: number;
    total: number;
  };
  rule: EmailAutoReplyRule;
}

export interface JobReadinessData {
  readinessLevel: 'STRONG_FIT' | 'FIX_GAPS_FIRST' | 'STRETCH_ROLE';
  readinessScore: number;
  verdict: string;
  resumeBullets: string[];
  referralDm: string;
  hrColdEmail: {
    subject: string;
    body: string;
  };
  followUpMessage: string;
}

export interface SalaryBreakdownData {
  annualCtcInr: number;
  fixedAnnualInr: number;
  variableAnnualInr: number;
  monthlyGrossInr: number;
  monthlyBasicInr: number;
  monthlyHraInr: number;
  monthlySpecialAllowanceInr: number;
  monthlyEmployeePfInr: number;
  monthlyEmployerPfInr: number;
  monthlyProfessionalTaxInr: number;
  estimatedMonthlyTaxInr: number;
  estimatedMonthlyInHandInr: number;
  takeHomePercent: number;
  redFlags: Array<{ severity: 'HIGH' | 'MEDIUM' | 'LOW'; title: string; detail: string }>;
  negotiationScript: {
    subject: string;
    emailBody: string;
    callPoints: string[];
  };
}

export interface RecruiterProfileData {
  companyName: string;
  companyLocation: string | null;
  companyWebsite: string | null;
  industry: string | null;
  companySize: string | null;
  description: string | null;
  isVerified: boolean;
}

export interface RecruiterJobItem {
  id: string;
  title: string;
  company: string;
  location: string;
  workMode: string | null;
  salaryText: string | null;
  requiredSkills: string[];
  description: string;
  isActive: boolean;
  createdAt: string;
  _count: { applications: number };
}

export interface RecruiterApplicantItem {
  id: string;
  jobId: string | null;
  company: string;
  roleTitle: string;
  status: ApplicationStatus;
  appliedVia: string;
  appliedDate: string;
  coverLetterDraft: string | null;
  notes: string | null;
  matchScore: number | null;
  matchedSkills: string[];
  candidate: {
    id: string;
    name: string;
    email: string;
    headline: string | null;
    location: string | null;
    experienceYears: number;
    skills: string[];
    education: EducationEntry[] | null;
  };
  resume: {
    id: string;
    fileName: string;
    extractedSkills: string[];
    extractedText: string;
  } | null;
}

export interface RecruiterDashboardResponse {
  recruiterProfile: RecruiterProfileData;
  overview: {
    totalJobs: number;
    activeJobs: number;
    totalApplications: number;
    shortlistedCount: number;
    interviewCount: number;
    selectedCount: number;
  };
  jobs: RecruiterJobItem[];
  applications: RecruiterApplicantItem[];
}
