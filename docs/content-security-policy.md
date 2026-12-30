# Content Security Policy

Import the package stylesheet through your framework so the browser loads it
from an allowed stylesheet origin. nf-ui does not inject script or style
elements. The application owns framework boot scripts and any script or
stylesheet nonces. For instance, Next.js may need a request nonce for its own
bootstrap. Use your framework's CSP integration for those scripts. The
[Next.js App Router starter](../templates/nextjs-app-router-starter/proxy.ts)
shows a policy with a nonce for each request.

For an application that serves external assets from its own origin, start
with `script-src 'self'; style-src 'self'; style-src-attr 'none'`, adjusting
asset and framework sources for the application. A nonce for a style element
does not authorize an element's `style` attribute.
[MDN style-src-attr reference](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/style-src-attr)

## Geometry in server-rendered markup

Strict attribute policies block CSS properties serialized into HTML by server
rendering. CSS files and SVG presentation attributes still apply. Styles
applied by assigning individual CSSOM properties from already authorized
scripts are handled separately. Test the first paint and subsequent updates
under the production response header.

| Feature | Inline geometry | Fallback |
| --- | --- | --- |
| DataTable | Column widths, pinning, and virtual scroll spacers | Use server paging or unpaged rows with pinning, resize and virtualization off. Table layout uses the browser's defaults where widths are blocked. |
| ChartPanel and MetricsExplorer | Optional custom height, axis width and generated legend styling | Use default height and keep the accessible series summary available. SVG marks use presentation attributes. |
| ResourceTree and JSONInspector | Depth-dependent indentation | Rely on the tree roles and expanded states or use a flat table with a path column when visual hierarchy is required. |
| TraceWaterfall, ServiceTopology and DependencyGraph | Time spans, zoom, canvas dimensions, or node coordinates | Use a table with span start, duration and parent fields until the route can support the geometry. |
| UsageMeter, SplitPanel and PageOutline | Meter scale positions, split sizing, or outline positioning | Use the accompanying text, default layout, and ordinary anchor links where appropriate. |

DashboardBuilder takes the size of each widget from the stylesheet, so its grid
works under a strict policy. The widgets inside it follow the table above.

HelpPanel uses the stylesheet too, except for `headerOffset`. A strict policy
blocks that value in server-rendered markup, so help that is already open in the
first response can sit under a sticky header until it is closed and opened again.

Inbox shows formatted mail in a `srcdoc` frame, which inherits the policy of
your page and adds its own. A page policy without `style-src 'unsafe-inline'`
also removes the inline styles of the mail, and its images need `https:` in
`img-src` after people choose to load them. The plain text is not affected.
Never loosen `script-src` for mail: the frame runs no scripts.

The production docs include inline preview swatches and brand examples.
Those decorations may differ under a strict attribute policy.

If a route requires one of these visual layouts and the host accepts the
tradeoff, set `style-src-attr 'unsafe-inline'` on that route. It permits all
inline style attributes on that response. Keep script directives independent.
