import Svg, { Circle, Path } from 'react-native-svg';

type Route = { color: string; name: string };

const SIZE = 16;
const RADIUS = SIZE / 2;

function polarPoint(angleDeg: number, radius: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: RADIUS + radius * Math.cos(rad), y: RADIUS + radius * Math.sin(rad) };
}

function wedgePath(startDeg: number, endDeg: number) {
  const start = polarPoint(startDeg, RADIUS);
  const end = polarPoint(endDeg, RADIUS);
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${RADIUS} ${RADIUS} L ${start.x} ${start.y} A ${RADIUS} ${RADIUS} 0 ${largeArc} 1 ${end.x} ${end.y} Z`;
}

export default function StationMarker({ routes, selected }: { routes: Route[]; selected: boolean }) {
  const slice = 360 / Math.max(routes.length, 1);
  const outlineColor = selected ? '#FFFFFF' : '#1C1C1E';

  return (
    <Svg width={SIZE + 4} height={SIZE + 4} viewBox={`-2 -2 ${SIZE + 4} ${SIZE + 4}`}>
      {routes.length <= 1 ? (
        <Circle
          cx={RADIUS}
          cy={RADIUS}
          r={RADIUS - 1}
          fill={routes[0]?.color ?? '#888888'}
          stroke={outlineColor}
          strokeWidth={selected ? 2.5 : 1.5}
        />
      ) : (
        routes.map((r, i) => (
          <Path key={i} d={wedgePath(i * slice, (i + 1) * slice)} fill={r.color} />
        ))
      )}
      {routes.length > 1 && (
        <Circle cx={RADIUS} cy={RADIUS} r={RADIUS - 1} fill="none" stroke={outlineColor} strokeWidth={selected ? 2.5 : 1.5} />
      )}
    </Svg>
  );
}
