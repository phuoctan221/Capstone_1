const PATHS = {
  book: <><path d="M12 6.5C9 4.5 6 4.5 3 6v13c3-1.5 6-1.5 9 .5 3-2 6-2 9-.5V6c-3-1.5-6-1.5-9 .5Z" /><path d="M12 6.5v13" /></>,
  link: <><path d="M10 14a4.5 4.5 0 0 0 6.4.4l3-3a4.5 4.5 0 0 0-6.4-6.4l-1.2 1.2" /><path d="M14 10a4.5 4.5 0 0 0-6.4-.4l-3 3a4.5 4.5 0 0 0 6.4 6.4l1.2-1.2" /></>,
  clock: <><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2.5 2M9 2h6" /></>,
  trophy: <><path d="M8 4h8v5a4 4 0 0 1-8 0V4ZM8 6H4v1a4 4 0 0 0 4 4m8-5h4v1a4 4 0 0 1-4 4" /><path d="M12 13v4m-4 3h8m-6 0 .5-3h3l.5 3" /></>,
};

/** Monochrome line icon; takes its color from the surrounding text. */
export default function GameIcon({ name, size = 24 }) {
  return <svg className="sv-line-icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{PATHS[name]}</svg>;
}
