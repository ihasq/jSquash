# jSquash

Local image compression with jSquash WebAssembly codecs and the browser Canvas API.

```sh
npm install
npm run dev
npm run build
```

## UI

Components in `src/components/ui` use [shadcn/ui](https://ui.shadcn.com/docs/installation/vite)'s New York style with Radix primitives, Tailwind CSS v4, and JavaScript. `components.json` configures the shadcn CLI; `@/` resolves to `src/` in Vite and the editor.

```sh
npx shadcn@latest add <component>
```

Icons use [Fluent UI System Icons](https://github.com/microsoft/fluentui-system-icons) through `@fluentui/react-icons`, including icons inside shadcn components. When adding components, replace any generated icon imports with Fluent icons. Use `className="size-4"` (or another explicit size) to size SVGs.

Theme tokens live in `src/index.css`. The app uses a dark theme with `--primary`, `--accent`, and `--ring` set to `#fff`; destructive states retain their semantic error color. Customize these tokens instead of introducing individual accent colors in components.

Open selects an image file; Paste reads an image through the Clipboard API. Clipboard access requires a supporting browser, HTTPS or localhost, and permission to read the clipboard.
