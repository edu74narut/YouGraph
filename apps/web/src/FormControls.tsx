import { useId, useState, type ReactNode } from 'react';

export function SelectField({
  id,
  label,
  value,
  onChange,
  children,
  required = false,
  disabled = false,
}: {
  id: string;
  label: string;
  value?: string;
  onChange?: (value: string) => void;
  children: ReactNode;
  required?: boolean;
  disabled?: boolean;
}) {
  return (
    <label className="field" htmlFor={id}>
      <span>{label}</span>
      <span className="select-wrap">
        <select
          id={id}
          name={id}
          value={value}
          onChange={onChange ? (event) => onChange(event.target.value) : undefined}
          required={required}
          disabled={disabled}
        >
          {children}
        </select>
        <svg aria-hidden="true" viewBox="0 0 16 16">
          <path d="m4 6 4 4 4-4" />
        </svg>
      </span>
    </label>
  );
}

export function ShareSwitch({ defaultChecked }: { defaultChecked: boolean }) {
  const [shared, setShared] = useState(defaultChecked);
  const descriptionId = useId();
  return (
    <fieldset className="share-setting">
      <legend>Visibilidade do perfil</legend>
      <label className="share-switch">
        <input
          name="isShared"
          type="checkbox"
          role="switch"
          aria-label="Compartilhar perfil no universo"
          aria-describedby={descriptionId}
          checked={shared}
          onChange={(event) => setShared(event.target.checked)}
        />
        <span className="switch-track" aria-hidden="true"><span /></span>
        <span className="share-copy">
          <strong>{shared ? 'Perfil compartilhado no universo' : 'Perfil privado'}</strong>
          <span id={descriptionId}>
            Um perfil privado continua visível para você. Ao compartilhar, outros colaboradores autorizados podem encontrá-lo.
          </span>
        </span>
      </label>
    </fieldset>
  );
}
