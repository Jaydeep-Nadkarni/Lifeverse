const SIZE = 256;
const QUALITIES = [0.86, 0.7, 0.5];
// What the server takes.
const MAX_LENGTH = 80_000;

/**
 * Turns a picture file into a small square JPEG, cut around the middle. Only this small copy leaves
 * the device, without what cameras write into a file, such as the place.
 */
export async function toPhoto(file) {
  let picture;
  try {
    picture = await createImageBitmap(file);
  } catch {
    throw new Error('This picture cannot be read. Try a JPEG or PNG.');
  }
  const side = Math.min(picture.width, picture.height);
  const [left, top] = [(picture.width - side) / 2, (picture.height - side) / 2];
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const pen = canvas.getContext('2d');
  pen.fillStyle = '#fff'; // Behind a see-through PNG.
  pen.fillRect(0, 0, SIZE, SIZE);
  pen.imageSmoothingQuality = 'high';
  pen.drawImage(picture, left, top, side, side, 0, 0, SIZE, SIZE);
  picture.close();
  const tries = QUALITIES.map((quality) => canvas.toDataURL('image/jpeg', quality));
  return tries.find((photo) => photo.length <= MAX_LENGTH) ?? tries.at(-1);
}
