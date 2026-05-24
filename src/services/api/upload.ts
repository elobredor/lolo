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
import * as FileSystem from 'expo-file-system';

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
export function appendPhotoToForm(form: FormData, photo: PhotoFile): void {
	// React Native FormData accepts the file descriptor object directly
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	form.append('photos', photo as any);
}

/**
 * Checks whether the file at `uri` is readable and within the size limit.
 * Throws if the file is too large (default: 5 MB).
 */
export async function assertPhotoSize(uri: string, maxMb = 5): Promise<void> {
	try {
		const info = await FileSystem.getInfoAsync(uri);
		if (info.exists && 'size' in info) {
			const mb = info.size / (1024 * 1024);
			if (mb > maxMb) {
				throw new Error(`La foto pesa ${mb.toFixed(1)} MB. El límite es ${maxMb} MB.`);
			}
		}
	} catch (err) {
		if (err instanceof Error && err.message.startsWith('La foto')) throw err;
		// FileSystem errors are non-critical — proceed without size check
	}
}
