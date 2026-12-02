import { useEffect, useRef, useState, type ImgHTMLAttributes } from "react";
import { fetchImageBlob, getCachedImageBlob } from "@/lib/imageCache";
import { ImageOffIcon } from "@/components/Icons";

/**
 * <img> untuk resource Pod yang terproteksi (acl:AuthenticatedAgent read).
 * Mengambil blob via session fetch + cache agar tidak kena 401 dan langsung
 * merender gambar dari cache tanpa kilatan skeleton saat re-render/filter.
 */
interface AuthImageProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, "src" | "onError"> {
  src: string;
  onError?: () => void;
}

export default function AuthImage({ src, alt, className, onError, ...rest }: AuthImageProps) {
  const onErrorRef = useRef(onError);
  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

  const [state, setState] = useState<{ src: string; url: string | null; failed: boolean; loading: boolean }>(() => {
    if (!src) return { src: "", url: null, failed: true, loading: false };
    const cached = getCachedImageBlob(src);
    if (cached) {
      return { src, url: URL.createObjectURL(cached), failed: false, loading: false };
    }
    return { src, url: null, failed: false, loading: true };
  });

  const ownUrl = useRef<string | null>(state.url);
  const ownSrc = useRef<string>(state.src);

  useEffect(() => {
    const revokeOwn = () => {
      if (ownUrl.current) {
        URL.revokeObjectURL(ownUrl.current);
        ownUrl.current = null;
      }
    };

    if (!src) {
      revokeOwn();
      ownSrc.current = "";
      // oxlint-disable-next-line react/set-state-in-effect -- sinkron dengan prop src kosong
      setState({ src: "", url: null, failed: true, loading: false });
      return;
    }

    const cached = getCachedImageBlob(src);
    if (cached) {
      if (!ownUrl.current || ownSrc.current !== src) {
        revokeOwn();
        const url = URL.createObjectURL(cached);
        ownUrl.current = url;
        ownSrc.current = src;
        setState({ src, url, failed: false, loading: false });
      }
      return revokeOwn;
    }

    const ctrl = new AbortController();
    revokeOwn();
    ownSrc.current = src;
    setState({ src, url: null, failed: false, loading: true });

    fetchImageBlob(src)
      .then((blob) => {
        if (ctrl.signal.aborted) return;
        const url = URL.createObjectURL(blob);
        ownUrl.current = url;
        ownSrc.current = src;
        setState({ src, url, failed: false, loading: false });
      })
      .catch(() => {
        if (!ctrl.signal.aborted) {
          setState({ src, url: null, failed: true, loading: false });
          onErrorRef.current?.();
        }
      });

    return () => {
      ctrl.abort();
      revokeOwn();
    };
  }, [src]);

  if (state.failed) {
    if (!src) return null;
    return (
      <div
        role="img"
        aria-label={alt ? `Foto gagal dimuat: ${alt}` : "Foto gagal dimuat"}
        data-testid="authimg-fallback"
        className={`flex flex-col items-center justify-center gap-1 bg-surface-subtle p-2 text-center text-ink-subtle ${className ?? ""}`}
      >
        <ImageOffIcon className="h-5 w-5 opacity-70" />
        <span className="text-[11px] font-medium leading-tight">Foto gagal dimuat</span>
      </div>
    );
  }
  if (state.loading) {
    return (
      <div
        aria-busy="true"
        data-testid="authimg-loading"
        className={`animate-pulse bg-surface-subtle ${className ?? ""}`}
      />
    );
  }
  if (!state.url) return null;
  return <img src={state.url} alt={alt} className={className} {...rest} />;
}
