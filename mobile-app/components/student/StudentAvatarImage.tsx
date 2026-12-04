import React, { type ImgHTMLAttributes } from 'react';
import { getSystemStudentAvatarBackground } from '../../assets/studentAvatarCatalog';

export default function StudentAvatarImage({
  src, className, style, width, height, ...imageProps
}: ImgHTMLAttributes<HTMLImageElement>) {
  const backgroundColor = getSystemStudentAvatarBackground(src);
  if (!backgroundColor) {
    return <img {...imageProps} src={src} className={className} style={style} width={width} height={height} />;
  }

  return (
    <span
      className={`flex items-end justify-center overflow-hidden ${className ?? ''}`}
      style={{ ...style, backgroundColor }}
    >
      <img
        {...imageProps}
        src={src}
        className="aspect-square w-[88%] shrink-0 object-cover [mask-image:linear-gradient(90deg,transparent,black_3%,black_97%,transparent),linear-gradient(180deg,transparent,black_2%)] [mask-composite:intersect]"
      />
    </span>
  );
}
