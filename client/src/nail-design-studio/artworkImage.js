export const isStickerImage = value => typeof value === 'string' && value.length <= 850000 &&
  /^data:image\/(?:webp|png);base64,[A-Za-z0-9+/]+=*$/.test(value);

export const artworkImageFormats = ['image/png', 'image/jpeg', 'image/webp'];

export async function loadArtworkImage(file, { maxEdge, quality = .9, maxEncodedSize = 850000 }) {
  if (!artworkImageFormats.includes(file.type)) {
    throw new Error('Choose a PNG, JPG, or WebP image.');
  }
  if (file.size > 15 * 1024 * 1024) throw new Error('Choose an image under 15 MB.');
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const ratio = Math.min(1, maxEdge / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio));
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    const src = canvas.toDataURL('image/webp', quality);
    if (!isStickerImage(src) || src.length > maxEncodedSize) throw new Error('This image is too large to save. Try a smaller copy.');
    return { src, name: file.name.replace(/\.[^.]+$/, '').trim().slice(0, 64) };
  } finally {
    URL.revokeObjectURL(url);
  }
}
