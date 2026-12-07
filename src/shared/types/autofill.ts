import type { ResumeVariant } from './profile';

export type FieldKind =
  | 'text'
  | 'email'
  | 'tel'
  | 'number'
  | 'url'
  | 'date'
  | 'textarea'
  | 'select'
  | 'radio'
  | 'checkbox'
  | 'file';

export type ConfidenceTier = 'high' | 'medium' | 'low';

export type ProfileFieldKey =
  | 'fullName'
  | 'firstName'
  | 'lastName'
  | 'dateOfBirth'
  | 'gender'
  | 'nationality'
  | 'aadhaarName'
  | 'aadhaarNumber'
  | 'email'
  | 'personalEmail'
  | 'collegeEmail'
  | 'phone'
  | 'whatsappNumber'
  | 'rollNumber'
  | 'linkedinUrl'
  | 'githubUrl'
  | 'portfolioUrl'
  | 'leetcodeUrl'
  | 'hackerrankUrl'
  | 'codechefUrl'
  | 'currentAddress'
  | 'currentCity'
  | 'currentState'
  | 'currentPincode'
  | 'currentCountry'
  | 'permanentAddress'
  | 'permanentCity'
  | 'permanentState'
  | 'permanentPincode'
  | 'permanentCountry'
  | 'collegeName'
  | 'collegeCity'
  | 'collegeState'
  | 'universityName'
  | 'degree'
  | 'branch'
  | 'graduationYear'
  | 'cgpa'
  | 'ugPercentage'
  | 'activeBacklogs'
  | 'historyOfBacklogs'
  | 'gapYears'
  | 'tenthSchoolName'
  | 'tenthMarks'
  | 'tenthBoard'
  | 'tenthYear'
  | 'twelfthSchoolName'
  | 'twelfthMarks'
  | 'twelfthBoard'
  | 'twelfthYear'
  | 'diplomaMarks'
  | 'diplomaBranch'
  | 'diplomaInstitute'
  | 'diplomaYear'
  | 'pgMarks'
  | 'pgDegree'
  | 'pgBranch'
  | 'pgCollege'
  | 'pgYear'
  | 'skills'
  | 'projects'
  | 'internships'
  | 'fatherName'
  | 'fatherOccupation'
  | 'motherName'
  | 'motherOccupation'
  | 'familyIncome'
  | 'languages'
  | 'willingToRelocate'
  | 'willingToSignBond'
  | 'willingNightShifts'
  | 'hasLaptopAndInternet'
  | 'hasValidPassport'
  | 'agreeToCompanyTerms'
  | 'confirmDeclaration'
  | 'preferredWorkLocations'
  | 'preferredJobRoles'
  | 'resumeUrl'
  | 'resumeWithPhotoUrl'
  | 'resumeFile'
  | 'resumeWithPhotoFile';

export interface FieldOptionDescriptor {
  value: string;
  label: string;
}

export interface DetectedField {
  fieldId: string;
  kind: FieldKind;
  label: string;
  placeholder: string;
  name: string;
  id: string;
  autocomplete: string;
  ariaLabel: string;
  fieldsetLegend: string;
  nearbyText: string;
  maxLength: number | null;
  hasExistingValue: boolean;
  isRequired: boolean;
  options: FieldOptionDescriptor[];
}

export interface ScanResponse {
  ok: true;
  domain: string;
  fields: DetectedField[];
  skippedSensitiveCount: number;
  inaccessibleFrameCount?: number;
}

export interface FieldMatchCandidate {
  field: DetectedField;
  profileKey: ProfileFieldKey | null;
  profileLabel: string;
  confidence: number;
  tier: ConfidenceTier;
  proposedValue: string;
  selectedOptionValues: string[];
  reason: string;
  excludedBySafety: boolean;
}

export interface MatchPlan {
  high: FieldMatchCandidate[];
  medium: FieldMatchCandidate[];
  low: FieldMatchCandidate[];
  fileFields: FieldMatchCandidate[];
}

export interface ResumeFilePayload {
  fileName: string;
  mimeType: string;
  bytes: number[];
}

export interface FillOperation {
  fieldId: string;
  kind: FieldKind;
  value: string;
  selectedOptionValues?: string[];
  overwriteExisting: boolean;
  resumeVariant?: ResumeVariant;
  resumeFile?: ResumeFilePayload;
}

export type FieldFillStatus =
  | 'filled'
  | 'preserved'
  | 'manual_required'
  | 'no_matching_option'
  | 'failed';

export interface FieldFillOutcome {
  fieldId: string;
  status: FieldFillStatus;
  reason?: string;
}

export interface FillResponse {
  ok: true;
  outcomes: FieldFillOutcome[];
  canUndo: boolean;
}

export interface UndoResponse {
  ok: true;
  restoredCount: number;
  preservedUserEditCount: number;
  canUndo: boolean;
}

export interface ErrorResponse {
  ok: false;
  error: string;
}

export type ContentScriptRequest =
  | { type: 'CAMPUSFILL_PING' }
  | { type: 'CAMPUSFILL_SCAN_FORM' }
  | { type: 'CAMPUSFILL_FILL_FIELDS'; operations: FillOperation[] }
  | { type: 'CAMPUSFILL_UNDO_FILL' };

export type PingResponse = {
  ok: true;
  hasActiveSnapshot: boolean;
};

export interface PagePlanSummaryItem {
  fieldId: string;
  label: string;
  profileLabel: string;
}

export interface PagePlanResponse {
  ok: true;
  isRegistrationForm: boolean;
  shouldShowPopup: boolean;
  autoRunAi: boolean;
  aiEnabled: boolean;
  profileReady: boolean;
  highOperations: FillOperation[];
  highSummary: PagePlanSummaryItem[];
  reviewCount: number;
  unmatchedCount: number;
  eligibleAiFields: DetectedField[];
  skippedSensitiveCount: number;
}
