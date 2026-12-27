export default function Logo({ height }: { height: number }) {
  return <img src="/logo.png" alt="Canicoif" width={Math.round((height * 506) / 122)} height={height} style={{ display: 'block' }} />;
}
