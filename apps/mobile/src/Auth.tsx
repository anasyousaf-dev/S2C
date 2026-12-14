import React, { useEffect, useState } from 'react';
import { View, Keyboard, Pressable } from 'react-native';
import { Image } from 'expo-image';
import { Store, Bike, KeyRound, ShieldCheck } from 'lucide-react-native';
import { phone, type Fields } from '@s2c/shared';
import { Welcome, Roles } from './Welcome';
import { illustrations } from './illustrations';
import { LAHORE_ZONES } from './mockUi';
import {
  B,
  Sub,
  Input,
  Check,
  OtpBoxes,
  Select,
  Panel,
  HeroBanner,
  useTheme,
  T,
} from './ui';
import {
  api,
  go,
  back,
  field,
  patch,
  useApp,
  refresh,
  run,
  saveToken,
} from './store';

const VEHICLE_TYPES = ['Motorcycle', 'Bicycle', 'Car', 'Loader'];

function maskPhone(raw?: string) {
  const digits = (raw || '03001234567').replace(/\D/g, '');
  if (digits.length < 7) return raw || '0300 •••• 567';
  return `${digits.slice(0, 4)} •••• ${digits.slice(-3)}`;
}

export function Auth() {
  const c = useTheme();
  const { page, f, step, busy, error } = useApp();
  const rider = f.Role === 'Rider';
  const register = page === 'Register';
  const login = page === 'Sign in';
  const verify = page === 'Verify phone';
  const [fieldErrors, setFieldErrors] = useState<Fields>({});
  const [resendSeconds, setResendSeconds] = useState(30);

  useEffect(() => {
    setFieldErrors({});
  }, [page, step, f.Role]);

  useEffect(() => {
    if (!verify) return;
    setResendSeconds(30);
    const id = setInterval(() => {
      setResendSeconds((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [verify]);

  if (page === 'Welcome') return <Welcome />;
  if (page === 'Choose your role') return <Roles />;

  function updateField(key: string, val: string) {
    field(key, val);
    if (fieldErrors[key]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  }

  function validate(): boolean {
    const errs: Fields = {};
    if (login) {
      if (!f.Phone?.trim()) errs.Phone = 'Enter your phone number.';
      else if (!phone(f.Phone))
        errs.Phone = 'Use a Pakistani mobile number (03XX XXXXXXX).';
      if (!f.Password?.trim()) errs.Password = 'Enter your password.';
      else if (f.Password.length < 8)
        errs.Password = 'Password must be at least 8 characters.';
    } else if (register) {
      if (!f.Name?.trim()) errs.Name = 'Enter your full name.';
      if (!f.Phone?.trim()) errs.Phone = 'Enter your phone number.';
      else if (!phone(f.Phone))
        errs.Phone = 'Use a Pakistani mobile number (03XX XXXXXXX).';
      if (!f.Password?.trim()) errs.Password = 'Create a password.';
      else if (f.Password.length < 8)
        errs.Password = 'Password must be at least 8 characters.';
      if (rider) {
        if (!f.Vehicle?.trim()) errs.Vehicle = 'Select your vehicle type.';
        if (!f.Zone?.trim()) errs.Zone = 'Select your Lahore zone.';
      } else {
        if (!f.Business?.trim())
          errs.Business = 'Enter your store or company name.';
        if (!f['Pickup address']?.trim())
          errs['Pickup address'] = 'Enter your Lahore pickup address.';
      }
      if (f.Terms !== 'Yes') {
        errs.Terms = 'Please agree to the terms to continue.';
      }
    } else if (verify) {
      if (!f.OTP || f.OTP.length < 6) {
        errs.OTP = 'Enter the 6-digit verification code.';
      }
      if (f.flow === 'Reset' && (!f.Password || f.Password.length < 8)) {
        errs.Password = 'Choose a new password with at least 8 characters.';
      }
    } else {
      if (!f.Phone?.trim()) errs.Phone = 'Enter your registered phone number.';
      else if (!phone(f.Phone))
        errs.Phone = 'Use a Pakistani mobile number (03XX XXXXXXX).';
    }
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  }

  function submit() {
    Keyboard.dismiss();
    if (!validate()) return;
    void run(async () => {
      if (login) {
        const result = await api.call('auth/login', {
          Phone: f.Phone,
          Password: f.Password,
          Role: f.Role || 'Seller',
        });
        await saveToken(result.token);
        await refresh();
        patch({ f: {}, step: 0 });
        go('Home', true);
        return;
      }
      if (verify) {
        if (f.flow === 'Reset') {
          await api.call('auth/reset', {
            Role: f.Role || 'Seller',
            Phone: f.Phone,
            Password: f.Password,
            OTP: f.OTP,
          });
        } else {
          await api.call('auth/register', {
            ...f,
            Role: f.Role || 'Seller',
            Email: f.Email || 'account@s2c.pk',
            Motorcycle: f.Vehicle || 'Motorcycle',
            'Pickup address': f['Pickup address'] || 'Gulberg III, Lahore',
          });
        }
        patch({ step: 0, f: { Phone: f.Phone, Role: f.Role || 'Seller' } });
        go('Sign in', true);
        return;
      }
      await api.call('auth/otp', {
        Phone: f.Phone,
        Role: f.Role || 'Seller',
      });
      field('flow', register ? 'Register' : 'Reset');
      go('Verify phone');
    });
  }

  const otpInvalid = verify && (!!fieldErrors.OTP || !!error);

  return (
    <View style={{ gap: 18 }}>
      {login && (
        <>
          <HeroBanner
            source={illustrations.signinBanner}
            height={176}
            alt="Motorbike delivery rider cruising down a Lahore street with orange delivery box"
          />
          <View style={{ gap: 4 }}>
            <T bold size={22}>
              Sign in
            </T>
            <Sub size={14}>
              {rider
                ? 'Access your Lahore delivery batches and daily wallet.'
                : 'Manage orders, parcel labels and COD payouts.'}
            </Sub>
          </View>
          <View
            style={{
              flexDirection: 'row',
              gap: 6,
              padding: 4,
              backgroundColor: c.inputFill,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: c.inputBorder,
            }}
          >
            {(['Seller', 'Rider'] as const).map((roleOption) => {
              const activeRole = (f.Role || 'Seller') === roleOption;
              const Icon = roleOption === 'Seller' ? Store : Bike;
              return (
                <Pressable
                  key={roleOption}
                  accessibilityRole="button"
                  accessibilityState={{ selected: activeRole }}
                  onPress={() => {
                    if (!activeRole) {
                      patch({ f: { Role: roleOption }, error: '' });
                    }
                  }}
                  style={{
                    flex: 1,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    minHeight: 40,
                    borderRadius: 10,
                    backgroundColor: activeRole ? c.primary : 'transparent',
                  }}
                >
                  <Icon
                    size={16}
                    color={activeRole ? c.onPrimary : c.textSecondary}
                  />
                  <T
                    size={14}
                    semibold
                    color={activeRole ? c.onPrimary : c.textSecondary}
                  >
                    {roleOption}
                  </T>
                </Pressable>
              );
            })}
          </View>
        </>
      )}

      {register && (
        <>
          <HeroBanner
            source={illustrations.registerBanner}
            height={164}
            alt="Small shop owner packing cardboard parcels at a Lahore store counter"
          />
          <View style={{ gap: 4 }}>
            <T size={22} bold>
              {`${f.Role || 'Seller'} registration`}
            </T>
            <Sub size={14}>
              Create your S2C account to start delivering in Lahore.
            </Sub>
          </View>
        </>
      )}

      {verify && (
        <View style={{ alignItems: 'center', gap: 12 }}>
          <View
            style={{
              width: 196,
              height: 150,
              borderRadius: 20,
              overflow: 'hidden',
              borderWidth: 1,
              borderColor: c.border,
              backgroundColor: c.primaryTintBg,
            }}
          >
            <Image
              source={illustrations.otpIllustration}
              contentFit="contain"
              accessibilityLabel="Hand holding smartphone receiving verification code"
              style={{ width: '100%', height: '100%' }}
            />
          </View>
          <View style={{ alignItems: 'center', gap: 4 }}>
            <T size={22} bold align="center">
              Verify your phone
            </T>
            <Sub size={14} align="center">
              Enter the 6-digit code sent to {maskPhone(f.Phone)}
            </Sub>
          </View>
        </View>
      )}

      {page === 'Reset password' && (
        <View style={{ gap: 10 }}>
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: 12,
              backgroundColor: c.primarySoft,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <KeyRound color={c.primaryPressed} size={22} />
          </View>
          <View style={{ gap: 4 }}>
            <T size={22} bold>
              Reset password
            </T>
            <Sub size={14}>
              Enter your registered phone number to receive a verification code.
            </Sub>
          </View>
        </View>
      )}

      <Panel variant="white">
        {login && (
          <>
            <Input
              label="Phone"
              variant="auth"
              value={f.Phone || ''}
              errorText={fieldErrors.Phone}
              on={(v) => updateField('Phone', v)}
            />
            <Input
              label="Password"
              variant="auth"
              value={f.Password || ''}
              errorText={fieldErrors.Password}
              on={(v) => updateField('Password', v)}
            />
          </>
        )}

        {register && (
          <>
            <Input
              label="Name"
              variant="auth"
              value={f.Name || ''}
              errorText={fieldErrors.Name}
              on={(v) => updateField('Name', v)}
            />
            <Input
              label="Phone"
              variant="auth"
              value={f.Phone || ''}
              errorText={fieldErrors.Phone}
              on={(v) => updateField('Phone', v)}
            />
            <Input
              label="Password"
              variant="auth"
              value={f.Password || ''}
              errorText={fieldErrors.Password}
              on={(v) => updateField('Password', v)}
            />
            {rider ? (
              <>
                <View style={{ gap: 6 }}>
                  <T size={14} semibold>
                    Vehicle type
                  </T>
                  <Select
                    label="Vehicle"
                    value={f.Vehicle || ''}
                    values={VEHICLE_TYPES}
                    on={(v) => updateField('Vehicle', v)}
                  />
                  {fieldErrors.Vehicle ? (
                    <T size={12} color={c.danger}>
                      {fieldErrors.Vehicle}
                    </T>
                  ) : null}
                </View>
                <View style={{ gap: 6 }}>
                  <T size={14} semibold>
                    City zone
                  </T>
                  <Select
                    label="Zone"
                    value={f.Zone || ''}
                    values={[...LAHORE_ZONES]}
                    on={(v) => updateField('Zone', v)}
                  />
                  {fieldErrors.Zone ? (
                    <T size={12} color={c.danger}>
                      {fieldErrors.Zone}
                    </T>
                  ) : null}
                </View>
              </>
            ) : (
              <>
                <Input
                  label="Business name"
                  variant="auth"
                  placeholder="Zainab Store"
                  value={f.Business || ''}
                  errorText={fieldErrors.Business}
                  on={(v) => updateField('Business', v)}
                />
                <Input
                  label="Pickup address"
                  variant="auth"
                  placeholder="123 Gulberg III, Lahore"
                  value={f['Pickup address'] || ''}
                  errorText={fieldErrors['Pickup address']}
                  on={(v) => updateField('Pickup address', v)}
                />
              </>
            )}
            <View style={{ gap: 4 }}>
              <Check
                title="I agree to S2C Terms and Privacy Policy"
                checked={f.Terms === 'Yes'}
                on={(v) => updateField('Terms', v ? 'Yes' : 'No')}
              />
              <View
                style={{ flexDirection: 'row', gap: 12, paddingStart: 30 }}
              >
                <B
                  kind="link"
                  title="Terms"
                  on={() => go('Terms and conditions')}
                />
                <B
                  kind="link"
                  title="Privacy policy"
                  on={() => go('Privacy policy')}
                />
              </View>
              {fieldErrors.Terms ? (
                <T size={12} color={c.danger}>
                  {fieldErrors.Terms}
                </T>
              ) : null}
            </View>
          </>
        )}

        {verify && (
          <>
            <OtpBoxes
              length={6}
              value={f.OTP || ''}
              invalid={otpInvalid}
              errorText={fieldErrors.OTP || error}
              onChange={(code) => {
                updateField('OTP', code);
                if (error) patch({ error: '' });
              }}
            />
            {f.flow === 'Reset' && (
              <Input
                label="Password"
                variant="auth"
                value={f.Password || ''}
                errorText={fieldErrors.Password}
                on={(v) => updateField('Password', v)}
              />
            )}
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
              }}
            >
              {resendSeconds > 0 ? (
                <Sub size={13}>Resend code in {resendSeconds}s</Sub>
              ) : (
                <B
                  kind="link"
                  title="Resend code"
                  on={() => {
                    setResendSeconds(30);
                    void run(
                      () =>
                        api.call('auth/otp', {
                          Phone: f.Phone,
                          Role: f.Role || 'Seller',
                        }),
                      'New verification code sent.',
                    );
                  }}
                />
              )}
              <B kind="link" title="Change number" on={() => back()} />
            </View>
          </>
        )}

        {page === 'Reset password' && (
          <Input
            label="Phone"
            variant="auth"
            value={f.Phone || ''}
            errorText={fieldErrors.Phone}
            on={(v) => updateField('Phone', v)}
          />
        )}

        <B
          busy={busy}
          title={
            login
              ? 'Sign in'
              : verify
                ? 'Verify code'
                : 'Send verification code'
          }
          on={submit}
        />
      </Panel>

      {verify && (
        <Panel variant="warm">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View
              style={{
                width: 38,
                height: 38,
                borderRadius: 10,
                backgroundColor: c.primarySoft,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <ShieldCheck size={18} color={c.primaryPressed} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <T size={14} semibold color={c.text}>
                WhatsApp & SMS security
              </T>
              <Sub size={12}>
                Verification codes expire after 2 minutes. Never share your code
                with anyone.
              </Sub>
            </View>
          </View>
        </Panel>
      )}

      {login && (
        <View style={{ gap: 6, alignItems: 'center' }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 4,
            }}
          >
            <Sub size={14}>New to S2C?</Sub>
            <B
              kind="link"
              title="Create account"
              on={() => {
                patch({ f: { Role: f.Role || 'Seller' }, step: 0 });
                go('Register');
              }}
            />
          </View>
          <B
            kind="link"
            title="Forgot password"
            on={() => {
              patch({ f: { Role: f.Role || 'Seller', Phone: f.Phone } });
              go('Reset password');
            }}
          />
        </View>
      )}
    </View>
  );
}
