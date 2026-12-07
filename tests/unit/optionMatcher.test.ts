import { describe, expect, it } from 'vitest';
import {
  matchCheckboxGroupOptions,
  matchSelectOrRadioOption,
} from '../../src/matching/optionMatcher';
import { createEmptyProfile } from '../../src/shared/types/profile';

describe('optionMatcher', () => {
  it('matches Degree and Branch synonyms cleanly without false selection', () => {
    const degreeMatch = matchSelectOrRadioOption(
      [
        { value: '', label: '-- Select Degree --' },
        { value: 'btech', label: 'Bachelor of Technology (B.Tech)' },
        { value: 'mtech', label: 'Master of Technology (M.Tech)' },
      ],
      'B.Tech',
      'degree'
    );
    expect(degreeMatch?.value).toBe('btech');

    const branchMatch = matchSelectOrRadioOption(
      [
        { value: 'ece', label: 'ECE' },
        { value: 'cse', label: 'CSE' },
        { value: 'me', label: 'Mechanical' },
      ],
      'Computer Science and Engineering',
      'branch'
    );
    expect(branchMatch?.value).toBe('cse');

    const noMatch = matchSelectOrRadioOption(
      [
        { value: '', label: 'Select Branch' },
        { value: 'civil', label: 'Civil Engineering' },
      ],
      'Computer Science and Engineering',
      'branch'
    );
    expect(noMatch).toBeNull();
  });

  it('matches zero-backlog option variants cleanly', () => {
    const matched = matchSelectOrRadioOption(
      [
        { value: 'none', label: 'No Backlogs' },
        { value: '1', label: '1' },
      ],
      '0',
      'activeBacklogs'
    );
    expect(matched?.value).toBe('none');
  });

  it('matches checkbox groups for technical skills using exact and alias matching', () => {
    const profile = createEmptyProfile();
    profile.skills = ['TypeScript', 'React', 'PostgreSQL'];

    const matched = matchCheckboxGroupOptions(
      [
        { value: 'java', label: 'Java' },
        { value: 'ts', label: 'TS' },
        { value: 'reactjs', label: 'ReactJS' },
        { value: 'postgres', label: 'Postgres' },
      ],
      'skills',
      profile
    );

    expect(matched.map((m) => m.value)).toEqual(['ts', 'reactjs', 'postgres']);
  });

  it('matches gender, combined B.E./B.Tech, exact CSE branch priority, zero-backlogs variant, and Indian states', () => {
    expect(
      matchSelectOrRadioOption(
        [
          { value: 'Male', label: 'Male' },
          { value: 'Female', label: 'Female' },
        ],
        'Male',
        'gender'
      )?.value
    ).toBe('Male');

    expect(
      matchSelectOrRadioOption(
        [
          { value: 'B.E./B.Tech', label: 'B.E./B.Tech' },
          { value: 'MCA', label: 'MCA' },
        ],
        'B.E.',
        'degree'
      )?.value
    ).toBe('B.E./B.Tech');

    // CSE - IOT listed before CSE: exact CSE alias must win!
    expect(
      matchSelectOrRadioOption(
        [
          { value: 'CSE - IOT', label: 'CSE - IOT' },
          { value: 'CSE', label: 'CSE' },
          { value: 'ECE', label: 'ECE' },
        ],
        'Computer Science and Engineering',
        'branch'
      )?.value
    ).toBe('CSE');

    expect(
      matchSelectOrRadioOption(
        [
          { value: '0 (NO BACKLOGS)', label: '0 (NO BACKLOGS)' },
          { value: '1', label: '1' },
        ],
        '0',
        'activeBacklogs'
      )?.value
    ).toBe('0 (NO BACKLOGS)');

    expect(
      matchSelectOrRadioOption(
        [
          { value: '', label: 'Choose' },
          { value: 'West Bengal', label: 'West Bengal' },
          { value: 'Maharashtra', label: 'Maharashtra' },
        ],
        'WB',
        'collegeState'
      )?.value
    ).toBe('West Bengal');
  });

  it('matches monthly family income brackets and language competency grid matrices', () => {
    const incomeBrackets = [
      { value: 'Below Rs. 10,000 per month', label: 'Below Rs. 10,000 per month' },
      { value: 'Between Rs. 10,000 - Rs. 15,000 per month', label: 'Between Rs. 10,000 - Rs. 15,000 per month' },
      { value: 'Between Rs. 25,001 - Rs. 30,000 per month', label: 'Between Rs. 25,001 - Rs. 30,000 per month' },
      { value: 'Above Rs. 50,001 per month', label: 'Above Rs. 50,001 per month' },
    ];
    expect(matchSelectOrRadioOption(incomeBrackets, '8000', 'familyIncome')?.value).toBe(
      'Below Rs. 10,000 per month'
    );
    expect(matchSelectOrRadioOption(incomeBrackets, '28000', 'familyIncome')?.value).toBe(
      'Between Rs. 25,001 - Rs. 30,000 per month'
    );
    expect(matchSelectOrRadioOption(incomeBrackets, '75000', 'familyIncome')?.value).toBe(
      'Above Rs. 50,001 per month'
    );

    const profile = createEmptyProfile();
    profile.languages = [
      { id: '1', name: 'English', read: true, write: true, speak: true },
      { id: '2', name: 'Hindi', read: true, write: false, speak: true },
    ];
    profile.preferences.markUnknownLanguagesDontKnow = true;

    const matrixOptions = [
      { value: 'r0:c0', label: 'English :: Read' },
      { value: 'r0:c1', label: 'English :: Write' },
      { value: 'r0:c2', label: 'English :: Speak' },
      { value: 'r0:c3', label: 'English :: Dont Know' },
      { value: 'r1:c0', label: 'Hindi :: Read' },
      { value: 'r1:c1', label: 'Hindi :: Write' },
      { value: 'r1:c2', label: 'Hindi :: Speak' },
      { value: 'r1:c3', label: 'Hindi :: Dont Know' },
      { value: 'r2:c0', label: 'Bengali :: Read' },
      { value: 'r2:c3', label: 'Bengali :: Dont Know' },
    ];
    expect(matchCheckboxGroupOptions(matrixOptions, 'languages', profile).map((o) => o.value)).toEqual([
      'r0:c0',
      'r0:c1',
      'r0:c2',
      'r1:c0',
      'r1:c2',
      'r2:c3',
    ]);
  });

  it('matches nationality, gap years / history of backlogs Yes-No or numeric options, preferred locations/roles, and extra agreements', () => {
    expect(
      matchSelectOrRadioOption(
        [
          { value: 'India', label: 'India' },
          { value: 'Other', label: 'Other' },
        ],
        'Indian',
        'nationality'
      )?.value
    ).toBe('India');

    expect(
      matchSelectOrRadioOption(
        [
          { value: 'Yes', label: 'Yes' },
          { value: 'No', label: 'No' },
        ],
        '0',
        'gapYears'
      )?.value
    ).toBe('No');

    expect(
      matchSelectOrRadioOption(
        [
          { value: 'Yes', label: 'Yes' },
          { value: 'No', label: 'No' },
        ],
        '1',
        'gapYears'
      )?.value
    ).toBe('Yes');

    expect(
      matchSelectOrRadioOption(
        [
          { value: '0 Years', label: '0 Years' },
          { value: '2 Years', label: '2 Years' },
        ],
        '2',
        'gapYears'
      )?.value
    ).toBe('2 Years');

    expect(
      matchSelectOrRadioOption(
        [
          { value: 'Hyderabad', label: 'Hyderabad' },
          { value: 'Bengaluru', label: 'Bengaluru' },
        ],
        'Kolkata, Bengaluru, Anywhere in India',
        'preferredWorkLocations'
      )?.value
    ).toBe('Bengaluru');

    expect(
      matchSelectOrRadioOption(
        [
          { value: 'Data Analyst', label: 'Data Analyst' },
          { value: 'Full Stack Developer', label: 'Full Stack Developer' },
        ],
        'Software Engineer, Full Stack Developer',
        'preferredJobRoles'
      )?.value
    ).toBe('Full Stack Developer');

    const profile = createEmptyProfile();
    profile.agreements.willingToSignBond = 'Yes';
    profile.agreements.willingNightShifts = 'No';
    profile.agreements.hasLaptopAndInternet = 'Yes';
    profile.agreements.hasValidPassport = 'Yes';
    profile.agreements.preferredWorkLocations = 'Kolkata, Anywhere in India';

    expect(
      matchCheckboxGroupOptions(
        [
          { value: 'Kolkata', label: 'Kolkata' },
          { value: 'Chennai', label: 'Chennai' },
          { value: 'PAN India', label: 'PAN India' },
        ],
        'preferredWorkLocations',
        profile
      ).map((o) => o.value)
    ).toEqual(['Kolkata', 'PAN India']);

    expect(
      matchCheckboxGroupOptions(
        [
          { value: 'Yes', label: 'Yes' },
          { value: 'No', label: 'No' },
        ],
        'willingNightShifts',
        profile
      ).map((o) => o.value)
    ).toEqual(['No']);
  });
});
