import type { ProjectEntry } from '../../../shared/types/profile';
import { createEntryId, formatProjectsSummary } from '../../../shared/utils/formatters';
import { Button, EmptyState, Field, TextArea, TextInput } from '../../components/Primitives';
import type { FormSectionProps } from './PersonalSection';
import styles from './Sections.module.css';

export function ProjectsSection({
  profile,
  onChange,
  getFieldError,
  onFieldBlur,
}: FormSectionProps) {
  const { projects } = profile;

  const addProject = () => {
    const nextIndex = projects.length;
    const newEntry: ProjectEntry = {
      id: createEntryId('proj'),
      title: '',
      techStack: '',
      url: '',
      description: '',
    };
    onChange((prev) => ({
      ...prev,
      projects: [...prev.projects, newEntry],
    }));
    requestAnimationFrame(() => {
      const titleInput = document.getElementById(`project-${nextIndex}-title`);
      titleInput?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      titleInput?.focus();
    });
  };

  const updateProject = (index: number, patch: Partial<ProjectEntry>) => {
    onChange((prev) => ({
      ...prev,
      projects: prev.projects.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    }));
  };

  const removeProject = (index: number) => {
    onChange((prev) => ({
      ...prev,
      projects: prev.projects.filter((_, i) => i !== index),
    }));
  };

  const moveProject = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= projects.length) return;
    onChange((prev) => {
      const next = [...prev.projects];
      const currentItem = next[index];
      const swapItem = next[target];
      if (!currentItem || !swapItem) return prev;
      next[index] = swapItem;
      next[target] = currentItem;
      return { ...prev, projects: next };
    });
  };

  const summaryPreview = formatProjectsSummary(projects);

  return (
    <section className={styles.panel} aria-labelledby="projects-heading">
      <div className={styles.sectionHeader}>
        <div>
          <h2 id="projects-heading" className={styles.sectionTitle}>
            Projects
          </h2>
          <p className={styles.sectionDesc}>
            Add as many projects as you need (no minimum or maximum limit; 2–3 concise projects
            work well for most forms). Each added card needs a title.
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={addProject}>
          Add Project
        </Button>
      </div>

      {projects.length === 0 ? (
        <EmptyState
          title="No projects added yet"
          description="Add your academic or personal software projects so CampusFill can format them cleanly for registration prompts."
          action={
            <Button variant="primary" onClick={addProject}>
              Add First Project
            </Button>
          }
        />
      ) : (
        <div className={styles.itemList}>
          {projects.map((project, index) => (
            <div key={project.id} className={styles.itemCard}>
              <div className={styles.itemCardHeader}>
                <h3 className={styles.itemCardTitle}>Project {index + 1}</h3>
                <div className={styles.itemCardActions}>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={index === 0}
                    aria-label={`Move Project ${index + 1} up`}
                    onClick={() => moveProject(index, -1)}
                  >
                    Up
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={index === projects.length - 1}
                    aria-label={`Move Project ${index + 1} down`}
                    onClick={() => moveProject(index, 1)}
                  >
                    Down
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Remove Project ${index + 1}`}
                    onClick={() => removeProject(index)}
                  >
                    Remove
                  </Button>
                </div>
              </div>

              <div className={styles.grid2}>
                <Field
                  id={`project-${index}-title`}
                  label="Project Title"
                  requiredForAutofill
                  error={getFieldError(`projects.${index}.title`)}
                >
                  {(aria) => (
                    <TextInput
                      {...aria}
                      type="text"
                      placeholder="Project name"
                      value={project.title}
                      invalid={Boolean(getFieldError(`projects.${index}.title`))}
                      onChange={(e) => updateProject(index, { title: e.target.value })}
                      onBlur={() => onFieldBlur(`projects.${index}.title`)}
                    />
                  )}
                </Field>

                <Field id={`project-${index}-tech`} label="Tech Stack">
                  {(aria) => (
                    <TextInput
                      {...aria}
                      type="text"
                      placeholder="e.g., React, Node.js, PostgreSQL"
                      value={project.techStack}
                      onChange={(e) => updateProject(index, { techStack: e.target.value })}
                    />
                  )}
                </Field>
              </div>

              <Field
                id={`project-${index}-url`}
                label="Repository or Live URL"
                error={getFieldError(`projects.${index}.url`)}
              >
                {(aria) => (
                  <TextInput
                    {...aria}
                    type="url"
                    autoCapitalize="none"
                    spellCheck={false}
                    placeholder="https://github.com/..."
                    value={project.url}
                    invalid={Boolean(getFieldError(`projects.${index}.url`))}
                    onChange={(e) => updateProject(index, { url: e.target.value })}
                    onBlur={() => onFieldBlur(`projects.${index}.url`)}
                  />
                )}
              </Field>

              <Field
                id={`project-${index}-description`}
                label="Concise Summary"
                hint="1–2 lines describing what you built and its impact"
              >
                {(aria) => (
                  <TextArea
                    {...aria}
                    placeholder="Brief description of features, architecture, or outcome"
                    value={project.description}
                    onChange={(e) => updateProject(index, { description: e.target.value })}
                  />
                )}
              </Field>
            </div>
          ))}
        </div>
      )}

      {summaryPreview && (
        <div>
          <span className={styles.previewLabel}>Combined project textarea preview</span>
          <div className={styles.previewBox}>{summaryPreview}</div>
        </div>
      )}
    </section>
  );
}
