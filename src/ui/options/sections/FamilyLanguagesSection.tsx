import type {
  AgreementChoice,
  AgreementPreferences,
  FamilyDetails,
  LanguageCompetency,
} from '../../../shared/types/profile';
import { createEntryId } from '../../../shared/utils/formatters';
import { Button, EmptyState, Field, Select, TextInput } from '../../components/Primitives';
import type { FormSectionProps } from './PersonalSection';
import styles from './Sections.module.css';

const COMMON_LANGUAGES = [
  'English',
  'Hindi',
  'Bengali',
  'Odia',
  'Telugu',
  'Gujarati',
  'Marathi',
  'Tamil',
  'Kannada',
] as const;

export function FamilyLanguagesSection({
  profile,
  onChange,
  getFieldError,
  onFieldBlur,
}: FormSectionProps) {
  const { family, languages, agreements, preferences } = profile;

  const updateFamily = <K extends keyof FamilyDetails>(key: K, value: string) => {
    onChange((prev) => ({
      ...prev,
      family: {
        ...prev.family,
        [key]: value,
      },
    }));
  };

  const updateAgreement = <K extends keyof AgreementPreferences>(
    key: K,
    value: AgreementPreferences[K]
  ) => {
    onChange((prev) => ({
      ...prev,
      agreements: {
        ...prev.agreements,
        [key]: value,
      },
    }));
  };

  const addLanguage = (presetName = '') => {
    const trimmedPreset = presetName.trim();
    if (
      trimmedPreset &&
      languages.some((l) => l.name.trim().toLowerCase() === trimmedPreset.toLowerCase())
    ) {
      return;
    }

    const nextIndex = languages.length;
    const entry: LanguageCompetency = {
      id: createEntryId('lang'),
      name: trimmedPreset,
      read: true,
      write: true,
      speak: true,
    };

    onChange((prev) => ({
      ...prev,
      languages: [...prev.languages, entry],
    }));

    if (!trimmedPreset) {
      requestAnimationFrame(() => {
        const input = document.getElementById(`languages-${nextIndex}-name`);
        input?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        input?.focus();
      });
    }
  };

  const updateLanguage = (index: number, patch: Partial<LanguageCompetency>) => {
    onChange((prev) => ({
      ...prev,
      languages: prev.languages.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    }));
  };

  const removeLanguage = (index: number) => {
    onChange((prev) => ({
      ...prev,
      languages: prev.languages.filter((_, i) => i !== index),
    }));
  };

  const existingLangNames = new Set(languages.map((l) => l.name.trim().toLowerCase()));
  const availablePresets = COMMON_LANGUAGES.filter(
    (name) => !existingLangNames.has(name.toLowerCase())
  );

  return (
    <section className={styles.panel} aria-labelledby="family-heading">
      <div className={styles.sectionHeader}>
        <div>
          <h2 id="family-heading" className={styles.sectionTitle}>
            Family, Languages &amp; Consent
          </h2>
          <p className={styles.sectionDesc}>
            Optional parent details, monthly family income, language competencies, and standard
            placement agreement answers. All items stay blank unless you choose to save them.
          </p>
        </div>
      </div>

      <fieldset className={styles.fieldset}>
        <legend className={styles.legend}>Parent Details &amp; Family Income</legend>
        <div className={styles.grid2}>
          <Field id="family-fatherName" label="Father's Name">
            {(aria) => (
              <TextInput
                {...aria}
                type="text"
                placeholder="Father's full name"
                value={family.fatherName}
                onChange={(e) => updateFamily('fatherName', e.target.value)}
              />
            )}
          </Field>

          <Field
            id="family-fatherOccupation"
            label="Father's Occupation / Service Details"
            hint="e.g., Business, Farmer, Government Service, Teacher"
          >
            {(aria) => (
              <TextInput
                {...aria}
                type="text"
                placeholder="Occupation or service details"
                value={family.fatherOccupation}
                onChange={(e) => updateFamily('fatherOccupation', e.target.value)}
              />
            )}
          </Field>

          <Field id="family-motherName" label="Mother's Name">
            {(aria) => (
              <TextInput
                {...aria}
                type="text"
                placeholder="Mother's full name"
                value={family.motherName}
                onChange={(e) => updateFamily('motherName', e.target.value)}
              />
            )}
          </Field>

          <Field
            id="family-motherOccupation"
            label="Mother's Occupation / Service Details"
            hint="e.g., Homemaker, Teacher, Business"
          >
            {(aria) => (
              <TextInput
                {...aria}
                type="text"
                placeholder="Occupation or service details"
                value={family.motherOccupation}
                onChange={(e) => updateFamily('motherOccupation', e.target.value)}
              />
            )}
          </Field>
        </div>

        <div className={styles.grid2}>
          <Field
            id="family-monthlyIncome"
            label="Gross Monthly Family Income (Rs.)"
            hint="Used to auto-pick salary/income bracket radio buttons (e.g., 25000)"
            error={getFieldError('family.monthlyIncome')}
          >
            {(aria) => (
              <TextInput
                {...aria}
                type="text"
                inputMode="numeric"
                placeholder="e.g., 25000"
                value={family.monthlyIncome}
                invalid={Boolean(getFieldError('family.monthlyIncome'))}
                onChange={(e) => updateFamily('monthlyIncome', e.target.value)}
                onBlur={() => onFieldBlur('family.monthlyIncome')}
              />
            )}
          </Field>
        </div>
      </fieldset>

      <fieldset className={styles.fieldset}>
        <legend className={styles.legend}>Language Competencies</legend>
        <div className={styles.sectionHeader} style={{ borderBottom: 'none', paddingBottom: 0 }}>
          <p className={styles.sectionDesc}>
            Add languages you can Read, Write, or Speak for checkbox grid questions.
          </p>
          <Button size="sm" variant="primary" onClick={() => addLanguage('')}>
            Add Language
          </Button>
        </div>

        {availablePresets.length > 0 && (
          <div className={styles.actionRow} aria-label="Quick add common languages">
            {availablePresets.map((lang) => (
              <Button key={lang} size="sm" onClick={() => addLanguage(lang)}>
                + {lang}
              </Button>
            ))}
          </div>
        )}

        {languages.length === 0 ? (
          <EmptyState
            title="No languages added yet"
            description="Click any language above or choose Add Language to save Read / Write / Speak proficiencies."
          />
        ) : (
          <div className={styles.itemList}>
            {languages.map((lang, idx) => (
              <div key={lang.id} className={styles.itemCard}>
                <div className={styles.itemCardHeader}>
                  <span className={styles.itemCardTitle}>
                    {lang.name.trim() || `Language ${idx + 1}`}
                  </span>
                  <Button size="sm" onClick={() => removeLanguage(idx)}>
                    Remove
                  </Button>
                </div>

                <div className={styles.grid2}>
                  <Field
                    id={`languages-${idx}-name`}
                    label="Language Name"
                    error={getFieldError(`languages.${idx}.name`)}
                  >
                    {(aria) => (
                      <TextInput
                        {...aria}
                        type="text"
                        placeholder="e.g., English"
                        value={lang.name}
                        invalid={Boolean(getFieldError(`languages.${idx}.name`))}
                        onChange={(e) => updateLanguage(idx, { name: e.target.value })}
                        onBlur={() => onFieldBlur(`languages.${idx}.name`)}
                      />
                    )}
                  </Field>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', justifyContent: 'center' }}>
                    <span className={styles.previewLabel} style={{ marginBottom: 0 }}>
                      Competencies
                    </span>
                    <div className={styles.radioRow}>
                      <label className={styles.radioLabel}>
                        <input
                          type="checkbox"
                          checked={lang.read}
                          onChange={(e) => updateLanguage(idx, { read: e.target.checked })}
                        />
                        <span>Read</span>
                      </label>
                      <label className={styles.radioLabel}>
                        <input
                          type="checkbox"
                          checked={lang.write}
                          onChange={(e) => updateLanguage(idx, { write: e.target.checked })}
                        />
                        <span>Write</span>
                      </label>
                      <label className={styles.radioLabel}>
                        <input
                          type="checkbox"
                          checked={lang.speak}
                          onChange={(e) => updateLanguage(idx, { speak: e.target.checked })}
                        />
                        <span>Speak</span>
                      </label>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        <label className={styles.checkboxLabel}>
          <input
            type="checkbox"
            checked={preferences.markUnknownLanguagesDontKnow}
            onChange={(e) =>
              onChange((prev) => ({
                ...prev,
                preferences: {
                  ...prev.preferences,
                  markUnknownLanguagesDontKnow: e.target.checked,
                },
              }))
            }
          />
          <span>
            For unlisted languages in form grids (such as Bengali, Oriya, Telugu, Gujarati),
            automatically tick &ldquo;Don&apos;t Know&rdquo; when available so per-row validation passes
          </span>
        </label>
      </fieldset>

      <fieldset className={styles.fieldset}>
        <legend className={styles.legend}>Relocation, Joining Terms &amp; Declarations</legend>
        <p className={styles.sectionDesc}>
          Choose your default answer for common placement consent questions. Leave as &ldquo;Leave
          blank&rdquo; if you prefer to review and select manually on each drive.
        </p>

        <div className={styles.grid3}>
          <Field
            id="agreements-willingToRelocate"
            label="Job Location / PAN India Relocation"
            hint='Questions asking "PAN India / anywhere in India — Do you agree?"'
          >
            {(aria) => (
              <Select
                {...aria}
                value={agreements.willingToRelocate}
                onChange={(e) =>
                  updateAgreement('willingToRelocate', e.target.value as AgreementChoice)
                }
              >
                <option value="">Leave blank (ask every time)</option>
                <option value="Yes">Yes</option>
                <option value="No">No</option>
              </Select>
            )}
          </Field>

          <Field
            id="agreements-agreeToCompanyTerms"
            label="Joining &amp; Mandatory Equipment Terms"
            hint='Prompts like "Joining / Android smartphone — Do you agree?"'
          >
            {(aria) => (
              <Select
                {...aria}
                value={agreements.agreeToCompanyTerms}
                onChange={(e) =>
                  updateAgreement('agreeToCompanyTerms', e.target.value as AgreementChoice)
                }
              >
                <option value="">Leave blank (ask every time)</option>
                <option value="Yes">Yes</option>
                <option value="No">No</option>
              </Select>
            )}
          </Field>

          <Field
            id="agreements-confirmDeclaration"
            label="Self-Declaration Confirmation"
            hint='Prompts like "I hereby declare information provided is correct"'
          >
            {(aria) => (
              <Select
                {...aria}
                value={agreements.confirmDeclaration}
                onChange={(e) =>
                  updateAgreement('confirmDeclaration', e.target.value as AgreementChoice)
                }
              >
                <option value="">Leave blank (ask every time)</option>
                <option value="Yes">Yes</option>
                <option value="No">No</option>
              </Select>
            )}
          </Field>
        </div>

        <div className={styles.grid3}>
          <Field
            id="agreements-willingToSignBond"
            label="Service Agreement / Bond"
            hint='Prompts like "Willing to sign a 1–2 year bond?"'
          >
            {(aria) => (
              <Select
                {...aria}
                value={agreements.willingToSignBond}
                onChange={(e) =>
                  updateAgreement('willingToSignBond', e.target.value as AgreementChoice)
                }
              >
                <option value="">Leave blank (ask every time)</option>
                <option value="Yes">Yes</option>
                <option value="No">No</option>
              </Select>
            )}
          </Field>

          <Field
            id="agreements-willingNightShifts"
            label="Rotational / Night Shifts"
            hint='Questions asking "Open to night or rotational shifts?"'
          >
            {(aria) => (
              <Select
                {...aria}
                value={agreements.willingNightShifts}
                onChange={(e) =>
                  updateAgreement('willingNightShifts', e.target.value as AgreementChoice)
                }
              >
                <option value="">Leave blank (ask every time)</option>
                <option value="Yes">Yes</option>
                <option value="No">No</option>
              </Select>
            )}
          </Field>

          <Field
            id="agreements-hasLaptopAndInternet"
            label="Laptop / Smartphone Availability"
            hint='Questions asking "Do you own a laptop with broadband?"'
          >
            {(aria) => (
              <Select
                {...aria}
                value={agreements.hasLaptopAndInternet}
                onChange={(e) =>
                  updateAgreement('hasLaptopAndInternet', e.target.value as AgreementChoice)
                }
              >
                <option value="">Leave blank (ask every time)</option>
                <option value="Yes">Yes</option>
                <option value="No">No</option>
              </Select>
            )}
          </Field>
        </div>

        <div className={styles.grid3}>
          <Field
            id="agreements-hasValidPassport"
            label="Valid Passport Available?"
            hint="Yes/No availability only (Passport Number stays excluded)"
          >
            {(aria) => (
              <Select
                {...aria}
                value={agreements.hasValidPassport}
                onChange={(e) =>
                  updateAgreement('hasValidPassport', e.target.value as AgreementChoice)
                }
              >
                <option value="">Leave blank (ask every time)</option>
                <option value="Yes">Yes</option>
                <option value="No">No</option>
              </Select>
            )}
          </Field>

          <Field
            id="agreements-preferredWorkLocations"
            label="Preferred Work Locations"
            hint="Comma-separated cities or Anywhere in India"
          >
            {(aria) => (
              <TextInput
                {...aria}
                type="text"
                placeholder="e.g., Kolkata, Bengaluru, Anywhere in India"
                value={agreements.preferredWorkLocations}
                onChange={(e) => updateAgreement('preferredWorkLocations', e.target.value)}
              />
            )}
          </Field>

          <Field
            id="agreements-preferredJobRoles"
            label="Preferred Job Role(s)"
            hint="Target roles / profiles when a form asks preference"
          >
            {(aria) => (
              <TextInput
                {...aria}
                type="text"
                placeholder="e.g., Software Engineer, Full Stack Developer"
                value={agreements.preferredJobRoles}
                onChange={(e) => updateAgreement('preferredJobRoles', e.target.value)}
              />
            )}
          </Field>
        </div>
      </fieldset>
    </section>
  );
}
