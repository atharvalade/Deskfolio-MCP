# Extension Icons

## Current Status: Icons Disabled
The extension currently runs without custom icons to avoid loading errors. Chrome will use default extension icons.

## To Add Icons Later
If you want to add custom icons, create the following files in this folder:
- icon16.png (16x16 pixels)
- icon32.png (32x32 pixels)  
- icon48.png (48x48 pixels)
- icon128.png (128x128 pixels)

Then add this section back to manifest.json:
```json
"icons": {
  "16": "icons/icon16.png",
  "32": "icons/icon32.png",
  "48": "icons/icon48.png",
  "128": "icons/icon128.png"
}
```

## Temporary Solution ✅ IMPLEMENTED
The "icons" section has been removed from manifest.json to prevent loading errors.

## Icon Design Guidelines
- Use the portfolio/finance theme (charts, graphs, money symbols)
- Stick to the purple/blue gradient color scheme (#667eea to #764ba2)
- Keep designs simple and recognizable at small sizes
- Ensure good contrast for visibility
