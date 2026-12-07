import type { AddressFields } from '../../../shared/types/profile';
import { formatAddressText, resolvePermanentAddress } from '../../../shared/utils/formatters';
import { Field, TextArea, TextInput } from '../../components/Primitives';
import type { FormSectionProps } from './PersonalSection';
import styles from './Sections.module.css';

interface AddressFieldsGroupProps {
  prefix: 'current' | 'permanent';
  address: AddressFields;
  onFieldChange: (key: keyof AddressFields, value: string) => void;
  getFieldError: (fieldKey: string) => string | undefined;
  onFieldBlur: (fieldKey: string) => void;
}

function AddressFieldsGroup({
  prefix,
  address,
  onFieldChange,
  getFieldError,
  onFieldBlur,
}: AddressFieldsGroupProps) {
  const autoCompletePrefix = prefix === 'current' ? 'shipping' : 'billing';

  return (
    <>
      <Field
        id={`addresses-${prefix}-addressLine`}
        label="Address Line / Street"
        hint="House/flat no., street, area, or hostel details"
      >
        {(aria) => (
          <TextArea
            {...aria}
            autoComplete={`${autoCompletePrefix} street-address`}
            placeholder="Street address, locality, landmark"
            value={address.addressLine}
            onChange={(e) => onFieldChange('addressLine', e.target.value)}
          />
        )}
      </Field>

      <div className={styles.grid2}>
        <Field id={`addresses-${prefix}-city`} label="City">
          {(aria) => (
            <TextInput
              {...aria}
              type="text"
              autoComplete={`${autoCompletePrefix} address-level2`}
              placeholder="City"
              value={address.city}
              onChange={(e) => onFieldChange('city', e.target.value)}
            />
          )}
        </Field>

        <Field id={`addresses-${prefix}-state`} label="State / Province">
          {(aria) => (
            <TextInput
              {...aria}
              type="text"
              autoComplete={`${autoCompletePrefix} address-level1`}
              placeholder="State"
              value={address.state}
              onChange={(e) => onFieldChange('state', e.target.value)}
            />
          )}
        </Field>
      </div>

      <div className={styles.grid2}>
        <Field
          id={`addresses-${prefix}-pincode`}
          label="PIN / Postal Code"
          error={getFieldError(`addresses.${prefix}.pincode`)}
        >
          {(aria) => (
            <TextInput
              {...aria}
              type="text"
              inputMode="numeric"
              autoComplete={`${autoCompletePrefix} postal-code`}
              maxLength={10}
              placeholder="e.g., 560001"
              value={address.pincode}
              invalid={Boolean(getFieldError(`addresses.${prefix}.pincode`))}
              onChange={(e) => onFieldChange('pincode', e.target.value)}
              onBlur={() => onFieldBlur(`addresses.${prefix}.pincode`)}
            />
          )}
        </Field>

        <Field id={`addresses-${prefix}-country`} label="Country">
          {(aria) => (
            <TextInput
              {...aria}
              type="text"
              autoComplete={`${autoCompletePrefix} country-name`}
              placeholder="Country"
              value={address.country}
              onChange={(e) => onFieldChange('country', e.target.value)}
            />
          )}
        </Field>
      </div>
    </>
  );
}

export function AddressesSection({
  profile,
  onChange,
  getFieldError,
  onFieldBlur,
}: FormSectionProps) {
  const { addresses } = profile;

  const updateAddressField = (
    kind: 'current' | 'permanent',
    key: keyof AddressFields,
    value: string
  ) => {
    onChange((prev) => ({
      ...prev,
      addresses: {
        ...prev.addresses,
        [kind]: {
          ...prev.addresses[kind],
          [key]: value,
        },
      },
    }));
  };

  const currentPreview = formatAddressText(addresses.current);
  const effectivePermanent = resolvePermanentAddress(addresses);
  const permanentPreview = formatAddressText(effectivePermanent);

  return (
    <section className={styles.panel} aria-labelledby="addresses-heading">
      <div className={styles.sectionHeader}>
        <div>
          <h2 id="addresses-heading" className={styles.sectionTitle}>
            Addresses
          </h2>
          <p className={styles.sectionDesc}>
            Store your current correspondence address and permanent home address for registration
            forms.
          </p>
        </div>
      </div>

      <fieldset className={styles.fieldset}>
        <legend className={styles.legend}>Current / Correspondence Address</legend>
        <AddressFieldsGroup
          prefix="current"
          address={addresses.current}
          onFieldChange={(key, value) => updateAddressField('current', key, value)}
          getFieldError={getFieldError}
          onFieldBlur={onFieldBlur}
        />

        {currentPreview && (
          <div>
            <span className={styles.previewLabel}>Formatted current address preview</span>
            <div className={styles.previewBox}>{currentPreview}</div>
          </div>
        )}
      </fieldset>

      <fieldset className={styles.fieldset}>
        <legend className={styles.legend}>Permanent Address</legend>

        <label className={styles.checkboxLabel}>
          <input
            type="checkbox"
            checked={addresses.permanentSameAsCurrent}
            onChange={(e) =>
              onChange((prev) => ({
                ...prev,
                addresses: {
                  ...prev.addresses,
                  permanentSameAsCurrent: e.target.checked,
                },
              }))
            }
          />
          <span>Permanent address is same as Current address</span>
        </label>

        {addresses.permanentSameAsCurrent ? (
          <div>
            <span className={styles.previewLabel}>Mirrored from Current Address</span>
            <div className={styles.previewBox}>
              {permanentPreview || 'Enter your Current Address above to mirror it here.'}
            </div>
          </div>
        ) : (
          <>
            <AddressFieldsGroup
              prefix="permanent"
              address={addresses.permanent}
              onFieldChange={(key, value) => updateAddressField('permanent', key, value)}
              getFieldError={getFieldError}
              onFieldBlur={onFieldBlur}
            />

            {permanentPreview && (
              <div>
                <span className={styles.previewLabel}>Formatted permanent address preview</span>
                <div className={styles.previewBox}>{permanentPreview}</div>
              </div>
            )}
          </>
        )}
      </fieldset>
    </section>
  );
}
