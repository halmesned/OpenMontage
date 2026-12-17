import { IBMPlexSansArabic_400Regular, IBMPlexSansArabic_500Medium, IBMPlexSansArabic_600SemiBold, IBMPlexSansArabic_700Bold } from '@expo-google-fonts/ibm-plex-sans-arabic';

export const fontFiles = {
  IBMPlexSansArabic_400Regular, IBMPlexSansArabic_500Medium, IBMPlexSansArabic_600SemiBold, IBMPlexSansArabic_700Bold,
};
/** RN picks the face by family name, not by fontWeight, so map weights to families. */
export function family(weight: string): string {
  return weight === '700' ? 'IBMPlexSansArabic_700Bold'
    : weight === '600' ? 'IBMPlexSansArabic_600SemiBold'
    : weight === '500' ? 'IBMPlexSansArabic_500Medium'
    : 'IBMPlexSansArabic_400Regular';
}
