/**
 * Choose a file for an attachment (PROMPT.md §7.13): document (expo-document-picker ~58), photo library
 * or camera (expo-image-picker ~58). Photos are resized to at most 1600 px and saved as JPEG 0.8
 * (expo-image-manipulator ~58: manipulate().resize().renderAsync() → saveAsync()). Works on iPhone and web.
 */
import * as DocumentPicker from 'expo-document-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { JPEG_QUALITY, resizeTarget, withExtension } from './logic';

export type PickedFile = { uri: string; name: string; mimeType: string; size: number | null };
export type PickSource = 'file' | 'library' | 'camera';

export class PermissionDeniedError extends Error {}

async function shrinkImage(asset: ImagePicker.ImagePickerAsset): Promise<PickedFile> {
  const target = resizeTarget(asset.width, asset.height);
  const context = ImageManipulator.manipulate(asset.uri);
  if (target !== null) context.resize(target);
  const image = await context.renderAsync();
  const result = await image.saveAsync({ compress: JPEG_QUALITY, format: SaveFormat.JPEG });
  const name = withExtension(asset.fileName ?? `Foto-${Date.now()}`, 'jpg');
  return { uri: result.uri, name, mimeType: 'image/jpeg', size: null };
}

export async function pickFile(source: PickSource): Promise<PickedFile | null> {
  if (source === 'file') {
    const result = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true, multiple: false });
    const asset = result.canceled ? undefined : result.assets[0];
    if (asset === undefined) return null;
    return {
      uri: asset.uri,
      name: asset.name,
      mimeType: asset.mimeType ?? 'application/octet-stream',
      size: asset.size ?? null,
    };
  }
  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) throw new PermissionDeniedError('camera');
  }
  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['images'],
    quality: 1,
    allowsEditing: false,
  };
  const result =
    source === 'camera'
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options);
  const asset = result.canceled ? undefined : result.assets[0];
  return asset === undefined ? null : shrinkImage(asset);
}
