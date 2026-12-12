import * as WebBrowser from 'expo-web-browser';
import { Text, View } from 'react-native';

import { colors, font, LEGAL_URLS, space } from '@/constants/theme';

export function LegalLinks() {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'center', gap: space.lg }}>
      <Text
        accessibilityRole="link"
        onPress={() => WebBrowser.openBrowserAsync(LEGAL_URLS.terms)}
        style={{ color: colors.textMuted, fontSize: font.sm, textDecorationLine: 'underline' }}>
        Terms of Use
      </Text>
      <Text
        accessibilityRole="link"
        onPress={() => WebBrowser.openBrowserAsync(LEGAL_URLS.privacy)}
        style={{ color: colors.textMuted, fontSize: font.sm, textDecorationLine: 'underline' }}>
        Privacy Policy
      </Text>
    </View>
  );
}

export const MEDICAL_DISCLAIMER =
  'BeeStrong provides fitness coaching, not medical care. It is not a medical device and does not diagnose, treat, cure, or prevent any condition. Talk to your doctor before starting a new exercise program. Stop and seek medical help if you feel chest pain, dizziness, or shortness of breath.';
