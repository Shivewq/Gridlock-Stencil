GRIDLOCK 1.0  /  Wplace stencil for desktop Chrome

INSTALL
1. Extract this ZIP to a folder you plan to keep.
2. Disable older Wplace stencil extensions or userscripts for the first test.
3. Open chrome://extensions and turn on Developer mode.
4. Click Load unpacked and select the folder containing manifest.json.
5. Reload https://wplace.live/ and wait for READY in the upper left.
   Move the panel by dragging the header. Use the minus button to collapse it.

FIRST TEST
Zoom in until you can easily distinguish cells. Leave painting mode first.
Press Test pixel and click one cell. The black square should fill that cell
beneath the blue pin. Move the cursor away and click a different cell.
Wplace can move its selection pin. The black square and the tile and pixel
numbers in Gridlock should stay fixed. Pan away and return, then zoom with
your cursor away from the square. Press Reset to remove it and click again.

USING A PNG
Choose PNG replaces the current guide. Click the cell where the top-left
corner of the PNG belongs. Each source pixel, including transparent padding,
takes up one Wplace cell. The PNG starts at 50% opacity. Test pixel uses
100% and leaves your PNG opacity setting alone. Grid adds thin lines inside
the image when cells are at least six screen pixels wide.

Hide / Show  •  Keep the same image and coordinates.
Reset        •  Remove the guide and wait for one new map click.
Clear        •  Remove the guide, discard the image and stop placing.

The extension draws a local reference only. It sends no requests, paints
no pixels and stores no data across reloads. Normal Wplace clicks still
work, including painting actions if you are in paint mode. PNGs are limited
to 16,777,216 pixels in total and 16,384 pixels per side.

HOW IT WORKS
map.js observes the Wplace map's WebGL initialization to acquire MapLibre's
map object. It temporarily wraps getContext and, during synchronous setup,
Function.prototype.call. The wrappers are restored when the map is found.
It passes numeric camera and click data to content.js, which manages the
panel and a separate transparent canvas. It uses a 2,048 by 2,048 tile
world with 1,000 cells per tile and follows native render events. It uses
the map's raster alignment at rest and fractional positions while moving.

LIMITS
A site update to map initialization, the world dimensions or projection
may require an extension update. Only a flat, north-up view is supported.
If the panel keeps waiting, check the extension is enabled on wplace.live,
then reload that tab. If it persists, report the panel message, browser
version and any errors under Gridlock on chrome://extensions.
If alignment appears off, use Test pixel, move the pointer away, and
compare the same cell before and after zooming. Include the panel in both
screenshots so the coordinates and scale are visible.
