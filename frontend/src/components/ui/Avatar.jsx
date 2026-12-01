import { useEffect, useState } from "react";
import clsx from "clsx";
import { initials } from "../../lib/format";
import styles from "./Avatar.module.css";

/**
 * Round avatar: the uploaded image when available, otherwise initials on a gradient.
 *
 * @param {object} props
 * @param {{username?: string, email?: string, avatar_url?: string}} [props.user]
 * @param {'sm'|'md'|'lg'} [props.size='md'] 30 / 36 / 56 px.
 * @param {'brand'|'meaning'|'spelling'|'context'} [props.tone='brand']
 * @param {string} [props.alt] Set when the avatar is the only content of a control;
 *   otherwise the avatar is decorative.
 */
export default function Avatar({ user, size = "md", tone = "brand", alt, className }) {
  const name = user?.username || user?.email || "";
  const src = user?.avatar_url;
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  return (
    <span
      className={clsx(styles.avatar, styles[size], styles[tone], className)}
      role={alt ? "img" : undefined}
      aria-label={alt}
      aria-hidden={alt ? undefined : true}
    >
      {src && !failed ? (
        <img src={src} alt="" onError={() => setFailed(true)} />
      ) : (
        initials(name)
      )}
    </span>
  );
}
