Gridlock wPlace Stencil 1.1.2 extension for Chrome browsers

UPDATE FROM 1.0
Extract the complete ZIP to a new folder and disable the old extension.
Follow steps 3–5 below with the new folder. Keep the old folder for rollback.
The manifest loads several scripts, so copying only stencil.js will not work.

INSTALL
1. Extract this ZIP to a folder you plan to keep.
2. Disable older Wplace stencil extensions or userscripts for the first test.
3. Open chrome://extensions and turn on Developer mode.
4. Click Load unpacked and select the folder containing manifest.json.
5. Reload https://wplace.live/ and wait for READY in the upper left.
   Drag the header to move the panel. The dotted "Drag to move" grip turns
   mint green on hover and while dragging. It stays visible when you
   collapse the panel with the minus button.

FIRST TEST
Zoom in until you can easily distinguish cells. Leave painting mode first.
Press Test pixel and click one cell. The black square should fill that cell
beneath the blue pin. Move the cursor away and click a different cell.
Wplace can move its selection pin. The black square and the tile and pixel
numbers in Gridlock should stay fixed. Pan away and return, then zoom with
your cursor away from the square. Press Reset to remove it and click again.

USING AN IMAGE
Choose image accepts PNG, JPEG, WebP, AVIF, GIF and BMP. Animated images
use a single still frame. Click the cell where the top-left corner belongs.
Each source pixel, including transparent padding, takes up one Wplace cell.
If the panel says LOCKED but the corner looks empty, zoom out and look
down and to the right of the selected cell.
Images start at 50% opacity. Test pixel uses
100% and leaves your image opacity setting alone. Grid adds thin lines inside
the image when cells are at least six screen pixels wide.

Hide / Show  •  Keep the same image and coordinates.
Reset        •  Remove the guide and wait for one new map click.
Clear        •  Remove the guide, discard the image and stop placing.

The extension draws a local reference only. It sends no requests, paints
no pixels and stores no data across reloads. Normal Wplace clicks still
work, including painting actions if you are in paint mode. Images are limited
to 16,777,216 pixels in total and 16,384 pixels per side.

DEVELOPMENT
The extension runs directly from this folder with no build step. The
manifest loads the isolated scripts in order. Keep stencil.js last.

  map.js       Connects to MapLibre in the page and sends numeric events.
  grid.js      Decodes camera and click events and computes pixel bounds.
  images.js    Decodes images and checks their dimensions.
  renderer.js  Draws the stencil and optional grid on a separate canvas.
  panel.js     Handles the panel layout, controls, movement and labels.
  stencil.js   Owns placement, image lifetime and the map connection state.

During map setup, map.js temporarily wraps getContext and, synchronously,
Function.prototype.call. The wrappers are restored when the map is found.
The renderer uses a 2,048 by 2,048 tile world with 1,000 cells per tile.
It follows fractional positions during movement and raster alignment at rest.
It clears the previous image bounds, including the last visible grid line.
A pure pan leaves the controls alone. The bridge skips projection when
the camera is unchanged.

Run the optional tests from this directory with Node.js 20 or newer.
  node --test tests/grid.test.cjs

After editing a script, reload the extension in chrome://extensions and
refresh Wplace. Repeat FIRST TEST above to verify the live map connection.

LIMITS
A site update to map initialization, the world dimensions or projection
may require an extension update. Only a flat, north-up view is supported.
If the panel keeps waiting, check the extension is enabled on wplace.live,
then reload that tab. If it persists, report the panel message, browser
version and any errors under Gridlock on chrome://extensions.
If alignment appears off, use Test pixel, move the pointer away, and
compare the same cell before and after zooming. Include the panel in both
screenshots so the coordinates and scale are visible.
