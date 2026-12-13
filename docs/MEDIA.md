# PhoticAPI · media kit

**Give the physical world an API.**
The physical world, programmable.
Observe. Decode. Connect.

![PhoticAPI social card](brand/social.png)

The mark follows a beam through a cut optical element into three digital outputs. Its vector geometry is defined in [the brand generator](../tools/brand.mjs). The two publication layouts use the [actual rendered synthetic crop and event](../tools/cards.mjs).

| Use | Vector | Transparent PNG |
|---|---|---|
| Dark backgrounds | [Wordmark](brand/wordmark-dark.svg) · [Icon](brand/icon-dark.svg) | [Wordmark](brand/wordmark-dark.png) · [512 px app icon](brand/icon-dark.png) |
| Primary on white or gray | [Wordmark](brand/wordmark-light.svg) · [Icon](brand/icon-light.svg) | [Wordmark](brand/wordmark-light.png) · [Icon](brand/icon-light.png) |
| Monochrome | [Wordmark](brand/wordmark-mono.svg) · [Icon](brand/icon-mono.svg) | [Wordmark](brand/wordmark-mono.png) · [Icon](brand/icon-mono.png) |
| Browser | [Favicon](../public/favicon.svg) | [App icon](brand/icon-light.png) |

- **Devpost** · [1500 × 1000 thumbnail](brand/devpost.png), 290,829 bytes. It meets the 3:2 recommendation and fits the 5 MB cap in [Devpost’s submission guide](https://help.devpost.com/article/126-know-your-submission-steps).
- **GitHub** · [1280 × 640 social preview](brand/social.png). This is also the Open Graph image for the hosted tour. To assign it manually to repository links, follow [GitHub’s social preview instructions](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/customizing-your-repositorys-social-media-preview) in repository settings.
- **Synthetic software previews** · [Browser tour](judge-demo.mp4) and [local studio](synthetic-demo.mp4). They show generated inputs with explanatory captions. Keep the [physical film](STORYBOARD.md) separate.

## Product gallery

| Screen | What to inspect |
|---|---|
| [Website](home.png) · [Phone](phone.png) | Selectable lamp, sampled pixels and event summary |
| [Judge](judge.png) · [Mobile](judge-mobile.png) · [Teaching](teaching.png) | Selected region and previously unseen blue light |
| [Monitor](studio.png) · [Mobile workspace](mobile.png) · [Device list](devices.png) | Local fixture profile and source status |
| [Signal](signal.png) · [Twin](twin.png) | Recent measurements and visible region definitions |
| [Event inspector](inspector.png) · [Local API read](judge-api.png) · [Developer](api.png) | Provenance, identifiers and integration controls |
| [Automations](rules.png) · [Graph fixture](graph.png) | Rule execution and clearly separated illustrative transitions |
| [Device test](field.png) · [Workshop](tutorial.png) | Synthetic rehearsal and actual module availability |
| [Lab](lab.png) · [Evidence](evidence.png) | Generated checks and saved benchmark scope |
| [Calculator](calculator.png) | Hypothetical inputs and savings |

## Recreate the assets

From the installed checkout, start the local app on 4317 in a private terminal and open another at the repository root. Use Chrome, FFmpeg and the Playwright video encoder. Run `node tools/brand.mjs`, `npm run build:public`, `node tools/cards.mjs` and `npm run build:public` again to include any regenerated social image. Run `node tools/preview.mjs`, `node tools/judge.mjs` and `node tools/walkthrough.mjs` sequentially. The captures use fresh browser contexts with synthetic profiles. Check every output for private information and claims before staging it.


For the [Studio image on the website](../public/studio.webp), run `npm run review:layouts` with the local server running and the static build present. Inspect the synthetic Monitor capture at 1440 × 900 before encoding. Use `cwebp -quiet -q 90 release/layout/1440-studio.png -o public/studio.webp` and rebuild the static site. Only use fresh synthetic profiles for gallery assets.
