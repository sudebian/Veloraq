# Platform support and limitations

Targeting a platform in Tauri/CI is not equivalent to testing it. Consult VERIFICATION.md for the actual local results.

| Surface         | Requirements / limits                                                                                                                                         |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Windows desktop | MSVC C++ build tools, Windows SDK, WebView2; global hotkey may conflict with another app; installers are unsigned unless owner configures signing             |
| macOS desktop   | Xcode command-line tools and supported WebKit; signing/notarization and permission prompts need real hardware validation                                      |
| Linux desktop   | Tauri WebKitGTK 4.1, GTK and AppIndicator development/runtime packages; global shortcuts/trays depend on compositor; Wayland may reject registration          |
| Browser         | Modern browser, secure origin/localhost for clipboard and crypto; clipboard reads require browser permission; downloads follow browser naming/overwrite rules |
| CLI / SDK       | Node 24, UTF-8 text; no native desktop integration                                                                                                            |

The shortcut opens the palette; selection capture uses explicit Copy then Paste. Automatic accessibility-based selection extraction is not implemented. Closing the desktop window hides it; the tray menu provides Quit. No autostart/background monitoring is configured. Global hotkeys work only while the desktop process is running.

Native result saving creates a new file only. Browser downloads are initiated with suggested names; browsers control final save paths, collision handling, and repeated-download prompts. Renamed-copy export does not rename originals and therefore needs no undo journal. There is no destructive in-place batch rename or file deletion feature.

Images: browser-supported raster input (SVG is not decoded as an input image); output PNG/JPEG/WebP, up to 8192 per dimension and 40 megapixels. Original EXIF/XMP is not preserved through canvas. Image orientation/colors may depend on the WebView codec. Rich metadata/EXIF inspection, animated-image preservation, HEIC, PDF/Office extraction, and arbitrary binary conversion are not implemented. Text-like documents open as UTF-8; binary/NUL-bearing documents are rejected. QR generation is bounded to 2,000 input characters.
