import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SignInForm } from '@web/auth/components/forms/SignInForm.tsx';
import { SignUpForm } from '@web/auth/components/forms/SignUpForm.tsx';
import { AuthApiError } from '@web/common/api/auth/auth.api.error.ts';
import { deferred } from '@web/test/deferred.ts';

const password = ' QuestForgePassword123 ';

for (const kind of ['signIn', 'signUp'] as const) {
  describe(kind + ' form', () => {
    const mount = (submit = vi.fn().mockResolvedValue(undefined)) => {
      render(kind === 'signIn' ? <SignInForm onSubmitForm={submit} /> : <SignUpForm onSubmitForm={submit} />);
      return { submit, user: userEvent.setup() };
    };
    const fill = async (user: ReturnType<typeof userEvent.setup>) => {
      if (kind === 'signUp') await user.type(screen.getByLabelText('Имя'), '  Следопыт  ');
      await user.type(screen.getByLabelText('Электронная почта'), ' PLAYER@Example.Test ');
      await user.type(screen.getByLabelText('Пароль'), password);
    };
    it('validates input locally and does not send an empty form', async () => {
      const { submit, user } = mount();
      await user.click(screen.getByRole('button', { name: kind === 'signIn' ? 'Войти' : 'Создать аккаунт' }));
      expect(await screen.findAllByRole('alert')).toHaveLength(kind === 'signIn' ? 2 : 3);
      expect(screen.getByLabelText('Электронная почта')).toHaveAttribute('aria-invalid', 'true');
      expect(submit).not.toHaveBeenCalled();
    });
    it('submits normalized email and name while preserving password whitespace', async () => {
      const { submit, user } = mount();
      await fill(user);
      await user.click(screen.getByRole('button', { name: kind === 'signIn' ? 'Войти' : 'Создать аккаунт' }));
      await waitFor(() =>
        expect(submit).toHaveBeenCalledExactlyOnceWith({ email: 'player@example.test', password, ...(kind === 'signUp' ? { displayName: 'Следопыт' } : {}) }),
      );
    });
    it('blocks duplicate submission while the server response is pending', async () => {
      const pending = deferred<void>();
      const { submit, user } = mount(vi.fn().mockReturnValue(pending.promise));
      await fill(user);
      const button = screen.getByRole('button', { name: kind === 'signIn' ? 'Войти' : 'Создать аккаунт' });
      await user.click(button);
      expect(button).toBeDisabled();
      await user.click(button);
      expect(submit).toHaveBeenCalledTimes(1);
      pending.resolve(undefined);
      await waitFor(() => expect(button).toBeEnabled());
    });
    it('shows the specific credentials or duplicate email error and allows retry', async () => {
      const submit = vi
        .fn()
        .mockRejectedValueOnce(new AuthApiError(kind === 'signIn' ? 401 : 409))
        .mockResolvedValueOnce(undefined);
      const { user } = mount(submit);
      await fill(user);
      await user.click(screen.getByRole('button', { name: kind === 'signIn' ? 'Войти' : 'Создать аккаунт' }));
      expect(await screen.findByRole('alert')).toHaveTextContent(kind === 'signIn' ? 'Неверный email или пароль' : 'Пользователь с таким email уже зарегистрирован');
      await user.click(screen.getByRole('button', { name: kind === 'signIn' ? 'Войти' : 'Создать аккаунт' }));
      await waitFor(() => expect(submit).toHaveBeenCalledTimes(2));
      await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    });
    it('shows a recoverable generic error for network failures', async () => {
      const { user } = mount(vi.fn().mockRejectedValue(new TypeError('Network unavailable')));
      await fill(user);
      await user.click(screen.getByRole('button', { name: kind === 'signIn' ? 'Войти' : 'Создать аккаунт' }));
      expect(await screen.findByRole('alert')).toHaveTextContent(kind === 'signIn' ? 'Не удалось выполнить вход' : 'Не удалось зарегистрироваться');
      expect(screen.getByRole('button', { name: kind === 'signIn' ? 'Войти' : 'Создать аккаунт' })).toBeEnabled();
    });
  });
}
