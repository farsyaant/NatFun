import { useEffect, useRef, useState, type ImgHTMLAttributes } from "react";
import { fetchImageBlob } from "@/lib/imageCache";
import { ImageOffIcon } from "@/components/Icons";

/**
 * <img> untuk resource Pod yang terproteksi (acl:AuthenticatedAgent read).
 * <img src="https://pod/..."> memuat TANPA kredensial → selalu 401, sehingga
 * resource diambil via session fetch + cache blob (B2/B3), lalu dirender
 * sebagai blob URL. Object URL dibuat per instance dan hanya MILIK instance
 * itu yang dicabut saat unmount — aman terhadap StrictMode double-mount.
 * Saat memuat, placeholder aria-busy mencegah layout shift (D11).
 */
interface AuthImageProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, "src"> {
  src: string;
}

export default function AuthImage({ src, alt, className, ...rest }: AuthImageProps) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(!src);
  const [loading, setLoading] = useState(!!src);
  const ownUrl = useRef<string | null>(null);

  useEffect(() => {
    if (!src) {
      // oxlint-disable-next-line react/set-state-in-effect -- sinkron dengan prop src
      setFailed(true);
      setLoading(false);
      return;
    }
    let alive = true;
    setLoading(true);
    setFailed(false);
    fetchImageBlob(src)
      .then((blob) => {
        if (!alive) return;
        const url = URL.createObjectURL(blob);
        ownUrl.current = url;
        setObjectUrl(url);
        setLoading(false);
      })
      .catch(() => {
        if (alive) {
          setFailed(true);
          setLoading(false);
        }
      });
    return () => {
      // oxlint-disable-next-line react/immutability -- pembatalan efek saat unmount
      alive = false;
      // cabut HANYA object URL milik efek ini (bukan milik mount lain)
      if (ownUrl.current) {
        URL.revokeObjectURL(ownUrl.current);
        ownUrl.current = null;
      }
    };
  }, [src]);

  if (failed) {
    if (!src) return null;
    return (
      <div
        aria-hidden="true"
        data-testid="authimg-fallback"
        className={`flex items-center justify-center bg-surface-subtle text-ink-subtle ${className ?? ""}`}
      >
        <ImageOffIcon className="h-6 w-6 opacity-60" />
      </div>
    );
  }
  if (loading) {
    return (
      <div
        aria-busy="true"
        data-testid="authimg-loading"
        className={`animate-pulse bg-surface-subtle ${className ?? ""}`}
      />
    );
  }
  if (!objectUrl) return null;
  return <img src={objectUrl} alt={alt} className={className} {...rest} />;
}
