import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, View } from 'react-native';

import { colors, space } from '@/shared/theme';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { Screen } from '@/shared/ui/Screen';
import { TextField } from '@/shared/ui/TextField';

import { useAuth } from './AuthProvider';
import { authErrorMessage } from './errors';
import {
  OTP_LENGTH,
  OTP_RESEND_SECONDS,
  isCompleteOtp,
  isValidEmail,
  normalizeEmail,
  sanitizeOtp,
} from './validation';

type Step = 'email' | 'code';

export function LoginScreen() {
  const { requestCode, verifyCode } = useAuth();
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [resendIn, setResendIn] = useState(0);

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  async function sendCode() {
    if (!isValidEmail(email)) {
      setError('Bitte gib eine gültige E-Mail-Adresse ein.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await requestCode(email);
      setEmail(normalizeEmail(email));
      setCode('');
      setStep('code');
      setResendIn(OTP_RESEND_SECONDS);
    } catch (e) {
      setError(authErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function submitCode(value: string) {
    if (!isCompleteOtp(value)) {
      setError(`Bitte gib den ${OTP_LENGTH}-stelligen Code aus der E-Mail ein.`);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await verifyCode(email, value);
      // On success the AuthProvider switches to the app; nothing else to do here.
    } catch (e) {
      setError(authErrorMessage(e));
      setBusy(false);
    }
  }

  function onCodeChange(text: string) {
    const clean = sanitizeOtp(text);
    setCode(clean);
    if (error) setError(null);
    if (isCompleteOtp(clean) && !busy) void submitCode(clean);
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen title="Anmelden" subtitle="Mit einem Code, den du per E-Mail bekommst.">
        <Card>
          {step === 'email' ? (
            <View style={styles.form}>
              <TextField
                label="E-Mail-Adresse"
                value={email}
                onChangeText={(t) => {
                  setEmail(t);
                  if (error) setError(null);
                }}
                error={error}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                textContentType="emailAddress"
                keyboardType="email-address"
                inputMode="email"
                returnKeyType="send"
                onSubmitEditing={() => void sendCode()}
                editable={!busy}
                placeholder="du@beispiel.de"
              />
              <Button label="Code senden" loading={busy} onPress={() => void sendCode()} />
            </View>
          ) : (
            <View style={styles.form}>
              <AppText>
                Wir haben einen {OTP_LENGTH}-stelligen Code an <AppText variant="bodyStrong">{email}</AppText>{' '}
                geschickt.
              </AppText>
              <TextField
                label="Code"
                value={code}
                onChangeText={onCodeChange}
                error={error}
                autoFocus
                keyboardType="number-pad"
                inputMode="numeric"
                textContentType="oneTimeCode"
                autoComplete="one-time-code"
                maxLength={OTP_LENGTH + 2}
                editable={!busy}
                placeholder="123456"
                style={styles.codeInput}
              />
              <Button label="Anmelden" loading={busy} onPress={() => void submitCode(code)} />
              <View style={styles.links}>
                <Pressable
                  accessibilityRole="button"
                  disabled={busy || resendIn > 0}
                  onPress={() => void sendCode()}
                  style={styles.link}
                >
                  <AppText variant="small" style={resendIn > 0 ? styles.linkDisabled : styles.linkText}>
                    {resendIn > 0 ? `Neuer Code in ${resendIn} s` : 'Neuen Code senden'}
                  </AppText>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  disabled={busy}
                  onPress={() => {
                    setStep('email');
                    setError(null);
                  }}
                  style={styles.link}
                >
                  <AppText variant="small" style={styles.linkText}>
                    E-Mail ändern
                  </AppText>
                </Pressable>
              </View>
            </View>
          )}
        </Card>
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: colors.background,
  },
  form: {
    gap: space.lg,
  },
  codeInput: {
    letterSpacing: 8,
    fontSize: 24,
    textAlign: 'center',
  },
  links: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  link: {
    minHeight: 44,
    justifyContent: 'center',
  },
  linkText: {
    color: colors.accent,
  },
  linkDisabled: {
    color: colors.textMuted,
  },
});
