import type { SupabaseClient } from '@supabase/supabase-js';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthProvider } from './AuthProvider';
import { LoginScreen } from './LoginScreen';

type OtpResult = { error: unknown };

function fakeClient(overrides: {
  signInWithOtp?: () => Promise<OtpResult>;
  verifyOtp?: () => Promise<OtpResult>;
}) {
  const signInWithOtp = jest.fn(overrides.signInWithOtp ?? (async () => ({ error: null })));
  const verifyOtp = jest.fn(overrides.verifyOtp ?? (async () => ({ error: null })));
  const client = {
    auth: {
      getSession: async () => ({ data: { session: null } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => undefined } } }),
      startAutoRefresh: () => undefined,
      stopAutoRefresh: () => undefined,
      signInWithOtp,
      verifyOtp,
      signOut: async () => ({ error: null }),
    },
  } as unknown as SupabaseClient;
  return { client, signInWithOtp, verifyOtp };
}

async function renderLogin(client: SupabaseClient) {
  await render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 0, left: 0, right: 0, bottom: 0 },
      }}
    >
      <AuthProvider client={client}>
        <LoginScreen />
      </AuthProvider>
    </SafeAreaProvider>,
  );
}

describe('LoginScreen', () => {
  it('rejects an invalid email without calling the server', async () => {
    const { client, signInWithOtp } = fakeClient({});
    await renderLogin(client);
    await fireEvent.changeText(screen.getByLabelText('E-Mail-Adresse'), 'kein-mail');
    await fireEvent.press(screen.getByText('Code senden'));
    expect(screen.getByText('Bitte gib eine gültige E-Mail-Adresse ein.')).toBeOnTheScreen();
    expect(signInWithOtp).not.toHaveBeenCalled();
  });

  it('requests a code, then verifies the 6 digits automatically', async () => {
    const { client, signInWithOtp, verifyOtp } = fakeClient({});
    await renderLogin(client);
    await fireEvent.changeText(screen.getByLabelText('E-Mail-Adresse'), ' Ich@Example.de ');
    await fireEvent.press(screen.getByText('Code senden'));
    expect(signInWithOtp).toHaveBeenCalledWith({
      email: 'ich@example.de',
      options: { shouldCreateUser: true },
    });
    expect(screen.getByText('ich@example.de')).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('Code'), '123 456');
    expect(verifyOtp).toHaveBeenCalledWith({ email: 'ich@example.de', token: '123456', type: 'email' });
  });

  it('shows a German message for a wrong code', async () => {
    const { client } = fakeClient({
      verifyOtp: async () => ({ error: { code: 'otp_expired', status: 403, name: 'AuthApiError' } }),
    });
    await renderLogin(client);
    await fireEvent.changeText(screen.getByLabelText('E-Mail-Adresse'), 'ich@example.de');
    await fireEvent.press(screen.getByText('Code senden'));
    await fireEvent.changeText(screen.getByLabelText('Code'), '000000');
    expect(
      screen.getByText('Der Code ist falsch oder abgelaufen. Prüfe ihn oder fordere einen neuen an.'),
    ).toBeOnTheScreen();
  });

  it('shows the rate-limit message when sending fails', async () => {
    const { client } = fakeClient({
      signInWithOtp: async () => ({ error: { code: 'over_email_send_rate_limit', status: 429 } }),
    });
    await renderLogin(client);
    await fireEvent.changeText(screen.getByLabelText('E-Mail-Adresse'), 'ich@example.de');
    await fireEvent.press(screen.getByText('Code senden'));
    expect(screen.getByText(/Zu viele Versuche/)).toBeOnTheScreen();
  });
});
