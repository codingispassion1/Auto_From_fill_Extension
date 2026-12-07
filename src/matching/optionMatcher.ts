import type { FieldOptionDescriptor, ProfileFieldKey } from '../shared/types/autofill';
import type { StudentProfile } from '../shared/types/profile';
import { normalizeText } from './normalizer';

const DEGREE_SYNONYM_GROUPS: readonly (readonly string[])[] = [
  ['b tech', 'btech', 'bachelor of technology'],
  ['be', 'b e', 'bachelor of engineering'],
  ['m tech', 'mtech', 'master of technology'],
  ['mca', 'master of computer applications'],
  ['bca', 'bachelor of computer applications'],
  ['b sc', 'bsc', 'bachelor of science'],
  ['m sc', 'msc', 'master of science'],
  ['mba', 'master of business administration'],
];

const BRANCH_SYNONYM_GROUPS: readonly (readonly string[])[] = [
  [
    'cse',
    'cs',
    'computer science',
    'computer science and engineering',
    'computer science engineering',
    'computer engineering',
  ],
  ['it', 'information technology'],
  ['csit', 'computer science and information technology'],
  ['csbs', 'computer science and business systems'],
  ['cst', 'computer science and technology'],
  ['aids', 'ai ds', 'cse ai ds', 'artificial intelligence and data science', 'ai and ds'],
  ['aiml', 'ai ml', 'cse aiml', 'artificial intelligence and machine learning', 'ai and ml'],
  [
    'ece',
    'electronics and communication',
    'electronics and communication engineering',
    'electronics communication',
  ],
  ['etce', 'electronics and telecommunication', 'electronics and telecommunication engineering'],
  [
    'eee',
    'electrical and electronics',
    'electrical and electronics engineering',
  ],
  ['ee', 'electrical engineering'],
  ['me', 'mech', 'mechanical', 'mechanical engineering'],
  ['ce', 'civil', 'civil engineering'],
];

const GENDER_SYNONYM_GROUPS: readonly (readonly string[])[] = [
  ['male', 'm', 'man', 'boy'],
  ['female', 'f', 'woman', 'girl'],
  ['non binary', 'nonbinary', 'nb'],
  ['other', 'others', 'transgender'],
  ['prefer not to say', 'decline to state', 'rather not say'],
];

const BOARD_SYNONYM_GROUPS: readonly (readonly string[])[] = [
  ['cbse', 'central board of secondary education'],
  ['icse', 'indian certificate of secondary education'],
  ['isc', 'indian school certificate'],
  ['state board', 'state', 'wbchse', 'wbbse', 'bseb', 'jac', 'up board', 'maharashtra state board'],
];

const NATIONALITY_SYNONYM_GROUPS: readonly (readonly string[])[] = [
  ['indian', 'india', 'ind'],
];

const INDIAN_STATE_GROUPS: readonly (readonly string[])[] = [
  ['andhra pradesh', 'ap'],
  ['assam', 'as'],
  ['bihar', 'br'],
  ['chhattisgarh', 'cg'],
  ['delhi', 'new delhi', 'ncr', 'dl'],
  ['goa', 'ga'],
  ['gujarat', 'gj'],
  ['haryana', 'hr'],
  ['himachal pradesh', 'hp'],
  ['jharkhand', 'jh'],
  ['karnataka', 'ka'],
  ['kerala', 'kl'],
  ['madhya pradesh', 'mp'],
  ['maharashtra', 'mh'],
  ['odisha', 'orissa', 'od'],
  ['punjab', 'pb'],
  ['rajasthan', 'rj'],
  ['tamil nadu', 'tn'],
  ['telangana', 'ts', 'tg'],
  ['uttar pradesh', 'up'],
  ['uttarakhand', 'uk', 'ua'],
  ['west bengal', 'wb'],
];

const SKILL_SYNONYMS: Record<string, readonly string[]> = {
  javascript: ['js', 'javascript', 'ecmascript'],
  typescript: ['ts', 'typescript'],
  python: ['py', 'python'],
  'node js': ['node', 'nodejs', 'node js'],
  react: ['react', 'reactjs', 'react js'],
  'c++': ['c++', 'cpp'],
  'c#': ['c#', 'csharp', 'c sharp'],
  postgresql: ['postgres', 'postgresql'],
  mongodb: ['mongo', 'mongodb'],
  sql: ['sql', 'mysql', 'postgresql'],
};

const LANGUAGE_ALIASES: Record<string, readonly string[]> = {
  odia: ['odia', 'oriya'],
  oriya: ['odia', 'oriya'],
  bengali: ['bengali', 'bangla'],
  telugu: ['telugu', 'telegu'],
  english: ['english', 'eng'],
  hindi: ['hindi'],
  gujarati: ['gujarati', 'gujrati'],
  marathi: ['marathi'],
  tamil: ['tamil'],
  kannada: ['kannada'],
};

function languagesMatch(storedLang: string, formRowLang: string): boolean {
  const a = normalizeText(storedLang);
  const b = normalizeText(formRowLang);
  if (!a || !b) return false;
  if (a === b) return true;
  const groupA = LANGUAGE_ALIASES[a];
  if (groupA?.includes(b)) return true;
  const groupB = LANGUAGE_ALIASES[b];
  if (groupB?.includes(a)) return true;
  return false;
}

function matchIncomeRangeOption(
  candidates: readonly FieldOptionDescriptor[],
  rawMonthlyIncome: string
): FieldOptionDescriptor | null {
  const cleanIncome = Number(rawMonthlyIncome.replace(/[,\s]/g, ''));
  if (!Number.isFinite(cleanIncome) || Number.isNaN(cleanIncome) || cleanIncome < 0) {
    return null;
  }

  for (const option of candidates) {
    const label = option.label || option.value;
    const stripped = label.replace(/,/g, '');
    const lower = stripped.toLowerCase();
    const nums = Array.from(stripped.matchAll(/\d+(?:\.\d+)?/g)).map((m) => Number(m[0]));
    if (nums.length === 0) continue;

    // Adapt monthly income if an option specifies annual / per-annum / LPA units
    let valueToCompare = cleanIncome;
    if (/\b(per annum|annually|yearly|p\.?a\.?)\b/i.test(lower)) {
      valueToCompare = cleanIncome * 12;
    } else if (/\b(lpa|lakhs?\s*p\.?a\.?|lac)\b/i.test(lower)) {
      valueToCompare = (cleanIncome * 12) / 100_000;
    }

    if (nums.length === 1) {
      const bound = nums[0]!;
      if (/\b(below|less than|under|upto|up to|max)\b/i.test(lower)) {
        if (valueToCompare <= bound) return option;
      } else if (/\b(above|more than|greater than|over|min|\+)\b/i.test(lower) || /\+/.test(label)) {
        if (valueToCompare >= bound) return option;
      }
      continue;
    }

    if (nums.length >= 2) {
      const min = Math.min(nums[0]!, nums[1]!);
      const max = Math.max(nums[0]!, nums[1]!);
      if (valueToCompare >= min && valueToCompare <= max) {
        return option;
      }
    }
  }

  return null;
}

const PLACEHOLDER_PREFIXES = ['select', 'choose', 'pick', 'please select', '--'];

function isPlaceholderOption(option: FieldOptionDescriptor): boolean {
  const normLabel = normalizeText(option.label);
  const normVal = option.value.trim();
  if (!normVal && (!normLabel || PLACEHOLDER_PREFIXES.some((p) => normLabel.startsWith(p)))) {
    return true;
  }
  return PLACEHOLDER_PREFIXES.some((p) => normLabel === p);
}

function findSynonymGroup(
  normalizedValue: string,
  groups: readonly (readonly string[])[]
): readonly string[] | null {
  for (const group of groups) {
    if (group.some((alias) => alias === normalizedValue)) {
      return group;
    }
  }
  return null;
}

function matchesGroupAliases(
  candidateNorm: string,
  targetGroup: readonly string[],
  mode: 'exact' | 'boundary'
): boolean {
  if (!candidateNorm) return false;
  return targetGroup.some((alias) => {
    if (candidateNorm === alias) return true;
    if (mode === 'exact') return false;
    return (
      candidateNorm.startsWith(`${alias} `) ||
      candidateNorm.endsWith(` ${alias}`) ||
      candidateNorm.includes(` ${alias} `)
    );
  });
}

function matchBySynonymGroups(
  candidates: readonly FieldOptionDescriptor[],
  normTarget: string,
  groups: readonly (readonly string[])[]
): FieldOptionDescriptor | null {
  const targetGroup = findSynonymGroup(normTarget, groups);
  if (!targetGroup) return null;

  for (const mode of ['exact', 'boundary'] as const) {
    for (const option of candidates) {
      const optLabel = normalizeText(option.label);
      const optValue = normalizeText(option.value);
      if (
        matchesGroupAliases(optLabel, targetGroup, mode) ||
        matchesGroupAliases(optValue, targetGroup, mode)
      ) {
        return option;
      }
    }
  }
  return null;
}

export function matchSelectOrRadioOption(
  options: readonly FieldOptionDescriptor[],
  targetValue: string,
  profileKey: ProfileFieldKey
): FieldOptionDescriptor | null {
  const rawTarget = targetValue.trim();
  if (!rawTarget) return null;

  const normTarget = normalizeText(rawTarget);
  const candidates = options.filter((opt) => !isPlaceholderOption(opt));

  // 1. Exact value or exact normalized label match
  for (const option of candidates) {
    if (
      option.value.trim().toLowerCase() === rawTarget.toLowerCase() ||
      normalizeText(option.label) === normTarget ||
      normalizeText(option.value) === normTarget
    ) {
      return option;
    }
  }

  // 2. Domain-specific synonym groups (exact alias before compound boundary alias)
  if (profileKey === 'gender') {
    const matched = matchBySynonymGroups(candidates, normTarget, GENDER_SYNONYM_GROUPS);
    if (matched) return matched;
  }

  if (profileKey === 'nationality') {
    const matched = matchBySynonymGroups(candidates, normTarget, NATIONALITY_SYNONYM_GROUPS);
    if (matched) return matched;
  }

  if (profileKey === 'tenthBoard' || profileKey === 'twelfthBoard') {
    const matched = matchBySynonymGroups(candidates, normTarget, BOARD_SYNONYM_GROUPS);
    if (matched) return matched;
  }

  if (
    profileKey === 'collegeState' ||
    profileKey === 'currentState' ||
    profileKey === 'permanentState'
  ) {
    const matched = matchBySynonymGroups(candidates, normTarget, INDIAN_STATE_GROUPS);
    if (matched) return matched;
  }

  if (profileKey === 'degree' || profileKey === 'pgDegree') {
    const matched = matchBySynonymGroups(candidates, normTarget, DEGREE_SYNONYM_GROUPS);
    if (matched) return matched;

    // Combined UG degree options such as "B.E./B.Tech" match both B.Tech and B.E.
    const isUgEngDegree =
      findSynonymGroup(normTarget, DEGREE_SYNONYM_GROUPS.slice(0, 2)) !== null;
    if (isUgEngDegree) {
      const combinedMatch = candidates.find((option) => {
        const optLabel = normalizeText(option.label);
        return (
          (optLabel.includes('b tech') || optLabel.includes('btech')) &&
          (optLabel.includes('b e') || optLabel.includes('be'))
        );
      });
      if (combinedMatch) return combinedMatch;
    }
  }

  if (profileKey === 'branch' || profileKey === 'diplomaBranch' || profileKey === 'pgBranch') {
    const matched = matchBySynonymGroups(candidates, normTarget, BRANCH_SYNONYM_GROUPS);
    if (matched) return matched;
  }

  if (profileKey === 'familyIncome') {
    const matched = matchIncomeRangeOption(candidates, rawTarget);
    if (matched) return matched;
  }

  if (profileKey === 'preferredWorkLocations' || profileKey === 'preferredJobRoles') {
    const items = rawTarget
      .split(/[,;/|]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    for (const item of items) {
      const normItem = normalizeText(item);
      for (const option of candidates) {
        const optLabel = normalizeText(option.label);
        const optVal = normalizeText(option.value);
        if (optLabel === normItem || optVal === normItem) {
          return option;
        }
        if (
          profileKey === 'preferredWorkLocations' &&
          (normItem === 'anywhere in india' || normItem === 'pan india' || normItem === 'anywhere') &&
          (optLabel.includes('pan india') ||
            optLabel.includes('anywhere') ||
            optLabel.includes('any location') ||
            optLabel.includes('open to all'))
        ) {
          return option;
        }
      }
      if (normItem.length >= 4) {
        for (const option of candidates) {
          const optLabel = normalizeText(option.label);
          if (optLabel.includes(normItem) || (optLabel.length >= 4 && normItem.includes(optLabel))) {
            return option;
          }
        }
      }
    }
  }

  // Fallback / zero matching for activeBacklogs/historyOfBacklogs/gapYears === '0' or unpursued '0'
  if (normTarget === '0') {
    const zeroAliases = new Set([
      '0',
      'none',
      'nil',
      'no',
      'no backlog',
      'no backlogs',
      'no gap',
      'no gaps',
      'no education gap',
      'no academic gap',
      '0 year',
      '0 years',
      'not applicable',
      'na',
      '0 no backlogs',
      '0 no backlog',
      '0 none',
    ]);
    for (const option of candidates) {
      const optLabel = normalizeText(option.label);
      if (
        zeroAliases.has(optLabel) ||
        ((profileKey === 'activeBacklogs' || profileKey === 'historyOfBacklogs') &&
          (optLabel.includes('no backlog') || optLabel.includes('no arrear') || /^0\b/.test(optLabel))) ||
        (profileKey === 'gapYears' &&
          (optLabel.includes('no gap') || optLabel.includes('no education gap') || /^0\b/.test(optLabel)))
      ) {
        return option;
      }
    }
  }

  // Positive count mapping for backlogs or gap years (numeric option first, then "Yes")
  if (
    (profileKey === 'activeBacklogs' ||
      profileKey === 'historyOfBacklogs' ||
      profileKey === 'gapYears') &&
    /^\d+$/.test(normTarget) &&
    Number(normTarget) > 0
  ) {
    const countRe = new RegExp(`^${normTarget}\\b`);
    const numericOption = candidates.find((option) => countRe.test(normalizeText(option.label)));
    if (numericOption) {
      return numericOption;
    }
    const yesOption = candidates.find((option) => {
      const optLabel = normalizeText(option.label);
      return optLabel === 'yes' || optLabel.startsWith('yes ');
    });
    if (yesOption) {
      return yesOption;
    }
  }

  // 3. Safe boundary containment when target is >= 4 chars (e.g., "Bachelor of Technology" -> "B.Tech / Bachelor of Technology")
  if (normTarget.length >= 4) {
    for (const option of candidates) {
      const optLabel = normalizeText(option.label);
      if (
        optLabel.includes(normTarget) ||
        (optLabel.length >= 4 && normTarget.includes(optLabel))
      ) {
        return option;
      }
    }
  }

  return null;
}

function skillMatchesOption(skill: string, optionLabel: string): boolean {
  const rawSkill = skill.trim().toLowerCase();
  const rawOpt = optionLabel.trim().toLowerCase();
  if (!rawSkill || !rawOpt) return false;
  if (rawSkill === rawOpt) return true;

  const normSkill = normalizeText(skill);
  const normOpt = normalizeText(optionLabel);
  if (!normSkill || !normOpt) return false;
  if (normSkill === normOpt) return true;

  const compactSkill = normSkill.replace(/\s+/g, '');
  const compactOpt = normOpt.replace(/\s+/g, '');
  if (compactSkill === compactOpt) return true;

  for (const aliases of Object.values(SKILL_SYNONYMS)) {
    const compactAliases = aliases.map((a) => a.replace(/\s+/g, ''));
    const skillInGroup = aliases.includes(normSkill) || compactAliases.includes(compactSkill);
    const optInGroup = aliases.includes(normOpt) || compactAliases.includes(compactOpt);
    if (skillInGroup && optInGroup) {
      return true;
    }
  }
  return false;
}

export function matchCheckboxGroupOptions(
  options: readonly FieldOptionDescriptor[],
  profileKey: ProfileFieldKey,
  profile: StudentProfile
): FieldOptionDescriptor[] {
  if (profileKey === 'skills') {
    return options.filter((opt) =>
      profile.skills.some((skill) => skillMatchesOption(skill, opt.label || opt.value))
    );
  }

  if (profileKey === 'languages') {
    const matrixMatched: FieldOptionDescriptor[] = [];
    for (const opt of options) {
      const label = opt.label || opt.value;
      const parts = label.split(/\s*::\s*/);
      if (parts.length !== 2) continue;

      const rowLang = parts[0]!.trim();
      const colNorm = normalizeText(parts[1]!);
      const isDontKnowCol =
        colNorm === 'dont know' ||
        colNorm === 'don t know' ||
        colNorm === 'do not know' ||
        colNorm === 'none' ||
        colNorm === 'not known';

      const stored = profile.languages.find((entry) => languagesMatch(entry.name, rowLang));
      if (stored) {
        const hasAny = stored.read || stored.write || stored.speak;
        if (
          (colNorm === 'read' && stored.read) ||
          (colNorm === 'write' && stored.write) ||
          (colNorm === 'speak' && stored.speak) ||
          (!hasAny && isDontKnowCol)
        ) {
          matrixMatched.push(opt);
        }
      } else if (profile.preferences.markUnknownLanguagesDontKnow && isDontKnowCol) {
        matrixMatched.push(opt);
      }
    }

    if (matrixMatched.length > 0) {
      return matrixMatched;
    }

    return options.filter((opt) =>
      profile.languages.some((entry) => languagesMatch(entry.name, opt.label || opt.value))
    );
  }

  if (
    profileKey === 'willingToRelocate' ||
    profileKey === 'agreeToCompanyTerms' ||
    profileKey === 'confirmDeclaration' ||
    profileKey === 'willingToSignBond' ||
    profileKey === 'willingNightShifts' ||
    profileKey === 'hasLaptopAndInternet' ||
    profileKey === 'hasValidPassport'
  ) {
    const choiceMap: Partial<Record<ProfileFieldKey, string>> = {
      willingToRelocate: profile.agreements.willingToRelocate,
      agreeToCompanyTerms: profile.agreements.agreeToCompanyTerms,
      confirmDeclaration: profile.agreements.confirmDeclaration,
      willingToSignBond: profile.agreements.willingToSignBond,
      willingNightShifts: profile.agreements.willingNightShifts,
      hasLaptopAndInternet: profile.agreements.hasLaptopAndInternet,
      hasValidPassport: profile.agreements.hasValidPassport,
    };
    const choice = choiceMap[profileKey] ?? '';
    if (choice === 'Yes') {
      return options.filter((opt) => {
        const norm = normalizeText(opt.label || opt.value);
        return (
          norm === 'yes' ||
          norm === 'agree' ||
          norm === 'i agree' ||
          norm === 'i declare' ||
          norm === 'accept' ||
          norm === 'on'
        );
      });
    }
    if (choice === 'No') {
      return options.filter((opt) => normalizeText(opt.label || opt.value) === 'no');
    }
    return [];
  }

  if (profileKey === 'preferredWorkLocations' || profileKey === 'preferredJobRoles') {
    const raw =
      profileKey === 'preferredWorkLocations'
        ? profile.agreements.preferredWorkLocations
        : profile.agreements.preferredJobRoles;
    const items = raw
      .split(/[,;/|]+/)
      .map((s) => normalizeText(s))
      .filter(Boolean);
    if (items.length === 0) return [];
    return options.filter((opt) => {
      const text = normalizeText(opt.label || opt.value);
      return items.some((item) => {
        if (text === item || (item.length >= 4 && (text.includes(item) || item.includes(text)))) {
          return true;
        }
        return (
          profileKey === 'preferredWorkLocations' &&
          (item === 'anywhere in india' || item === 'pan india' || item === 'anywhere') &&
          (text.includes('pan india') || text.includes('anywhere') || text.includes('any location'))
        );
      });
    });
  }

  if (
    profileKey === 'activeBacklogs' ||
    profileKey === 'historyOfBacklogs' ||
    profileKey === 'gapYears'
  ) {
    const rawVal =
      profileKey === 'activeBacklogs'
        ? profile.academic.activeBacklogs.trim()
        : profileKey === 'historyOfBacklogs'
          ? profile.academic.historyOfBacklogs.trim()
          : profile.academic.gapYears.trim();
    if (rawVal === '0') {
      return options.filter((opt) => {
        const text = normalizeText(opt.label || opt.value);
        return (
          text.includes('no backlog') ||
          text.includes('no arrear') ||
          text.includes('no gap') ||
          text === 'no' ||
          text === '0' ||
          text === 'none'
        );
      });
    }
    if (/^\d+$/.test(rawVal) && Number(rawVal) > 0) {
      return options.filter((opt) => {
        const text = normalizeText(opt.label || opt.value);
        return text === rawVal || new RegExp(`^${rawVal}\\b`).test(text) || text === 'yes';
      });
    }
  }

  return [];
}
