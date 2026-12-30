# jSquash

Local image compression with jSquash WebAssembly codecs, the browser Canvas API, and WebCodecs.

```sh
npm install
npm run dev
npm test
npm run typecheck
npm run build
```

All application code, UI components, the image-processing Worker, and Vite configuration use TypeScript with strict type checking. `npm run typecheck` checks the browser, Worker, and Node environments separately; `npm run build` runs these checks before producing the production bundle. Worker requests and responses share types in `src/lib/image-processing.ts`.

Browser AVIF uses the WebCodecs AV1 `VideoEncoder` in the image-processing Worker and packages its key frame in an AVIF container. It supports the quality slider and resizing, requires HTTPS or localhost and a browser with AV1 encoding and quantizer support, and reports an error when unavailable. Transparency is composited onto white because WebCodecs AV1 does not encode alpha; use jSquash AVIF to preserve transparency. Browser PNG, JPEG, and WebP use the Canvas API.

`npm test` requires Node.js 22.18 or later for native TypeScript support. It validates the AVIF container using the independent jSquash/libavif decoder.

## UI

Components in `src/components/ui` use [shadcn/ui](https://ui.shadcn.com/docs/installation/vite)'s New York style with Radix primitives, Tailwind CSS v4, and TypeScript. `components.json` configures the shadcn CLI to generate TSX components; `@/` resolves to `src/` in Vite and the TypeScript configuration.

```sh
npx shadcn@latest add <component>
```

Icons use [Fluent UI System Icons](https://github.com/microsoft/fluentui-system-icons) through `@fluentui/react-icons`, including icons inside shadcn components. When adding components, replace any generated icon imports with Fluent icons. Use `className="size-4"` (or another explicit size) to size SVGs.

Theme tokens live in `src/index.css`. The app uses a dark theme with `--primary`, `--accent`, and `--ring` set to `#fff`; destructive states retain their semantic error color. Customize these tokens instead of introducing individual accent colors in components.

Open selects an image file; Paste reads an image through the Clipboard API. Clipboard access requires a supporting browser, HTTPS or localhost, and permission to read the clipboard.
