'use strict';

const StencilImages = (() => {
  function testPixel() {
    const image = document.createElement('canvas');
    image.width = image.height = 1;
    image.getContext('2d').fillRect(0, 0, 1, 1);
    return image;
  }

  function checkSize(width, height) {
    if (width * height > 16777216 || Math.max(width, height) > 16384) {
      throw new RangeError('Use an image up to 16 MP and 16,384 px per side.');
    }
  }

  async function decode(file) {
    // Keep the early PNG size check. Let Chrome identify other raster formats.
    const header = new DataView(await file.slice(0, 24).arrayBuffer());
    const png = header.byteLength >= 24 && header.getUint32(0) === 0x89504e47 &&
      header.getUint32(4) === 0x0d0a1a0a;
    if (png) checkSize(header.getUint32(16), header.getUint32(20));

    const image = await createImageBitmap(file, { imageOrientation: png ? 'none' : 'from-image' });
    try {
      checkSize(image.width, image.height);
      return image;
    } catch (error) {
      image.close();
      throw error;
    }
  }

  return { decode, testPixel };
})();
