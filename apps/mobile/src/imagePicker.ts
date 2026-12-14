import { Platform } from 'react-native';

export interface PickedImage {
  name: string;
  base64: string;
  sizeBytes: number;
}

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);

/**
 * Opens a real image file picker on web (JPG/PNG/WebP, max 5MB).
 * On native without expo-image-picker installed, throws a clear message.
 */
export function pickImageFile(): Promise<PickedImage | null> {
  if (Platform.OS !== 'web' || typeof document === 'undefined') {
    return Promise.reject(
      new Error('Image picker requires web browser or native media permissions.'),
    );
  }

  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/jpeg,image/png,image/webp';
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) {
        resolve(null);
        return;
      }
      if (!ALLOWED.has(file.type.toLowerCase())) {
        reject(new Error('Only JPG, PNG, or WebP images are allowed.'));
        return;
      }
      if (file.size > MAX_BYTES) {
        reject(new Error('Image is too large (maximum 5 MB).'));
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const result = typeof reader.result === 'string' ? reader.result : '';
        if (!result) {
          reject(new Error('Could not read selected image.'));
          return;
        }
        resolve({
          name: file.name,
          base64: result,
          sizeBytes: file.size,
        });
      };
      reader.onerror = () => reject(new Error('Could not read selected image.'));
      reader.readAsDataURL(file);
    };
    input.click();
  });
}
