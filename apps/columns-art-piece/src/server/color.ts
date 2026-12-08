import { convertRgbToFirmwareColor, type Rgb } from 'rvl-color';

function readHexColor(hex: string): Rgb {
  const [red, green, blue] = [1, 3, 5].map((offset) =>
    parseInt(hex.slice(offset, offset + 2), 16)
  );
  return { red, green, blue };
}

export function convertHexToFirmwareColor(hex: string) {
  return convertRgbToFirmwareColor(readHexColor(hex));
}
