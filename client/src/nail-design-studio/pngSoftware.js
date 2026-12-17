// Fixed PNG tEXt chunk. The CRC covers the chunk type and the 17 payload bytes.
const softwareChunk = new Uint8Array([
  0, 0, 0, 17, ...Array.from('tEXtSoftware\0AnitaSet', c => c.charCodeAt(0)),
  0x97, 0x2d, 0x1b, 0x49,
]);

export async function withPngSoftware(blob) {
  // The browser encoder supplies the PNG. Insert immediately before its terminal IEND.
  const tail = new Uint8Array(await blob.slice(-12 - softwareChunk.length).arrayBuffer());
  const end = tail.slice(-12);
  if (end.join(',') !== '0,0,0,0,73,69,78,68,174,66,96,130') throw new Error('Incomplete PNG');
  if (softwareChunk.every((byte, index) => byte === tail[index])) return blob;
  return new Blob([blob.slice(0, -12), softwareChunk, blob.slice(-12)], { type: 'image/png' });
}
