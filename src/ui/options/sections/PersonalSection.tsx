import type { StudentProfile } from '../../../shared/types/profile';
import { splitFullName } from '../../../shared/utils/formatters';
import { Field, Select, TextInput } from '../../components/Primitives';
import styles from './Sections.module.css';

export interface FormSectionProps {
  profile: StudentProfile;
  onChange: (updater: (prev: StudentProfile) => StudentProfile) => void;
  getFieldError: (fieldKey: string) => string | undefined;
  onFieldBlur: (fieldKey: string) => void;
}

export function PersonalSection({
  profile,
  onChange,
  getFieldError,
  onFieldBlur,
}: FormSectionProps) {
  const { personal, preferences } = profile;
  const splitPreview = splitFullName(
    personal.fullName,
    personal.firstNameOverride,
    personal.lastNameOverride
  );

  const updatePersonal = <K extends keyof StudentProfile['personal']>(
    key: K,
    value: StudentProfile['personal'][K]
  ) => {
    onChange((prev) => ({
      ...prev,
      personal: {
        ...prev.personal,
        [key]: value,
      },
    }));
  };

  return (
    <section className={styles.panel} aria-labelledby="personal-heading">
      <div className={styles.sectionHeader}>
        <div>
          <h2 id="personal-heading" className={styles.sectionTitle}>
            Personal Details
          </h2>
          <p className={styles.sectionDesc}>
            Identity, contact numbers, and developer links used across registration forms.
          </p>
        </div>
      </div>

      <Field
        id="personal-fullName"
        label="Full Name"
        requiredForAutofill
        hint={
          personal.fullName.trim()
            ? `Name split preview: First "${splitPreview.firstName || '—'}", Last "${splitPreview.lastName || '—'}"`
            : 'As it appears on your college records and resume'
        }
        error={getFieldError('personal.fullName')}
      >
        {(aria) => (
          <TextInput
            {...aria}
            type="text"
            autoComplete="name"
            placeholder="Your full name"
            value={personal.fullName}
            invalid={Boolean(getFieldError('personal.fullName'))}
            onChange={(e) => updatePersonal('fullName', e.target.value)}
            onBlur={() => onFieldBlur('personal.fullName')}
          />
        )}
      </Field>

      <details className={styles.detailsBox}>
        <summary className={styles.detailsSummary}>
          Optional: Override First / Last Name split
        </summary>
        <div className={styles.detailsContent}>
          <Field
            id="personal-firstNameOverride"
            label="First Name Override"
            hint="Leave blank to derive from Full Name"
          >
            {(aria) => (
              <TextInput
                {...aria}
                type="text"
                autoComplete="given-name"
                value={personal.firstNameOverride}
                onChange={(e) => updatePersonal('firstNameOverride', e.target.value)}
              />
            )}
          </Field>
          <Field
            id="personal-lastNameOverride"
            label="Last Name Override"
            hint="Leave blank to derive from Full Name"
          >
            {(aria) => (
              <TextInput
                {...aria}
                type="text"
                autoComplete="family-name"
                value={personal.lastNameOverride}
                onChange={(e) => updatePersonal('lastNameOverride', e.target.value)}
              />
            )}
          </Field>
        </div>
      </details>

      <div className={styles.grid3}>
        <Field
          id="personal-dateOfBirth"
          label="Date of Birth"
          hint="Used for placement forms asking DOB"
          error={getFieldError('personal.dateOfBirth')}
        >
          {(aria) => (
            <TextInput
              {...aria}
              type="date"
              autoComplete="bday"
              value={personal.dateOfBirth}
              invalid={Boolean(getFieldError('personal.dateOfBirth'))}
              onChange={(e) => updatePersonal('dateOfBirth', e.target.value)}
              onBlur={() => onFieldBlur('personal.dateOfBirth')}
            />
          )}
        </Field>

        <Field
          id="personal-gender"
          label="Gender"
          hint="Auto-selects Male / Female options when asked"
        >
          {(aria) => (
            <Select
              {...aria}
              value={personal.gender}
              onChange={(e) => updatePersonal('gender', e.target.value)}
            >
              <option value="">Select gender...</option>
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Non-binary">Non-binary</option>
              <option value="Other">Other</option>
              <option value="Prefer not to say">Prefer not to say</option>
            </Select>
          )}
        </Field>

        <Field
          id="personal-nationality"
          label="Nationality"
          hint="e.g., Indian"
        >
          {(aria) => (
            <TextInput
              {...aria}
              type="text"
              placeholder="e.g., Indian"
              value={personal.nationality}
              onChange={(e) => updatePersonal('nationality', e.target.value)}
            />
          )}
        </Field>
      </div>

      <div className={styles.grid2}>
        <Field
          id="personal-email"
          label="Personal Email"
          requiredForAutofill
          hint="Format: name@example.com"
          error={getFieldError('personal.email')}
        >
          {(aria) => (
            <TextInput
              {...aria}
              type="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="name@example.com"
              value={personal.email}
              invalid={Boolean(getFieldError('personal.email'))}
              onChange={(e) => updatePersonal('email', e.target.value)}
              onBlur={() => onFieldBlur('personal.email')}
            />
          )}
        </Field>

        <Field
          id="personal-collegeEmail"
          label="College / Institute Email"
          hint="Optional if forms ask for official student ID email"
          error={getFieldError('personal.collegeEmail')}
        >
          {(aria) => (
            <TextInput
              {...aria}
              type="email"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="student@college.edu"
              value={personal.collegeEmail}
              invalid={Boolean(getFieldError('personal.collegeEmail'))}
              onChange={(e) => updatePersonal('collegeEmail', e.target.value)}
              onBlur={() => onFieldBlur('personal.collegeEmail')}
            />
          )}
        </Field>
      </div>

      <fieldset className={styles.fieldset}>
        <legend className={styles.legend}>Default Email When Form Asks Simply for &ldquo;Email&rdquo;</legend>
        <div className={styles.radioRow}>
          <label className={styles.radioLabel}>
            <input
              type="radio"
              name="preferredEmail"
              value="personal"
              checked={preferences.preferredEmail === 'personal'}
              onChange={() =>
                onChange((prev) => ({
                  ...prev,
                  preferences: { ...prev.preferences, preferredEmail: 'personal' },
                }))
              }
            />
            <span>Personal Email (fallback to College if blank)</span>
          </label>
          <label className={styles.radioLabel}>
            <input
              type="radio"
              name="preferredEmail"
              value="college"
              checked={preferences.preferredEmail === 'college'}
              onChange={() =>
                onChange((prev) => ({
                  ...prev,
                  preferences: { ...prev.preferences, preferredEmail: 'college' },
                }))
              }
            />
            <span>College Email (fallback to Personal if blank)</span>
          </label>
        </div>
      </fieldset>

      <div className={styles.grid2}>
        <div className={styles.phoneRow}>
          <Field
            id="personal-countryCode"
            label="Code"
            hint="e.g., +91"
            error={getFieldError('personal.countryCode')}
          >
            {(aria) => (
              <TextInput
                {...aria}
                type="text"
                inputMode="tel"
                maxLength={6}
                placeholder="+91"
                value={personal.countryCode}
                invalid={Boolean(getFieldError('personal.countryCode'))}
                onChange={(e) => updatePersonal('countryCode', e.target.value)}
                onBlur={() => onFieldBlur('personal.countryCode')}
              />
            )}
          </Field>

          <Field
            id="personal-phone"
            label="Phone Number"
            requiredForAutofill
            hint="7 to 15 digits without country code"
            error={getFieldError('personal.phone')}
          >
            {(aria) => (
              <TextInput
                {...aria}
                type="tel"
                inputMode="tel"
                autoComplete="tel-national"
                placeholder="10-digit mobile number"
                value={personal.phone}
                invalid={Boolean(getFieldError('personal.phone'))}
                onChange={(e) => updatePersonal('phone', e.target.value)}
                onBlur={() => onFieldBlur('personal.phone')}
              />
            )}
          </Field>
        </div>

        <Field
          id="personal-rollNumber"
          label="Roll / University Registration No."
          hint="Common on campus placement drives"
        >
          {(aria) => (
            <TextInput
              {...aria}
              type="text"
              autoCapitalize="characters"
              spellCheck={false}
              placeholder="Optional enrollment or roll ID"
              value={personal.rollNumber}
              onChange={(e) => updatePersonal('rollNumber', e.target.value)}
            />
          )}
        </Field>
      </div>

      <div className={styles.grid2}>
        <Field
          id="personal-whatsappNumber"
          label="WhatsApp Number"
          hint={
            personal.whatsappSameAsPhone
              ? 'Uses your Phone Number above for WhatsApp fields'
              : '7 to 15 digits (optional if different from phone)'
          }
          error={personal.whatsappSameAsPhone ? undefined : getFieldError('personal.whatsappNumber')}
        >
          {(aria) => (
            <TextInput
              {...aria}
              type="tel"
              inputMode="tel"
              disabled={personal.whatsappSameAsPhone}
              placeholder={
                personal.whatsappSameAsPhone
                  ? personal.phone || 'Same as Phone Number'
                  : '10-digit WhatsApp number'
              }
              value={personal.whatsappSameAsPhone ? personal.phone : personal.whatsappNumber}
              invalid={
                !personal.whatsappSameAsPhone &&
                Boolean(getFieldError('personal.whatsappNumber'))
              }
              onChange={(e) => updatePersonal('whatsappNumber', e.target.value)}
              onBlur={() => onFieldBlur('personal.whatsappNumber')}
            />
          )}
        </Field>

        <div style={{ alignSelf: 'end', paddingBottom: '0.45rem' }}>
          <label className={styles.checkboxLabel}>
            <input
              type="checkbox"
              checked={personal.whatsappSameAsPhone}
              onChange={(e) => updatePersonal('whatsappSameAsPhone', e.target.checked)}
            />
            <span>WhatsApp number is same as Phone Number</span>
          </label>
        </div>
      </div>

      <fieldset className={styles.fieldset}>
        <legend className={styles.legend}>Aadhaar Details (Optional)</legend>
        <p className={styles.sectionDesc}>
          Optional — stored strictly on this device. Leave blank if you prefer entering Aadhaar
          manually on forms.
        </p>
        <div className={styles.grid2}>
          <Field
            id="personal-aadhaarName"
            label="Name as per Aadhaar Card"
            hint="Leave blank to fall back to your Full Name"
          >
            {(aria) => (
              <TextInput
                {...aria}
                type="text"
                placeholder="Name printed on Aadhaar"
                value={personal.aadhaarName}
                onChange={(e) => updatePersonal('aadhaarName', e.target.value)}
              />
            )}
          </Field>

          <Field
            id="personal-aadhaarNumber"
            label="Aadhaar Number"
            hint="12 digits (spaces optional)"
            error={getFieldError('personal.aadhaarNumber')}
          >
            {(aria) => (
              <TextInput
                {...aria}
                type="text"
                inputMode="numeric"
                maxLength={14}
                placeholder="12-digit Aadhaar number"
                value={personal.aadhaarNumber}
                invalid={Boolean(getFieldError('personal.aadhaarNumber'))}
                onChange={(e) => updatePersonal('aadhaarNumber', e.target.value)}
                onBlur={() => onFieldBlur('personal.aadhaarNumber')}
              />
            )}
          </Field>
        </div>
      </fieldset>

      <fieldset className={styles.fieldset}>
        <legend className={styles.legend}>Developer &amp; Profile Links</legend>
        <div className={styles.grid3}>
          <Field
            id="personal-linkedinUrl"
            label="LinkedIn URL"
            error={getFieldError('personal.linkedinUrl')}
          >
            {(aria) => (
              <TextInput
                {...aria}
                type="url"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="https://linkedin.com/in/..."
                value={personal.linkedinUrl}
                invalid={Boolean(getFieldError('personal.linkedinUrl'))}
                onChange={(e) => updatePersonal('linkedinUrl', e.target.value)}
                onBlur={() => onFieldBlur('personal.linkedinUrl')}
              />
            )}
          </Field>

          <Field
            id="personal-githubUrl"
            label="GitHub URL"
            error={getFieldError('personal.githubUrl')}
          >
            {(aria) => (
              <TextInput
                {...aria}
                type="url"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="https://github.com/..."
                value={personal.githubUrl}
                invalid={Boolean(getFieldError('personal.githubUrl'))}
                onChange={(e) => updatePersonal('githubUrl', e.target.value)}
                onBlur={() => onFieldBlur('personal.githubUrl')}
              />
            )}
          </Field>

          <Field
            id="personal-portfolioUrl"
            label="Portfolio / Website"
            error={getFieldError('personal.portfolioUrl')}
          >
            {(aria) => (
              <TextInput
                {...aria}
                type="url"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="https://..."
                value={personal.portfolioUrl}
                invalid={Boolean(getFieldError('personal.portfolioUrl'))}
                onChange={(e) => updatePersonal('portfolioUrl', e.target.value)}
                onBlur={() => onFieldBlur('personal.portfolioUrl')}
              />
            )}
          </Field>
        </div>

        <div className={styles.grid3}>
          <Field
            id="personal-leetcodeUrl"
            label="LeetCode URL"
            error={getFieldError('personal.leetcodeUrl')}
          >
            {(aria) => (
              <TextInput
                {...aria}
                type="url"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="https://leetcode.com/u/..."
                value={personal.leetcodeUrl}
                invalid={Boolean(getFieldError('personal.leetcodeUrl'))}
                onChange={(e) => updatePersonal('leetcodeUrl', e.target.value)}
                onBlur={() => onFieldBlur('personal.leetcodeUrl')}
              />
            )}
          </Field>

          <Field
            id="personal-hackerrankUrl"
            label="HackerRank URL"
            error={getFieldError('personal.hackerrankUrl')}
          >
            {(aria) => (
              <TextInput
                {...aria}
                type="url"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="https://hackerrank.com/profile/..."
                value={personal.hackerrankUrl}
                invalid={Boolean(getFieldError('personal.hackerrankUrl'))}
                onChange={(e) => updatePersonal('hackerrankUrl', e.target.value)}
                onBlur={() => onFieldBlur('personal.hackerrankUrl')}
              />
            )}
          </Field>

          <Field
            id="personal-codechefUrl"
            label="CodeChef URL"
            error={getFieldError('personal.codechefUrl')}
          >
            {(aria) => (
              <TextInput
                {...aria}
                type="url"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="https://codechef.com/users/..."
                value={personal.codechefUrl}
                invalid={Boolean(getFieldError('personal.codechefUrl'))}
                onChange={(e) => updatePersonal('codechefUrl', e.target.value)}
                onBlur={() => onFieldBlur('personal.codechefUrl')}
              />
            )}
          </Field>
        </div>
      </fieldset>
    </section>
  );
}
