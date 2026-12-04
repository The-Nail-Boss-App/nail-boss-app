export const isStickerImage = value => typeof value === 'string' && value.length <= 850000 &&
  /^data:image\/(?:webp|png);base64,[A-Za-z0-9+/]+=*$/.test(value);
