// esbuild substitutes this expression in browser bundles.
declare const process: { readonly env: { readonly NODE_ENV: string } };

interface Window {
  openAuth: () => void;
}
