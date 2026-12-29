import { Alert, Stack } from '@mantine/core';
import { IconAlertTriangle, IconPlugConnectedX } from '@tabler/icons-react';

type Props = {
  // The vendor's name, as each banner's title starts
  vendor: string;
  problem: boolean;
  missingNames: string[];
};

// A vendor's two banners: red when its stored lights have a problem, and
// yellow when some are missing, by name. The red one is only a title, to stay
// small on a phone, and the Settings tab says what the problems are
export function LightBanners({ vendor, problem, missingNames }: Props) {
  if (!problem && missingNames.length === 0) {
    return null;
  }
  return (
    <Stack gap="xs" mb="md">
      {problem && (
        <Alert
          color="red"
          title={`${vendor} Configuration Error`}
          icon={<IconAlertTriangle />}
        />
      )}
      {missingNames.length > 0 && (
        <Alert
          color="yellow"
          title={`${vendor} lights missing`}
          icon={<IconPlugConnectedX />}
        >
          {missingNames.join(', ')}
        </Alert>
      )}
    </Stack>
  );
}
