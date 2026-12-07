// @vitest-environment jsdom
import React, { useState } from 'react';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import { createContentSession } from '../../src/content/index';
import {
  FLOATING_HOST_ID,
  FloatingPopupController,
} from '../../src/content/ui/floatingWidget';
import { buildMatchPlan } from '../../src/matching/matcher';
import type { AiSuggestion } from '../../src/shared/types/ai';
import { createEmptyProfile, type ResumeMeta } from '../../src/shared/types/profile';
import type { FillOperation, PagePlanResponse } from '../../src/shared/types/autofill';
import mockPlacementHtml from '../fixtures/mockPlacementForm.html?raw';

// Tell React 19 test environment that act() is supported
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function createTestProfile() {
  const profile = createEmptyProfile();
  profile.personal.fullName = 'Test Candidate';
  profile.personal.email = 'candidate@example.com';
  profile.personal.collegeEmail = 'candidate@example.edu';
  profile.personal.phone = '9000000001';
  profile.personal.rollNumber = '23CS001';
  profile.personal.aadhaarName = 'Test Candidate Aadhaar';
  profile.personal.aadhaarNumber = '1234 5678 9012';
  profile.personal.linkedinUrl = 'https://linkedin.com/in/test-candidate';
  profile.personal.githubUrl = 'https://github.com/test-candidate';
  profile.addresses.current = {
    addressLine: 'Hostel 2',
    city: 'Jaipur',
    state: 'Rajasthan',
    pincode: '302001',
    country: 'India',
  };
  profile.addresses.permanent = {
    addressLine: 'Civil Lines',
    city: 'Lucknow',
    state: 'Uttar Pradesh',
    pincode: '226001',
    country: 'India',
  };
  profile.academic.collegeName = 'Example Institute of Technology';
  profile.academic.universityName = 'Example Technical University';
  profile.academic.degree = 'B.Tech';
  profile.academic.branch = 'Computer Science and Engineering';
  profile.academic.graduationYear = '2027';
  profile.academic.cgpa = '8.75';
  profile.academic.activeBacklogs = '0';
  profile.academic.tenthMarks = '93.4';
  profile.academic.twelfthMarks = '90.2';
  profile.academic.diplomaNotApplicable = true;
  profile.academic.diplomaFallback = '0';
  profile.academic.pgNotApplicable = true;
  profile.academic.pgFallback = '0';
  profile.skills = ['TypeScript', 'React', 'SQL'];
  profile.projects = [
    {
      id: 'p1',
      title: 'Form Helper',
      techStack: 'TypeScript',
      url: 'https://github.com/example/form-helper',
      description: 'Saves student time.',
    },
  ];
  profile.hasNoInternships = true;
  profile.resumeDriveUrl = 'https://drive.google.com/file/d/demo/view';
  return profile;
}

const SAMPLE_RESUME: ResumeMeta = {
  fileName: 'candidate_resume.pdf',
  fileSize: 128,
  mimeType: 'application/pdf',
  updatedAt: '2026-11-26T00:00:00.000Z',
};

describe('DOM scanner, autofill, React controlled inputs, and Undo', () => {
  it('scans mock placement HTML form, excludes password/OTP/CTC/CAPTCHA/Father/Guardian, fills high matches, preserves existing, and supports Undo', () => {
    document.open();
    document.write(mockPlacementHtml);
    document.close();

    const profile = createTestProfile();
    const session = createContentSession(document);
    const scan = session.scan();

    // Password + OTP are excluded at DOM scanner level
    expect(scan.skippedSensitiveCount).toBe(2);
    expect(scan.fields.some((f) => f.id === 'portal-pass')).toBe(false);
    expect(scan.fields.some((f) => f.id === 'otp-code')).toBe(false);

    const plan = buildMatchPlan(scan.fields, profile, SAMPLE_RESUME);

    const ops: FillOperation[] = plan.high.map((m) => ({
      fieldId: m.field.fieldId,
      kind: m.field.kind,
      value: m.proposedValue,
      selectedOptionValues: m.selectedOptionValues,
      overwriteExisting: false,
    }));

    const fillResult = session.fill(ops);
    expect(fillResult.ok).toBe(true);
    expect(fillResult.canUndo).toBe(true);

    expect((document.getElementById('candidate-name') as HTMLInputElement).value).toBe(
      'Test Candidate'
    );
    expect((document.getElementById('aadhaar-name') as HTMLInputElement).value).toBe(
      'TEST CANDIDATE AADHAAR'
    );
    expect((document.getElementById('aadhaar-no') as HTMLInputElement).value).toBe(
      '123456789012'
    );
    expect((document.getElementById('father-name') as HTMLInputElement).value).toBe('');
    expect((document.getElementById('student-phone') as HTMLInputElement).value).toBe(
      '9000000001'
    );
    expect((document.getElementById('guardian-phone') as HTMLInputElement).value).toBe('');
    expect((document.getElementById('curr-addr') as HTMLTextAreaElement).value).toContain(
      'Jaipur'
    );
    expect((document.getElementById('perm-addr') as HTMLTextAreaElement).value).toContain(
      'Lucknow'
    );
    expect((document.getElementById('degree-select') as HTMLSelectElement).value).toBe('btech');
    expect((document.getElementById('diploma-pct') as HTMLInputElement).value).toBe('0');
    expect((document.getElementById('pg-cgpa') as HTMLInputElement).value).toBe('0');
    expect((document.getElementById('expected-ctc') as HTMLInputElement).value).toBe('');
    expect((document.getElementById('notice-period') as HTMLInputElement).value).toBe('');
    expect((document.getElementById('captcha-box') as HTMLInputElement).value).toBe('');

    // Preserved manual pre-filled input
    expect((document.getElementById('manual-pre-filled') as HTMLInputElement).value).toBe(
      'Keep this text'
    );

    // Branch radio & Skills checkboxes
    const cseRadio = document.querySelector<HTMLInputElement>(
      'input[type="radio"][name="branch"][value="cse"]'
    );
    expect(cseRadio?.checked).toBe(true);
    const tsCheckbox = document.querySelector<HTMLInputElement>(
      'input[type="checkbox"][name="skills"][value="TypeScript"]'
    );
    const goCheckbox = document.querySelector<HTMLInputElement>(
      'input[type="checkbox"][name="skills"][value="Go"]'
    );
    expect(tsCheckbox?.checked).toBe(true);
    expect(goCheckbox?.checked).toBe(false);

    // Simulate user editing Full Name manually AFTER autofill
    const nameInput = document.getElementById('candidate-name') as HTMLInputElement;
    nameInput.value = 'User Manual Edit';

    // Run Undo -> restores untouched autofilled fields, preserves user's manual edit
    const undoResult = session.undo();
    expect(undoResult.ok).toBe(true);
    expect(undoResult.canUndo).toBe(false);
    expect(undoResult.preservedUserEditCount).toBe(1);
    expect(nameInput.value).toBe('User Manual Edit');
    expect((document.getElementById('student-phone') as HTMLInputElement).value).toBe('');
    expect((document.getElementById('aadhaar-name') as HTMLInputElement).value).toBe('');
    expect((document.getElementById('aadhaar-no') as HTMLInputElement).value).toBe('');
    expect((document.getElementById('degree-select') as HTMLSelectElement).value).toBe('');
    expect(cseRadio?.checked).toBe(false);
    expect(tsCheckbox?.checked).toBe(false);
  });

  it('updates React 19 controlled inputs, select, radio, and checkboxes cleanly', async () => {
    document.body.innerHTML = '<div id="app"></div>';
    const container = document.getElementById('app')!;

    let latestSnapshot = {
      name: '',
      degree: '',
      branch: '',
      reactSkill: false,
      cgpa: '',
    };

    function ControlledRegistrationForm() {
      const [name, setName] = useState('');
      const [degree, setDegree] = useState('');
      const [branch, setBranch] = useState('ECE');
      const [reactSkill, setReactSkill] = useState(false);
      const [cgpa, setCgpa] = useState('9.10');

      latestSnapshot = { name, degree, branch, reactSkill, cgpa };

      return React.createElement(
        'div',
        null,
        React.createElement('label', { htmlFor: 'rc-name' }, 'Full Name'),
        React.createElement('input', {
          id: 'rc-name',
          type: 'text',
          value: name,
          onChange: (e: React.ChangeEvent<HTMLInputElement>) => setName(e.target.value),
        }),
        React.createElement('label', { htmlFor: 'rc-cgpa' }, 'Current CGPA'),
        React.createElement('input', {
          id: 'rc-cgpa',
          type: 'number',
          value: cgpa,
          onChange: (e: React.ChangeEvent<HTMLInputElement>) => setCgpa(e.target.value),
        }),
        React.createElement('label', { htmlFor: 'rc-deg' }, 'Degree'),
        React.createElement(
          'select',
          {
            id: 'rc-deg',
            value: degree,
            onChange: (e: React.ChangeEvent<HTMLSelectElement>) => setDegree(e.target.value),
          },
          React.createElement('option', { value: '' }, 'Select'),
          React.createElement('option', { value: 'B.Tech' }, 'B.Tech')
        ),
        React.createElement(
          'fieldset',
          null,
          React.createElement('legend', null, 'Branch'),
          React.createElement(
            'label',
            null,
            React.createElement('input', {
              type: 'radio',
              name: 'rc-branch',
              value: 'CSE',
              checked: branch === 'CSE',
              onChange: () => setBranch('CSE'),
            }),
            'CSE'
          ),
          React.createElement(
            'label',
            null,
            React.createElement('input', {
              type: 'radio',
              name: 'rc-branch',
              value: 'ECE',
              checked: branch === 'ECE',
              onChange: () => setBranch('ECE'),
            }),
            'ECE'
          )
        ),
        React.createElement(
          'fieldset',
          null,
          React.createElement('legend', null, 'Technical Skills'),
          React.createElement(
            'label',
            null,
            React.createElement('input', {
              type: 'checkbox',
              name: 'rc-skills',
              value: 'React',
              checked: reactSkill,
              onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
                setReactSkill(e.target.checked),
            }),
            'React'
          )
        )
      );
    }

    const root = createRoot(container);
    await act(async () => {
      root.render(React.createElement(ControlledRegistrationForm));
    });

    const profile = createTestProfile();
    const session = createContentSession(document);
    const scan = session.scan();
    const plan = buildMatchPlan(scan.fields, profile, SAMPLE_RESUME);

    const ops: FillOperation[] = plan.high.map((m) => ({
      fieldId: m.field.fieldId,
      kind: m.field.kind,
      value: m.proposedValue,
      selectedOptionValues: m.selectedOptionValues,
      // Explicitly allow overwriting rc-branch (which starts at 'ECE') while keeping CGPA tested via separate non-overwrite check
      overwriteExisting: m.profileKey === 'branch',
    }));

    await act(async () => {
      const res = session.fill(ops);
      // CGPA had pre-existing value '9.10' and overwriteExisting=false so it must be preserved!
      const cgpaOutcome = res.outcomes.find(
        (o) => o.fieldId === scan.fields.find((f) => f.id === 'rc-cgpa')?.fieldId
      );
      expect(cgpaOutcome?.status).toBe('preserved');
    });

    expect(latestSnapshot).toEqual({
      name: 'Test Candidate',
      degree: 'B.Tech',
      branch: 'CSE',
      reactSkill: true,
      cgpa: '9.10',
    });

    await act(async () => {
      session.undo();
    });

    expect(latestSnapshot).toEqual({
      name: '',
      degree: '',
      branch: 'ECE',
      reactSkill: false,
      cgpa: '9.10',
    });

    await act(async () => {
      root.unmount();
    });
  });

  it('reports manual resume upload required when DataTransfer is unsupported or PDF is missing, and attaches when DataTransfer succeeds', () => {
    document.body.innerHTML = `
      <div>
        <label for="cv-upload">Upload Resume PDF</label>
        <input id="cv-upload" type="file" accept=".pdf" />
      </div>
    `;

    const profile = createTestProfile();
    const session = createContentSession(document);
    const scan = session.scan();
    const plan = buildMatchPlan(scan.fields, profile, SAMPLE_RESUME);

    // Case 1: jsdom has no native global DataTransfer -> must report manual_required honestly
    const withoutDt = session.fill([
      {
        fieldId: plan.fileFields[0]!.field.fieldId,
        kind: 'file',
        value: 'candidate_resume.pdf',
        overwriteExisting: false,
        resumeFile: {
          fileName: 'candidate_resume.pdf',
          mimeType: 'application/pdf',
          bytes: [37, 80, 68, 70, 45],
        },
      },
    ]);

    expect(withoutDt.outcomes[0]?.status).toBe('manual_required');
    expect(withoutDt.outcomes[0]?.reason).toContain('Manual resume upload required.');

    // Case 2: Polyfill/simulate browser DataTransfer support -> attaches and verifies file name
    class MockDataTransfer {
      private _files: File[] = [];
      items = {
        add: (file: File) => {
          this._files.push(file);
        },
      };
      get files(): FileList {
        const list: Record<number | string, unknown> = {
          length: this._files.length,
          item: (idx: number) => this._files[idx] ?? null,
          [Symbol.iterator]: () => this._files[Symbol.iterator](),
        };
        this._files.forEach((f, idx) => {
          list[idx] = f;
        });
        return list as unknown as FileList;
      }
    }

    const prevDt = globalThis.DataTransfer;
    globalThis.DataTransfer = MockDataTransfer as unknown as typeof DataTransfer;

    try {
      const fileInput = document.getElementById('cv-upload') as HTMLInputElement;
      // Override files property setter cleanly to accept our FileList in jsdom
      let storedFiles: FileList | null = null;
      Object.defineProperty(fileInput, 'files', {
        configurable: true,
        get: () => storedFiles,
        set: (val: FileList) => {
          storedFiles = val;
        },
      });

      const withDt = session.fill([
        {
          fieldId: plan.fileFields[0]!.field.fieldId,
          kind: 'file',
          value: 'candidate_resume.pdf',
          overwriteExisting: false,
          resumeFile: {
            fileName: 'candidate_resume.pdf',
            mimeType: 'application/pdf',
            bytes: [37, 80, 68, 70, 45],
          },
        },
      ]);

      expect(withDt.outcomes[0]?.status).toBe('filled');
      expect(fileInput.files?.[0]?.name).toBe('candidate_resume.pdf');
    } finally {
      globalThis.DataTransfer = prevDt;
    }
  });

  it('scans, autofills asynchronously, and undoes Google Forms-style ARIA radios, checkboxes, listbox dropdowns, date inputs, and open Shadow DOM', async () => {
    document.body.innerHTML = `
      <div role="list">
        <div role="listitem">
          <div id="h-aadhaar" role="heading">Adhaar Card Number *</div>
          <input type="text" aria-labelledby="h-aadhaar" />
        </div>
        <div role="listitem">
          <div id="h-dob" role="heading">Date Of Birth *</div>
          <input type="date" aria-labelledby="h-dob" />
        </div>
        <div role="listitem" id="gender-card">
          <div id="h-gender" role="heading">Gender *</div>
          <div role="radiogroup" aria-labelledby="h-gender">
            <div role="radio" data-value="Male" aria-checked="false" tabindex="0">Male</div>
            <div role="radio" data-value="Female" aria-checked="false" tabindex="0">Female</div>
          </div>
          <div role="button" class="clear-btn">Clear selection</div>
        </div>
        <div role="listitem">
          <div id="h-course" role="heading">Course *</div>
          <div role="radiogroup" aria-labelledby="h-course">
            <div role="radio" data-value="B.E./B.Tech" aria-checked="false">B.E./B.Tech</div>
            <div role="radio" data-value="MCA" aria-checked="false">MCA</div>
            <div role="radio" data-value="__other_option__" aria-checked="false">
              Other: <input type="text" aria-label="Other response" />
            </div>
          </div>
        </div>
        <div role="listitem">
          <div id="h-inst-state" role="heading">Institute State *</div>
          <div role="listbox" id="lb-inst-state" aria-labelledby="h-inst-state" aria-expanded="false">
            <div class="menu" style="display: none;">
              <div role="option" data-value="" aria-selected="true">Choose</div>
              <div role="option" data-value="West Bengal" aria-selected="false">West Bengal</div>
              <div role="option" data-value="Uttar Pradesh" aria-selected="false">Uttar Pradesh</div>
            </div>
          </div>
        </div>
        <div role="listitem">
          <div id="h-perm-state" role="heading">Permanent Address / Domicile (State) *</div>
          <div role="listbox" id="lb-perm-state" aria-labelledby="h-perm-state" aria-expanded="false">
            <div class="menu" style="display: none;">
              <div role="option" data-value="" aria-selected="true">Choose</div>
              <div role="option" data-value="West Bengal" aria-selected="false">West Bengal</div>
              <div role="option" data-value="Uttar Pradesh" aria-selected="false">Uttar Pradesh</div>
            </div>
          </div>
        </div>
        <div role="listitem">
          <div id="h-skills" role="heading">Technical Skills</div>
          <div role="group" aria-labelledby="h-skills">
            <div role="checkbox" data-answer-value="TypeScript" aria-checked="false">TypeScript</div>
            <div role="checkbox" data-answer-value="React" aria-checked="false">React</div>
            <div role="checkbox" data-answer-value="Go" aria-checked="false">Go</div>
          </div>
        </div>
      </div>
      <div id="shadow-host"></div>
    `;

    // Wire interactive Google Forms-like ARIA state transitions
    document.querySelectorAll<HTMLElement>('[role="radio"]').forEach((radio) => {
      radio.addEventListener('click', () => {
        const group = radio.closest('[role="radiogroup"]');
        group?.querySelectorAll<HTMLElement>('[role="radio"]').forEach((r) => {
          r.setAttribute('aria-checked', r === radio ? 'true' : 'false');
        });
      });
    });

    document.querySelector('#gender-card .clear-btn')?.addEventListener('click', () => {
      document.querySelectorAll<HTMLElement>('#gender-card [role="radio"]').forEach((r) => {
        r.setAttribute('aria-checked', 'false');
      });
    });

    document.querySelectorAll<HTMLElement>('[role="checkbox"]').forEach((cb) => {
      cb.addEventListener('click', () => {
        const next = cb.getAttribute('aria-checked') === 'true' ? 'false' : 'true';
        cb.setAttribute('aria-checked', next);
      });
    });

    document.querySelectorAll<HTMLElement>('[role="listbox"]').forEach((lb) => {
      const menu = lb.querySelector<HTMLElement>('.menu')!;
      lb.addEventListener('click', (e) => {
        if ((e.target as HTMLElement).getAttribute('role') === 'option') return;
        const expanded = lb.getAttribute('aria-expanded') === 'true';
        lb.setAttribute('aria-expanded', expanded ? 'false' : 'true');
        menu.style.display = expanded ? 'none' : 'block';
      });
      lb.querySelectorAll<HTMLElement>('[role="option"]').forEach((opt) => {
        opt.addEventListener('click', () => {
          lb.querySelectorAll<HTMLElement>('[role="option"]').forEach((o) => {
            o.setAttribute('aria-selected', o === opt ? 'true' : 'false');
          });
          lb.setAttribute('aria-expanded', 'false');
          menu.style.display = 'none';
        });
      });
    });

    // Attach Open Shadow DOM input
    const shadowHost = document.getElementById('shadow-host')!;
    const shadowRoot = shadowHost.attachShadow({ mode: 'open' });
    shadowRoot.innerHTML = '<label for="shadow-name">Full Name</label><input id="shadow-name" type="text" />';

    const profile = createTestProfile();
    profile.personal.dateOfBirth = '2004-05-19';
    profile.personal.gender = 'Male';
    profile.academic.collegeState = 'West Bengal';

    const session = createContentSession(document);
    const scan = session.scan();

    // Inline "Other response" input inside radiogroup must not be scanned separately
    expect(scan.fields.some((f) => f.ariaLabel === 'Other response')).toBe(false);

    const plan = buildMatchPlan(scan.fields, profile, SAMPLE_RESUME);
    const ops: FillOperation[] = plan.high.map((m) => ({
      fieldId: m.field.fieldId,
      kind: m.field.kind,
      value: m.proposedValue,
      selectedOptionValues: m.selectedOptionValues,
      overwriteExisting: false,
    }));

    const fillRes = await session.fillAsync(ops);
    expect(fillRes.ok).toBe(true);
    expect(fillRes.canUndo).toBe(true);

    expect(
      document.querySelector<HTMLInputElement>('[aria-labelledby="h-aadhaar"]')?.value
    ).toBe('123456789012');
    expect(
      document.querySelector<HTMLInputElement>('[aria-labelledby="h-dob"]')?.value
    ).toBe('2004-05-19');
    expect(
      document.querySelector('#gender-card [data-value="Male"]')?.getAttribute('aria-checked')
    ).toBe('true');
    expect(
      document.querySelector('[data-value="B.E./B.Tech"]')?.getAttribute('aria-checked')
    ).toBe('true');
    expect(
      document.querySelector('#lb-inst-state [data-value="West Bengal"]')?.getAttribute('aria-selected')
    ).toBe('true');
    expect(
      document.querySelector('#lb-perm-state [data-value="Uttar Pradesh"]')?.getAttribute('aria-selected')
    ).toBe('true');
    expect(
      document.querySelector('[data-answer-value="TypeScript"]')?.getAttribute('aria-checked')
    ).toBe('true');
    expect(
      document.querySelector('[data-answer-value="Go"]')?.getAttribute('aria-checked')
    ).toBe('false');
    expect(shadowRoot.querySelector<HTMLInputElement>('#shadow-name')?.value).toBe('Test Candidate');

    const undoRes = await session.undoAsync();
    expect(undoRes.ok).toBe(true);
    expect(
      document.querySelector('#gender-card [data-value="Male"]')?.getAttribute('aria-checked')
    ).toBe('false');
    expect(
      document.querySelector('#lb-inst-state [data-value="West Bengal"]')?.getAttribute('aria-selected')
    ).toBe('false');
    expect(
      document.querySelector('#lb-inst-state [data-value=""]')?.getAttribute('aria-selected')
    ).toBe('true');
    expect(
      document.querySelector('[data-answer-value="TypeScript"]')?.getAttribute('aria-checked')
    ).toBe('false');
    expect(shadowRoot.querySelector<HTMLInputElement>('#shadow-name')?.value).toBe('');
  });

  it('fills Family, Income brackets, Language Competencies matrix grid (including Dont Know), Agreement/Declaration radios, and reports Add File as manual_required', async () => {
    document.body.innerHTML = `
      <div role="list">
        <div role="listitem">
          <div id="h-joining" role="heading">Joining: Candidates must join immediately after exams. Do you agree ? *</div>
          <div role="radiogroup" aria-labelledby="h-joining">
            <div role="radio" data-value="Yes" aria-checked="false">Yes</div>
            <div role="radio" data-value="No" aria-checked="false">No</div>
          </div>
        </div>
        <div role="listitem">
          <div id="h-jobloc" role="heading">Job location: Work Location - PAN India. Ready to work anywhere in India. Do you agree ? *</div>
          <div role="radiogroup" aria-labelledby="h-jobloc">
            <div role="radio" data-value="Yes" aria-checked="false">Yes</div>
            <div role="radio" data-value="No" aria-checked="false">No</div>
          </div>
        </div>
        <div role="listitem">
          <div id="h-father" role="heading">Father's Name *</div>
          <input type="text" aria-labelledby="h-father" />
        </div>
        <div role="listitem">
          <div id="h-father-occ" role="heading">Father's Occupation/Service Details *</div>
          <input type="text" aria-labelledby="h-father-occ" />
        </div>
        <div role="listitem">
          <div id="h-mother" role="heading">Mother's Name *</div>
          <input type="text" aria-labelledby="h-mother" />
        </div>
        <div role="listitem">
          <div id="h-income" role="heading">Gross family income per month *</div>
          <div role="radiogroup" aria-labelledby="h-income">
            <div role="radio" data-value="Below Rs. 10,000 per month" aria-checked="false">Below Rs. 10,000 per month</div>
            <div role="radio" data-value="Between Rs. 25,001 - Rs. 30,000 per month" aria-checked="false">Between Rs. 25,001 - Rs. 30,000 per month</div>
            <div role="radio" data-value="Above Rs. 50,001 per month" aria-checked="false">Above Rs. 50,001 per month</div>
          </div>
        </div>
        <div role="listitem">
          <div id="h-lang" role="heading">Language Competencies *</div>
          <div role="row"><div>Read</div><div>Write</div><div>Speak</div><div>Dont Know</div></div>
          <div role="group" aria-label="English">
            <div role="checkbox" aria-label="English, response for Read" aria-checked="false"></div>
            <div role="checkbox" aria-label="English, response for Write" aria-checked="false"></div>
            <div role="checkbox" aria-label="English, response for Speak" aria-checked="false"></div>
            <div role="checkbox" aria-label="English, response for Dont Know" aria-checked="false"></div>
          </div>
          <div role="group" aria-label="Hindi">
            <div role="checkbox" aria-label="Hindi, response for Read" aria-checked="false"></div>
            <div role="checkbox" aria-label="Hindi, response for Write" aria-checked="false"></div>
            <div role="checkbox" aria-label="Hindi, response for Speak" aria-checked="false"></div>
            <div role="checkbox" aria-label="Hindi, response for Dont Know" aria-checked="false"></div>
          </div>
          <div role="group" aria-label="Bengali">
            <div role="checkbox" aria-label="Bengali, response for Read" aria-checked="false"></div>
            <div role="checkbox" aria-label="Bengali, response for Write" aria-checked="false"></div>
            <div role="checkbox" aria-label="Bengali, response for Speak" aria-checked="false"></div>
            <div role="checkbox" aria-label="Bengali, response for Dont Know" aria-checked="false"></div>
          </div>
        </div>
        <div role="listitem">
          <div id="h-upload" role="heading">Please upload your updated resume with photo *</div>
          <div role="button">Add File</div>
        </div>
        <div role="listitem">
          <div id="h-declare" role="heading">I hereby declare that the information provided by me in this form is correct. *</div>
          <div role="radiogroup" aria-labelledby="h-declare">
            <div role="radio" data-value="YES" aria-checked="false">YES</div>
            <div role="radio" data-value="NO" aria-checked="false">NO</div>
          </div>
        </div>
      </div>
    `;

    document.querySelectorAll<HTMLElement>('[role="radio"]').forEach((radio) => {
      radio.addEventListener('click', () => {
        const group = radio.closest('[role="radiogroup"]');
        group?.querySelectorAll<HTMLElement>('[role="radio"]').forEach((r) => {
          r.setAttribute('aria-checked', r === radio ? 'true' : 'false');
        });
      });
    });

    document.querySelectorAll<HTMLElement>('[role="checkbox"]').forEach((cb) => {
      cb.addEventListener('click', () => {
        const next = cb.getAttribute('aria-checked') === 'true' ? 'false' : 'true';
        cb.setAttribute('aria-checked', next);
      });
    });

    const profile = createTestProfile();
    profile.family = {
      fatherName: 'Suresh Verma',
      fatherOccupation: 'Business',
      motherName: 'Sunita Verma',
      motherOccupation: 'Homemaker',
      monthlyIncome: '28000',
    };
    profile.languages = [
      { id: 'l1', name: 'English', read: true, write: true, speak: true },
      { id: 'l2', name: 'Hindi', read: true, write: true, speak: true },
    ];
    profile.preferences.markUnknownLanguagesDontKnow = true;
    profile.agreements = {
      ...profile.agreements,
      willingToRelocate: 'Yes',
      agreeToCompanyTerms: 'Yes',
      confirmDeclaration: 'Yes',
    };

    const session = createContentSession(document);
    const scan = session.scan();
    const plan = buildMatchPlan(scan.fields, profile, SAMPLE_RESUME);

    const ops: FillOperation[] = plan.high.map((m) => ({
      fieldId: m.field.fieldId,
      kind: m.field.kind,
      value: m.proposedValue,
      selectedOptionValues: m.selectedOptionValues,
      overwriteExisting: false,
    }));

    const res = await session.fillAsync(ops);
    expect(res.ok).toBe(true);

    expect(document.querySelector<HTMLInputElement>('[aria-labelledby="h-father"]')?.value).toBe('Suresh Verma');
    expect(document.querySelector<HTMLInputElement>('[aria-labelledby="h-father-occ"]')?.value).toBe('Business');
    expect(document.querySelector<HTMLInputElement>('[aria-labelledby="h-mother"]')?.value).toBe('Sunita Verma');
    expect(
      document.querySelector('[data-value="Between Rs. 25,001 - Rs. 30,000 per month"]')?.getAttribute('aria-checked')
    ).toBe('true');
    expect(
      document.querySelector('[aria-labelledby="h-joining"] [data-value="Yes"]')?.getAttribute('aria-checked')
    ).toBe('true');
    expect(
      document.querySelector('[aria-labelledby="h-jobloc"] [data-value="Yes"]')?.getAttribute('aria-checked')
    ).toBe('true');
    expect(
      document.querySelector('[aria-labelledby="h-declare"] [data-value="YES"]')?.getAttribute('aria-checked')
    ).toBe('true');

    expect(document.querySelector('[aria-label="English, response for Read"]')?.getAttribute('aria-checked')).toBe('true');
    expect(document.querySelector('[aria-label="English, response for Dont Know"]')?.getAttribute('aria-checked')).toBe('false');
    expect(document.querySelector('[aria-label="Hindi, response for Speak"]')?.getAttribute('aria-checked')).toBe('true');
    expect(document.querySelector('[aria-label="Bengali, response for Dont Know"]')?.getAttribute('aria-checked')).toBe('true');

    const uploadOutcome = res.outcomes.find((o) =>
      scan.fields.find((f) => f.fieldId === o.fieldId)?.label.toLowerCase().includes('resume')
    );
    expect(uploadOutcome?.status).toBe('manual_required');

    await session.undoAsync();
    expect(document.querySelector('[aria-label="English, response for Read"]')?.getAttribute('aria-checked')).toBe('false');
    expect(document.querySelector('[aria-label="Bengali, response for Dont Know"]')?.getAttribute('aria-checked')).toBe('false');
  });

  it('fills extra academic, coding profile, WhatsApp, preference, and safe passport-availability controls and keeps Passport Number blocked', async () => {
    document.body.innerHTML = `
      <div role="list">
        <div role="listitem">
          <div id="h-ugpct" role="heading">UG / B.Tech Aggregate Percentage</div>
          <input type="text" aria-labelledby="h-ugpct" />
        </div>
        <div role="listitem">
          <div id="h-gap" role="heading">Any gap in education?</div>
          <div role="radiogroup" aria-labelledby="h-gap">
            <div role="radio" data-value="Yes" aria-checked="false">Yes</div>
            <div role="radio" data-value="No" aria-checked="false">No</div>
          </div>
        </div>
        <div role="listitem">
          <div id="h-bond" role="heading">Are you willing to sign a 1-2 year service agreement / bond?</div>
          <div role="radiogroup" aria-labelledby="h-bond">
            <div role="radio" data-value="Yes" aria-checked="false">Yes</div>
            <div role="radio" data-value="No" aria-checked="false">No</div>
          </div>
        </div>
        <div role="listitem">
          <div id="h-pass-avail" role="heading">Do you have a valid passport?</div>
          <div role="radiogroup" aria-labelledby="h-pass-avail">
            <div role="radio" data-value="Yes" aria-checked="false">Yes</div>
            <div role="radio" data-value="No" aria-checked="false">No</div>
          </div>
        </div>
        <div role="listitem">
          <div id="h-pass-num" role="heading">Passport Number</div>
          <input type="text" aria-labelledby="h-pass-num" />
        </div>
        <div role="listitem">
          <div id="h-wa" role="heading">WhatsApp Number</div>
          <input type="tel" aria-labelledby="h-wa" />
        </div>
        <div role="listitem">
          <div id="h-lc" role="heading">LeetCode Profile URL</div>
          <input type="url" aria-labelledby="h-lc" />
        </div>
      </div>
    `;

    document.querySelectorAll<HTMLElement>('[role="radio"]').forEach((radio) => {
      radio.addEventListener('click', () => {
        const group = radio.closest('[role="radiogroup"]');
        group?.querySelectorAll<HTMLElement>('[role="radio"]').forEach((r) => {
          r.setAttribute('aria-checked', r === radio ? 'true' : 'false');
        });
      });
    });

    const profile = createTestProfile();
    profile.personal.whatsappSameAsPhone = true;
    profile.personal.leetcodeUrl = 'https://leetcode.com/u/test_candidate';
    profile.academic.ugPercentage = '83.5';
    profile.academic.gapYears = '0';
    profile.agreements = {
      ...profile.agreements,
      willingToSignBond: 'Yes',
      hasValidPassport: 'Yes',
    };

    const session = createContentSession(document);
    const scan = session.scan();
    const plan = buildMatchPlan(scan.fields, profile, SAMPLE_RESUME);
    const ops: FillOperation[] = plan.high.map((m) => ({
      fieldId: m.field.fieldId,
      kind: m.field.kind,
      value: m.proposedValue,
      selectedOptionValues: m.selectedOptionValues,
      overwriteExisting: false,
    }));

    const res = await session.fillAsync(ops);
    expect(res.ok).toBe(true);

    expect(document.querySelector<HTMLInputElement>('[aria-labelledby="h-ugpct"]')?.value).toBe('83.5');
    expect(document.querySelector('[aria-labelledby="h-gap"] [data-value="No"]')?.getAttribute('aria-checked')).toBe('true');
    expect(document.querySelector('[aria-labelledby="h-bond"] [data-value="Yes"]')?.getAttribute('aria-checked')).toBe('true');
    expect(document.querySelector('[aria-labelledby="h-pass-avail"] [data-value="Yes"]')?.getAttribute('aria-checked')).toBe('true');
    expect(document.querySelector<HTMLInputElement>('[aria-labelledby="h-pass-num"]')?.value).toBe('');
    expect(document.querySelector<HTMLInputElement>('[aria-labelledby="h-wa"]')?.value).toBe('9000000001');
    expect(document.querySelector<HTMLInputElement>('[aria-labelledby="h-lc"]')?.value).toBe('https://leetcode.com/u/test_candidate');

    await session.undoAsync();
    expect(document.querySelector<HTMLInputElement>('[aria-labelledby="h-ugpct"]')?.value).toBe('');
    expect(document.querySelector('[aria-labelledby="h-gap"] [data-value="No"]')?.getAttribute('aria-checked')).toBe('false');
  });

  it('mounts Shadow DOM Floating Popup, stays invisible to DOM scanner, supports Ask AI + Autofill + Undo + Minimize/Close', async () => {
    document.body.innerHTML = `
      <div>
        <label for="fp-name">Full Name</label>
        <input id="fp-name" type="text" />
        <label for="fp-why">Why should we hire you?</label>
        <textarea id="fp-why"></textarea>
      </div>
    `;

    const session = createContentSession(document);
    const initialScan = session.scan();
    const plan: PagePlanResponse = {
      ok: true,
      isRegistrationForm: true,
      shouldShowPopup: true,
      autoRunAi: false,
      aiEnabled: true,
      profileReady: true,
      highOperations: [
        {
          fieldId: initialScan.fields[0]!.fieldId,
          kind: 'text',
          value: 'Test Candidate',
          overwriteExisting: false,
        },
      ],
      highSummary: [
        { fieldId: initialScan.fields[0]!.fieldId, label: 'Full Name', profileLabel: 'Full Name' },
      ],
      reviewCount: 0,
      unmatchedCount: 1,
      eligibleAiFields: [initialScan.fields[1]!],
      skippedSensitiveCount: 0,
    };

    const controller = new FloatingPopupController(document, {
      onAutofill: async (ops) => {
        const res = await session.fillAsync(ops);
        return { outcomes: res.outcomes, canUndo: res.canUndo };
      },
      onAskAi: async () => {
        const suggestion: AiSuggestion = {
          fieldId: initialScan.fields[1]!.fieldId,
          decision: 'fill',
          confidence: 0.85,
          value: 'Built React & TypeScript projects with clean verification.',
          selectedOptionValues: [],
          reason: 'Matched saved skills & projects',
        };
        return { suggestions: [suggestion], modelUsed: 'gemini-2.5-flash' };
      },
      onUndo: async () => {
        const res = await session.undoAsync();
        return { restoredCount: res.restoredCount, canUndo: res.canUndo };
      },
      onOpenOptions: () => {},
      onDismissForPage: () => {},
    });

    controller.updatePlan(plan, initialScan.fields, false, true);

    const host = document.getElementById(FLOATING_HOST_ID)!;
    expect(host).not.toBeNull();
    expect(host.shadowRoot).not.toBeNull();

    // Scanner must ignore controls inside #campusfill-floating-host Shadow DOM
    const rescan = session.scan();
    expect(rescan.fields).toHaveLength(2);

    const shadow = host.shadowRoot!;
    const askAiBtn = Array.from(shadow.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Ask AI')
    )!;
    askAiBtn.click();
    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });

    const autofillBtn = Array.from(shadow.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Autofill (2)')
    )!;
    expect(autofillBtn).toBeDefined();
    autofillBtn.click();
    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });

    expect(document.querySelector<HTMLInputElement>('#fp-name')?.value).toBe('Test Candidate');
    expect(document.querySelector<HTMLTextAreaElement>('#fp-why')?.value).toBe(
      'Built React & TypeScript projects with clean verification.'
    );

    const undoBtn = Array.from(shadow.querySelectorAll('button')).find((b) =>
      b.textContent === 'Undo'
    )!;
    undoBtn.click();
    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });
    expect(document.querySelector<HTMLInputElement>('#fp-name')?.value).toBe('');
    expect(document.querySelector<HTMLTextAreaElement>('#fp-why')?.value).toBe('');

    const closeBtn = shadow.querySelector<HTMLButtonElement>('[aria-label="Close CampusFill popup"]')!;
    closeBtn.click();
    expect(document.getElementById(FLOATING_HOST_ID)).toBeNull();
  });
});
