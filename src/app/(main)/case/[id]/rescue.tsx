import { useLocalSearchParams } from 'expo-router';
import { RescueActions } from '@/features/case/RescueActions';
export default function RescueScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <RescueActions key={id} id={id} />;
}
