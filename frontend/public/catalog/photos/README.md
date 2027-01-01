# Local catalog image assets

Generated with the built-in `imagegen` tool for Mission 02. These are synthetic demo product photographs, not manufacturer photos or verified specifications. Product assets belong in the application; PR evidence screenshots are stored outside the repository.

All assets use the prompt below, substituting SUBJECT from the table. No external source images were used.

```text
Use case: product-mockup. Asset type: ecommerce bicycle demo catalog photograph, landscape 4:3 composition. Subject: SUBJECT. Photorealistic product studio photography, pale warm gray seamless background, soft natural shadow on floor, realistic materials. Single object only, centered with generous margin, entire object visible except intentional close-up. Bikes in full right-facing side profile with both wheels intact. No people, lettering, logos, watermark, captions or borders. Clearly distinct bike geometry consistent with specified category.
```

| File | SUBJECT |
|---|---|
| r1-black.png | matte jet BLACK gravel road bicycle, rigid carbon fork, thin gravel tyres, drop handlebar, black bar tape, double triangle frame, no orange anywhere |
| r1-green.png | sage GREEN gravel road bicycle, rigid carbon fork, thin gravel tyres, drop handlebar, black bar tape, double triangle frame |
| trail.png | olive GREEN hardtail mountain bicycle, front suspension fork, wide knobby tyres, flat handlebar |
| urban.png | navy BLUE city commuter bicycle, flat handlebar, slim slick tyres, rear luggage rack, full fenders |
| sprint.png | pearl WHITE aerodynamic road racing bicycle, deep black carbon rims, drop handlebars, rigid fork |
| summit.png | burgundy RED full suspension mountain bicycle, rear shock, large knobby tyres, front suspension fork |
| city.png | warm CREAM step through city bicycle, low curved frame, brown saddle, wicker front basket, full fenders |
| contend.png | cobalt BLUE endurance road bicycle, drop handlebar, narrow tyres, black shallow rims, sloping top tube |
| escape.png | SILVER hybrid fitness bicycle, flat handlebar, narrow tyres, straight top tube, no basket |
| helmet.png | bright ORANGE ventilated cycling helmet, black straps, black EPS interior, three quarter view |
| bottle.png | smoky translucent BLUE cycling water bottle, dark blue grip band, black sports cap, three quarter view |
| r1-closeup.png | close-up product photography of matte jet BLACK gravel bicycle drivetrain, crankset chainring rear cassette and chain, only black and metallic components, cropped detailed mechanical view |
| helmet-closeup.png | close-up product photography of the inside of a bright ORANGE cycling helmet, black EPS foam padding, adjustment dial and black chin straps |


## Accessory and macro prompts (final assets)

The following files use standalone prompts in place of the generic bicycle prompt above. They were regenerated to ensure the correct object and framing. Use case: product-mockup; landscape 4:3; photorealistic ecommerce photography; pale warm gray seamless studio backdrop and soft shadow; no text, brand name, watermark, people or borders.

- `helmet.png`: A single ORANGE BICYCLE HELMET, protective headwear, orange hard shell with ventilation holes, black chin straps. Three-quarter side view showing the complete helmet. No bicycle, wheels, frame or vehicle anywhere.
- `bottle.png`: A single translucent BLUE SPORTS WATER BOTTLE with a BLACK push-pull drinking cap. 650ml cycling squeeze bottle standing upright, close product view. No bicycle, wheels, helmet, people or other objects.
- `r1-closeup.png`: EXTREME CLOSE-UP MACRO PHOTOGRAPH of a BLACK gravel bicycle drivetrain only: chainring, crank arm, chain and metallic rear cassette. The full bicycle must NOT be shown. Crop tightly around these mechanical components; wheels mostly outside the image. Black frame sections, no orange or green.
- `helmet-closeup.png`: MACRO CLOSE-UP photograph of the INTERIOR of an ORANGE cycling HELMET: black EPS foam, soft gray pads, adjustment dial, chin straps, orange edge. The frame should be filled by this helmet. No bicycle or vehicle.

Card thumbnails use 400 and 800 pixel WebP copies of the local PNGs. Rebuild
each size with `magick source.png -resize 400x -quality 84 source-400.webp`
and the corresponding 800 pixel width. Detail pages retain the original PNG.
