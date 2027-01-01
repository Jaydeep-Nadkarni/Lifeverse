import { Bone } from './parts.jsx';

// Flat outlines of the 3D scenes, shown until a scene is drawn.

export const WorldsShape = () => (
  <span className="grid h-full grid-cols-2 place-items-center gap-4 p-4 sm:grid-cols-4 sm:px-8">
    {['size-24', 'size-28', 'size-24', 'size-28'].map((size, index) => (
      <Bone key={index} className={`${size} sm:size-32`} />
    ))}
  </span>
);

export const MountainShape = () => (
  <span className="relative block h-full">
    <Bone
      className="absolute inset-x-0 top-[10%] bottom-[4%] rounded-none"
      style={{
        clipPath:
          'polygon(0 45%, 10% 40%, 24% 34%, 32% 24%, 41% 38%, 47% 24%, 55% 0, 62% 20%, 69% 42%, 75% 22%, 84% 40%, 100% 34%, 100% 100%, 0 100%)',
        maskImage:
          'linear-gradient(to right, transparent, #000 12%, #000 88%, transparent), linear-gradient(#000 70%, transparent)',
        maskComposite: 'intersect',
      }}
    />
  </span>
);

const Skyline = ({ heights, className, width }) => (
  <span className={`relative flex items-end justify-center ${className}`}>
    <Bone className="absolute inset-x-0 bottom-0 h-1/3 rounded-[50%]" />
    <span className="relative mb-[9%] flex h-3/4 items-end gap-1.5">
      {heights.map((height, index) => (
        <Bone
          key={index}
          className={`${width} rounded-t-lg rounded-b-sm`}
          style={{ height: `${height}%` }}
        />
      ))}
    </span>
  </span>
);

export const TowerShape = () => (
  <span className="grid h-full place-items-center">
    <Skyline heights={[90]} width="w-10 sm:w-14" className="h-36 w-52 sm:h-52 sm:w-80" />
  </span>
);

export const CityShape = () => (
  <span className="grid h-full place-items-center">
    <Skyline
      heights={[40, 65, 50, 80, 100, 60, 75, 45]}
      width="w-5 sm:w-8"
      className="h-44 w-72 sm:h-64 sm:w-[30rem]"
    />
  </span>
);
