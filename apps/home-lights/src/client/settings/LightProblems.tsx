import { Text } from '@mantine/core';

// What a vendor's error banner is about, each problem in words
export function LightProblems({ problems }: { problems: string[] }) {
  return problems.map((problem) => (
    <Text key={problem} size="sm" c="red">
      {problem}
    </Text>
  ));
}
