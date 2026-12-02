import { supportedLanguages } from '@cgb/i18n';
import { useTranslation } from 'react-i18next';
import { useCurrentEmployee } from '../identity/currentEmployee';
import { changeLanguage, currentLanguage } from '../../shared/i18n';
import { themePreferences, useTheme } from '../../shared/theme/ThemeProvider';
import { AppText } from '../../shared/ui/AppText';
import { Card } from '../../shared/ui/Card';
import { OptionGroup } from '../../shared/ui/OptionGroup';
import { Screen } from '../../shared/ui/Screen';
import { ScreenHeader } from '../../shared/navigation/ScreenHeader';

export function SettingsScreen() {
  const { t } = useTranslation();
  const { preference, setPreference } = useTheme();
  const employee = useCurrentEmployee();

  return (
    <>
      <ScreenHeader title={t('settings.title')} />
      <Screen safeTop={false}>
        <Card>
          <AppText variant="title">{employee.fullName}</AppText>
          <AppText tone="secondary">
            {employee.employeeId} · {employee.departmentName}
          </AppText>
        </Card>
        <Card>
          <OptionGroup
            label={t('common.language')}
            selected={currentLanguage()}
            onSelect={(language) => void changeLanguage(language)}
            options={supportedLanguages.map((value) => ({
              value,
              label: t(`settings.languages.${value}`),
            }))}
          />
        </Card>
        <Card>
          <OptionGroup
            label={t('common.theme')}
            selected={preference}
            onSelect={setPreference}
            options={themePreferences.map((value) => ({
              value,
              label: t(`settings.themes.${value}`),
            }))}
          />
        </Card>
      </Screen>
    </>
  );
}
