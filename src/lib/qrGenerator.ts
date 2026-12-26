import QRCode from 'qrcode';

export interface QrCodeOptions {
  width?: number;
  margin?: number;
  color?: {
    dark?: string;
    light?: string;
  };
}

/**
 * Generate a PNG Data URL from a given text or URL
 */
export async function generateQrDataUrl(
  text: string, 
  options?: QrCodeOptions
): Promise<string> {
  try {
    return await QRCode.toDataURL(text, {
      width: options?.width || 320,
      margin: options?.margin ?? 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: options?.color?.dark || '#0f172a',
        light: options?.color?.light || '#ffffff',
      },
    });
  } catch (error) {
    console.error('Failed to generate QR data URL:', error);
    throw error;
  }
}

/**
 * Generate an SVG string representation of the QR code
 */
export async function generateQrSvgString(
  text: string,
  options?: QrCodeOptions
): Promise<string> {
  try {
    return await QRCode.toString(text, {
      type: 'svg',
      width: options?.width || 320,
      margin: options?.margin ?? 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: options?.color?.dark || '#0f172a',
        light: options?.color?.light || '#ffffff',
      },
    });
  } catch (error) {
    console.error('Failed to generate QR SVG:', error);
    throw error;
  }
}
