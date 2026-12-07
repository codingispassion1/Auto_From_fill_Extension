import type { InternshipEntry } from '../../../shared/types/profile';
import { createEntryId, formatInternshipsSummary } from '../../../shared/utils/formatters';
import { Button, EmptyState, Field, TextArea, TextInput } from '../../components/Primitives';
import type { FormSectionProps } from './PersonalSection';
import styles from './Sections.module.css';

export function InternshipsSection({
  profile,
  onChange,
  getFieldError,
  onFieldBlur,
}: FormSectionProps) {
  const { internships, hasNoInternships } = profile;

  const addInternship = () => {
    const nextIndex = internships.length;
    const entry: InternshipEntry = {
      id: createEntryId('intern'),
      company: '',
      role: '',
      duration: '',
      description: '',
    };
    onChange((prev) => ({
      ...prev,
      hasNoInternships: false,
      internships: [...prev.internships, entry],
    }));
    requestAnimationFrame(() => {
      const companyInput = document.getElementById(`intern-${nextIndex}-company`);
      companyInput?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      companyInput?.focus();
    });
  };

  const updateInternship = (index: number, patch: Partial<InternshipEntry>) => {
    onChange((prev) => ({
      ...prev,
      internships: prev.internships.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    }));
  };

  const removeInternship = (index: number) => {
    onChange((prev) => ({
      ...prev,
      internships: prev.internships.filter((_, i) => i !== index),
    }));
  };

  const summaryPreview = formatInternshipsSummary(internships, hasNoInternships);

  return (
    <section className={styles.panel} aria-labelledby="internships-heading">
      <div className={styles.sectionHeader}>
        <div>
          <h2 id="internships-heading" className={styles.sectionTitle}>
            Internship Experience
          </h2>
          <p className={styles.sectionDesc}>
            Store prior internships or mark yourself as a fresher without prior experience.
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={addInternship}>
          Add Internship
        </Button>
      </div>

      <label className={styles.checkboxLabel}>
        <input
          type="checkbox"
          checked={hasNoInternships}
          onChange={(e) =>
            onChange((prev) => ({
              ...prev,
              hasNoInternships: e.target.checked,
            }))
          }
        />
        <span>I do not have prior internship experience (Fresher)</span>
      </label>

      {internships.length === 0 ? (
        <EmptyState
          title={
            hasNoInternships
              ? 'Marked as no prior internships'
              : 'No internship entries added yet'
          }
          description={
            hasNoInternships
              ? 'CampusFill will keep experience fields clear or note fresher status when prompted.'
              : 'Add any summer, winter, or part-time internships, or check the fresher option above.'
          }
          action={
            !hasNoInternships ? (
              <Button variant="primary" onClick={addInternship}>
                Add Internship
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className={styles.itemList}>
          {internships.map((item, index) => (
            <div key={item.id} className={styles.itemCard}>
              <div className={styles.itemCardHeader}>
                <h3 className={styles.itemCardTitle}>Internship {index + 1}</h3>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={`Remove Internship ${index + 1}`}
                  onClick={() => removeInternship(index)}
                >
                  Remove
                </Button>
              </div>

              <div className={styles.grid3}>
                <Field
                  id={`intern-${index}-company`}
                  label="Organization / Company"
                  requiredForAutofill
                  error={getFieldError(`internships.${index}.company`)}
                >
                  {(aria) => (
                    <TextInput
                      {...aria}
                      type="text"
                      placeholder="Company name"
                      value={item.company}
                      invalid={Boolean(getFieldError(`internships.${index}.company`))}
                      onChange={(e) => updateInternship(index, { company: e.target.value })}
                      onBlur={() => onFieldBlur(`internships.${index}.company`)}
                    />
                  )}
                </Field>

                <Field
                  id={`intern-${index}-role`}
                  label="Role"
                  requiredForAutofill
                  error={getFieldError(`internships.${index}.role`)}
                >
                  {(aria) => (
                    <TextInput
                      {...aria}
                      type="text"
                      placeholder="e.g., Software Engineering Intern"
                      value={item.role}
                      invalid={Boolean(getFieldError(`internships.${index}.role`))}
                      onChange={(e) => updateInternship(index, { role: e.target.value })}
                      onBlur={() => onFieldBlur(`internships.${index}.role`)}
                    />
                  )}
                </Field>

                <Field id={`intern-${index}-duration`} label="Duration">
                  {(aria) => (
                    <TextInput
                      {...aria}
                      type="text"
                      placeholder="e.g., May 2026 – Jul 2026"
                      value={item.duration}
                      onChange={(e) => updateInternship(index, { duration: e.target.value })}
                    />
                  )}
                </Field>
              </div>

              <Field id={`intern-${index}-description`} label="Key Work Summary">
                {(aria) => (
                  <TextArea
                    {...aria}
                    placeholder="Concise summary of tasks, tools used, and results"
                    value={item.description}
                    onChange={(e) => updateInternship(index, { description: e.target.value })}
                  />
                )}
              </Field>
            </div>
          ))}
        </div>
      )}

      {summaryPreview && (
        <div>
          <span className={styles.previewLabel}>Experience summary preview</span>
          <div className={styles.previewBox}>{summaryPreview}</div>
        </div>
      )}
    </section>
  );
}
