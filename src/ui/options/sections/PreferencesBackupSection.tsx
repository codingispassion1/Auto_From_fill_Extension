import { useRef, useState } from 'react';
import {
  DEFAULT_GEMINI_MODEL,
  DEFAULT_OPENAI_COMPAT_ENDPOINT,
  DEFAULT_OPENAI_COMPAT_MODEL,
  isLocalEndpointUrl,
} from '../../../shared/storage/aiConfigStorage';
import {
  parseProfileBackup,
  serializeProfileBackup,
  type BackupImportSummary,
} from '../../../shared/storage/backup';
import type { AiSettings } from '../../../shared/types/ai';
import type { StudentProfile } from '../../../shared/types/profile';
import {
  Button,
  Callout,
  ConfirmDialog,
  Field,
  Select,
  TextInput,
} from '../../components/Primitives';
import { requestAiConnectionTest } from '../../popup/services/aiBridge';
import styles from './Sections.module.css';

interface PreferencesBackupSectionProps {
  profile: StudentProfile;
  aiSettings: AiSettings;
  onChange: (updater: (prev: StudentProfile) => StudentProfile) => void;
  onChangeAiSettings: (updater: (prev: AiSettings) => AiSettings) => void;
  onSaveAiSettings: (nextSettings: AiSettings) => Promise<void>;
  onImportProfile: (imported: StudentProfile) => Promise<void>;
  onResetAllData: () => Promise<void>;
  onNotify: (message: string, tone?: 'success' | 'danger') => void;
}

interface PendingImport {
  fileName: string;
  profile: StudentProfile;
  summary: BackupImportSummary;
  warnings: string[];
}

export function PreferencesBackupSection({
  profile,
  aiSettings,
  onChange,
  onChangeAiSettings,
  onSaveAiSettings,
  onImportProfile,
  onResetAllData,
  onNotify,
}: PreferencesBackupSectionProps) {
  const importInputRef = useRef<HTMLInputElement>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [pendingImport, setPendingImport] = useState<PendingImport | null>(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [showApiKey, setShowApiKey] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiStatus, setAiStatus] = useState<{ tone: 'success' | 'danger'; message: string } | null>(
    null
  );

  const selectedPreset = (() => {
    if (aiSettings.provider === 'gemini') return 'gemini';
    const ep = aiSettings.customEndpointUrl.toLowerCase();
    if (ep.includes('api.openai.com')) return 'openai';
    if (ep.includes('localhost') || ep.includes('127.0.0.1')) return 'ollama';
    if (!ep || ep.includes('api.groq.com')) return 'groq';
    return 'custom';
  })();

  const applyAiPreset = (preset: string) => {
    setAiStatus(null);
    if (preset === 'gemini') {
      onChangeAiSettings((prev) => ({
        ...prev,
        provider: 'gemini',
        model: prev.provider === 'gemini' && prev.model ? prev.model : DEFAULT_GEMINI_MODEL,
        customEndpointUrl: '',
      }));
      return;
    }
    if (preset === 'groq') {
      onChangeAiSettings((prev) => ({
        ...prev,
        provider: 'openai_compatible',
        customEndpointUrl: DEFAULT_OPENAI_COMPAT_ENDPOINT,
        model: DEFAULT_OPENAI_COMPAT_MODEL,
      }));
      return;
    }
    if (preset === 'openai') {
      onChangeAiSettings((prev) => ({
        ...prev,
        provider: 'openai_compatible',
        customEndpointUrl: 'https://api.openai.com/v1/chat/completions',
        model: 'gpt-4o-mini',
      }));
      return;
    }
    if (preset === 'ollama') {
      onChangeAiSettings((prev) => ({
        ...prev,
        provider: 'openai_compatible',
        customEndpointUrl: 'http://127.0.0.1:11434/v1/chat/completions',
        model: 'llama3.2',
      }));
      return;
    }
    onChangeAiSettings((prev) => ({
      ...prev,
      provider: 'openai_compatible',
    }));
  };

  const handleSaveAndTestAi = async (shouldTest: boolean) => {
    setAiBusy(true);
    setAiStatus(null);
    try {
      await onSaveAiSettings(aiSettings);
      if (shouldTest) {
        const res = await requestAiConnectionTest(aiSettings);
        setAiStatus({ tone: 'success', message: res.message });
        onNotify(res.message, 'success');
      } else {
        setAiStatus({ tone: 'success', message: 'AI settings saved locally.' });
        onNotify('AI settings saved locally.', 'success');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI connection test failed.';
      setAiStatus({ tone: 'danger', message: msg });
      onNotify(msg, 'danger');
    } finally {
      setAiBusy(false);
    }
  };

  const handleExport = () => {
    const json = serializeProfileBackup(profile);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const dateStamp = new Date().toISOString().slice(0, 10);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `campusfill-profile-${dateStamp}.json`;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    onNotify('Profile JSON backup exported.', 'success');
  };

  const handleSelectImportFile = async (file: File | undefined) => {
    if (!file) return;
    setImportError(null);
    setPendingImport(null);

    try {
      const text = await file.text();
      const parsed = parseProfileBackup(text);
      if (!parsed.ok) {
        setImportError(parsed.error);
        onNotify(parsed.error, 'danger');
        return;
      }
      setPendingImport({
        fileName: file.name,
        profile: parsed.profile,
        summary: parsed.summary,
        warnings: parsed.warnings,
      });
    } catch {
      const msg = 'Could not read the selected JSON file.';
      setImportError(msg);
      onNotify(msg, 'danger');
    } finally {
      if (importInputRef.current) {
        importInputRef.current.value = '';
      }
    }
  };

  const applyPendingImport = async () => {
    if (!pendingImport) return;
    setBusy(true);
    try {
      await onImportProfile(pendingImport.profile);
      setPendingImport(null);
      onNotify('Backup imported and saved locally.', 'success');
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to save imported profile.';
      setImportError(message);
      onNotify(message, 'danger');
    } finally {
      setBusy(false);
    }
  };

  const confirmReset = async () => {
    setBusy(true);
    try {
      await onResetAllData();
      setConfirmClearOpen(false);
      setPendingImport(null);
      setImportError(null);
      onNotify('All local CampusFill profile and resume data cleared.', 'success');
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to clear local CampusFill data.';
      onNotify(message, 'danger');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={styles.panel} aria-labelledby="backup-heading">
      <div className={styles.sectionHeader}>
        <div>
          <h2 id="backup-heading" className={styles.sectionTitle}>
            Preferences &amp; Backup
          </h2>
          <p className={styles.sectionDesc}>
            Configure local autofill behavior, export or restore your profile JSON, or reset local
            storage.
          </p>
        </div>
      </div>

      <fieldset className={styles.fieldset}>
        <legend className={styles.legend}>Autofill Behavior</legend>
        <label className={styles.checkboxLabel}>
          <input
            type="checkbox"
            checked={profile.preferences.highlightFilledFields}
            onChange={(e) =>
              onChange((prev) => ({
                ...prev,
                preferences: {
                  ...prev.preferences,
                  highlightFilledFields: e.target.checked,
                },
              }))
            }
          />
          <span>
            Highlight autofilled and uncertain fields on the page for visual review
          </span>
        </label>

        <label className={styles.checkboxLabel}>
          <input
            type="checkbox"
            checked={profile.preferences.autoShowFloatingPopup}
            onChange={(e) =>
              onChange((prev) => ({
                ...prev,
                preferences: {
                  ...prev.preferences,
                  autoShowFloatingPopup: e.target.checked,
                },
              }))
            }
          />
          <span>
            Automatically show the floating CampusFill popup card when a registration form opens
          </span>
        </label>
      </fieldset>

      <fieldset className={styles.fieldset}>
        <legend className={styles.legend}>
          AI Fallback Assistant (Optional — For Unique / Unmatched Questions)
        </legend>
        <p className={styles.sectionDesc}>
          When deterministic rules cannot match a question, CampusFill AI can pick the best answer
          or dropdown/radio choice from your saved projects, skills, and academics. Passwords, OTP,
          Aadhaar numbers, PAN, Passport numbers, and Salary/CTC are{' '}
          <strong>never sent to AI</strong>, and your API key stays in browser storage (excluded
          from JSON backups).
        </p>

        <label className={styles.checkboxLabel}>
          <input
            type="checkbox"
            checked={aiSettings.enabled}
            onChange={(e) => {
              setAiStatus(null);
              onChangeAiSettings((prev) => ({ ...prev, enabled: e.target.checked }));
            }}
          />
          <span>Enable AI Assistant fallback for unmatched &amp; unique placement questions</span>
        </label>

        <div className={styles.grid2}>
          <Field
            id="ai-preset"
            label="AI Provider"
            hint="Gemini AI Studio / Groq offer free developer tiers; Ollama runs locally on your PC"
          >
            {(aria) => (
              <Select
                {...aria}
                value={selectedPreset}
                onChange={(e) => applyAiPreset(e.target.value)}
              >
                <option value="gemini">Google Gemini API (Recommended)</option>
                <option value="groq">Groq API (Llama / OpenAI-compatible)</option>
                <option value="openai">OpenAI API</option>
                <option value="ollama">Local Ollama (100% offline on PC)</option>
                <option value="custom">Custom OpenAI-Compatible Endpoint</option>
              </Select>
            )}
          </Field>

          <Field id="ai-model" label="Model ID" hint="e.g., gemini-2.5-flash, llama-3.3-70b-versatile">
            {(aria) => (
              <TextInput
                {...aria}
                type="text"
                autoCapitalize="none"
                spellCheck={false}
                placeholder={DEFAULT_GEMINI_MODEL}
                value={aiSettings.model}
                onChange={(e) => {
                  setAiStatus(null);
                  onChangeAiSettings((prev) => ({ ...prev, model: e.target.value }));
                }}
              />
            )}
          </Field>
        </div>

        <div className={styles.grid2}>
          <Field
            id="ai-apiKey"
            label={
              aiSettings.provider === 'openai_compatible' &&
              isLocalEndpointUrl(aiSettings.customEndpointUrl)
                ? 'API Key (Optional for localhost)'
                : 'API Key'
            }
            hint="Stored strictly on this device — never included in profile exports"
          >
            {(aria) => (
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <TextInput
                  {...aria}
                  type={showApiKey ? 'text' : 'password'}
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder={
                    aiSettings.provider === 'gemini' ? 'AIza... or AQ....' : 'sk-... / gsk_...'
                  }
                  value={aiSettings.apiKey}
                  onChange={(e) => {
                    setAiStatus(null);
                    onChangeAiSettings((prev) => ({ ...prev, apiKey: e.target.value }));
                  }}
                />
                <Button size="sm" onClick={() => setShowApiKey((v) => !v)}>
                  {showApiKey ? 'Hide' : 'Show'}
                </Button>
              </div>
            )}
          </Field>

          {aiSettings.provider === 'openai_compatible' && (
            <Field
              id="ai-endpoint"
              label="Chat Completions Endpoint URL"
              hint="Must match an OpenAI-compatible /v1/chat/completions URL"
            >
              {(aria) => (
                <TextInput
                  {...aria}
                  type="url"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder={DEFAULT_OPENAI_COMPAT_ENDPOINT}
                  value={aiSettings.customEndpointUrl}
                  onChange={(e) => {
                    setAiStatus(null);
                    onChangeAiSettings((prev) => ({
                      ...prev,
                      customEndpointUrl: e.target.value,
                    }));
                  }}
                />
              )}
            </Field>
          )}
        </div>

        <label className={styles.checkboxLabel}>
          <input
            type="checkbox"
            checked={aiSettings.autoResolveOnScan}
            onChange={(e) =>
              onChangeAiSettings((prev) => ({ ...prev, autoResolveOnScan: e.target.checked }))
            }
          />
          <span>
            Automatically ask AI on unmatched questions right after scanning a form (otherwise click
            &ldquo;Ask AI&rdquo; manually in popup)
          </span>
        </label>

        <label className={styles.checkboxLabel}>
          <input
            type="checkbox"
            checked={aiSettings.allowSubjectiveAnswers}
            onChange={(e) =>
              onChangeAiSettings((prev) => ({
                ...prev,
                allowSubjectiveAnswers: e.target.checked,
              }))
            }
          />
          <span>
            Allow AI to draft short 1–3 sentence responses for open-ended questions (e.g., &ldquo;Why
            should we hire you?&rdquo;) from my saved skills &amp; projects
          </span>
        </label>

        <div className={styles.actionRow}>
          <Button disabled={aiBusy} onClick={() => void handleSaveAndTestAi(false)}>
            {aiBusy ? 'Saving...' : 'Save AI Settings'}
          </Button>
          <Button variant="primary" disabled={aiBusy} onClick={() => void handleSaveAndTestAi(true)}>
            {aiBusy ? 'Testing...' : 'Save & Test AI Connection'}
          </Button>
        </div>

        {aiStatus && (
          <Callout tone={aiStatus.tone} role={aiStatus.tone === 'danger' ? 'alert' : 'status'}>
            {aiStatus.message}
          </Callout>
        )}
      </fieldset>

      <fieldset className={styles.fieldset}>
        <legend className={styles.legend}>JSON Profile Backup</legend>
        <p className={styles.sectionDesc}>
          Export your structured profile to move between browsers or keep an offline backup. Note:
          PDF resume binaries stored in IndexedDB are not included in JSON backups.
        </p>

        <input
          ref={importInputRef}
          type="file"
          accept=".json,application/json"
          className="visually-hidden"
          aria-label="Import CampusFill JSON profile backup"
          onChange={(e) => void handleSelectImportFile(e.target.files?.[0])}
        />

        <div className={styles.actionRow}>
          <Button onClick={handleExport}>Export Profile JSON</Button>
          <Button onClick={() => importInputRef.current?.click()}>Import Profile JSON</Button>
        </div>

        {importError && (
          <Callout tone="danger" role="alert">
            {importError}
          </Callout>
        )}

        {pendingImport && (
          <Callout tone="warning">
            <p>
              <strong>Ready to import:</strong> {pendingImport.fileName}
            </p>
            <p>
              Student: {pendingImport.summary.fullName || 'Unnamed profile'} &middot;{' '}
              {pendingImport.summary.skillsCount} skills &middot;{' '}
              {pendingImport.summary.projectsCount} projects &middot;{' '}
              {pendingImport.summary.internshipsCount} internships
            </p>
            {pendingImport.warnings.map((warning) => (
              <p key={warning}>{warning}</p>
            ))}
            <div className={styles.actionRow} style={{ marginTop: '10px' }}>
              <Button
                variant="primary"
                size="sm"
                disabled={busy}
                onClick={() => void applyPendingImport()}
              >
                {busy ? 'Importing...' : 'Apply Imported Profile'}
              </Button>
              <Button
                size="sm"
                disabled={busy}
                onClick={() => setPendingImport(null)}
              >
                Cancel
              </Button>
            </div>
          </Callout>
        )}
      </fieldset>

      <div className={styles.dangerZone}>
        <h3 className={styles.dangerTitle}>Clear Local Data</h3>
        <p className={styles.dangerDesc}>
          Permanently remove all saved personal details, academic history, projects, and the stored
          resume PDF from this browser.
        </p>
        <div>
          <Button
            variant="danger"
            disabled={busy}
            onClick={() => setConfirmClearOpen(true)}
          >
            Clear All Profile Data
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={confirmClearOpen}
        title="Clear all local CampusFill data?"
        message="This will permanently delete your saved student profile and stored PDF resume from this browser. Export a JSON backup first if you want a copy."
        confirmLabel="Clear Everything"
        destructive
        onConfirm={() => void confirmReset()}
        onCancel={() => setConfirmClearOpen(false)}
      />
    </section>
  );
}
