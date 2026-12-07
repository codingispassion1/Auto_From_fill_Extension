import type { FieldKind, ProfileFieldKey } from '../shared/types/autofill';
import { containsPhrase } from './normalizer';

export type QualificationTier = 'tenth' | 'twelfth' | 'diploma' | 'pg' | 'ug';
export type AddressScope = 'current' | 'permanent';
export type ScoreFormatHint = 'cgpa' | 'percentage';

export interface FieldRule {
  key: ProfileFieldKey;
  autocompleteValues?: string[];
  exactPhrases: string[];
  strongTokens: string[];
  compatibleKinds: FieldKind[];
  tier?: QualificationTier;
  addressScope?: AddressScope;
  scoreFormat?: ScoreFormatHint;
}

export const PROFILE_FIELD_LABELS: Record<ProfileFieldKey, string> = {
  fullName: 'Full Name',
  firstName: 'First Name',
  lastName: 'Last Name',
  dateOfBirth: 'Date of Birth',
  gender: 'Gender',
  nationality: 'Nationality',
  aadhaarName: 'Name as per Aadhaar',
  aadhaarNumber: 'Aadhaar Number',
  email: 'Primary Email',
  personalEmail: 'Personal Email',
  collegeEmail: 'College Email',
  phone: 'Mobile Number',
  whatsappNumber: 'WhatsApp Number',
  rollNumber: 'Roll / Registration No.',
  linkedinUrl: 'LinkedIn URL',
  githubUrl: 'GitHub URL',
  portfolioUrl: 'Portfolio URL',
  leetcodeUrl: 'LeetCode URL',
  hackerrankUrl: 'HackerRank URL',
  codechefUrl: 'CodeChef URL',
  currentAddress: 'Current Address',
  currentCity: 'Current City',
  currentState: 'Current State',
  currentPincode: 'Current PIN Code',
  currentCountry: 'Current Country',
  permanentAddress: 'Permanent Address',
  permanentCity: 'Permanent City',
  permanentState: 'Permanent State',
  permanentPincode: 'Permanent PIN Code',
  permanentCountry: 'Permanent Country',
  collegeName: 'College Name',
  collegeCity: 'Institute City',
  collegeState: 'Institute State',
  universityName: 'University Name',
  degree: 'Degree',
  branch: 'Branch / Specialization',
  graduationYear: 'Graduation Year',
  cgpa: 'Current CGPA',
  ugPercentage: 'UG / B.Tech Aggregate %',
  activeBacklogs: 'Active Backlogs',
  historyOfBacklogs: 'History of Backlogs',
  gapYears: 'Academic / Year Gap',
  tenthMarks: '10th Marks',
  tenthBoard: '10th Board',
  tenthYear: '10th Passing Year',
  tenthSchoolName: '10th School Name',
  twelfthMarks: '12th Marks',
  twelfthBoard: '12th Board',
  twelfthYear: '12th Passing Year',
  twelfthSchoolName: '12th School Name',
  diplomaMarks: 'Diploma Marks',
  diplomaBranch: 'Diploma Branch',
  diplomaInstitute: 'Diploma Institute',
  diplomaYear: 'Diploma Passing Year',
  pgMarks: 'PG CGPA / Score',
  pgDegree: 'PG Degree',
  pgBranch: 'PG Specialization',
  pgCollege: 'PG College',
  pgYear: 'PG Passing Year',
  skills: 'Technical Skills',
  projects: 'Projects',
  internships: 'Internship Experience',
  fatherName: "Father's Name",
  fatherOccupation: "Father's Occupation",
  motherName: "Mother's Name",
  motherOccupation: "Mother's Occupation",
  familyIncome: 'Gross Family Income',
  languages: 'Language Competencies',
  willingToRelocate: 'Relocation / Job Location Agreement',
  willingToSignBond: 'Service Agreement / Bond',
  willingNightShifts: 'Rotational / Night Shifts',
  hasLaptopAndInternet: 'Laptop / Smartphone Availability',
  hasValidPassport: 'Valid Passport Availability',
  preferredWorkLocations: 'Preferred Work Locations',
  preferredJobRoles: 'Preferred Job Role(s)',
  agreeToCompanyTerms: 'Joining & Terms Agreement',
  confirmDeclaration: 'Accuracy Declaration',
  resumeUrl: 'Resume (Without Photo) URL',
  resumeWithPhotoUrl: 'Resume (With Photo) URL',
  resumeFile: 'Resume (Without Photo) PDF',
  resumeWithPhotoFile: 'Resume (With Photo) PDF',
};

export const HARD_EXCLUDED_PHRASES: readonly string[] = [
  'password',
  'passcode',
  'otp',
  'one time password',
  'one time code',
  'verification code',
  'captcha',
  'recaptcha',
  'hcaptcha',
  'turnstile',
  'security code',
  'pan card',
  'pan number',
  'permanent account number',
  'passport',
  'driving license',
  'voter id',
  'ssn',
  'bank account',
  'account number',
  'ifsc',
  'cvv',
  'credit card',
  'debit card',
  'expected ctc',
  'current ctc',
  'expected salary',
  'current salary',
  'ctc',
  'salary',
  'compensation',
  'notice period',
  'joining bonus',
];

export const THIRD_PERSON_PHRASES: readonly string[] = [
  'father',
  'fathers',
  'mother',
  'mothers',
  'parent',
  'parents',
  'guardian',
  'spouse',
  'husband',
  'wife',
  'emergency',
  'nominee',
  'coordinator',
  'tpo',
  'recruiter',
  'mentor',
  'reference',
  'referee',
];

export const RESUME_FILE_EXCLUSIONS: readonly string[] = [
  'photo',
  'photograph',
  'picture',
  'selfie',
  'avatar',
  'signature',
  'sign',
  'marksheet',
  'mark sheet',
  'transcript',
  'certificate',
  'aadhaar',
  'aadhar',
  'adhaar',
  'pan',
  'passport',
  'id card',
];

export function hasHardExcludedConcept(
  normalizedSignal: string,
  allowPassportAvailability = false
): boolean {
  return HARD_EXCLUDED_PHRASES.some(
    (phrase) =>
      !(allowPassportAvailability && phrase === 'passport') &&
      containsPhrase(normalizedSignal, phrase)
  );
}

export function hasThirdPersonQualifier(normalizedSignal: string): boolean {
  return THIRD_PERSON_PHRASES.some((phrase) => containsPhrase(normalizedSignal, phrase));
}

export function detectQualificationTier(normalizedSignal: string): QualificationTier | null {
  if (
    containsPhrase(normalizedSignal, '10th') ||
    containsPhrase(normalizedSignal, 'tenth') ||
    containsPhrase(normalizedSignal, 'xth') ||
    containsPhrase(normalizedSignal, 'class 10') ||
    containsPhrase(normalizedSignal, 'class x') ||
    containsPhrase(normalizedSignal, 'ssc') ||
    containsPhrase(normalizedSignal, 'sslc') ||
    containsPhrase(normalizedSignal, 'matric') ||
    containsPhrase(normalizedSignal, 'matriculation')
  ) {
    return 'tenth';
  }

  if (
    containsPhrase(normalizedSignal, '12th') ||
    containsPhrase(normalizedSignal, 'twelfth') ||
    containsPhrase(normalizedSignal, 'xiith') ||
    containsPhrase(normalizedSignal, 'class 12') ||
    containsPhrase(normalizedSignal, 'class xii') ||
    containsPhrase(normalizedSignal, 'hsc') ||
    containsPhrase(normalizedSignal, 'intermediate') ||
    containsPhrase(normalizedSignal, 'puc') ||
    containsPhrase(normalizedSignal, '10+2') ||
    containsPhrase(normalizedSignal, '10 2') ||
    containsPhrase(normalizedSignal, 'plus two') ||
    containsPhrase(normalizedSignal, 'higher secondary') ||
    containsPhrase(normalizedSignal, 'senior secondary')
  ) {
    return 'twelfth';
  }

  if (
    containsPhrase(normalizedSignal, 'secondary') &&
    !containsPhrase(normalizedSignal, 'higher secondary') &&
    !containsPhrase(normalizedSignal, 'senior secondary')
  ) {
    return 'tenth';
  }

  if (
    containsPhrase(normalizedSignal, 'diploma') ||
    containsPhrase(normalizedSignal, 'polytechnic')
  ) {
    return 'diploma';
  }

  const mentionsPg =
    containsPhrase(normalizedSignal, 'post graduation') ||
    containsPhrase(normalizedSignal, 'postgraduation') ||
    containsPhrase(normalizedSignal, 'post graduate') ||
    containsPhrase(normalizedSignal, 'postgraduate') ||
    containsPhrase(normalizedSignal, 'pg') ||
    containsPhrase(normalizedSignal, 'mca') ||
    containsPhrase(normalizedSignal, 'm tech') ||
    containsPhrase(normalizedSignal, 'mtech') ||
    containsPhrase(normalizedSignal, 'masters') ||
    containsPhrase(normalizedSignal, 'mba');

  const mentionsUg =
    containsPhrase(normalizedSignal, 'undergraduate') ||
    containsPhrase(normalizedSignal, 'ug') ||
    containsPhrase(normalizedSignal, 'b tech') ||
    containsPhrase(normalizedSignal, 'btech') ||
    containsPhrase(normalizedSignal, 'b e') ||
    containsPhrase(normalizedSignal, 'bachelor');

  // Combined "MCA/B.E./B.Tech" prompts target the student's active degree bucket rather than PG-only
  if (mentionsPg && mentionsUg) {
    return 'ug';
  }

  if (mentionsPg) {
    return 'pg';
  }

  if (mentionsUg || containsPhrase(normalizedSignal, 'graduation')) {
    return 'ug';
  }

  return null;
}

export function isConditionalPgOnlyQuestion(normalizedSignal: string): boolean {
  return (
    containsPhrase(normalizedSignal, 'in case of mca') ||
    containsPhrase(normalizedSignal, 'for mca candidates') ||
    containsPhrase(normalizedSignal, 'if mca') ||
    containsPhrase(normalizedSignal, 'in case of pg') ||
    containsPhrase(normalizedSignal, 'for pg candidates') ||
    containsPhrase(normalizedSignal, 'for post graduate')
  );
}

export function detectAddressScope(normalizedSignal: string): AddressScope | null {
  if (
    containsPhrase(normalizedSignal, 'permanent') ||
    containsPhrase(normalizedSignal, 'home address') ||
    containsPhrase(normalizedSignal, 'native') ||
    containsPhrase(normalizedSignal, 'domicile')
  ) {
    return 'permanent';
  }
  if (
    containsPhrase(normalizedSignal, 'current') ||
    containsPhrase(normalizedSignal, 'present') ||
    containsPhrase(normalizedSignal, 'correspondence') ||
    containsPhrase(normalizedSignal, 'temporary') ||
    containsPhrase(normalizedSignal, 'communication') ||
    containsPhrase(normalizedSignal, 'local address') ||
    containsPhrase(normalizedSignal, 'mailing address')
  ) {
    return 'current';
  }
  return null;
}

export function detectScoreFormatHint(normalizedSignal: string): ScoreFormatHint | null {
  const mentionsCgpa =
    containsPhrase(normalizedSignal, 'cgpa') ||
    containsPhrase(normalizedSignal, 'gpa') ||
    containsPhrase(normalizedSignal, 'sgpa');
  const mentionsPercentage =
    containsPhrase(normalizedSignal, 'percentage') ||
    containsPhrase(normalizedSignal, 'percent') ||
    containsPhrase(normalizedSignal, 'pct');

  if (
    mentionsPercentage &&
    (containsPhrase(normalizedSignal, 'not in cgpa') ||
      containsPhrase(normalizedSignal, 'not cgpa') ||
      containsPhrase(normalizedSignal, 'no cgpa') ||
      containsPhrase(normalizedSignal, 'without cgpa') ||
      containsPhrase(normalizedSignal, 'percentage only'))
  ) {
    return 'percentage';
  }
  if (
    mentionsCgpa &&
    (containsPhrase(normalizedSignal, 'not in percentage') ||
      containsPhrase(normalizedSignal, 'not percentage') ||
      containsPhrase(normalizedSignal, 'cgpa only'))
  ) {
    return 'cgpa';
  }

  if (mentionsCgpa) {
    return 'cgpa';
  }
  if (mentionsPercentage) {
    return 'percentage';
  }
  return null;
}

export const FIELD_RULES: readonly FieldRule[] = [
  // Identity & Contact
  {
    key: 'firstName',
    autocompleteValues: ['given-name'],
    exactPhrases: ['first name', 'given name', 'fname', 'first_name'],
    strongTokens: ['first', 'fname', 'forename'],
    compatibleKinds: ['text'],
  },
  {
    key: 'lastName',
    autocompleteValues: ['family-name'],
    exactPhrases: ['last name', 'surname', 'family name', 'lname', 'last_name'],
    strongTokens: ['last', 'surname', 'lname'],
    compatibleKinds: ['text'],
  },
  {
    key: 'dateOfBirth',
    autocompleteValues: ['bday'],
    exactPhrases: ['date of birth', 'birth date', 'dob', 'd o b'],
    strongTokens: ['date', 'birth', 'dob'],
    compatibleKinds: ['date', 'text'],
  },
  {
    key: 'gender',
    autocompleteValues: ['sex'],
    exactPhrases: ['gender', 'sex'],
    strongTokens: ['gender', 'sex'],
    compatibleKinds: ['radio', 'select', 'text'],
  },
  {
    key: 'nationality',
    exactPhrases: ['nationality', 'citizenship', 'citizen of', 'country of citizenship'],
    strongTokens: ['nationality', 'citizenship', 'citizen'],
    compatibleKinds: ['text', 'select', 'radio'],
  },
  {
    key: 'aadhaarName',
    exactPhrases: [
      'name as per aadhaar',
      'name as per aadhar',
      'name as per adhaar',
      'full name as per aadhaar',
      'full name as per aadhar',
      'full name as per adhaar',
      'name as per aadhaar card',
      'name as per aadhar card',
      'name as per adhaar card',
      'full name as per aadhaar card',
      'full name as per aadhar card',
      'full name as per adhaar card',
      'name on aadhaar',
      'name on aadhar',
      'name on adhaar',
      'name according to aadhaar',
      'name according to aadhar',
      'name according to adhaar',
      'aadhaar name',
      'aadhar name',
      'adhaar name',
    ],
    strongTokens: ['aadhaar', 'aadhar', 'adhaar', 'name'],
    compatibleKinds: ['text'],
  },
  {
    key: 'aadhaarNumber',
    exactPhrases: [
      'aadhaar card number',
      'aadhar card number',
      'adhaar card number',
      'aadhaar card no',
      'aadhar card no',
      'adhaar card no',
      'aadhaar number',
      'aadhar number',
      'adhaar number',
      'aadhaar no',
      'aadhar no',
      'adhaar no',
      'uidai number',
      'uid number',
      'aadhaar',
      'aadhar',
      'adhaar',
    ],
    strongTokens: ['aadhaar', 'aadhar', 'adhaar', 'uidai'],
    compatibleKinds: ['text', 'number'],
  },
  {
    key: 'fullName',
    autocompleteValues: ['name'],
    exactPhrases: [
      'full name',
      'student name',
      'candidate name',
      'applicant name',
      'your name',
      'name of student',
      'name of candidate',
      'name',
    ],
    strongTokens: ['fullname', 'name', 'candidate', 'student'],
    compatibleKinds: ['text'],
  },
  {
    key: 'collegeEmail',
    exactPhrases: [
      'college email',
      'institute email',
      'university email',
      'official email',
      'student email',
      'campus email',
      'academic email',
    ],
    strongTokens: ['college', 'institute', 'university', 'official', 'email'],
    compatibleKinds: ['email', 'text'],
  },
  {
    key: 'personalEmail',
    exactPhrases: ['personal email', 'alternate email', 'secondary email', 'gmail'],
    strongTokens: ['personal', 'alternate', 'email'],
    compatibleKinds: ['email', 'text'],
  },
  {
    key: 'email',
    autocompleteValues: ['email'],
    exactPhrases: ['email address', 'email id', 'e mail', 'email'],
    strongTokens: ['email', 'mail'],
    compatibleKinds: ['email', 'text'],
  },
  {
    key: 'whatsappNumber',
    exactPhrases: [
      'whatsapp number',
      'whatsapp no',
      'whatsapp contact number',
      'whatsapp mobile number',
      'whatsapp phone',
      'whatsapp id',
      'whatsapp',
    ],
    strongTokens: ['whatsapp'],
    compatibleKinds: ['tel', 'text', 'number'],
  },
  {
    key: 'phone',
    autocompleteValues: ['tel', 'tel-national'],
    exactPhrases: [
      'mobile number',
      'phone number',
      'contact number',
      'whatsapp number',
      'mobile no',
      'phone no',
      'telephone',
      'mobile',
      'phone',
    ],
    strongTokens: ['mobile', 'phone', 'contact', 'whatsapp', 'tel'],
    compatibleKinds: ['tel', 'text', 'number'],
  },
  {
    key: 'rollNumber',
    exactPhrases: [
      'roll number',
      'roll no',
      'registration number',
      'registration no',
      'enrollment number',
      'enrollment no',
      'enrolment number',
      'usn',
      'prn',
      'student id',
      'college id',
    ],
    strongTokens: ['roll', 'enrollment', 'enrolment', 'registration', 'usn', 'prn'],
    compatibleKinds: ['text', 'number'],
  },
  {
    key: 'linkedinUrl',
    exactPhrases: ['linkedin profile', 'linkedin url', 'linkedin link', 'linkedin'],
    strongTokens: ['linkedin'],
    compatibleKinds: ['url', 'text'],
  },
  {
    key: 'githubUrl',
    exactPhrases: ['github profile', 'github url', 'github link', 'github'],
    strongTokens: ['github'],
    compatibleKinds: ['url', 'text'],
  },
  {
    key: 'portfolioUrl',
    exactPhrases: ['portfolio url', 'portfolio website', 'personal website', 'portfolio', 'website'],
    strongTokens: ['portfolio', 'website'],
    compatibleKinds: ['url', 'text'],
  },
  {
    key: 'leetcodeUrl',
    exactPhrases: [
      'leetcode profile',
      'leetcode url',
      'leetcode link',
      'leetcode handle',
      'leetcode id',
      'leetcode',
    ],
    strongTokens: ['leetcode'],
    compatibleKinds: ['url', 'text'],
  },
  {
    key: 'hackerrankUrl',
    exactPhrases: [
      'hackerrank profile',
      'hackerrank url',
      'hackerrank link',
      'hackerrank handle',
      'hackerrank id',
      'hackerrank',
    ],
    strongTokens: ['hackerrank'],
    compatibleKinds: ['url', 'text'],
  },
  {
    key: 'codechefUrl',
    exactPhrases: [
      'codechef profile',
      'codechef url',
      'codechef link',
      'codechef handle',
      'codechef id',
      'codechef',
    ],
    strongTokens: ['codechef'],
    compatibleKinds: ['url', 'text'],
  },

  // Addresses (Permanent first, Current fallback for generic address fields)
  {
    key: 'permanentPincode',
    exactPhrases: ['permanent pincode', 'permanent pin code', 'permanent postal code', 'permanent zip'],
    strongTokens: ['permanent', 'pincode', 'pin', 'postal', 'zip'],
    compatibleKinds: ['text', 'number'],
    addressScope: 'permanent',
  },
  {
    key: 'permanentCity',
    exactPhrases: ['permanent city', 'home city', 'native city', 'hometown'],
    strongTokens: ['permanent', 'home', 'native', 'city'],
    compatibleKinds: ['text', 'select'],
    addressScope: 'permanent',
  },
  {
    key: 'permanentState',
    exactPhrases: ['permanent state', 'home state', 'domicile state'],
    strongTokens: ['permanent', 'home', 'state'],
    compatibleKinds: ['text', 'select'],
    addressScope: 'permanent',
  },
  {
    key: 'permanentCountry',
    exactPhrases: ['permanent country', 'home country'],
    strongTokens: ['permanent', 'country'],
    compatibleKinds: ['text', 'select'],
    addressScope: 'permanent',
  },
  {
    key: 'permanentAddress',
    exactPhrases: ['permanent address', 'home address', 'native address'],
    strongTokens: ['permanent', 'home', 'address'],
    compatibleKinds: ['textarea', 'text'],
    addressScope: 'permanent',
  },
  {
    key: 'currentPincode',
    autocompleteValues: ['postal-code'],
    exactPhrases: [
      'current pincode',
      'current pin code',
      'present pincode',
      'correspondence pincode',
      'pin code',
      'pincode',
      'postal code',
      'zip code',
    ],
    strongTokens: ['pincode', 'pin', 'postal', 'zip'],
    compatibleKinds: ['text', 'number'],
    addressScope: 'current',
  },
  {
    key: 'currentCity',
    autocompleteValues: ['address-level2'],
    exactPhrases: ['current city', 'present city', 'correspondence city', 'city', 'location'],
    strongTokens: ['city', 'town', 'location'],
    compatibleKinds: ['text', 'select'],
    addressScope: 'current',
  },
  {
    key: 'currentState',
    autocompleteValues: ['address-level1'],
    exactPhrases: ['current state', 'present state', 'correspondence state', 'state', 'province'],
    strongTokens: ['state', 'province'],
    compatibleKinds: ['text', 'select'],
    addressScope: 'current',
  },
  {
    key: 'currentCountry',
    autocompleteValues: ['country', 'country-name'],
    exactPhrases: ['current country', 'country'],
    strongTokens: ['country'],
    compatibleKinds: ['text', 'select'],
    addressScope: 'current',
  },
  {
    key: 'currentAddress',
    autocompleteValues: ['street-address'],
    exactPhrases: [
      'current address',
      'present address',
      'correspondence address',
      'residential address',
      'communication address',
      'address',
    ],
    strongTokens: ['current', 'present', 'correspondence', 'address', 'street'],
    compatibleKinds: ['textarea', 'text'],
    addressScope: 'current',
  },

  // Academics (Tiered)
  {
    key: 'tenthYear',
    exactPhrases: [
      '10th passing year',
      '10th year of passing',
      '10th standard year of passing',
      'xth standard year of passing',
      'xth year of passing',
      'xth passing year',
      '10th year',
      'xth year',
      'ssc passing year',
      'class 10 passing year',
      'class x passing year',
    ],
    strongTokens: ['10th', 'xth', 'tenth', 'ssc', 'passing', 'year'],
    compatibleKinds: ['text', 'number', 'select'],
    tier: 'tenth',
  },
  {
    key: 'tenthBoard',
    exactPhrases: [
      '10th board',
      '10th standard board',
      'xth standard board',
      'xth board',
      'ssc board',
      'class 10 board',
      'class x board',
      'matric board',
    ],
    strongTokens: ['10th', 'xth', 'ssc', 'board'],
    compatibleKinds: ['text', 'select', 'radio'],
    tier: 'tenth',
  },
  {
    key: 'tenthSchoolName',
    exactPhrases: [
      '10th school name',
      '10th standard school name',
      'xth school name',
      'xth standard school name',
      '10th school',
      'xth school',
      'class 10 school name',
      'class 10 school',
      'ssc school name',
      'ssc school',
      'matriculation school name',
      'high school name',
    ],
    strongTokens: ['10th', 'xth', 'tenth', 'ssc', 'school', 'name'],
    compatibleKinds: ['text'],
    tier: 'tenth',
  },
  {
    key: 'tenthMarks',
    exactPhrases: [
      '10th percentage',
      '10th standard percentage',
      'xth standard percentage',
      'xth percentage',
      'xth marks',
      'xth cgpa',
      '10th marks',
      '10th score',
      '10th cgpa',
      'class 10 percentage',
      'class x percentage',
      'class 10 marks',
      'ssc percentage',
      'ssc marks',
      'matriculation percentage',
    ],
    strongTokens: ['10th', 'xth', 'tenth', 'ssc', 'matric', 'marks', 'percentage', 'cgpa', 'score'],
    compatibleKinds: ['number', 'text'],
    tier: 'tenth',
  },
  {
    key: 'twelfthYear',
    exactPhrases: [
      '12th passing year',
      '12th year of passing',
      '12th standard year of passing',
      'xiith standard year of passing',
      'xiith year of passing',
      'xiith passing year',
      '12th year',
      'xiith year',
      'hsc passing year',
      'class 12 passing year',
      'class xii passing year',
    ],
    strongTokens: ['12th', 'xiith', 'twelfth', 'hsc', 'passing', 'year'],
    compatibleKinds: ['text', 'number', 'select'],
    tier: 'twelfth',
  },
  {
    key: 'twelfthBoard',
    exactPhrases: [
      '12th board',
      '12th standard board',
      'xiith standard board',
      'xiith board',
      'hsc board',
      'class 12 board',
      'class xii board',
      'intermediate board',
    ],
    strongTokens: ['12th', 'xiith', 'hsc', 'board'],
    compatibleKinds: ['text', 'select', 'radio'],
    tier: 'twelfth',
  },
  {
    key: 'twelfthSchoolName',
    exactPhrases: [
      '12th school name',
      '12th standard school name',
      'xiith school name',
      'xiith standard school name',
      '12th school',
      'xiith school',
      '12th college name',
      '12th institute name',
      'class 12 school name',
      'class 12 school',
      'hsc school name',
      'hsc school',
      'junior college name',
      'intermediate college name',
    ],
    strongTokens: ['12th', 'xiith', 'twelfth', 'hsc', 'intermediate', 'school', 'college', 'name'],
    compatibleKinds: ['text'],
    tier: 'twelfth',
  },
  {
    key: 'twelfthMarks',
    exactPhrases: [
      '12th percentage',
      '12th standard percentage',
      'xiith standard percentage',
      'xiith percentage',
      'xiith marks',
      'xiith cgpa',
      '12th marks',
      '12th score',
      '12th cgpa',
      'class 12 percentage',
      'class xii percentage',
      'class 12 marks',
      'hsc percentage',
      'hsc marks',
      'intermediate percentage',
    ],
    strongTokens: ['12th', 'xiith', 'twelfth', 'hsc', 'intermediate', 'marks', 'percentage', 'cgpa', 'score'],
    compatibleKinds: ['number', 'text'],
    tier: 'twelfth',
  },
  {
    key: 'diplomaYear',
    exactPhrases: [
      'diploma passing year',
      'diploma year of passing',
      'diploma standard year of passing',
      'diploma engineering passing year',
      'diploma engineering year of passing',
      'diploma year',
    ],
    strongTokens: ['diploma', 'polytechnic', 'passing', 'year'],
    compatibleKinds: ['text', 'number', 'select'],
    tier: 'diploma',
  },
  {
    key: 'diplomaBranch',
    exactPhrases: ['diploma branch', 'diploma stream', 'diploma specialization'],
    strongTokens: ['diploma', 'branch', 'stream'],
    compatibleKinds: ['text', 'select'],
    tier: 'diploma',
  },
  {
    key: 'diplomaInstitute',
    exactPhrases: ['diploma college', 'diploma institute', 'polytechnic institute'],
    strongTokens: ['diploma', 'polytechnic', 'institute', 'college'],
    compatibleKinds: ['text'],
    tier: 'diploma',
  },
  {
    key: 'diplomaMarks',
    exactPhrases: [
      'diploma percentage',
      'diploma engineering percentage',
      'diploma engineering marks',
      'diploma engineering cgpa',
      'diploma standard percentage',
      'polytechnic percentage',
      'diploma marks',
      'diploma cgpa',
      'diploma score',
    ],
    strongTokens: ['diploma', 'polytechnic', 'marks', 'percentage', 'cgpa'],
    compatibleKinds: ['number', 'text'],
    tier: 'diploma',
  },
  {
    key: 'pgYear',
    exactPhrases: ['pg passing year', 'post graduation year', 'mca passing year', 'mtech passing year'],
    strongTokens: ['pg', 'post', 'masters', 'mca', 'mtech', 'year'],
    compatibleKinds: ['text', 'number', 'select'],
    tier: 'pg',
  },
  {
    key: 'pgDegree',
    exactPhrases: ['pg degree', 'post graduation degree', 'postgraduate degree', 'masters degree'],
    strongTokens: ['pg', 'post', 'masters', 'degree'],
    compatibleKinds: ['text', 'select', 'radio'],
    tier: 'pg',
  },
  {
    key: 'pgBranch',
    exactPhrases: ['pg branch', 'pg specialization', 'post graduation specialization'],
    strongTokens: ['pg', 'post', 'specialization', 'branch'],
    compatibleKinds: ['text', 'select'],
    tier: 'pg',
  },
  {
    key: 'pgCollege',
    exactPhrases: ['pg college', 'pg university', 'post graduation college'],
    strongTokens: ['pg', 'post', 'college', 'university'],
    compatibleKinds: ['text'],
    tier: 'pg',
  },
  {
    key: 'pgMarks',
    exactPhrases: ['pg cgpa', 'pg marks', 'pg percentage', 'mca cgpa', 'mtech cgpa'],
    strongTokens: ['pg', 'post', 'mca', 'mtech', 'cgpa', 'marks', 'percentage'],
    compatibleKinds: ['number', 'text'],
    tier: 'pg',
  },
  {
    key: 'collegeCity',
    exactPhrases: [
      'institute city',
      'institute location',
      'college city',
      'college location',
      'institution city',
      'institution location',
      'university city',
      'city of institute',
      'city of college',
      'location of the institute',
      'location of institute',
      'location of college',
      'institute town',
      'college town',
      'college location city',
    ],
    strongTokens: ['institute', 'college', 'institution', 'city', 'location', 'town'],
    compatibleKinds: ['select', 'text', 'radio'],
    tier: 'ug',
  },
  {
    key: 'collegeState',
    exactPhrases: [
      'institute state',
      'college state',
      'institution state',
      'university state',
      'state of institute',
      'state of college',
    ],
    strongTokens: ['institute', 'college', 'institution', 'state'],
    compatibleKinds: ['select', 'text', 'radio'],
    tier: 'ug',
  },
  {
    key: 'universityName',
    exactPhrases: ['university name', 'university', 'affiliated university'],
    strongTokens: ['university'],
    compatibleKinds: ['text'],
    tier: 'ug',
  },
  {
    key: 'collegeName',
    exactPhrases: ['college name', 'institute name', 'institution name', 'name of college', 'college'],
    strongTokens: ['college', 'institute', 'institution'],
    compatibleKinds: ['text'],
    tier: 'ug',
  },
  {
    key: 'degree',
    exactPhrases: ['current degree', 'highest degree', 'degree', 'course', 'programme', 'program'],
    strongTokens: ['degree', 'course', 'programme'],
    compatibleKinds: ['text', 'select', 'radio'],
    tier: 'ug',
  },
  {
    key: 'branch',
    exactPhrases: [
      'branch',
      'specialization',
      'specialisation',
      'stream',
      'department',
      'discipline',
    ],
    strongTokens: ['branch', 'specialization', 'stream', 'department'],
    compatibleKinds: ['text', 'select', 'radio'],
    tier: 'ug',
  },
  {
    key: 'graduationYear',
    exactPhrases: [
      'graduation year',
      'year of graduation',
      'passing year',
      'year of passing',
      'passout year',
      'batch',
      'expected graduation',
    ],
    strongTokens: ['graduation', 'passing', 'passout', 'batch', 'year'],
    compatibleKinds: ['text', 'number', 'select', 'radio'],
    tier: 'ug',
  },
  {
    key: 'cgpa',
    exactPhrases: [
      'current cgpa',
      'overall cgpa',
      'aggregate cgpa',
      'b tech cgpa',
      'btech cgpa',
      'ug cgpa',
      'graduation cgpa',
      'cgpa',
      'gpa',
    ],
    strongTokens: ['cgpa', 'gpa', 'aggregate'],
    compatibleKinds: ['number', 'text'],
    tier: 'ug',
    scoreFormat: 'cgpa',
  },
  {
    key: 'ugPercentage',
    exactPhrases: [
      'b tech percentage',
      'btech percentage',
      'be percentage',
      'b e percentage',
      'ug percentage',
      'undergraduate percentage',
      'graduation percentage',
      'degree percentage',
      'overall percentage',
      'aggregate percentage',
      'b tech aggregate percentage',
      'ug aggregate percentage',
      'current percentage',
      'semester average',
      'b tech semester average',
      'btech semester average',
      'be semester average',
      'ug semester average',
      'degree semester average',
      'average percentage',
      'semester percentage',
    ],
    strongTokens: ['btech', 'ug', 'graduation', 'aggregate', 'semester', 'average', 'percentage', 'percent'],
    compatibleKinds: ['number', 'text'],
    tier: 'ug',
    scoreFormat: 'percentage',
  },
  {
    key: 'historyOfBacklogs',
    exactPhrases: [
      'history of backlogs',
      'backlog history',
      'any backlog history',
      'past backlogs',
      'previous backlogs',
      'cleared backlogs',
      'dead backlogs',
      'total backlogs',
      'history of arrears',
      'arrear history',
    ],
    strongTokens: ['history', 'past', 'previous', 'cleared', 'dead', 'backlog', 'backlogs', 'arrears'],
    compatibleKinds: ['number', 'text', 'select', 'radio', 'checkbox'],
    tier: 'ug',
  },
  {
    key: 'gapYears',
    exactPhrases: [
      'academic gap',
      'year gap',
      'education gap',
      'educational gap',
      'gap in education',
      'gap in academics',
      'study gap',
      'gap years',
      'years of gap',
      'any gap',
      'drop year',
    ],
    strongTokens: ['gap', 'academic', 'education', 'year', 'years'],
    compatibleKinds: ['number', 'text', 'select', 'radio', 'checkbox'],
    tier: 'ug',
  },
  {
    key: 'activeBacklogs',
    exactPhrases: [
      'active backlogs',
      'current backlogs',
      'live backlogs',
      'standing backlogs',
      'number of backlogs',
      'no of backlogs',
      'backlog status',
      'back log status',
      'back log',
      'backlogs',
      'arrears',
    ],
    strongTokens: ['backlog', 'backlogs', 'arrear', 'arrears'],
    compatibleKinds: ['number', 'text', 'select', 'radio', 'checkbox'],
    tier: 'ug',
  },

  // Skills, Projects, Internships, Resume URL
  {
    key: 'skills',
    exactPhrases: [
      'technical skills',
      'key skills',
      'programming languages',
      'core skills',
      'tech stack',
      'skill sets',
      'skill set',
      'technical skill set',
      'technical skill',
      'skills',
      'skill',
    ],
    strongTokens: ['skills', 'skill', 'technologies', 'stack'],
    compatibleKinds: ['textarea', 'text', 'checkbox'],
  },
  {
    key: 'projects',
    exactPhrases: [
      'project details',
      'academic projects',
      'key projects',
      'projects summary',
      'projects',
    ],
    strongTokens: ['projects', 'project'],
    compatibleKinds: ['textarea', 'text'],
  },
  {
    key: 'internships',
    exactPhrases: [
      'internship experience',
      'work experience',
      'internships',
      'prior experience',
    ],
    strongTokens: ['internship', 'internships', 'experience'],
    compatibleKinds: ['textarea', 'text'],
  },
  {
    key: 'fatherOccupation',
    exactPhrases: [
      'father s occupation',
      'fathers occupation',
      'father occupation',
      'father s occupation service details',
      'father occupation service details',
      'father service details',
      'father profession',
      'father s profession',
    ],
    strongTokens: ['father', 'occupation', 'service', 'profession'],
    compatibleKinds: ['text', 'textarea', 'select'],
  },
  {
    key: 'fatherName',
    exactPhrases: [
      'father s name',
      'fathers name',
      'father name',
      'name of father',
      'father full name',
    ],
    strongTokens: ['father', 'name'],
    compatibleKinds: ['text'],
  },
  {
    key: 'motherOccupation',
    exactPhrases: [
      'mother s occupation',
      'mothers occupation',
      'mother occupation',
      'mother s occupation service details',
      'mother occupation service details',
      'mother service details',
      'mother profession',
      'mother s profession',
    ],
    strongTokens: ['mother', 'occupation', 'service', 'profession'],
    compatibleKinds: ['text', 'textarea', 'select'],
  },
  {
    key: 'motherName',
    exactPhrases: [
      'mother s name',
      'mothers name',
      'mother name',
      'name of mother',
      'mother full name',
    ],
    strongTokens: ['mother', 'name'],
    compatibleKinds: ['text'],
  },
  {
    key: 'familyIncome',
    exactPhrases: [
      'gross family income per month',
      'gross family income',
      'family income per month',
      'monthly family income',
      'annual family income',
      'family income',
      'parents income',
      'parent s income',
      'household income',
    ],
    strongTokens: ['family', 'household', 'parents', 'income'],
    compatibleKinds: ['radio', 'select', 'text', 'number'],
  },
  {
    key: 'languages',
    exactPhrases: [
      'language competencies',
      'language proficiency',
      'languages known',
      'known languages',
      'languages',
    ],
    strongTokens: ['language', 'languages', 'competencies', 'proficiency'],
    compatibleKinds: ['checkbox', 'text', 'textarea'],
  },
  {
    key: 'confirmDeclaration',
    exactPhrases: [
      'i hereby declare',
      'hereby declare',
      'information provided by me',
      'information furnished by me',
      'declare that the information',
      'self declaration',
      'declaration',
      'true and correct',
    ],
    strongTokens: ['hereby', 'declare', 'declaration', 'correct'],
    compatibleKinds: ['radio', 'checkbox', 'select'],
  },
  {
    key: 'willingToSignBond',
    exactPhrases: [
      'service agreement',
      'service bond',
      'employment bond',
      'bond agreement',
      'sign bond',
      'sign a bond',
      'willing to sign bond',
      'willing to sign a bond',
      'bond',
    ],
    strongTokens: ['bond', 'agreement', 'service', 'sign'],
    compatibleKinds: ['radio', 'checkbox', 'select'],
  },
  {
    key: 'willingNightShifts',
    exactPhrases: [
      'night shift',
      'night shifts',
      'rotational shift',
      'rotational shifts',
      '24 7 shifts',
      '24x7 shifts',
      'shift work',
      'flexible with shifts',
      'shifts',
    ],
    strongTokens: ['night', 'rotational', 'shift', 'shifts'],
    compatibleKinds: ['radio', 'checkbox', 'select'],
  },
  {
    key: 'hasLaptopAndInternet',
    exactPhrases: [
      'laptop availability',
      'do you have a laptop',
      'do you own a laptop',
      'have laptop',
      'own laptop',
      'laptop and internet',
      'laptop with internet',
      'laptop broadband',
      'personal laptop',
      'working laptop',
      'desktop or laptop',
      'mandatory equipment',
      'android smartphone',
    ],
    strongTokens: ['laptop', 'desktop', 'computer', 'smartphone', 'broadband', 'internet', 'equipment'],
    compatibleKinds: ['radio', 'checkbox', 'select'],
  },
  {
    key: 'hasValidPassport',
    exactPhrases: [
      'valid passport',
      'passport available',
      'passport availability',
      'do you have a passport',
      'do you hold a valid passport',
      'have a valid passport',
      'holding a valid passport',
      'passport',
    ],
    strongTokens: ['passport', 'valid', 'available'],
    compatibleKinds: ['radio', 'select', 'checkbox'],
  },
  {
    key: 'preferredWorkLocations',
    exactPhrases: [
      'preferred work location',
      'preferred work locations',
      'preferred job location',
      'preferred job locations',
      'preferred location',
      'preferred locations',
      'work location preference',
      'job location preference',
      'preferred city',
      'work location',
      'job location',
    ],
    strongTokens: ['preferred', 'work', 'job', 'location', 'locations'],
    compatibleKinds: ['text', 'textarea', 'select', 'checkbox', 'radio'],
  },
  {
    key: 'preferredJobRoles',
    exactPhrases: [
      'preferred job role',
      'preferred job roles',
      'preferred role',
      'preferred roles',
      'job role preference',
      'desired role',
      'target role',
      'applying for role',
      'role applied for',
      'position applied for',
      'preferred position',
      'preferred profile',
    ],
    strongTokens: ['preferred', 'desired', 'role', 'roles', 'position', 'profile'],
    compatibleKinds: ['text', 'textarea', 'select', 'checkbox', 'radio'],
  },
  {
    key: 'willingToRelocate',
    exactPhrases: [
      'job location',
      'work location',
      'pan india',
      'work anywhere in india',
      'willing to relocate',
      'ready to relocate',
      'open to relocation',
      'relocate',
    ],
    strongTokens: ['location', 'pan', 'india', 'relocate', 'relocation'],
    compatibleKinds: ['radio', 'checkbox', 'select', 'text'],
  },
  {
    key: 'agreeToCompanyTerms',
    exactPhrases: [
      'do you agree',
      'do you accept',
      'are you willing',
      'mandatory equipment',
      'immediate joining',
      'joining',
      'terms and conditions',
      'service agreement',
    ],
    strongTokens: ['agree', 'joining', 'equipment', 'terms'],
    compatibleKinds: ['radio', 'checkbox', 'select'],
  },
  {
    key: 'resumeWithPhotoUrl',
    exactPhrases: [
      'resume with photo link',
      'resume with photo url',
      'resume with photograph link',
      'resume with photograph url',
      'updated resume with photo link',
      'updated resume with photo url',
    ],
    strongTokens: ['resume', 'photo', 'link', 'url'],
    compatibleKinds: ['url', 'text'],
  },
  {
    key: 'resumeUrl',
    exactPhrases: [
      'resume link',
      'resume url',
      'cv link',
      'cv url',
      'drive link',
      'google drive link',
    ],
    strongTokens: ['resume', 'cv', 'drive', 'link', 'url'],
    compatibleKinds: ['url', 'text'],
  },
];
