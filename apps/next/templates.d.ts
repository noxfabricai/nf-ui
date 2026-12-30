/**
 * Keeps the templates out of the type check of this app. They use a published
 * nf-ui, and tests/console-templates.test.mjs checks them against it.
 */
export function Template(props: { name: string }): React.JSX.Element;
