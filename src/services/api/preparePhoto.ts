import * as ImageManipulator from 'expo-image-manipulator';

/** Convierte la selección a JPEG antes de fijar la carga que se podrá reintentar. */
export async function preparePhoto(uri: string, width: number): Promise<string> {
  const image = await ImageManipulator.manipulateAsync(uri, width > 1600 ? [{ resize: { width: 1600 } }] : [], { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG });
  return image.uri;
}
