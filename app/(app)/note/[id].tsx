import { useLocalSearchParams } from 'expo-router';

import { NoteEditorScreen } from '@/features/notes/NoteEditorScreen';
import type { NoteTarget } from '@/features/notes/repository';
import { NOTE_TARGET_TYPES } from '@/shared/models/enums';

export default function NoteRoute() {
  const { id, areaId, targetType, targetRef } = useLocalSearchParams<{
    id: string;
    areaId?: string;
    targetType?: string;
    targetRef?: string;
  }>();
  const type = NOTE_TARGET_TYPES.find((t) => t === targetType);
  const target: NoteTarget | undefined =
    type !== undefined && targetRef !== undefined && targetRef !== '' ? { type, ref: targetRef } : undefined;
  return <NoteEditorScreen noteId={id === 'new' ? undefined : id} areaId={areaId} target={target} />;
}
