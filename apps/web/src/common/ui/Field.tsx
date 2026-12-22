import { useId, useState, type ComponentProps, type ReactNode } from 'react';
import { Eye, EyeOff } from 'lucide-react';

type FieldProps = { label: string; error?: string; icon?: ReactNode } & (
  ({ multiline?: false } & ComponentProps<'input'>) | ({ multiline: true } & ComponentProps<'textarea'>)
);

export function Field({ label, error, icon, ...props }: FieldProps) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const accessibility = { id, 'aria-invalid': Boolean(error), 'aria-describedby': error ? id + '-error' : undefined };

  function control() {
    if (props.multiline) {
      const { multiline, ...textarea } = props;
      return <textarea {...textarea} {...accessibility} aria-multiline={multiline} />;
    }
    const { type = 'text', ...input } = props;
    return (
      <>
        <input {...input} {...accessibility} type={type === 'password' && visible ? 'text' : type} />
        {type === 'password' && (
          <button className="reveal" type="button" aria-label={visible ? 'Скрыть пароль' : 'Показать пароль'} onClick={() => setVisible(!visible)}>
            {visible ? <EyeOff size={20} /> : <Eye size={20} />}
          </button>
        )}
      </>
    );
  }
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="control">
        {icon}
        {control()}
      </div>
      {error && (
        <span role="alert" id={id + '-error'}>
          {error}
        </span>
      )}
    </div>
  );
}
