import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { MEDICAL_DISCLAIMER } from '@/components/legal-links';
import { Body, Button, Card, Checkbox, ErrorText, Field, Heading, Screen, Title, YesNo } from '@/components/ui';
import { colors, font, LEGAL_URLS, space, SUPPORT_EMAIL, TERMS_VERSION } from '@/constants/theme';
import { isAdult } from '@/lib/age';
import { useAuth } from '@/lib/auth';
import { SCREENING_QUESTIONS, screeningComplete, screeningFlagged, type ScreeningAnswers } from '@/lib/screening';
import { supabase } from '@/lib/supabase';

type Step = 'age' | 'underage' | 'screening' | 'about' | 'consent';

export default function Onboarding() {
  const { session, profile, refreshProfile, signOut } = useAuth();
  const [step, setStep] = useState<Step>('age');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Age gate: neutral (doesn't hint at the required age), birth date is not stored.
  const [month, setMonth] = useState('');
  const [day, setDay] = useState('');
  const [year, setYear] = useState('');

  const [answers, setAnswers] = useState<ScreeningAnswers>({});
  const [clearanceAck, setClearanceAck] = useState(false);

  const [name, setName] = useState(profile?.full_name ?? '');
  const [goals, setGoals] = useState('');
  const [equipment, setEquipment] = useState('');
  const [days, setDays] = useState('');

  const [agreeTerms, setAgreeTerms] = useState(false);
  const [agreeRisk, setAgreeRisk] = useState(false);
  const [agreeHealthData, setAgreeHealthData] = useState(false);

  const flagged = screeningFlagged(answers);

  const checkAge = () => {
    setError(null);
    const birth = { year: Number(year), month: Number(month), day: Number(day) };
    if (!year || !month || !day) return setError('Please enter your full date of birth.');
    if (isAdult(birth)) setStep('screening');
    else if (birth.year > 1900 && birth.month >= 1 && birth.month <= 12) setStep('underage');
    else setError('Please enter a valid date.');
  };

  const finish = async () => {
    if (!session) return;
    setError(null);
    if (!name.trim()) return setError('Please enter your name.');
    if (!agreeTerms || !agreeRisk || !agreeHealthData) return setError('Please review and accept each item to continue.');
    setSaving(true);
    const now = new Date().toISOString();
    const { error: dbError } = await supabase
      .from('profiles')
      .update({
        full_name: name.trim(),
        is_adult: true,
        goals: goals.trim() || null,
        equipment: equipment.trim() || null,
        training_days_per_week: days ? Math.min(7, Math.max(0, Number(days))) : null,
        screening: { ...answers, clearance_acknowledged: flagged ? clearanceAck : undefined },
        screening_flagged: flagged,
        accepted_terms_version: TERMS_VERSION,
        accepted_terms_at: now,
        onboarded_at: now,
      })
      .eq('id', session.user.id);
    setSaving(false);
    if (dbError) return setError(dbError.message);
    await refreshProfile();
  };

  if (step === 'underage') {
    return (
      <Screen>
        <Title>Sorry, we can’t create your account</Title>
        <Body>BeeStrong coaching is only available to adults right now.</Body>
        <Body muted>Questions? Email {SUPPORT_EMAIL}.</Body>
        <Button title="Sign out" variant="secondary" onPress={signOut} />
      </Screen>
    );
  }

  if (step === 'age') {
    return (
      <Screen>
        <Title>Welcome to BeeStrong</Title>
        <Body muted>First, what’s your date of birth? We only use it to confirm eligibility and don’t store it.</Body>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <View style={{ flex: 1 }}>
            <Field label="Month" value={month} onChangeText={setMonth} keyboardType="number-pad" maxLength={2} placeholder="MM" />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Day" value={day} onChangeText={setDay} keyboardType="number-pad" maxLength={2} placeholder="DD" />
          </View>
          <View style={{ flex: 1.4 }}>
            <Field label="Year" value={year} onChangeText={setYear} keyboardType="number-pad" maxLength={4} placeholder="YYYY" />
          </View>
        </View>
        <ErrorText message={error} />
        <Button title="Continue" onPress={checkAge} />
        <Button title="Sign out" variant="ghost" onPress={signOut} />
      </Screen>
    );
  }

  if (step === 'screening') {
    const complete = screeningComplete(answers);
    return (
      <Screen>
        <Title>Health check</Title>
        <Body muted>
          These questions help your coach keep your training safe. Your answers are private and only visible to your coach.
        </Body>
        {SCREENING_QUESTIONS.map((q) => (
          <Card key={q.id}>
            <YesNo label={q.text} value={answers[q.id]} onChange={(v) => setAnswers((a) => ({ ...a, [q.id]: v }))} />
          </Card>
        ))}
        {flagged ? (
          <Card style={{ borderColor: colors.accent }}>
            <Heading>Check with your doctor first</Heading>
            <Body>
              Because you answered yes to at least one question, please get clearance from your doctor or another qualified
              health professional before starting. Your coach will also see this and adjust your plan.
            </Body>
            <Checkbox
              label="I understand and will talk to a health professional before exercising."
              checked={clearanceAck}
              onChange={setClearanceAck}
            />
          </Card>
        ) : null}
        <ErrorText message={error} />
        <Button
          title="Continue"
          disabled={!complete || (flagged && !clearanceAck)}
          onPress={() => setStep('about')}
        />
      </Screen>
    );
  }

  if (step === 'about') {
    return (
      <Screen>
        <Title>About you</Title>
        <Field label="Your name" value={name} onChangeText={setName} autoComplete="name" />
        <Field
          label="Your goals"
          value={goals}
          onChangeText={setGoals}
          multiline
          placeholder="e.g. Get stronger, feel confident in the gym, run a 10K"
        />
        <Field
          label="Equipment you have"
          value={equipment}
          onChangeText={setEquipment}
          multiline
          placeholder="e.g. Full gym, or dumbbells and bands at home"
        />
        <Field
          label="Days per week you can train"
          value={days}
          onChangeText={setDays}
          keyboardType="number-pad"
          maxLength={1}
          placeholder="3"
        />
        <ErrorText message={error} />
        <Button title="Continue" onPress={() => (name.trim() ? (setError(null), setStep('consent')) : setError('Please enter your name.'))} />
      </Screen>
    );
  }

  return (
    <Screen>
      <Title>Before you start</Title>
      <Card>
        <Body>{MEDICAL_DISCLAIMER}</Body>
      </Card>
      <Checkbox label="I agree to the Terms of Use and Privacy Policy" checked={agreeTerms} onChange={setAgreeTerms}>
        <Text style={{ color: colors.text, fontSize: font.md, lineHeight: 22 }}>
          I agree to the{' '}
          <Text style={{ color: colors.accent }} onPress={() => WebBrowser.openBrowserAsync(LEGAL_URLS.terms)}>
            Terms of Use
          </Text>{' '}
          and{' '}
          <Text style={{ color: colors.accent }} onPress={() => WebBrowser.openBrowserAsync(LEGAL_URLS.privacy)}>
            Privacy Policy
          </Text>
          .
        </Text>
      </Checkbox>
      <Checkbox
        label="I understand exercise has risks, I am choosing to participate, and I will stop and seek help if something feels wrong."
        checked={agreeRisk}
        onChange={setAgreeRisk}
      />
      <Checkbox
        label="I consent to BeeStrong storing my health check answers, workout logs and check-ins (including any pain or injury notes) so my coach can coach me. I can delete my account and this data at any time."
        checked={agreeHealthData}
        onChange={setAgreeHealthData}
      />
      <ErrorText message={error} />
      <Button title="Start training" onPress={finish} loading={saving} />
    </Screen>
  );
}
