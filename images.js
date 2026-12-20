'use strict';

const StencilImages = (() => {
  function testPixel() {
    const image = document.createElement('canvas');
    image.width = image.height = 1;
    image.getContext('2d').fillRect(0, 0, 1, 1);
    return image;
  }

  async function decode(file) {
    const header = new DataView(await file.slice(0, 24).arrayBuffer());
    if (header.byteLength < 24 || header.getUint32(0) !== 0x89504e47 ||
        header.getUint32(4) !== 0x0d0a1a0a) {
      throw new Error('Invalid PNG');
    }

    const width = header.getUint32(16);
    const height = header.getUint32(20);
    if (width * height > 16777216 || Math.max(width, height) > 16384) {
      throw new RangeError('Use a PNG up to 16 MP and 16,384 px per side.');
    }
    return createImageBitmap(file, { imageOrientation: 'none' });
  }

  return { decode, testPixel };
})();