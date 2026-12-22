import {
  Store,
  Bike,
  ShieldCheck,
  UserRound,
  KeyRound,
  Paperclip,
  CheckCircle2,
} from 'lucide-react-native';
import { View, Keyboard, useWindowDimensions } from 'react-native';
import React from 'react';
import { Welcome, Roles } from './Welcome';

import { phone, demo } from '@s2c/shared';
import { B, Sub, Form, Check, useTheme, T } from './ui';
import {
  api,
  mock,
  go,
  field,
  patch,
  useApp,
  refresh,
  run,
  required,
  saveToken,
} from './store';
export function Auth() {
  const c = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const { page, f, step, busy } = useApp(),
    rider = f.Role === 'Rider';
  const seller = [
    ['Name', 'Phone', 'Email', 'Password'],
    ['Business', 'Pickup address'],
  ];
  const steps = rider
    ? [
        seller[0],
        ['CNIC', 'Driving licence', 'Vehicle registration', 'Motorcycle'],
        ['Emergency contact', 'Payout details'],
      ]
    : seller;
  const register = page === 'Register',
    login = page === 'Sign in',
    verify = page === 'Verify phone';
  const labels = register
    ? steps[step]
    : login
      ? ['Phone', 'Password']
      : verify
        ? f.flow === 'Reset'
          ? ['OTP', 'Password']
          : ['OTP']
        : ['Phone'];
  function submit() {
    Keyboard.dismiss();
    void run(async () => {
      required(f, labels);
      if (!phone(f.Phone)) throw Error('Use a number like 03000000001.');
      if (f.Password && f.Password.length < 8)
        throw Error('Use at least 8 characters.');
      if (register && !/^\S+@\S+\.\S+$/.test(f.Email))
        throw Error('Check your email.');
      if (login) {
        const result = await api.call('auth/login', {
          Phone: f.Phone,
          Password: f.Password,
          Role: f.Role,
        });
        await saveToken(result.token);
        await refresh();
        patch({ f: {}, step: 0 });
        go('Home', true);
        return;
      }
      if (register && step === 1 && rider) {
        if (!/^\d{13}$/.test(f.CNIC) || !f.Front || !f.Back || !f.Photo)
          throw Error('Enter 13 sample digits and attach all three samples.');
      }
      if (register && step < steps.length - 1) {
        patch({ step: step + 1 });
        return;
      }
      if (register && rider && !phone(f['Emergency contact']))
        throw Error('Check your emergency number.');
      if (register && f.Terms !== 'Yes')
        throw Error('Review and agree to the terms.');
      if (verify) {
        if (f.flow === 'Reset')
          await api.call('auth/reset', {
            Role: f.Role,
            Phone: f.Phone,
            Password: f.Password,
            OTP: f.OTP,
          });
        else await api.call('auth/register', f);
        patch({ step: 0, f: { Phone: f.Phone, Role: f.Role } });
        go('Sign in', true);
        return;
      }
      await api.call('auth/otp', { Phone: f.Phone, Role: f.Role });
      field('flow', register ? 'Register' : 'Reset');
      go('Verify phone');
    });
  }
  if (page === 'Welcome') return <Welcome />;
  if (page === 'Choose your role') return <Roles />;
  return (
    <>
      {login ? (
        <>
          <View style={{ gap: 6, paddingVertical: 8 }}>
            <T bold size={31}>
              Welcome back
            </T>
            <Sub>
              {rider
                ? 'Sign in to manage your rides.'
                : 'Sign in to manage your deliveries.'}
            </Sub>
          </View>
          <View
            style={{
              flexDirection: 'row',
              flexWrap: width / fontScale < 200 ? 'wrap' : 'nowrap',
              gap: 4,
              padding: 4,
              backgroundColor: c.secondary,
              borderRadius: 20,
            }}
          >
            {['Seller', 'Rider'].map((Role) => (
              <View
                key={Role}
                style={{
                  flex: 1,
                  minWidth: width / fontScale < 200 ? '100%' : 0,
                }}
              >
                <B
                  title={Role}
                  disabled={busy}
                  icon={
                    Role === 'Seller' ? (
                      <Store
                        aria-hidden
                        size={19}
                        color={Role === f.Role ? c.onAccent : c.accent}
                      />
                    ) : (
                      <Bike
                        aria-hidden
                        size={19}
                        color={Role === f.Role ? c.onAccent : c.accent}
                      />
                    )
                  }
                  kind={Role === f.Role ? 'primary' : 'link'}
                  selected={Role === f.Role}
                  on={() => {
                    if (Role !== f.Role) patch({ f: { Role }, error: '' });
                  }}
                />
              </View>
            ))}
          </View>
        </>
      ) : (
        <View style={{ gap: 8 }}>
          <View
            style={{
              padding: 14,
              backgroundColor: c.tint,
              borderRadius: 20,
              alignSelf: 'flex-start',
            }}
          >
            {verify ? (
              <ShieldCheck color={c.accent} size={28} />
            ) : register ? (
              <UserRound color={c.accent} size={28} />
            ) : (
              <KeyRound color={c.accent} size={28} />
            )}
          </View>
          <T size={26} bold>
            {verify
              ? 'Check your phone'
              : register
                ? f.Role + ' registration'
                : 'Recover your account'}
          </T>
          {verify ? (
            <T bold>{f.Phone}</T>
          ) : register ? (
            <Sub>
              Step {step + 1} of {steps.length}
            </Sub>
          ) : null}
        </View>
      )}
      {register && (
        <>
          <View style={{ flexDirection: 'row', gap: 4 }}>
            {steps.map((_, i) => (
              <View
                key={i}
                style={{
                  flex: 1,
                  height: 4,
                  borderRadius: 4,
                  backgroundColor: i <= step ? c.accent : c.border,
                }}
              />
            ))}
          </View>
          <T bold>
            {
              [
                'Your details',
                rider ? 'Identity and motorcycle' : 'Your business',
                'Safety and payouts',
              ][step]
            }
          </T>
        </>
      )}
      {verify && (
        <Sub>
          Enter the code sent to your phone.
          {f.flow === 'Reset' ? ' Choose a new password below.' : ''}
        </Sub>
      )}
      {page === 'Reset password' && (
        <Sub>
          Enter the phone number linked to your account to receive a
          verification code.
        </Sub>
      )}
      {mock && login && (
        <B
          kind="secondary"
          title="Fill demo account"
          disabled={busy}
          on={() =>
            patch({
              f: {
                Role: f.Role,
                Phone: rider ? demo.Rider : demo.Seller,
                Password: demo.password,
              },
            })
          }
        />
      )}
      {verify && mock && <Sub>Demo code {demo.otp}</Sub>}
      {register && mock && (
        <Sub>
          Use fictional information only. Never enter real ID or bank details.
        </Sub>
      )}
      <View style={{ gap: 16 }}>
        <Form
          labels={labels}
          f={f}
          set={field}
          editable={!busy}
          onSubmit={!busy && (login || verify) ? submit : undefined}
          passwordAutoComplete={login ? 'current-password' : 'new-password'}
        />
      </View>
      {register &&
        rider &&
        step === 1 &&
        ['Front', 'Back', 'Photo'].map((k) => (
          <B
            key={k}
            icon={
              f[k] ? (
                <CheckCircle2 size={20} color={c.accent} />
              ) : (
                <Paperclip size={20} color={c.accent} />
              )
            }
            kind={f[k] ? 'secondary' : 'outline'}
            title={
              (f[k] ? 'Attached · ' : 'Attach sample · ') +
              (k === 'Photo' ? 'Profile photo' : 'CNIC ' + k)
            }
            on={() =>
              run(async () => {
                if (!mock)
                  throw Error(
                    'Document upload requires the verified upload service.',
                  );
                await api.call('rider/evidence', { sample: k });
                field(k, 'sample');
              })
            }
          />
        ))}
      {register && step === steps.length - 1 && (
        <>
          <B
            kind="link"
            title="Terms and conditions"
            on={() => go('Terms and conditions')}
          />
          <Check
            title="I agree to the terms"
            checked={f.Terms === 'Yes'}
            on={(v) => field('Terms', v ? 'Yes' : 'No')}
          />
        </>
      )}
      <B
        busy={busy}
        title={
          login
            ? 'Sign in'
            : verify
              ? 'Verify code'
              : register && step < steps.length - 1
                ? 'Continue'
                : 'Send verification code'
        }
        on={submit}
      />
      {verify && (
        <B
          kind="link"
          title="Resend code"
          disabled={busy}
          on={() =>
            run(
              () => api.call('auth/otp', { Phone: f.Phone, Role: f.Role }),
              'New code requested',
            )
          }
        />
      )}
      {login && (
        <>
          <B
            kind="outline"
            title="Create account"
            disabled={busy}
            on={() => {
              patch({ f: { Role: f.Role }, step: 0 });
              go('Register');
            }}
          />
          <B
            kind="link"
            title="Forgot password"
            disabled={busy}
            on={() => {
              patch({ f: { Role: f.Role, Phone: f.Phone } });
              go('Reset password');
            }}
          />
        </>
      )}
    </>
  );
}
