import type { ComponentProps } from 'react';
import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { EditableText } from '@web/adventures/editor/components/editable-text/EditableText.tsx';

const initialValue = 'Исходный текст';
const placeholder = 'Введите текст';

function ControlledText({ value: initial, onConfirm, ...props }: ComponentProps<typeof EditableText>) {
  const [value, setValue] = useState(initial);
  return (
    <EditableText
      {...props}
      value={value}
      onConfirm={(next) => {
        onConfirm(next);
        setValue(next);
      }}
    />
  );
}

function setup(props: Partial<Omit<ComponentProps<typeof EditableText>, 'onConfirm'>> = {}) {
  const onConfirm = vi.fn<(next: string) => void>();
  const user = userEvent.setup();
  render(
    <>
      <ControlledText value={initialValue} placeholder={placeholder} {...props} onConfirm={onConfirm} />
      <button type="button">Снаружи</button>
    </>,
  );
  const display = () => screen.getByRole('button', { name: (props.value ?? initialValue) || placeholder });
  const begin = async () => {
    await user.dblClick(display());
    return screen.getByRole('textbox');
  };

  return { onConfirm, user, display, begin };
}

describe('EditableText', () => {
  it('renders the initial value', () => {
    const { display } = setup();
    expect(display()).toHaveTextContent(initialValue);
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('renders a placeholder for an empty value', () => {
    const { display } = setup({ value: '' });
    expect(display()).toHaveTextContent(placeholder);
  });

  it('opens and focuses the editor on double-click', async () => {
    const { begin } = setup();
    const field = await begin();
    expect(field).toHaveFocus();
    expect(field).toHaveValue(initialValue);
  });

  it('updates the draft without calling onConfirm while typing', async () => {
    const { begin, onConfirm, user } = setup();
    const field = await begin();
    await user.clear(field);
    await user.type(field, 'Новый текст');
    expect(field).toHaveValue('Новый текст');
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('confirms the edit on Enter', async () => {
    const { begin, onConfirm, user } = setup();
    const field = await begin();
    await user.clear(field);
    await user.type(field, 'Новый текст{Enter}');
    expect(onConfirm).toHaveBeenCalledExactlyOnceWith('Новый текст');
    expect(screen.getByRole('button', { name: 'Новый текст' })).toBeVisible();
  });

  it('discards the edit on Escape', async () => {
    const { begin, display, onConfirm, user } = setup();
    const field = await begin();
    await user.clear(field);
    await user.type(field, 'Отменённый текст{Escape}');
    expect(display()).toBeVisible();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('confirms the edit when the field loses focus', async () => {
    const { begin, onConfirm, user } = setup();
    const field = await begin();
    await user.clear(field);
    await user.type(field, 'Текст после blur');
    await user.click(screen.getByRole('button', { name: 'Снаружи' }));
    expect(onConfirm).toHaveBeenCalledExactlyOnceWith('Текст после blur');
  });

  it('confirms multiline text on Ctrl+Enter', async () => {
    const { begin, onConfirm, user } = setup({ multiline: true });
    const field = await begin();
    await user.clear(field);
    await user.type(field, 'Первая строка{Enter}Вторая строка');
    await user.keyboard('{Control>}{Enter}{/Control}');
    expect(onConfirm).toHaveBeenCalledExactlyOnceWith('Первая строка\nВторая строка');
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('inserts a newline on Enter in a textarea and leaves the editor open', async () => {
    const { begin, onConfirm, user } = setup({ multiline: true });
    const field = await begin();
    await user.clear(field);
    await user.type(field, 'Первая строка{Enter}Вторая строка');
    expect(field).toHaveValue('Первая строка\nВторая строка');
    expect(field).toHaveFocus();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('shows a validation error on confirming an empty required field', async () => {
    const { begin, onConfirm, user } = setup({ required: true });
    const field = await begin();
    await user.clear(field);
    await user.keyboard('{Enter}');
    expect(screen.getByRole('alert')).toHaveTextContent('Поле обязательно для заполнения');
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('confirms an empty string after clearing an optional field', async () => {
    const { begin, onConfirm, user } = setup();
    const field = await begin();
    await user.clear(field);
    await user.keyboard('{Enter}');
    expect(onConfirm).toHaveBeenCalledExactlyOnceWith('');
    expect(screen.getByRole('button', { name: placeholder })).toBeVisible();
  });

  it('closes without calling onConfirm when the value is unchanged', async () => {
    const { begin, display, onConfirm, user } = setup();
    await begin();
    await user.keyboard('{Enter}');
    expect(display()).toBeVisible();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('trims whitespace around the confirmed value', async () => {
    const { begin, onConfirm, user } = setup();
    const field = await begin();
    await user.clear(field);
    await user.type(field, '  Текст с отступами  {Enter}');
    expect(onConfirm).toHaveBeenCalledExactlyOnceWith('Текст с отступами');
  });

  it('prevents editing via mouse and keyboard when disabled', async () => {
    const { display, onConfirm, user } = setup({ disabled: true });
    expect(display()).toHaveAttribute('aria-disabled', 'true');
    expect(display()).toHaveAttribute('tabindex', '-1');
    await user.dblClick(display());
    fireEvent.keyDown(display(), { key: 'Enter' });
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('calls onConfirm once if Enter causes an immediate blur before the field unmounts', async () => {
    const { begin, onConfirm, user } = setup();
    const field = await begin();
    const blur = vi.fn();
    field.addEventListener('blur', blur);
    onConfirm.mockImplementation(() => screen.getByRole('button', { name: 'Снаружи' }).focus());
    await user.clear(field);
    await user.type(field, 'Подтверждённый текст{Enter}');
    expect(blur).toHaveBeenCalledOnce();
    expect(onConfirm).toHaveBeenCalledExactlyOnceWith('Подтверждённый текст');
  });
});
