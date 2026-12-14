/** The staff desk's own line icons, on a 20 unit grid. */
const PATHS = {
  plus: '<path d="M10 4v12M4 10h12"/>', edit: '<path d="M4 16h3l8-8-3-3-8 8z"/><path d="m11 6 3 3"/>', archive: '<rect x="3" y="4" width="14" height="4"/><path d="M4.5 8v8h11V8M8 11.5h4"/>',
  restore: '<path d="M4 10a6 6 0 1 0 2-4.5"/><path d="M4 3v3.5h3.5"/>', lock: '<rect x="4" y="9" width="12" height="8"/><path d="M7 9V6a3 3 0 0 1 6 0v3"/>', unlock: '<rect x="4" y="9" width="12" height="8"/><path d="M7 9V6a3 3 0 0 1 5.6-1.5"/>',
  trash: '<path d="M4 6h12M8 6V4h4v2M6 6l.7 10h6.6L14 6"/>', up: '<path d="m5 12 5-5 5 5"/>', left: '<path d="m12 5-5 5 5 5"/>', right: '<path d="m8 5 5 5-5 5"/>', x: '<path d="M5 5l10 10M15 5 5 15"/>',
  image: '<rect x="3" y="4" width="14" height="12"/><path d="m3 14 4-4 3 3 3-3 4 4"/><circle cx="13" cy="8" r="1"/>', doc: '<path d="M5 3h7l3 3v11H5z"/><path d="M12 3v3h3M8 10h4M8 13h4"/>', eye: '<path d="M2 10s3-5.5 8-5.5S18 10 18 10s-3 5.5-8 5.5S2 10 2 10z"/><circle cx="10" cy="10" r="2.2"/>',
  shield: '<path d="M10 2.5 16 5v5c0 3.8-2.7 6.2-6 7.5C6.7 16.2 4 13.8 4 10V5z"/><path d="m7.2 10 2 2 3.6-4"/>',
  check: '<path d="m4 10.5 4 4 8-9"/>', info: '<circle cx="10" cy="10" r="7"/><path d="M10 9v5M10 6.5v.1"/>', back: '<path d="M16 10H4M9 5l-5 5 5 5"/>', search: '<circle cx="8.5" cy="8.5" r="5"/><path d="m12.5 12.5 4 4"/>',
};

export const AdmIcon = ({ k }: { k: keyof typeof PATHS }) => (
  <svg viewBox="0 0 20 20" className="ico " aria-hidden="true" dangerouslySetInnerHTML={{ __html: PATHS[k] }} />
);
