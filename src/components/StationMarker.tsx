import Svg, { Circle, Path } from 'react-native-svg';

type Route = { color: string; name: string };

type Props = {
  routes: Route[];
  selected: boolean;
  size: number;
  outlineColor: string;
  /** Collapse interchange wedges into a single plain dot - used when zoomed far out. */
  simple?: boolean;
};

export default function StationMarker({ routes, selected, size, outlineColor, simple }: Props) {
  const radius = size / 2;
  const strokeWidth = Math.max(0.75, size * 0.12) * (selected ? 1.6 : 1);
  const padding = Math.max(1, strokeWidth);
  const viewSize = size + padding * 2;

  function polarPoint(angleDeg: number, r: number) {
    const rad = ((angleDeg - 90) * Math.PI) / 180;
    return { x: radius + r * Math.cos(rad), y: radius + r * Math.sin(rad) };
  }

  function wedgePath(startDeg: number, endDeg: number) {
    const start = polarPoint(startDeg, radius);
    const end = polarPoint(endDeg, radius);
    const largeArc = endDeg - startDeg > 180 ? 1 : 0;
    return `M ${radius} ${radius} L ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArc} 1 ${end.x} ${end.y} Z`;
  }

  const showWedges = !simple && routes.length > 1;
  const slice = 360 / Math.max(routes.length, 1);

  return (
    <Svg width={viewSize} height={viewSize} viewBox={`${-padding} ${-padding} ${viewSize} ${viewSize}`}>
      {showWedges ? (
        <>
          {routes.map((r, i) => (
            <Path key={i} d={wedgePath(i * slice, (i + 1) * slice)} fill={r.color} />
          ))}
          <Circle cx={radius} cy={radius} r={radius - strokeWidth / 2} fill="none" stroke={outlineColor} strokeWidth={strokeWidth} />
        </>
      ) : (
        <Circle
          cx={radius}
          cy={radius}
          r={radius - strokeWidth / 2}
          fill={routes[0]?.color ?? '#888888'}
          stroke={outlineColor}
          strokeWidth={strokeWidth}
        />
      )}
    </Svg>
  );
}
