import type {
  CgpaScale,
  MarkUnit,
  StudentProfile,
  UnpursuedFallback,
} from '../../../shared/types/profile';
import { Callout, Field, Select, TextInput } from '../../components/Primitives';
import type { FormSectionProps } from './PersonalSection';
import styles from './Sections.module.css';

interface UnpursuedControlProps {
  idPrefix: string;
  checked: boolean;
  label: string;
  fallback: UnpursuedFallback;
  onToggle: (checked: boolean) => void;
  onFallbackChange: (fallback: UnpursuedFallback) => void;
}

function UnpursuedControl({
  idPrefix,
  checked,
  label,
  fallback,
  onToggle,
  onFallbackChange,
}: UnpursuedControlProps) {
  return (
    <>
      <label className={styles.checkboxLabel}>
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onToggle(e.target.checked)}
        />
        <span>{label}</span>
      </label>

      {checked && (
        <div className={styles.grid2}>
          <Field
            id={`${idPrefix}-fallback`}
            label="Value to fill when forms require this section"
            hint="Use 0 for numeric boxes; NA works for text prompts"
          >
            {(aria) => (
              <Select
                {...aria}
                value={fallback}
                onChange={(e) => onFallbackChange(e.target.value as UnpursuedFallback)}
              >
                <option value="0">0 (Default)</option>
                <option value="NA">NA</option>
                <option value="Not Applicable">Not Applicable</option>
              </Select>
            )}
          </Field>
        </div>
      )}
    </>
  );
}

export function AcademicSection({
  profile,
  onChange,
  getFieldError,
  onFieldBlur,
}: FormSectionProps) {
  const { academic } = profile;

  const updateAcademic = <K extends keyof StudentProfile['academic']>(
    key: K,
    value: StudentProfile['academic'][K]
  ) => {
    onChange((prev) => ({
      ...prev,
      academic: {
        ...prev.academic,
        [key]: value,
      },
    }));
  };

  return (
    <section className={styles.panel} aria-labelledby="academics-heading">
      <div className={styles.sectionHeader}>
        <div>
          <h2 id="academics-heading" className={styles.sectionTitle}>
            Academic Details
          </h2>
          <p className={styles.sectionDesc}>
            Store your degree, 10th, 12th, Diploma, and Post-Graduation details. For qualifications
            you did not pursue, enable &ldquo;Did not pursue&rdquo; so forms can fill 0
            automatically.
          </p>
        </div>
      </div>

      <fieldset className={styles.fieldset}>
        <legend className={styles.legend}>Undergraduate / Current Degree (UG)</legend>

        <div className={styles.grid2}>
          <Field
            id="academic-collegeName"
            label="College / Institute Name"
            requiredForAutofill
            error={getFieldError('academic.collegeName')}
          >
            {(aria) => (
              <TextInput
                {...aria}
                type="text"
                placeholder="Full college name"
                value={academic.collegeName}
                invalid={Boolean(getFieldError('academic.collegeName'))}
                onChange={(e) => updateAcademic('collegeName', e.target.value)}
                onBlur={() => onFieldBlur('academic.collegeName')}
              />
            )}
          </Field>

          <Field
            id="academic-universityName"
            label="University Name"
            hint="If affiliated or different from college name"
            error={getFieldError('academic.universityName')}
          >
            {(aria) => (
              <TextInput
                {...aria}
                type="text"
                placeholder="University name"
                value={academic.universityName}
                invalid={Boolean(getFieldError('academic.universityName'))}
                onChange={(e) => updateAcademic('universityName', e.target.value)}
                onBlur={() => onFieldBlur('academic.universityName')}
              />
            )}
          </Field>
        </div>

        <div className={styles.grid2}>
          <Field
            id="academic-collegeCity"
            label="Institute City / Location"
            hint="City, town, or location where your college is located"
          >
            {(aria) => (
              <TextInput
                {...aria}
                type="text"
                placeholder="e.g., Kolkata, Bengaluru"
                value={academic.collegeCity}
                onChange={(e) => updateAcademic('collegeCity', e.target.value)}
              />
            )}
          </Field>

          <Field
            id="academic-collegeState"
            label="Institute State"
            hint="State where your college is located"
          >
            {(aria) => (
              <>
                <TextInput
                  {...aria}
                  type="text"
                  list="indian-state-suggestions"
                  placeholder="e.g., West Bengal, Maharashtra"
                  value={academic.collegeState}
                  onChange={(e) => updateAcademic('collegeState', e.target.value)}
                />
                <datalist id="indian-state-suggestions">
                  <option value="Andhra Pradesh" />
                  <option value="Assam" />
                  <option value="Bihar" />
                  <option value="Chhattisgarh" />
                  <option value="Delhi" />
                  <option value="Goa" />
                  <option value="Gujarat" />
                  <option value="Haryana" />
                  <option value="Himachal Pradesh" />
                  <option value="Jharkhand" />
                  <option value="Karnataka" />
                  <option value="Kerala" />
                  <option value="Madhya Pradesh" />
                  <option value="Maharashtra" />
                  <option value="Odisha" />
                  <option value="Punjab" />
                  <option value="Rajasthan" />
                  <option value="Tamil Nadu" />
                  <option value="Telangana" />
                  <option value="Uttar Pradesh" />
                  <option value="Uttarakhand" />
                  <option value="West Bengal" />
                </datalist>
              </>
            )}
          </Field>
        </div>

        <div className={styles.grid3}>
          <Field
            id="academic-degree"
            label="Degree"
            requiredForAutofill
            hint="e.g., B.Tech, B.E., BCA"
            error={getFieldError('academic.degree')}
          >
            {(aria) => (
              <>
                <TextInput
                  {...aria}
                  type="text"
                  list="degree-suggestions"
                  placeholder="B.Tech"
                  value={academic.degree}
                  invalid={Boolean(getFieldError('academic.degree'))}
                  onChange={(e) => updateAcademic('degree', e.target.value)}
                  onBlur={() => onFieldBlur('academic.degree')}
                />
                <datalist id="degree-suggestions">
                  <option value="B.Tech" />
                  <option value="B.E." />
                  <option value="BCA" />
                  <option value="B.Sc" />
                  <option value="M.Tech" />
                  <option value="MCA" />
                </datalist>
              </>
            )}
          </Field>

          <Field
            id="academic-branch"
            label="Branch / Specialization"
            requiredForAutofill
            hint="Write full name for clear matching"
            error={getFieldError('academic.branch')}
          >
            {(aria) => (
              <>
                <TextInput
                  {...aria}
                  type="text"
                  list="branch-suggestions"
                  placeholder="Computer Science and Engineering"
                  value={academic.branch}
                  invalid={Boolean(getFieldError('academic.branch'))}
                  onChange={(e) => updateAcademic('branch', e.target.value)}
                  onBlur={() => onFieldBlur('academic.branch')}
                />
                <datalist id="branch-suggestions">
                  <option value="Computer Science and Engineering" />
                  <option value="Information Technology" />
                  <option value="Artificial Intelligence and Data Science" />
                  <option value="Electronics and Communication Engineering" />
                  <option value="Electrical Engineering" />
                  <option value="Mechanical Engineering" />
                  <option value="Civil Engineering" />
                </datalist>
              </>
            )}
          </Field>

          <Field
            id="academic-graduationYear"
            label="Graduation Year"
            requiredForAutofill
            hint="4-digit passing year"
            error={getFieldError('academic.graduationYear')}
          >
            {(aria) => (
              <TextInput
                {...aria}
                type="text"
                inputMode="numeric"
                maxLength={4}
                placeholder="e.g., 2027"
                value={academic.graduationYear}
                invalid={Boolean(getFieldError('academic.graduationYear'))}
                onChange={(e) => updateAcademic('graduationYear', e.target.value)}
                onBlur={() => onFieldBlur('academic.graduationYear')}
              />
            )}
          </Field>
        </div>

        <div className={styles.grid3}>
          <Field
            id="academic-cgpa"
            label="Current CGPA"
            requiredForAutofill
            hint={`On a ${academic.cgpaScale}-point scale`}
            error={getFieldError('academic.cgpa')}
          >
            {(aria) => (
              <TextInput
                {...aria}
                type="text"
                inputMode="decimal"
                placeholder="e.g., 8.45"
                value={academic.cgpa}
                invalid={Boolean(getFieldError('academic.cgpa'))}
                onChange={(e) => updateAcademic('cgpa', e.target.value)}
                onBlur={() => onFieldBlur('academic.cgpa')}
              />
            )}
          </Field>

          <Field id="academic-cgpaScale" label="CGPA Scale">
            {(aria) => (
              <Select
                {...aria}
                value={academic.cgpaScale}
                onChange={(e) => updateAcademic('cgpaScale', e.target.value as CgpaScale)}
              >
                <option value="10">Out of 10</option>
                <option value="4">Out of 4</option>
              </Select>
            )}
          </Field>

          <Field
            id="academic-ugPercentage"
            label="UG / B.Tech Aggregate &amp; Semester %"
            hint="Optional — for B.Tech % or Semester Average questions (do not enter %)"
            error={getFieldError('academic.ugPercentage')}
          >
            {(aria) => (
              <TextInput
                {...aria}
                type="text"
                inputMode="decimal"
                placeholder="e.g., 82.5"
                value={academic.ugPercentage}
                invalid={Boolean(getFieldError('academic.ugPercentage'))}
                onChange={(e) => updateAcademic('ugPercentage', e.target.value)}
                onBlur={() => onFieldBlur('academic.ugPercentage')}
              />
            )}
          </Field>
        </div>

        <div className={styles.grid3}>
          <Field
            id="academic-activeBacklogs"
            label="Active Backlogs"
            hint="Enter 0 if none"
            error={getFieldError('academic.activeBacklogs')}
          >
            {(aria) => (
              <TextInput
                {...aria}
                type="text"
                inputMode="numeric"
                placeholder="0"
                value={academic.activeBacklogs}
                invalid={Boolean(getFieldError('academic.activeBacklogs'))}
                onChange={(e) => updateAcademic('activeBacklogs', e.target.value)}
                onBlur={() => onFieldBlur('academic.activeBacklogs')}
              />
            )}
          </Field>

          <Field
            id="academic-historyOfBacklogs"
            label="History of Backlogs"
            hint="Past/cleared backlog count (0 if none)"
            error={getFieldError('academic.historyOfBacklogs')}
          >
            {(aria) => (
              <TextInput
                {...aria}
                type="text"
                inputMode="numeric"
                placeholder="0"
                value={academic.historyOfBacklogs}
                invalid={Boolean(getFieldError('academic.historyOfBacklogs'))}
                onChange={(e) => updateAcademic('historyOfBacklogs', e.target.value)}
                onBlur={() => onFieldBlur('academic.historyOfBacklogs')}
              />
            )}
          </Field>

          <Field
            id="academic-gapYears"
            label="Academic / Education Gap (Years)"
            hint='0 fills "No" on gap questions; 1+ fills "Yes"'
            error={getFieldError('academic.gapYears')}
          >
            {(aria) => (
              <TextInput
                {...aria}
                type="text"
                inputMode="numeric"
                placeholder="0"
                value={academic.gapYears}
                invalid={Boolean(getFieldError('academic.gapYears'))}
                onChange={(e) => updateAcademic('gapYears', e.target.value)}
                onBlur={() => onFieldBlur('academic.gapYears')}
              />
            )}
          </Field>
        </div>
      </fieldset>

      <fieldset className={styles.fieldset}>
        <legend className={styles.legend}>10th Standard (Secondary)</legend>
        <div className={styles.grid3}>
          <Field
            id="academic-tenthMarks"
            label="10th Marks"
            requiredForAutofill
            hint={academic.tenthUnit === 'percentage' ? 'Percentage (0–100)' : 'CGPA (0–10)'}
            error={getFieldError('academic.tenthMarks')}
          >
            {(aria) => (
              <TextInput
                {...aria}
                type="text"
                inputMode="decimal"
                placeholder={academic.tenthUnit === 'percentage' ? 'e.g., 91.4' : 'e.g., 9.6'}
                value={academic.tenthMarks}
                invalid={Boolean(getFieldError('academic.tenthMarks'))}
                onChange={(e) => updateAcademic('tenthMarks', e.target.value)}
                onBlur={() => onFieldBlur('academic.tenthMarks')}
              />
            )}
          </Field>

          <Field id="academic-tenthUnit" label="Marks Format">
            {(aria) => (
              <Select
                {...aria}
                value={academic.tenthUnit}
                onChange={(e) => updateAcademic('tenthUnit', e.target.value as MarkUnit)}
              >
                <option value="percentage">Percentage (%)</option>
                <option value="cgpa">CGPA (10-pt)</option>
              </Select>
            )}
          </Field>

          <Field id="academic-tenthBoard" label="10th Board" hint="e.g., CBSE, ICSE, State">
            {(aria) => (
              <TextInput
                {...aria}
                type="text"
                placeholder="Board name"
                value={academic.tenthBoard}
                onChange={(e) => updateAcademic('tenthBoard', e.target.value)}
              />
            )}
          </Field>
        </div>

        <div className={styles.grid2}>
          <Field
            id="academic-tenthYear"
            label="10th Passing Year"
            error={getFieldError('academic.tenthYear')}
          >
            {(aria) => (
              <TextInput
                {...aria}
                type="text"
                inputMode="numeric"
                maxLength={4}
                placeholder="e.g., 2021"
                value={academic.tenthYear}
                invalid={Boolean(getFieldError('academic.tenthYear'))}
                onChange={(e) => updateAcademic('tenthYear', e.target.value)}
                onBlur={() => onFieldBlur('academic.tenthYear')}
              />
            )}
          </Field>

          <Field id="academic-tenthSchoolName" label="10th School Name">
            {(aria) => (
              <TextInput
                {...aria}
                type="text"
                placeholder="Full 10th school name"
                value={academic.tenthSchoolName}
                onChange={(e) => updateAcademic('tenthSchoolName', e.target.value)}
              />
            )}
          </Field>
        </div>
      </fieldset>

      <fieldset className={styles.fieldset}>
        <legend className={styles.legend}>12th Standard (Higher Secondary)</legend>

        <UnpursuedControl
          idPrefix="academic-twelfth"
          checked={academic.twelfthNotApplicable}
          label="Did not pursue 12th (e.g., entered B.Tech via Diploma) — fill fallback value"
          fallback={academic.twelfthFallback}
          onToggle={(checked) => updateAcademic('twelfthNotApplicable', checked)}
          onFallbackChange={(val) => updateAcademic('twelfthFallback', val)}
        />

        {academic.twelfthNotApplicable ? (
          <Callout tone="neutral">
            12th fields will fill <strong>{academic.twelfthFallback}</strong> when a form requires a
            12th value.
          </Callout>
        ) : (
          <>
            <div className={styles.grid3}>
              <Field
                id="academic-twelfthMarks"
                label="12th Marks"
                requiredForAutofill
                hint={academic.twelfthUnit === 'percentage' ? 'Percentage (0–100)' : 'CGPA (0–10)'}
                error={getFieldError('academic.twelfthMarks')}
              >
                {(aria) => (
                  <TextInput
                    {...aria}
                    type="text"
                    inputMode="decimal"
                    placeholder={
                      academic.twelfthUnit === 'percentage' ? 'e.g., 88.6' : 'e.g., 9.0'
                    }
                    value={academic.twelfthMarks}
                    invalid={Boolean(getFieldError('academic.twelfthMarks'))}
                    onChange={(e) => updateAcademic('twelfthMarks', e.target.value)}
                    onBlur={() => onFieldBlur('academic.twelfthMarks')}
                  />
                )}
              </Field>

              <Field id="academic-twelfthUnit" label="Marks Format">
                {(aria) => (
                  <Select
                    {...aria}
                    value={academic.twelfthUnit}
                    onChange={(e) => updateAcademic('twelfthUnit', e.target.value as MarkUnit)}
                  >
                    <option value="percentage">Percentage (%)</option>
                    <option value="cgpa">CGPA (10-pt)</option>
                  </Select>
                )}
              </Field>

              <Field id="academic-twelfthBoard" label="12th Board">
                {(aria) => (
                  <TextInput
                    {...aria}
                    type="text"
                    placeholder="Board name (e.g., CBSE)"
                    value={academic.twelfthBoard}
                    onChange={(e) => updateAcademic('twelfthBoard', e.target.value)}
                  />
                )}
              </Field>
            </div>

            <div className={styles.grid2}>
              <Field
                id="academic-twelfthYear"
                label="12th Passing Year"
                error={getFieldError('academic.twelfthYear')}
              >
                {(aria) => (
                  <TextInput
                    {...aria}
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    placeholder="e.g., 2023"
                    value={academic.twelfthYear}
                    invalid={Boolean(getFieldError('academic.twelfthYear'))}
                    onChange={(e) => updateAcademic('twelfthYear', e.target.value)}
                    onBlur={() => onFieldBlur('academic.twelfthYear')}
                  />
                )}
              </Field>

              <Field id="academic-twelfthSchoolName" label="12th School / Junior College Name">
                {(aria) => (
                  <TextInput
                    {...aria}
                    type="text"
                    placeholder="Full 12th school name"
                    value={academic.twelfthSchoolName}
                    onChange={(e) => updateAcademic('twelfthSchoolName', e.target.value)}
                  />
                )}
              </Field>
            </div>
          </>
        )}
      </fieldset>

      <fieldset className={styles.fieldset}>
        <legend className={styles.legend}>Diploma / Polytechnic</legend>

        <UnpursuedControl
          idPrefix="academic-diploma"
          checked={academic.diplomaNotApplicable}
          label="Did not pursue Diploma — fill fallback value on required Diploma fields"
          fallback={academic.diplomaFallback}
          onToggle={(checked) => updateAcademic('diplomaNotApplicable', checked)}
          onFallbackChange={(val) => updateAcademic('diplomaFallback', val)}
        />

        {academic.diplomaNotApplicable ? (
          <Callout tone="neutral">
            Diploma fields will fill <strong>{academic.diplomaFallback}</strong> when a form requires
            Diploma details.
          </Callout>
        ) : (
          <>
            <div className={styles.grid3}>
              <Field
                id="academic-diplomaMarks"
                label="Diploma Marks"
                hint={academic.diplomaUnit === 'percentage' ? 'Percentage (0–100)' : 'CGPA (0–10)'}
                error={getFieldError('academic.diplomaMarks')}
              >
                {(aria) => (
                  <TextInput
                    {...aria}
                    type="text"
                    inputMode="decimal"
                    placeholder={
                      academic.diplomaUnit === 'percentage' ? 'e.g., 85.0' : 'e.g., 8.5'
                    }
                    value={academic.diplomaMarks}
                    invalid={Boolean(getFieldError('academic.diplomaMarks'))}
                    onChange={(e) => updateAcademic('diplomaMarks', e.target.value)}
                    onBlur={() => onFieldBlur('academic.diplomaMarks')}
                  />
                )}
              </Field>

              <Field id="academic-diplomaUnit" label="Marks Format">
                {(aria) => (
                  <Select
                    {...aria}
                    value={academic.diplomaUnit}
                    onChange={(e) => updateAcademic('diplomaUnit', e.target.value as MarkUnit)}
                  >
                    <option value="percentage">Percentage (%)</option>
                    <option value="cgpa">CGPA (10-pt)</option>
                  </Select>
                )}
              </Field>

              <Field
                id="academic-diplomaYear"
                label="Diploma Passing Year"
                error={getFieldError('academic.diplomaYear')}
              >
                {(aria) => (
                  <TextInput
                    {...aria}
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    placeholder="e.g., 2024"
                    value={academic.diplomaYear}
                    invalid={Boolean(getFieldError('academic.diplomaYear'))}
                    onChange={(e) => updateAcademic('diplomaYear', e.target.value)}
                    onBlur={() => onFieldBlur('academic.diplomaYear')}
                  />
                )}
              </Field>
            </div>

            <div className={styles.grid2}>
              <Field id="academic-diplomaBranch" label="Diploma Branch">
                {(aria) => (
                  <TextInput
                    {...aria}
                    type="text"
                    placeholder="e.g., Computer Engineering"
                    value={academic.diplomaBranch}
                    onChange={(e) => updateAcademic('diplomaBranch', e.target.value)}
                  />
                )}
              </Field>

              <Field id="academic-diplomaInstitute" label="Polytechnic / Institute">
                {(aria) => (
                  <TextInput
                    {...aria}
                    type="text"
                    placeholder="Institute name"
                    value={academic.diplomaInstitute}
                    onChange={(e) => updateAcademic('diplomaInstitute', e.target.value)}
                  />
                )}
              </Field>
            </div>
          </>
        )}
      </fieldset>

      <fieldset className={styles.fieldset}>
        <legend className={styles.legend}>Post-Graduation (PG — MCA / M.Tech / etc.)</legend>

        <UnpursuedControl
          idPrefix="academic-pg"
          checked={academic.pgNotApplicable}
          label="Did not pursue Post-Graduation (PG) — fill fallback value on required PG fields"
          fallback={academic.pgFallback}
          onToggle={(checked) => updateAcademic('pgNotApplicable', checked)}
          onFallbackChange={(val) => updateAcademic('pgFallback', val)}
        />

        {academic.pgNotApplicable ? (
          <Callout tone="neutral">
            Post-Graduation fields will fill <strong>{academic.pgFallback}</strong> when a form
            requires PG / MCA / M.Tech details.
          </Callout>
        ) : (
          <>
            <div className={styles.grid3}>
              <Field id="academic-pgDegree" label="PG Degree" hint="e.g., M.Tech, MCA, MBA">
                {(aria) => (
                  <TextInput
                    {...aria}
                    type="text"
                    placeholder="e.g., MCA / M.Tech"
                    value={academic.pgDegree}
                    onChange={(e) => updateAcademic('pgDegree', e.target.value)}
                  />
                )}
              </Field>

              <Field id="academic-pgBranch" label="PG Specialization">
                {(aria) => (
                  <TextInput
                    {...aria}
                    type="text"
                    placeholder="Specialization"
                    value={academic.pgBranch}
                    onChange={(e) => updateAcademic('pgBranch', e.target.value)}
                  />
                )}
              </Field>

              <Field
                id="academic-pgPassingYear"
                label="PG Passing Year"
                error={getFieldError('academic.pgPassingYear')}
              >
                {(aria) => (
                  <TextInput
                    {...aria}
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    placeholder="e.g., 2028"
                    value={academic.pgPassingYear}
                    invalid={Boolean(getFieldError('academic.pgPassingYear'))}
                    onChange={(e) => updateAcademic('pgPassingYear', e.target.value)}
                    onBlur={() => onFieldBlur('academic.pgPassingYear')}
                  />
                )}
              </Field>
            </div>

            <div className={styles.grid3}>
              <Field id="academic-pgCollege" label="PG College / University">
                {(aria) => (
                  <TextInput
                    {...aria}
                    type="text"
                    placeholder="College name"
                    value={academic.pgCollege}
                    onChange={(e) => updateAcademic('pgCollege', e.target.value)}
                  />
                )}
              </Field>

              <Field
                id="academic-pgCgpa"
                label="PG CGPA / Score"
                error={getFieldError('academic.pgCgpa')}
              >
                {(aria) => (
                  <TextInput
                    {...aria}
                    type="text"
                    inputMode="decimal"
                    placeholder="e.g., 8.6"
                    value={academic.pgCgpa}
                    invalid={Boolean(getFieldError('academic.pgCgpa'))}
                    onChange={(e) => updateAcademic('pgCgpa', e.target.value)}
                    onBlur={() => onFieldBlur('academic.pgCgpa')}
                  />
                )}
              </Field>

              <Field id="academic-pgCgpaScale" label="PG CGPA Scale">
                {(aria) => (
                  <Select
                    {...aria}
                    value={academic.pgCgpaScale}
                    onChange={(e) => updateAcademic('pgCgpaScale', e.target.value as CgpaScale)}
                  >
                    <option value="10">Out of 10</option>
                    <option value="4">Out of 4</option>
                  </Select>
                )}
              </Field>
            </div>
          </>
        )}
      </fieldset>
    </section>
  );
}
