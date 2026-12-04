import { useCallback, useState, type ImgHTMLAttributes } from 'react'

type LoadStatus = 'loading' | 'loaded' | 'error'

interface ImageWithLoaderProps extends ImgHTMLAttributes<HTMLImageElement> {
  wrapperClassName?: string
}

function ImageLoaderInner({
  src,
  alt = '',
  className = '',
  wrapperClassName = 'relative h-full w-full',
  onLoad,
  onError,
  ...rest
}: ImageWithLoaderProps) {
  const [status, setStatus] = useState<LoadStatus>(src ? 'loading' : 'error')

  const handleImgRef = useCallback((node: HTMLImageElement | null) => {
    if (!node || !node.complete) return
    setStatus(node.naturalWidth > 0 ? 'loaded' : 'error')
  }, [])

  return (
    <div
      className={`overflow-hidden ${wrapperClassName}`}
      aria-busy={status === 'loading'}
    >
      {status === 'loading' && (
        <span
          aria-hidden="true"
          className="tonu-shimmer pointer-events-none absolute inset-0"
        />
      )}
      {status !== 'error' && src && (
        <img
          ref={handleImgRef}
          src={src}
          alt={alt}
          className={`relative block transition-opacity duration-300 ${
            status === 'loaded' ? 'opacity-100' : 'opacity-0'
          } ${className}`}
          onLoad={(e) => {
            setStatus('loaded')
            onLoad?.(e)
          }}
          onError={(e) => {
            setStatus('error')
            onError?.(e)
          }}
          {...rest}
        />
      )}
    </div>
  )
}

/** Image wrapper that shows a Facebook-style shimmer skeleton until the image finishes loading. */
export default function ImageWithLoader(props: ImageWithLoaderProps) {
  return <ImageLoaderInner key={props.src ?? 'empty'} {...props} />
}
