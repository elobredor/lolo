/**
 * uploadPhoto
 *
 * Uploads a compressed local image URI to the backend via multipart/form-data.
 * The backend accepts photos on POST /api/cases (multipart) and returns
 * the hosted URL inside the created case response.
 *
 * This utility is used by the report screen *before* creating the case,
 * but the actual upload happens as part of the case creation payload —
 * there is no separate pre-upload endpoint.
 *
 * Usage:
 *   const formData = buildPhotoFormData(localUri, 'photo.jpg');
 *   // attach to case creation request
 */
import { File } from 'expo-file-system';
import { Platform } from 'react-native';

export interface PhotoFile {
	uri:  string;
	name: string;
	type: string;
}

/**
 * Builds a PhotoFile descriptor from a local URI.
 * The name is derived from the URI tail; defaults to 'photo.jpg'.
 */
export function buildPhotoFile(uri: string): PhotoFile {
	const segments = uri.split('/');
	const filename  = segments[segments.length - 1] ?? 'photo.jpg';
	const ext       = filename.split('.').pop()?.toLowerCase() ?? 'jpg';
	const mime      = ext === 'png' ? 'image/png' : 'image/jpeg';

	return { uri, name: filename, type: mime };
}

/**
 * Appends a photo to an existing FormData object under the key `photos`.
 * React Native's FormData accepts { uri, name, type } as a file value.
 */
export async function appendPhotoToForm(form: FormData, photo: PhotoFile, field = 'photo'): Promise<void> {
  if (Platform.OS === 'web') {
    const response = await fetch(photo.uri);
    const blob = await response.blob();
    if (blob.size > 5 * 1024 * 1024) throw new Error('La foto supera el límite de 5 MiB.');
    form.append(field, blob, photo.name);
  } else {
    form.append(field, photo as unknown as Blob);
  }
}

/**
 * Checks whether the file at `uri` is readable and within the size limit.
 * Throws if the file is too large (default: 5 MB).
 *
 * SDK 54 sacó `getInfoAsync` del módulo principal de `expo-file-system` (vive
 * en `/legacy`; la API nueva expone `new File(uri).size`). La versión anterior
 * de esta función seguía llamándolo: lanzaba `TypeError`, su propio `catch` se
 * lo tragaba porque el mensaje no empezaba con "La foto", y el límite nunca se
 * verificaba. Ahora la medición está aislada en el `try` y el `throw` del
 * límite queda fuera, donde nada puede silenciarlo.
 */
export async function assertPhotoSize(uri: string, maxMb = 5): Promise<void> {
	let bytes: number | null = null;

	try {
		bytes = new File(uri).size;
	} catch {
		// Ruta ilegible o esquema no soportado: no bloqueamos la subida por esto.
		return;
	}

	if (bytes == null) return;

	const mb = bytes / (1024 * 1024);
	if (mb > maxMb) {
		throw new Error(`La foto pesa ${mb.toFixed(1)} MB. El límite es ${maxMb} MB.`);
	}
}
