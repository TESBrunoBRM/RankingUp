// Inspect GIF structure, rather than counting byte patterns inside LZW data.
function inspectGif(bytes) {
  if (!['GIF87a', 'GIF89a'].includes(bytes.subarray(0, 6).toString('ascii')) || bytes.length < 14) throw Error('Invalid GIF header');
  const width = bytes.readUInt16LE(6), height = bytes.readUInt16LE(8);
  let offset = 13 + ((bytes[10] & 128) ? 3 * (2 ** ((bytes[10] & 7) + 1)) : 0);
  let frames = 0, duration = 0, delay = 0, trailer = false;
  const blocks = () => {
    while (offset < bytes.length) {
      const size = bytes[offset++];
      if (!size) return;
      offset += size;
      if (offset > bytes.length) throw Error('Truncated GIF data');
    }
    throw Error('Missing GIF block terminator');
  };
  while (offset < bytes.length) {
    const token = bytes[offset++];
    if (token === 0x3b) { trailer = true; break; }
    if (token === 0x21) {
      const label = bytes[offset++];
      if (label === 0xf9) {
        if (bytes[offset] !== 4 || offset + 6 > bytes.length) throw Error('Invalid GIF control block');
        delay = bytes.readUInt16LE(offset + 2) * 10;
      }
      blocks();
    } else if (token === 0x2c) {
      if (offset + 9 > bytes.length) throw Error('Truncated GIF frame');
      const packed = bytes[offset + 8];
      offset += 9 + ((packed & 128) ? 3 * (2 ** ((packed & 7) + 1)) : 0);
      offset++; // LZW minimum code size.
      blocks();
      frames++; duration += delay; delay = 0;
    } else throw Error(`Invalid GIF block at ${offset - 1}`);
  }
  if (!trailer || !width || !height || frames < 2 || duration <= 0) throw Error('GIF has no valid animation');
  return { width, height, frames, durationMs: duration };
}
module.exports = { inspectGif };
