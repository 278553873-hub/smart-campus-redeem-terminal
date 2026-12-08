import React, { type ImgHTMLAttributes, useLayoutEffect, useRef, useState } from 'react';

type AvatarLoadState = 'loading' | 'ready' | 'loaded' | 'error';

/**
 * 学生头像基础图片组件：
 * - 网络慢时先保留与骨架同色的浅灰占位底，避免出现空白洞或半截渲染；
 * - 已缓存图片同步就绪零闪烁，网络加载完成后轻量淡入；
 * - 遵循系统“减少动态效果”设置。
 */
export default function StudentAvatarImage({
  className = '',
  decoding = 'async',
  onLoad,
  onError,
  src,
  ...rest
}: ImgHTMLAttributes<HTMLImageElement>) {
  const imgRef = useRef<HTMLImageElement>(null);
  const [loadState, setLoadState] = useState<AvatarLoadState>(() => (src ? 'loading' : 'ready'));

  useLayoutEffect(() => {
    if (!src) {
      setLoadState('ready');
      return;
    }
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      setLoadState('ready');
      return;
    }
    setLoadState('loading');
  }, [src]);

  return (
    <img
      ref={imgRef}
      src={src}
      decoding={decoding}
      data-avatar-load-state={loadState}
      onLoad={event => {
        setLoadState(current => (current === 'loading' ? 'loaded' : current));
        onLoad?.(event);
      }}
      onError={event => {
        setLoadState('error');
        onError?.(event);
      }}
      className={`tm-student-avatar-img ${className}`.trim()}
      {...rest}
    />
  );
}
