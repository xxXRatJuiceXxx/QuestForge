import { useRef, useState, type ChangeEvent, type KeyboardEvent } from 'react';
import '@web/adventures/editor/components/editable-text/editable-text.css';

interface EditableTextProps {
  value: string;
  onConfirm: (value: string) => void;
  placeholder?: string;
  multiline?: boolean;
  required?: boolean;
  disabled?: boolean;
}

type EditableField = HTMLInputElement | HTMLTextAreaElement;

export function EditableText({ value, onConfirm, placeholder = '', multiline = false, required = false, disabled = false }: EditableTextProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const isEditing = draft !== null;
  const isFinished = useRef(false);

  const startEditing = () => {
    if (disabled) return;
    isFinished.current = false;
    setError(null);
    setDraft(value);
  };

  const cancelEditing = () => {
    isFinished.current = true;
    setError(null);
    setDraft(null);
  };

  const confirmEditing = () => {
    if (draft === null || isFinished.current) return false;
    const result = draft.trim();
    if (required && !result) {
      setError('Поле обязательно для заполнения');
      return false;
    }
    isFinished.current = true;
    if (result !== value) onConfirm(result);
    setError(null);
    setDraft(null);
    return true;
  };

  const handleChange = (event: ChangeEvent<EditableField>) => {
    setDraft(event.currentTarget.value);
    setError(null);
  };

  const handleKeyDown = (event: KeyboardEvent<EditableField>) => {
    if (event.nativeEvent.isComposing) return;

    const isSave = (event.ctrlKey || event.metaKey) && event.code === 'KeyS' && !event.shiftKey && !event.altKey;

    if (isSave) {
      if (event.repeat || !confirmEditing()) {
        event.preventDefault();
        event.stopPropagation();
      }

      return;
    }

    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      cancelEditing();
      return;
    }

    if (event.key === 'Enter' && (!multiline || event.ctrlKey)) {
      event.preventDefault();
      event.stopPropagation();
      confirmEditing();
    }
  };

  if (!isEditing) {
    return (
      <span
        className="editable-text"
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-disabled={disabled}
        data-placeholder={!value}
        onDoubleClick={startEditing}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            startEditing();
          }
        }}
      >
        {value || placeholder}
      </span>
    );
  }

  const fieldProps = {
    autoFocus: true,
    className: 'editable-text__field',
    value: draft,
    disabled,
    required,
    placeholder,
    'aria-invalid': !!error,
    onChange: handleChange,
    onKeyDown: handleKeyDown,
    onBlur: confirmEditing,
  };

  return (
    <div className="editable-text__editor">
      {multiline ? <textarea {...fieldProps} rows={4} /> : <input {...fieldProps} type="text" />}
      {error && (
        <p className="editable-text__error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
