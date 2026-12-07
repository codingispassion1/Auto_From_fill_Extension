import type { StudentProfile } from '../../../shared/types/profile';
import {
  formatSkillsList,
  mergeUniqueSkills,
  parseSkillsInput,
} from '../../../shared/utils/formatters';
import { Button, Callout, EmptyState, Field, TextInput } from '../../components/Primitives';
import styles from './Sections.module.css';

interface SkillsSectionProps {
  profile: StudentProfile;
  pendingInput: string;
  onPendingInputChange: (value: string) => void;
  onChange: (updater: (prev: StudentProfile) => StudentProfile) => void;
  hasUnsavedSkillChanges: boolean;
}

export function SkillsSection({
  profile,
  pendingInput,
  onPendingInputChange,
  onChange,
  hasUnsavedSkillChanges,
}: SkillsSectionProps) {
  const commitSkills = (rawText: string) => {
    const incoming = parseSkillsInput(rawText);
    if (incoming.length === 0) return;

    onChange((prev) => ({
      ...prev,
      skills: mergeUniqueSkills(prev.skills, incoming),
    }));
    onPendingInputChange('');
  };

  const handleInputChange = (value: string) => {
    if (/[,\n;]/.test(value)) {
      const endsWithSeparator = /[,\n;]\s*$/.test(value);
      const parts = value.split(/[,;\n]+/);
      const completedText = endsWithSeparator ? value : parts.slice(0, -1).join(',');
      const trailing = endsWithSeparator ? '' : (parts[parts.length - 1] ?? '').trimStart();

      const incoming = parseSkillsInput(completedText);
      if (incoming.length > 0) {
        onChange((prev) => ({
          ...prev,
          skills: mergeUniqueSkills(prev.skills, incoming),
        }));
      }
      onPendingInputChange(trailing);
      return;
    }

    onPendingInputChange(value);
  };

  const removeSkill = (target: string) => {
    onChange((prev) => ({
      ...prev,
      skills: prev.skills.filter((s) => s !== target),
    }));
  };

  const formattedPreview = formatSkillsList(profile.skills);

  return (
    <section className={styles.panel} aria-labelledby="skills-heading">
      <div className={styles.sectionHeader}>
        <div>
          <h2 id="skills-heading" className={styles.sectionTitle}>
            Technical Skills
          </h2>
          <p className={styles.sectionDesc}>
            Add programming languages, frameworks, databases, and tools. Type a comma or press
            Enter after each skill, or click Save Changes directly.
          </p>
        </div>
      </div>

      <Field
        id="skills-input"
        label="Add Skills"
        requiredForAutofill
        hint="Type a skill and press Enter or comma, paste a list, or click Add"
      >
        {(aria) => (
          <div className={styles.skillInputRow}>
            <TextInput
              {...aria}
              type="text"
              placeholder="e.g., Java, TypeScript, React, SQL"
              value={pendingInput}
              onChange={(e) => handleInputChange(e.target.value)}
              onPaste={(e) => {
                const pasted = e.clipboardData.getData('text');
                if (/[,\n;]/.test(pasted)) {
                  e.preventDefault();
                  commitSkills(`${pendingInput} ${pasted}`);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  commitSkills(pendingInput);
                }
              }}
            />
            <Button
              variant="primary"
              disabled={!pendingInput.trim()}
              onClick={() => commitSkills(pendingInput)}
            >
              Add
            </Button>
          </div>
        )}
      </Field>

      {hasUnsavedSkillChanges && (
        <Callout tone="warning">
          Unsaved skill changes ready — click <strong>Save Changes</strong> in the top bar to save
          them to your profile.
        </Callout>
      )}

      {profile.skills.length === 0 ? (
        <EmptyState
          title="No technical skills added yet"
          description="Add your core programming languages, frameworks, and tools so forms asking for skills can be populated automatically."
        />
      ) : (
        <>
          <ul className={styles.chipList} aria-label="Saved technical skills">
            {profile.skills.map((skill) => (
              <li key={skill} className={styles.chip}>
                <span>{skill}</span>
                <button
                  type="button"
                  className={styles.chipRemove}
                  aria-label={`Remove ${skill}`}
                  onClick={() => removeSkill(skill)}
                >
                  &times;
                </button>
              </li>
            ))}
          </ul>

          <div>
            <span className={styles.previewLabel}>Plain-text form output preview</span>
            <div className={styles.previewBox}>{formattedPreview}</div>
          </div>
        </>
      )}
    </section>
  );
}
